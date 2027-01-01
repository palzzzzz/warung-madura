import * as THREE from 'three';
import type { IdBarang } from '../config';
import { ambilModel, salinModel } from '../aset';
import { perIsi, type Dus } from '../economy/stok';

/** Setengah ukuran dus; sama dengan X, Y, Z di alat/blender/barang.py. */
const X = 0.213, Y = 0.16, Z = 0.183;
/** Susunan isi dus: [kolom, baris, lapis, jarak x, jarak z, tinggi satu lapis]. */
const SUSUN: Partial<Record<IdBarang, [number, number, number, number, number, number]>> = {
  rokok: [3, 4, 1, 0.133, 0.085, 0.168], sampo: [2, 2, 1, 0.19, 0.17, 0.2], kopi: [2, 2, 1, 0.19, 0.17, 0.2], deterjen: [2, 2, 1, 0.19, 0.17, 0.2],
  mi: [2, 6, 1, 0.2, 0.057, 0.15], minuman: [4, 3, 1, 0.098, 0.112, 0.26], minyak: [2, 4, 1, 0.19, 0.085, 0.22], telur: [1, 2, 3, 0, 0.168, 0.0933], botolsampo: [4, 3, 1, 0.098, 0.105, 0.2],
};
const halus = (t: number) => t * t * (3 - 2 * t);
const jepit = (t: number) => Math.max(0, Math.min(1, t));

/** Dus yang tutupnya bisa dibuka dan isinya terlihat. Pusatnya di tengah dus. */
export class ModelDus {
  grup = new THREE.Group();
  private tutup: THREE.Object3D;
  private badan: THREE.Object3D | null = null;
  private sayap: { poros: THREE.Group; tunda: number }[] = [];
  private lakban: THREE.Object3D | null = null;
  private isi: THREE.InstancedMesh | null = null;
  private lama = '';

  /** `rapi`: sayap dilipat keluar supaya tidak menutupi pandangan saat dibawa. */
  constructor(readonly dus: Dus, private rapi = false) {
    this.tutup = salinModel(`dus_${dus.id}`);
    this.grup.add(this.tutup);
    this.sinkron();
  }
  /** Bagian dus terbuka baru dibuat saat lakbannya mulai disayat. */
  private bongkar() {
    const id = this.dus.id;
    this.badan = salinModel(`dusbuka_${id}`);
    this.lakban = salinModel('lakban');
    this.lakban.position.y = Y + 0.0005;
    this.grup.add(this.badan, this.lakban);
    // Sayap panjang (depan, belakang) terbuka lebih dulu, lalu sayap pendek di bawahnya.
    for (const [nama, x, z, putar, tunda] of [['sayap_z', 0, Z, 0, 0], ['sayap_z', 0, -Z, Math.PI, 0.1], ['sayap_x', X, 0, 0, 0.3], ['sayap_x', -X, 0, Math.PI, 0.4]] as const) {
      const arah = new THREE.Group(), poros = new THREE.Group();
      arah.position.set(x, Y - (nama === 'sayap_x' ? 0.009 : 0.004), z);
      arah.rotation.y = putar;
      poros.add(salinModel(nama));
      arah.add(poros);
      this.grup.add(arah);
      this.sayap.push({ poros, tunda });
    }
    const [kol, baris, lapis, jx, jz, t] = SUSUN[id]!;
    const contoh = ambilModel(perIsi(id) > 1 ? `renceng_${id}` : id) as THREE.Mesh;
    this.isi = new THREE.InstancedMesh(contoh.geometry, (contoh.material as THREE.Material).clone(), kol * baris * lapis);
    const m = new THREE.Matrix4(), alas = Y - 0.012 - t * lapis;
    for (let i = 0; i < this.isi.count; i++) {
      const k = i % kol, b = Math.floor(i / kol) % baris, l = Math.floor(i / (kol * baris));
      // Baris belakang diisi dulu, jadi yang paling depan diambil lebih dulu.
      this.isi.setMatrixAt(i, m.makeTranslation((k - (kol - 1) / 2) * jx, alas + t * (l + 0.5), (b - (baris - 1) / 2) * jz));
    }
    this.isi.computeBoundingSphere(); // dihitung saat dus penuh, jadi tetap benar saat isinya berkurang
    this.grup.add(this.isi);
  }
  /** Menyamakan tampilan dengan datanya; murah kalau tidak ada yang berubah. */
  sinkron(teratas = true) {
    const d = this.dus, sudut = teratas ? d.sudut : 0, kunci = `${d.isi}|${sudut.toFixed(3)}|${d.sayat.toFixed(3)}`;
    if (kunci === this.lama) return;
    this.lama = kunci;
    const terbuka = d.buka || d.sayat > 0;
    if (terbuka && !this.badan) this.bongkar();
    this.tutup.visible = !terbuka;
    if (!this.badan) return;
    this.badan.visible = terbuka;
    this.lakban!.visible = terbuka && !d.buka;
    // Lakban menyusut mengikuti arah sayatan dari kiri ke kanan.
    this.lakban!.scale.x = Math.max(0.001, 1 - d.sayat);
    this.lakban!.position.x = X * d.sayat;
    for (const { poros, tunda } of this.sayap) {
      poros.visible = terbuka;
      const s = halus(jepit((sudut - tunda) / 0.6)) * (this.rapi ? 3.75 : 2.8);
      const panjang = tunda < 0.3;
      poros.rotation.set(panjang ? s : 0, 0, panjang ? 0 : -s);
    }
    this.isi!.visible = terbuka && sudut > 0;
    this.isi!.count = d.isi;
  }
}
