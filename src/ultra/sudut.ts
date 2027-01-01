import * as THREE from 'three';
import { TAJAM } from './mode';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
/** Menggambar adegan lalu menggelapkan celah dan sudut sempit (ambient occlusion) dari kedalamannya. */
export class AdeganBersudut extends Pass {
  private rt: THREE.WebGLRenderTarget;
  private rtAo = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  private ao: FullScreenQuad;
  private gabung: FullScreenQuad;
  constructor(private adegan: THREE.Scene, private kamera: THREE.PerspectiveCamera) {
    super();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    const umum = /* glsl */ `varying vec2 vUv; uniform sampler2D tD; uniform mat4 uBalik; uniform vec2 uPx;
      float dalam(vec2 u){ return texture2D(tD,u).r; }
      vec3 posisi(vec2 u){ vec4 p=uBalik*vec4(vec3(u,dalam(u))*2.-1.,1.); return p.xyz/p.w; }`;
    this.ao = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tD: { value: this.rt.depthTexture }, uBalik: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uF: { value: 1 } },
      vertexShader: VS,
      fragmentShader: `${umum} uniform float uF;
        void main(){ if(dalam(vUv)>=1.){ gl_FragColor=vec4(1.); return; } vec3 p=posisi(vUv);
          vec3 a=posisi(vUv+vec2(uPx.x,0.))-p, b=p-posisi(vUv-vec2(uPx.x,0.)), c=posisi(vUv+vec2(0.,uPx.y))-p, d=p-posisi(vUv-vec2(0.,uPx.y));
          vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(d.z)?c:d));
          float putar=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, s=0.;
          for(int k=0;k<2;k++){ float R=k==0?.13:.55; vec2 rr=vec2(uF*uPx.x/uPx.y,uF)*R/max(.25,-p.z);
            for(int i=0;i<9;i++){ float t=(float(i)+.5)/9., w=putar+float(i)*2.39996+float(k)*1.3; vec3 v=posisi(vUv+vec2(cos(w),sin(w))*sqrt(t)*rr)-p; float l=length(v);
              s+=max(0.,dot(n,v)/(l+1e-4)-.09)*(1.-smoothstep(R*.5,R*1.6,l)); } }
          gl_FragColor=vec4(vec3(clamp(1.-s/18.*1.9,0.,1.)),1.); }`,
    }));
    this.gabung = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tW: { value: this.rt.texture }, tA: { value: this.rtAo.texture }, tD: { value: this.rt.depthTexture }, uBalik: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() } },
      vertexShader: VS,
      fragmentShader: `${umum} uniform sampler2D tW,tA;
        void main(){ float z=posisi(vUv).z, s=0., j=0.; for(int x=-${TAJAM ? 2 : 1};x<=${TAJAM ? 2 : 1};x++) for(int y=-${TAJAM ? 2 : 1};y<=${TAJAM ? 2 : 1};y++){ vec2 u=vUv+vec2(x,y)*uPx*${TAJAM ? '1.2' : '2.4'}; float w=exp(-abs(posisi(u).z-z)*9./max(1.,-z*.35)); s+=texture2D(tA,u).r*w; j+=w; }
          vec3 c=texture2D(tW,vUv).rgb; float terang=dot(c,vec3(.3,.6,.1)), a=mix(s/j,1.,smoothstep(.7,2.,terang)); gl_FragColor=vec4(c*mix(vec3(a),vec3(1.),vec3(.12,.05,0.)*(1.-a)),1.); }`,
    }));
  }
  override setSize(l: number, t: number) { this.rt.setSize(l, t); this.rtAo.setSize(Math.ceil(l / (TAJAM ? 1 : 2)), Math.ceil(t / (TAJAM ? 1 : 2))); for (const q of [this.ao, this.gabung]) (q.material as THREE.ShaderMaterial).uniforms.uPx.value.set(1 / l, 1 / t); }
  override render(R: THREE.WebGLRenderer, tulis: THREE.WebGLRenderTarget) {
    R.setRenderTarget(this.rt); R.clear(); R.render(this.adegan, this.kamera);
    const a = (this.ao.material as THREE.ShaderMaterial).uniforms;
    a.uBalik.value.copy(this.kamera.projectionMatrixInverse); a.uF.value = this.kamera.projectionMatrix.elements[5] / 2;
    (this.gabung.material as THREE.ShaderMaterial).uniforms.uBalik.value.copy(this.kamera.projectionMatrixInverse);
    R.setRenderTarget(this.rtAo); this.ao.render(R);
    R.setRenderTarget(this.renderToScreen ? null : tulis); this.gabung.render(R);
  }
}
