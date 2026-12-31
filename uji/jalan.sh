#!/usr/bin/env bash
# Menjalankan semua uji browser dengan server uji sendiri. Malam bot berjalan bersamaan;
# paketA mengukur FPS dan waktu nyata, jadi dijalankan sendirian.
cd "$(dirname "$0")/.."; J=uji/hasil; mkdir -p $J; export ALAMAT=http://localhost:5199; T0=$SECONDS
node node_modules/vite/bin/vite.js --port 5199 --strictPort --bypass-lock > $J/server.log 2>&1 & V=$!
trap 'kill $V 2>/dev/null' EXIT
for i in $(seq 40); do curl -s -m 1 -o /dev/null $ALAMAT && break; sleep 0.3; done
curl -s -m 2 -o /dev/null $ALAMAT || { cat $J/server.log; exit 1; }
(timeout 90 node uji/browser.mjs malam 1; timeout 60 node uji/browser.mjs diam 4) > $J/m1.log 2>&1 & B=$!
(timeout 90 node uji/browser.mjs malam 2; timeout 90 node uji/browser.mjs malam 3) > $J/m2.log 2>&1 & C=$!
wait $B $C
timeout 100 node uji/browser.mjs paketA 5 > $J/paketA.log 2>&1
timeout 60 node uji/browser.mjs dus 5 > $J/dus.log 2>&1
timeout 60 node uji/browser.mjs ramai 5 > $J/ramai.log 2>&1
cat $J/{paketA,dus,ramai,m1,m2}.log; echo "$((SECONDS-T0)) detik"
