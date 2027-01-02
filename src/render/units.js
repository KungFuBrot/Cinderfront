// View, part: units and buildings, every frame
import { MODELS } from '../models.js';
import { DT, ABILITIES, UNITS, ALOFT, DEF, needs, trains } from '../data.js';
import { LV } from '../map.js';
import { FXCOL, V3, M4, size, tm, tm2 } from './shared.js';
import { RAY, FLOW, CONE } from './light.js';
import { STREAK, STAR, GOO } from './particles.js';

const R = Math.random, tv = new V3(), tw = new V3(), tm3 = new M4();
// Where the workers have their load: part of the body, place on it, size
const CARRY = { s_worker: ['torso', .36, .13, 0, 1.25], e_worker: ['torso', .36, .14, 0, 1.2], r_worker: ['body', -.02, .42, 0, 1.2], m_worker: ['body', -.1, .36, 0, 1.25] };

const jetTime = e => (e.def.w?.[0].fx === 'flame' ? e.def.w[0].cd : 0); // seconds between two bursts of a flamethrower

// Buildings that sometimes have something to do and sometimes not. The rest (homes, towers, power houses) never sleeps
const SHOP = {},
  isShop = d => (SHOP[d.id] ??=
    !d.special && (trains(d.id).length || d.up || d.hold || Object.values(UNITS).some(u => u.f === 'm' && needs(u).includes(d.id))) ? 1 : 0);

