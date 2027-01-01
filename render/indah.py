"""Menyempurnakan warung-realistis.blend di server GPU: benda nyata dari Poly Haven (CC0), hujan, kabel, kabut, dan karakter penjual.
Hasilnya warung-indah.blend. Pakai: python indah.py [--coba kamera ...] [--ukuran 1280x720]"""
import argparse, math, pathlib, random, sys, time
import bpy
from mathutils import Matrix, Vector
SINI = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(SINI)); import orang
a = argparse.ArgumentParser(); a.add_argument('--coba', nargs='*', default=[]); a.add_argument('--ukuran', default='1280x720'); a.add_argument('--sampel', type=int, default=96); a.add_argument('--tanpa-hujan', action='store_true'); a = a.parse_args()
bpy.ops.wm.open_mainfile(filepath=str(SINI / 'warung-realistis.blend')); S = bpy.context.scene; r = random.Random(7); O = bpy.data.objects
def batas(o): c = [o.matrix_world @ Vector(v) for v in o.bound_box]; return Vector([min(v[i] for v in c) for i in range(3)]), Vector([max(v[i] for v in c) for i in range(3)])
def di_mana(x0, x1, y0, y1, z1, kena=('atlas',)): return [o for o in O if o.type == 'MESH' and o.name.startswith(kena) and (lambda l, h: l.x > x0 and h.x < x1 and l.y > y0 and h.y < y1 and h.z < z1)(*batas(o))]

# ---------- Benda nyata ----------
pola = {}
def impor(n):
    if n in pola: return pola[n]
    ada = set(O); bpy.ops.import_scene.gltf(filepath=str(SINI / f'ph/{n}/{n}.gltf')); baru = [o for o in O if o not in ada]; bpy.context.view_layer.update(); hasil = []
    for o in baru:
        if o.type == 'MESH': m = o.data.copy(); m.transform(o.matrix_world); hasil.append((o.name, m))
    for o in baru: bpy.data.objects.remove(o)
    pola[n] = hasil; return hasil
def taruh(n, p, putar=0, skala=1, hanya=None, rona=None, tengah=False):
    """Satu salinan benda; `hanya` memilih bagian berdasarkan nama, `tengah` memindahkan titik tumpunya ke tengah bawah."""
    bag = [(k, m) for k, m in impor(n) if not hanya or hanya in k]; g = Vector((0, 0, 0))
    if tengah:
        v = [q.co for _, m in bag for q in m.vertices]; g = Vector(((min(q.x for q in v) + max(q.x for q in v)) / 2, (min(q.y for q in v) + max(q.y for q in v)) / 2, min(q.z for q in v)))
    for k, m in bag:
        if rona:
            m = m.copy()
            for i, b in enumerate(m.materials):
                kunci = f'{b.name}|{rona}'; c = bpy.data.materials.get(kunci)
                if not c:
                    c = b.copy(); c.name = kunci; N = c.node_tree; q = next(x for x in N.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color']
                    h = N.nodes.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = 0; h.inputs['Value'].default_value = 1.6; x = N.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1; x.inputs['B'].default_value = (*rona, 1)
                    if q.links: N.links.new(q.links[0].from_socket, h.inputs['Color'])
                    N.links.new(h.outputs['Color'], x.inputs['A']); N.links.new(x.outputs['Result'], q)
                m.materials[i] = c
        o = O.new(f'nyata.{n}.{k}', m); S.collection.objects.link(o); o.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(math.radians(putar), 4, 'Z') @ Matrix.Scale(skala, 4) @ Matrix.Translation(-g)
def buang(L):
    for o in L: bpy.data.objects.remove(o)
def nama(n): return sorted({k for k, _ in impor(n)})
# Atap seng rumah tetangga: bidang bergelombang menutup rangka yang ompong.
seng = bpy.data.materials.new('seng'); seng.use_nodes = True; q = seng.node_tree; p = next(x for x in q.nodes if x.type == 'BSDF_PRINCIPLED'); z = q.nodes.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value = 1.7; z.inputs['Detail'].default_value = 8; k = q.nodes.new('ShaderNodeValToRGB'); k.color_ramp.elements[0].position, k.color_ramp.elements[1].position = .42, .66; k.color_ramp.elements[0].color, k.color_ramp.elements[1].color = (.075, .08, .085, 1), (.13, .045, .02, 1); q.links.new(z.outputs['Fac'], k.inputs['Fac']); q.links.new(k.outputs['Color'], p.inputs['Base Color']); p.inputs['Metallic'].default_value = .5; p.inputs['Roughness'].default_value = .34
def atap(x0, x1, y0, z0, y1, z1):
    n = int((x1 - x0) / .019); V = [(x0 + (x1 - x0) * i / n, y, z + .016 * math.sin((x1 - x0) * i / n / .076 * 2 * math.pi)) for i in range(n + 1) for y, z in ((y0, z0), (y1, z1))]
    me = bpy.data.meshes.new('atap'); me.from_pydata(V, [], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]); me.materials.append(seng); [setattr(f, 'use_smooth', True) for f in me.polygons]; S.collection.objects.link(O.new('atap', me))
