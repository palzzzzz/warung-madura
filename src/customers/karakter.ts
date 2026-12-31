import * as THREE from 'three';
import type { TipePembeli } from '../config';

const b = (c: number) => new THREE.MeshLambertMaterial({ color: c });
const bola = (r: number, c: number, x: number, y: number, z: number, s = [1, 1, 1]) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), b(c));
  m.position.set(x, y, z); m.scale.set(s[0], s[1], s[2]);
  return m;
};

/** Karakter bulat sederhana; wajah menghadap +Z lokal. */
export class Karakter {
  grup = new THREE.Group();
  private kepala = new THREE.Group();
  private mulut = bola(0.05, 0x6b1f1f, 0, -0.09, 0.225, [1.2, 0.25, 0.5]);
  private kaki: THREE.Mesh[] = [];
  private kulit: THREE.MeshLambertMaterial;
  private fase = Math.random() * 6;

  constructor(tipe: TipePembeli | 'warga') {
    const g = this.grup, k = this.kepala;
    const baju = { buru: 0x3d6fd1, keramas: 0xf2c08c, ibu: 0xd8569a, warga: 0x5f8f4e }[tipe];
    const wajah = bola(0.25, 0xf2b98a, 0, 0, 0);
    this.kulit = wajah.material;
    k.position.y = 1.4;
    k.add(wajah, bola(0.035, 0x222222, -0.09, 0.04, 0.225), bola(0.035, 0x222222, 0.09, 0.04, 0.225), this.mulut);
    const badan = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.35, 6, 16), b(baju));
    badan.position.y = 0.83;
    g.add(badan, k, bola(0.09, 0xf2b98a, -0.31, 0.8, 0.06), bola(0.09, 0xf2b98a, 0.31, 0.8, 0.06));
    for (const x of [-0.11, 0.11]) {
      const m = bola(0.1, 0x3a2a22, x, 0.09, 0.03, [1, 0.9, 1.4]);
      const tungkai = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 8), b(tipe === 'keramas' ? 0xf2b98a : 0x3b3b55));
      tungkai.position.set(x, 0.32, 0);
      this.kaki.push(m, tungkai);
      g.add(m, tungkai);
    }
    if (tipe === 'buru' || tipe === 'warga') {
      k.add(bola(0.255, 0x2b2b2b, 0, 0.07, -0.03, [1, 0.85, 1]), bola(0.06, 0x2b2b2b, 0, -0.045, 0.235, [1.6, 0.4, 0.5]));
    } else if (tipe === 'keramas') {
      const handuk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.42, 16), b(0x55c4d8));
      handuk.position.y = 0.6;
      g.add(handuk);
      for (const [x, y, z, r] of [[0, 0.24, 0, 0.15], [-0.14, 0.19, 0.04, 0.11], [0.14, 0.18, 0.02, 0.12], [0.03, 0.18, 0.14, 0.09], [-0.05, 0.17, -0.15, 0.12], [0.02, 0.36, 0, 0.08]])
        k.add(bola(r, 0xffffff, x, y, z));
    } else {
      k.add(bola(0.26, 0x4a2c20, 0, 0.06, -0.04, [1, 0.9, 1]), bola(0.11, 0x4a2c20, 0, 0.28, -0.12));
      const tas = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.28), b(0x7bc950));
      tas.position.set(0.42, 0.62, 0.05);
      g.add(tas);
    }
  }

  perbarui(dt: number, jalan: boolean, bukaMulut: number, marah: number) {
    this.fase += dt * (jalan ? 9 : 2);
    const a = jalan ? Math.sin(this.fase) * 0.1 : 0;
    this.kaki.forEach((k, i) => (k.position.z = i < 2 ? a : -a));
    this.kepala.position.y = 1.4 + Math.sin(this.fase) * (jalan ? 0.025 : 0.008);
    this.kepala.rotation.z = marah > 0.6 ? Math.sin(this.fase * 6) * 0.05 * marah : 0;
    this.mulut.scale.y = 0.25 + bukaMulut * 1.3;
    this.kulit.color.setHex(0xf2b98a).lerp(new THREE.Color(0xe8402c), Math.max(0, marah - 0.4));
  }
  buang() {
    this.grup.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  }
}
