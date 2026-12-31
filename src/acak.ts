export type Acak = () => number;
export const rentang = (r: Acak, [a, b]: readonly number[]) => a + (b - a) * r();
export const bulat = (r: Acak, [a, b]: readonly number[]) => a + Math.floor(r() * (b - a + 1));
export const pilih = <T>(r: Acak, arr: readonly T[]): T => arr[Math.floor(r() * arr.length)];
/** Generator berbenih supaya malam bisa diulang saat pengujian. */
export function acakBenih(benih: number): Acak {
  let a = benih >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
