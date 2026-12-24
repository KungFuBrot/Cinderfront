// The proving ground: a flat field on which both sides obey the player, and one test that is the same for everybody.
// No DOM here, so Node runs the same test: node test/range.mjs
import { UNITS, BUILDINGS, ABILITIES, FACTIONS, DEF, TICK, buildable } from './data.js';
import { makeMap } from './map.js';
import { Sim } from './sim.js';

export const SIDES = ['s', 'm', 'r', 'e'], ENEMY = 0xb25be6;
const PI = Math.PI,
  field = {
    N: 88, seed: 12, theme: 'ash', sym: 1, scatter: 0, marks: 1, wrecks: 0, wilds: 0, flora: .25,
    bases: [{ x: 14, y: 74, a: PI * .75, ore: 6, gas: 2 }],
  };

// ---------- free testing ----------
// Every faction exists twice, players 0 to 3 are friends, 4 to 7 their enemies: so each unit keeps the rules of its own people
export const range = f => ({
  f, range: 1, skirmish: 1, title: 'Proving Ground', place: 'behind the slag heap', map: field,
  players: [0, 1].flatMap(side => SIDES.map(f => ({
    faction: f, ally: side, tier: 3, know: 1, open: 1, free: 1, dev: 1, color: side ? ENEMY : FACTIONS[f].color,
  }))),
  setup(g) { g.m.focus = { x: 44, y: 44 }; g.m.fresh = false; },
  tick(g) {
    if (!g.m.fresh) return; // no cooldowns
    for (const e of g.sim.list) if (e.ab) for (const a in e.ab) e.ab[a] = 0;
    for (const p of g.sim.players) p.ready = {};
  },
  goal: () => ({ x: 44, y: 44 }),
});
export const owner = (f, side) => SIDES.indexOf(f) + side * 4;

// Is there room for it? On the proving ground only the place itself matters, no permits
export function room(s, id, x, y) {
  const d = BUILDINGS[id], k = d.size, x0 = Math.round(x - k / 2), y0 = Math.round(y - k / 2);
  if (d.gas) { const w = s.well(x, y); return !!w && !w.cover; }
  if (x0 < 2 || y0 < 2 || x0 + k > s.N - 2 || y0 + k > s.N - 2) return false;
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
    const c = (y0 + j) * s.N + x0 + i;
    if (s.occ[c] || s.map.cliff[c]) return false;
  }
  return true;
}
// Everything a faction has, in neat rows: houses behind, troops in front
export function lineUp(s, f, side) {
  const pl = owner(f, side), dir = side ? -1 : 1, X = side ? 50 : 38, ang = side ? PI : 0, out = [];
  let y = 8, x = X - dir * 12, deep = 0;
  for (const d of buildable(f).filter(b => !b.gas)) {
    if (y + d.size > 80) {
      y = 8;
      x -= dir * (deep + 1.5);
      deep = 0;
    }
    const o = d.size % 2 ? .5 : 0, px = Math.floor(x - dir * d.size / 2) + o, py = Math.floor(y + d.size / 2) + o;
    if (room(s, d.id, px, py)) out.push(s.build(d.id, pl, px, py));
    deep = Math.max(deep, d.size);
    y += d.size + 1.5;
  }
  y = 10;
  x = X;
  for (const d of Object.values(UNITS).filter(u => u.f === f && !u.life)) {
    if (y + d.r * 2 > 78) { y = 10; x -= dir * 5; }
    y += d.r + .6;
    out.push(s.spawn(d.id, pl, x, y, { ang }));
    y += d.r + .6;
  }
  return out;
}
// Something to shoot at: a crowd, a tank, an aircraft and a house, 12 cells away
export function targets(s, pl) {
  const out = [];
  for (let i = 0; i < 9; i++) out.push(s.spawn('s_gun', pl, 56 + i % 3 * 1.2, 34 + Math.floor(i / 3) * 1.2, { ang: PI }));
  out.push(s.spawn('s_tank', pl, 57, 42, { ang: PI }), s.spawn('s_ship', pl, 57, 48, { ang: PI }));
  if (room(s, 's_bar', 57.5, 54.5)) out.push(s.build('s_bar', pl, 57.5, 54.5));
  return out;
}

