# WhatsApp no CRM: funções e histórico

Veio do CLAUDE.md em 25/12/2026, sem cortes. Leia antes de mexer neste assunto e anote aqui o que mudar.

## Atendimento pelo WhatsApp (CRM, 19/12)
- Aba **Atendimento** (`#atend`, `vAtend()` e funções `wa*` em `crm/app.js`): conversas, chat, respostas prontas, modelos aprovados (fora das 24 h), Vincular a cliente/novo cadastro, Resolver (grava `crm_interacoes` tipo `whatsapp`). Atualiza a cada 8 s. Demo com conversas de exemplo. Cache do CRM `aguiar-crm-v8` (v8: campos de chave com `autocomplete="new-password"`, para o navegador não preencher a senha do login).
- **Decisão do Denison (19/12):** API oficial da Meta (sem risco de banimento), uso principalmente receptivo e **custo zero**. Não usar APIs não oficiais (Evolution, WAHA, Z-API).
- **Aplicado no banco em 19/12** (migração `whatsapp_atendimento` = `supabase/migrations/20261219_whatsapp.sql`): `wa_conversas`, `wa_mensagens`, gatilho `wa_resumo`, `wa_cliente_por_telefone`, cofre `whatsapp_salvar_config/whatsapp_status/whatsapp_segredos`; `config whatsapp.pagos = {ligado:false, limite:0}`.
- **Publicada em 19/12:** Edge Function `whatsapp` (verify_jwt desligado; confere assinatura da Meta; ações do CRM só com login autorizado). Credenciais no Vault pelo CRM, nunca no chat.
- **Trava de custo no servidor:** respostas param em 990/mês (grátis até 1.000); modelos só com `pagos.ligado` e até `pagos.limite`. Sem pagos, o CRM oferece "Convidar pelo meu WhatsApp" (`waConvite`, wa.me pelo celular do usuário com o link do número da Aguiar, guardado em `config whatsapp.numero` no "Testar conexão").
- O que falta do Denison e o passo a passo: `docs/whatsapp.md`.
- **Botão Catálogo (20/12):** primeiro chip das respostas prontas no chat (`#waCat` → `waCatalogo()`, texto em `waCatTexto()`). Monta a lista dos produtos ativos por categoria (ordem `WA_CATS`), com preço por unidade, atacado ("a partir de N"), "(em falta)" e o link do site com o pedido mínimo. Opções: com preços, só os do site (`no_site`), esconder os em falta; texto editável, contador de 4096 letras. Dentro das 24 h: Enviar agora ou Pôr na caixa de resposta; fora delas (ou sempre): Mandar pelo meu WhatsApp (wa.me) e Copiar. É só texto, não é o catálogo da Meta (que ficaria num painel separado). Cache do CRM `aguiar-crm-v9`.
- **Catálogo oficial do WhatsApp (20/12), vitrine:** Edge Function `catalogo-meta` (verify_jwt desligado, `supabase/functions/catalogo-meta`) devolve um CSV no formato de feed da Meta a partir da view `loja_produtos`: id, title, description (peso, unidades, atacado, pedido mínimo), availability, condition, price (`38.00 BRL`), link (a loja), image_link (fotos em aguiardistribuicao.com.br), brand, product_type (categoria). Só entra produto com preço e foto. URL: https://rnkbibcxpojvisygxqnp.supabase.co/functions/v1/catalogo-meta. O Denison cadastra essa URL no Gerenciador de Comércio da Meta como feed diário e conecta o catálogo no Gerenciador do WhatsApp, com o **carrinho desligado** (a compra continua no site). Em 20/12 a Meta já lia o feed e os 15 produtos estavam "Qualificado", mas a vitrine não aparecia: no número da API oficial o catálogo só aparece com `whatsapp_commerce_settings is_catalog_visible=true`. Ação `catalogo` na função `whatsapp` (`{ligar:true}` grava visível + carrinho desligado; sem `ligar` só confere) e quadro "Catálogo no WhatsApp (vitrine)" em Atendimento > Ligar o WhatsApp (`#waCatOn` Mostrar, `#waCatVer` Conferir; mostra também os catálogos conectados à WABA). Cache do CRM `aguiar-crm-v10`.

