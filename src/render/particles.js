// A cloud of particles in one draw call. There are two of them: light, which only adds, and matter (smoke, fire, dirt), which also covers.
import * as THREE from 'three';

// What a particle looks like. GLOW, STREAK, STAR, RING, SLASH are light, the others are matter
export const GLOW = 0, FIRE = 1, SMOKE = 2, STREAK = 3, STAR = 4, CHUNK = 5, RING = 6, GOO = 7, SLASH = 8, FLAME = 9;

// c: colour; s: size; k: kind, seed, angle, age from 0 to 1; w: velocity
const VERT = `attribute vec4 c,k;attribute vec3 w;attribute float s;uniform float uS;varying vec4 v,K;varying vec2 D;
void main(){
  v=c;K=k;D=vec2(cos(k.z),sin(k.z));
  vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;
  float px=uS*1.45/-m.z,d=s*px;
  if(k.x==3.){ // a streak is as long as the way it flies in a short moment
    vec2 f=(modelViewMatrix*vec4(w,0.)).xy*.05*px;float l=length(f),t=max(s*px*.5,1.1);
    d=l+t*2.;D=l>.1?f/l:vec2(1.,0.);K.z=t/d;
  }
  gl_PointSize=min(640.,d);
  // compared a little closer to the eye, so that clouds do not end in a straight line where they touch the ground
  vec4 q=projectionMatrix*(m+vec4(0.,0.,min(s*.4,1.6),0.));gl_Position.z=q.z/q.w*gl_Position.w;
}`;
const HEAD = `varying vec4 v,K;varying vec2 D;uniform sampler2D tA;
void main(){
  vec2 q=vec2(gl_PointCoord.x*2.-1.,1.-gl_PointCoord.y*2.),r=vec2(q.x*D.x+q.y*D.y,q.y*D.x-q.x*D.y);float l=length(q);`;
const LIGHT = HEAD
  + `
  if(K.x<.5){float a=max(0.,1.-l);a*=a;gl_FragColor=vec4(v.rgb*(.8+a),a*v.a);return;}
  if(K.x<3.5){ // bright at the head, thin at the tail
    float x=r.x*.5+.5,a=max(0.,1.-abs(r.y)/(K.z*(.35+.65*x)))*smoothstep(0.,.85,x)*smoothstep(1.,1.-K.z,x);
    gl_FragColor=vec4(mix(v.rgb,vec3(1.,.95,.85),a*a*.55)*1.7,a*v.a);return;
  }
  if(K.x<4.5){ // muzzle flash: a hot core and uneven rays
    float g=atan(r.y,r.x),n=.5+.5*sin(g*5.+K.y*40.)*sin(g*3.-K.y*17.),e=max(0.,1.-l/(.35+.65*n*n));
    float a=e*e+pow(max(0.,1.-l*1.8),2.)*1.4+max(0.,1.-abs(r.y)*16.)*pow(max(0.,1.-abs(r.x)),2.)*.7;
    gl_FragColor=vec4(mix(v.rgb,vec3(1.,.94,.84),clamp(a*a*.7,0.,.8))*1.4,min(1.,a)*v.a);return;
  }
  if(K.x<6.5){float a=smoothstep(.16*(1.-K.w)+.02,0.,abs(l-.84))+.12*smoothstep(.9,.5,l)*l;gl_FragColor=vec4(v.rgb*1.4,a*v.a);return;}
  // a cut: a sickle that runs along its own edge
  float o=length(r+vec2(.42,0.)),i=length(r+vec2(.78,0.)),g=atan(r.y,r.x+.42),e=smoothstep(1.32,1.2,o)*smoothstep(1.34,1.6,i+.08);
  float a=e*smoothstep(1.,.2,abs(g)/1.25)*smoothstep(.0,.25,1.25-g-(1.-K.w)*1.6)*step(l,1.);
  gl_FragColor=vec4(mix(v.rgb,vec3(1.),a*.6)*2.,a*v.a);
}`;
// Sprites are drawn once by textures.js: red and green hold the slope, blue the heat, alpha the height
const MATTER = HEAD
  + `
  if(max(abs(r.x),abs(r.y))>1.)discard;
  if(K.x==5.){ // a piece of something
    float g=atan(r.y,r.x),e=.62+.2*sin(g*3.+K.y*30.)+.16*sin(g*5.-K.y*50.);if(l>e)discard;
    float h=.55+.75*dot(normalize(vec3(q,.8)),normalize(vec3(-.4,.7,.6)));gl_FragColor=vec4(v.rgb*h*v.a,v.a);return;
  }
  if(K.x==7.){ // a drop
    float e=smoothstep(1.,.82,l);vec3 n=vec3(q,sqrt(max(0.,1.-l*l)));float h=dot(n,normalize(vec3(-.45,.75,.5)));
    gl_FragColor=vec4((v.rgb*(.55+.6*h)+pow(max(0.,h),18.)*vec3(.9,1.,.8)+v.rgb*pow(l,4.)*.7)*e*v.a,e*v.a);return;
  }
  float tile=K.x<1.5?floor(K.w*31.99):K.x<2.5?32.+floor(K.y*15.99):48.+floor(K.y*15.99);
  vec4 t=texture2D(tA,(vec2(mod(tile,8.),floor(tile/8.))+.5+(K.x>8.?q:r)*.485)/8.);
  vec2 n=t.rg*2.-1.;n=vec2(n.x*D.x-n.y*D.y,n.x*D.y+n.y*D.x);
  float sh=clamp(.82+dot(n,vec2(-.55,.85))*.8,.3,1.6);
  if(K.x<1.5){ // a fireball: glowing inside, sooty where it has cooled down
    float a=smoothstep(.03,.24,t.a)*v.a,h=t.b;
    // folds are darker and redder, the core goes towards yellow and white
    h*=.45+.75*smoothstep(.3,.95,t.a)*min(1.,sh);vec3 deep=v.rgb*v.rgb*v.rgb,f=mix(deep,v.rgb,smoothstep(.35,.9,h))*(h*h*2.7+h*.2)+mix(v.rgb,vec3(1.,.8,.5),.6)*pow(h,6.)*1.5;
    gl_FragColor=vec4((mix(vec3(.045,.038,.034),v.rgb*.1,.25)*sh*(1.-h)+f)*a,a*min(1.,.5+(1.-h)));return;
  }
  if(K.x<2.5){float o=K.w*.45-.04,a=smoothstep(o,o+.55,t.a)*v.a;gl_FragColor=vec4(v.rgb*sh*a,a);return;}
  // a tongue of flame
  float o=K.w*.55,a=smoothstep(o,o+.22,t.a)*v.a,h=clamp(t.b*1.25-K.w*.5,0.,1.);
  gl_FragColor=vec4((mix(v.rgb*v.rgb*v.rgb,v.rgb,h)*h*1.9+vec3(1.,.75,.4)*pow(h,5.)*.9)*a,a*.35);
}`;

