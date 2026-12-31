"""Render malam Warung Madura dengan Cycles.
  python render.py --mutu coba                  uji cepat 640x360 (laptop)
  python render.py --mutu ultra                 4K untuk RTX
  python render.py --mutu ultra --kamera kasir  satu sudut saja
Gambar yang sudah ada dilewati, jadi aman dijalankan ulang kalau terputus."""
import argparse, json, math, pathlib, sys, time
import bpy
from mathutils import Vector
SINI = pathlib.Path(__file__).parent; HASIL = SINI / 'hasil'
MUTU = {'coba': (640, 360, 24, .2), 'hd': (1920, 1080, 256, .03), 'ultra': (3840, 2160, 1024, .01)}
a = argparse.ArgumentParser(); a.add_argument('--mutu', choices=MUTU, default='coba'); a.add_argument('--kamera'); a.add_argument('--ulang', action='store_true'); a.add_argument('--cek', action='store_true', help='menguji jalur mutu ini dalam ukuran mini, boleh di CPU'); a = a.parse_args()
L, T, SAMPEL, AMBANG = MUTU[a.mutu]; HASIL.mkdir(exist_ok=True); D = json.loads((SINI / 'adegan.json').read_text())
B = lambda p: Vector((p[0], -p[2], p[1]))                       # sumbu three.js -> Blender

bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'
bpy.ops.import_scene.gltf(filepath=str(SINI / 'adegan.glb'))

# ---------- Kartu grafis: OptiX (RTX), lalu CUDA; tanpa keduanya memakai CPU ----------
def pilih_gpu():
    P = bpy.context.preferences.addons['cycles'].preferences
    for j in ('OPTIX', 'CUDA'):
        try: P.compute_device_type = j; P.refresh_devices()
        except Exception: continue
        g = [d for d in P.devices if d.type == j]
        if g:
            for d in P.devices: d.use = d.type == j
            S.cycles.device = 'GPU'; return f"{j}: {', '.join(d.name for d in g)}"
    S.cycles.device = 'CPU'; return 'CPU'
ALAT = pilih_gpu(); print('Alat render:', ALAT, flush=True)
if a.cek: L, T, SAMPEL = L // 24, T // 24, 8
if a.mutu == 'ultra' and ALAT == 'CPU' and not a.cek: sys.exit('Mutu ultra butuh GPU NVIDIA; tidak ada yang terdeteksi. Pakai --mutu coba.')

# ---------- Bahan: (kasar, kilap, pancaran) ----------
SIFAT = {'atlas': (.38, .5, 0), 'sachet': (.32, .5, 0), 'dus': (.8, .2, 0), 'kayu': (.45, .4, 0), 'kulit': (.5, .35, 0), 'cat': (.16, .6, 0), 'jalan': (.5, .4, 0), 'dinding': (.75, .3, 0), 'bakar': (.65, .3, 0),
         'nyala': (.6, .2, 2.2), 'lampu': (.5, .2, 9), 'lampu_merah': (.4, .3, 5), 'kain_ibu': (.85, .1, 0), 'kain_warga': (.85, .1, 0)}
