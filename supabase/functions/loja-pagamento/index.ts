// Pagamento da loja pela InfinitePay (Checkout Integrado).
// Uma função só, chamada de três jeitos:
//  1) pelo site, com {codigo}: cria (ou reaproveita) o link de pagamento do pedido;
//  2) pelo site, ao voltar do pagamento, com {codigo, transaction_nsu, slug}: confere e confirma;
//  3) pela InfinitePay (webhook, ?evento=webhook): confere no /payment_check e confirma.
// O webhook da InfinitePay não tem assinatura: nunca confiar no corpo, sempre conferir no /payment_check.
// Chave da API: no cofre do banco (Vault, nome infinitepay_api_key, gravada pelo CRM em Financeiro)
// ou, se existir, no Secret INFINITEPAY_API_KEY. INFINITEPAY_HANDLE é opcional.
import { createClient } from "npm:@supabase/supabase-js@2";

const HANDLE = Deno.env.get("INFINITEPAY_HANDLE") || "vlamir-menezes-aguiar";
let KEY = Deno.env.get("INFINITEPAY_API_KEY") || "";
const TAXA = 0.042; // crédito à vista, plano "Em 1 dia útil" (dez/2026)
const SITE = "https://aguiardistribuicao.com.br/loja/";
const API = "https://api.checkout.infinitepay.io";
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const sb = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const hdr = () => ({ "Content-Type": "application/json", ...(KEY ? { "X-Api-Key": KEY } : {}) });

async function pedidoPor(codigo: string) {
  if (!codigo || codigo.length < 16) return null;
  const { data } = await sb.from("crm_pedidos")
    .select("id,codigo,numero,total,pag_status,pag_metodo,pag_ref,criado_em,contato,obs,crm_pedido_itens(descricao,qtd,preco)")
    .eq("codigo", codigo).eq("origem", "site").maybeSingle();
  return data;
}

// A conta da InfinitePay já repassa a taxa do cartão ao cliente (ela mesma soma no crédito).
// Por isso o link leva só os itens: Pix sai pelo preço normal, e no cartão a InfinitePay acrescenta a taxa.
// total_cartao é só uma estimativa para o site mostrar (crédito à vista).
function valores(total: number) {
  const t = Math.round(total * 100);
  return { t, cartao: Math.ceil(t / (1 - TAXA)) };
}

