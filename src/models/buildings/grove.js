// The Tree of Life: five roots hold it over a hollow, and in the hollow the World Mammoth grows in a drop of sap. To the right it blooms, to
// the left it is dead, and what is dead feeds what blooms.
import { L, S, E, R, pair, ringOf, chain, fine, ca, sa } from '../../shapes.js';
import { sin, max0, nz } from '../kit.js';
import { crown } from '../plants.js';
import { leaf, flower, shroom, grass, fern, vine, bird, moth, lantern } from '../garden.js';
import { roots, cb, lub } from './mutants.js';

const h = i => { const v = Math.sin(i * 78.233) * 43758.5; return v - Math.floor(v); };
const wood = (m, pts) => chain(m, pts);
// a dead bough that keeps forking
const fork = (p, d, l, r, n, seed) => {
  const e = p.map((v, i) => v + d[i] * l), out = [L('husk', r, r * .62, p, e)];
  if (!n) return out;
  for (const s of [-1, 1]) {
    const a = seed * 2.4 + s * (.5 + h(seed) * .4), q = [d[0] + ca(a) * .55 * s, d[1] * .8 + .25, d[2] + sa(a) * .55 * s], k = Math.hypot(...q);
    out.push(...fork(e, q.map(v => v / k), l * (.62 + h(seed + s) * .2), r * .6, n - 1, seed * 1.7 + s));
  }
  return out;
};
const relic = ([x, y, z], l) => [
  L('vine', .012, .01, [x, y, z], [x, y - l, z]), S('bone', .13, x, y - l - .1, z, 1.05, 1, .9), L('bone', .075, .05, [x + .04, y - l - .14, z + .02], [x + .16, y - l - .2, z + .08]),
  ...pair(q => S('glowR', .03, x + .08, y - l - .08, z + .06 * q + .02)),
];
const crow = (x, y, z, a) => [
  E('coal', [x, y + .08, z], [.13, .08, .07]), S('coal', .055, x + ca(a) * .13, y + .16, z + sa(a) * .13), L('beak', .02, .004, [x + ca(a) * .16, y + .16, z + sa(a) * .16], [x + ca(a) * .26, y + .14, z + sa(a) * .26]),
  leaf('coal', [x - ca(a) * .08, y + .06, z - sa(a) * .08], [x - ca(a) * .3, y + .02, z - sa(a) * .3], .05),
];
const LEGS = [[.35, 1], [1.45, 1], [2.35, 0], [3.55, 0], [5.3, 1]]; // angle, alive

const flat = parts => Object.fromEntries(Object.entries(parts).map(([n, [on, at, ...l]]) => [n, [on, at, ...l.flat(9)]]));

