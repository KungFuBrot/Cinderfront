// Writes models of the game as plain meshes for Blender: node tools/cgi/export.mjs <folder> [model ...]
// One json per model: parts with parent and pivot, and per material the triangles. Forward is +X, up is +Y, as in the game.
import { mkdirSync, writeFileSync } from 'fs';
import * as THREE from '../../vendor/three.module.js';
import { MODELS } from '../../src/models.js';
import { MAT, setDetail } from '../../src/shapes.js';

const [out, ...ids] = process.argv.slice(2), r = (a, k = 1e4) => Array.from(a, x => Math.round(x * k) / k);
mkdirSync(out, { recursive: true });
setDetail(2);
for (const id of ids) {
  const M = MODELS[id], parts = M.parts.map(p => {
    const by = {};
    for (const s of p.shapes.flat(9)) {
      const g = s.g.make();
      for (const m of s.g.ops) g.applyMatrix4(m);
      g.computeBoundingBox();
      const o = (by[s.m] ||= { v: [], n: [], f: [] }), at = o.v.length / 3, i = g.index?.array || g.attributes.position.array.map((_, k) => k).slice(0, g.attributes.position.count);
      o.v.push(...r(g.attributes.position.array));
      o.n.push(...r(g.attributes.normal.array, 1e3));
      for (const k of i) o.f.push(k + at);
    }
    return { n: p.n, parent: p.parent, p: p.p, by };
  });
  const used = [...new Set(parts.flatMap(p => Object.keys(p.by)))];
  writeFileSync(`${out}/${id}.json`, JSON.stringify({ id, sc: M.sc, mat: Object.fromEntries(used.map(m => [m, MAT[m]])), parts }));
  console.log(id, parts.length, 'parts', parts.reduce((n, p) => n + Object.values(p.by).reduce((k, o) => k + o.f.length / 3, 0), 0), 'triangles');
}
