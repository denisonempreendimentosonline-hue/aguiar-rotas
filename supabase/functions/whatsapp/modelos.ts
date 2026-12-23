// Modelos (templates) da Aguiar para falar com o cliente depois das 24 h (23/12).
// UTILITY: assunto que o cliente já tem com a Aguiar (pedido, entrega, conta). MARKETING: convite para comprar.
// A Meta confere a categoria e pode trocar UTILITY por MARKETING (mais caro): o CRM mostra a que valeu.
// Regras da Meta: o texto não pode começar nem terminar com variável, e toda variável precisa de exemplo.
export type Modelo = { nome: string; cat: "UTILITY" | "MARKETING"; texto: string; ex: string[]; site?: boolean };
export const MODELOS: Modelo[] = [
  { nome: "aguiar_retorno", cat: "UTILITY", ex: ["Maria", "a entrega do seu pedido"], texto: "Olá, {{1}}! Aqui é da Aguiar Representações. Você falou com a gente sobre {{2}} e queremos concluir o seu atendimento. Pode responder por aqui?" },
  { nome: "aguiar_entrega", cat: "UTILITY", ex: ["Maria", "1025", "quinta-feira, 15/01"], texto: "Olá, {{1}}! O seu pedido {{2}} da Aguiar Representações sai para entrega {{3}}. Qualquer dúvida, responda esta mensagem." },
  { nome: "aguiar_entrega_remarcada", cat: "UTILITY", ex: ["Maria", "1025", "sexta-feira, 16/01"], texto: "Olá, {{1}}! A entrega do seu pedido {{2}} da Aguiar Representações foi remarcada para {{3}}. Se não puder receber nesse dia, responda esta mensagem." },
  { nome: "aguiar_cobranca", cat: "UTILITY", ex: ["Maria", "R$ 150,00", "20/01/2027"], texto: "Olá, {{1}}! Lembrete da Aguiar Representações: a sua conta de {{2}} vence em {{3}}. Se já pagou, desconsidere esta mensagem." },
  { nome: "aguiar_conta_vencida", cat: "UTILITY", ex: ["Maria", "R$ 150,00", "10/01/2027"], texto: "Olá, {{1}}! Aqui é da Aguiar Representações. A sua conta de {{2}} venceu em {{3}} e ainda está em aberto. Se já pagou, desconsidere. Se precisar combinar o pagamento, responda esta mensagem." },
  { nome: "aguiar_pagamento_recebido", cat: "UTILITY", ex: ["Maria", "R$ 150,00", "20/01/2027"], texto: "Olá, {{1}}! A Aguiar Representações confirma o recebimento do seu pagamento de {{2}} em {{3}}. Obrigado!" },
  { nome: "aguiar_reposicao", cat: "MARKETING", site: true, ex: ["Maria"], texto: "Olá, {{1}}! Aqui é da Aguiar Representações. Como está o seu estoque de doces e biscoitos? Se precisar repor, é só fazer o pedido no nosso site, ou responder esta mensagem se tiver alguma dúvida." },
  { nome: "aguiar_rota_no_bairro", cat: "MARKETING", site: true, ex: ["Maria", "Siqueira Campos", "segunda-feira, 12/01"], texto: "Olá, {{1}}! A rota da Aguiar Representações passa em {{2}} {{3}}. Faça o seu pedido no site antes e receba nesse dia. Qualquer dúvida, responda esta mensagem." },
  { nome: "aguiar_novidade", cat: "MARKETING", site: true, ex: ["Maria", "Doce de banana Saborizo 660 g"], texto: "Olá, {{1}}! Chegou novidade na Aguiar Representações: {{2}}. Veja o preço e faça o seu pedido no nosso site." },
];
export const corpoModelo = (m: Modelo) => ({
  name: m.nome, language: "pt_BR", category: m.cat,
  components: [
    { type: "BODY", text: m.texto, example: { body_text: [m.ex] } },
    ...(m.site ? [{ type: "BUTTONS", buttons: [{ type: "URL", text: "Ver o site", url: "https://aguiardistribuicao.com.br/loja/" }] }] : []),
  ],
});
