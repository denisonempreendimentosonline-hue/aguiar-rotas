// Atendimento pelo WhatsApp Business (Cloud API da Meta) dentro do CRM.
// Publicada em 19/12/2026. Estrutura do banco: supabase/migrations/20261219_whatsapp.sql (aplicada).
// Publicar com verify_jwt DESLIGADO (a Meta não manda JWT); quem usa o CRM é conferido aqui dentro.
//
// Uma função só, chamada de três jeitos:
//  1) GET pela Meta (?hub.mode=subscribe...): confirma o endereço do webhook (verify_token);
//  2) POST pela Meta: mensagens recebidas e avisos de entregue/lida. Confere a assinatura
//     X-Hub-Signature-256 com o app_secret antes de gravar qualquer coisa;
//  3) POST pelo CRM (com o login do Supabase), corpo {acao}:
//     - enviar   {conversa_id, texto}                       texto livre (só com a janela de 24 h aberta)
//     - modelo   {conversa_id | telefone, nome, idioma, variaveis[]}  modelo aprovado (fora da janela)
//     - arquivo  (multipart: conversa_id, legenda, arquivo)  foto, PDF ou áudio (só com a janela de 24 h aberta)
//     - lida     {conversa_id}                              marca como lidas (no CRM e no WhatsApp)
//     - midia    {id}                                       baixa foto/áudio/documento recebido
//     - testar   {}                                         confere token e número na Meta
//     - catalogo {ligar?}                                   mostra (e liga) a vitrine do catálogo no número:
//                whatsapp_commerce_settings is_catalog_visible=true, is_cart_enabled=false (compra no site);
//                devolve também a análise de cada produto (aprovado, em análise, reprovado e o motivo)
//     - modelos  {criar?}                                  lista os modelos na Meta; criar=true cadastra os que faltam
//     - push_chave {}                                       chave pública dos avisos no celular (gera na 1ª vez)
//     - push_teste {endpoint?}                              manda um aviso de teste para este aparelho
//  5) Relógio do banco (pg_cron, 27/12), cabeçalho x-agenda com a chave do cofre: manda as mensagens agendadas
//     que chegaram na hora e avisa dos lembretes. Ver agenda() abaixo.
//  4) Pré-atendimento (robô, 20/12): ao receber mensagem, responde sozinho com boas-vindas, o catálogo em PDF
//     (loja/catalogo-aguiar.pdf, sem preços) e botões. Ver robo() abaixo.
//
// Dados de acesso: no cofre do banco (Vault, gravados pelo CRM em Atendimento > Ligar o WhatsApp),
// lidos por whatsapp_segredos(). Secrets WHATSAPP_* da Edge Function, se existirem, têm prioridade.
import { createClient } from "npm:@supabase/supabase-js@2";
import { enviaPush, vapidNovo } from "./push.ts";
import { corpoModelo, MODELOS } from "./modelos.ts";

const GRAPH = "https://graph.facebook.com/" + (Deno.env.get("WHATSAPP_GRAPH_VERSION") || "v23.0");
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const sb = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

type Cfg = { token?: string; phone_id?: string; waba_id?: string; app_secret?: string; verify_token?: string; vapid_priv?: string; agenda_chave?: string };
let cfg: Cfg = {}, cfgEm = 0;
async function config(): Promise<Cfg> {
  if (Date.now() - cfgEm < 5 * 60e3 && cfg.token) return cfg;
  const { data } = await sb.rpc("whatsapp_segredos");
  const v = (data || {}) as Cfg;
  const env = (k: string) => Deno.env.get("WHATSAPP_" + k.toUpperCase()) || "";
  cfg = {
    token: env("token") || v.token, phone_id: env("phone_id") || v.phone_id, waba_id: env("waba_id") || v.waba_id,
    app_secret: env("app_secret") || v.app_secret, verify_token: env("verify_token") || v.verify_token,
    vapid_priv: v.vapid_priv, agenda_chave: v.agenda_chave,
  };
  cfgEm = Date.now();
  return cfg;
}

async function hmacOk(corpo: string, assinatura: string | null, segredo?: string) {
  if (!segredo || !assinatura?.startsWith("sha256=")) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(corpo)));
  const hex = [...s].map((b) => b.toString(16).padStart(2, "0")).join("");
  const a = assinatura.slice(7);
  if (a.length !== hex.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ hex.charCodeAt(i);
  return d === 0;
}

