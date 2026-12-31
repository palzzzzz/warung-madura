// Semua angka permainan ada di sini.
export type IdBarang = 'rokok' | 'sampo' | 'mi' | 'minuman' | 'beras' | 'minyak' | 'kopi' | 'telur' | 'botolsampo' | 'deterjen' | 'gas' | 'galon';
export type TipePembeli = 'buru' | 'keramas' | 'ibu';
export type JenisSuara = 'laki_dewasa' | 'perempuan_dewasa' | 'anak' | 'bapak_tua' | 'pemain';

export interface DataBarang {
  nama: string;
  tempat: string;
  harga: number;
  modal: number;
  besar: boolean;
  /** Isi rak di awal malam dan kapasitasnya. */
  stokRak: number;
  kapasitasRak: number;
  /** Dus cadangan di gudang (0 = barang tidak memakai dus). */
  dusGudang: number;
  isiDus: number;
  /** Sachet per renceng; isi dus lalu dihitung dalam renceng, bukan sachet. */
  renceng?: number;
}

export const CONFIG = {
  malam: {
    durasiDetik: 360,
    jamMulai: 22,
    jamSelesai: 28,
    /** Pembeli baru berhenti datang sekian detik sebelum tutup. */
    stopDatangDetik: 30,
  },
  awal: { kas: 100_000, reputasi: 60 },
  biayaOperasional: 8_000,

  pemain: {
    tinggiMata: 1.6,
    jalan: 2.7,
    lari: 4.3,
    radius: 0.25,
    jangkauan: 2.3,
    sensitivitas: 0.0022,
    maksKecil: 3,
  },

  barang: {
    rokok: { nama: 'Rokok Angin Malam', tempat: 'etalase', harga: 24_000, modal: 21_500, besar: false, stokRak: 9, kapasitasRak: 12, dusGudang: 2, isiDus: 12 },
    sampo: { nama: 'Sampo Kinclong sachet', tempat: 'renceng', harga: 1_000, modal: 700, besar: false, stokRak: 9, kapasitasRak: 12, dusGudang: 2, isiDus: 4, renceng: 3 },
    mi: { nama: 'Mi Gaspol', tempat: 'rak belakang', harga: 3_500, modal: 2_900, besar: false, stokRak: 9, kapasitasRak: 12, dusGudang: 2, isiDus: 12 },
    minuman: { nama: 'Teh Adem Ayem', tempat: 'kulkas teras', harga: 5_000, modal: 3_800, besar: false, stokRak: 9, kapasitasRak: 12, dusGudang: 2, isiDus: 12 },
    beras: { nama: 'Beras Cap Kebo Joget', tempat: 'gudang', harga: 68_000, modal: 62_000, besar: true, stokRak: 8, kapasitasRak: 8, dusGudang: 0, isiDus: 0 },
    minyak: { nama: 'Minyak Licin Jaya', tempat: 'rak kanan', harga: 18_000, modal: 16_000, besar: false, stokRak: 8, kapasitasRak: 10, dusGudang: 1, isiDus: 8 },
    kopi: { nama: 'Kopi Cap Begadang', tempat: 'renceng dinding kanan', harga: 2_000, modal: 1_400, besar: false, stokRak: 9, kapasitasRak: 12, dusGudang: 2, isiDus: 4, renceng: 3 },
    telur: { nama: 'Telur 10 butir', tempat: 'rak kanan', harga: 20_000, modal: 17_500, besar: false, stokRak: 9, kapasitasRak: 12, dusGudang: 1, isiDus: 6 },
    botolsampo: { nama: 'Sampo Kinclong botol', tempat: 'rak kanan', harga: 15_000, modal: 12_500, besar: false, stokRak: 8, kapasitasRak: 10, dusGudang: 1, isiDus: 12 },
    deterjen: { nama: 'Deterjen Buih Jos', tempat: 'renceng dinding kanan', harga: 1_500, modal: 1_100, besar: false, stokRak: 9, kapasitasRak: 12, dusGudang: 1, isiDus: 4, renceng: 3 },
    gas: { nama: 'Gas Melon 3 kg', tempat: 'teras', harga: 22_000, modal: 19_500, besar: true, stokRak: 8, kapasitasRak: 9, dusGudang: 0, isiDus: 0 },
    galon: { nama: 'Galon Tirta Segar', tempat: 'teras', harga: 20_000, modal: 17_000, besar: true, stokRak: 8, kapasitasRak: 9, dusGudang: 0, isiDus: 0 },
  } satisfies Record<IdBarang, DataBarang> as Record<IdBarang, DataBarang>,

  dus: {
    /** Lama menahan E untuk menyayat lakban, dan jeda antar barang saat menyusun ke rak (detik). */
    sayatDetik: 1.1,
    jedaSusun: 0.16,
    hargaKardus: 1_500,
    /** Lembar kardus terbanyak dalam sekali bawa, dan lama melipat satu dus. */
    maksKardus: 6,
    lipatDetik: 0.7,
    /** Jam tukang rongsok datang (detik sejak malam mulai) dan lama menunggunya. */
    rongsokDatang: [80, 200, 300],
    rongsokTunggu: 40,
  },

  pembeli: {
    kecepatanJalan: 1.7,
    maksAntre: 5,
    datangPertama: 3,
    /** Jeda antar pembeli (detik): awal malam lalu akhir malam. */
    jedaAwal: [13, 18],
    jedaAkhir: [9, 14],
    /** Peluang satu barang kecil dipesan tiga sekaligus. */
    peluangTiga: 0.45,
    bisaTiga: ['rokok', 'mi', 'minuman', 'sampo', 'kopi', 'deterjen'] as IdBarang[],
    /** Tiap malam sekian barang jadi laris dan lebih sering dipesan. */
    jumlahLaris: 3,
    bobotLaris: 5,
    /** Kesabaran turun lebih lambat saat belum di depan kasir. */
    pengaliAntre: 0.3,
    /** Batas sisa kesabaran untuk mulai mengomel. */
    batasOmelan: [0.55, 0.25],
    peluang: { buru: 0.35, keramas: 0.3, ibu: 0.35 } as Record<TipePembeli, number>,
    tipe: {
      buru: { nama: 'Bapak buru-buru', kesabaran: 42, suara: 'bapak_tua', jumlah: [1, 1], barang: ['rokok', 'mi', 'minuman', 'sampo', 'kopi', 'deterjen', 'telur', 'minyak', 'gas', 'galon', 'beras'] },
      keramas: { nama: 'Mas keramas', kesabaran: 55, suara: 'laki_dewasa', jumlah: [1, 2], barang: ['mi', 'minuman', 'rokok', 'kopi', 'deterjen', 'botolsampo'] },
      ibu: { nama: 'Ibu penawar', kesabaran: 85, suara: 'perempuan_dewasa', jumlah: [2, 3], barang: ['beras', 'rokok', 'minuman', 'mi', 'sampo', 'minyak', 'telur', 'kopi', 'deterjen', 'botolsampo', 'gas', 'galon'] },
    } as Record<TipePembeli, { nama: string; kesabaran: number; suara: JenisSuara; jumlah: [number, number]; barang: IdBarang[] }>,
  },

  /** Perubahan sisa kesabaran (0..1) saat menenangkan bapak buru-buru. */
  tenangkan: { baik: 0.4, biasa: 0.15, buruk: -0.15 },

  /** Akibat ucapan pemain (suara atau tombol 1 sampai 4). */
  jawaban: {
    sabar: 0.25,
    ada: 0.08,
    habis: -0.1,
    makasihReputasi: 1,
    /** Lama "makasih" masih berlaku setelah pembeli selesai (detik). */
    makasihDetik: 6,
    batalHabisReputasi: -3,
    salahTeriakMaling: -5,
    jedaWarga: 40,
    jumlahWarga: 2,
    jarakDengar: 7,
  },

  jalan: {
    /** Peluang pembeli datang naik kendaraan, dan batas menunggunya sebelum ia muncul berjalan kaki (detik). */
    peluangMampir: 0.45,
    batasTunggu: 25,
    maksKendaraan: 7,
    jedaKendaraan: [1.4, 5] as [number, number],
    /** Suara jalan dikalikan ini selama ada yang bicara, supaya pesanan tetap terdengar. */
    redamSaatBicara: 0.22,
    volumeKlakson: 0.5,
    seringKlakson: 0.35,
  },

  tawar: {
    maksPutaran: 3,
    tawaranAwal: [0.8, 0.88],
    batasTerima: [0.9, 0.98],
    peluangTerimaHargaPas: 0.55,
  },

  uang: {
    pembulatan: 500,
    pecahan: [500, 1_000, 2_000, 5_000, 10_000, 20_000, 50_000],
    lembarBayar: [5_000, 10_000, 20_000, 50_000, 100_000],
    peluangUangPas: 0.12,
  },

  reputasi: {
    maks: 100,
    puas: 2,
    bonusCepat: 2,
    batasCepat: 0.5,
    pergiMarah: -10,
    batalTawar: -3,
    kembalianKurang: -6,
  },

  suara: { volumeAwal: 0.8, volumeSaatBicara: 0.2, pitch: [0.95, 1.05] },
};

export const SEMUA_BARANG = Object.keys(CONFIG.barang) as IdBarang[];
export const SEMUA_TIPE = Object.keys(CONFIG.pembeli.tipe) as TipePembeli[];
