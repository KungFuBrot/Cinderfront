// Mutants: nothing is built, everything grows. Whatever stands here is a plant, or a hill, or somebody who sleeps under one: moss, blossoms,
// ponds, lanterns and small guests. This file: what all of them share, the main building, the spire, the well and the burrow
import { C, L, ca, sa, pair, S, ringOf, R, chain, E, M, cut, at, fine, place } from '../../shapes.js';
import * as THREE from '../../../vendor/three.module.js';
import { def, sin, max0, nz, twitch } from '../kit.js';
import { crown } from '../plants.js';
import { leaf, flower, shroom, grass, fern, vine, lantern, moth, bird } from '../garden.js';

const pts = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  row = (n, f) => pts(n, f).flat(9);
export const parts = (n, f) => Object.fromEntries(pts(n, f));
export const flat = parts => Object.fromEntries(Object.entries(parts).map(([n, [on, at, ...l]]) => [n, [on, at, ...l.flat(9)]]));
export const hh = i => { const v = Math.sin(i * 78.233) * 43758.5; return v - Math.floor(v); };
// roots that crawl away from the middle and dig in
export const roots = (n, r, m = 'oak', w = .13, y = .42, from = .4) => ringOf(n, (a, i) => {
  const k = r * (1 + (i * 37 % 10) / 45), b = a + ((i * 7 % 5) - 2) * .09;
  return chain(m, [
    [ca(a) * k * from, y, sa(a) * k * from, w * 1.25], [ca(a) * k * (from + .86) / 2, y * .62, sa(a) * k * (from + .86) / 2, w],
    [ca(b) * k * .86, .12, sa(b) * k * .86, w * .78],
    [ca(b) * k * 1.02, .05, sa(b) * k * 1.02, w * .5], [ca(b + .1) * k * 1.17, -.05, sa(b + .1) * k * 1.17, w * .2],
  ]);
});
// a bough through points
export const rib = (l, m = 'oak') => chain(m, l);
// A flat hill of moss. Along its edge grow ferns, grass and flowers, further in stand a few mushrooms
export const bank = (r, h, seed = 0, x = 0, z = 0, fl = ['petal', 'blossom', 'lily', 'bloom']) => [
  E('sprig', [x, h * .2, z], [r, h, r]), E('moss', [x + r * .2, h * .3, z - r * .25], [r * .62, h * .95, r * .55]),
  row(Math.round(r * 13), i => {
    const a = i * 2.4 + seed, q = r * (.8 + .3 * hh(i + seed)), X = x + ca(a) * q, Z = z + sa(a) * q, k = hh(i * 3 + seed);
    return i % 4 === 0 ? fern(X, .04, Z, 6, .3 + k * .16) : i % 4 === 2 ? flower(fl[(i >> 2) % fl.length], [X, .17 + k * .12, Z], [ca(a) * .5, 1, sa(a) * .5], .1 + k * .06, 6) : grass(X, .02, Z, 7, .24 + k * .14);
  }),
  fine(row(Math.round(r * 3), i => { const a = i * 2.1 + seed + 1, q = r * .72; return shroom(x + ca(a) * q, h * .72, z + sa(a) * q, .05 + hh(i + 2) * .04, i % 2 ? 'mush' : 'mushb'); })),
];
// blossoms in the colour of the side, at the angle a and the distance r
export const badge = (a, r, y, k = .24) => [L('vine', .025, .018, [ca(a) * r * .96, y - .3, sa(a) * r * .96], [ca(a) * r, y, sa(a) * r]), flower('team', [ca(a) * r, y, sa(a) * r], [ca(a), .9, sa(a)], k, 9)];
export const stones = (n, r, x, z, k = .16) => ringOf(n, (a, i) => ({ ...S('mossrock', k * (.75 + hh(i) * .6), x + ca(a) * r, .06, z + sa(a) * r, 1.15, .75, 1), hard: 1 }));
export const pads = (l, y) => l.flatMap(([x, z, r], i) => [{ ...C('sprig2', r, r * .96, .018, x, y, z, 0, 0, 0, 14), hard: 1 }, { ...C('sprig', r * .5, r * .5, .02, x + r * .1, y + .006, z, 0, 0, 0, 10), hard: 1 }, ...(i % 2 ? flower(i % 4 === 1 ? 'lily' : 'blossom', [x, y + .03, z], [0, 1, 0], r * .8, 8, .75) : [])]);
// A tendril of n links with leaves. It leans out by `lean` at the foot and curls by `curl` with every link
export const arm = (id, on, [x, y, z], yaw, n, len, r, lean, curl, m, tip) => {
  const out = {};
  let p = [x, y, z], r0 = r;
  for (let i = 0; i < n; i++) {
    const a = lean + curl * i, d = [sin(a) * ca(yaw) * len, ca(a) * len, sin(a) * sa(yaw) * len], r1 = r * (1 - (i + 1) / n * .82);
    out[id + i] = [i ? id + (i - 1) : on, p, ...[
      L(m, r0, r1, [0, 0, 0], d),
      ...pair(s => leaf(i % 2 ? 'sprig' : 'sprig2', d.map(v => v * .5), [d[0] * .5 - sa(yaw) * s * len * .62, d[1] * .5 + len * .18, d[2] * .5 + ca(yaw) * s * len * .62], len * .17, .2)),
      i === n - 1 ? tip(d, r1) : [],
    ].flat(9)];
    p = d;
    r0 = r1;
  }
  return out;
};
export const writhe = (P, id, n, t, k = 1, amp = .16) => {
  for (let i = 0; i < n; i++) {
    P[id + i].rx = sin(t * 1.3 * k - i * .85) * amp + nz(t * k, i) * amp * .5;
    P[id + i].rz = sin(t * .9 * k - i * .7 + 2) * amp + nz(t * k * .8, i + 9) * amp * .5;
  }
};
export const bulb = (r, m = 'blossom') => d => flower(m, d, d, r * 1.8, 8, .5);
export const thorn = (len, r) => d => {
  const l = Math.hypot(...d), u = d.map(v => v / l);
  return [L('horn2', r, r * .08, d, d.map((v, i) => v + u[i] * len)), ...ringOf(5, a => leaf('sprig', d, d.map((v, i) => v + u[i] * len * .3 + [ca(a), .2, sa(a)][i] * len * .5), r))];
};
// lub-dub
export const lub = (t, k = 0) => max0(sin(t * 3.4 - k)) ** 7 + .6 * max0(sin(t * 3.4 - k - 1.05)) ** 7;
export const cb = (id, h, parts, anim, o) => def(
  id, parts, Object.assign((P, u) => { P.base.s = 1 + sin(u.t * 1.1) * .008; anim?.(P, u); }, { closure: { anim } }),
  { h, melt: .6, relief: ['crease', .018], ...o }
);
const at3 = (a, r, y) => [ca(a) * r, y, sa(a) * r];
const LIGHT = [.62, .95, .35];

