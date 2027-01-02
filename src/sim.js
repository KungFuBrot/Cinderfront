// The whole game state and its rules. Fixed 20 ticks per second, deterministic, no DOM and no Three.js.
// The renderer, the UI, the AI and the tests all talk to it through the same command methods.
// The class Sim is spread over several files: this one holds the state, creation and the tick.
import {
  FACTIONS, DEF, BUILDINGS, needs, HIDE, UNITS, TICK, ABILITIES, GRID, MAX_SUPPLY, DT, LANDING, GROWTH, ORBIT, ROMAN, STUDY, bill
} from './data.js';
import { rng, heightAt, LV } from './map.js';
import { factions } from './sim/factions.js';
import { paths } from './sim/paths.js';
import { orders } from './sim/orders.js';
import { combat } from './sim/combat.js';
import { tiers } from './sim/tiers.js';
import { posts } from './sim/posts.js';
import { aloft } from './sim/aloft.js';
import { hyp, has } from './sim/shared.js';

// Every entity carries the same fields in the same order: engines read such objects several times faster
const U = undefined,
  blank = () => ({
    id: 0, kind: U, def: U, dead: U, pl: -1, x: 0, y: 0, px: 0, py: 0, r: 0, ang: 0, scale: 1, hp: U, hpMax: U, q: U, cd: 0, ab: U, born: 0,
    shotAt: -99, hurtAt: -999, hurtBy: 0, move: 0, prog: U, rally: U, cr: 0, sel: U, spot: U, busy: 0, tgt: 0, aim: U, work: U,
    // everybody
    t: U, amt: U, max: U, cover: U, node: U, uid: U, T: U, home: U, crew: U, run: U, loop: U, rot: U,
    // resources, buildings, pods
    gx: 0, gy: 0, die: 0, wp: U, wpx: U, wpy: U, best: 0, bestAt: 0, mine: 0, load: U, last: U, from: U, guard: U, stim: U, slow: U,
    snare: U, dash: U, trample: U, brace: U, blind: U, leap: U, fly: U, sieged: U, siegeAt: U, veil: U, known: U, mark: U, lend: U, held: U,
    jump: U, open: U,
    arm: U, charge: 0, yaw: U, v: 0, vx: 0, vy: 0, went: 0, z: LV, slope: 0, claim: 0, doom: 0, own: U, by: U, cap: 0, raid: 0, shots: 0,
    mendId: U, inside: U, ward: 0, stun: 0, lift: 0, guns: U, rage: 0, dodge: 0, away: 0, salvo: -99, post: -99,
    // units
    guest: U, shield: 0, tier: 0, kit: 0, whirl: 0,
    fed: U, stage: U, might: U, line: U, hot: U, hotId: U, food: U, fast: 0, eatAt: 0, ate: U, starved: U,
  });

