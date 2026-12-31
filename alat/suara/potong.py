"""Mencocokkan transkrip dengan naskah lalu memotong tiap kalimat.
Pakai: python alat/suara/potong.py <transkrip.json> <laporan.json>
Batas potong dicari dari posisi kata, lalu digeser ke titik paling sunyi di antara dua kalimat."""
import sys, os, csv, json, re, math
import av, numpy as np

HZ, TARGET, PUNCAK = 44100, -18.0, 10 ** (-1 / 20)
# Awal kalimat yang ditentukan dengan melihat gelombang, karena jedanya tertutup desis.
TANGAN = {'mas_keramas_02': 64.12}
MENTAH, KELUAR = 'suara/mentah', 'suara/potongan'
ANGKA = {'1': 'satu', '2': 'dua', '3': 'tiga', '8': 'delapan', '10': 'sepuluh', '13': 'tigabelas', '20': 'duapuluh', '24': 'duaempat', '1987': 'seribusembilan'}
polos = lambda s: re.sub(r'[^a-z0-9]', '', re.sub(r'\d+', lambda m: ANGKA.get(m[0], m[0]), s.lower()))

def baca(f):
    with av.open(f) as c:
        r = av.AudioResampler('fltp', 'mono', HZ)
        p = [x.to_ndarray()[0] for k in c.decode(audio=0) for x in r.resample(k)]
        p += [x.to_ndarray()[0] for x in r.resample(None)]
    return np.concatenate(p).astype(np.float64)

def tulis(f, x):
    with av.open(f, 'w', format='mp3') as c:
        s = c.add_stream('libmp3lame', rate=HZ); k = s.codec_context; k.bit_rate = 48000; k.layout = 'mono'; k.format = 's16p'
        b = (np.clip(x, -1, 1) * 32767).astype(np.int16)[None]
        fr = av.AudioFrame.from_ndarray(b, format='s16p', layout='mono'); fr.sample_rate = HZ; fr.pts = 0
        for p in s.encode(fr): c.mux(p)
        for p in s.encode(None): c.mux(p)

def pas(kal, teks):
    """Jarak edit terkecil antara kalimat dan potongan mana pun di teks. Hasil: (kemiripan, awal, akhir)."""
    n = len(teks); d = [0] * (n + 1); a = list(range(n + 1))
    for i, c in enumerate(kal, 1):
        e, b = [i], [0]
        for j in range(1, n + 1):
            v, w = min((d[j - 1] + (c != teks[j - 1]), a[j - 1]), (d[j] + 1, a[j]), (e[j - 1] + 1, b[j - 1]))
            e.append(v); b.append(w)
        d, a = e, b
    j = min(range(n + 1), key=d.__getitem__)
    return 1 - d[j] / len(kal), a[j], j

def keras(x):
    """Kekerasan rata-rata berbobot K (BS.1770) dengan gerbang, dalam LUFS."""
    X = np.fft.rfft(x, len(x) + 4096); w = np.exp(-2j * np.pi * np.fft.rfftfreq(len(x) + 4096))
    def biq(f0, G, Q, rak):
        K = math.tan(math.pi * f0 / HZ); V = 10 ** (G / 20); Vb = V ** 0.4996667741545416; a0 = 1 + K / Q + K * K
        b = [(V + Vb * K / Q + K * K) / a0, 2 * (K * K - V) / a0, (V - Vb * K / Q + K * K) / a0] if rak else [1, -2, 1]
        return (b[0] + b[1] * w + b[2] * w * w) / (1 + 2 * (K * K - 1) / a0 * w + (1 - K / Q + K * K) / a0 * w * w)
    y = np.fft.irfft(X * biq(1681.974, 3.99984, 0.7071752, 1) * biq(38.13547, 0, 0.5003270, 0))[:len(x)]
    n, h = int(.4 * HZ), int(.1 * HZ); y = np.pad(y, (0, max(0, n - len(y))))
    P = np.array([np.mean(y[i:i + n] ** 2) for i in range(0, len(y) - n + 1, h)]) + 1e-12
    P = P[P > 10 ** ((-70 + .691) / 10)]
    if not len(P): return -99
    return -.691 + 10 * math.log10(np.mean(P[P > np.mean(P) * .1]))

def tingkat(x):
    """dB per 10 ms, diratakan 30 ms."""
    h = HZ // 100; m = len(x) // h
    e = np.mean(x[:m * h].reshape(m, h) ** 2, 1)
    return 10 * np.log10(np.convolve(e, np.ones(3) / 3, 'same') + 1e-10)

def belah(E, a, b, sunyi):
    """Titik potong di antara dua kalimat: tengah jeda terpanjang, atau titik paling pelan kalau rapat."""
    a, b = min(a, b), max(a, b)
    # Waktu kata bisa meleset, jadi jendela dilebarkan. Jeda panjang menang atas jeda pendek di tengah kata (misalnya "keru-puk").
    i, j = max(0, int((a - .5) * 100)), min(len(E), int((b + .5) * 100) + 1); s = E[i:j]
    baik, k = (-9, 0, 0), 0
    while k < len(s):
        m = k
        while m < len(s) and s[m] < sunyi: m += 1
        if m - k >= 5:
            t = (i + (k + m) / 2) / 100; jauh = max(0, a - t, t - b)
            baik = max(baik, ((m - k) / 100 - .45 * jauh, t, (m - k) / 100))
        k = m + 1
    if baik[0] > -.1: return baik[1], baik[2], 0.0
    i = max(0, int((a - .15) * 100)); s = E[i:max(i + 1, int((b + .15) * 100))]
    k = int(np.argmin(s)); return (i + k) / 100, 0.0, float(s[k])

