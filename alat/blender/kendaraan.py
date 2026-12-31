"""Kendaraan, gerobak, dan perabot jalan -> public/aset/jalan.glb. Kendaraan menghadap +x, roda dipasang oleh game."""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from dasar import *
bersihkan()
def prisma(b, titik, z0, z1, reg='w_putih', bulat=.03, mat='atlas', atas=1.0):
    """Profil samping (x, y) ditarik selebar z0..z1; atas < 1 membuat bagian atas lebih sempit."""
    m = bmesh.new(); y0 = min(p[1] for p in titik); y1 = max(p[1] for p in titik); zc = (z0 + z1) / 2
    def cincin(z): return [m.verts.new((x, y, zc + (z - zc) * (1 + (atas - 1) * (y - y0) / (y1 - y0)))) for x, y in titik]
    A, B = cincin(z0), cincin(z1); n = len(titik); m.faces.new(A[::-1]); m.faces.new(B)
    for i in range(n): m.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    bmesh.ops.recalc_face_normals(m, faces=m.faces[:])
    if bulat: bmesh.ops.bevel(m, geom=m.edges[:], offset=bulat, segments=2, affect='EDGES', profile=.5, clamp_overlap=True)
    m.verts.index_update(); f = [[v.index for v in q.verts] for q in m.faces]; b.tambah([tuple(v.co) for v in m.verts], f, [[petakan(reg, .5, .5)] * len(q) for q in f], mat); m.free(); return b
def lampu(b, xd, xb, y, z, r=.07):
    for s in (-1, 1): b.bola((xd, y, s * z), (.03, r, r * 1.3), 'w_kuning', 10, 6, mat='lampu'); b.bola((xb, y + .05, s * z), (.025, r * .9, r), 'w_merah', 10, 6, mat='lampu_merah')
def lubang_roda(b, xs, r, z):
    for x in xs:
        for s in (-1, 1): b.tabung((x, r, s * (z - .1)), (x, r, s * (z + .012)), r * 1.22, 'w_hitam', 18)
def kaca_samping(b, kaca, z, tebal=.012):
    for q in kaca:
        for s in (-1, 1): prisma(b, q, s * z - tebal, s * z + tebal, 'w_es', 0)

b = Bentuk(); C = dict(mat='cat')                                # mobil keluarga
prisma(b, [(-1.95, .32), (-1.98, .8), (-1.88, .98), (.95, 1.0), (1.75, .86), (1.95, .7), (1.93, .3)], -.82, .82, bulat=.07, **C)
prisma(b, [(-1.86, .95), (-1.72, 1.56), (-1.5, 1.62), (.2, 1.62), (.5, 1.5), (1.12, .95)], -.76, .76, bulat=.05, atas=.84, **C)
kaca_samping(b, [[(-1.66, 1.03), (-1.55, 1.48), (-.95, 1.5), (-.95, 1.03)], [(-.87, 1.03), (-.87, 1.5), (-.12, 1.5), (-.12, 1.03)], [(-.04, 1.03), (-.04, 1.5), (.26, 1.5), (.86, 1.03)]], .705)
prisma(b, [(.52, 1.47), (1.09, 1.0), (1.115, 1.02), (.545, 1.49)], -.6, .6, 'w_es', 0); prisma(b, [(-1.86, 1.05), (-1.745, 1.5), (-1.765, 1.51), (-1.885, 1.06)], -.6, .6, 'w_es', 0)
prisma(b, [(1.9, .3), (1.9, .46), (2.0, .44), (2.0, .3)], -.8, .8, 'w_hitam', .03); prisma(b, [(-2.03, .3), (-2.03, .46), (-1.93, .46), (-1.93, .3)], -.8, .8, 'w_hitam', .03); b.kotak(1.9, 1.955, .54, .68, -.35, .35, 'w_krom', .01)
for s in (-1, 1): b.kotak(.62, .78, 1.0, 1.1, s * .9 - .06, s * .9 + .06, 'w_hitam', .02); [b.kotak(x, x + .16, .86, .885, s * .825 - .01, s * .825 + .01, 'w_krom', .004) for x in (-.7, .1)]
b.kotak(1.995, 2.005, .33, .45, -.2, .2, 'plat', 0, sisi={'x+': 'plat'}); b.kotak(-2.04, -2.028, .33, .45, -.2, .2, 'plat', 0, sisi={'x-': 'plat'}); lampu(b, 1.88, -1.95, .74, .62); lubang_roda(b, (-1.2, 1.2), .3, .82); b.jadi('mobil')

