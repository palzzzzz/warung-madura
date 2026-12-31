import * as THREE from 'three';
import { CONFIG, SEMUA_BARANG, type IdBarang } from '../config';
import { ambilModel, salinModel, tekstur } from '../aset';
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

const UKURAN: Record<IdBarang, [number, number, number]> = {
  rokok: [0.12, 0.168, 0.06], sampo: [0.09, 0.15, 0.02], mi: [0.19, 0.15, 0.05], minuman: [0.08, 0.26, 0.08], beras: [0.55, 0.24, 0.36],
  minyak: [0.15, 0.22, 0.07], kopi: [0.09, 0.15, 0.02], telur: [0.3, 0.09, 0.15], botolsampo: [0.08, 0.2, 0.05], gas: [0.3, 0.38, 0.3], galon: [0.27, 0.49, 0.27],
};
export const modelPegangan = (p: { jenis: 'barang' | 'dus'; id: IdBarang }) => salinModel(p.jenis === 'dus' ? `dus_${p.id}` : p.id);
/** Geometri dipakai bersama, jadi cukup bahannya yang dibuang. */
export function buangModel(m: THREE.Object3D) {
  m.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose(); });
}

export function ukuranPegangan(p: Pegangan): Ukuran {
  if (p.jenis === 'dus') return { l: 0.43, t: 0.32, d: 0.37 };
  const [l, t, d] = UKURAN[p.id];
  return { l, t, d };
}

