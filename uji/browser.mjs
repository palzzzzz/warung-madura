// Uji di Chrome. Jalankan `npm run dev` dulu, lalu: node uji/browser.mjs [paketA|malam <benih>|diam]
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
  await h.getByRole('button', { name: 'Tes suara' }).click();
  await h.waitForTimeout(600);
  const keras = () => h.evaluate(async () => { const l = __warung.game.suara.pendengar, a = l.context.createAnalyser(); a.fftSize = 2048; l.filter.connect(a); const x = new Float32Array(2048); let m = 0; for (let i = 0; i < 15; i++) { await new Promise((r) => setTimeout(r, 40)); a.getFloatTimeDomainData(x); for (const v of x) m = Math.max(m, Math.abs(v)); } return m; });
  let k = await keras(); cek('tes suara berbunyi', k > 0.1, k.toFixed(2));
  await h.getByRole('button', { name: 'Mulai', exact: true }).click(); await h.waitForTimeout(400);
  const baca = () => h.evaluate(() => { const g = __warung.game; return { fase: g.fase, tangan: g.tangan.isi.map((x) => x.jenis + ':' + x.id), meja: g.meja, lepas: g.dunia.lepas.length, rak: { ...g.stok.rak }, calon: g.calon && { j: g.calon.jenis, m: g.calon.muat }, kunci: !!document.pointerLockElement, rep: g.reputasi }; });
  const arah = async (x, y, z, px, pz) => { await h.evaluate(([x, y, z, px, pz]) => { const p = __warung.game.pemain; p.x = px; p.z = pz; const dx = x - px, dz = z - pz; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(y - 1.6, Math.hypot(dx, dz)); }, [x, y, z, px, pz]); await h.waitForTimeout(120); };
  const klik = async (button) => { await h.mouse.down({ button }); await h.mouse.up({ button }); await h.waitForTimeout(60); };
  const mi = [-1.6, 1.3, -1.7, -1.6, -0.4];
  await arah(...mi); await klik('left'); await klik('left');
  let s = await baca(); cek('klik kiri mengambil', s.tangan.length === 2 && s.rak.mi === 2, JSON.stringify(s.tangan));
  await arah(-0.2, 0.95, 1.75, -0.2, 0.8); await foto('1-bayangan-hijau'); await klik('right');
  s = await baca(); cek('klik kanan menaruh di meja', s.tangan.length === 1 && s.meja.length === 1);
  await arah(-0.2, 0.95, 1.75, -0.2, 0.8); s = await baca(); cek('bayangan merah di atas barang lain', s.calon?.m === false, JSON.stringify(s.calon)); await foto('2-bayangan-merah');
  await klik('right'); s = await baca(); cek('merah: barang tetap di tangan', s.tangan.length === 1);
  await arah(0.6, 0, -0.2, 0.6, 0.9); await klik('right'); await foto('3-di-lantai'); s = await baca(); cek('klik kanan menaruh di lantai', s.tangan.length === 0 && s.lepas === 2);
  await klik('left'); s = await baca(); cek('ambil lagi dari lantai', s.tangan.length === 1 && s.lepas === 1);
  await arah(...mi); await klik('right'); s = await baca(); cek('klik kanan ke rak asal', s.tangan.length === 0 && s.rak.mi === 3);
  await klik('left'); await arah(-1.6, 0.44, -1.7, -1.6, -0.4); await klik('right'); s = await baca(); cek('taruh di papan rak bawah', s.tangan.length === 0 && s.lepas === 2, JSON.stringify(s.calon)); await klik('left');
  await arah(0, 1.6, 5, 1.9, 3.5); await h.keyboard.press('KeyQ'); s = await baca(); cek('Q dari teras kembali ke rak', s.tangan.length === 0 && s.rak.mi === 3);
  await h.evaluate(() => { const g = __warung.game; g.tangan.isi = [{ jenis: 'barang', id: 'mi' }]; g.stok.rak.mi = 10; }); await h.keyboard.press('KeyQ'); s = await baca(); cek('Q saat rak penuh: jatuh ke lantai, tidak hilang', s.tangan.length === 0 && s.lepas === 2);
  // dus: taruh di lantai dan ambil lagi
  await arah(1.2, 0.4, -3.8, 0.2, -3.6); await klik('left'); await arah(0, 0, -2.9, 0, -4); await klik('right'); await h.waitForTimeout(80); s = await baca(); cek('dus ditaruh di lantai', s.tangan.length === 0 && s.lepas === 3); await foto('4-dus-gudang'); await klik('left'); await h.keyboard.press('KeyQ');
  // pembeli
  await h.waitForFunction(() => __warung.game.depan?.sudahPesan, null, { timeout: 25000 });
  await arah(0.1, 1.35, 2.65, 0.1, 0.8); await h.waitForTimeout(500); k = await keras(); cek('suara pembeli berbunyi', k > 0.1, k.toFixed(2)); cek('memakai rekaman, bukan gumaman', await h.evaluate(() => __warung.game.suara.rekaman.size === 68 || __warung.game.suara.rekaman.size), await h.evaluate(() => __warung.game.suara.rekaman.size + ' rekaman, ' + __warung.game.suara.cache.size + ' gumaman')); await foto('5-pembeli-bicara');
  await h.keyboard.press('KeyV'); await h.waitForTimeout(200); await foto('6-izin-suara'); s = await baca(); cek('minta izin dulu, waktu berhenti', s.fase === 'jeda');
  await h.getByRole('button', { name: 'Izinkan mikrofon' }).click(); await h.waitForTimeout(400); s = await baca(); cek('kembali main setelah izin', s.fase === 'main' && s.kunci);
  const bicara = async (u) => { await h.evaluate((u) => (window.__ucap = u), u); await h.keyboard.down('KeyV'); await h.waitForTimeout(150); await h.keyboard.up('KeyV'); await h.waitForTimeout(250); };
  await h.evaluate(() => (__warung.game.depan.kesabaran = 0.5));
  const sabar = () => h.evaluate(() => __warung.game.depan.kesabaran);
  await bicara('sabar ya'); const s1 = await sabar(); await foto('7-balas-sabar'); await bicara('sabar'); const s2 = await sabar(); cek('"sabar" menambah kesabaran sekali saja', s1 > 0.7 && s2 < s1, `${s1.toFixed(2)} lalu ${s2.toFixed(2)}`);
  const p1 = await h.evaluate(() => [...__warung.game.depan.pesanan]); await bicara('maaf habis'); const p2 = await h.evaluate(() => [...__warung.game.depan.pesanan]); cek('"habis" mengganti barang', p1.join() !== p2.join(), `${p1} -> ${p2}`);
  await bicara('maling'); await h.waitForTimeout(2600); await arah(0, 1.3, 4, 0.1, 0.8); await foto('8-warga'); cek('"maling" memanggil warga', await h.evaluate(() => __warung.game.warga.length === 2));
  await h.evaluate(() => { window.__galatSuara = 'not-allowed'; if (__warung.game.depan) __warung.game.depan.kesabaran = 1; }); await bicara(''); await h.waitForTimeout(150); await foto('9-tombol-1-4'); cek('mikrofon ditolak: muncul 4 pilihan', (await h.locator('.pilihan button').count()) === 4);
  await h.keyboard.press('1'); await h.waitForTimeout(300); s = await baca(); cek('pilihan tombol menutup panel', s.fase === 'main' && s.kunci);
  const fps = await h.evaluate(() => new Promise((ok) => { const t = []; const f = (n) => { t.push(n); t.length < 241 ? requestAnimationFrame(f) : ok(240000 / (t.at(-1) - t[0])); }; requestAnimationFrame(f); })); cek('FPS', fps > 55, fps.toFixed(1));
} else if (mode === 'ramai') {
  // FPS terberat: antrean penuh, dua warga berlari, menghadap teras.
  await h.evaluate(() => { const W = __warung, g = W.game; g.kunciMouse = () => {}; g.mulai(); W.manual(true); for (let i = 0; i < 9000 && g.antrean.length < 4; i++) { g.antrean.forEach((p) => (p.kesabaran = 1)); g.waktu = Math.min(g.waktu, 100); g.langkah(1 / 30); } g.jawab('maling'); W.manual(false); g.pemain.x = -0.4; g.pemain.z = 0.2; });
  await h.waitForTimeout(1500);
  const r = await h.evaluate(() => new Promise((ok) => { const t = []; const f = (n) => { __warung.game.antrean.forEach((p) => (p.kesabaran = 1)); t.push(n); if (t.length < 301) return requestAnimationFrame(f); const d = t.slice(1).map((x, i) => x - t[i]).sort((a, c) => a - c), i = __warung.perender.info; ok({ fps: +(300000 / (t[300] - t[0])).toFixed(1), p95: +d[285].toFixed(1), orang: __warung.game.antrean.length + __warung.game.warga.length, draw: i.render.calls, segitiga: i.render.triangles }); }; requestAnimationFrame(f); }));
  console.log(r.fps > 55 ? 'LOLOS' : 'GAGAL', 'FPS saat ramai', JSON.stringify(r)); await foto('1');
} else {
  const hasil = await h.evaluate(async (diam) => {
    const W = __warung, g = W.game, DT = 1 / 60, catatan = [], hitung = { tawar: 0, tenang: 0, isiUlang: 0, macet: 0 };
    W.manual(true); g.kunciMouse = () => {}; g.mulai();
    const jenis = Object.keys(g.stok.rak), total0 = Object.fromEntries(jenis.map((i) => [i, g.stok.tersedia(i)])), jual = Object.fromEntries(jenis.map((i) => [i, 0]));
    const bayarAsli = g.bayar.bind(g); g.bayar = (p, t, d) => { p.pesanan.forEach((i) => jual[i]++); bayarAsli(p, t, d); };
    let n = 0; const main = () => g.fase === 'main';
    const langkah = async (dtk) => { for (let i = 0; i < dtk * 60 && main(); i++) { g.langkah(DT); if (++n % 600 === 0) await new Promise((r) => setTimeout(r)); } };
    const tombol = (key) => dispatchEvent(new KeyboardEvent('keydown', { key }));
    if (diam) { while (main()) await langkah(1); }
    const daerah = () => (g.pemain.z < -2.05 ? 'g' : g.pemain.z > 2 ? 't' : 'w');
    const jalanKe = async (x, z) => { for (let i = 0; i < 900 && main(); i++) { const p = g.pemain, dx = x - p.x, dz = z - p.z; if (Math.hypot(dx, dz) < 0.12) { p.masukan.maju = 0; return; } p.yaw = Math.atan2(-dx, -dz); p.masukan = { maju: 1, kanan: 0, lari: false }; await langkah(DT); } g.pemain.masukan.maju = 0; if (main()) { hitung.macet++; catatan.push(`macet menuju ${x},${z} di ${g.pemain.x.toFixed(2)},${g.pemain.z.toFixed(2)}`); } };
    const pintu = { g: [[0, -1.3], [0, -2.7]], t: [[1.9, 1.1], [1.9, 3.1]] };
    const ke = async (d, x, z) => { const k = daerah(); if (k !== d) { if (k !== 'w') for (const q of [...pintu[k]].reverse()) await jalanKe(...q); if (d !== 'w') for (const q of pintu[d]) await jalanKe(...q); } await jalanKe(x, z); };
    const bidik = async (v, harap) => { const p = g.pemain, dx = v.x - p.x, dz = v.z - p.z; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(v.y - 1.6, Math.hypot(dx, dz)); await langkah(0.5); if (main() && g.sasaran?.jenis !== harap && !(harap === 'meja' && ['pembeli', 'lepas'].includes(g.sasaran?.jenis))) catatan.push(`bidikan ${harap} mengenai ${JSON.stringify(g.sasaran)}`); };
    const berdiri = { rokok: ['w', -1.8, 0.9], sampo: ['w', -1.8, 0.9], mi: ['w', -1.6, -0.8], minuman: ['t', 3.2, 3.7], beras: ['g', 0, -3.9], minyak: ['w', 1.3, -0.8], botolsampo: ['w', 2, -0.8], telur: ['w', 1.6, -0.8], kopi: ['w', 1.4, -0.6], gas: ['t', 2.5, 4.7], galon: ['t', 2.5, 5.4] }, BESAR = ['beras', 'gas', 'galon'];
    const kasir = async () => { await ke('w', 0.1, 0.9); await bidik({ x: 0.45, y: 0.94, z: 1.8 }, 'meja'); g.aksi(); };
    const isiUlang = async (id) => { const v = g.dunia.pusatDus[id]; const zd = Math.max(v.z, -3.95); await ke('g', 0, zd); await bidik(v, 'dus'); g.aksi(); await ke(...berdiri[id]); await bidik(g.dunia.pusat[id], 'rak'); g.aksi(); hitung.isiUlang++; if (g.tangan.dus) { await ke('g', 0, zd); g.kembalikan(); if (g.tangan.dus) catatan.push('dus gagal dikembalikan'); } };
    const panel = async () => {
      for (let i = 0; i < 8 && g.ui.terbuka && main(); i++) {
        const p = g.antrean[0]; await langkah(2.5); if (!g.ui.terbuka) return;
        if (document.querySelector('.uang')) { let k = p.uang - p.harga; const pc = [500, 1000, 2000, 5000, 10000, 20000, 50000]; for (let j = 6; j >= 0; j--) while (k >= pc[j]) { tombol(String(j + 1)); k -= pc[j]; } tombol('Enter'); }
        else if (p.tawar) { hitung.tawar++; tombol('2'); } else { hitung.tenang++; tombol('1'); }
      }
    };
    while (main()) {
      const p = g.depan;
      if (!p?.sudahPesan) { const id = jenis.find((i) => g.stok.rak[i] <= 1 && g.stok.dus[i].length); if (id && !g.antrean.length && g.tangan.kosong) await isiUlang(id); else await langkah(0.3); continue; }
      const punya = [...g.meja, ...g.tangan.isi.map((x) => x.id)], perlu = p.pesanan.filter((i) => !punya.includes(i));
      if (!perlu.length) { if (!g.tangan.kosong) await kasir(); if (g.depan === p && !g.ui.terbuka) { await kasir(); await panel(); } continue; }
      if (p.tipe === 'buru' && !p.ditenangkan && g.tangan.kosong) { await kasir(); await panel(); }
      const id = perlu.sort((a, c) => BESAR.includes(a) - BESAR.includes(c))[0];
      if (BESAR.includes(id) && !g.tangan.kosong) { await kasir(); continue; }
      if (g.stok.rak[id] === 0) { if (!g.tangan.kosong) await kasir(); if (g.stok.dus[id].length) await isiUlang(id); else await langkah(1); }
      else { await ke(...berdiri[id]); const s = g.stok.rak[id]; await bidik(g.dunia.pusat[id], 'rak'); g.aksi(); if (main() && g.stok.rak[id] !== s - 1) { catatan.push(`gagal ambil ${id}, tangan ${JSON.stringify(g.tangan.isi)}`); if (!g.tangan.kosong) await kasir(); } }
      await langkah(0.2);
    }
    for (const i of jenis) { const sisa = g.stok.tersedia(i) + [...g.tangan.isi, ...g.dunia.lepas.map((l) => l.isi)].reduce((a, q) => a + (q.id !== i ? 0 : q.jenis === 'dus' ? q.isi : 1), 0); if (sisa + jual[i] !== total0[i]) catatan.push(`stok ${i} bocor: ${sisa}+${jual[i]} != ${total0[i]}`); }
    if (g.kas !== 100000 + g.stat.omzet - 8000) catatan.push('kas tidak cocok');
    return { waktu: Math.round(g.waktu), judul: document.querySelector('.kartu h1').textContent, ...g.stat, kas: g.kas, untung: g.stat.omzet - g.stat.modal - 8000, reputasi: g.reputasi, terjual: jual, hitung, catatan: [...new Set(catatan)].slice(0, 12) };
  }, mode === 'diam');
  console.log(mode, benih, JSON.stringify(hasil));
  await h.evaluate(() => __warung.manual(false));
  await h.waitForTimeout(200); await foto(`laporan-${benih}`);
  await h.getByRole('button', { name: 'Main lagi' }).click();
  console.log('main lagi', await h.evaluate(() => { const g = __warung.game; return [g.fase, g.waktu, g.kas, g.antrean.length]; }));
}
console.log('galat', galat);
await b.close();