b = Bentuk()                                                     # angkot
prisma(b, [(-1.85, .3), (-1.88, 1.7), (-1.75, 1.86), (1.0, 1.86), (1.25, 1.74), (1.62, 1.0), (1.8, .85), (1.8, .3)], -.8, .8, bulat=.06, atas=.92, **C)
kaca_samping(b, [[(-1.7, 1.08), (-1.7, 1.6), (-1.0, 1.6), (-1.0, 1.08)], [(-.92, 1.08), (-.92, 1.6), (-.25, 1.6), (-.25, 1.08)], [(.62, 1.05), (.62, 1.58), (1.12, 1.58), (1.4, 1.05)]], .765)
for s in (-1, 1): prisma(b, [(-.15, .42), (-.15, 1.62), (.52, 1.62), (.52, .42)], s * .775 - .015, s * .775 + .015, 'w_hitam', 0); b.kotak(-1.86, 1.75, .78, .9, s * .8 - .012, s * .8 + .006, 'w_putih', .003)
prisma(b, [(1.24, 1.66), (1.58, 1.04), (1.61, 1.06), (1.27, 1.68)], -.62, .62, 'w_es', 0); b.kotak(.75, .85, 1.86, 2.04, -.5, .5, 'w_putih', .01, sisi={'x+': 'trayek', 'x-': 'trayek'}); b.kotak(-1.0, .5, 1.86, 1.93, -.45, .45, 'w_krom', .02)
prisma(b, [(1.75, .28), (1.75, .44), (1.87, .42), (1.87, .28)], -.8, .8, 'w_hitam', .03); b.kotak(1.862, 1.872, .3, .42, -.2, .2, 'plat', 0, sisi={'x+': 'plat'}); lampu(b, 1.78, -1.88, .68, .6); lubang_roda(b, (-1.15, 1.15), .3, .8); b.jadi('angkot')

b = Bentuk()                                                     # pikap pengangkut sayur
prisma(b, [(.2, .34), (.2, 1.0), (.3, 1.6), (.42, 1.68), (1.0, 1.68), (1.2, 1.55), (1.5, 1.02), (1.95, .88), (2.0, .34)], -.78, .78, bulat=.06, atas=.9, **C)
kaca_samping(b, [[(.42, 1.06), (.5, 1.52), (1.05, 1.52), (1.34, 1.06)]], .725); prisma(b, [(1.2, 1.5), (1.48, 1.05), (1.51, 1.07), (1.23, 1.52)], -.6, .6, 'w_es', 0)
b.kotak(-2.0, .16, .52, .6, -.8, .8, 'w_hitam', .01); b.kotak(-1.9, .1, .36, .52, -.4, .4, 'w_hitam', .01)
for s in (-1, 1): b.kotak(-2.0, .16, .6, .95, s * .79 - .025, s * .79 + .025, bulat=.01, **C); [b.kotak(x, x + .05, .6, 1.02, s * .79 - .035, s * .79 + .035, 'w_hitam', .006) for x in (-1.98, -.95, .08)]
b.kotak(-2.02, -1.97, .6, .95, -.8, .8, bulat=.01, **C); r = np.random.default_rng(2)
for i in range(34): b.bola((r.uniform(-1.8, 0), r.uniform(.72, 1.0), r.uniform(-.6, .6)), r.uniform(.12, .18), ('w_hijau', 'w_hijau', 'w_oranye', 'w_kuning')[i % 4], 9, 6)
prisma(b, [(1.93, .3), (1.93, .46), (2.05, .44), (2.05, .3)], -.78, .78, 'w_hitam', .03); b.kotak(2.045, 2.055, .32, .43, -.2, .2, 'plat', 0, sisi={'x+': 'plat'}); lampu(b, 1.95, -2.02, .7, .58); lubang_roda(b, (-1.3, 1.25), .3, .78); b.jadi('pikap')

