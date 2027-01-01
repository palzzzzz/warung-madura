/** Mutu gambar dipilih sekali saat halaman dibuka; menggantinya memuat ulang halaman. */
/** `ultra` menyesuaikan resolusinya dengan laptop; `ultra-tajam` selalu resolusi penuh. */
export type Mutu = 'ringan' | 'ultra' | 'ultra-tajam';
const KUNCI = 'warung.mutu';
const minta = new URLSearchParams(location.search).get('mutu') ?? localStorage.getItem(KUNCI);
export const MUTU: Mutu = minta === 'ultra' || minta === 'ultra-tajam' ? minta : 'ringan';
export const ULTRA = MUTU !== 'ringan', TAJAM = MUTU === 'ultra-tajam';
export function gantiMutu(m: Mutu) {
  localStorage.setItem(KUNCI, m);
  const u = new URL(location.href);
  u.searchParams.delete('mutu');
  location.href = u.href;
}
