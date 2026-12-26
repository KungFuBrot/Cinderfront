// Elites: parts of a ship. They come down folded into a bud, touch the ground as little as possible, and somebody waters the plants.
// Every house unfolds by itself: the leaves of its deck lie down, then one part after the other comes up and locks into place. When it is
// each part's turn is told by u.out, 0 to 1, see fan() and rise() in kit.js
import * as THREE from '../../../vendor/three.module.js';
import { C, L, ca, sa, B, pair, S, ringOf, sh, R, T, O, place } from '../../shapes.js';
import { MODELS, def, sin, kick, engine, ports, trim, max0, ss, rise, fan } from '../kit.js';

const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat(9);
export const parts = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => f(i)));
// A foot of the landing gear: strut, hydraulic, plate
const foot = (x, z, h, out = .22) => {
  const l = Math.hypot(x, z) || 1, X = x + x / l * out, Z = z + z / l * out;
  return [
    L('silver', .06, .05, [x, h, z], [X, .1, Z]), L('navy', .035, .035, [x * .86, h, z * .86], [X, .16, Z]),
    C('cera', .13, .19, .07, X, .05, Z, 0, 0, 0, 18), S('glowB', .025, X, .11, Z),
  ];
};
// The deck hovers a hand's breadth above the ground, r wide and h high: a hub, and n leaves on hinges. In flight they stand up around the lid.
// on: what else is fixed to a leaf, with x as the way from the middle
export const hub = (r, h) => [
  C('cera', r * .62, r * .54, .12, 0, h, 0, 0, 0, 0, 36), C('navy', r * .58, r * .58, .02, 0, h + .065, 0, 0, 0, 0, 36),
  R('gold', r * .605, .018, 0, h + .06, 0, 1.57, 0, 0, 40), C('glowB', r * .4, r * .3, .03, 0, h - .08, 0, 0, 0, 0, 24),
];
export const leaves = (n, r, h, a0 = 0, on = []) => {
  const w = r * Math.sin(Math.PI / n) * 1.2;
  return {
    ...parts(n, i => {
      const q = a0 + i / n * 6.283;
      return ['leaf' + i, [
        'base', [ca(q) * r * .6, h, sa(q) * r * .6], ...place([
          T('cera', [r * .43, w * 1.05], [r * .4, w * .98], .1, r * .775, h, 0), T('navy', [r * .31, w * .72], [r * .31, w * .72], .02, r * .78, h + .055, 0),
          B('glowB', .03, .02, w * .7, r * .97, h + .055, 0), ...foot(r * .8, 0, h - .05, .06),
          // what is outside as long as the bud is closed
          T('navy', [r * .3, w * .5], [r * .3, w * .5], .02, r * .8, h - .055, 0), ...pair(s => B('gold', r * .36, .02, .025, r * .79, h - .06, s * w * .36)), ...on,
        ], -r * .6, -h, 0),
      ]];
    }),
    lid: [
      'base', [0, h, 0], S('cera', r * .52, 0, 0, 0, 1, .74, 1), R('gold', r * .5, .02, 0, r * .1, 0, 1.57, 0, 0, 36), S('team', r * .4, 0, r * .15, 0, 1, .66, 1),
      C('navy', r * .16, r * .2, .06, 0, r * .4, 0, 0, 0, 0, 24), S('glowB', r * .1, 0, r * .42, 0, 1, .5, 1),
    ],
  };
};
export const plant = (x, y, z, k = 1) => [
  C('cera', .13 * k, .1 * k, .12 * k, x, y + .06 * k, z, 0, 0, 0, 16),
  L('wood', .02 * k, .015 * k, [x, y + .1 * k, z], [x + .02 * k, y + .34 * k, z]),
  S('leaf', .13 * k, x, y + .4 * k, z, 1.1, .9, 1.1), S('fern', .1 * k, x + .08 * k, y + .33 * k, z + .05 * k),
  S('fern', .09 * k, x - .08 * k, y + .35 * k, z - .04 * k),
];
const wing = (m, s) => T(m, [1.5, .1], [.5, .05], 1.15, 0, 0, 0, s * 1.35, 0, 0, -.42);
export const rail = (r, y, a0, a1, n) => row(n, i => {
  const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n;
  return [
    L('silver', .012, .012, [ca(a) * r, y, sa(a) * r], [ca(a) * r, y + .2, sa(a) * r]),
    L('gold', .012, .012, [ca(a) * r, y + .2, sa(a) * r], [ca(b) * r, y + .2, sa(b) * r]),
  ];
});
// a bowl with an inside and an outside
const bowl = (m, r, depth, x, y, z, w = .05) => {
  const p = k => new THREE.Vector2(r * k, depth * k * k), n = [0, .2, .4, .6, .8, 1];
  return sh(
    new THREE.LatheGeometry(
      [...n.map(k => p(Math.max(k, .001))), ...n.toReversed().map(k => p(Math.max(k * .985, .001)).add(new THREE.Vector2(0, w)))], 40
    ),
    m, x, y, z
  );
};
// An arm of several joints, seen from the side: [distance from its foot, height, thickness], from one to the next, with rings on some
export const bones = (l, gold = []) => [
  ...l.slice(1).map(([x, y, w], i) => L('cera', l[i][2], w, [l[i][0], l[i][1], 0], [x, y, 0])),
  ...gold.map(i => R('gold', l[i][2] * 1.05, .015, l[i][0], l[i][1], 0, 1.57)),
];
const rb = (id, h, p, anim, o) => def(id, p, anim, { h, ...o });

