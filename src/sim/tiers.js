// Sim, part: the three tiers of a main building, the special abilities that come with them, and the works for super units
import { ABILITIES, FACTIONS, BUILDINGS, TIER, TICK, UNITS, ROMAN, specials } from '../data.js';
import { hyp, has } from './shared.js';

export const tiers = {
  // What somebody can build right now: the houses it takes, and a main building that is far enough
  may(pl, d) { return this.players[pl].open || (this.has(pl, d.req) && this.players[pl].tier >= d.tier); },
  // The next tier of a main building and what it takes: null if there is none
  nextTier(b) { return b.def.hq && b.tier < 3 ? b.tier + 1 : null; },
  raise(bid, quiet) {
    const b = this.get(bid), n = b && b.prog >= 1 && this.nextTier(b);
    if (!n) return false;
    const no = m => (quiet ? false : this.err(b.pl, m)), need = TIER.req[b.def.f][n];
    if (b.q.some(j => j.tier)) return no('Already in progress');
    if (!this.has(b.pl, need)) return no(`Requires: ${BUILDINGS[need].n}`);
    if (b.q.length) return no('Building is busy');
    if (!this.pay(b.pl, TIER.cost[n], quiet)) return false;
    b.q.push({ tier: n, t: 0, T: TIER.t[n] });
    this.ev('raise', { id: b.id, pl: b.pl, x: b.x, y: b.y, lvl: n });
    return true;
  },
  // It is done: thicker walls, better machines, and a favour that can be called in again and again
  raised(b, n) {
    const p = this.players[b.pl], old = p.tier;
    this.setTier(b, n);
    this.count();
    if (p.tier > old) for (const A of specials(p.f)) if (A.tier === n) p.ready[A.id] = this.tick + TIER.first * TICK;
    this.ev('tier', { id: b.id, pl: b.pl, x: b.x, y: b.y, lvl: n, first: p.tier > old });
  },
  setTier(b, n) {
    const more = TIER.hp[n] - TIER.hp[b.tier];
    b.tier = n;
    b.hpMax += more;
    b.hp += more;
    return b;
  },
  // Call in a favour. It belongs to the player, not to a building: more bases do not make it come back faster
  special(pl, ab, x, y) {
    const A = ABILITIES[ab], p = this.players[pl], T = this.tick,
      hq = this.builds(pl, b => b.def.hq && b.prog >= 1).sort((a, b) => b.tier - a.tier)[0];
    if (!A?.tier || A.f !== p.f) return false;
    if (!hq || p.tier < A.tier) return this.err(pl, `Requires: ${BUILDINGS[FACTIONS[p.f].hq].n} ${ROMAN[A.tier]}`);
    if ((p.ready[ab] || 0) > T) return this.err(pl, 'Not ready yet');
    if (A.en && p.res[1] < A.en) return this.err(pl, `Not enough ${FACTIONS[p.f].second}`);
    if (A.type === 'self') {
      x = hq.x;
      y = hq.y;
    } else if (!this.inside(x, y)) return false;
    else if (!A.blind && !p.vis[this.ci(x, y)]) return this.err(pl, 'You have to see the target');
    if (A.en) p.res[1] -= A.en;
    p.ready[ab] = T + A.cd * TICK;
    this.ev('cast', { ab, id: hq.id, x, y, x0: hq.x, y0: hq.y, pl, r: A.r });
    this[ab](p, A, x, y, hq);
    return true;
  },
  // Something that happens a little later
  later(s, run) { this.due.push({ at: this.tick + Math.round(s * TICK), run }); },
  // Troops that only help out: they need no supply and leave again
  guests(pl, l, x, y, t) {
    l.forEach((id, i) => {
      const a = i / l.length * 6.283, [X, Y] = this.freeSpot(x + Math.cos(a) * 1.1, y + Math.sin(a) * 1.1),
        u = this.spawn(id, pl, X, Y, { ang: a });
      u.guest = 1;
      u.die = this.tick + t * TICK;
      u.q = [{ t: 'amove', x: X, y: Y }];
    });
    this.count();
  },
  // ---------- Survivors ----------
  overtime(p, A) { p.rush = this.tick + A.t * TICK; },
  tunnel(p, A, x, y) { this.later(1.4, () => this.guests(p.id, A.who, x, y, A.t)); },
  thunder(p, A, x, y) {
    this.zones.push({ k: 'thunder', x, y, r: A.r, from: this.tick + 30, end: this.tick + 30 + A.shells * 14, dps: 1, pl: p.id });
    for (let i = 0; i < A.shells; i++) {
      const a = this.rand() * 6.283, d = i ? Math.sqrt(this.rand()) * (A.r - .8) : 0, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d;
      this.later(1.5 + i * .7, () => {
        this.ev('hit', { fx: 'shell', x: X, y: Y, spl: 2.1, big: 1 });
        this.land({ w: { dmg: A.dmg, spl: 2.1, vs: 'g', fx: 'shell', push: 1.6 }, src: 0, pl: p.id, mul: 1, hx: X, hy: Y }, null, X, Y);
      });
    }
  },
  // ---------- Mutants ----------
  bloom(p, A, x, y) {
    this.patches.push({ id: `p${this.tick}`, x, y, cr: A.r, pl: p.id, end: this.tick + A.t * TICK });
    this.creepDirty = 1;
  },
  frenzy(p, A, x, y) {
    for (const e of this.near(x, y, A.r, e => e.kind === 'u' && e.pl === p.id && !e.def.worker)) {
      e.hp = Math.min(e.hpMax, e.hp + e.hpMax * A.heal);
      e.stim = Math.max(e.stim || 0, this.tick + A.t * TICK);
    }
  },
  grasp(p, A, x, y) {
    this.zones.push({
      k: 'grasp', x, y, r: A.r, from: this.tick + 12, end: this.tick + 12 + A.t * TICK, dps: A.dps, pl: p.id, ground: 1, slow: 1,
    });
    this.later(.6, () => {
      for (const e of this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(p.id, e.pl) && !e.def.air && !e.def.inert))
        e.held = this.tick + (has(e.def, 'massive') ? A.t / 2 : A.t) * TICK;
    });
  },
  // ---------- Robots ----------
  surge(p, A) { p.res[1] += A.gain; },
  cargo(p, A, x, y) {
    this.zones.push({ k: 'cargo', x, y, r: A.r, from: this.tick + 30, end: this.tick + 31, dps: 1, pl: p.id });
    this.later(1.5, () => {
      this.ev('impact', { x, y, size: 2, pl: p.id });
      for (const e of this.near(x, y, A.r, e => this.hostile(p.id, e.pl) && !e.def.air && !e.def.inert)) {
        this.ev('hurt', { id: e.id, by: 0, x, y, d: A.dmg, fx: 'smash' });
        this.knock(e, x, y, 2.4);
        this.damage(e, A.dmg, 0, p.id);
      }
      this.guests(p.id, A.who, x, y, A.t);
    });
  },
  blackout(p, A, x, y) {
    const T = this.tick;
    for (const e of this.near(x, y, A.r, e => e.kind !== 'n' && this.hostile(p.id, e.pl) && !e.def.inert)) if (e.kind === 'b'
        || has(e.def, 'mech'))
      e.stun = T + (has(e.def, 'massive') ? A.t / 2 : A.t) * TICK;
    else e.blind = T + A.t * TICK;
  },
  // ---------- Elites ----------
  survey(p, A, x, y) { this.eyes.push({ pl: p.id, x, y, r: A.r, end: this.tick + A.t * TICK }); },
  lance(p, A, x, y) {
    this.zones.push({ k: 'lance', x, y, r: A.r, from: this.tick + 30, end: this.tick + 92, dps: A.dps, pl: p.id, ground: 1 });
  },
  bulwark(p, A, x, y) {
    this.zones.push({ k: 'bulwark', x, y, r: A.r, end: this.tick + A.t * TICK, pl: p.id });
    for (const e of this.near(x, y, A.r, e => e.kind !== 'n' && e.pl === p.id)) e.shield = this.tick + A.t * TICK;
  },
  // Everything that is due, once per tick
  favours() {
    const T = this.tick;
    if (this.due.length) {
      const now = this.due.filter(d => d.at <= T);
      if (now.length) {
        this.due = this.due.filter(d => d.at > T);
        for (const d of now) d.run();
      }
    }
    if (this.eyes.length) this.eyes = this.eyes.filter(e => e.end > T);
  },
  // Places that are watched from orbit; nothing stays hidden there (exposed)
  watched() {
    const N = this.N;
    for (const o of this.eyes) {
      const ps = this.players.filter(p => p.ally === this.players[o.pl].ally);
      for (let y = Math.max(0, Math.floor(o.y - o.r)); y <= Math.min(N - 1, o.y + o.r); y++)
        for (let x = Math.max(0, Math.floor(o.x - o.r)); x <= Math.min(N - 1, o.x + o.r); x++)
          if (hyp(x + .5 - o.x, y + .5 - o.y) <= o.r) for (const p of ps) p.vis[y * N + x] = p.seen[y * N + x] = 1;
    }
  },
  exposed() {
    for (const o of this.eyes) for (const e of this.near(o.x, o.y, o.r, e => e.kind !== 'n' && this.hidden(e) && this.hostile(o.pl, e.pl)))
      for (const p of this.players) if (p.ally === this.players[o.pl].ally) (e.known ||= {})[p.id] = 1;
  },
  guestsOf(pl) { return this.units(pl, u => u.guest); },
};
export const superOf = f => Object.values(UNITS).find(u => u.only && u.f === f);