async function criarLink(p: any) {
  const v = valores(+p.total);
  // O link vence em 3 dias. Guardado como "link:<quando>|<url>" (sem data nos antigos: vale a data do pedido).
  // Com mais de 2 dias e meio, cria outro: quem volta depois não cai em link vencido (28/12).
  const g = String(p.pag_ref || "").match(/^link:(?:(\d+)\|)?(.+)$/);
  if (g && Date.now() - (+g[1] || Date.parse(p.criado_em)) < 2.5 * 864e5) {
    return { url: g[2], total: v.t / 100, total_cartao: v.cartao / 100 };
  }
  const items = (p.crm_pedido_itens || []).map((i: any) => ({
    description: String(i.descricao || "Produto").slice(0, 120),
    quantity: Math.max(1, Math.round(+i.qtd)),
    price: Math.round(+i.preco * 100),
  }));
  const body: Record<string, unknown> = {
    handle: HANDLE,
    items,
    order_nsu: p.codigo,
    redirect_url: SITE + "?pg=" + p.codigo,
    webhook_url: URL_SB + "/functions/v1/loja-pagamento?evento=webhook",
    // Só o nome: o telefone preenchido aqui fica travado no checkout, e o código por SMS vai para ele.
    // Se o cliente digitou errado no site, não conseguiria pagar. Ele digita o telefone lá.
    customer: { name: String(p.contato?.nome || "").slice(0, 80) },
  };
  if (KEY) {
    const ate = new Date(Date.now() + 3 * 864e5).toISOString();
    body.options = {
      single_payment: true,
      valid_until: ate,
      payment_methods_enabled: ["credit_card", "pix"],
    };
  }
  const r = await fetch(API + "/links", { method: "POST", headers: hdr(), body: JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.url) { console.error("links", r.status, JSON.stringify(j)); throw new Error("link"); }
  await sb.from("crm_pedidos").update({ pag_ref: `link:${Date.now()}|${j.url}` }).eq("id", p.id).neq("pag_status", "pago");
  return { url: j.url, total: v.t / 100, total_cartao: v.cartao / 100 };
}

async function conferir(codigo: string, transaction_nsu: string, slug: string) {
  const p = await pedidoPor(codigo);
  if (!p) return { ok: false, motivo: "pedido" };
  if (p.pag_status === "pago") return { ok: true, pago: true };
  if (!transaction_nsu || !slug) return { ok: false, motivo: "dados" };
  const r = await fetch(API + "/payment_check", {
    method: "POST", headers: hdr(),
    body: JSON.stringify({ handle: HANDLE, order_nsu: codigo, transaction_nsu, slug }),
  });
  const c = await r.json().catch(() => null);
  if (!c?.success || !c?.paid) return { ok: true, pago: false };
  const total = +p.total, pagoV = (+c.paid_amount || +c.amount || 0) / 100;
  // O cliente pode pagar mais que o total (acréscimo do cartão, juros do parcelado): conta o total do pedido.
  const vPago = pagoV + 0.05 >= total ? total : pagoV;
  const { data: ok } = await sb.rpc("loja_confirmar_pagamento", { cod: codigo, ref: "infinitepay:" + transaction_nsu, v_pago: vPago });
  if (ok) {
    const pix = c.capture_method === "pix";
    const { data: conta } = await sb.from("crm_contas").select("id").eq("integracao", "gateway").eq("ativo", true).order("ordem").limit(1).maybeSingle();
    await sb.from("crm_financeiro").update({ conta_id: conta?.id ?? null, forma: pix ? "Pix" : "Cartão" }).eq("pedido_id", p.id).eq("obs", "site-pago");
    const extra = pix ? "Pix" : `cartão ${c.installments || 1}x, o cliente pagou R$ ${pagoV.toFixed(2).replace(".", ",")} com a taxa da InfinitePay`;
    await sb.from("crm_pedidos").update({
      forma_pagamento: pix ? "Pix" : "Cartão", pag_metodo: pix ? "pix" : "credito",
      obs: (p.obs ? p.obs + " · " : "") + "Pago na InfinitePay (" + extra + ")",
    }).eq("id", p.id);
  }
  return { ok: true, pago: !!ok };
}

// Lê a chave do cofre (cache de 5 minutos, para pegar a troca de chave sem novo deploy).
let lidoEm = 0;
async function carregaChave() {
  if (Deno.env.get("INFINITEPAY_API_KEY") || Date.now() - lidoEm < 300000) return;
  const { data, error } = await sb.rpc("infinitepay_chave");
  if (!error) { KEY = String(data || "").trim(); if (KEY) lidoEm = Date.now(); }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "método" }, 405);
  const u = new URL(req.url);
  let b: any = {};
  try { b = await req.json(); } catch { return json({ erro: "corpo" }, 400); }
  try {
    await carregaChave();
    if (u.searchParams.get("evento") === "webhook") {
      const r = await conferir(String(b.order_nsu || ""), String(b.transaction_nsu || ""), String(b.invoice_slug || b.slug || ""));
      return json({ success: true, message: null, ...r });
    }
    const codigo = String(b.codigo || "");
    if (b.transaction_nsu && b.slug) return json(await conferir(codigo, String(b.transaction_nsu), String(b.slug)));
    const p = await pedidoPor(codigo);
    if (!p) return json({ erro: "Pedido não encontrado" }, 404);
    if (p.pag_status === "pago") return json({ pago: true });
    // Sem a chave não dá para criar o link: o site mostra "pagamento em ativação".
    if (!KEY) return json({ ativando: true });
    return json(await criarLink(p));
  } catch (e) {
    console.error(e);
    return json({ erro: "Não foi possível preparar o pagamento agora" }, 502);
  }
});