// The heart of the wood: a bud as large as a cart, held by eight living trees that bend towards each other
cb(
  'm_hq', 4.4,
  flat({
    base: [
      '', [0, 0, 0], roots(13, 1.95, 'oak', .2, .42), bank(1.78, .56, 1), E('oak', [0, .55, 0], [.78, .55, .78]),
      ringOf(5, a => badge(a + .35, 1.62, .78, .3)),
      // what feeds it: roots that wind up to the bud
      ringOf(5, a => chain('oak', [[...at3(a + .6, 1.05, .4), .15], [...at3(a + .75, .72, .95), .1], [...at3(a + 1.1, .3, 1.3), .08]])),
      { ...S('pond', .42, 1.15, .42, 1.05, 1, .1, .85), hard: 1 }, stones(7, .44, 1.15, 1.05, .1), fine(pads([[1.02, .95, .1], [1.3, 1.15, .13]], .47)),
      shroom(-1.25, .62, .85, .17, 'mush', .3), shroom(-1.45, .52, .62, .11, 'mush'), shroom(-1.02, .6, 1.08, .1, 'mushb'),
    ],
    // four groups of trees, they open a little with every breath
    ...Object.fromEntries([0, 1, 2, 3].map(g => [
      'r' + g,
      [
        'base', [0, .5, 0],
        [-.38, .38].map((o, j) => {
          const a = g * 1.571 + .785 + o, p = (r, y, d = 0) => at3(a + d, r, y);
          return [
            chain('oak', [[...p(1.34, -.2), .2], [...p(1.66, .7), .16], [...p(1.6, 1.55), .13], [...p(1.24, 2.35), .095], [...p(.86, 2.8), .04]]), L('oak', .06, .02, p(1.5, 1.8), p(1.72, 2.4, .2)),
            vine([p(1.52, .1, .1), p(1.86, .7, -.08), p(1.7, 1.3, .1), p(1.72, 1.8, -.06)], .022, .14, 'sprig', j ? 'petal' : 'lily'),
            crown(j ? 'sprig' : 'fern', p(1.34, 2.55), [.62, .4, .62], 95, g * 3 + j, .12), crown(j ? 'blossom' : 'sprig2', p(1.42, 2.72, .1), [.5, .34, .5], 60, g * 5 + j + 2, .11), lantern(p(1.02, 2.5, .05), .34 + (g % 2) * .14, j ? 'glowE' : 'glowC'),
          ];
        }),
      ],
    ])),
    heart: [
      'base', [0, 1.55, 0], S('honey', .52, 0, .1, 0, 1, 1.25, 1), S('glowE', .3, 0, .55, 0, 1, 1.2, 1),
      ringOf(6, a => leaf('sprig', at3(a, .16, -.62), at3(a, .92, -.02), .34, .2, [ca(a) * -.4, 1, sa(a) * -.4])),
      ringOf(7, a => leaf('blossom', at3(a + .3, .2, -.55), at3(a + .3, .66, .75), .36, -.32, [ca(a + .3), .1, sa(a + .3)])),
      ringOf(6, a => leaf('petal', at3(a + .8, .16, -.45), at3(a + .8, .42, .98), .3, -.26, [ca(a + .8), .1, sa(a + .8)])),
    ],
    atria: ['base', [0, 2.35, 0], ringOf(9, (a, i) => [L('lily', .014, .01, [0, -.2, 0], at3(a, .2 + i % 2 * .1, .42)), S('honey', .045, ...at3(a, .2 + i % 2 * .1, .45))]), S('glowE', .12, 0, .1, 0)],
    fly: ['base', [0, 2.9, 0], place(moth('petal', 1.7), 1.5, .2, .3), place(moth('honey', 1.4), -1.2, .5, -.8), place(bird('plume'), -1.7, .1, .6, 1.5)],
    ...arm('a', 'base', [1.35, .4, 1.05], .7, 5, .46, .1, .75, -.28, 'vine', bulb(.14)),
    ...arm('b', 'base', [-1.4, .4, 1.0], 2.45, 5, .42, .1, .8, -.3, 'vine', bulb(.13, 'petal')),
    ...arm('c', 'base', [-1.3, .4, -1.1], 3.9, 5, .46, .1, .7, -.24, 'vine', bulb(.12, 'lily')),
    ...arm('d', 'base', [1.4, .4, -1.0], 5.6, 5, .44, .1, .75, -.27, 'vine', bulb(.13, 'bloom')),
  }),
  (P, u) => {
    const T = u.t * (.6 + u.wk * .4), b = lub(T), q = lub(T, -.5), o = sin(u.t * 1.1);
    P.heart.s = 1 + b * .07;
    P.heart.ry = sin(u.t * .3) * .2;
    P.atria.s = 1 + q * .1 + u.wk * .2;
    P.atria.y = b * .05;
    P.fly.ry = u.t * .35;
    P.fly.y = sin(u.t * 1.9) * .2;
    for (let g = 0; g < 4; g++) {
      const a = g * 1.571 + .785, k = .02 + o * .018 + b * .012 + u.wk * .06;
      P['r' + g].rz = -ca(a) * k;
      P['r' + g].rx = sa(a) * k;
    }
    for (const [i, n] of ['a', 'b', 'c', 'd'].entries()) writhe(P, n, 5, u.t + i * 3.1, 1 + u.wk * .5, .13);
  },
  { signs: [['pool', 'base', 0, 0, .6, 3.6, LIGHT, .3], ['spores', 'heart', 0, .9, 0, 1.2], ['spores', 'base', 0, .8, 0, 3]] }
);

