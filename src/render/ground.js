// View, part: the scene of one match (light, terrain, plants, weather)
import * as THREE from 'three';
import { rng, heightAt } from '../map.js';
import { Particles } from './particles.js';
import { Post } from './post.js';
import { bake } from './textures.js';
import { col, NOISE, FOW } from './shared.js';

// a, b: darkest and brightest ground; c: brightest tone of the second surface; tiles: ground, second surface, cliffs
const THEMES = {
  ash: {
    fog: 0x1d120c, sun: 0xffb070, sunI: 3.1, sky: 0x8a6a58, gnd: 0x2a1710, rim: 0x4a78b0, a: [.022, .016, .013], b: [.2, .142, .108],
    c: [.215, .142, .1], cliff: [.2, .14, .11], tiles: ['dirt', 'plates', 'rock'], abyss: [1, .32, .06], dust: 0xffa060,
  },
  rot: {
    fog: 0x0f150e, sun: 0xd8e0a0, sunI: 2.6, sky: 0x66805a, gnd: 0x1a2012, rim: 0x9a5ab0, a: [.01, .015, .008], b: [.14, .165, .07],
    c: [.17, .135, .075], cliff: [.15, .15, .115], tiles: ['grass', 'litter', 'rock'], abyss: [.35, .9, .15], dust: 0xb8ff80,
  },
  aether: {
    fog: 0x0e0f1e, sun: 0xb8c8ff, sunI: 2.8, sky: 0x5c68a0, gnd: 0x1a1428, rim: 0xc07040, a: [.014, .015, .024], b: [.11, .116, .165],
    c: [.125, .132, .185], cliff: [.1, .105, .155], tiles: ['dirt', 'slab', 'rock'], abyss: [.45, .3, 1], dust: 0x90b0ff,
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
    this.fauna();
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
  // Surfaces are drawn once and kept
  tile(name) { return ((this.tiles ||= {})[name] ||= bake(this.r, name, 1024)); },
  composer() { this.post?.dispose(); this.post = new Post(this.r, this.quality === 'high' ? 4 : 0, this.quality !== 'low'); },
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
    const m = new THREE.MeshLambertMaterial(), v = a => `vec3(${a.map(x => x.toFixed(3)).join()})`;
    m.onBeforeCompile = s => {
      Object.assign(
        s.uniforms, this.uni, Object.fromEntries(['tA', 'tB', 'tC'].map((k, i) => [k, { value: this.tile(th.tiles[i]) }])),
        { tG: { value: this.tile('growth') }, }
      );
      s.vertexShader = 'varying vec3 vW;varying vec3 vN;\n'
        + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN=normal;');
      s.fragmentShader = `varying vec3 vW;varying vec3 vN;uniform sampler2D tFow,tA,tB,tC,tG;uniform float uN,uT,uFow;
${NOISE}
vec3 bumpy;float gloss=0.;
`
        + s.fragmentShader.replace('#include <color_fragment>', `vec4 fw=texture2D(tFow,vW.xz/uN);vec3 N0=normalize(vN);
          float n0=vn(vW*.11+3.),n1=vn(vW*.35),n2=vn(vW*1.7),st=smoothstep(.9,.7,N0.y);
          vec2 q=vW.xz/6.5;
          // two shifted copies of the tile, chosen by a slow noise: no repetition catches the eye. One copy moves on while only the other is seen.
          float l=n1*7.,li=floor(l),odd=mod(li,2.),lf=smoothstep(.35,.65,l-li);
          vec4 A=mix(texture2D(tA,q+sin(vec2(3.,7.)*(li+odd))),texture2D(tA,q+sin(vec2(3.,7.)*(li+1.-odd))),mix(lf,1.-lf,odd));
          vec3 c=mix(${v(th.a)},${v(th.b)},A.b*(.72+.56*n1));
          // the second surface comes through where its height wins, that keeps the border sharp
          vec4 B=texture2D(tB,q.yx*vec2(1.23,-1.23)+.37);
          float w2=smoothstep(.55,.62,n0*.7+n2*.3+(B.a-A.a)*.22);
          c=mix(c,mix(${v(th.a)},${v(th.c)},B.b*(.8+.4*n2)),w2);
          A=mix(A,vec4(1.-B.g,B.r,B.b,B.a),w2);
          c*=(.5+.5*smoothstep(.0,.4,A.a))*(.8+.1*vW.y);
          vec2 sl=A.rg*2.-1.;bumpy=vec3(sl.x,0.,sl.y);
          if(st>0.){
            bool side=abs(N0.x)>abs(N0.z);vec3 gx=dFdx(vW)/5.,gy=dFdy(vW)/5.;
            vec4 C=side?textureGrad(tC,vW.zy/5.,gx.zy,gy.zy):textureGrad(tC,vW.xy/5.,gx.xy,gy.xy);vec2 cs=C.rg*2.-1.;
            float k=smoothstep(.25,.6,st+(C.a-.5)*.5);
            c=mix(c,mix(${v(th.a)},${v(th.cliff)},C.b*(.75+.5*n1))*(.45+.55*smoothstep(.05,.5,C.a)),k);
            bumpy=mix(bumpy,(side?vec3(0.,cs.y,cs.x):vec3(cs.x,cs.y,0.))*1.25,k);
          }
          float cm=0.;
          if(fw.g>.01){
            vec4 G=textureGrad(tG,q*1.35,dFdx(q)*1.35,dFdy(q)*1.35);cm=smoothstep(.42,.56,fw.g+(G.a-A.a)*.45+(n2-.5)*.3)*(1.-st);
            vec3 cc=mix(vec3(.03,.012,.014),vec3(.36,.17,.14),G.b)+vec3(.02,.06,.0)*smoothstep(.6,.72,n2)*G.b;
            c=mix(c,cc,cm);bumpy=mix(bumpy,vec3(G.r*2.-1.,0.,G.g*2.-1.)*1.3,cm);gloss=cm*(.4+.6*G.a);
          }
          float ash=0.;
          if(fw.a>.004){
            ash=smoothstep(.12,.45,fw.a+(A.a-.35)*.4+(n2-.5)*.3)*(1.-st);
            c=mix(c,vec3(.012,.011,.012)+vec3(.07,.066,.066)*A.b*A.b,ash*.94);
          }
          vec2 b=min(vW.xz,uN-vW.xz); c*=smoothstep(0.,4.,min(b.x,b.y)); diffuseColor.rgb=c;`)
          .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(N0+bumpy),0.)).xyz);')
          .replace(
            '#include <emissivemap_fragment>',
            `if(cm>0.)totalEmissiveRadiance+=vec3(.25,.6,.05)*smoothstep(.035,.0,abs(n2-.5))*cm*(.5+.5*sin(uT*1.6+n1*12.));
          // embers, brightest along the edge of the burnt ground
          if(ash>0.){
            float hot=smoothstep(.05,.3,fw.a)*smoothstep(.95,.45,fw.a);
            totalEmissiveRadiance+=vec3(1.,.27,.05)*smoothstep(.07,.0,abs(vn(vW*2.1+vec3(0.,uT*.05,0.))-.5))
              *(hot*1.3+ash*.12)*smoothstep(.36,.62,n2*.6+n1*.4)*(.6+.4*sin(uT*2.3+n1*20.));
          }
          totalEmissiveRadiance+=${v(th.abyss)}*smoothstep(-.6,-3.4,vW.y)*(.35+n2*.5);`
          )
          .replace(
            '#include <opaque_fragment>',
            `if(gloss>0.)outgoingLight+=directionalLights[0].color*gloss*.16*pow(max(0.,dot(normal,normalize(directionalLights[0].direction+normalize(vViewPosition)))),42.);
#include <opaque_fragment>\n` + FOW
          );
    };
    m.customProgramCacheKey = () => 'ground-' + sim.map.theme; // the theme is baked into the shader text
    const t = new THREE.Mesh(g, m);
    t.receiveShadow = true;
    this.scene.add(t);
    // the abyss: a glowing flood under a crust that drifts and breaks
    const ab = new THREE.Mesh(new THREE.PlaneGeometry(N, N), new THREE.ShaderMaterial({
      uniforms: { ...this.uni, tP: { value: this.tile('plates') } },
      vertexShader: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;'
        + 'gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
      fragmentShader: `varying vec3 vW;uniform sampler2D tFow,tP;uniform float uN,uT,uFow;${NOISE}
void main(){
  float a=vn(vec3(vW.xz*.5,uT*.1)),b=vn(vec3(vW.xz*1.6+a*2.,uT*.16));
  vec2 q=vW.xz/7.+vec2(uT*.006,a*.12);
  float h=texture2D(tP,q).a*.6+texture2D(tP,q*2.3+.4).a*.4,hot=smoothstep(.62,.18,h+(a-.5)*.9);
  gl_FragColor=vec4(${v(th.abyss)}*(.02+hot*hot*(1.1+b*2.2))+vec3(.012)*h,1.);${FOW}
}`,
    }));
    ab.rotation.x = -Math.PI / 2;
    ab.position.set(N / 2, -3.3, N / 2);
    this.scene.add(ab);
  },
  props() {
    const s = this.sim, map = s.map, pre = 'p_' + map.theme;
    this.statics = [
      ...map.props.map(p => ({
        m: pre + p.k, x: p.x, y: heightAt(map, p.x, p.y) - .05, z: p.y, a: p.a, s: p.big ? p.s : p.s * .38, r: 5,
      })),
      ...(map.marks || []).map(p => ({ m: p.id, x: p.x, y: heightAt(map, p.x, p.y) - .04, z: p.y, a: p.a, s: 1, r: 11 })),
    ];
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
