"""Menggambar semua label dan tekstur (merek fiktif). Hasil: public/aset/*.jpg dan alat/blender/atlas.json."""
import json, math, pathlib, random, re
from PIL import Image, ImageColor, ImageDraw, ImageFilter, ImageFont, ImageChops
AKAR = pathlib.Path(__file__).resolve().parents[2]
KELUAR = AKAR / 'public' / 'aset'; KELUAR.mkdir(parents=True, exist_ok=True)
HARGA = {k: int(v.replace('_', '')) for k, v in re.findall(r"^    (\w+): \{ nama: .*? harga: ([\d_]+)", (AKAR / 'src/config.ts').read_text('utf8'), re.M)}
random.seed(7)
F = 'C:/Windows/Fonts/'
def huruf(n, uk):
    for f in ([n] if isinstance(n, str) else n):
        try: return ImageFont.truetype(F + f, uk)
        except OSError: pass
    return ImageFont.load_default(uk)
IMPACT, TEBAL, BRUSH = ['impact.ttf', 'arialbd.ttf'], ['arialbd.ttf'], ['segoeprb.ttf', 'comicbd.ttf', 'arialbd.ttf']

UK = 2048
atlas = Image.new('RGB', (UK, UK), (128, 128, 128)); peta = {}; kursor = [0, 0, 0]
def simpan(nama, im):
    w, h = im.size
    if kursor[0] + w > UK: kursor[0] = 0; kursor[1] += kursor[2] + 4; kursor[2] = 0
    x, y = kursor[0], kursor[1]
    assert y + h <= UK, nama
    atlas.paste(im.convert('RGB'), (x, y)); peta[nama] = [(x + 1) / UK, 1 - (y + h - 1) / UK, (x + w - 1) / UK, 1 - (y + 1) / UK]
    kursor[0] += w + 4; kursor[2] = max(kursor[2], h)
