// Draws the simulation. Units are instanced per model part, so hundreds of animated figures stay cheap.
// Everything visible here is derived from sim state and sim events; nothing feeds back into the rules.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MODELS } from './models.js';
import { need, level } from './meshes.js';
import { FACTIONS, DT, DEF, LANDING, ABILITIES } from './data.js';
import { BONES } from './flesh.js';
import { heightAt, rng, LV } from './map.js';

const THEMES = {
  ash: {
    fog: 0x1d120c, sun: 0xffb070, sunI: 3.1, sky: 0x8a6a58, gnd: 0x2a1710, rim: 0x4a78b0, a: [.085, .068, .06], b: [.15, .112, .085],
    cliff: [.1, .078, .07], abyss: [1, .32, .06], dust: 0xffa060,
  },
  rot: {
    fog: 0x0f150e, sun: 0xd8e0a0, sunI: 2.6, sky: 0x66805a, gnd: 0x1a2012, rim: 0x9a5ab0, a: [.06, .074, .05], b: [.115, .11, .074],
    cliff: [.075, .075, .06], abyss: [.35, .9, .15], dust: 0xb8ff80,
  },
  aether: {
    fog: 0x0e0f1e, sun: 0xb8c8ff, sunI: 2.8, sky: 0x5c68a0, gnd: 0x1a1428, rim: 0xc07040, a: [.062, .068, .095], b: [.11, .112, .15],
    cliff: [.07, .072, .105], abyss: [.45, .3, 1], dust: 0x90b0ff,
  },
};
// Gradient noise (no visible grid) comes from a small tiling texture: far cheaper than computing it per pixel on integrated GPUs
const NOISE = 'uniform sampler2D tNz;\nfloat vn(vec3 x){return texture2D(tNz,(x.xz+x.y*.371)/32.).r;}\n';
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
const FOW = 'if(uFow>.5){gl_FragColor.rgb*=texture2D(tFow,vW.xz/uN).r;}';
const M4 = THREE.Matrix4, V3 = THREE.Vector3;
const col = new THREE.Color(), tm = new M4(), tm2 = new M4(), tq = new THREE.Quaternion(),
  tq2 = new THREE.Quaternion(), te = new THREE.Euler(), tp = new V3(), ts = new V3();
// Weight of a shot for the one who fires it: positive pushes back, negative lunges forward
// Some units come in more than one shape: people differ, every second hound is a machine, and every tank crew has its own taste
const size = M => M.sc || 1.15;
// half of them women
const LOOKS = {
  s_hound: ['s_hound', 's_hound_r'], s_gun: ['s_gun', 's_gun_b', 's_gun_c', 's_gun_d'],
  s_tank: ['s_tank', 's_tank_b', 's_tank_c', 's_tank_d'],
  ...Object.fromEntries(['s_worker', 's_burn', 's_catch', 's_walk', 'e_worker', 'e_guard', 'e_aegis'].map(id => [id, [id, id + '_b']])),
};
export const looks = id => LOOKS[id] || [id];
// shuffled, but a unit keeps its face
export const skin = (id, n) => { const L = LOOKS[id]; return !L ? id : L[(id === 's_hound' ? n : n * 40503 >> 5) % L.length]; };
const KICK = {
  rivet: .5, broadside: .25, cannon: 2.4, shell: 3, harpoon: 2.6, acid: 1, glob: 2.6, laser: .35, rocket: 1.6, plasma: 1.2, rail: 2.6,
  ebeam: .3, nova: 1.6, beam: .2, claw: -1.6, melee: -1, smash: -2.8, lash: -1.2,
};
// Seconds that a giant staggers before it goes down
const AGONY = {
  s_tank: .55, s_ship: 1.5, m_col: .75, m_vat: .75, m_brute: .4, m_shell: .4, s_beast: .5, r_thresh: .35, r_tri: .4, r_bomb: .9,
  r_moloch: 1.6, e_tank: .4, e_frig: 1.1, e_dread: 2.4, s_fort: 1.7, r_titan: 2, m_deep: 1.8,
};
const FXCOL = { s: [1, .5, .12], m: [.55, 1, .15], r: [1, .24, .1], e: [.42, .78, 1], x: [.7, .4, 1] };

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.res = localStorage.cfRes || 'auto';
    this.rs = Math.max(.4, Math.min(1, +localStorage.cfRs || 1));
    this.slow = 0;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'),
      gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    this.quality = localStorage.cfQuality || (/Intel|UHD|Iris|Swift|llvmpipe|Mali|Adreno/i.test(gpu) ? 'mid' : 'high');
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
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.cam = new THREE.PerspectiveCamera(38, 1, 1, 160);
    this.look = new V3(20, 0, 20);
    this.zoom = 34;
    this.zoomT = 34;
    this.shake = 0;
    this.time = 0;
    this.shakeK = +(localStorage.cfShake ?? (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1));
    this.uni = { tFow: { value: null }, uN: { value: 100 }, uT: { value: 0 }, uFow: { value: 0 }, tNz: { value: noiseTex() } };
    this.env = this.makeEnv();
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
    const own = b && { tBone: { value: b.bones }, uWob: { value: b.wob } }, fine = this.quality === 'high'; // fine: noise from two sides, without streaks
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMap: this.env, envMapIntensity: .75 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uni, own);
      s.vertexShader = (b ? BONES : '')
        + 'attribute vec4 aMat;attribute vec3 iTeam;attribute vec4 iFx;varying vec4 vMat;varying vec3 vTeam;varying vec4 vFx;varying vec3 vW;varying vec3 vL;\n'
        + s.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvMat=aMat;vTeam=iTeam;vFx=iFx;vL=position;'
            + (b
              ? 'transformed=(SK*vec4(position+normal*quiver(position,iFx.w),1.)).xyz;vW=transformed;'
              : 'vW=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;')
        );
      if (b) s.vertexShader = s.vertexShader.replace(
        '#include <beginnormal_vertex>', 'mat4 SK=skin();vec3 objectNormal=normalize(mat3(SK)*normal);'
      );
      s.fragmentShader = 'varying vec4 vMat;varying vec3 vTeam;varying vec4 vFx;varying vec3 vW;varying vec3 vL;uniform sampler2D tFow;uniform float uN,uT,uFow;\n'
        + NOISE + (b ? (fine ? 'float fn(vec3 x){return clamp((vn(x)+vn(x.yzx*1.07+3.7)-1.)*.72+.5,0.,1.);}\n' : '#define fn vn\n') : '')
        + s.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
          float edge=vFx.x-vW.y; if(edge<0.)discard; if(vFx.z>1.5&&vFx.z<4.5&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<.5)discard; // building ghosts and cloaked units are only half there
          float gr=${b ? 'fn(vL*8.)*.6+fn(vL*21.)*.4' : 'vn(vL*8.)*.6+vn(vL.yzx*21.)*.4'}, kind=-vMat.x, clean=smoothstep(.2,.4,kind), worn=smoothstep(.65,.9,kind); if(vMat.z<1.)diffuseColor.rgb*=mix(.62+gr*.7,mix(.9+gr*.2,.76+gr*.48,worn),clean); diffuseColor.rgb*=mix(vec3(1.),vTeam,${b ? 'smoothstep(.12,.6,vMat.w)' : 'vMat.w'});`
              + (b
                ? `
          float wet=fn(vL.zxy*5.)*.6+fn(vL*13.)*.4, vein=smoothstep(.05,.0,abs(vn(vL*3.4+vL.yzx*1.3+wet*.25)-.5))*smoothstep(.42,.62,vn(vL.yzx*2.3+7.))*(1.-clean)*step(vMat.x,.3); wet=mix(wet,.55,clean); if(vMat.z<1.&&vMat.x<.3){diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.5,.25,.35),vein*.6); diffuseColor.rgb*=mix(vec3(.82,.72,.7),vec3(1.2,1.1,1.02),mix(wet,.6,clean));}`
                : '')
              + `
          vec3 cq=vL*vec3(5.2,6.4,5.2)+.31,cf=abs(fract(cq)-.5); vec3 ci=floor(cq); float pw=fwidth(cq.x)+fwidth(cq.y)+fwidth(cq.z), pnl=(smoothstep(.47-pw*.3,.5,cf.x)*step(.45,fract(sin(dot(ci.yz,vec2(12.9,78.2)))*437.5))+smoothstep(.47-pw*.3,.5,cf.y)*step(.5,fract(sin(dot(ci.xz,vec2(39.3,11.1)))*437.5)))*smoothstep(.5,.12,pw)*step(.3,vMat.x)*step(vMat.z,.9); pnl=min(pnl,1.); // seams between plates, scratches along them
          float scr=smoothstep(.66,.8,vn(vec3(vL.x*4.,vL.y*46.,vL.z*46.)))*step(.3,vMat.x); if(vMat.z<1.)diffuseColor.rgb=diffuseColor.rgb*(1.-pnl*.55)+scr*vec3(.045,.045,.05);`
          )
          .replace(
            '#include <normal_fragment_maps>',
            `{ // small dents, seams and pores: the surface is bent by the slope of a noise, so it costs no geometry
          float hgt=${b ? 'vMat.x>.3?gr*.12+vn(vL.zxy*13.)*.3-pnl*.8:mix(gr*.7+fn(vL*34.)*.5+smoothstep(.8,.94,vMat.y)*fn(vec3(vL.x*17.+gr*7.,vL.y*30.-vL.x*9.,vL.z*44.+wet*5.))*.8-vein*.3,mix(vn(vL*47.)*.16+smoothstep(.03,.0,abs(kind-.44))*vn(vec3(vL.x*9.+vL.y*5.,0.,vL.z*150.+vn(vL*9.)*7.))*.9,gr*.35+vn(vL.zxy*vec3(61.,83.,61.))*.3,worn),clean)' : 'gr*.12+vn(vL.zxy*13.)*.3-pnl*.8'}; vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px); float dt=dot(px,r1); vec3 gd=sign(dt)*(dFdx(hgt)*r1+dFdy(hgt)*r2); gd*=${b ? '.0105' : '.011'}; float gl=length(gd),gm=abs(dt)*.75; if(gl>gm)gd*=gm/gl; if(vMat.z<1.)normal=normalize(abs(dt)*normal-gd); }`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            b
              ? 'float roughnessFactor=clamp(vMat.y+(vMat.x>.3?(gr-.5)*.35:(wet-.55)*.6+(gr-.5)*.2*clean),.27,1.);'
              : 'float roughnessFactor=clamp(vMat.y+(gr-.5)*.35,.08,1.);'
          )
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=max(0.,vMat.x)*smoothstep(.1,.45,gr);')
          .replace(
            '#include <emissivemap_fragment>',
            `totalEmissiveRadiance+=diffuseColor.rgb*vMat.z*(.85+.15*sin(uT*3.+vFx.w*6.));
          totalEmissiveRadiance+=(diffuseColor.rgb*3.5+vec3(.12,.08,.05))*vFx.y; if(vFx.x<900.)totalEmissiveRadiance+=vTeam*3.*smoothstep(.22,0.,edge);
          if(vFx.z>.5&&vFx.z<1.5){totalEmissiveRadiance*=0.;diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.4)*vec3(.17,.14,.12);} if(vFx.z>1.5&&vFx.z<3.5)totalEmissiveRadiance+=vFx.z<2.5?vec3(.05,.6,.15):vec3(.8,.06,.02); if(vFx.z>3.5&&vFx.z<4.5){diffuseColor.rgb*=.2;totalEmissiveRadiance=vec3(.13,.46,.75)*(.45+.55*smoothstep(.45,.6,vn(vec3(vL.xy*6.,uT*1.3+vL.z*6.))));} if(vFx.z>4.5){totalEmissiveRadiance*=.04;diffuseColor.rgb*=.6;totalEmissiveRadiance+=vec3(.12,.4,.7)*smoothstep(.06,0.,abs(fract(vL.y*.33-uT*.35)-.5)*2.);}`
          )
          .replace(
            '#include <opaque_fragment>',
            `float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.); outgoingLight+=(diffuseColor.rgb*1.1+vec3(.02,.022,.03))*rim*step(vMat.z,1.)${b ? '; outgoingLight+=diffuseColor.rgb*vec3(1.,.3,.2)*pow(rim,.5)*.35*(1.-worn)*step(vMat.x,.3)' : ''}; // light along the silhouette, and through living skin
