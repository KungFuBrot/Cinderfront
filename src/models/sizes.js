// Sizes on the battlefield. A person is about 1.4 units tall; tanks, beasts and ships are measured against that (much smaller than in real
// life: a tank has to look heavy next to a person, but it must not hide a whole fight).
// [size, size for which muzzles and smoke were placed]
export const SIZE = {
  s_worker: [1], s_gun: [.98], s_catch: [.98], s_burn: [1], s_hound: [1], s_walk: [.97], s_beast: [1.1, 1.08],
  s_tank: [1.12], s_ship: [1.08], s_fort: [1.06, 1],
  m_worker: [1.15, 1.4], m_claw: [1.15, 1.4], m_acid: [1.2, 1.35], m_burst: [1.15, 1.35], m_brute: [1.12, 1], m_shell: [1.12, 1.1],
  m_spore: [1.05, 1.05], m_moth: [1.15, 1.35], m_veil: [1.12, 1.25], m_col: [1.42, 1.05], m_drake: [1.18, 1], m_vat: [1.0, 1.1], m_brood: [1.15, 1.3],
  m_deep: [.56, 1],
  r_worker: [1.05, 1.2], r_mite: [1.05, 1.25], r_auto: [1.05], r_weld: [1.05], r_thresh: [1.08, 1.1], r_tri: [1.12], r_bomb: [1.12, 1.1],
  r_moloch: [.95, 1], r_titan: [1.5, 1], r_tetra: [1.25, 1],
  e_worker: [1, 1.1], e_guard: [.98], e_rail: [.98], e_aegis: [.98], e_exo: [1.07, 1],
  e_tank: [1.12], e_wing: [1.2], e_frig: [1.18], e_dread: [1.42, 1.35],
};
