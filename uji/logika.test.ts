import { describe, expect, it } from 'vitest';
import { CONFIG, SEMUA_TIPE } from '../src/config';
import { acakBenih } from '../src/acak';
import { nilaiKembalian, rupiah, uangDibayar } from '../src/economy/uang';
import { hargaPas, mulaiTawar, pilihanHarga, tawarBalik, terima } from '../src/economy/tawar';
import { dusBaru, kurangDari, satuan, Stok, Tangan } from '../src/economy/stok';
import { barangPengganti, buatPesanan, jedaDatang, kurangiKesabaran, pilihTipe } from '../src/customers/aturan';
import { kenaliMaksud, pilihanJawaban } from '../src/customers/jawaban';
import { cariTempat, cobaTaruh, type Balok } from '../src/world/taruh';
import { selesaikan } from '../src/world/tabrakan';
import { NASKAH, uraiCsv, variasi } from '../src/audio/naskah';

const REKAMAN = import.meta.glob('../public/suara/*.mp3');

describe('uang', () => {
  it('format rupiah', () => {
    expect(rupiah(1500)).toBe('Rp 1.500');
    expect(rupiah(-1234567)).toBe('-Rp 1.234.567');
    expect(rupiah(0)).toBe('Rp 0');
  });
  it('menilai kembalian', () => {
    expect(nilaiKembalian(13500, 20000, 6500)).toEqual({ jenis: 'pas', selisih: 0, perubahanKas: 13500 });
    expect(nilaiKembalian(13500, 20000, 6000)).toMatchObject({ jenis: 'kurang', selisih: -500, perubahanKas: 14000 });
    expect(nilaiKembalian(13500, 20000, 10000)).toMatchObject({ jenis: 'lebih', selisih: 3500, perubahanKas: 10000 });
  });
  it('pembayaran selalu cukup dan kembaliannya bisa dibentuk dari pecahan', () => {
    const r = acakBenih(1);
    for (let i = 0; i < 3000; i++) {
      const total = 500 * (1 + Math.floor(r() * 250));
      const b = uangDibayar(total, r);
      expect(b).toBeGreaterThanOrEqual(total);
      expect((b - total) % CONFIG.uang.pecahan[0]).toBe(0);
    }
  });
});

describe('tawar-menawar', () => {
  it('tawaran <= batas <= total untuk banyak harga', () => {
    const r = acakBenih(2);
    for (let i = 0; i < 3000; i++) {
      const t = mulaiTawar(500 * (1 + Math.floor(r() * 250)), r);
      expect(t.tawaran).toBeGreaterThan(0);
      expect(t.tawaran).toBeLessThanOrEqual(t.batas);
      expect(t.batas).toBeLessThanOrEqual(t.total);
      for (const h of pilihanHarga(t)) { expect(h).toBeGreaterThan(t.tawaran); expect(h).toBeLessThan(t.total); }
    }
  });
  it('sepakat di bawah batas, batal setelah putaran habis', () => {
    expect(tawarBalik({ total: 10000, tawaran: 8000, batas: 9000, putaran: 1 }, 9000)).toEqual({ hasil: 'sepakat', harga: 9000 });
    const t = { total: 10000, tawaran: 8000, batas: 9000, putaran: 1 };
    expect(tawarBalik(t, 9500).hasil).toBe('lanjut');
    expect(t.tawaran).toBe(8500);
    expect(terima(t)).toEqual({ hasil: 'sepakat', harga: 8500 });
    expect(tawarBalik(t, 9500).hasil).toBe('lanjut');
    expect(tawarBalik(t, 9500).hasil).toBe('batal');
  });
  it('harga pas untung-untungan', () => {
    const t = { total: 10000, tawaran: 8000, batas: 9000, putaran: 1 };
    expect(hargaPas(t, () => 0)).toEqual({ hasil: 'sepakat', harga: 10000 });
    expect(hargaPas(t, () => 0.99).hasil).toBe('batal');
  });
});

