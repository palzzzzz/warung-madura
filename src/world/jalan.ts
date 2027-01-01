import * as THREE from 'three';
import { ambilModel, basah, permukaan, salinModel, tekstur } from '../aset';
import { Karakter, type Gerak } from '../customers/karakter';
import type { Suara } from '../audio/suara';
import { CONFIG, LAMPU, type TipePembeli, type ModelOrang } from '../config';

/** Jalan di depan warung: x sejajar jalan. Lajur dekat ke kanan (+x), lajur jauh ke kiri, sesuai lalu lintas kiri. */
const UJUNG = 34, LAJUR = [{ z: 9.65, arah: 1 }, { z: 11.8, arah: -1 }] as const;
const JARAK_AMAN = 3, SEBERANG = 14.8;
/** Tempat motor pembeli diparkir, di trotoar sebelah teras. */
const PARKIR = { x: 2.8, z: 7.6 };
type JenisMobil = 'mobil' | 'angkot' | 'pikap' | 'truk' | 'motor' | 'matic' | 'bentor';
type Orangan = ModelOrang;
interface Rupa { roda: [number, number][]; jari: number; panjang: number; laju: [number, number]; mesin: [number, number]; klakson: number; lampu: [number, number, number]; sadel?: [number, number] }
/** roda: [x, setengah lebar]; mesin: [volume, nada]; sadel: [x, tinggi] pengendara. */
const RUPA: Record<JenisMobil, Rupa> = {
  mobil: { roda: [[-1.2, 0.76], [1.2, 0.76]], jari: 0.3, panjang: 4, laju: [7.5, 10], mesin: [0.36, 1.15], klakson: 1, lampu: [1.98, 0.68, 0.6] },
  angkot: { roda: [[-1.15, 0.74], [1.15, 0.74]], jari: 0.3, panjang: 3.8, laju: [6, 7.5], mesin: [0.4, 0.95], klakson: 1.1, lampu: [1.88, 0.68, 0.6] },
  pikap: { roda: [[-1.3, 0.72], [1.25, 0.72]], jari: 0.3, panjang: 4.1, laju: [6.5, 8.5], mesin: [0.4, 0.9], klakson: 0.95, lampu: [2.03, 0.68, 0.6] },
  truk: { roda: [[-1.7, 0.84], [1.85, 0.84]], jari: 0.4, panjang: 5.6, laju: [5, 6.5], mesin: [0.55, 0.62], klakson: 0.55, lampu: [2.74, 0.9, 0.72] },
  motor: { roda: [[-0.6, 0], [0.66, 0]], jari: 0.28, panjang: 1.9, laju: [7, 10.5], mesin: [0.3, 1.9], klakson: 1.5, lampu: [0.6, 0.95, 0.02], sadel: [-0.24, 0.24] },
  matic: { roda: [[-0.6, 0], [0.66, 0]], jari: 0.28, panjang: 1.9, laju: [6.5, 9.5], mesin: [0.24, 2.2], klakson: 1.6, lampu: [0.64, 0.98, 0.02], sadel: [-0.3, 0.3] },
  bentor: { roda: [[-1.2, 0], [0.8, 0.6]], jari: 0.28, panjang: 2.8, laju: [4.5, 5.8], mesin: [0.36, 1.6], klakson: 1.35, lampu: [1.25, 0.6, 0.36], sadel: [-0.85, 0.25] },
};
const acak = (a: number, b: number) => a + Math.random() * (b - a);
const salahSatu = <T>(d: readonly T[]) => d[Math.floor(Math.random() * d.length)];

