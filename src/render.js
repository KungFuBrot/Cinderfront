// Draws the simulation. Units are instanced per model part, so hundreds of animated figures stay cheap.
// Everything visible here is derived from sim state and sim events; nothing feeds back into the rules.
// The class View is spread over several files: this one holds setup, instancing, fog of war and the frame loop.
import * as THREE from 'three';
import { MODELS } from './models.js';
import { level } from './meshes.js';
import { FACTIONS } from './data.js';
import { BONES } from './flesh.js';
import { rng, heightAt, LV } from './map.js';
import { ground } from './render/ground.js';
import { nature } from './render/nature.js';
import { field } from './render/field.js';
import { effects } from './render/effects.js';
import { arsenal } from './render/arsenal.js';
import { portraits } from './render/portrait.js';
import { units } from './render/units.js';
import { works } from './render/works.js';
import { raise } from './render/raise.js';
import { outposts } from './render/posts.js';
import { load, save, MODELS_AT, SHADOW, PARTICLES, PRESETS } from './render/options.js';
import { bake } from './render/textures.js';
import { Particles } from './render/particles.js';
import { V3, NOISE, FOW, M4, tm, tq, te, tq2, ts, tp, tm2, col } from './render/shared.js';

function noiseTex() {
  const n = 512, c = 32, k = n / c, R = rng(77),
    L = Array.from({ length: c * c }, () => { const a = R() * 6.2832; return [Math.cos(a), Math.sin(a)]; }),
    d = new Uint8Array(n * n * 4),
    f = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = Math.floor(x / k), j = Math.floor(y / k), u = f(x / k - i), v = f(y / k - j),
      g = (a, b) => { const G = L[(b % c) * c + (a % c)]; return G[0] * (x / k - a) + G[1] * (y / k - b); },
      q = (y * n + x) * 4;
    d[q] = d[q + 1] = d[q + 2] = 255
      * Math.max(0, Math.min(
        1, .5 + .95 * ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v)
      ));
    d[q + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.res = localStorage.cfRes || 'auto';
    this.rs = Math.max(.4, Math.min(1, +localStorage.cfScale || 1));
    this.slow = 0;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'),
      gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    this.gfx = load(gpu);
    // Shadows are drawn from the far models: swap them in while the shadow map renders
    const sm = r.shadowMap, draw = sm.render;
    sm.render = (...a) => {
      const bs = this.batch ? [...this.batch.values()].filter(b => b.n || b.meshes[0].count) : [];
      for (const b of bs) this.useLod(b, 0);
      draw.apply(sm, a);
      for (const b of bs) this.useLod(b, b.lod);
    };
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.25;
    r.shadowMap.enabled = this.gfx.shadows > 0;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.cam = new THREE.PerspectiveCamera(38, 1, 1, 160);
    this.look = new V3(20, 0, 20);
    this.zoom = 34;
    this.zoomT = 34;
    this.shake = 0;
    this.time = 0;
    this.shakeK = +(localStorage.cfShake ?? (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1));
    this.uni = { tFow: { value: null }, uN: { value: 100 }, uT: { value: 0 }, uFow: { value: 0 }, tNz: { value: noiseTex() } };
    // the four strongest fires at the moment: place and reach, colour
    this.uni.uL = { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -99, 0, 1)) };
    this.uni.uLc = { value: Array.from({ length: 4 }, () => new V3()) };
    this.env = this.makeEnv();
    this.wear = { value: bake(r, 'wear', 1024) };
    Particles.atlas.value = bake(r, 'fx', 1024, 1.5);
    this.mat = this.unitMaterial();
    window.addEventListener('resize', () => this.resize());
  }

  makeEnv() { // small light studio so that brass has something to reflect
    const s = new THREE.Scene(),
      box = (c, i, x, y, z, w, h, d) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({
          color: new THREE.Color(c).multiplyScalar(i),
        }));
        m.position.set(x, y, z);
        s.add(m);
      };
    s.background = new THREE.Color(0x1c1a20);
    box(0xffc890, 9, 0, 9, 0, 7, .1, 5);
    box(0xff8a3a, 5, 9, 2, 2, .1, 3, 7);
    box(0x5a8cff, 5, -9, 3, -3, .1, 4, 6);
    box(0x8890a0, 2, 0, 3, -9, 9, 2, .1);
    box(0x3a2a20, 1, 0, -6, 0, 20, .1, 20);
    const p = new THREE.PMREMGenerator(this.r), t = p.fromScene(s, .04).texture;
    p.dispose();
    return t;
  }

  // b: batch with living skin, otherwise the plain unit material
  unitMaterial(b) {
    const own = { tW: this.wear, ...(b && { tBone: { value: b.bones }, uWob: { value: b.wob } }) };
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMap: this.env, envMapIntensity: .75 });
    this.lean(m);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uni, own);
      s.vertexShader = (b ? BONES : '')
        + 'attribute vec4 aMat;attribute vec3 iTeam;attribute vec4 iFx;varying vec4 vMat;varying vec3 vTeam;varying vec4 vFx;'
        + 'varying vec3 vW,vL,vLn,vGl;uniform vec4 uL[4];uniform vec3 uLc[4];\n'
        + s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvMat=aMat;vTeam=iTeam;vFx=iFx;vL=position;vLn=normal;'
            + (b
              ? 'transformed=(SK*vec4(position+normal*quiver(position,iFx.w),1.)).xyz;vW=transformed;'
              : 'vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;')
            // light of explosions and fires nearby
            + `vec3 wn=${b ? 'objectNormal' : 'normalize(mat3(instanceMatrix)*normal)'};vGl=vec3(0.);
for(int i=0;i<4;i++){vec3 d=uL[i].xyz-vW;float l=length(d),a=max(0.,1.-l/uL[i].w);vGl+=uLc[i]*a*a*(.3+.7*max(0.,dot(wn,d/max(l,.01))));}`
        );
      if (b) s.vertexShader = s.vertexShader.replace(
        '#include <beginnormal_vertex>', 'mat4 SK=skin();vec3 objectNormal=normalize(mat3(SK)*normal);'
      );
      // wear(): the pattern is laid on from the side the surface faces, so it never smears along a wall
      s.fragmentShader = 'varying vec4 vMat;varying vec3 vTeam;varying vec4 vFx;varying vec3 vW,vL,vLn,vGl;uniform sampler2D tFow,tW;'
        + 'uniform float uN,uT,uFow;\n' + NOISE
        + `vec3 ldx,ldy;vec2 face(vec3 v,vec3 a){return a.y>max(a.x,a.z)?v.xz:a.x>a.z?v.zy:v.xy;}
vec4 wear(vec3 a,float k){return textureGrad(tW,face(vL,a)*k,face(ldx,a)*k,face(ldy,a)*k);}
`
        + s.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
          // building ghosts and cloaked units are only half there
          float edge=vFx.x-vW.y;
          // what is being built comes plate by plate, not as if a curtain was lifted
          if(vFx.x<900.&&(vFx.z<.2||vFx.z>4.5&&vFx.z<5.5))edge-=.75*fract(sin(dot(floor(vL*vec3(3.3,3.7,3.3)+.5),vec3(12.9,78.2,37.7)))*4375.5);
          if(edge<0.)discard;
          // fine stripes that lie in the world, not in the pixels
          if(vFx.z>1.5&&vFx.z<4.5&&fract((vW.x+vW.z)*3.5+vW.y*7.)<.5)discard;
          if(vFx.z>5.5&&vFx.z<6.5&&fract(vW.y*8.-uT*.7)>.3)discard;
          vec3 la=abs(vLn);
          if(vFx.z>6.5){ // only the frame: beams along the lines of a grid, above the height that is finished
            vec3 q=abs(fract(vL*1.5+.5)-.5)+step(.62,la)*9.;
            if(vW.y<vFx.y||min(q.x,min(q.y,q.z))>.06)discard;
          }
          ldx=dFdx(vL);ldy=dFdy(vL);
          float trk=0.;
          if(vMat.w<-4.5){ // links of a track: forward on top, back below, down at the front
            float q=(la.x>.72?-sign(vLn.x)*vL.y:sign(vLn.y)*vL.x)-vFx.w;q=fract(q*6.5);
            trk=smoothstep(0.,.1,q)*smoothstep(.62,.52,q);diffuseColor.rgb*=.45+trk*1.5;
          }
          // x scratches, y dirt, z cloth, w pores
          #ifdef LEAN
          vec4 w1=vec4(.3,.5,.5,.5),w2=vec4(.3,.5,.5,.5);
          #else
          vec4 w1=wear(la,.42),w2=wear(la,vMat.x<-.9?4.6:1.7); // cloth is woven finely
          #endif
          // nobody at work: the lights go down
          float nap=vFx.z<.5?vFx.z*2.2:0.;if(vMat.z>.9)diffuseColor.rgb*=1.-.8*nap;else diffuseColor.rgb*=1.-.12*nap;
          float gr=w1.y*.6+w2.y*.4,kind=-vMat.x,clean=smoothstep(.2,.4,kind),worn=smoothstep(.84,.95,kind),metal=step(.3,vMat.x);
          // what is polished also stays clean
          w1.y=mix(.5,w1.y,smoothstep(.3,.62,vMat.y));w1.x=mix(.5,w1.x,smoothstep(.3,.42,vMat.y));gr=mix(.5,gr,smoothstep(.25,.6,vMat.y));
          if(vMat.z<1.)diffuseColor.rgb*=mix(mix(.66+gr*.6,.86+w2.w*.14+gr*.2,1.-metal),mix(.93+w2.w*.12,.74+gr*.3+w2.z*.16,worn),clean);
          diffuseColor.rgb*=mix(vec3(1.),vTeam,${b ? 'smoothstep(.12,.6,vMat.w)' : 'max(0.,vMat.w)'});`
              + (b
                ? `
          float wet=mix(gr,.55,clean),vein=0.;
          #ifndef LEAN
          if(vMat.z<1.&&metal<.5&&clean<1.){
            vein=smoothstep(.05,.0,abs(vn(vL*3.4+vL.yzx*1.3+wet*.25)-.5))*smoothstep(.42,.62,vn(vL.yzx*2.3+7.))*(1.-clean)*smoothstep(-.02,.03,diffuseColor.r-diffuseColor.g); // no blood in what is green
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.12,.16),vein*.85);
            diffuseColor.rgb*=mix(mix(vec3(.6,.66,.5),vec3(.62,.5,.48),smoothstep(-.02,.03,diffuseColor.r-diffuseColor.g)),vec3(1.12,1.,.92),mix(wet,.75,clean));
          }
          #endif`
                : '')
              + `
          // seams between plates, scratches down to the bare metal
          float pnl=0.;
          #ifndef LEAN
          if(metal>.5&&vMat.z<.9){
            vec3 cq=vL*vec3(5.2,6.4,5.2)+.31,cf=abs(fract(cq)-.5),ci=floor(cq);
            float pw=fwidth(cq.x)+fwidth(cq.y)+fwidth(cq.z);
            pnl=(smoothstep(.47-pw*.3,.5,cf.x)*step(.45,fract(sin(dot(ci.yz,vec2(12.9,78.2)))*437.5))
              +smoothstep(.47-pw*.3,.5,cf.y)*step(.5,fract(sin(dot(ci.xz,vec2(39.3,11.1)))*437.5)))*smoothstep(.5,.12,pw);
            pnl=min(pnl,1.);
            diffuseColor.rgb=diffuseColor.rgb*(1.-pnl*.42)+smoothstep(.55,.85,w1.x)*vec3(.045,.045,.05);
          }
          #endif`
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
          #ifndef LEAN
          { // small dents, seams and pores: the surface is bent by the slope of the pattern, so it costs no geometry
          float hgt=trk*1.6+(metal>.5?w1.y*.2+w2.x*.18-w1.x*.15-pnl*.55:mix(w2.w*.5+w1.w*.5${b ? '-vein*.3' : ''},mix(w2.w*.22,w2.z*.22+w1.w*.6,worn),clean));
          vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1);
          vec3 gd=sign(dt)*(dFdx(hgt)*r1+dFdy(hgt)*r2)*.0125; float gl=length(gd),gm=abs(dt)*.75;
          if(gl>gm)gd*=gm/gl; if(vMat.z<1.)normal=normalize(abs(dt)*normal-gd); }
          #endif`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            'float roughnessFactor=clamp(vMat.y+mix((.55-w2.w)*.5+(gr-.5)*.2*clean,(w1.y-.5)*.4-smoothstep(.55,.85,w1.x)*.2,metal),.16,1.);'
          )
          .replace('#include <metalnessmap_fragment>', `
#ifdef LEAN
float metalnessFactor=0.; // nothing is mirrored here, so metal has to live on plain light
diffuseColor.rgb*=1.+.35*metal;
#else
float metalnessFactor=max(0.,vMat.x)*(1.-.75*w1.y*w2.y);
#endif`)
          .replace('#include <emissivemap_fragment>', `float lit=.85+.15*sin(uT*3.+vFx.w*6.),how=-vMat.w;
          if(how>.5){ // see the lights in shapes.js
            float ph=uT+vFx.w*7.;
            lit=how<1.5?.05+1.5*pow(max(0.,sin(ph*2.6+floor(dot(vL,vec3(1.7,.9,2.3))*1.2))),10.)
              :how<2.5?.45+1.1*vn(vec3(vL.x*3.+ph*2.,ph*5.,vL.z*3.))
              :how<3.5?.18+1.3*pow(.5+.5*sin(vL.y*4.5-ph*4.),5.)
              :(.35+.9*step(.35,fract(vL.y*9.-ph*.6)))*(.55+.6*step(.5,vn(vec3(floor(ph*7.)*3.7,1.,floor(vL.x*5.)))));
          }
          totalEmissiveRadiance+=diffuseColor.rgb*vMat.z*lit*(vMat.z>.9?1.-.7*nap:1.);
          if(vFx.z>6.5)diffuseColor.rgb=vTeam*(.7+.5*w1.y);
          totalEmissiveRadiance+=(diffuseColor.rgb*3.5+vec3(.12,.08,.05))*(vFx.z>6.5?0.:vFx.y)+(diffuseColor.rgb+.015)*vGl;
          if(vFx.x<900.&&(vFx.z<.2||vFx.z>4.5&&vFx.z<6.5))totalEmissiveRadiance+=vTeam*3.*smoothstep(.22,0.,edge);
          // burnt out, ghost of a building, cloaked, not switched on yet
          if(vFx.z>.5&&vFx.z<1.5){
            totalEmissiveRadiance*=0.;
            diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.4)*vec3(.17,.14,.12);
          }
          if(vFx.z>1.5&&vFx.z<3.5)totalEmissiveRadiance+=vFx.z<2.5?vec3(.05,.6,.15):vec3(.8,.06,.02);
          if(vFx.z>3.5&&vFx.z<4.5){
            diffuseColor.rgb*=.2;
            totalEmissiveRadiance=vec3(.13,.46,.75)*(.45+.55*smoothstep(.45,.6,vn(vec3(vL.xy*6.,uT*1.3+vL.z*6.))));
          }
          if(vFx.z>5.5&&vFx.z<6.5){ // only light: a plan of what is going to be there
            float fr=pow(1.-abs(normalize(vNormal).z),1.6);
            diffuseColor.rgb*=.02;
            totalEmissiveRadiance=vTeam*(.12+1.5*fr+1.6*smoothstep(.05,0.,abs(fract(vW.y*.3-uT*.4)-.5)));
          }else if(vFx.z>4.5&&vFx.z<5.5){
            totalEmissiveRadiance*=.04;
            diffuseColor.rgb*=.6;
            totalEmissiveRadiance+=vec3(.12,.4,.7)*smoothstep(.06,0.,abs(fract(vL.y*.33-uT*.35)-.5)*2.);
          }`)
          .replace(
            '#include <opaque_fragment>',
            `float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
            outgoingLight+=(diffuseColor.rgb*1.1+vec3(.02,.022,.03))*rim*step(vMat.z,1.);
            ${b ? 'outgoingLight+=diffuseColor.rgb*vec3(1.,.3,.2)*pow(rim,.5)*.35*(1.-smoothstep(.65,.9,-vMat.x))*step(vMat.x,.3);' : ''}
            // light along the silhouette, and through living skin
#include <opaque_fragment>\n` + FOW
          );
    };
    if (b) {
      m.customProgramCacheKey = () => 'flesh';
      b.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      b.depth.onBeforeCompile = s => {
        Object.assign(s.uniforms, { uT: this.uni.uT }, own);
        s.vertexShader = BONES + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=(skin()*vec4(position,1.)).xyz;');
      };
      b.depth.customProgramCacheKey = () => 'fleshDepth';
    }
    return m;
  }

  // Plain surfaces: no scratches, seams, pores and reflections, one look at the ground instead of four
  lean(m) {
    m.defines ||= {};
    if (m.isMeshStandardMaterial) m.envMap = this.gfx.surface ? this.env : null;
    if (this.gfx.surface) delete m.defines.LEAN; else m.defines.LEAN = 1;
  }

  // Graphics settings, see render/options.js. set: name of a preset, or the parts that change
  setGfx(set) {
    const old = this.gfx, preset = PRESETS[set], g = this.gfx = preset ? { ...preset, name: set } : { ...old, ...set, name: 'own' };
    save(g);
    this.rs = 1;
    this.r.shadowMap.enabled = g.shadows > 0;
    if (this.sun) {
      this.sun.castShadow = g.shadows > 0;
      this.sun.shadow.mapSize.setScalar(SHADOW[g.shadows] || 512);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    for (const S of [this.scene, this.pS]) S?.traverse(o => { if (o.material) { this.lean(o.material); o.material.needsUpdate = true; } });
    for (const m of [this.mat, this.pMat]) if (m) { this.lean(m); m.needsUpdate = true; }
    if (this.scene) {
      this.composer();
      this.growthAt = '';
      if (old.nature !== g.nature) this.fauna();
      for (const p of [this.pAdd, this.pSmoke]) p.keep = PARTICLES[g.effects];
      this.dustMesh.visible = g.effects > 0;
    }
    this.resize();
  }

  setRes(r) {
    this.res = localStorage.cfRes = r;
    this.rs = 1;
    this.resize();
  }

  // Pixels of the scene per CSS pixel: auto follows the screen and adapts, a number is a fixed multiple of the screen's own resolution.
  // The canvas itself always has the resolution of the screen, the last pass scales up or down.
  ratio() {
    const d = devicePixelRatio || 1, r = this.res === 'auto' ? Math.min(d, this.gfx.cap) * this.rs : d * +this.res;
    return Math.min(r, Math.sqrt(16e6 / (innerWidth * innerHeight || 1)));
  }

  // Lower the internal resolution when the machine cannot keep up, raise it again when it can
  adapt(dt) {
    this.avg = (this.avg || .02) * .96 + Math.min(.1, dt) * .04;
    this.slow += dt;
    if (this.slow < 1.5 || this.res !== 'auto') return;
    const old = this.rs, lo = Math.min(1, .9 / (devicePixelRatio || 1)), up = Math.min(1, old + .06),
      few = this.rate === 30; // then there is time left that dt does not show
    if (this.avg > (few ? .044 : .042)) { // a sharp picture is worth more than a few more of them
      this.rs = Math.max(lo, old * Math.max(.8, Math.sqrt(.033 / this.avg)));
      this.rest = this.time + 25; // do not try again at once, or the picture keeps changing
    } else if (this.time > (this.rest || 0) && (few ? this.avg < .0355 : this.avg * (up / old) ** 2 < .029)) this.rs = up;
    this.slow = 0;
    if (old !== this.rs) { localStorage.cfScale = this.rs.toFixed(2); this.resize(); }
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    if (!w || !h) return;
    this.px = this.ratio();
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.post?.setSize(w * this.px, h * this.px);
    if (this.pAdd) this.pAdd.mat.uniforms.uS.value = this.pSmoke.mat.uniforms.uS.value = h * this.px;
  }

  // ---------- instancing ----------
  model(id) {
    let b = this.batch.get(id);
    if (b) return b;
    const M = MODELS[id];
    if (!M) throw new Error('no model ' + id);
    b = { M, n: 0, cap: 0, meshes: [], mats: M.parts.map(() => new M4()), lod: 0, lods: [], wob: M.flesh && M.geo(0)[0].userData.k * .3 };
    this.grow(b, id.startsWith('p_') ? 64 : 16);
    this.batch.set(id, b);
    return b;
  }

  grow(b, cap) {
    if (b.M.flesh) {
      const nb = b.M.parts.length, a = new Float32Array(cap * nb * 12);
      if (b.bones) {
        a.set(b.bones.image.data);
        b.bones.dispose();
        b.mat.dispose();
        b.depth.dispose();
      }
      b.bones = new THREE.DataTexture(a, nb * 3, cap, THREE.RGBAFormat, THREE.FloatType);
      b.bones.needsUpdate = true;
      b.mat = this.unitMaterial(b);
    }
    const old = b.meshes, team = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3),
      fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    if (b.team) { team.array.set(b.team.array); fx.array.set(b.fx.array); }
    b.team = team;
    b.fx = fx;
    b.cap = cap;
    for (const l of b.lods) for (const g of l || []) g.dispose();
    b.lods = [];
    const gs = this.lodGeo(b, b.lod);
    b.meshes = gs.map((_, i) => {
      const m = new THREE.InstancedMesh(gs[i], b.mat || this.mat, cap);
      m.userData.keep = 1;
      if (b.mat) {
        m.customDepthMaterial = b.depth;
        for (let k = 0; k < cap; k++) m.setMatrixAt(k, tm.identity());
      }
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      if (old[i]) {
        m.instanceMatrix.array.set(old[i].instanceMatrix.array);
        this.scene.remove(old[i]);
        old[i].dispose();
      }
      this.scene.add(m);
      return m;
    });
  }

  lodGeo(b, l) {
    l = level(b.M, l);
    return (b.lods[l] ||= b.M.geo(l).map(G => {
      const g = new THREE.BufferGeometry();
      g.setIndex(G.index);
      for (const k in G.attributes) g.setAttribute(k, G.attributes[k]);
      g.setAttribute('iTeam', b.team);
      g.setAttribute('iFx', b.fx);
      return g;
    }));
  }

  useLod(b, l) { const gs = (b.shown = this.lodGeo(b, l)); b.meshes.forEach((m, i) => (m.geometry = gs[i])); }
  // Finer models when the camera is close, coarser ones when a big battle would exceed the vertex budget
  pickLods() {
    const px = this.scale * this.px, at = MODELS_AT[this.gfx.models], want = px > at.fine ? 2 : px > at.mid ? 1 : 0,
      L = [];
    for (const b of this.batch.values()) if (b.n) { b.want = want; L.push(b); }
    const cost = b => b.n * this.lodGeo(b, b.want).reduce((n, g) => n + g.attributes.position.count, 0);
    let sum = L.reduce((n, b) => n + cost(b), 0);
    while (sum > at.max) {
      const b = L.filter(b => b.want > 0).sort((a, c) => cost(c) - cost(a))[0];
      if (!b) break;
      sum -= cost(b);
      b.want--;
      sum += cost(b);
    }
    for (const b of L) if (b.lod !== b.want || b.shown !== this.lodGeo(b, b.want)) { b.lod = b.want; this.useLod(b, b.lod); }
  }

  // Pose the skeleton into world matrices
  solve(b, x, y, z, yaw, s, u, tilt = 0, lx = 0, lz = 0) { // lx, lz: lean of the whole body in world space
    const { M, mats } = b, pose = M.parts;
    for (const p of Object.values(M.P)) { p.x = p.y = p.z = p.rx = p.ry = p.rz = 0; p.s = 1; }
    if (u) M.anim(M.P, u);
    if (u?.talk) {
      const P = M.P, k = u.talk, w = Math.sin(u.t * 23) * Math.sin(u.t * 7.3);
      if (P.jaw) P.jaw.rz -= Math.abs(w) * .5 * k;
      const h = P.head || P.bust || P.tur || P.body || P.hull;
      if (h) { h.rz += Math.sin(u.t * 3.7) * .025 * k; h.ry += Math.sin(u.t * 2.3) * .04 * k; }
    }
    tq.setFromEuler(te.set(tilt, -yaw, 0, 'YXZ'));
    if (lx || lz) { const l = Math.hypot(lx, lz); tq.premultiply(tq2.setFromAxisAngle(ts.set(lz / l, 0, -lx / l), Math.min(.6, l))); }
    tm.compose(tp.set(x, y, z), tq, ts.set(s, s, s));
    if (u?.jolt) {
      const P = M.P, h = P.head || P.bust || P.tur;
      if (h) { h.rz += u.jolt * .9; h.ry += u.jolt * .5; }
    }
    for (let i = 0; i < pose.length; i++) {
      const p = pose[i], a = M.P[p.n];
      tm2.compose(
        tp.set(p.p[0] + a.x, p.p[1] + a.y, p.p[2] + a.z), tq.setFromEuler(te.set(a.rx, a.ry, a.rz, 'YXZ')), ts.set(a.s, a.s, a.s)
      );
      mats[i].multiplyMatrices(p.parent < 0 ? tm : mats[p.parent], tm2);
    }
    if (u && M.feet) { // the lowest foot stands on the ground, whatever the rest of the body does
      const [, , , , a, c, d, , , , , , X, Y, Z] = tm.elements, q = a * a + c * c + d * d;
      let low = 9;
      for (const [k, px, py, pz] of M.feet) {
        const e = mats[k].elements;
        low = Math.min(low, ((e[0] * px + e[4] * py + e[8] * pz + e[12] - X) * a + (e[1] * px + e[5] * py + e[9] * pz + e[13] - Y) * c
          + (e[2] * px + e[6] * py + e[10] * pz + e[14] - Z) * d) / q);
      }
      if (low > 0) low *= 1 - M.light;
      for (const { elements: e } of mats) { e[12] -= a * low; e[13] -= c * low; e[14] -= d * low; }
    }
    return mats;
  }

  put(b, mats, team, cut = 999, flash = 0, mode = 0, seed = 0) {
    if (b.n >= b.cap) this.grow(b, b.cap * 2);
    const i = b.n++;
    if (b.bones) this.putBones(b, mats, i);
    else for (let k = 0; k < mats.length; k++) mats[k].toArray(b.meshes[k].instanceMatrix.array, i * 16);
    b.team.array.set(team, i * 3);
    b.fx.array.set([cut, flash, mode, seed], i * 4);
  }

  // Bones are stored relative to the resting pose
  putBones(b, mats, i) {
    const R = b.M.geo(0)[0].userData.rest, a = b.bones.image.data;
    let o = i * mats.length * 12;
    for (let k = 0; k < mats.length; k++) {
      const e = mats[k].elements, [x, y, z] = R[k];
      for (let r = 0; r < 3; r++) {
        a[o++] = e[r];
        a[o++] = e[4 + r];
        a[o++] = e[8 + r];
        a[o++] = e[12 + r] - e[r] * x - e[4 + r] * y - e[8 + r] * z;
      }
    }
    b.bones.needsUpdate = true;
  }

  // Box around a posed model
  bounds(b, mats, gs) {
    const box = new THREE.Box3(), bb = new THREE.Box3(), R = gs[0].userData.rest || b.M.geo(0)[0].userData.rest;
    if (b.bones) {
      gs[0].computeBoundingBox();
      return box.copy(gs[0].boundingBox).applyMatrix4(tm2.makeTranslation(-R[0][0], -R[0][1], -R[0][2]).premultiply(mats[0]));
    }
    b.M.parts.forEach((_, i) => {
      gs[i].computeBoundingBox();
      if (ts.setFromMatrixScale(mats[i]).x > .1) box.union(bb.copy(gs[i].boundingBox).applyMatrix4(mats[i]));
    });
    return box;
  }

  teamCol(pl) {
    const p = this.sim?.players[pl];
    if (!p) return [.6, .5, .4];
    if (p.tc) return p.tc;
    col.set(p.color ?? FACTIONS[p.f].color);
    return (p.tc = [col.r, col.g, col.b]);
  }

  // ---------- fog of war ----------
  updateFow(snap) {
    const s = this.sim, N = s.N, D = this.fowData, F = this.fowv, p = s.players[this.pl], all = this.reveal;
    for (let i = 0; i < N * N; i++) {
      const t = all || p.vis[i] ? 1 : p.seen[i] ? .3 : .035;
      F[i] += (t - F[i]) * (snap ? 1 : .3);
      D[i * 4] = F[i] * 255;
      const c = s.creep[i] ? 255 : 0;
      D[i * 4 + 1] += (c - D[i * 4 + 1]) * (snap ? 1 : .2);
      const h = s.ash[i] > s.tick ? 255 : 0, q = D[i * 4 + 3];
      if (h !== q) D[i * 4 + 3] = snap ? h : h ? Math.min(255, q + 26) : Math.max(0, q - 4);
    }
    this.fowTex.needsUpdate = true;
  }

  // The ground around buildings is trodden down
  tread() {
    const { N } = this.sim, D = this.fowData;
    for (let i = 2; i < D.length; i += 4) D[i] = 0;
    for (const b of this.sim.list) {
      if (b.kind !== 'b' || b.dead || b.def.f === 'm' || b.def.trap) continue;
      const r = b.def.size / 2 + .5;
      for (let y = Math.floor(b.y - r); y < b.y + r; y++) for (let x = Math.floor(b.x - r); x < b.x + r; x++) {
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const d = Math.hypot(Math.max(0, Math.abs(x + .5 - b.x) - r + 1.2), Math.max(0, Math.abs(y + .5 - b.y) - r + 1.2)), q = (y * N + x) * 4 + 2;
        D[q] = Math.max(D[q], 255 * Math.min(1, 1.25 - d * .7) * (b.prog < 1 ? .4 + .6 * b.prog : 1));
      }
    }
  }

  secret(e) { return !this.reveal && this.sim.hostile(this.pl, e.pl) && this.sim.hidden(e) && !e.known?.[this.pl]; }
  shows(e) {
    if (this.reveal || e.pl === this.pl) return true;
    if (this.secret(e)) return false;
    if (e.kind === 'n') return !!this.sim.players[this.pl].seen[this.sim.ci(e.x, e.y)];
    const v = this.sim.players[this.pl].vis[this.sim.ci(e.x, e.y)];
    return !!v || (e.kind === 'b' && !!e.spot?.[this.pl]);
  }

  lit(x, y) {
    return this.reveal
      || !!this.sim.players[this.pl].vis[this.sim.ci(Math.max(0, Math.min(this.sim.N - 1, x)), Math.max(0, Math.min(this.sim.N - 1, y)))];
  }

  groundY(x, y) { return heightAt(this.sim.map, x, y); }
  posOf(e, a = this.alpha) {
    const st = this.st.get(e.id);
    return [e.px + (e.x - e.px) * a, st?.y ?? this.groundY(e.x, e.y), e.py + (e.y - e.py) * a];
  }

  // ---------- one frame ----------
  // Camera with shake, fog and the section of the ground that gets shadows
  aimCamera(dt, ui) {
    const T = this.time, C = this.film;
    if (C) { // the intro film moves the camera freely, see tools/film.html
      Object.assign(this.scene.fog, { near: C.near, far: C.far });
      this.look.set(C.t[0], 0, C.t[2]);
      this.zoom = this.zoomT = Math.hypot(C.p[0] - C.t[0], C.p[1] - C.t[1], C.p[2] - C.t[2]);
      const q = this.shake * this.shake * .3;
      this.cam.fov = C.fov;
      this.cam.position.set(C.p[0] + Math.sin(T * 51) * q, C.p[1] + Math.sin(T * 63) * q, C.p[2]);
      this.cam.lookAt(...C.t);
      this.cam.updateProjectionMatrix();
      this.cam.updateMatrixWorld();
      this.sun.target.position.set(C.t[0], 0, C.t[2]);
      this.sun.position.set(C.t[0] + 17, 34, C.t[2] + 12);
      return;
    }
    const pitch = .84 + (this.zoom - 25) * .008, L = this.look, F = this.scene.fog, sh = this.zoom > 40 ? 46 : 32;
    F.near = this.zoom + 20;
    F.far = this.zoom * 1.6 + 70;
    if (this.shExt !== sh) {
      this.shExt = sh;
      const c = this.sun.shadow.camera;
      Object.assign(c, { left: -sh, right: sh, top: sh, bottom: -sh });
      c.updateProjectionMatrix();
    }
    const gy = this.camY = (this.camY ?? 2) + ((Math.max(LV, this.groundY(L.x, L.z)) - (this.camY ?? 2)) * Math.min(1, dt * 4)),
      q = this.shake * this.shake * .02 * this.zoom * (ui ? 1 : .3);
    this.cam.position.set(
      L.x + Math.sin(T * 51) * q, gy + Math.sin(pitch) * this.zoom + Math.sin(T * 63) * q, L.z + Math.cos(pitch) * this.zoom
    );
    this.cam.lookAt(L.x + Math.sin(T * 51) * q, gy, L.z);
    this.cam.updateMatrixWorld();
    const sx = Math.round(L.x / 2) * 2, sz = Math.round(L.z / 2) * 2;
    this.sun.target.position.set(sx, 0, sz - 3);
    this.sun.position.set(sx + 17, 34, sz + 9);
  }

  // real: how long the last picture took, even while the battle stands still
  frame(dt, alpha, ui, real = dt) {
    const s = this.sim, T = (this.time += dt);
    this.alpha = alpha;
    this.uni.uT.value = T;
    this.fowT = (this.fowT || 0) + dt;
    if (this.fowT > .07) { this.fowT = 0; this.updateFow(); }
    if (T > (this.treadT || 0) || T < this.treadT - 2) { this.treadT = T + 1; this.tread(); }
    this.zoom += (this.zoomT - this.zoom) * Math.min(1, real * 9);
    this.shake = Math.max(0, this.shake - dt * 1.7);
    this.aimCamera(dt, ui);
    if (!(this.r.shadowMap.autoUpdate = this.gfx.shadows > 1)) this.r.shadowMap.needsUpdate = !!(this.odd = !this.odd); // every other picture is enough
    const L = this.look;
    for (const b of this.batch.values()) b.n = 0;
    const eye = this.cam.position,
      near = (x, z, m = 5) => (this.film
        ? Math.hypot(x - eye.x, z - eye.z) < 80 + m
        : Math.abs(x - L.x) < this.zoom * 1.15 + m && z > L.z - this.zoom * 1.35 - m && z < L.z + this.zoom * .75 + m);
    for (const p of this.statics) if (near(p.x, p.z, p.r)) {
      const b = this.model(p.m);
      this.put(b, this.solve(b, p.x, p.y, p.z, p.a, p.s), [.6, .5, .4]);
    }
    let rings = 0;
    this.domes = 0;
    const core = s.list.filter(b => b.kind === 'b' && b.def.id === 'r_hq' && !b.dead),
      ring = (x, y, z, r, c) => {
        if (rings >= 300) return;
        tm.makeScale(r, 1, r).setPosition(x, y + .07, z);
        this.ringMesh.setMatrixAt(rings, tm);
        this.ringMesh.setColorAt(rings++, col.set(c));
      };
    for (const e of s.list) if (!e.dead) this.drawEntity(e, dt, near, ring, core);
    this.runQueue();
    this.drawSprouts(dt);
    this.drawBubbles(dt);
    this.drawFlyers(dt);
    this.drawDrops(near, ring);
    this.drawSlugs();
    this.drawNukes(dt, ring);
    this.drawPlants();
    this.drawAnimals(dt, near);
    this.drawRemains(dt, near);
    this.drawScorch(dt);
    this.drawCorpses(dt, near);
    this.drawProj(alpha);
    this.drawZones(dt);
    if (ui?.ghost) {
      const G = ui.ghost, b = this.model(G.def.id);
      this.put(
        b, this.solve(b, G.x, this.groundY(G.x, G.y), G.y, 0, 1, { t: T, w: 0, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0 }), [1, 1, 1],
        999, 0, G.bad ? 3 : 2
      );
      if (G.def.w) ring(G.x, this.groundY(G.x, G.y), G.y, G.def.w[0].rg, 0xffffff);
    }
    // what has been planned with Shift
    for (const G of ui?.plans || []) {
      const b = this.model(G.def.id);
      this.put(
        b, this.solve(b, G.x, this.groundY(G.x, G.y), G.y, 0, 1, { t: T, w: 0, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0 }), this.teamCol(this.pl),
        999, 0, 2
      );
    }
    if (ui?.aim) ring(ui.aim.x, this.groundY(ui.aim.x, ui.aim.y), ui.aim.y, ui.aim.r, 0x88ccff);
    for (const m of this.marks) { m.t += dt; ring(m.x, this.groundY(m.x, m.y), m.y, .75 * (1 - m.t / .45) + .1, m.c); }
    this.marks = this.marks.filter(m => m.t < .45);
    for (const m of s.markers || []) ring(m.x, this.groundY(m.x, m.y), m.y, m.r * (.96 + Math.sin(T * 3) * .04), m.c || 0xffc040);
    this.ringMesh.count = rings;
    this.ringMesh.instanceMatrix.needsUpdate = this.ringMesh.instanceColor.needsUpdate = true;
    this.drawWaves(dt);
    this.pickLods();
    for (const b of this.batch.values()) {
      for (const m of b.meshes) { m.count = b.n; m.instanceMatrix.needsUpdate = true; }
      b.team.needsUpdate = b.fx.needsUpdate = true;
    }
    this.beams.step(dt);
    this.adapt(dt);
    this.pAdd.step(dt);
    this.pSmoke.step(dt);
    // pushed air, as circles on the screen
    for (const q of this.shocks) q.t += dt;
    this.shocks = this.shocks.filter(q => q.t < q.d);
    this.post.bend(this.shocks.map(q => {
      const k = q.t / q.d, w = tp.set(q.x, q.y, q.z).project(this.cam);
      return [w.x * .5 + .5, w.y * .5 + .5, q.r * this.scale / innerHeight * (1 - (1 - k) ** 2), q.k * (1 - k) * this.shakeK];
    }));
    this.post.render(this.scene, this.cam);
    if (this.st.size > s.list.length + 200) for (const k of this.st.keys()) if (!s.byId.has(k)) this.st.delete(k);
  }

  // ---------- picking ----------
  ray(px, py) {
    const v = new V3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(this.cam).sub(this.cam.position).normalize();
    return v;
  }

  ground(px, py) {
    const d = this.ray(px, py), o = this.cam.position, N = this.sim.N;
    let h = LV, x = 0, z = 0;
    for (let i = 0; i < 7; i++) {
      const t = (h - o.y) / d.y;
      x = o.x + d.x * t;
      z = o.z + d.z * t;
      h += (Math.max(-3, this.groundY(x, z)) - h) * .8;
    }
    return { x: Math.max(1, Math.min(N - 1, x)), y: Math.max(1, Math.min(N - 1, z)) };
  }

  screen(x, y, z) { tp.set(x, y, z).project(this.cam); return [(tp.x + 1) / 2 * innerWidth, (1 - tp.y) / 2 * innerHeight, tp.z]; }
  // px per world unit at the camera target
  get scale() { return innerHeight / (2 * Math.tan(this.cam.fov * Math.PI / 360) * this.zoom); }
}

Object.assign(View.prototype, ground, nature, field, effects, arsenal, portraits, units, works, raise, outposts);
