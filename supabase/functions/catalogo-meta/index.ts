// Lista de produtos (feed) para o catálogo do WhatsApp Business, no Gerenciador de Comércio da Meta.
// Publicada em 20/12/2026, com verify_jwt DESLIGADO (a Meta busca o arquivo sem login).
// Endereço: https://rnkbibcxpojvisygxqnp.supabase.co/functions/v1/catalogo-meta
// No Gerenciador de Comércio: Catálogo > Fontes de dados > Feed de dados > "Usar um URL" com atualização diária.
// Lê a view pública loja_produtos (a mesma da loja, pela chave anon): o catálogo segue o cadastro sozinho.
// É só vitrine: cada produto leva o link do site, onde a compra acontece (carrinho do WhatsApp desligado).

const SITE = "https://aguiardistribuicao.com.br/loja/";

const brl = (v: number) => "R$ " + v.toFixed(2).replace(".", ",");
const fotoUrl = (u: string) =>
  String(u || "").replace("https://denisonempreendimentosonline-hue.github.io/aguiar-rotas/", "https://aguiardistribuicao.com.br/");
const csv = (v: unknown) => {
  const s = String(v ?? "").replace(/\s+/g, " ").trim();
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

Deno.serve(async () => {
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_ANON_KEY")!;
  const r = await fetch(url + "/rest/v1/loja_produtos?select=*&order=nome", {
    headers: { apikey: key, Authorization: "Bearer " + key },
  });
  if (!r.ok) return new Response("erro ao ler os produtos", { status: 502 });
  const ps = (await r.json()) as Record<string, any>[];

  const cols = ["id", "title", "description", "availability", "condition", "price", "link", "image_link", "brand", "product_type"];
  const linhas = [cols.join(",")];
  for (const p of ps) {
    const preco = +p.preco || 0;
    if (preco <= 0 || !p.foto_url) continue; // a Meta exige preço e foto
    const falta = p.disponivel === false || (p.estoque != null && +p.estoque <= 0);
    const partes = [p.descricao, p.peso ? "Peso: " + p.peso + "." : ""];
    if (p.un_por_emb) partes.push(`${p.un_por_emb} unidades por ${p.unidade || "embalagem"}.`);
    if (+p.preco_atacado > 0 && +p.preco_atacado < preco)
      partes.push(`Atacado: a partir de ${+p.atacado_min || 1}, ${brl(+p.preco_atacado)} cada.`);
    partes.push("Pedido pelo site aguiardistribuicao.com.br (pedido mínimo R$ 100,00). Entrega no dia da rota do seu bairro.");
    const titulo = String(p.nome);
    linhas.push([
      p.id,
      titulo.slice(0, 200),
      partes.filter(Boolean).join(" ").slice(0, 5000),
      falta ? "out of stock" : "in stock",
      "new",
      preco.toFixed(2) + " BRL",
      SITE,
      fotoUrl(p.foto_url),
      "Aguiar Representações",
      p.categoria || "Outros",
    ].map(csv).join(","));
  }
  return new Response(linhas.join("\n") + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'inline; filename="catalogo-aguiar.csv"',
      "Cache-Control": "max-age=600",
    },
  });
});
