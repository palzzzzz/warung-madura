// Mengambil adegan dari game -> render/adegan.glb + adegan.json. Pakai: bash uji/server.sh node alat/ekspor_adegan.mjs
// Tambahkan `realistis` untuk adegan tanpa orang kartun + daftar pose -> render/realistis.glb + realistis.json
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
const REAL = process.argv[2] === 'realistis', NAMA = REAL ? 'realistis' : 'adegan';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const h = await b.newPage({ viewport: { width: 640, height: 360 } });
h.on('pageerror', (e) => console.log('GALAT', e.message));
await h.goto(`${process.env.ALAMAT}/?benih=5`); await h.waitForFunction(() => window.__warung);
const r = await h.evaluate(async (real) => {
  const W = __warung, g = W.game; W.manual(true); g.kunciMouse = () => {}; g.mulai();
  for (let i = 0; i < 9000 && g.antrean.length < 3; i++) { g.antrean.forEach((p) => (p.kesabaran = 1)); g.waktu = Math.min(g.waktu, 78); g.langkah(1 / 30); }
  // Lalu lintas ditata supaya bangunan dan pembeli tetap terlihat.
  const J = g.jalan; J.kendaraan.forEach((k) => k.berhenti()); J.pesanan = null; J.tunda = [99, 99];
  for (const [j, l, x] of [['bentor', 0, 4.6], ['matic', 0, -5.5], ['angkot', 1, 9], ['truk', 1, -12], ['motor', 1, -1.5]]) { const k = J.kendaraan.find((k) => k.jenis === j); k.berangkat(l); k.grup.position.x = x; }
  J.orang.forEach((o) => { o.k.grup.visible = true; o.k.perbarui(0.01, 0, 0); }); J.kendaraan.forEach((k) => k.aktif && [k.pengendara, k.penumpang].forEach((p) => p?.perbarui(0.01, 0, 0)));
  return (await import('/alat/ekspor_adegan.ts')).eksporAdegan(g, real);
}, REAL);
writeFileSync(`render/${NAMA}.glb`, Buffer.from(r.glb, 'base64'));
const kamera = { kasir: { dari: [0, 1.62, 0.75], ke: [0, 1.3, 6], fov: 68 }, jalan: { dari: [-1.9, 1.65, 9.6], ke: [0.35, 1.5, 2], fov: 60 }, seberang: { dari: [2.2, 1.6, 6.3], ke: [-4.5, 1.8, 15], fov: 66 } };
writeFileSync(`render/${NAMA}.json`, JSON.stringify({ lampu: r.lampu, kamera, orang: r.orang }, null, 1));
console.log(NAMA + '.glb', (r.glb.length * 0.75 / 1e6).toFixed(1), 'MB, lampu', r.lampu.length); await b.close();
