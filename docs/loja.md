# Loja: funções, pagamento e histórico

Veio do CLAUDE.md em 25/12/2026, sem cortes. Leia antes de mexer neste assunto e anote aqui o que mudar.

## Loja (`loja/index.html`, `ilustra.js`, `capas.js`, `titi.js`, `rota.js`)

- **Tema e capa:** tema A, azul reluzente (`data-tema="a"`). A capa escolhida é o **emblema animado**: o logo num medalhão com aro dourado girando. As alternativas ficam em `?capa=rota` e `?capa=mascote`.
- **Titi, o mascote entregador** (`titi.js`, escolhido pelo Denison em 11/12): águia de boné azul com o "A" e caixa da Aguiar. desde 25/12 em 3D: `titi(pose)` devolve uma imagem de `loja/titi/*.webp` (se criar lugar novo para ele, definir a largura no CSS, porque a imagem tem 420 px); poses `oi` (acenando), `ideia` (lâmpada, curiosidades) e `festa` (comemorando). Fica num botão flutuante à esquerda, com balão de fala:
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

## Pagamento no site (InfinitePay, 16/12)
- Edge Function `supabase/functions/loja-pagamento` (verify_jwt desligado). Com `{codigo}` cria (ou reaproveita, guardado em `pag_ref` como `link:<url>`) um link do Checkout Integrado (`api.checkout.infinitepay.io/links`, handle `vlamir-menezes-aguiar`). A chave fica no **cofre do banco** (Vault, nome `infinitepay_api_key`): a conta do Denison no Supabase não tem permissão para Secrets (organização filipimoura). O CRM (app próprio, Financeiro, quadro `#ipBox`) grava pela RPC `infinitepay_salvar_chave(k)` (só `authenticated` + `autorizado()`); `infinitepay_tem_chave()` mostra ligado/desligado; `infinitepay_chave()` só o `service_role` lê, e a função a busca com cache de 5 min (um Secret `INFINITEPAY_API_KEY`, se existir, tem prioridade). Sem chave responde `{ativando:true}` e o site mostra "pagamento em ativação". No artifact do claude.ai o quadro não aceita a chave (passaria pelo chat).
- **Taxa do cartão paga pelo cliente:** a própria conta da InfinitePay já repassa a taxa ao comprador no crédito (ela soma sozinha: R$ 1,00 → R$ 1,05 à vista). Por isso o link leva **só os itens**, sem acréscimo nosso nem desconto de Pix (em 16/12 havia um acréscimo nosso, e a taxa saía em dobro: R$ 1,10). Pix sai pelo preço normal. `total_cartao` é só uma estimativa (crédito à vista, 4,2%) para o site mostrar "cerca de". Valores pequenos só mostram 1x: o parcelamento aparece em pedidos maiores. Plano de recebimento "Em 1 dia útil": Pix 0%, crédito à vista 4,2%, sem mensalidade.
- O webhook (`?evento=webhook`) não tem assinatura: todo aviso é conferido em `/payment_check` antes de chamar `loja_confirmar_pagamento`. A volta do cliente (`?pg=<codigo>&transaction_nsu=&slug=`) também confere. O financeiro vai para a conta "InfinitePay (site)".
- Não há ambiente de teste: testar com um Pix real pequeno e estornar (feito em 16/12 com um pedido de R$ 1 criado direto no banco, sem produto, para não esbarrar no pedido mínimo).
- O checkout recebe só o **nome** do cliente: o telefone preenchido fica travado lá e o código por SMS iria para ele.

