// What the main buildings grow when they reach tier II and III
import { C, L, ca, sa, B, pair, S, ringOf, R, T, O, place, chain } from '../../shapes.js';
import { grows, sin, kick, spike, engine, ports, ss, rise } from '../kit.js';
import { Q, boards, sheet, chim, mast, crate, man, bulbs, row } from './survivors.js';
import { flower, leaf, fern, lantern, moth, tree } from '../garden.js';
import { fork, relic, crow, head } from './mutants.js';

// A second floor and a proper light, then the great gun Old Thunder on top of it
grows(
  's_hq',
  {
    up2: [
      2, 'base', [1.1, 1.28, -.35], Q('wood', 1.3, .08, 1.15, 0, .02, 0), Q('dark', 1.12, .7, .92, 0, .4, 0),
      ...boards(1.16, .74, 0, .05, .48),
      ...boards(.96, .74, .58, .05, 0, 1), ...boards(.96, .74, -.58, .05, 0, 1), ...sheet('rust', 1.34, .66, 0, .94, .26, .38),
      ...sheet('plate', 1.34, .66, 0, .94, -.26, -.38), B('glowO', .24, .22, .03, -.25, .42, .51), B('glowO', .24, .22, .03, .25, .42, .51),
      B('glowO', .03, .22, .24, .61, .42, 0), ...chim(-.35, -.2, 1.5, .1, .8), L('wood', .05, .045, [.4, .8, .3], [1.15, .98, .52]),
      L('rope', .014, .014, [1.1, .96, .5], [1.1, .1, .5]), ...crate(1.1, .5, .24, .4, -.12),
    ],
    watch2: [
      2, 'base', [-1.5, 1.72, .2], ...mast(0, 0, .26, .17, 0, 1.35, 2, 'wood', .035), Q('wood', .62, .05, .62, 0, 1.38, 0),
      ...pair(s => pair(q => L('iron', .014, .014, [s * .28, 1.4, q * .28], [s * .28, 1.66, q * .28]))),
      T('team', [.6, .6], [.05, .05], .34, 0, 2.2, 0),
      ...pair(s => pair(q => L('wood', .02, .02, [s * .24, 1.66, q * .24], [s * .24, 2.08, q * .24]))),
      man(0, 1.4, 0, .72, .6, 'olive', { hair: 'coalhair' }), S('glowO', .07, .2, 2.0, .2), ...bulbs([.2, 2.0, .2], [1.6, 1.6, .5], 5, .3),
    ],
    gun3: [
      3, 'base', [1.1, 2.42, -.35], C('iron', .5, .56, .14, 0, 0, 0, 0, 0, 0, 20), R('brass', .5, .03, 0, .08, 0, 1.57, 0, 0, 22),
      ...pair(s => [
        T('rust', [.7, .07], [.34, .06], .62, -.05, .36, s * .3), C('silver', .09, .09, .1, -.02, .56, s * .36, 1.57),
        S('gun', .05, -.02, .56, s * .42),
      ]),
      T('rust', [.05, .95], [.05, .7], .72, .34, .5, 0, 0, 0, .3), B('team', .02, .3, .36, .42, .52, 0, 0, 0, .3),
      ...crate(-.42, .3, .2, .2, .04),
      ...row(3, i => C('brass', .05, .05, .24, -.45 + i * .12, .2, -.34, 0, 0, 0, 10)), man(-.62, .05, -.05, .72, .2, 'wool', { beard: 1 }),
    ],
    tube3: [
      3, 'gun3', [-.02, .56, 0], C('gun', .16, .25, 2.5, .85, 0, 0, 0, 0, -1.57, 20), C('dark', .27, .3, .5, -.3, 0, 0, 0, 0, -1.57, 20),
      ...[.1, .55, 1.0].map(x => R('brass', .23 - x * .035, .025, x, 0, 0, 0, 1.57, 0, 20)),
      C('iron', .23, .23, .3, 2.05, 0, 0, 0, 0, -1.57, 18),
      ...ringOf(6, a => S('char', .035, 2.05, ca(a) * .23, sa(a) * .23)), C('char', .13, .13, .03, 2.21, 0, 0, 0, 0, -1.57, 16),
      L('copper', .04, .04, [-.4, .28, 0], [.9, .24, 0]),
    ],
  },
  (P, u) => {
    P.gun3.ry = sin(u.t * .23) * .9;
    P.tube3.rz = .42 + sin(u.t * .31) * .1;
    P.tube3.x = -kick(u.a, .5) * .35;
  }
);

