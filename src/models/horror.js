// What the poison did to them: open flanks, bones that grew outwards, mouths where none belong, and what is left of the people they met.
// Laid over the skeletons in mutants.js.
import { E, L, S, R, pair, cut, paint, chain, ringOf, put, ca, sa } from '../shapes.js';
import { more, max0, sin, nz, hash, still, MODELS } from './kit.js';

const grow = (id, parts) => more(id, parts, 0);
// raw flesh; an eye that glows at the bottom of a black socket; a row of teeth
const raw = (p, r, t, k = .96) => paint(k, Math.min(...r) * .8, E('gore', p, r, t));
const eye = (r, x, y, z) => [paint(1, r * 1.5, S('coal', r * 2.3, x, y, z)), { ...S('glowE', r, x, y, z), hard: 1 }];
const tooth = (a, b, r = .012) => L('bone', r, r * .15, a, b);
const bone = (pts, o) => chain('bone', pts, o);
const gut = pts => chain('gut', pts);
// a skull: whose, nobody asks any more. Looks along +x
const skull = (x, y, z, k = 1, ry = 0, rz = 0) => put(
  [
    S('bone', .1, 0, .02, 0, 1.12, 1, .9), S('bone', .062, .07, -.05, 0, 1, .9, .95),
    L('bone', .02, .02, [.04, -.115, -.04], [.09, -.12, .04]),
    ...pair(s => [
      { ...E('coal', [.082, .008, s * .043], [.028, .036, .031], [s * .5, 0, 0]), hard: 1 },
      { ...E('coal', [.118, -.036, s * .009], [.02, .02, .006]), hard: 1 },
    ]).flat(),
    { ...E('coal', [.092, -.088, 0], [.04, .017, .052]), hard: 1 },
    ...[-2, -1, 0, 1, 2].map(i => tooth([.125, -.07, i * .016], [.128, -.1, i * .015], .008)),
  ],
  x, y, z, k, 0, ry, rz
);
// an arm that reaches out, fingers spread. up: where the back of the hand points
const reach = (m, a, b, k = 1) => {
  const d = b.map((v, i) => v - a[i]),
    l = Math.hypot(...d),
    u = d.map(v => v / l),
    h = Math.hypot(u[0], u[2]) || 1, side = [-u[2] / h, 0, u[0] / h],
    P = (f, s, y = 0) => b.map((v, i) => v + u[i] * f * k + side[i] * s * k + (i === 1 ? y * k : 0));
  return [
    L(m, .042 * k, .028 * k, a, b), S(m, .042 * k, ...P(.02, 0)),
    ...[-1.5, -.5, .5, 1.5].flatMap(i => [
      L(m, .014 * k, .012 * k, P(.03, i * .022), P(.1, i * .045, .012)),
      L(m, .012 * k, .005 * k, P(.1, i * .045, .012), P(.16, i * .055, -.03)),
    ]),
    L(m, .014 * k, .006 * k, P(.0, .035), P(.07, .1, -.02)),
  ];
};
// a face that presses through the skin from inside and screams. Looks along +x
const scream = (m, x, y, z, k = 1, ry = 0, rz = 0) => put(
  [
    E(m, [-.02, 0, 0], [.07, .15, .11]), E(m, [.035, .06, 0], [.03, .022, .08]), E(m, [.045, .01, 0], [.03, .04, .018]),
    ...pair(s => [
      cut(.02, E(m, [.05, .03, s * .045], [.035, .026, .028])), paint(1, .025, S('coal', .034, .04, .03, s * .045)),
      { ...S('glowE', .009, .036, .03, s * .045), hard: 1 },
    ]),
    cut(.025, E(m, [.05, -.075, 0], [.05, .06, .036])), paint(1, .03, E('coal', [.045, -.075, 0], [.05, .062, .038])),
  ],
  x, y, z, k, 0, ry, rz
);
// ribs that stand open over raw flesh, on one side (s) or both
const cage = (xs, top, mid, low, z, r, s = 0, m = 'bone') => (s ? [s] : [-1, 1]).flatMap(q => xs.flatMap((x, i) => chain(
  m,
  [
    [x + r, top + z * .1, q * z * .34, r * .45], [x, top, q * z * .74, r * .8], [x - r * 1.6, mid, q * z * 1.05, r * .85],
    [x - r * .4, low + (i % 2) * .03, q * z * .78, r * .18],
  ]
)));

