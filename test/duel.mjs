// AI against AI without graphics. Usage: node test/duel.mjs [rounds] [level] [pair=sr] [-v] — one process per game, prints the win matrix.
import { spawn } from 'child_process';
import os from 'os';
import { fileURLToPath } from 'url';
import { Sim } from '../src/sim.js';
import { AI } from '../src/ai.js';
import { makeMap, MAPS } from '../src/map.js';
import { WILD, wilds } from '../src/missions.js';
const rounds = +process.argv[2] || 1,
  level = process.argv.slice(3).find(a => /^(easy|normal|hard)$/.test(a)) || 'normal',
  verbose = process.argv.includes('-v'), wins = {};
export function duel(a, b, mapId, seed, max = 25) {
  const map = makeMap(MAPS[mapId].opts), s = new Sim(map, [{ faction: a }, { faction: b }, WILD], seed);
  s.base(0, map.bases[0]);
  s.base(1, map.bases[1]);
  wilds(s, 2);
  s.vision();
  const ais = [new AI(s, 0, level), new AI(s, 1, level)], t0 = Date.now();
  let peak = 0, used = {};
  while (s.tick < max * 1200) {
    const t = performance.now();
    ais.forEach(x => x.update());
    s.step();
    peak = Math.max(peak, performance.now() - t);
    for (const e of s.events) if (e.t === 'spawn') used[e.def] = (used[e.def] || 0) + 1;
    s.events.length = 0;
    if (verbose && s.tick % 1200 === 0) console.log(
      s.tick / 1200,
      s.players.slice(0, 2)
        .map((p, i) =>
          `${p.f} ${p.res.map(Math.round)}`
            + (p.f === 'r'
              ? ` en +${p.en.make.toFixed(1)} +${p.en.eat.toFixed(1)} -${p.en.need.toFixed(1)}`
              : p.f === 'm' ? ` pods ${s.pods(i).length}/${s.slots(i)}`
              : '') + ` sup ${p.sup}/${p.cap} w${s.units(i, u => u.def.worker).length} b${s.builds(i).length} ${ais[i].mode} `
            + `k${p.stats.kills}`)
        .join(' | ')
    );
    const alive = [0, 1].map(i => s.builds(i).length > 0);
    if (!alive[0] || !alive[1]) return { w: alive[0] ? 0 : 1, min: s.tick / 1200, peak, ms: (Date.now() - t0) / s.tick, used };
  }
  return { w: -1, min: max, peak, ms: (Date.now() - t0) / s.tick, used };
}
const pair = process.argv.find(x => x.startsWith('pair='))?.slice(5),
  jobs = [['s', 'm'], ['s', 'r'], ['m', 'r'], ['s', 'e'], ['m', 'e'], ['r', 'e']].filter(p => !pair || p.join('') === pair).flatMap(
    ([a, b]) => Array.from({ length: rounds }, (_, i) => ({ a, b, i }))
  );
const one = process.argv.find(x => x.startsWith('job='));
if (one) {
  const { a, b, i } = jobs[+one.slice(4)], m = Object.keys(MAPS)[i % 3], sw = i % 2,
    r = duel(sw ? b : a, sw ? a : b, m, 100 + i), w = r.w < 0 ? '-' : (r.w ^ sw ? b : a);
  console.log(
    `#${a}${b} ${m} -> ${w} ${r.min.toFixed(1)} min, ${r.ms.toFixed(2)} ms/tick, peak ${r.peak.toFixed(0)} ms`,
    verbose ? JSON.stringify(r.used) : ''
  );
} else {
  let next = 0;
  const run = () => new Promise(done => {
    if (next >= jobs.length) return done();
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), 'job=' + next++]);
    let out = '';
    p.stdout.on('data', d => (out += d));
    p.stderr.on('data', d => (out += d));
    p.on('close', () => {
      console.log(out.trim());
      const m = out.match(/#(..) .*-> (.)/);
      if (m) (wins[m[1]] ||= []).push(m[2]);
      done(run());
    });
  });
  await Promise.all(Array.from({ length: Math.max(1, Math.floor(os.cpus().length / 2)) }, run));
  console.log(Object.entries(wins).map(([k, v]) => `${k}: ${v.join('')}`).join('   '));
}