export const units = {
  // Is this building busy? Mutants work in their pods, so whatever the creature in the pod needs is busy
  atWork(e, st) {
    if (e.q.length || e.inside?.length) return 1;
    return e.def.f === 'm'
        && this.sim.list.some(p =>
          p.uid && !p.dead && p.pl === e.pl && (UNITS[p.uid].from === e.def.id || needs(UNITS[p.uid]).includes(e.def.id)))
      ? 1
      : 0;
  },
  // Moves the model of one unit, building or resource to where it is now, and adds what belongs to it
  drawEntity(e, dt, near, ring, core) {
    const s = this.sim, T = this.time, alpha = this.alpha, u = this.u ||= {};
    const x = e.px === undefined ? e.x : e.px + (e.x - e.px) * alpha, z = e.py === undefined ? e.y : e.py + (e.y - e.py) * alpha;
    let st = this.st.get(e.id);
    if (!st) this.st.set(e.id, (st = { w: R() * 6, mv: 0, sg: 0, yaw: e.ang || 0, y: null, seed: R(), wk: 0, x, z, smoke: 0, born: T, }));
    if (e.def?.base && st.y === null) st.sg = 1;
    const g = this.groundY(x, z);
    if (e.t === 'post') { this.drawPost(e, st, x, g, z, dt, near, ring); return; }
    if (e.kind === 'n') {
      if (!this.shows(e) || !near(x, z) || e.cover) return;
      const b = this.model(e.t);
      this.put(b, this.solve(b, x, g, z, st.seed * 6, .35 + .9 * e.amt / e.max), [.5, .5, .5]); // as large as what is left
      return;
    }
    const air = e.def.air, house = e.def.house, base = house ? DEF[house] : e.def, ty = air ? Math.max(LV, g) + 3 + (e.alt || 0) : g;
    if (st.sky && !air && !house) { st.hy = Math.max(0, st.y - g); st.hv = 5; } // it pulls up, unfolds, and comes down after a second
    st.sky = air;
    st.y = st.y === null ? ty : house ? this.hover(e, st, g, ty, dt) : air ? st.y + (ty - st.y) * Math.min(1, dt * 3) : ty;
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
    // the swarm shares one clock: every head turns at the same moment
    const shop = e.kind === 'b' && isShop(e.def), still = e.kind === 'b' || !!house; // a house, wherever it is
    // machines in a workshop run down when there is nothing to do; what lives only gets calmer
    st.t = e.def.f === 'r' && e.kind === 'u' && V > .7
      ? T
      : (st.t || st.seed * 20) + dt * V * (shop ? (e.def.f === 'm' ? .55 : .16) + st.wk * (e.def.f === 'm' ? .75 : 1.04) : 1);
    const since = (s.tick + alpha - e.shotAt) * DT,
      busy = e.kind === 'b' ? (s.tick + e.id) % 5 ? st.bz || 0 : (st.bz = this.atWork(e, st)) : s.tick - (e.work || -99) < 4 ? 1 : 0;
    st.wk += (busy - st.wk) * Math.min(1, dt * (e.kind === 'b' ? 2.2 : 6));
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
      t: st.t, wind: T + st.seed * 9, w: st.w, mv: st.mv, a: since, wk: st.wk, sg: st.sg, tw: st.tw, sway: st.sw, pitch: st.pi,
      jolt: (st.jo || 0) * (st.seed > .5 ? 1 : -1), aim: e.aim || 0, shots: e.shots || 0, fire: st.fire || 0, brace: e.brace > s.tick,
      hot: e.hot || 0, eat: s.tick - (e.ate ?? -99) < 14 ? 1 : 0,
      belt: (st.belt = (st.belt || 0) + dt * V * .22 * st.wk * (1 + (e.run?.n || 0) * .15)), dash: e.dash > s.tick, hp: e.hp / e.hpMax,
      open: e.open > s.tick, cg: e.mark?.to && !e.mark.crew ? this.gather(e, st) : e.charge ? Math.min(1, e.charge / e.def.w[0].charge) : 0,
      load: e.arm === undefined || e.arm === null
        ? 0
        : Math.max(0, Math.min(1, (s.tick - e.arm) / Math.max(1, (e.ab.sunfall || 0) - e.arm))),
      G: e.guns ? e.def.guns.map((w, i) => Math.max(0, w.cd - e.guns[i])) : null,
      tier: base.hq ? (e.tier || 1) + (e.q[0]?.tier ? Math.min(.99, e.q[0].t / e.q[0].T) : 0) : 1,
      out: house && base.hq ? 1 - (st.up || 0) : 1, fly: house ? st.up || 0 : 0, made: e.def.cradle && e.q[0] ? Math.min(1, e.q[0].t / e.q[0].T) : 0,
      saw: Math.max(0, Math.min(1, (1 - (T - (st.sawn ?? -9))) * 2.5)),
      kit: e.kit > s.tick ? Math.min(1, (e.kit - s.tick - alpha) / (e.def.kit * 20)) : 0,
    });
    // a beam that wanders: the emitter follows it
    if (e.def.w?.[0].sweep) {
      const on = st.rayX !== undefined && e.rayAt > s.tick - 3;
      st.bm = Math.max(0, Math.min(1, (st.bm || 0) + (on ? 6 : -2.5) * dt));
      if (on) {
        const c = Math.cos(st.yaw), n = Math.sin(st.yaw), px = x + c * .24, pz = z + n * .24, DX = st.rayX - px, DZ = st.rayZ - pz, a = Math.atan2(DZ, DX) - st.yaw;
        st.by = Math.atan2(Math.sin(a), Math.cos(a));
        st.bz = Math.atan2(this.groundY(st.rayX, st.rayZ) - st.y - 1.5, Math.hypot(DX, DZ));
      }
    }
    Object.assign(u, { beam: st.bm || 0, beamY: st.by || 0, beamZ: st.bz || 0, carry: (st.ld = Math.max(0, Math.min(1, (st.ld || 0) + (e.load ? 5 : -5) * dt))) });
    const b = this.model(e.def.id), age = T - st.born, C = FXCOL[e.def.f], org = e.def.f === 'm';
    let sc = e.scale;
    const flash = Math.max(st.fl, Math.max(0, 1 - (s.tick + alpha - e.hurtAt) * .16) * .16);
    if (e.kind === 'b' && e.prog < 1) {
      if (this.construct(e, b, st, x, g, z, u, dt, ring, flash)) this.ambience(e, st, b, b.mats, x, g, z, sc, dt, { jet, busy, V });
      return;
    }
    // a main building that is being raised: what is new is drawn on its own
    const next = e.kind === 'b' && e.q[0]?.tier;
    if (next && !org) u.tier = e.tier;
    if (e.kind === 'u' && org && age < .4 && e.born > s.tick - 40) sc *= .3 + .7 * age / .4;
    const bk = still ? 0 : 1, jx = st.jx || 0, jz = st.jz || 0, ln = bk ? 1.15 : .22;
    // mind: a thought runs out from the core through all bodies
    const [tx, tz] = bk && !air ? this.tilt(e, st, b.M, x, z, dt) : [0, 0];
    const mats = this.solve(
        b, x + jx * bk, st.y + (st.hy || 0) + (e.leap ? Math.sin(Math.min(1, e.leap.t) * Math.PI) * 1.5 : 0), z + jz * bk, st.yaw,
        still ? sc : sc * size(b.M), u, still ? 0 : st.bank, jx * ln + tx, jz * ln + tz
      ),
      mind = e.def.f === 'r' && e.kind === 'u' && V > .7 && core.length
        ? core.reduce((m, c) => Math.max(
          m, c.pl === e.pl ? 1 - Math.abs(((T * 13 - Math.hypot(c.x - x, c.y - z)) % 70 + 70) % 70 - 3) / 3 : 0
        ), 0)
        : 0,
      hurt = Math.max(flash, Math.max(0, mind) * .1);
    this.put(
      b, mats, this.teamCol(e.pl), 999, hurt + (e.stim > s.tick ? .12 : 0) + (e.lift ? .5 * Math.max(0, 1 - (e.lift - s.tick) / 44) : 0),
      e.veil > s.tick && s.hidden(e) ? 4 : shop && e.prog >= 1 ? .45 * (1 - st.wk) : 0,
      (e.def.f === 'r' ? 0 : st.seed) + (b.bones || still ? 0 : st.w * e.scale / (sc * size(b.M)))
    );
    if (e.def.cradle && e.prog >= 1 && e.q[0]) this.assemble(e, x, g, z, dt);
    if (e.mark?.crew) this.converge(e, x, z);
    else if (e.mark?.to) this.daybreak(e, st, x, z, dt, ring);
    else if (e.mark) {
      const m = e.mark, G = this.groundY(m.x, m.y), k = Math.max(0, (m.at - s.tick - alpha) / 60),
        X = m.x + Math.sin(T * 23) * .06, Z = m.y + Math.cos(T * 19) * .06;
      this.beam(x + Math.cos(e.aim) * 1.2, st.y + 1, z + Math.sin(e.aim) * 1.2, X, G + .05, Z, .025, [1, .06, .05], .04, 1.6, RAY);
      this.pAdd.add(X, G + .08, Z, 0, 0, 0, .06, .55, .4, 1, .1, .08, 1, 0, 0, STAR);
      ring(m.x, G, m.y, ABILITIES.strike.r * (.25 + .75 * k), 0xff3020);
      ring(m.x, G, m.y, ABILITIES.strike.r, 0x701510);
    }
    this.ambience(e, st, b, mats, x, g, z, sc, dt, { jet, busy, V });
    if (next) this.raising(e, b, x, g, z, u, dt);
  },
  // A house of the Elites on its engines: how high it is, and what the four jets do to the ground
  hover(e, st, g, top, dt) {
    const T = this.sim.tick + this.alpha, o = e.q[0], up = Math.min(1, Math.max(0, 1 - (e.busy - T) / (ALOFT.up * 20))),
      down = o?.t === 'land' && o.at ? Math.min(1, Math.max(0, 1 - (o.at - T) / (ALOFT.down * 20))) : 0,
      s = k => k * k * (3 - 2 * k), k = s(up) * (1 - s(down)), y = g + (top - g) * k + Math.sin(this.time * 1.7 + st.seed * 9) * .07 * k;
    st.up = k;
    if (!this.lit(st.x, st.z) || !dt) return y;
    this.jets(st.x, y - .3, st.z, g, DEF[e.def.house].size, e.busy > T || down > 0 ? 1 : .5, dt, 1 - Math.min(1, (y - g) / 2.4));
    return y;
  },
  // The great gun of the flagship: how much light it has gathered, and what that looks like
  gather(e) { return Math.max(0, Math.min(1, 1 - (e.mark.at - this.sim.tick - this.alpha) / (ABILITIES.dawn.t * 20))); },
  // Lancers join their beams: the light of the others runs together at the one that fires
  converge(e, x, z) {
    const y = (this.st.get(e.id)?.y ?? 0) + 1.05, at = (q, f = 1.5) => [q.x + Math.cos(q.aim ?? q.ang) * f, q.y + Math.sin(q.aim ?? q.ang) * f], [X, Z] = at(e), m = e.mark;
    for (const id of m.crew) {
      const q = this.sim.byId.get(id);
      if (q?.lend?.to === e.id) this.beam(q.x, this.groundY(q.x, q.y) + 1.05, q.y, X, y, Z, .05, [.25, .62, 1], .04, 1.8, RAY);
    }
    this.pAdd.add(X, y, Z, 0, 0, 0, .07, 1 + m.crew.length * .2, .9, .3, .65, 1, .9, 0, 0, STAR);
    this.beam(X, y, Z, m.x, this.groundY(m.x, m.y) + .6, m.y, .02, [.2, .6, 1], .04, .8, RAY);
  },
  daybreak(e, st, x, z, dt, ring) {
    const k = this.gather(e), c = Math.cos(st.yaw), n = Math.sin(st.yaw), X = x + c * 4.08 * e.scale, Z = z + n * 4.08 * e.scale, Y = st.y + 1.24 * e.scale,
      m = e.mark, t = this.st.get(m.to), g = this.groundY(m.x, m.y), T = this.time;
    if (m.end) { // it burns
      const Q = (t?.y ?? g) + .6, w = 1 + Math.sin(T * 41) * .12;
      this.beam(X, Y, Z, m.x, Q, m.y, .42 * w, [.45, .75, 1], .04, 3, RAY);
      this.beam(X, Y, Z, m.x, Q, m.y, .95 * w, [.12, .42, 1], .04, 1, RAY);
      this.glow(m.x, m.y, 7, [.2, .5, 1], .7, .08, 2);
      if (R() < dt * 30) this.spark(m.x, Q, m.y, 5, [.6, .85, 1], 7, .12);
      if (R() < dt * 9 && !m.air) this.burnt(m.x, m.y, 1.6);
      return;
    }
    // light runs together between the prongs
    for (let i = R() < (dt * (40 + 90 * k)) % 1 ? 1 : 0, l = Math.floor(dt * (40 + 90 * k)) + i; l > 0; l--) {
      const a = R() * 6.28, b = R() * 3.14, r = 1.1 + R() * 1.6, dx = Math.cos(a) * Math.sin(b), dy = Math.cos(b), dz = Math.sin(a) * Math.sin(b), v = r / .42;
      this.pAdd.add(X + dx * r, Y + dy * r, Z + dz * r, -dx * v, -dy * v, -dz * v, .4, .12, .05, .35, .7, 1, 1, 0, 0, STREAK);
    }
    this.pAdd.add(X, Y, Z, 0, 0, 0, .07, .8 + k * 2.6, .6 + k * 2, .2, .55, 1, .5 + .5 * k, 0, 0, STAR);
    if (R() < dt * 14 * k) this.crackle(X, Y, Z, .5 + k * .7, 2, [.3, .65, 1], .16);
    this.glow(X, Z, 3 + k * 5, [.2, .5, 1], .3 + k * .5, .08, 2);
    // everybody can see who it is meant for
    this.beam(X, Y, Z, m.x, (t?.y ?? g) + .6, m.y, .02 + k * .02, [.2, .6, 1], .04, .5 + k, RAY);
    ring(m.x, g, m.y, ABILITIES.dawn.r * (2.6 - 1.6 * k + Math.sin(T * 20) * .04 * k), 0x58b0ff);
    ring(m.x, g, m.y, ABILITIES.dawn.r, 0x1f4f80);
  },
  // Whoever stands on a slope is tilted by it: machines and beasts fully, people keep upright. Vehicles also nod when they start or brake
  // and lean out of a curve, only what hovers leans into it
  tilt(e, st, M, x, z, dt) {
    const d = Math.max(.35, e.r * .8), k = M.P.legL ? .15 : 1, m = M.P.legL || M.org ? 0 : 1,
      h = e.def.id === 'e_tank' ? -2 : 1,
      gx = (this.groundY(x - d, z) - this.groundY(x + d, z)) / (2 * d) * k,
      gz = (this.groundY(x, z - d) - this.groundY(x, z + d)) / (2 * d) * k, q = Math.min(1, dt * 7),
      c = Math.cos(st.yaw), n = Math.sin(st.yaw), pi = (st.pi || 0) * .06 * m,
      sw = (st.sw || 0) * .05 * m * h;
    st.gx = (st.gx ?? gx) + (gx - (st.gx ?? gx)) * q;
    st.gz = (st.gz ?? gz) + (gz - (st.gz ?? gz)) * q;
    return [Math.max(-.6, Math.min(.6, st.gx)) - c * pi + n * sw, Math.max(-.6, Math.min(.6, st.gz)) - n * pi - c * sw];
  },
  // Weight: the body lags behind turns and starts, and swings back when it was struck
  sway(e, st, d, air, dt) {
    if (e.kind === 'u') {
      st.w += d / Math.max(.6, e.scale);
      st.mv += ((e.move && d > .002 ? 1 : 0) - st.mv) * Math.min(1, dt * 9);
      let da = (e.def.house ? 0 : e.ang) - st.yaw;
      while (da > Math.PI) da -= 6.2832;
      while (da < -Math.PI) da += 6.2832;
      st.yaw += da * Math.min(1, dt * 12);
      const pull = Math.max(-1.2, Math.min(1.2, da * 1.6)), kd = Math.min(.05, dt);
      st.sv = (st.sv || 0) + ((pull - (st.sw || 0)) * 70 - (st.sv || 0) * 7) * kd;
      st.sw = (st.sw || 0) + st.sv * kd;
      // heavy ones press into their suspension for as long as they gather speed or brake
      const W = e.def.mass, v = W ? e.v / e.def.sp : 0;
      st.vs = (st.vs || 0) + (v - (st.vs || 0)) * Math.min(1, dt * 3);
      const go = W ? (v - st.vs) * 1.5 : (e.move ? 1 : 0) - st.mv;
      st.pv = (st.pv || 0) + ((go - (st.pi || 0)) * 60 - (st.pv || 0) * 6) * kd;
      st.pi = (st.pi || 0) + st.pv * kd;
      st.bank = (st.bank || 0) + ((air ? -da * .8 : 0) - (st.bank || 0)) * Math.min(1, dt * 5);
      st.sg = Math.max(0, Math.min(1, st.sg + (e.sieged || e.def.base ? dt : -dt) / (e.def.base || e.def.jet ? 1.6 : 1.4)));
      if (W?.turret) {
        const ta = (e.yaw ?? e.ang) - st.yaw - (st.tw || 0);
        st.tw = (st.tw || 0) + Math.atan2(Math.sin(ta), Math.cos(ta)) * Math.min(1, dt * 14);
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
  // A welding spot: a blue-white point that throws sparks
  weld(x, y, z, c = [.7, .85, 1]) {
    this.pAdd.add(x, y, z, 0, 0, 0, .06, .35 + R() * .3, .3, ...c, 1, 0, 0, STAR);
    this.spark(x, y, z, 2, [1, .75, .4], 2, .07);
    if (R() < .4) this.glow(x, z, 1.6, c, .4, .06);
  },
  // Fires, sparks, steam and light that belong to a building: [kind, part, x, y, z, ...]
  signs(M, mats, st, dt, on = 1) { // on: how awake the building is
    const at = (part, x, y, z, v = tv) => v.set(x, y, z).applyMatrix4(mats[(M.at ||= {})[part] ??= M.parts.findIndex(p => p.n === part)]),
      wk = st.wk, T = this.time,
      now = n => R() < dt * n,
      A = this.pAdd, S = this.pSmoke;
    for (const [kind, part, X, Y, Z, a, b, c, ...more] of M.signs) {
      const { x, y, z } = at(part, X, Y, Z);
      if (kind === 'pool') this.glow(x, z, a, b, c * on * (.88 + .12 * Math.sin(T * 7 + st.seed * 9) * Math.sin(T * 3.1)), .001);
      else if (kind === 'fire' || kind === 'forge') {
        if (kind === 'fire' || wk > .3 ? now(17) : now(1)) this.lick(x + (R() - .5) * a * .3, y - .1, z + (R() - .5) * a * .3, a);
      } else if (kind === 'weld') {
        if (wk > .5 && Math.sin(T * 2.3 + X * 9 + Z * 5) > -.2 && now(22)) this.weld(x, y, z);
      } else if (kind === 'arc') {
        if (!now(more[2] * (on > .99 ? 1 : on * 1.3 - .2))) continue;
        const q = at(a, b, c, more[0], tw);
        this.bolt(x, y, z, q.x, q.y, q.z, more[1], .16, 1.5, .1);
        this.flash(q.x, q.y, q.z, .3, more[1], .05);
      } else if (kind === 'steam') { // in puffs, like something that breathes out
        if (Math.sin(T * 1.1 + X * 7 + st.seed * 20) > 1.02 - wk * .7 && now(12)) S.add(
          x, y, z, (R() - .5) * .5, 1.2, (R() - .5) * .5, 1.2 + R() * .6, a * .6, a * 4, .5, .48, .46, .32
        );
      } else if (kind === 'mist') {
        if (now(2.2 + wk * 2)) S.add(x + (R() - .5) * a, y, z + (R() - .5) * a, .15, .55, 0, 2.4, a * .7, a * 2.4, ...b, .26);
      } else if (kind === 'spores') {
        if (now(5)) A.add(
          x + (R() - .5) * a, y, z + (R() - .5) * a, (R() - .5) * .7, .5 + R() * .4, (R() - .5) * .7, 2.2, .1, .05, .6, 1, .25, .9
        );
      } else if (kind === 'motes') {
        if (now(19 * on)) A.add(x + (R() - .5) * a * 2, y, z + (R() - .5) * a * 2, 0, 1 + R(), 0, 1.3, .05, .02, ...b, .9, 0, .8, STREAK);
      } else if (kind === 'embers') {
        if (now(20 * on)) A.add(
          x + (R() - .5) * a * 2, y, z + (R() - .5) * a * 2, (R() - .5) * .8, 1.4 + R(), (R() - .5) * .8, 1.2, .05, .02, 1, .5, .15, 1, 0,
          .8, STREAK
        );
      } else if (kind === 'drip') {
        if (now(1.6 + wk * 2)) S.add(x, y, z, 0, -.2, 0, .7, .1, .07, .45, .9, .1, 1, 7, .4, GOO);
      } else if (kind === 'bubble') {
        if (now(3)) S.add(
          x + (R() - .5) * a * 1.4, y, z + (R() - .5) * a * 1.4, 0, .15, 0, .6, .03, .1 + R() * .1, .5, .95, .12, 1, 0, 0, GOO
        );
      } else if (kind === 'jet') {
        const k = b ? wk * (mats[M.at[part]].getMaxScaleOnAxis() > .3) : .3 + .2 * Math.sin(T * 2);
        if (k > .1) A.add(x, y, z, 0, 0, 0, .05, a * (2 + R()) * (.6 + k), a, .35, .7, 1, k);
      } else if (kind === 'cone') { // a searchlight: where it points is where it shines
        const q = at(part, X + 1, Y, Z, tw).sub(tv).normalize(), l = Math.min(a, (y - this.groundY(x, z)) / Math.max(.2, -q.y)), ex = x + q.x * l, ez = z + q.z * l, ey = this.groundY(ex, ez);
        this.beam(x, y, z, ex, ey + .05, ez, .5 + l * .17, b, .02, .75, CONE);
        A.add(x, y, z, 0, 0, 0, .03, .9, .9, ...b, .8, 0, 0, STAR, 0, 0);
        this.glow(ex, ez, .9 + l * .2, b, .75, .001);
        this.glow(ex, ez, 1.7 + l * .34, b, .35, .03, 1.2);
      }
    }
  },
  // A building that has taken damage: first smoke, then fire, or whatever its makers bleed
  wounds(e, st, b, x, g, z, dt) {
    const k = 1 - e.hp / e.hpMax, f = e.def.f, n = 1 + Math.floor(k * 3.6), H = b.M.h;
    for (let i = 0; i < n; i++) {
      const a = st.seed * 40 + i * 2.4, r = e.r * (.3 + (i * .37 % .5)), X = x + Math.cos(a) * r,
        Z = z + Math.sin(a) * r, Y = g + H * (.25 + (i * .29 % .4));
      if (f === 'm') {
        if (R() < dt * 5) this.pSmoke.add(
          X, Y, Z, (R() - .5) * 1.4, .6, (R() - .5) * 1.4, .7, .13, .07, .45, .75, .12, 1, 9, .4, GOO
        );
        if (R() < dt * 4) this.petals(X, Y, Z, 1, 1.4, .3);
        if (R() < dt * 1.5) this.pSmoke.add(X, Y, Z, .2, .8, 0, 1.6, .3, 1.2, .16, .2, .07, .35);
        continue;
      }
      if (R() < dt * 5) this.pSmoke.add(X, Y + .4, Z, .3, 1.5, 0, 2.2, .35, 1.7, .07, .063, .06, .55);
      if (k > .5 && R() < dt * 14) this.lick(
        X + (R() - .5) * .3, Y, Z + (R() - .5) * .3, .45 + k * .4, f === 'e' ? [.3, .6, 1] : undefined
      );
      if (f !== 's' && R() < dt * 1.2) this.crackle(X, Y, Z, .45, 1, f === 'e' ? [.5, .8, 1] : [1, .3, .15], .16);
    }
    if (k > .5) this.glow(
      x, z, e.r * 2.2, f === 'm' ? [.4, .8, .12] : f === 'e' ? [.35, .65, 1] : [1, .4, .1],
      .3 + .12 * Math.sin(this.time * 11 + st.seed * 9), .001
    );
  },
  // Smoke, damage, and the signs of everything that acts on a unit
  ambience(e, st, b, mats, x, g, z, sc, dt, { jet, busy, V }) {
    const s = this.sim, T = this.time, C = FXCOL[e.def.f];
    if (!this.lit(x, z)) { st.jet = null; return; }
    if (jet) this.flamer(b, mats, st, dt);
    // mutants leave something behind wherever they go
    if (e.def.f === 'm' && e.kind === 'u' && !e.def.worker && R() < dt * (.5 + st.mv * 1.6 + 2.2 * (1 - e.hp / e.hpMax))) this.pSmoke.add(
      x + (R() - .5) * e.r, st.y + b.M.h * (.3 + R() * .3), z + (R() - .5) * e.r, 0, -.3, 0, .55, .05 + e.r * .03, .03,
      .3, .02, .03, .95, 9, .2, GOO
    );
    // on its own lawn it gets well again: light rises out of the grass into the wounds
    if (e.def.f === 'm' && e.kind === 'u' && e.hp < e.hpMax && !e.def.air && s.creep[s.ci(e.x, e.y)] && R() < dt * (4 + e.r * 7)) {
      const a = R() * 6.28, r = e.r * (.5 + R() * .7);
      this.pAdd.add(x + Math.cos(a) * r, g + .05, z + Math.sin(a) * r, -Math.cos(a) * .3, 1 + R() * .6, -Math.sin(a) * .3, 1, .13, .04, .5, 1, .3, 1);
    }
    this.suffer(e, st, x, z, b.M.h * e.scale, dt);
    if (e.rayAt > s.tick - 3 && b.M.lens) { // out of the lens of the posed model
      const [part, lx, ly, lz] = b.M.lens, { x: X, y: Y, z: Z } = tv.set(lx, ly, lz).applyMatrix4(mats[b.eye ??= b.M.parts.findIndex(p => p.n === part)]);
      this.torch(st, X, Y, Z, e.rx, e.ry, dt);
    } else st.rayX = undefined;
    if (st.burn > T && R() < dt * 26) {
      const a = R() * 6.28, r = R() * e.r * .8;
      this.lick(x + Math.cos(a) * r, st.y + R() * b.M.h * .7, z + Math.sin(a) * r, .7);
    }
    const M = b.M;
    if (M.smoke?.length && e.prog !== 0 && !(e.prog < 1)
        && (st.smoke += dt
          * (e.kind === 'b'
            ? isShop(e.def) ? .25 + st.wk * 11 : 1.8
            : 3 + st.mv * 6 + Math.max(0, st.pi || 0) * 30 + (e.stim > s.tick ? 14 : 0))) > 1) {
      st.smoke = 0;
      const q = M.smoke[Math.floor(R() * M.smoke.length)], c = Math.cos(st.yaw), n = Math.sin(st.yaw),
        X = q[0] * sc, Z = q[2] * sc, k = e.kind === 'b' ? .15 + st.wk * .03 : .18, hb = e.kind === 'b';
      this.pSmoke.add(
        x + X * c - Z * n, st.y + q[1] * sc, z + X * n + Z * c, .35, hb ? 1.3 : 1.1, .1, hb ? 3.2 : 1.1, q[3] * 1.3, q[3] * (hb ? 6.5 : 4),
        k, k * .9,
        k * .85, hb ? .4 : .5
      );
    }
    if (e.kind === 'b' && e.prog >= 1) {
      if (M.signs && V > .5) this.signs(M, mats, st, dt, isShop(e.def) ? .22 + .78 * st.wk : 1);
      if (e.hp < e.hpMax * .66) this.wounds(e, st, b, x, g, z, dt);
    }
    if (e.rot > s.tick - 12 && R() < dt * 9) {
      const a = R() * 6.28, r = e.r * 1.05;
      this.pAdd.add(x + Math.cos(a) * r, g + .2, z + Math.sin(a) * r, -Math.cos(a) * .4, .9, -Math.sin(a) * .4, 1, .2, .05, .5, 1, .2, .9);
    }
    if (V < .9 && e.def.f === 'r' && R() < dt * 1.6) this.crackle(x, st.y + b.M.h * .5, z, .2 + e.r * .6, 1, [1, .3, .15], .14);
    if (e.def.eat && e.ate > s.tick - 12 && R() < dt * 30) {
      const a = st.yaw + (R() - .5), r = e.r * .9;
      this.pSmoke.add(
        x + Math.cos(a) * r, g + .3, z + Math.sin(a) * r, (R() - .5) * 2 - Math.cos(a), 2 + R() * 2,
        (R() - .5) * 2 - Math.sin(a), .6, .14, .1, .2, .24, .09, 1, 8, .3
      );
    }
    if (e.blind > s.tick && R() < dt * 9) this.pSmoke.add(
      x + (R() - .5) * e.r, st.y + b.M.h * .75, z + (R() - .5) * e.r, 0, .15, 0, .9, .35, .8, .42, .4, .26, .5
    );
    if (e.brace > s.tick) this.putDome(
      x, st.y - .1, z, e.r * 1.5, Math.max(b.M.h * 1.05, e.r * 1.3), C, .55 + .15 * Math.sin(T * 9 + st.seed * 9) + st.fl * 2
    );
    // the links of the swarm
    if (e.def.f === 'r' && e.kind === 'u' && V > .7 && e.id % 4 === (s.tick >> 3) % 4 && R() < dt * 9) {
      const o = s.near(e.x, e.y, 3.4, o => o.kind === 'u' && o.def.f === 'r' && o.pl === e.pl && o !== e)[0];
      if (o) {
        const q = this.posOf(o);
        this.beam(x, st.y + b.M.h * .7, z, q[0], q[1] + (MODELS[o.def.id]?.h || 1) * .7, q[2], .03, [1, .05, .02], .3, .5, FLOW);
      }
    }
    if (e.def.aura) {
      const r = e.def.aura * (1 + Math.sin(T * 2 + st.seed * 6) * .012);
      this.putDome(x, g, z, r, r * .72, [.2, .55, 1], .6 + st.fl * 2);
    }
    if (e.lift) {
      this.beam(x, g, z, x, g + 12, z, .3 + e.r * .6, [.3, .62, 1], .05, .9, FLOW);
      if (R() < dt * 50) {
        const a = R() * 6.28;
        this.pAdd.add(x + Math.cos(a) * e.r, g + .1, z + Math.sin(a) * e.r, 0, 6, 0, .8, .06, .03, .5, .8, 1, 1, 0, .8, STREAK);
      }
    }
    if (e.stun > s.tick) {
      if (R() < dt * 12) this.crackle(x, st.y + b.M.h * .5, z, .2 + e.r * .8, 1, [.45, .75, 1], .16);
      if (R() < dt * 8) this.spark(x + (R() - .5) * e.r, st.y + b.M.h * R(), z + (R() - .5) * e.r, 3, [.5, .8, 1], 1.6, .09);
    }
    if (e.dash > s.tick) this.pSmoke.add(x, g + .2, z, 0, .4, 0, .8, .8, 2, .3, .25, .2, .4);
    // heavy things raise dust behind them
    if (e.kind === 'u' && !e.def.air && e.r > .55 && st.mv > .5 && R() < dt * 7 * e.r * (1 + Math.abs(st.pi || 0) * 3)) {
      const c = Math.cos(st.yaw), n = Math.sin(st.yaw), w = (R() < .5 ? -1 : 1) * e.r * .6;
      this.pSmoke.add(
        x - c * e.r * .8 - n * w, g + .12, z - n * e.r * .8 + c * w, -c * .6 + (R() - .5) * .5, .35, -n * .6 + (R() - .5) * .5,
        1 + R() * .6, e.r * .25,
        e.r * (.9 + R() * .5), .27, .21, .165, .28
      );
    }
    if (e.snare > s.tick && R() < dt * 9) this.pAdd.add(x + (R() - .5), st.y + .2, z + (R() - .5), 0, .3, 0, .4, .22, .05, 1, .7, .3, 1);
    if (e.slow > s.tick && R() < dt * 5) this.pSmoke.add(x, st.y + .5, z, 0, .4, 0, .8, .3, .7, .3, .6, .1, .4);
    if (e.kind === 'u' && e.def.id === 's_worker' && busy && R() < dt * 14 && (e.q[0]?.t === 'repair' || e.q[0]?.t === 'salvage')) {
      const f = e.r + .5;
      this.weld(x + Math.cos(st.yaw) * f, st.y + .5, z + Math.sin(st.yaw) * f, [1, .75, .4]);
    }
    if (e.kind === 'u' && (e.load || st.ld > 0)) this.freight(e, st, b, mats, dt);
  },
  // What a worker carries: in both arms, or on its back
  freight(e, st, b, mats, dt) {
    const [part, x, y, z, k] = CARRY[e.def.id] || CARRY.s_worker, M = mats[b.back ??= b.M.parts.findIndex(p => p.n === part)], L = this.model('load_ore'), q = k * st.ld * (e.load ? 1 + .25 * Math.max(0, Math.sin(st.ld * 3.14)) : 1);
    if (!L.mats[0] || q < .02) return;
    this.put(L, [tm.copy(M).multiply(tm2.makeTranslation(x, y, z)).multiply(tm3.makeScale(q, q, q))], this.teamCol(e.pl), 999, .05);
    const o = [.4, .85, 1];
    if (R() < dt * 7) { tv.set(x, y, z).applyMatrix4(M); this.pAdd.add(tv.x, tv.y + .1, tv.z, (R() - .5) * .3, .4, (R() - .5) * .3, .5, .09, .03, ...o, 1, 0, 0, STAR); }
  },
};
