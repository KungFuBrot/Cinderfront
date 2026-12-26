// View, part: how buildings come into being, and how a main building is raised to its next tier. Nothing appears at once: Survivors put up
// scaffolding, a frame and then plate after plate, Robots and Elites print the house upwards out of a frame or a plan of light, and what
// belongs to the Mutants grows out of the ground
import * as THREE from 'three';
import { LANDING } from '../data.js';
import { FXCOL, size } from './shared.js';
import { RAY } from './light.js';
import { STAR, GOO } from './particles.js';

const R = Math.random, { sin, cos, max, min, PI } = Math, S = new THREE.Matrix4(), W = new THREE.Matrix4();
const ease = k => k * k * (3 - 2 * k), WOOD = [.3, .2, .11], STEEL = [.2, .21, .24], WHITE = [.75, .9, 1];
const still = { t: 0, w: 0, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0, open: 1 };
export const PLATES = .8; // the plates of one level come one after the other: so far apart in height, see the cut in render.js
// Parts that a tier adds, from which to which height they reach, and where they stand
const NEW = {
  s: [0, 0, { parts: ['up2', 'watch2'], lo: 1.2, hi: 3.9, at: [1.1, 1.25, -.35, .5] }, { parts: ['gun3', 'tube3'], lo: 2.3, hi: 4.9, at: [1.1, 2.35, -.35, .4] }],
  r: [0, 0, { parts: ['halo2'], lo: 2.2, hi: 3.3 }, { parts: ['halo3', 'needle3'], lo: 3.7, hi: 7 }],
  e: [0, 0, { parts: ['fins2'], lo: 1, hi: 3.9 }, { parts: ['spire3', 'ring3'], lo: 2.7, hi: 5.2 }],
};

