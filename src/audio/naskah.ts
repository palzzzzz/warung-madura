import csv from '../../suara/naskah.csv?raw';
import type { JenisSuara, TipePembeli } from '../config';

export type Pembicara = TipePembeli | 'pemain' | 'warga';
export interface Baris { id: string; tipe: Pembicara; suara: JenisSuara; emosi: string; teks: string }

export function uraiCsv(s: string): string[][] {
  const hasil: string[][] = [];
  for (const baris of s.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    if (!baris.trim()) continue;
    const kolom: string[] = [];
    let sel = '', kutip = false;
    for (let i = 0; i < baris.length; i++) {
      const c = baris[i];
      if (kutip) {
        if (c === '"' && baris[i + 1] === '"') { sel += '"'; i++; }
        else if (c === '"') kutip = false;
        else sel += c;
      } else if (c === '"') kutip = true;
      else if (c === ',') { kolom.push(sel); sel = ''; }
      else sel += c;
    }
    kolom.push(sel);
    hasil.push(kolom);
  }
  return hasil;
}

/** Naskah adalah satu-satunya sumber teks dialog, jadi balon dan rekaman selalu sama. */
export const NASKAH = new Map<string, Baris>(
  uraiCsv(csv).slice(1).map(([id, tipe, suara, emosi, teks]) => [id, { id, tipe: tipe as Pembicara, suara: suara as JenisSuara, emosi, teks }]),
);
/** Semua id dengan awalan tertentu, misalnya `buru_tunggu_`. */
export const variasi = (awalan: string) => [...NASKAH.keys()].filter((k) => k.startsWith(awalan));
