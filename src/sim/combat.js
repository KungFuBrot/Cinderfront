// Sim, part: targets, shots and damage
import { GROWTH, MIND, DT, TICK, ORBIT, SPREAD, HIGH } from '../data.js';
import { has, hyp } from './shared.js';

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
      if (p.res[1] < w.en) return false;
      this.ev('charge', { id: u.id, x: u.x, y: u.y, t: w.charge });
    }
    u.charge += DT * p.en.volt;
    if (u.charge < w.charge) return false;
    u.charge = 0;
    p.res[1] = Math.max(0, p.res[1] - w.en);
    return true;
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
    u.cd = w.cd * pace * (.95 + this.rand() * .1);
    u.shotAt = this.tick;
    u.shots = (u.shots || 0) + 1;
    this.launch(u, e, w, k);
    if (w.suicide) this.kill(u, null);
  },
  launch(u, e, w, k, pl = u.pl) {
    const low = !HIGH.lob.includes(w.fx) && this.above(e, u);
    if (low) k *= HIGH.up;
    if (u.kind === 'u' && w.rg > 2) u.slope = low ? -1 : this.above(u, e) ? 1 : 0;
    this.ev('shot', {
      hot: u.hot || 0, mz: w.at, id: u.id, to: e.id, fx: w.fx, x: u.x, y: u.y, tx: e.x, ty: e.y, air: !!u.def.air, tair: !!e.def.air,
      v: w.v || 0,
    });
    const hit = { w, src: u.id, pl, mul: k }, cut = w.v ? this.bite(w, k, e) : 0;
    e.doom += cut * (w.n || 1);
    if (w.v) for (let i = 0, n = w.n || 1; i < n; i++) this.proj.push({
      ...hit, cut, id: this.nextId++, x: u.x, y: u.y, x0: u.x, y0: u.y, to: e.id, tx: e.x, ty: e.y, air: !!e.def.air, a0: !!u.def.air,
      big: u.r,
      wait: i * 3, side: i - (n - 1) / 2,
    });
    else this.land(hit, e, e.x, e.y);
  },
  // The other guns of a super unit look for targets of their own
  battery(u) {
    const T = this.tick, G = u.def.guns, c = (u.guns ||= G.map((_, i) => i * .2)), P = this.players[u.pl];
    G.forEach((w, i) => {
      if (c[i] > 0) { c[i] -= DT * (u.rage > T ? 3 : 1) * P.en.volt; return; }
      if ((T + i * 2) % 5) return;
      const far = HIGH.rg + w.rg + u.r, within = e => this.gap(u, e) <= w.rg + (this.above(u, e) ? HIGH.rg : 0);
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
    if (w.spl) for (const t of this.near(x, y, w.spl, t =>
        t.kind !== 'n' && this.hostile(p.pl, t.pl) && !!t.def.air === !!(e ? e.def.air : p.air))) {
      const d = Math.max(0, hyp(t.x - x, t.y - y) - t.r);
      this.hurt(t, p, t === e ? 1 : d < w.spl * .5 ? .75 : .45);
    }
    else if (e && !e.dead) this.hurt(e, p, 1);
  },
  // What one hit of this weapon, k times as strong, does to e
  bite(w, k, e) {
    const P = this.players[e.pl];
    let d = w.dmg;
    if (w.bonus) for (const t in w.bonus) if (has(e.def, t)) d += w.bonus[t];
    return Math.max(1, d * k - (e.def.ar + P.up.arm + (P.mode === 'endure' && e.kind === 'u' ? MIND.armour : 0)));
  },
  hurt(e, p, k) {
    if (e.dead || e.def.inert) return;
    const d = this.bite(p.w, p.mul * k, e);
    this.ev('hurt', { id: e.id, by: p.src, x: p.hx, y: p.hy, d, fx: p.w.fx });
    if (p.w.blind) e.blind = this.tick + p.w.blind * TICK;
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
    if (e.brace > this.tick) d *= .5;
    if (e.ward > this.tick) d *= ORBIT.ward;
    if (e.shield > this.tick) d *= .3;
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
      if (e.node) {
        const g = this.byId.get(e.node);
        if (g) { g.cover = 0; this.stamp(g.x, g.y, 3, g.id); }
      }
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
