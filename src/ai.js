// Computer opponent. Uses the same commands as a human player and only attacks what it can see
// (it does know where the enemy started, like anyone who has played the map before).
import { DEF, UNITS, BUILDINGS, FACTIONS, TICK, trains, upCost, MAX_SUPPLY } from './data.js';

const hyp = Math.hypot;
// Building goals in order: [building, count]
const PLAN = {
  k: [['k_sup', 1], ['k_bar', 1], ['k_gas', 1], ['k_bar', 2], ['k_fac', 1], ['k_tech', 1], ['k_gas', 2], ['HQ', 2], ['k_fac', 2], ['k_bar', 3], ['k_tur', 2], ['k_air', 1], ['k_gas', 4], ['HQ', 3], ['k_bar', 5], ['k_air', 2]],
  c: [['c_sup', 1], ['c_pit', 1], ['c_gas', 1], ['c_aci', 1], ['HQ', 2], ['c_tech', 1], ['c_gas', 2], ['c_pit', 2], ['c_tur', 2], ['c_nest', 1], ['c_gra', 1], ['c_gas', 4], ['HQ', 3], ['c_pit', 4]],
  o: [['o_sup', 1], ['o_gate', 1], ['o_gas', 1], ['o_gate', 2], ['o_tech', 1], ['o_gate', 3], ['HQ', 2], ['o_gas', 2], ['o_ob', 1], ['o_tur', 2], ['o_gas', 4], ['o_spire', 1], ['HQ', 3], ['o_gate', 5], ['o_ob', 2]],
};
// Wanted army mix (weights)
const MIX = {
  k: { k_guard: 8, k_breaker: 3, k_medic: 1.5, k_hunter: 3, k_tank: 5, k_zep: 1.5 },
  c: { c_rip: 10, c_spit: 7, c_bloat: 3, c_moth: 3, c_mother: 1, c_plow: 1.6 },
  o: { o_blade: 5, o_stalk: 5, o_lens: 3, o_weaver: 1, o_mono: 1.5, o_seraph: 1.2 },
};
export const LEVELS = {
  easy: { every: 34, workers: 22, first: 420, wave: 14, grow: 7, income: 1, micro: 0, bases: 2 },
  normal: { every: 18, workers: 34, first: 300, wave: 20, grow: 10, income: 1, micro: 1, bases: 3 },
  hard: { every: 9, workers: 46, first: 240, wave: 26, grow: 12, income: 1.25, micro: 1, bases: 3 },
};

