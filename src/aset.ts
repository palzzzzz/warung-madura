import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Model dari Blender (alat/blender) dan teksturnya. Dimuat sekali sebelum game dibuat. */
const model = new Map<string, THREE.Object3D>();
export const animasi: THREE.AnimationClip[] = [];
export const tekstur = {} as Record<'atlas' | 'kayu' | 'tembok' | 'lantai' | 'beton' | 'aspal' | 'papan', THREE.Texture>;
const bahan: Record<string, THREE.Material> = {};

export async function muatAset() {
  const dasar = `${import.meta.env.BASE_URL}aset/`, gltf = new GLTFLoader(), tex = new THREE.TextureLoader();
  const [barang, tokoh] = await Promise.all([
    gltf.loadAsync(`${dasar}barang.glb`), gltf.loadAsync(`${dasar}tokoh.glb`),
    ...(['atlas', 'kayu', 'tembok', 'lantai', 'beton', 'aspal', 'papan'] as const).map(async (n) => {
      const t = await tex.loadAsync(`${dasar}${n}.jpg`);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      if (n === 'atlas') t.flipY = false; // mengikuti UV glTF
      else t.wrapS = t.wrapT = THREE.RepeatWrapping;
      tekstur[n] = t;
    }),
  ]) as unknown as { scene: THREE.Group; animations: THREE.AnimationClip[] }[];
  bahan.atlas = new THREE.MeshStandardMaterial({ map: tekstur.atlas, roughness: 0.42, side: THREE.DoubleSide });
  bahan.kayu = new THREE.MeshStandardMaterial({ map: tekstur.kayu, roughness: 0.65 });
  bahan.kaca = new THREE.MeshStandardMaterial({ color: 0xcfefff, transparent: true, opacity: 0.13, roughness: 0.05, depthWrite: false });
  bahan.lampu = new THREE.MeshBasicMaterial({ color: 0xfff0c0 });
  bahan.kulit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  for (const g of [barang, tokoh]) {
    g.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const n = (o.material as THREE.Material).name;
      o.material = bahan[n] ?? bahan.atlas;
    });
    for (const o of g.scene.children) model.set(o.name, o);
    g.scene.updateMatrixWorld(true);
  }
  const rangka = tokoh.scene.getObjectByName('rangka')!;
  model.set('rangka', rangka);
  // Mulut, mata, dan alis digerakkan langsung oleh game, jadi jejak animasinya dibuang.
  for (const k of tokoh.animations) {
    k.tracks = k.tracks.filter((t) => !/^(mulut|mata|alis_[LR])\./.test(t.name));
    animasi.push(k);
  }
}
/** Model asli; jangan diubah. */
export function ambilModel(nama: string): THREE.Object3D {
  const m = model.get(nama);
  if (!m) throw new Error(`Model ${nama} tidak ada`);
  return m;
}
/** Salinan dengan bahan sendiri supaya bisa disorot terpisah. Geometrinya dipakai bersama. */
export function salinModel(nama: string): THREE.Object3D {
  const m = ambilModel(nama).clone();
  m.traverse((o) => { if (o instanceof THREE.Mesh) o.material = (o.material as THREE.Material).clone(); });
  return m;
}
