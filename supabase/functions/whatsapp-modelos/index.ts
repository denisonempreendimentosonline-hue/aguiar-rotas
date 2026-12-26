// Lista e cadastra na Meta os modelos (templates) do WhatsApp da Aguiar. Chamada pelo CRM: {criar?: true, botao_promo?: true}.
// Separada da função whatsapp para mudar textos sem mexer no robô e no recebimento de mensagens.
// Publicar com verify_jwt DESLIGADO: o login é conferido aqui dentro (Supabase Auth + tabela usuarios).
import { createClient } from "npm:@supabase/supabase-js@2";
import { corpoModelo, MODELOS, SAIR } from "./modelos.ts";

const GRAPH = "https://graph.facebook.com/" + (Deno.env.get("WHATSAPP_GRAPH_VERSION") || "v23.0");
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const erroMeta = (j: any) => {
  const e = j?.error || {};
  if (e.code === 190) return "O token da Meta venceu ou é inválido. Gere um token permanente e salve de novo.";
  if (e.code === 10 || e.code === 200) return "O token da Meta não tem a permissão whatsapp_business_management.";
  return (e.error_user_msg || e.message || "A Meta recusou") + (e.code ? ` (código ${e.code})` : "");
};

// Envio pelo servidor, sem o CRM aberto (autorizado pelo Denison em 23/12): chave de uso único no cabeçalho x-rotina.
// O banco guarda só o SHA-256 dela em config id 'whatsapp-rotina' {hash, ate}; a linha é apagada ao usar.
async function rotina(chave: string) {
  if (chave.length < 40) return false;
  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chave)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  const { data } = await sb.from("config").delete().eq("id", "whatsapp-rotina").eq("data->>hash", h).select("data");
  return !!data?.length && Date.parse(data[0].data?.ate) > Date.now();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: user } = jwt ? await sb.auth.getUser(jwt) : { data: null as any };
    const email = String(user?.user?.email || "").toLowerCase();
    const { data: aut } = email ? await sb.from("usuarios").select("email").ilike("email", email.replace(/[%_\\]/g, "\\$&")).maybeSingle() : { data: null };
    if (!aut && !(await rotina(req.headers.get("x-rotina") || ""))) return json({ erro: "acesso negado" }, 403);

    const body = await req.json().catch(() => ({}));
    const { data: seg } = await sb.rpc("whatsapp_segredos");
    const token = Deno.env.get("WHATSAPP_TOKEN") || seg?.token, waba = Deno.env.get("WHATSAPP_WABA_ID") || seg?.waba_id;
    if (!token || !waba) return json({ erro: "Falta salvar o token ou o ID da conta do WhatsApp Business (WABA)." }, 400);
    const graph = async (q: string, b?: unknown, id?: string) => {
      const r = await fetch(id ? `${GRAPH}/${id}` : `${GRAPH}/${waba}/message_templates${q}`, {
        method: b ? "POST" : "GET", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: b ? JSON.stringify(b) : undefined,
      });
      return { ok: r.ok, j: await r.json().catch(() => ({})) };
    };
    const lista = () => graph("?fields=id,name,status,category,language,components,rejected_reason&limit=200");
    let l = await lista();
    if (!l.ok) return json({ erro: erroMeta(l.j) }, 400);
    const nomes = () => new Set((l.j.data || []).filter((t: any) => t.language === "pt_BR").map((t: any) => t.name));
    const erros: { nome: string; erro: string }[] = [];
    if (body.criar) {
      const ja = nomes(), falta = MODELOS.filter((m) => !ja.has(m.nome));
      for (let i = 0; i < falta.length; i += 4) {
        await Promise.all(falta.slice(i, i + 4).map(async (m) => {
          const k = await graph("", corpoModelo(m));
          if (!k.ok) erros.push({ nome: m.nome, erro: erroMeta(k.j) });
        }));
      }
      const nova = await lista();
      if (nova.ok) l = nova;
    }
    const parte = (t: any, tipo: string) => (t.components || []).find((x: any) => x.type === tipo);
    // Põe o botão "Não quero promoção" nas promoções já aprovadas. O texto não muda; a Meta analisa de novo.
    const semBotao = () => (l.j.data || []).filter((t: any) => t.language === "pt_BR" && t.status === "APPROVED"
      && MODELOS.some((m) => m.nome === t.name && m.cat === "MARKETING")
      && !(parte(t, "BUTTONS")?.buttons || []).some((b: any) => b.text === SAIR.text));
    if (body.botao_promo) {
      for (const t of semBotao()) {
        const { components } = corpoModelo(MODELOS.find((m) => m.nome === t.name)!);
        const k = await graph("", { components }, t.id);
        if (!k.ok) erros.push({ nome: t.name, erro: erroMeta(k.j) });
      }
      const nova = await lista();
      if (nova.ok) l = nova;
    }
    const tem = nomes();
    return json({
      ok: true, erros, sem_botao: semBotao().length, faltam: MODELOS.filter((m) => !tem.has(m.nome)).map((m) => m.nome),
      modelos: (l.j.data || []).map((t: any) => ({
        nome: t.name, idioma: t.language, status: t.status, categoria: t.category, motivo: t.rejected_reason || "",
        texto: parte(t, "BODY")?.text || "", botoes: (parte(t, "BUTTONS")?.buttons || []).map((b: any) => b.text),
      })),
    });
  } catch (e) {
    console.error("modelos", e);
    return json({ erro: "Falha no servidor: " + String((e as Error).message || e).slice(0, 160) }, 500);
  }
});
