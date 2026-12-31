export interface Kotak { x0: number; x1: number; z0: number; z1: number }

/** Mendorong lingkaran keluar dari kotak-kotak; pemain jadi meluncur di sepanjang dinding. */
export function selesaikan(x: number, z: number, r: number, kotak: readonly Kotak[]): [number, number] {
  for (let i = 0; i < 3; i++) {
    let kena = false;
    for (const k of kotak) {
      const px = Math.max(k.x0, Math.min(x, k.x1));
      const pz = Math.max(k.z0, Math.min(z, k.z1));
      const dx = x - px, dz = z - pz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r - 1e-9) continue;
      kena = true;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        x = px + (dx / d) * r;
        z = pz + (dz / d) * r;
      } else {
        const s = [x - k.x0, k.x1 - x, z - k.z0, k.z1 - z];
        const m = s.indexOf(Math.min(...s));
        if (m === 0) x = k.x0 - r; else if (m === 1) x = k.x1 + r; else if (m === 2) z = k.z0 - r; else z = k.z1 + r;
      }
    }
    if (!kena) break;
  }
  return [x, z];
}
