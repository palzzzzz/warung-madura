"""Menyalin potongan yang lolos cek ke public/suara. Pakai: python alat/suara/pasang.py
Yang dilewati: tokoh yang rekamannya memakai suara orang yang salah, dan kalimat yang artinya berubah."""
import csv, shutil, os
SALAH_SUARA = {'ibu_penawar', 'mas_keramas', 'tukang_utang'}
JANGAN = {'maling_01'}
n = 0
for r in csv.DictReader(open('suara/naskah-suara.csv', encoding='utf8')):
    if r['tokoh'] in SALAH_SUARA or r['id'] in JANGAN: continue
    shutil.copyfile(f"suara/potongan/{r['id']}.mp3", f"public/suara/{r['id']}.mp3"); n += 1
print(n, 'rekaman terpasang')
