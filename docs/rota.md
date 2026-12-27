# Rota: funções e histórico por versão

Veio do CLAUDE.md em 25/12/2026, sem cortes. Leia antes de mexer neste assunto e anote aqui o que mudar.

## Rota (`rota/app.js`, `rota/index.html`)

- **Código:** JS puro, envolto num bloco `{ ... }`, com supabase-js vindo de CDN e `config.js` com a URL e a chave anon.
- **Login:** e-mail, conferido contra a tabela `usuarios`.
- **Versões:** a cada mudança, subir o número em três lugares: o cache `aguiar-vN` em `rota/sw.js`, `?v=N` nos assets de `rota/index.html` e o rótulo "versão N" em `rota/app.js`. Está na **versão 47**. O service worker busca primeiro na rede.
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

## Rota por bairro (versão 32 da Rota, 21/12)
- Pedido do Denison: a ordem pulava de bairro (América → Siqueira → América de novo…), porque o app só olhava a distância e a maioria dos clientes tem local aproximado ou ponto errado. Agora `porBairro()` (em `rota/app.js`, usado no lugar de `otimizar()` em `rotaDoDia`) agrupa as paradas por bairro (`bairroKey`: sem acento, "ss" = "ç", mais a cidade), ordena os bairros pela **mediana** dos pontos de cada um (um ponto errado não arrasta o bairro), começa pelo bairro mais perto de casa e faz **todos os clientes de um bairro antes de passar ao próximo**. Dentro do bairro, a última parada fica do lado do bairro seguinte (`otimizar(pts,start,volta,fim)`). Ordem manual (setas) continua valendo.
- Segunda (r1) ficou: América → Novo Paraíso → Olaria → Castelo Branco → Suíça → Siqueira Campos.
- Conferido em 21/12 com os clientes reais: Ter Centro (São José → Getúlio Vargas → 18 do Forte → Palestina → Cidade Nova → Industrial → Santo Antônio → Centro → Cirurgia), Qua (Bugio → Albano → Socorro → Veneza → Santos Dumont), Qui (Luzia → Médici → Ponto Novo → Sol Nascente → 17 de Março → Jabotiana), Sex (Augusto Franco → São Conrado → Orlando Dantas → Santa Maria → Aruana → Aeroporto → Farolândia → Inácio Barbosa).

## Dados para emitir a nota (Rota 33 e CRM v29, 25/12)
- Pedido do Denison: emitir de graça e com menos vai e vem. **Rota, aba Notas:** quadro "Dados da Aguiar para copiar" (`#nfEmp`), repetido dentro de cada venda ("Quem emite: Aguiar"). **CRM, Pedidos:** botão "Dados para a nota" no pedido e "Dados da Aguiar para copiar" no quadro Notas fiscais (`dlgNfDados`; `dlgNota` é outra coisa, a nota de entrada). O botão vira "Copiado ✓" para saber onde parou.
- Dados em `config` id `empresa` (gravar mesclando): `cnpj, ie, razao_social, cep, end, num, bairro, cidade, uf, tel, email, nat, cfop, conferido`. "Completar ou corrigir" edita nos dois apps. O app avisa enquanto faltar inscrição estadual, nome completo ou CEP. Nunca guardar senha ali.
- Com `geral.nfUrl` vazio, o botão abre direto a NFA-e da Sefaz-SE: https://www.sefaz.se.gov.br/SitePages/servico_frame.aspx (antes abria a página inicial).
- **Caminhos gratuitos pesquisados em 25/12:** (1) NFA-e da Sefaz-SE: a página cita o MEI não credenciado à NF-e, sem falar em certificado; dúvidas (79) 3216-7321 e dfe@fazenda.se.gov.br. (2) App **Nota Fiscal Fácil (NFF)**: grátis, login gov.br, sem certificado; em Sergipe foi anunciado para produtor rural e transportador, **MEI não confirmado**: perguntar à Sefaz. (3) Emissor do Sebrae: grátis, mas exige certificado digital, que é pago.
- **2027:** sites de contabilidade dizem que as Resoluções CGSN 190 e 195/2026 mantêm a nota obrigatória na venda para CNPJ e indicam a NFF como meio preferencial do MEI. Não conferido no texto oficial.
- Em 25/12 (à noite): 12 de 243 clientes com CNPJ e nenhum dos 25 produtos com NCM. É o que mais trava a emissão.

