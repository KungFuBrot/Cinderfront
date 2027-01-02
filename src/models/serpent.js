// The Web Cobra: half snake, half spider. In front a cobra rises with its hood spread, in the middle it walks on eight legs, and behind it drags a
// snake's tail that ends in spinnerets. Its head has the jaws of the one and the eyes of the other
import { S, L, E, M, R, pair, paint, loft, chain, place, cut, ca, sa, fine } from '../shapes.js';
import { def, BEAST, sin, swing, nz, alive, max0, reach, raise, bristles } from './kit.js';
import { patch, lay } from './mutants.js';
import { shroom } from './garden.js';

// Where a leg starts, which way it points, how far its knee and its claw reach
const LEGS = [[.3, .95, .62, .66], [.12, .38, .6, .56], [-.08, -.3, .62, .58], [-.24, -.85, .68, .72]];
const leg = s => LEGS.flatMap(([x, a, up, out], i) => {
  const n = `l${i}${s > 0 ? 'r' : 'l'}`, c = sa(a), d = ca(a) * s, K = [c * up, .46, d * up], F = [c * out, -1.34, d * out];
  return [
    [n, [
      'body', [x, .02, s * .22], S('night', .12, 0, 0, 0), M('night', .08, .03, .055, [0, 0, 0], K), S('horn', .07, ...K),
      ...[.35, .65].map(t => paint(.9, .02, E('wasp', K.map(v => v * t), [.03, .1, .1]))),
      ...bristles('night', 4, k => [K.map((v, j) => v * (.3 + k * .18) + (j === 1 ? .05 : 0)), K.map((v, j) => v * (.24 + k * .18) + (j === 1 ? .17 : 0))], .012),
    ]],
    [n + 'd', [
      n, K, ...chain('horn', [[0, 0, 0, .062], [F[0] * .55, F[1] * .42, F[2] * .55, .047], [F[0] * .9, F[1] * .8, F[2] * .9, .032]]), L('bone2', .032, .004, [F[0] * .9, F[1] * .8, F[2] * .9], F),
      ...[.2, .42].map(t => paint(.9, .02, E('wasp', F.map((v, j) => v * (j === 1 ? t : t * 1.25)), [.09, .035, .09]))),
      ...[.3, .5, .7].map(t => L('horn', .017, .003, F.map((v, j) => v * (j === 1 ? t * .8 : t)), [F[0] * t + c * .16, F[1] * t * .8 + .1, F[2] * t + d * .16])),
    ]],
  ];
});
// A piece of snake from a to b: dark on top, pale plates below, yellow rings
const piece = (a, b, r0, r1, rings = 2) => {
  const at = t => a.map((v, i) => v + (b[i] - v) * t);
  return [
    L('serpent', r0, r1, a, b), ...Array.from({ length: rings }, (_, i) => { const t = (i + .5) / rings, r = r0 + (r1 - r0) * t; return paint(.95, .025, S('wasp', r * 1.12, ...at(t).map((v, j) => v + (j === 1 ? r * .5 : 0)), .32, 1, 1.1)); }),
  ];
};
// plates across the belly, seen from the front of a neck that stands upright
const belly = (pts, w) => pts.map(([x, y], i) => ({ ...E('pale', [x, y, 0], [.05, .036, w * (1 - i * .03)]), lay: 'belly' }));
const thread = (a, b, n = 3) => [L('lily', .007, .005, a, b), ...fine(Array.from({ length: n }, (_, i) => S('jelly', .016, ...a.map((v, j) => v + (b[j] - v) * (i + 1) / (n + 1)))))];

