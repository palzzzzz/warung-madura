"""Membuat suara sementara dari suara/naskah.csv memakai Piper (offline).

Hanya untuk warga dan tukang rongsok. Tokoh lain memakai rekaman ElevenLabs (alat/suara/pasang.py), supaya satu tokoh tidak punya dua suara.

Pakai: python alat/buat_suara_sementara.py <model.onnx> [id ...]
Butuh: pip install piper-tts pyworld-prebuilt lameenc numpy
File yang sudah ada tidak ditimpa kecuali id-nya disebut, jadi rekaman asli aman.
"""
import csv, pathlib, sys
from concurrent.futures import ThreadPoolExecutor
import lameenc, numpy as np, pyworld as pw
from piper import PiperVoice, SynthesisConfig

AKAR = pathlib.Path(__file__).resolve().parent.parent
# (nada rata-rata Hz, pengali ukuran rongga suara, tempo, lebar intonasi)
GAYA = {
    'perempuan_dewasa': (225, 1.03, 1.0, 1.25),
    'laki_dewasa': (128, 0.86, 1.0, 1.2),
    'bapak_tua': (104, 0.81, 0.92, 1.35),
    'anak': (310, 1.2, 1.0, 1.3),
    'pemain': (145, 0.89, 1.0, 1.2),
}

def ubah(x, sr, gaya):
    nada, rongga, _, lebar = gaya
    f0, t = pw.harvest(x, sr, f0_floor=70, f0_ceil=500)
    sp, ap = pw.cheaptrick(x, f0, t, sr), pw.d4c(x, f0, t, sr)
    v = f0 > 0
    if v.any():
        m = np.exp(np.log(f0[v]).mean())
        f0[v] = nada * (f0[v] / m) ** lebar
    n = sp.shape[1]
    asal = np.clip(np.arange(n) / rongga, 0, n - 1)
    k = asal.astype(int); k2 = np.minimum(k + 1, n - 1); f = asal - k
    sp = np.ascontiguousarray(np.exp(np.log(sp[:, k]) * (1 - f) + np.log(sp[:, k2]) * f))
    ap = np.ascontiguousarray(ap[:, k] * (1 - f) + ap[:, k2] * f)
    return pw.synthesize(f0, sp, ap, sr)

def main():
    suara, pilih = PiperVoice.load(sys.argv[1]), set(sys.argv[2:])
    tujuan = AKAR / 'public' / 'suara'
    tujuan.mkdir(parents=True, exist_ok=True)
    baris = [b for b in csv.DictReader(open(AKAR / 'suara' / 'naskah.csv', encoding='utf-8-sig'))
             if b['tipe_pembeli'] == 'warga' and b['jenis_suara'] and (b['id'] in pilih or (not pilih and not (tujuan / f"{b['id']}.mp3").exists()))]
    def satu(b):
        gaya = GAYA[b['jenis_suara']]
        c = SynthesisConfig(length_scale=gaya[2], noise_scale=0.6, noise_w_scale=0.5)
        x = np.concatenate([p.audio_float_array for p in suara.synthesize(b['teks'], c)]).astype(np.float64)
        sr = suara.config.sample_rate
        y = ubah(x, sr, gaya)
        isi = np.nonzero(np.abs(y) > 0.01 * np.abs(y).max())[0]
        y = y[max(0, isi[0] - 400): isi[-1] + 1500]
        y = np.tanh(y / np.sqrt((y ** 2).mean()) * 0.17) * 0.95   # samakan kekerasan
        e = lameenc.Encoder(); e.set_bit_rate(48); e.set_in_sample_rate(sr); e.set_channels(1); e.set_quality(2); e.silence()
        (tujuan / f"{b['id']}.mp3").write_bytes(bytes(e.encode((y * 32767).astype(np.int16).tobytes()) + e.flush()))
        f0, _ = pw.harvest(y.astype(np.float64), sr, f0_floor=70, f0_ceil=500)
        return b['jenis_suara'], len(y) / sr, float(np.median(f0[f0 > 0]))
    with ThreadPoolExecutor(3) as ex:
        hasil = list(ex.map(satu, baris))
    for j in sorted({h[0] for h in hasil}):
        k = [h for h in hasil if h[0] == j]
        print(f"{j}: {len(k)} kalimat, rata-rata {sum(h[1] for h in k)/len(k):.1f} detik, nada tengah {np.median([h[2] for h in k]):.0f} Hz")
main()
