"""Alat bantu membuat mesh. Semua koordinat memakai sumbu game: x kanan, y atas, z ke arah jalan."""
import json, math, pathlib
import bpy, bmesh, numpy as np
AKAR = pathlib.Path(__file__).resolve().parents[2]
ATLAS = json.loads((pathlib.Path(__file__).parent / 'atlas.json').read_text())
def ke_blender(p): p = np.asarray(p, float); return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
def bersihkan():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def bahan(n):
    return bpy.data.materials.get(n) or bpy.data.materials.new(n)
def petakan(reg, u, v):
    a = ATLAS[reg]; return a[0] + (a[2] - a[0]) * u, a[1] + (a[3] - a[1]) * v

class Bentuk:
    """Mengumpulkan bagian-bagian menjadi satu objek."""
    def __init__(s): s.v, s.f, s.uv, s.m, s.h = [], [], [], [], []
    def tambah(s, v, f, uv, mat='atlas', halus=True):
        o = len(s.v); s.v += [tuple(map(float, p)) for p in v]
        for q, w in zip(f, uv): s.f.append([i + o for i in q]); s.uv.append(w); s.m.append(mat); s.h.append(halus)
        return s
    def kisi(s, nu, nv, fn, reg, tutup=False, mat='atlas', balik=False, uvfn=None, halus=True):
        """fn(u,v) -> titik. Sisi depan mengikuti u kanan dan v atas."""
        v = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; f, uv = [], []
        for j in range(nv):
            for i in range(nu):
                a = j * (nu + 1) + i; q = [a, a + 1, a + nu + 2, a + nu + 1]; c = [(i / nu, j / nv), ((i + 1) / nu, j / nv), ((i + 1) / nu, (j + 1) / nv), (i / nu, (j + 1) / nv)]
                r = reg(v[a], v[a + 1], v[a + nu + 2]) if callable(reg) else reg
                w = [petakan(r, *(uvfn(*t) if uvfn else t)) for t in c]
                if balik: q, w = q[::-1], w[::-1]
                f.append(q); uv.append(w)
        return s.tambah(v, f, uv, mat, halus)
    def putar(s, profil, reg, seg=20, pusat=(0, 0, 0), y0=None, y1=None, rx=1, rz=1, mat='atlas', geser=0.0):
        """Benda bubut. profil = [(jari-jari, y)] dari bawah ke atas."""
        ys = [p[1] for p in profil]; y0 = min(ys) if y0 is None else y0; y1 = max(ys) if y1 is None else y1
        v, f, uv = [], [], []
        for r, y in profil:
            for i in range(seg + 1):
                a = 2 * math.pi * (i / seg + geser); v.append((pusat[0] + r * rx * math.sin(a), pusat[1] + y, pusat[2] + r * rz * math.cos(a)))
        for j in range(len(profil) - 1):
            for i in range(seg):
                a = j * (seg + 1) + i; f.append([a, a + 1, a + seg + 2, a + seg + 1])
                t = [min(1, max(0, (profil[k][1] - y0) / max(1e-6, y1 - y0))) for k in (j, j, j + 1, j + 1)]
                uv.append([petakan(reg, u, w) for u, w in zip((i / seg, (i + 1) / seg, (i + 1) / seg, i / seg), t)])
        return s.tambah(v, f, uv, mat)
    def bola(s, c, r, reg, seg=12, rk=8, mat='atlas'):
        r = (r, r, r) if np.isscalar(r) else r
        return s.putar([(math.sin(math.pi * j / rk), -math.cos(math.pi * j / rk) * r[1]) for j in range(rk + 1)], reg, seg, c, rx=r[0], rz=r[2], mat=mat)
    def tabung(s, a, b, r, reg, seg=8, mat='atlas', r2=None):
        a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); d /= L; r2 = r if r2 is None else r2
        t = np.cross(d, (0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0)); t /= np.linalg.norm(t); k = np.cross(t, d)
        v, f, uv = [], [], []
        for p, q in ((a, 0), (a, r), (b, r2), (b, 0)):
            for i in range(seg): w = 2 * math.pi * i / seg; v.append(p + q * (t * math.cos(w) + k * math.sin(w)))
        for j in range(3):
            for i in range(seg): n = (i + 1) % seg; f.append([j * seg + i, j * seg + n, (j + 1) * seg + n, (j + 1) * seg + i]); uv.append([petakan(reg, x, y) for x, y in ((0, 0), (1, 0), (1, 1), (0, 1))])
        # pastikan muka menghadap ke luar
        m = f[seg]; n = np.cross(np.array(v[m[1]]) - v[m[0]], np.array(v[m[2]]) - v[m[1]])
        if n @ (np.array(v[m[0]]) + v[m[2]] - a - b) < 0: f = [q[::-1] for q in f]; uv = [q[::-1] for q in uv]
        return s.tambah(v, f, uv, mat)
    def kotak(s, x0, x1, y0, y1, z0, z1, reg='w_putih', bulat=.006, mat='atlas', sisi=None, luas=None, skala=1.0, ruas=2, mat3=None):
        """Kotak bersudut tumpul. sisi = {'z+': region, ...}; untuk bahan ubin, UV memakai meter / skala."""
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
        L = np.array([x1 - x0, y1 - y0, z1 - z0]); C = np.array([x0 + x1, y0 + y1, z0 + z1]) / 2
        for p in b.verts: p.co = tuple(np.array(p.co) * L + C)
        t = min(bulat, L.min() * .45)
        if t > 0: bmesh.ops.bevel(b, geom=b.edges[:], offset=t, segments=ruas, affect='EDGES', profile=.5)
        e = luas or (x0, x1, y0, y1, z0, z1); v = [tuple(p.co) for p in b.verts]; b.verts.index_update(); f, uv = [], []
        for q in b.faces:
            n = np.array(q.normal); k = int(np.argmax(abs(n))); nm = 'xyz'[k] + ('+' if n[k] > 0 else '-'); r = (sisi or {}).get(nm, reg); w = []
            for l in q.loops:
                x, y, z = l.vert.co; X = [x, y, z]
                if mat not in ('atlas', 'dus', 'sachet', 'nyala', 'lampu', 'lampu_merah'):
                    st = ((z, y), (x, z), (x, y))[k]; i, j = ((2, 1), (0, 2), (0, 1))[k]
                    w.append((st[1] / skala, st[0] / skala) if L[j] > L[i] else (st[0] / skala, st[1] / skala)); continue   # serat mengikuti sisi panjang
                g = [(X[i] - e[2 * i]) / (e[2 * i + 1] - e[2 * i]) for i in range(3)]
                U, V = {'x+': (1 - g[2], g[1]), 'x-': (g[2], g[1]), 'y+': (g[0], 1 - g[2]), 'y-': (g[0], g[2]), 'z+': (g[0], g[1]), 'z-': (1 - g[0], g[1])}[nm]
                w.append(petakan(r, min(1, max(0, U)), min(1, max(0, V))))
            f.append([l.vert.index for l in q.loops]); uv.append(w)
        b.free(); return s.tambah(v, f, uv, mat, False)
    def jadi(s, nama, cahaya=None):
        """cahaya(titik, normal) -> terang 0..1 per kanal; disimpan sebagai warna titik supaya game tidak menghitung lampu."""
        me = bpy.data.meshes.new(nama); me.from_pydata(ke_blender(np.array(s.v)).tolist(), [], s.f)
        daftar = sorted(set(s.m)); [me.materials.append(bahan(m)) for m in daftar]
        me.polygons.foreach_set('material_index', [daftar.index(m) for m in s.m]); me.polygons.foreach_set('use_smooth', s.h)
        l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', [c for w in s.uv for p in w for c in p])
        if cahaya:
            P = np.array(s.v); w = []
            for q in s.f: n = np.cross(P[q[1]] - P[q[0]], P[q[2]] - P[q[1]]); n = n / (np.linalg.norm(n) + 1e-9); w += [(*np.clip(cahaya(P[i], n), 0, 1), 1) for i in q]
            c = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); c.data.foreach_set('color_srgb', np.array(w).ravel()); me.color_attributes.active_color = c
        b = bmesh.new(); b.from_mesh(me); bmesh.ops.dissolve_degenerate(b, dist=1e-6, edges=b.edges[:]); b.to_mesh(me); b.free()
        o = bpy.data.objects.new(nama, me); bpy.context.scene.collection.objects.link(o); return o
