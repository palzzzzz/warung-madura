"""Bangunan seberang jalan -> public/aset/bangunan.glb. Setiap unit 4,2 m; z+ menghadap jalan, z = 0 bidang muka.
Cahayanya dihitung di sini dan disimpan sebagai warna titik, jadi game tidak perlu menambah lampu."""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from dasar import *
bersihkan()
def kotak_ringan(s, x0, x1, y0, y1, z0, z1, reg='w_putih', bulat=.006, **k):
    """Dilihat dari seberang jalan, benda kecil tidak perlu sudut tumpul."""
    kecil = min(x1 - x0, y1 - y0, z1 - z0) < .09; return KOTAK(s, x0, x1, y0, y1, z0, z1, reg, 0 if kecil else bulat, ruas=1, **k)
KOTAK, Bentuk.kotak = Bentuk.kotak, kotak_ringan
L = 2.1; TINGGI = 5.3; D = -3.0
r = np.random.default_rng(11)
ARAH = np.array([.25, .8, .55]); ARAH /= np.linalg.norm(ARAH)
def terang(lampu, papan=True):
    """Lampu hangat di dalam, limpahan papan nama di muka, dan bayangan lembut di sudut lantai."""
    def f(p, n):
        d = np.asarray(lampu) - p; j = np.linalg.norm(d) + 1e-6; w = np.array([.30, .32, .42]) * (.75 + .35 * max(0, n @ ARAH))
        if p[2] < .35 and p[1] < 2.8: w = np.array([.42, .38, .34]); w = w + np.array([1.0, .84, .58]) * (.3 + .7 * max(0, n @ d / j)) * 2.4 / (1 + .75 * j * j) * 1.5
        elif papan: w = w + np.array([.62, .52, .38]) * math.exp(-((p[1] - 2.9) ** 2) / 1.6)
        return w * (.72 + .28 * min(1, max(0, p[1]) / .5))
    return f
def kaleng(b, x, y, z, t, j, reg): b.putar([(0, 0), (j, 0), (j, t), (0, t)], reg, 10, (x, y, z))
def ban(b, c, R, q, sumbu='z', reg='w_hitam', n=16, m=7):
    def f(u, v):
        a, e = 2 * math.pi * u, 2 * math.pi * v; k = R + q * math.cos(e); p = (k * math.cos(a), k * math.sin(a), q * math.sin(e))
        return tuple(np.add(c, p if sumbu == 'z' else (p[0], p[2], p[1]) if sumbu == 'y' else (p[2], p[1], p[0])))
    b.kisi(n, m, f, reg, balik=sumbu != 'z')
def rangka(b, tembok, papan, warna, dalam='w_krem', pintu=(-1.95, 1.95), kanopi=True, jendela=True):
    """Ruang terbuka ke jalan, lantai dua berjendela, papan nama menonjol, dan kanopi."""
    x0, x1 = pintu
    b.kotak(-L, L, -.02, .03, D, .1, 'w_logam', 0); b.kotak(-L, L, 0, 2.75, D - .08, D, dalam, 0); b.kotak(-L, L, 2.7, 2.78, D, 0, 'w_putih', 0)
    b.kotak(-L, x0, 0, 2.75, D, 0, dalam, 0, sisi={'z+': tembok}); b.kotak(x1, L, 0, 2.75, D, 0, dalam, 0, sisi={'z+': tembok}); b.kotak(-L, L, 2.75, TINGGI, D, 0, tembok, 0); b.kotak(-L, L, TINGGI, TINGGI + .12, D - .1, .14, 'w_logam', .02)
    for x in (x0 - .04, x1 - .06): b.kotak(x, x + .1, 0, 2.75, -.06, .07, tembok, .015)
    if jendela:
        for x in (-1.45, .35):
            b.kotak(x, x + 1.1, 3.85, 4.85, -.02, .07, 'w_coklat', .015); nyala = r.random() < .6
            for k in (0, 1): b.kotak(x + .07 + k * .51, x + .52 + k * .51, 3.93, 4.77, .02, .08, 'w_kuning' if nyala else 'w_biru_tua', .004, **(dict(mat='nyala') if nyala else {}))
            b.kotak(x - .08, x + 1.18, 3.76, 3.84, 0, .2, 'w_putih', .015)
    if papan:
        b.kotak(-1.95, 1.95, 2.86, 3.66, .03, .22, 'w_logam', .02); b.kotak(-1.9, 1.9, 2.9, 3.62, .222, .23, 'w_hitam', 0, sisi={'z+': papan}, mat='nyala')
        for x in (-1.2, 0, 1.2): b.tabung((x, 3.66, .1), (x, 3.84, .5), .012, 'w_hitam', 6); b.bola((x, 3.82, .52), (.07, .05, .07), 'w_kuning', 8, 5, mat='nyala')
    if kanopi:
        for bal in (False, True): b.kisi(28, 2, lambda u, v: (-1.98 + 3.96 * u, 2.46 + v * .32 + .018 * math.sin(u * 2 * math.pi * 14), 1.25 - v * 1.2), warna, balik=bal)
        for x in (-1.9, 1.9): b.tabung((x, 0, 1.18), (x, 2.48, 1.18), .028, 'w_logam', 8)
    b.tabung((0, 2.7, -1.3), (0, 2.5, -1.3), .008, 'w_hitam', 5); b.tabung((-.5, 2.49, -1.3), (.5, 2.49, -1.3), .03, 'w_putih', 8, mat='nyala')
