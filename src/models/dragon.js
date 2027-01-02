// The Dragon of Life and Death: one half of it is a forest, the other half is ash. To its left (+z) bark, moss and a wing of leaves, to its
// right a hide like burnt leather with embers under it. A heavy animal: a chest like a barrel, a neck like a trunk. On its back two benches,
// and on them a few monkeys who have decided that this is their dragon
import { S, L, E, M, R, B, C, pair, paint, loft, chain, place, ringOf, cut, ca, sa } from '../shapes.js';
import { def, BEAST, both, sin, abs, kick, swing, nz, alive, max0, twitch } from './kit.js';
import { sail, patch, lay } from './mutants.js';
import { leaf, flower, fern, vine, grass, lantern } from './garden.js';

const hard = l => place([l], 0, 0, 0), // lies on the skin instead of melting into it
  claw = (x, y, z, k = 1) => [-1, 0, 1].map(i => L('horn', .05 * k, .008, [x, y, z + i * .075 * k], [x + .2 * k, y - .08 * k, z + i * .12 * k])),
  // the fingers of a wing, seen from the wrist: the leading edge first
  TIPS = s => [[.16, .06, s * 1.1], [-.36, .03, s * 1.06], [-.78, -.02, s * .74], [-.9, -.1, s * .1]],
  WRIST = s => [.16, .16, s * 1.0];
