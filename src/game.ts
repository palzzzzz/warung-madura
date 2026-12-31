import * as THREE from 'three';
import { CONFIG, SEMUA_TIPE, type IdBarang } from './config';
import { pilih, type Acak } from './acak';
import { Suara } from './audio/suara';
import { variasi } from './audio/naskah';
import { barangPengganti, buatPesanan, jedaDatang, kurangiKesabaran, pilihTipe } from './customers/aturan';
import { kenaliMaksud, pilihanJawaban, TEKS_MAKSUD, type Maksud } from './customers/jawaban';
import { Pembeli } from './customers/pembeli';
import { Warga } from './customers/warga';
import { Mikrofon } from './audio/mikrofon';
import { Stok, Tangan } from './economy/stok';
import { hargaPas, mulaiTawar, pilihanHarga, tawarBalik, terima, type HasilTawar } from './economy/tawar';
import { nilaiKembalian, rupiah, totalHarga, totalModal, uangDibayar } from './economy/uang';
import { Pemain } from './player/pemain';
import { Ui, type Pilihan } from './ui/ui';
import { Dunia, titikAntre, type Calon, type Sasaran } from './world/denah';

type Fase = 'awal' | 'main' | 'jeda' | 'selesai';

export class Game {
  adegan = new THREE.Scene();
  dunia = new Dunia();
  pemain = new Pemain();
  suara = new Suara();
  ui = new Ui();
  fase: Fase = 'awal';
  waktu = 0;
  kas = 0;
  reputasi = 0;
  stok = new Stok();
  tangan = new Tangan();
  mik = new Mikrofon();
  warga: Warga[] = [];
  calon: Calon | null = null;
  /** Barang yang sudah ada di meja kasir. */
  get meja(): IdBarang[] { return this.dunia.diMeja.flatMap((l) => (l.isi.jenis === 'barang' ? [l.isi.id] : [])); }
  private jedaWarga = 0;
  antrean: Pembeli[] = [];
  pulang: Pembeli[] = [];
  stat = { dilayani: 0, pergi: 0, omzet: 0, modal: 0, salahKembalian: 0, potongan: 0 };
  sasaran: Sasaran | null = null;
  /** Diisi main.ts: meminta atau melepas kunci mouse. */
  kunciMouse: (ya: boolean) => void = () => {};
  private datangLagi = 0;
  private sinar = new THREE.Raycaster();

  constructor(public acak: Acak = Math.random) {
    this.adegan.background = new THREE.Color(0x141a38);
    this.adegan.fog = new THREE.Fog(0x141a38, 9, 28);
    this.adegan.add(this.dunia.grup, this.pemain.kamera);
    this.pemain.kamera.add(this.suara.pendengar);
    this.sinar.far = CONFIG.pemain.jangkauan;
    this.sinar.camera = this.pemain.kamera;
    this.ui.volume = this.suara.nilaiVolume;
    this.ui.saatVolume = (v) => this.suara.volume(v);
    this.ui.saatTes = async (tulis) => {
      tulis('Suara bapak: "Cak, cepat ya, motor saya masih nyala!"');
      await this.suara.putar('buru_sapa_1');
      tulis('Suara ibu: "Cak, langganan nih. Harga langganan, ya!"');
      await this.suara.putar('ibu_sapa_2');
      tulis('Tidak terdengar? Cek volume Windows dan pastikan tab ini tidak dibisukan.');
    };
    this.ui.teksIzin = () => `Balas pakai suara: ${this.mik.izin === 'ya' && this.mik.didukung ? 'nyala' : 'mati'}`;
    this.ui.saatIzin = (kembali) => {
      if (this.mik.izin === 'ya') { this.mik.aturIzin('tidak'); kembali(); } else this.mintaIzin(kembali);
    };
    this.siapkan();
    this.ui.awal(() => this.mulai());
  }

