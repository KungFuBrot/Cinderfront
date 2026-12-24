// Writes models of the game with their movements for Blender: node tools/cgi/export.mjs <folder> <model[:fineness]> ...
// fineness: size of the triangles of sculpted bodies, 1 = as in the game close up, .6 = finer
// <id>.json describes the arrays in <id>.bin (float32 and uint32). Everything is turned to Blender's axes: forward +X, up +Z.
import { mkdirSync, writeFileSync } from 'fs';
import * as THREE from '../../vendor/three.module.js';
import { MODELS } from '../../src/models.js';
import { setDetail } from '../../src/shapes.js';

const [out, ...ids] = process.argv.slice(2), FPS = 24;
mkdirSync(out, { recursive: true });
setDetail(2);
const still = { t: 0, w: 0, mv: 0, a: 9, wk: 0, sg: 0, tw: 0, aim: 0, shots: 0, fire: 0, hp: 1, belt: 0, sway: 0, pitch: 0, jolt: 0, open: 0, load: 0, eat: 0, hot: 0 };
// name: [frames, frame -> state of the animation]
const CLIPS = {
  idle: [240, f => ({ t: f / FPS })],
  walk: [240, f => ({ t: f / FPS, w: f / FPS * 1.3, mv: 1 })],
  run: [240, f => ({ t: f / FPS, w: f / FPS * 2.6, mv: 1, dash: 1 })],
  fire: [240, f => ({ t: f / FPS, a: f / FPS % 1.1, shots: Math.floor(f / FPS / 1.1), fire: 1 })],
  siege: [240, f => ({ t: f / FPS, sg: 1, a: (f / FPS + 1.4) % 2.4 })],
  work: [240, f => ({ t: f / FPS, wk: 1, belt: f / FPS * .3 })],
};
const tm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
const pose = (M, u) => { // as View.solve
  for (const a of Object.values(M.P)) { a.x = a.y = a.z = a.rx = a.ry = a.rz = 0; a.s = 1; }
  M.anim(M.P, { ...still, ...u });
  const mats = [];
  M.parts.forEach((b, i) => {
    const a = M.P[b.n];
    tm.compose(p.set(b.p[0] + a.x, b.p[1] + a.y, b.p[2] + a.z), q.setFromEuler(e.set(a.rx, a.ry, a.rz, 'YXZ')), s.set(a.s, a.s, a.s));
    mats[i] = b.parent < 0 ? tm.clone() : mats[b.parent].clone().multiply(tm);
  });
  return mats;
};
for (const arg of ids) {
  const [id, fine] = arg.split(':'), M = MODELS[id], bufs = [];
  const head = { id, sc: M.sc || 1, h: M.h, org: !!M.org, muzzle: M.muzzle, parts: M.parts.map(x => x.n), meshes: [], clips: {} };
  let at = 0;
  const add = a => {
    const o = [at, a.length, a instanceof Uint32Array ? 'u4' : 'f4'];
    bufs.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
    at += a.byteLength;
    return o;
  };
  const turn = a => {
    const o = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 3) { o[i] = a[i]; o[i + 1] = -a[i + 2]; o[i + 2] = a[i + 1]; }
    return o;
  };
  if (fine) M.fine = (M.fine || 1) * fine;
  const t0 = Date.now();
  M.geo(2).forEach((g, i) => {
    if (!g?.attributes.position?.count) return;
    const A = g.attributes, o = {
      part: A.aBone ? -1 : i, v: add(turn(A.position.array)), n: add(turn(A.normal.array)), c: add(new Float32Array(A.color.array)),
      m: add(new Float32Array(A.aMat.array)), f: add(new Uint32Array(g.index.array)),
    };
    if (A.aBone) {
      o.b = add(new Float32Array(A.aBone.array));
      o.w = add(new Float32Array(A.aWt.array));
    }
    head.meshes.push(o);
  });
  const skinned = head.meshes.some(m => m.b), rest = [];
  M.parts.forEach((b, i) => { rest[i] = b.p.map((v, j) => v + (b.parent < 0 ? 0 : rest[b.parent][j])); });
  for (const [n, [len, f]] of Object.entries(CLIPS)) {
    const o = new Float32Array((len + 1) * M.parts.length * 8);
    for (let k = 0, j = 0; k <= len; k++) for (const m of pose(M, f(k))) {
      const i = j / 8 % M.parts.length;
      if (skinned) m.multiply(tm.makeTranslation(...rest[i].map(v => -v)));
      m.decompose(p, q, s);
      o.set([p.x, -p.z, p.y, q.w, q.x, -q.z, q.y, s.x], j);
      j += 8;
    }
    head.clips[n] = [len + 1, add(o)];
  }
  writeFileSync(`${out}/${id}.json`, JSON.stringify(head));
  writeFileSync(`${out}/${id}.bin`, Buffer.concat(bufs));
  console.log(
    id, skinned ? 'skinned' : 'rigid', M.parts.length, 'parts', head.meshes.reduce((a, m) => a + m.f[1] / 3, 0), 'triangles', Date.now() - t0, 'ms'
  );
}
