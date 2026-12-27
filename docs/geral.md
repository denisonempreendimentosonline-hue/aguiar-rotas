# Negócio, pendências e regras: texto completo de 25/12/2026

Veio do CLAUDE.md em 25/12/2026, sem cortes. Leia antes de mexer neste assunto e anote aqui o que mudar.

## Aguiar Representações: sistema comercial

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
6. **WhatsApp Business no CRM (19/12): API oficial, banco e função ativados** (avisos no celular desde 20/12). **Número novo já ligado na Meta e funcionando** (27/12). Mensagens pagas com limite de 30 por mês. Ver `docs/whatsapp.md`.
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

## Fim do atacado (25/12/2026)
- Decisão do Denison: "não vamos trabalhar mais com atacado, só varejo", mantendo os preços de varejo de hoje. Substitui a regra de 15/12 (6 unidades, 10%).
- Banco: `preco_atacado` e `atacado_min` vazios em `crm_produtos`. Valores antigos em `config` id `backup-atacado-2026-12-25`. As colunas, a view `loja_produtos` e a função `loja_criar_pedido` não mudaram: com os campos vazios, o servidor cobra sempre o varejo.
- Saiu da loja, do quiz, da abertura, da Rota, do CRM (cadastro, lista e catálogo por mensagem), do robô, do feed da Meta e do catálogo em PDF.
- O desconto dado à mão pelo Vlamir na Rota ("Houve desconto ou acréscimo?") continua.

## Preços novos (25/12/2026)
- Aprovados pelo Denison: Biscoito de goma 70g de 70 para **72**; Bananada Lisa, Pingo de Leite e Pingo de Beijo de 45 para **48**. Os outros não mudaram.

## Pesquisa de mercado e fornecedores
- Mudou para `docs/pesquisa.md`.

## Treinamento em vídeo e PDF (27/12/2026)
- Pedido do Denison: treinamento completo narrado, um vídeo da Rota e outro do CRM, para mandar no WhatsApp, mais um PDF em slides de cada um.
- No mesmo dia o Denison pediu mais detalhe: o **WhatsApp ganhou um treinamento só dele** (`whatsapp`, roteiro em `roteiro-whatsapp.js`), e Rota e CRM receberam o que faltava (instalar na tela do celular, desconto, conta antiga, impressora, rota da noite, enviar nota, venda do site, pagamento de uma parte, pedido ao fornecedor e outros).
- Prontos em `midia/treinamento/`: `treinamento-rota`, `treinamento-crm` e `treinamento-whatsapp`, cada um em `.mp4` e `.pdf`. Vídeo em pé, 720x1280, H.264 com AAC.
- **Só o WhatsApp da Aguiar (27/12, Denison):** os clientes estão migrando do número pessoal do Vlamir para o da Aguiar. O treinamento **não fala do WhatsApp pessoal**. Na gravação do `whatsapp`, o `tela.js` esconde os botões "Convidar grátis" (`#waConv`) e "Pelo meu WhatsApp" (`data-cw`), que **ainda existem no CRM**; os botões WhatsApp da Rota também ainda abrem o WhatsApp do aparelho (`wa.me`). Trocar isso nos aplicativos depende do sim do Denison.
- As telas são dos aplicativos de verdade, com **clientes, valores e metas inventados** (`tools/treinamento/dados.js`). Nunca gravar com dados reais: o repositório é público.
- Voz: Thalita, da Microsoft (`edge-tts`, grátis). Nada pago foi usado.
- **Mudou uma tela? Para refazer**, em `tools/treinamento/` (trocar `rota` por `crm` ou `whatsapp`):
  1. acertar a fala em `roteiro-rota.js` (cada `{}` é o instante do passo) e o slide em `slides.js`;
  2. `pip install edge-tts fonttools brotli numpy pillow`;
  3. `node grava.js rota`, `python3 voz.py rota`, `node cartoes.js rota`, `python3 video.py rota`;
  4. `node slides.js rota` e `python3 pdf.py rota`.
  - Não regravar enquanto o `video.py` do mesmo aplicativo estiver rodando: ele usa as mesmas imagens.
  - `python3 video.py rota quadro 30 60` mostra só os instantes pedidos, para conferir rápido.
  - Se o `video.py` avisar "passos passaram da fala", a tela está mais lenta que a voz: alongar a fala.
  - Música da abertura: `saida/musica.wav`, feita com `tools/trilha_forro.py 45 musica.wav 7` (sem ela o vídeo sai só com a voz).
