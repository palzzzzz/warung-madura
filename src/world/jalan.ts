import * as THREE from 'three';
import { ambilModel, salinModel, tekstur } from '../aset';
import { Karakter, type Gerak } from '../customers/karakter';
import type { Suara } from '../audio/suara';
import type { TipePembeli } from '../config';

/** Jalan di depan warung: x sejajar jalan. Lajur dekat ke kanan (+x), lajur jauh ke kiri, sesuai lalu lintas kiri. */
const UJUNG = 34, LAJUR = [{ z: 9.65, arah: 1 }, { z: 11.75, arah: -1 }] as const;
const JARAK_AMAN = 3;
type JenisMobil = 'mobil' | 'angkot' | 'pikap' | 'motor';
const RUPA: Record<JenisMobil, { roda: [number, number][]; panjang: number; laju: [number, number] }> = {
  mobil: { roda: [[-1.2, 0.76], [1.2, 0.76]], panjang: 4, laju: [7.5, 10] },
  angkot: { roda: [[-1.15, 0.74], [1.15, 0.74]], panjang: 3.8, laju: [6, 7.5] },
  pikap: { roda: [[-1.3, 0.72], [1.25, 0.72]], panjang: 4.1, laju: [6.5, 8.5] },
  motor: { roda: [[-0.6, 0], [0.66, 0]], panjang: 1.9, laju: [7, 10.5] },
};
const acak = (a: number, b: number) => a + Math.random() * (b - a);
const salahSatu = <T>(d: readonly T[]) => d[Math.floor(Math.random() * d.length)];

const LAMPU = [...[-20, -6.4, 7.2, 20.8].map((x) => ({ x, z: 7.8, putar: 0 })), ...[-13, 0.6, 14].map((x) => ({ x, z: 13.2, putar: Math.PI }))];
/** Terang jalan di satu titik: dihitung sekali saat mulai, bukan tiap frame. */
function terang(x: number, z: number) {
  const n = LAMPU.reduce((a, l) => a + Math.exp(-((x - l.x) ** 2 + (z - l.z - (l.putar ? -1 : 1)) ** 2) / 9), 0.75 * Math.exp(-(x * x) / 30 - (z - 5) ** 2 / 9));
  return [0.34 + 0.62 * n, 0.35 + 0.52 * n, 0.42 + 0.34 * n].map((v) => Math.min(1, v));
}

function gradien(gambar: (c: CanvasRenderingContext2D) => void) {
  const k = document.createElement('canvas');
  k.width = k.height = 64;
  gambar(k.getContext('2d')!);
  return new THREE.CanvasTexture(k);
}

class Kendaraan {
  grup = new THREE.Group();
  aktif = false;
  lajur = 0;
  laju = 0;
  private penuh = 0;
  private ngetem = 0;
  private roda: THREE.Object3D[] = [];
  private pengendara: Karakter | null = null;
  suara: THREE.PositionalAudio;

