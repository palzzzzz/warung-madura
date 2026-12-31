import * as THREE from 'three';
import { CONFIG } from '../config';
import { selesaikan, type Kotak } from '../world/tabrakan';
import { buangModel, modelPegangan } from '../world/denah';
import type { Pegangan } from '../economy/stok';

export class Pemain {
  kamera = new THREE.PerspectiveCamera(72, 1, 0.05, 60);
  x = 0; z = 0.9;
  yaw = Math.PI; pitch = -0.08;
  masukan = { maju: 0, kanan: 0, lari: false };
  private ayun = 0;
  private tangan = new THREE.Group();

  constructor() {
    this.kamera.rotation.order = 'YXZ';
    this.kamera.add(this.tangan);
  }
  reset() { this.x = 0; this.z = 0.9; this.yaw = Math.PI; this.pitch = -0.08; }

  lihat(dx: number, dy: number) {
    const s = CONFIG.pemain.sensitivitas;
    this.yaw -= dx * s;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * s));
  }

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
    isi.forEach((p, i) => {
      const m = modelPegangan(p);
      const besar = p.jenis === 'dus' || CONFIG.barang[p.id].besar;
      if (besar) m.position.set(0, -0.48, -0.75);
      else { m.position.set(0.2 + i * 0.13, -0.24, -0.5); m.rotation.set(0.1, -0.3, 0); }
      this.tangan.add(m);
    });
  }
}
