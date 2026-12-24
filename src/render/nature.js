// View, part: what grows and lives between the armies: plants, trees, stones, herds and birds. The rules know nothing about it, except for
// the bushes that machines can eat (sim.flora).
import * as THREE from 'three';
import { MODELS } from '../models.js';
import { rng, heightAt, LV } from '../map.js';
import { GROWTH } from './options.js';
import { FOW, tm, tq, te, tp, ts } from './shared.js';

const hash = n => { const v = Math.sin(n * 12.9898) * 43758.5; return v - Math.floor(v); };
const TAU = Math.PI * 2, NONE = [.5, .5, .5];
// how thick the small growth stands, and how the four kinds share the ground
const WILD = {
  ash: { thick: .5, mix: [.55, .1, .2, .15] }, rot: { thick: 1.1, mix: [.55, .29, .04, .12] },
  aether: { thick: .5, mix: [.5, .14, .22, .14] },
};
const HERD = { ash: 'c_ash', rot: 'c_rot', aether: 'c_aether' },
  BIRD = { ash: 'c_vulture', rot: 'c_crow', aether: 'c_ray' },
  CRAWL = { ash: 'c_scorp', rot: 'c_beetle', aether: 'c_crab' };

export const nature = {
  // Decides once per map where everything stands
  layout() {
    const { map, N } = this.sim, R = rng(map.seed * 13 + 5), W = N + 1, th = map.theme, wild = WILD[th],
      grid = this.wildAt = new Map(),
      add = (k, x, z, s, small) => {
        const key = (x >> 3) * 100 + (z >> 3), l = grid.get(key) || grid.set(key, []).get(key);
        l.push({ k, x, z, y: heightAt(map, x, z), a: R() * TAU, s, c: Math.floor(z) * N + Math.floor(x), small });
      },
      wave = (x, y, f, o) =>
        .5 + .25 * (Math.sin(x * f + Math.sin(y * f * 1.3 + o) * 1.7 + o) + Math.sin(y * f * 1.1 + Math.sin(x * f * .8 - o) * 1.9 + o * 2)),
      pick = r => {
        let i = 0;
        while (i < 3 && (r -= wild.mix[i]) > 0) i++;
        return i;
      };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = y * N + x, a = map.H[y * W + x], b = map.H[y * W + x + 1], d = map.H[(y + 1) * W + x],
        e = map.H[(y + 1) * W + x + 1], lo = Math.min(a, b, d, e), hi = Math.max(a, b, d, e),
        edge = x < 2 || y < 2 || x >= N - 2 || y >= N - 2;
      if (map.marked?.[c] || lo < -1) continue;
      if (hi - lo > .75) { // the foot of a cliff collects what falls down
        if (R() < .34) {
          const [px, py] = [[x, y, a], [x + 1, y, b], [x, y + 1, d], [x + 1, y + 1, e]].sort((p, q) => p[2] - q[2])[0];
          add('k_' + th + (R() < .55 ? 0 : 1), px + (x + .5 - px) * .45, py + (y + .5 - py) * .45, .5 + R() * .75);
        }
        continue;
      }
      const lone = edge || !map.reachable[c];
      if (lone) {
        if (R() < (edge ? .12 : .16)) { add('t_' + th + (R() < .62 ? 0 : 1), x + R(), y + R(), .7 + R() * .6); continue; }
        if (R() < .1) add('k_' + th + (R() < .5 ? 0 : 1), x + R(), y + R(), .6 + R());
      } else if (R() < .035) add('k_' + th + 2, x + R(), y + R(), .6 + R() * .9, 1);
      const field = wave(x, y, .19, map.seed) * wave(x, y, .47, map.seed + 3) * 2.2;
      for (let n = (field - .18) * wild.thick * 2.6 * (lone ? 1.4 : 1); n > 0; n--) if (R() < n) {
        const k = pick(hash(Math.floor(x / 3) * 31 + Math.floor(y / 3) * 17 + map.seed) * .75 + R() * .25);
        add('f_' + th + k, x + R(), y + R(), .75 + R() * .65, 1);
      }
    }
  },
  // Plants and stones have a material of their own: plain light, no reflections, no close-up patterns. There are thousands of them
  wildMaterial(sway) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }); // leaves have two faces of their own, both lit from above
    m.customProgramCacheKey = () => 'wild' + sway;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uni, { tW: this.wear });
      s.vertexShader = 'attribute vec4 aMat;varying float vGlow;varying vec3 vW,vL,vLn;uniform float uT;\n'
        + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vGlow=aMat.z;vL=position;vLn=normal;
