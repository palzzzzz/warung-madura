import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { ModelOrang } from '../config';
import { ambilModel, animasi, salinModel } from '../aset';

export type Gerak = 'berdiri' | 'jalan' | 'lari' | 'menunjuk' | 'marah' | 'garuk' | 'bayar' | 'duduk' | 'dorong' | 'jongkok' | 'melayani';
const NORMAL = new THREE.Color(1, 1, 1), PANAS = new THREE.Color(1, 0.74, 0.68);
/** Kecepatan jalan (m/detik) yang cocok dengan langkah animasinya. */
const LANGKAH: Partial<Record<Gerak, number>> = { jalan: 1.3, lari: 3.6, dorong: 1.3 };

/** Mengganti warna baju tanpa menyentuh kulit, rambut, dan mata. Hasilnya disimpan supaya memori tidak bertambah. */
const lemari = new Map<string, THREE.BufferGeometry>();
function gantiBaju(asal: THREE.BufferGeometry, kunci: string, geser: number, bibir: number) {
  const ada = lemari.get(kunci);
  if (ada) return ada;
  const g = new THREE.BufferGeometry(), w = asal.attributes.color.clone(), c = new THREE.Color(), h = { h: 0, s: 0, l: 0 };
  for (const [n, a] of Object.entries(asal.attributes)) g.setAttribute(n, a);
  g.setIndex(asal.index);
  for (let i = 0; i < w.count; i++) {
    if (asal.attributes.skinIndex.getX(i) === bibir) continue;
    c.fromBufferAttribute(w, i).getHSL(h);
    if (h.s < 0.2 || h.l < 0.03 || (h.h > 0.02 && h.h < 0.12)) continue;
    c.setHSL((h.h + geser) % 1, h.s, h.l);
    w.setXYZ(i, c.r, c.g, c.b);
  }
  g.setAttribute('color', w);
  lemari.set(kunci, g);
  return g;
}

/** Anak-anak memakai tubuh warga dewasa, jadi kumisnya dilipat menjadi satu titik di dalam wajah. */
function cukurKumis(m: THREE.SkinnedMesh) {
  const kunci = `${m.geometry.uuid}|tanpaKumis`, ada = lemari.get(kunci);
  if (ada) return ada;
  const asal = m.geometry, g = new THREE.BufferGeometry(), p = asal.attributes.position.clone(), w = asal.attributes.color, v = new THREE.Vector3(), kepala = m.skeleton.bones.findIndex((t) => t.name === 'kepala');
  for (const [n, a] of Object.entries(asal.attributes)) g.setAttribute(n, a);
  g.setIndex(asal.index);
  m.updateWorldMatrix(true, false);
  m.skeleton.bones.forEach((t) => t.updateWorldMatrix(true, false));
  let titik = -1;
  for (let i = 0; i < p.count; i++) {
    if (asal.attributes.skinIndex.getX(i) !== kepala || w.getX(i) > 0.05) continue;
    m.localToWorld(m.getVertexPosition(i, v));
    if (v.y < 1.3 || v.y > 1.375 || v.z < 0.15 || Math.abs(v.x) > 0.1) continue;
    if (titik < 0) titik = i;
    p.setXYZ(i, p.getX(titik), p.getY(titik), p.getZ(titik));
  }
  g.setAttribute('position', p);
  lemari.set(kunci, g);
  return g;
}

/** Bola batas pose dasar, dilebihkan supaya tangan dan langkah terjauh tetap di dalamnya. Dihitung sekali per model. */
const bola = new Map<string, THREE.Sphere>();
function batasOrang(m: THREE.SkinnedMesh, kunci: string) {
  let b = bola.get(kunci);
  if (!b) { let akar: THREE.Object3D = m; while (akar.parent) akar = akar.parent; akar.updateMatrixWorld(true); m.computeBoundingSphere(); b = m.boundingSphere!.clone(); b.radius *= 1.5; bola.set(kunci, b); }
  return b;
}

