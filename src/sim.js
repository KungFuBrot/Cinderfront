// The whole game state and its rules. Fixed 20 ticks per second, deterministic, no DOM and no Three.js.
// The renderer, the UI, the AI and the tests all talk to it through the same command methods.
import { DEF, UNITS, BUILDINGS, FACTIONS, ABILITIES, UPGRADES, STEAM, FLESH, TIME, DT, TICK, MAX_SUPPLY, upCost, upTime, trains } from './data.js';
import { heightAt, rng, LV } from './map.js';

const hyp = Math.hypot, INF = 65535;
const NB = [[1, 0, 5], [-1, 0, 5], [0, 1, 5], [0, -1, 5], [1, 1, 7], [1, -1, 7], [-1, 1, 7], [-1, -1, 7]];
export const has = (d, tag) => d.tags.includes(tag);

export class Sim {
  constructor(map, players, seed = 1) {
    Object.assign(this, { map, N: map.N, tick: 0, nextId: 1, rand: rng(seed), list: [], byId: new Map(), proj: [], zones: [], remains: [], fusions: [], events: [], over: null });
    const n2 = this.N * this.N;
    this.occ = new Int32Array(n2); this.creep = new Uint8Array(n2); this.fields = new Map(); this.ver = 0; this.creepVer = 0;
    this.players = players.map((p, i) => ({
      id: i, f: p.faction, ally: p.ally ?? i, name: p.name || FACTIONS[p.faction].name, res: [...(p.res || [200, 0])], income: p.income || 1,
      up: { atk: 0, arm: 0 }, busy: {}, sup: 0, cap: 0, have: {}, vis: new Uint8Array(n2), seen: new Uint8Array(n2),
      pipes: [], stats: { kills: 0, lost: 0, mined: 0, fed: 0 }, out: false, dmgTaken: p.dmgTaken || 1,
    }));
    for (const n of map.nodes) {
      const e = this.add({ kind: 'n', t: n.t, x: n.x, y: n.y, px: n.x, py: n.y, amt: n.amt, max: n.amt, pl: -1, r: n.t === 'ore' ? .6 : 1.4, busy: 0 });
      if (n.t === 'ore') this.occ[this.ci(n.x, n.y)] = e.id;
      else this.stamp(n.x, n.y, 3, e.id);
    }
    this.grid = new Map();
  }
  // ---------- helpers ----------
  ci(x, y) { return Math.floor(y) * this.N + Math.floor(x); }
  inside(x, y) { return x >= 1 && y >= 1 && x < this.N - 1 && y < this.N - 1; }
  blocked(x, y) { if (!this.inside(x, y)) return true; const c = this.ci(x, y); return !!(this.map.cliff[c] || this.occ[c]); }
  h(x, y) { return heightAt(this.map, x, y); }
  add(e) { e.id = this.nextId++; this.list.push(e); this.byId.set(e.id, e); return e; }
  get(id) { const e = this.byId.get(id); return e && !e.dead ? e : null; }
  ev(t, o) { this.events.push({ t, ...o }); }
  hostile(a, b) { return a >= 0 && b >= 0 && this.players[a].ally !== this.players[b].ally; }
  stamp(x, y, s, id) {
    const x0 = Math.round(x - s / 2), y0 = Math.round(y - s / 2);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) this.occ[(y0 + j) * this.N + x0 + i] = id;
    this.ver++; this.fields.clear();
  }
  units(pl, f) { return this.list.filter(e => e.kind === 'u' && !e.dead && e.pl === pl && (!f || f(e))); }
  builds(pl, f) { return this.list.filter(e => e.kind === 'b' && !e.dead && e.pl === pl && (!f || f(e))); }
  has(pl, id) { return !id || this.players[pl].have[id] > 0; }
  sees(pl, e) { return e.pl === pl || !!this.players[pl].vis[this.ci(e.x, e.y)]; }
  gap(u, e) { // distance between hulls
    if (e.kind === 'b') { const s = e.def.size / 2, dx = Math.max(0, Math.abs(u.x - e.x) - s), dy = Math.max(0, Math.abs(u.y - e.y) - s); return hyp(dx, dy) - (u.kind === 'b' ? u.def.r : u.r); }
    return hyp(u.x - e.x, u.y - e.y) - u.r - e.r;
  }
  near(x, y, r, f) {
    const out = [], a = Math.floor((x - r - 2) / 4), b = Math.floor((x + r + 2) / 4), c = Math.floor((y - r - 2) / 4), d = Math.floor((y + r + 2) / 4);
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
      kind: 'u', def, pl, x, y, px: x, py: y, ang: opt.ang ?? 0, r: def.r * (opt.scale || 1), scale: opt.scale || 1, hpMax: def.hp, shMax: def.sh,
      q: [], cd: 0, ab: {}, gx: x, gy: y, born: this.tick, shotAt: -99, hurtAt: -999, move: 0, die: def.life ? this.tick + def.life * TICK : 0,
    });
    u.hp = u.hpMax; u.sh = u.shMax;
    this.ev('spawn', { id: u.id, x, y, pl, def: id, warp: opt.warp });
    return u;
  }
  build(id, pl, x, y, done = true) {
    const def = BUILDINGS[id];
    const b = this.add({ kind: 'b', def, pl, x, y, px: x, py: y, r: def.r, ang: 0, scale: 1, hpMax: def.hp, shMax: def.sh, hp: done ? def.hp : def.hp * .1, sh: done ? def.sh : 0, prog: done ? 1 : 0, q: [], cd: 0, ab: {}, shotAt: -99, hurtAt: -999, born: this.tick, rally: null, larva: def.larva ? 2 : 0, larvaT: 0, cr: 0, move: 0 });
    if (def.gas) { const g = this.list.find(e => e.kind === 'n' && e.t === 'gas' && !e.dead && hyp(e.x - x, e.y - y) < .6); if (g) { b.node = g.id; g.cover = b.id; } }
    this.stamp(x, y, def.size, b.id);
    if (done) { this.finish(b, true); if (def.creep) b.cr = def.creep * .8; }
    return b;
  }
  finish(b, quiet) { b.prog = 1; b.sh = b.shMax; this.count(); if (!quiet) this.ev('built', { id: b.id, pl: b.pl, def: b.def.id }); }
  freeSpot(x, y, taken) {
    for (let r = 0; r < 24; r += .5) for (let i = 0, n = Math.max(1, Math.floor(r * 6)); i < n; i++) {
      const a = i / n * 6.283, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r;
      if (!this.blocked(X, Y) && (!taken || !taken(X, Y))) return [X, Y];
    }
    return [x, y];
  }
  // Start position for a player: headquarters and workers, already mining
  base(pl, b, workers = 6) {
    const F = FACTIONS[this.players[pl].f], hq = this.build(F.hq, pl, Math.round(b.x), Math.round(b.y));
    for (let i = 0; i < workers; i++) { const w = this.spawn(F.worker, pl, b.x + Math.cos(i) * 3.2, b.y + Math.sin(i) * 3.2); const o = this.closestOre(w); if (o) w.q = [{ t: 'gather', id: o.id }]; }
    return hq;
  }
  count() {
    for (const p of this.players) { p.have = {}; p.cap = 0; p.sup = 0; }
    for (const e of this.list) {
      if (e.dead || e.pl < 0) continue; const p = this.players[e.pl];
      if (e.kind === 'b') {
        if (e.prog >= 1) { p.have[e.def.id] = (p.have[e.def.id] || 0) + 1; p.cap += e.def.sup || 0; }
        for (const j of e.q) if (j.u) p.sup += DEF[j.u].sup * (DEF[j.u].pair || 1);
      } else p.sup += e.def.sup;
    }
    for (const p of this.players) { p.cap = Math.min(MAX_SUPPLY, p.cap); if (p.f === 'k') this.plumb(p); }
  }

  // ---------- faction rules ----------
  // Cartel: pipes join neighbouring buildings. The boilers of a network share their steam among its workshops.
  plumb(p) {
    const bs = this.builds(p.id, b => b.def.f === 'k' && b.prog >= 1), sig = bs.map(b => b.id).join(); if (sig === p.pipeSig) return;
    p.pipeSig = sig; p.pipes = []; const net = new Map(bs.map(b => [b, b])), root = b => { while (net.get(b) !== b) b = net.get(b); return b; }, L = [];
    bs.forEach((a, i) => { for (const b of bs.slice(i + 1)) { const d = this.pipeGap(a, b.x, b.y, b.def); if (d <= STEAM.link) L.push([d, a, b]); } });
    for (const [, a, b] of L.sort((x, y) => x[0] - y[0])) { const A = root(a), B = root(b); if (A !== B) { net.set(A, B); p.pipes.push([a.id, b.id]); } } // shortest pipes first, no loops
    const sum = new Map(); for (const b of bs) { const r = root(b), s = sum.get(r) || sum.set(r, [0, 0]).get(r); if (b.def.steam) s[0]++; if (b.def.up || trains(b.def.id).length) s[1]++; }
    for (const b of bs) { const [boilers, shops] = sum.get(root(b)); b.press = Math.min(1, boilers / Math.max(1, shops)); }
  }
  pipeGap(a, x, y, def) { const s = (a.def.size + def.size) / 2; return hyp(Math.max(0, Math.abs(a.x - x) - s), Math.max(0, Math.abs(a.y - y) - s)); }
  blast(b, pl) { // a boiler goes up and takes friend and foe with it
    this.ev('blast', { x: b.x, y: b.y, r: STEAM.r });
    for (const e of this.near(b.x, b.y, STEAM.r, e => e !== b && !(e.stasis > this.tick) && !e.def.inert && !e.def.air)) {
      const d = (e.kind === 'b' ? STEAM.build : STEAM.unit) * (1 - .5 * Math.min(1, Math.max(0, hyp(e.x - b.x, e.y - b.y) - e.r) / STEAM.r));
      this.ev('hurt', { id: e.id, by: 0, x: b.x, y: b.y, d, fx: 'shell' }); this.damage(e, d, 0, pl);
    }
  }
  // Choir: remains sink into the mycelium as ore; away from it, wounded units feed on them once the fighting is over
  digest() {
    const T = this.tick, cs = this.players.filter(p => p.f === 'c'); if (!cs.length) return;
    for (const r of this.remains) {
      if (this.creep[this.ci(r.x, r.y)]) {
        const v = Math.min(r.v, 2.5); r.v -= v; let p = cs[0];
        if (cs.length > 1) p = this.players[this.list.filter(b => b.kind === 'b' && b.def.creep && !b.dead).sort((a, b) => hyp(a.x - r.x, a.y - r.y) - hyp(b.x - r.x, b.y - r.y))[0]?.pl ?? p.id];
        p.res[0] += v; p.stats.fed += v; r.sink = T;
      } else for (const u of this.near(r.x, r.y, 1.4, e => e.kind === 'u' && e.def.f === 'c' && !e.def.air && !e.def.life && e.hp < e.hpMax && T - e.hurtAt > 40 && T - e.shotAt > 40)) {
        const v = Math.min(r.v, 2, (u.hpMax - u.hp) / FLESH.heal); if (v <= 0) break; r.v -= v; u.hp = Math.min(u.hpMax, u.hp + v * FLESH.heal); this.ev('feed', { id: u.id, x: r.x, y: r.y });
      }
    }
    this.remains = this.remains.filter(r => r.v > .01 && r.end > T);
  }
  // Choir: grow one Amalgam out of the most wounded of these units and their closest neighbours
  fuse(us, quiet) {
    let l = us.filter(u => u.def.ab?.includes('fuse') && !u.dead && !u.fuse && !u.leap && !(u.stasis > this.tick)).sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax);
    for (const a of l) {
      const g = []; let sup = 0; for (const u of l.filter(u => hyp(u.x - a.x, u.y - a.y) < 7).sort((x, y) => hyp(x.x - a.x, x.y - a.y) - hyp(y.x - a.x, y.y - a.y))) { if (sup >= FLESH.fuse) break; g.push(u); sup += u.def.sup; }
      if (sup < FLESH.fuse) continue;
      const f = { us: g, x: g.reduce((s, u) => s + u.x, 0) / g.length, y: g.reduce((s, u) => s + u.y, 0) / g.length, end: this.tick + 60 }; if (this.blocked(f.x, f.y)) [f.x, f.y] = this.freeSpot(f.x, f.y);
      for (const u of g) { this.release(u); u.fuse = f; u.wp = null; } this.fusions.push(f); this.ev('cast', { ab: 'fuse', id: a.id, x: f.x, y: f.y, x0: a.x, y0: a.y, pl: a.pl }); return true;
    }
    return quiet ? false : this.err(us[0]?.pl, 'Needs 8 Rippers or 3 Spitters close together');
  }
  stepFusions() {
    for (const f of this.fusions) {
      const on = f.us.filter(u => !u.dead && u.fuse === f), close = on.filter(u => hyp(u.x - f.x, u.y - f.y) < 1.7), late = this.tick >= f.end; if (close.length < on.length && !late) continue;
      f.done = 1; for (const u of on) u.fuse = null; if (close.reduce((s, u) => s + u.def.sup, 0) < FLESH.fuse - 1) continue;
      const a = close[0], k = close.reduce((s, u) => s + u.hp / u.hpMax, 0) / close.length, u = this.spawn('c_amal', a.pl, f.x, f.y, { ang: a.ang });
      u.hp = u.hpMax * (.25 + .75 * k); u.busy = this.tick + 12; u.guard = a.guard; u.heir = close.map(x => x.id); u.q = a.q.filter(o => o.t === 'amove').map(o => ({ ...o }));
      for (const x of close) this.kill(x, null, true); this.ev('fuse', { id: u.id, ids: u.heir, x: f.x, y: f.y, pl: a.pl });
    }
    this.fusions = this.fusions.filter(f => !f.done);
  }

  // ---------- path finding: one distance field per destination, shared by everybody going there ----------
  field(tx, ty) {
    const N = this.N; let c = this.ci(Math.max(1, Math.min(N - 2, tx)), Math.max(1, Math.min(N - 2, ty)));
    const key = c, hit = this.fields.get(key); if (hit) return hit;
    const cliff = this.map.cliff, occ = this.occ, D = new Uint16Array(N * N).fill(INF), B = Array.from({ length: 16 }, () => []), seeds = [];
    if (occ[c]) { const id = occ[c]; for (let i = Math.max(0, c - 5 * N - 5); i < Math.min(N * N, c + 5 * N + 6); i++) if (occ[i] === id) seeds.push(i); }
    else if (cliff[c]) { const [x, y] = this.freeSpot(tx, ty); seeds.push(this.ci(x, y)); } else seeds.push(c);
    for (const s of seeds) { D[s] = 0; B[0].push(s); }
    let d = 0, empty = 0;
    while (empty < 16) {
      const b = B[d & 15]; if (!b.length) { d++; empty++; continue; } empty = 0;
      while (b.length) {
        const k = b.pop(); if (D[k] !== d) continue;
        for (const [ox, oy, w] of NB) {
          const n = k + oy * N + ox; if (n < 0 || n >= N * N || cliff[n] || occ[n]) continue;
          if (w === 7 && (cliff[k + ox] || occ[k + ox] || cliff[k + oy * N] || occ[k + oy * N])) continue;
          const wall = cliff[n + 1] || cliff[n - 1] || cliff[n + N] || cliff[n - N] || occ[n + 1] || occ[n - 1] || occ[n + N] || occ[n - N] ? 3 : 0;
          const v = d + w + wall; if (v < D[n]) { D[n] = v; B[v & 15].push(n); }
        }
      }
    }
    if (this.fields.size > 90) this.fields.delete(this.fields.keys().next().value);
    this.fields.set(key, D); return D;
  }
  clear(x0, y0, x1, y1, r) { // can a unit of radius r walk straight?
    const dx = x1 - x0, dy = y1 - y0, L = hyp(dx, dy); if (L < .01) return true;
    const ox = -dy / L * r, oy = dx / L * r;
    for (let s = .4; s < L; s += .4) { const x = x0 + dx * s / L, y = y0 + dy * s / L; if (this.blocked(x + ox, y + oy) || this.blocked(x - ox, y - oy)) return false; }
    return true;
  }
  speed(u) {
    let s = u.def.sp;
    if (u.stim > this.tick) s *= 1.5;
    if (u.dash > this.tick) s *= 2;
    if (u.slow > this.tick) s *= .55;
    if (u.snare > this.tick) s *= .3;
    if (u.def.f === 'c' && !u.def.air && this.creep[this.ci(u.x, u.y)]) s *= 1.25;
    return s;
  }
  // Walk toward (tx,ty); true once within `stop`
  go(u, tx, ty, stop = .25) {
    const D = hyp(tx - u.x, ty - u.y); if (D <= stop) return true; if (u.sieged) return false; // braced on its supports
    let wx = tx, wy = ty;
    if (!u.def.air) {
      if (!u.wp || u.wpx !== tx || u.wpy !== ty || (this.tick + u.id) % 4 === 0) {
        const r = Math.min(.45, u.r * .7);
        if (D < 16 && this.clear(u.x, u.y, tx, ty, r)) u.wp = [tx, ty];
        else {
          const F = this.field(tx, ty), N = this.N; let k = this.ci(u.x, u.y), best = null;
          for (let step = 0; step < 9; step++) {
            let bn = -1, bd = F[k];
            for (const [ox, oy, w] of NB) {
              const n = k + oy * N + ox; if (n < 0 || n >= N * N || F[n] >= bd) continue;
              if (w === 7 && (this.map.cliff[k + ox] || this.occ[k + ox] || this.map.cliff[k + oy * N] || this.occ[k + oy * N])) continue;
              bd = F[n]; bn = n;
            }
            if (bn < 0) break; k = bn;
            const cx = k % N + .5, cy = Math.floor(k / N) + .5;
            if (step > 0 && !this.clear(u.x, u.y, cx, cy, r)) break;
            best = [cx, cy];
          }
          u.wp = best || [tx, ty];
        }
        u.wpx = tx; u.wpy = ty;
      }
      [wx, wy] = u.wp;
    }
    const dx = wx - u.x, dy = wy - u.y, L = hyp(dx, dy) || 1, s = Math.min(this.speed(u) * DT, L);
    this.face(u, Math.atan2(dy, dx), 9);
    const nx = u.x + dx / L * s, ny = u.y + dy / L * s;
    if (u.def.air || !this.blocked(nx, ny) || this.blocked(u.x, u.y)) { u.x = nx; u.y = ny; }
    else if (!this.blocked(nx, u.y)) u.x = nx; else if (!this.blocked(u.x, ny)) u.y = ny; else u.wp = null;
    u.x = Math.max(1.2, Math.min(this.N - 1.2, u.x)); u.y = Math.max(1.2, Math.min(this.N - 1.2, u.y));
    u.move = 2; return false;
  }
  face(u, a, rate = 12) { let d = a - u.ang; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const m = rate * DT; u.ang += Math.max(-m, Math.min(m, d)); return Math.abs(d) < .7; }

  // ---------- commands (used by player, AI and missions) ----------
  order(ids, o, queue) {
    const us = ids.map(i => this.get(i)).filter(u => u && u.kind === 'u'); if (!us.length) return;
    const ground = o.t === 'move' || o.t === 'amove' || o.t === 'patrol';
    let slots = null;
    if (ground) { // spread the group around the target point
      const R = Math.max(...us.map(u => u.r)) * 2.1, taken = []; slots = [];
      const cx = us.reduce((s, u) => s + u.x, 0) / us.length, cy = us.reduce((s, u) => s + u.y, 0) / us.length;
      for (let i = 0, ring = 0, k = 0; i < us.length; i++) {
        const n = ring ? ring * 6 : 1, a = k / n * 6.283; let x = o.x + Math.cos(a) * ring * R, y = o.y + Math.sin(a) * ring * R;
        if (this.blocked(x, y) || (ring && !this.clear(o.x, o.y, x, y, .1))) { x = o.x; y = o.y; }
        taken.push([x, y]); if (++k >= n) { ring++; k = 0; }
      }
      // nearest matching keeps the group's shape while it walks
      const left = [...us].sort((a, b) => hyp(a.x - o.x, a.y - o.y) - hyp(b.x - o.x, b.y - o.y));
      for (const u of left) { let b = 0, bd = 1e9; taken.forEach((t, i) => { const d = hyp(t[0] - o.x - (u.x - cx) * .4, t[1] - o.y - (u.y - cy) * .4); if (d < bd) { bd = d; b = i; } }); slots.push([u, taken.splice(b, 1)[0]]); }
    }
    for (const [u, s] of slots || us.map(u => [u, null])) {
      const n = { ...o }; if (s) { n.x = s[0]; n.y = s[1]; n.size = us.length; if (o.t === 'patrol') { n.x0 = u.x; n.y0 = u.y; } }
      if (o.t === 'gather' && !u.def.worker) { const e = this.get(o.id); n.t = 'move'; n.x = e.x; n.y = e.y; }
      if (o.t === 'repair' && !(u.def.worker && u.def.f === 'k')) continue;
      if (u.sieged && ['move', 'follow', 'amove', 'patrol'].includes(n.t)) continue; // stays where it is and keeps firing
      if (!queue || o.t === 'stop') { this.release(u); u.q = []; u.tgt = 0; u.wp = null; u.fuse = null; }
      if (o.t === 'stop') { u.gx = u.x; u.gy = u.y; continue; }
      u.q.push(n);
    }
  }
  release(u) { const o = u.q[0]; if (o?.t === 'gather') { const n = this.get(o.node || o.id); if (n && n.busy === u.id) n.busy = 0; } u.mine = 0; }
  canPlace(pl, id, x, y, ignoreFog) {
    const d = BUILDINGS[id], s = d.size, x0 = Math.round(x - s / 2), y0 = Math.round(y - s / 2), p = this.players[pl], N = this.N, W = N + 1;
    if (x0 < 2 || y0 < 2 || x0 + s > N - 2 || y0 + s > N - 2) return 'Outside the map';
    if (d.gas) {
      const g = this.list.find(e => e.kind === 'n' && e.t === 'gas' && !e.dead && hyp(e.x - x, e.y - y) < .6);
      return !g ? 'Must be on an aether well' : g.cover ? 'Well is taken' : null;
    }
    const h0 = this.map.H[y0 * W + x0];
    for (let j = 0; j <= s; j++) for (let i = 0; i <= s; i++) if (Math.abs(this.map.H[(y0 + j) * W + x0 + i] - h0) > .05) return 'Ground is not level';
    let creep = 0;
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const c = (y0 + j) * N + x0 + i;
      if (this.occ[c] || this.map.cliff[c]) return 'Space is blocked';
      if (this.map.reachable && !this.map.reachable[c]) return 'Nobody can get there';
      if (!ignoreFog && !p.seen[c]) return 'Area is unexplored';
      if (this.creep[c]) creep++;
    }
    if (d.hq) for (const e of this.list) if (e.kind === 'n' && !e.dead && hyp(e.x - x, e.y - y) < 5.4) return 'Too close to resources';
    if (d.f === 'c' && !d.free && creep < (d.near ? 1 : s * s)) return 'Needs mycelium';
    if (d.f === 'o' && !d.free && !this.powered(pl, x, y)) return 'Needs a power field';
    return null;
  }
  powered(pl, x, y) { return this.list.some(e => e.kind === 'b' && !e.dead && e.def.power && e.prog >= 1 && (e.pl === pl) && hyp(e.x - x, e.y - y) <= e.def.power); }
  pay(pl, c) {
    const p = this.players[pl];
    if (p.res[0] < c[0]) return this.err(pl, 'Not enough ore'); if (p.res[1] < c[1]) return this.err(pl, 'Not enough aether');
    p.res[0] -= c[0]; p.res[1] -= c[1]; return true;
  }
  orderBuild(uid, id, x, y, queue) {
    const u = this.get(uid); if (!u) return false; const d = BUILDINGS[id];
    if (!this.has(u.pl, d.req)) return this.err(u.pl, `Requires: ${BUILDINGS[d.req].n}`);
    const bad = this.canPlace(u.pl, id, x, y); if (bad) return this.err(u.pl, bad);
    this.order([uid], { t: 'build', def: id, x, y }, queue); return true;
  }
  train(bid, uid) {
    const b = this.get(bid), d = UNITS[uid]; if (!b || b.prog < 1 || !trains(b.def.id).includes(d)) return false; const p = this.players[b.pl];
    if (!this.has(b.pl, d.req)) return this.err(b.pl, `Requires: ${BUILDINGS[d.req].n}`);
    if (b.def.larva ? b.larva < 1 : b.q.length >= 5) return this.err(b.pl, b.def.larva ? 'No larva ready' : 'Queue is full');
    if (p.sup + d.sup * (d.pair || 1) > p.cap) return this.err(b.pl, p.cap >= MAX_SUPPLY ? 'Supply limit reached' : `More supply needed: ${BUILDINGS[FACTIONS[p.f].supply].n}`);
    if (!this.pay(b.pl, d.cost)) return false;
    if (b.def.larva) b.larva--;
    b.q.push({ u: uid, t: 0, T: d.t }); this.count(); return true;
  }
  research(bid, up) {
    const b = this.get(bid); if (!b || b.prog < 1 || !b.def.up) return false; const p = this.players[b.pl], l = p.up[up];
    if (l >= UPGRADES[up].max || p.busy[up]) return false; if (b.q.length) return this.err(b.pl, 'Building is busy');
    if (!this.pay(b.pl, upCost(l))) return false; p.busy[up] = true; b.q.push({ up, t: 0, T: upTime(l) }); return true;
  }
  cancel(bid, i) {
    const b = this.get(bid); if (!b) return; const p = this.players[b.pl];
    if (b.prog < 1) { p.res[0] += Math.floor(b.def.cost[0] * .75); p.res[1] += Math.floor(b.def.cost[1] * .75); this.kill(b, null, true); return; }
    const j = b.q[i ?? b.q.length - 1]; if (!j) return; b.q.splice(b.q.indexOf(j), 1);
    const c = j.u ? UNITS[j.u].cost : upCost(p.up[j.up]); p.res[0] += c[0]; p.res[1] += c[1];
    if (j.up) p.busy[j.up] = false; else if (b.def.larva) b.larva++; this.count();
  }
  setRally(bid, x, y, id) { const b = this.get(bid); if (b) b.rally = { x, y, id }; }
  // Fire an ability. Self abilities hit the whole selection, point abilities use the closest ready unit.
  ability(ids, ab, x, y, queue) {
    const A = ABILITIES[ab], ready = ids.map(i => this.get(i)).filter(u => u && u.def.ab?.includes(ab) && (u.ab[ab] || 0) <= this.tick && !(u.stasis > this.tick));
    if (!ready.length) return false; if (ab === 'fuse') return this.fuse(ready);
    if (A.type === 'self') { ready.forEach(u => this.cast(u, ab, u.x, u.y)); return true; }
    const go = u => { if (!queue) { this.release(u); u.q = []; } u.q.push({ t: 'cast', ab, x, y }); };
    if (A.each) ready.forEach(go); else go(ready.sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y))[0]);
    return true;
  }
  cast(u, ab, x, y) {
    const A = ABILITIES[ab], T = this.tick; u.ab[ab] = T + A.cd * TICK;
    this.ev('cast', { ab, id: u.id, x, y, x0: u.x, y0: u.y, pl: u.pl, r: A.r });
    if (ab === 'stim') { if (u.hp > 12) { u.hp -= 10; u.stim = T + 6 * TICK; } }
    else if (ab === 'vent') for (const e of this.near(u.x, u.y, A.r, e => this.hostile(u.pl, e.pl) && !e.def.air)) { if (e.stasis > T || e.def.inert) continue; e.slow = T + 60; this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: 22, fx: 'vent' }); this.damage(e, 22, u.id, u.pl); }
    else if (ab === 'snare') for (const e of this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl))) e.snare = T + 100;
    else if (ab === 'leap') { const d = hyp(x - u.x, y - u.y) || 1; let k = Math.min(1, A.rg / d); while (k > .05 && !this.clear(u.x, u.y, u.x + (x - u.x) * k, u.y + (y - u.y) * k, .1)) k *= .7; u.leap = { t: 0, x0: u.x, y0: u.y, x: u.x + (x - u.x) * k, y: u.y + (y - u.y) * k }; }
    else if (ab === 'pool') this.zones.push({ k: ab, x, y, r: A.r, end: T + 100, dps: 13, pl: u.pl, ground: 1 });
    else if (ab === 'gravity') this.zones.push({ k: ab, x, y, r: A.r, end: T + 60, dps: 0, pl: u.pl, ground: 1, pull: 1 });
    else if (ab === 'detonate') { const w = u.def.w[0]; this.land({ w, src: u.id, pl: u.pl, mul: 1 + .1 * this.players[u.pl].up.atk }, null, u.x, u.y); this.kill(u, null); }
    else if (ab === 'focus') u.focus = 1;
    else if (ab === 'stampede') { u.dash = T + 60; u.trample = T + 60; }
    else if (ab === 'dash') u.dash = T + 2.5 * TICK;
    else if (ab === 'siege') { u.sieged = !u.sieged; u.siegeAt = T; u.busy = T + 30; u.q = []; u.cd = Math.max(u.cd, 1.5); u.gx = u.x; u.gy = u.y; }
    else if (ab === 'brood') for (let i = 0; i < 4; i++) { const b = this.spawn('c_brood', u.pl, u.x + Math.cos(i * 1.57) * 1.2, u.y + Math.sin(i * 1.57) * 1.2, { ang: u.ang }); b.q = u.q.filter(o => o.t === 'amove').map(o => ({ ...o })); }
    else if (ab === 'blink') { const d = hyp(x - u.x, y - u.y), k = Math.min(1, A.rg / (d || 1)); let X = u.x + (x - u.x) * k, Y = u.y + (y - u.y) * k; if (this.blocked(X, Y)) [X, Y] = this.freeSpot(X, Y); u.x = u.px = X; u.y = u.py = Y; u.gx = X; u.gy = Y; u.wp = null; }
    else if (ab === 'surge') for (const e of this.near(u.x, u.y, 6, e => e.pl === u.pl && e.shMax)) { e.sh = Math.min(e.shMax, e.sh + 70); this.ev('mend', { id: e.id, x: e.x, y: e.y }); }
    else if (ab === 'storm') this.zones.push({ k: ab, x, y, r: A.r, end: T + 80, dps: 22, pl: u.pl });
    else if (ab === 'spores') this.zones.push({ k: ab, x, y, r: A.r, end: T + 120, dps: 11, pl: u.pl, slow: 1 });
    else if (ab === 'bombs') this.zones.push({ k: ab, x, y, r: A.r, end: T + 32, dps: 50, pl: u.pl, ground: 1 });
    else if (ab === 'rewind') { // u.past holds a note of place and health twice per second
      const P = u.past?.length ? u.past : [[u.x, u.y, u.hp, u.sh]], [x, y, hp] = P[0]; this.ev('rewind', { id: u.id, pts: [...P.map(p => [p[0], p[1]]), [u.x, u.y]] });
      [u.x, u.y] = this.blocked(x, y) && !u.def.air ? this.freeSpot(x, y) : [x, y]; u.px = u.gx = u.x; u.py = u.gy = u.y; u.hp = Math.max(u.hp, hp); u.wp = null; u.best = 0; u.slow = u.snare = 0; u.past = [];
    }
    else if (ab === 'lock') for (const b of this.near(x, y, A.r, e => e.kind === 'b' && !e.def.special && !(e.thaw > T))) { b.stasis = T + TIME.lock * TICK; b.thaw = b.stasis + TIME.rest * TICK; }
    else if (ab === 'stasis') for (const e of this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl))) { e.stasis = T + (has(e.def, 'massive') ? 40 : 80); }
  }

  // ---------- combat ----------
  weapon(u, e) {
    if (u.kind === 'b' && u.prog < 1) return null;
    const w = u.sieged ? u.def.siege : u.def.w?.[0]; if (!w) return null;
    return w.vs.includes(e.def?.air ? 'a' : 'g') ? w : null;
  }
  valid(u, e) { return e && !e.dead && e.kind !== 'n' && this.hostile(u.pl, e.pl) && !(e.stasis > this.tick) && !e.def.inert && this.sees(u.pl, e) && this.weapon(u, e); }
  acquire(u, extra = 0) {
    const w = u.sieged ? u.def.siege : u.def.w?.[0]; if (!w) return null;
    const R = Math.max(w.rg, u.kind === 'b' ? 0 : u.sieged ? 0 : 7) + extra + u.r; let best = null, bs = 1e9;
    for (const e of this.near(u.x, u.y, R, e => this.valid(u, e))) {
      let s = this.gap(u, e); if (w.min && s < w.min) continue;
      if (e.kind === 'b' && !e.def.w) s += w.suicide ? 3 : 14; else if (e.def.worker) s += 3;
      if (w.bonus) for (const t in w.bonus) if (has(e.def, t)) s -= 2;
      s += e.hp / 400; if (s < bs) { bs = s; best = e; }
    }
    return best;
  }
  // Attack e, walking closer if allowed. False when the target is gone.
  engage(u, e, chase = true) {
    const w = this.weapon(u, e); if (!w || !this.valid(u, e)) return false;
    const g = this.gap(u, e);
    if (g > w.rg || (w.min && g < w.min)) {
      if (!chase || u.sieged || u.kind === 'b' || (w.min && g < w.min)) return false;
      if (u.def.id === 'o_blade' && g < 7 && g > 2 && (u.ab.dash || 0) <= this.tick) this.cast(u, 'dash', u.x, u.y);
      this.go(u, e.x, e.y, .1); return true;
    }
    const a = Math.atan2(e.y - u.y, e.x - u.x); u.aim = a;
    const ok = u.kind === 'b' || u.sieged || this.face(u, a, 14); // a dug-in tank only turns its turret
    if (u.cd <= 0 && ok) this.fire(u, e, w);
    return true;
  }
  fire(u, e, w) {
    u.cd = w.cd * (u.stim > this.tick ? .66 : 1) * (.95 + this.rand() * .1); u.shotAt = this.tick; u.shots = (u.shots || 0) + 1;
    this.ev('shot', { id: u.id, to: e.id, fx: w.fx, x: u.x, y: u.y, tx: e.x, ty: e.y, air: !!u.def.air, tair: !!e.def.air, v: w.v || 0 });
    const hit = { w, src: u.id, pl: u.pl, mul: (1 + .1 * this.players[u.pl].up.atk) * (u.focus ? 3 : 1) }; u.focus = 0;
    if (w.v) this.proj.push({ ...hit, id: this.nextId++, x: u.x, y: u.y, x0: u.x, y0: u.y, to: e.id, tx: e.x, ty: e.y, air: !!e.def.air, a0: !!u.def.air, big: u.r });
    else this.land(hit, e, e.x, e.y);
    if (w.suicide) this.kill(u, null);
  }
  land(p, e, x, y) {
    const w = p.w; p.hx = x; p.hy = y; // where it struck
    if (w.spl) for (const t of this.near(x, y, w.spl, t => t.kind !== 'n' && this.hostile(p.pl, t.pl) && !!t.def.air === !!(e ? e.def.air : p.air))) {
      const d = Math.max(0, hyp(t.x - x, t.y - y) - t.r); this.hurt(t, p, t === e ? 1 : d < w.spl * .5 ? .75 : .45);
    } else if (e && !e.dead) this.hurt(e, p, 1);
  }
  hurt(e, p, k) {
    if (e.dead || e.stasis > this.tick || e.def.inert) return;
    let d = p.w.dmg; if (p.w.bonus) for (const t in p.w.bonus) if (has(e.def, t)) d += p.w.bonus[t];
    d = Math.max(1, d * p.mul * k - (e.def.ar + this.players[e.pl].up.arm)); this.ev('hurt', { id: e.id, by: p.src, x: p.hx, y: p.hy, d, fx: p.w.fx, sh: e.sh > 0 }); this.damage(e, d, p.src, p.pl);
  }
  damage(e, d, src, pl) {
    d *= this.players[e.pl].dmgTaken; e.hurtAt = this.tick; e.hurtBy = src; if (e.def.steam) e.hurtPl = pl;
    if (e.sh > 0) { const s = Math.min(e.sh, d); e.sh -= s; d -= s; if (s > 0) this.ev('shield', { id: e.id }); }
    e.hp -= d; if (e.hp <= 0) this.kill(e, pl);
  }
  kill(e, pl, quiet) {
    if (e.dead) return; e.dead = true; if (e.kind === 'u') this.release(e);
    this.byId.delete(e.id);
    if (e.kind === 'b') {
      this.stamp(e.x, e.y, e.def.size, 0);
      if (e.node) { const g = this.byId.get(e.node); if (g) { g.cover = 0; this.stamp(g.x, g.y, 3, g.id); } }
      for (const j of e.q) if (j.up) this.players[e.pl].busy[j.up] = false;
    }
    if (e.pl >= 0 && !quiet) { this.players[e.pl].stats.lost++; if (pl >= 0 && pl !== null) this.players[pl].stats.kills++; }
    if (e.def) this.ev('die', { id: e.id, def: e.def.id, x: e.x, y: e.y, ang: e.ang, pl: e.pl, scale: e.scale, quiet, by: pl });
    this.count(); if (quiet) return;
    if (e.def.steam && e.prog >= 1) this.blast(e, pl);
    for (let i = 0; i < (e.def.young || 0); i++) this.spawn('c_brood', e.pl, e.x + Math.cos(i * 2.1) * .7, e.y + Math.sin(i * 2.1) * .7, { ang: e.ang });
    if (e.kind === 'u' && !e.def.life && !e.def.w?.[0].suicide && this.players.some(p => p.f === 'c')) {
      const v = (e.def.sup === 4 && e.def.young ? 200 : (e.def.cost[0] + e.def.cost[1]) / (e.def.pair || 1)) * FLESH.part;
      this.remains.push({ id: this.nextId++, x: e.x, y: e.y, v, max: v, end: this.tick + FLESH.last * TICK, born: this.tick }); if (this.remains.length > 120) this.remains.shift();
    }
  }

  // ---------- one tick ----------
  step() {
    this.tick++; const T = this.tick;
    this.grid.clear();
    for (const e of this.list) { if (e.kind === 'n') continue; const k = Math.floor(e.y / 4) * 1000 + Math.floor(e.x / 4); let g = this.grid.get(k); if (!g) this.grid.set(k, g = []); g.push(e); e.px = e.x; e.py = e.y; }
    if (T % 5 === 1) this.vision();
    if (T % 10 === 0) { this.grow(); this.digest(); } if (this.fusions.length) this.stepFusions();
    for (const e of this.list) { if (e.dead) continue; if (e.kind === 'u') this.stepUnit(e); else if (e.kind === 'b') this.stepBuild(e); }
    this.separate();
    for (const p of this.proj) {
      const e = this.byId.get(p.to); if (e && !p.w.min) { p.tx = e.x; p.ty = e.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, L = hyp(dx, dy), s = p.w.v * DT;
      if (L <= s) { p.done = 1; this.land(p, e && !e.dead && hyp(e.x - p.tx, e.y - p.ty) < 1.5 + e.r ? e : null, p.tx, p.ty); this.ev('hit', { fx: p.w.fx, x: p.tx, y: p.ty, air: p.air, spl: p.w.spl }); } else { p.x += dx / L * s; p.y += dy / L * s; }
    }
    if (this.proj.length) this.proj = this.proj.filter(p => !p.done);
    for (const z of this.zones) if (z.pull) for (const e of this.near(z.x, z.y, z.r, e => e.kind === 'u' && !e.def.air && !e.sieged && this.hostile(z.pl, e.pl))) { const d = hyp(z.x - e.x, z.y - e.y); if (d < .5) continue; const k = (has(e.def, 'massive') ? .02 : .065) / d, x = e.x + (z.x - e.x) * k, y = e.y + (z.y - e.y) * k; if (!this.blocked(x, y)) { e.x = x; e.y = y; } }
    if (T % 5 === 0) for (const z of this.zones) if (z.dps) for (const e of this.near(z.x, z.y, z.r, e => this.hostile(z.pl, e.pl) && !(z.ground && e.def.air))) {
      if (!(e.stasis > T) && !e.def.inert) this.damage(e, z.dps / 4 * (e.kind === 'b' && !z.ground ? .3 : 1), 0, z.pl); if (z.slow) e.slow = T + 10;
    }
    if (this.zones.length) this.zones = this.zones.filter(z => z.end > T);
    if (T % 20 === 0) this.count();
    if (this.list.some(e => e.dead)) this.list = this.list.filter(e => !e.dead);
  }
  stepBuild(b) {
    const d = b.def, T = this.tick, p = this.players[b.pl];
    if (b.prog < 1) {
      const auto = d.f !== 'k', crew = auto ? 1 : (b.crew > T - 3 ? 1 : 0);
      if (crew) { const s = DT / d.t; b.prog += s; b.hp = Math.min(b.hpMax, b.hp + s * b.hpMax * .9); if (b.prog >= 1) this.finish(b); }
      return;
    }
    if (b.stasis > T) return;
    if (d.steam && b.hp < b.hpMax * STEAM.leak) { if (!b.leak) { b.leak = 1; this.ev('leak', { id: b.id, pl: b.pl }); } b.hp -= 5 * DT; if (b.hp <= 0) { this.kill(b, b.hurtPl ?? null); return; } } else b.leak = 0;
    if (b.sh < b.shMax && T - b.hurtAt > 200) b.sh = Math.min(b.shMax, b.sh + 8 * DT);
    if (d.f === 'c') b.hp = Math.min(b.hpMax, b.hp + 1.2 * DT);
    if (b.cd > 0) b.cd -= DT;
    b.on = !(d.f === 'o' && !d.free && !d.special) || (T % 20 ? b.on ?? true : this.powered(b.pl, b.x, b.y));
    if (!b.on) return;
    if (d.w) { let e = this.get(b.tgt); if (!this.valid(b, e) || this.gap(b, e) > d.w[0].rg) { e = (T + b.id) % 5 ? null : this.acquire(b); b.tgt = e?.id; } if (e) this.engage(b, e, false); }
    if (d.larva && b.larva < d.larva && (b.larvaT += DT) >= (d.hq ? 7 : 8.5)) { b.larvaT = 0; b.larva++; }
    for (let i = 0; i < b.q.length; i++) {
      const j = b.q[i]; j.t += DT * (p.speedup || 1) * (1 + STEAM.gain * (b.press || 0));
      if (j.t >= j.T) {
        b.q.splice(i--, 1);
        if (j.up) { p.up[j.up]++; p.busy[j.up] = false; this.ev('upgrade', { pl: b.pl, up: j.up, lvl: p.up[j.up] }); }
        else this.deliver(b, UNITS[j.u]);
      }
      if (!d.larva) break;
    }
  }
  deliver(b, d) {
    const r = b.rally, warp = b.def.warp && r && this.powered(b.pl, r.x, r.y);
    for (let i = 0; i < (d.pair || 1); i++) {
      let x, y;
      if (warp) { [x, y] = d.air ? [r.x, r.y] : this.freeSpot(r.x, r.y, (X, Y) => this.near(X, Y, d.r, e => e.kind === 'u' && !e.def.air).length > 0); }
      else {
        const a = r ? Math.atan2(r.y - b.y, r.x - b.x) : 1.2, s = b.def.size / 2 + d.r + .3;
        [x, y] = this.freeSpot(b.x + Math.cos(a) * s * 1.2 + i * .5, b.y + Math.sin(a) * s * 1.2);
      }
      const u = this.spawn(d.id, b.pl, x, y, { ang: r ? Math.atan2(r.y - y, r.x - x) : 1.2, warp: b.def.warp }); u.from = b.id;
      if (r && !warp) { const n = r.id && this.get(r.id); if (n && d.worker && (n.kind === 'n' || n.def?.gas)) u.q = [{ t: 'gather', id: n.id }]; else this.order([u.id], { t: d.worker ? 'move' : 'amove', x: r.x + (this.rand() - .5) * 2, y: r.y + (this.rand() - .5) * 2 }); }
      else if (d.worker && !r) { const o = this.closestOre(u); if (o) u.q = [{ t: 'gather', id: o.id }]; }
    }
    this.ev('trained', { pl: b.pl, def: d.id, id: b.id }); this.count();
  }
  closestOre(u, notBusy, max = 1e9) {
    let best = null, bd = max;
    for (const e of this.list) if (e.kind === 'n' && e.t === 'ore' && !e.dead && !(notBusy && e.busy && e.busy !== u.id)) { const d = hyp(e.x - u.x, e.y - u.y) + (e.claims || 0) * .8; if (d < bd) { bd = d; best = e; } }
    return best;
  }
  stepUnit(u) {
    const T = this.tick, d = u.def;
    if (u.die && T >= u.die) { this.kill(u, null, true); return; }
    if (u.move > 0) u.move--;
    if (u.stasis > T) return;
    if (d.f === 'o' && !d.worker && T % 10 === 0) { (u.past ||= []).push([u.x, u.y, u.hp, u.sh]); if (u.past.length > TIME.back * 2) u.past.shift(); }
    if (u.cd > 0) u.cd -= DT;
    if (u.sh < u.shMax && T - u.hurtAt > 160) u.sh = Math.min(u.shMax, u.sh + 10 * DT);
    if (d.f === 'c' && u.hp < u.hpMax) u.hp = Math.min(u.hpMax, u.hp + (this.creep[this.ci(u.x, u.y)] ? 2.5 : .4) * DT);
    if (u.leap) { const L = u.leap; L.t += .1; const k = Math.min(1, L.t); u.x = L.x0 + (L.x - L.x0) * k; u.y = L.y0 + (L.y - L.y0) * k; u.move = 2; if (k >= 1) { u.leap = null; u.gx = u.x; u.gy = u.y; u.wp = null; } return; }
    if (u.trample > T && T % 5 === 0) for (const e of this.near(u.x, u.y, u.r + .4, e => this.hostile(u.pl, e.pl) && !e.def.air)) if (!(e.stasis > T) && !e.def.inert) { this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: 14, fx: 'smash' }); this.damage(e, 9, u.id, u.pl); }
    if (u.busy > T) return;
    if (!d.air && this.blocked(u.x, u.y) && T % 3 === 0) { const [x, y] = this.freeSpot(u.x, u.y); const L = hyp(x - u.x, y - u.y) || 1, s = Math.min(L, .4); u.x += (x - u.x) / L * s; u.y += (y - u.y) / L * s; }
    if (u.fuse) { this.go(u, u.fuse.x, u.fuse.y, .4); return; }
    if (d.heal && this.mend(u)) return;
    const o = u.q[0], next = () => { this.release(u); u.q.shift(); u.wp = null; u.tgt = 0; u.best = 0; u.gx = u.x; u.gy = u.y; };
    if (!o) return this.idle(u);
    switch (o.t) {
      case 'move': if (this.go(u, o.x, o.y) || this.jam(u, o)) next(); break;
      case 'patrol': case 'amove': {
        if (this.fight(u)) break;
        if (this.go(u, o.x, o.y) || this.jam(u, o)) { if (o.t === 'patrol') { [o.x, o.y, o.x0, o.y0] = [o.x0, o.y0, o.x, o.y]; u.best = 0; } else next(); }
        break;
      }
      case 'attack': { const e = this.get(o.id); if (!e || !this.engage(u, e)) next(); break; }
      case 'follow': { const e = this.get(o.id); if (!e) next(); else if (!this.fight(u, 0)) this.go(u, e.x, e.y, u.r + e.r + 1); break; }
      case 'hold': { const e = (T + u.id) % 4 ? this.get(u.tgt) : this.acquire(u); u.tgt = e?.id; if (e) this.engage(u, e, false); u.gx = u.x; u.gy = u.y; break; }
      case 'cast': { const A = ABILITIES[o.ab]; if (u.sieged) { next(); break; } if (A.each || hyp(o.x - u.x, o.y - u.y) <= A.rg) { u.ang = Math.atan2(o.y - u.y, o.x - u.x); this.cast(u, o.ab, o.x, o.y); u.busy = T + 6; next(); } else this.go(u, o.x, o.y, A.rg - .1); break; }
      case 'gather': this.gather(u, o, next); break;
      case 'build': {
        const B = BUILDINGS[o.def], reach = B.size / 2 + u.r + .7, dx = Math.abs(u.x - o.x), dy = Math.abs(u.y - o.y);
        if (Math.max(dx, dy) > reach && !this.jam(u, { x: o.x, y: o.y, size: 9 })) { this.go(u, o.x, o.y, .1); break; }
        if (Math.max(dx, dy) > reach + 2) { next(); break; }
        const bad = this.canPlace(u.pl, o.def, o.x, o.y);
        if (bad || !this.pay(u.pl, B.cost)) { if (bad) this.err(u.pl, bad); next(); this.resume(u); break; }
        const b = this.build(o.def, u.pl, o.x, o.y, false); this.ev('place', { id: b.id, pl: u.pl, x: b.x, y: b.y, def: o.def });
        if (d.f === 'c') { this.kill(u, null, true); break; }
        next(); if (d.f === 'k') u.q.unshift({ t: 'repair', id: b.id }); else this.resume(u);
        break;
      }
      case 'repair': {
        const e = this.get(o.id); if (!e || (e.kind === 'u' && !has(e.def, 'mech')) || (e.prog >= 1 && e.hp >= e.hpMax) || (e.kind === 'u' && e.hp >= e.hpMax)) { next(); this.resume(u); break; }
        if (this.gap(u, e) > .5) { this.go(u, e.x, e.y, .1); break; }
        this.face(u, Math.atan2(e.y - u.y, e.x - u.x)); u.work = T;
        if (e.prog < 1) e.crew = T; else if (this.players[u.pl].res[0] > 1) { e.hp = Math.min(e.hpMax, e.hp + 14 * DT); this.players[u.pl].res[0] -= DT * 1.2; }
        break;
      }
      default: next();
    }
  }
  resume(u) { if (!u.q.length && u.last && this.get(u.last)) u.q = [{ t: 'gather', id: u.last }]; else if (!u.q.length && u.def.worker) { const o = this.closestOre(u, false, 25); if (o) u.q = [{ t: 'gather', id: o.id }]; } }
  // Crowded destination: accept being close once progress stops
  jam(u, o) {
    const D = hyp(o.x - u.x, o.y - u.y);
    if (!u.best || D < u.best - .25) { u.best = D; u.bestAt = this.tick; return false; }
    const wait = this.tick - u.bestAt; return (wait > 14 && D < 1 + Math.sqrt(o.size || 1) * u.r * 1.3) || (wait > 240 && D < 9);
  }
  fight(u, extra = 1.5) {
    let e = this.get(u.tgt);
    if (!this.valid(u, e) || (this.tick + u.id) % 8 === 0) { if ((this.tick + u.id) % 4 === 0) { e = this.acquire(u, extra); u.tgt = e?.id; } else if (!this.valid(u, e)) e = null; }
    return e ? this.engage(u, e) : false;
  }
  idle(u) {
    if (u.def.worker) {
      const e = this.get(u.hurtBy); if (e && this.tick - u.hurtAt < 40 && this.gap(u, e) < 2) this.engage(u, e); return;
    }
    if (this.fight(u, .5)) return;
    const by = this.tick - u.hurtAt < 30 && this.get(u.hurtBy);
    if (by && !u.sieged && this.valid(u, by)) { this.engage(u, by); return; }
    if (!u.sieged && hyp(u.x - u.gx, u.y - u.gy) > 2.5) { if (this.go(u, u.gx, u.gy, 1) || this.jam(u, { x: u.gx, y: u.gy, size: 20 })) { u.gx = u.x; u.gy = u.y; u.best = 0; } }
  }
  mend(u) {
    const H = u.def.heal, T = this.tick; let e = this.get(u.mendId);
    if (!e || e.hp >= e.hpMax || this.gap(u, e) > H.rg + 4 || T % 10 === 0) { e = this.near(u.x, u.y, H.rg + 4, e => e.kind === 'u' && e.pl === u.pl && e !== u && e.hp < e.hpMax && !e.def.heal).sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0]; u.mendId = e?.id; }
    if (!e || u.q[0]?.t === 'move') { u.mendId = 0; return false; }
    if (this.gap(u, e) > H.rg) this.go(u, e.x, e.y); else { this.face(u, Math.atan2(e.y - u.y, e.x - u.x)); e.hp = Math.min(e.hpMax, e.hp + H.rate * DT); u.work = T; if (T % 6 === 0) this.ev('heal', { id: u.id, to: e.id }); }
    u.gx = u.x; u.gy = u.y; return true;
  }
  gather(u, o, next) {
    const p = this.players[u.pl];
    if (u.load) {
      let hq = null, bd = 1e9; for (const e of this.list) if (e.kind === 'b' && e.pl === u.pl && e.def.hq && e.prog >= 1 && !e.dead) { const D = hyp(e.x - u.x, e.y - u.y); if (D < bd) { bd = D; hq = e; } }
      if (!hq) return; if (this.gap(u, hq) > .35) { this.go(u, hq.x, hq.y, .1); return; }
      const amt = u.load[1] * p.income; p.res[u.load[0]] += amt; p.stats.mined += amt; u.load = null; return;
    }
    let n = this.get(o.node || o.id);
    const gas = n?.def?.gas; // an extractor
    if (gas) { if (n.pl !== u.pl || n.prog < 1) { if (n.pl !== u.pl) next(); return; } }
    else if (!n || n.t !== 'ore') { n = this.closestOre(u, true, 14) || this.closestOre(u, false, 30); if (!n) { next(); return; } o.id = o.node = n.id; }
    u.last = o.id;
    if (this.gap(u, n) > .3) { this.go(u, n.x, n.y, .1); return; }
    if (n.busy && n.busy !== u.id && this.get(n.busy)) { if (!gas && (this.tick + u.id) % 15 === 0) { const m = this.closestOre(u, true, 9); if (m) o.node = m.id; } return; }
    n.busy = u.id; u.work = this.tick; u.mine = (u.mine || 0) + DT; this.face(u, Math.atan2(n.y - u.y, n.x - u.x));
    if (u.mine < (gas ? 1.3 : 2)) return;
    u.mine = 0; n.busy = 0; const src = gas ? this.byId.get(n.node) : n, amt = gas ? (src?.amt > 0 ? 4 : 1) : Math.min(5, n.amt);
    if (src) src.amt -= amt; u.load = [gas ? 1 : 0, amt];
    if (!gas && n.amt <= 0) { n.dead = true; this.byId.delete(n.id); this.occ[this.ci(n.x, n.y)] = 0; this.ver++; this.fields.clear(); this.ev('mined', { id: n.id }); }
  }
  separate() {
    const ghost = u => u.def.worker && (u.q[0]?.t === 'gather');
    for (const u of this.list) {
      if (u.kind !== 'u' || u.dead || ghost(u)) continue;
      for (const e of this.near(u.x, u.y, u.r, e => e.kind === 'u' && e.id > u.id && !!e.def.air === !!u.def.air && !ghost(e))) {
        let dx = e.x - u.x, dy = e.y - u.y, d = hyp(dx, dy); const o = u.r + e.r - d; if (o <= 0) continue;
        if (d < .01) { dx = this.rand() - .5; dy = this.rand() - .5; d = hyp(dx, dy) || 1; }
        const heavy = a => (a.sieged || a.stasis > this.tick || a.q[0]?.t === 'hold' ? 50 : 1) * a.r * a.r * (a.move ? 1.6 : 1), wu = heavy(u), we = heavy(e), s = Math.min(o, .3) * .55;
        for (const [a, k, sg] of [[u, we / (wu + we), -1], [e, wu / (wu + we), 1]]) {
          const x = a.x + dx / d * s * k * sg, y = a.y + dy / d * s * k * sg;
          if (a.def.air ? this.inside(x, y) : !this.blocked(x, y)) { a.x = x; a.y = y; }
        }
      }
    }
  }
  vision() {
    const N = this.N; for (const p of this.players) p.vis.fill(0);
    for (const e of this.list) {
      if (e.dead || e.pl < 0) continue;
      const R = e.prog < 1 ? 3 : e.def.si, h = e.def.air ? 99 : this.h(e.x, e.y) + LV * .6, ally = this.players[e.pl].ally;
      const x0 = Math.max(0, Math.floor(e.x - R)), x1 = Math.min(N - 1, Math.floor(e.x + R)), y0 = Math.max(0, Math.floor(e.y - R)), y1 = Math.min(N - 1, Math.floor(e.y + R));
      for (const p of this.players) if (p.ally === ally) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x + .5 - e.x, dy = y + .5 - e.y; if (dx * dx + dy * dy <= R * R && this.map.H[y * (N + 1) + x] <= h) { p.vis[y * N + x] = 1; p.seen[y * N + x] = 1; }
      }
    }
    for (const e of this.list) if (e.kind === 'b') for (const p of this.players) if (p.vis[this.ci(e.x, e.y)]) (e.spot ||= {})[p.id] = 1;
  }
  grow() { // mycelium spreads and withers
    const N = this.N, src = this.list.filter(e => e.kind === 'b' && e.def.creep && !e.dead && e.prog >= 1); let changed = false;
    for (const b of src) if (b.cr < b.def.creep) { b.cr = Math.min(b.def.creep, b.cr + .35); changed = true; }
    const sig = src.map(b => b.id).join(); if (!changed && sig === this.creepSig) return; this.creepSig = sig;
    this.creep.fill(0); this.creepVer++;
    for (const b of src) for (let y = Math.max(0, Math.floor(b.y - b.cr)); y < Math.min(N, b.y + b.cr); y++) for (let x = Math.max(0, Math.floor(b.x - b.cr)); x < Math.min(N, b.x + b.cr); x++) {
      const d = hyp(x + .5 - b.x, y + .5 - b.y), wob = Math.sin(x * 1.7 + y * 2.3) * .7; if (d < b.cr + wob && !this.map.cliff[y * N + x]) this.creep[y * N + x] = 1;
    }
  }
}
