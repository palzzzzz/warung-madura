import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { TipePembeli } from '../config';
import { ambilModel, animasi, salinModel } from '../aset';

export type Gerak = 'berdiri' | 'jalan' | 'lari' | 'menunjuk' | 'marah' | 'garuk' | 'bayar';
const NORMAL = new THREE.Color(1, 1, 1), PANAS = new THREE.Color(1, 0.74, 0.68);
/** Kecepatan jalan (m/detik) yang cocok dengan langkah animasinya. */
const LANGKAH: Partial<Record<Gerak, number>> = { jalan: 1.3, lari: 3.6 };

/** Karakter bertulang dari Blender; wajah menghadap +Z lokal. */
export class Karakter {
  grup = new THREE.Group();
  private pencampur: THREE.AnimationMixer;
  private aksi = new Map<string, THREE.AnimationAction>();
  private kini: Gerak = 'berdiri';
  private bahan: THREE.MeshStandardMaterial;
  private tulang: Record<'mulut' | 'mata' | 'alis_L' | 'alis_R', THREE.Object3D>;
  private alisAwal: [THREE.Quaternion, THREE.Quaternion];
  private uang: THREE.Object3D;
  private kedip = Math.random() * 4;

  constructor(tipe: TipePembeli | 'warga') {
    const r = clone(ambilModel('rangka'));
    let kulit: THREE.SkinnedMesh | null = null;
    for (const o of [...r.children]) {
      if (!(o instanceof THREE.SkinnedMesh)) continue;
      if (o.name === tipe) kulit = o; else r.remove(o);
    }
    this.bahan = (kulit!.material as THREE.MeshStandardMaterial).clone();
    kulit!.material = this.bahan;
    kulit!.frustumCulled = false; // kotak batas pose dasar tidak mengikuti animasi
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
    this.grup.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
  }
}
