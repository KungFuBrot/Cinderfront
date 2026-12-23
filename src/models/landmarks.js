// Landmarks: large things that everybody on the map remembers. Nobody walks through them (LANDMARKS in map.js holds their footprint).
import * as THREE from '../../vendor/three.module.js';
import { B, C, S, L, R, O, T, E, chain, pair, ringOf, ca, sa, sh, gear, place, put, lazy, at } from '../shapes.js';
import { head, jacket, collar, sleeve, hips, thigh, shin } from '../people.js';
import { def, statue } from './kit.js';
import { crown } from './plants.js';

const mark = (id, h, shapes, o = {}) => def(id, { a: ['', [0, 0, 0], ...shapes.flat(9)] }, null, { h, ...o });
const boulder = (r, x, y, z, m = 'rock', sx = 1, sy = 1, sz = 1) => sh(
  new THREE.DodecahedronGeometry(r), m, x, y, z, r * 9, x * 3 + z, 0, sx, sy, sz
);
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1), i)).flat(9);

// The bones of something that was too large for this planet
const spine = x => 1 + 2.6 * Math.max(0, Math.sin(Math.min(1, (x + 6.6) / 8) * 1.9)) ** .8;
mark('l_ribs', 5, [
  ring(19, t => {
    const x = -7 + t * 10.6, y = spine(x), k = .55 + .5 * Math.sin(t * 2.6);
    return [
      E('bone', [x, y, 0], [.27 * k + .1, .24 * k, .26 * k]), L('bone', .13 * k, .04, [x, y + .1, 0], [x - .3, y + .85 * k, 0]),
      t > .3 && t < .85 ? pair(s => L('bone', .09, .03, [x, y, s * .1], [x - .15, y + .05, s * .5])) : [],
    ];
  }),
  ring(9, (t, i) => pair(s => {
    const x = -3.4 + t * 5.6, k = .62 + .5 * Math.sin(t * 2.6 + .35), y = spine(x),
      end = (i === 2 && s > 0) || (i === 6 && s < 0) ? 1.25 : 2.9;
    return chain('bone', Array.from({ length: 9 }, (_, j) => {
      const a = j / 8 * end;
      return [
        x + .5 * a - .12 * a * a, y * (.46 + .54 * Math.cos(a)),
        s * 2.5 * k * Math.sin(Math.min(1.5, a * .8)) * (a > 2 ? 1 - (a - 2) * .28 : 1), .15 * (1 - a * .22),
      ];
    }));
  })),
  // skull: a long snout, horns that sweep back
  E('bone', [4.7, 1.62, 0], [1.05, .72, .82]), E('bone', [5.9, 1.25, 0], [1.25, .44, .52]), E('bone', [7, 1.05, 0], [.6, .3, .36]),
  E('bone', [4.1, 1.95, 0], [.6, .42, .7]),
  L('bone', .1, .06, [4.6, 2.22, 0], [6.9, 1.42, 0]),
  pair(s => [
    E('char', [5.15, 1.78, s * .7], [.24, .17, .12]), L('bone', .1, .14, [4.75, 2.12, s * .55], [5.6, 1.92, s * .52]),
    L('bone', .13, .1, [4.6, 1.25, s * .8], [5.9, 1.12, s * .55]), E('char', [7.15, 1.3, s * .15], [.13, .05, .06]),
    chain('bone', [
      [4.2, 2.05, s * .55, .27], [3.5, 2.55, s * 1.15, .24], [2.8, 2.6, s * 1.75, .2], [2.25, 2.2, s * 2.15, .15],
      [2.05, 1.65, s * 2.25, .1], [2.2, 1.15, s * 2.15, .04],
    ]),
    chain('bone', [[4.1, .85, s * .72, .2], [5.2, .42, s * .55, .15], [6.4, .3, s * .34, .12], [7.2, .42, s * .12, .1]]),
    ring(8, t => [
      L('bone', .055, .012, [5.35 + t * 1.7, .92 + t * .02, s * (.5 - t * .26)], [5.42 + t * 1.7, .6, s * (.51 - t * .26)]),
      L('bone', .05, .012, [5.4 + t * 1.6, .42 + t * .05, s * (.5 - t * .3)], [5.42 + t * 1.6, .72, s * (.5 - t * .3)]),
    ]),
  ]),
  boulder(.8, -4.6, .1, 1.3), boulder(.5, 2.6, .05, -2.4), boulder(.6, -1, 0, 3.1, 'rock', 1.3, .6, 1),
]);

