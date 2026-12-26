// Mutants, the second half of the garden: the pitchers, the one who sleeps, the lantern tree, the arbour of old bones, and the thorn
import { C, L, ca, sa, pair, S, ringOf, R, chain, E, M, cut, fine, place } from '../../shapes.js';
import { def, sin, kick, max0, nz, twitch } from '../kit.js';
import { crown } from '../plants.js';
import { leaf, flower, shroom, grass, fern, vine, lantern, moth, bird, tree } from '../garden.js';
import { cb, flat, bank, badge, roots, stones, pads, hh, lub, rib } from './mutants.js';

const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat(9), at3 = (a, r, y) => [ca(a) * r, y, sa(a) * r], LIGHT = [.62, .95, .35];

// Pitcher plants. They fill, they ripen, they drip, and sundew glitters between the ponds
const CUPS = [[-.72, .35, 1.15, .3, 2.7], [.72, .5, .9, .27, .5], [.6, -.7, 1.45, .33, 5.4], [-.65, -.75, .95, .25, 3.9]];
// a cup with a rolled lip, nectar in it, and a leaf as a lid. r: radius, h: height
const cup = (r, h, m = 'sprig', lip = 'bloom', nectar = 'glowG') => [
  chain(m, [[0, 0, 0, r * .42], [0, h * .3, 0, r * .8], [0, h * .62, 0, r * .92], [0, h * .92, 0, r * .8]]), cut(.02, E(m, [0, h, 0], [r * .74, h * .3, r * .74])),
  { ...R(lip, r * .84, r * .17, 0, h * .97, 0, 1.57), hard: 1 }, { ...S(nectar, r * .7, 0, h * .84, 0, 1, .28, 1), hard: 1 }, ringOf(5, a => L(lip, r * .04, r * .03, [ca(a) * r * .5, h * .12, sa(a) * r * .5], [ca(a) * r * .95, h * .8, sa(a) * r * .95])),
  leaf(lip, [-r * .7, h * 1.02, 0], [r * .55, h * 1.02 + r * 1.35, 0], r * .72, .3, [-1, 1, 0]), leaf('sprig2', [-r * .72, h, 0], [r * .4, h + r * 1.15, 0], r * .5, .3, [-1, 1, 0]),
];
cb(
  'm_aci', 2.7,
  flat({
    base: [
      '', [0, 0, 0], roots(9, 1.4, 'oak', .13, .22), bank(1.36, .36, 3),
      [[1.05, .1, .36], [-.35, 1.12, .42], [-1.15, -.2, .3]].map(([x, z, r]) => [cut(.05, E('sprig', [x, .3, z], [r, .14, r])), C('glowG', r * .9, r * .9, .05, x, .27, z, 0, 0, 0, 18), stones(8, r * 1.02, x, z, .1), pads([[x + r * .35, z + r * .2, r * .3], [x - r * .3, z - r * .35, r * .36]], .31)]),
      row(12, i => { const a = i * 2.4 + .4, r = .5 + (i % 4) * .22, p = at3(a, r, .3), q = at3(a, r + .1, .62 + hh(i) * .2); return [L('sprig2', .016, .01, p, q), ringOf(6, b => [L('bloom', .007, .005, q, [q[0] + ca(b) * .11, q[1] + .06, q[2] + sa(b) * .11]), S('honey', .018, q[0] + ca(b) * .12, q[1] + .065, q[2] + sa(b) * .12)])]; }),
      badge(1.15, 1.26, .5, .22), badge(2.9, 1.28, .5, .2), badge(5.8, 1.26, .5, .2),
    ],
    // the great one in the middle
    sac: ['base', [0, .3, 0], cup(.56, 1.3, 'sprig', 'petal', 'glowG'), ringOf(6, a => leaf('sprig2', at3(a, .16, .05), at3(a, .92, .28), .19, .3))],
    ...Object.fromEntries(CUPS.flatMap(([x, z, h, r, a], i) => [
      ['k' + i, ['base', [x, .28, z], chain('vine', [[0, 0, 0, .07], [ca(a) * .14, h * .4, sa(a) * .14, .055], [ca(a) * .08, h * .72, sa(a) * .08, .05]]), leaf('sprig', [0, .1, 0], [ca(a + 2) * .5, .3, sa(a + 2) * .5], .14, .3), leaf('sprig2', [ca(a) * .1, h * .35, sa(a) * .1], [ca(a - 2) * .42, h * .5, sa(a - 2) * .42], .11, .3)]],
      ['g' + i, ['k' + i, [ca(a) * .08, h * .72, sa(a) * .08], cup(r * .82, r * 1.9, i % 2 ? 'sprig2' : 'sprig', i % 2 ? 'blossom' : 'bloom')]],
    ])),
  }),
  (P, u) => {
    P.sac.s = 1 + sin(u.t * 1.2) * .02 + u.wk * max0(sin(u.t * 3)) * .05;
    P.sac.rz = nz(u.t * .5, 4) * .05;
    for (let i = 0; i < 4; i++) {
      P['k' + i].rz = nz(u.t * .7, i * 3) * .12;
      P['k' + i].rx = nz(u.t * .6, i * 5 + 1) * .12;
      P['g' + i].s = 1 + sin(u.t * 1.5 + i * 1.7) * .04 + u.wk * .06 * sin(u.t * 5 + i);
      P['g' + i].rz = nz(u.t * .9, i + 7) * .14;
    }
  },
  { signs: [['drip', 'g0', .2, .4, .1], ['drip', 'g2', .2, .45, -.12], ['pool', 'base', 0, 0, .5, 2.7, [.6, 1, .3], .34], ['bubble', 'base', -.35, .32, 1.12, .3], ['bubble', 'base', 1.05, .32, .1, .25], ['spores', 'sac', 0, 1.2, 0, .6]] }
);