describe('stok dan tangan', () => {
  it('maksimal 3 kecil, besar sendirian', () => {
    const s = new Stok(), t = new Tangan();
    expect(t.ambilDariRak(s, 'mi')).toBe('ok');
    expect(t.ambilDariRak(s, 'beras')).toBe('penuh');
    t.ambilDariRak(s, 'mi'); t.ambilDariRak(s, 'sampo');
    expect(t.ambilDariRak(s, 'rokok')).toBe('penuh');
    expect(s.rak.mi).toBe(CONFIG.barang.mi.stokRak - 2);
    const t2 = new Tangan();
    t2.ambilDariRak(s, 'beras');
    expect(t2.ambilDariRak(s, 'mi')).toBe('penuh');
  });
  it('dus tersegel tidak bisa diambil isinya; dus terbuka mengisi rak satu per satu tanpa membocorkan stok', () => {
    for (const id of ['mi', 'sampo'] as const) {
      const s = new Stok(), t = new Tangan(), awal = s.tersedia(id);
      const total = () => s.tersedia(id) + t.isi.reduce((n, p) => n + satuan(p), 0);
      t.ambilDus(s, id);
      expect(total()).toBe(awal);
      expect(t.susunSatu(s, id)).toBe(false);
      t.dus!.buka = true;
      expect(t.susunSatu(s, 'rokok')).toBe(false);
      let n = 0;
      while (t.susunSatu(s, id)) { n++; expect(total()).toBe(awal); }
      expect(n).toBeGreaterThan(0);
      expect(s.rak[id]).toBeLessThanOrEqual(CONFIG.barang[id].kapasitasRak);
      expect(t.kembalikan(s)).toBe(true);
      expect(s.dus[id][s.dus[id].length - 1].buka).toBe(true); // yang terbuka selalu teratas
      expect(s.tersedia(id)).toBe(awal);
    }
  });
  it('dari dus sampo keluar renceng; digantung hanya kalau kaitnya muat', () => {
    const s = new Stok(), t = new Tangan(), d = dusBaru('sampo');
    expect(t.ambilDariDus(d)).toBe('habis');
    d.buka = true;
    expect(t.ambilDariDus(d)).toBe('ok');
    expect(t.akhir).toEqual({ jenis: 'renceng', id: 'sampo' });
    s.rak.sampo = 10;
    expect(t.kembalikan(s)).toBe(false);
    s.rak.sampo = 9;
    expect(t.kembalikan(s)).toBe(true);
    expect(s.rak.sampo).toBe(12);
  });
  it('kardus ditumpuk sampai batasnya dan tidak dihitung sebagai stok', () => {
    const t = new Tangan(), k = () => ({ jenis: 'kardus', id: 'mi', n: 1 }) as const;
    for (let i = 0; i < CONFIG.dus.maksKardus; i++) expect(t.terima({ ...k() })).toBe(true);
    expect(t.terima({ ...k() })).toBe(false);
    expect(t.isi).toHaveLength(1);
    expect(satuan(t.isi[0])).toBe(0);
    expect(t.bisaAmbil(false)).toBe(false);
  });
  it('kekurangan pesanan menghitung jumlah', () => expect(kurangDari(['mi', 'mi', 'mi', 'kopi'], ['mi', 'kopi', 'telur'])).toEqual(['mi', 'mi']));
  it('rak habis', () => {
    const s = new Stok(); s.rak.rokok = 0;
    expect(new Tangan().ambilDariRak(s, 'rokok')).toBe('habis');
  });
});

describe('pembeli', () => {
  it('kesabaran habis tepat waktu, lebih lambat di antrean', () => {
    let a = 1, b = 1;
    for (let i = 0; i < CONFIG.pembeli.tipe.buru.kesabaran * 10 - 10; i++) { a = kurangiKesabaran(a, 'buru', true, 0.1); b = kurangiKesabaran(b, 'buru', false, 0.1); }
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(kurangiKesabaran(a, 'buru', true, 2)).toBe(0);
  });
  it('pesanan unik, tersedia, dan keramas selalu minta sampo', () => {
    const r = acakBenih(3);
    for (let i = 0; i < 1000; i++) {
      const tipe = pilihTipe(r), p = buatPesanan(tipe, (id) => (id === 'beras' ? 0 : 1), r)!;
      expect(p).not.toContain('beras');
      if (tipe === 'keramas') expect(p).toContain('sampo');
      for (const id of p) expect(NASKAH.has(`${tipe}_pesan_${id}`)).toBe(true);
    }
    expect(buatPesanan('keramas', () => 0, r)).toBeNull();
  });
  it('barang diminta satu atau tiga, tidak melebihi stok, dan kalimatnya ada', () => {
    const r = acakBenih(9);
    let tiga = 0;
    for (let i = 0; i < 1500; i++) {
      const tipe = pilihTipe(r), p = buatPesanan(tipe, (id) => (id === 'kopi' ? 2 : 5), r)!;
      for (const id of new Set(p)) {
        const n = p.filter((x) => x === id).length;
        expect([1, 3]).toContain(n);
        if (n === 3) { tiga++; expect(id).not.toBe('kopi'); expect(NASKAH.has(`${tipe}_pesan3_${id}`), `${tipe} ${id}`).toBe(true); }
      }
    }
    expect(tiga).toBeGreaterThan(100);
  });
  it('jeda makin rapat', () => expect(jedaDatang(1, () => 0.5)).toBeLessThan(jedaDatang(0, () => 0.5)));
});