K = lambda *a, reg='w_coklat', **k: a[0].kotak(*a[1:], reg, k.pop('bulat', .01), **k)
def lemari_alat(b, x, z):
    b.kotak(x, x + .62, .08, .95, z, z + .42, 'w_merah', .02); [b.kotak(x + .03, x + .59, .14 + i * .2, .3 + i * .2, z + .42, z + .435, 'w_merah', .006) for i in range(4)]; [b.kotak(x + .2, x + .42, .24 + i * .2, .26 + i * .2, z + .435, z + .455, 'w_krom', .004) for i in range(4)]
def kompresor(b, x, z, reg='w_oranye'):
    b.tabung((x - .38, .42, z), (x + .38, .42, z), .19, reg, 14); [b.bola((x + s * .38, .42, z), (.08, .19, .19), reg, 12, 8) for s in (-1, 1)]; b.kotak(x - .2, x + .16, .62, .82, z - .11, z + .11, 'w_hitam', .02); kaleng(b, x + .22, .6, z, .16, .07, 'w_krom'); [ban(b, (x + .26, .13, z + s * .22), .1, .03) for s in (-1, 1)]; [b.tabung((x - .3, 0, z + s * .15), (x - .3, .3, z + s * .15), .015, 'w_hitam', 5) for s in (-1, 1)]
    q = [(x - .2 - .1 * i, .06 + .3 * math.exp(-i), z + .3 + .16 * math.sin(i * 1.3)) for i in range(7)]; [b.tabung(q[i], q[i + 1], .014, 'w_merah', 5) for i in range(6)]
def kunci(b, x, y, z, t): b.kotak(x - .012, x + .012, y, y + t, z, z + .012, 'w_krom', .003); b.kotak(x - .03, x + .03, y + t, y + t + .045, z, z + .012, 'w_krom', .004)
def bangku(b, x0, x1, z, y=.42): b.kotak(x0, x1, y, y + .045, z - .15, z + .15, 'w_coklat', .012); [b.kotak(x - .025, x + .025, 0, y, z + s * .1 - .025, z + s * .1 + .025, 'w_coklat', .004) for x in (x0 + .1, x1 - .1) for s in (-1, 1)]