// ---------- the same test for everybody ----------
// What is shot at. None of them moves, shoots back or dies
const L = UNITS.s_gun, A = UNITS.s_tank, F = UNITS.e_wing, H = BUILDINGS.s_bar,
  dummy = (d, o) => ({ ...d, w: undefined, guns: undefined, ab: undefined, siege: undefined, heal: undefined, aura: 0, ...o }),
  TARGET = {
    light: [dummy(L, { ar: 0, r: .45, tags: ['light', 'bio'] }), 1], heavy: [dummy(A, { ar: 2, r: .9, tags: ['armored', 'mech'] }), 1],
    crowd: [dummy(L, { ar: 0, r: .45, tags: ['light', 'bio'] }), 12], air: [dummy(F, { ar: 1, r: .7, tags: ['light', 'mech'] }), 1],
    house: [dummy(H, {}), 1],
  };
export const KINDS = Object.keys(TARGET), SPAN = 20; // seconds over which damage is counted
let flat = null;
function bench(d) {
  flat ||= makeMap({ N: 60, seed: 1, theme: 'ash', scatter: 0, marks: 0, wrecks: 0, wilds: 0, flora: 0, bases: [] });
  const P = f => ({ faction: f, tier: 3, know: 1, open: 1, free: 1, dev: 1 }), s = new Sim(flat, [P(d.f), P('s')], 5);
  s.players[1].still = s.players[1].undying = true;
  return s;
}
const put = (s, d, x, y) => (d.kind === 'b'
  ? s.build(d.id, 0, Math.floor(x) + (d.size % 2 ? .5 : 0), Math.floor(y) + (d.size % 2 ? .5 : 0))
  : s.spawn(d.id, 0, x, y));
function foes(s, kind, x, y, ring = 0) {
  const [d, n] = TARGET[kind];
  return Array.from({ length: n }, (_, i) => {
    const a = i * 2.4, r = n > 1 ? ring + .62 * Math.sqrt(i) : 0,
      e = d.kind === 'b' ? s.build(d.id, 1, x + .5, y + .5) : s.spawn(d.id, 1, x + Math.cos(a) * r, y + Math.sin(a) * r);
    Object.assign(e, { def: d, r: d.r, hp: 1e6, hpMax: 1e6 });
    return e;
  });
}
const arms = d => [...(d.w || []), ...(d.guns || []), ...(d.siege ? [d.siege] : [])];