- **Quadro do funil e visual novo (20/12, cache `aguiar-crm-v12`):** a aba Atendimento tem o topo "Atendimento Aguiar" (águia da logo, contadores clicáveis: aguardando resposta, não lidas, em atendimento, com pedido), os modos **Conversas** e **Quadro do funil** (`WA.modo`, `localStorage aguiar-wamodo`) e filtros com contagem: Aguardando resposta (`waEspera`: a última mensagem é do cliente), Não lidas, Em aberto, Resolvidas, Todas. O chat tem papel de parede com a águia apagada (`crm/fundo-aguia.png`) e desenhos dourados em SVG; balões com cantinho, avatares coloridos pelo nome.
  - **Kanban automático** (`waEtapa()`, sem mudar o banco): Aguardando resposta → Em atendimento → Fez o pedido (orçamento/aguardando pagamento) → Pagou (`pag_status pago` ou `confirmado`) → Na rota (`entrega_prevista` ≤ hoje) → Entregue/resolvido. O pedido é o mais recente do cliente vinculado (ou com o mesmo telefone em `contato.tel`, últimos 8 dígitos) feito a partir de 7 dias antes da conversa. Mensagem nova depois de entregue recomeça o atendimento. Mover à mão (arrastar ou "Mover…") grava `kb:<etapa>:<ISO>` em `wa_conversas.etiquetas`; vale até um evento mais novo do pedido. Mover para Entregue resolve a conversa; Reabrir tira a marca. Entregues com mais de 7 dias saem do quadro.
  - **Organização (20/12, pedido do Denison, cache `aguiar-crm-v15`):** a lista tem só três filtros, sem repetir: **Em atendimento** (em aberto e já respondida), **Pendentes** (`waPend`: em aberto e o cliente esperando resposta ou não lida) e **Concluídos** (resolvidas). Filtro inicial: Em atendimento. O botão do chat "Resolver" virou **"Concluir atendimento"** (status `resolvida`, grava `crm_interacoes`; mensagem nova do cliente reabre sozinha), cache `aguiar-crm-v16`. No celular (v17) o topo do chat é compacto: nome, telefone e etiquetas numa faixa só, e embaixo três botões curtos (Ficha, Vínculo, Concluir; classes `.lb`/`.lb-c`). Na v18 virou **uma linha só**: voltar, iniciais, nome e telefone, ícones de Ficha e Vínculo e o botão Concluir; as etiquetas somem (fica só "em aberto R$ X"); com o chat aberto no celular, o topo da aba (resumo, busca, filtros) se esconde e a tela rola até o chat (`waRolaChat()`), cache `aguiar-crm-v18`. No quadro, a primeira coluna é **Em atendimento** com todas as conversas em andamento (as pendentes vêm primeiro, com a etiqueta amarela "pendente"); depois Fez o pedido, Pagou, Na rota e **Concluídos**. Marca manual antiga `kb:novo` vale como Em atendimento.
  - **Análise do catálogo:** a ação `catalogo` da função `whatsapp` (versão 3) devolve `produtos` com `review_status` de cada item; o quadro do catálogo mostra aprovados, em análise e reprovados (com motivo). No WhatsApp só aparece produto aprovado pela Meta.

