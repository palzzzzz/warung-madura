"""Karakter bertulang (4 orang, satu rangka, 7 animasi) dan tangan pemain -> public/aset/tokoh.glb"""
import sys, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from dasar import *
from mathutils import Matrix
bersihkan()
V = lambda *a: np.array(a, float)
nm = lambda v: v / np.linalg.norm(v)

# ---------- Rangka (sisi kiri = x positif) ----------
D = nm(V(.62, -.78, .02)); N = nm(V(-.78, -.62, 0)); Zt = V(0, 0, 1)      # arah lengan, telapak, lebar tangan
BAHU = V(.165, 1.055, 0); SIKU = BAHU + D * .235; PERGELANGAN = SIKU + D * .21; TELAPAK = PERGELANGAN + D * .085
T = {'panggul': (V(0, .6, 0), V(0, .74, 0), None), 'perut': (V(0, .74, 0), V(0, .92, 0), 'panggul'), 'dada': (V(0, .92, 0), V(0, 1.1, 0), 'perut'),
     'leher': (V(0, 1.1, 0), V(0, 1.19, 0), 'dada'), 'kepala': (V(0, 1.19, 0), V(0, 1.6, 0), 'leher'),
     'mulut': (V(0, 1.3, .2), V(0, 1.34, .2), 'kepala'), 'mata': (V(0, 1.43, .18), V(0, 1.47, .18), 'kepala')}
JARI = {}
for s, h in ((1, 'L'), (-1, 'R')):
    M = V(s, 1, 1); t = lambda n, a, b, p: T.__setitem__(f'{n}_{h}', (a * M, b * M, p))
    t('bahu', V(.03, 1.06, 0), BAHU, 'dada'); t('lengan', BAHU, SIKU, f'bahu_{h}'); t('hasta', SIKU, PERGELANGAN, f'lengan_{h}'); t('tangan', PERGELANGAN, TELAPAK, f'hasta_{h}')
    for i, (z, L) in enumerate(((.036, .062), (.012, .07), (-.013, .066), (-.037, .052))):       # telunjuk .. kelingking
        a = TELAPAK + Zt * z - D * .004; k = nm(D + Zt * z * 3.2); m_ = a + k * L * .5; b_ = a + k * L
        t(f'jari{i}a', a, m_, f'tangan_{h}'); t(f'jari{i}b', m_, b_, f'jari{i}a_{h}')
    a = PERGELANGAN + D * .022 + Zt * .03; k = nm(D * .55 + Zt * .95 + N * .35)
    t('jempola', a, a + k * .04, f'tangan_{h}'); t('jempolb', a + k * .04, a + nm(k + D * .35) * .078, f'jempola_{h}')
    t('paha', V(.09, .6, 0), V(.1, .335, .008), 'panggul'); t('betis', V(.1, .335, .008), V(.1, .075, -.01), f'paha_{h}'); t('kaki', V(.1, .075, -.01), V(.105, .03, .11), f'betis_{h}')
    t('alis', V(.085, 1.5, .2), V(.085, 1.53, .2), 'kepala')
arm = bpy.data.armatures.new('rangka'); rig = bpy.data.objects.new('rangka', arm); bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
for n, (a, b, p) in T.items():
    e = arm.edit_bones.new(n); e.head, e.tail = ke_blender(a), ke_blender(b)
    if p: e.parent = arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- Permukaan: gabungan bola dan kapsul yang dilebur menjadi satu kulit ----------
def bola_dasar(u, w):
    v = [(math.sin(math.pi * j / w) * math.cos(2 * math.pi * i / u), math.cos(math.pi * j / w), math.sin(math.pi * j / w) * math.sin(2 * math.pi * i / u)) for j in range(1, w) for i in range(u)] + [(0, 1, 0), (0, -1, 0)]
    n = u * (w - 1); f = []
    for j in range(w - 2):
        for i in range(u): k = (i + 1) % u; f += [(j * u + i, j * u + k, (j + 1) * u + k), (j * u + i, (j + 1) * u + k, (j + 1) * u + i)]
    for i in range(u): k = (i + 1) % u; f += [(n, k, i), (n + 1, (w - 2) * u + i, (w - 2) * u + k)]
    return np.array(v), np.array(f)