for x0, x1 in ((-8.62, -4.2), (4.2, 8.62)): atap(x0, x1, -2.9, 2.84, -.6, 4.34)
T = -.06                                                                    # tinggi aspal
gas = di_mana(2.9, 4.1, -5.35, -4.3, .6); pusat = [(batas(o)[0] + batas(o)[1]) / 2 for o in gas]; buang(gas)
for p in pusat: taruh('small_lpg_tank', (p.x, p.y, 0), r.uniform(0, 360), .78, rona=(.30, .62, .16))
pot = [o for i in range(400, 407) for o in [O.get(f'atlas_{i}')] if o]; pusat = [((batas(o)[0] + batas(o)[1]) / 2, batas(o)[0].z) for o in pot]; buang(pot)
for i, (p, z) in enumerate(pusat): taruh(('potted_plant_02', 'potted_plant_01')[i % 2], (p.x, p.y, z), r.uniform(0, 360), 1.15 if i % 2 == 0 else .85, tengah=True)
MERAH, HIJAU, BIRU = (.62, .05, .04), (.06, .34, .16), (.05, .16, .48)
for x, y, q, w in ((-2.0, -5.2, 150, MERAH), (-3.1, -5.0, 200, MERAH), (-3.55, -5.75, 65, BIRU), (4.9, -14.4, 160, HIJAU), (-6.1, -14.5, 200, MERAH), (8.4, -14.6, 180, BIRU)): taruh('plastic_monobloc_chair_01', (x, y, 0 if y > -7 else T), q, .95, rona=w)
taruh('small_wooden_table_01', (-2.55, -5.45, 0), 8, 1.05); taruh('plastic_thermos', (-2.7, -5.42, .56), 30)
for x, y, z, q in ((-3.75, -2.6, 0, 4), (-3.73, -2.62, .25, -5), (-3.72, -2.6, .5, 8), (-3.2, -2.55, 0, 90)): taruh('plastic_crate_02', (x, y, z), q, 1, rona=(BIRU, MERAH, HIJAU, MERAH)[int(z * 4) if x < -3.5 else 3])
for x, y, z, q in ((4.35, -2.7, 0, 20), (4.38, -2.75, .34, -12)): taruh('cardboard_box_01', (x, y, z), q)
taruh('trashbag', (-5.1, -7.4, T), 20, tengah=True); taruh('trashbag', (-5.5, -7.5, T), 120, .85, tengah=True)
taruh('old_tyre', (-7.2, -14.3, .24), 10); taruh('old_tyre', (-7.0, -14.55, .24), 60); taruh('covered_car', (-7.6, -4.9, T), 96, 1.05); taruh('utility_box_01', (6.1, -7.5, T), 180)
taruh('water_manhole_cover', (-1.4, -9.9, T + .012), 0)
for x in (-9.6, -5.4, -1.2, 3.1, 7.2): taruh('exterior_aircon_unit', (x, -13.78, 3.75), 180, .62)
taruh('bananas', (-.95, -1.55, .93), 40, 1); taruh('potted_plant_04', (5.1, -14.9, 1.0), 0)

