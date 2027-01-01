import * as THREE from 'three';
import { CONFIG, SEMUA_BARANG, SEMUA_TIPE, type IdBarang } from './config';
import { type Acak } from './acak';
import { Suara } from './audio/suara';
import { Dek } from './audio/dek';
import { barangPengganti, buatPesanan, jedaDatang, kurangiKesabaran, pilihLaris, pilihTipe } from './customers/aturan';
import { kenaliMaksud, pilihanJawaban, TEKS_MAKSUD, type Maksud } from './customers/jawaban';
import { Maling } from './customers/maling';
import { Pembeli } from './customers/pembeli';
import { Rongsok } from './customers/rongsok';
import { Warga } from './customers/warga';
import { Mikrofon } from './audio/mikrofon';
import { kurangDari, perIsi, satuan, Stok, Tangan, type Dus } from './economy/stok';
import { hargaPas, mulaiTawar, pilihanHarga, tawarBalik, terima, type HasilTawar } from './economy/tawar';
import { nilaiKembalian, rupiah, totalHarga, totalModal, uangDibayar } from './economy/uang';
import { Pemain } from './player/pemain';
import { Karakter } from './customers/karakter';
import { Ui, type Pilihan } from './ui/ui';
import { Dunia, titikAntre, type Calon, type Lepas, type Sasaran } from './world/denah';
import { Jalan, Kendaraan } from './world/jalan';
import { ULTRA } from './ultra/mode';

type Fase = 'awal' | 'main' | 'jeda' | 'selesai';

export class Game {
  adegan = new THREE.Scene();
  dunia = new Dunia();
  pemain = new Pemain();
  suara = new Suara();
  ui = new Ui();
  jalan = new Jalan(this.suara);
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
  private dek = new Dek();
  /** Hal yang terjadi sebentar lagi, misalnya pembeli menjawab setelah penjual selesai bicara. */
  private tunda: { t: number; f: () => void }[] = [];
  maling: Maling | null = null;
  private malingDatang = 0;
  private gumamRak = 0;
  private klaksonLalu = 0;
  laris: IdBarang[] = [];
  /** Pembeli yang masih di kendaraan. */
  diJalan: { p: Pembeli; t: number }[] = [];
  rongsok: Rongsok | null = null;
  private rongsokKe = 0;
  /** Dus yang sedang disayat atau dilipat dengan menahan E. */
  private kerja: { dus: Dus; t: number; henti: () => void } | null = null;
  private tombolKlik: 'kiri' | 'kanan' | null = null;
  private jedaSusun = 0;
  private tersusun = 0;
  antrean: Pembeli[] = [];
  pulang: Pembeli[] = [];
  stat = { dilayani: 0, pergi: 0, omzet: 0, modal: 0, salahKembalian: 0, potongan: 0, kardus: 0, utang: 0, hilang: 0 };
  sasaran: Sasaran | null = null;
  /** Diisi main.ts: meminta atau melepas kunci mouse. */
  kunciMouse: (ya: boolean) => void = () => {};
  private datangLagi = 0;
  private sinar = new THREE.Raycaster();

  constructor(public acak: Acak = Math.random) {
    this.adegan.background = new THREE.Color(0x141a38);
    this.adegan.fog = new THREE.Fog(0x141a38, 15, 42);
    this.adegan.add(this.dunia.grup, this.jalan.grup, this.pemain.kamera);
    this.pemain.kamera.add(this.suara.pendengar);
    this.sinar.far = CONFIG.pemain.jangkauan;
    this.sinar.camera = this.pemain.kamera;
    this.ui.volume = this.suara.nilaiVolume;
    this.ui.saatVolume = (v) => this.suara.volume(v);
    this.ui.saatTes = async (tulis) => {
      for (const [nama, id] of [['penjual', 'penjual_01'], ['bocah', 'bocah_01']]) {
        tulis(`Suara ${nama}: "${this.suara.teks(id)}"`);
        await this.suara.putar(id);
      }
      tulis('Tidak terdengar? Cek volume Windows dan pastikan tab ini tidak dibisukan.');
    };
    this.ui.teksIzin = () => `Balas pakai suara: ${this.mik.izin === 'ya' && this.mik.didukung ? 'nyala' : 'mati'}`;
    this.ui.saatIzin = (kembali) => {
      if (this.mik.izin === 'ya') { this.mik.aturIzin('tidak'); kembali(); } else this.mintaIzin(kembali);
    };
    this.ui.omongan = () => ({ tingkat: this.suara.tingkatOmongan, sensor: this.suara.sensor });
    this.ui.saatOmongan = (t) => this.suara.aturOmongan(t);
    this.ui.saatSensor = (ya) => this.suara.aturSensor(ya);
    this.ui.peka = this.pemain.peka;
    this.ui.saatPeka = (n) => this.pemain.aturPeka(n);
    this.ui.saatKeluar = () => this.keluar();
    this.ui.otomatis = () => this.otomatis;
    this.siapkan();
  }
  /** Dipanggil main.ts sesudah gambar siap; menu yang muncul lebih dulu bisa diklik sebelum efek Ultra selesai disusun. */
  bukaMenu() { this.ui.awal(() => this.mulai(), (ya) => this.suara.bunyiHujan(ya)); }
  /** Kembali ke menu pembuka; malam yang sedang berjalan dibuang. */
  keluar() {
    this.fase = 'awal';
    this.jalan.senyap();
    this.mik.lepas();
    this.ui.ucapan(null);
    this.ui.tutup();
    this.ui.tampilHud(false);
    this.kunciMouse(false);
    this.siapkan();
    this.bukaMenu();
  }

  private siapkan() {
    for (const p of [...this.antrean, ...this.pulang, ...this.warga]) this.buang(p);
    for (const d of this.diJalan) d.p.buang();
    this.diJalan = []; this.jalan.reset();
    this.buangRongsok(); this.rongsokKe = 0; this.kerja = null; this.tombolKlik = null;
    this.laris = pilihLaris(SEMUA_BARANG, this.acak);
    this.antrean = []; this.pulang = []; this.warga = []; this.jedaWarga = 0;
    for (const l of [...this.dunia.lepas]) this.dunia.hapusLepas(l);
    this.stok = new Stok(); this.tangan = new Tangan();
    this.waktu = 0; this.kas = CONFIG.awal.kas; this.reputasi = CONFIG.awal.reputasi;
    this.stat = { dilayani: 0, pergi: 0, omzet: 0, modal: 0, salahKembalian: 0, potongan: 0, kardus: 0, utang: 0, hilang: 0 };
    this.dek.kocok(); this.tunda = []; this.gumamRak = 0;
    if (this.maling) { this.buang(this.maling); this.maling = null; }
    this.malingDatang = CONFIG.maling.datang[0] + this.acak() * (CONFIG.maling.datang[1] - CONFIG.maling.datang[0]);
    this.datangLagi = CONFIG.pembeli.datangPertama;
    if (this.otomatis) this.gantiOtomatis(false);
    this.pemain.reset();
    this.pemain.pasangKamera();
    this.segarkan();
  }
  mulai() {
    const baru = this.fase !== 'jeda';
    if (this.fase === 'selesai') this.siapkan();
    this.suara.mulai();
    this.fase = 'main';
    this.ui.tampilHud(true);
    if (baru) this.ui.pesan(`Laris malam ini: ${this.laris.map((id) => CONFIG.barang[id].nama).join(', ')}`);
    this.tutupPanel();
  }
  jeda() {
    if (this.fase !== 'main' || this.ui.terbuka) return;
    this.fase = 'jeda';
    this.jalan.senyap();
    this.mik.lepas();
    this.ui.jeda(() => this.mulai());
  }