  constructor(readonly jenis: JenisMobil, warna: number, bayang: THREE.Mesh, sorot: THREE.Mesh, suara: Suara, tipe: TipePembeli | 'warga' = 'warga', baju = 0) {
    const badan = salinModel(jenis), motor = jenis === 'motor', r = RUPA[jenis];
    const mewarnai = (o: THREE.Object3D) => o.traverse((c) => { if (c instanceof THREE.Mesh && (c.material as THREE.Material).name === 'cat') (c.material as THREE.MeshPhongMaterial).color.setHex(warna); });
    mewarnai(badan);
    this.grup.add(badan);
    for (const [x, z] of r.roda) for (const s of motor ? [0] : [-1, 1]) {
      const w = ambilModel(motor ? 'roda_motor' : 'roda').clone();
      w.position.set(x, motor ? 0.28 : 0.3, s * z);
      this.roda.push(w);
      this.grup.add(w);
    }
    if (motor) {
      const p = (this.pengendara = new Karakter(tipe, true, baju)), helm = salinModel('helm');
      p.gerak('duduk');
      p.grup.position.set(-0.24, 0.24, 0);
      p.grup.rotation.y = Math.PI / 2;
      mewarnai(helm);
      helm.position.set(0, 0.06, 0);
      p.tulangKepala().add(helm);
      this.grup.add(p.grup);
    }
    const b = bayang.clone(), l = sorot.clone();
    b.scale.set(r.panjang * 1.25, 1, motor ? 0.9 : 2.3);
    l.position.x = r.panjang / 2 + 1.7;
    l.scale.set(3.6, 1, motor ? 1.1 : 2.2);
    this.suara = new THREE.PositionalAudio(suara.pendengar);
    this.suara.setRefDistance(2.2);
    this.suara.setRolloffFactor(1.5);
    this.suara.setVolume(motor ? 0.3 : 0.38);
    this.suara.setLoop(true);
    this.suara.setBuffer(suara.mesin());
    this.suara.setPlaybackRate(motor ? 1.9 : jenis === 'mobil' ? 1.15 : 0.9);
    this.grup.add(b, l, this.suara);
    this.grup.visible = false;
  }
  berangkat(lajur: number) {
    const l = LAJUR[lajur], r = RUPA[this.jenis];
    this.aktif = this.grup.visible = true;
    this.lajur = lajur;
    this.penuh = this.laju = acak(...r.laju);
    // Angkot kadang ngetem di depan warung.
    this.ngetem = this.jenis === 'angkot' && lajur === 0 && Math.random() < 0.7 ? 3.5 : 0;
    this.grup.position.set(-l.arah * UJUNG, -0.06, l.z + (this.jenis === 'motor' ? acak(-0.6, 0.6) : 0));
    this.grup.rotation.y = l.arah > 0 ? 0 : Math.PI;
    if (this.suara.context.state === 'running') this.suara.play();
  }
  /** `depan`: kendaraan terdekat di depannya pada lajur yang sama. */
  perbarui(dt: number, depan: Kendaraan | null, klakson: () => void) {
    const arah = LAJUR[this.lajur].arah, p = this.grup.position;
    let mau = this.penuh;
    if (depan) {
      const celah = (depan.grup.position.x - p.x) * arah - (RUPA[depan.jenis].panjang + RUPA[this.jenis].panjang) / 2;
      if (celah < JARAK_AMAN * 2.5) mau = Math.min(mau, depan.laju * Math.max(0, (celah - 1) / JARAK_AMAN));
      if (celah < JARAK_AMAN && depan.laju < 0.3 && Math.random() < dt * 0.35) klakson();
    }
    const kePintu = 4.6 - p.x;
    if (this.ngetem > 0 && kePintu < 7) { mau = Math.min(mau, Math.max(0, kePintu * 1.3)); if (this.laju < 0.4) { mau = 0; this.ngetem -= dt; } }
    this.laju += Math.max(-14 * dt, Math.min(4 * dt, mau - this.laju));
    p.x += this.laju * arah * dt;
    for (const w of this.roda) w.rotation.z -= (this.laju * dt) / 0.29;
    this.pengendara?.perbarui(dt, 0, 0);
    if (p.x * arah > UJUNG) { this.aktif = this.grup.visible = false; if (this.suara.isPlaying) this.suara.stop(); }
  }
}

/** Orang di jalan: lewat, lari, mendorong gerobak, atau nongkrong. */
class Orang {
  k: Karakter;
  private laju = 0;
  private arah = 1;
  private jeda = 0;
  private gaya: Gerak = 'berdiri';
  private santai = acak(1, 6);
  constructor(tipe: TipePembeli | 'warga', baju: number, private cara: 'lewat' | 'diam' | 'duduk' | 'bakso', x = 0, z = 0, private hadap = 0, private gerobak: THREE.Object3D | null = null) {
    this.k = new Karakter(tipe, true, baju);
    this.k.grup.position.set(x, -0.05, z);
    this.k.grup.rotation.y = hadap;
    if (cara === 'duduk') { this.k.gerak('duduk'); this.k.grup.position.y = -0.16; }
    if (cara === 'lewat') this.mulai(x);
    if (cara === 'bakso') { this.laju = 1.05; this.jeda = 0; }
  }
  private mulai(x?: number) {
    this.arah = Math.random() < 0.5 ? 1 : -1;
    this.laju = Math.random() < 0.22 ? acak(3, 3.8) : acak(1.05, 1.5);
    this.k.grup.position.set(x ?? -this.arah * 24, -0.05, Math.random() < 0.5 ? acak(6.95, 7.2) : acak(13.35, 13.6));
  }
  perbarui(dt: number, denting: () => void) {
    const g = this.k.grup, p = g.position;
    this.jeda -= dt;
    this.santai -= dt;
    let arah = this.hadap;
    if (this.cara === 'lewat' || this.cara === 'bakso') {
      if (this.jeda > 0) {
        this.k.gerak(this.gaya);
        arah = this.gaya === 'menunjuk' || this.cara === 'bakso' ? Math.PI * (p.z < 10 ? 1 : 0) : (this.arah * Math.PI) / 2;
        if (this.cara === 'bakso' && this.santai < 0) { this.santai = 1.6; denting(); }
      } else {
        p.x += this.arah * this.laju * dt;
        arah = (this.arah * Math.PI) / 2;
        this.k.gerak(this.cara === 'bakso' ? 'dorong' : this.laju > 2.5 ? 'lari' : 'jalan', this.laju);
        if (this.cara === 'bakso') {
          if (p.x > 5.5 && p.x - this.laju * dt <= 5.5) { this.jeda = 14; this.gaya = 'berdiri'; }
          if (p.x > 26) p.x = -26 - acak(0, 20);
        } else {
          if (this.santai < 0) { this.santai = acak(4, 11); if (this.laju < 2.5 && Math.random() < 0.5) { this.jeda = acak(2, 4); this.gaya = salahSatu(['garuk', 'menunjuk', 'berdiri'] as const); } }
          if (p.x * this.arah > 25) this.mulai();
        }
      }
      if (this.gerobak) this.gerobak.position.set(p.x + 1.28, -0.05, p.z);
    } else if (this.cara === 'diam') {
      if (this.santai < 0) { this.santai = acak(2.5, 5); this.k.gerak(salahSatu(['berdiri', 'berdiri', 'menunjuk', 'garuk', 'marah'] as const)); }
    }
    g.rotation.y += Math.atan2(Math.sin(arah - g.rotation.y), Math.cos(arah - g.rotation.y)) * Math.min(1, dt * 7);
    this.k.perbarui(dt, 0, 0);
  }
}