export class AI {
  // opt overrides level values; opt.passive = never attacks, opt.target = {x,y} to attack
  constructor(sim, pl, level = 'normal', opt = {}) {
    this.s = sim; this.pl = pl; this.L = { ...LEVELS[level], ...opt }; this.f = sim.players[pl].f; this.F = FACTIONS[this.f];
    sim.players[pl].income = this.L.income; sim.players[pl].seen.fill(1); // knows the terrain
    this.wave = this.L.wave; this.mode = 'gather'; this.lastPlace = -999; this.off = pl * 3;
    const hq = sim.builds(pl, b => b.def.hq)[0]; this.home = hq ? { x: hq.x, y: hq.y } : { x: sim.N / 2, y: sim.N / 2 };
  }
  update() {
    const T = this.s.tick + this.off;
    if (T % this.L.every === 0) { this.economy(); this.produce(); }
    if (T % 10 === 0) this.army();
    if (this.L.micro && T % 7 === 0) this.micro();
  }
  dist(a, b = this.home) { return hyp(a.x - b.x, a.y - b.y); }
  economy() {
    const s = this.s, pl = this.pl, p = s.players[pl], F = this.F;
    const ws = s.units(pl, u => u.def.worker), bs = s.builds(pl), hqs = bs.filter(b => b.def.hq); if (!hqs.length && p.res[0] < 400) return;
    const done = hqs.filter(b => b.prog >= 1);
    // Idle and surplus workers: spread over the bases
    const load = done.map(h => ({ h, n: 0, ore: s.list.filter(e => e.kind === 'n' && e.t === 'ore' && !e.dead && hyp(e.x - h.x, e.y - h.y) < 11) }));
    for (const w of ws) if (w.q[0]?.t === 'gather') { const n = s.get(w.q[0].id); if (n?.kind === 'n') { const l = load.find(l => l.ore.includes(n)); if (l) l.n++; } }
    const send = w => { const l = load.filter(l => l.ore.length).sort((a, b) => a.n / a.ore.length - b.n / b.ore.length)[0]; if (l) { s.order([w.id], { t: 'gather', id: l.ore[Math.floor(s.rand() * l.ore.length)].id }); l.n++; } };
    ws.filter(w => !w.q.length).forEach(send);
    const over = load.find(l => l.n > l.ore.length * 2 + 2), under = load.find(l => l.ore.length && l.n < l.ore.length);
    if (over && under) { const w = ws.find(w => w.q[0]?.t === 'gather' && !w.load && over.ore.includes(s.get(w.q[0].id))); if (w) send(w); }
    for (const g of bs.filter(b => b.def.gas && b.prog >= 1)) {
      const on = ws.filter(w => w.q[0]?.t === 'gather' && w.q[0].id === g.id); if (on.length < 3 && ws.length > 8) { const w = ws.find(w => w.q[0]?.t === 'gather' && !w.load && s.get(w.q[0].id)?.kind === 'n'); if (w) s.order([w.id], { t: 'gather', id: g.id }); }
    }
    // Finish abandoned construction and repair (Cartel)
    if (this.f === 'k') for (const b of bs) if ((b.prog < 1 || b.hp < b.hpMax * .6) && !ws.some(w => w.q[0]?.t === 'repair' && w.q[0].id === b.id)) { const w = this.freeWorker(b); if (w) s.order([w.id], { t: 'repair', id: b.id }); }
    // Workers
    const queued = hqs.reduce((n, h) => n + h.q.filter(j => j.u === F.worker).length, 0), want = Math.min(this.L.workers, load.reduce((n, l) => n + l.ore.length * 2, 0) + bs.filter(b => b.def.gas).length * 3 + 2);
    if (ws.length + queued < want) for (const h of done) if (h.q.filter(j => j.u === F.worker).length < 1 && p.res[0] >= 50 && p.sup < p.cap) { s.train(h.id, F.worker); break; }
  }
  freeWorker(at) { return this.s.units(this.pl, u => u.def.worker && !u.load && (!u.q.length || u.q[0].t === 'gather')).sort((a, b) => this.dist(a, at) - this.dist(b, at))[0]; }
  place(id) {
    const s = this.s, d = BUILDINGS[id], pl = this.pl; if (s.tick - this.lastPlace < 50) return false;
    let spot = null; const hqs = s.builds(pl, b => b.def.hq);
    if (d.gas) {
      for (const h of hqs) { const g = s.list.find(e => e.kind === 'n' && e.t === 'gas' && !e.dead && !e.cover && hyp(e.x - h.x, e.y - h.y) < 11); if (g) { spot = g; break; } }
    } else if (d.hq) {
      const free = s.map.bases.filter(b => !s.list.some(e => e.kind === 'b' && e.def.hq && hyp(e.x - b.x, e.y - b.y) < 8) && s.list.some(e => e.kind === 'n' && e.t === 'ore' && !e.dead && hyp(e.x - b.x, e.y - b.y) < 11));
      const b = free.sort((a, b) => this.dist(a) - this.dist(b))[0]; if (b) spot = { x: Math.round(b.x), y: Math.round(b.y) };
    } else {
      const anchors = d.power ? hqs : d.f === 'o' ? s.builds(pl, b => b.def.power && b.prog >= 1) : [...hqs, ...s.builds(pl, b => b.def.creep && b.prog >= 1)];
      const e = this.enemy(), h0 = anchors[Math.floor(s.rand() * anchors.length)]; if (!h0) return false;
      for (let k = 0; k < 90 && !spot; k++) {
        const r = 4 + s.rand() * (d.power ? 11 : 9), toFoe = Math.atan2(e.y - h0.y, e.x - h0.x), a = d.w ? toFoe + (s.rand() - .5) * 1.4 : s.rand() * 6.283;
        const o = d.size % 2 ? .5 : 0, x = Math.floor(h0.x + Math.cos(a) * r) + o, y = Math.floor(h0.y + Math.sin(a) * r) + o;
        if (s.canPlace(pl, id, x, y)) continue;
        // leave lanes: ring around the building must be free, and nothing between headquarters and ore
        const m = d.size / 2 + 1; let ok = true;
        for (let i = -m + .5; i < m && ok; i++) for (const [X, Y] of [[x + i, y - m + .5], [x + i, y + m - .5], [x - m + .5, y + i], [x + m - .5, y + i]]) if (s.occ[s.ci(X, Y)]) { ok = false; break; }
        if (ok && s.list.some(n => n.kind === 'n' && hyp(n.x - x, n.y - y) < 4 + d.size / 2 && hqs.some(h => hyp(h.x - n.x, h.y - n.y) < 11 && hyp(h.x - x, h.y - y) < hyp(h.x - n.x, h.y - n.y)))) ok = false;
        if (ok) spot = { x, y };
      }
    }
    const w = spot && this.freeWorker(spot); if (!w) return false;
    if (s.orderBuild(w.id, id, spot.x, spot.y)) { this.lastPlace = s.tick; return true; }
    return false;
  }
  produce() {
    const s = this.s, pl = this.pl, p = s.players[pl], bs = s.builds(pl), F = this.F; if (!bs.length) return;
    const coming = id => bs.filter(b => b.def.id === id).length + s.units(pl, u => u.q.some(o => o.t === 'build' && o.def === id)).length;
    const pending = s.units(pl, u => u.q.some(o => o.t === 'build')).reduce((n, u) => n + BUILDINGS[u.q.find(o => o.t === 'build').def].cost[0], 0);
    let hold = [0, 0]; // savings for the next building
    const makers = bs.filter(b => b.prog >= 1 && trains(b.def.id).length).length;
    const supComing = bs.filter(b => b.prog < 1 && b.def.sup).reduce((n, b) => n + b.def.sup, 0) + s.units(pl, u => u.q.some(o => o.t === 'build' && o.def === F.supply)).length * 8;
    if (p.cap + supComing < MAX_SUPPLY && p.sup + 3 + makers * 1.8 > p.cap + supComing) { if (p.res[0] - pending >= 100) this.place(F.supply); hold = [100, 0]; }
    else for (const [g, n] of PLAN[this.f]) {
      const id = g === 'HQ' ? F.hq : g; if (g === 'HQ' && n > this.L.bases) continue; if (coming(id) >= n) continue;
      const d = BUILDINGS[id]; if (!s.has(pl, d.req)) { if (coming(d.req)) continue; else { if (p.res[0] - pending >= BUILDINGS[d.req].cost[0]) this.place(d.req); break; } }
      if (d.gas && !s.list.some(e => e.kind === 'n' && e.t === 'gas' && !e.cover && bs.some(h => h.def.hq && hyp(e.x - h.x, e.y - h.y) < 11))) continue;
      if (p.res[0] - pending >= d.cost[0] && p.res[1] >= d.cost[1]) { if (this.place(id)) break; } else if (p.res[0] < d.cost[0] + 300) hold = d.cost;
      if (p.res[0] > d.cost[0] + 300) continue; // stuck on aether or space: do not hoard, look at the next step
      break;
    }
    for (const b of bs) if (b.def.up && b.prog >= 1 && !b.q.length) for (const up of ['atk', 'arm']) if (p.up[up] < 3 && !p.busy[up] && p.res[0] > upCost(p.up[up])[0] + 100 && p.res[1] > upCost(p.up[up])[1] + 25) { s.research(b.id, up); break; }
    // Train toward the wanted mix
    const cnt = {}; for (const u of s.units(pl)) cnt[u.def.id] = (cnt[u.def.id] || 0) + (u.def.pair ? .5 : 1); for (const b of bs) for (const j of b.q) if (j.u) cnt[j.u] = (cnt[j.u] || 0) + 1;
    for (const b of bs) {
      if (b.prog < 1 || !b.on && b.def.f === 'o') continue;
      for (let k = 0; k < 3; k++) {
        if (b.def.larva ? b.larva < 1 : b.q.length > (p.res[0] > 600 ? 1 : 0)) break;
        const opt = trains(b.def.id).filter(u => MIX[this.f][u.id] && s.has(pl, u.req) && p.sup + u.sup * (u.pair || 1) <= p.cap).sort((a, c) => (cnt[a.id] || 0) / MIX[this.f][a.id] - (cnt[c.id] || 0) / MIX[this.f][c.id]);
        const u = opt.find(u => p.res[0] - u.cost[0] >= hold[0] && (!u.cost[1] || p.res[1] - u.cost[1] >= hold[1] * .5)); if (!u || !s.train(b.id, u.id)) break; cnt[u.id] = (cnt[u.id] || 0) + 1;
      }
      if (!b.rally && !b.def.hq && trains(b.def.id).length) { const r = this.rallyPoint(); s.setRally(b.id, r.x, r.y); }
    }
  }
  enemy() { // where to go
    const s = this.s; if (this.L.target) return this.L.target;
    const known = s.list.filter(e => e.kind === 'b' && s.hostile(this.pl, e.pl) && e.spot?.[this.pl] && !e.def.inert); const from = this.front || this.home;
    if (known.length) return known.sort((a, b) => this.dist(a, from) - this.dist(b, from))[0];
    const all = s.list.filter(e => e.kind !== 'n' && s.hostile(this.pl, e.pl) && !e.def.inert); return all.sort((a, b) => (a.kind > b.kind ? 1 : -1))[0] || { x: s.N / 2, y: s.N / 2 };
  }
  rallyPoint() {
    if (this.rp && this.s.tick - this.rpAt < 900) return this.rp;
    const s = this.s, e = this.enemy(), hs = s.builds(this.pl, b => b.def.hq), h = hs.sort((a, b) => this.dist(a, e) - this.dist(b, e))[0] || this.home;
    const a = Math.atan2(e.y - h.y, e.x - h.x), [x, y] = s.freeSpot(h.x + Math.cos(a) * 7, h.y + Math.sin(a) * 7); this.rp = { x, y }; this.rpAt = s.tick;
    for (const b of s.builds(this.pl)) if (b.rally) b.rally = { x, y };
    return this.rp;
  }
  army() {
    const s = this.s, pl = this.pl, T = s.tick, us = s.units(pl, u => !u.def.worker && !u.guard); if (!us.length) return;
    if (this.squad) for (const u of us) if (u.heir?.some(i => this.squad.has(i))) { this.squad.add(u.id); u.heir = null; } // an Amalgam takes the place of its parts
    const pow = us.reduce((n, u) => n + (u.def.sup || 0), 0);
    if (T % 20 < 10) { // defend
      const foe = s.list.find(e => e.kind === 'u' && s.hostile(pl, e.pl) && s.sees(pl, e) && s.near(e.x, e.y, 9, b => b.kind === 'b' && b.pl === pl).length);
      if (foe && (this.mode === 'gather' || T % 40 < 10)) { const g = us.filter(u => (!u.q.length || u.q[0].t === 'move') && this.dist(u, foe) < 45 && !u.sieged); if (g.length) s.order(g.map(u => u.id), { t: 'amove', x: foe.x, y: foe.y }); this.alarm = T; }
    }
    if (this.mode === 'gather') {
      const r = this.rallyPoint(), idle = us.filter(u => !u.q.length && !u.sieged && this.dist(u, r) > 9 && T - (this.alarm || -999) > 200); if (idle.length) s.order(idle.map(u => u.id), { t: 'amove', x: r.x, y: r.y });
      const wait = Math.max(0, (T - Math.max(this.since || 0, this.L.first * TICK)) / TICK - 180), need = Math.min(this.wave, 85) * Math.max(.35, 1 - wait / 300); // nobody waits forever for the perfect army
      if (!this.L.passive && T > this.L.first * TICK && (pow >= need || s.players[pl].sup > MAX_SUPPLY - 8)) { this.mode = 'attack'; this.start = pow; this.squad = new Set(us.map(u => u.id)); this.front = null; s.ev('wave', { pl }); }
    } else {
      const sq = us.filter(u => this.squad.has(u.id)), now = sq.reduce((n, u) => n + u.def.sup, 0);
      if (now < this.start * .3 || !sq.length) { this.mode = 'gather'; this.since = T; this.wave += this.L.grow; const r = this.rallyPoint(); for (const u of sq) if (u.sieged) s.ability([u.id], 'siege'); s.order(sq.map(u => u.id), { t: 'move', x: r.x, y: r.y }); return; }
      const cx = sq.reduce((n, u) => n + u.x, 0) / sq.length, cy = sq.reduce((n, u) => n + u.y, 0) / sq.length; this.front = { x: cx, y: cy };
      if (T % 100 < 10 && pow > now * 1.5 + 8) { us.forEach(u => this.squad.add(u.id)); this.start = pow; } // reinforcements
      const e = this.enemy(), free = sq.filter(u => !u.sieged && (!u.q.length || (u.q[0].t === 'amove' && T % 100 < 10)));
      // keep together: leaders wait for the rest
      const lag = sq.filter(u => hyp(u.x - cx, u.y - cy) > 13).length > sq.length * .3 && this.dist(this.front, e) > 18;
      this.lagN = lag ? (this.lagN || 0) + 1 : 0; // wait 15 s at most, the others may have no way to get here
      if (free.length) { const [x, y] = lag && this.lagN < 30 ? s.freeSpot(cx, cy) : [e.x, e.y]; s.order(free.map(u => u.id), { t: 'amove', x, y }); }
    }
  }
  micro() {
    const s = this.s, pl = this.pl, T = s.tick, foes = (u, r, f = () => true) => s.near(u.x, u.y, r, e => e.kind !== 'n' && s.hostile(pl, e.pl) && s.sees(pl, e) && f(e));
    if (this.f === 'c') s.fuse(s.units(pl, u => u.hp < u.hpMax * .55 && u.def.ab?.includes('fuse')), true);
    for (const u of s.units(pl, u => u.def.ab)) for (const ab of u.def.ab) {
      if ((u.ab[ab] || 0) > T || u.q[0]?.t === 'cast') continue; const id = [u.id];
      if (ab === 'fuse') continue;
      if (ab === 'rewind') { const p = u.past?.length > 6 && u.past[0], now = u.hp + u.sh, max = u.hpMax + u.shMax; if (p && now < max * .35 && p[2] + p[3] > now + max * .35) s.ability(id, ab); }
      else if (ab === 'lock') { // silence a tower that shoots at us, or save a building of our own
        const b = s.near(u.x, u.y, 11, b => b.kind === 'b' && b.prog >= 1 && !b.def.special && !(b.thaw > T) && s.sees(pl, b) && (s.hostile(pl, b.pl) ? b.def.w && T - b.shotAt < 40 : b.pl === pl && b.hp < b.hpMax * .4 && T - b.hurtAt < 20))[0];
        if (b) { const q = u.q; s.ability(id, ab, b.x, b.y); u.q.push(...q.filter(o => o.t === 'amove')); }
      }
      else if (ab === 'stim') { if (u.hp > 35 && T - u.shotAt < 15) s.ability(id, ab); }
      else if (ab === 'siege') { const n = foes(u, u.sieged ? 13.5 : 11, e => !e.def.air).length; if (!!n !== !!u.sieged) s.ability(id, ab); }
      else if (ab === 'vent') { if (foes(u, 2.6, e => !e.def.air).length > 1) s.ability(id, ab); }
      else if (ab === 'focus') { if (T - u.shotAt < 12) s.ability(id, ab); }
      else if (ab === 'stampede') { if (foes(u, 7, e => !e.def.air).length > 1) s.ability(id, ab); }
      else if (ab === 'detonate') { if (foes(u, 1.9, e => e.kind === 'u' && !e.def.air).length > 3) s.ability(id, ab); }
      else if (ab === 'leap') { const e = s.get(u.tgt), d = e ? hyp(e.x - u.x, e.y - u.y) : 0; if (e?.kind === 'u' && d > 2 && d < 5.5) { const q = u.q; s.ability(id, ab, e.x, e.y); u.q.push(...q.filter(o => o.t === 'amove')); } }
      else if (ab === 'brood') { if (foes(u, 9).length > 1) s.ability(id, ab); }
      else if (ab === 'surge') { if (s.near(u.x, u.y, 6, e => e.pl === pl && e.shMax && e.sh < e.shMax * .4).length > 3) s.ability(id, ab); }
      else if (ab === 'blink') { const e = s.get(u.hurtBy); if (u.sh <= 0 && u.hp < u.hpMax * .7 && e && T - u.hurtAt < 20) { const a = Math.atan2(u.y - e.y, u.x - e.x); s.ability(id, ab, u.x + Math.cos(a) * 7, u.y + Math.sin(a) * 7); s.order(id, { t: 'amove', x: e.x, y: e.y }, true); } }
      else if (ab !== 'dash') { // area spells: densest spot
        const c = foes(u, 11, e => e.kind === 'u' && !(ab === 'bombs' && e.def.air)); let best = null, bn = ab === 'bombs' ? 2 : 3;
        for (const e of c) { const n = c.filter(o => hyp(o.x - e.x, o.y - e.y) < 2.4).reduce((k, o) => k + Math.max(1, o.def.sup), 0); if (n > bn) { bn = n; best = e; } }
        if (best && !s.zones.some(z => z.pl === pl && hyp(z.x - best.x, z.y - best.y) < 3)) { const q = u.q; s.ability(id, ab, best.x, best.y); u.q.push(...q.filter(o => o.t === 'amove')); }
      }
    }
  }
}
