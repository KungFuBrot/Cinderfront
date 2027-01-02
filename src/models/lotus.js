// The Lotus Fury: what the woods made of a god. Blue skin with bark and moss in it, six arms, and nothing on her that was ever forged: a club of root
// wood, a cudgel, a whip of thorns that grows out of her fist, a wheel of brambles, a shell and a lotus. Five cobras that grow out of her back spread
// their hoods behind her crown, and the crown is the stump of a tree
import { S, L, E, D, R, pair, paint, loft, chain, ca, sa, put, fine, ringOf, place } from '../shapes.js';
import { head, arm, hips, thigh, shin } from '../people.js';
import { biped, PERSON, sin, ss, nz, abs, spike } from './kit.js';
import { leaf, flower, shroom } from './garden.js';
import { patch } from './mutants.js';

const K = 1.5, G = K / 1.06, big = l => put(l, 0, 0, 0, G), SK = 'azure';
// a shoot wound around something: r its radius, w how thick it is
const ring = (r, w, p, rx = 1.57, rz = 0, m = 'vine') => R(m, r, w, ...p, rx, 0, rz, r > .06 ? 20 : 12);
// thorns around a stem that runs along x, from a to b
const thorns = (a, b, n, r, y, z, l = .035, m = 'horn2') => Array.from({ length: n }, (_, i) => {
  const t = i * 2.4, x = a + (b - a) * (i + .5) / n;
  return spike(l * .3, [x, y + ca(t) * r, z + sa(t) * r], [x + l * .4, y + ca(t) * (r + l), z + sa(t) * (r + l)], m);
});
// What she holds points along x, out of her fist at p. A root, torn out with all its knots
const club = ([x, y, z]) => place([
  ...chain('oak', [[x - .17, y - .01, z, .016], [x - .05, y, z, .02], [x + .1, y + .008, z, .023], [x + .24, y - .004, z, .034], [x + .36, y + .012, z, .062], [x + .5, y + .004, z, .084], [x + .61, y - .006, z, .05]]),
  E('bark', [x + .44, y + .05, z + .03], [.085, .05, .055], [0, .3, .2]), E('bark', [x + .5, y - .045, z - .035], [.08, .05, .05], [0, -.3, -.2]), E('oak', [x + .36, y - .03, z + .05], [.05, .035, .035]), E('oak', [x + .57, y + .03, z + .04], [.045, .04, .04]),
  ...thorns(.0 + x + .36, x + .6, 11, .07, y, z, .075, 'drift'), ...fine(chain('vine', Array.from({ length: 10 }, (_, i) => [x - .12 + i * .05, y + ca(i * 1.3) * (.022 + i * .002), z + sa(i * 1.3) * (.022 + i * .002), .0065]))),
  ...chain('bark', [[x - .15, y - .01, z, .013], [x - .22, y - .04, z + .02, .008], [x - .27, y - .03, z + .05, .003]]), L('bark', .009, .003, [x - .15, y - .01, z], [x - .24, y + .03, z - .04]),
  E('moss', [x + .46, y + .085, z - .005], [.06, .018, .045]), shroom(x + .41, y + .085, z + .035, .028, 'mush', .3), leaf('sprig', [x + .3, y + .03, z], [x + .24, y + .1, z + .05], .025), leaf('sprig2', [x + .3, y + .03, z], [x + .33, y + .11, z - .05], .022),
], 0, 0, 0);
// a broken branch: shorter, with the stumps of its twigs
const cudgel = ([x, y, z]) => place([
  ...chain('bark', [[x - .12, y, z, .018], [x + .04, y + .004, z, .022], [x + .18, y - .008, z, .032], [x + .31, y + .006, z, .05], [x + .4, y, z, .056], [x + .46, y + .002, z, .036]]),
  ...[[.16, 1, .3], [.25, -.7, .7], [.31, .2, -1], [.37, .9, .5], [.4, -.8, -.5]].map(([q, a, b]) => L('bark', .019, .012, [x + q, y, z], [x + q + .035, y + a * .085, z + b * .085])), ...[[.16, 1, .3], [.25, -.7, .7], [.31, .2, -1], [.37, .9, .5], [.4, -.8, -.5]].map(([q, a, b]) => S('drift', .0125, x + q + .037, y + a * .088, z + b * .088)),
  S('drift', .034, x + .475, y, z, .4, 1, 1), ...thorns(x + .22, x + .44, 6, .045, y, z, .06, 'horn'), E('moss', [x + .28, y + .045, z], [.07, .012, .03]), ring(.026, .007, [x + .07, y, z], 0, 1.57), ring(.026, .007, [x - .06, y, z], 0, 1.57),
], 0, 0, 0);
const conch = ([x, y, z]) => [
  ...chain('lily', [[x - .06, y + .1, z, .012], [x - .03, y + .07, z, .035], [x + .02, y + .03, z, .058], [x + .08, y - .01, z, .05], [x + .15, y - .03, z, .02]]), E('pink', [x + .06, y + .0, z + .05], [.055, .02, .014]),
  ...fine([0, 1, 2].map(i => spike(.012, [x - .01 + i * .035, y + .09 - i * .028, z], [x + .0 + i * .035, y + .13 - i * .03, z], 'lily'))), place([E('moss', [x + .01, y + .075, z - .01], [.035, .014, .03])], 0, 0, 0),
];
// The whip has grown into her hand: a knot at the grip, and from there on joints of its own
const LASH = 8, LINK = .17;
const grip = ([x, y, z]) => place([
  ...chain('bark', [[x - .13, y, z, .012], [x - .05, y, z, .02], [x + .05, y, z, .022], [x + .09, y, z, .016]]), ...chain('vine', [[x - .1, y + .01, z, .007], [x - .05, y + .05, z + .03, .007], [x + .02, y + .045, z - .03, .006], [x + .05, y - .02, z - .02, .005]]),
  leaf('sprig', [x + .06, y + .01, z], [x + .02, y + .09, z + .03], .026),
], 0, 0, 0);
const lash = i => {
  const a = .03 - i * .0026, b = .03 - (i + 1) * .0026;
  return [
    ...chain('vine', [[0, 0, 0, a], [LINK * .5, .012 * (i % 2 ? 1 : -1), .008, (a + b) / 2], [LINK, 0, 0, b]]), ...thorns(.02, LINK, 3, a * .8, 0, 0, .06 - i * .003), ...fine(chain('sprig', [[0, a, 0, .006], [LINK * .5, 0, a * 1.1, .006], [LINK, -b, 0, .005]])),
    ...(i % 2 ? [leaf('sprig', [LINK * .4, a * .7, 0], [LINK * .7, a + .085, .05], .026), leaf('sprig2', [LINK * .6, -a * .5, 0], [LINK * .95, -a - .05, -.07], .022)] : []),
    ...(i === LASH - 1 ? [flower('rose', [LINK, 0, 0], [1, 0, 0], .05, 6, 1.1, 'glowE'), ...pair(s => spike(.012, [LINK, 0, s * .01], [LINK + .11, .02, s * .05], 'horn'))] : []),
  ];
};
// An arm with bark breaking through the skin at the elbow, and a shoot around it. The wheel turns above a finger, see the joint
const limb = (s, e, w, b = .98) => {
  const at = t => w.map((v, i) => e[i] + (v - e[i]) * t), out = e.map((v, i) => v + [-.04, -.03, s * .03][i]);
  return [
    ...arm(SK, s, e, w, { b }), ring(.046, .0085, e.map(v => v * .36), 1.57, -Math.atan2(e[0], abs(e[1]) || .01)), ring(.036, .008, at(.72), 1.57, 1.1), ring(.034, .007, at(.84), 1.3, 1.1), paint(.9, .02, E('team', e.map(v => v * .55), [.05, .035, .05])), paint(.75, .03, E('moss', at(.35), [.045, .05, .045])),
    place([E('bark', e.map((v, i) => v * .96 + [-.014, -.006, s * .01][i]), [.036, .042, .036]), spike(.014, e, out, 'bark'), spike(.011, at(.16), at(.1).map((v, i) => v + [-.05, .015, s * .045][i]), 'bark'), ...fine(leaf('sprig', at(.72), at(.6).map((v, i) => v + [0, .06, s * .035][i]), .018))], 0, 0, 0),
  ];
};
const petals = (r, y, n, l, m, out) => ringOf(n, a => leaf(m, [ca(a) * r, y, sa(a) * r * 1.15], [ca(a) * (r + out), y - l, sa(a) * (r + out) * 1.15], l * .36, -.12, [ca(a), .2, sa(a)]));
// a cobra that looks over her shoulder. a: how far to the side
const cobra = a => {
  const c = ca(a), n = sa(a), P = (q, x) => [x, .3 + c * q, n * q];
  return [
    ...chain('serpent', [[-.1, .2, n * .08, .045], [...P(.2, -.2), .042], [...P(.38, -.21), .04], [...P(.5, -.17), .036]]), E('serpent', P(.43, -.18), [.035, .1, .088], [a, 0, 0]), E('pale', P(.43, -.155), [.016, .085, .05], [a, 0, 0]),
    paint(.9, .02, E('wasp', P(.45, -.15), [.03, .03, .03])), E('serpent', P(.53, -.12), [.07, .035, .04], [a, 0, -.2]), ...pair(s => ({ ...S('glowE', .011, -.075, P(.545, 0)[1] + n * s * -.02, P(.545, 0)[2] + c * s * .024), hard: 1 })),
    L('gore', .004, .002, P(.52, -.06), [.0, P(.5, 0)[1], P(.5, 0)[2]]),
  ];
};
const UP = [[-.02, .13, .2], [.05, .36, .25]], LOW = [[-.05, -.15, .17], [.15, -.19, .27]], MAIN = [[-.02, -.2, .07], [.17, -.17, .11]];
const side = ([e, w], s) => [[e[0], e[1], e[2] * s], [w[0], w[1], w[2] * s]], past = ([e, w]) => { const d = w.map((v, i) => v - e[i]), l = Math.hypot(...d); return w.map((v, i) => v + d[i] / l * .037); };
const hold = (pose, s, what) => { const [e, w] = side(pose, s); return big([...limb(s, e, w), ...what(past([e, w]))]); };
biped('m_lotus', {
  k: K, wide: .098, aw: .235, ay: .345, hy: .47, far: .95, hold: 1,
  leg: big([...thigh('shroud', { b: 1.2, l: 1.06 }), ring(.094, .009, [0, -.1, 0]), paint(.9, .02, E('team', [0, -.15, 0], [.12, .02, .12]))]),
  // roots instead of anklets: they come out of the calf and run down to the toes
  shin: big([
    ...shin('shroud', { b: 1.1, l: 1.06, boot: SK }), ring(.056, .009, [-.004, -.2, 0]), paint(.8, .03, E('moss', [0, -.16, 0], [.08, .05, .08])),
    place([
      E('bark', [.045, .005, 0], [.028, .044, .04]), ...[[.05, .03], [.02, -.055], [-.05, .02]].map(([x, z]) => chain('bark', [[x * .6, -.03, z * .7, .009], [x * 1.15, -.1, z * 1.1, .012], [x * .95, -.18, z, .01], [x * 1.25, -.235, z * 1.2, .006]])).flat(),
      ...chain('bark', [[.04, -.19, .02, .009], [.075, -.235, .035, .008], [.13, -.262, .03, .004]]), ...fine(leaf('sprig', [-.03, -.1, .05], [-.05, -.04, .1], .02)),
    ], 0, 0, 0),
  ]),
  hip: big([
    ...hips('rose', { b: 1.14, f: 1 }), ...[.07, .088].map((y, i) => R('vine', .135, .012, 0, y, 0, 1.57 + (i ? .09 : -.07))), flower('blossom', [.13, .07, 0], [1, .1, 0], .07, 8, .5),
    ...petals(.1, .055, 9, .2, 'blossom', .1), ...petals(.11, .065, 7, .13, 'rose', .12), ...petals(.115, .07, 6, .25, 'sprig', .07), leaf('team', [.12, .03, 0], [.17, -.34, 0], .05, .05, [1, 0, 0]), leaf('rose', [-.11, .03, 0], [-.17, -.36, 0], .07, -.05, [-1, 0, 0]),
  ]),
  torso: big([
    loft(SK, 'y', [[-.1, .1, -.1, .135, 2.3], [-.02, .088, -.09, .112, 2.2], [.06, .08, -.08, .096, 2.2], [.16, .104, -.094, .118, 2.2], [.24, .112, -.102, .134, 2.3], [.315, .1, -.1, .146, 2.4], [.365, .075, -.09, .12, 2.2], [.405, .05, -.075, .07]]),
    ...pair(s => L(SK, .04, .045, [-.018, .358, s * .05], [-.012, .33, s * .17])), paint(.75, .03, E('moss', [.07, .04, .05], [.05, .05, .05])), paint(.7, .03, E('moss', [.05, .36, -.1], [.06, .03, .06])),
    // wrapped in leaves up to the collar bones, and over them bark that has grown there, split down the middle where the blossom broke through
    loft('rose', 'y', [[.045, .09, -.088, .106, 2.2], [.1, .1, -.095, .113, 2.2], [.18, .122, -.106, .13, 2.3], [.25, .136, -.112, .146, 2.4], [.305, .116, -.108, .148, 2.4], [.318, .1, -.1, .14, 2.4]]),
    ...pair(s => place([
      E('bark', [.11, .235, s * .068], [.05, .068, .062], [0, s * -.35, 0]), E('oak', [.128, .2, s * .062], [.034, .03, .045], [0, s * -.35, 0]), E('bark', [.09, .3, s * .085], [.045, .032, .055], [0, s * -.4, .3]), L('bark', .012, .006, [.13, .29, s * .05], [.085, .37, s * .1]),
      E('moss', [.1, .322, s * .09], [.03, .012, .035]), ...fine([0, 1, 2].map(i => L('coal', .003, .002, [.158 - i * .004, .27 - i * .035, s * (.045 + i * .012)], [.15 - i * .004, .25 - i * .035, s * (.085 + i * .008)]))),
      // shoulders: bracket fungus and splinters
      E('bark', [-.01, .385, s * .165], [.075, .036, .07], [s * .35, 0, 0]), spike(.022, [-.02, .4, s * .18], [-.06, .5, s * .25], 'bark'), spike(.016, [.03, .4, s * .18], [.05, .47, s * .245], 'bark'), shroom(.03, .415, s * .145, .032, s > 0 ? 'mush' : 'mushb', .2), shroom(-.005, .425, s * .13, .022, 'mush', -.2),
    ], 0, 0, 0)), flower('blossom', [.15, .24, 0], [1, .12, 0], .06, 8, .25),
    // a string of seeds and teeth, and the thread of blossoms across the chest
    ring(.082, .01, [.004, .385, 0], 1.3), ...Array.from({ length: 11 }, (_, i) => { const a = (i - 5) * .24, x = ca(a) * .098, z = sa(a) * .125; return i % 2 ? S('oak', .015, x + .03, .345 - ca(a) * .02, z * 1.03) : spike(.011, [x + .018, .35 - ca(a) * .02, z], [x + .05, .305 - ca(a) * .03, z * 1.06], 'bone2'); }),
    ...Array.from({ length: 9 }, (_, i) => { const t = i / 8; return S(i % 2 ? 'blossom' : 'honey', .016, [.1, .135, .17, .18, .178, .16, .14, .125, .11][i], .31 - t * .25, -.11 + t * .21); }), R('vine', .1, .01, -.002, .07, 0, 1.57),
    patch([-.1, .22, 0], [.05, .1, .09]),
    // further shoulders, and the five cobras
    ...pair(s => [E(SK, [-.045, .36, s * .15], [.06, .05, .065]), E(SK, [-.045, .235, s * .13], [.06, .05, .055])]), ...[-.95, -.48, 0, .48, .95].flatMap(cobra),
  ]),
  head: big([
    ...head({ k: 1.13, skin: SK, hair: 'coalhair', cut: 'long', f: 1, jaw: .84, nose: .82, brow: .6, lips: 1.25, iris: 'glowE' }), paint(.7, .02, E('moss', [.06, .0, .07], [.035, .04, .03])),
    // the crown: a hollow stump as high as a tower that grew there, with twigs like antlers and a light in it. And a third eye
    place([
      loft('bark', 'y', [[.115, .1, -.105, .09, 2.2], [.145, .114, -.117, .102, 2.2], [.17, .1, -.1, .09], [.21, .086, -.088, .078], [.25, .066, -.07, .06], [.3, .052, -.056, .048], [.335, .034, -.04, .034]]), S('glowE', .022, -.002, .335, 0, 1, .7, 1),
      ...ringOf(7, a => spike(.014, [ca(a) * .04, .31, sa(a) * .036], [ca(a) * .056, .385 + ca(a * 3) * .03, sa(a) * .05], 'bark')), ...ringOf(9, a => L('oak', .012, .007, [ca(a) * .108, .135, sa(a) * .096], [ca(a + .2) * .066, .27, sa(a + .2) * .06])),
      ...pair(s => [
        ...chain('drift', [[-.01, .17, s * .085, .016], [-.03, .25, s * .15, .013], [-.01, .34, s * .185, .009], [.03, .41, s * .18, .003]]), L('drift', .01, .003, [-.028, .245, s * .147], [.05, .3, s * .19]), L('drift', .008, .002, [-.012, .335, s * .184], [-.07, .41, s * .21]),
        leaf('sprig', [-.01, .34, s * .185], [-.05, .36, s * .25], .024), leaf('sprig2', [-.028, .25, s * .15], [-.08, .24, s * .2], .024),
      ]),
      E('moss', [.03, .165, -.085], [.05, .018, .03]), shroom(-.06, .2, .07, .026, 'mushb', .3), shroom(-.085, .175, .045, .02, 'mush', .2), flower('blossom', [.1, .19, 0], [1, .45, 0], .048, 7, .5),
    ], 0, .012, 0),
    { ...S('glowE', .0085, .121, .118, 0, .5, 1.6, .8), hard: 1 }, ...pair(s => [S('oak', .013, -.01, -.03, s * .1, 1, 1.3, 1), S('moss', .009, -.01, -.015, s * .1)]),
  ]),
  armL: hold(MAIN, -1, grip), armR: hold(MAIN, 1, club),
  extra: {
    ...Object.fromEntries(Array.from({ length: LASH }, (_, i) => ['wh' + i, i ? ['wh' + (i - 1), [LINK, 0, 0], ...place(lash(i), 0, 0, 0)] : ['armL', past(side(MAIN, -1)).map((v, j) => (v + (j ? 0 : .09)) * G), ...place(lash(0), 0, 0, 0)]])),
    upL: ['torso', [-.06, .345 * K, -.2 * K], ...hold(UP, -1, p => flower('blossom', [p[0], p[1] + .05, p[2]], [.3, 1, -.2], .1, 9, .55, 'honey'))],
    upR: ['torso', [-.06, .345 * K, .2 * K], ...hold(UP, 1, () => [])],
    lowL: ['torso', [-.06, .235 * K, -.17 * K], ...hold(LOW, -1, conch)], lowR: ['torso', [-.06, .235 * K, .17 * K], ...hold(LOW, 1, cudgel)],
    // brambles bent to a wheel
    disc: ['upR', [.06 * K, .425 * K, .265 * K], ...big(place([
      ...[0, 3.1416].flatMap(o => chain('vine', Array.from({ length: 15 }, (_, i) => { const a = i / 14 * 6.2832, q = .1 + ca(a * 3.5 + o) * .011; return [ca(a) * q, sa(a * 3.5 + o) * .011, sa(a) * q, .01]; }))),
      ...ringOf(4, a => L('bark', .008, .006, [ca(a) * -.1, 0, sa(a) * -.1], [ca(a + .4) * .1, .004, sa(a + .4) * .1])), ...ringOf(11, a => spike(.014, [ca(a) * .108, 0, sa(a) * .108], [ca(a + .28) * .17, 0, sa(a + .28) * .17], 'horn2')),
      ...ringOf(5, a => leaf('sprig', [ca(a + .3) * .1, .01, sa(a + .3) * .1], [ca(a) * .13, .035, sa(a) * .13], .018)), flower('rose', [0, .005, 0], [0, 1, 0], .04, 6, .4),
    ], 0, 0, 0))],
  },
  anim: (P, u) => {
    // arms never rest: the upper ones sway like weed in water. In a fight the club, the whip and the cudgel take turns, and in her dance they all stand out
    const m = u.mv, e = Math.max(u.engaged || 0, u.a < 1 ? 1 : 0), w = u.dash ? 1 : 0, o = 1 - w, now = u.shots % 3, d = u.a < .44 ? ss(u.a, 0, .1) * (1 - ss(u.a, .18, .42)) : 0, a = now === 0 ? d : 0, b = now === 1 ? d : 0, c = now === 2 ? d : 0,
      s1 = nz(u.t * .8, 1) * .12, s2 = nz(u.t * .8, 4) * .12, thrown = u.G ? ss(u.G[0], .0, .12) * (1 - ss(u.G[0], .3, .7)) : 0;
    P.hip.ry += w * u.t * 13;
    P.hip.y += w * .06;
    P.torso.rz = P.torso.rz * o - e * .06 * o - (a + b + c) * .1;
    P.torso.ry = P.torso.ry * .5 * o + (b - a) * .5 * o + (c * .4);
    P.head.ry += (a - b) * .35 * o;
    P.legL.rz += (e * (1 - m) * .22) * o + w * .35;
    P.shinL.rz -= (e * (1 - m) * .3) * o + w * .7;
    P.legR.rz -= (e * (1 - m) * .2) * o;
    P.shinR.rz -= (e * (1 - m) * .16) * o;
    P.armR.rz = (P.armR.rz * .35 + e * .75 - a * 1.5 + b * .3) * o + w * .25;
    P.armL.rz = (P.armL.rz * .35 + e * .75 - b * 1.5 + a * .3) * o + w * .25;
    P.armR.ry = (-e * .25 + a * .7) * o - w * 1.1;
    P.armL.ry = (e * .25 - b * .7) * o + w * 1.1;
    P.armR.rx = -w * .9 - e * .1;
    P.armL.rx = w * .9 + e * .1;
    P.upR.rx = s1 * o + w * .8;
    P.upL.rx = -s2 * o - w * .8;
    P.upR.rz = s2 * .5 - thrown * 1.1 - m * .15;
    P.upL.rz = s1 * .5 - m * .15;
    P.lowR.rz = (s1 + e * .7 - c * 1.5) * o - m * .2;
    P.lowR.ry = -w * .9 + c * .5;
    P.lowL.rz = (s2 + e * .2) * o - m * .2;
    P.lowL.ry = w * .9;
    // the whip hangs down and curls at the end. A blow runs through it from the grip to the tip, and in the dance it flies around her
    const crack = now === 1 && u.a < .5 ? ss(u.a, 0, .05) * (1 - ss(u.a, .3, .5)) * o : 0, loose = (1 - crack) * o;
    for (let i = 0; i < 8; i++) {
      const p = P['wh' + i], bend = i < 3 ? -.62 + i * .1 : i < 5 ? .04 : .42;
      p.rz = (bend * (1 - m * .25) + sin(u.t * 1.6 - i * .8) * .07 - (i < 1 ? e * .3 : 0)) * loose + sin(5 - u.a * 34 + i * .85) * .34 * crack + sin(u.t * 11 - i) * .06 * w;
      p.ry = nz(u.t * .7, i) * .12 * loose + sin(2 - u.a * 26 + i * .7) * .16 * crack - .13 * w;
    }
    P.disc.ry = u.t * 9;
    P.disc.y = thrown * .2;
    P.disc.s = 1 - thrown * .999;
  },
  opt: { h: 2.05, muzzle: [.9, 1.4, .1], ...PERSON, org: true },
});