## Nota guardada na plataforma (Rota 34 e CRM v30, 25/12)
- Reclamação do Denison: nota "emitida" pedia o PDF de novo e nota "enviada" não mostrava o arquivo. Causa: dava para marcar como emitida sem PDF; escolher o arquivo não guardava nada até tocar em outro botão; não existia botão para ver.
- **Regra agora: só vira "emitida" quando o PDF está guardado.** Escolher o arquivo já sobe para o bucket `notas` (`<id do pedido>/nota-<momento>.pdf`), grava `nf_arquivo` e passa para "Falta enviar". O botão "Marcar como emitida" saiu. Se o envio falhar, avisa e o status não muda.
- Lista: "Ver a nota" e "Enviar ao cliente" direto no cartão (`verNota`, `enviarNota`); Enviadas têm "Ver a nota" e "Enviar de novo". O PDF é baixado antes (`nfBlob`) porque o compartilhar do celular exige o arquivo pronto no toque. A lista mostra 400 dias (eram 45).
- "Já enviei por fora" marca como enviada; "Ainda não emiti" volta para "Para emitir" (tira o vínculo, o arquivo fica no bucket).
- CRM: quadro "Nota fiscal" no pedido (`nfBoxPed`: ver, guardar, trocar), "Ver nota" na tabela e filtro "Notas guardadas". Ele e o "Nota pendente" ignoram o mês. PDF só no CRM do site (o do claude.ai não tem acesso ao arquivo).
- Em 25/12 ficaram 4 notas antigas "emitidas" sem PDF (pedidos 388, 688, 795 e 766): o arquivo nunca chegou ao banco, precisa ser guardado de novo.

## Enviadas organizadas por mês e dia (Rota 35, 25/12)
- Pedido do Denison: a aba Enviadas não pode virar um monte de cartões. Agora é um arquivo (`nfArquivo()`): um grupo por mês (nº de notas e soma), o mais novo aberto e os outros fechados; dentro, separado por **data de emissão** (`nf_em`), uma linha por nota com "Ver". Tocar no nome abre os detalhes (Enviar de novo, Trocar o PDF). Busca por cliente ou número (`#nfBusca`, ignora acento) abre todos os meses.
- Campo **"Emitida em"** (`#nfEm`) no quadro do PDF: vem com hoje e dá para corrigir, porque o PDF pode ser guardado dias depois. Não aceita data futura.
- "Para emitir" e "Falta enviar" continuam em cartões, porque são tarefas.

