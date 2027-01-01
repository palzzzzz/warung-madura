// Foto mode Ultra. Pakai: bash uji/server.sh node uji/ultra.mjs [awalan...]
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const h = await b.newPage({ viewport: { width: 1366, height: 768 } });
const lihatGalat = new Set();
h.on('pageerror', (e) => { console.log('GALAT', e.message); process.exit(1); }); h.on('console', (m) => { const t = m.text().slice(0, 900); if (['error', 'warning'].includes(m.type()) && !lihatGalat.has(t)) { lihatGalat.add(t); console.log(m.type(), t); } });
await h.addInitScript(() => { window.requestAnimationFrame = ((asli) => (f) => (window.__beku ? 0 : asli(f)))(window.requestAnimationFrame); });
await h.goto(`${process.env.ALAMAT}/?benih=5&mutu=ultra`, { timeout: 60000 }); await h.waitForFunction(() => window.__warung, null, { timeout: 90000 });
h.on('crash', () => { console.log('HALAMAN MATI (biasanya memori habis)'); process.exit(1); });
const T0 = Date.now(), jejak = (t) => console.log(((Date.now() - T0) / 1000).toFixed(1), t);
jejak('terbuka');
const sudut = { '1-kasir': [0, 1.45, 6, 0, 0.95], '2-teras': [-1.5, 1.3, 12, 0.6, 5.2], '3-tepi': [9, 1.1, 11.8, -1.5, 6.05], '4-tepi-kanan': [-10, 1.3, 12, 1.5, 6.05], '5-warung': [0, 1.35, 2, 0.8, 5.9], '6-rak': [-1.6, 1.15, -1.7, -0.5, 0.6] };
const pilih = process.argv.slice(2);
await h.evaluate(() => { const W = __warung, g = W.game; W.manual(true); g.kunciMouse = () => {}; document.querySelector('#menu .play').click(); document.querySelector('#menu').remove(); for (let i = 0; i < 9000 && !g.depan?.sudahPesan; i++) g.langkah(1 / 30); for (let i = 0; i < 40; i++) g.langkah(1 / 30); });
jejak('simulasi siap');
for (const [n, s] of Object.entries(sudut)) {
  if (pilih.length && !pilih.some((p) => n.startsWith(p))) continue;
  const t = await h.evaluate(([x, y, z, px, pz]) => { const W = __warung, g = W.game, p = g.pemain, gl = W.perender.getContext(); p.x = px; p.z = pz; const dx = x - px, dz = z - pz; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(y - 1.6, Math.hypot(dx, dz)); for (let i = 0; i < 12; i++) g.langkah(1 / 30); W.gambar(7); W.gambar(7.03); const px4 = new Uint8Array(4), a = performance.now(); W.gambar(7.06); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4); return Math.round(performance.now() - a); }, s);
  await h.waitForTimeout(150); await h.screenshot({ path: `uji/hasil/U-${n}.png`, timeout: 60000 }); console.log(n, t, 'ms per frame di laptop ini');
}
await b.close();
