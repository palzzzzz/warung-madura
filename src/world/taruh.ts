export interface Balok { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export interface Ukuran { l: number; t: number; d: number }

const irisan = (a: Balok, b: Balok, e = 0.004) =>
  a.x0 < b.x1 - e && a.x1 > b.x0 + e && a.y0 < b.y1 - e && a.y1 > b.y0 + e && a.z0 < b.z1 - e && a.z1 > b.z0 + e;

export const balokDi = (x: number, y: number, z: number, u: Ukuran): Balok =>
  ({ x0: x - u.l / 2, x1: x + u.l / 2, y0: y, y1: y + u.t, z0: z - u.d / 2, z1: z + u.d / 2 });

/** Menggeser titik supaya alas barang tetap di atas permukaan. `muat` false kalau permukaannya terlalu kecil atau tertabrak benda lain. */
export function cobaTaruh(x: number, z: number, alas: Balok, u: Ukuran, penghalang: readonly Balok[]) {
  const jepit = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)));
  const cukup = alas.x1 - alas.x0 >= u.l && alas.z1 - alas.z0 >= u.d;
  x = jepit(x, alas.x0 + u.l / 2, alas.x1 - u.l / 2);
  z = jepit(z, alas.z0 + u.d / 2, alas.z1 - u.d / 2);
  const b = balokDi(x, alas.y1, z, u);
  return { x, y: alas.y1, z, muat: cukup && !penghalang.some((p) => irisan(b, p)) };
}
/** Mencari tempat kosong pertama di suatu permukaan, baris demi baris. */
export function cariTempat(alas: Balok, u: Ukuran, penghalang: readonly Balok[], langkah = 0.08) {
  for (let z = alas.z0 + u.d / 2; z <= alas.z1 - u.d / 2 + 1e-6; z += langkah)
    for (let x = alas.x0 + u.l / 2; x <= alas.x1 - u.l / 2 + 1e-6; x += langkah) {
      const h = cobaTaruh(x, z, alas, u, penghalang);
      if (h.muat) return h;
    }
  return null;
}
