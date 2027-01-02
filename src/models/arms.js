// Where every weapon really ends. For each barrel: the joint it hangs on, its rear end and its muzzle (seen from that joint), and the joint that
// turns when the barrel is brought onto the target. From this table come the muzzles below (models.js), and the Godot version lays every barrel
// onto its target with it (View.Aim.cs). Several barrels in a list fire in turn. turn '': the barrel is fixed or has no direction, like a mouth.
// An entry of guns can be a list of barrels: a rack, every missile of a salvo starts from its own place.
// yaw, pitch: how far it may be turned, in radians; lob: it throws, so it does not have to point at anybody
// The tour steps arms:s and gauge (godot/Tour.cs) measure how far barrel and line of fire are apart
const T = .7, held = ([a, b, c], x = 0, y = .06, z = .04) => [a * Math.cos(T) + c * Math.sin(T) + x, b + y, -a * Math.sin(T) + c * Math.cos(T) + z], // see wield in kit.js
  rifle = (a, b, x, y, z) => ['armR', held(a, x, y, z), held(b, x, y, z), 'torso', { yaw: 1.2, pitch: .7 }],
  both = f => [f(-1), f(1)], free = { yaw: 3.2, pitch: .9 };
// small lasers of the Battle Cruiser: lower ones hang head down
const turret = i => [`g${i}`, [.08, (i > 9 ? -1 : 1) * .075, 0], [.385, (i > 9 ? -1 : 1) * .085, 0], `g${i}`, { yaw: 3.2, pitch: 1.3 }];

