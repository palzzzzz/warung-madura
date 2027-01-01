import type { Mutu } from './ultra/mode';

/** Menyesuaikan resolusi gambar dengan kemampuan laptop. Ultra Tajam tidak pernah menurunkannya. */
export class PengaturRasio {
  rasio: number;
  /** Ultra masih lambat walau resolusinya sudah paling rendah. */
  mentok = false;
  private lama = 0;
  private jumlah = 0;
  private tenang = 0;
  private atap: number;
  private awal = 0;
  constructor(private penuh: number, private batas: number, private mutu: Mutu) { this.rasio = this.atap = penuh; }
  /** Dipanggil saat jeda atau di menu, supaya yang dihitung hanya gerak permainan. */
  jeda() { this.lama = this.jumlah = this.awal = 0; }
  /** Mencatat lama satu frame (ms). True kalau resolusinya berubah. */
  catat(ms: number): boolean {
    const ultra = this.mutu !== 'ringan';
    if (ms > (ultra ? 1000 : 200)) { this.lama = this.jumlah = 0; return false; }
    // Tersendat sebentar sesudah Play bukan tanda laptopnya lemah.
    if (ultra && this.awal < 2500) { this.awal += ms; return false; }
    this.lama += ms;
    if (++this.jumlah < 120 && !(ultra && this.lama > 2000)) return false;
    const rata = this.lama / this.jumlah, dulu = this.rasio;
    this.lama = this.jumlah = 0;
    if (this.mutu === 'ultra-tajam') { this.mentok = rata > 33; return false; }
    this.mentok = false;
    if (rata > 19) {
      this.tenang = 0;
      if (this.rasio <= this.batas) { this.mentok = ultra && rata > 33; return false; }
      this.rasio = Math.max(this.batas, this.rasio * (ultra ? Math.max(0.75, Math.min(0.94, Math.sqrt(17 / rata))) : 0.94));
      // Baru saja dinaikkan lalu berat lagi: jangan mencoba setinggi itu lagi, supaya ketajamannya tidak naik turun.
      if (this.naik) this.atap = this.rasio;
      this.naik = false;
    } else if (ultra && rata < 17.5 && this.rasio < this.atap && ++this.tenang >= 2) { this.tenang = 0; this.naik = true; this.rasio = Math.min(this.atap, this.penuh, this.rasio * 1.12); }
    else this.naik = this.naik && this.tenang < 1;
    return this.rasio !== dulu;
  }
  private naik = false;
}
