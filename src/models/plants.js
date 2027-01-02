// Plants and stones of the three landscapes. They are drawn by the thousand, so they stay simple.
// f_ small growth, t_ trees, k_ stones
import * as THREE from '../../vendor/three.module.js';
import { sh, O, ringOf, ca, sa, S, L, E, lazy, V, at, chain } from '../shapes.js';
import { def } from './kit.js';

const h = i => { const v = Math.sin(i * 78.233) * 43758.5; return v - Math.floor(v); };
const cone = (m, r, a, b) => {
  const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = d.length();
  return lazy(m, () => new THREE.CylinderGeometry(r * .12, r, h, 4, 1, true).translate(0, h / 2, 0), new THREE.Matrix4().compose(
    V(...a), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)
  ));
};
// Flat strips through points [x, y, z, half width], seen from both sides. Their light comes from above, like that of a meadow
const strip = (m, pts, side) => lazy(m, () => {
  const g = new THREE.BufferGeometry(), P = [], N = [], I = [];
  pts.forEach(([x, y, z, w], i) => {
    P.push(x - side[0] * w, y, z - side[1] * w, x + side[0] * w, y, z + side[1] * w);
    N.push(-side[0] * .35, .94, -side[1] * .35, side[0] * .35, .94, side[1] * .35);
    if (i) { const a = i * 2; I.push(a - 2, a - 1, a, a, a - 1, a + 1, a - 2, a, a - 1, a, a + 1, a - 1); }
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
});
export const leaf = (m, a, len, w, up) => strip(
  m, [[0, 0, 0, w * .25], [ca(a) * len * .5, up * .8, sa(a) * len * .5, w], [ca(a) * len, up * .55, sa(a) * len, .004],], [-sa(a), ca(a)]
);
// a blade of grass: rises steeply and bends over
const blade = (m, a, h, out, w, x = 0, z = 0) => strip(
  m, [[x, 0, z, w], [x + ca(a) * out * .3, h * .62, z + sa(a) * out * .3, w * .8], [x + ca(a) * out, h, z + sa(a) * out, .003],],
  [-sa(a), ca(a)]
);
// a fern leaf: a bent stalk with leaflets on both sides
const fern = (m, a, len, up, n) => {
  const p = t => [ca(a) * len * t, up * Math.sin(t * 2.3), sa(a) * len * t];
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / (n + .4), q = p(t), k = len * .36 * Math.sin(Math.min(1, t * 1.15) * 2.7 + .25);
    return [-1, 1].map(s => strip(
      m, [[q[0], q[1], q[2], len * .045], [q[0] + ca(a + s * 1.15) * k, q[1] - k * .18, q[2] + sa(a + s * 1.15) * k, .004],], [ca(a), sa(a)]
    ));
  });
};
// a crown: leaves scattered over a flattened ball, dark inside and lit like the ball itself
export const crown = (m, [x, y, z], [rx, ry, rz], n, seed = 0, w = .11) => lazy(m, () => {
  const g = new THREE.BufferGeometry(), P = [], N = [], I = [];
  for (let i = 0; i < n; i++) {
    const u = 1 - 2 * (i + .5) / n, a = i * 2.4 + seed, k = Math.sqrt(1 - u * u),
      d = [ca(a) * k, u, sa(a) * k], r = .55 + .5 * h(i + seed * 7), b = h(i * 3 + seed) * 6.283,
      t = [ca(b), .15 - .5 * h(i + 2), sa(b)], s = [-sa(b), .25, ca(b)], l = w * (1.3 + h(i + 5)),
      c = [x + d[0] * rx * r, y + d[1] * ry * r, z + d[2] * rz * r], o = i * 4;
    for (const [f, e] of [[-1, 0], [0, .5], [0, -.5], [1, 0]]) {
      P.push(...c.map((v, q) => v + t[q] * l * f + s[q] * w * 1.5 * e));
      N.push(d[0] * .75, d[1] * .75 + .5, d[2] * .75);
    }
    I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o, o + 2, o + 1, o + 2, o + 3, o + 1);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  g.normalizeNormals();
  return g;
});
const grow = (id, ...s) => def(id, { a: ['', [0, 0, 0], ...s.flat(9)] }, null, { h: 1 });
const tuft = (m, m2, n, tall, out, w, r = .1) => ringOf(n, (a, i) => blade(
  i % 3 ? m : m2, a + h(i), tall * (.55 + h(i + 9) * .6), out * (.5 + h(i + 5)), w, ca(a * 2.1) * r * h(i + 2), sa(a * 2.1) * r * h(i + 3)
));

