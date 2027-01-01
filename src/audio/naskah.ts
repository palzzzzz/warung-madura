import csv from '../../suara/naskah.csv?raw';
import csvSuara from '../../suara/naskah-suara.csv?raw';
import { CONFIG, type JenisSuara, type TipePembeli } from '../config';

export type Tingkat = 'sopan' | 'pedas' | 'kasar';
export const TINGKAT: Tingkat[] = ['sopan', 'pedas', 'kasar'];
export type Pembicara = TipePembeli | 'pemain' | 'warga' | 'maling';
export interface Baris {
  id: string; tipe: Pembicara; suara: JenisSuara; teks: string;
  /** Kapan diucapkan, misalnya `tunggu` atau `pesan_kopi`. */
  situasi: string; tingkat: Tingkat;
  /** Hanya cocok pada keadaan tertentu, misalnya saat memesan rokok. Kosong = selalu cocok. */
  syarat: string;
  /** Cocok juga diucapkan saat baru datang, sebagai pengganti sapaan yang belum direkam. */
  pembuka: boolean;
  /** Naskah rekaman didahulukan daripada naskah yang belum direkam. */
  utama: boolean;
  /** Lama rekaman (detik) saat waktu sensornya ditandai, dan waktu setiap kata kasar di dalamnya. */
  detik: number; sensor: [number, number][];
}
const TOKOH: Record<string, Pembicara> = {
  bapak_buruburu: 'buru', ibu_penawar: 'ibu', mbak_judes: 'judes', mas_keramas: 'keramas', tukang_utang: 'utang', mas_qris_palsu: 'qris',
  tukang_curhat: 'curhat', bocah: 'bocah', sopir_angkot: 'sopir', montir_ucok: 'ucok', maling: 'maling', penjual: 'pemain',
};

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


const tabel = (s: string) => { const [kepala, ...isi] = uraiCsv(s); return isi.map((b) => Object.fromEntries(kepala.map((k, i) => [k, b[i] ?? '']))); };
/** Satu tokoh selalu memakai satu warna suara, juga saat bergumam. */
const suaraTokoh = (t: Pembicara): JenisSuara => (t === 'pemain' ? 'pemain' : t === 'maling' ? 'laki_muda' : t === 'warga' ? 'laki_dewasa' : CONFIG.pembeli.tipe[t].suara);

/** Naskah adalah satu-satunya sumber teks dialog, jadi balon dan rekaman selalu sama. */
export const NASKAH = new Map<string, Baris>([
  ...tabel(csvSuara).map((b): Baris => ({
    id: b.id, tipe: TOKOH[b.tokoh], suara: suaraTokoh(TOKOH[b.tokoh]), teks: b.teks, situasi: b.situasi, tingkat: b.tingkat as Tingkat, syarat: b.syarat, pembuka: b.pembuka === 'ya', utama: true,
    detik: Number(b.detik), sensor: b.sensor.split(' ').filter(Boolean).map((x) => x.split('-').map(Number) as [number, number]),
  })),
  ...tabel(csv).map((b): Baris => ({
    id: b.id, tipe: b.tipe_pembeli as Pembicara, suara: suaraTokoh(b.tipe_pembeli as Pembicara), teks: b.teks, situasi: b.id.slice(b.tipe_pembeli.length + 1).replace(/_\d+$/, ''),
    tingkat: b.tingkat as Tingkat, syarat: '', pembuka: false, utama: false, detik: 0, sensor: [],
  })),
].map((b) => [b.id, b]));

const KASAR = /\b(?:anjir|anjrit|buset|kampret|sialan|bangke|bacot|goblok|tolol|geblek|brengsek|bego|sompret|semprul|dodol|sontoloyo|ngehe|sinting|tai|kutu kupret)\b/gi;
export const adaKasar = (teks: string) => teks.search(KASAR) >= 0;
export const teksSensor = (teks: string) => teks.replace(KASAR, (k) => (k[0] === k[0].toUpperCase() ? 'Tiiit' : 'tiiit'));
/** Waktu kata kasar pada rekaman sepanjang `detik`. Rekaman baru belum punya waktu, jadi diperkirakan dari letak hurufnya. */
export function waktuSensor(b: Baris, detik: number): [number, number][] {
  if (b.sensor.length && Math.abs(detik - b.detik) < 0.12) return b.sensor;
  return [...b.teks.matchAll(KASAR)].map((m) => [Math.max(0, (m.index / b.teks.length) * detik - 0.2), Math.min(detik, ((m.index + m[0].length) / b.teks.length) * detik + 0.2)]);
}
