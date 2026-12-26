// View, part: super units while they are being put together, and the favours that come with the tiers
import * as THREE from 'three';
import { UNITS, DT } from '../data.js';
import { FXCOL, V3, size } from './shared.js';
import { TRACE } from './light.js';
import { GOO, STAR } from './particles.js';

const R = Math.random, { sin, cos, max, min } = Math, M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), O = new V3();
const ease = k => k * k * (3 - 2 * k), EMBER = [1, .62, .25], RED = [1, .2, .1], BLUE = [.4, .72, 1], GREEN = [.5, .9, .2];
const calm = { t: 0, w: 0, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0, hp: 1 };

export const works = {
  // b.q[0] is a super unit: k of it is finished. Survivors and Robots mount it part by part, the Deep One surfaces, the cruiser is light
  // first
  assemble(e, x, g, z, dt) {
    const j = e.q[0], d = j && UNITS[j.u];
    if (!d) return;
    const T = this.time, k = min(1, j.t / j.T), b = this.model(d.id), sc = size(b.M),
      team = this.teamCol(e.pl), f = d.f, lit = this.lit(x, z);
    calm.t = f === 'm' ? T : .4;
    if (d.id === 'm_col') { // in a drop of sap between the roots, no larger than the hollow lets it
      const up = ease(k), q = sc * (.12 + .34 * up), beat = max(0, sin(T * 3.2));
      this.put(b, this.solve(b, x, g + 1.15 - up * .55 + sin(T * 1.3) * .05, z, .9 + sin(T * .3) * .3, q, calm), team, 999, beat * .16 * (1 - k * .5));
      if (lit) {
        this.bubble(x, g + .35, z, .9 + up * 1.15, [1, .74, .3], .1, .1 + beat * .05);
        if (R() < dt * (8 + k * 14)) { // life comes down from the right, death from the left
          const s = R() < .5 ? 1 : -1, a = (R() - .5) * 2.2 + (s > 0 ? 0 : Math.PI), X = x + cos(a) * 2.1, Z = z + sin(a) * 2.1;
          this.pAdd.add(X, g + 1 + R() * 2, Z, (x - X) * .9, -.3, (z - Z) * .9, 1, .13, .04, ...(s > 0 ? [.55, 1, .35] : [1, .16, .08]), 1);
        }
        if (R() < dt * .9) this.wave(x, g + .1, z, 2.6, [.6, 1, .35], .9, .5);
      }
      return;
    }
    if (f === 'm') {
      const up = ease(k), y = g - (1 - up) * b.M.h * sc * .92 + sin(T * 1.3) * .06;
      this.put(
        b, this.solve(b, x, y, z, 1.2 + sin(T * .4) * .12, sc * (.55 + .45 * up), calm), team, 999, max(0, sin(T * 3.2)) * .12 * (1 - k)
      );
      if (lit) {
        if (R() < dt * (5 + k * 9)) {
          const a = R() * 6.28, r = .5 + R() * 1.4;
          this.pSmoke.add(x + cos(a) * r, g + .36, z + sin(a) * r, 0, .5, 0, .5, .06, .22 + R() * .2, .05, .07, .03, 1, 0, 0, GOO);
          if (R() < .4) this.goo(x + cos(a) * r, g + .4, z + sin(a) * r, 3, 2.4, undefined, .1);
        }
        if (R() < dt * 1.1) this.wave(x, g + .3, z, 2.2, GREEN, .9, .5);
        if (R() < dt * 4) this.pSmoke.add(x + (R() - .5) * 3, g + .5, z + (R() - .5) * 3, .1, .5, 0, 2.2, .6, 2, .1, .16, .05, .35);
      }
      return;
    }
    const y = g + (f === 'e' ? 1.7 + sin(T * .8) * .08 : f === 'r' ? .32 : .12), yaw = f === 'e' ? .785 : f === 'r' ? .8 : 0;
    if (f === 'e') {
      const h = b.M.h * sc, cut = y - h * .5 + h * 1.45 * k, mats = this.solve(b, x, y, z, yaw, sc, calm);
      this.put(b, mats, team, cut, max(0, 1 - (1 - k) * 40) * .6);
      if (k < 1) this.put(b, this.solve(b, x, y, z, yaw, sc * (1 + sin(T * 31) * .0015), calm), [.25, .62, 1], 999, 0, 6);
      if (lit) for (let i = 0; i < 4; i++) if (R() < dt * 9) { // the drones weld along the edge of what is already there
        const a = T * (i % 2 ? -.6 : .5) + i * 1.57, r = d.r * (.25 + R() * .7), q = R() * 6.28,
          X = x + cos(q) * r, Z = z + sin(q) * r * .7;
        this.beam(x + cos(a) * 1.9, y + .8, z - sin(a) * 1.9, X, cut, Z, .03, BLUE, .09, 1.6);
        this.pAdd.add(X, cut, Z, 0, 0, 0, .1, .55, .3, .6, .85, 1, 1, 0, 0, STAR);
        if (R() < .4) this.spark(X, cut, Z, 3, [.6, .85, 1], 2, .07);
      }
      return;
    }
    const mats = this.solve(b, x, y, z, yaw, sc, calm), n = mats.length, at = k * (n + .15);
    for (let i = 0; i < n; i++) {
      const q = min(1, at - i);
      if (q <= .02) { mats[i].multiply(M1.makeScale(.0001, .0001, .0001)); continue; }
      if (q >= 1) continue;
      const w = 1 - ease(min(1, q * 1.25)), a = i * 2.4; // the last bit of the time it only gets screwed on
      O.setFromMatrixPosition(mats[i]);
      if (w > 0) {
        if (f === 's') M2.makeTranslation(sin(T * 1.4 + i) * w * .5, w * (4.6 - (O.y - y) * .6), cos(T * 1.1 + i) * w * .4);
        else M2.makeTranslation(cos(a) * w * 2.6, w * 1.1, sin(a) * w * 2.6);
        mats[i].premultiply(M2);
        if (f === 's' && lit) { // it hangs on the chain of the crane
          const X = O.x + sin(T * 1.4 + i) * w * .5, Z = O.z + cos(T * 1.1 + i) * w * .4, Y = O.y + w * (4.6 - (O.y - y) * .6);
          for (const s of [-1, 1]) this.beam(X + s * .3, Y + .2, Z, X, g + 5.1, Z, .025, [.28, .25, .22], .03, .5, TRACE);
        }
        if (f === 'r' && lit && R() < dt * 30) this.beam(
          x + cos(a) * 2.2, g + 2.6, z + sin(a) * 2.2, O.x + cos(a) * w * 2.6, O.y + w * 1.1, O.z + sin(a) * w * 2.6, .03, RED, .06, 1.4
        );
      } else if (lit && R() < dt * 16) {
        const X = O.x + (R() - .5) * .9, Y = O.y + (R() - .4) * .7, Z = O.z + (R() - .5) * .9;
        this.spark(X, Y, Z, 5, f === 's' ? EMBER : [1, .45, .25], 3, .08);
        this.pAdd.add(X, Y, Z, 0, 0, 0, .09, .9, .5, f === 's' ? .75 : 1, f === 's' ? .85 : .4, f === 's' ? 1 : .3, 1, 0, 0, STAR);
      }
    }
    this.put(b, mats, team);
    if (f === 'r') this.put(b, this.solve(b, x, y, z, yaw, sc, calm), [1, .12, .06], 999, 0, 6);
  },
  // It is finished and leaves the works
  unveil(b, d) {
    const x = b.x, z = b.y, g = this.groundY(x, z), f = d.f, c = FXCOL[f];
    if (!this.lit(x, z)) return;
    this.flash(x, g + 1.6, z, 7, c, .25);
    this.glow(x, z, 9, c, .9, 1.4, 2);
    for (let i = 0; i < 3; i++) this.wave(x, g + .1, z, 6 + i * 2.5, c, .7 + i * .25, .9, i * .16);
    this.shock(x, g + 1, z, 8, .7, .7);
    this.shakeAt(x, z, .7);
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * 6.28 + R() * .1, v = 3.5 + R() * 3;
      this.pSmoke.add(
        x + cos(a) * 1.6, g + .25, z + sin(a) * 1.6, cos(a) * v, .5 + R(), sin(a) * v, 1.5 + R(), .6, 2.4,
        ...(f === 'm' ? [.12, .2, .05] : [.42, .39, .36]), .5, 0, 1.6
      );
    }
    if (f === 'm') {
      this.goo(x, g + .8, z, 46, 8);
      for (let i = 0; i < 4; i++) this.wave(x, g, z, 9, [.62, .25, 1], .9, .9, i * .2);
    } else this.spark(x, g + 1.4, z, 70, f === 'e' ? [.6, .85, 1] : EMBER, 8, .12);
  },
  // A main building reaches the next tier
  risen(e) {
    const f = this.sim.players[e.pl].f, c = FXCOL[f], g = this.groundY(e.x, e.y);
    if (!this.lit(e.x, e.y)) return;
    // everybody has watched it grow, so the end of it is only a breath of light
    for (let i = 0; i < e.lvl; i++) this.wave(e.x, g, e.y, 6 + i * 3, c, 1.2, .5, i * .25);
    this.glow(e.x, e.y, 6, c, .35, 1.4, 3);
    if (f === 'm') this.petals(e.x, g + 2.5, e.y, 60, 4, 1.6);
    else this.spark(e.x, g + 3, e.y, 24, f === 'e' ? [.6, .85, 1] : EMBER, 4, .1);
  },
  // One step of the World Mammoth: flowers shoot up all around the foot, and before the next one falls they are dead
  footfall(e) {
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y), n = this.gfx.effects === 0 ? 4 : 9;
    for (let i = 0; i < n && this.sprouts.length < 90; i++) {
      const a = i / n * 6.28 + R() * .5, d = .7 + R() * 1.7;
      this.sprouts.push({ x: e.x + cos(a) * d, z: e.y + sin(a) * d, t: -R() * .35, a: R() * 6.28, k: .9 + R() * .8, pl: e.pl, seed: R() });
    }
    this.dust(e.x, g, e.y, 1.5);
    this.wave(e.x, g, e.y, 2.6, [.55, 1, .3], .55, .9);
    this.wave(e.x, g, e.y, e.r, [.85, .08, .05], 1.1, .5, .22);
    this.shakeAt(e.x, e.y, .16);
    for (const u of this.sim.near(e.x, e.y, e.r, u => u.kind === 'u' && u.id !== e.id && !u.def.air)) { // it goes out of the one and into the other
      const h = this.groundY(u.x, u.y) + .5, foe = this.sim.hostile(e.pl, u.pl);
      if (!foe && u.pl !== e.pl) continue;
      for (let i = 0; i < 4; i++) {
        const q = R() * .5;
        if (foe) this.pAdd.add(u.x, h + q, u.y, (e.x - u.x) * .9, .8, (e.y - u.y) * .9, .9, .12, .03, 1, .14, .08, 1);
        else this.pAdd.add(u.x + (R() - .5) * u.r, h - .3 + q, u.y + (R() - .5) * u.r, 0, 1.3, 0, .9, .13, .03, .5, 1, .3, 1);
      }
    }
  },
  drawSprouts(dt) {
    if (!this.sprouts?.length) return;
    const live = this.model('fx_bloom'), dead = this.model('fx_rot');
    for (const s of this.sprouts) {
      s.t += dt;
      if (s.t < 0) continue;
      const y = this.groundY(s.x, s.z), up = min(1, s.t / .3), over = s.t < .3 ? sin(up * 1.9) * 1.06 : 1, team = this.teamCol(s.pl);
      calm.t = this.time + s.seed * 9;
      if (s.t < 1.7) this.put(live, this.solve(live, s.x, y, s.z, s.a, s.k * max(.02, over) * (s.calm ? 1 : 1 - max(0, s.t - 1.45) * 1.6), calm), team, 999, max(0, 1 - s.t * 3) * .4, 0, s.seed);
      if (s.calm) { // only a flower, nobody has stepped on it
        if (s.t > 1.7) this.put(live, this.solve(live, s.x, y, s.z, s.a, s.k * min(1, (4.8 - s.t) * .6), calm), team, 999, 0, 0, s.seed);
        continue;
      }
      if (s.t > 1.4) this.put(dead, this.solve(dead, s.x, y - max(0, s.t - 3.4) * .3, s.z, s.a, s.k * min(1, (s.t - 1.4) * 4), calm), team, 999, 0, 0, s.seed);
      if (s.t > 1.4 && s.t < 1.4 + dt * 1.5) this.pSmoke.add(s.x, y + .3, s.z, 0, .5, 0, 1, .16, .5, .05, .04, .04, .6);
    }
    this.sprouts = this.sprouts.filter(s => s.t < 4.8);
  },
  // Somebody has called in a favour. Returns true if this was one
  favour(e) {
    const { x, y: z, ab, r } = e, g = this.groundY(x, z), seen = this.lit(x, z);
    if (ab === 'overtime') {
      if (seen) for (const b of this.sim.builds(e.pl)) if (this.lit(b.x, b.y)) {
        const h = this.groundY(b.x, b.y);
        this.wave(b.x, h, b.y, b.r * 2.2, [1, .62, .2], .7, .8);
        this.spark(b.x, h + b.def.size * .5, b.y, 10, EMBER, 4, .1);
        for (let i = 0; i < 7; i++) this.pSmoke.add(
          b.x + (R() - .5) * b.r, h + 1.6, b.y + (R() - .5) * b.r, .3, 2, 0, 1.6, .4, 1.6, .7, .68, .64, .4
        );
      }
    } else if (ab === 'surge') {
      if (seen) {
        this.crackle(x, g + 3, z, 2.6, 14, [1, .35, .2], .5);
        this.wave(x, g, z, 7, RED, .7, 1.1);
        this.glow(x, z, 8, RED, .9, .8, 3);
        for (const b of this.sim.builds(e.pl, b => b.def.make || b.def.hq))
          if (b.id !== e.id) this.after(R() * .3, () => this.crackle(b.x, this.groundY(b.x, b.y) + 1.4, b.y, 1.3, 7, [1, .35, .2], .35));
      }
    } else if (ab === 'tunnel') {
      if (seen) for (let i = 0; i < 14; i++) this.after(i * .1, () => {
        const a = R() * 6.28, q = R() * 1.3;
        this.chunks(x + cos(a) * q, g + .1, z + sin(a) * q, 5, 4.5, [.16, .12, .08], .2);
        this.dust(x + cos(a) * q, g, z + sin(a) * q, .9);
        if (i === 13) {
          this.boom(x, g + .1, z, .7, EMBER);
          this.burnt(x, z, 1.6);
          this.shakeAt(x, z, .3);
        }
      });
    } else if (ab === 'thunder') {
      if (this.lit(e.x0, e.y0)) for (let i = 0; i < 6; i++) this.after(.35 + i * .7, () => {
        const h = this.groundY(e.x0, e.y0) + 4;
        this.flash(e.x0 + 1.2, h, e.y0, 3.4, EMBER, .12);
        this.smoke(e.x0 + 1.4, h, e.y0, .9, 7, [.4, .37, .34]);
        this.shakeAt(e.x0, e.y0, .3);
      });
      if (seen) this.wave(x, g, z, r * 1.2, [1, .35, .1], 1.2, .7);
    } else if (ab === 'sap') {
      if (seen) {
        for (let i = 0; i < 4; i++) this.wave(x, g, z, r, i % 2 ? [1, .8, .3] : GREEN, 1.2, 1, i * .2);
        this.glow(x, z, r * 1.6, [.6, 1, .3], .8, 1.4, 2);
        for (let i = 0; i < 50; i++) this.after(R() * .9, () => { // petals rain from the living half
          const a = R() * 6.28, q = R() * r * .8;
          this.pAdd.add(x + 1 + cos(a) * 1.4, g + 6, z + sin(a) * 1.4, cos(a) * q * .7, -2.4, sin(a) * q * .7, 1.7, .13, .05, 1, .62, .72, 1);
        });
        for (const u of this.sim.near(x, z, r, u => u.kind === 'u' && u.pl === e.pl)) for (let i = 0; i < 10; i++) this.after(.3 + R() * .5, () => this.pAdd.add(
          u.x + (R() - .5) * u.r * 2, this.groundY(u.x, u.y) + .1 + R(), u.y + (R() - .5) * u.r * 2, 0, 1.4 + R(), 0, 1, .15, .04, .55, 1, .3, 1
        ));
      }
    } else if (ab === 'wither') {
      if (seen) {
        this.wave(x, g, z, r * 1.25, [.9, .08, .05], .9, 1);
        this.wave(x, g, z, r * 1.6, [.1, .02, .02], 1.3, 1, .2);
        this.shakeAt(x, z, .3);
      }
    } else if (ab === 'bloom') {
      if (seen) for (let i = 0; i < 60; i++) this.after(R() * .7, () => {
        const a = R() * 6.28, q = Math.sqrt(R()) * r, X = x + cos(a) * q, Z = z + sin(a) * q, Y = this.groundY(X, Z);
        this.pAdd.add(X, Y + .2, Z, (R() - .5) * .6, 1 + R() * 1.5, (R() - .5) * .6, 1.2, .14, .03, .6, 1, .25, 1);
        if (i % 4 === 0) this.goo(X, Y + .2, Z, 4, 2.2, undefined, .1);
      });
      if (seen) { this.wave(x, g, z, r * 1.3, GREEN, 1.1, 1.1); this.glow(x, z, r * 2, GREEN, .5, 1.2); }
    } else if (ab === 'frenzy') {
      if (seen) {
        for (let i = 0; i < 3; i++) this.wave(x, g, z, r * 1.2, [1, .1, .08], .7, 1.1, i * .2);
        this.glow(x, z, r * 2, [1, .1, .05], .8, .8, 1.5);
        for (const u of this.sim.near(x, z, r, u => u.kind === 'u' && u.pl === e.pl)) for (let i = 0; i < 9; i++) this.pAdd.add(
          u.x + (R() - .5) * u.r * 2, this.groundY(u.x, u.y) + .2 + R(), u.y + (R() - .5) * u.r * 2, 0, 1.6 + R(), 0, .9, .13, .04, 1, .15,
          .08, 1
        );
      }
    } else if (ab === 'grasp') {
      if (seen) {
        this.wave(x, g, z, r * 1.2, [.5, .7, .15], .6, 1);
        this.shakeAt(x, z, .35);
        for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; this.dust(x + cos(a) * r * .7, g, z + sin(a) * r * .7, .8); }
      }
    } else if (ab === 'cargo') {
      this.slugs = (this.slugs || []).filter(s => this.sim.tick - s.t < 60);
      this.slugs.push({ x, z, t: this.sim.tick, pl: e.pl, prog: 0 });
    } else if (ab === 'blackout') {
      if (seen) {
        this.bubble(x, g, z, r * 1.1, RED, 1, 2, .1, .6);
        this.shock(x, g + .6, z, r * 1.6, .6, .7);
        for (let i = 0; i < 3; i++) this.wave(x, g, z, r * 1.4, [1, .15, .08], .8, 1.1, i * .14);
        this.glow(x, z, r * 2.4, RED, .9, .9, 2);
        for (const o of this.sim.near(x, z, r, o => o.kind !== 'n' && this.sim.hostile(e.pl, o.pl))) {
          const h = this.groundY(o.x, o.y) + .8;
          this.bolt(x, g + 2, z, o.x, h, o.y, [1, .4, .3], .4, 1.8, .2);
          this.crackle(o.x, h, o.y, o.r + .3, 6, [1, .35, .25], .6);
        }
      }
    } else if (ab === 'survey') {
      if (this.sim.players[e.pl].ally !== this.sim.players[this.pl]?.ally) return true; // only the owner sees the satellite
      for (let i = 0; i < 3; i++) this.wave(x, g, z, r, BLUE, 1.4, .7, i * .3);
      this.beam(x, g, z, x, g + 30, z, .12, BLUE, 1.2, 1.2);
    } else if (ab === 'bulwark') {
      if (seen) {
        this.beam(x, g, z, x, g + 30, z, .9, BLUE, .7, 1.4);
        this.wave(x, g, z, r * 1.1, BLUE, .6, 1.2);
        this.glow(x, z, r * 2, BLUE, .7, .8, 2);
      }
    } else if (ab !== 'lance') return false;
    return true;
  },
  // Favours that last for a while: zones on the ground
  drawFavour(z, dt, g, pt) {
    const T = this.sim.tick;
    if (z.k === 'thunder') { // the place is marked before the first shell comes in
      if (T < z.from && R() < dt * 5) this.wave(z.x, g, z.y, z.r, [1, .3, .08], .5, .6);
      return true;
    }
    if (z.k === 'grasp') {
      const b = this.model('fx_root'), up = min(1, max(0, (T - z.from + 8) * DT * 2.6)) * min(1, max(0, (z.end - T) * DT * 2)), n = 15;
      if (up <= 0) return true;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4, q = Math.sqrt((i + .5) / n) * z.r * .95, X = z.x + cos(a) * q,
          Z = z.y + sin(a) * q, k = .75 + (i * 37 % 10) / 14;
        calm.t = this.time * 1.4 + i;
        this.put(
          b, this.solve(b, X, this.groundY(X, Z) - (1 - up) * 2.3 * k, Z, a + this.time * .2, k, calm), [.6, .5, .4], 999, 0, 0, i / n
        );
      }
      if (R() < dt * 14) { const [x, y] = pt(); this.dust(x, g, y, .5); }
      if (R() < dt * 9) { const [x, y] = pt(); this.goo(x, g + .3, y, 3, 2.4, [.4, .05, .05], .1); }
      return true;
    }
    if (z.k === 'wither') { // everything that was alive there rises as light and goes home to the tree
      const wait = z.from - T, b = this.sim.byId.get(z.sip), k = wait > 0 ? 1 - wait / 20 : 1;
      if (R() < dt * 6) this.wave(z.x, g, z.y, z.r * (1.1 - R() * .5), [.8, .06, .04], .6, .6);
      this.bubble(z.x, g, z.y, z.r, [.5, .03, .03], .06, .35 * k, 1, .4);
      for (let i = 0; i < 2; i++) if (R() < dt * 34 * k) {
        const [x, y] = pt(), Y = this.groundY(x, y);
        this.pSmoke.add(x, Y + .1, y, (z.x - x) * .5, .9, (z.y - y) * .5, 1.5, .3, 1.3, .05, .035, .035, .55);
        this.pAdd.add(x, Y + .2, y, (z.x - x) * .7, 2.2 + R(), (z.y - y) * .7, 1.1, .13, .04, .5, 1, .28, 1);
      }
      if (R() < dt * 7) { const [x, y] = pt(); this.burnt(x, y, .8 + R() * .6); }
      if (b && wait <= 0 && R() < dt * 16) {
        const L = Math.hypot(b.x - z.x, b.y - z.y) || 1, v = 9 + R() * 5;
        this.pAdd.add(z.x, g + 2.4, z.y, (b.x - z.x) / L * v, 1.2 + R(), (b.y - z.y) / L * v, min(2.2, L / v), .2, .08, .55, 1, .35, 1);
      }
      return true;
    }
    if (z.k === 'cargo') return true;
    if (z.k === 'bulwark') {
      const k = min(1, (z.end - T) * DT * 2);
      this.bubble(z.x, g, z.y, z.r, BLUE, .06, .8 * k, 1, .62);
      if (R() < dt * 9) {
        const a = R() * 6.28;
        this.pAdd.add(z.x + cos(a) * z.r, g + .1, z.y + sin(a) * z.r, 0, 1.4, 0, .9, .12, .03, .5, .8, 1, 1);
      }
      return true;
    }
    return false;
  },
  drawSlugs() { // Swarm Slugs on their way down
    if (!this.slugs?.length) return;
    this.slugs = this.slugs.filter(s => {
      const f = (this.sim.tick + this.alpha - s.t) * DT / 1.5;
      if (f < 1 && this.lit(s.x, s.z)) this.kit(s, s.x, this.groundY(s.x, s.z), s.z, f, 2, 0);
      return f < 1;
    });
  },
};