## Roteiro por zona, de 15 em 15 dias (Rota 36 e CRM v31, 25/12)
- Pedido do Denison: uma semana na **Zona Sul**, a outra na **Zona Norte e Centro**, a partir de **segunda, 28/12/2026** (era 04/01; antecipado em 25/12 a pedido do Denison). Antes disso vale o roteiro antigo (`geral.regioes`). A semana de 28/12 é Zona Norte e Centro, para 04/01 continuar Zona Sul, como está nos posts, que ficaram como estavam. Cópia do anterior: `config` id `backup-roteiro-inicio-0401`.
- Fica em `config geral.roteiro` = `{inicio, semanas: 4, regioes}` (cópia em `docs/roteiro.json`). Cada região tem `dia`, `zona` e `semanas` do ciclo: 1 e 3 = Zona Norte e Centro, 2 e 4 = Zona Sul (semana 1 = 28/12). `alt` são cidades que só entram em parte das semanas. Mudar o roteiro = mudar esse JSON (mesclando); não precisa mexer no código. **Não mudar `inicio`**: a semana do ciclo é contada a partir dele.
- Zona Sul: Seg Luzia/Médici/Inácio Barbosa/Jardins; **Ter BR Sul** (Sobrado, São Cristóvão, Itaporanga e, alternando, **Lagarto** na semana 2 (05/01) e **Estância**/Santa Luzia/Cristinápolis na 4 (19/01), ou seja, de 30 em 30 dias); Qua Farolândia/Santa Maria/17 de Março/Aeroporto/Aruana; Qui Orlando Dantas/São Conrado/Augusto Franco; Sex Ponto Novo/Castelo Branco/Suíça/Jabotiana/Sol Nascente.
- Zona Norte e Centro: Seg América/Novo Paraíso; Ter Siqueira/Getúlio Vargas/Cirurgia; Qua Bugio/Olaria/Veneza/Albano Franco/Socorro; Qui Santos Dumont/Palestina/Cidade Nova; Sex Centro/São José/Santo Antônio/Industrial/18 do Forte.
- Itabaiana, Laranjeiras e o Interior Norte ficam em "Interior sem dia fixo" (só por "Trocar região" ou "Incluir um cliente").
- Rota: quadro "Semana da Zona…" (`boxSemana()`) com as próximas 4 semanas. `regioes()` depende da data escolhida (`regioesEm(iso)`); `noDia(c,d,iso)` e `regDoDia(d)` usam a semana do ciclo.
- **Castelo Branco fica no Ponto Novo** (Denison, confirmado pelo CEP e pela Prefeitura), não perto do América. Os centros de vários bairros em `rota/geo.js` estavam errados e foram corrigidos com o IBGE 2022 e o Google Maps (Santos Dumont, Veneza, 17 de Março, Augusto Franco, Socorro…); `G.s` guarda bairros de Socorro e São Cristóvão. 107 clientes de local aproximado foram reposicionados no banco. Cópia do que era antes: `config` id `backup-roteiro-2026-12-25`.
- Sobrado é de Socorro, mas o cliente está cadastrado com cidade Aracaju: é assim que ele cai na terça da BR. Se trocar a cidade para Socorro, ele vai para a quarta.
- **Loja e robô do WhatsApp:** `loja_entrega` e `loja_proxima_entrega` calculavam a entrega como rota semanal. A versão nova está em `supabase/migrations/20261225_roteiro_zonas.sql` (testada com rollback em 25/12), **aplicada em 25/12 com o OK do Denison**, junto com a função `whatsapp` v10. O site já aceita as duas respostas. Junto, publicar a função `whatsapp` (código já ajustado).

## Trocar a ordem das paradas na lista (Rota 37, 25/12)
- Pedido do Denison: o Vlamir muda a ordem direto na lista, sem entrar em "Personalizar". Botão **⇅** (`.grip`, `data-mv`) embaixo do número de cada parada que falta: segurar e arrastar, ou tocar e escolher o lugar (`dOrd`: próxima, por último ou antes/depois de alguém).
- Grava em `rotas[data].ordem` (o mesmo de sempre), então vale **só para aquela data**; o Google Maps e a "próxima" seguem a ordem nova. "Voltar para a ordem do app" desfaz sem mexer em quem foi incluído ou tirado.
- Durante o arraste, `render()` não redesenha (`arr`/`arrRender`) e quem muda de lugar no HTML são as outras paradas: mover a arrastada faz o celular soltar o toque.

## Dias livres: feriado, sábado e domingo (Rota 39 e CRM v33, 25/12)
- Pedido do Denison: feriado, sábado e domingo sem nenhum cliente na rota, "deixar livre". `livre(iso)` em `rota/app.js`; vale de 26/12/2026 em diante, para não mexer no histórico.
- Feriados em `config geral.feriados` = `{'AAAA-MM-DD': 'nome'}` (cópia em `docs/feriados.json`): nacionais, 08/07 (Sergipe) e os de Aracaju (17/03, Corpus Christi, 24/06, 08/12). **Vai até 12/2028: completar depois.** Carnaval não é feriado por lei e ficou de fora.
- O Vlamir muda sozinho: "Folga neste dia" grava o dia na lista; "Vou trabalhar neste dia" grava `false`.
- Os clientes do dia livre **não são remanejados**: ficam para a próxima passagem do ciclo, e o quadro do dia mostra a data. Incluir alguém à mão ou "Trocar região" continua funcionando em dia livre.
- Também pulam dia livre: remarcar entrega, dias da prospecção, previsão de gasolina do mês e dias úteis da meta no CRM.
- **Loja e robô:** `supabase/migrations/20261226_dias_livres.sql` (`rota_livre()`), **aplicada em 25/12 com o OK do Denison**. "Folga neste dia" no app também muda a data no site e no robô.