// a wing of leaves: a thin skin, and on every finger leaves that lie over each other like feathers
const leafy = (from, to, n, w, seed) => Array.from({ length: n }, (_, i) => {
  const t = (i + 1) / n, p = from.map((v, j) => v + (to[j] - v) * t), q = i + seed;
  return leaf(['grove', 'sprig', 'grove', 'sprig2', 'leaf'][q % 5], [p[0] + .05, p[1] + .025, p[2]], [p[0] - .36 - (q % 3) * .06, p[1] + .03 - t * .03, p[2] + .1 + (q % 2) * .07], w, .1);
});
const livingArm = () => [
  ...chain('bark', [[0, 0, 0, .21], [-.1, .1, .52, .135], [...WRIST(1), .1]]), M('bark', .1, .09, .06, [-.02, .06, .1], [-.06, .14, .5]),
  sail('grove', [0, 0, 0], [WRIST(1), [-.74, .06, 1.1], [-.92, .0, .68], [-.8, -.06, .16]], .1),
  hard([
    leafy([.02, .1, .2], [.16, .22, 1.0], 6, .16, 0), leafy([-.34, .05, .16], [-.28, .1, 1.0], 6, .17, 2), leafy([-.62, .01, .2], [-.6, .05, 1.0], 6, .16, 4),
    vine([[.06, .16, .1], [-.02, .24, .34], [-.1, .26, .56], [.04, .3, .8], [.17, .28, .98]], .02, .12, 'sprig', ''), flower('team', [-.1, .25, .52], [0, 1, .1], .2, 9), lantern([-.3, .02, .5], .16, 'glowE'),
  ]),
];
const livingTip = () => [
  sail('grove', [0, 0, 0], TIPS(1), .12), ...TIPS(1).slice(0, 3).map((p, i) => L('bark', .078 - i * .012, .018, [0, 0, 0], p)), ...claw(.02, .02, .0, .9),
  hard([...TIPS(1).slice(0, 3).map((p, i) => leafy([0, .03, .06], p, 6, .15 - i * .012, i * 2)), leafy([-.5, -.02, .06], [-.7, -.02, .5], 3, .13, 1), flower('team', [.03, .1, .03], [0, 1, .2], .17, 8)]),
];
// the other wing: thick burnt leather, torn at the edge, and the heat still glows in its seams
const ember = (pts, r = .012) => chain('glowR', pts.map(p => [...p, r]));
const ashArm = () => [
  ...chain('gaunt', [[0, 0, 0, .21], [-.1, .1, -.52, .135], [...WRIST(-1), .1]]), M('gaunt', .1, .09, .06, [-.02, .06, -.1], [-.06, .14, -.5]),
  sail('shroud', [0, 0, 0], [WRIST(-1), [-.74, .06, -1.1], [-.9, .0, -.8], [-.72, .0, -.6], [-.94, -.02, -.44], [-.8, -.06, -.16]], .1),
  hard([ember([[-.06, .03, -.12], [-.3, .04, -.5], [-.34, .07, -.86]]), ember([[-.1, .02, -.1], [-.52, .01, -.4], [-.66, .03, -.66]], .01), L('horn', .045, .006, [-.1, .18, -.52], [-.2, .42, -.56])]),
];
const ashTip = () => [
  sail('shroud', [0, 0, 0], [[.16, .06, -1.1], [-.14, .04, -.98], [-.36, .03, -1.06], [-.52, .0, -.82], [-.78, -.02, -.74], [-.76, -.05, -.4], [-.9, -.1, -.1]], .16),
  ...TIPS(-1).slice(0, 3).map((p, i) => L('gaunt', .078 - i * .012, .018, [0, 0, 0], p)), ...claw(.02, .02, .0, .9),
  hard([ember([[-.02, .04, -.1], [.0, .05, -.5], [-.08, .05, -.78]]), ember([[-.1, .03, -.08], [-.36, .0, -.4], [-.5, .0, -.6]], .01)]),
];
// A monkey: sits with its legs over the edge of the bench and holds on with one hand. look: hat or none
const ape = (fur, hat) => [
  E(fur, [0, .13, 0], [.085, .12, .09]), E('dogb', [.05, .12, 0], [.05, .085, .06]), E(fur, [.02, .29, 0], [.085, .08, .082]), E('human', [.075, .28, 0], [.045, .05, .055]), E('human', [.105, .262, 0], [.028, .022, .034]),
  ...pair(s => [
    S('coal', .012, .115, .295, s * .022), S('human', .026, .012, .295, s * .085, .6, 1, .6), L(fur, .034, .028, [.03, .05, s * .05], [.13, .05, s * .07]), L(fur, .026, .022, [.13, .05, s * .07], [.14, -.08, s * .07]), L('human', .02, .016, [.14, -.085, s * .07], [.19, -.1, s * .075]),
  ]),
  ...chain(fur, [[-.07, .06, 0, .02], [-.17, .04, .03, .016], [-.22, .13, .05, .014], [-.17, .2, .05, .01]]),
  ...(hat === 1 ? [C('team', .05, .06, .05, .01, .375, 0, 0, 0, .1, 12), R('team', .07, .012, .012, .352, 0, 1.57, 0, 0)] : hat === 2 ? [leaf('sprig2', [-.06, .36, 0], [.12, .4, 0], .07, .2)] : [R('scarf', .05, .02, .01, .215, 0, 1.57, 0, 0)]),
];
// a coconut: fibres, and the three eyes
export const nut = (x, y, z, r) => [S('wood', r, x, y, z, 1.1, 1, 1), ...[0, 1, 2, 3].map(i => R('chest', r * .98, r * .1, x, y, z, 0, i * .785, 0)), ...[0, 1, 2].map(i => S('coal', r * .16, x + r * 1.02, y + ca(i * 2.1) * r * .3, z + sa(i * 2.1) * r * .3))];
const apeArms = (fur, pod) => [
  ...pair(s => [L(fur, .026, .022, [0, 0, s * .08], [.06, -.08, s * .12]), L(fur, .022, .018, [.06, -.08, s * .12], [.14, -.03, s * .08]), S('human', .024, .15, -.022, s * .075)]),
  ...(pod ? nut(.19, .02, .06, .05) : []),
];
// where they sit, seen from the back of the dragon: x, y, z, turn, fur, hat, coconut in the hand
const CREW = [[.02, 0, .15, -.25, 'fur', 1, 1], [.02, 0, -.15, .3, 'dog', 2, 1], [-.5, .0, .02, .1, 'rat', 3, 0]];
const bench = (x, w) => [
  B('wood', .24, .045, w, x, .0, 0), B('wood', .05, .2, w * .96, x - .13, .12, 0, 0, 0, .18), B('dry', .03, .05, w * 1.04, x - .15, .23, 0, 0, 0, .18), B('team', .25, .012, w * .5, x, .03, 0),
  ...pair(s => [L('wood', .022, .022, [x, -.02, s * w * .42], [x + .03, -.2, s * w * .5]), L('wood', .018, .016, [x - .1, .02, s * w * .5], [x - .13, .24, s * w * .5]), L('rope', .016, .016, [x + .02, -.02, s * w * .5], [x + .06, -.4, s * (w * .5 + .2)])]),
];
const bird = (m, r, y, a, k) => place([
  E(m, [0, 0, 0], [.07, .024, .026]), L('beak', .011, .002, [.06, 0, 0], [.105, 0, 0]), leaf(m, [-.05, 0, 0], [-.14, .01, 0], .03, .05), ...pair(s => leaf(m, [.015, .01, s * .015], [-.035, .075, s * .2], .042, .1)),
], ca(a) * r, y, sa(a) * r, k, 0, -a - 1.57, 0);