export { LAMPU };
/** Terang jalan di satu titik: dihitung sekali saat mulai, bukan tiap frame. */
function terang(x: number, z: number) {
  const n = LAMPU.reduce((a, l) => a + Math.exp(-((x - l.x) ** 2 + (z - l.z - (l.putar ? -1 : 1)) ** 2) / 15), 0.8 * Math.exp(-(x * x) / 30 - (z - 5) ** 2 / 9) + (Math.abs(x) < 11 ? 0.55 * Math.exp(-((z - 15) ** 2) / 4) : 0));
  return [0.5 + 0.62 * n, 0.52 + 0.5 * n, 0.62 + 0.28 * n].map((v) => Math.min(1, v));
}
function gradien(gambar: (c: CanvasRenderingContext2D) => void) {
  const k = document.createElement('canvas');
  k.width = k.height = 64;
  gambar(k.getContext('2d')!);
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const bulatan = (r0: number, akhir: string) => gradien((c) => { const g = c.createRadialGradient(32, 32, r0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, akhir); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const halo = () => gradien((c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [r, v] of [[0, 255], [0.08, 215], [0.2, 120], [0.4, 58], [0.7, 18], [1, 0]]) g.addColorStop(r, `rgb(${v},${v},${v})`); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
/** Pendar lampu: satu kali gambar untuk banyak titik. */
function pendar(titik: [number, number, number][], ukuran: number, warna: number, peta: THREE.Texture) {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(titik.flat(), 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: ukuran, map: peta, color: warna, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
}
/** Yang di luar pandangan tidak digambar dan animasinya tidak dihitung. */
class Pandangan {
  private f = new THREE.Frustum();
  private m = new THREE.Matrix4();
  private b = new THREE.Sphere();
  siapkan(k: THREE.Camera) { this.f.setFromProjectionMatrix(this.m.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse)); }
  lihat(p: THREE.Vector3, r: number) { this.b.center.set(p.x, p.y + 0.9, p.z); this.b.radius = r; return this.f.intersectsSphere(this.b); }
}
interface Bersama { bayang: THREE.Mesh; sorot: THREE.Mesh; pendar: THREE.Points; suara: Suara }
/** Kunjungan ke warung. `parkir`: motor ditinggal pengendaranya sampai belanjanya selesai. */
interface Mampir { x: number; parkir: boolean; tiba: (p: THREE.Vector3) => void; tahap: 'datang' | 'diam' | 'pergi'; lama: number }

export class Kendaraan {
  grup = new THREE.Group();
  aktif = false;
  lajur = 0;
  laju = 0;
  mampir: Mampir | null = null;
  private penuh = 0;
  private ngetem = 0;
  private lajurZ = 0;
  private roda: THREE.Object3D[] = [];
  private pengendara: Karakter | null = null;
  private penumpang: Karakter | null = null;
  readonly mesin: THREE.PositionalAudio;
  private tuter: THREE.PositionalAudio;

  constructor(readonly jenis: JenisMobil, warna: number, d: Bersama, readonly tipe: Orangan = 'warga', readonly baju = 0) {
    const badan = salinModel(jenis), r = RUPA[jenis], roda2 = r.sadel !== undefined;
    const mewarnai = (o: THREE.Object3D) => o.traverse((c) => { if (c instanceof THREE.Mesh && (c.material as THREE.Material).name === 'cat') (c.material as THREE.MeshPhongMaterial).color.setHex(warna); });
    mewarnai(badan);
    this.grup.add(badan);
    for (const [x, z] of r.roda) for (const s of z ? [-1, 1] : [0]) {
      const w = ambilModel(roda2 ? 'roda_motor' : 'roda').clone();
      w.scale.multiplyScalar(r.jari / (roda2 ? 0.28 : 0.3));
      w.position.set(x, r.jari, s * z);
      this.roda.push(w);
      this.grup.add(w);
    }
    const naik = (t: Orangan, x: number, y: number, b: number) => {
      const p = new Karakter(t, true, b);
      p.gerak('duduk');
      p.grup.position.set(x, y, 0);
      p.grup.rotation.y = Math.PI / 2;
      this.grup.add(p.grup);
      return p;
    };
    if (r.sadel) {
      this.pengendara = naik(jenis === 'bentor' ? 'warga' : tipe, ...r.sadel, baju);
      const helm = salinModel('helm');
      mewarnai(helm);
      helm.position.set(0, 0.06, 0);
      this.pengendara.tulangKepala().add(helm);
    }
    if (jenis === 'bentor') this.penumpang = naik('ibu', 0.36, 0.22, 0);
    const b = d.bayang.clone(), l = d.sorot.clone(), p = d.pendar.clone();
    b.scale.set(r.panjang * 1.25, 1, roda2 && jenis !== 'bentor' ? 0.9 : 2.3);
    l.position.x = r.panjang / 2 + 2.3;
    l.scale.set(5, 1, roda2 ? 1.5 : 2.6);
    p.position.set(r.lampu[0], r.lampu[1], 0);
    p.scale.z = r.lampu[2];
    const audio = (buf: AudioBuffer, nada: number) => { const a = new THREE.PositionalAudio(d.suara.pendengar); a.panner.panningModel = 'equalpower'; a.setRefDistance(2.2); a.setRolloffFactor(1.5); a.setBuffer(buf); a.setPlaybackRate(nada); this.grup.add(a); return a; };
    this.mesin = audio(d.suara.mesin(), r.mesin[1]);
    this.mesin.setLoop(true);
    this.tuter = audio(d.suara.klakson(), r.klakson);
    this.grup.add(b, l, p);
    this.grup.visible = false;
  }
  /** Jarak dari pusat ke lampu depan. */
  get moncong() { return RUPA[this.jenis].lampu[0]; }
  get kotak() { const p = this.grup.position, l = RUPA[this.jenis].panjang / 2, d = RUPA[this.jenis].sadel && this.jenis !== 'bentor' ? 0.35 : 0.85; return { x0: p.x - l, x1: p.x + l, z0: p.z - d, z1: p.z + d }; }
  get parkir() { return !!this.mampir?.parkir && this.mampir.tahap === 'diam'; }
  berangkat(lajur: number, mampir: Mampir | null = null) {
    const l = LAJUR[lajur], r = RUPA[this.jenis];
    this.aktif = this.grup.visible = true;
    this.lajur = lajur;
    this.mampir = mampir;
    this.penuh = this.laju = acak(...r.laju);
    // Angkot kadang ngetem di depan warung.
    this.ngetem = this.jenis === 'angkot' && lajur === 0 && !mampir && Math.random() < 0.5 ? 3.5 : 0;
    this.lajurZ = l.z + (r.sadel && this.jenis !== 'bentor' ? acak(-0.5, 0.5) : 0);
    this.grup.position.set(-l.arah * UJUNG, -0.06, this.lajurZ);
    this.grup.rotation.y = l.arah > 0 ? 0 : Math.PI;
    if (this.pengendara) this.pengendara.grup.visible = true;
    if (this.penumpang) this.penumpang.grup.visible = true;
    if (this.mesin.context.state === 'running' && !this.mesin.isPlaying) this.mesin.play();
  }
  berhenti() { this.aktif = this.grup.visible = false; this.mampir = null; this.senyap(); }
  senyap() { if (this.mesin.isPlaying) this.mesin.stop(); if (this.tuter.isPlaying) this.tuter.stop(); }
  /** Jumlah klakson sejak game dibuka; sopir angkot di warung ikut kesal mendengarnya. */
  static klakson = 0;
  private klakson(redam: number) {
    Kendaraan.klakson++;
    if (this.tuter.context.state !== 'running' || this.tuter.isPlaying) return;
    this.tuter.setVolume(CONFIG.jalan.volumeKlakson * redam);
    this.tuter.play();
  }
  /** `depan`: kendaraan terdekat di depannya pada lajur yang sama. `redam` 0..1 mengecilkan suara saat pembeli bicara. */
  perbarui(dt: number, depan: Kendaraan | null, redam: number, lajurKosong: () => boolean, tampak: boolean, penyeberang: THREE.Vector3) {
    const arah = LAJUR[this.lajur].arah, p = this.grup.position, m = this.mampir, r = RUPA[this.jenis];
    let mau = this.penuh;
    if (depan) {
      const celah = (depan.grup.position.x - p.x) * arah - (RUPA[depan.jenis].panjang + r.panjang) / 2;
      if (celah < JARAK_AMAN * 2.5) mau = Math.min(mau, depan.laju * Math.max(0, (celah - 1) / JARAK_AMAN));
      if (celah < JARAK_AMAN && depan.laju < 0.3 && Math.random() < dt * CONFIG.jalan.seringKlakson) this.klakson(redam);
    }
    // Mengerem untuk pemain yang menyeberang.
    const keOrang = (penyeberang.x - p.x) * arah - r.panjang / 2;
    if (Math.abs(penyeberang.z - p.z) < 1.5 && keOrang > -0.3 && keOrang < 9) { mau = Math.min(mau, Math.max(0, (keOrang - 1.2) * 1.4)); if (this.laju < 0.3 && Math.random() < dt * CONFIG.jalan.seringKlakson) this.klakson(redam); }
    const kePintu = 4.6 - p.x;
    if (this.ngetem > 0 && kePintu < 7) { mau = Math.min(mau, Math.max(0, kePintu * 1.3)); if (this.laju < 0.4) { mau = 0; this.ngetem -= dt; } }
    let z = this.lajurZ;
    if (m) {
      const sisa = m.x - p.x;
      if (m.tahap === 'datang') {
        mau = Math.min(mau, Math.max(0.5, sisa * 1.3));
        if (sisa < 0.1) {
          m.tahap = 'diam';
          this.laju = 0;
          const turun = m.parkir ? this.pengendara! : this.penumpang;
          if (turun) turun.grup.visible = false;
          m.tiba(new THREE.Vector3(p.x - (m.parkir ? 0.2 : 0), 0, m.parkir ? p.z - 0.6 : 8.4));
        }
      } else if (m.tahap === 'diam') {
        mau = 0;
        // Motor parkir baru jalan lagi setelah pemiliknya kembali (jemput) dan lajurnya kosong.
        if (!m.parkir) m.lama -= dt;
        if (m.lama <= 0 && (!m.parkir || lajurKosong())) { m.tahap = 'pergi'; if (this.pengendara) this.pengendara.grup.visible = true; }
      }
      if (m.parkir) {
        const t = Math.max(0, Math.min(1, 1 - Math.abs(sisa) / 7));
        z += (PARKIR.z - this.lajurZ) * t * t * (3 - 2 * t);
      }
    }
    this.laju += Math.max(-14 * dt, Math.min(4 * dt, mau - this.laju));
    if (m?.tahap === 'diam') this.laju = 0;
    p.x += this.laju * arah * dt;
    // Badan sedikit menoleh saat pindah ke tepi.
    this.grup.rotation.y = (arah > 0 ? 0 : Math.PI) + (this.laju > 0.2 ? Math.atan2(p.z - z, this.laju * dt) * 0.8 : 0);
    p.z = z;
    this.mesin.setVolume((this.parkir ? 0 : r.mesin[0]) * redam);
    this.mesin.setPlaybackRate(r.mesin[1] * (0.72 + 0.045 * this.laju));
    if (tampak) {
      for (const w of this.roda) w.rotation.z -= (this.laju * dt) / r.jari;
      if (this.pengendara?.grup.visible) this.pengendara.perbarui(dt, 0, 0);
      if (this.penumpang?.grup.visible) this.penumpang.perbarui(dt, 0, 0);
    }
    if (p.x * arah > UJUNG) this.berhenti();
  }
}

/** Orang di jalan: lewat, lari, mendorong gerobak, bekerja, atau nongkrong. */
class Orang {
  k: Karakter;
  private laju = 0;
  private arah = 1;
  private jeda = 0;
  private gaya: Gerak = 'berdiri';
  private santai = acak(1, 6);
  /** Gerobak menunggu selama ada motor parkir di depannya. */
  tahan = false;
  private hutang = 0;
  private giliran = Math.random() < 0.5;
  /** `cara` selain lewat, diam, dan bakso adalah gerakan tetap, misalnya duduk atau jongkok. */
  constructor(tipe: Orangan, baju: number, private cara: 'lewat' | 'diam' | 'bakso' | 'duduk' | 'jongkok' | 'melayani', x = 0, z = 0, private hadap = 0, y = -0.05, private gerobak: THREE.Object3D | null = null) {
    this.k = new Karakter(tipe, true, baju);
    this.k.grup.position.set(x, y, z);
    this.k.grup.rotation.y = hadap;
    if (cara === 'duduk' || cara === 'jongkok' || cara === 'melayani') this.k.gerak(cara);
    if (cara === 'lewat') this.mulai(x);
    if (cara === 'bakso') this.laju = 1.05;
  }
  get posisi() { return this.k.grup.position; }
  private mulai(x?: number) {
    this.arah = Math.random() < 0.5 ? 1 : -1;
    this.laju = Math.random() < 0.22 ? acak(3, 3.8) : acak(1.05, 1.5);
    this.posisi.set(x ?? -this.arah * 24, -0.05, Math.random() < 0.6 ? acak(6.95, 7.1) : acak(13.3, 13.45));
  }
  /** Pejalan kaki di sisi warung bergeser kalau ada pembeli, gerobak, atau motor di jalurnya. */
  private menghindar(dt: number, halangan: THREE.Vector3[]) {
    const p = this.posisi, dekat = halangan.filter((h) => Math.abs(h.x - p.x) < 1.7);
    const bebas = [6.97, 6.45, 7.45].find((z) => dekat.every((h) => Math.abs(h.z - z) > 0.5)) ?? 6.45;
    p.z += Math.max(-1.1 * dt, Math.min(1.1 * dt, bebas - p.z));
  }
  perbarui(dt: number, tampak: boolean, halangan: THREE.Vector3[], denting: () => void) {
    const g = this.k.grup, p = g.position;
    this.jeda -= dt;
    this.santai -= dt;
    let arah = this.hadap;
    if (this.cara === 'lewat' || this.cara === 'bakso') {
      if (this.tahan && p.x > -9 && p.x < 2.8) { this.jeda = 0.5; this.gaya = 'berdiri'; }
      if (this.jeda > 0) {
        this.k.gerak(this.gaya);
        arah = this.gaya === 'menunjuk' || this.cara === 'bakso' ? Math.PI * (p.z < 10 ? 1 : 0) : (this.arah * Math.PI) / 2;
        if (this.cara === 'bakso' && this.santai < 0) { this.santai = 1.6; denting(); }
      } else {
        p.x += this.arah * this.laju * dt;
        if (this.cara === 'lewat' && p.z < 8) this.menghindar(dt, halangan);
        arah = (this.arah * Math.PI) / 2;
        this.k.gerak(this.cara === 'bakso' ? 'dorong' : this.laju > 2.5 ? 'lari' : 'jalan', this.laju);
        if (this.cara === 'bakso') {
          if (p.x > 6 && p.x - this.laju * dt <= 6) { this.jeda = 14; this.gaya = 'berdiri'; }
          if (p.x > 26) p.x = -26 - acak(0, 20);
        } else {
          if (this.santai < 0) { this.santai = acak(4, 11); if (this.laju < 2.5 && Math.random() < 0.5) { this.jeda = acak(2, 4); this.gaya = salahSatu(['garuk', 'menunjuk', 'berdiri'] as const); } }
          if (p.x * this.arah > 25) this.mulai();
        }
      }
      if (this.gerobak) this.gerobak.position.set(p.x + 1.28, -0.05, p.z);
    } else if (this.cara === 'diam' && this.santai < 0) { this.santai = acak(2.5, 5); this.k.gerak(salahSatu(['berdiri', 'berdiri', 'menunjuk', 'garuk'] as const)); }
    g.rotation.y += Math.atan2(Math.sin(arah - g.rotation.y), Math.cos(arah - g.rotation.y)) * Math.min(1, dt * 7);
    g.visible = tampak;
    // Orang di seberang jalan cukup digerakkan setiap dua frame.
    this.hutang += dt;
    if (tampak && (p.z < 13 || (this.giliran = !this.giliran))) { this.k.perbarui(this.hutang, 0, 0); this.hutang = 0; }
  }
}

export class Jalan {
  grup = new THREE.Group();
  readonly kendaraan: Kendaraan[] = [];
  private orang: Orang[] = [];
  /** Permukaan basah mode Ultra; disembunyikan saat memotret pantulannya. */
  readonly basah: THREE.Mesh[] = [];
  private bakso: Orang;
  private tunda = [0.5, 2];
  private denting: THREE.PositionalAudio;
  private pandangan = new Pandangan();
  private redam = 1;
  /** Kendaraan yang sudah dipesan untuk mengantar pembeli, menunggu giliran masuk jalan. */
  private pesanan: { k: Kendaraan; mampir: Mampir } | null = null;

  constructor(suara: Suara) {
    const cahaya = halo();
    this.latar(cahaya);
    const polos = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const bayang = new THREE.Mesh(polos, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x000000, opacity: 0.55, alphaMap: bulatan(6, '#000') }));
    bayang.position.y = 0.022;
    const sorot = new THREE.Mesh(polos, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe0a0, opacity: 0.95, map: gradien((c) => { const g = c.createRadialGradient(14, 32, 2, 16, 32, 46); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); c.globalCompositeOperation = 'multiply'; const v = c.createLinearGradient(0, 0, 0, 64); v.addColorStop(0, '#000'); v.addColorStop(0.5, '#fff'); v.addColorStop(1, '#000'); c.fillStyle = v; c.fillRect(0, 0, 64, 64); const u = c.createLinearGradient(0, 0, 64, 0); u.addColorStop(0, '#000'); u.addColorStop(0.2, '#fff'); c.fillStyle = u; c.fillRect(0, 0, 64, 64); }) }));
    sorot.position.y = 0.024;
    const d: Bersama = { bayang, sorot, pendar: pendar([[0, 0, 1], [0, 0, -1]], 0.75, 0xffe6b0, cahaya), suara };
    for (const [j, w, t, b] of [
      ['mobil', 0xc9ced6], ['mobil', 0xa81f28], ['mobil', 0x24406e], ['angkot', 0x1f8f6a], ['pikap', 0xe7e2d2], ['truk', 0xd9962a], ['bentor', 0x2a8fc4, 'warga', 0.55],
      ['motor', 0xd8362a, 'warga', 0.3], ['motor', 0x2f6fd0, 'buru', 0], ['motor', 0x222326, 'ibu', 0.62], ['matic', 0xe86fa4, 'ibu', 0], ['matic', 0x3fae8c, 'buru', 0.5],
    ] as [JenisMobil, number, Orangan?, number?][]) this.kendaraan.push(new Kendaraan(j, w, d, t, b));
    this.grup.add(...this.kendaraan.map((k) => k.grup));

    const gerobak = ambilModel('gerobak_bakso').clone(), P = Math.PI;
    this.grup.add(gerobak);
    this.bakso = new Orang('buru', 0.8, 'bakso', -14, 8.25, 0, -0.05, gerobak);
    this.orang = [
      this.bakso,
      new Orang('warga', 0.45, 'lewat', -7), new Orang('ibu', 0.55, 'lewat', 9), new Orang('buru', 0.28, 'lewat', 16),
      // Bengkel: montir jongkok memutar kunci, pemilik motor menunggu.
      new Orang('buru', 0.62, 'jongkok', -7.72, 15.32, -P / 2, -0.02), new Orang('buru', 0.12, 'diam', -9.7, 14.3, 0.9),
      // Warkop: penjaga di balik meja, dua tamu menghadap jalan, satu membelakangi.
      new Orang('ibu', 0.3, 'melayani', -3.8, 16.9, P, -0.02), new Orang('warga', 0.15, 'duduk', -3.3, 14.98, P, -0.13), new Orang('buru', 0.4, 'duduk', -4.7, 14.98, P, -0.13), new Orang('warga', 0.7, 'duduk', -4.1, 13.76, 0, -0.18),
      // Konter pulsa dan tambal ban.
      new Orang('warga', 0.85, 'melayani', 0.3, 16.35, P, -0.02), new Orang('ibu', 0.12, 'diam', -0.7, 14.55, 0.2),
      new Orang('warga', 0.6, 'jongkok', 3.4, 14.62, P / 2, -0.05),
      // Pos ronda: dua duduk di bale-bale, satu berdiri dekat kentongan.
      new Orang('warga', 0.35, 'duduk', 9.05, 15.1, P, -0.08), new Orang('buru', 0.7, 'duduk', 7.9, 15.1, P, -0.08), new Orang('warga', 0.5, 'diam', 6.9, 14.0, P),
    ];
    this.grup.add(...this.orang.map((o) => o.k.grup));
    // Warung digambar lebih dulu, jadi bagian jalan yang tertutup warung tidak ikut dihitung.
    this.grup.traverse((o) => { if (o instanceof THREE.Mesh && !(o.material as THREE.Material).transparent) o.renderOrder = 1; });
    this.denting = new THREE.PositionalAudio(suara.pendengar);
    this.denting.panner.panningModel = 'equalpower';
    this.denting.setRefDistance(2.5);
    this.denting.setBuffer(suara.ting());
    gerobak.add(this.denting);
  }

  /** Banyak salinan satu model dengan sekali gambar per bahan. */
  private banyak(nama: string, tempat: { x: number; z: number; putar?: number; warna?: number }[]) {
    const asal = ambilModel(nama), t = new THREE.Matrix4(), q = new THREE.Quaternion(), atas = new THREE.Vector3(0, 1, 0), w = new THREE.Color();
    asal.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const m = new THREE.InstancedMesh(o.geometry, o.material, tempat.length);
      tempat.forEach((p, i) => {
        m.setMatrixAt(i, t.compose(new THREE.Vector3(p.x, -0.05, p.z), q.setFromAxisAngle(atas, p.putar ?? 0), asal.scale));
        if (p.warna !== undefined && (o.material as THREE.Material).name === 'bakar') m.setColorAt(i, w.setHex(p.warna));
      });
      this.grup.add(m);
    });
  }
  private latar(cahaya: THREE.Texture) {
    const alas = (x0: number, x1: number, z0: number, z1: number, y: number, bahan: THREE.Material, s: number) => {
      const l = x1 - x0, d = z1 - z0, g = new THREE.PlaneGeometry(l, d, Math.ceil(l), Math.ceil(d)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
      const p = g.attributes.position, uv = g.attributes.uv, w = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / s, -p.getZ(i) / s); w.set(terang(p.getX(i), p.getZ(i)), i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(w, 3));
      const m = new THREE.Mesh(g, bahan);
      if (basah) this.basah.push(m);
      this.grup.add(m);
    };
    const terangi = (m: THREE.MeshBasicMaterial, k: number) => { m.color.multiplyScalar(k); return m; };
    const basahi = (t: 'beton' | 'aspal', warna: number, genang: number) => basah!(permukaan(t, warna) as THREE.MeshStandardMaterial, genang, t === 'beton');
    const beton = basah ? basahi('beton', 0xb8b4aa, 0.06) : terangi(new THREE.MeshBasicMaterial({ map: tekstur.beton, color: 0xc4bfb2, vertexColors: true }), 1.2), aspal = basah ? basahi('aspal', 0xffffff, 0.14) : terangi(new THREE.MeshBasicMaterial({ map: tekstur.aspal, color: 0xdcdeea, vertexColors: true }), 1.75);
    const L = 38, P = Math.PI;
    alas(-L, L, 6.2, 8, -0.05, beton, 1.3);
    alas(-L, -4.2, 2, 6.2, -0.05, beton, 1.3);
    alas(4.2, L, 2, 6.2, -0.05, beton, 1.3);
    alas(-L, L, 8, 13, -0.06, aspal, 2);
    alas(-L, L, 13, SEBERANG + 0.2, -0.05, beton, 1.3);
    // Marka putus-putus di tengah dan bibir trotoar hitam putih.
    const strip = (n: number, jarak: number, uk: [number, number], z: number, warna: number, geser = 0) => {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(...uk).rotateX(-P / 2), new THREE.MeshBasicMaterial({ color: warna }), n), t = new THREE.Matrix4();
      for (let i = 0; i < n; i++) m.setMatrixAt(i, t.makeTranslation(-L + geser + i * jarak, -0.045, z));
      this.grup.add(m);
    };
    strip(26, 3, [1.4, 0.12], 10.72, 0xd8d4c0);
    for (const z of [7.98, 13.02]) { strip(38, 2, [1, 0.16], z, 0xcfcbbd, 0.5); strip(38, 2, [1, 0.16], z, 0x24252b, 1.5); }

    // Lima bangunan utama tepat di seberang; ujung jalan dan tetangga warung lebih sederhana.
    ['bengkel', 'warkop', 'pulsa', 'tambal', 'ronda'].forEach((n, i) => { const b = ambilModel(n).clone(); b.position.set(-8.4 + i * 4.2, -0.05, SEBERANG); b.rotation.y = P; this.grup.add(b); });
    const CAT = [0xf2d9b0, 0xb9d6c4, 0xe3b8a6, 0xc3cfe2, 0xe9e2c8, 0xd0c0dc];
    const deret = [...Array(12).keys()].flatMap((i) => { const s = i % 2 ? 1 : -1, n = i >> 1; return [{ x: s * (12.6 + n * 4.25), z: SEBERANG, putar: P, warna: CAT[(i * 5 + 1) % 6], toko: (n + (s > 0 ? 1 : 0)) % 2 }, { x: s * (6.35 + n * 4.25), z: 1.98, putar: 0, warna: CAT[(i * 7 + 2) % 6], toko: n % 3 === 1 ? 1 : 0 }]; });
    this.banyak('rumah', deret.filter((d) => !d.toko));
    this.banyak('toko_tutup', deret.filter((d) => d.toko));
    this.banyak('lampu_jalan', LAMPU);
    this.banyak('pot', [2.3, -2.15, 6.2, 10.9, -10.8].map((x) => ({ x, z: 14.5 })).concat([-5.2, 5.4].map((x) => ({ x, z: 2.6 }))));
    this.grup.add(pendar(LAMPU.map((l) => [l.x, 4.5, l.z + (l.putar ? -1.03 : 1.03)]), 2.6, 0xffd890, cahaya));
  }

  senyap() { for (const k of this.kendaraan) k.senyap(); }
  /** Kendaraan dan gerobak tidak bisa ditembus pemain. */
  get halang() { const b = this.bakso.posisi; return [...this.kendaraan.filter((k) => k.aktif).map((k) => k.kotak), { x0: b.x - 0.3, x1: b.x + 2.1, z0: b.z - 0.5, z1: b.z + 0.5 }]; }
  reset() { this.pesanan = null; for (const k of this.kendaraan) if (k.mampir) k.berhenti(); }

  /**
   * Meminta kendaraan mengantar pembeli. `tiba` dipanggil saat penumpangnya turun.
   * Null kalau tidak ada yang cocok; kalau ada, hasilnya dipanggil saat pembeli kembali ke motornya.
   */
  antar(tipe: TipePembeli, tiba: (p: THREE.Vector3) => void): { jemput: () => void; parkir: { x: number; z: number } | null } | null {
    if (this.pesanan || this.kendaraan.some((k) => k.mampir && !(k.mampir.tahap === 'pergi'))) return null;
    const bx = this.bakso.posisi.x, longgar = bx > 5.5 || bx < -11;
    const cocok = this.kendaraan.filter((k) => !k.aktif && (k.jenis === 'mobil' || k.jenis === 'angkot' || (k.jenis === 'bentor' && tipe === 'ibu') || (longgar && k.tipe === tipe && !k.baju && (k.jenis === 'motor' || k.jenis === 'matic'))));
    // Motor dan becak lebih khas untuk warung, jadi didahulukan.
    const kecil = cocok.filter((k) => k.jenis !== 'mobil' && k.jenis !== 'angkot');
    if (!cocok.length) return null;
    const k = salahSatu(kecil.length && Math.random() < 0.65 ? kecil : cocok), parkir = k.jenis === 'motor' || k.jenis === 'matic';
    const mampir: Mampir = { x: parkir ? PARKIR.x : acak(-1.5, 2.5), parkir, tiba, tahap: 'datang', lama: parkir ? Infinity : 2.6 };
    this.pesanan = { k, mampir };
    return { jemput: () => { mampir.lama = 0; }, parkir: parkir ? PARKIR : null };
  }

  perbarui(dt: number, kamera: THREE.Camera, adaBicara: boolean, orang: THREE.Vector3[], pemain: THREE.Vector3) {
    this.pandangan.siapkan(kamera);
    this.redam += ((adaBicara ? CONFIG.jalan.redamSaatBicara : 1) - this.redam) * Math.min(1, dt * 7);
    this.bakso.tahan = !!this.pesanan?.mampir.parkir || this.kendaraan.some((k) => k.mampir?.parkir && k.mampir.tahap !== 'pergi');
    const bx = this.bakso.posisi.x;
    LAJUR.forEach((l, i) => {
      const isi = this.kendaraan.filter((k) => k.aktif && k.lajur === i).sort((a, b) => (b.grup.position.x - a.grup.position.x) * l.arah), diLajur = isi.filter((k) => !k.parkir);
      for (const k of isi) {
        const n = diLajur.indexOf(k), kosong = () => (bx < 0 || bx > 10) && !diLajur.some((o) => o.grup.position.x > k.grup.position.x - 14 && o.grup.position.x < k.grup.position.x + 5);
        k.perbarui(dt, n > 0 ? diLajur[n - 1] : null, this.redam, kosong, this.pandangan.lihat(k.grup.position, 3.2), pemain);
      }
      this.tunda[i] -= dt;
      const akhir = diLajur[diLajur.length - 1], pesan = i === 0 ? this.pesanan : null;
      if ((this.tunda[i] > 0 && !pesan) || (akhir && akhir.grup.position.x * l.arah < -UJUNG + 8)) return;
      if (pesan) { pesan.k.berangkat(0, pesan.mampir); this.pesanan = null; this.tunda[0] = acak(2, 5); return; }
      this.tunda[i] = acak(...CONFIG.jalan.jedaKendaraan);
      const siap = this.kendaraan.filter((k) => !k.aktif && k !== this.pesanan?.k);
      if (siap.length && this.kendaraan.filter((k) => k.aktif).length < CONFIG.jalan.maksKendaraan) salahSatu(siap).berangkat(i);
    });
    const halangan = [...orang, pemain, ...this.kendaraan.filter((k) => k.mampir?.parkir && k.grup.position.z < 8.6).map((k) => k.grup.position)];
    for (const o of this.orang) o.perbarui(dt, this.pandangan.lihat(o.posisi, 1.4), halangan, () => { if (this.denting.context.state !== 'running') return; if (this.denting.isPlaying) this.denting.stop(); this.denting.setVolume(0.7 * this.redam); this.denting.play(); });
  }
}