## Versão 38 (25/12): só varejo
- `precoPara()` devolve sempre o preço de varejo, em qualquer quantidade, mesmo com produtos antigos guardados no celular.

## Notas antigas guardadas (Rota 40 e CRM v34, 25/12)
- O Denison mandou 12 PDFs (9 notas diferentes). Guardadas nas vendas: 766, 795, 829 (Ramon) e 840 (Freire), com número e data; a do pedido 490 já estava lá.
- Quatro notas são de antes de as vendas serem registradas (13/05, 27/11, 03/12 e 10/12). Ficam no bucket `notas`, pasta `antigas/`, e em `config` id `notas_antigas`: `{<nº da nota>:{cliente_id,data,total,arq}}` (gravar mesclando). **Não são pedido**, para não mexer em faturamento, estoque nem última venda. Na Rota aparecem em Enviadas, no mês da emissão, com "nota antiga"; no CRM, em Pedidos, filtro "Notas guardadas", quadro "Notas antigas".
- O PDF guardado no pedido 490 (GN Carnes) foi emitido para a **LL Comércio Atacadista**. O Denison confirmou que são o mesmo cliente: a GN Carnes (vm209) recebeu CNPJ, IE e telefone da LL, e a observação dela diz o nome e o endereço que vão na nota. Os dois cadastros continuam (endereços diferentes).
- Os PDFs subiram por uma Edge Function temporária, `notas-importa-tmp`, já desligada (responde 410). Pode ser apagada no painel do Supabase.

## Restaurantes, bares e Rota da noite (Rota 41, 25/12)
- Pedido do Denison: prospectar restaurantes e bares nas regiões do roteiro e no "meio de BR", e uma rota à parte, à noite, para a Orla de Atalaia, sem dia fixo ("quando ele quiser").
- **Dados:** 172 lugares em `prospects` (ids `r001`…`r174`, `fonte` "pesquisa de restaurantes e bares, dez/2026"), 26 deles da Orla com `noite:true`. Campos novos: `horas` (7 textos, domingo a sábado; `''` = fechado; sem o campo = horário não sabido), `nota` ('ótima', 'muito boa', 'boa') e tipos Restaurante, Bar e Lanchonete. Horários e telefones são de pesquisa pública: confirmar na visita.
- **Dia de prospecção:** filtro Todos / Mercadinhos / Restaurantes e bares. Sugere até 15, sem quem abre depois das 16h ou fecha no dia. Na terça da BR sugere só as cidades daquela passagem (Lagarto ou Estância).
- **Rota da noite:** botão na aba Rota (`abrirNoite()`, mesmo diálogo `#dProsp` com `psReg='noite'`). Vale em qualquer um dos próximos 7 dias, inclusive fim de semana e feriado. Fica em `rotas[data].noite` = `{prosp, extra, fora, ordem}`, **separada da rota do dia**, que não muda. A variável `modoNoite` diz qual das duas está na tela (abas "Rota do dia / Rota da noite").
- Depois das 16h, se houver rota da noite hoje, o app abre nela. O fechamento das 18h só marca "não visitado" nos clientes do dia (`dia.plano`), nunca nos da noite.
- **Cliente que só atende à noite:** `noite:true` na ficha ("Só atende à noite"). Não entra nas rotas do dia (`regiaoDe` devolve null) e aparece na lista da Rota da noite. Quem vira cliente pela rota da noite já nasce assim.

## Lançar saída de dinheiro (Rota 42, 25/12)
- No Resumo, "Despesas da empresa" e "Retirada para a casa" viraram um quadro só (`#saiBox`): para quê (empresa ou pessoal), valor, descrição, tipo, **já paguei / ainda vou pagar**, data, forma, conta e repetir por meses.
- Embaixo, **Contas a pagar** (`#aPagar`, todas em aberto, inclusive as lançadas no CRM) e as saídas do dia, com Paguei, Editar e Apagar. Editar usa o mesmo formulário (`editaSai`).
- Saída de pedido ao fornecedor ou nota não pode ser apagada por aqui, nem mudar de grupo (`saiTec`). O abastecimento continua no quadro do km.

