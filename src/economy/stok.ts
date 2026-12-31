import { CONFIG, SEMUA_BARANG, type IdBarang } from '../config';

/** `isi` dihitung per renceng untuk sachet, per barang untuk yang lain. `sudut` 0..1 = tutup terbuka, `sayat` 0..1 = lakban tersayat. */
export interface Dus { jenis: 'dus'; id: IdBarang; isi: number; buka: boolean; sudut: number; sayat: number }
export type Pegangan =
  | { jenis: 'barang'; id: IdBarang }
  | { jenis: 'renceng'; id: IdBarang }
  | Dus
  /** Dus kosong yang sudah dilipat; n lembar ditumpuk. */
  | { jenis: 'kardus'; id: IdBarang; n: number };

export const dusBaru = (id: IdBarang, isi = CONFIG.barang[id].isiDus): Dus => ({ jenis: 'dus', id, isi, buka: false, sudut: 0, sayat: 0 });
/** Jumlah barang yang didapat rak dari satu isi dus: satu, atau serenceng. */
export const perIsi = (id: IdBarang) => CONFIG.barang[id].renceng ?? 1;
/** Jumlah barang jual di dalam suatu pegangan. */
export const satuan = (p: Pegangan) => (p.jenis === 'dus' ? p.isi * perIsi(p.id) : p.jenis === 'renceng' ? perIsi(p.id) : p.jenis === 'kardus' ? 0 : 1);
const besar = (p: Pegangan) => p.jenis === 'dus' || p.jenis === 'kardus' || (p.jenis === 'barang' && CONFIG.barang[p.id].besar);

/** Bagian pesanan yang belum ada di `ada`, dengan menghitung jumlahnya. */
export function kurangDari(pesanan: readonly IdBarang[], ada: readonly IdBarang[]): IdBarang[] {
  const sisa = [...ada];
  return pesanan.filter((id) => { const i = sisa.indexOf(id); if (i < 0) return true; sisa.splice(i, 1); return false; });
}

export class Stok {
  rak = {} as Record<IdBarang, number>;
  dus = {} as Record<IdBarang, Dus[]>;
  constructor() {
    for (const id of SEMUA_BARANG) {
      const b = CONFIG.barang[id];
      this.rak[id] = b.stokRak;
      this.dus[id] = Array.from({ length: b.dusGudang }, () => dusBaru(id));
    }
  }
  tersedia(id: IdBarang) { return this.rak[id] + this.dus[id].reduce((a, b) => a + satuan(b), 0); }
  /** Masih ada tempat untuk sekian barang di raknya. */
  muat(id: IdBarang, n = 1) { return this.rak[id] + n <= CONFIG.barang[id].kapasitasRak; }
}

export class Tangan {
  isi: Pegangan[] = [];
  get kosong() { return this.isi.length === 0; }
  get akhir(): Pegangan | null { return this.isi[this.isi.length - 1] ?? null; }
  get dus() { const p = this.isi[0]; return p?.jenis === 'dus' ? p : null; }
  get kardus() { const p = this.isi[0]; return p?.jenis === 'kardus' ? p : null; }
  bisaAmbil(yangBesar: boolean) {
    if (this.kosong) return true;
    return !yangBesar && !this.isi.some(besar) && this.isi.length < CONFIG.pemain.maksKecil;
  }
  ambilDariRak(stok: Stok, id: IdBarang): 'ok' | 'penuh' | 'habis' {
    if (stok.rak[id] <= 0) return 'habis';
    if (!this.bisaAmbil(CONFIG.barang[id].besar)) return 'penuh';
    stok.rak[id]--;
    this.isi.push({ jenis: 'barang', id });
    return 'ok';
  }
  /** Mengangkat dus teratas dari tumpukan gudang. */
  ambilDus(stok: Stok, id: IdBarang): 'ok' | 'penuh' | 'habis' {
    if (!stok.dus[id].length) return 'habis';
    if (!this.kosong) return 'penuh';
    this.isi.push(stok.dus[id].pop()!);
    return 'ok';
  }
  /** Mengambil satu barang atau satu renceng dari dus yang terbuka. */
  ambilDariDus(d: Dus): 'ok' | 'penuh' | 'habis' {
    if (!d.buka || d.isi <= 0) return 'habis';
    if (!this.bisaAmbil(false)) return 'penuh';
    d.isi--;
    this.isi.push({ jenis: perIsi(d.id) > 1 ? 'renceng' : 'barang', id: d.id });
    return 'ok';
  }
  /** Memindahkan satu isi dus yang dibawa ke rak; false kalau tidak bisa. */
  susunSatu(stok: Stok, id: IdBarang): boolean {
    const d = this.dus, n = perIsi(id);
    if (!d || !d.buka || d.id !== id || d.isi <= 0 || !stok.muat(id, n)) return false;
    d.isi--;
    stok.rak[id] += n;
    return true;
  }
  /** Mengembalikan pegangan terakhir ke tempat asalnya; false kalau tidak ada tempatnya. */
  kembalikan(stok: Stok): boolean {
    const p = this.akhir;
    if (!p || p.jenis === 'kardus') return false;
    if (p.jenis === 'dus') {
      if (p.buka && p.isi === 0) return false; // dus kosong tinggal dilipat
      // Yang masih tersegel di bawah, supaya dus terbuka tidak tertindih.
      if (p.buka) stok.dus[p.id].push(p); else stok.dus[p.id].unshift(p);
    } else if (!stok.muat(p.id, satuan(p))) return false;
    else stok.rak[p.id] += satuan(p);
    this.isi.pop();
    return true;
  }
  bisaTerima(p: Pegangan) { return p.jenis === 'kardus' && this.kardus ? this.kardus.n + p.n <= CONFIG.dus.maksKardus : this.bisaAmbil(besar(p)); }
  /** Mengambil barang yang tergeletak di luar raknya. Lembaran kardus ditumpuk jadi satu. */
  terima(p: Pegangan): boolean {
    if (!this.bisaTerima(p)) return false;
    if (p.jenis === 'kardus' && this.kardus) this.kardus.n += p.n; else this.isi.push(p);
    return true;
  }
}
