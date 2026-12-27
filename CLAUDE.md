# Aguiar Representações: sistema comercial

Contexto para o Claude Code. Responda sempre em **português do Brasil**, em linguagem simples: o dono do projeto (Denison) não é programador.

## Como usar este arquivo

Aqui ficam só as regras e o essencial. O detalhe de cada parte está em `docs/`. **Antes de mexer em um assunto, leia o arquivo dele inteiro**, porque lá estão as decisões do Denison e os erros que já aconteceram:

| Vai mexer em | Leia antes |
|---|---|
| Rota (`rota/`), estoque acabando, pedido ao fornecedor, km, gasolina, impressão | `docs/rota.md` |
| Loja (`loja/`), abertura, quiz, Titi, pagamento InfinitePay | `docs/loja.md` |
| CRM (`crm/`), Financeiro, retiradas, avarias, notas fiscais guardadas | `docs/crm.md` |
| WhatsApp: atendimento, robô, catálogo, modelos, avisos no celular | `docs/whatsapp-historico.md` e `docs/whatsapp.md` |
| Instagram, LinkedIn, Facebook, marca | `docs/redes.md` e `tools/social/GUIA.md` |
| Banco (Supabase), tabelas, gatilhos, funções | `docs/banco.md` |
| Pesquisa de mercado, fornecedores novos, produto que falta | `docs/pesquisa.md` |
| Preços e custos gravados, tarefas agendadas | `docs/geral.md` |

**Ao terminar uma mudança, anote no arquivo de `docs/` do assunto, não aqui.** Este arquivo só muda quando muda uma regra, uma versão ou uma pendência. Meta: até 200 linhas.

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

**Versões no ar:** Rota 49 (`aguiar-v49`), CRM `aguiar-crm-v53`.

## Regras do código

- **Rota:** a cada mudança, subir o número em três lugares: o cache `aguiar-vN` em `rota/sw.js`, `?v=N` nos assets de `rota/index.html` e o rótulo "versão N" em `rota/app.js`. Use `sed -i` e confira o tamanho do `sw.js` antes do commit (em 13/12 ele foi publicado vazio).
- **CRM:** a cada mudança, subir o cache `aguiar-crm-vN` em `crm/sw.js`. O mesmo código roda no site e no artifact do claude.ai.
- **Loja:** subir o `?v=` dos scripts quando eles mudarem. Trocou a foto de um produto: subir o `?v=` do `foto_url`.
- **Catálogo em PDF:** entrou ou saiu produto, mudou foto ou nome: rodar `python3 tools/catalogo_pdf.py` e de novo com `--impressao`. Não voltar para `page.pdf()` (páginas em branco no celular).
- A Rota e o CRM usam as mesmas tabelas: cliente excluído em um some no outro.
- A baixa de estoque é feita no banco, por gatilho. Só mexe em produto com `estoque` preenchido.

## Decisões do Denison que valem sempre

- A compra acontece **no site**. O WhatsApp serve para dúvida e atendimento, e o catálogo que o robô manda **não tem preço**.
- Pedido mínimo do site: R$ 100, conferido no servidor.
- **Só varejo (25/12):** acabou o atacado. Um preço por produto em qualquer quantidade; não escrever "atacado" no site, no robô, no catálogo nem nas redes. `preco_atacado` e `atacado_min` ficam vazios.
- A taxa do cartão já é repassada ao cliente pela InfinitePay: o link leva só os itens, sem acréscimo nosso.
- Cliente se atende **só pelo número da Aguiar**, no Atendimento do CRM (27/12). Não usar `wa.me` para cliente na Rota nem no CRM.
- WhatsApp só pela API oficial da Meta. Nunca APIs não oficiais (Evolution, WAHA, Z-API).
- Não gastar sem ele pedir: nada de vídeo pago por IA nem emissor de nota pago. As travas de custo do WhatsApp ficam no servidor.
- Slogan, sempre completo: **"Representação que voa alto"**.
- Redes sociais: **nunca citar Natal nem usar símbolos dele**. "Boas festas" e Ano Novo podem.

## Agentes de marketing e design

