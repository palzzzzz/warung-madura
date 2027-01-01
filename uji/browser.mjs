// Uji di Chrome. Jalankan `npm run dev` dulu, lalu: node uji/browser.mjs [paketA|dus|ramai|malam <benih>|diam]
import { chromium } from 'playwright-core';
const [mode = 'paketA', benih = '1'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const h = await b.newPage({ viewport: { width: 1366, height: 768 } });
// Pengenal suara tiruan: hasilnya ditentukan window.__ucap saat V dilepas.
if (mode === 'paketA') await h.addInitScript(() => {
  window.webkitSpeechRecognition = window.SpeechRecognition = class { start() {} abort() {} stop() { setTimeout(() => { if (window.__galatSuara) this.onerror({ error: window.__galatSuara }); else if (window.__ucap) this.onresult({ results: [[{ transcript: window.__ucap }]] }); this.onend(); }, 30); } };
  navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [] });
});
const galat = [];
h.on('pageerror', (e) => galat.push(e.message));
h.on('console', (m) => m.type() === 'error' && galat.push(m.text()));
const foto = (n) => h.screenshot({ path: `uji/hasil/${mode}-${n}.png` });
await h.goto(`${process.env.ALAMAT ?? 'http://localhost:5173'}/?benih=${benih}`);
await h.waitForFunction(() => window.__warung);

