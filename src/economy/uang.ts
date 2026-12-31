import { CONFIG, type IdBarang } from '../config';
import { pilih, type Acak } from '../acak';

export const rupiah = (n: number) => `${n < 0 ? '-' : ''}Rp ${Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+$)/g, '.')}`;
export const bulatkan = (n: number) => Math.round(n / CONFIG.uang.pembulatan) * CONFIG.uang.pembulatan;
export const totalHarga = (p: IdBarang[]) => p.reduce((t, id) => t + CONFIG.barang[id].harga, 0);
export const totalModal = (p: IdBarang[]) => p.reduce((t, id) => t + CONFIG.barang[id].modal, 0);

/** Uang yang disodorkan pembeli: kadang pas, kadang dibulatkan ke lembar yang lazim. */
export function uangDibayar(total: number, r: Acak): number {
  if (r() < CONFIG.uang.peluangUangPas) return total;
  const calon = new Set(CONFIG.uang.lembarBayar.map((l) => Math.ceil(total / l) * l));
  return pilih(r, [...calon].sort((a, b) => a - b).slice(0, 3));
}

export interface HasilKembalian {
  jenis: 'pas' | 'kurang' | 'lebih';
  /** Kembalian yang diberikan dikurangi yang seharusnya. */
  selisih: number;
  perubahanKas: number;
}
export function nilaiKembalian(total: number, bayar: number, diberi: number): HasilKembalian {
  const selisih = diberi - (bayar - total);
  return { jenis: selisih === 0 ? 'pas' : selisih < 0 ? 'kurang' : 'lebih', selisih, perubahanKas: bayar - diberi };
}