BESAR, KECIL = bola_dasar(20, 14), bola_dasar(12, 8)
def lebur(isi, vox, muka, halus=6):
    vs, fs, n = [], [], 0
    def tambah(B, r, c):
        nonlocal n; vs.append(B[0] * r + c); fs.append(B[1] + n); n += len(B[0])
    for it in isi:
        if it[0] == 'e': tambah(BESAR, it[2], it[1])
        else:
            _, a, c, ra, rc = it; L = np.linalg.norm(c - a)
            for t in np.linspace(0, 1, max(2, int(L / (min(ra, rc) * .45)) + 1)): tambah(KECIL, ra + (rc - ra) * t, a + (c - a) * t)
    me = bpy.data.meshes.new('t'); me.from_pydata(ke_blender(np.concatenate(vs)).tolist(), [], np.concatenate(fs).tolist()); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox
    m = o.modifiers.new('h', 'SMOOTH'); m.factor = .5; m.iterations = halus
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 1.0
    dg = bpy.context.evaluated_depsgraph_get(); jml = sum(len(p.vertices) - 2 for p in o.evaluated_get(dg).data.polygons); m.ratio = min(1, muka / jml)
    dg = bpy.context.evaluated_depsgraph_get(); h = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); h.calc_loop_triangles()
    v = np.array([p.co for p in h.vertices]); f = np.array([t.vertices for t in h.loop_triangles]); bpy.data.objects.remove(o)
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1), f
# Tebal badan di sekitar tulang: tanpa ini sisi pinggang lebih dekat ke tulang lengan dan ikut tertarik.
TEBAL = {'panggul': .15, 'perut': .15, 'dada': .15, 'leher': .06, 'bahu': .07, 'lengan': .06, 'paha': .09, 'betis': .08}
def bobot(v, tulang, tajam=6, tebal=False):
    d = []
    for n in tulang:
        a, c, _ = T[n]; ab = c - a; t = np.clip((v - a) @ ab / (ab @ ab), 0, 1); d.append(np.linalg.norm(v - a - t[:, None] * ab, axis=1) + 1e-4)
        if tebal: d[-1] = np.maximum(d[-1] - TEBAL.get(n.split('_')[0], 0), 0) + .035
    w = 1 / np.array(d).T ** tajam; k = np.argsort(-w, 1)[:, :4]; z = np.zeros_like(w); np.put_along_axis(z, k, np.take_along_axis(w, k, 1), 1); return z / z.sum(1, keepdims=True)
class Orang:
    def __init__(s): s.b = []
    def pakai(s, vf, warna, tulang, tajam=6, kain=None): v, f = vf; c = np.array([warna(p) for p in v]) if callable(warna) else np.tile(warna, (len(v), 1)); s.b.append((v, f, c, list(tulang), bobot(v, tulang, tajam, 'perut' in tulang), kain)); return s
    def kain(s, me, v):
        """Kain memakai tekstur berulang, supaya motifnya tajam tanpa menambah segitiga."""
        uv, idx, nama = [], [], sorted({b[5] for b in s.b if len(b) > 5 and b[5]}); o = 0
        if not nama: return
        for n in nama: me.materials.append(bahan(n))
        for b in s.b:
            k = b[5] if len(b) > 5 else None; q = b[0][b[1]]; idx += [nama.index(k) + 1 if k else 0] * len(q)
            if k == 'kain_warga': a = np.arctan2(q[..., 0], q[..., 2]) / (2 * np.pi); a = np.where((a.max(1) - a.min(1))[:, None] > .5, np.where(a < 0, a + 1, a), a); uv.append(np.stack([a * 8, q[..., 1] / .137], -1))
            elif k:
                n = np.abs(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])); m = n.argmax(1)[:, None]; x, y, z = q[..., 0], q[..., 1], q[..., 2]
                uv.append(np.stack([np.where(m == 0, z, x), np.where(m == 1, z, y)], -1) / .24)
            else: uv.append(np.zeros((len(q), 3, 2)))
        me.polygons.foreach_set('material_index', idx); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate(uv).ravel())
    def jadi(s, nama):
        v = np.concatenate([b[0] for b in s.b]); o_ = np.cumsum([0] + [len(b[0]) for b in s.b]); f = np.concatenate([b[1] + o for b, o in zip(s.b, o_)]); c = np.concatenate([b[2] for b in s.b])
        me = bpy.data.meshes.new(nama); me.from_pydata(ke_blender(v).tolist(), [], f.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(f)); me.materials.append(bahan('kulit')); s.kain(me, v)
        a = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color_srgb', np.concatenate([c, np.ones((len(c), 1))], 1).ravel()); me.color_attributes.active_color = a
        o = bpy.data.objects.new(nama, me); bpy.context.scene.collection.objects.link(o)
        for b, k in zip(s.b, o_):
            for j, n in enumerate(b[3]):
                g = o.vertex_groups.get(n) or o.vertex_groups.new(name=n)
                for i in np.nonzero(b[4][:, j] > .01)[0]: g.add([int(i + k)], float(b[4][i, j]), 'REPLACE')
        o.parent = rig; m = o.modifiers.new('rangka', 'ARMATURE'); m.object = rig; print(nama, len(f), 'segitiga'); return o
