/** Mutu gambar dipilih sekali saat halaman dibuka; menggantinya memuat ulang halaman. */
export type Mutu = 'ringan' | 'ultra';
const KUNCI = 'warung.mutu';
const minta = new URLSearchParams(location.search).get('mutu') ?? localStorage.getItem(KUNCI);
export const ULTRA = minta === 'ultra';
export function gantiMutu(m: Mutu) {
  localStorage.setItem(KUNCI, m);
  const u = new URL(location.href);
  u.searchParams.delete('mutu');
  location.href = u.href;
}
