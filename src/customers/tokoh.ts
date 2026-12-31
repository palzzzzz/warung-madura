import * as THREE from 'three';
import type { TipePembeli } from '../config';
import { NASKAH } from '../audio/naskah';
import type { Suara } from '../audio/suara';
import { Balon } from '../ui/balon';
import { Karakter, type Gerak } from './karakter';

/** Orang yang bisa berjalan dan bicara: pembeli maupun warga. */
export class Tokoh {
  karakter: Karakter;
  tujuan: THREE.Vector3[] = [];
  pulang = false;
  selesai = false;
  protected kecepatan = 1.7;
  protected marah = 0;
  /** Gerakan sementara di atas gerakan biasa, misalnya menunjuk saat memesan. */
  private gaya: Gerak | null = null;
  private sisaGaya = 0;
  private santai = 2 + Math.random() * 5;
  private balon = new Balon();
  private audio: THREE.PositionalAudio;
  private analis: THREE.AudioAnalyser;
  private antreanUcap: string[] = [];
  private sisaUcap = 0;
  private sisaBalon = 0;

  constructor(tipe: TipePembeli | 'warga', private suara: Suara, private pitch: number) {
    this.karakter = new Karakter(tipe);
    this.audio = new THREE.PositionalAudio(suara.pendengar);
    this.audio.setRefDistance(2);
    this.audio.setRolloffFactor(1.1);
    this.audio.setVolume(1.6);
    this.audio.position.y = 1.4;
    this.analis = new THREE.AudioAnalyser(this.audio, 64);
    this.balon.sprite.position.y = 2.02;
    this.karakter.grup.add(this.audio, this.balon.sprite);
  }
  get posisi() { return this.karakter.grup.position; }
  get berjalan() { return this.tujuan.length > 0; }
  get sedangBicara() { return this.sisaUcap > 0 || this.antreanUcap.length > 0; }

  /** Mengucapkan satu atau beberapa kalimat naskah, berurutan. */
  ucap(ids: string[]) { this.antreanUcap = [...ids]; this.sisaUcap = 0; }

  /** Mendorong gerobak: tangan ke depan selama berjalan. */
  protected mendorong = false;
  peraga(g: Gerak, detik: number) { this.gaya = g; this.sisaGaya = detik; }
  /** Peluang menggaruk kepala saat menunggu. */
  protected seringGaruk = 0.3;
  private pilihGerak(dt: number) {
    this.sisaGaya -= dt;
    this.santai -= dt;
    if (this.berjalan) return this.karakter.gerak(this.mendorong ? 'dorong' : this.kecepatan > 3 ? 'lari' : 'jalan', this.kecepatan);
    if (this.sisaGaya > 0) return this.karakter.gerak(this.gaya!);
    if (this.santai < 0) { this.santai = 4 + Math.random() * 4; if (Math.random() < this.seringGaruk) return this.peraga('garuk', 3); }
    this.karakter.gerak(this.marah > 0.72 ? 'marah' : 'berdiri');
  }

  perbarui(dt: number) {
    const g = this.karakter.grup;
    let arah = Math.PI; // menghadap kasir
    if (this.tujuan.length) {
      const t = this.tujuan[0], dx = t.x - g.position.x, dz = t.z - g.position.z, d = Math.hypot(dx, dz), l = this.kecepatan * dt;
      if (d <= l) { g.position.set(t.x, 0, t.z); this.tujuan.shift(); if (!this.tujuan.length && this.pulang) this.selesai = true; }
      else { g.position.x += (dx / d) * l; g.position.z += (dz / d) * l; arah = Math.atan2(dx, dz); }
    }
    const beda = Math.atan2(Math.sin(arah - g.rotation.y), Math.cos(arah - g.rotation.y));
    g.rotation.y += beda * Math.min(1, dt * 8);

    this.sisaUcap -= dt;
    this.sisaBalon -= dt;
    const id = this.sisaUcap <= 0 ? this.antreanUcap.shift() : undefined, baris = id && NASKAH.get(id);
    if (id && baris) {
      const buf = this.suara.kalimat(id);
      if (this.audio.isPlaying) this.audio.stop();
      this.audio.setBuffer(buf);
      this.audio.setPlaybackRate(this.pitch);
      this.audio.play();
      this.sisaUcap = buf.duration / this.pitch + 0.3;
      this.sisaBalon = Math.max(this.sisaUcap, 1.2 + baris.teks.length * 0.05);
      this.balon.tulis(baris.teks);
      if (/_pesan3?_/.test(id)) this.peraga('menunjuk', this.sisaUcap);
      else if (/_(tunggu|kurang|sabarlagi|batal)_/.test(id)) this.peraga('marah', this.sisaUcap);
    }
    this.balon.sprite.visible = this.sisaBalon > 0;
    const vol = this.audio.isPlaying ? Math.min(1, this.analis.getAverageFrequency() / 90) : 0;
    this.pilihGerak(dt);
    this.karakter.perbarui(dt, vol, this.marah);
  }
  buang() {
    if (this.audio.isPlaying) this.audio.stop();
    this.balon.buang();
    this.karakter.buang();
  }
}
