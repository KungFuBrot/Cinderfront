// The works where super units are put together. What stands in them while it is being built is drawn by assemble() in src/render/works.js
import { C, L, ca, sa, B, pair, S, ringOf, chain, R, T, E, place } from '../../shapes.js';
import { def, sin, spike, twitch, skull, abs, ss, rise, fan } from '../kit.js';
import { yard, mast, crate, drum, brazier, bulbs, trophy, man, row, Q, chim } from './survivors.js';
import { claws, floor, cable, slits } from './robots.js';
import { hub, leaves, bones, plant, parts } from './elites.js';
import { roots, rib, arm, writhe, bulb, thorn, lub, cb, flat, hh, stones, pads, badge, head, relic, COLD } from './mutants.js';
import { leaf, flower, grass, fern, lantern } from '../garden.js';

// Four masts, two rails, a crane on top, and the whole village on the scaffolding
def(
  's_yard',
  {
    base: [
      '', [0, 0, 0], ...yard(5, 4), Q('char', 4.3, .05, 2.7, 0, .09, 0), ...pair(s => B('iron', 4.7, .07, .09, 0, .13, s * 1.0)),
      ...row(8, i => Q('dry', .16, .06, 2.6, -2.0 + i * .57, .1, 0)),
      ...pair(a => pair(b => mast(a * 2.2, b * 2.18, .24, .17, 0, 4.0, 4, 'iron', .05))),
      ...pair(s => [
        B('rust', 4.9, .18, .2, 0, 4.08, s * 2.18), B('iron', 4.9, .05, .1, 0, 4.2, s * 2.18),
        ...bulbs([-2.2, 4.0, s * 2.1], [2.2, 4.0, s * 2.1], 9, .4),
      ]),
      // scaffolding only at the back: everybody wants to see her
      ...[-1].flatMap(s => [
        Q('wood', 3.9, .06, .42, 0, 1.55, s * 2.06), Q('wood', 3.9, .06, .42, 0, 2.75, s * 2.06),
        ...row(4, i => [
          L('wood', .035, .035, [-1.5 + i, 0, s * 1.92], [-1.5 + i, 2.75, s * 1.92]),
          L('rope', .012, .012, [-1.5 + i, 3.15, s * 2.24], [-.5 + i, 3.1, s * 2.24]),
        ]),
        L('wood', .03, .03, [1.7, 0, s * 2.42], [1.2, 2.75, s * 2.3]), L('wood', .03, .03, [1.95, 0, s * 2.42], [1.45, 2.75, s * 2.3]),
        ...row(7, i => L('dry', .018, .018, [1.63 - i * .07, .3 + i * .38, s * 2.4], [1.9 - i * .07, .3 + i * .38, s * 2.4])),
      ]),
      man(-.4, .05, 2.3, .98, -1.57, 'olive', { hair: 'redhair' }), man(.7, 1.6, -2.06, .92, 1.57, 'denim', { beard: 1 }),
      man(-1.4, 2.8, -2.04, .9, 1.2, 'wool', {}),
      man(2.45, .05, .9, .98, 2.9, 'leather', { hair: 'chest' }), ...crate(-2.42, 1.2, .36, .3), ...crate(-2.4, .8, .28, .8),
      ...drum(2.5, -.6), ...drum(2.42, -.95, 'team'),
      ...brazier(2.45, .2), ...trophy(-2.45, -1.4, 1.3), B('wood', .08, .5, 1.9, 2.32, 3.72, 0),
      ...place(skull('glowO'), 2.4, 3.72, 0, 1.5), ...chim(-2.4, -.3, 2.6, .15),
    ],
    bridge: [
      'base', [0, 4.28, 0], B('hazard', .26, .2, 4.6, 0, .08, 0),
      ...pair(s => [B('dark', .5, .16, .26, 0, 0, s * 2.18), C('char', .07, .07, .1, 0, .22, s * 1.9, 1.57)]),
    ],
    trolley: [
      'bridge', [0, 0, 0], B('rust', .42, .22, .4, 0, -.06, 0), C('iron', .1, .1, .46, 0, .1, 0, 1.57), S('glowO', .05, .22, -.05, 0),
    ],
    hook: [
      'trolley', [0, -.15, 0], L('iron', .018, .018, [0, 0, 0], [0, -.62, 0]), B('hazard', .16, .16, .1, 0, -.68, 0),
      R('iron', .08, .025, 0, -.84, 0, 0, 0, .6),
    ],
  },
  (P, u) => {
    const w = u.wk;
    P.bridge.x = sin(u.t * .5) * 1.7 * (.25 + .75 * w);
    P.trolley.z = sin(u.t * .83 + 1) * 1.1 * (.2 + .8 * w);
    P.hook.y = -.1 - (1 + sin(u.t * 1.2)) * .3 * w;
    P.hook.rx = sin(u.t * 2.1) * .07;
  },
  {
    h: 4.6, smoke: [[-2.4, 2.8, -.3, .2]],
    signs: [
      ['fire', 'base', 2.45, .5, .2, .5], ['pool', 'base', 0, 0, 0, 3.6, [1, .5, .18], .3], ['weld', 'base', -.9, 1.7, 1.3],
      ['weld', 'base', .8, 1.5, -1.3],
    ],
  }
);