  private siapkan() {
    for (const p of [...this.antrean, ...this.pulang, ...this.warga]) this.buang(p);
    this.antrean = []; this.pulang = []; this.warga = []; this.jedaWarga = 0;
    for (const l of [...this.dunia.lepas]) this.dunia.hapusLepas(l);
    this.stok = new Stok(); this.tangan = new Tangan();
    this.waktu = 0; this.kas = CONFIG.awal.kas; this.reputasi = CONFIG.awal.reputasi;
    this.stat = { dilayani: 0, pergi: 0, omzet: 0, modal: 0, salahKembalian: 0, potongan: 0 };
    this.datangLagi = CONFIG.pembeli.datangPertama;
    this.pemain.reset();
    this.pemain.pasangKamera();
    this.segarkan();
  }
  mulai() {
    if (this.fase === 'selesai') this.siapkan();
    this.suara.mulai();
    this.fase = 'main';
    this.ui.tampilHud(true);
    this.tutupPanel();
  }
  jeda() {
    if (this.fase !== 'main' || this.ui.terbuka) return;
    this.fase = 'jeda';
    this.mik.lepas();
    this.ui.jeda(() => this.mulai());
  }

  private segarkan() {
    this.dunia.segarkan(this.stok);
    this.pemain.tampilkan(this.tangan.isi);
  }
  private buang(p: Pembeli | Warga) { this.adegan.remove(p.karakter.grup); p.buang(); }
  get depan(): Pembeli | null { const p = this.antrean[0]; return p && !p.berjalan ? p : null; }

  // ---------- Simulasi ----------
  langkah(dt: number) {
    if (this.fase !== 'main') return;
    this.waktu += dt;
    if (!this.ui.terbuka) {
      const orang = [...this.antrean, ...this.pulang].filter((p) => p.posisi.z < 6.5).map((p) => ({ x0: p.posisi.x - 0.08, x1: p.posisi.x + 0.08, z0: p.posisi.z - 0.08, z1: p.posisi.z + 0.08 }));
      if (this.pemain.gerak(dt, [...orang, ...this.dunia.tabrak])) this.suara.bunyi('langkah');
    }
    this.datang(dt);
    this.perbaruiPembeli(dt);
    this.perbaruiWarga(dt);
    this.dunia.ayun(dt);
    this.bidik();
    this.gambarHud();
    if (this.kas <= 0) this.akhiri('Kas habis', 'Uang di laci sudah tidak bersisa.');
    else if (this.reputasi <= 0) this.akhiri('Warung sepi', 'Reputasi habis. Tidak ada lagi yang mau mampir.');
    else if (this.waktu >= CONFIG.malam.durasiDetik) this.akhiri('Malam selesai', 'Subuh datang dan warung masih berdiri.');
  }

  private datang(dt: number) {
    const m = CONFIG.malam;
    if (this.waktu > m.durasiDetik - m.stopDatangDetik) return;
    this.datangLagi -= dt;
    if (this.datangLagi > 0) return;
    if (this.antrean.length >= CONFIG.pembeli.maksAntre) { this.datangLagi = 3; return; }
    this.datangLagi = jedaDatang(this.waktu / m.durasiDetik, this.acak);
    const tipe = pilihTipe(this.acak, SEMUA_TIPE.filter((t) => t !== 'keramas' || this.sisa('sampo') > 0));
    const pesanan = buatPesanan(tipe, this.sisa, this.acak);
    if (!pesanan) return;
    const p = new Pembeli(tipe, pesanan, this.suara, this.acak);
    this.antrean.push(p);
    this.adegan.add(p.karakter.grup);
    p.tujuan = [new THREE.Vector3(Math.sign(p.posisi.x) * 0.9, 0, 6.6)];
    this.aturAntrean();
    this.suara.bunyi('lonceng');
  }
  /** Stok di mana pun dikurangi pesanan orang yang sedang antre. */
  sisa = (id: IdBarang) => this.stok.tersedia(id)
    + [...this.tangan.isi, ...this.dunia.lepas.map((l) => l.isi)].reduce((n, p) => n + (p.id !== id ? 0 : p.jenis === 'dus' ? p.isi : 1), 0)
    - this.antrean.filter((p) => p.pesanan.includes(id)).length;
  private aturAntrean() {
    this.antrean.forEach((p, i) => {
      const t = titikAntre(i);
      if (p.tujuan.length > 1 || (p.tujuan.length && p.posisi.z > 6.7)) p.tujuan = [p.tujuan[0], t];
      else p.tujuan = p.posisi.distanceTo(t) > 0.01 ? [t] : [];
    });
  }