// The line that Varn was built along, and the last train on it
const wheel = (x, y, z, r) => [
  C('iron', r, r, .14, x, y, z, 1.571, 0, 0, 16), R('dark', r, .05, x, y, z, 0, 0, 0), C('dark', r * .3, r * .3, .2, x, y, z, 1.571, 0, 0),
];
mark('l_train', 3.2, [
  ring(17, t => B('wood', .32, .12, 2.1, -7.4 + t * 14.8, .06, 0, 0, Math.sin(t * 40) * .06, Math.sin(t * 23) * .03)),
  pair(s => [B('rust', 15, .16, .1, 0, .18, s * .72), B('rust', 1.6, .14, .1, 7.9, .5, s * .72 + .15, 0, .14, .55)]),
  // locomotive, off the rails
  place(
    [
      C('dark', .82, .82, 3.7, .7, 1.55, 0, 0, 0, 1.571, 18), C('iron', .87, .87, .12, 1.7, 1.55, 0, 0, 0, 1.571, 18),
      C('iron', .87, .87, .12, .2, 1.55, 0, 0, 0, 1.571, 18),
      C('rust', .84, .84, .1, 2.58, 1.55, 0, 0, 0, 1.571, 18), C('iron', .3, .3, .12, 2.66, 1.55, 0, 0, 0, 1.571),
      S('glowO', .15, 2.6, 2.5, 0), C('dark', .24, .2, .3, 2.5, 2.5, 0, 0, 0, 1.571),
      C('dark', .34, .2, .85, 1.95, 2.65, 0), C('iron', .37, .37, .1, 1.95, 3.05, 0), S('brass', .32, .75, 2.4, 0, 1, 1.1, 1),
      S('iron', .26, -.2, 2.4, 0),
      B('iron', 5.2, .24, 1.3, .1, .72, 0), B('rust', 1.35, 1.75, 1.75, -1.75, 1.85, 0), B('dark', 1.65, .12, 2.05, -1.75, 2.8, 0),
      pair(s => B('coal', .55, .5, .06, -1.65, 2.2, s * .87)),
      pair(s => [
        wheel(-1.6, .55, s * .8, .55), wheel(-.35, .55, s * .8, .55), wheel(.9, .55, s * .8, .55), wheel(2.1, .36, s * .8, .34),
        B('iron', 2.7, .1, .06, -.35, .5, s * .95),
      ]),
      T('rust', [.9, 1.7], [.2, .9], .55, 2.95, .4, 0, 0, 0, 0, -.25),
    ],
    3.3, -.12, .35, 1, .1, -.13, -.05
  ),
  // tender and a wagon that lies on its side
  place(
    [
      B('dark', 2.2, .2, 1.4, 0, .7, 0), B('rust', 2.2, .9, 1.5, 0, 1.2, 0), boulder(.4, .4, 1.7, .2, 'coal'),
      boulder(.45, -.4, 1.68, -.2, 'coal'), boulder(.3, 0, 1.8, 0, 'coal'),
      pair(s => [wheel(-.65, .42, s * .78, .4), wheel(.65, .42, s * .78, .4)]),
    ],
    -.6, .05, 0
  ),
  place(
    [
      B('dark', 3, .18, 1.4, 0, .7, 0), B('wood', 3, .1, 1.5, 0, .85, 0),
      pair(s => ring(4, t => B('wood', 2.95, .26, .07, 0, 1.05 + t * .87, s * .74))),
      pair(s => ring(4, t => B('iron', .08, 1.3, .1, -1.4 + t * 2.8, 1.5, s * .79))),
      pair(s => B('wood', .07, 1.2, 1.5, s * 1.48, 1.5, 0)), pair(s => [wheel(-1, .42, s * .78, .4), wheel(1, .42, s * .78, .4)]),
    ],
    -4.6, .75, -.3, 1, 1.35, .18, 0
  ),
  ringOf(9, (a, i) => boulder(.16 + (i % 3) * .07, -4.4 + ca(a) * 1.2, .1, 1.7 + sa(a) * .7, i % 2 ? 'ore' : 'rock')),
]);

