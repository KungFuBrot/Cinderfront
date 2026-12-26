// The Tree of Life. It grows out of the skull of the first World Mammoth, and five roots hold it over a hollow in which the next one
// ripens in a drop of sap. Two trunks have wound themselves around each other: the one to the right blooms, the one to the left is dead, and
// what is dead feeds what blooms. The dead rise around it as small cold lights, golden leaves come down on the other side.
import { L, S, E, R, pair, ringOf, chain, fine, ca, sa } from '../../shapes.js';
import { sin, max0, nz } from '../kit.js';
import { crown } from '../plants.js';
import { leaf, flower, shroom, grass, fern, vine, moth, lantern } from '../garden.js';
import { roots, cb, lub, flat, fork, head, relic, crow, hh, COLD } from './mutants.js';

const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat(9), wood = (m, pts) => chain(m, pts);
const LEGS = [[.3, 1], [2.45, 0], [3.5, 0], [4.71, 1], [5.6, 1]]; // angle, alive. Nothing stands in front, there one looks inside
// The two trunks: j 0 alive, 1 dead. k: 0 at the skull, 1 where they part
const twist = (j, k) => { const a = 1.2 + j * 3.1416 + k * 4.4, r = .5 - k * .16; return [ca(a) * r, 3.7 + k * 2.2, sa(a) * r - .15]; };
// A ragged strand that hangs from a dead bough
const rag = (x, y, z, l, s) => wood('wilt', [[x, y, z, .03], [x + .05 * s, y - l * .5, z + .03, .022], [x - .03 * s, y - l, z, .004]]);
// A light that was somebody, and what it draws behind it
const soul = (a, r, y, k = 1) => row(5, i => S('glowC', .05 * k * (1 - i * .19), ca(a + i * .07) * r, y - i * i * .016 * k, sa(a + i * .07) * r));

