// All models of the game: loads the files that define them, in this order, and brings them to the right size.
import './models/robots.js';
import './models/mutants.js';
import './models/horror.js';
import './models/garden.js';
import './models/dragon.js';
import './models/survivors.js';
import './models/elites.js';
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
import { MODELS } from './models/kit.js';
import { SIZE } from './models/sizes.js';
import { SOLES } from './models/soles.js';

export { MODELS };

for (const [id, [sc, was = 1.15]] of Object.entries(SIZE)) {
  const M = MODELS[id], k = sc / was, f = v => v?.map(n => n * k);
  Object.assign(M, { sc, grow: k, h: M.h * k, muzzle: f(M.muzzle), siegeMuzzle: f(M.siegeMuzzle), smoke: M.smoke?.map(f) });
}
// A house of the Elites looks the same in the air
for (const id of ['e_hq', 'e_bar', 'e_fac', 'e_port', 'e_dock']) MODELS[id + '_aloft'] = { ...MODELS[id], id: id + '_aloft' };
// Whoever walks stands on the lowest of these points, see solve() in render.js. light: so much of a leap is spent in the air
const LIGHT = { s_hound: .5, m_claw: .5, m_acid: 1, s_worker: .8, s_gun: .9, s_catch: .9, s_burn: .7, e_worker: .8, e_guard: .8, e_rail: .9, e_aegis: .7 };
for (const id in SOLES) {
  const M = MODELS[id];
  M.light = LIGHT[id] || 0;
  M.feet = SOLES[id].flatMap(([n, ...l]) => l.map(p => [M.parts.findIndex(q => q.n === n), ...p]));
}
