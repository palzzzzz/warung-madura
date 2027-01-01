import { pilih, type Acak } from '../acak';
import { NASKAH, TINGKAT, type Baris, type Pembicara, type Tingkat } from './naskah';

const KELOMPOK = new Map<string, Baris[]>();
for (const b of NASKAH.values()) for (const s of b.pembuka ? [b.situasi, 'sapa'] : [b.situasi]) { const k = `${b.tipe}|${s}`; KELOMPOK.set(k, [...(KELOMPOK.get(k) ?? []), b]); }

/** Kartu kalimat satu malam: yang belum terucap didahulukan, lalu yang punya rekaman, lalu yang setingkat dengan pilihan pemain. */
export class Dek {
  private terpakai = new Map<string, number>();
  kocok() { this.terpakai.clear(); }
  boleh(tipe: Pembicara, situasi: string, tingkat: Tingkat, keadaan: Iterable<string> = []): Baris[] {
    const k = new Set(keadaan), maks = TINGKAT.indexOf(tingkat);
    return (KELOMPOK.get(`${tipe}|${situasi}`) ?? []).filter((b) => TINGKAT.indexOf(b.tingkat) <= maks && (!b.syarat || k.has(b.syarat)));
  }
  /** Id kalimat, atau null kalau tokoh ini tidak punya kalimat untuk situasi itu. */
  ambil(tipe: Pembicara, situasi: string, tingkat: Tingkat, r: Acak, keadaan: Iterable<string> = []): string | null {
    const calon = this.boleh(tipe, situasi, tingkat, keadaan);
    if (!calon.length) return null;
    const nilai = (b: Baris) => (this.terpakai.get(b.id) ?? 0) * 100 - Number(b.utama) * 10 - TINGKAT.indexOf(b.tingkat);
    const n = Math.min(...calon.map(nilai)), id = pilih(r, calon.filter((b) => nilai(b) === n)).id;
    this.terpakai.set(id, (this.terpakai.get(id) ?? 0) + 1);
    return id;
  }
}