## Abertura da loja e quiz do Titi (19/12)
- **Abertura (`loja/intro.js`):** na primeira visita, tela azul com estrelas, águia dourada voando em círculo, clarão e o medalhão da logo surgindo com brilho, mais a frase "Doces e biscoitos no atacado". Dura uns 6 s; "Entrar no site ›" pula. **Aparece toda vez que o site é aberto** (decisão do Denison, 20/12), mesmo com carrinho ou pedido aberto. Só não aparece na volta do pagamento (`?pg=`). `localStorage aguiar-intro` guarda só a última vez. Também aparece ao voltar ao site depois de 30 s fora (outro app ou aba, `visibilitychange`) e pelo botão voltar (`pageshow` persisted), menos com o carrinho aberto. Os scripts da loja levam `?v=3` para furar o cache de 10 min do GitHub Pages: subir o número quando mudar. Rever: `?intro=1` ou o link "Ver a abertura de novo" no rodapé (`aguiarIntro()`).
  - **Som (20/12, pedido do Denison: a abertura tem que ter som):** feito no navegador (Web Audio, sem arquivo): vento das asas, pio, "tum" e acorde "ta-dã". Celular e Chrome só liberam som depois de um toque de verdade, e tentar tocar sem toque deixava tudo mudo. Por isso, quando o som não está liberado, a abertura começa parada (`#intro.espera`) numa tela **"Toque para entrar"** (`.porta`, águia dourada pulsando); o toque libera o som (buffer vazio + `navigator.audioSession.type='playback'` para o iPhone tocar mesmo no silencioso, quando o Safari suporta) e dispara animação e música juntas. Quando o som já está liberado (toque anterior na mesma visita ou computador que permite), roda direto com som. "Entrar no site ›" continua pulando.
  - **Águia (20/12):** a águia desenhada à mão "parecia fada" (Denison). Agora é a **águia da própria logo**, recortada de `logo-medalha.jpg` em `loja/aguia.png` (dourado com transparência, 888×670). Duas metades (`.aE`/`.aD`) batem as asas em 3D (`rotateY`); o voo é feito em JS (`voa()`, requestAnimationFrame): uma volta em elipse, inclinando nas curvas, crescendo e mergulhando no centro na hora do clarão, com rastro de brilhos (`.brilho`). A tela de toque também usa essa águia. A classe da tela parada é `aguarda` (não `espera`, que já existe na loja e desenhava aros azuis). `intro.js` em `?v=6`.
  - **Águia dourada em 3D (25/12, escolha do Denison):** o voo do modelo 3D foi **gravado em 138 fotos** (`loja/voo/aguia-1..4.webp`, cerca de 900 KB) e `loja/aguia-voo.js` as exibe numa tela 2D. `loja/voo/porta.webp` é a águia da tela "Toque para entrar". A águia antiga em duas metades saiu da abertura (`loja/aguia.png` continua, usada no catálogo e nas redes).
    - **Tem que parecer águia, não pombo (Denison, 25/12):** o primeiro modelo (Golden Eagle), todo de uma cor e visto de frente, parecia pombo. Por isso agora é a águia-americana em ouro: cabeça e cauda ouro-claro, corpo ouro-escuro, sobrancelha, bico forte, asas 22% maiores. O voo circula inclinado, mostrando as asas, e termina na **pose da logo** (asas em V, cabeça de perfil, garras); o pio toca quando ela se ergue e ela encolhe para dentro do medalhão.
    - **Não voltar a montar o 3D no aparelho do cliente** (three.js): a primeira versão fazia isso e, no computador do Denison, demorou e caiu na águia antiga. Preparar o modelo na placa de vídeo leva tempo diferente em cada máquina.
    - Mudar voo, cor ou luz: `tools/aguia3d/aguia3d.js`, depois `bash tools/aguia3d/gerar.sh` (20 s) e subir o `?v=` das folhas (`V` em `aguia-voo.js`, `preload` no `index.html`, `porta` no `intro.js`) e dos scripts.
    - O voo dura 4,6 s (`VOO`); clarão, logo e "ta-dã" acompanham pela variável `--mais`. Águia, logo e som seguem **o mesmo relógio** (a animação de `.marca`).
    - Depois do toque espera no máximo 3 s pelas fotos. Se não chegarem, ou com movimento reduzido, vai direto para o clarão e a logo.
    - **Crédito obrigatório:** modelo "Bald Eagle" da vinish.dev, licença CC BY 4.0. A linha no rodapé da loja não pode sair enquanto a águia for usada.
- **Quiz (`loja/quiz.js`, `abreQuiz()` ou qualquer `[data-quiz]`):** 10 perguntas sorteadas de `QZ` (26 perguntas: doces, Sergipe, Aguiar), 20 s cada, 100 pontos + até 50 de rapidez + 25 em sequência de 3+. Recorde em `localStorage aguiar-quiz` (`melhor`, `jogos`), botão "Desafiar no WhatsApp" (wa.me sem número). Entradas: quadro "Vem brincar com o Titi!" no fim de "Você sabia?", balão de oi do Titi e balão de curiosidade ("Outra curiosidade" / "Jogar o quiz").
- `CUR` ganhou 10 curiosidades e dicas (18 no total); o Titi começa numa curiosidade sorteada.

## Só varejo (25/12)
- O cartão do produto mostra um preço só ("Preço"), sem o quadro de atacado. O kit Paçoqueiro deixou de anunciar economia.
- Catálogo em PDF: esgotado sai do catálogo. Para manter um que só espera reposição: `MANTER=9e930524 python3 tools/catalogo_pdf.py` (usado em 25/12 para a bolachinha 35g).

## Link para pagar um pedido parado (28/12, falta ativar)

`loja/?pagar=<codigo do pedido>` abre direto a tela de pagamento, sem a abertura da águia. É mandado pelo Atendimento do CRM. Ver "Etapa 2" em `docs/whatsapp-historico.md`.
