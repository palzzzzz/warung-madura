/** Pembungkus SpeechRecognition (Chrome): tahan tombol untuk bicara. */
interface Pengenal {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type Izin = 'belum' | 'ya' | 'tidak';
const KUNCI = 'warung.izinSuara';

export class Mikrofon {
  private kelas = ((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition) as (new () => Pengenal) | undefined;
  private aktif: Pengenal | null = null;
  izin: Izin = (localStorage.getItem(KUNCI) as Izin | null) ?? 'belum';
  get didukung() { return !!this.kelas; }
  get mendengar() { return !!this.aktif; }
  aturIzin(i: Izin) { this.izin = i; localStorage.setItem(KUNCI, i); }

  /** Memunculkan izin mikrofon browser. Rekamannya langsung dimatikan lagi. */
  async mintaMikrofon(): Promise<boolean> {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
      return true;
    } catch { return false; }
  }

  mulai(teks: (t: string) => void, selesai: (t: string, galat: string | null) => void) {
    if (!this.kelas || this.aktif) return;
    const p = new this.kelas();
    let hasil = '', galat: string | null = null;
    p.lang = 'id-ID'; p.continuous = true; p.interimResults = true;
    p.onresult = (e) => { hasil = Array.from(e.results, (r) => r[0].transcript).join(' ').trim(); teks(hasil); };
    p.onerror = (e) => { galat = e.error; };
    p.onend = () => { if (this.aktif === p) this.aktif = null; selesai(hasil, galat); };
    this.aktif = p;
    try { p.start(); } catch { this.aktif = null; selesai('', 'gagal-mulai'); }
  }
  /** Tombol dilepas: tunggu hasil akhirnya lewat onend. */
  lepas() { this.aktif?.stop(); }
}