b = Bentuk()                                                     # motor bebek
prisma(b, [(-.62, .5), (-.8, .74), (-.7, .8), (.05, .74), (.12, .6), (.0, .42), (-.3, .4)], -.11, .11, bulat=.03, **C); prisma(b, [(-.74, .77), (-.7, .85), (.0, .8), (.06, .74)], -.13, .13, 'w_hitam', .03)
prisma(b, [(.05, .4), (.12, .46), (.42, .98), (.52, .94), (.34, .5), (.2, .36)], -.17, .17, bulat=.025, **C); prisma(b, [(.36, .92), (.4, 1.08), (.52, 1.08), (.62, .94), (.54, .86)], -.12, .12, bulat=.03, **C)
b.tabung((.4, 1.06, -.32), (.4, 1.06, .32), .016, 'w_hitam', 8); [b.tabung((.4, 1.06, s * .22), (.4, 1.06, s * .34), .024, 'w_hitam', 8) for s in (-1, 1)]; [b.tabung((.42, 1.08, s * .24), (.36, 1.24, s * .3), .006, 'w_krom', 6) for s in (-1, 1)]; [b.bola((.35, 1.27, s * .31), (.015, .04, .055), 'w_hitam', 8, 6) for s in (-1, 1)]
for s in (-1, 1): b.tabung((.48, .9, s * .075), (.66, .28, s * .075), .018, 'w_krom', 8); b.tabung((-.2, .4, s * .1), (-.6, .28, s * .1), .02, 'w_hitam', 8); b.tabung((-.6, .3, s * .12), (-.5, .7, s * .12), .018, 'w_krom', 8); b.tabung((.02, .3, s * .1), (.02, .3, s * .26), .015, 'w_hitam', 6)
b.kotak(-.25, .1, .26, .44, -.1, .1, 'w_logam', .03); b.tabung((-.1, .26, .16), (-.82, .34, .17), .035, 'w_krom', 10); prisma(b, [(.42, .56), (.6, .63), (.86, .5), (.84, .47), (.6, .59), (.44, .53)], -.06, .06, bulat=.01, **C); prisma(b, [(-.62, .56), (-.9, .55), (-1.0, .4), (-.97, .4), (-.88, .52)], -.06, .06, 'w_hitam', .01)
b.bola((.615, .96, 0), (.04, .06, .08), 'w_kuning', 10, 6, mat='lampu'); b.bola((-.81, .73, 0), (.025, .035, .07), 'w_merah', 10, 6, mat='lampu_merah'); b.jadi('motor')

def roda(r, t, nama, jari):
    b = Bentuk(); n = 20                                         # sumbu roda = z
    pr = [(r * .62, -t / 2), (r * .9, -t / 2), (r, -t * .3), (r, t * .3), (r * .9, t / 2), (r * .62, t / 2)]
    b.kisi(n, 5, lambda u, v: (pr[round(v * 5)][0] * math.sin(2 * math.pi * u), pr[round(v * 5)][0] * math.cos(2 * math.pi * u), pr[round(v * 5)][1]), 'w_hitam')
    for s in (-1, 1): b.tabung((0, 0, 0), (0, 0, s * t * .42), r * (.64 if jari == 0 else .2), 'w_krom', 14)
    for i in range(jari or 5): a = 2 * math.pi * i / (jari or 5); b.tabung((0, 0, 0), (r * .66 * math.sin(a), r * .66 * math.cos(a), 0), r * .07, 'w_logam', 6) if jari else [b.tabung((r * .36 * math.sin(a), r * .36 * math.cos(a), s * t * .3), (r * .36 * math.sin(a), r * .36 * math.cos(a), s * t * .45), r * .1, 'w_hitam', 8) for s in (-1, 1)]
    b.jadi(nama)
roda(.3, .18, 'roda', 0); roda(.28, .07, 'roda_motor', 6)
b = Bentuk(); b.bola((0, .2, 0), (.27, .27, .28), 'w_putih', 18, 12, mat='cat'); b.kisi(12, 4, lambda u, v: (.272 * math.sin((u - .5) * 2.2), .06 + v * .17, .282 * math.cos((u - .5) * 2.2)), 'w_es'); b.jadi('helm')

K = dict(mat='kayu', skala=.8)
def gerobak(b, x1, y1, label):
    b.kotak(-.6, x1, .4, y1, -.36, .36, bulat=.012, **K)
    for s in (-1, 1): b.kotak(-.5, x1 - .1, .48, .82, s * .361 - .004, s * .361 + .006, label, .002, sisi={'z+': label, 'z-': label}); b.tabung((-.55, .7, s * .3), (-1.0, .92, s * .3), .02, 'w_coklat', 8); b.kotak(-.5, -.44, 0, .4, s * .3 - .025, s * .3 + .025, bulat=.006, **K)
    b.tabung((-1.0, .92, -.3), (-1.0, .92, .3), .02, 'w_coklat', 8)