// Something deep looks up. Half of what bends over the water are fiddleheads as high as a house, the other half are ribs, and all of them
// open while it grows
cb(
  'm_womb', 3.4,
  flat({
    base: [
      '', [0, 0, 0], roots(15, 2.4, 'oak', .13, .2, .84), head(-2.0, .55, .9, 2.7, 2.2), head(-2.15, .4, -.35, 3.4, 1.3), head(-1.25, .42, 1.9, 2.1, 1.1), ringOf(18, (a, i) => E(ca(a) < -.1 ? 'gaunt' : i % 3 ? 'grove' : 'moss', [ca(a) * 2.26, .12, sa(a) * 2.26], [.36, .26 + i % 2 * .05, .32])),
      { ...S('abyss', 1.98, 0, .3, 0, 1, .045, 1), hard: 1 }, stones(20, 1.9, 0, 0, .19), pads([[1.2, .7, .3], [1.45, .2, .2], [-1.25, .8, .28], [-1.0, 1.25, .18], [-1.3, -.7, .3], [.75, -1.3, .26], [1.15, -1.0, .18], [.2, 1.5, .24], [-.3, -1.5, .2]], .4),
      row(26, i => { // reeds in three thickets
        const a = [.9, 2.9, 5.0][i % 3] + (hh(i) - .5) * .7, r = 1.72 + hh(i + 4) * .25, h = .6 + hh(i + 9) * .6;
        return i % 2 ? grass(ca(a) * r, .3, sa(a) * r, 4, .7) : [L('grove', .018, .01, [ca(a) * r, .2, sa(a) * r], [ca(a) * r * 1.03, .3 + h, sa(a) * r * 1.03]), L('chest', .04, .034, [ca(a) * r * 1.03, .3 + h, sa(a) * r * 1.03], [ca(a) * r * 1.035, .5 + h, sa(a) * r * 1.035])];
      }),
      ringOf(9, (a, i) => (i % 2 ? fern(ca(a + .2) * 2.35, .25, sa(a + .2) * 2.35, 7, .42) : flower(['rose', 'lily', 'dusk'][i % 3], [ca(a) * 2.35, .5, sa(a) * 2.35], [ca(a), 1.2, sa(a)], .16, 7))), ringOf(6, a => badge(a + .5, 2.36, .6, .24)),
    ],
    ...parts(8, i => {
      const a = i * .785 + .39, c = ca(a), s = sa(a), m = i % 2 ? 'grove' : 'grove2', p = [[.02, 0], [.3, .8], [.28, 1.6], [0, 2.2], [-.42, 2.45], [-.7, 2.2], [-.62, 1.92], [-.42, 1.98]].map(([r, y]) => [c * r, y, s * r]);
      if (c < 0) return ['r' + i, [ // a rib with thorns, and moss that has begun to climb it
        'base', [c * 2.2, .3, s * 2.2], chain('bone2', p.slice(0, 6).map((q, j) => [...q, [.15, .13, .11, .085, .055, .012][j]])), E('moss', [c * .1, .25, s * .1], [.2, .3, .2]),
        row(4, j => L('bone2', .05, .006, p[j + 1], p[j + 1].map((v, k) => v + [c * .34, .2, s * .34][k]))), i % 2 ? relic(p[4], .35, a, .9) : [],
      ]];
      return ['r' + i, [
        'base', [c * 2.2, .3, s * 2.2], chain(m, p.map((q, j) => [...q, [.1, .085, .07, .055, .05, .045, .04, .03][j]])),
        p.slice(1, 6).flatMap((q, j) => [-1, 1].map(k => leaf(j % 2 ? 'grove' : 'fern', q, [q[0] - s * k * (.52 - j * .06), q[1] - .1, q[2] + c * k * (.52 - j * .06)], .1, .2))), S('honey', .05, ...p[7]), ...(i % 2 ? lantern(p[4], .3, 'glowC') : []),
      ]];
    }),
    ...arm('a', 'base', [2.2, .3, 1.0], .4, 5, .4, .09, .5, -.2, 'vine', bulb(.12)),
    ...arm('b', 'base', [-2.2, .3, -1.0], 3.5, 5, .4, .09, .5, -.2, 'gaunt', thorn(.28, .05)),
    ...arm('c', 'base', [-1.1, .3, 2.2], 2.0, 5, .38, .08, .55, -.22, 'gaunt', thorn(.26, .05)),
    ...arm('d', 'base', [1.1, .3, -2.2], 5.2, 5, .38, .08, .55, -.22, 'vine', bulb(.11, 'bloom')),
  }),
  (P, u) => {
    for (let i = 0; i < 8; i++) {
      const a = i * .785 + .39, k = -.12 + u.wk * .42 + sin(u.t * 1.1 + i) * .03 + lub(u.t) * .03;
      P['r' + i].rz = -ca(a) * k;
      P['r' + i].rx = sa(a) * k;
    }
    for (const [i, n] of ['a', 'b', 'c', 'd'].entries()) writhe(P, n, 5, u.t + i * 2.7, 1 + u.wk * .6, .17);
  },
  { signs: [['pool', 'base', 0, 0, 0, 4.4, COLD, .4], ['mist', 'base', 0, .5, 0, 1.7, [.3, .5, .46]], ['spores', 'base', 0, 1, 0, 3]] }
);

