// Arena: two computer generals, with two hand-picked armies or with a base each. The player watches.
import { UNITS, FACTIONS, TICK } from './data.js';
import { AI, bold } from './ai.js';
import { WILD, wilds, skirmish } from './missions.js';

const PI = Math.PI,
  ground = (theme, seed, more) => ({
    N: 72, seed, theme, sym: 1, scatter: 5, marks: 1, wrecks: 2, wilds: 0, flora: .8,
    bases: [{ x: 13, y: 36, a: PI, ore: 0, gas: 0 }], ...more,
  });
export const ARENAS = {
  basin: { name: 'Ash Basin', opts: ground('ash', 7, { chasms: [[36, 12, 4]] }) },
  hollow: { name: 'Green Hollow', opts: ground('rot', 19, { plateaus: [[36, 36, 6, 2]], ramps: [[31, 36, 25, 36, 6]] }) },
  heights: { name: 'Cold Heights', opts: ground('aether', 31, { scatter: 8 }) },
};
export const LIMIT = 80; // units per army
const CREW = 10; // workers at the start of a fight with bases: nobody wants to watch the first two minutes

// Everybody who can fight and stays on the field
export const fighters = f => Object.values(UNITS).filter(u => u.f === f && u.from && !u.worker && (u.w || u.ab));
export const size = army => Object.values(army).reduce((n, k) => n + k, 0);
export const worth = army => Object.entries(army).reduce((n, [id, k]) =>
  n + (UNITS[id].cost[0] + UNITS[id].cost[1]) / (UNITS[id].pair || 1) * k, 0);
// A mixed army for about that much ore and aether
export function draft(f, value, rand = Math.random) {
  const l = fighters(f), army = {};
  for (let i = 0; i < 400 && size(army) < LIMIT; i++) {
    const d = l[Math.floor(rand() ** 1.4 * l.length)], next = { ...army, [d.id]: (army[d.id] || 0) + 1 };
    if (d.only && army[d.id]) continue;
    if (worth(next) <= value) army[d.id] = next[d.id];
  }
  return army;
}

// Leads an army that has nothing to go home to: find them, stay together, use every trick, no retreat
export class General extends AI {
  // there is no fleet to go to and no factory to run
  skip = ['recall', 'assemble'];

  update() {
    const T = this.s.tick + this.off;
    if (this.s.tick < TICK) return;
    if (T % 10 === 0) this.battle();
    if (this.L.micro && T % 7 === 0) this.micro();
  }

  battle() {
    const s = this.s, T = s.tick,
      us = s.units(this.pl, u => !u.def.inert && !u.def.life),
      foes = s.list.filter(e => e.kind === 'u' && !e.dead && s.hostile(this.pl, e.pl) && !e.def.inert);
    if (!us.length || !foes.length) return;
    const cx = us.reduce((n, u) => n + u.x, 0) / us.length,
      cy = us.reduce((n, u) => n + u.y, 0) / us.length,
      near = (u, l) => {
        let best = null, d = 1e9;
        for (const e of l) {
          const k = this.dist(u, e);
          if (k < d) { d = k; best = e; }
        }
        return best;
      };
    this.mode = 'attack';
    this.front = { x: cx, y: cy };
    const goal = near(this.front, foes),
      low = foes.filter(e => !e.def.air),
      hot = us.some(u => T - u.hurtAt < 60 || T - u.shotAt < 60),
      // on the way the fast ones wait for the slow ones, but not for ever
      wait = !hot && this.dist(this.front, goal) > 14 && us.filter(u => this.dist(u, this.front) > 8).length > us.length * .25;
    this.lag = wait ? (this.lag || 0) + 1 : 0;
    for (const u of us) {
      if (u.sieged || u.q[0]?.t === 'cast' || u.q[0]?.back || (u.q[0]?.t === 'amove' && T % 60 >= 10)
          || (u.q[0]?.t === 'move' && T - (this.fled || -999) < 30))
        continue;
      if (this.s.get(u.tgt) && T - u.shotAt < 30) continue;
      // whoever cannot shoot upwards looks for somebody on the ground
      const up = [...(u.def.w || []), ...(u.def.guns || [])].some(w => w.vs.includes('a')),
        e = hot ? near(u, up || !low.length ? foes : low) : goal;
      const [x, y] = wait && this.lag < 25 ? s.freeSpot(cx, cy) : [e.x, e.y];
      s.order([u.id], { t: 'amove', x, y });
    }
  }

  enemy() { return this.front || this.home; }
}

// Whoever watches: sees everything, owns nothing
const guest = f => ({ faction: f, wild: 1, ally: 99, watch: 1 }),
  tint = (a, b) => (a.f === b.f ? (a.f === 'r' ? 0x3a8adf : 0xd83a4a) : undefined),
  name = (a, b) => p => (a.f === b.f ? `${FACTIONS[a.f].name} (${p ? 'right' : 'left'})` : FACTIONS[[a, b][p].f].name);

// Counts what both sides have, and finds out where to look: at the blows; while it is quiet, at one base and then at the other
function survey(g, mis) {
  const s = g.sim, n = [0, 1].map(p => s.homes(p).length);
  g.m.left = n;
  g.m.sent = [0, 1].map(p => s.units(p, u => !u.def.house).length);
  [0, 1].forEach(p => g.objective('side' + p, `${mis.name(p)}: ${n[p]} buildings, ${g.m.sent[p]} units`));
  let most = 0, at = null;
  for (const e of s.list) if (e.kind !== 'n' && !e.dead && e.pl < 2 && s.tick - e.hurtAt < 40) {
    const k = s.near(e.x, e.y, 7, o => o.pl < 2 && s.tick - o.hurtAt < 40).length;
    if (k > most) { most = k; at = e; }
  }
  if (at) {
    g.m.focus = { x: at.x, y: at.y };
    g.m.calm = s.tick;
  } else if (!g.m.focus || s.tick - (g.m.calm || 0) > 100) {
    const l = s.builds(Math.floor(s.tick / (14 * TICK)) % 2);
    if (l.length) g.m.focus = { x: l.reduce((k, e) => k + e.x, 0) / l.length, y: l.reduce((k, e) => k + e.y, 0) / l.length };
  }
}