// The flagship itself, on its landing gear, engines still warm
rb(
  'e_hq', 4.4,
  {
    base: [
      '', [0, 0, 0],
      // hull: a long white teardrop, a dark belly
      S('cera', 1, .1, 1.32, 0, 2.0, .56, .98), S('navy', .94, 0, 1.12, 0, 1.98, .46, .94),
      T('cera', [1.7, 1.15], [1.0, .62], .5, -.45, 1.86, 0, 0, 0, 0, -.1), T('navy', [1.2, .8], [.86, .5], .06, -.5, 2.12, 0),
      T('team', [1.25, .34], [1.0, .3], .03, .72, 1.84, 0, 0, 0, -.16),
      ...pair(s => B('gold', 1.5, .02, .02, .7, 1.83, s * .2, 0, 0, -.17)),
      // bow with a garden under glass
      S('glass', .52, 1.12, 1.6, 0, 1.25, .62, .92), R('gold', .5, .022, 1.08, 1.62, 0, 1.4, 0, 0, 36), ...plant(1.0, 1.58, .14, .6),
      ...plant(1.35, 1.52, -.12, .55), ...plant(.8, 1.62, -.16, .5),
      ...pair(s => [
        ...place(
          [
            wing('cera', s), T('team', [.6, .105], [.3, .06], .5, -.3, -.02, s * .32, s * 1.35, 0, 0, -.16),
            T('gold', [.05, .11], [.04, .06], 1.15, .62, 0, 0, s * 1.35, 0, .72),
          ],
          -.65, 1.42, s * 1.32
        ),
        S('blinkB', .05, -1.35, 1.54, s * 1.9),
        ...engine(-1.55, 1.42, s * .5, .32), ...engine(-1.35, 1.02, s * .9, .2),
        C('navy', .34, .28, .3, -1.86, 1.42, s * .5, 0, 0, 1.57, 20),
        ...ports(9, -.35, .17, 1.52, s * .93), ...ports(5, -.1, .17, 1.68, s * .84),
        C('cera', .1, .13, .12, .35, 1.86, s * .42, 0, 0, 0, 16),
        ...pair(q => L('silver', .025, .02, [.38, 1.92, s * .42 + q * .035], [.72, 1.98, s * .42 + q * .035])),
      ]),
      C('glowB', .5, .3, .05, -.1, .74, 0, 0, 0, 0, 24),
    ],
    // what is folded away in flight: the landing gear, the bridge, then ramp, lamps and garden
    gear: ['base', [0, 0, 0], ...pair(s => [-.85, .75].map(x => foot(x, s * .72, .98, .36)).flat())],
    bridge: [
      'base', [0, 0, 0], T('cera', [.8, .7], [.5, .42], .5, -.68, 2.38, 0, 0, 0, 0, -.06), S('visor', .34, -.42, 2.42, 0, .55, .6, 1.0),
      T('cera', [.44, .4], [.24, .2], .34, -.82, 2.78, 0), B('glowB', .02, .06, .3, -.6, 2.82, 0),
    ],
    mast: [
      'bridge', [-.95, 2.9, 0], L('silver', .022, .006, [0, 0, 0], [-.1, .85, 0]), L('silver', .014, .005, [.05, 0, .12], [0, .45, .2]), S('blinkB', .035, -.1, .88, 0),
    ],
    ramp: [
      'base', [.98, .78, .2], ...place([
      T('silver', [.95, .5], [.95, .4], .05, 1.42, .52, .35, 0, -.35, -.62),
      ...pair(k => B('runB', .8, .03, .03, 1.42 + k * .07, .58, .35 + k * .2, 0, -.35, -.62)),
      ], -.98, -.78, -.2),
    ],
    yard: [
      'base', [0, 0, 0], ...row(4, i => [C('cera', .05, .07, .16, 1.15 + i * .16, .08, 1.2 + i * .14), S('glowB', .045, 1.15 + i * .16, .19, 1.2 + i * .14)]),
      ...plant(-1.5, 0, 1.5, 1.25), ...plant(-1.05, 0, 1.75, 1.0), ...plant(1.75, 0, -1.2, 1.1),
    ],
    dish: [
      'base', [-1.25, 2.16, 0], C('navy', .09, .12, .12, 0, 0, 0), S('cera', .24, .02, .22, 0, .4, 1, 1),
      S('navy', .2, .07, .22, 0, .3, 1, 1), L('silver', .012, .008, [.05, .22, 0], [.26, .22, 0]), S('blinkB', .03, .28, .22, 0),
    ],
  },
  (P, u) => {
    const o = u.out ?? 1;
    P.gear.y = (1 - ss(o, 0, .12)) * .62;
    P.bridge.y = -(1 - ss(o, .12, .42)) * .74;
    P.ramp.s = Math.max(.001, ss(o, .3, .4));
    P.ramp.rz = (1 - ss(o, .35, .6)) * 1.1;
    rise(P.yard, ss(o, .55, .8), 1.4);
    P.mast.s = Math.max(.001, ss(o, .45, .7));
    P.dish.s = Math.max(.001, ss(o, .7, .95));
    P.dish.ry = u.t * .8;
  },
  {
    signs: [['pool', 'base', 0, 0, .3, 3.4, [.3, .66, 1], .34], ['jet', 'base', -2.0, 1.42, .5, .24], ['jet', 'base', -2.0, 1.42, -.5, .24]],
  }
);

