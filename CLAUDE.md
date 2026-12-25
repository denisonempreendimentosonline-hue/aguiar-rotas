# Aguiar Representações: sistema comercial

Contexto para o Claude Code. Responda sempre em **português do Brasil**, em linguagem simples: o dono do projeto (Denison) não é programador.

## O negócio

- **Aguiar Representações**, do **Vlamir** (sogro do Denison).
- MEI, CNPJ 43.684.591/0001-76. Fica em Aracaju-SE, bairro América, Rua Argentina 576. Esse endereço é o ponto de partida da rota.
- Distribui para mercadinhos e comércios de Aracaju e região:
  - biscoito de goma, que é o carro-chefe (Rio Real: bolachinha 35g e biscoito 70g, vendidos por fardo. A foto da bolachinha veio de outra IA com "350g" no rótulo; foi corrigida para "35g" em 12/12);
  - paçocas (Big Rolha e Molecão);
  - doces regionais, temperos e similares.
- O Vlamir usa mais o **celular**, porque roda a rota de carro. Faz cerca de 214 clientes em 57 bairros.
- Emite a nota fiscal no portal da **Sefaz-SE**, e a decisão é não gastar com emissor por enquanto.
- Contas: Dinheiro em mãos, Caixa (Econômica), SumUp, Mercado Pago e **Banco Inter PJ**.
- **Nome e domínio:**
  - continua como "Aguiar Representações", registrado como nome fantasia;
  - a marca no INPI ficou para depois ("AGUIAR" já está registrada por outras empresas nas classes 30 e 35);
  - domínio: **aguiardistribuicao.com.br** (registro.br, comprado e no ar desde 15/12).
- **Atividades do CNPJ:** as atividades cadastradas no CNPJ não incluem comércio de doces; a principal é serviço de malote. Foi recomendado consultar Sebrae ou um contador antes de emitir NF-e.

## As quatro partes (um banco só)

| Parte | Onde está | Endereço |
|---|---|---|
| **Rota**: app de rua do Vlamir (PWA) | `rota/`: `index.html`, `app.js`, `sw.js` (desde a versão 22; antes ficava na raiz) | https://denisonempreendimentosonline-hue.github.io/aguiar-rotas/rota/ |
| **Loja**: site de pedidos | `loja/` | https://denisonempreendimentosonline-hue.github.io/aguiar-rotas/loja/ |
| **CRM**: comercial e financeiro | `crm/` (app próprio desde 15/12) e também artifact no claude.ai | https://denisonempreendimentosonline-hue.github.io/aguiar-rotas/crm/ e https://claude.ai/artifact/AjpS6SCPoUdSe3Zd6B8c4L (slug 4edcb7ba-77fb-41e4-ad4f-2ce746151b85) |
| **Banco**: Supabase | projeto `rnkbibcxpojvisygxqnp` (aguiar-rotas, sa-east-1) | ver `docs/banco.md` |

Tudo é publicado pelo GitHub Pages a partir da branch `main`. Fazer push publica em 1 a 2 minutos.

**Raiz do site (versão 22 da Rota):** `index.html` da raiz só encaminha: visitante vai para `loja/`; app instalado em tela cheia (`display-mode: standalone`, o ícone antigo da Rota) e links de login/troca de senha (`access_token`, `type=recovery`, `?code=`) vão para `rota/`. `sw.js` da raiz só apaga os caches `aguiar-v1..21` e se desliga. Ficam na raiz os arquivos comuns: `config.js`, `logo.jpg`, `icon-*.png` (a Rota, a loja e o CRM usam `../`). Com o domínio: `aguiardistribuicao.com.br` → loja, `/rota` → Rota, `/crm` → CRM.

### Rota (`rota/app.js`, `rota/index.html`)

- **Código:** JS puro, envolto num bloco `{ ... }`, com supabase-js vindo de CDN e `config.js` com a URL e a chave anon.
- **Login:** e-mail, conferido contra a tabela `usuarios`.
- **Versões:** a cada mudança, subir o número em três lugares: o cache `aguiar-vN` em `rota/sw.js`, `?v=N` nos assets de `rota/index.html` e o rótulo "versão N" em `rota/app.js`. Está na **versão 32**. O service worker busca primeiro na rede.
- **Funções principais:**
  - dias da semana com as paradas, mapa, GPS para contar km e registro de visita ("Cheguei");
  - pergunta "Como pagou?": Dinheiro, Cartão, Pix, Fiado ou Boleto com prazo;
  - escolha de produtos com preço de atacado automático e aviso de estoque;
  - **venda (versão 12, 12/12):** os produtos e a quantidade são **obrigatórios** quando há catálogo. O valor vem da soma dos produtos e fica travado. Produto sem preço no cadastro pede o preço por unidade na hora;
  - pergunta obrigatória **"Esse cliente emite nota fiscal?"**. A resposta fica gravada no cliente (`semNota`, `nfOk`), vem marcada nas próximas vendas e decide se o pedido entra em Notas como `pendente` ou `dispensada`. O cliente é salvo **antes** do dia, porque o `crm_sync_dia` lê o `semNota` do cliente;
  - **baixa de estoque:** é feita no banco (gatilho `crm_estoque_itens`) quando o pedido está `confirmado` ou `entregue`. Venda da Rota já entra como `entregue`. Só baixa produto com `estoque` preenchido. **Estoque lançado em 12/12** em potes/pacotes (caixa da Amendolândia = 6 potes): 14 produtos têm estoque, os outros seguem sem controle (`null`);
  - botão "Depositei na Caixa";
  - aba **Notas**: fila de notas pendentes, emitidas e enviadas, com atalho para a Sefaz, botões de copiar campo a campo, envio do PDF para o storage e envio por WhatsApp;
  - **início e fim automáticos da rota:**
    - a rota liga sozinha no primeiro registro do dia;
    - depois das 18h30, desliga sozinha após 20 minutos sem movimento;
    - quando não há GPS, o km é estimado com o fator 1,35;
  - **Entregas do site:** cartão no dia da entrega com "Para carregar hoje", Entregue, Remarcar (com aviso ao cliente no WhatsApp) e aviso "levar pedido N do site (já pago)" na parada.
- **Cores:** azul #3D8BFF, fundo #060F24 e #0E1E45, as mesmas do CRM.

### Loja (`loja/index.html`, `ilustra.js`, `capas.js`, `titi.js`, `rota.js`)

- **Tema e capa:** tema A, azul reluzente (`data-tema="a"`). A capa escolhida é o **emblema animado**: o logo num medalhão com aro dourado girando. As alternativas ficam em `?capa=rota` e `?capa=mascote`.
- **Titi, o mascote entregador** (`titi.js`, escolhido pelo Denison em 11/12): águia de boné azul com o "A" e caixa da Aguiar. `titi(pose)` devolve o SVG; poses `oi` (acenando), `ideia` (lâmpada, curiosidades) e `festa` (comemorando). Fica num botão flutuante à esquerda, com balão de fala:
  - dá oi ao abrir, avisa quanto falta para o pedido mínimo, comemora quando bate o mínimo;
  - tocar nele mostra uma curiosidade;
  - **compra efetivada:** aparece comemorando e agradecendo pelo nome do comércio, na tela de pagamento aprovado e no balão.
