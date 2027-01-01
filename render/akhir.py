"""Bawaan: mode hemat (sampel lebih sedikit, dibersihkan denoiser). Tambahkan --penuh untuk mutu tertinggi, sekitar 3 menit per gambar 4K di RTX 5090.

Render akhir dari warung-indah.blend di GPU: 4K semua sudut, foto menu, dan karakter tanpa latar. Yang sudah jadi dilewati."""
import pathlib, time, sys
import bpy, numpy as np
from PIL import Image, ImageFilter
SINI = pathlib.Path(__file__).resolve().parent; H = SINI / 'akhir'; H.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(SINI / 'warung-indah.blend')); S = bpy.context.scene; O = bpy.data.objects; R = S.render; c = S.cycles
P = bpy.context.preferences.addons['cycles'].preferences; P.compute_device_type = 'OPTIX'; P.refresh_devices()
for d in P.devices: d.use = d.type == 'OPTIX'
c.device = 'GPU'; c.denoising_prefilter = 'ACCURATE'; c.use_denoising = True; R.image_settings.file_format = 'PNG'; R.image_settings.color_depth = '8'
rig = O['penjual.tulang']; PENJUAL = {rig, *rig.children_recursive}; LAMPU = ('wajah', 'tepi', 'tepi2')
PENUH = '--penuh' in sys.argv
def poles(f):
    """Pendar lampu, sudut agak gelap, dan butir film halus, seperti hasil kamera."""
    a = Image.open(f).convert('RGB'); x = np.asarray(a).astype(np.float32) / 255; l = x.max(-1, keepdims=True); t = Image.fromarray((np.clip((l - .72) / .28, 0, 1) * x * 255).astype('uint8')); w = a.width
    g = sum(np.asarray(t.resize((w // 4, a.height // 4)).filter(ImageFilter.GaussianBlur(w * s / 4)).resize(a.size, Image.BICUBIC)).astype(np.float32) / 255 * k for s, k in ((.004, .30), (.016, .24), (.05, .20)))
    x = 1 - (1 - x) * (1 - np.clip(g, 0, 1)); v, u = np.mgrid[-1:1:a.height * 1j, -1:1:w * 1j]; x *= (1 - .17 * np.clip(u * u * .7 + v * v * .6, 0, 1.3) ** 1.4)[..., None]
    x += np.random.default_rng(1).normal(0, .006, x.shape[:2])[..., None]; Image.fromarray((np.clip(x, 0, 1) * 255).astype('uint8')).save(f)
def render(kam, nama, l, t, n, penjual=False, bening=False, batas=.008):
    f = H / f'{nama}.png'
    if f.exists(): return print('SUDAH ADA', nama)
    for o in PENJUAL: o.hide_render = not penjual
    for q in LAMPU: O[q].hide_render = not penjual
    R.film_transparent = bening; asal = {}
    if bening:
        for o in O:
            if o not in PENJUAL and o.type in ('MESH', 'CURVE'): asal[o] = o.visible_camera; o.visible_camera = False
        for q in ('hujan', 'kabut'): O[q].hide_render = True
    R.image_settings.color_mode = 'RGBA' if bening else 'RGB'; S.camera = O['kamera.' + kam]; R.resolution_x, R.resolution_y = l, t; c.samples = n if PENUH else min(n, 320); c.adaptive_threshold = batas if PENUH else .03; s = H / 'sementara.png'; R.filepath = str(s); w = time.time(); bpy.ops.render.render(write_still=True)
    if bening:
        for o, v in asal.items(): o.visible_camera = v
        for q in ('hujan', 'kabut'): O[q].hide_render = False
    else: poles(s)
    s.replace(f); print(f'SELESAI {nama} {time.time() - w:.0f} detik', flush=True)
render('menu', 'menu-latar', 2880, 1440, 700); render('penjual', 'menu-penjual', 1300, 1560, 700, True, True)
for k in ('kasir', 'pembeli', 'seberang', 'jalan', 'menu'): render(k, f'warung-{k}-4k', 3840, 2160, 1400)
render('penjual', 'warung-penjual-4k', 3840, 2160, 1400, True)
print('SEMUA SELESAI')
