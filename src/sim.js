// The whole game state and its rules. Fixed 20 ticks per second, deterministic, no DOM and no Three.js.
// The renderer, the UI, the AI and the tests all talk to it through the same command methods.
import {
  HIDE, LANDING, DEF, UNITS, BUILDINGS, FACTIONS, ABILITIES, UPGRADES, WRECK, GROWTH, GRID, MIND, ORBIT, DT, TICK, MAX_SUPPLY, upCost,
  upTime, trains, needs, drivable
} from './data.js';
import { heightAt, rng, LV } from './map.js';

const hyp = Math.hypot, INF = 65535;
const NB = [[1, 0, 5], [-1, 0, 5], [0, 1, 5], [0, -1, 5], [1, 1, 7], [1, -1, 7], [-1, 1, 7], [-1, -1, 7]];
export const has = (d, tag) => d.tags.includes(tag);
// Every entity carries the same fields in the same order: engines read such objects several times faster
const U = undefined,
  blank = () => ({
    id: 0, kind: U, def: U, dead: U, pl: -1, x: 0, y: 0, px: 0, py: 0, r: 0, ang: 0, scale: 1, hp: U, hpMax: U, q: U, cd: 0, ab: U, born: 0,
    shotAt: -99, hurtAt: -999, hurtBy: 0, move: 0, prog: U, rally: U, cr: 0, sel: U, spot: U, busy: 0, tgt: 0, aim: U, work: U,
    // everybody
    t: U, amt: U, max: U, cover: U, node: U, uid: U, T: U, home: U, crew: U, run: U, loop: U, rot: U,
    // resources, buildings, pods
    gx: 0, gy: 0, die: 0, wp: U, wpx: U, wpy: U, best: 0, bestAt: 0, mine: 0, load: U, last: U, from: U, guard: U, stim: U, slow: U,
    snare: U, dash: U, trample: U, brace: U, blind: U, leap: U, fly: U, sieged: U, siegeAt: U, veil: U, known: U, mark: U, held: U, open: U,
    arm: U, shots: 0, mendId: U, ward: 0, stun: 0, lift: 0, guns: U, rage: 0, dodge: 0, away: 0,
    // units
    fed: U, stage: U, might: U, line: U, hot: U, hotId: U, fab: U, food: U, fast: 0, eatAt: 0, ate: U, starved: U,
  });

export class Sim {
  constructor(map, players, seed = 1) {
    Object.assign(this, {
      map, N: map.N, tick: 0, nextId: 1, rand: rng(seed), list: [], byId: new Map(), proj: [], zones: [], remains: [], drops: [], orbit: [],
      nukes: [], events: [], over: null,
    });
    const n2 = this.N * this.N;
    this.occ = new Int32Array(n2);
    this.fields = new Map();
    this.ver = 0;
    // The ground: creep = overgrown by player n - 1, flora = plants, ash = burnt until this tick
    this.creep = new Uint8Array(n2);
    this.flora = map.flora ? map.flora.slice() : new Uint8Array(n2);
    this.ash = new Int32Array(n2);
    this.creepVer = this.floraVer = 0;
    this.players = players.map((p, i) => ({
      id: i, f: p.faction, ally: p.ally ?? i, name: p.name || FACTIONS[p.faction].name, res: [...(p.res || [200, 0])],
      income: p.income || 1,
      up: { atk: 0, arm: 0 }, busy: {}, sup: 0, cap: 0, have: {}, vis: new Uint8Array(n2), seen: new Uint8Array(n2),
      wild: !!p.wild, free: !!p.free, land: 0, en: { make: 0, need: 0, eat: 0, got: 0, room: 0, volt: 1 }, mode: '',
      stats: { kills: 0, lost: 0, mined: 0, fed: 0 }, dmgTaken: p.dmgTaken || 1,
    }));
    for (const n of map.nodes) {
      const e = this.add({
        kind: 'n', t: n.t, x: n.x, y: n.y, px: n.x, py: n.y, amt: n.amt, max: n.amt, pl: -1, r: n.t === 'ore' ? .6 : 1.4, busy: 0,
      });
      if (n.t === 'ore') this.occ[this.ci(n.x, n.y)] = e.id; else this.stamp(n.x, n.y, 3, e.id);
    }
    for (const w of map.wrecks || []) this.wreck(DEF[w.def], w.x, w.y, w.a, Infinity);
    this.grid = new Map();
  }

  // ---------- helpers ----------
  ci(x, y) { return Math.floor(y) * this.N + Math.floor(x); }
  inside(x, y) { return x >= 1 && y >= 1 && x < this.N - 1 && y < this.N - 1; }
  blocked(x, y) {
    if (!this.inside(x, y)) return true;
    const c = this.ci(x, y);
    return !!(this.map.cliff[c] || this.occ[c]);
  }

  h(x, y) { return heightAt(this.map, x, y); }
  add(o) {
    const e = Object.assign(blank(), o);
    e.id = this.nextId++;
    this.list.push(e);
    this.byId.set(e.id, e);
    return e;
  }