# ---------- Bahan yang sudah ada ----------
def puas(m): return next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
for m in bpy.data.materials:
    if not m.node_tree or not any(x.type == 'BSDF_PRINCIPLED' for x in m.node_tree.nodes): continue
    p = puas(m); N, K = m.node_tree.nodes, m.node_tree.links; j = m.name.split('__')[0]
    if j == 'cat':                                                          # cat mobil: lebih tua, berdebu di bawah, titik hujan di atas
        k = p.inputs['Base Color'].links[0].from_node if p.inputs['Base Color'].links else None
        if k and k.type == 'MIX': c = k.inputs['A'].default_value; l = sum(c[:3]) / 3; k.inputs['A'].default_value = (*[(x * .55 + l * .12) for x in c[:3]], 1)
        p.inputs['Metallic'].default_value = .35
    for x in N:
        if x.type == 'MAP_RANGE' and x.interpolation_type == 'SMOOTHSTEP': x.inputs['From Min'].default_value -= .045; x.inputs['From Max'].default_value -= .035
    if m.name.startswith(('dinding__2', 'jalan__17')):                       # beton teras dan trotoar basah kena tempias
        for x in N:
            if x.type == 'MAP_RANGE' and x.interpolation_type != 'SMOOTHSTEP': x.inputs['To Min'].default_value, x.inputs['To Max'].default_value = .02, .42
            if x.type == 'MIX' and x.data_type == 'RGBA' and x.blend_type == 'MULTIPLY' and tuple(round(c, 2) for c in x.inputs['B'].default_value[:3]) == (.78, .76, .72): x.inputs['B'].default_value = (.44, .43, .42, 1)
        for x in N:
            if x.type == 'NORMAL_MAP' and not x.inputs['Strength'].links: x.inputs['Strength'].default_value = .35
# Galon: plastik biru tembus cahaya, labelnya tetap dicetak.
g = di_mana(2.9, 4.1, -6.2, -5.3, .6)
if g:
    m = g[0].material_slots[0].material.copy(); m.name = 'galon'; p = puas(m); N, K = m.node_tree.nodes, m.node_tree.links; w = p.inputs['Base Color'].links[0].from_socket
    s = N.new('ShaderNodeSeparateColor'); K.new(w, s.inputs['Color']); d = N.new('ShaderNodeMath'); d.operation = 'SUBTRACT'; K.new(s.outputs['Blue'], d.inputs[0]); K.new(s.outputs['Red'], d.inputs[1])
    q = N.new('ShaderNodeMapRange'); q.inputs['From Min'].default_value, q.inputs['From Max'].default_value, q.inputs['To Max'].default_value = .12, .3, .82; K.new(d.outputs['Value'], q.inputs['Value']); K.new(q.outputs['Result'], p.inputs['Transmission Weight']); p.inputs['IOR'].default_value = 1.33
    for l in list(p.inputs['Roughness'].links): K.remove(l)
    p.inputs['Roughness'].default_value = .09
    for o in g: o.material_slots[0].material = m
# Kaca kulkas dan etalase memantul sungguhan
for m in bpy.data.materials:
    if m.name.startswith('kaca'): p = puas(m); p.inputs['Specular IOR Level'].default_value = .8; p.inputs['Alpha'].default_value = .16

