// Computer opponent. Uses the same commands as a human player and only attacks what it can see
// (it does know where the enemy started, like anyone who has played the map before).
import {
  DEF, UNITS, BUILDINGS, FACTIONS, ABILITIES, WRECK, TICK, TIER, trains, needs, lessons, drivable, upCost, MAX_SUPPLY, HIGH
} from './data.js';
import { favours } from './ai.favours.js';
import { outposts } from './ai.posts.js';
import { lifting } from './ai.aloft.js';
import { has } from './sim/shared.js';

const hyp = Math.hypot;
// Building goals in order: [building, count]. T is the tier of the main building, SUPER the works for the one great unit
const PLAN = {
  s: [
    ['s_sup', 1], ['s_bar', 1], ['s_gas', 1], ['T', 2], ['s_fac', 1], ['s_bar', 2], ['s_tech', 1], ['s_tur', 1], ['HQ', 2], ['s_gas', 2],
    ['s_fac', 2],
    ['s_bar', 3], ['s_tur', 2], ['T', 3], ['s_spit', 1], ['s_air', 1], ['s_gas', 3], ['s_bar', 4], ['HQ', 3], ['s_spit', 2],
    ['SUPER', 1], ['s_gas', 4], ['s_fac', 3], ['s_air', 2],
  ],
  m: [
    ['m_sup', 1], ['m_pit', 1], ['m_gas', 1], ['m_aci', 1], ['T', 2], ['HQ', 2], ['m_den', 1], ['m_nest', 1], ['m_gas', 2], ['m_sup', 4],
    ['T', 3], ['m_tur', 2], ['m_bone', 1], ['m_sup', 8], ['m_womb', 1], ['m_gas', 4], ['HQ', 3], ['SUPER', 1], ['m_sup', 11],
  ],
  r: [
    ['r_pow', 1], ['r_line', 1], ['r_gas', 1], ['r_line', 2], ['T', 2], ['r_heavy', 1], ['HQ', 2], ['r_gas', 2], ['r_pow', 3],
    ['r_tech', 1],
    ['r_tur', 2], ['r_line', 3], ['r_gas', 4], ['r_spire', 1], ['T', 3], ['r_dock', 1], ['r_heavy', 2], ['HQ', 3], ['r_pow', 6],
    ['r_spire', 2], ['SUPER', 1], ['r_silo', 1],
  ],
  e: [
    ['e_sup', 1], ['e_bar', 1], ['e_gas', 1], ['e_bar', 2], ['T', 2], ['e_fac', 1], ['e_bar', 3], ['e_tur', 1], ['HQ', 2], ['e_gas', 2],
    ['e_tech', 1],
    ['e_fac', 2], ['e_port', 1], ['e_bar', 4], ['T', 3], ['e_tur', 3], ['e_gas', 4], ['SUPER', 1], ['e_port', 2], ['HQ', 3],
  ],
};
// Elites against Mutants: splash first
const SWARMED = [
  ['e_sup', 1], ['e_bar', 1], ['e_gas', 1], ['e_bar', 2], ['T', 2], ['e_fac', 1], ['e_bar', 3], ['e_tur', 2], ['e_bar', 4], ['e_gas', 2],
  ['HQ', 2], ['e_tech', 1], ['e_fac', 2], ['e_tur', 4], ['T', 3], ['e_port', 1], ['e_gas', 4], ['SUPER', 1], ['HQ', 3], ['e_bar', 5],
  ['e_fac', 3],
];
// Wanted army mix (weights), and what changes against a certain enemy. Measured with equal-cost fights: half standard army, half one kind
// of unit
const MIX = {
  s: { s_gun: 8, s_burn: 3, s_catch: 1, s_walk: 1.5, s_beast: 1.5, s_tank: 6, s_ship: 2.5, s_fort: .4 },
  m: { m_claw: 5, m_acid: 9, m_burst: 1, m_brute: 3, m_cobra: 2, m_spore: 2, m_wasp: 1.5, m_veil: .6, m_vat: 1.8, m_deep: .8, m_col: 1.2, m_drake: .4 },
  r: { r_mite: 12, r_auto: 10, r_tri: 2.5, r_tetra: 3, r_weld: 1, r_harb: .6, r_bomb: 3, r_titan: .4 },
  e: { e_guard: 7, e_rail: 1.6, e_aegis: 1, e_exo: 2.5, e_tank: 4, e_wing: 1.2, e_frig: 2.4, e_dread: .4 },
};
const VERSUS = {
  s: {
    m: { s_gun: 6, s_burn: 4, s_walk: .5, s_tank: 7, s_ship: 3 }, r: { s_walk: 1.2, s_beast: .8, s_catch: .5, s_tank: 5 },
    e: { s_gun: 5, s_burn: 8, s_catch: 2.5, s_walk: .5, s_beast: 1.5, s_tank: 3 },
  },
  m: {
    s: { m_claw: 6, m_acid: 4, m_spore: 4, m_brute: .5, m_wasp: 3, m_veil: 1 },
    r: { m_claw: 2, m_acid: 10, m_spore: 2, m_brute: .7, m_cobra: 2, m_vat: 2, m_burst: 0, m_wasp: .3, m_veil: .3 },
    e: { m_claw: 2.5, m_spore: 2.5, m_burst: .5, m_wasp: .4, m_veil: .2 },
  },
  r: { s: { r_mite: 5, r_auto: 7, r_tri: 2, r_tetra: 4.5, r_harb: .7, r_bomb: 4 }, m: { r_mite: 8, r_tri: 3, r_harb: .5, r_tetra: 1.6 }, e: { r_mite: 10, r_tetra: 3.5 } },
  e: { m: { e_tank: 6, e_aegis: 1.5, e_rail: .8 }, r: { e_tank: 5, e_frig: 3, e_rail: .8, e_wing: .8 }, s: { e_wing: .7, e_rail: 1.8 } },
};
const fights = u => !u.def.worker && !u.def.house && u.def.id !== 'r_thresh';
const LEVELS = {
  easy: { every: 34, workers: 22, first: 420, wave: 14, grow: 7, income: 1, micro: 0, bases: 2, wise: 0, raid: 260, rest: 90 },
  normal: { every: 18, workers: 34, first: 300, wave: 20, grow: 10, income: 1, micro: 1, bases: 3, wise: 1, raid: 110, rest: 25 },
  hard: { every: 9, workers: 46, first: 240, wave: 26, grow: 12, income: 1.25, micro: 1, bases: 3, wise: 1, raid: 90, rest: 12 },
};
// In the arena somebody is watching: set out early with what is there, come back soon, and do not wait for the perfect moment.
// Against whom: seconds until the first attack, supply of that wave, and how much more every time. Few and dear or many and small, both are
// only strong together: Robots and Elites wait longer, unless the other one does the same. Measured with whole fights
const EAGER = {
  s: { s: [150, 16, 8], m: [150, 16, 8], r: [240, 26, 11], e: [200, 21, 9] }, m: { s: [150, 16, 8], m: [150, 16, 8], r: [240, 26, 11], e: [240, 26, 11] },
  r: { s: [390, 44, 15], m: [390, 44, 15], r: [200, 24, 10], e: [200, 24, 10] }, e: { s: [375, 40, 14], m: [420, 44, 15], r: [200, 20, 10], e: [200, 20, 10] },
};
export const bold = (f, foe) => {
  const [first, wave, grow] = EAGER[f][foe];
  return { bold: 1, first, wave, grow, raid: 70 };
};