// The winding tower of a mine
mark('l_mine', 7.4, [
  pair(s => [
    L('rust', .16, .13, [-1.5, 0, s * 1.4], [-.35, 6.2, s * .5], 6), L('rust', .16, .13, [1.3, 0, s * 1.4], [.35, 6.2, s * .5], 6),
    L('rust', .15, .12, [4.1, 0, s * 1.1], [.4, 6, s * .5], 6),
  ]),
  ring(4, t => {
    const y = 1 + t * 4.2, k = 1 - y / 7.6;
    return [
      pair(s => B('iron', 2.9 * k + .5, .1, .1, -.05, y, s * (1.4 * k + .25))),
      pair(s => B('iron', .1, .1, 2.8 * k + .5, s * (1.4 * k + .2) - .05, y, 0)),
    ];
  }),
  ring(3, t => pair(s => L('iron', .045, .045, [-1.25 + t * .4, 1 + t * 1.4, s * (1.25 - t * .3)], [
    1.05 - t * .4, 2.4 + t * 1.4, s * (1 - t * .3),
  ]))),
  B('wood', 1.5, .12, 1.7, 0, 6.2, 0),
  pair(s => [
    R('iron', .85, .07, 0, 6.95, s * .3, 0, 0, 0, 28),
    ringOf(6, a => L('iron', .03, .03, [0, 6.95, s * .3], [ca(a) * .85, 6.95 + sa(a) * .85, s * .3])),
    C('dark', .13, .13, .2, 0, 6.95, s * .3, 1.571, 0, 0),
  ]),
  L('dark', .025, .025, [-.85, 6.9, .3], [-.85, .2, .3]), L('dark', .025, .025, [.7, 7.4, -.3], [4.6, 1.3, -.3]),
  B('wood', 1.7, 1.3, 1.9, 5, .65, 0), B('rust', 2.1, .1, 2.3, 5, 1.45, 0, 0, 0, .16), B('coal', .05, .9, .7, 4.13, .5, 0),
  B('glowO', .04, .3, .35, 4.12, .95, .65),
  C('coal', 1, 1.05, .16, -.1, .06, 0, 0, 0, 0, 18), R('stone', 1.05, .14, -.1, .12, 0, 1.571, 0, 0), boulder(.7, -2.7, .1, .9),
  boulder(.45, -2.4, 0, -1.3), boulder(.5, 2.6, 0, 2.1), ringOf(5, a => boulder(.2, -3.3 + ca(a) * .6, .05, -.2 + sa(a) * .7, 'ore')),
]);

// The founder of the mines. His head has come down first
mark('l_statue', 6.4, [
  T('stone', [3.2, 3.2], [2.8, 2.8], .7, 0, .35, 0), T('stone', [2.4, 2.4], [2.1, 2.1], .9, 0, 1.1, 0),
  B('brass', .06, .5, 1.2, 1.12, 1.1, 0),
  statue(
    [
      pair(s => [put(shin('denim', { b: 1.1 }), s * .05, .287, s * .1), put(thigh('denim', { b: 1.1 }), s * .025, .575, s * .085)]),
      put(hips('denim'), 0, .6, 0), put(jacket('wool', { b: 1.08 }), 0, .72, 0), put(collar('wool'), 0, .72, 0),
      put(sleeve('wool', 1, [.1, .17, .05], [.2, .42, .02], { b: 1.15 }), 0, 1.04, .225),
      put(sleeve('wool', -1, [-.03, -.23, -.05], [.09, -.42, -.03], { b: 1.15 }), 0, 1.04, -.225),
    ].flat(9),
    0, 1.53, 0, 4, 0, 'granite'
  ),
  C('brass', .2, .24, .4, .98, 7.75, .98), S('glowO', .17, .98, 7.75, .98), C('brass', .04, .26, .16, .98, 8.03, .98),
  L('iron', .03, .03, [.95, 7.35, .98], [.98, 7.6, .98]),
  L('wood', .07, .07, [.45, 1.6, -1.05], [.5, 4.5, -1.03]),
  chain('iron', [[-.2, 4.35, -1.03, .05], [.5, 4.55, -1.03, .11], [1.2, 4.3, -1.03, .04]]),
  statue(head({ hair: 'greyhair', beard: 2, brow: 1.2, nose: 1.1, stubble: 0 }), 2.75, .5, 1.5, 5, 2.4, 'granite', .5, .7),
  boulder(.4, 1.9, .1, 2.4, 'granite'), boulder(.3, 3.5, .05, .5, 'granite'), boulder(.24, 1.6, .05, -2, 'granite'),
]);

