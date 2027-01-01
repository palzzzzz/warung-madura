# Kredit dan lisensi

## Suara sementara (`public/suara/*.mp3`)

- Dibuat dengan Piper, model `id_ID-news_tts-medium`: https://huggingface.co/rhasspy/piper-voices
- Data latih: https://github.com/s-sakti/data_indsp_news_tts, lisensi **CC BY-NC-SA 4.0 (nonkomersial)**
- Nada dan warna suaranya diubah untuk tiap tokoh dengan `alat/buat_suara_sementara.py`.
- **Ganti dengan rekaman asli sebelum game dipakai untuk hal komersial**, termasuk konten yang dimonetisasi. Cukup timpa file dengan nama id yang sama.

## Model 3D, label, dan tekstur (`public/aset/`)

- Karakter, animasi, kemasan, perabot, label, dan tekstur dibuat sendiri untuk proyek ini dengan Blender (`bpy`) dan Pillow. Tidak ada model dari pihak lain di dalam game.
- Skrip pembuatnya: `alat/blender/atlas.py`, `barang.py`, `tokoh.py`, dan `kendaraan.py`.
- Semua merek fiktif. Huruf pada label digambar dari font Windows (Impact, Arial) sebagai gambar; file fontnya tidak ikut disebarkan.

## Tekstur foto mode Ultra (`public/aset/ultra/`)

- Dari [ambientCG](https://ambientcg.com), lisensi **CC0 1.0** (bebas dipakai, termasuk komersial, tanpa wajib menyebut sumber): Asphalt026C, Concrete034, Wood066, PaintedPlaster017, Tiles074, Fabric061.
- Diubah menjadi JPG 1024 piksel; hanya diunduh kalau pemain memilih mode Ultra.

## Rekaman pembeli, penjual, dan maling (`public/suara/`, 90 kalimat)

- Dibuat pemilik proyek dengan ElevenLabs, lalu dipotong per kalimat memakai skrip di `alat/suara/`. Naskahnya di `suara/naskah-suara.csv`. Hak pakainya mengikuti paket ElevenLabs pemilik proyek.
- Whisper (lisensi MIT) hanya dipakai saat memotong, tidak ikut di dalam game.
- Suara sementara Piper sekarang hanya dipakai warga dan tukang rongsok (5 kalimat).

## Orang realistis untuk render Blender (`render/warung-realistis.blend`, tidak ikut ke game)

- Tubuh, baju, rambut, dan kulit dibuat dengan [MPFB 2.0.18](https://extensions.blender.org/add-ons/mpfb/) (MakeHuman; alatnya GPL-3.0) dan paket aset `makehuman_system_assets_cc0`, lisensi **CC0 1.0**. Logo MakeHuman di kaos dihapus.
- Alat dan asetnya disimpan di `D:/bahan-blender`, di luar repo. Tekstur foto: ambientCG (CC0), sama dengan mode Ultra.
- Perabot dan barang tambahan di `render/warung-indah.blend` (kursi plastik, tabung gas, krat, kardus, pot tanaman, AC, ban, mobil tertutup terpal, dan lainnya) dari [Poly Haven](https://polyhaven.com), lisensi **CC0 1.0**.

## Menu pembuka (`public/aset/menu/`)

- `latar.webp` dan `penjual.webp` adalah hasil render `render/warung-indah.blend` lewat `render/akhir.py`; sumbernya sama dengan bagian di atas (CC0). Penjualnya tokoh buatan, bukan foto orang sungguhan.
- `judul.woff2`: huruf [Bowlby One SC](https://fonts.google.com/specimen/Bowlby+One+SC), lisensi **SIL Open Font License 1.1** (`OFL.txt`), dipangkas ke huruf yang dipakai.