def utama():
    T = json.load(open(sys.argv[1], encoding='utf8')); N = list(csv.DictReader(open('suara/naskah-suara.csv', encoding='utf8')))
    os.makedirs(KELUAR, exist_ok=True); L, ada = {'file': {}, 'potongan': [], 'hilang': []}, {}
    for f, seg in T.items():
        W = [w for s in seg for w in s['w'] if polos(w[2])]
        teks = ''.join(polos(w[2]) for w in W); milik = [i for i, w in enumerate(W) for _ in polos(w[2])]
        calon = []
        for r in N:
            m, a, b = pas(polos(r['teks']), teks)
            if m >= .55: calon.append((m, a, b, r))
        terima = []
        for c in sorted(calon, key=lambda c: -c[0]):
            if all(min(c[2], d[2]) - max(c[1], d[1]) < .3 * (c[2] - c[1]) for d in terima): terima.append(c)
        # Kata di tepi hanya ikut kalau minimal separuh hurufnya cocok.
        def rapi(m, a, b, r):
            while a < b and sum(milik[k] == milik[a] for k in range(a, b)) * 2 < milik.count(milik[a]): a += 1
            while b > a and sum(milik[k] == milik[b - 1] for k in range(a, b)) * 2 < milik.count(milik[b - 1]): b -= 1
            return m, a, b, r
        terima = sorted((rapi(*c) for c in terima), key=lambda c: c[1])
        x = baca(f'{MENTAH}/{f}'); E = tingkat(x); bicara = np.percentile(E, 85); dasar = np.percentile(E, 4); sunyi = max(bicara - 32, min(dasar + 7, bicara - 14))
        L['file'][f] = {'detik': len(x) / HZ, 'tokoh': {}, 'sisa': []}
        waktu = [(W[milik[a]][0], W[milik[b - 1]][1]) for _, a, b, _ in terima]
        # Kata asing beruntun (misalnya judul naskah yang ikut terbaca) dibuang, tidak menempel ke kalimat tetangganya.
        kata = [(milik[a], milik[b - 1]) for _, a, b, _ in terima]; mulai, akhir = [], []
        for i in range(len(terima) + 1):
            u = kata[i - 1][1] + 1 if i else 0; v = kata[i][0] if i < len(terima) else len(W); asing = v - u >= 4
            kiri = (0.0, 9, -99) if i == 0 and not asing else None; kanan = (len(x) / HZ, 9, -99) if i == len(terima) and not asing else None
            if asing: k1 = belah(E, W[u - 1][1], W[u][0], sunyi) if i else None; k2 = belah(E, W[v - 1][1], W[v][0], sunyi) if i < len(terima) else None
            else: k1 = k2 = kiri or kanan or belah(E, waktu[i - 1][1], waktu[i][0], sunyi)
            if i: akhir.append(k1)
            if i < len(terima): mulai.append(k2)
        for i, (_, _, _, r) in enumerate(terima):
            if r['id'] in TANGAN: mulai[i] = akhir[i - 1] = (TANGAN[r['id']], 9, 0)
        for i, (m, a, b, r) in enumerate(terima):
            t0, t1 = mulai[i][0], akhir[i][0]
            isi = np.nonzero(E[int(t0 * 100):int(t1 * 100)] > max(bicara - 38, min(dasar + 7, bicara - 14)))[0]
            p, q = max(t0, t0 + isi[0] / 100 - .05), min(t1, t0 + isi[-1] / 100 + .12)
            y = x[int(p * HZ):int(q * HZ)].copy(); g = 10 ** ((TARGET - keras(y)) / 20); y *= g
            lewat = np.abs(y) > .7; y[lewat] = np.sign(y[lewat]) * (.7 + (PUNCAK - .7) * np.tanh((np.abs(y[lewat]) - .7) / (PUNCAK - .7)))
            k = int(.006 * HZ); y[:k] *= np.linspace(0, 1, k); y[-k:] *= np.linspace(1, 0, k)
            nama = r['id']; dobel = nama in ada
            if dobel: nama += '_ulang'
            ada[r['id']] = 1; tulis(f'{KELUAR}/{nama}.mp3', y)
            L['file'][f]['tokoh'][r['tokoh']] = L['file'][f]['tokoh'].get(r['tokoh'], 0) + 1
            rapat = [s for s, bb in (('awal', mulai[i]), ('akhir', akhir[i])) if bb[1] < .05]
            L['potongan'].append({**r, 'id': nama, 'file': f, 'a': round(p, 2), 'b': round(q, 2), 'mirip': round(m, 3), 'dengar': ''.join(w[2] for w in W[milik[a]:milik[b - 1] + 1]).strip(), 'rapat': rapat, 'dobel': dobel})
        dipakai = {milik[k] for _, a, b, _ in terima for k in range(a, b)}
        L['file'][f]['sisa'] = [(round(W[i][0], 1), W[i][2].strip()) for i in range(len(W)) if i not in dipakai]
    L['hilang'] = [r for r in N if r['id'] not in ada]
    json.dump(L, open(sys.argv[2], 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    for f, v in L['file'].items(): print(f[31:52], f"{v['detik']:.1f}s", v['tokoh'], 'SISA:', v['sisa'])
    print('potongan', len(L['potongan']), 'hilang', len(L['hilang'])); [print('  HILANG', r['id'], r['teks']) for r in L['hilang']]
    for p in L['potongan']:
        if p['mirip'] < .9 or p['rapat'] or p['dobel'] or not .7 < p['b'] - p['a'] < 7: print(p['id'], p['a'], p['b'], p['mirip'], p['rapat'], 'DOBEL' if p['dobel'] else '', '|', p['teks'], '|', p['dengar'])

if __name__ == '__main__': utama()
