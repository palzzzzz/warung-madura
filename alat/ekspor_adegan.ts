import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

/** Membekukan adegan game yang sedang tampil menjadi satu GLB + daftar lampu untuk Blender (lihat render/render.py). Hanya dipakai alat, tidak ikut ke game. */
export async function eksporAdegan(game: any, tanpaOrang = false) {
  /** Pose tiap orang (posisi tulang di dunia), dipakai Blender untuk memasang manusia realistis di tempat yang sama. */
  const orang: { model: string; baju: string; tulang: Record<string, number[]>; depan: number[] }[] = [];
  const akar = new THREE.Scene(), bahan = new Map<string, THREE.MeshStandardMaterial>(), V = new THREE.Vector3(), W = new THREE.Vector3();
  const lampu: { jenis: string; p: number[]; arah?: number[] }[] = [];
  game.adegan.updateMatrixWorld(true);
  const tambah = (asal: THREE.Mesh, m: THREE.Matrix4, warna?: THREE.Color) => {
    const b = asal.material as any, n: string = b.name;
    if (b.transparent && n !== 'kaca') return; // bayangan, sorot, dan pendar palsu: Blender menghitung yang asli
    // Warna titik pada bangunan, aspal, dan terpal adalah cahaya panggangan; di Blender cahayanya dihitung ulang.
    const kulit = n === 'kulit', jenis = kulit ? 'kulit' : n || (b.isMeshBasicMaterial ? 'jalan' : 'dinding');
    const rata = b.isMeshBasicMaterial && b.vertexColors ? new THREE.Color(0xd8d4c8) : b.color.clone();
    if (warna) rata.multiply(warna);
    const kunci = [jenis, b.map?.uuid, rata.getHexString()].join('|');
    if (!bahan.has(kunci)) bahan.set(kunci, Object.assign(new THREE.MeshStandardMaterial({ map: b.map, color: rata, vertexColors: kulit, side: b.side, roughness: 0.6, metalness: 0 }), { name: `${jenis}__${bahan.size}` }));
    const s = asal.geometry, g = new THREE.BufferGeometry(), P = s.attributes.position, p = new Float32Array(P.count * 3), kulitan = (asal as any).isSkinnedMesh;
    for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); if (kulitan) (asal as THREE.SkinnedMesh).applyBoneTransform(i, V); V.applyMatrix4(m).toArray(p, i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const N = s.attributes.normal;
    if (N && !kulitan) { const q = new THREE.Matrix3().getNormalMatrix(m), a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) W.fromBufferAttribute(N, i).applyMatrix3(q).normalize().toArray(a, i * 3); g.setAttribute('normal', new THREE.BufferAttribute(a, 3)); }
    if (s.attributes.uv) { const u = s.attributes.uv, a = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { a[i * 2] = u.getX(i); a[i * 2 + 1] = u.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); }
    if (kulit && s.attributes.color) { const c = s.attributes.color, a = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { a[i * 3] = c.getX(i); a[i * 3 + 1] = c.getY(i); a[i * 3 + 2] = c.getZ(i); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    if (s.index) g.setIndex(s.index.clone());
    if (kulitan) g.computeVertexNormals();
    akar.add(Object.assign(new THREE.Mesh(g, bahan.get(kunci)), { name: `${jenis}_${akar.children.length}` }));
  };
  const M = new THREE.Matrix4(), C = new THREE.Color(), kamera = game.pemain.kamera;
  game.adegan.traverseVisible((o: any) => {
    for (let a = o; a; a = a.parent) if (a === kamera) return; // tangan pemain
    if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); if (Math.abs(M.determinant()) > 1e-12) tambah(o, M.premultiply(o.matrixWorld).clone(), o.instanceColor ? (o.getColorAt(i, C), C.clone()) : undefined); }
    else if (tanpaOrang && o.isSkinnedMesh) {
      if (o.material.name !== 'kulit') return;
      const t: Record<string, number[]> = {};
      for (const b of o.skeleton.bones) t[b.name] = b.getWorldPosition(V).toArray();
      const c = o.geometry.attributes.color, n: Record<string, number> = {};
      for (let i = 0; i < c.count; i++) { C.fromBufferAttribute(c, i); const h = { h: 0, s: 0, l: 0 }; C.getHSL(h); if (h.s < 0.2 || h.l < 0.03 || (h.h > 0.02 && h.h < 0.12)) continue; const k = C.getHexString(); n[k] = (n[k] ?? 0) + 1; }
      orang.push({ model: o.name || o.parent.name, baju: Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '808080', tulang: t, depan: new THREE.Vector3(0, 0, 1).transformDirection(o.skeleton.bones[0].parent!.matrixWorld).toArray() });
    }
    else if (tanpaOrang && o.isMesh && (() => { for (let a = o.parent; a; a = a.parent) if (a.isBone) return true; return false; })()) return;
    else if (o.isMesh) tambah(o, o.matrixWorld);
    else if (o.isPointLight) lampu.push({ jenis: 'warung', p: o.getWorldPosition(V).toArray() });
    else if (o.isPoints) {
      const q = o.geometry.attributes.position, depan = o.parent !== game.jalan.grup;
      for (let i = 0; i < q.count; i++) lampu.push({ jenis: depan ? 'sorot' : 'jalan', p: V.fromBufferAttribute(q, i).applyMatrix4(o.matrixWorld).toArray(), arah: depan ? new THREE.Vector3(1, -0.16, 0).transformDirection(o.matrixWorld).toArray() : undefined });
    }
  });
  const glb = new Uint8Array((await new GLTFExporter().parseAsync(akar, { binary: true })) as ArrayBuffer);
  let s = '';
  for (let i = 0; i < glb.length; i += 32768) s += String.fromCharCode(...glb.subarray(i, i + 32768));
  return { glb: btoa(s), lampu, orang };
}
