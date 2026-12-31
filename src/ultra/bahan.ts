import * as THREE from 'three';

/** Bahan realistis (PBR) untuk mode Ultra. Tekstur foto dari ambientCG (CC0), lihat KREDIT.md. */
type Foto = 'aspal' | 'beton' | 'kayu' | 'plester' | 'ubin' | 'kain';
const foto = {} as Record<Foto, { w: THREE.Texture; n: THREE.Texture; r: THREE.Texture }>;
export async function muatFoto() {
  const L = new THREE.TextureLoader(), dasar = `${import.meta.env.BASE_URL}aset/ultra/`;
  await Promise.all((['aspal', 'beton', 'kayu', 'plester', 'ubin', 'kain'] as Foto[]).map(async (f) => {
    const [w, n, r] = await Promise.all(['w', 'n', 'r'].map((k) => L.loadAsync(`${dasar}${f}_${k}.jpg`)));
    for (const t of [w, n, r]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; }
    w.colorSpace = THREE.SRGBColorSpace;
    foto[f] = { w, n, r };
  }));
}
export const DERAU = /* glsl */ `
float acakU(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float derau(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(acakU(i),acakU(i+vec2(1,0)),f.x),mix(acakU(i+vec2(0,1)),acakU(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*derau(p); p=p*2.03+17.1; a*=.5; } return s; }`;
/** Menambahkan posisi dunia ke shader bawaan. */
function dunia(s: THREE.WebGLProgramParametersWithUniforms) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDunia; varying vec3 vArah;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 pd = vec4(transformed,1.);\n#ifdef USE_INSTANCING\npd = instanceMatrix*pd;\n#endif\nvDunia=(modelMatrix*pd).xyz;\nvArah=normalize(mat3(modelMatrix)*objectNormal);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vDunia; varying vec3 vArah;${DERAU}`);
}
/** Debu, noda, dan kilap tidak merata: tidak ada permukaan yang mulus sempurna. */
export function kusam(m: THREE.MeshStandardMaterial, kuat = 1) {
  m.onBeforeCompile = (s) => {
    dunia(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 qk = abs(vArah.y)>.6 ? vDunia.xz : vec2(vDunia.x+vDunia.z, vDunia.y);
        float noda = fbm(qk*1.7), halus = fbm(qk*14.);
        diffuseColor.rgb *= 1. - ${(0.34 * kuat).toFixed(2)}*smoothstep(.42,.75,noda) - ${(0.16 * kuat).toFixed(2)}*halus;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + ${(0.3 * kuat).toFixed(2)}*(halus-.4) + ${(0.2 * kuat).toFixed(2)}*(noda-.4), .06, 1.);`);
  };
  m.customProgramCacheKey = () => `kusam${kuat}`;
  return m;
}
/** Bangunan seberang: warna titik dari Blender adalah cahaya dalam ruangan, bukan warna cat. */
function panggangan(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (s) => {
    dunia(s);
    s.fragmentShader = s.fragmentShader
      .replace('#include <color_fragment>', '')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 qk = vec2(vDunia.x+vDunia.z*.7, vDunia.y);
        float noda = fbm(qk*vec2(2.4,.9)), halus = fbm(qk*11.);
        float luar = smoothstep(2.7,3.0,vDunia.y);
        diffuseColor.rgb *= 1. - .5*luar*smoothstep(.4,.72,noda) - .2*halus;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor+.4*(halus-.45),.12,1.);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec3 sinarDalam = vColor.rgb*vColor.rgb;\ntotalEmissiveRadiance += diffuseColor.rgb*sinarDalam*.8;');
  };
  m.customProgramCacheKey = () => 'panggangan';
  return m;
}

/** Genangan dan aspal basah. Pantulannya diisi ultra.ts dari gambar cermin adegan. */
export const BASAH = { uCermin: { value: new THREE.Matrix4() }, tCermin: { value: null as THREE.Texture | null }, uWaktu: { value: 0 }, uUkuran: { value: new THREE.Vector2(1, 1) }, uCerminNyala: { value: 0 } };
export function basah(m: THREE.MeshStandardMaterial, genang: number, garis: boolean) {
  m.onBeforeCompile = (s) => {
    dunia(s);
    Object.assign(s.uniforms, BASAH);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform mat4 uCermin; uniform sampler2D tCermin; uniform float uWaktu; uniform vec2 uUkuran; uniform float uCerminNyala;`)
      .replace('void main() {', `
        vec2 riak(vec2 p){ vec2 g=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?5.5:8.7)+float(k)*31.7, i=floor(q), f=fract(q)-.5;
          float h=acakU(i), t=fract(uWaktu*(.8+.5*h)+h*7.); vec2 c=(vec2(acakU(i+3.1),acakU(i+8.7))-.5)*.45; vec2 d=f-c; float r=length(d);
          float w=sin((r-t*.42)*62.)*exp(-abs(r-t*.42)*26.)*(1.-t)*step(.35,h); g+=d/max(r,.02)*w; } return g; }
        void main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float jauhU = length(vDunia-cameraPosition);
        float g0 = fbm(vDunia.xz*vec2(.42,.75)+3.7), g1 = fbm(vDunia.xz*2.6);
        float genang = smoothstep(${(0.6 - genang).toFixed(2)}, ${(0.74 - genang).toFixed(2)}, g0*.8+g1*.2);
        ${garis ? 'vec2 ub=fract(vDunia.xz/.8); float nat=smoothstep(.0,.018,min(min(ub.x,1.-ub.x),min(ub.y,1.-ub.y))); diffuseColor.rgb*=mix(.35,1.,nat)*(.8+.35*acakU(floor(vDunia.xz/.8)));' : ''}
        diffuseColor.rgb *= mix(.62,.3,genang)*(.75+.5*g1);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(clamp(roughnessFactor*.62,.2,.7), .05, genang);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 rk = riak(vDunia.xz)*exp(-jauhU*.13);
        vec3 airN = normalize(vec3(rk.x*.35, 1., rk.y*.35));
        normal = normalize(mix(normal, normalize((viewMatrix*vec4(airN,0.)).xyz), genang*.96));`)
      .replace('#include <opaque_fragment>', `
        if (uCerminNyala>.5) {
          vec3 nD = normalize((vec4(normal,0.)*viewMatrix).xyz), arahLihat = normalize(cameraPosition-vDunia);
          vec4 cp = uCermin*vec4(vDunia,1.); vec2 uvc = cp.xy/cp.w + nD.xz*vec2(.06,.10);
          float lebar = mix(.034,.0022,genang);                    // aspal kasar memanjangkan pantulan, genangan tetap tajam
          float lod = mix(4.2,.0,genang); vec3 pt = vec3(0.); float jm=0.;
          float putar = acakU(gl_FragCoord.xy*.37)-.5;
          for(int i=-5;i<=5;i++){ float f=float(i)+putar, b=exp(-f*f*.09); pt+=b*textureLod(tCermin, uvc+vec2(f*.12*lebar, f*lebar), lod).rgb; jm+=b; }
          pt = min(pt/jm, vec3(6.));
          float pandang = clamp(dot(nD,arahLihat),0.,1.), fr = .035+.965*pow(1.-clamp(mix(arahLihat.y,pandang,.55),0.,1.),4.);
          outgoingLight = outgoingLight*(1.-fr*genang) + pt*fr*mix(1.35,1.15,genang);
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `basah${genang}${garis}`;
  return m;
}

const S = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
/** Permukaan bangunan sendiri: tembok, lantai, kayu, beton, dan aspal. `skala` = pengulangan foto per satuan UV. */
export function permukaan(t: 'kayu' | 'tembok' | 'lantai' | 'beton' | 'aspal', warna: number) {
  const [f, skala, n, terang] = ({ kayu: ['kayu', 0.8, 1.1, 2.3], tembok: ['plester', 0.5, 1.4, 1.1], lantai: ['ubin', 0.62, 0.7, 1.05], beton: ['beton', 0.5, 1, 0.85], aspal: ['aspal', 0.62, 1.5, 1.2] } as const)[t];
  const salin = (x: THREE.Texture) => { const c = x.clone(); c.repeat.setScalar(skala); return c; };
  const m = S({ map: salin(foto[f].w), normalMap: salin(foto[f].n), roughnessMap: salin(foto[f].r), normalScale: new THREE.Vector2(n, n), color: new THREE.Color(warna).multiplyScalar(terang) });
  return t === 'tembok' || t === 'kayu' ? kusam(m, 0.9) : m;
}
/** Mengganti bahan bersama sebelum dipasang ke model, jadi semua salinan ikut realistis. */
export function ubahBahan(b: Record<string, THREE.Material>, atlas: THREE.Texture, tex: Record<string, THREE.Texture>) {
  const D = THREE.DoubleSide, kasar = (r: number, o: THREE.MeshStandardMaterialParameters) => S({ roughness: r, ...o });
  b.atlas = kusam(kasar(0.42, { map: atlas, side: D }), 0.45);
  b.kayu = permukaan('kayu', 0xffffff);
  b.kaca = new THREE.MeshPhysicalMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.12, roughness: 0.03, clearcoat: 1, depthWrite: false, envMapIntensity: 2.4 });
  b.kulit = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, sheen: 0.2, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xff9a70) });
  const kain = (m: THREE.Texture) => { const n = foto.kain.n.clone(); n.repeat.setScalar(9); return new THREE.MeshPhysicalMaterial({ map: m, normalMap: n, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.88, sheen: 0.4, sheenRoughness: 0.6 }); };
  b.kain_ibu = kain(tex.kain_ibu); b.kain_warga = kain(tex.kain_warga);
  b.dus = kusam(kasar(0.85, { map: tex.dus, side: D }), 0.5);
  b.sachet = kasar(0.3, { map: tex.sachet, side: D, emissive: 0x101010, emissiveMap: tex.sachet, envMapIntensity: 1.4 });
  b.sachet.userData.nyalaDasar = 0x101010;
  b.cat = new THREE.MeshPhysicalMaterial({ roughness: 0.38, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5 });
  b.bakar = panggangan(kasar(0.6, { map: atlas, vertexColors: true, side: D }));
  b.nyala = new THREE.MeshBasicMaterial({ map: atlas, color: new THREE.Color(1, 0.96, 0.9).multiplyScalar(1.5) });
  // Jendela rumah: tirai berlipat dan cahaya tidak rata, bukan kuning polos.
  b.nyala.onBeforeCompile = (s) => {
    dunia(s);
    s.vertexShader = s.vertexShader.replace('normalize(mat3(modelMatrix)*objectNormal)', 'vec3(0.)');
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      if (vDunia.y>3.7 || abs(vDunia.x)>10.6 || vDunia.z<3.) { float rumah=acakU(floor(vec2(vDunia.x/2.1,vDunia.y/2.6)+.5)), lipat=.5+.5*sin(vDunia.x*46.+3.*derau(vDunia.xy*3.));
        float bola=exp(-pow(fract(vDunia.x*.9+rumah)-.5,2.)*5.)*(.5+.5*smoothstep(-.2,.9,fract(vDunia.y*.95)));
        diffuseColor.rgb=mix(vec3(1.,.56,.20),vec3(.85,.80,.62),step(.72,rumah))*(.22+.5*bola)*(.62+.38*lipat)*(.7+.6*rumah)*1.3; }`);
  };
  b.lampu = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.5).multiplyScalar(6) });
  b.lampu_merah = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.05, 0.02).multiplyScalar(5) });
}