// Somebody lay down here a long time ago, and the wood grew over him. He breathes, and now and then he dreams
cb(
  'm_den', 3,
  flat({
    base: [
      '', [0, 0, 0], roots(9, 1.42, 'oak', .13, .24), bank(1.4, .3, 5), E('sprig', [0, .5, -.45], [1.12, .86, .92]), E('moss', [.1, .8, -.6], [.8, .62, .62]), E('fur', [0, .36, .1], [.95, .5, .7]),
      // paws
      pair(s => [E('fur', [s * .72, .2, .92], [.27, .2, .4]), [-.12, 0, .12].map(q => E('fur', [s * .72 + q, .14, 1.26], [.075, .09, .12]))]),
      tree([.35, 1.3, -.75], 1.15, [.12, -.05], 'sprig', 110, 3), tree([-.45, 1.25, -.6], .85, [-.15, .05], 'blossom', 90, 5), shroom(.75, 1.16, -.25, .14, 'mush', .3), shroom(.9, 1.02, -.4, .09, 'mush'), shroom(-.85, 1.08, -.2, .1, 'mushb', -.3),
      grass(0, 1.32, -.2, 11, .26), fern(-.1, 1.34, -.35, 8, .4), fern(.75, 1.05, -.8, 7, .36), flower('lily', [.2, 1.45, -.1], [.1, 1, .3], .13, 7), flower('petal', [-.25, 1.42, -.15], [-.2, 1, .3], .11, 6),
      vine([[-1.05, .3, .1], [-.95, .85, -.1], [-.55, 1.26, -.1], [0, 1.4, -.05], [.55, 1.27, -.05], [.95, .85, -.05], [1.05, .3, .15]], .025, .14, 'sprig', 'team'),
    ],
    skull: [
      'base', [0, .74, .42], E('fur', [0, .1, .05], [.5, .42, .46]), E('bearb', [0, -.06, .46], [.27, .22, .3]), E('moss', [0, .4, -.02], [.42, .14, .36]), { ...S('coal', .075, 0, .03, .76, 1.3, .8, .8), hard: 1 },
      // eyes closed, brows of moss, ears that listen
      pair(s => [{ ...R('coal', .085, .016, s * .235, .13, .43, 0, s * .45, 0), hard: 1 }, E('fur', [s * .235, .18, .4], [.12, .07, .08]), leaf('fur', [s * .4, .3, -.05], [s * .82, .46, -.12], .15, .25, [0, .4, 1]), leaf('dogb', [s * .41, .31, -.02], [s * .74, .43, -.08], .09, .25, [0, .4, 1])]),
      // antlers with leaves on them
      pair(s => [
        chain('oak', [[s * .2, .42, -.1, .07], [s * .5, .8, -.2, .055], [s * .62, 1.25, -.12, .04], [s * .5, 1.68, .02, .012]]), chain('oak', [[s * .5, .8, -.2, .045], [s * .88, 1.0, -.1, .035], [s * 1.05, 1.32, .02, .01]]), chain('oak', [[s * .62, 1.25, -.12, .034], [s * .9, 1.5, -.2, .01]]),
        crown('sprig', [s * .55, 1.6, 0], [.26, .16, .24], 26, 4 + s, .1), crown('blossom', [s * 1.04, 1.32, .02], [.2, .14, .2], 20, 8 + s, .09), lantern([s * .88, 1.0, -.1], .22, 'glowE'),
      ]),
      flower('team', [0, .5, .18], [0, 1, .4], .2, 9),
    ],
    jaw: ['base', [0, .6, .5], E('dogb', [0, -.06, .22], [.24, .1, .28])],
    ml: ['base', [-.72, .62, -.3], E('sprig', [0, 0, 0], [.42, .5, .6])], mr: ['base', [.72, .62, -.3], E('sprig', [0, 0, 0], [.42, .5, .6])],
    fly: ['base', [.1, 1.5, .5], place(bird('plume', 'honey'), .1, .1, .1, 1.7), place(moth('petal', 1.3), -.9, .5, .4)],
  }),
  (P, u) => {
    const b = sin(u.t * .9) * .5 + .5, k = u.wk * max0(sin(u.t * 3));
    P.ml.s = P.mr.s = 1 + b * .07 + k * .06;
    P.skull.y = b * .03 + u.wk * .1;
    P.skull.rx = .05 - b * .04 - u.wk * .12;
    P.skull.ry = sin(u.t * .23) * .08 + u.wk * sin(u.t * .8) * .15;
    P.jaw.y = P.skull.y;
    P.jaw.rx = .03 + max0(sin(u.t * .9)) * .05 + u.wk * .14;
    P.jaw.ry = P.skull.ry;
    P.fly.y = Math.abs(sin(u.t * 6)) * .03 * (sin(u.t * .5) > 0 ? 1 : 0);
    P.fly.ry = twitch(u.t, 2, 2.4) * .8;
  },
  { signs: [['pool', 'base', 0, 0, .9, 2.2, LIGHT, .22], ['steam', 'skull', 0, 0, .85, .2], ['spores', 'base', 0, 1.6, -.5, 1.4]] }
);

