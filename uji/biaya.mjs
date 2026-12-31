// Mengukur biaya tiap bagian adegan (ms per frame, CPU dan GPU) pada keadaan teramai. Butuh server di $ALAMAT.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const h = await b.newPage({ viewport: { width: 1366, height: 768 } });
await h.goto(`${process.env.ALAMAT}/?benih=5${process.argv[2] ? '&coba' : ''}`); await h.waitForFunction(() => window.__warung);
console.log(JSON.stringify(await h.evaluate(async () => {
  const W = __warung, g = W.game, R = W.perender, gl = R.getContext(), px = new Uint8Array(4); W.manual(true); g.kunciMouse = () => {}; g.mulai();
  for (let i = 0; i < 9000 && g.antrean.length < 4; i++) { g.antrean.forEach((p) => (p.kesabaran = 1)); g.waktu = Math.min(g.waktu, 78); g.langkah(1 / 30); }
  g.jawab('maling'); for (let i = 0; i < 40; i++) g.langkah(1 / 30); g.pemain.x = -0.4; g.pemain.z = 0.2; g.pemain.yaw = Math.PI; g.pemain.pitch = -0.08; g.pemain.pasangKamera();
  const gambar = (n = 40) => { const t = performance.now(); for (let i = 0; i < n; i++) { R.render(g.adegan, g.pemain.kamera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return +((performance.now() - t) / n).toFixed(2); };
  const o = {}; gambar(20); o.penuh = gambar(); o.segitiga = R.info.render.triangles; o.draw = R.info.render.calls;
  let t = performance.now(); for (let i = 0; i < 120; i++) { g.antrean.forEach((p) => (p.kesabaran = 1)); g.langkah(1 / 60); } o.langkah = +((performance.now() - t) / 120).toFixed(2);
  if (new URLSearchParams(location.search).has('coba')) {
    const T = await import('/node_modules/.vite/deps/three.js'), L = new Map(), ukur = (n) => { gambar(15); o[n] = gambar(); };
    const ganti = (akar, saring) => akar.traverse((m) => { if (!m.isMesh || !m.material.isMeshStandardMaterial || !saring(m)) return; const a = m.material; if (!L.has(a)) L.set(a, new T.MeshLambertMaterial({ map: a.map, color: a.color, vertexColors: a.vertexColors, side: a.side, transparent: a.transparent, opacity: a.opacity, emissive: a.emissive, emissiveMap: a.emissiveMap, emissiveIntensity: a.emissiveIntensity, depthWrite: a.depthWrite })); m.material = L.get(a); });
    const lampu = g.jalan.grup.children.find((c) => c.isLight); lampu.visible = false; ukur('tanpa lampu jalan');
    ganti(g.jalan.grup, () => true); ukur('+ jalan lambert');
    ganti(g.dunia.grup, (m) => !['atlas', 'kayu'].includes(m.material.name)); ukur('+ dinding lambert');
    ganti(g.adegan, (m) => m.material.name !== 'atlas'); ukur('+ kayu dan kulit lambert');
    ganti(g.adegan, () => true); ukur('+ semua lambert');
    g.jalan.grup.visible = false; ukur('+ tanpa jalan');
  }
  return o;
}), null, 1)); await b.close();
