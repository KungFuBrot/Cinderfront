// Everything that shines and lies flat: beams and lightning, pressure waves, burns on the ground, domes of energy. One draw call each.
import * as THREE from 'three';

// soft noise between 0 and 1
const NOISE = 'uniform sampler2D tNz;\nfloat vn(vec2 p){return texture2D(tNz,p/32.).r;}\nfloat rnd(float a,float b){return fract(sin(a*127.1+b*311.7)*43758.547);}\n';

const mesh = (g, uniforms, vertexShader, fragmentShader, max, order, more) => {
  const m = new THREE.InstancedMesh(
    g,
    new THREE.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...more,
    }),
    max
  );
  m.frustumCulled = false;
  m.renderOrder = order;
  m.count = 0;
  return m;
};
const extra = (m, name, size) => {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * size), size);
  a.setUsage(THREE.DynamicDrawUsage);
  m.geometry.setAttribute(name, a);
  return a;
};

// How a beam looks. RAY: laser with a white core; TRACE: a shot that is brighter at the front; BOLT: lightning; FLOW: light that streams
// from start to end; ROPE: just a line
// CONE: the light of a lamp in dusty air, narrow at the start
export const RAY = 0, TRACE = 1, BOLT = 2, FLOW = 3, ROPE = 4, CONE = 5;
export class Beams {
  constructor(scene, uni, max) {
    this.max = max;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    // a, b: ends; o: half width, kind, seed, remaining life
    this.m = mesh(
      g, uni,
      `attribute vec3 a,b,h;attribute vec4 o;varying float Q,U;varying vec2 u;varying vec3 C;varying vec4 O;varying float L;
void main(){
  vec3 d=b-a,e=cameraPosition-(a+b)*.5;L=length(d);d/=max(L,.001);vec3 s=normalize(cross(d,e));
  float x=position.x,w=o.y==2.?.08+o.x*.5+min(L,9.)*.24:o.y==5.?o.x*mix(.14,1.,x):o.x*(o.y==4.?1.:2.6);
  vec3 p=mix(a,b,x)+d*(x*2.-1.)*(o.y==2.||o.y>3.5?0.:w*.5)+s*position.y*w;
  u=vec2(x,position.y);Q=position.y*w;U=w;C=h;O=vec4(w,o.yzw);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,
      `varying float Q,U;varying vec2 u;varying vec3 C;varying vec4 O;varying float L;uniform float uT;${NOISE}
// a line that breaks off at every corner: first in great steps, then in smaller and smaller ones. x: how many corners from the start
float jag(float x,float s){float i=floor(x);return mix(rnd(i,s),rnd(i+1.,s),smoothstep(.12,.88,x-i))-.5;}
float path(float x,float s){return jag(x,s)*1.15+jag(x*2.3+7.,s+3.)*.62+jag(x*5.1+3.,s+5.)*.34+jag(x*11.7,s+9.)*.17;}
void main(){
  float y=abs(u.y),e=min(u.x,1.-u.x)*L,cap=smoothstep(0.,O.x*.9,e),i=0.;vec3 c=C;
  if(O.y<.5){ // laser: white in the middle, trembling at the edge
    float n=.8+.4*vn(vec2(u.x*L*2.-uT*30.,O.z*9.));i=exp(-y*y*9.)*.8*n+exp(-y*y*2.6)*.24;c=mix(C,vec3(dot(C,vec3(.5)))+C*.5,exp(-y*y*60.)*.8)*(1.+exp(-y*y*70.)*1.6);i*=cap;
  }else if(O.y<1.5){float x=u.x*u.x;i=exp(-y*y*(26.-18.*x))*x*smoothstep(1.,.97,u.x)*1.9;c=mix(C,vec3(1.,.93,.8),x*.5);}
  else if(O.y<2.5){ // lightning: a jagged path that jumps, and twigs that leave it and die away
    float s=floor(O.z*97.)+floor(uT*17.+O.z*9.)*13.,N=2.2+min(L,14.)*.55,x=u.x*N,k=min(1.,e/(.12*L+.05)),h=.01,p=path(x,s)*k*.8,
      S=length(vec2(1.,(path(x+h,s)-path(x-h,s))*.8*k*O.x*N/(2.*h*L))),t=.011+U*.012+O.w*.002,v=abs(u.y-p)*O.x,d=v/(S*t);
    i=exp(-d*d)*1.5+exp(-d*d*.09)*exp(-v*v*30.)*.4+exp(-v*v*16.)*.1;
    for(float b=0.;b<3.;b++){
      float a=.08+.62*rnd(b,s+21.),f=(u.x-a)/(.14+.3*rnd(b,s+22.));if(f<0.||f>1.)continue;
      float g=path(a*N,s)*k*.8+f*(rnd(b,s+23.)-.5)*2.1+path(x*1.9+b*9.,s+31.+b)*.5*f,m=abs(u.y-g)*O.x/t;
      i+=(exp(-m*m*1.6)+exp(-m*m*.1)*.16)*(1.-f*f)*.75;
    }
    i*=smoothstep(1.,.75,y)*(.55+.9*rnd(3.,s))*cap;c=C*(1.+smoothstep(1.2,0.,d)*2.4);
  }else if(O.y<3.5){float n=vn(vec2(u.x*L*1.6-uT*7.+O.z*20.,u.y*1.3+O.z*5.));i=exp(-y*y*4.)*(.25+1.5*smoothstep(.42,.72,n))*cap;}
  else if(O.y>4.5){float r=Q/U;y=abs(r); // dust drifts through it, and it gets fainter where it gets wider
    i=exp(-y*y*2.6)*smoothstep(1.,.55,y)*pow(1.-u.x*.8,1.5)*smoothstep(1.,.86,u.x)*(.5+.9*vn(vec2(u.x*L*.8-uT*.25,r*.9*u.x+uT*.12)));}
  else i=smoothstep(1.,.4,y);
  gl_FragColor=vec4(c*i*O.w,1.);
}`,
      max, 4, { side: THREE.DoubleSide }
    );
    this.at = Object.entries({ a: 3, b: 3, h: 3, o: 4 }).map(([n, s]) => extra(this.m, n, s));
    scene.add(this.m);
    this.l = [];
  }

  add(b) { if (this.l.length < this.max) this.l.push(b); }
  step(dt) {
    const [A, B, H, O] = this.at.map(a => a.array);
    let n = 0;
    // everything is drawn at least once, also at a low frame rate
    this.l = this.l.filter(b => (b.seen ? (b.t += dt) < b.d : (b.seen = true)));
    for (const b of this.l) {
      const k = 1 - b.t / b.d;
      A.set([b.x0, b.y0, b.z0], n * 3);
      B.set([b.x1, b.y1, b.z1], n * 3);
      H.set(b.c, n * 3);
      O.set([b.w * (.45 + .55 * k), b.k, b.s, b.i * k], n++ * 4);
    }
    this.m.count = n;
    for (const a of this.at) a.needsUpdate = n > 0;
  }
}

const flat = (inner, seg, rings) => new THREE.RingGeometry(inner, 1, seg, rings).rotateX(-Math.PI / 2);
const NEAR = `vec4 m=viewMatrix*instanceMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;
  vec4 q=projectionMatrix*(m+vec4(0.,0.,.45,0.));gl_Position.z=q.z/q.w*gl_Position.w;`;

// Pressure waves: a sharp front, torn dust behind it
export const waves = uni => {
  const m = mesh(
    flat(.3, 56, 1), uni, `varying vec2 u;varying vec3 C;void main(){u=position.xz;C=instanceColor;${NEAR}}`,
    `varying vec2 u;varying vec3 C;${NOISE}
void main(){
  float r=length(u);vec2 d=u/r;float n=vn(d*2.6+C.rb*3.),t=vn(d*9.+r*1.2);
  float f=.93+.05*n,i=smoothstep(f+.05,f,r)*(smoothstep(f-.1,f,r)*.75+smoothstep(.3,f,r)*.4*smoothstep(.35,.75,t));
  gl_FragColor=vec4(mix(C*C,C,i)*i*.75,1.);
}`,
    60, 3
  );
  m.setColorAt(0, new THREE.Color());
  return m;
};

// Burns, craters and puddles. aK: age in seconds, seed, kind (0 burnt, 1 acid), strength
export const burns = uni => {
  const m = mesh(
    flat(.001, 24, 1), uni, `attribute vec4 aK;varying vec2 u;varying vec4 K;void main(){u=position.xz;K=aK;${NEAR}}`,
    `varying vec2 u;varying vec4 K;uniform float uT;${NOISE}
void main(){
  float r=length(u),g=atan(u.y,u.x),n=vn(u*3.1+K.y*30.),f=vn(u*8.+K.y*20.),ray=vn(vec2(cos(g),sin(g))*4.+K.y*9.);
  float e=1.-r/(.62+.38*ray);
  if(K.z>.5){ // a puddle that eats itself into the ground
    float a=smoothstep(0.,.14,e+(n-.5)*.5)*K.w,b=smoothstep(.64,.74,vn(u*6.+vec2(uT*.35,-uT*.2)+K.y*9.));
    gl_FragColor=vec4((vec3(.018,.036,.004)+vec3(.13,.32,.02)*(smoothstep(.2,.02,e+(n-.5)*.5)*.8+b*.7+.12+n*.3))*a,a*.8);return;
  }
  float a=smoothstep(0.,.5,e+(n-.5)*.55)*.86*K.w,hot=exp(-K.x*.75);
  vec3 glow=vec3(1.,.2,.03)*smoothstep(.07,0.,abs(f-.5))*smoothstep(.1,.6,e)*hot*1.3+vec3(1.,.28,.05)*exp(-K.x*4.)*smoothstep(.2,.9,e)*.8;
  gl_FragColor=vec4(vec3(.016,.012,.01)*(.6+f)*a+glow*K.w,a);
}`,
    90, 1, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
  );
  m.userData.k = extra(m, 'aK', 4);
  return m;
};

// Light that fire and lamps throw on the ground
export const pools = uni => {
  const m = mesh(
    flat(.001, 20, 1), uni, `varying vec2 u;varying vec3 C;void main(){u=position.xz;C=instanceColor;${NEAR}}`,
    'varying vec2 u;varying vec3 C;void main(){float a=max(0.,1.-length(u));gl_FragColor=vec4(mix(C*C,C,a*a+.2)*a*a,1.);}', 130, 2
  );
  m.setColorAt(0, new THREE.Color());
  return m;
};

// Domes: light only where the edge turns away from the eye, with a pattern of cells. The colour also carries the strength
export const domes = uni => {
  const m = mesh(
    new THREE.SphereGeometry(1, 32, 12, 0, 6.2832, 0, Math.PI / 2), uni,
    `varying vec3 N,V,P,C;void main(){vec4 w=instanceMatrix*vec4(position,1.);P=position;C=instanceColor;
N=normalize(mat3(instanceMatrix)*normal);V=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
    `varying vec3 N,V,P,C;uniform float uT;${NOISE}
void main(){
  float f=pow(max(0.,1.-abs(dot(normalize(N),normalize(V)))),2.4),g=atan(P.z,P.x);vec2 q=vec2(g*5.5,P.y*7.);q.x+=.5*mod(floor(q.y),2.);
  vec2 c=abs(fract(q)-.5);float h=smoothstep(.42,.5,max(c.x,c.y*.9+.05))*.16,w=smoothstep(.5,.7,vn(vec2(g*1.5,P.y*3.-uT*.6)));
  gl_FragColor=vec4(C*(f*.42+h*(.25+w)*(.4+f)+.012+smoothstep(.06,0.,P.y)*.35),1.);
}`,
    40, 4
  );
  m.setColorAt(0, new THREE.Color());
  return m;
};