async function mesmaChave(a: string, b: string) { // compara os resumos, sem revelar pelo tempo
  const h = async (t: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

const digitos = (t: string) => String(t || "").replace(/\D/g, "");

// O WhatsApp às vezes identifica o celular sem o nono dígito (55 79 9XXX-XXXX). As duas formas são a mesma pessoa.
const variantes = (t: string) => {
  const m = t.match(/^55(\d\d)(9?)([6-9]\d{7})$/);
  return m ? [t, "55" + m[1] + (m[2] ? "" : "9") + m[3]] : [t];
};
async function conversaPor(telefone: string, nome?: string) {
  telefone = digitos(telefone);
  const { data: cs } = await sb.from("wa_conversas").select("*").in("telefone", variantes(telefone));
  const c = cs?.find((x: any) => x.telefone === telefone) || cs?.[0];
  if (c) {
    if (nome && !c.nome) await sb.from("wa_conversas").update({ nome }).eq("id", c.id);
    return c;
  }
  const { data: quem } = await sb.rpc("wa_cliente_por_telefone", { t: telefone });
  const novo: Record<string, unknown> = { telefone, nome: nome || null };
  if (quem?.tipo === "cliente") novo.cliente_id = quem.id;
  if (quem?.tipo === "prospect") novo.prospect_id = quem.id;
  const { data: n, error } = await sb.from("wa_conversas").insert(novo).select("*").single();
  if (error) { // corrida: outra chamada criou ao mesmo tempo
    const { data: again } = await sb.from("wa_conversas").select("*").eq("telefone", telefone).single();
    return again;
  }
  return n;
}

function textoDe(m: any): { tipo: string; texto: string | null; midia: unknown } {
  const t = m.type;
  if (t === "text") return { tipo: t, texto: m.text?.body ?? "", midia: null };
  if (["image", "audio", "video", "document", "sticker"].includes(t)) {
    const x = m[t] || {};
    return { tipo: t, texto: x.caption || null, midia: { id: x.id, mime: x.mime_type, nome: x.filename || null } };
  }
  if (t === "location") return { tipo: t, texto: `📍 ${m.location?.name || "Localização"} (${m.location?.latitude}, ${m.location?.longitude})`, midia: null };
  if (t === "button") return { tipo: t, texto: m.button?.text ?? "", midia: null };
  if (t === "interactive") {
    const i = m.interactive || {};
    return { tipo: t, texto: i.button_reply?.title || i.list_reply?.title || "", midia: null };
  }
  if (t === "contacts") return { tipo: t, texto: "Contato: " + (m.contacts?.[0]?.name?.formatted_name || ""), midia: null };
  if (t === "reaction") return { tipo: t, texto: "Reagiu " + (m.reaction?.emoji || ""), midia: null };
  return { tipo: t || "desconhecido", texto: null, midia: null };
}

async function webhook(body: any) {
  for (const e of body?.entry || []) for (const ch of e.changes || []) {
    const v = ch.value || {};
    const nomes: Record<string, string> = {};
    for (const c of v.contacts || []) nomes[c.wa_id] = c.profile?.name;
    for (const m of v.messages || []) {
      const conv = await conversaPor(m.from, nomes[m.from]);
      if (!conv) continue;
      const x = textoDe(m);
      const { data: nova } = await sb.from("wa_mensagens").upsert({
        conversa_id: conv.id, wa_id: m.id, direcao: "in", tipo: x.tipo, texto: x.texto, midia: x.midia,
        status: "recebida", responde_a: m.context?.id || null,
        em: new Date(+m.timestamp * 1000).toISOString(), raw: m,
      }, { onConflict: "wa_id", ignoreDuplicates: true }).select("id");
      // Pré-atendimento: só para mensagem nova (a Meta às vezes repete o aviso) e recente.
      if (nova?.length && Date.now() - +m.timestamp * 1000 < 15 * 60e3) {
        let robou = false;
        try { robou = (await promocoes(conv, x)) || (await robo(conv, m, x)); } catch (e) { console.error("robo", e); }
        // Aviso no celular da equipe ("todas" sempre; "atendente" só quando o robô não resolveu sozinho)
        try { await avisar(conv, x, !robou); } catch (e) { console.error("push", e); }
      }
    }
    for (const s of v.statuses || []) {
      const st = ({ sent: "enviada", delivered: "entregue", read: "lida", failed: "falhou" } as Record<string, string>)[s.status];
      if (!st) continue;
      const upd: Record<string, unknown> = { status: st };
      if (s.errors?.length) upd.erro = (s.errors[0].title || "") + " " + (s.errors[0].error_data?.details || "");
      // não "voltar" de lida para entregue quando os avisos chegam fora de ordem
      const ordem = ["enviando", "enviada", "entregue", "lida"];
      const { data: atual } = await sb.from("wa_mensagens").select("status").eq("wa_id", s.id).maybeSingle();
      if (atual && st !== "falhou" && ordem.indexOf(atual.status) > ordem.indexOf(st)) continue;
      await sb.from("wa_mensagens").update(upd).eq("wa_id", s.id);
      // 131050: o cliente desligou as promoções da Aguiar no próprio WhatsApp.
      if (s.errors?.some((e: any) => +e.code === 131050)) {
        const { data: msg } = await sb.from("wa_mensagens").select("conversa_id").eq("wa_id", s.id).maybeSingle();
        if (msg) await sb.from("wa_conversas").update({ sem_promo_em: new Date().toISOString() }).eq("id", msg.conversa_id);
      }
    }
  }
}

// ===== Pré-atendimento automático (robô), 20/12 =====
// Decisão do Denison: responde a qualquer hora; boas-vindas + catálogo em PDF (sem preços, com o link do site)
// + botões. A compra continua no site. O robô para quando o cliente pede atendente ou quando alguém responde
// pelo CRM. Liga/desliga em config whatsapp.robo.ligado (padrão: ligado).
// Estado na conversa: etiqueta "robo:<etapa>:<ISO>" (boas|bairro|mais|menu|fim|atendente). O CRM tira ao responder.
// 21/12: depois de cada resposta pergunta "Posso te ajudar com mais alguma coisa?" (Sim volta o menu, Não se despede);
// mensagem que ele não entende mostra o menu de novo. Só fica quieto quando o cliente pede atendente.
const SITE = "https://aguiardistribuicao.com.br/loja/";
const PDF = "https://aguiardistribuicao.com.br/loja/catalogo-aguiar.pdf";
// 23/12: a Meta guarda uma cópia do arquivo pelo endereço e mandava o PDF antigo (capa em branco no celular).
// Cada versão publicada vai com endereço próprio (?v=<etag>) e nome com a data do envio.
async function docCatalogo() {
  let v = new Date().toISOString().slice(0, 13).replace(/\D/g, ""); // reserva: muda a cada hora
  try {
    const h = await fetch(PDF, { method: "HEAD", signal: AbortSignal.timeout(4000) });
    const e = (h.headers.get("etag") || "").replace(/^W\//, "").replace(/[^a-z0-9]/gi, "");
    if (h.ok && e) v = e;
  } catch (e) { console.error("etag do catálogo", e); }
  const dia = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10).split("-").reverse().join("-");
  return { type: "document", document: { link: `${PDF}?v=${v}`, filename: `Catálogo Aguiar ${dia}.pdf`, caption: "Catálogo Aguiar · toque em um produto para ver no site" } };
}
const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const semAcento = (t: string) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/nossa senhora|nossa sra\.?|n\.? ?sra\.?/g, "n sra ").replace(/conjunto|conj\.?/g, "conj ").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

// Menu com as 3 opções. Aparece nas boas-vindas e sempre que o cliente quiser mais ajuda (sem "vácuo").
const menu = (texto = "Como posso te ajudar? Toque numa opção:") => ({
  type: "interactive",
  interactive: {
    type: "button",
    body: { text: texto },
    action: { buttons: [
      { type: "reply", reply: { id: "r_site", title: "Comprar no site" } },
      { type: "reply", reply: { id: "r_bairro", title: "Dia da entrega" } },
      { type: "reply", reply: { id: "r_atend", title: "Falar com atendente" } },
    ] },
  },
});
// Depois de cada resposta: "Posso te ajudar com mais alguma coisa?" Sim (volta o menu) / Não (despedida).
const MAIS = {
  type: "interactive",
  interactive: {
    type: "button",
    body: { text: "Posso te ajudar com mais alguma coisa?" },
    action: { buttons: [
      { type: "reply", reply: { id: "r_sim", title: "Sim" } },
      { type: "reply", reply: { id: "r_nao", title: "Não, obrigado" } },
    ] },
  },
};

async function etapaRobo(conv: any, etapa: string | null) {
  const { data: c } = await sb.from("wa_conversas").select("etiquetas").eq("id", conv.id).single();
  const et = ((c?.etiquetas || []) as string[]).filter((t) => !t.startsWith("robo:"));
  if (etapa) et.push(`robo:${etapa}:${new Date().toISOString()}`);
  await sb.from("wa_conversas").update({ etiquetas: et }).eq("id", conv.id);
  conv.etiquetas = et;
}

async function mandaRobo(conv: any, c: Cfg, payload: Record<string, unknown>, tipo: string, texto: string) {
  const r = await graph(`/${c.phone_id}/messages`, c, { messaging_product: "whatsapp", recipient_type: "individual", to: conv.telefone, ...payload });
  await sb.from("wa_mensagens").insert({
    conversa_id: conv.id, wa_id: r.ok ? r.j.messages?.[0]?.id || null : null, direcao: "out", tipo, texto,
    status: r.ok ? "enviada" : "falhou", erro: r.ok ? null : erroMeta(r.j), enviado_por: "robo",
  });
  return r.ok;
}

// Feriado, folga, sábado e domingo (25/12): avisa uma vez por dia em cada conversa. Lista em config geral.feriados
// ({"AAAA-MM-DD": "nome"}, false = vai trabalhar), a mesma da Rota e da loja.
const MARCA_FER = "A nossa equipe volta a atender";
async function feriadoHoje(): Promise<{ texto: string; volta: string } | null> {
  const { data } = await sb.from("config").select("data").eq("id", "geral").maybeSingle();
  const fer = (data?.data?.feriados || {}) as Record<string, string | false>;
  const hoje = new Date(Date.now() - 3 * 3600e3); // dia pelo horário de Brasília
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const nome = fer[iso(hoje)], fds = [0, 6].includes(hoje.getUTCDay());
  if (nome === false || (!nome && !fds)) return null;
  const v = new Date(iso(hoje) + "T12:00:00Z");
  do v.setUTCDate(v.getUTCDate() + 1); while ([0, 6].includes(v.getUTCDay()) || fer[iso(v)]);
  const volta = `${DIAS[v.getUTCDay()]}, ${iso(v).split("-").reverse().slice(0, 2).join("/")}`;
  const motivo = !nome ? `Hoje é ${DIAS[hoje.getUTCDay()]} e não temos atendimento` : nome === "Folga" ? "Hoje não temos atendimento" : /^feriado/i.test(nome) ? "Hoje é feriado" : `Hoje é feriado (${nome})`;
  return { volta, texto: `📅 *${motivo}.* ${MARCA_FER} na *${volta}*.\n\nO site continua aberto: você pode fazer o seu pedido hoje mesmo, e a gente entrega no próximo dia da rota do seu bairro.` };
}
async function jaAvisouFeriado(conv: any) {
  const ini = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10) + "T03:00:00Z"; // meia-noite de Brasília
  const { data } = await sb.from("wa_mensagens").select("id").eq("conversa_id", conv.id).eq("enviado_por", "robo")
    .neq("status", "falhou").like("texto", `%${MARCA_FER}%`).gte("em", ini).limit(1);
  return !!data?.length;
}

