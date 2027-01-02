#!/bin/bash
# Deja en drive:clientes/_vitrina/indice.json la lista de paquetes y resultados con su id de Drive, para bajarlos sin buscarlos uno por uno
set -e; T=$(mktemp -d)
rclone lsjson "drive:clientes/_vitrina/paquetes" -R --files-only --no-mimetype > "$T/a.json"; rclone lsjson "drive:clientes/_prospectos" --files-only --no-mimetype > "$T/b.json"
jq -c -n --slurpfile a "$T/a.json" --slurpfile b "$T/b.json" '{paquetes: ($a[0] | map({p: .Path, id: .ID, s: .Size, m: .ModTime[0:19]})), prospectos: ($b[0] | map({p: .Path, id: .ID, s: .Size, m: .ModTime[0:19]}))}' > "$T/indice.json"
rclone copyto "$T/indice.json" "drive:clientes/_vitrina/indice.json"; echo "Índice al día"
