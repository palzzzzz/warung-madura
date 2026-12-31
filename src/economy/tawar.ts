import { CONFIG } from '../config';
import { rentang, type Acak } from '../acak';
import { bulatkan } from './uang';

export interface Tawar { total: number; tawaran: number; batas: number; putaran: number }
export type HasilTawar = { hasil: 'sepakat'; harga: number } | { hasil: 'lanjut' } | { hasil: 'batal' };

export function mulaiTawar(total: number, r: Acak): Tawar {
  const tawaran = Math.max(CONFIG.uang.pembulatan, bulatkan(total * rentang(r, CONFIG.tawar.tawaranAwal)));
  const batas = Math.min(total, Math.max(tawaran, bulatkan(total * rentang(r, CONFIG.tawar.batasTerima))));
  return { total, tawaran: Math.min(tawaran, total), batas, putaran: 1 };
}
export const terima = (t: Tawar): HasilTawar => ({ hasil: 'sepakat', harga: t.tawaran });

/** Pemain menyebut harga. Kalau masih di atas batas, ibu menaikkan tawaran sampai putaran habis. */
export function tawarBalik(t: Tawar, harga: number): HasilTawar {
  if (harga <= t.batas) return { hasil: 'sepakat', harga };
  if (t.putaran >= CONFIG.tawar.maksPutaran) return { hasil: 'batal' };
  t.putaran++;
  t.tawaran = Math.min(t.batas, Math.max(t.tawaran, bulatkan((t.tawaran + t.batas) / 2)));
  return { hasil: 'lanjut' };
}
export function hargaPas(t: Tawar, r: Acak): HasilTawar {
  return r() < CONFIG.tawar.peluangTerimaHargaPas ? { hasil: 'sepakat', harga: t.total } : { hasil: 'batal' };
}
/** Pilihan harga di antara tawaran ibu dan harga asli, tanpa duplikat. */
export function pilihanHarga(t: Tawar): number[] {
  const j = t.total - t.tawaran;
  return [...new Set([bulatkan(t.tawaran + j / 3), bulatkan(t.tawaran + (j * 2) / 3)])].filter((h) => h > t.tawaran && h < t.total);
}
