// Animals that belong to nobody: herds, birds and small things that hide. Nothing in the rules knows about them.
import { B, S, L, E, pair, ringOf, ca, sa, chain } from '../shapes.js';
import { def, sin, max0 } from './kit.js';

// Four thin legs, a long neck, always ready to run
const grazer = (id, o) => def(
  id,
  {
    body: [
      '', [0, .62, 0], E(o.coat, [0, .02, 0], [.36, .17, .15]), E(o.coat, [.24, .05, 0], [.17, .17, .14]),
      E(o.belly, [-.02, -.07, 0], [.28, .11, .12]), E(o.belly, [-.36, .05, 0], [.07, .1, .07]),
      L(o.coat, .04, .015, [-.36, .1, 0], [-.46, o.tail, 0]), ...(o.back || []),
    ],
    neck: ['body', [.32, .1, 0], L(o.coat, .095, .06, [0, 0, 0], [.16, .3, 0]), ...(o.mane || [])],
    head: [
      'neck', [.17, .32, 0], E(o.coat, [.04, .02, 0], [.09, .075, .06]), L(o.coat, .05, .032, [.07, 0, 0], [.2, -.05, 0]),
      S('coal', .02, .21, -.045, 0),
      ...pair(s => [S('coal', .014, .09, .045, s * .052), L(o.coat, .026, .008, [0, .06, s * .05], [-.05, .12, s * .13]), ...o.horn(s)]),
    ],
    ...Object.fromEntries([['a', .24], ['b', -.26]].flatMap(([k, x]) => [['l', -1], ['r', 1]].flatMap(([n, s]) => [
      [k + n, ['body', [x, -.02, s * .1], L(o.coat, .062, .036, [0, 0, 0], [k === 'b' ? -.04 : .02, -.28, 0])]],
      [
        k + n + 'd',
        [k + n, [k === 'b' ? -.04 : .02, -.28, 0], L(o.leg, .03, .02, [0, 0, 0], [0, -.3, 0]), S('coal', .028, .012, -.31, 0, 1.2, .7, 1)],
      ],
    ]))),
  },
  (P, u) => {
    const w = u.w * 7, m = u.mv, run = u.aim, eat = (1 - m) * u.wk;
    for (const [k, q] of [['al', 0], ['br', .3 + run * .2], ['ar', Math.PI - run * 2.5], ['bl', Math.PI + .3 - run * 2.2]]) {
      P[k].rz = sin(w + q) * (.55 + run * .35) * m;
      P[k + 'd'].rz = (k[0] === 'b' ? 1 : -1) * max0(sin(w + q + 1.4)) * (.7 + run * .5) * m;
    }
    P.body.y = Math.abs(sin(w)) * (.03 + run * .1) * m;
    P.body.rz = sin(w + .6) * run * .12 * m;
    P.neck.rz = -eat * 1.75 + sin(w) * .1 * m + run * .25 * m + sin(u.t * .7) * .05;
    P.head.rz = eat * (.75 + sin(u.t * 6) * .08) - run * .2 * m;
    P.neck.ry = (1 - m) * (1 - eat) * sin(u.t * .45) * .6;
  },
  { h: 1.3 }
);
grazer('c_ash', {
  coat: 'wool2', belly: 'pale', leg: 'dogb', tail: .02, mane: [L('dog', .05, .03, [-.07, .02, 0], [.08, .34, 0])],
  horn: s => [chain('horn', [[.02, .07, s * .03, .024], [-.03, .24, s * .06, .02], [-.13, .38, s * .1, .014], [-.27, .44, s * .13, .005]])],
});
grazer('c_rot', {
  coat: 'deer', belly: 'dogb', leg: 'dog', tail: .16, back: [-.2, -.05, .1].map(x => S('dogb', .02, x, .17, .06)),
  horn: s => [
    chain('horn3', [[.01, .07, s * .03, .02], [-.06, .24, s * .12, .016], [-.02, .42, s * .17, .006]]),
    L('horn3', .014, .004, [-.05, .22, s * .11], [.06, .32, s * .13]), L('horn3', .012, .004, [-.05, .3, s * .14], [-.14, .4, s * .19]),
  ],
});
grazer('c_aether', {
  coat: 'chitin', belly: 'frost', leg: 'frond', tail: -.05,
  back: [-.24, -.1, .04, .18].map((x, i) => L('petal', .02, .004, [x, .15, 0], [x - .06, .3 + i * .02, 0])),
  horn: s => [chain('frost', [[.05, .07, s * .02, .02], [.12, .22, s * .05, .014], [.1, .36, s * .06, .004]])],
});