# ---------- Bengkel Bang Ucok: motor terbongkar di atas dongkrak, ban bergantung ----------
b = Bentuk(); rangka(b, 'w_logam', 'papan_bengkel', 'w_oranye')
b.kotak(-1.85, -.1, 1.15, 2.2, D + .01, D + .05, 'w_hijau', .01); [kunci(b, -1.7 + i * .17, 1.3 + .06 * (i % 3), D + .055, .34 + .05 * (i % 4)) for i in range(9)]; b.tabung((-1.6, 2.05, D + .08), (-1.2, 2.05, D + .08), .02, 'w_merah', 6); b.tabung((-.9, 2.05, D + .08), (-.45, 2.05, D + .08), .025, 'w_kuning', 6)
b.kotak(-1.85, -.3, .78, .84, D, D + .55, 'w_coklat', .01); [b.kotak(x, x + .06, 0, .78, z, z + .06, 'w_coklat', .005) for x in (-1.82, -.4) for z in (D + .02, D + .45)]; b.kotak(-1.5, -1.3, .84, .98, D + .2, D + .4, 'w_biru', .02); [kaleng(b, -1.05 + i * .16, .84, D + .25, .2, .055, ('w_merah', 'w_kuning', 'w_hijau', 'w_biru')[i]) for i in range(4)]
lemari_alat(b, .1, D + .05); [b.kotak(.9, 1.85, y, y + .03, D + .02, D + .32, 'w_logam', .004) for y in (.5, .95, 1.4, 1.85)]; [kaleng(b, .98 + i * .16, y + .03, D + .17, .22, .055, ('w_kuning', 'w_merah', 'w_putih', 'w_biru', 'w_hijau')[(i + k) % 5]) for k, y in enumerate((.5, .95, 1.4)) for i in range(6)]
b.tabung((-1.85, 2.36, -.35), (1.85, 2.36, -.35), .022, 'w_krom', 8); [(ban(b, (x, 1.98, -.35), .24, .055, 'x' if i % 3 else 'z'), b.tabung((x, 2.36, -.35), (x, 2.25, -.35), .008, 'w_tali', 5)) for i, x in enumerate((-1.6, -1.15, -.75, .8, 1.2, 1.6))]
[ban(b, (1.45, .07 + i * .13, -.75), .23, .065, 'y') for i in range(4)]; kompresor(b, -1.35, -1.5)
def motor_bongkar(b, x, y, z):
    """Motor tanpa bodi: rangka pipa, mesin terbuka, roda belakang dilepas."""
    q = lambda *p: (x + p[0], y + p[1], z + p[2])
    for a, c, j in (((.45, .95, 0), (.0, .6, 0), .03), ((.0, .6, 0), (-.65, .75, 0), .026), ((.42, .85, 0), (.05, .3, 0), .024), ((.05, .3, 0), (-.35, .35, 0), .024), ((-.35, .35, 0), (-.3, .66, 0), .022)): b.tabung(q(*a), q(*c), j, 'w_merah', 8)
    for s in (-1, 1): b.tabung(q(.46, .98, s * .07), q(.68, .28, s * .07), .02, 'w_krom', 8); b.tabung(q(-.2, .36, s * .1), q(-.68, .3, s * .1), .02, 'w_hitam', 6); b.tabung(q(-.66, .3, s * .11), q(-.55, .72, s * .11), .022, 'w_kuning', 8)
    b.tabung(q(.42, 1.08, -.32), q(.42, 1.08, .32), .016, 'w_hitam', 8); b.kotak(x - .16, x + .16, y + .24, y + .46, z - .11, z + .11, 'w_logam', .03); [b.kotak(x + .02, x + .2, y + .46 + i * .025, y + .475 + i * .025, z - .08, z + .08, 'w_krom', .003) for i in range(6)]; b.tabung(q(-.05, .34, .11), q(-.05, .34, .14), .09, 'w_krom', 12)
    ban(b, q(.68, .28, 0), .24, .04); b.tabung(q(.68, .28, -.05), q(.68, .28, .05), .05, 'w_krom', 10); [b.tabung(q(.68, .28, 0), q(.68 + .22 * math.cos(a), .28 + .22 * math.sin(a), 0), .008, 'w_krom', 4) for a in np.linspace(0, 2 * math.pi, 9)[:-1]]
    b.kotak(x - .3, x + .15, y - .02, y + .24, z - .16, z + .16, 'w_biru_tua', .02)
