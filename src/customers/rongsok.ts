import * as THREE from 'three';
import { CONFIG } from '../config';
import { ambilModel } from '../aset';
import type { Suara } from '../audio/suara';
import type { Sasaran } from '../world/denah';
import { Tokoh } from './tokoh';

const JALUR = 7.5, BERHENTI = -3.6;
/** Tukang rongsok: mendorong gerobak ke depan warung, menunggu di teras, lalu keliling lagi. */
export class Rongsok extends Tokoh {
  gerobak = ambilModel('gerobak_rongsok').clone();
  sasaran: THREE.Mesh;
  private tahap: 'datang' | 'keTeras' | 'tunggu' | 'keGerobak' | 'pergi' = 'datang';
  private sisa = CONFIG.dus.rongsokTunggu;

  constructor(suara: Suara) {
    super('warga', suara, 0.92);
    this.kecepatan = 1.5;
    this.mendorong = true;
    this.posisi.set(-22, 0, JALUR);
    this.tujuan = [new THREE.Vector3(BERHENTI, 0, JALUR)];
    this.sasaran = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.7, 8));
    this.sasaran.position.y = 0.85;
    this.sasaran.visible = false;
    this.sasaran.userData = { sasaran: { jenis: 'rongsok' } satisfies Sasaran };
    this.karakter.grup.add(this.sasaran);
  }
  get menunggu() { return this.tahap === 'tunggu'; }
  terimaKardus() { this.sisa = Math.max(this.sisa, 6); this.ucap(['warga_rongsok_2']); this.peraga('bayar', 2.5); }

  override perbarui(dt: number) {
    super.perbarui(dt);
    if (this.mendorong) this.gerobak.position.set(this.posisi.x + (this.pulang ? -1.28 : 1.28), -0.05, JALUR);
    if (this.tahap === 'tunggu' && (this.sisa -= dt) < 0) { this.tahap = 'keGerobak'; this.ucap(['warga_rongsok_3']); this.tujuan = [new THREE.Vector3(BERHENTI, 0, JALUR)]; }
    if (this.berjalan) return;
    if (this.tahap === 'datang') { this.tahap = 'keTeras'; this.mendorong = false; this.tujuan = [new THREE.Vector3(-2.9, 0, 5.2)]; }
    else if (this.tahap === 'keTeras') { this.tahap = 'tunggu'; this.ucap(['warga_rongsok_1']); }
    else if (this.tahap === 'keGerobak') { this.tahap = 'pergi'; this.mendorong = true; this.pulang = true; this.tujuan = [new THREE.Vector3(-26, 0, JALUR)]; this.gerobak.rotation.y = Math.PI; }
  }
}