  private perbaruiPembeli(dt: number) {
    for (const p of this.antrean) {
      p.perbarui(dt);
      if (p.berjalan && !p.sudahPesan) continue;
      const diDepan = p === this.antrean[0];
      if (diDepan && !p.sudahPesan) {
        p.sudahPesan = true;
        p.ucap([this.kalimat(p, 'sapa'), ...p.pesanan.map((id) => `${p.tipe}_pesan_${id}`)]);
      }
      p.kesabaran = kurangiKesabaran(p.kesabaran, p.tipe, diDepan, dt);
      if (p.sudahPesan && !p.sedangBicara && p.kesabaran < (CONFIG.pembeli.batasOmelan[p.omelan] ?? -1)) {
        p.omelan++;
        p.ucap([`${p.tipe}_tunggu_${p.omelan}`]);
      }
    }
    const marah = this.antrean.filter((p) => p.kesabaran <= 0);
    for (const p of marah) {
      this.ubahReputasi(CONFIG.reputasi.pergiMarah);
      this.ui.pesan(`${CONFIG.pembeli.tipe[p.tipe].nama} pergi karena terlalu lama menunggu`, 'buruk');
      this.suara.bunyi('salah');
      this.lepas(p, 'kecewa');
    }
    for (const p of this.pulang) p.perbarui(dt);
    this.pulang = this.pulang.filter((p) => { if (p.selesai) this.buang(p); return !p.selesai; });
  }
  private kalimat(p: Pembeli, jenis: string) { return pilih(this.acak, variasi(`${p.tipe}_${jenis}_`)); }
  private lepas(p: Pembeli, jenis: string) {
    if (p === this.antrean[0] && this.ui.terbuka) this.tutupPanel();
    if (jenis === 'puas') { this.stat.dilayani++; p.dilayani = true; } else this.stat.pergi++;
    this.antrean.splice(this.antrean.indexOf(p), 1);
    this.pulang.push(p);
    p.ucap([this.kalimat(p, jenis)]);
    p.pergi(this.acak);
    this.aturAntrean();
  }
  private ubahReputasi(n: number) { this.reputasi = Math.max(0, Math.min(CONFIG.reputasi.maks, this.reputasi + n)); }

  // ---------- Bidikan dan aksi ----------
  bidik() {
    const orang = this.antrean.map((p) => p.sasaran);
    for (const o of orang) o.updateWorldMatrix(true, false);
    this.sinar.setFromCamera(new THREE.Vector2(0, 0), this.pemain.kamera);
    const kena = this.sinar.intersectObjects([...this.dunia.sinar, ...orang], false)[0]?.object;
    let s = (kena?.userData.sasaran as Sasaran | undefined) ?? null;
    if (s?.jenis === 'pembeli' && kena!.userData.pembeli !== this.depan) s = null;
    this.sasaran = s;
    this.dunia.sorot(s);
    this.calon = this.dunia.bidikTaruh(this.sinar, this.ui.terbuka ? null : this.tangan.isi[this.tangan.isi.length - 1] ?? null, this.stok);
  }
  private lengkap(p: Pembeli) { return p.pesanan.every((id) => this.meja.includes(id)); }

