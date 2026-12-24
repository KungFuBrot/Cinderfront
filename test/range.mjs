// The test of the proving ground as a table: node test/range.mjs [s|m|r|e]
import { entries, measure, rate, KINDS } from '../src/range.js';
import { DEF, ABILITIES } from '../src/data.js';
const f = process.argv[2], t0 = Date.now(),
  n = x => (x === null ? '-' : x.once !== undefined ? Math.round(x.once) + '!' : x.dps.toFixed(1)),
  rows = rate(entries().map(measure));
console.log('name'.padEnd(26), ['life', 'pace', ...KINDS, 'worth'].map(s => s.padStart(7)).join(''), ' abilities (damage)');
for (const r of rows) if (!f || DEF[r.id].f === f) console.log(
  (DEF[r.id].n + (r.dug ? ' (dug in)' : '')).padEnd(26),
  [r.life.toFixed(0), r.pace.toFixed(1), ...KINDS.map(k => n(r[k])), r.worth || ''].map(s => String(s).padStart(7)).join(''), '',
  r.deeds.map(a => `${ABILITIES[a.ab].n}${a.ok ? '' : ' FAILED'} ${a.dmg ? Math.round(a.dmg) : ''}`.trim()).join(', ')
);
console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s');