// A garden with a view
rb(
  'e_sup', 1.9,
  {
    base: ['', [0, 0, 0], ...hub(1.02, .3), C('fern', .56, .56, .06, 0, .4, 0, 0, 0, 0, 28)],
    ...leaves(5, 1.02, .3, .31, [B('team', .16, .03, .3, .8, .37, 0)]),
    // a low wall of glass, and ribs that meet high above the tree
    wall: [
      'base', [0, 0, 0], ...ringOf(10, a => T('glass', [.4, .03], [.36, .03], .34, sa(a) * .66, .56, ca(a) * .66, -.13, a, 0)),
      R('gold', .665, .02, 0, .41, 0, 1.57, 0, 0, 40), R('gold', .635, .016, 0, .74, 0, 1.57, 0, 0, 40),
    ],
    ...parts(5, i => {
      const q = i * 1.2566;
      return ['rib' + i, ['base', [ca(q) * .67, .42, sa(q) * .67], sh(new THREE.TorusGeometry(.67, .022, 6, 20, 1.57), 'gold', -.67, 0, 0, 0, 0, 0, 1, 1.25, 1)]];
    }),
    crown: ['base', [0, 1.28, 0], C('cera', .12, .16, .09, 0, 0, 0, 0, 0, 0, 24), S('glowT', .08, 0, .08, 0, 1, .7, 1)],
    tree: [
      'base', [0, .4, 0], ...place([
        L('wood', .055, .035, [0, .4, 0], [.04, .8, .02]), L('wood', .025, .015, [.02, .66, 0], [.2, .84, .14]),
        S('leaf', .25, .02, .95, 0, 1.15, .75, 1.1), S('fern', .17, .24, .86, .15), S('fern', .16, -.2, .84, -.08),
        S('leaf', .14, -.08, .82, .22),
        ...ringOf(9, (a, i) => S(i % 3 ? 'petal' : 'bloom', .035, ca(a) * (.36 + i % 2 * .1), .46, sa(a) * (.36 + i % 2 * .1))),
        ...ringOf(5, a => S('fern', .09, ca(a + .3) * .48, .45, sa(a + .3) * .48, 1.2, .7, 1.2)),
        B('cera', .24, .04, .09, .18, .5, .36, 0, .4), C('aether', .13, .13, .02, -.3, .44, .3, 0, 0, 0, 18),
        R('silver', .14, .018, -.3, .445, .3, 1.57),
      ], 0, -.4, 0),
    ],
    sail: [
      'base', [0, 1.4, 0], L('silver', .02, .02, [0, 0, 0], [0, .22, 0]), S('cera', .05, 0, .22, 0),
      ...ringOf(2, a => [
        L('silver', .015, .012, [0, .22, 0], [ca(a) * .62, .24, sa(a) * .62]),
        T('navy', [.36, .22], [.36, .22], .015, ca(a) * .42, .25, sa(a) * .42, .35, -a, 0),
        T('gold', [.36, .014], [.36, .014], .02, ca(a) * .42, .255, sa(a) * .42, .35, -a, 0),
      ]),
    ],
  },
  (P, u) => {
    const o = u.out ?? 1;
    fan(P, u, 5, .31);
    rise(P.wall, ss(o, .2, .36), .5);
    for (let i = 0; i < 5; i++) { // the ribs lie outside on the leaves and close above the tree
      const p = P['rib' + i];
      p.ry = -i * 1.2566;
      p.rz = -1.5 * (1 - ss(o, .36 + i * .03, .54 + i * .03));
      p.s = Math.max(.001, ss(o, .26, .36));
    }
    P.tree.s = Math.max(.001, ss(o, .3, .85));
    P.crown.s = Math.max(.001, ss(o, .68, .78));
    P.sail.s = Math.max(.001, ss(o, .8, 1));
    P.sail.ry = u.t * .35;
    P.sail.rz = sin(u.t * .5) * .08;
  },
  { signs: [['pool', 'base', 0, 0, .1, 1.7, [.35, .7, 1], .26]] }
);

