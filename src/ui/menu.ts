/** Menu pembuka: foto warung saat hujan yang bergeser pelan, karakter penjual di depannya, nama pemain, lalu masuk ke dalam warung. */
const KUNCI = 'warung.nama', MAKS = 16;
const rapi = (s: string) => s.replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAKS);
export const namaPemain = () => rapi(localStorage.getItem(KUNCI) ?? '') || 'Penjual';

export interface IsiMenu { main: () => void; settings: () => void; cara: () => void; hujan: (ya: boolean) => void }

export function bukaMenu(isi: IsiMenu) {
  const dasar = `${import.meta.env.BASE_URL}aset/menu/`, m = document.createElement('main');
  m.id = 'menu';
  m.innerHTML = `<div class="lapis latar"><img src="${dasar}latar.webp" alt=""></div><canvas class="hujan" aria-hidden="true"></canvas>
    <div class="lapis orang"><img src="${dasar}penjual.webp" alt="Penjual warung berdiri di teras saat hujan"></div><div class="gelap"></div>
    <form class="isi" autocomplete="off"><h1><span>Warung Madura</span><b>24 Jam</b></h1>
      <label for="nama">Nama kamu</label><input id="nama" maxlength="${MAKS}" placeholder="Misalnya: Cak Jaga" spellcheck="false">
      <button class="play" type="submit">Play</button>
      <div class="kecil"><button type="button" data-ke="settings">Settings</button><button type="button" data-ke="cara">Cara main</button></div></form>`;
  document.body.append(m);
  const kolom = m.querySelector<HTMLInputElement>('#nama')!, tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
  kolom.value = rapi(localStorage.getItem(KUNCI) ?? '');
  kolom.addEventListener('keydown', (e) => e.stopPropagation()); // huruf di nama bukan perintah permainan
  m.querySelectorAll<HTMLElement>('[data-ke]').forEach((b) => (b.onclick = () => (b.dataset.ke === 'settings' ? isi.settings() : isi.cara())));
  // Browser baru mengizinkan suara sesudah ada klik atau ketikan.
  const bunyi = () => isi.hujan(true);
  m.addEventListener('pointerdown', bunyi, { once: true }); m.addEventListener('keydown', bunyi, { once: true, capture: true });

  const berhenti = tenang ? () => {} : jatuhkanHujan(m.querySelector('canvas')!);
  let sudah = false;
  m.querySelector('form')!.onsubmit = (e) => {
    e.preventDefault();
    if (sudah) return;
    sudah = true;
    localStorage.setItem(KUNCI, rapi(kolom.value));
    kolom.blur();
    m.classList.add('masuk');
    isi.main(); // langsung, karena mouse hanya boleh dikunci dari klik pemain
    setTimeout(() => { berhenti(); isi.hujan(false); m.remove(); }, tenang ? 350 : 1500);
  };
  if (!kolom.value && matchMedia('(pointer: fine)').matches) kolom.focus();
}

/** Hujan di dua jarak: garis jauh yang tipis dan garis dekat yang panjang. */
function jatuhkanHujan(k: HTMLCanvasElement) {
  const c = k.getContext('2d')!, tetes = Array.from({ length: 230 }, (_, i) => ({ x: Math.random(), y: Math.random(), dekat: i < 46 }));
  let hidup = true, lalu = performance.now(), l = 0, t = 0;
  const ukur = () => { l = k.width = Math.round(innerWidth * 0.75); t = k.height = Math.round(innerHeight * 0.75); };
  ukur();
  addEventListener('resize', ukur);
  const gambar = (n: number) => {
    if (!hidup) return;
    const dt = Math.min(0.05, (n - lalu) / 1000);
    lalu = n;
    c.clearRect(0, 0, l, t);
    for (const dekat of [false, true]) {
      c.strokeStyle = dekat ? '#e4ecff5c' : '#cfdcff38'; c.lineWidth = dekat ? 1.5 : 1;
      c.beginPath();
      for (const q of tetes) {
        if (q.dekat !== dekat) continue;
        q.y += dt * (dekat ? 2.1 : 1.35); q.x += dt * 0.07;
        if (q.y > 1.05) { q.y = -0.1 - Math.random() * 0.2; q.x = Math.random() * 1.05 - 0.05; }
        const p = t * (dekat ? 0.075 : 0.035);
        c.moveTo(q.x * l, q.y * t); c.lineTo(q.x * l + p * 0.055, q.y * t + p);
      }
      c.stroke();
    }
    requestAnimationFrame(gambar);
  };
  requestAnimationFrame(gambar);
  return () => { hidup = false; removeEventListener('resize', ukur); };
}
