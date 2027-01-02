// The Lotus Fury: a warrior with blue skin and six arms. Two hold swords of bone, the others a discus, a mace, a conch and a lotus, and five cobras
// that grow out of her back spread their hoods behind her crown
import { S, L, E, C, D, M, R, pair, paint, loft, chain, ca, sa, put, fine, ringOf } from '../shapes.js';
import { head, arm, hips, thigh, shin } from '../people.js';
import { biped, PERSON, sin, ss, nz, abs, spike } from './kit.js';
import { leaf, flower } from './garden.js';
import { patch } from './mutants.js';

const K = 1.5, big = l => put(l, 0, 0, 0, K / 1.06), SK = 'azure';
const ring = (r, w, p, rx = 1.57, rz = 0) => R('gold', r, w, ...p, rx, 0, rz, r > .06 ? 20 : 12);
// What she holds points along x, out of her fist at p
const sword = ([x, y, z]) => [
  L('gold', .012, .012, [x - .07, y, z], [x + .07, y, z]), S('gold', .02, x - .08, y, z), E('gold', [x + .075, y, z], [.012, .045, .02]),
  ...chain('bone2', [[x + .08, y, z, .022], [x + .24, y + .01, z, .026], [x + .4, y + .055, z, .024], [x + .54, y + .14, z, .015], [x + .6, y + .22, z, .003]]),
  ...fine([.16, .26, .36].map((q, i) => L('gold', .005, .005, [x + q, y - .024 + i * .012, z], [x + q, y + .03 + i * .016, z]))),
];
const mace = ([x, y, z]) => [
  L('horn', .014, .016, [x - .14, y, z], [x + .26, y, z]), ring(.02, .006, [x + .1, y, z], 0, 1.57), ring(.022, .007, [x + .24, y, z], 0, 1.57), S('gold', .085, x + .33, y, z, 1.1, 1, 1),
  ...ringOf(7, a => E('horn2', [x + .33, y + ca(a) * .07, z + sa(a) * .07], [.075, .024, .024])), spike(.03, [x + .4, y, z], [x + .5, y, z], 'gold'), S('gold', .024, x - .15, y, z),
];
const conch = ([x, y, z]) => [
  ...chain('lily', [[x - .06, y + .1, z, .012], [x - .03, y + .07, z, .035], [x + .02, y + .03, z, .058], [x + .08, y - .01, z, .05], [x + .15, y - .03, z, .02]]), E('pink', [x + .06, y + .0, z + .05], [.055, .02, .014]),
  ...fine([0, 1, 2].map(i => spike(.012, [x - .01 + i * .035, y + .09 - i * .028, z], [x + .0 + i * .035, y + .13 - i * .03, z], 'lily'))),
];
// the discus turns above her finger, see the joint
const limb = (s, e, w, b = .98) => [
  ...arm(SK, s, e, w, { b }), ...[.36].map(t => ring(.046, .0075, e.map(v => v * t), 1.57, -Math.atan2(e[0], abs(e[1]) || .01))), ring(.034, .009, w.map((v, i) => e[i] + (v - e[i]) * .82), 1.57, 1.1),
  paint(.9, .02, E('team', e.map(v => v * .55), [.05, .035, .05])),
];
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
  leg: big([...thigh('shroud', { b: 1.2, l: 1.06 }), ring(.094, .008, [0, -.1, 0]), paint(.9, .02, E('team', [0, -.15, 0], [.12, .02, .12]))]),
  shin: big([...shin('shroud', { b: 1.1, l: 1.06, boot: SK }), ...[-.2, -.222].map(y => ring(.056, .008, [-.004, y, 0])), E('gold', [.045, .005, 0], [.025, .04, .036])]),
  hip: big([
    ...hips('rose', { b: 1.14, f: 1 }), R('gold', .135, .016, 0, .075, 0, 1.57), flower('blossom', [.13, .07, 0], [1, .1, 0], .07, 8, .5),
    ...petals(.1, .055, 9, .2, 'blossom', .1), ...petals(.11, .065, 7, .13, 'rose', .12), leaf('team', [.12, .03, 0], [.17, -.34, 0], .05, .05, [1, 0, 0]), leaf('rose', [-.11, .03, 0], [-.17, -.36, 0], .07, -.05, [-1, 0, 0]),
  ]),
  torso: big([
    loft(SK, 'y', [[-.1, .1, -.1, .135, 2.3], [-.02, .088, -.09, .112, 2.2], [.06, .08, -.08, .096, 2.2], [.16, .104, -.094, .118, 2.2], [.24, .112, -.102, .134, 2.3], [.315, .1, -.1, .146, 2.4], [.365, .075, -.09, .12, 2.2], [.405, .05, -.075, .07]]),
    ...pair(s => [L(SK, .04, .045, [-.018, .358, s * .05], [-.012, .33, s * .17]), L('gold', .014, .014, [.085, .3, s * .085], [.01, .39, s * .1]), L('gold', .012, .012, [-.1, .28, s * .08], [-.03, .385, s * .1])]),
    // wrapped in cloth up to the collar bones, and a breastplate over it with a blossom in the middle
    loft('rose', 'y', [[.045, .09, -.088, .106, 2.2], [.1, .1, -.095, .113, 2.2], [.18, .122, -.106, .13, 2.3], [.25, .136, -.112, .146, 2.4], [.305, .116, -.108, .148, 2.4], [.318, .1, -.1, .14, 2.4]]),
    loft('gold', 'y', [[.165, .12, .05, .09, 2.4], [.19, .142, .05, .125, 2.5], [.25, .158, .05, .142, 2.5], [.29, .14, .05, .135, 2.5], [.305, .11, .05, .11, 2.4]]), flower('blossom', [.155, .235, 0], [1, .12, 0], .055, 8, .25), ...fine([.2, .275].map(y => L('horn', .006, .006, [.15 - Math.abs(y - .24) * .2, y, -.07], [.15 - Math.abs(y - .24) * .2, y, .07]))),
    // necklaces, one of them of teeth, and the thread of blossoms across the chest
    ring(.082, .012, [.004, .385, 0], 1.3), ...Array.from({ length: 11 }, (_, i) => { const a = (i - 5) * .24, x = ca(a) * .098, z = sa(a) * .125; return spike(.011, [x + .018, .35 - ca(a) * .02, z], [x + .05, .305 - ca(a) * .03, z * 1.06], 'bone2'); }),
    ...Array.from({ length: 9 }, (_, i) => { const t = i / 8; return S(i % 2 ? 'blossom' : 'honey', .016, [.1, .135, .158, .168, .165, .155, .14, .125, .11][i], .31 - t * .25, -.11 + t * .21); }), R('gold', .1, .009, -.002, .07, 0, 1.57), 
    patch([-.1, .22, 0], [.05, .1, .09]),
    // further shoulders, and the five cobras
    ...pair(s => [E(SK, [-.045, .36, s * .15], [.06, .05, .065]), E(SK, [-.045, .235, s * .13], [.06, .05, .055])]), ...[-.95, -.48, 0, .48, .95].flatMap(cobra),
  ]),
  head: big([
    ...head({ k: 1.13, skin: SK, hair: 'coalhair', cut: 'long', f: 1, jaw: .84, nose: .82, brow: .6, lips: 1.25, iris: 'glowE' }),
    // a crown like a tower, and a third eye
    ...put([
      loft('gold', 'y', [[.12, .1, -.105, .09, 2.2], [.145, .112, -.115, .1, 2.2], [.16, .1, -.1, .088], [.195, .08, -.083, .073], [.21, .088, -.09, .08], [.25, .06, -.062, .054], [.265, .068, -.068, .061], [.31, .034, -.034, .031], [.35, .01, -.01, .01]]),
      S('gore', .016, .112, .15, 0, .6, 1.2, 1), S('glowE', .014, .0, .365, 0), flower('blossom', [.096, .195, 0], [1, .5, 0], .04, 7, .6), ...[-.7, -.35, .35, .7].map(a => spike(.014, [ca(a) * .1, .15, sa(a) * .09], [ca(a) * .125, .225, sa(a) * .115], 'gold')),
    ], 0, .012, 0, 1.0),
    { ...S('glowE', .0085, .121, .118, 0, .5, 1.6, .8), hard: 1 }, ...pair(s => [R('gold', .022, .005, -.01, -.0, s * .1, 0), S('gold', .012, -.01, -.03, s * .1)]),
  ]),
  armL: hold(MAIN, -1, sword), armR: hold(MAIN, 1, sword),
  extra: {
    upL: ['torso', [-.06, .345 * K, -.2 * K], ...hold(UP, -1, p => flower('blossom', [p[0], p[1] + .05, p[2]], [.3, 1, -.2], .1, 9, .55, 'honey'))],
    upR: ['torso', [-.06, .345 * K, .2 * K], ...hold(UP, 1, () => [])],
    lowL: ['torso', [-.06, .235 * K, -.17 * K], ...hold(LOW, -1, conch)], lowR: ['torso', [-.06, .235 * K, .17 * K], ...hold(LOW, 1, mace)],
    disc: ['upR', [.06 * K, .425 * K, .265 * K], ...big([R('gold', .1, .016, 0, 0, 0, 1.57), R('glowE', .118, .006, 0, 0, 0, 1.57), C('gold', .02, .02, .02, 0, 0, 0), ...ringOf(8, a => L('gold', .006, .005, [0, 0, 0], [ca(a) * .1, 0, sa(a) * .1])), ...ringOf(8, a => spike(.024, [ca(a) * .112, 0, sa(a) * .112], [ca(a + .22) * .16, 0, sa(a + .22) * .16], 'gold'))])],
  },
  anim: (P, u) => {
    // arms never rest: the upper ones sway like weed in water. In a fight one pair after the other strikes, and in her dance they all stand out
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
    P.disc.ry = u.t * 9;
    P.disc.y = thrown * .2;
    P.disc.s = 1 - thrown * .999;
  },
  opt: { h: 2.05, muzzle: [.9, 1.4, .1], ...PERSON, org: true },
});
