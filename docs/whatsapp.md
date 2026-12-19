# Atendimento pelo WhatsApp Business no CRM

Montado em 19/12/2026. **Ainda desligado**: falta a conta da Meta e a confirmação para criar as tabelas no banco.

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
- Modelos já sugeridos no CRM (precisam ser criados com o mesmo nome no Gerenciador do WhatsApp, categoria **Utilidade**, idioma Português (BR)):
  - `aguiar_retorno`: Olá, {{1}}! Aqui é da Aguiar Representações. Estamos retomando o seu atendimento. Pode responder por aqui?
  - `aguiar_entrega`: Olá, {{1}}! Seu pedido {{2}} sai para entrega {{3}}. Qualquer dúvida, responda esta mensagem.
  - `aguiar_cobranca`: Olá, {{1}}! Lembrete da Aguiar Representações: a conta de {{2}} vence em {{3}}. Se já pagou, desconsidere.

## Quanto custa (Meta, dez/2026, conferir na hora de ligar)
- Respostas dentro das 24 horas: as **primeiras 1.000 por mês são grátis** (por número). Depois disso, cobra por mensagem.
- Modelo de utilidade (retorno, entrega, cobrança) fora das 24 horas: cerca de **US$ 0,008 por mensagem** no Brasil.
- Modelo de marketing (promoção): cerca de **US$ 0,07 por mensagem**. Evitar no começo.
- Para não travar, precisa ter **forma de pagamento cadastrada** na Meta (Billing Hub). Compras e cartão: feitos pelo Denison.
- Não há mensalidade nossa: o servidor (Supabase) já é o que usamos.

## O que o Denison precisa providenciar

1. **Número de WhatsApp para a empresa.** Duas opções:
   - **Recomendado: um chip novo só para a Aguiar.** Ele fica ligado ao CRM (não dá para usar no aplicativo do celular ao mesmo tempo, só pelo CRM, que funciona no celular também).
   - Usar o número que o Vlamir já usa no WhatsApp Business. A Meta permite manter o aplicativo junto ("coexistência"), mas o cadastro é mais chato e exige o app WhatsApp Business atualizado. Se for por aqui, avisar o Claude antes.
   - O número precisa receber SMS ou ligação para o código de confirmação.
2. **Conta no Facebook de alguém da família** (o Denison não tem; pode ser a do Vlamir). A Meta exige para entrar em developers.facebook.com e no Gerenciador de Negócios.
3. **Portfólio empresarial na Meta** (business.facebook.com): nome Aguiar Representações, CNPJ 43.684.591/0001-76, site aguiardistribuicao.com.br, e-mail da empresa. Depois pedir a **verificação da empresa** (manda o cartão CNPJ). Sem verificação funciona, mas com limite de conversas novas por dia.
4. **App na Meta** (developers.facebook.com, Meus apps, Criar app, tipo "Empresa", produto **WhatsApp**). Lá aparecem:
   - **ID do número de telefone** (Phone number ID);
   - **ID da conta do WhatsApp Business** (WABA ID);
   - **Chave secreta do app** (Configurações do app, Básico, App Secret).
5. **Token permanente**: no Gerenciador de Negócios, Usuários, **Usuários do sistema**, criar um usuário "CRM Aguiar" (Administrador), dar acesso ao app e à conta do WhatsApp, e gerar token **sem validade** com as permissões `whatsapp_business_messaging` e `whatsapp_business_management`. (O token temporário da tela de teste vence em 24 h.)
6. **Perfil do WhatsApp**: nome de exibição "Aguiar Representações" (a Meta aprova), foto com o logo, descrição com o slogan "Representação que voa", endereço e site.

**Nada disso deve ser enviado no chat com o Claude.** Os dados de acesso são colados direto no CRM.

## Passo a passo para ligar (quando tiver os itens acima)

1. Denison confirma e o Claude aplica no Supabase o arquivo `supabase/migrations/20261219_whatsapp.sql` (tabelas `wa_conversas` e `wa_mensagens`, gatilho e funções do cofre) e publica a Edge Function `supabase/functions/whatsapp` com **verify_jwt desligado** (a Meta não manda login; quem usa o CRM é conferido dentro da função).
2. No CRM (app próprio, aguiardistribuicao.com.br/crm), aba **Atendimento**, quadro **Ligar o WhatsApp**: colar token, ID do número, ID da conta, App Secret e tocar em **Gerar** na senha do webhook. **Salvar no cofre**. Depois **Testar conexão** (mostra o nome e o número).
3. No app da Meta, WhatsApp, **Configuração**, Webhook:
   - URL de retorno: `https://rnkbibcxpojvisygxqnp.supabase.co/functions/v1/whatsapp` (botão Copiar no CRM);
   - Token de verificação: a mesma senha gerada no CRM;
   - Em "Campos do webhook", assinar **messages**.
4. Criar os 3 modelos acima no Gerenciador do WhatsApp e esperar a aprovação (minutos a 1 dia).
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
