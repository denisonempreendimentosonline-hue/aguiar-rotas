// Diagnóstico (só leitura) do catálogo da Aguiar na Meta: por que um produto não aparece no WhatsApp.
// Publicar com verify_jwt DESLIGADO: só responde com a chave de uso único no cabeçalho x-rotina
// (SHA-256 e validade em config id 'whatsapp-rotina' {hash, ate}; a linha é apagada ao usar).
import { createClient } from "npm:@supabase/supabase-js@2";

const GRAPH = "https://graph.facebook.com/" + (Deno.env.get("WHATSAPP_GRAPH_VERSION") || "v23.0");
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

async function rotina(chave: string) {
  if (chave.length < 40) return false;
  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chave)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  const { data } = await sb.from("config").delete().eq("id", "whatsapp-rotina").eq("data->>hash", h).select("data");
  return !!data?.length && Date.parse(data[0].data?.ate) > Date.now();
}

Deno.serve(async (req) => {
  try {
    if (!(await rotina(req.headers.get("x-rotina") || ""))) return json({ erro: "acesso negado" }, 403);
    const { data: seg } = await sb.rpc("whatsapp_segredos");
    if (!seg?.token || !seg?.waba_id) return json({ erro: "Falta o token ou a WABA." }, 400);
    const get = async (p: string) => {
      const r = await fetch(GRAPH + p, { headers: { Authorization: "Bearer " + seg.token } });
      const j = await r.json().catch(() => ({}));
      return r.ok ? (j.data ?? j) : { erro: j?.error?.error_user_msg || j?.error?.message || "recusado", codigo: j?.error?.code };
    };
    const [ajuste, catalogos] = await Promise.all([
      get(`/${seg.phone_id}/whatsapp_commerce_settings`),
      get(`/${seg.waba_id}/product_catalogs?fields=id,name,product_count`),
    ]);
    const detalhe = await Promise.all((Array.isArray(catalogos) ? catalogos : []).map(async (c: any) => {
      const [produtos, revisao, erros, capac, feeds, conjuntos, diag] = await Promise.all([
        get(`/${c.id}/products?fields=retailer_id,name,review_status,visibility,availability,price,inventory&limit=200`),
        get(`/${c.id}/products?fields=retailer_id,review_rejection_reasons&limit=200`),
        get(`/${c.id}/products?fields=retailer_id,errors&limit=200`),
        get(`/${c.id}/products?fields=retailer_id,capability_to_review_status&limit=200`),
        get(`/${c.id}/product_feeds?fields=id,name,schedule,latest_upload`),
        get(`/${c.id}/product_sets?fields=id,name,product_count,filter`),
        get(`/${c.id}/diagnostics`),
      ]);
      return { id: c.id, nome: c.name, total: c.product_count, produtos, revisao, erros, capac, feeds, conjuntos, diag };
    }));
    return json({ ajuste, catalogos, detalhe });
  } catch (e) {
    console.error("catalogo", e);
    return json({ erro: "Falha no servidor: " + String((e as Error).message || e).slice(0, 160) }, 500);
  }
});
