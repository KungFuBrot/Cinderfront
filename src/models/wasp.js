// The Dread Hornet: as long as a man, with the eyes of a bee. Spines have broken through its shell from the neck to the sting, and between them
// grow mushrooms, in whole clusters. It stings forwards, with the hind part bent under its belly
import { S, L, E, R, pair, paint, loft, chain, cut, ringOf, ca, sa, lazy, place } from '../shapes.js';
import * as THREE from '../../vendor/three.module.js';
import { def, BEAST, sin, kick, alive, bristles, max0, nz, twitch } from './kit.js';
import { patch, lay } from './mutants.js';
import { shroom } from './garden.js';

// a wing like stained glass: a clear skin with veins in it
const glass = (s, l, w) => {
  const edge = [[.05, 0], [.1, .3], [.06, .7], [-.06, .97], [-.2, 1], [-.38, .8], [-.42, .5], [-.3, .2], [-.08, .02]].map(([x, z]) => [x * w, .012, s * z * l]);
  return [
    lazy('wing', () => {
      const g = new THREE.BufferGeometry(), P = [[-.1 * w, .0, s * .45 * l], ...edge], I = [];
      for (let i = 1; i < P.length; i++) { const j = i === P.length - 1 ? 1 : i + 1; I.push(0, i, j, 0, j, i); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => [0, 1, 0]), 3));
      g.setIndex(I);
      return g;
    }),
    ...chain('horn', edge.slice(0, 5).map((p, i) => [...p, .016 - i * .0025])), ...[3, 5, 6, 7].map(i => L('horn', .009, .003, [.0, .012, 0], edge[i])), L('horn', .006, .004, edge[2], edge[6]),
  ];
};
// small domes in rows all over the eye
const facets = s => Array.from({ length: 34 }, (_, i) => {
  const y = 1 - (i + .5) / 17, k = Math.sqrt(1 - y * y), a = i * 2.4, x = ca(a) * k, z = sa(a) * k;
  if (z < -.15) return [];
  const X = .07 + x * .1 * ca(.35) + z * .077 * sa(.35), Z = .15 + z * .077 * ca(.35) - x * .1 * sa(.35);
  return { ...S(i % 5 ? 'hide' : 'glowR', i % 5 ? .017 : .008, X, .06 + y * .133, s * Z), hard: 1 };
}).flat();
const band = (x, r, y) => paint(1, .018, E('wasp', [x, y, 0], [.04, r, r]));