async function diaDaEntrega(txt: string) {
  const { data } = await sb.from("config").select("data").eq("id", "geral").maybeSingle();
  const regs = (data?.data?.roteiro?.regioes || data?.data?.regioes || []) as any[];
  const q = semAcento(txt);
  if (!q) return null;
  // nome igual ganha; senão, o nome mais comprido contido no texto (ex.: "Santa Luzia do Itanhy" antes de "Luzia")
  let melhor: { lugar: string; r: any; pts: number } | null = null;
  for (const r of regs) for (const l of [...(r.bairros || []), ...(r.cidades || [])] as string[]) {
    const n = semAcento(l);
    const pts = n === q ? 1000 : q.length >= 4 && (n.includes(q) || q.includes(n)) ? n.length : 0;
    if (pts && (!melhor || pts > melhor.pts)) melhor = { lugar: l, r, pts };
  }
  return melhor;
}

// O que o cliente quer, pelo botão tocado ou pelo texto digitado.
function intencao(m: any, x: { tipo: string; texto: string | null }) {
  const b = m.interactive?.button_reply?.id || "";
  const mapa: Record<string, string> = { r_site: "site", r_bairro: "bairro", r_atend: "atend", r_sim: "sim", r_nao: "nao" };
  if (mapa[b]) return mapa[b];
  if (x.tipo !== "text") return "";
  const t = semAcento(x.texto || "");
  if (/atendent|humano|falar com (alguem|voces|vc|uma pessoa)|uma pessoa|vendedor/.test(t)) return "atend";
  if (/^(sim|s|quero|pode|claro|isso|aham|uhum)\b/.test(t)) return "sim";
  if (/^(nao|nada)\b|\b(obrigad|valeu|tudo certo|so isso|era so isso)/.test(t)) return "nao";
  if (/^(ah |a |hum )?(otimo|beleza|blz|show|perfeito|massa|ok|certo|entendi|top|legal)\b/.test(t) && t.split(" ").length <= 4) return "nao";
  if (/\bcatalogo\b/.test(t)) return "catalogo";
  if (/\bsite\b|comprar|compra|pedido|preco|valor|custa|quanto|produto/.test(t)) return "site";
  if (/entrega|\brota\b|que dia|qual dia|passa (no|na|aqui|ai)|bairro/.test(t)) return "bairro";
  return "";
}

// "Não quero promoção" (28/12): pelo botão da mensagem ou escrevendo. Só vale quando fala de promoção ou de receber
// mensagem; "não quero esse produto" não conta. Aviso de pedido, entrega e conta continua saindo.
export function pedePromo(texto: string): "parar" | "voltar" | "" {
  const t = semAcento(texto);
  if (t.length > 160) return "";
  const alvo = "(promoc\\w*|propagandas?|anuncios?|mensage(m|ns)|ofertas)";
  if (/^(sair|parar|pare|stop|descadastrar)$/.test(t)) return "parar";
  if (new RegExp("\\bnao (quero|desejo|preciso|gostaria de)( mais)?( de)?( receber)?( mais)?( (as|essas|estas|suas|nenhuma|essa|sua|de|tantas?|esse tipo de))* " + alvo + "\\b").test(t)) return "parar";
  if (new RegExp("\\b(((pare|parem|parar|chega)( de)?)|para de)( me)?( (mandar|enviar|receber))?( mais)?( (as|essas|estas|suas|essa|com|de|tantas?|esse tipo de))* " + alvo + "\\b").test(t)) return "parar";
  if (new RegExp("\\bnao (me )?(mande|manda|mandem|envie|enviem)( mais)?( (as|essas|suas|nenhuma|essa))* " + alvo + "\\b").test(t)) return "parar";
  if (/\b(me )?(tira|tire|remove|remova|exclua)( o)?( meu)?( numero| contato)? (da|dessa) lista\b/.test(t)) return "parar";
  if (/^(sim )?(eu )?quero (voltar a )?(receber )?(as )?promoc\w*$/.test(t)) return "voltar";
  return "";
}
async function promocoes(conv: any, x: { tipo: string; texto: string | null }): Promise<boolean> {
  if (!["text", "button", "interactive"].includes(x.tipo)) return false;
  const p = pedePromo(x.texto || "");
  if (!p || (p === "voltar" && !conv.sem_promo_em)) return false;
  if (p === "parar" && !conv.sem_promo_em) await sb.from("wa_conversas").update({ sem_promo_em: new Date().toISOString() }).eq("id", conv.id);
  if (p === "voltar") await sb.from("wa_conversas").update({ sem_promo_em: null }).eq("id", conv.id);
  const c = await config();
  if (!c.token || !c.phone_id || (await gratisUsadas()) >= 980) return true; // já ficou anotado; só não confirma
  const t = p === "parar"
    ? "Pronto! Você não vai mais receber promoções da Aguiar Representações. 👍\n\nOs avisos dos seus pedidos e entregas continuam. Se mudar de ideia, é só escrever *quero promoções*."
    : "Combinado! Você volta a receber as promoções da Aguiar Representações. 😊";
  await mandaRobo(conv, c, { type: "text", text: { preview_url: false, body: t } }, "text", t);
  return true;
}
async function gratisUsadas() { // respostas grátis já usadas no mês (horário de Brasília)
  const agora = new Date(Date.now() - 3 * 3600e3);
  const iniMes = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1, 3)).toISOString();
  const { count } = await sb.from("wa_mensagens").select("id", { count: "exact", head: true })
    .eq("direcao", "out").neq("status", "falhou").neq("tipo", "template").gte("em", iniMes);
  return count || 0;
}

