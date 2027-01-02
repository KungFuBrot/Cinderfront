// The Survivors: units, bolted together from what the others left behind
import { L, B, S, R, pair, C, D, fine, loft, T, X, chain, put, place, paint, E, ringOf, ca, sa, cut, M } from '../shapes.js';
import { leaf } from './garden.js';
import { thigh, shin, hips, jacket, collar, head, sleeve, arm } from '../people.js';
import {
  biped, spike, sin, swing, PERSON, abs, kick, skull, quad, paw, def, both, ribs, bristles, orb, optic, pace, alive, BEAST, hose, twitch,
  pod, threshHull, bags, tread, wash, PRESS, nz, wield, ready, max0, reach, raise, hug, ss
} from './kit.js';

// People, and whatever they found: robot steel, mutant bone, planks, rope. No two pieces were made for each other.
const strap = (y, z0, z1, r = .016) => L('leather', r, r, [.125, y, z0], [-.1, y + .12, z1]);
const plank = (m, w, h, x, y, z, rx = 0, ry = 0, rz = 0) => [
  B(m, .025, h, w, x, y, z, rx, ry, rz),
  ...[-1, 1].flatMap(a => [-1, 1].map(b => S('iron', .012, x + .014, y + a * h * .38, z + b * w * .36))),
];
const laces = [-.15, -.19].map(y => R('rope', .055, .007, -.004, y, 0, 1.57)),
  person = o => ({
    leg: thigh(o.legs || 'denim', { patch: 'cloth', ...o }), shin: [...shin(o.legs || 'denim', o), ...(o.laces === 0 ? [] : laces)],
    hip: [...hips(o.legs || 'denim', o), R('leather', .128, .015, 0, .055, 0, 1.57, 0, 0), B('iron', .02, .035, .04, .108, .055, 0)],
  });
// Wasteland tailoring: whatever bends is worn, whatever is round becomes armour
const goggles = (y = .15, m = 'glowO') => [
  R('leather', .096, .0085, -.012, y, 0, 1.5),
  ...pair(s => [
    C('brass', .026, .028, .026, .078, y + .002, s * .034, 0, s * -.25, 1.4, 14), R('tyre', .026, .006, .089, y + .003, s * .037, 0, 1.57 - s * .25),
    S(m, .021, .086, y + .003, s * .036, .5, 1, 1),
  ]),
  L('leather', .006, .006, [.09, y, -.014], [.09, y, .014]),
];
const cape = (m, pts) => loft(m, 'y', pts); // cloth that hangs down the back
const tails = (m, l = .33, w = 1) => cape(m, [
  [-l, -.06, -.21, .205 * w, 2.6], [-l * .6, -.035, -.178, .19 * w, 2.6], [-.05, -.01, -.138, .176, 2.5], [.03, .0, -.124, .166, 2.5],
  [.07, .0, -.112, .15, 2.4],
]);
// shoulder pads: half a tyre, a football pad, a hubcap. s: side, k: size
const tyrePad = (s, k = 1) => put(
  [
    D('tyre', .1, 1.5, .022, 0, 0, 0, s * .42, 0, 0, 1.12, 1, 1),
    ...[.45, .8, 1.15].map(a => put([R('tyre', .102 * sa(a), .011, 0, .102 * ca(a), 0, 1.57)], 0, 0, 0, 1, s * .42)),
    ...ringOf(9, a => put([S('tyre', .02, ca(a) * .1, .035, sa(a) * .092, 1, 1.5, 1)], 0, 0, 0, 1, s * .42)),
    ...[-1, 1].map(q => S('brass', .011, q * .05, .083, s * .06)),
  ],
  0, -.012, s * .012, k
);
const sportPad = (s, m = 'paint', k = 1) => put(
  [
    D(m, .098, 1.45, .014, 0, 0, 0, s * .45, 0, 0, 1.15, 1, 1.02), D('team', .104, .62, .01, 0, 0, 0, s * .45, 0, 0, 1.12, 1, .5),
    R('leather', .098, .008, 0, .008, s * .006, 1.57 + s * .45), D(m, .086, 1.3, .012, 0, -.05, s * .03, s * .75, 0, 0, 1.12, 1, 1),
  ],
  0, -.008, s * .012, k
);
const hubcap = (s, k = 1) => put(
  [
    D('steel', .115, 1.05, .012, 0, -.03, 0, 0, 0, 0, 1, .95, 1), R('steel', .1, .011, 0, .024, 0, 1.57),
    ...ringOf(7, a => E('char', [ca(a) * .062, .062, sa(a) * .062], [.012, .008, .012])), S('brass', .024, 0, .078, 0, 1, .6, 1),
  ],
  0, .01, s * .02, k, s * .5
);
const kneePad = (m, l = 1) => [
  E(m, [.058, -.24 * l, 0], [.034, .06, .054]), R('leather', .068, .007, .002, -.235 * l, 0, 1.57), E('tyre', [.084, -.24 * l, 0], [.014, .032, .03]),
];
// brass from the shoulder to the hip
const bandolier = (n = 9, s = 1) => [
  chain('leather', [[-.05, .4, s * .12, .017], [.1, .355, s * .085, .017], [.146, .24, s * .0, .017], [.138, .12, s * -.085, .017], [.04, .06, s * -.15, .016]]),
  ...Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), y = .345 - t * .215, z = s * (.075 - t * .15);
    return [
      L('brass', .0085, .0085, [.137 + sin(t * 3.14) * .02, y - .012, z - s * .012], [.147 + sin(t * 3.14) * .02, y + .02, z + s * .014]),
      S('copper', .008, .149 + sin(t * 3.14) * .02, y + .026, z + s * .019),
    ];
  }),
].flat(9);
const bandana = [
  loft('scarf', 'y', [
    [.265, .158, .11, .012], [.31, .165, .05, .06], [.36, .148, -.09, .108], [.41, .118, -.122, .112], [.452, .088, -.104, .092], [.472, .055, -.075, .06],
  ]),
  E('scarf', [-.13, .41, .02], [.032, .024, .028]), L('scarf', .018, .006, [-.135, .4, .02], [-.18, .31, .04]),
  L('scarf', .017, .005, [-.135, .4, .01], [-.17, .3, -.025]),
];
// a road sign with a dent in it. Looks along +x
const roadSign = (r, x, y, z, m = 'signr') => [
  C('steel', r, r, .012, x, y, z, 0, 0, 1.57, 24), C(m, r * .94, r * .94, .012, x + .005, y, z, 0, 0, 1.57, 24),
  X('paint', [x + .012, y, z], [.001, r * .14, r * .62], .003), ...pair(q => S('iron', .009, x + .014, y + q * r * .72, z)),
];
// One trade, several people: everybody has their own face, hair and coat
const mechanic = (id, look, coat, hat) => biped(id, {
  k: 1.02, wide: .092, ...person({ f: look.f, legs: 'canvas' }),
  hip: [
    ...person({ legs: 'canvas' }).hip, tails(coat, .24, .92), X('leather', [.07, -.02, .135], [.035, .045, .016], .014),
    X('leather', [.09, -.01, -.12], [.03, .035, .014], .014), L('steel', .011, .009, [.02, .03, -.165], [-.02, -.12, -.2]),
    R('steel', .02, .007, -.024, -.14, -.204, 0, 0, 0),
  ],
  torso: [
    ...jacket(coat, look), ...collar(coat), ...bandana, strap(.12, .12, -.12), strap(.12, -.12, .12),
    // everything he owns, in one sack
    loft('tarp', 'y', [
      [.03, -.11, -.2, .06, 2.4], [.08, -.09, -.29, .13, 2.5], [.2, -.09, -.325, .155, 2.5], [.32, -.09, -.31, .15, 2.4], [.4, -.1, -.25, .11, 2.2],
      [.43, -.13, -.2, .05],
    ]),
    X('leather', [-.2, .37, 0], [.07, .012, .1], .016, [0, 0, .25]), ...pair(s => L('leather', .011, .011, [-.29, .36, s * .06], [-.325, .12, s * .07])),
    X('leather', [-.32, .2, 0], [.012, .055, .07], .016), S('brass', .01, -.35, .22, 0),
    loft(
      'wool', 'y', [[-.19, .05, -.05, .05], [-.175, .066, -.066, .066], [.175, .066, -.066, .066], [.19, .05, -.05, .05]], [-.215, .475, 0],
      [1.57, 0, 0]
    ),
    ...pair(s => R('leather', .069, .009, -.215, .475, s * .1)),
    // kettle, frying pan, and the shovel for everything else
    S('copper', .058, -.25, .12, .185, 1, .95, .9), C('copper', .026, .034, .02, -.25, .18, .185), R('iron', .042, .006, -.25, .175, .185),
    L('copper', .016, .008, [-.21, .13, .19], [-.155, .165, .2]),
    D('iron', .13, .62, .01, -.27, .27, -.08, -1.57, 0, 0, 1, 1, 1), L('iron', .012, .01, [-.27, .34, -.17], [-.27, .53, -.17]),
    L('wood', .014, .014, [-.17, .02, -.165], [-.24, .74, -.13]), D('steel', .075, 1.2, .01, -.245, .73, -.13, 0, 0, .1, .8, 1.5, .4),
  ],
  head: [...head(look), ...hat],
  armL: [...sleeve(coat, -1, [.0, -.18, -.035], [.2, -.2, .02], { hand: 'glove' }), ...sportPad(-1, 'sign', .92)],
  armR: [
    // the hand is gone. What grows there now used to dig for the machines
    ...sleeve(coat, 1, [-.01, -.15, .03], [.08, -.16, .02], { bare: 1 }), R('leather', .05, .013, .065, -.157, .02, 0, 1.57),
    L('steel', .046, .04, [.09, -.155, .015], [.25, -.14, 0]), ...[.12, .17, .22].map(x => R('brass', .046, .007, x, -.15, .008, 0, 1.57)),
    S('gun', .052, .275, -.138, 0), R('hazard', .046, .012, .3, -.133, 0, 0, 1.57),
    ...ringOf(3, a => chain('steel', [
      [.3, -.133 + sa(a) * .03, ca(a) * .03, .02], [.38, -.12 + sa(a) * .075, ca(a) * .075, .018], [.5, -.095 + sa(a) * .02, ca(a) * .02, .004],
    ])),
    L('rope', .009, .009, [0, .05, .05], [.28, -.09, .04]),
  ],
  anim: (P, u) => {
    if (u.wk) {
      P.armR.rz = -.2 + sin(u.t * 9) * .7;
      P.armL.rz = -.3;
      P.torso.rz = -.25 + sin(u.t * 9) * .1;
    }
    P.armR.rz += swing(u.a, .4) * 1.2;
    hug(P, u);
  },
  opt: { h: 1.3, ...PERSON },
});
const beanie = m => [
  loft(m, 'y', [[.118, .072, -.115, .078], [.15, .078, -.118, .082], [.19, .055, -.1, .068], [.215, .01, -.055, .03]]),
  R(m, .083, .014, -.018, .13, 0, 1.5),
];
// leather cap with flaps, from before there was no more petrol
const flyer = [
  loft('leather', 'y', [
    [.02, -.02, -.1, .076], [.07, .0, -.12, .088], [.118, .066, -.122, .089], [.15, .078, -.122, .087], [.19, .055, -.102, .07], [.212, .01, -.055, .03],
  ]),
  cut(.02, X('leather', [.13, .05, 0], [.09, .05, .1], .02)), ...pair(s => L('leather', .02, .012, [-.012, .05, s * .082], [.005, -.03, s * .07])),
  L('leather', .009, .009, [-.02, .21, 0], [.05, .195, 0]),
];
mechanic('s_worker', { hair: 'chest', beard: 1, nose: 1.05, jaw: 1.05, b: 1.04 }, 'olive', [...flyer, ...goggles(.158)]);
// A machine gun, put together from whatever could take the heat: the housing of a pump, a stove pipe with holes in it, and a drum of rivets
const mg = [
  loft('gun', 'x', [[-.1, -.115, -.21, .02, 4], [-.07, -.105, -.225, .03, 4], [.02, -.11, -.2, .03, 4], [.08, -.115, -.18, .028, 4]]),
  loft('plate', 'x', [[.06, -.1, -.2, .03, 5], [.09, -.085, -.215, .044, 5], [.43, -.085, -.21, .044, 5], [.47, -.1, -.19, .034, 5]]),
  loft('hazard', 'x', [[.14, -.12, -.17, .046, 5], [.15, -.118, -.172, .047, 5], [.27, -.118, -.172, .047, 5], [.28, -.12, -.17, .046, 5]]),
  C('steel', .046, .046, .2, .56, -.145, 0, 0, 0, 1.57, 14), ...[.5, .56, .62].map(x => R('char', .046, .009, x, -.145, 0, 0, 1.57)),
  L('gun', .023, .023, [.64, -.145, 0], [.76, -.145, 0]), C('char', .036, .041, .085, .745, -.145, 0, 0, 0, 1.57, 12), ...[.72, .765].map(x => R('gun', .039, .007, x, -.145, 0, 0, 1.57)),
  // the drum hangs on the left, the belt runs over the top of it
  C('rust', .088, .088, .075, .27, -.29, .012, 1.57, 0, 0, 20), R('steel', .08, .009, .27, -.29, .052), R('steel', .08, .009, .27, -.29, -.028), S('brass', .02, .27, -.29, .055),
  ...[0, 1, 2, 3, 4].map(i => C('brass', .0095, .0095, .05, .2 - ca(i * .5) * .03 + i * .012, -.235 + i * .02, .052, 1.57, 0, 0, 8)),
  // a door handle to carry it by, and a sight that glows
  L('iron', .011, .011, [.16, -.09, 0], [.18, -.035, 0]), L('iron', .011, .011, [.36, -.09, 0], [.34, -.035, 0]), L('leather', .017, .017, [.17, -.032, 0], [.35, -.032, 0]),
  B('gun', .03, .035, .02, .42, -.065, 0), S('glowO', .011, .435, -.055, 0, .5, 1, 1),
  L('leather', .02, .017, [.5, -.185, 0], [.49, -.25, 0]), R('team', .046, .011, .455, -.145, 0, 0, 1.57), L('scarf', .012, .004, [.6, -.185, .01], [.58, -.29, .03]),
];
const scavenger = (id, look, coat, hat) => biped(id, {
  k: 1.06, wide: .092, leg: [...person(look).leg, ...kneePad('steel')],
  shin: [...shin('denim', look), ...laces, L('leather', .062, .058, [-.008, -.06, 0], [-.006, -.13, 0]), R('leather', .06, .007, -.008, -.085, 0, 1.57)],
  hip: [
    ...person(look).hip, tails(coat, .3), ...[-.1, .02].map(z => X('leather', [.112 - abs(z) * .3, -.005, z], [.012, .03, .02], .01)),
    ...pair(s => X('leather', [-.03, -.02, s * .145], [.035, .04, .012], .014)),
  ],
  torso: [
    ...jacket(coat, look), ...collar(coat, .08, .028), ...bandana, ...bandolier(9), ...put(roadSign(.115, .142, .22, 0), 0, 0, 0, 1, 0, 3.14),
    loft(
      'cloth', 'y', [[-.18, .055, -.055, .055], [-.17, .066, -.066, .066], [.17, .066, -.066, .066], [.18, .055, -.055, .055]],
      [-.19, .4, 0], [1.57, 0, 0]
    ),
    ...pair(s => [R('rope', .07, .009, -.19, .4, s * .1), L('leather', .012, .012, [-.17, .42, s * .1], [.09, .38, s * .1])]),
    // a star cut out of a tin
    ...ringOf(5, a => L('steel', .013, .002, [.14, .295, -.085], [.142, .295 + ca(a) * .036, -.085 + sa(a) * .036])),
  ],
  head: [...head(look), ...hat],
  armL: [...sleeve(coat, -1, [.1, -.2, .04], [.3, -.15, .2], { b: 1.0 }), ...tyrePad(-1), R('leather', .052, .012, .16, -.18, .09, 0, .7)],
  armR: [...sleeve(coat, 1, [-.06, -.19, .06], [.1, -.145, -.05], { b: 1.0 }), ...sportPad(1, 'paint', .9), ...wield(mg)],
  hold: 1,
  anim: (P, u) => {
    ready(P, u);
    if (u.a < .34) P.armR.x -= .035 * (1 - (u.a / .082) % 1); // it kicks with every one of the four rounds
  },
  opt: { muzzle: [.62, 1.11, .26], h: 1.4, ...PERSON },
});
scavenger(
  's_gun', { f: 1, hair: 'redhair', cut: 'braid', jaw: .84, nose: .8, brow: .55, lips: 1.25, b: .95 }, 'leather',
  [R('scarf', .099, .013, -.018, .118, 0, 0, 1.5), ...goggles(.158, 'glassy')]
);
// Big people behind a mask. Whoever stands that close to the fire needs a boiler plate in front of the belly
const brace = [
    ...thigh('denim', { b: 1.28, l: 1.3 }), ...put(kneePad('rust'), 0, 0, 0, 1.3), R('leather', .102, .012, 0, -.1, 0, 1.57),
    X('leather', [.0, -.12, .098], [.04, .05, .01], .014),
  ],
  braceB = [
    ...shin('denim', { b: 1.28, l: 1.3 }), loft('steel', 'y', [[-.24, .085, .03, .05], [-.16, .092, .02, .062], [-.05, .085, .02, .06], [.0, .07, .03, .04]]),
    ...[-.07, -.17].map(y => R('leather', .082, .011, -.004, y, 0, 1.57)),
  ];