  private petunjuk(): string {
    const c = this.calon, utama = this.petunjukSasaran();
    const taruh = !c ? '' : c.muat ? 'Klik kanan: taruh di sini' : 'Tidak muat di sini';
    return [utama, taruh].filter(Boolean).join('<br>');
  }
  private petunjukSasaran(): string {
    const s = this.sasaran, t = this.tangan, p = this.depan;
    if (!s) return '';
    if (s.jenis === 'rak') {
      const b = CONFIG.barang[s.id], n = this.stok.rak[s.id];
      if (t.dus) return t.dus.id !== s.id ? `${b.nama}: dus yang dibawa bukan untuk rak ini` : n >= b.kapasitasRak ? `${b.nama}: rak penuh` : `Klik kiri: isi ulang ${b.nama}`;
      if (n === 0) return `${b.nama} habis. ${b.dusGudang ? 'Ambil dus di gudang' : ''}`;
      return t.bisaAmbil(b.besar) ? `Klik kiri: ambil ${b.nama} (${n})` : `${b.nama} (tangan penuh)`;
    }
    if (s.jenis === 'dus') {
      const n = this.stok.dus[s.id].length, nama = CONFIG.barang[s.id].nama;
      return n === 0 ? `Dus ${nama} habis` : t.kosong ? `Klik kiri: ambil dus ${nama} (${n})` : `Dus ${nama} (kosongkan tangan dulu)`;
    }
    if (s.jenis === 'lepas') {
      const i = s.lepas.isi, nama = `${i.jenis === 'dus' ? 'dus ' : ''}${CONFIG.barang[i.id].nama}`;
      const ambil = t.bisaAmbil(i.jenis === 'dus' || CONFIG.barang[i.id].besar) ? `Klik kiri: ambil ${nama}` : `${nama} (tangan penuh)`;
      return s.lepas.diMeja && t.kosong && p && this.lengkap(p) ? `${ambil}<br>E: terima uang` : ambil;
    }
    if (t.dus) return 'Tangan penuh dus';
    if (!t.kosong) return 'E: serahkan semua ke meja';
    if (p && this.lengkap(p)) return p.tipe === 'ibu' && p.harga === null ? 'E: tawar-menawar' : 'E: terima uang';
    if (p?.tipe === 'buru' && !p.ditenangkan) return 'E: tenangkan bapak';
    return s.jenis === 'pembeli' && p ? CONFIG.pembeli.tipe[p.tipe].nama : 'Meja kasir';
  }

  /** Tombol E, atau klik kiri (klik = true). */
  aksi(klik = false) {
    if (this.fase !== 'main' || this.ui.terbuka) return;
    this.bidik();
    const s = this.sasaran, t = this.tangan;
    if (!s) return;
    if (s.jenis === 'rak') {
      if (t.dus) {
        const n = t.isiRak(this.stok, s.id);
        if (n) { this.suara.bunyi('taruh'); this.ui.pesan(`${CONFIG.barang[s.id].nama} terisi +${n}`, 'baik'); } else this.suara.bunyi('salah');
      } else this.suara.bunyi(t.ambilDariRak(this.stok, s.id) === 'ok' ? 'ambil' : 'salah');
    } else if (s.jenis === 'dus') this.suara.bunyi(t.ambilDus(this.stok, s.id) === 'ok' ? 'ambil' : 'salah');
    else if (s.jenis === 'lepas') {
      // Di meja, E berarti melayani; mengambil lagi memakai klik kiri.
      const p = this.depan;
      if (!klik && s.lepas.diMeja && (!t.kosong || (p && this.lengkap(p)))) this.aksiMeja();
      else if (t.terima(s.lepas.isi)) { this.dunia.hapusLepas(s.lepas); this.suara.bunyi('ambil'); } else this.suara.bunyi('salah');
    } else this.aksiMeja();
    this.segarkan();
    this.gambarHud();
  }
  private aksiMeja() {
    const t = this.tangan, p = this.depan;
    if (t.dus) return this.suara.bunyi('salah');
    if (!t.kosong) {
      const salah = p ? t.isi.filter((x) => !p.pesanan.includes(x.id)) : [];
      const sisa = t.isi.filter((x) => !this.dunia.taruhDiMeja(x));
      const ada = sisa.length < t.isi.length;
      t.isi = sisa;
      if (sisa.length) this.ui.pesan('Meja penuh', 'buruk');
      else if (salah.length) this.ui.pesan(`Tidak dipesan: ${salah.map((x) => CONFIG.barang[x.id].nama).join(', ')}`, 'buruk');
      return this.suara.bunyi(ada ? 'taruh' : 'salah');
    }
    if (!p) return;
    if (this.lengkap(p)) {
      if (p.tipe === 'ibu' && p.harga === null) this.panelTawar(p);
      else this.panelKembalian(p);
    } else if (p.tipe === 'buru' && !p.ditenangkan) this.panelTenang(p);
  }

