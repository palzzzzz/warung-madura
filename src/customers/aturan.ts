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
/** Pesanan berisi barang berbeda-beda, dan satu barang kecil kadang diminta tiga sekaligus. Hanya barang yang masih ada stoknya. Null = tidak ada yang bisa dipesan. */
export function buatPesanan(tipe: TipePembeli, sisa: (id: IdBarang) => number, r: Acak, bobot: (id: IdBarang) => number = () => 1): IdBarang[] | null {
  const d = CONFIG.pembeli.tipe[tipe];
  const hasil: IdBarang[] = [];
  if (tipe === 'keramas') {
    if (sisa('sampo') <= 0) return null;
    hasil.push('sampo');
  }
  const calon = d.barang.filter((id) => sisa(id) > 0 && !hasil.includes(id));
  const jumlah = bulat(r, d.jumlah);
  while (hasil.length < jumlah && calon.length) {
    let x = r() * calon.reduce((t, id) => t + bobot(id), 0), i = 0;
    while (i < calon.length - 1 && (x -= bobot(calon[i])) >= 0) i++;
    const id = calon.splice(i, 1)[0];
    // Barang besar dibawa satu-satu, jadi cukup satu per pesanan.
    if (!CONFIG.barang[id].besar || !hasil.some((x) => CONFIG.barang[x].besar)) hasil.push(id);
  }
  const tiga = d.tiga && hasil.find((id) => CONFIG.pembeli.bisaTiga.includes(id) && sisa(id) >= 3);
  if (tiga && r() < CONFIG.pembeli.peluangTiga) hasil.push(tiga, tiga);
  return hasil.length ? hasil : null;
}
/** Barang yang laris malam ini. */
export function pilihLaris(semua: readonly IdBarang[], r: Acak): IdBarang[] {
  const sisa = [...semua];
  return Array.from({ length: CONFIG.pembeli.jumlahLaris }, () => sisa.splice(Math.floor(r() * sisa.length), 1)[0]);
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