// Three fingers around a column of light
const FINGER = [[1.12, .3, .16], [1.2, .95, .14], [1.0, 1.65, .115], [.62, 2.2, .085], [.34, 2.45, .05]];
rb(
  'e_gas', 3.1,
  {
    base: [
      '', [0, 0, 0], ...hub(1.5, .3), C('cera', .62, .7, .22, 0, .42, 0, 0, 0, 0, 30),
      C('aether', .5, .5, .08, 0, .52, 0, 0, 0, 0, 24), R('gold', .56, .03, 0, .54, 0, 1.57, 0, 0, 36),
    ],
    ...leaves(3, 1.5, .3, .52),
    ...parts(3, i => [
      'f' + i, [
        'base', [ca(i * 2.0944 + .52) * 1.12, .3, sa(i * 2.0944 + .52) * 1.12], ...place([
          ...bones(FINGER.slice(0, 3), [1, 2]), S('team', .13, 1.3, 1.0, 0, .6, 1.9, .6), ...row(6, j => S('runV', .04, 1.0 - j * .01, .5 + j * .22, 0)),
        ], -1.12, -.3, 0),
      ],
    ]),
    ...parts(3, i => ['g' + i, ['f' + i, [-.12, 1.35, 0], ...place([...bones(FINGER.slice(2), [1]), S('glowV', .07, .3, 2.47, 0)], -1.0, -1.65, 0)]]),
    ray: ['base', [0, .5, 0], C('runV', .1, .26, 1.9, 0, .95, 0, 0, 0, 0, 16)],
    tank: [
      'base', [0, 0, 0], C('navy', .16, .24, .3, .95, .52, -.95, 0, 0, 0, 16),
      C('glowV', .11, .11, .42, .95, .8, -.95, 0, 0, 0, 14), C('cera', .15, .12, .1, .95, 1.06, -.95, 0, 0, 0, 16),
    ],
    ...parts(3, i => [
      'r' + i,
      [
        'base', [0, .95 + i * .5, 0], R(i % 2 ? 'cera' : 'silver', .62 - i * .1, .05, 0, 0, 0, 1.57, 0, 0, 36),
        ...ringOf(6 - i, a => [
          S('glowV', .04, ca(a) * (.62 - i * .1), .03, sa(a) * (.62 - i * .1)),
          T('gold', [.12, .1], [.08, .06], .06, ca(a + .5) * (.62 - i * .1), 0, sa(a + .5) * (.62 - i * .1), 0, -a - .5, 0),
        ]),
      ],
    ]),
    top: ['base', [0, 2.78, 0], O('glowV', .15, 0, 0, 0, 1, 1.5, 1), R('gold', .26, .018, 0, 0, 0, 1.57, 0, 0, 28)],
  },
  (P, u) => {
    const o = u.out ?? 1;
    fan(P, u, 3, .52);
    for (let i = 0; i < 3; i++) {
      P['f' + i].ry = -i * 2.0944 - .52;
      rise(P['f' + i], ss(o, .2 + i * .04, .42 + i * .04), 1.75);
      P['g' + i].rz = 2.5 * (1 - ss(o, .46 + i * .04, .66 + i * .04));
      P['r' + i].y = sin(u.t * 1.6 + i * 1.4) * .16;
      P['r' + i].ry = u.t * (i % 2 ? -1 : 1);
      P['r' + i].rx = sin(u.t * .9 + i) * .14;
      P['r' + i].s = Math.max(.001, ss(o, .74 + i * .05, .84 + i * .05));
    }
    rise(P.tank, ss(o, .6, .76), 1.2);
    P.ray.s = Math.max(.001, ss(o, .85, .95));
    P.top.s = Math.max(.001, ss(o, .9, 1));
    P.top.y = sin(u.t * 1.3) * .07;
    P.top.ry = u.t * 1.5;
  },
  { signs: [['pool', 'base', 0, 0, .2, 2.6, [.55, .32, 1], .36], ['motes', 'base', 0, .55, 0, .45, [.7, .45, 1]]] }
);

const capsule = k => [
  C('cera', .17 * k, .25 * k, .5 * k, 0, 0, 0, 0, 0, 0, 20), S('cera', .175 * k, 0, .25 * k, 0, 1, .8, 1),
  C('navy', .22 * k, .16 * k, .08 * k, 0, -.29 * k, 0, 0, 0, 0, 18), S('glowB', .13 * k, 0, -.33 * k, 0, 1, .4, 1),
  B('visor', .03, .24 * k, .12 * k, .215 * k, .02, 0), R('gold', .225 * k, .012, 0, -.12 * k, 0, 1.57),
  ...ringOf(3, a => T(
    'team', [.14 * k, .025], [.05 * k, .02], .24 * k, ca(a + .5) * .27 * k, -.14 * k, sa(a + .5) * .27 * k, 0, -a - .5, 0
  )),
];
// Capsules on a carousel. One is always on its way
rb(
  'e_bar', 3.3,
  {
    base: ['', [0, 0, 0], ...hub(1.42, .3)],
    ...leaves(4, 1.42, .3, .785),
    house: [
      'base', [0, 0, 0], S('cera', .62, -.72, .62, -.62, 1.15, .95, 1.05), S('visor', .4, -.42, .78, -.42, .9, .6, .95),
      S('team', .4, -.82, 1.06, -.68, 1.25, .4, 1.05), L('silver', .025, .006, [-.95, 1.2, -.8], [-1.1, 2.6, -.95]),
      S('blinkB', .035, -1.1, 2.62, -.95),
    ],
    // the spine that carries the ring
    mast: [
      'base', [0, 0, 0], C('cera', .2, .34, 1.7, .25, 1.1, -.1, 0, 0, 0, 24), C('navy', .22, .22, .16, .25, 1.96, -.1, 0, 0, 0, 24),
      trim(.28, .25, .7, -.1, .02), trim(.24, .25, 1.3, -.1, .02), ...row(5, i => S('runB', .035, .25, .6 + i * .26, .16 - i * .02)),
    ],
    // launch ring in front
    pad: [
      'base', [.62, .4, .85], C('navy', .46, .5, .08, 0, 0, 0, 0, 0, 0, 28), R('gold', .47, .02, 0, .04, 0, 1.57, 0, 0, 32),
      C('glowB', .3, .3, .02, 0, .045, 0, 0, 0, 0, 24), ...ringOf(4, a => B('hazard', .1, .012, .05, ca(a) * .39, .046, sa(a) * .39, 0, -a, 0)),
    ],
    deco: [
      'base', [0, 0, 0], ...plant(-1.1, .36, .45, .8), ...plant(-.85, .36, .85, .7), ...rail(1.3, .36, 2.2, 3.6, 5), B('cera', .5, .04, .4, -.15, .37, 1.1, .1),
    ],
    car: [
      'base', [.25, 2.05, -.1], C('cera', .3, .2, .14, 0, .06, 0, 0, 0, 0, 24), S('glowT', .12, 0, .16, 0, 1, .6, 1),
      ...ringOf(5, a => [
        T('silver', [.5, .09], [.46, .06], .06, ca(a) * .42, .02, sa(a) * .42, 0, -a, 0),
        L('gold', .02, .02, [ca(a) * .25, .14, sa(a) * .25], [ca(a) * .66, .04, sa(a) * .66]),
      ]),
    ],
    ...parts(5, i => { const a = i * 1.2566; return ['c' + i, ['car', [ca(a) * .72, -.36, sa(a) * .72], ...capsule(.98)]]; }),
    ring: ['base', [.62, .5, .85], R('glowB', .4, .022, 0, 0, 0, 1.57, 0, 0, 30)], fly: ['base', [.62, .95, .85], ...capsule(1.05)],
  },
  (P, u) => {
    const v = (u.belt || 0) * 1.4, k = v % 1, o = u.out ?? 1, up = ss(o, .34, .58);
    fan(P, u, 4, .785);
    rise(P.house, ss(o, .2, .42), 2.35);
    rise(P.mast, up, 1.95);
    rise(P.car, up, 1.95);
    rise(P.deco, ss(o, .84, 1), 1);
    P.pad.s = Math.max(.001, ss(o, .72, .86));
    P.car.ry = u.t * .12 + Math.floor(v) * 1.2566 + Math.min(1, k * 4) * 1.2566;
    for (let i = 0; i < 5; i++) { // folded up they hang close to the mast
      const p = P['c' + i], q = ss(o, .56 + i * .05, .68 + i * .05);
      p.rz = sin(u.t * 1.5 + i) * .025;
      p.x = -ca(i * 1.2566) * .5 * (1 - q);
      p.z = -sa(i * 1.2566) * .5 * (1 - q);
      p.y = .1 * (1 - q);
      p.s = .4 + .6 * q;
    }
    P.fly.y = k < .5 ? k * .1 : (k - .5) ** 2.4 * 30;
    P.fly.s = u.wk > .3 && k > .2 ? Math.min(1, (k - .2) * 6) * Math.min(1, (1 - k) * 8) + .001 : .001;
    P.fly.ry = u.t * 2;
    P.ring.y = (u.t * .8 % 1) * .6 * u.wk;
    P.ring.s = Math.max(.001, ss(o, .86, 1)) * (1 - (u.t * .8 % 1) * .3 * u.wk);
  },
  { signs: [['pool', 'base', .4, 0, .8, 2.5, [.3, .66, 1], .32], ['jet', 'fly', 0, -.4, 0, .16, 1], ['steam', 'base', .62, .4, 1.1, .22]] }
);

