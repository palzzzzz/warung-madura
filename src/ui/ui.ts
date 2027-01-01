import { CONFIG, type IdBarang } from '../config';
import { TINGKAT, type Tingkat } from '../audio/naskah';
import { gantiMutu, MUTU, type Mutu } from '../ultra/mode';
import { bukaMenu, namaPemain } from './menu';
import { rupiah } from '../economy/uang';
import { perIsi, type Pegangan } from '../economy/stok';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const GAMBAR: [Mutu, string, string][] = [
  ['ringan', 'Ringan', 'Paling lancar, cocok untuk semua laptop.'],
  ['ultra', 'Ultra Lancar', 'Hujan dan pantulan. Ketajamannya menyesuaikan laptop.'],
  ['ultra-tajam', 'Ultra Tajam', 'Selalu resolusi penuh. Butuh kartu grafis kuat.'],
];
export interface Pilihan { teks: string; aksi: () => void; utama?: boolean }
export interface Laporan {
  judul: string; alasan: string; dilayani: number; pergi: number; omzet: number; modal: number; operasional: number;
  utang: number; hilang: number; salahKembalian: number; potongan: number; kardus: number; kas: number; reputasi: number;
}

export class Ui {
  terbuka = false;
  private tombol = new Map<string, () => void>();
  private cacheTeks = new Map<string, string>();
  volume: number = CONFIG.suara.volumeAwal;
  saatVolume: (v: number) => void = () => {};
  peka = 1;
  saatPeka: (n: number) => void = () => {};
  /** Nama kartu grafis yang dipakai browser. */
  kartu = '';
  saatKeluar: () => void = () => {};
  otomatis: () => boolean = () => false;
  saatOtomatis: () => void = () => {};
  saatTes: (tulis: (s: string) => void) => void = () => {};
  /** Baris tombol "Balas dengan suara" di menu; kembali() membuka menu lagi. */
  teksIzin: () => string = () => '';
  omongan: () => { tingkat: Tingkat; sensor: boolean } = () => ({ tingkat: 'pedas', sensor: false });
  saatOmongan: (t: Tingkat) => void = () => {};
  saatSensor: (ya: boolean) => void = () => {};
  saatIzin: (kembali: () => void) => void = () => {};