const boiler = (id, look, coat, skinny) => biped(id, {
  k: 1.32, wide: .098, aw: .29, ay: .36, far: .82, hy: .455, leg: brace, shin: braceB,
  hip: [
    ...hips('denim', { b: 1.32 }), X('leather', [.15, -.13, 0], [.004, .17, .05], .012, [0, 0, .06]),
    R('leather', .17, .02, 0, .065, 0, 1.57), C('brass', .045, .045, .02, .175, .065, 0, 0, 0, 1.57, 18),
    ...pair(s => X('leather', [.07, .0, s * .17], [.045, .05, .015], .016)),
  ],
  torso: [
    ...put(jacket(coat, { plain: 1, f: look.f, b: look.f ? 1 : 1.06 }), 0, 0, 0, 1.24),
    loft('steel', 'y', [
      [.06, .165, .1, .1, 2.6], [.09, .195, .1, .145, 2.6], [.2, .225, .1, .175, 2.4], [.33, .215, .1, .175, 2.4], [.42, .175, .08, .14, 2.4], [.445, .14, .08, .1],
    ]),
    ...[[.1, .13], [.2, .16], [.32, .16], [.41, .125]].flatMap(([y, z]) => pair(s => S('brass', .013, .2 - abs(y - .24) * .1, y, s * z * .82))),
    C('gun', .05, .055, .03, .222, .25, 0, 0, 0, 1.57, 18), C('glowO', .036, .036, .034, .226, .25, 0, 0, 0, 1.57, 18), // you can see how hot it is
    ...[-.02, 0, .02].map(y => L('gun', .005, .005, [.245, .25 + y, -.036], [.245, .25 + y, .036])),
    ...[.075, .43].map(y => X('rust', [y < .2 ? .16 : .13, y, 0], [.035, .008, y < .2 ? .1 : .08], .012)),
    ...pair(s => [
      chain('leather', [[.17, .42, s * .11, .018], [.06, .515, s * .13, .02], [-.1, .5, s * .13, .02], [-.17, .36, s * .11, .018]]),
      C(s > 0 ? 'rust' : 'teal', .1, .1, .4, -.26, .28, s * .115, 0, 0, 0, 18), S(s > 0 ? 'rust' : 'teal', .1, -.26, .48, s * .115, 1, .7, 1),
      S(s > 0 ? 'rust' : 'teal', .1, -.26, .08, s * .115, 1, .5, 1), C('brass', .03, .04, .07, -.26, .57, s * .115),
      R('brass', .034, .009, -.26, .61, s * .115, 1.57), ...[.17, .39].map(y => R('steel', .103, .011, -.26, y, s * .115, 1.57)),
    ]),
    chain('char', [[-.26, .6, .115, .02], [-.16, .66, .22, .02], [.0, .58, .32, .02], [.08, .44, .32, .02]]),
  ].flat(9),
  head: [
    ...head(look),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = .75 + i * .27;
      return { ...L('redhair', .021, .005, [ca(a) * .085, .1 + sa(a) * .1, 0], [ca(a + .12) * .15, .1 + sa(a + .12) * .19, (i % 2 - .5) * .012]), hard: 1 };
    }),
    // welding mask: a dome of old iron, a slit of dark glass, and two filters that whistle
    ...put(
      [
        D('iron', .105, 1.42, .01, 0, 0, 0, 0, 0, -1.57, 1.16, 1.08, .95), loft('gun', 'y', [[-.012, .118, .06, .06, 3], [.03, .124, .06, .068, 3], [.036, .118, .06, .064, 3]]),
        loft('glassy', 'y', [[-.004, .124, .08, .05, 3], [.012, .128, .08, .056, 3], [.026, .126, .08, .054, 3]]), C('gun', .032, .038, .04, .1, -.062, 0, 0, 0, -1.25, 14),
        ...pair(s => [
          C('copper', .032, .032, .05, .085, -.068, s * .062, 0, s * -.75, -1.45, 16), C('char', .026, .026, .008, .107, -.071, s * .083, 0, s * -.75, -1.45, 16),
          S('brass', .013, -.004, .02, s * .1),
        ]),
        R('leather', .1, .009, -.012, .02, 0, 1.57), R('leather', .1, .009, -.012, .0, 0, .5),
      ],
      .012, .085, 0, 1.18
    ),
  ],
  armL: [
    ...arm('human', -1, [.02, -.25, -.05], [.22, -.33, .03], { b: skinny, hand: 'glove' }), ...hubcap(-1, 1.18),
    L('leather', .062, .06, [.12, -.29, -.01], [.2, -.325, .02]), ...[.13, .19].map(x => R('brass', .062, .006, x, -.295 - (x - .13) * .5, 0, 0, 1.2)),
  ],
  armR: [
    ...arm('human', 1, [-.04, -.25, .05], [.16, -.33, .01], { b: skinny, hand: 'glove' }), ...tyrePad(1, 1.3),
    ...[-.5, .1, .7].map(a => spike(.02, [sa(a) * .09, .08 + ca(a) * .02, .07], [sa(a) * .17, .16 + ca(a) * .04, .14])),
    C('gun', .062, .057, .36, .37, -.36, 0, 0, 0, 1.57, 18), L('steel', .04, .036, [.52, -.36, 0], [.68, -.36, 0]),
    ...[.57, .615, .66].map(x => R('copper', .048, .007, x, -.36, 0, 0, 1.57)), C('rust', .082, .048, .1, .71, -.36, 0, 0, 0, -1.57, 18),
    R('rust', .078, .009, .76, -.36, 0, 0, 1.57), S('glowO', .037, .76, -.36, 0),
    chain('char', [[.08, -.035, -.06, .02], [.2, -.15, -.08, .02], [.33, -.3, -.04, .02]]), ...[.3, .5].map(x => R('leather', .064, .012, x, -.36, 0, 0, 1.57)),
    L('copper', .016, .016, [.3, -.425, 0], [.52, -.42, 0]),
  ].flat(9),
  anim: (P, u) => {
    const f = u.fire || 0;
    P.armR.rz = P.armR.rz * .4 * (1 - f) + f * (.1 + sin(u.t * 19) * .025);
    P.torso.ry += sin(u.t * 2.7) * .26 * f;
    P.torso.rz += f * (.06 + sin(u.t * 23) * .012);
    P.armL.rz += f * .7;
  },
  opt: { h: 1.8, muzzle: [.93, 1.05, .46], nozzle: ['armR', .78, -.36, 0], ...PERSON },
});
boiler('s_burn', { hair: 'redhair', cut: 'none', jaw: 1.1, brow: 1.25, nose: .9, k: 1.18 }, 'wool', 1.42);
const wideHat = [
  loft('leather', 'y', [
    [.125, .1, -.13, .115, 2.1], [.135, .165, -.19, .175, 2.1], [.14, .16, -.185, .17, 2.1], [.142, .08, -.115, .082],
    [.19, .066, -.105, .07, 2.4], [.225, .04, -.085, .052, 2.4], [.23, .0, -.05, .03],
  ]),
  R('scarf', .088, .01, -.02, .155, 0, 1.55), L('bone', .012, .003, [-.06, .18, .08], [-.12, .3, .12]),
];
// The wolf: as high as a horse, grey, and nobody has ever brushed it. One foreleg, a hind leg, half the face and the spine are steel. W scales
// what was drawn at the size of a dog
const W = 1.72, big = l => put(l, 0, 0, 0, W), w3 = (...v) => v.map(x => x * W), dice = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
// Fur: locks that grow out of a body drawn with loft, backwards and a little down. rows along the body, per around it, len: how long. Dark on the
// back, light on the belly. skip: where there is none
const pelt = (st, rows, per, len, { from = 0, to = 1, lift = .4, skip, p = [0, 0, 0] } = {}) => Array.from({ length: rows * per }, (_, k) => {
  const r = Math.floor(k / per), q = (from + (to - from) * (r + dice(k) * .9) / rows) * (st.length - 1), n = Math.min(st.length - 2, Math.floor(q)), f = q - n,
    [x, u, d, w] = [0, 1, 2, 3].map(i => st[n][i] + (st[n + 1][i] - st[n][i]) * f), a = (k % per + dice(k + 7) * .8) / per * 6.283, c = ca(a), z = sa(a) * w, y = c > 0 ? c * u : -c * d;
  if (skip?.(x, y, z)) return [];
  const l = len * (.65 + dice(k + 3) * .7), up = c * lift, out = sa(a) * lift, tone = c > .55 + dice(k + 5) * .3 ? 'wolfd' : c < -.35 + dice(k + 9) * .3 ? 'wolfb' : 'wolf',
    b = [x + p[0] + .02, y * .94 + p[1], z * .94 + p[2]], e = [b[0] - l * .85, b[1] + (up - .22) * l, b[2] + (out + (dice(k + 11) - .5) * .3) * l];
  return { ...leaf(tone, b, e, l * .095, .1, [0, c, sa(a)], .8), ...(k % 3 ? { fine: 1 } : {}) };
}).flat();
// A lock from a to b
const lock = (m, a, b, w = .2, n = [0, 1, 0]) => leaf(m, a, b, Math.hypot(...a.map((v, i) => b[i] - v)) * w * .58, .1, n, .75);
const TRUNK = [[-.46, .07, -.04, .05], [-.38, .14, -.12, .105], [-.2, .135, -.05, .088], [-.02, .165, -.13, .125], [.16, .215, -.235, .15], [.3, .2, -.215, .135], [.39, .12, -.08, .085]],
  MUZZLE = [[-.12, .08, -.09, .08], [-.03, .125, -.1, .11], [.05, .11, -.085, .1], [.11, .066, -.055, .07], [.2, .045, -.045, .05], [.29, .03, -.035, .044], [.35, .005, -.03, .026]];