hx = lambda h: V(*[int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
E_ = lambda c, r: ('e', V(*c), V(*(r if hasattr(r, '__len__') else (r,) * 3)))
K_ = lambda a, b, r, r2=None: ('k', V(*a), V(*b), r, r if r2 is None else r2)
sisi = lambda p, s: V(p[0] * s, p[1], p[2])
TUBUH = ['panggul', 'perut', 'dada', 'leher', 'bahu_L', 'bahu_R', 'lengan_L', 'lengan_R']

def lengan(s, muka=1900):
    """Lengan bawah sampai ujung jari, satu permukaan utuh."""
    h = 'L' if s > 0 else 'R'; q = lambda n: (T[f'{n}_{h}'][0], T[f'{n}_{h}'][1]); a, b = q('lengan'); c = q('hasta')[1]; t = q('tangan')[1]; m = V(s, 1, 1); d = D * m
    isi = [('k', a, b, .054, .046), ('k', b, c, .045, .034)]
    for z in (-.026, -.009, .009, .026): isi.append(('k', c + d * .012 + Zt * z * .7, t + Zt * z, .02, .019))
    for i, r in enumerate((.0142, .0148, .0142, .0128)): x, y = q(f'jari{i}a'); isi += [('k', x, y, r, r * .97), ('k', y, q(f'jari{i}b')[1], r * .97, r * .88)]
    x, y = q('jempola'); isi += [('k', x - Zt * .012, y, .02, .0165), ('k', y, q('jempolb')[1], .0165, .0145)]
    tl = [f'{n}_{h}' for n in ('bahu', 'lengan', 'hasta', 'tangan', 'jari0a', 'jari0b', 'jari1a', 'jari1b', 'jari2a', 'jari2b', 'jari3a', 'jari3b', 'jempola', 'jempolb')]
    return lebur(isi, .0052, muka, 5), tl
LENGAN = {s: lengan(s) for s in (1, -1)}
def kepala(o, kulit, alis_c, bibir='#a8433c', kumis=None):
    gelap = kulit * V(.86, .74, .7)
    isi = [E_((0, 1.4, 0), (.225, .222, .212)), E_((0, 1.31, .03), (.17, .13, .165)), K_((0, 1.06, -.01), (0, 1.22, -.01), .068)]
    for s in (1, -1): isi.append(E_((s * .222, 1.38, -.01), (.032, .05, .036)))
    o.pakai(lebur(isi, .012, 2600), lambda p: kulit * (1 - .1 * math.exp(-((abs(p[0]) - .13) ** 2 + (p[1] - 1.33) ** 2) / .0016) * V(0, 1, 1)) if p[2] > .08 else kulit, ['leher', 'kepala', 'dada'], 8)
    o.pakai(lebur([E_((0, 1.375, .216), (.03, .026, .03))], .006, 160), gelap * 1.08, ['kepala'])
    for s, h in ((1, 'L'), (-1, 'R')):
        o.pakai(lebur([E_((s * .083, 1.432, .184), (.04, .048, .022))], .005, 260), V(1, 1, 1), ['mata']); o.pakai(lebur([E_((s * .08, 1.43, .204), (.021, .027, .008))], .003, 160), hx('#2a1710'), ['mata'])
        o.pakai(lebur([E_((s * .073, 1.442, .2115), (.007, .008, .004))], .0018, 60), V(1, 1, 1), ['mata'])
        o.pakai(lebur([K_((s * .045, 1.497, .197), (s * .085, 1.506, .188), .0085), K_((s * .085, 1.506, .188), (s * .125, 1.494, .166), .0085, .006)], .004, 160), alis_c, [f'alis_{h}'])
    o.pakai(lebur([E_((0, 1.3, .193), (.042, .016, .014))], .004, 160), hx('#6b1a1a'), ['mulut'])
    o.pakai(lebur([K_((-.04, 1.283, .19), (0, 1.278, .196), .007), K_((0, 1.278, .196), (.04, 1.283, .19), .007)], .0035, 160), hx(bibir), ['mulut'])
    if kumis is not None: o.pakai(lebur([K_((0, 1.338, .21), (s * .066, 1.322, .182), .015, .007) for s in (1, -1)], .005, 220), kumis, ['kepala'])
def celana(o, warna, sampai=.09, r=.082, sepatu='#3a2418', kulit=None):
    kaki = lambda s: [K_((s * .088, .6, 0), (s * .1, .335, .006), .1, r), K_((s * .1, .335, .006), (s * .1, sampai, -.008), r, r * .84)]
    tl = ['panggul', 'perut', 'paha_L', 'paha_R', 'betis_L', 'betis_R']; o.pakai(lebur([E_((0, .635, 0), (.185, .1, .14))] + kaki(1) + kaki(-1), .012, 1700), warna, tl)
    for s, h in ((1, 'L'), (-1, 'R')):
        if kulit is not None:                          # sandal jepit dan jari kaki
            isi = [K_((s * .1, .3, .004), (s * .1, .07, -.012), .055, .042), K_((s * .1, .05, -.02), (s * .105, .042, .07), .042, .046)] + [K_((s * .1 + x, .038, .09), (s * .1 + x * 1.2, .034, .125 - abs(x - s * -.02) * .4), .0155, .014) for x in (-.034, -.012, .011, .033)]
            o.pakai(lebur(isi, .0075, 800), kulit, [f'betis_{h}', f'kaki_{h}']); o.pakai(lebur([K_((s * .1, .012, -.045), (s * .105, .012, .1), .05, .056)], .01, 220), hx('#2f6fc2'), [f'kaki_{h}'])
            o.pakai(lebur([K_((s * .1, .062, .1), (s * .1 - .045, .058, .02), .009), K_((s * .1, .062, .1), (s * .1 + .045, .058, .02), .009)], .005, 160), hx('#e8452f'), [f'kaki_{h}'])
        else: o.pakai(lebur([K_((s * .1, .062, -.03), (s * .106, .05, .1), .056, .06), K_((s * .1, .03, -.03), (s * .106, .03, .1), .058, .062)], .009, 420), hx(sepatu), [f'kaki_{h}'])
def baju(o, warna, perut=.0, bawah=.6, lengan_=.62, muka=2600, kain=None):
    isi = [E_((0, 1.0, 0), (.185, .12, .125)), K_((0, .96, 0), (0, bawah + .1, .012 + perut * .4), .15, .155 + perut), E_((0, .74, .03 + perut * .3), (.185 + perut * .5, .15, .15 + perut))]
    if bawah < .6: isi += [K_((s * .05, .62, 0), (s * .085, bawah, 0), .165, .15) for s in (1, -1)] + [K_((0, .62, 0), (0, bawah, 0), .165, .16)]
    for s in (1, -1): a = sisi(BAHU, s); isi += [K_((s * .1, 1.05, 0), a, .08, .075), K_(a, a + sisi(D, s) * .235 * lengan_, .073, .069)]
    o.pakai(lebur(isi, .0125, muka, 8), warna, TUBUH + (['paha_L', 'paha_R'] if bawah < .6 else []), 5, kain)
def pasang_lengan(o, kulit):
    for s in (1, -1): vf, tl = LENGAN[s]; o.pakai(vf, kulit, tl, 7)
RAMBUT = lambda extra=(): [E_((0, 1.462, -.04), (.238, .2, .212)), E_((0, 1.34, -.12), (.18, .15, .12))] + list(extra)

# Bapak buru-buru: kemeja biru berkerah, jam tangan, kumis
kl = hx('#d99a68'); o = Orang(); kepala(o, kl, hx('#20160f'), kumis=hx('#20160f')); pasang_lengan(o, kl); celana(o, hx('#4a4038'))
baju(o, lambda p: hx('#2f62c4') if (p[1] * 100) % 9 > 1.4 else hx('#7ea6ea'), .035)
o.pakai(lebur([K_((s * .0, 1.115, .095), (s * .085, 1.14, .015), .02, .024) for s in (1, -1)] + [K_((s * .085, 1.14, .015), (0, 1.15, -.085), .024) for s in (1, -1)], .008, 420), hx('#e9f0ff'), ['dada', 'leher'])
for y, z in ((1.02, .131), (.94, .151), (.86, .176), (.78, .191)): o.pakai(lebur([E_((0, y, z), (.011, .011, .008))], .003, 60), V(1, 1, 1), ['dada', 'perut'])
pg = T['tangan_L'][0]; o.pakai(lebur([K_(pg - D * .012 + Zt * .038 * math.sin(a) + np.cross(D, Zt) * .038 * math.cos(a), pg - D * .012 + Zt * .038 * math.sin(a + .5) + np.cross(D, Zt) * .038 * math.cos(a + .5), .009) for a in np.arange(0, 6.3, .5)], .005, 420), hx('#c9a23a'), ['hasta_L'])
o.pakai(lebur(RAMBUT([E_((s * .1, 1.55, .1), (.11, .05, .08)) for s in (1, -1)]), .012, 1100), hx('#241a14'), ['kepala']); o.jadi('buru')

# Mas keramas: bertelanjang dada, handuk, busa
kl = hx('#e2a878'); o = Orang(); kepala(o, kl, hx('#2a1b12')); pasang_lengan(o, kl); celana(o, hx('#2d3f6b'), .3, .088, kulit=kl); baju(o, kl, .0, lengan_=.9)
for s in (1, -1): o.pakai(lebur([E_((s * .075, .985, .121), (.012, .01, .006))], .003, 60), kl * V(.72, .55, .5), ['dada'])
o.pakai(lebur([K_((0, .72, .015), (0, .42, .015), .2, .205), E_((.1, .7, .16), (.05, .04, .03))], .013, 1100), lambda p: hx('#3fb7cf') if (p[1] * 100) % 11 > 2.6 else hx('#e9fbff'), ['panggul', 'perut', 'paha_L', 'paha_R'], 4)
o.pakai(lebur(RAMBUT(), .013, 700), hx('#2a1b12'), ['kepala'])
r = np.random.default_rng(5); busa = [E_((0, 1.6, -.02), (.15, .1, .14))]
for i in range(34): a = r.uniform(0, 6.28); e = r.uniform(.12, 1.25); busa.append(E_((.225 * math.sin(e) * math.sin(a), 1.46 + .2 * math.cos(e), -.02 + .21 * math.sin(e) * math.cos(a) * (1 if math.cos(a) < 0 else .85)), r.uniform(.04, .075)))
busa.append(E_((.15, 1.36, .13), .03)); o.pakai(lebur(busa, .011, 2200, 3), lambda p: V(1, 1, 1) if math.sin(p[0] * 60) * math.sin(p[1] * 50) > -.6 else hx('#dff3fb'), ['kepala']); o.jadi('keramas')

# Ibu penawar: daster bintik, sanggul, anting, tas belanja anyaman
kl = hx('#e6ae80'); o = Orang(); kepala(o, kl, hx('#2b1a12'), '#d0342f'); pasang_lengan(o, kl)
baju(o, V(1, 1, 1), .02, .28, .7, 3200, 'kain_ibu'); celana(o, hx('#c93a86'), .3, .06, kulit=kl)
o.pakai(lebur(RAMBUT([E_((0, 1.66, -.13), (.1, .085, .095)), E_((.09, 1.55, .09), (.11, .055, .085)), E_((-.11, 1.54, .09), (.08, .05, .08))]), .012, 1300), hx('#33201a'), ['kepala'])
for s in (1, -1): o.pakai(lebur([E_((s * .236, 1.318, .0), .016)], .004, 80), hx('#f0c02c'), ['kepala'])
tp = T['tangan_L'][1]; c = tp + V(.0, -.2, 0); keranjang = [K_((c[0], c[1] - .05, z), (c[0], c[1] + .05, z), .045, .055) for z in np.linspace(-.09, .09, 5)]
o.pakai(lebur(keranjang, .012, 900), lambda p: hx('#3fa65a') if (int(math.floor(p[1] * 34)) + int(math.floor(p[2] * 34))) % 2 else hx('#f4d23c'), ['hasta_L'])
o.pakai(lebur([K_((c[0], c[1] + .08, .09 * math.cos(a)) if 0 else tuple(c + V(0, .07 + .13 * math.sin(a), .085 * math.cos(a))), tuple(c + V(0, .07 + .13 * math.sin(a + .32), .085 * math.cos(a + .32))), .009) for a in np.arange(0, 3.0, .32)], .005, 420), hx('#2f8a48'), ['hasta_L']); o.jadi('ibu')

# Warga: kaus hijau dan sarung kotak-kotak
kl = hx('#c98a5c'); o = Orang(); kepala(o, kl, hx('#1d1510'), kumis=hx('#1d1510')); pasang_lengan(o, kl); celana(o, hx('#6b2d3a'), .3, .06, kulit=kl)
baju(o, lambda p: hx('#4f8a45') if abs(p[1] - .95) > .03 else hx('#f1e6b8'), .02)
o.pakai(lebur([K_((s * .04, .7, .01), (s * .06, .2, .005), .17, .15) for s in (1, -1)] + [K_((0, .7, .01), (0, .2, .01), .175, .16), E_((0, .73, .15), (.07, .035, .04))], .0125, 2400), V(1, 1, 1), ['panggul', 'perut', 'paha_L', 'paha_R', 'betis_L', 'betis_R'], 4, 'kain_warga')
o.pakai(lebur(RAMBUT([E_((0, 1.56, .08), (.17, .05, .09))]), .012, 1000), hx('#1d1510'), ['kepala']); o.jadi('warga')

# ---------- Versi ringan untuk orang lewat ----------
for n in ('buru', 'ibu', 'warga'):
    a = bpy.data.objects[n]; o = bpy.data.objects.new('t', a.data); bpy.context.scene.collection.objects.link(o)   # grup titik tersimpan di mesh, jadi ikut tersalin
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .2; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); bpy.data.objects.remove(o)
    o = bpy.data.objects.new(n + '_jauh', me); bpy.context.scene.collection.objects.link(o)
    me.color_attributes.active_color = me.color_attributes['Color']; o.parent = rig; m = o.modifiers.new('rangka', 'ARMATURE'); m.object = rig; print(o.name, len(me.polygons), 'segitiga')

# ---------- Animasi ----------
REST = {b.name: np.array(b.matrix_local.to_3x3()) for b in arm.bones}
AX = lambda k, d: np.array(Matrix.Rotation(math.radians(d), 3, tuple(ke_blender(V(*k)))))
def antar(a, b):
    a, b = nm(a), nm(b); c = np.cross(a, b); w = 1 + a @ b
    if w < 1e-6: return np.diag([-1., -1., 1.])
    k = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]]); return np.eye(3) + k + k @ k / w
