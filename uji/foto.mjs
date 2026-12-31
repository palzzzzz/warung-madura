// Screenshot Paket B dari sudut pandang pemain. Butuh server di $ALAMAT.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const h = await b.newPage({ viewport: { width: 1366, height: 768 } });
h.on('pageerror', (e) => console.log('GALAT', e.message)); h.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
await h.goto(`${process.env.ALAMAT ?? 'http://localhost:5173'}/?benih=5`); await h.waitForFunction(() => window.__warung, null, { timeout: 20000 });
await h.evaluate(() => {
  const W = __warung, g = W.game; W.manual(true); g.kunciMouse = () => {}; g.mulai();
  window.lihat = (x, y, z, px, pz) => { const p = g.pemain; p.x = px; p.z = pz; const dx = x - px, dz = z - pz; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(y - 1.6, Math.hypot(dx, dz)); };
  window.maju = (n) => { for (let i = 0; i < n * 30; i++) g.langkah(1 / 30); W.perender.render(g.adegan, g.pemain.kamera); };
  window.pegang = (...ids) => { g.tangan.isi = ids.map((id) => (id.startsWith('dus:') ? { jenis: 'dus', id: id.slice(4), isi: 6 } : { jenis: 'barang', id })); g.segarkan(); };
  window.panggil = (tipe, gerak) => { for (let i = 0; i < 9000 && !(g.depan?.tipe === tipe && g.depan.sudahPesan); i++) { if (g.depan && g.depan.tipe !== tipe) g.lepas(g.depan, 'puas'); g.waktu = Math.min(g.waktu, 100); g.langkah(1 / 30); } if (gerak) g.depan.peraga(gerak, 99); };
});
const pilih = process.argv.slice(2);
const foto = async (n, f, a) => { if (pilih.length && !pilih.some((p) => n.startsWith(p))) return; await h.evaluate(f, a); await h.waitForTimeout(60); await h.screenshot({ path: `uji/hasil/B-${n}.png` }); };
await foto('01-rak-kiri', () => { lihat(-1.6, 1.2, -1.7, -1.5, -0.1); maju(0.2); });
await foto('02-rak-kanan', () => { lihat(1.65, 1.2, -1.7, 1.6, -0.2); maju(0.2); });
await foto('03-etalase-renceng', () => { lihat(-1.8, 1.4, 1.6, -1.7, 0.1); maju(0.2); });
await foto('04-kopi', () => { lihat(2.42, 1.7, -0.7, 1.0, -0.3); maju(0.2); });
await foto('05-gudang', () => { lihat(0.1, 0.5, -4, 0, -2.4); maju(0.2); });
await foto('06-teras-kanan', () => { lihat(3.4, 0.7, 3.8, 1.6, 4.4); maju(0.2); });
await foto('07-warung-dari-teras', () => { lihat(0, 1.3, 2, 0.6, 5.9); maju(0.2); });
await foto('08-tangan-kecil', () => { pegang('mi', 'minuman', 'kopi'); lihat(0, 1.2, -2, 0, 1); maju(0.2); });
await foto('09-tangan-beras', () => { pegang('beras'); maju(0.1); });
await foto('10-tangan-galon', () => { pegang('galon'); maju(0.1); });
await foto('11-tangan-dus', () => { pegang('dus:mi'); maju(0.1); pegang(); });
for (const [i, t, g] of [[12, 'buru', 'menunjuk'], [13, 'buru', 'marah'], [14, 'keramas', 'garuk'], [15, 'ibu', 'bayar'], [16, 'ibu', 'menunjuk']])
  await foto(`${i}-${t}-${g}`, ([t, g]) => { panggil(t, g); lihat(0.1, 1.15, 2.65, 0.1, 1.05); maju(0.9); }, [t, g]);
await foto('17-warga-lari', () => { __warung.game.jedaWarga = 0; __warung.game.jawab('maling'); lihat(0.3, 1, 5, 1.9, 2.4); maju(1.45); });
await foto('18-dari-samping', () => { panggil('ibu'); lihat(0.1, 0.95, 2.7, 1.9, 3.6); maju(0.4); });
await b.close();