// Both start with a base and build up, like in a skirmish. rich: ore and aether never run out
export const feud = (a, b, map, rich) => ({
  f: a.f, arena: 1, bases: 1, skirmish: 1, title: 'Arena', place: map.name, map: map.opts, sides: [a, b],
  players: [
    { faction: a.f, res: [350, 0], rich }, { faction: b.f, res: [350, 0], rich, color: tint(a, b) }, WILD, guest(a.f),
  ],
  setup(g) {
    const s = g.sim;
    [0, 1].forEach(p => s.base(p, s.map.bases[p], CREW));
    wilds(s, 2);
    const first = s.rand() < .5 ? 0 : 1;
    for (const p of [first, 1 - first]) g.ais.push(new AI(s, p, [a, b][p].level, bold([a, b][p].f, [a, b][1 - p].f)));
    this.tick(g);
  },
  tick(g) {
    survey(g, this);
    const n = g.m.left;
    if (!n[0] || !n[1]) g.result ||= { winner: n[0] ? 0 : n[1] ? 1 : -1 };
  },
  name: name(a, b),
  goal: g => g.sim.builds(1)[0],
});

// A skirmish of the player that is watched afterwards: the same match, with a guest who sees everything
export function again(a, b, map) {
  const S = skirmish(a.f, b.f, map, b.level), name = p => FACTIONS[[a, b][p].f].name + (p ? '' : ' (you)');
  return {
    ...S, arena: 1, bases: 1, sides: [a, b], players: [...S.players, guest(a.f)], name,
    setup(g) { S.setup(g); survey(g, this); },
    tick(g) {
      S.tick(g);
      survey(g, this);
      if (g.result) g.result.winner ??= g.result.win ? 0 : 1;
    },
  };
}

// a, b: { f: faction, army: { unit: number }, level }. What the game needs to know about this kind of match, like a mission
export const arena = (a, b, map, rich) => ({
  f: a.f, arena: 1, skirmish: 1, title: 'Arena', place: map.name, map: map.opts, sides: [a, b],
  players: [
    { faction: a.f, free: 1, know: 1, res: [0, 600], rich }, { faction: b.f, free: 1, know: 1, res: [0, 600], rich, color: tint(a, b) },
    guest(a.f),
  ],
  setup(g) {
    const s = g.sim;
    g.m.sent = [a, b].map(x => size(x.army));
    const line = [];
    [a, b].forEach((side, p) => {
      const home = s.map.bases[p], dir = p ? -1 : 1, l = Object.entries(side.army).flatMap(([id, n]) => Array(n).fill(UNITS[id]));
      // short arms in front, long arms behind
      const reach = d => (d.air ? 5 : 0) + (d.siege?.rg || Math.max(1, ...(d.w || []).map(w => w.rg)));
      l.sort((x, y) => reach(x) - reach(y));
      let x = home.x + dir * 6, y = 0, row = 0;
      for (const d of l) {
        const w = d.r * 2 + .35;
        if (y + w > 24) {
          x -= dir * (row + .4);
          y = 0;
          row = 0;
        }
        row = Math.max(row, w);
        // from the middle outwards
        const k = Math.round(y / w), off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * w;
        line.push([d.id, p, x + s.rand() * .3, home.y + off + s.rand() * .3, { ang: p ? PI : 0 }]);
        y += w;
      }
    });
    // whoever is counted first shoots first: shuffle, or the same side would win every even fight
    for (let i = line.length - 1; i > 0; i--) { const j = Math.floor(s.rand() * (i + 1)); [line[i], line[j]] = [line[j], line[i]]; }
    for (const l of line) s.spawn(...l);
    const first = s.rand() < .5 ? 0 : 1;
    for (const p of [first, 1 - first]) {
      const G = new General(s, p, [a, b][p].level);
      G.off = Math.floor(s.rand() * 10);
      g.ais.push(G);
    }
    this.tick(g);
  },
  tick(g) {
    const s = g.sim, n = [0, 1].map(p => s.units(p, u => !u.def.life && !u.def.inert).length);
    g.m.left = n;
    [0, 1].forEach(p => g.objective('side' + p, `${this.name(p)}: ${n[p]} of ${g.m.sent[p]}`));
    const us = s.list.filter(e => e.kind === 'u' && !e.dead && e.pl < 2), hit = us.filter(u => s.tick - u.hurtAt < 40);
    // where to look: at the blows, before that halfway between the armies
    const at = hit.length ? hit : us;
    if (at.length) g.m.focus = { x: at.reduce((k, u) => k + u.x, 0) / at.length, y: at.reduce((k, u) => k + u.y, 0) / at.length };
    if (hit.length || s.proj.length) g.m.quiet = s.tick;
    if (!n[0] || !n[1]) g.result ||= { winner: n[0] ? 0 : n[1] ? 1 : -1 };
    else if (s.tick - (g.m.quiet || 0) > 60 * TICK) g.result ||= { winner: -1, why: 'The two armies can no longer reach each other.' };
  },
  name: name(a, b),
  goal: g => g.sim.units(1)[0],
});
