# Warung Madura 24 Jam: brief untuk Claude Code

Buat game 3D first-person dengan Vite + Three.js + TypeScript. Pemain adalah penjual warung Madura dan bebas berjalan di dalam warung, gudang, dan teras: melayani pembeli, mengatur stok dan uang, menghadapi pembeli marah, pembeli lucu, dan maling, dalam cuaca yang berubah-ubah.

Gambar acuan gaya ada di folder `referensi/`: karakter bulat bergaya kartun, warna cerah, malam hari dengan lampu hangat.

## Aturan kerja

- Kerjakan per tahap. Berhenti dan minta persetujuanku di akhir setiap tahap.
- Mulai dengan rencana singkat, lalu tunggu persetujuanku.
- Tahap 1 hanya memakai bentuk sederhana. Jangan membuat aset bagus sebelum gameplay kusetujui.
- Semua merek produk fiktif.
- Semua angka (harga, kesabaran, peluang kejadian) ada di satu file konfigurasi supaya mudah diatur.

## Inti permainan

Satu malam = 6 menit waktu nyata.

1. Pembeli datang, antre, lalu menyebut pesanan lewat balon bicara.
2. Pemain berjalan mencari barangnya di rak, etalase, toples, renceng, kulkas, atau gudang, lalu membawanya ke meja kasir.
3. Pemain menerima uang dan memberi kembalian yang benar, atau mengecek QRIS sudah masuk atau belum.
4. Kesabaran pembeli berkurang selama menunggu. Kalau habis, ia pergi dan reputasi turun.
5. Akhir malam: laporan untung, belanja stok, dan beli upgrade.

Kalah jika kas habis atau reputasi 0. Target awal: bertahan 7 malam.

## Gerak dan mencari barang

- WASD untuk jalan, mouse untuk melihat, Shift untuk jalan cepat, E untuk ambil atau serahkan, Q untuk mengembalikan barang.
- Di HP: joystick virtual di kiri, geser layar untuk melihat, tombol besar untuk ambil.
- Barang yang ditunjuk crosshair menyala dan namanya muncul.
- Tangan membawa maksimal 3 barang kecil atau 1 barang besar (galon, gas, beras). Barang yang dibawa terlihat di tangan.
- Denah: ruang warung 5 x 4 m, gudang 3 x 3 m di belakang, teras depan. Lorong minimal 1 m supaya pemain tidak tersangkut.
- Tiap jenis barang punya tempat tetap supaya pemain bisa menghafal: rokok di etalase, sachet digantung, sembako di rak belakang, stok cadangan di gudang, galon, gas, dan kulkas di teras.
- Saat pemain meninggalkan kasir, kesabaran pembeli tetap turun dan maling lebih berani. Bunyi langkah atau toples menjadi petunjuk.
- Barang di rak bisa habis dan harus diisi ulang dari gudang.

## Barang

- Rokok dan korek (rokok hanya per bungkus)
- Minuman dingin, es teh, kopi seduh
- Beras, telur, minyak, gula, mi instan
- Sampo dan deterjen sachet, sabun
- Galon, gas 3 kg, pulsa

## Pembeli

| Tipe | Perilaku | Cara menghadapi |
|---|---|---|
| Bapak buru-buru | Kesabaran cepat habis, marah-marah | Dahulukan, atau tenangkan dengan dialog |
| Mas keramas | Datang pakai handuk, busa masih di kepala, sampo habis | Cari sampo secepatnya |
| Ibu penawar | Selalu minta kurang | Mini-game tawar-menawar |
| Bocah disuruh bapak | Lupa pesanan, menyebut petunjuk ngawur | Tebak barangnya |
| Bocah beli rokok | Mengaku disuruh orang tua | Tolak; kalau dilayani, reputasi turun |
| Tukang utang | "Catat dulu ya, Cak" | Tolak, atau catat di buku utang dan tagih nanti |
| Mas QRIS palsu | Menunjukkan bukti transfer lama | Cek notifikasi sebelum barang diberikan |
| Tukang curhat | Beli satu permen, mengobrol lama | Dengarkan sambil melayani yang lain |

Kelucuan berasal dari situasinya. Jangan mengejek logat, suku, agama, atau bentuk tubuh.

## Suara pembeli