  get(id) { const e = this.byId.get(id); return e && !e.dead ? e : null; }
  ev(t, o) { this.events.push({ t, ...o }); }
  hostile(a, b) { return a >= 0 && b >= 0 && this.players[a].ally !== this.players[b].ally; }
  stamp(x, y, s, id) {
    const x0 = Math.round(x - s / 2), y0 = Math.round(y - s / 2);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) this.occ[(y0 + j) * this.N + x0 + i] = id;
    this.ver++;
    this.fields.clear();
  }

  units(pl, f) { return this.list.filter(e => e.kind === 'u' && !e.dead && e.pl === pl && (!f || f(e))); }
  builds(pl, f) { return this.list.filter(e => e.kind === 'b' && !e.dead && e.pl === pl && !e.def.trap && (!f || f(e))); } // houses, not traps
  has(pl, id) { return !id || [].concat(id).every(i => this.players[pl].have[i] > 0); }
  lacks(pl, d) { return BUILDINGS[needs(d).find(i => !this.has(pl, i))]?.n; } // name of the first building that is missing
  hidden(e) { return e.def?.trap ? e.prog >= 1 && !(e.open > this.tick) : e.veil > this.tick && this.tick - e.shotAt > HIDE.shot; } // traps and cloaked units
  sees(pl, e) {
    return e.pl === pl || (!!this.players[pl].vis[this.ci(e.x, e.y)] && (!this.hidden(e) || !!e.known?.[pl] || !this.hostile(pl, e.pl)));
  }

  gap(u, e) { // distance between hulls
    if (e.kind === 'b') {
      const s = e.def.size / 2, dx = Math.max(0, Math.abs(u.x - e.x) - s), dy = Math.max(0, Math.abs(u.y - e.y) - s);
      return hyp(dx, dy) - (u.kind === 'b' ? u.def.r : u.r);
    }
    return hyp(u.x - e.x, u.y - e.y) - u.r - e.r;
  }

  near(x, y, r, f) {
    const out = [], a = Math.floor((x - r - 2) / 4), b = Math.floor((x + r + 2) / 4),
      c = Math.floor((y - r - 2) / 4), d = Math.floor((y + r + 2) / 4);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
      const g = this.grid.get(j * 1000 + i);
      if (g) for (const e of g) if (!e.dead && hyp(e.x - x, e.y - y) - e.r <= r && f(e)) out.push(e);
    }
    return out;
  }

  err(pl, msg) { this.ev('err', { pl, msg }); return false; }

  // ---------- creation ----------
  spawn(id, pl, x, y, opt = {}) {
    const def = UNITS[id];
    if (!def.air && this.blocked(x, y)) [x, y] = this.freeSpot(x, y);
    const u = this.add({
      kind: 'u', def, pl, x, y, px: x, py: y, ang: opt.ang ?? 0, r: def.r * (opt.scale || 1), scale: opt.scale || 1, hpMax: def.hp,
      q: [], cd: 0, ab: {}, gx: x, gy: y, born: this.tick, shotAt: -99, hurtAt: -999, move: 0,
      die: def.life ? this.tick + def.life * TICK : 0,
    });
    u.hp = u.hpMax;
    this.ev('spawn', { id: u.id, x, y, pl, def: id });
    return u;
  }

  build(id, pl, x, y, done = true) {
    const def = BUILDINGS[id];
    const b = this.add({
      kind: 'b', def, pl, x, y, px: x, py: y, r: def.r, ang: 0, scale: 1, hpMax: def.hp, hp: done ? def.hp : def.hp * .1,
      prog: done ? 1 : 0, q: [], cd: 0, ab: {}, shotAt: -99, hurtAt: -999, born: this.tick, rally: null, cr: 0, move: 0,
    });
    if (def.gas) {
      const g = this.list.find(e => e.kind === 'n' && e.t === 'gas' && !e.dead && hyp(e.x - x, e.y - y) < .6);
      if (g) { b.node = g.id; g.cover = b.id; }
    }
    if (!def.pod && !def.trap) this.stamp(x, y, def.size, b.id);
    if (done) {
      this.finish(b, true);
      if (def.creep) b.cr = def.creep * .8;
    }
    return b;
  }

  finish(b, quiet) {
    b.prog = 1;
    for (const a of b.def.ab || []) if (ABILITIES[a].first) { b.arm = this.tick; b.ab[a] = this.tick + ABILITIES[a].first * TICK; }
    this.count();
    if (!quiet) this.ev('built', { id: b.id, pl: b.pl, def: b.def.id });
  }

  freeSpot(x, y, taken) {
    for (let r = 0; r < 24; r += .5) for (let i = 0, n = Math.max(1, Math.floor(r * 6)); i < n; i++) {
      const a = i / n * 6.283, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r;
      if (!this.blocked(X, Y) && (!taken || !taken(X, Y))) return [X, Y];
    }
    return [x, y];
  }

  // Start position for a player: headquarters and workers, already mining
  base(pl, b, workers = 6) {
    const p = this.players[pl], F = FACTIONS[p.f], hq = this.build(F.hq, pl, Math.round(b.x), Math.round(b.y));
    for (let i = 0; i < workers; i++) {
      const w = this.spawn(F.worker, pl, b.x + Math.cos(i) * 3.2, b.y + Math.sin(i) * 3.2);
      const o = this.closestOre(w);
      if (o) w.q = [{ t: 'gather', id: o.id }];
    }
    if (p.f === 'r') p.res[1] = Math.max(p.res[1], GRID.start);
    return hq;
  }

  count() {
    for (const p of this.players) {
      p.have = {};
      p.cap = 0;
      p.sup = 0;
    }
    for (const e of this.list) {
      if (e.dead || e.pl < 0) continue;
      const p = this.players[e.pl];
      if (e.kind === 'b') {
        if (e.prog >= 1) { p.have[e.def.id] = (p.have[e.def.id] || 0) + 1; p.cap += e.def.sup || 0; }
        if (e.uid) p.sup += DEF[e.uid].sup * (DEF[e.uid].pair || 1);
        for (const j of e.q) if (j.u) p.sup += DEF[j.u].sup * (DEF[j.u].pair || 1);
      } else p.sup += e.def.sup;
    }
    for (const d of [...this.drops, ...this.orbit]) this.players[d.pl].sup += UNITS[d.def].sup; // on their way, or up there
    for (const p of this.players) { p.cap = p.f === 'r' ? MAX_SUPPLY : Math.min(MAX_SUPPLY, p.cap); }
  }

  // ---------- faction rules ----------
  // The fallen: flesh feeds Mutants and Threshers, machines become wrecks
  fall(e) {
    const d = e.def;
    if (d.life || d.w?.[0].suicide) return;
    const mech = has(d, 'mech'), use = this.players.some(p => !p.wild && (p.f === 'm' || p.f === (mech ? 's' : 'r')));
    if (!use) return;
    if (mech) { this.wreck(d, e.x, e.y, e.ang, this.tick + WRECK.last * TICK); return; }
    const v = Math.max(8, (d.cost[0] + d.cost[1]) / (d.pair || 1) * GROWTH.part), k = this.byId.get(e.hurtBy);
    if (k?.def.eat && this.gap(k, e) < 1.5) { this.energy(k, v * GRID.meat, e.x, e.y); return; }
    this.remains.push({ id: this.nextId++, x: e.x, y: e.y, v, max: v, end: this.tick + GROWTH.last * TICK, born: this.tick });
    if (this.remains.length > 140) this.remains.splice(this.remains.findIndex(r => r.end < Infinity), 1);
  }

  wreck(d, x, y, ang, end) {
    if (this.blocked(x, y)) [x, y] = this.freeSpot(x, y);
    if (this.map.reachable && !this.map.reachable[this.ci(x, y)]) return;
    const v = (d.cost[0] + d.cost[1]) * WRECK.strip;
    this.remains.push({ id: this.nextId++, x, y, v, max: v, end, born: this.tick, mech: 1, def: d.id, ang: ang || 0, fix: 0 });
  }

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
  }

  fixCost(d) { return d.cost.map(c => Math.ceil(c * WRECK.fix)); }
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
  }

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
  }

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
  }

  slots(pl) { return Math.min(GROWTH.max, GROWTH.base + Math.floor(this.players[pl].land / GROWTH.land)); }
  pods(pl) { return this.list.filter(e => e.uid && !e.dead && e.pl === pl); }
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
  }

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
  }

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
  }

  // Elites: everything comes from orbit. Whoever is recalled heals up there and lands again
  drop(def, pl, x, y, opt = {}) {
    if (!UNITS[def].air) [x, y] = this.freeSpot(x, y, (X, Y) => this.drops.some(d => hyp(d.x - X, d.y - Y) < UNITS[def].r + .5));
    this.drops.push({ def, pl, x, y, at: this.tick + ORBIT.fall * TICK, id: this.nextId++, ...opt });
    this.ev('drop', { x, y, pl, def });
  }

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
  }

  energy(u, v, x, y) {
    const p = this.players[u.pl];
    v *= p.income;
    p.res[1] += v;
    p.stats.fed += v;
    p.en.got += v;
    u.ate = this.tick;
    this.ev('eat', { id: u.id, x, y, v });
  }

  // Fire and machines leave burnt ground: plants and overgrowth are gone, nothing grows back for a while
  burn(x, y, r, sec) {
    let n = 0;
    const N = this.N, end = this.tick + sec * TICK;
    for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(N - 1, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(N - 1, x + r); i++) {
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
  }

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
    for (let j = Math.floor(u.y - R); j <= u.y + R; j++) for (let i = Math.floor(u.x - R); i <= u.x + R; i++) if (this.flora[j * N + i] && hyp(i + .5 - u.x, j + .5 - u.y) <= R) {
      this.burn(i + .5, j + .5, .9, GRID.ash);
      u.eatAt = T + 11;
      this.energy(u, GRID.plant, i + .5, j + .5);
      return;
    }
  }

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
  }

  blast(b, pl) { // a dynamo goes up and takes friend and foe with it
    this.ev('blast', { x: b.x, y: b.y, r: GRID.blast });
    for (const e of this.near(b.x, b.y, GRID.blast, e => e !== b && !e.def.inert && !e.def.air)) {
      const d = (e.kind === 'b' ? GRID.burnBuild : GRID.burnUnit)
        * (1 - .5 * Math.min(1, Math.max(0, hyp(e.x - b.x, e.y - b.y) - e.r) / GRID.blast));
      this.ev('hurt', { id: e.id, by: 0, x: b.x, y: b.y, d, fx: 'shell' });
      this.damage(e, d, 0, pl);
    }
  }

  // ---------- path finding: one distance field per destination, shared by everybody going there ----------
  field(tx, ty) {
    const N = this.N;
    let c = this.ci(Math.max(1, Math.min(N - 2, tx)), Math.max(1, Math.min(N - 2, ty)));
    const key = c, hit = this.fields.get(key);
    if (hit) return hit;
    const cliff = this.map.cliff, occ = this.occ, D = new Uint16Array(N * N).fill(INF),
      B = Array.from({ length: 16 }, () => []),
      seeds = [];
    if (occ[c]) {
      const id = occ[c];
      for (let i = Math.max(0, c - 5 * N - 5); i < Math.min(N * N, c + 5 * N + 6); i++) if (occ[i] === id) seeds.push(i);
    } else if (cliff[c]) { const [x, y] = this.freeSpot(tx, ty); seeds.push(this.ci(x, y)); } else seeds.push(c);
    for (const s of seeds) { D[s] = 0; B[0].push(s); }
    let d = 0, empty = 0;
    while (empty < 16) {
      const b = B[d & 15];
      if (!b.length) {
        d++;
        empty++;
        continue;
      }
      empty = 0;
      while (b.length) {
        const k = b.pop();
        if (D[k] !== d) continue;
        for (const [ox, oy, w] of NB) {
          const n = k + oy * N + ox;
          if (n < 0 || n >= N * N || cliff[n] || occ[n]) continue;
          if (w === 7 && (cliff[k + ox] || occ[k + ox] || cliff[k + oy * N] || occ[k + oy * N])) continue;
          const wall = cliff[n + 1] || cliff[n - 1] || cliff[n + N] || cliff[n - N] || occ[n + 1] || occ[n - 1] || occ[n + N] || occ[n - N]
            ? 3
            : 0;
          const v = d + w + wall;
          if (v < D[n]) { D[n] = v; B[v & 15].push(n); }
        }
      }
    }
    if (this.fields.size > 90) this.fields.delete(this.fields.keys().next().value);
    this.fields.set(key, D);
    return D;
  }

  clear(x0, y0, x1, y1, r) { // can a unit of radius r walk straight?
    const dx = x1 - x0, dy = y1 - y0, L = hyp(dx, dy);
    if (L < .01) return true;
    const ox = -dy / L * r, oy = dx / L * r;
    for (let s = .4; s < L; s += .4) {
      const x = x0 + dx * s / L, y = y0 + dy * s / L;
      if (this.blocked(x + ox, y + oy) || this.blocked(x - ox, y - oy)) return false;
    }
    return true;
  }

  speed(u) {
    let s = u.def.sp;
    if (u.stim > this.tick) s *= 1.5;
    if (u.dash > this.tick) s *= 2;
    if (u.slow > this.tick) s *= .55;
    if (u.snare > this.tick) s *= .3;
    if (u.def.f === 'm' && !u.def.air && this.creep[this.ci(u.x, u.y)]) s *= 1.25;
    const P = this.players[u.pl], V = P.en.volt;
    if (P.mode === 'hunt') s *= MIND.speed;
    return V < 1 ? s * (.35 + .65 * V) : s;
  }

  // Walk toward (tx,ty); true once within `stop`
  go(u, tx, ty, stop = .25, via) {
    // braced on its supports, or caught in a trap
    const D = hyp(tx - u.x, ty - u.y);
    if (D <= stop) return true;
    if (u.sieged || u.brace > this.tick || u.held > this.tick) return false;
    let wx = tx, wy = ty;
    if (!u.def.air) {
      if (!u.wp || u.wpx !== tx || u.wpy !== ty || (this.tick + u.id) % 4 === 0) {
        const r = Math.min(.45, u.r * .7);
        if (D < 16 && this.clear(u.x, u.y, tx, ty, r)) u.wp = [tx, ty];
        else {
          const F = via && hyp(via[0] - u.x, via[1] - u.y) > 5 ? this.field(via[0], via[1]) : this.field(tx, ty), N = this.N;
          let k = this.ci(u.x, u.y), best = null;
          for (let step = 0; step < 9; step++) {
            let bn = -1, bd = F[k];
            for (const [ox, oy, w] of NB) {
              const n = k + oy * N + ox;
              if (n < 0 || n >= N * N || F[n] >= bd) continue;
              if (w === 7 && (this.map.cliff[k + ox] || this.occ[k + ox] || this.map.cliff[k + oy * N] || this.occ[k + oy * N])) continue;
              bd = F[n];
              bn = n;
            }
            if (bn < 0) break;
            k = bn;
            const cx = k % N + .5, cy = Math.floor(k / N) + .5;
            if (step > 0 && !this.clear(u.x, u.y, cx, cy, r)) break;
            best = [cx, cy];
          }
          u.wp = best || [tx, ty];
        }
        u.wpx = tx;
        u.wpy = ty;
      }
      [wx, wy] = u.wp;
    }
    let dx = wx - u.x, dy = wy - u.y;
    const L = hyp(dx, dy) || 1, s = Math.min(this.speed(u) * DT, L);
    if ((this.tick + u.id) % 4 === 0) u.dodge = this.around(u, dx / L, dy / L, L);
    if (u.dodge) {
      const c = Math.cos(u.dodge), n = Math.sin(u.dodge), X = dx * c - dy * n, Y = dx * n + dy * c;
      if (u.def.air || !this.blocked(u.x + X / L * (u.r + .3), u.y + Y / L * (u.r + .3))) { dx = X; dy = Y; }
    }
    this.face(u, Math.atan2(dy, dx), 9);
    const nx = u.x + dx / L * s, ny = u.y + dy / L * s;
    if (u.def.air || !this.blocked(nx, ny) || this.blocked(u.x, u.y)) {
      u.x = nx;
      u.y = ny;
    } else if (!this.blocked(nx, u.y)) u.x = nx; else if (!this.blocked(u.x, ny)) u.y = ny; else u.wp = null;
    u.x = Math.max(1.2, Math.min(this.N - 1.2, u.x));
    u.y = Math.max(1.2, Math.min(this.N - 1.2, u.y));
    u.move = 2;
    return false;
  }

  // Somebody of ours stands in the way: the angle that leads past him
  around(u, dx, dy, L) {
    let best = null, bd = 1e9;
    const ghost = u.def.worker && u.q[0]?.t === 'gather';
    if (ghost) return 0;
    for (const e of this.near(u.x + dx * (u.r + .5), u.y + dy * (u.r + .5), u.r + .5, e =>
        e.kind === 'u' && e !== u && !!e.def.air === !!u.def.air && !this.hostile(u.pl, e.pl)
          && !(e.def.worker && e.q[0]?.t === 'gather'))) {
      // walks along with us
      const ex = e.x - u.x, ey = e.y - u.y, a = ex * dx + ey * dy, l = dx * ey - dy * ex, m = (u.r + e.r) * .95;
      if (a <= 0 || a > L || Math.abs(l) >= m || a - Math.sqrt(m * m - l * l) > .8
          || (e.move && Math.cos(e.ang) * dx + Math.sin(e.ang) * dy > .3 && this.speed(e) >= this.speed(u) * .85))
        continue;
      if (a < bd) { bd = a; best = l; }
    }
    if (best === null) return 0;
    const side = Math.abs(best) < .08 ? (u.dodge ? Math.sign(u.dodge) : u.id % 2 ? 1 : -1) : -Math.sign(best);
    return side * 1.05;
  }

  face(u, a, rate = 12) {
    let d = a - u.ang;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const m = rate * DT;
    u.ang += Math.max(-m, Math.min(m, d));
    return Math.abs(d) < .7;
  }

  // A place for everybody around (o.x, o.y): the group keeps its shape, pulls together, and nobody stands inside anybody else
  formation(us, o) {
    const n = us.length;
    if (n < 2) return us.map(u => [u, [o.x, o.y]]);
    const cx = us.reduce((s, u) => s + u.x, 0) / n,
      cy = us.reduce((s, u) => s + u.y, 0) / n,
      pad = .16,
      P = us.map(u => ({ u, x: u.x - cx, y: u.y - cy, r: u.r + pad, air: !!u.def.air }));
    const want = Math.sqrt(P.reduce((s, p) => s + p.r * p.r, 0) / .8),
      now = Math.sqrt(P.reduce((s, p) => s + p.x * p.x + p.y * p.y, 0) / n) * 1.414 || 1,
      k = Math.min(1, want / now * .9);
    for (const p of P) { p.x = p.x * k + (p.u.id % 7 - 3) * .02; p.y = p.y * k + (p.u.id % 5 - 2) * .02; }
    // sorted by x, so that only neighbours are compared
    P.sort((a, b) => a.x - b.x);
    const big = Math.max(...P.map(p => p.r));
    for (let it = 0; it < 26; it++) {
      let moved = 0;
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], C = P[b], dx = C.x - A.x;
        if (dx > A.r + big + .6) break;
        if (A.air !== C.air) continue;
        const m = A.r + C.r, dy = C.y - A.y;
        if (Math.abs(dy) >= m || Math.abs(dx) >= m) continue;
        const d = hyp(dx, dy);
        if (d >= m) continue;
        const f = (m - d) / (d || 1), wa = C.r * C.r / (A.r * A.r + C.r * C.r), ex = d ? dx : .1, ey = d ? dy : .1 * (a % 2 ? 1 : -1);
        A.x -= ex * f * wa;
        A.y -= ey * f * wa;
        C.x += ex * f * (1 - wa);
        C.y += ey * f * (1 - wa);
        moved++;
      }
      if (!moved) break;
      if (it < 14) for (const p of P) { p.x *= .985; p.y *= .985; }
    }
    return P.map(
      p => { // on cliffs and in houses there is no room: move toward the middle
        for (const q of [1, .75, .5, .25]) {
          const x = o.x + p.x * q, y = o.y + p.y * q;
          if (this.inside(x, y) && (p.air || !this.blocked(x, y) && this.clear(o.x, o.y, x, y, .1))) return [p.u, [x, y]];
        }
        return [p.u, [o.x, o.y]];
      }
    );
  }

  // ---------- commands (used by player, AI and missions) ----------
  order(ids, o, queue) {
    const us = ids.map(i => this.get(i)).filter(u => u && u.kind === 'u');
    if (!us.length) return;
    const ground = o.t === 'move' || o.t === 'amove' || o.t === 'patrol';
    let slots = null;
    if (ground) { // spread the group around the target point
      slots = this.formation(us, o);
    }
    for (const [u, s] of slots || us.map(u => [u, null])) {
      const n = { ...o };
      if (s) {
        n.x = s[0];
        n.y = s[1];
        n.size = us.length;
        if (us.length > 1) n.via = [o.x, o.y];
        if (o.t === 'patrol') { n.x0 = u.x; n.y0 = u.y; }
      }
      if (o.t === 'gather' && !u.def.worker) {
        const e = this.get(o.id);
        n.t = 'move';
        n.x = e.x;
        n.y = e.y;
      }
      if ((o.t === 'repair' || o.t === 'salvage') && !(u.def.worker && u.def.f === 's')) continue;
      if (o.t === 'gather' && this.get(o.id)?.def?.auto) continue;
      if (u.sieged && ['move', 'follow', 'amove', 'patrol'].includes(n.t)) continue; // stays where it is and keeps firing
      if (!queue || o.t === 'stop') {
        this.release(u);
        u.q = [];
        u.tgt = 0;
        u.wp = null;
        u.food = null;
        u.fast = 0;
      }
      if (o.t === 'stop') {
        u.gx = u.x;
        u.gy = u.y;
        continue;
      }
      u.q.push(n);
    }
  }

  release(u) {
    const o = u.q[0];
    if (o?.t === 'gather') {
      const n = this.get(o.node || o.id);
      if (n && n.busy === u.id) n.busy = 0;
    }
    u.mine = 0;
  }

  canPlace(pl, id, x, y, ignoreFog) {
    const d = BUILDINGS[id], s = d.size, x0 = Math.round(x - s / 2), y0 = Math.round(y - s / 2),
      p = this.players[pl], N = this.N, W = N + 1;
    if (x0 < 2 || y0 < 2 || x0 + s > N - 2 || y0 + s > N - 2) return 'Outside the map';
    if (d.only && this.list.some(e => e.def === d && e.pl === pl && !e.dead)) return 'You can only have one at a time';
    if (d.gas) {
      const g = this.list.find(e => e.kind === 'n' && e.t === 'gas' && !e.dead && hyp(e.x - x, e.y - y) < .6);
      return !g ? 'Must be on an aether well' : g.cover ? 'Well is taken' : null;
    }
    const h0 = this.map.H[y0 * W + x0];
    if (!d.steep) for (let j = 0; j <= s; j++) for (let i = 0; i <= s; i++) if (Math.abs(this.map.H[(y0 + j) * W + x0 + i] - h0) > .05) return 'Ground is not level';
    let creep = 0;
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const c = (y0 + j) * N + x0 + i;
      if (this.occ[c] || this.map.cliff[c]) return 'Space is blocked';
      if (this.map.reachable && !this.map.reachable[c]) return 'Nobody can get there';
      if (!ignoreFog && !p.seen[c]) return 'Area is unexplored';
      if (this.creep[c]) creep++;
    }
    if (d.hq) for (const e of this.list) if (e.kind === 'n' && !e.dead && hyp(e.x - x, e.y - y) < 5.4) return 'Too close to resources';
    if (d.f === 'm' && !d.free && creep < (d.near ? 1 : s * s)) return 'Needs overgrown ground';
    if (d.tie
        && !this.list.some(e => e.kind === 'b' && e.pl === pl && !e.dead && e.prog >= 1 && !e.def.w && hyp(e.x - x, e.y - y) < d.tie))
      return 'Too far from your other buildings';
    if (d.trap) {
      const T = this.list.filter(e => e.kind === 'b' && e.pl === pl && e.def.trap && !e.dead);
      if (T.some(e => hyp(e.x - x, e.y - y) < 1.4)) return 'Too close to another trap';
      if (T.length >= HIDE.traps) return `No more than ${HIDE.traps} traps`;
    }
    return null;
  }

  pay(pl, c, quiet) {
    const p = this.players[pl], no = p.res[0] < c[0] ? 'ore' : p.res[1] < c[1] ? FACTIONS[p.f].second : 0;
    if (no) return quiet ? false : this.err(pl, `Not enough ${no}`);
    p.res[0] -= c[0];
    p.res[1] -= c[1];
    return true;
  }

  orderBuild(uid, id, x, y, queue) {
    const u = this.get(uid);
    if (!u) return false;
    const d = BUILDINGS[id];
    if (!this.has(u.pl, d.req)) return this.err(u.pl, `Requires: ${this.lacks(u.pl, d)}`);
    const bad = this.canPlace(u.pl, id, x, y);
    if (bad) return this.err(u.pl, bad);
    this.order([uid], { t: 'build', def: id, x, y }, queue);
    return true;
  }

  train(bid, uid, quiet) {
    const b = this.get(bid), d = UNITS[uid];
    if (!b || b.prog < 1 || !trains(b.def.id).includes(d)) return false;
    const p = this.players[b.pl], no = m => (quiet ? false : this.err(b.pl, m)), pod = p.f === 'm';
    if (!this.has(b.pl, d.req)) return no(`Requires: ${this.lacks(b.pl, d)}`);
    if (d.only && this.taken(b.pl, uid)) return no(`Only one ${d.n} at a time`);
    if (pod ? this.pods(b.pl).length >= this.slots(b.pl) : b.q.length >= 5) return no(
      pod ? 'No room for another pod: spread the overgrowth' : 'Queue is full'
    );
    if (p.sup + this.supOf(d) > p.cap) return no(
      p.cap >= MAX_SUPPLY ? 'Supply limit reached' : `More supply needed: ${BUILDINGS[FACTIONS[p.f].supply].n}`
    );
    if (!this.pay(b.pl, d.cost, quiet)) return false;
    if (pod) return this.sprout(b, d);
    b.q.push({ u: uid, t: 0, T: d.t });
    if (b.loop) b.loop = uid;
    this.count();
    return true;
  }

  // Super units: does the player have one already, on the field, in the making or on its way?
  taken(pl, id) {
    return this.list.some(e => !e.dead && e.pl === pl && (e.def.id === id || e.uid === id || e.q?.some?.(j => j.u === id)))
      || [...this.drops, ...this.orbit].some(d => d.pl === pl && d.def === id);
  }

  supOf(d) { return d.sup * (d.pair || 1) + (d.with ? DEF[d.with[0]].sup * d.with[1] : 0); }
  research(bid, up) {
    const b = this.get(bid);
    if (!b || b.prog < 1 || !b.def.up) return false;
    const p = this.players[b.pl], l = p.up[up];
    if (l >= UPGRADES[up].max || p.busy[up]) return false;
    if (b.q.length) return this.err(b.pl, 'Building is busy');
    if (!this.pay(b.pl, upCost(l))) return false;
    p.busy[up] = true;
    b.q.push({ up, t: 0, T: upTime(l) });
    return true;
  }

  cancel(bid, i) {
    const b = this.get(bid);
    if (!b) return;
    const p = this.players[b.pl];
    if (b.prog < 1) {
      const c = b.uid ? UNITS[b.uid].cost : b.def.cost;
      p.res[0] += Math.floor(c[0] * .75);
      p.res[1] += Math.floor(c[1] * .75);
      this.kill(b, null, true);
      return;
    }
    b.loop = null;
    const j = b.q[i ?? b.q.length - 1];
    if (!j) return;
    b.q.splice(b.q.indexOf(j), 1);
    const c = j.u ? UNITS[j.u].cost : upCost(p.up[j.up]);
    p.res[0] += c[0];
    p.res[1] += c[1];
    if (j.up) p.busy[j.up] = false;
    this.count();
  }

  setRally(bid, x, y, id) {
    const b = this.get(bid);
    if (b) b.rally = { x, y, id };
  }

  // Fire an ability. Self abilities hit the whole selection, point abilities use the closest ready unit.
  ability(ids, ab, x, y, queue) {
    const A = ABILITIES[ab], ready = ids.map(i => this.get(i)).filter(u => u && u.def.ab?.includes(ab) && (u.ab[ab] || 0) <= this.tick);
    if (!ready.length) return false;
    const p = this.players[ready[0].pl];
    if (A.en && p.res[1] < A.en) return this.err(p.id, `Not enough ${FACTIONS[p.f].second}`);
    if (A.ore && p.res[0] < A.ore) return this.err(p.id, 'Not enough ore');
    if (A.set) { this.cast(ready[0], ab, ready[0].x, ready[0].y); return true; }
    if (A.type === 'self') { ready.forEach(u => this.cast(u, ab, u.x, u.y)); return true; }
    // buildings act at any distance
    if (ready[0].kind === 'b') {
      const b = ready[0];
      if (ab === 'sunfall') {
        if (!p.seen[this.ci(x, y)]) return this.err(b.pl, 'Explore the target first');
      } else if (!p.vis[this.ci(x, y)]) return this.err(b.pl, 'You have to see the target');
      this.cast(b, ab, x, y);
      return true;
    }
    const go = u => {
      if (!queue) { this.release(u); u.q = []; }
      u.q.push({ t: 'cast', ab, x, y });
    };
    if (A.each) ready.forEach(go);
    else go(ready.sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y))[0]);
    return true;
  }

  cast(u, ab, x, y) {
    const A = ABILITIES[ab], T = this.tick, p = this.players[u.pl];
    if (A.en) {
      if (p.res[1] < A.en) return;
      p.res[1] -= A.en;
    }
    if (A.ore) p.res[0] -= A.ore;
    u.ab[ab] = T + A.cd * TICK;
    if (ab === 'sear') {
      const a = Math.atan2(y - u.y, x - u.x);
      x = u.x + Math.cos(a) * A.rg;
      y = u.y + Math.sin(a) * A.rg;
    }
    this.ev('cast', { ab, id: u.id, x, y, x0: u.x, y0: u.y, pl: u.pl, r: A.r });
    if (ab === 'stim') {
      if (u.hp > 12) { u.hp -= 10; u.stim = T + 6 * TICK; }
    } else if (ab === 'vent') for (const e of this.near(u.x, u.y, A.r, e => this.hostile(u.pl, e.pl) && !e.def.air)) {
      if (e.def.inert) continue;
      e.slow = T + 60;
      this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: 22, fx: 'vent' });
      this.damage(e, 22, u.id, u.pl);
    }
    else if (ab === 'snare') for (const e of this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl))) e.snare = T + 100;
    else if (ab === 'leap') {
      const d = hyp(x - u.x, y - u.y) || 1;
      let k = Math.min(1, A.rg / d);
      while (k > .05 && !this.clear(u.x, u.y, u.x + (x - u.x) * k, u.y + (y - u.y) * k, .1)) k *= .7;
      u.leap = { t: 0, x0: u.x, y0: u.y, x: u.x + (x - u.x) * k, y: u.y + (y - u.y) * k };
    } else if (ab === 'pool') this.zones.push({ k: ab, x, y, r: A.r, end: T + 100, dps: 13, pl: u.pl, ground: 1 });
    else if (ab === 'detonate') {
      const w = u.def.w[0];
      this.land({ w, src: u.id, pl: u.pl, mul: 1 + .1 * this.players[u.pl].up.atk }, null, u.x, u.y);
      this.kill(u, null);
    } else if (ab === 'stampede') {
      u.dash = T + 60;
      u.trample = T + 60;
    } else if (ab === 'siege') {
      u.sieged = !u.sieged;
      u.siegeAt = T;
      u.busy = T + 30;
      u.q = [];
      u.cd = Math.max(u.cd, 1.5);
      u.gx = u.x;
      u.gy = u.y;
    } else if (ab === 'brood') for (let i = 0; i < 4; i++) {
      const b = this.spawn('m_brood', u.pl, u.x + Math.cos(i * 1.57) * 1.2, u.y + Math.sin(i * 1.57) * 1.2, { ang: u.ang });
      b.q = u.q.filter(o => o.t === 'amove').map(o => ({ ...o }));
    }
    else if (ab === 'net') for (const e of this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl))) {
      e.slow = T + 80;
      if (e.def.f === 'm' && !e.def.air && !has(e.def, 'massive') && !e.def.life && e.def.sup <= WRECK.tameSup
          && (this.players[e.pl].wild || e.hp < e.hpMax * WRECK.tame))
        this.tame(e, u.pl);
    }
    else if (ab === 'hurl') for (const e of this.near(u.x, u.y, A.r + u.r, e => this.hostile(u.pl, e.pl) && !e.def.air && !e.def.inert)) {
      this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: 18, fx: 'smash' });
      this.knock(e, u.x, u.y, 2.6);
      this.damage(e, 18, u.id, u.pl);
    }
    else if (ab === 'scorch') {
      const n = this.burn(u.x, u.y, A.r, GRID.ash);
      if (n) this.energy(u, n * GRID.plant * .7, u.x, u.y);
    } else if (ab === 'brace') u.brace = T + 100;
    else if (ab === 'swarm') u.dash = T + 50;
    else if (ab === 'allguns') u.rage = T + 100;
    else if (ab === 'dominate') {
      const e = this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl) && !e.def.only && !e.def.life && this.sees(u.pl, e)).sort(
        (a, b) => b.def.sup - a.def.sup
      )[0];
      if (e && this.tame(e, u.pl, 1)) this.ev('mind', { x0: u.x, y0: u.y, x: e.x, y: e.y, id: u.id, to: e.id });
      else u.ab[ab] = T + 40;
    } else if (ab === 'scream') for (const e of this.near(u.x, u.y, A.r + u.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl) && !e.def.inert)) {
      if (has(e.def, 'mech')) e.slow = T + 80; else e.stun = T + (e.def.only ? 20 : 60);
    }
    else if (A.set) {
      p.mode = ab;
      for (const b of this.builds(u.pl, b => b.def.hq)) for (const a of ['hunt', 'burn', 'endure']) b.ab[a] = T + A.cd * TICK;
    } else if (ab === 'recall') u.lift = T + ORBIT.up * TICK;
    else if (ab === 'cloak') u.veil = T + A.t * TICK;
    else if (ab === 'snipe') {
      const e = this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl) && !e.def.inert && this.sees(u.pl, e)).sort(
        (a, b) => b.def.cost[0] + b.def.cost[1] - a.def.cost[0] - a.def.cost[1] || b.hp - a.hp
      )[0];
      if (!e) {
        u.ab[ab] = T + 10;
        p.res[1] += A.en;
      } else {
        u.shotAt = T;
        u.shots++;
        u.cd = u.def.w[0].cd;
        this.ev('shot', { id: u.id, to: e.id, fx: 'rail', x: u.x, y: u.y, tx: e.x, ty: e.y, air: false, tair: !!e.def.air, v: 0, big: 1 });
        this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: A.dmg, fx: 'rail' });
        this.damage(e, A.dmg, u.id, u.pl);
      }
    } else if (ab === 'strike') {
      u.mark = {
        x, y, at: T + A.t * TICK, z: { k: ab, x, y, r: A.r, from: T + A.t * TICK, end: T + A.t * TICK, dps: 1, pl: u.pl, ground: 1 },
      };
      this.zones.push(u.mark.z);
      u.aim = Math.atan2(y - u.y, x - u.x);
      for (const q of this.players) if (this.hostile(u.pl, q.id)) this.ev('marked', { pl: q.id, x, y });
    } else if (ab === 'ion') for (const e of this.near(x, y, A.r, e => this.hostile(u.pl, e.pl) && !e.def.inert)) {
      if (e.kind === 'b' || has(e.def, 'mech')) e.stun = T + (has(e.def, 'massive') ? 45 : 80);
      else e.slow = T + 80;
    }
    else if (ab === 'sunfall') {
      const at = T + A.t * TICK;
      u.arm = T;
      this.nukes.push({ x0: u.x, y0: u.y, x, y, t0: T, at, pl: u.pl, r: A.r });
      this.zones.push({ k: ab, x, y, r: A.r, from: at, end: at, dps: 1, pl: u.pl });
      this.ev('launch', { x0: u.x, y0: u.y, x, y, pl: u.pl });
    } else if (ab === 'lance') this.zones.push({ k: ab, x, y, r: A.r, from: T + 30, end: T + 92, dps: 70, pl: u.pl, ground: 1 });
    else if (ab === 'sear') {
      const dx = (x - u.x) / A.rg, dy = (y - u.y) / A.rg;
      for (let i = 1; i <= A.rg; i++) this.burn(u.x + dx * i, u.y + dy * i, .8, 20);
      for (const e of this.near(u.x + dx * 4, u.y + dy * 4, 6, e => this.hostile(u.pl, e.pl) && !e.def.air && !e.def.inert)) {
        const X = e.x - u.x, Y = e.y - u.y, k = X * dx + Y * dy;
        if (k < -e.r || k > A.rg + e.r || Math.abs(X * dy - Y * dx) > A.r + e.r) continue;
        this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: 45, fx: 'sweep' });
        this.damage(e, 45, u.id, u.pl);
      }
    } else if (ab === 'assemble') u.fab = { n: 6, at: T + 14 };
    else if (ab === 'spores') this.zones.push({ k: ab, x, y, r: A.r, end: T + 120, dps: 11, pl: u.pl, slow: 1 });
    else if (ab === 'bombs' || ab === 'barrage') this.zones.push({ k: ab, x, y, r: A.r, end: T + 32, dps: 50, pl: u.pl, ground: 1 });
  }

  // ---------- combat ----------
  weapon(u, e) {
    if (u.kind === 'b' && u.prog < 1) return null;
    const w = u.sieged ? u.def.siege : u.def.w?.[0];
    if (!w) return null;
    return w.vs.includes(e.def?.air ? 'a' : 'g') ? w : null;
  }

  reach(u, w) { return u.blind > this.tick ? Math.max(.5, w.rg * GROWTH.dim) : w.rg; } // spores in the eyes
  valid(u, e) {
    return e && !e.dead && e.kind !== 'n' && this.hostile(u.pl, e.pl) && !e.def.inert && this.sees(u.pl, e) && this.weapon(u, e);
  }

  acquire(u, extra = 0) {
    const w = u.sieged ? u.def.siege : u.def.w?.[0];
    if (!w) return null;
    const R = Math.max(this.reach(u, w), u.kind === 'b' ? 0 : u.sieged ? 0 : this.players[u.pl].wild ? 4 : 7) + extra + u.r;
    let best = null, bs = 1e9;
    for (const e of this.near(u.x, u.y, R, e => !e.def.trap && this.valid(u, e))) {
      let s = this.gap(u, e);
      if (w.min && s < w.min) continue;
      if (e.kind === 'b' && !e.def.w) s += e.uid ? 2 : w.suicide ? 3 : 14; else if (e.def.worker) s += 3;
      if (w.bonus) for (const t in w.bonus) if (has(e.def, t)) s -= 2;
      s += e.hp / 400;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  // Attack e, walking closer if allowed. False when the target is gone.
  engage(u, e, chase = true) {
    const w = this.weapon(u, e);
    if (!w || !this.valid(u, e)) return false;
    const g = this.gap(u, e);
    if (g > this.reach(u, w) || (w.min && g < w.min)) {
      if (!chase || u.sieged || u.kind === 'b' || (w.min && g < w.min)) return false;
      this.go(u, e.x, e.y, .1);
      return true;
    }
    const a = Math.atan2(e.y - u.y, e.x - u.x);
    u.aim = a;
    const ok = u.kind === 'b' || u.sieged || this.face(u, a, 14); // a dug-in tank only turns its turret
    if (u.cd <= 0 && ok) this.fire(u, e, w);
    return true;
  }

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
  }

  launch(u, e, w, k) {
    this.ev('shot', {
      hot: u.hot || 0, mz: w.at, id: u.id, to: e.id, fx: w.fx, x: u.x, y: u.y, tx: e.x, ty: e.y, air: !!u.def.air, tair: !!e.def.air,
      v: w.v || 0,
    });
    const hit = { w, src: u.id, pl: u.pl, mul: k };
    if (w.v) for (let i = 0, n = w.n || 1; i < n; i++) this.proj.push({
      ...hit, id: this.nextId++, x: u.x, y: u.y, x0: u.x, y0: u.y, to: e.id, tx: e.x, ty: e.y, air: !!e.def.air, a0: !!u.def.air, big: u.r,
      wait: i * 3, side: i - (n - 1) / 2,
    });
    else this.land(hit, e, e.x, e.y);
  }

  // The other guns of a super unit look for targets of their own
  battery(u) {
    const T = this.tick, G = u.def.guns, c = (u.guns ||= G.map((_, i) => i * .2)), P = this.players[u.pl];
    G.forEach((w, i) => {
      if (c[i] > 0) { c[i] -= DT * (u.rage > T ? 3 : 1) * P.en.volt; return; }
      if ((T + i * 2) % 5) return;
      const L = this.near(u.x, u.y, w.rg + u.r, e =>
        e.kind !== 'n' && !e.def.inert && !e.def.trap && this.hostile(u.pl, e.pl) && w.vs.includes(e.def.air ? 'a' : 'g')
          && this.sees(u.pl, e) && this.gap(u, e) <= w.rg && !(e.kind === 'b' && !e.def.w && !e.uid));
      const E = L.length
        ? L
        : this.near(u.x, u.y, w.rg + u.r, e =>
          e.kind === 'b' && !e.def.inert && !e.def.trap && this.hostile(u.pl, e.pl) && w.vs.includes('g') && this.sees(u.pl, e)
            && this.gap(u, e) <= w.rg);
      if (!E.length) return;
      const e = E[Math.floor(this.rand() * E.length)];
      c[i] = w.cd * (.9 + this.rand() * .2);
      u.shotAt2 = T;
      this.launch(u, e, w, 1 + .1 * P.up.atk);
    });
  }

  land(p, e, x, y) {
    // where it struck
    const w = p.w;
    p.hx = x;
    p.hy = y;
    if (w.fx === 'flame') this.burn(x, y, .8, 25);
    if (w.spl) for (const t of this.near(x, y, w.spl, t =>
        t.kind !== 'n' && this.hostile(p.pl, t.pl) && !!t.def.air === !!(e ? e.def.air : p.air))) {
      const d = Math.max(0, hyp(t.x - x, t.y - y) - t.r);
      this.hurt(t, p, t === e ? 1 : d < w.spl * .5 ? .75 : .45);
    }
    else if (e && !e.dead) this.hurt(e, p, 1);
  }

  hurt(e, p, k) {
    if (e.dead || e.def.inert) return;
    let d = p.w.dmg;
    if (p.w.bonus) for (const t in p.w.bonus) if (has(e.def, t)) d += p.w.bonus[t];
    d = Math.max(
      1, d * p.mul * k - (e.def.ar + this.players[e.pl].up.arm + (this.players[e.pl].mode === 'endure' && e.kind === 'u' ? MIND.armour : 0))
    );
    this.ev('hurt', { id: e.id, by: p.src, x: p.hx, y: p.hy, d, fx: p.w.fx });
    if (p.w.blind) e.blind = this.tick + p.w.blind * TICK;
    if (p.w.push) {
      const u = this.byId.get(p.src);
      if (u) this.knock(e, u.x, u.y, p.w.push * k);
    }
    this.damage(e, d, p.src, p.pl);
  }

  knock(e, x, y, d) { // thrown away from (x,y)
    if (e.kind !== 'u' || e.def.air || e.sieged || has(e.def, 'massive')) return;
    const a = Math.atan2(e.y - y, e.x - x), k = d * (has(e.def, 'armored') ? .5 : 1) / 5;
    e.fly = { x: Math.cos(a) * k, y: Math.sin(a) * k, n: 5 };
  }

  damage(e, d, src, pl) {
    d *= this.players[e.pl].dmgTaken;
    e.hurtAt = this.tick;
    e.hurtBy = src;
    if (e.brace > this.tick) d *= .5;
    if (e.ward > this.tick) d *= ORBIT.ward;
    e.hp -= d;
    if (e.hp <= 0) this.kill(e, pl);
  }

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
      for (const j of e.q) if (j.up) this.players[e.pl].busy[j.up] = false;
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
  }

  // ---------- one tick ----------
  step() {
    this.tick++;
    const T = this.tick;
    this.grid.clear();
    for (const e of this.list) {
      if (e.kind === 'n') continue;
      const k = Math.floor(e.y / 4) * 1000 + Math.floor(e.x / 4);
      let g = this.grid.get(k);
      if (!g) this.grid.set(k, g = []);
      g.push(e);
      e.px = e.x;
      e.py = e.y;
    }
    if (T % 5 === 1) this.vision();
    if (T % 10 === 0) {
      this.grow();
      if (this.remains.length) this.digest();
      for (const p of this.players) if (p.f === 'r') this.power(p);
    }
    for (const e of this.list) {
      if (e.dead) continue;
      if (e.kind === 'u') this.stepUnit(e); else if (e.kind === 'b') this.stepBuild(e);
    }
    this.separate();
    for (const p of this.proj) {
      if (p.wait > 0) { p.wait--; continue; } // missiles of a salvo leave one after the other
      const e = this.byId.get(p.to);
      if (e && !p.w.min) { p.tx = e.x; p.ty = e.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, L = hyp(dx, dy), s = p.w.v * DT;
      if (L <= s) {
        p.done = 1;
        this.land(p, e && !e.dead && hyp(e.x - p.tx, e.y - p.ty) < 1.5 + e.r ? e : null, p.tx, p.ty);
        this.ev('hit', { fx: p.w.fx, x: p.tx, y: p.ty, air: p.air, spl: p.w.spl });
      } else {
        p.x += dx / L * s;
        p.y += dy / L * s;
      }
    }
    if (this.proj.length) this.proj = this.proj.filter(p => !p.done);
    if (this.drops.length || this.orbit.length) this.fleet();
    if (this.nukes.length) {
      for (const n of this.nukes) if (T >= n.at) this.sunfall(n);
      this.nukes = this.nukes.filter(n => T < n.at);
    }
    if (T % 5 === 0) for (const z of this.zones) if (z.dps && !(z.from > T)) for (const e of this.near(z.x, z.y, z.r, e =>
        (z.all ? has(e.def, 'bio') : this.hostile(z.pl, e.pl)) && !(z.ground && e.def.air))) {
      if (!e.def.inert) this.damage(e, z.dps / 4 * (e.kind === 'b' && !z.ground ? .3 : 1), 0, this.hostile(z.pl, e.pl) ? z.pl : null);
      if (z.slow) e.slow = T + 10;
    }
    if (this.zones.length) this.zones = this.zones.filter(z => z.end > T);
    if (T % 20 === 0) this.count();
    if (this.list.some(e => e.dead)) this.list = this.list.filter(e => !e.dead);
  }

  stepBuild(b) {
    const d = b.def, T = this.tick, p = this.players[b.pl];
    if (b.uid) {
      b.prog += DT * (p.speedup || 1) / b.T;
      b.hp = Math.min(b.hpMax, b.hp + DT / b.T * b.hpMax * .7);
      if (b.prog >= 1) this.hatch(b);
      return;
    }
    if (b.prog < 1) {
      const age = T - b.born;
      if (d.f === 'r' && age === LANDING.shot * TICK) this.impact(b);
      if (d.f === 'e' && age === LANDING.lower * TICK) this.ev('touch', { id: b.id, x: b.x, y: b.y, size: d.size, pl: b.pl });
      const crew = d.f !== 's' || b.crew > T - 3;
      if (crew) {
        const s = DT / d.t;
        b.prog += s;
        b.hp = Math.min(b.hpMax, b.hp + s * b.hpMax * .9);
        if (b.prog >= 1) this.finish(b);
      }
      return;
    }
    if (d.trap) {
      if (!(b.open > T)) {
        const e = this.near(b.x, b.y, d.trap.r, e => e.kind === 'u' && this.hostile(b.pl, e.pl) && !e.def.air && !e.def.inert && !e.leap)[0];
        if (e) this.snap(b, e);
      }
      return;
    }
    // roots in the walls
    if (d.f === 'm') b.hp = Math.min(b.hpMax, b.hp + 1.2 * DT);
    else if (!d.special && T % 10 === 0 && this.creep[this.ci(b.x, b.y)] && this.hostile(b.pl, this.creep[this.ci(b.x, b.y)] - 1)) {
      b.hp -= GROWTH.rot / 2;
      b.rot = T;
      if (b.hp <= 0) { this.kill(b, this.creep[this.ci(b.x, b.y)] - 1); return; }
    }
    if (b.stun > T) return;
    if (b.cd > 0) b.cd -= DT;
    if (d.w) {
      let e = this.get(b.tgt);
      if (!this.valid(b, e) || this.gap(b, e) > this.reach(b, d.w[0])) { e = (T + b.id) % 5 ? null : this.acquire(b); b.tgt = e?.id; }
      if (e) this.engage(b, e, false);
    }
    if (b.loop && !b.q.length && T % 10 === 0) this.train(b.id, b.loop, true); // keep the line running
    const j = b.q[0];
    if (!j) return;
    let pace = (p.speedup || 1) * p.en.volt;
    if (d.line) {
      if (b.run?.u !== j.u) {
        if (b.run) j.T += GRID.retool;
        b.run = { u: j.u, n: 0 };
      }
      pace *= 1 + Math.min(GRID.hot, b.run.n * GRID.warm);
    }
    j.t += DT * pace;
    if (j.t < j.T) return;
    b.q.shift();
    if (j.up) {
      p.up[j.up]++;
      p.busy[j.up] = false;
      this.ev('upgrade', { pl: b.pl, up: j.up, lvl: p.up[j.up] });
    } else {
      if (b.run) b.run.n++;
      this.deliver(b, UNITS[j.u]);
    }
  }

  // Somebody stepped on it
  snap(b, e) {
    const q = b.def.trap, T = this.tick;
    b.shotAt = T;
    this.ev('snap', { id: b.id, to: e.id, x: b.x, y: b.y, def: b.def.id, pl: b.pl });
    for (const o of q.spl ? this.near(b.x, b.y, q.spl, o => this.hostile(b.pl, o.pl) && !o.def.air && !o.def.inert) : [e]) {
      const d = Math.max(1, q.dmg - o.def.ar);
      this.ev('hurt', { id: o.id, by: b.id, x: b.x, y: b.y, d, fx: q.hold ? 'claw' : 'smash' });
      if (!q.hold) this.knock(o, b.x, b.y, 1.4);
      this.damage(o, d, 0, b.pl);
    }
    if (q.hold && !e.dead) {
      e.snare = Math.max(e.snare || 0, T + q.hold * TICK);
      if (!has(e.def, 'massive')) e.held = T + q.hold * TICK;
    }
    if (q.cloud) this.zones.push({
      k: 'pool', x: b.x, y: b.y, r: q.cloud.r, end: T + q.cloud.t * TICK, dps: q.cloud.dps, pl: b.pl, ground: 1, slow: 1,
    });
    if (q.again) b.open = T + q.again * TICK; else this.kill(b, null, true);
  }

  // Robots: a building kit arrives from orbit
  impact(b) {
    this.ev('impact', { id: b.id, x: b.x, y: b.y, size: b.def.size, pl: b.pl });
    for (const e of this.near(b.x, b.y, b.r + LANDING.r, e => e.kind === 'u' && this.hostile(b.pl, e.pl) && !e.def.air && !e.def.inert)) {
      this.ev('hurt', { id: e.id, by: b.id, x: b.x, y: b.y, d: LANDING.hit, fx: 'smash' });
      this.knock(e, b.x, b.y, 2);
      this.damage(e, LANDING.hit, 0, b.pl);
    }
  }

  // The warhead lands. It does not ask whose side anybody is on
  sunfall(n) {
    const A = ABILITIES.sunfall, T = this.tick;
    this.ev('sunfall', { x: n.x, y: n.y, r: n.r, pl: n.pl });
    for (const e of this.near(n.x, n.y, n.r, e => e.kind !== 'n' && !e.def.inert)) {
      const k = Math.max(0, hyp(e.x - n.x, e.y - n.y) - e.r) / n.r,
        d = A.dmg * (k < .3 ? 1 : 1 - (k - .3) * 1.05) * (e.kind === 'b' && !e.uid ? A.wreck : 1);
      this.ev('hurt', { id: e.id, by: 0, x: n.x, y: n.y, d, fx: 'shell' });
      this.knock(e, n.x, n.y, 5);
      this.damage(e, d, 0, this.hostile(n.pl, e.pl) ? n.pl : null);
    }
    this.burn(n.x, n.y, n.r * .9, A.ash);
    this.zones.push({ k: 'fallout', x: n.x, y: n.y, r: n.r * .85, end: T + A.fallout.t * TICK, dps: A.fallout.dps, pl: n.pl, all: 1 });
  }

  // A Spectre held the laser long enough
  rod(u) {
    const m = u.mark, A = ABILITIES.strike;
    u.mark = null;
    this.ev('rod', { x: m.x, y: m.y, r: A.r, pl: u.pl });
    for (const e of this.near(m.x, m.y, A.r, e => e.kind !== 'n' && !e.def.inert && !e.def.air)) {
      const d = A.dmg * (this.hostile(u.pl, e.pl) ? 1 : .5) * (hyp(e.x - m.x, e.y - m.y) < A.r * .55 ? 1 : .65);
      this.ev('hurt', { id: e.id, by: u.id, x: m.x, y: m.y, d, fx: 'smash' });
      this.knock(e, m.x, m.y, 2.4);
      this.damage(e, d, u.id, u.pl);
    }
  }

  deliver(b, d) {
    const r = b.rally, a = r ? Math.atan2(r.y - b.y, r.x - b.x) : 1.2,
      l = [...Array(d.pair || 1).fill(d.id), ...(d.with ? Array(d.with[1]).fill(d.with[0]) : [])];
    l.forEach((id, i) => {
      if (d.f === 'e' && b.def.f === 'e' && !d.worker) {
        const see = r && this.players[b.pl].vis[this.ci(r.x, r.y)],
          q = see ? r : { x: b.x + Math.cos(a) * (b.def.size / 2 + 2.5), y: b.y + Math.sin(a) * (b.def.size / 2 + 2.5) };
        this.drop(id, b.pl, q.x, q.y, { from: b.id, ang: a, to: r && !see ? r : null });
        return;
      }
      const s = b.def.size / 2 + d.r + .3,
        [x, y] = this.freeSpot(b.x + Math.cos(a) * s * 1.2 + i * .5, b.y + Math.sin(a) * s * 1.2),
        u = this.spawn(id, b.pl, x, y, { ang: r ? Math.atan2(r.y - y, r.x - x) : 1.2 });
      u.from = b.id;
      if (r) this.muster(u, r); else if (d.worker) this.resume(u);
    });
    this.ev('trained', { pl: b.pl, def: d.id, id: b.id });
    this.count();
  }

  // Send a new unit to the rally point
  muster(u, r) {
    const n = r.id && this.get(r.id);
    if (n && u.def.worker && (n.kind === 'n' || n.def?.gas)) u.q = [{ t: 'gather', id: n.id }];
    else this.order([u.id], {
      t: u.def.worker || u.def.eat ? 'move' : 'amove', x: r.x + (this.rand() - .5) * 2, y: r.y + (this.rand() - .5) * 2,
    });
  }

  closestOre(u, notBusy, max = 1e9) {
    let best = null, bd = max;
    for (const e of this.list) if (e.kind === 'n' && e.t === 'ore' && !e.dead && !(notBusy && e.busy && e.busy !== u.id)) {
      const d = hyp(e.x - u.x, e.y - u.y) + (e.claims || 0) * .8;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  stepUnit(u) {
    const T = this.tick, d = u.def;
    if (u.die && T >= u.die) { this.kill(u, null, true); return; }
    if (u.move > 0) u.move--;
    if (u.fly) {
      const F = u.fly, x = u.x + F.x, y = u.y + F.y;
      if (!this.blocked(x, y)) { u.x = x; u.y = y; }
      if (!--F.n) { u.fly = null; u.wp = null; }
      return;
    }
    if (u.stun > T) {
      if (u.mark) { u.mark.z.end = 0; u.mark = null; }
      return;
    }
    if (u.mark && T >= u.mark.at) this.rod(u);
    if (u.lift && T >= u.lift) {
      const back = Math.max(ORBIT.stay, (1 - u.hp / u.hpMax) / ORBIT.heal);
      this.orbit.push({
        def: d.id, pl: u.pl, x: u.x, y: u.y, back: T + back * TICK, state: { scale: u.scale, r: u.r, hpMax: u.hpMax, might: u.might },
      });
      this.ev('beam', { x: u.x, y: u.y, pl: u.pl, def: d.id });
      this.kill(u, null, true);
      return;
    }
    if (d.guns && !(u.stun > T)) this.battery(u);
    if (d.aura && T % 5 === 0) for (const e of this.near(u.x, u.y, d.aura, e => e.kind === 'u' && e.pl === u.pl && e.def !== d)) e.ward = T + 7;
    if (u.cd > 0) u.cd -= DT;
    if (d.eat) this.munch(u);
    if (u.fab && T >= u.fab.at) {
      const p = this.players[u.pl], A = UNITS.r_auto;
      u.fab.at = T + 14;
      const kind = u.fab.n % 3 ? 'r_mite' : 'r_auto';
      if (p.sup + A.sup > p.cap || !u.fab.n--) u.fab = null;
      else {
        const [x, y] = this.freeSpot(u.x - Math.cos(u.ang) * (u.r + .7), u.y - Math.sin(u.ang) * (u.r + .7)),
          n = this.spawn(kind, u.pl, x, y, { ang: u.ang });
        n.guard = u.guard;
        n.q = u.q.filter(o => o.t === 'amove').map(o => ({ ...o }));
        this.count();
      }
    }
    if (d.f === 'm' && u.hp < u.hpMax) u.hp = Math.min(u.hpMax, u.hp + (this.creep[this.ci(u.x, u.y)] ? 2.5 : .4) * DT);
    if (u.leap) {
      const L = u.leap;
      L.t += .1;
      const k = Math.min(1, L.t);
      u.x = L.x0 + (L.x - L.x0) * k;
      u.y = L.y0 + (L.y - L.y0) * k;
      u.move = 2;
      if (k >= 1) {
        u.leap = null;
        u.gx = u.x;
        u.gy = u.y;
        u.wp = null;
      }
      return;
    }
    if (u.trample > T && T % 5 === 0) for (const e of this.near(u.x, u.y, u.r + .4, e => this.hostile(u.pl, e.pl) && !e.def.air)) if (!e.def.inert) {
      this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: 14, fx: 'smash' });
      this.damage(e, 9, u.id, u.pl);
    }
    if (u.busy > T) return;
    if (!d.air && this.blocked(u.x, u.y) && T % 3 === 0) {
      const [x, y] = this.freeSpot(u.x, u.y);
      const L = hyp(x - u.x, y - u.y) || 1, s = Math.min(L, .4);
      u.x += (x - u.x) / L * s;
      u.y += (y - u.y) / L * s;
    }
    if (d.heal && this.mend(u)) return;
    const o = u.q[0],
      next = () => {
        this.release(u);
        u.q.shift();
        u.wp = null;
        u.tgt = 0;
        u.best = 0;
        u.gx = u.x;
        u.gy = u.y;
      };
    if (!o) return this.idle(u);
    switch (o.t) {
      case 'move': if (this.go(u, o.x, o.y, .25, o.via) || this.jam(u, o)) next(); break;
      case 'patrol':
      case 'amove': {
        if (this.fight(u)) break;
        if (this.go(u, o.x, o.y, .25, o.via) || this.jam(u, o)) {
          if (o.t === 'patrol') { [o.x, o.y, o.x0, o.y0] = [o.x0, o.y0, o.x, o.y]; u.best = 0; } else next();
        }
        break;
      }
      case 'attack': {
        const e = this.get(o.id);
        if (!e || !this.engage(u, e)) next();
        break;
      }
      case 'follow': {
        const e = this.get(o.id);
        if (!e) next(); else if (!this.fight(u, 0)) this.go(u, e.x, e.y, u.r + e.r + 1);
        break;
      }
      case 'hold': {
        const e = (T + u.id) % 4 ? this.get(u.tgt) : this.acquire(u);
        u.tgt = e?.id;
        if (e) this.engage(u, e, false);
        u.gx = u.x;
        u.gy = u.y;
        break;
      }
      case 'cast': {
        const A = ABILITIES[o.ab];
        if (u.sieged) { next(); break; }
        if (A.each || hyp(o.x - u.x, o.y - u.y) <= A.rg) {
          u.ang = Math.atan2(o.y - u.y, o.x - u.x);
          this.cast(u, o.ab, o.x, o.y);
          u.busy = u.mark ? u.mark.at + 2 : T + 6;
          next();
        } else this.go(u, o.x, o.y, A.rg - .1);
        break;
      }
      case 'gather': this.gather(u, o, next); break;
      case 'salvage': this.salvage(u, o, next); break;
      case 'build': {
        const B = BUILDINGS[o.def], reach = B.size / 2 + u.r + .7, dx = Math.abs(u.x - o.x), dy = Math.abs(u.y - o.y);
        if (Math.max(dx, dy) > reach && !this.jam(u, { x: o.x, y: o.y, size: 9 })) { this.go(u, o.x, o.y, .1); break; }
        if (Math.max(dx, dy) > reach + 2) { next(); break; }
        const bad = this.canPlace(u.pl, o.def, o.x, o.y);
        if (bad || !this.pay(u.pl, B.cost)) {
          if (bad) this.err(u.pl, bad);
          next();
          this.resume(u);
          break;
        }
        const b = this.build(o.def, u.pl, o.x, o.y, false);
        this.ev('place', { id: b.id, pl: u.pl, x: b.x, y: b.y, def: o.def });
        if (d.f === 'm') { this.kill(u, null, true); break; }
        next();
        if (d.f === 's') u.q.unshift({ t: 'repair', id: b.id }); else this.resume(u);
        break;
      }
      case 'repair': {
        const e = this.get(o.id);
        if (!e || (e.kind === 'u' && !has(e.def, 'mech')) || (e.prog >= 1 && e.hp >= e.hpMax) || (e.kind === 'u' && e.hp >= e.hpMax)) {
          next();
          this.resume(u);
          break;
        }
        if (this.gap(u, e) > .5) { this.go(u, e.x, e.y, .1); break; }
        this.face(u, Math.atan2(e.y - u.y, e.x - u.x));
        u.work = T;
        if (e.prog < 1) e.crew = T;
        else if (this.players[u.pl].res[0] > 1) { e.hp = Math.min(e.hpMax, e.hp + 14 * DT); this.players[u.pl].res[0] -= DT * 1.2; }
        break;
      }
      default: next();
    }
  }

  resume(u) {
    if (!u.q.length && u.last && this.get(u.last)) u.q = [{ t: 'gather', id: u.last }];
    else if (!u.q.length && u.def.worker) {
      const o = this.closestOre(u, false, 25);
      if (o) u.q = [{ t: 'gather', id: o.id }];
    }
  }

  // Crowded destination: accept being close once progress stops
  jam(u, o) {
    const D = hyp(o.x - u.x, o.y - u.y);
    if (!u.best || D < u.best - .25) {
      u.best = D;
      u.bestAt = this.tick;
      return false;
    }
    const wait = this.tick - u.bestAt;
    return (wait > 14 && D < 1 + Math.sqrt(o.size || 1) * u.r * 1.3) || (wait > 240 && D < 9);
  }

  fight(u, extra = 1.5) {
    let e = this.get(u.tgt);
    if (!this.valid(u, e) || (this.tick + u.id) % 8 === 0) {
      if ((this.tick + u.id) % 4 === 0) {
        e = this.acquire(u, extra);
        u.tgt = e?.id;
      } else if (!this.valid(u, e)) e = null;
    }
    return e ? this.engage(u, e) : false;
  }

  idle(u) {
    if (u.def.worker) {
      const e = this.get(u.hurtBy);
      if (e && this.tick - u.hurtAt < 40 && this.gap(u, e) < 2) this.engage(u, e);
      return;
    }
    if (this.fight(u, .5)) return;
    if (u.def.eat && u.def.sup < 5 && this.graze(u)) return;
    const by = this.tick - u.hurtAt < 30 && this.get(u.hurtBy);
    if (by && !u.sieged && this.valid(u, by)) { this.engage(u, by); return; }
    if (!u.sieged && hyp(u.x - u.gx, u.y - u.gy) > 2.5) {
      if (this.go(u, u.gx, u.gy, 1) || this.jam(u, { x: u.gx, y: u.gy, size: 20 })) {
        u.gx = u.x;
        u.gy = u.y;
        u.best = 0;
      }
    }
  }

  mend(u) {
    const H = u.def.heal, T = this.tick;
    let e = this.get(u.mendId);
    if (!e || e.hp >= e.hpMax || this.gap(u, e) > H.rg + 4 || T % 10 === 0) {
      e = this.near(u.x, u.y, H.rg + 4, e => e.kind === 'u' && e.pl === u.pl && e !== u && e.hp < e.hpMax && !e.def.heal).sort(
        (a, b) => a.hp / a.hpMax - b.hp / b.hpMax
      )[0];
      u.mendId = e?.id;
    }
    if (!e || u.q[0]?.t === 'move') { u.mendId = 0; return false; }
    if (this.gap(u, e) > H.rg) this.go(u, e.x, e.y);
    else {
      this.face(u, Math.atan2(e.y - u.y, e.x - u.x));
      e.hp = Math.min(e.hpMax, e.hp + H.rate * DT);
      u.work = T;
      if (T % 6 === 0) this.ev('heal', { id: u.id, to: e.id });
    }
    u.gx = u.x;
    u.gy = u.y;
    return true;
  }

  gather(u, o, next) {
    const p = this.players[u.pl];
    if (u.load) {
      let hq = null, bd = 1e9;
      for (const e of this.list) if (e.kind === 'b' && e.pl === u.pl && e.def.hq && e.prog >= 1 && !e.dead) {
        const D = hyp(e.x - u.x, e.y - u.y);
        if (D < bd) { bd = D; hq = e; }
      }
      if (!hq) return;
      if (this.gap(u, hq) > .35) { this.go(u, hq.x, hq.y, .1); return; }
      const amt = u.load[1] * p.income;
      p.res[u.load[0]] += amt;
      p.stats.mined += amt;
      u.load = null;
      return;
    }
    let n = this.get(o.node || o.id);
    const gas = n?.def?.gas; // an extractor
    if (gas) {
      if (n.pl !== u.pl || n.prog < 1) {
        if (n.pl !== u.pl) next();
        return;
      }
    } else if (!n || n.t !== 'ore') {
      n = this.closestOre(u, true, 14) || this.closestOre(u, false, 30);
      if (!n) { next(); return; }
      o.id = o.node = n.id;
    }
    u.last = o.id;
    if (this.gap(u, n) > .3) { this.go(u, n.x, n.y, .1); return; }
    if (n.busy && n.busy !== u.id && this.get(n.busy)) {
      if (!gas && (this.tick + u.id) % 15 === 0) {
        const m = this.closestOre(u, true, 9);
        if (m) o.node = m.id;
      }
      return;
    }
    n.busy = u.id;
    u.work = this.tick;
    u.mine = (u.mine || 0) + DT;
    this.face(u, Math.atan2(n.y - u.y, n.x - u.x));
    if (u.mine < (gas ? 1.3 : 2)) return;
    u.mine = 0;
    n.busy = 0;
    const src = gas ? this.byId.get(n.node) : n, amt = gas ? (src?.amt > 0 ? 4 : 1) : Math.min(5, n.amt);
    if (src) src.amt -= amt;
    u.load = [gas ? 1 : 0, amt];
    if (!gas && n.amt <= 0) {
      n.dead = true;
      this.byId.delete(n.id);
      this.occ[this.ci(n.x, n.y)] = 0;
      this.ver++;
      this.fields.clear();
      this.ev('mined', { id: n.id });
    }
  }

  separate() {
    const ghost = u => u.def.worker && u.q[0]?.t === 'gather',
      P = [], T = this.tick,
      heavy = a => (a.sieged || a.brace > T || a.q[0]?.t === 'hold' ? 50 : 1) * a.r * a.r * (a.move ? 1 : 1.5);
    for (const u of this.list) if (u.kind === 'u' && !u.dead && !ghost(u)) for (const e of this.near(u.x, u.y, u.r + .15, e =>
        e.kind === 'u' && e.id > u.id && !!e.def.air === !!u.def.air && !ghost(e)))
      P.push([u, e, heavy(u), heavy(e)]);
    for (let it = 0; it < 3; it++) for (const [u, e, wu, we] of P) {
      let dx = e.x - u.x, dy = e.y - u.y, d = hyp(dx, dy);
      const o = u.r + e.r - d;
      if (o <= .01) continue;
      if (d < .01) {
        dx = this.rand() - .5;
        dy = this.rand() - .5;
        d = hyp(dx, dy) || 1;
      }
      const s = Math.min(o, .3) * .4;
      for (const [a, k, sg] of [[u, we / (wu + we), -1], [e, wu / (wu + we), 1]]) {
        const x = a.x + dx / d * s * k * sg, y = a.y + dy / d * s * k * sg;
        if (a.def.air ? this.inside(x, y) : !this.blocked(x, y)) { a.x = x; a.y = y; }
      }
    }
  }

  vision() {
    const N = this.N;
    for (const p of this.players) p.vis.fill(0);
    for (const e of this.list) {
      if (e.dead || e.pl < 0) continue;
      const R = e.prog < 1 ? 3 : e.def.si, h = e.def.air ? 99 : this.h(e.x, e.y) + LV * .6, ally = this.players[e.pl].ally;
      const x0 = Math.max(0, Math.floor(e.x - R)), x1 = Math.min(N - 1, Math.floor(e.x + R)),
        y0 = Math.max(0, Math.floor(e.y - R)), y1 = Math.min(N - 1, Math.floor(e.y + R));
      for (const p of this.players) if (p.ally === ally) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x + .5 - e.x, dy = y + .5 - e.y;
        if (dx * dx + dy * dy <= R * R && this.map.H[y * (N + 1) + x] <= h) { p.vis[y * N + x] = 1; p.seen[y * N + x] = 1; }
      }
    }
    for (const e of this.list) if (e.kind === 'b' && !e.def.trap) for (const p of this.players) if (p.vis[this.ci(e.x, e.y)]) (e.spot ||= {})[p.id] = 1;
    for (const e of this.list) if (!e.dead && e.kind !== 'n' && this.hidden(e)) {
      e.known = null;
      for (const o of this.near(e.x, e.y, HIDE.tower, o =>
          this.hostile(o.pl, e.pl) && !o.def.trap
            && (o.kind === 'b' ? o.def.w && o.prog >= 1 : hyp(o.x - e.x, o.y - e.y) < HIDE.near + o.r))) for (const p of this.players) if (p.ally === this.players[o.pl].ally) (e.known ||= {})[p.id] = 1;
    }
  }

  grow() { // the overgrowth spreads, withers, and grows bushes; burnt ground stays bare
    const N = this.N, T = this.tick, src = this.list.filter(e => e.kind === 'b' && e.def.creep && !e.dead && e.prog >= 1);
    let changed = this.creepDirty;
    if (T % 200 === 0) for (const e of this.list) if (e.kind === 'b' && e.def.f === 'r' && !e.dead) this.burn(e.x, e.y, e.r + 1.7, 12);
    for (const b of src) if (b.cr < b.def.creep) { b.cr = Math.min(b.def.creep, b.cr + .35); changed = true; }
    if (src.length && T % 100 === 0 && this.scars > T - 200) changed = true; // ash turns back into soil
    for (let i = 0; i < 9 && src.length; i++) {
      const x = 1 + Math.floor(this.rand() * (N - 2)), y = 1 + Math.floor(this.rand() * (N - 2)), c = y * N + x;
      if (!this.creep[c] || this.flora[c] || this.occ[c]) continue;
      let n = 0;
      for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) n += this.flora[(y + j) * N + x + k] ? 1 : 0;
      if (n < 25 * GROWTH.bush) { this.flora[c] = 1; this.floraVer++; }
    }
    const sig = src.map(b => b.id).join();
    if (!changed && sig === this.creepSig) return;
    this.creepSig = sig;
    this.creepDirty = 0;
    this.creep.fill(0);
    this.creepVer++;
    for (const p of this.players) p.land = 0;
    for (const b of src) for (let y = Math.max(0, Math.floor(b.y - b.cr)); y < Math.min(N, b.y + b.cr); y++) for (let x = Math.max(0, Math.floor(b.x - b.cr)); x < Math.min(N, b.x + b.cr); x++) {
      const c = y * N + x, d = hyp(x + .5 - b.x, y + .5 - b.y), wob = Math.sin(x * 1.7 + y * 2.3) * .7;
      if (d < b.cr + wob && !this.creep[c] && !this.map.cliff[c] && this.ash[c] <= T) {
        this.creep[c] = b.pl + 1;
        this.players[b.pl].land++;
      }
    }
  }
}