  /** Klik kanan: menaruh barang terakhir di tempat yang ditunjuk. */
  taruh() {
    if (this.fase !== 'main' || this.ui.terbuka) return;
    this.bidik();
    const c = this.calon, t = this.tangan, p = t.isi[t.isi.length - 1];
    if (!p) return;
    if (!c?.muat) return this.suara.bunyi('salah');
    if (c.jenis === 'bebas') { t.isi.pop(); this.dunia.tambahLepas(p, c.x, c.y, c.z, c.diMeja); }
    else if (c.jenis === 'rak' && p.jenis === 'dus') this.ui.pesan(`${CONFIG.barang[p.id].nama} terisi +${t.isiRak(this.stok, p.id)}`, 'baik');
    else t.kembalikan(this.stok);
    this.suara.bunyi('taruh');
    this.segarkan();
  }
  /** Tombol Q: barang kembali ke tempat asalnya dari mana pun; kalau raknya penuh, ditaruh di lantai. */
  kembalikan() {
    if (this.fase !== 'main' || this.ui.terbuka) return;
    const t = this.tangan, p = t.isi[t.isi.length - 1];
    if (!p) return;
    const nama = CONFIG.barang[p.id].nama;
    if (t.kembalikan(this.stok)) this.ui.pesan(`${nama} kembali ke ${p.jenis === 'dus' ? 'gudang' : CONFIG.barang[p.id].tempat}`);
    else { t.isi.pop(); this.dunia.taruhDiLantai(p, this.pemain.x, this.pemain.z); this.ui.pesan(`Rak ${nama} penuh, jadi ditaruh di lantai`); }
    this.suara.bunyi('taruh');
    this.segarkan();
  }

  // ---------- Bicara ke pembeli ----------
  private mintaIzin(selesai: () => void) {
    this.ui.izinSuara(this.mik.didukung, async () => {
      const boleh = await this.mik.mintaMikrofon();
      this.mik.aturIzin(boleh ? 'ya' : 'tidak');
      if (!boleh) this.ui.pesan('Mikrofon ditolak. Tekan V untuk menjawab dengan tombol.', 'buruk');
      selesai();
    }, () => { this.mik.aturIzin('tidak'); selesai(); });
  }
  /** V ditekan: mendengarkan, atau membuka pilihan tombol kalau suara tidak bisa dipakai. */
  mulaiBicara() {
    if (this.fase !== 'main' || this.mik.mendengar) return;
    if (this.mik.izin === 'belum' && !this.ui.terbuka) {
      this.fase = 'jeda'; // waktu berhenti selama membaca penjelasan
      this.bukaPanel();
      return this.mintaIzin(() => { this.fase = 'main'; this.tutupPanel(); });
    }
    if (!this.mik.didukung || this.mik.izin !== 'ya') { if (!this.ui.terbuka) this.panelJawab(); return; }
    this.suara.redupkan(true);
    this.ui.ucapan('Mendengarkan... lepas V kalau sudah', true);
    this.mik.mulai((t) => this.ui.ucapan(`Kamu: "${t}"`, true), (t, galat) => {
      this.suara.redupkan(false);
      if (this.fase !== 'main') return this.ui.ucapan(null);
      if (t) return this.dengar(t);
      if (galat && galat !== 'no-speech' && galat !== 'aborted') {
        if (galat === 'not-allowed' || galat === 'service-not-allowed') this.mik.aturIzin('tidak');
        this.ui.ucapan('Pengenalan suara gagal. Pilih jawaban dengan tombol.');
        if (!this.ui.terbuka) this.panelJawab();
      } else this.ui.ucapan('Tidak terdengar apa-apa. Tahan V selama bicara.');
    });
  }
  selesaiBicara() { this.mik.lepas(); }
  dengar(ucapan: string) {
    const m = kenaliMaksud(ucapan);
    this.ui.ucapan(m ? `Kamu: "${ucapan}"` : `Kamu: "${ucapan}" (kata kunci tidak dikenali)`);
    if (m) this.jawab(m, ucapan);
  }
  private get baruBeli() { return this.pulang.find((p) => p.dilayani && p.sejakSelesai < CONFIG.jawaban.makasihDetik) ?? null; }
  private panelJawab() {
    const p = this.depan;
    const daftar = pilihanJawaban({ menawar: !!p && p.tipe === 'ibu' && this.lengkap(p) && p.harga === null, baruBeli: !!this.baruBeli, kurangBarang: !!p && !this.lengkap(p), sudahSabar: !!p?.ditenangkan });
    this.bukaPanel();
    this.ui.dialog('Bilang apa?', '', daftar.map((m) => ({ teks: TEKS_MAKSUD[m], aksi: () => { this.tutupPanel(); void this.suara.putar(`pemain_${m}`); this.ui.ucapan(`Kamu: ${TEKS_MAKSUD[m]}`); this.jawab(m); } })), this.tutupPanel);
  }