// The oldest tree in the valley. It has stopped asking where the water comes from
const branch = (m, p, d, r, len, n, seed, tips) => {
  const q = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], l = [L(m, r, r * .68, p, q)];
  if (!n) { tips.push(q); return l; }
  for (let i = 0; i < (n > 2 ? 3 : 2); i++) {
    const a = seed * 2.4 + i * 2.2, k = .75, v = [d[0] + ca(a) * k, d[1] * .8 + .2 * sa(seed + i), d[2] + sa(a) * k], s = Math.hypot(...v);
    l.push(...branch(m, q, v.map(x => x / s), r * .66, len * .76, n - 1, seed * 1.7 + i + 1, tips));
  }
  return l;
};
{
  const tips = [], wood = branch('dry', [.25, 3.1, .1], [.1, .98, .1], .62, 1.5, 4, 1, tips);
  mark('l_tree', 8.5, [
    chain('dry', [[0, -.2, 0, 1.15], [.1, 1, 0, .85], [.05, 2.1, .1, .72], [.25, 3.1, .1, .66]]),
    ringOf(8, (a, i) => chain('dry', [
      [ca(a) * .5, .8, sa(a) * .5, .38], [ca(a + .15) * 1.5, .22, sa(a + .15) * 1.5, .26],
      [ca(a + .3) * (2.4 + i % 3 * .4), -.1, sa(a + .3) * (2.4 + i % 3 * .4), .1],
    ])),
    wood,
    tips.map((p, i) => i % 4 ? crown(i % 3 ? 'fern' : 'leaf', [p[0], p[1] + .12, p[2]], [.95, .5, .95], 46, i) : []),
    tips.filter((_, i) => i % 2).map((p, i) => L('moss', .03, .012, p, [p[0] + .1, p[1] - 1.1 - i % 3 * .6, p[2] + .05])),
    ringOf(6, (a, i) => [
      E('capr', [ca(a) * .95, .9 + i * .33, sa(a) * .95], [.34, .08, .34]),
      i % 2 ? S('glowG', .06, ca(a) * 1.15, .8 + i * .33, sa(a) * 1.15) : [],
    ]),
    E('coal', [.85, 1.3, .3], [.2, .45, .3]),
  ]);
}

// Mushrooms that grew up beside the poisoned wells
const shroom = (x, z, h, r, m, lean = 0) => {
  const X = x + lean * h * .3;
  return [
    chain('pale', [[x, -.1, z, r * .26], [x + lean * h * .1, h * .5, z, r * .17], [X, h, z, r * .2]]),
    E(m, [X, h + r * .16, z], [r, r * .42, r]), C('pale', r * .93, r * .5, r * .16, X, h - r * .02, z, 3.1416, 0, 0, 24),
    R('pale', r * .27, r * .05, X, h * .78, z, 1.571, 0, 0),
    ringOf(7, (a, i) => E(
      'pale', [X + ca(a) * r * (.45 + i % 3 * .16), h + r * (.5 - i % 3 * .1), z + sa(a) * r * (.45 + i % 3 * .16)],
      [r * .1, r * .05, r * .1]
    )),
    ringOf(5, a => S('glowG', r * .05, X + ca(a + .4) * r * .7, h - r * .06, z + sa(a + .4) * r * .7)),
  ];
};
mark('l_shrooms', 5.4, [
  shroom(0, 0, 4.2, 2, 'capv', .25), shroom(-1.9, 1.3, 2.7, 1.25, 'capv', -.3), shroom(1.9, 1.5, 2, 1, 'capr', .3),
  shroom(1.5, -1.8, 3, 1.3, 'capv', .1), shroom(-1.7, -1.4, 1.5, .8, 'capr', -.2), shroom(-.4, 2.6, 1, .55, 'capr', 0),
  shroom(3, -.2, 1.1, .6, 'capr', .1),
  ringOf(10, (a, i) => shroom(
    ca(a * 1.7) * (2.6 + i % 3 * .3), sa(a * 1.7) * (2.4 + i % 2 * .5), .4 + i % 4 * .12, .2 + i % 3 * .05, i % 2 ? 'capr' : 'capv'
  )),
  boulder(.7, .5, .1, .9), boulder(.5, -1, 0, -.6, 'rock', 1.3, .7, 1),
]);

