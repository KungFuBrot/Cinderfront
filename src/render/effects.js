// View, part: short effects (beams, sparks, explosions, blood) and the way units die
import * as THREE from 'three';
import { MODELS } from '../models.js';
import { DEF } from '../data.js';
import { ON } from './events.js';
import { Ragdoll } from './ragdoll.js';
import { FXCOL, size, tm, col } from './shared.js';
import { RAY, BOLT, FLOW } from './light.js';
import { FIRE, SMOKE, STREAK, STAR, CHUNK, GOO, FLAME } from './particles.js';

// Seconds that a giant staggers before it goes down
const AGONY = {
  s_tank: .55, s_ship: 1.5, m_col: 1.3, m_drake: 2.2, m_vat: .75, m_brute: .4, m_lotus: .3, s_beast: .5, r_thresh: .35, r_tri: .4, r_bomb: .9,
  r_harb: .8, e_tank: .4, e_frig: 1.1, e_dread: 2.4, s_fort: 1.7, r_titan: 2.4, m_deep: .5, r_tetra: .8, e_exo: .4, e_inq: .6, e_inq_jet: .9,
};

const isBuilding = id => DEF[id]?.kind === 'b';

const R = Math.random;

export const effects = {
  // ---------- drawing ----------
  drawWaves(dt) {
    let n = 0;
    for (const w of this.waves) {
      w.t += dt;
      const k = w.t / w.d;
      if (k >= 1 || k < 0 || n >= 60) continue;
      const r = w.r * (1 - (1 - k) ** 3), i = (1 - k) ** 1.5 * w.i;
      tm.makeScale(r, 1, r).setPosition(w.x, w.y, w.z);
      this.waveMesh.setMatrixAt(n, tm);
      this.waveMesh.setColorAt(n++, col.setRGB(w.c[0] * i, w.c[1] * i, w.c[2] * i));
    }
    this.waves = this.waves.filter(w => w.t < w.d);
    this.waveMesh.count = n;
    this.waveMesh.instanceMatrix.needsUpdate = this.waveMesh.instanceColor.needsUpdate = true;
  },
  putDome(x, y, z, r, h, c, i) {
    if (this.domes >= 40) return;
    tm.makeScale(r, h, r).setPosition(x, y, z);
    this.dome.setMatrixAt(this.domes, tm);
    this.dome.setColorAt(this.domes++, col.setRGB(c[0] * i, c[1] * i, c[2] * i));
  },
  drawBubbles(dt) {
    for (const b of this.bubbles) {
      const k = Math.min(1, (b.t += dt) / b.d), r = b.r0 + (b.r - b.r0) * (1 - (1 - k) ** 2.6);
      this.putDome(b.x, b.y, b.z, r, r * b.h, b.c, b.i * (1 - k) ** 1.3);
    }
    this.bubbles = this.bubbles.filter(b => b.t < b.d);
    this.dome.count = this.domes;
    this.dome.instanceMatrix.needsUpdate = this.dome.instanceColor.needsUpdate = true;
  },
  // Burning pieces that draw a trail of smoke
  drawFlyers(dt) {
    for (const f of this.flyers) {
      f.t += dt;
      f.vy -= 13 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      const g = this.groundY(f.x, f.z) + .08;
      if (f.y < g) {
        f.y = g;
        f.vy = Math.abs(f.vy) * .32;
        f.vx *= .5;
        f.vz *= .5;
      }
      const k = 1 - f.t / f.d;
      this.pSmoke.add(f.x, f.y, f.z, 0, 0, 0, .05, f.s, f.s, .05, .045, .04, 1, 0, 0, CHUNK);
      if ((f.e += dt) < .035) continue;
      f.e = 0;
      this.pSmoke.add(f.x, f.y, f.z, (R() - .5) * .3, .4, (R() - .5) * .3, .5 + R() * .5, f.s * .9, f.s * 3.2, .1, .09, .085, .5 * k);
      this.pSmoke.add(f.x, f.y, f.z, 0, .5, 0, .16 + .12 * k, f.s * 2.6 * k + .06, f.s, ...f.c, .9, 0, .8, FLAME, 0, 0);
    }
    this.flyers = this.flyers.filter(f => f.t < f.d);
  },
  // What happens a little later follows the clock of the game, so it also waits while the game is paused
  after(sec, f) { (this.queue ||= []).push({ at: this.time + sec, f }); },
  runQueue() {
    if (!this.queue?.length) return;
    const now = this.queue.filter(q => q.at <= this.time);
    this.queue = this.queue.filter(q => q.at > this.time);
    for (const q of now) q.f();
  },
  // ---------- building blocks ----------
  // From one point to another; w: half the width of the core, k: how it looks (light.js)
  beam(x0, y0, z0, x1, y1, z1, w, c, d = .15, i = 2, k = RAY) { this.beams.add({ x0, y0, z0, x1, y1, z1, w, c, d, i, k, s: R(), t: 0 }); },
  // Lightning between two points
  bolt(x0, y0, z0, x1, y1, z1, c, d = .22, i = 1.6, w = .12) { this.beam(x0, y0, z0, x1, y1, z1, w, c, d * (.7 + R() * .6), i, BOLT); },
  // Lightning that crawls over something
  crackle(x, y, z, r, n, c, d = .22) {
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, b = a + 1 + R() * 2, q = () => (R() - .3) * r;
      this.bolt(x + Math.cos(a) * r, y + q(), z + Math.sin(a) * r, x + Math.cos(b) * r, y + q(), z + Math.sin(b) * r, c, d, 1.3, .1);
    }
  },
  // Glowing splinters with a tail, they fall and bounce
  spark(x, y, z, n, c, v = 3, sz = .13) {
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, s = v * (.4 + R() * 1.1);
      this.pAdd.add(
        x, y, z, Math.cos(a) * s, (.15 + R() * 1.15) * v, Math.sin(a) * s, .25 + R() * .45, sz * .5, sz * .16, ...c, 1, 10, .8, STREAK
      );
    }
  },
  // Muzzle: a star of light for the blink of an eye
  flash(x, y, z, s, c, d = .07) {
    this.pAdd.add(x, y, z, 0, 0, 0, d, s * 1.3, s * 1.7, ...c, 1, 0, 0, STAR);
    this.pAdd.add(x, y, z, 0, 0, 0, d * 1.5, s * 1.4, s * .6, ...c, .42);
  },
  // Rolling fire that turns to soot
  fire(x, y, z, r, n, c, spread = .5, late = 0) {
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, s = r * spread * R();
      this.pSmoke.add(
        x + Math.cos(a) * s, y + R() * r * .5, z + Math.sin(a) * s, Math.cos(a) * s * 1.5, .5 + R() * r * .9, Math.sin(a) * s * 1.5,
        (.42 + R() * .38) * (.8 + r * .22), r * (.7 + R() * .4), r * (1.7 + R() * .8), c[0], c[1] * (.75 + R() * .4), c[2], 1, 0, 1.6, FIRE,
        late + (i ? R() * .07 * i / n : 0)
      );
    }
  },
  smoke(x, y, z, r, n, c, { late = 0, up = .8, life = 1.4, a = .5, out = .6 } = {}) {
    for (let i = 0; i < n; i++) {
      const w = R() * 6.28, s = r * R();
      this.pSmoke.add(
        x + Math.cos(w) * s * .5, y + R() * r * .3, z + Math.sin(w) * s * .5, Math.cos(w) * s * out, up * (.6 + R() * .8),
        Math.sin(w) * s * out,
        life * (.7 + R() * .6), r * .6, r * (1.7 + R() * .7), ...c, a, 0, .9, SMOKE, late * (.4 + R())
      );
    }
  },
  // Stones, splinters, scrap
  chunks(x, y, z, n, v, c = [.1, .08, .065], s = .16) {
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, q = v * (.25 + R() * .75);
      this.pSmoke.add(
        x, y, z, Math.cos(a) * q * .7, v * (.5 + R() * .9), Math.sin(a) * q * .7, .7 + R() * .8, s * (.5 + R()), s * .5, ...c, 1, 14, .3,
        CHUNK
      );
    }
  },
  // Leaves and petals. They fly up, turn over and sail down again
  petals(x, y, z, n, v, r = .4) {
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, q = v * (.25 + R() * .75), c = [[.75, .32, .48], [.42, .3, .72], [.2, .42, .08], [.32, .5, .1]][i % 4];
      this.pSmoke.add(x + Math.cos(a) * r * R(), y, z + Math.sin(a) * r * R(), Math.cos(a) * q, v * (.5 + R() * .8), Math.sin(a) * q, 1.5 + R() * 1.4, .1 + R() * .08, .08, ...c, 1, 2.6, 1.9, CHUNK);
    }
  },
  // Drops of something you do not want to touch
  goo(x, y, z, n, v, c = [.42, .8, .1], s = .18, dx = 0, dz = 0) {
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, q = v * (.2 + R() * .8);
      this.pSmoke.add(
        x, y, z, Math.cos(a) * q * .7 + dx, v * (.35 + R() * .9), Math.sin(a) * q * .7 + dz, .45 + R() * .5, s * (.5 + R()), s * .35, ...c,
        1, 11, .4,
        GOO
      );
    }
  },
  // Burning wreckage thrown out of an explosion
  fling(x, y, z, n, v, c = FXCOL.s) {
    for (let i = 0; i < n && this.flyers.length < 36; i++) {
      const a = R() * 6.28, q = v * (.35 + R() * .65);
      this.flyers.push({
        x, y, z, vx: Math.cos(a) * q, vy: v * (.7 + R() * .7), vz: Math.sin(a) * q, t: 0, e: 0, d: .8 + R() * .8, s: .1 + R() * .09, c,
      });
    }
  },
  // A dome of light that swells and fades
  bubble(x, y, z, r, c, d = .5, i = 1.4, r0 = .1, h = .8) {
    if (this.bubbles.length < 24) this.bubbles.push({ x, y, z, r, r0: r * r0, c, d, i, h, t: 0 });
  },
  // The air itself is pushed aside: bends the picture behind it
  shock(x, y, z, r, d = .5, k = 1) { if (this.shocks.length < 6) this.shocks.push({ x, y, z, r, d, k, t: 0 }); },
  // An explosion: flash, fire that rolls up, splinters, burning pieces, soot, a wave over the ground
  boom(x, y, z, r, c, smoke = [.1, .088, .08]) {
    this.scare(x, z, 5 + r * 3);
    this.flash(x, y + r * .3, z, r * 2.3, c, .09);
    this.pAdd.add(x, y + r * .4, z, 0, 0, 0, .22, r * 2.6, r * 4, ...c, .3);
    this.fire(x, y + r * .15, z, r * .95, Math.round(3 + r * 2.6), c);
    this.glow(x, z, r * 3.6, c, .32, .28 + r * .14);
    if (r > .9) this.wave(x, y, z, r * 2.4, c, .4, .7);
    this.smoke(x, y + r * .5, z, r * .95, Math.round(2 + r * 2.4), smoke, { late: .22, up: 1 + r * .3, life: 1.2 + r * .35 });
    this.spark(x, y + .2, z, Math.round(6 + r * 8), c, 3.4 + r * 2, .12);
    this.chunks(x, y + .1, z, Math.round(r * 5), 3 + r * 1.6);
    if (r > 1.2) this.fling(x, y + .3, z, Math.round(r * 2), 3 + r * 1.5, c);
    if (r > 1.7) this.shock(x, y + .3, z, r * 3, .35 + r * .06, Math.min(1, r * .3));
    if (r > .9) this.shakeAt(x, z, r * .22);
  },
  // Pressure wave running over the ground
  wave(x, y, z, r, c, d = .4, i = 1, late = 0) {
    this.waves.push({ x, y: Math.max(y, this.groundY(x, z) + .15), z, r, c, d, i, t: -late });
  },
  dust(x, y, z, r) {
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.283 + R() * .4, v = r * (1.6 + R());
      this.pSmoke.add(
        x + Math.cos(a) * .4, y + .2, z + Math.sin(a) * .4, Math.cos(a) * v, .3, Math.sin(a) * v, .8 + R() * .7, r * .2,
        r * (.55 + R() * .25), .3,
        .24, .19, .5, 0, 2.4
      );
    }
  },
  gore(x, y, z, n, dx, dz, v = 3, acid = true) {
    if (!acid) n = Math.ceil(n * .4);
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, q = v * (.3 + R()), X = Math.cos(a) * q * .55 + dx * q,
        Z = Math.sin(a) * q * .55 + dz * q, Y = (.4 + R()) * v * .7, g = acid && !(i % 4);
      this.pSmoke.add(x, y, z, X, Y, Z, .4 + R() * .45, .09 + R() * .15, .05, ...(g ? [.45, .85, .12] : [.3, .025, .035]), 1, 11, .3, GOO);
    }
    if (n > 5)
      for (let i = 0; i < 2; i++) this.pSmoke.add(
        x, y, z, dx * v * .3, .3, dz * v * .3, .4 + R() * .2, .25, .7 + n * .02, .2, .02, .025, .4
      );
  },
  // Pushes a body; k = speed of the push
  shove(st, dx, dz, k) {
    if (!st) return;
    if (!st.jv) { st.jx = st.jz = st.jvx = st.jvz = 0; st.jv = 1; }
    st.jvx += dx * k;
    st.jvz += dz * k;
    const l = Math.hypot(st.jvx, st.jvz);
    if (l > 10) { st.jvx *= 10 / l; st.jvz *= 10 / l; }
  },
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
      const a = R() * 6.28;
      dx = Math.cos(a);
      dz = Math.sin(a);
      l = 1;
    }
    dx /= l;
    dz /= l;
    const big = h.fx === 'shell', fire = h.fx === 'flame' || h.fx === 'sweep', T = this.time;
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
      if (big && e.kind === 'u' && !e.def.air && !e.sieged && e.r < 1) st.hv = Math.max(st.hv || 0, (2.2 + 2.4 * R()) / (.55 + e.r));
    }
    if (fire) st.burn = T + 1.3;
    if (h.fx === 'cryo') st.cold = T + 1.4;
    st.fl = Math.max(st.fl || 0, fire ? .12 : .14 + k * .45);
    if (T - (st.fxT ?? -9) < .07) return;
    st.fxT = T;
    const x = e.x - dx * e.r * .6, z = e.y - dz * e.r * .6, y = st.y + (MODELS[e.def.id]?.h || 1) * .45, n = Math.round(2 + k * 13);
    if (fire) return;
    if (MODELS[e.def.id]?.org) this.gore(x, y, z, n + 2, dx, dz, 2 + k * 3, e.def.f === 'm');
    else { // splinters of steel, and machines also bleed electricity
      this.spark(x, y, z, n, e.def.f === 'e' ? [.6, .8, 1] : [1, .62, .28], 2.3 + k * 3, .1);
      if (k > .2 || e.def.f === 'r') this.chunks(x, y, z, 1 + Math.round(k * 5), 2.6, [.1, .095, .095], .11);
      if (e.def.f === 'r' && k > .25 && R() < .5) this.crackle(x, y, z, .25 + e.r * .4, 1, [1, .3, .15]);
    }
  },
  mark(x, y, c) { this.marks.push({ x, y, c, t: 0 }); },
  event(e) { ON[e.t]?.call(this, e); },
  // A thought that reaches into another head: trembling violet threads
  psi(x, y, z, X, Y, Z, w) {
    for (let i = 0; i < 2; i++) this.bolt(x, y, z, X, Y, Z, i ? [.45, .2, 1] : [.75, .4, 1], .34, 1.3, w * 3);
    this.beam(x, y, z, X, Y, Z, w * .7, [.45, .16, 1], .3, .4, FLOW);
  },
  // Strong blows count more than many small ones, so a long battle does not rattle all the time
  shakeAt(x, z, k) {
    k *= Math.max(0, 1 - Math.hypot(x - this.look.x, z - this.look.z) / Math.max(20, this.zoom * .85)) * this.shakeK;
    this.shake = Math.min(1, Math.max(this.shake, k + this.shake * .25));
  },
  die(e) {
    const D = MODELS[e.def];
    if (e.quiet || !this.lit(e.x, e.y) || !D) { this.st.delete(e.id); return; }
    const st = this.st.get(e.id), b = this.model(e.def), g = st?.y ?? this.groundY(e.x, e.y), f = e.def[0],
      big = D.h > 2.4 || e.def === 's_ship', org = D.org;
    const mats = this.solve(
      b, e.x, g, e.y, st?.yaw ?? e.ang, (e.scale || 1) * (isBuilding(e.def) || DEF[e.def].house ? 1 : size(b.M)),
      st ? { t: st.t || 0, w: st.w, mv: 0, a: 9, wk: 0, sg: st.sg, aim: 0, shots: 0 } : null
    );
    const a0 = R() * 6.28, hot = st && this.time - (st.hT ?? -9) < .6, dx = hot ? st.hx : Math.cos(a0),
      dz = hot ? st.hz : Math.sin(a0), pw = hot ? .3 + st.hk : .3, air = DEF[e.def].air,
      hold = AGONY[e.def] || (DEF[e.def].house ? 1.5 : 0), yaw = st?.yaw ?? e.ang ?? 0;
    // whoever bursts leaves nothing that could lie there; machines fly apart and burn out quickly
    if (this.corpses.length < 90 && e.def !== 'm_burst') this.corpses.push({
      m: e.def, f, flesh: D.org, rest: mats.map(m => m.clone()), x: e.x, y: g, z: e.y, dx, dz, pw,
      far: isBuilding(e.def) ? 0 : pw * (hold ? .3 : 1.5), fx: Math.cos(yaw), fz: Math.sin(yaw), air, hold,
      drop: hold && air ? Math.max(0, g - this.groundY(e.x, e.y) - .3) : 0, r: DEF[e.def].r, h: D.h, roll: (R() - .5) * 1.1, t: 0,
      d: org ? (big ? 4 : 2.6) : isBuilding(e.def) ? 1.2 + (DEF[e.def].size || 1) * .16 : big ? 2.3 : 1.5, house: !org && isBuilding(e.def),
      c: this.teamCol(e.pl).map(v => v * .5), burn: st?.burn > this.time,
    });
    const last = this.corpses.at(-1);
    if (D.body === 'person' && Ragdoll.fits(D) && last?.t === 0 && last.x === e.x) { // people break down, see ragdoll.js
      const v = (st?.mv || 0) * DEF[e.def].sp;
      last.d = 5; // somebody lies there for a moment
      last.doll = new Ragdoll(D, last.rest, new THREE.Vector3(last.fx * v, 0, last.fz * v), new THREE.Vector3(dx * pw, 0, dz * pw));
    }
    // the rest follows when it goes down
    if (hold) {
      this.st.delete(e.id);
      if (org) this.gore(e.x, g + D.h * .5, e.y, 16, dx, dz, 4);
      else this.boom(e.x, g + D.h * .4, e.y, .8, FXCOL[f]);
      return;
    }
    const Y = g + D.h * .35, bd = isBuilding(e.def), n = DEF[e.def].size || 1, C = FXCOL[f] || FXCOL.x;
    this.st.delete(e.id);
    if (bd && !DEF[e.def].trap && e.def !== 'm_pod') { this.collapse(e.x, g, e.y, n, D.h, f, org); return; }
    if (org) {
      this.gore(e.x, Y, e.y, 12 + pw * 14, dx * pw, dz * pw, 3.2, f === 'm');
      if (e.def === 'm_burst') {
        this.boom(e.x, Y, e.y, 1.3, C, [.2, .32, .07]);
        this.goo(e.x, Y, e.y, 26, 5.5);
        this.burnt(e.x, e.y, 1.5, 1);
      }
    } else {
      this.boom(e.x, Y - .2, e.y, big ? 1.9 : D.h * .5, C);
      if (f !== 's') this.crackle(e.x, Y, e.y, .5 + D.h * .25, 3, f === 'e' ? [.5, .8, 1] : [1, .3, .15], .3);
    }
  },
  // A building is finished
  finish(b, c) {
    const g = this.groundY(b.x, b.y), n = b.def.size, h = MODELS[b.def.id]?.h || 2, f = b.def.f;
    this.wave(b.x, g, b.y, n * 1.1, c, .6, 1);
    this.glow(b.x, b.y, n * 1.8, c, .6, .6);
    if (f === 'm') { this.petals(b.x, g + h * .5, b.y, 14 + n * 9, 3.4, n * .4); this.wave(b.x, g, b.y, n * 1.6, [.5, 1, .3], .9, .7); return; }
    if (f === 's') {
      this.dust(b.x, g, b.y, n * .6);
      this.spark(b.x, g + h * .7, b.y, 14 + n * 5, c, 4, .12);
      return;
    }
    if (f === 'r') {
      this.crackle(b.x, g + h * .4, b.y, n * .55, 3 + n, [1, .3, .15], .4);
      this.spark(b.x, g + h * .6, b.y, 14 + n * 4, c, 4.5, .11);
      return;
    }
    this.bubble(b.x, g, b.y, n * .85, c, .9, 1.3, .5, 1);
    for (let i = 0; i < 10 + n * 6; i++) {
      const a = R() * 6.28, r = n * .5 * R();
      this.pAdd.add(b.x + Math.cos(a) * r, g + .2, b.y + Math.sin(a) * r, 0, 2 + R() * 3, 0, 1, .06, .02, ...c, 1, 0, .8, STREAK);
    }
  },
  // The end of a building: it goes in several blows from the edges inwards, and then the rest comes down
  collapse(x, g, z, n, h, f, org) {
    const c = FXCOL[f] || FXCOL.x, T = .3 + n * .16;
    this.shakeAt(x, z, .5);
    for (let i = 0; i < 2 + n; i++) this.after(i / (2 + n) * T, () => {
      const a = i * 2.4 + R(), r = n * .4 * (1 - i / (3 + n)), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, Y = g + R() * h * .5;
      if (org) {
        this.petals(X, Y, Z, 16, 4);
        this.chunks(X, Y, Z, 7, 4, [.14, .1, .06], .2);
      } else this.boom(X, Y, Z, .75 + n * .1, c);
    });
    this.after(T, () => {
      if (org) {
        this.petals(x, g + h * .4, z, 40 + n * 12, 5.5, n * .4);
        this.chunks(x, g + h * .3, z, 16 + n * 4, 6, [.14, .1, .06], .26);
        this.goo(x, g + h * .3, z, 12, 5);
        this.smoke(x, g + .4, z, n * .55, 9, [.16, .17, .09], { life: 1.8, a: .5 });
        this.bubble(x, g, z, n * 1.2, [.5, 1, .15], .5, 1);
      } else {
        this.boom(x, g + h * .25, z, 1.3 + n * .35, c);
        this.fling(x, g + h * .4, z, 4 + n, 6.5, c);
        this.burnt(x, z, .9 + n * .32);
        this.smoke(x, g + .5, z, n * .5, 6 + n, [.09, .08, .075], { life: 3.4, up: 1.7, a: .6, late: .3 });
        if (f !== 's') this.crackle(x, g + h * .3, z, n * .5, 5, f === 'e' ? [.5, .8, 1] : [1, .3, .15], .4);
      }
      this.shakeAt(x, z, .85);
      this.dust(x, g, z, 1.4 + n * .7);
      this.wave(x, g, z, n * 1.9, c, .6, 1);
      this.wave(x, g, z, n * 2.6, [.4, .33, .26], .9, .5, .08);
    });
  },
};
