// View, part: units and buildings, every frame
import { MODELS } from '../models.js';
import { DT, LANDING, ABILITIES } from '../data.js';
import { LV } from '../map.js';
import { FXCOL, size, tm } from './shared.js';
import { skin } from './looks.js';

const jetTime = e => (e.def.w?.[0].fx === 'flame' ? e.def.w[0].cd : 0); // seconds between two bursts of a flamethrower

export const units = {
  // Moves the model of one unit, building or resource to where it is now, and adds what belongs to it
  drawEntity(e, dt, near, ring, core) {
    const s = this.sim, T = this.time, alpha = this.alpha, u = this.u ||= {};
    const x = e.px === undefined ? e.x : e.px + (e.x - e.px) * alpha, z = e.py === undefined ? e.y : e.py + (e.y - e.py) * alpha;
    let st = this.st.get(e.id);
    if (!st) this.st.set(e.id, (st = {
      w: Math.random() * 6, mv: 0, sg: 0, yaw: e.ang || 0, y: null, seed: Math.random(), wk: 0, x, z, smoke: 0, born: T,
    }));
    const g = this.groundY(x, z);
    if (e.kind === 'n') {
      if (!this.shows(e) || !near(x, z) || e.cover) return;
      const b = this.model(e.t);
      this.put(b, this.solve(b, x, g, z, st.seed * 6, e.t === 'ore' ? .75 + .45 * e.amt / e.max : 1), [.5, .5, .5]);
      if (e.t === 'gas' && this.lit(x, z) && Math.random() < dt * 4) this.pSmoke.add(
        x, g + .4, z, 0, .9, 0, 2.5, .5, 1.6, .5, .35, .8, .35
      );
      return;
    }
    const air = e.def.air, ty = air ? Math.max(LV, g) + 3 : g;
    st.y = st.y === null ? ty : air ? st.y + (ty - st.y) * Math.min(1, dt * 3) : ty;
    const dx = x - st.x, dz = z - st.z, d = Math.min(1, Math.hypot(dx, dz));
    st.x = x;
    st.z = z;
    if (e.sel && !this.secret(e)) ring(
      x, g, z, e.r * 1.25 + .1, e.pl === this.pl ? 0x5dff6a : s.hostile(this.pl, e.pl) ? 0xff4a3a : 0xffd84a
    );
    if (!this.shows(e) || !near(x, z)) return;
    this.sway(e, st, d, air, dt);
    st.fl = Math.max(0, (st.fl || 0) - dt * 3.2);
    const V = e.pl >= 0 ? s.players[e.pl].en.volt : 1;
    st.t = e.def.f === 'r' && e.kind === 'u' && V > .7 ? T : (st.t || st.seed * 20) + dt * V;
    /* the swarm shares one clock: every head turns at the same moment */
    const since = (s.tick + alpha - e.shotAt) * DT, busy = e.kind === 'b' ? (e.q.length ? 1 : 0) : s.tick - (e.work || -99) < 4 ? 1 : 0;
    st.wk += (busy - st.wk) * Math.min(1, dt * 6);
    const jet = jetTime(e);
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
        if (f < 1) { ring(x, g, z, n * .55 + (1 - f) * 1.6, 0xff3a20); return; }
        cut = g + .1 + b.M.h * Math.max(0, (A - LANDING.shot - .8) / (e.def.t - LANDING.shot - .8)) * 1.05;
      } else {
        asleep = 1;
        hang = this.haul(e, b, x, g, z, A, n, dt);
        if (hang < 0) return;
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
    this.ambience(e, st, b, mats, x, g, z, sc, dt, { jet, busy, V });
  },
  // Weight: the body lags behind turns and starts, and swings back when it was struck
  sway(e, st, d, air, dt) {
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
      if (Math.abs(st.jx) + Math.abs(st.jz) + Math.abs(st.jvx) + Math.abs(st.jvz) < .01) { st.jv = 0; st.jx = st.jz = st.jvx = st.jvz = 0; }
    }
  },
  // Smoke, damage, and the signs of everything that acts on a unit
  ambience(e, st, b, mats, x, g, z, sc, dt, { jet, busy, V }) {
    const s = this.sim, T = this.time, C = FXCOL[e.def.f];
    if (!this.lit(x, z)) { st.jet = null; return; }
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
      this.pAdd.add(x + Math.cos(a) * r, g + .2, z + Math.sin(a) * r, -Math.cos(a) * .4, .9, -Math.sin(a) * .4, 1, .2, .05, .5, 1, .2, .9);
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
    if (e.def.aura && this.domes < 24) {
      const r = e.def.aura * (1 + Math.sin(T * 2 + st.seed * 6) * .012);
      tm.makeScale(r, r * .72, r).setPosition(x, g, z);
      this.dome.setMatrixAt(this.domes++, tm);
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
  },
};