def(
  'm_cobra',
  {
    body: [
      '', [0, .88, 0],
      loft('night', 'x', [[-.46, .12, -.14, .16], [-.3, .18, -.19, .25], [-.05, .2, -.21, .29], [.18, .21, -.21, .28], [.36, .2, -.17, .22], [.5, .16, -.1, .16]]),
      ...lay('shell', pair(s => [E('horn', [.1, .15, s * .17], [.25, .06, .09], [s * .5, 0, 0]), E('horn', [-.22, .13, s * .15], [.16, .05, .08], [s * .5, 0, 0])])), paint(.6, .08, E('wasp', [.0, -.19, 0], [.34, .05, .14])),
      ...[.3, .12, -.06, -.24].map((x, i) => L('horn', .035, .005, [x, .2, 0], [x - .1, .36 - i * .02, 0])),
    ],
    n1: ['body', [.4, .06, 0], ...piece([-.1, -.02, 0], [.26, .24, 0], .24, .2), ...belly([[.16, -.02], [.27, .07]], .13)],
    n2: ['n1', [.26, .24, 0], ...piece([0, 0, 0], [.14, .42, 0], .2, .165), ...belly([[.17, .02], [.2, .11], [.225, .2], [.25, .29], [.27, .38]], .125)],
    // the hood: spread as soon as somebody comes near, with the sign of its owner on the back
    n3: [
      'n2', [.14, .42, 0], ...piece([0, 0, 0], [.03, .46, 0], .165, .13, 1),
      loft('serpent', 'y', [[-.22, .1, -.11, .16, 2.1], [-.06, .1, -.11, .34, 2.1], [.14, .1, -.1, .47, 2.1], [.31, .1, -.09, .43, 2.1], [.44, .1, -.07, .25, 2.1], [.5, .08, -.05, .13, 2]]),
      ...belly([[.11, -.06], [.115, .03], [.115, .12], [.115, .21], [.115, .3], [.12, .39]], .11), ...pair(s => [paint(.95, .03, E('wasp', [.09, .2, s * .3], [.06, .16, .06], [s * .25, 0, 0])), ...[0, 1, 2].map(i => cut(.02, L('serpent', .01, .01, [.11, -.02 + i * .09, s * .15], [.1, .08 + i * .1, s * .43])))]).flat(),
      paint(1, .03, E('team', [-.11, .24, 0], [.07, .14, .13])), ...pair(s => paint(1, .025, E('team', [-.1, .14, s * .27], [.07, .08, .08]))),
    ],
    head: [
      'n3', [.04, .5, 0],
      loft('serpent', 'x', [[-.16, .08, -.1, .1], [-.05, .16, -.1, .2], [.09, .15, -.07, .225], [.24, .1, -.05, .17], [.38, .065, -.045, .115], [.47, .03, -.04, .065]]),
      paint(.9, .03, E('wasp', [-.02, .14, 0], [.05, .06, .12])), ...pair(s => [
        // brows of horn over the two eyes of the snake, and six eyes of the spider around them
        ...lay('horn', [L('horn', .034, .012, [.25, .13, s * .11], [-.02, .2, s * .19])]), cut(.02, E('serpent', [.17, .075, s * .175], [.06, .035, .035])), { ...S('glowE', .036, .165, .075, s * .158), hard: 1 }, { ...E('coal', [.172, .077, s * .178], [.008, .032, .02]), hard: 1 },
        ...[[.29, .105, .05, .02], [.24, .135, .045, .015], [.36, .075, .045, .013]].map(([x, y, z, r]) => ({ ...S('gore', r, x, y, s * z), hard: 1 })), cut(.01, E('serpent', [.45, .025, s * .03], [.014, .01, .01])),
        // fangs as long as a hand, and the pincers of a spider beside them
        ...lay('fang', chain('bone2', [[.36, -.03, s * .055, .024], [.39, -.15, s * .055, .015], [.36, -.27, s * .05, .002]])),
        ...lay('horn', chain('horn', [[.2, -.05, s * .18, .045], [.36, -.13, s * .22, .034], [.47, -.2, s * .15, .02], [.5, -.23, s * .06, .003]])), ...bristles('night', 3, i => [[.24 + i * .05, -.06 - i * .03, s * .21], [.25 + i * .05, -.03 - i * .03, s * .29]], .01),
      ]),
    ],
    jaw: [
      'head', [.02, -.08, 0], loft('serpent', 'x', [[-.1, .02, -.05, .13], [.08, .01, -.06, .17], [.26, .0, -.05, .12], [.4, .0, -.03, .05]]), paint(1, .04, E('pink', [.16, .02, 0], [.22, .03, .13])), ...pair(s => [.2, .28, .35].map(x => L('bone2', .01, .002, [x, .0, s * (.13 - (x - .2) * .5)], [x + .01, .065, s * (.12 - (x - .2) * .5)]))),
    ],
    tongue: ['jaw', [.2, .03, 0], L('gore', .014, .012, [0, 0, 0], [.34, .0, 0]), ...pair(s => L('gore', .01, .002, [.34, 0, 0], [.46, .03, s * .07]))],
    // behind: first as thick as the belly of a spider, then more and more snake
    tail: [
      'body', [-.42, .02, 0], loft('night', 'x', [[-.78, .1, -.2, .17], [-.6, .2, -.24, .28], [-.34, .27, -.24, .34], [-.12, .2, -.17, .23], [.06, .1, -.1, .14]], [0, -.02, 0], [0, 0, .28]),
      patch([-.34, .14, 0], [.2, .1, .13], 1), ...pair(s => [0, 1].map(i => paint(.95, .035, E('wasp', [-.22 - i * .24, -.02 - i * .07, s * .3], [.045, .12, .08], [0, 0, .3])))).flat(), ...bristles('night', 6, i => [[-.14 - i * .1, .2 - i * .025, (i % 3 - 1) * .12], [-.2 - i * .1, .34 - i * .025, (i % 3 - 1) * .16]], .013),
      place([shroom(-.5, .1, .14, .045, 'mushb'), shroom(-.57, .06, .1, .035, 'mush')], 0, 0, 0),
    ],
    t2: ['tail', [-.7, -.26, 0], ...piece([.06, .02, 0], [-.46, -.26, 0], .2, .17, 3)], t3: ['t2', [-.46, -.26, 0], ...piece([0, 0, 0], [-.5, -.13, 0], .17, .135, 3)], t4: ['t3', [-.5, -.13, 0], ...piece([0, 0, 0], [-.5, -.015, 0], .135, .095, 3)],
    t5: [
      't4', [-.5, -.015, 0], ...piece([0, 0, 0], [-.44, .0, 0], .095, .05, 2), ...pair(s => L('pale', .026, .006, [-.42, .02, s * .025], [-.56, .05, s * .06])), L('pale', .026, .006, [-.42, .0, 0], [-.58, .0, 0]),
      place([thread([-.56, .05, .06], [-.95, -.03, .2]), thread([-.56, .05, -.06], [-.9, -.03, -.24])], 0, 0, 0),
    ],
    ...Object.fromEntries([-1, 1].flatMap(leg)),
  },
  (P, u) => {
    const w = u.w * 3.3, m = u.mv, n = (u.shots || 0) % 3, f = swing(u.a, .45), still = 1 - m, e = Math.max(u.engaged || 0, u.a < 1.5 ? 1 : 0), pre = u.a > .55 && u.a < 1.3 ? sin((u.a - .55) / .75 * 3.1416) : 0;
    for (let i = 0; i < 4; i++) {
      for (let s = -1; s < 2; s += 2) {
        const q = w + (i + (s > 0 ? 1 : 0)) * 3.1416, a = P[`l${i}${s > 0 ? 'r' : 'l'}`], b = P[`l${i}${s > 0 ? 'r' : 'l'}d`], t = max0(nz(u.t * .8 + i * 1.7, s * 2 + i) - .55) * still;
        a.ry = reach(q, .5) * .32 * m * s;
        a.rx = -(raise(q, .5) * .5 * m + t * .7) * s;
        b.rx = raise(q, .5) * .3 * m * s + t * .3 * s;
      }
    }
    // it strikes like a snake: back, and then the whole neck shoots forward. Every third time both front legs come down as well
    const up = n === 2 ? f : 0, bite = f * (n === 2 ? .7 : 1), side = n === 1 ? .3 : n === 0 ? -.3 : 0;
    P.l0l.rx += up * .8;
    P.l0r.rx -= up * .8;
    P.l0l.ry -= up * .5;
    P.l0r.ry += up * .5;
    P.body.rz = up * .16;
    P.body.y = sin(u.w * 6.6) * .02 * m + sin(u.t * 1.3) * .012;
    P.n1.rz = -.06 - m * .28 - bite * .5 + pre * .16;
    P.n2.rz = .1 + sin(u.t * 1.1) * .05 - m * .3 - bite * .62 + pre * .34;
    P.n3.rz = .08 + sin(u.t * 1.1 - .8) * .06 - m * .12 - bite * .35 + pre * .12;
    P.n1.ry = sin(u.t * .9) * .12 * still + pre * side;
    P.n2.ry = sin(u.t * .9 - .7) * .16 * still + sin(w * .5) * .1 * m;
    P.n3.ry = sin(u.t * .9 - 1.4) * .16 * still - sin(w * .5 - .6) * .14 * m - bite * side;
    P.n3.s = 1 + e * .07 + sin(u.t * 2.1) * .012;
    P.head.rz = -.12 + m * .58 + bite * 1.15 - pre * .5;
    P.head.ry = -sin(u.t * .9 - 1.4) * .3 * still;
    P.jaw.rz = -.06 - e * .16 - bite * .75 - pre * .2;
    const lick = max0(sin(u.t * 1.7)) * max0(sin(u.t * 23)) * (1 - f);
    P.tongue.x = -.26 + (lick > .1 ? .3 : 0);
    P.tongue.rz = sin(u.t * 31) * .12;
    // the tail follows in waves
    P.tail.ry = sin(u.t * .7) * .08 + sin(w * .6) * .12 * m;
    P.t2.ry = sin(u.t * .7 - .7) * .22 + sin(w * .6 - .8) * .26 * m;
    P.t3.ry = sin(u.t * .7 - 1.5) * .34 + sin(w * .6 - 1.7) * .36 * m;
    P.t4.ry = sin(u.t * .7 - 2.3) * .42 + sin(w * .6 - 2.6) * .42 * m;
    P.t5.ry = sin(u.t * .7 - 3.1) * .5 + sin(w * .6 - 3.4) * .46 * m;
    P.t5.rz = max0(sin(u.t * .6)) * .2 + e * (.35 + sin(u.t * 34) * .06);
    alive(P, u, { breath: 1.6, k: 1.2 });
  },
  { h: 2.3, ...BEAST, diag: 3.3, zone: { head: .5 }, relief: ['crease', .008] }
);
