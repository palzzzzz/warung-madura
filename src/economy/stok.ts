import { CONFIG, SEMUA_BARANG, type IdBarang } from '../config';

export type Pegangan = { jenis: 'barang'; id: IdBarang } | { jenis: 'dus'; id: IdBarang; isi: number };

export class Stok {
  rak = {} as Record<IdBarang, number>;
  dus = {} as Record<IdBarang, number[]>;
  constructor() {
    for (const id of SEMUA_BARANG) {
      const b = CONFIG.barang[id];
      this.rak[id] = b.stokRak;
      this.dus[id] = Array.from({ length: b.dusGudang }, () => b.isiDus);
    }
  }
  tersedia(id: IdBarang) { return this.rak[id] + this.dus[id].reduce((a, b) => a + b, 0); }
}

export class Tangan {
  isi: Pegangan[] = [];
  get kosong() { return this.isi.length === 0; }
  get dus() { const p = this.isi[0]; return p?.jenis === 'dus' ? p : null; }
  private get adaBesar() { return this.isi.some((p) => p.jenis === 'dus' || CONFIG.barang[p.id].besar); }
  bisaAmbil(besar: boolean) {
    if (this.kosong) return true;
    return !besar && !this.adaBesar && this.isi.length < CONFIG.pemain.maksKecil;
  }
  ambilDariRak(stok: Stok, id: IdBarang): 'ok' | 'penuh' | 'habis' {
    if (stok.rak[id] <= 0) return 'habis';
    if (!this.bisaAmbil(CONFIG.barang[id].besar)) return 'penuh';
    stok.rak[id]--;
    this.isi.push({ jenis: 'barang', id });
    return 'ok';
  }
  ambilDus(stok: Stok, id: IdBarang): 'ok' | 'penuh' | 'habis' {
    if (!stok.dus[id].length) return 'habis';
    if (!this.kosong) return 'penuh';
    this.isi.push({ jenis: 'dus', id, isi: stok.dus[id].pop()! });
    return 'ok';
  }
  /** Mengisi rak dari dus yang dibawa. Mengembalikan jumlah yang dipindah. */
  isiRak(stok: Stok, id: IdBarang): number {
    const d = this.dus;
    if (!d || d.id !== id) return 0;
    const n = Math.min(d.isi, CONFIG.barang[id].kapasitasRak - stok.rak[id]);
    stok.rak[id] += n;
    d.isi -= n;
    if (d.isi === 0) this.isi = [];
    return n;
  }
  /** Mengembalikan pegangan terakhir ke tempat asalnya; false kalau raknya penuh. */
  kembalikan(stok: Stok): boolean {
    const p = this.isi[this.isi.length - 1];
    if (!p) return false;
    if (p.jenis === 'dus') stok.dus[p.id].push(p.isi);
    else if (stok.rak[p.id] >= CONFIG.barang[p.id].kapasitasRak) return false;
    else stok.rak[p.id]++;
    this.isi.pop();
    return true;
  }
  /** Mengambil barang yang tergeletak di luar raknya. */
  terima(p: Pegangan): boolean {
    if (!this.bisaAmbil(p.jenis === 'dus' || CONFIG.barang[p.id].besar)) return false;
    this.isi.push(p);
    return true;
  }
}