// Four arms that never miss, and a ring of light that measures every part twice
def(
  'r_forge',
  {
    base: [
      '', [0, 0, 0], ...floor(8, 2.42, .24, .39), ...claws(8, 2.3, .42), R('glowR', 1.62, .03, 0, .27, 0, 1.57, 0, 0, 48),
      R('gun', 1.75, .07, 0, .26, 0, 1.57, 0, 0, 48),
      ...ringOf(16, a => B('runR', .26, .03, .05, ca(a) * 1.18, .28, sa(a) * 1.18, 0, -a, 0)),
      ...ringOf(8, a => S('blinkR', .05, ca(a) * 2.08, .34, sa(a) * 2.08)),
      ...pair(s => T('team', [1.0, .05], [.7, .05], .5, 0, .42, s * 2.3, s * -.4)),
      ...[[-2.3, 0], [2.3, 0]].flatMap(([x]) => [
        T('gun', [.5, .8], [.24, .4], 3.4, x, 1.8, 0), ...slits(11, x - Math.sign(x) * .2, .8, 0, .34, .24, 1),
        spike(.08, [x, 3.4, 0], [x * 1.05, 4.3, 0], 'plate'), S('blinkR', .07, x, 3.55, 0),
      ]),
      ...cable([[-1.9, .3, 1.2], [-2.3, .12, 1.7], [-2.7, .05, 1.6]]), ...cable([[1.9, .3, -1.2], [2.3, .12, -1.7], [2.7, .05, -1.6]]),
    ],
    ...Object.fromEntries([0, 1, 2, 3].flatMap(i => {
      const a = i * 1.571 + .785, c = ca(a), s = sa(a);
      return [
        [
          'A' + i,
          [
            'base', [c * 2.25, .25, s * 2.25], C('char', .3, .36, .3, 0, .1, 0, 0, 0, 0, 14),
            L('gun', .17, .13, [0, .15, 0], [c * .25, 1.7, s * .25]), L('plate', .07, .05, [c * .2, .3, s * .2], [c * .42, 1.6, s * .42]),
            S('char', .19, c * .25, 1.7, s * .25),
          ],
        ],
        [
          'B' + i,
          [
            'A' + i, [c * .25, 1.7, s * .25], L('gun', .13, .1, [0, 0, 0], [-c * .55, .95, -s * .55]),
            L('silver', .035, .035, [c * .1, 0, s * .1], [-c * .4, .9, -s * .4]), S('char', .14, -c * .55, .95, -s * .55),
          ],
        ],
        [
          'C' + i,
          [
            'B' + i, [-c * .55, .95, -s * .55], L('plate', .09, .05, [0, 0, 0], [-c * .55, -.35, -s * .55]),
            spike(.03, [-c * .5, -.3, -s * .5], [-c * .82, -.62, -s * .82]), S('glowR', .06, -c * .62, -.42, -s * .62),
          ],
        ],
      ];
    })),
    halo: [
      'base', [0, .5, 0], R('gun', 2.0, .06, 0, 0, 0, 1.57, 0, 0, 52), R('glowR', 1.9, .02, 0, 0, 0, 1.57, 0, 0, 52),
      ...ringOf(12, a => T('plate', [.2, .24], [.1, .14], .14, ca(a) * 2.0, 0, sa(a) * 2.0, 0, -a, 0)),
    ],
  },
  (P, u) => {
    const k = u.wk;
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + .785, q = twitch(u.t, i * 3 + 1, .8) * k, z = twitch(u.t, i * 3 + 2, .6) * k;
      P['A' + i].ry = q * .35;
      P['B' + i].rz = ca(a) * (.25 - k * .35 + z * .3);
      P['B' + i].rx = -sa(a) * (.25 - k * .35 + z * .3);
      P['C' + i].rz = ca(a) * z * .5;
      P['C' + i].rx = -sa(a) * z * .5;
    }
    P.halo.y = k * ((u.made ?? .5) * 4.6 + sin(u.t * 2.4) * .22);
    P.halo.ry = u.t * (.3 + k);
  },
  {
    h: 4.4,
    signs: [
      ['pool', 'base', 0, 0, 0, 3.8, [1, .12, .05], .34], ['arc', 'C0', -.4, -.4, -.4, 'C2', .4, -.4, .4, [1, .3, .14], 1.4],
      ['weld', 'C1', .45, -.4, -.45], ['weld', 'C3', -.45, -.4, .45],
    ],
  }
);

