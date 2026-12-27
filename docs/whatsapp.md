# Atendimento pelo WhatsApp Business no CRM

Montado em 19/12/2026 com a **API oficial da Meta** (escolha do Denison: a mais segura, sem risco de banimento).
**Banco e servidor já ativados em 19/12** (tabelas criadas, função `whatsapp` publicada). **O número novo já está ligado na Meta e funcionando** (Denison confirmou em 27/12; há mensagens reais entrando e saindo desde 20/12). Mensagens pagas liberadas com limite de 30 por mês. Como usar no dia a dia: vídeo e PDF `midia/treinamento/treinamento-whatsapp`.

## Custo zero (decisão do Denison, 19/12)
- Uso principal: **receptivo** (o cliente chama, a Aguiar responde). Responder em até 24 h é grátis até 1.000 respostas por mês.
- **Trava no servidor:** o CRM para de responder em 990 no mês (folga antes da 1.001ª, que seria paga). Volta no dia 1º.
- **Mensagens pagas (modelos) vêm desligadas.** Para chamar um cliente que não escreveu nas últimas 24 h, o CRM mostra **"Convidar pelo meu WhatsApp"**: abre o WhatsApp pessoal de quem está usando, com um convite pronto e o link do número da Aguiar. O cliente chama, e a conversa segue grátis pelo CRM.
- Se um dia quiser mandar aviso de entrega ou cobrança fora das 24 h: Atendimento, engrenagem, aba "Custo", marcar **"Permitir mensagens pagas"** e pôr um limite por mês (R$ 0,035 o aviso, R$ 0,32 a promoção). O servidor confere o limite. Fica em `config` id `whatsapp` → `pagos {ligado, limite}`.
- O contador "Custo deste mês" mostra respostas usadas (de 1.000) e mensagens pagas.

## ⚠️ O chip novo
Para a API oficial, o número **não pode estar ativo no aplicativo WhatsApp / WhatsApp Business do celular**. A Meta recusa o cadastro de número que está em uso no app.
- Se o chip ainda não foi ativado no app: **não ativar**. Basta o chip num celular para receber o SMS (ou ligação) com o código da Meta.
- Se já ativou: tudo bem. No app, **Configurações > Conta > Apagar minha conta** com esse número, esperar uns minutos e então cadastrar o número na Meta.
- Existe um modo "coexistência" (app e API juntos), mas o cadastro passa por empresas parceiras da Meta. Não é o caminho deste projeto.
- Depois de ligado, o atendimento é feito **pelo CRM** (funciona no celular, instalado como app).

## Como vai funcionar

1. O cliente manda mensagem para o WhatsApp da Aguiar.
2. A Meta avisa o nosso servidor (Edge Function `whatsapp`), que grava a conversa no banco e, quando acha o telefone na carteira, já liga a conversa ao cliente.
3. No CRM, aba **Atendimento**: lista de conversas (abertas, não lidas, todas), o chat, respostas prontas com um toque, botão **Ficha** do cliente (com última compra e conta em aberto), **Vincular** a um cliente ou criar um novo cadastro, e **Resolver** (registra o atendimento no histórico do cliente).
4. A resposta escrita no CRM sai pelo WhatsApp da Aguiar. Aparecem os tiques de enviada, entregue e lida.
5. Fotos, áudios e documentos recebidos abrem pelo botão "Ver foto", "Ouvir áudio" ou "Abrir arquivo".

Regra do negócio que continua valendo: **pedido é pelo site**. A resposta pronta "Os pedidos são feitos pelo nosso site…" já está na lista.