motor_bongkar(b, .15, .1, -.55); b.kotak(-.75, .0, .031, .036, .0, .5, 'w_biru', 0)
for i in range(11): kaleng(b, -.7 + r.random() * .62, .036, .06 + r.random() * .38, .02 + .03 * r.random(), .02 + .025 * r.random(), ('w_krom', 'w_logam', 'w_emas')[i % 3])
ban(b, (-1.1, .08, .15), .23, .05, 'y'); kaleng(b, -.45, .03, -.35, .1, .16, 'w_hitam'); b.jadi('bengkel', terang((0, 2.4, -.9)))

# ---------- Warkop Melek ----------
b = Bentuk(); rangka(b, 'w_krem', 'papan_warkop', 'w_hijau', 'w_kuning')
b.kotak(-1.8, .9, .05, .92, -1.55, -1.15, 'w_hijau', .015); b.kotak(-1.88, .98, .92, .98, -1.65, -1.05, 'w_coklat', .012); [b.kotak(-1.72 + i * .52, -1.28 + i * .52, .16, .8, -1.15, -1.135, 'w_krem', .008) for i in range(5)]
for i in range(4): kaleng(b, -1.62 + i * .27, .98, -1.35, .24, .09, 'w_es'); kaleng(b, -1.62 + i * .27, 1.0, -1.35, .16, .078, ('w_kuning', 'w_coklat', 'w_oranye', 'w_putih')[i]); kaleng(b, -1.62 + i * .27, 1.22, -1.35, .035, .094, 'w_merah')
b.kotak(.25, .85, .98, 1.08, -1.55, -1.2, 'w_logam', .015); kaleng(b, .4, 1.08, -1.38, .17, .1, 'w_krom'); b.tabung((.5, 1.2, -1.38), (.6, 1.3, -1.38), .02, 'w_krom', 6); kaleng(b, .7, 1.08, -1.38, .1, .12, 'w_hitam'); [kaleng(b, -.42 + i * .13, .98, -1.2, .1, .036, 'w_putih') for i in range(4)]
[b.kotak(-1.8, .8, y, y + .035, D, D + .28, 'w_coklat', .005) for y in (1.35, 1.8)]; [kaleng(b, -1.68 + i * .2, y + .035, D + .15, .2 + .05 * (i % 2), .06, ('w_merah', 'w_putih', 'w_hijau', 'w_oranye', 'w_biru')[(i * 2 + k) % 5]) for k, y in enumerate((1.35, 1.8)) for i in range(12)]
b.kotak(1.1, 1.8, 1.05, 1.95, D + .01, D + .04, 'menu', .004, sisi={'z+': 'menu'}); b.kotak(1.02, 1.88, .05, .95, D + .02, D + .5, 'w_putih', .02); kaleng(b, 1.3, .95, D + .25, .34, .1, 'w_merah'); kaleng(b, 1.62, .95, D + .25, .2, .13, 'w_biru')
b.tabung((-1.75, 2.3, -.95), (.9, 2.3, -.95), .01, 'w_krom', 6)
for i in range(9): [b.kotak(-1.66 + i * .29, -1.56 + i * .29, 2.27 - (k + 1) * .15, 2.27 - k * .15 - .008, -.955, -.945, ('w_coklat', 'w_merah', 'w_biru')[i % 3], .002) for k in range(3)]
b.kotak(-1.55, 1.15, .7, .745, .15, .7, 'w_coklat', .012); [b.kotak(x - .03, x + .03, 0, .7, z - .03, z + .03, 'w_coklat', .005) for x in (-1.4, 1.0) for z in (.23, .62)]; bangku(b, -1.55, 1.15, -.15); bangku(b, -1.55, 1.15, 1.0)
for x, z in ((-1.1, .4), (-.2, .5), (.7, .35)): b.putar([(0, 0), (.06, 0), (.065, .008), (0, .01)], 'w_putih', 10, (x, .745, z)); b.putar([(0, .01), (.032, .01), (.036, .09), (0, .085)], 'w_putih', 10, (x, .745, z))
b.putar([(0, 0), (.13, 0), (.15, .04), (0, .035)], 'w_biru', 12, (.25, .745, .42)); [b.bola((.25 + .06 * math.cos(i * 1.3), .81, .42 + .06 * math.sin(i * 1.3)), (.05, .03, .035), 'w_oranye', 7, 5) for i in range(5)]; b.jadi('warkop', terang((0, 2.4, -.7)))