// eaten by the machines
grow(
  'bush0',
  ringOf(7, (a, i) => {
    const r = .22 + (i % 3) * .1, y = .5 + (i * 5 % 4) * .12;
    return [
      cone('dry', .035, [0, 0, 0], [ca(a) * r, y, sa(a) * r]),
      cone('dry', .02, [ca(a) * r * .55, y * .55, sa(a) * r * .55], [ca(a + .9) * r * 1.5, y * .85, sa(a + .9) * r * 1.5]),
    ];
  }),
  ringOf(9, (a, i) => leaf('leaf', a, .3 + (i % 3) * .09, .06, .26 + (i % 2) * .16))
);
// taken over by the Mutants: ferns, fresh grass, and a single flower
grow(
  'bush1',
  ringOf(6, (a, i) => fern(i % 2 ? 'sprig' : 'fern', a + h(i) * .5, .46 + (i % 3) * .1, .34 + h(i + 3) * .2, 5)),
  tuft('sprig2', 'sprig', 11, .42, .2, .024, .12),
  crown('sprig', [0, .2, 0], [.26, .2, .26], 16, 2, .1),
  ringOf(1, (a, i) => {
    const r = .1 + h(i + 4) * .2, x = ca(a) * r, z = sa(a) * r, y = .38 + h(i + 7) * .3, m = ['petal', 'blossom', 'bloom'][i % 3];
    return [
      blade('sprig', a, y, r * .6, .012, x * .3, z * .3), ringOf(5, b => strip(m, [[x, y, z, .012], [x + ca(b) * .05, y + .025, z + sa(b) * .05, .03], [x + ca(b) * .095, y + .01, z + sa(b) * .095, .004]], [-sa(b), ca(b)])),
      lazy('glowG', () => new THREE.OctahedronGeometry(.018), at(x, y + .02, z)),
    ];
  })
);

// the wastes
grow('f_ash0', tuft('straw', 'dry', 13, .5, .3, .022));
grow('f_ash1', [[0, 0, .62, .1], [.17, .06, .38, .075], [-.13, .13, .3, .07], [.02, -.17, .24, .06]].map(([x, z, y, r], i) => [
  L('cactus', r * .8, r, [x, 0, z], [x * 1.25, y, z * 1.25]),
  ringOf(5, a => cone('straw', .008, [x * 1.1 + ca(a) * r * .8, y * .7, z * 1.1 + sa(a) * r * .8], [
    x * 1.1 + ca(a) * r * 1.7, y * .78, z * 1.1 + sa(a) * r * 1.7,
  ])),
  i < 2 ? S('bloom', r * .5, x * 1.25, y + r * 1.05, z * 1.25, 1, .7, 1) : [],
]));
grow('f_ash2', ringOf(5, (a, i) => {
  const r = .3 + h(i) * .2, y = .55 + h(i + 3) * .4, p = [ca(a) * r, y, sa(a) * r];
  return [
    cone('bark', .03, [0, 0, 0], p),
    [.6].map((t, k) => cone('bark', .016, p.map(v => v * t), [
      p[0] * t + ca(a + 1.2 - k * 2.4) * .22, y * t + .24, p[2] * t + sa(a + 1.2 - k * 2.4) * .22,
    ])),
  ];
}));
grow(
  'f_ash3', ringOf(9, (a, i) => leaf(i % 2 ? 'bloom' : 'rust', a + i, .16 + h(i) * .14, .045, .1 + h(i + 4) * .1)),
  S('straw', .035, 0, .1, 0)
);
// the valley
grow('f_rot0', tuft('fern', 'moss', 15, .62, .34, .026, .14));
grow('f_rot1', ringOf(6, (a, i) => fern(i % 2 ? 'fern' : 'leaf', a + h(i) * .6, .5 + h(i + 2) * .2, .34 + h(i + 6) * .16, 7)));
grow('f_rot2', [[0, 0, .3, .13], [.17, .05, .2, .1], [-.1, .14, .16, .08], [.04, -.15, .12, .07], [-.18, -.06, .09, .05]].map(
  ([x, z, y, r], i) => [L('pale', r * .3, r * .2, [x, 0, z], [x, y, z]), E(i % 2 ? 'capv' : 'capr', [x, y + r * .15, z], [r, r * .5, r]),]
));
grow('f_rot3', tuft('leaf', 'fern', 6, .26, .3, .05), ringOf(3, (a, i) => {
  const x = ca(a) * .13, z = sa(a) * .13, y = .6 + i * .13;
  return [
    cone('moss', .018, [0, 0, 0], [x, y, z]),
    ringOf(5, b => strip(
      'petal', [[x, y, z, .012], [x + ca(b) * .08, y - .03, z + sa(b) * .08, .028], [x + ca(b) * .1, y - .1, z + sa(b) * .1, .004]],
      [-sa(b), ca(b)]
    )),
    S('glowG', .025, x, y - .01, z),
  ];
}));
// the plateau
grow('f_aether0', tuft('frost', 'frond', 12, .46, .22, .02));
grow('f_aether1', [[0, 0, .5, 0], [.12, .05, .32, .4], [-.1, .09, .28, -.45], [.02, -.13, .22, .1]].map(([x, z, y, r], i) => O(
  i ? 'frost' : 'aether', .1, x, y * .45, z, .7, y * 5, .7, r
)));
grow('f_aether2', ringOf(5, (a, i) => {
  const k = .8 + h(i) * .4,
    p = [[0, 0, .03], [.12, .3, .035], [.26, .5, .03], [.36, .52, .025], [.38, .42, .018], [.31, .39, .008]].map(
      ([r, y, w]) => [ca(a) * r * k, y * k, sa(a) * r * k, w]
    );
  return [strip('frond', p, [-sa(a), ca(a)]), S('petal', .028, p[5][0], p[5][1], p[5][2])];
}));
grow('f_aether3', ringOf(7, (a, i) => [
  cone('frond', .012, [0, 0, 0], [ca(a) * .2, .3 + h(i) * .18, sa(a) * .2]),
  S('frost', .05 + h(i + 3) * .025, ca(a) * .2, .32 + h(i) * .18, sa(a) * .2),
]));