def pose(arah={}, putar={}, geser=(0, 0, 0)):
    """arah: arah dunia tulang; putar: [(sumbu, derajat)] dalam pose dasar, sebelum arah."""
    G = {}
    for n, (a, b, p) in T.items():
        P = G[p] if p else np.eye(3); R = P
        for k, d in putar.get(n, []): R = R @ AX(k, d)
        if n in arah: R = antar(R @ ke_blender(b - a), ke_blender(V(*arah[n]))) @ R
        G[n] = R; pb = rig.pose.bones[n]; pb.rotation_mode = 'QUATERNION'; L = REST[n].T @ P.T @ R @ REST[n]; pb.rotation_quaternion = Matrix(L.tolist()).to_quaternion()
    rig.pose.bones['panggul'].location = tuple(REST['panggul'].T @ ke_blender(V(*geser)))
def genggam(h, d, telunjuk=None, jempol=None):
    s = 1 if h == 'L' else -1; r = {}
    for i in range(4):
        k = telunjuk if i == 0 and telunjuk is not None else d
        for x, f in (('a', .9), ('b', 1.1)): r[f'jari{i}{x}_{h}'] = [((0, 0, 1), -s * k * f)]
    j = d * .5 if jempol is None else jempol; r[f'jempola_{h}'] = [((0, 1, 0), s * j * .5)]; r[f'jempolb_{h}'] = [((0, 1, 0), s * j)]; return r