S = 2
def kanvas(w, h, atas, bawah=None):
    if bawah: atas, bawah = (ImageColor.getrgb(c) if isinstance(c, str) else c for c in (atas, bawah))
    im = Image.new('RGB', (w * S, h * S), atas); d = ImageDraw.Draw(im)
    if bawah:
        for y in range(h * S):
            t = y / (h * S); d.line([(0, y), (w * S, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(atas, bawah)))
    return im, d
def jadi(nama, im): simpan(nama, im.resize((im.width // S, im.height // S), Image.LANCZOS))
def tulis(d, x, y, s, f, uk, isi, garis=None, tebal=0, miring=0, im=None, muat=None):
    uk *= S
    ft = huruf(f, uk)
    while muat and d.textlength(s, font=ft) > muat * S and uk > 10: uk -= 2; ft = huruf(f, uk)
    if miring and im is not None:
        l = Image.new('RGBA', im.size); ImageDraw.Draw(l).text((x * S, y * S), s, font=ft, fill=isi, anchor='mm', stroke_width=tebal * S, stroke_fill=garis)
        l = l.rotate(miring, center=(x * S, y * S), resample=Image.BICUBIC); im.paste(l, (0, 0), l)
    else: d.text((x * S, y * S), s, font=ft, fill=isi, anchor='mm', stroke_width=tebal * S, stroke_fill=garis)
def oval(d, x, y, rx, ry, isi, garis=None, t=0): d.ellipse([(x - rx) * S, (y - ry) * S, (x + rx) * S, (y + ry) * S], fill=isi, outline=garis, width=t * S)
def kotak(d, x0, y0, x1, y1, isi, r=0, garis=None, t=0): d.rounded_rectangle([x0 * S, y0 * S, x1 * S, y1 * S], r * S, fill=isi, outline=garis, width=t * S)
def poli(d, p, isi): d.polygon([(x * S, y * S) for x, y in p], fill=isi)
def kurva(d, p, isi, t): d.line([(x * S, y * S) for x, y in p], fill=isi, width=t * S, joint='curve')
def bintang(d, x, y, r1, r2, n, isi): poli(d, [(x + (r1 if i % 2 == 0 else r2) * math.cos(math.pi * i / n), y + (r1 if i % 2 == 0 else r2) * math.sin(math.pi * i / n)) for i in range(2 * n)], isi)
def rp(n): return 'Rp' + f'{n:,}'.replace(',', '.')
def harga(d, x, y, id, r=34):
    bintang(d, x, y, r * 1.25, r, 12, '#fff200'); tulis(d, x, y, rp(HARGA[id]), TEBAL, int(r * .52), '#c01010', muat=int(r * 1.8))
def kilap(im, kuat=60):
    l = Image.new('L', im.size, 0); d = ImageDraw.Draw(l); w, h = im.size
    for _ in range(9):
        x = random.random() * w; y = random.random() * h; p = random.uniform(.15, .4) * h
        d.line([(x, y), (x + random.uniform(-.15, .15) * w, y + p)], fill=kuat, width=random.randint(4, 12))
    l = l.filter(ImageFilter.GaussianBlur(9)); return ImageChops.screen(im, Image.merge('RGB', (l, l, l)))

# --- Mi Gaspol
im, d = kanvas(512, 404, (255, 196, 30), (238, 60, 24))
for i in range(14):
    a = math.pi * 2 * i / 14; poli(d, [(256, 250), (256 + 480 * math.cos(a), 250 + 480 * math.sin(a)), (256 + 480 * math.cos(a + .2), 250 + 480 * math.sin(a + .2))], (255, 214, 70))
tulis(d, 250, 74, 'Mi GASPOL', IMPACT, 104, '#ffffff', '#b01208', 7, 5, im, 400)
tulis(d, 160, 142, 'REBUS PEDAS NAMPOL', TEBAL, 23, '#7a0c06')
oval(d, 262, 262, 150, 42, '#8c1c10'); poli(d, [(114, 266), (410, 266), (344, 366), (180, 366)], '#d92a1c'); oval(d, 262, 362, 82, 14, '#d92a1c')
oval(d, 262, 262, 140, 36, '#f7a53a')
for k in range(26):
    y0 = 262 + random.uniform(-20, 20); x0 = 262 + random.uniform(-95, 60)
    kurva(d, [(x0 + t * 8, y0 + 8 * math.sin(t * .9 + k)) for t in range(9)], random.choice(['#ffe27a', '#ffd24a', '#fff0a8']), 5)
oval(d, 212, 250, 34, 20, '#ffffff'); oval(d, 212, 249, 15, 10, '#ffa400')
for x, y in [(300, 246), (330, 262), (268, 278), (172, 266)]: oval(d, x, y, 8, 5, '#2e9a3a')
poli(d, [(318, 236), (372, 214), (376, 222), (330, 250)], '#d81515')
for x in (200, 262, 322): kurva(d, [(x + 9 * math.sin(t * .7), 214 - t * 6) for t in range(9)], '#fff6dc', 5)
harga(d, 448, 330, 'mi', 42); tulis(d, 74, 352, 'Berat 80 g', TEBAL, 20, '#ffffff', '#7a0c06', 2)
for x0, x1 in ((0, 26), (486, 512)):
    for x in range(x0, x1, 5): d.line([(x * S, 0), (x * S, 404 * S)], fill='#ffd86a', width=3)
jadi('mi', kilap(im))

# --- Beras Cap Kebo Joget
im, d = kanvas(560, 380, (247, 240, 218), (232, 220, 190))
for x in range(0, 560, 6): d.line([(x * S, 0), (x * S, 380 * S)], fill=(226, 214, 184), width=1)
for y in range(0, 380, 6): d.line([(0, y * S), (560 * S, y * S)], fill=(226, 214, 184), width=1)
kotak(d, 40, 14, 520, 366, None, 26, '#1f6b3a', 8)
tulis(d, 280, 62, 'CAP KEBO JOGET', IMPACT, 66, '#1f6b3a', '#fff7d8', 4, muat=440)
oval(d, 280, 214, 112, 108, '#f5c542', '#c0392b', 8)
B = '#5b5560'                                   # kerbau berjoget
kurva(d, [(262, 262), (238, 300)], B, 20); kurva(d, [(298, 262), (330, 286), (318, 308)], B, 20); oval(d, 280, 236, 42, 46, B)
kurva(d, [(246, 220), (206, 190), (204, 160)], B, 17); kurva(d, [(314, 220), (352, 204), (366, 172)], B, 17)
oval(d, 280, 172, 32, 28, B); kurva(d, [(256, 158), (222, 146), (216, 126)], '#efe6cf', 11); kurva(d, [(304, 158), (338, 146), (344, 126)], '#efe6cf', 11)
oval(d, 280, 188, 22, 14, '#a89aa6'); oval(d, 272, 187, 3, 4, '#33262c'); oval(d, 288, 187, 3, 4, '#33262c'); oval(d, 268, 166, 6, 7, 'white'); oval(d, 292, 166, 6, 7, 'white'); oval(d, 269, 167, 3, 4, 'black'); oval(d, 291, 167, 3, 4, 'black')
poli(d, [(238, 252), (322, 252), (334, 282), (226, 282)], '#d8402f')
tulis(d, 108, 176, 'BERAS', IMPACT, 40, '#c0392b'); tulis(d, 108, 220, 'PULEN', IMPACT, 36, '#c0392b'); tulis(d, 452, 168, '5 KG', IMPACT, 50, '#1f6b3a')
harga(d, 452, 262, 'beras', 44); jadi('beras', im)
im, d = kanvas(128, 128, (240, 231, 205))
for i in range(0, 128, 6): d.line([(i * S, 0), (i * S, 256)], fill=(220, 207, 175), width=2); d.line([(0, i * S), (256, i * S)], fill=(222, 210, 180), width=2)
jadi('goni', im)

# --- Rokok Angin Malam
def rokok(dep):
    im, d = kanvas(300, 420, (22, 32, 78), (54, 34, 104))
    for _ in range(40): oval(d, random.randint(5, 295), random.randint(5, 230), 1.4, 1.4, '#ffffff')
    oval(d, 214, 62, 34, 34, '#ffe9a0'); oval(d, 200, 54, 30, 30, (24, 33, 80))
    for i, y in enumerate((112, 130, 148)): kurva(d, [(30 + t * 12, y + 7 * math.sin(t * .55 + i)) for t in range(21)], '#7fc8f0', 5)
    tulis(d, 150, 192, 'ANGIN', IMPACT, 60, '#ffffff', '#0d1238', 4); tulis(d, 150, 246, 'MALAM', IMPACT, 60, '#ffd34d', '#0d1238', 4)
    d.line([(0, 96 * S), (300 * S, 96 * S)], fill='#0a0d26', width=5); d.line([(0, 99 * S), (300 * S, 99 * S)], fill='#8890c8', width=3)
    kotak(d, 0, 282, 300, 420, '#0b0b0b'); kotak(d, 8, 290, 292, 412, '#f4f4f4'); kotak(d, 8, 290, 292, 322, '#c81414')
    tulis(d, 150, 306, 'PERINGATAN', TEBAL, 26, 'white'); tulis(d, 150, 342, 'MEROKOK MERUSAK', TEBAL, 23, '#111'); tulis(d, 150, 368, 'PARU-PARU DAN', TEBAL, 23, '#111'); tulis(d, 150, 394, 'JANTUNG   18+', TEBAL, 23, '#111')
    return im
jadi('rokok', rokok(1))
im, d = kanvas(110, 420, (22, 32, 78), (54, 34, 104)); d.line([(0, 97 * S), (220, 97 * S)], fill='#8890c8', width=4); kotak(d, 0, 282, 110, 420, '#0b0b0b')
l, ld = kanvas(170, 60, (30, 32, 85)); tulis(ld, 85, 30, 'ANGIN MALAM', IMPACT, 28, '#ffd34d'); im.paste(l.rotate(90, expand=True), (22 * S, 105 * S)); jadi('rokok_sisi', im)
im, d = kanvas(300, 110, (22, 32, 78)); tulis(d, 100, 55, 'ANGIN MALAM', IMPACT, 34, '#ffd34d'); harga(d, 244, 55, 'rokok', 38); jadi('rokok_atas', im)

# --- Minyak Licin Jaya (pouch)
im, d = kanvas(340, 480, (255, 214, 60), (240, 164, 14))
kotak(d, 0, 0, 340, 58, (250, 246, 226)); kotak(d, 122, 14, 218, 44, '#7d7a6c', 14)
for _ in range(26): oval(d, random.randint(10, 330), random.randint(64, 470), *(random.choice([(3, 3), (5, 5), (8, 8)])), '#fff0a6')
tulis(d, 170, 112, 'LICIN JAYA', IMPACT, 72, '#ffffff', '#1b7a3a', 6, 4, im, 280)
kotak(d, 40, 160, 300, 194, '#1b7a3a', 17); tulis(d, 170, 177, 'MINYAK GORENG', TEBAL, 26, '#fff7c0')
poli(d, [(170, 214), (232, 316), (108, 316)], '#fff6c4'); oval(d, 170, 326, 64, 62, '#fff6c4'); oval(d, 170, 330, 52, 50, '#ffb300'); oval(d, 150, 314, 14, 20, '#fffbe0')
oval(d, 86, 372, 42, 22, '#a8571a'); oval(d, 254, 372, 42, 22, '#a8571a'); oval(d, 86, 366, 30, 12, '#d98836'); oval(d, 254, 366, 30, 12, '#d98836')
tulis(d, 84, 440, '1 LITER', IMPACT, 42, '#1b7a3a', '#fff7c0', 3); harga(d, 270, 426, 'minyak', 42); jadi('minyak', kilap(im, 90))

# --- Kopi Cap Begadang
im, d = kanvas(230, 384, (66, 30, 14), (28, 12, 8))
tulis(d, 115, 50, 'CAP', TEBAL, 22, '#ffcf6b'); tulis(d, 115, 86, 'BEGADANG', IMPACT, 50, '#ffcf6b', '#1c0a04', 3, muat=208)
oval(d, 115, 196, 86, 86, '#f0a030'); oval(d, 88, 176, 26, 28, 'white'); oval(d, 142, 176, 26, 28, 'white')      # muka melek
oval(d, 90, 178, 11, 12, '#1a0c06'); oval(d, 140, 178, 11, 12, '#1a0c06')
for x in (88, 142):
    for a in (-.6, 0, .6, 2.6, 3.2, 3.8): d.line([(x + 15 * math.cos(a)) * S, (176 + 15 * math.sin(a)) * S, (x + 25 * math.cos(a)) * S, (176 + 25 * math.sin(a)) * S], fill='#e03020', width=3)
    d.arc([(x - 26) * S, 196 * S, (x + 26) * S, 214 * S], 0, 180, fill='#8a4a10', width=7)
kotak(d, 70, 224, 160, 274, '#ffffff', 10); d.arc([146 * S, 232 * S, 184 * S, 264 * S], -90, 90, fill='white', width=14); oval(d, 115, 226, 44, 9, '#3a1a0a')
tulis(d, 115, 294, 'KOPI HITAM', TEBAL, 26, 'white'); tulis(d, 60, 346, '20 g', TEBAL, 24, '#ffcf6b'); harga(d, 172, 346, 'kopi', 28); jadi('kopi', kilap(im))

# --- Sampo Kinclong
def sampo(w, h, id, isi):
    im, d = kanvas(w, h, (52, 190, 236), (20, 92, 190))
    for _ in range(24): r = random.randint(5, 17); x = random.randint(0, w); y = random.randint(0, h); oval(d, x, y, r, r, (120, 214, 246)); oval(d, x - r * .3, y - r * .3, r * .3, r * .3, 'white')
    tulis(d, w / 2, h * .16, 'KINCLONG', IMPACT, 54, '#ffffff', '#0a3f94', 4, 6, im, w - 26)
    oval(d, w / 2, h * .5, w * .29, w * .31, '#2a1a12'); oval(d, w / 2, h * .53, w * .21, w * .23, '#f3be92')                 # rambut berkilau
    kurva(d, [(w * .28, h * .46), (w * .42, h * .37), (w * .6, h * .36)], '#8a6a55', 7)
    for s in (-1, 1): d.arc([(w / 2 + s * w * .1 - 12) * S, h * .5 * S, (w / 2 + s * w * .1 + 12) * S, (h * .5 + 16) * S], 180, 360, fill='#2a1a12', width=7)
    d.arc([(w / 2 - 20) * S, (h * .52) * S, (w / 2 + 20) * S, (h * .52 + 30) * S], 10, 170, fill='#b02a2a', width=8)
    for x, y, r in ((.14, .34, 20), (.86, .4, 26), (.82, .64, 15)): poli(d, [(w * x, h * y - r), (w * x + r * .22, h * y - r * .22), (w * x + r, h * y), (w * x + r * .22, h * y + r * .22), (w * x, h * y + r), (w * x - r * .22, h * y + r * .22), (w * x - r, h * y), (w * x - r * .22, h * y - r * .22)], 'white')
    tulis(d, w / 2, h * .765, 'SAMPO', IMPACT, 40, '#fff27a', '#0a3f94', 3); tulis(d, w * .27, h * .9, isi, TEBAL, 23, 'white'); harga(d, w * .75, h * .885, id, 32); return im
jadi('sampo', kilap(sampo(230, 384, 'sampo', '10 ml'))); jadi('botolsampo', sampo(230, 360, 'botolsampo', '170 ml'))

# --- Teh Adem Ayem (gulungan botol penuh: u keliling, v tinggi)
im, d = kanvas(512, 420, (126, 58, 16), (92, 34, 8))
kotak(d, 0, 0, 512, 34, '#d8372a')
for x in range(0, 512, 16): d.line([(x * S, 0), (x * S, 34 * S)], fill='#a01f16', width=5)
for x in (110, 366): d.line([(x * S, 40 * S), (x * S, 420 * S)], fill='#c98a4a', width=26)
for _ in range(420): r = random.uniform(1.2, 4.2); x = random.uniform(0, 512); y = random.uniform(60, 420); oval(d, x, y, r, r * 1.3, '#cfa273'); oval(d, x - r * .3, y - r * .4, r * .4, r * .4, '#ffffff')
kotak(d, 0, 190, 512, 340, '#fdf4d7'); kotak(d, 0, 190, 512, 200, '#2c8a4b'); kotak(d, 0, 330, 512, 340, '#2c8a4b')
for x in (128, 384):
    tulis(d, x, 232, 'ADEM AYEM', IMPACT, 50, '#1e6f3a', muat=196); tulis(d, x - 20, 276, 'TEH MELATI', TEBAL, 21, '#b0541a'); tulis(d, x - 34, 308, '220 ml', TEBAL, 20, '#1e6f3a')
    oval(d, x + 26, 306, 7, 7, '#f2b51e')
    for a in range(5): oval(d, x + 26 + 14 * math.cos(a * 1.257), 306 + 14 * math.sin(a * 1.257), 8, 8, 'white', '#9ab89f', 1)
    harga(d, x + 80, 298, 'minuman', 25)
jadi('teh', im)

# --- Gas Melon, Tirta Segar
im, d = kanvas(560, 260, (240, 142, 52), (206, 104, 28))
for x in range(0, 560, 40): kurva(d, [(x + 6 * math.sin(t), t * 20) for t in range(14)], (250, 172, 90), 5)
for x in (140, 420): tulis(d, x, 92, 'GAS MELON', IMPACT, 62, '#ffffff', '#7d3a08', 5, muat=250); tulis(d, x - 48, 164, '3 KG', IMPACT, 66, '#fff06a', '#7d3a08', 5); harga(d, x + 68, 166, 'gas', 38); tulis(d, x, 228, 'ISI ULANG RUMAH TANGGA', TEBAL, 17, '#5c2a05')
jadi('gas', im)
im, d = kanvas(560, 420, (138, 206, 238), (70, 150, 212))
for y in range(20, 420, 44): kotak(d, 0, y, 560, y + 9, (190, 232, 250)); kotak(d, 0, y + 10, 560, y + 16, (66, 140, 200))
for x in (50, 330): kotak(d, x, 0, x + 16, 420, (214, 242, 254))
kotak(d, 0, 140, 560, 318, '#ffffff'); kotak(d, 0, 296, 560, 318, '#1767b3')
for x in (140, 420):
    tulis(d, x, 186, 'TIRTA SEGAR', IMPACT, 52, '#1767b3', muat=240)
    poli(d, [(x - 92, 284), (x - 48, 220), (x - 4, 284)], '#3aa35c'); poli(d, [(x - 60, 238), (x - 48, 220), (x - 36, 238)], 'white')
    tulis(d, x + 34, 234, 'AIR MINUM', TEBAL, 19, '#1767b3'); tulis(d, x + 24, 266, '19 L', IMPACT, 36, '#1767b3'); harga(d, x + 94, 262, 'galon', 30)
jadi('galon', im)
im, d = kanvas(200, 60, '#f7f7f7'); kotak(d, 0, 0, 200, 60, '#1767b3'); [tulis(d, x, 30, 'SEGEL', TEBAL, 22, 'white') for x in (50, 150)]; jadi('segel', im)

# --- Dus, kasir, kulkas, papan nama
im, d = kanvas(300, 230, (201, 154, 98), (184, 136, 80))
for x in range(0, 300, 7): d.line([(x * S, 0), (x * S, 460)], fill=(190, 142, 86), width=2)
kotak(d, 0, 98, 300, 128, (222, 190, 140)); tulis(d, 52, 196, '▲▲', TEBAL, 34, '#6b4420'); tulis(d, 214, 200, 'JANGAN DIBANTING', TEBAL, 16, '#6b4420'); jadi('dus', im)
STIKER = dict(rokok=('ANGIN MALAM', '#1c2a66', '#ffd34d'), sampo=('KINCLONG sachet', '#1f86cf', 'white'), mi=('Mi GASPOL', '#e8481c', '#ffe27a'), minuman=('ADEM AYEM', '#2c8a4b', '#fdf4d7'), minyak=('LICIN JAYA', '#f0a814', '#14592a'), kopi=('BEGADANG', '#3a1a0a', '#ffcf6b'), telur=('TELUR', '#f3e6cc', '#a0521c'), botolsampo=('KINCLONG botol', '#1b5fb5', 'white'))
for k, (t, a, b) in STIKER.items(): im, d = kanvas(200, 100, a); kotak(d, 5, 5, 195, 95, None, 8, b, 4); tulis(d, 100, 50, t, IMPACT, 44, b, muat=172); jadi('stiker_' + k, im)
im, d = kanvas(240, 240, '#39424e')
kotak(d, 14, 12, 226, 66, '#a9c79a', 6); tulis(d, 160, 40, '24.000', TEBAL, 38, '#1d2b1a')
for r in range(4):
    for c in range(4): col = ['#e9edf0', '#e9edf0', '#e9edf0', '#e88b2e'][c]; kotak(d, 14 + c * 54, 78 + r * 40, 62 + c * 54, 112 + r * 40, col, 7); tulis(d, 38 + c * 54, 95 + r * 40, '789÷456×123-0.=+'[r * 4 + c], TEBAL, 24, '#222')
jadi('kalkulator', im)
im, d = kanvas(230, 100, '#f0b7a8'); kotak(d, 6, 6, 224, 94, None, 4, '#b33a32', 3); oval(d, 160, 50, 32, 36, '#d86a5c'); oval(d, 160, 40, 13, 14, '#f7d8c8'); oval(d, 160, 72, 24, 18, '#a33'); tulis(d, 62, 34, '10.000', TEBAL, 26, '#8e2620'); tulis(d, 62, 68, 'UANG MAINAN', TEBAL, 12, '#8e2620'); jadi('uang', im)
im, d = kanvas(480, 110, '#d8372a', '#a81d14'); tulis(d, 240, 55, 'ADEM AYEM', IMPACT, 78, 'white', '#6e0f0a', 5); [oval(d, x, 55, 26, 26, '#ffd34d') for x in (42, 438)]; jadi('merek_kulkas', im)
im, d = kanvas(256, 200, (216, 196, 160), (196, 172, 134)); [oval(d, random.randint(0, 256), random.randint(0, 200), 2, 1, (180, 154, 116)) for _ in range(300)]; jadi('karton_telur', im)
im, d = kanvas(128, 128, (226, 164, 112), (208, 140, 90)); [oval(d, random.randint(0, 128), random.randint(0, 128), 1.4, 1.2, (170, 104, 62)) for _ in range(70)]; jadi('cangkang', im)
for n, c in dict(putih='#f4f4f0', hitam='#22242a', krom='#b9c2cb', merah='#d8372a', biru='#1f86cf', kuning='#f2b51e', coklat='#7c4a26', hijau='#2c8a4b', logam='#8b9199', oranye='#d8751e', biru_tua='#0f4fa8', emas='#c9962e', krem='#efe2c2', es='#cfe9f3', tali='#e8dcc0').items(): simpan('w_' + n, Image.new('RGB', (24, 24), c))
atlas.save(KELUAR / 'atlas.jpg', quality=88)
(pathlib.Path(__file__).parent / 'atlas.json').write_text(json.dumps(peta))

# --- Papan nama dan tekstur ulang
im, d = kanvas(1024, 72, '#f6c12c'); kotak(d, 6, 5, 1018, 67, None, 10, '#b5281c', 5)
tulis(d, 512, 37, 'WARUNG MADURA  24 JAM', IMPACT, 54, '#b5281c', '#fff4c4', 3)
for x, t in ((130, 'SEMBAKO'), (896, 'GAS & GALON')): tulis(d, x, 37, t, TEBAL, 26, '#1f5c36')
im.resize((1024, 72), Image.LANCZOS).save(KELUAR / 'papan.jpg', quality=90)
def derau(im, k):
    n = Image.effect_noise(im.size, k).convert('L'); return Image.blend(im, ImageChops.overlay(im, Image.merge('RGB', (n, n, n))), .6)
def ubin(nama, gambar, uk=512, k=26): im = Image.new('RGB', (uk, uk)); gambar(im, ImageDraw.Draw(im), uk); derau(im, k).save(KELUAR / f'{nama}.jpg', quality=82)
def kayu(im, d, u):
    n = 4
    for i in range(n):
        b = random.randint(-12, 12); y0 = i * u // n; d.rectangle([0, y0, u, y0 + u // n], fill=(170 + b, 112 + b, 62 + b))
        for _ in range(16):
            y = y0 + random.randint(4, u // n - 4); a = random.uniform(1, 4); f = random.choice([1, 2, 3]); g = random.randint(-26, 14)
            d.line([(x, y + a * math.sin(2 * math.pi * f * x / u)) for x in range(0, u + 8, 8)], fill=(158 + b + g, 100 + b + g, 54 + b + g), width=random.randint(1, 4))
        d.line([(0, y0), (u, y0)], fill=(74, 44, 22), width=5); d.line([(0, y0 + 5), (u, y0 + 5)], fill=(206, 150, 94), width=2)
def tembok(im, d, u):
    n = 8
    for i in range(n): b = random.randint(-7, 7); x = i * u // n; d.rectangle([x, 0, x + u // n, u], fill=(236 + b, 236 + b, 236 + b)); d.line([(x, 0), (x, u)], fill=(150, 150, 150), width=4); d.line([(x + 4, 0), (x + 4, u)], fill=(255, 255, 255), width=2)
def lantai(im, d, u):
    n = 4; s = u // n
    for i in range(n):
        for j in range(n): c = (232, 212, 176) if (i + j) % 2 else (186, 92, 62); b = random.randint(-8, 8); d.rectangle([i * s, j * s, i * s + s, j * s + s], fill=tuple(q + b for q in c)); d.rectangle([i * s, j * s, i * s + s, j * s + s], outline=(120, 104, 88), width=3)
def beton(im, d, u):
    d.rectangle([0, 0, u, u], fill=(158, 156, 152))
    for _ in range(500): x, y = random.randint(8, u - 8), random.randint(8, u - 8); r = random.randint(1, 4); g = random.randint(136, 176); d.ellipse([x - r, y - r, x + r, y + r], fill=(g, g, g - 4))
    d.line([(0, 0), (u, 0)], fill=(110, 108, 104), width=5); d.line([(0, 0), (0, u)], fill=(110, 108, 104), width=5)
def aspal(im, d, u):
    d.rectangle([0, 0, u, u], fill=(70, 72, 80))
    for _ in range(3000): x, y = random.randint(2, u - 2), random.randint(2, u - 2); g = random.randint(48, 104); d.ellipse([x - 1, y - 1, x + 1, y + 1], fill=(g, g, g + 6))
for f in (kayu, tembok, lantai, beton, aspal): ubin(f.__name__, f)
print('atlas terpakai sampai baris', kursor[1] + kursor[2], '| kB:', {p.name: p.stat().st_size // 1024 for p in KELUAR.glob('*.jpg')})