### A regra das 24 horas (da Meta, não nossa)
- Depois que o cliente escreve, a Aguiar pode responder **o que quiser por 24 horas**. A tela mostra quanto tempo falta.
- Passou de 24 horas, ou para **puxar conversa** com quem não escreveu, só dá para mandar um **modelo aprovado** pela Meta (botão "Modelo"). Quando o cliente responde, abre de novo a janela de 24 horas.
- **Modelos (23/12):** os 19 textos ficam em `supabase/functions/whatsapp-modelos/modelos.ts`. No CRM, Atendimento, quadro **"Mensagens depois das 24 h"**, o botão **"Criar modelos e ligar"** cadastra todos na Meta e libera até 30 mensagens pagas por mês. O quadro mostra a situação e a categoria que a Meta deu a cada um.
  - Aviso (utilidade): retomar atendimento, aviso de entrega, entrega remarcada, lembrete de vencimento, conta vencida, pagamento recebido, pedido confirmado, aguardando pagamento, entrega não feita, item em falta, nota fiscal.
  - Promoção (marketing, com botão "Ver o site"): repor o estoque, a rota vai passar no bairro, produto novo, boas-vindas com catálogo, biscoito de goma, paçocas, voltou ao estoque, cliente sumido.
  - A Meta pode trocar "aviso" por "promoção" (o mais provável é o "retomar atendimento"): aí custa o preço de promoção.
  - Quando o cliente responde a um modelo, o robô fica quieto e a conversa vai para a equipe (até 7 dias).

## Quanto custa (Meta, dez/2026, conferir na hora de ligar)
- Respostas dentro das 24 horas: as **primeiras 1.000 por mês são grátis** (por número). Depois disso, cobra por mensagem.
- Sem mensagens pagas ligadas, **o custo é zero**.
- Modelo de utilidade (retorno, entrega, cobrança) fora das 24 horas: **R$ 0,035 por mensagem** entregue no Brasil (US$ 0,0068).
- Modelo de marketing (promoção): **R$ 0,3217 por mensagem** entregue (US$ 0,0625).
- Para não travar, precisa ter **forma de pagamento cadastrada** na Meta (Billing Hub). Compras e cartão: feitos pelo Denison.
- Não há mensalidade nossa: o servidor (Supabase) já é o que usamos.

## O que o Denison precisa providenciar

1. **Chip novo da Aguiar (comprado em 19/12)**, fora do aplicativo WhatsApp (ver o aviso acima). Precisa receber SMS ou ligação para o código.
2. **Conta no Facebook:** a conta antiga do próprio Denison (19/12). Ligar a verificação em duas etapas e, depois, pôr o Vlamir como segundo administrador do portfólio, para a empresa não ficar presa a uma conta só.
3. **Portfólio empresarial na Meta** (business.facebook.com): nome Aguiar Representações, CNPJ 43.684.591/0001-76, site aguiardistribuicao.com.br, e-mail da empresa. Depois pedir a **verificação da empresa** (manda o cartão CNPJ). Sem verificação funciona, mas com limite de conversas novas por dia.
4. **App na Meta** (developers.facebook.com, Meus apps, Criar app, tipo "Empresa", produto **WhatsApp**). Lá aparecem:
   - **ID do número de telefone** (Phone number ID);
   - **ID da conta do WhatsApp Business** (WABA ID);
   - **Chave secreta do app** (Configurações do app, Básico, App Secret).
5. **Token permanente**: no Gerenciador de Negócios, Usuários, **Usuários do sistema**, criar um usuário "CRM Aguiar" (Administrador), dar acesso ao app e à conta do WhatsApp, e gerar token **sem validade** com as permissões `whatsapp_business_messaging` e `whatsapp_business_management`. (O token temporário da tela de teste vence em 24 h.)
6. **Perfil do WhatsApp**: nome de exibição "Aguiar Representações" (a Meta aprova), foto com o logo, descrição com o slogan "Representação que voa alto", endereço e site.

**Nada disso deve ser enviado no chat com o Claude.** Os dados de acesso são colados direto no CRM.

## Passo a passo para ligar (quando tiver os itens acima)

1. ~~Aplicar a estrutura e publicar a função~~ **feito em 19/12** (`supabase/migrations/20261219_whatsapp.sql`, função `whatsapp` com verify_jwt desligado; testado: recusa quem não tem login e aviso sem assinatura da Meta).
2. No CRM (app próprio, aguiardistribuicao.com.br/crm), aba **Atendimento**, engrenagem, **Conexão**: colar token, ID do número, ID da conta, App Secret e tocar em **Gerar** na senha do webhook. **Salvar no cofre**. Depois **Testar conexão** (mostra o nome e o número).
3. No app da Meta, WhatsApp, **Configuração**, Webhook:
   - URL de retorno: `https://rnkbibcxpojvisygxqnp.supabase.co/functions/v1/whatsapp` (botão Copiar no CRM);
   - Token de verificação: a mesma senha gerada no CRM;
   - Em "Campos do webhook", assinar **messages**.