if (mode === 'paketA') {
  const cek = (n, ok, info = '') => { console.log(ok ? 'LOLOS' : 'GAGAL', n, info); if (!ok) process.exitCode = 1; };
  await foto('0-menu');
  await h.getByRole('button', { name: 'Settings' }).click(); await h.getByRole('button', { name: 'Tes suara' }).click();
  await h.waitForTimeout(600);
  const keras = () => h.evaluate(async () => { const l = __warung.game.suara.pendengar, a = l.context.createAnalyser(); a.fftSize = 2048; l.filter.connect(a); const x = new Float32Array(2048); let m = 0; for (let i = 0; i < 75 && (i < 15 || m < 0.1); i++) { await new Promise((r) => setTimeout(r, 40)); a.getFloatTimeDomainData(x); for (const v of x) m = Math.max(m, Math.abs(v)); } return m; });
  let k = await keras(); cek('tes suara berbunyi', k > 0.1, k.toFixed(2));
  await h.getByRole('button', { name: 'Kembali' }).click(); await h.getByRole('button', { name: 'Play', exact: true }).click(); await h.waitForTimeout(400);
  const baca = () => h.evaluate(() => { const g = __warung.game; return { fase: g.fase, tangan: g.tangan.isi.map((x) => x.jenis + ':' + x.id), meja: g.meja, lepas: g.dunia.lepas.length, rak: { ...g.stok.rak }, calon: g.calon && { j: g.calon.jenis, m: g.calon.muat }, kunci: !!document.pointerLockElement, rep: g.reputasi }; });
  const arah = async (x, y, z, px, pz) => { await h.evaluate(([x, y, z, px, pz]) => { const p = __warung.game.pemain; p.x = px; p.z = pz; const dx = x - px, dz = z - pz; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(y - 1.6, Math.hypot(dx, dz)); }, [x, y, z, px, pz]); await h.waitForTimeout(120); };
  const klik = async (button) => { await h.mouse.down({ button }); await h.mouse.up({ button }); await h.waitForTimeout(60); };
  const mi = [-1.6, 1.3, -1.7, -1.6, -0.4];
  await arah(...mi); await klik('left'); await klik('left');
  let s = await baca(); cek('klik kiri mengambil', s.tangan.length === 2 && s.rak.mi === 7, JSON.stringify(s.tangan));
  await arah(-0.2, 0.95, 1.75, -0.2, 0.8); await foto('1-bayangan-hijau'); await klik('right');
  s = await baca(); cek('klik kanan menaruh di meja', s.tangan.length === 1 && s.meja.length === 1);
  await arah(-0.2, 0.95, 1.75, -0.2, 0.8); s = await baca(); cek('bayangan merah di atas barang lain', s.calon?.m === false, JSON.stringify(s.calon)); await foto('2-bayangan-merah');
  await klik('right'); s = await baca(); cek('merah: barang tetap di tangan', s.tangan.length === 1);
  await arah(0.6, 0, -0.2, 0.6, 0.9); await klik('right'); await foto('3-di-lantai'); s = await baca(); cek('klik kanan menaruh di lantai', s.tangan.length === 0 && s.lepas === 2);
  await klik('left'); s = await baca(); cek('ambil lagi dari lantai', s.tangan.length === 1 && s.lepas === 1);
  await arah(...mi); await klik('right'); s = await baca(); cek('klik kanan ke rak asal', s.tangan.length === 0 && s.rak.mi === 8);
  await klik('left'); await arah(-1.6, 0.44, -1.7, -1.6, -0.4); await klik('right'); s = await baca(); cek('taruh di papan rak bawah', s.tangan.length === 0 && s.lepas === 2, JSON.stringify(s.calon)); await klik('left');
  await arah(0, 1.6, 5, 1.9, 3.5); await h.keyboard.press('KeyQ'); s = await baca(); cek('Q dari teras kembali ke rak', s.tangan.length === 0 && s.rak.mi === 8);
  await h.evaluate(() => { const g = __warung.game; g.tangan.isi = [{ jenis: 'barang', id: 'mi' }]; g.stok.rak.mi = 12; }); await h.keyboard.press('KeyQ'); s = await baca(); cek('Q saat rak penuh: jatuh ke lantai, tidak hilang', s.tangan.length === 0 && s.lepas === 2);
  // dus: taruh di lantai dan ambil lagi
  await arah(1.2, 0.4, -3.8, 0.2, -3.6); await klik('left'); await arah(0, 0, -2.9, 0, -4); await klik('right'); await h.waitForTimeout(80); s = await baca(); cek('dus ditaruh di lantai', s.tangan.length === 0 && s.lepas === 3); await foto('4-dus-gudang'); await klik('left'); await h.keyboard.press('KeyQ');
  // pembeli
  await h.evaluate(() => { const g = __warung.game, d = g.datang.bind(g); g.datang = (dt) => { const c = g.acak; let n = 0; g.acak = () => (n++ ? c() : 0.1); d(dt); g.acak = c; }; g.datangLagi = 999; g.datangLagi = 0; });
  await h.waitForFunction(() => __warung.game.depan?.sudahPesan, null, { timeout: 25000 });
  await arah(0.1, 1.35, 2.65, 0.1, 0.8); await h.waitForTimeout(500); k = await keras(); cek('suara pembeli berbunyi', k > 0.1, k.toFixed(2)); cek('rekaman penjual termuat', await h.evaluate(() => __warung.game.suara.punya('penjual_01'))); await foto('5-pembeli-bicara');
  await h.keyboard.press('KeyV'); await h.waitForTimeout(200); await foto('6-izin-suara'); s = await baca(); cek('minta izin dulu, waktu berhenti', s.fase === 'jeda');
  await h.getByRole('button', { name: 'Izinkan mikrofon' }).click(); await h.waitForTimeout(400); s = await baca(); cek('kembali main setelah izin', s.fase === 'main' && s.kunci);
  const bicara = async (u) => { await h.evaluate((u) => (window.__ucap = u), u); await h.keyboard.down('KeyV'); await h.waitForTimeout(150); await h.keyboard.up('KeyV'); await h.waitForTimeout(250); };
  await h.evaluate(() => (__warung.game.depan.kesabaran = 0.5));
  const sabar = () => h.evaluate(() => __warung.game.depan.kesabaran);
  await bicara('sabar ya'); const s1 = await sabar(); await foto('7-balas-sabar'); await bicara('sabar'); const s2 = await sabar(); cek('"sabar" menambah kesabaran sekali saja', s1 > 0.7 && s2 < s1, `${s1.toFixed(2)} lalu ${s2.toFixed(2)}`);
  const p1 = await h.evaluate(() => [...__warung.game.depan.pesanan]); await bicara('maaf habis'); const p2 = await h.evaluate(() => [...__warung.game.depan.pesanan]); cek('"habis" mengganti barang', p1.join() !== p2.join(), `${p1} -> ${p2}`);
  await bicara('maling'); await h.waitForTimeout(2600); await arah(0, 1.3, 4, 0.1, 0.8); await foto('8-warga'); cek('"maling" memanggil warga', await h.evaluate(() => __warung.game.warga.length === 2));
  await h.evaluate(() => { window.__galatSuara = 'not-allowed'; if (__warung.game.depan) __warung.game.depan.kesabaran = 1; }); await bicara(''); await h.waitForTimeout(150); await foto('9-tombol-1-4'); cek('mikrofon ditolak: muncul 6 pilihan', (await h.locator('.pilihan button').count()) === 6);
  await h.keyboard.press('1'); await h.waitForTimeout(300); s = await baca(); cek('pilihan tombol menutup panel', s.fase === 'main' && s.kunci);
  const fps = await h.evaluate(() => new Promise((ok) => { const t = []; const f = (n) => { t.push(n); t.length < 241 ? requestAnimationFrame(f) : ok(240000 / (t.at(-1) - t[0])); }; requestAnimationFrame(f); })); cek('FPS', fps > 55, fps.toFixed(1));
} else if (mode === 'dus') {
  // Alur dus dengan tombol dan mouse sungguhan, dari gudang sampai kardusnya terjual.
  const cek = (n, ok, info = '') => { console.log(ok ? 'LOLOS' : 'GAGAL', n, info); if (!ok) process.exitCode = 1; };
  await h.getByRole('button', { name: 'Play', exact: true }).click(); await h.waitForTimeout(1900);
  await h.evaluate(() => { const g = __warung.game; g.datangLagi = 999; g.stok.rak.mi = 0; g.stok.rak.sampo = 7; });
  const S = () => h.evaluate(() => { const g = __warung.game, t = g.tangan.isi[0]; return { t: t && { ...t }, n: g.tangan.isi.length, mi: g.stok.rak.mi, sampo: g.stok.rak.sampo, dusMi: g.stok.dus.mi.map((d) => [d.buka, d.isi, d.sayat]), lepas: g.dunia.lepas.map((l) => l.isi.jenis), kas: g.kas }; });
  const arah = async (x, y, z, px, pz) => { await h.evaluate(([x, y, z, px, pz]) => { const p = __warung.game.pemain; p.x = px; p.z = pz; const dx = x - px, dz = z - pz; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(y - 1.6, Math.hypot(dx, dz)); }, [x, y, z, px, pz]); await h.waitForTimeout(100); };
  const tahan = async (ms) => { await h.keyboard.down('KeyE'); await h.waitForTimeout(ms); await h.keyboard.up('KeyE'); await h.waitForTimeout(80); };
  await arah(1.2, 0.5, -3.8, 0.1, -3.7);
  await tahan(400); let s = await S(); cek('lepas E terlalu cepat: dus tetap tersegel', !s.dusMi[1][0] && s.dusMi[1][2] === 0, JSON.stringify(s.dusMi));
  await tahan(1350); s = await S(); cek('tahan E membuka dus teratas saja', s.dusMi[1][0] && !s.dusMi[0][0]); await h.waitForTimeout(700); await foto('1-terbuka-di-gudang');
  await h.mouse.down(); await h.mouse.up(); await h.waitForTimeout(80); s = await S(); cek('klik kiri mengambil satu isi dus', s.t?.jenis === 'barang' && s.dusMi[1][1] === 11);
  await arah(-1.6, 1.3, -1.7, -1.6, -0.4); await h.mouse.down({ button: 'right' }); await h.mouse.up({ button: 'right' }); await h.waitForTimeout(80); s = await S(); cek('ditaruh ke rak kosong', s.mi === 1 && s.n === 0);
  await arah(1.2, 0.5, -3.8, 0.1, -3.7); await h.keyboard.press('KeyE'); await h.waitForTimeout(80); s = await S(); cek('E mengangkat dus terbuka', s.t?.jenis === 'dus' && s.t.isi === 11);
  await arah(-1.6, 1.3, -1.7, -1.6, -0.4); await h.mouse.down(); const jejak = []; for (let i = 0; i < 12; i++) { await h.waitForTimeout(210); jejak.push((await S()).mi); } await h.mouse.up(); await foto('2-setelah-susun');
  s = await S(); cek('tahan klik menyusun berurutan sampai dus habis', s.mi === 12 && s.t?.isi === 0 && new Set(jejak).size >= 8, jejak.join(' '));
  await arah(0, 0, -0.6, 0, 0.5); await h.mouse.down({ button: 'right' }); await h.mouse.up({ button: 'right' }); await h.waitForTimeout(80); await tahan(900); s = await S(); cek('tahan E melipat dus kosong', s.t?.jenis === 'kardus' && !s.lepas.length, JSON.stringify(s.lepas));
  await h.evaluate(() => { const g = __warung.game; g.waktu = 80; }); await h.waitForTimeout(200);
  await h.evaluate(() => { const g = __warung.game, r = g.rongsok; for (let i = 0; i < 1200 && !r.menunggu; i++) r.perbarui(1 / 30); }); await arah(-2.9, 1.2, 5.2, -1.4, 3.8); await foto('3-rongsok'); await h.keyboard.press('KeyE'); await h.waitForTimeout(80); s = await S(); cek('kardus terjual ke tukang rongsok', s.kas === 101500 && s.n === 0, s.kas);
  await arah(1.2, 0.5, -3.2, 0.1, -3.1); await tahan(1350); await h.mouse.down(); await h.mouse.up(); await h.waitForTimeout(80); s = await S(); cek('dus sampo memberi serenceng', s.t?.jenis === 'renceng'); await foto('4-renceng-di-tangan');
  await arah(-1.8, 1.85, 1.5, -1.8, 0.6); await h.mouse.down({ button: 'right' }); await h.mouse.up({ button: 'right' }); await h.waitForTimeout(80); s = await S(); cek('renceng digantung di kait', s.sampo === 10 && s.n === 0);
  await h.mouse.down(); await h.mouse.up(); await h.waitForTimeout(80); s = await S(); cek('sachet disobek satu per satu', s.sampo === 9 && s.t?.jenis === 'barang');
} else if (mode === 'suara') {
  const cek = (n, ok, info = '') => { console.log(ok ? 'LOLOS' : 'GAGAL', n, info); if (!ok) process.exitCode = 1; };
  await h.getByRole('button', { name: 'Settings' }).click(); await h.locator('[data-tingkat=kasar]').click(); await foto('0-menu'); cek('Kasar terpilih dan sensor bisa dinyalakan', await h.evaluate(() => document.querySelector('[data-tingkat=kasar]').ariaPressed === 'true' && !document.querySelector('#sensor').disabled));
  await h.getByRole('button', { name: 'Kembali' }).click(); await h.getByRole('button', { name: 'Play', exact: true }).click(); await h.waitForTimeout(200);
  await h.evaluate(async () => {
    const W = __warung, g = W.game; W.manual(true); g.kunciMouse = () => {}; g.datangLagi = 1e9; g.malingDatang = 1e9; g.rongsokKe = 9;
    const { Pembeli } = await import('/src/customers/pembeli.ts'); window.kata = [];
    const ambil = g.dek.ambil.bind(g.dek); g.dek.ambil = (...a) => { const id = ambil(...a); if (id) kata.push(id); return id; };
    window.maju = async (dtk) => { for (let i = 0; i < dtk * 30; i++) { g.waktu = Math.min(g.waktu, 60); g.reputasi = Math.max(g.reputasi, 50); g.langkah(1 / 30); if (i % 20 === 0) await new Promise((r) => setTimeout(r)); } };
    window.datang = async (tipe, pesanan) => { [...g.antrean, ...g.pulang].forEach((p) => g.buang(p)); g.antrean = []; g.pulang = []; for (const l of [...g.dunia.lepas]) g.dunia.hapusLepas(l); g.tutupPanel(); g.tunda = []; kata.length = 0; const p = new Pembeli(tipe, pesanan, g.suara, () => 0.4); p.posisi.set(0.4, 0, 3.4); g.adegan.add(p.karakter.grup); g.antrean.push(p); g.aturAntrean(); for (let i = 0; i < 60 && (!p.sudahPesan || p.sedangBicara || g.tunda.length); i++) await maju(0.5); p.kesabaran = 1; return p; };
    window.siapkanMeja = (p) => p.pesanan.forEach((id) => g.dunia.taruhDiMeja({ jenis: 'barang', id }));
    window.pencet = (n) => { const b = document.querySelectorAll('.pilihan button')[n]; if (!b) throw Error('panel tidak terbuka: ' + kata.join(' ')); b.click(); };
    window.lihat = (x = 0.1, y = 1.35, z = 2.65) => { const p = g.pemain; p.x = 0.1; p.z = 0.8; p.yaw = Math.atan2(-(x - p.x), -(z - p.z)); p.pitch = Math.atan2(y - 1.6, Math.hypot(x - p.x, z - p.z)); g.langkah(1 / 60); W.gambar(1); };
    for (const t of ['buru', 'judes', 'sopir', 'ucok', 'qris', 'curhat', 'bocah', 'maling', 'utang', 'ibu', 'keramas']) g.suara.siapkan(t);
  });
  await h.waitForTimeout(2500);
  const main = (f, a) => h.evaluate(f, a), S = () => main(() => ({ kata: [...kata], kas: __warung.game.kas, rep: __warung.game.reputasi, antre: __warung.game.antrean.length, meja: __warung.game.meja.length, utang: __warung.game.stat.utang, hilang: __warung.game.stat.hilang }));
  const punya = (s, id) => s.kata.some((k) => k.startsWith(id));
  let s;
  await main(async () => { await datang('curhat', []); __warung.game.aksiMeja(); pencet(0); await maju(4); lihat(); }); await foto('1-curhat'); await main(() => maju(25)); s = await S(); cek('curhat: dua cerita lalu pamit, membayar permen', punya(s, 'tukang_curhat_07') && s.kas === 100500 && !s.antre, s.kata.join(' '));
  await main(async () => { await datang('bocah', []); lihat(0.1, 1, 2.65); }); await foto('2-bocah'); await main(async () => { const g = __warung.game; for (let i = 0; i < 3; i++) { g.aksiMeja(); pencet(0); await maju(18); } }); s = await S(); cek('bocah: lupa, minta rokok, ditolak, dapat ciki', punya(s, 'bocah_02') && punya(s, 'bocah_03') && punya(s, 'penjual_15') && punya(s, 'bocah_07') && s.kas === 102500, s.kata.join(' '));
  await main(async () => { const p = await datang('judes', ['kopi']); siapkanMeja(p); __warung.game.aksiMeja(); await maju(4); lihat(); }); await foto('3-qris-judes'); await main(async () => { pencet(1); await maju(3); }); s = await S(); cek('Mbak judes membayar lewat QRIS', s.kas === 104500 && !s.antre && punya(s, 'mbak_judes_09'), s.kata.join(' '));
  await main(async () => { const p = await datang('qris', ['rokok']); siapkanMeja(p); const g = __warung.game; g.aksiMeja(); await maju(5); lihat(); }); await foto('4-qris-palsu'); await main(async () => { pencet(0); await maju(12); __warung.game.aksiMeja(); pencet(0); await maju(16); }); s = await S(); cek('QRIS palsu ketahuan, barang tetap di meja', s.meja === 1 && !s.antre && s.kas === 104500 && punya(s, 'penjual_14'), s.kata.join(' '));
  await main(async () => { const p = await datang('qris', ['rokok']); siapkanMeja(p); __warung.game.aksiMeja(); pencet(1); await maju(2); }); s = await S(); cek('QRIS palsu diterima: rugi modal', s.hilang === 21500 && s.meja === 0 && s.kas === 104500);
  await main(async () => { const p = await datang('utang', ['kopi']); siapkanMeja(p); __warung.game.aksiMeja(); await maju(3); lihat(); }); await foto('5-utang'); await main(async () => { pencet(1); await maju(6); }); s = await S(); cek('utang dicatat', s.utang === 2000 && !s.antre && s.meja === 0);
  await main(async () => { const p = await datang('utang', ['kopi']); siapkanMeja(p); const g = __warung.game; g.acak = () => 0.1; g.aksiMeja(); pencet(0); await maju(14); g.acak = Math.random; }); s = await S(); cek('utang ditagih sampai lunas', punya(s, 'tukang_utang_09') && s.kas === 106500, s.kata.join(' '));
  await main(async () => { const p = await datang('sopir', ['kopi']); p.kesabaran = 0.6; await maju(5); lihat(); }); await foto('6-sopir'); s = await S(); cek('sopir angkot memesan kopi dan mengomel kasar', punya(s, 'sopir_angkot_01') && punya(s, 'sopir_angkot_02'), s.kata.join(' '));
  await main(async () => { const p = await datang('ucok', ['minuman']); p.kesabaran = 0.6; await maju(5); lihat(); }); await foto('7-ucok'); s = await S(); cek('montir Ucok', punya(s, 'montir_ucok_01') && punya(s, 'montir_ucok_02'), s.kata.join(' '));
  const g1 = await main(async () => { const p = await datang('buru', ['rokok']), g = __warung.game; g.reputasi = 60; p.kesabaran = 0.5; g.acak = () => 0.9; g.jawab('gas'); const a = [p.kesabaran, g.reputasi]; g.acak = () => 0.1; g.jawab('gas'); const b = p.kesabaran; g.acak = Math.random; return [...a, b]; }); cek('ngegas berisiko: makin panas atau ciut', g1[0] < 0.3 && g1[1] === 56 && g1[2] > 0.5, g1.map((x) => x.toFixed(2)).join(' '));
  await main(async () => { const g = __warung.game; g.tangan.isi = [{ jenis: 'barang', id: 'mi' }]; g.antrean[0].kesabaran = 1; kata.length = 0; await maju(5); g.aksiMeja(); await maju(0.3); g.tangan.isi = []; lihat(); }); await foto('8-salah'); s = await S(); cek('salah barang ditegur', punya(s, 'bapak_buruburu_08') || punya(s, 'bapak_buruburu_09'), s.kata.join(' '));
  // Maling: ditangkap, lalu yang berikutnya lolos.
  await main(async () => { const g = __warung.game; await datang('ucok', ['minuman']); g.stok.rak.mi = 9; g.malingDatang = 0; for (let i = 0; i < 60 && !(g.maling?.tahap === 'pergi'); i++) await maju(0.5); window.miHilang = g.stok.rak.mi; kata.length = 0; }); const mi = await main(() => miHilang);
  await main(async () => { const g = __warung.game; g.jedaWarga = 0; g.bilang('maling', ['maling']); g.jawab('maling'); await maju(0.8); lihat(-1.6, 1.2, 4); }); await foto('9-maling'); s = await S(); cek('maling mengambil mi, diteriaki, mi kembali', mi === 7 && (await main(() => __warung.game.stok.rak.mi)) === 9 && (punya(s, 'penjual_16') || punya(s, 'penjual_17')) && punya(s, 'maling_02'), s.kata.join(' '));
  await main(async () => { const g = __warung.game; for (let i = 0; i < 60 && (g.maling || g.warga.length); i++) await maju(0.5); g.malingDatang = 0; await maju(1); for (let i = 0; i < 80 && g.maling; i++) await maju(0.5); }); s = await S(); cek('maling yang dibiarkan lolos membawa mi', s.hilang === 21500 + 5800 && (await main(() => __warung.game.stok.rak.mi)) === 7);
  // Tingkat dan sensor.
  const t = await main(() => { const g = __warung.game, S = g.suara, n = {}; for (const k of ['sopan', 'pedas', 'kasar']) { S.aturOmongan(k); n[k] = new Set(); for (let i = 0; i < 60; i++) for (const [t, j] of [['buru', 'tunggu'], ['judes', 'tunggu'], ['pemain', 'gas'], ['qris', 'kabur'], ['maling', 'ampun']]) { const id = g.dek.ambil(t, j, k, Math.random); if (id) n[k].add(S.teks(id)); } n[k] = [...n[k]].join(' '); } const id = 'bapak_buruburu_01', a = S.kalimat(id), hz = a.sampleRate; S.aturSensor(true); const b = S.kalimat(id), rms = (x, t0, t1) => { const d = x.getChannelData(0); let q = 0; for (let i = Math.floor(t0 * hz); i < t1 * hz; i++) q += d[i] ** 2; return Math.sqrt(q / ((t1 - t0) * hz)); }; const r = { n, teks: S.teks(id), beda: a !== b, tiit: rms(b, 0.1, 0.6), sama: Math.abs(rms(a, 1.2, 2.5) - rms(b, 1.2, 2.5)), durasi: a.duration }; S.aturSensor(false); return r; });
  const K = /anjir|buset|kampret|bangke|goblok|tolol|bacot|brengsek/i; cek('kata kasar hanya di tingkat Kasar', !K.test(t.n.sopan) && !K.test(t.n.pedas) && K.test(t.n.kasar)); cek('sensor: teks dan suara ditutup, sisanya utuh', t.teks.startsWith('Tiiit,') && t.beda && Math.abs(t.tiit - 0.141) < 0.01 && t.sama < 1e-6 && Math.abs(t.durasi - 3.11) < 0.12, JSON.stringify({ ...t, n: 0 }));
  // Karakter tanpa rekaman yang cocok bergumam; tidak ada file yang tercampur.
  const c = await main(() => { const r = [...__warung.game.suara.rekaman.keys()]; return { n: r.length, salah: r.filter((k) => /^(ibu|keramas|utang|mas_keramas|tukang_utang|buru_|maling_01)/.test(k)) }; }); cek('hanya rekaman yang benar yang terpakai', c.n === 95 && !c.salah.length, JSON.stringify(c));
} else if (mode === 'paketC') {
  const cek = (n, ok, info = '') => { console.log(ok ? 'LOLOS' : 'GAGAL', n, info); if (!ok) process.exitCode = 1; };
  await h.getByRole('button', { name: 'Play', exact: true }).click(); await h.waitForTimeout(300);
  // Arah dan jarak: satu mobil diam di tiap sisi, diukur per telinga.
  const ukur = (x, z) => h.evaluate(async ([x, z]) => {
    const g = __warung.game, l = g.suara.pendengar, c = l.context; __warung.manual(true); g.jalan.kendaraan.forEach((k) => k.berhenti());
    const p = g.pemain; p.x = 0; p.z = 0.9; p.yaw = Math.PI; p.pitch = 0; g.langkah(1 / 60); g.jalan.kendaraan.forEach((k) => k.berhenti());
    const k = g.jalan.kendaraan[0]; k.berangkat(0); k.grup.position.set(x, 0, z); if (c.state !== 'running') await c.resume(); if (!k.mesin.isPlaying) k.mesin.play(); k.mesin.setVolume(0.36); for (let i = 0; i < 12; i++) { p.kamera.updateMatrixWorld(true); g.adegan.updateMatrixWorld(true); await new Promise((r) => setTimeout(r, 30)); }
    const s = c.createChannelSplitter(2), an = [0, 1].map((i) => { const a = c.createAnalyser(); a.fftSize = 8192; s.connect(a, i); return a; }); l.gain.connect(s); await new Promise((r) => setTimeout(r, 900));
    const r = [0, 0]; for (let n = 0; n < 8; n++) { an.forEach((a, i) => { const b = new Float32Array(8192); a.getFloatTimeDomainData(b); r[i] += Math.sqrt(b.reduce((q, v) => q + v * v, 0) / 8192) / 8; }); await new Promise((r) => setTimeout(r, 120)); }
    l.gain.disconnect(s); k.berhenti(); return r; }, [x, z]);
  const kiri = await ukur(8, 9.65), kanan = await ukur(-8, 9.65), dekat = await ukur(0.1, 9.65), jauh = await ukur(0.1, 30), t = (a) => a.map((v) => v.toFixed(4)).join('/');
  cek('mesin di kiri lebih keras di telinga kiri', kiri[0] > kiri[1] * 1.3, t(kiri)); cek('mesin di kanan lebih keras di telinga kanan', kanan[1] > kanan[0] * 1.3, t(kanan)); cek('makin jauh makin pelan', dekat[0] > jauh[0] * 2, `${t(dekat)} lalu ${t(jauh)}`);
  // Suara pembeli melawan jalan yang penuh.
  const lawan = await h.evaluate(async () => {
    const g = __warung.game, l = g.suara.pendengar, c = l.context, a = c.createAnalyser(); a.fftSize = 8192; l.gain.connect(a); const b = new Float32Array(8192), rms = async (n) => { let m = 0; for (let i = 0; i < n; i++) { a.getFloatTimeDomainData(b); m += b.reduce((q, v) => q + v * v, 0) / 8192; await new Promise((r) => setTimeout(r, 100)); } return Math.sqrt(m / n); };
    __warung.manual(true); g.jalan.kendaraan.forEach((k) => k.berhenti()); const pakai = g.jalan.kendaraan.slice(0, 7); pakai.forEach((k, i) => { k.berangkat(i % 2); k.grup.position.x = (i - 3) * 5; }); g.adegan.updateMatrixWorld(true);
    const bicara = async (d) => { for (let i = 0; i < 60; i++) g.jalan.perbarui(0.0001, g.pemain.kamera, d, [], g.pemain.kamera.position), g.jalan.redam = d ? g.jalan.redam + (0.22 - g.jalan.redam) * 0.1 : 1; pakai.forEach((k) => k.mesin.setVolume(k.mesin.getVolume())); await new Promise((r) => setTimeout(r, 400)); };
    await bicara(false); const penuh = await rms(12); await bicara(true); const redam = await rms(12); g.jalan.senyap(); g.jalan.kendaraan.forEach((k) => k.berhenti());
    __warung.manual(false); for (let i = 0; i < 100 && !g.antrean.some((p) => p.sedangBicara); i++) { g.jalan.senyap(); await new Promise((r) => setTimeout(r, 200)); } g.jalan.kendaraan.forEach((k) => k.berhenti()); g.jalan.tunda = [99, 99]; const suara = await rms(12); return { penuh, redam, suara }; });
  cek('pembeli minimal 2x lebih keras dari jalan yang penuh', lawan.suara > lawan.redam * 2, JSON.stringify(lawan));
  // 15 menit simulasi: kendaraan tidak bertabrakan, pembeli yang diantar selalu sampai, motor selalu dijemput.
  const r = await h.evaluate(async () => {
    const W = __warung, g = W.game, J = g.jalan; W.manual(true); J.tunda = [0, 0]; const antar = {}, asli = J.antar.bind(J), P = { mobil: 4, angkot: 3.8, pikap: 4.1, truk: 5.6, motor: 1.9, matic: 1.9, bentor: 2.8 }; let minta = 0, turun = 0, cadangan = 0, tabrak = 0, lamaParkir = 0, gerobak = 9, tembus = 0; const muncul = new Set();
    J.antar = (t, f) => { const h = asli(t, (p) => { turun++; f(p); }); if (h) { minta++; const j = J.pesanan.k.jenis; antar[j] = (antar[j] ?? 0) + 1; } return h; };
    for (let i = 0; i < 27000; i++) {
      g.waktu = 60; g.langkah(1 / 30); if (g.fase !== 'main') { g.reputasi = 60; g.fase = 'main'; } g.reputasi = 60;
      if (i % 240 === 0 && g.depan?.sudahPesan) g.lepas(g.depan, 'puas'); if (i % 600 === 0) { g.datangLagi = 0; await new Promise((r) => setTimeout(r)); }
      cadangan += g.diJalan.filter((d) => d.t > 25).length; const a = J.kendaraan.filter((k) => k.aktif); a.forEach((k) => muncul.add(k.jenis));
      for (const k of a) for (const o of a) if (k !== o && k.lajur === o.lajur && !k.mampir?.parkir && !o.mampir?.parkir && k.grup.position.x > o.grup.position.x && k.grup.position.x - o.grup.position.x < (P[k.jenis] + P[o.jenis]) / 2) tabrak++;
      for (const o of J.orang) if (o.cara === 'lewat' && o.posisi.z < 8) for (const p of [...g.antrean, ...g.pulang]) if (Math.hypot(o.posisi.x - p.posisi.x, o.posisi.z - p.posisi.z) < 0.3) tembus++;
      const m = a.find((k) => k.mampir?.parkir); if (m) { const b = J.bakso.posisi; gerobak = Math.min(gerobak, Math.hypot(m.grup.position.x - b.x - 1.2, m.grup.position.z - b.z)); }
      lamaParkir = m && m.parkir ? lamaParkir + 1 / 30 : 0; if (lamaParkir > 150) throw Error('motor tidak dijemput');
    }
    return { minta, turun, antar, cadangan, tabrak, tembusFrame: tembus, gerobak: +gerobak.toFixed(2), jenis: [...muncul], antrean: g.antrean.length };
  });
  cek('pembeli datang naik kendaraan', r.turun >= 10 && r.minta - r.turun <= 1, JSON.stringify(r)); cek('ketujuh jenis kendaraan lewat', r.jenis.length === 7); cek('tidak ada kendaraan bertumpuk', r.tabrak === 0); cek('motor tidak menembus gerobak bakso', r.gerobak > 0.9);
} else if (mode === 'ramai') {
  // FPS terberat: antrean penuh, dua warga berlari, menghadap teras.
  await h.evaluate(() => { const W = __warung, g = W.game; g.kunciMouse = () => {}; document.querySelector('#menu .play').click(); document.querySelector('#menu').remove(); W.manual(true); for (let i = 0; i < 9000 && g.antrean.length < 4; i++) { g.antrean.forEach((p) => (p.kesabaran = 1)); g.waktu = Math.min(g.waktu, 78); g.langkah(1 / 30); } g.jawab('maling'); W.manual(false); g.pemain.x = -0.4; g.pemain.z = 0.2; });
  await h.waitForTimeout(2200);
  const r = await h.evaluate(() => new Promise((ok) => { const t = []; const f = (n) => { __warung.game.antrean.forEach((p) => (p.kesabaran = 1)); t.push(n); if (t.length < 301) return requestAnimationFrame(f); const d = t.slice(1).map((x, i) => x - t[i]).sort((a, c) => a - c), i = __warung.perender.info; ok({ fps: +(300000 / (t[300] - t[0])).toFixed(1), p95: +d[285].toFixed(1), orang: __warung.game.antrean.length + __warung.game.warga.length, rasio: __warung.perender.getPixelRatio(), draw: i.render.calls, segitiga: i.render.triangles }); }; requestAnimationFrame(f); }));
  console.log(r.fps > 55 ? 'LOLOS' : 'GAGAL', 'FPS saat ramai', JSON.stringify(r)); await foto('1');
} else {
  const hasil = await h.evaluate(async (diam) => {
    const W = __warung, g = W.game, DT = 1 / 60, catatan = [], hitung = { tawar: 0, tenang: 0, isiUlang: 0, lipat: 0, jualKardus: 0, macet: 0 };
    W.manual(true); g.kunciMouse = () => {}; document.querySelector('#menu .play').click(); document.querySelector('#menu').remove();
    const jenis = Object.keys(g.stok.rak), total0 = Object.fromEntries(jenis.map((i) => [i, g.stok.tersedia(i)])), jual = Object.fromEntries(jenis.map((i) => [i, 0]));
    const serahAsli = g.serahkan.bind(g); g.serahkan = (p) => { p.pesanan.forEach((i) => jual[i]++); serahAsli(p); }; let dicuri = 0; hitung.tipe = {}; const lepasAsli = g.lepas.bind(g); g.lepas = (p, j, k) => { hitung.tipe[`${p.tipe}:${j}`] = (hitung.tipe[`${p.tipe}:${j}`] ?? 0) + 1; lepasAsli(p, j, k); }; const malingAsli = g.perbaruiMaling.bind(g); g.perbaruiMaling = (dt) => { const a = g.stok.rak.mi; malingAsli(dt); dicuri += a - g.stok.rak.mi; }; const tangkapAsli = g.tangkap.bind(g); g.tangkap = (m) => { dicuri -= m.bawaan; tangkapAsli(m); };
    let n = 0; const main = () => g.fase === 'main';
    const langkah = async (dtk) => { for (let i = 0; i < dtk * 60 && main(); i++) { g.langkah(DT); if (++n % 600 === 0) await new Promise((r) => setTimeout(r)); } };
    const tombol = (key) => dispatchEvent(new KeyboardEvent('keydown', { key }));
    if (diam) { while (main()) await langkah(1); }
    const daerah = () => (g.pemain.z < -2.05 ? 'g' : g.pemain.z > 2 ? 't' : 'w');
    const jalanKe = async (x, z) => { for (let i = 0; i < 900 && main(); i++) { const p = g.pemain, dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < 0.12) { p.masukan.maju = 0; return; } p.yaw = Math.atan2(-dx, -dz); p.masukan = { maju: 1, kanan: 0, lari: false }; await langkah(DT); } g.pemain.masukan.maju = 0; if (main()) { hitung.macet++; catatan.push(`macet menuju ${x},${z} di ${g.pemain.x.toFixed(2)},${g.pemain.z.toFixed(2)}`); } };
    const pintu = { g: [[0, -1.3], [0, -2.7]], t: [[1.9, 1.1], [1.9, 3.1]] };
    const ke = async (d, x, z) => { const k = daerah(); if (k !== d) { if (k !== 'w') for (const q of [...pintu[k]].reverse()) await jalanKe(...q); if (d !== 'w') for (const q of pintu[d]) await jalanKe(...q); } await jalanKe(x, z); };
    const bidik = async (v, harap) => { const p = g.pemain, dx = v.x - p.x, dz = v.z - p.z; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(v.y - 1.6, Math.hypot(dx, dz)); await langkah(0.5); if (main() && g.sasaran?.jenis !== harap && !(harap === 'meja' && ['pembeli', 'lepas'].includes(g.sasaran?.jenis))) catatan.push(`bidikan ${harap} mengenai ${JSON.stringify(g.sasaran)}`); };
    const berdiri = { rokok: ['w', -1.8, 0.9], sampo: ['w', -1.8, 0.9], mi: ['w', -1.6, -0.8], minuman: ['t', 3.2, 3.7], beras: ['g', 0, -3.9], minyak: ['w', 1.3, -0.8], botolsampo: ['w', 2, -0.8], telur: ['w', 1.6, -0.8], kopi: ['w', 1.4, -0.9], deterjen: ['w', 1.4, -0.15], gas: ['t', 2.5, 4.7], galon: ['t', 2.5, 5.4] }, BESAR = ['beras', 'gas', 'galon'];
    const kasir = async () => { await ke('w', 0.1, 0.9); await bidik({ x: 0.45, y: 0.94, z: 1.8 }, 'meja'); g.aksi(); };
    const R = { sampo: 3, kopi: 3, deterjen: 3 }, perIsi = (i) => R[i] ?? 1, satuan = (q) => (q.jenis === 'dus' ? q.isi * perIsi(q.id) : q.jenis === 'renceng' ? 3 : q.jenis === 'kardus' ? 0 : 1);
    const lipat = async () => { // dus kosong: taruh, lipat, lalu tinggalkan di lantai
      g.kembalikan(); const l = g.dunia.lepas.at(-1); if (l?.isi.jenis !== 'dus') return; await bidik(l.model.position, 'lepas'); g.tekanE(); await langkah(1); g.lepasE();
      if (g.tangan.kardus) { hitung.lipat++; g.kembalikan(); } else if (main()) catatan.push('dus gagal dilipat ' + JSON.stringify([g.waktu, g.sasaran?.jenis, l.isi, g.tangan.isi, g.ui.terbuka]));
    };
    const isiUlang = async (id) => {
      const v = g.dunia.pusatDus[id], zd = Math.max(v.z, -3.95); await ke('g', 0, zd); await bidik({ x: v.x, y: 0.3, z: v.z }, 'dus');
      if (!g.stok.dus[id].at(-1).buka) { g.tekanE(); await langkah(1.3); g.lepasE(); if (main() && !g.stok.dus[id].at(-1)?.buka) catatan.push('dus gagal dibuka ' + id); }
      g.aksi(); await ke(...berdiri[id]); await bidik(g.dunia.pusat[id], 'rak'); g.klik('kiri'); await langkah(0.4 + 0.17 * 12); g.lepasKlik(); hitung.isiUlang++;
      if (g.tangan.dus?.isi === 0) await lipat(); else if (g.tangan.dus) { g.kembalikan(); if (main() && g.tangan.dus) catatan.push('dus gagal dikembalikan ' + JSON.stringify([g.tangan.isi, g.ui.terbuka, g.waktu])); }
    };
    const jualKardus = async () => {
      for (const l of g.dunia.lepas.filter((l) => l.isi.jenis === 'kardus')) { const q = l.model.position, k = q.z < -2.05 ? 'g' : q.z > 2.1 ? 't' : 'w'; await ke(k, Math.max(-1.6, Math.min(1.6, q.x)), k === 'w' ? Math.max(-0.7, Math.min(0.7, q.z + 0.6)) : q.z); await bidik(q, 'lepas'); g.aksi(true); }
      if (!g.tangan.kardus) { if (!g.tangan.kosong) g.kembalikan(); return; }
      await ke('t', -1.4, 3.9); if (!g.rongsok?.menunggu) { g.kembalikan(); return; } await bidik({ x: -2.9, y: 1.1, z: 5.2 }, 'rongsok'); g.aksi(); hitung.jualKardus++;
    };
    const kurang = (minta, ada) => { const s = [...ada]; return minta.filter((i) => { const k = s.indexOf(i); if (k < 0) return true; s.splice(k, 1); return false; }); };
    const panel = async () => {
      for (let i = 0; i < 8 && g.ui.terbuka && main(); i++) {
        const p = g.antrean[0]; await langkah(2.5); if (!g.ui.terbuka) return;
        if (document.querySelector('.uang')) { let k = p.uang - p.harga; const pc = [500, 1000, 2000, 5000, 10000, 20000, 50000]; for (let j = 6; j >= 0; j--) while (k >= pc[j]) { tombol(String(j + 1)); k -= pc[j]; } tombol('Enter'); }
        else if (p.tawar || (p.tipe === 'judes' && document.querySelector('.kartu h2').textContent.startsWith('Bayar QRIS'))) { hitung.tawar++; tombol('2'); } else { hitung.tenang++; tombol('1'); }
      }
    };
    while (main()) {
      if (g.maling?.bisaDitangkap && g.jedaWarga <= 0 && Number(new URLSearchParams(location.search).get('benih')) % 2) { hitung.tangkap = 1; g.jawab('maling'); }
      const p = g.depan;
      if (!p?.sudahPesan) { const id = jenis.find((i) => g.stok.rak[i] <= 5 && g.stok.dus[i].length); if (g.rongsok?.menunggu && g.tangan.kosong && g.dunia.lepas.some((l) => l.isi.jenis === 'kardus')) await jualKardus(); else if (id && !g.antrean.length && g.tangan.kosong) await isiUlang(id); else await langkah(0.3); continue; }
      const punya = [...g.meja, ...g.tangan.isi.map((x) => x.id)], perlu = kurang(p.pesanan, punya);
      if (!perlu.length) { if (!g.tangan.kosong) await kasir(); if (g.depan === p && !g.ui.terbuka) { await kasir(); await panel(); } continue; }
      if (p.tipe === 'buru' && !p.ditenangkan && g.tangan.kosong) { await kasir(); await panel(); }
      const id = perlu.sort((a, c) => BESAR.includes(a) - BESAR.includes(c))[0];
      if (!g.tangan.bisaAmbil(BESAR.includes(id))) { await kasir(); continue; }
      if (g.stok.rak[id] === 0) { if (!g.tangan.kosong) await kasir(); if (g.stok.dus[id].length) await isiUlang(id); else await langkah(1); }
      else { await ke(...berdiri[id]); const s = g.stok.rak[id]; await bidik(g.dunia.pusat[id], 'rak'); g.aksi(); if (main() && g.stok.rak[id] !== s - 1) { catatan.push(`gagal ambil ${id}, tangan ${JSON.stringify(g.tangan.isi)}`); if (!g.tangan.kosong) await kasir(); } }
      await langkah(0.2);
    }
    for (const i of jenis) { const sisa = g.stok.tersedia(i) + [...g.tangan.isi, ...g.dunia.lepas.map((l) => l.isi)].reduce((a, q) => a + (q.id === i ? satuan(q) : 0), 0); if (sisa + jual[i] + (i === 'mi' ? dicuri : 0) !== total0[i]) catatan.push(`stok ${i} bocor: ${sisa}+${jual[i]} != ${total0[i]}`); }
    if (g.kas !== 100000 + g.stat.omzet + g.stat.kardus - 8000) catatan.push('kas tidak cocok');
    return { waktu: Math.round(g.waktu), judul: document.querySelector('.kartu h1').textContent, ...g.stat, kas: g.kas, untung: g.stat.omzet + g.stat.kardus - g.stat.modal - 8000, reputasi: g.reputasi, terjual: jual, hitung, catatan: [...new Set(catatan)].slice(0, 12) };
  }, mode === 'diam');
  console.log(mode, benih, JSON.stringify(hasil));
  await h.evaluate(() => __warung.manual(false));
  await h.waitForTimeout(200); await foto(`laporan-${benih}`);
  { const t = Date.now(); await h.getByRole('button', { name: 'Main lagi' }).click({ timeout: 80000 }); console.log('klik Main lagi', Date.now() - t, 'ms'); } // dua bot sekaligus bisa membuat laptop lambat
  console.log('main lagi', await h.evaluate(() => { const g = __warung.game; return [g.fase, g.waktu, g.kas, g.antrean.length]; }));
}
console.log('galat', galat);
await b.close();
