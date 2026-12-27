# CRM: funções e histórico

Veio do CLAUDE.md em 25/12/2026, sem cortes. Leia antes de mexer neste assunto e anote aqui o que mudar.

## CRM (`crm/`)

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

## Ícone próprio do CRM (20/12, cache `aguiar-crm-v14`)
- O CRM instalado tinha o mesmo ícone da Rota e confundia. Primeiro virou um gráfico azul-claro, mas o Denison quis manter a marca. Ficou assim: **mesmo fundo azul-marinho e a águia dourada da logo** (`loja/aguia.png`), com um **selo dourado "CRM"** (com barrinhas de gráfico) embaixo. A Rota continua só com a águia. Fonte em `crm/icon.svg`, exportado em `crm/icon-512.png`, `icon-192.png`, `icon-180.png` (iPhone) e `icon-64.png` (favicon); manifest do CRM aponta só para esses (`any maskable`, conteúdo na área segura). Tela de entrada e cabeçalho usam o mesmo ícone.
- **Rota (versão 31):** mesmo padrão, com selo dourado **"ROTA"** e alfinete de mapa (`rota/icon.svg` → `rota/icon-512/192/180/64.png`). O manifest da Rota aponta para esses arquivos e o nome embaixo do ícone virou **"Aguiar Rota"** (`short_name`, título do iPhone e cabeçalho do app). Os `icon-*.png` da raiz continuam para a raiz e a loja.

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

## Cache v32 (25/12): só varejo
- Saíram os campos de atacado do cadastro, da lista de produtos e do texto do catálogo.

## Saídas: empresa e pessoal (25/12, cache v35)
- Decisão do Denison: as despesas são lançadas **à mão**, conforme surgem, em dois grupos: **Despesas da empresa** e **Contas pessoais (pró-labore)**. **Não há mais conta fixa**: saiu o quadro, `dlgFixas` e `gerarFixas` (nunca tiveram valor lançado). Isto substitui os trechos "Contas fixas da empresa" e "não têm vencimento" mais acima.
- Quadros `#bxEmp` e `#bxPes` (`boxSaidas(P,pes)`) logo abaixo do filtro de período: já pago, ainda vai pagar (vencidas aparecem sempre), Paguei e Editar. O limite mensal do pró-labore continua e avisa quanto sobra depois do que falta pagar.
- `dlgSaida(f,pes)` lança e edita toda saída: destino, descrição, tipo, paga ou a pagar, data, forma, conta, fornecedor, repetir por meses. `dlgFin` ficou só para contas a receber.
- Sem tabela nova: `crm_financeiro` tipo pagar; pessoal = categoria `Pró-labore`; a pagar = `pago_em` vazio. Só o que foi pago conta como retirado (limite e relatório).
- Saída de pedido ao fornecedor ou nota (`obs` começa com `estoque-pedido:` ou `compra:`): destino, tipo e obs travados (`saiTec`), porque o sistema lê a obs.
- Lançamentos > Contas a pagar tem o filtro Empresa e pessoal / Só da empresa / Só pessoais, e a Previsão separa os dois.

## Limites do mês da empresa (25/12, cache v36, Rota 43)
- Definidos pelo Denison: **almoço R$ 300** (categoria `Alimentação`), **gasolina R$ 800** (`Combustível`), **manutenção do carro R$ 500**. O pró-labore (despesas de casa) baixou de R$ 4.000 para **R$ 3.000**.
- Ficam em `config.financeiro.limites` (`{categoria: valor}`) e `config.financeiro.prolabore`. Muda-se no CRM em "Alterar limites" (`dlgLimites`) e "Alterar limite".
- É estimativa: avisa quando passa, não bloqueia. Só o que foi pago no mês conta; o CRM mostra à parte o que falta pagar. A Rota mostra as barras no quadro "Lançar saída de dinheiro" (`#limEmp` e `#retInfo`, função `retiradas()`), no mês do dia escolhido. O abastecimento do quadro do km conta na gasolina.

## Metas novas e início do zero em janeiro (CRM v37 e Rota 44, 25/12)
- **Metas do Denison:** dia, semana, mês, lucro bruto e valor para investir ficam em `config.metas` (valores só no banco, porque este repositório é público). Dezembro ficou com a meta antiga, em `meses`. Tudo se muda em "Alterar meta".
- **Quadro "Lucro: onde queremos chegar"** (`boxLucroMeta`): meta cheia ao lado do mês até agora. Despesas previstas em `config.metas.despesas`; pró-labore lido de `config.financeiro`.
- **Janeiro do zero:** `config.metas.inicio` = `2027-01-01`. A partir desse dia `corte()` tira dezembro da Visão geral, do gráfico, das comparações, do histórico da meta e das listas de mês de Pedidos e Financeiro. **Nada é apagado.** Antes desse dia nada muda na tela, só um aviso.
- **Aba Dezembro** (`vDez`): vendas, lucro, produtos, clientes, pedidos e dinheiro do mês anterior ao `inicio`. "Escolher datas" e "Baixar relatório" também aceitam dezembro.
- **Continuam de propósito:** contas em aberto, saldo das contas, estoque, última compra de cada cliente e número dos pedidos.
- **Limite do MEI:** R$ 81 mil em 2026, R$ 110 mil em 2027, R$ 140 mil a partir de 2028 (LC 238/2026). A meta passa do limite: falar com o contador em janeiro.

## Pesquisa de mercado (CRM v39, 25/12/2026)
- Aba em **Distribuidores → Pesquisa de mercado** (`fDist='pesquisa'`, funções `lerPesq` e `pesqHtml`). Só leitura.
- Dados em `crm/pesquisa.json`. O Heitor grava na branch `claude/heitor-pesquisa`; a tela lê a branch pelo raw.githubusercontent e a cópia do site, e mostra a de `atualizado` mais novo. Assim ele não mexe na `main`. **Se o repositório virar privado, a leitura da branch para** e será preciso outro caminho.
- No artifact do claude.ai a leitura pode ser bloqueada: use o CRM do site.

## Meta que acumula com folga e feriado (CRM v41, 26/12)
- O cartão da meta mostra a meta de hoje já somada com os dias parados e lista as folgas e os feriados do mês. Regra completa em `docs/rota.md`, "Folga em vermelho e meta que acumula".

## Cópia de segurança (CRM v52, 27/12)
- Quadro `#copBox` no fim da Visão geral (`boxCopia`, `baixaCopia`): data da última cópia, aviso se passar de 36 horas, botão para baixar o arquivo e lembrete depois de 7 dias (`localStorage aguiar-copia-baixada`, por aparelho). Não aparece no CRM do claude.ai. Ver `docs/banco.md`.

## Botões de WhatsApp abrem o Atendimento (CRM v53, 27/12)
- Ficha, Reativar, Cobranças e Novos cadastros usam `zapBt()` ou `waFalar()`, pelo número da Aguiar. Detalhe em `docs/whatsapp-historico.md`.