def tangan(h, atas, bawah, ujung=None, puntir=0):
    s = 1 if h == 'L' else -1; g = lambda v: (v[0] * s, v[1], v[2]); a = {f'lengan_{h}': g(atas), f'hasta_{h}': g(bawah), f'tangan_{h}': g(ujung or bawah)}
    return a, ({f'hasta_{h}': [(D * V(s, 1, 1), s * puntir)]} if puntir else {})
def kaki(h, paha, lutut):
    a, b = math.radians(paha), math.radians(paha - lutut); x = .03 if h == 'L' else -.03
    return {f'paha_{h}': (x, -math.cos(a), math.sin(a)), f'betis_{h}': (0, -math.cos(b), math.sin(b)), f'kaki_{h}': (x * .8, -.36 + .4 * math.sin(b), .92)}
def rakit(L, R, kl=(2, 3), kr=(2, 3), gl=18, gr=18, badan=(0, 0, 0), kepala=(0, 0, 0), geser=(0, 0, 0), tel=None):
    a, p = {}, {}
    for x, y in (tangan('L', *L), tangan('R', *R)): a |= x; p |= y
    a |= kaki('L', *kl) | kaki('R', *kr); p |= genggam('L', gl) | genggam('R', gr, tel); E = lambda v: [((0, 1, 0), v[1]), ((1, 0, 0), v[0]), ((0, 0, 1), v[2])]
    p['perut'] = E([k * .5 for k in badan]); p['dada'] = E([k * .5 for k in badan]); p['kepala'] = E(kepala); pose(a, p, geser)