# ---------- Kabel listrik semrawut ----------
karet = bpy.data.materials.new('kabel'); karet.use_nodes = True; puas(karet).inputs['Base Color'].default_value = (.006, .006, .007, 1); puas(karet).inputs['Roughness'].default_value = .45
def kabel(A, B, turun, tebal=.009):
    c = bpy.data.curves.new('kabel', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = tebal; c.bevel_resolution = 1; c.materials.append(karet); s = c.splines.new('POLY'); s.points.add(20)
    for i in range(21): t = i / 20; p = Vector(A).lerp(Vector(B), t); s.points[i].co = (p.x, p.y, p.z - turun * 4 * t * (1 - t), 1)
    S.collection.objects.link(O.new('kabel', c))
for y, X in ((-8.25, (-24, -15, -6.4, 7.2, 16, 25)), (-12.9, (-19, -10.5, 2.1, 10.5, 19))):
    for x0, x1 in zip(X, X[1:]):
        for _ in range(7): z = r.uniform(4.15, 4.55); kabel((x0, y + r.uniform(-.08, .08), z), (x1, y + r.uniform(-.08, .08), z + r.uniform(-.1, .1)), r.uniform(.18, .6), r.choice((.006, .009, .013)))
for x0, x1 in ((-6.4, -4.1), (7.2, 4.2), (-6.4, 2.1), (7.2, 2.1)): kabel((x0, -8.25, 4.4), (x1, -2.1 if abs(x1) > 3 else -12.9, 3.0 if abs(x1) > 3 else 4.4), .35)

# ---------- Orang ----------
def gaya(rig, tl, arah): orang._sudut(rig, tl, Vector(arah).normalized())
bapak = O.get('00-bapak.tulang')
if bapak:                                                                    # protes: telapak tangan terbuka ke arah penjual
    for t in ('upperarm01.R', 'upperarm02.R'): gaya(bapak, t, (.35, .35, -.85))
    for t in ('lowerarm01.R', 'lowerarm02.R', 'wrist.R'): gaya(bapak, t, (.1, .92, .45))
    b = bapak.pose.bones['jaw']; b.rotation_mode = 'XYZ'; b.rotation_euler.x = .12
H = orang.buat('penjual', 'penjual', (.50, .035, .03), halus=2); badan, rig, bagian = H
rig.location = (1.62, -7.2, 0); rig.rotation_euler = (0, 0, math.radians(-16)); bpy.context.view_layer.update(); R3 = rig.matrix_world.to_3x3()
def lokal(x, y, z): return R3 @ Vector((x, y, z))
for s, u in (('L', 1), ('R', -1)):                                            # tangan santai, satu di pinggang
    for t in ('upperarm01', 'upperarm02'): gaya(rig, f'{t}.{s}', lokal(.24 * u, .04, -1) if s == 'L' else lokal(-.60, .30, -.80))
    for t in ('lowerarm01', 'lowerarm02'): gaya(rig, f'{t}.{s}', lokal(.08 * u, -.14, -1) if s == 'L' else lokal(.52, -.30, -.62))
    for t in ('upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02'): gaya(rig, f'{t}.{s}', lokal(.07 * u, 0, -1))
for t, x in (('head', .05), ('neck02', .03)): b = rig.pose.bones[t]; b.rotation_mode = 'XYZ'; b.rotation_euler = (x, math.radians(4), math.radians(3))
T_ = orang.layanan()[1]; UNIT = orang.BAHAN.parent / 'pengguna/extensions/user_default/mpfb/data/targets/expression/units/asian'
def raut(b, **k):
    for n, w in k.items():
        f = next(UNIT.glob(n.replace('_', '-') + '.target*'), None)
        if f: T_.load_target(b, str(f), weight=w, name=n)
        else: print('raut tidak ada', n)
raut(badan, mouth_corner_puller=.75, mouth_part_later=.0, eye_left_slit=.18, eye_right_slit=.18)
if O.get('00-bapak'): raut(O['00-bapak'], eyebrows_left_down=.8, eyebrows_right_down=.8, nose_compression=.3)
bpy.context.view_layer.update()

# ---------- Kabut tipis dan hujan ----------
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -9, 4)); v = bpy.context.object; v.name = 'kabut'; v.scale = (70, 24, 9); v.visible_shadow = False
m = bpy.data.materials.new('kabut'); m.use_nodes = True; N = m.node_tree.nodes; N.clear(); q = N.new('ShaderNodeVolumePrincipled'); q.inputs['Density'].default_value = .008; q.inputs['Anisotropy'].default_value = .55; q.inputs['Color'].default_value = (.8, .86, 1, 1); u = N.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(q.outputs['Volume'], u.inputs['Volume']); v.data.materials.append(m)
if not a.tanpa_hujan:
    V, F = [], []
    def garis(p, t, w, dx):
        n = len(V); q = Vector((dx * t, 0, -t))
        for k in range(3): s = k * 2.094; c = Vector((math.cos(s) * w, math.sin(s) * w, 0)); V.extend((p + c, p + c + q))
        F.extend(((n, n + 1, n + 3, n + 2), (n + 2, n + 3, n + 5, n + 4), (n + 4, n + 5, n + 1, n)))
    MATA = [Vector((-1.5, -11.35, .74)), *(k.location.copy() for k in O if k.type == 'CAMERA')]
    for _ in range(62000):
        y = r.uniform(-19, -7.3); p = Vector((r.uniform(-17, 17), y, r.uniform(.1, 7.5))); d = min((p - Vector((0, 0, .1)) - q).length for q in MATA)
        if d < 2.4: continue
        garis(p, r.uniform(.07, .19), r.uniform(.00035, .0007) * (1 if d > 4 else .6), .08)
    for i in range(330):                                                     # tetesan dari bibir atap
        x = -4.2 + 8.4 * r.random(); garis(Vector((x, -7.02 + r.uniform(-.02, .02), r.uniform(.05, 2.5))), r.uniform(.03, .16), r.uniform(.0012, .0026), 0)
    for _ in range(2600):                                                    # cipratan kecil di jalan
        p = Vector((r.uniform(-9, 9), r.uniform(-14, -7.2), T + .002)); 
        for _ in range(4): garis(p + Vector((r.uniform(-.018, .018), r.uniform(-.018, .018), r.uniform(.01, .045))), r.uniform(.004, .012), .0011, 0)
    me = bpy.data.meshes.new('hujan'); me.from_pydata(V, [], F); m = bpy.data.materials.new('hujan'); m.use_nodes = True; p = puas(m); p.inputs['Base Color'].default_value = (.9, .95, 1, 1); p.inputs['Transmission Weight'].default_value = .75; p.inputs['Roughness'].default_value = .12; p.inputs['IOR'].default_value = 1.33; p.inputs['Emission Color'].default_value = (.75, .85, 1, 1); p.inputs['Emission Strength'].default_value = .05; me.materials.append(m)
    o = O.new('hujan', me); S.collection.objects.link(o); o.visible_shadow = False

