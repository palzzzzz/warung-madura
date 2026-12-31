import * as THREE from 'three';
import type { Suara } from '../audio/suara';
import { Tokoh } from './tokoh';

/** Warga yang berlari datang saat pemain teriak maling. */
export class Warga extends Tokoh {
  private tunggu = 3;
  private tiba = false;
  private sisi: number;
  constructor(private nomor: number, suara: Suara) {
    super('warga', suara, nomor % 2 ? 1.05 : 0.95);
    this.sisi = nomor % 2 ? 1 : -1;
    this.kecepatan = 4.5;
    this.posisi.set(this.sisi * 9, 0, 7.0);
    this.tujuan = [new THREE.Vector3(this.sisi * 1.6, 0, 6.4), new THREE.Vector3(this.sisi * 1.5, 0, 3.4)];
  }
  override perbarui(dt: number) {
    super.perbarui(dt);
    if (this.berjalan || this.pulang) return;
    if (!this.tiba) { this.tiba = true; if (this.nomor === 0) this.ucap(['warga_datang_1']); }
    this.tunggu -= dt;
  }
  /** Malingnya memang ada, jadi warga tidak merasa ditipu. */
  adaMaling = false;
  /** Bernilai true satu kali, saat warga pertama sadar tidak ada maling. Semua warga lalu pulang. */
  kecewa(): boolean {
    if (this.tunggu > 0 || this.pulang) return false;
    this.pulang = true;
    this.kecepatan = 1.8;
    this.tujuan = [new THREE.Vector3(this.sisi * 1.6, 0, 6.4), new THREE.Vector3(this.sisi * 10, 0, 7.0)];
    if (this.adaMaling) return false;
    if (this.nomor === 0) this.ucap(['warga_pulang_1']);
    return this.nomor === 0;
  }
}
