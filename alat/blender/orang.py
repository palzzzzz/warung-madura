"""Manusia realistis untuk render Blender. Tubuh dari MPFB (MakeHuman), aset CC0; posenya disalin dari tulang karakter game.
Butuh folder D:/bahan-blender (lihat KREDIT.md) dan BLENDER_USER_RESOURCES yang menunjuk ke folder `pengguna` di dalamnya."""
import importlib, math, os, pathlib
import bpy
from mathutils import Matrix, Vector
BAHAN = pathlib.Path(os.environ.get('WARUNG_BAHAN', 'D:/bahan-blender')); ASET = BAHAN / 'aset'; M = 'bl_ext.user_default.mpfb'
B = lambda p: Vector((p[0], -p[2], p[1]))      # sumbu three.js -> Blender
_d = {}
def layanan():
    if not _d:
        bpy.ops.preferences.addon_enable(module=M)
        _d['H'] = importlib.import_module(M + '.services.humanservice').HumanService
        _d['T'] = importlib.import_module(M + '.services.targetservice').TargetService
    return _d['H'], _d['T']

# gender 1 = laki-laki; umur 0.5 = 25 tahun, 1 = 90 tahun
RAGA = {
    'bapak': dict(gender=1, age=.76, weight=.72, muscle=.5, height=.42, kulit='middleage_asian_male', gelap=(.56, .42, .34), baju='male_casualsuit01', rambut='short04', alis='eyebrow009', sepatu='shoes04', kumis=True),
    'mas': dict(gender=1, age=.5, weight=.45, muscle=.55, height=.5, kulit='young_asian_male', gelap=(.62, .48, .40), baju='male_casualsuit06', rambut='short04', alis='eyebrow001', sepatu='shoes05'),
    'abang': dict(gender=1, age=.58, weight=.55, muscle=.6, height=.48, kulit='middleage_asian_male', gelap=(.50, .38, .31), baju='male_casualsuit03', rambut='short01', alis='eyebrow009', sepatu='shoes02'),
    'ibu': dict(gender=0, age=.64, weight=.66, muscle=.42, height=.42, kulit='middleage_asian_female', gelap=(.66, .51, .42), baju='female_elegantsuit01', rambut='braid01', alis='eyebrow005', sepatu='shoes03'),
    'penjual': dict(gender=1, age=.55, weight=.52, muscle=.58, height=.5, kulit='young_asian_male', gelap=(.60, .46, .37), baju='male_casualsuit06', rambut='short04', alis='eyebrow009', sepatu='shoes04', kumis=True),
    'mbak': dict(gender=0, age=.5, weight=.48, muscle=.45, height=.5, kulit='young_asian_female', gelap=(.72, .57, .48), baju='female_casualsuit01', rambut='ponytail01', alis='eyebrow010', sepatu='shoes06'),
}
def _berkas(jenis, nama): return str(next((ASET / jenis / nama).glob('*.mhclo')))

def _warnai(o, warna, kuat=1.0):
    """Mengalikan warna tekstur pada setiap bahan objek."""
    for s in o.material_slots:
        m = s.material = s.material.copy(); n = m.node_tree
        for p in [x for x in n.nodes if x.type == 'BSDF_PRINCIPLED']:
            k = p.inputs['Base Color']
            x = n.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = kuat
            if k.links: n.links.new(k.links[0].from_socket, x.inputs['A'])
            else: x.inputs['A'].default_value = k.default_value
            x.inputs['B'].default_value = (*warna, 1); n.links.new(x.outputs['Result'], k)
    return o

def _kaos(o, baju, warna, belang=False):
    """Kaos polos tanpa logo dalam warna pilihan; celananya tetap."""
    from PIL import Image, ImageFilter
    import numpy as np
    f = BAHAN / 'baju' / f"{baju}_{'%02x%02x%02x' % tuple(int(c * 255) for c in warna)}{'_belang' if belang else ''}.png"
    if not f.exists():
        f.parent.mkdir(exist_ok=True); im = Image.open(ASET / 'clothes' / baju / f'{baju}_diffuse.png').convert('RGB').resize((1400, 1400))
        cewek = baju.startswith('female'); tambal = [((492, 108, 614, 218), (100, 108))] if cewek else [((136, 78, 210, 124), (136, 170)), ((308, 80, 442, 146), (308, 160))]
        for (x0, y0, x1, y1), (sx, sy) in tambal:
            m = Image.new('L', ((x1 - x0) * 2, (y1 - y0) * 2), 0); m.paste(255, (10, 10, m.width - 10, m.height - 10)); im.paste(im.crop((sx * 2, sy * 2, sx * 2 + m.width, sy * 2 + m.height)), (x0 * 2, y0 * 2), m.filter(ImageFilter.GaussianBlur(5)))
        a = np.asarray(im).astype(float) / 255; y, x = np.mgrid[:1400, :1400] / 2
        kaos = ((y < 300) | ((x > 505) & (y > 395) & (y < 600))) if cewek else (y < 296); lis = (a[..., 0] > a[..., 2] + .2)
        l = a.mean(-1); dasar = np.median(l[200:360, 200:300]); t = np.clip((l / dasar), .55, 1.25)[..., None] * np.array(warna); t[lis] = np.array(warna) * .6
        if belang:                                                            # kaos belang merah putih
            putih = np.clip(l / dasar, .6, 1.2)[..., None] * np.array((.80, .77, .71)); g = (y % 26) < 13; g |= (y < 24); t[~g] = putih[~g]
        a[kaos] = t[kaos]
        Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).save(f)
    g = bpy.data.images.load(str(f), check_existing=True)
    for sl in o.material_slots:
        for n in sl.material.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image and 'diffuse' in n.image.name: n.image = g

