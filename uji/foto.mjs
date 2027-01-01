// Screenshot Paket B dari sudut pandang pemain. Butuh server di $ALAMAT.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const h = await b.newPage({ viewport: { width: 1366, height: 768 } });
h.on('pageerror', (e) => console.log('GALAT', e.message)); h.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
await h.goto(`${process.env.ALAMAT ?? 'http://localhost:5173'}/?benih=5`); await h.waitForFunction(() => window.__warung, null, { timeout: 20000 });
await h.evaluate(() => {
  const W = __warung, g = W.game; W.manual(true); g.kunciMouse = () => {}; document.querySelector('#menu .play').click(); document.querySelector('#menu').remove();
  window.lihat = (x, y, z, px, pz) => { const p = g.pemain; p.x = px; p.z = pz; const dx = x - px, dz = z - pz; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(y - 1.6, Math.hypot(dx, dz)); };
  window.maju = (n) => { for (let i = 0; i < n * 30; i++) g.langkah(1 / 30); W.perender.render(g.adegan, g.pemain.kamera); };
  window.pegang = (...ids) => { g.tangan.isi = ids.map((id) => (id.startsWith('dus:') ? { jenis: 'dus', id: id.slice(4), isi: 6, buka: false, sudut: 0, sayat: 0 } : { jenis: 'barang', id })); g.segarkan(); };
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
// Sachet dari jarak 1 dan 2 meter, tegak lurus.
for (const d of [1, 2]) {
  await foto(`20-sachet-kopi-deterjen-${d}m`, (d) => { const g = __warung.game; g.antrean.forEach((p) => g.buang(p)); g.antrean = []; pegang(); lihat(2.42, 1.72, -0.5, 2.42 - d, -0.5); maju(0.05); }, d);
  await foto(`21-sachet-sampo-${d}m`, (d) => { lihat(-1.8, 1.82, 1.5, -1.8, 1.5 - d); maju(0.05); }, d);
}
// Dus di lantai warung: tertutup, disayat, terbuka, setengah kosong, kosong, terlipat.
const dus = (n, id, f) => foto(`22-dus-${n}`, ([id, f]) => { const g = __warung.game; for (const l of [...g.dunia.lepas]) g.dunia.hapusLepas(l); const m = id.split(',').map((i) => ({ jenis: 'dus', id: i, isi: f.isi ?? 99, buka: !!f.buka, sudut: 0, sayat: f.sayat ?? 0 })); m.forEach((x, i) => { x.isi = Math.min(x.isi, { mi: 12, kopi: 4, minuman: 12 }[x.id]); g.dunia.tambahLepas(x, -0.7 + i * 0.72, 0.95, 1.72, false); }); g.warga.forEach((p) => g.buang(p)); g.warga = []; g.antrean.forEach((p) => g.buang(p)); g.antrean = []; g.datangLagi = 60; lihat(0.02, 1.0, 1.72, 0.02, 0.98); maju(1); }, [id, f]);
await dus('1-tertutup', 'mi,kopi,minuman', {});
await dus('2-disayat', 'mi,kopi,minuman', { sayat: 0.55 });
await dus('3-terbuka', 'mi,kopi,minuman', { buka: true });
await foto('22-dus-4-setengah', () => { __warung.game.dunia.lepas.forEach((l) => (l.isi.isi = l.isi.isi / 2)); maju(0.1); });
await foto('22-dus-5-dibawa', () => { const g = __warung.game; for (const l of [...g.dunia.lepas]) g.dunia.hapusLepas(l); g.stok.rak.mi = 5; g.tangan.isi = [{ jenis: 'dus', id: 'mi', isi: 7, buka: true, sudut: 1, sayat: 1 }]; g.segarkan(); lihat(-1.6, 1.2, -1.7, -1.6, -0.4); maju(0.1); });
await foto('22-dus-6-kardus', () => { const g = __warung.game; g.tangan.isi = [{ jenis: 'kardus', id: 'mi', n: 3 }]; g.segarkan(); lihat(-1.6, 1.0, 5, 0, 3); maju(0.1); });
// Jalan raya.
await foto('23-jalan-dari-kasir', () => { pegang(); lihat(0, 1.4, 6, 0, 0.9); maju(9); });
await foto('24-jalan-dari-teras', () => { lihat(-2, 1.3, 12, 1.5, 5.4); maju(3); });
await foto('25-jalan-kiri', () => { lihat(9, 1.2, 10, 0, 5.6); maju(4); });
await foto('26-seberang', () => { lihat(-4, 1.3, 13.6, -3, 6); maju(2); });
await foto('27-rongsok', () => { const g = __warung.game; g.waktu = 81; for (let i = 0; i < 1500 && !g.rongsok?.menunggu; i++) { g.waktu = 81; g.antrean.forEach((p) => (p.kesabaran = 1)); g.langkah(1 / 30); } g.tangan.isi = [{ jenis: 'kardus', id: 'mi', n: 3 }]; g.segarkan(); lihat(-2.9, 1.3, 5.2, -1.6, 3.4); maju(0.8); });
// Paket C: kasir, teras, tepi jalan, dan lima bangunan dari dekat.
const jalan = (n, x, y, z, px, pz, t) => foto(n, ([x, y, z, px, pz, t]) => { const g = __warung.game; pegang(); g.waktu = 30; lihat(x, y, z, px, pz); maju(t); }, [x, y, z, px, pz, t]);
await jalan('30-kasir', 0, 1.35, 6, 0, 0.9, 12);
await jalan('31-teras', 0, 1.5, 12, 0, 4.6, 5);
await jalan('32-tepi-kiri', 14, 1.4, 11.5, -1, 6.05, 5);
await jalan('33-tepi-kanan', -14, 1.4, 11.5, 1, 6.05, 5);
for (const [i, n, x] of [[34, 'bengkel', -8.4], [35, 'warkop', -4.2], [36, 'pulsa', 0], [37, 'tambal', 4.2], [38, 'ronda', 8.4]]) await jalan(`${i}-${n}`, x, 1.5, 15, x + 0.6, 10.6, 1);
await foto('39-pembeli-turun', () => { const g = __warung.game; g.antrean.forEach((p) => g.buang(p)); g.antrean = []; g.datangLagi = 0; for (let i = 0; i < 4000 && !g.jalan.kendaraan.some((k) => k.parkir); i++) { if (!g.diJalan.length) { g.antrean.forEach((p) => g.buang(p)); g.antrean = []; g.datangLagi = 0; } g.waktu = 30; g.langkah(1 / 30); } maju(2.2); lihat(2.7, 0.7, 7.6, 0.7, 5.3); maju(0.1); });
for (const [i, j] of [[40, 'truk'], [41, 'bentor'], [42, 'matic']]) await foto(`${i}-${j}`, (j) => { const g = __warung.game, k = g.jalan.kendaraan.find((k) => k.jenis === j); for (const o of g.jalan.kendaraan) if (o.aktif) o.berhenti(); k.berangkat(0); k.grup.position.x = -7; g.jalan.tunda = [99, 99]; lihat(-1.2, 0.9, 9.6, 0.6, 6.05); maju(5.6 / k.laju); }, j);
await b.close();