// What a body is worth in a fight, about 2 for a rifleman; the wounded count for less
const price = d => (d.cost[0] + d.cost[1] * .8) / (d.pair || 1),
  might = e =>
    (e.kind === 'b'
      ? (e.def.w && e.prog >= 1 ? e.def.w[0].charge ? 5 : 2.8 : 0)
      : e.def.worker || e.def.inert || e.def.house ? 0
      : e.def.life ? .4
      : price(e.def) / 45) * (.35 + .65 * e.hp / e.hpMax);
const foesM = a => a.s.players.some(p => !p.wild && p.f === 'm' && a.s.hostile(a.pl, p.id));
export class AI {
  // opt overrides level values; opt.passive = never attacks, opt.target = {x,y} to attack
  constructor(sim, pl, level = 'normal', opt = {}) {
    this.s = sim;
    this.pl = pl;
    this.L = { ...LEVELS[level], ...opt };
    this.f = sim.players[pl].f;
    this.F = FACTIONS[this.f];
    this.great = Object.values(UNITS).find(u => u.only && u.f === this.f);
    // knows the terrain
    sim.players[pl].income = this.L.income;
    sim.players[pl].seen.fill(1);
    const foes = [...new Set(sim.players.filter(p => !p.wild && sim.hostile(pl, p.id)).map(p => p.f))];
    this.mix = { ...MIX[this.f], ...(foes.length === 1 ? VERSUS[this.f][foes[0]] : 0) };
    this.wave = this.L.wave;
    this.mode = 'gather';
    this.lastPlace = -999;
    this.off = pl * 3;
    const hq = sim.builds(pl, b => b.def.hq)[0];
    this.home = hq ? { x: hq.x, y: hq.y } : { x: sim.N / 2, y: sim.N / 2 };
  }

  update() {
    const T = this.s.tick + this.off;
    const run = this.L.micro && this.L.wise && this.doomed(); // a warhead is on its way: nobody gets new orders until it has landed
    if (T % this.L.every === 0) {
      if (!run) this.economy();
      this.produce();
    }
    if (T % 10 === 0) {
      if (this.L.wise) this.scout();
      if (!run) this.army();
    }
    if (this.L.wise && T % 200 === 0) this.counter();
    if (this.L.wise && this.f === 's' && T % 460 === 0) this.snare();
    if (this.L.micro && T % 7 === 0) this.micro();
    if (this.L.micro && T % 13 === 0 && !run) this.favours();
    if (this.L.wise && this.f === 'e' && T % 25 === 0) this.aloft();
  }

  dist(a, b = this.home) { return hyp(a.x - b.x, a.y - b.y); }
  economy() {
    const s = this.s, pl = this.pl, p = s.players[pl], F = this.F;
    const ws = s.units(pl, u => u.def.worker), bs = s.builds(pl), hqs = bs.filter(b => b.def.hq);
    if (!hqs.length && p.res[0] < 400) return;
    const done = hqs.filter(b => b.prog >= 1);
    // Idle and surplus workers: spread over the bases
    const load = done.map(h => ({
      h, n: 0, ore: s.list.filter(e => e.kind === 'n' && e.t === 'ore' && !e.dead && hyp(e.x - h.x, e.y - h.y) < 11),
    }));
    for (const w of ws) if (w.q[0]?.t === 'gather') {
      const n = s.get(w.q[0].id);
      if (n?.kind === 'n') {
        const l = load.find(l => l.ore.includes(n));
        if (l) l.n++;
      }
    }
    const send = w => {
      const l = load.filter(l => l.ore.length).sort((a, b) => a.n / a.ore.length - b.n / b.ore.length)[0];
      if (l) { s.order([w.id], { t: 'gather', id: l.ore[Math.floor(s.rand() * l.ore.length)].id }); l.n++; }
    };
    ws.filter(w => !w.q.length).forEach(send);
    const over = load.find(l => l.n > l.ore.length * 2 + 2), under = load.find(l => l.ore.length && l.n < l.ore.length);
    if (over && under) {
      const w = ws.find(w => w.q[0]?.t === 'gather' && !w.load && over.ore.includes(s.get(w.q[0].id)));
      if (w) send(w);
    }
    for (const g of bs.filter(b => b.def.gas && !b.def.auto && b.prog >= 1)) {
      const on = ws.filter(w => w.q[0]?.t === 'gather' && w.q[0].id === g.id),
        max = this.L.wise
          ? (p.res[1] > (this.f === 'm' ? 220 : 100) && p.res[1] > p.res[0] * 1.5 ? 1 : 3)
          : p.res[1] > 350 && p.res[1] > p.res[0] * 1.5 ? 1
          : 3;
      if (on.length > max) {
        const w = on.find(w => !w.load);
        if (w) send(w);
      }
      // enough aether for now
      else if (on.length < max && ws.length > 8) {
        const w = ws.find(w => w.q[0]?.t === 'gather' && !w.load && s.get(w.q[0].id)?.kind === 'n');
        if (w) s.order([w.id], { t: 'gather', id: g.id });
      }
    }
    if (this.f === 's') this.scavenge(ws, hqs);
    if (this.f === 'r') this.feed(hqs);
    // Finish abandoned construction and repair (Survivors)
    if (this.f === 's')
      for (const b of bs) if ((b.prog < 1 || b.hp < b.hpMax * .6) && !ws.some(w => w.q[0]?.t === 'repair' && w.q[0].id === b.id)) {
        const w = this.freeWorker(b);
        if (w) s.order([w.id], { t: 'repair', id: b.id });
      }
    // Workers
    const queued = hqs.reduce((n, h) => n + h.q.filter(j => j.u === F.worker).length, 0)
        + s.pods(pl).filter(p => p.uid === F.worker).length,
      want = Math.min(
        this.L.workers, load.reduce((n, l) => n + l.ore.length * 2, 0) + bs.filter(b => b.def.gas && !b.def.auto).length * 3 + 2
      );
    if (ws.length + queued < want && queued < done.length + (this.f === 'm'))
      for (const h of done) if (h.q.length < 1 && !(h.hush > s.tick) && p.res[0] >= 50 && p.sup < p.cap) { s.train(h.id, F.worker); break; }
  }

  // Survivors: send a few workers to wrecks that nobody guards
  scavenge(ws, hqs) {
    const s = this.s, p = s.players[this.pl];
    let busy = ws.filter(w => w.q[0]?.t === 'salvage').length;
    if (ws.length < 9) return;
    for (const r of s.remains) {
      if (busy > 2) return;
      if (!r.mech || r.fix || r.v < 12 || ws.some(w => w.q[0]?.id === r.id)
          || !(hqs.some(h => hyp(h.x - r.x, h.y - r.y) < 34) || this.front && hyp(this.front.x - r.x, this.front.y - r.y) < 12))
        continue;
      if (s.near(r.x, r.y, 9, e => s.hostile(this.pl, e.pl)).length) continue;
      const d = DEF[r.def], c = s.fixCost(d), w = this.freeWorker(r);
      if (!w) return;
      s.order([w.id], {
        t: 'salvage', id: r.id, how: drivable(d) && p.res[0] >= c[0] && p.res[1] >= c[1] && p.sup + d.sup <= p.cap ? 'fix' : 'strip',
      });
      busy++;
    }
  }

