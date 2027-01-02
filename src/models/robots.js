// The Robots: units
import * as THREE from '../../vendor/three.module.js';
import { C, ringOf, sh, ca, sa, T, B, S, L, pair, R, place, O, loft } from '../shapes.js';
import {
  def, tread, optic, hose, spike, sin, twitch, swing, biped, rLeg, rShin, autoTorso, autoHead, kick, threshHull, abs, triHead, row, missile,
  pod, wield, ready, reach, raise, ss
} from './kit.js';

const saw = (r, w = .05) => [
  C('blade', r * .8, r * .8, w, 0, 0, 0, 1.57, 0, 0, 20), C('char', r * .3, r * .3, w * 2.4, 0, 0, 0, 1.57),
  ...ringOf(10, a => [
    sh(new THREE.ConeGeometry(r * .17, r * .5, 3), 'blade', ca(a) * r * .92, sa(a) * r * .92, 0, 0, 0, a - 2.1, 1, 1, .3),
  ]),
];
def(
  'r_worker',
  {
    base: ['', [0, .15, 0], ...tread(-.19, .42, .24, .14), ...tread(.19, .42, .24, .14), T('gun', [.4, .3], [.26, .22], .16, 0, .14, 0)],
    body: [
      'base', [0, .28, 0], T('plate', [.3, .34], [.16, .2], .3, 0, .12, 0, 0, 0, 0, -.06),
      T('gun', [.16, .3], [.06, .16], .2, .15, .06, 0, 0, 0, -.5), ...optic(.05, .19, .17), B('team', .16, .12, .02, -.04, .1, .165),
      B('team', .16, .12, .02, -.04, .1, -.165), hose(.02, [-.14, .2, .08], [-.2, .02, .12]), hose(.02, [-.14, .2, -.08], [-.2, .02, -.12]),
      spike(.02, [-.1, .26, 0], [-.22, .5, 0], 'gun'),
    ],
    armL: [
      'body', [.02, .1, -.2], S('char', .05, 0, 0, 0), L('gun', .04, .03, [0, 0, 0], [.2, .1, -.06]),
      L('plate', .035, .025, [.2, .1, -.06], [.36, -.06, .02]), spike(.035, [.35, -.05, .04], [.58, -.12, .03]),
      spike(.035, [.35, -.07, -.01], [.56, -.2, .0]),
    ],
    armR: [
      'body', [.02, .1, .2], S('char', .05, 0, 0, 0), L('gun', .04, .03, [0, 0, 0], [.2, .1, .06]),
      L('plate', .035, .025, [.2, .1, .06], [.36, -.06, -.02]), spike(.035, [.35, -.05, -.04], [.58, -.12, -.03]),
      S('glowR', .025, .37, -.02, -.02),
    ],
  },
  (P, u) => {
    P.body.rz = -.12 * u.mv + sin(u.t * 1.8) * .03;
    P.body.ry = (1 - u.mv) * twitch(u.t, 3, 1.4) * .6;
    P.base.y = sin(u.w * 14) * .01 * u.mv;
    P.armL.rz = u.wk * sin(u.t * 11) * .5 + swing(u.a, .3) * .8;
    P.armR.rz = u.wk * sin(u.t * 11 + 2.4) * .5 + swing(u.a, .3) * .5;
  },
  { h: 1 }
);
const autoShoulder = [T('plate', [.2, .1], [.12, .16], .14, 0, .03, 0), B('team', .12, .03, .12, 0, .115, 0)];
const laserGun = [
  B('gun', .4, .1, .08, .3, -.17, 0), B('char', .2, .06, .1, .2, -.24, 0), ...pair(s => [B('plate', .42, .035, .02, .66, -.16, s * .035)]),
  B('glowR', .34, .012, .03, .66, -.16, 0), T('plate', [.12, .1], [.06, .06], .08, .24, -.09, 0), spike(.02, [.5, -.21, 0], [.92, -.24, 0]),
];
biped('r_auto', {
  k: 1.15, wide: .12, aw: .27, leg: rLeg, shin: rShin,
  hip: [
    T('gun', [.14, .2], [.2, .3], .13, 0, .02, 0), C('char', .06, .06, .16, 0, .1, 0), C('char', .06, .06, .34, 0, 0, 0, 1.57),
    B('team', .02, .1, .1, .095, -.01, 0),
    T('plate', [.18, .08], [.1, .1], .1, -.05, .0, 0), ...pair(s => S('gun', .062, 0, 0, s * .138)),
  ],
  torso: autoTorso, head: autoHead(),
  armL: [
    ...autoShoulder, L('gun', .042, .036, [0, 0, 0], [.09, -.21, .09]), S('char', .048, .09, -.21, .09),
    L('gun', .036, .03, [.09, -.21, .09], [.3, -.16, .3]),
    S('char', .036, .31, -.155, .31), L('blade', .03, .004, [.12, -.25, .1], [.5, -.4, .3]),
  ],
  armR: [
    ...autoShoulder, L('gun', .042, .036, [0, 0, 0], [-.05, -.2, .04]), S('char', .048, -.05, -.2, .04),
    L('gun', .036, .03, [-.05, -.2, .04], [.12, -.14, -.12]),
    ...wield(laserGun, 0, .05, -.02),
  ],
  hold: 1,
  anim: (P, u) => {
    P.torso.rz = -.1 * u.mv - .04;
    P.head.ry = (1 - u.mv) * twitch(u.t, 2, 1.7) * .45;
    P.head.rz = -.05;
    ready(P, u, { back: .07, lift: .05, low: .28, rest: 1.6 });
    if (u.brace) {
      P.legL.rz = .55;
      P.legR.rz = -.45;
      P.shinL.rz = -.5;
      P.shinR.rz = -.1;
      P.torso.rz = -.14;
    }
  },
  opt: { h: 1.5, muzzle: [.8, .95, .26] },
});
def(
  'r_thresh',
  {
    hull: ['', [0, .22, 0], ...threshHull(), B('team', .36, .02, .3, .22, .585, 0, 0, 0, -.12)],
    hop: [
      'hull', [-.42, .34, 0], T('char', [.44, .5], [.66, .7], .4, 0, .14, 0), B('glowO', .5, .04, .5, 0, .34, 0),
      ...[-.2, 0, .2].map(x => B('gun', .05, .06, .72, x, .37, 0)),
      ...pair(s => [C('gun', .06, .075, .5, -.26, .4, s * .24), S('glowR', .035, -.26, .66, s * .24)]),
    ],
    arm: [
      'hull', [.45, .3, 0],
      ...pair(s => [L('gun', .08, .06, [0, .06, s * .44], [.88, -.04, s * .62]), T('plate', [.5, .05], [.3, .04], .16, .4, .08, s * .56)]),
    ],
    drum: [
      'arm', [.9, -.06, 0], C('char', .15, .15, 1.2, 0, 0, 0, 1.57, 0, 0, 10),
      ...[-.48, -.24, 0, .24, .48].flatMap((z, k) => ringOf(4, a => {
        const q = a + k * .6;
        return [L('blade', .07, .006, [ca(q) * .1, sa(q) * .1, z], [ca(q + .5) * .42, sa(q + .5) * .42, z])];
      })),
    ],
    sawL: ['arm', [.92, .02, -.72], ...saw(.34)], sawR: ['arm', [.92, .02, .72], ...saw(.34)],
  },
  (P, u) => {
    const run = Math.max(u.mv * .6, u.wk, u.a < .8 ? 1 : 0, u.eat || 0);
    P.drum.rz = -(u.t * 6 + u.w * 3);
    P.sawL.rz = P.sawR.rz = -u.t * 14;
    P.arm.rz = sin(u.t * 1.3) * .03 + (run > .5 ? sin(u.t * 21) * .03 - .06 : .05);
    P.hull.y = sin(u.t * 17) * .008 + abs(sin(u.w * 5)) * .015 * u.mv;
    P.hull.rz = kick(u.a, .3) * .04;
    P.hop.s = 1 + sin(u.t * 9) * .008 * (1 + run);
  },
  { h: 1.3, muzzle: [1.5, .5, 0], smoke: [[-.7, 1.18, .24, .13], [-.7, 1.18, -.24, .13]] }
);
def(
  'r_weld',
  {
    body: [
      '', [0, .8, 0], T('gun', [.36, .22], [.5, .3], .16, 0, .02, 0), T('plate', [.44, .26], [.14, .1], .14, -.04, .16, 0),
      ...optic(.075, .25, .0), B('team', .16, .02, .12, -.05, .235, 0), T('char', [.1, .1], [.22, .2], .12, -.02, -.12, 0),
      ...pair(s => [spike(.03, [-.16, .04, s * .12], [-.5, .14, s * .26], 'gun')]),
    ],
    ...Object.fromEntries([[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([x, z], i) => [
      [`b${i}`, ['body', [x * .16, .04, z * .14], L('gun', .035, .02, [0, 0, 0], [x * .22, .1, z * .28])]],
      [
        `q${i}`,
        [
          `b${i}`, [x * .22, .13, z * .28], ...[0, 2.09, 4.19].map(a => L('blade', .03, .006, [0, 0, 0], [ca(a) * .24, .01, sa(a) * .24])),
          S('char', .035, 0, 0, 0),
        ],
      ],
    ])),
    arm: [
      'body', [.08, -.16, 0],
      ...pair(s => [L('gun', .025, .018, [0, 0, s * .06], [.14, -.18, s * .13]), spike(.022, [.14, -.18, s * .13], [.34, -.2, s * .03])]),
      L('char', .025, .02, [0, 0, 0], [.18, -.1, 0]), S('glowR', .03, .2, -.1, 0),
    ],
  },
  (P, u) => {
    P.body.y = sin(u.t * 2.6) * .06;
    P.body.rz = -.3 * u.mv;
    P.body.rx = sin(u.t * 1.7) * .06;
    for (let i = 0; i < 4; i++) P[`q${i}`].ry = u.t * (i % 2 ? 34 : -34);
    P.arm.rz = -.1 + u.wk * sin(u.t * 14) * .3;
    P.arm.ry = sin(u.t * 1.9) * .4 * (1 - u.wk);
  },
  { h: 1.4, hover: 1 }
);
const triLeg = i => {
  const a = i * 2.0944 + 3.1416, c = ca(a), s = sa(a), d = [-s, c]; // one leg behind, two in front: the eye looks out between them
  return [
    [
      `l${i}`,
      [
        'hip', [c * .16, 0, s * .16], S('char', .11, 0, 0, 0), L('gun', .1, .07, [0, 0, 0], [c * .52, .44, s * .52]),
        L('plate', .05, .02, [c * .1, .16, s * .1], [c * .5, .62, s * .5]), S('char', .1, c * .52, .44, s * .52),
      ],
    ],
    [
      `l${i}d`,
      [
        `l${i}`, [c * .52, .44, s * .52], L('gun', .085, .05, [0, 0, 0], [c * .18, -.8, s * .18]),
        ...[-1, 1].map(k => L('plate', .03, .012, [c * .02 + d[0] * k * .05, 0, s * .02 + d[1] * k * .05], [
          c * .2 + d[0] * k * .06, -.8, s * .2 + d[1] * k * .06,
        ])),
        L('blade', .07, .006, [c * .18, -.78, s * .18], [c * .34, -1.82, s * .34]),
      ],
    ],
  ];
};
def(
  'r_tri',
  {
    hip: ['', [0, 1.38, 0], T('gun', [.3, .3], [.44, .44], .18, 0, 0, 0), C('char', .1, .14, .22, 0, .14, 0, 0, 0, 0, 8)],
    ...Object.fromEntries([0, 1, 2].flatMap(triLeg)),
    head: ['hip', [0, .36, 0], ...triHead(), B('team', .26, .02, .2, -.12, .325, 0)],
    eye: ['head', [.5, .02, 0], C('char', .15, .19, .16, 0, 0, 0, 0, 0, -1.57, 8), S('glowR', .11, .08, 0, 0, .6, 1, 1)],
  },
  (P, u) => {
    // two feet stand, the third one steps. Hip and knee together move the foot by x and y
    const w = u.w * 5.4, m = u.mv, f = kick(u.a, .45);
    for (let i = 0; i < 3; i++) {
      const p = w + i * 2.0944, x = reach(p, .667) * .35 * m, y = raise(p, .667) * .22 * m, c = ca(i * 2.0944 + 3.1416);
      P[`l${i}`].rz = -x * .31 + y * 1.66 / c;
      P[`l${i}d`].rz = x * .785 - y * 1.26 / c;
    }
    P.hip.rx = sin(w) * .05 * m;
    P.head.ry = (1 - m) * twitch(u.t, 4, 1.9) * .5 * (u.a > 2 ? 1 : 0);
    P.head.rz = f * .05 - .06;
    P.eye.s = 1 + f * .25 + (u.hot || 0) * .06;
  },
  { h: 2.1, muzzle: [.83, 2.01, 0] }
);
// The Tripod made larger, and with one leg more: four is the smallest number of which three always stand. The laser hangs below, where it
// sees the ground, and nothing on it is there for the looks
const tetraLeg = i => {
  const a = .7854 + i * 1.5708, c = ca(a), s = sa(a), d = [-s, c];
  return [
    [
      `l${i}`,
      [
        'hip', [c * .34, 0, s * .34], S('char', .17, 0, 0, 0), L('gun', .15, .11, [0, 0, 0], [c * .66, .56, s * .66]),
        L('plate', .08, .04, [c * .1, .2, s * .1], [c * .62, .77, s * .62]), L('steel', .035, .035, [c * .16, -.08, s * .16], [c * .56, .3, s * .56]), S('char', .15, c * .66, .56, s * .66),
      ],
    ],
    [
      `l${i}d`,
      [
        `l${i}`, [c * .66, .56, s * .66], L('gun', .125, .085, [0, 0, 0], [c * .26, -1.0, s * .26]),
        ...[-1, 1].map(k => L('plate', .045, .02, [c * .03 + d[0] * k * .08, 0, s * .03 + d[1] * k * .08], [c * .28 + d[0] * k * .09, -1.0, s * .28 + d[1] * k * .09])),
        L('steel', .03, .03, [c * -.08, -.12, s * -.08], [c * .16, -.86, s * .16]), L('blade', .1, .012, [c * .25, -.97, s * .25], [c * .46, -2.1, s * .46]),
      ],
    ],
  ];
};
def(
  'r_tetra',
  {
    hip: ['', [0, 1.54, 0], T('gun', [.56, .56], [.86, .86], .28, 0, 0, 0), C('char', .22, .28, .3, 0, .22, 0, 0, 0, 0, 12), C('steel', .3, .3, .05, 0, .16, 0, 0, 0, 0, 16),
      // the fork in which the emitter swings
      C('char', .13, .15, .08, .2, -.15, 0, 0, 0, 0, 14), ...pair(s => L('gun', .032, .026, [.2, -.15, s * .12], [.2, -.32, s * .125]))],
    ...Object.fromEntries([0, 1, 2, 3].flatMap(tetraLeg)),
    head: [
      'hip', [-.06, .56, 0], ...place(triHead().slice(0, -1), 0, 0, 0, 1.36), B('team', .36, .02, .3, -.16, .438, 0),
      ...pair(s => [C('steel', .1, .1, .7, -.52, .16, s * .3, 0, 0, 1.57, 12), ...[-.74, -.52, -.3].map(x => R('glowR', .104, .014, x, .16, s * .3, 0, 1.57))]),
      C('char', .13, .16, .16, .74, .03, 0, 0, 0, -1.57, 10), S('glowR', .085, .83, .03, 0, .6, 1, 1),
    ],
    gun: [ // the emitter: small, balanced, and always pointed at the spot that burns
      'hip', [.2, -.32, 0], S('char', .095, 0, 0, 0), C('gun', .085, .1, .3, .1, 0, 0, 0, 0, 1.57, 14), C('plate', .1, .1, .1, -.1, 0, 0, 0, 0, 1.57, 14), ...row(3, i => C('char', .112, .112, .018, .08 + i * .06, 0, 0, 0, 0, 1.57, 14)),
      C('gun', .055, .075, .2, .33, 0, 0, 0, 0, 1.57, 14), R('plate', .068, .014, .36, 0, 0, 0, 1.57), C('char', .085, .06, .07, .45, 0, 0, 0, 0, -1.57, 14), S('glowR', .058, .48, 0, 0, .5, 1, 1), ...pair(s => hose(.016, [-.12, .03, s * .06], [.06, .14, s * .1])),
    ],
  },
  (P, u) => {
    // one foot steps, three stand: back, front, then the other side
    const w = u.w * 4.5, m = u.mv;
    for (let i = 0; i < 4; i++) {
      const p = w + [1.5708, 0, 3.1416, 4.7124][i], x = reach(p, .76) * .42 * m, y = raise(p, .76) * .26 * m, c = ca(.7854 + i * 1.5708);
      P[`l${i}`].rz = -x * .28 + y * 1.277 / c;
      P[`l${i}d`].rz = x * .681 - y * .937 / c;
    }
    P.hip.rx = sin(w) * .025 * m;
    // the beam is where the emitter points: turn and tilt come from the burning spot itself
    const beam = u.beam || 0;
    P.head.ry = (1 - m) * twitch(u.t, 4, 1.9) * .4 * (1 - beam) - (u.beamY || 0) * .3 * beam;
    P.gun.ry = -(u.beamY || 0) * beam + twitch(u.t, 3, 1.7) * .4 * (1 - beam);
    P.gun.rz = (u.beamZ || 0) * beam - .4 * (1 - beam);
    P.gun.s = 1 + beam * sin(u.t * 37) * .015;
  },
  { h: 2.6, muzzle: [.68, 1.1, 0], lens: ['gun', .48, 0, 0] }
);
// A hunter drone. Nobody sits in it, so it has no front window and no front: a slab full of missiles between four fans, and eyes on every
// side
const duct = [[.62, -.78], [.62, .78], [-.72, -.86], [-.72, .86]];
def(
  'r_bomb',
  {
    body: [
      '', [0, .5, 0], T('gun', [1.5, .62], [1.1, .34], .15, -.02, .1, 0), T('gun', [1.15, .4], [1.5, .62], .13, -.02, -.04, 0),
      T('plate', [.62, .5], [.4, .26], .1, -.28, .21, 0), B('char', 1.54, .035, .64, -.02, .025, 0),
      ...pair(s => [
        T('plate', [.5, .05], [.3, .04], .22, -.62, .24, s * .16, s * -.5, 0, .25),
        ...row(4, i => B('glowR', .05, .012, .012, -.44 + i * .16, .03, s * .325)), B('team', .42, .016, .12, -.24, .186, s * .15),
      ]),
      // cameras: none of them the same size, none of them in the middle
      ...optic(.085, .75, .04, .1), ...optic(.05, .76, .09, -.08), ...optic(.036, .77, -.02, -.12), ...optic(.03, .74, -.05, .2),
      ...optic(.028, .7, .13, .2, 'glowO'), T('gun', [.16, .4], [.05, .26], .1, .72, .17, .02, 0, 0, -.5), ...optic(.05, -.8, .05, -.1),
      ...pair(s => [
        L('char', .012, .003, [-.6, .2, s * .2], [-1.05, .78, s * .34]), L('char', .009, .003, [.35, .18, s * .18], [.5, .62, s * .26]),
        S('glowR', .016, -1.05, .78, s * .34),
      ]),
      ...duct.flatMap(([x, z]) => [
        L('gun', .08, .055, [x * .55, .03, z * .28], [x, .06, z * .62]), L('silver', .018, .018, [x * .5, .12, z * .25], [x, .12, z * .58]),
        R('plate', .37, .045, x, .06, z, 1.57), R('char', .37, .06, x, .02, z, 1.57),
        ...[0, 2.09, 4.19].map(q => L('gun', .022, .018, [x, .0, z], [x + ca(q) * .36, .0, z + sa(q) * .36])),
        C('char', .07, .05, .16, x, .02, z),
        ...ringOf(4, a => B('glowR', .03, .02, .03, x + ca(a + .4) * .41, .07, z + sa(a + .4) * .41, 0, -a, 0)),
      ]),
    ],
    ...Object.fromEntries(duct.map(([x, z], i) => [
      `fan${i}`,
      [
        'body', [x, .085, z], ...[0, 1.57, 3.14, 4.71].map(a => L('blade', .045, .02, [0, 0, 0], [ca(a) * .33, .012, sa(a) * .33])),
        S('char', .06, 0, .01, 0),
      ],
    ])),
    lidar: [
      'body', [-.28, .27, 0], C('char', .1, .12, .1, 0, .04, 0), C('gun', .11, .11, .05, 0, .11, 0), B('glowR', .02, .03, .1, .1, .11, 0),
      T('plate', [.03, .3], [.02, .2], .14, -.02, .2, 0, 0, 0, .3),
    ],
    cam: [
      'body', [.42, -.12, 0], C('char', .05, .07, .1, 0, 0, 0), ...pair(s => B('gun', .05, .2, .03, 0, -.12, s * .13)),
      S('char', .12, 0, -.17, 0), C('gun', .06, .075, .1, .1, -.18, 0, 0, 0, -1.57), S('glowR', .045, .15, -.18, 0, .5, 1, 1),
      S('glowO', .016, .1, -.1, .06),
    ],
    bay: [
      'body', [-.12, -.13, 0],
      ...pair(s => [.14, .3].flatMap(z => [B('char', .12, .32, .025, -.1, -.02, s * z), ...[0, .14].flatMap(y => [
        ...missile(-.06, -.02 - y, s * z, 1.15), B('char', .2, .03, .03, -.1, .03 - y, s * z),
      ])])),
    ],
  },
  (P, u) => {
    P.body.y = sin(u.t * 1.9) * .05;
    P.body.rx = sin(u.t * 1.3) * .05;
    P.body.rz = -.16 * u.mv + kick(u.a, .3) * .06;
    for (let i = 0; i < 4; i++) P[`fan${i}`].ry = u.t * (i % 3 ? 37 : -37);
    P.lidar.ry = u.t * 7;
    P.cam.ry = twitch(u.t, 4, .9) * 1.4;
    P.cam.rz = -.25 + twitch(u.t, 7, 1.2) * .3;
    P.bay.s = u.a < .9 ? .02 : 1;
  },
  { h: 1.3, muzzle: [.2, .3, .25], side: 1, smoke: [[-.72, .55, .86, .06], [-.72, .55, -.86, .06]] }
);
// What the foundry in orbit fires at a marked spot: a slug with four plates that fold open on the ground. One cell wide, scaled to the
// building
def(
  'r_kit',
  {
    base: [
      '', [0, 0, 0], T('char', [.1, .1], [.86, .86], .42, 0, .1, 0), T('gun', [.86, .86], [.9, .9], .2, 0, .4, 0),
      T('gun', [.5, .5], [.4, .4], .5, 0, .7, 0),
      ...ringOf(4, a => [
        B('glowR', .3, .03, .03, ca(a) * .44, .5, sa(a) * .44, 0, 1.57 - a, 0),
        spike(.05, [ca(a + .785) * .56, .5, sa(a + .785) * .56], [ca(a + .785) * .7, -.05, sa(a + .785) * .7], 'gun'),
      ]),
    ],
    ...Object.fromEntries([0, 1, 2, 3].map(i => {
      const a = i * 1.5708, c = Math.round(ca(a)), q = Math.round(sa(a));
      return [
        `p${i}`,
        [
          'base', [c * .44, .5, q * .44],
          T('plate', [c ? .07 : .86, c ? .86 : .07], [c ? .05 : .5, c ? .5 : .05], 1.1, -c * .1, .54, -q * .1, -q * .19, 0, c * .19),
          B('char', c ? .03 : .3, .5, c ? .3 : .03, c * -.02, .5, q * -.02, -q * .19, 0, c * .19),
          B('glowR', c ? .02 : .5, .02, c ? .5 : .02, c * .03, .12, q * .03),
        ],
      ];
    })),
  },
  (P, u) => {
    const o = (u.open || 0) * 1.75;
    P.p0.rz = -o;
    P.p2.rz = o;
    P.p1.rx = o;
    P.p3.rx = -o;
    // the core goes down into the ground and makes room, the plates stay behind as a yard
    const d = u.down || 0;
    P.base.y = -1.35 * d;
    for (const p of [P.p0, P.p1, P.p2, P.p3]) {
      p.s = 1 - o * .27;
      p.y = 1.35 * d - .43 * Math.min(1, (u.open || 0) * 1.2);
    }
  },
  { h: 1.6 }
);
// The Harbinger: a launch ramp on tracks. It drives with the missile lying flat, stands on four feet, and lifts the ramp before each shot
const greatMissile = [
  C('plate', .15, .15, 1.55, .1, 0, 0, 0, 0, 1.57, 16), loft('warn', 'x', [[.86, .15, -.15, .15], [1.02, .135, -.135, .135], [1.2, .085, -.085, .085], [1.32, .03, -.03, .03], [1.35, .006, -.006, .006]]),
  C('char', .1, .14, .16, -.74, 0, 0, 0, 0, -1.57, 14), S('glowO', .07, -.8, 0, 0, .5, 1, 1), ...[-.35, .3, .78].map(x => R('char', .152, .012, x, 0, 0, 0, 1.57)), C('team', .154, .154, .16, .54, 0, 0, 0, 0, 1.57, 16),
  ...ringOf(4, a => T('gun', [.34, .02], [.16, .02], .2, -.58, ca(a + .785) * .22, sa(a + .785) * .22, a + .785, 0, 0, -.08)), ...ringOf(4, a => T('gun', [.14, .016], [.07, .014], .1, .68, ca(a + .785) * .19, sa(a + .785) * .19, a + .785, 0, 0, -.03)),
  B('hazard', .18, .02, .1, -.1, .148, 0),
];
def('r_missile', { a: ['', [0, 0, 0], ...place(greatMissile, 0, 0, 0, 1)] }, (P, u) => { P.a.rz = u.pitch || 0; P.a.rx = u.t * .9; }, { h: .5 });
def(
  'r_harb',
  {
    hull: [
      '', [0, .33, 0], ...tread(-.74, 2.3, .6, .36), ...tread(.74, 2.3, .6, .36), T('gun', [2.35, 1.12], [2.05, .96], .42, -.02, .2, 0),
      // no driver, only a block of eyes in front
      T('plate', [.56, 1.0], [.3, .72], .36, .98, .5, 0, 0, 0, 0, -.1), T('gun', [.2, .7], [.1, .5], .2, 1.28, .3, 0, 0, 0, -.5), ...optic(.085, 1.2, .5, .2), ...optic(.05, 1.22, .48, -.06, 'glowO'), ...optic(.036, 1.22, .56, -.22),
      ...pair(s => [
        T('plate', [2.1, .08], [1.8, .05], .26, -.05, .42, s * .72, s * .3), B('team', .6, .2, .03, -.1, .46, s * .79, s * .3), ...[-.7, -.25, .2].map(x => B('char', .3, .05, .03, x, .32, s * .55)),
        C('gun', .09, .11, .5, -1.1, .62, s * .44, 0, 0, .12, 10), S('glowO', .065, -1.13, .88, s * .44, 1, .5, 1), hose(.03, [-.9, .4, s * .46], [-.2, .46, s * .42]),
        // the bearing of the ramp
        T('gun', [.5, .12], [.24, .1], .42, -.78, .6, s * .3), C('steel', .1, .1, .2, -.78, .74, s * .3, 1.57, 0, 0, 16), ...[-.95, -.6].map(x => S('silver', .025, x, .46, s * .37)),
      ]),
      B('hazard', .5, .03, .8, .42, .425, 0), B('char', .06, .3, .7, -1.2, .3, 0),
    ],
    // two rams push the ramp up
    ram: ['hull', [.12, .5, 0], C('char', .1, .1, .5, 0, 0, 0, 1.57, 0, 0, 14), ...pair(s => C('gun', .075, .085, .36, 0, .14, s * .17, 0, 0, 0, 14))],
    rod: ['ram', [0, .34, 0], ...pair(s => C('silver', .045, .045, .8, 0, .2, s * .17, 0, 0, 0, 14)), C('steel', .06, .06, .46, 0, .6, 0, 1.57, 0, 0, 12)],
    ramp: [
      'hull', [-.78, .74, 0], ...pair(s => [
        T('gun', [2.55, .07], [2.45, .05], .16, 1.02, .02, s * .2), B('steel', 2.4, .03, .05, 1.05, .11, s * .15), ...[.1, .5, .9, 1.3, 1.7, 2.1].map(x => L('plate', .018, .018, [x, -.06, s * .2], [x + .2, .08, s * -.2])),
        ...[.35, 1.15, 1.85].map(x => T('plate', [.14, .05], [.1, .03], .22, x, .2, s * .235, s * -.25)),
      ]),
      ...[-.1, .7, 1.5, 2.2].map(x => B('char', .09, .09, .46, x, -.02, 0)), T('gun', [.12, .56], [.2, .5], .5, -.28, .2, 0, 0, 0, .3), B('hazard', .02, .14, .4, -.2, .24, 0, 0, 0, .3), ...pair(s => S('blinkR', .032, 2.26, .12, s * .2)),
    ],
    shot: ['ramp', [1.0, .31, 0], ...greatMissile],
    ...Object.fromEntries([[.95, -1], [.95, 1], [-.98, -1], [-.98, 1]].flatMap(([x, z], i) => [
      [`arm${i}`, ['hull', [x, .12, z * .5], S('char', .08, 0, 0, 0), L('gun', .075, .06, [0, 0, 0], [0, .0, z * .62]), C('char', .085, .085, .18, 0, 0, z * .62)]],
      [`pad${i}`, [`arm${i}`, [0, 0, z * .62], C('steel', .045, .045, .5, 0, -.14, 0), C('gun', .1, .18, .08, 0, -.4, 0, 0, 0, 0, 10)]],
    ])),
  },
  (P, u) => {
    // it stands firm and the ramp goes up while the charge gathers; afterwards it comes down and the next one slides in from behind
    const c = u.cg || 0, late = ss(u.a, 1.1, 2.6), up = Math.max(ss(c, 0, .75), u.a < 2.6 ? 1 - late : 0), feet = Math.max(ss(c, 0, .35), u.a < 3.4 ? 1 - ss(u.a, 2.4, 3.4) : 0) * (1 - u.mv), f = kick(u.a, .9), next = ss(u.a, 3, 5.4);
    P.hull.y = sin(u.t * 15) * .005 + feet * .05 + sin(u.w * 3.4) * .012 * u.mv;
    P.hull.rz = f * .05 + sin(u.w * 3.4) * .006 * u.mv;
    P.hull.x = -f * .06;
    for (let i = 0; i < 4; i++) {
      const z = i % 2 ? 1 : -1;
      P[`arm${i}`].rx = -z * 1.5 * (1 - feet);
      P[`arm${i}`].s = .55 + .45 * feet;
      P[`pad${i}`].y = .06 * (1 - feet) - .05 * feet;
    }
    P.ramp.rz = up * .92 - f * .05;
    const x = -.9 + 1.15 * ca(P.ramp.rz), y = .18 + 1.15 * sin(P.ramp.rz); // the rams follow the ramp
    P.ram.rz = Math.atan2(-x, y);
    P.rod.y = Math.sqrt(x * x + y * y) - .94;
    P.shot.s = u.a < 3 ? .001 : 1;
    P.shot.x = (1 - next) * -.55;
    P.shot.y = (1 - next) * .1;
  },
  { h: 1.9, muzzle: [1.0, 2.2, 0], smoke: [[-1.16, 1.35, -.44, .2], [-1.16, 1.35, .44, .2]] }
);

// Super unit of the Robots: a body for the mind itself, with a weapon in every place where a weapon fits
// A battle machine on bird's legs: the knee points backwards, the foot stays level
const tLeg = s => {
  const n = s < 0 ? 'L' : 'R';
  return [
    [
      `th${n}`,
      [
        'hip', [0, 0, s * .66], C('char', .3, .3, .44, 0, 0, 0, 1.57, 0, 0, 14), C('steel', .15, .15, .5, 0, 0, 0, 1.57, 0, 0, 12),
        L('gun', .2, .17, [0, 0, 0], [-.52, -.76, 0]), T('plate', [.46, .44], [.6, .5], .72, -.22, -.34, s * .02, 0, 0, -.6),
        T('gun', [.2, .3], [.26, .34], .5, .06, -.4, s * .02, 0, 0, -.6), B('team', .3, .3, .03, -.24, -.3, s * .285, 0, 0, -.6),
        C('silver', .05, .05, .6, .1, -.52, s * .16, 0, 0, -.75), C('char', .24, .24, .5, -.52, -.76, 0, 1.57, 0, 0, 14),
        C('steel', .12, .12, .56, -.52, -.76, 0, 1.57, 0, 0, 12),
      ],
    ],
    [
      `sh${n}`,
      [
        `th${n}`, [-.52, -.76, 0], L('gun', .16, .13, [0, 0, 0], [.54, -.84, 0]), T('plate', [.36, .4], [.5, .46], .66, .2, -.42, 0, 0, 0, .57),
        T('plate', [.12, .3], [.18, .36], .5, .46, -.36, 0, 0, 0, .57), C('silver', .045, .045, .7, .02, -.44, s * .13, 0, 0, .6),
        C('silver', .045, .045, .7, .02, -.44, s * -.13, 0, 0, .6), B('glowR', .04, .22, .04, .3, -.26, s * .235, 0, 0, .57),
        C('char', .17, .17, .44, .54, -.84, 0, 1.57, 0, 0, 12),
      ],
    ],
    [
      `ft${n}`,
      [
        `sh${n}`, [.54, -.84, 0], T('gun', [.62, .56], [.34, .36], .26, 0, -.17, 0),
        // two broad toes in front, one behind
        ...pair(q => [T('plate', [.62, .26], [.4, .2], .18, .5, -.26, q * .22, 0, q * -.16, 0), T('char', [.18, .24], [.1, .18], .13, .86, -.285, q * .28, 0, q * -.16, 0)]),
        T('plate', [.44, .3], [.28, .24], .18, -.42, -.26, 0), T('char', [.16, .28], [.1, .2], .13, -.68, -.285, 0),
      ],
    ],
  ];
};
// The Titan: hunched forward behind a long nose, missile racks above the shoulders, a gun for each arm. Nobody sits behind the red slit
def(
  'r_titan',
  {
    hip: [
      '', [0, 1.95, 0], T('gun', [.8, .8], [.95, .95], .4, 0, .02, 0), C('char', .2, .2, 1.3, 0, 0, 0, 1.57, 0, 0, 14),
      T('plate', [.12, .5], [.2, .7], .56, .42, -.16, 0, 0, 0, .16), T('plate', [.12, .5], [.2, .6], .46, -.44, -.12, 0, 0, 0, -.16),
      B('hazard', .02, .1, .44, .5, -.3, 0, 0, 0, .16), C('char', .4, .46, .2, 0, .28, 0, 0, 0, 0, 16),
      ...pair(s => hose(.045, [-.3, .1, s * .3], [-.34, .55, s * .26])),
    ],
    ...Object.fromEntries([-1, 1].flatMap(tLeg)),
    torso: [
      'hip', [0, .42, 0], C('steel', .5, .54, .12, 0, .04, 0, 0, 0, 0, 18), T('gun', [1.2, 1.1], [1.5, 1.5], .5, -.05, .32, 0), T('plate', [1.5, 1.5], [1.2, 1.1], .5, -.05, .82, 0),
      // the nose
      T('plate', [.84, 1.0], [.46, .46], 1.0, 1.1, .56, 0, 0, 0, -1.57), T('gun', [.4, .8], [.24, .36], .84, 1.0, .2, 0, 0, 0, -1.5),
      T('gun', [.3, .5], [.12, .3], .2, 1.62, .54, 0, 0, 0, -1.57), ...pair(s => B('team', .5, .16, .03, 1.05, .74, s * .42, 0, s * .26, 0)),
      ...[-.1, .1].map(z => B('hazard', .16, .02, .09, 1.45, .775, z, 0, 0, -.19)),
      ...pair(s => [
        // chest lasers, one on each side of the nose
        C('char', .17, .2, .3, .78, .3, s * .58, 0, 0, 1.57, 14),
        T('plate', [1.05, .3], [.85, .24], .74, .02, .5, s * .86), B('team', .4, .26, .03, .1, .62, s * 1.0, s * -.05), C('char', .22, .22, .3, 0, .74, s * 1.05, 1.57, 0, 0, 14),
        ...[0, 1, 2].map(i => B('char', .3, .03, .03, -.24, .34 + i * .08, s * 1.015)),
        // heat sinks and chimneys
        C('gun', .13, .16, .8, -.86, 1.0, s * .42, 0, 0, .16, 12), C('glowO', .1, .1, .03, -.925, 1.39, s * .42, 0, 0, .16), B('glowO', .02, .34, .2, -.84, .5, s * .4),
        ...[0, 1, 2, 3].map(i => B('plate', .12, .03, .3, -.86, .36 + i * .1, s * .4)),
        L('char', .012, .005, [-.5, 1.05, s * .3], [-.72, 2.0, s * .36]),
      ]),
      B('char', .3, .8, .5, -.8, .62, 0), T('gun', [.5, .7], [.3, .5], .2, -.35, 1.14, 0),
    ],
    ...Object.fromEntries([-1, 1].map(s => [s < 0 ? 'eyeL' : 'eyeR', ['torso', [.92, .3, s * .58], S('char', .15, 0, 0, 0), C('gun', .1, .125, .34, .2, 0, 0, 0, 0, 1.57, 14), R('char', .1, .018, .3, 0, 0, 0, 1.57), S('glowR', .082, .38, 0, 0, .5, 1, 1)]])),
    head: [ // the turret behind the nose: a slit that glows, and lenses of which none is like the other
      'torso', [.5, .98, 0], C('char', .3, .34, .12, 0, 0, 0, 0, 0, 0, 14), T('gun', [.74, .62], [.44, .42], .3, .06, .16, 0, 0, 0, -.05, .04), B('glowR', .03, .055, .46, .37, .13, 0, 0, 0, .4),
      T('plate', [.6, .5], [.36, .3], .07, .0, .33, 0), ...optic(.05, .4, .02, .16), ...optic(.032, .41, .02, -.12, 'glowO'), C('steel', .03, .03, .26, -.1, .46, .12), S('blinkR', .03, -.1, .6, .12),
    ],
    pods: [
      'torso', [-.12, 1.06, 0],
      ...pair(s => [
        C('char', .15, .19, .34, 0, .06, s * .82), ...pod(.08, .56, s * .98, 4, 5, 1.6, 'gun', .1), T('plate', [.78, 1.0], [.6, .86], .1, .02, .98, s * .98, 0, 0, .1),
        T('plate', [.7, .08], [.58, .06], .74, 0, .56, s * 1.5, 0, 0, .1), B('hazard', .06, .1, .84, .33, .985, s * .98, 0, 0, .1), B('char', .1, .6, .7, -.27, .52, s * .98, 0, 0, .1),
      ]),
    ],
    armL: [
      'torso', [0, .74, -1.3], C('gun', .28, .28, .34, 0, 0, 0, 1.57, 0, 0, 16), C('steel', .14, .14, .4, 0, 0, 0, 1.57, 0, 0, 12), T('plate', [.66, .4], [.44, .3], .2, 0, .26, -.02),
      L('gun', .15, .15, [0, 0, -.1], [.04, -.6, -.24]), T('plate', [.26, .1], [.34, .12], .4, .02, -.28, -.34, .22), C('char', .19, .19, .4, .04, -.62, -.26, 1.57, 0, 0, 14),
    ],
    foreL: [ // the chainsaw: a motor as large as a car, and a bar that is longer than a man. The teeth run, see tooU and tooD
      'armL', [.04, -.62, -.26], T('plate', [.48, .44], [.4, .36], .9, .2, 0, 0, 0, 0, -1.57), T('gun', [.54, .28], [.46, .22], .6, .06, .03, 0, 0, 0, -1.57), B('team', .5, .2, .02, .24, .04, -.215),
      C('char', .2, .22, .16, -.3, 0, 0, 0, 0, 1.57, 14), T('gun', [.46, .4], [.4, .34], .34, .5, .24, 0), ...row(4, i => B('plate', .36, .025, .44, .5, .16 + i * .07, 0)), ...pair(s => [C('steel', .05, .065, .42, .32, .5, s * .1, 0, 0, .35, 12), C('glowO', .04, .04, .03, .25, .705, s * .1, 0, 0, .35)]),
      B('hazard', .3, .1, .02, .72, .0, -.2), C('char', .2, .2, .2, .78, 0, 0, 1.57, 0, 0, 20), C('steel', .09, .09, .26, .78, 0, 0, 1.57, 0, 0, 12), hose(.045, [.36, .3, .2], [.7, .12, .16]),
      // the bar
      B('steel', 1.7, .34, .07, 1.6, 0, 0), C('steel', .17, .17, .07, 2.45, 0, 0, 1.57, 0, 0, 22), B('char', 1.5, .06, .078, 1.6, 0, 0), ...[1.2, 1.6, 2, 2.4].map(x => C('char', .045, .045, .08, x, 0, 0, 1.57, 0, 0, 12)),
      ...pair(s => B('gun', 1.72, .05, .1, 1.58, s * .185, 0)), ...row(7, i => { const a = -1.57 + i / 6 * 3.14; return B('gun', .1, .05, .1, 2.45 + ca(a) * .185, sa(a) * .185, 0, 0, 0, a - 1.57); }),
      ...row(4, i => { const a = -1.2 + i / 3 * 2.4; return spike(.045, [2.45 + ca(a) * .2, sa(a) * .2, 0], [2.45 + ca(a - .12) * .31, sa(a - .12) * .31, 0]); }),
    ],
    ...Object.fromEntries([1, -1].map(s => [s > 0 ? 'tooU' : 'tooD', ['foreL', [0, s * .2, 0], ...row(11, i => [spike(.045, [.84 + i * .145, 0, 0], [.84 + i * .145 + s * .05, s * .11, 0]), B('char', .07, .03, .11, .9 + i * .145, 0, 0)])]])),
    armR: [
      'torso', [0, .74, 1.3], C('gun', .28, .28, .34, 0, 0, 0, 1.57, 0, 0, 16), C('steel', .14, .14, .4, 0, 0, 0, 1.57, 0, 0, 12), T('plate', [.66, .4], [.44, .3], .2, 0, .26, .02),
      L('gun', .15, .15, [0, 0, .1], [.04, -.6, .24]), T('plate', [.26, .1], [.34, .12], .4, .02, -.28, .34, -.22), C('char', .19, .19, .4, .04, -.62, .26, 1.57, 0, 0, 14),
    ],
    foreR: [ // the laser gatling: while one barrel burns, five of them cool down
      'armR', [.04, -.62, .26], T('plate', [.5, .46], [.42, .4], 1.1, .3, 0, 0, 0, 0, -1.57), B('char', .6, .1, .3, .3, .26, 0), B('team', .5, .2, .02, .3, .04, -.215),
      ...[-.02, .3, .62].map(x => C('steel', .11, .11, .26, x, -.02, .3, 1.57, 0, 0, 14)), ...[-.02, .3, .62].map(x => R('glowR', .075, .022, x, -.02, .435, 0, 0, 0)), C('char', .2, .22, .16, -.3, 0, 0, 0, 0, 1.57, 14),
    ],
    gat: [
      'foreR', [.86, 0, 0], C('char', .22, .24, .18, 0, 0, 0, 0, 0, 1.57, 16), C('steel', .06, .06, 1.0, .5, 0, 0, 0, 0, 1.57, 12),
      ...ringOf(6, a => [C('gun', .05, .055, .96, .5, ca(a) * .145, sa(a) * .145, 0, 0, 1.57, 10), S('glowR', .042, .99, ca(a) * .145, sa(a) * .145, .6, 1, 1), B('glowR', .5, .014, .014, .42, ca(a) * .2, sa(a) * .2)]),
      ...[.24, .58, .9].map(x => C('plate', .215, .215, .06, x, 0, 0, 0, 0, 1.57, 18)),
    ],
  },
  (P, u) => {
    const w = u.w * 2, m = u.mv, g = kick(u.a, .14);
    P.thL.rz = reach(w, .6) * .42 * m;
    P.thR.rz = reach(w + 3.1416, .6) * .42 * m;
    P.shL.rz = raise(w, .6) * .6 * m;
    P.shR.rz = raise(w + 3.1416, .6) * .6 * m;
    P.ftL.rz = -P.thL.rz - P.shL.rz;
    P.ftR.rz = -P.thR.rz - P.shR.rz;
    P.hip.rx = sin(w) * .04 * m;
    P.torso.ry = sin(w) * .07 * m + (1 - m) * sin(u.t * .5) * .08;
    P.torso.rz = -.03 - .04 * m + g * .008;
    P.torso.rx = sin(w) * -.03 * m;
    P.head.ry = (1 - m) * twitch(u.t, 4, 2.1) * .4;
    // the saw hangs beside it until somebody comes too close. Then it goes up and comes down across them, again and again
    const near = u.saw || 0, cut = sin(u.t * 6.5) * near;
    P.armL.rz = .03 + sin(w) * .05 * m + near * .1 + cut * .2;
    P.armL.rx = near * .12;
    P.torso.ry += near * -.16 + cut * .1;
    P.armR.rz = .03 - sin(w) * .05 * m;
    P.foreR.x = -g * .03;
    P.foreL.rz = twitch(u.t, 1, 2.3) * .05 * (1 - near) - near * .62 + cut * .55;
    P.foreL.ry = near * -.45 - cut * .25;
    P.tooU.x = (u.t * (.5 + near * 9)) % .145;
    P.tooD.x = -P.tooU.x;
    P.foreR.rz = twitch(u.t, 2, 2.6) * .05;
    P.gat.rx = u.t * (u.a < 1 ? 24 : 1.5);
    P.pods.rz = twitch(u.t, 6, 3.1) * .04;
  },
  { h: 4.6, muzzle: [1.92, 2.49, 1.56], smoke: [[-.92, 3.8, -.42, .2], [-.92, 3.8, .42, .2]] }
);
