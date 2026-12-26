// Everything between the finished scene and the screen: bloom, tone mapping, smooth edges and sharpening.
// Integrated graphics pay for every pixel they touch twice, so the last three share a single pass, and bloom starts at a quarter of the
// size.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const shader = (fragmentShader, uniforms, more) => new THREE.ShaderMaterial({
  vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more,
});
const LEVELS = 4;

// Bright spots only: the average of 4 x 4 pixels, dark places removed
const BRIGHT = `uniform sampler2D tS;uniform vec2 uP;
void main(){
  vec3 c=vec3(0.);
  for(int i=0;i<4;i++){
    vec3 t=texture2D(tS,vUv+uP*vec2(i<2?-1.:1.,(i&1)==0?-1.:1.)).rgb;
    if(any(isnan(t))||any(isinf(t)))t=vec3(0.); // one broken pixel would become a black square
    c+=t/(1.+dot(t,vec3(.2,.7,.1))*.25); // single glaring pixels must not flicker
  }
  c*=.25;
  float l=dot(c,vec3(.2126,.7152,.0722));
  gl_FragColor=vec4(c*smoothstep(.8,1.05,l),1.);
}`;
const DOWN = `uniform sampler2D tS;uniform vec2 uP;
void main(){
  vec3 c=texture2D(tS,vUv).rgb*.25;
  for(int i=0;i<4;i++)c+=texture2D(tS,vUv+uP*1.5*vec2(i<2?-1.:1.,(i&1)==0?-1.:1.)).rgb*.1875;
  gl_FragColor=vec4(c,1.);
}`;
const UP = `uniform sampler2D tS;uniform vec2 uP;uniform float uK;
void main(){
  vec3 c=texture2D(tS,vUv).rgb*.25;
  for(int i=0;i<4;i++){
    vec2 d=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);
    c+=texture2D(tS,vUv+uP*d).rgb*.0625+texture2D(tS,vUv+uP*vec2(d.x*float(i&1),d.y*float(1-(i&1)))*1.).rgb*.125;
  }
  gl_FragColor=vec4(c*uK,1.);
}`;
// uP: one pixel of the scene. Edges are found and mixed in a compressed range, so that glowing pixels do not eat their neighbours.
// Three.js adds the tone mapping functions by itself when a pass draws to the screen.
// uW: up to three pressure waves in the air: middle, radius, strength
const LAST = `uniform sampler2D tS,tB;uniform vec2 uP;uniform float uBloom,uSharp,uA;uniform vec4 uW[3];uniform int uN;
vec3 tap(vec2 p){vec3 c=texture2D(tS,p).rgb;return c/(1.+max(c.r,max(c.g,c.b)));}
float lum(vec3 c){return sqrt(dot(c,vec3(.299,.587,.114)));}
void main(){
  vec2 U=vUv;
  for(int i=0;i<uN;i++){
    vec2 w=(vUv-uW[i].xy)*vec2(uA,1.);float l=length(w),x=(l-uW[i].z)/(.012+uW[i].z*.16);
    if(abs(x)<2.5)U-=w/max(l,.001)*vec2(1./uA,1.)*exp(-x*x*1.4)*uW[i].w*.022;
  }
  vec3 m=tap(U),a=tap(U+uP*vec2(-.5,-.5)),b=tap(U+uP*vec2(.5,-.5)),c=tap(U+uP*vec2(-.5,.5)),d=tap(U+uP*vec2(.5,.5));
  float lm=lum(m),la=lum(a),lb=lum(b),lc=lum(c),ld=lum(d),lo=min(lm,min(min(la,lb),min(lc,ld))),hi=max(lm,max(max(la,lb),max(lc,ld)));
  vec3 o=m;
  #ifdef SMOOTH
  float edge=smoothstep(.055,.13,(hi-lo)/(hi+.12));
  if(edge>0.){
    vec2 dir=vec2((lc+ld)-(la+lb),(la+lc)-(lb+ld));
    float k=1./(min(abs(dir.x),abs(dir.y))+max((la+lb+lc+ld)*.03,.0078));
    dir=clamp(dir*k,-6.,6.)*uP;
    vec3 A=.5*(tap(U+dir*(1./3.-.5))+tap(U+dir*(2./3.-.5))),B=A*.5+.25*(tap(U-dir*.5)+tap(U+dir*.5));
    float lB=lum(B);
    o=mix(m,lB<lo||lB>hi?A:B,edge);
  }
  float s=uSharp*(1.-edge*.75);
  #else
  float s=uSharp;
  #endif
  // the difference to the surroundings is what the eye reads as detail
  o=clamp(o+(m-(a+b+c+d)*.25)*s,vec3(0.),vec3(.995));
  o/=1.-max(o.r,max(o.g,o.b));
  o+=texture2D(tB,vUv).rgb*uBloom;
  gl_FragColor=sRGBTransferOETF(vec4(ACESFilmicToneMapping(o),1.));
  gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; // no stripes in dark gradients
}`;

