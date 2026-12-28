#!/usr/bin/env bash
# ffmpeg estático para la firma "by Vuupy" (pipeline/firma.mjs), en ~2 s. apt tardó entre 13 s y 7 minutos el 28-dic y una publicación no puede esperar.
# La huella está fija: si el archivo cambia, no se usa y el video sale sin firma. Deja FFMPEG en el entorno de los pasos que siguen.
set -euo pipefail
b="$HOME/.cache/firma/ffmpeg"; mkdir -p "$(dirname "$b")"
curl -fsSL --retry 2 --max-time 90 https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/ffmpeg-linux-x64.gz | gunzip > "$b"
echo "e7e7fb30477f717e6f55f9180a70386c62677ef8a4d4d1a5d948f4098aa3eb99  $b" | sha256sum -c - >/dev/null
chmod +x "$b"; echo "FFMPEG=$b" >> "${GITHUB_ENV:-/dev/stdout}"
