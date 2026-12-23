// Sculpted bodies take a while to compute, so workers do it in the background. Until a finer level has arrived, the coarser one is shown.
import * as THREE from '../vendor/three.module.js';
import { MODELS } from './models.js';

const pool = [], queue = [], asked = new Map();
const start = () => {
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
  for (let i = 0; i < n; i++) {
    const w = new Worker(new URL('./meshes.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = e => {
      w.job = null;
      done(e.data);
      feed();
    };
    w.onerror = () => {
      pool.splice(pool.indexOf(w), 1);
      if (w.job) finish(w.job);
      if (!pool.length) for (const j of queue.splice(0)) finish(j);
    };
    pool.push(w);
  }
};
const feed = () => { for (const w of pool) if (!w.job && queue.length) w.postMessage([(w.job = queue.shift()).id, w.job.level]); };
// no worker left: compute it here
const finish = j => {
  const M = MODELS[j.id];
  M.geo(j.level);
  j.ok();
};
function done([id, level, list]) {
  const M = MODELS[id], j = asked.get(id + level);
  M.cache[level] ||= list.map(({ index, attr, user }) => {
    const g = new THREE.BufferGeometry();
    g.setIndex(new THREE.BufferAttribute(index, 1));
    for (const [n, a, s] of attr) g.setAttribute(n, new THREE.BufferAttribute(a, s));
    g.userData = user;
    return g;
  });
  j?.ok();
}
// Ask for one level of a model. soon: in front of everything that is waiting
export function need(id, level, soon) {
  const k = id + level, old = asked.get(k);
  if (old) {
    if (soon && queue.includes(old)) { queue.splice(queue.indexOf(old), 1); queue.unshift(old); }
    return old.p;
  }
  if (MODELS[id].cache[level]) return Promise.resolve();
  const j = { id, level };
  j.p = new Promise(ok => (j.ok = ok));
  asked.set(k, j);
  if (!pool.length && !asked.off) { try { start(); } catch { asked.off = 1; } }
  if (asked.off || !pool.length) { finish(j); return j.p; }
  soon ? queue.unshift(j) : queue.push(j);
  feed();
  return j.p;
}
export function prepare(level, step) {
  const l = Object.keys(MODELS).filter(id => MODELS[id].slow);
  let n = 0;
  return Promise.all(l.map(id => need(id, level).then(() => step?.(++n / l.length))));
}
// The best level that is there right now. The coarsest is always computed at once
export function level(M, l) {
  if (!M.slow || M.cache[l]) return l;
  const near = [l - 1, l + 1, l - 2, l + 2].find(i => M.cache[i]);
  if (near === undefined) return 0;
  need(M.id, l, true);
  return near;
}
