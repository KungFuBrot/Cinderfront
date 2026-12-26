// Sim, part: what only one faction can do (biomass, energy, wrecks, landings, warheads)
import { WRECK, TICK, GROWTH, GRID, DEF, drivable, DT, UNITS, MIND, ORBIT, ABILITIES } from '../data.js';
import { has, hyp } from './shared.js';

export const factions = {
  // The fallen: flesh feeds Mutants and Threshers, machines become wrecks
  fall(e) {
    const d = e.def;
    if (d.life || d.house || d.w?.[0].suicide) return;
    const mech = has(d, 'mech'), use = this.players.some(p => !p.wild && (p.f === 'm' || p.f === (mech ? 's' : 'r')));
    if (!use) return;
    if (mech) { this.wreck(d, e.x, e.y, e.ang, this.tick + WRECK.last * TICK); return; }
    const v = Math.max(8, (d.cost[0] + d.cost[1]) / (d.pair || 1) * GROWTH.part), k = this.byId.get(e.hurtBy);
    if (k?.def.eat && this.gap(k, e) < 1.5) { this.energy(k, v * GRID.meat, e.x, e.y); return; }
    this.remains.push({ id: this.nextId++, x: e.x, y: e.y, v, max: v, end: this.tick + GROWTH.last * TICK, born: this.tick });
    if (this.remains.length > 140) this.remains.splice(this.remains.findIndex(r => r.end < Infinity), 1);
  },
  wreck(d, x, y, ang, end) {
    if (this.blocked(x, y)) [x, y] = this.freeSpot(x, y);
    if (this.map.reachable && !this.map.reachable[this.ci(x, y)]) return;
    const v = (d.cost[0] + d.cost[1]) * WRECK.strip;
    this.remains.push({ id: this.nextId++, x, y, v, max: v, end, born: this.tick, mech: 1, def: d.id, ang: ang || 0, fix: 0 });
  },
  // Survivors: a Scavenger takes a wreck apart, or gets it running again
  salvage(u, o, next) {
    const p = this.players[u.pl], T = this.tick,
      r = this.remains.find(r => r.id === o.id && r.v > .01),
      done = () => { next(); this.resume(u); };
    if (!r) {
      const n = o.how === 'strip'
        && this.remains.filter(r => r.mech && r.v > .01 && !r.fix && hyp(r.x - u.x, r.y - u.y) < 8).sort((a, b) =>
          hyp(a.x - u.x, a.y - u.y) - hyp(b.x - u.x, b.y - u.y))[0];
      if (n) o.id = n.id; else done();
      return;
    }
    const d = DEF[r.def];
    if (hyp(r.x - u.x, r.y - u.y) > d.r + u.r + .25) {
      if (this.go(u, r.x, r.y, .1) || this.jam(u, { x: r.x, y: r.y, size: 4 })) done();
      return;
    }
    this.face(u, Math.atan2(r.y - u.y, r.x - u.x));
    u.work = T;
    if (o.how === 'fix') {
      if (!drivable(d)) { o.how = 'strip'; return; }
      if (!r.fix) {
        if (p.sup + d.sup > p.cap) {
          this.err(u.pl, 'More supply needed for this machine');
          done();
          return;
        }
        if (!this.pay(u.pl, this.fixCost(d))) { done(); return; }
      }
      r.fix += DT / (d.t * .4);
      r.end = Math.max(r.end, T + 200);
      if (r.fix < 1) return;
      r.v = 0;
      const m = this.spawn(d.id, u.pl, r.x, r.y, { ang: r.ang });
      m.hp = m.hpMax * WRECK.hp;
      this.ev('fixed', { id: m.id, pl: u.pl, x: r.x, y: r.y, def: d.id });
      this.count();
      done();
    } else {
      const g = Math.min(r.v, 10 * DT);
      r.v -= g;
      p.res[0] += g;
      p.stats.fed += g;
    }
  },
  fixCost(d) { return d.cost.map(c => Math.ceil(c * WRECK.fix)); },
  tame(e, pl, force) {
    const p = this.players[pl];
    if (!force && p.sup + e.def.sup > p.cap) return this.err(pl, 'More supply needed to keep it');
    this.release(e);
    Object.assign(e, {
      pl, q: [], lift: 0, tgt: 0, guard: 0, gx: e.x, gy: e.y, wp: null, hurtAt: -999, hurtBy: 0, hp: Math.max(e.hp, e.hpMax * .5),
    });
    this.ev('tame', { id: e.id, pl, x: e.x, y: e.y });
    this.count();
    return true;
  },
  // Mutants: remains sink into the overgrowth as ore; elsewhere they heal whoever eats them, and make him grow
  digest() {
    const T = this.tick;
    for (const r of this.remains) {
      const own = this.creep[this.ci(r.x, r.y)];
      if (own && !r.fix) {
        const p = this.players[own - 1], v = Math.min(r.v, 2.5);
        r.v -= v;
        p.res[0] += v;
        p.stats.fed += v;
        r.sink = T;
      } else if (!r.mech) for (const u of this.near(r.x, r.y, 1.4, e =>
          e.kind === 'u' && e.def.f === 'm' && !e.def.air && !e.def.life && !e.def.worker
            && (e.hp < e.hpMax || (e.stage || 0) < GROWTH.stages) && T - e.hurtAt > 40 && T - e.shotAt > 40)) {
        const v = Math.min(r.v, 2);
        if (v <= 0) break;
        r.v -= v;
        this.ev('feed', { id: u.id, x: r.x, y: r.y });
        if (u.hp < u.hpMax) u.hp = Math.min(u.hpMax, u.hp + v * GROWTH.heal);
        else {
          u.fed = (u.fed || 0) + v;
          const d = u.def;
          if (u.fed >= (d.cost[0] + d.cost[1]) / (d.pair || 1) * GROWTH.meal) this.bulk(u);
        }
      }
    }
    this.remains = this.remains.filter(r => r.v > .01 && r.end > T);
  },
  bulk(u) {
    const G = GROWTH, h = u.hpMax * (G.hp - 1);
    u.fed = 0;
    u.stage = (u.stage || 0) + 1;
    u.scale *= G.size;
    u.r *= G.size;
    u.hpMax += h;
    u.hp += h;
    u.might = (u.might || 1) * G.dmg;
    this.ev('bulk', { id: u.id, pl: u.pl, x: u.x, y: u.y });
  },
  slots(pl) { return Math.min(GROWTH.max, GROWTH.base + Math.floor(this.players[pl].land / GROWTH.land)); },
  pods(pl) { return this.list.filter(e => e.uid && !e.dead && e.pl === pl); },
  // A pod sprouts at the rally point if that is overgrown, otherwise next to the Motherheart
  sprout(b, d) {
    const pl = b.pl, r = b.rally,
      own = (x, y) => this.creep[this.ci(x, y)] === pl + 1,
      pods = this.pods(pl), a = r ? Math.atan2(r.y - b.y, r.x - b.x) : 1.2, at = r && !r.id && own(r.x, r.y);
    const [x, y] = this.freeSpot(at ? r.x : b.x + Math.cos(a) * 3.6, at ? r.y : b.y + Math.sin(a) * 3.6, (X, Y) =>
      !own(X, Y) || pods.some(p => hyp(p.x - X, p.y - Y) < 1));
    const p = this.build('m_pod', pl, x, y, false);
    Object.assign(p, { uid: d.id, T: d.t, home: b.id, hpMax: 60 + (d.cost[0] + d.cost[1]) * .4, r: Math.min(.9, .3 + d.r * .5) });
    p.hp = p.hpMax * .3;
    this.ev('sprout', { id: p.id, pl, x, y });
    this.count();
    return true;
  },
  hatch(p) {
    const d = UNITS[p.uid], r = this.get(p.home)?.rally;
    this.kill(p, null, true);
    for (let i = 0; i < (d.pair || 1); i++) {
      const u = this.spawn(d.id, p.pl, p.x + i * .5, p.y);
      u.from = p.home;
      if (r && (r.id || hyp(r.x - p.x, r.y - p.y) > 6)) this.muster(u, r); else if (d.worker) this.resume(u);
    }
    this.ev('trained', { pl: p.pl, def: d.id, id: p.id });
    this.count();
  },
  // Robots: energy. Current comes from the core, dynamos, taps and whatever the harvesters eat; every machine draws some
  power(p) {
    if (p.free) { p.res[1] = Math.max(p.res[1], 80); return; } // troops without a base, supplied from far away
    let make = 0, need = 0, room = GRID.store;
    for (const e of this.list) {
      if (e.dead || e.pl !== p.id) continue;
      if (e.kind === 'u') { need += e.def.sup * GRID.unit; continue; }
      if (e.prog < 1) continue;
      let m = GRID[e.def.make] || 0;
      if (e.def.make === 'tap') {
        const n = this.byId.get(e.node);
        if (n?.amt > 0) n.amt -= m / 2; else m = GRID.dry;
      }
      make += m;
      if (e.def.make === 'dynamo') room += GRID.cell;
      if (e.q.length) need += GRID.shop;
      if (e.def.w) need += GRID.gun;
    }
    for (const e of this.posts) if (e.own === p.id && e.def.gives) make += e.def.gives[1];
    make *= p.income;
    const E = p.en, was = E.volt;
    p.res[1] = Math.min(Math.max(room, p.res[1] - 5), p.res[1] + (make - need) / 2);
    E.room = room;
    E.make = make;
    E.need = need;
    E.eat += (E.got * 2 - E.eat) * .06;
    E.got = 0;
    // a swarm without its mind staggers
    const dark = p.res[1] <= 0, head = this.list.some(b => b.kind === 'b' && b.pl === p.id && b.def.hq && b.prog >= 1 && !b.dead);
    if (dark) p.res[1] = 0;
    if (p.head && !head) this.ev('headless', { pl: p.id });
    p.head = head;
    E.volt += (Math.min(head ? 1 : MIND.lost, dark ? Math.max(GRID.low, Math.min(1, make / Math.max(.1, need))) : 1) - E.volt) * .25;
    if (was >= .85 && E.volt < .85) this.ev('dark', { pl: p.id });
  },
  // Elites: everything comes from orbit. Whoever is recalled heals up there and lands again
  drop(def, pl, x, y, opt = {}) {
    if (!UNITS[def].air) [x, y] = this.freeSpot(x, y, (X, Y) => this.drops.some(d => hyp(d.x - X, d.y - Y) < UNITS[def].r + .5));
    this.drops.push({ def, pl, x, y, at: this.tick + ORBIT.fall * TICK, id: this.nextId++, ...opt });
    this.ev('drop', { x, y, pl, def });
  },
  fleet() {
    const T = this.tick;
    for (const o of this.orbit) if (T >= o.back) {
      o.done = 1;
      const h = this.builds(o.pl, b => b.def.hq && b.prog >= 1)[0],
        r = h?.rally && this.players[o.pl].vis[this.ci(h.rally.x, h.rally.y)] ? h.rally : h ? { x: h.x + 3.5, y: h.y + 3.5 } : o;
      this.drop(o.def, o.pl, r.x, r.y, { state: o.state });
    }
    if (this.orbit.length) this.orbit = this.orbit.filter(o => !o.done);
    for (const d of this.drops) if (T >= d.at) {
      d.done = 1;
      const D = UNITS[d.def], u = this.spawn(d.def, d.pl, d.x, d.y, { ang: d.ang ?? 1 });
      u.from = d.from;
      if (d.state) {
        Object.assign(u, d.state);
        u.hp = u.hpMax;
        u.ab.recall = T + ABILITIES.recall.cd * TICK;
      }
      this.ev('land', { id: u.id, x: d.x, y: d.y, pl: d.pl, def: d.def });
      if (!D.air) for (const e of this.near(d.x, d.y, ORBIT.r, e => this.hostile(d.pl, e.pl) && !e.def.air && !e.def.inert)) {
        this.ev('hurt', { id: e.id, by: u.id, x: d.x, y: d.y, d: ORBIT.hit, fx: 'smash' });
        this.knock(e, d.x, d.y, 1.6);
        this.damage(e, ORBIT.hit, u.id, d.pl);
      }
      if (d.to) this.muster(u, d.to);
    }
    if (this.drops.length) { this.drops = this.drops.filter(d => !d.done); }
  },
  energy(u, v, x, y) {
    const p = this.players[u.pl];
    v *= p.income;
    p.res[1] += v;
    p.stats.fed += v;
    p.en.got += v;
    u.ate = this.tick;
    this.ev('eat', { id: u.id, x, y, v });
  },
  // The World Mammoth: every step, and every blow, is one for the living and one against them
  tread(u, W) {
    if (u.sx === undefined) { u.sx = u.x; u.sy = u.y; u.trod = u.shots; }
    if (hyp(u.x - u.sx, u.y - u.sy) < W.each && u.trod === u.shots) return;
    u.sx = u.x;
    u.sy = u.y;
    u.trod = u.shots;
    u.foot++;
    const s = (u.foot % 2 ? 1 : -1) * u.r * .42, x = u.x + Math.cos(u.ang) * u.r * .4 - Math.sin(u.ang) * s, y = u.y + Math.sin(u.ang) * u.r * .4 + Math.cos(u.ang) * s;
    for (const e of this.near(u.x, u.y, W.r + u.r, e => e.kind === 'u' && e !== u && !e.def.inert)) {
      if (e.pl === u.pl) { if (has(e.def, 'bio')) e.hp = Math.min(e.hpMax, e.hp + W.heal); } else if (this.hostile(u.pl, e.pl) && !e.def.air) this.damage(e, W.dmg, u.id, u.pl);
    }
    if (u.foot % 2 === 0) {
      this.patches.push({ id: `t${u.id}.${u.foot}`, x: u.x, y: u.y, cr: W.lawn, pl: u.pl, end: this.tick + W.last * TICK });
      this.creepDirty = 1;
    }
    this.ev('tread', { id: u.id, x, y, pl: u.pl, r: W.r + u.r });
  },
  // Last Breath: whatever lives there loses it, and the tree drinks half of that
  drink(z, e) {
    if (e.def.inert || e.kind === 'n') return;
    const hurt = z.dps / 4 * (has(e.def, 'bio') ? 1 : 1 / 3), was = e.hp, tree = this.get(z.sip);
    this.damage(e, hurt, 0, this.hostile(z.pl, e.pl) ? z.pl : null);
    if (tree) tree.hp = Math.min(tree.hpMax, tree.hp + Math.max(0, was - e.hp) * .5);
  },
  // Fire and machines leave burnt ground: plants and overgrowth are gone, nothing grows back for a while
  burn(x, y, r, sec) {
    let n = 0;
    const N = this.N, end = this.tick + sec * TICK;
    for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(N - 1, y + r); j++)
      for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(N - 1, x + r); i++) {
        if (hyp(i + .5 - x, j + .5 - y) > r) continue;
        const c = j * N + i;
        if (this.flora[c]) {
          this.flora[c] = 0;
          this.floraVer++;
          n++;
        }
        if (this.creep[c]) this.creepDirty = 1;
        if (this.ash[c] < end) this.ash[c] = end;
      }
    this.scars = end;
    return n;
  },
  // What lies under the drum of a harvester is gone
  munch(u) {
    const T = this.tick;
    if (u.eatAt > T) return;
    const R = u.r + .55, N = this.N;
    const r = this.remains.find(r => !r.mech && r.v > .01 && hyp(r.x - u.x, r.y - u.y) < R + .5);
    if (r) {
      const v = Math.min(r.v, 6);
      r.v -= v;
      u.eatAt = T + 8;
      this.energy(u, v * GRID.meat, r.x, r.y);
      return;
    }
    for (let j = Math.floor(u.y - R); j <= u.y + R; j++)
      for (let i = Math.floor(u.x - R); i <= u.x + R; i++) if (this.flora[j * N + i] && hyp(i + .5 - u.x, j + .5 - u.y) <= R) {
        this.burn(i + .5, j + .5, .9, GRID.ash);
        u.eatAt = T + 11;
        this.energy(u, GRID.plant, i + .5, j + .5);
        return;
      }
  },
  graze(u) { // idle harvesters look for the next bush themselves
    const T = this.tick, N = this.N;
    if (u.fast > T) return false;
    const F = u.food;
    if (!F || (!F.r && !this.flora[F.c]) || (F.r && !(F.r.v > .01))) {
      u.food = null;
      let best = null, bd = 13;
      for (const r of this.remains) if (!r.mech && !this.blocked(r.x, r.y)) {
        const d = hyp(r.x - u.x, r.y - u.y) - 3;
        if (d < bd) { bd = d; best = { r, x: r.x, y: r.y }; }
      }
      const x0 = Math.floor(u.x), y0 = Math.floor(u.y);
      for (let k = 0; k < 13 && k <= bd; k++) for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i += Math.abs(j) === k ? 1 : 2 * k || 1) {
        const X = x0 + i, Y = y0 + j;
        if (X < 1 || Y < 1 || X >= N - 1 || Y >= N - 1 || !this.flora[Y * N + X]) continue;
        const d = hyp(i, j);
        if (d < bd) { bd = d; best = { c: Y * N + X, x: X + .5, y: Y + .5 }; }
      }
      if (!best) {
        u.fast = T + 60;
        if (!u.starved) { u.starved = 1; this.ev('starved', { id: u.id, pl: u.pl, x: u.x, y: u.y }); }
        return false;
      }
      u.food = best;
      u.best = 0;
    }
    u.starved = 0;
    u.gx = u.x;
    u.gy = u.y;
    if (this.go(u, u.food.x, u.food.y, u.r + .2)) {
      if (T - (u.ate || 0) > 60) u.food = null;
    } else if (this.jam(u, { ...u.food, size: 1 })) { u.food = null; u.fast = T + 40; }
    return true;
  },
  blast(b, pl) { // a dynamo goes up and takes friend and foe with it
    this.ev('blast', { x: b.x, y: b.y, r: GRID.blast });
    for (const e of this.near(b.x, b.y, GRID.blast, e => e !== b && !e.def.inert && !e.def.air)) {
      const d = (e.kind === 'b' ? GRID.burnBuild : GRID.burnUnit)
        * (1 - .5 * Math.min(1, Math.max(0, hyp(e.x - b.x, e.y - b.y) - e.r) / GRID.blast));
      this.ev('hurt', { id: e.id, by: 0, x: b.x, y: b.y, d, fx: 'shell' });
      this.damage(e, d, 0, pl);
    }
  },
};