// Damage per second against one kind of target. once: all it does in its only attack. null: cannot hit it at all
export function power(d, kind, dug) {
  if (d.trap) return kind === 'crowd' ? { once: trap(d) } : null;
  if (!arms(d).some(w => w.vs.includes(kind === 'air' ? 'a' : 'g')) || (dug && kind === 'air')) return null;
  const s = bench(d), y = 30, x = 14, u = put(s, d, x, y),
    // towers and dug-in tanks do not walk: there the target stands within reach
    at = d.kind === 'b' ? x + d.r + 3.5 : x + (dug ? 9 : 11), T = foes(s, kind, at, y);
  let sum = 0, t0 = 0;
  s.log = (src, pl, n, e) => {
    if (pl !== 0 || e.pl !== 1) return;
    t0 ||= s.tick;
    if (s.tick <= t0 + SPAN * TICK) sum += n;
  };
  s.vision();
  if (dug) s.cast(u, 'siege', u.x, u.y); else if (d.kind === 'u') s.order([u.id], { t: 'attack', id: T[0].id });
  while (s.tick < 60 * TICK && !(t0 && s.tick > t0 + SPAN * TICK) && !(u.dead && s.tick > t0 + 5)) { s.step(); s.events.length = 0; }
  return u.dead ? { once: sum } : { dps: sum / SPAN };
}
// A trap under the feet of a crowd
function trap(d) {
  const s = bench(d), b = put(s, d, 30, 30);
  foes(s, 'crowd', 30, 30);
  let sum = 0;
  s.log = (src, pl, n, e) => { if (e.pl === 1) sum += n; };
  s.vision();
  for (let i = 0; i < 10 * TICK; i++) {
    s.step();
    if (d.trap.again && b.open > s.tick) b.open = s.tick + 99;
    s.events.length = 0;
  }
  return sum;
}
// Seconds it lives under ten hits of 10 damage per second
export function toughness(d) {
  const s = bench(d), e = put(s, d, 30, 30), hit = { w: { dmg: 10 }, src: 0, pl: 1, mul: 1, hx: 30, hy: 30 };
  s.players[0].still = true;
  while (!e.dead && s.tick < 900 * TICK) {
    s.step();
    if (s.tick % 2 === 0) s.hurt(e, hit, 1);
    s.events.length = 0;
  }
  return s.tick / TICK;
}
// Cells per second, measured on the move
export function pace(d) {
  if (d.kind === 'b') return 0;
  const s = bench(d), u = put(s, d, 8, 30);
  s.vision();
  s.order([u.id], { t: 'move', x: 54, y: 30 });
  let x = 0;
  for (let i = 0; i < 6 * TICK; i++) {
    s.step();
    if (i === TICK) x = u.x;
    s.events.length = 0;
  }
  return (u.x - x) / (5 - 1 / TICK);
}
// What an ability does to a crowd of twelve around one tank, its owner holds fire meanwhile
export function deed(d, ab) {
  const a = ABILITIES[ab], s = bench(d), u = put(s, d, 18, 30), self = a.type === 'self',
    far = self ? 0 : Math.min(5, (a.rg || 9) - .5) + (d.kind === 'b' ? 8 : 0), x = 18 + far, y = 30;
  foes(s, 'crowd', x, y, self ? d.r + .3 : 0);
  foes(s, 'heavy', x + (self ? d.r + 1.5 : 0), y);
  if (self && d.kind === 'u') u.q = [{ t: 'hold' }];
  let sum = 0;
  s.log = (src, pl, n, e) => { if (e.pl === 1) sum += n; };
  s.vision();
  s.step();
  let seen = 0;
  for (let i = 0; i < ((a.t || 0) + 8) * TICK; i++) {
    u.cd = 1e6;
    if (d.guns) u.guns = d.guns.map(() => 1e6);
    if (i === 2) { s.cast(u, ab, x, y); seen = s.events.some(e => e.t === 'cast' && e.ab === ab); }
    s.step();
    s.events.length = 0;
  }
  return { ab, dmg: sum, ok: !!seen };
}

// Everybody who takes the test. The siege tank takes it twice
export const entries = () => [
  ...SIDES.flatMap(f => Object.values(UNITS).filter(u => u.f === f)).flatMap(
    d => (d.siege ? [{ id: d.id }, { id: d.id, dug: 1 }] : [{ id: d.id }])
  ),
  ...SIDES.flatMap(f => buildable(f)).map(d => ({ id: d.id })),
];
export function measure({ id, dug }) {
  const d = DEF[id], row = { id, dug, life: toughness(d), pace: dug ? 0 : pace(d) };
  for (const k of KINDS) row[k] = power(d, k, dug);
  row.deeds = dug ? [] : (d.ab || []).filter(a => a !== 'siege' && !ABILITIES[a].set).map(a => deed(d, a));
  return row;
}
// Strength for the money: damage times endurance per 100 ore and aether, 100 = the average of all who can fight. Needs all rows
export function rate(rows) {
  const price = r => (DEF[r.id].cost[0] + DEF[r.id].cost[1]) / (DEF[r.id].pair || 1),
    hits = r => (['light', 'heavy', 'crowd'].reduce((n, k) => n + (r[k]?.dps || 0), 0)) / 3,
    of = r => (price(r) && hits(r) ? Math.sqrt(hits(r) * r.life) / price(r) : 0),
    all = rows.filter(r => DEF[r.id].kind === 'u' && !DEF[r.id].worker).map(of).filter(Boolean),
    mid = all.reduce((a, b) => a + b, 0) / all.length;
  for (const r of rows) r.worth = Math.round(of(r) / mid * 100);
  return rows;
}