export const ARMS = {
  s_gun: { w: [rifle([.5, -.145, 0], [.795, -.145, 0])] },
  s_burn: { w: [['armR', [.4, -.36, 0], [.78, -.36, 0], 'torso', { yaw: .9, pitch: .6 }]] },
  s_catch: { w: [rifle([.28, -.14, 0], [.67, -.14, 0], 0, .04)], guns: [['snout', [.2, 0, 0], [.5, -.05, 0], '', { lob: 1 }]] },
  s_walk: { w: [['gun', [.1, .03, 0], [.72, .03, 0], 'gun', { yaw: .7, pitch: .8 }]] },
  s_beast: { w: both(s => ['rack', [-.1, .1, s * .24], [.27, .16, s * .24], 'rack', { yaw: 1, pitch: .9 }]) },
  s_tank: { w: both(s => ['gun', [.1, 0, s * .36], [1.03, 0, s * .36], 'tur', { yaw: .6, pitch: .35 }]), siege: [['tube', [.2, 0, 0], [1.66, 0, 0], 'tur', { yaw: .6, pitch: 0, lob: 1 }]] },
  // three guns on each side: it has to turn its flank to the enemy
  s_ship: { w: [-.1, .25, -.45].map(x => ['body', [x, -.11, .22], [x, -.12, .6], 'body', { yaw: 3.2, pitch: .3, slow: 1 }]) },
  s_fort: {
    w: [['gun', [.6, 0, 0], [3.16, 0, 0], 'tur', { yaw: 3.2, pitch: .3 }]],
    guns: [
      ['c1', [.14, .18, 0], [1.2, .18, 0], 'c1', free], ['c2', [.14, .18, 0], [1.15, .18, 0], 'c2', free], ['mg1', [.05, .3, 0], [.79, .33, 0], 'mg1', free], ['mg2', [.05, .3, 0], [.75, .33, 0], 'mg2', free],
      ['mg3', [.05, .2, 0], [.63, .22, 0], 'mg3', free], ['mg4', [.05, .2, 0], [.63, .22, 0], 'mg4', free], ['har', [.2, .32, 0], [1.05, .37, 0], 'har', free], ['rka', [-.6, .27, 0], [1.03, .27, 0], '', { lob: 1 }],
      ['rkb', [-.6, .27, 0], [1.03, .27, 0], '', { lob: 1 }], ['toada', [.1, .0, 0], [.42, .0, 0], 'cagea', { yaw: 3.2, pitch: 0, lob: 1 }], ['toadb', [.1, .0, 0], [.42, .0, 0], 'cageb', { yaw: 3.2, pitch: 0, lob: 1 }],
      ['fla', [.05, .1, 0], [.72, .1, 0], 'fla', { yaw: 2, pitch: .9 }], ['flb', [.05, .1, 0], [.72, .1, 0], 'flb', { yaw: 2, pitch: .9 }], ['eye', [.1, .74, 0], [.37, .74, 0], 'eye', free],
    ],
  },
  s_tur: { w: both(s => ['gun', [.2, 0, s * .09], [1.06, 0, s * .09], 'aim', { yaw: 3.2, pitch: .7 }]) },
  s_spit: { w: [['toad', [.1, 0, 0], [.5, .0, 0], 'cage', { yaw: 3.2, pitch: 0, lob: 1 }]] },

  m_acid: { w: [['body', [.2, .04, 0], [.5, .04, 0], 'body', { yaw: 1.2, pitch: 1.3 }]] },
  m_spore: { w: [['head', [-.1, .45, 0], [.15, .45, 0], '', { lob: 1 }]] },
  m_veil: { w: [['body', [-.3, -.05, 0], [-.48, -.1, 0], '', { lob: 1 }]] },
  m_vat: { w: [['sac', [0, 0, 0], [0, .15, 0], '', { lob: 1 }]] },
  m_deep: { w: [['head', [.3, .4, 0], [.8, .3, 0], 'head', { yaw: 1.1, pitch: .8 }]] },
  m_col: { w: [], guns: [['body', [.0, 2.1, .45], [.1, 2.45, .55], '', { lob: 1 }], ['body', [.0, 2.1, -.45], [.25, 2.45, -.58], '', { lob: 1 }]] },
  m_drake: { w: [['head', [.2, -.04, 0], [.7, -.04, 0], 'neck2', { yaw: 1.3, pitch: 1 }]], guns: [...[0, 1].map(i => [`paw${i}`, [.05, .0, .06], [.2, .02, .06], `ape${i}`, { yaw: 3.2, pitch: 0, lob: 1 }]), ...both(s => ['body', [0, 1.1, 0], [0, 1.35, s * -1.2], '', { lob: 1 }])] },
  m_tur: { w: [['head', [.18, .05, 0], [.86, -.12, 0], 'head', { yaw: 1, pitch: .9 }]] },

  r_auto: { w: [rifle([.3, -.16, 0], [.88, -.16, 0], 0, .05, -.02)] },
  r_tri: { w: [['eye', [0, 0, 0], [.15, 0, 0], 'head', { yaw: .9, pitch: .6 }]] },
  r_harb: { w: [['ramp', [0, .31, 0], [2.3, .31, 0], '', { lob: 1 }]] },
  r_bomb: { w: both(s => ['bay', [-.25, -.09, s * .22], [.18, -.09, s * .22], '', {}]) },
  r_tetra: { w: [['gun', [0, 0, 0], [.48, 0, 0], '', {}]] },
  r_titan: {
    w: [['gat', [.2, 0, 0], [1.02, 0, 0], 'foreR', { yaw: .9, pitch: .8 }]],
    guns: [
      ['foreL', [.8, 0, 0], [2.3, 0, 0], '', { lob: 1 }], ...both(s => ['pods', [-.1, .55, s * .98], [.37, .6, s * .98], 'pods', { yaw: 1.5, pitch: .6 }]),
      ['eyeL', [0, 0, 0], [.42, 0, 0], 'eyeL', { yaw: 1.5, pitch: 1 }], ['eyeR', [0, 0, 0], [.42, 0, 0], 'eyeR', { yaw: 1.5, pitch: 1 }],
    ],
  },
  r_tur: { w: both(s => ['gun', [-.1, .02, s * .46], [.32, .07, s * .46], 'aim', { yaw: 3.2, pitch: .7 }]) },
  r_spire: { w: [['gem', [0, 0, 0], [0, .1, 0], '', {}]] },

  e_guard: { w: [rifle([.42, -.165, 0], [.89, -.155, 0], .09, -.05, .04)] },
  e_rail: { w: [['gun', [.46, -.145, 0], [1.5, -.14, 0], 'torso', { yaw: 1.2, pitch: .6 }]] },
  e_aegis: { w: [rifle([.42, -.165, 0], [.89, -.155, 0], .12, -.13, -.08)] },
  e_tank: { w: [['gun', [.2, 0, 0], [1.2, 0, 0], 'tur', { yaw: .6, pitch: .4 }]] },
  m_lotus: { w: [], guns: [['upR', [0, 0, 0], [.09, .64, .4], '', { lob: 1 }]] },
  // two machine guns beside the cockpit, and four missiles under each wing
  e_inq_jet: {
    w: both(s => [s < 0 ? 'mgL' : 'mgR', [0, .1, 0], [0, .54, 0], 'hip', { yaw: 1.2, pitch: .8 }]),
    guns: [[['rkL', -.16], ['rkR', .16], ['rkL', -.05], ['rkR', .05]].map(([j, z]) => [j, [.03, -.2, z], [.03, .22, z], '', { lob: 1 }])],
  },
  e_wing: { w: both(s => ['body', [.2, -.04, s * .82], [.74, -.04, s * .82], 'body', { yaw: .5, pitch: .7 }]) },
  e_frig: { w: both(s => ['body', [.5, .24, s * .16], [.87, .24, s * .16], 'body', { yaw: 1.2, pitch: .6 }]) },
  e_dread: { w: [turret(1)], guns: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(turret) },
  e_tur: { w: both(s => ['gun', [.1, 0, s * .34], [.9, 0, s * .34], 'aim', { yaw: 3.2, pitch: .7 }]) },
};
