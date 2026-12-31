# Marca e redes sociais

Veio do CLAUDE.md em 25/12/2026, sem cortes. Leia antes de mexer neste assunto e anote aqui o que mudar.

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
- **Titi em 3D: OFICIAL, aprovado pelo Denison em 25/12/2026.** o Denison achou o Titi "muito cartonizado". Modelo novo em `tools/social/titi3d.py` (Blender, sem custo) e poses `oi`, `ideia` e `festa` com fundo transparente em `midia/titi3d/`. A primeira versão (penugem e barriga branca) foi recusada: "parece um pinguim" e as penas pareciam mão. A segunda é águia: corpo todo de penas azuis (**nunca barriga branca**), cabeça branca com gola pontuda, bico em gancho, asas abertas, cauda branca e garras. Ele gostou da águia e pediu **mais expressão**: na comemoração o olho é **fechado em arco** (o semicerrado, com a pupila preta aparecendo, foi recusado: "esquisitíssimo"). Cada pose tem a sua cara na tabela `EXP` do `titi3d.py` (pálpebra, sobrancelha, pupila, bico, bochecha). Falta o sim dele; o Titi antigo continua na loja e nas artes.
- **Troca do Titi antigo pelo 3D: FEITA em 25/12/2026, com o sim do Denison ("Pode trocar tudo").**
  - Estreia em 26/12 às 12h com o carrossel "O Titi está de cara nova!" (`titi3d-estreia.json`). Posts antigos ficam no perfil: não apagar.
  - Instagram: todos os ativos com Titi até 13/02 trocados, sem mudar a conta do mês (limite de 20). A dica do caixa foi para 29/12, no lugar da story de aviso de 28/12. Quizzes e memes em rascunho também trocados.
  - **As stories de aviso em rascunho ("Novo post no feed", 18h30) continuam com a arte antiga: não reativar.** As versões novas estão em `midia/insta/auto/titi3d*/*-story.jpg`.
  - Facebook: fila trocada; dica do caixa em 28/12 (não há publicação às terças). Loja, quiz e oficina (`modelo.html`) no ar.
  - Caras: `oi`, `ideia`, `festa`, `triste`, `susto`, `desconfiado`, `amor` (não existe mais `sono`). Recortes em `midia/titi3d/recorte/`.
  - Reel da rota (28/12) e "nossa visita" (04/01) diziam "Chama no direct": agora mandam para o site.
  - Falta o Denison: fixar o post de estreia no topo e trocar a capa do destaque (`midia/perfil/capa-destaque-titi.jpg`).

## Rota nova nas redes (25/12)
- Regra: a Aguiar passa em cada bairro **de 15 em 15 dias** (Lagarto e Estância de 30 em 30). Nunca escrever "toda semana" nem os dias antigos.
- Artes em `midia/insta/auto/rota-2027-01/`, roteiro `tools/social/roteiros/rota-2027-01.json`.
- Aviso: carrossel de 6 lâminas em 28/12 (Instagram 12h, no lugar do Reels da rota antiga; Facebook 12h05) e versão corporativa no LinkedIn em 29/12. A dica do caixa do Facebook passou para 15/02.
- Corrigidos nas duas redes: 31/12 (Facebook 01/01), 04/01, 11/01 (última lâmina), 20/01 (Reels POV), 29/01 e 13/02 (conta agora com 15 dias). LinkedIn: texto de 14/01.
- Não reaproveitar `reel-rota.mp4` nem as versões antigas dessas peças. `S.rota` em `tools/reels_animados.html` ainda tem os dias antigos.
- Falta o Denison: editar ou apagar o post de abertura do Facebook, que mostra os dias antigos.

## Cartão de Ano Novo para clientes (31/12/2026)
- Pedido do Denison: arte bonita desejando feliz ano novo aos clientes. Logo da Aguiar no alto (ele preferiu a logo à águia dourada em 3D), fogos, "2027" em ouro e a ponte estaiada de Aracaju refletida no rio, sem o Titi (o post do Titi já estava agendado).
- Prontas em `midia/cartoes/`: `ano-novo-2027-feed.jpg` (4:5) e `ano-novo-2027-story.jpg` (9:16, status e story). Molde: `tools/social/cartoes/ano-novo-2027.html` (`?f=story` para a versão em pé). É para WhatsApp (conversa e Status). Não foi publicada nem agendada.
- `tools/social/cartoes/aguia-logo.png`: águia da logo no dobro do tamanho, com os traços finos que falham em `loja/aguia.png` completados. Usar esta em arte grande.
- **Story da virada:** `ano-novo-2027-story-todos.jpg` (frase para todos; molde com `?f=story&t=todos`), agendado no Metricool para 01/01/2027 às 00h, só no Instagram. Arte aprovada pelo Denison. Para caber no limite, o story do meme de 26/01 virou rascunho (com o sim dele): janeiro segue com 20 ativos (17 no feed, quiz 14/01 em dois stories e este).
- **Facebook na virada (pedido do Denison):** post na página com `ano-novo-2027-feed-todos.jpg`, em 01/01/2027 às 00h, por tarefa agendada única na conversa que fez o cartão (Zapier; não faz story). O post do Titi das 12h05 continua na fila.
