// LISTA OFICIAL dos modelos (templates) da Aguiar para falar com o cliente depois das 24 h (23/12).
// UTILITY: assunto que o cliente já tem com a Aguiar (pedido, entrega, conta). MARKETING: convite para comprar.
// A Meta confere a categoria e pode trocar UTILITY por MARKETING (mais caro): o CRM mostra a que valeu.
// Regras da Meta: o texto não pode começar nem terminar com variável, e toda variável precisa de exemplo.
// Modelo já criado na Meta não muda sozinho: para trocar o texto, crie outro nome. Exceção (28/12): o botão
// "Não quero promoção" entra nas promoções já criadas pela ação {botao_promo: true}, e a Meta analisa de novo.
export type Modelo = { nome: string; cat: "UTILITY" | "MARKETING"; texto: string; ex: string[]; link?: "site" | "catalogo" };
const LINKS = {
  site: { type: "URL", text: "Ver o site", url: "https://aguiardistribuicao.com.br/loja/" },
  catalogo: { type: "URL", text: "Ver o catálogo", url: "https://aguiardistribuicao.com.br/loja/catalogo-aguiar.pdf" },
};
export const MODELOS: Modelo[] = [
  { nome: "aguiar_retorno", cat: "UTILITY", ex: ["Maria", "a entrega do seu pedido"], texto: "Olá, {{1}}! Aqui é da Aguiar Representações. Você falou com a gente sobre {{2}} e queremos concluir o seu atendimento. Pode responder por aqui?" },
  { nome: "aguiar_entrega", cat: "UTILITY", ex: ["Maria", "1025", "quinta-feira, 15/01"], texto: "Olá, {{1}}! O seu pedido {{2}} da Aguiar Representações sai para entrega {{3}}. Qualquer dúvida, responda esta mensagem." },
  { nome: "aguiar_entrega_remarcada", cat: "UTILITY", ex: ["Maria", "1025", "sexta-feira, 16/01"], texto: "Olá, {{1}}! A entrega do seu pedido {{2}} da Aguiar Representações foi remarcada para {{3}}. Se não puder receber nesse dia, responda esta mensagem." },
  { nome: "aguiar_cobranca", cat: "UTILITY", ex: ["Maria", "R$ 150,00", "20/01/2027"], texto: "Olá, {{1}}! Lembrete da Aguiar Representações: a sua conta de {{2}} vence em {{3}}. Se já pagou, desconsidere esta mensagem." },
  { nome: "aguiar_conta_vencida", cat: "UTILITY", ex: ["Maria", "R$ 150,00", "10/01/2027"], texto: "Olá, {{1}}! Aqui é da Aguiar Representações. A sua conta de {{2}} venceu em {{3}} e ainda está em aberto. Se já pagou, desconsidere. Se precisar combinar o pagamento, responda esta mensagem." },
  { nome: "aguiar_pagamento_recebido", cat: "UTILITY", ex: ["Maria", "R$ 150,00", "20/01/2027"], texto: "Olá, {{1}}! A Aguiar Representações confirma o recebimento do seu pagamento de {{2}} em {{3}}. Obrigado!" },
  { nome: "aguiar_pedido_confirmado", cat: "UTILITY", ex: ["Maria", "1025", "R$ 180,00", "quinta-feira, 15/01"], texto: "Olá, {{1}}! A Aguiar Representações confirmou o seu pedido {{2}}, no valor de {{3}}. A entrega está prevista para {{4}}. Qualquer dúvida, responda esta mensagem." },
  { nome: "aguiar_aguardando_pagamento", cat: "UTILITY", ex: ["Maria", "1025", "R$ 180,00"], texto: "Olá, {{1}}! O seu pedido {{2}} na Aguiar Representações, no valor de {{3}}, está aguardando o pagamento. Assim que ele for confirmado, marcamos a entrega. Se teve algum problema para pagar, responda esta mensagem." },
  { nome: "aguiar_entrega_nao_feita", cat: "UTILITY", ex: ["Maria", "1025"], texto: "Olá, {{1}}! Passamos no seu comércio para entregar o pedido {{2}} da Aguiar Representações e não conseguimos fazer a entrega. Responda esta mensagem para combinarmos um novo dia." },
  { nome: "aguiar_item_em_falta", cat: "UTILITY", ex: ["Maria", "1025", "Bananada Lisa"], texto: "Olá, {{1}}! Sobre o seu pedido {{2}} na Aguiar Representações: o item {{3}} está em falta no momento. Responda esta mensagem para dizer se prefere trocar o item ou receber só o restante do pedido." },
  { nome: "aguiar_nota_fiscal", cat: "UTILITY", ex: ["Maria", "1025"], texto: "Olá, {{1}}! A nota fiscal do seu pedido {{2}} na Aguiar Representações já foi emitida. Responda esta mensagem para receber o PDF por aqui." },
  { nome: "aguiar_reposicao", cat: "MARKETING", link: "site", ex: ["Maria"], texto: "Olá, {{1}}! Aqui é da Aguiar Representações. Como está o seu estoque de doces e biscoitos? Se precisar repor, é só fazer o pedido no nosso site, ou responder esta mensagem se tiver alguma dúvida." },
  // No lugar de aguiar_rota_no_bairro (27/12), que empurrava demais para o site: avisa da visita, o site é opcional.
  { nome: "aguiar_visita_rota", cat: "MARKETING", link: "site", ex: ["Maria", "amanhã, segunda-feira, 12/01"], texto: "Olá, {{1}}! Aqui é da Aguiar Representações. O seu comércio está na nossa rota: {{2}}, estaremos passando aí para fazer a visita. 🚚\n\nNão compre doces e biscoitos em outro lugar, espere a gente! 😊\n\nSe quiser adiantar, também pode fazer o pedido pelo nosso site, e levamos nessa mesma visita. É só se preferir: passamos aí de qualquer forma." },
  { nome: "aguiar_novidade", cat: "MARKETING", link: "site", ex: ["Maria", "Doce de banana Saborizo 660 g"], texto: "Olá, {{1}}! Chegou novidade na Aguiar Representações: {{2}}. Veja o preço e faça o seu pedido no nosso site." },
  { nome: "aguiar_boas_vindas", cat: "MARKETING", link: "catalogo", ex: ["Maria"], texto: "Olá, {{1}}! Obrigado pelo contato com a Aguiar Representações. Temos biscoito de goma, paçocas, doces regionais e tempero para o seu comércio. O pedido é feito no site, com Pix ou cartão e mínimo de R$ 100, e a entrega é no dia da rota do seu bairro. Veja o nosso catálogo." },
  { nome: "aguiar_biscoito_goma", cat: "MARKETING", link: "site", ex: ["Maria"], texto: "Olá, {{1}}! O biscoito de goma Rio Real, o carro-chefe da Aguiar Representações, está disponível para o seu comércio, vendido em fardo. Veja o preço e faça o seu pedido no nosso site." },
  { nome: "aguiar_pacocas", cat: "MARKETING", link: "site", ex: ["Maria"], texto: "Olá, {{1}}! Paçoca é aquele doce que sai bem no balcão. A Aguiar Representações tem Big Rolha, Molecão e Biriba com doce de leite, em potes fechados. Veja os preços e faça o seu pedido no nosso site." },
  { nome: "aguiar_voltou_estoque", cat: "MARKETING", link: "site", ex: ["Maria", "Bolachinha de goma Rio Real 35g"], texto: "Olá, {{1}}! O produto {{2}} voltou ao estoque da Aguiar Representações. Garanta o seu no nosso site, ou responda esta mensagem se tiver alguma dúvida." },
  { nome: "aguiar_saudade", cat: "MARKETING", link: "site", ex: ["Maria"], texto: "Olá, {{1}}! Aqui é da Aguiar Representações. Faz um tempinho que você não compra com a gente e queremos continuar atendendo o seu comércio. Tem algo que podemos melhorar? Responda esta mensagem, ou veja as opções no nosso site." },
];
export const SAIR = { type: "QUICK_REPLY", text: "Não quero promoção" };
export const corpoModelo = (m: Modelo) => ({
  name: m.nome, language: "pt_BR", category: m.cat,
  components: [
    { type: "BODY", text: m.texto, example: { body_text: [m.ex] } },
    ...(m.link ? [{ type: "BUTTONS", buttons: [LINKS[m.link], ...(m.cat === "MARKETING" ? [SAIR] : [])] }] : []),
  ],
});
