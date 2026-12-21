# Vídeo explicativo (narração grátis, sem vídeo pago por IA)

Feito em 21/12/2026: `midia/videos/aguiar-novidades-dezembro.mp4` (vertical 1080×1920, cerca de 3min30).

Passo a passo (rodar numa pasta de trabalho fora do repositório, com `python3 -m http.server 8765` na raiz do repositório):
1. Narração: voz **pt-BR-AntonioNeural** (Microsoft, grátis) com `pip install edge-tts`; precisa liberar o host `speech.platform.bing.com` e usar `--proxy`. Textos em `cenas.py` (`V` e `EXTRA`); um mp3 e um srt por cena.
2. Telas: `node shot_rota.js <pasta>` (Rota com supabase-js de mentira, `mock.js`, dados fictícios), `shot_crm.js` e `shot_chat.js` (CRM no modo de exemplo). O botão certo fica com contorno dourado (classe `.hl`).
3. Cenas: `python3 slides.py` gera `slideNN.html` (lista `S`: áudio, tipo e textos) e `node render.js <pasta>` vira PNG.
4. Montagem: `python3 build.py` (clipes com zoom lento, legenda ASS, voz) e o ffmpeg final com a trilha `tools/trilha_forro.py` a 11% (precisa de `pip install mido` e fluidsynth).
