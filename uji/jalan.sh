#!/usr/bin/env bash
# Menjalankan semua uji browser dengan server uji sendiri. Malam bot berjalan bersamaan;
# paketA mengukur FPS dan waktu nyata, jadi dijalankan sendirian.
cd "$(dirname "$0")/.."; J=uji/hasil; mkdir -p $J; export ALAMAT=http://localhost:5199; T0=$SECONDS
node node_modules/vite/bin/vite.js --port 5199 --strictPort --bypass-lock > $J/server.log 2>&1 & V=$!
trap 'kill $V 2>/dev/null' EXIT
for i in $(seq 40); do curl -s -m 1 -o /dev/null $ALAMAT && break; sleep 0.3; done
curl -s -m 2 -o /dev/null $ALAMAT || { cat $J/server.log; exit 1; }
bot() { timeout 100 node uji/browser.mjs "$@" > $J/m-$1$2.log 2>&1; }
# Dua jalur saja: tiga browser sekaligus membuat laptop kewalahan dan klik tombol kehabisan waktu.
(bot malam 1; bot diam 4) & B=$!; (bot malam 2; bot malam 3) & C=$!
wait $B $C
for m in paketA dus paketC ramai; do timeout 100 node uji/browser.mjs $m 5 > $J/$m.log 2>&1; done
cat $J/{paketA,dus,paketC,ramai,m-malam1,m-diam4,m-malam2,m-malam3}.log; echo "$((SECONDS-T0)) detik"
