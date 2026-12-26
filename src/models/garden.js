// What nature did about it. Wherever the poison tore them open something has moved in: moss, flowers, bees, birds, a whole forest. None of
// them minds. Laid over mutants.js and horror.js, together with a few new limbs that have a life of their own.
import * as THREE from '../../vendor/three.module.js';
import { V, lazy, getDetail, fine, L, S, C, D, E, R, X, pair, ringOf, chain, place, loft, ca, sa } from '../shapes.js';
import { MODELS, more, def, sin, abs, max0, nz } from './kit.js';
import { crown } from './plants.js';

// Everything here lies on the skin instead of melting into it, and does not count when the body is measured
const grow = (id, parts) => more(id, Object.fromEntries(Object.entries(parts).map(([n, l]) => [n, place(l, 0, 0, 0)])), 0);
// New limbs: {name: [parent, [pivot], shapes...]}, and how they move
function graft(id, parts, bloom) {
  const M = MODELS[id], old = M.anim;
  for (const [n, [parent, p, ...shapes]] of Object.entries(parts)) {
    M.parts.push({ n, parent: M.parts.findIndex(q => q.n === parent), p, shapes: place(shapes, 0, 0, 0) });
    M.pose.push(M.P[n] = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 });
  }
  M.anim = Object.assign((P, u) => { old(P, u); bloom(P, u); }, { closure: { old, bloom } });
}
const h = i => { const v = Math.sin(i * 78.233) * 43758.5; return v - Math.floor(v); };
// Leaf or petal from a to b, w: half width, sag: how far it arches, n: where its upper side looks
export const leaf = (m, a, b, w, sag = .18, n = [0, 1, 0]) => lazy(m, () => {
  const g = new THREE.BufferGeometry(), A = V(...a), d = V(...b).sub(A), l = d.length(), P = [], N = [], I = [],
    side = new THREE.Vector3().crossVectors(d, V(...n)).normalize(), up = new THREE.Vector3().crossVectors(side, d).normalize();
  // folded along the middle, from further away flat
  const near = getDetail() === 2, Q = near ? [-1, 0, 1] : [-1, 1], n3 = Q.length;
  (near ? [[0, .22], [.25, .85], [.5, 1], [.78, .66], [1, .03]] : [[0, .22], [.45, 1], [1, .03]]).forEach(([t, k], i) => {
    const c = A.clone().addScaledVector(d, t).addScaledVector(up, sag * l * 4 * t * (1 - t));
    for (const q of Q) {
      const p = c.clone().addScaledVector(side, q * k * w).addScaledVector(up, abs(q) * k * w * .28), o = up.clone().addScaledVector(side, -q * .45).normalize();
      P.push(p.x, p.y, p.z);
      N.push(o.x, o.y, o.z);
    }
    if (i) for (let q = 0; q < n3 - 1; q++) {
      const e = i * n3 + q;
      I.push(e - n3, e - n3 + 1, e, e, e - n3 + 1, e + 1, e - n3, e, e - n3 + 1, e, e + 1, e - n3 + 1);
    }
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
});
const basis = u => {
  const a = V(...u).normalize(), b = new THREE.Vector3().crossVectors(a, abs(a.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), c = new THREE.Vector3().crossVectors(a, b);
  return [a, b, c].map(v => v.toArray());
};
// Blossom at p that looks along u. r: size, n: petals, open: 0 flat, 1 half closed, core: what glows in the middle
export const flower = (m, p, u, r, n = 6, open = .35, core = 'glowE', w = .36) => {
  const [a, b, c] = basis(u), at = (k, q, y) => p.map((v, i) => v + (b[i] * ca(k) + c[i] * sa(k)) * q + a[i] * y);
  return [
    ...ringOf(n, (k, i) => leaf(m, at(k, r * .12, 0), at(k + (i % 2) * .1, r * ca(open), r * sa(open) * (1 + (i % 2) * .25)), r * w, .16, a)),
    S(core, r * .2, ...at(0, 0, r * .1)), ...fine(ringOf(5, k => S('honey', r * .06, ...at(k, r * .24, r * .16)))),
  ];
};
export const shroom = (x, y, z, r, m = 'mush', lean = 0) => [
  L('pale', r * .3, r * .24, [x, y - r * .4, z], [x + lean * r, y + r * .9, z]), D(m, r, 1.42, r * .14, x + lean * r * 1.2, y + r * .55, z, 0, 0, -lean * .5, 1, .85, 1),
  ...fine([R('pale', r * .72, r * .06, x + lean * r, y + r * .72, z, 1.57), ringOf(5, a => S('lily', r * .13, x + lean * r * 1.2 + ca(a) * r * .55, y + r * 1.24, z + sa(a) * r * .55, 1, .5, 1))]),
];
// steps up a flank, like on an old trunk. s: side
const shelf = (x, y, z, r, s, m = 'mush') => [0, 1, 2].map(i => D(
  m, r * (1 - i * .22), 1.5, r * .16, x + (i % 2 - .5) * r * .8, y + i * r * .62, z, s * .3, 0, 0, 1, .34, 1
));
export const grass = (x, y, z, n, tall, m = 'sprig', w = .014) => ringOf(n, (a, i) => (i % 3 === 2 ? fine : q => q)(leaf(
  i % 3 || m === 'wilt' || m === 'straw' ? m : 'sprig2', [x, y, z], [x + ca(a + h(i)) * tall * (.35 + h(i + 3) * .4), y + tall * (.6 + h(i + 5) * .5), z + sa(a + h(i)) * tall * (.35 + h(i + 7) * .4)],
  w * (tall / .15) ** .5, .1, [ca(a), .3, sa(a)]
)));
// fern: a fan of leaves that bends over
export const fern = (x, y, z, n, l, m = 'fern', from = 0, to = 6.283) => Array.from({ length: n }, (_, i) => {
  const a = from + (to - from) * (i + .5) / n, k = .8 + h(i) * .4;
  return leaf(m, [x, y, z], [x + ca(a) * l * k, y + l * .22 * k, z + sa(a) * l * k], l * .13, .3, [0, 1, 0]);
});
// vine through points, with leaves to both sides and now and then a blossom
export const vine = (pts, r = .012, lf = .06, m = 'sprig', fl = '') => [
  ...chain('vine', pts.map((p, i) => [...p, r * (i === pts.length - 1 ? .4 : 1)])),
  ...pts.slice(1).flatMap((p, i) => {
    const q = pts[i], c = p.map((v, j) => (v + q[j]) / 2), a = i * 2.4, o = [ca(a) * .6, .5, sa(a)];
    return [
      ...[-1, 1].flatMap(s => (s * (i % 2 - .5) > 0 ? fine : q => q)(leaf(m, c, c.map((v, j) => v + o[j] * s * (j === 1 ? .4 : 1) * lf + (j === 1 ? lf * .5 : 0)), lf * .32, .2))),
      ...(fl && i % 2 ? flower(fl, p, [ca(a), 1.2, sa(a)], lf * .75, 5) : []),
    ];
  }),
];
// a whole tree. p: foot, t: height, lean: which way it had to grow
export const tree = (p, t, lean, m, n = 46, seed = 1, fruit = '') => {
  const q = k => [p[0] + lean[0] * t * k * k, p[1] + t * k, p[2] + lean[1] * t * k * k], top = q(1);
  return [
    ...chain('bark', [[...q(0), t * .13], [...q(.3), t * .085], [...q(.62), t * .065], [...top, t * .03]]),
    ...fine(ringOf(4, a => chain('bark', [[...q(.08), t * .07], [p[0] + ca(a) * t * .26, p[1] - t * .02, p[2] + sa(a) * t * .26, t * .035], [p[0] + ca(a + .3) * t * .46, p[1] - t * .12, p[2] + sa(a + .3) * t * .46, t * .01]]))),
    ...ringOf(3, a => L('bark', t * .04, t * .015, q(.6), [top[0] + ca(a) * t * .34, top[1] - t * .08, top[2] + sa(a) * t * .34])),
    crown(m, [top[0], top[1] + t * .08, top[2]], [t * .5, t * .34, t * .5], n, seed, t * .13),
    ...(fruit ? ringOf(5, (a, i) => S(fruit, t * .045, top[0] + ca(a) * t * .42, top[1] - t * (.08 + (i % 2) * .1), top[2] + sa(a) * t * .42)) : []),
  ];
};
// small guests
export const bird = (m = 'plume', b = 'bloom') => [
  loft(m, 'x', [[-.09, .02, -.0, .012], [-.05, .035, -.03, .03], [.01, .045, -.045, .04], [.05, .05, -.025, .03], [.075, .035, .0, .012]]),
  S(m, .032, .055, .055, 0), E(b, [.012, -.012, 0], [.045, .036, .034]), L('beak', .011, .002, [.08, .055, 0], [.125, .045, 0]),
  leaf(m, [-.07, .015, 0], [-.17, .0, 0], .022, .05), ...pair(s => [S('coal', .007, .07, .065, s * .024), leaf(m, [.03, .025, s * .034], [-.085, .01, s * .045], .03, .12, [0, .5, s]), L('beak', .004, .004, [0, -.04, s * .016], [.0, -.08, s * .018])]),
];
export const moth = (m, k = 1) => place([
  L('coal', .01, .006, [.04, 0, 0], [-.05, 0, 0]),
  ...pair(s => [leaf(m, [.02, 0, s * .008], [.05, .05, s * .13], .045, .08, [-1, .6, 0]), leaf(m, [-.01, 0, s * .008], [-.06, .03, s * .09], .035, .08, [-1, .6, 0])]),
], 0, 0, 0, k);
const bee = (x, y, z, a) => place([
  E('honey', [0, 0, 0], [.026, .018, .018]), ...[-.008, .01].map(q => R('coal', .017, .004, q, 0, 0, 0, 1.57)), S('coal', .012, .025, 0, 0),
  ...pair(s => leaf('lily', [0, .012, 0], [-.02, .03, s * .045], .014, .05)),
], x, y, z, 1.25, 0, -a, 0);
export const lantern = (p, l, m = 'glowC') => [L('vine', .006, .004, p, [p[0], p[1] - l, p[2]]), S(m, .03, p[0], p[1] - l - .025, p[2], 1, 1.35, 1), D('sprig', .034, 1.1, .006, p[0], p[1] - l - .012, p[2])];

// Mole: the mouth is a flower, and whoever digs gets a garden on his back
grow('m_worker', {
  body: [
    shroom(-.31, .19, .07, .07, 'mushb'), shroom(-.2, .24, -.11, .055, 'mushb', .3), shroom(.05, .24, .11, .045, 'mush'), flower('team', [-.1, .28, .02], [-.1, 1, .1], .15, 7),
    grass(-.26, .22, -.03, 7, .15), grass(.0, .26, -.08, 7, .13), fern(-.36, .16, 0, 5, .2, 'fern', 1.9, 4.4),
  ],
  head: [
    ringOf(9, (a, i) => leaf(i % 2 ? 'bloom' : 'petal', [.17, -.03 + sa(a) * .06, ca(a) * .06], [.24 - (i % 2) * .04, -.03 + sa(a) * .25, ca(a) * .25], .062, .14, [1, 0, 0])),
  ],
});
graft('m_worker', {
  snail: ['body', [.16, .24, .04], E('pale', [.02, .012, 0], [.075, .016, .024]), S('shellb', .042, -.012, .05, 0, 1, 1, .7), R('shell', .024, .009, -.012, .05, .024), R('shell', .024, .009, -.012, .05, -.024),
    ...pair(s => [L('pale', .005, .004, [.075, .02, s * .01], [.1, .06, s * .02]), S('coal', .007, .1, .062, s * .02)])],
}, (P, u) => {
  P.snail.x = sin(u.t * .13) * .09;
  P.snail.ry = nz(u.t * .4, 2) * .6;
});
// Rat: the ivy holds it together, and the tail has learned to bite
grow('m_claw', {
  body: [
    vine([[.24, .12, .08], [.2, -.02, .15], [.12, -.16, .06], [.08, -.13, -.1], [.04, .06, -.17], [-.02, .24, -.06], [-.08, .2, .12], [-.14, .02, .18], [-.2, -.13, .06], [-.25, -.08, -.12], [-.3, .12, -.15], [-.34, .25, -.02]], .013, .085, 'sprig', 'team'),
    shroom(-.24, .28, .06, .05, 'mushb'), shroom(-.15, .27, -.07, .04, 'mush'), fern(-.36, .18, 0, 5, .17, 'fern', 1.9, 4.4), flower('petal', [.24, .15, -.19], [.4, .8, -1], .09, 6),
  ],
  head: [leaf('sprig2', [-.05, .12, .04], [-.17, .22, .1], .03), leaf('sprig2', [-.05, .12, -.04], [-.17, .22, -.1], .03)],
});
const trap = q => [
  D('sprig', .1, 1.35, .012, -.09, 0, 0, 0, 0, q > 0 ? 0 : 3.1416, 1.1, .5, .85), D('gore', .088, 1.3, .006, -.09, 0, 0, 0, 0, q > 0 ? 0 : 3.1416, 1.1, .4, .85),
  ...Array.from({ length: 9 }, (_, i) => { const a = 1.35 + i * .45; return L('lily', .007, .001, [-.09 + ca(a) * .105, q * .01, sa(a) * .083], [-.105 + ca(a) * .15, -q * .055, sa(a) * .11]); }),
];
graft('m_claw', { tU: ['tail2', [-.34, .1, 0], ...trap(1)], tD: ['tail2', [-.34, .1, 0], ...trap(-1)] }, (P, u) => {
  const o = .3 + max0(sin(u.t * 1.1)) * .5 - max0(sin(u.t * 1.1 + 1.9) - .93) * 9;
  P.tU.rz = -max0(o);
  P.tD.rz = max0(o);
  P.tail.rz += .5;
  P.tail2.rz += .55;
});
// Toad: the pond it used to live in lives on it now
grow('m_acid', {
  body: [
    C('pond', .2, .2, .03, -.13, .285, 0, 0, 0, 0, 24), ringOf(13, (a, i) => S(i % 3 ? 'moss' : 'mossrock', .042 + h(i) * .02, -.13 + ca(a) * .205, .285, sa(a) * .205, 1.1, .7, 1.1)),
    ...[[-.2, .07, .055], [-.06, -.09, .05], [-.22, -.08, .038]].map(([x, z, r]) => D('sprig', r, .5, .004, x, .302 - r * .85, z)), flower('lily', [-.1, .3, .05], [0, 1, 0], .085, 8, .7, 'honey'),
    ...[[-.32, .05, .3], [-.3, .11, .24], [-.28, -.13, .27]].flatMap(([x, z, t]) => [L('vine', .007, .005, [x, .24, z], [x - .04, .26 + t, z * 1.1]), L('wood', .017, .015, [x - .035, .2 + t, z * 1.09], [x - .045, .28 + t, z * 1.12])]),
    grass(-.31, .24, -.03, 7, .2), grass(.05, .28, -.15, 6, .12), flower('team', [.06, .29, .13], [.2, 1, .5], .1, 6), shelf(-.2, -.02, .345, .07, 1), shelf(-.16, .0, -.35, .06, -1, 'mushb'),
  ],
});
graft('m_acid', {
  fish: ['body', [-.13, .28, 0], loft('mush', 'x', [[-.05, .012, -.012, .006], [-.02, .024, -.022, .016], [.03, .022, -.022, .016], [.055, .004, -.008, .004]]), leaf('mush', [-.04, 0, 0], [-.09, .03, 0], .018, .05, [0, 0, 1]), leaf('mush', [-.04, 0, 0], [-.09, -.03, 0], .018, .05, [0, 0, 1])],
}, (P, u) => { // every few seconds it has to look who is out there
  const c = (u.t * .27) % 1 / .2, j = c < 1 ? c : 0;
  P.fish.y = j ? sin(j * 3.14) * .34 - .04 : -.06;
  P.fish.x = (j - .5) * .22;
  P.fish.rz = j ? 1.3 - j * 2.6 : 0;
  P.fish.s = j ? 1.15 : .3;
});
// Bloated man: the bees have found the hole in his belly, and stayed
const comb = Array.from({ length: 23 }, (_, i) => {
  const y = Math.floor(i / 4), z = i % 4 - 1.5 + (y % 2) * .5, Y = -.04 + y * .062, Z = z * .066;
  return abs(Z) > .125 || (y > 4 && abs(Z) > .07) ? [] : [
    C('comb', .037, .037, .07, .375 - Z * Z * 2, Y, Z, 0, 0, 1.57, 6), C(h(i) > .45 ? 'honey' : 'coal', .027, .027, .074, .376 - Z * Z * 2, Y, Z, 0, 0, 1.57, 6),
  ];
});
grow('m_burst', {
  torso: [
    comb, ...[[.42, -.06, .04, .13], [.41, -.05, -.06, .08]].map(([x, y, z, l]) => [L('honey', .016, .008, [x - .02, y, z], [x, y - l, z]), S('honey', .016, x, y - l - .01, z)]),
    fern(-.05, .52, -.2, 6, .22), fern(-.08, .52, .2, 6, .2), flower('team', [.02, .53, .19], [.2, 1, .7], .13, 7), flower('petal', [.06, .52, -.17], [.5, 1, -.5], .1, 6), shelf(-.02, .1, .345, .085, 1), shelf(-.08, .16, -.345, .075, -1, 'mushb'),
    vine([[-.1, .5, .12], [.12, .46, .2], [.26, .34, .24], [.24, .16, .3], [.1, .04, .33]], .012, .07),
  ],
  head: [
    D('mush', .175, 1.4, .02, -.02, .13, 0, 0, 0, .12, 1.1, .85, 1.1), R('pale', .13, .012, -.025, .165, 0, 1.57, .12), ringOf(8, (a, i) => S('lily', .022 + (i % 3) * .006, -.03 + ca(a) * .11, .235 + (i % 2) * .02, sa(a) * .11, 1, .5, 1)),
    S('lily', .032, -.02, .275, 0, 1, .5, 1), ...[-.045, -.02, .0, .02, .045].map((z, i) => chain('moss', [[.075, -.01, z, .014], [.09, -.09 - (i % 2) * .03, z * 1.2, .01], [.075, -.19 - (i % 2) * .04, z * 1.3, .003]])),
  ],
});
graft('m_burst', {
  bees: ['torso', [.2, .2, 0], ...[[.42, .1, 0], [.36, -.06, 1.5], [.45, .22, 2.6], [.38, .0, 4], [.43, .16, 5.2]].map(([r, y, a]) => bee(ca(a) * r, y, sa(a) * r, a + 1.57))],
  bees2: ['torso', [.1, .3, 0], ...[[.5, .1, .6], [.44, .26, 2.2], [.52, .0, 3.6], [.46, .2, 5]].map(([r, y, a]) => bee(ca(a) * r, y, sa(a) * r, a - 1.57))],
}, (P, u) => {
  P.bees.ry = -u.t * 1.9;
  P.bees.y = sin(u.t * 3.1) * .06;
  P.bees.rx = sin(u.t * .9) * .25;
  P.bees2.ry = u.t * 1.5;
  P.bees2.y = sin(u.t * 2.3 + 1) * .07;
  P.bees2.rz = sin(u.t * .7) * .3;
});
// Bat: half animal, half orchid
grow('m_moth', {
  body: [
    ringOf(11, (a, i) => leaf(i % 2 ? 'bloom' : 'petal', [.22, .05 + sa(a) * .09, ca(a) * .09], [.1 - (i % 2) * .05, .06 + sa(a) * .29, ca(a) * .29], .062, .16, [1, 0, 0])), grass(-.05, .16, 0, 7, .13),
    flower('team', [-.12, .15, 0], [-.4, 1, 0], .13, 7), fern(-.27, .0, 0, 5, .26, 'fern', 2.2, 4.1),
  ],
});
graft('m_moth', Object.fromEntries([-1, 1].map(s => [s < 0 ? 'hL' : 'hR', [
  'body', [-.1, .05, s * .1], leaf('sprig', [0, 0, 0], [-.34, .06, s * .46], .15, .12), leaf('sprig2', [0, 0, 0], [-.12, .1, s * .5], .1, .12), ...[.3, .5, .7].map(k => L('vine', .007, .003, [-.34 * k, .05, s * .46 * k], [-.34 * k - .09, .05, s * (.46 * k - .02)])),
]])), (P, u) => {
  P.hL.rx = sin(u.t * 12 - 1.9) * .6;
  P.hR.rx = -P.hL.rx;
});
// Moth: where its dust falls something grows
grow('m_veil', {
  body: [ringOf(9, (a, i) => leaf(i % 2 ? 'petal' : 'bloom', [.27, .06 + sa(a) * .1, ca(a) * .1], [.16, .06 + sa(a) * .27, ca(a) * .27], .055, .15, [1, 0, 0])), shroom(-.2, .07, .06, .05, 'mushb'), shroom(-.32, .05, -.04, .045, 'mush'), grass(-.12, .1, 0, 6, .12)],
  wL: [flower('team', [.24, .08, -.62], [0, 1, 0], .13, 7), flower('bloom', [-.2, .07, -.75], [0, 1, 0], .1, 6), fern(.0, .07, -1.12, 5, .16, 'fern', 3.4, 6)],
  wR: [flower('team', [.24, .08, .62], [0, 1, 0], .13, 7), flower('bloom', [-.2, .07, .75], [0, 1, 0], .1, 6), fern(.0, .07, 1.12, 5, .16, 'fern', .3, 2.9)],
});
graft('m_veil', { seeds: ['body', [-.08, -.12, 0], lantern([0, 0, 0], .32), lantern([-.13, 0, .07], .22, 'honey'), lantern([.12, 0, -.07], .25, 'glowC'), lantern([-.24, .02, -.04], .15)] }, (P, u) => {
  P.seeds.rx = sin(u.t * 1.7) * .22;
  P.seeds.rz = sin(u.t * 1.3 + 1) * .2 + u.mv * .5;
});
// The hewer: he cut down a wood once. One tree took root in him, and they have come to an arrangement
grow('m_brute', {
  torso: [
    tree([-.14, .72, -.24], .78, [-.22, -.3], 'sprig', 64, 2, 'honey'), ...[[[-.1, .74, -.24], [.12, .66, -.34], [.26, .46, -.33], [.27, .22, -.26]], [[-.14, .74, -.2], [.12, .82, .05], [.28, .6, .2], [.3, .4, .28]], [[-.18, .7, -.26], [-.2, .44, -.42], [-.1, .16, -.36]]].map(
      l => chain('bark', l.map((p, i) => [...p, .05 - i * .012]))
    ),
    fern(-.04, .72, .32, 7, .3), grass(-.2, .74, .2, 8, .2), flower('team', [.12, .7, .36], [.4, 1, .6], .19, 8), flower('petal', [-.22, .6, .4], [-.4, .8, 1], .14, 6), shroom(-.2, .7, .08, .08, 'mushb'),
  ],
  armL: [shelf(.02, -.2, -.16, .11, -1), vine([[.02, -.1, .1], [.16, -.26, -.08], [.24, -.42, .06], [.36, -.46, -.1]], .014, .09)],
  armR: [vine([[.0, .1, .16], [.12, -.12, .2], [.05, -.3, .18], [.2, -.42, .14], [.36, -.45, .04]], .014, .09, 'sprig', 'bloom')],
  head: [D('straw', .11, 1.45, .03, -.02, .47, 0, 3.1416, 0, 0, 1, .55, 1), R('straw', .1, .022, -.02, .43, 0, 1.57), ...ringOf(9, a => L('straw', .006, .003, [-.02 + ca(a) * .1, .43, sa(a) * .1], [-.02 + ca(a + .7) * .17, .45, sa(a + .7) * .17])), E('frost', [.03, .435, .03], [.024, .03, .024])],
});
graft('m_brute', { bird: ['head', [-.03, .47, -.01], place(bird('chitin', 'bloom'), 0, 0, 0, 1.25)] }, (P, u) => {
  P.bird.ry = Math.round(sin(u.t * .9) * 1.6) * .8;
  P.bird.rz = -max0(sin(u.t * 6.3)) * max0(sin(u.t * .8) - .3) * .9;
  P.bird.y = max0(sin(u.t * 9)) * u.mv * .06;
});
// Rhinoceros: a hill that has got up
grow('m_shell', {
  body: [
    ...[[.0, .4, .16, .12], [-.34, .4, -.12, .14], [.26, .44, -.18, .1]].map(([x, y, z, r]) => S('mossrock', r, x, y, z, 1.2, .8, 1)), grass(-.12, .4, .02, 9, .24), grass(.12, .42, .24, 8, .2), grass(-.46, .4, .14, 8, .22), grass(.36, .46, .05, 7, .16),
    fern(-.2, .4, .28, 7, .28), fern(-.58, .36, 0, 6, .28), flower('team', [-.04, .47, -.2], [.1, 1, -.4], .2, 8), flower('petal', [.2, .47, .1], [.2, 1, .3], .13, 6), flower('bloom', [-.36, .43, .3], [-.2, 1, .7], .13, 6),
    shelf(-.36, -.06, .5, .12, 1), shelf(.14, .0, -.49, .12, -1, 'mushb'), shroom(-.56, .4, -.16, .09, 'mushb'), shroom(-.48, .4, -.26, .06, 'mushb'),
  ],
  head: [vine([[.36, .02, .1], [.44, .1, -.06], [.45, .2, .08], [.51, .3, -.02], [.57, .4, .03], [.67, .5, 0]], .014, .1, 'sprig', 'team'), vine([[.17, .12, .07], [.22, .24, -.04], [.27, .38, .01]], .012, .08, 'sprig', 'bloom'), grass(-.04, .22, 0, 7, .14)],
});
graft('m_shell', { ox1: ['body', [.1, .56, .02], place(bird('fur', 'honey'), 0, 0, 0, 1.3)], ox2: ['body', [-.3, .56, .1], place(bird('fur', 'honey'), 0, 0, 0, 1.2)] }, (P, u) => {
  P.ox1.ry = Math.round(sin(u.t * .7) * 2) * .7;
  P.ox1.rz = -max0(sin(u.t * 7)) * max0(sin(u.t * .9)) * .8;
  P.ox2.ry = 2 + Math.round(sin(u.t * .55 + 1) * 2) * .8;
  P.ox2.rz = -max0(sin(u.t * 6 + 1)) * max0(sin(u.t * 1.1 + 2)) * .8;
  P.ox1.y = max0(sin(u.t * 10)) * u.mv * .07;
  P.ox2.y = max0(sin(u.t * 9 + 1)) * u.mv * .07;
});
// Stag: spring walks with it. The lights in its crown are fruit, and they whisper
const blossoms = s => [
  crown('blossom', [.16, .92, s * .5], [.2, .15, .2], 26, 1, .055), crown('blossom', [-.14, .9, s * .58], [.18, .14, .18], 22, 2, .055), crown('blossom', [-.32, .54, s * .33], [.15, .12, .15], 18, 3, .05),
  crown('sprig2', [.2, .54, s * .25], [.12, .1, .12], 14, 4, .045), lantern([.13, .78, s * .52], .2), lantern([-.16, .84, s * .6], .3, 'honey'), lantern([-.28, .46, s * .32], .16),
];
grow('m_spore', {
  aL: blossoms(-1), aR: blossoms(1),
  body: [fern(.05, .19, 0, 9, .3), fern(-.3, .22, 0, 8, .28), grass(-.1, .2, .06, 8, .2), flower('team', [-.12, .24, 0], [0, 1, 0], .2, 8), flower('petal', [.22, .24, .08], [.2, 1, .5], .11, 6), fern(-.57, .16, 0, 5, .24, 'fern', 2, 4.3), shelf(-.4, -.06, .225, .08, 1), shelf(-.42, -.02, -.225, .08, -1, 'mushb')],
  neck: [vine([[.02, .1, .13], [.14, .14, -.13], [.12, .28, .12], [.22, .32, -.1], [.2, .44, .09], [.27, .5, -.05]], .013, .1, 'sprig', 'team')],
});
graft('m_spore', { fly1: ['head', [0, .3, 0], place(moth('honey'), .5, .1, 0, 1), place(moth('petal'), -.42, .3, .2, 1.1, 0, 2.2)], fly2: ['body', [0, .3, 0], place(moth('glowC'), .1, .12, .5, 1.1, 0, 1.6), place(moth('bloom'), -.4, .0, -.45, 1, 0, -1.8)] }, (P, u) => {
  P.fly1.ry = u.t * .9;
  P.fly1.y = sin(u.t * 2.7) * .09 + abs(sin(u.t * 13)) * .02;
  P.fly2.ry = -u.t * .6;
  P.fly2.y = sin(u.t * 2.1 + 2) * .12 + abs(sin(u.t * 12)) * .02;
});
// Mammoth: the last piece of forest has decided to walk, and a tree of life rides on it. To its left everything grows, to its right
// everything has already died; the living half feeds on the dead one
const bough = (m, pts) => chain(m, pts), twigs = (p, l, seed, m = 'husk') => ringOf(5, (a, i) => (i % 2 ? fine : q => q)(chain(m, [
  [...p, .03], [p[0] + ca(a + seed) * l * .5, p[1] + l * (.3 + h(i + seed) * .3), p[2] + sa(a + seed) * l * .5, .017],
  [p[0] + ca(a + seed + .4) * l, p[1] + l * (.35 + h(i + seed + 2) * .7), p[2] + sa(a + seed + .4) * l, .003],
])));
grow('m_col', {
  body: [
    bough('bark', [[-.1, .72, 0, .3], [-.16, 1.05, .01, .2], [-.2, 1.4, .02, .17], [-.2, 1.62, .02, .14]]),
    ...pair(s => [.32, .0, -.36, -.7].map((x, i) => bough(s > 0 ? 'bark' : 'husk', [
      [x * .45 - .06, .86, s * .1, .1], [x * .8, .84 - i * .05, s * .36, .075], [x, .44 - i * .04, s * .69, .055], [x + .05, .06, s * .77, .042], [x - .02, -.3, s * .73, .008],
    ]))),
    // the living half
    bough('bark', [[-.2, 1.5, .04, .13], [-.12, 1.85, .28, .09], [.02, 2.15, .5, .05]]), bough('bark', [[-.2, 1.45, .04, .11], [-.5, 1.75, .3, .075], [-.72, 1.95, .5, .04]]),
    bough('bark', [[-.18, 1.6, .02, .1], [-.2, 2.05, .12, .07], [-.26, 2.4, .2, .04]]),
    crown('sprig', [.1, 2.28, .52], [.66, .42, .54], 190, 3, .09), crown('leaf', [-.72, 2.08, .54], [.54, .36, .44], 140, 4, .085), crown('blossom', [-.24, 2.58, .22], [.52, .34, .42], 150, 5, .08),
    ...[[.45, 2.0, .7], [-.02, 1.92, .8], [-.6, 1.8, .82], [-1.02, 1.86, .5], [.36, 2.1, .3]].map(([x, y, z], i) => lantern([x, y, z], .16 + i % 3 * .07, i % 2 ? 'glowE' : 'glowC')),
    ...ringOf(6, (a, i) => S('honey', .055, -.1 + ca(a) * .55, 2.0 + (i % 3) * .1, .55 + sa(a) * .3)),
    // the dead half
    bough('husk', [[-.2, 1.5, 0, .13], [-.06, 1.86, -.3, .09], [.12, 2.2, -.52, .05], [.3, 2.5, -.6, .012]]), bough('husk', [[-.2, 1.42, 0, .11], [-.52, 1.76, -.32, .07], [-.8, 2.14, -.5, .035], [-.94, 2.5, -.48, .008]]),
    twigs([.06, 2.08, -.46], .5, 1), twigs([.2, 2.34, -.56], .4, 2), twigs([-.62, 1.92, -.4], .5, 3), twigs([-.88, 2.3, -.5], .36, 4), twigs([-.1, 1.8, -.24], .36, 5),
    ...[[.16, 2.1, -.62, .3], [-.5, 1.78, -.42, .22], [-.92, 2.16, -.62, .34]].flatMap(([x, y, z, l]) => [L('vine', .008, .006, [x, y, z], [x, y - l, z]), S('bone', .075, x, y - l - .07, z, 1.1, .95, .9), L('bone', .045, .03, [x + .03, y - l - .08, z], [x + .13, y - l - .13, z]),
      ...pair(q => S('glowR', .018, x + .055, y - l - .05, z + q * .036))]),
    ...[.3, -.1, -.5].map((x, i) => shroom(x, .82 - i * .1, -.42, .075, i % 2 ? 'mushb' : 'mush', .2)), ...pair(q => shelf(-.2 + q * .4, .16, -.68, .15, -1, 'mushb')),
    // at its foot
    ...[[.2, .92, .22, 10, .24], [-.42, .72, .3, 10, .28], [.5, 1.0, .06, 9, .24], [-.85, .56, .12, 8, .24]].map(a => grass(...a)), fern(.1, .9, .36, 9, .36), fern(-.62, .62, .4, 8, .36), fern(-.3, .74, .44, 7, .3),
    flower('team', [.46, 1.02, .1], [.2, 1, .2], .22, 9), flower('team', [-.62, .68, .2], [0, 1, .2], .22, 9), flower('petal', [.24, .9, .42], [0, 1, .6], .17, 7), flower('bloom', [-.86, .5, .36], [-.2, 1, .7], .15, 7),
    vine([[.3, .9, .3], [.34, .6, .6], [.3, .3, .72], [.36, .02, .76], [.3, -.26, .72]], .022, .15, 'sprig', 'bloom'), shelf(.5, .1, .64, .14, 1),
  ],
  head: [
    grass(.0, .78, .1, 8, .2), fern(-.06, .76, .1, 6, .28), flower('team', [.33, .5, 0], [1, .7, 0], .15, 9, .4, 'glowC'),
    vine([[.3, -.24, .28], [.46, -.42, .24], [.58, -.6, .46], [.78, -.62, .36], [.95, -.8, .46], [1.1, -.62, .42]], .018, .13, 'sprig', 'team'),
    // the tusk of the dead side has cracked, and something still burns inside
    ...[[.62, -.62, -.4], [.82, -.71, -.45], [1.06, -.7, -.44]].map(([x, y, z]) => R('glowR', .098 - (x - .6) * .06, .008, x, y, z, 0, 1.4, .4)),
  ],
  // what one foot plants the other one buries
  ...Object.fromEntries(['frd', 'hrd'].map((n, i) => [n, [grass(.0, -.42, .02, 9, .2), ...ringOf(5, (a, j) => flower(j % 2 ? 'petal' : 'team', [ca(a) * .2, -.42 + (j % 2) * .1, sa(a) * .2], [ca(a), .8, sa(a)], .1, 6)), vine([[.1, .0, .16], [-.12, -.12, .18], [-.18, -.28, .02], [.0, -.36, -.18]], .014, .1, 'sprig', 'bloom')]])),
  ...Object.fromEntries(['fld', 'hld'].map(n => [n, [...ringOf(7, (a, j) => L('bone', .028, .004, [ca(a) * .16, -.36, sa(a) * .16], [ca(a) * .34, -.3 + (j % 2) * .12, sa(a) * .34])), ...ringOf(4, a => bough('husk', [[ca(a) * .17, -.05, sa(a) * .17, .03], [ca(a + .4) * .2, -.25, sa(a + .4) * .2, .024], [ca(a + .6) * .3, -.5, sa(a + .6) * .3, .008]])),
    ...ringOf(5, a => S('glowR', .018, ca(a) * .2, -.3, sa(a) * .2))]])),
});
graft('m_col', { flock: ['body', [-.2, 1.9, 0], ...[[.9, 0, 0], [1.05, .16, 1.3], [.85, .3, 2.9], [1.0, .1, 4.4]].map(([r, y, a]) => place([
  E('lily', [0, 0, 0], [.07, .022, .024]), L('beak', .01, .002, [.06, 0, 0], [.1, 0, 0]), ...pair(s => leaf('lily', [.01, .01, s * .015], [-.03, .07, s * .16], .035, .1)),
], ca(a) * r, y + .75, sa(a) * r, .9, 0, -a - 1.57, 0))] }, (P, u) => {
  P.flock.ry = -u.t * .55;
  P.flock.y = sin(u.t * .9) * .12;
  P.flock.rx = sin(u.t * .4) * .16;
});
MODELS.m_col.h = 3.5;
// Tortoise: an island with a hot spring. On its head sits the king of it
grow('m_vat', {
  body: [
    tree([-.62, .56, .26], .82, [-.5, .3], 'sprig', 60, 7, 'honey'), tree([.3, .6, -.36], .5, [.3, -.6], 'blossom', 34, 8), ...[[.02, .72, .42], [-.45, .7, -.3], [.34, .66, .18]].map(([x, y, z], i) => grass(x, y, z, 10, .26 + i * .03)),
    ...[[.12, .8, .34, .34], [.18, .78, .3, .26], [-.42, .8, .02, .32], [-.4, .8, -.1, .25]].flatMap(([x, y, z, t]) => [L('vine', .009, .006, [x, y - .06, z], [x + .02, y + t, z]), L('wood', .022, .019, [x + .02, y + t - .06, z], [x + .02, y + t + .04, z])]),
    ...[[-.28, .15, .07], [.06, -.2, .08], [-.02, .22, .055]].map(([x, z, r]) => D('sprig', r, .5, .006, x, .83 - r * .85, z)), flower('team', [.05, .83, -.18], [0, 1, 0], .15, 8, .5), flower('lily', [-.28, .83, .15], [0, 1, 0], .1, 8, .7, 'honey'),
    fern(.5, .5, .4, 7, .32), fern(-.1, .6, -.6, 7, .34), fern(-.8, .4, -.3, 7, .3), flower('team', [.62, .42, .1], [1, .8, .2], .2, 8), flower('petal', [-.3, .5, .68], [-.1, .8, 1], .17, 7), flower('bloom', [.1, .5, .68], [.2, .8, 1], .14, 6),
    ...ringOf(5, (a, i) => vine([[.55, .56], [.72, .44], [.86, .26], [.98, .06], [1.06, -.14], [1.05, -.34]].map(([r, y], j) => [-.05 + ca(a + .6 + j * .07) * r, y, sa(a + .6 + j * .07) * r * .9]), .016, .12, i % 2 ? 'sprig' : 'sprig2', 'petal')),
  ],
  neck: [fern(.12, .2, 0, 6, .26), grass(.3, .26, 0, 7, .16)],
});
graft('m_vat', { king: ['head', [.02, .22, 0], E('sprig', [0, .04, 0], [.09, .055, .075]), E('sprig2', [.05, .025, 0], [.055, .035, .062]), ...pair(s => [S('sprig', .028, .045, .095, s * .036), S('eyew', .02, .052, .102, s * .04), S('coal', .011, .066, .104, s * .043), E('sprig', [-.04, .02, s * .075], [.055, .026, .024]), E('sprig2', [.06, -.0, s * .055], [.03, .01, .02])]),
  ...ringOf(5, a => L('honey', .012, .002, [.02 + ca(a) * .028, .115, sa(a) * .028], [.02 + ca(a) * .04, .165, sa(a) * .04])), R('honey', .03, .007, .02, .112, 0, 1.57)] }, (P, u) => {
  P.king.s = 1 + sin(u.t * 2.4) * .04 + max0(sin(u.t * .8) - .7) * .5;
  P.king.ry = nz(u.t * .5, 4) * .8;
  P.king.y = max0(sin(u.t * .31 + 2) - .96) * 5;
});
// The Deep One: a reef that got tired of waiting for the tide
const coral = (p, u, l, m, seed = 0) => {
  const [a, b, c] = basis(u), q = (k, y) => p.map((v, i) => v + a[i] * y + (b[i] * ca(k) + c[i] * sa(k)) * y * .5), tip = q(seed, l * .62);
  return [
    L(m, l * .1, l * .07, p, tip),
    ...ringOf(4, (k, i) => {
      const e = q(k + seed, l * (.95 + h(i + seed) * .35)), f = tip.map((v, j) => v + (e[j] - v) * .55);
      return [L(m, l * .065, l * .04, tip, e), S('glowC', l * .05, ...e), ...fine([L(m, l * .045, l * .025, f, f.map((v, j) => v + a[j] * l * .3 + b[j] * l * .16 * (i % 2 ? 1 : -1))), S('glowC', l * .034, ...f.map((v, j) => v + a[j] * l * .31 + b[j] * l * .16 * (i % 2 ? 1 : -1)))])];
    }),
  ];
};
const anemone = (p, u, r, m = 'bloom') => {
  const [a, b, c] = basis(u);
  return [S(m, r * .62, ...p), ...ringOf(11, (k, i) => {
    const e = p.map((v, j) => v + a[j] * r * (1.1 + (i % 3) * .25) + (b[j] * ca(k) + c[j] * sa(k)) * r * (.65 + (i % 2) * .4));
    return (i % 2 ? fine : q => q)([L(m, r * .14, r * .08, p.map((v, j) => v + a[j] * r * .3 + (b[j] * ca(k) + c[j] * sa(k)) * r * .3), e), ...fine(S('lily', r * .1, ...e))]);
  })];
};
const kelp = (p, l, n, seed = 0) => Array.from({ length: n }, (_, i) => (i % 2 ? fine : q => q)(leaf(i % 2 ? 'sprig' : 'fern', [p[0] + (h(i + seed) - .5) * .2, p[1], p[2] + (h(i + seed + 4) - .5) * .2], [
  p[0] + (h(i + seed + 1) - .5) * .5, p[1] - l * (.7 + h(i + seed + 2) * .5), p[2] + (h(i + seed + 3) - .5) * .5,
], .06, .12, [1, .2, .3])));
grow('m_deep', {
  body: [
    ...[[.55, .62, 'coral'], [2.0, .55, 'petal'], [3.3, .7, 'coral'], [4.5, .6, 'blossom'], [5.6, .5, 'petal']].flatMap(([a, l, m], i) => coral([ca(a) * .82, .46, sa(a) * .78], [ca(a), 1, sa(a)], l, m, i)),
    ...[[1.25, 'bloom'], [2.7, 'team'], [3.95, 'bloom'], [5.1, 'team'], [.0, 'team']].flatMap(([a, m]) => anemone([ca(a) * 1.0, .3, sa(a) * .95], [ca(a), .7, sa(a)], .17, m)),
    ...fine(ringOf(14, (a, i) => D('carapb', .07 + h(i) * .03, 1.2, .02, ca(a) * 1.1, -.12 + h(i + 2) * .24, sa(a) * 1.05, sa(a) * 1.2, 0, -ca(a) * 1.2, 1, 1.3, 1))),
  ],
  trunk: [
    coral([-.42, .7, .16], [-1, .8, .3], .75, 'coral', 6), coral([-.4, .3, -.22], [-1, .5, -.4], .6, 'petal', 7), anemone([-.34, 1.05, -.1], [-1, .8, 0], .16, 'team'), ...pair(s => [kelp([.1, .75, s * .58], .8, 5, s + 3), anemone([.3, 1.0, s * .42], [.4, .8, s], .13, 'bloom')]).flat(9),
    vine([[.5, 1.0, .3], [.62, .85, .0], [.55, .95, -.3], [.2, 1.1, -.44]], .02, .15, 'sprig', 'team'),
  ],
  head: [coral([-1.5, 1.72, .14], [-.4, 1, .3], .6, 'coral', 8), coral([-1.1, 1.66, -.2], [-.2, 1, -.4], .5, 'blossom', 9), anemone([-.72, 1.42, .1], [0, 1, .1], .15, 'team'), kelp([-1.7, 1.1, .3], .9, 5, 11), kelp([-1.7, 1.1, -.3], .9, 5, 17)],
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * .7854 + .39, c = ca(a), s = sa(a); return [`k${i}b`, [[.2, .4, .6, .8].map((t, j) => S(j % 2 ? 'glowC' : 'glowV', .042 - j * .005, c * .72 * t, -.62 * t + .26 - t * .07, s * .72 * t)), i % 2 ? [] : kelp([c * .2, -.1, s * .2], .5, 3, i)]]; })),
  aL2: [anemone([.4, .32, -.1], [0, 1, 0], .12, 'bloom')], aR2: [anemone([.4, .32, .1], [0, 1, 0], .12, 'bloom')],
});
const jelly = (x, y, z, k) => place([D('jelly', .16, 1.5, .02, 0, 0, 0, 0, 0, 0, 1, .8, 1), S('glowC', .05, 0, .05, 0), ...ringOf(7, (a, i) => (i % 2 ? fine : q => q)(chain('jelly', [[ca(a) * .11, .0, sa(a) * .11, .012], [ca(a + .5) * .1, -.16, sa(a + .5) * .1, .008], [ca(a) * .13, -.34, sa(a) * .13, .003]])))], x, y, z, k);
graft('m_deep', { j1: ['body', [0, 1.5, 0], jelly(1.7, .2, .3, 1.1), jelly(-1.3, .7, 1.1, .8)], j2: ['body', [0, 1.9, 0], jelly(-1.2, .1, -1.4, 1), jelly(.6, .6, 1.8, .7)] }, (P, u) => {
  P.j1.ry = u.t * .32;
  P.j1.y = sin(u.t * 1.4) * .16;
  P.j2.ry = -u.t * .24;
  P.j2.y = sin(u.t * 1.1 + 2) * .18;
});
grow('m_brood', { head: [ringOf(8, (a, i) => leaf(i % 2 ? 'bloom' : 'petal', [.08, sa(a) * .1, ca(a) * .1], [.1, sa(a) * .24, ca(a) * .24], .045, .12, [1, 0, 0]))], tail: [leaf('sprig', [-.24, -.02, 0], [-.42, .08, .08], .04), leaf('sprig', [-.24, -.02, 0], [-.42, .08, -.08], .04)] });