  private segarkan() {
    this.dunia.segarkan(this.stok);
    this.pemain.tampilkan(this.tangan.isi);
  }
  private buangRongsok() { if (this.rongsok) { this.adegan.remove(this.rongsok.gerobak); this.buang(this.rongsok); this.rongsok = null; } }
  private buang(p: Pembeli | Warga | Rongsok | Maling) { this.adegan.remove(p.karakter.grup); p.buang(); }
  get depan(): Pembeli | null { const p = this.antrean[0]; return p && !p.berjalan ? p : null; }

  // ---------- Simulasi ----------
  langkah(dt: number) {
    if (this.fase !== 'main') return;
    this.waktu += dt;
    if (!this.ui.terbuka) {
      const orang = [...this.antrean, ...this.pulang].filter((p) => p.posisi.z < 6.5).map((p) => ({ x0: p.posisi.x - 0.08, x1: p.posisi.x + 0.08, z0: p.posisi.z - 0.08, z1: p.posisi.z + 0.08 }));
      if (this.pemain.gerak(dt, [...orang, ...this.dunia.tabrak, ...(this.pemain.z > 6 ? this.jalan.halang : []), ...(this.penjaga ? [{ x0: CONFIG.otomatis.x - 0.12, x1: CONFIG.otomatis.x + 0.12, z0: CONFIG.otomatis.z - 0.1, z1: CONFIG.otomatis.z + 0.1 }] : [])])) this.suara.bunyi('langkah');
    }
    for (const x of [...this.tunda]) if ((x.t -= dt) <= 0) { this.tunda.splice(this.tunda.indexOf(x), 1); x.f(); }
    this.gumamRak -= dt;
    this.datang(dt);
    this.jagaOtomatis(dt);
    this.perbaruiPembeli(dt);
    this.perbaruiMaling(dt);
    this.perbaruiWarga(dt);
    this.perbaruiRongsok(dt);
    const orang = [...this.antrean, ...this.pulang, ...this.warga, ...(this.maling ? [this.maling] : []), ...(this.rongsok ? [this.rongsok] : [])];
    this.jalan.perbarui(dt, this.pemain.kamera, orang.some((p) => p.sedangBicara), [...orang.map((p) => p.posisi), ...(this.rongsok ? [this.rongsok.gerobak.position] : [])], this.pemain.kamera.position);
    this.dunia.ayun(dt);
    this.bidik();
    this.tahanTombol(dt);
    this.gambarHud();
    if (this.kas <= 0) this.akhiri('Kas habis', 'Uang di laci sudah tidak bersisa.');
    else if (this.reputasi <= 0) this.akhiri('Warung sepi', 'Reputasi habis. Tidak ada lagi yang mau mampir.');
    else if (this.waktu >= CONFIG.malam.durasiDetik) this.akhiri('Malam selesai', 'Subuh datang dan warung masih berdiri.');
  }

