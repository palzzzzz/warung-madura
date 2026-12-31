import * as THREE from 'three';
import { CONFIG } from '../config';
import type { Suara } from '../audio/suara';
import { Tokoh } from './tokoh';

/** Maling: masuk teras, berdiri mengintai, menyembunyikan mi, lalu pergi seolah tidak terjadi apa-apa. */
export class Maling extends Tokoh {
  tahap: 'datang' | 'intai' | 'pergi' | 'kabur' = 'datang';
  /** Mi yang sedang disembunyikan di bajunya. */
  bawaan = 0;
  private sisa = CONFIG.maling.intaiDetik;
  private sisi: number;

  constructor(suara: Suara, sisi: number, private aksi: { intai: () => void; ambil: () => number; lolos: () => void }) {
    super('maling', suara, 1);
    this.sisi = sisi;
    this.kecepatan = 1.4;
    this.seringGaruk = 0.8;
    this.posisi.set(sisi * 9, 0, 6.85);
    this.tujuan = [new THREE.Vector3(CONFIG.maling.x, 0, 6.4), new THREE.Vector3(CONFIG.maling.x, 0, CONFIG.maling.z)];
  }
  /** Masih bisa ditangkap selama belum jauh dari warung. */
  get bisaDitangkap() { return this.tahap === 'intai' || (this.tahap === 'pergi' && this.posisi.z < 6.7); }
  private keluar() { this.pulang = true; this.tujuan = [new THREE.Vector3(CONFIG.maling.x, 0, 6.6), new THREE.Vector3(this.sisi * 10, 0, 6.85)]; }
  kabur() { this.tahap = 'kabur'; this.kecepatan = 4.2; this.keluar(); }

  override perbarui(dt: number) {
    super.perbarui(dt);
    if (this.tahap === 'datang' && !this.berjalan) { this.tahap = 'intai'; this.aksi.intai(); }
    else if (this.tahap === 'intai' && (this.sisa -= dt) < 0) {
      this.bawaan = this.aksi.ambil();
      this.tahap = 'pergi'; this.kecepatan = 1.9;
      this.keluar();
    } else if (this.tahap === 'pergi' && this.bawaan && !this.bisaDitangkap) { this.aksi.lolos(); this.bawaan = 0; }
  }
}