def _sudut(rig, nama, arah):
    """Memutar satu tulang sampai searah `arah` (dunia)."""
    b = rig.pose.bones.get(nama)
    if not b or arah.length < 1e-5: return
    bpy.context.view_layer.update()
    a = rig.matrix_world.to_3x3().inverted() @ arah; q = (b.tail - b.head).rotation_difference(a); h = b.head.copy()
    b.matrix = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ b.matrix

def _kumis(tubuh, rig):
    """Kumis dari helai rambut sungguhan (kurva), menempel di atas bibir."""
    import random
    r = random.Random(4); bpy.context.view_layer.update()
    g = tubuh.evaluated_get(bpy.context.evaluated_depsgraph_get()); mw = tubuh.matrix_world; iv = mw.inverted(); R3 = rig.matrix_world.to_3x3().normalized()
    kepala = rig.matrix_world @ rig.pose.bones['head'].head; kanan, maju, atas = R3 @ Vector((1, 0, 0)), R3 @ Vector((0, -1, 0)), Vector((0, 0, 1))
    def kena(x, z):
        ok, p, n, _i = g.ray_cast(iv @ (kepala + kanan * x + atas * z + maju * .4), (iv.to_3x3() @ -maju).normalized())
        return (mw @ p, (mw.to_3x3() @ n).normalized()) if ok else (None, None)
    # Ujung hidung = titik paling maju; bibir atas mulai dari lekuk di bawahnya.
    profil = [(z / 1000, (kena(0, z / 1000)[0] - kepala).dot(maju)) for z in range(-20, 120) if kena(0, z / 1000)[0]]
    hidung = max(profil, key=lambda q: q[1])[0]; lekuk = min((q for q in profil if hidung - .026 < q[0] < hidung - .004), key=lambda q: q[1])[0]
    c = bpy.data.curves.new('kumis', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .00013; c.bevel_resolution = 0
    for _ in range(1500):
        u = r.uniform(-1, 1); p, n = kena(u * .027, lekuk - .001 - r.random() * (.0085 - .003 * abs(u)) - .005 * u * u)
        if p is None: continue
        l = r.uniform(.004, .008); s = c.splines.new('POLY'); s.points.add(2); turun = (kanan * (u * .8 + r.uniform(-.2, .2)) - atas * .75).normalized()
        for i, f in enumerate((0, .5, 1)): s.points[i].co = (*(p + n * (.0014 * math.sin(f * 2.2)) + turun * l * f), 1); s.points[i].radius = 1 - .7 * f
    m = bpy.data.materials.new('kumis'); m.use_nodes = True; q = m.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (.012, .009, .007, 1); q.inputs['Roughness'].default_value = .5
    c.materials.append(m); o = bpy.data.objects.new('kumis', c); bpy.context.scene.collection.objects.link(o); o.parent = rig; o.parent_type = 'BONE'; o.parent_bone = 'head'; bpy.context.view_layer.update()
    o.matrix_world = Matrix.Identity(4); return o

def _kulit(b, warna, kasar=.52):
    """Menggelapkan kulit di dalam kelompok node buatan MPFB, tepat sesudah gambar kulitnya."""
    sudah = set()
    def telusur(n):
        if n in sudah: return
        sudah.add(n)
        for x in list(n.nodes):
            if x.type == 'GROUP' and x.node_tree: telusur(x.node_tree)
            if x.type == 'TEX_IMAGE' and x.image and 'diffuse' in x.image.name.lower():
                tuju = [l.to_socket for l in x.outputs['Color'].links]
                k = n.nodes.new('ShaderNodeMix'); k.data_type = 'RGBA'; k.blend_type = 'MULTIPLY'; k.inputs['Factor'].default_value = 1; k.inputs['B'].default_value = (*warna, 1)
                n.links.new(x.outputs['Color'], k.inputs['A'])
                for t in tuju: n.links.new(k.outputs['Result'], t)
    for s in b.material_slots: telusur(s.material.node_tree)

def buat(raga, nama, warna=None, halus=1):
    """Satu orang berpakaian dan bertulang, berdiri di titik nol menghadap -Y."""
    H, T = layanan(); R = RAGA[raga]; d = T.get_default_macro_info_dict()
    for k in ('gender', 'age', 'weight', 'muscle', 'height'): d[k] = R[k]
    d['race'] = {'asian': .8, 'caucasian': .05, 'african': .15}
    ada = set(bpy.data.objects); b = H.create_human(macro_detail_dict=d); b.name = nama; rig = H.add_builtin_rig(b, 'default'); rig.name = nama + '.tulang'
    H.set_character_skin(str(next((ASET / 'skins' / R['kulit']).glob('*.mhmat'))), b, skin_type='ENHANCED_SSS', material_instances=False); _kulit(b, R['gelap'])
    for jenis, n, t in (('eyes', 'high-poly', 'Eyes'), ('eyebrows', R['alis'], 'Eyebrows'), ('eyelashes', 'eyelashes01', 'Eyelashes'), ('teeth', 'teeth_base', 'Teeth'), ('hair', R['rambut'], 'Hair'), ('clothes', R['baju'], 'Clothes'), ('clothes', R['sepatu'], 'Clothes')):
        o = H.add_mhclo_asset(_berkas(jenis, n), b, asset_type=t, subdiv_levels=halus, material_type='MAKESKIN'); o.name = f'{nama}.{n}'
        if t == 'Hair' or t == 'Eyebrows': _warnai(o, (.22, .18, .16))
        if n == R['baju'] and warna:
            if n in ('female_casualsuit01', 'male_casualsuit06'): _kaos(o, n, warna, raga == 'penjual')
            else: _warnai(o, warna)
        if t == 'Clothes' and 'elegant' in n: q = o.modifiers.new('longgar', 'DISPLACE'); q.strength = .006; q.mid_level = 0
    b['raga'] = raga
    return b, rig, [o for o in bpy.data.objects if o not in ada]

def pose(rig, t, depan):
    """Menyalin pose dari tulang game (posisi dunia three.js) lalu meletakkan orangnya di tempat yang sama."""
    P = {k: B(v) for k, v in t.items()}; f = B(depan); f.z = 0; f.normalize()
    rig.rotation_mode = 'XYZ'; rig.rotation_euler = (0, 0, math.atan2(f.x, -f.y)); rig.location = (0, 0, 0)
    for s in 'LR':
        # Lengan kartun lebih jauh dari badan; ditarik sedikit supaya jatuhnya wajar.
        for tl, a, z in (('upperarm01', 'lengan', 'hasta'), ('upperarm02', 'lengan', 'hasta'), ('lowerarm01', 'hasta', 'tangan'), ('lowerarm02', 'hasta', 'tangan'), ('wrist', 'hasta', 'tangan'), ('upperleg01', 'paha', 'betis'), ('upperleg02', 'paha', 'betis'), ('lowerleg01', 'betis', 'kaki'), ('lowerleg02', 'betis', 'kaki')):
            _sudut(rig, f'{tl}.{s}', P[f'{z}_{s}'] - P[f'{a}_{s}'])
        for j in '2345':
            for r in '123':
                b = rig.pose.bones.get(f'finger{j}-{r}.{s}')
                if b: b.rotation_mode = 'XYZ'; b.rotation_euler.x = .28
    condong = P['dada'] - P['panggul']
    for n in ('spine04', 'spine03', 'spine02'): _sudut(rig, n, (rig.matrix_world.to_3x3() @ (rig.pose.bones[n].tail - rig.pose.bones[n].head)).normalized() * .7 + condong.normalized() * .3) if condong.normalized().z < .9 else None
    for s in 'LR': _sudut(rig, f'foot.{s}', f * 1 + Vector((0, 0, -.45)))
    bpy.context.view_layer.update()
    w = lambda n, e='head': rig.matrix_world @ getattr(rig.pose.bones[n], e)
    duduk = (P['betis_L'] - P['paha_L']).normalized().z > -.55
    panggul = (w('upperleg01.L') + w('upperleg01.R')) / 2
    g = P['panggul'] - panggul
    if not duduk: g.z = min(P['kaki_L'].z, P['kaki_R'].z) - .055 - min(w(f'foot.{s}', e).z for s in 'LR' for e in ('head', 'tail')) + .03
    rig.location = g; bpy.context.view_layer.update()
