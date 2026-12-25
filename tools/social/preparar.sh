#!/usr/bin/env bash
# Instala o que a trilha dos Reels precisa (o Playwright e o ffmpeg já vêm no ambiente).
set -e
if ! command -v fluidsynth >/dev/null || [ ! -f /usr/share/sounds/sf2/FluidR3_GM.sf2 ]; then apt-get update -qq || true; apt-get install -y -qq fluidsynth fluid-soundfont-gm >/dev/null; fi
python3 -c 'import mido' 2>/dev/null || pip install -q mido
command -v ffmpeg >/dev/null && echo "Oficina pronta."