// A flower as high as a house. It opens and closes with the light, and wherever its seeds fall the ground turns green
cb(
  'm_sup', 2.6,
  flat({
    base: [
      '', [0, 0, 0], roots(8, .9, 'oak', .1, .2), bank(.86, .34, 4),
      [0, 2.094, 4.189].map((a, j) => chain(j ? 'vine' : 'sprig', pts(8, i => {
        const k = i / 7, q = a + k * 5.2, r = .34 * (1 - k) ** 1.3 + .07;
        return [ca(q) * r, .1 + k * 1.45, sa(q) * r, .12 - k * .05];
      }))),
      row(7, i => { const a = i * 2.4, y = .5 + i * .13, r = .2; return leaf(i % 2 ? 'sprig' : 'sprig2', at3(a, r * .6, y), at3(a, r + .46 - i * .03, y + .22), .14, .22); }),
      badge(.6, .62, .62, .2), badge(2.7, .62, .56, .2), badge(4.8, .62, .6, .2),
    ],
    head: [
      'base', [0, 1.5, 0], E('sprig', [0, .02, 0], [.2, .16, .2]), S('glowE', .17, 0, .2, 0, 1, 1.1, 1), ringOf(8, (a, i) => [L('lily', .012, .009, [0, .1, 0], at3(a, .13, .52 + i % 2 * .08)), S('honey', .035, ...at3(a, .13, .55 + i % 2 * .08))]),
      ringOf(6, a => leaf('sprig', at3(a + .5, .1, 0), at3(a + .5, .5, -.06), .13, .3)),
    ],
    ...parts(6, i => {
      const a = i * 1.047, c = ca(a), s = sa(a), n = [c, .15, s], m = i % 2 ? 'team' : 'blossom';
      return ['p' + i, ['head', [c * .1, .05, s * .1], leaf(m, [0, 0, 0], [c * .42, .92, s * .42], .3, -.3, n), leaf('petal', [c * -.03, .05, s * -.03], [c * .26, .72, s * .26], .2, -.28, n)]];
    }),
  }),
  (P, u) => {
    const o = .38 + sin(u.t * .5) * .24;
    P.head.rz = nz(u.t * .7, 2) * .1;
    P.head.rx = nz(u.t * .7, 5) * .1;
    P.head.s = 1 + sin(u.t * 1.6) * .02;
    for (let i = 0; i < 6; i++) { P['p' + i].rz = -ca(i * 1.047) * o; P['p' + i].rx = sa(i * 1.047) * o; }
  },
  { signs: [['spores', 'head', 0, .5, 0, .5], ['pool', 'base', 0, 0, .1, 1.7, LIGHT, .24]] }
);