  /** Reaksi pembeli terhadap maksud pemain. */
  jawab(m: Maksud, ucapan = '') {
    const J = CONFIG.jawaban, p = this.depan;
    if (m === 'maling') return this.panggilWarga();
    if (m === 'makasih' && this.baruBeli) {
      const b = this.baruBeli;
      b.dilayani = false; // hanya sekali per pembeli
      this.ubahReputasi(J.makasihReputasi);
      return b.ucap([`${b.tipe}_sama_1`]);
    }
    if (!p || !p.sudahPesan) return this.ui.pesan('Belum ada pembeli di depan kasir');
    if (Math.hypot(p.posisi.x - this.pemain.x, p.posisi.z - this.pemain.z) > J.jarakDengar) return this.ui.pesan('Pembelinya terlalu jauh untuk mendengar');
    const ubah = (n: number) => (p.kesabaran = Math.max(0.02, Math.min(1, p.kesabaran + n)));
    const kurang = p.pesanan.filter((id) => !this.meja.includes(id));
    if (m === 'sabar') {
      if (p.ditenangkan) return p.ucap([`${p.tipe}_sabarlagi_1`]);
      p.ditenangkan = true;
      ubah(J.sabar);
      return p.ucap([`${p.tipe}_sabar_1`]);
    }
    if (m === 'berapa') return p.ucap(p.pesanan.map((id) => `${p.tipe}_pesan_${id}`));
    if (m === 'ada' && kurang.length) {
      if (!p.sudahBilangAda) { p.sudahBilangAda = true; ubah(J.ada); }
      return p.ucap([`${p.tipe}_ada_1`]);
    }
    if (m === 'habis' && kurang.length) return this.barangHabis(p, kurang, ucapan);
    if (m === 'pas' && p.tipe === 'ibu' && this.lengkap(p) && p.harga === null) {
      p.tawar ??= mulaiTawar(totalHarga(p.pesanan), this.acak);
      return this.akhirTawar(p, hargaPas(p.tawar, this.acak));
    }
    p.ucap([`${p.tipe}_bingung_1`]);
  }
  private barangHabis(p: Pembeli, kurang: IdBarang[], ucapan: string) {
    const sebut: Record<IdBarang, RegExp> = { rokok: /rokok/i, sampo: /samp|shamp/i, mi: /\bmie?\b/i, minuman: /teh|minum/i, beras: /beras/i, minyak: /minyak/i, kopi: /kopi/i, telur: /telu?r/i, botolsampo: /botol/i, gas: /\bgas\b|elpiji/i, galon: /galon/i };
    const lama = [...kurang].sort((a, b) => Number(b === 'botolsampo') - Number(a === 'botolsampo')).find((id) => sebut[id].test(ucapan)) ?? kurang.find((id) => this.stok.rak[id] === 0) ?? kurang[0];
    const baru = barangPengganti(p.tipe, p.pesanan, this.sisa, this.acak);
    p.gantiBarang(lama, baru);
    if (!p.pesanan.length) {
      this.ubahReputasi(CONFIG.jawaban.batalHabisReputasi);
      return this.lepas(p, 'kecewa');
    }
    p.kesabaran = Math.max(0.02, p.kesabaran + CONFIG.jawaban.habis);
    p.ucap([`${p.tipe}_ganti_1`, ...(baru ? [`${p.tipe}_pesan_${baru}`] : [])]);
  }
  private panggilWarga() {
    if (this.jedaWarga > 0) return this.ui.pesan('Warga masih jengkel dengan teriakan tadi');
    this.jedaWarga = CONFIG.jawaban.jedaWarga;
    this.suara.bunyi('kentongan');
    for (let i = 0; i < CONFIG.jawaban.jumlahWarga; i++) {
      const w = new Warga(i, this.suara);
      this.warga.push(w);
      this.adegan.add(w.karakter.grup);
    }
  }
  private perbaruiWarga(dt: number) {
    this.jedaWarga -= dt;
    for (const w of this.warga) {
      w.perbarui(dt);
      if (w.kecewa()) {
        // Maling baru ada di Tahap 3, jadi untuk sekarang teriakan ini selalu salah.
        this.ubahReputasi(CONFIG.jawaban.salahTeriakMaling);
        this.ui.pesan('Warga datang, tapi tidak ada maling. Reputasi turun.', 'buruk');
      }
    }
    this.warga = this.warga.filter((w) => { if (w.selesai) this.buang(w); return !w.selesai; });
  }

