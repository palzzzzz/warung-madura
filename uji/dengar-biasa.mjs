// Mencatat apa yang terdengar pada menit pertama permainan biasa: rekaman atau gumaman. Pakai: node uji/dengar-biasa.mjs [benih]
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const satu = async (benih) => {
  const h = await b.newPage({ viewport: { width: 640, height: 360 } });
  await h.goto(`${process.env.ALAMAT}/?benih=${benih}`); await h.waitForFunction(() => window.__warung);
  await h.evaluate(() => { const s = __warung.game.suara, k = s.kalimat.bind(s); window.__log = []; s.kalimat = (id) => { __log.push([+__warung.game.waktu.toFixed(0), id, s.punya(id) ? 'REKAMAN' : 'gumam']); return k(id); }; });
  await h.getByRole('button', { name: 'Play', exact: true }).click(); await h.waitForTimeout(50_000);
  const l = await h.evaluate(() => __log); await h.close();
  return `benih ${benih}: ${l.filter((x) => x[2] === 'REKAMAN').length} rekaman dari ${l.length}\n` + l.map((x) => '  ' + x.join(' ')).join('\n');
};
console.log((await Promise.all((process.argv[2] ?? '1,2').split(',').map(satu))).join('\n')); await b.close();