cb(
  'm_tree', 6.6,
  flat({
    base: [
      '', [0, 0, 0], ...roots(9, 2.2, 'oak', .17, .3), { ...S('mossrock', 2.1, 0, -.02, 0, 1, .09, 1), hard: 1 }, S('sprig', 1.5, .75, .02, .2, .9, .1, 1), S('coal', 1.2, -1.05, .03, .1, .9, .09, 1.2),
      ...LEGS.flatMap(([a, live], i) => {
        const c = ca(a), s = sa(a), m = live ? 'oak' : 'drift';
        return [
          ...wood(m, [[c * 2.5, -.1, s * 2.5, .2], [c * 2.2, .35, s * 2.2, .3], [c * 1.85, 1.25, s * 1.85, .27], [c * 1.25, 2.3, s * 1.25, .3], [c * .5, 3.15, s * .5, .4], [0, 3.7, 0, .42]]),
          ...wood(m, [[c * 2.15, .45, s * 2.15, .14], [ca(a + .28) * 2.5, .16, sa(a + .28) * 2.5, .1], [ca(a + .4) * 2.8, -.05, sa(a + .4) * 2.8, .03]]),
          ...wood(m, [[ca(a - .05) * 1.9, 1.0, sa(a - .05) * 1.9, .1], [ca(a + .3) * 1.6, 1.9, sa(a + .3) * 1.6, .08], [ca(a + .25) * .9, 2.9, sa(a + .25) * .9, .06]]),
          ...(live
            ? [vine([[2.3, .3], [2.05, .9], [1.95, 1.4], [1.6, 2.0], [1.3, 2.6]].map(([r, y], j) => [ca(a + (j % 2 - .5) * .3) * r, y, sa(a + (j % 2 - .5) * .3) * r]), .03, .17, 'sprig', 'bloom'), flower('team', [c * 2.1, 1.1, s * 2.1], [c, .7, s], .3, 9)]
            : [...ringOf(3, (q, j) => shroom(c * (2.1 - j * .25) + s * .2, .8 + j * .5, s * (2.1 - j * .25) - c * .2, .13, j % 2 ? 'mush' : 'mushb', .3)), S('team', .13, c * 2.12, 1.15, s * 2.12, 1, 1.4, 1), ...[.6, 1.5].map(y => R('glowR', .27, .018, c * (2.1 - y * .22), y, s * (2.1 - y * .22), 1.57, 0, 0))]),
        ];
      }),
      // the garden and the graveyard
      ...[[1.5, .9], [2.1, -.3], [1.0, 1.7], [.9, -1.5]].flatMap(([x, z], i) => [grass(x, .1, z, 12, .34), fern(x + .3, .08, z - .2, 8, .5), flower(['petal', 'blossom', 'bloom', 'lily'][i], [x - .2, .22, z + .2], [0, 1, 0], .2, 8)]),
      ...[[-1.5, 1.1], [-2.0, .2], [-1.1, 1.9], [-1.3, -1.2]].flatMap(([x, z], i) => [S('bone', .12, x, .16, z), ...[0, 1, 2, 3].map(j => L('bone', .03, .008, [x + .2 + j * .12, .06, z - .1], [x + .24 + j * .12, .4 - j * .05, z + .06])), L('bone', .035, .03, [x - .3, .09, z + .25], [x + .05, .1, z + .4 + i * .02])]),
    ],
    // the drop of sap in which it grows
    sap: ['base', [0, 1.75, 0], S('glowE', .3, 0, 1.0, 0, 1, 1.5, 1), ...ringOf(6, a => wood('honey', [[ca(a) * .5, 1.3, sa(a) * .5, .05], [ca(a + .3) * .34, .7, sa(a + .3) * .34, .035], [0, .1, 0, .012]])), S('honey', .1, 0, .06, 0, 1, 1.4, 1)],
    live: [
      'base', [0, 3.6, 0], ...wood('oak', [[0, 0, 0, .4], [.45, .75, .1, .27], [1.0, 1.3, .3, .17], [1.5, 1.7, .4, .07]]), ...wood('oak', [[.2, .3, 0, .24], [.6, 1.1, -.5, .15], [.95, 1.7, -.9, .06]]), ...wood('oak', [[.1, .4, 0, .26], [.3, 1.3, .2, .18], [.35, 2.1, .2, .07]]),
      crown('sprig', [1.35, 1.75, .5], [1.15, .75, 1.0], 380, 3, .125), crown('leaf', [.95, 1.75, -.85], [.95, .66, .85], 270, 5, .12), crown('blossom', [.45, 2.35, .2], [.95, .62, .85], 300, 7, .115), crown('sprig2', [1.75, 1.2, -.2], [.7, .45, .7], 170, 9, .11), crown('blossom', [1.2, 1.15, 1.3], [.6, .4, .5], 130, 11, .1),
      ...[[1.9, 1.15, .7], [1.3, 1.05, 1.2], [.8, 1.35, -1.3], [1.7, 1.0, -.6], [.6, 1.7, .9], [2.2, 1.2, .1]].map(([x, y, z], i) => lantern([x, y, z], .35 + i % 3 * .16, i % 2 ? 'glowE' : 'glowC')),
      ...ringOf(10, (a, i) => S('honey', .1, 1.25 + ca(a) * .95, 1.2 + (i % 3) * .16, .1 + sa(a) * 1.05)), ...ringOf(5, (a, i) => flower('team', [1.1 + ca(a) * 1.0, 2.15 + (i % 2) * .2, sa(a) * .9], [ca(a) * .4, 1, sa(a) * .4], .24, 9)),
      ...[[.9, .98, .32, .4], [1.35, 1.68, .42, 2.2]].map(([x, y, z]) => R('dry', .16, .05, x, y + .12, z, 1.57)),
    ],
    dead: [
      'base', [0, 3.6, 0], ...wood('drift', [[0, 0, 0, .38], [-.4, .7, .05, .26], [-.85, 1.2, .2, .17]]), ...wood('drift', [[-.1, .3, 0, .24], [-.4, 1.1, -.35, .15]]), ...fork([-.85, 1.2, .2], [-.72, .62, .3], .8, .15, 3, 1.3), ...fork([-.85, 1.15, .2], [-.6, .35, .72], .7, .12, 3, 2.1),
      ...fork([-.4, 1.1, -.35], [-.45, .75, -.48], .85, .14, 3, 3.4), ...fork([-.3, 1.0, 0], [-.2, .97, .1], .85, .13, 3, 4.6),
      relic([-1.25, 1.45, .75], .5), relic([-1.45, 1.6, .3], .8), relic([-.85, 1.7, -.85], .6), relic([-.95, 1.35, .95], .95), crow(-1.4, 1.75, .45, 1.2), crow(-.78, 1.78, -.85, 2.6), ...fine(crow(-.45, 2.0, .1, .5)),
    ],
    fly: ['base', [.9, 3.1, .3], moth('petal', 2.4), ...[[1.3, .5, .4], [-.4, .9, 1.4]].map(([x, y, z], i) => leaf(i ? 'honey' : 'glowC', [x, y, z], [x + .2, y + .1, z + .1], .1)), bird('plume')],
  }),
  (P, u) => {
    const b = lub(u.t * .5), w = u.wk;
    P.live.rz = sin(u.t * .6) * .014 - b * .004;
    P.live.rx = nz(u.t * .4, 3) * .02;
    P.live.s = 1 + b * .008;
    P.dead.rz = sin(u.t * .43 + 1) * .008;
    P.dead.rx = nz(u.t * .9, 7) * .012;
    P.sap.s = .8 + b * .06 + w * .5;
    P.sap.y = -w * .5 + sin(u.t * 1.3) * .04;
    P.sap.ry = u.t * .2;
    P.fly.ry = u.t * .5;
    P.fly.y = sin(u.t * 1.7) * .3 + max0(sin(u.t * .5)) * .4;
  },
  { melt: .55, relief: ['crease', .02], signs: [['pool', 'base', .9, 0, .2, 2.6, [.5, .95, .35], .2], ['pool', 'base', -1.1, 0, .2, 2.2, [.9, .12, .06], .16], ['spores', 'live', 1, 1.2, 0, 1.2]] }
);