// A ring of trees, half of them in blood red blossom and half of them dead, then the greatest blossom of them all opens on top, with a wreath
// of thorns around it
grows(
  'm_hq',
  {
    ribs2: [
      2, 'base', [0, .1, 0],
      ...ringOf(8, (a, i) => {
        const x = ca(a + .2) * 2.05, z = sa(a + .2) * 2.05, dead = x < -.1;
        return [
          dead ? [fork([x, -.1, z], [ca(a) * .12, .99, sa(a) * .12], .75, .13, 4, i * 1.9 + 1), i % 2 ? relic([x + ca(a) * .2, 1.7, z + sa(a) * .2], .5, a, 1) : crow(x, 1.75, z, a + 1), head(ca(a + .55) * 2.05, .3, sa(a + .55) * 2.05, a + .5, .9)]
            : [tree([x, 0, z], 1.5 + i % 2 * .3, [ca(a) * .14, sa(a) * .14], i % 2 ? 'rose' : 'grove', 90, i * 3 + 1, i % 2 ? '' : 'rose'), lantern([ca(a + .2) * 2.2, 1.45, sa(a + .2) * 2.2], .3, 'glowE'), fern(ca(a + .4) * 2.0, .1, sa(a + .4) * 2.0, 7, .42)],
          flower('team', [ca(a + .39) * 2.1, .42, sa(a + .39) * 2.1], [ca(a + .39), 1, sa(a + .39)], .22, 9),
        ];
      }).flat(9),
    ],
    crown3: [
      3, 'atria', [0, .62, 0],
      ...[
        flower('dusk', [0, 0, 0], [0, 1, 0], 1.3, 11, .45, 'glowE', .3), flower('rose', [0, .06, 0], [0, 1, 0], 1.0, 9, .85, 'glowE', .32), flower('lily', [0, .1, 0], [0, 1, 0], .6, 8, 1.1, 'glowE', .3),
        ringOf(9, (a, i) => leaf(ca(a) < 0 ? 'wilt' : 'grove', [ca(a) * .15, -.05, sa(a) * .15], [ca(a) * 1.25, .02 - i % 2 * .1, sa(a) * 1.25], .24, .22)), ringOf(10, (a, i) => [L('lily', .016, .012, [0, .1, 0], [ca(a) * .22, .82 + i % 3 * .1, sa(a) * .22]), S('honey', .055, ca(a) * .22, .86 + i % 3 * .1, sa(a) * .22)]),
        ringOf(12, a => chain('horn2', [[ca(a) * .7, -.12, sa(a) * .7, .06], [ca(a + .12) * 1.15, .12, sa(a + .12) * 1.15, .045], [ca(a + .2) * 1.45, .62, sa(a + .2) * 1.45, .004]])), place(moth('honey', 1.9), .9, 1.1, .4), place(moth('coal', 2.4), -.8, 1.35, -.5),
      ].flat(9),
    ],
  },
  (P, u) => { P.crown3.ry = u.t * .12; P.crown3.rz = sin(u.t * .9) * .04; }
);