- Setiap pembeli bersuara. Laki-laki, perempuan, anak, dan orang tua memakai suara yang berbeda.
- Pakai file audio yang dibuat sebelumnya, bukan TTS langsung di browser, supaya suaranya sama di semua perangkat.
- Minimal 4 suara: laki-laki dewasa, perempuan dewasa, anak, bapak tua. Variasikan pitch 0,95 sampai 1,05 supaya tidak terasa berulang.
- Tiap tipe pembeli punya kalimat untuk: menyapa dan memesan, menunggu, marah, puas, pergi kecewa.
- Rekam pesanan sebagai kalimat utuh per barang. Jangan menyambung potongan kata karena terdengar patah.
- Buat dulu `suara/naskah.csv` berisi kolom: id, tipe_pembeli, jenis_suara, emosi, teks. Aku yang membuat audionya, dengan nama file sesuai id.
- Selama audio belum ada, pakai bunyi gumaman pendek sebagai pengganti: nada rendah untuk laki-laki, lebih tinggi untuk perempuan, paling tinggi untuk anak.
- Suara memakai PositionalAudio, jadi terdengar pelan dari gudang dan arah pembeli bisa dikenali.
- Mulut karakter bergerak mengikuti volume suara. Balon teks tetap tampil, dan ada pengatur volume.
- Audio baru dimulai setelah pemain menekan tombol "Mulai", karena browser memblokir audio otomatis.
- Format MP3 mono 48 kbps, dimuat bertahap setelah game terbuka.

## Maling

- Peluang muncul naik saat hujan, mati lampu, atau antrean panjang.
- Ada tanda sebelum beraksi: melirik kanan-kiri, tangan masuk jaket, tidak menyebut pesanan.
- Pemain boleh menegur, tetapi salah tuduh menurunkan reputasi.
- Kalau maling mengambil barang dan kabur, pemain punya 5 detik untuk keluar mengejar dan menakutinya.
- Alat penakut: teriak "MALING!", kentongan (memanggil warga), sandal jumbo, dan celurit panjang pusaka yang terpajang di dinding.
- Celurit hanya diacungkan. Tidak ada mengenai orang, luka, atau darah. Maling kaget, menjatuhkan barang, lalu lari terbirit-birit.
- Celurit hanya bisa dipakai sekali per malam. Kalau diacungkan ke pembeli biasa, semua pembeli kabur dan reputasi turun besar.

## Cuaca acak per malam

| Cuaca | Pengaruh |
|---|---|
| Cerah | Normal |
| Gerimis | Pembeli berteduh, kopi dan mi laku |
| Hujan deras | Pembeli sedikit, atap bocor harus diberi ember, maling lebih berani |
| Badai petir | Bisa mati lampu: pakai senter atau lilin, QRIS tidak bisa |
| Panas gerah | Es dan minuman dingin cepat habis |
| Kabut | Tamu misterius lebih sering datang |

Cuaca bisa berubah di tengah malam. Hujan memakai partikel instanced dan tidak menembus atap warung.

## Kejadian khusus

- Rombongan touring datang bersamaan
- Malam final bola: antrean ramai lalu tiba-tiba kosong
- Kucing warung naik ke rak dan menjatuhkan barang
- Tengah malam: pembeli yang kakinya tidak menapak, membayar dengan uang kuno

## Tahap

1. **Gameplay**: warung dan gudang dari kotak sederhana, jalan dan ambil barang, suara gumaman pengganti, 5 barang, 3 pembeli (buru-buru, keramas, ibu penawar), uang kembalian, satu malam lengkap.
2. **Isi**: semua barang dan pembeli, stok, upgrade, buku utang, simpan progres di localStorage.
3. **Maling dan cuaca**.
4. **Grafis**: aset lewat Blender Python (`bpy`), ekspor GLB, light baking. Kirim preview kualitas rendah dulu.
5. **Bake final**: siapkan skrip yang bisa jalan di GPU Vast.ai, dengan perkiraan waktu dan perintah menyalin hasilnya.
6. **Audio dialog asli, kontrol HP, dan hosting**.

## Batas teknis

- 60 FPS di laptop biasa, minimal 30 FPS di HP.
- Unduhan awal maksimal 15 MB. Tidak ada satu file pun di atas 20 MB.
- Kompres model dengan Meshopt atau Draco, tekstur dengan KTX2.
- Barang yang berulang memakai InstancedMesh.
- Lampu bake disimpan terpisah untuk kondisi listrik menyala dan mati lampu.
- Hasil build berupa situs statis tanpa server, siap untuk Cloudflare Pages.
