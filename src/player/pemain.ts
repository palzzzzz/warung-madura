import * as THREE from 'three';
import { CONFIG } from '../config';
import { selesaikan, type Kotak } from '../world/tabrakan';
import { salinModel } from '../aset';
import { buangModel, modelPegangan, ukuranPegangan } from '../world/denah';
import type { Pegangan } from '../economy/stok';
import { ModelDus } from '../world/dus';

export class Pemain {
  kamera = new THREE.PerspectiveCamera(72, 1, 0.05, 60);
  x = 0; z = 0.9;
  yaw = Math.PI; pitch = -0.08;
  masukan = { maju: 0, kanan: 0, lari: false };
  /** Pengali kecepatan menoleh, diatur pemain di Settings. */
  peka = Math.max(0.2, Math.min(3, Number(localStorage.getItem('warung.mouse')) || 1));
  private ayun = 0;
  private tangan = new THREE.Group();

  constructor() {
    this.kamera.rotation.order = 'YXZ';
    this.kamera.add(this.tangan);
  }
  reset() { this.x = 0; this.z = 0.9; this.yaw = Math.PI; this.pitch = -0.08; }

  lihat(dx: number, dy: number) {
    const s = CONFIG.pemain.sensitivitas * this.peka;
    this.yaw -= dx * s;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * s));
  }

  aturPeka(n: number) { this.peka = n; localStorage.setItem('warung.mouse', String(n)); }

  /** Mengembalikan true tiap kali kaki menapak, untuk bunyi langkah. */
  gerak(dt: number, kotak: readonly Kotak[]): boolean {
    let { maju, kanan } = this.masukan;
    const p = Math.hypot(maju, kanan);
    let menapak = false;
    if (p > 0) {
      if (p > 1) { maju /= p; kanan /= p; }
      const v = (this.masukan.lari ? CONFIG.pemain.lari : CONFIG.pemain.jalan) * dt;
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
      [this.x, this.z] = selesaikan(this.x + (-s * maju + c * kanan) * v, this.z + (-c * maju - s * kanan) * v, CONFIG.pemain.radius, kotak);
      const lama = Math.floor(this.ayun / Math.PI);
      this.ayun += v * 4.2;
      menapak = Math.floor(this.ayun / Math.PI) !== lama;
    }
    this.pasangKamera();
    return menapak;
  }
  pasangKamera() {
    this.kamera.position.set(this.x, CONFIG.pemain.tinggiMata + Math.sin(this.ayun * 2) * 0.012, this.z);
    this.kamera.rotation.set(this.pitch, this.yaw, 0);
    this.kamera.updateMatrixWorld();
  }

  tampilkan(isi: Pegangan[]) {
    buangModel(this.tangan);
    this.tangan.clear();
    const tangan = (nama: 'tangan_kecil' | 'tangan_besar', kiri: boolean, x: number, y: number, z: number, putar: number) => {
      const w = new THREE.Group(), m = salinModel(nama);
      if (kiri) w.scale.x = -1;
      m.rotation.z = putar;
      if (nama === 'tangan_besar') w.rotation.x = 0.75; // siku turun ke luar layar
      w.position.set(x, y, z);
      w.add(m);
      this.tangan.add(w);
    };
    isi.forEach((p, i) => {
      const m = p.jenis === 'dus' ? new ModelDus(p, true).grup : modelPegangan(p), u = ukuranPegangan(p);
      this.tangan.add(m);
      if (p.jenis === 'dus' || p.jenis === 'kardus' || (p.jenis === 'barang' && CONFIG.barang[p.id].besar)) {
        // Dimiringkan ke arah mata supaya labelnya terbaca, dan sedikit di atas tulisan "Membawa".
        const [y, z, miring] = p.jenis === 'dus' ? (p.buka ? [-0.42, -0.8, 0.42] : [-0.27, -0.95, -0.12]) : p.jenis === 'kardus' ? [-0.34, -0.8, 0.5] : p.id === 'beras' ? [-0.36, -0.82, 0.8] : p.id === 'galon' ? [-0.36, -0.95, 0.22] : [-0.34, -0.88, 0.25];
        m.position.set(0, y, z);
        m.rotation.x = miring;
        // Telapak menghadap ke dalam, menjepit kedua sisi barang.
        for (const s of [1, -1]) tangan('tangan_besar', s < 0, s * (u.l / 2 + 0.018), y - 0.05, z + 0.04, Math.PI / 2);
        return;
      }
      // Barang pertama di tangan kanan, kedua di kiri, ketiga ikut tangan kanan.
      const kiri = i === 1, x = kiri ? -0.25 : i === 0 ? 0.25 : 0.36, y = -0.31, z = i === 2 ? -0.66 : -0.55;
      m.position.set(x, y + u.t / 2 + 0.022, z);
      m.rotation.set(-0.12, kiri ? 0.25 : -0.25, 0);
      if (i < 2) tangan('tangan_kecil', kiri, x, y, z, 0);
    });
  }
}
