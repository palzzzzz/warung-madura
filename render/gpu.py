"""Merender warung-realistis.blend di GPU sewaan.
  python gpu.py            hd cepat satu sudut, lalu semua sudut 4K
  python gpu.py --cek      menguji jalurnya dalam ukuran mini (boleh di CPU)
Gambar yang sudah jadi dilewati, jadi aman dijalankan ulang kalau terputus."""
import argparse, math, pathlib, sys, time
import bpy
a = argparse.ArgumentParser(); a.add_argument('--cek', action='store_true'); a.add_argument('--ulang', action='store_true'); a = a.parse_args()
SINI = pathlib.Path(__file__).resolve().parent; HASIL = SINI / 'hasil'; HASIL.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(SINI / 'warung-realistis.blend')); S = bpy.context.scene; R = S.render; c = S.cycles
P = bpy.context.preferences.addons['cycles'].preferences; alat = 'CPU'
for j in ('OPTIX', 'CUDA'):
    try: P.compute_device_type = j; P.refresh_devices()
    except Exception: continue
    g = [d for d in P.devices if d.type == j]
    if g:
        for d in P.devices: d.use = d.type == j
        alat = f"{j}: {', '.join(d.name for d in g)}"; break
c.device = 'CPU' if alat == 'CPU' else 'GPU'; print('Alat render:', alat, flush=True)
if alat == 'CPU' and not a.cek: sys.exit('GPU NVIDIA tidak terdeteksi, jadi render 4K dibatalkan.')
c.use_denoising = True
try: c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_prefilter = 'ACCURATE'; c.denoising_use_gpu = alat != 'CPU'
except Exception as e: print('denoiser bawaan dipakai:', e)
c.max_bounces = 12; c.transmission_bounces = 12; c.transparent_max_bounces = 16; R.image_settings.file_format = 'PNG'; R.image_settings.color_depth = '16'
# Halaman depan warung: cahaya lampu jalan yang jatuh ke beton, supaya tidak gelap dilihat dari luar.
d = bpy.data.lights.new('halaman', 'AREA'); d.energy = 260; d.color = (1, .76, .48); d.shape = 'RECTANGLE'; d.size, d.size_y = 5, .6
h = bpy.data.objects.new('halaman', d); h.location = (-.5, -8.6, 4.6); h.rotation_euler = (math.radians(48), 0, 0); S.collection.objects.link(h); h.visible_camera = h.visible_glossy = False
TERANG = {'jalan': .45}; dasar = S.view_settings.exposure
def render(nama, l, t, n, ambang, akhiran):
    f = HASIL / f'realistis-{nama}-{akhiran}.png'
    if f.exists() and not a.ulang: return print('SUDAH ADA', f.name, flush=True)
    h.hide_render = nama != 'jalan'; S.view_settings.exposure = dasar + TERANG.get(nama, 0)
    S.camera = bpy.data.objects['kamera.' + nama]; R.resolution_x, R.resolution_y = l, t; c.samples = n; c.adaptive_threshold = ambang; s = f.with_suffix('.sementara.png'); R.filepath = str(s)
    w = time.time(); bpy.ops.render.render(write_still=True); s.replace(f); print(f'SELESAI {f.name}: {time.time() - w:.0f} detik', flush=True)
SUDUT = ('pembeli', 'kasir', 'seberang', 'jalan')
if a.cek:
    for s in SUDUT: render(s, *((480, 270, 20, .1) if s == 'jalan' else (96, 54, 4, .2)), 'cek')
else:
    render('pembeli', 1920, 1080, 256, .03, 'hd')
    for s in SUDUT: render(s, 3840, 2160, 1024, .01, '4k')
print('SEMUA SELESAI', flush=True)