def(
  'm_drake',
  {
    body: [
      '', [0, .55, 0],
      loft('bark', 'x', [
        [-1.06, .14, -.16, .15], [-.84, .3, -.32, .3], [-.48, .37, -.46, .43], [-.1, .4, -.52, .5], [.28, .46, -.54, .54], [.56, .44, -.46, .46], [.8, .32, -.3, .32], [.96, .18, -.16, .2],
      ]),
      both(loft('bark', 'x', [[.45, .36, -.32, .32], [.76, .34, -.26, .3], [1.0, .28, -.14, .23]])),
      // shoulders, haunches and a belly in folds
      ...pair(s => { const m = s > 0 ? 'bark' : 'gaunt'; return [E(m, [.42, .12, s * .4], [.34, .32, .2]), E(m, [-.56, .0, s * .32], [.32, .32, .18]), M(m, .13, .05, .1, [.5, .36, s * .16], [-.3, .3, s * .24])]; }),
      paint(.9, .14, E('grove', [-.1, .16, .42], [1.2, .44, .36])), paint(1, .1, E('gaunt', [-.05, .05, -.42], [1.2, .6, .36])), patch([-.02, .44, .06], [.42, .12, .2]),
      paint(.85, .1, E('pale', [.1, -.46, .0], [.8, .14, .3])), ...[.56, .36, .16, -.04, -.24, -.44].map(x => cut(.045, L('bark', .012, .012, [x, -.5 + abs(x - .1) * .12, -.26], [x, -.5 + abs(x - .1) * .12, .26]))),
      // the burnt side has cracked open in three places, and it is still warm in there
      ...[[.34, .1, .16], [-.02, -.08, .2], [-.4, .06, .14]].flatMap(([x, y, l]) => [cut(.03, L('gaunt', .02, .012, [x + l, y + .08, -.5], [x - l, y - .1, -.47])), ...ember([[x + l * .8, y + .07, -.485], [x, y, -.52], [x - l * .8, y - .08, -.455]], .014)]),
      ...lay('spine', [.86, .64, -.72, -.9].map((x, i) => L('horn', .07 - i * .006, .008, [x, .34 - (i > 1 ? .08 : 0), -.0], [x - .2, .56 - (i > 1 ? .12 : 0), -.02]))),
      hard([
        fern(.48, .42, .2, 7, .34), fern(-.66, .32, .14, 8, .36), grass(.3, .42, .32, 9, .22), grass(-.34, .36, .3, 8, .2), flower('team', [.56, .42, .16], [0, 1, .5], .18, 9), vine([[.7, .2, .34], [.46, -.1, .55], [.1, -.2, .54], [-.24, -.06, .5], [-.56, -.14, .4]], .024, .13, 'sprig', ''),
      ]),
    ],
    // two benches of driftwood, lashed on with rope
    saddle: ['body', [-.02, .52, 0], ...hard([...bench(.0, .62), ...bench(-.5, .42), L('wood', .02, .02, [.14, .02, -.26], [-.62, .02, -.18]), L('wood', .02, .02, [.14, .02, .26], [-.62, .02, .18]), lantern([-.66, .24, .2], .1, 'glowE'),
      // a basket full of coconuts
      C('rope', .15, .11, .15, -.24, .05, 0, 0, 0, 0, 14), R('dry', .15, .016, -.24, .125, 0, 1.57), ...[[-.3, .05], [-.19, .06], [-.25, -.06], [-.17, -.05]].map(([x, z]) => nut(x, .14, z, .052)), nut(-.24, .21, 0, .05)])],
    ...Object.fromEntries(CREW.flatMap(([x, y, z, a, fur, hat, pod], i) => [
      [`ape${i}`, ['saddle', [x, y + .03, z], ...hard(ape(fur, hat))]], [`paw${i}`, [`ape${i}`, [.02, .2, 0], ...hard(apeArms(fur, pod))]],
    ])),
    neck: [
      'body', [.78, .12, 0], ...chain('bark', [[-.14, -.04, 0, .34], [.16, .08, 0, .275], [.42, .26, 0, .225]]), M('bark', .1, .06, .07, [.0, -.16, .1], [.4, .1, .07]), M('bark', .1, .06, .07, [.0, -.16, -.1], [.4, .1, -.07]),
      paint(.9, .08, E('grove', [.2, .16, .22], [.44, .32, .17])), paint(1, .06, E('gaunt', [.2, .1, -.24], [.46, .36, .17])), paint(.7, .06, E('pale', [.24, -.12, 0], [.34, .14, .12], [0, 0, .5])),
      ...lay('spine', [.04, .26].map((x, i) => L('horn', .055, .008, [x, .28 + x * .5, -.0], [x - .18, .46 + x * .5, -.01]))),
      hard([fern(.14, .32, .08, 6, .24), flower('team', [.26, .41, .08], [-.3, 1, .4], .13, 8), vine([[.0, .1, .29], [.14, -.1, .2], [.28, .06, .2], [.42, .3, .2]], .016, .09, 'sprig', '')]),
    ],
    neck2: [
      'neck', [.42, .26, 0], ...chain('bark', [[0, 0, 0, .225], [.22, .13, 0, .195], [.42, .18, 0, .19]]), paint(.9, .08, E('grove', [.2, .13, .18], [.34, .24, .12])), paint(1, .06, E('gaunt', [.2, .1, -.19], [.36, .28, .13])),
      ...lay('spine', [.1, .28].map(x => L('horn', .045, .007, [x, .2 + x * .4, -.0], [x - .16, .36 + x * .35, -.01]))), hard(fern(.2, .29, .06, 6, .2)),
    ],
    head: [
      'neck2', [.42, .2, 0],
      loft('bark', 'x', [[-.2, .14, -.16, .17], [-.04, .235, -.14, .235], [.14, .21, -.1, .225], [.3, .12, -.07, .165], [.48, .09, -.06, .145], [.62, .095, -.06, .13], [.71, .03, -.045, .08]]),
      ...pair(s => { const m = s > 0 ? 'bark' : 'gaunt'; return [L(m, .055, .04, [.24, .17, s * .12], [.0, .2, s * .17]), E(m, [.02, -.02, s * .18], [.14, .12, .07])]; }),
      paint(.9, .05, E('grove', [.1, .1, .22], [.38, .2, .14])), paint(1, .05, E('gaunt', [.2, .06, -.2], [.56, .26, .17])),
      // one eye looks at what grows, the other at what is over
      cut(.02, E('bark', [.17, .12, .2], [.055, .038, .035])), cut(.02, E('gaunt', [.17, .12, -.2], [.055, .038, .035])), { ...S('glowE', .036, .17, .12, .182), hard: 1 }, { ...S('glowR', .036, .17, .12, -.182), hard: 1 },
      ...pair(s => [cut(.015, E('bark', [.66, .07, s * .06], [.035, .02, .02])), ...[.3, .42, .54, .64].map((x, i) => L('bone2', .02, .003, [x, -.045, s * (.145 - i * .018)], [x + .015, -.13 - (i % 2) * .03, s * (.14 - i * .018)]))]),
      // horns: a bough in leaf, and a horn like coal
      ...lay('horn', chain('bark', [[-.04, .16, .13, .075], [-.22, .32, .23, .058], [-.44, .4, .28, .038], [-.64, .54, .3, .012]])), ...lay('horn', chain('horn', [[-.04, .16, -.13, .08], [-.22, .32, -.23, .062], [-.44, .4, -.28, .04], [-.64, .54, -.3, .01]])),
      hard([leaf('sprig', [-.42, .42, .28], [-.56, .5, .42], .06), leaf('sprig2', [-.24, .34, .24], [-.38, .46, .36], .055), leaf('sprig', [-.6, .52, .3], [-.78, .62, .34], .06), flower('blossom', [-.63, .55, .3], [-.4, 1, 0], .1, 6), flower('team', [-.06, .25, .05], [-.2, 1, .2], .11, 7), fern(-.12, .18, .05, 5, .18, 'fern', 1.9, 4.4)]),
    ],
    jaw: [
      'head', [.04, -.12, 0], loft('bark', 'x', [[-.08, .04, -.08, .17], [.14, .03, -.1, .175], [.38, .02, -.08, .135], [.54, .02, -.055, .1], [.63, .005, -.03, .05]]),
      paint(1, .05, E('gaunt', [.3, -.03, -.14], [.44, .11, .11])), E('pink', [.26, .03, 0], [.22, .02, .07]), ...pair(s => [.3, .44, .56].map((x, i) => L('bone2', .018, .003, [x, .0, s * (.125 - i * .022)], [x + .01, .085, s * (.12 - i * .022)]))),
      hard([.06, .14, .22, .3].map((x, i) => leaf(i % 2 ? 'sprig' : 'sprig2', [x, -.08, .03], [x - .06, -.25 - (i % 2) * .08, .05], .04, .1, [1, 0, 0]))), // a beard of moss
    ],
    wR: ['body', [.34, .32, .36], ...livingArm()], wR2: ['wR', WRIST(1), ...livingTip()],
    wL: ['body', [.34, .32, -.36], ...ashArm()], wL2: ['wL', WRIST(-1), ...ashTip()],
    tail: [
      'body', [-.96, .02, 0], ...chain('bark', [[.16, 0, 0, .27], [-.28, -.04, 0, .195], [-.56, -.04, 0, .15]]), paint(.9, .06, E('grove', [-.2, .07, .17], [.5, .18, .12])), paint(1, .05, E('gaunt', [-.2, .0, -.18], [.5, .22, .13])),
      ...lay('spine', [-.1, -.36].map(x => L('horn', .05, .007, [x, .17, -.0], [x - .17, .33, -.01]))), hard([fern(-.24, .16, .06, 6, .22)]),
    ],
    tail2: [
      'tail', [-.56, -.04, 0], ...chain('bark', [[0, 0, 0, .15], [-.34, .01, 0, .105], [-.62, .05, 0, .075]]), paint(1, .04, E('gaunt', [-.3, .0, -.1], [.42, .16, .08])), ...lay('spine', [-.14, -.4].map(x => L('horn', .036, .005, [x, .1, -.0], [x - .14, .23, -.01]))),
      hard([flower('team', [-.24, .13, .04], [0, 1, .4], .12, 7)]),
    ],
    tail3: [
      'tail2', [-.62, .05, 0], ...chain('bark', [[0, 0, 0, .075], [-.24, .03, 0, .05], [-.46, .03, 0, .025]]),
      // it ends in a fan of leaves on one side and in a club of horn on the other
      hard([...[0, 1, 2].map(i => leaf(['sprig', 'grove', 'sprig2'][i], [-.3 - i * .05, .03, .01], [-.58 - i * .08, .05, .28 - i * .07], .08)), leaf('sprig', [-.42, .03, 0], [-.84, .05, .05], .085), ...[0, 1, 2].map(i => L('horn', .034, .004, [-.26 - i * .08, .03, -.01], [-.44 - i * .09, .04, -.2 + i * .04]))]),
    ],
    ...Object.fromEntries([['f', .46, .95], ['h', -.56, 1.08]].flatMap(([n, x, k]) => [[1, 'bark', 'r'], [-1, 'gaunt', 'l']].map(([s, m, side]) => [n + side, [
      'body', [x, -.24, s * .36], ...chain(m, [[0, 0, 0, .2 * k], [-.14, -.24 * k, s * .09, .15 * k], [.06, -.46 * k, s * .1, .095 * k], [.18, -.5 * k, s * .1, .085 * k]]), M(m, .1, .05, .07, [.04, -.02, s * .04], [-.06, -.26 * k, s * .11]), ...claw(.2, -.5 * k, s * .1, 1.2),
      hard(s > 0 ? grass(-.15, -.2 * k, .16, 6, .14) : []),
    ]]))),
    // they never leave it alone
    flock: ['body', [-.1, 1.15, 0], ...[[1.5, .0, 0], [1.68, .2, .9], [1.42, .34, 2.4], [1.6, .1, 4.3]].map(([r, y, a], i) => bird(i % 2 ? 'lily' : 'plume', r, y, a, 1.25))],
    flock2: ['body', [.1, .75, 0], ...[[2.0, .0, 1.2], [1.85, .24, 3.4], [2.1, .1, 5.2]].map(([r, y, a]) => bird('chitin', r, y, a + 3.1416, 1.1).map(q => q))],
  },
  (P, u) => {
    const p = u.t * (2.2 + u.mv * .6), f = sin(p), g = sin(p - .95), b = swing(u.a, 1.15), d = kick(u.a, .2);
    P.wR.rx = -.16 - f * .42;
    P.wL.rx = .16 + f * .42;
    P.wR2.rx = .12 - g * .5;
    P.wL2.rx = -.12 + g * .5;
    P.wR.ry = .1 * f - u.mv * .14;
    P.wL.ry = -.1 * f + u.mv * .14;
    P.body.y = -f * .1;
    P.body.rz = .1 - u.mv * .14 - b * .05;
    P.neck.rz = .16 - b * .3 + sin(u.t * .7) * .06 - u.mv * .12;
    P.neck2.rz = -.06 - b * .24 + sin(u.t * .7 - .6) * .07 - u.mv * .1;
    P.neck.ry = nz(u.t * .6, 3) * .16 * (1 - b);
    P.neck2.ry = nz(u.t * .7, 5) * .18 * (1 - b);
    P.head.rz = -.22 + b * .5 + u.mv * .12 - d * .1;
    P.head.ry = nz(u.t * .8, 8) * .16 * (1 - b);
    P.jaw.rz = -.1 - max0(sin(u.t * .8)) * .06 - b * .62;
    P.tail.ry = sin(u.t * .9) * .2;
    P.tail2.ry = sin(u.t * .9 - .9) * .3;
    P.tail3.ry = sin(u.t * .9 - 1.8) * .42;
    P.tail.rz = sin(p - .5) * .1 + .06;
    P.tail2.rz = sin(p - 1.2) * .12;
    P.tail3.rz = sin(p - 1.9) * .14;
    P.fl.rz = -.35 - u.mv * .25 + sin(p - .4) * .08;
    P.fr.rz = -.35 - u.mv * .25 + sin(p - .7) * .08;
    P.hl.rz = -.5 - u.mv * .35 + sin(p - .9) * .1;
    P.hr.rz = -.5 - u.mv * .35 + sin(p - 1.2) * .1;
    // the crew: they look around, bob up when a wing beats, and the two in front throw coconuts
    for (const [i, a, q] of [[0, -.25, 0], [1, .3, 1.9], [2, .1, 4.1]]) {
      const j = max0(sin(u.t * 1.9 + q)) * max0(sin(u.t * .53 + q * 2)), h = i < 2 ? swing(u.G ? u.G[i] : 9, .5) : max0(sin(u.t * .7)) * max0(sin(u.t * 9)) * .6;
      P[`ape${i}`].y = max0(-f) * .02 + j * .05;
      P[`ape${i}`].ry = -a + twitch(u.t, 3 + i, 2.1) * .5;
      P[`ape${i}`].rz = -.06 + sin(p - .3) * .05 - h * .25;
      P[`ape${i}`].rx = sin(p * .5 + q) * .08;
      P[`paw${i}`].rz = .15 + sin(u.t * 2.3 + q) * .1 + h * 1.9 + j * .8;
    }
    P.flock.ry = -u.t * .62;
    P.flock.y = sin(u.t * .9) * .14;
    P.flock.rx = sin(u.t * .4) * .14;
    P.flock2.ry = u.t * .48;
    P.flock2.y = sin(u.t * .7 + 2) * .16;
    P.flock2.rx = sin(u.t * .35 + 1) * .12;
    alive(P, u, { breath: 1, k: 2 });
  },
  { h: 2.1, muzzle: [2.3, 1.1, 0], ...BEAST, relief: ['crease', .012] }
);
// What flies from the dragon to somebody else: a coconut, and one of the birds
def('m_nut', { body: ['', [0, 0, 0], ...nut(0, 0, 0, .13)] }, (P, u) => { P.body.rz = -u.t * 11; P.body.rx = u.t * 4; }, { h: .3 });
def(
  'm_bird',
  {
    body: ['', [0, 0, 0], E('blossom', [0, 0, 0], [.17, .07, .075]), E('blossom', [.15, .04, 0], [.07, .06, .055]), L('beak', .028, .004, [.2, .035, 0], [.3, .0, 0]), ...pair(s => S('coal', .012, .18, .06, s * .045)), leaf('lily', [-.12, 0, 0], [-.4, .02, 0], .08, .05)],
    wL: ['body', [.03, .03, -.05], leaf('blossom', [0, 0, 0], [-.1, .02, -.44], .11, .1)], wR: ['body', [.03, .03, .05], leaf('blossom', [0, 0, 0], [-.1, .02, .44], .11, .1)],
  },
  (P, u) => { const f = sin(u.t * 24); P.wL.rx = .3 + f * .8; P.wR.rx = -.3 - f * .8; P.body.y = -f * .04; P.body.rz = u.pitch || 0; },
  { h: .4, flesh: false }
);
