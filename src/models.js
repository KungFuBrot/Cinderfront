// All models of the game: loads the files that define them, in this order, and brings them to the right size.
import './models/robots.js';
import './models/mutants.js';
import './models/survivors.js';
import './models/elites.js';
import './models/details.js';
import './models/buildings/survivors.js';
import './models/buildings/mutants.js';
import './models/buildings/robots.js';
import './models/buildings/elites.js';
import './models/buildings/neutral.js';
import './models/world.js';
import './models/plants.js';
import './models/landmarks.js';
import './models/wildlife.js';
import { MODELS } from './models/kit.js';

export { MODELS };

// Sizes on the battlefield. A person is about 1.4 units tall; tanks, beasts and ships are measured against that (still smaller than in real
// life, or a street would not hold them).
// [size, size for which muzzles and smoke were placed]
const SIZE = {
  s_worker: [1.05], s_gun: [1.05],
  s_catch: [1.05], s_burn: [1.08], s_hound: [1], s_walk: [1.12], s_beast: [1.25, 1.08],
  s_tank: [1.5], s_ship: [1.42], s_fort: [1.26, 1],
  m_worker: [1.15, 1.4], m_claw: [1.15, 1.4], m_acid: [1.2, 1.35], m_burst: [1.15, 1.35], m_brute: [1.15, 1], m_shell: [1.3, 1.1],
  m_spore: [1.05, 1.05], m_moth: [1.2, 1.35], m_veil: [1.15, 1.25], m_col: [1.28, 1.05], m_vat: [1.2, 1.1], m_brood: [1.15, 1.3],
  m_deep: [1.08, 1],
  r_worker: [1.05, 1.2], r_mite: [1.05, 1.25], r_auto: [1.05], r_weld: [1.05], r_thresh: [1.4, 1.1], r_tri: [1.3], r_bomb: [1.4, 1.1],
  r_moloch: [1.25, 1], r_titan: [1.18, 1],
  e_worker: [1, 1.1], e_guard: [1.05], e_rail: [1.05], e_aegis: [1.05],
  e_tank: [1.5], e_wing: [1.45], e_frig: [1.55], e_dread: [1.6, 1.35],
};
for (const [id, [sc, was = 1.15]] of Object.entries(SIZE)) {
  const M = MODELS[id], k = sc / was, f = v => v?.map(n => n * k);
  Object.assign(M, { sc, grow: k, h: M.h * k, muzzle: f(M.muzzle), siegeMuzzle: f(M.siegeMuzzle), smoke: M.smoke?.map(f) });
}
