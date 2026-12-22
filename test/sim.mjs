// Fast checks: maps are connected, every definition is consistent, core rules work.
import assert from 'assert'; import { Sim } from '../src/sim.js'; import { makeMap, MAPS } from '../src/map.js'; import { UNITS, BUILDINGS, FACTIONS, ABILITIES, trains, buildable } from '../src/data.js'; import { MISSIONS, Session } from '../src/missions.js';
const run = (s, sec) => { for (let i = 0; i < sec * 20; i++) s.step(); };
// data
for (const d of Object.values(UNITS)) { if (d.from) assert(BUILDINGS[d.from], d.id); if (d.req) assert(BUILDINGS[d.req], d.id); for (const a of d.ab || []) assert(ABILITIES[a], a); }
for (const f in FACTIONS) { assert.equal(Object.values(UNITS).filter(u => u.f === f && u.from).length, 7, f + ' has 7 units'); assert(buildable(f).length >= 8); }
// maps
const reach = (s, from, pts, name) => { const F = s.field(from.x + 4.5, from.y - 3.5); for (const [x, y] of pts) { const [X, Y] = s.freeSpot(x, y); assert(F[s.ci(X, Y)] < 65535, `${name}: ${x},${y} unreachable`); } };
for (const id in MAPS) { const m = makeMap(MAPS[id].opts), s = new Sim(m, [{ faction: 'k' }, { faction: 'c' }]); reach(s, m.bases[0], m.bases.map(b => [b.x, b.y]), id); }
for (const id in MISSIONS) { const M = MISSIONS[id], g = new Session(M, makeMap(M.map), Sim, 1); reach(g.sim, M.map.bases[0], [...M.map.bases, ...(g.sim.markers || [])].map(p => [p.x, p.y]).concat((M.map.keep || []).map(k => [k[0], k[1]])), id); assert(M.goal(g), id); for (let i = 0; i < 100; i++) g.step(); assert(!g.result, id + ' ends at once'); }
// economy, building and training for each faction
for (const f of ['k', 'c', 'o']) {
  const m = makeMap(MAPS.cauldron.opts), s = new Sim(m, [{ faction: f, res: [2000, 1000] }, { faction: 'k' }]), hq = s.base(0, m.bases[0]), F = FACTIONS[f]; s.base(1, m.bases[1]); run(s, 1); const r0 = s.players[0].res[0]; run(s, 30); assert(s.players[0].res[0] > r0 + 80, f + ' mines');
  const w = s.units(0)[0], n0 = s.units(0).length; let ok = false; for (let r = 5; r < 9 && !ok; r++) for (let a = 0; a < 6.3 && !ok; a += .4) { const x = Math.round(hq.x + Math.cos(a) * r), y = Math.round(hq.y + Math.sin(a) * r); if (!s.canPlace(0, F.supply, x, y)) ok = s.orderBuild(w.id, F.supply, x, y); }
  assert(ok); run(s, 45); assert(s.has(0, F.supply), f + ' finishes supply'); assert.equal(s.units(0).length, n0 - (f === 'c' ? 1 : 0)); assert(s.train(hq.id, F.worker)); run(s, 14); assert.equal(s.units(0).length, n0 + (f === 'c' ? 0 : 1));
  assert(!s.train(hq.id, trains(f + '_hq').find(u => u.req)?.id || 'k_tank'), 'tech is required');
}
// combat: siege tank outranges, shields absorb, stasis protects, blink crosses
{ const m = makeMap({ N: 60, seed: 1, scatter: 0, bases: [] }), s = new Sim(m, [{ faction: 'k' }, { faction: 'o' }]); const t = s.spawn('k_tank', 0, 20, 30), b = s.spawn('o_blade', 1, 31, 30); s.order([b.id], { t: 'hold' }); s.spawn('k_guard', 0, 26, 30); s.ability([t.id], 'siege'); run(s, 6); assert(t.sieged && (b.dead || b.hp < b.hpMax || b.sh < b.shMax), 'siege fires');
  const p = s.spawn('o_stalk', 1, 45, 45); s.ability([p.id], 'blink', 52, 45); run(s, 1); assert(Math.abs(p.x - 52) < .6, 'blink'); }
{ // no buildings on cut-off ledges at the map edge
  const m = makeMap(MAPS.cauldron.opts), s = new Sim(m, [{ faction: 'o' }, { faction: 'c' }]); s.base(0, m.bases[0]); s.players[0].seen.fill(1); s.step(); assert.equal(s.canPlace(0, 'o_sup', 5, 5), 'Nobody can get there', 'ledges are off limits');
}
{ // the player can point at everything, and workers mine after an order or via the rally point
  const m = makeMap(MAPS.cauldron.opts), s = new Sim(m, [{ faction: 'k', res: [500, 0] }, { faction: 'c' }]), hq = s.base(0, m.bases[0], 1);
  assert(s.list.every(e => Number.isFinite(e.px) && Number.isFinite(e.py)), 'every entity has a drawing position');
  const ore = s.list.filter(e => e.t === 'ore').sort((a, b) => Math.hypot(a.x - hq.x, a.y - hq.y) - Math.hypot(b.x - hq.x, b.y - hq.y))[0], w = s.units(0, u => u.def.worker)[0];
  s.order([w.id], { t: 'move', x: hq.x + 6, y: hq.y + 3 }); run(s, 4); s.order([w.id], { t: 'gather', id: ore.id }); run(s, 12); assert.equal(w.q[0]?.t, 'gather', 'worker keeps mining after the order');
  s.setRally(hq.id, ore.x, ore.y, ore.id); s.train(hq.id, 'k_worker'); run(s, 14); const n = s.units(0, u => u.def.worker).find(u => u !== w); assert.equal(n?.q[0]?.t, 'gather', 'new worker mines at the rally point');
}
{ // a braced siege tank never drives, whatever it is told
  const m = makeMap({ N: 60, seed: 1, scatter: 0, bases: [] }), s = new Sim(m, [{ faction: 'k' }, { faction: 'c' }]), t = s.spawn('k_tank', 0, 20, 30); s.ability([t.id], 'siege'); run(s, 2);
  for (const o of ['move', 'amove', 'patrol']) { s.order([t.id], { t: o, x: 45, y: 30 }); run(s, 2); } s.order([t.id], { t: 'attack', id: s.spawn('k_guard', 1, 45, 30).id }); run(s, 2); assert(Math.hypot(t.x - 20, t.y - 30) < .1, 'siege mode stands still');
  s.ability([t.id], 'siege'); s.order([t.id], { t: 'amove', x: 45, y: 30 }); run(s, 4); assert(t.x > 21, 'tank mode drives again');
}
{ // every weapon and every sound the game asks for exists and is audible
  const { NAMES, make, loudness } = await import('../src/foley.js'), src = (await import('fs')).readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const d of [...Object.values(UNITS), ...Object.values(BUILDINGS)]) for (const w of [...(d.w || []), d.siege].filter(Boolean)) assert(NAMES.includes(w.fx), 'sound for ' + w.fx);
  for (const [, l] of src.matchAll(/const (?:HIT|CAST) = \{(.*?)\};/g)) for (const [, n] of l.matchAll(/: '(\w+)'/g)) assert(NAMES.includes(n), 'sound ' + n);
  for (const n of NAMES) { const b = make(n); assert(b.every(Number.isFinite) && loudness(b) > .02 && b.every(x => Math.abs(x) <= 1.51), n + ' is audible and clean'); }
}
{ // the index of the recordings fits the game: known names, no overlaps, sensible loudness
  const fs = await import('fs'), { NAMES } = await import('../src/foley.js'), I = JSON.parse(fs.readFileSync(new URL('../sfx/sfx.json', import.meta.url), 'utf8')); let end = .5;
  for (const [n, L] of Object.entries(I)) for (const [at, len, loud] of L) { assert(NAMES.includes(n), 'unknown recording ' + n); assert(at >= end && len > .05 && len < 5 && loud > .02 && loud < .8, n + ' is cut cleanly'); end = at + len; }
  assert(fs.statSync(new URL('../sfx/sfx.mp3', import.meta.url)).size > 5e5);
}
{ // steam: boilers on the pipe speed up work, and explode when they are shot
  const m = makeMap({ N: 60, seed: 1, scatter: 0, bases: [] }), s = new Sim(m, [{ faction: 'k', res: [900, 0] }, { faction: 'c' }]); s.build('k_hq', 0, 30, 30); const A = s.build('k_bar', 0, 36.5, 30.5), far = s.build('k_bar', 0, 50.5, 50.5), K = s.build('k_sup', 0, 40, 33);
  s.step(); assert.equal(s.players[0].pipes.length, 2, 'three buildings, two pipes'); assert(A.press === .5 && !far.press, 'pressure is shared inside the network'); s.train(A.id, 'k_guard'); s.train(far.id, 'k_guard'); run(s, 12); assert(!A.q.length && far.q.length, 'steam makes it faster');
  const g = s.spawn('k_guard', 0, 43, 33), hp = A.hp; s.step(); K.hp = 100; run(s, 25); assert(K.dead && g.hp < g.hpMax && A.hp < hp, 'a leaking boiler explodes'); assert.equal(A.press, 0);
}
{ // biomass: on mycelium it becomes ore, elsewhere it heals; wounded units fuse
  const m = makeMap({ N: 60, seed: 1, scatter: 0, bases: [] }), s = new Sim(m, [{ faction: 'c', res: [0, 0] }, { faction: 'k' }]); s.build('c_hq', 0, 15, 15); run(s, 6);
  s.kill(s.spawn('k_guard', 1, 19, 15), 0); run(s, 5); assert(Math.abs(s.players[0].res[0] - 10) < .1, 'mycelium digests the dead');
  const r = s.spawn('c_rip', 0, 45, 45); r.hp = 5; s.kill(s.spawn('k_guard', 1, 45.5, 45), 0); run(s, 3); assert(r.hp > 20 && s.players[0].res[0] < 13, 'feeding heals'); s.kill(r, 1);
  const l = Array.from({ length: 9 }, (_, i) => s.spawn('c_rip', 0, 40 + i * .5, 30)); l.forEach(u => (u.hp = 9)); s.step(); assert(s.ability(l.map(u => u.id), 'fuse')); run(s, 4); const a = s.units(0, u => u.def.id === 'c_amal'); assert(a.length === 1 && a[0].hp > 130 && l.filter(u => !u.dead).length === 1, 'eight Rippers make an Amalgam');
  s.kill(a[0], 1); assert.equal(s.units(0, u => u.def.id === 'c_brood').length, 3);
}
{ // time: units go back to where they were, buildings stand still
  const m = makeMap({ N: 60, seed: 1, scatter: 0, bases: [] }), s = new Sim(m, [{ faction: 'o' }, { faction: 'k', res: [500, 0] }]), u = s.spawn('o_blade', 0, 20, 30); run(s, 5); s.order([u.id], { t: 'move', x: 40, y: 30 }); run(s, 3); u.hp = 10; u.sh = 0; assert(u.x > 27); s.ability([u.id], 'rewind'); assert(u.x < 21 && u.hp === 100 && u.sh === 0, 'rewind');
  const w = s.spawn('o_weaver', 0, 30, 40), b = s.build('k_bar', 1, 36.5, 40.5); s.build('k_sup', 1, 50, 50); s.count(); s.train(b.id, 'k_guard'); run(s, 1); s.ability([w.id], 'lock', 36, 40); run(s, 1); assert(b.stasis > s.tick); const t = b.q[0].t; run(s, 4); assert.equal(b.q[0].t, t, 'a locked building does not work'); run(s, 6); assert(b.q[0].t > t);
}
{ // the codex has a text for everything it shows
  const src = (await import('fs')).readFileSync(new URL('../src/codex.js', import.meta.url), 'utf8');
  for (const d of [...Object.values(UNITS), ...Object.values(BUILDINGS).filter(b => !b.special)]) assert(src.includes(`  ${d.id}: '`), 'codex text for ' + d.id);
}
console.log('sim ok');
