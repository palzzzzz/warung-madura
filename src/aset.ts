import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ULTRA } from './ultra/mode';

/** Model dari Blender (alat/blender) dan teksturnya. Dimuat sekali sebelum game dibuat. */
const model = new Map<string, THREE.Object3D>();
export const animasi: THREE.AnimationClip[] = [];
const TEKSTUR = ['atlas', 'sachet', 'dus', 'kain_ibu', 'kain_warga', 'kayu', 'tembok', 'lantai', 'beton', 'aspal', 'papan'] as const;
export const tekstur = {} as Record<(typeof TEKSTUR)[number], THREE.Texture>;
const bahan: Record<string, THREE.Material> = {};

type Permukaan = 'kayu' | 'tembok' | 'lantai' | 'beton' | 'aspal';
/** Bahan dinding dan lantai; mode Ultra menggantinya dengan bahan foto. */
export let permukaan: (t: Permukaan, warna: number) => THREE.Material = (t, warna) => new THREE.MeshLambertMaterial({ map: tekstur[t], color: warna });
/** Hanya di mode Ultra: aspal dan trotoar basah. */
export let basah: ((m: THREE.MeshStandardMaterial, genang: number, garis: boolean) => THREE.Material) | null = null;

export async function muatAset() {
  const dasar = `${import.meta.env.BASE_URL}aset/`, gltf = new GLTFLoader(), tex = new THREE.TextureLoader();
  const [barang, tokoh, jalan, bangunan] = await Promise.all([
    gltf.loadAsync(`${dasar}barang.glb`), gltf.loadAsync(`${dasar}tokoh.glb`), gltf.loadAsync(`${dasar}jalan.glb`), gltf.loadAsync(`${dasar}bangunan.glb`),
    ...TEKSTUR.map(async (n) => {
      const t = await tex.loadAsync(`${dasar}${n}.jpg`);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = n === 'sachet' || n === 'dus' ? 16 : 8;
      if (n === 'atlas' || n === 'sachet' || n === 'dus') t.flipY = false; // mengikuti UV glTF
      else t.wrapS = t.wrapT = THREE.RepeatWrapping;
      tekstur[n] = t;
    }),
  ]) as unknown as { scene: THREE.Group; animations: THREE.AnimationClip[] }[];
  // Laptop biasa berat di pewarnaan piksel, jadi hanya kemasan, kaca, dan cat yang memakai bahan mengilap.
  bahan.atlas = new THREE.MeshPhongMaterial({ map: tekstur.atlas, shininess: 38, specular: 0x4a4a4a, side: THREE.DoubleSide });
  bahan.kayu = new THREE.MeshLambertMaterial({ map: tekstur.kayu });
  bahan.kaca = new THREE.MeshPhongMaterial({ color: 0xcfefff, transparent: true, opacity: 0.13, shininess: 120, depthWrite: false });
  bahan.lampu = new THREE.MeshBasicMaterial({ color: 0xfff0c0 });
  bahan.kulit = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Sachet: tanpa kilap, sedikit menyala, dan mipmap satu tingkat lebih tajam, supaya labelnya terbaca dari 2 meter.
  const sachet = new THREE.MeshLambertMaterial({ map: tekstur.sachet, side: THREE.DoubleSide, emissive: 0x404040, emissiveMap: tekstur.sachet });
  sachet.userData.nyalaDasar = 0x404040;
  sachet.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -0.7 )')); };
  bahan.sachet = sachet;
  bahan.dus = new THREE.MeshLambertMaterial({ map: tekstur.dus, side: THREE.DoubleSide });
  bahan.kain_ibu = new THREE.MeshLambertMaterial({ map: tekstur.kain_ibu });
  bahan.kain_warga = new THREE.MeshLambertMaterial({ map: tekstur.kain_warga });
  bahan.cat = new THREE.MeshPhongMaterial({ shininess: 70, specular: 0x666666 });
  bahan.lampu_merah = new THREE.MeshBasicMaterial({ color: 0xff2a18 });
  // Bangunan: cahayanya sudah dihitung di Blender. `nyala` untuk papan nama dan layar.
  bahan.bakar = new THREE.MeshBasicMaterial({ map: tekstur.atlas, vertexColors: true, side: THREE.DoubleSide });
  bahan.nyala = new THREE.MeshBasicMaterial({ map: tekstur.atlas });
  if (ULTRA) {
    const u = await import('./ultra/bahan');
    await u.muatFoto();
    u.ubahBahan(bahan, tekstur.atlas, tekstur);
    permukaan = u.permukaan;
    basah = u.basah;
  }
  for (const [n, b] of Object.entries(bahan)) b.name = n;
  for (const g of [barang, tokoh, jalan, bangunan]) {
    g.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const asal = (o.material as THREE.Material).name, n = g === bangunan && asal === 'atlas' ? 'bakar' : asal;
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
