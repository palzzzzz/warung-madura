// Mengukur biaya tiap bagian adegan (ms per frame, CPU dan GPU) pada keadaan teramai. Butuh server di $ALAMAT.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const h = await b.newPage({ viewport: { width: 1366, height: 768 } });
await h.goto(`${process.env.ALAMAT}/?benih=5${process.argv[2] ? '&coba' : ''}`); await h.waitForFunction(() => window.__warung);
console.log(JSON.stringify(await h.evaluate(async () => {
  const W = __warung, g = W.game, R = W.perender, gl = R.getContext(), px = new Uint8Array(4); W.manual(true); g.kunciMouse = () => {}; document.querySelector('#menu .play').click(); document.querySelector('#menu').remove();
  for (let i = 0; i < 9000 && g.antrean.length < 4; i++) { g.antrean.forEach((p) => (p.kesabaran = 1)); g.waktu = Math.min(g.waktu, 78); g.langkah(1 / 30); }
  g.jawab('maling'); for (let i = 0; i < 40; i++) g.langkah(1 / 30); g.pemain.x = -0.4; g.pemain.z = 0.2; g.pemain.yaw = Math.PI; g.pemain.pitch = -0.08; g.pemain.pasangKamera();
  const gambar = (n = 40) => { const t = performance.now(); for (let i = 0; i < n; i++) { R.render(g.adegan, g.pemain.kamera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return +((performance.now() - t) / n).toFixed(2); };
  const o = {}; gambar(20); o.penuh = gambar(); o.segitiga = R.info.render.triangles; o.draw = R.info.render.calls;
  let t = performance.now(); for (let i = 0; i < 120; i++) { g.antrean.forEach((p) => (p.kesabaran = 1)); g.langkah(1 / 60); } o.langkah = +((performance.now() - t) / 120).toFixed(2);
  if (new URLSearchParams(location.search).has('coba')) {
    // Menyembunyikan satu bagian setiap kali; selisihnya adalah biaya bagian itu. Acuan diukur ulang karena laptop bisa memanas.
    const J = g.jalan, k = new Set(J.kendaraan.map((x) => x.grup)), or = new Set(J.orang.map((x) => x.k.grup)), sisa = J.grup.children.filter((c) => !k.has(c) && !or.has(c));
    const bagian = { bangunan: sisa.filter((c) => c.isGroup || (c.isMesh && !c.isInstancedMesh && c.material.name === 'bakar')), 'instans (rumah, lampu, marka)': sisa.filter((c) => c.isInstancedMesh), 'aspal dan trotoar': sisa.filter((c) => c.isMesh && c.geometry.type === 'PlaneGeometry' && !c.isInstancedMesh), pendar: sisa.filter((c) => c.isPoints), orang: [...or], kendaraan: [...k], 'seluruh jalan': [J.grup], warung: [g.dunia.grup], ...Object.fromEntries(Object.entries(Object.groupBy((() => { const m = []; g.dunia.grup.traverse((x) => x.isMesh && x.visible && m.push(x)); return m; })(), (m) => `warung: ${m.material.type.replace('Mesh', '').replace('Material', '')} ${m.material.name || m.geometry.type} ${m.isInstancedMesh ? 'instans' : m.parent?.name || m.name}`)).filter(([, d]) => d.length)), pembeli: [...g.antrean, ...g.warga].map((p) => p.karakter.grup) };
    for (const [n, d] of Object.entries(bagian)) { const v = d.map((x) => x.visible); gambar(5); const a1 = gambar(16); d.forEach((x) => (x.visible = false)); gambar(5); const x = gambar(16), t = R.info.render.triangles; d.forEach((x, i) => (x.visible = v[i])); gambar(5); const a2 = gambar(16); o[n] = `${((a1 + a2) / 2 - x).toFixed(2)} ms, ${o.segitiga - t} segitiga`; }
  }
  return o;
}), null, 1)); await b.close();
