// View, part: short effects (beams, sparks, explosions, blood) and the way units die
import { MODELS } from '../models.js';
import { DEF } from '../data.js';
import { ON } from './events.js';
import { FXCOL, size, tm, tq, tp, ts, col } from './shared.js';

// Seconds that a giant staggers before it goes down
const AGONY = {
  s_tank: .55, s_ship: 1.5, m_col: .75, m_vat: .75, m_brute: .4, m_shell: .4, s_beast: .5, r_thresh: .35, r_tri: .4, r_bomb: .9,
  r_moloch: 1.6, e_tank: .4, e_frig: 1.1, e_dread: 2.4, s_fort: 1.7, r_titan: 2, m_deep: 1.8,
};

const isBuilding = id => DEF[id]?.kind === 'b';

export const effects = {
  drawWaves(dt) {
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
  },
  drawBeams(dt) {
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
  },
  beam(x0, y0, z0, x1, y1, z1, w, c, d = .15, i = 2) {
    if (this.beams.length < 400) this.beams.push({ x0, y0, z0, x1, y1, z1, w, c, d, i, t: 0 });
  },
  spark(x, y, z, n, c, v = 3, sz = .13) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, s = v * (.4 + Math.random());
      this.pAdd.add(x, y, z, Math.cos(a) * s, Math.random() * v, Math.sin(a) * s, .25 + Math.random() * .35, sz, .02, ...c, 1, 9);
    }
  },
  boom(x, y, z, r, c, smoke = [.12, .1, .09]) {
    this.scare(x, z, 5 + r * 3);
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
  },
  // Pressure wave running over the ground
  wave(x, y, z, r, c, d = .4, i = 1) { this.waves.push({ x, y: Math.max(y, this.groundY(x, z) + .15), z, r, c, d, i, t: 0 }); },
  dust(x, y, z, r) {
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * 6.283 + Math.random() * .3, v = r * (1.6 + Math.random());
      this.pSmoke.add(
        x + Math.cos(a) * .4, y + .2, z + Math.sin(a) * .4, Math.cos(a) * v, .35, Math.sin(a) * v, .7 + Math.random() * .6, r * .16,
        r * .55, .3, .24, .19, .5, 0, 2.4
      );
    }
  },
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
    if (MODELS[e.def.id]?.org) this.gore(x, y, z, n + 2, dx, dz, 2 + k * 3, e.def.f === 'm');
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
  },
  mark(x, y, c) { this.marks.push({ x, y, c, t: 0 }); },
  event(e) { ON[e.t]?.call(this, e); },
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
      big = D.h > 2.4 || e.def === 's_ship', org = D.org, R = Math.random;
    const mats = this.solve(
      b, e.x, g, e.y, st?.yaw ?? e.ang, (e.scale || 1) * (isBuilding(e.def) ? 1 : size(b.M)),
      st ? { t: st.t || 0, w: st.w, mv: 0, a: 9, wk: 0, sg: st.sg, aim: 0, shots: 0 } : null
    );
    const a0 = R() * 6.28, hot = st && this.time - (st.hT ?? -9) < .6, dx = hot ? st.hx : Math.cos(a0),
      dz = hot ? st.hz : Math.sin(a0), pw = hot ? .3 + st.hk : .3, air = DEF[e.def].air,
      hold = AGONY[e.def] || 0, yaw = st?.yaw ?? e.ang ?? 0;
    // whoever bursts leaves nothing that could lie there; machines fly apart and burn out quickly
    if (this.corpses.length < 60 && e.def !== 'm_burst') this.corpses.push({
      m: e.def, f, flesh: D.org, man: D.body === 'person', rest: mats.map(m => m.clone()), x: e.x, y: g, z: e.y, dx, dz, pw,
      far: isBuilding(e.def) ? 0 : pw * (hold ? .3 : 1.5), fx: Math.cos(yaw), fz: Math.sin(yaw), air, hold,
      drop: hold && air ? Math.max(0, g - this.groundY(e.x, e.y) - .3) : 0, r: DEF[e.def].r, h: D.h, roll: (R() - .5) * 1.1, t: 0,
      d: org ? (big ? 4 : 2.6) : big ? 2.3 : 1.5, c: this.teamCol(e.pl).map(v => v * .5), burn: st?.burn > this.time,
    });
    // the rest follows when it goes down
    if (hold) {
      this.st.delete(e.id);
      if (org) this.gore(e.x, g + D.h * .5, e.y, 16, dx, dz, 4);
      else this.boom(e.x, g + D.h * .4, e.y, .8, FXCOL[f]);
      return;
    }
    const Y = g + D.h * .35, bd = b.M.parts.length && isBuilding(e.def);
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
  },
};