# ---------- Konter pulsa ----------
b = Bentuk(); rangka(b, 'w_putih', 'papan_pulsa', 'w_merah', 'w_es')
b.kotak(-1.6, 1.2, .04, .5, -1.0, -.5, 'w_merah', .015); b.kotak(-1.6, 1.2, .5, .55, -1.0, -.5, 'w_putih', .004); [b.kotak(x, x + .02, .55, .98, z, z + .02, 'w_krom', .003) for x in (-1.6, -.2, 1.18) for z in (-1.0, -.52)]; b.kotak(-1.63, 1.23, .98, 1.01, -1.03, -.47, 'w_es', .004)
def hape(b, x, y, z, s=1.0): b.kotak(x - .04 * s, x + .04 * s, y, y + .15 * s, z, z + .012, 'w_hitam', .004); b.kotak(x - .035 * s, x + .035 * s, y + .008 * s, y + .142 * s, z + .012, z + .014, 'hp', 0, sisi={'z+': 'hp'}, mat='nyala')
[hape(b, -1.45 + i * .235, .57, -.72 - .16 * k) for k in range(2) for i in range(12)]; [b.kotak(-1.85, 1.85, y, y + .02, D + .01, D + .14, 'w_krom', .003) for y in (1.1, 1.5, 1.9)]; [hape(b, -1.75 + i * .22, y + .02, D + .06, 1.3) for y in (1.1, 1.5) for i in range(9)]
[b.kotak(.42 + i * .2, .56 + i * .2, 1.93, 2.22, D + .05, D + .1, ('w_merah', 'w_kuning', 'w_hijau', 'w_biru', 'w_oranye')[i % 5], .006) for i in range(7)]; [b.kotak(.4 + i * .2, .54 + i * .2, y + .03, y + .3, D + .05, D + .08, ('w_biru', 'w_putih', 'w_merah', 'w_hijau')[(i + k) % 4], .006) for k, y in enumerate((1.1, 1.5)) for i in range(7)]
b.kotak(-2.02, -1.96, 1.0, 1.95, -1.6, -.85, 'poster', 0, sisi={'x+': 'poster'}); b.kotak(1.35, 1.93, .9, 1.65, .075, .085, 'w_hitam', 0, sisi={'z+': 'poster'}, mat='nyala'); b.kotak(1.42, 1.86, .1, .85, .06, .1, 'w_merah', .02)
for x in (-.9, .3): b.putar([(0, 0), (.16, 0), (.13, .03), (.03, .05), (.025, .55), (.15, .56), (.16, .6), (0, .61)], 'w_merah', 14, (x, 0, .1))
b.jadi('pulsa', terang((0, 2.4, -1.0)))