export class Post {
  // edges: 0 = as they are, 1 = smoothed afterwards, 2 and 3 = real multisampling
  constructor(r, edges, bloom) {
    this.r = r;
    const samples = [0, 0, 2, 4][edges];
    const opt = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...opt, depthBuffer: true, samples });
    this.mip = Array.from({ length: bloom ? LEVELS : 1 }, () => new THREE.WebGLRenderTarget(4, 4, opt));
    this.bloom = bloom;
    const u = () => ({ tS: { value: null }, uP: { value: new THREE.Vector2() }, uK: { value: 1 } });
    this.bright = shader(BRIGHT, u());
    this.down = shader(DOWN, u());
    this.up = shader(UP, u(), { blending: THREE.AdditiveBlending, transparent: true });
    this.last = shader(
      LAST,
      {
        ...u(), tB: { value: this.mip[0].texture }, uBloom: { value: bloom ? .42 : 0 }, uSharp: { value: .55 }, uA: { value: 1 },
        uN: { value: 0 },
        uW: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
      },
      { defines: edges === 1 ? { SMOOTH: 1 } : {} }
    );
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g);
    this.quad.frustumCulled = false;
    this.cam = new THREE.Camera();
  }

  // size of the scene in pixels; the screen may have more of them
  setSize(w, h) {
    w = Math.max(4, Math.round(w));
    h = Math.max(4, Math.round(h));
    this.main.setSize(w, h);
    this.mip.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))));
  }

  // l: waves in the air as [x, y, radius, strength], measured in screen heights
  bend(l) {
    const u = this.last.uniforms;
    u.uN.value = Math.min(3, l.length);
    u.uA.value = this.main.width / this.main.height;
    l.slice(-3).forEach((w, i) => u.uW.value[i].set(...w));
  }

  pass(mat, from, to) {
    mat.uniforms.tS.value = from.texture;
    mat.uniforms.uP.value.set(1 / from.width, 1 / from.height);
    this.quad.material = mat;
    this.r.setRenderTarget(to);
    this.r.render(this.quad, this.cam);
  }

  render(scene, cam) {
    const r = this.r, clear = r.autoClear, M = this.mip;
    r.setRenderTarget(this.main);
    r.render(scene, cam);
    r.autoClear = false;
    if (this.bloom) {
      this.pass(this.bright, this.main, M[0]);
      for (let i = 1; i < M.length; i++) this.pass(this.down, M[i - 1], M[i]);
      for (let i = M.length - 1; i > 0; i--) this.pass(this.up, M[i], M[i - 1]);
    }
    this.pass(this.last, this.main, null);
    r.autoClear = clear;
  }

  dispose() { for (const t of [this.main, ...this.mip, this.bright, this.down, this.up, this.last, this.quad.geometry]) t.dispose(); }
}
