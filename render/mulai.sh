#!/usr/bin/env bash
# Satu perintah untuk server sewaan: pasang, ukur satu gambar Full HD, lalu render semua sudut 4K. Aman dijalankan ulang.
set -euo pipefail
cd "$(dirname "$0")"
[ -f .siap ] || { bash siapkan.sh; touch .siap; }
jalan() { .venv/bin/python -u render.py "$@" 2>&1 | grep --line-buffered -E "Alat render|SELESAI|Error|Traceback|Mutu ultra"; }
jalan --mutu hd --kamera kasir
jalan --mutu ultra
ls -lh hasil/*-ultra.png
[ "$(ls hasil/*-ultra.png | wc -l)" = 3 ] && echo "SEMUA SELESAI. Unduh tiga file *-ultra.png dari folder hasil."