## Metas, hotéis e dezembro guardado (Rota 44, 25/12)
- **Metas:** quadro `#metaBox` na aba Rota (fechado, mostra a meta de hoje) e `#metaRes` no Resumo, com Hoje, Esta semana (desde segunda) e Este mês. Lê `config.metas` e soma `crm_pedidos` confirmados e entregues, então inclui o site; a venda marcada agora entra na hora.
- **Hotéis e pousadas:** 109 em `prospects` (ids `h001` a `h109`, `fonte` "pesquisa de hotéis e pousadas, dez/2026"), tipos Hotel e Pousada, com filtro próprio no Dia de prospecção (`grupoP`). Os de rede têm `obs` "pergunte pelo setor de compras". Atendem de dia, por isso não têm `noite`.
- **Início do zero:** de 01/01/2027 em diante os botões de dias do Resumo não mostram dezembro. Ele fica em "Dezembro guardado", no Resumo, e cada dia abre o resumo completo.

## Folga em vermelho e meta que acumula (Rota 45 e CRM v41, 26/12)
- Pedido do Denison: folga vale **só para aquela data** (na semana seguinte a rota volta ao normal) e fica registrada, bem visível. Feriado entra sozinho.
- Dia da semana e quadro `#livTop` em vermelho, com FOLGA ou FERIADO, no topo da aba Rota. "Tirar a folga" desfaz. Dá para marcar folga em dia que já passou ("Foi folga neste dia"), abrindo o dia em "Faltou preencher algum dia?". Dia com visita marcada não vira folga.
- **Meta:** folga ou feriado de segunda a sexta não tem meta; ela passa para o próximo dia de trabalho e acumula (1 dia parado = dobro, 2 dias = triplo). Sábado e domingo não contam. Meta que ficou sem bater em dia **trabalhado** não acumula: ele só pediu folga e feriado.
- Semana: soma o que veio de folga da semana anterior e tira o que passou para a próxima. A meta do mês não muda.
- Funções `semTrab`, `acumMeta`, `metaDia`, `proxTrab`, iguais em `rota/app.js` e `crm/app.js`: mudou em um, mudar no outro. Vale também para 25/12/2026.

## Receber conta antiga não baixa mais a conta em aberto (Rota 45, 26/12)
- Erro: as contas em aberto vinham **todas marcadas**, e ao digitar o valor de uma conta antiga o app baixava também as marcadas. Um cliente que só pagou a antiga ficou como se tivesse pago a venda nova. Corrigido no banco (conta reaberta e `dia.receb` acertado).
- Agora nenhuma conta vem marcada, a conta antiga (`recAntigo`) grava **só** o valor digitado e, antes de gravar, uma confirmação diz quanto entra e quanto continua em aberto.

## Copiar os dados da nota (Rota 46 e CRM v42, 26/12)
- Reclamação: ao copiar os itens da nota, ia a palavra "Copiar" em vez do conteúdo. O toque no botão gravava o valor certo, mas segurar o dedo selecionava também o texto do botão.
- Agora "Copiar" é desenhado pelo CSS (`.cpb::before`), então não existe como texto para copiar; a **linha inteira** copia com um toque; segurar o dedo no valor seleciona só ele (`.cpv`). `copiaTexto()` tem um segundo jeito de copiar se o navegador recusar o primeiro. Não voltar a escrever "Copiar" dentro do botão.

