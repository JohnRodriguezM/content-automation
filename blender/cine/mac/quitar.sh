#!/bin/bash
# Quita del Mac todo lo que puso instalar.sh.
launchctl bootout "gui/$(id -u)/com.marcasdecolombia.cine" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/com.marcasdecolombia.cine.plist"; rm -rf "$HOME/cine-mac"; echo "Quitado."
