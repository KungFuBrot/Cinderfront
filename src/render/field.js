// View, part: fire, the fallen, wrecks, shots, landings and warheads
import * as THREE from 'three';
import { DT, LANDING, ABILITIES, DEF } from '../data.js';
import { LV } from '../map.js';
import { V3, tm, col, tp, tq, te, ts, tq2, tm2, FXCOL, size } from './shared.js';
import { RAY, TRACE, FLOW, ROPE } from './light.js';
import { FIRE, SMOKE, STREAK, STAR, GOO, FLAME, CHUNK } from './particles.js';

const R = Math.random, tv = new V3(), calm = { t: 0, w: 0, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0 };

// How something heavy comes to rest within a unit of time, and how it gets going in T seconds: part of the way that is left or done, and how
// hard it is pushed. The push itself swells and fades, so nothing jerks. The flagship lands the same way, see arrive() in raise.js
export const IN = 3, brake = k => (k = Math.min(1, Math.max(0, k)), { left: 1 - 2 * (k - k ** 3 + k ** 4 / 2), push: 12 * k * (1 - k) }),
  go = (t, T) => {
    if (t <= 0) return { way: 0, push: 0 };
    const k = Math.min(1, t / T), r = Math.max(0, t - T);
    return { way: T * T * (k ** 4 / 4 - k ** 5 / 10) + T / 2 * r + r * r / 2, push: k * k * (3 - 2 * k) };
  };