// A spine that stands on the skin at p and points along u. And a cluster of mushrooms
const spine = (p, u, l, r = .022) => lay('horn', chain('horn', [[...p, r], [...p.map((v, i) => v + u[i] * l * .55), r * .55], [p[0] + u[0] * l - l * .22, p[1] + u[1] * l, p[2] + u[2] * l, .002]]));
const colony = (x, y, z, k, s = 1) => [
  shroom(x, y, z, .075 * k, 'mushb', .25 * s), shroom(x - .09 * k, y - .005, z + .06 * k * s, .055 * k, 'mush', -.2), shroom(x + .07 * k, y - .01, z + .07 * k * s, .042 * k, 'mush', .4), shroom(x - .03 * k, y - .01, z - .075 * k * s, .036 * k, 'mushb'),
];
def(
  'm_wasp',
  {
    body: [
      '', [0, .46, 0],
      loft('plume', 'x', [[-.2, .06, -.08, .07], [-.12, .18, -.15, .16], [.04, .22, -.18, .2], [.18, .18, -.15, .17], [.27, .08, -.07, .09]]),
      patch([.02, .2, 0], [.09, .06, .09], 1), ...pair(s => paint(.95, .02, E('wasp', [.12, .1, s * .15], [.05, .05, .05]))), ...bristles('fur', 6, i => [[.22 - i * .03, .13, (i % 3 - 1) * .12], [.2 - i * .03, .21, (i % 3 - 1) * .17]], .012),
      // spines in two rows over the back, and smaller ones along the sides
      ...[.19, .08, -.03, -.13].map((x, i) => pair(s => spine([x, .17 - i * .012, s * .07], [-.15, .9, s * .4], .2 - i * .015, .028))).flat(2), ...[.14, .02, -.09].map(x => pair(s => spine([x, .02, s * .17], [-.1, .25, s * .95], .15))).flat(2),
      ...pair(s => [[.16, .2, .26], [.04, .26, .3], [-.08, .16, .34]].flatMap(([x, out, down], i) => [
        ...chain('wasp', [[x, -.12, s * .1, .028], [x + .02 - i * .06, -.14 - down * .2, s * (.14 + out * .7), .021], [x - .06 - i * .07, -.14 - down, s * (.14 + out * .5), .012], [x - .02 - i * .07, -.2 - down, s * (.14 + out * .62), .004]]),
        ...[.35, .7].map(q => L('horn', .009, .001, [x - .04 - i * .06 * q, -.16 - down * q, s * (.14 + out * (.7 - q * .2))], [x - .1 - i * .06 * q, -.13 - down * q, s * (.22 + out * .7)])),
      ])),
      place([colony(-.06, .2, .1, .85), colony(.1, .19, -.11, .65, -1), shroom(-.02, .03, .2, .05, 'mush', .3), shroom(.05, -.02, -.2, .045, 'mushb', .3)], 0, 0, 0),
    ],
    head: [
      'body', [.28, .02, 0], L('plume', .06, .07, [-.05, 0, 0], [.03, 0, 0]),
      loft('wasp', 'x', [[-.02, .11, -.13, .12], [.05, .17, -.18, .18], [.13, .13, -.18, .15], [.2, .03, -.14, .08], [.225, -.03, -.11, .04]]), paint(.9, .03, E('plume', [.2, .03, 0], [.04, .06, .03])), paint(.8, .03, E('plume', [.02, .16, 0], [.05, .03, .1])),
      ...pair(s => [
        // the eyes of a bee, too large for it, every facet a small dome
        { ...E('gore', [.07, .06, s * .15], [.1, .135, .075], [0, s * -.35, 0]), hard: 1 }, ...facets(s),
        ...chain('plume', [[.13, .12, s * .04, .018], [.2, .25, s * .1, .014], [.33, .29, s * .17, .011], [.45, .22, s * .21, .006]]),
        ...lay('horn', chain('horn', [[.16, -.12, s * .09, .044], [.28, -.19, s * .14, .034], [.38, -.2, s * .08, .018], [.42, -.18, s * .005, .003]])), ...[0, 1, 2].map(i => L('horn', .011, .002, [.25 + i * .05, -.17 - i * .012, s * (.11 - i * .02)], [.27 + i * .05, -.18 - i * .01, s * (.045 - i * .014)])),
        ...spine([.02, .16, s * .07], [-.35, .9, s * .3], .17, .02), ...spine([-.01, .07, s * .13], [-.5, .5, s * .7], .13, .016),
      ]),
      ...[-.03, 0, .03].map(z => ({ ...S('glowE', .011, .115, .155, z), hard: 1 })), place([shroom(-.0, .185, .0, .045, 'mush'), shroom(-.035, .175, .035, .03, 'mushb')], 0, 0, 0),
    ],
    // the waist is as thin as a finger, behind it everything is poison
    tail: [
      'body', [-.19, .0, 0], L('plume', .034, .045, [.03, 0, 0], [-.07, .01, 0]),
      loft('plume', 'x', [[-.8, .0, -.06, .03], [-.68, .08, -.12, .1], [-.48, .17, -.18, .175], [-.28, .19, -.18, .19], [-.12, .11, -.1, .11], [-.05, .04, -.04, .04]]),
      band(-.18, .22, 0), band(-.32, .22, 0), band(-.46, .22, 0), band(-.6, .2, -.01), ...[-.25, -.39, -.53].map(x => cut(.02, R('plume', .185 - Math.abs(x + .33) * .12, .01, x, 0, 0, 0, 1.57))),
      // a crown of spines on every ring
      ...[[-.2, .16, 5], [-.34, .185, 6], [-.48, .175, 6], [-.62, .12, 5]].flatMap(([x, r, n], k) => Array.from({ length: n }, (_, i) => {
        const a = 1.5708 + (i - (n - 1) / 2) * .62 + (k % 2) * .2; // over the top and down the sides, the belly stays smooth
        return spine([x, sa(a) * r * .95, ca(a) * r * .95], [-.3, sa(a) * .9, ca(a) * .9], .17 - k * .012, .024);
      })).flat(),
      ...lay('horn', chain('horn', [[-.76, -.03, 0, .038], [-.9, -.035, 0, .022], [-1.08, -.03, 0, .002]])), { ...S('glowG', .024, -.77, .015, 0), hard: 1 },
      place([colony(-.25, .18, .05, .85), colony(-.53, .13, -.06, .75, -1), shroom(-.38, .1, .16, .045, 'mush', .3), shroom(-.42, .06, -.18, .045, 'mushb', .3)], 0, 0, 0),
    ],
    vL: ['body', [.02, .17, -.09], ...glass(-1, .92, .62)], vR: ['body', [.02, .17, .09], ...glass(1, .92, .62)],
    bL: ['body', [-.07, .15, -.08], ...glass(-1, .62, .46)], bR: ['body', [-.07, .15, .08], ...glass(1, .62, .46)],
  },
  (P, u) => {
    // wings too fast to follow: they stand in a blur that shimmers
    const p = u.t * 47, f = sin(p) * .5, g = sin(p - .8) * .46, e = Math.max(u.engaged || 0, max0(1 - max0(u.a - 1.4) * 2)), k = kick(u.a, .32);
    P.vL.rx = .12 + f;
    P.vR.rx = -.12 - f;
    P.bL.rx = .05 + g;
    P.bR.rx = -.05 - g;
    P.vL.ry = -.2;
    P.vR.ry = .2;
    P.bL.ry = -.5;
    P.bR.ry = .5;
    P.body.y = sin(u.t * 3.1) * .05 + nz(u.t * 1.7, 2) * .05;
    P.body.z = nz(u.t * 1.4, 7) * .06;
    P.body.rz = -.2 * u.mv + e * .3 - k * .12;
    // it does not hover quietly: it jerks from one place to the next
    const j = twitch(u.t, 3, .42), h = twitch(u.t, 7, 1.3);
    P.body.x = twitch(u.t, 5, .5) * .05;
    P.body.rx = j * .14;
    P.body.ry = twitch(u.t, 9, .8) * .16 * (1 - e);
    P.head.rz = -e * .3 + sin(u.t * 2.2) * .05 + j * .1;
    P.head.rx = h * .35 * (1 - e * .6);
    // the hind part comes round below until the sting points at the victim
    P.tail.rz = .12 + sin(u.t * 2.6) * .06 * (1 - e) + e * 2.45 + u.mv * .15 * (1 - e);
    P.tail.x = k * .1;
    P.tail.s = 1 + k * .05 + max0(sin(u.t * 5.3)) * max0(sin(u.t * 1.1)) * .07;
    alive(P, u, { breath: 4.5 });
  },
  { h: 1, ...BEAST, relief: ['tuft', .004] }
);