export class Particles {
  static atlas = { value: null };
  constructor(scene, max, add, ground) {
    this.max = max;
    this.n = 0;
    this.add0 = add;
    this.ground = ground;
    this.d = Array.from({ length: max }, () => ({}));
    const g = (this.g = new THREE.BufferGeometry());
    this.at = Object.entries({ position: 3, c: 4, s: 1, k: 4, w: 3 }).map(([n, size]) => {
      const a = new THREE.BufferAttribute(new Float32Array(max * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    });
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uS: { value: innerHeight }, tA: Particles.atlas }, transparent: true, depthWrite: false, vertexShader: VERT,
      fragmentShader: add ? LIGHT : MATTER,
      ...(add
        ? { blending: THREE.AdditiveBlending }
        : { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }),
    });
    const m = new THREE.Points(g, this.mat);
    m.frustumCulled = false;
    m.renderOrder = add ? 4 : 3;
    scene.add(m);
    this.m = m;
  }

  // Life in seconds, size and colour from start to end. Without a kind: light glows, small heavy things are pieces, the rest is smoke.
  // late: seconds until it appears; turn: angle, undefined = any
  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 0, drag = .8, kind, late = 0, turn) {
    // fewer of them on weak machines; what only lights up for a moment always stays
    if (this.n >= this.max || (this.keep < 1 && life > .15 && Math.random() > this.keep)) return null;
    kind ??= this.add0 ? GLOW : grav > 5 && s0 < .4 ? CHUNK : SMOKE;
    return Object.assign(this.d[this.n++], {
      x, y, z, vx, vy, vz, t: -late, life, s0, s1, r, g, b, a, grav, drag, kind, seed: Math.random(), rot: turn ?? Math.random() * 6.283,
      spin: turn === undefined ? (Math.random() - .5) * (kind === CHUNK ? 16 : kind === SMOKE ? .9 : .4) : 0,
    });
  }

  step(dt) {
    const [P, C, S, K, W] = this.at.map(a => a.array);
    for (let i = 0; i < this.n; i++) {
      const q = this.d[i];
      q.t += dt;
      if (q.t >= q.life) {
        this.n--;
        this.d[i] = this.d[this.n];
        this.d[this.n] = q;
        i--;
        continue;
      }
      if (q.t < 0) {
        S[i] = 0;
        C[i * 4 + 3] = 0;
        P[i * 3 + 1] = -99;
        continue;
      }
      const f = Math.max(0, 1 - q.drag * dt), k = q.t / q.life;
      q.vy -= q.grav * dt;
      q.vx *= f;
      q.vz *= f;
      if (!q.grav && q.vy > 0) q.vy *= 1 - (1 - f) * .5;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      q.rot += q.spin * dt;
      if (q.grav > 5 && q.vy < 0 && this.ground) { // sparks and stones bounce
        const y = this.ground(q.x, q.z) + .04;
        if (q.y < y) {
          q.y = y;
          q.vy *= -.35;
          q.vx *= .55;
          q.vz *= .55;
          q.spin *= .4;
        }
      }
      P[i * 3] = q.x;
      P[i * 3 + 1] = q.y;
      P[i * 3 + 2] = q.z;
      W[i * 3] = q.vx;
      W[i * 3 + 1] = q.vy;
      W[i * 3 + 2] = q.vz;
      const slow = q.kind === FIRE || q.kind === SMOKE ? 1 - (1 - k) ** 2 : k; // clouds open quickly, then slow down
      S[i] = q.s0 + (q.s1 - q.s0) * slow;
      C[i * 4] = q.r;
      C[i * 4 + 1] = q.g;
      C[i * 4 + 2] = q.b;
      C[i * 4 + 3] = q.a
        * (q.kind === FIRE ? Math.min(1, (1 - k) * 5) : q.kind === CHUNK || q.kind === GOO ? Math.min(1, (1 - k) * 4) : 1 - k)
        * Math.min(1, k * 12 + .4);
      K[i * 4] = q.kind;
      K[i * 4 + 1] = q.seed;
      K[i * 4 + 2] = q.rot;
      K[i * 4 + 3] = k;
    }
    this.g.setDrawRange(0, this.n);
    for (const a of this.at) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize);
      a.needsUpdate = this.n > 0;
    }
  }
}