export const field = {
  // ---------- fire ----------
  // A tongue of flame that stands upright and is gone
  lick(x, y, z, s, c = [1, .42, .08]) {
    this.pSmoke.add(
      x, y + s * .3, z, (R() - .5) * .3, .7 + R() * .8, (R() - .5) * .3, .3 + R() * .3, s * (.9 + R() * .5), s * .7, c[0],
      c[1] * (.75 + R() * .5), c[2],
      .95, 0, .8, FLAME, 0, (R() - .5) * .5
    );
    if (R() < .16) this.pSmoke.add(x, y + s * .7, z, .2, 1.3, 0, 1.1, s * .4, s * 1.5, .07, .06, .055, .4, 0, .8, SMOKE, .15);
    if (R() < .12) this.pAdd.add(x, y + s * .4, z, (R() - .5), 1.5 + R() * 1.5, (R() - .5), .8, .05, .02, 1, .6, .2, 1, 0, .8, STREAK);
  },
  // The flamethrower. The jet leaves the nozzle of the posed model, so it follows every step and turn; fuel already in the air keeps its
  // course and trails behind.
  flamer(b, mats, st, dt, A = this.pSmoke) {
    // portraits are close by
    const [part, nx, ny, nz] = b.M.nozzle,
      m = mats[(b.noz ??= b.M.parts.findIndex(p => p.n === part))],
      p = new V3(nx, ny, nz).applyMatrix4(m), d = new V3(1, 0, 0).transformDirection(m),
      q = st.jet || { p, d }, f = st.fire || 0, main = A === this.pSmoke, z0 = main ? 1 : .45;
    st.jet = { p, d };
    // pilot light
    if (R() < dt * 30) A.add(p.x, p.y, p.z, d.x, .3, d.z, .12, .16, .06, .3, .5, 1, .9, 0, .8, FLAME, 0, 0);
    if (f < .05 || !dt) return;
    const len = Math.max(2.3, st.jl || 2.7) * (.55 + .45 * f), drop = main ? (st.jy ?? -.15) : -.05, n = Math.min(26, 220 * dt * f) + R();
    for (let i = 1; i < n; i++) { // spread over the time since the last picture, so that the jet has no gaps at low frame rates
      const k = R(), x = q.p.x + (p.x - q.p.x) * k, y = q.p.y + (p.y - q.p.y) * k,
        z = q.p.z + (p.z - q.p.z) * k, dx = q.d.x + (d.x - q.d.x) * k, dz = q.d.z + (d.z - q.d.z) * k,
        h = R(), life = .16 + h * .34, v = len / .3 * (1.2 - h * .4), w = .05 + h * .3, back = (1 - k) * dt;
      const X = (dx + (R() - .5) * w) * v, Y = (drop + (R() - .5) * w * .8) * v, Z = (dz + (R() - .5) * w) * v;
      if (back > life * .8) continue;
      if (h < .2) A.add(
        x + X * back, y + Y * back, z + Z * back, X, Y, Z, life * .8, .1 * z0, .45 * z0, 1, .75, .35, .9, 0, 1, FLAME, 0,
        Math.atan2(-X, -Z * .7)
      );
      else A.add(
        x + X * back, y + Y * back, z + Z * back, X, Y, Z, life, .16 * z0, (.7 + h * 1.15) * z0, 1, .5 - h * .2, .1, .85, -7 * h, 2.2, FIRE
      );
    }
    if (!main) return;
    this.flash(p.x, p.y, p.z, .3, [1, .8, .45], .04);
    const ex = p.x + d.x * len * .92, ez = p.z + d.z * len * .92, G = this.groundY(ex, ez);
    this.glow(p.x + d.x * len * .7, p.z + d.z * len * .7, 3.4, [1, .36, .08], (.5 + R() * .16) * f, .01);
    if (R() < dt * 30 * f) this.lick(ex + (R() - .5) * 1.3, G + .05, ez + (R() - .5) * 1.3, .8);
    if (R() < dt * 14 * f) this.pSmoke.add(ex, G + .8, ez, d.x * 1.5, 1.6, d.z * 1.5, 1.4, .5, 1.9, .06, .052, .05, .5);
    if (R() < dt * 18 * f) this.pAdd.add(
      ex, G + .4, ez, d.x * 2 + (R() - .5) * 2, 2 + R() * 2, d.z * 2 + (R() - .5) * 2, .9, .05, .02, 1, .6, .2, 1, 1, .8, STREAK
    );
    if (R() < dt * 2.5 * f) this.burnt(ex, ez, .7 + R() * .4);
  },
  // Scorched ground. It stays for a while, so a battlefield shows where the shells came down.
  // acid: a puddle instead of a burn
  burnt(x, z, r, acid = 0) {
    const y = this.groundY(x, z);
    if (Math.max(...[[r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => Math.abs(this.groundY(x + a * .7, z + b * .7) - y))) > .25) return;
    const o = this.scorch.find(s => s.acid === acid && Math.hypot(s.x - x, s.z - z) < Math.max(s.r, r) * .6);
    if (o) {
      o.r = Math.min(2.8, Math.max(o.r, r) + .06);
      o.t = Math.min(o.t, .8);
      return;
    }
    this.scorch.push({ x, y, z, r, acid, a: R() * 6.28, s: R(), t: 0, d: acid ? 9 : 34 });
    if (this.scorch.length > 90) this.scorch.shift();
  },
  // Firelight on the ground, and the strongest four also fall on units and buildings
  glow(x, z, r, c, i, d, y = 1) { if (this.glows.length < 130) this.glows.push({ x, z, r, c, i, d, y, t: 0 }); },
  drawScorch(dt) {
    let g = 0;
    const L = [];
    for (const l of this.glows) {
      const k = l.i * (1 - l.t / l.d) ** 2;
      tm.makeScale(l.r, 1, l.r).setPosition(l.x, this.groundY(l.x, l.z) + .06, l.z);
      this.glowMesh.setMatrixAt(g, tm);
      this.glowMesh.setColorAt(g++, col.setRGB(l.c[0] * k, l.c[1] * k, l.c[2] * k));
      if (l.d > .02 && k * l.r > .25) L.push({ l, k, w: k * l.r - Math.hypot(l.x - this.look.x, l.z - this.look.z) * .03 });
      l.t += dt;
    }
    L.sort((a, b) => b.w - a.w);
    for (let i = 0; i < 4; i++) {
      const q = L[i], p = this.uni.uL.value[i], c = this.uni.uLc.value[i];
      if (!q) {
        p.set(0, -99, 0, 1);
        c.set(0, 0, 0);
        continue;
      }
      p.set(q.l.x, this.groundY(q.l.x, q.l.z) + q.l.y, q.l.z, q.l.r * 1.25);
      c.set(...q.l.c).multiplyScalar(q.k * 6);
    }
    this.glows = this.glows.filter(l => l.t < l.d);
    this.glowMesh.count = g;
    this.glowMesh.instanceMatrix.needsUpdate = this.glowMesh.instanceColor.needsUpdate = true;
    const K = this.scorchMesh.userData.k;
    let n = 0;
    for (const s of this.scorch) {
      s.t += dt;
      if (!this.lit(s.x, s.z)) continue;
      const r = s.r * Math.min(1, s.t * 12 + .3) * 1.25;
      tm.compose(tp.set(s.x, s.y + .045, s.z), tq.setFromEuler(te.set(0, s.a, 0)), ts.set(r, 1, r));
      this.scorchMesh.setMatrixAt(n, tm);
      K.array.set([s.t, s.s, s.acid, Math.min(1, (s.d - s.t) / (s.acid ? 3 : 8))], n++ * 4);
    }
    this.scorch = this.scorch.filter(s => s.t < s.d);
    this.scorchMesh.count = n;
    this.scorchMesh.instanceMatrix.needsUpdate = K.needsUpdate = true;
  },
  // ---------- bodies, shots and whatever falls from the sky ----------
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
        if (vis && R() < dt * 9) {
          const x = c.x + c.fx * run + (R() - .5) * c.r * 1.6, z = c.z + c.fz * run + (R() - .5) * c.r * 1.6,
            y = c.y - c.drop * k * k + R() * c.h * .7;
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
        this.onCrash?.(c.x, c.z, c.flesh);
      }
      const t = c.t - c.hold;
      if (!vis) continue;
      if (c.burn && t < 1.8 && R() < dt * 30) {
        const k = c.flesh ? Math.min(1, t * 2.2) * c.far : 0, { x, y, z } = c.doll ? c.doll.at : { x: c.x + c.dx * k, y: this.groundY(c.x, c.z) + .2, z: c.z + c.dz * k };
        this.lick(x + (R() - .5) * c.r * 1.5, y + R() * .3, z + (R() - .5) * c.r * 1.5, .7);
      }
      if (c.doll) {
        if (c.doll.step(dt, (x, z) => this.groundY(x, z))) { const { x, z } = c.doll.at; this.dust(x, this.groundY(x, z), z, .45); }
        c.doll.pose(out, Math.max(0, t - c.d + 1.4) / 1.4 * .45);
        this.put(b, out, c.c, 999, Math.max(0, .3 - t), 0, .3);
        continue;
      }
      if (c.flesh) {
        const k = 1 - (1 - Math.min(1, t * 2.4)) ** 3, end = Math.max(0, t - c.d + 1.4) / 1.4,
          fly = Math.min(1, t * 2.2), far = c.far * (1 - (1 - fly) ** 2), x = c.x + c.dx * far,
          z = c.z + c.dz * far, low = this.groundY(x, z) - c.y,
          y = Math.max(low, (c.air ? 0 : low * fly) - (c.air ? 6 * t * t : 0)) + Math.sin(fly * Math.PI) * c.far * .4;
        about(c, c.dx * far, y - end * .35, c.dz * far, c.roll * k, c.far * k, 1 + .28 * k, 1 - .62 * k - .2 * end);
        c.rest.forEach((m, i) => out[i].multiplyMatrices(tm, m));
        this.put(b, out, c.c, 999, Math.max(0, .3 - t), 0, .3);
        continue;
      }
      if (c.house) { // a building shakes, leans over and goes down into its own rubble
        const k = Math.min(1, t / c.d), q = Math.sin(this.time * 61) * .03 * (1 - k);
        about(c, q, -c.h * 1.05 * k ** 2.2, q, .2 * k + q, 0);
        c.rest.forEach((m, i) => out[i].multiplyMatrices(tm, m));
        this.put(b, out, c.c, 999, .05 + .1 * Math.abs(Math.sin(t * 23)) * (1 - k), k > .3 ? 1 : 0, 0);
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
  },
  // Loose parts, thrown away from the killer
  debris(c, k) {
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
  },
  // Where a great rocket lay before it was fired, if the one who fired it is still there
  railOf(p) {
    const st = this.st.get(p.src), a = p.w.at;
    if (!st || !a) return null;
    const c = Math.cos(st.yaw), n = Math.sin(st.yaw), x = a[0] - 1.1, z = a[2];
    return [p.x0 + x * c - z * n, (st.y ?? this.groundY(p.x0, p.y0)) + a[1], p.y0 + x * n + z * c];
  },
  drawProj(alpha) {
    for (const p of this.sim.proj) {
      if (p.done || !this.lit(p.x, p.y)) continue;
      const dx = p.tx - p.x, dy = p.ty - p.y, L = Math.hypot(dx, dy) || 1,
        s = Math.min(L, p.w.v * DT * alpha), x = p.x + dx / L * s, z = p.y + dy / L * s,
        tot = Math.hypot(p.tx - p.x0, p.ty - p.y0) || 1, k = Math.max(0, Math.min(1, 1 - (L - s) / tot)),
        fx = p.w.fx;
      const y0 = this.groundY(p.x0, p.y0) + (p.a0 ? 3.4 : .7 + p.big * .8),
        y1 = this.groundY(p.tx, p.ty) + (p.air ? 3.4 : .6),
        arc = fx === 'shell' ? 3.2 : fx === 'glob' || fx === 'resin' ? 4.2 : fx === 'acid' ? 1.1 : fx === 'thorn' ? .4 : fx === 'coconut' ? 2 : fx === 'bird' ? 1.5 : fx === 'bees' || fx === 'dust' ? .8 : fx === 'bomblet' ? 1.3 : 0,
        y = y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * arc;
      const X = dx / L, Z = dy / L, dyy = (y1 - y0) / tot;
      if (p.wait > 0) continue;
      const A = this.pAdd, D = this.pSmoke;
      if (fx === 'harpoon') {
        this.beam(x - X * 1.1, y - dyy * 1.1, z - Z * 1.1, x, y, z, .07, [1, .75, .4], .04, 1.6, TRACE);
        this.beam(x - X * 5 * k, y - dyy * 5 * k, z - Z * 5 * k, x - X, y - dyy, z - Z, .025, [.5, .4, .25], .04, .8, ROPE);
        D.add(x - X, y, z - Z, 0, .1, 0, .6, .12, .45, .5, .45, .4, .35);
      } else if (fx === 'cannon' || fx === 'shell') {
        const big = fx === 'shell', b = big ? 1.6 : 1;
        this.beam(x - X * b, y - dyy * b, z - Z * b, x, y, z, .06 * b, [1, .6, .2], .04, 2.2, TRACE);
        A.add(x, y, z, 0, 0, 0, .05, .5 * b, .4 * b, 1, .7, .35, 1);
        if (big) {
          D.add(x, y, z, 0, .2, 0, .9, .25, .9, .22, .2, .18, .45);
          this.lick(x - X * .3, y - .2, z - Z * .3, .35);
        } else if (R() < .6) D.add(x, y, z, 0, .2, 0, .6, .12, .5, .25, .22, .2, .35);
      } else if (this.thrown(fx, p, x, y, z, X, Z, dyy)) continue;
      else if (fx === 'acid' || fx === 'glob') { // a wobbling drop that loses smaller ones
        const b = fx === 'glob' ? 1 : .42, w = 1 + Math.sin(this.time * 31 + p.x0) * .12;
        D.add(x, y, z, 0, 0, 0, .045, b * w, b * w, .45, .88, .13, 1, 0, 0, GOO);
        A.add(x, y, z, 0, 0, 0, .06, b * 1.9, b * 1.5, .4, .9, .12, .5);
        if (R() < (fx === 'glob' ? .9 : .35)) D.add(
          x - X * b * .4, y, z - Z * b * .4, X + (R() - .5) * b * 2, .5, Z + (R() - .5) * b * 2, .55, b * (.15 + R() * .2), .04, .42, .85,
          .1, 1, 7, .4, GOO
        );
        if (fx === 'glob') D.add(x, y, z, 0, .2, 0, .7, .4, 1.1, .2, .32, .07, .3);
      } else if (fx === 'plasma') {
        const b = p.big > .9 ? 1.5 : 1;
        A.add(x, y, z, 0, 0, 0, .05, .55 * b, .45 * b, .35, .68, 1, 1);
        this.beam(x - X * 1.1 * b, y - dyy * 1.1 * b, z - Z * 1.1 * b, x, y, z, .06 * b, [.25, .6, 1], .05, 2.1, TRACE);
        if (R() < .5) A.add(
          x - X * .4, y, z - Z * .4, (R() - .5) * 1.5, (R() - .5) * 1.5, (R() - .5) * 1.5, .25, .05, .02, .5, .8, 1, 1, 0, .8, STREAK
        );
        if (b > 1 && R() < .1) this.bolt(
          x - X * .9, y, z - Z * .9, x + X * .2, y + (R() - .5) * .6, z + Z * .2, [.45, .75, 1], .08, 1, .08
        );
      } else if (fx === 'torpedo') { // the same rocket that lay on the rail: it slides off, climbs, and comes down nose first
        const rail = p.rail === undefined ? (p.rail = this.railOf(p)) : p.rail,
          at = q => {
            const w = tot * q, X1 = p.x0 + X * w, Z1 = p.y0 + Z * w, Y1 = y0 + (y1 - y0) * q + Math.sin(q * Math.PI) * 1.7;
            if (!rail) return [X1, Y1, Z1];
            let m = Math.min(1, w / 5);
            m = m * m * (3 - 2 * m);
            return [(rail[0] + X * w) * (1 - m) + X1 * m, (rail[1] + w * .16) * (1 - m) + Y1 * m, (rail[2] + Z * w) * (1 - m) + Z1 * m];
          },
          [ax, ay, az] = at(k), [bx, by, bz] = at(Math.min(1.02, k + .02)), dx1 = bx - ax, dy1 = by - ay, dz1 = bz - az, l = Math.hypot(dx1, dz1) || 1, h = Math.hypot(l, dy1), ux = dx1 / h, uy = dy1 / h, uz = dz1 / h, M = this.model('s_rocket');
        this.put(M, this.solve(M, ax, ay, az, Math.atan2(dz1, dx1), 1.06, { ...calm, t: this.time, pitch: Math.atan2(dy1, l) }), this.teamCol(p.pl));
        const tail = q => [ax - ux * q, ay - uy * q, az - uz * q];
        this.beam(...tail(.75), ...tail(2.3 + R() * .5), .2, [1, .5, .15], .04, 1.7, RAY);
        A.add(...tail(.85), 0, 0, 0, .06, 1.1, .8, 1, .62, .25, 1);
        for (let i = 0; i < 2; i++) D.add(...tail(1.3 + i * .5), (R() - .5) * .6, .3, (R() - .5) * .6, 1.6 + R(), .24, 1.4, .4, .38, .37, .5);
        this.glow(ax, az, 3.4, [1, .45, .15], .35, .08);
      } else if (fx === 'missile') { // slowly off the ramp, over the top, and down on the place where somebody was
        const at = q => { const w = q ** 1.25; return [p.x0 + X * tot * w, y0 + 1.6 + (y1 - y0 - 1.6) * w + Math.sin(w * Math.PI) * tot * .42, p.y0 + Z * tot * w]; },
          [ax, ay, az] = at(k), [bx, by, bz] = at(Math.min(1.02, k + .02)), h = Math.hypot(bx - ax, by - ay, bz - az) || 1, ux = (bx - ax) / h, uy = (by - ay) / h, uz = (bz - az) / h,
          M = this.model('r_missile'), tail = q => [ax - ux * q, ay - uy * q, az - uz * q];
        this.put(M, this.solve(M, ax, ay, az, Math.atan2(uz, ux), MODELS.r_harb.sc, { ...calm, t: this.time, pitch: Math.atan2(uy, Math.hypot(ux, uz)) }), this.teamCol(p.pl));
        this.beam(...tail(.95), ...tail(2.6 + R() * .7), .2, [1, .5, .15], .04, 1.8, RAY);
        for (let i = 0; i < 2; i++) D.add(...tail(1.4 + i * .5), (R() - .5) * .5, .2, (R() - .5) * .5, 2 + R(), .26, 1.3, .42, .4, .39, .5);
      } else if (fx === 'bomblet') {
        D.add(x, y, z, 0, 0, 0, .045, .13, .13, .16, .15, .14, 1, 0, 0, CHUNK);
        if (R() < .5) A.add(x, y, z, (R() - .5), .3, (R() - .5), .3, .12, .03, 1, .5, .15, .9);
      } else if (fx === 'rocket') {
        const q = Math.sin(k * Math.PI) * (p.side || 0) * .8, up = Math.sin(k * Math.PI) * (p.a0 ? .3 : 1.6),
          rx = x - Z * q, rz = z + X * q, ry = y + up,
          w = Math.cos(k * Math.PI) * Math.PI / tot * (p.a0 ? .3 : 1.6) + dyy;
        this.beam(rx - X * .42, ry - w * .42, rz - Z * .42, rx, ry, rz, .055, [.5, .46, .42], .04, 1.1, ROPE);
        this.beam(rx - X * .42, ry - w * .42, rz - Z * .42, rx - X * 1.25, ry - w * 1.25, rz - Z * 1.25, .1, [1, .5, .15], .04, 1.5, RAY);
        A.add(rx - X * .5, ry - w * .5, rz - Z * .5, 0, 0, 0, .06, .5, .4, 1, .62, .25, 1);
        D.add(rx - X * .9, ry - w * .9, rz - Z * .9, (R() - .5) * .5, .2, (R() - .5) * .5, .8 + R() * .5, .14, .7, .4, .38, .37, .5);
        if (R() < .3) A.add(
          rx - X * .6, ry, rz - Z * .6, -X * 3 + (R() - .5) * 2, R(), -Z * 3 + (R() - .5) * 2, .3, .05, .02, 1, .6, .25, 1, 6, .8, STREAK
        );
      } else {
        this.beam(x - X * .7, y - dyy * .7, z - Z * .7, x, y, z, .07, [1, .3, .12], .04, 1.8, TRACE);
        A.add(x, y, z, 0, 0, 0, .05, .5, .4, 1, .4, .2, 1);
      }
    }
  },
  // Robots: the foundry in orbit fires a kit at the marked spot. f: how far it has fallen, open: how far its plates have folded out
  kit(e, x, g, z, f, n, open) {
    const b = this.model('r_kit'), u = this.kitU ||= { t: 0, w: 0, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0 };
    u.open = open;
    u.down = Math.min(1, Math.max(0, open - .5) * 2) * Math.min(1, .25 + e.prog * 2.2);
    if (f < 1) {
      const k = 1 - f, X = x - k * 16, Y = g + k * 46, Z = z - k * 9;
      this.put(b, this.solve(b, X, Y, Z, 0, n * .8, u, .1, .28, .16), this.teamCol(e.pl), 999, .35 * f);
      for (let i = 0; i < 3; i++) {
        const q = R() * 3;
        this.pSmoke.add(
          X - q * .34, Y + q, Z - q * .2, (R() - .5) * 1.5, 1, (R() - .5) * 1.5, .35, n * .4, n * .85, 1, .4, .1, 1, 0, .8, FIRE
        );
      }
      this.pAdd.add(X, Y - .3, Z, 0, 0, 0, .08, n * 1.5, n * 1.2, 1, .6, .3, .9);
      this.pAdd.add(X, Y, Z, (R() - .5) * 8, 6 + R() * 8, (R() - .5) * 8, .5, .07, .03, 1, .6, .25, 1, 4, .8, STREAK);
      this.pSmoke.add(X - .8, Y + 2.2, Z - .5, (R() - .5), .4, (R() - .5), 1.8, n * .3, n * .9, .16, .145, .14, .5);
      // the ground lights up long before it is there, and the air in front of it is pushed aside
      this.glow(x, z, n * (.7 + 1.5 * f), [1, .36, .12], .15 + f * f * .9, .01);
      if (f > .55) {
        this.beam(X, Y, Z, X + k * 7, Y + 20 * (1.1 - f * .4), Z + k * 4, n * .16, [1, .5, .2], .03, 1.7, RAY);
        for (let i = 0; i < 2; i++) { const a = R() * 6.28, q = n * (.5 + R() * .5); this.pSmoke.add(x + Math.cos(a) * q, g + .1, z + Math.sin(a) * q, Math.cos(a) * 4, .3, Math.sin(a) * 4, .7, .3, 1.1, .36, .28, .21, .4, 0, 1.4); }
      }
      return;
    }
    if (open > 0 && open < 1) for (let i = 0; i < 4; i++) if (R() < .6) { // steam shoots out of the seams while it unfolds
      const a = i * 1.571 + .785 + (R() - .5) * .5, v = 3 + R() * 3;
      this.pSmoke.add(x + Math.cos(a) * n * .4, g + .3 + R() * .5, z + Math.sin(a) * n * .4, Math.cos(a) * v, .8 + R(), Math.sin(a) * v, .7 + R() * .5, .25, 1.4, .62, .58, .55, .4, 0, 2.2);
      if (R() < .4) this.spark(x + Math.cos(a) * n * .45, g + .5, z + Math.sin(a) * n * .45, 2, [1, .5, .2], 3, .08);
    }
    const sink = Math.max(0, e.prog - .86) * 7;
    if (sink < 1) this.put(
      b, this.solve(b, x, g - .1 - sink * n * .3, z, 0, n * .92, u), this.teamCol(e.pl), 999, Math.max(0, .5 - open * .5)
    );
  },
  // Elites: a dropship brings the folded house under its belly, brakes, hangs in the air, lets it down on four ropes of light, and is
  // off again. It flies like something with mass: speed changes softly, the body leans into every change of speed, and the four engines
  // turn to where the push has to come from. Returns where the house is: [x, y, z, lean x, lean z]
  haul(e, x, g, z, A, n, dt) {
    const S = this.model('e_haul'), a = 2.2 + (e.id % 5) * .35, c = Math.cos(a), q = Math.sin(a), low = LANDING.lower, off = low + .4, G = 13,
      sc = .1 + n * .32, drop = 2.2, L = .3 + .2 * n + .28 * sc, tie = brake(A / IN), out = go(A - off, 1.4), late = Math.max(0, A - off);
    // way still to go, push forward and upward
    const d = A < IN ? -42 * tie.left : 12 * out.way, ax = A < IN ? -42 * tie.push / IN ** 2 : 12 * out.push, ay = A < IN ? 6 * tie.push / IN ** 2 : 1.7 * out.push,
      free = Math.min(1, Math.max(0, A - low) * 2.2), // without its load it bobs up
      y = L + drop + (A < IN ? 6 * tie.left : 1.7 * out.way) + .5 * free * free * (3 - 2 * free) + (A > IN ? Math.sin((A - IN) * 1.6) * .05 : 0),
      push = Math.atan2(ax, G + ay), lean = push * .6, lx = c * lean, lz = q * lean, X = x + c * d, Y = g + y, Z = z + q * d;
    if (late < 3.4) {
      const u = this.haulU ||= { t: 0, w: 0, mv: 0, a: 9, wk: 0, sg: 0, shots: 0 }, power = Math.hypot(ax, G + ay) / G * (A < low ? 1 : .8), lit = this.lit(X, Z);
      u.t = this.time;
      u.aim = push - lean;
      u.open = Math.min(1, Math.max(0, A - IN - .1) * 3) * (1 - Math.min(1, late * 1.5));
      const m = this.solve(S, X, Y, Z, a, sc, u, 0, lx, lz);
      this.put(S, m, this.teamCol(e.pl));
      const sx = -Math.sin(push), sy = -Math.cos(push);
      for (let i = 0; i < 4; i++) { // the jets point where the engines point
        const p = tv.set(0, -.3, 0).applyMatrix4(m[(S.nac ||= [0, 1, 2, 3].map(i => S.M.parts.findIndex(p => p.n === 'n' + i)))[i]]), l = sc * power * (.75 + R() * .25);
        this.beam(p.x, p.y, p.z, p.x + c * sx * l, p.y + sy * l, p.z + q * sx * l, sc * .2, [.35, .7, 1], .03, .7 + power * .3, RAY);
        this.pAdd.add(p.x, p.y, p.z, c * sx * 6, sy * 6, q * sx * 6, .07, sc * .6, sc * .3, .5, .8, 1, .8);
        if (lit && (A < IN || late > .3) && R() < .35) this.pSmoke.add(p.x, p.y - .3, p.z, c * sx * 5 + (R() - .5), sy * 4, q * sx * 5 + (R() - .5), 1.1 + R(), .2, 1.3, .6, .66, .74, .15, 0, 1);
      }
      const dr = late > .1 ? Math.min(1, late) : 0; // the drives at the back only push when it leaves
      if (dr) for (const w of [-1, 1]) {
        const p = tv.set(-1.26, .2, w * .24).applyMatrix4(m[0]), l = sc * dr * (1.6 + R() * .4);
        this.beam(p.x, p.y, p.z, p.x - c * l, p.y - l * Math.sin(-lean) * .5, p.z - q * l, sc * .15, [.4, .75, 1], .03, 1.1, RAY);
      }
      if (lit && A > IN - .7 && late < .5) { // it hangs on its engines: dust rolls away in a ring
        this.glow(x, z, n * 1.6, [.35, .65, 1], .4, .04);
        for (let i = 0; i < 3; i++) if (R() < dt * 34) {
          const w = R() * 6.28, r = n * (.5 + R() * .3), v = 3.5 + R() * 2.5;
          this.pSmoke.add(x + Math.cos(w) * r, g + .15, z + Math.sin(w) * r, Math.cos(w) * v, .25, Math.sin(w) * v, 1.1 + R() * .7, .4, 1.9, .42, .38, .34, .34, 0, 1.5);
        }
      }
    }
    if (A >= low) return [x, g, z, 0, 0];
    if (A < IN) return [X + c * L * Math.sin(-lean), Y - L * Math.cos(lean), Z + q * L * Math.sin(-lean), lx, lz]; // in the claws
    // on its ropes: down softly, still swinging a little from the braking
    const t = A - IN, k = Math.min(1, t / (low - IN)), up = drop * (1 - k * k * k * (10 - 15 * k + 6 * k * k)), rope = Math.min(1, t * 2),
      w = .13 * rope * Math.exp(-1.9 * t) * Math.sin(t * 4.6) * L, hx = x + c * w, hz = z + q * w;
    for (const i of [-1, 1]) for (const j of [-1, 1]) if (R() < dt * 34) this.beam(
      x + (c * i - q * j) * .55 * sc, Y - .4 * sc, z + (q * i + c * j) * .55 * sc, hx + (c * i - q * j) * n * .22, g + up + .3 + .2 * n,
      hz + (q * i + c * j) * n * .22, .05, [.4, .75, 1], .1, 1, FLOW
    );
    return [hx, g + up, hz, c * w * .3, q * w * .3];
  },
  // The atomic bomb: out of the silo, out of sight, and down on the mark. The mark is visible to everybody, fog or not
  drawNukes(dt, ring) {
    const s = this.sim, T = this.time, still = this.nukeU ||= { t: 0 };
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
          this.beam(n.x0, y, n.y0, n.x0, y - (1.6 + R() * .5) * k, n.y0, .34, [1, .55, .2], .03, 2, RAY);
          this.pAdd.add(n.x0, y - .1, n.y0, 0, -4, 0, .1, 2.4 * k, 1.4, 1, .62, .28, .9);
          for (let i = 0; i < 4; i++) this.pSmoke.add(
            n.x0 + (R() - .5) * .3, Math.max(g0 + .3, y - .4 - R() * 1.2), n.y0 + (R() - .5) * .3, (R() - .5) * 2, y - g0 > 2 ? -5 : .4,
            (R() - .5) * 2, .4,
            .5, 1.5, 1, .45, .12, 1, 0, 1.5, FIRE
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
        this.beam(x, y + 2, n.y, x - 1.1, y + 9, n.y, .3, [1, .5, .18], .03, 1.6, TRACE);
        for (let i = 0; i < 3; i++) {
          const q = R() * 5;
          this.pSmoke.add(x - q * .16, y + 2 + q, n.y, (R() - .5), 2, (R() - .5), .4, .5, 1.3, 1, .45, .12, 1, 0, .8, FIRE);
        }
        this.pSmoke.add(x, y + 4, n.y, (R() - .5) * .4, .3, (R() - .5) * .4, 2.4, .6, 1.8, .4, .38, .36, .5);
      }
    }
    // the cloud: a stem that sucks up the ground, and a cap that rolls outwards
    for (const m of this.mush ||= []) {
      m.t += dt;
      const k = m.t / m.d, h = 1.5 + 9 * (1 - (1 - Math.min(1, k * 1.6)) ** 2.4),
        n = Math.ceil(dt * 170 * Math.max(0, 1 - k * 1.15)), hot = Math.max(0, 1 - m.t / 3.4),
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
          const w = cap * .85 * R();
          this.pSmoke.add(
            m.x + C * w, m.g + h + R() * 1.6 - .3, m.y + S * w, C * 1.4, 1.6 - w * .5, S * 1.4, .7 + hot * .5, 1.6, 3.4 + 1.4 * hot, 1,
            .36 + hot * .2,
            .07, .4 + hot * .6, 0, .8, FIRE
          );
        }
      }
      if (hot > 0) this.glow(m.x, m.y, 13 * hot + 3, [1, .4, .1], .6 * hot, .1, h);
      if (hot > .3 && R() < dt * 9) this.bolt(
        m.x + (R() - .5) * cap, m.g + h, m.y + (R() - .5) * cap, m.x + (R() - .5) * cap * 1.6, m.g + h * .4, m.y + (R() - .5) * cap,
        [1, .7, .5], .2, 1.4, .25
      );
    }
    this.mush = this.mush.filter(m => m.t < m.d);
    this.white = Math.max(0, (this.white || 0) - dt * (this.white > .5 ? 2.6 : .7));
    this.r.toneMappingExposure = 1.25 * (1 + (this.white || 0) ** 1.6 * 5);
  },
  // From orbit: a pod on a tail of fire, or a ship that sinks through the clouds
  drawDrops(near, ring) {
    const s = this.sim;
    for (const d of s.drops) {
      if (!near(d.x, d.y, 9)) continue;
      const D = DEF[d.def], g = this.groundY(d.x, d.y), k = Math.max(0, (d.at - s.tick - this.alpha) / 40),
        // a pod falls, brakes on its jets, and touches the ground at a walking pace
        fall = k * k * (.25 + .75 * k), y = D.air ? Math.max(LV, g) + 3 + k * k * 22 : g + fall * 34, x = d.x - (D.air ? 0 : fall * 5),
        b = this.model(D.air ? d.def : 'e_pod');
      ring(d.x, g, d.y, D.r + .35 + k * 1.2, 0x7ccfff);
      this.put(
        b,
        this.solve(b, x, y, d.y, d.ang ?? 1, D.air ? size(b.M) : .85 + D.r * .5, {
          t: this.time, w: 0, mv: 0, a: 9, wk: 0, sg: 0, aim: 0, shots: 0,
        }),
        this.teamCol(d.pl)
      );
      if (D.air) {
        this.beam(d.x, y - .3, d.y, d.x, g + .1, d.y, D.r * .5, [.3, .66, 1], .03, .4, FLOW);
        this.pAdd.add(d.x, y - .6, d.y, 0, -4, 0, .3, D.r * 1.5, .3, .35, .7, 1, .35);
        continue;
      }
      if (k > .62) { // still glowing from the way down
        const h = (k - .62) * 2.6;
        this.pAdd.add(x, y - .2, d.y, 0, 0, 0, .1, 1.3, .8, 1, .62, .28, h);
        this.beam(x, y, d.y, x - .55 * h, y + 3.4 * h, d.y, .14, [1, .5, .2], .03, 1.3 * h, TRACE);
      } else { // four small jets, and dust that drifts away
        const j = Math.min(1, (.66 - k) * 5) * (.55 + .45 * Math.min(1, k * 6)), l = (1 + R() * .3) * j * (.8 + k * 2), w = .16 + D.r * .12;
        for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.beam(x + a * w, y + .25, d.y + c * w, x + a * w * 1.3, Math.max(g, y + .15 - l), d.y + c * w * 1.3, .09, [.45, .75, 1], .03, 1.5, RAY);
        const near = 1 - Math.min(1, (y - g) / 3);
        if (near > 0) {
          this.glow(x, d.y, 2.6, [.4, .7, 1], .5 * near, .04);
          for (let i = 0; i < 2; i++) if (R() < .5 * near) { const a = R() * 6.28, v = 1.6 + R() * 1.4; this.pSmoke.add(x + Math.cos(a) * .4, g + .1, d.y + Math.sin(a) * .4, Math.cos(a) * v, .25, Math.sin(a) * v, 1 + R() * .5, .25, 1.1, .45, .41, .37, .32, 0, 1.4); }
        }
        if (R() < .4) this.pSmoke.add(x, y + .9, d.y, (R() - .5) * .4, .5, (R() - .5) * .4, 1.2, .16, .8, .62, .64, .68, .22);
      }
    }
  },
  // The dead: flesh lies in heaps, machines stand burnt out where they stopped
  drawRemains(dt, near) {
    const s = this.sim, A = this.pAdd;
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
        // what exploded here has no body any more: a heap of scrap that shrinks while somebody works on it
        if (r.end < Infinity) {
          const k = (.42 + big * .78) * (.72 + .28 * v) * (1 - up * .7) * Math.min(1, (age - 1) * 3), H = this.model('scrap');
          this.put(H, this.solve(H, r.x, g - (1 - left) * .7, r.y, h * 6.28, k), [.25, .2, .17], 999, 0, 0, h);
        } else this.put(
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
          r.x + (R() - .5) * .6, g + (r.end < Infinity ? .3 : b.M.h * .5), r.y + (R() - .5) * .6, .3, 1.1, 0, 1.9, .3, 1.5, .07, .065, .06,
          .45
        );
        if (R() < dt * .7) this.spark(r.x + (R() - .5), g + .5, r.y + (R() - .5), 3, [1, .6, .3], 2, .08);
      } else {
        // where a person fell, the body lies first; the heap only comes when it is gone, and where it came to rest
        const body = age < 6 && this.corpses.find(c => c.doll && Math.abs(c.x - r.x) + Math.abs(c.z - r.y) < .02);
        if (body) { const q = body.doll.at; Object.assign(r, { lx: q.x, lz: q.z, wait: body.d - 1.4 }); }
        const b = this.model('meat'), old = age - (r.wait || 0), k = Math.max(0, Math.min(1, old / 1.4)) * left * (.35 + .65 * r.v / r.max), X = r.lx ?? r.x, Z = r.lz ?? r.y,
          sc = (.6 + Math.min(1.5, Math.sqrt(r.max) * .13)) * k * (r.wait ? .8 : 1);
        if (k > .01) this.put(b, this.solve(b, X, this.groundY(X, Z) - (1 - r.v / r.max) * .12, Z, r.id * 2.4, sc), [.6, .5, .4], 999, 0, 0, r.id % 7 / 7);
      }
      if (sink && R() < dt * 9) {
        const a = R() * 6.28, d = .3 + R() * .5;
        A.add(
          r.x + Math.cos(a) * d, g + .5 + R() * .4, r.y + Math.sin(a) * d, -Math.cos(a) * d, -.7, -Math.sin(a) * d, .7, .2, .05, .6, 1, .25,
          1
        );
      }
    }
  },
  drawZones(dt) {
    const T = this.time, A = this.pAdd;
    for (const z of this.sim.zones) {
      if (z.k === 'strike' || z.k === 'sunfall' || !this.lit(z.x, z.y)) continue;
      const g = this.groundY(z.x, z.y),
        pt = () => { const a = R() * 6.28, r = Math.sqrt(R()) * z.r; return [z.x + Math.cos(a) * r, z.y + Math.sin(a) * r]; };
      if (z.k === 'blaze') { this.embers(z, dt); continue; }
      if (this.drawFavour(z, dt, g, pt)) continue;
      if (z.k === 'lance') { // first the fleet takes aim, then it burns
        const wait = z.from - this.sim.tick;
        if (wait > 0) {
          for (let i = 0; i < 3; i++) {
            const a = T * 3 + i * 2.094, r = z.r * (.2 + wait / 60 * 2);
            this.beam(
              z.x + Math.cos(a) * r, g + 14, z.y + Math.sin(a) * r, z.x + Math.cos(a) * r * .6, g + .1, z.y + Math.sin(a) * r * .6, .06,
              [.3, .7, 1], .05, 1.5
            );
            A.add(z.x + Math.cos(a) * r * .6, g + .15, z.y + Math.sin(a) * r * .6, 0, 0, 0, .06, .7, .5, .5, .8, 1, 1, 0, 0, STAR);
          }
          continue;
        }
        this.beam(z.x, g - .4, z.y, z.x, g + 24, z.y, z.r * (.3 + Math.sin(T * 40) * .02), [.25, .55, 1], .05, 1.5);
        for (let i = 0; i < 2; i++) { // lightning winds itself around the pillar
          const a = R() * 6.283, b = a + 1.6;
          this.bolt(
            z.x + Math.cos(a) * z.r * .8, g + R() * 2, z.y + Math.sin(a) * z.r * .8, z.x + Math.cos(b) * z.r * .5, g + 4 + R() * 5,
            z.y + Math.sin(b) * z.r * .5, [.5, .78, 1], .12, 1.5, .25
          );
        }
        this.glow(z.x, z.y, z.r * 4.5, [.4, .7, 1], .55, .1, 2);
        this.shakeAt(z.x, z.y, .3);
        if (R() < dt * 9) { this.wave(z.x, g, z.y, z.r * 2.4, [.35, .65, 1], .35, .8); this.shock(z.x, g + .5, z.y, z.r * 2.6, .4, .4); }
        for (let i = 0; i < 3; i++) {
          const [x, y] = pt();
          A.add(x, g + .2, y, (x - z.x) * 3, 3 + R() * 5, (y - z.y) * 3, .6, .08, .03, .6, .85, 1, 1, 8, .8, STREAK);
        }
        if (R() < .3) { const [x, y] = pt(); this.pSmoke.add(x, g + .2, y, x - z.x, 1, y - z.y, .5, .6, 1.6, .3, .6, 1, 1, 0, 1, FIRE); }
        if (R() < .4) { const [x, y] = pt(); this.pSmoke.add(x, g + .3, y, (x - z.x), 1.5, (y - z.y), 1.6, .6, 2.4, .2, .19, .19, .5); }
        if (R() < .15) this.burnt(z.x + (R() - .5) * z.r, z.y + (R() - .5) * z.r, 1.4);
        continue;
      }
      if (z.k === 'spores') {
        if (R() < dt * 45) { const [x, y] = pt(); this.pSmoke.add(x, g + .3, y, .2, .5, 0, 1.6, .5, 1.7, .3, .22, .24, .4); }
        if (R() < dt * 30) { const [x, y] = pt(); A.add(x, g + R() * 1.5, y, R() - .5, .5, R() - .5, .9, .13, .03, 1, .74, .34, 1); }
        if (R() < dt * 5) this.glow(z.x, z.y, z.r * 1.8, [.7, .45, .3], .18, .4);
      } else if (z.k === 'fallout') {
        if (R() < dt * 50) { const [x, y] = pt(); this.pSmoke.add(x, g + 2.5 + R() * 2, y, .3, -.7, .1, 2.2, .09, .07, .55, .53, .48, .8); }
        if (R() < dt * 26) { const [x, y] = pt(); A.add(x, g + .2 + R() * .8, y, 0, .3, 0, 1.4, .2, .05, .75, 1, .25, .7); }
        if (R() < dt * 9) { const [x, y] = pt(); this.pSmoke.add(x, g + .3, y, .2, .3, 0, 2.4, 1, 2.8, .34, .36, .2, .22); }
      } else if (z.k === 'pool' && z.hot) { // boiling sap
        this.glow(z.x, z.y, z.r * 1.7, [1, .48, .1], .3, .06);
        if (R() < dt * 26) { const [x, y] = pt(), s = .14 + R() * .22; this.pSmoke.add(x, g + .05, y, 0, .12, 0, .6, s * .4, s, 1, .46, .07, 1, 0, 0, GOO); }
        if (R() < dt * 12) { const [x, y] = pt(); this.pSmoke.add(x, g + .2, y, 0, 1, 0, 1.4, .3, 1.2, .6, .55, .5, .3); }
      } else if (z.k === 'pool') {
        this.burnt(z.x, z.y, z.r * .9, 1);
        if (R() < dt * 16) {
          const [x, y] = pt(), s = .1 + R() * .16;
          this.pSmoke.add(x, g + .04, y, 0, .12, 0, .5, s * .3, s, .42, .85, .1, 1, 0, 0, GOO);
        }
        if (R() < dt * 9) { const [x, y] = pt(); this.goo(x, g + .1, y, 2, 1.6, undefined, .08); }
        if (R() < dt * 12) { const [x, y] = pt(); this.pSmoke.add(x, g + .2, y, 0, .7, 0, 1.4, .3, 1.1, .2, .32, .07, .32); }
      } else if (z.k === 'barrage') {
        if (R() < dt * 16) {
          const [x, y] = pt(), a = R() * 6.28;
          for (let i = 0; i < 7; i++) this.pSmoke.add(
            x + Math.cos(a) * i * .4, g + .5 + i * .75, y + Math.sin(a) * i * .4, 0, .2, 0, .7 + i * .06, .2, .6, .45, .42, .4, .5
          );
          this.beam(x + Math.cos(a) * 2.6, g + 5.4, y + Math.sin(a) * 2.6, x, g + .2, y, .08, [1, .5, .2], .12, 2, TRACE);
          this.boom(x, g + .2, y, 1, [1, .5, .12]);
        }
      } else if (z.k === 'bombs' && R() < dt * 15) { const [x, y] = pt(); this.boom(x, g + .2, y, 1, [1, .5, .12]); }
    }
  },
};
