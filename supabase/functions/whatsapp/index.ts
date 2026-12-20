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
//     - lida     {conversa_id}                              marca como lidas (no CRM e no WhatsApp)
//     - midia    {id}                                       baixa foto/áudio/documento recebido
//     - testar   {}                                         confere token e número na Meta
//     - catalogo {ligar?}                                   mostra (e liga) a vitrine do catálogo no número:
//                whatsapp_commerce_settings is_catalog_visible=true, is_cart_enabled=false (compra no site);
//                devolve também a análise de cada produto (aprovado, em análise, reprovado e o motivo)
//
// Dados de acesso: no cofre do banco (Vault, gravados pelo CRM em Atendimento > Ligar o WhatsApp),
// lidos por whatsapp_segredos(). Secrets WHATSAPP_* da Edge Function, se existirem, têm prioridade.
import { createClient } from "npm:@supabase/supabase-js@2";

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

type Cfg = { token?: string; phone_id?: string; waba_id?: string; app_secret?: string; verify_token?: string };
let cfg: Cfg = {}, cfgEm = 0;
async function config(): Promise<Cfg> {
  if (Date.now() - cfgEm < 5 * 60e3 && cfg.token) return cfg;
  const { data } = await sb.rpc("whatsapp_segredos");
  const v = (data || {}) as Cfg;
  const env = (k: string) => Deno.env.get("WHATSAPP_" + k.toUpperCase()) || "";
  cfg = {
    token: env("token") || v.token, phone_id: env("phone_id") || v.phone_id, waba_id: env("waba_id") || v.waba_id,
    app_secret: env("app_secret") || v.app_secret, verify_token: env("verify_token") || v.verify_token,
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

const digitos = (t: string) => String(t || "").replace(/\D/g, "");

async function conversaPor(telefone: string, nome?: string) {
  telefone = digitos(telefone);
  const { data: c } = await sb.from("wa_conversas").select("*").eq("telefone", telefone).maybeSingle();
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
      await sb.from("wa_mensagens").upsert({
        conversa_id: conv.id, wa_id: m.id, direcao: "in", tipo: x.tipo, texto: x.texto, midia: x.midia,
        status: "recebida", responde_a: m.context?.id || null,
        em: new Date(+m.timestamp * 1000).toISOString(), raw: m,
      }, { onConflict: "wa_id", ignoreDuplicates: true });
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
    }
  }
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

  let payload: Record<string, unknown>, texto: string, tipo: string;
  if (body.acao === "enviar") {
    if (!pagos.servico_extra && (await conta("servico")) >= 990) {
      return json({ erro: "Chegou no limite grátis do mês (1.000 respostas). Para não gerar custo, as respostas pelo CRM voltam no dia 1º.", custo: true }, 400);
    }
    texto = String(body.texto || "").trim().slice(0, 4096);
    if (!texto) return json({ erro: "Mensagem vazia." }, 400);
    const aberta = conv.ultima_entrada_em && Date.now() - Date.parse(conv.ultima_entrada_em) < 24 * 3600e3;
    if (!aberta) return json({ erro: "Passou de 24 h desde a última mensagem do cliente. Use um modelo aprovado.", janela: false }, 400);
    tipo = "text";
    payload = { type: "text", text: { body: texto, preview_url: true } };
  } else if (body.acao === "modelo") {
    if (!pagos.ligado) return json({ erro: "Mensagem paga desligada (sem custo). Peça para o cliente chamar no WhatsApp, ou ligue \"Permitir mensagens pagas\" no CRM.", custo: true }, 400);
    if ((await conta("template")) >= (+(pagos.limite ?? 0) || 0)) return json({ erro: "Chegou no limite de mensagens pagas deste mês, definido no CRM.", custo: true }, 400);
    const vars: string[] = (body.variaveis || []).map((v: unknown) => String(v ?? ""));
    tipo = "template";
    texto = String(body.previa || `[modelo ${body.nome}]`);
    payload = {
      type: "template",
      template: {
        name: body.nome, language: { code: body.idioma || "pt_BR" },
        ...(vars.length ? { components: [{ type: "body", parameters: vars.map((t) => ({ type: "text", text: t })) }] } : {}),
      },
    };
  } else return json({ erro: "ação desconhecida" }, 400);

  const r = await graph(`/${c.phone_id}/messages`, c, { messaging_product: "whatsapp", recipient_type: "individual", to: conv.telefone, ...payload });
  if (!r.ok) {
    await sb.from("wa_mensagens").insert({ conversa_id: conv.id, direcao: "out", tipo, texto, status: "falhou", erro: erroMeta(r.j), enviado_por: email });
    return json({ erro: erroMeta(r.j) }, 400);
  }
  const wid = r.j.messages?.[0]?.id || null;
  await sb.from("wa_mensagens").insert({ conversa_id: conv.id, wa_id: wid, direcao: "out", tipo, texto, status: "enviada", enviado_por: email });
  await sb.from("wa_conversas").update({ atendente: email, nao_lidas: 0 }).eq("id", conv.id);
  return json({ ok: true, wa_id: wid });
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