// trees: only where nobody walks
const limb = (m, p, d, r, len, n, seed, out) => {
  const q = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], l = [L(m, r, r * .62, p, q)];
  if (!n) out.push(q);
  else for (let i = 0; i < 2 + (n > 1); i++) {
    const a = seed * 2.7 + i * 2.3, v = [d[0] + ca(a) * .8, d[1] * .75 + .15, d[2] + sa(a) * .8], s = Math.hypot(...v);
    l.push(...limb(m, q, v.map(x => x / s), r * .6, len * .72, n - 1, seed * 1.9 + i + 1, out));
  }
  return l;
};
{
  const a = [], b = [], c = [];
  grow('t_ash0', limb('bark', [0, -.2, 0], [.08, 1, .05], .2, 1.3, 3, 1, a), a.slice(0, 5).map(p => cone(
    'bark', .03, p, [p[0] * 1.15, p[1] + .35, p[2] * 1.15]
  )));
  grow(
    't_ash1',
    [0, 1, 2].map(i => [
      L(
        'cactus', .2 - i * .03, .22 - i * .03, i ? [0, .7 + i * .35, 0] : [0, -.1, 0],
        i ? [ca(i * 3) * .62, .8 + i * .35, sa(i * 3) * .3] : [0, 2.5, 0]
      ),
      i ? L('cactus', .16, .17, [ca(i * 3) * .62, .8 + i * .35, sa(i * 3) * .3], [ca(i * 3) * .66, 1.7 + i * .3, sa(i * 3) * .34]) : [],
    ]),
    S('bloom', .1, 0, 2.7, 0)
  );
  grow('t_rot0', limb('birch', [0, -.2, 0], [.05, 1, -.06], .19, 1.5, 2, 2, b), b.map((p, i) => crown(
    i % 2 ? 'fern' : 'leaf', [p[0], p[1] + .1, p[2]], [.85, .55, .85], 60, i, .1
  )));
  grow(
    't_rot1', chain('bark', [[0, -.2, 0, .24], [.1, 1, .05, .15], [-.05, 2.1, 0, .1], [.02, 3.2, .05, .04]]),
    Array.from({ length: 7 }, (_, i) => ringOf(6 - (i > 4) * 2, (a, k) => fern(
      k % 2 ? 'fern' : 'moss', a + i * .7, 1.15 - i * .13, .12 + i * .03, 5
    ).flat(9).map(s => ({ ...s, g: s.g.translate(0, .9 + i * .36, 0) }))))
  );
  grow('t_aether0', limb('slate', [0, -.2, 0], [0, 1, .08], .17, 1.2, 2, 3, c), c.map((p, i) => O(
    i % 3 ? 'frost' : 'aether', .2, p[0], p[1] + .22, p[2], .75, 2 + h(i) * 1.4, .75, i
  )));
  grow(
    't_aether1', L('frond', .12, .05, [0, -.1, 0], [.1, 2.2, 0]),
    ringOf(8, (a, i) => {
      const k = 1 + h(i) * .4;
      return strip(
        'frond',
        [
          [.1, 2.2, 0, .05], [.1 + ca(a) * .5 * k, 2.55, sa(a) * .5 * k, .11], [.1 + ca(a) * .95 * k, 2.2, sa(a) * .95 * k, .09],
          [.1 + ca(a) * 1.1 * k, 1.6, sa(a) * 1.1 * k, .01],
        ],
        [-sa(a), ca(a)]
      );
    }),
    S('petal', .13, .1, 2.3, 0)
  );
}
// stones, from gravel to boulders
const stone = (r, x, y, z, m = 'rock', a = 0, sx = 1, sy = .8) => sh(new THREE.DodecahedronGeometry(r), m, x, y, z, 0, a, 0, sx, sy, 1);
for (const [k, m] of [['ash', 'redrock'], ['rot', 'mossrock'], ['aether', 'stone']]) {
  grow(
    'k_' + k + '0', stone(.95, 0, .3, 0, m), stone(.5, .85, .1, .45, m, 1), stone(.3, .5, .05, -.8, m, 2), stone(.22, -.9, .05, .3, m, 3)
  );
  grow('k_' + k + '1', stone(.7, 0, .25, 0, m, .5, 1.5, .7), stone(.36, -.8, .1, .5, m, 2));
  grow(
    'k_' + k + '2', stone(.24, 0, .05, 0, m), stone(.15, .32, .02, .1, m, 1), stone(.11, -.2, .02, .26, m, 2)
  );
}