4. (Opcional) para falar depois das 24 h: cadastrar a forma de pagamento na Meta e tocar em "Criar modelos e ligar" no CRM.
5. Teste: mandar "oi" de outro celular para o número da Aguiar. Aparece no CRM em segundos (a tela atualiza sozinha a cada 8 s). Responder pelo CRM.

## Onde fica cada coisa (técnico)

- `supabase/migrations/20261219_whatsapp.sql`:
  - `wa_conversas` (um número por linha; `ultima_entrada_em` controla a janela de 24 h; `nao_lidas`; `status` aberta/resolvida; `cliente_id`/`prospect_id`);
  - `wa_mensagens` (`wa_id` único da Meta, `direcao` in/out, `status` recebida/enviada/entregue/lida/falhou, `midia` {id, mime, nome});
  - gatilho `wa_resumo`;
  - `wa_cliente_por_telefone(t)`: compara DDD + últimos 8 dígitos, porque a Meta às vezes manda o celular sem o 9 e a carteira tem números sem o 9 (testado: achou cliente da carteira);
  - cofre: `whatsapp_salvar_config(cfg)` e `whatsapp_status()` (só `autorizado()`), `whatsapp_segredos()` (só `service_role`). Nomes no Vault: `whatsapp_token`, `whatsapp_phone_id`, `whatsapp_waba_id`, `whatsapp_app_secret`, `whatsapp_verify_token`. Secrets `WHATSAPP_*` da função, se existirem, têm prioridade.
- `supabase/functions/whatsapp/index.ts`:
  - GET: verificação do webhook;
  - POST da Meta: confere `X-Hub-Signature-256` com o App Secret, grava mensagens e status;
  - POST do CRM (JWT do Supabase + e-mail em `usuarios`): `enviar`, `modelo`, `lida`, `midia`, `testar`. Graph API `v23.0` (troca por `WHATSAPP_GRAPH_VERSION`).
- CRM: aba `atend` (`vAtend()` e funções `wa*` em `crm/app.js`, estilos `.wa*` em `crm/index.html`). Respostas prontas e modelos em `config` id `whatsapp` (`respostas`, `modelos`), editáveis no CRM. Cache `aguiar-crm-v6`.
- No artifact do claude.ai a aba só mostra as conversas; responder e salvar o token exige o app próprio (o token passaria pelo chat).

## Ideias para depois
- Botão "Conversar" na ficha do cliente e nas Cobranças abrindo o Atendimento em vez do wa.me.
- Aviso automático de entrega no dia da rota (modelo `aguiar_entrega`) e lembrete de vencimento (`aguiar_cobranca`).
- Mensagem automática fora do horário ("Respondemos de seg a sex, 8h às 18h").
- Aviso no celular quando chega mensagem (notificação do PWA).

## Rota nova no robô (25/12, função v10)
- "Dia da entrega" usa `config geral.roteiro` e `loja_entrega`: responde a data certa e de quantos em quantos dias.
- A versão publicada tinha a correção `docCatalogo()` de 23/12 que faltava no projeto; as duas foram juntadas. Antes de publicar, comparar sempre com a versão no ar.

## Aviso de feriado, sábado e domingo no robô (25/12, função v13)
- Pedido do Denison. Em dia de `config geral.feriados` (feriado ou "Folga neste dia"), e em todo sábado e domingo, o robô avisa **uma vez por dia em cada conversa** que a equipe volta no próximo dia útil e que o site continua aberto. No primeiro contato, o aviso vai dentro das boas-vindas.
- "Falar com atendente" passa a dizer o dia em que a equipe responde. Quem responde a um modelo ou já espera atendente recebe só o aviso.
- Não avisa quando alguém respondeu pelo CRM nas últimas 3 h, nem com `false` ("Vou trabalhar neste dia").
- `feriadoHoje()` e `jaAvisouFeriado()`; o "já avisou" procura a frase `MARCA_FER` nas mensagens do dia: se mudar o texto, manter essa frase.