for m in bpy.data.materials:
    jenis = m.name.split('__')[0]; n = m.node_tree; p = next((x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'), None)
    if not p: continue
    if jenis == 'kaca':
        p.inputs['Base Color'].default_value = (.93, .98, 1, 1); p.inputs['Roughness'].default_value = .02; p.inputs['Alpha'].default_value = .14; continue
    kasar, kilap, pancar = SIFAT.get(jenis, (.6, .4, 0)); p.inputs['Roughness'].default_value = kasar; p.inputs['Specular IOR Level'].default_value = kilap
    warna = p.inputs['Base Color']
    if jenis == 'kulit':
        for l in list(warna.links): n.links.remove(l)
        v = n.nodes.new('ShaderNodeVertexColor'); n.links.new(v.outputs['Color'], warna); p.inputs['Subsurface Weight'].default_value = .06; p.inputs['Subsurface Radius'].default_value = (.03, .012, .008)
    if pancar:
        e = p.inputs['Emission Color']; p.inputs['Emission Strength'].default_value = pancar
        if warna.links: n.links.new(warna.links[0].from_socket, e)
        else: e.default_value = warna.default_value
    elif jenis != 'kulit' and a.mutu != 'coba':                                 # sudut benda menangkap cahaya, tidak setajam pisau
        t = n.nodes.new('ShaderNodeBevel'); t.samples = 4; t.inputs['Radius'].default_value = .004; n.links.new(t.outputs['Normal'], p.inputs['Normal'])

# ---------- Cahaya ----------
def lampu(jenis, p, kuat, warna, jari=.1, arah=None, sudut=60, luas=None):
    d = bpy.data.lights.new(jenis, 'SPOT' if arah is not None and not luas else 'AREA' if luas else 'POINT'); d.energy = kuat; d.color = warna
    if luas: d.shape = 'RECTANGLE'; d.size, d.size_y = luas
    else: d.shadow_soft_size = jari
    if d.type == 'SPOT': d.spot_size = math.radians(sudut); d.spot_blend = .8
    o = bpy.data.objects.new(jenis, d); o.location = B(p); S.collection.objects.link(o)
    if arah is not None: o.rotation_euler = B(arah).to_track_quat('-Z', 'Y').to_euler()
for l in D['lampu']:
    x, y, z = l['p']
    if l['jenis'] == 'warung': lampu('warung', (x, y - .12, z), 75, (1, .72, .42), .07)
    elif l['jenis'] == 'jalan': lampu('jalan', (x, y - .1, z), 1000, (1, .74, .42), .12, (0, -1, 0), 150)
    else: lampu('sorot', (x + l['arah'][0] * .08, y, z), 160, (1, .9, .72), .05, l['arah'], 48)
for x in (-8.4, -4.2, 0, 4.2): lampu('ruko', (x, 2.42, 16.1), 190, (1, .88, .7), arah=(0, -1, 0), luas=(1.4, .3))
lampu('ronda', (8.4, 2.25, 16), 80, (1, .75, .45), .07)
w = bpy.data.worlds.new('malam'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.018, .028, .085, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0

# ---------- Mutu ----------
c = S.cycles; c.samples = SAMPEL; c.use_adaptive_sampling = True; c.adaptive_threshold = AMBANG; c.use_denoising = True; c.max_bounces = 8 if a.mutu != 'coba' else 5; c.sample_clamp_indirect = 6; c.caustics_reflective = c.caustics_refractive = False
try: c.denoiser = 'OPENIMAGEDENOISE'
except Exception as g: print('denoiser bawaan dipakai:', g)
R = S.render; R.resolution_x, R.resolution_y, R.resolution_percentage = L, T, 100; R.image_settings.file_format = 'PNG'; R.image_settings.color_depth = '16' if a.mutu == 'ultra' else '8'; R.use_persistent_data = True
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Base Contrast'; S.view_settings.exposure = .55
k = bpy.data.objects.new('kamera', bpy.data.cameras.new('kamera')); S.collection.objects.link(k); S.camera = k; k.data.clip_start = .05
for nama, q in D['kamera'].items():
    f = HASIL / f"{nama}-{a.mutu}{'-cek' if a.cek else ''}.png"
    if (a.kamera and nama != a.kamera) or (f.exists() and not a.ulang): continue
    k.location = B(q['dari']); k.rotation_euler = (B(q['ke']) - B(q['dari'])).to_track_quat('-Z', 'Y').to_euler(); k.data.sensor_fit = 'VERTICAL'; k.data.angle = math.radians(q['fov'])
    s = f.with_suffix('.sementara.png'); R.filepath = str(s); t = time.time(); bpy.ops.render.render(write_still=True); s.replace(f); print(f'SELESAI {f.name}: {time.time() - t:.0f} detik', flush=True)
