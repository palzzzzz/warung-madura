import * as THREE from 'three';
import { CONFIG, type IdBarang, type TipePembeli } from '../config';
import { rentang, type Acak } from '../acak';
import type { Suara } from '../audio/suara';
import type { Tawar } from '../economy/tawar';
import { LEBAR_TERAS, UJUNG_TERAS, type Sasaran } from '../world/denah';
import { Tokoh } from './tokoh';

export class Pembeli extends Tokoh {
  sasaran: THREE.Mesh;
  kesabaran = 1;
  sudahPesan = false;
  ditenangkan = false;
  sudahBilangAda = false;
  dilayani = false;
  sejakSelesai = 0;
  omelan = 0;
  /** Hal yang cukup sekali: menggerutu di antrean, bergumam sendiri, menegur karena dipandangi, mengomentari harga. */
  sudah = new Set<string>();
  dipandang = 0;
  /** Langkah percakapan pembeli khusus. */
  babak = 0;
  /** Sedang di tengah percakapan, jadi E tidak membuka pilihan baru. */
  mengobrol = false;
  /** Motor yang menunggunya di tepi jalan. */
  motor: { x: number; z: number } | null = null;
  jemput: (() => void) | null = null;
  tawar: Tawar | null = null;
  /** Harga akhir dan uang yang disodorkan; terisi saat siap membayar. */
  harga: number | null = null;
  uang = 0;

  constructor(readonly tipe: TipePembeli, readonly pesanan: IdBarang[], suara: Suara, r: Acak) {
    super(tipe, suara, rentang(r, CONFIG.suara.pitch));
    this.kecepatan = CONFIG.pembeli.kecepatanJalan * (tipe === 'buru' ? 1.3 : 1);
    if (tipe === 'keramas') this.seringGaruk = 0.9;
    this.posisi.set((r() < 0.5 ? -1 : 1) * 9, 0, 6.85);
    this.sasaran = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 1.7, 8));
    this.sasaran.position.y = 0.85;
    this.sasaran.visible = false;
    this.sasaran.userData = { sasaran: { jenis: 'pembeli' } satisfies Sasaran, pembeli: this };
    this.karakter.grup.add(this.sasaran);
  }

  /** Pesanan berubah, jadi harga dan tawar-menawar dihitung ulang. */
  gantiBarang(lama: IdBarang, baru: IdBarang | null) {
    const sisa = this.pesanan.filter((id) => id !== lama);
    this.pesanan.splice(0, this.pesanan.length, ...sisa, ...(baru ? [baru] : []));
    this.tawar = null; this.harga = null; this.uang = 0;
  }
  /** Situasi naskah untuk seluruh pesanan; barang yang diminta tiga punya kalimat sendiri. */
  get situasiPesan() { return [...new Set(this.pesanan)].map((id) => `pesan${this.pesanan.filter((x) => x === id).length > 1 ? 3 : ''}_${id}`); }
  /** Datang bukan untuk mengambil barang di rak. */
  get tanpaBarang() { return this.tipe === 'curhat' || this.tipe === 'bocah'; }
  pergi(r: Acak) {
    this.pulang = true;
    const sisi = r() < 0.5 ? -1 : 1;
    if (this.motor) { this.tujuan = [new THREE.Vector3(1.3, 0, this.posisi.z + 0.5), new THREE.Vector3(1.5, 0, UJUNG_TERAS + 0.6), new THREE.Vector3(this.motor.x - 0.2, 0, this.motor.z - 0.6)]; return; }
    this.tujuan = [new THREE.Vector3(sisi * 1.3, 0, this.posisi.z + 0.5), new THREE.Vector3(sisi * 1.5, 0, UJUNG_TERAS + 1), new THREE.Vector3(sisi * (LEBAR_TERAS + 6), 0, 6.85)];
  }
  override perbarui(dt: number) {
    if (this.pulang) this.sejakSelesai += dt;
    this.marah = this.pulang ? 0 : 1 - this.kesabaran;
    super.perbarui(dt);
  }
}