cb(
  'm_tree', 8.7,
  flat({
    base: [
      '', [0, 0, 0], ...roots(13, 2.45, 'oak', .19, .34), { ...S('mossrock', 2.2, 0, -.02, 0, 1, .09, 1), hard: 1 }, S('grove', 1.5, .85, .02, .2, .9, .1, 1), S('coal', 1.35, -1.05, .03, .1, .9, .09, 1.2),
      ...LEGS.flatMap(([a, live], i) => {
        const c = ca(a), s = sa(a), m = live ? 'oak' : 'ashwood';
        return [
          ...wood(m, [[c * 2.75, -.1, s * 2.75, .2], [c * 2.5, .4, s * 2.5, .33], [c * 2.15, 1.45, s * 2.15, .3], [c * 1.5, 2.6, s * 1.5, .32], [c * .7, 3.5, s * .7, .4], [0, 4.0, 0, .42]]),
          ...wood(m, [[c * 2.4, .5, s * 2.4, .16], [ca(a + .28) * 2.8, .18, sa(a + .28) * 2.8, .11], [ca(a + .42) * 3.1, -.05, sa(a + .42) * 3.1, .03]]),
          ...wood(m, [[ca(a - .05) * 2.2, 1.2, sa(a - .05) * 2.2, .12], [ca(a + .3) * 1.9, 2.2, sa(a + .3) * 1.9, .09], [ca(a + .25) * 1.05, 3.3, sa(a + .25) * 1.05, .06]]),
          ...(live
            ? [vine([[2.6, .3], [2.35, 1.0], [2.25, 1.6], [1.9, 2.3], [1.5, 2.9]].map(([r, y], j) => [ca(a + (j % 2 - .5) * .3) * r, y, sa(a + (j % 2 - .5) * .3) * r]), .03, .19, 'grove', 'rose'), flower('team', [c * 2.4, 1.2, s * 2.4], [c, .7, s], .34, 9)]
            : [...ringOf(3, (q, j) => shroom(c * (2.4 - j * .28) + s * .2, .9 + j * .6, s * (2.4 - j * .28) - c * .2, .14, 'mushb', .3)), flower('team', [c * 2.42, 1.3, s * 2.42], [c, .7, s], .3, 7), ...row(5, j => L('horn2', .05, .004, [c * (2.4 - j * .16), .8 + j * .42, s * (2.4 - j * .16)], [c * (2.8 - j * .16), 1.05 + j * .42, s * (2.8 - j * .16)]))]),
        ];
      }),
      // the skull it grows from: it looks out over the hollow, and its tusks frame the way in
      E('bone2', [0, 3.8, .55], [.95, .82, .78]), E('bone2', [0, 4.35, .3], [.7, .5, .6]), E('bone2', [0, 2.95, 1.18], [.44, .72, .42]), E('bone2', [0, 3.4, 1.05], [.6, .5, .5]), E('moss', [.35, 4.6, .4], [.55, .2, .5]),
      ...pair(s => [
        // heavy brows that slope down to the middle, a deep socket with a light in it, cheekbones
        E('bone2', [s * .45, 3.84, 1.1], [.48, .17, .36], [0, s * -.35, s * .42]), { ...S('coal', .27, s * .46, 3.54, 1.22, 1.15, .8, .7), hard: 1 }, { ...S('glowE', .075, s * .42, 3.53, 1.42, 1.5, .6, .6), hard: 1 }, E('bone2', [s * .66, 3.2, .98], [.2, .17, .34], [0, s * .5, s * -.3]),
        { ...S('coal', .12, s * .13, 3.02, 1.58, .62, 1.9, .5), hard: 1 }, chain('coal', [[s * .2, 4.45, .98, .012], [s * .34, 4.2, 1.16, .016], [s * .3, 4.02, 1.3, .006]]),
        ...wood(s > 0 ? 'horn3' : 'bone2', [[s * .28, 2.95, 1.2, .26], [s * .62, 2.45, 1.6, .25], [s * 1.2, 1.7, 2.1, .22], [s * 1.66, 1.0, 2.6, .17], [s * 1.7, .72, 3.1, .12], [s * 1.4, .95, 3.45, .07], [s * 1.1, 1.4, 3.45, .008]]),
      ]),
      ...row(5, i => L('bone', .05, .008, [-.24 + i * .12, 2.42, 1.42], [-.24 + i * .12, 2.12, 1.46])),
      ...ringOf(7, (a, i) => flower(i % 2 ? 'rose' : 'lily', [.42 + ca(a) * .42, 4.52 + (i % 2) * .08, .7 + sa(a) * .36], [ca(a) * .5, 1, .6 + sa(a) * .4], .17, 7)),
      // the trunks, and the sap that climbs in the furrow between them
      ...[0, 1].flatMap(j => [
        ...wood(j ? 'ashwood' : 'oak', row(8, i => [i]).map(i => [...twist(j, i / 7), .46 - i * .022])), ...fine(wood(j ? 'gaunt' : 'bark', row(8, i => [i]).map(i => { const [x, y, z] = twist(j, i / 7); return [x * 1.75, y + .1, z * 1.75 + .1, .07]; }))),
        ...wood(j ? 'glowC' : 'honey', row(9, i => [i]).map(i => { const a = 2.75 + j * 3.1416 + i / 8 * 4.4, r = .62 - i * .02; return [ca(a) * r, 3.9 + i / 8 * 2.0, sa(a) * r - .15, .04]; })),
      ]),
      // the garden and the graveyard
      ...[[1.6, 1.3], [2.3, -.2], [.9, -1.7]].flatMap(([x, z], i) => [grass(x, .1, z, 12, .36), fern(x + .3, .08, z - .2, 8, .52), flower(['dusk', 'rose', 'lily'][i], [x - .2, .24, z + .2], [0, 1, 0], .22, 8)]),
      ...[[-1.7, 1.3, 1.9], [-2.3, .2, 3], [-1.2, 2.2, 1.6], [-1.4, -1.4, 3.6]].flatMap(([x, z, a], i) => [head(x, .2, z, a, 1 + i % 2 * .5), ...[0, 1, 2, 3].map(j => L('bone', .034, .008, [x + .24 + j * .13, .06, z - .1], [x + .28 + j * .13, .46 - j * .05, z + .06])), grass(x + .3, .06, z + .3, 7, .3, 'wilt')]),
    ],
    // the drop of sap in which it grows
    sap: ['base', [0, 1.9, 0], S('glowE', .32, 0, 1.0, 0, 1, 1.5, 1), ...ringOf(6, a => wood('honey', [[ca(a) * .55, 1.3, sa(a) * .55, .05], [ca(a + .3) * .36, .7, sa(a + .3) * .36, .035], [0, .1, 0, .012]])), S('honey', .1, 0, .06, 0, 1, 1.4, 1)],
    live: [
      'base', [.1, 5.6, -.1], ...wood('oak', [[-.15, -.2, 0, .36], [.5, .6, .1, .28], [1.25, 1.05, .3, .19], [2.05, 1.25, .45, .08]]), ...wood('oak', [[0, 0, 0, .28], [.55, .9, -.6, .18], [1.05, 1.35, -1.15, .07]]), ...wood('oak', [[0, 0, 0, .3], [.35, 1.2, .15, .2], [.5, 2.1, .1, .07]]),
      ...wood('oak', [[.35, .4, .1, .2], [.9, .55, .95, .13], [1.3, .45, 1.6, .05]]),
      crown('grove', [1.95, 1.3, .5], [1.65, .72, 1.4], 520, 3, .145), crown('leaf', [1.35, 1.45, -1.2], [1.4, .66, 1.1], 360, 5, .14), crown('rose', [.95, 2.4, .05], [1.45, .8, 1.25], 460, 7, .135), crown('grove2', [2.7, .9, -.35], [1.0, .46, .95], 210, 9, .125), crown('rose', [1.7, .85, 1.85], [.95, .45, .75], 200, 11, .12),
      crown('honey', [1.0, 2.85, .1], [1.0, .42, .9], 60, 13, .07),
      ...[[2.5, .75, .7], [1.6, .6, 1.5], [.9, 1.0, -1.7], [2.1, .8, -.9], [.8, 1.4, 1.0], [2.9, .8, .1]].map(([x, y, z], i) => lantern([x, y, z], .5 + i % 3 * .28, 'glowE')),
      ...[[1.2, .5, .6], [1.9, .7, -.6], [2.4, .6, .4]].map(([x, y, z], i) => vine([[x, y, z], [x + .06, y - .5, z + .03], [x - .04, y - 1.0 - i * .25, z]], .016, .13, 'grove', 'rose')),
      ...ringOf(6, (a, i) => flower('team', [1.35 + ca(a) * 1.25, 1.85 + (i % 2) * .55, sa(a) * 1.05], [ca(a) * .4, 1, sa(a) * .4], .3, 9)),
    ],
    dead: [
      'base', [-.1, 5.6, -.1], ...wood('ashwood', [[.15, -.2, 0, .35], [-.5, .55, .1, .27], [-1.1, 1.0, .25, .18]]), ...wood('ashwood', [[0, 0, 0, .28], [-.45, 1.0, -.45, .17]]), ...fork([-1.1, 1.0, .25], [-.86, .42, .28], 1.0, .16, 4, 1.3), ...fork([-1.05, 1.0, .22], [-.5, .5, .72], .95, .13, 3, 2.1),
      ...fork([-.45, 1.0, -.45], [-.5, .72, -.48], 1.05, .15, 4, 3.4), ...fork([-.3, .9, 0], [-.2, .97, .1], 1.05, .15, 4, 4.6),
      relic([-1.7, 1.25, .95], .7, 1.2, 1.25), relic([-1.95, 1.4, .4], 1.3, 2.4, 1.1), relic([-1.1, 1.65, -1.05], .8, 4, 1.1), relic([-1.35, 1.2, 1.25], 1.5, 1.5, 1.4), rag(-.9, .85, .35, .9, 1), rag(-1.5, 1.2, .5, 1.1, -1), rag(-.75, 1.4, -.8, .8, 1), rag(-2.0, 1.4, .1, .9, 1),
      crow(-1.8, 1.55, .55, 1.2), crow(-.9, 1.95, -.95, 2.6), crow(-.6, 2.35, .1, .5), ...fine(crow(-2.2, 1.85, .7, 2)),
    ],
    fly: ['base', [1.2, 4.9, .3], moth('honey', 2.6), ...row(9, i => { const a = i * 2.4, r = 1.0 + hh(i) * .9, y = -2.6 + i * .42; return leaf(i % 3 ? 'honey' : 'rose', [ca(a) * r, y, sa(a) * r], [ca(a) * r + .16, y + .08, sa(a) * r + .1], .07); })],
    souls: ['base', [-.35, 2.2, 0], ...row(11, i => soul(i * 2.1, 1.35 + hh(i) * .8, i * .5, .8 + hh(i + 3) * .7))],
  }),
  (P, u) => {
    const b = lub(u.t * .5), w = u.wk;
    P.live.rz = sin(u.t * .6) * .014 - b * .004;
    P.live.rx = nz(u.t * .4, 3) * .02;
    P.live.s = 1 + b * .01;
    P.dead.rz = sin(u.t * .43 + 1) * .008;
    P.dead.rx = nz(u.t * .9, 7) * .012;
    P.sap.s = .8 + b * .06 + w * .5;
    P.sap.y = -w * .5 + sin(u.t * 1.3) * .04;
    P.sap.ry = u.t * .2;
    P.fly.ry = u.t * .35;
    P.fly.y = sin(u.t * .7) * .3;
    P.souls.ry = -u.t * (.3 + w * .5);
    P.souls.y = sin(u.t * .5) * .35 + max0(sin(u.t * .23)) * .4;
    P.souls.s = .95 + sin(u.t * .9) * .05;
  },
  {
    melt: .55, relief: ['crease', .02],
    signs: [
      ['pool', 'base', 1.2, 0, .3, 3.4, [1, .62, .25], .24], ['pool', 'base', -1.5, 0, .3, 3.2, COLD, .34], ['spores', 'live', 1.4, .6, 0, 2.4], ['motes', 'base', 0, 3.8, 0, .9, [1, .8, .35]], ['mist', 'base', -1.4, .4, .4, 1.6, [.18, .3, .28]],
      ['motes', 'base', -1.3, .3, .2, 1.2, [.25, .95, .8]],
    ],
  }
);
