import { describe, expect, it } from 'vitest';
import { PengaturRasio } from '../src/rasio';
const jalan = (p: PengaturRasio, detik: number, ms: (r: number) => number) => { let ubah = 0; for (let t = 0; t < detik * 1000;) { const m = ms(p.rasio); t += m; if (p.catat(m)) ubah++; } return ubah; };
describe('pengatur resolusi', () => {
  it('Ultra Tajam tidak pernah turun', () => { const p = new PengaturRasio(1.5, 0.6, 'ultra-tajam'); jalan(p, 30, () => 120); expect(p.rasio).toBe(1.5); expect(p.mentok).toBe(true); });
  it('tersendat di awal tidak menurunkan Ultra', () => { const p = new PengaturRasio(1, 0.6, 'ultra'); for (let i = 0; i < 5; i++) p.catat(450); jalan(p, 20, () => 16.7); expect(p.rasio).toBe(1); });
  it('turun saat berat, lalu kembali penuh saat sanggup', () => { const p = new PengaturRasio(1, 0.6, 'ultra'); jalan(p, 20, () => 60); expect(p.rasio).toBe(0.6); jalan(p, 60, () => 16.7); expect(p.rasio).toBe(1); });
  it('tidak naik turun terus di batas kemampuan', () => { const p = new PengaturRasio(1, 0.6, 'ultra'), m = (r: number) => (r > 0.8 ? 25 : 16.7); jalan(p, 60, m); expect(p.rasio).toBeGreaterThanOrEqual(0.6); expect(jalan(p, 120, m)).toBeLessThanOrEqual(1); });
  it('Ringan tidak pernah di bawah 85%', () => { const p = new PengaturRasio(1, 0.85, 'ringan'); jalan(p, 60, () => 40); expect(p.rasio).toBe(0.85); });
});
