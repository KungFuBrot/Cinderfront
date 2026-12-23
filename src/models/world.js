// Scenery: rocks, plants and ruins of the three landscapes
import * as THREE from '../../vendor/three.module.js';
import { sh, O, ringOf, ca, sa, C, S, L, B, lazy, V, at, R, gear } from '../shapes.js';
import { def } from './kit.js';

def('ore', {
  a: [
    '', [0, 0, 0], sh(new THREE.DodecahedronGeometry(.42), 'rock', 0, .1, 0), O('ore', .3, .05, .42, .02, .8, 1.9, .8),
    O('ore', .22, -.25, .3, .15, .8, 1.8, .8, .6), O('ore', .2, .25, .28, -.2, .8, 1.7, .8, 1), O('ore', .14, .1, .24, .32, .8, 1.6, .8),
  ],
});
def(
  'gas',
  {
    a: [
      '', [0, 0, 0],
      ...ringOf(9, (a, i) => [
        sh(new THREE.DodecahedronGeometry(.45 + (i % 3) * .1), 'rock', ca(a) * 1, .12, sa(a) * 1, a, a, 0, 1, .7, 1),
      ]),
      C('aether', .75, .75, .1, 0, .16, 0, 0, 0, 0, 16), O('aether', .2, .85, .4, .3, .8, 2, .8), O('aether', .16, -.8, .4, -.4, .8, 2, .8),
    ],
  },
  null, { smoke: [[0, .3, 0, .3]], gas: 1 }
);
// What is left of a fallen unit
def('meat', {
  a: [
    '', [0, 0, 0], S('sinew', .3, 0, .02, 0, 1.5, .4, 1.1), S('sinew', .2, .3, .02, .2, 1.3, .45, 1),
    S('hide', .17, -.28, .02, .16, 1.3, .45, 1), S('hide', .13, .05, .1, -.14, 1.6, .6, 1),
    ...[0, 1, 2].map(k => L('bone', .03, .012, [-.18 + k * .14, .06, -.1], [-.12 + k * .14, .3 - k * .04, .1])),
    L('sinew', .05, .02, [-.3, .05, 0], [-.68, .02, -.14]), L('sinew', .05, .02, [.3, .05, -.1], [.62, .02, -.34]),
    B('rust', .2, .05, .26, .16, .09, -.2, .3, .5, .25),
  ],
});
// Plants: thorn bushes in the wastes, thick leaves on overgrown ground. Drawn by the thousand, so they stay simple.
const cone = (m, r, a, b) => lazy(
  m,
  () => new THREE.CylinderGeometry(r * .12, r, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 4, 1, true).translate(
    0, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2, 0
  ),
  new THREE.Matrix4().compose(
    V(...a), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()), V(1, 1, 1)
  )
);
const leaf = (m, a, len, w, up) => lazy(m, () => {
  const g = new THREE.BufferGeometry(), x = ca(a), z = sa(a),
    P = [
      0, 0, 0, x * len * .5 - z * w, up * .8, z * len * .5 + x * w, x * len * .5 + z * w, up * .8, z * len * .5 - x * w, x * len, up * .55,
      z * len,
    ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex([0, 1, 2, 2, 1, 3, 0, 2, 1, 2, 3, 1]);
  g.computeVertexNormals();
  g.attributes.normal.array.fill(0);
  for (let i = 1; i < 12; i += 3) g.attributes.normal.array[i] = 1;
  return g;
});
def('bush0', {
  a: [
    '', [0, 0, 0],
    ...ringOf(7, (a, i) => {
      const r = .22 + (i % 3) * .1, h = .5 + (i * 5 % 4) * .12;
      return [
        cone('dry', .035, [0, 0, 0], [ca(a) * r, h, sa(a) * r]),
        cone('dry', .02, [ca(a) * r * .55, h * .55, sa(a) * r * .55], [ca(a + .9) * r * 1.5, h * .85, sa(a + .9) * r * 1.5]),
      ];
    }),
    ...ringOf(9, (a, i) => [leaf('leaf', a, .3 + (i % 3) * .09, .06, .26 + (i % 2) * .16)]),
  ],
});
def('bush1', {
  a: [
    '', [0, 0, 0], ...ringOf(8, (a, i) => [leaf(i % 2 ? 'leaf' : 'moss', a, .5 + (i % 3) * .14, .12, .42 + (i % 2) * .22)]),
    ...ringOf(5, a => [leaf('moss', a + .4, .3, .09, .62)]),
    ...ringOf(3, (a, i) => [
      cone('sinew', .03, [ca(a) * .08, 0, sa(a) * .08], [ca(a) * .2, .62 + i * .1, sa(a) * .2]),
      lazy('glowG', () => new THREE.OctahedronGeometry(.055), at(ca(a) * .2, .66 + i * .1, sa(a) * .2)),
    ]),
  ],
});
const prop = (id, ...s) => def(id, { a: ['', [0, 0, 0], ...s] });
prop('p_ash0', C('rust', .4, .55, 3.4, 0, 1.6, 0, .05, 0, .1), R('iron', .48, .06, .1, 2.6, 0, 1.57), C(
  'rust', .3, .3, 1.4, .9, .4, .3, 0, .4, 1.4
));
prop('p_ash1', ...gear('rust', 1.5, 14, .25).map(s => (s.g.rotateX(1.2).translate(0, .6, 0), s)));
prop(
  'p_ash2', L('iron', .12, .1, [-1, 0, -.5], [-.3, 3.2, 0], 4), L('iron', .12, .1, [1, 0, -.5], [.3, 3.2, 0], 4),
  B('rust', 1.6, .1, .1, 0, 1.4, -.25), B('rust', 1.2, .1, .1, 0, 2.2, -.12)
);
prop('p_ash3', sh(new THREE.DodecahedronGeometry(1), 'rock', 0, .3, 0, .3, .5, 0, 1.2, .9, 1), sh(
  new THREE.DodecahedronGeometry(.6), 'rock', 1, .1, .4
));
prop(
  'p_rot0', L('sinew', .35, .18, [0, 0, 0], [.2, 2, .1], 8), S('pale', .9, .2, 2.1, .1, 1.2, .4, 1.2),
  ...ringOf(5, a => [S('glowG', .1, .2 + ca(a) * .7, 1.95, .1 + sa(a) * .7)])
);
prop(
  'p_rot1',
  ...[-.8, -.3, .2, .7].flatMap(x => [
    L('bone', .14, .05, [x, 0, .8], [x + .1, 1.9, .2]), L('bone', .14, .05, [x, 0, -.8], [x + .1, 1.9, -.2]),
  ])
);
prop(
  'p_rot2', S('sinew', .7, 0, .2, 0, 1.2, .7, 1), S('glowG', .22, .3, .6, .2), S('glowG', .15, -.4, .5, -.1),
  C('rust', .15, .2, 1.4, -.3, .7, .5, .3)
);
prop('p_rot3', L('moss', .25, .05, [0, 0, 0], [.4, 2.6, 0]), L('moss', .1, .02, [.2, 1.4, 0], [1, 2, .5]), L(
  'moss', .1, .02, [.25, 1.7, 0], [-.5, 2.4, -.4]
));
prop('p_aether0', O('aether', .7, 0, 1, 0, .8, 2.2, .8), O('aether', .4, .7, .5, .3, .8, 1.8, .8), sh(
  new THREE.DodecahedronGeometry(.7), 'stone', 0, .1, 0
));
prop('p_aether1', sh(new THREE.CylinderGeometry(.4, .55, 2.6, 6), 'stone', 0, 1.2, 0, .1, 0, .16), B(
  'gold', 1.1, .12, 1.1, -.2, 2.2, 0, .1, 0, .16
));
prop('p_aether2', ...gear('silver', 1.4, 12, .2).map(s => (s.g.rotateZ(1.1).translate(0, .7, 0), s)));
prop(
  'p_aether3', B('slate', 2, 1.4, .4, 0, .6, 0, 0, .3, .08), B('gold', 1, .1, .42, 0, 1.2, .05, 0, .3, .08),
  sh(new THREE.DodecahedronGeometry(.5), 'stone', 1, .1, .5)
);
