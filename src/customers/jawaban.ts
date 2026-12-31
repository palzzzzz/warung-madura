/** Maksud ucapan pemain, dari pengenalan suara maupun tombol 1 sampai 4. */
export type Maksud = 'sabar' | 'habis' | 'ada' | 'berapa' | 'pas' | 'makasih' | 'maling';

// Urutan penting: "nggak ada" berarti habis, jadi diperiksa sebelum "ada".
const TIDAK = '(?:enggak|nggak|ngga|gak|ga|tidak|tak|kagak|ndak)';
const POLA: [Maksud, RegExp][] = [
  ['maling', /\b(?:maling|pencuri|rampok)\b/],
  ['pas', new RegExp(`\\b${TIDAK} (?:bisa|boleh|dapat) (?:di)?(?:kurang|kurangi|kurangin|tawar|turun)\\b|\\bharga pas\\b`)],
  ['habis', new RegExp(`\\b(?:habis|abis|kosong)\\b|\\b${TIDAK} ada\\b`)],
  ['makasih', /\b(?:makasih|makasi|terima kasih|terimakasih|trims)\b/],
  ['sabar', /\b(?:sabar|sebentar|bentar|tunggu)\b/],
  ['berapa', /\bberapa\b/],
  ['ada', /\bada\b/],
];
export function kenaliMaksud(ucapan: string): Maksud | null {
  const s = ucapan.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  return POLA.find(([, p]) => p.test(s))?.[0] ?? null;
}

export const TEKS_MAKSUD: Record<Maksud, string> = {
  sabar: '"Sabar ya, sebentar lagi."', habis: '"Maaf, barangnya habis."', ada: '"Ada, saya ambilkan dulu."', berapa: '"Tadi pesan apa saja?"',
  pas: '"Nggak bisa kurang."', makasih: '"Makasih ya, datang lagi!"', maling: '"MALING!" (panggil warga)',
};
/** Empat jawaban yang paling masuk akal untuk keadaan sekarang; "maling" selalu tersedia. */
export function pilihanJawaban(k: { menawar: boolean; baruBeli: boolean; kurangBarang: boolean; sudahSabar: boolean }): Maksud[] {
  const d: Maksud[] = [];
  if (k.menawar) d.push('pas');
  if (k.baruBeli) d.push('makasih');
  if (!k.sudahSabar) d.push('sabar');
  if (k.kurangBarang) d.push('habis', 'ada');
  d.push('berapa', 'sabar', 'makasih', 'pas');
  return [...new Set(d)].slice(0, 3).concat('maling');
}
