import * as THREE from 'three';
import { CONFIG, SEMUA_BARANG, type IdBarang } from '../config';
import type { Pegangan, Stok } from '../economy/stok';
import { balokDi, cariTempat, cobaTaruh, type Balok, type Ukuran } from './taruh';
import type { Kotak } from './tabrakan';

export type Sasaran =
  | { jenis: 'rak'; id: IdBarang }
  | { jenis: 'dus'; id: IdBarang }
  | { jenis: 'meja' }
  | { jenis: 'lepas'; lepas: Lepas }
  | { jenis: 'pembeli' };

/** Barang yang tergeletak di meja, lantai, atau permukaan lain. */
export interface Lepas { isi: Pegangan; model: THREE.Object3D; kotak: THREE.Mesh; balok: Balok; diMeja: boolean }
/** Tempat yang sedang ditunjuk untuk menaruh barang di tangan. */
export type Calon = { jenis: 'rak' | 'gudang'; muat: boolean; x: number; y: number; z: number } | { jenis: 'bebas'; muat: boolean; x: number; y: number; z: number; diMeja: boolean };

const WARNA: Record<IdBarang, number> = { rokok: 0xd8342b, sampo: 0x35b6e8, mi: 0xffb21e, minuman: 0x9a4b1c, beras: 0xf3ead2 };
const UKURAN: Record<IdBarang, [number, number, number]> = {
  rokok: [0.1, 0.14, 0.05], sampo: [0.09, 0.14, 0.02], mi: [0.16, 0.18, 0.06], minuman: [0.09, 0.26, 0.09], beras: [0.55, 0.24, 0.36],
};
const bahan = (warna: number) => new THREE.MeshLambertMaterial({ color: warna });

export function modelBarang(id: IdBarang) {
  return new THREE.Mesh(id === 'minuman' ? new THREE.CylinderGeometry(0.035, 0.045, 0.26, 10) : new THREE.BoxGeometry(...UKURAN[id]), bahan(WARNA[id]));
}
export function modelDus(id: IdBarang) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.36), bahan(0xb98a55)));
  const pita = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.09, 0.37), bahan(WARNA[id]));
  g.add(pita);
  return g;
}
export function buangModel(m: THREE.Object3D) {
  m.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
}
export function modelPegangan(p: { jenis: 'barang' | 'dus'; id: IdBarang }) {
  return p.jenis === 'dus' ? modelDus(p.id) : modelBarang(p.id);
}

export function ukuranPegangan(p: Pegangan): Ukuran {
  if (p.jenis === 'dus') return { l: 0.43, t: 0.32, d: 0.37 };
  const [l, t, d] = UKURAN[p.id];
  return { l, t, d };
}

/** Letak tiap barang di raknya, sebanyak kapasitas. */
function letak(id: IdBarang): THREE.Vector3[] {
  const n = CONFIG.barang[id].kapasitasRak;
  return Array.from({ length: n }, (_, i) => {
    const kol = Math.floor(n / 2), k = i % kol, b = Math.floor(i / kol), t = kol > 1 ? k / (kol - 1) : 0;
    switch (id) {
      case 'rokok': return new THREE.Vector3(-2.3 + t * 1.0, 0.79, 1.62 + b * 0.24);
      case 'sampo': return new THREE.Vector3(-2.3 + t * 1.0, 1.98 - b * 0.18, 1.5);
      case 'mi': return new THREE.Vector3(-2.25 + t * 1.3, b === 0 ? 1.03 : 1.48, -1.65);
      case 'minuman': return new THREE.Vector3(3.05 + t * 0.5, b === 0 ? 1.23 : 0.73, 2.72);
      case 'beras': return new THREE.Vector3(-1.15, 0.12 + Math.floor(i / 2) * 0.25, -4.3 + (i % 2) * 0.42);
    }
  });
}
/** Daerah sasaran crosshair tiap rak: [x0,x1,y0,y1,z0,z1]. */
const AREA: Record<IdBarang, [number, number, number, number, number, number]> = {
  rokok: [-2.48, -1.12, 0.7, 1.15, 1.47, 2.08],
  sampo: [-2.45, -1.15, 1.65, 2.15, 1.42, 1.58],
  mi: [-2.4, -0.8, 0.85, 1.75, -1.95, -1.48],
  minuman: [2.9, 3.7, 0.4, 1.65, 2.6, 2.86],
  beras: [-1.46, -0.84, 0, 1.12, -4.52, -3.66],
};
const DUS: Partial<Record<IdBarang, [number, number]>> = { rokok: [1.2, -2.6], sampo: [1.2, -3.2], mi: [1.2, -3.8], minuman: [1.2, -4.4] };