// Listens to the fleet. The world above the table is the one below your feet
rb(
  'e_tech', 3.8,
  {
    base: ['', [0, 0, 0], ...hub(1.46, .3)],
    ...leaves(3, 1.46, .3, 1.57),
    mast: [
      'base', [0, 0, 0], C('cera', .24, .52, 1.5, -.35, 1.05, -.5, 0, 0, 0, 28), trim(.4, -.35, .9, -.5, .025), trim(.29, -.35, 1.5, -.5, .02),
      ...ringOf(3, a => T('cera', [.62, .08], [.2, .05], .9, -.35 + ca(a + .5) * .42, .78, -.5 + sa(a + .5) * .42, 0, -a - .5, 0, -.18)),
      ...ringOf(3, a => B('team', .3, .05, .09, -.35 + ca(a + .5) * .5, .62, -.5 + sa(a + .5) * .5, 0, -a - .5, -.55)),
      ...row(6, i => S('runB', .035, -.35, .5 + i * .2, -.06 - i * .05)),
    ],
    table: [
      'base', [0, 0, 0], C('navy', .34, .26, .34, .72, .52, .62, 0, 0, 0, 28), R('gold', .34, .02, .72, .69, .62, 1.57, 0, 0, 32),
      C('glowB', .24, .24, .02, .72, .695, .62, 0, 0, 0, 24),
      ...ringOf(3, a => [
        B('silver', .14, .22, .24, .72 + ca(a) * .66, .47, .62 + sa(a) * .66, 0, -a, .1),
        B('visor', .02, .16, .2, .72 + ca(a) * .59, .6, .62 + sa(a) * .59, 0, -a, .3),
      ]),
    ],
    aux: [
      'base', [0, 0, 0], ...plant(-1.0, .36, .7, .85), C('cera', .16, .2, .4, .95, .52, -.75, 0, 0, 0, 18), S('cera', .16, .95, .72, -.75, 1, .7, 1),
      ...pair(s => L('silver', .014, .005, [.95 + s * .06, .75, -.75], [.95 + s * .14, 1.7, -.8])),
    ],
    dish: [
      'base', [-.35, 1.92, -.5], S('navy', .24, 0, 0, 0), C('cera', .2, .26, .2, 0, .18, 0, 0, 0, 0, 24), bowl('cera', 1.02, .5, 0, .24, 0),
      R('gold', 1.02, .028, 0, .76, 0, 1.57, 0, 0, 50),
      ...ringOf(3, a => L('silver', .018, .014, [ca(a) * .84, .64, sa(a) * .84], [0, 1.3, 0])), S('blinkB', .1, 0, 1.32, 0),
      C('navy', .06, .1, .12, 0, 1.24, 0),
      ...ringOf(8, a => row(3, i => L(
        'gold', .012, .012, [ca(a) * (.25 + i * .24), .31 + (.25 + i * .24) ** 2 * .48, sa(a) * (.25 + i * .24)],
        [ca(a) * (.49 + i * .24), .31 + (.49 + i * .24) ** 2 * .48, sa(a) * (.49 + i * .24)]
      ))),
      ...[.4, .7].map(q => R('navy', q, .012, 0, .31 + q * q * .48, 0, 1.57, 0, 0, 36)),
    ],
    globe: [
      'base', [.72, 1.22, .62], ...[0, 1.047, 2.094].map(a => R('glowB', .32, .008, 0, 0, 0, 0, a, 0, 30)),
      ...[-.18, 0, .18].map(y => R('glowB', Math.sqrt(.32 ** 2 - y * y), .008, 0, y, 0, 1.57, 0, 0, 30)), S('glowB', .06, 0, 0, 0),
      ...row(4, i => S('blinkO', .025, ca(i * 1.9) * .29, -.1 + i * .08, sa(i * 1.9) * .29)),
    ],
    moon: ['base', [.72, 1.22, .62], S('glowB', .04, .5, .06, 0), R('glowB', .5, .005, 0, 0, 0, 1.57, 0, 0, 36)],
  },
  (P, u) => {
    const o = u.out ?? 1, up = ss(o, .2, .48), wide = ss(o, .46, .72);
    fan(P, u, 3, 1.57);
    rise(P.mast, up, 1.75);
    P.dish.ry = (sin(u.t * .3) * 1.6 + u.wk * sin(u.t * .8) * .5) * wide;
    P.dish.rz = (-.5 + sin(u.t * .43) * .18) * wide;
    P.dish.s = .28 + .72 * wide;
    rise(P.dish, up, 1.95);
    rise(P.table, ss(o, .56, .72), .9);
    rise(P.aux, ss(o, .68, .86), 1.6);
    P.globe.ry = u.t * (.5 + u.wk * 1.6);
    P.globe.rz = .4;
    P.globe.y = sin(u.t * 1.4) * .04;
    P.globe.s = Math.max(.001, ss(o, .82, .92));
    P.moon.ry = -u.t * 1.3;
    P.moon.rz = .35;
    P.moon.s = Math.max(.001, ss(o, .9, 1));
  },
  { signs: [['pool', 'base', .7, 0, .9, 2.1, [.3, .7, 1], .36], ['motes', 'base', .72, .75, .62, .25, [.45, .8, 1]]] }
);

