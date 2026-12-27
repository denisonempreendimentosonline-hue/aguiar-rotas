# Banco de dados (Supabase)

Projeto **aguiar-rotas**, id `rnkbibcxpojvisygxqnp`, região sa-east-1.
Rota, CRM e Loja usam este mesmo banco. Retrato de 11/12/2026: para o estado atual, consulte o banco.

Para ver a definição atual de qualquer função:

```sql
select pg_get_functiondef('public.loja_criar_pedido'::regproc);
```

Para listar todas as funções do projeto, sem as de extensões:

```sql
select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
left join pg_depend d on d.objid=p.oid and d.deptype='e'
where n.nspname='public' and d.objid is null order by 1;
```

## Acesso e segurança

- Todas as tabelas têm RLS. A política é `for all to authenticated using (autorizado())`.
- `autorizado()` verifica se o e-mail do JWT está na tabela `usuarios`.
  - Usuário do Vlamir: aguiar.representacoes73@gmail.com.
- A Loja é pública e usa a chave **anon** (em `config.js`). Ela só tem acesso a:
  - **views:** `loja_produtos` e `loja_info`, que são views do dono (definer);
  - **funções:** `loja_criar_pedido`, `loja_status`, `loja_entrega`, `loja_mais_vendidos` e `loja_resumo`.
- `loja_confirmar_pagamento` e `loja_proxima_entrega` **não** têm grant para anon.
  - `loja_confirmar_pagamento` é para o webhook do gateway, que ainda não existe.
- `crm_sql(q text) returns jsonb` (15/12): acesso do CRM fora do claude.ai. Security definer, só para `authenticated` e só se `autorizado()`. Roda o SQL como `with _r as (q) select jsonb_agg(_r)`; se o comando não cabe num CTE (DML sem returning, vários comandos), executa direto e devolve `[]`. Timeout de 30 s.
- Storage: o bucket `notas` é privado, com política para autorizados. Guarda os PDFs das notas fiscais. A pasta `mensagens-prontas/` guarda os PDFs, áudios e fotos das mensagens prontas do WhatsApp.

## Tabelas

**Documentos JSON, usados pelo app Rota:**
- `clientes` (`id`, `data` jsonb, `updated_at`). O `data` guarda: `nome`, `end`, `bairro`, `cidade`, `cep`, `tel`, `cnpj`, `ie`, `email`, `dias` (array de getDay, 0=domingo), `lat`, `lng`, `status`, `ultVenda`, `ultValor`, `prazo`, `semNota`.
- `prospects` (`id`, `data`).
- `dias` (`id` = 'AAAA-MM-DD', `data`). É o dia de rota. `data.res[clienteId]` guarda o resultado da visita: `{h, r: venda|sem_venda|..., v, f: forma, pz: prazo boleto, it: [{p, n, q, pu}], obs}`. Também guarda `gpsKm`, `kmEstim`, `inicio`, `fim`, `autoIni` e `autoFim`.
- `config` (`id`, `data`):
  - `geral`: parâmetros do Rota (`lat`, `lng` de casa, `consumo`, `preco`, `inativoDias`…);
  - `empresa`: CNPJ 43.684.591/0001-76, razão social "43.684.591 VLAMIR M. A.", nome comercial Aguiar Representações, MEI, aberta em 2021-09-28;
  - `site`: `whatsapp` (79) 99958-7516, `horario` "Segunda a sexta, das 8h às 18h", `pedido_minimo` 100, `dias_atendimento` [1..5], `url`;
  - `metas`: `{padrao, meses: {'AAAA-MM': valor}, semana, dia, lucro_bruto, despesas, investir, inicio}`. `inicio` = dia em que o sistema começa a contar do zero (01/01/2027), ver `docs/crm.md`;
  - `financeiro`: `{margem_media}` em %. Criada pelo CRM quando for definida.
- `usuarios` (`email`).

**Tabelas relacionais do CRM:**
- `crm_pedidos`:
  - campos gerais: `numero`, `cliente_id`, `distribuidor_id`, `data`, `total`, `desconto`, `comissao_pct`, `forma_pagamento`, `obs`, `criado_em`;
  - `status`: orcamento, confirmado, entregue ou cancelado;
  - `origem`: rota, crm ou site;
  - `visita_id`, único quando o pedido vem do Rota;
  - nota fiscal: `nf_status` (pendente, emitida, enviada ou dispensada), `nf_numero`, `nf_em`, `nf_arquivo`, `nf_enviada_em`;
  - Loja: `contato` (jsonb com nome, doc, tel, bairro, end), `codigo` (hex aleatório), `pag_status` (aguardando ou pago), `pag_metodo`, `pag_ref`, `pago_em`;
  - entrega: `entrega_prevista`, `entrega_original`, `entregue_em`.
- `crm_pedido_itens`: `pedido_id`, `produto_id`, `descricao`, `qtd`, `preco`, `subtotal` e `baixado`.
  - `subtotal` é uma coluna gerada: não inserir nela.
  - `baixado` indica que o item já foi descontado do estoque.
- `crm_produtos`:
  - básicos: `nome`, `codigo`, `categoria`, `unidade`, `preco`, `custo`, `estoque` (null quer dizer que o estoque não é controlado);
  - atacado: `preco_atacado`, `atacado_min`;
  - nota fiscal: `ncm`;
  - embalagem: `peso` (texto), `un_por_emb`;
  - Loja: `foto_url`, `foto_origem`, `no_site`;
  - outros: `ativo`, `distribuidor_id`.
