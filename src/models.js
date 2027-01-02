// All models of the game: loads the files that define them, in this order, and brings them to the right size.
import './models/robots.js';
import './models/mutants.js';
import './models/horror.js';
import './models/garden.js';
import './models/lotus.js';
import './models/dragon.js';
import './models/survivors.js';
import './models/elites.js';
import './models/inquisitor.js';
import './models/details.js';
import './models/buildings/survivors.js';
import './models/buildings/mutants.js';
import './models/buildings/meadow.js';
import './models/buildings/robots.js';
import './models/buildings/elites.js';
import './models/buildings/works.js';
import './models/buildings/grove.js';
import './models/buildings/tiers.js';
import './models/buildings/neutral.js';
import './models/buildings/posts.js';
import './models/world.js';
import './models/plants.js';
import './models/landmarks.js';
import './models/wildlife.js';
import { Euler, Quaternion, Vector3 } from '../vendor/three.module.js';
import { MODELS } from './models/kit.js';
import { SIZE } from './models/sizes.js';
import { SOLES } from './models/soles.js';
import { ARMS } from './models/arms.js';

export { MODELS };

for (const [id, [sc, was = 1.15]] of Object.entries(SIZE)) {
  const M = MODELS[id], k = sc / was, f = v => v?.map(n => n * k);
  Object.assign(M, { sc, grow: k, h: M.h * k, muzzle: f(M.muzzle), siegeMuzzle: f(M.siegeMuzzle), smoke: M.smoke?.map(f) });
}
// A house of the Elites looks the same in the air
for (const id of ['e_hq', 'e_bar', 'e_fac', 'e_port', 'e_dock']) MODELS[id + '_aloft'] = { ...MODELS[id], id: id + '_aloft' };
// The Inquisitor is one machine in two shapes
MODELS.e_inq_jet = { ...MODELS.e_inq, id: 'e_inq_jet' };
// Whoever walks stands on the lowest of these points, see solve() in render.js. light: so much of a leap is spent in the air
const LIGHT = { m_claw: .5, m_acid: 1, s_worker: .8, s_gun: .9, s_catch: .45, s_burn: .7, e_worker: .8, e_guard: .8, e_rail: .9, e_aegis: .7 };
for (const id in SOLES) {
  const M = MODELS[id];
  M.light = LIGHT[id] || 0;
  M.feet = SOLES[id].flatMap(([n, ...l]) => l.map(p => [M.parts.findIndex(q => q.n === n), ...p]));
}
// Muzzles come from the posed model, at the moment of the shot: sized like the body, seen from its middle. side: 1 when barrels to the left and
// right take turns
const posed = (M, [j, , tip], i) => {
  const P = M.P, zero = { t: 1, wind: 1, w: 0, mv: 0, a: .3, wk: 0, sg: i === 'siege' || M.id.endsWith('_jet') ? 1 : 0, shots: 0, aim: 0, hp: 1, tier: 1, fire: 1, engaged: 1, G: [] };
  for (const p of M.pose) Object.assign(p, { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 });
  M.anim(P, zero);
  const v = new Vector3(...tip), q = new Quaternion();
  for (let k = M.parts.findIndex(p => p.n === j); k >= 0; k = M.parts[k].parent) {
    const a = M.pose[k], [x, y, z] = M.parts[k].p;
    v.multiplyScalar(a.s).applyQuaternion(q.setFromEuler(new Euler(a.rx, a.ry, a.rz, 'YXZ'))).add(new Vector3(x + a.x, y + a.y, z + a.z));
  }
  return v.multiplyScalar(M.sc || 1.15).toArray();
};
for (const [id, l] of Object.entries(ARMS)) {
  const M = MODELS[id];
  M.arms = l;
  if (l.w.length) M.muzzle = posed(M, l.w.at(-1), 'w');
  if (l.w.length > 1 && !M.side) M.side = 1;
  if (l.siege) M.siegeMuzzle = posed(M, l.siege[0], 'siege');
  if (l.guns) M.gunMuzzles = l.guns.map((g, i) => posed(M, Array.isArray(g[0]) ? g[0] : g, i));
}