// Mole: the snout has split into petals, and every petal has teeth
grow('m_worker', {
  body: [
    raw([-.1, .02, .24], [.17, .15, .08]), ...cage([.02, -.07, -.16, -.25], .16, .02, -.13, .275, .015, 1),
    raw([.08, .08, -.24], [.13, .1, .07]),
    ...[.2, .08, -.04, -.16, -.28].map((x, i) => L('bone', .026, .004, [x, .2 - max0(i - 2) * .03, 0], [
      x - .09, .36 - max0(i - 2) * .05, (i % 2 - .5) * .06,
    ])),
  ],
  head: [
    cut(.03, E('mole', [.27, -.035, 0], [.09, .055, .055])), raw([.25, -.035, 0], [.1, .08, .08]),
    ...ringOf(5, (a, i) => [
      L('gore', .034, .012, [.2, -.035 + sa(a) * .06, ca(a) * .06], [.4, -.03 + sa(a) * .16, ca(a) * .16]),
      ...[.3, .55, .8].map(t => tooth(
        [.2 + t * .2, -.035 + sa(a) * (.05 + t * .1), ca(a) * (.05 + t * .1)], [.25 + t * .2, -.035 + sa(a) * t * .07, ca(a) * t * .07],
        .011
      )),
    ]),
    ...pair(s => [
      paint(.8, .03, E('bone2', [.05, .06, s * .06], [.09, .05, .05])), L('sinew', .008, .008, [.02, .06, s * .1], [.13, .0, s * .08]),
    ]),
  ],
});
// Rat: flayed to the ribs, and the brother it did not finish growing hangs from its shoulder
grow('m_claw', {
  body: [
    raw([.0, .0, .14], [.19, .13, .06]), ...cage([.13, .06, -.01, -.08, -.15], .12, .0, -.1, .155, .012, 1),
    ...[-.34, -.26, -.18, -.1, -.02, .06].map((x, i) => L(
      'bone', .024, .003, [x, .2 - Math.abs(i - 2) * .015, 0], [x - .11, .43 - Math.abs(i - 2) * .035, (i % 2 - .5) * .05]
    )),
    E('pink', [.2, .1, -.17], [.1, .06, .06], [0, .7, 0]), E('pink', [.27, .1, -.23], [.05, .035, .035], [0, .7, 0]),
    cut(.015, E('pink', [.31, .075, -.265], [.035, .02, .025])), raw([.3, .08, -.26], [.03, .02, .03]), ...eye(.011, .24, .135, -.2),
    ...[-1, 0, 1].map(i => tooth([.3 + i * .012, .095, -.26 + i * .012], [.32 + i * .012, .055, -.28 + i * .012], .007)),
    ...gut([[-.12, -.11, .05, .02], [-.16, -.2, .07, .017], [-.24, -.2, .05, .014], [-.27, -.27, .06, .006]]),
  ],
  head: [
    paint(.95, .03, E('bone2', [.14, .05, 0], [.16, .06, .065])), raw([-.02, .03, .1], [.07, .06, .03]),
    ...pair(s => tooth([.255, -.045, s * .013], [.31, -.2, s * .024], .015)),
  ],
  jaw: [
    raw([.04, .0, 0], [.13, .03, .05]),
    ...pair(s => [.0, .04, .08, .12].map(x => tooth([x, .005, s * .036], [x + .015, .06, s * .042], .008))),
  ],
  tail2: [L('bone', .016, .003, [-.34, .1, 0], [-.46, .2, 0]), L('bone', .013, .003, [-.26, .05, 0], [-.3, .15, .04])],
});
// Toad: its back is a brood. Something looks out of every hole
grow('m_acid', {
  body: [
    ...Array.from({ length: 19 }, (_, i) => {
      const a = i * 2.4, r = .07 + i * .0155, x = -.12 + ca(a) * r, z = sa(a) * r * 1.02,
        y = .3 - r * r * 1.05, q = .03 + (i * 7 % 5) * .004;
      return [
        E('toadb', [x, y - .012, z], [q * 1.6, .03, q * 1.6]), cut(.012, S('toad', q, x, y + .012, z)),
        paint(1, .02, S('coal', q * 1.05, x, y, z)),
        ...(i % 3 === 1 ? [] : [{ ...S('glowE', .0125, x + .004, y - .002, z), hard: 1 }]),
      ];
    }).flat(),
    ...Array.from({ length: 13 }, (_, i) => {
      const t = (i / 12 - .5) * 2.5;
      return tooth([.13 + ca(t) * .335, .03, sa(t) * .29], [.15 + ca(t) * .35, -.075, sa(t) * .3], .011);
    }),
    raw([.36, .02, 0], [.14, .03, .3]),
  ],
  jaw: [
    raw([.14, .02, 0], [.24, .04, .26]),
    ...Array.from({ length: 12 }, (_, i) => {
      const t = (i / 11 - .5) * 2.4;
      return tooth([ca(t) * .32, .015, sa(t) * .265], [.02 + ca(t) * .33, .11, sa(t) * .275], .012);
    }),
  ],
});
// Bloated man: he has burst already. What was inside would like to get out
grow('m_burst', {
  torso: [
    cut(.05, E('husk', [.42, .14, 0], [.14, .24, .085])), raw([.37, .14, 0], [.17, .3, .14]),
    paint(1, .05, E('coal', [.33, .14, 0], [.05, .2, .06])),
    ...[-.06, .02, .1, .18, .26, .33].flatMap((y, i) => pair(s => bone([
      [.345 - Math.abs(i - 2.5) * .012, y, s * .15, .02], [.47 - Math.abs(i - 2.5) * .02, y + .012, s * .12, .015],
      [.475 - Math.abs(i - 2.5) * .02, y + .02 * s, s * .015, .003],
    ]))),
    { ...S('glowG', .05, .33, .1, .0), hard: 1 }, ...reach('husk', [.3, .3, .06], [.56, .4, .12], .8),
    ...reach('husk', [.3, .0, -.06], [.55, -.1, -.13], .72),
    ...gut([[.34, -.08, .03, .03], [.42, -.2, .05, .028], [.36, -.32, .0, .024], [.4, -.44, .03, .012]]),
    scream('husk', -.27, .24, 0, 1, 3.14),
    ...pair(s => paint(.7, .03, chain('gore', [[.1, .5, s * .1, .012], [.26, .34, s * .24, .01], [.18, .1, s * .32, .006]])[0])),
  ].flat(9),
  head: [
    paint(1, .02, E('coal', [.075, .09, 0], [.02, .016, .05])), paint(1, .012, E('gore', [.07, .025, 0], [.03, .05, .04])),
    ...pair(s => ({ ...S('glowE', .008, .078, .087, s * .029), hard: 1 })),
    ...[-2, -1, 0, 1, 2].flatMap(i => [
      tooth([.07, .038, i * .01], [.08, .012, i * .011], .004), tooth([.06, -.02, i * .01], [.075, .006, i * .011], .004),
    ]),
  ],
});
// Moth: a death's head on its back, a face in every wing
grow('m_veil', {
  body: [
    ...skull(.1, .2, 0, 1.25, 0, 1.15),
    ...[-.42, -.34, -.26, -.18].map(x => raw([x + .04, .0, 0], [.018, .13, .13])),
    ...pair(s => reach('husk', [.05, -.1, s * .1], [.02, -.42, s * .22], .8)),
  ],
  head: [
    ...pair(s => [eye(.017, .085, .03, s * .062), eye(.01, .1, .065, s * .03), eye(.009, .1, -.02, s * .04)]).flat(9),
    ...gut([[.08, -.07, 0, .014], [.16, -.2, .02, .011], [.1, -.34, -.02, .009], [.18, -.46, .01, .004]]),
  ],
});
// The hewer: somebody is still awake in his chest
grow('m_brute', {
  torso: [
    // its sockets sit where his collar bones were, its mouth goes down to the belt
    ...pair(s => [
      cut(.05, E('husk', [.36, .56, s * .16], [.11, .06, .085], [s * .5, 0, 0])),
      paint(1, .05, E('coal', [.33, .56, s * .16], [.1, .07, .09], [s * .5, 0, 0])),
      { ...S('glowE', .02, .3, .55, s * .155), hard: 1 },
    ]),
    cut(.05, E('husk', [.36, .2, 0], [.13, .24, .13])), raw([.32, .2, 0], [.15, .29, .19]),
    paint(1, .05, E('coal', [.27, .2, 0], [.06, .19, .1])),
    ...[-3, -2, -1, 0, 1, 2, 3].flatMap(i => [
      tooth([.335 - i * i * .006, .42 - i * i * .012, i * .042], [.36 - i * i * .006, .27 - i * i * .004, i * .04], .02),
      tooth([.31 - i * i * .006, -.02 + i * i * .012, i * .042], [.35 - i * i * .006, .11 + i * i * .004, i * .04], .02),
    ]),
    raw([-.3, .4, 0], [.1, .34, .16]),
    ...[0, 1, 2, 3, 4, 5].map(i => L('bone', .034, .006, [-.22 - (i > 2 ? .1 : i * .045), .1 + i * .13, 0], [
      -.4 - (i > 2 ? .1 : i * .045), .2 + i * .145, 0,
    ])),
    ...pair(s => [
      L('bone', .05, .006, [-.08, .7, s * .4], [-.2, 1.06, s * .56]), L('bone', .04, .005, [-.14, .6, s * .42], [-.32, .84, s * .62]),
      raw([-.08, .7, s * .4], [.09, .06, .09]),
    ]),
  ],
  head: [
    raw([.12, -.03, 0], [.07, .06, .09]), ...pair(s => eye(.013, .128, .075, s * .05)),
    ...[-3, -2, -1, 0, 1, 2, 3].map(i => tooth([.135 - i * i * .003, .012, i * .018], [.155 - i * i * .003, -.05, i * .019], .008)),
  ],
  armL: [raw([.05, -.2, -.07], [.07, .13, .07]), L('bone', .04, .005, [.0, -.36, -.12], [-.22, -.4, -.2])],
  armR: [L('bone', .04, .005, [.0, -.36, .12], [-.22, -.4, .2])],
});
// Stag: walks like one, looks like what hunts them
grow('m_spore', {
  body: [
    raw([.12, -.04, 0], [.3, .22, .24]), ...cage([.33, .24, .15, .06, -.03, -.12], .13, -.08, -.27, .225, .017),
    ...[.36, .24, .12, 0, -.12, -.24, -.36, -.48].map((x, i) => L('bone', .026, .004, [x, .2, 0], [
      x - .08, .36 - Math.abs(i - 1) * .012, 0,
    ])),
    ...gut([[-.05, -.24, .04, .034], [-.02, -.42, .08, .03], [-.12, -.55, .02, .026], [-.08, -.74, .05, .008]]),
    ...gut([[-.16, -.22, -.05, .026], [-.2, -.44, -.08, .02], [-.14, -.58, -.04, .006]]),
  ],
  neck: [
    raw([.12, .16, 0], [.07, .3, .13], [0, 0, -.5]),
    ...[.02, .1, .18, .26].map((y, i) => R('bone', .1 - i * .006, .016, .02 + y * .55, y + .02, 0, 1.2, 0, .5)),
  ],
  head: [
    paint(1, .02, E('bone2', [.14, -.01, 0], [.29, .15, .12])),
    ...pair(s => [
      cut(.02, E('gaunt', [.1, .045, s * .09], [.055, .042, .035])), ...eye(.017, .1, .045, s * .075),
      paint(1, .02, E('coal', [.33, -.035, s * .022], [.05, .022, .014])),
      ...[.14, .18, .22, .26, .3, .34].map((x, i) => tooth([x, -.08, s * .04], [x + .008, -.17 - (i % 2) * .04, s * .046], .01)),
    ]),
    raw([-.02, -.09, 0], [.1, .04, .08]),
  ],
  aL: [...gut([[.02, .66, -.46, .02], [.04, .5, -.5, .017], [.0, .3, -.48, .005]]), ...skull(-.12, .12, -.13, .62, 1.2)],
  aR: gut([[-.1, .32, .2, .02], [-.08, .1, .25, .016], [-.12, -.08, .23, .005]]),
});
// Mammoth: what it has trampled stays in its coat
grow('m_col', {
  body: [
    raw([-.72, .1, 0], [.36, .4, .72]), ...cage([-.45, -.6, -.75, -.9, -1.02], .56, .1, -.36, .73, .042, 0),
    ...[.5, .3, .1, -.1, -.3, -.5, -.7, -.9].map((x, i) => L('bone', .06, .008, [x, .98 - i * .055, 0], [
      x - .16, 1.36 - i * .08, (i % 2 - .5) * .14,
    ])),
    ...[[.62, -.38, .47, .5], [.75, -.3, .2, .1], [.72, -.36, -.22, -.2], [.6, -.4, -.46, -.6]].flatMap(([x, y, z, a]) => [
      ...skull(x + .16, y, z, 1.15, -a), L('rope', .018, .018, [x + .02, y + .4, z], [x + .14, y + .08, z]),
    ]),
  ],
  head: [
    paint(1, .08, E('bone2', [.3, .22, 0], [.24, .4, .28])), raw([.0, .1, 0], [.12, .6, .42]),
    ...pair(s => [
      cut(.05, E('shag', [.36, .12, s * .24], [.12, .1, .09])), ...eye(.034, .33, .12, s * .235), ...eye(.018, .4, .27, s * .15),
      ...eye(.014, .37, .38, s * .1),
    ]),
  ],
  t3: [
    raw([.17, -.31, 0], [.07, .06, .08]),
    ...ringOf(9, a => tooth([.15 + ca(a) * .03, -.3, sa(a) * .07], [.21 + ca(a) * .05, -.4, sa(a) * .045], .016)),
  ],
});
// Tortoise: the pool has had visitors
grow('m_vat', {
  body: [
    ...[[.5, 1], [1.9, .8], [3.3, 1.1], [4.4, .9], [5.5, 1]].flatMap(([a, k]) => reach(
      'husk', [-.05 + ca(a) * .3, .7, sa(a) * .28], [-.05 + ca(a) * (.55 + k * .1), .92 + k * .12, sa(a) * (.52 + k * .1)], 1.35
    )),
    ...[[.15, .3], [1.15, .28], [-.85, .3], [2.4, .32], [-2.2, .3]].flatMap(([a, y]) => {
      const k = Math.sqrt(1 - ((y + .04) / .86) ** 2);
      return skull(-.05 + ca(a) * 1.07 * k, y, sa(a) * .95 * k, 1.35, -a, .35);
    }),
  ],
  neck: [raw([.22, .02, 0], [.3, .08, .2]), ...[.04, .16, .28, .4].map(x => tooth([x, .2 + x * .2, 0], [x - .09, .36 + x * .2, 0], .03))],
  head: [
    paint(1, .04, E('bone2', [.2, .08, 0], [.2, .14, .14])),
    ...pair(s => [
      cut(.02, E('toad', [.13, .09, s * .17], [.06, .05, .045])), ...eye(.024, .13, .09, s * .155), ...eye(.012, .22, .13, s * .1),
      ...[.14, .2, .26, .32].map(x => tooth([x, -.07, s * (.15 - (x - .14) * .4)], [x + .01, -.17, s * (.16 - (x - .14) * .4)], .015)),
    ]),
  ],
  jaw: [
    raw([.08, .02, 0], [.18, .03, .13]),
    ...pair(s => [.08, .14, .2].map(x => tooth([x, .02, s * (.13 - x * .25)], [x + .01, .11, s * (.135 - x * .25)], .013))),
  ],
});
// The Deep One: it also has a mouth to eat with
grow('m_deep', {
  trunk: [
    cut(.08, E('tent', [.72, .48, 0], [.24, .46, .15])), raw([.6, .48, 0], [.2, .56, .24]),
    paint(1, .06, E('coal', [.52, .48, 0], [.12, .4, .1])),
    ...[-.02, .1, .22, .34, .46, .58, .7, .82, .94].flatMap((y, i) => pair(s => tooth(
      [.66 - Math.abs(i - 4) * .008, y, s * (.21 - Math.abs(i - 4) * .018)],
      [.82 - Math.abs(i - 4) * .02, y + (i % 2 ? .03 : -.03), s * .015], .032
    ))),
  ],
  body: ringOf(11, (a, i) => eye(.03 + (i % 3) * .008, ca(a) * 1.04, .12 + (i * 5 % 7) * .05, sa(a) * .98)),
  head: [
    ...pair(s => [[.62, .2, .3, .035], [.44, .14, .5, .03], [.12, .3, .62, .035], [.58, .5, .3, .03], [-.05, .62, .64, .03]].flatMap(
      ([x, y, z, r]) => eye(r, x, y, s * z)
    )),
  ],
});
grow('m_brood', {
  body: [raw([0, .0, .1], [.16, .06, .05]), ...[-.14, -.05, .04, .13].map(x => L('bone', .014, .002, [x, .09, 0], [x - .06, .22, 0])),],
  head: ringOf(7, a => tooth([.22, sa(a) * .1, ca(a) * .1], [.31, sa(a) * .055, ca(a) * .055], .013)),
});