// The lantern tree: whoever has wings hatches in the lamps, and birds keep them company
const LAMPS = [[1.05, 1.95, .55, .26], [-1.05, 2.1, .4, .29], [.25, 1.75, 1.05, .24], [-.55, 2.2, -.85, .26], [.9, 2.35, -.65, .25]];
const wing = (s, m) => [leaf(m, [0, 0, s * .02], [.14, .2, s * .46], .19, .1, [-1, .6, 0]), leaf(m === 'petal' ? 'blossom' : 'honey', [-.02, 0, s * .02], [-.2, .1, s * .3], .13, .1, [-1, .6, 0])];
cb(
  'm_nest', 3.7,
  flat({
    base: [
      '', [0, 0, 0], roots(10, 1.4, 'oak', .15, .3), bank(1.3, .3, 6),
      [0, 1.571, 3.142, 4.712].map((a, j) => chain(j % 2 ? 'bark' : 'oak', row(8, i => [i]).map(i => { const k = i / 7, q = a + k * 3.4, r = .42 * (1 - k) ** 1.5 + .1; return [ca(q) * r + k * k * .15, .1 + k * 2.5, sa(q) * r, .19 - k * .1]; }))),
      LAMPS.map(([x, y, z], i) => [rib([[.1, 1.25 + i * .2, 0, .11], [x * .45, y - .1 + i * .02, z * .45, .085], [x * .85, y + .16, z * .85, .06], [x, y + .12, z, .045], [x * 1.18, y + .3, z * 1.18, .008]]), crown(i % 2 ? 'sprig' : 'fern', [x * .92, y + .42, z * .92], [.55, .27, .55], 62, i * 3, .11), fine(fern(x * .4, y - .02, z * .4, 5, .2))]),
      crown('sprig', [.15, 3.0, 0], [.95, .5, .92], 170, 1, .125), crown('blossom', [.3, 3.3, .2], [.7, .34, .7], 110, 7, .11), crown('sprig2', [-.35, 2.95, -.25], [.6, .36, .6], 70, 9, .11),
      R('dry', .24, .07, .62, 2.72, .38, 1.57), S('lily', .07, .57, 2.74, .36, 1, 1.25, 1), S('lily', .07, .68, 2.74, .43, 1, 1.25, 1),
      vine([[.42, .15, .1], [.3, .7, .38], [-.12, 1.1, .4], [-.36, 1.5, .05], [-.1, 1.95, -.28], [.25, 2.3, -.1]], .024, .15, 'sprig', 'team'), badge(.9, 1.12, .5, .22), badge(3.0, 1.12, .5, .22), shroom(-.4, .9, .32, .12, 'mush', -.4), shroom(-.42, 1.12, .24, .09, 'mush', -.4),
    ],
    ...Object.fromEntries(LAMPS.map(([x, y, z, r], i) => {
      const c = -.24 - r * 1.2;
      return ['c' + i, ['base', [x, y + .1, z], L('vine', .018, .014, [0, 0, 0], [0, -.24, 0]), { ...S(['honey', 'jelly', 'petal'][i % 3], r, 0, c, 0, 1, 1.25, 1), hard: 1 }, ringOf(6, a => leaf('sprig', at3(a, r * .1, c + r * 1.28), at3(a, r * 1.12, c + r * .35), r * .42, .25)), ringOf(6, a => L('vine', .012, .012, at3(a, r * .75, c + r), at3(a, r * .4, c - r * 1.15))), S('sprig2', r * .3, 0, c - r * 1.25, 0, 1, .7, 1), L('honey', .014, .006, [0, c - r * 1.3, 0], [0, c - r * 2.1, 0])]];
    })),
    ...Object.fromEntries([[.2, 3.45, .5, 0], [-.6, 3.05, .75, 1]].flatMap(([x, y, z, i]) => [
      ['b' + i, ['base', [x, y, z], E('fur', [0, .1, 0], [.17, .075, .07]), E('fur', [.17, .13, 0], [.065, .06, .06]), pair(s => [L('coal', .008, .004, [.2, .17, s * .025], [.33, .3, s * .1]), { ...S('coal', .016, .22, .14, s * .035), hard: 1 }])]],
      ['l' + i, ['b' + i, [0, .13, -.04], wing(-1, i ? 'honey' : 'petal')]], ['q' + i, ['b' + i, [0, .13, .04], wing(1, i ? 'honey' : 'petal')]],
    ])),
  }),
  (P, u) => {
    for (let i = 0; i < 5; i++) {
      P['c' + i].rz = nz(u.t * .9, i * 4) * .14;
      P['c' + i].rx = nz(u.t * .8, i * 3 + 2) * .14 + u.wk * twitch(u.t, i, .5) * .08;
      P['c' + i].s = 1 + sin(u.t * 2 + i) * .02;
    }
    for (const i of [0, 1]) { // they circle around the crown, settle, and open and close their wings
      const c = ((u.t + i * 3.1) % 7) / 3.4, up = c < 1 || u.wk > .5 ? 1 : 0, f = up ? sin(u.t * 11) * .75 : -.5 + sin(u.t * 1.4) * .4;
      P['l' + i].rx = f;
      P['q' + i].rx = -f;
      P['b' + i].y = c < 1 ? sin(c * 3.14) * .5 : 0;
      P['b' + i].x = c < 1 ? sin(c * 6.28) * .45 : 0;
      P['b' + i].ry = i * 2 + .8 + (c < 1 ? c * 6.28 : 0);
    }
  },
  { signs: [['pool', 'base', 0, 0, .4, 2.4, [1, .85, .45], .3], ['spores', 'base', .1, 2.4, 0, 1.6], ['motes', 'base', 0, 1, 0, 1.2, [1, .85, .4]]] }
);