# ---------- Tambal ban ----------
b = Bentuk(); rangka(b, 'w_krem', 'papan_tambal', 'w_biru', 'w_logam')
for k, x in enumerate((-1.6, -1.05, 1.05, 1.6)): [ban(b, (x, .085 + i * .165, -2.3), .26, .08, 'y') for i in range(4 + k % 2)]
[ban(b, (-1.55 + i * .52, 1.75, D + .1), .22, .05) for i in range(7)]; [b.tabung((-1.55 + i * .52, 2.05, D), (-1.55 + i * .52, 2.05, D + .16), .012, 'w_krom', 5) for i in range(7)]
kompresor(b, 1.15, -.9, 'w_hijau'); b.kotak(-1.75, -.75, .7, .75, -1.35, -.85, 'w_coklat', .01); [b.kotak(x, x + .05, 0, .7, z, z + .05, 'w_coklat', .004) for x in (-1.72, -.83) for z in (-1.32, -.93)]; b.kotak(-1.55, -1.25, .75, .84, -1.2, -1.0, 'w_hitam', .01); b.tabung((-1.4, .84, -1.1), (-1.4, 1.12, -1.1), .025, 'w_krom', 8); b.tabung((-1.55, 1.12, -1.1), (-1.25, 1.12, -1.1), .016, 'w_merah', 6); kaleng(b, -1.0, .75, -1.1, .16, .06, 'w_kuning')
b.putar([(0, .05), (.3, .05), (.33, .22), (.36, .24), (.36, .2), (.32, 0), (0, 0)], 'w_biru', 18, (.1, .03, .15)); b.putar([(0, .17), (.315, .17)], 'w_es', 18, (.1, .03, .15)); ban(b, (.18, .2, .12), .2, .035, 'x', 'w_logam')
ban(b, (-.55, .08, .35), .27, .07, 'y'); lemari_alat(b, -.35, D + .05); ban(b, (1.72, 1.45, 1.22), .3, .085); b.kotak(1.5, 1.94, 1.36, 1.54, 1.22, 1.32, 'w_hitam', 0, sisi={'z+': 'ban'}, mat='nyala'); b.tabung((1.72, 1.8, 1.2), (1.72, 2.46, 1.2), .01, 'w_tali', 5)
b.jadi('tambal', terang((0, 2.4, -.7)))

# ---------- Pos ronda: bale-bale, kentongan, genteng ----------
b = Bentuk(); b.kotak(-1.35, 1.35, .42, .5, -2.1, -.25, 'w_coklat', .012); [b.kotak(-1.33 + i * .3, -1.06 + i * .3, .5, .515, -2.08, -.27, 'w_oranye' if i % 2 else 'w_coklat', .003) for i in range(9)]; [b.kotak(x - .05, x + .05, 0, 2.35, z - .05, z + .05, 'w_coklat', .01) for x in (-1.32, 1.32) for z in (-2.1, -.28)]
b.kotak(-1.35, 1.35, .5, 1.25, -2.13, -2.07, 'w_hijau', .01); [b.kotak(s * 1.32 - .03, s * 1.32 + .03, .5, 1.25, -2.1, -.28, 'w_hijau', .01) for s in (-1, 1)]; b.kotak(-1.4, 1.4, 1.25, 1.3, -2.15, -2.05, 'w_putih', .008); [b.kotak(s * 1.32 - .05, s * 1.32 + .05, 1.25, 1.3, -2.1, -.23, 'w_putih', .008) for s in (-1, 1)]
for s, bal in ((1, False), (-1, True)):
    for i in range(4):
        for q in (bal, not bal): b.kisi(8, 1, lambda u, v: (-1.75 + 3.5 * u, 2.3 + (i + v) * .21 + (1 - v) * .035, -1.19 + s * (1.45 - (i + v) * .36)), 'genteng', balik=q, halus=False)