- `crm_financeiro`: `tipo` (receber ou pagar), `descricao`, `categoria`, `cliente_id`, `pedido_id`, `valor`, `vencimento`, `pago_em`, `valor_pago`, `forma`, `conta_id`, `promessa_em` e `obs`.
  - Marcadores em `obs`: 'auto-rota', 'site-aguardando' e 'site-pago'.
- `crm_contas`: Dinheiro em mãos, Caixa, SumUp, Mercado Pago e Banco Inter (PJ). Campos `tipo`, `formas[]`, `saldo_inicial`, `saldo_inicial_em`, `integracao` ('inter', 'gateway'…), `ordem` e `ativo`.
- `crm_transferencias` (`de_conta`, `para_conta`, `valor`, `data`): por exemplo, o botão "Depositei na Caixa" do Rota.
- `crm_visitas`: espelho das visitas do Rota, preenchido pelo trigger.
- `crm_distribuidores`: fornecedores. A `situacao` pode ser parceiro, oportunidade, contato ou negociando.
- `crm_tarefas` e `crm_interacoes`.

## Triggers

- **`crm_dias_sync` (dias):** chama `crm_sync_dia(id, data)`. É a ponte Rota → CRM.
  - Cria e atualiza `crm_visitas` e os pedidos de origem rota, com os itens de `res.it`.
  - Cria o financeiro pela forma de pagamento. Fiado e boleto vencem em `pz`, no prazo do cliente ou em 7 dias. As outras formas entram como pagas na conta cuja lista `formas` inclui aquela forma.
  - Só apaga pedidos cuja nota está pendente ou dispensada.
- **`crm_itens_total` e `crm_pedido_desconto`:** recalculam `total` como soma dos itens menos o desconto.
- **`crm_pedido_rota`:** atualiza `ultVenda` e `ultValor` do cliente quando o pedido não vem da rota.
- **`trg_crm_estoque_itens`** (BEFORE, nos itens) e **`trg_crm_estoque_status`** (nos pedidos):
  - baixam o estoque quando o pedido fica confirmado ou entregue, e devolvem quando sai desses status;
  - só mexem em produtos com `estoque` diferente de null.
- **`crm_pedido_entrega`** (BEFORE): preenche `entrega_original` na primeira remarcação e `entregue_em` quando o status vira 'entregue'.

## Funções da Loja

- **`loja_criar_pedido(p jsonb)`:**
  - recebe `{nome, tel, doc, bairro, end, metodo: pix|credito|debito, itens: [{id, q}]}`;
  - valida tudo no servidor: preços, atacado, pedido mínimo e limite de 6 pedidos por hora por telefone;
  - vincula ao cliente pelo CNPJ ou pelo telefone;
  - cria o pedido como orcamento/site/aguardando, com `entrega_prevista` vinda de `loja_proxima_entrega`, e o financeiro 'site-aguardando'.
- **`loja_status(codigo)`:** devolve número, status, método, total, nome, `pedido_em`, `entrega`, `entrega_dow` e itens.
- **`loja_confirmar_pagamento(codigo, ref, v_pago)`:** chamada pelo webhook do gateway, que ainda vai ser construído.
  - Marca o pedido como pago e confirmado, e a nota como pendente.
  - Dá baixa no financeiro na conta Inter (Pix) ou na conta com integracao='gateway' (cartão). A conta do gateway ainda não existe.
- **`loja_proxima_entrega(cliente, bairro)`:** próximo dia de rota, de amanhã até 7 dias, pelos dias do cliente ou do bairro.
- **`loja_entrega(bairro)`**, **`loja_mais_vendidos()`** (90 dias) e **`loja_resumo()`** (clientes, bairros e pedido mínimo).
- **`crm_saldos()`:** saldo por conta (security invoker).
- Atendimento (27/12): `wa_agendadas`, `wa_notas`, colunas `lembrar_*` em `wa_conversas`, `wa_agenda_tick()` e tarefa do pg_cron `whatsapp-agenda` (a cada minuto, via pg_net). Ver `docs/whatsapp-historico.md`.
- Atendimento, etapa 2 (28/12): `wa_chamadas` (quem já foi chamado em "Para chamar"), coluna `wa_conversas.sem_promo_em` e gatilho `wa_sem_promo` (cancela as promoções agendadas de quem pediu para não receber).

## Cópia de segurança diária (27/12/2026)
- **Situação: pronta e testada, falta ativar** (`supabase/migrations/20261229_copia_seguranca.sql`, espera o OK do Denison). Ao ativar: aplicar a migração, publicar o CRM v52 e trocar esta linha.
- O plano grátis do Supabase não tem cópia automática. `copia.fazer()` roda pelo pg_cron (`copia-diaria`) às 2h40 de Aracaju e grava todas as tabelas do `public` em `copia.diaria` (uma linha por dia). Tabela nova entra sozinha. Guarda 30 dias e o dia 1º de cada mês por 12 meses; cada cópia ocupa cerca de 200 KB.
- O esquema `copia` fica fora da API. O CRM lê pela `crm_sql`.
- **Devolver o que sumiu:** `select copia.devolver('clientes','AAAA-MM-DD')`. Só recoloca linhas que faltam, não mexe nas que existem e não dispara gatilhos. Seguir a ordem escrita na migração. Para corrigir uma linha alterada por engano, ler o valor antigo em `dados`.
- **Fora do Supabase:** a cópia diária mora no mesmo banco, então não protege contra perder a conta. Para isso, CRM → Visão geral → "Cópia de segurança" → **Baixar cópia**, uma vez por semana, guardando no Google Drive. Nunca pôr esse arquivo neste repositório, que é público.
- Não entram: PDFs das notas (Storage), senhas de login, cofre (Vault) e `wa_push`.
