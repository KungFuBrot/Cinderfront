// Mutants: nothing is built, everything grows, and it grows out of what has died. Every house has two sides, like the Tree of Life: to the
// right (+x) it is alive, moss, blossoms and warm light; to the left (-x) there is bleached wood, thorns, bones and the cold light of the dead.
// This file: what all of them share, the main building, the sunleaf and the burrow
import { C, L, ca, sa, pair, S, ringOf, R, chain, E, M, cut, at, fine, place } from '../../shapes.js';
import * as THREE from '../../../vendor/three.module.js';
import { def, sin, max0, nz, twitch, skull } from '../kit.js';
import { crown } from '../plants.js';
import { leaf, flower, shroom, grass, fern, vine, lantern, moth } from '../garden.js';

const pts = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  row = (n, f) => pts(n, f).flat(9);
export const parts = (n, f) => Object.fromEntries(pts(n, f));
export const flat = parts => Object.fromEntries(Object.entries(parts).map(([n, [on, at, ...l]]) => [n, [on, at, ...l.flat(9)]]));
export const hh = i => { const v = Math.sin(i * 78.233) * 43758.5; return v - Math.floor(v); };
// roots that crawl away from the middle and dig in
export const roots = (n, r, m = 'oak', w = .13, y = .42, from = .4) => ringOf(n, (a, i) => {
  const k = r * (1 + (i * 37 % 10) / 45), b = a + ((i * 7 % 5) - 2) * .09;
  return chain(m === 'oak' && ca(a) < -.2 ? 'ashwood' : m, [
    [ca(a) * k * from, y, sa(a) * k * from, w * 1.25], [ca(a) * k * (from + .86) / 2, y * .62, sa(a) * k * (from + .86) / 2, w],
    [ca(b) * k * .86, .12, sa(b) * k * .86, w * .78],
    [ca(b) * k * 1.02, .05, sa(b) * k * 1.02, w * .5], [ca(b + .1) * k * 1.17, -.05, sa(b + .1) * k * 1.17, w * .2],
  ]);
});
// a bough through points
export const rib = (l, m = 'oak') => chain(m, l);
// a dead bough that keeps forking. d: where it goes, l: how long, n: how often it forks
export const fork = (p, d, l, r, n, seed, m = 'ashwood') => {
  const e = p.map((v, i) => v + d[i] * l), out = [L(m, r, r * .62, p, e)];
  if (!n) return out;
  for (const s of [-1, 1]) {
    const a = seed * 2.4 + s * (.5 + hh(seed) * .4), q = [d[0] + ca(a) * .55 * s, d[1] * .8 + .25, d[2] + sa(a) * .55 * s], k = Math.hypot(...q);
    out.push(...fork(e, q.map(v => v / k), l * (.62 + hh(seed + s) * .2), r * .6, n - 1, seed * 1.7 + s, m));
  }
  return out;
};
// somebody who looks out of the ground, or hangs from a bough by a thread of the length l
export const head = (x, y, z, a, k = 1, eye = 'glowC', tilt = 0) => place(skull(eye), x, y, z, k, 0, -a, tilt);
export const relic = ([x, y, z], l, a = 0, k = .8) => [L('vine', .012, .01, [x, y, z], [x, y - l, z]), ...head(x, y - l - .2 * k, z, a, k, 'glowC', -.25)];
export const crow = (x, y, z, a) => [
  E('coal', [x, y + .08, z], [.13, .08, .07]), S('coal', .055, x + ca(a) * .13, y + .16, z + sa(a) * .13), L('beak', .02, .004, [x + ca(a) * .16, y + .16, z + sa(a) * .16], [x + ca(a) * .26, y + .14, z + sa(a) * .26]),
  leaf('coal', [x - ca(a) * .08, y + .06, z - sa(a) * .08], [x - ca(a) * .3, y + .02, z - sa(a) * .3], .05),
];
// Ribs of something large that lies half in the ground: n pairs along the direction a, r wide and h high
export const cage = (x, z, a, n, r, h, step = .3, m = 'bone2') => row(n, i => {
  const q = (i - (n - 1) / 2) * step, X = x + ca(a) * q, Z = z + sa(a) * q, k = 1 - Math.abs(i - (n - 1) / 2) / n * .7;
  return [
    E(m, [X, h * k, Z], [step * .3, .06, .075], [0, -a, 0]),
    ...pair(s => chain(m, [[X, h * k, Z, .055], [X - sa(a) * s * r * k * .75, h * k * .92, Z + ca(a) * s * r * k * .75, .05], [X - sa(a) * s * r * k, h * k * .45, Z + ca(a) * s * r * k, .042], [X - sa(a) * s * r * k * .82, -.06, Z + ca(a) * s * r * k * .82, .025]])),
  ];
});
const thornbush = (x, z, k, seed) => row(4, i => { const a = i * 1.57 + seed; return chain('gaunt', [[x, .02, z, .03 * k], [x + ca(a) * .16 * k, .3 * k, z + sa(a) * .16 * k, .022 * k], [x + ca(a + .5) * .34 * k, .42 * k, z + sa(a + .5) * .34 * k, .005]]); });
// A flat hill. To the right moss, ferns, grass and flowers, to the left ash, withered grass, thorns and bones, and pale mushrooms in between
export const bank = (r, h, seed = 0, x = 0, z = 0, fl = ['dusk', 'rose', 'lily', 'bloom']) => [
  E('grove', [x, h * .2, z], [r, h, r]), E('moss', [x + r * .3, h * .3, z - r * .2], [r * .6, h * .95, r * .55]), E('gaunt', [x - r * .3, h * .24, z + r * .06], [r * .74, h * .98, r * .84]),
  row(Math.round(r * 13), i => {
    const a = i * 2.4 + seed, q = r * (.8 + .3 * hh(i + seed)), X = x + ca(a) * q, Z = z + sa(a) * q, k = hh(i * 3 + seed);
    if (ca(a) < -.12) return i % 4 === 0 ? thornbush(X, Z, .7 + k * .5, i) : i % 4 === 2 ? [L('bone', .032, .026, [X, .05, Z], [X + ca(i) * .26, .09, Z + sa(i) * .26]), S('bone', .045, X, .05, Z), S('bone', .04, X + ca(i) * .27, .09, Z + sa(i) * .27)] : grass(X, .02, Z, 7, .24 + k * .14, i % 3 ? 'wilt' : 'straw');
    return i % 4 === 0 ? fern(X, .04, Z, 6, .3 + k * .16) : i % 4 === 2 ? flower(fl[(i >> 2) % fl.length], [X, .17 + k * .12, Z], [ca(a) * .5, 1, sa(a) * .5], .1 + k * .06, 6) : grass(X, .02, Z, 7, .24 + k * .14);
  }),
  fine(row(Math.round(r * 3), i => { const a = i * 2.1 + seed + 1, q = r * .72; return shroom(x + ca(a) * q, h * .72, z + sa(a) * q, .05 + hh(i + 2) * .04, i % 2 ? 'mush' : 'mushb'); })),
];
// blossoms in the colour of the side, at the angle a and the distance r
export const badge = (a, r, y, k = .24) => [L('vine', .025, .018, [ca(a) * r * .96, y - .3, sa(a) * r * .96], [ca(a) * r, y, sa(a) * r]), flower('team', [ca(a) * r, y, sa(a) * r], [ca(a), .9, sa(a)], k, 9)];
export const stones = (n, r, x, z, k = .16) => ringOf(n, (a, i) => ({ ...S('mossrock', k * (.75 + hh(i) * .6), x + ca(a) * r, .06, z + sa(a) * r, 1.15, .75, 1), hard: 1 }));
export const pads = (l, y) => l.flatMap(([x, z, r], i) => [{ ...C('grove2', r, r * .96, .018, x, y, z, 0, 0, 0, 14), hard: 1 }, { ...C('grove', r * .5, r * .5, .02, x + r * .1, y + .006, z, 0, 0, 0, 10), hard: 1 }, ...(i % 2 ? flower(i % 4 === 1 ? 'lily' : 'rose', [x, y + .03, z], [0, 1, 0], r * .8, 8, .75) : [])]);
// A tendril of n links with leaves. It leans out by `lean` at the foot and curls by `curl` with every link
export const arm = (id, on, [x, y, z], yaw, n, len, r, lean, curl, m, tip) => {
  const out = {};
  let p = [x, y, z], r0 = r;
  for (let i = 0; i < n; i++) {
    const a = lean + curl * i, d = [sin(a) * ca(yaw) * len, ca(a) * len, sin(a) * sa(yaw) * len], r1 = r * (1 - (i + 1) / n * .82);
    out[id + i] = [i ? id + (i - 1) : on, p, ...[
      L(m, r0, r1, [0, 0, 0], d),
      ...m === 'gaunt' ? pair(s => L('horn2', r0 * .45, .002, d.map(v => v * .5), [d[0] * .5 - sa(yaw) * s * len * .5, d[1] * .5 + len * .2, d[2] * .5 + ca(yaw) * s * len * .5])) : pair(s => leaf(i % 2 ? 'grove' : 'grove2', d.map(v => v * .5), [d[0] * .5 - sa(yaw) * s * len * .62, d[1] * .5 + len * .18, d[2] * .5 + ca(yaw) * s * len * .62], len * .17, .2)),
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
export const bulb = (r, m = 'rose') => d => flower(m, d, d, r * 1.8, 8, .5);
export const thorn = (len, r) => d => {
  const l = Math.hypot(...d), u = d.map(v => v / l);
  return [L('horn2', r, r * .08, d, d.map((v, i) => v + u[i] * len)), ...ringOf(5, a => leaf('grove', d, d.map((v, i) => v + u[i] * len * .3 + [ca(a), .2, sa(a)][i] * len * .5), r))];
};
// lub-dub
export const lub = (t, k = 0) => max0(sin(t * 3.4 - k)) ** 7 + .6 * max0(sin(t * 3.4 - k - 1.05)) ** 7;
export const cb = (id, h, parts, anim, o) => def(
  id, parts, Object.assign((P, u) => { P.base.s = 1 + sin(u.t * 1.1) * .008; anim?.(P, u); }, { closure: { anim } }),
  { h, melt: .6, relief: ['crease', .018], ...o }
);
const at3 = (a, r, y) => [ca(a) * r, y, sa(a) * r];
const LIGHT = [.62, .85, .3];
export const COLD = [.12, .62, .52]; // the light of the dead

// The heart of the wood: a bud as large as a cart. Four living trees bend over it from one side, and from the other four dead ones, with the
// ribs of somebody who was here before
cb(
  'm_hq', 4.4,
  flat({
    base: [
      '', [0, 0, 0], roots(13, 1.95, 'oak', .2, .42), bank(1.78, .56, 1), E('oak', [0, .55, 0], [.78, .55, .78]), cage(-1.02, 0, 1.57, 5, 1.0, 1.55, .42), head(-1.25, .75, 1.35, 1.9, 2.1, 'glowC', -.1), head(-1.72, .42, -.6, 3.3, 1.1, 'glowC'),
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
          if (g === 1 || g === 2) return [ // the dead ones: bare, bleached, and somebody has hung up those who are remembered
            chain('ashwood', [[...p(1.34, -.2), .2], [...p(1.68, .7), .15], [...p(1.62, 1.55), .12], [...p(1.28, 2.35), .085], [...p(.96, 2.75), .05]]),
            fork(p(1.62, 1.55), [ca(a) * .8, .6, sa(a) * .8], .5, .07, 2, g + j * 2.3), fork(p(1.28, 2.35), [ca(a + .7) * .6, .8, sa(a + .7) * .6], .45, .06, 2, g * 3 + j), fork(p(.96, 2.75), [-ca(a) * .3, .95, -sa(a) * .3], .5, .05, 2, g + j * 5),
            chain('gaunt', [[...p(1.5, .1, .1), .03], [...p(1.86, .7, -.08), .025], [...p(1.72, 1.3, .1), .022], [...p(1.74, 1.8, -.06), .008]]), row(5, i => L('horn2', .022, .002, p(1.74, .4 + i * .3, i % 2 * .1 - .05), p(1.96, .5 + i * .3, i % 2 * .3 - .15))),
            j ? relic(p(1.55, 2.0, .05), .35 + g * .1, a) : lantern(p(1.2, 2.4, .05), .5, 'glowC'), j === g - 1 ? crow(...p(1.27, 2.38), a + 2) : [],
          ];
          return [
            chain('oak', [[...p(1.34, -.2), .2], [...p(1.66, .7), .16], [...p(1.6, 1.55), .13], [...p(1.24, 2.35), .095], [...p(.86, 2.8), .04]]), L('oak', .06, .02, p(1.5, 1.8), p(1.72, 2.4, .2)),
            vine([p(1.52, .1, .1), p(1.86, .7, -.08), p(1.7, 1.3, .1), p(1.72, 1.8, -.06)], .022, .14, 'grove', j ? 'dusk' : 'lily'),
            crown(j ? 'grove' : 'fern', p(1.34, 2.55), [.62, .4, .62], 95, g * 3 + j, .12), crown(j ? 'rose' : 'grove2', p(1.42, 2.72, .1), [.5, .34, .5], 60, g * 5 + j + 2, .11), lantern(p(1.02, 2.5, .05), .34 + (g % 2) * .14, j ? 'glowE' : 'glowC'),
          ];
        }),
      ],
    ])),
    heart: [
      'base', [0, 1.55, 0], S('honey', .52, 0, .1, 0, 1, 1.25, 1), S('glowE', .3, 0, .55, 0, 1, 1.2, 1),
      ringOf(6, a => leaf(ca(a) < -.1 ? 'wilt' : 'grove', at3(a, .16, -.62), at3(a, .92, -.02), .34, .2, [ca(a) * -.4, 1, sa(a) * -.4])),
      ringOf(7, a => leaf('rose', at3(a + .3, .2, -.55), at3(a + .3, .66, .75), .36, -.32, [ca(a + .3), .1, sa(a + .3)])),
      ringOf(6, a => leaf('dusk', at3(a + .8, .16, -.45), at3(a + .8, .42, .98), .3, -.26, [ca(a + .8), .1, sa(a + .8)])),
    ],
    atria: ['base', [0, 2.35, 0], ringOf(9, (a, i) => [L('lily', .014, .01, [0, -.2, 0], at3(a, .2 + i % 2 * .1, .42)), S('honey', .045, ...at3(a, .2 + i % 2 * .1, .45))]), S('glowE', .12, 0, .1, 0)],
    fly: ['base', [0, 2.9, 0], place(moth('coal', 2), 1.5, .2, .3), place(moth('honey', 1.4), -1.2, .5, -.8), place(moth('coal', 2.3), -1.7, .1, .6)],
    ...arm('a', 'base', [1.35, .4, 1.05], .7, 5, .46, .1, .75, -.28, 'vine', bulb(.14)),
    ...arm('b', 'base', [-1.4, .4, 1.0], 2.45, 5, .42, .1, .8, -.3, 'gaunt', thorn(.26, .05)),
    ...arm('c', 'base', [-1.3, .4, -1.1], 3.9, 5, .46, .1, .7, -.24, 'gaunt', thorn(.3, .05)),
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
  { signs: [['pool', 'base', .8, 0, .6, 3.2, LIGHT, .24], ['pool', 'base', -1.3, 0, .3, 2.6, COLD, .3], ['spores', 'heart', 0, .9, 0, 1.2], ['mist', 'base', -1.3, .3, .4, 1, [.2, .3, .28]]] }
);

// Leaves as large as a sail. They turn after the sun and let it run down through their veins into the bulbs at the foot, where it is kept: at
// night one can see how full they are
cb(
  'm_sup', 2.6,
  flat({
    base: [
      '', [0, 0, 0], roots(8, .9, 'oak', .1, .2), bank(.86, .34, 4),
      [0, 2.094, 4.189].map((a, j) => chain(j ? 'vine' : 'gaunt', pts(8, i => {
        const k = i / 7, q = a + k * 5.2, r = .26 * (1 - k) ** 1.3 + .06;
        return [ca(q) * r, .1 + k * 1.5, sa(q) * r, .11 - k * .045];
      }))),
      row(5, i => { const a = i * 2.4, y = .4 + i * .15; return leaf(ca(a) < 0 ? 'wilt' : 'grove2', at3(a, .1, y), at3(a, .5 - i * .03, y + .16), .12, .22); }),
      badge(.6, .66, .6, .18), badge(2.7, .66, .56, .18), badge(4.8, .66, .6, .18),
    ],
    // light that is kept for later
    ...parts(5, i => { const a = i * 1.257 + .4, r = .5; return ['b' + i, ['base', at3(a, r, .36), S('honey', .135, 0, .08, 0, 1, 1.3, 1), ringOf(6, q => L('vine', .014, .01, at3(q, .125, -.02), at3(q, .05, .26))), ringOf(5, q => leaf('grove2', at3(q, .03, .25), at3(q, .17, .33), .045, .2)), L('vine', .034, .022, [0, .25, 0], [ca(a) * -.38, .44, sa(a) * -.38])]]; }),
    head: ['base', [0, 1.58, 0], E('grove', [0, 0, 0], [.16, .14, .16]), S('glowE', .11, 0, .13, 0, 1, .8, 1), ringOf(8, (a, i) => [L('lily', .01, .007, [0, .1, 0], at3(a, .1, .36 + i % 2 * .06)), S('honey', .028, ...at3(a, .1, .38 + i % 2 * .06))])],
    ...parts(7, i => {
      const a = i * 6.283 / 7, c = ca(a), q = sa(a), l = 1.02 + i % 2 * .16, y = i % 2 ? .34 : .1, n = [0, 1, 0], up = (k, w = 0) => [c * l * k - q * w, y * k + .44 * k * (1 - k) + .012, q * l * k + c * w];
      return ['p' + i, [
        'head', [0, .04, 0], leaf(i === 3 || i === 4 ? 'wilt' : i % 2 ? 'grove' : 'grove2', [0, 0, 0], [c * l, y, q * l], .42, .11, n),
        // the veins carry it down
        chain('honey', [.08, .3, .52, .74, .94].map((k, j) => [...up(k), .017 - j * .003])), fine([.26, .44, .62].flatMap(k => pair(s => L('honey', .008, .003, up(k), up(k + .16, s * .24 * (1.1 - k)))))),
        L('vine', .035, .014, [0, -.03, 0], up(.8).map((v, j) => v - (j === 1 ? .05 : 0))),
      ]];
    }),
  }),
  (P, u) => {
    // all of them lean a little towards the sun
    const o = sin(u.t * .5) * .05;
    P.head.rz = nz(u.t * .5, 2) * .05 - .1;
    P.head.rx = nz(u.t * .5, 5) * .05 - .08;
    for (let i = 0; i < 7; i++) {
      const a = i * 6.283 / 7, k = o + nz(u.t * .8, i * 1.7) * .05;
      P['p' + i].rz = ca(a) * k;
      P['p' + i].rx = -sa(a) * k;
    }
    for (let i = 0; i < 5; i++) P['b' + i].s = 1 + max0(sin(u.t * 1.3 - i * 1.257)) ** 2 * .12;
  },
  { signs: [['pool', 'base', 0, 0, .1, 1.9, [1, .72, .24], .3], ['motes', 'head', 0, .3, 0, .5, [1, .8, .35]]] }
);

// A hill full of burrows around a hollow stump. Tusks hold the doors open, and somebody always looks out of one of them
const hatch = s => row(5, i => { const a = s * (.35 + i * .61), c = ca(a), q = sa(a); return leaf(i % 2 ? 'grove' : 'grove2', [c * .64, .02, q * .6], [c * .1, .34 + i % 2 * .06, q * .08 + s * .04], .24, .3); });
const mouse = (x, y, z, ry, k = 1) => {
  const M4 = at(x, y, z, 0, ry, 0, k, k, k), v = new THREE.Vector3(), p = (a, b, c) => v.set(a, b, c).applyMatrix4(M4).toArray();
  return [
    E('rat', p(0, .09, 0), [.17 * k, .1 * k, .09 * k], [0, ry, 0]), E('rat', p(.17, .11, 0), [.085 * k, .065 * k, .06 * k], [0, ry, 0]), S('pink', .02 * k, ...p(.26, .1, 0)),
    pair(s => [S('pink', .036 * k, ...p(.12, .18, s * .055)), { ...S('glowR', .015 * k, ...p(.215, .135, s * .037)), hard: 1 }]),
    chain('pink', [[...p(-.15, .07, 0), .02 * k], [...p(-.28, .05, .04), .014 * k], [...p(-.42, .06, -.03), .006 * k]]),
  ];
};
cb(
  'm_pit', 1.9,
  flat({
    base: [
      '', [0, 0, 0], roots(10, 1.42, 'oak', .14, .28), bank(1.42, .62, 2), E('grove', [0, .3, 0], [1.05, .56, 1.0]),
      // the stump
      ringOf(11, (a, i) => [L(ca(a) < 0 ? 'ashwood' : 'bark', .13, .11, at3(a, .78, .3), at3(a, .68, .86 + hh(i) * .16)), fine(leaf('grove2', at3(a, .78, .7), at3(a + .2, .98, .56), .06))]), C('coal', .62, .62, .08, 0, .5, 0, 0, 0, 0, 20), { ...S('glowE', .24, 0, .52, 0, 1.3, .22, 1.3), hard: 1 }, R('oak', .68, .05, 0, .84, 0, 1.57),
      // round doors with a lamp above each
      [[1.06, .72, .62], [-1.1, .6, 2.6], [.08, 1.26, 1.5]].map(([x, z, a]) => [
        E('grove', [x, .34, z], [.36, .36, .36]), cut(.03, E('grove', [x + ca(a) * .28, .32, z + sa(a) * .28], [.19, .2, .19])), { ...S('coal', .19, x + ca(a) * .1, .32, z + sa(a) * .1), hard: 1 },
        pair(s => chain('bone2', [[x + ca(a) * .27 - sa(a) * s * .26, .02, z + sa(a) * .27 + ca(a) * s * .26, .055], [x + ca(a) * .36 - sa(a) * s * .3, .36, z + sa(a) * .36 + ca(a) * s * .3, .045], [x + ca(a) * .34 - sa(a) * s * .06, .68, z + sa(a) * .34 + ca(a) * s * .06, .008]])), x < -.5 ? head(x + ca(a) * .2, .72, z + sa(a) * .2, a, 1) : lantern([x + ca(a) * .4, .74, z + sa(a) * .4], .12, 'glowE'), L('oak', .02, .014, [x + ca(a) * .2, .6, z + sa(a) * .2], [x + ca(a) * .42, .76, z + sa(a) * .42]),
      ]),
      badge(.0, 1.38, .5, .22), badge(3.2, 1.38, .5, .22), badge(5.2, 1.2, .62, .2), shroom(-.85, .62, -.85, .16, 'mush', .2), shroom(-1.02, .56, -.7, .1, 'mush'), shroom(.95, .62, -.78, .13, 'mushb', -.2), fork([-.72, .8, -.2], [-.5, .85, -.1], .55, .08, 3, 2.2), tuft(.7, .9, -.95), tuft(-.2, .85, -1.1),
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
  { signs: [['pool', 'base', .5, 0, .3, 2.0, [1, .7, .3], .24], ['pool', 'base', -1, 0, .3, 1.5, COLD, .26], ['spores', 'base', 0, 1, 0, 1.4]] }
);
function tuft(x, y, z) { return [grass(x, y, z, 9, .3), flower('lily', [x + .06, y + .24, z], [.2, 1, .1], .1, 6), flower('dusk', [x - .1, y + .2, z + .08], [-.2, 1, .2], .09, 6)]; }
