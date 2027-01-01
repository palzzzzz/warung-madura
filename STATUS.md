# Status Warung Madura 24 Jam (1 Januari 2027)

1. **Jadi, disetujui:** Tahap 1, Paket A (taruh barang, suara, balas dengan V), dan Paket B (karakter, kemasan, dus).
2. **Jadi, belum ada persetujuan tertulis:** Paket C (jalan, ruko, kendaraan; `40a8bbe`), mode Ultra (`19f617b`, sekitar 3 FPS di laptop ini), skrip render Blender, dan 129 potongan suara ElevenLabs. Semua sudah di-commit.
3. **Jadi, BELUM disetujui:** pemasangan suara (`0dd694d`, WIP): 90 rekaman, 7 pembeli baru, maling, Sopan/Pedas/Kasar, sensor "tiiit". Pengguna sedang mencobanya. Sesudahnya, dipuji pengguna dan diminta commit (1 Januari 2027): rekaman lebih sering terdengar, menu pembuka (nama, Play, Settings, hujan), dan adegan Blender realistis `render/warung-indah.blend` dengan hasil 4K di `render/hasil/akhir/`.
4. **Belum, suara:** rekaman ulang ibu_penawar (perempuan), mas_keramas (laki-laki muda), tukang_utang (laki-laki); `maling_01` terbalik artinya; kalimat pesanan belum direkam; minimal 8 variasi per situasi (Paket D).
5. **Belum, isi dan kejadian:** celurit, kentongan, lempar sandal, mati lampu, cuaca acak, kejadian khusus, simpan progres, target 7 malam, karakter realistis Ultra (baru usulan).
6. **Belum, Paket E dan akhir:** harga sendiri, kulakan lewat HP, tata warung, naik level, pegawai, listrik dan sewa, rating, misi harian; lalu kontrol HP dan hosting.
7. **Aturan kerja:** satu paket, berurutan. Selesai satu paket: berhenti, kirim screenshot dari sudut pandang pemain, tunggu persetujuan. Commit hanya setelah disetujui atau diminta; `.env` dan rahasia tidak boleh ikut.
8. **Aturan teknis:** Ringan 60 FPS di laptop, resolusi minimal 85%, unduhan awal maksimal 15 MB (sekarang 10,8), tidak ada file di atas 20 MB, situs statis, semua angka di `src/config.ts`.
9. **Aturan isi:** tidak ada kotak polos, barang dikenali dari 2 m, semua merek fiktif. Jangan menghina logat, suku, agama, ras, fisik, disabilitas; anak tidak berkata kasar dan tidak dimaki; celurit hanya diacungkan, tanpa luka atau darah.
10. **Aturan suara:** satu karakter satu suara. Yang belum ada atau salah kelamin memakai gumaman dan balon teks. File baru `public/suara/<id>.mp3` langsung terpakai setelah halaman dimuat ulang.

## Permintaan baru (1 Januari 2027)

- **Jadi, disetujui untuk dikirim:** gambar sesuai pandangan, Ultra lebih ringan, hujan hanya di area jalan, sensitivitas mouse, tombol keluar ke menu, jaga otomatis (B), dan jalan kaki keluar warung.
- **Diminta, belum dikerjakan:** (1) tata letak bebas: rak, kulkas, meja kasir, tempat duduk, gudang, yang memengaruhi alur pembeli; (2) reputasi dari ketepatan harga, kelengkapan, kecepatan, kebersihan, dan kepuasan; (3) ekonomi hidup: harga distributor harian, tren, selera dan anggaran pembeli, pesaing. Semuanya butuh simpan progres antar malam.
- Situs: https://warung-madura-snowy.vercel.app/ ikut berubah setiap ada kiriman ke `main` di GitHub.
