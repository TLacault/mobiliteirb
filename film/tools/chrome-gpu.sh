#!/bin/sh
# Chrome sans écran avec la vraie carte graphique (render.mjs l'appelle via CHROME_PATH)
exec /usr/bin/google-chrome-stable --use-gl=angle --use-angle=gl-egl "$@"
