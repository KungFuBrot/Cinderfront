// View, part: the scene of one match (light, terrain, plants, weather)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MODELS } from '../models.js';
import { rng, heightAt } from '../map.js';
import { Particles } from './particles.js';
import { col, NOISE, FOW, tm, tp, tq, te, ts } from './shared.js';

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

export const ground = {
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
        '#include <project_vertex>\nvec4 sq = projectionMatrix * (mvPosition + vec4(0., 0., .45, 0.)); gl_Position.z = sq.z / '
          + 'sq.w * gl_Position.w;'
      );
    };
    { // the domes of the Aegis: light only where the edge turns away from the eye
      const m = new THREE.ShaderMaterial({
        uniforms: this.uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec3 vN,vV,vP;void main(){vec4 w=instanceMatrix*vec4(position,1.);vP=position;'
          + 'vN=normalize(mat3(instanceMatrix)*normal);vV=normalize(cameraPosition-w.xyz);'
          + 'gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: 'varying vec3 vN,vV,vP;uniform float uT;void main(){'
          + 'float f=pow(1.-abs(dot(normalize(vN),vV)),2.2),h=smoothstep(.86,1.,max(abs(sin(vP.x*9.+vP.y*5.)),abs(sin(vP.z*9.-vP.y*5.))))*.07;'
          + 'gl_FragColor=vec4(vec3(.3,.66,1.)*(f*.34+h*(.6+.4*sin(uT*2.+vP.y*6.))+.01),1.);}',
      });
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
  },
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
  },
  dispose() {
    if (!this.scene) return;
    this.scene.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !o.userData.keep) o.geometry.dispose();
    });
    this.scene = null;
  },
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
          // cracks, gravel
          float cr=smoothstep(.03,.0,abs(vn(vW*2.6+n1*2.)-.5)*(.5+n3))*smoothstep(.5,.62,n1); c*=1.-cr*.28;
          c+=vec3(.05,.045,.04)*smoothstep(.72,.8,vn(vW*3.3+7.))*n4;
          ${sim.map.theme === 'aether' ? 'vec2 gd=abs(fract(vW.xz*.5)-.5);float pl=smoothstep(.47,.5,max(gd.x,gd.y))*step(.45,n1);c*=1.-pl*.5;' : ''}
          c*=.82+.12*vW.y/2.; vec3 rk=${v(th.cliff)}*(.45+vn(vec3(vW.x*1.4,vW.y*5.,vW.z*1.4))*.9+n4*.35);
          float st=smoothstep(.86,.62,up); c=mix(c,rk,st);
          float cm=smoothstep(.35,.62,fw.g+(n2-.5)*.45+(n3-.5)*.2);
          vec3 cc=mix(vec3(.17,.075,.085),vec3(.33,.16,.13),n3*n2*1.6)*.62+vec3(.03,.07,.01)*smoothstep(.62,.7,n2);
          c=mix(c,cc*(.6+fine*.7),cm*(1.-st));
          float ash=smoothstep(.1,.5,fw.a+(n2-.5)*.4+(n3-.5)*.2)*step(.004,fw.a);
          c=mix(c,vec3(.022,.02,.021)*(.5+fine*1.1)+vec3(.05)*smoothstep(.62,.8,n3)*n4,ash*(1.-st)*.92);
          vec2 b=min(vW.xz,uN-vW.xz); c*=smoothstep(0.,4.,min(b.x,b.y)); diffuseColor.rgb=c;`
          )
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.93-n4*.12,.42+n3*.3,cm*(1.-st));')
          .replace(
            '#include <normal_fragment_maps>',
            'vec3 dp=vec3(vn(vW*5.+vec3(.15,0,0))-vn(vW*5.),0.,vn(vW*5.+vec3(0,0,.15))-vn(vW*5.)); '
              + 'normal=normalize(normal-(viewMatrix*vec4(dp*(1.+cm*2.+st*2.),0.)).xyz);'
          )
          .replace(
            '#include <emissivemap_fragment>',
            `float vein=smoothstep(.035,.0,abs(n2-.5))*cm*(1.-st); totalEmissiveRadiance+=vec3(.25,.6,.05)*vein*(.5+.5*sin(uT*1.6+n1*12.));
          // embers, brightest along the edge of the burnt ground
          float hot=smoothstep(.05,.3,fw.a)*smoothstep(.95,.45,fw.a);
          totalEmissiveRadiance+=vec3(1.,.27,.05)*(1.-st)*smoothstep(.07,.0,abs(vn(vW*2.1+vec3(0.,uT*.05,0.))-.5))
            *(hot*1.3+ash*.12)*smoothstep(.36,.62,n2*.6+n1*.4)*(.6+.4*sin(uT*2.3+n1*20.));
          totalEmissiveRadiance+=${v(th.abyss)}*smoothstep(-.6,-3.4,vW.y)*(.35+n2*.5);`
          )
          .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + FOW);
    };
    m.customProgramCacheKey = () => 'ground-' + sim.map.theme; // the theme is baked into the shader text
    const t = new THREE.Mesh(g, m);
    t.receiveShadow = true;
    this.scene.add(t);
    const ab = new THREE.Mesh(new THREE.PlaneGeometry(N * 1, N * 1), new THREE.ShaderMaterial({
      uniforms: this.uni,
      vertexShader: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;'
        + 'gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
      fragmentShader: `varying vec3 vW;uniform sampler2D tFow;uniform float uN,uT,uFow;${NOISE}void main(){`
        + 'float a=vn(vec3(vW.xz*.6,uT*.12)),b=vn(vec3(vW.xz*1.9+a*3.,uT*.2));float k=smoothstep(.35,.75,b*.6+a*.4);'
        + `gl_FragColor=vec4(${v(th.abyss)}*(.08+k*k*2.2),1.);${FOW}}`,
    }));
    ab.rotation.x = -Math.PI / 2;
    ab.position.set(N / 2, -3.3, N / 2);
    this.scene.add(ab);
  },
  props() {
    const s = this.sim, pre = 'p_' + s.map.theme;
    this.statics = s.map.props.map(p => ({
      m: pre + p.k, x: p.x, y: heightAt(s.map, p.x, p.y) - .05, z: p.y, a: p.a, s: p.big ? p.s : p.s * .38,
    }));
  },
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
          'float sw=sin(uT*1.4+instanceMatrix[3].x*.6+instanceMatrix[3].z*.9)+.5*sin(uT*3.1+instanceMatrix[3].x);'
            + 'transformed.x+=sw*position.y*.07;transformed.z+=sw*position.y*.04;vMat=aMat;'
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
  },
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
  },
  weather() {
    const n = 500, p = new Float32Array(n * 3), R = rng(9);
    for (let i = 0; i < n * 3; i++) p[i] = R();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.wU = { uT: this.uni.uT, uC: { value: this.look }, uCol: { value: new THREE.Color(this.th.dust) } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.wU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'uniform float uT;uniform vec3 uC;varying float a;void main(){vec3 b=vec3(46.,13.,40.);'
        + 'vec3 q=position*b+vec3(uT*(.8+position.y),-uT*.35*(position.x-.6),sin(uT*.4+position.x*30.)*1.2);'
        + 'vec3 w=mod(q-uC,b)-b*.5+uC;w.y=mod(q.y,b.y)+.5;vec4 mv=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*mv;'
        + 'gl_PointSize=(30.+60.*position.z)/-mv.z*1.6;a=.35+.35*sin(uT*2.+position.x*60.);}',
      fragmentShader: 'uniform vec3 uCol;varying float a;void main(){float d=length(gl_PointCoord-.5);'
        + 'gl_FragColor=vec4(uCol,a*smoothstep(.5,.0,d)*.7);}',
    }));
    m.frustumCulled = false;
    this.scene.add(m);
  },
};
