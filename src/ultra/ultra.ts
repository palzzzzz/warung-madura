import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { Game } from '../game';
import { LAMPU } from '../world/jalan';
import { BASAH, DERAU } from './bahan';
import { AdeganBersudut } from './sudut';
import { TAJAM } from './mode';

const JALAN_Y = -0.06;
/** Efek kamera sesudah gambar jadi: blur gerak saat menoleh, tepi lensa, vinyet, dan butir film. */
const LENSA = {
  uniforms: { tDiffuse: { value: null }, uGeser: { value: new THREE.Vector2() }, uWaktu: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; uniform vec2 uGeser; uniform float uWaktu; varying vec2 vUv;
    float a1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 d=vUv-.5; float r=dot(d,d); vec3 c=vec3(0.); float j=a1(gl_FragCoord.xy+uWaktu)-.5;
      if(dot(uGeser,uGeser)<1e-7){ vec2 k=d*r*.006; c=8.*vec3(texture2D(tDiffuse,vUv+k).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-k).b); }
      else for(int i=0;i<8;i++){ float t=(float(i)+j)/7.-.5; vec2 u=vUv+uGeser*t; vec2 k=d*r*.006; c+=vec3(textureLod(tDiffuse,u+k,0.).r,textureLod(tDiffuse,u,0.).g,textureLod(tDiffuse,u-k,0.).b); }
      c/=8.; float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(c, c*vec3(.93,1.,1.09), (1.-smoothstep(0.,.35,l))*.8); c=mix(c,c*vec3(1.05,1.,.94),smoothstep(.4,.9,l));
      c*=1.-.75*smoothstep(.12,.62,r); c+=(a1(gl_FragCoord.xy*.7+fract(uWaktu)*91.)-.5)*.022; gl_FragColor=vec4(c,1.); }`,
};

export function pasangUltra(R: THREE.WebGLRenderer, game: Game) {
  const A = game.adegan, K = game.pemain.kamera, J = game.jalan;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 0.95;

  K.far = 140;
  K.updateProjectionMatrix();

  // ---------- Langit dan kabut ----------
  A.fog = new THREE.FogExp2(0x10141f, 0.02);
  const langit = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uWaktu: BASAH.uWaktu },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `varying vec3 vP; uniform float uWaktu; ${DERAU}
      void main(){ vec3 d=normalize(vP); float h=max(d.y,0.); vec2 q=d.xz/(h+.22); float a=fbm(q*1.1+uWaktu*.006), b=fbm(q*2.7-uWaktu*.01+a);
        vec3 c=mix(vec3(.060,.056,.066),vec3(.010,.016,.036),smoothstep(0.,.55,h)); float aw=smoothstep(.36,.78,a*.65+b*.35);
        c=mix(c, mix(vec3(.115,.085,.066),vec3(.030,.036,.058),smoothstep(.02,.5,h)), aw*.85); gl_FragColor=vec4(c,1.); }`,
  }));
  A.background = null;
  A.add(langit);

  // ---------- Lampu ----------
  A.traverse((o) => { if (o instanceof THREE.HemisphereLight) { o.intensity = 0.16; o.color.set(0x7f95d0); o.groundColor.set(0x3a2a20); } });
  const titik = game.dunia.grup.children.filter((c): c is THREE.PointLight => c instanceof THREE.PointLight);
  titik.forEach((l, i) => { l.decay = 2; l.distance = i === 1 ? 13 : 9; l.intensity = [13, 11, 6][i]; l.color.set([0xffbe7d, 0xffb671, 0xffc48c][i]); if (i < 2) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.002; l.shadow.normalBias = 0.02; l.shadow.radius = 5; l.shadow.camera.near = 0.12; } });
  const sorot = (kuat: number, warna: number, sudut: number, jarak: number, bayang: boolean) => {
    const l = new THREE.SpotLight(warna, kuat, jarak, sudut, 0.85, 2);
    if (bayang) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; l.shadow.radius = 4; l.shadow.camera.near = 0.4; }
    A.add(l, l.target);
    return l;
  };
  const tiang = LAMPU.map((l) => new THREE.Vector3(l.x, 4.42, l.z + (l.putar ? -1.03 : 1.03)));
  for (const p of [...tiang].sort((a, b) => Math.abs(a.x) - Math.abs(b.x)).slice(0, 7)) {
    const l = sorot(26, 0xffb060, 1.12, 17, Math.abs(p.x) < 8);
    l.position.copy(p);
    l.target.position.set(p.x, 0, p.z);
  }
  // Limpahan cahaya ruko ke trotoar dan jalan.
  for (const [x, w, k] of [[-8.4, 0xffd9a8, 3.5], [-4.2, 0xffb95e, 4.5], [0, 0xe6f0ff, 4.5], [4.2, 0xfff0d6, 3.5], [8.4, 0xffb060, 2.5]]) {
    const l = new THREE.PointLight(w, k, 9, 2);
    l.position.set(x, 2.1, 14.1);
    A.add(l);
  }
  // Dua kendaraan terdekat mendapat sorot sungguhan.
  const depan = [0, 1].map(() => sorot(0, 0xffe9c4, 0.42, 22, false));

  // Bayangan, halo, dan sorot palsu mode Ringan disembunyikan.
  J.grup.traverse((o) => {
    if (o instanceof THREE.Points) o.visible = false;
    if (o instanceof THREE.Mesh && (o.material as THREE.Material).transparent && (o.material as THREE.Material).name !== 'kaca') { const m = o.material as THREE.MeshBasicMaterial; if (m.blending === THREE.AdditiveBlending) m.opacity = 0.22; else o.visible = false; }
  });
  // Kap lampu menempel di sumber cahayanya; bayangannya akan memenuhi atap.
  const dekatLampu = (o: THREE.Mesh) => {
    o.geometry.computeBoundingSphere();
    const b = o.geometry.boundingSphere!.clone().applyMatrix4(o.matrixWorld);
    return b.radius < 0.5 && titik.some((l) => l.position.distanceTo(b.center) < 0.6) || /bola_lampu/.test(`${o.name} ${o.parent?.name}`);
  };
  const berbayang = (o: THREE.Object3D) => { if (o instanceof THREE.Mesh && !o.userData.ultra) { o.userData.ultra = true; const m = o.material as THREE.Material; o.receiveShadow = true; o.castShadow = !dekatLampu(o) && !m.transparent && !(m instanceof THREE.MeshBasicMaterial) && !(m instanceof THREE.ShaderMaterial); } };

  // ---------- Kerucut cahaya di udara lembap ----------
  const kabut = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uWaktu: BASAH.uWaktu },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vT; varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vT=uv.y; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */ `varying vec3 vN; varying vec3 vV; varying float vT; varying vec3 vP; uniform float uWaktu; ${DERAU}
      void main(){ float t=pow(abs(dot(normalize(vN),normalize(vV))),2.2); float a=t*pow(clamp(vT,0.,1.),2.4)*.055*(.55+.9*fbm(vP.xy*.9+vec2(uWaktu*.12,-uWaktu*.25))); gl_FragColor=vec4(vec3(1.,.68,.36)*a,1.); }`,
  });
  const kerucut = new THREE.ConeGeometry(2.7, 4.4, 40, 1, true).translate(0, -2.2, 0);
  for (const p of tiang) { const m = new THREE.Mesh(kerucut, kabut); m.position.copy(p); A.add(m); }

  // ---------- Hujan ----------
  // Hanya di atas jalan dan trotoar (z 6,1 sampai 13,6), karena di luar itu teduh. Kerapatannya sama dengan dulu.
  const N = 2600, g = new THREE.InstancedBufferGeometry(), acak = new Float32Array(N * 4).map(() => Math.random());
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('acak', new THREE.InstancedBufferAttribute(acak, 4));
  g.instanceCount = N;
  const hujan = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uWaktu: BASAH.uWaktu, uLampu: { value: tiang }, uSorot: { value: depan.map(() => new THREE.Vector4()) } },
    vertexShader: /* glsl */ `attribute vec4 acak; uniform float uWaktu; uniform vec3 uLampu[${tiang.length}]; uniform vec4 uSorot[2]; varying float vA; varying vec2 vQ; varying vec3 vW;
      void main(){ vec3 kotak=vec3(26.,8.,7.5); float laju=8.+3.*acak.w; vec3 p=vec3(acak.x,fract(acak.y-uWaktu*laju/8.),acak.z)*kotak;
        p.x=mod(p.x-cameraPosition.x,kotak.x)-kotak.x*.5+cameraPosition.x; p.z+=6.1; p.x+=p.y*.06;
        float teduh=step(abs(p.x),4.35)*step(p.z,6.5)*step(p.y,3.2);
        vec3 k=normalize(cross(vec3(.06,1.,0.),cameraPosition-p)); float d=length(cameraPosition-p);
        vec3 w=p+k*position.x*min(.0011+.0007*d,.006)+vec3(.06,1.,0.)*position.y*(.16+.05*d)*(.6+.5*acak.w);
        float t=.05; vec3 warna=vec3(.35,.45,.7)*.05; for(int i=0;i<${tiang.length};i++){ vec3 q=p-uLampu[i]; float h=length(q.xz), c=(1.-smoothstep(.2,1.35,h/max(.3,-q.y))); warna+=vec3(1.,.72,.42)*c*2.6/(1.+dot(q,q)*.35); }
        for(int i=0;i<2;i++){ vec3 q=p-uSorot[i].xyz; float f=q.x*sign(uSorot[i].w); warna+=vec3(1.,.92,.76)*abs(uSorot[i].w)*smoothstep(.0,.5,f)*(1.-smoothstep(.1,.42,length(q.yz)/max(f,.2)))*1.6/(1.+f*f*.1); }
        vW=warna; vA=(teduh>.5?0.:1.)*smoothstep(1.2,4.,d); vQ=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: 'varying float vA; varying vec2 vQ; varying vec3 vW; void main(){ float a=vA*max(0.,1.-vQ.x*vQ.x)*smoothstep(0.,.25,vQ.y)*(1.-smoothstep(.5,1.,vQ.y)); gl_FragColor=vec4(vW*a*.85,1.); }',
  }));
  hujan.frustumCulled = false;
  A.add(hujan);
  // Tetes dari bibir terpal.
  const NT = 90, gt = g.clone() as THREE.InstancedBufferGeometry;
  gt.setAttribute('acak', new THREE.InstancedBufferAttribute(new Float32Array(NT * 4).map(() => Math.random()), 4));
  gt.instanceCount = NT;
  const tetes = new THREE.Mesh(gt, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uWaktu: BASAH.uWaktu },
    vertexShader: `attribute vec4 acak; uniform float uWaktu; varying vec2 vQ; varying float vA; void main(){ float t=fract(uWaktu*(.7+.5*acak.w)+acak.y); float y=2.42-4.9*t*t*.55; vec3 p=vec3(mix(-4.15,4.15,acak.x),y,6.32); vec3 k=normalize(cross(vec3(0,1,0),cameraPosition-p)); vec3 w=p+k*position.x*.0045+vec3(0,position.y*(.03+.16*t),0); vQ=position.xy; vA=step(-.05,y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: 'varying vec2 vQ; varying float vA; void main(){ gl_FragColor=vec4(vec3(1.,.8,.55)*vA*max(0.,1.-vQ.x*vQ.x)*smoothstep(0.,.3,vQ.y)*(1.-smoothstep(.6,1.,vQ.y))*.5,1.); }',
  }));
  tetes.frustumCulled = false;
  A.add(tetes);

  // ---------- Cermin jalan basah ----------
  const cermin = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 2 });
  BASAH.tCermin.value = cermin.texture;
  const kc = new THREE.PerspectiveCamera(), bidang = new THREE.Plane(), P = new THREE.Vector3(), T = new THREE.Vector3(), q4 = new THREE.Vector4(), v4 = new THREE.Vector4(), rot = new THREE.Matrix4();
  const tanpaCermin = [hujan, tetes];
  function pantulkan() {
    K.updateMatrixWorld();
    P.setFromMatrixPosition(K.matrixWorld);
    rot.extractRotation(K.matrixWorld);
    T.set(0, 0, -1).applyMatrix4(rot).add(P);
    const balik = (v: THREE.Vector3) => v.setY(2 * JALAN_Y - v.y);
    kc.up.set(0, 1, 0).applyMatrix4(rot); kc.up.y *= -1;
    kc.position.copy(balik(P)); kc.lookAt(balik(T));
    kc.far = K.far; kc.projectionMatrix.copy(K.projectionMatrix); kc.updateMatrixWorld();
    BASAH.uCermin.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(kc.projectionMatrix).multiply(kc.matrixWorldInverse);
    // Semua di bawah permukaan jalan dipotong.
    bidang.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, JALAN_Y + 0.02, 0)).applyMatrix4(kc.matrixWorldInverse);
    v4.set(bidang.normal.x, bidang.normal.y, bidang.normal.z, bidang.constant);
    const e = kc.projectionMatrix.elements;
    q4.set((Math.sign(v4.x) + e[8]) / e[0], (Math.sign(v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    v4.multiplyScalar(2 / v4.dot(q4));
    e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1; e[14] = v4.w;
    kc.projectionMatrixInverse.copy(kc.projectionMatrix).invert();
    const auto = R.shadowMap.autoUpdate, sasaran = R.getRenderTarget();
    R.shadowMap.autoUpdate = false; BASAH.uCerminNyala.value = 0;
    const tampak = tanpaCermin.map((m) => m.visible);
    tanpaCermin.forEach((m) => (m.visible = false));
    J.basah.forEach((m) => (m.visible = false));
    R.setRenderTarget(cermin); R.clear(); R.render(A, kc); R.setRenderTarget(sasaran);
    J.basah.forEach((m) => (m.visible = true));
    tanpaCermin.forEach((m, i) => (m.visible = tampak[i]));
    R.shadowMap.autoUpdate = auto; BASAH.uCerminNyala.value = 1;
  }

  // ---------- Lintasan gambar ----------
  const komposer = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
  const pijar = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.6, 1.25), lensa = new ShaderPass(LENSA);
  for (const p of [new AdeganBersudut(A, K), pijar, new OutputPass(), lensa]) komposer.addPass(p);

  // Pantulan lingkungan dipotret dari adegan sendiri: warna papan nama ikut terlihat di helm, cat, dan kaca.
  const lingkungan = (asal: THREE.Scene) => {
    const pm = new THREE.PMREMGenerator(R), tm = R.toneMapping, lama = A.environment;
    R.toneMapping = THREE.NoToneMapping;
    [...tanpaCermin].forEach((m) => (m.visible = false));
    const baru = pm.fromScene(asal, 0.02, 0.1, 80, { position: new THREE.Vector3(0, 1.7, 7) } as never).texture;
    A.environment = baru;
    lama?.dispose();
    A.environmentIntensity = 0.6;
    [...tanpaCermin].forEach((m) => (m.visible = true));
    R.toneMapping = tm;
    pm.dispose();
  };
  // ---------- Yang tidak kelihatan tidak dihitung ulang ----------
  const pandang = new THREE.Frustum(), mp = new THREE.Matrix4(), jangkau = new THREE.Sphere();
  const jalanBasah = new THREE.Box3(new THREE.Vector3(-38, -0.1, 2), new THREE.Vector3(38, 0, 15)), ruangHujan = new THREE.Box3(new THREE.Vector3(-60, -0.1, 6), new THREE.Vector3(60, 8, 13.7));
  const berbayangan: (THREE.PointLight | THREE.SpotLight)[] = [];
  A.traverse((o) => { if ((o instanceof THREE.PointLight || o instanceof THREE.SpotLight) && o.castShadow) { o.shadow.autoUpdate = false; o.shadow.needsUpdate = true; berbayangan.push(o); } });
  let hitung = 0;
  /** Bayangan satu lampu diperbarui per frame, bergiliran; lampu yang cahayanya di luar layar dilewati. */
  const hemat = () => {
    K.updateMatrixWorld();
    pandang.setFromProjectionMatrix(mp.multiplyMatrices(K.projectionMatrix, K.matrixWorldInverse));
    hitung++;
    const tampak = berbayangan.filter((l) => pandang.intersectsSphere(jangkau.set(l.position, l.distance * 0.8)));
    if (TAJAM) tampak.forEach((l) => (l.shadow.needsUpdate = true));
    else if (tampak.length) tampak[hitung % tampak.length].shadow.needsUpdate = true;
    hujan.visible = tetes.visible = pandang.intersectsBox(ruangHujan);
    return pandang.intersectsBox(jalanBasah) && (TAJAM || hitung % 2 === 0);
  };
  let yaw = K.rotation.y, pitch = K.rotation.x, lalu = 0;
  const arah = new THREE.Vector3(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  return {
    /** Menyusun semua shader di latar belakang sebelum main, supaya gambar pertama tidak membekukan layar. */
    async siapkan() {
      A.updateMatrixWorld();
      A.traverse(berbayang);
      // Pantulan sementara dari langit saja: shader langsung disusun dalam bentuk akhirnya.
      const sementara = new THREE.Scene();
      sementara.add(new THREE.Mesh(langit.geometry, langit.material));
      lingkungan(sementara);
      BASAH.uCerminNyala.value = 0;
      R.setRenderTarget(cermin);
      await R.compileAsync(A, K);
      R.setRenderTarget(null);
      lingkungan(A);
    },
    ukur(l: number, t: number, rasio: number) {
      komposer.setPixelRatio(rasio);
      komposer.setSize(l, t);
      cermin.setSize(Math.max(4, Math.round((l * rasio) / 2)), Math.max(4, Math.round((t * rasio) / 2)));
    },
    gambar(waktu: number) {
      A.updateMatrixWorld();
      A.traverse(berbayang);
      BASAH.uWaktu.value = waktu % 1000;
      langit.position.copy(K.getWorldPosition(P)).setY(0);
      const jalan = J.kendaraan.filter((k) => k.aktif && !k.parkir).sort((a, b) => Math.abs(a.grup.position.x) - Math.abs(b.grup.position.x));
      depan.forEach((l, i) => {
        const k = jalan[i], s = (hujan.material as THREE.ShaderMaterial).uniforms.uSorot.value[i] as THREE.Vector4;
        l.intensity = k ? 60 : 0;
        if (!k) return void s.set(0, -50, 0, 0);
        arah.set(1, 0, 0).applyQuaternion(k.grup.quaternion);
        l.position.copy(k.grup.position).addScaledVector(arah, k.moncong + 0.1).setY(0.75);
        l.target.position.copy(l.position).addScaledVector(arah, 7).setY(-0.1);
        s.set(l.position.x, l.position.y, l.position.z, Math.sign(arah.x) || 1);
      });
      e.setFromQuaternion(K.quaternion);
      const dt = Math.max(0.004, waktu - lalu), k = Math.min(1, 0.012 / dt), gy = Math.atan2(Math.sin(e.y - yaw), Math.cos(e.y - yaw)), gp = e.x - pitch;
      const f = 0.5 / Math.tan(THREE.MathUtils.degToRad(K.fov / 2));
      (lensa.uniforms.uGeser.value as THREE.Vector2).set(THREE.MathUtils.clamp((gy * f * k) / K.aspect, -0.05, 0.05), THREE.MathUtils.clamp(-gp * f * k, -0.05, 0.05));
      lensa.uniforms.uWaktu.value = waktu % 10;
      yaw = e.y; pitch = e.x; lalu = waktu;
      if (hemat()) pantulkan();
      komposer.render();
    },
  };
}