describe('tabrakan', () => {
  const k = [{ x0: 0, x1: 1, z0: 0, z1: 1 }];
  it('didorong keluar, termasuk dari dalam', () => {
    expect(selesaikan(-0.1, 0.5, 0.25, k)).toEqual([-0.25, 0.5]);
    const [x, z] = selesaikan(0.9, 0.5, 0.25, k);
    expect(x).toBeCloseTo(1.25); expect(z).toBe(0.5);
    expect(selesaikan(3, 3, 0.25, k)).toEqual([3, 3]);
  });
});

describe('naskah', () => {
  it('koma dan tanda kutip', () => expect(uraiCsv('a,"b, ""c""",d')).toEqual([['a', 'b, "c"', 'd']]));
  it('setiap tipe punya semua jenis kalimat dan suaranya cocok', () => {
    for (const t of SEMUA_TIPE) {
      for (const j of ['sapa', 'tunggu', 'puas', 'kecewa', 'kurang', 'sabar', 'sabarlagi', 'ganti', 'ada', 'bingung', 'sama']) expect(variasi(`${t}_${j}_`).length, `${t}_${j}`).toBeGreaterThan(0);
      for (const id of CONFIG.pembeli.tipe[t].barang) expect(NASKAH.has(`${t}_pesan_${id}`)).toBe(true);
    }
    for (const b of NASKAH.values()) { if (b.tipe !== 'pemain' && b.tipe !== 'warga') expect(b.suara).toBe(CONFIG.pembeli.tipe[b.tipe].suara); expect(b.teks).toBeTruthy(); expect(`../public/suara/${b.id}.mp3` in REKAMAN, b.id).toBe(true); }
  });
});

describe('jawaban pemain', () => {
  it.each([
    ['Sabar ya Pak', 'sabar'], ['maaf samponya habis', 'habis'], ['nggak ada, Bu', 'habis'], ['ada kok', 'ada'], ['berapa tadi', 'berapa'],
    ['nggak bisa kurang Bu', 'pas'], ['gak bisa kurang', 'pas'], ['tidak bisa dikurangi', 'pas'], ['makasih ya', 'makasih'], ['terima kasih', 'makasih'], ['MALING! maling', 'maling'],
    ['selamat malam', null], ['adaptor', null], ['', null],
  ])('%s -> %s', (u, m) => expect(kenaliMaksud(u)).toBe(m));
  it('selalu tepat empat pilihan berbeda dan ada maling', () => {
    for (let i = 0; i < 16; i++) {
      const d = pilihanJawaban({ menawar: !!(i & 1), baruBeli: !!(i & 2), kurangBarang: !!(i & 4), sudahSabar: !!(i & 8) });
      expect(new Set(d).size).toBe(4);
      expect(d).toContain('maling');
      if (i & 1) expect(d[0]).toBe('pas');
    }
  });
  it('pengganti tidak dobel dan harus ada stok', () => {
    const r = acakBenih(5);
    for (let i = 0; i < 200; i++) expect(['minuman', 'mi']).toContain(barangPengganti('buru', ['rokok'], (id) => (id === 'minuman' || id === 'mi' ? 1 : 0), r));
    expect(barangPengganti('buru', ['rokok'], () => 0, r)).toBeNull();
  });
});

describe('menaruh barang', () => {
  const alas: Balok = { x0: 0, x1: 1, y0: 0, y1: 1, z0: 0, z1: 0.5 }, u = { l: 0.2, t: 0.2, d: 0.2 };
  it('digeser supaya tidak menggantung', () => expect(cobaTaruh(0, 0, alas, u, [alas])).toEqual({ x: 0.1, y: 1, z: 0.1, muat: true }));
  it('merah kalau bertabrakan atau permukaan kekecilan', () => {
    expect(cobaTaruh(0.5, 0.2, alas, u, [{ x0: 0.45, x1: 0.6, y0: 1, y1: 1.2, z0: 0, z1: 0.5 }]).muat).toBe(false);
    expect(cobaTaruh(0.5, 0.2, alas, { l: 2, t: 0.1, d: 0.1 }, []).muat).toBe(false);
  });
  it('mengisi sampai penuh tanpa tumpang tindih', () => {
    const isi: Balok[] = [];
    for (let h = cariTempat(alas, u, isi); h; h = cariTempat(alas, u, isi)) isi.push({ x0: h.x - 0.1, x1: h.x + 0.1, y0: 1, y1: 1.2, z0: h.z - 0.1, z1: h.z + 0.1 });
    expect(isi.length).toBeGreaterThanOrEqual(8);
    expect(isi.length).toBeLessThanOrEqual(10);
  });
});
