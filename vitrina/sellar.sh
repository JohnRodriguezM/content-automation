#!/bin/bash
# Cierra una carpeta con la llave pública (vitrina/publica.pem) para poder pasarla como artefacto: el repo es público y lo de
# los negocios no se puede leer desde afuera. Uso: sellar.sh <carpeta> <salida sin extensión>
set -e
tar -C "$1" -cf "$2.tar" .; openssl rand -hex 32 > "$2.k"
openssl enc -aes-256-ctr -pbkdf2 -pass "file:$2.k" -in "$2.tar" -out "$2.bin"; openssl pkeyutl -encrypt -pubin -inkey "$(dirname "$0")/publica.pem" -pkeyopt rsa_padding_mode:oaep -in "$2.k" -out "$2.llave"
rm -f "$2.tar" "$2.k"