// A shipyard that weighs nothing: four white pylons, and a ship between them that is still mostly light
const PYLON = [[1.95, .32, .3], [2.4, 1.3, .24], [2.5, 2.4, .18], [2.25, 3.5, .12], [1.75, 4.4, .05]],
  // one half of a pylon, seen from the side: white bones, a thread of gold on the inside, lamps
  pylon = (l, a, b) => [
    ...bones(l), ...l.slice(1).map(([r, y, w], i) => L('gold', .022, .022, [l[i][0] - l[i][2], l[i][1], 0], [r - w, y, 0])),
    ...row(b - a, i => S('runB', .05, 2.02 + sin((a + i) * .55) * .22, .8 + (a + i) * .5, 0)),
  ];
def(
  'e_dock',
  {
    base: [
      '', [0, 0, 0], ...hub(2.36, .32), C('navy', 1.3, 1.3, .02, 0, .4, 0, 0, 0, 0, 44),
      R('glowB', 1.25, .03, 0, .41, 0, 1.57, 0, 0, 52), R('gold', .9, .014, 0, .415, 0, 1.57, 0, 0, 44),
      ...ringOf(16, a => T('runB', [.2, .05], [.13, .03], .015, ca(a) * 1.07, .41, sa(a) * 1.07, 0, -a, 0)),
    ],
    ...leaves(8, 2.36, .32),
    ...parts(4, i => {
      const a = .785 + i * 1.5708;
      return ['f' + i, ['base', [ca(a) * 1.95, .32, sa(a) * 1.95], ...place([...pylon(PYLON.slice(0, 3), 0, 4), T('team', [.06, .5], [.04, .24], .9, 2.72, 1.7, 0, 0, 0, .1)], -1.95, -.32, 0)]];
    }),
    ...parts(4, i => ['g' + i, ['f' + i, [.55, 2.08, 0], ...place([...pylon(PYLON.slice(2), 4, 6), S('glowB', .12, 1.72, 4.46, 0)], -2.5, -2.4, 0)]]),
    deco: ['base', [0, 0, 0], ...plant(2.1, .36, 0, .9), ...plant(-2.1, .36, 0, .8), ...plant(0, .36, 2.1, .75)],
    hoop: [
      'base', [0, 2.4, 0], R('gold', 2.0, .02, 0, 0, 0, 1.57, 0, 0, 60), R('glowB', 1.92, .016, 0, 0, 0, 1.57, 0, 0, 60),
      ...ringOf(8, a => S('cera', .07, ca(a) * 1.97, 0, sa(a) * 1.97, 1.4, .7, 1)),
    ],
    ...parts(4, i => [
      'd' + i,
      [
        'base', [0, 2.5, 0], S('cera', .1, 2.2, 0, 0, 1.4, .6, 1), S('glowB', .035, 2.1, -.04, 0),
        L('silver', .016, .01, [2.12, 0, 0], [1.9, -.08, 0]),
        ...pair(s => T('navy', [.12, .02], [.06, .02], .16, 2.2, .02, s * .12, s * 1.4)),
      ],
    ]),
  },
  (P, u) => {
    const o = u.out ?? 1;
    fan(P, u, 8, 0);
    P.hoop.y = (abs(((u.t * .22) % 2) - 1) - .5) * 2.4 * u.wk;
    P.hoop.s = Math.max(.001, ss(o, .78, .94) * (1 + sin(u.t * 1.3) * .01));
    rise(P.deco, ss(o, .86, 1), 1);
    for (let i = 0; i < 4; i++) {
      P['f' + i].ry = -.785 - i * 1.5708;
      rise(P['f' + i], ss(o, .2 + i * .03, .44 + i * .03), 2.65);
      P['g' + i].rz = 2.52 * (1 - ss(o, .46 + i * .04, .7 + i * .04));
      P['d' + i].ry = u.t * (i % 2 ? -.6 : .5) * (.4 + u.wk) + i * 1.57;
      P['d' + i].y = sin(u.t * 1.1 + i * 1.9) * (.3 + .6 * u.wk);
      P['d' + i].s = Math.max(.001, ss(o, .92, 1));
    }
  },
  {
    h: 4.7,
    signs: [
      ['pool', 'base', 0, 0, 0, 4, [.3, .66, 1], .4], ['weld', 'd0', 1.9, -.1, 0], ['weld', 'd1', 1.9, -.1, 0], ['weld', 'd2', 1.9, -.1, 0],
      ['weld', 'd3', 1.9, -.1, 0],
    ],
  }
);

// A root that breaks out of the ground and feels for something to hold
def(
  'fx_root',
  {
    a: ['', [0, 0, 0], L('sinew', .2, .15, [0, -.6, 0], [.1, .5, 0]), E('flesh', [0, 0, 0], [.34, .2, .34])],
    b: [
      'a', [.1, .5, 0], L('sinew', .15, .11, [0, 0, 0], [.16, .6, 0]),
      ...pair(s => L('bone', .035, .004, [.08, .3, s * .1], [.0, .52, s * .3])),
    ],
    c: ['b', [.16, .6, 0], L('tent', .11, .06, [0, 0, 0], [.34, .42, 0]), L('bone', .03, .004, [.2, .25, 0], [.1, .55, .1])],
    d: ['c', [.34, .42, 0], L('bone', .06, .006, [0, 0, 0], [.42, .02, 0])],
  },
  (P, u) => {
    P.a.rx = sin(u.t * 1.3) * .14;
    P.b.rz = sin(u.t * 1.7) * .25 - .1;
    P.c.rz = sin(u.t * 2.1 + 1) * .4 - .3;
    P.d.rz = sin(u.t * 2.6 + 2) * .5 - .4;
  },
  { h: 2 }
);
