import * as THREE from 'three';
import { CONFIG, type JenisSuara } from '../config';
import { NASKAH } from './naskah';
import { ULTRA } from '../ultra/mode';

const NADA: Record<JenisSuara, number> = { bapak_tua: 95, laki_dewasa: 125, perempuan_dewasa: 215, anak: 300, pemain: 145 };
const VOKAL = [[750, 1200], [450, 1900], [330, 2300], [480, 900], [360, 800]];
const HZ = 16_000;

export class Suara {
  pendengar = new THREE.AudioListener();
  private cache = new Map<string, AudioBuffer>();
  private rekaman = new Map<string, AudioBuffer>();
  private sudahMuat = false;
  private tingkat = Number(localStorage.getItem('warung.volume') ?? CONFIG.suara.volumeAwal);
  private redup = false;

  constructor() {
    // Kompresor menjaga dialog tetap jelas di speaker laptop tanpa pecah.
    const k = this.ctx.createDynamicsCompressor();
    k.threshold.value = -20; k.ratio.value = 4;
    this.pendengar.setFilter(k);
    this.terapkan();
  }
  private get ctx() { return this.pendengar.context; }
  get nilaiVolume() { return this.tingkat; }
  private terapkan() { this.pendengar.setMasterVolume(this.tingkat * (this.redup ? CONFIG.suara.volumeSaatBicara : 1)); }
  volume(v: number) { this.tingkat = v; localStorage.setItem('warung.volume', String(v)); this.terapkan(); }
  /** Mengecilkan game selama pemain bicara supaya mikrofon tidak menangkap suara pembeli. */
  redupkan(ya: boolean) { this.redup = ya; this.terapkan(); }