- **Seções novas (11/12):** "Quando a gente passa no seu bairro?" na capa; "Escolha por categoria"; "Kits prontos" (ids dos produtos pelo começo do UUID, em `KITS`); "Você sabia?" (curiosidades e dicas em `CUR`); "Nossa rota atende a região toda".
- **`rota.js`:** lista fixa de bairros e cidades (retrato do banco em 11/12). Serve para corrigir o bairro digitado antes de chamar `loja_entrega`, que ignora maiúsculas mas **não** acentos, e para as barras de cidades. Atualizar quando a carteira mudar.
- **Prévia:** artifact "Aguiar · Prévia da nova loja" (https://claude.ai/artifact/Mt945EkGqyidSbvfKSBVZq), mesma página com dados copiados em `dados.js` e pagamento simulado (só quando existe `window.LOJA_DEMO`).
- **Lê do Supabase** pela chave anon: views `loja_produtos` e `loja_info`, mais as funções `loja_*`.
- **Cartão de produto:** foto, unidade, unidades por embalagem, peso, situação do estoque, preço de **varejo** e de **atacado** ("a partir de N").
- **Recursos da vitrine:**
  - "Comprar de novo", guardado no `localStorage`;
  - destaques e mais pedidos;
  - dias de entrega do bairro;
  - faixa de confiança;
  - pedido mínimo de **R$ 100**, conferido também no servidor.
- **Regra de negócio, decisão do Denison:** a compra acontece **no site**, e o WhatsApp **não** recebe pedidos. O WhatsApp do site serve só para dúvidas, como no botão flutuante.
  - Depois do pagamento confirmado, aparece o botão "Compra efetivada: enviar no WhatsApp", com a mensagem pronta: itens, total, data do pedido e **entrega prevista** pelo dia da rota do bairro.
- **Pagamento:** Pix e cartão de crédito; débito foi removido.
  - O front chama `functions/v1/loja-pagamento` (InfinitePay, ver a seção própria), que devolve o link de pagamento; a tela mostra o valor no Pix e no cartão e o botão "Ir para o pagamento".
  - A tela consulta `loja_status` a cada 5 segundos.
- **Destaques (12/12):** faixa azul com selo dourado "★ Destaque" em cada cartão e título "Todos os produtos" antes da grade, para não parecer produto repetido. Os fixos escolhidos pelo Denison ficam em `DESTAQUES` (Rio Real 35g e 70g, ChocoMoça, Pé de Moça, Molecão, Crocante), título "Os campeões de venda da Aguiar"; os mais vendidos (`loja_mais_vendidos`, 90 dias, Rota + site) completam até 8. Sem fixos nem vendas, mostra os 6 com foto e mais estoque. A seção de kits some quando nenhum kit tem preço.
- **Categorias (12/12):** a seção solta "Escolha por categoria" fica oculta. A vitrine tem barra de categorias presa no topo (`.cbt`, foto real de um produto) e, em "Todos" sem busca, mostra **prateleiras** por categoria (`.prat`), na ordem e cor de `CATS`: Biscoitos de goma, Paçocas, Pé de moleque e crocantes, Doces de leite e chocolate, Doces de fruta. Tocar na barra rola até a prateleira; um IntersectionObserver marca a categoria visível.
- **Logo:** cabeçalho e medalhão usam `loja/logo-mini.jpg` e `loja/logo-medalha.jpg` (logo dourada sobre azul-marinho #1B3E8C→#0B1F45), no lugar do `logo.jpg` quase preto.
- **Preços zerados em 12/12** a pedido do Denison, até ele fechar os valores com o Vlamir. Os antigos estão em `config` id `backup-precos-2026-12-12`.
- **Fotos:** `loja/fotos/` (1000×1000), tratadas pelo workflow `.github/workflows/fotos.yml` com `tools/fotos.py` (rembg, fundo azul de estúdio).
  - **Fotos já editadas pelo Denison (12/12):** entram com `python3 tools/fotos_prontas.py foto.jpg slug` (quadrado 1000×1000, foto inteira e bordas com a própria foto desfocada). O `foto_url` leva `?v=2` para furar o cache.

### CRM (`crm/`)

- **Onde roda (15/12):** o mesmo código roda de dois jeitos.
  - **App próprio, sem depender do Claude:** `crm/` no GitHub Pages (`.../aguiar-rotas/crm/`, futuro `aguiardistribuicao.com.br/crm`). Login com e-mail e senha do Supabase Auth (as mesmas contas da Rota), PWA instalável (`crm/manifest.webmanifest`, `crm/sw.js`, cache `aguiar-crm-vN`). Fala com o banco pela função `crm_sql(q text)` (RPC, só `authenticated`, recusa com 42501 "acesso negado" quem não passa em `autorizado()`). Detecta o modo por `!window.claude`.
  - **Artifact do claude.ai:** continua usando o conector MCP **Supabase `execute_sql`**. Para atualizar o artifact, republicar `crm/` pelo claude.ai.
  - `#gateDemo` ("Ver com dados de exemplo") segue disponível nos dois modos para testar sem banco.
- **Abas:**
  - **Vendas:** Visão geral, **Atendimento** (WhatsApp, 19/12), Pedidos, Clientes e Novos cadastros;
  - **Dinheiro:** Financeiro e Cobranças;
  - **Operação:** Produtos, Agenda e Distribuidores.
- **Visão geral:**
  - filtro de período (hoje, 7 dias, mês, mês passado, ano ou datas escolhidas), comparando com o período anterior;
  - **meta mensal**, com anel de progresso, ritmo, projeção e os últimos 6 meses (fica em `config.metas`);
  - números de vendido, lucro bruto, lucro líquido, pedidos, ticket médio, clientes, recebido e visitas com venda;
  - dias da semana que mais vendem, maiores clientes, bairros, produtos e atividade;
  - **relatório** em PDF (impressão) e planilha CSV que abre no Excel.
- **Faturamento e lucro** (no Financeiro e no painel):
  - custo da mercadoria = custo real do produto (`crm_produtos.custo`) ou, quando não há custo, a **margem média** de `config.financeiro.margem_media`;
  - despesas = `crm_financeiro` do tipo pagar, **sem** "Compra de mercadoria", que já está no custo;
  - "Pró-labore" e "Retirada pessoal" ficam separados como retiradas.
  - Hoje **nenhum produto tem custo** e não há margem: o lucro aparece como "—" de propósito.
- **Contas fixas da empresa** (Financeiro, 12/12): ficam em `config.financeiro.fixas` (lista com id, nome, cat, dia, valor).
  - Ao abrir o Financeiro, o CRM lança em `crm_financeiro` (tipo pagar, conta Inter) as do mês corrente que têm valor e ainda não foram lançadas. A marca é `obs = 'fixa:<id>:<AAAA-MM>'`.
  - Editar uma conta fixa atualiza o lançamento do mês, se ainda não foi pago.
  - Começa com valores em branco: Gasolina, DAS do MEI, Celular e internet, Manutenção do carro.
- **Retiradas para a casa (pró-labore):** **não** têm vencimento. É um **limite mensal** (`config.financeiro.prolabore.valor`), e cada retirada é registrada quando acontece:
  - pelo botão "Registrar retirada" no Financeiro do CRM ou pelo cartão "Retirada para a casa" na aba Resumo da Rota (versão 13);
  - grava em `crm_financeiro` como tipo pagar, categoria `Pró-labore`, já paga, com descrição `Retirada para casa · <motivo>`;
  - motivos: Contas fixas da casa, Mercado e compras, Imprevisto, Outro;
  - o quadro mostra quanto ainda pode sair no mês e avisa quando a retirada passa do lucro;
  - as contas fixas **da casa** (água, luz) são pagas pela conta pessoal: provisoriamente um **Nubank**, que fica **fora** do CRM.
- **Contas:** Inter PJ é o caixa da empresa. A Caixa (depósitos) é conta de passagem: o dinheiro é depositado e transferido ao Inter. Depósito e transferência entram em `crm_transferencias` e não contam como venda, despesa ou retirada.

## Pendências (em ordem de prioridade)

1. **Gateway InfinitePay: FUNCIONANDO (16/12).** Chave salva no cofre pelo CRM; testes reais de R$ 1 no Pix e no cartão (cliente pagou R$ 1,05) aprovados, pedidos confirmados e financeiro na conta "InfinitePay (site)"; os pedidos de teste foram apagados. Líquido do cartão no app da InfinitePay: R$ 1,00 (confirmado que a taxa é paga pelo cliente). Ver a seção "Pagamento no site (InfinitePay)".
2. **Banco Inter (API):** Pix da loja e **boleto gerado pelo Rota** ("Gerar boleto" na venda a prazo).
   - As credenciais vão **somente** nos Secrets das Edge Functions do Supabase: INTER_CLIENT_ID, INTER_CLIENT_SECRET, INTER_CERT, INTER_KEY e INTER_CONTA.
3. **Domínio:** no ar desde 15/12. Falta conferir "Enforce HTTPS" no GitHub Pages e as Redirect URLs no Supabase.
4. **Dados que faltam do Vlamir:**
   - **preços e custos gravados em 15/12** (`preco` = valor final de venda, `custo` = preço do fornecedor) em 15 produtos. **Atacado (regra do Denison, 15/12):** a partir de 6 unidades, 10% de desconto: `preco_atacado = preco × 0,9` e `atacado_min = 6` (recalcular sempre que o preço mudar). Fondant de Leite com Chocolate, Paçoca Caseira e Paçoca Caseira Palito foram desativados (`ativo=false`). O Tempero Nordestino entrou no site em 15/12: custo 19, venda 35, atacado 31,50 (6+), fardo com 10 pacotes de 200 g, categoria Temperos (prateleira própria, cor cinza padrão), foto nova `tempero-nordestino.jpg?v=2` (recorte com rembg, fundo quente desfocado). Em 15/12 também: Pé de Moça passou a 30 un. por pote; "Doce de banana" virou "Doce de banana Saborizo 160 g" e o "Doce de banana Big" foi reativado como "Doce de banana Saborizo 660 g";
   - estoque, peso e unidades por embalagem que faltam;
   - fotos novas, principalmente do biscoito de goma;
   - margem média e meta do mês.
5. **Financeiro, combinado para depois:**
   - botão "Lançar saída" com categorias (retirada, combustível, compra de mercadoria…);
   - painel do dia, da semana e do mês por forma de pagamento;
   - lembrete no fim do dia;
   - alertas do extrato do Inter.
6. **WhatsApp Business no CRM (19/12): API oficial, banco e função ativados** (avisos no celular desde 20/12). Falta a conta da Meta (chip novo fora do app WhatsApp) e colar o token no CRM. Custo zero: mensagens pagas desligadas. Ver `docs/whatsapp.md`.
7. **Sugestão ainda aberta:** consultar um contador sobre as atividades do CNPJ, antes da NF-e.

## Regras que não podem ser quebradas

- **Nunca** pedir, digitar, guardar ou commitar senhas ou credenciais: Sefaz, Inter, gateway, e-mail.
  - Credencial vai só em Supabase Secrets ou em variável de ambiente.
  - A única chave no código é a anon pública, em `config.js`.
- O login e a senha da Sefaz que o Vlamir mandou no WhatsApp **não** devem ser usados. Foi recomendado apagar a mensagem e trocar a senha.
- Compras e pagamentos (domínio, gateway, certificado) são feitos pelo Denison, nunca pelo agente.
- Ao salvar em `config`, **mesclar** o JSON (`data = coalesce(config.data,'{}') || excluded.data`). Substituir apaga os outros campos.
- `crm_pedido_itens.subtotal` é coluna gerada: não inserir nela.
- Mudanças de estrutura no banco (DDL) pedem confirmação do Denison no Supabase. Teste dentro de bloco com `raise exception` para desfazer.
- **Testar antes de publicar:**
  - `python3 -m http.server`, mais Playwright simulando o supabase-js (Rota) ou as respostas REST (Loja);
  - o CRM abre em modo de exemplo pelo botão `#gateDemo`.

## Tarefa agendada

"Aguiar · novas oportunidades (a cada 5 dias)": roda às 19h23 (horário de Brasília) a cada 5 dias e procura novos distribuidores e fornecedores para a tabela `crm_distribuidores`. Foi criada no claude.ai e não existe no Claude Code.

Detalhes do banco: `docs/banco.md`.

## Rota por regiões (versão 14 da Rota, 12/12)
- As regiões ficam em `config geral.regioes` (lista com `id`, `nome`, `tipo` semana|interior, `dia` 1–5, `bairros`, `cidades`, `cada` 15). Semana: Seg América e vizinhos (r1), Ter Centro (r2), Qua Zona Norte e Socorro (r3), Qui Luzia/Ponto Novo/Jabotiana (r4), Sex Farolândia e Zona Sul (r5). Interior de 15 em 15 dias: Sul (i1), Oeste/Lagarto (i2), Norte/Propriá (i3).
- A região do cliente sai primeiro da cidade (fora de Aracaju), depois do bairro (Aracaju ou sem cidade), e por último de `data.regiao`. Ao salvar, a Rota grava `regiao` e `dias`.
- Na Rota, "Trocar região" troca a região só daquela data (`rotas[data].regiao`). O interior avisa quando a última visita passou de 15 dias.
- No CRM, a aba Clientes tem o quadro "Roteiro da semana" e mostra a região de cada cliente.
- **Zerado em 12/12:** visitas, dias, pedidos, itens, financeiro e transferências, além de `ultVenda`/`ultValor` dos clientes. A cópia de segurança fica em `config` id `backup-2026-12-12`.
- Clientes excluídos na Rota somem do CRM, porque a tabela `clientes` é a mesma.

## Fechamento do expediente (versão 16 da Rota)
- Às 18h, se o dia teve pelo menos uma marcação real, os clientes da rota do dia ainda sem marcação viram `r:'nao_vis'` ("Não visitado", `auto:true`, hora 18:00) e o dia fica com `fechado:true`. Se o app não estava aberto, o fechamento acontece na próxima abertura, usando `dia.plano` (ids da rota, salvo a cada `saveDia`).
- Dia sem nenhuma marcação (folga, feriado) não é fechado.
- `nao_vis` não conta como visita: fica fora da contagem e do resumo da Rota, da "última visita" e do CRM (a consulta `vis` exclui esses registros). "Desfazer" em cada parada permite corrigir.

## Quilometragem do dia (versão 17 da Rota)
- Na aba Rota, o quadro "Quilometragem do dia" (`#kmBox`, `renderKm()`) mostra o km do GPS ou do painel e tem os campos de km do painel na saída e na volta (os mesmos `dia.kmIni`/`dia.kmFim` da aba Resumo).
- No fim do expediente (18h ou `dia.fim`), se o dia teve atividade e o km não foi confirmado, o quadro abre sozinho: com GPS pergunta "Está certo?" (`dia.kmOk`), sem GPS pede o km do painel. O painel tem prioridade sobre o GPS em `kmReal()`.

## Desconto/acréscimo e impressão do pedido (versão 18 da Rota)
- Na venda, a pergunta obrigatória "Houve desconto ou acréscimo no preço?" (`ajR`). Com "Sim", cada produto marcado ganha o campo "Preço cobrado" (`it.pc`). O preço de tabela fica em `it.pt` e vai no item salvo (`pt`) só quando muda. A diferença total vai em `res.aj` e no `obs` ("Desconto de R$ X sobre a tabela"), que o gatilho leva para o pedido no CRM.
- Depois de confirmar a venda, abre o diálogo "Imprimir o pedido" (`#dImp`, cupom de 58 mm com 32 colunas, sem acentos). Três formas: Web Bluetooth BLE com ESC/POS (serviços comuns em `BLE_SV`, o aparelho é lembrado em `localStorage aguiar-imp`); o app RawBT (`intent:base64,...;scheme=rawbt`) para impressoras de Bluetooth comum; ou compartilhar/copiar. Cada parada com venda tem o botão "Imprimir pedido" para reimprimir.

## Estoque acabando e Dia de prospecção (versão 19 da Rota, 13/12)
- **Estoque acabando:** aviso vermelho no topo da aba Rota (`#estBox`, `renderEstoque()`), aviso uma vez por dia ao abrir e aviso depois de uma venda que deixa o produto baixo. Também aparece no CRM (Visão geral, `boxEstoque()`), com a mesma regra.
  - Regra: estoque ≤ limite. O limite é `config geral.estoqueMin[produtoId]` (definido no CRM, na ficha do produto, campo "Avisar quando sobrar") ou, se não houver, o maior entre `geral.estoqueAviso` (padrão 5, em Ajustes da Rota) e uma semana de venda (itens de pedidos confirmados/entregues nos últimos 30 dias ÷ 30 × 7).
  - "Já pedi" grava `geral.estoquePedido[produtoId] = {em, est}`; o aviso some da lista de pendentes até o estoque subir. Botões de WhatsApp do fornecedor (`crm_distribuidores.telefone` do `distribuidor_id` do produto) e "Mandar a lista no WhatsApp". Hoje quase nenhum produto tem fornecedor ou telefone no cadastro.
  - **Lembrar mais tarde (versão 20):** o botão guarda `localStorage aguiar-estsoneca` (agora + 60 min, por aparelho). Enquanto isso o quadro vira uma linha (`.estMini`, "N produto(s) acabando · lembro de novo às HH:MM · Ver"). Um `setInterval` de 1 minuto reabre o quadro e mostra um aviso quando a hora passa. Se todos os produtos já foram pedidos, fica só a linha.
  - A Rota grava esses campos com `saveCfgKeys()`, que lê o `geral` do banco e mescla antes de salvar.
- **Dia de prospecção:** quadro na aba Rota (`#prospBox`) e botão em Novos negócios. Abre o diálogo `#dProsp`: dia (próximos 6 dias úteis), região (das `regioes`, mais "Outros bairros") e a lista de `prospects` em aberto da região, com até 15 marcados. Monta a rota em `rotas[data]`: `prosp` (ids), `prospReg` e `soProsp:true` (tira os clientes do dia). "Voltar à rota normal" desfaz.
  - A região do comércio usa a mesma `regiaoDe()` dos clientes (cidade, bairro, depois `data.regiao`). `nci()` trata "Nossa Senhora" como "N. Sra.".
  - Comércio sem coordenadas ganha local aproximado pelo bairro (`locProsp`, via `AGUIAR_APROX`).
  - **Vendas fracas:** `vendasFracas()` olha os últimos 3 dias de rota em `recentes`: se menos de 35% das visitas tiveram venda, ou a média caiu abaixo de 60% da média dos dias anteriores, o quadro fica destacado sugerindo "Vamos prospectar".
  - "Pedir mais comércios desta região" grava `geral.prospPedidos` (`{regiao, em}`). A tarefa "Aguiar · novas oportunidades (a cada 5 dias)" (Parte 2) lê esses pedidos e prioriza essas regiões, gravando `bairro`, `cidade` e `regiao` nos novos `prospects`. O prompt da tarefa foi atualizado em 13/12.

## Ícone do app (versão 21, 14/12)
- O manifest usa só a arte cheia (`icon-m192.png`, `icon-maskable.png`) com `purpose:"any maskable"`, para o Android não pôr aro branco em volta do ícone. `icon-192/512` seguem só para o cabeçalho e o favicon.

## Incluir cliente de outra rota e impressão (versão 23 da Rota, 15/12)
- O Vlamir não achou como pôr na rota do dia um cliente de outra região que pediu. Agora:
  - botão grande **"+ Incluir um cliente na rota de hoje"** na aba Rota (`#incBox`), que abre `#dIncCli`: busca por nome, bairro ou código, e dois botões: **Incluir e ir agora** (vira a próxima parada: `ordem = [id, ...pendentes]`) e **Incluir no caminho** (entra em `extra`; sem ordem fixa o app encaixa pela distância, com ordem fixa vai para o fim);
  - na aba Clientes, cada cliente ativo tem **"Incluir hoje"** (ou a etiqueta "na rota de hoje");
  - depois de incluir, a tela rola até a parada e ela pisca. Cliente inativo incluído volta a ativo.
- **Impressão:** o botão era "Imprimir na maquininha", o que confundia (maquininha de cartão não imprime pedidos de outros apps). Agora é "Imprimir pedido (Bluetooth)", com o passo a passo "Não imprimiu?" e, em **Ajustes > Impressora**, os botões "Imprimir um teste" (Bluetooth direto e app RawBT). O jeito usado por último fica guardado em `localStorage aguiar-impmodo` (`ble` ou `rawbt`) e vira o botão principal. O link do RawBT abre a Play Store quando o app não está instalado.
- **Erro corrigido:** havia dois `<dialog id="dImp">` (impressão e importar lista) e dois `#impMsg`. O de importar virou `#dImpCli`/`#impCliMsg`; "Importar lista" abria a tela de impressão.
- **CSS:** `[hidden]{display:none!important}`, porque `.btn` e `.wd` com `display` próprio ignoravam o atributo `hidden`.
- **Cuidado ao subir a versão:** em 13/12 o `sw.js` (então na raiz) foi publicado vazio (ler e gravar o mesmo arquivo na mesma linha de Python o apaga). Use `sed -i` e confira o tamanho do `rota/sw.js` antes do commit.

## Instagram e marca (12/12)
- **Slogan da marca: "Representação que voa alto".** Sempre com "alto" no fim (o Denison corrigiu em 20/12). Usar exatamente assim em textos, PDFs, posts e telas.
- **LinkedIn (14/12):** página da empresa criada pelo perfil pessoal do Denison (administrador, não aparece). O Vlamir aparece como Proprietário pelo perfil dele (novo) e entra como superadministrador. Capa (1584×396, tudo no meio, porque o LinkedIn corta em cima, embaixo e nas laterais) e logo em `midia/linkedin/`. Setor: Atacado de alimentos e bebidas.
  - O Metricool cobra para LinkedIn, então os posts são agendados **à mão no próprio LinkedIn** (página id 145593162). Kit com 12 posts (15/12 a 21/01, ter e qui 8h): carrosséis em PDF e legendas em `midia/linkedin/posts/` (`legendas.json`), página "Aguiar · LinkedIn: posts prontos" https://claude.ai/artifact/CWHiDjkrpXzCttzKeARznE (baixar arquivo pelo raw do GitHub, copiar legenda, marcar agendado). Tom mais profissional, sem humor/enquete, até 3 hashtags.
- Perfil **@aguiar.representacoes.aju** (conta profissional, nova), ligado ao **Metricool** (marca blogId 8664115, fuso America/Sao_Paulo). O Denison disse em 12/12 que não tinha Facebook, mas em 19/12 contou que tem uma conta antiga: ela vai ser usada para a Meta/WhatsApp (com o Vlamir como segundo administrador).
- Posts agendados de 14/12/2026 a 08/01/2027: feed às 12h (Natal 24/12 e Ano Novo 31/12 às 10h) e stories às 18h30. As imagens ficam em `midia/insta/` (públicas pelo GitHub Pages), e o calendário está no guia de redes sociais.
- **Cuidado com a conta nova:** nada de postar em excesso, seguir em massa ou usar automações agressivas. Bio e foto de perfil são trocadas pelo próprio Denison (a API não permite).
- Os arquivos da marca (logos, posts, cartão, guia) foram gerados numa pasta fora do repositório (`aguiar-marca/`) e entregues ao Denison em `aguiar-marca.zip`. **Não estão no GitHub.**
- **Ampliado em 14/12:** agenda até 06/02/2027 no Metricool: seg carrossel, qua Reels, sex interação/humor, sáb Reels de dica (12h), story de aviso às 18h30. Arquivos em `midia/insta/novos/` (servidos ao Metricool pelo raw.githubusercontent da branch de trabalho; o Metricool copia para o servidor dele ao agendar). Destaques: `midia/insta/s-produtos-*.jpg` e capas/foto de perfil em `midia/perfil/`.
- **Reels animados, sem custo:** `tools/reels_animados.html` (cenas em `S.<nome>`, renderizadas quadro a quadro com Playwright a 30 fps, fator de tempo 1,35) e trilha de forró original `tools/trilha_forro.py` (MIDI + fluidsynth com FluidR3_GM, licença MIT; `python3 tools/trilha_forro.py <segundos> saida.wav <semente> <transposição>`). O Denison não quer vídeo pago por IA.
- Pendências: conteúdo a partir de 08/02, página no LinkedIn, número de WhatsApp para o cartão e os posts.

## Venda a prazo com data (versão 25 da Rota, 16/12)
- "Como pagou?" tem 5 opções: Dinheiro, Cartão, Pix, Boleto e **A prazo** (`f:'fiado'`). Em Boleto e A prazo, o Vlamir escolhe o vencimento: atalhos 7/14/21/28 dias ou **data no calendário** (`#aVData`, começa no `prazo` do cliente ou 7 dias). A venda grava `pz` = dias entre o dia da rota e a data escolhida.
- O `crm_sync_dia` já tratava `fiado`: cria `crm_financeiro` tipo receber, forma "A prazo (fiado)", vencimento = dia + `pz`, em aberto. Aparece em **Cobranças** no CRM. O pedido impresso mostra "Pagamento: A prazo venc. DD/MM/AAAA".
- **Domínio (15/12):** `CNAME` na raiz com aguiardistribuicao.com.br; DNS no registro.br (4 A do GitHub + CNAME www). HTTPS ativo. Falta conferir "Enforce HTTPS" e as Redirect URLs no Supabase.

## Pagou a conta anterior e levou outra (versão 26 da Rota, 16/12)
- Ao abrir a parada (`abrirChegada` → `iniDeve`), o quadro `#aDeve` mostra as contas em aberto do cliente (`crm_financeiro` receber sem `pago_em`, carregadas em `abertos` por `carregarAbertos()`), todas marcadas, com "Como ele pagou a conta?" (Dinheiro, Pix, Cartão, Transferência) e "Registrar pagamento". Marca `pago_em` = dia da rota, `valor_pago`, `forma`, `conta_id` (conta de `crm_contas` cuja `formas` inclui a forma) e troca o `obs` de `auto-rota` para "Recebido no Rota em …", para o `crm_sync_dia` não recriar a conta. Sai das Cobranças do CRM.
- "Ele pagou uma conta antiga?": para dívidas de antes do app (os dados foram zerados em 12/12), digita o valor e grava um receber já pago.
- O recebimento fica em `dia.receb[clienteId] = [{v, f, h}]`: sai no pedido impresso ("Pago conta anterior"), no resumo do dia e soma no dinheiro do dia (Caixa). Na lista de paradas, cliente com conta aberta tem a etiqueta "em aberto R$ X".
- Depois, a venda nova é registrada normalmente em "Houve venda" (pode ser A prazo de novo).

## Saídas no dia certo (versão 27 da Rota, 16/12)
- No Resumo, "Registrar retirada", "Depositei na Caixa" e o novo quadro **"Despesas da empresa"** (`#despBox`) gravam na data escolhida (`dataReg`), não em hoje. Assim o Denison lança o mês de dezembro dia a dia por "Faltou preencher algum dia?". Os botões mostram "de DD/MM" quando o dia é passado.
- Despesa: valor, "Saiu de" (Dinheiro em mãos, Inter, Caixa), categoria (Combustível, Compra de mercadoria, Manutenção do carro, Alimentação, Taxas da maquininha, Telefone/internet, Impostos, Outros) e descrição. Grava `crm_financeiro` tipo pagar já paga (`obs 'Registrado no Rota'`). Abaixo, a lista "Saídas de DD/MM" (`saidasDia()`, tudo do tipo pagar com `pago_em` no dia) com "Apagar" nas que vieram da Rota. "Alimentação" entrou também no `CAT_PAGAR` do CRM (cache `aguiar-crm-v2`).

## Pagamento no site (InfinitePay, 16/12)
- Edge Function `supabase/functions/loja-pagamento` (verify_jwt desligado). Com `{codigo}` cria (ou reaproveita, guardado em `pag_ref` como `link:<url>`) um link do Checkout Integrado (`api.checkout.infinitepay.io/links`, handle `vlamir-menezes-aguiar`). A chave fica no **cofre do banco** (Vault, nome `infinitepay_api_key`): a conta do Denison no Supabase não tem permissão para Secrets (organização filipimoura). O CRM (app próprio, Financeiro, quadro `#ipBox`) grava pela RPC `infinitepay_salvar_chave(k)` (só `authenticated` + `autorizado()`); `infinitepay_tem_chave()` mostra ligado/desligado; `infinitepay_chave()` só o `service_role` lê, e a função a busca com cache de 5 min (um Secret `INFINITEPAY_API_KEY`, se existir, tem prioridade). Sem chave responde `{ativando:true}` e o site mostra "pagamento em ativação". No artifact do claude.ai o quadro não aceita a chave (passaria pelo chat).
- **Taxa do cartão paga pelo cliente:** a própria conta da InfinitePay já repassa a taxa ao comprador no crédito (ela soma sozinha: R$ 1,00 → R$ 1,05 à vista). Por isso o link leva **só os itens**, sem acréscimo nosso nem desconto de Pix (em 16/12 havia um acréscimo nosso, e a taxa saía em dobro: R$ 1,10). Pix sai pelo preço normal. `total_cartao` é só uma estimativa (crédito à vista, 4,2%) para o site mostrar "cerca de". Valores pequenos só mostram 1x: o parcelamento aparece em pedidos maiores. Plano de recebimento "Em 1 dia útil": Pix 0%, crédito à vista 4,2%, sem mensalidade.
- O webhook (`?evento=webhook`) não tem assinatura: todo aviso é conferido em `/payment_check` antes de chamar `loja_confirmar_pagamento`. A volta do cliente (`?pg=<codigo>&transaction_nsu=&slug=`) também confere. O financeiro vai para a conta "InfinitePay (site)".
- Não há ambiente de teste: testar com um Pix real pequeno e estornar (feito em 16/12 com um pedido de R$ 1 criado direto no banco, sem produto, para não esbarrar no pedido mínimo).
- O checkout recebe só o **nome** do cliente: o telefone preenchido fica travado lá e o código por SMS iria para ele.

## Pedido ao fornecedor, Caixa → Inter, retiradas e gasolina (versão 28 da Rota, 17/12)
- **"Já pedi"** (estoque acabando) abre o diálogo `#dPed`: dia do pedido, previsão de chegada (padrão +3 dias), quantidade (sugere 2 semanas de venda menos o estoque), custo de cada (vem de `crm_produtos.custo`), custo estimado (qtd × custo) e **valor gasto** (em branco = estimado), e "Já pagou?" (Saiu de Inter/Mãos/Caixa). Grava `geral.estoquePedido[id] = {em, est, q, chega, cu, ce, v, fin}` e um `crm_financeiro` tipo pagar, categoria Compra de mercadoria, `obs = 'estoque-pedido:{json}'` (vence na chegada se não pagou). "Desfazer" apaga o lançamento.
  - No CRM, **Notas de entrada** tem o quadro "Pedidos ao fornecedor" (`boxPedForn`): pedido em, produto, qtd, chega, custo estimado, valor gasto, Paguei, **Chegou** (soma a qtd ao estoque, grava `ok` no JSON do obs e tira o produto de `geral.estoquePedido`). Se a mercadoria vier com nota, lançar pelo XML e apagar o lançamento do pedido, para não contar a compra duas vezes.
- **Caixa → Inter:** no Resumo da Rota, "Transferi da Caixa para o Inter" grava `crm_transferencias` (obs 'Caixa → Inter registrado no Rota'); o quadro mostra também o saldo da Caixa. No CRM, "Depositar ou transferir" ganhou atalhos (Mãos → Caixa, Caixa → Inter, Mãos → Inter). Cache do CRM `aguiar-crm-v4`.
- **Retirada para a casa:** campo livre "Em que foi gasto?" na Rota e no CRM. Fica na descrição: `Retirada para casa · <motivo> · <texto>` (o "·" digitado vira vírgula). No CRM, botão **Relatório** nas retiradas: mês ou ano, planilha CSV e PDF (impressão), por motivo e linha a linha.
- **Gasolina (versão 29):** vale o **valor pago no posto**. No quadro de km do Resumo (`#gasBox`, `renderGas()`): "Abasteci: valor pago", litros (opcional) e "Pagou com" → `crm_financeiro` Combustível já pago (`descricao 'Abastecimento · N L a R$ X'`, `obs 'Registrado no Rota'`). Com litros, atualiza `geral.preco` (preço do litro). O km fica para comparar: estimativa do dia (km ÷ consumo × preço) e, no mês (`carregaGasMes()`, dias do mês + Combustível pago no mês), abastecido × o que os km gastariam, previsão do mês (média por dia de rota × dias úteis) e consumo real (km ÷ litros, a partir de 5 dias). A versão 28 tinha um botão de lançar a estimativa do km como despesa: foi trocado por isso. Não usar junto com a conta fixa "Gasolina do mês".
- Erro corrigido: `carregarEntregas()` repetia sem parar quando a consulta falhava (sem internet).

## Pagamento do pedido ao fornecedor e pedido pelo CRM (versão 29 da Rota, 17/12)
- "Como vai pagar ao fornecedor?" (Rota `#dPed` e CRM `dlgPedForn`): **Paguei no pedido** (já pago, conta escolhida), **Pago na entrega** (vence na previsão de chegada), **A prazo** (data de vencimento) ou **Duplicata** (parcelas por dias depois da entrega, padrão 28/35/42; valor dividido, centavos na última). Cada parcela é uma linha de `crm_financeiro` com `parcela 'k/n'` e o mesmo `g` no JSON do `obs` (`estoque-pedido:{g,p,q,u,em,chega,cu,ce,pg}`); `parcelasForn()` existe igual nos dois apps. `geral.estoquePedido[id]` guarda `fins` (ids), `pg`, `np`, `g`. "Desfazer" na Rota apaga todas as parcelas.
- **CRM, pedido a qualquer hora:** botão "Novo pedido ao fornecedor" no quadro Pedidos ao fornecedor (Notas de entrada), "Anotar pedido"/"Novo pedido" em cada produto do Estoque acabando (Visão geral) e "Anotar pedido ao fornecedor" na ficha do produto (`data-pfn`). Serve para qualquer produto, acabando ou não. Opção **"+ Produto novo (não está na lista)"**: cadastra em `crm_produtos` (nome, unidade, fornecedor, preço opcional, categoria, custo = custo de cada, estoque 0, ativo, `no_site=false`) e depois grava o pedido.
- O quadro agrupa as parcelas: "1 de 3 pagas", próxima parcela e vencimento, "Paguei a 2/3", Chegou (todas as linhas recebem `ok`) e × (exclui o pedido inteiro e tira de `geral.estoquePedido`). Cache do CRM `aguiar-crm-v5`.

## Emissor de notas no Firefox (versão 30 da Rota, 19/12)
- No Chrome do celular o PDF da nota da Sefaz não baixa. O botão "Abrir emissor no Firefox" (Rota, aba Notas, `#nfPortal`; CRM, Pedidos, quadro "Notas fiscais" `#pdNfPortal`, que aparece quando há nota pendente ou no filtro "Nota pendente") usa `linkFirefox(u)`: no Android, `intent://...;scheme=https;package=org.mozilla.firefox` com volta para a Play Store do Firefox; no iPhone, `firefox://open-url?url=`; no computador ou já no Firefox, o link normal. O link vem de `config geral.nfUrl` (Ajustes da Rota). "Abrir no navegador normal" fica como alternativa. O PDF baixado vai para Downloads e é escolhido em "PDF da nota". Cache do CRM `aguiar-crm-v6`.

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
- CRM: quadro `#waPushBox` embaixo das conversas, logo acima de "Ligar o WhatsApp" (21/12, pedido do Denison: no topo atrapalhava; cache `aguiar-crm-v24`) ("Ligar avisos", escolha Toda mensagem nova / Só quando pedir atendente, "Mandar aviso de teste" = ação `push_teste`, "Desligar"). `crm/sw.js` mostra o aviso (ícone `icon-192.png`, selo branco `badge-96.png`) e põe o número no ícone (`setAppBadge`); tocar no aviso abre a conversa (`?conv=<id>#atend` ou `postMessage`). O CRM também atualiza o número no ícone ao carregar as conversas (`pushBadge()`).
- **iPhone:** só funciona com o CRM instalado na tela de início (iOS 16.4+). Android: Chrome.

## Ícone próprio do CRM (20/12, cache `aguiar-crm-v14`)
- O CRM instalado tinha o mesmo ícone da Rota e confundia. Primeiro virou um gráfico azul-claro, mas o Denison quis manter a marca. Ficou assim: **mesmo fundo azul-marinho e a águia dourada da logo** (`loja/aguia.png`), com um **selo dourado "CRM"** (com barrinhas de gráfico) embaixo. A Rota continua só com a águia. Fonte em `crm/icon.svg`, exportado em `crm/icon-512.png`, `icon-192.png`, `icon-180.png` (iPhone) e `icon-64.png` (favicon); manifest do CRM aponta só para esses (`any maskable`, conteúdo na área segura). Tela de entrada e cabeçalho usam o mesmo ícone.
- **Rota (versão 31):** mesmo padrão, com selo dourado **"ROTA"** e alfinete de mapa (`rota/icon.svg` → `rota/icon-512/192/180/64.png`). O manifest da Rota aponta para esses arquivos e o nome embaixo do ícone virou **"Aguiar Rota"** (`short_name`, título do iPhone e cabeçalho do app). Os `icon-*.png` da raiz continuam para a raiz e a loja.

## Abertura da loja e quiz do Titi (19/12)
- **Abertura (`loja/intro.js`):** na primeira visita, tela azul com estrelas, águia dourada voando em círculo, clarão e o medalhão da logo surgindo com brilho, mais a frase "Doces e biscoitos no atacado". Dura uns 6 s; "Entrar no site ›" pula. **Aparece toda vez que o site é aberto** (decisão do Denison, 20/12), mesmo com carrinho ou pedido aberto. Só não aparece na volta do pagamento (`?pg=`). `localStorage aguiar-intro` guarda só a última vez. Também aparece ao voltar ao site depois de 30 s fora (outro app ou aba, `visibilitychange`) e pelo botão voltar (`pageshow` persisted), menos com o carrinho aberto. Os scripts da loja levam `?v=3` para furar o cache de 10 min do GitHub Pages: subir o número quando mudar. Rever: `?intro=1` ou o link "Ver a abertura de novo" no rodapé (`aguiarIntro()`).
  - **Som (20/12, pedido do Denison: a abertura tem que ter som):** feito no navegador (Web Audio, sem arquivo): vento das asas, pio, "tum" e acorde "ta-dã". Celular e Chrome só liberam som depois de um toque de verdade, e tentar tocar sem toque deixava tudo mudo. Por isso, quando o som não está liberado, a abertura começa parada (`#intro.espera`) numa tela **"Toque para entrar"** (`.porta`, águia dourada pulsando); o toque libera o som (buffer vazio + `navigator.audioSession.type='playback'` para o iPhone tocar mesmo no silencioso, quando o Safari suporta) e dispara animação e música juntas. Quando o som já está liberado (toque anterior na mesma visita ou computador que permite), roda direto com som. "Entrar no site ›" continua pulando.
  - **Águia (20/12):** a águia desenhada à mão "parecia fada" (Denison). Agora é a **águia da própria logo**, recortada de `logo-medalha.jpg` em `loja/aguia.png` (dourado com transparência, 888×670). Duas metades (`.aE`/`.aD`) batem as asas em 3D (`rotateY`); o voo é feito em JS (`voa()`, requestAnimationFrame): uma volta em elipse, inclinando nas curvas, crescendo e mergulhando no centro na hora do clarão, com rastro de brilhos (`.brilho`). A tela de toque também usa essa águia. A classe da tela parada é `aguarda` (não `espera`, que já existe na loja e desenhava aros azuis). `intro.js` em `?v=6`.
- **Quiz (`loja/quiz.js`, `abreQuiz()` ou qualquer `[data-quiz]`):** 10 perguntas sorteadas de `QZ` (26 perguntas: doces, Sergipe, Aguiar), 20 s cada, 100 pontos + até 50 de rapidez + 25 em sequência de 3+. Recorde em `localStorage aguiar-quiz` (`melhor`, `jogos`), botão "Desafiar no WhatsApp" (wa.me sem número). Entradas: quadro "Vem brincar com o Titi!" no fim de "Você sabia?", balão de oi do Titi e balão de curiosidade ("Outra curiosidade" / "Jogar o quiz").
- `CUR` ganhou 10 curiosidades e dicas (18 no total); o Titi começa numa curiosidade sorteada.

## Rota por bairro (versão 32 da Rota, 21/12)
- Pedido do Denison: a ordem pulava de bairro (América → Siqueira → América de novo…), porque o app só olhava a distância e a maioria dos clientes tem local aproximado ou ponto errado. Agora `porBairro()` (em `rota/app.js`, usado no lugar de `otimizar()` em `rotaDoDia`) agrupa as paradas por bairro (`bairroKey`: sem acento, "ss" = "ç", mais a cidade), ordena os bairros pela **mediana** dos pontos de cada um (um ponto errado não arrasta o bairro), começa pelo bairro mais perto de casa e faz **todos os clientes de um bairro antes de passar ao próximo**. Dentro do bairro, a última parada fica do lado do bairro seguinte (`otimizar(pts,start,volta,fim)`). Ordem manual (setas) continua valendo.
- Segunda (r1) ficou: América → Novo Paraíso → Olaria → Castelo Branco → Suíça → Siqueira Campos.
- Conferido em 21/12 com os clientes reais: Ter Centro (São José → Getúlio Vargas → 18 do Forte → Palestina → Cidade Nova → Industrial → Santo Antônio → Centro → Cirurgia), Qua (Bugio → Albano → Socorro → Veneza → Santos Dumont), Qui (Luzia → Médici → Ponto Novo → Sol Nascente → 17 de Março → Jabotiana), Sex (Augusto Franco → São Conrado → Orlando Dantas → Santa Maria → Aruana → Aeroporto → Farolândia → Inácio Barbosa).

## Filtro de período do Financeiro (CRM, 21/12, cache `aguiar-crm-v25`)
- Pedido do Denison: filtrar o financeiro por mês, ano ou o dia que quiser, para ter previsibilidade. Quadro `#fpBox` no topo do Financeiro (`barPerFin()`, `perFin()`, estado `fP/fPM/fPY/fPD/fPA/fPB`): **Hoje, Um dia, Mês (qualquer mês, inclusive os próximos 6), Ano, Entre datas, Próximos 30 dias**. Separado do filtro da Visão geral (`dP`).
- Vale para: Faturamento e lucro (`caixaLucro(perFin(),'finx')`), Totais (recebido, pago, resultado pelo `pago_em`), **Previsão** (`#fpPrev`: a receber e a pagar em aberto que vencem no período, saldo previsto e total disponível + previsto; avisa o que já venceu fora do período), Lançamentos (Todas em aberto, Vencidas, Vencem no período, Pagas no período, Tudo do período, com a soma embaixo) e Despesas por categoria.

## Onde ficam as notas fiscais emitidas
- Os dados da nota ficam no próprio pedido, tabela `crm_pedidos`: `nf_status` (pendente, emitida, enviada, dispensada), `nf_numero`, `nf_em` (data da emissão), `nf_enviada_em` e `nf_arquivo` (caminho do PDF).
- O PDF fica no Supabase Storage, bucket privado `notas`, na pasta `<id do pedido>/nota-<número>.pdf`. Envio ao cliente por link assinado de 30 dias.
- Em 21/12: 1 nota enviada (19/12, com PDF), 2 pendentes, 35 sem nota.

## Avarias e perda de mercadoria (CRM, 23/12, cache `aguiar-crm-v28`)
- Pedido do Denison: anotar o que chega estragado do fornecedor e ver a perda em R$ e em %. Fica em **Notas de entrada**, quadro `#avBox` (`boxAvarias()`), porque é onde a mercadoria entra no estoque. Não existe na Rota.
- Dados em `config` id `avarias` (sem tabela nova): `{<id>:{p,q,un:'emb'|'solta',te,cu,v,em,mot,obs,g|compra,d,st,res}}`. `te` = quanto saiu do estoque, `v` = custo do que estragou, `g`/`compra` = pedido ou nota de origem. Gravar sempre mesclando (`avGrava`), que troca só a avaria daquele id.
- Três entradas: "Anotar avaria" no quadro, **"Chegou"** do pedido ao fornecedor (`dlgChegou`: quantidade que chegou, data e avaria; soma tudo e tira o estragado) e "Anotar avaria desta nota" na ficha da nota. Aceita unidades soltas quando o produto tem `un_por_emb`.
- **Resolver:** `troca` (volta ao estoque, perda zero), `desconto` (perda = custo − desconto, pode abater de uma conta a pagar em aberto) ou `perda`. Reabrir e excluir desfazem o estoque e o abatimento. Excluir a nota apaga as avarias dela.
- **Perda %** = perda ÷ mercadoria que chegou no período (total das notas de entrada + pedidos com `ok`). Avaria ainda sem solução conta como perda. A perda **não** entra no lucro do Financeiro.

## Redes sociais automáticas: Instagram e LinkedIn (23/12)
- Pedido do Denison: automatizar as publicações sem ele precisar fazer, com **dois responsáveis**: `.claude/agents/aguiar-marketing.md` (temas, textos, quiz) e `.claude/agents/aguiar-design.md` (artes, stories, Reels). A tarefa agendada "Aguiar · redes sociais" (segunda, 19h36) acorda a conversa em que foi criada, que coordena os dois: ela tem o Metricool, o Zapier e o repositório; uma sessão nova não teria. **Não arquivar essa conversa.** Guia completo: `tools/social/GUIA.md`.
- **Nunca citar Natal nem usar símbolos dele** (pedido do Denison, por respeito a clientes que não comemoram): usar "boas festas" e agradecimento. Ano Novo pode. O gerador bloqueia a palavra.
- Oficina: `tools/social/gerar.js` lê o roteiro (`tools/social/roteiros/*.json`) e gera artes, Reels com trilha, stories, `folha.jpg` (conferência), `agendar.json` (Metricool) e `linkedin.json`. Trava preço, promoção, slogan errado, texto que não cabe e foto de produto fora do site. Fontes em `tools/social/fontes`.
- Mantém a agenda do Instagram com pelo menos 21 dias à frente; se já estiver cheia, não cria nada para lá.
- **Cada rede tem o seu jeito (Denison, 23/12):** Instagram descontraído, para engajar e atrair (curiosidade, carrossel, vídeo, quiz, **memes**), sem deixar de dar dica a mercadinhos e padarias. LinkedIn corporativo: dica de gestão na terça e visão da empresa na quinta, **sem** Titi, quiz ou meme (o gerador bloqueia). As duas existem para fechar venda: toda semana um convite claro para o site.
- **Quiz do Titi (só Instagram):** quinta, story às 12h com a pergunta e às 18h30 com a resposta (agendados de 07/01 a 11/02/2027).
- **Memes:** campo `meme` da oficina (2 quadros, caras extras do Titi). Feed em 09/01 e stories nas terças de 12/01 a 09/02; depois, sexta sim, sexta não, no feed.
- **LinkedIn automático:** conectado no Zapier em 23/12 (página 145593162). A tarefa "Aguiar · publicar no LinkedIn" (terça e quinta, 8h05, também ligada à mesma conversa) publica o item do dia de `tools/social/linkedin-fila.json`. O teste do Zapier acaba em 07/01/2027 e vira o plano grátis (100 tarefas por mês, suficiente). Só imagem única: vídeo e carrossel em PDF continuam à mão.
- **Limite do Metricool (23/12):** o plano é o grátis e só publica **20 por mês** (feed + stories). O Metricool fica só para o Instagram: feed em primeiro lugar e 2 ou 3 stories por mês (quiz e meme); 34 stories excedentes viraram rascunho, sem apagar. Story de aviso do post acabou. Regras no `tools/social/GUIA.md`.
- **Facebook (23/12):** página criada (id 61597813298165), WhatsApp do CRM ligado e Vlamir convidado como administrador. Repete o feed do Instagram às 12h05 (seg, qua, sex, sáb) pela fila `tools/social/facebook-fila.json` e pela tarefa "Aguiar · publicar no Facebook", via Zapier. Regras no `tools/social/GUIA.md`.
- **Agenda visual:** artifact "Agenda das redes Aguiar" https://claude.ai/artifact/6E3Tq1r8R4kH2WJJZiZNz1 (retrato de 23/12, não se atualiza sozinho).