async function robo(conv: any, m: any, x: { tipo: string; texto: string | null }): Promise<boolean> {
  const { data: w } = await sb.from("config").select("data").eq("id", "whatsapp").maybeSingle();
  const cfgR = (w?.data?.robo || {}) as { ligado?: boolean };
  if (cfgR.ligado === false) return false;
  const c = await config();
  if (!c.token || !c.phone_id) return false;
  // mesma trava de custo das respostas do CRM (grátis até 1.000 por mês)
  if ((await gratisUsadas()) >= 980) return false;

  // Alguém já atendeu pelo CRM nas últimas 3 h: o robô fica quieto (conversa em andamento com a equipe).
  const desde = new Date(Date.now() - 3 * 3600e3).toISOString();
  const { data: humano } = await sb.from("wa_mensagens").select("id").eq("conversa_id", conv.id).eq("direcao", "out")
    .neq("enviado_por", "robo").gte("em", desde).limit(1);
  if (humano?.length) return false;
  // O cliente está respondendo a um modelo mandado pela equipe (entrega, cobrança…): quem atende é gente, não o robô.
  const { data: ult } = await sb.from("wa_mensagens").select("tipo,em").eq("conversa_id", conv.id).eq("direcao", "out")
    .neq("status", "falhou").not("texto", "like", `%${MARCA_FER}%`).order("em", { ascending: false }).limit(1).maybeSingle();
  const fer = await feriadoHoje();
  const avisoFer = fer && !(await jaAvisouFeriado(conv)) ? fer.texto : "";
  const mandaFer = () => mandaRobo(conv, c, { type: "text", text: { preview_url: false, body: avisoFer } }, "text", avisoFer);
  if (ult?.tipo === "template" && Date.now() - Date.parse(ult.em) < 7 * 24 * 3600e3) {
    if (avisoFer) await mandaFer();
    return false;
  }

  const tag = ((conv.etiquetas || []) as string[]).find((t) => t.startsWith("robo:")) || "";
  const mt = tag.match(/^robo:([a-z]+):(.+)$/);
  const etapa = mt?.[1] || "", quando = mt?.[2] || "";
  const recente = (h: number) => !!quando && Date.now() - Date.parse(quando) < h * 3600e3;
  const quer = intencao(m, x);
  const primeiro = String(conv.nome || "").split(" ")[0];
  const txt = (body: string, preview = false) => ({ type: "text", text: { preview_url: preview, body } });
  const perguntaMais = async () => { await mandaRobo(conv, c, MAIS, "interactive", "Robô: posso ajudar com mais alguma coisa? (Sim · Não)"); await etapaRobo(conv, "mais"); };

  // Pediu atendente: avisa a equipe e fica quieto por 24 h (ou até alguém responder pelo CRM).
  if (quer === "atend") {
    if (avisoFer) await mandaFer();
    await mandaRobo(conv, c, txt(`Certo! Já avisei a nossa equipe e ${fer ? `um atendente te responde por aqui na *${fer.volta}*` : "logo um atendente te responde por aqui"}. 😊\nSe quiser, já pode ir escrevendo a sua dúvida.`), "text", "Robô: chamou atendente");
    await etapaRobo(conv, "atendente");
    return false;
  }
  if (etapa === "atendente" && recente(24) && !m.interactive?.button_reply) { // esperando a equipe
    if (avisoFer) await mandaFer();
    return false;
  }

  // Primeira mensagem (ou passou de 20 h): boas-vindas completas, com o catálogo (vale para qualquer texto, até "quanto custa?").
  if ((!etapa || !recente(20)) && !m.interactive) {
    const saud = `Olá${primeiro ? ", " + primeiro : ""}! 👋 Aqui é a *Aguiar Representações*, distribuidora de doces e biscoitos em Aracaju e região.\n\n${avisoFer ? avisoFer + "\n\n" : ""}Te mandei o nosso *catálogo* aqui embaixo. As compras são feitas pelo site, com Pix ou cartão: ${SITE}`;
    await mandaRobo(conv, c, txt(saud), "text", saud);
    await mandaRobo(conv, c, await docCatalogo(), "document", "Robô: catálogo em PDF");
    await mandaRobo(conv, c, menu(), "interactive", "Robô: opções (Comprar no site · Dia da entrega · Falar com atendente)");
    await etapaRobo(conv, "boas");
    return true;
  }
  if (avisoFer) await mandaFer(); // conversa já em andamento: avisa uma vez e segue respondendo normalmente

  // Esperando o nome do bairro: o texto digitado é o bairro (a não ser que tenha tocado num botão).
  if (etapa === "bairro" && recente(2) && x.tipo === "text" && !m.interactive) {
    const d = await diaDaEntrega(x.texto || "");
    if (d) {
      // data certa no roteiro de 15 em 15 dias (mesma conta da loja)
      const { data: ent } = await sb.rpc("loja_entrega", { bairro: d.lugar });
      const prox = ent?.proxima ? String(ent.proxima).split("-").reverse().slice(0, 2).join("/") : "";
      const quandoTxt = prox ? `${ent.cada ? `de ${ent.cada} em ${ent.cada} dias` : "toda semana"}. A próxima passagem é *${DIAS[new Date(ent.proxima + "T12:00:00Z").getUTCDay()]}, ${prox}*` : d.r.semDia ? "sem dia fixo: a gente combina a entrega com você" : d.r.tipo === "interior" ? "a cada 15 dias (rota do interior)" : `toda *${DIAS[+d.r.dia] || "semana"}*`;
      await mandaRobo(conv, c, txt(`A nossa rota passa em *${d.lugar}* ${quandoTxt}. 🚚\n\nFazendo o pedido pelo site, ele é entregue na próxima passagem: ${SITE}`, true), "text", `Robô: entrega em ${d.lugar}`);
      await perguntaMais();
      return true;
    }
    await mandaRobo(conv, c, {
      type: "interactive",
      interactive: { type: "button", body: { text: "Não achei esse bairro na nossa rota. 🤔 Escreva de novo o nome do *bairro* ou da *cidade* (por exemplo: Siqueira Campos, Socorro), ou fale com a nossa equipe:" },
        action: { buttons: [{ type: "reply", reply: { id: "r_atend", title: "Falar com atendente" } }, { type: "reply", reply: { id: "r_site", title: "Comprar no site" } }] } },
    }, "interactive", "Robô: bairro não achado, pediu de novo");
    await etapaRobo(conv, "bairro");
    return true;
  }

  if (quer === "catalogo") { // pediu o catálogo de novo: manda o PDF atual
    await mandaRobo(conv, c, await docCatalogo(), "document", "Robô: catálogo em PDF");
    await perguntaMais();
    return true;
  }
  if (quer === "site") {
    await mandaRobo(conv, c, txt(`Ótimo! É só entrar no nosso site, escolher os produtos e pagar por Pix ou cartão de crédito:\n${SITE}\n\nLá você vê os preços e o estoque de cada produto. Pedido mínimo de R$ 100, e a gente entrega no dia da rota do seu bairro. 🚚`, true), "text", "Robô: link do site");
    await perguntaMais();
    return true;
  }
  if (quer === "bairro") {
    await mandaRobo(conv, c, txt("Me diga o nome do seu *bairro* (ou da sua *cidade*, se for fora de Aracaju) que eu te falo o dia em que a nossa rota passa aí. 📍"), "text", "Robô: perguntou o bairro");
    await etapaRobo(conv, "bairro");
    return true;
  }
  if (quer === "sim" && etapa) {
    await mandaRobo(conv, c, menu("Claro! Escolha uma opção:"), "interactive", "Robô: opções de novo (Comprar no site · Dia da entrega · Falar com atendente)");
    await etapaRobo(conv, "menu");
    return true;
  }
  if (quer === "nao" && etapa === "fim" && recente(20)) return true; // "obrigado" depois da despedida: não precisa responder
  if (quer === "nao" && ["mais", "menu", "boas"].includes(etapa) && recente(20)) {
    await mandaRobo(conv, c, txt(`Eu que agradeço${primeiro ? ", " + primeiro : ""}! 😊 Quando precisar, é só mandar uma mensagem aqui.\n*Aguiar Representações* · Representação que voa alto 🦅`), "text", "Robô: despedida");
    await etapaRobo(conv, "fim");
    return true;
  }

  // Qualquer outra mensagem: mostra o menu de novo, para nunca ficar sem resposta.
  // (sem repetir se o menu acabou de ser mandado, há menos de 1 minuto)
  if ((etapa === "menu" || etapa === "boas") && Date.now() - Date.parse(quando) < 60e3) return true;
  await mandaRobo(conv, c, menu(etapa === "fim" ? `Oi de novo${primeiro ? ", " + primeiro : ""}! 😊 Como posso te ajudar?` : "Não entendi muito bem. 😅 Toque numa opção, ou escolha *Falar com atendente* para falar com a nossa equipe:"), "interactive", "Robô: opções de novo (Comprar no site · Dia da entrega · Falar com atendente)");
  await etapaRobo(conv, "menu");
  return true;
}

