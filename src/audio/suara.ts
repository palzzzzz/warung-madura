import * as THREE from 'three';
import { CONFIG, type JenisSuara } from '../config';
import { adaKasar, NASKAH, teksSensor, TINGKAT, waktuSensor, type Pembicara, type Tingkat } from './naskah';
import { ULTRA } from '../ultra/mode';

const NADA: Record<JenisSuara, number> = { bapak_tua: 95, laki_dewasa: 125, laki_muda: 150, perempuan_dewasa: 215, perempuan_muda: 240, anak: 300, pemain: 145 };
const VOKAL = [[750, 1200], [450, 1900], [330, 2300], [480, 900], [360, 800]];
const HZ = 16_000;

export class Suara {
  pendengar = new THREE.AudioListener();
  private cache = new Map<string, AudioBuffer>();
  private rekaman = new Map<string, AudioBuffer>();
  private sudahMuat = false;
  private tingkat = Number(localStorage.getItem('warung.volume') ?? CONFIG.suara.volumeAwal);
  private redup = false;
  private pemuatan = new Map<string, Promise<void>>();
  private disiapkan = new Set<Pembicara>();
  private tersensor = new WeakMap<AudioBuffer, AudioBuffer>();
  private omongan: Tingkat = TINGKAT.find((t) => t === localStorage.getItem('warung.omongan')) ?? CONFIG.suara.omonganAwal;
  private tiiit = localStorage.getItem('warung.sensor') === 'ya';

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

  /** Harus dipanggil dari klik pemain. */
  mulai() {
    if (this.ctx.state !== 'running') void this.ctx.resume();
    if (this.sudahMuat) return;
    this.sudahMuat = true;
    if (ULTRA) this.hujan(0.035);
    this.siapkan('pemain'); this.siapkan('warga');
  }
  /** Mengambil rekaman satu tokoh sebelum ia bicara. File baru di folder `suara` langsung terpakai asal namanya sama dengan id di naskah. */
  siapkan(tipe: Pembicara) {
    if (this.disiapkan.has(tipe)) return;
    this.disiapkan.add(tipe);
    // Kalimat di atas tingkat pilihan pemain baru diambil kalau pilihannya berubah.
    const maks = TINGKAT.indexOf(this.tingkatOmongan), antre = [...NASKAH.values()].filter((b) => b.tipe === tipe && TINGKAT.indexOf(b.tingkat) <= maks).map((b) => b.id);
    const pekerja = async () => { for (let id = antre.shift(); id; id = antre.shift()) await this.muat(id); };
    for (let i = 0; i < 4; i++) void pekerja();
  }
  private muat(id: string): Promise<void> {
    const ada = this.pemuatan.get(id);
    if (ada) return ada;
    const janji = (async () => {
      try {
        const r = await fetch(`${import.meta.env.BASE_URL}suara/${id}.mp3`);
        if (!r.ok || r.headers.get('content-type')?.startsWith('text/html')) return; // belum direkam
        this.rekaman.set(id, await this.ctx.decodeAudioData(await r.arrayBuffer()));
      } catch { /* gumaman menjadi pengganti */ }
    })();
    this.pemuatan.set(id, janji);
    return janji;
  }
  punya(id: string) { return this.rekaman.has(id); }
  get tingkatOmongan() { return this.omongan; }
  aturOmongan(t: Tingkat) {
    this.omongan = t; localStorage.setItem('warung.omongan', t);
    const dulu = [...this.disiapkan]; this.disiapkan.clear();
    for (const x of dulu) this.siapkan(x);
  }
  get sensor() { return this.tiiit; }
  aturSensor(ya: boolean) { this.tiiit = ya; localStorage.setItem('warung.sensor', ya ? 'ya' : 'tidak'); }
  teks(id: string) { const t = NASKAH.get(id)!.teks; return this.tiiit ? teksSensor(t) : t; }
  /** Rekaman kalau ada, gumaman kalau belum. Dengan sensor, kata kasarnya ditutup bunyi tiiit. */
  kalimat(id: string): AudioBuffer {
    const b = NASKAH.get(id)!, asli = this.rekaman.get(id) ?? this.gumaman(id, b.suara, b.teks);
    if (!this.tiiit || !adaKasar(b.teks)) return asli;
    const ada = this.tersensor.get(asli);
    if (ada) return ada;
    const s = this.ctx.createBuffer(1, asli.length, asli.sampleRate), d = s.getChannelData(0), hz = asli.sampleRate;
    d.set(asli.getChannelData(0));
    for (const [t0, t1] of waktuSensor(b, asli.duration)) {
      const n0 = Math.floor(t0 * hz), n1 = Math.min(d.length, Math.ceil(t1 * hz));
      for (let i = n0; i < n1; i++) d[i] = Math.sin((2 * Math.PI * 1000 * i) / hz) * 0.2 * Math.min(1, (i - n0) / 200, (n1 - i) / 200);
    }
    this.tersensor.set(asli, s);
    return s;
  }
  /** Memutar satu kalimat tanpa posisi: suara pemain dan tes suara. */
  async putar(id: string): Promise<void> {
    this.mulai();
    await this.muat(id);
    await new Promise<void>((r) => { this.bunyikan(id, r); });
  }
  private kini: AudioBufferSourceNode | null = null;
  /** Suara pemain. Kalimat baru memotong yang lama. Hasilnya lama kalimat dalam detik. */
  bunyikan(id: string, selesai: () => void = () => {}): number {
    try { this.kini?.stop(); } catch { /* sudah selesai */ }
    const s = this.ctx.createBufferSource();
    s.buffer = this.kalimat(id);
    s.connect(this.pendengar.getInput());
    s.onended = selesai;
    s.start();
    this.kini = s;
    return s.buffer.duration;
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
  private hujanMenu: (() => void) | null = null;
  /** Hujan di menu pembuka; dipanggil setelah pemain mengklik sesuatu. */
  bunyiHujan(ya: boolean) {
    if (ya && !this.hujanMenu) { void this.ctx.resume(); this.hujanMenu = this.hujan(0.16); }
    if (!ya) { this.hujanMenu?.(); this.hujanMenu = null; }
  }
  /** Gerimis di atap terpal: desis halus berulang, sengaja jauh lebih pelan dari suara orang. Mengembalikan cara menghentikannya. */
  private hujan(keras: number) {
    let a = 0, b = 0;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), n = 6 * HZ;
    s.buffer = this.racik('#hujan', 6, (t) => { const r = Math.random() * 2 - 1; a += (r - a) * 0.35; b += (r - b) * 0.03; return ((a - b) * 0.6 + (Math.random() < 0.0012 ? r * 0.9 : 0)) * Math.min(1, t * 8, (n / HZ - t) * 8) ** 0.5; });
    s.loop = true; g.gain.value = keras;
    s.connect(g).connect(this.pendengar.getInput());
    s.start();
    return () => { const t = this.ctx.currentTime; g.gain.setValueAtTime(keras, t); g.gain.linearRampToValueAtTime(0, t + 0.6); s.stop(t + 0.7); };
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
