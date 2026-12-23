#!/bin/bash
# Deja el Mac de John haciendo las escenas de cine de los videos. Se corre una sola vez, en la Terminal:
#   bash <(curl -fsSL https://raw.githubusercontent.com/JohnRodriguezM/content-automation/main/blender/cine/mac/instalar.sh)
# Todo queda en ~/cine-mac (unos 2 GB). No pide contraseñas, no abre puertos y no toca otras carpetas. Para quitarlo: bash ~/cine-mac/repo/blender/cine/mac/quitar.sh
set -euo pipefail
B="$HOME/cine-mac"; URL="https://github.com/JohnRodriguezM/content-automation.git"; AG="$HOME/Library/LaunchAgents/com.marcasdecolombia.cine.plist"
di() { printf "\n\033[1m%s\033[0m\n" "$*"; }
[ "$(uname -s)-$(uname -m)" = "Darwin-arm64" ] || { echo "Esto es para un Mac con chip de Apple."; exit 1; }
command -v git >/dev/null || { echo "Falta git. Corre: xcode-select --install   y después vuelve a correr este comando."; exit 1; }
mkdir -p "$B"
di "1/5 Copia del repositorio"
if [ -d "$B/repo/.git" ]; then git -C "$B/repo" fetch -q --depth 1 origin main && git -C "$B/repo" reset -q --hard origin/main; else git clone -q --depth 1 "$URL" "$B/repo"; fi
echo "lista"
di "2/5 Permiso para subir las escenas"
# Prueba con tu sesión de GitHub de siempre: sube una rama vacía y la borra
P="$(mktemp -d)"; git -C "$P" init -q -b p; git -C "$P" -c user.name=cine-mac -c user.email=cine-mac@users.noreply.github.com -c commit.gpgsign=false commit -q --allow-empty -m "prueba de permiso [skip ci]"
if git -C "$P" push -q -f "$URL" HEAD:refs/heads/prueba-mac; then git -C "$P" push -q "$URL" --delete prueba-mac; echo "listo"; else echo; echo "GitHub no dejó subir. Inicia sesión en la Terminal (con 'gh auth login') y vuelve a correr este comando."; exit 1; fi
rm -rf "$P"
di "3/5 Python y Blender (la primera vez baja unos 400 MB)"
export UV_INSTALL_DIR="$B/bin" UV_NO_MODIFY_PATH=1 UV_PYTHON_INSTALL_DIR="$B/python" UV_CACHE_DIR="$B/cache" UV_LINK_MODE=copy
[ -x "$B/bin/uv" ] || curl -LsSf https://astral.sh/uv/install.sh | sh >/dev/null 2>&1
[ -x "$B/venv/bin/python" ] || "$B/bin/uv" venv -q --python 3.13 --managed-python "$B/venv"
"$B/bin/uv" pip install -q --python "$B/venv/bin/python" -r "$B/repo/blender/cine/requisitos.txt"; rm -rf "$B/cache"
echo "listo"
di "4/5 Prueba de velocidad (la primera vez tarda varios minutos: prepara la tarjeta gráfica)"
caffeinate -i "$B/venv/bin/python" "$B/repo/blender/cine/mac/cola.py" --prueba | grep -E "MEDIDA|dispositivo|falló|Error" | tee "$B/velocidad.txt" || { echo "La prueba falló. Mándale a Claude el archivo $B/registro.txt"; exit 1; }
grep -q MEDIDA "$B/velocidad.txt" || { echo "La prueba no terminó. Mándale a Claude el archivo $B/registro.txt"; exit 1; }
di "5/5 Que trabaje solo"
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$AG" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>com.marcasdecolombia.cine</string>
<key>ProgramArguments</key><array><string>/usr/bin/caffeinate</string><string>-i</string><string>$B/venv/bin/python</string><string>$B/repo/blender/cine/mac/cola.py</string></array>
<key>EnvironmentVariables</key><dict><key>PATH</key><string>$PATH</string></dict>
<key>RunAtLoad</key><true/><key>StartInterval</key><integer>900</integer>
<key>LowPriorityIO</key><true/><key>Nice</key><integer>10</integer>
<key>StandardOutPath</key><string>/dev/null</string><key>StandardErrorPath</key><string>$B/errores.txt</string>
</dict></plist>
PL
launchctl bootout "gui/$(id -u)/com.marcasdecolombia.cine" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$AG"
di "Listo."
echo "Mientras el Mac esté prendido y conectado a la corriente, hace solo las escenas pendientes."
echo "Las de los videos con fecha, a cualquier hora; las demás, de 7 p. m. a 8 a. m."
echo "Para ver cómo va:  tail -f ~/cine-mac/registro.txt"
echo "Para quitarlo:     bash ~/cine-mac/repo/blender/cine/mac/quitar.sh"
