// Memastikan rekaman yang baru ditaruh di folder suara langsung terpakai tanpa mengubah kode. Pakai: node uji/file-baru.mjs <folder suara>
import { chromium } from 'playwright-core';
import { copyFileSync, existsSync, rmSync } from 'node:fs';
const f = `${process.argv[2]}/ibu_penawar_06.mp3`; if (existsSync(f)) { console.log('dilewati: file aslinya sudah ada'); process.exit(0); }
const b = await chromium.launch({ channel: 'chrome', headless: true });
const muat = async () => { const h = await b.newPage(), minta = {}; h.on('response', async (r) => { if (/ibu_penawar_06/.test(r.url())) minta.jenis = `${r.status()} ${r.headers()['content-type']}`; }); await h.addInitScript(() => { const d = BaseAudioContext.prototype.decodeAudioData; window.jumlah = 0; BaseAudioContext.prototype.decodeAudioData = async function (...a) { const x = await d.apply(this, a); window.jumlah++; return x; }; localStorage.setItem('warung.omongan', 'sopan'); });
  await h.goto(`${process.env.ALAMAT}/?benih=1`); await h.getByRole('button', { name: 'Mulai', exact: true }).click(); for (let i = 0; i < 120 && !minta.jenis; i++) await h.waitForTimeout(500); await h.waitForTimeout(1500); const n = await h.evaluate(() => jumlah); await h.close(); return [minta.jenis, n]; };
try { console.log('sebelum ditaruh', await muat()); copyFileSync('suara/potongan/ibu_penawar_06.mp3', f); console.log('sesudah ditaruh', await muat()); } finally { rmSync(f, { force: true }); await b.close(); }