#include <opaque_fragment>\n` + FOW
          );
    };
    if (b) {
      m.customProgramCacheKey = () => 'flesh' + (this.quality === 'high');
      b.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      b.depth.onBeforeCompile = s => {
        Object.assign(s.uniforms, { uT: this.uni.uT }, own);
        s.vertexShader = BONES + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=(skin()*vec4(position,1.)).xyz;');
      };
      b.depth.customProgramCacheKey = () => 'fleshDepth';
    }
    return m;
  }

  setQuality(q) {
    this.quality = localStorage.cfQuality = q;
    this.r.shadowMap.enabled = q !== 'low';
    this.rs = 1;
    if (this.sun) {
      this.sun.castShadow = q !== 'low';
      this.sun.shadow.mapSize.setScalar(q === 'high' ? 2048 : 1024);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    if (this.scene) { this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); this.composer(); }
    this.resize();
  }

  setRes(r) {
    this.res = localStorage.cfRes = r;
    this.rs = 1;
    this.resize();
  }

  // Device pixels per CSS pixel: auto follows the screen and adapts, a number is a fixed multiple of the screen's own resolution
  ratio() {
    const d = devicePixelRatio || 1, r = this.res === 'auto' ? Math.min(d, this.quality === 'low' ? 1 : 2) * this.rs : d * +this.res;
    return Math.min(r, Math.sqrt(16e6 / (innerWidth * innerHeight || 1)));
  }

  // Lower the internal resolution when the machine cannot keep up, raise it again when it can
  adapt(dt) {
    this.avg = (this.avg || .02) * .96 + Math.min(.1, dt) * .04;
    this.slow += dt;
    if (this.slow < 1.5 || this.res !== 'auto') return;
    const old = this.rs;
    const lo = Math.min(1, .75 / (devicePixelRatio || 1));
    if (this.avg > .037) this.rs = Math.max(lo, this.rs * Math.max(.75, Math.sqrt(.032 / this.avg)));
    else if (this.avg < .0185) this.rs = Math.min(1, this.rs + .05);
    this.slow = 0;
    if (old !== this.rs) { localStorage.cfRs = this.rs.toFixed(2); this.resize(); }
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    if (!w || !h) return;
    this.r.setPixelRatio(this.ratio());
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    if (this.comp) {
      this.comp.setPixelRatio(this.r.getPixelRatio());
      this.comp.setSize(w, h);
      const k = this.r.getPixelRatio() * (this.quality === 'high' ? .75 : .4);
      this.bloom.setSize(w * k, h * k);
    }
    if (this.pAdd) this.pAdd.mat.uniforms.uS.value = this.pSmoke.mat.uniforms.uS.value = h * this.r.getPixelRatio();
  }

  // ---------- scene for one match ----------
  load(sim, pl) {
    this.dispose();
    this.shExt = 0;
    this.sim = sim;
    this.pl = pl;
    const T = this.th = THEMES[sim.map.theme], S = this.scene = new THREE.Scene(), N = sim.N;
    S.background = new THREE.Color(T.fog).multiplyScalar(.5);
    S.fog = new THREE.Fog(T.fog, 42, 105);
    S.add(new THREE.HemisphereLight(T.sky, T.gnd, 1.5));
    const sun = this.sun = new THREE.DirectionalLight(T.sun, T.sunI);
    sun.castShadow = this.quality !== 'low';
    sun.shadow.mapSize.setScalar(this.quality === 'high' ? 2048 : 1024);
    sun.shadow.bias = -.0006;
    sun.shadow.normalBias = .04;
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 90 });
    S.add(sun, sun.target);
    const rim = new THREE.DirectionalLight(T.rim, 1.5);
    rim.position.set(-20, 14, -30);
    S.add(rim);
    this.batch = new Map();
    this.st = new Map();
    this.corpses = [];
    this.beams = [];
    this.marks = [];
    this.waves = [];
    this.scorch = [];
    this.fowv = new Float32Array(N * N);
    this.fowData = new Uint8Array(N * N * 4);
    const ft = this.fowTex = new THREE.DataTexture(this.fowData, N, N);
    ft.magFilter = ft.minFilter = THREE.LinearFilter;
    ft.needsUpdate = true;
    this.uni.tFow.value = ft;
    this.uni.uN.value = N;
    this.uni.uFow.value = 1;
    this.terrain();
    this.props();
    this.plants();
    this.pAdd = new Particles(S, 3500, true);
    this.pSmoke = new Particles(S, 2500, false);
    this.weather();
    const bg = new THREE.BoxGeometry(1, 1, 1);
    bg.translate(.5, 0, 0);
    this.beamMesh = new THREE.InstancedMesh(
      bg, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), 400
    );
    this.beamMesh.frustumCulled = false;
    this.beamMesh.setColorAt(0, col.set(0));
    S.add(this.beamMesh);
    const rg = new THREE.RingGeometry(.86, 1, 36);
    rg.rotateX(-Math.PI / 2);
    this.ringMesh = new THREE.InstancedMesh(
      rg, new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false, fog: false }), 300
    );
    this.ringMesh.frustumCulled = false;
    this.ringMesh.setColorAt(0, col.set(0));
    this.ringMesh.renderOrder = 2;
    S.add(this.ringMesh);
    const wg = new THREE.RingGeometry(.5, 1, 40, 3), wc = [];
    for (let i = 0; i < wg.attributes.position.count; i++) {
      const r = Math.hypot(wg.attributes.position.getX(i), wg.attributes.position.getY(i)), k = Math.max(0, 1 - Math.abs(r - .83) / .18);
      wc.push(k, k, k);
    }
    wg.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3));
    wg.rotateX(-Math.PI / 2);
    this.waveMesh = new THREE.InstancedMesh(
      wg,
      new THREE.MeshBasicMaterial({
        vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
      }),
      40
    );
    this.waveMesh.frustumCulled = false;
    this.waveMesh.setColorAt(0, col.set(0));
    this.waveMesh.renderOrder = 3;
    S.add(this.waveMesh);
    const sg = new THREE.RingGeometry(.001, 1, 28, 4), sc = [];
    for (let i = 0; i < sg.attributes.position.count; i++) {
      const r = Math.min(1, Math.hypot(sg.attributes.position.getX(i), sg.attributes.position.getY(i))),
        a = Math.atan2(sg.attributes.position.getY(i), sg.attributes.position.getX(i));
      sc.push(.02, .014, .01, Math.max(0, (1 - r) ** .8) * (.8 + .2 * Math.sin(a * 5 + r * 4)));
    }
    sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 4));
    sg.rotateX(-Math.PI / 2);
    this.scorchMesh = new THREE.InstancedMesh(
      sg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), 70
    );
    const lg = new THREE.RingGeometry(.001, 1, 24, 6), lc = [];
    for (let i = 0; i < lg.attributes.position.count; i++) {
      const r = Math.min(1, Math.hypot(lg.attributes.position.getX(i), lg.attributes.position.getY(i))), k = (1 - r) ** 2;
      lc.push(k, k, k);
    }
    lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
    lg.rotateX(-Math.PI / 2);
    this.glowMesh = new THREE.InstancedMesh(
      lg,
      new THREE.MeshBasicMaterial({
        vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
      }),
      60
    );
    this.glowMesh.frustumCulled = false;
    this.glowMesh.setColorAt(0, col.set(0));
    this.glowMesh.renderOrder = 2;
    S.add(this.glowMesh);
    this.glows = [];
    // depth is compared a little closer to the camera, so that bumps in the ground do not cut the mark up
    this.glowMesh.material.onBeforeCompile = this.scorchMesh.material.onBeforeCompile = p => {
      p.vertexShader = p.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvec4 sq = projectionMatrix * (mvPosition + vec4(0., 0., .45, 0.)); gl_Position.z = sq.z / sq.w * gl_Position.w;'
      );
    };
    { // the domes of the Aegis: light only where the edge turns away from the eye
      const m = new THREE.ShaderMaterial(
        {
          uniforms: this.uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: 'varying vec3 vN,vV,vP;void main(){vec4 w=instanceMatrix*vec4(position,1.);vP=position;vN=normalize(mat3(instanceMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
          fragmentShader: 'varying vec3 vN,vV,vP;uniform float uT;void main(){float f=pow(1.-abs(dot(normalize(vN),vV)),2.2),h=smoothstep(.86,1.,max(abs(sin(vP.x*9.+vP.y*5.)),abs(sin(vP.z*9.-vP.y*5.))))*.07;gl_FragColor=vec4(vec3(.3,.66,1.)*(f*.34+h*(.6+.4*sin(uT*2.+vP.y*6.))+.01),1.);}',
        }
      );
      this.dome = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, 0, Math.PI / 2), m, 24);
      this.dome.frustumCulled = false;
      this.dome.count = 0;
      this.dome.renderOrder = 4;
      S.add(this.dome);
    }
    this.scorchMesh.frustumCulled = false;
    this.scorchMesh.renderOrder = 1;
    S.add(this.scorchMesh);
    this.composer();
    this.updateFow(true);
    this.resize();
  }

  composer() {
    this.comp?.dispose();
    const S = this.scene,
      c = this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, {
        type: THREE.HalfFloatType, samples: this.quality === 'high' ? 4 : 0,
      }));
    c.addPass(new RenderPass(S, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .34, .5, 1);
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    if (this.quality !== 'high') c.addPass(new FXAAPass());
  }

  dispose() {
    if (!this.scene) return;
    this.scene.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !o.userData.keep) o.geometry.dispose();
    });
    this.scene = null;
  }

  terrain() {
    const { sim, th } = this, { map, N } = sim, K = 3, G = N * K + 1, pos = new Float32Array(G * G * 3),
      idx = new Uint32Array((G - 1) * (G - 1) * 6), R = rng(5), W = N + 1;
    const step = f => { f = Math.max(0, Math.min(1, (f - .18) / .64)); return f * f * (3 - 2 * f); };
    for (let j = 0, k = 0; j < G; j++) for (let i = 0; i < G; i++, k += 3) {
      const x = i / K, y = j / K, cx = Math.min(N - 1, Math.floor(x)), cy = Math.min(N - 1, Math.floor(y)), a = cy * W + cx, H = map.H;
      let h, ox = 0, oy = 0;
      if (Math.max(H[a], H[a + 1], H[a + W], H[a + W + 1]) - Math.min(H[a], H[a + 1], H[a + W], H[a + W + 1]) > .75) {
        const fx = step(x - cx), fy = step(y - cy);
        h = (H[a] * (1 - fx) + H[a + 1] * fx) * (1 - fy) + (H[a + W] * (1 - fx) + H[a + W + 1] * fx) * fy + (R() - .5) * .35;
        if (i % K && j % K) { ox = (R() - .5) * .22; oy = (R() - .5) * .22; }
      } else h = heightAt(map, x, y) + Math.sin(x * 1.3 + Math.sin(y * .9)) * .03 * (map.cliff[cy * N + cx] ? 1 : .7);
      pos[k] = x + ox;
      pos[k + 1] = h;
      pos[k + 2] = y + oy;
    }
    for (let j = 0, k = 0; j < G - 1; j++) for (let i = 0; i < G - 1; i++) {
      const a = j * G + i;
      idx[k++] = a;
      idx[k++] = a + G;
      idx[k++] = a + 1;
      idx[k++] = a + 1;
      idx[k++] = a + G;
      idx[k++] = a + G + 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 }), v = a => `vec3(${a.map(x => x.toFixed(3)).join()})`;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uni);
      s.vertexShader = 'varying vec3 vW;varying vec3 vN;\n'
        + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN=normal;');
      s.fragmentShader = 'varying vec3 vW;varying vec3 vN;uniform sampler2D tFow;uniform float uN,uT,uFow;\n' + NOISE
        + s.fragmentShader.replace(
            '#include <color_fragment>',
            `vec4 fw=texture2D(tFow,vW.xz/uN); float up=normalize(vN).y,n1=vn(vW*.35),n2=vn(vW*1.7),n3=vn(vW*7.),n4=vn(vW*19.);
          float fine=n3*.55+n4*.45; vec3 c=mix(${v(th.a)},${v(th.b)},smoothstep(.25,.8,n1*.55+n2*.45)); c*=.62+fine*.75;
          float cr=smoothstep(.03,.0,abs(vn(vW*2.6+n1*2.)-.5)*(.5+n3))*smoothstep(.5,.62,n1); c*=1.-cr*.28; c+=vec3(.05,.045,.04)*smoothstep(.72,.8,vn(vW*3.3+7.))*n4; // cracks, gravel
          ${sim.map.theme === 'aether' ? 'vec2 gd=abs(fract(vW.xz*.5)-.5);float pl=smoothstep(.47,.5,max(gd.x,gd.y))*step(.45,n1);c*=1.-pl*.5;' : ''}
          c*=.82+.12*vW.y/2.; vec3 rk=${v(th.cliff)}*(.45+vn(vec3(vW.x*1.4,vW.y*5.,vW.z*1.4))*.9+n4*.35); float st=smoothstep(.86,.62,up); c=mix(c,rk,st);
          float cm=smoothstep(.35,.62,fw.g+(n2-.5)*.45+(n3-.5)*.2); vec3 cc=mix(vec3(.17,.075,.085),vec3(.33,.16,.13),n3*n2*1.6)*.62+vec3(.03,.07,.01)*smoothstep(.62,.7,n2); c=mix(c,cc*(.6+fine*.7),cm*(1.-st));
          float ash=smoothstep(.1,.5,fw.a+(n2-.5)*.4+(n3-.5)*.2)*step(.004,fw.a); c=mix(c,vec3(.022,.02,.021)*(.5+fine*1.1)+vec3(.05)*smoothstep(.62,.8,n3)*n4,ash*(1.-st)*.92);
          vec2 b=min(vW.xz,uN-vW.xz); c*=smoothstep(0.,4.,min(b.x,b.y)); diffuseColor.rgb=c;`
          )
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.93-n4*.12,.42+n3*.3,cm*(1.-st));')
          .replace(
            '#include <normal_fragment_maps>',
            `vec3 dp=vec3(vn(vW*5.+vec3(.15,0,0))-vn(vW*5.),0.,vn(vW*5.+vec3(0,0,.15))-vn(vW*5.)); normal=normalize(normal-(viewMatrix*vec4(dp*(1.+cm*2.+st*2.),0.)).xyz);`
          )
          .replace(
            '#include <emissivemap_fragment>',
            `float vein=smoothstep(.035,.0,abs(n2-.5))*cm*(1.-st); totalEmissiveRadiance+=vec3(.25,.6,.05)*vein*(.5+.5*sin(uT*1.6+n1*12.));
          float hot=smoothstep(.05,.3,fw.a)*smoothstep(.95,.45,fw.a); totalEmissiveRadiance+=vec3(1.,.27,.05)*(1.-st)*smoothstep(.07,.0,abs(vn(vW*2.1+vec3(0.,uT*.05,0.))-.5))*(hot*1.3+ash*.12)*smoothstep(.36,.62,n2*.6+n1*.4)*(.6+.4*sin(uT*2.3+n1*20.)); // embers, brightest along the edge of the burnt ground
          totalEmissiveRadiance+=${v(th.abyss)}*smoothstep(-.6,-3.4,vW.y)*(.35+n2*.5);`
          )
          .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + FOW);
    };
    m.customProgramCacheKey = () => 'ground-' + sim.map.theme; // the theme is baked into the shader text
    const t = new THREE.Mesh(g, m);
    t.receiveShadow = true;
    this.scene.add(t);
    const ab = new THREE.Mesh(
      new THREE.PlaneGeometry(N * 1, N * 1),
      new THREE.ShaderMaterial(
        {
          uniforms: this.uni,
          vertexShader: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
          fragmentShader: `varying vec3 vW;uniform sampler2D tFow;uniform float uN,uT,uFow;${NOISE}void main(){float a=vn(vec3(vW.xz*.6,uT*.12)),b=vn(vec3(vW.xz*1.9+a*3.,uT*.2));float k=smoothstep(.35,.75,b*.6+a*.4);gl_FragColor=vec4(${v(th.abyss)}*(.08+k*k*2.2),1.);${FOW}}`,
        }
      )
    );
    ab.rotation.x = -Math.PI / 2;
    ab.position.set(N / 2, -3.3, N / 2);
    this.scene.add(ab);
  }

  props() {
    const s = this.sim, pre = 'p_' + s.map.theme;
    this.statics = s.map.props.map(p => ({
      m: pre + p.k, x: p.x, y: heightAt(s.map, p.x, p.y) - .05, z: p.y, a: p.a, s: p.big ? p.s : p.s * .38,
    }));
  }

  // Plants are only laid out again when the camera has moved on or something was eaten
  plants() {
    const m = this.unitMaterial(), own = m.onBeforeCompile;
    m.side = THREE.DoubleSide;
    m.customProgramCacheKey = () => 'plant';
    m.onBeforeCompile = s => {
      own(s);
      s.vertexShader = 'uniform float uT;\n'
        + s.vertexShader.replace(
          'vMat=aMat;',
          'float sw=sin(uT*1.4+instanceMatrix[3].x*.6+instanceMatrix[3].z*.9)+.5*sin(uT*3.1+instanceMatrix[3].x);transformed.x+=sw*position.y*.07;transformed.z+=sw*position.y*.04;vMat=aMat;'
        );
    };
    const cap = this.quality === 'low' ? 500 : 1100;
    this.bush = [0, 1].map(k => {
      const G = MODELS['bush' + k].geo(1)[0], g = new THREE.BufferGeometry();
      g.setIndex(G.index);
      for (const a in G.attributes) g.setAttribute(a, G.attributes[a]);
      const fx = new Float32Array(cap * 4);
      for (let i = 0; i < cap; i++) fx.set([999, 0, 0, i % 7 / 7], i * 4);
      g.setAttribute('iTeam', new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3));
      g.setAttribute('iFx', new THREE.InstancedBufferAttribute(fx, 4));
      const M = new THREE.InstancedMesh(g, m, cap);
      M.frustumCulled = false;
      M.receiveShadow = true;
      M.count = 0;
      this.scene.add(M);
      return M;
    });
    this.bushAt = '';
  }

  drawPlants() {
    const s = this.sim, N = s.N, L = this.look, z = this.zoom, key = `${L.x >> 2},${L.z >> 2},${z >> 2},${s.floraVer},${s.creepVer}`;
    if (key === this.bushAt) return;
    this.bushAt = key;
    const n = [0, 0], cap = this.bush[0].instanceMatrix.count,
      x0 = Math.max(0, Math.floor(L.x - z * 1.15 - 6)), x1 = Math.min(N, L.x + z * 1.15 + 6),
      y0 = Math.max(0, Math.floor(L.z - z * 1.35 - 6)), y1 = Math.min(N, L.z + z * .75 + 6);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const c = y * N + x;
      if (!s.flora[c]) continue;
      const k = s.creep[c] ? 1 : 0;
      if (n[k] >= cap) continue;
      const h = Math.abs(Math.sin(c * 12.9898) * 43758.5) % 1, g = h * 7.7 % 1, X = x + .2 + h * .6,
        Z = y + .2 + g * .6, sc = (k ? .85 : .8) + g * .6;
      tm.compose(tp.set(X, this.groundY(X, Z) - .03, Z), tq.setFromEuler(te.set(0, h * 6.28, 0)), ts.set(sc, sc * (.8 + h * .5), sc));
      this.bush[k].setMatrixAt(n[k]++, tm);
    }
    this.bush.forEach((b, k) => { b.count = n[k]; b.instanceMatrix.needsUpdate = true; });
  }

  weather() {
    const n = 500, p = new Float32Array(n * 3), R = rng(9);
    for (let i = 0; i < n * 3; i++) p[i] = R();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.wU = { uT: this.uni.uT, uC: { value: this.look }, uCol: { value: new THREE.Color(this.th.dust) } };
    const m = new THREE.Points(
      g,
      new THREE.ShaderMaterial(
        {
          uniforms: this.wU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: 'uniform float uT;uniform vec3 uC;varying float a;void main(){vec3 b=vec3(46.,13.,40.);vec3 q=position*b+vec3(uT*(.8+position.y),-uT*.35*(position.x-.6),sin(uT*.4+position.x*30.)*1.2);vec3 w=mod(q-uC,b)-b*.5+uC;w.y=mod(q.y,b.y)+.5;vec4 mv=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(30.+60.*position.z)/-mv.z*1.6;a=.35+.35*sin(uT*2.+position.x*60.);}',
          fragmentShader: 'uniform vec3 uCol;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uCol,a*smoothstep(.5,.0,d)*.7);}',
        }
      )
    );
    m.frustumCulled = false;
    this.scene.add(m);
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
    const px = this.scale * this.r.getPixelRatio(), top = { low: 0, mid: 2, high: 2 }[this.quality],
      want = Math.min(top, px > (this.quality === 'high' ? 40 : 62) ? 2 : px > 17 || this.quality === 'high' ? 1 : 0),
      L = [];
    for (const b of this.batch.values()) if (b.n) { b.want = want; L.push(b); }
    const cost = b => b.n * this.lodGeo(b, b.want).reduce((n, g) => n + g.attributes.position.count, 0);
    let sum = L.reduce((n, b) => n + cost(b), 0);
    const max = this.quality === 'high' ? 2e6 : 4.7e5;
    while (sum > max) {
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
      if (h) { h.rz += w * .07 * k; h.ry += Math.sin(u.t * 3.1) * .12 * k; }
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
    b.M.parts.forEach((p, i) => {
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
  frame(dt, alpha, ui) {
    const s = this.sim, T = (this.time += dt);
    this.alpha = alpha;
    this.uni.uT.value = T;
    this.fowT = (this.fowT || 0) + dt;
    if (this.fowT > .07) { this.fowT = 0; this.updateFow(); }
    this.zoom += (this.zoomT - this.zoom) * Math.min(1, dt * 9);
    this.shake = Math.max(0, this.shake - dt * 1.7);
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
    for (const b of this.batch.values()) b.n = 0;
    const near = (x, z, m = 5) =>
      Math.abs(x - L.x) < this.zoom * 1.15 + m && z > L.z - this.zoom * 1.35 - m && z < L.z + this.zoom * .75 + m;
    for (const p of this.statics) if (near(p.x, p.z)) {
      const b = this.model(p.m);
      this.put(b, this.solve(b, p.x, p.y, p.z, p.a, p.s), [.6, .5, .4]);
    }
    let rings = 0, domes = 0;
    const core = s.list.filter(b => b.kind === 'b' && b.def.id === 'r_hq' && !b.dead),
      ring = (x, y, z, r, c) => {
        if (rings >= 300) return;
        tm.makeScale(r, 1, r).setPosition(x, y + .07, z);
        this.ringMesh.setMatrixAt(rings, tm);
        this.ringMesh.setColorAt(rings++, col.set(c));
      };
    const u = this.u ||= {};
    for (const e of s.list) {
      if (e.dead) continue;
      const x = e.px === undefined ? e.x : e.px + (e.x - e.px) * alpha, z = e.py === undefined ? e.y : e.py + (e.y - e.py) * alpha;
      let st = this.st.get(e.id);
      if (!st) this.st.set(e.id, (st = {
        w: Math.random() * 6, mv: 0, sg: 0, yaw: e.ang || 0, y: null, seed: Math.random(), wk: 0, x, z, smoke: 0, born: T,
      }));
      const g = this.groundY(x, z);
      if (e.kind === 'n') {
        if (!this.shows(e) || !near(x, z) || e.cover) continue;
        const b = this.model(e.t);
        this.put(b, this.solve(b, x, g, z, st.seed * 6, e.t === 'ore' ? .75 + .45 * e.amt / e.max : 1), [.5, .5, .5]);
        if (e.t === 'gas' && this.lit(x, z) && Math.random() < dt * 4) this.pSmoke.add(
          x, g + .4, z, 0, .9, 0, 2.5, .5, 1.6, .5, .35, .8, .35
        );
        continue;
      }
      const air = e.def.air, ty = air ? Math.max(LV, g) + 3 : g;
      st.y = st.y === null ? ty : air ? st.y + (ty - st.y) * Math.min(1, dt * 3) : ty;
      const dx = x - st.x, dz = z - st.z, d = Math.min(1, Math.hypot(dx, dz));
      st.x = x;
      st.z = z;
      if (e.sel && !this.secret(e)) ring(
        x, g, z, e.r * 1.25 + .1, e.pl === this.pl ? 0x5dff6a : s.hostile(this.pl, e.pl) ? 0xff4a3a : 0xffd84a
      );
      if (!this.shows(e) || !near(x, z)) continue;
      if (e.kind === 'u') {
        st.w += d / Math.max(.6, e.scale);
        st.mv += ((e.move && d > .002 ? 1 : 0) - st.mv) * Math.min(1, dt * 9);
        let da = e.ang - st.yaw;
        while (da > Math.PI) da -= 6.2832;
        while (da < -Math.PI) da += 6.2832;
        st.yaw += da * Math.min(1, dt * 12);
        const pull = Math.max(-1.2, Math.min(1.2, da * 1.6)), kd = Math.min(.05, dt);
        st.sv = (st.sv || 0) + ((pull - (st.sw || 0)) * 70 - (st.sv || 0) * 7) * kd;
        st.sw = (st.sw || 0) + st.sv * kd;
        const go = (e.move ? 1 : 0) - st.mv;
        st.pv = (st.pv || 0) + ((go - (st.pi || 0)) * 60 - (st.pv || 0) * 6) * kd;
        st.pi = (st.pi || 0) + st.pv * kd;
        st.bank = (st.bank || 0) + ((air ? -da * .8 : 0) - (st.bank || 0)) * Math.min(1, dt * 5);
        st.sg = Math.max(0, Math.min(1, st.sg + (e.sieged ? dt : -dt) / 1.4));
        if (e.def.siege) {
          let ta = e.sieged ? (e.aim ?? st.yaw) - st.yaw - (st.tw || 0) : -(st.tw || 0);
          ta = Math.atan2(Math.sin(ta), Math.cos(ta));
          st.tw = (st.tw || 0) + ta * Math.min(1, dt * 6);
        }
      }
      if (st.jv) { // struck bodies swing back like on a spring
        const j = Math.min(.05, dt);
        st.jvx += (-st.jx * 170 - st.jvx * 13) * j;
        st.jvz += (-st.jz * 170 - st.jvz * 13) * j;
        st.jx += st.jvx * j;
        st.jz += st.jvz * j;
        st.jo = Math.max(0, (st.jo || 0) - j * 5);
        if (Math.abs(st.jx) + Math.abs(st.jz) + Math.abs(st.jvx) + Math.abs(st.jvz) < .01) {
          st.jv = 0;
          st.jx = st.jz = st.jvx = st.jvz = 0;
        }
      }
      st.fl = Math.max(0, (st.fl || 0) - dt * 3.2);
      const V = e.pl >= 0 ? s.players[e.pl].en.volt : 1;
      st.t = e.def.f === 'r' && e.kind === 'u' && V > .7 ? T : (st.t || st.seed * 20) + dt * V;
      /* the swarm shares one clock: every head turns at the same moment */
      const since = (s.tick + alpha - e.shotAt) * DT, busy = e.kind === 'b' ? (e.q.length ? 1 : 0) : s.tick - (e.work || -99) < 4 ? 1 : 0;
      st.wk += (busy - st.wk) * Math.min(1, dt * 6);
      const jet = b0Jet(e);
      if (jet) st.fire = Math.max(0, Math.min(1, (st.fire || 0) + (since < jet * 1.35 ? dt * 9 : -dt * 5)));
      // blown off its feet
      if (st.hv || st.hy) {
        st.hy = (st.hy || 0) + st.hv * dt;
        st.hv -= 17 * dt;
        if (st.hy <= 0) {
          if (st.hv < -3) this.pSmoke.add(x, g + .15, z, 0, .4, 0, .7, .3, 1.2, .3, .24, .19, .5);
          st.hy = st.hv = 0;
        }
      }
      Object.assign(u, {
        t: st.t, w: st.w, mv: st.mv, a: since, wk: st.wk, sg: st.sg, tw: st.tw, sway: st.sw, pitch: st.pi,
        jolt: (st.jo || 0) * (st.seed > .5 ? 1 : -1), aim: e.aim || 0, shots: e.shots || 0, fire: st.fire || 0, brace: e.brace > s.tick,
        hot: e.hot || 0, eat: s.tick - (e.ate ?? -99) < 14 ? 1 : 0,
        belt: (st.belt = (st.belt || 0) + dt * V * .22 * st.wk * (1 + (e.run?.n || 0) * .15)), dash: e.dash > s.tick, hp: e.hp / e.hpMax,
        open: e.open > s.tick,
        load: e.arm === undefined || e.arm === null
          ? 0
          : Math.max(0, Math.min(1, (s.tick - e.arm) / Math.max(1, (e.ab.sunfall || 0) - e.arm))),
        G: e.guns ? e.def.guns.map((w, i) => Math.max(0, w.cd - e.guns[i])) : null,
      });
      const b = this.model(skin(e.def.id, e.id)), age = T - st.born, C = FXCOL[e.def.f], org = e.def.f === 'm';
      let sc = e.scale, cut = 999;
      let hang = 0, asleep = 0; // robots and elites get their buildings from above
      if (e.kind === 'b' && e.prog < 1 && !org && (e.def.f === 'r' || e.def.f === 'e')) {
        const A = (s.tick + alpha - e.born) * DT, n = e.def.size;
        if (e.def.f === 'r') {
          const f = A / LANDING.shot;
          this.kit(e, x, g, z, f, n, Math.min(1, Math.max(0, A - LANDING.shot - .25) / 1.4));
          if (f < 1) { ring(x, g, z, n * .55 + (1 - f) * 1.6, 0xff3a20); continue; }
          cut = g + .1 + b.M.h * Math.max(0, (A - LANDING.shot - .8) / (e.def.t - LANDING.shot - .8)) * 1.05;
        } else {
          asleep = 1;
          hang = this.haul(e, b, x, g, z, A, n, dt);
          if (hang < 0) continue;
        }
        if (Math.random() < dt * 6 && this.lit(x, z)) {
          const a = Math.random() * 6.28, q = e.r * .9;
          this.pAdd.add(
            x + Math.cos(a) * q, e.def.f === 'r' ? cut : g + Math.random() * b.M.h, z + Math.sin(a) * q, 0, .8, 0, .5, .16, .02, ...C, 1
          );
        }
      } else if (e.kind === 'b' && e.prog < 1) {
        if (org) sc *= .25 + .75 * Math.sqrt(e.prog) + Math.sin(T * 5) * .012;
        else cut = g + .15 + b.M.h * e.prog * 1.05;
        if (Math.random() < dt * (e.uid ? 1.5 : 7) && this.lit(x, z)) {
          const a = Math.random() * 6.28, r = e.r * .9;
          this.pAdd.add(x + Math.cos(a) * r, org ? g + .3 : cut, z + Math.sin(a) * r, 0, .8, 0, .5, .16, .02, ...C, 1);
        }
      } else if (e.kind === 'u' && org && age < .4 && e.born > s.tick - 40) sc *= .3 + .7 * age / .4;
      const bk = e.kind === 'b' ? 0 : 1, jx = st.jx || 0, jz = st.jz || 0, ln = bk ? 1.15 : .22;
      // a thought runs out from the core through all bodies
      const mats = this.solve(
          b, x + jx * bk, st.y + hang + (st.hy || 0) + (e.leap ? Math.sin(Math.min(1, e.leap.t) * Math.PI) * 1.5 : 0), z + jz * bk, st.yaw,
          e.kind === 'u' ? sc * size(b.M) : sc, u, st.bank, jx * ln, jz * ln
        ),
        mind = e.def.f === 'r' && e.kind === 'u' && V > .7 && core.length
          ? core.reduce((m, c) => Math.max(
            m, c.pl === e.pl ? 1 - Math.abs(((T * 13 - Math.hypot(c.x - x, c.y - z)) % 70 + 70) % 70 - 3) / 3 : 0
          ), 0)
          : 0,
        hurt = Math.max(st.fl, Math.max(0, mind) * .1, Math.max(0, 1 - (s.tick + alpha - e.hurtAt) * .16) * .16);
      this.put(
        b, mats, this.teamCol(e.pl), cut, hurt + (e.stim > s.tick ? .12 : 0) + (e.lift ? .5 * Math.max(0, 1 - (e.lift - s.tick) / 44) : 0),
        asleep ? 5 : e.veil > s.tick && s.hidden(e) ? 4 : 0, e.def.f === 'r' ? 0 : st.seed
      );
      if (e.mark) {
        const m = e.mark, G = this.groundY(m.x, m.y), k = Math.max(0, (m.at - s.tick - alpha) / 60),
          X = m.x + Math.sin(T * 23) * .06, Z = m.y + Math.cos(T * 19) * .06;
        this.beam(x + Math.cos(e.aim) * 1.2, st.y + 1, z + Math.sin(e.aim) * 1.2, X, G + .05, Z, .018, [1, .06, .05], .05, 2);
        this.pAdd.add(X, G + .08, Z, 0, 0, 0, .06, .5, .3, 1, .1, .08, 1);
        ring(m.x, G, m.y, ABILITIES.strike.r * (.25 + .75 * k), 0xff3020);
        ring(m.x, G, m.y, ABILITIES.strike.r, 0x701510);
      }
      // smoke, damage fire, buffs
      if (!this.lit(x, z)) { st.jet = null; continue; }
      if (jet) this.flamer(b, mats, st, dt);
      if (st.burn > T && Math.random() < dt * 26) {
        const a = Math.random() * 6.28, r = Math.random() * e.r * .8;
        this.lick(x + Math.cos(a) * r, st.y + Math.random() * b.M.h * .7, z + Math.sin(a) * r, .7);
      }
      const M = b.M;
      if (M.smoke?.length && e.prog !== 0 && !(e.prog < 1)
          && (st.smoke += dt * (e.kind === 'b' ? 4.5 + st.wk * 4 : 3 + st.mv * 6 + (e.stim > s.tick ? 14 : 0))) > 1) {
        st.smoke = 0;
        const q = M.smoke[Math.floor(Math.random() * M.smoke.length)], c = Math.cos(st.yaw),
          n = Math.sin(st.yaw), X = q[0] * sc, Z = q[2] * sc;
        this.pSmoke.add(
          x + X * c - Z * n, st.y + q[1] * sc, z + X * n + Z * c, .35, 1.1, .1, e.kind === 'b' ? 3 : 1.1, q[3] * 1.2,
          q[3] * (e.kind === 'b' ? 5 : 3.5), .2, .18, .17, .5
        );
      }
      if (e.kind === 'b' && e.prog >= 1 && e.hp < e.hpMax * .55 && Math.random() < dt * 9 * (1.2 - e.hp / e.hpMax)) {
        const a = st.seed * 40 + Math.floor(T) * 2.4, r = e.r * .5;
        const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r;
        if (e.def.f === 's') this.pAdd.add(X, g + 1.1, Z, 0, 1.5, 0, .7, .6, .15, 1, .45, .1, .8);
        else this.pAdd.add(X, g + 1, Z, 0, .7, 0, .8, .3, .05, ...C, .9);
        this.pSmoke.add(X, g + 1.4, Z, .3, 1.4, 0, 2, .4, 1.6, .08, .07, .07, .6);
      }
      if (e.rot > s.tick - 12 && Math.random() < dt * 9) {
        const a = Math.random() * 6.28, r = e.r * 1.05;
        this.pAdd.add(
          x + Math.cos(a) * r, g + .2, z + Math.sin(a) * r, -Math.cos(a) * .4, .9, -Math.sin(a) * .4, 1, .2, .05, .5, 1, .2, .9
        );
      }
      if (V < .9 && e.def.f === 'r' && Math.random() < dt * 2.2) this.spark(x, st.y + b.M.h * .5, z, 3, C, 1.6, .09);
      if (e.def.eat && e.ate > s.tick - 12 && Math.random() < dt * 30) {
        const a = st.yaw + (Math.random() - .5), r = e.r * .9;
        this.pSmoke.add(
          x + Math.cos(a) * r, g + .3, z + Math.sin(a) * r, (Math.random() - .5) * 2 - Math.cos(a), 2 + Math.random() * 2,
          (Math.random() - .5) * 2 - Math.sin(a), .6, .14, .1, .2, .24, .09, 1, 8, .3
        );
      }
      if (e.blind > s.tick && Math.random() < dt * 9) this.pSmoke.add(
        x + (Math.random() - .5) * e.r, st.y + b.M.h * .75, z + (Math.random() - .5) * e.r, 0, .15, 0, .9, .35, .8, .42, .4, .26, .5
      );
      if (e.brace > s.tick && Math.random() < dt * 6) this.pAdd.add(x, st.y + .5, z, 0, .2, 0, .35, e.r * 2.6, e.r * 2, ...C, .35);
      // the links of the swarm
      if (e.def.f === 'r' && e.kind === 'u' && V > .7 && e.id % 4 === (s.tick >> 3) % 4 && Math.random() < dt * 9) {
        const o = s.near(e.x, e.y, 3.4, o => o.kind === 'u' && o.def.f === 'r' && o.pl === e.pl && o !== e)[0];
        if (o) {
          const q = this.posOf(o);
          this.beam(x, st.y + b.M.h * .7, z, q[0], q[1] + (MODELS[o.def.id]?.h || 1) * .7, q[2], .016, [1, .05, .02], .28, .55);
        }
      }
      if (e.def.aura && domes < 24) {
        const r = e.def.aura * (1 + Math.sin(T * 2 + st.seed * 6) * .012);
        tm.makeScale(r, r * .72, r).setPosition(x, g, z);
        this.dome.setMatrixAt(domes++, tm);
      }
      if (e.lift) {
        this.beam(x, g, z, x, g + 12, z, .3 + e.r * .6, [.3, .62, 1], .06, .7);
        if (Math.random() < dt * 50) {
          const a = Math.random() * 6.28;
          this.pAdd.add(x + Math.cos(a) * e.r, g + .1, z + Math.sin(a) * e.r, 0, 5, 0, .7, .16, .04, .5, .8, 1, 1);
        }
      }
      if (e.stun > s.tick && Math.random() < dt * 14) this.spark(
        x + (Math.random() - .5) * e.r, st.y + b.M.h * Math.random(), z + (Math.random() - .5) * e.r, 2, [.5, .8, 1], 1.4, .1
      );
      if (e.dash > s.tick) this.pSmoke.add(x, g + .2, z, 0, .4, 0, .8, .8, 2, .3, .25, .2, .4);
      if (e.snare > s.tick && Math.random() < dt * 9) this.pAdd.add(
        x + (Math.random() - .5), st.y + .2, z + (Math.random() - .5), 0, .3, 0, .4, .22, .05, 1, .7, .3, 1
      );
      if (e.slow > s.tick && Math.random() < dt * 5) this.pSmoke.add(x, st.y + .5, z, 0, .4, 0, .8, .3, .7, .3, .6, .1, .4);
      if (e.kind === 'u' && e.def.id === 's_worker' && busy && Math.random() < dt * 14
          && (e.q[0]?.t === 'repair' || e.q[0]?.t === 'salvage')) {
        const f = e.r + .5;
        for (let i = 0; i < 3; i++) this.pAdd.add(
          x + Math.cos(st.yaw) * f, st.y + .5, z + Math.sin(st.yaw) * f, (Math.random() - .5) * 3, 2 + Math.random() * 2,
          (Math.random() - .5) * 3, .4, .1, .02, 1, .8, .4, 1, 9
        );
      }
      if (e.kind === 'u' && e.load) {
        const o = e.load[0] ? [.6, .4, 1] : [.4, .85, 1];
        if (Math.random() < dt * 12) this.pAdd.add(
          x + Math.cos(st.yaw) * .35, st.y + .5, z + Math.sin(st.yaw) * .35, 0, .1, 0, .35, .3, .12, ...o, .8
        );
      }
    }
    this.dome.count = domes;
    this.dome.instanceMatrix.needsUpdate = true;
    this.drawDrops(near, ring);
    this.drawNukes(dt, ring);
    this.drawPlants();
    this.drawRemains(dt, near, ui);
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
    if (ui?.aim) ring(ui.aim.x, this.groundY(ui.aim.x, ui.aim.y), ui.aim.y, ui.aim.r, 0x88ccff);
    for (const m of this.marks) { m.t += dt; ring(m.x, this.groundY(m.x, m.y), m.y, .75 * (1 - m.t / .45) + .1, m.c); }
    this.marks = this.marks.filter(m => m.t < .45);
    for (const m of s.markers || []) ring(m.x, this.groundY(m.x, m.y), m.y, m.r * (.96 + Math.sin(T * 3) * .04), m.c || 0xffc040);
    this.ringMesh.count = rings;
    this.ringMesh.instanceMatrix.needsUpdate = this.ringMesh.instanceColor.needsUpdate = true;
    let wn = 0;
    for (const w of this.waves) {
      w.t += dt;
      const k = w.t / w.d;
      if (k >= 1 || wn >= 40) continue;
      const r = w.r * (1 - (1 - k) ** 3), i = (1 - k) ** 1.5 * w.i;
      tm.makeScale(r, 1, r).setPosition(w.x, w.y, w.z);
      this.waveMesh.setMatrixAt(wn, tm);
      this.waveMesh.setColorAt(wn++, col.setRGB(w.c[0] * i, w.c[1] * i, w.c[2] * i));
    }
    this.waves = this.waves.filter(w => w.t < w.d);
    this.waveMesh.count = wn;
    this.waveMesh.instanceMatrix.needsUpdate = this.waveMesh.instanceColor.needsUpdate = true;
    this.pickLods();
    for (const b of this.batch.values()) {
      for (const m of b.meshes) { m.count = b.n; m.instanceMatrix.needsUpdate = true; }
      b.team.needsUpdate = b.fx.needsUpdate = true;
    }
    let n = 0;
    for (const b of this.beams) {
      b.t += dt;
      const k = 1 - b.t / b.d;
      if (k <= 0 || n >= 400) continue;
      const dx = b.x1 - b.x0, dy = b.y1 - b.y0, dz = b.z1 - b.z0, len = Math.hypot(dx, dy, dz) || .01;
      tq.setFromUnitVectors(ts.set(1, 0, 0), tp.set(dx / len, dy / len, dz / len));
      const w = b.w * (.4 + .6 * k);
      tm.compose(tp.set(b.x0, b.y0, b.z0), tq, ts.set(len, w, w));
      this.beamMesh.setMatrixAt(n, tm);
      this.beamMesh.setColorAt(n++, col.setRGB(b.c[0] * k * b.i, b.c[1] * k * b.i, b.c[2] * k * b.i));
    }
    this.beams = this.beams.filter(b => b.t < b.d);
    this.beamMesh.count = n;
    this.beamMesh.instanceMatrix.needsUpdate = this.beamMesh.instanceColor.needsUpdate = true;
    this.adapt(dt);
    this.pAdd.step(dt);
    this.pSmoke.step(dt);
    if (this.quality === 'low') this.r.render(this.scene, this.cam); else this.comp.render(dt);
    if (this.st.size > s.list.length + 200) for (const k of this.st.keys()) if (!s.byId.has(k)) this.st.delete(k);
  }

  // ---------- fire ----------
  lick(x, y, z, s, A = this.pAdd) {
    const h = Math.random();
    A.add(
      x, y, z, (Math.random() - .5) * .5, 1.2 + Math.random(), (Math.random() - .5) * .5, .3 + Math.random() * .3, s * .75, s * .12, 1,
      .34 + h * .3, .05 + h * .08, .75, -1.5
    );
    if (A === this.pAdd && h < .22) this.pSmoke.add(x, y + .4, z, .2, 1.3, 0, 1.1, s * .4, s * 1.4, .07, .06, .055, .45);
  }

  // The flamethrower. The jet leaves the nozzle of the posed model, so it follows every step and turn; fuel already in the air keeps its
  // course and trails behind.
  flamer(b, mats, st, dt, A = this.pAdd) {
    const [part, nx, ny, nz] = b.M.nozzle,
      m = mats[(b.noz ??= b.M.parts.findIndex(p => p.n === part))],
      R = Math.random, p = new V3(nx, ny, nz).applyMatrix4(m), d = new V3(1, 0, 0).transformDirection(m),
      q = st.jet || { p, d }, f = st.fire || 0, main = A === this.pAdd;
    st.jet = { p, d };
    // pilot light
    if (R() < dt * 40) A.add(p.x, p.y, p.z, d.x, .3, d.z, .1, .2, .05, .35, .55, 1, .8);
    if (f < .05 || !dt) return;
    const len = Math.max(2.3, st.jl || 2.7) * (.55 + .45 * f), drop = main ? (st.jy ?? -.15) : -.05, n = Math.min(44, 400 * dt * f) + R();
    for (let i = 1; i < n; i++) { // spread over the time since the last picture, so that the jet has no gaps at low frame rates
      const k = R(), x = q.p.x + (p.x - q.p.x) * k, y = q.p.y + (p.y - q.p.y) * k,
        z = q.p.z + (p.z - q.p.z) * k, dx = q.d.x + (d.x - q.d.x) * k, dz = q.d.z + (d.z - q.d.z) * k,
        h = R(), life = .12 + h * .34, v = len / .3 * (1.25 - h * .35), w = .07 + h * .34,
        back = (1 - k) * dt;
      const X = (dx + (R() - .5) * w) * v, Y = (drop + (R() - .5) * w * .8) * v, Z = (dz + (R() - .5) * w) * v;
      if (back > life * .8) continue;
      if (h < .22) A.add(x + X * back, y + Y * back, z + Z * back, X, Y, Z, life * .9, .2, .5, 1, .72, .32, .55, 0, 1);
      else A.add(
        x + X * back, y + Y * back, z + Z * back, X, Y, Z, life, .26, .75 + h * 1.15, 1, .46 - h * .27, .09 - h * .07, .42, -7 * h, 2.2
      );
    }
    A.add(p.x, p.y, p.z, d.x * 2, 0, d.z * 2, .06, .55, .3, 1, .8, .45, .8);
    if (!main) return;
    const ex = p.x + d.x * len * .92, ez = p.z + d.z * len * .92, G = this.groundY(ex, ez);
    this.glow(p.x + d.x * len * .7, p.z + d.z * len * .7, 3.2, [1, .36, .08], (.42 + R() * .12) * f, .01);
    if (R() < dt * 30 * f) this.lick(ex + (R() - .5) * 1.3, G + .1, ez + (R() - .5) * 1.3, .8);
    if (R() < dt * 16 * f) this.pSmoke.add(ex, G + .7, ez, d.x * 1.5, 1.6, d.z * 1.5, 1.3, .4, 1.7, .06, .052, .05, .5);
    if (R() < dt * 14 * f) A.add(
      ex, G + .4, ez, d.x * 2 + (R() - .5) * 2, 2 + R() * 2, d.z * 2 + (R() - .5) * 2, .9, .07, .02, 1, .6, .2, 1, 1
    );
    if (R() < dt * 2.5 * f) this.burnt(ex, ez, .7 + R() * .4);
  }

  // Scorched ground. It stays for a while, so a battlefield shows where the shells came down.
  burnt(x, z, r) {
    const y = this.groundY(x, z);
    if (Math.max(...[[r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => Math.abs(this.groundY(x + a * .7, z + b * .7) - y))) > .25) return;
    const o = this.scorch.find(s => Math.hypot(s.x - x, s.z - z) < Math.max(s.r, r) * .6);
    if (o) {
      o.r = Math.min(2.2, Math.max(o.r, r) + .06);
      o.t = 0;
      return;
    }
    this.scorch.push({ x, y, z, r, a: Math.random() * 6.28, t: 0 });
    if (this.scorch.length > 70) this.scorch.shift();
  }

  // Firelight on the ground
  glow(x, z, r, c, i, d) { if (this.glows.length < 60) this.glows.push({ x, z, r, c, i, d, t: 0 }); }
  drawScorch(dt) {
    let g = 0;
    for (const l of this.glows) {
      const k = l.i * (1 - l.t / l.d) ** 2;
      tm.makeScale(l.r, 1, l.r).setPosition(l.x, this.groundY(l.x, l.z) + .06, l.z);
      this.glowMesh.setMatrixAt(g, tm);
      this.glowMesh.setColorAt(g++, col.setRGB(l.c[0] * k, l.c[1] * k, l.c[2] * k));
      l.t += dt;
    }
    this.glows = this.glows.filter(l => l.t < l.d);
    this.glowMesh.count = g;
    this.glowMesh.instanceMatrix.needsUpdate = this.glowMesh.instanceColor.needsUpdate = true;
    let n = 0;
    for (const s of this.scorch) {
      s.t += dt;
      if (!this.lit(s.x, s.z)) continue;
      const r = s.r * Math.min(1, s.t * 12 + .3, (32 - s.t) / 6);
      tm.compose(tp.set(s.x, s.y + .045, s.z), tq.setFromEuler(te.set(0, s.a, 0)), ts.set(r, 1, r));
      this.scorchMesh.setMatrixAt(n++, tm);
    }
    this.scorch = this.scorch.filter(s => s.t < 32);
    this.scorchMesh.count = n;
    this.scorchMesh.instanceMatrix.needsUpdate = true;
  }

  // The dead: giants stagger and burst, airships crash, flesh is thrown and collapses in one piece, machines fly apart
  drawCorpses(dt, near) {
    const about = (c, ox, oy, oz, lean, spin, sx = 1, sy = 1) => { // moves the whole pose around the feet
      tq.setFromAxisAngle(ts.set(c.dz, 0, -c.dx), lean);
      if (spin) tq.multiply(tq2.setFromAxisAngle(ts.set(0, 1, 0), spin));
      tm2.makeTranslation(-c.x, -c.y, -c.z);
      return tm.compose(tp.set(c.x + ox, c.y + oy, c.z + oz), tq, ts.set(sx, sy, sx)).multiply(tm2);
    };
    for (const c of this.corpses) {
      c.t += dt;
      const b = this.model(c.m), out = b.mats, vis = near(c.x, c.z);
      if (c.t < c.hold) {
        const k = c.t / c.hold, sh = Math.sin(this.time * 67) * .025 * (1 + k), run = c.drop ? k * c.hold * 1.6 : 0;
        about(c, c.fx * run + sh, -c.drop * k * k, c.fz * run, (c.drop ? .35 : .16) * k + sh, c.drop ? k * k * c.roll : 0);
        if (vis) {
          c.rest.forEach((m, i) => out[i].multiplyMatrices(tm, m));
          this.put(b, out, c.c, 999, .06 + .1 * Math.abs(Math.sin(c.t * 21)), 0, .3);
        }
        if (vis && Math.random() < dt * 9) {
          const x = c.x + c.fx * run + (Math.random() - .5) * c.r * 1.6,
            z = c.z + c.fz * run + (Math.random() - .5) * c.r * 1.6,
            y = c.y - c.drop * k * k + Math.random() * c.h * .7;
          if (c.flesh) this.gore(x, y, z, 8, 0, 0, 3); else this.boom(x, y, z, .5, FXCOL[c.f] || FXCOL.x);
        }
        continue;
      }
      if (c.hold && !c.blown) { // the end of the giant
        c.blown = 1;
        const run = c.drop ? c.hold * 1.6 : 0;
        about(c, c.fx * run, -c.drop, c.fz * run, c.drop ? .35 : .16, c.drop ? c.roll : 0);
        for (const m of c.rest) m.premultiply(tm);
        c.x += c.fx * run;
        c.z += c.fz * run;
        c.y -= c.drop;
        const g = this.groundY(c.x, c.z);
        if (c.flesh) {
          this.gore(c.x, c.y + c.h * .4, c.z, 40, c.dx, c.dz, 5);
          this.dust(c.x, g, c.z, 2.6);
          this.wave(c.x, g, c.z, 3.6, [.5, .4, .3], .5, .5);
          this.shakeAt(c.x, c.z, .55);
        } else {
          this.boom(c.x, g + .4, c.z, 2.3, FXCOL[c.f] || FXCOL.x);
          this.dust(c.x, g, c.z, 3);
          this.shakeAt(c.x, c.z, .75);
          c.parts = this.debris(c, 1.5);
        }
        if (!c.flesh) this.burnt(c.x, c.z, 1.7);
        this.onCrash?.(c.x, c.z, c.flesh, c.f);
      }
      const t = c.t - c.hold;
      if (!vis) continue;
      if (c.burn && t < 1.8 && Math.random() < dt * 30) {
        const k = c.flesh ? Math.min(1, t * 2.2) * c.far : 0;
        this.lick(
          c.x + c.dx * k + (Math.random() - .5) * c.r * 1.5, this.groundY(c.x, c.z) + .2 + Math.random() * .3,
          c.z + c.dz * k + (Math.random() - .5) * c.r * 1.5, .7
        );
      }
      if (c.flesh) {
        const f = Math.min(1, t * 2.4), k = 1 - (1 - f) ** 3, end = Math.max(0, t - c.d + 1.4) / 1.4,
          fly = Math.min(1, t * 2.2), far = c.far * (1 - (1 - fly) ** 2), x = c.x + c.dx * far,
          z = c.z + c.dz * far, low = this.groundY(x, z) - c.y,
          y = Math.max(low, (c.air ? 0 : low * fly) - (c.air ? 6 * t * t : 0)) + Math.sin(fly * Math.PI) * c.far * .4;
        if (c.man) about(c, c.dx * far, y + .1 * k - end * .45, c.dz * far, 1.5 * f * f * (1.25 - .25 * f), c.far * k * .4);
        // people fall over
        else about(c, c.dx * far, y - end * .35, c.dz * far, c.roll * k, c.far * k, 1 + .28 * k, 1 - .62 * k - .2 * end);
        c.rest.forEach((m, i) => out[i].multiplyMatrices(tm, m));
        this.put(b, out, c.c, 999, Math.max(0, .3 - t), 0, .3);
        continue;
      }
      c.parts ||= this.debris(c, 1);
      c.parts.forEach((p, i) => {
        p.vy -= 13 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const fl = this.groundY(p.x, p.z) + .12;
        if (p.y < fl && p.vy < 0) {
          p.y = fl;
          p.vy *= -.3;
          p.vx *= .55;
          p.vz *= .55;
          p.w *= .4;
        }
        p.a += p.w * dt;
        const sink = Math.max(0, t - c.d + 1) * .9;
        tm.compose(tp.set(p.x, p.y - sink, p.z), tq.setFromAxisAngle(p.ax, p.a).multiply(p.q), p.s);
        out[i].copy(tm);
      });
      this.put(b, out, c.c, 999, Math.max(0, .4 - t), 0, 0);
    }
    this.corpses = this.corpses.filter(c => c.t < c.d + c.hold);
  }

  // Loose parts, thrown away from the killer
  debris(c, k) {
    const R = Math.random;
    return c.rest.map(m => {
      const p = {
        q: new THREE.Quaternion(), s: new V3(), ax: new V3(R() - .5, R() - .5, R() - .5).normalize(), a: 0, w: (R() - .5) * 14 * k,
      };
      m.decompose(tp, p.q, p.s);
      const v = 2.6 * k * R(), a = R() * 6.28, d = c.pw * (1 + R() * 2.6);
      return Object.assign(p, {
        x: tp.x, y: tp.y, z: tp.z, vx: Math.cos(a) * v + c.dx * d, vy: (2 + R() * 4) * k + c.pw * R() * 2, vz: Math.sin(a) * v + c.dz * d,
      });
    });
  }

  drawProj(alpha) {
    for (const p of this.sim.proj) {
      if (p.done || !this.lit(p.x, p.y)) continue;
      const dx = p.tx - p.x, dy = p.ty - p.y, L = Math.hypot(dx, dy) || 1,
        s = Math.min(L, p.w.v * DT * alpha), x = p.x + dx / L * s, z = p.y + dy / L * s,
        tot = Math.hypot(p.tx - p.x0, p.ty - p.y0) || 1, k = Math.max(0, Math.min(1, 1 - (L - s) / tot)),
        fx = p.w.fx;
      const y0 = this.groundY(p.x0, p.y0) + (p.a0 ? 3.4 : .7 + p.big * .8),
        y1 = this.groundY(p.tx, p.ty) + (p.air ? 3.4 : .6),
        arc = fx === 'shell' ? 3.2 : fx === 'glob' ? 4.2 : fx === 'acid' ? 1.1 : fx === 'spore' ? .7 : 0,
        y = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * arc;
      const X = dx / L, Z = dy / L, dyy = (y1 - y0) / tot;
      if (p.wait > 0) continue;
      if (fx === 'harpoon') {
        this.beam(x - X * .8, y - dyy * .8, z - Z * .8, x, y, z, .09, [1, .75, .4], .05, 1.2);
        this.pSmoke.add(x - X, y, z - Z, 0, .1, 0, .5, .12, .35, .5, .45, .4, .4);
      } else if (fx === 'cannon' || fx === 'shell') {
        this.pAdd.add(x, y, z, 0, 0, 0, .07, fx === 'shell' ? 1.1 : .55, .4, 1, .6, .2, 1);
        this.pSmoke.add(x, y, z, 0, .2, 0, .7, .18, .6, .25, .22, .2, .5);
      } else if (fx === 'acid') {
        this.pAdd.add(x, y, z, 0, 0, 0, .07, .45, .35, .6, 1, .2, 1);
        if (Math.random() < .5) this.pAdd.add(x, y, z, 0, -.5, 0, .4, .16, .03, .5, .9, .1, .8, 4);
      } else if (fx === 'glob') {
        this.pAdd.add(x, y, z, 0, 0, 0, .08, 1.15, .9, .5, 1, .16, 1);
        for (let i = 0; i < 2; i++) this.pAdd.add(
          x, y, z, (Math.random() - .5) * 1.5, -.5, (Math.random() - .5) * 1.5, .5, .26, .04, .5, .9, .1, .9, 5
        );
      } else if (fx === 'plasma') {
        this.pAdd.add(x, y, z, 0, 0, 0, .06, .75, .5, .4, .75, 1, 1);
        this.pAdd.add(x - X * .4, y, z - Z * .4, 0, 0, 0, .18, .45, .1, .25, .5, 1, .8);
        this.beam(x - X * .8, y - dyy * .8, z - Z * .8, x, y, z, .1, [.3, .65, 1], .06, 1.3);
      } else if (fx === 'rocket') {
        const q = Math.sin(k * Math.PI) * (p.side || 0) * .8, up = Math.sin(k * Math.PI) * (p.a0 ? .3 : 1.6),
          rx = x - Z * q, rz = z + X * q, ry = y + up, R = Math.random;
        this.beam(rx - X * .45, ry - dyy * .45, rz - Z * .45, rx, ry, rz, .11, [.5, .45, .42], .05, 1.1);
        this.pAdd.add(rx - X * .5, ry, rz - Z * .5, -X * 3, 0, -Z * 3, .09, .55, .15, 1, .55, .2, 1);
        this.pSmoke.add(rx - X * .6, ry, rz - Z * .6, (R() - .5) * .4, .25, (R() - .5) * .4, .9, .16, .75, .42, .4, .39, .55);
      } else if (fx === 'spore') this.pAdd.add(x, y, z, 0, 0, 0, .25, .4, .1, .7, 1, .3, .7);
      else this.pAdd.add(x, y, z, 0, 0, 0, .06, .55, .4, 1, .4, .2, 1);
    }
  }

  // Robots: the foundry in orbit fires a kit at the marked spot. f: how far it has fallen, open: how far its plates have folded out
  kit(e, x, g, z, f, n, open) {
    const b = this.model('r_kit'), R = Math.random, u = this.kitU ||= { t: 0, w: 0, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0 };
    u.open = open;
    if (f < 1) {
      const k = 1 - f, X = x - k * 16, Y = g + k * 46, Z = z - k * 9;
      this.put(b, this.solve(b, X, Y, Z, 0, n * .8, u, .1, .28, .16), this.teamCol(e.pl), 999, .35 * f);
      for (let i = 0; i < 4; i++) {
        const q = R() * 3;
        this.pAdd.add(X - q * .34, Y + q, Z - q * .2, (R() - .5) * 1.5, 1, (R() - .5) * 1.5, .3, n * .75, .3, 1, .42 + R() * .3, .12, .9);
      }
      this.pAdd.add(X, Y - .3, Z, 0, 0, 0, .08, n * 1.3, n, 1, .75, .45, 1);
      this.pSmoke.add(X - .8, Y + 2.2, Z - .5, (R() - .5), .4, (R() - .5), 1.8, n * .3, n * .9, .22, .2, .2, .45);
      return;
    }
    const sink = Math.max(0, e.prog - .8) * 5;
    if (sink < 1) this.put(
      b, this.solve(b, x, g - .1 - sink * n * .7, z, 0, n * .92, u), this.teamCol(e.pl), 999, Math.max(0, .5 - open * .5)
    );
  }

  // Elites: a cruiser carries the module in, lets it down on light and leaves. Returns the height at which the module hangs, or -1 while it
  // is not in sight
  haul(e, b, x, g, z, A, n, dt) {
    const S = this.model('e_haul'), a = 2.2 + (e.id % 5) * .35, c = Math.cos(a), q = Math.sin(a),
      top = b.M.h * (n > 3 ? 1 : 1) + 2.4, sc = .55 + n * .32, in1 = 2.1, low = LANDING.lower, go = low + .5;
    let d = 0, y = top, h = 0;
    if (A < in1) {
      const k = 1 - A / in1;
      d = -k * k * 44;
      y = top + k * k * 15;
      h = 1;
    } else if (A > go) {
      const k = A - go;
      d = k * k * 7;
      y = top + k * k * 2.6;
    }
    if (A < go + 3) {
      this.put(
        S,
        this.solve(
          S, x + c * d, g + y, z + q * d, a, sc, { t: this.time, w: 0, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0 }, 0,
          c * (A < in1 ? .1 : 0), q * (A < in1 ? .1 : 0)
        ),
        this.teamCol(e.pl)
      );
      for (const w of [-1, 1]) if (Math.random() < dt * 40) this.pAdd.add(
        x + c * (d - 1.9 * sc) - q * w * .92 * sc, g + y + .25 * sc, z + q * (d - 1.9 * sc) + c * w * .92 * sc, -c * 5, 0, -q * 5, .3,
        sc * .8, .1, .4, .75, 1, .9
      );
    }
    if (A >= low) return 0;
    const k = Math.max(0, (A - in1) / (low - in1)), up = (1 - k * k * (3 - 2 * k)) * 2.1;
    if (h) return -1;
    for (const w of [-1, 1]) for (const v of [-1, 1]) if (Math.random() < dt * 30) this.beam(
      x + c * v * sc - q * w * .77 * sc, g + top - .36 * sc, z + q * v * sc + c * w * .77 * sc, x + (c * v - q * w) * n * .42, g + up + .2,
      z + (q * v + c * w) * n * .42, .05, [.35, .7, 1], .1, 1
    );
    return up;
  }

  // The atomic bomb: out of the silo, out of sight, and down on the mark. The mark is visible to everybody, fog or not
  drawNukes(dt, ring) {
    const s = this.sim, R = Math.random, T = this.time, still = this.nukeU ||= { t: 0 };
    for (const n of s.nukes) {
      const a = (s.tick + this.alpha - n.t0) * DT, left = (n.at - s.tick - this.alpha) * DT,
        g = this.groundY(n.x, n.y), g0 = this.groundY(n.x0, n.y0),
        p = .5 + .5 * Math.sin(T * (left < 3 ? 16 : 7));
      ring(n.x, g, n.y, n.r, p > .5 ? 0xff3a20 : 0x7a1408);
      ring(n.x, g, n.y, n.r * Math.max(.02, left / ABILITIES.sunfall.t), 0xffb040);
      for (let i = 0; i < 3; i++) ring(
        n.x + Math.cos(T + i * 2.094) * n.r * .5, g, n.y + Math.sin(T + i * 2.094) * n.r * .5, .35, 0xff3a20
      );
      const b = this.model('r_nuke'), c = this.teamCol(n.pl), see = this.lit(n.x0, n.y0);
      if (a < 5) {
        const y = g0 + .35 + 1.5 * Math.max(0, a - .7) ** 2.7, k = Math.min(1, a / .7);
        if (y < g0 + 70 && see) {
          this.put(b, this.solve(b, n.x0 + (R() - .5) * .03 * k, y, n.y0, a * .4, 1, still), c, 999, 0);
          this.pAdd.add(n.x0, y - .1, n.y0, 0, -4, 0, .12, 2.2 * k, .8, 1, .72, .35, 1);
          for (let i = 0; i < 4; i++) this.pAdd.add(
            n.x0 + (R() - .5) * .3, y - R() * 1.2, n.y0 + (R() - .5) * .3, (R() - .5), -5, (R() - .5), .3, .9, .2, 1, .45 + R() * .3, .12,
            .9
          );
          for (let i = 0; i < 3; i++) {
            const w = R() * 6.28, v = a < 2 ? 3 + R() * 3 : .6;
            this.pSmoke.add(
              n.x0, Math.max(g0 + .3, y - 1), n.y0, Math.cos(w) * v, .5, Math.sin(w) * v, 2 + R() * 1.4, .7, 2.8, .5, .47, .44, .55, 0, 1.4
            );
          }
          if (a < 2.5) { this.glow(n.x0, n.y0, 8, [1, .5, .18], .5, .08); this.shakeAt(n.x0, n.y0, .22 * k); }
        }
      }
      if (left < 1.5) {
        const y = g + left * 42, x = n.x - left * 7;
        this.put(b, this.solve(b, x, y + 2.2, n.y, 0, 1.25, still, Math.PI, .16, 0), c, 999, .1);
        for (let i = 0; i < 5; i++) {
          const q = R() * 5;
          this.pAdd.add(x - q * .16, y + 2 + q, n.y, (R() - .5), 2, (R() - .5), .35, 1.1, .2, 1, .5 + R() * .3, .15, .9);
        }
        this.pSmoke.add(x, y + 4, n.y, (R() - .5) * .4, .3, (R() - .5) * .4, 2.4, .6, 1.8, .4, .38, .36, .5);
      }
    }
    // the cloud: a stem that sucks up the ground, and a cap that rolls outwards
    for (const m of this.mush ||= []) {
      m.t += dt;
      const k = m.t / m.d, h = 1.5 + 9 * (1 - (1 - Math.min(1, k * 1.6)) ** 2.4),
        n = Math.ceil(dt * 230 * Math.max(0, 1 - k * 1.15)), hot = Math.max(0, 1 - m.t / 3.4),
        cap = 1.6 + 4.6 * Math.min(1, k * 1.8) ** .65;
      for (let i = 0; i < n; i++) {
        const a = R() * 6.28, C = Math.cos(a), S = Math.sin(a), c = .022 + R() * .035;
        if (i % 3 === 0) {
          const y = R() * h * .9, w = .9 + 1.4 * (1 - y / h) ** 3 + R() * .5, e = hot * (1 - y / h) * .5;
          this.pSmoke.add(
            m.x + C * w, m.g + y, m.y + S * w, -C * .5, 2.8, -S * .5, 1.3 + R(), 1.6, 2.8, c * 1.3 + e * .5, c + e * .17, c * .8 + e * .03,
            .85, 0, .5
          );
        } else {
          const w = cap * (.5 + R() * .5), out = w / cap - .5, e = hot * (1 - out) * .8 * R();
          this.pSmoke.add(
            m.x + C * w, m.g + h + (R() - .35) * 2, m.y + S * w, C * 1.5, .7 - out * 4, S * 1.5, 1.6 + R() * 1.5, 2.4, 4.6,
            c * 1.4 + e * .75, c + e * .24, c * .75 + e * .04, .88, 0, .6
          );
        }
        if (hot > .06 && i % 2) {
          const w = cap * .75 * R();
          this.pAdd.add(
            m.x + C * w, m.g + h + R() * 1.2 - .3, m.y + S * w, C * .8, 1.4, S * .8, .5 + hot * .4, 1.4 + 2.4 * hot, .6, 1, .34 + hot * .2,
            .06, .5 * hot + .1
          );
        }
      }
      if (hot > 0) this.glow(m.x, m.y, 13 * hot + 3, [1, .4, .1], .5 * hot, .1);
    }
    this.mush = this.mush.filter(m => m.t < m.d);
    this.flash = Math.max(0, (this.flash || 0) - dt * (this.flash > .5 ? 2.6 : .7));
    this.r.toneMappingExposure = 1.25 * (1 + (this.flash || 0) ** 1.6 * 5);
  }

  // From orbit: a pod on a tail of fire, or a ship that sinks through the clouds
  drawDrops(near, ring) {
    const s = this.sim, R = Math.random;
    for (const d of s.drops) {
      if (!near(d.x, d.y, 9)) continue;
      const D = DEF[d.def], g = this.groundY(d.x, d.y), k = Math.max(0, (d.at - s.tick - this.alpha) / 40),
        y = D.air ? Math.max(LV, g) + 3 + k * k * 22 : g + k ** 1.3 * 30, x = d.x - (D.air ? 0 : k * 5),
        b = this.model(D.air ? d.def : 'e_pod');
      ring(d.x, g, d.y, D.r + .35 + k * 1.2, 0x7ccfff);
      this.put(
        b,
        this.solve(b, x, y, d.y, d.ang ?? 1, D.air ? size(b.M) : .85 + D.r * .5, {
          t: this.time, w: 0, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0,
        }),
        this.teamCol(d.pl)
      );
      if (D.air) { this.pAdd.add(d.x, y - .6, d.y, 0, -4, 0, .3, D.r * 1.5, .3, .35, .7, 1, .35); continue; }
      this.pAdd.add(x, y - .2, d.y, 0, 0, 0, .1, 1.5, .9, 1, .62, .28, 1);
      for (let i = 0; i < 2; i++) this.pAdd.add(
        x - (R() * .5), y + .5 + R() * 1.2, d.y + (R() - .5) * .3, (R() - .5) * .8, 1, (R() - .5) * .8, .35, .8, .2, 1, .45 + R() * .3, .15,
        .8
      );
      this.pSmoke.add(x - .3, y + 1.2, d.y, (R() - .5) * .5, .4, (R() - .5) * .5, 1, .4, 1.4, .3, .28, .27, .4);
    }
  }

  // The dead: flesh lies in heaps, machines stand burnt out where they stopped
  drawRemains(dt, near, ui) {
    const s = this.sim, R = Math.random, A = this.pAdd;
    if (!s.remains.length) return;
    const still = this.stillU ||= { t: 2, w: .4, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0 };
    for (const r of s.remains) {
      if (!near(r.x, r.y) || !(this.lit(r.x, r.y) || r.seen)) continue;
      r.seen = this.lit(r.x, r.y) || r.seen;
      const g = this.groundY(r.x, r.y), age = (s.tick - r.born) * DT,
        left = Math.min(1, (r.end - s.tick) / 40), sink = r.sink > s.tick - 11;
      if (r.mech) {
        // first the explosion, then the wreck
        if (age < 1.2 && r.end < Infinity) continue;
        const b = this.model(r.def), up = r.fix, v = r.v / r.max, h = r.id * 2.4 % 1, big = DEF[r.def].r,
          lie = big < .5 ? 1.25 + h * .3 : big < .95 ? .5 + h * .3 : .14 + h * .1;
        this.put(
          b,
          this.solve(
            b, r.x, g + (big < .5 ? .1 : big < .95 ? -.12 : -.18) * (1 - up) - (1 - up) * (1 - v) * .5 - (1 - left) * 1.2, r.y, r.ang || 0,
            size(b.M), still, (1 - up) * lie * (h > .5 ? 1 : -1), (1 - up) * .12
          ),
          [.25, .2, .17], 999, 0, 1
        );
        if (up) this.put(
          b, this.solve(b, r.x, g, r.y, r.ang || 0, size(b.M) * 1.02, still), this.teamCol(this.pl), g + .1 + b.M.h * 1.15 * up
        );
        if (R() < dt * (age < 25 ? 5 : .6)) this.pSmoke.add(
          r.x + (R() - .5) * .6, g + b.M.h * .5, r.y + (R() - .5) * .6, .3, 1.1, 0, 1.9, .3, 1.5, .07, .065, .06, .45
        );
        if (R() < dt * .7) this.spark(r.x + (R() - .5), g + .5, r.y + (R() - .5), 3, [1, .6, .3], 2, .08);
      } else {
        const b = this.model('meat'), k = Math.min(1, age / 1.4) * left * (.35 + .65 * r.v / r.max),
          sc = (.6 + Math.min(1.5, Math.sqrt(r.max) * .13)) * k;
        this.put(b, this.solve(b, r.x, g - (1 - r.v / r.max) * .12, r.y, r.id * 2.4, sc), [.6, .5, .4], 999, 0, 0, r.id % 7 / 7);
      }
      if (sink && R() < dt * 9) {
        const a = R() * 6.28, d = .3 + R() * .5;
        A.add(
          r.x + Math.cos(a) * d, g + .5 + R() * .4, r.y + Math.sin(a) * d, -Math.cos(a) * d, -.7, -Math.sin(a) * d, .7, .2, .05, .6, 1, .25,
          1
        );
      }
    }
  }

  drawZones(dt) {
    const T = this.time, A = this.pAdd, R = Math.random;
    for (const z of this.sim.zones) {
      if (z.k === 'strike' || z.k === 'sunfall' || !this.lit(z.x, z.y)) continue;
      const g = this.groundY(z.x, z.y),
        pt = () => { const a = R() * 6.28, r = Math.sqrt(R()) * z.r; return [z.x + Math.cos(a) * r, z.y + Math.sin(a) * r]; };
      if (z.k === 'lance') { // first the fleet takes aim, then it burns
        const wait = z.from - this.sim.tick;
        if (wait > 0) {
          for (let i = 0; i < 3; i++) {
            const a = T * 3 + i * 2.094, r = z.r * (.2 + wait / 30 * 2);
            this.beam(
              z.x + Math.cos(a) * r, g + 14, z.y + Math.sin(a) * r, z.x + Math.cos(a) * r * .6, g + .1, z.y + Math.sin(a) * r * .6, .05,
              [.3, .7, 1], .06, 1.6
            );
          }
          continue;
        }
        this.beam(z.x, g, z.y, z.x, g + 20, z.y, z.r * (1.1 + Math.sin(T * 40) * .08), [.25, .55, 1], .06, 1);
        this.beam(z.x, g, z.y, z.x, g + 20, z.y, z.r * .5, [.8, .92, 1], .06, 1.4);
        this.glow(z.x, z.y, z.r * 4, [.4, .7, 1], .3, .1);
        this.shakeAt(z.x, z.y, .3);
        for (let i = 0; i < 4; i++) {
          const [x, y] = pt();
          A.add(x, g + .2, y, (x - z.x) * 2, 2 + R() * 4, (y - z.y) * 2, .5, .5, .1, .6, .85, 1, 1, 6);
        }
        if (R() < .4) { const [x, y] = pt(); this.pSmoke.add(x, g + .3, y, (x - z.x), 1.5, (y - z.y), 1.6, .6, 2.4, .2, .19, .19, .5); }
        if (R() < .15) this.burnt(z.x + (R() - .5) * z.r, z.y + (R() - .5) * z.r, 1.4);
        continue;
      }
      if (z.k === 'spores') {
        if (R() < dt * 45) { const [x, y] = pt(); this.pSmoke.add(x, g + .3, y, .2, .5, 0, 1.6, .5, 1.7, .1, .2, .03, .4); }
        if (R() < dt * 30) { const [x, y] = pt(); A.add(x, g + R() * 1.5, y, 0, .5, 0, .9, .12, .02, .7, 1, .3, 1); }
      } else if (z.k === 'fallout') {
        if (R() < dt * 50) { const [x, y] = pt(); this.pSmoke.add(x, g + 2.5 + R() * 2, y, .3, -.7, .1, 2.2, .09, .07, .55, .53, .48, .8); }
        if (R() < dt * 26) { const [x, y] = pt(); A.add(x, g + .2 + R() * .8, y, 0, .3, 0, 1.4, .2, .05, .75, 1, .25, .7); }
        if (R() < dt * 9) { const [x, y] = pt(); this.pSmoke.add(x, g + .3, y, .2, .3, 0, 2.4, 1, 2.8, .34, .36, .2, .22); }
      } else if (z.k === 'pool') {
        if (R() < dt * 40) { const [x, y] = pt(); A.add(x, g + .1, y, 0, .25, 0, .8, .5, .15, .35, .8, .08, .6); }
        if (R() < dt * 16) { const [x, y] = pt(); this.pSmoke.add(x, g + .2, y, 0, .7, 0, 1.2, .3, 1, .3, .45, .1, .3); }
      } else if (z.k === 'barrage') {
        if (R() < dt * 16) {
          const [x, y] = pt(), a = R() * 6.28;
          for (let i = 0; i < 7; i++) this.pSmoke.add(
            x + Math.cos(a) * i * .4, g + .5 + i * .75, y + Math.sin(a) * i * .4, 0, .2, 0, .7 + i * .06, .2, .6, .45, .42, .4, .5
          );
          this.beam(x + Math.cos(a) * 1.6, g + 3.4, y + Math.sin(a) * 1.6, x, g + .2, y, .07, [1, .5, .2], .12, 1.8);
          this.boom(x, g + .2, y, 1, [1, .5, .12]);
        }
      } else if (z.k === 'bombs' && R() < dt * 15) { const [x, y] = pt(); this.boom(x, g + .2, y, 1, [1, .5, .12]); }
    }
  }

  // ---------- effects ----------
  beam(x0, y0, z0, x1, y1, z1, w, c, d = .15, i = 2) {
    if (this.beams.length < 400) this.beams.push({ x0, y0, z0, x1, y1, z1, w, c, d, i, t: 0 });
  }

  spark(x, y, z, n, c, v = 3, sz = .13) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, s = v * (.4 + Math.random());
      this.pAdd.add(x, y, z, Math.cos(a) * s, Math.random() * v, Math.sin(a) * s, .25 + Math.random() * .35, sz, .02, ...c, 1, 9);
    }
  }

  boom(x, y, z, r, c, smoke = [.12, .1, .09]) {
    this.pAdd.add(x, y + r * .3, z, 0, 0, 0, .16, r * 3.4, r * 1.2, 1, .9, .7, .9);
    for (let i = 0; i < 5 + r * 5; i++) {
      const a = Math.random() * 6.28, s = r * (.6 + Math.random() * 1.8);
      this.pAdd.add(
        x, y + .2, z, Math.cos(a) * s, .8 + Math.random() * r * 1.6, Math.sin(a) * s, .28 + Math.random() * .38, r * .75, r * 1.25, c[0],
        c[1] * (.55 + Math.random() * .5), c[2], .4, -1.5, 2.2
      );
    }
    this.glow(x, z, r * 3.2, c, .32, .22 + r * .1);
    if (r > .9) this.wave(x, y, z, r * 2.3, c, .38, .6);
    for (let i = 0; i < 3 + r * 3; i++) {
      const a = Math.random() * 6.28, s = r * Math.random();
      this.pSmoke.add(
        x + Math.cos(a) * s * .4, y + .4, z + Math.sin(a) * s * .4, Math.cos(a) * s * .6, .7 + Math.random(), Math.sin(a) * s * .6,
        1.2 + Math.random(), r * .7, r * 2, ...smoke, .55
      );
    }
    this.spark(x, y + .2, z, 6 + r * 6, c, 3 + r * 1.5);
    if (r > .9) this.shakeAt(x, z, r * .22);
  }

  // Pressure wave running over the ground
  wave(x, y, z, r, c, d = .4, i = 1) { this.waves.push({ x, y: Math.max(y, this.groundY(x, z) + .15), z, r, c, d, i, t: 0 }); }
  dust(x, y, z, r) {
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * 6.283 + Math.random() * .3, v = r * (1.6 + Math.random());
      this.pSmoke.add(
        x + Math.cos(a) * .4, y + .2, z + Math.sin(a) * .4, Math.cos(a) * v, .35, Math.sin(a) * v, .7 + Math.random() * .6, r * .16,
        r * .55, .3, .24, .19, .5, 0, 2.4
      );
    }
  }

  gore(x, y, z, n, dx, dz, v = 3, acid = true) {
    if (!acid) n = Math.ceil(n * .4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, q = v * (.3 + Math.random()), X = Math.cos(a) * q * .55 + dx * q,
        Z = Math.sin(a) * q * .55 + dz * q, Y = (.4 + Math.random()) * v * .7;
      if (i % 4 || !acid) this.pSmoke.add(
        x, y, z, X, Y, Z, .35 + Math.random() * .4, .1 + Math.random() * .14, .05, .3, .03, .045, 1, 11, .3
      );
      else this.pAdd.add(x, y, z, X, Y, Z, .35 + Math.random() * .3, .16, .03, .5, .9, .15, .8, 11, .3);
    }
  }

  // Pushes a body; k = speed of the push
  shove(st, dx, dz, k) {
    if (!st) return;
    if (!st.jv) { st.jx = st.jz = st.jvx = st.jvz = 0; st.jv = 1; }
    st.jvx += dx * k;
    st.jvz += dz * k;
    const l = Math.hypot(st.jvx, st.jvz);
    if (l > 10) { st.jvx *= 10 / l; st.jvz *= 10 / l; }
  }

  // A hit lands: the body gives way, and what comes out depends on what it is made of
  struck(h) {
    const s = this.sim, e = s.byId.get(h.id), st = e && this.st.get(h.id);
    if (!st || !this.lit(e.x, e.y)) return;
    let dx = e.x - h.x, dz = e.y - h.y, l = Math.hypot(dx, dz);
    if (l < .35) {
      const b = s.byId.get(h.by);
      if (b) {
        dx = e.x - b.x;
        dz = e.y - b.y;
        l = Math.hypot(dx, dz);
      }
    }
    if (l < .05) {
      const a = Math.random() * 6.28;
      dx = Math.cos(a);
      dz = Math.sin(a);
      l = 1;
    }
    dx /= l;
    dz /= l;
    const big = h.fx === 'shell', fire = h.fx === 'flame', T = this.time;
    let k = Math.min(1, h.d / e.hpMax * 2.9);
    if (big) k = Math.max(k, .55);
    st.hx = dx;
    st.hz = dz;
    st.hk = fire ? k * .4 : big ? k * 1.8 : k * 1.2;
    st.hT = T;
    {
      if (!fire) this.shove(st, dx, dz, (.8 + k * 8.5) * (big ? 1.5 : 1));
      st.jo = Math.min(.6, Math.max(st.jo || 0, .06 + k * .6));
      // a shell throws light bodies into the air
      if (big && e.kind === 'u' && !e.def.air && !e.sieged && e.r < 1) st.hv = Math.max(
        st.hv || 0, (2.2 + 2.4 * Math.random()) / (.55 + e.r)
      );
    }
    if (fire) st.burn = T + 1.3;
    st.fl = Math.max(st.fl || 0, fire ? .12 : .14 + k * .45);
    if (T - (st.fxT ?? -9) < .07) return;
    st.fxT = T;
    const x = e.x - dx * e.r * .6, z = e.y - dz * e.r * .6, y = st.y + (MODELS[e.def.id]?.h || 1) * .45, n = Math.round(2 + k * 13);
    if (fire) return;
    if (MODELS[skin(e.def.id, e.id)]?.org) this.gore(x, y, z, n + 2, dx, dz, 2 + k * 3, e.def.f === 'm');
    else if (e.def.f === 'r') {
      this.spark(x, y, z, n, [1, .6, .35], 2.2 + k * 3, .1);
      for (let i = 0; i < n * .5; i++) this.pSmoke.add(
        x, y, z, dx * 2 + (Math.random() - .5) * 4, 1 + Math.random() * 3, dz * 2 + (Math.random() - .5) * 4, .45, .1, .07, .1, .1, .11, 1,
        11, .3
      );
    }
    // splinters of steel
    else {
      this.spark(x, y, z, n, [1, .65, .25], 2.4 + k * 3, .1);
      if (k > .2) for (let i = 0; i < 2 + k * 4; i++) this.pSmoke.add(
        x, y, z, dx * 2 + (Math.random() - .5) * 3, 1.5 + Math.random() * 2, dz * 2 + (Math.random() - .5) * 3, .5, .13, .1, .1, .09, .08,
        1, 11, .3
      );
    }
  }

  mark(x, y, c) { this.marks.push({ x, y, c, t: 0 }); }
  event(e) {
    const s = this.sim, c = FXCOL;
    if (e.t === 'shot') {
      if (!this.lit(e.x, e.y) && !this.lit(e.tx, e.ty)) return;
      const u = s.byId.get(e.id), to = s.byId.get(e.to), M = u && MODELS[u.def.id],
        st = u && this.st.get(e.id), a = Math.atan2(e.ty - e.y, e.tx - e.x), k = u?.scale || 1;
      const mz = (e.mz && e.mz.map(n => n * (M.grow || 1)))
          || (u?.def.id === 's_tur'
            ? [1, 1.4, 0]
            : u?.def.id === 'r_tur' ? [.35, 1.7, .42]
            : u?.sieged ? M.siegeMuzzle
            : M?.muzzle || [.4, (M?.h || 1) * .6, 0]), side = M?.side ? (Math.random() < .5 ? -1 : 1) : 1,
        ox = mz[0] * k * (M?.side ? Math.random() * 2 - .8 : 1), oz = mz[2] * side * k;
      const x = e.x + ox * Math.cos(a) - oz * Math.sin(a), z = e.y + ox * Math.sin(a) + oz * Math.cos(a),
        y = (st?.y ?? this.groundY(e.x, e.y)) + mz[1] * k, tr = to?.r || .4, ts2 = to && this.st.get(e.to),
        _k = st && KICK[e.fx]
          && this.shove(st, -Math.cos(a), -Math.sin(a), KICK[e.fx] * (e.mz ? .15 : e.fx === 'rivet' || u.def.air ? .6 : 1)),
        Y = (ts2?.y ?? this.groundY(e.tx, e.ty)) + (to ? (MODELS[to.def.id]?.h || 1) * .45 : .5),
        j = () => (Math.random() - .5) * tr,
        X = e.tx + j(), Z = e.ty + j();
      switch (e.fx) {
        case 'rivet':
        case 'broadside':
          this.pAdd.add(x, y, z, 0, 0, 0, .07, .6, .2, 1, .7, .3, 1);
          this.beam(x, y, z, X, Y, Z, .035, [1, .7, .35], .07, 1.8);
          this.spark(X, Y, Z, 2, [1, .7, .3], 2, .09);
          if (e.fx === 'broadside') this.pSmoke.add(x, y, z, Math.random() - .5, .3, Math.random() - .5, .8, .2, .7, .3, .28, .26, .4);
          break;
        // see flamer()
        case 'flame':
          if (e.mz) {
            const R = Math.random, l = Math.hypot(e.tx - x, e.ty - z) || 1, cx = (e.tx - x) / l, cz = (e.ty - z) / l;
            for (let i = 0; i < 26; i++) {
              const q = R(), v = (l + 1) / .3 * (1.1 - q * .4);
              this.pAdd.add(
                x + cx * q * .5, y, z + cz * q * .5, cx * v + (R() - .5) * v * .16, (Y - y) / .35 + (R() - .5),
                cz * v + (R() - .5) * v * .16, .2 + q * .25, .3, 1.1, 1, .5 - q * .25, .09, .55, -4, 2
              );
            }
            this.glow(x + cx * l * .7, z + cz * l * .7, 3, [1, .36, .08], .4, .25);
            this.lick(e.tx, this.groundY(e.tx, e.ty) + .1, e.ty, .9);
            break;
          }
          if (st) {
            const l = Math.max(1.4, Math.hypot(e.tx - x, e.ty - z) + tr * .4);
            st.jl = l;
            st.jy = Math.max(-.6, Math.min(.3, (Y - y) / l));
          }
          break;
        case 'cannon':
        case 'shell': {
          const b = e.fx === 'shell' ? 1.6 : 1;
          this.pAdd.add(x, y, z, 0, 0, 0, .1, 1.4 * b, .5, 1, .75, .4, 1);
          for (let i = 0; i < 6 * b; i++) this.pSmoke.add(
            x, y, z, Math.cos(a) * (1 + Math.random() * 2), .4, Math.sin(a) * (1 + Math.random() * 2), .9, .25 * b, .9 * b, .35, .32, .3, .5
          );
          if (b > 1) { // the great gun: a tongue of fire, two jets of smoke out of the muzzle brake, and the ground jumps
            const C = Math.cos(a), N = Math.sin(a), G = this.groundY(e.x, e.y), R = Math.random;
            this.shakeAt(x, z, .4);
            this.pAdd.add(x, y, z, 0, 0, 0, .09, 5.5, 3, 1, .85, .6, 1);
            this.glow(x, z, 7, [1, .45, .14], .6, .22);
            for (let i = 0; i < 16; i++) {
              const v = 4 + R() * 11;
              this.pAdd.add(
                x, y, z, C * v + (R() - .5) * 2.4, v * .42 + (R() - .5) * 2, N * v + (R() - .5) * 2.4, .1 + R() * .16, .9, .25, 1,
                .55 + R() * .25, .15, .9, 0, 3
              );
            }
            for (const q of [-1, 1]) for (let i = 0; i < 6; i++) {
              const v = 2 + R() * 4;
              this.pSmoke.add(
                x, y, z, -N * v * q + C * v * .3, .3 + R() * .5, C * v * q + N * v * .3, .8 + R() * .7, .35, 1.6, .42, .38, .34, .6, 0, 2.6
              );
            }
            for (let i = 0; i < 6; i++) this.pSmoke.add(
              x + C * .4, y, z + N * .4, C * (1 + R() * 3), .5, N * (1 + R() * 3), 1.3 + R(), .5, 2.1, .4, .36, .33, .5, 0, 1.4
            );
            this.dust(e.x, G, e.y, 2.3);
            this.wave(e.x, G, e.y, 3.4, [.55, .4, .25], .4, .7);
            this.spark(x, y, z, 10, [1, .7, .3], 5, .11);
          }
          break;
        }
        case 'harpoon': this.pSmoke.add(x, y, z, Math.cos(a), .4, Math.sin(a), .6, .3, .8, .6, .58, .55, .5); break;
        case 'claw':
        case 'melee':
          this.spark(X, Y, Z, 3, to?.def.f === 's' ? [1, .7, .3] : to?.def.f === 'r' ? [.5, .8, 1] : [.6, .9, .2], 2, .1);
          break;
        case 'saw': this.spark(X, Y, Z, 4, to && MODELS[to.def.id]?.org ? [.6, .9, .2] : [1, .8, .5], 3.4, .1); break;
        case 'laser':
          this.beam(x, y, z, X, Y, Z, .1, [1, .02, .01], .15, 1);
          this.beam(x, y, z, X, Y, Z, .028, [1, .3, .2], .12, 1.1);
          this.pAdd.add(x, y, z, 0, 0, 0, .09, .8, .2, 1, .25, .1, 1);
          this.pAdd.add(X, Y, Z, 0, 0, 0, .16, .9, .2, 1, .35, .15, 1);
          this.spark(X, Y, Z, 4, [1, .45, .2], 2.6, .09);
          break;
        case 'plasma': this.pAdd.add(x, y, z, 0, 0, 0, .1, 1.1, .3, .45, .78, 1, 1); this.glow(x, z, 2, [.4, .7, 1], .25, .12); break;
        case 'rail': {
          this.beam(x, y, z, X, Y, Z, .05, [.75, .9, 1], .5, 1.6);
          this.beam(x, y, z, X, Y, Z, .16, [.2, .45, 1], .3, .8);
          const n = 14;
          for (let i = 1; i < n; i++) {
            const q = i / n, w = i * 1.3;
            this.pAdd.add(
              x + (X - x) * q + Math.cos(w) * .16, y + (Y - y) * q + Math.sin(w) * .16, z + (Z - z) * q, 0, .1, 0, .5, .18, .05, .5, .8, 1,
              .9
            );
          }
          this.pAdd.add(x, y, z, 0, 0, 0, .14, 1.8, .4, .7, .9, 1, 1);
          this.boom(X, Y - .2, Z, .5, c.e, [.14, .15, .18]);
          break;
        }
        case 'ebeam':
          this.beam(x, y, z, X, Y, Z, .09, [.25, .6, 1], .32, 1.1);
          this.beam(x, y, z, X, Y, Z, .03, [.8, .95, 1], .28, 1.3);
          this.pAdd.add(X, Y, Z, 0, 0, 0, .25, 1.2, .3, .5, .8, 1, 1);
          this.spark(X, Y, Z, 6, [.6, .85, 1], 3, .1);
          break;
        case 'nova':
          this.beam(x, y, z, X, Y, Z, .42, [.2, .5, 1], .55, 1);
          this.beam(x, y, z, X, Y, Z, .14, [.85, .95, 1], .45, 1.5);
          this.pAdd.add(x, y, z, 0, 0, 0, .3, 4, 1, .5, .8, 1, 1);
          this.boom(X, Y - .3, Z, 1.8, c.e, [.14, .15, .18]);
          this.wave(X, this.groundY(e.tx, e.ty), Z, 3.4, [.4, .75, 1], .5, 1);
          this.shakeAt(X, Z, .5);
          if (!e.tair) this.burnt(e.tx, e.ty, 1.6);
          break;
        case 'rocket': {
          const R = Math.random;
          this.pAdd.add(x, y, z, 0, 0, 0, .12, 1.5, .5, 1, .6, .25, 1);
          this.glow(x, z, 3.4, [1, .42, .14], .4, .25);
          for (let i = 0; i < 9; i++) this.pSmoke.add(
            x, y, z, -Math.cos(a) * (1 + R() * 3) + (R() - .5), .3 + R() * .6, -Math.sin(a) * (1 + R() * 3) + (R() - .5), .8 + R() * .5,
            .22, 1.1, .45, .42, .4, .5, 0, 2
          );
          break;
        }
        case 'glob':
        case 'acid':
          if (e.mz) {
            const R = Math.random;
            for (let i = 0; i < 12; i++) this.pSmoke.add(
              x, y, z, Math.cos(a) * (2 + R() * 4) + (R() - .5) * 2, 1.5 + R() * 2.5, Math.sin(a) * (2 + R() * 4) + (R() - .5) * 2,
              .5 + R() * .3, .16, .08, .5, .85, .12, 1, 11, .4
            );
            this.pAdd.add(x, y, z, 0, .5, 0, .2, .7, .2, .6, 1, .2, .8);
          }
          break;
        case 'lash': {
          let px = x, py = y, pz = z;
          for (let i = 1; i <= 7; i++) {
            const q = i / 7, w = Math.sin(q * Math.PI), nx = x + (X - x) * q - Math.sin(a) * w * .5,
              ny = y + (Y - y) * q + w * .9, nz = z + (Z - z) * q + Math.cos(a) * w * .5;
            this.beam(px, py, pz, nx, ny, nz, .13 * (1.2 - q), [.34, .16, .42], .26, .8);
            px = nx;
            py = ny;
            pz = nz;
          }
          this.dust(e.tx, this.groundY(e.tx, e.ty), e.ty, .7);
          this.spark(X, Y, Z, 6, [.8, .6, .9], 3, .1);
          break;
        }
        case 'mind': this.psi(x, y, z, X, Y, Z, .05); this.pAdd.add(X, Y, Z, 0, 0, 0, .35, .4, 1.5, .7, .35, 1, .9); break;
        case 'smash':
          this.pSmoke.add(X, this.groundY(e.tx, e.ty) + .2, Z, 0, .5, 0, .8, .6, 1.8, .3, .25, .2, .5);
          this.spark(X, Y, Z, 10, [1, .8, .5], 4);
          this.wave(X, this.groundY(e.tx, e.ty), Z, 1.9, [.45, .35, .25], .3, .7);
          this.shakeAt(X, Z, .26);
          break;
        case 'beam': {
          const h = Math.min(1, e.hot / 7), C = [1, .03 + h * .5, .01 + h * .34];
          this.beam(x, y, z, e.tx, Y, e.ty, .05 + h * .08, C, .55, .95 + h * .7);
          this.pAdd.add(e.tx, Y, e.ty, 0, 0, 0, .3, .8 + h * 1.2, .3, ...C, 1);
          this.pAdd.add(x, y, z, 0, 0, 0, .3, .7 + h * .4, .3, ...C, 1);
          if (h > .4) this.spark(X, Y, Z, 3 + h * 5, C, 3, .1);
          break;
        }
      }
    } else if (e.t === 'hit') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y) + (e.air ? 3.4 : .5);
      if (e.fx === 'shell') { // earth and fire go up, the pressure wave runs out, and a black crater stays
        const G = g - .5, R = Math.random;
        this.pAdd.add(e.x, G + 1.5, e.y, 0, 0, 0, .09, 5.5, 4, 1, .8, .5, .8);
        this.glow(e.x, e.y, 9, [1, .42, .12], .55, .5);
        this.boom(e.x, G + .2, e.y, 2.2, c.s);
        this.dust(e.x, G, e.y, 2.9);
        this.wave(e.x, G, e.y, 4.6, [1, .8, .5], .3, 1);
        this.shakeAt(e.x, e.y, .6);
        this.burnt(e.x, e.y, 1.7);
        for (let i = 0; i < 26; i++) {
          const a = R() * 6.28, v = R() * 3.4;
          this.pSmoke.add(
            e.x, G + .2, e.y, Math.cos(a) * v, 4 + R() * 7, Math.sin(a) * v, .8 + R() * .7, .12 + R() * .26, .1, .11, .085, .065, 1, 15, .3
          );
        }
        for (let i = 0; i < 9; i++) {
          const a = R() * 6.28, v = R() * 1.3;
          this.pSmoke.add(
            e.x, G + .3, e.y, Math.cos(a) * v, 2 + i * .55, Math.sin(a) * v, 1.3 + R() * .9, .7, 2.5 - i * .08, .2, .165, .135, .7, 1.5, .9
          );
        }
      } else if (e.fx === 'cannon') {
        this.boom(e.x, g, e.y, .9, c.s);
        this.shakeAt(e.x, e.y, .13);
        if (!e.air) for (let i = 0; i < 7; i++) this.pSmoke.add(
          e.x, g - .3, e.y, (Math.random() - .5) * 4, 2.5 + Math.random() * 3, (Math.random() - .5) * 4, .5, .14, .08, .12, .09, .07, 1, 13,
          .3
        );
      } else if (e.fx === 'harpoon') this.spark(e.x, g, e.y, 9, [1, .8, .4], 4);
      else if (e.fx === 'rocket') {
        const G = g - .5;
        this.boom(e.x, e.air ? g : G + .2, e.y, e.spl ? .95 : .7, c.s);
        this.shakeAt(e.x, e.y, .1);
        if (!e.air && Math.random() < .5) this.burnt(e.x, e.y, .8);
      } else if (e.fx === 'glob') {
        const G = g - .5, R = Math.random;
        this.wave(e.x, G, e.y, 2.6, [.45, .9, .15], .4, .9);
        this.shakeAt(e.x, e.y, .2);
        for (let i = 0; i < 30; i++) {
          const a = R() * 6.28, v = R() * 4.5;
          this.pAdd.add(e.x, G + .3, e.y, Math.cos(a) * v, 2 + R() * 4, Math.sin(a) * v, .5 + R() * .5, .3, .06, .5, .95, .12, 1, 11, .4);
        }
        for (let i = 0; i < 8; i++) this.pSmoke.add(
          e.x + (R() - .5) * 1.5, G + .3, e.y + (R() - .5) * 1.5, 0, .7, 0, 1.6, .6, 1.9, .28, .42, .1, .5
        );
      } else if (e.fx === 'acid' || e.fx === 'spore') {
        this.spark(e.x, g, e.y, 7, c.m, 2.4, .17);
        this.pSmoke.add(e.x, g, e.y, 0, .5, 0, .8, .3, .9, .35, .55, .1, .45);
      } else if (e.fx === 'plasma') {
        this.pAdd.add(e.x, g, e.y, 0, 0, 0, .2, e.spl > 1 ? 3 : 1.4, .5, .45, .78, 1, 1);
        this.spark(e.x, g, e.y, e.spl > 1 ? 16 : 6, c.e, 3, .12);
        if (e.spl > 1) { this.wave(e.x, g - .4, e.y, 2.2, [.35, .65, 1], .3, .9); this.shakeAt(e.x, e.y, .1); }
      } else {
        this.spark(e.x, g, e.y, 6, c.r, 3);
        this.pAdd.add(e.x, g, e.y, 0, 0, 0, .15, 1, .2, ...c.r, .9);
      }
    } else if (e.t === 'hurt') this.struck(e);
    else if (e.t === 'die') this.die(e);
    else if (e.t === 'blast') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y);
      this.boom(e.x, g + .4, e.y, 2.4, c.s);
      this.dust(e.x, g, e.y, 3);
      this.burnt(e.x, e.y, 2);
      this.wave(e.x, g, e.y, e.r * 1.5, [1, .6, .35], .55, 1);
      this.shakeAt(e.x, e.y, .7);
      for (let k = 0; k < 7; k++) {
        let px = e.x, py = g + .8, pz = e.y;
        const a = k * .9 + Math.random();
        for (let i = 1; i < 5; i++) {
          const nx = e.x + Math.cos(a) * i * .8 + (Math.random() - .5) * .6, ny = g + .4 + Math.random(),
            nz = e.y + Math.sin(a) * i * .8 + (Math.random() - .5) * .6;
          this.beam(px, py, pz, nx, ny, nz, .08, [1, .5, .25], .35, 2.4);
          px = nx;
          py = ny;
          pz = nz;
        }
      }
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * 6.28, v = 2 + Math.random() * 5;
        this.pSmoke.add(
          e.x, g + .6, e.y, Math.cos(a) * v, 1 + Math.random() * 3, Math.sin(a) * v, 1.4 + Math.random(), .6, 2.6, .8, .76, .72, .6, 0, 1.6
        );
      }
    } else if (e.t === 'feed') {
      const u = s.byId.get(e.id);
      if (u && this.lit(e.x, e.y)) {
        const g = this.groundY(e.x, e.y) + .3;
        for (let i = 0; i < 3; i++) this.pAdd.add(
          e.x + (Math.random() - .5) * .4, g, e.y + (Math.random() - .5) * .4, (u.x - e.x) * 2, 1, (u.y - e.y) * 2, .5, .22, .05, .55, 1,
          .25, 1
        );
        this.gore(e.x, g, e.y, 2, 0, 0, 1.2);
      }
    } else if (e.t === 'eat') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y), u = s.byId.get(e.id), R = Math.random;
      for (let i = 0; i < 5; i++) this.pSmoke.add(
        e.x, g + .3, e.y, (R() - .5) * 3, 1.5 + R() * 2.5, (R() - .5) * 3, .7, .16, .1, .22, .26, .1, 1, 8, .3
      );
      if (u) for (let i = 0; i < 3; i++) this.pAdd.add(e.x, g + .4, e.y, (u.x - e.x) * 2, 1.6, (u.y - e.y) * 2, .5, .24, .05, 1, .35, .12, 1);
    } else if (e.t === 'bulk') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y);
      this.gore(e.x, g + .6, e.y, 12, 0, 0, 2.4);
      this.spark(e.x, g + .6, e.y, 12, c.m, 2.6, .16);
      this.wave(e.x, g, e.y, 1.8, [.5, 1, .2], .45, .7);
    } else if (e.t === 'land') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y);
      if (DEF[e.def].air) { this.wave(e.x, g, e.y, 2.4, [.35, .7, 1], .5, .6); return; }
      this.boom(e.x, g + .1, e.y, 1, [1, .6, .3]);
      this.dust(e.x, g, e.y, 2.2);
      this.wave(e.x, g, e.y, 2.6, [.5, .75, 1], .4, .9);
      this.burnt(e.x, e.y, 1.1);
      this.shakeAt(e.x, e.y, .3);
    } else if (e.t === 'beam') {
      if (this.lit(e.x, e.y)) {
        const g = this.groundY(e.x, e.y);
        this.beam(e.x, g, e.y, e.x, g + 18, e.y, .7, [.35, .7, 1], .5, 1.2);
        this.spark(e.x, g + .6, e.y, 18, c.e, 3, .14);
      }
    } else if (e.t === 'headless') {
      for (const b of s.units(e.pl)) if (this.lit(b.x, b.y)) this.spark(b.x, this.groundY(b.x, b.y) + .8, b.y, 6, c.r, 2.4, .12);
    } else if (e.t === 'sprout') {
      if (this.lit(e.x, e.y)) {
        const g = this.groundY(e.x, e.y);
        this.dust(e.x, g, e.y, .8);
        this.gore(e.x, g + .1, e.y, 6, 0, 0, 1.6);
      }
    } else if (e.t === 'tame') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y);
      this.wave(e.x, g, e.y, 1.6, [1, .7, .3], .5, .9);
      this.spark(e.x, g + .8, e.y, 12, c.s, 2.4, .14);
    } else if (e.t === 'mind') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y), y0 = this.groundY(e.x0, e.y0) + 3.2;
      for (let i = 0; i < 3; i++) this.psi(e.x0, y0, e.y0, e.x, g + 1, e.y, .09);
      for (let i = 0; i < 3; i++) setTimeout(() => this.scene && this.wave(e.x, g, e.y, 2.4, [.7, .3, 1], .7, 1), i * 160);
      this.spark(e.x, g + 1.2, e.y, 26, [.75, .4, 1], 2.6, .16);
    } else if (e.t === 'fixed') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y);
      this.spark(e.x, g + .8, e.y, 24, [1, .8, .4], 4, .14);
      for (let i = 0; i < 8; i++) this.pSmoke.add(
        e.x, g + 1, e.y, (Math.random() - .5) * 2, 1.4, (Math.random() - .5) * 2, 1.2, .4, 1.5, .1, .09, .085, .5
      );
    } else if (e.t === 'cast') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y);
      if (e.ab === 'hunt' || e.ab === 'burn' || e.ab === 'endure') {
        for (let i = 0; i < 3; i++) setTimeout(() => this.scene && this.wave(e.x, g, e.y, 26, [1, .1, .04], 1.5, .3), i * 260);
        this.beam(e.x, g + 3, e.y, e.x, g + 14, e.y, .25, [1, .08, .03], .8, 1);
      } else if (e.ab === 'ion') {
        this.wave(e.x, g, e.y, e.r * 1.5, [.4, .75, 1], .5, 1);
        for (let k = 0; k < 9; k++) {
          const a = k * .7, r = e.r;
          let px = e.x, py = g + .8, pz = e.y;
          for (let i = 1; i < 5; i++) {
            const nx = e.x + Math.cos(a) * r * i / 4 + (Math.random() - .5) * .4,
              ny = g + .3 + Math.random() * .9,
              nz = e.y + Math.sin(a) * r * i / 4 + (Math.random() - .5) * .4;
            this.beam(px, py, pz, nx, ny, nz, .06, [.45, .78, 1], .5, 1.6);
            px = nx;
            py = ny;
            pz = nz;
          }
        }
      } else if (e.ab === 'scream') {
        for (let i = 0; i < 4; i++) setTimeout(
          () => this.scene && this.wave(e.x, g, e.y, (e.r || 6) * 1.35, [.62, .25, 1], .8, .9), i * 170
        );
        this.glow(e.x, e.y, 9, [.5, .2, 1], .8, .8);
        this.shakeAt(e.x, e.y, .35);
        for (let i = 0; i < 40; i++) {
          const a = Math.random() * 6.28, r = 1 + Math.random() * 5;
          this.pAdd.add(
            e.x + Math.cos(a) * r, g + .4 + Math.random(), e.y + Math.sin(a) * r, Math.cos(a) * 2, .6, Math.sin(a) * 2, .9, .3, .05, .65,
            .3, 1, .9
          );
        }
      } else if (e.ab === 'allguns') {
        this.wave(e.x, g, e.y, 4.5, [1, .7, .3], .5, .9);
        for (let i = 0; i < 20; i++) {
          const a = i / 20 * 6.28;
          this.pSmoke.add(
            e.x + Math.cos(a) * 2, g + .4, e.y + Math.sin(a) * 2, Math.cos(a) * 2, 1, Math.sin(a) * 2, 1.1, .5, 1.8, .4, .37, .33, .5
          );
        }
      } else if (e.ab === 'net') {
        const n = 14, r = e.r;
        this.beam(e.x0, this.groundY(e.x0, e.y0) + .9, e.y0, e.x, g + .5, e.y, .03, [1, .8, .5], .2, 1.2);
        for (let i = 0; i < n; i++) {
          const a = i / n * 6.283, b = a + 2.2;
          this.beam(
            e.x + Math.cos(a) * r, g + .1, e.y + Math.sin(a) * r, e.x + Math.cos(b) * r, g + .35, e.y + Math.sin(b) * r, .025, [1, .8, .5],
            .9, 1.1
          );
        }
        this.dust(e.x, g, e.y, 1.2);
      } else if (e.ab === 'hurl' || e.ab === 'stampede') {
        this.wave(e.x, g, e.y, (e.r || 1.6) * 1.5, [.55, .42, .3], .4, 1);
        this.dust(e.x, g, e.y, 2.4);
        this.shakeAt(e.x, e.y, .35);
        if (e.r) this.burnt(e.x, e.y, 1.1);
      } else if (e.ab === 'scorch') {
        for (let i = 0; i < 70; i++) {
          const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * e.r;
          this.lick(e.x + Math.cos(a) * r, g + .1, e.y + Math.sin(a) * r, 1.1);
        }
        this.glow(e.x, e.y, e.r * 2, [1, .4, .1], .7, .7);
        this.wave(e.x, g, e.y, e.r * 1.2, [1, .5, .15], .5, 1);
      } else if (e.ab === 'sear') {
        const dx = e.x - e.x0, dz = e.y - e.y0, y0 = this.groundY(e.x0, e.y0) + 1.8;
        for (let i = 1; i <= 16; i++) {
          const k = i / 16, X = e.x0 + dx * k, Z = e.y0 + dz * k, Y = this.groundY(X, Z) + .1;
          this.beam(e.x0, y0, e.y0, X, Y, Z, .05, [1, .2, .06], .18 + k * .4, 1.6);
          for (let j = 0; j < 3; j++) this.lick(X + (Math.random() - .5) * .7, Y, Z + (Math.random() - .5) * .7, 1);
          if (i % 3 === 0) { this.glow(X, Z, 2.4, [1, .4, .1], .5, .6); this.burnt(X, Z, .7); }
        }
      } else if (e.ab === 'assemble') {
        this.spark(e.x, g + 1.2, e.y, 30, c.r, 4, .15);
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * 6.28;
          this.pSmoke.add(
            e.x + Math.cos(a) * 1.6, g + .3, e.y + Math.sin(a) * 1.6, Math.cos(a), 1.2, Math.sin(a), 1.2, .5, 1.6, .7, .7, .72, .5
          );
        }
      } else if (e.ab === 'brood') this.spark(e.x, g + .5, e.y, 24, c.m, 4, .2);
      else if (e.ab === 'vent') for (let i = 0; i < 26; i++) {
        const a = i / 26 * 6.28;
        this.pSmoke.add(e.x, g + .6, e.y, Math.cos(a) * 5, .5, Math.sin(a) * 5, .9, .5, 1.7, .75, .7, .66, .6, 0, 2);
      }
      else if (e.ab === 'snare') {
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * 6.28;
          this.beam(e.x, g + .3, e.y, e.x + Math.cos(a) * e.r, g + .15, e.y + Math.sin(a) * e.r, .05, [1, .7, .35], .7, 1.4);
        }
        this.spark(e.x, g + .3, e.y, 14, c.s, 4);
      } else if (e.ab === 'leap') this.pSmoke.add(e.x0, g + .2, e.y0, 0, .3, 0, .6, .4, 1.2, .3, .26, .2, .5);
      else if (e.ab === 'siege') for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.28;
        this.pSmoke.add(e.x + Math.cos(a), g + .1, e.y + Math.sin(a), Math.cos(a), .4, Math.sin(a), 1, .3, 1, .5, .48, .45, .5);
      }
    } else if (e.t === 'heal') {
      const a = s.byId.get(e.id), b = s.byId.get(e.to);
      if (a && b && this.lit(a.x, a.y)) {
        const p = this.posOf(a), q = this.posOf(b);
        this.beam(p[0], p[1] + .8, p[2], q[0], q[1] + .6, q[2], .04, [1, .6, .2], .3, 1.6);
        this.spark(q[0], q[1] + .6, q[2], 2, [1, .8, .4], 1.5, .09);
      }
    } else if (e.t === 'spawn' && this.lit(e.x, e.y)) {
      const g = this.groundY(e.x, e.y);
      if (e.def[0] === 'm') { this.spark(e.x, g + .3, e.y, 8, c.m, 2.5, .16); this.gore(e.x, g + .4, e.y, 7, 0, 0, 2); }
    } else if (e.t === 'impact') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y), n = e.size, R = Math.random;
      this.boom(e.x, g + .3, e.y, .9 + n * .5, c.r);
      this.dust(e.x, g, e.y, n * 1.4);
      this.wave(e.x, g, e.y, n * 1.7, [1, .5, .28], .5, 1);
      this.wave(e.x, g, e.y, n * 2.4, [.5, .4, .3], .8, .5);
      this.burnt(e.x, e.y, Math.min(2.2, n * .6));
      this.glow(e.x, e.y, n * 3, [1, .4, .14], .8, .5);
      this.shakeAt(e.x, e.y, .25 + n * .12);
      for (let i = 0; i < 10 + n * 5; i++) {
        const a = R() * 6.28, v = 3 + R() * 6;
        this.pSmoke.add(
          e.x + Math.cos(a) * n * .5, g + .1, e.y + Math.sin(a) * n * .5, Math.cos(a) * v, 2 + R() * 5, Math.sin(a) * v, .7 + R() * .4, .2,
          .12, .1, .08, .07, 1, 12, .4
        );
      }
    } else if (e.t === 'touch') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y), n = e.size;
      this.wave(e.x, g, e.y, n * 1.5, [.4, .72, 1], .5, .9);
      for (let i = 0; i < 16 + n * 6; i++) {
        const a = i * 2.4, v = 2 + Math.random() * 3;
        this.pSmoke.add(
          e.x + Math.cos(a) * n * .5, g + .15, e.y + Math.sin(a) * n * .5, Math.cos(a) * v, .3, Math.sin(a) * v, 1, .4, 1.5, .4, .37, .34,
          .45, 0, 1.6
        );
      }
      this.shakeAt(e.x, e.y, .16);
    } else if (e.t === 'snap') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y);
      if (e.def === 's_jaw') {
        this.spark(e.x, g + .3, e.y, 12, [1, .8, .5], 3.4, .11);
        this.wave(e.x, g, e.y, 1.2, [.7, .6, .45], .25, .8);
        this.shakeAt(e.x, e.y, .1);
      } else if (e.def === 's_mine') {
        this.boom(e.x, g + .2, e.y, 1.5, c.s);
        this.dust(e.x, g, e.y, 2);
        this.burnt(e.x, e.y, 1.4);
        this.wave(e.x, g, e.y, 2.6, [1, .6, .3], .4, 1);
        this.shakeAt(e.x, e.y, .4);
        this.spark(e.x, g + .3, e.y, 26, [1, .85, .6], 7, .1);
      } else {
        this.gore(e.x, g + .3, e.y, 7, 0, 0, 2);
        this.spark(e.x, g + .3, e.y, 16, [.7, .95, 1], 3.5, .1);
        this.wave(e.x, g, e.y, 2.4, [.5, 1, .2], .5, .8);
      }
    } else if (e.t === 'sunfall') {
      // seen from afar, whoever is watching the place
      const g = this.groundY(e.x, e.y), R = Math.random,
        far = Math.hypot(e.x - this.look.x, e.y - this.look.z), near = Math.max(0, 1 - far / 70);
      this.flash = near * (this.shakeK ? 1 : .3);
      if (far > 60) return;
      this.mush.push({ x: e.x, y: e.y, g, t: 0, d: 8 });
      for (const [q, d] of [[.8, .5], [1.15, .9], [1.7, 1.5], [2.4, 2.3]]) this.wave(e.x, g, e.y, e.r * q, [1, .78, .5], d, 1);
      this.glow(e.x, e.y, e.r * 3.4, [1, .6, .25], 1.5, 2.4);
      this.boom(e.x, g + 1, e.y, 5, [1, .7, .35]);
      for (let i = 0; i < 26; i++) {
        const a = R() * 6.28, v = R() * 3;
        this.pAdd.add(
          e.x + Math.cos(a) * v, g + 1 + R() * 3, e.y + Math.sin(a) * v, Math.cos(a) * 2, 1.5 + R() * 2, Math.sin(a) * 2, 1 + R() * .8, 6,
          2, 1, .62 + R() * .3, .3, .9, 0, .8
        );
      }
      for (let i = 0; i < 130; i++) {
        const a = i / 130 * 6.283, v = 13 + R() * 5;
        this.pSmoke.add(
          e.x + Math.cos(a) * 1.5, g + .3 + R() * .5, e.y + Math.sin(a) * 1.5, Math.cos(a) * v, .4 + R(), Math.sin(a) * v, 1.5 + R() * 1.2,
          .9, 3, .42, .34, .27, .6, 0, 1.7
        );
      }
      for (let q = 0; q < 3; q++) for (let i = 0; i < [1, 6, 12][q]; i++) {
        const a = i / [1, 6, 12][q] * 6.283;
        this.burnt(e.x + Math.cos(a) * q * e.r * .32, e.y + Math.sin(a) * q * e.r * .32, 2.1);
      }
      this.shakeAt(e.x, e.y, 2.5);
    } else if (e.t === 'rod') {
      if (!this.lit(e.x, e.y)) return;
      const g = this.groundY(e.x, e.y), R = Math.random;
      for (const [w, i, d] of [[.9, 1.4, .5], [.35, 2.4, .4]]) this.beam(e.x - 5, g + 46, e.y - 3, e.x, g, e.y, w, [.75, .9, 1], d, i);
      this.boom(e.x, g + .5, e.y, 3.4, c.e);
      this.boom(e.x, g + .2, e.y, 2.2, [1, .6, .3]);
      this.dust(e.x, g, e.y, 5);
      for (const [k, d] of [[1.3, .4], [2, .7], [2.8, 1.1]]) this.wave(e.x, g, e.y, e.r * k, [.7, .85, 1], d, 1);
      this.burnt(e.x, e.y, 2.2);
      for (let i = 0; i < 6; i++) this.burnt(e.x + Math.cos(i * 1.05) * 1.9, e.y + Math.sin(i * 1.05) * 1.9, 1.3);
      this.glow(e.x, e.y, 12, [.7, .85, 1], 1.2, .7);
      this.shakeAt(e.x, e.y, 1.3);
      for (let i = 0; i < 40; i++) {
        const a = R() * 6.28, v = 4 + R() * 9;
        this.pSmoke.add(e.x, g + .3, e.y, Math.cos(a) * v, 4 + R() * 9, Math.sin(a) * v, 1 + R() * .6, .26, .14, .1, .085, .075, 1, 14, .3);
      }
      for (let i = 0; i < 14; i++) this.pSmoke.add(
        e.x, g + .4, e.y, (R() - .5) * 2, 2.5 + i * .5, (R() - .5) * 2, 2 + R(), 1.2, 3.6 - i * .1, .22, .2, .19, .7, 1.2, .8
      );
    } else if (e.t === 'built') {
      const b = s.byId.get(e.id);
      if (b && this.lit(b.x, b.y)) this.spark(b.x, this.groundY(b.x, b.y) + 1, b.y, 26, c[b.def.f], 5, .18);
    }
  }

  // A thought that reaches into another head: a trembling violet thread
  psi(x, y, z, X, Y, Z, w) {
    let px = x, py = y, pz = z;
    for (let i = 1; i <= 9; i++) {
      const q = i / 9, k = Math.sin(q * Math.PI) * .35, nx = x + (X - x) * q + (Math.random() - .5) * k,
        ny = y + (Y - y) * q + Math.sin(q * 9 + this.time * 20) * k,
        nz = z + (Z - z) * q + (Math.random() - .5) * k;
      this.beam(px, py, pz, nx, ny, nz, w, [.62, .25, 1], .32, 1.5);
      px = nx;
      py = ny;
      pz = nz;
    }
  }

  // Strong blows count more than many small ones, so a long battle does not rattle all the time
  shakeAt(x, z, k) {
    k *= Math.max(0, 1 - Math.hypot(x - this.look.x, z - this.look.z) / Math.max(20, this.zoom * .85)) * this.shakeK;
    this.shake = Math.min(1, Math.max(this.shake, k + this.shake * .25));
  }

  die(e) {
    const sk = skin(e.def, e.id), D = MODELS[sk];
    if (e.quiet || !this.lit(e.x, e.y) || !D) { this.st.delete(e.id); return; }
    const st = this.st.get(e.id), b = this.model(sk), g = st?.y ?? this.groundY(e.x, e.y), f = e.def[0],
      big = D.h > 2.4 || e.def === 's_ship', org = D.org, R = Math.random;
    const mats = this.solve(
      b, e.x, g, e.y, st?.yaw ?? e.ang, (e.scale || 1) * (s_isBuilding(e.def) ? 1 : size(b.M)),
      st ? { t: st.t || 0, w: st.w, mv: 0, a: 9, wk: 0, sg: st.sg, aim: 0, shots: 0 } : null
    );
    const a0 = R() * 6.28, hot = st && this.time - (st.hT ?? -9) < .6, dx = hot ? st.hx : Math.cos(a0),
      dz = hot ? st.hz : Math.sin(a0), pw = hot ? .3 + st.hk : .3, air = DEF[e.def].air,
      hold = AGONY[e.def] || 0, yaw = st?.yaw ?? e.ang ?? 0;
    if (this.corpses.length < 60) this.corpses.push({
      m: sk, f, flesh: D.org, man: D.body === 'person', rest: mats.map(m => m.clone()), x: e.x, y: g, z: e.y, dx, dz, pw,
      far: s_isBuilding(e.def) ? 0 : pw * (hold ? .3 : 1.5), fx: Math.cos(yaw), fz: Math.sin(yaw), air, hold,
      drop: hold && air ? Math.max(0, g - this.groundY(e.x, e.y) - .3) : 0, r: DEF[e.def].r, h: D.h, roll: (R() - .5) * 1.1, t: 0,
      d: big ? 4 : 2.6, c: this.teamCol(e.pl).map(v => v * .5), burn: st?.burn > this.time,
    });
    // the rest follows when it goes down
    if (hold) {
      this.st.delete(e.id);
      if (org) this.gore(e.x, g + D.h * .5, e.y, 16, dx, dz, 4);
      else this.boom(e.x, g + D.h * .4, e.y, .8, FXCOL[f]);
      return;
    }
    const Y = g + D.h * .35, bd = b.M.parts.length && s_isBuilding(e.def);
    if (org) {
      this.gore(e.x, Y, e.y, bd ? 40 : 12 + pw * 14, dx * pw, dz * pw, bd ? 6 : 3.2, f === 'm');
      if (f === 'm') this.spark(e.x, Y, e.y, bd ? 50 : 6, FXCOL.m, bd ? 6 : 3, .2);
      for (let i = 0; i < (bd ? 14 : 4); i++) this.pSmoke.add(
        e.x + (R() - .5) * D.h, Y, e.y + (R() - .5) * D.h, R() - .5, .8, R() - .5, 1.1, .4, bd ? 2.4 : 1, .28, .12, .1, .6
      );
      if (e.def === 'm_burst') this.boom(e.x, Y, e.y, 1.3, FXCOL.m, [.25, .4, .08]);
    } else this.boom(e.x, Y - .2, e.y, bd ? 2.4 : big ? 1.9 : D.h * .5, FXCOL[f] || FXCOL.x);
    if (bd && e.def !== 'm_pod') {
      this.shakeAt(e.x, e.y, .85);
      this.dust(e.x, this.groundY(e.x, e.y), e.y, 3.6);
      this.wave(e.x, g, e.y, 6, FXCOL[f] || FXCOL.x, .6, 1);
      for (let i = 0; i < 4; i++)
        setTimeout(
          () => this.scene && this.boom(e.x + (R() - .5) * 2.4, g + R(), e.y + (R() - .5) * 2.4, .9, FXCOL[f] || FXCOL.x), 120 + i * 130
        );
    }
    this.st.delete(e.id);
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

  // ---------- moving portrait: the selected unit does up close what it does on the field ----------
  // The model is drawn into a corner of the main canvas and copied from there; the match is painted over it afterwards.
  portrait(cv, id, dt, e, talk = 0, o = null) { // o: {mode, yaw, pitch, zoom, look} for the codex, which has no living unit to look at
    const s = this.sim, d = DEF[id], T = this.time;
    id = o ? looks(id)[o.look || 0] : skin(id, e ? e.id : 0);
    const M = MODELS[id];
    if (!M || !dt) return;
    if (!this.pS) {
      const S = this.pS = new THREE.Scene();
      S.environment = this.env;
      S.environmentIntensity = .7;
      S.add(new THREE.HemisphereLight(0xb0b8d0, 0x402818, 1.3));
      const k = new THREE.DirectionalLight(0xffd0a0, 3.6), k2 = this.pRim = new THREE.DirectionalLight(0xffffff, 4);
      k.position.set(4, 5, 6);
      k2.position.set(-6, 3, -4);
      S.add(k, k2);
      this.pMat = this.unitMaterial();
      this.pB = new Map();
      this.pF = {};
      this.pCam = new THREE.PerspectiveCamera(30, 1, .1, 60);
      this.pU = new Map();
    }
    // half as often when the machine is busy
    let q = this.pU.get(cv);
    if (!q || q.id !== id || q.e !== e?.id) this.pU.set(cv, (q = {
      id, e: e?.id, t: Math.random() * 9, w: 0, mv: 0, wk: 0, sg: e?.sieged ? 1 : 0, acc: 1, talk: 0,
    }));
    q.acc += dt;
    if (q.acc < (o ? .015 : this.avg > .03 ? .06 : .03)) return;
    dt = Math.min(.1, q.acc);
    q.acc = 0;
    q.t += dt;
    const idle = !e || (s.tick - (e.shotAt ?? -999)) * DT > 4,
      busy = o ? o.mode === 'work' : e ? (e.kind === 'b' ? !!e.q?.length : s.tick - (e.work || -99) < 4) : 0;
    const sg = e?.sieged || o?.mode === 'siege', wp = d?.w && (sg ? d.siege : d.w[0]),
      hit = o && wp && (o.mode === 'attack' || (sg && q.sg === 1));
    q.at = hit ? (q.at ?? 9) + dt : 9;
    if (hit && q.at > Math.max(.8, wp.cd)) { q.at = 0; q.shots = (q.shots || 0) + 1; }
    q.mv += ((e?.move || o?.mode === 'walk' ? 1 : 0) - q.mv) * Math.min(1, dt * 7);
    q.w += dt * (d?.sp || 0) * .85 * q.mv;
    q.wk += (busy - q.wk) * Math.min(1, dt * 6);
    q.sg = Math.max(0, Math.min(1, q.sg + (sg ? dt : -dt) / 1.4));
    q.talk += (talk - q.talk) * Math.min(1, dt * 12);
    const beat = (q.t + 3) % 8,
      flourish = !o && idle && q.mv < .1 && d?.kind === 'u' && (d.f === 'm' || d.tags.includes('bio')) && !d.w?.[0].suicide && beat < .8,
      u = {
        t: q.t, w: q.w, mv: q.mv, a: hit ? q.at : !e || idle ? (flourish ? beat : 9) : (s.tick + this.alpha - e.shotAt) * DT, wk: q.wk,
        sg: q.sg, tw: 0, aim: -.6, shots: e?.shots || q.shots || 0, belt: q.t * .2, brace: e?.brace > s.tick, eat: o?.mode === 'work',
        load: o
          ? (o.mode === 'work' ? (q.t * .12) % 1.25 : 1)
          : e?.arm ? Math.min(1, (s.tick - e.arm) / Math.max(1, (e.ab.sunfall || 0) - e.arm))
          : 0,
        fire: q.fire || 0, hp: e ? e.hp / e.hpMax : 1, talk: q.talk,
      };
    if (d?.w?.[0].fx === 'flame') q.fire = Math.max(0, Math.min(
      1, (q.fire || 0) + (u.a < d.w[0].cd * 1.35 && !flourish ? dt * 9 : -dt * 5)
    ));
    const was = [this.scene, this.batch, this.mat, this.uni.uFow.value], cam = this.pCam, r = this.r, pr = r.getPixelRatio();
    this.scene = this.pS;
    this.batch = this.pB;
    this.mat = this.pMat;
    this.uni.uFow.value = 0;
    const b = this.model(id), lod = this.quality === 'low' && !o ? 1 : 2;
    if (b.lod !== lod || b.shown !== this.lodGeo(b, lod)) { b.lod = lod; this.useLod(b, lod); }
    let F = this.pF[id];
    if (!F) { // frame the resting pose once
      const mats = this.solve(b, 0, 0, 0, -.65, 1, { ...u, t: 1.2, w: .4, mv: 0, a: 9, wk: 0, sg: 0, talk: 0 }),
        box = this.bounds(b, mats, b.shown);
      F = this.pF[id] = {
        c: box.getCenter(new V3()), z: box.getSize(new V3()).length(), y: box.min.y,
        w: Math.max(box.max.x - box.min.x, box.max.z - box.min.z),
      };
    }
    for (const o of this.pB.values()) for (const m of o.meshes) { m.count = o === b ? 1 : 0; m.castShadow = false; }
    b.n = 0;
    const c = e && e.kind !== 'n' ? this.teamCol(e.pl) : (col.set(FACTIONS[id[0]]?.color ?? 0x8090a0), [col.r, col.g, col.b]),
      mats = this.solve(b, 0, 0, 0, -.65, 1, u);
    this.put(b, mats, c, 999, e ? Math.max(0, 1 - (s.tick + this.alpha - (e.hurtAt ?? -99)) * .16) * .22 : 0, 0, .3);
    for (const m of b.meshes) m.instanceMatrix.needsUpdate = true;
    b.team.needsUpdate = b.fx.needsUpdate = true;
    this.pRim.color.setRGB(c[0] * .6 + .4, c[1] * .6 + .4, c[2] * .6 + .4);
    this.pS.background = (this.pBg ||= new THREE.Color()).setRGB(.012 + c[0] * .018, .012 + c[1] * .018, .014 + c[2] * .018);
    if (o && !this.pDisc) {
      this.pDisc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.06, .12, 64), new THREE.MeshStandardMaterial(
        { color: 0x2a231c, metalness: .7, roughness: .55, envMap: this.env }
      ));
      this.pS.add(this.pDisc);
    }
    if (this.pDisc) {
      this.pDisc.visible = !!o;
      const r = F.w * .54;
      this.pDisc.scale.set(r, 1, r);
      this.pDisc.position.set(F.c.x, F.y - .06 - (d?.air ? .5 : 0), F.c.z);
    }
    const un = d?.kind === 'u', D = o ? F.z * 1.75 * o.zoom : F.z * (un ? 1.08 : 1.6) * (1 + q.sg * .3),
      a = o ? o.yaw : 1.2 + Math.sin(q.t * .37) * .3, h = o ? o.pitch : .42 + Math.sin(q.t * .23) * .06;
    cam.position.set(F.c.x + Math.cos(a) * Math.cos(h) * D, F.c.y + Math.sin(h) * D, F.c.z + Math.sin(a) * Math.cos(h) * D);
    cam.lookAt(F.c.x, F.c.y + F.z * (un && !o ? .05 : 0) + q.sg * .1, F.c.z);
    const V = cv.width, W = Math.min(V, this.canvas.width, this.canvas.height);
    if (M.nozzle) {
      const A = (this.pFire ||= new Particles(this.pS, 260, true));
      A.mat.uniforms.uS.value = W * 1.287;
      this.flamer(b, mats, q, dt, A);
      A.step(dt);
    }
    if (this.pFire) this.pFire.m.visible = !!M.nozzle;
    r.setRenderTarget(null);
    r.setViewport(0, 0, W / pr, W / pr);
    r.setScissor(0, 0, W / pr, W / pr);
    r.setScissorTest(true);
    r.render(this.pS, cam);
    r.setScissorTest(false);
    r.setViewport(0, 0, innerWidth, innerHeight);
    cv.getContext('2d').drawImage(this.canvas, 0, this.canvas.height - W, W, W, 0, 0, V, V);
    [this.scene, this.batch, this.mat, this.uni.uFow.value] = was;
  }

  // ---------- icons: the models photograph themselves ----------
  icons(ids) {
    const out = {}, S = new THREE.Scene(), c2 = document.createElement('canvas'), W = c2.width = c2.height = 192, g2 = c2.getContext('2d');
    S.add(new THREE.HemisphereLight(0xb0b8d0, 0x402818, 1.8));
    const k = new THREE.DirectionalLight(0xffc890, 4);
    k.position.set(4, 6, 5);
    S.add(k);
    const k2 = new THREE.DirectionalLight(0x6aa0ff, 2.4);
    k2.position.set(-5, 3, -4);
    S.add(k2);
    const cam = new THREE.PerspectiveCamera(30, 1, .1, 50), was = [this.scene, this.batch, this.uni.uFow.value];
    this.uni.uFow.value = 0;
    this.r.setPixelRatio(1);
    this.r.setSize(W, W, false);
    S.background = null;
    this.r.setClearColor(0x15110e, 1);
    for (const id of ids) {
      this.scene = S;
      this.batch = new Map();
      const b = this.model(id), M = b.M;
      const top = M.flesh ? 1 : 2;
      this.useLod(b, top);
      const gs2 = b.shown;
      const mats = this.solve(b, 0, 0, 0, -.65, 1, { t: 1.2, w: .4, mv: 0, a: 9, wk: 0, sg: 0, aim: -.6, shots: 0 }), f = FACTIONS[id[0]];
      col.set(f ? f.color : 0xb090ff);
      this.put(b, mats, [col.r, col.g, col.b]);
      const box = this.bounds(b, mats, gs2);
      const ctr = box.getCenter(new V3()), sz = box.getSize(new V3()).length();
      cam.position.set(ctr.x + sz * .5, ctr.y + sz * .75, ctr.z + sz * 1.35);
      cam.lookAt(ctr);
      for (const m of b.meshes) {
        m.count = 1;
        m.castShadow = false;
        m.instanceMatrix.needsUpdate = true;
      }
      this.r.render(S, cam);
      g2.drawImage(this.canvas, 0, 0);
      out[id] = c2.toDataURL('image/jpeg', .85);
      for (const m of b.meshes) { S.remove(m); m.dispose(); }
    }
    [this.scene, this.batch, this.uni.uFow.value] = was;
    this.resize();
    return out;
  }
}
const b0Jet = e => (e.def.w?.[0].fx === 'flame' ? e.def.w[0].cd : 0); // seconds between two bursts of a flamethrower
const s_isBuilding = id => DEF[id]?.kind === 'b';