// The chapel of the lower town. The bell still answers when the ground shakes
{
  const wall = (x0, z0, x1, z1, rows, gap) => {
    const l = [], n = Math.round(Math.hypot(x1 - x0, z1 - z0) / .72), a = -Math.atan2(z1 - z0, x1 - x0);
    for (let j = 0; j < Math.max(...rows) * 2.2; j++) for (let i = 0; i < n; i++) {
      const t = (i + .5 + (j % 2) * .5) / n,
        h = rows[Math.min(rows.length - 1, Math.floor(t * rows.length))] * 2.2 - Math.abs(Math.sin(i * 7.7 + z0)) * 1.2;
      if (t > 1 || j > h || (gap && Math.abs(t - .5) < gap[0] && j * .45 < gap[1])) continue;
      l.push(B(
        (i * 5 + j * 3) % 7 ? 'granite' : 'rock', .7, .44, .44, x0 + (x1 - x0) * t, .22 + j * .45, z0 + (z1 - z0) * t, 0,
        a + Math.sin(i * 3 + j) * .03, 0
      ));
    }
    return l;
  };
  mark('l_chapel', 7.2, [
    wall(-3, -1.6, 1, -1.6, [2.6, 3.2, 2, 1.1]), wall(-3, 1.6, 1, 1.6, [1.2, .7, 1.8, 2.8]),
    wall(-3, -1.6, -3, 1.6, [2.6, 3.4, 1.4], [.14, 1.9]),
    ring(4, (_, i) => [[1, -1.4], [3, -1.4], [3, 1.4], [1, 1.4]].slice(i, i + 1).map(([x, z]) => [
      T('granite', [.75, .75], [.6, .6], 5.2, x, 2.6, z), B('rock', .8, .16, .8, x, 5.25, z),
    ])),
    wall(1, -1.4, 3, -1.4, [3.6]), wall(3, -1.4, 3, 1.4, [3.2], [.2, 2.1]), wall(1, 1.4, 3, 1.4, [2.6, 3.4]),
    B('wood', 2.2, .16, .2, 2, 5.05, 0),
    place(
      [C('brass', .16, .55, .75, 0, 0, 0, 0, 0, 0, 18), R('brass', .55, .07, 0, -.36, 0, 1.571, 0, 0), S('dark', .13, 0, -.45, 0)], 2, 4.45,
      0, 1, .15, 0, .1
    ),
    lazy('slate', () => new THREE.ConeGeometry(1.9, 1.9, 4, 1).toNonIndexed(), at(2, 6.25, 0, 0, .785, 0)),
    L('iron', .04, .03, [2, 7.1, 0], [2, 8, 0]), L('iron', .03, .03, [1.75, 7.65, 0], [2.25, 7.65, 0]),
    ring(3, t => L('wood', .1, .1, [-2.6 + t * 1.6, 2.4 - t * .5, -1.6], [-2.4 + t * 1.6, 3.4 - t * .8, .1 + t * .5])),
    ring(3, t => [B('wood', .9, .1, .3, -2 + t * 1.2, .35, -.6), B('wood', .9, .1, .3, -2 + t * 1.2, .35, .6)]),
    ringOf(9, (a, i) => crown('leaf', [-1 + ca(a) * 2.2, .3 + i % 3 * .8, i % 2 ? 1.72 : -1.72], [.65, .6, .22], 26, i, .08)),
    pair(s => L('moss', .07, .02, [1, 0, s * 1.8], [1.4, 3.6, s * 1.75])), boulder(.4, -.4, .1, 2.5, 'granite'),
    boulder(.3, .6, .1, 2.2, 'granite'), boulder(.34, -3.8, .1, .5, 'granite'),
  ]);
}