export class Sim {
  constructor(map, players, seed = 1) {
    Object.assign(this, {
      map, N: map.N, tick: 0, nextId: 1, rand: rng(seed), list: [], byId: new Map(), proj: [], shards: [], zones: [], remains: [], drops: [], orbit: [],
      nukes: [], events: [], log: null, over: null, due: [], patches: [], posts: [],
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
      id: i, f: p.faction, ally: p.ally ?? i, name: p.name || FACTIONS[p.faction].name, res: [...bill(p.faction, p.res || [200, 0])],
      income: p.income || 1,
      up: { atk: 0, arm: 0 }, busy: {}, know: {}, sup: 0, cap: 0, have: {}, vis: new Uint8Array(n2), seen: new Uint8Array(n2),
      wild: !!p.wild, free: !!p.free, watch: !!p.watch, dev: !!p.dev, open: !!p.open, rich: !!p.rich, still: false, undying: false, land: 0,
      en: { make: 0, need: 0, eat: 0, got: 0, room: 0, volt: 1 },
      mode: '', tier: 1, start: p.tier || 1, ready: {},
      stats: { kills: 0, lost: 0, mined: 0, fed: 0 }, dmgTaken: p.dmgTaken || 1,
    }));
    // What a side knows from the start: everything (know), or whatever belongs to the tiers it has already left behind
    players.forEach((p, i) => {
      for (const l of Object.values(STUDY[p.faction])) if (p.know || l.tier < (p.tier || 1)) this.players[i].know[l.ab] = true;
    });
    for (const n of map.nodes) {
      const e = this.add({ kind: 'n', t: n.t, x: n.x, y: n.y, px: n.x, py: n.y, amt: n.amt, max: n.amt, pl: -1, r: .6, busy: 0 });
      this.occ[this.ci(n.x, n.y)] = e.id;
    }
    for (const p of map.posts || []) this.post(p.id, p.x, p.y);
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
  lacks(pl, d) { // name of the first building that is missing, or of the tier
    const b = needs(d).find(i => !this.has(pl, i));
    return b
      ? BUILDINGS[b].n
      : this.players[pl].tier < d.tier ? `${BUILDINGS[FACTIONS[this.players[pl].f].hq].n} ${ROMAN[d.tier]}`
      : undefined;
  }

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
    const def = DEF[id];
    if (!def.air && this.blocked(x, y)) [x, y] = this.freeSpot(x, y);
    const u = this.add({
      kind: 'u', def, pl, x, y, px: x, py: y, ang: opt.ang ?? 0, r: def.r * (opt.scale || 1), scale: opt.scale || 1, hpMax: def.hp,
      q: [], cd: 0, ab: {}, gx: x, gy: y, born: this.tick, shotAt: -99, hurtAt: -999, move: 0,
      die: def.life ? this.tick + def.life * TICK : 0, z: this.h(x, y),
    });
    u.hp = u.hpMax;
    // whoever comes in pieces needs a moment. Not at the start of a match, when everybody already stands there
    if (def.kit && this.tick > 0) u.kit = u.busy = this.tick + def.kit * TICK;
    this.ev('spawn', { id: u.id, x, y, pl, def: id });
    return u;
  }

  build(id, pl, x, y, done = true) {
    const def = BUILDINGS[id];
    const b = this.add({
      kind: 'b', def, pl, x, y, px: x, py: y, r: def.r, ang: 0, scale: 1, hpMax: def.hp, hp: done ? def.hp : def.hp * .1,
      prog: done ? 1 : 0, q: [], cd: 0, ab: {}, shotAt: -99, hurtAt: -999, born: this.tick, rally: null, cr: 0, move: 0,
      z: this.h(x, y),
    });
    if (def.hold) b.inside = [];
    if (!def.pod && !def.trap) this.stamp(x, y, def.size, b.id);
    if (done) {
      this.finish(b, true);
      if (def.creep) b.cr = def.creep * .8;
    }
    return b;
  }

  finish(b, quiet) {
    b.prog = 1;
    if (b.def.hq && !b.tier) {
      b.tier = 1;
      if (quiet) this.setTier(b, this.players[b.pl].start);
    }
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
    if (p.f !== 's') p.res[1] = Math.max(p.res[1], GRID.start);
    return hq;
  }

  count() {
    for (const p of this.players) {
      p.have = {};
      p.cap = 0;
      p.sup = 0;
      p.tier = p.start;
    }
    for (const e of this.list) {
      if (e.dead || e.pl < 0) continue;
      const p = this.players[e.pl];
      if (e.kind === 'b') {
        if (e.prog >= 1) {
          p.have[e.def.id] = (p.have[e.def.id] || 0) + 1;
          p.cap += e.def.sup || 0;
          p.tier = Math.max(p.tier, e.tier || 0);
        }
        if (e.uid) p.sup += DEF[e.uid].sup * (DEF[e.uid].pair || 1);
        for (const j of e.q) if (j.u) p.sup += DEF[j.u].sup * (DEF[j.u].pair || 1);
        for (const u of e.inside || []) if (!u.guest) p.sup += u.def.sup;
      } else if (e.def.house) { // in the air it is still what it was
        p.have[e.def.house] = (p.have[e.def.house] || 0) + 1;
        p.cap += DEF[e.def.house].sup || 0;
        p.tier = Math.max(p.tier, e.tier || 0);
      } else if (!e.guest) p.sup += e.def.sup;
    }
    for (const d of [...this.drops, ...this.orbit]) this.players[d.pl].sup += UNITS[d.def].sup; // on their way, or up there
    for (const p of this.players) p.cap = p.open ? 999 : p.f !== 's' ? MAX_SUPPLY : Math.min(MAX_SUPPLY, p.cap);
  }

  // ---------- one tick ----------
  step() {
    this.purse();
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
    if (T % 4 === 0) this.claims();
    if (T % 10 === 0) {
      this.grow();
      if (this.remains.length) this.digest();
      for (const p of this.players) if (p.f !== 's') this.power(p);
    }
    for (const e of this.list) {
      if (e.dead) continue;
      if (e.lit && T % 5 === 0) {
        this.smoulder(e);
        if (e.dead) continue;
      }
      if (e.kind === 'u') {
        this.stepUnit(e);
        if (e.v > 0 && e.went !== T) this.coast(e);
        if (e.yaw !== undefined && T - e.shotAt > 30 && !e.sieged) this.swivel(e, e.ang, 1.6); // nobody left to aim at
      } else if (e.kind === 'b') this.stepBuild(e);
    }
    this.separate();
    for (const p of this.proj) {
      if (p.wait > 0) { p.wait--; continue; } // missiles of a salvo leave one after the other
      const e = this.byId.get(p.to);
      if (e && !p.w.min) { p.tx = e.x; p.ty = e.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, L = hyp(dx, dy), s = p.w.v * DT;
      if (L <= s) {
        p.done = 1;
        if (e) e.doom = Math.max(0, e.doom - p.cut);
        this.land(p, e && !e.dead && hyp(e.x - p.tx, e.y - p.ty) < 1.5 + e.r ? e : null, p.tx, p.ty);
        this.ev('hit', { fx: p.w.fx, x: p.tx, y: p.ty, air: p.air, spl: p.w.spl });
        if (p.w.bomb && !p.air) this.shed(p);
      } else {
        p.x += dx / L * s;
        p.y += dy / L * s;
      }
    }
    if (this.proj.length) this.proj = this.proj.filter(p => !p.done);
    if (this.shards.length) this.proj.push(...this.shards.splice(0));
    if (this.drops.length || this.orbit.length) this.fleet();
    this.favours();
    if (this.posts.length) this.outposts();
    if (this.nukes.length) {
      for (const n of this.nukes) if (T >= n.at) this.sunfall(n);
      this.nukes = this.nukes.filter(n => T < n.at);
    }
    if (T % 5 === 0) for (const z of this.zones) if ((z.dps || z.lit) && !(z.from > T)) for (const e of this.near(z.x, z.y, z.r, e =>
        (z.all ? has(e.def, 'bio') : this.hostile(z.pl, e.pl) || (z.sip && has(e.def, 'bio'))) && !(z.ground && e.def.air))) {
      if (z.lit) this.ignite(e, z.lit, z.pl);
      else if (z.sip) this.drink(z, e);
      else if (!e.def.inert) this.damage(e, z.dps / 4 * (e.kind === 'b' && !z.ground ? .3 : 1), 0, this.hostile(z.pl, e.pl) ? z.pl : null);
      if (z.slow) e.slow = T + 10;
    }
    if (this.zones.length) this.zones = this.zones.filter(z => z.end > T);
    if (T % 20 === 0) this.count();
    if (this.list.some(e => e.dead)) this.list = this.list.filter(e => !e.dead);
  }

  // Developer mode: whoever tries things out does not want to wait or to save up
  haste(p) { return p.dev ? 30 : 1; }
  purse() { for (const p of this.players) if (p.dev || p.open || p.rich) p.res[0] = p.res[1] = 9999; }

  stepBuild(b) {
    const d = b.def, T = this.tick, p = this.players[b.pl];
    if (b.uid) {
      b.prog += DT * this.haste(p) / b.T;
      b.hp = Math.min(b.hpMax, b.hp + DT * this.haste(p) / b.T * b.hpMax * .7);
      if (b.prog >= 1) this.hatch(b);
      return;
    }
    if (b.prog < 1) {
      const age = T - b.born;
      if (d.f === 'r' && age === LANDING.shot * TICK) this.impact(b);
      if (d.f === 'e' && age === LANDING.lower * TICK) this.ev('touch', { id: b.id, x: b.x, y: b.y, size: d.size, pl: b.pl });
      const crew = d.f !== 's' || b.crew > T - 3;
      if (crew) {
        const s = DT * this.haste(p) / d.t;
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
    if (b.stun > T || p.still) return;
    if (b.cd > 0) b.cd -= DT;
    if (d.hold) this.garrison(b);
    if (d.w) {
      let e = this.get(b.tgt);
      if (!this.valid(b, e) || this.gap(b, e) > this.reach(b, d.w[0])) { e = (T + b.id) % 5 ? null : this.acquire(b); b.tgt = e?.id; }
      if (e) this.engage(b, e, false); else if (b.charge > 0) b.charge = Math.max(0, b.charge - DT * .4); // the current seeps away again
    }
    if (b.loop && !b.q.length && T % 10 === 0) this.train(b.id, b.loop, true); // keep the line running
    const j = b.q[0];
    if (!j) return;
    let pace = this.haste(p) * p.en.volt;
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
    if (j.tier) this.raised(b, j.tier);
    else if (j.up) {
      p.up[j.up]++;
      p.busy[j.up] = false;
      this.ev('upgrade', { pl: b.pl, up: j.up, lvl: p.up[j.up] });
    } else if (j.ab) {
      p.know[j.ab] = true;
      p.busy[j.ab] = false;
      this.ev('learned', { pl: b.pl, ab: j.ab });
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

  // The great gun of the flagship has gathered enough light. It burns for some seconds and follows its victim
  dawn(u, m) {
    const A = ABILITIES.dawn, t = this.byId.get(m.to), T = this.tick;
    if (!m.end) {
      m.end = T + A.last * TICK;
      this.ev('dawn', { id: u.id, x0: u.x, y0: u.y, x: m.x, y: m.y, r: A.r, tair: !!m.air, pl: u.pl });
    }
    if (T >= m.end) { u.mark = null; return; }
    if ((m.end - T) % 5) return;
    for (const e of this.near(m.x, m.y, A.r, e => e.kind !== 'n' && !e.def.inert && this.hostile(u.pl, e.pl) && !!e.def.air === !!m.air)) {
      const d = A.dmg * (e === t ? 1 : .35) * 5 / (A.last * TICK);
      this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d, fx: 'nova' });
      this.damage(e, d, u.id, u.pl);
    }
  }
  // Lancers with their beams joined: whoever still stands and lends its light counts, and every one more makes all of them stronger
  united(u, m) {
    const A = ABILITIES.unite, t = this.byId.get(m.to), l = m.crew.map(i => this.byId.get(i)).filter(q => q && !q.dead && q.lend?.to === u.id),
      n = 1 + l.length, D = A.dmg * n * (1 + A.gain * (n - 1));
    u.mark = null;
    u.shotAt = this.tick;
    u.shots++;
    u.cd = u.def.w[0].cd;
    for (const q of l) q.lend = null;
    this.ev('unite', { id: u.id, x0: u.x, y0: u.y, x: m.x, y: m.y, r: A.r, size: n, pl: u.pl });
    for (const e of this.near(m.x, m.y, A.r, e => e.kind !== 'n' && !e.def.inert && !e.def.air && this.hostile(u.pl, e.pl))) {
      const d = D * (e === t ? 1 : .35);
      this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d, fx: 'nova' });
      this.damage(e, d, u.id, u.pl);
    }
  }
  // A Spectre held the laser long enough
  rod(u) {
    const m = u.mark, A = ABILITIES.strike;
    if (m.crew) return this.united(u, m);
    if (m.to) return this.dawn(u, m);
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
      if (d.f === 'e' && b.def.f === 'e' && !d.worker && !b.def.cradle) {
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
    if (n && u.def.worker && n.kind === 'n') u.q = [{ t: 'gather', id: n.id }];
    else if (n?.def?.hold && u.def.foot) u.q = [{ t: 'enter', id: n.id }];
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
      u.lend = null;
      return;
    }
    if (this.players[u.pl].still) return;
    if (u.lend && T > u.lend.at) u.lend = null;
    if (u.mark) {
      const e = u.mark.to && this.byId.get(u.mark.to);
      if (e) {
        // once the great gun burns, its beam has to travel
        const m = u.mark, X = e.x - m.x, Y = e.y - m.y, L = hyp(X, Y), s = m.end ? Math.min(1, ABILITIES.dawn.speed * DT / Math.max(.01, L)) : 1;
        m.x += X * s;
        m.y += Y * s;
        m.air = !!e.def.air;
      }
      if (T >= u.mark.at) this.rod(u);
    }
    if (u.lift && T >= u.lift) {
      const back = Math.max(ORBIT.stay, (1 - u.hp / u.hpMax) / ORBIT.heal);
      this.orbit.push({
        def: d.base || d.id, pl: u.pl, x: u.x, y: u.y, back: T + back * TICK, state: { scale: u.scale, r: u.r, hpMax: u.hpMax, might: u.might },
      });
      this.ev('beam', { x: u.x, y: u.y, pl: u.pl, def: d.id });
      this.kill(u, null, true);
      return;
    }
    if (u.jump && T >= u.jump.at) this.leapt(u);
    if (d.guns && !(u.stun > T)) this.battery(u);
    if (d.aura && T % 5 === 0) for (const e of this.near(u.x, u.y, d.aura, e => e.kind === 'u' && e.pl === u.pl && e.def !== d)) e.ward = T + 7;
    if (u.cd > 0) u.cd -= DT;
    if (d.eat) this.munch(u);
    if (d.f === 'm' && u.hp < u.hpMax) u.hp = Math.min(u.hpMax, u.hp + (this.creep[this.ci(u.x, u.y)] ? 3 : .5) * DT);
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
    if (u.whirl > T && T % 5 === 0) for (const e of this.near(u.x, u.y, ABILITIES.dance.r, e => this.hostile(u.pl, e.pl) && !e.def.air && !e.def.inert)) {
      this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: 11, fx: 'claw' });
      this.damage(e, ABILITIES.dance.dps / 4, u.id, u.pl);
    }
    if (u.trample > T && T % 5 === 0)
      for (const e of this.near(u.x, u.y, u.r + .4, e => this.hostile(u.pl, e.pl) && !e.def.air)) if (!e.def.inert) {
        this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: 14, fx: 'smash' });
        this.damage(e, 15, u.id, u.pl);
      }
    if (u.busy > T || d.house && !u.q.length) return;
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
        if (this.fight(u) || T - u.salvo < 40) break; // nothing for the main gun, but the side guns are busy: stay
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
        const A = ABILITIES[o.ab], rg = A.rg + Math.max(0, u.r - .8); // a giant reaches further than its middle
        if (u.sieged) { next(); break; }
        if (A.each || hyp(o.x - u.x, o.y - u.y) <= rg) {
          u.ang = Math.atan2(o.y - u.y, o.x - u.x);
          this.cast(u, o.ab, o.x, o.y);
          u.busy = u.mark ? u.mark.at + 2 + (o.ab === 'dawn' ? A.last * TICK : 0) : u.jump ? u.jump.at + 6 : T + 6;
          next();
        } else this.go(u, o.x, o.y, rg - .1);
        break;
      }
      case 'land': if (this.setDown(u, o)) next(); break;
      case 'enter': {
        const e = this.get(o.id);
        if (!e?.inside || e.pl !== u.pl || e.prog < 1 || e.inside.length >= e.def.hold) { next(); break; }
        if (this.gap(u, e) > .5) this.go(u, e.x, e.y, .1); else this.board(e, u);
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
        else if (this.players[u.pl].res[0] > 1) { e.hp = Math.min(e.hpMax, e.hp + 20 * DT); this.players[u.pl].res[0] -= DT * 1.2; }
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
    const lost = !this.valid(u, e);
    // whoever has just lost a target looks for the next one at once, instead of walking on
    if (lost ? u.tgt || (this.tick + u.id) % 4 === 0 : (this.tick + u.id) % 8 === 0) {
      e = this.acquire(u, extra);
      u.tgt = e?.id;
    } else if (lost) e = null;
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
      p.res[0] += amt;
      p.stats.mined += amt;
      u.load = null;
      return;
    }
    let n = this.get(o.node || o.id);
    if (!n || n.t !== 'ore') {
      n = this.closestOre(u, true, 14) || this.closestOre(u, false, 30);
      if (!n) { next(); return; }
      o.id = o.node = n.id;
    }
    u.last = o.id;
    if (this.gap(u, n) > .3) { this.go(u, n.x, n.y, .1); return; }
    if (n.busy && n.busy !== u.id && this.get(n.busy)) {
      if ((this.tick + u.id) % 15 === 0) {
        const m = this.closestOre(u, true, 9);
        if (m) o.node = m.id;
      }
      return;
    }
    n.busy = u.id;
    u.work = this.tick;
    u.mine = (u.mine || 0) + DT;
    this.face(u, Math.atan2(n.y - u.y, n.x - u.x));
    if (u.mine < 2) return;
    u.mine = 0;
    n.busy = 0;
    const amt = Math.min(5, n.amt);
    n.amt -= amt;
    u.load = [0, amt];
    if (n.amt <= 0) {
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
      // shooters who have a target in reach keep their distance: those behind may push them aside, but not forward
      posted = a => a.post >= T - 1,
      heavy = a => (a.sieged || a.brace > T || a.q[0]?.t === 'hold' ? 50 : posted(a) ? 3 : 1) * a.r * a.r * (a.move ? 1 : 1.5);
    for (const u of this.list) if (u.kind === 'u' && !u.dead && !ghost(u)) for (const e of this.near(u.x, u.y, u.r + .15, e =>
        e.kind === 'u' && e.id > u.id && !ghost(e))) {
      if (!!e.def.air === !!u.def.air) P.push([u, e, heavy(u), heavy(e)]);
      // giants do not hang inside each other either: whoever flies makes room, unless it only passes over
      else if (u.r > .9 && e.r > .9 && u.r + e.r > 2.6) {
        const over = (u.def.air ? u : e).q[0]?.t;
        if (over !== 'cast' && over !== 'move') P.push(u.def.air ? [u, e, 0, 1] : [u, e, 1, 0]);
      }
    }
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
        let X = dx / d * s * k * sg, Y = dy / d * s * k * sg;
        if (posted(a)) {
          const c = Math.cos(a.aim), n = Math.sin(a.aim), f = Math.max(0, X * c + Y * n);
          X -= f * c;
          Y -= f * n;
        }
        const x = a.x + X, y = a.y + Y;
        if (a.def.air ? this.inside(x, y) : !this.blocked(x, y)) { a.x = x; a.y = y; }
      }
    }
  }

  vision() {
    const N = this.N;
    for (const p of this.players) {
      p.vis.fill(p.watch || p.open ? 1 : 0);
      if (p.watch || p.open) p.seen.fill(1);
    }
    for (const e of this.list) {
      if (e.dead || e.pl < 0) continue;
      e.z = this.h(e.x, e.y);
      this.look(e, e.pl, e.prog < 1 ? 3 : e.def.si, e.def.air ? 99 : e.z + LV * .6);
    }
    for (const e of this.posts) if (e.own >= 0) this.look(e, e.own, e.def.si, e.def.id === 'x_mast' ? 99 : e.z + LV * .6);
    for (const e of this.list)
      if (e.kind === 'b' && !e.def.trap) for (const p of this.players) if (p.vis[this.ci(e.x, e.y)]) (e.spot ||= {})[p.id] = 1;
    for (const e of this.list) if (!e.dead && e.kind !== 'n' && this.hidden(e)) {
      e.known = null;
      const sees = o => (o.kind === 'b' ? o.def.w && o.prog >= 1 : hyp(o.x - e.x, o.y - e.y) < (o.def.nose || HIDE.near) + o.r);
      for (const o of this.near(e.x, e.y, HIDE.tower, o => this.hostile(o.pl, e.pl) && !o.def.trap && sees(o)))
        for (const p of this.players) if (p.ally === this.players[o.pl].ally) (e.known ||= {})[p.id] = 1;
    }
  }

  // What the side of a player sees from a place: everything within R that is not higher than h
  look(e, pl, R, h) {
    const N = this.N, ally = this.players[pl].ally, x0 = Math.max(0, Math.floor(e.x - R)),
      x1 = Math.min(N - 1, Math.floor(e.x + R)), y0 = Math.max(0, Math.floor(e.y - R)),
      y1 = Math.min(N - 1, Math.floor(e.y + R));
    for (const p of this.players) if (p.ally === ally) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + .5 - e.x, dy = y + .5 - e.y;
      if (dx * dx + dy * dy <= R * R && this.map.H[y * (N + 1) + x] <= h) { p.vis[y * N + x] = 1; p.seen[y * N + x] = 1; }
    }
  }

  grow() { // the overgrowth spreads, withers, and grows bushes; burnt ground stays bare
    const N = this.N, T = this.tick, houses = this.list.filter(e => e.kind === 'b' && e.def.creep && !e.dead && e.prog >= 1);
    this.patches = this.patches.filter(q => q.end > T);
    const src = [...houses, ...this.patches];
    let changed = this.creepDirty;
    if (T % 200 === 0) for (const e of this.list) if (e.kind === 'b' && e.def.f === 'r' && !e.dead) this.burn(e.x, e.y, e.r + 1.7, 12);
    for (const b of houses) if (b.cr < b.def.creep) { b.cr = Math.min(b.def.creep, b.cr + .35); changed = true; }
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
    for (const b of src) for (let y = Math.max(0, Math.floor(b.y - b.cr)); y < Math.min(N, b.y + b.cr); y++)
      for (let x = Math.max(0, Math.floor(b.x - b.cr)); x < Math.min(N, b.x + b.cr); x++) {
        const c = y * N + x, d = hyp(x + .5 - b.x, y + .5 - b.y), wob = Math.sin(x * 1.7 + y * 2.3) * .7;
        if (d < b.cr + wob && !this.creep[c] && !this.map.cliff[c] && this.ash[c] <= T) {
          this.creep[c] = b.pl + 1;
          this.players[b.pl].land++;
        }
      }
  }
}

Object.assign(Sim.prototype, factions, paths, orders, combat, tiers, posts, aloft);
