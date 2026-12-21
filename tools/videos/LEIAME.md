# Vídeo explicativo (narração grátis, sem vídeo pago por IA)

Feito em 21/12/2026: `midia/videos/aguiar-novidades-dezembro.mp4` (vertical 1080×1920, cerca de 3min30).

Passo a passo (rodar numa pasta de trabalho fora do repositório, com `python3 -m http.server 8765` na raiz do repositório):
1. Narração: voz **pt-BR-AntonioNeural** (Microsoft, grátis) com `pip install edge-tts`; precisa liberar o host `speech.platform.bing.com` e usar `--proxy`. Textos em `cenas.py` (`V` e `EXTRA`); um mp3 e um srt por cena.
2. Telas: `node shot_rota.js <pasta>` (Rota com supabase-js de mentira, `mock.js`, dados fictícios), `shot_crm.js` e `shot_chat.js` (CRM no modo de exemplo). O botão certo fica com contorno dourado (classe `.hl`).
3. Cenas: `python3 slides.py` gera `slideNN.html` (lista `S`: áudio, tipo e textos) e `node render.js <pasta>` vira PNG.
4. Montagem: `python3 build.py` (clipes com zoom lento, legenda ASS, voz) e o ffmpeg final com a trilha `tools/trilha_forro.py` a 11% (precisa de `pip install mido` e fluidsynth).

## Versão para o WhatsApp (21/12)
- `midia/videos/aguiar-novidades-whatsapp.mp4`: 720×1280, H.264 main, AAC 80k, faststart, cerca de 12,6 MB (abaixo de 16 MB), 6 min 48 s.
- Nota fiscal detalhada (Sefaz NFA-e: entrar, Emitir, Dados da Nota, Identificação, Produtos, Transmitir, Imprimir Nota, baixar o PDF, pasta Downloads, anexar na Rota) e WhatsApp do CRM em 7 cenas (w1 a w7, `shot_wa.js`).
- Sem zoom (fica nítido com pouca taxa). Depois de `build.py`: juntar `clips.txt` em `base.mp4`, gerar a trilha e codificar com `scale=720:1280`, `-crf 26 -tune stillimage -profile:v main`.
