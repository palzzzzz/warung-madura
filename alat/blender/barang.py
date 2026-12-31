"""Kemasan barang dan perabot warung -> public/aset/barang.glb"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from dasar import *
bersihkan()
rng = np.random.default_rng(3)
s_ = lambda x: math.copysign(1, x)

def bantal(l, t, d, reg, ujung, p=2.6, gerigi=.004, nu=16, nv=12, kerut=.05, lebar=.09, mat='atlas'):
    """Bungkus bantal. ujung 'x' atau 'y' = arah sisi yang dipres dan bergerigi."""
    b = Bentuk()
    for sisi in (1, -1):
        def fn(u, v):
            a, c = 2 * u - 1, 2 * v - 1; e, g = (a, c) if ujung == 'x' else (c, a)
            k = min(1, (1 - abs(e)) / lebar); isi = max(0, 1 - (abs(e) / (1 - lebar)) ** p) if abs(e) < 1 - lebar else 0
            z = d / 2 * isi ** .5 * max(0, 1 - abs(g) ** (p * 1.6)) ** .5 * (1 + kerut * math.sin(g * 17 + e * 5) * abs(e) ** 2 * 2) + .0012
            x, y = a * l / 2, c * t / 2
            if abs(e) > .999:
                n = nv if ujung == 'x' else nu; q = round((g + 1) / 2 * n) % 2 * gerigi
                if ujung == 'x': x -= s_(a) * q
                else: y -= s_(c) * q
            if k >= 1 and ujung == 'x': y *= 1 - .05 * isi
            if k >= 1 and ujung == 'y': x *= 1 - .05 * isi
            return (x, y, sisi * z)
        b.kisi(nu, nv, fn, reg, mat=mat, balik=sisi < 0, uvfn=None if sisi > 0 else (lambda u, v: (1 - u, v)))
    return b
bantal(.19, .15, .05, 'mi', 'x').jadi('mi')
SL, ST = .117, .195                                            # sachet; samakan dengan UKURAN di denah.ts
SACHET = ('kopi', 'sampo', 'deterjen')
def sachet(id): return bantal(SL, ST, .014, id, 'y', nu=8, nv=10, lebar=.055, gerigi=.003, kerut=.02, mat='sachet')
for id in SACHET:
    sachet(id).jadi(id); r = Bentuk()                          # renceng terlipat zigzag: tiga sachet bersambung
    for k in range(3):
        a = .27 * (1 if k % 2 else -1); q = sachet(id); r.tambah([(x, y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a) + (k - 1) * .054) for x, y, z in q.v], q.f, q.uv, 'sachet')
    r.jadi('renceng_' + id)

def beras():
    b = Bentuk(); L, T, D = .55, .24, .36
    for sisi in (1, -1):
        def fn(u, v):
            a, c = 2 * u - 1, 2 * v - 1; e = min(1, abs(a) / .93)
            isi = max(0, 1 - e ** 5) ** .5 * max(0, 1 - abs(c) ** 5) ** .5 if abs(a) < .93 else 0
            lipat = .012 * math.sin(c * 11 + a * 3) * abs(a) ** 3 + .006 * math.sin(a * 13) * abs(c) ** 2
            y = sisi * (T / 2 * isi + lipat * (isi > 0) * isi + .003); w = 1 - .1 * abs(a) ** 6
            return (a * L / 2 + .004 * math.sin(c * 30) * (abs(a) > .95), max(-T / 2, min(T / 2, y)), -c * D / 2 * w)
        def reg(p, q, r):
            n = np.cross(np.subtract(q, p), np.subtract(r, q)); n = n / (np.linalg.norm(n) + 1e-9); return 'beras' if abs(n[1]) > .55 else 'goni'
        b.kisi(20, 14, fn, reg, balik=sisi < 0, uvfn=None if sisi > 0 else (lambda u, v: (1 - u, v)))
    for x in (-1, 1):                                          # jahitan mulut karung
        for i in range(8): z = -.14 + i * .038; b.tabung((x * .262, .006, z), (x * .262, .006, z + .022), .0035, 'w_merah', 3)
    for x in (-1, 1): b.kotak(-.2 if x < 0 else .1, -.1 if x < 0 else .2, -.05, .03, x * .0 + .165, .172, 'w_hijau', .002)
    return b
beras().jadi('beras')

b = Bentuk(); lu = (-.05, .05, -.07, .07, -.025, .025); S = {'z+': 'rokok', 'z-': 'rokok', 'x+': 'rokok_sisi', 'x-': 'rokok_sisi', 'y+': 'rokok_atas'}
b.kotak(-.049, .049, -.07, .0375, -.024, .024, 'w_hitam', .003, sisi=S, luas=lu); b.kotak(-.05, .05, .038, .07, -.025, .025, 'w_hitam', .003, sisi=S, luas=lu); b.v = [tuple(1.2 * c for c in p) for p in b.v]; b.jadi('rokok')

def minyak():
    b = Bentuk(); L, T, D = .15, .22, .07
    for sisi in (1, -1):
        def fn(u, v):
            a, c = 2 * u - 1, v; tebal = D / 2 * (min(1, (1 - c) / .85) ** .6 if c < .88 else .16 * (1 - c)) * (1 if c > .06 else .75 + 4 * c)
            z = tebal * max(0, 1 - abs(a) ** 4) ** .5 + .001 + .0015 * math.sin(a * 14 + c * 9) * (1 - c)
            return (a * L / 2 * (1 - .06 * math.sin(math.pi * c)), -T / 2 + c * T, sisi * z)
        b.kisi(12, 13, fn, 'minyak', balik=sisi < 0, uvfn=None if sisi > 0 else (lambda u, v: (1 - u, v)))
    b.kotak(-.065, .065, -.11, -.106, -.024, .024, 'w_kuning', .002); b.tabung((.052, .088, 0), (.066, .108, 0), .011, 'w_hijau', 10); return b
minyak().jadi('minyak')

b = Bentuk(); b.kisi(20, 8, lambda u, v: ((u - .5) * .3, -.02 + .012 * math.cos(u * 10 * math.pi) * math.cos(v * 4 * math.pi), (.5 - v) * .15), 'karton_telur')
b.kotak(-.15, .15, -.045, -.022, -.075, .075, 'karton_telur', .008)
for i in range(5):
    for j in range(2): b.putar([(.0245 * math.sin(math.pi * k / 6) * (1 - .12 * -math.cos(math.pi * k / 6)), -.031 * math.cos(math.pi * k / 6)) for k in range(7)], 'cangkang', 9, (-.118 + i * .059, .012, -.036 + j * .072))
    b.tabung((-.0885 + min(i, 3) * .059, -.03, 0), (-.0885 + min(i, 3) * .059, .008, 0), .012, 'karton_telur', 8, r2=.005)
b.jadi('telur')

b = Bentuk(); prof = [(0, -.1), (.9, -.1), (1, -.094), (1, .03), (.92, .045), (.5, .055), (.42, .056)]
b.kisi(24, len(prof) - 1, lambda u, v: (prof[round(v * 6)][0] * .04 * math.sin(2 * math.pi * u), prof[round(v * 6)][1], prof[round(v * 6)][0] * .025 * math.cos(2 * math.pi * u)), 'botolsampo',
       uvfn=lambda u, v: (.5 + .5 * math.sin(2 * math.pi * u) * (1 if abs(u - .5) > .25 else -1), (prof[round(v * 6)][1] + .1) / .156))
b.putar([(.02, .054), (.021, .058), (.021, .09), (.017, .096), (0, .096)], 'w_putih', 16); b.kotak(-.008, .008, .088, .1, .0, .024, 'w_biru_tua', .002); b.jadi('botolsampo')

h = .26; prof = [(0, 0), (.036, 0), (.039, .006), (.039, .15), (.036, .168), (.021, .198), (.0155, .214), (.0145, .236), (.0185, .239), (.0195, .243), (.0185, .256), (.0, .26)]
Bentuk().putar([(r, y - h / 2) for r, y in prof], 'teh', 14, geser=-.25).jadi('minuman')

b = Bentuk(); B = lambda pr: [(r, y - .19) for r, y in pr]
b.putar(B([(.1, 0), (.106, 0), (.106, .03), (.095, .034)]), 'w_oranye', 24)
b.putar(B([(.06, .022), (.11, .034), (.138, .062), (.148, .1), (.148, .19), (.138, .228), (.112, .256), (.07, .272), (0, .276)]), 'gas', 18, y0=-.165, y1=.066, geser=-.25)
b.putar(B([(.1485, .143), (.151, .145), (.151, .149), (.1485, .151)]), 'w_coklat', 18)
for k in range(3):                                            # gagang pelindung katup dengan tiga celah
    for r0, bal in ((.098, False), (.092, True)): b.kisi(8, 2, lambda u, v: ((r0) * math.sin(2 * math.pi * (k + .1 + .8 * u) / 3), .062 + v * .11, r0 * math.cos(2 * math.pi * (k + .1 + .8 * u) / 3)), 'w_oranye', balik=bal)
b.putar(B([(.093, .366), (.101, .366), (.103, .373), (.1, .38), (.094, .38), (.091, .373), (.093, .366)]), 'w_oranye', 18)
b.putar(B([(.022, .27), (.022, .3), (.014, .304), (.014, .32)]), 'w_emas', 12); b.putar(B([(.0, .318), (.027, .318), (.027, .345), (.022, .35), (0, .35)]), 'segel', 16); b.jadi('gas')

b = Bentuk(); pr = [(0, 0), (.115, 0), (.13, .012)]
for k in range(4): y = .03 + k * .028; pr += [(.133, y), (.126, y + .007), (.133, y + .014)]
pr += [(.1335, .15), (.1335, .29), (.126, .298), (.133, .306), (.133, .33), (.126, .338), (.13, .35), (.112, .392), (.07, .418), (.034, .43), (.031, .452)]
b.putar([(r, y - .245) for r, y in pr], 'galon', 18, geser=-.25); b.putar([(r, y - .245) for r, y in [(.031, .445), (.038, .445), (.038, .478), (.034, .489), (0, .489)]], 'segel', 12); b.jadi('galon')

# Dus: utuh, badan terbuka, sayap berengsel, dan lakban. Alas dalam mengikuti tinggi isinya.
X, Y, Z = .213, .16, .183; DS = dict(mat='dus')
TINGGI = dict(rokok=.168, sampo=.2, mi=.15, minuman=.26, minyak=.22, kopi=.2, telur=.28, botolsampo=.2, deterjen=.2)
for id, t in TINGGI.items():
    r = 'dus_' + id; e = (-X, X, -Y, Y, -Z, Z); b = Bentuk()
    b.kotak(*e, 'karton', .006, sisi={k: r for k in ('x+', 'x-', 'z+', 'z-')}, luas=e, **DS); b.kotak(-X, X, Y - .001, Y + .001, -.024, .024, 'lakban', 0, **DS); b.kotak(-X, X, Y - .0005, Y + .0006, -.0015, .0015, 'dus_kopi', 0, **DS)
    for x in (-1, 1): b.kotak(x * X - .001, x * X + .001, Y - .02, Y, -.024, .024, 'lakban', 0, **DS)
    b.jadi(r); b = Bentuk(); w = .005
    for k, q in (('z+', (-X, X, -Y, Y, Z - w, Z)), ('z-', (-X, X, -Y, Y, -Z, -Z + w)), ('x+', (X - w, X, -Y, Y, -Z, Z)), ('x-', (-X, -X + w, -Y, Y, -Z, Z))): b.kotak(*q, 'karton', 0, sisi={k: r}, luas=e, **DS)
    b.kotak(-X, X, Y - .012 - t - .004, Y - .012 - t, -Z, Z, 'karton', 0, **DS); b.jadi('dusbuka_' + id)
Bentuk().kotak(-X + .002, X - .002, 0, .004, -Z + .001, 0, 'karton', .001, **DS).jadi('sayap_z'); Bentuk().kotak(-.17, 0, 0, .004, -Z + .008, Z - .008, 'karton', .001, **DS).jadi('sayap_x')
Bentuk().kotak(-X, X, 0, .002, -.024, .024, 'lakban', 0, **DS).jadi('lakban')
b = Bentuk(); b.kotak(-.24, .24, -.01, .0, -.19, .19, 'karton', .003, **DS); b.kotak(-.24, .235, .001, .01, -.185, .19, 'karton', .003, **DS); b.kotak(-.003, .003, .0095, .0112, -.185, .19, 'lakban', 0, **DS); b.jadi('kardus')

b = Bentuk()
for i in range(3): b.kisi(6, 2, lambda u, v: ((u - .5) * .15 + i * .008, .001 + i * .002 + .012 * math.sin(math.pi * u), (.5 - v) * .07 + i * .012), 'uang'); b.kisi(6, 2, lambda u, v: ((u - .5) * .15 + i * .008, i * .002 + .012 * math.sin(math.pi * u), (.5 - v) * .07 + i * .012), 'uang', balik=True)
b.jadi('uang')

# ---------- Perabot, memakai koordinat dunia ----------
K = dict(mat='kayu', skala=.8)
b = Bentuk(); b.kotak(-1.08, 1.2, .06, .9, 1.55, 2.06, bulat=.008, **K); b.kotak(-1.1, 1.2, .9, .95, 1.47, 2.13, bulat=.014, **K); b.kotak(-1.06, 1.19, 0, .07, 1.6, 2.03, bulat=.004, **K)
for x in np.linspace(-1.06, 1.17, 9): b.kotak(x - .018, x + .018, .07, .9, 2.055, 2.075, bulat=.005, **K)
for i in range(3):
    x = -.98 + i * .72; b.kotak(x, x + .64, .62, .86, 1.525, 1.56, bulat=.01, **K); b.bola((x + .32, .74, 1.512), .02, 'w_emas', 10, 6); b.kotak(x, x + .64, .12, .58, 1.535, 1.56, bulat=.01, **K)
b.jadi('meja')

b = Bentuk(); A = 'w_krom'
b.kotak(-2.49, -1.11, .05, .68, 1.48, 2.08, 'w_krem', .01); b.kotak(-2.5, -1.1, .66, .7, 1.45, 2.1, 'w_putih', .005); b.kotak(-2.47, -1.13, 0, .06, 1.52, 2.04, 'w_hitam', .004)
for z in (1.476, 2.084):
    for x in (-2.46, -1.78): b.kotak(x, x + .63, .1, .62, z - .008, z + .008, 'w_hijau', .006); b.kotak(x + .07, x + .56, .17, .55, z - .011, z + .011, 'w_krem', .006)
for x in (-2.49, -1.12):
    for z in (1.46, 2.08): b.kotak(x - .008, x + .012, .7, 1.15, z - .008, z + .012, A, .003)
for z in (1.462, 2.082): b.kotak(-2.5, -1.1, 1.13, 1.152, z - .01, z + .012, A, .003); b.kotak(-2.5, -1.1, .7, .715, z - .01, z + .012, A, .003)
for x in (-2.49, -1.12): b.kotak(x - .008, x + .012, 1.13, 1.152, 1.46, 2.09, A, .003)
b.kotak(-2.12, -1.48, .28, .5, 2.095, 2.1, 'stiker_rokok', 0, sisi={'z+': 'stiker_rokok'}); b.jadi('etalase')
b = Bentuk(); b.kotak(-2.49, -1.11, .705, 1.148, 1.46, 2.09, bulat=0, mat='kaca'); b.kotak(2.93, 3.67, .43, 1.62, 2.862, 2.87, bulat=0, mat='kaca'); b.jadi('kaca')

b = Bentuk(); b.kotak(.81, 1.11, .95, 1.055, 1.62, 1.94, 'w_logam', .012); b.kotak(.83, 1.09, .962, 1.035, 1.606, 1.63, 'w_biru_tua', .006); b.bola((.96, 1.0, 1.602), .012, 'w_emas', 10, 6)
def miring(u, v): return (1.075 - u * .23, 1.06 + v * .085, 1.65 + v * .21)
b.kisi(1, 1, miring, 'kalkulator', halus=False)
for x, bal in ((.845, False), (1.075, True)): b.tambah([(x, 1.055, 1.65), (x, 1.06, 1.65), (x, 1.145, 1.86), (x, 1.055, 1.86)], [[0, 1, 2, 3] if bal else [3, 2, 1, 0]], [[petakan('w_hitam', .5, .5)] * 4], halus=False)
b.kotak(.845, 1.075, 1.055, 1.146, 1.858, 1.872, 'w_hitam', .003)
for i in range(3): b.kisi(4, 1, lambda u, v: (.87 + u * .15 + i * .02, 1.057 + .004 * i + .01 * math.sin(u * 3.1), 1.945 - v * .07 + i * .003), 'uang')
b.jadi('kasir')

b = Bentuk()
for x0, x1, z1 in ((-2.45, -.75, -1.5), (.8, 2.45, -1.55)):
    for y in (.4, .9, 1.35, 1.8): b.kotak(x0 + .04, x1 - .04, y, y + .04, -1.99, z1, bulat=.006, **K); b.kotak(x0 + .05, x1 - .05, y + .002, y + .046, z1 - .004, z1 + .008, 'w_merah' if x0 < 0 else 'w_hijau', .004)
    for x in (x0, x1 - .05): b.kotak(x, x + .05, 0, 1.92, z1 - .055, z1 - .005, bulat=.008, **K); b.kotak(x, x + .05, 0, 1.92, -2.0, -1.95, bulat=.008, **K)
b.tabung((-2.46, 2.145, 1.5), (-1.14, 2.145, 1.5), .012, 'w_krom', 10); b.tabung((2.42, 2.03, -1.38), (2.42, 2.03, .28), .012, 'w_krom', 10)
for x in (-2.4, -1.2): b.tabung((x, 2.145, 1.5), (x, 2.6, 1.5), .005, 'w_tali', 6)
for z in (-1.36, .26): b.tabung((2.42, 2.03, z), (2.5, 2.03, z), .01, 'w_krom', 8)
for x in (-2.1, -1.9, -1.7, -1.5): b.tabung((x, 2.145, 1.5), (x, 2.115, 1.5), .004, 'w_krom', 6)   # kait renceng
for z in (-1.25, -1.07, -.89, -.71, -.4, -.22, -.04, .14): b.tabung((2.42, 2.03, z), (2.42, 2.0, z), .004, 'w_krom', 6)
# kusen pintu, tiang, lampu
for z0, z1 in ((-2.13, -1.97),):
    for x in (-.55, .5): b.kotak(x, x + .05, 0, 2.15, z0, z1, bulat=.008, **K)
    b.kotak(-.55, .55, 2.09, 2.15, z0, z1, bulat=.008, **K)
for x in (-4.06, 4.04): b.kotak(x - .05, x + .05, .16, 2.62, 4.07, 4.18, bulat=.016, **K); b.putar([(.0, 0), (.13, 0), (.13, .03), (.09, .17), (0, .17)], 'w_logam', 8, (x, 0, 4.125))
for x, y, z, yl in ((0, 2.4, .2, 2.6), (.6, 2.45, 3.4, 2.63), (0, 2.25, -3.6, 2.4)):
    b.tabung((x, y + .06, z), (x, yl, z), .006, 'w_hitam', 6); b.putar([(.16, .015), (.15, .03), (.05, .085), (.025, .1), (0, .1)], 'w_hijau', 20, (x, y, z)); b.putar([(.0, .098), (.024, .098), (.048, .083), (.148, .028), (.16, .015)], 'w_putih', 20, (x, y, z))
b.jadi('perabot')
b = Bentuk(); [b.bola((x, y - .005, z), (.042, .055, .042), 'w_kuning', 14, 10, mat='lampu') for x, y, z in ((0, 2.4, .2), (.6, 2.45, 3.4), (0, 2.25, -3.6))]; b.kotak(2.96, 3.64, 1.6, 1.625, 2.72, 2.76, 'w_putih', .004, mat='lampu'); b.jadi('bola_lampu')

b = Bentuk(); R = 'w_merah'
b.kotak(2.85, 3.75, .04, 1.85, 2.1, 2.2, R, .02); b.kotak(2.85, 2.92, .04, 1.85, 2.12, 2.88, R, .02); b.kotak(3.68, 3.75, .04, 1.85, 2.12, 2.88, R, .02)
b.kotak(2.86, 3.74, .04, .42, 2.15, 2.88, R, .02); b.kotak(2.86, 3.74, 1.62, 1.85, 2.15, 2.88, R, .02, sisi={}); b.kotak(2.93, 3.67, 1.655, 1.83, 2.88, 2.888, 'merek_kulkas', 0, sisi={'z+': 'merek_kulkas'})
b.kotak(2.915, 2.925, .42, 1.62, 2.2, 2.84, 'w_es', 0); b.kotak(3.675, 3.685, .42, 1.62, 2.2, 2.84, 'w_es', 0); b.kotak(2.92, 3.68, .42, 1.62, 2.196, 2.206, 'w_es', 0); b.kotak(2.92, 3.68, .41, .425, 2.2, 2.85, 'w_es', 0)
for y in (.565, 1.065):
    for z in np.linspace(2.3, 2.84, 10): b.tabung((2.92, y, z), (3.68, y, z), .005, 'w_putih', 5)
    b.tabung((2.92, y + .035, 2.848), (3.68, y + .035, 2.848), .007, 'w_krom', 6)
for x in (2.92, 3.285, 3.65): b.kotak(x, x + .03, .42, 1.63, 2.855, 2.885, 'w_krom', .005)
for y in (.42, 1.6): b.kotak(2.92, 3.68, y, y + .03, 2.855, 2.885, 'w_krom', .005)
b.kotak(3.325, 3.345, .85, 1.25, 2.885, 2.915, 'w_hitam', .006)
for i in range(7): b.kotak(3.0, 3.6, .1 + i * .035, .115 + i * .035, 2.878, 2.888, 'w_hitam', .002)
for x in (2.92, 3.68): b.tabung((x, 0, 2.8), (x, .06, 2.8), .025, 'w_hitam', 8); b.tabung((x, 0, 2.2), (x, .06, 2.2), .025, 'w_hitam', 8)
b.jadi('kulkas')

b = Bentuk(); n = 172                                          # atap seng bergelombang
for sisi in (0, 1): b.kisi(n, 4, lambda u, v: (-4.3 + 8.6 * u, 2.66 + .022 * math.sin(u * math.pi * 86) - .0 * v + sisi * .004, 4.35 - 2.3 * v), 'w_merah', balik=sisi == 0)
for z in (2.3, 3.2, 4.12): b.kotak(-4.2, 4.2, 2.57, 2.635, z - .03, z + .03, bulat=.006, **K)
b.jadi('seng')
for o in bpy.data.objects: print(f"{o.name}: {sum(len(p.vertices) - 2 for p in o.data.polygons)}", end='  ')
print(); ekspor('barang.glb')
