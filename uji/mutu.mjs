// Membandingkan pilihan gambar: kelancaran, resolusi, dan foto. Pakai: bash uji/server.sh node uji/mutu.mjs [ultra ultra-tajam ringan]
import { chromium } from 'playwright-core';
for (const mutu of process.argv.slice(2)) {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const h = await b.newPage({ viewport: { width: 1366, height: 768 } }), galat = []; h.setDefaultTimeout(120000); h.on('pageerror', (e) => galat.push(e.message)); h.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && galat.push(m.text().slice(0, 300)));
  await h.goto(`${process.env.ALAMAT}/?benih=5`); await h.evaluate((m) => localStorage.setItem('warung.mutu', m), mutu); await h.reload();
  await h.getByRole('button', { name: 'Play', exact: true }).click(); await h.waitForTimeout(13000);
  const r = await h.evaluate(() => new Promise((ok) => { const t = []; const f = (n) => { t.push(n); t.length < 31 ? requestAnimationFrame(f) : ok({ fps: +(30000 / (t.at(-1) - t[0])).toFixed(1), rasio: +__warung.perender.getPixelRatio().toFixed(2) }); }; requestAnimationFrame(f); }));
  await h.screenshot({ path: `uji/hasil/mutu-${mutu}.png` }); await h.evaluate(() => document.exitPointerLock()); await h.waitForTimeout(1500); await h.screenshot({ path: `uji/hasil/mutu-${mutu}-jeda.png` });
  console.log(mutu, JSON.stringify({ ...r, terpilih: await h.locator('[data-mutu][aria-pressed=true]').textContent(), galat })); await b.close();
}