  // ---------- Panel ----------
  private bukaPanel() { this.pemain.masukan = { maju: 0, kanan: 0, lari: false }; this.kunciMouse(false); }
  private tutupPanel = () => { this.ui.tutup(); this.kunciMouse(true); };

  private panelTenang(p: Pembeli) {
    const c = CONFIG.tenangkan;
    const jawab = (n: number) => () => {
      p.ditenangkan = true;
      p.kesabaran = Math.max(0.02, Math.min(1, p.kesabaran + n));
      p.ucap([n > 0 ? 'buru_tenang_1' : 'buru_tenang_2']);
      this.tutupPanel();
    };
    const d: Pilihan[] = [
      { teks: '"Siap, Pak. Langsung saya ambilkan sekarang."', aksi: jawab(c.baik) },
      { teks: '"Sebentar ya, Pak."', aksi: jawab(c.biasa) },
      { teks: '"Kalau buru-buru, kenapa tidak dari tadi, Pak?"', aksi: jawab(c.buruk) },
    ];
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(this.acak() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    this.bukaPanel();
    this.ui.dialog('Bapak ini tidak sabaran', '<p>Mau bilang apa?</p>', d, this.tutupPanel);
  }

  private akhirTawar(p: Pembeli, h: HasilTawar) {
    if (h.hasil === 'sepakat') {
      p.harga = h.harga;
      p.ucap(['ibu_sepakat_1']);
      this.panelKembalian(p);
    } else if (h.hasil === 'batal') {
      this.ubahReputasi(CONFIG.reputasi.batalTawar);
      this.ui.pesan('Ibu penawar batal membeli', 'buruk');
      this.suara.bunyi('salah');
      this.lepas(p, 'batal');
    }
  }
  private panelTawar(p: Pembeli) {
    if (!p.tawar) { p.tawar = mulaiTawar(totalHarga(p.pesanan), this.acak); p.ucap(['ibu_tawar_1']); }
    const t = p.tawar;
    const balik = (h: number) => () => {
      const hasil = tawarBalik(t, h);
      if (hasil.hasil !== 'lanjut') return this.akhirTawar(p, hasil);
      p.ucap([`ibu_tawar_${t.putaran}`]);
      this.panelTawar(p);
    };
    this.bukaPanel();
    this.ui.dialog(`Ibu menawar ${rupiah(t.tawaran)}`,
      `<p class="baris"><span>Harga asli</span><b>${rupiah(t.total)}</b></p><p class="baris"><span>Modalmu</span><b>${rupiah(totalModal(p.pesanan))}</b></p><p>Putaran ${t.putaran} dari ${CONFIG.tawar.maksPutaran}</p>`,
      [
        { teks: `Terima ${rupiah(t.tawaran)}`, aksi: () => this.akhirTawar(p, terima(t)) },
        ...pilihanHarga(t).map((h) => ({ teks: `Tawar balik ${rupiah(h)}`, aksi: balik(h) })),
        { teks: `Harga pas ${rupiah(t.total)} (bisa batal)`, aksi: () => this.akhirTawar(p, hargaPas(t, this.acak)) },
      ], this.tutupPanel);
  }

  private panelKembalian(p: Pembeli) {
    const total = (p.harga ??= totalHarga(p.pesanan));
    if (!p.uang) p.uang = uangDibayar(total, this.acak);
    p.peraga('bayar', 60);
    this.bukaPanel();
    this.ui.kembalian(total, p.uang, this.kas + p.uang, (diberi) => this.bayar(p, total, diberi), this.tutupPanel);
  }
  private bayar(p: Pembeli, total: number, diberi: number) {
    const h = nilaiKembalian(total, p.uang, diberi), R = CONFIG.reputasi;
    this.kas += h.perubahanKas;
    this.stat.omzet += h.perubahanKas;
    this.stat.modal += totalModal(p.pesanan);
    this.stat.salahKembalian -= h.selisih;
    this.stat.potongan += totalHarga(p.pesanan) - total;
    for (const id of p.pesanan) this.dunia.hapusLepas(this.dunia.diMeja.find((l) => l.isi.jenis === 'barang' && l.isi.id === id)!);
    this.suara.bunyi('uang');
    if (h.jenis === 'kurang') {
      this.ubahReputasi(R.kembalianKurang);
      this.ui.pesan(`Kembalian kurang ${rupiah(-h.selisih)}`, 'buruk');
    } else {
      this.ubahReputasi(R.puas + (p.kesabaran > R.batasCepat ? R.bonusCepat : 0));
      if (h.jenis === 'lebih') this.ui.pesan(`Kembalian kelebihan ${rupiah(h.selisih)}`, 'buruk');
      else this.ui.pesan(`Terjual ${rupiah(total)}`, 'baik');
    }
    this.lepas(p, 'puas');
    if (h.jenis === 'kurang') p.ucap([this.kalimat(p, 'kurang')]);
    this.segarkan();
  }

  private akhiri(judul: string, alasan: string) {
    this.fase = 'selesai';
    this.mik.lepas();
    this.ui.ucapan(null);
    this.ui.tutup();
    this.kunciMouse(false);
    this.ui.tampilHud(false);
    this.kas -= CONFIG.biayaOperasional;
    if (this.kas <= 0) { judul = 'Kas habis'; alasan = 'Uangnya tidak cukup untuk listrik dan sewa.'; }
    this.ui.laporan({ judul, alasan, ...this.stat, operasional: CONFIG.biayaOperasional, kas: this.kas, reputasi: this.reputasi }, () => this.mulai());
  }

  private gambarHud() {
    const m = CONFIG.malam, menit = Math.floor((m.jamMulai + ((m.jamSelesai - m.jamMulai) * this.waktu) / m.durasiDetik) * 60);
    const p = this.depan;
    this.ui.hud({
      jam: `${String(Math.floor(menit / 60) % 24).padStart(2, '0')}.${String(menit % 60).padStart(2, '0')}`,
      kas: this.kas, reputasi: this.reputasi, antre: this.antrean.length,
      petunjuk: this.petunjuk(), kena: !!this.sasaran, tangan: this.tangan.isi,
      pesanan: p?.sudahPesan ? { nama: CONFIG.pembeli.tipe[p.tipe].nama, daftar: p.pesanan.map((id) => ({ id, ada: this.meja.includes(id) })), sabar: p.kesabaran } : null,
    });
  }
}
