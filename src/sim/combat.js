// Sim, part: targets, shots and damage
import { GROWTH, MIND, DT, TICK, ORBIT, SPREAD, HIGH, BUNKER } from '../data.js';
import { has, hyp, fuel } from './shared.js';

const SLIT = [1.45, .8, 0]; // where the shots leave a bunker, seen in the direction of the target

export const combat = {
  weapon(u, e) {
    if (u.kind === 'b' && u.prog < 1) return null;
    const w = u.sieged ? u.def.siege : u.def.w?.[0];
    if (!w) return null;
    return w.vs.includes(e.def?.air ? 'a' : 'g') ? w : null;
  },
  // How far it can shoot at e: less with spores in the eyes, more from above
  reach(u, w, e) {
    const rg = e && w.rg > 2 && this.above(u, e) ? w.rg + HIGH.rg : w.rg;
    return u.blind > this.tick ? Math.max(.5, rg * GROWTH.dim) : rg;
  },
  above(u, e) { return !u.def?.air && !e.def?.air && u.z - e.z > HIGH.step; },
  valid(u, e) {
    return e && !e.dead && e.kind !== 'n' && this.hostile(u.pl, e.pl) && !e.def.inert && this.sees(u.pl, e) && this.weapon(u, e);
  },
  acquire(u, extra = 0) {
    const w = u.sieged ? u.def.siege : u.def.w?.[0];
    if (!w) return null;
    const fixed = u.kind === 'b' || u.sieged, up = w.rg > 2 && !u.def.air ? HIGH.rg : 0,
      R = Math.max(this.reach(u, w) + up, fixed ? 0 : this.players[u.pl].wild ? 4 : 7) + extra + u.r;
    let best = null, bs = 1e9;
    for (const e of this.near(u.x, u.y, R, e => !e.def.trap && this.valid(u, e))) {
      let s = this.gap(u, e);
      if (w.min && s < w.min) continue;
      const rg = this.reach(u, w, e);
      if (s > rg) {
        if (fixed) continue;
        s += 4; // rather somebody it can hit from here than a walk to a better target
      }
      s += this.crowd(u, w, e);
      if (e.kind === 'b' && !e.def.w) s += e.uid ? 2 : w.suicide ? 3 : 14; else if (e.def.worker) s += 3;
      if (w.bonus) for (const t in w.bonus) if (has(e.def, t)) s -= 2;
      s += e.hp / 400;
      if (s < bs) { bs = s; best = e; }
    }
    if (best && best.id !== u.tgt) { // for those who choose right after this one
      best.claim += this.rate(u, w, best);
      const old = this.byId.get(u.tgt);
      if (old) old.claim = Math.max(0, old.claim - this.rate(u, w, old));
    }
    return best;
  },
  // Spread the fire: how unattractive e is because others already take care of it
  crowd(u, w, e) {
    const mine = e.id === u.tgt;
    const s = mine ? -(w.heat ? SPREAD.hot : SPREAD.keep) : 0;
    if (e.doom >= e.hp) return s + SPREAD.dead;
    const k = (e.doom + (e.claim - (mine ? this.rate(u, w, e) : 0)) * SPREAD.ahead) / e.hp;
    return s + Math.min(SPREAD.most, Math.max(0, k - SPREAD.free) * SPREAD.each);
  },
  // Damage per second against e
  rate(u, w, e) { return this.bite(w, 1, e) * (w.n || 1) / w.cd; },
  // Who is being shot at, and how hard
  claims() {
    for (const e of this.list) e.claim = 0;
    for (const u of this.list) if (u.kind !== 'n' && !u.dead) {
      const e = this.byId.get(u.q[0]?.t === 'attack' ? u.q[0].id : u.tgt), w = e && e.def && !e.dead && this.weapon(u, e);
      if (w && this.gap(u, e) < this.reach(u, w, e) + 2) e.claim += this.rate(u, w, e);
    }
  },
  // Attack e, walking closer if allowed. False when the target is gone.
  engage(u, e, chase = true) {
    const w = this.weapon(u, e);
    if (!w || !this.valid(u, e)) return false;
    const g = this.gap(u, e);
    const rg = this.reach(u, w, e);
    if (g > rg || (w.min && g < w.min)) {
      if (!chase || u.sieged || u.kind === 'b' || (w.min && g < w.min)) return false;
      this.go(u, e.x, e.y, .1);
      return true;
    }
    const a = Math.atan2(e.y - u.y, e.x - u.x);
    u.aim = a;
    if (w.rg > 2 && g < rg * (u.def.air ? .75 : .85)) u.post = this.tick; // close enough, see separate()
    const W = u.def.mass;
    let ok = u.kind === 'b' || u.sieged || this.face(u, a, W?.turn || 14); // a dug-in tank only turns its turret
    if (W?.turret) ok = this.swivel(u, a, u.sieged ? 9 : W.turret) || u.sieged;
    if (w.sweep && ok) this.sweep(u, e, w);
    if (u.cd <= 0 && ok && (!w.charge || this.charged(u, w))) this.fire(u, e, w);
    return true;
  },
  // The turret turns on its own, also while the hull still looks somewhere else
  swivel(u, a, rate) {
    const d = Math.atan2(Math.sin(a - (u.yaw ??= u.ang)), Math.cos(a - u.yaw)), m = rate * DT;
    u.yaw += Math.max(-m, Math.min(m, d));
    return Math.abs(d) < .25;
  },
  // Weapons that gather current first. They take it from the store of the whole side, and with little power it takes longer
  charged(u, w) {
    const p = this.players[u.pl];
    if (!u.charge) {
      if (p.res[fuel(p)] < w.en) return false;
      this.ev('charge', { id: u.id, x: u.x, y: u.y, t: w.charge });
    }
    u.charge += DT * p.en.volt;
    if (u.charge < w.charge) return false;
    u.charge = 0;
    p.res[fuel(p)] = Math.max(0, p.res[fuel(p)] - w.en);
    return true;
  },
  // A beam that never goes out: its spot wanders after the target and weaves across it, and where it has been the ground burns
  sweep(u, e, w) {
    const T = this.tick, a = Math.atan2(e.y - u.y, e.x - u.x);
    if (!(u.rayAt >= T - 2)) {
      u.rx = u.x + Math.cos(a) * (u.r + 1.2);
      u.ry = u.y + Math.sin(a) * (u.r + 1.2);
      u.lx = u.ly = -9;
      this.ev('ray', { id: u.id, x: u.x, y: u.y, first: 1 });
    } else if ((T + u.id) % 10 === 0) this.ev('ray', { id: u.id, x: u.x, y: u.y, first: 0 });
    u.rayAt = T;
    const q = Math.sin(T * .16 + u.id) * (e.r + .7), X = e.x - Math.sin(a) * q - u.rx, Y = e.y + Math.cos(a) * q - u.ry, L = hyp(X, Y),
      s = Math.min(L, w.sweep * DT);
    if (L > .001) { u.rx += X / L * s; u.ry += Y / L * s; }
    if (hyp(u.rx - u.lx, u.ry - u.ly) < .55) return;
    u.lx = u.rx;
    u.ly = u.ry;
    this.zones.push({ k: 'blaze', x: u.rx, y: u.ry, r: .7, end: T + w.trail * TICK, pl: u.pl, ground: 1, lit: w.fire });
    this.burn(u.rx, u.ry, .7, 20);
  },
  fire(u, e, w) {
    let k = (1 + .1 * this.players[u.pl].up.atk) * (u.might || 1), pace = u.stim > this.tick ? .66 : 1;
    const V = this.players[u.pl].en.volt;
    if (V < 1) pace /= V;
    if (this.players[u.pl].mode === 'burn') pace /= MIND.fire;
    // linked machines fire as one
    if (u.def.rank) {
      u.line = Math.min(MIND.link, this.near(u.x, u.y, 3, o => o.def.f === 'r' && o.pl === u.pl && o !== u && o.kind === 'u').length);
      pace /= 1 + MIND.pulse * u.line;
    }
    if (w.heat) {
      u.hot = u.hotId === e.id && this.tick - u.shotAt < 40 ? Math.min(7, u.hot + 1) : 0;
      u.hotId = e.id;
      k *= 1 + w.heat * u.hot;
    }
    if (w.spin) { // the barrels need a moment to get going
      u.spun = this.tick - u.shotAt < w.cd * TICK + 8 ? Math.min(1, (u.spun || 0) + .07) : 0;
      pace *= 1 - w.spin * u.spun;
    }
    u.cd = w.cd * pace * (.95 + this.rand() * .1);
    u.shotAt = this.tick;
    u.shots = (u.shots || 0) + 1;
    const n = w.join ? this.joined(u, e, w, k) : 0;
    if (n) k *= (1 + n) * (1 + w.join.gain * n);
    const C = w.combo && u.shots % w.combo.n === 0 ? w.combo : null;
    this.launch(u, e, w, C ? k * C.mul : k, u.pl, w.at, C ? 2 : n + 1);
    if (C && !e.dead) this.knock(e, u.x, u.y, C.push);
    if (w.suicide) this.kill(u, null);
  },
  // Towers of the same kind that stand close and are ready give their light to this shot, whatever they were aiming at: whoever is ready first
  // fires for all of them. Only as many as it takes to bring the target down. How many of them
  joined(u, e, w, k) {
    const p = this.players[u.pl], T = this.tick, J = w.join, l = this.near(u.x, u.y, J.link, q =>
      q !== u && q.kind === 'b' && q.def === u.def && q.pl === u.pl && q.prog >= 1 && !(q.stun > T) && q.cd <= 0);
    let n = 0;
    for (const q of l) {
      if (n >= J.crew || (w.en && p.res[fuel(p)] < w.en) || this.bite(w, k * (1 + n) * (1 + J.gain * n), e) >= e.hp) break;
      if (w.en) p.res[fuel(p)] -= w.en;
      q.cd = w.cd;
      q.charge = 0;
      q.shotAt = T;
      n++;
      this.ev('join', { id: q.id, to: u.id, x0: q.x, y0: q.y, x: u.x, y: u.y, fx: w.fx });
    }
    return n;
  },
  // Whoever sits in a bunker shoots out of it. The shots come from the house, so nobody can shoot back at the people
  garrison(b) {
    const T = this.tick, P = this.players[b.pl];
    for (const u of b.inside) {
      const w = u.def.w[0];
      if (u.cd > 0) u.cd -= DT;
      if (w.rg < 2 || u.cd > 0 || (T + u.id) % 5) continue;
      const rg = w.rg + BUNKER.rg;
      let best = null, bd = 1e9;
      for (const e of this.near(b.x, b.y, rg + HIGH.rg + b.r, e =>
          e.kind !== 'n' && !e.def.inert && !e.def.trap && this.hostile(b.pl, e.pl) && w.vs.includes(e.def.air ? 'a' : 'g') && this.sees(b.pl, e))) {
        const g = this.gap(b, e), s = g + (e.doom >= e.hp ? SPREAD.dead : 0) + (e.kind === 'b' && !e.def.w ? SPREAD.dead : 0);
        if (g <= rg + (this.above(b, e) ? HIGH.rg : 0) && s < bd) { bd = s; best = e; }
      }
      if (!best) continue;
      u.cd = w.cd * (u.stim > T ? .66 : 1) * (.95 + this.rand() * .1);
      b.shotAt = T;
      b.shots++;
      this.launch(b, best, w, (1 + .1 * P.up.atk) * (u.might || 1), b.pl, SLIT);
    }
  },
  board(b, u) {
    this.release(u);
    Object.assign(u, { q: [], dead: true, tgt: 0, wp: null, lit: null, x: b.x, y: b.y });
    this.byId.delete(u.id);
    b.inside.push(u);
    this.ev('enter', { id: u.id, to: b.id, x: b.x, y: b.y, pl: b.pl });
    this.count();
  },
  unload(bid) { return this.empty(this.get(bid)); },
  // Everybody out
  empty(b) {
    if (!b?.inside?.length) return false;
    const l = b.inside, far = b.dead ? .7 : b.def.size / 2 + .7;
    b.inside = [];
    l.forEach((u, i) => {
      const a = 1.2 + i / l.length * 6.283, [x, y] = this.freeSpot(b.x + Math.cos(a) * far, b.y + Math.sin(a) * far);
      Object.assign(u, { dead: false, x, y, px: x, py: y, gx: x, gy: y, ang: a, best: 0 });
      this.byId.set(u.id, u);
      if (!this.list.includes(u)) this.list.push(u);
      this.ev('exit', { id: u.id, to: b.id, x, y, pl: u.pl });
    });
    this.count();
    return true;
  },
  launch(u, e, w, k, pl = u.pl, mz = w.at, size = 1) {
    const low = !HIGH.lob.includes(w.fx) && this.above(e, u);
    if (low) k *= HIGH.up;
    if (u.kind === 'u' && w.rg > 2) u.slope = low ? -1 : this.above(u, e) ? 1 : 0;
    const hit = { w, src: u.id, pl, mul: k, x0: u.x, y0: u.y };
    if (w.sweep) { this.land(hit, null, u.rx, u.ry); return; }
    this.ev('shot', {
      hot: u.hot || 0, mz, size, id: u.id, to: e.id, fx: w.fx, x: u.x, y: u.y, tx: e.x, ty: e.y, air: !!u.def.air, tair: !!e.def.air,
      v: w.v || 0,
    });
    const cut = w.v ? this.bite(w, k, e) : 0;
    e.doom += cut * (w.n || 1);
    if (w.v) for (let i = 0, n = w.n || 1; i < n; i++) this.proj.push({
      ...hit, cut, id: this.nextId++, x: u.x, y: u.y, to: e.id, tx: e.x, ty: e.y, air: !!e.def.air, a0: !!u.def.air,
      big: u.r,
      wait: i * 3, side: i - (n - 1) / 2,
    });
    else if (w.cone) this.spray(u, e, hit);
    else {
      this.land(hit, e, e.x, e.y);
      // too fast to be seen, but it still tears up the ground
      if (w.fx === 'shell') this.ev('hit', { fx: w.fx, x: e.x, y: e.y, air: !!e.def.air, spl: w.spl });
    }
  },
  // Some guns cannot be pointed backwards. arc: how far to each side, in radians
  ahead(u, w, e) {
    if (!w.arc) return true;
    const a = Math.atan2(e.y - u.y, e.x - u.x) - u.ang;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < w.arc;
  },
  // The other guns of a super unit look for targets of their own
  battery(u) {
    const T = this.tick, G = u.def.guns, c = (u.guns ||= G.map((_, i) => i * .2)), P = this.players[u.pl];
    G.forEach((w, i) => {
      if (c[i] > 0) { c[i] -= DT * (u.rage > T ? 3 : 1) * P.en.volt; return; }
      if ((T + i * 2) % 5) return;
      const far = HIGH.rg + w.rg + u.r, within = e => this.gap(u, e) <= w.rg + (this.above(u, e) ? HIGH.rg : 0) && this.ahead(u, w, e);
      let L = this.near(u.x, u.y, far, e =>
        e.kind !== 'n' && !e.def.inert && !e.def.trap && this.hostile(u.pl, e.pl) && w.vs.includes(e.def.air ? 'a' : 'g')
          && this.sees(u.pl, e) && within(e) && !(e.kind === 'b' && !e.def.w && !e.uid));
      const fresh = L.filter(e => e.doom < e.hp);
      if (fresh.length) L = fresh;
      const E = L.length
        ? L
        : this.near(u.x, u.y, far, e =>
          e.kind === 'b' && !e.def.inert && !e.def.trap && this.hostile(u.pl, e.pl) && w.vs.includes('g') && this.sees(u.pl, e)
            && within(e));
      if (!E.length) return;
      const e = E[Math.floor(this.rand() * E.length)];
      c[i] = w.cd * (.9 + this.rand() * .2);
      if (w.rg > 5) u.salvo = T;
      this.launch(u, e, w, 1 + .1 * P.up.atk);
    });
  },
  land(p, e, x, y) {
    // where it struck
    const w = p.w;
    p.hx = x;
    p.hy = y;
    if (w.fx === 'flame') this.burn(x, y, .8, 25);
    if (w.fx === 'verdict') this.burn(x, y, 1, 20);
    if (w.pool && !p.air) this.zones.push({ k: 'pool', x, y, r: w.pool.r, end: this.tick + w.pool.t * TICK, dps: w.pool.dps, pl: p.pl, ground: 1, hot: w.fx === 'resin' });
    if (w.spl) for (const t of this.near(x, y, w.spl, t =>
        t.kind !== 'n' && this.hostile(p.pl, t.pl) && !!t.def.air === !!(e ? e.def.air : p.air))) {
      const d = Math.max(0, hyp(t.x - x, t.y - y) - t.r);
      this.hurt(t, p, t === e ? 1 : d < w.spl * .5 ? .75 : .45);
    }
    else if (e && !e.dead) this.hurt(e, p, 1);
    if (w.chain && e) this.arc(p, e);
    if (w.line && e) this.skewer(p, e);
  },
  // Pellets: everybody in a cone, and the farther away the fewer of them
  spray(u, e, p) {
    const w = p.w, a = Math.atan2(e.y - u.y, e.x - u.x);
    if (w.bloom) this.bloom(u, e.x, e.y, a, e.def.air, w);
    p.hx = e.x;
    p.hy = e.y;
    for (const t of this.near(u.x, u.y, this.reach(u, w, e) + u.r, t => t.kind !== 'n' && this.hostile(p.pl, t.pl) && !!t.def.air === !!e.def.air)) {
      const b = Math.atan2(t.y - u.y, t.x - u.x) - a, d = hyp(t.x - u.x, t.y - u.y);
      if (t !== e && Math.abs(Math.atan2(Math.sin(b), Math.cos(b))) > w.cone + t.r / Math.max(.5, d)) continue;
      this.hurt(t, p, 1.25 - .7 * Math.min(1, Math.max(0, this.gap(u, t)) / w.rg));
    }
  },
  // Lightning jumps on to whoever stands closest, and loses strength on the way
  arc(p, e) {
    const met = [e];
    let from = e, k = 1;
    for (let i = 0; i < p.w.chain; i++) {
      let best = null, bd = 9;
      for (const t of this.near(from.x, from.y, 2.8, t => t.kind !== 'n' && !t.def.inert && !t.def.trap && this.hostile(p.pl, t.pl) && !met.includes(t))) {
        const d = hyp(t.x - from.x, t.y - from.y);
        if (d < bd) { bd = d; best = t; }
      }
      if (!best) return;
      k *= .7;
      this.ev('arc', { id: from.id, to: best.id, x0: from.x, y0: from.y, x: best.x, y: best.y, fx: p.w.fx });
      met.push(best);
      from = best;
      this.hurt(best, p, k);
    }
  },
  // A slug that does not stop at the first one
  skewer(p, e) {
    const w = p.w, X = e.x - p.x0, Y = e.y - p.y0, L = hyp(X, Y) || 1, ux = X / L, uy = Y / L, far = w.rg * 1.2 + 1;
    for (const t of this.near(p.x0 + ux * far / 2, p.y0 + uy * far / 2, far / 2, t =>
        t !== e && t.kind !== 'n' && this.hostile(p.pl, t.pl) && !!t.def.air === !!e.def.air)) {
      const a = t.x - p.x0, b = t.y - p.y0, k = a * ux + b * uy;
      if (k > 0 && k < far && Math.abs(a * uy - b * ux) < t.r + .15) this.hurt(t, p, w.line);
    }
  },
  // A missile that opens over its target
  shed(p) {
    const b = p.w.bomb;
    for (let i = 0; i < b.n; i++) {
      const a = i / b.n * 6.283 + this.rand() * .9, r = .7 + this.rand() * .7;
      this.shards.push({
        w: b, src: p.src, pl: p.pl, mul: p.mul, cut: 0, id: this.nextId++, x: p.tx, y: p.ty, x0: p.tx, y0: p.ty, to: 0,
        tx: p.tx + Math.cos(a) * r, ty: p.ty + Math.sin(a) * r, air: false, a0: false, big: .3, wait: 0, side: 0,
      });
    }
  },
  // Sets somebody on fire. Flames do not add up, the hotter ones win
  ignite(e, f, pl) {
    if (e.def.inert) return;
    const T = this.tick, old = e.lit && e.lit.end > T ? e.lit : null;
    e.lit = { end: Math.max(old ? old.end : 0, T + f.t * TICK), dps: Math.max(old ? old.dps : 0, f.dps), pl };
  },
  smoulder(e) {
    if (e.lit.end <= this.tick) e.lit = null;
    else this.damage(e, e.lit.dps / 4 * (e.kind === 'b' ? .5 : 1), 0, e.lit.pl);
  },
  // What one hit of this weapon, k times as strong, does to e
  bite(w, k, e) {
    const P = this.players[e.pl];
    let d = w.dmg;
    if (w.bonus) for (const t in w.bonus) if (has(e.def, t)) d += w.bonus[t];
    const ar = Math.max(0, e.def.ar + P.up.arm - (e.rustEnd > this.tick ? e.rust : 0));
    return Math.max(1, d * k - (ar + (P.mode === 'endure' && e.kind === 'u' ? MIND.armour : 0)));
  },
  hurt(e, p, k) {
    if (e.dead || e.def.inert) return;
    const w = p.w, T = this.tick;
    let d = this.bite(w, p.mul * k, e), parry = false;
    if (e.def.block && !(e.stun > T)) { // the shield only covers the front
      const a = Math.atan2(p.y0 - e.y, p.x0 - e.x) - e.ang;
      parry = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.2;
      if (parry) d *= 1 - e.def.block;
    }
    this.ev('hurt', { id: e.id, by: p.src, x: p.hx, y: p.hy, d, fx: w.fx, parry });
    if (w.blind) e.blind = T + w.blind * TICK;
    if (w.fire) this.ignite(e, w.fire, p.pl);
    if (w.slow && e.kind === 'u' && !has(e.def, 'massive')) e.slow = Math.max(e.slow || 0, T + w.slow * TICK);
    if (w.rust) { // acid eats armour, up to three points of it
      e.rust = Math.min(3, (e.rustEnd > T ? e.rust : 0) + w.rust);
      e.rustEnd = T + 6 * TICK;
    }
    if (w.drink) {
      const u = this.byId.get(p.src);
      if (u) u.hp = Math.min(u.hpMax, u.hp + d * w.drink);
    }
    if (p.w.push) {
      const u = this.byId.get(p.src);
      if (u) this.knock(e, u.x, u.y, p.w.push * k);
    }
    this.damage(e, d, p.src, p.pl);
  },
  knock(e, x, y, d) { // thrown away from (x,y)
    if (e.kind !== 'u' || e.def.air || e.sieged || has(e.def, 'massive')) return;
    const a = Math.atan2(e.y - y, e.x - x), k = d * (has(e.def, 'armored') ? .5 : 1) / 5;
    e.fly = { x: Math.cos(a) * k, y: Math.sin(a) * k, n: 5 };
  },
  damage(e, d, src, pl) {
    d *= this.players[e.pl].dmgTaken;
    e.hurtAt = this.tick;
    e.hurtBy = src;
    if (e.brace > this.tick || e.whirl > this.tick) d *= .5;
    if (e.ward > this.tick) d *= ORBIT.ward;
    if (e.shield > this.tick) d *= .4;
    this.log?.(src, pl, d, e);
    e.hp -= d;
    if (e.hp > 0) return;
    if (this.players[e.pl].undying) e.hp = e.hpMax; else this.kill(e, pl);
  },
  kill(e, pl, quiet) {
    if (e.dead) return;
    e.dead = true;
    if (e.kind === 'u') this.release(e);
    if (e.mark) e.mark.z.end = 0;
    this.byId.delete(e.id);
    if (e.kind === 'b' && !e.uid && !e.def.trap) {
      this.stamp(e.x, e.y, e.def.size, 0);
      this.empty(e);
      for (const j of e.q) if (j.up || j.ab) this.players[e.pl].busy[j.up || j.ab] = false;
    }
    if (e.pl >= 0 && !quiet) {
      this.players[e.pl].stats.lost++;
      if (pl >= 0 && pl !== null) this.players[pl].stats.kills++;
    }
    if (e.def) this.ev('die', { id: e.id, def: e.def.id, x: e.x, y: e.y, ang: e.ang, pl: e.pl, scale: e.scale, quiet, by: pl });
    this.count();
    if (quiet) return;
    if (e.def.boom && e.prog !== 0 && !(e.prog < 1)) this.blast(e, pl);
    if (e.kind === 'u') this.fall(e);
  },
};