// Built by the first settlers to show their children where they came from
mark('l_orrery', 6, [
  C('slate', 3, 3.3, .3, 0, .15, 0, 0, 0, 0, 40), R('gold', 2.7, .07, 0, .32, 0, 1.571, 0, 0, 48),
  ringOf(12, a => B('gold', .3, .04, .08, ca(a) * 2.35, .32, sa(a) * 2.35, 0, -a, 0)), T('slate', [1.4, 1.4], [.7, .7], 1.6, 0, 1.1, 0),
  C('gold', .16, .2, 1.4, 0, 2.5, 0),
  S('gold', .75, 0, 3.6, 0), S('glowO', .6, 0, 3.6, 0, 1.12, .3, 1.12), R('gold', 1.5, .07, 0, 3.6, 0, 1.35, .2, 0, 44),
  R('silver', 2.2, .06, 0, 3.6, 0, 1.75, -.25, 0, 52), R('gold', 3, .09, 0, 3.6, 0, 1.2, .35, 0, 60),
  S('copper', .26, 1.42, 3.75, .45), S('aether', .34, -1.95, 3.35, -1), R('silver', .52, .03, -1.95, 3.35, -1, 1.2, .3, 0),
  S('silver', .42, 1.2, 4.6, -2.65), S('rust', .14, -.7, 3.3, 1.35),
  chain('gold', [[0, 1.9, 0, .1], [1.7, 2.5, .9, .08], [2.6, 1.2, 1.7, .06]]), S('navy', .85, 3.5, .5, 2.2),
  R('gold', 1.25, .06, 3.5, .5, 2.2, 1.1, .5, 0, 36), gear('gold', .7, 12, .12).map(s => (s.g.rotateX(1.2).translate(-2.6, .75, 1.6), s)),
  gear('silver', .4, 10, .1).map(s => (s.g.rotateZ(.9).translate(-3.2, .3, .6), s)), boulder(.4, -3, .1, -1.6, 'slate'),
]);

mark('l_crystal', 6, [
  [
    [0, 0, 5.2, .8, 0, 0], [1.1, .5, 3.7, .58, -.35, .12], [-1, .7, 3.9, .6, .3, .2], [-.4, -1.1, 3.2, .52, .1, -.34],
    [1.4, -.9, 2.5, .42, -.45, -.25], [-1.9, -.4, 2.2, .4, .6, -.1], [.4, 1.7, 2, .38, -.1, .5], [2.2, .4, 1.5, .28, -.7, .1],
    [-1.2, 1.9, 1.4, .26, .4, .6],
  ].map(([x, z, h, r, rz, rx], i) => [
    lazy(
      i % 3 ? 'aether' : 'glowV',
      () => {
        const g = new THREE.CylinderGeometry(r, r * .78, h * .75, 6, 1).toNonIndexed(),
          t = new THREE.ConeGeometry(r, h * .25, 6, 1).toNonIndexed().translate(0, h * .5, 0),
          k = new THREE.BufferGeometry(),
          P = [...g.attributes.position.array, ...t.attributes.position.array];
        k.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        k.computeVertexNormals();
        return k.translate(0, h * .375, 0);
      },
      at(x, -.2, z, rx, i, rz)
    ),
  ]),
  ringOf(11, (a, i) => boulder(.5 + i % 4 * .16, ca(a) * (2.2 + i % 3 * .35), .05, sa(a) * (2.2 + i % 3 * .35), 'stone', 1.2, .8, 1)),
  boulder(1.3, 0, -.1, 0, 'stone', 1.4, .6, 1.4),
]);