class Particles {
  constructor(scene, max, add) {
    this.max = max;
    this.n = 0;
    this.d = Array.from({ length: max }, () => ({}));
    const g = (this.g = new THREE.BufferGeometry());
    this.p = new Float32Array(max * 3);
    this.c = new Float32Array(max * 4);
    this.s = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('c', new THREE.BufferAttribute(this.c, 4));
    g.setAttribute('s', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial(
      {
        uniforms: { uS: { value: innerHeight } }, transparent: true, depthWrite: false,
        blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: 'attribute vec4 c;attribute float s;uniform float uS;varying vec4 v;void main(){v=c;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(400.,s*uS*1.45/-m.z);}',
        fragmentShader: add
          ? 'varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(v.rgb*(1.+a*a*1.6),a*a*v.a);}'
          : 'varying vec4 v;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;float n=sin(q.x*13.+v.r*40.)*sin(q.y*11.)*.18;float a=smoothstep(1.,.1,d+n);gl_FragColor=vec4(v.rgb*(1.15-gl_PointCoord.y*.7),a*v.a);}',
      }
    );
    const m = new THREE.Points(g, this.mat);
    m.frustumCulled = false;
    m.renderOrder = add ? 4 : 3;
    scene.add(m);
    this.m = m;
  }

  add(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav = 0, drag = .8) {
    if (this.n >= this.max) return;
    Object.assign(this.d[this.n++], { x, y, z, vx, vy, vz, t: 0, life, s0, s1, r, g, b, a, grav, drag });
  }

  step(dt) {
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
      const f = Math.max(0, 1 - q.drag * dt), k = q.t / q.life;
      q.vy -= q.grav * dt;
      q.vx *= f;
      q.vz *= f;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      this.p[i * 3] = q.x;
      this.p[i * 3 + 1] = q.y;
      this.p[i * 3 + 2] = q.z;
      this.s[i] = q.s0 + (q.s1 - q.s0) * k;
      this.c[i * 4] = q.r;
      this.c[i * 4 + 1] = q.g;
      this.c[i * 4 + 2] = q.b;
      this.c[i * 4 + 3] = q.a * (1 - k) * Math.min(1, k * 12 + .4);
    }
    this.g.setDrawRange(0, this.n);
    for (const a of ['position', 'c', 's']) this.g.attributes[a].needsUpdate = true;
  }
}
