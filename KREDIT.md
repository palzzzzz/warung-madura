# Kredit dan lisensi

## Suara sementara (`public/suara/*.mp3`)

- Dibuat dengan Piper, model `id_ID-news_tts-medium`: https://huggingface.co/rhasspy/piper-voices
- Data latih: https://github.com/s-sakti/data_indsp_news_tts, lisensi **CC BY-NC-SA 4.0 (nonkomersial)**
- Nada dan warna suaranya diubah untuk tiap tokoh dengan `alat/buat_suara_sementara.py`.
- **Ganti dengan rekaman asli sebelum game dipakai untuk hal komersial**, termasuk konten yang dimonetisasi. Cukup timpa file dengan nama id yang sama.

## Model 3D, label, dan tekstur (`public/aset/`)

- Karakter, animasi, kemasan, perabot, label, dan tekstur dibuat sendiri untuk proyek ini dengan Blender (`bpy`) dan Pillow. Tidak ada model dari pihak lain.
- Skrip pembuatnya: `alat/blender/atlas.py`, `barang.py`, `tokoh.py`, dan `kendaraan.py`.
- Semua merek fiktif. Huruf pada label digambar dari font Windows (Impact, Arial) sebagai gambar; file fontnya tidak ikut disebarkan.

## Tekstur foto mode Ultra (`public/aset/ultra/`)

- Dari [ambientCG](https://ambientcg.com), lisensi **CC0 1.0** (bebas dipakai, termasuk komersial, tanpa wajib menyebut sumber): Asphalt026C, Concrete034, Wood066, PaintedPlaster017, Tiles074, Fabric061.
- Diubah menjadi JPG 1024 piksel; hanya diunduh kalau pemain memilih mode Ultra.

## Rekaman pembeli, penjual, dan maling (`public/suara/`, 90 kalimat)

- Dibuat pemilik proyek dengan ElevenLabs, lalu dipotong per kalimat memakai skrip di `alat/suara/`. Naskahnya di `suara/naskah-suara.csv`. Hak pakainya mengikuti paket ElevenLabs pemilik proyek.
- Whisper (lisensi MIT) hanya dipakai saat memotong, tidak ikut di dalam game.
- Suara sementara Piper sekarang hanya dipakai warga dan tukang rongsok (5 kalimat).