${sway
          ? 'float sw=sin(uT*1.4+instanceMatrix[3].x*.6+instanceMatrix[3].z*.9)+.5*sin(uT*3.1+instanceMatrix[3].x);'
            + 'sw*=min(position.y,1.+position.y*.2);transformed.x+=sw*.07;transformed.z+=sw*.04;'
          : ''}
vW=(instanceMatrix*vec4(transformed,1.)).xyz;`);
      s.fragmentShader = 'varying float vGlow;varying vec3 vW,vL,vLn;uniform sampler2D tFow,tW;uniform float uN,uT,uFow;\n'
        + s.fragmentShader.replace(
            '#include <color_fragment>',
            sway
              ? '#include <color_fragment>\ndiffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.72)*2.1+.022;'
              : `#include <color_fragment>
vec3 la=abs(vLn);vec4 w=texture2D(tW,(la.y>max(la.x,la.z)?vL.xz:la.x>la.z?vL.zy:vL.xy)*.55);diffuseColor.rgb=diffuseColor.rgb*(.85+w.y*.8+w.w*.5)+.012;`
          )
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vGlow;')
          .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + FOW);
    };
    return m;
  },
  // They are only laid out again when the camera has moved on or something was eaten
  plants() {
    this.layout();
    const leafy = this.wildMaterial(1), stony = this.wildMaterial(0), th = this.sim.map.theme,
      make = (id, cap, mat, shadow) => {
        const M = new THREE.InstancedMesh(MODELS[id].geo(0)[0], mat, cap);
        M.userData = { keep: 1, id };
        M.frustumCulled = false;
        M.receiveShadow = true;
        M.castShadow = shadow;
        M.count = 0;
        this.scene.add(M);
        return M;
      };
    this.growth = Object.fromEntries([
      ...[0, 1].map(k => ['bush' + k, make('bush' + k, 1100, leafy, false)]),
      ...[0, 1, 2, 3].map(k => ['f_' + th + k, make('f_' + th + k, 1200, leafy, false)]),
      ...[0, 1].map(k => ['t_' + th + k, make('t_' + th + k, 120, leafy, true)]),
      ...[0, 1, 2].map(k => ['k_' + th + k, make('k_' + th + k, 260, stony, k < 2)]),
    ]);
    this.growthAt = '';
    this.growthFine = 0;
  },
  drawPlants() {
    const s = this.sim, N = s.N, L = this.look, z = this.film ? 36 : this.zoom,
      key = `${L.x >> 2},${L.z >> 2},${z >> 2},${s.floraVer},${s.creepVer},${s.tick >> 5}`;
    const px = this.scale * this.px, fine = px > [1e9, 1e9, 85, 45, 30][this.gfx.models] ? 1 : 0;
    if (fine !== this.growthFine) { // finer shapes when the camera is close
      this.growthFine = fine;
      for (const M of Object.values(this.growth)) M.geometry = MODELS[M.userData.id].geo(fine)[0];
    }
    if (key === this.growthAt) return;
    this.growthAt = key;
    const G = this.growth, n = {}, x0 = Math.max(0, Math.floor(L.x - z * 1.15 - 6)),
      x1 = Math.min(N, L.x + z * 1.15 + 6), y0 = Math.max(0, Math.floor(L.z - z * 1.35 - 6)),
      y1 = Math.min(N, L.z + z * .75 + 6),
      put = (k, x, y, z, a, sx, sy) => {
        const M = G[k], i = n[k] ||= 0;
        if (i >= M.instanceMatrix.count) return;
        tm.compose(tp.set(x, y, z), tq.setFromEuler(te.set(0, a, 0)), ts.set(sx, sy, sx));
        M.setMatrixAt(n[k]++, tm);
      };
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const c = y * N + x;
      if (!s.flora[c]) continue;
      const k = s.creep[c] ? 1 : 0, h = Math.abs(Math.sin(c * 12.9898) * 43758.5) % 1, g = h * 7.7 % 1,
        X = x + .2 + h * .6, Z = y + .2 + g * .6, sc = (k ? .85 : .8) + g * .6;
      put('bush' + k, X, this.groundY(X, Z) - .03, Z, h * 6.28, sc, sc * (.8 + h * .5));
    }
    // small growth gives way to buildings, overgrowth and fire
    const far = z > 46, thick = GROWTH[this.gfx.nature];
    for (let j = y0 >> 3; j <= y1 >> 3; j++) for (let i = x0 >> 3; i <= x1 >> 3; i++) for (const q of this.wildAt.get(i * 100 + j) || []) {
      if (q.small && (s.creep[q.c] || s.ash[q.c] > s.tick || s.occ[q.c] || (far && hash(q.x) < .4) || hash(q.x * 3.1 + q.z) >= thick))
        continue;
      put(q.k, q.x, q.y - .04, q.z, q.a, q.s, q.s);
    }
    for (const k in G) { G[k].count = n[k] || 0; G[k].instanceMatrix.needsUpdate = true; }
  },
  // ---------- animals ----------
  fauna() {
    const { map, N } = this.sim, R = Math.random, th = map.theme, A = this.animals = [], free = (x, z) => this.meadow(x, z);
    this.flocks = [];
    if (!this.gfx.nature) return;
    const spot = (far = 14) => {
      for (let t = 0; t < 80; t++) {
        const x = 5 + R() * (N - 10), z = 5 + R() * (N - 10);
        if (free(x, z) && map.bases.every(b => Math.hypot(b.x - x, b.y - z) > far)) return [x, z];
      }
      return null;
    };
    for (let i = 0; i < N / 26; i++) {
      const p = spot();
      if (!p) continue;
      const herd = { x: p[0], z: p[1], t: R() * 9 };
      for (let k = 0; k < 3 + R() * 4; k++) A.push({
        kind: 'herd', m: HERD[th], herd, x: p[0] + (R() - .5) * 5, z: p[1] + (R() - .5) * 5, yaw: R() * TAU,
        s: .85 + R() * .3 - (k > 3 ? .25 : 0), t: R() * 6,
        mv: 0, w: R() * 9, eat: 0, run: 0, go: null, seed: R(),
      });
    }
    for (let i = 0; i < N / 70; i++) { // a few small birds, they must not be mistaken for units
      const p = spot(6) || [N / 2, N / 2],
        flock = { x: p[0], z: p[1], a: R() * TAU, up: 1, t: R() * 20, high: th === 'aether' ? 3.4 : 6 + R() * 2.5 };
      this.flocks.push(flock);
      for (let k = 0; k < 3 + R() * 2; k++) A.push({
        kind: 'bird', m: BIRD[th], flock, x: p[0], z: p[1], y: 9, yaw: 0, s: .4 + R() * .12, a: R() * TAU, r: 1.6 + R() * 4, o: R() * 1.6,
        w: R() * 9, air: 1, t: R() * 9, seed: R(),
      });
    }
    for (let i = 0; i < N / 5; i++) {
      const p = spot(4);
      if (p) A.push({
        kind: 'crawl', m: CRAWL[th], x: p[0], z: p[1], yaw: R() * TAU, s: .9 + R() * .5, w: 0, mv: 0, t: R() * 4, hide: 0, seed: R(),
      });
    }
  },
  meadow(x, z) {
    const { map, N } = this.sim, c = Math.floor(z) * N + Math.floor(x);
    return x > 2 && z > 2 && x < N - 2 && z < N - 2 && !map.cliff[c] && map.reachable?.[c] && heightAt(map, x, z) > -.5;
  },
  // Something loud happened
  scare(x, z, r) {
    for (const f of this.flocks || []) if (!f.up && Math.hypot(f.x - x, f.z - z) < r + 4) { f.up = 1; f.t = 14 + Math.random() * 20; }
    for (const a of this.animals || []) if (a.kind !== 'bird' && Math.hypot(a.x - x, a.z - z) < r) this.flee(a, x, z);
  },
  flee(a, x, z) {
    const w = Math.atan2(a.z - z, a.x - x) + (Math.random() - .5) * .9, d = a.kind === 'herd' ? 7 + Math.random() * 6 : 2.5;
    a.go = [a.x + Math.cos(w) * d, a.z + Math.sin(w) * d];
    a.run = 1;
    a.t = 5;
    if (a.herd) { a.herd.x += Math.cos(w) * 3; a.herd.z += Math.sin(w) * 3; }
  },
  drawAnimals(dt, near) {
    const s = this.sim, R = Math.random, T = this.time, u = this.wildU ||= { a: 9, sg: 0, shots: 0 }, look = this.look;
    if (!this.animals) return;
    const danger = (a, r) => s.near(a.x, a.z, r, e => e.kind === 'u' && !e.def.inert)[0];
    for (const f of this.flocks) {
      f.t -= dt;
      f.a += dt * .05;
      if (f.up) {
        f.x += Math.cos(f.a * 3) * dt * .9;
        f.z += Math.sin(f.a * 2.3) * dt * .9;
        if (f.x < 8 || f.z < 8 || f.x > s.N - 8 || f.z > s.N - 8) { f.x += (s.N / 2 - f.x) * dt * .05; f.z += (s.N / 2 - f.z) * dt * .05; }
        if (f.t < 0 && f.high > 4) {
          // carrion first, any quiet meadow otherwise
          const r = s.remains[Math.floor(R() * s.remains.length)],
            x = r && R() < .6 ? r.x : f.x + (R() - .5) * 8, z = r && R() < .6 ? r.y : f.z + (R() - .5) * 8;
          f.t = 3;
          if (this.meadow(x, z) && !danger({ x, z }, 6)) Object.assign(f, { x, z, up: 0, t: 14 + R() * 24 });
        }
      } else if (f.t < 0 || (Math.floor(T * 3) !== Math.floor((T - dt) * 3) && danger(f, 4.6))) { f.up = 1; f.t = 15 + R() * 25; }
    }
    for (const a of this.animals) {
      const vis = near(a.x, a.z, 3);
      if (!vis && (a.id = (a.id || 0) + 1) % 8) continue; // out of sight they only think now and then
      const d = vis ? dt : dt * 8;
      a.t -= d;
      if (a.kind === 'bird') this.fly(a, d);
      else {
        if (a.t < 0 || (a.look = (a.look || R() * .5) - d) < 0) {
          a.look = .35;
          const e = danger(a, a.kind === 'herd' ? 5 : 1.8);
          if (e) this.flee(a, e.x, e.y);
        }
        if (a.t < 0) {
          a.run = 0;
          if (a.kind === 'herd') {
            const h = a.herd;
            if (R() < .06) {
              const x = h.x + (R() - .5) * 16, z = h.z + (R() - .5) * 16;
              if (this.meadow(x, z)) { h.x = x; h.z = z; }
            }
            const far = Math.hypot(a.x - h.x, a.z - h.z) > 5;
            a.go = far || R() < .45 ? [h.x + (R() - .5) * 6, h.z + (R() - .5) * 6] : null;
            a.feed = !a.go && R() < .75;
            a.t = 2 + R() * 5;
          } else {
            a.go = R() < .6 ? [a.x + (R() - .5) * 3, a.z + (R() - .5) * 3] : null;
            a.t = .6 + R() * 2.4;
          }
        }
        let v = 0;
        if (a.go) {
          const dx = a.go[0] - a.x, dz = a.go[1] - a.z, l = Math.hypot(dx, dz), w = Math.atan2(dz, dx);
          a.yaw += Math.atan2(Math.sin(w - a.yaw), Math.cos(w - a.yaw)) * Math.min(1, d * (a.run ? 9 : 4));
          v = a.kind === 'herd' ? (a.run ? 5.4 : .85) : a.run ? 3.2 : 1.1;
          const x = a.x + Math.cos(a.yaw) * v * d, z = a.z + Math.sin(a.yaw) * v * d;
          if (l < .3) a.go = null;
          else if (this.meadow(x, z)) {
            a.x = x;
            a.z = z;
          } else {
            a.go = [a.x - dx * .5 + (R() - .5) * 4, a.z - dz * .5 + (R() - .5) * 4];
            if (R() < .2) a.go = null;
          }
        }
        a.mv += ((v ? 1 : 0) - a.mv) * Math.min(1, d * 8);
        a.gallop = (a.gallop || 0) + (a.run - (a.gallop || 0)) * Math.min(1, d * 6);
        a.w += v * d * (a.kind === 'herd' ? (a.run ? .42 : 1) : 1);
        a.eat = (a.eat || 0) + ((a.feed && !v ? 1 : 0) - (a.eat || 0)) * Math.min(1, d * 3);
      }
      if (!vis || !this.lit(a.x, a.z)) continue;
      Object.assign(u, { t: T + a.seed * 30, w: a.w, mv: a.mv || 0, wk: a.eat || 0, aim: a.gallop || 0, fire: a.air || 0 });
      const b = this.model(a.m), y = a.kind === 'bird' ? a.y : this.groundY(a.x, a.z);
      this.put(b, this.solve(b, a.x, y, a.z, a.yaw, a.s, u, a.bank || 0), NONE, 999, 0, 0, a.seed);
    }
    void look;
  },
  fly(a, d) {
    const f = a.flock, ray = f.high < 4;
    a.a += d * (ray ? .32 : .5) * (1 + a.o * .2);
    const tx = f.x + Math.cos(a.a) * (f.up ? a.r + 2.5 : a.r * .55),
      tz = f.z + Math.sin(a.a * (f.up ? 1 : 1.7)) * (f.up ? a.r + 2.5 : a.r * .55),
      g = Math.max(this.groundY(a.x, a.z), LV * .5), dx = tx - a.x, dz = tz - a.z,
      l = Math.hypot(dx, dz) || 1, down = !f.up && l < 1.2 && a.y - g < .25,
      ty = f.up ? g + f.high + a.o : g + (l > 1.2 ? .8 + l * .3 : 0);
    if (down) {
      a.air += (0 - a.air) * Math.min(1, d * 7);
      a.y = g;
      a.eat = 1;
      a.bank = 0;
      return;
    }
    a.air += (1 - a.air) * Math.min(1, d * 6);
    a.eat = 0;
    const v = Math.min(ray ? 1.5 : 4.4, l * 1.6 + .4), w = Math.atan2(dz, dx), t = Math.atan2(Math.sin(w - a.yaw), Math.cos(w - a.yaw));
    a.yaw += t * Math.min(1, d * 3.4);
    a.bank = (a.bank || 0) + (Math.max(-.6, Math.min(.6, t)) - (a.bank || 0)) * Math.min(1, d * 3);
    a.x += Math.cos(a.yaw) * v * d;
    a.z += Math.sin(a.yaw) * v * d;
    a.y += Math.max(-3 * d, Math.min(3.4 * d, ty - a.y));
    a.w += d;
  },
};
