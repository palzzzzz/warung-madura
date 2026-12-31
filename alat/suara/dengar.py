"""Transkrip semua MP3 mentah dengan Whisper lokal, lengkap dengan waktu per kata.
Pakai: python alat/suara/dengar.py suara/mentah <hasil.json> [model] [batas_file]"""
import sys, glob, os, json, time
import av, numpy as np
from faster_whisper import WhisperModel

def baca(f, hz=16000):
    with av.open(f) as c:
        r = av.AudioResampler('flt', 'mono', hz)
        p = [x.to_ndarray()[0] for k in c.decode(audio=0) for x in r.resample(k)]
        p += [x.to_ndarray()[0] for x in r.resample(None)]
    return np.concatenate(p).astype(np.float32)

if __name__ == '__main__':
    d, o = sys.argv[1:3]
    m = WhisperModel(sys.argv[3] if len(sys.argv) > 3 else 'D:/model-suara/whisper-small', device='cpu', compute_type='int8', cpu_threads=4)
    batas = int(sys.argv[4]) if len(sys.argv) > 4 else 99
    H = json.load(open(o, encoding='utf8')) if os.path.exists(o) else {}
    for f in sorted(glob.glob(d + '/*.mp3'), key=os.path.getsize)[:batas]:
        n = os.path.basename(f)
        if n in H: continue
        t = time.time(); a = baca(f)
        seg, _ = m.transcribe(a, language='id', word_timestamps=True, condition_on_previous_text=False, beam_size=3)
        H[n] = [dict(a=s.start, b=s.end, t=s.text, w=[(w.start, w.end, w.word, w.probability) for w in s.words]) for s in seg]
        json.dump(H, open(o, 'w', encoding='utf8'), ensure_ascii=False)
        print(f'\n## {n[34:60]} audio {len(a)/16000:.1f}s, proses {time.time()-t:.0f}s', flush=True)
        for s in H[n]: print(f"{s['a']:.1f}-{s['b']:.1f}{s['t']}", flush=True)