SANTAI = ((.3, -.95, .02), (.12, -.96, .25)); sn = lambda t, f=0: math.sin(2 * math.pi * (t + f))
def ayun(d, siku): a = math.radians(d); b = math.radians(d + siku); return ((.27, -math.cos(a), math.sin(a)), (.1, -math.cos(b), math.sin(b)))
def berdiri(t): rakit(SANTAI, SANTAI, badan=(1.2 * sn(t), 0, 0), kepala=(1.5 * sn(t, .2), 4 * sn(t, .1), 0), geser=(0, -.004 + .003 * sn(t), 0))
def jalan(t): s = sn(t); rakit(ayun(-24 * s, 16), ayun(24 * s, 16), (26 * s, 8 + 34 * max(0, sn(t, .28))), (-26 * s, 8 + 34 * max(0, sn(t, .78))), badan=(3, 7 * s, 0), kepala=(-1, -4 * s, 0), geser=(0, -.018 + .016 * abs(sn(t, .25)), 0))
def lari(t): s = sn(t); rakit(ayun(-46 * s - 8, 88), ayun(46 * s - 8, 88), (44 * s + 8, 20 + 66 * max(0, sn(t, .28))), (-44 * s + 8, 20 + 66 * max(0, sn(t, .78))), 62, 62, (15, 12 * s, 0), (-9, -8 * s, 0), (0, -.03 + .05 * abs(sn(t, .25)), 0))
def menunjuk(t): k = .05 * sn(t * 2); rakit(SANTAI, ((.72, -.3 + k, .62), (.42, .5 + k, .76)), gr=78, tel=2, badan=(4, 5, 0), kepala=(1 + 2 * sn(t), 0, 0))
def marah(t): k = .16 * sn(t * 2); rakit(((.55, -.72, .4), (-.12, .72 + k, .62)), ((.55, -.72, .4), (-.12, .72 - k, .62)), gl=80, gr=80, badan=(9 + 2 * sn(t * 2), 0, 2 * sn(t)), kepala=(3 + 3 * sn(t * 2), 7 * sn(t), 0), geser=(0, -.008 + .008 * abs(sn(t)), 0))
def garuk(t): k = .09 * sn(t * 3); rakit(SANTAI, ((.9, .34, .2), (-.42 + k * .5, .88, -.02 + k)), gr=34 + 12 * sn(t * 3), badan=(0, 0, -2), kepala=(4, -6, -9 + sn(t)))
def bayar(t): k = .5 - .5 * math.cos(2 * math.pi * t); k = min(1, k * 1.7); rakit(SANTAI, ((.3, -.95 + .5 * k, .02 + .78 * k), (.12 - .05 * k, -.96 + 1.0 * k, .25 + .7 * k), None, -95 * k), gr=22, badan=(5 * k, 0, 0), kepala=(4 * k, 0, 0))
def duduk(t): L = ((.22, -.72, .62), (-.02, -.12 + .02 * sn(t), 1)); rakit(L, L, (80, 78), (80, 78), 45, 45, (6 + sn(t), 0, 0), (-4, 5 * sn(t, .2), 0))
def dorong(t): s = sn(t); L = ((.12, -.72, .6), (.0, -.05, 1)); rakit(L, L, (24 * s, 8 + 32 * max(0, sn(t, .28))), (-24 * s, 8 + 32 * max(0, sn(t, .78))), 60, 60, (10, 0, 0), (-7, 0, 0), (0, -.02 + .014 * abs(sn(t, .25)), 0))
def jongkok(t):
    """Montir: jongkok sambil memutar kunci di depannya."""
    k = .16 * sn(t * 2); rakit(((.2, -.75, .62), (-.12, -.42 + .3 * k, .9)), ((.16, -.7, .7), (-.2 + k, -.3 - k, .93)), (98, 138), (92, 136), 50, 64, (24 + 2 * sn(t), 0, 0), (-10, 6 * sn(t), 0), (0, -.36, -.06))
