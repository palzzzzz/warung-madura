import * as THREE from 'three';
import { Game } from './game';
import { acakBenih } from './acak';
import { muatAset } from './aset';
import { ULTRA } from './ultra/mode';

await muatAset();

const kanvas = document.getElementById('layar') as HTMLCanvasElement;
const param = new URLSearchParams(location.search);
const game = new Game(param.has('benih') ? acakBenih(Number(param.get('benih'))) : Math.random);
const perender = new THREE.WebGLRenderer({ canvas: kanvas, antialias: !ULTRA, powerPreference: 'high-performance' });
// Laptop berkartu grafis ganda sering memakai yang hemat daya; pemain bisa melihatnya di Settings.
const info = perender.getContext().getExtension('WEBGL_debug_renderer_info'), kartu = info ? String(perender.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
game.ui.kartu = (/ANGLE \([^,]*, (.*?)(?: \(0x| Direct3D|, |\)$)/.exec(kartu)?.[1] ?? kartu).replace(/[<>&]/g, '');
const BATAS_RASIO = Math.min(devicePixelRatio, ULTRA ? 0.6 : 0.85); // mode Ringan tidak pernah di bawah 85%
// Ultra dibatasi sekitar 2,3 juta titik: layar 2K dan 4K tidak perlu digambar penuh supaya tetap tajam.
let rasio = ULTRA ? Math.min(devicePixelRatio, 1.5, Math.sqrt(2.3e6 / (innerWidth * innerHeight))) : Math.min(devicePixelRatio, 1.5);
perender.setPixelRatio(rasio);

/** Mode Ultra punya jalur gambar sendiri; kodenya hanya dimuat kalau dipilih. */
const ultra = ULTRA ? (await import('./ultra/ultra')).pasangUltra(perender, game) : null;
const ukur = () => {
  perender.setSize(innerWidth, innerHeight, false);
  game.pemain.kamera.aspect = innerWidth / innerHeight;
  game.pemain.kamera.updateProjectionMatrix();
  ultra?.ukur(innerWidth, innerHeight, rasio);
};
addEventListener('resize', ukur);
ukur();
if (ultra) {
  const m = document.getElementById('memuat')!;
  m.textContent = 'Menyiapkan cahaya dan hujan... (bisa sampai satu menit)';
  m.style.cssText = 'z-index:99;background:#0d1020';
  await ultra.siapkan();
  // Gambar pertama ditunggu sampai kartu grafis benar-benar selesai. Kalau menu muncul lebih dulu, layar bisa membeku
  // puluhan detik sesudah Play, dan pernah membuat tab Chrome mati.
  const gl = perender.getContext() as WebGL2RenderingContext;
  for (let i = 0; i < 4; i++) {
    ultra.gambar(i / 30);
    const tanda = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (tanda && !gl.isContextLost() && gl.clientWaitSync(tanda, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((r) => setTimeout(r, 60));
    gl.deleteSync(tanda);
  }
}
document.getElementById('memuat')!.remove();
game.bukaMenu();

// ---------- Mouse dan papan tombol ----------
game.kunciMouse = (ya) => {
  if (!ya) { if (document.pointerLockElement) document.exitPointerLock(); return; }
  const janji = kanvas.requestPointerLock() as Promise<void> | undefined;
  janji?.catch(() => game.jeda());
};
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement) game.jeda();
  else if (game.ui.terbuka) document.exitPointerLock();
});
document.addEventListener('mousemove', (e) => { if (document.pointerLockElement && game.fase === 'main') game.pemain.lihat(e.movementX, e.movementY); });

document.addEventListener('mousedown', (e) => {
  if (game.fase !== 'main' || game.ui.terbuka) return;
  if (!document.pointerLockElement) return game.kunciMouse(true);
  if (e.button === 0) game.klik('kiri');
  if (e.button === 2) game.klik('kanan');
});
addEventListener('mouseup', () => game.lepasKlik());
document.addEventListener('contextmenu', (e) => e.preventDefault());

const tekan = new Set<string>();
const terapkan = () => {
  const s = (k: string) => (tekan.has(k) ? 1 : 0);
  game.pemain.masukan = { maju: s('KeyW') - s('KeyS'), kanan: s('KeyD') - s('KeyA'), lari: tekan.has('ShiftLeft') || tekan.has('ShiftRight') };
};
addEventListener('keydown', (e) => {
  tekan.add(e.code);
  terapkan();
  if (e.repeat) return;
  if (e.code === 'KeyE') game.tekanE();
  if (e.code === 'KeyQ') game.kembalikan();
  if (e.code === 'KeyB') game.gantiOtomatis();
  if (e.code === 'KeyV') game.mulaiBicara();
});
addEventListener('keyup', (e) => { if (e.code === 'KeyV') game.selesaiBicara(); if (e.code === 'KeyE') game.lepasE(); tekan.delete(e.code); terapkan(); });
addEventListener('blur', () => { tekan.clear(); terapkan(); game.lepasE(); game.lepasKlik(); game.selesaiBicara(); game.jeda(); });

// ---------- Putaran utama ----------
/** Laptop yang tersendat menurunkan resolusi sedikit demi sedikit, supaya geraknya tetap mulus. */
let lamaFrame = 0, jumlahFrame = 0, sudahSaran = false;
const jagaKelancaran = (ms: number) => {
  if (ms > (ULTRA ? 1000 : 200) || game.fase !== 'main') { lamaFrame = jumlahFrame = 0; return; } // tab baru dibuka lagi atau sedang di menu
  lamaFrame += ms;
  if (++jumlahFrame < 120 && !(ULTRA && lamaFrame > 2000)) return;
  const rata = lamaFrame / jumlahFrame;
  if (rata > 19 && rasio > BATAS_RASIO) { rasio = Math.max(BATAS_RASIO, rasio * (ULTRA ? Math.max(0.75, Math.min(0.94, Math.sqrt(17 / rata))) : 0.94)); perender.setPixelRatio(rasio); ukur(); }
  else if (ULTRA && rata > 33 && !sudahSaran) { sudahSaran = true; game.ui.pesan('Ultra masih berat di laptop ini. Tekan Esc, lalu ganti gambar ke Ringan.', 'buruk'); }
  lamaFrame = jumlahFrame = 0;
};
const gambar = (detik: number) => (ultra ? ultra.gambar(detik) : perender.render(game.adegan, game.pemain.kamera));
let lalu = performance.now();
let manual = false, gambarAwal = 0;
perender.setAnimationLoop((t) => {
  const dt = Math.min(0.05, Math.max(0, (t - lalu) / 1000));
  if (!manual && game.fase !== 'awal') jagaKelancaran(t - lalu);
  lalu = t;
  if (manual) return; // uji otomatis menjalankan waktunya sendiri
  // Di belakang menu pembuka warungnya cukup digambar sesekali, supaya siap tanpa membebani laptop.
  if (game.fase === 'awal' && (++gambarAwal % 20 || (ULTRA && gambarAwal > 40))) return; // Ultra sudah disiapkan sebelum menu muncul
  game.langkah(dt);
  gambar(t / 1000);
});

if (import.meta.env.DEV) Object.assign(window, { __warung: { game, perender, gambar, manual: (ya: boolean) => (manual = ya) } });
