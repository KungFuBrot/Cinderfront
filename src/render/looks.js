// Some units come in more than one shape: people differ, every second hound is a machine, and every tank crew has its own taste.
// The people of _b and _d are women: half of them all
const LOOKS = {
  s_hound: ['s_hound', 's_hound_r'], s_gun: ['s_gun', 's_gun_b', 's_gun_c', 's_gun_d'],
  s_tank: ['s_tank', 's_tank_b', 's_tank_c', 's_tank_d'],
  ...Object.fromEntries(['s_worker', 's_burn', 's_catch', 's_walk', 'e_worker', 'e_guard', 'e_aegis'].map(id => [id, [id, id + '_b']])),
};
export const looks = id => LOOKS[id] || [id];
// shuffled, but a unit keeps its face
export const skin = (id, n) => { const L = LOOKS[id]; return !L ? id : L[(id === 's_hound' ? n : n * 40503 >> 5) % L.length]; };