// A vine as thick as a trunk bends over the well and drinks. One can see how it swallows
const STEM = [
  [-1.05, .3, -.85, .3], [-1.28, .78, -.62, .27], [-1.12, 1.35, -.4, .24], [-.62, 1.74, -.2, .21], [-.02, 1.76, -.02, .19],
  [.42, 1.42, .12, .17], [.6, .98, .18, .15],
];
cb(
  'm_gas', 2.4,
  flat({
    base: [
      '', [0, 0, 0], roots(9, 1.4, 'oak', .13, .22), bank(1.36, .34, 7), cut(.08, E('sprig', [.62, .36, .18], [.56, .3, .56])), bank(.62, .3, 9, -1.0, -.82),
      C('aether', .5, .5, .06, .62, .22, .18, 0, 0, 0, 24), stones(11, .6, .62, .18, .15), pads([[.42, -.1, .12], [.85, .42, .14], [.95, -.02, .09], [.4, .45, .1]], .27),
      row(9, i => { const a = 3.4 + i * .3, h = .5 + hh(i) * .35; return [L('sprig', .014, .009, [.62 + ca(a) * .7, .05, .18 + sa(a) * .7], [.62 + ca(a) * .76, h, .18 + sa(a) * .76]), L('chest', .03, .026, [.62 + ca(a) * .757, h, .18 + sa(a) * .757], [.62 + ca(a) * .77, h + .15, .18 + sa(a) * .77])]; }),
      badge(.5, 1.32, .5, .22), badge(2.0, 1.2, .5, .22), shroom(-.5, .4, .85, .13, 'mush', .3), shroom(-.7, .34, .98, .08, 'mushb'),
    ],
    ...Object.fromEntries(STEM.slice(0, -1).map(([x, y, z, r], i) => {
      const [X, Y, Z, q] = STEM[i + 1], d = [X - x, Y - y, Z - z], m = d.map(v => v * .5);
      return [
        'w' + i,
        [
          'base', [x, y, z], M(i < 1 ? 'oak' : 'sprig', r, r * .1, q, [0, 0, 0], d), { ...R('vine', (r + q) * .52, .04, ...m, 1.2, 0, 0), soft: 1 },
          pair(s => leaf(i % 2 ? 'sprig2' : 'sprig', m, [m[0] - .1, m[1] + .18, m[2] + s * (.62 - i * .04)], .16, .24)), ...(i > 0 && i < 5 ? [flower(i % 2 ? 'petal' : 'team', [m[0] - r * .4, m[1] + r * .95, m[2]], [-.3, 1, .1], .16, 7)] : []),
        ],
      ];
    })),
    maw: [
      'base', [.6, .98, .18], E('sprig', [0, .02, 0], [.2, .16, .2]), ringOf(7, a => leaf('petal', at3(a, .1, 0), at3(a, .44, -.42), .2, .3, [ca(a), .6, sa(a)])), ringOf(7, a => leaf('lily', at3(a + .45, .08, -.02), at3(a + .45, .3, -.36), .13, .3, [ca(a + .45), .6, sa(a + .45)])),
      S('glowV', .12, 0, -.18, 0), L('honey', .02, .014, [0, -.2, 0], [0, -.58, 0]), S('honey', .04, 0, -.6, 0),
    ],
    sac: [
      'base', [-1.0, .42, -.95], S('glowV', .3, 0, .16, 0, 1, 1.15, 1), ringOf(6, a => leaf('sprig', at3(a, .12, -.2), at3(a, .42, .28), .2, -.34, [ca(a), .1, sa(a)])), ringOf(5, a => leaf('petal', at3(a + .5, .08, .44), at3(a + .5, .3, .62), .1, .2)),
    ],
  }),
  (P, u) => {
    const t = u.t * 2.2;
    for (let i = 0; i < 6; i++) {
      const k = max0(sin(t + i * .85)) ** 3; // runs from the blossom to the bulb
      P['w' + i].s = 1 + k * .16;
      P['w' + i].y = sin(u.t * .9 - i * .4) * .03 * i / 3;
      P['w' + i].z = sin(u.t * .7 - i * .5) * .04 * i / 3;
    }
    P.maw.y = sin(u.t * .9 - 2.4) * .06 - .03;
    P.maw.z = sin(u.t * .7 - 3) * .08;
    P.maw.s = 1 + max0(sin(t + 5.4)) * .1;
    P.sac.s = 1 + max0(sin(t - .6)) ** 2 * .16;
  },
  { signs: [['pool', 'base', .62, 0, .4, 2.3, [.6, .4, 1], .34], ['motes', 'base', .62, .4, .18, .5, [.7, .5, 1]], ['spores', 'sac', 0, .4, 0, .4]] }
);

