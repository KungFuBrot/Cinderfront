// Fast checks: maps are connected, every definition is consistent, core rules work.
import assert from 'assert';
import fs from 'fs';
import { AI } from '../src/ai.js';
import { Sim } from '../src/sim.js';
import { makeMap, MAPS } from '../src/map.js';
import {
  DEF, MAX_SUPPLY, UNITS, BUILDINGS, FACTIONS, ABILITIES, GRID, GROWTH, TIER, STUDY, HIGH, POST, trains, needs, buildable, lessons,
  specials
} from '../src/data.js';
import { MISSIONS, Session } from '../src/missions.js';
import { range, lineUp, targets, power, deed, SIDES } from '../src/range.js';
const run = (s, sec) => { for (let i = 0; i < sec * 20; i++) s.step(); };
// data
for (const d of Object.values(UNITS)) {
  if (d.from) assert(BUILDINGS[d.from], d.id);
  for (const r of needs(d)) assert(BUILDINGS[r], d.id);
  for (const a of d.ab || []) assert(ABILITIES[a], a);
}
for (const f in FACTIONS) {
  assert(Object.values(UNITS).filter(u => u.f === f && u.from).length >= 7, f + ' has at least 7 units');
  assert(buildable(f).length >= 8);
}
// maps
const reach = (s, from, pts, name) => {
  const F = s.field(from.x + 4.5, from.y - 3.5);
  for (const [x, y] of pts) { const [X, Y] = s.freeSpot(x, y); assert(F[s.ci(X, Y)] < 65535, `${name}: ${x},${y} unreachable`); }
};
for (const id in MAPS) {
  const m = makeMap(MAPS[id].opts), s = new Sim(m, [{ faction: 's' }, { faction: 'm' }]);
  reach(s, m.bases[0], m.bases.map(b => [b.x, b.y]), id);
}
for (const id in MISSIONS) {
  const M = MISSIONS[id], g = new Session(M, makeMap(M.map), Sim, 1);
  reach(
    g.sim, M.map.bases[0],
    [...M.map.bases, ...(g.sim.markers || [])].map(p => [p.x, p.y]).concat((M.map.keep || []).map(k => [k[0], k[1]])), id
  );
  assert(M.goal(g), id);
  for (let i = 0; i < 100; i++) g.step();
  assert(!g.result, id + ' ends at once');
}
// economy, building and training for each faction
for (const f of ['s', 'm', 'r', 'e']) {
  const m = makeMap(MAPS.cauldron.opts),
    s = new Sim(m, [{ faction: f, res: [2000, 1000] }, { faction: 's' }]), hq = s.base(0, m.bases[0]),
    F = FACTIONS[f];
  s.base(1, m.bases[1]);
  run(s, 1);
  const r0 = s.players[0].res[0];
  run(s, 30);
  assert(s.players[0].res[0] > r0 + 80, f + ' mines');
  const w = s.units(0)[0], n0 = s.units(0).length;
  let ok = false;
  for (let r = 5; r < 9 && !ok; r++) for (let a = 0; a < 6.3 && !ok; a += .4) {
    const x = Math.round(hq.x + Math.cos(a) * r), y = Math.round(hq.y + Math.sin(a) * r);
    if (!s.canPlace(0, F.supply, x, y)) ok = s.orderBuild(w.id, F.supply, x, y);
  }
  assert(ok);
  run(s, 45);
  assert(s.has(0, F.supply), f + ' finishes supply');
  assert.equal(s.units(0).length, n0 - (f === 'm' ? 1 : 0));
  assert(s.train(hq.id, F.worker));
  run(s, 14);
  assert.equal(s.units(0).length, n0 + (f === 'm' ? 0 : 1));
  assert(!s.train(hq.id, trains(f + '_hq').find(u => u.req)?.id || 's_tank'), 'tech is required');
}
const flat = (players, seed) => new Sim(
  makeMap({ N: 60, seed: 1, scatter: 0, flora: 0, wrecks: 0, bases: [] }), players.map(p => ({ tier: 3, ...p })), seed
);
{ // combat: the siege gun fires over the heads of the others
  const s = flat([{ faction: 's' }, { faction: 'r' }]), t = s.spawn('s_tank', 0, 20, 30), b = s.spawn('r_auto', 1, 31, 30);
  s.order([b.id], { t: 'hold' });
  s.spawn('s_gun', 0, 26, 30);
  s.ability([t.id], 'siege');
  run(s, 6);
  assert(t.sieged && (b.dead || b.hp < b.hpMax), 'siege fires');
  b.hp = b.hpMax = 999;
  s.events.length = 0;
  for (let i = 0, n = t.shots; i < 200 && t.shots === n; i++) s.step();
  assert(b.hp < 999 && !s.proj.some(p => p.src === t.id) && s.events.some(e => e.t === 'hit' && e.fx === 'shell'), 'and strikes at once');
}
{ // no buildings on cut-off ledges at the map edge
  const m = makeMap(MAPS.cauldron.opts), s = new Sim(m, [{ faction: 'r' }, { faction: 'm' }]);
  s.base(0, m.bases[0]);
  s.players[0].seen.fill(1);
  s.step();
  assert.equal(s.canPlace(0, 'r_pow', 5, 5), 'Nobody can get there', 'ledges are off limits');
}
{ // the player can point at everything, and workers mine after an order or via the rally point
  const m = makeMap(MAPS.cauldron.opts), s = new Sim(m, [{ faction: 's', res: [500, 0] }, { faction: 'm' }]), hq = s.base(0, m.bases[0], 1);
  assert(s.list.every(e => Number.isFinite(e.px) && Number.isFinite(e.py)), 'every entity has a drawing position');
  const ore = s.list.filter(e => e.t === 'ore').sort((a, b) => Math.hypot(a.x - hq.x, a.y - hq.y) - Math.hypot(b.x - hq.x, b.y - hq.y))[0],
    w = s.units(0, u => u.def.worker)[0];
  s.order([w.id], { t: 'move', x: hq.x + 6, y: hq.y + 3 });
  run(s, 4);
  s.order([w.id], { t: 'gather', id: ore.id });
  run(s, 12);
  assert.equal(w.q[0]?.t, 'gather', 'worker keeps mining after the order');
  s.setRally(hq.id, ore.x, ore.y, ore.id);
  s.train(hq.id, 's_worker');
  run(s, 14);
  const n = s.units(0, u => u.def.worker).find(u => u !== w);
  assert.equal(n?.q[0]?.t, 'gather', 'new worker mines at the rally point');
}
{ // a braced siege tank never drives, whatever it is told
  const s = flat([{ faction: 's' }, { faction: 'm' }]), t = s.spawn('s_tank', 0, 20, 30);
  s.ability([t.id], 'siege');
  run(s, 2);
  for (const o of ['move', 'amove', 'patrol']) { s.order([t.id], { t: o, x: 45, y: 30 }); run(s, 2); }
  s.order([t.id], { t: 'attack', id: s.spawn('s_gun', 1, 45, 30).id });
  run(s, 2);
  assert(Math.hypot(t.x - 20, t.y - 30) < .1, 'siege mode stands still');
  s.ability([t.id], 'siege');
  s.order([t.id], { t: 'amove', x: 45, y: 30 });
  run(s, 4);
  assert(t.x > 21, 'tank mode drives again');
}
{ // every weapon and every sound the game asks for exists, is audible and cut cleanly
  const fs = await import('fs'), read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'),
    { alias, index } = JSON.parse(read('sfx/sfx.json')), has = n => index[alias[n] || n];
  for (const d of [...Object.values(UNITS), ...Object.values(BUILDINGS)])
    for (const w of [...(d.w || []), ...(d.guns || []), d.siege].filter(Boolean)) assert(has(w.fx), 'sound for ' + w.fx);
  const src = read('src/heard.js');
  for (const [, l] of src.matchAll(/const (?:HIT|CAST) = \{([^}]*)\};/g)) for (const [, n] of l.matchAll(/: '(\w+)'/g)) assert(has(n), 'sound ' + n);
  for (const f of 'smre') assert(has('cast_' + f) && has('sel_' + f), 'sounds of ' + f);
  let end = .5;
  for (const [n, L] of Object.entries(index)) for (const [at, len, loud] of L) {
    assert(at >= end && len > .05 && len < 5.1 && loud > .02 && loud < .6, n + ' is audible and cut cleanly');
    end = at + len;
  }
  assert(fs.statSync(new URL('../sfx/sfx.mp3', import.meta.url)).size > 5e5);
  assert(read('sfx/sfx.json') === read('godot/assets/sound/sfx.json'), 'both versions sound the same');
}
{ // Survivors: wrecks can be stripped or driven again, weak mutants change sides
  const s = flat([{ faction: 's', res: [200, 200] }, { faction: 'r' }, { faction: 'm' }]), P = s.players[0];
  s.build('s_hq', 0, 12, 12);
  s.count();
  const w = s.spawn('s_worker', 0, 30, 30);
  s.kill(s.spawn('r_auto', 1, 32, 30), 0);
  s.kill(s.spawn('r_tri', 1, 36, 30), 0);
  const [a, t] = s.remains;
  assert(a.mech && t.mech && a.v > 20, 'machines leave wrecks');
  s.order([w.id], { t: 'salvage', id: a.id, how: 'fix' });
  run(s, 6);
  assert(P.res[0] > 225 && !s.remains.includes(a), 'small wrecks are stripped');
  const r0 = P.res[0];
  s.order([w.id], { t: 'salvage', id: t.id, how: 'fix' });
  run(s, 25);
  const T = s.units(0, u => u.def.id === 'r_tri')[0];
  assert(
    T && T.hp < T.hpMax && P.res[0] === r0 - s.fixCost(UNITS.r_tri)[0] && P.sup === 1 + UNITS.r_tri.sup,
    'a restored Tripod belongs to the Survivors'
  );
  const h = s.spawn('s_catch', 0, 30, 40), weak = s.spawn('m_acid', 2, 34, 40),
    fit = s.spawn('m_acid', 2, 34.5, 41), big = s.spawn('m_brute', 2, 34, 39);
  weak.hp = 30;
  big.hp = 30;
  for (const u of [weak, fit, big, h]) s.order([u.id], { t: 'move', x: u.x, y: u.y });
  s.step();
  s.cast(h, 'net', 34, 40);
  assert(weak.pl === 0 && fit.pl === 2 && big.pl === 2, 'only small and weakened mutants are tamed');
}
{ // Mutants: pods sprout on overgrown ground, land makes room, the dead become ore or make the living grow
  const s = flat([{ faction: 'm', res: [900, 300] }, { faction: 's' }]), P = s.players[0], hq = s.build('m_hq', 0, 15, 15);
  s.build('m_pit', 0, 20.5, 15.5);
  run(s, 6);
  assert(P.land > 200 && s.slots(0) === GROWTH.base + Math.floor(P.land / GROWTH.land));
  s.setRally(hq.id, 15, 22);
  let n = 0;
  while (s.train(hq.id, 'm_claw', true)) n++;
  assert.equal(n, s.slots(0), 'land limits the pods');
  const p = s.pods(0)[0];
  assert(Math.hypot(p.x - 15, p.y - 22) < 3 && P.sup === n * 2 * UNITS.m_claw.sup, 'pods grow at the rally point');
  run(s, UNITS.m_claw.t + 1);
  assert(s.units(0).length === n * 2 && !s.pods(0).length, 'two Runners per pod');
  for (const u of s.units(0)) s.kill(u, null, true);
  const r0 = P.res[0];
  s.kill(s.spawn('s_gun', 1, 19, 20), 0);
  run(s, 5);
  assert(Math.abs(P.res[0] - r0 - UNITS.s_gun.cost[0] * GROWTH.part) < .1, 'overgrowth digests the dead');
  const r = s.spawn('m_claw', 0, 45, 45);
  r.hp = 5;
  for (let i = 0; i < 4; i++) s.kill(s.spawn('s_burn', 1, 45.3, 45 + i * .3), 0);
  run(s, 12);
  assert(r.stage === GROWTH.stages && r.hpMax > UNITS.m_claw.hp * 1.3 && r.scale > 1.2, 'whoever eats grows');
  const B = s.build('s_sup', 1, 15, 24);
  run(s, 10);
  assert(B.hp < B.hpMax - 8, 'overgrowth swallows foreign buildings');
  s.burn(15, 24, 4, 60);
  s.step();
  run(s, 1);
  assert(!s.creep[s.ci(15, 26)], 'fire drives it back');
  run(s, 5);
  assert(!s.creep[s.ci(15, 26)]);
  s.spawn('m_brute', 0, 40, 20);
  const v = s.spawn('s_gun', 1, 41.3, 20);
  s.order([v.id], { t: 'hold' });
  run(s, 1.5);
  assert(v.dead || v.x > 41.9, 'a Brute throws people around');
}
{ // Robots: everything runs on energy, harvesters eat, lines warm up
  const s = flat([{ faction: 'r', res: [3000, 50] }, { faction: 's' }]), P = s.players[0];
  s.build('r_hq', 0, 15, 15);
  const L = s.build('r_line', 0, 22, 15);
  s.build('r_pow', 0, 15, 22);
  run(s, 2);
  assert(P.cap === MAX_SUPPLY && P.en.make > 2 && P.res[1] > 50, 'no supply buildings, but energy');
  for (let i = 0; i < 4; i++) s.train(L.id, 'r_auto');
  const T0 = s.tick;
  while (L.q.length) s.step();
  assert((s.tick - T0) / 20 < UNITS.r_auto.t * 4 * .9 && L.run.n === 4, 'the line warms up');
  s.train(L.id, 'r_auto');
  s.step();
  assert.equal(L.q[0].T, UNITS.r_auto.t);
  while (L.q.length) s.step();
  s.has = () => true;
  s.train(L.id, 'r_weld');
  s.step();
  assert.equal(L.q[0].T, UNITS.r_weld.t + GRID.retool, 'changing over takes time');
  const t = s.spawn('r_thresh', 0, 40, 40);
  for (let x = 42; x < 48; x++) s.flora[40 * s.N + x] = 1;
  const e0 = P.stats.fed;
  run(s, 9);
  assert(P.stats.fed - e0 === 6 * GRID.plant && s.ash[40 * s.N + 45] > s.tick && t.x > 44, 'a Thresher eats its way through the bushes');
  s.kill(s.spawn('s_burn', 1, 50, 42), 0);
  run(s, 6);
  assert(P.stats.fed > e0 + 6 * GRID.plant + 10, 'and the dead');
  s.list.filter(b => b.def.make).forEach(b => s.kill(b, null, true));
  for (let i = 0; i < 20; i++) s.spawn('r_tri', 0, 30 + i % 5 * 2, 25 + (i / 5 | 0) * 2);
  P.res[1] = 0;
  run(s, 5);
  assert(P.en.volt < .6 && s.speed(t) < t.def.sp * .8, 'without power everything is slow');
}
{ // the mind of the Robots: directives reach everybody, and without a core the swarm staggers
  const s = flat([{ faction: 'r', res: [900, 200] }, { faction: 's' }]), hq = s.build('r_hq', 0, 15, 15), m = s.spawn('r_mite', 0, 30, 30);
  run(s, 2);
  const v = s.speed(m);
  assert(s.ability([hq.id], 'hunt') && s.speed(m) > v * 1.15, 'a directive reaches every machine');
  assert(!s.ability([hq.id], 'burn'), 'the mind needs a moment');
  s.kill(hq, 1);
  run(s, 4);
  assert(s.players[0].en.volt < .7 && s.speed(m) < v, 'headless machines are slow');
}
{ // Elites: troops fall from the sky where the player can see, wounded ones go up, heal and land again
  const s = flat([{ faction: 'e', res: [900, 300] }, { faction: 'r' }]), hq = s.build('e_hq', 0, 15, 15),
    B = s.build('e_bar', 0, 21.5, 15.5);
  s.build('e_sup', 0, 15, 22);
  s.spawn('e_worker', 0, 40, 40);
  s.count();
  run(s, 1);
  s.setRally(B.id, 41, 42);
  const foe = s.spawn('r_auto', 1, 41, 42.5);
  foe.stun = 1e9;
  s.train(B.id, 'e_guard');
  while (!s.drops.length) s.step();
  assert(s.players[0].sup === 1 + UNITS.e_guard.sup, 'falling troops use supply');
  run(s, 2.2);
  const g = s.units(0, u => u.def.id === 'e_guard')[0];
  assert(g && Math.hypot(g.x - 41, g.y - 42) < 2 && foe.hp < foe.hpMax, 'drop pods land at the rally point, on somebody');
  g.hp = 30;
  s.setRally(hq.id, 15, 20);
  s.ability([g.id], 'recall');
  run(s, 3);
  assert(!s.units(0, u => u.def.id === 'e_guard').length && s.orbit.length === 1 && s.players[0].sup === 1 + UNITS.e_guard.sup, 'recalled');
  run(s, 22);
  const h = s.units(0, u => u.def.id === 'e_guard')[0];
  assert(h?.hp === h?.hpMax && Math.hypot(h.x - 15, h.y - 20) < 3, 'healed and back');
  s.spawn('e_aegis', 0, 30, 20);
  const p = s.spawn('e_guard', 0, 31, 20);
  run(s, 1);
  const h0 = p.hp;
  s.damage(p, 20, 0, 1);
  assert(Math.abs(h0 - p.hp - 13) < .1, 'the dome takes a third');
  const f = s.spawn('e_frig', 0, 30, 30), t = s.spawn('r_tri', 1, 33, 30);
  s.cast(f, 'ion', 33, 30);
  s.step();
  s.step();
  s.cast(f, 'ion', 33, 30);
  assert(t.stun > s.tick, 'the ion pulse switches machines off');
}
{ // a mixed army arrives close together, and nobody stands inside anybody else
  const s = flat([{ faction: 's', free: 1 }, { faction: 'm' }]), us = [];
  for (const [id, n] of [['s_gun', 16], ['s_tank', 3], ['s_walk', 2], ['s_fort', 1]])
    for (let i = 0; i < n; i++) us.push(s.spawn(id, 0, 14 + i % 6 * 2, 16 + us.length % 7 * 2));
  s.order(us.map(u => u.id), { t: 'move', x: 40, y: 40 });
  run(s, 24);
  const gap = us.map(u => Math.min(...us.filter(v => v !== u).map(v => Math.hypot(u.x - v.x, u.y - v.y) / (u.r + v.r))));
  assert(Math.min(...gap) > .85, 'nobody overlaps: ' + Math.min(...gap));
  assert(gap.reduce((a, b) => a + b) / gap.length < 1.5, 'nobody is lost');
  assert(us.every(u => Math.hypot(u.x - 40, u.y - 40) < 9), 'all arrived');
}
{ // the computer opponent: an order that is refused must not pile up in the list, and a home with no level ground gets its second base next to it
  const m = makeMap(MAPS.cauldron.opts), s = new Sim(m, [{ faction: 's' }, { faction: 'm' }], 7);
  s.base(0, m.bases[0]);
  s.base(1, m.bases[1]);
  s.vision();
  const a = new AI(s, 0, 'normal', { passive: true });
  while (s.tick < 7 * 1200) {
    a.update();
    s.step();
    s.events.length = 0;
  }
  assert(s.builds(0, b => b.def.hq).length > 1, 'second base');
  assert(s.units(0).every(u => u.q.length < 12), 'short lists');
}
{ // super units: one at a time, guns that aim on their own, and a mind that takes over others
  for (const f in FACTIONS) assert.equal(Object.values(UNITS).filter(u => u.f === f && u.only).length, 1, f + ' has one super unit');
  const s = flat([{ faction: 's', res: [9999, 9999] }, { faction: 'm', res: [0, 500] }]), F = s.build('s_yard', 0, 20.5, 20.5);
  for (const [b, x, y] of [['s_hq', 12, 12], ['s_air', 12, 28], ['s_tech', 28.5, 12.5], ['s_sup', 34, 12], ['s_bar', 36.5, 20.5]]) s.build(
    b, 0, x, y
  );
  s.count();
  assert(s.train(F.id, 's_fort') && !s.train(F.id, 's_fort'), 'only one at a time');
  const b = s.spawn('s_fort', 0, 40, 40), l = Array.from({ length: 8 }, (_, i) => s.spawn('m_lotus', 1, 45, 36 + i));
  l.forEach(u => s.order([u.id], { t: 'hold' }));
  s.order([b.id], { t: 'hold' });
  run(s, 4);
  assert(l.filter(u => u.dead || u.hp < u.hpMax).length > 3, 'many guns, many targets');
  const D = s.spawn('m_deep', 1, 20, 45), g = s.spawn('s_tank', 0, 25, 45);
  s.build('m_hq', 1, 50, 52);
  s.count();
  s.step();
  s.cast(D, 'dominate', 25, 45);
  assert.equal(g.pl, 1, 'dominated');
  const v = s.spawn('s_gun', 0, 23, 46);
  s.step();
  s.cast(D, 'scream', 20, 45);
  assert(v.stun > s.tick);
}
{ // the breath of the dragon burns the one and heals the other, and the tree it comes from gives and takes as well
  const s = flat([{ faction: 'm', res: [0, 999] }, { faction: 's' }]), T = s.build('m_tree', 0, 20.5, 20.5), D = s.spawn('m_drake', 0, 26, 40);
  s.build('s_hq', 1, 50, 52);
  const friend = s.spawn('m_brute', 0, 30.5, 41), foe = s.spawn('s_beast', 1, 32, 40), beside = s.spawn('m_brute', 0, 26, 46);
  s.order([friend.id, beside.id], { t: 'hold' });
  friend.hp = beside.hp = 50;
  foe.stun = 9999;
  s.players[1].still = true;
  s.order([D.id], { t: 'attack', id: foe.id });
  run(s, 4);
  assert(foe.hp < foe.hpMax - 60, 'it burns');
  assert(friend.hp > beside.hp + 16, 'it heals');
  assert(s.creep[s.ci(foe.x, foe.y)] === 1, 'the ground blooms under it');
  const a = s.spawn('s_gun', 1, D.x, D.y + 7), b = s.spawn('s_gun', 1, D.x + 4, D.y + 10);
  beside.x = D.x;
  beside.y = D.y + 6;
  s.step();
  beside.hp = 50;
  D.ab.dragonfire = 0;
  s.players[0].know.dragonfire = 1;
  s.cast(D, 'dragonfire', D.x, D.y + 8);
  assert(a.hp < a.hpMax - 100 && b.hp === b.hpMax && beside.hp > 190, 'a line of fire');
  run(s, 6);
  assert(s.creep[s.ci(D.x, D.y + 6)] === 1, 'and grass behind it');
  const near = s.spawn('m_claw', 0, 24, 24), far = s.spawn('m_claw', 0, 45, 24);
  near.hp = far.hp = 10;
  s.step();
  s.ability([T.id], 'sap', T.x, T.y);
  assert(near.hp > 20 && far.hp < 11, 'sap');
  T.ab.wither = 0;
  T.hp = 100;
  const man = s.spawn('s_burn', 1, 26, 28), tank = s.spawn('s_tank', 1, 27, 28), hp = [man.hp, tank.hp];
  s.step();
  s.vision();
  s.flora[s.ci(26, 27)] = 1;
  s.ability([T.id], 'wither', 26, 28);
  run(s, 6);
  assert(hp[0] - man.hp > 100 && hp[1] - tank.hp < hp[0] - man.hp + 60 && hp[1] > tank.hp, 'life is drawn out');
  assert(T.hp > 140 && !s.flora[s.ci(26, 27)], 'the tree drinks');
}
{ // the flagship jumps, but only to places that somebody has seen
  const s = flat([{ faction: 'e', res: [0, 999] }, { faction: 's' }]), D = s.spawn('e_dread', 0, 20, 20);
  s.build('s_hq', 1, 50, 52);
  s.players[0].know.jump = 1;
  s.step();
  s.vision();
  s.players[0].seen.fill(0);
  assert(!s.ability([D.id], 'jump', 40, 30), 'nobody has been there');
  s.players[0].seen.fill(1);
  s.ability([D.id], 'jump', 40, 30);
  run(s, 1);
  assert(Math.hypot(D.x - 20, D.y - 20) < 1, 'it gathers first');
  run(s, 1.5);
  assert(Math.hypot(D.x - 40, D.y - 30) < 1 && s.players[0].res[1] < 960, 'and then it is there');
}
{ // the arena with bases: both build up, money never runs out if so wished, and somebody watches
  const { feud } = await import('../src/arena.js'), { Session } = await import('../src/missions.js'), { MAPS } = await import('../src/map.js');
  const mis = feud({ f: 's', level: 'normal' }, { f: 'm', level: 'normal' }, MAPS.cauldron, 1), g = new Session(mis, makeMap(mis.map), Sim, 3);
  for (let i = 0; i < 90 * 20; i++) { g.step(); g.sim.events.length = 0; }
  assert(g.sim.players[0].res[0] > 5000 && g.sim.players[1].res[1] > 5000, 'endless money');
  assert(g.m.left[0] > 2 && g.m.left[1] > 2 && g.m.focus && !g.result, 'both have built something');
}
{ // the codex has a text for everything it shows
  const src = (await import('fs')).readFileSync(new URL('../src/codex.js', import.meta.url), 'utf8');
  for (const d of [...Object.values(UNITS), ...Object.values(BUILDINGS).filter(b => !b.special)]) assert(
    src.includes(`  ${d.id}: '`), 'codex text for ' + d.id
  );
}
{ // traps: Survivors put them anywhere, nobody sees them, each kind does its work
  const s = flat([{ faction: 's', res: [900, 200] }, { faction: 'r' }]);
  for (const p of s.players) p.seen.fill(1);
  for (const id of ['s_bar', 's_tech']) s.build(id, 0, 10.5, id === 's_bar' ? 10.5 : 16.5);
  const w = s.spawn('s_worker', 0, 20, 30);
  assert(s.orderBuild(w.id, 's_jaw', 23.5, 30.5));
  run(s, 9);
  const jaw = s.list.find(e => e.def?.id === 's_jaw');
  assert(jaw?.prog === 1, 'a Scavenger sets the trap');
  assert(!s.blocked(23.5, 30.5), 'and it can be walked over');
  assert(s.canPlace(0, 's_mine', 24, 30.5), 'not two traps in one place');
  s.order([w.id], { t: 'move', x: 12, y: 30 });
  const a = s.spawn('r_auto', 1, 30, 30.5);
  s.order([a.id], { t: 'move', x: 24.8, y: 30.5 });
  run(s, 1);
  assert(!s.sees(1, jaw), 'hidden from afar');
  assert.equal(s.acquire(a), null, 'nobody shoots at it');
  run(s, 3);
  const hp = a.hp;
  s.order([a.id], { t: 'move', x: 15, y: 30.5 });
  run(s, 1.5);
  assert(a.hp < hp && a.held > s.tick, 'caught');
  const x = a.x;
  run(s, 1);
  assert(Math.abs(a.x - x) < .1, 'and held');
  assert(s.get(jaw.id), 'the jaw stays');
  s.kill(a, null, true);
  s.build('s_mine', 0, 35.5, 30.5);
  s.build('s_jar', 0, 40.5, 40.5);
  const m = [0, 1, 2].map(i => s.spawn('r_auto', 1, 36.8 + i * .7, 30.5)), j = s.spawn('r_mite', 1, 42.2, 40.5);
  s.order(m.map(u => u.id), { t: 'move', x: 33, y: 30.5 });
  s.order([j.id], { t: 'move', x: 39, y: 40.5 });
  run(s, 3);
  assert(m.filter(u => u.dead || u.hp < u.hpMax).length >= 2, 'a mine hits several');
  assert(j.dead || j.hp < j.hpMax, 'the jar burns');
  assert(!s.list.some(e => ['s_mine', 's_jar'].includes(e.def?.id)), 'both work once');
  assert(s.builds(0).every(b => !b.def.trap), 'traps do not count as houses');
}
{ // towers: Survivors anywhere, also on slopes; Robots and Elites only next to their own houses
  const m = makeMap(MAPS.cauldron.opts), s = new Sim(m, [{ faction: 's' }, { faction: 'r' }, { faction: 'e' }]);
  m.bases.slice(0, 3).forEach((b, i) => s.base(i, b));
  for (const p of s.players) p.seen.fill(1);
  s.step();
  const n = [0, 0, 0], ids = ['s_tur', 'r_tur', 'e_tur'];
  for (let y = 4; y < s.N - 4; y += 2) for (let x = 4; x < s.N - 4; x += 2) ids.forEach((id, i) => { if (!s.canPlace(i, id, x, y)) n[i]++; });
  assert(n[0] > n[1] * 5 && n[0] > n[2] * 5, `towers fit: ${n}`);
  assert(n[1] > 5 && n[2] > 5, 'but there is room at home');
}
{ // the Spectre: vanishes, is noticed up close, one shot gives her away, and the fleet listens to her
  const s = flat([{ faction: 'e', res: [0, 900] }, { faction: 's' }]), u = s.spawn('e_rail', 0, 20, 30), g = s.spawn('s_gun', 1, 27, 30);
  s.order([g.id], { t: 'hold' });
  s.order([u.id], { t: 'hold' });
  u.cd = 99;
  run(s, .5);
  assert(s.sees(1, u));
  s.ability([u.id], 'cloak');
  run(s, .5);
  assert(!s.sees(1, u), 'gone');
  const g2 = s.spawn('s_gun', 1, 21.5, 30);
  run(s, .5);
  assert(s.sees(1, u), 'noticed from close by');
  s.kill(g2, null, true);
  run(s, .5);
  assert(!s.sees(1, u));
  const dog = s.spawn('s_catch', 1, 24.5, 30);
  s.order([dog.id], { t: 'hold' });
  run(s, .1);
  s.step();
  assert(s.sees(1, u), 'a wolf smells her from further away');
  s.kill(dog, null, true);
  run(s, .3);
  assert(!s.sees(1, u));
  s.ability([u.id], 'snipe', 27, 30);
  run(s, .3);
  assert(g.dead, 'one perfect shot');
  assert(!s.hidden(u), 'which everybody can see');
  const l = [0, 1, 2].map(i => s.spawn('s_gun', 1, 28 + i, 34));
  s.order(l.map(b => b.id), { t: 'hold' });
  u.hp = u.hpMax = 999;
  s.ability([u.id], 'strike', 29, 34);
  run(s, 2);
  assert(l.every(b => b.hp === b.hpMax), 'three seconds of warning');
  run(s, 1.5);
  assert(l.every(b => b.dead), 'then the rod');
  const v = s.spawn('e_rail', 0, 20, 40), t = s.spawn('s_burn', 1, 28, 40);
  s.order([t.id], { t: 'hold' });
  s.ability([v.id], 'strike', 28, 40);
  run(s, 1);
  s.kill(v, 1);
  run(s, 4);
  assert(!t.dead && t.hp === t.hpMax, 'no Spectre, no strike');
}
{ // building kits fall on enemies, modules are set down gently
  const s = flat([{ faction: 'r' }, { faction: 's' }]), g = s.spawn('s_gun', 1, 23.6, 20);
  s.order([g.id], { t: 'hold' });
  s.build('r_line', 0, 21, 20, false);
  run(s, 1);
  assert.equal(g.hp, g.hpMax);
  run(s, 1);
  assert(g.hp < g.hpMax, 'the kit hits whoever stands there');
}
{ // the atomic bomb: late, one silo, a long warning, no friends
  const s = flat([{ faction: 'r', res: [5000, 4000] }, { faction: 's' }]), A = ABILITIES.sunfall;
  for (const p of s.players) p.seen.fill(1);
  s.build('r_hq', 0, 10, 10);
  for (let i = 0; i < 6; i++) s.build('r_pow', 0, 8 + i * 3, 16);
  assert(needs(BUILDINGS.r_silo).includes('r_dock') && BUILDINGS.r_silo.tier === 3);
  const b = s.build('r_silo', 0, 20, 8);
  assert.equal(s.canPlace(0, 'r_silo', 30, 10), 'You can only have one at a time');
  const near = s.spawn('s_burn', 1, 45, 40), edge = s.spawn('s_gun', 1, 50.5, 40),
    far = s.spawn('s_gun', 1, 54, 40), own = s.spawn('r_auto', 0, 44, 41), hut = s.build('s_sup', 1, 42, 38),
    hq = s.build('s_hq', 1, 40, 44);
  s.order([near.id, edge.id, far.id, own.id], { t: 'hold' });
  for (const u of [near, edge, far, own]) u.cd = 1e9;
  assert(!s.ability([b.id], 'sunfall', 45, 40), 'the warhead is not ready yet');
  run(s, A.first + .2);
  s.players[0].res = [5000, 4000];
  assert(s.ability([b.id], 'sunfall', 45, 40));
  assert(s.players[0].res[0] <= 4800 && s.players[0].res[1] <= 3700, 'it costs ore and energy');
  assert(s.events.some(e => e.t === 'launch'), 'everybody is told');
  run(s, A.t - .5);
  assert(!near.dead && hut.hp === hut.hpMax, 'eleven seconds to get away');
  run(s, 1);
  assert(near.dead && own.dead && hut.dead, 'friend and foe');
  assert(hq.hp < hq.hpMax && !hq.dead, 'a main building survives one');
  assert(far.hp === far.hpMax);
  const g = s.spawn('s_burn', 1, 45, 40), m = s.spawn('r_mite', 0, 46, 41);
  s.order([g.id, m.id], { t: 'hold' });
  g.cd = m.cd = 1e9;
  run(s, 3);
  assert(g.hp < g.hpMax && m.hp === m.hpMax, 'fallout hurts the living, not machines');
  assert(!s.ability([b.id], 'sunfall', 45, 40), 'the next one takes its time');
}
{ // arena: two armies without bases fight until one is gone, and the one who watches sees everything
  const { arena, ARENAS, draft, size, LIMIT, fighters } = await import('../src/arena.js');
  for (const f in FACTIONS) assert(fighters(f).length >= 7 && size(draft(f, 9e5)) <= LIMIT, f + ' has an army');
  for (const id in ARENAS) {
    const mis = arena(
        { f: 's', army: { s_gun: 9, s_tank: 1 }, level: 'normal' }, { f: 'm', army: { m_claw: 5 }, level: 'easy' }, ARENAS[id]
      ),
      g = new Session(mis, makeMap(mis.map), Sim, 3);
    assert.deepEqual(g.m.left, [10, 5]);
    assert(g.sim.players[2].vis.every(v => v), 'the spectator sees everything');
    while (!g.result && g.sim.tick < 6000) g.step();
    assert.equal(g.result?.winner, 0, id + ': the larger army wins');
  }
}
{ // developer mode: endless money and no waiting, only for the player who switched it on
  const m = makeMap(MAPS.cauldron.opts), s = new Sim(m, [{ faction: 's' }, { faction: 's' }]),
    a = s.base(0, m.bases[0]), b = s.base(1, m.bases[1]);
  s.players[0].dev = true;
  run(s, .1);
  s.train(a.id, 's_worker');
  s.train(b.id, 's_worker');
  run(s, 1);
  assert.equal(s.units(0).length, 7);
  assert.equal(s.units(1).length, 6);
  assert(s.players[0].res[0] > 5000 && s.players[1].res[0] < 1000);
}
const F2 = { s: 's_sup', m: 'm_sup', e: 'e_sup' };
// tiers of the main building, the favours that come with them, and the works for super units
for (const f of ['s', 'm', 'r', 'e']) {
  const m = makeMap(MAPS.cauldron.opts),
    s = new Sim(m, [{ faction: f, res: [3000, 3000] }, { faction: 's' }]), hq = s.base(0, m.bases[0]),
    p = s.players[0], T = TIER.req[f], [B, C] = specials(f),
    great = Object.values(UNITS).find(u => u.only && u.f === f),
    top = Object.values(UNITS).find(u => u.f === f && u.tier === 3 && !u.only);
  run(s, 1);
  for (const w of s.units(0)) s.order([w.id], { t: 'stop' });
  assert(p.tier === 1 && hq.tier === 1);
  assert(!s.raise(hq.id), 'needs a house first');
  s.build(T[2], 0, hq.x + 8, hq.y + 5);
  const full = hq.hp;
  assert(s.raise(hq.id) && !s.raise(hq.id), 'one step at a time');
  assert(!s.special(0, B.id, hq.x, hq.y), 'not yet');
  run(s, TIER.t[2] + 2);
  assert(p.tier === 2 && hq.hp > full + 300, f + ' reaches tier II');
  assert(!s.may(0, top) && /III/.test(s.lacks(0, { ...top, req: 0 })), 'the best is still closed');
  assert(!s.special(0, B.id, hq.x, hq.y), 'the favour has to get ready');
  run(s, TIER.first);
  assert(s.special(0, B.id, hq.x, hq.y) && !s.special(0, B.id, hq.x, hq.y), 'and then it cools down');
  run(s, 3);
  s.build(T[3], 0, hq.x - 7, hq.y + 6);
  assert(s.raise(hq.id));
  run(s, TIER.t[3] + TIER.first + 2);
  assert(p.tier === 3 && !s.raise(hq.id), f + ' reaches tier III, and that is the end');
  assert(specials(f).length === 2 && B.tier === 2 && C.tier === 3 && s.special(0, C.id, hq.x, hq.y), f + ' has two favours, none on tier I');
  assert.equal(trains(great.from).length, 1, 'the works build nothing else');
  assert(!trains(great.from).some(u => u !== great) && BUILDINGS[great.from].cradle && BUILDINGS[great.from].tier === 3);
  const y = s.build(great.from, 0, hq.x + 3, hq.y - 9);
  while (p.cap - p.sup < great.sup) s.build(f === 'r' ? 'r_pow' : F2[f], 0, 10 + (p.cap % 7) * 3, 90);
  assert(s.train(y.id, great.id), great.id);
  run(s, great.t + 30);
  assert.equal(s.units(0, u => u.def === great).length, 1, great.n + ' leaves the works');
  s.kill(hq, null);
  assert.equal(p.tier, 1, 'without the main building the knowledge is gone');
}
{ // what the favours do
  const s = flat([{ faction: 's' }, { faction: 'm' }, { faction: 'r' }, { faction: 'e' }], 5), at = [30, 30];
  s.build('s_hq', 0, 8, 8);
  s.build('m_hq', 1, 52, 8);
  s.build('r_hq', 2, 8, 52);
  s.build('e_hq', 3, 52, 52);
  for (const p of s.players) { p.res = [999, 999]; p.watch = true; }
  s.step();
  const tank = s.spawn('s_tank', 0, ...at), rat = s.spawn('m_claw', 1, 31, 30);
  s.order([tank.id, rat.id], { t: 'stop' });
  s.step();
  assert(s.special(2, 'blackout', ...at));
  assert(tank.stun > s.tick && rat.blind > s.tick, 'machines stop, the living go blind');
  assert(s.special(3, 'bulwark', 52, 48) && s.builds(3)[0].shield > s.tick);
  assert(s.special(0, 'tunnel', 20, 30));
  run(s, 2);
  const g = s.guestsOf(0);
  assert(g.length === 4 && s.players[0].sup === tank.def.sup, 'guests need no supply');
  run(s, ABILITIES.tunnel.t + 1);
  assert(!s.units(0, u => g.includes(u)).length, 'and leave again');
}
// abilities of units have to be researched, each in the house that knows how
for (const f in FACTIONS) {
  const s = new Sim(makeMap({ N: 60, seed: 1, scatter: 0, flora: 0, wrecks: 0, bases: [] }), [
      { faction: f, tier: 3, res: [9e3, 9e3] }, { faction: 's' },
    ]),
    p = s.players[0];
  p.know = {};
  p.watch = true;
  for (const l of Object.values(STUDY[f])) {
    assert(BUILDINGS[l.at]?.f === f && l.cost[0] > 0 && l.t > 0, l.ab);
    assert(lessons(l.at).includes(l) && lessons(l.at).length + (BUILDINGS[l.at].up ? 5 : 0) <= 14, 'it fits on the card');
    const u = s.spawn(l.who[0].id, 0, 30, 30),
      b = s.build(l.at, 0, 12 + (BUILDINGS[l.at].size % 2 ? .5 : 0), 12 + (BUILDINGS[l.at].size % 2 ? .5 : 0));
    assert(!s.ability([u.id], l.ab, 32, 30), l.ab + ' is not known yet');
    const ore = p.res[0];
    assert(s.study(b.id, l.ab) && !s.study(b.id, l.ab), 'one lesson at a time');
    s.cancel(b.id);
    assert(p.res[0] === ore && !p.busy[l.ab], 'cancelled and paid back');
    assert(s.study(b.id, l.ab));
    run(s, l.t + (f === 'r' ? l.t : 0) + 1); // without a core everything is slow
    assert(p.know[l.ab] && !p.busy[l.ab] && !s.study(b.id, l.ab), l.ab + ' is known');
    assert(s.ability([u.id], l.ab, 32, 30), l.ab + ' can be used');
    for (const e of [...s.list]) s.kill(e, null, true);
    s.step();
  }
}
{ // tiers, lost houses, captured creatures, and the computer
  const s = flat([{ faction: 's', tier: 1, res: [999, 999] }, { faction: 'm', tier: 1 }]),
    b = s.build('s_tech', 0, 20.5, 20.5), p = s.players[0];
  assert(!s.study(b.id, 'siege') && s.study(b.id, 'stim'), 'siege mode belongs to tier II');
  s.kill(b, 1);
  assert(!p.busy.stim && !p.know.stim, 'the lesson burns with the house');
  const rat = s.spawn('m_claw', 1, 30, 30);
  assert(!s.knows(rat, 'leap'));
  assert(s.tame(rat, 0, 1));
  assert(s.knows(rat, 'leap'), 'a captured creature keeps what it knows');
  assert(flat([{ faction: 'e' }, { faction: 's' }]).players[0].know.recall, 'whoever starts on a higher tier has learned the lower ones');
}
{ // the Verdict Spire gathers current, needs energy, and cannot look up
  const s = flat([{ faction: 'r', res: [0, 200], free: 1 }, { faction: 's' }]),
    T = s.build('r_spire', 0, 20, 30), t = s.spawn('s_tank', 1, 27, 30);
  s.players[1].still = true;
  s.step();
  run(s, .8);
  assert(T.charge > 0 && t.hp === t.hpMax, 'first the hum');
  run(s, .7);
  assert(t.hp < t.hpMax - 200, 'then the beam');
  const e = flat([{ faction: 'r', res: [0, 200], free: 1 }, { faction: 's' }]),
    q = e.build('r_spire', 0, 20, 30), w = e.spawn('s_ship', 1, 26, 30);
  e.players[1].still = true;
  run(e, 4);
  assert(w.hp === w.hpMax && !q.charge, 'not against aircraft');
}
{ // proving ground: everything stands there, everybody hits something, every ability works
  const M = range('s'), g = new Session(M, makeMap(M.map), Sim, 3), s = g.sim;
  for (const f of SIDES) for (const side of [0, 1]) {
    const l = lineUp(s, f, side);
    for (const d of Object.values(UNITS)) if (d.f === f && !d.life) assert(l.some(e => e.def === d), d.id);
    for (const d of buildable(f)) if (!d.gas) assert(l.some(e => e.def === d), `${d.id} has a place`);
    for (const e of l) s.kill(e, null, true);
    s.step();
  }
  s.players[4].undying = s.players[4].still = true;
  const T = targets(s, 4), n = T.length;
  s.spawn('s_fort', 0, 48, 36);
  for (let i = 0; i < 400; i++) g.step();
  assert(T.filter(e => !e.dead).length === n && T.some(e => e.hp < e.hpMax || e.hurtAt > 0), 'hurt, but nobody dies');
  for (const d of Object.values(DEF)) if (FACTIONS[d.f] && !d.special) {
    const q = d.w && power(d, 'light');
    if (q) assert((q.dps ?? q.once) > 1, d.id + ' hits');
    for (const a of d.ab || []) if (a !== 'siege' && !ABILITIES[a].set) assert(deed(d, a).ok, `${d.id} can use ${a}`);
  }
}
{ // weight: tanks gather speed, roll to a stop and turn before they drive; soldiers do not
  const s = flat([{ faction: 's' }, { faction: 'm' }]), t = s.spawn('s_tank', 0, 20, 30), g = s.spawn('s_gun', 0, 20, 40);
  for (const u of [t, g]) s.order([u.id], { t: 'move', x: 40, y: u.y });
  run(s, .5);
  assert(g.x > 21.2 && t.x < 20.6 && t.x > 20, 'the soldier is gone, the tank has just begun');
  run(s, 3.5);
  assert(Math.abs(t.v - t.def.sp) < .05, 'full speed');
  const x = t.x;
  s.order([t.id], { t: 'stop' });
  run(s, 2);
  assert(t.x - x > .3 && t.x - x < 1.2 && t.v === 0, 'it rolls on for a bit');
  for (const id of Object.keys(UNITS).filter(i => UNITS[i].mass)) { // nobody misses the target or circles around it
    const q = flat([{ faction: 's' }, { faction: 'm' }]), u = q.spawn(id, 0, 30, 30);
    for (const [X, Y] of [[41, 30], [30, 30], [30, 27], [36, 36]]) {
      q.order([u.id], { t: 'move', x: X, y: Y });
      run(q, 16);
      assert(Math.hypot(u.x - X, u.y - Y) < 1.3 && !u.q.length && u.v === 0, `${id} arrives`);
    }
  }
}
{ // without an order everybody looks for a target of his own, with one all shoot at the same
  const s = flat([{ faction: 's' }, { faction: 'e' }]);
  for (let i = 0; i < 9; i++) { s.spawn('s_gun', 0, 27, 26 + i); s.spawn('e_guard', 1, 31, 26 + i); }
  s.players[1].still = s.players[1].undying = true;
  const aims = () => new Set(s.units(0).map(u => u.q[0]?.id || u.tgt)).size;
  run(s, 3);
  assert(aims() >= 5, 'fire is spread');
  s.order(s.units(0).map(u => u.id), { t: 'attack', id: s.units(1)[0].id });
  run(s, 1);
  assert.equal(aims(), 1, 'fire is focused');
  assert(s.units(1).every(u => u.doom < 60), 'nothing is counted for ever');
}
{ // high ground: farther down, weaker up, and shells do not care
  const s = new Sim(
      makeMap({ N: 60, seed: 1, scatter: 0, flora: 0, wrecks: 0, bases: [], plateaus: [[14, 30, 12, 2]] }),
      [{ faction: 's', tier: 3 }, { faction: 'e', tier: 3 },]
    ),
    a = s.spawn('s_gun', 0, 24, 30), b = s.spawn('e_guard', 1, 30.4, 30), w = a.def.w[0];
  assert(s.above(a, b) && !s.above(b, a));
  assert.equal(s.reach(a, w, b), w.rg + HIGH.rg);
  assert.equal(s.reach(b, b.def.w[0], a), b.def.w[0].rg);
  const hit = (u, e, w) => {
    const h = e.hp;
    s.launch(u, e, { ...w, v: 0, spl: 0 }, 1);
    return h - e.hp;
  };
  const up = hit(b, a, { dmg: 40, fx: 'rail', vs: 'g', rg: 9 }),
    down = hit(a, b, { dmg: 40, fx: 'rail', vs: 'g', rg: 9 }),
    lob = hit(b, a, { dmg: 40, fx: 'shell', vs: 'g', rg: 9 });
  assert(Math.abs(up - 40 * HIGH.up) < .01 && down === 39 && lob === 40, 'uphill hurts less');
}
{ // outposts: free ground on every map, soldiers take them, and they are worth it
  for (const id in MAPS) {
    const m = makeMap(MAPS[id].opts), s = new Sim(m, [{ faction: 's' }, { faction: 'm' }]);
    assert(s.posts.length >= 4 && s.posts.every(p => p.own === -1));
    for (const p of m.posts) for (let j = -3; j < 3; j++) for (let i = -3; i < 3; i++) {
      const c = (p.y + j) * m.N + p.x + i;
      assert(!m.cliff[c] && m.reachable[c], `${id}: ${p.id} stands in the open`);
    }
  }
  const s = flat([{ faction: 's', res: [0, 0] }, { faction: 'e', res: [0, 0] }]),
    rig = s.post('x_rig', 20, 20), mast = s.post('x_mast', 40, 40);
  const w = s.spawn('s_worker', 0, 22, 20);
  run(s, POST.take + 1);
  assert(rig.own < 0 && !rig.cap, 'workers cannot hold it');
  s.kill(w, null, true);
  const a = s.spawn('s_gun', 0, 22, 20);
  run(s, POST.take + .5);
  assert.equal(rig.own, 0);
  s.players[0].res = [0, 0];
  s.order([a.id], { t: 'move', x: 30, y: 10 });
  run(s, 10);
  assert(rig.own === 0 && s.players[0].res[0] > 28 && !s.players[0].res[1], 'it keeps pumping while nobody is there');
  s.players[0].still = s.players[1].still = true;
  const b = s.spawn('e_guard', 1, 22, 20), c = s.spawn('s_gun', 0, 18, 20);
  run(s, 10);
  assert(rig.own === 0 && rig.cap === 1 && rig.raid, 'nothing changes while both are there');
  s.kill(c, null, true);
  run(s, POST.lose + .5);
  assert.equal(rig.own, -1);
  run(s, POST.take + .5);
  assert.equal(rig.own, 1);
  s.kill(b, null, true);
  assert(!s.players[0].vis[s.ci(40, 25)]);
  s.spawn('s_gun', 0, 42, 40);
  run(s, POST.take + 1);
  assert(mast.own === 0 && s.players[0].vis[s.ci(40, 25)] && !s.players[1].vis[s.ci(40, 25)], 'the mast sees far');
}
{ // the newer weapons, each on a row of dummies that do not fight back
  const field = (id, foes, sec = 3) => {
    const s = flat([{ faction: id[0], tier: 3 }, { faction: 'r', tier: 3 }]), u = s.spawn(id, 0, 20, 30);
    s.players[1].still = true;
    const l = foes.map(([d, x, y]) => s.spawn(d, 1, x, y));
    s.order([u.id], { t: 'attack', id: l[0].id });
    run(s, sec);
    return { s, u, l, lost: l.map(e => e.hpMax - Math.max(0, e.hp)) };
  };
  let r = field('s_catch', [['r_tetra', 23, 30], ['r_tetra', 23.4, 31.6], ['r_tetra', 20, 34]]);
  assert(r.lost[0] > 0 && r.lost[1] > 0 && !r.lost[2], 'the blunderbuss hits everybody in front of it, and nobody else');
  r = field('e_rail', [['r_tetra', 25, 30], ['r_tetra', 28, 30], ['r_tetra', 25, 34]]);
  assert(r.lost[0] > r.lost[1] && r.lost[1] > 0 && !r.lost[2], 'the slug goes through');
  r = field('e_aegis', [['r_tetra', 23, 30], ['r_tetra', 25, 31], ['r_tetra', 27, 32], ['r_tetra', 29, 33]]);
  assert(r.lost[0] > r.lost[1] && r.lost[1] > r.lost[2] && r.lost[2] > 0 && !r.lost[3], 'lightning jumps twice');
  r = field('m_acid', [['r_titan', 24, 30]], 6);
  assert(r.l[0].rust === 3, 'acid eats three points of armour');
  r = field('s_burn', [['r_tetra', 22.5, 30]], 2);
  assert(r.l[0].lit, 'it burns');
  const hp = r.l[0].hp;
  r.s.kill(r.u, null, true);
  run(r.s, 2);
  assert(r.l[0].hp < hp - 5, 'and goes on burning');
  run(r.s, 4);
  assert(!r.l[0].lit, 'until it is out');
  r = field('s_walk', [['r_auto', 24, 30]], .8);
  assert(r.l[0].slow > r.s.tick, 'the harpoon slows');
  r = field('r_tetra', [['e_guard', 25, 30], ['e_guard', 25, 31.4]], 4);
  assert(r.u.rayAt >= r.s.tick - 2 && r.s.zones.some(z => z.k === 'blaze') && r.lost.every(d => d > 0), 'the beam wanders, and the ground burns');
  r = field('r_bomb', [['s_tank', 23, 30], ['s_tank', 23, 32.3]], 5);
  assert(r.lost.every(d => d > 0), 'small bombs');
  r = field('r_titan', [['r_titan', 26, 30]], .5);
  const slow = r.u.spun;
  run(r.s, 6);
  assert(slow < .5 && r.u.spun > .9, 'the barrels turn faster and faster');
  r = field('e_exo', [['r_tetra', 22.4, 30], ['r_auto', 22.4, 31.4]], 4);
  assert(r.lost[0] > 100 && r.lost[1] > 0, 'the blade sweeps');
  r = field('m_acid', [['r_titan', 23, 30]], 5);
  assert(r.l[0].rust > 1, 'acid eats armour');
  r = field('m_lotus', [['e_wing', 25, 30]], 4);
  assert(r.lost[0] > 0, 'the discus reaches whoever flies');
  r = field('r_titan', [['s_tank', 23.4, 30]], 3);
  assert(r.l[0].dead || r.lost[0] > 200, 'the chainsaw');
}
{ // the dance of the Lotus Fury: hurts everybody around her, and she takes only half
  const s = flat([{ faction: 'm', know: 1, res: [0, 300] }, { faction: 's' }]), D = s.spawn('m_lotus', 0, 30, 30), l = [0, 1, 2, 3].map(i => s.spawn('s_gun', 1, 30 + Math.cos(i * 1.57) * 1.7, 30 + Math.sin(i * 1.57) * 1.7));
  const bite = () => { const was = D.hp; s.damage(D, 40, 0, 1); return was - D.hp; }, plain = bite();
  assert(s.ability([D.id], 'dance'));
  assert(Math.abs(bite() - plain / 2) < 1, 'half');
  run(s, 2);
  assert(l.every(u => u.dead || u.hp < u.hpMax), 'all around her');
}
{ // the shield of the Paladin covers the front and nothing else
  const s = flat([{ faction: 'e' }, { faction: 's' }]), P = s.spawn('e_exo', 0, 30, 30), w = UNITS.s_walk.w[0], hit = (x, y) => {
    const was = P.hp = P.hpMax;
    s.hurt(P, { w, src: 0, pl: 1, mul: 1, x0: x, y0: y, hx: P.x, hy: P.y }, 1);
    return was - P.hp;
  };
  assert(hit(36, 30) < hit(24, 30) * .6, 'half from the front');
}
{ // towers that stand together join their beams, and the idle one gives its shot away
  const hit = (n, far = 0) => {
    const s = flat([{ faction: 'e' }, { faction: 'r' }]), e = s.spawn('r_titan', 1, 30, 30);
    s.players[1].still = true;
    for (let i = 0; i < n; i++) s.build('e_tur', 0, 24 - i * (far || 2), 30);
    let best = 0;
    for (let i = 0; i < 40; i++) {
      s.step();
      for (const q of s.events) if (q.t === 'hurt' && q.id === e.id) best = Math.max(best, q.d);
      s.events.length = 0;
    }
    return best;
  };
  assert(hit(2) > hit(1) * 2.1 && hit(4) > hit(2) * 2, 'together they are stronger');
  assert.equal(hit(2, 14), hit(1), 'not across the whole base');
  // the same for the Robots, also when there are several targets, and nothing is wasted on the weak
  const sizes = foe => {
    const s = flat([{ faction: 'r', res: [0, 300], free: 1 }, { faction: 's' }]), out = [];
    s.players[1].still = true;
    for (const y of [29, 31, 33]) s.build('r_spire', 0, 24, y);
    for (let i = 0; i < 3; i++) s.spawn(foe, 1, 32, 27 + i * 4).hp = foe === 's_worker' ? 50 : 535;
    for (let i = 0; i < 30; i++) { s.step(); for (const q of s.events) if (q.t === 'shot') out.push(q.size); s.events.length = 0; }
    return out;
  };
  assert(Math.max(...sizes('s_tank')) === 3, 'spires join whatever each of them was aiming at');
  assert(Math.max(...sizes('s_worker')) === 1, 'one is enough for somebody weak');
}
{ // the Inquisitor: comes in pieces, boxes, turns into an aircraft and back, and stays the same one
  const s = flat([{ faction: 'e', res: [0, 300] }, { faction: 's' }]), at = (id, x, y) => s.spawn(id, 1, x, y);
  s.players[1].still = true;
  run(s, .1);
  s.drop('e_inq', 0, 30, 30);
  run(s, 2.1);
  const u = s.units(0)[0], foe = at('s_tank', 33, 30);
  assert(u.def.id === 'e_inq' && u.kit > s.tick, 'it has landed in pieces');
  assert(!s.ability([u.id], 'morph'), 'pieces cannot fly');
  s.order([u.id], { t: 'attack', id: foe.id });
  run(s, 3);
  assert(foe.hp === foe.hpMax && u.x === u.px, 'and can do nothing before it stands');
  const blows = [];
  for (let i = 0; i < 120; i++) { s.step(); for (const e of s.events) if (e.t === 'shot' && e.id === u.id) blows.push(e.size); s.events.length = 0; }
  assert(foe.hp < foe.hpMax && blows.length > 4 && blows.every((n, i) => n === (i % 4 === 3 ? 2 : 1)), 'every fourth blow is a kick');
  u.hp = 400;
  assert(s.ability([u.id], 'morph'), 'nobody has to research it');
  assert(u.def.id === 'e_inq_jet' && u.def.air && u.hp === 400 && s.units(0)[0] === u, 'the same one, in the air');
  foe.hp = 0;
  s.kill(foe, 0);
  const wing = at('e_wing', 34, 30);
  run(s, 6);
  assert(wing.hp < wing.hpMax || wing.dead, 'up there it hits what flies');
  const near = at('s_gun', u.x + 1, u.y);
  assert(s.ability([u.id], 'morph') && u.def.id === 'e_inq');
  run(s, 1.2);
  assert(near.hp < near.hpMax, 'and comes down like a hammer');
  s.ability([u.id], 'morph');
  s.players[0].know.recall = true;
  run(s, 6);
  s.ability([u.id], 'morph');
  s.ability([u.id], 'recall');
  run(s, 3);
  assert(s.orbit[0]?.def === 'e_inq', 'goes home as what it was built as');
}
{ // nobody on the ground pushes somebody in the air, and the other way round
  const s = flat([{ faction: 's' }, { faction: 'm' }]);
  for (const p of s.players) p.still = true;
  for (const [air, x] of [['s_ship', 20], ['m_drake', 40]]) for (const ground of ['s_fort', 'm_col']) {
    const y = ground === 's_fort' ? 20 : 40, a = s.spawn(air, 0, x, y), g = s.spawn(ground, 0, x + .5, y + .3), at = [a.x, a.y, g.x, g.y];
    run(s, 2);
    assert.deepEqual([a.x, a.y, g.x, g.y], at, `${air} and ${ground} leave each other alone`);
  }
}
{ // the bunker: people go in, shoot farther, cannot be hurt, and climb out again
  const s = flat([{ faction: 's', res: [500, 0] }, { faction: 'r' }]), b = s.build('s_bunk', 0, 20.5, 30.5), l = [0, 1, 2, 3, 4].map(i => s.spawn('s_gun', 0, 24, 27 + i)),
    wolf = s.spawn('s_catch', 0, 24, 33);
  s.step();
  s.count();
  const sup = s.players[0].sup;
  s.order([...l, wolf].map(u => u.id), { t: 'enter', id: b.id });
  run(s, 6);
  assert.equal(b.inside.length, 4, 'room for four');
  assert(s.units(0).length === 2 && s.units(0).includes(wolf) && s.players[0].sup === sup, 'the wolf stays outside, and everybody still counts');
  s.order(s.units(0).map(u => u.id), { t: 'move', x: 8, y: 8 });
  const e = s.spawn('r_titan', 1, 29.5, 30.5);
  s.players[1].still = true;
  run(s, 4);
  assert(e.hp < e.hpMax && b.shotAt > 0, 'they shoot out of it');
  assert(s.empty(b) && s.units(0).length === 6 && !b.inside.length, 'everybody out');
  s.order([l[0].id], { t: 'enter', id: b.id });
  run(s, 5);
  assert.equal(b.inside.length, 1);
  s.kill(b, 1);
  run(s, .2);
  assert(s.units(0).filter(u => u.def.id === 's_gun').length === 5 && !l[0].dead && new Set(s.list).size === s.list.length, 'they survive when it falls');
}
{ // the great gun of the cruiser burns for three seconds
  const s = flat([{ faction: 'e', res: [0, 500], know: 1 }, { faction: 'r' }]), D = s.spawn('e_dread', 0, 20, 30), e = s.spawn('r_titan', 1, 29, 30);
  s.players[1].still = true;
  s.vision();
  s.ability([D.id], 'dawn', 29, 30);
  let hit = 0, first = 0, last = 0;
  for (let i = 0; i < 160; i++) {
    s.step();
    for (const q of s.events) if (q.t === 'hurt' && q.fx === 'nova') { hit += q.d; first ||= s.tick; last = s.tick; }
    s.events.length = 0;
  }
  assert(Math.abs(hit - 450) < 1 && last - first > 50 && first > 55 && !D.mark, 'all of it, spread over three seconds');
}
{ // energy: leaves, rotors and reactors fill the store, and Survivors pay everything in ore
  for (const [f, id] of [['m', 'm_sup'], ['r', 'r_pow'], ['e', 'e_sup']]) {
    const s = flat([{ faction: f, res: [0, 0] }, { faction: 's' }]);
    s.build(f + '_hq', 0, 12, 12);
    run(s, 10);
    const a = s.players[0].res[1];
    s.build(id, 0, 20, 12);
    run(s, 10);
    assert(a > 5 && s.players[0].res[1] - a > a * 1.5, `${id} gives energy`);
  }
  const s = flat([{ faction: 's', res: [200, 100] }, { faction: 'r' }]);
  assert.deepEqual(s.players[0].res, [300, 0]);
  assert(s.pay(0, [200, 50]) && s.players[0].res[0] === 50);
  for (const d of [...Object.values(UNITS), ...Object.values(BUILDINGS)]) assert(d.f !== 's' || !d.cost[1], d.id + ' costs ore only');
  for (const id in MAPS) assert(makeMap(MAPS[id].opts).nodes.every(n => n.t === 'ore'), 'no wells on ' + id);
}
{ // Lancers join their beams: three hit more than three times as hard as one, and whoever is switched off does not count
  const beam = (n, stun) => {
    const s = flat([{ faction: 'e', res: [0, 500], know: 1 }, { faction: 'r' }]), e = s.spawn('r_titan', 1, 30, 30);
    s.players[1].still = true;
    const l = Array.from({ length: n }, (_, i) => s.spawn('e_tank', 0, 22.5 - i % 2 * 2.5, 28 + i * 1.5));
    l.forEach(u => { u.cd = 99; });
    s.ability(l.map(u => u.id), 'unite', 30, 30);
    run(s, .6);
    if (stun) l.find(u => u.lend).stun = s.tick + 99;
    let hit = 0, size = 0;
    for (let i = 0; i < 60; i++) {
      s.step();
      for (const q of s.events) { if (q.t === 'hurt' && q.fx === 'nova') hit += q.d; if (q.t === 'unite') size = q.size; }
      s.events.length = 0;
    }
    assert(l.every(u => !u.mark && !u.lend) && l.filter(u => (u.ab.unite || 0) > s.tick).length === Math.min(6, n), 'afterwards everybody is free, and whoever took part has to wait');
    return [size, Math.round(hit)];
  };
  assert.deepEqual(beam(1), [1, 70]);
  assert.deepEqual(beam(3), [3, 273]);
  assert.deepEqual(beam(3, true), [2, 161]);
  assert.equal(beam(8)[0], 6, 'six at most');
}
{ // the Harbinger: what stands still is hit, what walks is not, and nobody next to it
  const shoot = (walk, x = 32) => {
    const s = flat([{ faction: 'r', res: [0, 300], know: 1 }, { faction: 's' }]), u = s.spawn('r_harb', 0, 20, 30);
    for (const y of [22, 30, 38, 46]) s.spawn('r_worker', 0, 39, y); // somebody has to look
    const e = s.spawn('s_tank', 1, x, 30);
    s.order([u.id], { t: 'attack', id: e.id });
    s.order([e.id], walk ? { t: 'move', x: 32, y: 52 } : { t: 'hold' });
    run(s, 7);
    return [u.shots || 0, e.hpMax - e.hp, s.players[0].res[1]];
  };
  const [n, hit, left] = shoot(false), [m, miss] = shoot(true);
  assert(n === 1 && hit > 80 && left < 300, 'the missile hits whoever stands still, and costs energy');
  assert(m === 1 && miss === 0, 'whoever keeps walking is gone when it comes down');
  assert.equal(shoot(false, 23)[0], 0, 'it cannot fire at its own feet');
}
{ // Elites: a house takes off, flies, and sets down as what it was
  const s = flat([{ faction: 'e' }, { faction: 'r' }]), b = s.base(0, { x: 20, y: 30 }), w = s.spawn('s_burn', 1, 23, 30), cap = s.players[0].cap;
  assert(s.train(b.id, 'e_worker') && !s.takeOff(b.id), 'not while somebody is being trained');
  s.cancel(b.id);
  assert(s.takeOff(b.id) && b.kind === 'u' && !s.blocked(20, 30), 'it leaves the ground');
  assert(!s.weapon(w, b) && s.players[0].cap === cap && s.has(0, 'e_hq') && s.homes(0).length === 1, 'out of reach, and still a home');
  s.order([b.id], { t: 'amove', x: 26, y: 40 });
  run(s, 1);
  assert.equal(b.y, 30, 'it needs time to rise');
  run(s, 9);
  assert(Math.hypot(b.x - 26, b.y - 40) < 1 && s.train(b.id, 'e_worker') === false, 'and nobody is trained up there');
  assert(!s.orderLand(b.id, 1, 1) && s.orderLand(b.id, 30, 40));
  run(s, 6);
  assert(b.kind === 'b' && b.def.id === 'e_hq' && b.x === 30 && s.occ[s.ci(30, 40)] === b.id && s.train(b.id, 'e_worker'), 'back in business');
  s.cancel(b.id);
  s.takeOff(b.id);
  const scrap = s.remains.length;
  s.kill(b, 1);
  assert(!s.homes(0).length && s.remains.length === scrap, 'shot down, and nothing is left');
}
{ // the other version has a model with its movements and an icon for everything there is
  const at = p => new URL('../godot/' + p, import.meta.url), have = new Set(JSON.parse(fs.readFileSync(at('assets/models/models.json'))).map(m => m.id)),
    moves = fs.readFileSync(at('view/Anims.g.cs'), 'utf8'), missing = [];
  for (const { id, house } of Object.values(DEF)) if (!house && !(have.has(id) && moves.includes(`["${id}"]`)
      && [0, 1, 2].every(l => fs.existsSync(at(`assets/models/${id}.${l}.bin`))) && fs.statSync(at(`assets/icons/${id}.png`)).size > 500)) missing.push(id);
  assert.deepEqual(missing, []);
}
console.log('sim ok');
