// Arena fights without graphics. Usage: node test/arena.mjs [rounds] [value] [pair=sr] — random armies of the same value, prints who wins.
import { Sim } from '../src/sim.js';
import { Session } from '../src/missions.js';
import { makeMap } from '../src/map.js';
import { arena, ARENAS, draft, size } from '../src/arena.js';
const rounds = +process.argv[2] || 1, value = +process.argv[3] || 2400, only = process.argv.find(a => a.startsWith('pair='))?.slice(5), wins = {};
let seed = 1;
const rand = () => { const v = Math.sin(seed++ * 91.7) * 4375.5; return v - Math.floor(v); };
export function fight(a, b, map, seed) {
  const mis = arena({ f: a, army: draft(a, value, rand), level: 'normal' }, { f: b, army: draft(b, value, rand), level: 'normal' }, ARENAS[map]),
    g = new Session(mis, makeMap(mis.map), Sim, seed), t = performance.now();
  while (!g.result && g.sim.tick < 12 * 1200) { g.step(); g.sim.events.length = 0; }
  return { g, mis, ms: (performance.now() - t) / g.sim.tick };
}
for (let r = 0; r < rounds; r++) for (const a of 'smre') for (const b of 'smre') {
  if (only && only !== a + b) continue;
  const map = Object.keys(ARENAS)[(r + 'smre'.indexOf(a) + 'smre'.indexOf(b)) % 3], { g, mis, ms } = fight(a, b, map, r * 16 + seed), w = g.result?.winner;
  wins[w === 0 ? a : w === 1 ? b : 'nobody'] = (wins[w === 0 ? a : w === 1 ? b : 'nobody'] || 0) + 1;
  console.log(
    `${a}${b} ${map}`.padEnd(12), (w === undefined ? 'open' : w < 0 ? 'nobody' : mis.name(w)).padEnd(24), (g.time / 60).toFixed(1) + ' min',
    `sent ${mis.sides.map(s => size(s.army))}`, `left ${g.m.left}`, ms.toFixed(2) + ' ms/tick', g.result?.why || ''
  );
}
console.log(wins);