// An arbour out of the ribs of something very old. Wisteria hangs from it, and a guardian with a wreath watches who comes in
const bloomDown = (x, y, z, l, m) => row(4, i => S(m, .085 - i * .016, x, y - .06 - i * l / 4, z, 1, 1.25, 1));
cb(
  'm_bone', 3.2,
  flat({
    base: [
      '', [0, 0, 0], roots(9, 1.42, 'oak', .13, .22), bank(1.42, .3, 8), bank(.75, .42, 12, -.4, 0),
      chain('bone2', [[-1.55, .75, 0, .09], [-1.2, 1.75, 0, .12], [-.6, 2.35, 0, .14], [.1, 2.35, 0, .13], [.6, 1.95, 0, .11]]),
      [[-1.32, 1.5], [-.95, 2.12], [-.5, 2.42], [0, 2.44], [.42, 2.2]].map(([x, y], i) => [crown(i % 2 ? 'sprig' : 'fern', [x, y + .06, 0], [.42, .22, .5], 46, i * 5, .11), crown('petal', [x, y + .14, i % 2 ? .16 : -.16], [.3, .15, .34], 30, i * 7 + 2, .09)]),
      [[-1.1, 1.75, .5], [-.7, 2.15, -.55], [-.35, 2.2, .75], [.02, 2.2, -.7], [.35, 2.0, .55], [-.9, 1.95, -.7], [-.1, 2.25, .4], [-.55, 2.25, .35]].map(([x, y, z], i) => bloomDown(x, y, z, .5 + hh(i) * .25, i % 3 ? 'petal' : 'lily')),
      badge(1.35, 1.3, .5, .22), badge(4.9, 1.3, .5, .22), shroom(-1.35, .4, .7, .15, 'mush', -.2), shroom(-1.15, .36, .9, .1, 'mushb'),
    ],
    // a seed that has slept here for ever
    sac: ['base', [-.42, .86, 0], S('honey', .3, 0, .1, 0, 1.2, 1, 1), S('glowE', .16, .05, .2, 0), ringOf(7, a => leaf('sprig', at3(a, .2, -.16), at3(a, .62, .16), .2, .2)), ringOf(6, a => leaf('lily', at3(a + .4, .16, -.08), at3(a + .4, .44, .32), .17, -.1, [ca(a + .4), .2, sa(a + .4)]))],
    ...Object.fromEntries([-1, 1].map(s => [
      s < 0 ? 'rl' : 'rr',
      ['base', [0, 2.1, 0], [[-1.25, 1.55, .75], [-.72, 2.15, 1.05], [-.2, 2.3, 1.12], [.28, 2.12, 1.0]].map(([x, y, w], i) => [
        rib([[x, y - 2.1, s * .1, .1], [x - .04, y - 2.05, s * w * .62, .085], [x - .02, y - 2.45, s * w * 1.05, .075], [x + .04, -1.25, s * w * 1.12, .065], [x + .1, -1.9, s * w * .92, .04]], 'bone2'),
        vine([[x + .04, -1.75, s * w * 1.0], [x + .12, -1.3, s * w * 1.18], [x - .1, -.8, s * w * 1.12], [x + .06, y - 2.4, s * w * 1.08], [x, y - 2.1, s * w * .7]], .02, .13, 'sprig', i % 2 ? 'team' : 'blossom'),
      ])],
    ])),
    skull: [
      'base', [.86, 1.12, 0], E('mossrock', [.1, .1, 0], [.42, .4, .38]), E('mossrock', [.48, -.1, 0], [.36, .24, .25]), E('moss', [.02, .42, 0], [.34, .12, .32]), E('mossrock', [0, -.55, 0], [.34, .6, .32]),
      pair(s => [cut(.03, E('mossrock', [.4, .14, s * .23], [.1, .07, .08])), { ...S('glowE', .042, .385, .14, s * .22), hard: 1 }, rib([[-.05, .34, s * .26, .1], [-.32, .52, s * .5, .08], [-.38, .22, s * .7, .06], [-.14, .06, s * .72, .014]], 'horn3'), R('moss', .1, .022, -.2, .46, s * .39, .6, s * .8, 0)]),
      ringOf(9, (a, i) => flower(['blossom', 'lily', 'team'][i % 3], [.08 + ca(a) * .3, .47, sa(a) * .3], [ca(a) * .6, 1, sa(a) * .6], .11, 6)), grass(-.2, .4, 0, 7, .2),
    ],
    jaw: ['base', [.86, .92, 0], E('mossrock', [.46, -.08, 0], [.28, .1, .19])],
    fly: ['base', [0, 1.2, 0], place(moth('lily', 1.3), .9, .9, .9), place(moth('petal', 1.5), -1.3, .4, -.8)],
  }),
  (P, u) => {
    const b = sin(u.t * .8);
    P.rl.rx = -.01 - b * .012 - u.wk * .03;
    P.rr.rx = .01 + b * .012 + u.wk * .03;
    P.sac.s = 1 + lub(u.t * .5) * .08 + u.wk * .15;
    P.skull.ry = sin(u.t * .3) * .1 + u.wk * twitch(u.t, 4, 3) * .15;
    P.jaw.ry = P.skull.ry;
    P.jaw.rz = -.03 - u.wk * (.1 + sin(u.t * 3) * .05);
    P.fly.ry = u.t * .4;
    P.fly.y = sin(u.t * 1.6) * .25;
  },
  { signs: [['pool', 'base', -.3, 0, .5, 2.5, [.8, .8, .6], .3], ['spores', 'base', -.4, 1.6, 0, 1.4], ['motes', 'sac', 0, .2, 0, .5, [1, .85, .4]]] }
);