## Próximos dias de rota (Rota 47, 26/12)
- Pedido do Denison: ver já a semana do Vlamir. O roteiro de 28/12 estava gravado, mas no sábado o app abria no próprio sábado e dizia "até lá, vale o roteiro de sempre".
- Sábado e domingo o app abre na segunda-feira (`diaAbre()`), a não ser que o sábado já tenha visita marcada ou rota montada. O quadro da semana mostra "Semana que vem" com os 5 dias abertos.
- De segunda a sexta fica fechado em "Ver os próximos dias de rota", para não empurrar as paradas de hoje.
- `proxRotas()` usa a mesma conta da tela do dia (`rotaDoDia` e `kmPlano`) e respeita rota montada à mão, troca de região, folga e feriado. Tocar no dia (`data-ir`) abre a rota dele. Não grava nada.

## Venda sem sinal não se perde mais (Rota 48, 27/12)
- Erro: sem internet, a venda ficava só na tela e sumia ao reabrir; o aviso de falha era coberto por "Registrado". Se só a leitura do dia falhasse ao abrir, o próximo registro apagava as vendas do dia no banco (o gatilho apaga os pedidos que somem de `res`).
- **Fila de envio:** `guarda(tabela,id,doc)` grava primeiro no celular (`localStorage`, `aguiar-fila:<tabela>|<id>` e `aguiar-fila-nf`) e `envia()` manda primeiro o cliente, depois oportunidades, visitas e rotas montadas, e por fim a situação da nota. Tenta de novo a cada 20 s, quando o sinal volta e ao abrir o app. Faixa amarela `#filaBar` "Falta enviar N visita(s)".
- **Nunca gravar o dia inteiro direto em `dias`:** use `store.saveDia()` ou `guarda()`. Antes de gravar, `juntar(base, celular, banco)` manda só o que mudou neste celular. Dois celulares no mesmo dia somam; "não visitado" automático não apaga visita marcada; km soma só a diferença.
- Se qualquer leitura falhar ou não houver sessão (`exigeSessao()`: sem sessão o banco responde vazio, sem erro), fica a cópia do celular, nunca um dia vazio.
- O app abre sem internet: a biblioteca do banco (supabase-js 2.45.4) fica em `rota/supabase.js`, no cache do `sw.js`. Com sinal fraco, depois de 5 s abre com a cópia guardada.
- **Ainda precisam de internet:** receber conta em aberto, saídas, depósitos, abastecimento, folga, pedido ao fornecedor e PDF da nota. Eles avisam que não gravou.

## Mudar cliente de dia, adiantar rota e WhatsApp da Aguiar (Rota 49, 27/12)
- Pedido do Denison: dava para trazer um cliente para hoje, mas não para mandar o de hoje para terça, quarta ou quinta, nem para adiantar a rota inteira de outro dia.
- **Outro dia** (`data-passa`, na parada, e `data-passa-cli`, na aba Clientes): escolhe um dos próximos 9 dias de trabalho ou outra data (`#dPassa`). **Vale só daquela vez**; o dia normal do cliente continua vindo do bairro.
- **Adiantar a rota de outro dia** (`data-adi-abrir`, embaixo de "Incluir um cliente"): escolhe o dia, já vem todo mundo marcado, desmarca quem fica (`#dAdi`). Eles entram depois das paradas que já estavam.
- As duas usam `passar(ids, de, para, fim)`: tira de um dia (`fora`) e põe no outro (`extra`, ou `prosp` para prospecção). `veio = {id: data de origem}` serve para a etiqueta "era de…" e para trazer de volta. Tem **Desfazer** na hora e **Trazer de volta** depois, no dia de onde saíram.
- Trocar a região do dia ou "Voltar à original" usa `limpaDia()`: quem foi passado de um dia para outro não some. Não voltar a zerar `extra` e `fora` direto.
- Pedido do site já pago de cliente **cadastrado** muda de dia junto (`entrega_prevista`). Pedido sem cliente ligado continua no dia dele: usar Remarcar. Funciona sem internet, menos essa parte do pedido, que avisa.
- Não aparece na rota da noite nem ao preencher dia que já passou.
- **WhatsApp do cliente** (`urlZap`, `zapA`, `abreZap`): paradas, entregas, remarcar, novos negócios, pedido e nota abrem a conversa no Atendimento do CRM, pelo número da Aguiar. **Não voltar a usar `wa.me` para cliente.** Continuam no aparelho, por não serem atendimento: fornecedor, lista de estoque e resumo do dia.