const wolfLegs = quad({
  f: w3(.25, -.05, .115), h: w3(-.27, -.03, .1), up: .33, lo: .47, r: .07, rh: 1.2, kf: -.085, kh: .17, m: 'wolf', m2: 'wolf', foot: paw(4, .016, .06),
});
const steelLeg = (top, knee) => [
  [S('char', .12, 0, 0, 0), L('gun', .085, .065, [0, 0, 0], top), T('plate', [.13, .1], [.2, .15], .28, top[0] * .5 + .03, top[1] * .5, .05), ...pair(s => L('silver', .018, .018, [.05, -.04, s * .05], [top[0] + .03, top[1], s * .05])), S('char', .075, ...top)],
  [L('gun', .06, .042, [0, 0, 0], knee), T('plate', [.07, .08], [.11, .12], .26, knee[0] * .5 + .035, knee[1] * .5, 0), hose(.014, [-.04, -.02, .04], [knee[0] - .03, knee[1] * .8, .03]), S('char', .05, ...knee),
    T('char', [.2, .13], [.1, .1], .06, knee[0] + .05, knee[1] - .03, 0), ...[-.05, 0, .05].map(z => spike(.022, [knee[0] + .12, knee[1] - .03, z], [knee[0] + .24, knee[1] - .065, z * 1.3]))],
];
{
  const [a, b] = steelLeg([-.085, -.33, .03], [.06, -.48, 0]), [c, d] = steelLeg([.17, -.33, .03], [-.2, -.47, 0]);
  wolfLegs.fl = [...wolfLegs.fl.slice(0, 2), ...a];
  wolfLegs.fld = [...wolfLegs.fld.slice(0, 2), ...b];
  wolfLegs.hr = [...wolfLegs.hr.slice(0, 2), ...c];
  wolfLegs.hrd = [...wolfLegs.hrd.slice(0, 2), ...d];
  // feathers on the legs that are still alive
  for (const [n, x, y, r] of [['fr', -.05, -.3, .1], ['hl', .12, -.3, .14]]) wolfLegs[n].push(...Array.from({ length: 48 }, (_, i) => {
    const t = dice(i + 2) * .85, a = i * 2.4, R = r * (1.25 - t * .6), p = [x * t + ca(a) * R, y * t, sa(a) * R * .8];
    return lock(['wolf', 'wolfd', 'wolf', 'wolfb'][i % 4], p, [p[0] - .09 - t * .03, p[1] - .13, p[2] * 1.25], .2, [ca(a), .2, sa(a)]);
  }));
  for (const [n, k] of [['frd', .05], ['hld', -.16]]) wolfLegs[n].push(...fine(Array.from({ length: 30 }, (_, i) => {
    const t = .05 + i / 30 * .75, a = i * 2.4, p = [k * t + ca(a) * .06, -.45 * t, sa(a) * .055];
    return lock(i % 3 ? 'wolf' : 'wolfb', p, [p[0] - .07, p[1] - .09, p[2] * 1.3], .2, [ca(a), .2, sa(a)]);
  })));
}
// ears that have been in many fights
const ear = s => [
  loft('wolfd', 'y', [[-.02, .04, -.034, .022], [.05, .05, -.04, .036], [.14, .034, -.026, .026], [.235, .004, -.005, .004]], [-.045, .085, s * .068], [s * .24, s * .75, .28]),
  cut(.016, E('pink', [-.032, .165, s * .1], [.02, .055, .016], [s * .24, s * .75, .28])), ...[0, 1, 2].map(i => lock('wolfb', [-.02, .12 + i * .03, s * .085], [-.05, .17 + i * .035, s * (.1 + i * .012)], .22, [1, 0, 0])),
];
const tamer = (id, look, hat) => def(id, {
  body: [
    '', [0, .84, 0],
    ...big([
      loft('wolf', 'x', TRUNK), { ...loft('wolf', 'x', [[-.1, .09, -.12, .1], [.06, .15, -.14, .12], [.2, .12, -.1, .1], [.3, .07, -.06, .07]], [.27, .06, 0], [0, 0, .8]), both: 'snout' },
      paint(.8, .1, E('wolfb', [.1, -.2, 0], [.34, .08, .11])), paint(.8, .08, E('wolfd', [-.05, .2, 0], [.5, .07, .09])),
      pelt(TRUNK, 19, 25, .17, { skip: (x, y, z) => (y > .1 && x > -.24 && x < .12) || (z < -.08 && x > .06 && x < .24 && y < .05 && y > -.12) }),
      // the crest along the spine stands up
      ...[.34, .3, .26, .21, .16, -.25, -.3, -.35, -.4].flatMap((x, i) => pair(s => lock(i % 2 ? 'wolfd' : 'wolf', [x, .19 - (i > 4 ? .05 + (i - 4) * .012 : 0), s * .025], [x - .13, .31 - (i > 4 ? .08 + (i - 4) * .012 : 0), s * .045], .2, [s, .5, 0]))),
      // steel along the spine, and a flank that is no longer there
      ...[-.3, .2].map(x => [T('plate', [.075, .09], [.05, .05], .05, x, .2 - abs(x) * .14, 0), spike(.018, [x, .2, 0], [x - .05, .3, 0])]),
      T('plate', [.16, .03], [.13, .02], .15, .15, -.03, -.145, -.12), ...[.1, .15, .2].map(x => B('glowO', .012, .07, .012, x, -.03, -.168)), hose(.016, [.05, .09, -.12], [.28, .05, -.13]), hose(.013, [.02, .04, -.125], [.24, -.08, -.14]),
      // a hide and a strip of an old seat, tied on. It did not let them do more
      loft('leather', 'x', [[-.2, .17, .02, .125], [-.06, .19, .02, .145], [.08, .212, .02, .145]]), T('leather', [.05, .15], [.03, .11], .1, -.18, .22, 0, 0, 0, .25), B('team', .2, .012, .28, -.06, .188, 0),
      ...pair(s => [L('rope', .012, .012, [.04, .2, s * .1], [.03, -.2, s * .13]), L('rope', .012, .012, [-.12, .17, s * .1], [-.12, -.1, s * .1])]), ...bags(1, () => [-.24, .13, .12]), L('bone', .02, .012, [-.24, .1, -.13], [-.36, .0, -.15]),
      L('wood', .012, .012, [-.24, .15, .1], [-.3, .62, .12]), T('team', [.16, .012], [.16, .012], .12, -.385, .56, .13),
    ]),
  ],
  neck: [
    'body', w3(.33, .11, 0), ...[L('wolf', .2, .165, [.0, .0, 0], w3(.15, .15, 0))].map(s => ({ ...s, both: 'snout' })),
    // a mane like a lion, and darker towards the top
    ...[0, 1, 2, 3].flatMap(k => Array.from({ length: 30 }, (_, i) => {
      const a = (i + k * .5 + dice(i + k * 20) * .6) / 30 * 6.283, c = ca(a), q = sa(a), R = .17 + k * .012, x = .25 - k * .095, l = .25 + dice(i * 3 + k) * .13, y = x * .75;
      return { ...lock(c > .35 ? 'wolfd' : c < -.3 ? 'wolfb' : i % 3 ? 'wolf' : 'wolfb', [x, y + c * R, q * R], [x - l * .85, y - .05 + c * (R + l * .55), q * (R + l * .5)], .2, [.3, c, q]), ...(k % 2 && i % 2 ? { fine: 1 } : {}) };
    })),
    R('gun', .19, .032, .15, .14, 0, 0, 1.2, 0), ...ringOf(7, a => spike(.03, [.15 + ca(a) * .06, .14 + ca(a) * .18, sa(a) * .19], [.19 + ca(a) * .1, .14 + ca(a) * .33, sa(a) * .34])),
    L('leather', .014, .014, [.16, .25, .15], [-.5, .42, .2]), L('leather', .014, .014, [.16, .25, -.15], [-.5, .42, -.2]),
  ],
  snout: [
    'neck', w3(.18, .17, 0),
    ...big([
      loft('wolf', 'x', MUZZLE), paint(.95, .02, E('coal', [.35, .0, 0], [.03, .03, .035])), E('coal', [.348, .008, 0], [.018, .02, .024]), paint(.8, .05, E('wolfd', [.06, .13, 0], [.24, .05, .05])),
      paint(.7, .05, E('wolfb', [.2, -.04, 0], [.16, .035, .07])), paint(.7, .04, E('wolfb', [0, -.05, .1], [.07, .05, .03])),
      // it snarls: folds on the nose, the lip pulled up, gums and teeth
      ...[.16, .2, .24, .28].map(x => cut(.012, L('wolf', .006, .006, [x, .06 - (x - .16) * .25, -.035], [x, .06 - (x - .16) * .25, .035]))), ...pair(s => [
        L('pink', .012, .008, [.14, -.045, s * .05], [.32, -.032, s * .026]), spike(.014, [.305, -.03, s * .026], [.31, -.115, s * .028], 'bone2'), ...[.15, .18, .21, .245, .275].map((x, i) => spike(.009, [x, -.04, s * (.054 - i * .005)], [x + .002, -.078, s * (.054 - i * .005)], 'bone2')),
      ]), ...[-.012, 0, .012].map(z => spike(.007, [.33, -.028, z], [.334, -.056, z], 'bone2')),
      // brows that meet, yellow eyes below them
      ...pair(s => M('wolf', .03, .012, .016, [.02, .115, s * .06], [.14, .07, s * .04])), ...orb('wolf', .1, .06, .066, .019, 'glowE'), { ...S('coal', .008, .118, .06, .076), hard: 1 },
      // the other half of the face
      T('plate', [.2, .05], [.13, .03], .1, .04, .055, -.088, -.25, .12), ...optic(.026, .115, .058, -.072, 'glowR'), L('silver', .008, .008, [-.05, .0, -.1], [.17, -.02, -.062]), ...[.06, .1].map(x => cut(.01, L('wolf', .005, .005, [x, .09, .05], [x + .07, -.01, .085]))),
      pelt(MUZZLE, 8, 20, .085, { to: .42, lift: .35, skip: (x, y, z) => z < -.05 && x > -.04 || z > .04 && y > .02 && x > .06 }),
      // whiskers of a wolf: the ruff on its cheeks
      ...pair(s => Array.from({ length: 22 }, (_, i) => lock(['wolfb', 'wolf', 'wolfd'][i % 3], [-.02 - i % 3 * .025, .06 - i * .008, s * .1], [-.13 - i % 2 * .04, .05 - i * .013, s * (.19 + dice(i) * .04)], .22, [1, 0, s * .5]))), ...pair(ear),
    ]),
  ],
  jaw: [
    'snout', w3(.07, -.06, 0), ...big([T('gun', [.22, .075], [.24, .085], .035, .11, -.02, 0), ...pair(s => [spike(.014, [.215, .0, s * .026], [.222, .085, s * .028]), ...[.06, .09, .12, .15, .18].map(x => spike(.01, [x, .0, s * (.045 - x * .07)], [x + .004, .045, s * (.045 - x * .07)]))]), ...pair(s => C('silver', .028, .028, .03, 0, .005, s * .066, 1.57)), E('pink', [.11, .008, 0], [.1, .012, .026]),
      ...[0, 1, 2, 3, 4, 5].map(i => lock('wolfb', [.02 + i * .012, -.03, (i % 3 - 1) * .03], [-.07 + i * .01, -.14, (i % 3 - 1) * .045], .22, [1, 0, 0]))]),
  ],
  tail: ['body', w3(-.43, .05, 0), ...chain('wolf', [[.05, -.01, 0, .06], [-.16, -.08, 0, .075], [-.38, -.2, 0, .08], [-.58, -.27, 0, .05], [-.68, -.26, 0, .012]]),
    ...Array.from({ length: 110 }, (_, i) => { const t = i / 110, a = i * 2.4, x = .02 - t * .62, y = -.02 - Math.min(.25, t * .36), R = .06 + sin(t * 3.1) * .03, l = .2 + dice(i) * .1; return { ...lock(t > .75 ? 'wolfd' : ca(a) > .3 ? 'wolfd' : ca(a) < -.4 ? 'wolfb' : 'wolf', [x, y + ca(a) * R, sa(a) * R], [x - l * .85, y - .06 + ca(a) * (R + l * .35), sa(a) * (R + l * .35)], .2, [0, ca(a), sa(a)]), ...(i % 2 ? { fine: 1 } : {}) }; })],
  ...wolfLegs,
  // who rides it: thighs over the saddle, boots in the stirrups
  hip: [
    'body', [-.1, .47, 0], ...hips('leather'), R('rope', .13, .014, 0, .055, 0, 1.57), X('cloth', [.075, .0, .12], [.02, .04, .02], .012), ...[0, 1, 2].map(i => R('rope', .062, .009, -.02 + i * .006, -.02, -.17 - i * .012, .1, .1)),
    ...pair(s => [
      M('leather', .088, .012, .066, [0, -.01, s * .08], [.24, -.1, s * .29]), E('horn2', [.285, -.09, s * .3], [.034, .05, .05]), ...put(shin('leather'), .24, -.1, s * .31), R('iron', .07, .012, .27, -.37, s * .31, 0, 1.57), L('rope', .01, .01, [.2, .02, s * .2], [.27, -.31, s * .33]),
    ]),
  ],
  torso: [
    'hip', [0, .063, 0],
      ...jacket('duster', look), R('fur', .092, .047, -.02, .405, 0, 1.45),
      // a blanket with a hole in it
      loft('tarp', 'y', [
        [.1, .176, -.166, .222, 2.5], [.17, .172, -.162, .218, 2.4], [.27, .164, -.154, .208, 2.3], [.35, .134, -.136, .184, 2.2],
        [.41, .09, -.108, .115],
      ]),
      { ...paint(.95, .006, X('scarf', [0, .155, 0], [.3, .009, .3], .002)), lay: 'tarp' }, { ...paint(.8, .006, X('coal', [0, .185, 0], [.3, .004, .3], .002)), lay: 'tarp' },
      { ...paint(.95, .006, X('scarf', [0, .255, 0], [.3, .006, .3], .002)), lay: 'tarp' },
      ...[-.06, -.02, .02, .06].map(z => L('bone', .011, .004, [.148 - abs(z) * .2, .345 - abs(z) * .3, z], [.176 - abs(z) * .2, .285 - abs(z) * .3, z])),
      ...[-.08, .08].map(z => R('rope', .1, .014, -.175, .22, z, .3, 1.57)), L('wood', .018, .018, [-.19, .02, .15], [-.24, .72, .18]),
      L('scarf', .012, .004, [-.235, .68, .18], [-.33, .58, .2]), L('bone', .02, .003, [-.24, .72, .18], [-.25, .84, .185]),
  
  ],
  head: ['torso', [.021, .493, 0], ...head(look), ...hat],
  armL: [
    'torso', [0, .336, -.252],
      ...sleeve('duster', -1, [.1, -.2, .05], [.28, -.2, .23], { b: look.f ? .93 : 1.02, hand: 'glove' }),
      // whoever trains such animals wears a thick sleeve
      L('leather', .062, .054, [.12, -.202, .07], [.25, -.2, .2]), ...[.15, .19, .23].map(x => R('rope', .061, .007, x, -.2, x - .05, 0, .8)),
  
  ],
  armR: [
    'torso', [0, .336, .252],
      ...sleeve('duster', 1, [-.06, -.19, .06], [.1, -.155, -.05], { b: look.f ? .93 : 1.02, hand: 'glove' }), ...hubcap(1, .92),
      ...wield(
        [
          loft('wood', 'x', [[-.04, -.14, -.23, .017], [.04, -.14, -.21, .022], [.15, -.15, -.195, .022], [.3, -.14, -.19, .026]]),
          L('gun', .05, .062, [.28, -.14, 0], [.58, -.14, 0]), C('steel', .085, .07, .07, .62, -.14, 0, 0, 0, -1.57, 18), R('steel', .084, .01, .65, -.14, 0, 0, 1.57),
          S('rope', .07, .63, -.14, 0), ...[.34, .5].map(x => R('leather', .064, .01, x, -.14, 0, 0, 1.57)),
          L('rust', .028, .028, [.24, -.07, 0], [.42, -.07, 0]), R('brass', .022, .006, .2, -.07, 0, 0, 1.57),
        ],
        0, .04
      ),
  
  ],
}, (P, u) => {
  const p = u.w * 1.85, m = u.mv, b = swing(u.G ? u.G[0] : 9, .45), br = sin(u.t * 2.1) * .02, e = Math.max(u.engaged || 0, u.a < 1.1 ? 1 : 0), q = e * (1 - m),
    // the shot: both are thrown back, the wolf digs in and lowers its head out of the line of fire. Then she pumps, and it howls at whoever is left
    f = kick(u.a, .5), pump = ss(u.a, .38, .52) * (1 - ss(u.a, .62, .78)), howl = ss(u.a, .2, .42) * (1 - ss(u.a, .75, 1.05));
  pace(P, u, 'gallop', 1.85, .72);
  P.body.rz = -sin(p + .1) * .1 * m + b * .08 - q * .07 + f * .17 * (1 - m * .5);
  P.body.x = -f * .12;
  P.body.y = -abs(sin(p * .5 + .4)) * .05 * m + br * .4 - q * .05 - f * .05;
  // stance: forelegs far apart in front, hind legs bent
  for (const n of ['fl', 'fr']) { P[n].rz += q * .26 - f * .2; P[n + 'd'].rz -= q * .12; }
  for (const n of ['hl', 'hr']) { P[n].rz += q * .22 + f * .16; P[n + 'd'].rz -= q * .34 + f * .2; }
  P.neck.rz = .12 - m * .3 - b * .55 - q * .42 + howl * .2 + nz(u.t * 1.1, 3) * .06;
  P.neck.ry = (1 - m) * (1 - e) * twitch(u.t, 6, 2.2) * .22 + q * .2;
  P.snout.rz = .02 + m * .2 + b * .2 + q * .4 + howl * .22 + nz(u.t * 1.4, 2) * .06;
  P.snout.ry = (1 - m) * (1 - e) * twitch(u.t, 1, 1.7) * .35 - f * .2;
  P.jaw.rz = -.14 - b * .75 - howl * .5 - q * .12 - max0(sin(u.t * 5.2)) * .1 * (.4 + m);
  P.tail.ry = nz(u.t * 1.7, 9) * .3 * (1 - q * .6) + f * .4;
  P.tail.rz = -.1 + m * .5 + q * .35 + f * .5 + sin(p) * .14 * m;
  // she rises in the stirrups when it gallops and to shoot, and the shoulders stay level
  P.hip.y = (.035 + sin(p * 2 + .6) * .03) * m + q * .07 - f * .06;
  P.hip.x = -f * .05;
  P.hip.rz = sin(p + .1) * .06 * m - b * .05 + q * .07;
  P.torso.rz = -.14 * m + br;
  P.torso.ry = (1 - m) * (1 - e) * sin(u.t * .6) * .1;
  P.head.ry = (1 - m) * sin(u.t * .7) * .3;
  P.head.rz = .08 * m;
  ready(P, u, { lift: .34, low: .26, rest: 1.5 });
  P.torso.rz += f * .2;
  P.torso.rx = f * .09;
  // one hand works the slide
  P.armL.x -= pump * .1;
  P.armL.z += pump * .075;
  P.armL.rz += pump * .2;
  P.armR.rz += pump * .12;
}, { h: 2, ...PERSON, zone: { head: .34, hand: .42, snout: .5 }, light: .45 });
tamer('s_catch', { f: 1, hair: 'chest', cut: 'long', jaw: .86, nose: .82, brow: .6, lips: 1.15, b: .96 }, wideHat);
// Warbeast: a tamed bear. The hump is a missile battery, one arm and half the face are steel
const bearLegs = quad({
  f: [.44, -.12, .32], h: [-.46, -.14, .3], up: .32, lo: .42, r: .125, rh: 1.05, kf: -.04, kh: .08, m: 'bear', m2: 'bear',
  foot: paw(5, .02, .09),
});
bearLegs.fr = [
  'body', [.44, -.12, .34], S('char', .17, 0, 0, 0), T('plate', [.22, .16], [.34, .26], .32, .0, .02, .06),
  L('gun', .11, .08, [0, 0, 0], [-.04, -.32, .03]), S('char', .1, -.04, -.32, .03),
  ...pair(s => [L('blade', .025, .025, [.06, -.02, s * .05], [.02, -.32, .03 + s * .05])]),
];
bearLegs.frd = [
  'fr', [-.04, -.32, .03], L('gun', .085, .07, [0, 0, 0], [.03, -.36, 0]), T('plate', [.1, .14], [.18, .18], .26, .03, -.16, 0),
  ...[-1, 0, 1].map(i => spike(.045, [.06, -.37, i * .07], [.3, -.42, i * .09])),
];
def(
  's_beast',
  {
    body: [
      '', [0, .86, 0],
      loft('bear', 'x', [
        [-.86, .1, -.2, .12], [-.76, .32, -.4, .34], [-.5, .46, -.46, .47], [-.15, .45, -.44, .48], [.15, .52, -.42, .46],
        [.4, .56, -.42, .42], [.6, .42, -.34, .34], [.76, .24, -.2, .22],
      ]),
      both(loft('bear', 'x', [[.34, .4, -.3, .32], [.62, .36, -.26, .29], [.88, .28, -.18, .23], [1.02, .18, -.08, .14]])),
      ...pair(s => [
        cut(.08, chain('bear', [[.22, .2, s * .47, .018], [.18, -.3, s * .44, .018]])[0]),
        ...Array.from({ length: 9 }, (_, i) => L(
          'bear', .07, .012, [.6 - i * .14, -.2 - (i % 2) * .05, s * .3], [.54 - i * .14, -.46 - (i % 3) * .03, s * .24]
        )),
      ]),
      paint(.6, .15, E('bearb', [.1, -.42, 0], [.7, .12, .3])), T('gun', [.8, .76], [.6, .56], .14, -.02, .46, 0),
      B('team', .5, .02, .5, -.02, .54, 0),
      ...pair(s => [
        T('plate', [.7, .05], [.5, .04], .34, -.02, .3, s * .46, s * .3), L('rope', .03, .03, [.12, .42, s * .4], [.14, -.36, s * .3]),
        L('rope', .03, .03, [-.3, .42, s * .4], [-.28, -.34, s * .3]),
      ]),
      hose(.035, [-.5, .4, .1], [-.8, .0, .16]), S('glowG', .05, -.5, .2, -.38),
    ],
    rack: [
      'body', [-.04, .66, 0], C('char', .16, .2, .16, 0, -.04, 0, 0, 0, 0, 8), T('gun', [.5, .62], [.4, .66], .1, 0, -.06, 0),
      ...pair(s => pair(q => L('iron', .025, .025, [q * .2, -.1, s * .26], [q * .14, .06, s * .3]))),
      ...pair(s => pod(.02, .12, s * .24, 2, 3, 1.35, 'gun', .16)),
      T('plate', [.34, .1], [.2, .08], .22, -.02, .2, 0), S('glowO', .035, .1, .3, 0),
    ],
    neck: ['body', [.62, .12, 0], both(L('bear', .25, .2, [0, 0, 0], [.22, .02, 0])), R('gun', .27, .04, .08, .01, 0, 0, 1.57, 0)],
    head: [
      'neck', [.3, .04, 0],
      loft('bear', 'x', [
        [-.2, .17, -.16, .18], [-.06, .24, -.19, .24], [.08, .22, -.17, .22], [.17, .1, -.15, .15], [.28, .035, -.15, .105],
        [.38, .01, -.14, .09], [.435, -.04, -.11, .05],
      ]),
      paint(.95, .03, E('coal', [.43, -.03, 0], [.045, .04, .055])), paint(.7, .08, E('bearb', [.32, -.08, 0], [.13, .08, .1])),
      cut(.02, L('bear', .008, .008, [.42, -.115, -.04], [.18, -.11, -.13])),
      ...pair(s => cut(.015, E('bear', [.445, -.035, s * .025], [.02, .014, .014]))), ...orb('bear', .18, .1, -.125, .026, 'eyew'),
      { ...S('iris', .018, .19, .1, -.14), hard: 1 }, T('plate', [.26, .05], [.18, .04], .26, .1, .06, .17, .15),
      ...optic(.045, .22, .09, .13, 'glowR'),
      ...pair(s => [
        E('bear', [-.07, .23, s * .16], [.04, .085, .08], [s * .3, s * .5, 0]),
        cut(.03, E('bear', [-.04, .24, s * .175], [.03, .05, .045], [s * .3, s * .5, 0])),
      ]),
      ...bristles(
        'bear', 8, i => [[-.1, .1 - (i % 4) * .08, (i < 4 ? 1 : -1) * .2], [-.18, .02 - (i % 4) * .1, (i < 4 ? 1 : -1) * .29]], .045
      ),
    ],
    jaw: [
      'head', [.12, -.14, 0], T('gun', [.26, .16], [.3, .2], .07, .12, -.02, 0),
      ...pair(s => [.1, .18, .26].map(x => spike(.024, [x, .02, s * .08], [x + .01, .14, s * .08]))),
    ],
    ...bearLegs,
  },
  (P, u) => {
    pace(P, u, 'walk', 4.2, .5);
    const f = kick(u.a, .5);
    P.body.y = -f * .04;
    P.body.rx = sin(u.w * 4.2) * .06 * u.mv;
    P.body.rz = f * .07;
    P.rack.rz = f * .16;
    P.rack.x = -f * .08;
    P.neck.rz = -.1 + sin(u.t * .9) * .05;
    P.jaw.rz = -.1 - f * .5 - abs(sin(u.t * 1.6)) * .1;
    alive(P, u, { breath: 1.4, k: 1.8 });
  },
  { h: 1.9, muzzle: [.24, 1.9, .26], side: 1, flesh: true, ...BEAST, relief: ['tuft', .014] }
);
// Stilt Hunter: a rider in a saddle on two Tripod legs. The harpoon is a tusk, the rest is rope and scaffolding
const stilt = s => [
  [
    `leg${s < 0 ? 'L' : 'R'}`,
    [
      'hip', [0, 0, s * .3], S('char', .11, 0, 0, 0), L('gun', .09, .07, [0, 0, 0], [-.28, -.42, 0]),
      L('wood', .035, .03, [.05, .08, s * .05], [-.22, -.38, s * .09]), S('char', .09, -.28, -.42, 0),
      ...[.3, .6].map(k => R('rope', .095, .016, -.28 * k, -.42 * k, s * .02, 0, 0, .9)),
    ],
  ],
  [
    `shin${s < 0 ? 'L' : 'R'}`,
    [
      `leg${s < 0 ? 'L' : 'R'}`, [-.28, -.42, 0], L('gun', .075, .05, [0, 0, 0], [.28, -.48, 0]),
      L('rust', .03, .02, [.0, .05, s * .07], [.26, -.4, s * .07]), R('rope', .075, .014, .14, -.24, 0, 0, 0, -.9),
      T('char', [.42, .24], [.2, .14], .1, .36, -.57, 0), spike(.05, [.5, -.58, .06], [.72, -.62, .1]),
      spike(.05, [.5, -.58, -.06], [.72, -.62, -.1]),
    ],
  ],
];
const strider = (id, look, coat) => def(
  id,
  {
    hip: [
      '', [0, 1.05, 0], C('char', .09, .09, .66, 0, 0, 0, 1.57, 0, 0, 8), L('wood', .05, .05, [-.42, .1, .13], [.4, .1, .13]),
      L('wood', .05, .05, [-.42, .1, -.13], [.4, .1, -.13]), ...[-.24, .2].map(x => R('rope', .13, .02, x, .06, 0, 0, 1.57)),
    ],
    ...Object.fromEntries([-1, 1].flatMap(stilt)),
    body: [
      'hip', [0, .26, 0], S('leather', .2, -.04, -.03, 0, 1.25, .5, 1.05),
      T('leather', [.05, .26], [.04, .22], .22, -.26, .08, 0, 0, 0, .15), ...jacket(coat, look), ...collar(coat),
      ...put([...head(look), ...beanie('wool'), ...goggles(.158)], .02, .47, 0),
      loft('denim', 'y', [[-.1, .1, -.12, .15], [-.03, .13, -.11, .155], [.06, .1, -.095, .135]]),
      ...pair(s => [
        M('denim', .085, .01, .062, [0, .0, s * .1], [.3, -.03, s * .22]),
        M('denim', .06, .008, .05, [.3, -.03, s * .22], [.24, -.27, s * .245]), ...put(shin('denim'), .245, -.1, s * .245),
      ]),
      ...put(sleeve(coat, -1, [.04, -.2, -.03], [.24, -.12, .04], { hand: 'glove' }), 0, .32, -.215),
      L('iron', .018, .018, [.3, -.1, -.17], [.3, .24, -.17]),
      ...put(sleeve(coat, 1, [-.05, -.19, .05], [.07, -.2, .17], { hand: 'glove' }), 0, .32, .215),
      ...plank('plate', .44, .26, .44, .1, 0, 0, 0, .15), ...pair(s => L('iron', .016, .016, [-.02, -.09, s * .14], [.44, .03, s * .15])), B('team', .012, .16, .22, .472, .11, -.03, 0, 0, .15),
      S('cloth', .13, -.28, .28, 0, .8, 1.2, 1.3), R('rope', .13, .016, -.28, .28, 0, 0, 0, 0),
      L('wood', .02, .015, [-.34, .1, -.2], [-.42, 1.1, -.22]), B('team', .3, .2, .015, -.57, .98, -.22), strap(.12, -.12, .12),
    ],
    gun: [
      'body', [.06, .16, .46], B('wood', .5, .09, .07, -.06, 0, 0), L('gun', .055, .05, [.1, .03, 0], [.7, .02, 0]),
      C('rust', .06, .06, .26, -.16, .1, 0, 0, 0, 1.57), R('rope', .07, .016, .1, .02, 0, 0, 1.57),
      R('rope', .07, .016, .3, .02, 0, 0, 1.57), L('rope', .012, .012, [.6, .06, 0], [-.2, .02, .06]),
    ],
    tip: [
      'gun', [.66, .02, 0], L('bone', .06, .006, [0, 0, 0], [.56, .06, 0]), L('bone', .03, .005, [.3, .03, 0], [.18, .13, 0]),
      L('bone', .03, .005, [.3, .03, 0], [.18, -.07, 0]),
    ],
  },
  (P, u) => {
    // knees like a bird: they fold to the front. The feet stay level
    const w = u.w * 4.2, m = u.mv, f = kick(u.a, .35);
    P.legL.rz = reach(w, .58) * .42 * m;
    P.legR.rz = reach(w + 3.1416, .58) * .42 * m;
    P.shinL.rz = raise(w, .58) * .75 * m;
    P.shinR.rz = raise(w + 3.1416, .58) * .75 * m;
    P.body.rz = sin(w * 2) * .06 * m + f * .12;
    P.body.rx = sin(w) * .08 * m;
    P.body.ry = (1 - m) * sin(u.t * .6) * .08;
    P.gun.x = -f * .22;
    P.tip.s = u.a < .7 ? .01 : 1;
  },
  { h: 2.1, muzzle: [.78, 1.78, .49], ...PERSON, body: 'machine' }
);
strider('s_walk', { f: 1, hair: 'redhair', cut: 'braid', jaw: .86, nose: .82, brow: .6, lips: 1.15, b: .95 }, 'olive');
// Thunder Roller: hull and tracks of a Thresher, turret plates of a Tetrapod, a gun out of the mine
// What it carries in front: a plough against mines, wrecks and arguments
const PLOUGH = {
  hull: [
    T('rust', [.07, 1.25], [.05, 1.1], .34, .92, .1, 0, 0, 0, -.3),
    ...[-.5, -.3, -.1, .1, .3, .5].map(z => T('hazard', [.075, .08], [.055, .08], .33, .925, .1, z, .35, 0, -.3)),
    ...pair(s => L('iron', .035, .035, [.5, .12, s * .3], [.88, .1, s * .36])),
  ],
  tur: [
    ...[-.3, -.1, .1, .3].map(z => L('iron', .018, .018, [.44, .16, z], [.36, .42, z])),
    L('iron', .018, .018, [.38, .4, -.34], [.38, .4, .34]), S('copper', .1, -.38, .44, .22, 1, .7, 1),
    C('iron', .012, .012, .16, -.38, .5, .22),
  ],
};
const roller = (id, own) => def(
  id,
  {
    hull: [
      '', [0, .22, 0], ...threshHull('coal', 0), ...own.hull,
      ...pair(s => [
        B('team', .7, .16, .03, -.1, .36, s * .5, s * .3), ...bags(3, i => [.1 - i * .24, .3, s * .6]),
        C('brass', .08, .1, .07, .66, .12, s * .3, 0, 0, 1.57), S('glowO', .06, .7, .12, s * .3, .5, 1, 1),
      ]),
      // everything low enough for the turret to turn above it
      C('copper', .15, .15, .7, -.78, .2, 0, 1.57), ...[-.2, 0, .2].map(z => R('rope', .16, .02, -.78, .2, z)),
      ...pair(s => C('dark', .06, .08, .4, -.86, .24, s * .27, 0, 0, 1.1)),
    ],
    tur: [
      'hull', [-.05, .42, 0], C('gun', .42, .52, .2, 0, .06, 0, 0, 0, 0, 10), T('plate', [.8, .8], [.5, .5], .28, -.06, .22, 0),
      T('plate', [.3, .7], [.1, .4], .24, .3, .2, 0, 0, 0, -.3), ...own.tur,
      ...pair(s => T('gun', [.5, .05], [.3, .04], .22, -.1, .24, s * .42, s * .3)), R('brass', .11, .018, -.2, .38, .2, 1.57),
      C('brass', .11, .11, .08, -.2, .36, .2), B('team', .3, .02, .3, -.14, .372, -.1),
      L('dark', .012, .006, [-.35, .3, -.3], [-.45, 1, -.34]), B('team', .02, .2, .3, -.44, .9, -.18), S('glowO', .035, .42, .3, -.1),
      S('glowO', .035, .42, .3, .1), ...bags(3, i => [-.46, .34, -.2 + i * .2]),
    ],
    gun: [
      'tur', [.32, .12, 0],
      ...[-.36, .36].flatMap(z => [
        L('dark', .085, .07, [0, 0, z], [.95, 0, z]), C('brass', .1, .1, .14, .95, 0, z, 0, 0, 1.57),
        C('gun', .12, .12, .34, .12, 0, z, 0, 0, 1.57, 8),
      ]),
      T('plate', [.2, .9], [.14, .84], .18, .02, .0, 0),
    ],
    big: [
      'tur', [-.3, .36, 0], C('iron', .2, .22, 1.15, .45, 0, 0, 0, 0, 1.57), C('brass', .235, .235, .1, 1, 0, 0, 0, 0, 1.57),
      C('brass', .235, .235, .1, .05, 0, 0, 0, 0, 1.57), T('gun', [.46, .5], [.34, .36], .36, -.2, 0, 0),
      C('glowO', .225, .225, .04, .55, 0, 0, 0, 0, 1.57),
      ...pair(s => [T('plate', [.7, .05], [.5, .04], .18, .4, .06, s * .24), C('copper', .05, .05, .8, .4, -.12, s * .2, 0, 0, 1.57)]),
      ...[.25, .8].map(x => R('rope', .215, .026, x, 0, 0, 0, 1.57)),
    ],
    tube: [
      'big', [.4, 0, 0], L('dark', .15, .125, [0, 0, 0], [1.5, 0, 0]), C('iron', .17, .17, .1, .85, 0, 0, 0, 0, 1.57),
      C('brass', .2, .185, .26, 1.5, 0, 0, 0, 0, 1.57), C('dark', .12, .12, .03, 1.645, 0, 0, 0, 0, 1.57),
    ],
    ...Object.fromEntries([[.66, -1], [.66, 1], [-.66, -1], [-.66, 1]].flatMap(([x, z], i) => {
      const e = [Math.sign(x) * .3, 0, z * .52];
      return [
        [
          `arm${i}`,
          [
            'hull', [x, .2, z * .4], S('char', .1, 0, 0, 0), L('gun', .1, .085, [0, 0, 0], e),
            L('plate', .04, .04, [0, .1, 0], [e[0] * .8, .09, e[2] * .8]), C('char', .12, .12, .22, ...e),
          ],
        ],
        [
          `pad${i}`,
          [
            `arm${i}`, e, C('dark', .065, .065, .62, 0, -.2, 0), C('gun', .13, .24, .1, 0, -.53, 0, 0, 0, 0, 8),
            C('brass', .1, .1, .05, 0, -.46, 0),
          ],
        ],
      ];
    })),
  },
  (P, u) => { // siege mode in stages: arms swing out, rams lift the hull, then the great barrel runs out
    const g = u.sg, a = ss(g, 0, .4), l = ss(g, .32, .62), b = ss(g, .5, 1), f = kick(u.a, g > .5 ? .7 : .3), fs = g > .5 ? f * f : 0;
    for (let i = 0; i < 4; i++) {
      const z = i % 2 ? 1 : -1;
      P[`arm${i}`].rx = -z * 1.5 * (1 - a);
      P[`arm${i}`].s = .5 + .5 * a;
      P[`pad${i}`].s = .55 + .45 * a;
      P[`pad${i}`].y = -.06 * (1 - l) - .12 * l;
    }
    P.hull.y = sin(u.w * 9) * .015 * u.mv + .26 * l - .05 * fs;
    P.hull.rz = f * .05;
    P.tur.ry = -(u.tw || 0);
    P.gun.x = -f * .22 * (1 - g) - .75 * b;
    P.gun.s = 1 - .45 * b;
    P.big.rz = .5 * b;
    P.big.y = .1 * b;
    P.big.x = .1 * b - fs * .22;
    P.tube.x = -.95 * (1 - b) - fs * .5;
  },
  { h: 1.56, muzzle: [1.27, .92, .41], side: 1, siegeMuzzle: [1.87, 2.55, 0], smoke: [[-1.2, .66, -.31, .15], [-1.2, .66, .31, .15]] }
);
roller('s_tank', PLOUGH);
// Iron Cloud: a balloon of bat leather and mammoth ribs, the hull of a Pallbearer hangs under it
def(
  's_ship',
  {
    body: [
      '', [0, .5, 0], S('membrane', 1, 0, .8, 0, 1.75, .66, .72),
      ...[[-.9, .5, .3], [.2, .62, -.3], [.8, .5, .25], [-.2, .6, .34]].map(([x, y, z]) => S(
        x > 0 ? 'hide' : 'cloth', .3, x, .8 + y * .88, z, 1.5, .4, 1
      )),
      ...[-1.1, -.55, 0, .55, 1.1].map(x => R('bone', .71 * Math.sqrt(1 - (x / 1.78) ** 2), .045, x, .8, 0, 0, 1.57)),
      ...ringOf(8, a => [
        L('rope', .018, .018, [-1.5, .8 + ca(a) * .28, sa(a) * .3], [0, .8 + ca(a) * .67, sa(a) * .73]),
        L('rope', .018, .018, [0, .8 + ca(a) * .67, sa(a) * .73], [1.5, .8 + ca(a) * .28, sa(a) * .3]),
      ]),
      ...place(skull('glowO'), 1.68, .78, 0, 1.7), T('team', [.8, .03], [.4, .03], .56, -1.5, 1.06, 0),
      ...pair(s => [
        T('team', [.7, .03], [.4, .03], .5, -1.45, .8, s * .42, s * 1.4),
        ...[-.7, 0, .7].map(x => L('rope', .02, .02, [x * .8, .02, s * .2], [x, .4, s * .52])),
      ]),
      T('gun', [.4, .4], [.1, .1], 1, .95, -.12, 0, 0, 0, -1.57), T('plate', [.34, .56], [.26, .3], 1.2, -.05, -.06, 0, 0, 0, 1.57),
      B('glowO', .14, .04, .3, .8, .02, 0),
      ...pair(s => [
        T('plate', [1.1, .05], [.8, .04], .24, -.05, .08, s * .28, s * .2),
        ...[-.45, -.1, .25].map(x => [
          L('dark', .06, .05, [x, -.1, s * .22], [x, -.12, s * .58]), C('brass', .07, .07, .06, x, -.12, s * .56, 1.57),
        ]),
        ...bags(4, i => [-.5 + i * .32, -.3, s * .28]),
      ]),
      C('dark', .16, .1, .2, -.4, -.34, 0), C('dark', .16, .1, .2, .3, -.34, 0),
      ...pair(s => [
        C('char', .1, .13, .34, -.88, 0, s * .62, 0, 0, 1.57, 12), L('gun', .055, .05, [-.86, -.02, s * .6], [-.48, -.06, s * .22]),
        L('gun', .04, .035, [-.86, .06, s * .6], [-.52, .1, s * .26]), L('iron', .03, .03, [-.88, .1, s * .62], [-.72, .42, s * .5]),
        L('rope', .014, .014, [-.8, .08, s * .62], [-.2, .24, s * .66]),
      ]),
      // the gondola hangs on beams, not on hope
      ...[-.5, .45].map(x => pair(s => [
        L('wood', .035, .035, [x, .1, s * .28], [x * 1.1, .36, s * .44]), L('wood', .03, .03, [x, .1, s * .28], [x * 1.1, .2, 0]),
      ])),
    ],
    propL: [
      'body', [-1.06, 0, -.62], S('char', .08, -.02, 0, 0),
      ...[0, 2.09, 4.19].map(a => L('blade', .07, .015, [-.02, 0, 0], [-.04, ca(a) * .42, sa(a) * .42])),
    ],
    propR: [
      'body', [-1.06, 0, .62], S('char', .08, -.02, 0, 0),
      ...[0, 2.09, 4.19].map(a => L('blade', .07, .015, [-.02, 0, 0], [-.04, ca(a) * .42, sa(a) * .42])),
    ],
  },
  (P, u) => {
    P.body.y = sin(u.t * 1.1) * .1;
    P.body.rx = sin(u.t * .8) * .04 + kick(u.a, .2) * .02;
    P.body.rz = -.06 * u.mv;
    P.propL.rx = u.t * 18;
    P.propR.rx = -u.t * 18;
  },
  { h: 2.2, muzzle: [.1, .4, .6], side: 2, smoke: [[-.9, .5, 0, .2]] }
);
// The great rocket of Old Bertha. What flies is exactly what lay on the rail
const ROCKET = .74,
  greatRocket = () => [
    C('plate', .25, .25, 1.55, -.1, 0, 0, 0, 0, 1.57, 14), C('team', .256, .256, .26, .4, 0, 0, 0, 0, 1.57, 14), C('rust', .256, .256, .2, -.55, 0, 0, 0, 0, 1.57, 14),
    loft('signr', 'x', [[.66, .25, -.25, .25], [.86, .22, -.22, .22], [1.05, .15, -.15, .15], [1.2, .06, -.06, .06], [1.26, .01, -.01, .01]]), C('char', .16, .23, .2, -.96, 0, 0, 0, 0, -1.57, 12), S('glowO', .12, -1.02, 0, 0, .4, 1, 1),
    ...[0, 1, 2, 3].map(i => { const a = i * 1.571 + .785; return B('rust', .46, .3, .025, -.78, ca(a) * .34, sa(a) * .34, a, 0, 0); }),
    // somebody has painted a mouth on it
    ...pair(q => [S('bone', .05, .84, .1, q * .2, 1, 1, .4), S('coal', .022, .87, .11, q * .222), ...[0, 1, 2, 3].map(i => L('bone', .025, .003, [.98 - i * .08, -.03, q * (.17 + i * .022)], [.97 - i * .08, -.1, q * (.165 + i * .022)]))]),
    ...[-.25, .1].map(x => R('rope', .26, .018, x, 0, 0, 0, 1.57)),
  ].flat(9);