/** Letak tiap barang di raknya, sebanyak kapasitas. Kolom dulu, lalu baris berikutnya. */
function letak(id: IdBarang): THREE.Vector3[] {
  const n = CONFIG.barang[id].kapasitasRak, V = THREE.Vector3;
  return Array.from({ length: n }, (_, i) => {
    const kol = Math.floor(n / 2), k = i % kol, b = Math.floor(i / kol), t = kol > 1 ? k / (kol - 1) : 0;
    switch (id) {
      case 'rokok': return new V(-2.3 + t * 1.0, 0.787, 1.6 + b * 0.24);
      case 'sampo': return new V(-2.3 + t * 1.0, 2.06 - b * 0.15, 1.5);
      case 'mi': return new V(-2.25 + t * 1.3, b === 0 ? 1.018 : 1.468, -1.65);
      case 'minuman': return new V(3.02 + t * 0.56, b === 0 ? 1.2 : 0.7, 2.7);
      case 'beras': return new V(-1.15, 0.12 + Math.floor(i / 2) * 0.25, -4.3 + (i % 2) * 0.42);
      case 'minyak': return new V(0.98 + t * 0.55, 1.05, b === 0 ? -1.65 : -1.82);
      case 'botolsampo': return new V(1.82 + t * 0.4, 1.04, b === 0 ? -1.65 : -1.82);
      case 'telur': return new V(1.12 + t * 1.0, 1.436 + b * 0.1, -1.72);
      case 'kopi': return new V(2.42, 1.88 - b * 0.15, -1.15 + t * 0.9);
      case 'gas': return new V(3.4 + t * 0.35, 0.18, 4.5 + b * 0.36);
      case 'galon': return new V(3.4 + t * 0.35, 0.236, 5.3 + b * 0.33);
    }
  });
}
/** Renceng digantung pada tali di ketinggian ini dan bergoyang. */
const TALI: Partial<Record<IdBarang, number>> = { sampo: 2.145, kopi: 1.965 };
const HADAP: Partial<Record<IdBarang, number>> = { kopi: -Math.PI / 2, gas: -Math.PI / 2, galon: -Math.PI / 2 };
/** Daerah sasaran crosshair tiap rak: [x0,x1,y0,y1,z0,z1]. */
type Area = [number, number, number, number, number, number];
const AREA: Record<IdBarang, Area> = {
  rokok: [-2.48, -1.12, 0.7, 1.15, 1.47, 2.08],
  sampo: [-2.45, -1.15, 1.8, 2.16, 1.42, 1.58],
  mi: [-2.4, -0.8, 0.94, 1.75, -1.95, -1.48],
  minuman: [2.9, 3.7, 0.42, 1.62, 2.6, 2.86],
  beras: [-1.46, -0.84, 0, 1.12, -4.52, -3.66],
  minyak: [0.88, 1.63, 0.94, 1.34, -1.95, -1.53],
  botolsampo: [1.7, 2.36, 0.94, 1.34, -1.95, -1.53],
  telur: [0.88, 2.36, 1.39, 1.78, -1.95, -1.53],
  kopi: [2.32, 2.5, 1.62, 1.98, -1.3, -0.1],
  gas: [3.2, 3.95, 0, 0.42, 4.3, 5.05],
  galon: [3.2, 3.95, 0, 0.52, 5.1, 5.85],
};
const DUS: Partial<Record<IdBarang, [number, number]>> = {
  rokok: [1.2, -2.6], sampo: [1.2, -3.2], mi: [1.2, -3.8], minuman: [1.2, -4.4], minyak: [-1.2, -2.55], kopi: [-1.2, -3.15], telur: [-0.5, -4.72], botolsampo: [0.1, -4.72],
};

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
  private tumpukan = {} as Partial<Record<IdBarang, THREE.Object3D[]>>;
  lepas: Lepas[] = [];
  /** Semua benda padat dan alas yang bisa ditaruhi. */
  private padat: Balok[] = [];
  private permukaan: THREE.Object3D[] = [];
  private alasMeja!: Balok;
  private bayangan: THREE.Object3D | null = null;
  private kunciBayangan = '';
  private bahanBayangan = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false });
  private nyala: THREE.MeshStandardMaterial[] = [];
  private meja!: THREE.Object3D;
  private waktu = 0;
  private hentak: Partial<Record<IdBarang, number>> = { sampo: 0, kopi: 0 };

  constructor() {
    this.bangunan();
    this.cahaya();
    for (const id of SEMUA_BARANG) this.rak(id);
  }

  /** Balok dunia. Tanpa `rupa` ia tidak terlihat: modelnya dari Blender, balok ini hanya untuk tabrakan, sinar, dan alas. */
  private kotak(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, rupa: { t: 'kayu' | 'tembok' | 'lantai' | 'beton' | 'aspal'; w?: number; s?: number } | null, opsi: { tabrak?: boolean; sinar?: boolean; tembus?: boolean; alas?: boolean } = {}) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), s = rupa?.s ?? 1;
    // UV memakai meter supaya ukuran motif sama di semua dinding.
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + x0, y = p.getY(i) + y0, z = p.getZ(i) + z0;
      if (rupa?.t === 'kayu' && y1 - y0 > Math.max(x1 - x0, z1 - z0)) uv.setXY(i, y / s, (x + z) / s); // serat tiang tegak
      else if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, z / s, y / s); else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x / s, z / s); else uv.setXY(i, x / s, y / s);
    }
    const m = new THREE.Mesh(g, rupa ? new THREE.MeshStandardMaterial({ map: tekstur[rupa.t], color: rupa.w ?? 0xffffff, roughness: 0.85 }) : undefined);
    m.visible = !!rupa;
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    if (!opsi.tembus && opsi.sinar !== false) this.sinar.push(m);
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
    const T = { tabrak: true }, HIJAU = { t: 'tembok', w: 0x6cc7a4, s: 1.2 } as const, KREM = { t: 'tembok', w: 0xf6dfae, s: 1.2 } as const, GUDANG = { t: 'tembok', w: 0xc9b49a, s: 1.2 } as const;
    const LUAR = { t: 'tembok', w: 0x8fbdb4, s: 1.2 } as const, PLAFON = { t: 'kayu', w: 0xb9a088, s: 1.6 } as const;
    // lantai, jalan, plafon
    this.kotak(-2.6, 2.6, -0.1, 0, -2.05, 2.1, { t: 'lantai', s: 1.4 });
    this.kotak(-1.6, 1.6, -0.1, 0, -5.1, -2.05, { t: 'beton', w: 0xcdbfae });
    this.kotak(-4.2, 4.2, -0.12, -0.01, 2.1, 6.2, { t: 'beton', s: 1.3 });
    this.kotak(-14, 14, -0.2, -0.05, 6.2, 12, { t: 'aspal', s: 2 }, { alas: false });
    this.kotak(-2.7, 2.7, 2.6, 2.7, -2.1, 2.1, PLAFON);
    this.kotak(-1.7, 1.7, 2.4, 2.5, -5.1, -2.1, PLAFON);
    // dinding warung
    this.kotak(-2.6, -2.5, 0, 2.6, -2.1, 2.1, HIJAU, T);
    this.kotak(2.5, 2.6, 0, 2.6, -2.1, 2.1, HIJAU, T);
    this.kotak(-2.6, -0.5, 0, 2.6, -2.1, -2, KREM, T);
    this.kotak(0.5, 2.6, 0, 2.6, -2.1, -2, KREM, T);
    this.kotak(-0.5, 0.5, 2.1, 2.6, -2.1, -2, KREM);
    // gudang
    this.kotak(-1.6, -1.5, 0, 2.4, -5.1, -2.1, GUDANG, T);
    this.kotak(1.5, 1.6, 0, 2.4, -5.1, -2.1, GUDANG, T);
    this.kotak(-1.6, 1.6, 0, 2.4, -5.1, -5, GUDANG, T);
    // depan: tiang, papan nama, dinding samping
    this.kotak(1.2, 1.4, 0, 2.6, 1.95, 2.1, { t: 'kayu', s: 0.8 }, T);
    this.kotak(2.4, 2.6, 0, 2.6, 1.95, 2.1, { t: 'kayu', s: 0.8 }, T);
    this.kotak(-2.5, 2.5, 2.25, 2.6, 2.02, 2.12, { t: 'kayu', s: 0.8 });
    const papan = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 0.345), new THREE.MeshStandardMaterial({ map: tekstur.papan, roughness: 0.6, emissive: 0xffffff, emissiveMap: tekstur.papan, emissiveIntensity: 0.25 }));
    papan.position.set(0, 2.425, 2.135);
    this.grup.add(papan);
    this.kotak(2.6, 4.2, 0, 2.6, 2, 2.1, LUAR, T);
    this.kotak(-4.2, -2.6, 0, 2.6, 2, 2.1, LUAR, T);
    for (const x of [-4.11, 3.99]) this.kotak(x, x + 0.1, 0, 2.62, 4.07, 4.18, null, T);
    // batas teras tak terlihat
    this.tabrak.push({ x0: -5, x1: -LEBAR_TERAS, z0: 2, z1: 7 }, { x0: LEBAR_TERAS, x1: 5, z0: 2, z1: 7 }, { x0: -5, x1: 5, z0: 6.1, z1: 7 });
    // meja kasir
    const meja = this.kotak(-1.1, 1.2, 0, 0.95, 1.5, 2.1, null, T);
    this.alasMeja = meja.userData.alas;
    meja.userData.sasaran = { jenis: 'meja' } satisfies Sasaran;
    this.kotak(0.8, 1.12, 0.95, 1.15, 1.6, 1.95, null, { sinar: false });
    // etalase
    this.kotak(-2.5, -1.1, 0, 0.7, 1.45, 2.1, null, T);
    // rak belakang kiri dan kanan
    this.tabrak.push({ x0: -2.45, x1: -0.75, z0: -2, z1: -1.48 }, { x0: 0.8, x1: 2.45, z0: -2, z1: -1.53 });
    for (const y of [0.4, 0.9, 1.35, 1.8]) {
      this.kotak(-2.4, -0.8, y, y + 0.04, -2, -1.5, null, { sinar: false });
      this.kotak(0.85, 2.4, y, y + 0.04, -2, -1.55, null, { sinar: false });
    }
    for (const x of [-2.45, -0.8, 0.8, 2.4]) this.kotak(x, x + 0.05, 0, 1.84, -2, x < 0 ? -1.5 : -1.55, null, { sinar: false });
    // kulkas teras
    this.kotak(2.85, 3.75, 0, 1.85, 2.1, 2.6, null, T);
    this.kotak(2.85, 3.75, 0, 0.42, 2.6, 2.88, null, T);
    this.kotak(2.85, 3.75, 1.62, 1.85, 2.6, 2.88, null);
    for (const y of [0.54, 1.04]) this.kotak(2.9, 3.7, y, y + 0.03, 2.6, 2.85, null, { sinar: false });
    // tumpukan barang besar tidak bisa ditembus
    this.tabrak.push({ x0: -1.5, x1: -0.84, z0: -4.55, z1: -3.64 }, { x0: 3.2, x1: 4, z0: 4.32, z1: 5.05 }, { x0: 3.2, x1: 4, z0: 5.12, z1: 5.8 });
    this.meja = salinModel('meja');
    this.grup.add(this.meja, ...['etalase', 'kasir', 'perabot', 'bola_lampu', 'kulkas', 'seng', 'kaca'].map((n) => ambilModel(n)));
  }

  private cahaya() {
    this.grup.add(new THREE.HemisphereLight(0xaebfff, 0x7a5a44, 1.5));
    const lampu = (x: number, y: number, z: number, warna: number, kuat: number, jauh: number) => {
      const l = new THREE.PointLight(warna, kuat, jauh, 1.6);
      l.position.set(x, y, z);
      this.grup.add(l);
    };
    lampu(0, 2.25, 0.2, 0xffd29a, 11, 9);
    lampu(0.6, 2.25, 3.4, 0xffc98f, 11, 9);
    lampu(0, 2.1, -3.6, 0xffdcb0, 6, 6);
  }

  private areaSasaran(a: Area, s: Sasaran) {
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
    const contoh = ambilModel(id) as THREE.Mesh, pos = letak(id);
    const inst = new THREE.InstancedMesh(contoh.geometry, (contoh.material as THREE.Material).clone(), pos.length);
    const m = new THREE.Matrix4(), putar = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), HADAP[id] ?? 0), satu = new THREE.Vector3(1, 1, 1);
    pos.forEach((p, i) => inst.setMatrixAt(i, m.compose(p, putar, satu)));
    inst.frustumCulled = false; // jumlah instansi berubah-ubah
    this.isi[id] = inst;
    this.grup.add(inst);
    this.pusat[id] = this.areaSasaran(AREA[id], { jenis: 'rak', id });
    // Slot rak dicadangkan supaya barang lain tidak menutupinya.
    const u = ukuranPegangan({ jenis: 'barang', id });
    const ub = HADAP[id] ? { l: u.d, t: u.t, d: u.l } : u;
    for (const p of pos) this.padat.push(balokDi(p.x, p.y - u.t / 2, p.z, ub));
    const d = DUS[id];
    if (d) {
      this.padat.push({ x0: d[0] - 0.24, x1: d[0] + 0.24, y0: 0, y1: 0.75, z0: d[1] - 0.22, z1: d[1] + 0.22 });
      this.tumpukan[id] = Array.from({ length: CONFIG.barang[id].dusGudang }, (_, i) => {
        const g = modelPegangan({ jenis: 'dus', id });
        g.position.set(d[0], 0.16 + i * 0.322, d[1]);
        g.rotation.y = (d[0] > 1 ? -1 : d[0] < -1 ? 1 : 0) * Math.PI / 2 + (i ? 0.06 : 0); // stiker menghadap lorong
        this.grup.add(g);
        return g;
      });
      this.pusatDus[id] = this.areaSasaran([d[0] - 0.24, d[0] + 0.24, 0, 0.75, d[1] - 0.22, d[1] + 0.22], { jenis: 'dus', id });
      this.tabrak.push({ x0: d[0] - 0.22, x1: d[0] + 0.22, z0: d[1] - 0.2, z1: d[1] + 0.2 });
    }
  }

  /** Renceng bergoyang pelan, dan lebih kencang setelah diambil. */
  ayun(dt: number) {
    this.waktu += dt;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), h = new THREE.Quaternion(), p = new THREE.Vector3(), satu = new THREE.Vector3(1, 1, 1);
    for (const id of ['sampo', 'kopi'] as const) {
      this.hentak[id]! *= Math.exp(-dt * 1.4);
      const y = TALI[id]!, pos = letak(id), kol = Math.floor(pos.length / 2), sumbu = id === 'kopi' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
      h.setFromAxisAngle(new THREE.Vector3(0, 1, 0), HADAP[id] ?? 0);
      pos.forEach((a, i) => {
        const k = i % kol, sudut = 0.035 * Math.sin(this.waktu * 1.6 + k * 0.9) + this.hentak[id]! * Math.sin(this.waktu * 8 + k * 0.5);
        q.setFromAxisAngle(sumbu, id === 'kopi' ? -Math.abs(sudut) : sudut);
        p.set(0, a.y - y, 0).applyQuaternion(q).add(new THREE.Vector3(a.x, y, a.z));
        this.isi[id].setMatrixAt(i, m.compose(p, q.multiply(h), satu));
      });
      this.isi[id].instanceMatrix.needsUpdate = true;
    }
  }

  segarkan(stok: Stok) {
    for (const id of SEMUA_BARANG) {
      if (id in this.hentak && this.isi[id].count !== stok.rak[id]) this.hentak[id] = 0.22;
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
      if (this.bayangan) { this.grup.remove(this.bayangan); }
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
        return { jenis: 'gudang', muat: true, x: d[0], y: 0.01 + stok.dus[p.id].length * 0.322, z: d[1] };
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
    const pasang = (b: THREE.Material | THREE.Material[]) => { const l = b as THREE.MeshStandardMaterial; l.emissive.setHex(0x4a3a10); this.nyala.push(l); };
    if (!s) return;
    if (s.jenis === 'rak') pasang(this.isi[s.id].material);
    else if (s.jenis === 'dus') this.tumpukan[s.id]?.forEach((g) => g.traverse((c) => { if (c instanceof THREE.Mesh) pasang(c.material); }));
    else if (s.jenis === 'meja') this.meja.traverse((o) => { if (o instanceof THREE.Mesh) pasang(o.material); });
    else if (s.jenis === 'lepas') s.lepas.model.traverse((o) => { if (o instanceof THREE.Mesh) pasang(o.material); });
  }
}