// They do not move the way animals do: now and then a fit runs through the whole body, and the head turns too far
for (const [i, id] of [
    'm_worker', 'm_claw', 'm_acid', 'm_burst', '', 'm_veil', 'm_brute', '', 'm_spore', 'm_col', 'm_vat', 'm_deep', 'm_brood',
  ].entries()) if (id) {
  const M = MODELS[id], old = M.anim, big = id === 'm_col' || id === 'm_deep' || id === 'm_vat' ? .35 : 1;
  M.anim = Object.assign((P, u) => {
    old(P, u);
    const n = Math.floor(u.t / 2.3 + i * .37), f = u.t / 2.3 + i * .37 - n,
      fit = !still.calm && hash(n * 3.1 + i) > .35 ? max0(1 - f * 3.4) * big : 0, B = P.torso || P.body, H = P.head;
    if (fit) {
      const k = Math.floor(u.t * 24);
      B.rx += hash(k) * .13 * fit;
      B.rz += hash(k + 7) * .1 * fit;
      if (H) { H.ry += hash(k + 3) * .5 * fit; H.rz += hash(k + 5) * .3 * fit; }
      for (const a of ['armL', 'armR', 'arm3', 'arm4', 'fl', 'fr', 'wL2', 'wR2'])
        if (P[a]) P[a].rz += hash(k + a.charCodeAt(a.length - 1)) * .25 * fit;
      if (P.jaw) P.jaw.rz -= fit * .5;
    }
    // slowly the head sinks to one side
    if (H) H.rx += max0(sin(u.t * .43 + i * 1.9) - .3) * .75 * (1 - u.mv * .7) * (hash(n + 9) > 0 ? 1 : .8) + nz(u.t, i) * .05;
  }, { closure: { old, i, big } });
}