// Birds. u.fire: 1 in the air, 0 on the ground; u.wk: pecking
const bird = (id, m, wing, head, beak, k = 1) => def(
  id,
  {
    body: [
      '', [0, .13 * k, 0], E(m, [0, 0, 0], [.14 * k, .065 * k, .07 * k]), L(m, .05 * k, .012 * k, [-.1 * k, 0, 0], [-.28 * k, .01, 0]),
      B(m, .13 * k, .012, .1 * k, -.26 * k, .01, 0),
      ...pair(s => L(beak, .008, .008, [0, -.05 * k, s * .03 * k], [.01, -.13 * k, s * .03 * k])),
    ],
    head: [
      'body', [.12 * k, .04 * k, 0], L(head, .04 * k, .034 * k, [0, 0, 0], [.05 * k, .05 * k, 0]), S(head, .045 * k, .06 * k, .06 * k, 0),
      L(beak, .018 * k, .004, [.09 * k, .06 * k, 0], [.16 * k, .04 * k, 0]),
    ],
    wl: ['body', [.02 * k, .03 * k, -.05 * k], E(wing, [-.02 * k, 0, -.13 * k], [.08 * k, .012, .14 * k])],
    wr: ['body', [.02 * k, .03 * k, .05 * k], E(wing, [-.02 * k, 0, .13 * k], [.08 * k, .012, .14 * k])],
    wld: ['wl', [0, 0, -.24 * k], E(wing, [-.05 * k, 0, -.13 * k], [.07 * k, .01, .15 * k])],
    wrd: ['wr', [0, 0, .24 * k], E(wing, [-.05 * k, 0, .13 * k], [.07 * k, .01, .15 * k])],
  },
  (P, u) => {
    const f = u.fire, beat = sin(u.w * 11) * (sin(u.t * .8 + u.w * .05) > -.2 ? 1 : .15);
    for (const [n, s] of [['wl', 1], ['wr', -1]]) {
      P[n].rx = s * f * (beat * .65 + .12);
      P[n + 'd'].rx = s * f * (sin(u.w * 11 - .9) * .5 * Math.abs(beat));
      P[n].ry = -s * (1 - f) * 1.35;
      P[n + 'd'].ry = -s * (1 - f) * .3;
    }
    P.head.rz = -(1 - f) * u.wk * max0(sin(u.t * 9)) * 1.3;
    P.body.y = f * beat * -.03;
  },
  { h: .3 * k }
);
bird('c_vulture', 'plume', 'plume', 'pink', 'beak', 1.7);
bird('c_crow', 'plume', 'plume', 'plume', 'coal', 1.05);
// A ray that swims through the cold air of the plateau
def(
  'c_ray',
  {
    body: [
      '', [0, .2, 0], E('chitin', [0, 0, 0], [.34, .07, .15]), E('petal', [.16, -.03, 0], [.1, .03, .07]),
      ...pair(s => [L('frost', .025, .008, [.3, 0, s * .06], [.46, -.02, s * .1]), S('glowB', .018, .26, .04, s * .08)]),
      chain('chitin', [[-.3, 0, 0, .035], [-.62, .02, 0, .02], [-1, -.02, 0, .006]]), S('petal', .03, -1, -.02, 0),
    ],
    wl: ['body', [0, 0, -.1], E('chitin', [-.03, 0, -.17], [.24, .03, .2]), L('petal', .012, .005, [.12, .025, -.05], [-.05, .02, -.34])],
    wr: ['body', [0, 0, .1], E('chitin', [-.03, 0, .17], [.24, .03, .2]), L('petal', .012, .005, [.12, .025, .05], [-.05, .02, .34])],
    wld: ['wl', [0, 0, -.32], E('chitin', [-.08, 0, -.12], [.15, .02, .17])],
    wrd: ['wr', [0, 0, .32], E('chitin', [-.08, 0, .12], [.15, .02, .17])],
  },
  (P, u) => {
    for (const [n, s] of [['wl', 1], ['wr', -1]]) { P[n].rx = s * sin(u.w * 3) * .4; P[n + 'd'].rx = s * sin(u.w * 3 - .8) * .55; }
    P.body.rz = sin(u.w * 3 - 1) * .07;
  },
  { h: .5 }
);

// Small things under stones: many legs, one shell
const crawler = (id, shell, leg, o = []) => def(
  id,
  {
    body: ['', [0, .07, 0], E(shell, [-.02, .02, 0], [.12, .055, .085]), E(leg, [.1, .01, 0], [.05, .035, .045]), ...o],
    ...Object.fromEntries([0, 1, 2].flatMap(i => pair(s => [
      [
        `l${i}${s > 0 ? 'r' : 'l'}`,
        [
          'body', [.06 - i * .06, 0, s * .06], L(leg, .012, .008, [0, 0, 0], [0, .035, s * .07]),
          L(leg, .008, .004, [0, .035, s * .07], [0, -.07, s * .13]),
        ],
      ],
    ]))),
  },
  (P, u) => {
    for (let i = 0; i < 3; i++) for (const s of ['l', 'r']) {
      const q = u.w * 26 + i * 2.1 + (s === 'l' ? 3.1 : 0);
      P['l' + i + s].ry = sin(q) * .5 * u.mv;
      P['l' + i + s].rx = max0(sin(q + 1.5)) * .25 * u.mv * (s === 'l' ? 1 : -1);
    }
  },
  { h: .15 }
);
crawler('c_scorp', 'rust', 'dry', [
  chain('rust', [[-.12, .02, 0, .03], [-.22, .1, 0, .024], [-.2, .2, 0, .018], [-.1, .22, 0, .006]]),
  ...pair(s => [L('dry', .014, .012, [.1, 0, s * .04], [.18, 0, s * .1]), E('rust', [.21, 0, s * .09], [.04, .015, .022])]),
]);
crawler('c_beetle', 'shell', 'coal', [
  ...pair(s => L('coal', .008, .003, [.13, .02, s * .02], [.22, .06, s * .06])), S('glowG', .016, -.12, .03, 0),
]);
crawler('c_crab', 'frost', 'frond', [
  ...ringOf(5, a => L('petal', .012, .003, [ca(a) * .05 - .02, .06, sa(a) * .04], [ca(a) * .09 - .02, .13, sa(a) * .08])),
]);