  // Survivors: traps on the way that the enemy has to take
  snare() {
    const s = this.s, pl = this.pl, p = s.players[pl], n = s.list.filter(e => e.def?.trap && e.pl === pl).length;
    if (p.res[0] < 220 || n > 11 || !s.has(pl, 's_bar') || !this.safe()) return;
    const hqs = s.builds(pl, b => b.def.hq && b.prog >= 1), h = hqs[Math.floor(s.rand() * hqs.length)], e = this.enemy();
    if (!h) return;
    const F = s.field(e.x, e.y);
    let x = h.x, y = h.y, c = s.ci(...s.freeSpot(h.x, h.y));
    // follow the path to the enemy for a few steps
    for (let i = 0, to = 11 + s.rand() * 7; i < to; i++) {
      let best = c;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const k = c + b * s.N + a;
        if (F[k] < F[best]) best = k;
      }
      c = best;
    }
    x = c % s.N + .5;
    y = Math.floor(c / s.N) + .5;
    const id = s.has(pl, 's_tech') && p.res[1] > 60 && s.rand() < .3 ? 's_jar' : s.rand() < .5 ? 's_mine' : 's_jaw';
    for (let k = 0; k < 14; k++) {
      const X = Math.floor(x + (s.rand() - .5) * 4) + .5, Y = Math.floor(y + (s.rand() - .5) * 4) + .5;
      if (s.canPlace(pl, id, X, Y)) continue;
      const w = this.freeWorker({ x: X, y: Y });
      if (w && this.dist(w, { x: X, y: Y }) < 30) s.orderBuild(w.id, id, X, Y);
      return;
    }
  }

  // Robots: keep harvesters alive and fed
  feed(hqs) {
    const s = this.s, pl = this.pl, p = s.players[pl], N = s.N, T = s.tick,
      us = s.units(pl, u => u.def.id === 'r_thresh'),
      foe = this.enemy(),
      done = hqs.filter(h => h.prog >= 1);
    for (const u of us) {
      if (u.hp < u.hpMax * .5 && T - u.hurtAt < 60) { s.order([u.id], { t: 'move', x: this.home.x + 4, y: this.home.y + 4 }); continue; }
      if (!u.starved || u.q.length) continue;
      let best = null, bd = 1e9;
      for (let c = 0; c < N * N; c++) if (s.flora[c]) {
        const x = c % N + .5, y = Math.floor(c / N) + .5, h = this.dist({ x, y });
        if (h > hyp(x - foe.x, y - foe.y) || h > 48) continue;
        const d = hyp(x - u.x, y - u.y) + h * .5;
        if (d < bd) { bd = d; best = { x, y }; }
      }
      u.starved = 0;
      if (best) s.order([u.id], { t: 'move', ...best }); else this.bare = T;
    }
    const want = this.bare > T - 2400 ? 1 : Math.min(this.L.bases + 1, 1 + Math.floor(T / 3600)),
      n = us.length + hqs.reduce((n, h) => n + h.q.filter(j => j.u === 'r_thresh').length, 0);
    if (n < want && s.units(pl, u => u.def.worker).length > 9 && p.res[0] >= 125) {
      const h = done.find(h => !h.q.length && !(h.hush > T));
      if (h) s.train(h.id, 'r_thresh');
    }
  }

  freeWorker(at) {
    return this.s.units(this.pl, u => u.def.worker && !u.load && (!u.q.length || u.q[0].t === 'gather')).sort(
      (a, b) => this.dist(a, at) - this.dist(b, at)
    )[0];
  }

  place(id) {
    const s = this.s, d = BUILDINGS[id], pl = this.pl;
    if (s.tick - this.lastPlace < 50) return false;
    let spot = null;
    const hqs = s.builds(pl, b => b.def.hq);
    if (d.gas) {
      for (const h of hqs) {
        const g = s.list.find(e => e.kind === 'n' && e.t === 'gas' && !e.dead && !e.cover && hyp(e.x - h.x, e.y - h.y) < 11);
        if (g) { spot = g; break; }
      }
    } else if (d.hq) {
      const free = s.map.bases.filter(b =>
        !s.list.some(e => e.kind === 'b' && e.def.hq && hyp(e.x - b.x, e.y - b.y) < 8)
          && s.list.some(e => e.kind === 'n' && e.t === 'ore' && !e.dead && hyp(e.x - b.x, e.y - b.y) < 11));
      // the marked place may touch the ore: look around it
      for (const b of free.sort((a, b) => this.dist(a) - this.dist(b)).slice(0, 2)) {
        for (let k = 0; k < 60 && !spot; k++) {
          const r = k * .1, x = Math.round(b.x + Math.cos(k * 2.4) * r), y = Math.round(b.y + Math.sin(k * 2.4) * r);
          if (!s.canPlace(pl, id, x, y)) spot = { x, y };
        }
        if (spot) break;
      }
    } else {
      const anchors = [...hqs, ...s.builds(pl, b => b.def.creep && b.prog >= 1)];
      const e = this.enemy(), h0 = anchors[Math.floor(s.rand() * anchors.length)];
      if (!h0) return false;
      for (let k = 0; k < 90 && !spot; k++) {
        const r = 4 + s.rand() * (d.creep ? 11 : d.size > 3 ? 12 : 9),
          toFoe = Math.atan2(e.y - h0.y, e.x - h0.x),
          a = d.w ? toFoe + (s.rand() - .5) * 1.4 : s.rand() * 6.283;
        const o = d.size % 2 ? .5 : 0, x = Math.floor(h0.x + Math.cos(a) * r) + o, y = Math.floor(h0.y + Math.sin(a) * r) + o;
        if (s.canPlace(pl, id, x, y)) continue;
        // leave lanes: ring around the building must be free, and nothing between headquarters and ore
        const m = d.size / 2 + 1;
        let ok = true;
        for (let i = -m + .5; i < m && ok; i++) for (const [X, Y] of [
            [x + i, y - m + .5], [x + i, y + m - .5], [x - m + .5, y + i], [x + m - .5, y + i],
          ]) if (s.occ[s.ci(X, Y)]) { ok = false; break; }
        if (ok
            && s.list.some(n =>
              n.kind === 'n' && hyp(n.x - x, n.y - y) < 4 + d.size / 2
                && hqs.some(h => hyp(h.x - n.x, h.y - n.y) < 11 && hyp(h.x - x, h.y - y) < hyp(h.x - n.x, h.y - n.y))))
          ok = false;
        if (ok) spot = { x, y };
      }
    }
    const w = spot && this.freeWorker(spot);
    if (!w) return false;
    if (s.orderBuild(w.id, id, spot.x, spot.y)) { this.lastPlace = s.tick; return true; }
    return false;
  }

  produce() {
    const s = this.s, pl = this.pl, p = s.players[pl], bs = s.builds(pl), F = this.F;
    if (!bs.length) return;
    const coming = id => bs.filter(b => b.def.id === id).length + s.units(pl, u => u.def.house === id || u.q.some(o => o.t === 'build' && o.def === id)).length;
    const pending = s.units(pl, u => u.q.some(o => o.t === 'build')).reduce((n, u) =>
      n + BUILDINGS[u.q.find(o => o.t === 'build').def].cost[0], 0);
    let hold = [0, 0]; // savings for the next building
    // a builder who is almost there needs his money now, a new base is saved for from the start
    const due = s.units(pl, u => {
      const o = u.q.find(o => o.t === 'build');
      return o && (BUILDINGS[o.def].hq || hyp(o.x - u.x, o.y - u.y) < 7);
    }).reduce((n, u) => n + BUILDINGS[u.q.find(o => o.t === 'build').def].cost[0], 0);
    const makers = bs.filter(b => b.prog >= 1 && trains(b.def.id).length).length;
    const supComing = bs.filter(b => b.prog < 1 && b.def.sup).reduce((n, b) => n + b.def.sup, 0)
      + s.units(pl, u => u.q.some(o => o.t === 'build' && o.def === F.supply)).length * 8;
    const E = p.en;
    if (this.f === 'r' && coming('r_pow') && !bs.some(b => b.def.id === 'r_pow' && b.prog < 1) && p.res[1] < 90
        && (E.make + E.eat * .7 < E.need * 1.15 + .4 || p.res[0] > 700 && coming('r_pow') < 9)) {
      if (p.res[0] - pending >= 125) this.place('r_pow');
      hold = [125, 0];
    } else if (p.cap + supComing < MAX_SUPPLY && p.sup + 3 + makers * 1.8 > p.cap + supComing) {
      if (p.res[0] - pending >= 100) this.place(F.supply);
      hold = [100, 0];
    } else {
      let wait = 0;
      for (const [g, n] of (this.f === 'e' && foesM(this) ? SWARMED : PLAN[this.f])) {
        // No second base yet: only soldiers and the houses they come from, no luxury
        if (g === 'T') { // raise the main building
          if (p.tier >= n || bs.some(b => b.q.some(j => j.tier))) continue;
          const b = bs.filter(b => b.def.hq && b.prog >= 1).sort((a, b) => b.tier - a.tier)[0], need = TIER.req[this.f][n];
          if (!b) continue;
          if (!s.has(pl, need)) {
            if (coming(need)) continue;
            if (p.res[0] - pending >= BUILDINGS[need].cost[0] && p.res[1] >= BUILDINGS[need].cost[1]) this.place(need);
            break;
          }
          if (b.q.length) b.hush = s.tick + 400;
          // no more workers until it is empty
          else if (s.raise(b.id, true)) break;
          if (p.res[0] < TIER.cost[n][0] + 250) hold = TIER.cost[n]; else if (!b.q.length) continue; // it is the aether that is missing
          break;
        }
        const id = g === 'HQ' ? F.hq : g === 'SUPER' ? this.great.from : g;
        if (g === 'SUPER' && s.tick < 8 * 1200) continue;
        if (g === 'HQ' && n > this.L.bases) continue;
        if (g === 'HQ' && coming(id) < n && !this.safe()) { wait = 1; continue; }
        if (wait && coming(id) < n && !trains(id).length && p.res[0] < 500) continue;
        if (coming(id) >= n) continue;
        const d = BUILDINGS[id], miss = needs(d).find(i => !s.has(pl, i));
        if (p.tier < d.tier) continue;
        if (miss) {
          if (coming(miss)) continue;
          else {
            if (p.res[0] - pending >= BUILDINGS[miss].cost[0]) this.place(miss);
            break;
          }
        }
        if (d.gas
            && !s.list.some(e => e.kind === 'n' && e.t === 'gas' && !e.cover && bs.some(h => h.def.hq && hyp(e.x - h.x, e.y - h.y) < 11)))
          continue;
        // no room for it: go on with the next step
        if (p.res[0] - pending >= d.cost[0] && p.res[1] >= d.cost[1]) {
          if (this.place(id)) break;
          continue;
        }
        if (p.res[0] < d.cost[0] + 300) hold = d.cost;
        if (p.res[0] > d.cost[0] + 300) continue; // stuck on aether or space: do not hoard, look at the next step
        break;
      }
    }
    this.learn(bs);
    for (const b of bs) if (b.def.up && b.prog >= 1 && !b.q.length)
      for (const up of ['atk', 'arm']) if (p.up[up] < p.tier && !p.busy[up] && p.res[0] > upCost(p.up[up])[0] + 100
          && p.res[1] > upCost(p.up[up])[1] + 25) {
        s.research(b.id, up);
        break;
      }
    // Train toward the wanted mix
    const cnt = {};
    for (const u of s.units(pl)) cnt[u.def.id] = (cnt[u.def.id] || 0) + (u.def.pair ? .5 : 1);
    for (const b of bs) {
      for (const j of b.q) if (j.u) cnt[j.u] = (cnt[j.u] || 0) + 1;
      if (b.uid) cnt[b.uid] = (cnt[b.uid] || 0) + 1;
    }
    // put something aside for the one great unit
    const great = this.great,
      save = p.sup > 45 && s.has(pl, great.from) && s.may(pl, great) && !s.taken(pl, great.id) && p.sup + great.sup <= p.cap;
    if (save) hold = great.cost;
    // and for the warhead
    if (this.f === 'r' && this.L.wise && bs.some(b => b.def.id === 'r_silo' && b.prog >= 1 && b.ab.sunfall - s.tick < 500)) hold = [
      Math.max(hold[0], ABILITIES.sunfall.ore), Math.max(hold[1], ABILITIES.sunfall.en * (save ? 1.2 : 2.4)),
    ];
    const ratio = u => (cnt[u.id] || 0) / this.mix[u.id];
    // Robots get aether without lifting a hand, and their small ones need none: ore for the large one we lack most is put aside
    const lack = () => this.L.wise && this.f === 'r'
      ? bs.filter(b => b.prog >= 1 && !b.q.length && !(b.hush > s.tick)).flatMap(b => trains(b.def.id))
        .filter(u =>
          u.cost[1] && !u.only && this.mix[u.id] && s.may(pl, u) && p.sup + s.supOf(u) <= p.cap && p.res[1] >= hold[1] + u.cost[1])
        .sort((a, c) => ratio(a) - ratio(c))[0]
      : null;
    for (const b of bs) {
      if (b.prog < 1) continue;
      for (let k = 0; k < 6; k++) {
        if (b.hush > s.tick) break;
        if (this.f === 'm' && !b.def.cradle ? s.pods(pl).length >= s.slots(pl) : b.q.length > (p.res[0] > 600 ? 1 : 0)) break;
        // leave something for what we lack most
        const opt = trains(b.def.id)
            .filter(u => this.mix[u.id] && s.may(pl, u) && !(u.only && s.taken(pl, u.id)) && p.sup + s.supOf(u) <= p.cap)
            .sort((a, c) => ratio(a) - ratio(c)),
          first = lack(),
          kept = u => first && ratio(first) < ratio(u) ? first.cost[0] : 0,
          pays = u =>
            u.only
              ? p.res[0] >= u.cost[0] && p.res[1] >= u.cost[1]
              : p.res[0] - u.cost[0] >= hold[0] + due + kept(u) && (!u.cost[1] || p.res[1] - u.cost[1] >= hold[1] * (save ? 1 : .5))
                && (u === opt[0] || !u.cost[1] || p.res[1] - u.cost[1] >= opt[0].cost[1] * .5);
        // changing an assembly line over takes time
        let u = opt.find(pays);
        const run = b.run && opt.find(u => u.id === b.run.u);
        if (run && pays(run) && ratio(run) < ratio(opt[0]) * 1.6 + .25) u = run;
        if (!u || !s.train(b.id, u.id)) break;
        cnt[u.id] = (cnt[u.id] || 0) + 1;
      }
      if (!b.rally && !b.def.hq && trains(b.def.id).length) { const r = this.rallyPoint(); s.setRally(b.id, r.x, r.y); }
    }
  }

  // Have an ability researched as soon as there are enough of those who need it, the most useful one first
  learn(bs) {
    if (!this.L.micro) return;
    const s = this.s, p = s.players[this.pl], n = {};
    for (const u of s.units(this.pl)) n[u.def.id] = (n[u.def.id] || 0) + price(u.def);
    for (const b of bs) if (b.prog >= 1 && !b.q.length) {
      const l = lessons(b.def.id).filter(l => !p.know[l.ab] && !p.busy[l.ab] && p.tier >= l.tier).map(l => ({
        l, v: l.who.reduce((k, u) => k + (n[u.id] || 0), 0),
      })).filter(({ l, v }) => v > (l.cost[0] + l.cost[1]) * 1.5).sort((a, b) => b.v - a.v)[0]?.l;
      if (l && p.res[0] > l.cost[0] + 60 && p.res[1] > l.cost[1] + 15) s.study(b.id, l.ab);
    }
  }

  enemy() { // where to go
    const s = this.s;
    if (this.L.target) return this.L.target;
    const known = s.list.filter(e =>
      e.kind === 'b' && s.hostile(this.pl, e.pl) && !s.players[e.pl].wild && !e.uid && e.spot?.[this.pl] && !e.def.inert);
    const from = this.front || this.home;
    if (known.length) return known.sort((a, b) => this.dist(a, from) - this.dist(b, from))[0];
    const all = s.list.filter(e => e.kind !== 'n' && s.hostile(this.pl, e.pl) && !s.players[e.pl].wild && !e.def.inert);
    return all.sort((a, b) => (a.kind > b.kind) - (a.kind < b.kind))[0] || { x: s.N / 2, y: s.N / 2 };
  }

  rallyPoint() {
    if (this.rp && this.s.tick - this.rpAt < 900) return this.rp;
    const s = this.s, e = this.enemy(),
      hs = s.builds(this.pl, b => b.def.hq),
      h = hs.sort((a, b) => this.dist(a, e) - this.dist(b, e))[0] || this.home;
    // in front of the house, best on an edge from which one can shoot down
    const a = Math.atan2(e.y - h.y, e.x - h.x);
    let x = h.x + Math.cos(a) * 7, y = h.y + Math.sin(a) * 7, top = 0;
    if (this.L.wise) for (let r = 7; r <= 12; r++) for (const o of [0, .3, -.3, .6, -.6]) {
      const X = h.x + Math.cos(a + o) * r, Y = h.y + Math.sin(a + o) * r;
      if (s.blocked(X, Y) || s.h(X, Y) < s.h(h.x, h.y) - .3) continue;
      const drop = s.h(X, Y) - s.h(X + Math.cos(a + o) * 4, Y + Math.sin(a + o) * 4),
        v = (drop > HIGH.step ? 3 : 0) - Math.abs(o) * 2 - r * .05;
      if (v > top) {
        top = v;
        x = X;
        y = Y;
      }
    }
    [x, y] = s.freeSpot(x, y);
    this.rp = { x, y };
    this.rpAt = s.tick;
    for (const b of s.builds(this.pl)) if (b.rally) b.rally = { x, y };
    return this.rp;
  }

  // Remember which enemies were seen, and where
  scout() {
    const s = this.s, T = s.tick, M = (this.seen ||= new Map()), V = s.players[this.pl].vis;
    for (const e of s.list) if (e.kind === 'u' && !e.dead && s.hostile(this.pl, e.pl) && !s.players[e.pl].wild && !e.def.worker
        && !e.def.inert && V[s.ci(e.x, e.y)])
      M.set(e.id, { t: T, d: e.def, m: might(e), x: e.x, y: e.y });
    // an army that has just bled is an army to strike at
    this.slain = (this.slain || 0) * .985;
    for (const [id, r] of M) if (T - r.t < 40 && !s.get(id)) { this.slain += r.m; M.delete(id); }
    if (T % 100 < 10) for (const [id, r] of M) if (T - r.t > 2400 || V[s.ci(r.x, r.y)] && T - r.t > 60) M.delete(id); // long ago, or gone when we looked again
  }

  // Time for another base? Not while an attack is expected that we could not stop
  safe() {
    if (!this.L.wise || this.L.passive || this.s.tick > 7.5 * 1200 || this.slain > 6) return true;
    const m = this.s.units(this.pl, fights).reduce((n, u) => n + might(u), 0);
    return this.s.tick > 4 * 1200 && m > Math.max(this.foePower() * 1.1, this.s.tick / 1200 * 5);
  }

  // What an enemy who was left alone would have by now.
  guess() { const m = this.s.tick / 1200; return Math.max(0, Math.min(105, 22 + (m - 4) * 17) - this.slain * 1.5); }
  foePower() {
    let n = 0;
    for (const r of this.seen?.values() || []) n += r.m;
    return n;
  }

  // Aircraft: build what can hit them once we have seen them, and send our own where nobody can shoot up
  counter() {
    const F = [...(this.seen?.values() || [])],
      sum = F.reduce((n, r) => n + r.m, 0),
      up = d => [...(d.w || []), ...(d.guns || [])].some(w => w.vs.includes('a'));
    if (sum < 8) return;
    const base = (this.mix0 ||= { ...this.mix }),
      air = F.reduce((n, r) => n + (r.d.air ? r.m : 0), 0) / sum,
      flak = F.reduce((n, r) => n + (up(r.d) ? r.m : 0), 0) / sum;
    for (const id in base) {
      const d = UNITS[id];
      this.mix[id] = base[id] * (d.only ? 1 : up(d) ? 1 + air * 1.6 : 1 - air * .8) * (d.air ? 1.5 - flak : 1);
    }
  }

  // How does it stand around a point? [ours, theirs]
  odds(x, y, r = 13) {
    const s = this.s, V = s.players[this.pl].vis;
    let a = 0, b = 0;
    const z = s.h(x, y);
    // they stand above us
    for (const e of s.near(x, y, r, e => e.kind !== 'n')) if (e.pl === this.pl) {
      if (e.kind === 'b' || fights(e)) a += might(e);
    } else if (s.hostile(this.pl, e.pl) && V[s.ci(e.x, e.y)]) b += might(e) * (!e.def.air && e.z - z > HIGH.step ? 1.25 : 1);
    return [a, b];
  }

  army() {
    const s = this.s, pl = this.pl, T = s.tick, all = s.units(pl, u => fights(u) && !u.guard);
    if (T % 30 < 10) this.raids(all, might);
    const us = this.party ? all.filter(u => !this.party.ids.has(u.id)) : all;
    if (!us.length) return;
    const pow = us.reduce((n, u) => n + (u.def.sup || 0), 0);
    if (T % 20 < 10) { // defend
      const foes = s.list.filter(e =>
          e.kind === 'u' && s.hostile(pl, e.pl) && s.sees(pl, e) && s.near(e.x, e.y, 9, b => b.kind === 'b' && b.pl === pl).length),
        foe = foes[0];
      if (foe && (this.mode === 'gather' || T % 40 < 10)) {
        let g = us.filter(u =>
          (!u.q.length || u.q[0].t === 'move' && T - (this.fled || -999) > 100) && this.dist(u, foe) < 45 && !u.sieged
            && !(this.mode === 'attack' && this.squad.has(u.id)));
        const danger = foes.reduce((n, e) => n + might(e), 0);
        if (this.L.wise) {
          const pool = us.filter(u => this.dist(u, foe) < 45 && !(this.mode === 'attack' && this.squad.has(u.id))),
            ours = pool.reduce((n, u) => n + might(u), 0)
              + s.builds(pl, b => b.def.w && this.dist(b, foe) < 12).reduce((n, b) => n + might(b), 0);
          if (this.mode === 'attack' && danger > 8 && ours < danger * .9 && this.front
              && this.dist(this.front) < this.dist(this.front, this.enemy()) * 1.2) {
            this.fallBack(us.filter(u => this.squad.has(u.id)), foe);
            return;
          }
          if (ours < danger * .6) { // too few: stand together at the house instead of walking to the enemy one by one
            const h = s.builds(pl, b => b.def.hq).sort((a, b) => this.dist(a, foe) - this.dist(b, foe)).pop() || this.home,
              near = this.dist(foe, h) < 9;
            this.alarm = T;
            const l = (near ? g : pool.filter(u => !u.sieged && u.q[0]?.t !== 'move')).filter(u => near || this.dist(u, h) > 6);
            if (l.length) s.order(
              l.map(u => u.id),
              near
                ? { t: 'amove', x: foe.x, y: foe.y }
                : { t: 'move', x: h.x + Math.sign(foe.x - h.x) * 3.5, y: h.y + Math.sign(foe.y - h.y) * 3.5 }
            );
            return;
          }
          // a few raiders: the others stay where they are. An army: everybody at once
          if (danger < 5) {
            let n = pool.filter(u => u.q[0]?.t === 'amove' || u.sieged).reduce((n, u) => n + might(u), 0);
            g.sort((a, b) => this.dist(a, foe) - this.dist(b, foe));
            g = g.filter(u => n < danger * 2 + 3 && (n += might(u)));
          }
        }
        if (g.length) s.order(g.map(u => u.id), { t: 'amove', x: foe.x, y: foe.y });
        this.alarm = T;
      }
    }
    const half = this.L.bold && T < 7 * 1200;
    if (this.mode === 'gather') {
      const r = this.rallyPoint(), idle = us.filter(u => !u.q.length && !u.sieged && this.dist(u, r) > 9 && T - (this.alarm || -999) > 200);
      if (idle.length) s.order(idle.map(u => u.id), { t: 'amove', x: r.x, y: r.y });
      // nobody waits forever for the perfect army
      const bold = this.L.bold, wait = Math.max(0, (T - Math.max(this.since || 0, this.L.first * TICK)) / TICK - (bold ? 30 : 180)),
        need = Math.min(this.wave, 85) * Math.max(.35, 1 - wait / (bold ? 120 : 300));
      let go = T > this.L.first * TICK && (pow >= need || s.players[pl].sup > MAX_SUPPLY - 8);
      if (this.L.wise && !this.L.passive) { // compare: what we have, what we saw, and what they should have by now
        const mine = us.reduce((n, u) => n + might(u), 0), saw = this.foePower(), calm = T - (this.alarm || -999) > 60;
        go = calm
          && (go && (mine > (bold ? saw * 1.2 : Math.max(saw, this.guess()) * 1.15) || wait > (bold ? 40 : 60) || pow > 95)
            || this.slain > 7 && T > this.L.first * TICK && mine > 20 && mine > (saw + 9) * 1.25);
      }
      if (!this.L.passive && go) {
        this.mode = 'attack';
        // early on only one half goes, the other one keeps the house
        const go = half ? us.filter((_, i) => i % 2 === 0) : us;
        this.start = half ? go.reduce((n, u) => n + (u.def.sup || 0), 0) : pow;
        this.squad = new Set(go.map(u => u.id));
        this.front = null;
        s.ev('wave', { pl });
      }
    } else {
      const sq = us.filter(u => this.squad.has(u.id)), now = sq.reduce((n, u) => n + u.def.sup, 0);
      if (now < this.start * .3 || !sq.length) {
        this.mode = 'gather';
        this.since = T;
        this.wave += this.L.grow;
        const r = this.rallyPoint();
        for (const u of sq) if (u.sieged) s.ability([u.id], 'siege');
        s.order(sq.map(u => u.id), { t: 'move', x: r.x, y: r.y });
        return;
      }
      const cx = sq.reduce((n, u) => n + u.x, 0) / sq.length, cy = sq.reduce((n, u) => n + u.y, 0) / sq.length;
      this.front = { x: cx, y: cy };
      // reinforcements go together
      if (!half && T % 100 < 10 && (this.L.wise ? pow - now > now * .35 + 8 : pow > now * 1.5 + 8)) {
        us.forEach(u => this.squad.add(u.id));
        this.start = Math.max(this.start * .8, pow);
      }
      if (this.L.wise && T % 20 < 10) { // is this fight worth it?
        const mid = sq.slice().sort((a, b) => hyp(a.x - cx, a.y - cy) - hyp(b.x - cx, b.y - cy))[0],
          [a, b] = this.odds(mid.x, mid.y),
          all = sq.reduce((n, u) => n + might(u), 0),
          hot = sq.filter(u => T - u.hurtAt < 60 || T - u.shotAt < 60).length > sq.length * .2;
        // half of us are gone and they are still standing
        if (now < this.start * .5 && all < Math.max(b, this.foePower()) * .9 && s.players[pl].sup < MAX_SUPPLY - 20) {
          this.fallBack(sq);
          return;
        }
        if (!hot && b > all * 1.25 + 2 && s.players[pl].sup < MAX_SUPPLY - 12 && this.dist(mid) > 16) { this.fallBack(sq); return; }
        if (!hot && b > a * .8 && b > 3 && all > a * 1.25 && !(this.held > T - 300)) {
          this.held = T;
          s.order(sq.filter(u => !u.sieged).map(u => u.id), { t: 'amove', x: mid.x, y: mid.y });
          return;
        }
        if (this.held > T - 120 && !hot) return;
      }
      const e = this.enemy(), free = sq.filter(u => !u.sieged && (!u.q.length || (u.q[0].t === 'amove' && T % 100 < 10)));
      // keep together: leaders wait for the rest
      const lag = sq.filter(u => hyp(u.x - cx, u.y - cy) > (this.L.wise ? 9 : 13)).length > sq.length * .3 && this.dist(this.front, e) > 18;
      this.lagN = lag ? (this.lagN || 0) + 1 : 0; // wait 15 s at most, the others may have no way to get here
      if (free.length) {
        const [x, y] = lag && this.lagN < 30 ? s.freeSpot(cx, cy) : [e.x, e.y];
        s.order(free.map(u => u.id), { t: 'amove', x, y });
      }
    }
  }

  // Give up an attack: go home together, or to where help is needed
  fallBack(sq, foe) {
    const s = this.s, r = foe || this.rallyPoint();
    this.mode = 'gather';
    this.fled = this.since = s.tick;
    this.wave += this.L.grow * .5;
    for (const u of sq) if (u.sieged) s.ability([u.id], 'siege');
    s.order(sq.map(u => u.id), { t: foe ? 'amove' : 'move', x: r.x, y: r.y });
  }

  // The minds behind the lines: directives of the core, the lance of the fleet
  command() {
    const s = this.s, pl = this.pl, T = s.tick, p = s.players[pl];
    if ((T + this.off) % 21) return;
    if (this.f === 'r') {
      const h = s.builds(pl, b => b.def.hq && b.prog >= 1)[0],
        us = s.units(pl, fights),
        hot = us.filter(u => T - u.shotAt < 40).length,
        hurt = us.filter(u => T - u.hurtAt < 40).length,
        want = hot > 5 ? (hurt > hot * 1.2 ? 'endure' : 'burn') : 'hunt';
      if (h && p.mode !== want) s.ability([h.id], want);
      if (this.L.wise) this.bomb();
    } else if (this.f === 'm') this.grove();
  }

  // The Tree of Life heals when it is worth it, and drinks where many of them stand together
  grove() {
    const s = this.s, pl = this.pl, T = s.tick, p = s.players[pl], H = ABILITIES.sap, A = ABILITIES.wither,
      b = s.builds(pl, b => b.def.id === 'm_tree' && b.prog >= 1)[0];
    if (!b) return;
    if ((b.ab.sap || 0) <= T && p.res[1] >= H.en
        && s.near(b.x, b.y, H.r, e => e.kind === 'u' && e.pl === pl && !e.def.inert).reduce((k, e) => k + Math.min(e.hpMax - e.hp, e.hpMax * H.heal), 0) > 500) {
      s.ability([b.id], 'sap', b.x, b.y);
      return;
    }
    if (!this.L.wise || (b.ab.wither || 0) > T || p.res[1] < A.en + 40) return;
    const foes = s.list.filter(e => e.kind === 'u' && s.hostile(pl, e.pl) && !e.def.inert && !e.def.life && p.vis[s.ci(e.x, e.y)]),
      worth = e => price(e.def) * (has(e.def, 'bio') ? 1 : .3);
    let best = null, bn = 420;
    for (const e of foes) {
      const n = foes.reduce((k, o) => k + (hyp(o.x - e.x, o.y - e.y) < A.r * .85 ? worth(o) : 0), 0)
        - s.near(e.x, e.y, A.r + .6, o => o.kind === 'u' && o.pl === pl).reduce((k, o) => k + worth(o) * 1.5, 0);
      if (n > bn) { bn = n; best = e; }
    }
    if (best) s.ability([b.id], 'wither', best.x, best.y);
  }

  // The warhead goes where it hurts most: houses and troops it knows about, and none of its own
  bomb() {
    const s = this.s, pl = this.pl, p = s.players[pl], A = ABILITIES.sunfall,
      b = s.builds(pl, b => b.def.id === 'r_silo' && b.prog >= 1 && (b.ab.sunfall || 0) <= s.tick)[0];
    if (!b || p.res[1] < A.en + 40 || p.res[0] < A.ore) return;
    // troops can walk away
    const V = p.vis,
      foes = s.list.filter(e =>
        e.kind !== 'n' && s.hostile(pl, e.pl) && !s.players[e.pl].wild && !e.def.trap && !e.def.inert
          && (V[s.ci(e.x, e.y)] || e.kind === 'b' && e.spot?.[pl])),
      worth = e => (e.kind === 'b' ? (e.def.cost[0] + e.def.cost[1]) * (e.def.hq ? .6 : 1) : price(e.def) * .4);
    let best = null, bn = 450;
    for (const e of foes) if (e.kind === 'b' || e.def.sup > 2) {
      const n = foes.reduce((k, o) => k + (hyp(o.x - e.x, o.y - e.y) < A.r * .75 ? worth(o) : 0), 0)
        - s.near(e.x, e.y, A.r + 1, o => o.pl === pl).reduce((k, o) => k + worth(o) * 1.5, 0);
      if (n > bn) { bn = n; best = e; }
    }
    if (best) s.ability([b.id], 'sunfall', best.x, best.y);
  }

  doomed() {
    const s = this.s;
    return s.nukes.some(n => s.tick - n.t0 > 12 && s.near(n.x, n.y, n.r + 3, e => e.kind === 'u' && e.pl === this.pl).length);
  }

  // Step out of fire that stays on the ground; half a second to notice it, like a person
  evade() {
    const s = this.s, T = s.tick;
    for (const z of s.zones) {
      const big = z.k === 'sunfall';
      if (!z.dps || !(big || z.sip || s.hostile(z.pl, this.pl)) || z.end - T < 12) continue;
      this.saw ||= new WeakMap();
      if (!this.saw.has(z)) this.saw.set(z, T);
      if (T - this.saw.get(z) < 9) continue;
      for (const u of s.near(z.x, z.y, z.r + (big ? 1.5 : .3), e =>
          e.kind === 'u' && e.pl === this.pl && !e.sieged && !(z.ground && e.def.air) && !(e.away > T))) {
        const dx = u.x - z.x, dy = u.y - z.y, d = hyp(dx, dy), a = d > .2 ? Math.atan2(dy, dx) : u.id * 2.4,
          R = z.r + u.r + (big ? 2.2 + (u.id % 5) * .5 : .8),
          q = u.q.filter(o => o.t !== 'move' || o.away);
        let at = null;
        for (const t of [0, .7, -.7, 1.4, -1.4, 2.4, -2.4]) {
          const x = z.x + Math.cos(a + t) * R, y = z.y + Math.sin(a + t) * R;
          if (u.def.air || !s.blocked(x, y) && s.clear(u.x, u.y, x, y, .2)) { at = { x, y }; break; }
        }
        if (!at && z.r > 4) { const [x, y] = s.freeSpot(z.x + Math.cos(a) * R, z.y + Math.sin(a) * R); at = { x, y }; } // a long way out: find a path
        if (at) {
          u.away = T + 24;
          s.order([u.id], { t: 'move', ...at });
          if (!big) u.q.push(...q);
        }
      }
    }
  }

  micro() {
    this.command();
    if (this.L.wise) this.evade();
    const s = this.s, pl = this.pl, T = s.tick,
      foes = (u, r, f = () => true) => s.near(u.x, u.y, r, e => e.kind !== 'n' && s.hostile(pl, e.pl) && s.sees(pl, e) && f(e));
    for (const u of s.units(pl, u => u.def.ab)) for (const ab of u.def.ab) {
      if (this.skip?.includes(ab) || !s.knows(u, ab)) continue;
      // afterwards on with the march; if the order was refused, nothing has changed
      if ((u.ab[ab] || 0) > T || u.q[0]?.t === 'cast') continue;
      const id = [u.id];
      const use = (x, y) => {
        const q = u.q;
        const back = u.def.air && ab === 'bombs' && { t: 'move', x: u.x, y: u.y, back: 1 }; // over them, drop, and out of reach again
        s.ability(id, ab, x, y);
        if (u.q !== q) u.q.push(...(back ? [back] : []), ...q.filter(o => o.t === 'amove'));
      };
      if (ab === 'net') {
        const c = foes(u, 9, e => e.kind === 'u' && !e.def.air),
          t = c.find(e =>
            e.def.f === 'm' && !has(e.def, 'massive') && e.def.sup <= WRECK.tameSup && e.def.sup > 0
              && (s.players[e.pl].wild || e.hp < e.hpMax * WRECK.tame)) || (c.length > 4 && c[0]);
        if (t) { use(t.x, t.y); }
      } else if (ab === 'hurl') {
        if (foes(u, 2.4 + u.r, e => !e.def.air).length > 2) s.ability(id, ab);
      } else if (ab === 'scorch') {
        if (T % 5) continue;
        let n = 0;
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
          const c = s.ci(u.x + i, u.y + j);
          n += s.flora[c] + (s.creep[c] && s.creep[c] - 1 !== pl ? .5 : 0) || 0;
        }
        if (n > 7) s.ability(id, ab);
      } else if (ab === 'brace') {
        if (T - u.hurtAt < 8 && u.hp < u.hpMax * .6 && T - u.shotAt < 25) s.ability(id, ab);
      } else if (ab === 'recall') {
        if (u.hp < u.hpMax * (this.mode === 'attack' ? .34 : .2) && T - u.hurtAt < 30) s.ability(id, ab);
      } else if (ab === 'jump') { // out of a fight that is lost, back to the docks
        const h = s.builds(pl, b => b.def.hq)[0];
        if (h && u.hp < u.hpMax * .35 && T - u.hurtAt < 30 && hyp(h.x - u.x, h.y - u.y) > 14) s.ability(id, ab, h.x + 4, h.y + 4);
      } else if (ab === 'cloak') {
        if (s.players[pl].res[1] > 60 && (T - u.hurtAt < 20 || foes(u, 9).length > 3)) s.ability(id, ab);
      } else if (ab === 'snipe') {
        const e = s.players[pl].res[1] > 55
          && foes(u, 11, e => e.kind === 'u' && !e.def.inert && price(e.def) >= 150 && e.hp > 60 && e.hp < 400).sort(
            (a, b) => price(b.def) * (b.hp < 111 ? 2 : 1) - price(a.def) * (a.hp < 111 ? 2 : 1)
          )[0];
        if (e) { use(e.x, e.y); }
      } else if (ab === 'strike') {
        if (s.players[pl].res[1] < 140) continue;
        const c = foes(u, 12, e => !e.def.air && !e.def.inert);
        let best = null, bn = 7;
        for (const e of c) {
          const n = c.reduce((k, o) => k + (hyp(o.x - e.x, o.y - e.y) < 2.8 ? (o.kind === 'b' ? 1.5 : Math.max(.5, o.def.sup)) : 0), 0)
            - s.near(e.x, e.y, 3, o => o.pl === pl && o.kind === 'u').length * 2;
          if (n > bn) { bn = n; best = e; }
        }
        if (best) { use(best.x, best.y); }
      } else if (ab === 'allguns') {
        if (foes(u, 8).length > 3) s.ability(id, ab);
      } else if (ab === 'scream') {
        if (foes(u, 6, e => e.kind === 'u').length > 4) s.ability(id, ab);
      } else if (ab === 'dominate') {
        const e = foes(u, 10, e => e.kind === 'u' && !e.def.only && e.def.sup > 2).sort((a, b) => b.def.sup - a.def.sup)[0];
        if (e) { use(e.x, e.y); }
      } else if (ab === 'swarm') {
        if (foes(u, 6, e => !e.def.air).length > 1) s.ability(id, ab);
      } else if (ab === 'dawn') {
        const e = s.players[pl].res[1] > 60 && foes(u, 13, e => !e.def.inert && e.hp > 300 && (e.kind === 'u' || e.def.w)).sort((a, b) => b.hp - a.hp)[0];
        if (e) { use(e.x, e.y); }
      } else if (ab === 'unite') { // worth it from three on
        if (s.near(u.x, u.y, 6, q => q.pl === pl && q.def === u.def && !q.mark && !q.lend && (q.ab[ab] || 0) <= T).length < 3) continue;
        const e = foes(u, 9, e => !e.def.air && !e.def.inert && e.hp > 250 && (e.kind === 'u' || e.def.w)).sort((a, b) => b.hp - a.hp)[0];
        if (e) { use(e.x, e.y); }
      } else if (ab === 'ion') {
        const c = foes(u, 9, e => e.kind === 'b' && e.def.w || has(e.def, 'mech') && e.def.sup > 1);
        if (c.length > 1) { use(c[0].x, c[0].y); }
      } else if (ab === 'stim') {
        if (u.hp > 35 && T - u.shotAt < 15) s.ability(id, ab);
      } else if (ab === 'siege') {
        const n = foes(u, u.sieged ? 13.5 : 11, e => !e.def.air).length;
        if (!!n !== !!u.sieged) s.ability(id, ab);
      } else if (ab === 'vent') {
        if (foes(u, 2.6, e => !e.def.air).length > 1) s.ability(id, ab);
      } else if (ab === 'stampede') {
        if (foes(u, 7, e => !e.def.air).length > 1) s.ability(id, ab);
      } else if (ab === 'detonate') {
        if (foes(u, 1.9, e => e.kind === 'u' && !e.def.air).length > 3) s.ability(id, ab);
      } else if (ab === 'leap') {
        const e = s.get(u.tgt), d = e ? hyp(e.x - u.x, e.y - u.y) : 0;
        if (e?.kind === 'u' && d > 2 && d < 5.5) { use(e.x, e.y); }
      } else if (ab === 'brood') {
        if (foes(u, 9).length > 1) s.ability(id, ab);
      } else { // area spells: densest spot
        const c = foes(u, 11, e => e.kind === 'u' && !((ab === 'bombs' || ab === 'barrage') && e.def.air));
        let best = null, bn = ab === 'bombs' ? 2 : 3;
        for (const e of c) {
          const n = c.filter(o => hyp(o.x - e.x, o.y - e.y) < 2.4).reduce((k, o) => k + Math.max(1, o.def.sup), 0);
          if (n > bn) { bn = n; best = e; }
        }
        if (best && !s.zones.some(z => z.pl === pl && hyp(z.x - best.x, z.y - best.y) < 3)) { use(best.x, best.y); }
      }
    }
  }
}
Object.assign(AI.prototype, favours, outposts, lifting);