def padatkan(f):
    """Menyimpan posisi dan UV 16-bit, normal dan warna 8-bit (KHR_mesh_quantization, didukung langsung oleh three.js)."""
    import struct
    d = f.read_bytes(); n = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + n]); biner = d[28 + n:]; T = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; K = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    def ambil(i):
        a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; assert 'byteStride' not in v
        return np.frombuffer(biner, T[a['componentType']], a['count'] * K[a['type']], v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], -1)
    keluar, acc, view = bytearray(), [], []
    def simpan(x, ct, tipe, tujuan, langkah=None, **e):
        while len(keluar) % 4: keluar.append(0)
        b = x.tobytes(); v = {'buffer': 0, 'byteOffset': len(keluar), 'byteLength': len(b), 'target': tujuan}
        if langkah: v['byteStride'] = langkah
        view.append(v); keluar.extend(b); acc.append({'bufferView': len(view) - 1, 'componentType': ct, 'count': len(x), 'type': tipe, **e}); return len(acc) - 1
    def empat(x, dt): return np.concatenate([x, np.zeros((len(x), 4 - x.shape[1]))], 1).round().astype(dt)
    for node in J['nodes']:
        if 'mesh' not in node: continue
        P = J['meshes'][node['mesh']]['primitives']; besar = max(float(abs(ambil(p['attributes']['POSITION'])).max()) for p in P); node['scale'] = [c * besar for c in node.get('scale', [1, 1, 1])]
        for p in P:
            A = p['attributes']; q = empat(ambil(A['POSITION']) / besar * 32767, '<i2'); baru = {'POSITION': simpan(q, 5122, 'VEC3', 34962, 8, normalized=True, min=q[:, :3].min(0).tolist(), max=q[:, :3].max(0).tolist())}
            if 'NORMAL' in A: baru['NORMAL'] = simpan(empat(ambil(A['NORMAL']) * 127, 'i1'), 5120, 'VEC3', 34962, 4, normalized=True)
            if 'TEXCOORD_0' in A:
                u = ambil(A['TEXCOORD_0'])
                baru['TEXCOORD_0'] = simpan((u * 65535).round().astype('<u2'), 5123, 'VEC2', 34962, 4, normalized=True) if u.min() >= 0 and u.max() <= 1 else simpan(u, 5126, 'VEC2', 34962)
            if 'COLOR_0' in A:
                a = J['accessors'][A['COLOR_0']]; w = ambil(A['COLOR_0']).astype(float) / {5121: 255, 5123: 65535, 5126: 1}[a['componentType']]; w = np.concatenate([w[:, :3], np.ones((len(w), 1))], 1)
                baru['COLOR_0'] = simpan((w * 255).round().astype('u1'), 5121, 'VEC4', 34962, 4, normalized=True)
            i = ambil(p['indices']); p['indices'] = simpan(i.astype('<u2') if i.max() < 65535 else i, 5123 if i.max() < 65535 else 5125, 'SCALAR', 34963); p['attributes'] = baru
    while len(keluar) % 4: keluar.append(0)
    J['accessors'], J['bufferViews'], J['buffers'] = acc, view, [{'byteLength': len(keluar)}]
    for k in ('extensionsUsed', 'extensionsRequired'): J[k] = sorted({*J.get(k, []), 'KHR_mesh_quantization'})
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    f.write_bytes(struct.pack('<4sIIII', b'glTF', 2, 28 + len(j) + len(keluar), len(j), 0x4E4F534A) + j + struct.pack('<II', len(keluar), 0x004E4942) + bytes(keluar))
def ekspor(nama, padat=False, **k):
    f = AKAR / 'public' / 'aset' / nama
    bpy.ops.export_scene.gltf(filepath=str(f), export_format='GLB', export_yup=True, export_image_format='NONE', **k)
    if padat: padatkan(f)
    print(nama, f.stat().st_size // 1024, 'kB')