// A blossom on a neck of green, and in the blossom sits a thorn that has never missed
cb(
  'm_tur', 2.5,
  flat({
    base: [
      '', [0, 0, 0], roots(8, .92, 'oak', .1, .2), bank(.8, .3, 10), ringOf(6, a => leaf(a > 3 ? 'sprig' : 'sprig2', at3(a, .15, .25), at3(a, .85, .42), .2, .3)), ringOf(5, a => rib([[...at3(a + .4, .45, .2), .05], [...at3(a + .4, .62, .5), .035], [...at3(a + .4, .56, .78), .004]], 'horn3')), badge(.8, .72, .5, .19), badge(3.6, .72, .5, .19),
    ],
    aim: ['base', [0, .35, 0], M('sprig', .15, .03, .13, [0, 0, 0], [-.22, .5, 0]), pair(s => leaf('sprig2', [-.1, .2, 0], [-.05, .42, s * .5], .13, .3))],
    s1: ['aim', [-.22, .5, 0], M('sprig', .13, .03, .11, [0, 0, 0], [-.12, .48, 0]), pair(s => leaf('sprig', [-.05, .22, 0], [-.3, .42, s * .42], .11, .3)), rib([[-.08, .2, 0, .04], [-.26, .3, 0, .025], [-.34, .44, 0, .004]], 'horn3')],
    s2: ['s1', [-.12, .48, 0], M('sprig', .11, .03, .1, [0, 0, 0], [.14, .44, 0]), pair(s => leaf('sprig2', [.02, .2, 0], [-.18, .4, s * .32], .09, .3)), rib([[-.06, .24, 0, .035], [-.2, .38, 0, .02], [-.22, .52, 0, .004]], 'horn3')],
    head: [
      's2', [.14, .44, 0], E('sprig', [.02, .03, 0], [.16, .15, .15]), ringOf(7, a => leaf('bloom', [.08, .04 + sa(a) * .08, ca(a) * .08], [.34, .05 + sa(a) * .5, ca(a) * .5], .2, -.18, [1, 0, 0])), ringOf(7, a => leaf('team', [.1, .04 + sa(a + .45) * .06, ca(a + .45) * .06], [.4, .05 + sa(a + .45) * .32, ca(a + .45) * .32], .13, -.16, [1, 0, 0])),
      S('glowE', .11, .16, .04, 0), rib([[.18, .05, 0, .075], [.48, .03, 0, .055], [.74, -.08, 0, .032], [.88, -.24, 0, .004]], 'horn'), ringOf(5, a => [L('lily', .01, .008, [.16, .04, 0], [.42, .05 + sa(a) * .15, ca(a) * .15]), S('honey', .026, .44, .05 + sa(a) * .16, ca(a) * .16)]), ringOf(5, a => leaf('sprig', [-.02, .04, 0], [-.16, .04 + sa(a) * .3, ca(a) * .3], .09, .1, [-1, 0, 0])),
    ],
  }),
  (P, u) => {
    const f = kick(u.a, .4), w = u.a < .12 ? 0 : f, t = u.t;
    P.aim.ry = u.a < 4 ? -u.aim : sin(t * .35) * 1.5;
    // it leans back while it waits, then the whole neck snaps forward
    P.aim.rz = -w * .5 + sin(t * 1.1) * .05;
    P.s1.rz = -w * .55 + sin(t * 1.1 - .7) * .07;
    P.s2.rz = -w * .4 + sin(t * 1.1 - 1.4) * .09;
    P.head.rz = w * .75 + sin(t * 1.1 - 2.1) * .1;
    P.s1.rx = sin(t * .7) * .07;
    P.s2.rx = sin(t * .7 - .8) * .09;
    P.head.s = 1 + max0(sin(t * 1.8)) * .04 + f * .16;
  },
  { muzzle: [.75, 1.75, 0], signs: [['drip', 'head', .88, -.24, 0], ['pool', 'base', 0, 0, 0, 1.4, LIGHT, .2]] }
);