// A second ring, then a third, and a needle that listens to the sky
grows(
  'r_hq',
  {
    halo2: [
      2, 'base', [0, 2.72, 0], R('gun', 2.05, .055, 0, 0, 0, 1.57, 0, 0, 44),
      ...ringOf(10, (a, i) => [
        T('plate', [.26, .36], [.12, .2], .16, ca(a) * 2.05, 0, sa(a) * 2.05, 0, -a, i % 2 * 3.14),
        B('runR', .05, .05, .22, ca(a + .31) * 2.05, 0, sa(a + .31) * 2.05, 0, -a - .31, 0),
        ...(i % 2 ? [spike(.06, [ca(a) * 2.1, 0, sa(a) * 2.1], [ca(a) * 2.62, .12, sa(a) * 2.62], 'plate')] : []),
      ]),
    ],
    halo3: [
      3, 'base', [0, 4.35, 0], R('gun', 1.45, .05, 0, 0, 0, 1.57, 0, 0, 38), R('glowR', 1.32, .018, 0, 0, 0, 1.57, 0, 0, 38),
      ...ringOf(6, a => [
        O('gun', .2, ca(a) * 1.45, 0, sa(a) * 1.45, .7, 1.9, .7), S('blinkR', .06, ca(a) * 1.45, .42, sa(a) * 1.45),
        L('char', .025, .025, [ca(a) * 1.4, 0, sa(a) * 1.4], [ca(a) * .3, .55, sa(a) * .3]),
      ]),
    ],
    needle3: [
      3, 'base', [0, 4.9, 0], C('char', .2, .3, .3, 0, 0, 0, 0, 0, 0, 10), spike(.14, [0, .1, 0], [0, 2.1, 0], 'plate'),
      ...[.4, .8, 1.2].map((y, i) => R('glowR', .26 - i * .06, .022, 0, y, 0, 1.57, 0, 0, 20)), S('blinkR', .07, 0, 2.1, 0),
    ],
  },
  (P, u) => {
    P.halo2.ry = -u.t * .35;
    P.halo2.rx = -.16 + sin(u.t * .47) * .1;
    P.halo3.ry = u.t * .8;
    P.halo3.y = sin(u.t * .9) * .12;
    P.needle3.ry = u.t * .3;
  }
);

// Fins that unfold, then a spire with a line to the fleet
grows(
  'e_hq',
  {
    ...Object.fromEntries([-1, 1].map((s, i) => ['fin2' + 'ab'[i], [ // folded they lie across the back of the ship
      2, 'base', [-.55, 1.98, s * .42], ...place([
        T('cera', [1.25, .1], [.5, .05], 1.75, -.25, .95, s * .92, s * .42, 0, 0, -.45),
        T('gold', [.05, .11], [.04, .06], 1.75, .36, .95, s * .92, s * .42, 0, .22),
        T('team', [.62, .115], [.36, .07], .62, -.3, 1.02, s * .95, s * .42, 0, 0, -.16), S('blinkB', .05, -.72, 1.86, s * 1.32),
        T('navy', [.6, .06], [.3, .04], .5, -.3, .26, s * .72, s * .3), ...engine(-1.25, .12, s * 1.32, .17),
        ...ports(6, -.6, .15, .5, s * .78),
      ], 0, -.23, s * -.42),
    ]])),
    bay2: [2, 'base', [.5, 1.13, 0], ...pair(s => B('glowB', .7, .3, .03, 0, 0, s * .88))], // the light of the hangar
    spire3: [
      3, 'base', [-.72, 2.9, 0], C('cera', .16, .32, .5, 0, .1, 0, 0, 0, 0, 24), L('cera', .13, .03, [0, .3, 0], [0, 2.1, 0]),
      R('gold', .24, .02, 0, .36, 0, 1.57, 0, 0, 28),
      S('glowB', .12, 0, 2.16, 0), ...ringOf(3, a => L('gold', .02, .008, [ca(a) * .2, .4, sa(a) * .2], [ca(a) * .52, 1.5, sa(a) * .52])),
    ],
    ring3: [
      3, 'spire3', [0, 1.35, 0], R('gold', .62, .02, 0, 0, 0, 1.57, 0, 0, 40), R('glowB', .72, .014, 0, .05, 0, 1.57, 0, 0, 40),
      ...ringOf(4, a => S('cera', .06, ca(a) * .67, 0, sa(a) * .67, 1.4, .7, 1)),
    ],
  },
  (P, u) => { // u.grow: how far the newest parts have come out
    const o = u.out ?? 1, k = u.grow ?? 1, f = ss(o, .3, .7) * ss(k, .12, .85), up = ss(o, .5, .9) * ss(k, .08, .62);
    if (u.tier > 1.9) {
      P.fin2a.rx = 2.05 * (1 - f) + sin(u.t * .5) * .008;
      P.fin2b.rx = -P.fin2a.rx;
      P.fin2a.s = P.fin2b.s = Math.max(.001, ss(k, 0, .14));
      P.bay2.s = Math.max(.001, ss(k, .7, .9));
    }
    if (u.tier > 2.9) {
      P.spire3.s = 1;
      rise(P.spire3, up, 2.3);
      P.ring3.s = Math.max(.001, ss(k, .66, .95) * ss(o, .85, 1));
      P.ring3.ry = u.t * .9;
      P.ring3.rx = sin(u.t * .7) * .16;
      P.ring3.y = sin(u.t * 1.1) * .16;
    }
  }
);
