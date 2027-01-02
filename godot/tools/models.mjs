// Computes all models of the browser version in three levels of detail and writes them to godot/assets/models: one compressed file per
// model and level, and models.json with skeletons, muzzles, smoke and lights. node godot/tools/models.mjs [id ...]
import fs from 'fs';
import os from 'os';
import zlib from 'zlib';
import { Worker, isMainThread, parentPort } from 'worker_threads';
import { fileURLToPath } from 'url';
const out = new URL('../assets/models/', import.meta.url), { MODELS } = await import('../../src/models.js');

// Layout: "CFM1", counts, box, then the arrays one after the other. All numbers little endian
function pack(M, level) {
  const rest = [];
  M.parts.forEach((p, i) => { const q = p.parent < 0 ? [0, 0, 0] : rest[p.parent]; rest[i] = p.p.map((v, j) => v + q[j]); });
  const flesh = M.flesh, gs = M.geo(level), list = flesh ? [{ g: gs[0], bone: -1 }] : gs.map((g, bone) => ({ g, bone }));
  let n = 0, t = 0;
  for (const { g } of list) { n += g.attributes.position?.count || 0; t += g.index?.count || 0; }
  const P = new Float32Array(n * 3), N = new Int8Array(n * 2), C = new Uint8Array(n * 3), A = new Uint8Array(n * 4), B = new Uint8Array(n * (flesh ? 8 : 1)), I = new Uint32Array(t);
  let o = 0, q = 0;
  const u8 = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (const { g, bone } of list) {
    const p = g.attributes.position, m = p?.count || 0, no = g.attributes.normal, c = g.attributes.color, a = g.attributes.aMat, r = bone < 0 ? [0, 0, 0] : rest[bone];
    for (let i = 0; i < m; i++) {
      const k = o + i;
      for (let j = 0; j < 3; j++) { P[k * 3 + j] = p.array[i * 3 + j] + r[j]; C[k * 3 + j] = u8(Math.sqrt(Math.max(0, c.array[i * 3 + j]))); }
      let [x, y, z] = [no.array[i * 3], no.array[i * 3 + 1], no.array[i * 3 + 2]];
      const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; // octahedron
      x /= l; y /= l; z /= l;
      if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
      N[k * 2] = Math.round(x * 127); N[k * 2 + 1] = Math.round(y * 127);
      const [me, ro, gl, te] = a.array.subarray(i * 4, i * 4 + 4);
      A[k * 4] = u8(me * .5 + .5); A[k * 4 + 1] = u8(ro); A[k * 4 + 2] = u8(gl / 2.5); A[k * 4 + 3] = u8((te + 5) / 6);
      if (flesh) for (let j = 0; j < 4; j++) { B[k * 8 + j] = g.attributes.aBone.array[i * 4 + j]; B[k * 8 + 4 + j] = u8(g.attributes.aWt.array[i * 4 + j]); }
      else B[k] = bone;
    }
    if (g.index) for (const i of g.index.array) I[q++] = o + i;
    o += m;
  }
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  const S = new Uint16Array(n * 3);
  for (let i = 0; i < P.length; i++) S[i] = Math.round((P[i] - lo[i % 3]) / (hi[i % 3] - lo[i % 3] || 1) * 65535);
  const head = Buffer.alloc(40), wide = n > 65535;
  head.write('CFM1'); head.writeUInt32LE(n, 4); head.writeUInt32LE(t, 8); head.writeUInt32LE(flesh ? 1 : 0, 12);
  [...lo, ...hi].forEach((v, i) => head.writeFloatLE(Number.isFinite(v) && Math.abs(v) < 1e8 ? v : 0, 16 + i * 4));
  const raw = Buffer.concat([head, ...[S, N, C, A, B, wide ? I : Uint16Array.from(I)].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))]);
  fs.writeFileSync(new URL(`${M.id}.${level}.bin`, out), zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_LGWIN]: 22 } }));
  M.cache.length = 0;
  return { id: M.id, level, n, t: t / 3, k: flesh ? gs[0].userData.k : 0 };
}

if (!isMainThread) parentPort.on('message', ([id, level]) => parentPort.postMessage(pack(MODELS[id], level)));
else {
  fs.mkdirSync(out, { recursive: true });
  const only = process.argv.slice(2), jobs = Object.keys(MODELS).filter(id => !id.endsWith('_aloft') && (!only.length || only.includes(id))).flatMap(id => [2, 1, 0].map(l => [id, l])).sort((a, b) => b[1] - a[1]);
  const info = {}, t0 = performance.now();
  await Promise.all(Array.from({ length: Math.max(1, Math.min(5, os.cpus().length - 3)) }, () => new Promise((ok, bad) => {
    const w = new Worker(fileURLToPath(import.meta.url));
    const next = () => (jobs.length ? w.postMessage(jobs.shift()) : (w.terminate(), ok()));
    w.on('error', bad);
    w.on('message', r => { (info[r.id] ||= { n: [] }).n[r.level] = r.n; info[r.id].k = r.k; next(); });
    next();
  })));
  const file = new URL('models.json', out), old = only.length && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : [];
  const strip = v => JSON.parse(JSON.stringify(v ?? null));
  const all = Object.values(MODELS).filter(M => !M.id.endsWith('_aloft')).map(M => (info[M.id] ? {
    id: M.id, parts: M.parts.map(p => ({ n: p.n, parent: p.parent, p: p.p })), h: M.h, sc: M.sc || 0, grow: M.grow || 1, flesh: !!M.flesh, org: !!M.org, wob: info[M.id].k * .3,
    muzzle: strip(M.muzzle), siegeMuzzle: strip(M.siegeMuzzle), side: M.side || 0, feet: M.feet || [], light: M.light || 0, smoke: strip(M.smoke), signs: strip(M.signs), nozzle: strip(M.nozzle), lens: strip(M.lens), ...(M.arms && { arms: strip(M.arms) }), hover: M.hover || 0, gas: M.gas || 0,
    verts: info[M.id].n,
  } : old.find(o => o.id === M.id))).filter(Boolean);
  fs.writeFileSync(file, '[\n' + all.map(m => JSON.stringify(m)).join(',\n') + '\n]\n');
  const sum = [0, 1, 2].map(l => Object.values(info).reduce((n, i) => n + i.n[l], 0));
  console.log(Object.keys(info).length, 'models, corners per level', sum.join(' '), ((performance.now() - t0) / 1000).toFixed(0) + ' s');
}