// A hangar with a tank that floats in light. Its roof is pushed apart like a telescope
const SHELL = [1.02, 1.05, 1.08, 1.11], half = (m, r, l, x) => sh(new THREE.CylinderGeometry(r, r, l, 32, 1, false, 0, Math.PI), m, x, .4, -.1, 0, 0, 1.57);
rb(
  'e_fac', 3,
  {
    base: ['', [0, 0, 0], ...hub(1.46, .3)],
    ...leaves(4, 1.46, .3, 0),
    ...parts(4, i => {
      const r = SHELL[i], x = -1.08 + i * .44, z = Math.sqrt(r * r - .3) + .005;
      return ['h' + i, [
        'base', [0, 0, 0], half('cera', r, .47, x), sh(new THREE.TorusGeometry(r + .015, .035, 8, 30, Math.PI), 'gold', x + .22, .4, -.1, 0, 1.57, 0),
        T('team', [.36, .5], [.36, .4], .05, x - .02, .4 + r, -.1), ...pair(s => [0, .2].map(q => B('glowB', .1, .025, .02, x - .12 + q, .95, -.1 + s * z))),
        ...(i ? [] : pair(s => engine(-1.42, .62, -.1 + s * .5, .2))),
        ...(i === 1 ? pair(s => T('cera', [.9, .08], [.4, .05], .62, -.65, 1.34, -.1 + s * .72, s * .75, 0, 0, -.2)) : []),
        // behind the doors it is dark, but for the frame of the gate
        ...(i === 3 ? [half('navy', .98, .03, .47), sh(new THREE.TorusGeometry(.8, .018, 6, 30, Math.PI), 'glowB', .485, .4, -.1, 0, 1.57, 0)] : []),
      ]];
    }),
    ramp: [
      'base', [.74, .34, -.1], ...place([T('silver', [.8, 1.3], [.7, 1.2], .05, 1.12, .34, -.1), ...row(4, i => B('runB', .05, .02, 1.0, .8 + i * .2, .375, -.1))], -.74, -.34, .1),
    ],
    aux: ['base', [0, 0, 0], C('cera', .16, .2, .5, 1.05, .55, 1.0, 0, 0, 0, 18), S('glowT', .1, 1.05, .84, 1.0), ...plant(-.9, .36, 1.15, .7)],
    dl: [
      'base', [.48, .42, -.12], T('cera', [.08, .98], [.08, .5], .95, 0, .48, -.44), T('gold', [.09, .05], [.09, .05], .9, 0, .48, -.03),
      B('glowB', .02, .3, .05, .045, .5, -.4),
    ],
    dr: [
      'base', [.48, .42, -.08], T('cera', [.08, .98], [.08, .5], .95, 0, .48, .44), T('gold', [.09, .05], [.09, .05], .9, 0, .48, .03),
      B('glowB', .02, .3, .05, .045, .5, .4),
    ],
    tank: [
      'base', [.95, .78, -.1], T('cera', [.95, .56], [.62, .36], .2, 0, .06, 0), T('navy', [1.0, .6], [.9, .5], .1, 0, -.08, 0),
      S('cera', .2, -.06, .22, 0, 1.2, .6, 1), L('silver', .04, .03, [.1, .24, 0], [.62, .26, 0]),
      ...pair(s => [S('cera', .12, 0, -.06, s * .34, 3.2, .7, .8), B('team', .3, .04, .02, .05, .02, s * .44)]),
      C('glowB', .3, .22, .03, 0, -.15, 0, 0, 0, 0, 20),
    ],
    coil: [
      'base', [-.42, 1.72, -.1], C('navy', .2, .26, .14, 0, 0, 0, 0, 0, 0, 20), R('silver', .42, .045, 0, .2, 0, 1.57, 0, 0, 32),
      ...ringOf(3, a => [
        L('gold', .025, .02, [ca(a) * .15, .05, sa(a) * .15], [ca(a) * .42, .2, sa(a) * .42]), S('glowB', .06, ca(a) * .42, .2, sa(a) * .42),
      ]),
    ],
    arm: [
      'base', [.3, 1.5, .5], S('navy', .11, 0, 0, 0), L('cera', .06, .045, [0, 0, 0], [.42, .2, .1]), S('navy', .06, .42, .2, .1),
      L('silver', .04, .02, [.42, .2, .1], [.68, -.22, 0]), S('glowB', .04, .69, -.25, 0),
    ],
  },
  (P, u) => {
    const w = u.wk, o = u.out ?? 1, up = ss(o, .2, .42), apart = ss(o, .42, .64);
    fan(P, u, 4, 0);
    for (let i = 0; i < 4; i++) {
      rise(P['h' + i], up, 1.95);
      P['h' + i].x = (.66 - i * .44) * (1 - apart);
    }
    rise(P.dl, up, 1.95);
    rise(P.dr, up, 1.95);
    P.dl.x = P.dr.x = -.66 * (1 - apart);
    P.dl.z = -w * .62;
    P.dr.z = w * .62;
    P.ramp.rz = 1.5 * (1 - ss(o, .68, .84));
    P.ramp.s = Math.max(.001, ss(o, .62, .7));
    rise(P.aux, ss(o, .82, .98), 1);
    P.tank.s = .01 + .99 * w;
    P.tank.y = sin(u.t * 1.4) * .06 + .06;
    P.tank.ry = sin(u.t * .5) * .2;
    P.tank.x = -.7 * (1 - w);
    P.coil.s = Math.max(.001, ss(o, .64, .78));
    P.coil.ry = u.t * (.5 + w * 4);
    P.coil.y = sin(u.t * 1.7) * .04;
    P.arm.s = Math.max(.001, ss(o, .74, .88));
    P.arm.ry = sin(u.t * .7) * .5;
    P.arm.rz = -.1 + w * sin(u.t * 3) * .18 + 1.4 * (1 - ss(o, .8, .95));
  },
  { signs: [['pool', 'base', 1.0, 0, .2, 2.4, [.3, .66, 1], .38], ['weld', 'arm', .69, -.25, 0]] }
);