// ===== Avisos no celular (Web Push), 20/12 =====
// Inscrições em wa_push (gravadas pelo CRM). Chave VAPID privada no cofre (whatsapp_vapid_priv).
const lembra = (c: any) => !!c.lembrar_em && Date.parse(c.lembrar_em) <= Date.now();
const pendente = (c: any) => c.status !== "resolvida" && (lembra(c) ||
  ((c.etiquetas || []) as string[]).some((t) => t.startsWith("robo:")) || c.nao_lidas > 0 ||
  (!!c.ultima_entrada_em && (!c.ultima_em || Date.parse(c.ultima_entrada_em) >= Date.parse(c.ultima_em) - 1000)));

async function mandaAvisos(subs: any[], conteudo: unknown, topico?: string) {
  const c = await config();
  if (!c.vapid_priv || !subs.length) return { ok: 0, erro: 0 };
  let ok = 0, erro = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      const st = await enviaPush(s, conteudo, c.vapid_priv!, topico);
      if (st === 404 || st === 410) { await sb.from("wa_push").delete().eq("id", s.id); erro++; }
      else if (st >= 200 && st < 300) { ok++; await sb.from("wa_push").update({ ultimo_ok: new Date().toISOString() }).eq("id", s.id); }
      else { erro++; console.error("push", st, new URL(s.endpoint).host); }
    } catch (e) { erro++; console.error("push", e); }
  }));
  return { ok, erro };
}

async function contaPendentes() {
  const { data } = await sb.from("wa_conversas").select("status,etiquetas,nao_lidas,ultima_em,ultima_entrada_em,lembrar_em").neq("status", "resolvida").limit(500);
  return (data || []).filter(pendente).length;
}

async function avisar(conv: any, x: { tipo: string; texto: string | null }, precisaGente: boolean) {
  const { data: subs } = await sb.from("wa_push").select("*");
  const alvo = (subs || []).filter((s: any) => s.modo === "todas" || precisaGente);
  if (!alvo.length) return;
  const { data: cv } = await sb.from("wa_conversas").select("*").eq("id", conv.id).single();
  const nome = cv?.nome || conv.nome || ("+" + conv.telefone);
  const corpo = x.texto ? String(x.texto).slice(0, 140) : ({ image: "📷 Foto", audio: "🎤 Áudio", video: "🎬 Vídeo", document: "📄 Documento", sticker: "Figurinha", location: "📍 Localização" } as Record<string, string>)[x.tipo] || "Nova mensagem";
  const pedAtend = ((cv?.etiquetas || []) as string[]).some((t) => t.startsWith("robo:atendente"));
  await mandaAvisos(alvo, {
    t: (pedAtend ? "🙋 " : "💬 ") + nome + (pedAtend ? " pediu atendente" : ""),
    b: corpo, c: conv.id, n: await contaPendentes(),
  }, String(conv.id).replace(/-/g, ""));
}

