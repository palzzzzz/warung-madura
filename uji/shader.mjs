// Mengukur lama penyusunan tiap shader mode Ultra. Pakai: bash uji/server.sh node uji/shader.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const h = await b.newPage({ viewport: { width: 960, height: 540 } }); const T = Date.now();
h.on('console', (m) => m.text().startsWith('SH') && console.log(((Date.now() - T) / 1000).toFixed(1), m.text()));
await h.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, sumber = new WeakMap(), punya = new WeakMap(), lama = new WeakMap();
  const s0 = P.shaderSource; P.shaderSource = function (s, t) { sumber.set(s, t); return s0.call(this, s, t); };
  const a0 = P.attachShader; P.attachShader = function (p, s) { punya.set(p, (punya.get(p) ?? '') + sumber.get(s)); return a0.call(this, p, s); };
  for (const f of ['getProgramInfoLog', 'getProgramParameter', 'getActiveUniform']) { const o = P[f]; P[f] = function (p, ...x) { const t = performance.now(), r = o.call(this, p, ...x), d = performance.now() - t; if (d > 300 && !lama.has(p)) { lama.set(p, 1); const q = punya.get(p) ?? ''; console.log('SH', Math.round(d), 'ms', (q.match(/SHADER_NAME (\w+)/) ?? [])[1], ['tCermin', 'sinarDalam', 'noda', 'lipat', 'uGeser', 'uSorot'].filter((k) => q.includes(k)).join('+'), ['USE_NORMALMAP_TANGENTSPACE', 'USE_SKINNING', 'USE_CLEARCOAT', 'USE_INSTANCING', 'USE_SHEEN'].filter((k) => q.includes('#define ' + k)).join(' ')); } return r; }; }
});
await h.goto(`${process.env.ALAMAT}/?benih=5&mutu=ultra`, { timeout: 40000 });
await h.waitForFunction(() => window.__warung, null, { timeout: 40000 });
await Promise.race([h.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))).then(() => console.log('gambar pertama jadi', ((Date.now() - T) / 1000).toFixed(1), 'detik')), new Promise((r) => setTimeout(r, Number(process.env.BATAS ?? 70) * 1000))]);
process.exit(0);
