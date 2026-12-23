// View, part: fire, the fallen, wrecks, shots, landings and warheads
import * as THREE from 'three';
import { DT, LANDING, ABILITIES, DEF } from '../data.js';
import { LV } from '../map.js';
import { V3, tm, col, tp, tq, te, ts, tq2, tm2, FXCOL, size } from './shared.js';

export const field = {
  // ---------- fire ----------
  lick(x, y, z, s, A = this.pAdd) {
    const h = Math.random();
    A.add(
      x, y, z, (Math.random() - .5) * .5, 1.2 + Math.random(), (Math.random() - .5) * .5, .3 + Math.random() * .3, s * .75, s * .12, 1,
      .34 + h * .3, .05 + h * .08, .75, -1.5
    );
    if (A === this.pAdd && h < .22) this.pSmoke.add(x, y + .4, z, .2, 1.3, 0, 1.1, s * .4, s * 1.4, .07, .06, .055, .45);
  },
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
  },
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
  },
  // Firelight on the ground
  glow(x, z, r, c, i, d) { if (this.glows.length < 60) this.glows.push({ x, z, r, c, i, d, t: 0 }); },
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
        this.onCrash?.(c.x, c.z, c.flesh);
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
  },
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
  },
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
  },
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
  },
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
  },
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
  },
  // The dead: flesh lies in heaps, machines stand burnt out where they stopped
  drawRemains(dt, near) {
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
  },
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
  },
};
