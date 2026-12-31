"""Mendengarkan ulang semua potongan dengan model kedua, urutannya diacak supaya tidak terbantu konteks.
Pakai: python alat/suara/periksa.py <laporan.json> <hasil.json> [model]"""
import sys, json, random, time
import numpy as np
from faster_whisper import WhisperModel
from dengar import baca
L = json.load(open(sys.argv[1], encoding='utf8'))['potongan']; random.Random(7).shuffle(L)
if len(sys.argv) > 4: L = [p for p in L if p['id'] in sys.argv[4].split(',')]
m = WhisperModel(sys.argv[3] if len(sys.argv) > 3 else 'D:/model-suara/whisper-turbo', device='cpu', compute_type='int8', cpu_threads=4)
H, i, t0 = {}, 0, time.time()
while i < len(L):
    x, letak = [np.zeros(4800, np.float32)], []; n = 4800
    while i < len(L):
        a = baca(f"suara/potongan/{L[i]['id']}.mp3")
        if letak and n + len(a) + 14400 > 29 * 16000: break
        letak.append((L[i]['id'], n / 16000, (n + len(a)) / 16000)); x += [a, np.zeros(14400, np.float32)]; n += len(a) + 14400; i += 1
    seg, _ = m.transcribe(np.concatenate(x), language='id', word_timestamps=True, condition_on_previous_text=False, beam_size=3)
    W = [w for s in seg for w in s.words]
    for k, a, b in letak: H[k] = ''.join(w.word for w in W if a - .45 <= (w.start + w.end) / 2 < b + .45).strip()
    print(i, f'{time.time()-t0:.0f}s', flush=True); json.dump(H, open(sys.argv[2], 'w', encoding='utf8'), ensure_ascii=False)
print('SELESAI')
