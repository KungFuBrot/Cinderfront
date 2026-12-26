// Measures the soles of everybody who walks and writes src/models/soles.js. To be run after legs or feet were changed:
// node tools/soles.mjs [id ...]
import fs from 'fs';
const { MODELS } = await import('../src/models.js'), { DEF } = await import('../src/data.js'), file = new URL('../src/models/soles.js', import.meta.url);
const FOOT = /^([fh][lr]d?|shin[LR]|ft[LR]|l\d[lr]?d|k\dc)$/, only = process.argv.slice(2), n2 = v => +v.toFixed(3);
const all = { ...(only.length && (await import(file)).SOLES) };
for (const M of Object.values(MODELS)) {
  const feet = M.parts.flatMap((p, i) => (FOOT.test(p.n) && !M.parts.some(q => q.parent === i && FOOT.test(q.n)) ? [i] : []));
  if (DEF[M.id]?.kind !== 'u' || DEF[M.id].air || !feet.length || (only.length && !only.includes(M.id))) continue;
  const rest = [], G = M.geo(1);
  M.parts.forEach((p, i) => { rest[i] = p.p.map((v, j) => v + (p.parent < 0 ? 0 : rest[p.parent][j])); });
  all[M.id] = feet.map(k => {
    const P = [], g = M.flesh ? G[0] : G[k], a = g.attributes.position.array;
    for (let i = 0; i < a.length / 3; i++) {
      if (!M.flesh) { P.push([a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]); continue; }
      const B = g.attributes.aBone.array, W = g.attributes.aWt.array;
      let b = 0;
      for (let j = 1; j < 4; j++) if (W[i * 4 + j] > W[i * 4 + b]) b = j;
      if (B[i * 4 + b] === k) P.push([0, 1, 2].map(j => a[i * 3 + j] - rest[k][j]));
    }
    // what touches the ground first when the foot is tilted forward or back
    const S = [-1.2, -.9, -.6, -.3, 0, .3, .6, .9].map(q => P.reduce((l, p) => (p[0] * Math.sin(q) + p[1] * Math.cos(q) < l[0] * Math.sin(q) + l[1] * Math.cos(q) ? p : l)));
    return [M.parts[k].n, ...new Set(S.map(p => p.map(n2).join(', ')))];
  });
}
fs.writeFileSync(file, `// Written by tools/soles.mjs: the soles of everybody who walks, places as seen from the joint they hang on
export const SOLES = {
${Object.entries(all).map(([id, l]) => `  ${id}: [\n    ${l.map(([n, ...p]) => `['${n}', ${p.map(q => `[${q}]`).join(', ')}]`).join(',\n    ')},\n  ],`).join('\n')}
};
`);
console.log(Object.keys(all).length, 'models');