// One of forty ships. It did not get far
mark('l_wreck', 5, [
  place(
    [
      T('hull', [6, 2.2], [4.6, 1.2], 1.1, 0, .9, 0), T('hull2', [6, 2.2], [5.4, 1.3], .7, 0, 0, 0, 3.1416),
      T('hull', [2.2, 1.3], [.7, .5], .9, 3.8, .75, 0, 0, 0, -1.2), B('visor', 1, .3, 1.05, 2.4, 1.35, 0, 0, 0, -.3),
      ring(6, t => B('gun', .08, 1.4, 2.25, -1.4 - t * 1.9, .7, 0)), ring(4, t => B('hull2', 1.9, .06, .3, -2.2, 1.42, -.7 + t * 1.4)),
      pair(s => [
        T('hull', [2.6, .2], [1, .12], 2.6, -1.2, .7, s * 1.9, s * 1.35, 0, 0),
        C('hull2', .5, .42, 1.7, -2.4, .7, s * 1.45, 0, 0, 1.571, 16), C('gold', .46, .5, .16, -3.25, .7, s * 1.45, 0, 0, 1.571, 16),
        S('coal', .36, -3.3, .7, s * 1.45, .4, 1, 1),
      ]),
      T('hull', [1.5, .16], [.7, .1], 1.7, -2.5, 2, 0, 0, 0, .3), L('silver', .03, .01, [.4, 1.4, .3], [.1, 3.2, .4]),
      // torn plating, burnt edges, what is left of the name
      B('char', 1.1, .05, .7, -.6, 1.47, .25, 0, .3, 0), B('gun', .9, .04, .5, -.62, 1.49, .25, 0, .3, 0),
      ring(3, t => L('gun', .03, .03, [-1 + t * .8, 1.5, 0], [-.95 + t * .8, 1.5, .55])),
      B('hull2', 2.4, .03, .16, .9, 1.46, -.45), B('hull2', 1.6, .03, .1, 1.1, 1.46, -.22), B('gold', .7, .035, .07, 1.9, 1.46, .4),
      pair(s => [
        B('hull2', .9, .1, .9, -1.4, 1, s * 2.1, s * 1.35, 0, 0), B('char', .5, .08, .4, .1, .55, s * 1.45, s * 1.35, .4, 0),
        ring(5, t => B('glass', .16, .1, .04, -.4 + t * 2.2, 1.12, s * (.92 - t * .1))),
      ]),
      chain('gun', [[-3, 1.1, .3, .04], [-3.5, 1.5, .5, .035], [-3.9, 1.2, .2, .03]]),
      chain('copper', [[-3, .9, -.4, .03], [-3.6, .7, -.8, .03], [-3.8, .2, -.6, .02]]), S('glowO', .07, -3.45, .7, 1.45),
    ],
    0, 1.35, 0, 1, .22, 0, -.42
  ),
  B('hull', 1.6, .08, 1.1, -3.4, .15, 2.4, .2, .5, .1), B('hull2', 1.1, .07, .8, -4.6, .12, .6, 0, 1, .15),
  B('hull', .8, .07, .6, -2.2, .14, -2.8, .1, .3, 0),
  ringOf(9, (a, i) => boulder(.4 + i % 3 * .2, 3 + ca(a) * 1.7, .05, sa(a) * 1.7, 'stone', 1.2, .8, 1)), boulder(.7, 3.9, .3, .2, 'stone'),
  L('gun', .05, .05, [-3.8, 0, -1.6], [-3.2, 1.1, -1.4]), L('gun', .05, .05, [-4.4, 0, -1], [-4.6, .8, -1.3]),
]);

// Nobody knows who set them up. They hum before a storm
mark('l_stones', 4.6, [
  ringOf(7, (a, i) => {
    const h = i === 2 ? 1.1 : 3.3 + i % 3 * .5, x = ca(a) * 2.9, z = sa(a) * 2.9;
    return place(
      [
        T('slate', [1, .6], [.72, .42], h, 0, h / 2, 0), B('glowV', .06, h * .62, .05, 0, h * .5, .27, -.03),
        B('glowV', .3, .05, .05, 0, h * .72, .245, -.03), B('glowV', .2, .05, .05, .05, h * .4, .275, -.03),
      ],
      x, -.05, z, 1, (i % 2 ? .05 : -.03), -a - 1.571, i === 5 ? .22 : .02
    );
  }),
  T('slate', [1.7, 1], [1.5, .85], .8, 0, .4, 0, 0, .4, 0), O('glowV', .3, 0, 1.35, 0, .8, 1.6, .8),
  C('slate', 2, 2.1, .08, 0, .03, 0, 0, 0, 0, 30), boulder(.4, 1.6, .05, 1.5, 'slate'), boulder(.34, -2.4, .05, .4, 'slate'),
]);