export const raise = {
  // A building that is not finished yet. Returns false if there is nothing to be seen of it
  construct(e, b, st, x, g, z, u, dt, ring, hurt) {
    const f = e.def.f, n = e.def.size, H = b.M.h, team = this.teamCol(e.pl), lit = this.lit(x, z), T = this.time;
    if (f === 'm') { this.sprouting(e, b, st, x, g, z, u, dt, hurt); return true; }
    const A = (this.sim.tick + this.alpha - e.born) * .05;
    let p = e.prog, y = g, lights = 0;
    if (f === 'r') {
      const fall = A / LANDING.shot, t = LANDING.shot + .8;
      this.kit(e, x, g, z, fall, n, min(1, max(0, A - LANDING.shot - .25) / 1.4));
      if (fall < 1) { ring(x, g, z, n * .55 + (1 - fall) * 1.6, 0xff3a20); return false; }
      p = max(0, (A - t) / (e.def.t - t));
      p = min(p, 1) * .5 + e.prog * .5; // it can be faster than the clock
    } else if (f === 'e' && e.def.hq) { this.arrive(e, b, x, g, z, A, u, dt, hurt, ring); return true; }
    else if (f === 'e') {
      lights = 5;
      const hang = this.haul(e, b, x, g, z, A, n, dt), low = LANDING.lower / e.def.t;
      if (hang < 0) return false;
      y += hang;
      p = .16 + .84 * max(0, (e.prog - low) / (1 - low)); // the cruiser brings the foundation, the rest is made here
    }
    const cut = y + .12 + (H + PLATES) * p, mats = this.solve(b, x, y, z, 0, 1, u);
    this.put(b, mats, team, cut, hurt, lights);
    if (f === 's') {
      const up = min(1, p * 14), F = this.model('s_scaf'), q = n / 3, top = 4.4 * q;
      this.put(b, mats, WOOD, min(cut + 1.1, y + H + .1), cut - PLATES, 7);
      // the scaffolding is always one floor ahead, and is taken down at the end
      this.put(F, this.solve(F, x, g, z, 0, q * 1.04, still), WOOD, g + .2 + (p > .9 ? top * (1 - p) * 10 : min(top + 1, (H * p + 1.6) * up)), 0, .3);
    } else if (f === 'r') this.put(b, mats, STEEL, min(cut + 1.5, y + H + .1), cut - PLATES, 7);
    else if (y === g && p < 1) this.put(b, mats, [.25, .62, 1], 999, 0, 6);
    if (lit && !(f === 'e' && y > g)) this.workers(f, x, z, e.r, min(cut - PLATES * .5, y + H), g, dt, e.crew === undefined || f !== 's' || e.crew > this.sim.tick - 5);
    if (lit && f === 'e' && y > g && R() < dt * 5) this.pAdd.add(x + (R() - .5) * n, y, z + (R() - .5) * n, 0, -1, 0, .5, .16, .02, ...FXCOL.e, 1);
    st.hum = T;
    return true;
  },
  // The main building of the Elites is a ship: it comes by itself, sets down, and unfolds what it has brought along
  arrive(e, b, x, g, z, A, u, dt, hurt, ring) {
    const low = LANDING.lower, in1 = 2.5, team = this.teamCol(e.pl), n = e.def.size, q = A < in1 ? 1 - A / in1 : 0, k = min(1, max(0, (A - in1) / (low - in1))),
      Y = g + (A < low ? 3.6 * (1 - ease(k)) + q * q * 15 : 0), X = x - q * q * 46, out = A < low ? .12 * k : .12 + .88 * max(0, (e.prog - low / e.def.t) / (1 - low / e.def.t));
    u.out = out;
    const mats = this.solve(b, X, Y, z, 0, 1, u, 0, -min(.3, q * 1.4) * (q > .02), 0);
    this.put(b, mats, team, 999, hurt, A < low ? 0 : .45 * (1 - out));
    if (A < low) {
      if (this.lit(x, z)) { ring(x, g, z, n * .62, 0x58b0ff); this.jets(X, Y, z, g, n, q > 0 ? .8 : 1, dt, 1 - min(1, (Y - g) / 4)); }
      if (q > 0) for (const s of [-1, 1]) {
        const v = 1.2 + q * 5;
        this.beam(X - 2.1, Y + 1.42, z + s * .5, X - 2.1 - v, Y + 1.42 + q, z + s * .5, .3, [.35, .7, 1], .03, 1.7, RAY);
        if (R() < .8) this.pSmoke.add(X - 2.6, Y + 1.4, z + s * .5, -5 + R(), .3, (R() - .5), 1.8 + R(), .35, 2, .6, .66, .74, .22, 0, .8);
      }
      return;
    }
    if (!this.lit(x, z) || out > .98) return;
    if (out > .2) this.put(b, this.solve(b, x, Y, z, 0, 1, { ...u, out: 1 }), [.25, .62, 1], 999, 0, 6); // the plan of what is still to come
    this.workers('e', x, z, e.r * .8, g + 1 + 2.4 * out, g, dt);
  },
  // Four engines that hold a house in the air. near: 0 high up, 1 just above the ground
  jets(x, y, z, g, n, full, dt, near) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const X = x + a * n * .3, Z = z + b * n * .3, l = (1.1 + R() * .4) * (.6 + full * .8);
      this.beam(X, y + .5, Z, X, max(g, y + .3 - l), Z, .11 + full * .05, [.3, .62, 1], .03, .8, RAY);
      this.pAdd.add(X, y + .35, Z, 0, -3, 0, .1, .9, .5, .4, .75, 1, .8);
      if (near > 0 && R() < dt * 30 * near) { // dust rolls away from under it
        const w = Math.atan2(b, a) + (R() - .5) * 1.6, v = 2 + R() * 2.5;
        this.pSmoke.add(X, g + .15, Z, cos(w) * v, .35, sin(w) * v, 1.3 + R() * .6, .5, 2.1, .42, .39, .36, .34 * near + .1, 0, 1.4);
      }
    }
    if (near > .1) this.glow(x, z, n * 1.5, [.35, .65, 1], .5 * near, .05);
  },
  // Whoever is at work around the edge of what is finished: sparks, lasers, light
  workers(f, x, z, r, y, g, dt, busy = true) {
    const T = this.time;
    if (!busy) return;
    if (f === 's') {
      if (R() < dt * 9) { const a = R() * 6.28, q = r * (.5 + R() * .45); this.weld(x + cos(a) * q, y, z + sin(a) * q, [1, .75, .4]); }
      if (R() < dt * 4) this.pSmoke.add(x + (R() - .5) * r * 2, g + .2, z + (R() - .5) * r * 2, .2, .4, 0, 1.4, .3, 1.3, .4, .33, .26, .3);
      if (R() < dt * 1.5) this.onWork?.('hammer', x, z);
      return;
    }
    const C = f === 'r' ? [1, .22, .1] : [.35, .68, 1];
    for (let i = 0; i < 4; i++) { // arms of the kit, or drones, that draw along the edge
      const a = (f === 'r' ? .785 + i * 1.571 : T * (i % 2 ? -.7 : .55) + i * 1.57), q = r * (f === 'r' ? 1 : 1.25), X = x + cos(a) * q, Z = z + sin(a) * q, Y = y + (f === 'r' ? .9 : .7 + sin(T * 2 + i) * .15);
      if (f === 'e') this.pAdd.add(X, Y, Z, 0, 0, 0, .06, .42, .35, .6, .85, 1, 1, 0, 0, STAR);
      if (R() > dt * 11) continue;
      const w = R() * 6.28, d = r * (.2 + R() * .7), X2 = x + cos(w) * d, Z2 = z + sin(w) * d;
      this.beam(X, Y, Z, X2, y, Z2, .03, C, .1, f === 'r' ? 1.7 : 1.1);
      this.pAdd.add(X2, y, Z2, 0, 0, 0, .1, .6, .3, ...(f === 'r' ? [1, .6, .4] : [.6, .85, 1]), 1, 0, 0, STAR);
      if (R() < .5) this.spark(X2, y, Z2, 3, f === 'r' ? [1, .5, .25] : [.6, .85, 1], 2.2, .08);
    }
    if (R() < dt * 1.3) this.onWork?.(f === 'r' ? 'weld' : 'print', x, z);
  },
  // Everything that grows: first a mound with roots around it, then it stretches towards the light
  sprouting(e, b, st, x, g, z, u, dt, hurt) {
    const k = max(0, min(1, e.prog)), T = this.time, pod = !!e.uid, wide = pod ? .3 + .7 * ease(k) : .16 + .84 * ease(min(1, k * 1.25)) ** .8, high = pod ? wide : .05 + .95 * ease(k),
      beat = 1 + sin(T * 4.2 + st.seed * 9) * .02 * (1 - k * .5), mats = this.solve(b, x, g, z, st.yaw, e.scale, u), lit = this.lit(x, z);
    S.makeScale(wide * beat, high / beat, wide * beat).setPosition(x * (1 - wide * beat), g * (1 - high / beat), z * (1 - wide * beat));
    for (const m of mats) m.premultiply(S);
    this.put(b, mats, this.teamCol(e.pl), 999, hurt + max(0, sin(T * 3.1 + st.seed * 9)) * .07 * (1 - k), 0, st.seed);
    if (pod || !lit) return;
    const root = this.model('fx_vine'), n = 5 + e.def.size, up = min(1, k * 7) * min(1, (1 - k) * 4);
    for (let i = 0; i < n && up > .02; i++) { // vines feel their way up around it, and sink back at the end
      const a = i / n * 6.28 + st.seed * 6 + sin(T * .3 + i) * .1, q = e.r * (.55 + .55 * wide);
      still.t = T * .8 + i * 1.7;
      this.put(root, this.solve(root, x + cos(a) * q, g - (1 - up) * 1.3, z + sin(a) * q, PI - a, (.65 + e.def.size * .17) * (.5 + .5 * up), still), this.teamCol(e.pl), 999, 0, 0, i / n);
    }
    if (R() < dt * 16) { // pollen and leaves
      const a = R() * 6.28, q = e.r * (.3 + R() * .8);
      this.pAdd.add(x + cos(a) * q, g + .1 + R() * b.M.h * high, z + sin(a) * q, cos(a + 1.6) * .7, .7 + R() * .6, sin(a + 1.6) * .7, 1.3, .1, .03, .65, 1, .3, 1);
    }
    if (R() < dt * 5) this.pSmoke.add(x + (R() - .5) * e.r * 2, g + .08, z + (R() - .5) * e.r * 2, (R() - .5), 1.6 + R(), (R() - .5), .7, .12, .1, .2, .13, .07, 1, 7, .3, GOO);
    if (R() < dt * 1.6 && this.sprouts?.length < 80) {
      const a = R() * 6.28;
      this.sprouts.push({ x: x + cos(a) * e.r * 1.15, z: z + sin(a) * e.r * 1.15, t: 0, a: R() * 6.28, k: .5 + R() * .4, pl: e.pl, seed: R(), calm: 1 });
    }
    if (R() < dt * .9) this.onWork?.('grow', x, z);
  },
  // A main building on its way to the next tier: its new parts are put together where they will stay
  raising(e, b, x, y, z, u, dt) {
    const j = e.q[0], f = e.def.f, k = min(1, j.t / j.T), N = NEW[f]?.[j.tier], team = this.teamCol(e.pl), lit = this.lit(x, z), H = b.M.h;
    if (!N) { // it grows by itself
      if (!lit) return;
      const a = R() * 6.28, q = e.r * (.6 + R() * .5);
      if (R() < dt * 22) this.pAdd.add(x + cos(a) * q, y + .1 + R() * H, z + sin(a) * q, cos(a + 1.6) * .9, .9 + R() * .8, sin(a + 1.6) * .9, 1.4, .13, .03, .65, 1, .3, 1);
      if (R() < dt * .9) this.wave(x, y + .05, z, e.r * 1.9, [.5, 1, .3], 1.2, .5);
      if (R() < dt * 2 && this.sprouts?.length < 80) this.sprouts.push({ x: x + cos(a) * e.r * 1.15, z: z + sin(a) * e.r * 1.15, t: 0, a, k: .8, pl: e.pl, seed: R(), calm: 1 });
      if (R() < dt * .9) this.onWork?.('grow', x, z);
      return;
    }
    const was = u.tier;
    u.tier = j.tier;
    const mats = this.solve(b, x, y, z, 0, 1, u), own = b.M.parts, cut = y + N.lo + (N.hi - N.lo + PLATES) * k;
    u.tier = was;
    W.makeScale(.0001, .0001, .0001);
    for (let i = 0; i < mats.length; i++) if (!N.parts.includes(own[i].n)) mats[i].multiply(W);
    this.put(b, mats, team, cut, 0, f === 'e' ? 5 : 0);
    if (f === 'e') this.put(b, mats, [.25, .62, 1], 999, 0, 6); else this.put(b, mats, f === 's' ? WOOD : STEEL, cut + 1.2, cut - PLATES, 7);
    if (N.at) {
      const [X, Y, Z, q] = N.at, F = this.model('s_scaf');
      this.put(F, this.solve(F, x + X, y + Y, z + Z, 0, q, still), WOOD, y + Y + .1 + (k > .92 ? 4.4 * q * (1 - k) * 12.5 : min(4.4 * q, (N.hi - N.lo) * k + 1.3) * min(1, k * 14)), 0, .3);
    }
    if (!lit) return;
    const o = N.at || [0, 0, 0];
    this.workers(f, x + o[0], z + o[2], N.at ? .8 : e.r * .85, min(y + N.hi, cut - PLATES * .5), y, dt);
    if (f === 'e' && R() < dt * .5) this.wave(x, y + .05, z, e.r * 1.7, WHITE, .9, .5);
  },
};