  /** Harus dipanggil dari klik pemain. Rekaman dimuat bertahap sesudahnya. */
  mulai() {
    if (this.ctx.state !== 'running') void this.ctx.resume();
    if (this.sudahMuat) return;
    this.sudahMuat = true;
    if (ULTRA) this.hujan();
    const antre = [...NASKAH.keys()].sort((a, b) => Number(b.includes('_sapa_')) - Number(a.includes('_sapa_')));
    const pekerja = async () => { for (let id = antre.shift(); id; id = antre.shift()) await this.muat(id); };
    for (let i = 0; i < 4; i++) void pekerja();
  }
  private async muat(id: string): Promise<void> {
    if (this.rekaman.has(id)) return;
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}suara/${id}.mp3`);
      if (!r.ok || !r.headers.get('content-type')?.startsWith('audio')) return;
      this.rekaman.set(id, await this.ctx.decodeAudioData(await r.arrayBuffer()));
    } catch { /* gumaman menjadi pengganti */ }
  }
  /** Rekaman kalau ada, gumaman kalau belum. */
  kalimat(id: string): AudioBuffer {
    const b = NASKAH.get(id)!;
    return this.rekaman.get(id) ?? this.gumaman(id, b.suara, b.teks);
  }
  /** Memutar satu kalimat tanpa posisi: suara pemain dan tes suara. */
  async putar(id: string): Promise<void> {
    this.mulai();
    await this.muat(id);
    const s = this.ctx.createBufferSource();
    s.buffer = this.kalimat(id);
    s.connect(this.pendengar.getInput());
    s.start();
    await new Promise((r) => (s.onended = r));
  }

  /** Gumaman pengganti rekaman: suku kata bernada dengan warna vokal berganti-ganti. */
  gumaman(id: string, jenis: JenisSuara, teks: string): AudioBuffer {
    const ada = this.cache.get(id);
    if (ada) return ada;
    const n = Math.max(3, Math.min(13, Math.round(teks.length / 4)));
    const suku = 0.14, buf = this.ctx.createBuffer(1, Math.ceil(n * suku * HZ), HZ), d = buf.getChannelData(0);
    const tanya = teks.trim().endsWith('?');
    let fase = 0;
    for (let s = 0; s < n; s++) {
      const kode = teks.charCodeAt((s * 4) % teks.length);
      const v = VOKAL[kode % VOKAL.length];
      const f0 = NADA[jenis] * (1 + ((kode * 7) % 9 - 4) * 0.025) * (tanya && s >= n - 2 ? 1.2 : 1 - (0.12 * s) / n);
      const bobot: number[] = [];
      for (let h = 1; h <= 14 && h * f0 < 3500; h++) {
        const f = h * f0;
        bobot.push((Math.exp(-(((f - v[0]) / 220) ** 2)) + 0.5 * Math.exp(-(((f - v[1]) / 300) ** 2)) + 0.12) / Math.sqrt(h));
      }
      const awal = Math.floor(s * suku * HZ), pjg = Math.floor(suku * HZ);
      for (let i = 0; i < pjg; i++) {
        fase += (2 * Math.PI * f0) / HZ;
        let x = 0;
        for (let h = 0; h < bobot.length; h++) x += bobot[h] * Math.sin(fase * (h + 1));
        d[awal + i] = x * 0.22 * Math.sin((Math.PI * i) / pjg) ** 0.7;
      }
    }
    this.cache.set(id, buf);
    return buf;
  }

  /** Membuat dan menyimpan bunyi dari rumus; f menerima waktu dalam detik. */
  private racik(kunci: string, detik: number, f: (t: number) => number): AudioBuffer {
    const ada = this.cache.get(kunci);
    if (ada) return ada;
    const b = this.ctx.createBuffer(1, Math.ceil(detik * HZ), HZ), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = f(i / HZ);
    this.cache.set(kunci, b);
    return b;
  }
  /** Dengung mesin; semua nadanya kelipatan 1 Hz supaya bisa diulang tanpa bunyi putus. */
  mesin() {
    const w = 2 * Math.PI;
    return this.racik('#mesin', 1, (t) => [1, 2, 3, 4, 6].reduce((a, k) => a + Math.sin(w * 46 * k * t + k) / k, 0) * 0.2 * (1 + 0.35 * Math.sin(w * 23 * t)) + Math.sin(w * 311 * t + 3 * Math.sin(w * 97 * t)) * 0.05);
  }
  /** Gerimis di atap terpal: desis halus berulang, sengaja jauh lebih pelan dari suara orang. */
  private hujan() {
    let a = 0, b = 0;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), n = 6 * HZ;
    s.buffer = this.racik('#hujan', 6, (t) => { const r = Math.random() * 2 - 1; a += (r - a) * 0.35; b += (r - b) * 0.03; return ((a - b) * 0.6 + (Math.random() < 0.0012 ? r * 0.9 : 0)) * Math.min(1, t * 8, (n / HZ - t) * 8) ** 0.5; });
    s.loop = true; g.gain.value = 0.035;
    s.connect(g).connect(this.pendengar.getInput());
    s.start();
  }
  klakson() { return this.racik('#klakson', 0.5, (t) => (t < 0.12 || (t > 0.18 && t < 0.42) ? [392, 494].reduce((a, f) => a + [1, 3, 5].reduce((x, k) => x + Math.sin(2 * Math.PI * f * k * t) / k, 0), 0) * 0.3 : 0)); }
  ting() { return this.racik('#ting', 1, (t) => [0, 0.18, 0.36].reduce((a, m) => (t < m ? a : a + Math.sin(2 * Math.PI * 1870 * (t - m)) * Math.exp(-(t - m) * 14)), 0) * 0.4); }
  /** Bunyi dus: sayat = pisau di lakban, buka = tutup terbuka, lipat = kardus dilipat, sobek = sachet disobek. */
  kertas(jenis: 'sayat' | 'buka' | 'lipat' | 'sobek') {
    let halus = 0;
    const [lama, isi] = ({
      sayat: [CONFIG.dus.sayatDetik, (t: number, r: number) => (r - halus) * (0.35 + 0.65 * Math.abs(Math.sin(t * 60))) * 0.55],
      buka: [0.5, (t: number) => halus * 2.4 * (Math.exp(-t * 9) + 0.7 * Math.exp(-Math.abs(t - 0.24) * 26))],
      lipat: [0.45, (t: number) => halus * 2.6 * (Math.exp(-Math.abs(t - 0.05) * 30) + Math.exp(-Math.abs(t - 0.3) * 22))],
      sobek: [0.16, (t: number, r: number) => (r - halus) * 0.6 * Math.min(1, t * 60) * Math.exp(-t * 14)],
    } as const)[jenis];
    const b = this.racik(`#${jenis}`, lama, (t) => { const r = Math.random() * 2 - 1; halus += (r - halus) * (jenis === 'buka' || jenis === 'lipat' ? 0.09 : 0.4); return Math.max(-1, Math.min(1, isi(t, r))); });
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; g.gain.value = 0.5;
    s.connect(g).connect(this.pendengar.getInput());
    s.start();
    return () => { try { s.stop(); } catch { /* sudah selesai */ } };
  }

  /** Bunyi pendek untuk pemain (ambil, uang, salah). */
  bunyi(jenis: 'ambil' | 'taruh' | 'uang' | 'salah' | 'lonceng' | 'langkah' | 'kentongan' | 'susun') {
    const pola: Record<typeof jenis, [number, number, OscillatorType, number][]> = {
      ambil: [[520, 0, 'sine', 0.08], [780, 0.05, 'sine', 0.08]],
      taruh: [[300, 0, 'triangle', 0.09]],
      uang: [[1050, 0, 'triangle', 0.1], [1400, 0.08, 'triangle', 0.25]],
      salah: [[190, 0, 'square', 0.14], [150, 0.14, 'square', 0.2]],
      lonceng: [[1320, 0, 'sine', 0.35], [990, 0.16, 'sine', 0.45]],
      susun: [[340, 0, 'triangle', 0.05], [510, 0.03, 'sine', 0.04]],
      langkah: [[85, 0, 'sine', 0.06]],
      kentongan: [0, 0.16, 0.32, 0.6, 0.76, 0.92].map((t) => [410, t, 'triangle', 0.12]),
    };
    for (const [f, tunda, tipe, lama] of pola[jenis]) {
      const t = this.ctx.currentTime + tunda, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = tipe; o.frequency.value = f;
      g.gain.setValueAtTime(tipe === 'square' ? 0.05 : 0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + lama);
      o.connect(g).connect(this.pendengar.getInput());
      o.start(t); o.stop(t + lama);
    }
  }
}