## Pré-atendimento automático no WhatsApp (20/12, cache `aguiar-crm-v19`; slogan corrigido na v20)
- **Decisão do Denison:** o robô responde **a qualquer hora**, e o catálogo **não tem preço** (só os produtos e o caminho para o site). A compra continua no site.
- **Catálogo em PDF:** `loja/catalogo-aguiar.pdf` (https://aguiardistribuicao.com.br/loja/catalogo-aguiar.pdf), gerado por `python3 tools/catalogo_pdf.py` (precisa de `pip install qrcode pillow pypdf`; lê `loja_produtos`, monta `tools/catalogo.html` e imprime com o Playwright). Capa azul com o medalhão, páginas por categoria (4 por fileira), QR Code do site na capa, no rodapé e na página final "Como comprar". Cada produto tem "Ver no site e comprar", que abre `loja/?p=<8 primeiros do id>`: a loja rola até o produto e ele pisca (`data-pid`, classe `.pisca`). **Rodar o script de novo quando entrar ou sair produto, ou mudar foto ou nome.** **Versão para imprimir** (pedido do Denison, 20/12): `python3 tools/catalogo_pdf.py --impressao` → `loja/catalogo-aguiar-impressao.pdf` (https://aguiardistribuicao.com.br/loja/catalogo-aguiar-impressao.pdf), igual mas com um QR Code em cada produto no lugar do botão; link no CRM, no quadro do robô. Rodar as duas versões juntas.
- **Páginas em branco no celular (21/12):** o PDF direto do Chromium tinha muitos degradês, sombras e transparências, e os leitores do Android e do iPhone deixavam páginas em branco. Agora o script fotografa cada página e monta o PDF com **uma imagem JPEG por página** (200 dpi; 250 na impressão) e os links por cima (Pillow + pypdf). Não voltar para `page.pdf()`. Produto com estoque zero não entra no catálogo.
- **Robô** (`robo()` na Edge Function `whatsapp`, chamado no webhook só para mensagem nova e recente): boas-vindas com o nome do perfil, o PDF (documento) e 3 botões: **Comprar no site** (manda o link), **Dia da entrega** (pergunta o bairro ou a cidade e responde pelo `config geral.regioes`, sem acento; bairro não achado chama atendente) e **Falar com atendente**. Boas-vindas no máximo a cada 20 h por cliente. Fica quieto se alguém respondeu pelo CRM nas últimas 3 h (eram 12 h; baixado em 20/12 porque o cliente que voltava à noite ficava sem resposta), e depois de "atendente" por 24 h. Estado na etiqueta `robo:<boas|bairro|site|atendente>:<ISO>` de `wa_conversas`; responder pelo CRM tira a etiqueta. Mensagens do robô ficam com `enviado_por='robo'` e entram na trava de custo (para em 980/mês). Liga e desliga em Atendimento > Ligar o WhatsApp > "Pré-atendimento automático" (`config whatsapp.robo.ligado`, padrão ligado).
- **Sem vácuo (21/12, pedido do Denison, função versão 7):** depois de cada resposta (site, dia da entrega) o robô pergunta **"Posso te ajudar com mais alguma coisa?"** com os botões Sim / Não, obrigado. **Sim** (ou "sim", "quero" digitado) manda o menu das 3 opções de novo; **Não** (ou "obrigado", "tudo certo", "beleza") se despede com o slogan. Qualquer mensagem que ele não entende mostra o menu de novo ("Não entendi muito bem…"), sem repetir em menos de 1 minuto. Bairro não achado pede o nome de novo, com os botões Falar com atendente e Comprar no site. Também entende texto digitado (`intencao()`): "atendente", "site/preço/quanto custa", "entrega/rota/que dia". Só fica quieto quando o cliente pede atendente (24 h) ou alguém respondeu pelo CRM (3 h). Etapas novas na etiqueta: `mais`, `menu`, `fim`.
- **No CRM:** conversa só respondida pelo robô continua **Pendente** (`waRobo()`), com a etiqueta "🤖 pediu atendente" (ou o passo em que o robô parou); os balões do robô são tracejados com "🤖 Pré-atendimento automático" e o PDF aparece como link.
- **Próxima etapa, combinada:** agente de IA no lugar do menu fixo (custo por uso, chave da Anthropic do Denison). Só depois de ver como o menu se sai.

## Mensagens depois das 24 h: modelos (CRM, 23/12, cache `aguiar-crm-v27`)
- Pedido do Denison: poder escrever ao cliente depois das 24 h. Só com modelo aprovado pela Meta, pago por mensagem entregue: **aviso (utilidade) R$ 0,035, promoção (marketing) R$ 0,3217** (tabela BRL de out/2026; `WA_PRECO` em `crm/app.js`).
- **Lista oficial: 20 textos em `supabase/functions/whatsapp-modelos/modelos.ts`** (11 avisos e 9 promoções, feitos com os produtos e regras da Aguiar). A Edge Function `whatsapp-modelos` (verify_jwt desligado, confere o login) é separada para mudar textos sem mexer no robô; a ação `modelos` e o `modelos.ts` da função `whatsapp` são a primeira versão, sem uso no CRM. Ela lista os modelos da Meta (situação e categoria) e, com `{criar:true}`, cadastra os que faltam. No CRM: Atendimento, quadro "Mensagens depois das 24 h" (`waBoxResp()`), botão "Criar modelos e ligar" (também grava `config whatsapp.pagos = {ligado:true, limite:30}`, no máximo R$ 9,65 por mês).
- **Enviados à Meta em 23/12:** os 20 modelos, com `pagos` ligado (30 por mês), pelo servidor, a pedido do Denison. A função aceita também uma chave de uso único no cabeçalho `x-rotina` (o SHA-256 dela e a validade `ate` vão em `config` id `whatsapp-rotina`; a linha se apaga ao usar). Só usar quando o Denison pedir.
- `waModelo()` só mostra os aprovados, com nome amigável (`WA_MODT`), preço e campos preenchidos sozinhos (nome, pedido, conta em aberto, bairro). O convite grátis continua ao lado. A categoria vai em `wa_mensagens.raw.categoria`, para somar o custo do mês.
- Quem responde a um modelo não cai no robô: se a última mensagem enviada foi um modelo (até 7 dias), a conversa vai direto para a equipe.
- Precisa de forma de pagamento cadastrada na Meta (feito pelo Denison); sem ela dá o erro 131042.

## Avisos no celular e número no ícone (CRM, 20/12, cache `aguiar-crm-v22`)
- Pedido do Denison: avisar no celular quando chega mensagem no WhatsApp, como o próprio WhatsApp, e mostrar no ícone do CRM quantos clientes esperam resposta.
- **Web Push sem serviço pago** (sem Firebase/OneSignal): `supabase/functions/whatsapp/push.ts` faz a criptografia (RFC 8291) e o VAPID (RFC 8292) só com WebCrypto. A chave privada VAPID é gerada pela própria função na primeira vez (ação `push_chave`) e vai para o cofre (`whatsapp_vapid_priv`, via `whatsapp_salvar_vapid`); a pública fica em `config whatsapp.vapid_pub`.
- Tabela `wa_push` (migração `20261220_whatsapp_push.sql`, aplicada): uma linha por aparelho (endpoint, p256dh, auth, email, `modo` `todas` ou `atendente`). Inscrição velha (404/410) é apagada sozinha.
- No webhook, depois do robô: `avisar()` manda para `todas` sempre e para `atendente` só quando o robô não resolveu (pediu atendente, bairro não achado, conversa com a equipe). Título "💬 Nome" ou "🙋 Nome pediu atendente", texto da mensagem e `n` = pendentes (mesma regra do filtro Pendentes).
- (Desde o CRM 48 fica em Configurações, "Avisos no celular".) CRM: quadro `#waPushBox` embaixo das conversas, logo acima de "Ligar o WhatsApp" (21/12, pedido do Denison: no topo atrapalhava; cache `aguiar-crm-v24`) ("Ligar avisos", escolha Toda mensagem nova / Só quando pedir atendente, "Mandar aviso de teste" = ação `push_teste`, "Desligar"). `crm/sw.js` mostra o aviso (ícone `icon-192.png`, selo branco `badge-96.png`) e põe o número no ícone (`setAppBadge`); tocar no aviso abre a conversa (`?conv=<id>#atend` ou `postMessage`). O CRM também atualiza o número no ícone ao carregar as conversas (`pushBadge()`).
- **iPhone:** só funciona com o CRM instalado na tela de início (iOS 16.4+). Android: Chrome.

## Só varejo (25/12)
- O modelo `aguiar_preco_atacado` saiu da lista oficial e o CRM o esconde (`waMods`). Ele continua cadastrado na Meta: apagar lá é opcional, no Gerenciador do WhatsApp.
- Textos do robô e feed `catalogo-meta` sem atacado (funções republicadas).

## Caixa de resposta não liberava quando o cliente voltava a escrever (26/12, cache `aguiar-crm-v43`)
- O Denison não conseguia responder pelo CRM enquanto o cliente falava com o robô. Não era bloqueio da Meta: `waAbrir()` desenhava o chat com os dados antigos e, ao chegar mensagem, a tela só atualizava os balões. A caixa ficava em "Passou de 24 h" até sair e entrar na conversa.
- Agora `waChatAtual()` roda ao abrir a conversa e a cada 8 s: se a janela de 24 h, a situação ou o vínculo mudou, redesenha o chat e guarda o que já estava digitado. Durante um envio (`WA.enviando`) não redesenha.
- Regra: o cliente escreveu, até para o robô, a resposta fica livre por 24 h.

## Avisos e promoções separados e com a mensagem à vista (26/12, cache `aguiar-crm-v44`)
- Pedido do Denison: estava misturado, era preciso clicar para ler a frase, e "R$ 0,035" parecia 35 centavos. **Na tela, escrever o preço por extenso** (`waCent`): "3 centavos e meio" e "32 centavos".
- Botão **Aviso ou promoção** no chat (era "Modelo"; com a janela aberta fica só o ícone). `waModelo()` tem dois passos: escolher (abas Avisos/Promoções, por assunto, com a mensagem inteira já com os dados do cliente e o que falta em amarelo) e preencher, conferir e enviar.
- Os grupos e assuntos ficam em `WA_GRP`; modelo novo fora da lista cai em "Outros". A aba segue a categoria que a Meta deu, não a que pedimos.
- O quadro de baixo (`waBoxResp`) usa as mesmas abas. Classes `.wm-*`; não usar `.av` (é a bolinha de iniciais).

## Avisos falam o produto, não o número do pedido (27/12, cache `aguiar-crm-v45`)
- Pedido do Denison. Os textos aprovados pela Meta **não mudaram**: no espaço do pedido vai "de <produto>" ("o seu pedido de Paçoca Molecão da Aguiar…"). O "de" é posto por `waModVal()`; se alguém digitar só um número, vai sem ele.
- `waPedProd()` preenche com os itens do pedido mais recente do cliente: até 3 nomes; com mais, 2 nomes "e mais N produtos". O "(50 un.)" sai do nome.
- Os campos de produto têm uma lista dos produtos ativos: em "Produto do pedido" vai somando, nos outros troca.

## Agendar, lembrete, anotação, foto, PDF e áudio (27/12, cache `aguiar-crm-v46`): NO AR
- Etapa 1 do "atendimento robusto", pedida pelo Denison. Tudo fica no botão **+** ao lado da caixa de resposta.
- **Ativado em 26/12 à tarde** com o OK do Denison: migração `20261227_whatsapp_agenda.sql`, função `whatsapp` v14 (`verify_jwt` desligado) e CRM 46. Relógio conferido (roda a cada minuto e o servidor responde 200). Se as tabelas não existirem, o CRM esconde o **+** (`WA.mais=false`).
- **Falta:** teste real (agendada, foto, PDF e áudio para o número do Denison) e limpar de tempos em tempos `cron.job_run_details` (uma linha por minuto).
- **Agendar:** `wa_agendadas`. O pg_cron roda `wa_agenda_tick()` a cada minuto; só quando há algo na hora chama a função `whatsapp` com o cabeçalho `x-agenda` (chave `whatsapp_agenda_chave`, sorteada no cofre pela migração). A função usa o mesmo `mandar()` do CRM: **as travas de custo valem igual** (janela de 24 h, 990 respostas, limite de pagas).
  - Dentro das 24 h da última mensagem do cliente, texto livre e grátis. Depois disso a tela só deixa agendar aviso ou promoção e mostra o preço.
  - Cada mensagem é reservada antes (`agendada` → `enviando`). Se travar no meio, vira `falhou` e **não tenta de novo**, para nunca repetir para o cliente. Com mais de 3 h de atraso também não sai.
  - Falhou: aviso no celular, etiqueta vermelha na conversa e "Agendar de novo" na lista **Agendadas**.
  - "Não mandar se o cliente escrever antes": quem cancela é o gatilho `wa_resumo`.
  - A agendada não zera as não lidas nem tira a conversa do robô ou do "pediu atendente".
- **Lembrete:** colunas `lembrar_*` em `wa_conversas`. Na hora, a conversa vai para o topo de Pendentes e chega aviso no celular. Some quando o cliente escreve (se marcado), quando alguém responde depois da hora ou ao concluir.
- **Anotação:** `wa_notas`, em amarelo na conversa. Nunca vai para a Meta.
- **Foto, PDF e áudio:** só com a janela aberta. O CRM manda em multipart e a função sobe em `/{phone_id}/media`. Foto vira JPG de até 1600 px. O Chrome grava áudio em WebM e a Meta só aceita voz em OGG: `waOgg()` reembala o mesmo som no navegador; no Safari vai como áudio comum (`audio/mp4`).

## Etapa 2: "Para chamar" e "não quero promoção" (CRM 47, 28/12): NO AR

Pedido do Denison em 26/12 ("vamos avançar logo para segunda etapa e depois faremos os testes"). **Nada sai sozinho**: cada mensagem é confirmada com o preço na tela.

- **Botão "Para chamar"** no Atendimento, com três listas (`waChLista` em `crm/app.js`):
  - **Pedido parado:** pedido do site sem pagamento, de 2 horas a 15 dias. Sai o aviso `aguiar_aguardando_pagamento`. Não conta se a pessoa fechou ou pagou outro pedido depois. Volta à lista após 3 dias.
  - **Rota no bairro:** a rota passa nos próximos 3 dias (`waProxRota`, mesma conta de `rota_proxima` no banco, pulando feriado). Promoção `aguiar_rota_no_bairro`. Volta após 12 dias.
  - **Hora de repor:** passou do intervalo em que o cliente compra (o meio dos intervalos, com 3 compras ou mais; sem histórico, 30 dias). Mais de 90 dias: `aguiar_saudade`. Volta após 20 dias.
- Em cada linha: escrever de graça (janela de 24 h aberta), mandar a mensagem paga, ou **Pelo meu WhatsApp** (wa.me, grátis). "Tirar" esconde pelo mesmo prazo. Fica em `wa_chamadas`.
- Quem não tem celular no cadastro não aparece; a tela diz quantos são. `waCel` arruma número sem o nono dígito ou com dois números no campo.
- **"Não quero promoção":** o cliente escreve ou toca no botão, o servidor anota em `wa_conversas.sem_promo_em` e confirma (`pedePromo` e `promocoes`). "Quero promoções" desfaz. Também dá para marcar à mão no menu **+**. O servidor recusa promoção para ele e um gatilho cancela as já agendadas; aviso de pedido, entrega, conta e "retomar o atendimento" continuam. O código 131050 da Meta (desligou no próprio WhatsApp) também marca.
- **Botão nas promoções:** `whatsapp-modelos` com `{botao_promo:true}` põe "Não quero promoção" nas já aprovadas. A Meta analisa de novo, e até aprovar elas não saem. No CRM, quadro "Avisos e promoções".
- **Link de pagar:** `loja/?pagar=<codigo>` abre direto o pagamento do pedido, em qualquer aparelho.
- **Correção no pagamento:** o link da InfinitePay vence em 3 dias e a função devolvia sempre o mesmo. Agora `pag_ref` guarda `link:<quando>|<url>` e, com mais de 2 dias e meio, cria outro.
- **Correção no servidor:** a mesma pessoa com e sem o nono dígito cai na mesma conversa.
- **Ativada em 26/12** (OK do Denison): migração `20261228_whatsapp_vendas.sql`, funções `whatsapp` v15, `whatsapp-modelos` v4 e `loja-pagamento` v5 (todas com verify_jwt desligado), CRM 47 e loja. **Falta:** os testes com mensagem de verdade e o botão "Não quero promoção" nos modelos da Meta, que o Denison aperta no CRM quando quiser.

## Configurações em tela própria (CRM 48, 26/12)

Pedido do Denison, com vídeo: embaixo das conversas ficava "muita informação de configuração" e atrapalhava quem está atendendo. **Na tela do Atendimento ficam só as conversas; não voltar a pôr configuração embaixo delas.**

- Engrenagem `#waCfgBt` ao lado de "Quadro do funil" abre `#waPag2` (`waCfgTela`), com abas (`WA_CFA`, `waCfgMostra`): Avisos no celular, Robô, Mensagens prontas, Custo, Catálogo e Conexão. Cada parte leva `data-cs="<aba>"`.
- "Voltar às conversas", tocar em Atendimento no menu ou abrir uma conversa sai da tela.
- A explicação "O quadro anda sozinho" aparece só no Quadro do funil.

## Estrutura igual à do WhatsApp (26/12) (CRM 49): NO AR

Pedido do Denison: quem usa o WhatsApp tem que se identificar com a tela, principalmente no celular, e achar fácil as nossas ferramentas. De três modelos, ele escolheu o 2 (**WhatsApp claro**) para celular e computador.

- O Atendimento ocupa a tela toda (`body.wz-on`). No celular o menu do CRM vira o ☰.
- **Barra de ferramentas** `#waNav`: Conversas, Para chamar, Agendadas, Funil e Ajustes, com contadores. Embaixo no celular, na lateral no computador.
- **Lista:** filtro novo "Tudo" (o inicial) antes de Pendentes, Em atendimento e Concluídos; a pesquisa procura em todas.
- **Conversa:** tocar no nome abre "Dados do contato" (`waDados`); ✓ conclui; ⋮ tem o resto; **+** abre o clipe (`waClipe`); ⚡ ou "/" abre as respostas prontas; microfone vira enviar ao digitar. Foto aparece dentro da conversa, áudio toca ali. *negrito* e _itálico_ aparecem formatados.
- O botão voltar do celular volta para a lista. `waAltura` desconta o teclado.
- Cores só nas variáveis `--w*` do `crm/index.html`. O resto do CRM continua escuro; as janelas abertas a partir do Atendimento ficam claras.

## Corretor na hora de digitar (CRM 49, 26/12): NO AR

Pedido do Denison. Enquanto a pessoa digita, a frase corrigida aparece em cima da caixa, com o botão **Corrigir**. **Nunca troca sozinho**, para não estragar nome de cliente e de produto. O X diz "está certo assim".

- Grátis e no próprio aparelho: `crm/corretor.js` (regras) e `crm/corretor.txt` (45 mil palavras, gerado por `tools/corretor/gera.py`). A conversa não vai para nenhum serviço.
- Corrige acento, letra trocada, abreviação (vc, tb, hj) e maiúscula no começo. **Não** corrige concordância ("vocês quer"); isso pediria IA paga.
- Nome de cliente e de produto só recebe sugestão de acento. Palavra nova do ramo: pôr em `NOSSAS`; erro comum: em `CERTO`.
- Liga e desliga em Ajustes, "Corretor" (vale por aparelho). Trocar a lista ou as regras: subir o cache do CRM.
- **Falta:** testar foto e áudio de verdade no celular do Denison.

## Mensagens prontas com texto, PDF, áudio e foto (CRM 50, 26/12)

Pedido do Denison: cadastrar as mensagens que ele quiser e mandar PDF e áudio já prontos. Não são modelos da Meta: só valem dentro das 24 h e não custam.

- **Usar:** raio ⚡ na conversa, ou digitar `/` e parte do nome (filtra; Enter pega a primeira). Texto vai para a caixa, dá para mudar antes de mandar; arquivo abre para conferir.
- **Cadastrar:** "Nova" no próprio ⚡, ou Ajustes, "Mensagens prontas" (mudar, apagar, subir na lista). O áudio pode ser gravado na hora ou escolhido.
- **Onde fica:** lista em `config` id `whatsapp`, chave `prontas` (`{id,t,x,tipo,arq,nome,mime}`); `waProGrava` relê antes de gravar. Enquanto ninguém mexe, valem as antigas (`WA_RESP`). Arquivos no bucket privado `notas`, pasta `mensagens-prontas/` (sem mudança no banco). **Não apagar essa pasta** ao limpar notas.
- **Áudio aceito:** OGG do próprio WhatsApp, MP3, M4A e AAC, até 16 MB. WAV e outros são recusados com aviso. Gravado na hora sai como mensagem de voz; MP3 sai como arquivo de áudio.
- **Falta:** teste real com o celular.

## Agendar áudio, PDF e foto (CRM 51, função `whatsapp` v16, 26/12)

Pedido do Denison. Em "Agendar" agora se escolhe Mensagem, PDF, Áudio ou Foto. O áudio pode ser gravado na hora, vir das mensagens prontas ou de um arquivo.

- Regra igual à do texto: só sai de graça dentro das 24 h da última mensagem do cliente. Depois disso o CRM não deixa agendar arquivo (a Meta não aceita).
- **Sem mudança no banco:** `wa_agendadas` com `tipo='texto'` e `modelo={arq,nome,mime,midia,legenda}`; `texto` guarda só o rótulo ("🎤 Áudio"). `agenda()` baixa o arquivo e manda por `mandar({acao:'arquivo'})`.
- O arquivo é uma cópia só daquela mensagem, no bucket `notas`, pasta `agendadas/`. É apagado quando sai ou quando alguém cancela no CRM. Se a mensagem for cancelada porque o cliente respondeu antes, a cópia fica guardada (pode limpar).
- **Falta:** teste real com o celular.

## Só o número da Aguiar (CRM 53 e Rota 49, 27/12)
- Decisão do Denison: ninguém atende cliente pelo WhatsApp pessoal. Saíram "Convidar grátis", "Pelo meu WhatsApp" e "Mandar pelo meu WhatsApp" (catálogo). O que está escrito acima sobre `waConvite` e `wa.me` não vale mais.
- `waFalar(telefone, nome, o)` abre a conversa no Atendimento, vindo da ficha, de Reativar, das Cobranças, de Novos cadastros e da Rota. Dentro das 24 h, o texto fica pronto na caixa, **sem enviar**. Fora delas, ou sem conversa, abre o aviso pago, com o preço à vista, para confirmar.
- Cobrança: a data só é anotada **depois** que a mensagem sai (antes anotava ao tocar).
- Da Rota chega pelo endereço `crm/#zap=<JSON>`: `t` telefone, `n` nome, `x` texto, `m` e `v` aviso e dados, `p` pedido, `nota` 1 para o PDF. Fica depois do `#`, então não vai para nenhum servidor. Se pedir login, a conversa abre depois de entrar.
- Nota fiscal: dentro das 24 h abre o PDF para conferir e, ao enviar, a venda vira "Enviada". Fora delas sai o aviso `aguiar_nota_fiscal`, a venda continua em "Falta enviar" e o PDF vai quando o cliente responder.
- Sem mensagens pagas ligadas, só dá para escrever a quem falou com a Aguiar nas últimas 24 h. O limite de pagas (30 por mês) pode ficar pouco durante a migração dos clientes.
- "Onde comprar", na pesquisa, continua com `wa.me`: é fornecedor.

## "Rota no bairro" virou aviso de visita (CRM 54, 27/12)
- Pedido do Denison: o texto antigo "obriga demais o cliente a comprar pelo site". Agora diz que o Vlamir vai passar, pede para **não comprar doces e biscoitos em outro lugar** e deixa o site como **opcional**, para quem quiser adiantar. Não voltar a pôr o site como caminho principal nesta mensagem.
- O texto termina em "levamos nessa mesma visita". O Denison tirou "É só se preferir: passamos aí de qualquer forma", porque parecia que a Aguiar está necessitada.
- Vale para o texto grátis (`waChLista`) e para o pago. Quando a visita é no dia seguinte, sai "amanhã, segunda-feira, 28/12" (`waQdVis`).
- A Meta não deixa trocar o texto pelo CRM: o modelo novo é `aguiar_visita_rota` (nome e quando). O antigo `aguiar_rota_no_bairro` saiu da lista e o CRM o esconde. Continua sendo promoção (32 centavos).
- Pedido feito no site na véspera entra na visita: `rota_proxima` conta a partir de amanhã.
- **No ar em 27/12:** CRM 54 e `whatsapp-modelos` v5 (verify_jwt desligado). **Falta** o Denison criar o modelo na Meta (Ajustes, Mensagens prontas, "Criar os que faltam") e a Meta aprovar. Até lá, o botão pago avisa e não envia.