async function graph(path: string, c: Cfg, body?: unknown) {
  const r = await fetch(GRAPH + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}

const erroMeta = (j: any) => {
  const e = j?.error || {};
  if (e.code === 131047) return "Passou de 24 h desde a última mensagem do cliente. Use um modelo aprovado.";
  if (e.code === 190) return "O token da Meta venceu ou é inválido. Gere um token permanente e salve de novo.";
  if (e.code === 131026) return "Esse número não tem WhatsApp ou não pode receber mensagens.";
  if (e.code === 131042) return "Falta cadastrar a forma de pagamento na Meta (Gerenciador do WhatsApp, Cobrança). Sem ela, a mensagem paga não sai.";
  if (e.code === 131049 || e.code === 131050) return "A Meta não entregou: este cliente recebeu muitas promoções ou pediu para não receber.";
  if (e.code === 132001) return "Modelo não encontrado ou ainda não aprovado pela Meta.";
  return (e.error_user_msg || e.message || "A Meta recusou o envio") + (e.code ? ` (código ${e.code})` : "");
};

async function acaoCrm(req: Request, body: any) {
  // Quem chama tem que estar logado e na lista de usuários (autorizado()).
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: user } = jwt ? await sb.auth.getUser(jwt) : { data: null as any };
  const email = String(user?.user?.email || "").toLowerCase();
  const { data: aut } = email ? await sb.from("usuarios").select("email").ilike("email", email.replace(/[%_\\]/g, "\\$&")).maybeSingle() : { data: null };
  if (!aut) return json({ erro: "acesso negado" }, 403);

  const c = await config();
  if (!c.token || !c.phone_id) return json({ erro: "WhatsApp ainda não ligado: falta salvar o token e o ID do número." }, 400);

  if (body.acao === "testar") {
    const r = await graph(`/${c.phone_id}?fields=display_phone_number,verified_name,quality_rating,code_verification_status`, c);
    return r.ok ? json({ ok: true, numero: r.j.display_phone_number, nome: r.j.verified_name, qualidade: r.j.quality_rating }) : json({ erro: erroMeta(r.j) }, 400);
  }

  if (body.acao === "catalogo") {
    // Vitrine do catálogo no perfil do número. O carrinho fica desligado: a compra é no site.
    if (body.ligar) {
      const w = await graph(`/${c.phone_id}/whatsapp_commerce_settings?is_catalog_visible=true&is_cart_enabled=false`, c, {});
      if (!w.ok) return json({ erro: erroMeta(w.j) }, 400);
    }
    const r = await graph(`/${c.phone_id}/whatsapp_commerce_settings`, c);
    const ajuste = r.ok ? (r.j.data?.[0] || {}) : null;
    let catalogos: unknown = null;
    if (c.waba_id) {
      const k = await graph(`/${c.waba_id}/product_catalogs?fields=id,name,product_count`, c);
      catalogos = k.ok ? (k.j.data || []) : { erro: erroMeta(k.j) };
    }
    // Situação de cada produto na análise da Meta: no WhatsApp só aparece o que foi aprovado.
    let produtos: unknown = null;
    const cat = Array.isArray(catalogos) ? (catalogos as any[])[0] : null;
    if (cat?.id) {
      const campos = "retailer_id,name,review_status,visibility,availability,image_url";
      let p = await graph(`/${cat.id}/products?fields=${campos},errors&limit=200`, c);
      if (!p.ok) p = await graph(`/${cat.id}/products?fields=${campos}&limit=200`, c);
      produtos = p.ok ? (p.j.data || []).map((x: any) => ({
        id: x.retailer_id, nome: x.name, analise: x.review_status || "", visivel: x.visibility, disp: x.availability,
        erros: Array.isArray(x.errors) ? x.errors.map((e: any) => e.title || e.description || "").filter(Boolean) : [],
      })) : { erro: erroMeta(p.j) };
    }
    return json({ ok: r.ok, visivel: !!ajuste?.is_catalog_visible, carrinho: !!ajuste?.is_cart_enabled, catalogos, produtos, erro: r.ok ? null : erroMeta(r.j) });
  }

  if (body.acao === "modelos") {
    if (!c.waba_id) return json({ erro: "Falta salvar o ID da conta do WhatsApp Business (WABA)." }, 400);
    const lista = () => graph(`/${c.waba_id}/message_templates?fields=name,status,category,language,components,rejected_reason&limit=200`, c);
    let l = await lista();
    if (!l.ok) return json({ erro: erroMeta(l.j) }, 400);
    const erros: { nome: string; erro: string }[] = [];
    if (body.criar) {
      const ja = new Set((l.j.data || []).filter((t: any) => t.language === "pt_BR").map((t: any) => t.name));
      for (const m of MODELOS.filter((m) => !ja.has(m.nome))) {
        const k = await graph(`/${c.waba_id}/message_templates`, c, corpoModelo(m));
        if (!k.ok) erros.push({ nome: m.nome, erro: erroMeta(k.j) });
      }
      const de_novo = await lista();
      if (de_novo.ok) l = de_novo;
    }
    const modelos = (l.j.data || []).map((t: any) => ({
      nome: t.name, idioma: t.language, status: t.status, categoria: t.category, motivo: t.rejected_reason || "",
      texto: (t.components || []).find((x: any) => x.type === "BODY")?.text || "",
      botoes: ((t.components || []).find((x: any) => x.type === "BUTTONS")?.buttons || []).map((b: any) => b.text),
    }));
    const tem = new Set(modelos.filter((t: any) => t.idioma === "pt_BR").map((t: any) => t.nome));
    return json({ ok: true, modelos, faltam: MODELOS.filter((m) => !tem.has(m.nome)).map((m) => m.nome), erros });
  }

  if (body.acao === "push_chave") {
    // Chave pública dos avisos no celular. Na primeira vez, gera o par e guarda a privada no cofre.
    const { data: w } = await sb.from("config").select("data").eq("id", "whatsapp").maybeSingle();
    let pub = w?.data?.vapid_pub as string | undefined;
    if (!pub || !c.vapid_priv) {
      const v = await vapidNovo();
      const { error } = await sb.rpc("whatsapp_salvar_vapid", { priv: v.priv });
      if (error) return json({ erro: "Não deu para guardar a chave dos avisos: " + error.message }, 500);
      pub = v.pub;
      await sb.from("config").upsert({ id: "whatsapp", data: { ...(w?.data || {}), vapid_pub: pub } });
      cfgEm = 0; // relê o cofre na próxima vez
    }
    return json({ ok: true, pub });
  }
  if (body.acao === "push_teste") {
    cfgEm = 0;
    let q = sb.from("wa_push").select("*");
    q = body.endpoint ? q.eq("endpoint", body.endpoint) : q.eq("email", email);
    const { data: subs } = await q;
    if (!subs?.length) return json({ erro: "Este aparelho ainda não está inscrito. Toque em \"Receber avisos neste celular\"." }, 400);
    const r = await mandaAvisos(subs, { t: "🔔 Aguiar · teste de aviso", b: "Pronto! Quando chegar mensagem no WhatsApp da Aguiar, o aviso aparece assim.", c: "", n: await contaPendentes() });
    return json({ ok: r.ok > 0, entregues: r.ok, falhas: r.erro });
  }

  if (body.acao === "midia") {
    const r = await graph(`/${encodeURIComponent(body.id)}`, c);
    if (!r.ok || !r.j.url) return json({ erro: erroMeta(r.j) }, 400);
    const f = await fetch(r.j.url, { headers: { Authorization: "Bearer " + c.token } });
    return new Response(f.body, { headers: { ...CORS, "Content-Type": r.j.mime_type || "application/octet-stream" } });
  }

  let conv: any = null;
  if (body.conversa_id) conv = (await sb.from("wa_conversas").select("*").eq("id", body.conversa_id).maybeSingle()).data;
  else if (body.telefone) conv = await conversaPor(body.telefone);
  if (!conv) return json({ erro: "Conversa não encontrada." }, 404);

  if (body.acao === "lida") {
    await sb.from("wa_conversas").update({ nao_lidas: 0 }).eq("id", conv.id);
    const { data: ult } = await sb.from("wa_mensagens").select("wa_id").eq("conversa_id", conv.id).eq("direcao", "in")
      .order("em", { ascending: false }).limit(1).maybeSingle();
    if (ult?.wa_id) await graph(`/${c.phone_id}/messages`, c, { messaging_product: "whatsapp", status: "read", message_id: ult.wa_id });
    return json({ ok: true });
  }

  const r = await mandar(conv, body, email);
  return json(r, r.erro ? 400 : 200);
}