b.tabung((-1.8, 3.17, -1.19), (1.8, 3.17, -1.19), .06, 'w_merah', 8); [b.tambah([(x, 2.33, -2.5), (x, 2.33, .12), (x, 3.14, -1.19)], [[0, 1, 2]] if s > 0 else [[2, 1, 0]], [[petakan('w_krem', .5, .5)] * 3], halus=False) for s in (-1, 1) for x in (s * 1.6,)]
b.kotak(-1.3, 1.3, 1.98, 2.26, -.24, -.2, 'w_hitam', 0, sisi={'z+': 'papan_ronda'}, mat='nyala')
b.tabung((1.62, 1.25, .0), (1.62, 1.95, .0), .1, 'w_oranye', 12); b.kotak(1.6, 1.64, 1.35, 1.85, .085, .106, 'w_hitam', .004); b.tabung((1.62, 1.95, .0), (1.62, 2.4, -.02), .008, 'w_tali', 5); b.tabung((1.45, 1.35, .12), (1.45, 1.75, .12), .016, 'w_coklat', 6)
b.kotak(-.2, .2, 1.45, 1.85, -2.07, -2.05, 'jam', 0, sisi={'z+': 'jam'}); b.tabung((0, 2.9, -1.19), (0, 2.45, -1.19), .008, 'w_hitam', 5); b.bola((0, 2.4, -1.19), .07, 'w_kuning', 10, 6, mat='nyala')
b.kotak(-.3, .25, .515, .53, -1.4, -1.0, 'w_merah', 0); [b.kotak(-.24 + .11 * i, -.17 + .11 * i, .53, .534, -1.3 + .07 * (i % 3), -1.2 + .07 * (i % 3), 'w_putih', 0) for i in range(4)]; kaleng(b, .5, .515, -1.5, .3, .07, 'w_merah'); [kaleng(b, .4 + .15 * i, .515, -1.05, .08, .035, 'w_putih') for i in range(2)]
b.kotak(-L, L, 0, 2.0, D - .1, D, 'w_krem', .01); b.kotak(-L, L, 2.0, 2.08, D - .15, D + .05, 'w_logam', .01)
for x, y, q in ((-1.5, 3.2, .75), (-.6, 3.7, .9), (.6, 3.4, .85), (1.5, 3.0, .7)): b.bola((x, y, D - .9), (q, q * .85, q * .6), 'w_hijau', 10, 7); b.tabung((x, 0, D - .9), (x, y, D - .9), .1, 'w_coklat', 7)
b.jadi('ronda', terang((0, 2.3, -.9), False))

# ---------- Sederhana, untuk ujung jalan ----------
b = Bentuk(); b.kotak(-L, L, 0, 3.0, -1.2, 0, 'w_putih', 0); b.kotak(-.45, .45, 0, 2.1, 0, .06, 'w_coklat', .01); b.kotak(-.38, .38, .06, 2.0, .06, .075, 'w_oranye', .01); b.bola((.28, 1.0, .1), .035, 'w_emas', 6, 5)
for x in (-1.75, .85): b.kotak(x, x + .9, 1.0, 2.0, 0, .06, 'w_coklat', .012); [b.kotak(x + .06 + k * .41, x + .43 + k * .41, 1.07, 1.93, .06, .066, 'w_kuning', 0, mat='nyala') for k in (0, 1)]; b.kotak(x - .06, x + .96, .92, 1.0, 0, .16, 'w_logam', .012)
for i in range(4): b.kisi(10, 1, lambda u, v: (-2.2 + 4.4 * u, 2.85 + (i + v) * .34 + (1 - v) * .05, .45 - (i + v) * .42), 'genteng', halus=False)
b.kotak(-2.2, 2.2, 2.82, 2.94, .4, .48, 'w_coklat', .01); b.kotak(-1.0, 1.0, 2.2, 2.28, 0, .7, 'w_merah', .01); b.bola((0, 2.4, .12), .06, 'w_kuning', 8, 5, mat='nyala'); b.jadi('rumah', terang((0, 2.2, .8), False))
b = Bentuk(); b.kotak(-L, L, 0, TINGGI, -1.2, 0, 'w_putih', 0); b.kotak(-1.8, 1.8, .03, 2.6, 0, .03, 'w_logam', 0); [b.kotak(-1.78, 1.78, .05 + i * .16, .16 + i * .16, .03, .065, 'w_krom', .004) for i in range(16)]; b.kotak(-1.95, 1.95, 2.62, 2.9, 0, .25, 'w_logam', .02)
for x in (-1.45, .35): b.kotak(x, x + 1.1, 3.6, 4.6, 0, .07, 'w_coklat', .015); [b.kotak(x + .07 + k * .51, x + .52 + k * .51, 3.68, 4.52, .07, .08, 'w_biru_tua', 0) for k in (0, 1)]
b.kotak(-L, L, TINGGI, TINGGI + .1, -1.25, .12, 'w_logam', .02); b.jadi('toko_tutup', terang((0, 2.4, 1), True))
for o in bpy.data.objects: print(f"{o.name}: {sum(len(p.vertices) - 2 for p in o.data.polygons)}", end='  ')
print(); ekspor('bangunan.glb', padat=True, export_normals=False, export_vertex_color='ACTIVE')
