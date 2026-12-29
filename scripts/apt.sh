#!/usr/bin/env bash
# apt con tope de tiempo. El espejo de Ubuntu a veces se cuelga y deja el video parado (28-dic: 7 min; 29-dic: más de 13). Si una vuelta se
# demora, se corta, se cambia de espejo y se intenta otra vez.   Uso: bash scripts/apt.sh ffmpeg [otro paquete…]
set -uo pipefail
op=(-o Acquire::http::Timeout=12 -o Acquire::https::Timeout=12 -o Acquire::Retries=2 -o DPkg::Lock::Timeout=20 -qq)
for i in 1 2 3 4; do
  sudo timeout -k 5 60 apt-get "${op[@]}" update >/dev/null 2>&1 || true
  if sudo timeout -k 5 110 apt-get "${op[@]}" install -y "$@" >/dev/null 2>&1; then echo "instalado: $* (vuelta $i, ${SECONDS} s)"; exit 0; fi
  echo "apt se demoró o falló (vuelta $i, ${SECONDS} s): se intenta otra vez"
  sudo dpkg --configure -a >/dev/null 2>&1 || true
  sudo sed -i 's|http://azure.archive.ubuntu.com|http://archive.ubuntu.com|g' /etc/apt/sources.list /etc/apt/sources.list.d/* /etc/apt/apt-mirrors.txt 2>/dev/null || true
  sleep 3
done
echo "::error::no se pudo instalar: $*"; exit 1