export class Jalan {
  grup = new THREE.Group();
  private kendaraan: Kendaraan[] = [];
  private orang: Orang[] = [];
  private tunda = [0.5, 2];
  private denting: THREE.PositionalAudio;

  constructor(private suara: Suara) {
    this.latar();
    const polos = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const bayang = new THREE.Mesh(polos, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x000000, opacity: 0.55, alphaMap: gradien((c) => { const g = c.createRadialGradient(32, 32, 6, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) }));
    bayang.position.y = 0.022;
    const sorot = new THREE.Mesh(polos, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd890, opacity: 0.4, map: gradien((c) => { const g = c.createRadialGradient(8, 32, 2, 14, 32, 48); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); c.globalCompositeOperation = 'multiply'; const v = c.createLinearGradient(0, 0, 0, 64); v.addColorStop(0, '#000'); v.addColorStop(0.5, '#fff'); v.addColorStop(1, '#000'); c.fillStyle = v; c.fillRect(0, 0, 64, 64); }) }));
    sorot.position.y = 0.024;
    const buat = (j: JenisMobil, w: number, t: TipePembeli | 'warga' = 'warga', baju = 0) => this.kendaraan.push(new Kendaraan(j, w, bayang, sorot, suara, t, baju));
    buat('mobil', 0xc9ced6); buat('mobil', 0xa81f28); buat('mobil', 0x24406e);
    buat('angkot', 0x1f8f6a); buat('pikap', 0xe7e2d2);
    buat('motor', 0xd8362a, 'warga', 0.3); buat('motor', 0x2f6fd0, 'buru', 0.5); buat('motor', 0x222326, 'ibu', 0.62);
    this.grup.add(...this.kendaraan.map((k) => k.grup));

    const gerobak = ambilModel('gerobak_bakso').clone();
    this.grup.add(gerobak);
    this.orang = [
      new Orang('warga', 0.45, 'lewat', -7), new Orang('ibu', 0.55, 'lewat', 9), new Orang('buru', 0.28, 'lewat', 16),
      new Orang('buru', 0.8, 'bakso', -14, 8.25, 0, gerobak),
      // Warkop di seberang: dua duduk berhadapan, satu berdiri sambil bercerita.
      new Orang('warga', 0.15, 'duduk', -5.0, 13.6, Math.PI / 2), new Orang('buru', 0.4, 'duduk', -3.2, 13.6, -Math.PI / 2), new Orang('warga', 0.7, 'diam', -2.3, 13.5, -Math.PI * 0.6),
      // Pemilik motor mogok di depan bengkel.
      new Orang('buru', 0.12, 'diam', -8.1, 13.3, -Math.PI / 2),
    ];
    this.grup.add(...this.orang.map((o) => o.k.grup));
    this.denting = new THREE.PositionalAudio(suara.pendengar);
    this.denting.setRefDistance(2.5);
    this.denting.setVolume(0.7);
    this.denting.setBuffer(suara.ting());
    gerobak.add(this.denting);
  }

  private latar() {
    const alas = (x0: number, x1: number, z0: number, z1: number, y: number, bahan: THREE.Material, s: number) => {
      const l = x1 - x0, d = z1 - z0, g = new THREE.PlaneGeometry(l, d, Math.ceil(l), Math.ceil(d)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
      const p = g.attributes.position, uv = g.attributes.uv, w = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / s, -p.getZ(i) / s); w.set(terang(p.getX(i), p.getZ(i)), i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(w, 3));
      this.grup.add(new THREE.Mesh(g, bahan));
    };
    const beton = new THREE.MeshBasicMaterial({ map: tekstur.beton, color: 0xb9b4a8, vertexColors: true }), aspal = new THREE.MeshBasicMaterial({ map: tekstur.aspal, color: 0xc4c6d2, vertexColors: true });
    const L = 38;
    alas(-L, L, 6.2, 8, -0.05, beton, 1.3);
    alas(-L, -4.2, 2, 6.2, -0.05, beton, 1.3);
    alas(4.2, L, 2, 6.2, -0.05, beton, 1.3);
    alas(-L, L, 8, 13, -0.06, aspal, 2);
    alas(-L, L, 13, 14.8, -0.05, beton, 1.3);
    // Marka putus-putus di tengah dan bibir trotoar hitam putih.
    const strip = (n: number, jarak: number, uk: [number, number], z: number, warna: number, geser = 0) => {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(...uk).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: warna }), n), t = new THREE.Matrix4();
      for (let i = 0; i < n; i++) m.setMatrixAt(i, t.makeTranslation(-L + geser + i * jarak, -0.045, z));
      this.grup.add(m);
    };
    strip(26, 3, [1.4, 0.12], 10.65, 0xa8a596);
    for (const z of [7.98, 13.02]) { strip(38, 2, [1, 0.16], z, 0xa5a298, 0.5); strip(38, 2, [1, 0.16], z, 0x24252b, 1.5); }

    // Deretan ruko di seberang, dan tetangga di kiri kanan warung.
    const ruko = new THREE.MeshBasicMaterial({ map: tekstur.ruko, color: 0xa39ca6 });
    const muka = (x: number, z: number, dari: number, unit: number, balik: boolean) => {
      const l = unit * 4.2, g = new THREE.PlaneGeometry(l, 5.4), uv = g.attributes.uv, a = (dari * 408) / 2048, b = ((dari + unit) * 408 - 9) / 2048;
      for (let i = 0; i < uv.count; i++) uv.setX(i, a + (b - a) * uv.getX(i));
      const m = new THREE.Mesh(g, ruko);
      m.position.set(x, 2.65, z);
      if (balik) m.rotation.y = Math.PI;
      this.grup.add(m);
    };
    for (const k of [-1, 0, 1]) {
      const pusat = k * 21;
      // Dilihat dari warung, x bertambah ke kiri; jadi unit dipasang satu per satu.
      for (let i = 0; i < 5; i++) muka(pusat - 8.4 + i * 4.2, 14.8, i, 1, true);
      const kanopi = ambilModel('kanopi').clone();
      kanopi.position.set(pusat, -0.05, 14.8);
      this.grup.add(kanopi);
    }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) muka(s * (6.3 + i * 4.2), 1.98, i === 1 ? 2 : 4, 1, false);

    const taruh = (n: string, x: number, z: number, putar = 0) => { const o = ambilModel(n).clone(); o.position.set(x, -0.05, z); o.rotation.y = putar; this.grup.add(o); };
    for (const l of LAMPU) taruh('lampu_jalan', l.x, l.z, l.putar);
    taruh('meja_warkop', -4.1, 13.6, Math.PI / 2);
    taruh('bangku', -5.05, 13.6, Math.PI / 2);
    taruh('bangku', -3.15, 13.6, Math.PI / 2);
    for (const x of [1.9, 6.6, 10.2]) taruh('pot', x, 14.3);
    for (const x of [-5.2, 5.4]) taruh('pot', x, 2.6);
    const mogok = salinModel('motor');
    mogok.position.set(-8.9, -0.05, 13.4);
    mogok.rotation.set(0.12, 0.5, 0);
    for (const x of [-0.6, 0.66]) { const w = ambilModel('roda_motor').clone(); w.position.set(x, 0.28, 0); mogok.add(w); }
    this.grup.add(mogok);
  }

  /** Mematikan suara mesin saat game berhenti. */
  senyap() { for (const k of this.kendaraan) if (k.suara.isPlaying) k.suara.stop(); }
  perbarui(dt: number) {
    LAJUR.forEach((l, i) => {
      const isi = this.kendaraan.filter((k) => k.aktif && k.lajur === i).sort((a, b) => (b.grup.position.x - a.grup.position.x) * l.arah);
      isi.forEach((k, n) => k.perbarui(dt, isi[n - 1] ?? null, () => this.suara.bunyi('klakson')));
      this.tunda[i] -= dt;
      const akhir = isi[isi.length - 1];
      if (this.tunda[i] > 0 || (akhir && akhir.grup.position.x * l.arah < -UJUNG + 7)) return;
      this.tunda[i] = acak(1.2, 5);
      const siap = this.kendaraan.filter((k) => !k.aktif);
      if (siap.length) salahSatu(siap).berangkat(i);
    });
    for (const o of this.orang) o.perbarui(dt, () => { if (this.denting.context.state === 'running') { if (this.denting.isPlaying) this.denting.stop(); this.denting.play(); } });
  }
}