def(
  'm_pod',
  {
    base: [
      '', [0, 0, 0],
      ...ringOf(6, (a, i) => [L('vine', .06, .015, [ca(a) * .2, .16, sa(a) * .2], [ca(a + .3) * (.6 + (i % 2) * .12), 0, sa(a + .3) * .6])]),
    ],
    // a seed as large as a calf, half wrapped in leaves; whoever grows in it shines through
    sac: [
      'base', [0, .34, 0], S('sprig2', .35, 0, .06, 0, 1, 1.35, 1), S('honey', .2, .2, .12, .1, 1, 1.3, 1), S('honey', .17, -.14, .2, -.2, 1, 1.2, 1),
      ...ringOf(5, (a, i) => leaf(i % 2 ? 'sprig' : 'fern', [ca(a) * .16, -.3, sa(a) * .16], [ca(a) * .4, .42, sa(a) * .4], .22, -.24, [ca(a), .1, sa(a)])),
      leaf('team', [.02, .5, 0], [.3, .78, .12], .1, .2), leaf('team', [-.02, .5, 0], [-.26, .82, -.1], .1, .2),
    ],
  },
  (P, u) => {
    const b = sin(u.t * 3.1) * .5 + sin(u.t * 6.2) * .3;
    P.sac.s = 1 + b * .06;
    P.sac.rx = nz(u.t, 3) * .16;
    P.sac.rz = nz(u.t, 8) * .16;
  },
  { h: 1 }
);