/** Titik berdiri antrean; indeks 0 tepat di depan kasir. */
export const titikAntre = (i: number) => new THREE.Vector3(0.1, 0, 2.65 + i * 0.85);
export const LEBAR_TERAS = 4, UJUNG_TERAS = 6.2;

export class Dunia {
  grup = new THREE.Group();
  tabrak: Kotak[] = [];
  /** Yang diperiksa raycast: sasaran dan penghalang pandangan. */
  sinar: THREE.Object3D[] = [];
  pusat = {} as Record<IdBarang, THREE.Vector3>;
  pusatDus = {} as Partial<Record<IdBarang, THREE.Vector3>>;
  private isi = {} as Record<IdBarang, THREE.InstancedMesh>;
  private tumpukan = {} as Partial<Record<IdBarang, THREE.Group[]>>;
  lepas: Lepas[] = [];
  /** Semua benda padat dan alas yang bisa ditaruhi. */
  private padat: Balok[] = [];
  private permukaan: THREE.Object3D[] = [];
  private alasMeja!: Balok;
  private bayangan: THREE.Object3D | null = null;
  private kunciBayangan = '';
  private bahanBayangan = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false });
  private nyala: THREE.MeshLambertMaterial[] = [];
  private bahanMeja!: THREE.MeshLambertMaterial;

  constructor() {
    this.bangunan();
    this.cahaya();
    for (const id of SEMUA_BARANG) this.rak(id);
  }

  private kotak(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, warna: number, opsi: { tabrak?: boolean; sinar?: boolean; tembus?: number; alas?: boolean } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), bahan(warna));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    if (opsi.tembus) { m.material.transparent = true; m.material.opacity = opsi.tembus; m.material.depthWrite = false; }
    else if (opsi.sinar !== false) this.sinar.push(m);
    if (!opsi.tembus) {
      m.updateMatrixWorld();
      const alas: Balok = { x0, x1, y0, y1, z0, z1 };
      if (opsi.alas !== false) m.userData.alas = alas;
      this.padat.push(alas);
      this.permukaan.push(m);
    }
    if (opsi.tabrak) this.tabrak.push({ x0, x1, z0, z1 });
    this.grup.add(m);
    return m;
  }

  private bangunan() {
    const T = { tabrak: true }, hijau = 0x4fae8b, krem = 0xf2d9a4, kayu = 0x9c6237;
    // lantai, jalan, atap
    this.kotak(-2.6, 2.6, -0.1, 0, -2.05, 2.1, 0xd9b48a);
    this.kotak(-1.6, 1.6, -0.1, 0, -5.1, -2.05, 0x9d8b78);
    this.kotak(-4.2, 4.2, -0.12, -0.01, 2.1, 6.2, 0x8c8f99);
    this.kotak(-14, 14, -0.2, -0.05, 6.2, 12, 0x3b3f4d, { alas: false });
    this.kotak(-2.7, 2.7, 2.6, 2.7, -2.1, 2.1, 0x6b4a34);
    this.kotak(-1.7, 1.7, 2.4, 2.5, -5.1, -2.1, 0x5a4334);
    this.kotak(-4.2, 4.2, 2.62, 2.7, 2.1, 4.2, 0xc8463c);
    // dinding warung
    this.kotak(-2.6, -2.5, 0, 2.6, -2.1, 2.1, hijau, T);
    this.kotak(2.5, 2.6, 0, 2.6, -2.1, 2.1, hijau, T);
    this.kotak(-2.6, -0.5, 0, 2.6, -2.1, -2, krem, T);
    this.kotak(0.5, 2.6, 0, 2.6, -2.1, -2, krem, T);
    this.kotak(-0.5, 0.5, 2.1, 2.6, -2.1, -2, krem);
    // gudang
    this.kotak(-1.6, -1.5, 0, 2.4, -5.1, -2.1, 0xb7a08a, T);
    this.kotak(1.5, 1.6, 0, 2.4, -5.1, -2.1, 0xb7a08a, T);
    this.kotak(-1.6, 1.6, 0, 2.4, -5.1, -5, 0xa89079, T);
    // depan: tiang, lisplang, pagar samping
    this.kotak(1.2, 1.4, 0, 2.6, 1.95, 2.1, hijau, T);
    this.kotak(2.4, 2.6, 0, 2.6, 1.95, 2.1, hijau, T);
    this.kotak(-2.5, 2.5, 2.25, 2.6, 2.02, 2.13, 0xf0c33c);
    this.kotak(2.6, 4.2, 0, 2.6, 2, 2.1, 0x7fa7a0, T);
    this.kotak(-4.2, -2.6, 0, 2.6, 2, 2.1, 0x7fa7a0, T);
    this.kotak(-4.1, -4, 0, 2.62, 4.05, 4.2, kayu, T);
    this.kotak(4, 4.1, 0, 2.62, 4.05, 4.2, kayu, T);
    // batas teras tak terlihat
    this.tabrak.push({ x0: -5, x1: -LEBAR_TERAS, z0: 2, z1: 7 }, { x0: LEBAR_TERAS, x1: 5, z0: 2, z1: 7 }, { x0: -5, x1: 5, z0: 6.1, z1: 7 });
    // meja kasir
    const meja = this.kotak(-1.1, 1.2, 0, 0.95, 1.5, 2.1, kayu, T);
    this.bahanMeja = meja.material;
    this.alasMeja = meja.userData.alas;
    meja.userData.sasaran = { jenis: 'meja' } satisfies Sasaran;
    this.kotak(0.8, 1.12, 0.95, 1.15, 1.6, 1.95, 0x4a5568, { sinar: false });
    // etalase
    this.kotak(-2.5, -1.1, 0, 0.7, 1.45, 2.1, 0xe8e2d5, T);
    this.kotak(-2.5, -1.1, 0.7, 1.15, 1.45, 2.1, 0xbfe9ff, { tembus: 0.18 });
    // tali renceng
    this.kotak(-2.45, -1.15, 2.13, 2.16, 1.49, 1.51, 0x333333, { sinar: false });
    // rak belakang kiri
    this.tabrak.push({ x0: -2.45, x1: -0.75, z0: -2, z1: -1.48 });
    for (const y of [0.4, 0.9, 1.35, 1.8]) this.kotak(-2.4, -0.8, y, y + 0.04, -2, -1.5, kayu, { sinar: false });
    for (const x of [-2.45, -0.8]) this.kotak(x, x + 0.05, 0, 1.84, -2, -1.5, kayu, { sinar: false });
    // rak pajangan kanan (isi menyusul di Tahap 2)
    this.tabrak.push({ x0: 0.8, x1: 2.45, z0: -2, z1: -1.55 });
    for (const y of [0.4, 0.9, 1.35, 1.8]) this.kotak(0.8, 2.45, y, y + 0.04, -2, -1.6, kayu, { sinar: false });
    // kulkas teras
    this.kotak(2.85, 3.75, 0, 1.85, 2.1, 2.6, 0xe33f3f, T);
    this.kotak(2.85, 3.75, 0, 0.4, 2.6, 2.88, 0xe33f3f, T);
    this.kotak(2.85, 3.75, 1.65, 1.85, 2.6, 2.88, 0xe33f3f);
    for (const y of [0.55, 1.05]) this.kotak(2.9, 3.7, y, y + 0.03, 2.6, 2.85, 0xffffff, { sinar: false });
    this.kotak(2.9, 3.7, 0.4, 1.65, 2.86, 2.88, 0xbfe9ff, { tembus: 0.15 });
    // alas beras
    this.tabrak.push({ x0: -1.5, x1: -0.84, z0: -4.55, z1: -3.64 });
  }

  private cahaya() {
    this.grup.add(new THREE.HemisphereLight(0x9fb4ff, 0x6b4a34, 1.1));
    const lampu = (x: number, y: number, z: number, warna: number, kuat: number, jauh: number) => {
      const l = new THREE.PointLight(warna, kuat, jauh, 1.6);
      l.position.set(x, y, z);
      const bola = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c4 }));
      bola.position.copy(l.position);
      this.grup.add(l, bola);
    };
    lampu(0, 2.4, 0.2, 0xffc878, 9, 9);
    lampu(0.6, 2.45, 3.4, 0xffb867, 9, 9);
    lampu(0, 2.25, -3.6, 0xffd9a0, 4, 6);
  }

  private areaSasaran(a: [number, number, number, number, number, number], s: Sasaran) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(a[1] - a[0], a[3] - a[2], a[5] - a[4]));
    m.position.set((a[0] + a[1]) / 2, (a[2] + a[3]) / 2, (a[4] + a[5]) / 2);
    m.visible = false; // raycast tetap mengenainya
    m.userData.sasaran = s;
    m.updateMatrixWorld();
    this.sinar.push(m);
    this.permukaan.push(m);
    this.grup.add(m);
    return m.position.clone();
  }

  private rak(id: IdBarang) {
    const contoh = modelBarang(id), pos = letak(id);
    const inst = new THREE.InstancedMesh(contoh.geometry, contoh.material as THREE.Material, pos.length);
    const m = new THREE.Matrix4();
    pos.forEach((p, i) => inst.setMatrixAt(i, m.makeTranslation(p)));
    this.isi[id] = inst;
    this.grup.add(inst);
    this.pusat[id] = this.areaSasaran(AREA[id], { jenis: 'rak', id });
    // Slot rak dicadangkan supaya barang lain tidak menutupinya.
    const u = ukuranPegangan({ jenis: 'barang', id });
    for (const p of pos) this.padat.push(balokDi(p.x, p.y - u.t / 2, p.z, u));
    const d = DUS[id];
    if (d) {
      this.padat.push({ x0: d[0] - 0.24, x1: d[0] + 0.24, y0: 0, y1: 0.75, z0: d[1] - 0.22, z1: d[1] + 0.22 });
      this.tumpukan[id] = Array.from({ length: CONFIG.barang[id].dusGudang }, (_, i) => {
        const g = modelDus(id);
        g.position.set(d[0], 0.17 + i * 0.33, d[1]);
        this.grup.add(g);
        return g;
      });
      this.pusatDus[id] = this.areaSasaran([d[0] - 0.24, d[0] + 0.24, 0, 0.75, d[1] - 0.22, d[1] + 0.22], { jenis: 'dus', id });
      this.tabrak.push({ x0: d[0] - 0.22, x1: 1.5, z0: d[1] - 0.2, z1: d[1] + 0.2 });
    }
  }

  segarkan(stok: Stok) {
    for (const id of SEMUA_BARANG) {
      this.isi[id].count = stok.rak[id];
      this.tumpukan[id]?.forEach((g, i) => (g.visible = i < stok.dus[id].length));
    }
  }

  // ---------- Barang lepas ----------
  get diMeja() { return this.lepas.filter((l) => l.diMeja); }
  private get penghalang() { return [...this.padat, ...this.lepas.map((l) => l.balok)]; }

  tambahLepas(isi: Pegangan, x: number, y: number, z: number, diMeja: boolean) {
    const u = ukuranPegangan(isi), model = modelPegangan(isi);
    model.position.set(x, y + u.t / 2, z);
    const kotak = new THREE.Mesh(new THREE.BoxGeometry(u.l + 0.03, u.t + 0.03, u.d + 0.03));
    kotak.position.copy(model.position);
    kotak.visible = false;
    kotak.updateMatrixWorld();
    const l: Lepas = { isi, model, kotak, balok: balokDi(x, y, z, u), diMeja };
    kotak.userData.sasaran = { jenis: 'lepas', lepas: l } satisfies Sasaran;
    this.grup.add(model, kotak);
    this.sinar.push(kotak);
    this.lepas.push(l);
  }
  hapusLepas(l: Lepas) {
    this.lepas.splice(this.lepas.indexOf(l), 1);
    this.sinar.splice(this.sinar.indexOf(l.kotak), 1);
    this.grup.remove(l.model, l.kotak);
    l.kotak.geometry.dispose();
    buangModel(l.model);
  }
  /** Menaruh di tempat kosong pertama di meja kasir. */
  taruhDiMeja(isi: Pegangan): boolean {
    const t = cariTempat(this.alasMeja, ukuranPegangan(isi), this.penghalang);
    if (t) this.tambahLepas(isi, t.x, t.y, t.z, true);
    return !!t;
  }
  /** Jalan terakhir saat rak asal penuh: lantai di dekat kaki, dan selalu berhasil. */
  taruhDiLantai(isi: Pegangan, x: number, z: number) {
    const u = ukuranPegangan(isi);
    const ruang: Balok = z < -2.05 ? { x0: -1.5, x1: 1.5, y0: -0.1, y1: 0, z0: -5, z1: -2.1 } : z > 2.1 ? { x0: -4, x1: 4, y0: -0.12, y1: -0.01, z0: 2.1, z1: 6.1 } : { x0: -2.5, x1: 2.5, y0: -0.1, y1: 0, z0: -2, z1: 2.1 };
    const dekat = { ...ruang, x0: Math.max(ruang.x0, x - 0.8), x1: Math.min(ruang.x1, x + 0.8), z0: Math.max(ruang.z0, z - 0.8), z1: Math.min(ruang.z1, z + 0.8) };
    const t = cariTempat(dekat, u, this.penghalang) ?? cariTempat(ruang, u, this.penghalang) ?? { x, y: ruang.y1, z };
    this.tambahLepas(isi, t.x, t.y, t.z, false);
  }

  /** Menghitung tempat taruh dari arah crosshair dan menggambar bayangannya. */
  bidikTaruh(sinar: THREE.Raycaster, p: Pegangan | null, stok: Stok): Calon | null {
    const c = p && this.hitungCalon(sinar, p, stok);
    const kunci = p ? `${p.jenis}:${p.id}` : '';
    if (kunci !== this.kunciBayangan) {
      if (this.bayangan) { this.grup.remove(this.bayangan); this.bayangan.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }
      this.bayangan = p ? modelPegangan(p) : null;
      this.bayangan?.traverse((o) => { if (o instanceof THREE.Mesh) { (o.material as THREE.Material).dispose(); o.material = this.bahanBayangan; } });
      if (this.bayangan) this.grup.add(this.bayangan);
      this.kunciBayangan = kunci;
    }
    if (this.bayangan) {
      this.bayangan.visible = !!c;
      if (c) {
        this.bayangan.position.set(c.x, c.y + ukuranPegangan(p!).t / 2, c.z);
        // Merah digambar menembus benda lain supaya tidak bercampur dengan warnanya.
        this.bahanBayangan.color.setHex(c.muat ? 0x37e35a : 0xff0022);
        this.bahanBayangan.opacity = c.muat ? 0.5 : 0.8;
        this.bahanBayangan.depthTest = c.muat;
        this.bayangan.scale.setScalar(c.muat ? 1 : 1.08);
      }
    }
    return c;
  }
  private hitungCalon(sinar: THREE.Raycaster, p: Pegangan, stok: Stok): Calon | null {
    const u = ukuranPegangan(p);
    for (const h of sinar.intersectObjects(this.permukaan, false)) {
      const s = h.object.userData.sasaran as Sasaran | undefined;
      if (s?.jenis === 'rak' || s?.jenis === 'dus') {
        if (s.id !== p.id) continue; // daerah rak barang lain tidak menghalangi
        if (s.jenis === 'rak') {
          const kap = CONFIG.barang[p.id].kapasitasRak, n = stok.rak[p.id], q = letak(p.id)[Math.min(n, kap - 1)];
          return { jenis: 'rak', muat: n < kap, x: q.x, y: q.y - ukuranPegangan({ jenis: 'barang', id: p.id }).t / 2, z: q.z };
        }
        if (p.jenis !== 'dus') continue;
        const d = DUS[p.id]!;
        return { jenis: 'gudang', muat: true, x: d[0], y: 0.01 + stok.dus[p.id].length * 0.33, z: d[1] };
      }
      const alas = h.object.userData.alas as Balok | undefined;
      if (alas && h.face!.normal.y > 0.7) return { jenis: 'bebas', diMeja: alas === this.alasMeja, ...cobaTaruh(h.point.x, h.point.z, alas, u, this.penghalang) };
      return { jenis: 'bebas', diMeja: false, muat: false, x: h.point.x, y: h.point.y - u.t / 2, z: h.point.z };
    }
    return null;
  }

  sorot(s: Sasaran | null) {
    for (const b of this.nyala) b.emissive.setHex(0);
    this.nyala = [];
    const pasang = (b: THREE.Material | THREE.Material[]) => { const l = b as THREE.MeshLambertMaterial; l.emissive.setHex(0x665522); this.nyala.push(l); };
    if (!s) return;
    if (s.jenis === 'rak') pasang(this.isi[s.id].material);
    else if (s.jenis === 'dus') this.tumpukan[s.id]?.forEach((g) => g.children.forEach((c) => pasang((c as THREE.Mesh).material)));
    else if (s.jenis === 'meja') pasang(this.bahanMeja);
    else if (s.jenis === 'lepas') s.lepas.model.traverse((o) => { if (o instanceof THREE.Mesh) pasang(o.material); });
  }
}