b = Bentuk(); gerobak(b, .7, .86, 'rongsok'); r = np.random.default_rng(4)
for i in range(6): x = r.uniform(-.06, .06); b.kotak(-.45 + x, .5 + x, .87 + i * .035, .9 + i * .035, -.3, .3, 'w_krem' if i % 2 else 'w_coklat', .004)
for x, z in ((-.35, .1), (-.15, -.12), (.3, .12)): b.putar([(0, 0), (.06, 0), (.06, .2), (.025, .27), (.025, .31), (0, .31)], 'w_es', 10, (x, 1.08, z))
b.jadi('gerobak_rongsok')
b = Bentuk(); gerobak(b, .7, .9, 'bakso')
for x in (-.55, .62):
    for z in (-.32, .32): b.kotak(x - .02, x + .02, .9, 1.75, z - .02, z + .02, bulat=.004, **K)
b.kotak(-.6, .68, 1.32, 1.35, -.34, .34, bulat=.004, **K); prisma(b, [(-.72, 1.75), (-.68, 1.8), (.78, 1.8), (.82, 1.75)], -.48, .48, 'w_merah', .01)
b.putar([(0, 0), (.17, 0), (.18, .22), (.185, .23), (.0, .25)], 'w_logam', 16, (.35, .9, 0)); [b.putar([(0, 0), (.03, 0), (.07, .05), (.072, .055), (0, .05)], 'w_putih', 12, (x, 1.35 + .02 * k, z)) for x in (-.4, -.2, 0) for z in (-.15, .1) for k in range(3)]; b.bola((.0, 1.66, 0), .05, 'w_kuning', 10, 6, mat='lampu'); b.jadi('gerobak_bakso')

b = Bentuk(); b.putar([(.11, 0), (.11, .08), (.06, .2), (.045, 4.4), (0, 4.4)], 'w_logam', 10); b.tabung((0, 4.3, 0), (0, 4.65, .9), .035, 'w_logam', 8); prisma(b, [(-.1, 4.6), (-.07, 4.7), (.07, 4.7), (.1, 4.6)], .8, 1.25, 'w_logam', .015); b.kotak(-.08, .08, 4.585, 4.602, .86, 1.2, 'w_kuning', .003, mat='lampu'); b.jadi('lampu_jalan')
b = Bentuk(); b.kotak(-.8, .8, .4, .45, -.17, .17, bulat=.012, **K); [b.kotak(x - .03, x + .03, 0, .4, z - .03, z + .03, bulat=.005, **K) for x in (-.7, .7) for z in (-.12, .12)]; b.jadi('bangku')
b = Bentuk(); b.kotak(-.5, .5, .68, .72, -.3, .3, bulat=.01, **K); [b.kotak(x - .025, x + .025, 0, .68, z - .025, z + .025, bulat=.005, **K) for x in (-.42, .42) for z in (-.24, .24)]; [b.putar([(0, 0), (.035, 0), (.04, .1), (0, .09)], 'w_putih', 10, (x, .72, z)) for x, z in ((-.25, .1), (.2, -.08))]; b.jadi('meja_warkop')
b = Bentuk(); b.putar([(0, 0), (.16, 0), (.21, .3), (.225, .32), (0, .3)], 'w_oranye', 14); r = np.random.default_rng(9); [b.bola((r.uniform(-.2, .2), r.uniform(.45, .85), r.uniform(-.2, .2)), r.uniform(.12, .19), 'w_hijau', 9, 6) for _ in range(9)]; b.jadi('pot')
b = Bentuk()                                                     # kanopi lima ruko, lebar 21 m
for i, w in enumerate(('w_oranye', 'w_hijau', 'w_merah', 'w_biru_tua', None)):
    if not w: continue
    x = -10.5 + i * 4.2
    for bal in (False, True): b.kisi(14, 1, lambda u, v: (x + .12 + u * 3.96, 2.62 + v * .42 + .02 * math.sin(u * 44), -1.15 + v * 1.12), w, balik=bal)
    for u in (.2, 4.0): b.tabung((x + u, 0, -1.1), (x + u, 2.64, -1.1), .03, 'w_logam', 8)
b.jadi('kanopi')
for o in bpy.data.objects: print(f"{o.name}: {sum(len(p.vertices) - 2 for p in o.data.polygons)}", end='  ')
print(); ekspor('jalan.glb')