def('s_rocket', { a: ['', [0, 0, 0], ...place(greatRocket(), 0, 0, 0, ROCKET)] }, (P, u) => { P.a.rz = u.pitch || 0; P.a.rx = u.t * 1.4; }, { h: .5 });
// Super unit of the Survivors. It began as a tank. Then everybody brought something along
const barrel = (m, r, l, wraps = 2) => [
  L(m, r, r * .85, [0, 0, 0], [l, 0, 0]), C('char', r * 1.35, r * 1.2, r * 2.6, l, 0, 0, 0, 0, 1.57),
  C('coal', r * .7, r * .7, .03, l + r * 1.35, 0, 0, 0, 0, 1.57),
  ...Array.from({ length: wraps }, (_, i) => R('rope', r * 1.12, r * .25, l * (.25 + i * .14), 0, 0, 0, 1.57)),
];
const nest = (n, r) => bags(n, i => [ca(i / n * 6.283) * r, .06 + (i % 2) * .09, sa(i / n * 6.283) * r]);
def(
  's_fort',
  {
    hull: [
      '', [0, .5, 0],
      ...pair(s => [
        ...place(tread(0, 1.9, .92, .52), 1.15, .0, s * 1.2), ...place(tread(0, 1.75, .78, .5), -1.2, -.07, s * 1.22),
        T('plate', [1.7, .1], [1.3, .06], .46, 1.15, .52, s * 1.46, s * .22),
        T('rust', [1.5, .08], [1.4, .06], .5, -1.25, .44, s * 1.46, s * .12), B('team', .95, .26, .03, 1.1, .56, s * 1.53, s * .22),
        ...[-1.8, -1.35, -.9].map(x => L('wood', .035, .03, [x, .2, s * 1.53], [x + .3, .74, s * 1.5])),
        ...bags(5, i => [.55 + i * .26, .84, s * 1.24]), L('rope', .025, .025, [1.95, .7, s * 1.4], [-1.95, .68, s * 1.44]),
        ...[1.7, .9, -.2, -1.1].map((x, i) =>
          i % 2
            ? [T('rust', [.34, .04], [.3, .03], .3, x, .46, s * 1.55), ...pair(q => S('iron', .025, x + q * .12, .54, s * 1.58))]
            : R('char', .2, .07, x, .46, s * 1.6)),
      ]),
      T('gun', [4.3, 1.9], [3.8, 1.9], .62, 0, .3, 0), T('plate', [1.6, 2.3], [1.4, 2.1], .14, 1.1, .67, 0),
      T('rust', [1.1, 2.4], [1, 2.2], .12, -.1, .68, 0),
      ...Array.from({ length: 9 }, (_, i) => B(i % 3 ? 'wood' : 'dry', 1.35, .06, .23, -1.35, .7 + (i % 2) * .015, -.96 + i * .24)),
      T('gun', [.9, 2.1], [.3, 1.7], .7, 2.1, .32, 0, 0, 0, -.2, -.2),
      ...[-.8, -.48, -.16, .16, .48, .8].map((z, i) => spike(
        .075, [2.35, .3, z], [2.95, -.12 + (i % 2) * .1, z * 1.1], i % 2 ? 'bone' : 'blade'
      )),
      // a door off a bank, riveted on where the shells come in
      C('steel', .3, .32, .08, 2.33, .5, 0, 0, 0, 1.37, 24), R('gun', .3, .035, 2.36, .5, 0, 0, 1.57, -.2), R('hazard', .17, .018, 2.385, .505, 0, 0, 1.57, -.2), S('gun', .07, 2.39, .505, 0, .6, 1, 1),
      ...ringOf(8, a => S('iron', .026, 2.385 - ca(a) * .048, .505 + ca(a) * .24, sa(a) * .24)), ...ringOf(3, a => L('iron', .022, .018, [2.4, .505, 0], [2.4 - ca(a) * .03, .505 + ca(a) * .15, sa(a) * .15])),
      ...pair(s => [C('gun', .13, .15, .1, 2.2, .68, s * .72, 0, 0, 1.57), S('glowO', .1, 2.26, .68, s * .72, .5, 1, 1)]),
      C('rust', .28, .28, 1.3, -2.2, .42, 0, 1.57), ...[-.4, 0, .4].map(z => R('rope', .29, .025, -2.2, .42, z)),
      ...pair(s => [C('char', .09, .11, .9, -2.05, 1.05, s * .85), C('char', .12, .09, .12, -2.05, 1.52, s * .85)]),
    ],
    shack: [
      'hull', [-1.4, .74, 0], B('wood', 1.05, .78, 1.35, 0, .39, 0),
      ...Array.from({ length: 5 }, (_, i) => B('dry', .03, .76, .03, .53, .39, -.6 + i * .3)),
      ...pair(s => [
        B('dry', 1.08, .08, .04, 0, .12, s * .68), B('dry', 1.08, .08, .04, 0, .66, s * .68), B('glowO', .3, .22, .02, .05, .42, s * .685),
        B('wood', .36, .03, .05, .05, .56, s * .7),
      ]),
      B('glowO', .02, .24, .26, .54, .46, .28), B('rust', 1.35, .06, 1.6, 0, .81, 0, .04, 0, .03),
      ...Array.from({ length: 7 }, (_, i) => B('iron', 1.34, .03, .05, 0, .85, -.66 + i * .22, .04, 0, .03)),
      C('char', .07, .08, .7, -.4, 1.15, .5), C('char', .11, .05, .1, -.4, 1.54, .5), C('cloth', .16, .16, .5, .1, .95, .45, 1.57),
    ],
    mast: [
      'hull', [-1.95, .8, -.55], L('wood', .04, .025, [0, 0, 0], [-.1, 2.1, 0]), L('rope', .01, .01, [-.05, 1.35, 0], [2.0, 1.05, .1]),
      wash('cloth', .35, 1.28, .02, .22, .3), wash('wool', .65, 1.24, .03, .16, .22), wash('denim', .95, 1.2, .05, .2, .34),
      S('glowO', .035, -.1, 2.14, 0),
    ],
    flag: [
      'mast', [-.1, 1.95, 0], B('team', .75, .44, .02, -.4, -.2, 0), S('bone', .08, -.4, -.18, .02, 1, 1, .4),
      S('bone', .08, -.4, -.18, -.02, 1, 1, .4),
    ],
    tur: [
      'hull', [.35, .74, 0], C('gun', .92, 1.05, .22, 0, .1, 0, 0, 0, 0, 12), T('plate', [1.6, 1.7], [1.15, 1.25], .62, -.02, .5, 0),
      T('rust', [.5, 1.5], [.2, 1], .5, .66, .46, 0, 0, 0, -.35),
      ...pair(s => [
        T('gun', [1, .08], [.7, .05], .44, -.1, .5, s * .82, s * .3),
        ...[-.45, -.1, .25].map(x => L('bone', .06, .008, [x, .5, s * .8], [x - .1, .92, s * 1.14])),
        B('team', .5, .2, .03, .05, .58, s * .84, s * .3),
      ]),
      B('wood', 1, .05, 1.1, -.08, .83, 0), C('gun', .25, .27, .1, -.35, .88, 0), C('rust', .2, .22, .07, -.35, .95, 0),
      L('iron', .018, .018, [-.44, .99, 0], [-.26, .99, 0]), L('leather', .02, .02, [-.6, .85, .3], [-.6, 1.2, .3]),
    ],
    // the railgun of an Elite warship: two rails, coils that glow, and everything the village had to keep them from flying apart
    gun: [
      'tur', [.72, .46, 0], T('shellw', [1.0, .62], [.8, .5], .46, .15, -.2, 0), T('shelln', [.7, .66], [.6, .56], .16, .2, .12, 0), C('char', .2, .24, .4, .55, 0, 0, 0, 0, 1.57),
      ...pair(s => [
        T('shellw', [2.7, .1], [2.5, .07], .3, 1.75, -.15, s * .17), B('shelln', 1.5, .1, .035, 1.4, .06, s * .235), B('gun', 2.75, .1, .05, 1.8, 0, s * .1), B('glowB', 2.5, .03, .014, 1.75, 0, s * .07),
        L('char', .035, .035, [-.3, .1, s * .26], [.7, .14, s * .27]), L('copper', .026, .026, [-.3, .0, s * .31], [1.1, -.1, s * .25]),
        T('team', [.42, .03], [.36, .03], .2, 2.55, -.08, s * .24), C('rust', .085, .085, .5, -.1, .2, s * .24, 0, 0, 1.57), S('glowB', .05, .18, .2, s * .24),
      ]),
      ...[.75, 1.2, 1.65, 2.1].map((x, i) => R(i % 2 ? 'gun' : 'rust', .27 - i * .015, .045, x, 0, 0, 0, 1.57)), ...[.98, 1.43, 1.88].map(x => R('glowB', .22, .02, x, 0, 0, 0, 1.57)),
      ...[1.5, 1.56, 2.35, 2.41].map(x => R('rope', .235, .024, x, 0, 0, 0, 1.57)), T('gun', [.24, .54], [.18, .48], .4, 3.0, -.2, 0), S('glowB', .08, 3.1, 0, 0, .6, 1, 1),
      L('wood', .035, .03, [.9, -.24, -.2], [.9, -.24, .2]), B('wood', .8, .07, .3, 1.0, -.26, 0),
    ],
    c1: [
      'hull', [1.0, .98, -.92], C('gun', .24, .3, .16, 0, 0, 0), T('plate', [.44, .44], [.3, .3], .26, 0, .18, 0),
      ...place(barrel('gun', .085, .95, 1), .14, .18, 0),
    ],
    c2: [
      'hull', [1.0, .98, .92], C('rust', .24, .3, .16, 0, 0, 0), ...plank('plate', .5, .36, .2, .2, 0, 0, 0, .1),
      ...place(barrel('rust', .085, .9, 2), .14, .18, 0),
    ],
    // two toads over the hind tracks, a great rocket on each side, two flamethrowers in front of everything
    ...Object.fromEntries([['a', -1], ['b', 1]].flatMap(([n, s]) => [
      [`cage${n}`, ['hull', [-1.72, .86, s * 1.3], ...place(PRESS.cage, 0, 0, 0, .92)]],
      [`toad${n}`, [`cage${n}`, [0, .3, 0], ...put(PRESS.toad, 0, 0, 0, .92)]],
      [`plate${n}`, [`cage${n}`, [0, .56, 0], ...place(PRESS.plate, 0, 0, 0, .92)]],
      [ // the launch rail, a girder on two trestles
        `rk${n}`,
        [
          'hull', [-.25, 1.02, s * 1.6], B('iron', 1.9, .07, .16, .1, .02, 0), ...[-.8, 0, .8].map(x => B('rust', .1, .05, .5, x + .1, -.03, 0)),
          ...[-.75, .75].flatMap(x => pair(q => L('iron', .035, .03, [x + .1, 0, q * .06], [x + .1 + q * .06, -.36, q * .2 - s * .12]))),
          ...[-.5, .4].map(x => T('gun', [.12, .38], [.1, .42], .13, x + .1, .04, 0)), C('rust', .08, .1, .24, -.95, .16, 0, 0, 0, 1.57),
        ],
      ],
      [ // the rocket itself: gone while the next one is being heaved up
        `ro${n}`,
        [
          `rk${n}`, [.1, .27, 0], ...place(greatRocket(), 0, 0, 0, ROCKET),
        ],
      ],
      [
        `fl${n}`,
        [
          'hull', [2.02, .62, s * 1.02], C('char', .12, .15, .16, 0, 0, 0), C('gun', .075, .07, .55, .3, .1, 0, 0, 0, 1.57),
          C('rust', .1, .065, .12, .62, .1, 0, 0, 0, -1.57), S('glowO', .045, .7, .1, 0),
          C(s > 0 ? 'rust' : 'plate', .1, .1, .42, -.14, .2, s * .16, 0, 0, 1.57), L('char', .02, .02, [-.1, .2, s * .16], [.2, .12, 0]),
        ],
      ],
    ])),
    mg3: [
      'hull', [1.62, .86, -.5], C('gun', .07, .12, .22, 0, .05, 0), B('rust', .22, .13, .18, -.06, .2, 0),
      ...pair(q => L('gun', .03, .026, [.05, .2, q * .04], [.62, .22, q * .035])),
      T('plate', [.06, .42], [.04, .32], .3, .1, .22, 0, 0, 0, .15),
    ],
    mg4: [
      'hull', [1.62, .86, .5], C('gun', .07, .12, .22, 0, .05, 0), B('plate', .22, .13, .18, -.06, .2, 0),
      ...pair(q => L('gun', .03, .026, [.05, .2, q * .04], [.62, .22, q * .035])),
      T('rust', [.06, .42], [.04, .32], .3, .1, .22, 0, 0, 0, .15),
    ],
    // the eye of a Tripod on a pole: still burns whatever it looks at
    eye: [
      'shack', [.3, .86, .42], L('wood', .05, .04, [0, 0, 0], [0, .62, 0]), R('rope', .055, .014, 0, .5, 0, 1.57),
      T('gun', [.36, .3], [.24, .2], .2, .02, .74, 0), C('char', .12, .15, .14, .24, .74, 0, 0, 0, -1.57, 8),
      S('glowR', .09, .32, .74, 0, .6, 1, 1), L('char', .016, .016, [-.1, .7, 0], [-.28, .0, .1]),
    ],
    mg1: [
      'tur', [-.1, .86, .62], ...nest(8, .3), C('gun', .07, .11, .3, 0, .14, 0), B('rust', .26, .14, .2, -.08, .32, 0),
      L('gun', .045, .04, [.05, .3, 0], [.4, .32, 0]), L('iron', .02, .018, [.4, .32, 0], [.78, .33, 0]),
      B('rust', .12, .12, .16, .12, .2, .1),
    ],
    har: [
      'tur', [.3, .88, -.52], C('wood', .05, .07, .26, 0, .12, 0), B('wood', .6, .08, .08, 0, .28, 0),
      L('gun', .05, .045, [.2, .32, 0], [.6, .33, 0]), L('bone', .05, .006, [.55, .33, 0], [1.05, .37, 0]),
      ...pair(s => L('wood', .03, .015, [.4, .3, s * .02], [.2, .32, s * .46])),
      pair(s => L('rope', .01, .01, [.2, .32, s * .46], [-.1, .32, 0])), B('rust', .2, .16, .22, -.28, .3, 0),
    ],
    mg2: [
      'shack', [.12, .86, -.4], ...nest(8, .3), C('gun', .07, .11, .3, 0, .14, 0), B('plate', .26, .14, .2, -.08, .32, 0),
      L('gun', .045, .04, [.05, .3, 0], [.4, .32, 0]), L('iron', .02, .018, [.4, .32, 0], [.74, .33, 0]),
    ],
  },
  (P, u) => {
    const f = kick(u.a, .7), m = u.mv;
    P.hull.y = sin(u.t * 15) * .006 + abs(sin(u.w * 4)) * .025 * m;
    P.hull.rz = f * .035 + sin(u.w * 4) * .008 * m;
    P.hull.rx = sin(u.w * 2.7) * .012 * m;
    P.gun.x = -f * f * .42;
    P.shack.rx = sin(u.t * 15 + 1) * .004 + sin(u.w * 4 + 1) * .015 * m;
    P.mg1.ry = -.5 + twitch(u.t, 1, 1.6) * .7;
    P.mg2.ry = .6 + twitch(u.t, 2, 1.9) * .8;
    P.har.ry = .4 + twitch(u.t, 3, 2.4) * .5;
    P.c1.ry = .1 + twitch(u.t, 4, 2.1) * .3;
    P.c2.ry = -.1 + twitch(u.t, 5, 2.2) * .3;
    P.mg3.ry = .35 + twitch(u.t, 7, 1.7) * .5;
    P.mg4.ry = -.35 + twitch(u.t, 8, 1.5) * .5;
    P.eye.ry = twitch(u.t, 9, 1.8) * .9;
    P.fla.ry = .1 + sin(u.t * 1.3) * .2;
    P.flb.ry = -.1 + sin(u.t * 1.1 + 1) * .2;
    const at = i => (u.G ? u.G[i] : u.a), hit = (i, n) => swing(at(i), n), kk = (i, n) => kick(at(i), n);
    P.c1.x = -kk(0, .3) * .14;
    P.c2.x = -kk(1, .3) * .14;
    P.mg1.x = -kk(2, .1) * .05;
    P.mg2.x = -kk(3, .1) * .05;
    P.mg3.x = -kk(4, .1) * .05;
    P.mg4.x = -kk(5, .1) * .05;
    P.har.x = -kk(6, .4) * .12;
    for (const [n, i, s] of [['a', 7, -1], ['b', 8, 1]]) {
      const t = u.G ? at(i) : 99, up = Math.min(1, max0(t - 5) / 2.5); // five seconds of nothing, then the next one is heaved up from the side
      P['rk' + n].rz = .1 + kk(i, .6) * .06;
      P['ro' + n].s = up > 0 ? 1 : .001;
      P['ro' + n].y = (1 - up) * -.4;
      P['ro' + n].z = (1 - up) * s * .7;
    }
    for (const [n, i] of [['a', 9], ['b', 10]]) {
      const q = hit(i, .7), fear = nz(u.t * 5, i) * .02;
      P['plate' + n].y = -q * .15 + sin(u.t * .7 + i) * .012;
      P['plate' + n].ry = -q * 3;
      P['toad' + n].s = 1 + q * .16 + sin(u.t * 3 + i) * .02;
      P['toad' + n].rz = -q * .1 + fear;
      P['toad' + n].ry = fear * 2;
    }
    P.flag.ry = sin(u.t * 2.2) * .25;
    P.flag.rz = sin(u.t * 3.1) * .05;
    P.mast.rz = sin(u.t * 1.6) * .02 - m * .03;
  },
  {
    flesh: true, ...PERSON, body: 'machine', zone: null, hy: 0, diag: 1.9, h: 3.2, muzzle: [3.85, 1.82, 0],
    smoke: [[-2.05, 2.1, -.85, .2], [-2.05, 2.1, .85, .2], [-1.8, 2.8, .5, .12]],
  }
);