def melayani(t): k = .5 - .5 * math.cos(2 * math.pi * t); rakit(((.25, -.85, .45), (-.15, -.1 + .2 * k, 1)), ((.25, -.85, .45), (-.3 + .5 * k, -.05, 1)), gl=40, gr=40, badan=(4, 8 * sn(t), 0), kepala=(6, 4 * sn(t), 0))
rig.animation_data_create(); LEWAT = {'mulut', 'mata', 'alis_L', 'alis_R'}
for nama, fn, dtk, n in (('berdiri', berdiri, 2.6, 8), ('jalan', jalan, .82, 12), ('lari', lari, .52, 12), ('menunjuk', menunjuk, 1.4, 12), ('marah', marah, .9, 16), ('garuk', garuk, 1.5, 24), ('bayar', bayar, 1.8, 16), ('duduk', duduk, 3.0, 8), ('dorong', dorong, .9, 12), ('jongkok', jongkok, 2.2, 16), ('melayani', melayani, 2.8, 10)):
    act = bpy.data.actions.new(nama); act.use_fake_user = True; rig.animation_data.action = act
    for i in range(n + 1):
        fn(i / n); f = i / n * dtk * 24
        for pb in rig.pose.bones:
            if pb.name not in LEWAT: pb.keyframe_insert('rotation_quaternion', frame=f)
        rig.pose.bones['panggul'].keyframe_insert('location', frame=f)
