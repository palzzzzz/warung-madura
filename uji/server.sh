#!/usr/bin/env bash
# Menjalankan satu perintah dengan server uji sendiri: uji/server.sh node uji/foto.mjs
cd "$(dirname "$0")/.."; mkdir -p uji/hasil; export ALAMAT=http://localhost:5199
node node_modules/vite/bin/vite.js --port 5199 --strictPort --bypass-lock > uji/hasil/server.log 2>&1 & V=$!
trap 'kill $V 2>/dev/null' EXIT
for i in $(seq 40); do curl -s -m 1 -o /dev/null $ALAMAT && break; sleep 0.3; done
"$@"