// A hill full of burrows around a hollow stump. Somebody always looks out of one of the doors
const hatch = s => row(5, i => { const a = s * (.35 + i * .61), c = ca(a), q = sa(a); return leaf(i % 2 ? 'sprig' : 'sprig2', [c * .64, .02, q * .6], [c * .1, .34 + i % 2 * .06, q * .08 + s * .04], .24, .3); });
const mouse = (x, y, z, ry, k = 1) => {
  const M4 = at(x, y, z, 0, ry, 0, k, k, k), v = new THREE.Vector3(), p = (a, b, c) => v.set(a, b, c).applyMatrix4(M4).toArray();
  return [
    E('fur', p(0, .09, 0), [.17 * k, .1 * k, .09 * k], [0, ry, 0]), E('fur', p(.17, .11, 0), [.085 * k, .065 * k, .06 * k], [0, ry, 0]), S('pink', .02 * k, ...p(.26, .1, 0)),
    pair(s => [S('pink', .036 * k, ...p(.12, .18, s * .055)), { ...S('coal', .014 * k, ...p(.215, .135, s * .037)), hard: 1 }]),
    chain('pink', [[...p(-.15, .07, 0), .02 * k], [...p(-.28, .05, .04), .014 * k], [...p(-.42, .06, -.03), .006 * k]]),
  ];
};
cb(
  'm_pit', 1.9,
  flat({
    base: [
      '', [0, 0, 0], roots(10, 1.42, 'oak', .14, .28), bank(1.42, .62, 2), E('sprig', [0, .3, 0], [1.05, .56, 1.0]),
      // the stump
      ringOf(11, (a, i) => [L('bark', .13, .11, at3(a, .78, .3), at3(a, .68, .86 + hh(i) * .16)), fine(leaf('sprig2', at3(a, .78, .7), at3(a + .2, .98, .56), .06))]), C('coal', .62, .62, .08, 0, .5, 0, 0, 0, 0, 20), { ...S('glowE', .24, 0, .52, 0, 1.3, .22, 1.3), hard: 1 }, R('oak', .68, .05, 0, .84, 0, 1.57),
      // round doors with a lamp above each
      [[1.06, .72, .62], [-1.1, .6, 2.6], [.08, 1.26, 1.5]].map(([x, z, a]) => [
        E('sprig', [x, .34, z], [.36, .36, .36]), cut(.03, E('sprig', [x + ca(a) * .28, .32, z + sa(a) * .28], [.19, .2, .19])), { ...S('coal', .19, x + ca(a) * .1, .32, z + sa(a) * .1), hard: 1 },
        R('oak', .2, .035, x + ca(a) * .27, .32, z + sa(a) * .27, 0, 1.57 - a, 0), lantern([x + ca(a) * .4, .74, z + sa(a) * .4], .12, 'glowE'), L('oak', .02, .014, [x + ca(a) * .2, .6, z + sa(a) * .2], [x + ca(a) * .42, .76, z + sa(a) * .42]),
      ]),
      badge(.0, 1.38, .5, .22), badge(3.2, 1.38, .5, .22), badge(5.2, 1.2, .62, .2), shroom(-.85, .62, -.85, .16, 'mush', .2), shroom(-1.02, .56, -.7, .1, 'mush'), shroom(.95, .62, -.78, .13, 'mushb', -.2), tuft(.7, .9, -.95), tuft(-.2, .85, -1.1),
    ],
    up: ['base', [0, .86, -.05], hatch(-1)], lo: ['base', [0, .86, .05], hatch(1)], r0: ['base', [0, .92, 0], mouse(.7, 0, 0, 1.57)],
    r1: ['base', [0, .62, 0], mouse(0, 0, 1.0, 3.14, .9)],
    r2: ['base', [0, .28, 0], mouse(1.42, 0, .2, 1.57, .85)],
  }),
  (P, u) => {
    const o = .12 + sin(u.t * .9) * .06 + u.wk * (.5 + sin(u.t * 3) * .1);
    P.up.rx = -o;
    P.lo.rx = o;
    // they run, stop, listen, run on
    P.r0.ry = twitch(u.t, 3, 1.3) * 2.6 + 2;
    P.r1.ry = twitch(u.t, 9, 1.7) * 2.2;
    P.r2.ry = twitch(u.t, 5, 1.1) * 1.6 + 4;
    P.r0.y = Math.abs(sin(u.t * 17)) * .02;
  },
  { signs: [['pool', 'base', 0, 0, .3, 2.2, [1, .8, .4], .26], ['spores', 'base', 0, 1, 0, 1.4]] }
);
function tuft(x, y, z) { return [grass(x, y, z, 9, .3), flower('lily', [x + .06, y + .24, z], [.2, 1, .1], .1, 6), flower('petal', [x - .1, y + .2, z + .08], [-.2, 1, .2], .09, 6)]; }