  constructor() {
    addEventListener('keydown', (e) => {
      if (!this.terbuka || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const f = this.tombol.get(e.key);
      if (f) { e.preventDefault(); e.stopImmediatePropagation(); f(); }
    });
  }
  private isi(id: string, html: string) {
    if (this.cacheTeks.get(id) === html) return;
    this.cacheTeks.set(id, html);
    el(id).innerHTML = html;
  }

  tampilHud(ya: boolean) { el('hud').hidden = !ya; }
  hud(d: { jam: string; kas: number; reputasi: number; antre: number; petunjuk: string; kena: boolean; tangan: Pegangan[]; pesanan: { nama: string; daftar: { id: IdBarang; ada: number; minta: number }[]; sabar: number } | null }) {
    this.isi('jam', d.jam);
    this.isi('kas', rupiah(d.kas));
    this.isi('repAngka', String(Math.round(d.reputasi)));
    el<HTMLMeterElement>('repBar').value = d.reputasi;
    this.isi('antre', `Antrean: ${d.antre}${this.otomatis() ? ' <b class="oto">Jaga otomatis (B)</b>' : ''}`);
    this.isi('petunjuk', d.petunjuk);
    el('silang').classList.toggle('kena', d.kena);
    const p = d.tangan[0];
    this.isi('bawaan', !p ? 'Tangan kosong'
      : p.jenis === 'dus' ? `Membawa dus ${CONFIG.barang[p.id].nama} (${p.isi ? `isi ${p.isi}${perIsi(p.id) > 1 ? ' renceng' : ''}` : 'kosong'}${p.buka ? '' : ', tersegel'})`
      : p.jenis === 'kardus' ? `Membawa ${p.n} kardus lipat`
      : `Membawa: ${d.tangan.map((x) => `${x.jenis === 'renceng' ? 'renceng ' : ''}${CONFIG.barang[x.id].nama}`).join(', ')}`);
    el('pesanan').hidden = !d.pesanan;
    if (d.pesanan) {
      const s = Math.ceil(d.pesanan.sabar * 50) * 2;
      this.isi('pesanan', `<b>${d.pesanan.nama}</b><ul>${d.pesanan.daftar.map((x) => `<li class="${x.ada >= x.minta ? 'ok' : ''}">${x.ada >= x.minta ? '✓' : '•'} ${CONFIG.barang[x.id].nama}${x.minta > 1 ? ` <b>×${x.minta}</b>${x.ada && x.ada < x.minta ? ` (${x.ada} siap)` : ''}` : ''}</li>`).join('')}</ul>
        <div class="sabar" role="meter" aria-label="Kesabaran" aria-valuenow="${s}"><div style="width:${s}%;background:${s > 50 ? '#7bd66f' : s > 25 ? '#ffc23d' : '#ff5d47'}"></div></div>`);
    }
  }
  pesan(teks: string, jenis: 'baik' | 'buruk' | 'biasa' = 'biasa') {
    const d = document.createElement('div');
    d.className = jenis; d.textContent = teks;
    const w = el('pesan');
    w.append(d);
    while (w.children.length > 3) w.firstElementChild!.remove();
    setTimeout(() => d.remove(), 3200);
  }

  /** Teks ucapan pemain; null menyembunyikannya. */
  ucapan(teks: string | null, mendengar = false) {
    clearTimeout(this.tundaUcapan);
    const u = el('ucapan');
    u.hidden = teks === null;
    u.classList.toggle('dengar', mendengar);
    u.textContent = teks ?? '';
    if (teks !== null && !mendengar) this.tundaUcapan = window.setTimeout(() => (u.hidden = true), 3500);
  }
  private tundaUcapan = 0;

  tutup() { this.terbuka = false; this.tombol.clear(); el('panel').hidden = true; el('panel').innerHTML = ''; }
  private buka(html: string, ringan: boolean) {
    this.tombol.clear();
    this.terbuka = true;
    const p = el('panel');
    p.className = ringan ? 'ringan' : '';
    p.hidden = false;
    p.innerHTML = `<div class="kartu">${html}</div>`;
    return p;
  }
  private pasangPilihan(p: HTMLElement, daftar: Pilihan[]) {
    const w = p.querySelector('.tombol.pilihan')!;
    daftar.forEach((x, i) => {
      const b = document.createElement('button');
      b.innerHTML = daftar.length > 1 ? `<kbd>${i + 1}</kbd>` : '';
      b.append(x.teks);
      if (x.utama) b.className = 'utama';
      b.onclick = x.aksi;
      w.append(b);
      this.tombol.set(String(i + 1), x.aksi);
    });
  }

  dialog(judul: string, isi: string, daftar: Pilihan[], saatBatal: () => void) {
    const p = this.buka(`<h2>${judul}</h2>${isi}<div class="tombol pilihan"></div>`, true);
    this.pasangPilihan(p, daftar);
    this.tombol.set('Escape', saatBatal);
  }

  kembalian(total: number, bayar: number, kasMaks: number, selesai: (diberi: number) => void, batal: () => void) {
    let diberi = 0;
    const p = this.buka(`<h2>Beri kembalian</h2>
      <p class="baris"><span>Total belanja</span><b>${rupiah(total)}</b></p><p class="baris"><span>Uang pembeli</span><b>${rupiah(bayar)}</b></p>
      <div class="diberi" aria-live="polite"></div><div class="tombol uang"></div>
      <div class="tombol" style="grid-template-columns:1fr 2fr"><button id="ulang"><kbd>Backspace</kbd>Ulang</button><button id="beri" class="utama">Serahkan (Enter)</button></div>`, true);
    const angka = p.querySelector('.diberi')!;
    const gambar = () => (angka.textContent = `Kembalian: ${rupiah(diberi)}`);
    const w = p.querySelector('.uang')!;
    CONFIG.uang.pecahan.forEach((n, i) => {
      const tambah = () => { if (diberi + n <= kasMaks) { diberi += n; gambar(); } };
      const b = document.createElement('button');
      b.innerHTML = `<kbd>${i + 1}</kbd>${n.toLocaleString('id-ID')}`;
      b.onclick = tambah;
      w.append(b);
      this.tombol.set(String(i + 1), tambah);
    });
    const ulang = () => { diberi = 0; gambar(); }, beri = () => selesai(diberi);
    p.querySelector<HTMLElement>('#ulang')!.onclick = ulang;
    p.querySelector<HTMLElement>('#beri')!.onclick = beri;
    this.tombol.set('Backspace', ulang).set('Enter', beri).set('Escape', batal);
    gambar();
  }

  izinSuara(didukung: boolean, ya: () => void, tidak: () => void) {
    const p = this.buka(didukung
      ? `<h2>Balas pembeli dengan suaramu?</h2><p>Tahan <b>V</b> lalu bicara, misalnya "sabar" atau "habis".</p>
        <p><b>Privasi:</b> pengenalan suara di Chrome bisa mengirim rekaman suaramu ke server Google. Mikrofon hanya dipakai selama V ditahan, dan game ini tidak menyimpan rekamannya.</p>
        <p>Kalau tidak mau, kamu tetap bisa menjawab dengan tombol 1 sampai 4.</p><div class="tombol pilihan"></div>`
      : `<h2>Browser ini belum mendukung</h2><p>Pengenalan suara butuh Chrome. Tekan V untuk memilih jawaban dengan tombol 1 sampai 4.</p><div class="tombol pilihan"></div>`, false);
    this.pasangPilihan(p, didukung ? [{ teks: 'Izinkan mikrofon', aksi: ya, utama: true }, { teks: 'Pakai tombol 1 sampai 4 saja', aksi: tidak }] : [{ teks: 'Mengerti', aksi: tidak, utama: true }]);
    this.tombol.set('Escape', tidak);
  }

  /** Tombol tanpa angka, supaya tidak terpencet dari papan tombol. */
  private tambahTombol(p: HTMLElement, teks: string, aksi: () => void) { const b = document.createElement('button'); b.textContent = teks; b.onclick = aksi; p.querySelector('.tombol.pilihan')!.append(b); }
  /** `keluar` menambah tombol kembali ke menu pembuka. */
  private penuh(html: string, tombol: Pilihan, keluar = '') {
    const p = this.buka(`${html}<label>Volume <input type="range" min="0" max="1" step="0.05" value="${this.volume}" id="volume"></label>
      <label>Sensitivitas mouse <input type="range" min="0.2" max="3" step="0.1" value="${this.peka}" id="peka"><output id="angkaPeka">${this.peka.toFixed(1)}</output></label>
      <fieldset class="omongan"><legend>Omongan pembeli</legend><div class="tombol tiga">${TINGKAT.map((t) => `<button data-tingkat="${t}">${t[0].toUpperCase()}${t.slice(1)}</button>`).join('')}</div>
      <p id="artiOmongan" aria-live="polite"></p><label class="sensor"><input type="checkbox" id="sensor"> Sensor kata kasar dengan bunyi "tiiit"</label></fieldset>
      <div class="tombol dua"><button id="tes">Tes suara</button><button id="izin">${this.teksIzin()}</button></div><fieldset class="omongan"><legend>Gambar</legend><div class="tombol tiga">${GAMBAR.map(([m, n]) => `<button data-mutu="${m}" aria-pressed="${m === MUTU}">${n}</button>`).join('')}</div><p>${GAMBAR.find(([m]) => m === MUTU)![2]}${keluar.includes('tidak disimpan') ? ' Mengganti gambar mengulang malam ini dari awal.' : ''}</p></fieldset>${this.kartu ? `<p class="kartuGrafis">Kartu grafis yang dipakai: ${this.kartu}</p>` : ''}<p id="hasilTes" aria-live="polite"></p><div class="tombol pilihan"></div>`, false);
    const arti = { sopan: 'Semua orang bicara baik-baik.', pedas: 'Banyak sindiran, tanpa kata kasar.', kasar: 'Ada makian. Kurang cocok kalau ada anak kecil di dekatmu.' };
    const tandai = () => { const o = this.omongan(); p.querySelectorAll<HTMLElement>('[data-tingkat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tingkat === o.tingkat))); p.querySelector('#artiOmongan')!.textContent = arti[o.tingkat]; const s = p.querySelector<HTMLInputElement>('#sensor')!; s.checked = o.sensor; s.disabled = o.tingkat !== 'kasar'; };
    p.querySelectorAll<HTMLElement>('[data-tingkat]').forEach((b) => (b.onclick = () => { this.saatOmongan(b.dataset.tingkat as Tingkat); tandai(); }));
    p.querySelector<HTMLInputElement>('#sensor')!.onchange = (e) => this.saatSensor((e.target as HTMLInputElement).checked);
    tandai();
    p.querySelector<HTMLInputElement>('#peka')!.oninput = (e) => { this.peka = +(e.target as HTMLInputElement).value; p.querySelector('#angkaPeka')!.textContent = this.peka.toFixed(1); this.saatPeka(this.peka); };
    p.querySelector<HTMLInputElement>('#volume')!.oninput = (e) => { this.volume = +(e.target as HTMLInputElement).value; this.saatVolume(this.volume); };
    p.querySelector<HTMLElement>('#tes')!.onclick = () => this.saatTes((s) => { const h = document.getElementById('hasilTes'); if (h) h.textContent = s; });
    p.querySelectorAll<HTMLElement>('[data-mutu]').forEach((b) => (b.onclick = () => { if (b.dataset.mutu !== MUTU) gantiMutu(b.dataset.mutu as Mutu); }));
    p.querySelector<HTMLElement>('#izin')!.onclick = () => this.saatIzin(() => this.penuh(html, tombol, keluar));
    this.pasangPilihan(p, [{ ...tombol, utama: true }]);
    this.tombol.delete('1');
    if (keluar) this.tambahTombol(p, keluar, () => this.saatKeluar());
  }
  /** Menu pembuka; settings dan cara main dibuka di atasnya. */
  awal(mulai: () => void, hujan: (ya: boolean) => void) {
    const tutup = () => this.tutup(), kembali = { teks: 'Kembali', aksi: tutup };
    bukaMenu({ main: mulai, hujan, settings: () => { this.penuh('<h2>Settings</h2>', kembali); this.tombol.set('Escape', tutup); }, cara: () => {
      const p = this.buka(`<div class="cara"><h2>Cara main</h2><p>Layani pembeli sampai jam 4 pagi. Jangan sampai kas habis atau reputasi 0.</p>
      <table><tr><td>Jalan / jalan cepat</td><td>WASD / Shift</td></tr><tr><td>Melihat</td><td>Mouse</td></tr><tr><td>Ambil barang</td><td>Klik kiri</td></tr><tr><td>Taruh barang</td><td>Klik kanan</td></tr><tr><td>Buka atau lipat dus</td><td>Tahan E</td></tr><tr><td>Susun isi dus ke rak</td><td>Tahan klik kiri</td></tr><tr><td>Serahkan, terima uang</td><td>E</td></tr><tr><td>Kembalikan ke tempat asal</td><td>Q</td></tr><tr><td>Bicara ke pembeli</td><td>Tahan V</td></tr><tr><td>Jaga otomatis</td><td>B</td></tr><tr><td>Jeda, keluar</td><td>Esc</td></tr></table>
      <p>Rak bisa kosong. Buka dus di gudang belakang, angkat dengan E, lalu susun isinya ke rak. Kardus kosong bisa dijual ke tukang rongsok. Mau jalan-jalan keluar warung? Tekan B, nanti penjaga pengganti yang melayani.</p><div class="tombol pilihan"></div></div>`, false);
      this.pasangPilihan(p, [{ ...kembali, utama: true }]); this.tombol.delete('1'); this.tombol.set('Escape', tutup);
    } });
  }
  jeda(lanjut: () => void) { this.penuh(`<h2>Jeda</h2><p>Warung menunggumu, ${namaPemain()}.</p>`, { teks: 'Lanjut', aksi: lanjut }, 'Keluar ke menu (malam ini tidak disimpan)'); }
  laporan(l: Laporan, lagi: () => void) {
    const untung = l.omzet + l.kardus - l.modal - l.operasional;
    const b = (k: string, v: string) => `<tr><td>${k}</td><td>${v}</td></tr>`;
    const p = this.buka(`<div class="cara"><h1>${l.judul}</h1><p>${l.alasan} Penjaga malam ini: <b>${namaPemain()}</b>.</p><table>
      ${b('Pembeli dilayani', String(l.dilayani))}${b('Pembeli pergi', String(l.pergi))}
      ${b('Uang masuk', rupiah(l.omzet))}${b('Jual kardus bekas', rupiah(l.kardus))}${b('Modal barang terjual', rupiah(-l.modal))}${b('Listrik dan sewa', rupiah(-l.operasional))}
      ${l.utang ? b('Utang tercatat (belum dibayar)', rupiah(l.utang)) : ''}${l.hilang ? b('Rugi maling dan QRIS palsu', rupiah(-l.hilang)) : ''}
      ${b('Untung bersih', rupiah(untung))}${b('Potongan tawar-menawar', rupiah(l.potongan))}${b('Selisih salah kembalian', rupiah(l.salahKembalian))}
      ${b('Kas akhir', rupiah(l.kas))}${b('Reputasi', String(Math.round(l.reputasi)))}</table><div class="tombol pilihan"></div></div>`, false);
    this.pasangPilihan(p, [{ teks: 'Main lagi', aksi: lagi, utama: true }]);
    this.tombol.delete('1');
    this.tambahTombol(p, 'Settings', () => this.penuh('<h2>Settings</h2>', { teks: 'Kembali', aksi: () => this.laporan(l, lagi) }));
    this.tambahTombol(p, 'Keluar ke menu', () => this.saatKeluar());
  }
}
