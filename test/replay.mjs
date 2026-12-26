// Saved games: they have to run exactly like the first time, and only with the rules they were played with.
// node test/replay.mjs [--rules]: with --rules it writes down what the rules of today lead to
import assert from 'assert';
import fs from 'fs';
import { Sim } from '../src/sim.js';
import { makeMap, MAPS, rng } from '../src/map.js';
import { BUILDINGS, FACTIONS, RULES, trains } from '../src/data.js';
import { Session, skirmish } from '../src/missions.js';
import { feud } from '../src/arena.js';
import { record, replay, game } from '../src/replay.js';

{ // a saved game runs exactly like the first time, also with the orders of a player
  const sum = s => s.list.reduce((n, e) => n + e.x * 3 + e.y + (e.hp || 0), s.tick) + s.players[0].res[0],
    dice = rng(5), pick = l => l[Math.floor(dice() * l.length)];
  for (const f of ['s', 'e']) {
    const mis = { ...skirmish(f, 'r', MAPS.cauldron, 'normal'), tape: { kind: 'skirmish', sides: [{ f }, { f: 'r', level: 'normal' }], map: 'cauldron' } },
      g = new Session(mis, makeMap(mis.map), Sim, 77), s = g.sim, F = FACTIONS[f];
    g.tape = { seed: 77, log: record(g) };
    for (let t = 0; t < 7000; t++) {
      if (t % 25 === 0) {
        const hq = s.homes(0)[0], w = s.units(0, u => u.def.worker), men = s.units(0, u => !u.def.worker), b = s.builds(0), x = 12 + dice() * 40, y = 12 + dice() * 40;
        if (hq) s.train(hq.id, F.worker);
        for (const id of [F.supply, f + '_bar']) if (w.length > 6 && dice() < .3) s.orderBuild(pick(w).id, id, Math.round(hq.x + dice() * 16 - 8) + .5 * (BUILDINGS[id].size % 2), Math.round(hq.y + dice() * 16 - 8) + .5 * (BUILDINGS[id].size % 2), dice() < .3);
        for (const h of b) if (trains(h.def.id).length && dice() < .5) { s.train(h.id, pick(trains(h.def.id)).id); s.setRally(h.id, x, y); if (dice() < .1) s.cancel(h.id); }
        if (men.length) s.order(men.map(u => u.id), { t: pick(['amove', 'move', 'patrol']), x, y }, dice() < .4);
        const up = s.units(0, u => u.def.house)[0], h = b.find(h => h.def.aloft && !h.q.length);
        if (up) s.orderLand(up.id, Math.round(up.x + dice() * 8), Math.round(up.y + dice() * 8)); else if (h && b.length > 3 && dice() < .1) s.takeOff(h.id);
      }
      g.step();
    }
    g.result = { win: false };
    const T = JSON.parse(JSON.stringify(game(g))), m = replay(T), r = new Session(m, makeMap(m.map), Sim, T.seed);
    r.play = T.log;
    for (let t = 0; t < 7000; t++) r.step();
    assert(T.log.length > 400 && s.units(0).length > 12, 'something happens: ' + T.log.length);
    assert.equal(sum(r.sim), sum(s), 'the same match');
  }
}
{ // whoever changes a rule, a number or a map has to raise RULES, or saved games would run differently from how they were
  let n = 0;
  for (const [a, b, map] of [['s', 'm', 'cauldron'], ['r', 'e', 'maw'], ['e', 's', 'orrery']]) {
    const mis = feud({ f: a, level: 'normal' }, { f: b, level: 'normal' }, MAPS[map]), g = new Session(mis, makeMap(mis.map), Sim, 5);
    for (let t = 0; t < 5000; t++) g.step();
    for (const e of g.sim.list) n += e.x * 3 + e.y + (e.hp || 0);
  }
  const file = new URL('rules.json', import.meta.url), was = JSON.parse(fs.readFileSync(file)), now = { rules: RULES, sum: n.toFixed(6) };
  if (process.argv.includes('--rules')) fs.writeFileSync(file, JSON.stringify(now) + '\n');
  else {
    assert(now.sum === was.sum || now.rules !== was.rules, 'The rules have changed: raise RULES in src/data.js and godot/core/Rules.cs');
    assert.deepEqual(now, was, 'Write the new sum: node test/replay.mjs --rules');
  }
  assert(fs.readFileSync(new URL('../godot/core/Rules.cs', import.meta.url), 'utf8').includes(`Version = ${RULES};`), 'the Godot version has other rules');
}
console.log('replay ok');
