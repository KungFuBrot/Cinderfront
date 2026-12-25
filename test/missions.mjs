// Plays every campaign mission headless with a bot in the player's seat. Usage: node test/missions.mjs [id ...] (run=<id> seed=<n> plays a
// single one)
import { spawn } from 'child_process';
import os from 'os';
import { fileURLToPath } from 'url';
import { Sim } from '../src/sim.js';
import { AI } from '../src/ai.js';
import { makeMap } from '../src/map.js';
import { MISSIONS, Session } from '../src/missions.js';
const arg = process.argv.slice(2), one = arg.find(a => a.startsWith('run='));
if (one) {
  const id = one.slice(4), M = MISSIONS[id],
    g = new Session(M, makeMap(M.map), Sim, +arg.find(a => a.startsWith('seed='))?.slice(5) || 7),
    s = g.sim,
    bot = s.builds(0).length && M.map.bases[0].ore !== 0
      ? new AI(s, 0, 'normal', { workers: 40, first: M.map.N && /2$/.test(id) && id !== 'm2' ? 9999 : 200, wave: 34, income: 1 })
      : null;
  // m2: when the next spire should be started
  const max = 25 * 1200, hands = new AI(s, 0, 'normal'), log = [];
  let due = 1200;
  while (!g.result && s.tick < max) {
    if (s.tick % 2400 === 0) log.push(
      `${s.tick / 1200}m sup ${s.players[0].sup} vs ${s.players[1].sup}`
        + (id === 'm2' ? ' spires ' + s.builds(0, b => b.def.id === 'm_sup').length + ' veins ' + g.m.pts.filter(p => p.ok).length : '')
    );
    const save = id === 'm2' && s.tick > due && M.goal(g) && s.players[0].res[0] < 100; // hold the money for the spire
    if (!save) bot?.update();
    g.step();
    // escort the roots, defend the heart s.events.length = 0;
    if (id === 'm2' && s.tick % 200 === 0 && s.tick > 1200) {
      const G = M.goal(g) || g.m.pts[2],
        foe = s.near(17, 17, 24, e => e.pl === 1 && e.kind === 'u')[0],
        a = s.units(0, u => !u.def.worker && !(bot && u.def.id === 'r_thresh'));
      if (a.length > 12 || foe) s.order(a.map(u => u.id), { t: 'amove', x: (foe || G).x, y: (foe || G).y });
    }
    const G = M.goal(g), own = s.units(0, u => !u.def.worker && !(bot && u.def.id === 'r_thresh'));
    if (!bot && s.tick % 7 === 0) hands.micro();
    if (!bot && s.tick % 40 === 0 && G) { // no base: fight forward together, rest until healed, then step onto the goal
      // Elites only heal in orbit
      const foes = own.some(u => s.near(u.x, u.y, 11, e => e.pl === 1 && !e.def.inert).length),
        // robots without a Welder never get any better
        rest = own.filter(u => u.hp < u.hpMax * .75).length > own.length * .3 && (M.f !== 'r' || own.some(u => u.def.heal));
      if (!foes && rest) {
        s.order(own.map(u => u.id), { t: 'stop' });
        for (const u of own) if (u.hp < u.hpMax * .75 && u.def.ab?.includes('recall') && !u.lift) s.ability([u.id], 'recall');
        continue;
      }
      s.order(own.map(u => u.id), { t: 'amove', x: G.x, y: G.y });
    } else if (bot && id === 'm2' && s.tick > due && s.tick % 20 === 0 && G) { // spread the overgrowth along the walking path
      const P = s.players[0];
      P.seen.fill(1);
      const F = s.field(G.x, G.y), w = bot.freeWorker(G);
      let best = null, bd = 1e9;
      if (!w || P.res[0] < 100 || s.units(0, u => u.q.some(o => o.def === 'm_sup')).length) continue;
      for (const b of s.builds(0, b => b.def.creep && b.prog >= 1)) for (let a = 0; a < 6.28; a += .4) {
        const x = Math.round(b.x + Math.cos(a) * 9), y = Math.round(b.y + Math.sin(a) * 9),
          c = s.ci(Math.max(1, Math.min(s.N - 2, x)), Math.max(1, Math.min(s.N - 2, y)));
        if (F[c] < bd && !s.canPlace(0, 'm_sup', x, y)) { bd = F[c]; best = [x, y]; }
      }
      if (best) { s.orderBuild(w.id, 'm_sup', ...best); due = s.tick + 300; }
    } else if (bot && g.m.ring && s.tick % 200 === 0) s.order(own.map(u => u.id), { t: 'amove', ...g.m.ring });
  }
  console.log(
    `${id} ` + (g.result ? (g.result.win ? 'WIN ' : 'LOSE ' + g.result.why) : 'TIMEOUT')
      + ` at ${(g.time / 60).toFixed(1)} min | army left ` + s.units(0, u => !u.def.worker && !(bot && u.def.id === 'r_thresh')).length
      + ' | ' + [...g.objs.values()].map(o => (o.done ? '[x] ' : '[ ] ') + o.text).join('; '),
    arg.includes('-v') ? log.join(', ') : ''
  );
} else {
  const ids = arg.filter(a => MISSIONS[a]).length ? arg.filter(a => MISSIONS[a]) : Object.keys(MISSIONS);
  let k = 0;
  const run = () => new Promise(r => {
    if (k >= ids.length) return r();
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), 'run=' + ids[k++], ...arg.filter(a => a === '-v')]);
    let o = '';
    p.stdout.on('data', d => (o += d));
    p.stderr.on('data', d => (o += d));
    p.on('close', () => { console.log(o.trim()); r(run()); });
  });
  await Promise.all(Array.from({ length: Math.max(1, os.cpus().length >> 1) }, run));
}