// Two sails that hold a berth between them
const SAIL = [[-.7, .3, 1.32, .3], [-1.02, 1.3, 1.42, .25], [-.95, 2.4, 1.3, .19], [-.55, 3.35, 1.05, .12], [-.1, 3.95, .82, .05]],
  sail = (l, s) => l.slice(1).map(([x, y, z, r], i) => [
    L('cera', l[i][3], r, [l[i][0], l[i][1], s * l[i][2]], [x, y, s * z]), L('gold', .025, .025, [l[i][0] - l[i][3] * .8, l[i][1] + .05, s * l[i][2]], [x - r * .8, y, s * z]),
  ]).flat(),
  lamps = (a, b, s) => row(b - a, j => {
    const i = a + j;
    return S('runB', .045, -.72 - sin(i * .5) * .1 + (i > 3 ? (i - 3) * .1 : 0), .7 + i * .4, s * (1.12 - max0(i - 3) * .06));
  });
rb(
  'e_port', 4.6,
  {
    base: [
      '', [0, 0, 0], ...hub(1.96, .3), C('navy', 1.0, 1.0, .02, .15, .4, 0, 0, 0, 0, 40),
      R('glowB', .96, .03, .15, .41, 0, 1.57, 0, 0, 48), R('gold', .72, .014, .15, .415, 0, 1.57, 0, 0, 40),
      ...ringOf(12, a => T('runB', [.16, .04], [.1, .03], .015, .15 + ca(a) * .85, .41, sa(a) * .85, 0, -a, 0)),
    ],
    ...leaves(6, 1.96, .3),
    ...parts(2, i => {
      const s = i ? 1 : -1;
      return ['f' + i, [
        'base', [-.7, .3, s * 1.32], ...place([
          ...sail(SAIL.slice(0, 3), s), T('team', [.62, .06], [.28, .04], 1.1, -1.12, 1.75, s * 1.56, s * -.08, 0, .08), ...lamps(0, 4, s),
          L('silver', .06, .04, [-.98, 2.3, s * 1.2], [-.3, 2.35, s * .5]), S('navy', .08, -.3, 2.35, s * .5),
          T('navy', [.5, .05], [.3, .04], .8, -1.3, .75, s * 1.4, 0, 0, .3),
        ], .7, -.3, s * -1.32),
      ]];
    }),
    ...parts(2, i => {
      const s = i ? 1 : -1;
      return ['g' + i, ['f' + i, [-.25, 2.1, s * -.02], ...place([...sail(SAIL.slice(2), s), S('glowB', .1, -.08, 3.98, s * .82), ...lamps(4, 7, s)], .95, -2.4, s * -1.3)]];
    }),
    house: [
      'base', [0, 0, 0], S('cera', .42, 1.3, .62, -1.05, 1, 1, 1), S('visor', .27, 1.42, .78, -.88, 1, .6, 1),
      L('silver', .02, .006, [1.3, 1.0, -1.05], [1.3, 1.9, -1.1]), S('blinkB', .035, 1.3, 1.92, -1.1),
    ],
    deco: ['base', [0, 0, 0], ...plant(1.35, .36, 1.05, .9), ...plant(1.6, .36, .7, .7), ...rail(1.75, .38, 2.5, 3.8, 6)],
    ship: [
      'base', [.25, 2.3, 0], S('cera', .36, 0, 0, 0, 2.7, .62, .95), S('navy', .3, 0, -.1, 0, 2.7, .52, .9),
      T('cera', [.5, .3], [.26, .16], .2, -.35, .24, 0), S('visor', .1, .55, .1, 0, 1.6, .7, 1),
      T('team', [.7, .12], [.6, .1], .02, .1, .225, 0),
      ...pair(s => [
        ...engine(-.92, 0, s * .22, .11), S('cera', .11, -.2, .02, s * .46, 3.2, .6, .8),
        T('cera', [.5, .04], [.2, .03], .5, -.25, 0, s * .42, s * 1.4, 0, 0, -.14), ...ports(5, -.2, .13, .03, s * .345),
      ]),
    ],
    ...parts(2, i => [
      'd' + i,
      [
        'base', [.25, 2.4, 0], S('cera', .08, 1.0, 0, 0, 1.3, .6, 1), S('glowB', .03, 1.05, -.04, 0),
        L('silver', .015, .01, [.95, 0, 0], [.8, -.12, 0]),
      ],
    ]),
    beam: ['base', [.15, .45, 0], R('glowB', .8, .012, 0, 0, 0, 1.57, 0, 0, 40)],
  },
  (P, u) => {
    const o = u.out ?? 1, k = (u.t * .5) % 1, on = Math.max(.001, ss(o, .9, 1));
    fan(P, u, 6, 0);
    for (let i = 0; i < 2; i++) {
      rise(P['f' + i], ss(o, .2 + i * .05, .46 + i * .05), 2.6);
      P['g' + i].rz = -2.5 * (1 - ss(o, .48 + i * .05, .74 + i * .05));
      P['d' + i].ry = u.t * (i ? -.9 : .7) + i * 2;
      P['d' + i].y = sin(u.t * 1.9 + i * 2) * .3;
      P['d' + i].s = on;
    }
    rise(P.house, ss(o, .66, .84), 1.9);
    rise(P.deco, ss(o, .84, 1), 1);
    P.ship.y = sin(u.t * .8) * .1;
    P.ship.s = .02 + .98 * u.wk;
    P.ship.rx = sin(u.t * .6) * .05;
    P.beam.y = k * 1.7;
    P.beam.s = on * (1 - k * .45);
  },
  { signs: [['pool', 'base', .2, 0, .4, 3.4, [.3, .66, 1], .36], ['weld', 'd0', .8, -.12, 0], ['weld', 'd1', .8, -.12, 0]] }
);