- Ficam em `.claude/agents/`: `aguiar-marketing` (temas, textos, legendas, quiz) e `aguiar-design` (artes, stories, Reels). Quando o Denison escrever "Marketing, …" ou "Design, …", use o agente correspondente. Eles cuidam do Instagram, do LinkedIn e do Facebook.
- Na conta do Denison, o plugin `equipe-rota` tem os mesmos dois como skill: **Lavinia** (`marketing-rota`) e **Karina** (`design-rota`). Chamou pelo nome, é a mesma função. O manual dos dois é `tools/social/GUIA.md`.
- Instagram é descontraído, com Titi, quiz e meme. LinkedIn é corporativo, sem nada disso. O Facebook repete o feed do Instagram.
- **As filas que as tarefas agendadas publicam** (`tools/social/facebook-fila.json` e `linkedin-fila.json`) são lidas da branch `claude/fervent-goodall-r954e6`. As cópias da `main` podem estar atrasadas: não edite a fila em outra branch e **não apague aquela**.
- A conversa em que as tarefas das redes foram criadas **não pode ser arquivada**.
- **Heitor, pesquisa de mercado (25/12):** agente `aguiar-pesquisa` e skill `pesquisa-rota` (em `.claude/skills`). Quando o Denison escrever "Heitor, …" ou "Pesquisa, …", use-o. Missão: o que não existe ou é escasso em Sergipe (poucos vendem), vende em outros estados e onde comprar. O resultado aparece no CRM, em Distribuidores → Pesquisa de mercado (`crm/pesquisa.json`). Só pesquisa e sugere. Conhecimento em `tools/pesquisa/GUIA.md`, caderno em `docs/pesquisa.md`. Tarefa automática nos dias 1, 11 e 21, na conversa "Heitor · pesquisa de mercado" (não arquivar), que grava na branch `claude/heitor-pesquisa` (não apagar).
- **Este repositório é público:** não escrever aqui venda, margem, lucro, meta em reais nem nome de cliente.
- Página visual: "Agenda das redes Aguiar" https://claude.ai/artifact/6E3Tq1r8R4kH2WJJZiZNz1 (retrato, não se atualiza sozinha).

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

## Pendências (em ordem de prioridade)

1. **Gateway InfinitePay: FUNCIONANDO (16/12).** Chave salva no cofre pelo CRM; testes reais de R$ 1 no Pix e no cartão (cliente pagou R$ 1,05) aprovados, pedidos confirmados e financeiro na conta "InfinitePay (site)"; os pedidos de teste foram apagados. Líquido do cartão no app da InfinitePay: R$ 1,00 (confirmado que a taxa é paga pelo cliente). Ver a seção "Pagamento no site (InfinitePay)".
2. **Banco Inter (API):** Pix da loja e **boleto gerado pelo Rota** ("Gerar boleto" na venda a prazo).
   - As credenciais vão **somente** nos Secrets das Edge Functions do Supabase: INTER_CLIENT_ID, INTER_CLIENT_SECRET, INTER_CERT, INTER_KEY e INTER_CONTA.
3. **Domínio:** no ar desde 15/12. Falta conferir "Enforce HTTPS" no GitHub Pages e as Redirect URLs no Supabase.
4. **Dados que faltam do Vlamir:**
   - preços e custos: 15 produtos gravados em 15/12 (detalhe em `docs/geral.md`);
   - estoque, peso e unidades por embalagem que faltam;
   - fotos novas, principalmente do biscoito de goma;
   - margem média.
5. **Financeiro, combinado para depois:**
   - painel do dia, da semana e do mês por forma de pagamento;
   - lembrete no fim do dia;
   - alertas do extrato do Inter.
6. **WhatsApp Business no CRM (19/12): API oficial, banco e função ativados** (avisos no celular desde 20/12). **Número novo já ligado na Meta e funcionando** (confirmado em 27/12). Mensagens pagas liberadas com limite de 30 por mês. Ver `docs/whatsapp.md`.
7. **Roteiro por zona: NO AR (25/12)** na Rota, no CRM, na loja e no robô; vale a partir de 28/12/2026 (os posts dizem 04/01, por decisão do Denison). Ver `docs/rota.md`. Nas redes, nunca escrever que a Aguiar passa "toda semana": é de 15 em 15 dias.
8. **Contador em janeiro (importante):** a meta nova passa do limite do MEI (R$ 110 mil em 2027); ver também as atividades do CNPJ antes da NF-e.
9. **Sistema vale do zero em 01/01/2027:** dezembro fica guardado na aba Dezembro, nada é apagado. Ver `docs/crm.md`.
