import * as THREE from 'three';

/** Balon bicara sebagai sprite, sehingga tertutup dinding secara alami. */
export class Balon {
  private kanvas = document.createElement('canvas');
  private tekstur: THREE.CanvasTexture;
  sprite: THREE.Sprite;
  constructor() {
    this.kanvas.width = 512; this.kanvas.height = 224;
    this.tekstur = new THREE.CanvasTexture(this.kanvas);
    this.tekstur.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tekstur, transparent: true, depthWrite: false }));
    this.sprite.scale.set(1.15, 0.503, 1);
    this.sprite.visible = false;
  }
  tulis(teks: string) {
    const c = this.kanvas.getContext('2d')!;
    c.clearRect(0, 0, 512, 224);
    c.font = '600 34px "Segoe UI", system-ui, sans-serif';
    const baris: string[] = [];
    let b = '';
    for (const k of teks.split(' ')) {
      const coba = b ? `${b} ${k}` : k;
      if (c.measureText(coba).width > 440 && b) { baris.push(b); b = k; } else b = coba;
    }
    baris.push(b);
    const lebar = Math.max(...baris.map((x) => c.measureText(x).width)) + 56, tinggi = baris.length * 42 + 30;
    const x = (512 - lebar) / 2, y = 200 - tinggi;
    c.fillStyle = '#fffaf0'; c.strokeStyle = '#3b2a20'; c.lineWidth = 5;
    c.beginPath(); c.roundRect(x, y, lebar, tinggi, 24); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(240, 198); c.lineTo(256, 221); c.lineTo(272, 198); c.fill(); c.stroke();
    c.fillStyle = '#2b1d14'; c.textAlign = 'center'; c.textBaseline = 'middle';
    baris.forEach((t, i) => c.fillText(t, 256, y + 37 + i * 42));
    this.tekstur.needsUpdate = true;
  }
  buang() { this.tekstur.dispose(); this.sprite.material.dispose(); }
}
