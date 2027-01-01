// Jeda antargambar sesudah Play (makin kecil makin mulus). Pakai: bash uji/server.sh node uji/sendat.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const tunggu of [1500, 1500, 6000, 6000]) {
  const h = await b.newPage({ viewport: { width: 1366, height: 768 } }); await h.goto(`${process.env.ALAMAT}/?benih=5`); await h.waitForSelector('#menu .play'); await h.waitForTimeout(tunggu);
  await h.evaluate(() => { window.__t = []; const f = (n) => { __t.push(n); requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await h.getByRole('button', { name: 'Play', exact: true }).click(); await h.waitForTimeout(5000);
  const d = await h.evaluate(() => { const d = __t.slice(1).map((x, i) => [Math.round(x - __t[i]), Math.round(x - __t[0])]); return { fps: (1000 * d.length / (__t.at(-1) - __t[0])).toFixed(1), lama: d.filter((x) => x[0] > 45) }; }); console.log('tunggu', tunggu, JSON.stringify(d)); await h.close();
}
await b.close();