type Envio = { ok?: boolean; wa_id?: string | null; erro?: string; custo?: boolean; janela?: boolean };
// Manda texto, aviso/promoção ou arquivo para uma conversa. Usado pelo CRM e pelas mensagens agendadas.
async function mandar(conv: any, body: any, email: string, agendada = false): Promise<Envio> {
  const c = await config();
  // Trava de custo (decisão do Denison, 19/12): sem gasto extra.
  //  - respostas dentro das 24 h: grátis até 1.000 por mês (por número). Parar em 990, com folga;
  //  - modelos (puxar conversa fora das 24 h): pagos. Só saem se ligados no CRM, até o limite do mês.
  // config id 'whatsapp' → pagos: {ligado: bool, limite: n, servico_extra: bool}
  const { data: cfgW } = await sb.from("config").select("data").eq("id", "whatsapp").maybeSingle();
  const pagos = (cfgW?.data?.pagos || {}) as { ligado?: boolean; limite?: number; servico_extra?: boolean };
  const agora = new Date(Date.now() - 3 * 3600e3); // mês pelo horário de Brasília
  const iniMes = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 1, 3)).toISOString();
  const conta = async (t: "template" | "servico") => {
    let q = sb.from("wa_mensagens").select("id", { count: "exact", head: true })
      .eq("direcao", "out").neq("status", "falhou").gte("em", iniMes);
    q = t === "template" ? q.eq("tipo", "template") : q.neq("tipo", "template");
    const { count } = await q;
    return count || 0;
  };

  let payload: Record<string, unknown>, texto: string | null, tipo: string, raw: unknown = null, midia: unknown = null;
  if (body.acao === "enviar" || body.acao === "arquivo") {
    if (!pagos.servico_extra && (await conta("servico")) >= 990) {
      return { erro: "Chegou no limite grátis do mês (1.000 respostas). Para não gerar custo, as respostas pelo CRM voltam no dia 1º.", custo: true };
    }
    const aberta = conv.ultima_entrada_em && Date.now() - Date.parse(conv.ultima_entrada_em) < 24 * 3600e3;
    if (!aberta) return { erro: "Passou de 24 h desde a última mensagem do cliente. Use um aviso ou uma promoção.", janela: false };
    if (body.acao === "enviar") {
      texto = String(body.texto || "").trim().slice(0, 4096);
      if (!texto) return { erro: "Mensagem vazia." };
      tipo = "text";
      payload = { type: "text", text: { body: texto, preview_url: true } };
    } else {
      const f = body.arquivo;
      if (!(f instanceof File) || !f.size) return { erro: "Arquivo vazio." };
      const mime = f.type.split(";")[0].trim().toLowerCase();
      tipo = ["image/jpeg", "image/png"].includes(mime) ? "image" : mime === "application/pdf" ? "document"
        : ["audio/ogg", "audio/mpeg", "audio/mp4", "audio/aac"].includes(mime) ? "audio" : "";
      if (!tipo) return { erro: "Este tipo de arquivo não é aceito. Mande foto (JPG ou PNG), PDF ou áudio." };
      if (f.size > (tipo === "image" ? 5 : 16) * 1048576) return { erro: `Arquivo grande demais: o limite é ${tipo === "image" ? 5 : 16} MB.` };
      const nome = String(f.name || "arquivo").replace(/[\r\n"\\/]/g, " ").slice(0, 120);
      const fd = new FormData();
      fd.set("messaging_product", "whatsapp"); fd.set("type", mime);
      fd.set("file", new File([f], nome, { type: mime }));
      const up = await fetch(`${GRAPH}/${c.phone_id}/media`, { method: "POST", headers: { Authorization: "Bearer " + c.token }, body: fd });
      const uj = await up.json().catch(() => ({}));
      if (!up.ok || !uj.id) return { erro: erroMeta(uj) };
      texto = tipo === "audio" ? null : String(body.legenda || "").trim().slice(0, 1024) || null;
      midia = { id: uj.id, mime, nome: tipo === "document" ? nome : null };
      payload = { type: tipo, [tipo]: {
        id: uj.id, ...(texto ? { caption: texto } : {}), ...(tipo === "document" ? { filename: nome } : {}),
        ...(mime === "audio/ogg" ? { voice: true } : {}), // aparece como mensagem de voz
      } };
    }
  } else if (body.acao === "modelo") {
    // "Retomar o atendimento" pode sair mesmo quando a Meta cobra como promoção: é continuação de uma conversa.
    if (conv.sem_promo_em && body.categoria !== "UTILITY" && body.nome !== "aguiar_retorno") {
      return { erro: "Este cliente pediu para não receber promoções. Avisos de pedido, entrega e conta continuam podendo sair." };
    }
    if (!pagos.ligado) return { erro: "Mensagem paga desligada (sem custo). Peça para o cliente chamar no WhatsApp, ou ligue \"Permitir mensagens pagas\" no CRM.", custo: true };
    if ((await conta("template")) >= (+(pagos.limite ?? 0) || 0)) return { erro: "Chegou no limite de mensagens pagas deste mês, definido no CRM.", custo: true };
    const vars: string[] = (body.variaveis || []).map((v: unknown) => String(v ?? ""));
    tipo = "template";
    raw = { modelo: body.nome, categoria: body.categoria === "UTILITY" ? "UTILITY" : "MARKETING" }; // para o custo do mês
    texto = String(body.previa || `[modelo ${body.nome}]`);
    payload = {
      type: "template",
      template: {
        name: body.nome, language: { code: body.idioma || "pt_BR" },
        ...(vars.length ? { components: [{ type: "body", parameters: vars.map((t) => ({ type: "text", text: t })) }] } : {}),
      },
    };
  } else return { erro: "ação desconhecida" };

  const r = await graph(`/${c.phone_id}/messages`, c, { messaging_product: "whatsapp", recipient_type: "individual", to: conv.telefone, ...payload });
  if (!r.ok) {
    await sb.from("wa_mensagens").insert({ conversa_id: conv.id, direcao: "out", tipo, texto, midia, status: "falhou", erro: erroMeta(r.j), enviado_por: email });
    return { erro: erroMeta(r.j) };
  }
  const wid = r.j.messages?.[0]?.id || null;
  await sb.from("wa_mensagens").insert({ conversa_id: conv.id, wa_id: wid, direcao: "out", tipo, texto, midia, status: "enviada", enviado_por: email, raw });
  // Agendada sai sozinha: não mexe em não lidas nem no pedido de atendente, que ainda esperam alguém.
  if (agendada) return { ok: true, wa_id: wid };
  // Atendente respondeu: tira a marca do robô (ele para de responder nesta conversa) e o lembrete que já venceu.
  const et = ((conv.etiquetas || []) as string[]).filter((t) => !t.startsWith("robo:"));
  await sb.from("wa_conversas").update({ atendente: email, nao_lidas: 0, etiquetas: et, ...(lembra(conv) ? { lembrar_em: null } : {}) }).eq("id", conv.id);
  return { ok: true, wa_id: wid };
}

// Mensagens agendadas e lembretes (27/12). O relógio do banco chama a cada minuto, só quando há algo na hora.
// Cada mensagem é "pega" uma única vez (agendada → enviando) para nunca sair repetida.
async function agenda() {
  const iso = (ms: number) => new Date(ms).toISOString(), agora = Date.now();
  const { data: subs } = await sb.from("wa_push").select("*");
  const falhou = async (a: any, erro: string) => {
    await sb.from("wa_agendadas").update({ status: "falhou", erro, processada_em: iso(Date.now()) }).eq("id", a.id);
    const { data: cv } = await sb.from("wa_conversas").select("nome,telefone").eq("id", a.conversa_id).maybeSingle();
    await mandaAvisos(subs || [], { t: "⚠️ Mensagem agendada não saiu", b: `${cv?.nome || "+" + (cv?.telefone || "")}: ${erro}`.slice(0, 180), c: a.conversa_id, n: await contaPendentes() });
  };
  // Ficou presa no meio do envio: não tenta de novo, para não repetir para o cliente.
  const { data: presas } = await sb.from("wa_agendadas").update({ status: "falhou" }).eq("status", "enviando").lt("processada_em", iso(agora - 10 * 60e3)).select("*");
  for (const a of presas || []) await falhou(a, "Não deu para confirmar se saiu. Confira a conversa.");

  const { data: fila } = await sb.from("wa_agendadas").select("id").eq("status", "agendada").lte("quando", iso(agora)).order("quando").limit(20);
  let enviadas = 0;
  for (const { id } of fila || []) {
    const { data: a } = await sb.from("wa_agendadas").update({ status: "enviando", processada_em: iso(Date.now()) }).eq("id", id).eq("status", "agendada").select("*").maybeSingle();
    if (!a) continue; // outra chamada já pegou, ou foi cancelada
    try {
      if (agora - Date.parse(a.quando) > 3 * 3600e3) { await falhou(a, "Passou mais de 3 h do horário e não foi enviada."); continue; }
      const { data: conv } = await sb.from("wa_conversas").select("*").eq("id", a.conversa_id).single();
      // Áudio, PDF ou foto agendados: tipo "texto" com modelo {arq, nome, mime, legenda}; o arquivo está no bucket privado "notas".
      const arq = a.tipo === "texto" ? String(a.modelo?.arq || "") : "";
      let corpo: Record<string, unknown> = a.tipo === "modelo" ? { acao: "modelo", ...a.modelo, previa: a.texto } : { acao: "enviar", texto: a.texto };
      if (arq) {
        const { data: b } = arq.startsWith("agendadas/") ? await sb.storage.from("notas").download(arq) : { data: null };
        if (!b) { await falhou(a, "Não achei o arquivo guardado. Agende de novo."); continue; }
        corpo = { acao: "arquivo", legenda: a.modelo.legenda || "", arquivo: new File([b], a.modelo.nome || "arquivo", { type: a.modelo.mime }) };
      }
      const r = await mandar(conv, corpo, a.criado_por || "agendada", true);
      if (r.erro) await falhou(a, r.erro);
      else { await sb.from("wa_agendadas").update({ status: "enviada", processada_em: iso(Date.now()) }).eq("id", id); enviadas++; if (arq) await sb.storage.from("notas").remove([arq]).catch(() => {}); }
    } catch (e) { console.error("agenda", e); await falhou(a, "Falha no servidor. Confira a conversa antes de mandar de novo."); }
  }

  const { data: lemb } = await sb.from("wa_conversas").update({ lembrar_avisado: true, status: "aberta" })
    .lte("lembrar_em", iso(agora)).eq("lembrar_avisado", false).select("id,nome,telefone,lembrar_nota");
  for (const l of lemb || []) {
    await mandaAvisos(subs || [], { t: "⏰ Lembrete: " + (l.nome || "+" + l.telefone), b: l.lembrar_nota || "Você pediu para lembrar deste cliente.", c: l.id, n: await contaPendentes() }, String(l.id).replace(/-/g, ""));
  }
  return { ok: true, enviadas, lembretes: lemb?.length || 0 };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);

  if (req.method === "GET") {
    const c = await config();
    if (url.searchParams.get("hub.mode") === "subscribe" && c.verify_token &&
        url.searchParams.get("hub.verify_token") === c.verify_token) {
      return new Response(url.searchParams.get("hub.challenge") || "", { status: 200 });
    }
    return new Response("forbidden", { status: 403 });
  }

  const chave = req.headers.get("x-agenda");
  if (chave) { // relógio do banco
    let c = await config();
    if (!c.agenda_chave) { cfgEm = 0; c = await config(); }
    if (!c.agenda_chave || !(await mesmaChave(chave, c.agenda_chave))) return json({ erro: "acesso negado" }, 403);
    try { return json(await agenda()); } catch (e) { console.error("agenda", e); return json({ erro: "falha" }, 500); }
  }
  if ((req.headers.get("content-type") || "").startsWith("multipart/form-data")) { // foto, PDF ou áudio pelo CRM
    if (+(req.headers.get("content-length") || 0) > 18 * 1048576) return json({ erro: "Arquivo grande demais: o limite é 16 MB." }, 413);
    try {
      const fd = await req.formData();
      return await acaoCrm(req, { acao: "arquivo", conversa_id: fd.get("conversa_id"), legenda: fd.get("legenda"), arquivo: fd.get("arquivo") });
    } catch (e) { console.error("arquivo", e); return json({ erro: "Não deu para enviar o arquivo." }, 500); }
  }

  const corpo = await req.text();
  const sig = req.headers.get("x-hub-signature-256");
  if (sig) { // veio da Meta
    const c = await config();
    if (!(await hmacOk(corpo, sig, c.app_secret))) return new Response("assinatura inválida", { status: 401 });
    try { await webhook(JSON.parse(corpo)); } catch (e) { console.error("webhook", e); }
    return new Response("ok", { status: 200 }); // sempre 200 para a Meta não reenviar sem parar
  }
  let body: any = {};
  try { body = JSON.parse(corpo || "{}"); } catch { return json({ erro: "corpo inválido" }, 400); }
  try { return await acaoCrm(req, body); }
  catch (e) { console.error("crm", e); return json({ erro: "Falha no servidor: " + String((e as Error).message || e).slice(0, 160) }, 500); }
});
