// Biaya gambar per arah pandang: panggilan gambar, segitiga, dan ms per frame. Pakai: bash uji/server.sh node uji/pandangan.mjs [ringan|ultra]
import { chromium } from 'playwright-core';
const mutu = process.argv[2] ?? 'ringan', b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const h = await b.newPage({ viewport: { width: 1366, height: 768 } }); h.setDefaultTimeout(150000); h.on('pageerror', (e) => console.log('GALAT', e.message)); h.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.log('KONSOL', m.text().slice(0, 300)));
await h.goto(`${process.env.ALAMAT}/?benih=5&mutu=${mutu}`); await h.waitForFunction(() => window.__warung);
await h.evaluate(() => { const W = __warung, g = W.game; W.manual(true); g.kunciMouse = () => {}; document.querySelector('#menu .play').click(); document.querySelector('#menu').remove(); for (let i = 0; i < 6000 && g.antrean.length < 3; i++) { g.antrean.forEach((p) => (p.kesabaran = 1)); g.waktu = Math.min(g.waktu, 78); g.langkah(1 / 30); } });
for (const [n, yaw, pitch] of [['depan', Math.PI, -0.05], ['samping', Math.PI / 2, -0.05], ['belakang', 0, -0.05]]) {
  console.log(mutu, n, JSON.stringify(await h.evaluate(([yaw, pitch, ultra]) => { const W = __warung, g = W.game, R = W.perender, gl = R.getContext(), px = new Uint8Array(4); g.pemain.x = -0.4; g.pemain.z = 0.2; g.pemain.yaw = yaw; g.pemain.pitch = pitch; g.pemain.pasangKamera(); let w = 50; const satu = () => { w += 1 / 60; W.gambar(w); R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    for (let i = 0; i < 6; i++) satu(); R.info.autoReset = false; R.info.reset(); const N = ultra ? 16 : 60; const t = performance.now(); for (let i = 0; i < N; i++) satu(); const ms = (performance.now() - t) / N, r = R.info.render; const o = { ms: +ms.toFixed(1), draw: Math.round(r.calls / N), segitiga: Math.round(r.triangles / N) }; R.info.autoReset = true; return o; }, [yaw, pitch, mutu === 'ultra'])));
  await h.screenshot({ path: `uji/hasil/pandang-${mutu}-${n}${process.env.NAMA ?? ''}.png` });
}
await b.close();