// What comes up where the World Mammoth has stepped, and what is left of it a moment later
def('fx_bloom', { a: ['', [0, 0, 0], ...place([
  grass(0, 0, 0, 7, .42), fern(0, .02, 0, 5, .4), L('sprig', .018, .014, [0, 0, 0], [.05, .5, .02]), flower('petal', [.05, .5, .02], [.2, 1, .1], .2, 7, .3), L('sprig', .014, .01, [0, 0, 0], [-.16, .34, .12]), flower('team', [-.16, .34, .12], [-.4, 1, .3], .16, 7, .3),
  L('sprig', .014, .01, [0, 0, 0], [.1, .26, -.18]), flower('blossom', [.1, .26, -.18], [.3, 1, -.5], .14, 6, .35),
], 0, 0, 0)] }, null, { h: .6 });
// vines that feel their way up a building while it grows
{
  const turn = (y, r, a) => [ca(a) * r, y, sa(a) * r], twig = i => [turn(0, .02, i), turn(.22, .05, i + 1), turn(.44, .02, i + 2.2)];
  def('fx_vine', {
    a: ['', [0, 0, 0], ...place([vine([[0, -.5, 0], ...twig(0)], .05, .15, 'sprig'), fern(0, .05, 0, 6, .32), grass(.08, .02, 0, 6, .26)], 0, 0, 0)],
    b: ['a', turn(.44, .02, 2.2), ...place([vine(twig(1.3), .04, .15, 'sprig2', 'blossom')], 0, 0, 0)],
    c: ['b', turn(.44, .02, 3.5), ...place([vine(twig(2.6), .03, .13, 'sprig'), flower('team', turn(.3, .06, 3), [.5, 1, .2], .13, 7)], 0, 0, 0)],
    d: ['c', turn(.44, .02, 4.8), ...place([vine([...twig(.4), [.12, .56, .04], [.17, .48, .06]], .02, .11, 'sprig2'), flower('petal', [.17, .47, .06], [.6, -.6, .2], .12, 6)], 0, 0, 0)],
  }, (P, u) => {
    for (const [i, n] of ['a', 'b', 'c', 'd'].entries()) {
      P[n].rx = sin(u.t * 1.1 - i * .8) * .14;
      P[n].rz = -.12 - i * .13 + sin(u.t * .8 - i * .7) * .12;
    }
  }, { h: 1.9 });
}
def('fx_rot', { a: ['', [0, 0, 0], ...place([
  grass(0, 0, 0, 6, .3, 'coal'), chain('drift', [[0, 0, 0, .018], [.08, .3, .03, .014], [.2, .36, .06, .01], [.28, .24, .08, .006]]), flower('coal', [.28, .24, .08], [.6, -1, .1], .14, 5, .9, 'glowR'),
  chain('drift', [[0, 0, 0, .014], [-.12, .22, .08, .011], [-.24, .2, .16, .006]]), flower('coal', [-.24, .2, .16], [-.6, -1, .3], .11, 5, .9, 'coal'), S('bone', .05, .1, .03, -.16, 1.1, .9, .9),
], 0, 0, 0)] }, null, { h: .4 });