# ---------- Cahaya tambahan dan kamera menu ----------
def area(n, p, ke, kuat, warna, l, t):
    d = bpy.data.lights.new(n, 'AREA'); d.energy = kuat; d.color = warna; d.shape = 'RECTANGLE'; d.size, d.size_y = l, t; o = O.new(n, d); o.location = p; o.rotation_euler = (Vector(ke) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); o.visible_camera = o.visible_glossy = False; return o
S.world.node_tree.nodes['Background'].inputs[1].default_value = .42
area('halaman', (-.5, -8.8, 4.6), (-.3, -3.5, 0), 130, (1, .76, .48), 5, .6)
area('bulan', (9, 3, 11), (0, -7, 0), 700, (.42, .58, 1), 6, 6).visible_volume_scatter = False
area('wajah', (.55, -9.0, 2.2), (1.62, -7.2, 1.5), 30, (1, .85, .68), .8, .8); area('tepi', (2.9, -6.0, 2.4), (1.62, -7.2, 1.5), 42, (.60, .77, 1), .5, .5); area('tepi2', (.5, -5.6, 2.2), (1.62, -7.2, 1.45), 26, (1, .72, .42), .5, .5)
def kamera(n, p, ke, fov, fokus=None, f=2.8):
    k = O.new('kamera.' + n, bpy.data.cameras.new(n)); S.collection.objects.link(k); k.location = p; k.rotation_euler = (Vector(ke) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); k.data.sensor_fit = 'VERTICAL'; k.data.angle = math.radians(fov); k.data.clip_start = .05
    if fokus: k.data.dof.use_dof = True; k.data.dof.focus_distance = (Vector(fokus) - Vector(p)).length; k.data.dof.aperture_fstop = f
kamera('menu', (-1.5, -11.35, .74), (.3, -2, 1.66), 40)
m_ = rig.matrix_world @ rig.pose.bones['head'].head
kamera('penjual', m_ + Vector((-.50, -1.95, .06)), m_ + Vector((.02, 0, -.19)), 32)
kamera('wajah', m_ + Vector((-.2, -.8, .06)), m_ + Vector((0, 0, .05)), 28)
PENJUAL = [rig, *rig.children_recursive]
S.cycles.max_bounces = 10; S.cycles.transmission_bounces = 10; S.cycles.transparent_max_bounces = 24; S.cycles.volume_bounces = 0
P = bpy.context.preferences.addons['cycles'].preferences
for j in ('OPTIX', 'CUDA'):
    try: P.compute_device_type = j; P.refresh_devices()
    except Exception: continue
    if any(d.type == j for d in P.devices):
        for d in P.devices: d.use = d.type == j
        S.cycles.device = 'GPU'; print('Alat', j); break
S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.denoising_use_gpu = True
for o in PENJUAL: o.hide_render = True
for q in ('wajah', 'tepi', 'tepi2'): O[q].hide_render = True
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=str(SINI / 'warung-indah.blend'), compress=True); print('TERSIMPAN')
S.render.resolution_x, S.render.resolution_y = map(int, a.ukuran.split('x')); S.cycles.samples = a.sampel; S.cycles.adaptive_threshold = .04; (SINI / 'uji').mkdir(exist_ok=True)
for n in a.coba:
    orangnya = n in ('penjual', 'wajah')
    for o in PENJUAL: o.hide_render = not orangnya
    for q in ('wajah', 'tepi', 'tepi2'): O[q].hide_render = not orangnya
    S.camera = O['kamera.' + n]; S.render.filepath = str(SINI / f'uji/{n}.png'); S.render.image_settings.color_depth = '8'; t = time.time(); bpy.ops.render.render(write_still=True); print(f'SELESAI {n} {time.time() - t:.0f} detik', flush=True)