/** Karakter bertulang dari Blender; wajah menghadap +Z lokal. */
export class Karakter {
  grup = new THREE.Group();
  private pencampur: THREE.AnimationMixer;
  private aksi = new Map<string, THREE.AnimationAction>();
  private kini: Gerak = 'berdiri';
  private bahan: THREE.MeshLambertMaterial;
  private kain: THREE.Material | null = null;
  private tulang: Record<'mulut' | 'mata' | 'alis_L' | 'alis_R', THREE.Object3D>;
  private alisAwal: [THREE.Quaternion, THREE.Quaternion];
  private uang: THREE.Object3D;
  private kedip = Math.random() * 4;

  /** `jauh` memakai model ringan untuk orang lewat; `baju` 0..1 menggeser warna bajunya. */
  constructor(tipe: ModelOrang, jauh = false, baju = 0) {
    const r = clone(ambilModel('rangka')), nama = jauh ? `${tipe}_jauh` : tipe;
    // Orang yang memakai kain bertekstur terdiri dari dua mesh di dalam satu grup.
    for (const o of [...r.children]) if ((o instanceof THREE.SkinnedMesh || o.children[0] instanceof THREE.SkinnedMesh) && o.name !== nama) r.remove(o);
    this.bahan = null!;
    r.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      o.boundingSphere = batasOrang(o, `${nama}|${o.name}|${o.material.name}`); // di luar pandangan tidak digambar
      const b = o.material as THREE.MeshLambertMaterial;
      if (b.name === 'kulit') { this.bahan = b.clone(); o.material = this.bahan; if (baju) o.geometry = gantiBaju(o.geometry, `${nama}|${baju}`, baju, o.skeleton.bones.findIndex((t) => t.name === 'mulut')); }
      else if (baju) { const k = b.clone(); k.color.setHSL(baju, 0.45, 0.72); o.material = k; this.kain = k; }
    });
    this.grup.add(r);
    const t = (n: string) => r.getObjectByName(n)!;
    this.tulang = { mulut: t('mulut'), mata: t('mata'), alis_L: t('alis_L'), alis_R: t('alis_R') };
    this.alisAwal = [this.tulang.alis_L.quaternion.clone(), this.tulang.alis_R.quaternion.clone()];
    this.uang = salinModel('uang');
    this.uang.position.set(0, 0.1, 0);
    this.uang.rotation.x = Math.PI / 2;
    this.uang.visible = false;
    t('tangan_R').add(this.uang);
    this.pencampur = new THREE.AnimationMixer(r);
    for (const k of animasi) this.aksi.set(k.name, this.pencampur.clipAction(k));
    this.aksi.get('berdiri')!.play();
    this.pencampur.update(Math.random() * 2);
  }

  cukur() { this.grup.traverse((o) => { if (o instanceof THREE.SkinnedMesh && o.geometry.attributes.color) o.geometry = cukurKumis(o); }); }
  tulangKepala() { return this.grup.getObjectByName('kepala')!; }
  gerak(g: Gerak, kecepatan = 0) {
    const a = this.aksi.get(g)!;
    a.timeScale = LANGKAH[g] ? kecepatan / LANGKAH[g]! : 1;
    if (g === this.kini) return;
    this.aksi.get(this.kini)!.fadeOut(0.22);
    a.reset().fadeIn(0.22).play();
    this.kini = g;
    this.uang.visible = g === 'bayar';
  }

  perbarui(dt: number, bukaMulut: number, marah: number) {
    this.pencampur.update(dt);
    this.tulang.mulut.scale.set(1 + bukaMulut * 0.1, 0.8 + bukaMulut * 2.2, 1);
    this.kedip -= dt;
    this.tulang.mata.scale.y = this.kedip < 0.12 ? 0.12 : 1;
    if (this.kedip < 0) this.kedip = 2 + Math.random() * 3;
    // Alis turun ke tengah saat kesal.
    const m = Math.max(0, marah - 0.35) * 0.9, q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1);
    this.tulang.alis_L.quaternion.copy(q.setFromAxisAngle(z, m)).multiply(this.alisAwal[0]);
    this.tulang.alis_R.quaternion.copy(q.setFromAxisAngle(z, -m)).multiply(this.alisAwal[1]);
    this.bahan.color.lerpColors(NORMAL, PANAS, Math.max(0, marah - 0.45) * 1.6);
  }
  buang() {
    this.pencampur.stopAllAction();
    this.bahan.dispose();
    this.kain?.dispose();
    this.grup.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
  }
}