pose(); rig.animation_data.action = bpy.data.actions['berdiri']

# ---------- Tangan pemain (diam, sudah menggenggam) ----------
def tangan_pemain(nama, tekuk, jempol):
    """Lengan kanan; hasil: lengan ke arah -z, telapak ke atas, pusat di telapak."""
    rig.animation_data.action = None; pose({}, genggam('R', tekuk, None, jempol)); bpy.context.view_layer.update()
    (v, f), tl = LENGAN[-1]; w = bobot(v, tl, 7); vb = ke_blender(v); h = np.zeros_like(vb)
    for j, n in enumerate(tl): M = np.array(rig.matrix_world @ rig.pose.bones[n].matrix @ arm.bones[n].matrix_local.inverted()); h += w[:, j:j + 1] * (vb @ M[:3, :3].T + M[:3, 3])
    v = np.stack([h[:, 0], h[:, 2], -h[:, 1]], 1); d, n_ = D * V(-1, 1, 1), N * V(-1, 1, 1); sb = np.array([np.cross(d, n_), n_, -d]); v = (v - T['tangan_R'][1]) @ sb.T
    ok = v[:, 2] < .33; f = f[ok[f].all(1)]; kulit = np.tile(hx('#dca070'), (len(v), 1))
    o = Orang(); o.b.append((v, f, kulit, [], np.zeros((len(v), 0))))
    lk = lebur([K_((v[(v[:, 2] > z - .01) & (v[:, 2] < z + .01)].mean(0)), v[(v[:, 2] > z + .05) & (v[:, 2] < z + .07)].mean(0), .054, .058) for z in (.15, .2, .25)], .009, 700)
    o.b.append((lk[0], lk[1], np.array([hx('#b5342a') if (p[2] * 100) % 6 > 1.2 else hx('#f4ead6') for p in lk[0]]), [], np.zeros((len(lk[0]), 0))))
    x = o.jadi(nama); x.parent = None; x.modifiers.clear()
tangan_pemain('tangan_kecil', 38, 30); tangan_pemain('tangan_besar', 22, 10)
pose(); rig.animation_data.action = bpy.data.actions['berdiri']
ekspor('tokoh.glb', export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_vertex_color='ACTIVE', export_skins=True, export_optimize_animation_size=True)