  private datang(dt: number) {
    const m = CONFIG.malam;
    for (const d of [...this.diJalan]) if ((d.t += dt) > CONFIG.jalan.batasTunggu) this.turun(d.p);
    if (this.waktu > m.durasiDetik - m.stopDatangDetik) return;
    this.datangLagi -= dt;
    if (this.datangLagi > 0) return;
    if (this.antrean.length + this.diJalan.length >= CONFIG.pembeli.maksAntre) { this.datangLagi = 3; return; }
    this.datangLagi = jedaDatang(this.waktu / m.durasiDetik, this.acak);
    const M = CONFIG.pembeli.pembukaMalam, awal = this.stat.dilayani + this.stat.pergi + this.antrean.length + this.diJalan.length < M.jumlah;
    const tipe = pilihTipe(this.acak, SEMUA_TIPE.filter((t) => (!awal || M.tipe.includes(t)) && (t !== 'keramas' || this.sisa('sampo') > 0) && (SEMUA_TIPE.indexOf(t) < 3 || !this.antrean.some((p) => p.tipe === t))));
    const D = CONFIG.pembeli.tipe[tipe];
    const pesanan = D.barang.length ? buatPesanan(tipe, this.sisa, this.acak, (id) => (this.laris.includes(id) ? CONFIG.pembeli.bobotLaris : 1) * (D.suka === id ? CONFIG.pembeli.bobotSuka : 1)) : [];
    if (!pesanan) return;
    const p = new Pembeli(tipe, pesanan, this.suara, this.acak);
    if (tipe !== 'keramas' && !p.tanpaBarang && this.acak() < CONFIG.jalan.peluangMampir) {
      const k = this.jalan.antar(tipe, (posisi) => this.turun(p, posisi));
      if (k) { this.diJalan.push({ p, t: 0 }); p.motor = k.parkir; p.jemput = k.jemput; return; }
    }
    this.masuk(p);
  }
  /** Turun dari kendaraan. Tanpa `posisi` berarti kendaraannya tertahan, jadi ia muncul berjalan kaki. */
  private turun(p: Pembeli, posisi?: THREE.Vector3) {
    const i = this.diJalan.findIndex((d) => d.p === p);
    if (i < 0) { p.jemput?.(); return; }
    this.diJalan.splice(i, 1);
    if (posisi) p.posisi.copy(posisi); else p.motor = null;
    this.masuk(p);
  }
  private masuk(p: Pembeli) {
    this.antrean.push(p);
    this.adegan.add(p.karakter.grup);
    p.tujuan = [new THREE.Vector3(Math.sign(p.posisi.x) * 0.9, 0, 6.6)];
    this.aturAntrean();
    this.suara.bunyi('lonceng');
  }
  /** Stok di mana pun dikurangi pesanan orang yang sedang antre. */
  sisa = (id: IdBarang) => this.stok.tersedia(id)
    + [...this.tangan.isi, ...this.dunia.lepas.map((l) => l.isi)].reduce((n, p) => n + (p.id === id ? satuan(p) : 0), 0)
    - [...this.antrean, ...this.diJalan.map((d) => d.p)].reduce((n, p) => n + p.pesanan.filter((x) => x === id).length, 0);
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
        p.mengobrol = true;
        const mulai = () => { p.mengobrol = false; p.ucap([this.kalimat(p, 'sapa'), ...this.kalimatPesan(p)]); };
        if (!this.otomatis && this.acak() < CONFIG.jawaban.peluangSapa) this.bilang('sapa', [], mulai); else mulai();
      }
      if (p.mengobrol) continue;
      if (!p.sedangBicara && this.antrean.every((q) => !q.sedangBicara)) this.celetuk(p, diDepan, dt);
      p.kesabaran = kurangiKesabaran(p.kesabaran, p.tipe, diDepan, dt);
      if (p.sudahPesan && !p.sedangBicara && p.kesabaran < (CONFIG.pembeli.batasOmelan[p.omelan] ?? -1)) {
        p.omelan++;
        p.ucap([this.kalimat(p, 'tunggu')]);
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
    this.pulang = this.pulang.filter((p) => { if (p.selesai) { p.jemput?.(); this.buang(p); } return !p.selesai; });
  }
  /** Satu kalimat dari naskah untuk keadaan ini, sesuai tingkat omongan pilihan pemain. */
  private kalimat(p: Pembeli | Maling, situasi: string, keadaan: string[] = []) {
    const t = p instanceof Pembeli ? p.tipe : 'maling', rekaman = t === 'maling' && this.suara.punya('maling_01') ? ['rekaman'] : [];
    return this.dek.ambil(t, situasi, this.suara.tingkatOmongan, this.acak, [...(p instanceof Pembeli && situasi !== 'ganti' ? p.pesanan : []), ...(ULTRA ? ['hujan'] : []), ...rekaman, ...keadaan]);
  }
  private kalimatPesan(p: Pembeli) { return p.situasiPesan.map((s) => this.kalimat(p, s)); }
  private nanti(t: number, f: () => void) { this.tunda.push({ t, f }); }
  /** Penjual bicara dengan rekaman; `lalu` dijalankan setelah kalimatnya selesai. */
  private bilang(situasi: string, keadaan: string[] = [], lalu: () => void = () => {}) {
    const id = this.dek.ambil('pemain', situasi, this.suara.tingkatOmongan, this.acak, keadaan);
    if (!id) return lalu();
    this.ui.ucapan(`Kamu: "${this.suara.teks(id)}"`);
    this.nanti(this.suara.bunyikan(id) + 0.15, lalu);
  }
  /** Komentar yang muncul sendiri, masing-masing sekali per pembeli. */
  private celetuk(p: Pembeli, diDepan: boolean, dt: number) {
    const C = CONFIG.pembeli, sekali = (s: string, keadaan: string[] = []) => { if (p.sudah.has(s)) return; p.sudah.add(s); p.ucap([this.kalimat(p, s, keadaan)]); };
    if (!diDepan) { if (p.kesabaran < C.batasAntre) sekali('antre'); return; }
    if (!p.sudahPesan) return;
    if (p.tipe === 'sopir' && Kendaraan.klakson > this.klaksonLalu) { this.klaksonLalu = Kendaraan.klakson; sekali('klakson'); }
    p.dipandang = this.sasaran?.jenis === 'pembeli' && this.tangan.kosong && !this.ui.terbuka ? p.dipandang + dt : 0;
    if (p.dipandang > C.dipandangDetik) sekali('dilihat');
    else if (p.kesabaran < C.batasCeloteh) sekali('celoteh');
  }
  private lepas(p: Pembeli, jenis: string, keadaan: string[] = []) {
    if (p === this.antrean[0] && this.ui.terbuka) this.tutupPanel();
    if (jenis === 'puas') { this.stat.dilayani++; p.dilayani = true; } else this.stat.pergi++;
    this.antrean.splice(this.antrean.indexOf(p), 1);
    this.pulang.push(p);
    p.ucap([this.kalimat(p, jenis, keadaan) ?? this.kalimat(p, 'kecewa')]);
    p.pergi(this.acak);
    this.aturAntrean();
  }
  private ubahReputasi(n: number) { this.reputasi = Math.max(0, Math.min(CONFIG.reputasi.maks, this.reputasi + n)); }

  // ---------- Bidikan dan aksi ----------
  bidik() {
    const orang = [...this.antrean.map((p) => p.sasaran), ...(this.rongsok?.menunggu ? [this.rongsok.sasaran] : [])];
    for (const o of orang) o.updateWorldMatrix(true, false);
    this.sinar.setFromCamera(new THREE.Vector2(0, 0), this.pemain.kamera);
    const kena = this.sinar.intersectObjects([...this.dunia.sinar, ...orang], false)[0]?.object;
    let s = (kena?.userData.sasaran as Sasaran | undefined) ?? null;
    if (s?.jenis === 'pembeli' && kena!.userData.pembeli !== this.depan) s = null;
    this.sasaran = s;
    this.dunia.sorot(s);
    this.calon = this.dunia.bidikTaruh(this.sinar, this.ui.terbuka ? null : this.tangan.akhir, this.stok);
  }
  private lengkap(p: Pembeli) { return !kurangDari(p.pesanan, this.meja).length; }

  private petunjuk(): string {
    const c = this.calon, utama = this.petunjukSasaran();
    const taruh = !c ? '' : c.muat ? 'Klik kanan: taruh di sini' : 'Tidak muat di sini';
    return [utama, taruh].filter(Boolean).join('<br>');
  }
  /** Dus yang ditunjuk: yang teratas di gudang atau yang tergeletak. */
  private dusDitunjuk(): { dus: Dus; lepas: Lepas | null } | null {
    const s = this.sasaran;
    if (s?.jenis === 'dus') { const d = this.stok.dus[s.id]; return d.length ? { dus: d[d.length - 1], lepas: null } : null; }
    return s?.jenis === 'lepas' && s.lepas.isi.jenis === 'dus' ? { dus: s.lepas.isi, lepas: s.lepas } : null;
  }
  private petunjukDus(d: Dus): string {
    const t = this.tangan, nama = CONFIG.barang[d.id].nama, renceng = perIsi(d.id) > 1;
    const persen = (lama: number) => (this.kerja?.dus === d ? ` ${Math.min(100, Math.round((this.kerja.t / lama) * 100))}%` : '');
    if (!d.buka) return `${t.kosong ? `Klik kiri: angkat dus ${nama}<br>` : ''}Tahan E: sayat lakban${persen(CONFIG.dus.sayatDetik)}`;
    if (!d.isi) return `Tahan E: lipat dus kosong${persen(CONFIG.dus.lipatDetik)}`;
    return `${t.bisaAmbil(false) ? `Klik kiri: ambil ${renceng ? 'serenceng ' : ''}${nama} (sisa ${d.isi})` : `${nama} (tangan penuh)`}${t.kosong ? '<br>E: angkat dusnya' : ''}`;
  }
  private petunjukSasaran(): string {
    const s = this.sasaran, t = this.tangan, p = this.depan;
    if (!s) return '';
    if (s.jenis === 'rak') {
      const b = CONFIG.barang[s.id], n = this.stok.rak[s.id];
      if (t.dus) {
        if (t.dus.id !== s.id) return `${b.nama}: dus yang dibawa bukan untuk rak ini`;
        if (!t.dus.buka) return 'Dus masih tersegel: taruh dulu, lalu tahan E';
        if (!t.dus.isi) return 'Dus sudah kosong: taruh, lalu tahan E untuk melipat';
        return this.stok.muat(s.id, perIsi(s.id)) ? `Tahan klik kiri: susun ${b.nama} (${n}/${b.kapasitasRak})` : `${b.nama}: rak penuh`;
      }
      if (n === 0) return `${b.nama} habis. ${b.dusGudang ? 'Buka dus di gudang' : ''}`;
      return t.bisaAmbil(b.besar) ? `Klik kiri: ${b.renceng ? 'sobek' : 'ambil'} ${b.nama} (${n})` : `${b.nama} (tangan penuh)`;
    }
    const d = this.dusDitunjuk();
    if (d && !d.lepas?.diMeja) return this.petunjukDus(d.dus);
    if (s.jenis === 'dus') return `Dus ${CONFIG.barang[s.id].nama} habis`;
    if (s.jenis === 'lepas') {
      const i = s.lepas.isi, nama = i.jenis === 'kardus' ? `${i.n} kardus lipat` : `${i.jenis === 'barang' ? '' : `${i.jenis} `}${CONFIG.barang[i.id].nama}`;
      const ambil = d ? this.petunjukDus(d.dus) : t.bisaTerima(i) ? `Klik kiri: ambil ${nama}` : `${nama} (tangan penuh)`;
      return s.lepas.diMeja && t.kosong && p && this.lengkap(p) ? `${ambil}<br>E: terima uang` : ambil;
    }
    if (s.jenis === 'rongsok') return t.kardus ? `E: jual ${t.kardus.n} kardus (${rupiah(t.kardus.n * CONFIG.dus.hargaKardus)})` : 'Tukang rongsok: bawakan kardus yang sudah dilipat';
    if (t.kardus) return 'Kardus dijual ke tukang rongsok';
    if (t.dus) return 'Tangan penuh dus';
    if (!t.kosong) return 'E: serahkan semua ke meja';
    if (p?.tanpaBarang) return p.sudahPesan ? 'E: ngobrol' : '';
    if (p && this.lengkap(p)) return p.tipe === 'utang' ? 'E: tanya pembayarannya' : p.tipe === 'judes' || p.tipe === 'qris' ? 'E: cek pembayaran QRIS' : p.tipe === 'ibu' && p.harga === null ? 'E: tawar-menawar' : 'E: terima uang';
    if (p?.tipe === 'buru' && !p.ditenangkan) return 'E: tenangkan bapak';
    return s.jenis === 'pembeli' && p ? CONFIG.pembeli.tipe[p.tipe].nama : 'Meja kasir';
  }

  /** Tombol E ditekan: disayat atau dilipat kalau menunjuk dus, selain itu aksi biasa. */
  tekanE() {
    if (this.fase !== 'main' || this.ui.terbuka) return;
    this.bidik();
    const d = this.dusDitunjuk(), p = this.depan;
    const melayani = d?.lepas?.diMeja && (!this.tangan.kosong || (p && this.lengkap(p)));
    if (!d || melayani || (d.dus.buka && d.dus.isi > 0)) return this.aksi();
    this.kerja = { dus: d.dus, t: 0, henti: d.dus.buka ? () => {} : this.suara.kertas('sayat') };
  }
  lepasE() {
    if (!this.kerja) return;
    if (!this.kerja.dus.buka) this.kerja.dus.sayat = 0; // lakban harus disayat sampai habis
    this.kerja.henti();
    this.kerja = null;
  }
  klik(tombol: 'kiri' | 'kanan') {
    this.tombolKlik = tombol;
    this.jedaSusun = CONFIG.dus.jedaSusun * 1.8;
    if (tombol === 'kiri') this.aksi(true); else this.taruh();
  }
  lepasKlik() {
    this.tombolKlik = null;
    if (this.tersusun) this.ui.pesan(`Tersusun ${this.tersusun} barang`, 'baik');
    this.tersusun = 0;
  }
  /** Pekerjaan yang berjalan selama tombol ditahan. */
  private tahanTombol(dt: number) {
    const k = this.kerja, D = CONFIG.dus;
    if (k) {
      const d = this.dusDitunjuk();
      if (this.ui.terbuka || d?.dus !== k.dus) this.lepasE();
      else {
        k.t += dt;
        if (!k.dus.buka) {
          k.dus.sayat = Math.min(1, k.t / D.sayatDetik);
          if (k.dus.sayat >= 1) { k.dus.buka = true; this.kerja = null; this.suara.kertas('buka'); }
        } else if (k.t >= D.lipatDetik) { this.kerja = null; this.lipat(d!.dus, d!.lepas); }
      }
    }
    if (!this.tombolKlik || this.ui.terbuka) return;
    this.jedaSusun -= dt;
    if (this.jedaSusun > 0) return;
    this.jedaSusun = D.jedaSusun;
    if (this.tombolKlik === 'kiri') { if (this.tangan.dus && this.sasaran?.jenis === 'rak') this.susun(this.sasaran.id); }
    else if (this.calon?.jenis === 'rak' && this.calon.muat) this.taruh();
  }
  private susun(id: IdBarang): boolean {
    if (!this.tangan.susunSatu(this.stok, id)) return false;
    this.tersusun += perIsi(id);
    this.suara.bunyi('susun');
    this.segarkan();
    return true;
  }
  /** Dus kosong menjadi selembar kardus, langsung ke tangan kalau masih muat. */
  private lipat(d: Dus, lepas: Lepas | null) {
    const kardus = { jenis: 'kardus', id: d.id, n: 1 } as const;
    if (lepas) this.dunia.hapusLepas(lepas); else this.stok.dus[d.id].pop();
    if (!this.tangan.terima(kardus)) { if (lepas) this.dunia.tambahLepas(kardus, lepas.balok.x0 + 0.215, lepas.balok.y0, lepas.balok.z0 + 0.185, lepas.diMeja); else this.dunia.taruhDiLantai(kardus, this.pemain.x, this.pemain.z); }
    this.suara.kertas('lipat');
    this.segarkan();
  }
  private perbaruiRongsok(dt: number) {
    const w = CONFIG.dus.rongsokDatang[this.rongsokKe];
    if (!this.rongsok && w !== undefined && this.waktu >= w) {
      this.rongsokKe++;
      this.rongsok = new Rongsok(this.suara);
      this.adegan.add(this.rongsok.karakter.grup, this.rongsok.gerobak);
    }
    this.rongsok?.perbarui(dt);
    if (this.rongsok?.selesai) this.buangRongsok();
  }
  private jualKardus() {
    const k = this.tangan.kardus;
    if (!k || !this.rongsok) return this.suara.bunyi('salah');
    const uang = k.n * CONFIG.dus.hargaKardus;
    this.kas += uang;
    this.stat.kardus += uang;
    this.tangan.isi = [];
    this.rongsok.terimaKardus();
    this.suara.bunyi('uang');
    this.ui.pesan(`Kardus terjual ${rupiah(uang)}`, 'baik');
  }

  /** Tombol E, atau klik kiri (klik = true). */
  aksi(klik = false) {
    if (this.fase !== 'main' || this.ui.terbuka) return;
    this.bidik();
    const s = this.sasaran, t = this.tangan, d = this.dusDitunjuk(), p = this.depan;
    if (!s) return;
    if (s.jenis === 'rak') {
      if (t.dus) { if (!this.susun(s.id)) this.suara.bunyi('salah'); }
      else if (t.ambilDariRak(this.stok, s.id) !== 'ok') { this.suara.bunyi('salah'); if (!this.stok.rak[s.id] && this.gumamRak <= 0) { this.gumamRak = 40; this.bilang('rakkosong'); } }
      else if (CONFIG.barang[s.id].renceng) this.suara.kertas('sobek');
      else this.suara.bunyi('ambil');
    } else if (!klik && s.jenis === 'lepas' && s.lepas.diMeja && (!t.kosong || (p && this.lengkap(p)))) this.aksiMeja(); // di meja, E berarti melayani
    else if (d && klik && d.dus.buka && d.dus.isi > 0) this.suara.bunyi(t.ambilDariDus(d.dus) === 'ok' ? 'ambil' : 'salah');
    else if (s.jenis === 'dus') this.suara.bunyi(t.ambilDus(this.stok, s.id) === 'ok' ? 'ambil' : 'salah');
    else if (s.jenis === 'lepas') {
      if (t.terima(s.lepas.isi)) { this.dunia.hapusLepas(s.lepas); this.suara.bunyi('ambil'); } else this.suara.bunyi('salah');
    } else if (s.jenis === 'rongsok') this.jualKardus();
    else this.aksiMeja();
    this.segarkan();
    this.gambarHud();
  }
  private aksiMeja() {
    const t = this.tangan, p = this.depan;
    if (t.dus || t.kardus) return this.suara.bunyi('salah');
    if (!t.kosong) {
      const salah = p ? t.isi.filter((x) => x.jenis !== 'barang' || !p.pesanan.includes(x.id)) : [];
      const sisa = t.isi.filter((x) => !this.dunia.taruhDiMeja(x));
      const ada = sisa.length < t.isi.length;
      t.isi = sisa;
      if (sisa.length) this.ui.pesan('Meja penuh', 'buruk');
      else if (salah.length) this.ui.pesan(`Tidak dipesan: ${salah.map((x) => CONFIG.barang[x.id].nama).join(', ')}`, 'buruk');
      if (salah.length && p?.sudahPesan) p.ucap([this.kalimat(p, 'salah', salah.map((x) => `salah${x.id}`))]);
      return this.suara.bunyi(ada ? 'taruh' : 'salah');
    }
    if (!p) return;
    if (p.mengobrol) return;
    if (p.tanpaBarang) { if (p.sudahPesan && !p.sedangBicara) this.panelObrolan(p); return; }
    if (this.lengkap(p)) {
      if (p.tipe === 'utang') this.panelUtang(p);
      else if (p.tipe === 'judes' || p.tipe === 'qris') this.panelQris(p);
      else if (p.tipe === 'ibu' && p.harga === null) this.panelTawar(p);
      else this.panelKembalian(p);
    } else if (p.tipe === 'buru' && !p.ditenangkan) this.panelTenang(p);
  }

  /** Klik kanan: menaruh barang terakhir di tempat yang ditunjuk. */
  taruh() {
    if (this.fase !== 'main' || this.ui.terbuka) return;
    this.bidik();
    const c = this.calon, t = this.tangan, p = t.akhir;
    if (!p) return;
    if (!c?.muat) return this.suara.bunyi('salah');
    if (c.jenis === 'bebas') { t.isi.pop(); this.dunia.tambahLepas(p, c.x, c.y, c.z, c.diMeja); }
    else if (c.jenis === 'rak' && p.jenis === 'dus') { this.susun(p.id); return; }
    else t.kembalikan(this.stok);
    this.suara.bunyi('taruh');
    this.segarkan();
  }
  /** Tombol Q: barang kembali ke tempat asalnya dari mana pun; kalau raknya penuh, ditaruh di lantai. */
  kembalikan() {
    if (this.fase !== 'main' || this.ui.terbuka) return;
    const t = this.tangan, p = t.akhir;
    if (!p) return;
    const nama = p.jenis === 'kardus' ? 'Kardus' : CONFIG.barang[p.id].nama, kosong = p.jenis === 'kardus' || (p.jenis === 'dus' && !p.isi);
    if (t.kembalikan(this.stok)) this.ui.pesan(`${nama} kembali ke ${p.jenis === 'dus' ? 'gudang' : CONFIG.barang[p.id].tempat}`);
    else { t.isi.pop(); this.dunia.taruhDiLantai(p, this.pemain.x, this.pemain.z); this.ui.pesan(kosong ? `${nama} ditaruh di lantai` : `Rak ${nama} penuh, jadi ditaruh di lantai`); }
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
    const daftar = pilihanJawaban({ menawar: !!p && p.tipe === 'ibu' && this.lengkap(p) && p.harga === null, baruBeli: !!this.baruBeli, kurangBarang: !!p && !this.lengkap(p), sudahSabar: !!p?.ditenangkan, galak: this.suara.tingkatOmongan !== 'sopan' && !!p && !p.tanpaBarang });
    this.bukaPanel();
    this.ui.dialog('Bilang apa?', '', daftar.map((m) => ({ teks: TEKS_MAKSUD[m], aksi: () => { this.tutupPanel(); const d = this.maling?.bisaDitangkap ? ['maling'] : p?.tipe === 'utang' ? ['utang'] : []; if (m === 'maling') { this.bilang(m, d); this.jawab(m); } else this.bilang(m, d, () => this.fase === 'main' && this.jawab(m)); } })), this.tutupPanel);
  }

  /** Reaksi pembeli terhadap maksud pemain. */
  jawab(m: Maksud, ucapan = '') {
    const J = CONFIG.jawaban, p = this.depan;
    if (m === 'maling') return this.panggilWarga();
    if (m === 'makasih' && this.baruBeli) {
      const b = this.baruBeli;
      b.dilayani = false; // hanya sekali per pembeli
      this.ubahReputasi(J.makasihReputasi);
      return b.ucap([this.kalimat(b, 'sama')]);
    }
    if (!p || !p.sudahPesan) return this.ui.pesan('Belum ada pembeli di depan kasir');
    if (Math.hypot(p.posisi.x - this.pemain.x, p.posisi.z - this.pemain.z) > J.jarakDengar) return this.ui.pesan('Pembelinya terlalu jauh untuk mendengar');
    const ubah = (n: number) => (p.kesabaran = Math.max(0.02, Math.min(1, p.kesabaran + n)));
    const kurang = kurangDari(p.pesanan, this.meja);
    if (m === 'sindir' || m === 'gas') {
      if (p.tanpaBarang) return p.ucap([this.kalimat(p, 'bingung')]);
      const ciut = this.acak() < (m === 'gas' ? J.gasCiut : J.sindirCiut);
      ubah(ciut ? (m === 'gas' ? J.gasNaik : J.sindirNaik) : m === 'gas' ? J.gasTurun : J.sindirTurun);
      if (!ciut) { this.ubahReputasi(m === 'gas' ? J.gasReputasi : J.sindirReputasi); this.ui.pesan('Pembelinya makin panas', 'buruk'); }
      else this.ui.pesan('Pembelinya ciut', 'baik');
      return p.ucap([this.kalimat(p, ciut ? 'ciut' : 'tunggu')]);
    }
    if (m === 'sabar') {
      if (p.ditenangkan) return p.ucap([this.kalimat(p, 'sabarlagi')]);
      p.ditenangkan = true;
      ubah(J.sabar);
      return p.ucap([this.kalimat(p, 'sabar')]);
    }
    if (m === 'berapa') return p.ucap(p.pesanan.length ? this.kalimatPesan(p) : [this.kalimat(p, 'berapa') ?? this.kalimat(p, 'bingung')]);
    if (m === 'ada' && kurang.length) {
      if (!p.sudahBilangAda) { p.sudahBilangAda = true; ubah(J.ada); }
      return p.ucap([this.kalimat(p, 'ada')]);
    }
    if (m === 'habis' && kurang.length) return this.barangHabis(p, kurang, ucapan);
    if (m === 'pas' && p.tipe === 'ibu' && this.lengkap(p) && p.harga === null) {
      p.tawar ??= mulaiTawar(totalHarga(p.pesanan), this.acak);
      return this.akhirTawar(p, hargaPas(p.tawar, this.acak));
    }
    p.ucap([this.kalimat(p, 'bingung')]);
  }
  private barangHabis(p: Pembeli, kurang: IdBarang[], ucapan: string) {
    const sebut: Record<IdBarang, RegExp> = { rokok: /rokok/i, sampo: /samp|shamp/i, mi: /\bmie?\b/i, minuman: /teh|minum/i, beras: /beras/i, minyak: /minyak/i, kopi: /kopi/i, telur: /telu?r/i, botolsampo: /botol/i, deterjen: /deter[gj]en|sabun/i, gas: /\bgas\b|elpiji/i, galon: /galon/i };
    const lama = [...kurang].sort((a, b) => Number(b === 'botolsampo') - Number(a === 'botolsampo')).find((id) => sebut[id].test(ucapan)) ?? kurang.find((id) => this.stok.rak[id] === 0) ?? kurang[0];
    const baru = barangPengganti(p.tipe, p.pesanan, this.sisa, this.acak);
    p.gantiBarang(lama, baru);
    if (!p.pesanan.length) {
      this.ubahReputasi(CONFIG.jawaban.batalHabisReputasi);
      return this.lepas(p, 'kecewa', ['habis']);
    }
    p.kesabaran = Math.max(0.02, p.kesabaran + CONFIG.jawaban.habis);
    p.ucap([this.kalimat(p, 'ganti', [lama]), baru && this.kalimat(p, `pesan_${baru}`)]);
  }
  private panggilWarga() {
    if (this.jedaWarga > 0) return this.ui.pesan('Warga masih jengkel dengan teriakan tadi');
    this.jedaWarga = CONFIG.jawaban.jedaWarga;
    this.suara.bunyi('kentongan');
    const ada = !!this.maling?.bisaDitangkap;
    if (ada) this.tangkap(this.maling!);
    for (let i = 0; i < CONFIG.jawaban.jumlahWarga; i++) {
      const w = new Warga(i, this.suara);
      w.adaMaling = ada;
      this.warga.push(w);
      this.adegan.add(w.karakter.grup);
    }
  }
  private perbaruiWarga(dt: number) {
    this.jedaWarga -= dt;
    for (const w of this.warga) {
      w.perbarui(dt);
      if (w.kecewa()) {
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
      p.ucap([this.kalimat(p, 'sepakat')]);
      this.panelKembalian(p);
    } else if (h.hasil === 'batal') {
      this.ubahReputasi(CONFIG.reputasi.batalTawar);
      this.ui.pesan('Ibu penawar batal membeli', 'buruk');
      this.suara.bunyi('salah');
      this.lepas(p, 'batal');
    }
  }
  private panelTawar(p: Pembeli) {
    if (!p.tawar) { p.tawar = mulaiTawar(totalHarga(p.pesanan), this.acak); p.ucap([this.kalimat(p, 'tawar')]); }
    const t = p.tawar;
    const balik = (h: number) => () => {
      const hasil = tawarBalik(t, h);
      if (hasil.hasil !== 'lanjut') return this.akhirTawar(p, hasil);
      p.ucap([this.kalimat(p, 'tawar')]);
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
    if (!p.sudah.has('harga')) {
      p.sudah.add('harga');
      const h = this.kalimat(p, 'harga');
      if (h) p.ucap([h]); else if (this.acak() < CONFIG.jawaban.peluangUang) this.bilang('uang');
    }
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
    this.serahkan(p);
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
    if (h.jenis === 'kurang') p.ucap([this.kalimat(p, 'kurang', h.selisih === -1000 ? ['seribu'] : [])]);
    this.segarkan();
  }
  /** Barang pesanan pindah dari meja ke pembeli. */
  private serahkan(p: Pembeli) { for (const id of p.pesanan) this.dunia.hapusLepas(this.dunia.diMeja.find((l) => l.isi.jenis === 'barang' && l.isi.id === id)!); }

  // ---------- Pembeli khusus ----------
  /** Pesan penjual, lalu jawaban pembeli, lalu langkah berikutnya. Kesabaran tidak habis di tengah obrolan. */
  private obrol(p: Pembeli, situasi: string, jawab: (string | null)[], lalu: () => void = () => {}) {
    this.tutupPanel();
    p.mengobrol = true;
    p.kesabaran = Math.max(p.kesabaran, 0.6);
    this.bilang(situasi, [], () => { if (!this.antrean.includes(p)) return; p.kesabaran = Math.max(p.kesabaran, 0.6); p.ucap(jawab); p.setelahBicara(() => { p.mengobrol = false; if (this.antrean.includes(p)) lalu(); }); });
  }
  private terimaReceh(uang: number, modal: number) { this.kas += uang; this.stat.omzet += uang; this.stat.modal += modal; this.suara.bunyi('uang'); }
  private panelObrolan(p: Pembeli) {
    const K = CONFIG.khusus;
    this.bukaPanel();
    if (p.tipe === 'curhat') return this.ui.dialog('Bapak ini mau curhat', '<p>Permen satu, ceritanya panjang.</p>', [
      { teks: `Dengarkan sampai selesai (reputasi +${K.reputasiCurhat})`, aksi: () => this.obrol(p, 'dengar', [this.kalimat(p, 'curhat'), this.kalimat(p, 'curhat')], () => { this.terimaReceh(K.hargaPermen, K.modalPermen); this.ubahReputasi(K.reputasiCurhat); this.lepas(p, 'puas'); }) },
      { teks: 'Maaf Pak, lagi ramai', aksi: () => this.obrol(p, 'sibuk', [], () => this.lepas(p, 'potong')) },
    ], this.tutupPanel);
    if (p.babak < 2) return this.ui.dialog('Bocah ini disuruh bapaknya', '<p>Ia lupa disuruh beli apa.</p>', [
      { teks: '"Bapak pesan apa, Dik?"', aksi: () => { const b = p.babak++; this.obrol(p, 'tanya', [this.kalimat(p, b ? 'rokok' : 'berapa')], () => { p.babak = b + 1; }); } },
    ], this.tutupPanel);
    this.ui.dialog('Ia minta rokok "buat Bapak"', '<p>Anak-anak tidak boleh beli rokok.</p>', [
      { teks: `"Nggak boleh, Dik. Ciki saja." (${rupiah(K.hargaCiki)})`, aksi: () => this.obrol(p, 'tolakrokok', [this.kalimat(p, 'ditolak'), this.kalimat(p, 'bayar')], () => { this.terimaReceh(K.hargaCiki, K.modalCiki); this.ubahReputasi(K.reputasiBocah); this.lepas(p, 'puas'); }) },
    ], this.tutupPanel);
  }
  private panelUtang(p: Pembeli) {
    const K = CONFIG.khusus, total = (p.harga ??= totalHarga(p.pesanan));
    if (!p.sudah.has('utang')) { p.sudah.add('utang'); p.ucap([this.kalimat(p, 'utang')]); }
    const tolak = () => { this.ubahReputasi(K.reputasiTolakUtang); this.lepas(p, 'ditolak'); this.ui.pesan('Barangnya masih di meja. Kembalikan ke rak.'); };
    this.bukaPanel();
    this.ui.dialog(`Mau utang ${rupiah(total)}`, `<p>Modal barangnya ${rupiah(totalModal(p.pesanan))}.</p>`, [
      { teks: '"Bayar dulu utang yang kemarin!"', aksi: () => this.obrol(p, 'tagih', [this.kalimat(p, 'tagih')], () => {
        if (this.acak() >= K.peluangLunas || !this.lengkap(p)) return tolak();
        p.uang = total; this.bayar(p, total, 0); p.ucap([this.kalimat(p, 'lunas')]);
      }) },
      { teks: `Catat dulu (reputasi +${K.reputasiUtang}, uangnya belum masuk)`, aksi: () => this.obrol(p, 'catat', [], () => {
        if (!this.lengkap(p)) return;
        this.stat.utang += total; this.stat.modal += totalModal(p.pesanan); this.serahkan(p); this.ubahReputasi(K.reputasiUtang); this.lepas(p, 'puas'); this.segarkan();
      }) },
      { teks: 'Tolak baik-baik', aksi: () => this.obrol(p, 'tolakutang', [], tolak) },
    ], this.tutupPanel);
  }
  /** Mbak judes benar-benar membayar; Mas QRIS hanya menunjukkan gambar. Pemain harus melihat HP warung. */
  private panelQris(p: Pembeli) {
    const K = CONFIG.khusus, total = (p.harga ??= totalHarga(p.pesanan)), masuk = p.tipe === 'judes';
    if (!p.sudah.has('qris')) { p.sudah.add('qris'); p.ucap([this.kalimat(p, 'qris')]); if (masuk) this.suara.ting(); }
    this.bukaPanel();
    this.ui.dialog(`Bayar QRIS ${rupiah(total)}`, `<p class="baris"><span>HP warung</span><b>${masuk ? `Masuk ${rupiah(total)}` : 'Belum ada uang masuk'}</b></p>`, [
      { teks: 'Uangnya belum masuk', aksi: () => {
        if (masuk) { p.kesabaran = Math.max(0.05, p.kesabaran + K.qrisDituduh); this.tutupPanel(); return this.bilang('cekqris', [], () => { p.ucap([this.kalimat(p, 'qris')]); }); }
        const b = p.babak++;
        if (!b) return this.obrol(p, 'cekqris', [this.kalimat(p, 'alasan')]);
        this.obrol(p, 'cekqris', [this.kalimat(p, 'ketahuan'), this.kalimat(p, 'nuduh')], () => { this.ubahReputasi(K.reputasiQrisKetahuan); this.ui.pesan('Bukti QRIS-nya palsu. Barangnya selamat di meja.', 'baik'); this.lepas(p, 'kabur'); });
      } },
      { teks: 'Terima, barang boleh dibawa', aksi: () => {
        this.tutupPanel();
        if (masuk) { p.uang = total; return this.bayar(p, total, 0); }
        const m = totalModal(p.pesanan);
        this.stat.modal += m; this.stat.hilang += m; this.serahkan(p);
        this.ui.pesan(`Bukti QRIS-nya palsu. Rugi ${rupiah(m)}`, 'buruk'); this.suara.bunyi('salah');
        this.lepas(p, 'kabur'); this.segarkan();
      } },
    ], this.tutupPanel);
  }

  // ---------- Jaga otomatis ----------
  otomatis = false;
  private penjaga: Karakter | null = null;
  private jedaJaga = 0;
  /** Penjaga pengganti melayani sendiri, jadi pemain bebas jalan keluar warung. */
  gantiOtomatis(pesan = true) {
    if (pesan && (this.fase !== 'main' || this.ui.terbuka)) return;
    this.otomatis = !this.otomatis;
    if (this.otomatis) {
      this.penjaga = new Karakter('warga', false, 0.9);
      this.penjaga.grup.position.set(CONFIG.otomatis.x, 0, CONFIG.otomatis.z);
      this.adegan.add(this.penjaga.grup);
      this.jedaJaga = CONFIG.otomatis.jedaBarang;
    } else if (this.penjaga) { this.adegan.remove(this.penjaga.grup); this.penjaga.buang(); this.penjaga = null; }
    if (pesan) this.ui.pesan(this.otomatis ? 'Jaga otomatis nyala. Kamu bebas jalan-jalan keluar.' : 'Jaga otomatis mati. Sekarang kamu yang melayani.', 'baik');
  }
  private jagaOtomatis(dt: number) {
    if (!this.otomatis || !this.penjaga) return;
    const p = this.depan, O = CONFIG.otomatis;
    this.penjaga.gerak(p?.sudahPesan ? 'melayani' : 'berdiri');
    this.penjaga.perbarui(dt, 0, 0);
    if (!p?.sudahPesan || p.mengobrol || p.sedangBicara || this.ui.terbuka || (this.jedaJaga -= dt) > 0) return;
    this.jedaJaga = O.jedaBarang;
    if (p.tanpaBarang) return this.obrolanOtomatis(p);
    const kurang = kurangDari(p.pesanan, this.meja), id = kurang[0];
    if (!id) { this.bayarOtomatis(p); this.segarkan(); return; }
    const lantai = this.dunia.lepas.find((l) => !l.diMeja && l.isi.jenis === 'barang' && l.isi.id === id), dus = [...this.stok.dus[id]].reverse().find((d) => d.isi > 0);
    if (!this.stok.rak[id] && !lantai) {
      if (!dus) return this.barangHabis(p, kurang, '');
      dus.buka = true; dus.sayat = 1;
      while (dus.isi > 0 && this.stok.muat(id, perIsi(id))) { dus.isi--; this.stok.rak[id] += perIsi(id); }
      if (!dus.isi) { this.stok.dus[id].splice(this.stok.dus[id].indexOf(dus), 1); this.dunia.taruhDiLantai({ jenis: 'kardus', id, n: 1 }, 0, -3); }
      this.jedaJaga = O.jedaDus;
      this.suara.kertas('lipat');
    } else {
      if (!this.dunia.taruhDiMeja({ jenis: 'barang', id })) { this.rapikanMeja(p); if (!this.dunia.taruhDiMeja({ jenis: 'barang', id })) return; }
      if (lantai) this.dunia.hapusLepas(lantai); else this.stok.rak[id]--;
      this.suara.bunyi('taruh');
      if (kurang.length === 1) this.jedaJaga = O.jedaBayar;
    }
    this.segarkan();
  }
  /** Barang di meja yang tidak dipesan kembali ke raknya selama muat. */
  private rapikanMeja(p: Pembeli) {
    const perlu = [...p.pesanan];
    for (const l of this.dunia.diMeja) {
      if (l.isi.jenis !== 'barang') continue;
      const { id } = l.isi, i = perlu.indexOf(id);
      if (i >= 0) { perlu.splice(i, 1); continue; }
      if (this.stok.muat(id)) { this.dunia.hapusLepas(l); this.stok.rak[id]++; }
    }
  }
  private bayarOtomatis(p: Pembeli) {
    const K = CONFIG.khusus, total = totalHarga(p.pesanan);
    if (p.tipe === 'utang') { this.ubahReputasi(K.reputasiTolakUtang); this.ui.pesan('Penjaga menolak utang'); this.lepas(p, 'ditolak'); return this.rapikanMeja({ pesanan: [] as IdBarang[] } as Pembeli); }
    if (p.tipe === 'qris') { this.ubahReputasi(K.reputasiQrisKetahuan); this.ui.pesan('Penjaga menolak bukti QRIS palsu', 'baik'); this.lepas(p, 'kabur'); return this.rapikanMeja({ pesanan: [] as IdBarang[] } as Pembeli); }
    if (p.harga === null) {
      p.harga = total;
      if (p.tipe === 'ibu') { const t = (p.tawar ??= mulaiTawar(total, this.acak)); if (t.tawaran >= totalModal(p.pesanan)) p.harga = t.tawaran; }
    }
    p.uang ||= p.tipe === 'judes' ? p.harga : uangDibayar(p.harga, this.acak);
    this.bayar(p, p.harga, p.uang - p.harga);
  }
  private obrolanOtomatis(p: Pembeli) {
    const K = CONFIG.khusus, curhat = p.tipe === 'curhat';
    p.mengobrol = true;
    p.ucap(curhat ? [this.kalimat(p, 'curhat')] : [this.kalimat(p, 'ditolak'), this.kalimat(p, 'bayar')]);
    p.setelahBicara(() => {
      p.mengobrol = false;
      if (!this.antrean.includes(p)) return;
      if (curhat) this.terimaReceh(K.hargaPermen, K.modalPermen); else this.terimaReceh(K.hargaCiki, K.modalCiki);
      this.ubahReputasi(curhat ? K.reputasiCurhat : K.reputasiBocah);
      this.lepas(p, 'puas');
    });
  }

  // ---------- Maling ----------
  private perbaruiMaling(dt: number) {
    if (!this.maling && this.waktu >= this.malingDatang) {
      this.malingDatang = Infinity;
      this.maling = new Maling(this.suara, this.acak() < 0.5 ? -1 : 1, {
        intai: () => { this.maling!.ucap([this.kalimat(this.maling!, 'intai')]); this.ui.pesan('Ada orang celingukan di teras...'); },
        ambil: () => { const n = Math.min(CONFIG.maling.jumlahMi, this.stok.rak.mi); this.stok.rak.mi -= n; if (n) this.ui.pesan('Mi di rak berkurang! Teriak maling (V)!', 'buruk'); this.segarkan(); return n; },
        lolos: () => { const n = this.maling!.bawaan, m = n * CONFIG.barang.mi.modal; this.stat.modal += m; this.stat.hilang += m; this.ui.pesan(`Maling lolos membawa ${n} mi`, 'buruk'); },
      });
      this.adegan.add(this.maling.karakter.grup);
    }
    this.maling?.perbarui(dt);
    if (this.maling?.selesai) { this.buang(this.maling); this.maling = null; }
  }
  private tangkap(m: Maling) {
    this.stok.rak.mi += m.bawaan;
    if (m.bawaan) this.ui.pesan('Mi-nya kembali ke rak', 'baik');
    m.bawaan = 0;
    this.ubahReputasi(CONFIG.maling.reputasiTangkap);
    m.ucap([this.kalimat(m, 'ketahuan'), this.kalimat(m, 'ampun'), this.kalimat(m, 'kabur'), this.kalimat(m, 'jatuh')]);
    m.kabur();
    this.segarkan();
  }

  private akhiri(judul: string, alasan: string) {
    this.fase = 'selesai';
    this.jalan.senyap();
    this.lepasE(); this.lepasKlik();
    this.mik.lepas();
    this.ui.ucapan(null);
    this.ui.tutup();
    this.kunciMouse(false);
    this.ui.tampilHud(false);
    this.kas -= CONFIG.biayaOperasional;
    if (this.stat.omzet + this.stat.kardus - this.stat.modal - CONFIG.biayaOperasional < CONFIG.suara.untungTipis) this.bilang('tutup');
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
      pesanan: p?.sudahPesan ? { nama: CONFIG.pembeli.tipe[p.tipe].nama, daftar: [...new Set(p.pesanan)].map((id) => ({ id, ada: this.meja.filter((x) => x === id).length, minta: p.pesanan.filter((x) => x === id).length })), sabar: p.kesabaran } : null,
    });
  }
}
