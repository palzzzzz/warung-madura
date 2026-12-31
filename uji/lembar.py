"""Menggabungkan screenshot uji/hasil/<awalan>-*.png menjadi lembar 2x3."""
import glob, sys
from PIL import Image
f = sorted(q for a in sys.argv[1:] for q in glob.glob(f'uji/hasil/{a}*.png'))
for k in range(0, len(f), 6):
    s = Image.new('RGB', (1366, 1152))
    for i, p in enumerate(f[k:k + 6]): s.paste(Image.open(p).convert('RGB').resize((683, 384)), ((i % 2) * 683, (i // 2) * 384))
    s.save(f'uji/hasil/lembar{k // 6}.jpg', quality=88)
