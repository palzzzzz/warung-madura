import { CONFIG, SEMUA_TIPE, type IdBarang, type TipePembeli } from '../config';
import { bulat, rentang, type Acak } from '../acak';

/** Sisa kesabaran 0..1 setelah dt detik. */
export function kurangiKesabaran(sisa: number, tipe: TipePembeli, diDepan: boolean, dt: number) {
  const laju = (diDepan ? 1 : CONFIG.pembeli.pengaliAntre) / CONFIG.pembeli.tipe[tipe].kesabaran;
  return Math.max(0, sisa - laju * dt);
}
export function pilihTipe(r: Acak, boleh: TipePembeli[] = SEMUA_TIPE): TipePembeli {
  let x = r() * boleh.reduce((t, k) => t + CONFIG.pembeli.peluang[k], 0);
  for (const k of boleh) if ((x -= CONFIG.pembeli.peluang[k]) < 0) return k;
  return boleh[boleh.length - 1];
}
/** Pesanan berisi barang berbeda-beda; hanya barang yang masih ada stoknya. Null = tidak ada yang bisa dipesan. */
export function buatPesanan(tipe: TipePembeli, sisa: (id: IdBarang) => number, r: Acak): IdBarang[] | null {
  const d = CONFIG.pembeli.tipe[tipe];
  const hasil: IdBarang[] = [];
  if (tipe === 'keramas') {
    if (sisa('sampo') <= 0) return null;
    hasil.push('sampo');
  }
  const calon = d.barang.filter((id) => sisa(id) > 0 && !hasil.includes(id));
  const jumlah = bulat(r, d.jumlah);
  while (hasil.length < jumlah && calon.length) {
    const id = calon.splice(Math.floor(r() * calon.length), 1)[0];
    // Barang besar dibawa satu-satu, jadi cukup satu per pesanan.
    if (!CONFIG.barang[id].besar || !hasil.some((x) => CONFIG.barang[x].besar)) hasil.push(id);
  }
  return hasil.length ? hasil : null;
}
export function jedaDatang(kemajuan: number, r: Acak) {
  const { jedaAwal: a, jedaAkhir: b } = CONFIG.pembeli;
  return rentang(r, [a[0] + (b[0] - a[0]) * kemajuan, a[1] + (b[1] - a[1]) * kemajuan]);
}

/** Barang pengganti saat pemain bilang "habis"; null kalau tidak ada yang cocok. */
export function barangPengganti(tipe: TipePembeli, pesanan: IdBarang[], sisa: (id: IdBarang) => number, r: Acak): IdBarang | null {
  const calon = CONFIG.pembeli.tipe[tipe].barang.filter((id) => !pesanan.includes(id) && sisa(id) > 0 && !(CONFIG.barang[id].besar && pesanan.some((x) => CONFIG.barang[x].besar)));
  return calon.length ? calon[Math.floor(r() * calon.length)] : null;
}