rb(
  'e_tur', 2.4,
  {
    base: ['', [0, 0, 0], ...hub(.98, .26)],
    ...leaves(3, .98, .26, .52),
    neck: [
      'base', [0, 0, 0], C('cera', .2, .46, .5, 0, .5, 0, 0, 0, 0, 28), trim(.34, 0, .52, 0, .02),
      trim(.23, 0, .72, 0, .016), ...ringOf(3, a => S('team', .13, ca(a + 1.57) * .4, .46, sa(a + 1.57) * .4, .7, 1.2, .9)),
      S('glowB', .16, 0, .8, 0, 1, .5, 1),
    ],
    halo: [
      'base', [0, 1.05, 0], R('silver', .36, .025, 0, 0, 0, 1.57, 0, 0, 32),
      ...ringOf(3, a => T('gold', [.12, .08], [.08, .05], .06, ca(a) * .36, 0, sa(a) * .36, 0, -a, 0)),
    ],
    aim: [
      'base', [0, 1.52, 0], S('cera', .44, 0, 0, 0, 1.3, .42, 1), S('navy', .4, .02, -.08, 0, 1.25, .36, .96),
      C('cera', .18, .26, .1, -.08, .2, 0, 0, 0, 0, 24), R('gold', .22, .014, -.08, .22, 0, 1.57, 0, 0, 28),
      C('glowT', .1, .1, .03, -.08, .26, 0, 0, 0, 0, 18),
      T('visor', [.05, .34], [.05, .2], .08, .5, .06, 0, 0, 0, .5), T('team', [.4, .3], [.3, .24], .02, .24, .155, 0, 0, 0, -.18),
      T('cera', [.4, .05], [.12, .03], .36, -.42, .2, 0, 0, 0, 0, -.2), S('glowB', .13, 0, -.24, 0, 1, .4, 1),
    ],
    gun: [
      'aim', [.2, -.06, 0],
      ...pair(s => [
        L('cera', .085, .07, [-.05, 0, s * .34], [.35, 0, s * .34]), L('silver', .045, .035, [.35, 0, s * .34], [.85, 0, s * .34]),
        ...row(3, i => R('glowB', .06, .012, .46 + i * .13, 0, s * .34, 0, 1.57)), S('glowB', .045, .87, 0, s * .34),
      ]),
    ],
  },
  (P, u) => {
    const o = u.out ?? 1;
    fan(P, u, 3, .52);
    rise(P.neck, ss(o, .2, .42), .95);
    P.aim.ry = u.a < 4 ? -u.aim : sin(u.t * .5) * 2;
    P.aim.y = sin(u.t * 1.8) * .05;
    rise(P.aim, ss(o, .36, .64), 1.75);
    P.gun.x = -kick(u.a, .25) * .18 - .6 * (1 - ss(o, .66, .86));
    P.halo.ry = u.t * (u.a < 4 ? 6 : .8);
    P.halo.y = sin(u.t * 1.8 + 1) * .05;
    P.halo.s = Math.max(.001, ss(o, .84, 1));
  },
  { muzzle: [1.05, 1.5, .34], side: 1, signs: [['pool', 'base', 0, 0, .1, 1.6, [.3, .66, 1], .3]] }
);

MODELS.x_ark = { ...MODELS.e_hq, id: 'x_ark' };
