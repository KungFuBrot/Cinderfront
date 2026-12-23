// Procedural models. Every model is a small skeleton: named parts with a parent and a pivot, plus an
// animation function that poses the parts each frame. Forward is +X, up is +Y.
import * as THREE from '../vendor/three.module.js';
import { skinned } from './flesh.js';
import {
  MAT, V, clamp, at, B, C, S, R, O, L, T, pair, studs, gear, ringOf, ca, sa, lazy, sh, bake, place, setDetail, getDetail, E, X, M, loft,
  chain, cut, paint, put, flip
} from './shapes.js';
import { head, jacket, collar, sleeve, arm, fist, hips, thigh, shin } from './people.js';

export const MODELS = {};
// parts: {name: [parent, [pivot], shapes...]}
function def(id, parts, anim, opt = {}) {
  const names = Object.keys(parts),
    ps = names.map(n => ({ n, parent: parts[n][0] ? names.indexOf(parts[n][0]) : -1, p: parts[n][1], shapes: parts[n].slice(2) }));
  const pose = ps.map(() => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 })), P = Object.fromEntries(names.map((n, i) => [n, pose[i]]));
  // slow: computed by the workers in meshes.js
  const flesh = id.startsWith('m_') || opt.flesh, slow = !!flesh || ps.some(p => p.shapes.flat(9).some(s => s.statue));
  MODELS[id] = {
    id, parts: ps, pose, P, anim: anim || (() => {}), h: 1.4, flesh: id.startsWith('m_'), ...opt, org: !!flesh && opt.body !== 'machine',
    cache: [], slow,
    geo(level = 1) {
      setDetail(level);
      return (this.cache[level] ||= this.flesh ? [skinned(ps, level, MAT, bake, this)] : ps.map(p => bake(p.shapes)));
    },
  };
}
// Extra shapes for parts that already exist, so the skeletons above stay readable
function more(id, parts) {
  for (const [n, shapes] of Object.entries(parts)) {
    const p = MODELS[id].parts.find(p => p.n === n);
    if (!p) throw new Error(id + ' has no part ' + n);
    p.shapes.push(...shapes);
  }
}
// ---- animation helpers. u: {t time, w walk phase, mv 0..1 moving, a seconds since shot, wk working 0..1, sg siege 0..1, aim, hp 0..1}
const sin = Math.sin, abs = Math.abs,
  kick = (a, len = .25) => (a < len ? 1 - a / len : 0),
  swing = (a, len) => (a < len ? sin(a / len * Math.PI) : 0);

// Two-legged figures share one skeleton
function biped(id, o) {
  const k = o.k || 1, H = .52 * k, s = (o.wide || .13) * k;
  def(
    id,
    {
      hip: ['', [0, H, 0], ...(o.hip || [])], torso: ['hip', [0, .06 * k, 0], ...o.torso],
      head: ['torso', [(o.hx || .02) * k, (o.hy || o.opt?.hy || .42) * k, 0], ...o.head],
      legL: ['hip', [0, 0, -s], ...o.leg], legR: ['hip', [0, 0, s], ...o.leg], shinL: ['legL', [0, -.25 * k, 0], ...o.shin],
      shinR: ['legR', [0, -.25 * k, 0], ...o.shin],
      armL: ['torso', [0, (o.ay || .32) * k, -(o.aw || .24) * k], ...o.armL],
      armR: ['torso', [0, (o.ay || .32) * k, (o.aw || .24) * k], ...o.armR], ...(o.extra || {}),
    },
    (P, u) => {
      const w = u.w * (o.pace || 5.2) / k, m = u.mv, br = sin(u.t * 2.1) * .02;
      P.legL.rz = sin(w) * .75 * m;
      P.legR.rz = -sin(w) * .75 * m;
      P.shinL.rz = -Math.max(0, ca(w)) * .95 * m;
      P.shinR.rz = -Math.max(0, -ca(w)) * .95 * m;
      P.hip.y = (abs(ca(w)) * .06 - .03) * m * k + br * .5;
      P.torso.rz = -.13 * m + br;
      P.torso.ry = sin(w) * .12 * m;
      P.head.ry = (1 - m) * sin(u.t * .7) * .3;
      P.head.rz = .1 * m;
      P.armL.rz = -sin(w) * .4 * m;
      P.armR.rz = sin(w) * .3 * m;
      o.anim?.(P, u);
    },
    { h: 1.25 * k, ...o.opt }
  );
}
// Many-legged crawlers: n leg pairs, each upper + lower segment
const legParts = (n, o) => {
  const out = {};
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const f = n > 1 ? i / (n - 1) * 2 - 1 : 0, nm = `l${i}${s > 0 ? 'r' : 'l'}`, px = -f * o.len, a = o.up, b = o.out;
    out[nm] = [
      o.body, [px, 0, s * o.w], L(o.m, o.r * (o.blunt ? 1.35 : 1), o.r * (o.blunt ? .9 : .75), [0, 0, 0], [-f * o.len * .35, a, s * b]),
      ...(o.blunt ? [S(o.m, o.r * 1.4, -f * o.len * .08, a * .2, s * b * .12, 1.2, 1, 1)] : []),
      ...(o.joint ? [S(o.joint, o.r * (o.blunt ? .95 : 1.35), -f * o.len * .35, a, s * b)] : []),
    ];
    out[nm + 'd'] = [
      nm, [-f * o.len * .35, a, s * b],
      ...(o.blunt
        ? [
          L(o.m2 || o.m, o.r * .95, o.r * .72, [0, 0, 0], [-f * o.len * .3, (-a - o.y) * .5, s * b * .5]),
          L(o.m2 || o.m, o.r * .72, o.r * .66, [-f * o.len * .3, (-a - o.y) * .5, s * b * .5], [
            -f * o.len * .25, -a - o.y + o.r * .5, s * b * .55,
          ]),
          S(o.m2 || o.m, o.r * .9, -f * o.len * .25 + o.r * .2, -a - o.y + o.r * .45, s * b * .55, 1.35, .7, 1.2),
        ]
        : [L(o.m2 || o.m, o.r * .75, o.r * .2, [0, 0, 0], [-f * o.len * .25, -a - o.y, s * b * .55])]),
    ];
  }
  return out;
};
const gait = (P, u, n, sp, amp = .4) => {
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const p = u.w * sp + (i + (s > 0 ? 1 : 0)) * Math.PI + i * .4, k = `l${i}${s > 0 ? 'r' : 'l'}`;
    P[k].ry = -sin(p) * amp * u.mv * s * -1;
    P[k].rx = -Math.max(0, ca(p)) * .45 * s * u.mv;
    P[k + 'd'].rx = Math.max(0, ca(p)) * .3 * s * u.mv + sin(u.t * 1.3 + i) * .02;
  }
};

const max0 = v => Math.max(0, v);
const bolts = (l, r = .014, m = 'silver') => l.map(p => S(m, r, ...p)),
  row = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) * 2 - 1 : 0)).flat(9);

// =============================== ROBOTS ===============================
// Made for killing: black steel, sharp edges and one red light. Their parts are functions, because the Survivors build with them.
const spike = (r, a, b, m = 'blade') => L(m, r, r * .08, a, b), hose = (r, a, b) => L('char', r, r, a, b);
const missile = (x, y, z, k = 1, rz = 0) => [
  C('plate', .036 * k, .036 * k, .26 * k, x, y, z, 0, 0, 1.57 + rz),
  sh(new THREE.ConeGeometry(.036 * k, .1 * k, 6), 'warn', x + .18 * k * ca(rz), y + .18 * k * sa(rz), z, 0, 0, -1.57 + rz),
];
const pod = (x, y, z, ny, nz, k = 1, m = 'gun', rz = 0) => [
  T(m, [.34 * k, nz * .11 * k + .05], [.3 * k, nz * .11 * k + .03], ny * .11 * k + .06, x, y, z, 0, 0, rz),
  ...Array.from({ length: ny * nz }, (_, i) => {
    const a = (Math.floor(i / nz) - (ny - 1) / 2) * .11 * k, b = (i % nz - (nz - 1) / 2) * .11 * k,
      X = x + .16 * k * ca(rz) - a * sa(rz), Y = y + a * ca(rz) + .16 * k * sa(rz);
    return [
      C('char', .045 * k, .045 * k, .06 * k, X, Y, z + b, 0, 0, 1.57 + rz),
      sh(new THREE.ConeGeometry(.032 * k, .08 * k, 6), 'warn', X + .04 * k * ca(rz), Y + .04 * k * sa(rz), z + b, 0, 0, -1.57 + rz),
    ];
  }),
];
const tread = (z, l, h, w = .3) => [
  B('char', l, h, w, 0, 0, z), ...[-1, 1].map(s => C('char', h / 2, h / 2, w, s * l / 2, 0, z, 1.57, 0, 0, 14)),
  ...Array.from({ length: Math.round(l / .24) }, (_, i) => (i + .5) / Math.round(l / .24) * l - l / 2).flatMap(
    x => [B('gun', .1, .045, w + .05, x, h / 2, z), B('gun', .1, .045, w + .05, x, -h / 2, z)]
  ),
  ...[-.32, 0, .32].map(k => C('plate', h * .24, h * .24, w + .06, k * l, 0, z, 1.57, 0, 0, 6)),
];
const saw = (r, w = .05) => [
  C('blade', r * .8, r * .8, w, 0, 0, 0, 1.57, 0, 0, 20), C('char', r * .3, r * .3, w * 2.4, 0, 0, 0, 1.57),
  ...ringOf(10, a => [
    sh(new THREE.ConeGeometry(r * .17, r * .5, 3), 'blade', ca(a) * r * .92, sa(a) * r * .92, 0, 0, 0, a - 2.1, 1, 1, .3),
  ]),
];
const optic = (r, x, y, z = 0, m = 'glowR') => [
  C('char', r * 1.5, r * 1.7, .1, x - .02, y, z, 0, 0, 1.57, 8), S(m, r, x + .02, y, z, .6, 1, 1),
];
def(
  'r_worker',
  {
    base: ['', [0, .15, 0], ...tread(-.19, .42, .24, .14), ...tread(.19, .42, .24, .14), T('gun', [.4, .3], [.26, .22], .16, 0, .14, 0)],
    body: [
      'base', [0, .28, 0], T('plate', [.3, .34], [.16, .2], .3, 0, .12, 0, 0, 0, 0, -.06),
      T('gun', [.16, .3], [.06, .16], .2, .15, .06, 0, 0, 0, -.5), ...optic(.05, .19, .17), B('team', .16, .12, .02, -.04, .1, .165),
      B('team', .16, .12, .02, -.04, .1, -.165), hose(.02, [-.14, .2, .08], [-.2, .02, .12]), hose(.02, [-.14, .2, -.08], [-.2, .02, -.12]),
      spike(.02, [-.1, .26, 0], [-.22, .5, 0], 'gun'),
    ],
    armL: [
      'body', [.02, .1, -.2], S('char', .05, 0, 0, 0), L('gun', .04, .03, [0, 0, 0], [.2, .1, -.06]),
      L('plate', .035, .025, [.2, .1, -.06], [.36, -.06, .02]), spike(.035, [.35, -.05, .04], [.58, -.12, .03]),
      spike(.035, [.35, -.07, -.01], [.56, -.2, .0]),
    ],
    armR: [
      'body', [.02, .1, .2], S('char', .05, 0, 0, 0), L('gun', .04, .03, [0, 0, 0], [.2, .1, .06]),
      L('plate', .035, .025, [.2, .1, .06], [.36, -.06, -.02]), spike(.035, [.35, -.05, -.04], [.58, -.12, -.03]),
      S('glowR', .025, .37, -.02, -.02),
    ],
  },
  (P, u) => {
    P.body.rz = -.12 * u.mv + sin(u.t * 1.8) * .03;
    P.body.ry = (1 - u.mv) * twitch(u.t, 3, 1.4) * .6;
    P.base.y = sin(u.w * 14) * .01 * u.mv;
    P.armL.rz = u.wk * sin(u.t * 11) * .5 + swing(u.a, .3) * .8;
    P.armR.rz = u.wk * sin(u.t * 11 + 2.4) * .5 + swing(u.a, .3) * .5;
  },
  { h: 1 }
);
// The line soldier: a skeleton of steel around a laser
const autoHead = (e = 'glowR') => [
  T('gun', [.13, .11], [.21, .17], .15, .01, .08, 0), T('plate', [.18, .185], [.1, .1], .07, -.01, .18, 0),
  B('char', .05, .035, .15, .1, .085, 0),
  ...pair(s => [S(e, .021, .125, .088, s * .042, .6, 1, 1), B('char', .05, .1, .02, .06, .0, s * .06)]),
  T('plate', [.06, .1], [.09, .12], .06, .07, -.01, 0), C('char', .035, .045, .1, -.02, -.03, 0),
];
const autoTorso = [
  T('gun', [.16, .2], [.28, .4], .34, 0, .22, 0),
  ...pair(s => [
    T('plate', [.06, .13], [.1, .18], .2, .12, .27, s * .1, 0, s * .3, -.12), L('char', .02, .02, [.1, .12, s * .03], [.02, .02, s * .1]),
    L('char', .02, .02, [.11, .17, s * .03], [.02, .08, s * .13]),
  ]),
  B('char', .2, .26, .24, -.17, .26, 0), ...pair(s => [C('gun', .04, .05, .3, -.25, .32, s * .08), S('glowR', .02, -.25, .48, s * .08)]),
];
const autoShoulder = [T('plate', [.2, .1], [.12, .16], .14, 0, .03, 0), B('team', .12, .03, .12, 0, .115, 0)];
const laserGun = [
  B('gun', .4, .1, .08, .3, -.17, 0), B('char', .2, .06, .1, .2, -.24, 0), ...pair(s => [B('plate', .42, .035, .02, .66, -.16, s * .035)]),
  B('glowR', .34, .012, .03, .66, -.16, 0), T('plate', [.12, .1], [.06, .06], .08, .24, -.09, 0), spike(.02, [.5, -.21, 0], [.92, -.24, 0]),
];
const rLeg = [
    L('gun', .055, .035, [0, 0, 0], [0, -.25, 0]), T('plate', [.07, .1], [.13, .13], .2, .02, -.1, 0), S('char', .05, 0, -.25, 0),
  ],
  rShin = [
    L('gun', .035, .03, [0, 0, 0], [0, -.21, 0]), T('plate', [.05, .07], [.11, .12], .2, .035, -.1, 0),
    T('char', [.24, .12], [.1, .09], .07, .04, -.245, 0), spike(.02, [.13, -.25, .035], [.24, -.27, .045]),
    spike(.02, [.13, -.25, -.035], [.24, -.27, -.045]),
  ];
biped('r_auto', {
  k: 1.15, wide: .12, aw: .27, leg: rLeg, shin: rShin,
  hip: [T('gun', [.12, .24], [.18, .16], .12, 0, .01, 0), C('char', .05, .05, .14, 0, .09, 0), B('team', .02, .1, .1, .085, -.02, 0)],
  torso: autoTorso, head: autoHead(),
  armL: [
    ...autoShoulder, L('gun', .04, .035, [0, 0, 0], [.27, -.15, .17]), S('char', .045, .12, -.08, .08),
    L('blade', .03, .004, [.2, -.2, .12], [.62, -.36, .22]),
  ],
  armR: [...autoShoulder, L('gun', .04, .035, [0, 0, 0], [.17, -.2, 0]), ...laserGun],
  anim: (P, u) => {
    const f = kick(u.a, .2), q = u.mv;
    P.armR.rz *= .12;
    P.armL.rz *= .12;
    P.armR.x = -f * .07;
    P.torso.rz = -.1 * q + f * .04 - .04;
    P.torso.ry *= .5;
    P.head.ry = (1 - q) * twitch(u.t, 2, 1.7) * .45;
    P.head.rz = -.05;
    if (u.a > 1.6 && q < .3) { P.armR.rz -= .26; P.armL.rz -= .2; }
    if (u.brace) {
      P.hip.y -= .12;
      P.legL.rz = .55;
      P.legR.rz = -.45;
      P.shinL.rz = -.5;
      P.shinR.rz = -.1;
      P.torso.rz = -.14;
    }
  },
  opt: { h: 1.5, muzzle: [1.02, .8, .28] },
});
const threshHull = (e = 'glowR') => [
  ...tread(-.5, 1.3, .44, .28), ...tread(.5, 1.3, .44, .28), T('gun', [1.35, .74], [.95, .56], .34, -.04, .16, 0),
  T('plate', [.5, .7], [.2, .4], .3, .34, .42, 0, 0, 0, -.18, -.1),
  ...pair(s => [
    B(e, .03, .035, .17, .56, .4, s * .14), T('plate', [.9, .07], [.6, .04], .2, -.08, .32, s * .4, s * .3),
    spike(.05, [.1, .3, s * .42], [.02, .5, s * .72]), spike(.05, [-.3, .3, s * .42], [-.4, .5, s * .72]),
  ]),
];
def(
  'r_thresh',
  {
    hull: ['', [0, .34, 0], ...threshHull(), B('team', .36, .02, .3, .22, .585, 0, 0, 0, -.12)],
    hop: [
      'hull', [-.42, .34, 0], T('char', [.44, .5], [.66, .7], .4, 0, .14, 0), B('glowO', .5, .04, .5, 0, .34, 0),
      ...[-.2, 0, .2].map(x => B('gun', .05, .06, .72, x, .37, 0)),
      ...pair(s => [C('gun', .06, .075, .5, -.26, .4, s * .24), S('glowR', .035, -.26, .66, s * .24)]),
    ],
    arm: [
      'hull', [.45, .1, 0],
      ...pair(s => [L('gun', .08, .06, [0, .06, s * .44], [.46, -.04, s * .62]), T('plate', [.3, .05], [.16, .04], .16, .2, .1, s * .56)]),
    ],
    drum: [
      'arm', [.48, -.06, 0], C('char', .15, .15, 1.2, 0, 0, 0, 1.57, 0, 0, 10),
      ...[-.48, -.24, 0, .24, .48].flatMap((z, k) => ringOf(4, a => {
        const q = a + k * .6;
        return [L('blade', .07, .006, [ca(q) * .1, sa(q) * .1, z], [ca(q + .5) * .42, sa(q + .5) * .42, z])];
      })),
    ],
    sawL: ['arm', [.5, .02, -.72], ...saw(.34)], sawR: ['arm', [.5, .02, .72], ...saw(.34)],
  },
  (P, u) => {
    const run = Math.max(u.mv * .6, u.wk, u.a < .8 ? 1 : 0, u.eat || 0);
    P.drum.rz = -(u.t * 6 + u.w * 3);
    P.sawL.rz = P.sawR.rz = -u.t * 14;
    P.arm.rz = sin(u.t * 1.3) * .03 + (run > .5 ? sin(u.t * 21) * .03 - .06 : .05);
    P.hull.y = sin(u.t * 17) * .008 + abs(sin(u.w * 5)) * .015 * u.mv;
    P.hull.rz = kick(u.a, .3) * .04;
    P.hop.s = 1 + sin(u.t * 9) * .008 * (1 + run);
  },
  { h: 1.3, muzzle: [1, .5, 0], smoke: [[-.7, 1.3, .24, .13], [-.7, 1.3, -.24, .13]] }
);
def(
  'r_weld',
  {
    body: [
      '', [0, .8, 0], T('gun', [.36, .22], [.5, .3], .16, 0, .02, 0), T('plate', [.44, .26], [.14, .1], .14, -.04, .16, 0),
      ...optic(.075, .25, .0), B('team', .16, .02, .12, -.05, .235, 0), T('char', [.1, .1], [.22, .2], .12, -.02, -.12, 0),
      ...pair(s => [spike(.03, [-.16, .04, s * .12], [-.5, .14, s * .26], 'gun')]),
    ],
    ...Object.fromEntries([[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([x, z], i) => [
      [`b${i}`, ['body', [x * .16, .04, z * .14], L('gun', .035, .02, [0, 0, 0], [x * .22, .1, z * .28])]],
      [
        `q${i}`,
        [
          `b${i}`, [x * .22, .13, z * .28], ...[0, 2.09, 4.19].map(a => L('blade', .03, .006, [0, 0, 0], [ca(a) * .24, .01, sa(a) * .24])),
          S('char', .035, 0, 0, 0),
        ],
      ],
    ])),
    arm: [
      'body', [.08, -.16, 0],
      ...pair(s => [L('gun', .025, .018, [0, 0, s * .06], [.14, -.18, s * .13]), spike(.022, [.14, -.18, s * .13], [.34, -.2, s * .03])]),
      L('char', .025, .02, [0, 0, 0], [.18, -.1, 0]), S('glowR', .03, .2, -.1, 0),
    ],
  },
  (P, u) => {
    P.body.y = sin(u.t * 2.6) * .06;
    P.body.rz = -.3 * u.mv;
    P.body.rx = sin(u.t * 1.7) * .06;
    for (let i = 0; i < 4; i++) P[`q${i}`].ry = u.t * (i % 2 ? 34 : -34);
    P.arm.rz = -.1 + u.wk * sin(u.t * 14) * .3;
    P.arm.ry = sin(u.t * 1.9) * .4 * (1 - u.wk);
  },
  { h: 1.4, hover: 1 }
);
const triLeg = i => {
  const a = i * 2.0944, c = ca(a), s = sa(a), d = [-s, c];
  return [
    [
      `l${i}`,
      [
        'hip', [c * .16, 0, s * .16], S('char', .11, 0, 0, 0), L('gun', .1, .07, [0, 0, 0], [c * .52, .44, s * .52]),
        L('plate', .05, .02, [c * .1, .16, s * .1], [c * .5, .62, s * .5]), S('char', .1, c * .52, .44, s * .52),
      ],
    ],
    [
      `l${i}d`,
      [
        `l${i}`, [c * .52, .44, s * .52], L('gun', .085, .05, [0, 0, 0], [c * .18, -.8, s * .18]),
        ...[-1, 1].map(k => L('plate', .03, .012, [c * .02 + d[0] * k * .05, 0, s * .02 + d[1] * k * .05], [
          c * .2 + d[0] * k * .06, -.8, s * .2 + d[1] * k * .06,
        ])),
        L('blade', .07, .006, [c * .18, -.78, s * .18], [c * .34, -1.82, s * .34]),
      ],
    ],
  ];
};
const triHead = (e = 'glowR') => [
  T('gun', [.62, .4], [.8, .62], .2, .02, -.02, 0), T('plate', [.78, .6], [.3, .26], .24, -.02, .2, 0, 0, 0, 0, -.12),
  T('plate', [.4, .3], [.12, .1], .3, .46, .02, 0, 0, 0, -1.57),
  ...pair(s => [
    T('plate', [.5, .04], [.2, .02], .3, -.2, .2, s * .32, s * .5), L('char', .05, .04, [.1, -.06, s * .3], [.62, -.04, s * .26]),
    B(e, .03, .03, .13, .42, .1, s * .12), hose(.025, [-.3, .0, s * .18], [-.1, -.16, s * .1]),
  ]),
  spike(.05, [-.25, .28, 0], [-.6, .72, 0], 'plate'),
];
def(
  'r_tri',
  {
    hip: ['', [0, 1.38, 0], T('gun', [.3, .3], [.44, .44], .18, 0, 0, 0), C('char', .1, .14, .22, 0, .14, 0, 0, 0, 0, 8)],
    ...Object.fromEntries([0, 1, 2].flatMap(triLeg)),
    head: ['hip', [0, .36, 0], ...triHead(), B('team', .26, .02, .2, -.12, .325, 0)],
    eye: ['head', [.5, .02, 0], C('char', .15, .19, .16, 0, 0, 0, 0, 0, -1.57, 8), S('glowR', .11, .08, 0, 0, .6, 1, 1)],
  },
  (P, u) => {
    const w = u.w * 2.6, m = u.mv, f = kick(u.a, .45);
    for (let i = 0; i < 3; i++) {
      const p = w + i * 2.0944, up = Math.max(0, ca(p));
      P[`l${i}`].rz = sin(p) * .26 * m;
      P[`l${i}`].y = up * .16 * m;
      P[`l${i}d`].rz = -sin(p) * .14 * m - up * .12 * m;
    }
    P.hip.y = sin(w * 3) * .035 * m + sin(u.t * 1.6) * .015;
    P.hip.rx = sin(w) * .05 * m;
    P.head.ry = (1 - m) * twitch(u.t, 4, 1.9) * .5 * (u.a > 2 ? 1 : 0);
    P.head.rz = f * .05 - .06;
    P.eye.s = 1 + f * .25 + (u.hot || 0) * .06;
  },
  { h: 2.1, muzzle: [.75, 1.8, 0] }
);
// A hunter drone. Nobody sits in it, so it has no front window and no front: a slab full of missiles between four fans, and eyes on every
// side
const duct = [[.62, -.78], [.62, .78], [-.72, -.86], [-.72, .86]];
def(
  'r_bomb',
  {
    body: [
      '', [0, .5, 0], T('gun', [1.5, .62], [1.1, .34], .15, -.02, .1, 0), T('gun', [1.15, .4], [1.5, .62], .13, -.02, -.04, 0),
      T('plate', [.62, .5], [.4, .26], .1, -.28, .21, 0), B('char', 1.54, .035, .64, -.02, .025, 0),
      ...pair(s => [
        T('plate', [.5, .05], [.3, .04], .22, -.62, .24, s * .16, s * -.5, 0, .25),
        ...row(4, i => B('glowR', .05, .012, .012, -.44 + i * .16, .03, s * .325)), B('team', .42, .016, .12, -.24, .186, s * .15),
      ]),
      // cameras: none of them the same size, none of them in the middle
      ...optic(.085, .75, .04, .1), ...optic(.05, .76, .09, -.08), ...optic(.036, .77, -.02, -.12), ...optic(.03, .74, -.05, .2),
      ...optic(.028, .7, .13, .2, 'glowO'), T('gun', [.16, .4], [.05, .26], .1, .72, .17, .02, 0, 0, -.5), ...optic(.05, -.8, .05, -.1),
      ...pair(s => [
        L('char', .012, .003, [-.6, .2, s * .2], [-1.05, .78, s * .34]), L('char', .009, .003, [.35, .18, s * .18], [.5, .62, s * .26]),
        S('glowR', .016, -1.05, .78, s * .34),
      ]),
      ...duct.flatMap(([x, z]) => [
        L('gun', .08, .055, [x * .55, .03, z * .28], [x, .06, z * .62]), L('silver', .018, .018, [x * .5, .12, z * .25], [x, .12, z * .58]),
        R('plate', .37, .045, x, .06, z, 1.57), R('char', .37, .06, x, .02, z, 1.57),
        ...[0, 2.09, 4.19].map(q => L('gun', .022, .018, [x, .0, z], [x + ca(q) * .36, .0, z + sa(q) * .36])),
        C('char', .07, .05, .16, x, .02, z),
        ...ringOf(4, a => B('glowR', .03, .02, .03, x + ca(a + .4) * .41, .07, z + sa(a + .4) * .41, 0, -a, 0)),
      ]),
    ],
    ...Object.fromEntries(duct.map(([x, z], i) => [
      `fan${i}`,
      [
        'body', [x, .085, z], ...[0, 1.57, 3.14, 4.71].map(a => L('blade', .045, .02, [0, 0, 0], [ca(a) * .33, .012, sa(a) * .33])),
        S('char', .06, 0, .01, 0),
      ],
    ])),
    lidar: [
      'body', [-.28, .27, 0], C('char', .1, .12, .1, 0, .04, 0), C('gun', .11, .11, .05, 0, .11, 0), B('glowR', .02, .03, .1, .1, .11, 0),
      T('plate', [.03, .3], [.02, .2], .14, -.02, .2, 0, 0, 0, .3),
    ],
    cam: [
      'body', [.42, -.12, 0], C('char', .05, .07, .1, 0, 0, 0), ...pair(s => B('gun', .05, .2, .03, 0, -.12, s * .13)),
      S('char', .12, 0, -.17, 0), C('gun', .06, .075, .1, .1, -.18, 0, 0, 0, -1.57), S('glowR', .045, .15, -.18, 0, .5, 1, 1),
      S('glowO', .016, .1, -.1, .06),
    ],
    bay: [
      'body', [-.12, -.13, 0],
      ...pair(s => [.14, .3].flatMap(z => [0, .14].map(y => [
        ...missile(-.06, -.02 - y, s * z, 1.15), B('char', .2, .03, .03, -.1, .03 - y, s * z),
      ]))),
    ],
  },
  (P, u) => {
    P.body.y = sin(u.t * 1.9) * .05;
    P.body.rx = sin(u.t * 1.3) * .05;
    P.body.rz = -.16 * u.mv + kick(u.a, .3) * .06;
    for (let i = 0; i < 4; i++) P[`fan${i}`].ry = u.t * (i % 3 ? 37 : -37);
    P.lidar.ry = u.t * 7;
    P.cam.ry = twitch(u.t, 4, .9) * 1.4;
    P.cam.rz = -.25 + twitch(u.t, 7, 1.2) * .3;
    P.bay.s = u.a < .9 ? .02 : 1;
  },
  { h: 1.3, muzzle: [.2, .2, .3], side: 1, smoke: [[-.72, .55, .86, .06], [-.72, .55, -.86, .06]] }
);
// What the foundry in orbit fires at a marked spot: a slug with four plates that fold open on the ground. One cell wide, scaled to the
// building
def(
  'r_kit',
  {
    base: [
      '', [0, 0, 0], T('char', [.1, .1], [.86, .86], .42, 0, .1, 0), T('gun', [.86, .86], [.9, .9], .2, 0, .4, 0),
      T('gun', [.5, .5], [.4, .4], .5, 0, .7, 0),
      ...ringOf(4, a => [
        B('glowR', .3, .03, .03, ca(a) * .44, .5, sa(a) * .44, 0, 1.57 - a, 0),
        spike(.05, [ca(a + .785) * .56, .5, sa(a + .785) * .56], [ca(a + .785) * .7, -.05, sa(a + .785) * .7], 'gun'),
      ]),
    ],
    ...Object.fromEntries([0, 1, 2, 3].map(i => {
      const a = i * 1.5708, c = Math.round(ca(a)), q = Math.round(sa(a));
      return [
        `p${i}`,
        [
          'base', [c * .44, .5, q * .44],
          T('plate', [c ? .07 : .86, c ? .86 : .07], [c ? .05 : .5, c ? .5 : .05], 1.1, -c * .1, .54, -q * .1, -q * .19, 0, c * .19),
          B('char', c ? .03 : .3, .5, c ? .3 : .03, c * -.02, .5, q * -.02, -q * .19, 0, c * .19),
          B('glowR', c ? .02 : .5, .02, c ? .5 : .02, c * .03, .12, q * .03),
        ],
      ];
    })),
  },
  (P, u) => {
    const o = (u.open || 0) * 1.75;
    P.p0.rz = -o;
    P.p2.rz = o;
    P.p1.rx = o;
    P.p3.rx = -o;
    for (const p of [P.p0, P.p1, P.p2, P.p3]) p.s = 1 - o * .27;
  },
  { h: 1.6 }
);
def(
  'r_moloch',
  {
    hull: [
      '', [0, .52, 0], ...tread(-1, 3.1, .66, .44), ...tread(1, 3.1, .66, .44), T('gun', [3, 1.5], [2.3, 1.2], .6, 0, .28, 0),
      T('plate', [1.5, 1.4], [1, .9], .7, -.6, .88, 0), T('plate', [1.1, 1.3], [.4, .8], .6, .75, .66, 0, 0, 0, -.2, -.2),
      ...pair(s => [
        T('plate', [2.4, .1], [1.8, .05], .44, -.1, .5, s * .82, s * .35),
        ...[-1, -.5, 0, .5].map(x => spike(.08, [x, .5, s * .85], [x - .12, .8, s * 1.34])),
        B('team', .9, .3, .03, -.6, .86, s * .6, s * .35), B('glowR', .05, .05, .3, 1.2, .8, s * .24),
        C('gun', .15, .2, 1, -1.05, 1.5, s * .36, 0, 0, .12, 8), S('glowO', .1, -1.11, 2, s * .36, 1, .5, 1),
      ]),
      B('glowO', .06, .3, .9, 1.32, .34, 0), ...[-.3, -.1, .1, .3].map(z => spike(.06, [1.36, .56, z * 1.3], [1.5, .2, z * 1.3])),
      B('char', .1, .7, 1, -1.36, .7, 0),
    ],
    d1: [
      'hull', [1.66, .06, 0], C('char', .22, .22, 1.5, 0, 0, 0, 1.57, 0, 0, 10),
      ...[-.62, -.31, 0, .31, .62].flatMap((z, k) => ringOf(5, a => {
        const q = a + k * .5;
        return [L('blade', .1, .008, [ca(q) * .16, sa(q) * .16, z], [ca(q + .4) * .5, sa(q + .4) * .5, z])];
      })),
    ],
    d2: [
      'hull', [1.46, .54, 0], C('char', .16, .16, 1.4, 0, 0, 0, 1.57, 0, 0, 10),
      ...[-.5, -.17, .17, .5].flatMap((z, k) => ringOf(4, a => {
        const q = a + k * .5;
        return [L('blade', .08, .008, [ca(q) * .1, sa(q) * .1, z], [ca(q - .4) * .34, sa(q - .4) * .34, z])];
      })),
    ],
    tur: ['hull', [-.35, 1.26, 0], T('gun', [.9, .9], [.6, .6], .2, 0, .06, 0), ...optic(.12, .36, .2)],
    gun: [
      'tur', [0, .36, 0],
      ...pair(s => [...pod(.05, .1, s * .5, 3, 3, 1.35, 'gun', .22), T('plate', [.5, .04], [.3, .03], .4, 0, .12, s * .8, s * .2)]),
    ],
    crane: [
      'hull', [.35, 1, 0],
      ...pair(s => [
        L('char', .06, .05, [0, .1, s * .5], [.75, .02, s * .5]), B('glowR', .5, .02, .03, .5, .11, s * .5),
        S('glowR', .06, .78, .02, s * .5),
      ]),
    ],
  },
  (P, u) => {
    const f = kick(u.a, .6), e = u.eat || 0;
    P.d1.rz = -(u.t * 3 + u.w * 2);
    P.d2.rz = u.t * 3 + u.w * 2;
    P.hull.y = sin(u.t * 13) * .008 + sin(u.w * 3) * .015 * u.mv;
    P.hull.rz = f * .02 + sin(u.t * 19) * .004 * (1 + e);
    P.gun.rz = f * .12;
    P.gun.x = -f * .12;
    P.tur.ry = u.a > 4 ? twitch(u.t, 6, 2.6) * .4 : 0;
    P.crane.ry = sin(u.t * .7) * .1;
  },
  { h: 2.9, muzzle: [.1, 2.3, .55], side: 1, smoke: [[-1.12, 2.7, -.36, .26], [-1.12, 2.7, .36, .26]] }
);

// Super unit of the Robots: a body for the mind itself, with a weapon in every place where a weapon fits
const tLeg = s => [
  [
    `th${s < 0 ? 'L' : 'R'}`,
    [
      'hip', [0, -.05, s * .62], C('char', .3, .3, .42, 0, 0, 0, 1.57, 0, 0, 12), L('gun', .24, .18, [0, 0, 0], [.34, -.8, 0]),
      T('plate', [.34, .4], [.52, .5], .74, .2, -.36, s * .06, 0, 0, .4), spike(.08, [.42, -.62, s * .1], [.78, -.36, s * .16], 'plate'),
      L('char', .05, .05, [-.12, -.1, s * .1], [.2, -.8, s * .1]), S('char', .24, .34, -.8, 0),
    ],
  ],
  [
    `sh${s < 0 ? 'L' : 'R'}`,
    [
      `th${s < 0 ? 'L' : 'R'}`, [.34, -.8, 0], L('gun', .19, .13, [0, 0, 0], [-.42, -.72, 0]),
      T('plate', [.26, .32], [.46, .44], .62, -.06, -.34, 0, 0, 0, -.5), C('silver', .045, .045, .6, -.3, -.24, s * .12, 0, 0, -.5),
      B('glowR', .02, .24, .04, .13, -.36, s * .1, 0, 0, -.5), S('char', .17, -.42, -.72, 0),
    ],
  ],
  [
    `ft${s < 0 ? 'L' : 'R'}`,
    [
      `sh${s < 0 ? 'L' : 'R'}`, [-.42, -.72, 0], T('gun', [.8, .62], [.3, .3], .34, .06, -.24, 0),
      ...[-.2, 0, .2].map(z => [
        T('plate', [.36, .15], [.2, .1], .16, .52, -.34, z * 1.3), spike(.075, [.62, -.32, z * 1.35], [.98, -.42, z * 1.7]),
      ]),
      spike(.09, [-.26, -.3, 0], [-.66, -.42, 0]),
    ],
  ],
];
def(
  'r_titan',
  {
    hip: [
      '', [0, 2.0, 0], T('gun', [.7, .7], [.9, 1.05], .42, 0, .02, 0), C('char', .22, .22, 1.5, 0, -.05, 0, 1.57, 0, 0, 12),
      T('plate', [.1, .3], [.2, .62], .6, .4, -.16, 0, 0, 0, .12), B('glowR', .02, .3, .05, .5, -.1, 0, 0, 0, .12),
      ...pair(s => [T('plate', [.5, .06], [.62, .1], .42, 0, -.1, s * .42, s * -.2), hose(.05, [-.3, .1, s * .3], [-.36, .5, s * .24])]),
    ],
    ...Object.fromEntries([-1, 1].flatMap(tLeg)),
    torso: [
      'hip', [0, .3, 0], C('char', .3, .36, .4, 0, .06, 0), T('gun', [.9, .9], [1.35, 1.9], 1.05, 0, .68, 0),
      T('plate', [.5, .5], [.3, 1.1], .5, .5, .3, 0, 0, 0, .25),
      ...pair(s => [
        T('plate', [.3, .5], [.5, .86], .62, .62, .92, s * .46, 0, s * .24, -.14),
        T('plate', [.9, .08], [1.1, .06], .7, -.05, .72, s * .92, s * -.42), B('team', .5, .3, .03, -.02, .84, s * 1.0, s * -.42),
        B('glowR', .03, .05, .42, .84, .62, s * .42, 0, s * .24, 0),
        ...[0, 1, 2].map(i => B('char', .06, .035, .3, .74, .2 + i * .09, s * .2)), hose(.055, [.5, .1, s * .34], [.1, -.1, s * .3]),
        C('gun', .13, .17, .95, -.72, 1.35, s * .36, 0, 0, .2, 10), C('glowO', .1, .1, .03, -.81, 1.82, s * .36, 0, 0, .2),
        C('gun', .1, .13, .7, -.78, 1.15, s * .7, s * .2, 0, .3, 10),
        ...[.9, 1.2].map((y, i) => spike(.08, [-.6, y, s * (.5 + i * .2)], [-1.15, y + .5, s * (.7 + i * .25)], 'plate')),
      ]),
      B('char', .7, .95, 1.1, -.55, .75, 0), ...[-.3, 0, .3].map(z => B('glowR', .02, .6, .06, -.91, .7, z)),
      C('char', .3, .36, .2, .74, .78, 0, 0, 0, 1.57, 14), R('plate', .33, .05, .84, .78, 0, 0, 1.57),
      ...ringOf(6, a => spike(.045, [.84, .78 + ca(a) * .34, sa(a) * .34], [1.08, .78 + ca(a) * .46, sa(a) * .46])),
      S('glowR', .24, .84, .78, 0, .5, 1, 1),
    ],
    head: [
      'torso', [.42, 1.3, 0], ...place(autoHead(), 0, -.02, 0, 2.1),
      ...pair(s => spike(.05, [-.08, .4, s * .16], [-.3, .82, s * .36], 'plate')), C('char', .16, .24, .2, -.02, -.1, 0),
    ],
    crown: [
      'head', [-.05, .62, 0],
      ...ringOf(7, (a, i) => [
        O('gun', .1, ca(a) * .52, (i % 2) * .12, sa(a) * .52, .6, 1.9, .6), S('glowR', .03, ca(a) * .52, .2 + (i % 2) * .12, sa(a) * .52),
      ]),
    ],
    pods: [
      'torso', [-.15, 1.28, 0],
      ...pair(s => [
        C('char', .16, .2, .3, 0, .05, s * .98), ...pod(.05, .42, s * 1.02, 3, 4, 1.75, 'gun', .22),
        T('plate', [.7, .9], [.45, .6], .16, -.02, .78, s * 1.02, 0, 0, .22), B('team', .3, .02, .3, -.02, .87, s * 1.02, 0, 0, .22),
      ]),
    ],
    armL: [
      'torso', [.05, .92, -1.12], S('char', .3, 0, 0, 0), T('plate', [.72, .5], [.42, .3], .42, 0, .2, -.16, -.35),
      spike(.1, [0, .36, -.26], [-.1, .84, -.62], 'plate'), L('gun', .17, .15, [0, 0, 0], [.06, -.68, -.3]),
      T('plate', [.28, .1], [.36, .12], .5, .04, -.34, -.34, .4), S('char', .2, .06, -.68, -.3),
    ],
    foreL: [
      'armL', [.06, -.68, -.3], T('gun', [.4, .4], [.3, .3], .62, .28, 0, 0, 0, 0, -1.57),
      T('plate', [.44, .46], [.3, .34], .5, .2, .07, 0, 0, 0, -1.57), C('char', .26, .26, .3, .1, -.3, 0, 1.57),
      hose(.05, [-.1, -.3, .1], [.35, -.1, .14]), B('glowR', .3, .03, .02, .28, .06, -.24),
    ],
    gat: [
      'foreL', [.6, 0, 0], C('char', .2, .22, .2, .05, 0, 0, 0, 0, 1.57, 12),
      ...ringOf(6, a => L('gun', .05, .045, [.1, ca(a) * .13, sa(a) * .13], [1.05, ca(a) * .13, sa(a) * .13])),
      C('plate', .2, .2, .06, .55, 0, 0, 0, 0, 1.57, 14), C('plate', .2, .2, .08, 1.02, 0, 0, 0, 0, 1.57, 14), S('glowR', .06, 1.05, 0, 0),
    ],
    armR: [
      'torso', [.05, .92, 1.12], S('char', .3, 0, 0, 0), T('plate', [.72, .5], [.42, .3], .42, 0, .2, .16, .35),
      spike(.1, [0, .36, .26], [-.1, .84, .62], 'plate'), L('gun', .17, .15, [0, 0, 0], [.06, -.68, .3]),
      T('plate', [.28, .1], [.36, .12], .5, .04, -.34, .34, -.4), S('char', .2, .06, -.68, .3),
    ],
    foreR: [
      'armR', [.06, -.68, .3], T('gun', [.5, .5], [.36, .36], .8, .34, 0, 0, 0, 0, -1.57),
      ...pair(s => [T('plate', [.2, .06], [.12, .05], 1.3, 1.0, s * .13, 0, 0, 0, -1.57), B('plate', 1.0, .07, .05, .9, 0, s * .15)]),
      B('glowR', 1.0, .05, .1, .95, 0, 0), ...[.6, .9, 1.2].map(x => R('char', .17, .035, x, 0, 0, 0, 1.57)),
      L('blade', .11, .01, [.3, -.24, 0], [1.75, -.5, 0]), L('blade', .08, .008, [.1, -.28, 0], [1.1, -.52, 0]),
      C('char', .14, .14, .3, .1, .3, 0, 0, 0, 1.57), hose(.045, [0, .3, 0], [.5, .16, 0]),
    ],
  },
  (P, u) => {
    const w = u.w * 1.75, m = u.mv, f = kick(u.a, .5),
      step = (q, a, b, c) => {
        P[a].rz = sin(q) * .42 * m;
        P[b].rz = -max0(ca(q)) * .55 * m;
        P[c].rz = -P[a].rz - P[b].rz;
        P[a].y = 0;
      };
    step(w, 'thL', 'shL', 'ftL');
    step(w + Math.PI, 'thR', 'shR', 'ftR');
    P.hip.y = abs(ca(w)) * .16 * m - .1 * m + sin(u.t * 1.3) * .015;
    P.hip.rx = sin(w) * .05 * m;
    P.torso.ry = sin(w) * .12 * m + (1 - m) * sin(u.t * .5) * .06;
    P.torso.rz = -.05 - .05 * m + f * .06;
    P.head.ry = (1 - m) * twitch(u.t, 4, 2.1) * .5;
    P.crown.ry = u.t * .9;
    P.crown.y = sin(u.t * 1.7) * .05;
    P.armL.rz = sin(w) * .16 * m + .05;
    P.armR.rz = -sin(w) * .16 * m + .05;
    P.foreL.ry = -.12 + twitch(u.t, 1, 2.3) * .16;
    P.foreR.ry = .1 + twitch(u.t, 2, 2.6) * .14;
    P.gat.rx = u.t * (u.a < 2 ? 22 : 3);
    P.pods.rz = twitch(u.t, 6, 3.1) * .06;
  },
  { h: 4.8, muzzle: [.95, 3.08, 0], smoke: [[-.85, 4.3, -.36, .22], [-.85, 4.3, .36, .22]] }
);

// =============================== MUTANTS ===============================
const cLeg = (o) => legParts(o.n, { body: 'body', m: 'flesh', m2: 'hide', blunt: 1, ...o, r: o.r * 1.25 });
// Living things never move evenly: noise, sudden twitches, weight that swings after every turn, legs that shift while standing
const nz = (t, k) => (sin(t * 1.31 + k) + sin(t * 2.13 + k * 1.7) + sin(t * .71 + k * 2.9)) / 3,
  hash = n => { const v = sin(n * 91.7) * 4375.5; return (v - Math.floor(v)) * 2 - 1; };
const twitch = (t, k, len = 1.6) => {
  const q = t / len + k * 7.3, i = Math.floor(q), f = Math.min(1, (q - i) * 7), e = f * f * (3 - 2 * f);
  return hash(i + k * 13 - 1) * (1 - e) + hash(i + k * 13) * e;
};
const creep = (P, u, n, sp, amp = .4) => {
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const k = `l${i}${s > 0 ? 'r' : 'l'}`, h = hash(i * 2 + s + 3),
      q = u.w * sp + (i + (s > 0 ? 1 : 0)) * Math.PI + i * .55 + h * .35, p = q + .45 * sin(q),
      up = Math.max(0, ca(p)) ** 1.4 * u.mv, c = (u.t * .19 + h * 5 + 9) % 1,
      step = (1 - u.mv) * (c < .06 ? sin(c / .06 * Math.PI) : 0);
    P[k].ry = s * (sin(p) * amp * (1 + h * .15) * u.mv + twitch(u.t, i + s * .5 + 2, 5.3) * .1 * (1 - u.mv));
    P[k].rx = -s * (up * .5 + step * .35 + nz(u.t, i * 2 + s) * .025);
    P[k + 'd'].rx = s * (up * .55 + step * .4);
    P[k + 'd'].rz = -sin(p) * .12 * u.mv;
  }
};
const alive = (P, u, o = {}) => { // call last: adds to whatever the pose already does
  const sw = u.sway || 0, br = sin(u.t * (o.breath || 1.9)) + .3 * sin(u.t * 4.1), B = P.body, calm = 1 - u.mv;
  B.rx += nz(u.t * .9, 1) * .05 + sw * .22;
  B.ry += nz(u.t * .6, 4) * .06 * calm - sw * .18;
  B.rz += nz(u.t * .8, 7) * .03 + (u.pitch || 0) * .3;
  B.y += br * .012 * (o.k || 1);
  B.s *= 1 + br * .012;
  const H = P.head || P.neck;
  if (H) {
    H.ry += twitch(u.t, 1) * .32 * (1 - u.mv * .6) + sw * .55;
    H.rx += twitch(u.t, 5, 2.3) * .22;
    H.rz += nz(u.t * 1.4, 2) * .07 - (u.pitch || 0) * .4;
  }
  if (P.neck && P.head) { P.neck.rz += nz(u.t * 1.1, 3) * .08; P.neck.rx += nz(u.t * .9, 6) * .08; }
  if (P.bust) { P.bust.rx += nz(u.t * .8, 5) * .1 + sw * .2; P.bust.ry += nz(u.t * .7, 8) * .15; }
  if (P.tail) { P.tail.ry += nz(u.t * 1.7, 9) * .25 - sw * 1.1; P.tail.rz += nz(u.t * 1.2, 11) * .15; }
  if (P.sac && P.sac !== H) P.sac.s *= 1 + .06 * sin(u.t * 3.1) + .04 * sin(u.t * 5.7);
  if (P.jaw) P.jaw.rz -= Math.max(0, twitch(u.t, 8, 1.1)) * .2;
};
// Every one of them used to be an animal, or somebody. Four legs share one way of walking, everything else is their own.
// Bodies are drawn as outlines (loft); muscles, sockets and folds are laid over them.
// f, h: where front and hind legs start [x, y, z]; up, lo: length of thigh and shank; kf, kh: how far the joints stick out; pillar: legs of
// a heavy animal; foot(front, side) adds paws
function quad(o) {
  const out = {};
  for (const [n, p, k, fr] of [['f', o.f, o.kf ?? -.08, 1], ['h', o.h, o.kh ?? .1, 0]]) for (const s of [-1, 1]) {
    const N = n + (s < 0 ? 'l' : 'r'), r = o.r * (fr ? 1 : o.rh || 1), w = s * (o.ow || .03),
      lx = -k * (fr ? .7 : 1.25), ly = -o.lo + r * .5, m = o.m, m2 = o.m2 || m, q = o.pillar,
      mid = q ? [lx * .5, ly * .55, 0] : fr ? [lx * .5, ly * .62, 0] : [Math.min(lx * 1.7, -o.lo * .28), ly * .5, 0];
    out[N] = [
      'body', [p[0], p[1], s * p[2]],
      E(
        m, fr ? [k * .1, -o.up * .02, -s * r * .4] : [k * .3, -o.up * .1, -s * r * .4],
        fr ? [r * 1.7, o.up * .5 + r * .8, r * 1.1] : [r * 2.2, o.up * .55 + r, r * 1.25], [0, 0, fr ? .25 : -.4]
      ),
      M(m, r * (fr ? 1.15 : 1.5), r * .28, r * .95, [0, 0, 0], [k, -o.up, w]),
    ];
    out[N + 'd'] = [
      N, [k, -o.up, w], M(m2, r * .98, r * (q ? .06 : .24), r * (q ? .84 : .6), [0, 0, 0], mid),
      L(m2, r * (q ? .84 : .6), r * (q ? .92 : .6), mid, [lx, ly, 0]),
      ...(q
        ? [
          cut(r * .3, R(m2, r * 1.0, r * .05, mid[0], mid[1], 0, 1.57)),
          cut(r * .3, R(m2, r * 1.02, r * .05, mid[0] * 1.3, mid[1] * 1.3, 0, 1.57)),
        ]
        : [E(m2, mid, [r * .74, r * .8, r * .7])]),
      ...(o.foot || paw(4))(fr, s, lx, ly, r, m2),
    ];
  }
  return out;
}
const GAIT = { trot: [0, 1, 1, 0].map(x => x * Math.PI), gallop: [0, .5, 2.9, 3.4], walk: [0, 3.1, 4.7, 1.6] };
const pace = (P, u, g, sp, amp, lift = 1) => ['fl', 'fr', 'hl', 'hr'].forEach((n, i) => {
  const q = u.w * sp + GAIT[g][i], m = u.mv, c = (u.t * .17 + i * .27) % 1, step = (1 - m) * (c < .05 ? sin(c / .05 * Math.PI) : 0);
  P[n].rz = sin(q) * amp * m + step * .3;
  P[n + 'd'].rz = -Math.max(0, ca(q)) * lift * m * (i > 1 ? -.6 : 1) - step * .5;
});
// Toes one by one, each with its claw
const paw = (n, r = 0, len = 0, mat) => (fr, s, x, y, R, m2) => {
  const m = mat || m2;
  return [
    E(m, [x + R * .3, y - R * .02, 0], [R * 1.1, R * .56, R * .98]),
    ...Array.from({ length: n }, (_, i) => {
      const z = (i - (n - 1) / 2) * R * 1.8 / n;
      return [
        L(m, R * 1.05 / n ** .5 * .72, R * .9 / n ** .5 * .72, [x + R * .5, y - R * .02, z], [x + R * 1.45, y - R * .24, z * 1.3]),
        ...(r ? [L('bone', r, r * .12, [x + R * 1.5, y - R * .16, z * 1.3], [x + R * 1.5 + len, y - R * .5, z * 1.5])] : []),
      ];
    }),
  ].flat(9);
};
const hoof = m => (fr, s, x, y, R) => [
  L(m, R * .62, R * .8, [x, y, 0], [x + R * .3, y - R * .1, 0]),
  ...pair(q => ({
    ...loft(
      'horn', 'y', [[-.8, 1.15, -.55, .5], [-.7, 1.2, -.6, .55], [.1, .75, -.5, .45], [.3, .5, -.35, .35]].map(l => l.map(v => v * R)),
      [x + R * .25, y, q * R * .42]
    ),
    lay: 'horn',
  })),
];
const both = l => [l].flat(9).map(s => ({ ...s, both: 'head' })); // a neck: part of the body and of the finer mesh of the head
const lay = (n, l) => [l].flat(9).map(s => ({ ...s, lay: n })); // a layer of its own: it lies on the skin instead of melting into it
// Eye deep in its socket, with lids around it. z points away from the head
const orb = (sk, x, y, z, r, m = 'glowG') => {
  const s = Math.sign(z);
  return [
    cut(r * .9, E(sk, [x, y, z + s * r * .6], [r * 1.7, r * 1.25, r * 1.2])), { ...S(m, r, x, y, z), hard: 1 },
    { ...R(sk, r * 1.16, r * .36, x, y, z + s * r * .3, 0, s * .15, 0), soft: 1 },
    { ...L(sk, r * .5, r * .3, [x + r * 1.5, y + r * .9, z + s * r * .1], [x - r * 1.7, y + r * 1.0, z + s * r * .2]), soft: 1 },
  ];
};
const ribs = (m, xs, top, side, low, z, r) => pair(s => xs.flatMap(x => chain(
  m, [[x, top, s * z * .7, r], [x - r * 2, side, s * z, r], [x - r, low, s * z * .72, r * .6]], { soft: 1 }
)));
const patch = (p, r, k = .85) => paint(k, r[1] * .8, E('team', p, r)); // the fungus that grows on all of them, in the colour of its owner
// Skin between fingers: the edge hangs in curves from tip to tip
const sail = (m, hub, pts, sag = .16) => {
  const l = [];
  pts.forEach((p, i) => {
    l.push(p);
    const q = pts[i + 1];
    if (q) for (const t of [.25, .5, .75]) {
      const k = 4 * t * (1 - t) * sag;
      l.push(p.map((v, j) => (v + (q[j] - v) * t) * (1 - k) + hub[j] * k - (j === 1 ? Math.abs(k) * .12 : 0)));
    }
  });
  return web(m, [hub, ...l]);
};
// skin of a wing
const web = (m, P) => lazy(m, () => {
  const g = new THREE.BufferGeometry(), I = [];
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3));
  for (let i = 1; i < P.length - 1; i++) I.push(0, i, i + 1, 0, i + 1, i);
  g.setIndex(I);
  g.computeVertexNormals();
  const N = g.attributes.normal;
  for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0);
  return g;
});
const sores = l => l.map(([x, y, z, r = .035]) => S('glowG', r, x, y, z));
const bristles = (m, n, f, r = .02) => Array.from({ length: n * 3 }, (_, i) => {
  const [a, b] = f(i / 3), q = hash(i * 3.7) * r * 1.6, k = .5 + hash(i * 1.3) * .12;
  return L(m, r * .55, r * .08, [a[0], a[1] - r * .6, a[2] + q], a.map((v, j) => v + (b[j] - v) * k + (j === 2 ? q : 0)));
});
const BEAST = { zone: { head: .6 }, melt: .5 };

// Mole: blind, all shovel
def(
  'm_worker',
  {
    body: [
      '', [0, .3, 0],
      loft('mole', 'x', [
        [-.47, .05, -.08, .05], [-.41, .15, -.17, .15], [-.25, .25, -.24, .26], [-.02, .27, -.25, .29], [.18, .23, -.22, .26],
        [.33, .16, -.17, .19], [.44, .08, -.1, .1],
      ]),
      both(loft('mole', 'x', [[.14, .12, -.15, .15], [.32, .13, -.15, .16], [.46, .1, -.125, .125], [.54, .05, -.08, .07]])),
      cut(.05, R('mole', .165, .012, .33, -.01, 0, 0, 1.45)), cut(.05, R('mole', .2, .012, .24, -.01, 0, 0, 1.6)),
      patch([-.14, .22, 0], [.24, .12, .2]), paint(.6, .1, E('pink', [.2, -.2, 0], [.2, .08, .16])),
      ...bristles(
        'mole', 12,
        i => [
          [.28 - i * .06, .2 - Math.max(0, i - 7) * .02, .12 - (i % 3) * .12],
          [.18 - i * .06, .32 - Math.max(0, i - 7) * .03, .14 - (i % 3) * .14],
        ],
        .014
      ),
      ...sores([[-.3, .14, .16], [-.22, .1, -.2, .028], [.05, .2, .15, .025]]),
    ],
    head: [
      'body', [.4, 0, 0],
      loft('mole', 'x', [
        [-.08, .09, -.11, .12], [.03, .095, -.11, .125], [.13, .055, -.095, .09], [.21, .01, -.08, .056], [.262, -.015, -.076, .036],
        [.284, -.03, -.066, .02],
      ]),
      paint(1, .05, E('pink', [.29, -.045, 0], [.05, .05, .05])),
      ...ringOf(11, (a, i) => [
        L('pink', .014, .006, [.275, -.045 + sa(a) * .02, ca(a) * .02], [.31 + (i % 2) * .02, -.045 + sa(a) * .09, ca(a) * .09]),
      ]),
      ...pair(s => [
        cut(.012, L('mole', .005, .005, [.1, .052, s * .1], [.145, .035, s * .082])),
        L('bone', .011, .005, [.225, -.075, s * .012], [.24, -.13, s * .014]),
        ...[0, 1, 2].map(i => L('coal', .004, .001, [.22, -.04, s * .045], [.26 - i * .03, -.02 - i * .03, s * .17])),
      ]),
    ],
    ...quad({
      f: [.24, -.02, .2], h: [-.26, -.04, .14], up: .1, lo: .16, r: .06, rh: .9, kf: .06, kh: .08, ow: .08, m: 'mole', m2: 'pink',
      foot: (fr, s, x, y, r) =>
        fr
          ? [
            E('pink', [x + .07, y, s * .03], [.11, .036, .115], [0, 0, -.08]),
            ...[-2, -1, 0, 1, 2].flatMap(i => [
              L('pink', .026, .02, [x + .1, y + .004, s * .03 + i * .042], [x + .18, y - .005, s * .035 + i * .05]),
              L('bone', .021, .005, [x + .18, y, s * .035 + i * .05], [x + .34 - abs(i) * .03, y - .045, s * .05 + i * .062]),
            ]),
          ]
          : paw(4, .008, .04, 'pink')(fr, s, x, y, r),
    }),
  },
  (P, u) => {
    pace(P, u, 'trot', 8, .6, .7);
    const d = u.wk * sin(u.t * 13);
    P.fl.rz += d * .7;
    P.fr.rz -= d * .7;
    P.body.rz = -u.wk * .18 + sin(u.w * 8) * .05 * u.mv;
    P.head.rz = sin(u.t * 9) * .06 - swing(u.a, .3) * .5;
    alive(P, u);
  },
  { h: .8, ...BEAST, relief: ['tuft', .006] }
);
// Rat: a pack animal with too many teeth
def(
  'm_claw',
  {
    body: [
      '', [0, .36, 0],
      loft('rat', 'x', [
        [-.42, .08, .0, .035], [-.35, .2, -.08, .12], [-.21, .275, -.13, .17], [-.05, .23, -.135, .15], [.1, .165, -.15, .135],
        [.22, .15, -.13, .115], [.33, .12, -.05, .075],
      ]),
      both(loft('rat', 'x', [[.12, .1, -.09, .09], [.26, .14, -.07, .095], [.36, .13, -.03, .08], [.42, .08, .01, .05]])),
      ...ribs('rat', [.15, .07, -.01, -.09], .13, .0, -.1, .137, .02), patch([-.16, .26, 0], [.22, .1, .13]),
      paint(.75, .06, E('pink', [.02, .0, .15], [.14, .07, .05])), paint(.7, .05, E('pink', [-.26, .08, -.15], [.09, .06, .05])),
      paint(.5, .08, E('pink', [.05, -.15, 0], [.25, .05, .1])),
      ...[-.32, -.23, -.14, -.05].map(x => L('bone', .024, .004, [x, .24, 0], [x - .08, .37, 0])),
      ...bristles(
        'rat', 10,
        i => [
          [.24 - i * .06, .15 + Math.min(i, 5) * .018, .06 - (i % 3) * .06],
          [.14 - i * .06, .24 + Math.min(i, 5) * .02, .07 - (i % 3) * .07],
        ],
        .011
      ),
      ...sores([[-.26, .12, .15], [-.1, .04, -.17, .03]]),
    ],
    head: [
      'body', [.3, .06, 0],
      loft('rat', 'x', [
        [-.09, .07, -.08, .065], [-.01, .115, -.09, .1], [.07, .105, -.08, .1], [.14, .07, -.065, .072], [.22, .018, -.06, .044],
        [.275, -.012, -.055, .028], [.296, -.03, -.048, .014],
      ]),
      paint(1, .02, E('pink', [.296, -.03, 0], [.022, .022, .022])), paint(.6, .04, E('pink', [.2, .02, .03], [.07, .02, .04])),
      ...pair(s => [
        ...orb('rat', .115, .045, s * .068, .02), E('pink', [-.045, .135, s * .1], [.018, .08, .066], [s * .35, s * .5, .2]),
        cut(.02, E('pink', [-.03, .14, s * .108], [.014, .06, .046], [s * .35, s * .5, .2])),
        ...[.0, .03, .055].map(d => L('coal', .004, .001, [.24, -.035, s * .03], [.29 - d, -.01 - d, s * .15])),
        L('bone', .01, .004, [.255, -.05, s * .01], [.275, -.12, s * .012]),
      ]),
    ],
    jaw: [
      'head', [.1, -.06, 0],
      loft('rat', 'x', [[-.07, .015, -.045, .055], [.02, .012, -.045, .045], [.1, .0, -.035, .026], [.15, -.005, -.025, .012]]),
      paint(.9, .03, E('pink', [.05, .02, 0], [.09, .02, .03])),
      ...pair(s => [
        L('bone', .015, .006, [.13, -.01, s * .012], [.16, .075, s * .014]),
        ...[.02, .06, .1].map(x => L('bone', .007, .002, [x, .0, s * .032], [x + .01, .035, s * .034])),
      ]),
    ],
    tail: [
      'body', [-.38, .06, 0], ...chain('pink', [[.03, .0, 0, .045], [-.1, .02, 0, .034], [-.32, .02, 0, .025]]),
      ...[-.08, -.14, -.2, -.26].map(x => cut(.012, R('pink', .032, .004, x, .02, 0, 0, 1.57))),
    ],
    tail2: ['tail', [-.32, .02, 0], ...chain('pink', [[0, 0, 0, .025], [-.18, .03, 0, .015], [-.36, .1, 0, .005]])],
    ...quad({
      f: [.16, -.02, .11], h: [-.22, .02, .12], up: .13, lo: .22, r: .04, rh: 1.15, kf: -.05, kh: .1, m: 'rat', m2: 'pink',
      foot: paw(4, .008, .045, 'pink'),
    }),
  },
  (P, u) => {
    const p = u.w * 5.6;
    pace(P, u, 'gallop', 5.6, .85, .9);
    P.body.y = abs(sin(p * .5)) * .14 * u.mv;
    P.body.rz = sin(p + .8) * .2 * u.mv;
    P.head.rz = -sin(p + .8) * .12 * u.mv - swing(u.a, .3) * .5;
    P.jaw.rz = -.1 - (u.a < .5 ? abs(sin(u.a * 14)) * .6 : 0);
    P.tail.ry = sin(u.t * 3 + u.w * 2) * .3;
    P.tail2.ry = sin(u.t * 3 + u.w * 2 - 1) * .6;
    alive(P, u, { breath: 3 });
  },
  { h: .9, ...BEAST, relief: ['tuft', .005] }
);
// Toad: hops, swells, spits
def(
  'm_acid',
  {
    body: [
      '', [0, .36, 0],
      loft('toad', 'x', [
        [-.48, .0, -.1, .08], [-.41, .13, -.19, .21], [-.24, .24, -.27, .35], [-.02, .27, -.3, .39], [.16, .25, -.24, .36],
        [.3, .21, -.05, .32], [.41, .14, .0, .24], [.475, .08, .02, .13], [.495, .05, .03, .05],
      ]),
      paint(.95, .16, E('toadb', [0, -.24, 0], [.5, .17, .36])), patch([-.14, .24, 0], [.26, .1, .2]),
      // ridge above the eye, the gland behind it, and the mouth from ear to ear
      ...pair(s => [
        E('toad', [.26, .235, s * .19], [.1, .085, .09]), ...orb('toadb', .285, .26, s * .225, .052, 'eyew'),
        { ...S('coal', .03, .3, .262, s * .262, 1.5, .6, .7), hard: 1 }, E('toad', [.07, .2, s * .25], [.16, .07, .075], [0, s * .3, .1]),
        ...[0, 1, 2].map(i => cut(.02, S('toad', .012, .02 + i * .05, .25, s * .3))),
        cut(.02, L('toad', .008, .008, [.455, .105, s * .035], [.46, .1, s * .045])),
        L('toadb', .02, .012, [.46, .02, s * .06], [.2, -.01, s * .33]),
      ]),
      E('toad', [.15, .27, .02], [.07, .055, .07]), { ...S('glowG', .04, .17, .3, .02), hard: 1 },
      R('toad', .043, .014, .18, .305, .02, 0, 1.2, .3), { ...S('coal', .016, .2, .315, .02, .5, .6, 1.5), hard: 1 },
      ...[-1, 0, 1].map(i => L('bone', .026, .005, [-.3 + i * .04, .19, i * .14], [-.44 + i * .04, .33, i * .2])),
      ...ringOf(16, (a, i) => [
        E(
          i % 3 ? 'toad' : 'toadb', [-.1 + ca(a * 2.4) * (.1 + i * .016), .27 - i * .012, sa(a * 2.4) * (.1 + i * .017)],
          [.032 + (i % 3) * .008, .024, .032 + (i % 2) * .008]
        ),
      ]),
      ...ringOf(4, a => [S('glowG', .036, -.12 + ca(a + .5) * .31, .14, sa(a + .5) * .32)]),
      ...pair(s => [cut(.05, L('toad', .012, .012, [-.02, .06, s * .38], [-.3, -.1, s * .33]))]),
    ],
    jaw: [
      'body', [.12, -.02, 0],
      loft('toadb', 'x', [
        [-.12, -.02, -.2, .22], [.04, .01, -.2, .28], [.19, .01, -.15, .25], [.3, .02, -.09, .17], [.355, .015, -.05, .08],
      ]),
      paint(1, .04, E('pink', [.15, .02, 0], [.18, .015, .2])), E('pink', [.2, .025, 0], [.12, .03, .07]),
    ],
    sac: [
      'body', [.3, -.13, 0], S('toadb', .16, -.03, 0, 0, 1, .85, 1.25),
      ...[-.5, 0, .5].map(i => paint(.4, .03, L('pink', .006, .006, [.12, .02, i * .16], [.0, -.13, i * .24]))),
      S('glowG', .05, .08, -.03, .07),
    ],
    ...Object.fromEntries([-1, 1].flatMap(s => {
      const n = s < 0 ? 'l' : 'r';
      return [
        [
          'h' + n,
          [
            'body', [-.24, -.04, s * .26], E('toad', [.02, .02, s * -.02], [.17, .14, .11]),
            M('toad', .13, .035, .08, [0, 0, 0], [.22, .1, s * .12]),
          ],
        ],
        [
          `h${n}d`,
          [
            'h' + n, [.22, .1, s * .12], M('toad', .085, .035, .045, [0, 0, 0], [-.3, -.3, 0]), E('toad', [0, 0, 0], [.085, .08, .08]),
            M('toadb', .045, .012, .03, [-.3, -.3, 0], [.02, -.38, s * .05]),
            ...[-1, 0, 1, 2].map(i => L('toadb', .024, .016, [.0, -.38, s * .05], [.17 - abs(i) * .02, -.395, s * (.05 + i * .065)])),
            E('toadb', [.08, -.394, s * .07], [.1, .012, .1]),
          ],
        ],
        [
          'f' + n,
          [
            'body', [.24, -.1, s * .24], E('toad', [0, .02, -s * .03], [.1, .1, .08]),
            M('toad', .068, .016, .042, [0, 0, 0], [.03, -.13, s * .08]),
            M('toad', .046, .014, .03, [.03, -.13, s * .08], [.1, -.23, s * .06]),
            ...[-1, 0, 1, 2].map(i => L('toadb', .022, .014, [.1, -.235, s * .06], [.2 - abs(i) * .02, -.25, s * (.06 + (i - .5) * .055)])),
          ],
        ],
      ];
    })),
  },
  (P, u) => {
    const p = u.w * 2.1, m = u.mv, h = abs(sin(p)), v = ca(p) * Math.sign(sin(p) || 1), f = kick(u.a, .4),
      g = max0(sin(u.t * 1.3)) * (1 - m);
    P.body.y = h * .5 * m;
    P.body.rz = v * .4 * m - f * .2;
    for (const s of ['l', 'r']) {
      P['h' + s].rz = -h * 1.5 * m;
      P[`h${s}d`].rz = h * 2.1 * m;
      P['f' + s].rz = -v * .7 * m - h * .5 * m;
    }
    P.jaw.rz = -f * .7;
    P.sac.s = 1 + g * .5 + (u.a > .8 && u.a < 1.2 ? .5 : 0) - f * .3;
    alive(P, u, { breath: 2.4 });
  },
  { h: .9, muzzle: [.55, .5, 0], ...BEAST, relief: ['wart', .016] }
);
// Once a man. The gas has nowhere to go.
const bareFoot = (m, k = 1) => put(
  [
    M(m, .054, .018, .034, [0, 0, 0], [-.012, -.2, 0]), M(m, .03, .022, .02, [-.03, -.03, 0], [-.035, -.14, 0]),
    E(m, [-.045, -.235, 0], [.035, .035, .03]),
    loft(m, 'x', [
      [-.06, -.215, -.265, .024], [0, -.18, -.262, .034], [.06, -.215, -.262, .04], [.11, -.235, -.262, .045], [.13, -.245, -.26, .036],
    ]),
    ...[-2, -1, 0, 1, 2].map(i => L(m, .013 - i * .002, .011 - i * .0015, [.11, -.248, i * .017], [
      .15 - abs(i + 1) * .008, -.253, i * .019,
    ])),
  ],
  0, 0, 0, k
);
biped('m_burst', {
  k: 1, wide: .13, aw: .2, ay: .5, hy: .6, pace: 5, leg: [...thigh('cloth', { b: .95 }), L('husk', .05, .05, [0, -.24, 0], [0, -.27, 0])],
  shin: bareFoot('husk', 1.06),
  hip: [
    loft('cloth', 'y', [[-.12, .06, -.08, .1], [-.06, .13, -.13, .17], [.03, .17, -.15, .2], [.08, .16, -.14, .19]]),
    R('rope', .17, .014, .01, .06, 0, 1.57),
  ],
  torso: [
    loft('husk', 'y', [
      [-.13, .14, -.13, .15], [-.03, .3, -.19, .27], [.1, .39, -.22, .335], [.25, .4, -.22, .35], [.39, .29, -.2, .285],
      [.5, .15, -.16, .2], [.58, .08, -.11, .1],
    ]),
    ...pair(s => [
      L('husk', .065, .06, [-.02, .52, s * .06], [0, .49, s * .19]), E('husk', [.23, .4, s * .13], [.09, .07, .09]),
      paint(.8, .02, S('bruise', .02, .32, .39, s * .15)), cut(.03, L('husk', .008, .008, [.32, .33, s * .06], [.2, .36, s * .25])),
      ...[0, 1, 2].map(i => paint(
        .7, .025,
        chain('bruise', [
          [.34 - i * .06, .02, s * (.12 + i * .06), .006], [.36 - i * .07, .14, s * (.17 + i * .06), .007],
          [.3 - i * .07, .27, s * (.19 + i * .05), .004],
        ])[0]
      )),
    ]),
    cut(.03, S('husk', .022, .4, .16, 0)), paint(.75, .16, E('bruise', [.1, .02, 0], [.36, .16, .36])),
    paint(.5, .1, E('pus', [.3, .3, .12], [.12, .12, .1])), S('pus', .11, .3, .26, .12), S('pus', .085, .22, .12, -.24),
    S('pus', .07, .14, .42, -.19), S('pus', .05, .33, .1, .16), patch([-.16, .4, 0], [.1, .2, .22]),
    ...ringOf(7, a => [
      paint(.75, .02, L('sinew', .012, .004, [.02 + ca(a) * .12, .5, sa(a) * .16], [.1 + ca(a) * .29, .18, sa(a) * .33])),
    ]),
    ...[0, 1, 2, 3, 4].map(i => E('husk', [-.2 + abs(i - 2) * .006, .08 + i * .09, 0], [.03, .028, .03])),
    L('cloth', .03, .022, [.14, .5, .14], [-.12, .16, .3]), ...sores([[.33, .3, -.06, .04], [.24, .02, .14, .035]]),
  ],
  head: [
    ...head({ skin: 'husk', cut: 'none', iris: 'glowG', brow: 1.1, nose: .9, stubble: 0, k: 1.05 }),
    ...put(
      [
        S('pus', .22, -.22, .3, .22), S('pus', .12, .05, .47, .1), cut(.03, E('husk', [.35, -.34, 0], [.12, .07, .1])),
        paint(.9, .1, E('coal', [.33, -.34, 0], [.08, .07, .1])),
      ],
      0, .087, 0, .215
    ).map(s => ({ ...s, zone: 'head' })),
    ...bristles('coal', 6, i => [[-.05, .17, -.06 + i * .024], [-.12, .1 + (i % 2) * .05, -.08 + i * .032]], .006),
  ],
  armL: arm('husk', -1, [.13, -.17, -.05], [.36, -.16, -.03], { b: .85 }),
  armR: arm('husk', 1, [.13, -.17, .05], [.36, -.14, .03], { b: .85 }),
  anim: (P, u) => {
    const w = u.w * 5;
    P.torso.rx = sin(w) * .16 * u.mv + nz(u.t, 2) * .08;
    P.torso.s = 1 + sin(u.t * 4.4) * .03 + sin(u.t * 9.7) * .015;
    P.head.rx = nz(u.t * 1.6, 4) * .5;
    P.head.rz = -.1 + nz(u.t, 6) * .3;
    P.armL.rz = .5 * u.mv + sin(w) * .35 * u.mv + nz(u.t, 9) * .15;
    P.armR.rz = .5 * u.mv - sin(w) * .35 * u.mv + nz(u.t, 11) * .15;
  },
  opt: { h: 1.2, ...BEAST, zone: { head: .42 } },
});
// Bat: leather wings, all ears
const batWing = s => [
    M('night', .04, .008, .022, [0, 0, 0], [.1, .1, s * .55]), sail('membrane', [-.05, .02, 0], [[.06, .03, 0], [.1, .1, s * .55]], 0),
    sail('membrane', [.06, .06, s * .2], [[.1, .1, s * .55], [-.38, .02, s * .5], [-.34, -.03, s * .1], [-.2, -.01, 0], [.06, .03, 0]], .22),
  ],
  batTip = s => [
    L('bone', .018, .005, [0, 0, 0], [-.02, .02, s * .75]),
    ...[[-.42, -.03, .5], [-.4, -.04, .22]].map(([x, y, z]) => L('bone', .014, .004, [0, 0, 0], [x, y, s * z])),
    sail('membrane', [0, 0, 0], [[-.02, .02, s * .75], [-.42, -.03, s * .5], [-.4, -.04, s * .22], [-.48, -.08, s * -.05]], .2),
    spike(.02, [.02, .02, 0], [.12, .04, s * .03], 'bone'),
  ];
def(
  'm_moth',
  {
    body: [
      '', [0, .35, 0],
      loft('night', 'x', [
        [-.3, -.02, -.1, .04], [-.24, .08, -.15, .11], [-.06, .17, -.17, .16], [.1, .19, -.17, .185], [.22, .15, -.12, .13],
        [.3, .1, -.03, .07],
      ]),
      both(loft('night', 'x', [[.08, .14, -.1, .12], [.24, .16, -.06, .105], [.36, .13, -.0, .08]])),
      paint(.8, .1, E('fur', [.12, -.12, 0], [.2, .08, .14])), patch([-.06, .16, 0], [.16, .07, .12]),
      ...bristles(
        'night', 14,
        i => [
          [.2 - i * .03, .14 - Math.max(0, i - 8) * .015, .08 - (i % 3) * .08],
          [.12 - i * .03, .24 - Math.max(0, i - 8) * .02, .1 - (i % 3) * .1],
        ],
        .016
      ),
      ...sores([[-.16, .08, .13], [-.1, .02, -.17, .03]]),
      ...pair(s => [
        M('night', .034, .012, .016, [-.17, -.1, s * .08], [-.3, -.32, s * .1]),
        ...[-1, 0, 1].map(k => L('bone', .011, .003, [-.3, -.32, s * .1], [-.25, -.41, s * .1 + k * .03])),
      ]),
    ],
    head: [
      'body', [.3, .07, 0],
      loft('night', 'x', [
        [-.1, .06, -.06, .06], [0, .115, -.09, .105], [.07, .09, -.09, .095], [.13, .035, -.085, .062], [.175, .005, -.075, .038],
        [.19, -.02, -.06, .016],
      ]),
      // nose leaf, cupped ears
      E('membrane', [.172, .035, 0], [.014, .05, .03], [0, 0, .5]), paint(1, .04, E('pink', [.18, -.02, 0], [.03, .04, .04])),
      cut(.012, L('night', .006, .006, [.18, -.055, -.03], [.18, -.055, .03])),
      ...pair(s => [
        ...orb('night', .1, .035, s * .062, .02),
        {
          ...loft(
            'night', 'y', [[-.02, .05, -.05, .045], [.1, .07, -.06, .07], [.22, .045, -.05, .05], [.34, .004, -.012, .008]],
            [-.02, .06, s * .065], [s * .32, s * .5, .12]
          ),
        },
        cut(.02, E('night', [.02, .2, s * .125], [.045, .115, .03], [s * .32, s * .5, .12])),
        paint(.9, .04, E('membrane', [.01, .2, s * .125], [.04, .11, .03], [s * .32, s * .5, .12])),
        L('bone', .012, .003, [.165, -.06, s * .024], [.172, -.135, s * .024]),
      ]),
    ],
    wL: ['body', [.06, .08, -.12], ...batWing(-1)], wL2: ['wL', [.1, .1, -.55], ...batTip(-1)],
    wR: ['body', [.06, .08, .12], ...batWing(1)], wR2: ['wR', [.1, .1, .55], ...batTip(1)],
  },
  (P, u) => {
    const p = u.t * 12, f = sin(p) * .7, g = sin(p - 1.1) * .75;
    P.wL.rx = f;
    P.wR.rx = -f;
    P.wL2.rx = g;
    P.wR2.rx = -g;
    P.body.y = -f * .1 + sin(u.t * 2) * .08;
    P.body.rz = -.25 * u.mv - kick(u.a, .3) * .4;
    alive(P, u);
  },
  { h: 1, muzzle: [.4, .3, 0], ...BEAST, relief: ['tuft', .008] }
);
// Moth: big, soft and quiet
const mothWing = (s, k) => [
  sail(
    'dust', [0, 0, 0],
    [
      [.12 * k, .02, s * .04 * k], [.36 * k, .06, s * .52 * k], [.4 * k, .08, s * 1.05 * k], [.02, .05, s * 1.25 * k],
      [-.34 * k, .02, s * .95 * k], [-.36 * k, 0, s * .3 * k],
    ],
    -.13
  ),
  ...[[.38, .08, 1], [.1, .06, 1.2], [-.24, .03, .9]].map(([x, y, z], i) => L(
    'dust', .024 - i * .006, .006, [0, .01, 0], [x * k, y, s * z * k]
  )),
  ...[[.1, .72, .15], [-.14, .5, .1]].flatMap(([x, z, r]) => [
    S('pale', r * k, x * k, .06, s * z * k, 1.1, .12, 1), S('warn', r * .7 * k, x * k, .07, s * z * k, 1.1, .12, 1),
    S('coal', r * .4 * k, x * k, .08, s * z * k, 1.1, .12, 1),
  ]),
  ...[0, 1, 2, 3, 4].map(i => S('moss', .035 * k, (.3 - i * .15) * k, .06, s * (1.02 - abs(i - 1) * .05) * k, 1.5, .1, .8)),
];
def(
  'm_veil',
  {
    body: [
      '', [0, .35, 0],
      loft('dust', 'x', [[-.1, .1, -.12, .1], [.0, .2, -.17, .17], [.13, .22, -.17, .19], [.24, .16, -.11, .14], [.32, .1, -.03, .08]]),
      both(loft('dust', 'x', [[.12, .14, -.08, .12], [.26, .15, -.06, .11], [.36, .12, .0, .08]])),
      loft('moss', 'x', [
        [-.5, -.04, -.1, .03], [-.42, .02, -.14, .08], [-.28, .08, -.17, .125], [-.14, .09, -.16, .13], [-.04, .08, -.12, .1],
      ]),
      ...[-.42, -.34, -.26, -.18].map(x => cut(.03, R('moss', .1 + (x + .3) * .12, .009, x, -.045, 0, 0, 1.57))),
      patch([-.02, .18, 0], [.17, .08, .13]),
      ...ringOf(18, (a, i) => L(
        'dust', .022, .006, [.12 + ca(a) * .1, .02 + sa(a) * .16, ((i % 3) - 1) * .13],
        [.12 + ca(a) * .19, .02 + sa(a) * .26, ((i % 3) - 1) * .2]
      )),
      ...pair(s => [0, 1, 2].flatMap(i => chain('dust', [
        [.12 - i * .12, -.1, s * .1, .028], [.12 - i * .13, -.24, s * .2, .018], [.08 - i * .13, -.42, s * .17, .009],
      ]))),
    ],
    head: [
      'body', [.3, .06, 0],
      loft('pale', 'x', [[-.09, .06, -.05, .06], [-.01, .1, -.09, .095], [.06, .08, -.09, .085], [.105, .03, -.07, .045]]),
      ...chain('sinew', [[.09, -.06, 0, .012], [.13, -.14, 0, .009], [.09, -.19, 0, .008], [.06, -.15, 0, .006]]),
      ...pair(s => [
        { ...S('coal', .058, .045, .02, s * .068, 1, 1.1, .75), hard: 1 }, { ...S('warn', .018, .075, .05, s * .108), hard: 1 },
        R('pale', .062, .012, .042, .02, s * .06, 0, s * .3, 0),
        ...chain('pale', [[.02, .08, s * .04, .014], [.08, .22, s * .11, .01], [.2, .34, s * .24, .005]]),
        ...[.3, .45, .6, .75, .9].flatMap(k => [-1, 1].map(q => L(
          'pale', .008, .002, [.02 + .18 * k, .08 + .26 * k, s * (.04 + .2 * k)],
          [.02 + .18 * k - q * .09, .1 + .26 * k, s * (.04 + .2 * k + q * .06)]
        ))),
      ]),
    ],
    wL: ['body', [.12, .1, -.1], ...mothWing(-1, 1)], wR: ['body', [.12, .1, .1], ...mothWing(1, 1)],
    vL: ['body', [-.14, .05, -.1], ...mothWing(-1, .7)], vR: ['body', [-.14, .05, .1], ...mothWing(1, .7)],
  },
  (P, u) => {
    const p = u.t * 6.2, f = sin(p) * .6, g = sin(p - .7) * .55;
    P.wL.rx = f;
    P.wR.rx = -f;
    P.vL.rx = g;
    P.vR.rx = -g;
    P.body.y = -f * .16 + sin(u.t * 1.3) * .1;
    P.body.rz = -.12 * u.mv + kick(u.a, .5) * .25;
    alive(P, u);
  },
  { h: 1.2, muzzle: [-.3, .1, 0], ...BEAST, relief: ['tuft', .01] }
);
// The hewer: four arms, still wearing his helmet
const fists = (s, k = 1) => [
  E('husk', [0, .01, -s * .03 * k], [.19 * k, .2 * k, .17 * k]), M('husk', .12 * k, .035 * k, .085 * k, [0, 0, 0], [.08, -.35, s * .1]),
  M('husk', .05 * k, .05 * k, .04 * k, [.09 * k, -.08, s * .02], [.15, -.3, s * .09]),
  M('husk', .05 * k, .04 * k, .035 * k, [-.08 * k, -.06, s * .03], [.0, -.3, s * .1]),
  M('husk', .085 * k, .035 * k, .07 * k, [.08, -.35, s * .1], [.38, -.5, s * .03]),
  M('husk', .04 * k, .035 * k, .02 * k, [.09, -.3, s * .12], [.3, -.43, s * .06]),
  paint(.7, .06, chain('bruise', [[.12, -.3, s * .16, .02], [.36, -.46, s * .09, .015]])[0]),
  ...fist('husk', [.46, -.535, s * .02], 2.5 * k, { rz: -.4 }).map(q => ({ ...q, zone: undefined })),
  paint(.8, .05, E('bruise', [.52, -.55, s * .02], [.06, .08, .1])),
];
biped('m_brute', {
  k: 1.7, wide: .15, aw: .27, ay: .4, hy: .44, hx: .1, pace: 5.2, leg: thigh('cloth', { b: 1.95, l: 1.7 }),
  shin: [
    loft('cloth', 'y', [[-.14, .1, -.13, .12], [-.06, .115, -.13, .12], [.04, .1, -.1, .1]]),
    M('husk', .1, .02, .075, [0, -.08, 0], [0, -.34, 0]), M('husk', .05, .045, .03, [-.06, -.06, 0], [-.06, -.26, 0]),
    ...put(shin('husk', { b: 1.9, l: 1.7 }).slice(1), 0, 0, 0, 1),
  ],
  hip: [
    loft('cloth', 'y', [[-.16, .1, -.12, .14], [-.08, .18, -.2, .26], [.04, .22, -.22, .29], [.13, .22, -.2, .27]]),
    R('leather', .25, .03, .01, .1, 0, 1.57), B('leather', .1, .14, .1, .24, .0, .16),
  ],
  torso: [
    loft('husk', 'y', [
      [-.12, .22, -.19, .25], [.03, .29, -.21, .28], [.2, .3, -.23, .31], [.36, .33, -.3, .39], [.52, .32, -.37, .46],
      [.66, .22, -.38, .43], [.78, .08, -.3, .28], [.86, -.02, -.2, .14],
    ]),
    ...pair(s => [
      E('husk', [.24, .5, s * .16], [.12, .13, .19], [0, s * .25, 0]), L('husk', .15, .13, [-.06, .72, s * .12], [-.02, .66, s * .36]),
      M('husk', .05, .06, .04, [-.2, .1, s * .22], [-.14, .5, s * .4]),
      ...[0, 1, 2].map(i => E('husk', [.275 - i * .004, .3 - i * .115, s * .075], [.05, .055, .075])),
      ...[0, 1, 2].map(i => cut(.04, L('husk', .01, .01, [.2, .34 - i * .1, s * .24], [.05, .26 - i * .1, s * .34]))),
      paint(.8, .02, S('bruise', .028, .37, .47, s * .2)), L('sinew', .018, .01, [.12, .66, s * .34], [.3, .46, s * .28]),
      L('cloth', .035, .035, [.24, .7, s * .2], [.23, .06, s * .24]),
    ]),
    cut(.05, L('husk', .012, .012, [.36, .62, 0], [.33, .0, 0])), paint(.7, .15, E('bruise', [-.22, .56, 0], [.2, .24, .4])),
    patch([-.32, .56, 0], [.16, .25, .34]),
    ...[0, 1, 2, 3, 4, 5].map(i => E('husk', [-.24 - (i > 2 ? .1 : i * .045), .1 + i * .13, 0], [.05, .045, .05])),
    ...[.12, .2, .28].map(y => paint(.9, .02, L('pink', .01, .01, [.32, y, -.17], [.33, y + .03, -.03]))),
    ...sores([[.32, .3, .2, .05], [-.2, .3, -.38, .05], [.1, .8, .34, .04]]),
  ],
  head: [
    ...head({ skin: 'husk', cut: 'none', iris: 'glowG', brow: 1.7, jaw: 1.3, nose: 1.35, old: 1, stubble: .6, k: 1.72 }),
    C('helm', .13, .2, .13, -.02, .32, 0, 0, 0, 0, 20), S('helm', .13, -.02, .375, 0, 1.02, .55, 1),
    C('helm', .25, .25, .02, .02, .255, 0, 0, 0, -.06, 22), L('helm', .02, .012, [-.14, .42, 0], [.13, .4, 0]),
    C('char', .05, .06, .05, .15, .315, 0, 0, 0, -1.3), S('glowO', .045, .175, .32, 0, .6, 1, 1),
    ...pair(s => [L('bone', .02, .005, [.135, .02, s * .055], [.165, .1, s * .062])]),
  ],
  armL: fists(-1),
  armR: [
    ...fists(1), L('wood', .035, .035, [.3, -.72, .05], [.86, -.2, .0]), L('plate', .05, .008, [.84, -.22, 0], [1.1, -.42, .0]),
    L('plate', .05, .008, [.84, -.22, 0], [.66, .06, .0]),
  ],
  extra: { arm3: ['torso', [.06, .34, -.4], ...fists(-1, .8)], arm4: ['torso', [.06, .34, .4], ...fists(1, .8)] },
  anim: (P, u) => {
    const w = u.w * 5.2 / 1.7, f = u.a < .7 ? Math.max(0, sin(Math.min(1, u.a / .28) * Math.PI)) : 0, k = u.shots % 3;
    P.armR.rz += k !== 1 ? f * 1.7 : 0;
    P.armL.rz += k !== 0 ? f * 1.4 : 0;
    P.arm3.rz = sin(w + 1) * .3 * u.mv + f * .9 + nz(u.t, 3) * .1;
    P.arm4.rz = -sin(w + 1) * .3 * u.mv + f * .9 + nz(u.t, 7) * .1;
    P.torso.rz -= .16 + f * .25;
    P.torso.rx = sin(w) * .08 * u.mv;
    P.torso.s = 1 + sin(u.t * 1.6) * .012;
    P.head.rz = .14 + nz(u.t, 5) * .1;
    P.head.ry += twitch(u.t, 1) * .3;
  },
  opt: { h: 2.2, ...BEAST, zone: { head: .3 } },
});
// Rhinoceros: the skeleton has moved to the outside
const slabs = l => l.flatMap(([p, r, t]) => lay('plate', [
  E('horn2', p, r, t),
  cut(.03, E('horn2', [p[0], p[1] + r[1] * .1, p[2] + Math.sign(p[2]) * r[2] * 1.15], [r[0] * .55, r[1] * .55, r[2] * .5], t)),
]));
def(
  'm_shell',
  {
    body: [
      '', [0, .82, 0],
      loft('rhino', 'x', [
        [-.86, .08, -.14, .1], [-.78, .28, -.3, .27], [-.56, .41, -.43, .43], [-.2, .38, -.49, .5], [.14, .4, -.47, .46],
        [.4, .5, -.43, .42], [.6, .42, -.38, .33], [.76, .22, -.3, .22],
      ]),
      both(loft('rhino', 'x', [[.42, .36, -.3, .3], [.66, .28, -.34, .25], [.84, .18, -.3, .2]])),
      // folds of the hide, like the plates of a coat
      ...[[.24, .46, .06], [-.44, .45, -.08], [.66, .3, .12]].map(([x, r, t]) => cut(.06, R('rhino', r, .016, x, -.02, 0, 0, 1.57, t))),
      ...pair(s => [
        cut(.05, chain('rhino', [[.24, -.12, s * .45, .014], [-.44, -.16, s * .46, .014]])[0]),
        L('rhino', .1, .08, [.3, -.36, s * .1], [-.4, -.42, s * .1]), L('bone', .055, .008, [.44, .34, s * .32], [.32, .64, s * .56]),
        L('bone', .045, .008, [.12, .3, s * .4], [.0, .56, s * .6]),
        ...[.5, .28, .0, -.28].map((x, i) => L('rhino', .028, .012, [x, .2 - i * .02, s * .42], [x - .08, -.18, s * .45])),
        paint(.8, .05, E('pink', [.1, .0, s * .47], [.13, .04, .05])),
      ]),
      patch([-.12, .4, 0], [.42, .14, .26]),
      ...slabs([
        [[.4, .4, .2], [.2, .1, .22], [.5, 0, 0]], [[.4, .4, -.2], [.2, .1, .22], [-.5, 0, 0]],
        [[.42, .06, .4], [.23, .27, .07], [.1, .1, 0]], [[.42, .06, -.4], [.23, .27, .07], [-.1, -.1, 0]],
        [[-.5, .06, .43], [.22, .24, .06]], [[-.5, .06, -.43], [.22, .24, .06]], [[-.62, .34, 0], [.16, .08, .28], [0, 0, .5]],
      ]),
      ...sores([[.08, -.06, .46, .045], [-.12, .02, -.47, .04]]),
    ],
    head: [
      'body', [.72, -.06, 0],
      loft('rhino', 'x', [
        [-.16, .22, -.26, .21], [-.02, .22, -.25, .2], [.1, .15, -.25, .175], [.2, .06, -.25, .14], [.32, .05, -.26, .125],
        [.42, .0, -.24, .1], [.475, -.09, -.19, .05],
      ]),
      cut(.03, chain('rhino', [[.47, -.17, 0, .012], [.3, -.19, .13, .012], [.14, -.16, .19, .01]])[1]),
      cut(.03, L('rhino', .012, .012, [.44, -.18, -.1], [.18, -.17, -.17])), E('rhino', [.4, -.24, 0], [.09, .04, .07]),
      ...lay('plate', [E('horn2', [.06, .19, 0], [.17, .06, .15], [0, 0, -.5])]), L('horn2', .13, .1, [.36, -.02, 0], [.4, .06, 0]),
      ...lay('horn', chain('bone2', [[.37, -.0, 0, .1], [.45, .2, 0, .065], [.55, .37, 0, .035], [.68, .5, 0, .006]])),
      ...lay('horn', chain('bone2', [[.17, .1, 0, .07], [.2, .26, 0, .04], [.27, .4, 0, .006]])),
      ...pair(s => [
        ...orb('rhino', .17, .02, s * .155, .03), cut(.03, E('rhino', [.44, -.09, s * .085], [.03, .022, .03])),
        ...[0, 1, 2].map(i => cut(.02, L('rhino', .006, .006, [.12, -.05 - i * .035, s * .19], [.24, -.07 - i * .03, s * .165]))),
        loft(
          'rhino', 'y', [[-.02, .04, -.04, .04], [.09, .06, -.05, .06], [.18, .03, -.03, .035], [.22, .005, -.01, .008]],
          [-.1, .17, s * .14], [s * .35, s * .6, .25]
        ),
        cut(.02, E('rhino', [-.06, .27, s * .2], [.03, .07, .025], [s * .35, s * .6, .25])),
        L('bone', .045, .008, [.2, -.2, s * .14], [.42, -.08, s * .26]),
      ]),
    ],
    tail: [
      'body', [-.84, .06, 0], ...chain('rhino', [[.03, 0, 0, .06], [-.08, -.1, 0, .038], [-.2, -.34, 0, .02]]),
      ...[-1, 0, 1].map(i => L('coal', .02, .006, [-.2, -.33, i * .01], [-.23, -.48, i * .04])),
    ],
    ...quad({
      f: [.38, -.14, .28], h: [-.48, -.12, .28], up: .28, lo: .36, r: .13, rh: 1.05, kf: -.02, kh: .06, m: 'rhino', pillar: 1,
      foot: (fr, s, x, y, r) => [
        E('rhino', [x + .02, y, 0], [r * 1.15, r * .62, r * 1.08]),
        ...[-1, 0, 1].map(i => E('horn2', [x + r * (i ? .95 : 1.1), y - .02, i * r * .62], [.04, .045, .05])),
      ],
    }),
  },
  (P, u) => {
    pace(P, u, 'walk', 3.4, .5, .7);
    const f = swing(u.a, .5);
    P.body.y = abs(sin(u.w * 3.4)) * .05 * u.mv;
    P.body.rx = sin(u.w * 3.4) * .04 * u.mv;
    P.head.rz = -.12 - .1 * u.mv + f * .9;
    P.body.rz = -f * .1;
    alive(P, u, { breath: 1.4, k: 1.6 });
  },
  { h: 1.7, ...BEAST, relief: ['crease', .012] }
);
// Stag: a wood grows in its antlers
const shroom = (x, y, z, r, m = 'mush') => lay('mush', [
  L('pale', r * .3, r * .2, [x, y - r * .3, z], [x, y + r * .9, z]),
  loft(
    m, 'y',
    [[-.1, .62, -.62, .62], [-.04, .95, -.95, .95], [.08, 1, -1, 1], [.3, .8, -.8, .8], [.48, .42, -.42, .42], [.54, .1, -.1, .1]].map(
      l => l.map(v => v * r)
    ),
    [x, y + r * .8, z], [.12, 0, -.1]
  ),
  ...[0, 2.2, 4.1].map(a => paint(.9, .015, S('pale', r * .17, x + ca(a) * r * .55, y + r * 1.22, z + sa(a) * r * .55))),
]);
const antler = s => {
  const Q = [
    [0, 0, 0, .05], [-.09, .16, s * .08, .045], [-.12, .34, s * .22, .04], [-.06, .52, s * .37, .036], [.02, .66, s * .46, .031],
    [.13, .8, s * .5, .02], [.2, .94, s * .5, .006],
  ];
  return [
    ...chain('horn3', Q), ...chain('horn3', [[-.1, .3, s * .2, .032], [.06, .36, s * .2, .024], [.2, .52, s * .24, .006]]),
    ...chain('horn3', [[.0, .62, s * .44, .028], [-.12, .74, s * .54, .02], [-.16, .92, s * .58, .006]]),
    ...chain('horn3', [[-.12, .34, s * .22, .026], [-.26, .4, s * .3, .018], [-.34, .54, s * .32, .006]]),
    ...shroom(-.12, .34, s * .22, .1), ...shroom(.02, .66, s * .46, .12, 'mushb'), ...shroom(-.27, .43, s * .3, .07),
    L('moss', .02, .006, [.02, .66, s * .46], [.02, .3, s * .5]), L('moss', .016, .005, [.13, .8, s * .5], [.14, .5, s * .53]),
  ];
};
def(
  'm_spore',
  {
    body: [
      '', [0, 1.02, 0],
      loft('deer', 'x', [
        [-.6, .12, -.08, .06], [-.53, .22, -.2, .17], [-.36, .24, -.24, .225], [-.1, .19, -.25, .235], [.12, .21, -.3, .22],
        [.3, .25, -.31, .185], [.42, .2, -.2, .135], [.5, .1, -.06, .06],
      ]),
      loft(
        'deer', 'x', [[-.2, .1, -.1, .1], [.02, .2, -.19, .155], [.22, .16, -.14, .13], [.38, .1, -.1, .1]], [.38, .06, 0], [0, 0, 1.0]
      ),
      paint(.7, .12, E('pale', [-.55, .06, 0], [.1, .16, .12])), paint(.5, .12, E('pale', [-.05, -.26, 0], [.36, .08, .14])),
      patch([-.12, .2, 0], [.32, .1, .17]),
      ...ribs('deer', [.2, .1, .0, -.1], .16, -.02, -.22, .22, .026),
      ...pair(s => [
        cut(.05, chain('deer', [[-.18, -.06, s * .24, .012], [-.27, -.24, s * .18, .012]])[0]),
        ...chain('moss', [[.1, -.18, s * .2, .026], [.09, -.34, s * .22, .018], [.08, -.52, s * .21, .006]]),
        ...chain('moss', [[-.2, -.18, s * .21, .022], [-.23, -.46, s * .23, .006]]),
      ]),
      ...shroom(-.4, .19, .08, .13), ...shroom(-.2, .19, -.1, .17, 'mushb'), ...shroom(-.02, .19, .1, .11),
      L('deer', .05, .01, [-.58, .14, 0], [-.7, -.02, 0]),
      ...bristles(
        'deer', 12,
        i => [
          [.42 - i * .08, .24 - Math.min(i, 3) * .01, .05 - (i % 3) * .05], [.3 - i * .08, .34 - Math.min(i, 3) * .01, .06 - (i % 3) * .06],
        ],
        .016
      ),
      ...sores([[-.3, -.05, -.27, .035], [-.5, .2, .1, .04]]),
    ],
    sac: ['body', [.34, -.12, 0], S('pus', .15, 0, 0, 0, .9, 1.2, 1), S('glowG', .06, .09, -.04, .03)],
    neck: [
      'body', [.42, .14, 0],
      ...both([
        loft(
          'deer', 'x', [[-.1, .15, -.2, .14], [.1, .12, -.17, .115], [.3, .095, -.12, .09], [.48, .085, -.09, .08], [.6, .06, -.05, .05]],
          [0, 0, 0], [0, 0, 1.07]
        ),
      ]),
      ...bristles(
        'deer', 14, i => [[.1 + i * .012, -.06 + i * .032, (i % 3 - 1) * .07], [.16 + i * .008, -.24 + i * .035, (i % 3 - 1) * .09]], .024
      ),
    ],
    head: [
      'neck', [.26, .5, 0],
      loft('deer', 'x', [
        [-.13, .06, -.07, .07], [-.05, .115, -.1, .1], [.05, .11, -.105, .1], [.14, .06, -.095, .076], [.24, .005, -.1, .05],
        [.33, -.04, -.115, .044], [.375, -.065, -.105, .026],
      ]),
      paint(.95, .02, E('coal', [.375, -.07, 0], [.03, .035, .04])), paint(.6, .05, E('pale', [.28, -.11, 0], [.1, .03, .05])),
      cut(.015, L('deer', .006, .006, [.37, -.1, -.03], [.24, -.085, -.055])),
      cut(.015, L('deer', .006, .006, [.37, -.1, .03], [.24, -.085, .055])),
      ...[.2, .26, .31].flatMap(x => pair(s => L('bone', .01, .003, [x, -.095, s * .036], [x + .01, -.165, s * .042]))),
      ...pair(s => [
        ...orb('deer', .09, .045, s * .087, .024), { ...S('glowG', .012, .165, .02, s * .07), hard: 1 },
        { ...S('glowG', .01, .03, .085, s * .094), hard: 1 }, cut(.015, E('deer', [.355, -.06, s * .03], [.016, .012, .014])),
        loft(
          'deer', 'y', [[-.02, .03, -.03, .022], [.08, .05, -.04, .045], [.17, .035, -.03, .034], [.25, .004, -.006, .006]],
          [-.06, .06, s * .08], [s * 1.0, s * .5, .3]
        ),
        cut(.02, E('deer', [-.05, .125, s * .18], [.026, .07, .018], [s * 1.0, s * .5, .3])),
      ]),
    ],
    aL: ['head', [-.02, .1, -.06], ...antler(-1)], aR: ['head', [-.02, .1, .06], ...antler(1)],
    ...quad({
      f: [.3, -.12, .14], h: [-.4, -.06, .15], up: .36, lo: .56, r: .055, rh: 1.15, kf: -.05, kh: .14, m: 'deer', foot: hoof('deer'),
    }),
  },
  (P, u) => {
    pace(P, u, 'trot', 3.6, .55, .9);
    const f = kick(u.a, .5);
    P.body.y = abs(sin(u.w * 3.6)) * .06 * u.mv;
    P.neck.rz = .05 - .2 * u.mv - f * .55 + sin(u.t * .8) * .05;
    P.head.rz = -.05 + f * .3;
    P.sac.s = 1 + sin(u.t * 2.2) * .1 + f * .5;
    alive(P, u, { breath: 1.7, k: 1.3 });
  },
  { h: 2.3, muzzle: [1, 1.5, 0], ...BEAST, relief: ['tuft', .007] }
);
// Mammoth: grown around a wrecked locomotive, tusks like a plough
def(
  'm_col',
  {
    body: [
      '', [0, 1.4, 0],
      loft('shag', 'x', [
        [-1.24, .16, -.24, .12], [-1.12, .4, -.52, .38], [-.84, .6, -.74, .63], [-.42, .66, -.8, .72], [-.02, .82, -.78, .71],
        [.32, 1.06, -.7, .65], [.6, 1.0, -.58, .55], [.84, .72, -.44, .44], [1.04, .45, -.25, .3],
      ]),
      both(loft('shag', 'x', [[.6, .7, -.35, .4], [.86, .62, -.3, .37], [1.12, .5, -.2, .3]])), patch([-.32, .7, 0], [.62, .16, .36]),
      ...pair(s => [
        T('plate', [.9, .06], [.7, .05], .5, -.35, .1, s * .72, s * .1), C('gun', .13, .16, .6, -.75, .78, s * .3, s * .3, 0, .3, 8),
        ...[-.65, -.35, -.05].map(x => S('gun', .04, x, .26, s * .74)), E('hide', [-.35, .12, s * .68], [.56, .34, .1]),
        E('hide', [-.75, .62, s * .26], [.22, .1, .2]), cut(.12, chain('shag', [[.12, .3, s * .72, .03], [.2, -.3, s * .7, .03]])[0]),
        // the coat hangs down in locks
        ...Array.from({ length: 13 }, (_, i) => {
          const x = .78 - i * .14, d = .34 + (i * 7 % 5) * .05;
          return chain('shag', [
            [x, -.24 - (i % 2) * .08, s * (.6 - abs(i - 6) * .016), .1], [x - .04, -.24 - d * .7, s * (.66 - abs(i - 6) * .016), .065],
            [x - .08, -.24 - d * 1.35, s * (.62 - abs(i - 6) * .016), .012],
          ]);
        }),
        ...Array.from({ length: 6 }, (_, i) => chain('shag', [
          [.5 - i * .1, .84 - i * .05, s * .3, .08], [.42 - i * .1, .5 - i * .04, s * .62, .06],
          [.36 - i * .1, .22 - i * .04, s * .73, .012],
        ])),
      ].flat(9)),
      ...sores([[-.95, .3, .3, .07], [-1, .1, -.25, .08], [.1, .3, .66, .06]]),
    ],
    head: [
      'body', [.95, .2, 0],
      loft('shag', 'x', [
        [-.34, .46, -.3, .26], [-.18, .72, -.42, .36], [.02, .78, -.46, .39], [.2, .62, -.44, .35], [.33, .32, -.38, .28],
        [.42, .04, -.3, .2], [.47, -.12, -.24, .12],
      ]),
      ...Array.from({ length: 9 }, (_, i) => {
        const z = (i - 4) * .06;
        return chain('shag', [
          [.0, .74 - abs(z) * .4, z, .07], [.24, .6 - abs(z) * .5, z * 1.3, .05], [.36, .34 - (i % 2) * .08, z * 1.6, .01],
        ]);
      }).flat(),
      paint(.7, .1, E('hide', [.42, .0, 0], [.14, .26, .2])),
      ...pair(s => [
        ...orb('shag', .27, .1, s * .27, .045),
        loft(
          'hide', 'y',
          [[-.4, .06, -.08, .02], [-.3, .16, -.14, .03], [-.05, .22, -.2, .035], [.16, .16, -.18, .035], [.24, .04, -.08, .02]],
          [-.16, .06, s * .43], [s * -.25, s * -.35, 0]
        ),
        ...lay('horn', chain('bone2', [
          [.26, -.2, s * .2, .12], [.46, -.46, s * .33, .115], [.72, -.68, s * .43, .1], [1.02, -.72, s * .45, .08],
          [1.26, -.58, s * .4, .055], [1.4, -.34, s * .3, .012],
        ])),
        R('gun', .125, .025, .6, -.59, s * .38, .3 * s, 1.57, -.7),
      ]),
      L('gun', .06, .06, [.86, -.7, -.42], [.86, -.7, .42]),
      ...[-.3, -.15, 0, .15, .3].map(z => L('blade', .06, .012, [.86, -.68, z], [1.12, -1.0, z * 1.1])),
    ],
    t1: [
      'head', [.36, -.06, 0], ...chain('hide', [[-.06, .1, 0, .2], [.05, -.1, 0, .17], [.16, -.4, 0, .13]]),
      ...[.15, .35, .55, .75].map(t => cut(.03, R('hide', .172 - t * .045, .012, .03 + t * .13, -.05 - t * .35, 0, 1.57, .3, 0))),
    ],
    t2: [
      't1', [.16, -.4, 0], L('hide', .13, .1, [0, 0, 0], [.02, -.36, 0]),
      ...[.1, .35, .6, .85].map(t => cut(.025, R('hide', .128 - t * .03, .01, t * .02, -t * .36, 0, 1.57))),
    ],
    t3: [
      't2', [.02, -.36, 0], ...chain('hide', [[0, 0, 0, .1], [.03, -.16, 0, .078], [.14, -.28, 0, .06]]),
      cut(.02, S('hide', .03, .19, -.32, 0)), L('hide', .03, .015, [.17, -.26, 0], [.24, -.28, 0]),
    ],
    tail: [
      'body', [-1.2, .1, 0], ...chain('shag', [[.06, .04, 0, .1], [-.1, -.2, 0, .06], [-.16, -.6, 0, .03]]),
      ...[-1, 0, 1].map(i => L('shag', .04, .006, [-.16, -.56, i * .02], [-.18, -.84, i * .07])),
    ],
    ...quad({
      f: [.5, -.4, .4], h: [-.72, -.4, .38], up: .42, lo: .6, r: .19, rh: 1, kf: -.02, kh: .04, ow: .02, m: 'shag', m2: 'hide', pillar: 1,
      foot: (fr, s, x, y, r) => [
        E('hide', [x, y, 0], [r * 1.12, r * .56, r * 1.1]),
        ...[-1, 0, 1].map(i => E('horn2', [x + r * (i ? .92 : 1.05), y - .04, i * r * .62], [.05, .06, .07])),
      ],
    }),
  },
  (P, u) => {
    pace(P, u, 'walk', 2.2, .4, .5);
    const f = swing(u.a, .55), w = u.w * 2.2;
    P.body.y = abs(sin(w)) * .07 * u.mv + sin(u.t * 1.2) * .02;
    P.body.rx = sin(w) * .05 * u.mv;
    P.head.rz = -.05 + f * .7 - u.mv * .1;
    P.t1.rz = nz(u.t * .8, 2) * .3 + f * .7;
    P.t2.rz = nz(u.t * .9, 4) * .4 + f * .6;
    P.t3.rz = nz(u.t, 6) * .6 + f * .5;
    P.t1.rx = nz(u.t * .7, 8) * .25;
    P.body.rz = -f * .08;
    alive(P, u, { breath: 1, k: 3 });
  },
  { h: 2.9, ...BEAST, relief: ['tuft', .022] }
);
// Tortoise: carries a boiling pool on its back
const domeAt = (a, y) => {
  const k = Math.sqrt(Math.max(0, 1 - ((y + .04) / .86) ** 2));
  return [-.05 + ca(a) * 1.06 * k, y, sa(a) * .94 * k];
};
def(
  'm_vat',
  {
    body: [
      '', [0, .82, 0],
      ...lay('shell', [
        loft('carap', 'y', [
          [-.16, .98, -1.08, .9], [-.08, 1.05, -1.15, .97], [.04, 1.0, -1.1, .93], [.2, .94, -1.04, .87], [.42, .8, -.9, .75],
          [.6, .6, -.7, .57], [.74, .38, -.5, .4], [.8, .3, -.42, .32],
        ]),
        // scutes: grooves up the dome and around it, a boss on every plate
        ...ringOf(8, a => {
          const q = [0, .22, .44, .66].map(y => domeAt(a, y));
          return q.slice(1).map((p, i) => cut(.04, L('carap', .016, .016, q[i], p)));
        }),
        ...[.2, .5].map(y => ringOf(16, a => cut(.04, L('carap', .015, .015, domeAt(a, y), domeAt(a + .393, y))))),
        ...ringOf(8, a => [.09, .35].map(y => { const p = domeAt(a + .39, y); return E('carap', p, [.17, .13, .17]); })),
        ...ringOf(8, a => [.09, .35].map(y => paint(.5, .08, E('carapb', domeAt(a + .39, y), [.11, .09, .11])))),
        ...ringOf(16, a => E('carapb', [-.05 + ca(a) * 1.08, -.1, sa(a) * .96], [.15, .07, .15])),
        ...ringOf(8, (a, i) => chain('carapb', [
          [...domeAt(a, .34).map((v, j) => v * (j === 1 ? 1 : .94)), .17], [-.05 + ca(a) * .92, .5, sa(a) * .82, .1],
          [-.05 + ca(a) * .99, .66 + (i % 2) * .08, sa(a) * .88, .015],
        ])),
        R('carapb', .4, .1, -.1, .77, 0, 1.57), ...ringOf(6, a => patch(domeAt(a + .5, .2), [.17, .16, .17], .9)),
      ]),
      loft('toad', 'x', [[-1.0, -.1, -.3, .3], [-.6, -.05, -.4, .7], [.4, -.05, -.4, .7], [.9, .0, -.3, .3]]),
      C('glowG', .36, .3, .06, -.1, .78, 0), ...ringOf(5, (a, i) => S('moss', .1, ...domeAt(a + .9, .5), 1, .3, 1)),
      ...ringOf(5, a => chain('glowG', [
        [-.1 + ca(a + 1) * .42, .8, sa(a + 1) * .42, .035], [...domeAt(a + 1, .5).map(v => v * 1.02), .03],
        [...domeAt(a + 1, .22).map(v => v * 1.03), .015],
      ])),
    ],
    sac: ['body', [-.1, .8, 0], S('pus', .2, .08, .02, .1), S('pus', .15, -.14, .0, -.08), S('glowG', .1, .02, .08, -.14)],
    neck: [
      'body', [.86, -.06, 0],
      ...both([
        loft('toad', 'x', [[-.2, .16, -.2, .22], [.04, .19, -.17, .19], [.24, .19, -.07, .155], [.42, .24, .0, .14], [.56, .28, .08, .11]]),
      ]),
      ...[.06, .14, .22, .3].map(x => cut(.05, R('toad', .185 - x * .1, .012, x, .02 + x * .32, 0, 0, 1.57, .3))),
      ...pair(s => cut(.05, L('toad', .012, .012, [0, -.12, s * .1], [.4, .05, s * .07]))),
    ],
    head: [
      'neck', [.46, .19, 0],
      loft('toad', 'x', [[-.16, .11, -.1, .12], [-.04, .19, -.13, .19], [.1, .2, -.1, .19], [.2, .15, -.07, .15], [.3, .06, -.06, .1]]),
      ...lay('horn', [
        loft('horn2', 'x', [[.15, .135, -.075, .135], [.28, .1, -.075, .105], [.38, .02, -.1, .055], [.415, -.05, -.13, .014]]),
      ]),
      ...pair(s => [
        ...orb('toad', .13, .09, s * .165, .036), L('toad', .05, .03, [.0, .17, s * .12], [.2, .15, s * .13]),
        cut(.015, E('horn2', [.35, .025, s * .035], [.014, .012, .012])),
      ]),
      ...[0, 1, 2, 3, 4].map(i => cut(.03, L('toad', .008, .008, [.02 + i * .05, .2, -.1 + i % 2 * .05], [
        .0 + i * .05, .19, .1 - i % 2 * .04,
      ]))),
    ],
    jaw: [
      'head', [.1, -.1, 0],
      loft('toad', 'x', [[-.16, .03, -.05, .15], [.02, .03, -.07, .15], [.12, .03, -.06, .12], [.2, .02, -.045, .08]]),
      ...lay('horn', [loft('horn2', 'x', [[.08, .04, -.05, .115], [.2, .035, -.045, .08], [.27, .03, -.02, .03]])]),
    ],
    tail: ['body', [-1.05, -.16, 0], ...chain('toad', [[.1, .02, 0, .14], [-.12, -.03, 0, .09], [-.36, -.1, 0, .02]])],
    ...quad({
      f: [.56, -.22, .56], h: [-.66, -.22, .54], up: .24, lo: .38, r: .17, rh: .95, kf: .08, kh: -.06, ow: .16, m: 'toad', pillar: 1,
      foot: (fr, s, x, y, r) => [
        E('toad', [x + .02, y, 0], [r * 1.18, r * .56, r * 1.1]),
        ...[-1.5, -.5, .5, 1.5].map(i => L('horn2', .04, .012, [x + r * .95, y, i * r * .42], [x + r + .12, y - .055, i * r * .52])),
        ...[0, 1, 2, 3, 4].map(i => E('toad', [x + .06 + (i % 2) * .05, y + .12 + i * .05, (i - 2) * .05], [.045, .035, .045])),
      ],
    }),
  },
  (P, u) => {
    pace(P, u, 'walk', 2.6, .42, .5);
    const pre = u.a > 1.7 ? 1 : 0, f = kick(u.a, .6);
    P.body.y = -f * .16 + abs(sin(u.w * 2.6)) * .04 * u.mv;
    P.body.rx = sin(u.w * 2.6) * .045 * u.mv;
    P.neck.x = -f * .22;
    P.neck.rz = sin(u.t * .9) * .08 + f * .2;
    P.sac.s = 1 + sin(u.t * 5) * .14 + sin(u.t * 8.3) * .08 + pre * .35 - f * .5;
    P.sac.y = sin(u.t * 6) * .03;
    P.jaw.rz = -.1 - f * .4;
    P.body.rz = f * .05;
    alive(P, u, { breath: 1, k: 2 });
  },
  { h: 2.1, muzzle: [-.05, 1.75, 0], ...BEAST, relief: ['crease', .012] }
);
// Leech: sixteen seconds of hunger
// Super unit of the Mutants: something from the deepest shaft. It crawls on eight arms, strikes with two, and thinks into other heads
const deepLeg = i => {
  const a = i * .7854 + .39, c = ca(a), s = sa(a), k = 1 + hash(i + 3) * .12, n = `k${i}`;
  return [
    [
      n,
      [
        'body', [c * .5, -.2, s * .55], L('tent', .4, .32, [0, 0, 0], [c * .8 * k, .22, s * .8 * k]),
        S('tentb', .2, c * .5, -.1, s * .5, 1.4, .6, 1.4),
      ],
    ],
    [
      n + 'b',
      [
        n, [c * .8 * k, .22, s * .8 * k], L('tent', .32, .23, [0, 0, 0], [c * .72, -.62, s * .72]),
        ...suckers([0, 0, 0], [c * .72, -.62, s * .72], 4, .075, [-c * .2, -.2, -s * .2]),
      ],
    ],
    [
      n + 'c',
      [
        n + 'b', [c * .72, -.62, s * .72], L('tent', .23, .14, [0, 0, 0], [c * .55 - s * .1, -.36, s * .55 + c * .1]),
        L('tent', .14, .05, [c * .55 - s * .1, -.36, s * .55 + c * .1], [c * 1.05 - s * .42, -.4, s * 1.05 + c * .42]),
        ...suckers([0, 0, 0], [c * .55 - s * .1, -.36, s * .55 + c * .1], 4, .05, [-c * .1, -.15, -s * .1]),
      ],
    ],
  ];
};
const deepArm = s => {
  const n = s < 0 ? 'aL' : 'aR';
  return [
    [n + 1, ['trunk', [.15, .62, s * .55], S('tent', .36, 0, 0, 0), L('tent', .34, .27, [0, 0, 0], [.32, .5, s * .62])]],
    [
      n + 2,
      [
        n + 1, [.32, .5, s * .62], L('tent', .27, .21, [0, 0, 0], [.68, .22, s * .22]), S('glowV', .05, .3, .34, s * .1),
        S('glowV', .04, .5, .38, s * .15),
      ],
    ],
    [
      n + 3,
      [
        n + 2, [.68, .22, s * .22], L('tent', .21, .16, [0, 0, 0], [.66, -.36, -s * .06]),
        ...suckers([0, 0, 0], [.66, -.36, -s * .06], 5, .065, [-.08, -.15, 0]),
      ],
    ],
    [
      n + 4,
      [
        n + 3, [.66, -.36, -s * .06], L('tent', .16, .15, [0, 0, 0], [.42, -.42, -s * .12]),
        E('tentb', [.5, -.48, -s * .14], [.36, .13, .24], [0, 0, -.5]),
        ...suckers([.26, -.42, -s * .14], [.72, -.66, -s * .14], 3, .075, [-.03, -.1, 0]),
        ...[-1, 0, 1].map(j => L('bone', .06, .006, [.6 + (j ? 0 : .12), -.52, -s * .14 + j * .17], [
          .86 + (j ? 0 : .14), -.86, -s * .14 + j * .26,
        ])),
      ],
    ],
  ];
};
const barb = j => {
  const z = (j - 2.5) * .2, n = `f${j}`, l = 1.2 - Math.abs(j - 2.5) * .1;
  return [
    [n, ['head', [.62, -.24, z], L('tentb', .14, .1, [0, 0, 0], [.2, -.42 * l, z * .5])]],
    [n + 'b', [n, [.2, -.42 * l, z * .5], L('tentb', .1, .04, [0, 0, 0], [-.04 + (j % 2) * .16, -.5 * l, z * .4])]],
  ];
};
const suckers = (from, to, n, r, out) => Array.from({ length: n }, (_, i) => {
    const t = (i + .5) / n, p = from.map((v, j) => v + (to[j] - v) * t), q = r * (1 - t * .45);
    return [-1, 1].flatMap(z => {
      const c = [p[0] + out[0] * (1 - t * .4), p[1] + out[1] * (1 - t * .4), p[2] + out[2] + z * q * 1.1];
      return [E('tentb', c, [q, q * .8, q]), cut(q * .4, E('tentb', [c[0], c[1] - q * .7, c[2]], [q * .5, q * .7, q * .5]))];
    });
  })
  .flat()
  .map(s => ({ ...s, soft: 1 }));
def(
  'm_deep',
  {
    body: [
      '', [0, 1.05, 0],
      loft('tent', 'y', [
        [-.62, .5, -.6, .5], [-.45, .95, -1.05, .9], [-.1, 1.08, -1.16, 1.02], [.25, .95, -1.02, .92], [.55, .72, -.72, .68],
        [.8, .58, -.52, .52],
      ]),
      paint(.8, .3, E('tentb', [.35, -.45, 0], [.8, .3, .8])), patch([-.68, .5, 0], [.36, .2, .42]),
      ...ringOf(9, (a, i) => [
        E('tent', [ca(a) * .98, .22 + (i % 3) * .08, sa(a) * .94], [.2, .13, .2], [sa(a) * .6, 0, -ca(a) * .6]),
        ...(i % 2 ? lay('shell', [E('carapb', [-.1 + ca(a) * .86, .5, sa(a) * .8], [.2, .09, .2], [sa(a) * .7, 0, -ca(a) * .7])]) : []),
        cut(.07, chain('tent', [[ca(a + .35) * .82, .5, sa(a + .35) * .78, .02], [ca(a + .35) * 1.08, -.1, sa(a + .35) * 1.02, .02]])[0]),
      ]),
    ],
    trunk: [
      'body', [.05, .5, 0],
      loft('tent', 'y', [
        [-.15, .74, -.66, .66], [.2, .66, -.52, .6], [.55, .66, -.5, .58], [.9, .72, -.46, .6], [1.15, .6, -.34, .46], [1.35, .42, -.2, .34],
      ]),
      paint(.75, .2, E('tentb', [.55, .45, 0], [.3, .7, .4])), patch([-.42, .6, 0], [.2, .4, .3]),
      ...[0, 1, 2, 3].map(i => E('tent', [-.5 + i * .035, .1 + i * .28, 0], [.12, .1, .09])),
      ...pair(s => [
        ...[0, 1, 2, 3].map(i => cut(.05, chain('tent', [[.5, .2 + i * .17, s * .3, .016], [.12, .28 + i * .17, s * .6, .016]])[0])),
        ...[0, 1, 2].map(i => R('pink', .15, .03, .16 - i * .12, .72 + i * .13, s * .53, .4 * s, .5 * s, 0)),
        ...chain('bone', [[-.35, .75, s * .36, .1], [-.62, .94, s * .54, .06], [-.85, 1.25, s * .66, .012]]),
        ...chain('bone', [[-.45, .4, s * .34, .08], [-.74, .5, s * .52, .045], [-.95, .7, s * .62, .01]]),
      ]),
    ],
    head: [
      'trunk', [.24, 1.16, 0],
      // long skull with the brain pressing out at the back, eyes in deep sockets, a brow of folds
      loft('tent', 'x', [
        [-1.95, 1.5, .9, .24], [-1.75, 1.74, .6, .44], [-1.3, 1.72, .34, .58], [-.75, 1.42, .02, .66], [-.2, 1.08, -.26, .7],
        [.25, .86, -.36, .64], [.55, .62, -.36, .48], [.76, .3, -.3, .26],
      ]),
      ...pair(s => [
        ...[
          [-.1, 1.0, .2, .24], [-.42, 1.18, .22, .3], [-.8, 1.38, .22, .32], [-1.2, 1.55, .2, .3], [-1.55, 1.58, .16, .24],
          [-.62, 1.05, .46, .24], [-1.02, 1.22, .48, .26],
        ].flatMap(([x, y, z, q]) => [
          paint(.95, .1, E('brain', [x, y + .04, s * z], [q * 1.1, q * .7, q * .8])),
          E('brain', [x, y, s * z], [q, q * .66, q * .72], [0, 0, -.5]),
        ]),
        cut(.06, chain('tent', [[.1, 1.05, 0, .02], [-1.6, 1.8, 0, .02]])[0]),
        cut(.05, L('brain', .016, .016, [-.25, 1.2, s * .1], [-.3, .95, s * .56])),
        cut(.05, L('brain', .016, .016, [-.62, 1.42, s * .1], [-.8, 1.0, s * .66])),
        cut(.05, L('brain', .016, .016, [-1.0, 1.62, s * .1], [-1.25, 1.1, s * .62])),
        ...orb('tent', .5, .36, s * .46, .17, 'glowV'), ...orb('tent', .26, .72, s * .56, .1, 'glowV'),
        ...orb('tent', .6, .02, s * .38, .07, 'glowV'), L('tent', .16, .1, [.2, .66, s * .5], [.76, .5, s * .22]),
        E('tent', [.3, .02, s * .56], [.32, .13, .12]),
        ...[0, 1, 2].map(i => cut(.04, L('tent', .014, .014, [.0 - i * .13, -.02, s * (.6 + i * .03)], [
          -.06 - i * .13, .5, s * (.68 + i * .01),
        ]))),
        sail(
          'membrane', [-.4, .35, s * .6],
          [[-.4, .5, s * .62], [-1, 1.15, s * 1.4], [-1.25, .7, s * 1.3], [-1.45, .25, s * 1.05], [-.8, .05, s * .62]], .2
        ),
        ...[[-1, 1.16, 1.41], [-1.26, .7, 1.31], [-1.45, .25, 1.05]].map(([x, y, z], i) => L(
          'tent', .065 - i * .01, .02, [-.4, .42 - i * .1, s * .58], [x, y, s * z]
        )),
      ]),
    ],
    jaw: [
      'head', [.46, -.26, 0], E('tent', [.02, .0, 0], [.3, .24, .4]), cut(.05, E('tent', [.3, .0, 0], [.2, .13, .22])),
      paint(1, .06, E('pink', [.24, .0, 0], [.2, .18, .26])),
      ...ringOf(11, a => [L('bone', .032, .004, [.18 + abs(ca(a)) * .03, sa(a) * .15, ca(a) * .24], [.3, sa(a) * .05, ca(a) * .1])]),
    ],
    lL: [
      'head', [-.1, 1.0, -.26], ...chain('tent', [[0, -.06, 0, .08], [.12, .4, -.08, .045], [.34, .72, -.14, .032], [.62, .84, -.16, .02]]),
      S('glowV', .1, .68, .8, -.17),
    ],
    lR: [
      'head', [-.1, 1.0, .26], ...chain('tent', [[0, -.06, 0, .08], [.06, .46, .1, .045], [.24, .82, .2, .032], [.5, 1.02, .26, .02]]),
      S('glowV', .1, .56, .98, .28),
    ],
    ...Object.fromEntries([0, 1, 2, 3, 4, 5].flatMap(barb)), ...Object.fromEntries([-1, 1].flatMap(deepArm)),
    ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].flatMap(deepLeg)),
  },
  (P, u) => {
    const m = u.mv, w = u.w * 1.9, f = swing(u.a, .7), tw = q => sin(u.t * .9 + q) * .6 + sin(u.t * 1.47 + q * 2.1) * .4;
    for (let i = 0; i < 8; i++) {
      const a = i * .7854 + .39, c = ca(a), s = sa(a), q = w + i * 2.36,
        up = max0(ca(q)) * .4 * m + max0(tw(i * 1.7) - .55) * .5 * (1 - m), A = P[`k${i}`], K = P[`k${i}b`],
        D = P[`k${i}c`], b = tw(i * 2.3) * .09, e = up * .9 + b;
      A.rx = -s * up;
      A.rz = c * up;
      A.ry = sin(q) * .34 * s * m + tw(i) * .08;
      K.rx = s * e * .5;
      K.rz = -c * e * .5;
      K.ry = tw(i + 4) * .1;
      D.rx = -s * (b + up * .7);
      D.rz = c * (b + up * .7);
      D.ry = tw(i * 1.3 + 2) * .3 + sin(q - .8) * .25 * m;
    }
    for (const [n, s, o] of [['aL', -1, 0], ['aR', 1, 2.6]]) {
      const h = f * ((u.shots || 0) % 2 === (s > 0 ? 1 : 0) ? 1 : .35);
      P[n + 1].rz = tw(o) * .16 + .1 - h * .8;
      P[n + 1].rx = -s * .1 + tw(o + 1) * .08;
      P[n + 2].rz = tw(o + 2) * .22 - h * .35;
      P[n + 2].ry = s * (.1 + h * .3) + tw(o + 3) * .15;
      P[n + 3].rz = tw(o + 4) * .3 + h * .25;
      P[n + 3].ry = tw(o + 5) * .25;
      P[n + 4].rz = tw(o + 6) * .3 + h * .3;
    }
    for (let j = 0; j < 6; j++) {
      P[`f${j}`].rz = tw(j * 1.9) * .22 + u.talk * sin(u.t * 9 + j) * .2 + f * .3;
      P[`f${j}`].rx = tw(j * 2.7) * .14;
      P[`f${j}b`].rz = tw(j * 1.3 + 1) * .45;
      P[`f${j}b`].rx = tw(j * 3.1) * .25;
    }
    P.lL.rz = tw(7) * .16;
    P.lR.rz = tw(9) * .16;
    P.lL.rx = tw(8) * .12;
    P.lR.rx = tw(11) * .12;
    P.jaw.s = 1 + f * .25;
    P.body.y = sin(w * 2) * .05 * m + sin(u.t * .8) * .03;
    P.trunk.rz = -.04 - m * .08 - f * .16 + tw(3) * .04;
    P.trunk.rx = tw(5) * .05;
    P.head.rz = .05 + m * .08 + f * .12;
    alive(P, u, { breath: .8, k: 3 });
  },
  { h: 4.2, muzzle: [1.6, 1, 0], fine: .66, melt: .75, relief: ['crease', .02] }
);
def(
  'm_brood',
  {
    body: [
      '', [0, .16, 0], loft('leech', 'x', [[-.22, .08, -.08, .1], [-.05, .115, -.11, .14], [.12, .11, -.11, .13], [.24, .08, -.09, .09]]),
      ...[-.16, -.08, 0, .08, .16].map(x => cut(.02, R('leech', .125, .008, x, 0, 0, 0, 1.57))), patch([-.02, .11, 0], [.14, .04, .08]),
      paint(.7, .05, E('pink', [0, -.1, 0], [.2, .04, .08])),
    ],
    head: [
      'body', [.17, 0, 0],
      loft('leech', 'x', [
        [-.08, .1, -.1, .12], [.06, .1, -.1, .115], [.16, .115, -.115, .125], [.22, .125, -.125, .135], [.245, .1, -.1, .11],
      ]),
      ...[.02, .1].map(x => cut(.02, R('leech', .11, .007, x, 0, 0, 0, 1.57))), cut(.03, E('leech', [.27, 0, 0], [.1, .08, .085])),
      paint(1, .03, E('pink', [.24, 0, 0], [.08, .085, .09])),
      ...ringOf(9, a => [L('bone', .013, .003, [.215, sa(a) * .075, ca(a) * .08], [.25, sa(a) * .025, ca(a) * .025])]),
    ],
    tail: [
      'body', [-.17, 0, 0], ...chain('leech', [[.05, 0, 0, .1], [-.14, -.02, 0, .08], [-.3, -.05, 0, .03]]),
      ...[-.05, -.13, -.2].map(x => cut(.02, R('leech', .095 + x * .15, .006, x, -.02, 0, 0, 1.57))), S('glowG', .03, -.1, .07, .04),
    ],
  },
  (P, u) => {
    const p = u.w * 7;
    P.body.y = abs(sin(p)) * .16 * u.mv;
    P.head.rz = (-.5 * abs(sin(p)) + .1) * u.mv - swing(u.a, .3) * .6;
    P.tail.rz = .5 * abs(sin(p)) * u.mv;
    alive(P, u, { breath: 4 });
  },
  { h: .45, melt: .5 }
);
def(
  'm_pod',
  {
    base: [
      '', [0, 0, 0],
      ...ringOf(6, (a, i) => [L('sinew', .09, .02, [ca(a) * .2, .16, sa(a) * .2], [ca(a + .3) * (.6 + (i % 2) * .12), 0, sa(a + .3) * .6])]),
    ],
    sac: [
      'base', [0, .34, 0], S('skin', .36, 0, .06, 0, 1, 1.35, 1), S('pus', .2, .2, .12, .1, 1, 1.3, 1),
      S('pus', .17, -.14, .2, -.2, 1, 1.2, 1),
      ...ringOf(5, a => [
        L('sinew', .075, .05, [ca(a) * .34, -.24, sa(a) * .34], [ca(a) * .36, .14, sa(a) * .36]),
        L('sinew', .05, .025, [ca(a) * .36, .14, sa(a) * .36], [ca(a) * .08, .58, sa(a) * .08]),
      ]),
      S('glowG', .1, .2, .2, .14), S('glowG', .07, .22, 0, -.14),
    ],
  },
  (P, u) => {
    const b = sin(u.t * 3.1) * .5 + sin(u.t * 6.2) * .3;
    P.sac.s = 1 + b * .06;
    P.sac.rx = nz(u.t, 3) * .16;
    P.sac.rz = nz(u.t, 8) * .16;
  },
  { h: 1 }
);

// =============================== SURVIVORS ===============================
// People, and whatever they found: robot steel, mutant bone, planks, rope. No two pieces were made for each other.
const ss = (v, a, b) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const bags = (n, f) => Array.from({ length: n }, (_, i) => { const [x, y, z] = f(i); return S('cloth', .1, x, y, z, 1.25, .62, .95); });
const skull = (eye = 'coal') => [
  S('bone', .15, 0, .06, 0, 1.1, .95, .9), L('bone', .1, .06, [.06, 0, 0], [.3, -.07, 0]),
  ...pair(s => [
    S(eye, .042, .1, .07, s * .085, .8, 1, .7), L('bone', .04, .008, [-.02, .14, s * .1], [-.1, .38, s * .24]),
    ...[.14, .2, .26].map(x => L('bone', .014, .003, [x, -.05, s * .05], [x + .01, -.14, s * .05])),
  ]),
  S('coal', .02, .3, -.05, 0),
];
// People first: faces, jackets, work boots (people.js). The parts are tied, strapped and screwed on top, and none of them matches
const PERSON = { people: true, flesh: true, body: 'person', fine: .72, melt: .65, zone: { head: .5, hand: .62 }, hy: .47 };
const strap = (y, z0, z1, r = .016) => L('leather', r, r, [.125, y, z0], [-.1, y + .12, z1]);
const plank = (m, w, h, x, y, z, rx = 0, ry = 0, rz = 0) => [
  B(m, .025, h, w, x, y, z, rx, ry, rz),
  ...[-1, 1].flatMap(a => [-1, 1].map(b => S('iron', .012, x + .014, y + a * h * .38, z + b * w * .36))),
];
const laces = [-.15, -.19].map(y => R('rope', .055, .007, -.004, y, 0, 1.57)),
  person = o => ({
    leg: thigh(o.legs || 'denim', { patch: 'cloth', ...o }), shin: [...shin(o.legs || 'denim', o), ...(o.laces === 0 ? [] : laces)],
    hip: [...hips(o.legs || 'denim', o), R('leather', .128, .015, 0, .055, 0, 1.57, 0, 0), B('iron', .02, .035, .04, .108, .055, 0)],
  });
const goggles = (y = .15, m = 'glowO') => [
  R('leather', .094, .009, -.012, y, 0, 1.5),
  ...pair(s => [C('iron', .025, .025, .026, .076, y + .002, s * .034, 0, 0, 1.4), S(m, .019, .088, y + .003, s * .034, .5, 1, 1)]),
];
const cape = (m, pts) => loft(m, 'y', pts); // cloth that hangs down the back
// One trade, several people: everybody has their own face, hair and coat
const mechanic = (id, look, coat, hat) => biped(id, {
  k: 1.02, wide: .092, ...person({ f: look.f }),
  torso: [
    ...jacket(coat, look), ...collar(coat), B('scarf', .012, .1, .1, .14, .27, .085), strap(.12, .12, -.12),
    loft('canvas', 'y', [[.1, -.1, -.26, .1, 3], [.2, -.1, -.31, .14, 3], [.33, -.1, -.3, .14, 3], [.4, -.12, -.24, .11, 3]]),
    R('rope', .115, .012, -.21, .24, 0, 0, 1.57, 0), T('gun', [.16, .14], [.2, .18], .16, -.25, .47, .03, .2, .3, .1),
    ...pair(s => S('coal', .02, -.18, .47, .03 + s * .04)), L('blade', .03, .02, [-.3, .2, .14], [-.34, .62, .2]),
    L('wood', .02, .02, [-.22, .05, -.16], [-.28, .72, -.2]),
  ],
  head: [...head(look), ...hat],
  armL: sleeve(coat, -1, [.0, -.18, -.035], [.2, -.2, .02], { hand: 'glove' }),
  armR: [
    ...sleeve(coat, 1, [-.01, -.15, .03], [.08, -.16, .02], { bare: 1 }), R('rope', .05, .012, .07, -.155, .02, 0, 1.57),
    L('gun', .045, .036, [.09, -.155, .015], [.27, -.14, 0]), S('char', .042, .27, -.14, 0),
    L('plate', .034, .026, [.27, -.14, 0], [.43, -.08, 0]), ...pair(s => [spike(.03, [.43, -.08, s * .03], [.61, -.06, s * .02])]),
    L('rope', .01, .01, [0, .05, .05], [.3, -.1, .04]),
  ],
  anim: (P, u) => {
    if (u.wk) {
      P.armR.rz = -.2 + sin(u.t * 9) * .7;
      P.armL.rz = -.3;
      P.torso.rz = -.25 + sin(u.t * 9) * .1;
    }
    P.armR.rz += swing(u.a, .4) * 1.2;
  },
  opt: { h: 1.3, ...PERSON },
});
const beanie = m => [
  loft(m, 'y', [[.118, .072, -.115, .078], [.15, .078, -.118, .082], [.19, .055, -.1, .068], [.215, .01, -.055, .03]]),
  R(m, .083, .014, -.018, .13, 0, 1.5),
];
mechanic('s_worker', { hair: 'chest', beard: 1, nose: 1.05, jaw: 1.05, b: 1.04 }, 'olive', [...beanie('wool'), ...goggles(.158)]);
mechanic('s_worker_b', { f: 1, hair: 'redhair', cut: 'bun', jaw: .84, nose: .8, brow: .5, lips: 1.2, b: .93 }, 'canvas', goggles(.155));
const rifle = [
  B('wood', .3, .07, .042, .1, -.16, 0, 0, 0, .12), B('gun', .28, .07, .05, .36, -.155, 0),
  L('iron', .026, .024, [.48, -.14, 0], [.92, -.12, 0]), L('char', .018, .018, [.46, -.185, 0], [.8, -.17, 0]),
  ...[.44, .6, .74].map(x => R('rope', .036, .01, x, -.145, 0, 0, 1.57)), C('rust', .042, .042, .11, .36, -.23, 0),
  B('gun', .12, .03, .03, .36, -.095, 0), S('glowO', .016, .43, -.095, 0), spike(.018, [.86, -.16, 0], [1.08, -.15, 0]),
];
const scavenger = (id, look, coat, hat) => biped(id, {
  k: 1.06, wide: .092, ...person(look), shin: [...shin('denim', look), ...laces, ...plank('rust', .1, .13, .068, -.08, 0, 0, 0, .05)],
  hip: [
    ...person(look).hip, ...[-.1, .02, .12].map(z => X('leather', [.112 - abs(z) * .3, -.005, z], [.012, .03, .02], .01)),
    ...pair(s => X('leather', [-.06, -.02, s * .14], [.035, .04, .012], .012)),
  ],
  torso: [
    ...jacket(coat, look), ...collar(coat, .08, .028), ...plank('plate', .2, .19, .152, .27, .01, 0, 0, .06),
    L('rope', .012, .012, [.155, .36, .09], [-.06, .42, .12]), L('rope', .012, .012, [.155, .36, -.09], [-.06, .42, -.12]),
    L('rope', .012, .012, [.155, .19, .09], [-.09, .12, .13]), B('scarf', .012, .09, .11, .172, .28, .01, 0, 0, .06),
    loft(
      'cloth', 'y', [[-.18, .055, -.055, .055], [-.17, .066, -.066, .066], [.17, .066, -.066, .066], [.18, .055, -.055, .055]],
      [-.17, .36, 0], [1.57, 0, 0]
    ),
    ...pair(s => R('rope', .07, .009, -.17, .36, s * .1)),
  ],
  head: [...head(look), ...hat],
  armL: [
    ...sleeve(coat, -1, [.06, -.19, -.02], [.28, -.185, .15], { b: 1.02 }), T('plate', [.17, .13], [.1, .13], .1, .0, .055, -.02, -.15),
    R('rope', .078, .009, 0, -.03, 0, 1.2),
  ],
  armR: [...sleeve(coat, 1, [-.05, -.19, .04], [.16, -.2, .01], { b: 1.02 }), ...rifle],
  anim: (P, u) => {
    const f = kick(u.a, .18);
    P.armR.rz *= .3;
    P.armL.rz *= .3;
    P.armR.x = -f * .1;
    P.armR.rz += f * .15;
    P.torso.rz += f * .08;
    if (u.a > 1.2 && u.mv < .3) { P.armR.rz -= .35; P.armL.rz -= .3; }
  },
  opt: { muzzle: [1, .78, .25], h: 1.4, ...PERSON },
});
const bandana = [
  loft('scarf', 'y', [[.108, .076, -.114, .08], [.128, .083, -.118, .084], [.15, .077, -.117, .081], [.156, .06, -.1, .07]]),
  ...chain('scarf', [[-.1, .13, .015, .018], [-.15, .1, .03, .016], [-.19, .03, .04, .008]]),
  ...chain('scarf', [[-.1, .13, .01, .016], [-.14, .07, -.01, .014], [-.16, .0, .0, .007]]),
];
scavenger('s_gun', { hair: 'coalhair', beard: 1, nose: 1.05, jaw: 1.04 }, 'wool', bandana);
scavenger(
  's_gun_b', { f: 1, hair: 'chest', cut: 'braid', jaw: .84, nose: .8, brow: .55, lips: 1.25, b: .95 }, 'olive',
  [loft('scarf', 'y', [[-.1, .055, -.1, .078], [-.075, .07, -.108, .086], [-.04, .06, -.1, .076], [-.022, .04, -.085, .062]])]
);
scavenger('s_gun_c', { hair: 'greyhair', cut: 'ring', beard: 2, old: 1, nose: 1.12, b: 1.08 }, 'canvas', [
  loft('denim', 'y', [[.12, .076, -.115, .08], [.16, .07, -.115, .08], [.195, .04, -.09, .06], [.205, .0, -.05, .025]]),
  loft('denim', 'x', [[.05, .128, .118, .06], [.1, .13, .121, .055], [.135, .122, .116, .03]]),
]);
// Big people in welding aprons. The frame around their legs once carried an Automaton
const brace = [
    ...thigh('denim', { b: 1.28, l: 1.3 }),
    ...pair(s => [
      L('gun', .024, .024, [-.02, .02, s * .115], [-.02, -.33, s * .105]), R('leather', .098, .012, 0, -.07 - (s > 0 ? .14 : 0), 0, 1.57),
      S('char', .04, -.02, -.33, s * .105),
    ]),
  ],
  braceB = [
    ...shin('denim', { b: 1.28, l: 1.3 }), ...pair(s => [L('plate', .02, .02, [-.02, 0, s * .105], [.0, -.3, s * .085])]),
    R('leather', .085, .012, 0, -.14, 0, 1.57),
  ];
const boiler = (id, look, coat, skinny) => biped(id, {
  k: 1.32, wide: .098, aw: .29, ay: .36, pace: 5.4, hy: .455, leg: brace, shin: braceB,
  hip: [
    ...hips('denim', { b: 1.32 }), X('leather', [.15, -.13, 0], [.004, .17, .15], .01, [0, 0, .06]),
    R('leather', .17, .018, 0, .065, 0, 1.57),
  ],
  torso: [
    ...put(jacket(coat, { plain: 1, f: look.f, b: look.f ? 1 : 1.06 }), 0, 0, 0, 1.24),
    X('leather', [.178, .24, 0], [.004, .18, .12], .012, [0, 0, .03]),
    ...pair(s => [
      L('leather', .018, .018, [.175, .42, s * .1], [-.1, .5, s * .13]), C(s > 0 ? 'rust' : 'plate', .1, .1, .46, -.26, .28, s * .115),
      S(s > 0 ? 'rust' : 'plate', .1, -.26, .51, s * .115, 1, .7, 1), C('iron', .03, .04, .08, -.26, .6, s * .115),
      R('rope', .105, .012, -.26, .18, s * .115, 1.57), R('rope', .105, .012, -.26, .4, s * .115, 1.57),
    ]),
    L('char', .022, .022, [-.26, .62, .115], [.08, .44, .3]), B('scarf', .014, .11, .13, .2, .33, -.05),
  ],
  head: [...head(look), ...put(goggles(.092), .012, 0, 0, 1.22), T('iron', [.05, .2], [.06, .2], .16, .075, .22, 0, 0, 0, -.9)],
  armL: [
    ...arm('human', -1, [.02, -.25, -.05], [.22, -.33, .03], { b: skinny, hand: 'glove' }),
    ...place(skull(), .01, .08, -.03, .48, 0, 1.25, -.25), L('leather', .062, .06, [.12, -.29, -.01], [.2, -.325, .02]),
  ],
  armR: [
    ...arm('human', 1, [-.04, -.25, .05], [.16, -.33, .01], { b: skinny, hand: 'glove' }),
    T('plate', [.2, .19], [.13, .2], .12, 0, .085, 0), C('gun', .06, .055, .5, .42, -.36, 0, 0, 0, 1.57),
    L('iron', .04, .036, [.62, -.36, 0], [.84, -.36, 0]), C('rust', .075, .05, .1, .86, -.36, 0, 0, 0, -1.57),
    S('glowO', .035, .92, -.36, 0), L('char', .022, .022, [.1, -.08, .16], [.3, -.32, .05]), R('rope', .065, .012, .36, -.36, 0, 0, 1.57),
    R('rope', .065, .012, .52, -.36, 0, 0, 1.57),
  ],
  anim: (P, u) => {
    const f = u.fire || 0;
    P.armR.rz = P.armR.rz * .4 * (1 - f) + f * (.1 + sin(u.t * 19) * .025);
    P.torso.ry += sin(u.t * 2.7) * .26 * f;
    P.torso.rz += f * (.06 + sin(u.t * 23) * .012);
    P.armL.rz += f * .7;
  },
  opt: { h: 1.8, muzzle: [1.2, .75, .38], nozzle: ['armR', .94, -.36, 0], ...PERSON },
});
boiler('s_burn', { hair: 'greyhair', cut: 'hawk', beard: 1, jaw: 1.16, brow: 1.25, nose: 1.1, k: 1.18 }, 'cloth', 1.42);
boiler('s_burn_b', { f: 1, hair: 'platin', cut: 'hawk', jaw: .94, brow: .8, nose: .85, lips: 1.15, k: 1.13 }, 'olive', 1.22);
scavenger(
  's_gun_d', { f: 1, hair: 'coalhair', cut: 'bun', jaw: .82, nose: .78, brow: .5, lips: 1.2, b: .94 }, 'cloth',
  [
    loft('scarf', 'y', [
      [.112, .074, -.112, .078], [.135, .08, -.116, .082], [.17, .074, -.113, .077], [.205, .045, -.085, .055], [.22, .0, -.045, .02],
    ]),
    ...chain('scarf', [[-.1, .13, .0, .02], [-.15, .06, .0, .016], [-.17, -.04, .01, .006]]),
  ]
);
const wideHat = [
  loft('leather', 'y', [
    [.125, .1, -.13, .115, 2.1], [.135, .165, -.19, .175, 2.1], [.14, .16, -.185, .17, 2.1], [.142, .08, -.115, .082],
    [.19, .066, -.105, .07, 2.4], [.225, .04, -.085, .052, 2.4], [.23, .0, -.05, .03],
  ]),
  R('scarf', .088, .01, -.02, .155, 0, 1.55), L('bone', .012, .003, [-.06, .18, .08], [-.12, .3, .12]),
];
const handler = (id, look, hat) => biped(id, {
  k: 1.05, wide: .088, ...person({ legs: 'leather', f: look.f, b: look.f ? .97 : 1.03 }),
  hip: [
    ...hips('leather'), R('rope', .13, .014, 0, .055, 0, 1.57),
    cape('olive', [[-.33, -.07, -.2, .2, 2.6], [-.2, -.06, -.16, .175, 2.6], [-.05, -.05, -.12, .155, 2.5], [.04, -.04, -.1, .14, 2.4]]),
    X('cloth', [.075, .0, .12], [.02, .04, .02], .012), L('bone', .012, .008, [.12, .04, -.1], [.14, -.08, -.12]),
  ],
  torso: [
    ...jacket('olive', look), R('fur', .088, .045, -.02, .405, 0, 1.45), strap(.1, -.13, .13), B('scarf', .012, .08, .1, .14, .29, -.055),
    ...[-.05, 0, .05].map(z => L('bone', .012, .004, [.13, .36 - abs(z), z], [.165, .28 - abs(z), z])),
    ...[-.08, .08].map(z => R('rope', .1, .014, -.17, .22, z, .3, 1.57)), L('wood', .018, .018, [-.19, .02, .15], [-.24, .72, .18]),
  ],
  head: [...head(look), ...hat],
  armL: [
    ...sleeve('olive', -1, [.05, -.19, -.02], [.25, -.195, .13], { b: look.f ? .93 : 1.02, hand: 'glove' }),
    T('leather', [.11, .09], [.1, .08], .09, .16, -.17, .06, 0, -.6, -.1),
  ],
  armR: [
    ...sleeve('olive', 1, [-.04, -.19, .04], [.16, -.2, .01], { b: look.f ? .93 : 1.02, hand: 'glove' }),
    B('wood', .34, .05, .042, .14, -.17, 0), C('gun', .075, .06, .34, .46, -.14, 0, 0, 0, -1.57),
    R('iron', .078, .012, .62, -.14, 0, 0, 1.57), S('rope', .066, .6, -.14, 0),
    ...[.34, .5].map(x => R('rope', .075, .01, x, -.14, 0, 0, 1.57)), C('rust', .03, .03, .2, .3, -.08, 0, 0, 0, 1.57),
  ],
  anim: (P, u) => {
    const f = kick(u.a, .25);
    P.armR.rz *= .3;
    P.armL.rz *= .3;
    P.armR.rz += f * .3;
    P.armR.x = -f * .1;
    P.torso.rz += f * .1;
    if (u.a > 1.4 && u.mv < .3) { P.armR.rz -= .45; P.armL.rz -= .35; }
  },
  opt: { h: 1.45, muzzle: [.9, .75, .24], ...PERSON },
});
handler('s_catch', { f: 1, hair: 'chest', cut: 'long', jaw: .86, nose: .82, brow: .6, lips: 1.15, b: .96 }, wideHat);
handler('s_catch_b', { hair: 'chest', cut: 'long', beard: 1, jaw: 1.02, nose: 1, b: 1.02 }, wideHat);
// Somebody who only stands there: a sculpted person as one solid shape, for towers and cockpits
const statue = (l, x, y, z, k = 1, ry = 0) => ({
  statue: 1, m: 'human',
  g: {
    make: () => skinned([{ n: 'a', parent: -1, p: [0, 0, 0], shapes: l }], getDetail(), MAT, bake, { ...PERSON, diag: 1.5 }),
    ops: [at(x, y, z, 0, ry, 0, k, k, k)],
  },
});
const man = (x, y, z, k = 1, ry = 0, coat = 'wool', look = {}) => statue(
  [
    ...jacket(coat), ...collar(coat), ...put(head(look), .02, .47, 0),
    ...[-1, 1].flatMap(s => put(sleeve(coat, s, [.02, -.2, s * .02], [.2, -.16, -s * .06]), 0, .32, s * .215)),
  ],
  x, y, z, k, ry
);
// Dog: one leg, the jaw and an eye are steel
const dogLegs = quad({
  f: [.24, -.04, .11], h: [-.26, -.02, .1], up: .19, lo: .28, r: .048, rh: 1.1, kf: -.05, kh: .1, m: 'dog', m2: 'dog',
  foot: paw(4, .008, .025),
});
dogLegs.hr = [
  'body', [-.26, -.02, .1], S('char', .075, 0, 0, 0), L('gun', .05, .04, [0, 0, 0], [.1, -.19, .03]),
  T('plate', [.06, .06], [.12, .08], .16, .06, -.08, .05), S('char', .045, .1, -.19, .03),
];
dogLegs.hrd = ['hr', [.1, -.19, .03], L('gun', .035, .025, [0, 0, 0], [-.12, -.24, 0]), spike(.03, [-.12, -.22, 0], [.06, -.3, 0])];
def(
  's_hound',
  {
    body: [
      '', [0, .5, 0],
      loft('dog', 'x', [
        [-.45, .08, -.04, .05], [-.38, .15, -.13, .115], [-.2, .15, -.075, .1], [-.02, .165, -.14, .13], [.16, .195, -.235, .145],
        [.3, .18, -.2, .12], [.39, .1, -.06, .07],
      ]),
      ...both([
        loft(
          'dog', 'x', [[-.1, .09, -.12, .1], [.06, .13, -.14, .115], [.2, .1, -.1, .09], [.3, .06, -.06, .06]], [.27, .06, 0], [0, 0, .8]
        ),
      ]),
      paint(.7, .1, E('dogb', [.12, -.2, 0], [.32, .08, .11])), ...ribs('dog', [.17, .08, -.01], .1, -.02, -.16, .13, .018),
      ...bristles(
        'dog', 9, i => [[.34 - i * .06, .19 - i * .004, (i % 3 - 1) * .03], [.24 - i * .06, .27 - i * .004, (i % 3 - 1) * .04]], .012
      ),
      B('team', .22, .03, .3, .02, .2, 0), B('gun', .18, .08, .1, -.02, .25, 0), L('char', .01, .005, [-.08, .28, .03], [-.14, .5, .04]),
      S('glowO', .02, -.14, .51, .04), ...pair(s => [L('rope', .014, .014, [.02, .2, s * .12], [.04, -.12, s * .14])]),
    ],
    neck: [
      'body', [.33, .1, 0], both(L('dog', .1, .085, [.02, .02, 0], [.16, .17, 0])), R('gun', .125, .03, .05, .05, 0, 0, 1.2, 0),
      ...ringOf(6, a => [
        spike(.022, [.05 + ca(a) * .04, .05 + ca(a) * .12, sa(a) * .12], [.08 + ca(a) * .06, .05 + ca(a) * .22, sa(a) * .22]),
      ]),
    ],
    head: [
      'neck', [.19, .19, 0],
      loft('dog', 'x', [
        [-.12, .06, -.09, .07], [-.03, .11, -.1, .1], [.05, .105, -.09, .098], [.11, .06, -.08, .075], [.18, .025, -.075, .05],
        [.26, .0, -.07, .045], [.305, -.02, -.055, .026],
      ]),
      paint(.95, .02, E('coal', [.305, -.02, 0], [.025, .025, .03])), paint(.6, .05, E('dogb', [.2, -.08, 0], [.1, .04, .06])),
      cut(.012, L('dog', .005, .005, [.3, -.058, -.02], [.13, -.055, -.065])),
      cut(.012, L('dog', .005, .005, [.3, -.058, .02], [.13, -.055, .065])), ...orb('dog', .1, .045, -.07, .02, 'eyew'),
      { ...S('iris', .013, .108, .045, -.082), hard: 1 }, ...optic(.022, .1, .05, .068, 'glowR'),
      T('plate', [.12, .03], [.08, .02], .1, .05, .05, .1, .1),
      ...pair(s => [
        loft(
          'dog', 'y', [[-.02, .035, -.03, .02], [.05, .045, -.035, .035], [.12, .03, -.022, .026], [.18, .004, -.005, .005]],
          [-.03, .07, s * .062], [s * .35, s * .9, .25]
        ),
        cut(.016, E('dog', [-.03, .13, s * .09], [.02, .05, .016], [s * .35, s * .9, .25])),
      ]),
    ],
    jaw: [
      'head', [.07, -.08, 0], T('gun', [.2, .08], [.22, .1], .04, .1, -.01, 0),
      ...pair(s => [.08, .14, .2].map(x => spike(.014, [x, .01, s * .04], [x + .01, .08, s * .04]))),
    ],
    tail: [
      'body', [-.42, .08, 0], ...chain('dog', [[.04, -.01, 0, .045], [-.12, -.02, 0, .034], [-.24, .06, 0, .03], [-.34, .19, 0, .008]]),
    ],
    ...dogLegs,
  },
  (P, u) => {
    const p = u.w * 5;
    pace(P, u, 'gallop', 5, .8, .85);
    P.body.rz = sin(p + .5) * .13 * u.mv;
    P.body.y = abs(sin(p * .5)) * .1 * u.mv;
    P.neck.rz = .1 - u.mv * .3 - swing(u.a, .3) * .5;
    P.jaw.rz = -.12 - (u.a < .5 ? abs(sin(u.a * 14)) * .6 : abs(sin(u.t * 6)) * .16);
    P.tail.ry = sin(u.t * 7) * .4;
    alive(P, u, { breath: 2.6 });
  },
  { h: 1, flesh: true, ...BEAST, relief: ['tuft', .005] }
);
// The other hound: a patrol machine with new manners
def(
  's_hound_r',
  {
    body: [
      '', [0, .5, 0], T('gun', [.62, .2], [.5, .14], .16, 0, .02, 0), T('plate', [.44, .22], [.3, .1], .08, .04, .13, 0),
      B('cloth', .2, .03, .24, .02, .175, 0), B('team', .14, .012, .2, .02, .195, 0),
      ...pair(s => [L('rope', .013, .013, [.02, .18, s * .11], [.02, -.08, s * .1]), hose(.012, [-.2, .06, s * .09], [.2, .06, s * .1])]),
      L('char', .009, .004, [-.16, .16, .03], [-.24, .4, .04]),
    ],
    neck: [
      'body', [.3, .06, 0], L('gun', .06, .05, [0, 0, 0], [.13, .13, 0]), R('leather', .075, .02, .06, .07, 0, 0, 1.2, 0),
      S('iron', .022, .1, .02, 0),
    ],
    head: [
      'neck', [.17, .16, 0], T('gun', [.24, .14], [.16, .1], .12, .05, .02, 0),
      T('plate', [.14, .1], [.08, .06], .16, .17, -.01, 0, 0, 0, -1.4),
      ...pair(s => [S('glowO', .02, .14, .05, s * .05, .7, 1, 1), T('plate', [.05, .02], [.02, .01], .12, -.02, .13, s * .055, s * .2)]),
    ],
    jaw: [
      'head', [.08, -.05, 0], T('char', [.18, .08], [.16, .07], .03, .06, 0, 0),
      ...pair(s => [.04, .09, .13].map(x => spike(.011, [x, .01, s * .034], [x, .055, s * .034]))),
    ],
    tail: ['body', [-.32, .06, 0], L('char', .02, .008, [0, 0, 0], [-.28, .14, 0])],
    ...Object.fromEntries(Object.entries(quad({
      f: [.22, -.02, .11], h: [-.24, -.02, .11], up: .2, lo: .27, r: .03, rh: 1, kf: -.06, kh: .1, m: 'gun', m2: 'plate',
      foot: (fr, s, x, y, r) => [spike(.022, [x, y + .03, 0], [x + .09, y - .02, 0])],
    }))),
  },
  (P, u) => {
    const p = u.w * 5;
    pace(P, u, 'gallop', 5, .8, .85);
    P.body.rz = sin(p + .5) * .1 * u.mv;
    P.body.y = abs(sin(p * .5)) * .1 * u.mv;
    P.neck.rz = .1 - u.mv * .25 - swing(u.a, .3) * .5;
    P.head.ry = (1 - u.mv) * twitch(u.t, 3, 1.3) * .6;
    P.jaw.rz = -.08 - (u.a < .5 ? abs(sin(u.a * 14)) * .6 : 0);
    P.tail.ry = Math.sign(sin(u.t * 9)) * .3;
  },
  { h: 1 }
);
// Warbeast: a tamed bear. The hump is a missile battery, one arm and half the face are steel
const bearLegs = quad({
  f: [.44, -.12, .32], h: [-.46, -.14, .3], up: .32, lo: .42, r: .125, rh: 1.05, kf: -.04, kh: .08, m: 'bear', m2: 'bear',
  foot: paw(5, .02, .09),
});
bearLegs.fr = [
  'body', [.44, -.12, .34], S('char', .17, 0, 0, 0), T('plate', [.22, .16], [.34, .26], .32, .0, .02, .06),
  L('gun', .11, .08, [0, 0, 0], [-.04, -.32, .03]), S('char', .1, -.04, -.32, .03),
  ...pair(s => [L('blade', .025, .025, [.06, -.02, s * .05], [.02, -.32, .03 + s * .05])]),
];
bearLegs.frd = [
  'fr', [-.04, -.32, .03], L('gun', .085, .07, [0, 0, 0], [.03, -.36, 0]), T('plate', [.1, .14], [.18, .18], .26, .03, -.16, 0),
  ...[-1, 0, 1].map(i => spike(.045, [.06, -.37, i * .07], [.3, -.42, i * .09])),
];
def(
  's_beast',
  {
    body: [
      '', [0, .86, 0],
      loft('bear', 'x', [
        [-.86, .1, -.2, .12], [-.76, .32, -.4, .34], [-.5, .46, -.46, .47], [-.15, .45, -.44, .48], [.15, .52, -.42, .46],
        [.4, .56, -.42, .42], [.6, .42, -.34, .34], [.76, .24, -.2, .22],
      ]),
      both(loft('bear', 'x', [[.34, .4, -.3, .32], [.62, .36, -.26, .29], [.88, .28, -.18, .23], [1.02, .18, -.08, .14]])),
      ...pair(s => [
        cut(.08, chain('bear', [[.22, .2, s * .47, .018], [.18, -.3, s * .44, .018]])[0]),
        ...Array.from({ length: 9 }, (_, i) => L(
          'bear', .07, .012, [.6 - i * .14, -.2 - (i % 2) * .05, s * .3], [.54 - i * .14, -.46 - (i % 3) * .03, s * .24]
        )),
      ]),
      paint(.6, .15, E('bearb', [.1, -.42, 0], [.7, .12, .3])), T('gun', [.8, .76], [.6, .56], .14, -.02, .46, 0),
      B('team', .5, .02, .5, -.02, .54, 0),
      ...pair(s => [
        T('plate', [.7, .05], [.5, .04], .34, -.02, .3, s * .46, s * .3), L('rope', .03, .03, [.12, .42, s * .4], [.14, -.36, s * .3]),
        L('rope', .03, .03, [-.3, .42, s * .4], [-.28, -.34, s * .3]),
      ]),
      hose(.035, [-.5, .4, .1], [-.8, .0, .16]), S('glowG', .05, -.5, .2, -.38),
    ],
    rack: [
      'body', [-.04, .66, 0], C('char', .16, .2, .16, 0, -.04, 0, 0, 0, 0, 8), ...pair(s => pod(.02, .12, s * .24, 2, 3, 1.35, 'gun', .16)),
      T('plate', [.34, .1], [.2, .08], .22, -.02, .2, 0), S('glowO', .035, .1, .3, 0),
    ],
    neck: ['body', [.62, .12, 0], both(L('bear', .25, .2, [0, 0, 0], [.22, .02, 0])), R('gun', .27, .04, .08, .01, 0, 0, 1.57, 0)],
    head: [
      'neck', [.3, .04, 0],
      loft('bear', 'x', [
        [-.2, .17, -.16, .18], [-.06, .24, -.19, .24], [.08, .22, -.17, .22], [.17, .1, -.15, .15], [.28, .035, -.15, .105],
        [.38, .01, -.14, .09], [.435, -.04, -.11, .05],
      ]),
      paint(.95, .03, E('coal', [.43, -.03, 0], [.045, .04, .055])), paint(.7, .08, E('bearb', [.32, -.08, 0], [.13, .08, .1])),
      cut(.02, L('bear', .008, .008, [.42, -.115, -.04], [.18, -.11, -.13])),
      ...pair(s => cut(.015, E('bear', [.445, -.035, s * .025], [.02, .014, .014]))), ...orb('bear', .18, .1, -.125, .026, 'eyew'),
      { ...S('iris', .018, .19, .1, -.14), hard: 1 }, T('plate', [.26, .05], [.18, .04], .26, .1, .06, .17, .15),
      ...optic(.045, .22, .09, .13, 'glowR'),
      ...pair(s => [
        E('bear', [-.07, .23, s * .16], [.04, .085, .08], [s * .3, s * .5, 0]),
        cut(.03, E('bear', [-.04, .24, s * .175], [.03, .05, .045], [s * .3, s * .5, 0])),
      ]),
      ...bristles(
        'bear', 8, i => [[-.1, .1 - (i % 4) * .08, (i < 4 ? 1 : -1) * .2], [-.18, .02 - (i % 4) * .1, (i < 4 ? 1 : -1) * .29]], .045
      ),
    ],
    jaw: [
      'head', [.12, -.14, 0], T('gun', [.26, .16], [.3, .2], .07, .12, -.02, 0),
      ...pair(s => [.1, .18, .26].map(x => spike(.024, [x, .02, s * .08], [x + .01, .14, s * .08]))),
    ],
    ...bearLegs,
  },
  (P, u) => {
    pace(P, u, 'walk', 3.2, .5, .7);
    const f = kick(u.a, .5);
    P.body.y = abs(sin(u.w * 3.2)) * .06 * u.mv - f * .04;
    P.body.rx = sin(u.w * 3.2) * .06 * u.mv;
    P.body.rz = f * .07;
    P.rack.rz = f * .16;
    P.rack.x = -f * .08;
    P.neck.rz = -.1 + sin(u.t * .9) * .05;
    P.jaw.rz = -.1 - f * .5 - abs(sin(u.t * 1.6)) * .1;
    alive(P, u, { breath: 1.4, k: 1.8 });
  },
  { h: 1.9, muzzle: [.3, 1.6, .26], side: 1, flesh: true, ...BEAST, relief: ['tuft', .014] }
);
// Stilt Hunter: a rider in a saddle on two Tripod legs. The harpoon is a tusk, the rest is rope and scaffolding
const stilt = s => [
  [
    `leg${s < 0 ? 'L' : 'R'}`,
    [
      'hip', [0, 0, s * .3], S('char', .11, 0, 0, 0), L('gun', .09, .07, [0, 0, 0], [-.28, -.42, 0]),
      L('wood', .035, .03, [.05, .08, s * .05], [-.22, -.38, s * .09]), S('char', .09, -.28, -.42, 0),
      ...[.3, .6].map(k => R('rope', .095, .016, -.28 * k, -.42 * k, s * .02, 0, 0, .9)),
    ],
  ],
  [
    `shin${s < 0 ? 'L' : 'R'}`,
    [
      `leg${s < 0 ? 'L' : 'R'}`, [-.28, -.42, 0], L('gun', .075, .05, [0, 0, 0], [.28, -.48, 0]),
      L('rust', .03, .02, [.0, .05, s * .07], [.26, -.4, s * .07]), R('rope', .075, .014, .14, -.24, 0, 0, 0, -.9),
      T('char', [.42, .24], [.2, .14], .1, .36, -.57, 0), spike(.05, [.5, -.58, .06], [.72, -.62, .1]),
      spike(.05, [.5, -.58, -.06], [.72, -.62, -.1]),
    ],
  ],
];
const strider = (id, look, coat) => def(
  id,
  {
    hip: [
      '', [0, 1.05, 0], C('char', .09, .09, .66, 0, 0, 0, 1.57, 0, 0, 8), L('wood', .05, .05, [-.42, .1, .13], [.4, .1, .13]),
      L('wood', .05, .05, [-.42, .1, -.13], [.4, .1, -.13]), ...[-.24, .2].map(x => R('rope', .13, .02, x, .06, 0, 0, 1.57)),
    ],
    ...Object.fromEntries([-1, 1].flatMap(stilt)),
    body: [
      'hip', [0, .26, 0], S('leather', .2, -.04, -.03, 0, 1.25, .5, 1.05),
      T('leather', [.05, .26], [.04, .22], .22, -.26, .08, 0, 0, 0, .15), ...jacket(coat, look), ...collar(coat),
      ...put([...head(look), ...beanie('wool'), ...goggles(.158)], .02, .47, 0),
      loft('denim', 'y', [[-.1, .1, -.12, .15], [-.03, .13, -.11, .155], [.06, .1, -.095, .135]]),
      ...pair(s => [
        M('denim', .085, .01, .062, [0, .0, s * .1], [.3, -.03, s * .22]),
        M('denim', .06, .008, .05, [.3, -.03, s * .22], [.24, -.27, s * .245]), ...put(shin('denim'), .245, -.1, s * .245),
      ]),
      ...put(sleeve(coat, -1, [.04, -.2, -.03], [.24, -.12, .04], { hand: 'glove' }), 0, .32, -.215),
      L('iron', .018, .018, [.3, -.1, -.17], [.3, .24, -.17]),
      ...put(sleeve(coat, 1, [-.05, -.19, .05], [.07, -.2, .17], { hand: 'glove' }), 0, .32, .215),
      ...plank('plate', .44, .26, .44, .1, 0, 0, 0, .15), B('team', .012, .16, .22, .472, .11, -.03, 0, 0, .15),
      S('cloth', .13, -.28, .28, 0, .8, 1.2, 1.3), R('rope', .13, .016, -.28, .28, 0, 0, 0, 0),
      L('wood', .02, .015, [-.34, .1, -.2], [-.42, 1.1, -.22]), B('team', .3, .2, .015, -.57, .98, -.22), strap(.12, -.12, .12),
    ],
    gun: [
      'body', [.06, .16, .46], B('wood', .5, .09, .07, -.06, 0, 0), L('gun', .055, .05, [.1, .03, 0], [.7, .02, 0]),
      C('rust', .06, .06, .26, -.16, .1, 0, 0, 0, 1.57), R('rope', .07, .016, .1, .02, 0, 0, 1.57),
      R('rope', .07, .016, .3, .02, 0, 0, 1.57), L('rope', .012, .012, [.6, .06, 0], [-.2, .02, .06]),
    ],
    tip: [
      'gun', [.66, .02, 0], L('bone', .06, .006, [0, 0, 0], [.56, .06, 0]), L('bone', .03, .005, [.3, .03, 0], [.18, .13, 0]),
      L('bone', .03, .005, [.3, .03, 0], [.18, -.07, 0]),
    ],
  },
  (P, u) => {
    const w = u.w * 2.5, m = u.mv, f = kick(u.a, .35);
    P.legL.rz = sin(w) * .5 * m;
    P.legR.rz = -sin(w) * .5 * m;
    P.shinL.rz = -Math.max(0, ca(w)) * .7 * m;
    P.shinR.rz = -Math.max(0, -ca(w)) * .7 * m;
    P.hip.y = abs(ca(w)) * .1 * m - .05 * m + sin(u.t * 1.7) * .012;
    P.body.rz = sin(w * 2) * .06 * m + f * .12;
    P.body.rx = sin(w) * .08 * m;
    P.body.ry = (1 - m) * sin(u.t * .6) * .08;
    P.gun.x = -f * .22;
    P.tip.s = u.a < .7 ? .01 : 1;
  },
  { h: 2.1, muzzle: [1.1, 1.5, .46], ...PERSON, body: 'machine' }
);
strider('s_walk', { f: 1, hair: 'redhair', cut: 'braid', jaw: .86, nose: .82, brow: .6, lips: 1.15, b: .95 }, 'olive');
strider('s_walk_b', { hair: 'coalhair', beard: 1, nose: 1.05 }, 'wool');
// Thunder Roller: hull and tracks of a Thresher, turret plates of a Moloch, a gun out of the mine
// Every crew bolts something else to the front. Only one in four found a skull
const FRONT = {
  links: {
    hull: [
      ...[-.17, 0, .17].flatMap(z => [
        T('gun', [.07, .16], [.05, .14], .17, .82, .2, z, 0, 0, -.25), C('char', .025, .025, .17, .84, .28, z, 1.57),
      ]),
      B('wood', .05, .05, .56, .8, .3, 0), L('rope', .022, .022, [.86, .1, -.42], [.9, .02, 0]),
      L('rope', .022, .022, [.9, .02, 0], [.86, .1, .42]),
    ],
    tur: [C('cloth', .1, .1, .62, -.34, .42, 0, 1.57), ...pair(s => R('rope', .105, .012, -.34, .42, s * .18))],
  },
  wheel: {
    hull: [
      R('char', .17, .065, .84, .22, 0, 0, 1.57), C('rust', .1, .1, .06, .85, .22, 0, 0, 0, 1.57, 8),
      ...ringOf(5, a => S('iron', .016, .89, .22 + ca(a) * .06, sa(a) * .06)),
      ...pair(s => [B('leather', .02, .3, .05, .82, .22, s * .1), T('rust', [.16, .24], [.14, .2], .22, .62, .34, s * .34)]),
    ],
    tur: [...plank('wood', .5, .2, -.52, .2, 0, 0, 0, .12), ...pair(s => T('olive', [.12, .2], [.1, .17], .22, -.36, .44, s * .24))],
  },
  gate: {
    hull: [
      T('rust', [.07, 1.25], [.05, 1.1], .34, .92, .1, 0, 0, 0, -.3),
      ...[-.5, -.3, -.1, .1, .3, .5].map(z => T('hazard', [.075, .08], [.055, .08], .33, .925, .1, z, .35, 0, -.3)),
      ...pair(s => L('iron', .035, .035, [.5, .12, s * .3], [.88, .1, s * .36])),
    ],
    tur: [
      ...[-.3, -.1, .1, .3].map(z => L('iron', .018, .018, [.44, .16, z], [.36, .42, z])),
      L('iron', .018, .018, [.38, .4, -.34], [.38, .4, .34]), S('copper', .1, -.38, .44, .22, 1, .7, 1),
      C('iron', .012, .012, .16, -.38, .5, .22),
    ],
  },
  skull: {
    hull: [
      ...place(skull('glowO'), .72, .22, 0, 1.15, 0, 0, -.1),
      ...[-.12, .12].map(z => L('blade', .07, .006, [.86, -.12, z * 3], [1.2, -.2, z * 3.4])),
    ],
    tur: pair(s => [-.14, .02].map(x => L('bone', .045, .006, [x, .2, s * .42], [x - .06, .5, s * .62]))),
    tube: pair(s => L('bone', .05, .008, [1.5, .1, s * .16], [1.34, .24, s * .34])),
  },
};
const roller = (id, own) => def(
  id,
  {
    hull: [
      '', [0, .36, 0], ...threshHull('coal'), ...own.hull,
      ...pair(s => [
        B('team', .7, .16, .03, -.1, .36, s * .5, s * .3), ...bags(3, i => [.1 - i * .24, .5, s * .34]),
        C('brass', .08, .1, .07, .66, .12, s * .3, 0, 0, 1.57), S('glowO', .06, .7, .12, s * .3, .5, 1, 1),
      ]),
      C('copper', .17, .17, .7, -.68, .42, 0, 1.57), ...[-.2, 0, .2].map(z => R('rope', .18, .02, -.68, .42, z)),
      C('dark', .06, .08, .4, -.82, .66, -.24), C('dark', .06, .08, .4, -.82, .66, .24), S('fur', .2, -.4, .5, 0, 1.3, .4, 1.9),
    ],
    tur: [
      'hull', [-.05, .42, 0], C('gun', .42, .52, .2, 0, .06, 0, 0, 0, 0, 10), T('plate', [.8, .8], [.5, .5], .28, -.06, .22, 0),
      T('plate', [.3, .7], [.1, .4], .24, .3, .2, 0, 0, 0, -.3), ...own.tur,
      ...pair(s => T('gun', [.5, .05], [.3, .04], .22, -.1, .24, s * .42, s * .3)), R('brass', .11, .018, -.2, .38, .2, 1.57),
      C('brass', .11, .11, .08, -.2, .36, .2), B('team', .3, .02, .3, -.14, .372, -.1),
      L('dark', .012, .006, [-.35, .3, -.3], [-.45, 1, -.34]), B('team', .02, .2, .3, -.44, .9, -.18), S('glowO', .035, .42, .24, -.1),
      S('glowO', .035, .42, .24, .1), ...bags(3, i => [-.46, .34, -.2 + i * .2]),
    ],
    gun: [
      'tur', [.32, .2, 0],
      ...[-.2, .2].flatMap(z => [
        L('dark', .085, .07, [0, 0, z], [.95, 0, z]), C('brass', .1, .1, .14, .95, 0, z, 0, 0, 1.57),
        C('gun', .12, .12, .34, .12, 0, z, 0, 0, 1.57, 8),
      ]),
      T('plate', [.2, .56], [.14, .5], .18, .02, .02, 0),
    ],
    big: [
      'tur', [-.3, .36, 0], C('iron', .2, .22, 1.15, .45, 0, 0, 0, 0, 1.57), C('brass', .235, .235, .1, 1, 0, 0, 0, 0, 1.57),
      C('brass', .235, .235, .1, .05, 0, 0, 0, 0, 1.57), T('gun', [.46, .5], [.34, .36], .36, -.2, 0, 0),
      C('glowO', .225, .225, .04, .55, 0, 0, 0, 0, 1.57),
      ...pair(s => [T('plate', [.7, .05], [.5, .04], .18, .4, .06, s * .24), C('copper', .05, .05, .8, .4, -.12, s * .2, 0, 0, 1.57)]),
      ...[.25, .8].map(x => R('rope', .215, .026, x, 0, 0, 0, 1.57)),
    ],
    tube: [
      'big', [.4, 0, 0], L('dark', .15, .125, [0, 0, 0], [1.5, 0, 0]), C('iron', .17, .17, .1, .85, 0, 0, 0, 0, 1.57),
      C('brass', .2, .185, .26, 1.5, 0, 0, 0, 0, 1.57), C('dark', .12, .12, .03, 1.645, 0, 0, 0, 0, 1.57), ...(own.tube || []),
    ],
    ...Object.fromEntries([[.66, -1], [.66, 1], [-.66, -1], [-.66, 1]].flatMap(([x, z], i) => {
      const e = [Math.sign(x) * .3, 0, z * .52];
      return [
        [
          `arm${i}`,
          [
            'hull', [x, .2, z * .4], S('char', .1, 0, 0, 0), L('gun', .1, .085, [0, 0, 0], e),
            L('plate', .04, .04, [0, .1, 0], [e[0] * .8, .09, e[2] * .8]), C('char', .12, .12, .22, ...e),
          ],
        ],
        [
          `pad${i}`,
          [
            `arm${i}`, e, C('dark', .065, .065, .62, 0, -.2, 0), C('gun', .13, .24, .1, 0, -.53, 0, 0, 0, 0, 8),
            C('brass', .1, .1, .05, 0, -.46, 0),
          ],
        ],
      ];
    })),
  },
  (P, u) => { // siege mode in stages: arms swing out, rams lift the hull, then the great barrel runs out
    const g = u.sg, a = ss(g, 0, .4), l = ss(g, .32, .62), b = ss(g, .5, 1), f = kick(u.a, g > .5 ? .7 : .3), fs = g > .5 ? f * f : 0;
    for (let i = 0; i < 4; i++) {
      const z = i % 2 ? 1 : -1;
      P[`arm${i}`].rx = -z * 1.5 * (1 - a);
      P[`arm${i}`].s = .5 + .5 * a;
      P[`pad${i}`].s = .55 + .45 * a;
      P[`pad${i}`].y = .3 * (1 - l) - .12 * l;
    }
    P.hull.y = sin(u.w * 9) * .015 * u.mv + .12 * l - .05 * fs;
    P.hull.rz = f * .05;
    P.tur.ry = -(u.tw || 0) * l;
    P.gun.x = -f * .22 * (1 - g) - .75 * b;
    P.gun.s = 1 - .45 * b;
    P.big.rz = .5 * b;
    P.big.y = .1 * b;
    P.big.x = .1 * b - fs * .22;
    P.tube.x = -.95 * (1 - b) - fs * .5;
  },
  { h: 1.7, muzzle: [1.3, 1, 0], siegeMuzzle: [2.15, 2.15, 0], smoke: [[-.82, 1.3, -.24, .15], [-.82, 1.3, .24, .15]] }
);
roller('s_tank', FRONT.links);
roller('s_tank_b', FRONT.wheel);
roller('s_tank_c', FRONT.gate);
roller('s_tank_d', FRONT.skull);
// Iron Cloud: a balloon of bat leather and mammoth ribs, the hull of a Pallbearer hangs under it
def(
  's_ship',
  {
    body: [
      '', [0, .5, 0], S('membrane', 1, 0, .8, 0, 1.75, .66, .72),
      ...[[-.9, .5, .3], [.2, .62, -.3], [.8, .5, .25], [-.2, .6, .34]].map(([x, y, z]) => S(
        x > 0 ? 'hide' : 'cloth', .3, x, .8 + y * .88, z, 1.5, .4, 1
      )),
      ...[-1.1, -.55, 0, .55, 1.1].map(x => R('bone', .71 * Math.sqrt(1 - (x / 1.78) ** 2), .045, x, .8, 0, 0, 1.57)),
      ...ringOf(8, a => [
        L('rope', .018, .018, [-1.5, .8 + ca(a) * .28, sa(a) * .3], [0, .8 + ca(a) * .67, sa(a) * .73]),
        L('rope', .018, .018, [0, .8 + ca(a) * .67, sa(a) * .73], [1.5, .8 + ca(a) * .28, sa(a) * .3]),
      ]),
      ...place(skull('glowO'), 1.68, .78, 0, 1.7), T('team', [.8, .03], [.4, .03], .56, -1.5, 1.06, 0),
      ...pair(s => [
        T('team', [.7, .03], [.4, .03], .5, -1.45, .8, s * .42, s * 1.4),
        ...[-.7, 0, .7].map(x => L('rope', .02, .02, [x * .8, .02, s * .2], [x, .4, s * .52])),
      ]),
      T('gun', [.4, .4], [.1, .1], 1, .95, -.12, 0, 0, 0, -1.57), T('plate', [.34, .56], [.26, .3], 1.2, -.05, -.06, 0, 0, 0, 1.57),
      B('glowO', .14, .04, .3, .8, .02, 0),
      ...pair(s => [
        T('plate', [1.1, .05], [.8, .04], .24, -.05, .08, s * .28, s * .2),
        ...[-.45, -.1, .25].map(x => [
          L('dark', .06, .05, [x, -.1, s * .22], [x, -.12, s * .58]), C('brass', .07, .07, .06, x, -.12, s * .56, 1.57),
        ]),
        ...bags(4, i => [-.5 + i * .32, -.3, s * .28]),
      ]),
      C('dark', .16, .1, .2, -.4, -.34, 0), C('dark', .16, .1, .2, .3, -.34, 0),
    ],
    propL: [
      'body', [-1, 0, -.62], L('gun', .05, .05, [0, 0, 0], [.1, .06, .4]),
      ...[0, 2.09, 4.19].map(a => L('blade', .07, .015, [-.06, 0, 0], [-.08, ca(a) * .42, sa(a) * .42])),
      C('char', .1, .13, .3, .1, 0, 0, 0, 0, 1.57, 8),
    ],
    propR: [
      'body', [-1, 0, .62], L('gun', .05, .05, [0, 0, 0], [.1, .06, -.4]),
      ...[0, 2.09, 4.19].map(a => L('blade', .07, .015, [-.06, 0, 0], [-.08, ca(a) * .42, sa(a) * .42])),
      C('char', .1, .13, .3, .1, 0, 0, 0, 0, 1.57, 8),
    ],
  },
  (P, u) => {
    P.body.y = sin(u.t * 1.1) * .1;
    P.body.rx = sin(u.t * .8) * .04 + kick(u.a, .2) * .02;
    P.body.rz = -.06 * u.mv;
    P.propL.rx = u.t * 18;
    P.propR.rx = -u.t * 18;
  },
  { h: 2.2, muzzle: [.1, .4, .6], side: 1, smoke: [[-.9, .5, 0, .2]] }
);

// A Bile Toad in a screw press. Turn the wheel, and it spits. Three pieces: the cage, the toad, and the plate that comes down on it
const PRESS = {
  cage: [
    B('rust', 1, .07, .94, 0, .03, 0),
    ...pair(s => pair(q => [
      L('iron', .035, .032, [q * .42, .04, s * .42], [q * .42, .92, s * .42]), S('gun', .05, q * .42, .92, s * .42),
    ])),
    ...pair(s => [L('iron', .022, .022, [-.42, .3, s * .43], [.42, .3, s * .43]), B('wood', .98, .09, .1, 0, .93, s * .42)]),
    B('wood', .16, .1, .95, 0, .98, 0), C('gun', .1, .12, .12, 0, 1.03, 0, 0, 0, 0, 8),
    L('iron', .02, .02, [-.42, .3, -.43], [-.42, .3, .43]), T('plate', [.1, .8], [.05, .7], .16, .5, .1, 0, 0, 0, -.3),
    C('pus', .05, .07, .05, .56, .06, .2),
  ],
  toad: [
    loft('toad', 'x', [
      [-.42, .04, -.14, .2], [-.3, .17, -.2, .36], [-.05, .2, -.21, .42], [.16, .2, -.17, .4], [.3, .17, -.02, .32], [.4, .1, .02, .22],
      [.45, .05, .03, .1],
    ]),
    loft('toadb', 'x', [[-.1, -.02, -.2, .3], [.14, -.02, -.2, .34], [.3, -.05, -.17, .27], [.41, -.08, -.14, .14]]),
    paint(.9, .06, E('pink', [.3, -.02, 0], [.2, .05, .28])), { ...S('glowG', .09, .36, -.02, 0, 1, .7, 1.4), hard: 1 },
    paint(.8, .1, E('toadb', [0, -.18, 0], [.4, .12, .4])),
    ...pair(s => [
      E('toad', [.22, .17, s * .22], [.1, .09, .09]), { ...S('eyew', .062, .255, .2, s * .245), hard: 1 },
      { ...S('coal', .034, .285, .205, s * .285, 1.4, .6, .7), hard: 1 },
      { ...R('toadb', .066, .018, .255, .2, s * .265, 0, s * .2, 0), soft: 1 }, E('toad', [-.02, .1, s * .33], [.2, .12, .12]),
      M('toad', .07, .02, .045, [.12, -.08, s * .3], [.34, -.14, s * .42]),
      ...[-1, 0, 1].map(i => L('toadb', .022, .015, [.35, -.14, s * .42], [.46, -.17, s * .42 + i * .055])),
      M('toad', .1, .03, .06, [-.26, -.04, s * .28], [-.08, -.14, s * .45]),
    ]),
    ...ringOf(9, (a, i) => E(i % 3 ? 'toad' : 'toadb', [-.08 + ca(a) * .22, .185, sa(a) * .24], [.035, .025, .035])),
  ],
  plate: [
    C('plate', .34, .36, .06, 0, 0, 0, 0, 0, 0, 14), C('leather', .33, .33, .04, 0, -.045, 0, 0, 0, 0, 14),
    L('silver', .035, .035, [0, .03, 0], [0, .62, 0]), ...[.12, .2, .28, .36, .44].map(y => R('gun', .037, .007, 0, y, 0, 1.57)),
    R('rust', .24, .022, 0, .6, 0, 1.57), ...ringOf(4, a => L('rust', .014, .014, [0, .6, 0], [ca(a) * .24, .6, sa(a) * .24])),
  ],
};
// Super unit of the Survivors. It began as a tank. Then everybody brought something along
const barrel = (m, r, l, wraps = 2) => [
  L(m, r, r * .85, [0, 0, 0], [l, 0, 0]), C('char', r * 1.35, r * 1.2, r * 2.6, l, 0, 0, 0, 0, 1.57),
  C('coal', r * .7, r * .7, .03, l + r * 1.35, 0, 0, 0, 0, 1.57),
  ...Array.from({ length: wraps }, (_, i) => R('rope', r * 1.12, r * .25, l * (.25 + i * .14), 0, 0, 0, 1.57)),
];
const nest = (n, r) => bags(n, i => [ca(i / n * 6.283) * r, .06 + (i % 2) * .09, sa(i / n * 6.283) * r]);
const wash = (m, x, y, z, w, h) => B(m, w, h, .02, x, y - h / 2, z);
def(
  's_fort',
  {
    hull: [
      '', [0, .5, 0],
      ...pair(s => [
        ...place(tread(0, 1.9, .92, .52), 1.15, .0, s * 1.2), ...place(tread(0, 1.75, .78, .5), -1.2, -.07, s * 1.22),
        T('plate', [1.7, .1], [1.3, .06], .46, 1.15, .52, s * 1.46, s * .22),
        T('rust', [1.5, .08], [1.4, .06], .5, -1.25, .44, s * 1.46, s * .12), B('team', .95, .26, .03, 1.1, .56, s * 1.53, s * .22),
        ...[-1.8, -1.35, -.9].map((x, i) => L('wood', .035, .03, [x, .2, s * 1.53], [x + .3, .74, s * 1.5])),
        ...bags(5, i => [.55 + i * .26, .84, s * 1.24]), L('rope', .025, .025, [1.95, .7, s * 1.4], [-1.95, .68, s * 1.44]),
        ...[1.7, .9, -.2, -1.1].map((x, i) =>
          i % 2
            ? [T('rust', [.34, .04], [.3, .03], .3, x, .46, s * 1.55), ...pair(q => S('iron', .025, x + q * .12, .54, s * 1.58))]
            : R('char', .2, .07, x, .46, s * 1.6)),
      ]),
      T('gun', [4.3, 1.9], [3.8, 1.9], .62, 0, .3, 0), T('plate', [1.6, 2.3], [1.4, 2.1], .14, 1.1, .67, 0),
      T('rust', [1.1, 2.4], [1, 2.2], .12, -.1, .68, 0),
      ...Array.from({ length: 9 }, (_, i) => B(i % 3 ? 'wood' : 'dry', 1.35, .06, .23, -1.35, .7 + (i % 2) * .015, -.96 + i * .24)),
      T('gun', [.9, 2.1], [.3, 1.7], .7, 2.1, .32, 0, 0, 0, -.2, -.2),
      ...[-.8, -.48, -.16, .16, .48, .8].map((z, i) => spike(
        .075, [2.35, .3, z], [2.95, -.12 + (i % 2) * .1, z * 1.1], i % 2 ? 'bone' : 'blade'
      )),
      ...place(skull('glowO'), 2.28, .62, 0, 1.75, 0, 0, -.15),
      ...pair(s => [C('gun', .13, .15, .1, 2.2, .68, s * .72, 0, 0, 1.57), S('glowO', .1, 2.26, .68, s * .72, .5, 1, 1)]),
      C('rust', .28, .28, 1.3, -2.2, .42, 0, 1.57), ...[-.4, 0, .4].map(z => R('rope', .29, .025, -2.2, .42, z)),
      ...pair(s => [C('char', .09, .11, .9, -2.05, 1.05, s * .85), C('char', .12, .09, .12, -2.05, 1.52, s * .85)]),
    ],
    shack: [
      'hull', [-1.4, .74, 0], B('wood', 1.05, .78, 1.35, 0, .39, 0),
      ...Array.from({ length: 5 }, (_, i) => B('dry', .03, .76, .03, .53, .39, -.6 + i * .3)),
      ...pair(s => [
        B('dry', 1.08, .08, .04, 0, .12, s * .68), B('dry', 1.08, .08, .04, 0, .66, s * .68), B('glowO', .3, .22, .02, .05, .42, s * .685),
        B('wood', .36, .03, .05, .05, .56, s * .7),
      ]),
      B('glowO', .02, .24, .26, .54, .46, .28), B('rust', 1.35, .06, 1.6, 0, .81, 0, .04, 0, .03),
      ...Array.from({ length: 7 }, (_, i) => B('iron', 1.34, .03, .05, 0, .85, -.66 + i * .22, .04, 0, .03)),
      C('char', .07, .08, .7, -.4, 1.15, .5), C('char', .11, .05, .1, -.4, 1.54, .5), C('cloth', .16, .16, .5, .1, .95, .45, 1.57),
    ],
    mast: [
      'hull', [-1.95, .8, -.55], L('wood', .04, .025, [0, 0, 0], [-.1, 2.1, 0]), L('rope', .01, .01, [-.05, 1.35, 0], [2.0, 1.05, .1]),
      wash('cloth', .35, 1.28, .02, .22, .3), wash('wool', .65, 1.24, .03, .16, .22), wash('denim', .95, 1.2, .05, .2, .34),
      S('glowO', .035, -.1, 2.14, 0),
    ],
    flag: [
      'mast', [-.1, 1.95, 0], B('team', .75, .44, .02, -.4, -.2, 0), S('bone', .08, -.4, -.18, .02, 1, 1, .4),
      S('bone', .08, -.4, -.18, -.02, 1, 1, .4),
    ],
    tur: [
      'hull', [.35, .74, 0], C('gun', .92, 1.05, .22, 0, .1, 0, 0, 0, 0, 12), T('plate', [1.6, 1.7], [1.15, 1.25], .62, -.02, .5, 0),
      T('rust', [.5, 1.5], [.2, 1], .5, .66, .46, 0, 0, 0, -.35),
      ...pair(s => [
        T('gun', [1, .08], [.7, .05], .44, -.1, .5, s * .82, s * .3),
        ...[-.45, -.1, .25].map(x => L('bone', .06, .008, [x, .5, s * .8], [x - .1, .92, s * 1.14])),
        B('team', .5, .2, .03, .05, .58, s * .84, s * .3),
      ]),
      B('wood', 1, .05, 1.1, -.08, .83, 0), C('gun', .25, .27, .1, -.35, .88, 0), C('rust', .2, .22, .07, -.35, .95, 0),
      L('iron', .018, .018, [-.44, .99, 0], [-.26, .99, 0]), L('leather', .02, .02, [-.6, .85, .3], [-.6, 1.2, .3]),
    ],
    gun: [
      'tur', [.72, .46, 0], ...barrel('iron', .19, 1.95, 4),
      ...pair(s => [
        C('gun', .06, .06, .9, .4, .16, s * .16, 0, 0, 1.57), L('plate', .035, .035, [.4, .16, s * .16], [1.1, .13, s * .14]),
        T('plate', [.5, .06], [.35, .05], .5, .12, 0, s * .3),
      ]),
      B('wood', .5, .12, .3, .25, -.2, 0), C('rust', .235, .235, .3, 1.25, 0, 0, 0, 0, 1.57),
    ],
    c1: [
      'hull', [1.0, .98, -.92], C('gun', .24, .3, .16, 0, 0, 0), T('plate', [.44, .44], [.3, .3], .26, 0, .18, 0),
      ...place(barrel('gun', .085, .95, 1), .14, .18, 0),
    ],
    c2: [
      'hull', [1.0, .98, .92], C('rust', .24, .3, .16, 0, 0, 0), ...plank('plate', .5, .36, .2, .2, 0, 0, 0, .1),
      ...place(barrel('rust', .085, .9, 2), .14, .18, 0),
    ],
    // two toads over the hind tracks, two rocket racks behind them, two flamethrowers in front of everything
    ...Object.fromEntries([['a', -1], ['b', 1]].flatMap(([n, s]) => [
      [`cage${n}`, ['hull', [-.42, .86, s * 1.3], ...place(PRESS.cage, 0, 0, 0, .92)]],
      [`toad${n}`, [`cage${n}`, [0, .3, 0], ...put(PRESS.toad, 0, 0, 0, .92)]],
      [`plate${n}`, [`cage${n}`, [0, .56, 0], ...place(PRESS.plate, 0, 0, 0, .92)]],
      [
        `rk${n}`,
        [
          'hull', [-1.75, 1.1, s * 1.28], C('char', .14, .2, .3, 0, -.12, 0), T('gun', [.34, .3], [.3, .24], .2, -.04, .06, 0),
          ...pod(.05, .28, 0, 3, 4, 1.75, 'gun', .22), T('rust', [.7, .9], [.5, .7], .06, -.02, .62, 0, 0, 0, .22),
          ...pair(q => L('rope', .016, .016, [-.24, .5, q * .32], [-.3, -.06, q * .2])),
        ],
      ],
      [
        `fl${n}`,
        [
          'hull', [2.02, .62, s * 1.02], C('char', .12, .15, .16, 0, 0, 0), C('gun', .075, .07, .55, .3, .1, 0, 0, 0, 1.57),
          C('rust', .1, .065, .12, .62, .1, 0, 0, 0, -1.57), S('glowO', .045, .7, .1, 0),
          C(s > 0 ? 'rust' : 'plate', .1, .1, .42, -.14, .2, s * .16, 0, 0, 1.57), L('char', .02, .02, [-.1, .2, s * .16], [.2, .12, 0]),
        ],
      ],
    ])),
    mg3: [
      'hull', [1.62, .86, -.5], C('gun', .07, .12, .22, 0, .05, 0), B('rust', .22, .13, .18, -.06, .2, 0),
      ...pair(q => L('gun', .03, .026, [.05, .2, q * .04], [.62, .22, q * .035])),
      T('plate', [.06, .42], [.04, .32], .3, .1, .22, 0, 0, 0, .15),
    ],
    mg4: [
      'hull', [1.62, .86, .5], C('gun', .07, .12, .22, 0, .05, 0), B('plate', .22, .13, .18, -.06, .2, 0),
      ...pair(q => L('gun', .03, .026, [.05, .2, q * .04], [.62, .22, q * .035])),
      T('rust', [.06, .42], [.04, .32], .3, .1, .22, 0, 0, 0, .15),
    ],
    // the eye of a Tripod on a pole: still burns whatever it looks at
    eye: [
      'shack', [.3, .86, .42], L('wood', .05, .04, [0, 0, 0], [0, .62, 0]), R('rope', .055, .014, 0, .5, 0, 1.57),
      T('gun', [.36, .3], [.24, .2], .2, .02, .74, 0), C('char', .12, .15, .14, .24, .74, 0, 0, 0, -1.57, 8),
      S('glowR', .09, .32, .74, 0, .6, 1, 1), L('char', .016, .016, [-.1, .7, 0], [-.28, .0, .1]),
    ],
    mg1: [
      'tur', [-.1, .86, .62], ...nest(8, .3), C('gun', .07, .11, .3, 0, .14, 0), B('rust', .26, .14, .2, -.08, .32, 0),
      L('gun', .045, .04, [.05, .3, 0], [.4, .32, 0]), L('iron', .02, .018, [.4, .32, 0], [.78, .33, 0]),
      B('rust', .12, .12, .16, .12, .2, .1),
    ],
    har: [
      'tur', [.3, .88, -.52], C('wood', .05, .07, .26, 0, .12, 0), B('wood', .6, .08, .08, 0, .28, 0),
      L('gun', .05, .045, [.2, .32, 0], [.6, .33, 0]), L('bone', .05, .006, [.55, .33, 0], [1.05, .37, 0]),
      ...pair(s => L('wood', .03, .015, [.4, .3, s * .02], [.2, .32, s * .46])),
      pair(s => L('rope', .01, .01, [.2, .32, s * .46], [-.1, .32, 0])), B('rust', .2, .16, .22, -.28, .3, 0),
    ],
    mg2: [
      'shack', [.12, .86, -.4], ...nest(8, .3), C('gun', .07, .11, .3, 0, .14, 0), B('plate', .26, .14, .2, -.08, .32, 0),
      L('gun', .045, .04, [.05, .3, 0], [.4, .32, 0]), L('iron', .02, .018, [.4, .32, 0], [.74, .33, 0]),
    ],
  },
  (P, u) => {
    const f = kick(u.a, .7), m = u.mv;
    P.hull.y = sin(u.t * 15) * .006 + abs(sin(u.w * 4)) * .025 * m;
    P.hull.rz = f * .035 + sin(u.w * 4) * .008 * m;
    P.hull.rx = sin(u.w * 2.7) * .012 * m;
    P.gun.x = -f * f * .42;
    P.shack.rx = sin(u.t * 15 + 1) * .004 + sin(u.w * 4 + 1) * .015 * m;
    P.mg1.ry = -.5 + twitch(u.t, 1, 1.6) * .7;
    P.mg2.ry = .6 + twitch(u.t, 2, 1.9) * .8;
    P.har.ry = .4 + twitch(u.t, 3, 2.4) * .5;
    P.c1.ry = .1 + twitch(u.t, 4, 2.1) * .3;
    P.c2.ry = -.1 + twitch(u.t, 5, 2.2) * .3;
    P.mg3.ry = .35 + twitch(u.t, 7, 1.7) * .5;
    P.mg4.ry = -.35 + twitch(u.t, 8, 1.5) * .5;
    P.eye.ry = twitch(u.t, 9, 1.8) * .9;
    P.fla.ry = .1 + sin(u.t * 1.3) * .2;
    P.flb.ry = -.1 + sin(u.t * 1.1 + 1) * .2;
    P.rka.ry = twitch(u.t, 6, 3) * .15;
    P.rkb.ry = twitch(u.t, 10, 3) * .15;
    const at = i => (u.G ? u.G[i] : u.a), hit = (i, n) => swing(at(i), n), kk = (i, n) => kick(at(i), n);
    P.c1.x = -kk(0, .3) * .14;
    P.c2.x = -kk(1, .3) * .14;
    P.mg1.x = -kk(2, .1) * .05;
    P.mg2.x = -kk(3, .1) * .05;
    P.mg3.x = -kk(4, .1) * .05;
    P.mg4.x = -kk(5, .1) * .05;
    P.har.x = -kk(6, .4) * .12;
    P.rka.rz = kk(7, .5) * .08;
    P.rkb.rz = kk(8, .5) * .08;
    for (const [n, i] of [['a', 9], ['b', 10]]) {
      const q = hit(i, .7), fear = nz(u.t * 5, i) * .02;
      P['plate' + n].y = -q * .15 + sin(u.t * .7 + i) * .012;
      P['plate' + n].ry = -q * 3;
      P['toad' + n].s = 1 + q * .16 + sin(u.t * 3 + i) * .02;
      P['toad' + n].rz = -q * .1 + fear;
      P['toad' + n].ry = fear * 2;
    }
    P.flag.ry = sin(u.t * 2.2) * .25;
    P.flag.rz = sin(u.t * 3.1) * .05;
    P.mast.rz = sin(u.t * 1.6) * .02 - m * .03;
  },
  {
    flesh: true, ...PERSON, body: 'machine', zone: null, hy: 0, diag: 1.9, h: 3.2, muzzle: [3.3, 1.7, 0],
    smoke: [[-2.05, 2.1, -.85, .2], [-2.05, 2.1, .85, .2], [-1.8, 2.8, .5, .12]],
  }
);

// =============================== ELITES ===============================
// Everything money could buy before the war: white ceramic, gold trim, blue light, and nothing ever touches the ground if it can hover
const trim = (r, x, y, z, w = .02, rx = 1.57, rz = 0) => R('gold', r, w, x, y, z, rx, 0, rz, 26);
// Bred, not born: tall, flawless, and only two faces among them, one for the men and one for the women. Skin and muscle stay visible, the
// armour is worn like a uniform
const HIM = { jaw: 1.02, nose: .95, brow: .85 }, HER = { f: 1, jaw: .87, nose: .76, brow: .5, lips: 1.2 };
const eHead = (o = {}) => head({
  skin: 'fair', hair: 'platin', cut: o.f ? 'bun' : 'swept', iris: 'glowB', stubble: 0, ...(o.f ? HER : HIM), ...o,
});
const headset = [
  R('dark', .094, .008, -.012, .105, 0, 0, 1.57, 0), { ...S('suit', .028, -.012, .07, .078, 1, 1.25, .5), hard: 1 },
  { ...S('dark', .02, -.012, .07, .088, 1, 1.2, .4), hard: 1 }, L('dark', .005, .004, [.0, .05, .085], [.085, .02, .045]),
  sh(new THREE.CylinderGeometry(.097, .092, .034, 24, 1, true, .6, 1.94), 'visor', -.006, .083, 0),
];
// the implant that keeps the muscle awake
const muscle = (s, e, w, o = {}) => [
  ...arm('fair', s, e, w, { b: 1.2, hand: 'glove', ...o }),
  L('glowB', .006, .005, [.0, -.02, s * .078], [e[0] * .6, e[1] * .7, e[2] * .6 + s * .058]),
];
const epaulette = s => [
  T('cera', [.21, .17], [.15, .13], .1, 0, .055, s * .02, s * .15), T('team', [.16, .13], [.115, .1], .028, 0, .115, s * .025, s * .15),
  B('suit', .22, .012, .18, 0, .0, s * .02, s * .15), ...[-.06, 0, .06].map(x => S('dark', .01, x, .035, s * .108)),
];
const eLegs = (k = 1) => [
  ...thigh('suit', { l: k, b: 1.08 * k ** .6 }), T('cera', [.05, .09], [.07, .115], .15, .076, -.1 * k, 0),
  B('suit', .15, .02, .15, .0, -.2 * k, 0), B('dark', .05, .09, .03, -.02, -.13 * k, .092),
  X('cera', [.062, -.258 * k, 0], [.004, .028, .026], .014),
];
const eBoots = (k = 1) => [
  ...shin('suit', { l: k, b: 1.05 * k ** .5 }), T('cera', [.045, .075], [.065, .1], .15, .052, -.1 * k, 0),
  ...[-.15, -.19].map(y => B('dark', .11, .014, .11, -.004, y * k, 0)), X('cera', [.118, -.245 * k, 0], [.022, .004, .03], .012),
];
const eBelt = [
  ...hips('suit', { b: 1.12 }), R('dark', .148, .016, 0, .06, 0, 1.57), B('gold', .02, .04, .055, .148, .06, 0),
  ...[-.12, -.065, .075, .13].map(z => X('suit', [.125 - abs(z) * .3, .015, z], [.014, .026, .014], .01)),
  X('dark', [-.01, -.07, .165], [.06, .035, .01], .01), L('silver', .016, .014, [.05, -.05, .185], [-.09, -.05, .185]),
];
const eSuit = (b, f) => put(jacket('suit', { plain: 1, f, b: f ? 1 : 1.04 }), 0, 0, 0, b);
const eVest = f => [
  ...eSuit(1.12, f),
  ...pair(s => [
    T('cera', [.05, .14], [.075, .155], .16, .132, .32, s * .083, 0, s * .22, -.1),
    ...[0, 1, 2].map(i => T('cera', [.03, .08], [.04, .085], .046, .138 - i * .005, .2 - i * .056, s * .05)),
    L('dark', .014, .014, [.13, .39, s * .12], [-.12, .41, s * .12]), T('cera', [.05, .13], [.065, .15], .2, -.132, .32, s * .085, 0, 0, .1),
  ]),
  B('gold', .012, .03, .04, .18, .36, -.085), B('team', .012, .05, .065, .18, .35, .085), ...collar('suit', .084, .02, .445),
  B('dark', .02, .11, .012, .16, .27, 0),
];
// what they are given every morning
const serum = [
  B('dark', .1, .24, .22, -.2, .26, 0),
  ...pair(s => [
    C('silver', .038, .038, .2, -.26, .27, s * .06), C('glowB', .03, .03, .13, -.268, .27, s * .06),
    L('dark', .012, .012, [-.24, .38, s * .06], [-.06, .47, s * .05]),
  ]),
];
const plasmaRifle = [
  B('dark', .34, .09, .06, .28, -.17, 0), T('cera', [.3, .055], [.24, .05], .06, .3, -.1, 0), B('suit', .14, .07, .05, .06, -.18, 0),
  L('dark', .026, .024, [.42, -.165, 0], [.84, -.155, 0]), ...[.52, .6, .68, .76].map(x => R('glowB', .036, .009, x, -.16, 0, 0, 1.57)),
  B('dark', .06, .12, .04, .3, -.26, 0), B('glowB', .04, .06, .046, .3, -.265, 0), C('dark', .024, .024, .15, .28, -.05, 0, 0, 0, 1.57),
  S('glowB', .02, .36, -.05, 0, .4, 1, 1), B('silver', .1, .02, .022, .47, -.115, 0),
  C('silver', .032, .028, .05, .86, -.155, 0, 0, 0, 1.57),
];
const aimPose = (P, u, back = .08, lift = .14) => {
  const f = kick(u.a, .24), q = u.mv;
  P.armR.rz *= .2;
  P.armL.rz *= .2;
  P.armR.x = -f * back;
  P.armR.rz += f * lift;
  P.torso.rz = -.1 * q + f * .05;
  P.head.ry *= 1.5;
  if (u.a > 1.6 && q < .3) { P.armR.rz -= .36; P.armL.rz -= .3; }
};
const engineer = (id, f) => biped(id, {
  k: 1.12, wide: .095, aw: .225, leg: eLegs(1.08), shin: eBoots(1.08), hip: eBelt,
  torso: [
    ...eSuit(1.06, f), B('team', .02, .13, .18, .135, .28, 0), T('cera', [.06, .28], [.05, .22], .08, .1, .39, 0),
    ...collar('suit', .084, .02, .44), B('cera', .16, .32, .3, -.21, .27, 0),
    ...pair(s => [
      C('navy', .05, .05, .3, -.31, .27, s * .08), L('dark', .014, .014, [.13, .42, s * .12], [-.1, .1, s * .15]),
      S('glowB', .02, -.31, .43, s * .08),
    ]),
    L('silver', .02, .012, [-.24, .42, 0], [-.3, .74, 0]),
  ],
  head: [
    ...eHead({ f, hair: 'chest', cut: f ? 'bun' : 'crop' }), T('cera', [.2, .19], [.15, .13], .055, -.03, .185, 0),
    T('cera', [.09, .17], [.05, .14], .03, .06, .165, 0, 0, 0, -.35), headset[4], S('glowB', .02, .05, .195, .0, 1, .8, 1),
  ],
  armL: [
    ...epaulette(-1).slice(0, 2), ...sleeve('suit', -1, [-.02, -.2, -.03], [.2, -.2, 0], { hand: 'glove', cuff: 0 }),
    B('visor', .13, .008, .1, .27, -.17, 0), B('dark', .14, .012, .11, .27, -.18, 0),
  ],
  armR: [
    ...epaulette(1).slice(0, 2), ...sleeve('suit', 1, [-.03, -.19, .03], [.17, -.185, 0], { hand: 'glove', cuff: 0 }),
    C('cera', .06, .052, .15, .22, -.17, 0, 0, 0, 1.4), L('silver', .024, .018, [.28, -.16, 0], [.46, -.11, 0]),
    ...pair(s => [L('silver', .014, .008, [.46, -.11, 0], [.56, -.08, s * .035])]), S('glowB', .022, .58, -.075, 0),
  ],
  anim: (P, u) => {
    if (u.wk) {
      P.armR.rz = -.1 + sin(u.t * 8) * .5;
      P.armL.rz = -.35;
      P.torso.rz = -.2 + sin(u.t * 8) * .06;
      P.head.rz = -.25;
    }
    P.armR.rz += swing(u.a, .35) * 1.1;
  },
  opt: { h: 1.45, ...PERSON },
});
engineer('e_worker', 1);
engineer('e_worker_b', 0);
const vanguard = (id, f) => biped(id, {
  k: f ? 1.24 : 1.28, wide: .1, aw: .275, ay: .325, hy: .45, leg: eLegs(1.26), shin: eBoots(1.26), hip: eBelt,
  torso: [...eVest(f), ...serum], head: [...eHead({ f, k: f ? 1.03 : 1.08 }), ...put(headset, 0, 0, 0, 1.08)],
  armL: [
    ...epaulette(-1), ...muscle(-1, [.07, -.225, -.02], [.29, -.19, .17], { b: f ? .92 : 1.2 }),
    T('cera', [.12, .07], [.1, .06], .045, .2, -.165, .085, 0, -.75, .1),
  ],
  armR: [...epaulette(1), ...muscle(1, [-.06, -.22, .04], [.16, -.2, .01], { b: f ? .92 : 1.2 }), ...plasmaRifle],
  anim: aimPose, opt: { h: 1.75, muzzle: [1.08, .92, .32], ...PERSON },
});
vanguard('e_guard', 0);
vanguard('e_guard_b', 1);
// Spectre: whoever sees one has already been seen. A suit of woven muscle that bends light, a mask with three lenses, a rifle as long as
// its owner
const seam = l => l.slice(1).map((b, i) => L('glowB', .0045, .0045, l[i], b));
const fibre = (l, r = .012) => l.slice(1).map((b, i) => M('weave', r, r * .9, r * .8, l[i], b)); // strands of the suit, laid over the muscles
const spectre = (id, f) => biped(id, {
  k: f ? 1.18 : 1.22, wide: .088, aw: f ? .205 : .222, ay: .325, hy: .455, pace: 5.6,
  leg: [
    ...thigh('weave2', { b: f ? 1.0 : 1.04, l: 1.18 }),
    ...pair(s => fibre([[.045, .0, s * .045], [.062, -.12, s * .055], [.035, -.27, s * .035]], .015)),
    ...seam([[.0, .0, .1], [.02, -.15, .088], [.0, -.29, .066]]), X('dark', [-.01, -.12, .092], [.03, .05, .006], .008),
  ],
  shin: [
    ...shin('weave2', { b: f ? .96 : 1, l: 1.18, boot: 'weave2' }),
    ...pair(s => fibre([[-.04, -.0, s * .03], [-.066, -.1, s * .035], [-.04, -.22, s * .022]], .014)),
    X('cera', [.058, -.02, 0], [.004, .045, .026], .012), ...seam([[-.0, .0, .062], [-.01, -.16, .062]]),
  ],
  hip: [
    ...hips('weave2', { b: f ? 1.1 : 1.06, f }), R('dark', .135, .013, 0, .065, 0, 1.57),
    ...[-.11, .1].map(z => X('dark', [.085, .02, z], [.012, .028, .014], .008)),
    ...pair(s => X('dark', [-.05, -.03, s * .15], [.04, .045, .008], .01)),
  ],
  torso: [
    ...put(jacket('weave2', { plain: 1, belt: 0, f, b: f ? .92 : .98 }), 0, 0, 0, 1.12),
    ...pair(s => [
      ...(f ? [E('weave', [.096, .262, s * .062], [.06, .062, .06])] : [E('weave', [.085, .27, s * .068], [.055, .065, .07])]),
      ...[0, 1, 2].map(i => E('weave', [.106 - i * .004, .16 - i * .052, s * .038], [.022, .024, .032])),
      ...fibre([[.06, .36, s * .12], [.0, .24, s * .165], [.04, .08, s * .13]], .018),
      ...fibre([[-.1, .36, s * .1], [-.115, .2, s * .08], [-.09, .04, s * .05]], .02),
      ...seam([[.115, .4, s * .05], [.135, .3, s * .12], [.095, .16, s * .125], [.1, .05, s * .1]]),
    ]),
    ...collar('weave2', .076, .018, .44),
    ...[0, 1, 2, 3, 4, 5].map(i => X('cera', [-.128 + abs(i - 3) * .004, .06 + i * .062, 0], [.01, .018, .02], .008)),
    S('glowB', .014, -.145, .37, 0), B('team', .012, .05, .09, .137, .345, .0), X('dark', [-.15, .22, 0], [.02, .07, .06], .014),
  ],
  head: [
    ...eHead({ f, hair: f ? 'platin' : 'coalhair', cut: f ? 'braid' : 'crop' }),
    // mask over mouth and nose, lenses over the eyes
    ...put(
      [
        loft('weave2', 'y', [
          [-.52, .27, .1, .1], [-.45, .365, .02, .17], [-.34, .405, -.08, .255], [-.24, .43, -.14, .29], [-.16, .41, -.12, .3],
          [-.12, .33, -.1, .29],
        ]),
        ...pair(s => C('dark', .055, .07, .07, .33, -.3, s * .17, 0, -s * .7, 1.57)),
      ],
      0, .0825, 0, .205
    ).map(q => ({ ...q, zone: 'head' })),
    sh(new THREE.CylinderGeometry(.093, .09, .036, 24, 1, true, .5, 2.14), 'dark', -.006, .086, 0),
    ...[[.082, .086, .032], [.082, .086, -.032], [.068, .116, .0]].map(([x, y, z], i) => [
      C('dark', .016, .018, .022, x + .008, y, z, 0, z * -6, 1.57), S('glowB', .0125, x + .02, y, z * 1.12, .5, 1, 1),
    ]).flat(),
    R('dark', .092, .008, -.01, .09, 0, 1.57),
  ],
  armL: [
    ...sleeve('weave2', -1, [.09, -.17, -.02], [.35, -.15, .14], { b: f ? .78 : .95, cuff: 0, hand: 'glove' }),
    E('weave', [.0, .0, -.01], [.062, .066, .056]), ...fibre([[.03, -.02, -.03], [.1, -.13, -.045]], .02),
    ...fibre([[.1, -.155, -.02], [.24, -.13, .07]], .017), ...seam([[-.0, -.01, -.06], [.085, -.165, -.062], [.32, -.13, .1]]),
  ],
  armR: [
    ...sleeve('weave2', 1, [-.05, -.2, .04], [.15, -.19, .01], { b: f ? .78 : .95, cuff: 0, hand: 'glove' }),
    E('weave', [.0, .0, .01], [.062, .066, .056]), ...fibre([[.0, -.03, .045], [-.05, -.17, .07]], .02),
    ...fibre([[-.04, -.19, .065], [.1, -.17, .04]], .017), ...seam([[.0, -.01, .062], [-.055, -.2, .085], [.12, -.175, .045]]),
    B('dark', .5, .06, .045, .24, -.155, 0), T('cera', [.34, .045], [.26, .038], .045, .28, -.105, 0),
    B('weave2', .15, .085, .038, -.03, -.17, 0), L('dark', .021, .017, [.46, -.145, 0], [1.42, -.14, 0]),
    ...pair(s => B('silver', .62, .014, .008, .82, -.142, s * .024)),
    ...[.62, .82, 1.02, 1.22].map(x => R('glowB', .024, .005, x, -.143, 0, 0, 1.57)), C('dark', .03, .026, .1, 1.45, -.14, 0, 0, 0, 1.57),
    B('dark', .05, .1, .034, .22, -.23, 0), C('dark', .026, .03, .24, .3, -.04, 0, 0, 0, 1.57), S('glowB', .023, .43, -.04, 0, .4, 1, 1),
    ...pair(s => [L('silver', .01, .006, [.74, -.16, 0], [.86, -.4, s * .09])]),
  ],
  anim: (P, u) => aimPose(P, u, .2, .2), opt: { h: 1.65, muzzle: [1.6, .88, .27], ...PERSON },
});
spectre('e_rail', 1);
// Carries the dome on the back, and could carry the others too
const bearer = (id, f) => biped(id, {
  k: 1.42, wide: .105, aw: .305, ay: .325, hy: .445, pace: 4.8, leg: eLegs(1.4), shin: eBoots(1.4), hip: put(eBelt, 0, 0, 0, 1.12),
  torso: [
    ...put(eVest(f), 0, 0, 0, 1.12), ...pair(s => L('suit', .07, .075, [-.02, .43, s * .07], [-.01, .42, s * .24])),
    T('dark', [.18, .4], [.22, .46], .42, -.27, .3, 0), T('cera', [.06, .3], [.08, .36], .34, -.38, .3, 0),
    ...pair(s => [C('navy', .06, .06, .34, -.28, .24, s * .24), S('glowB', .045, -.28, .43, s * .24)]),
    C('silver', .05, .07, .16, -.27, .56, 0),
  ],
  head: [
    ...eHead(f ? { f, hair: 'coalhair', k: 1.08 } : { hair: 'coalhair', cut: 'crop', jaw: 1.1, brow: 1.1, k: 1.12 }),
    ...put(headset, 0, 0, 0, 1.12),
  ],
  armL: [
    ...epaulette(-1), ...muscle(-1, [.03, -.25, -.05], [.2, -.37, -.01], { b: f ? 1.18 : 1.45 }),
    T('cera', [.1, .09], [.12, .1], .14, .13, -.3, -.035, 0, 0, .9),
  ],
  armR: [...epaulette(1), ...muscle(1, [-.05, -.23, .05], [.16, -.2, .01], { b: f ? 1.18 : 1.42 }), ...plasmaRifle.slice(0, 11)],
  extra: {
    fins: [
      'torso', [-.27, .64, 0], R('silver', .15, .02, 0, 0, 0, 1.57),
      ...ringOf(3, a => [
        L('cera', .045, .02, [ca(a) * .13, 0, sa(a) * .13], [ca(a) * .34, .26, sa(a) * .34]), S('glowB', .03, ca(a) * .35, .28, sa(a) * .35),
      ]),
    ],
    orb: ['torso', [-.27, .98, 0], S('glowB', .1, 0, 0, 0), R('silver', .16, .01, 0, 0, 0, 1.57), R('silver', .16, .01, 0, 0, 0, .4)],
  },
  anim: (P, u) => {
    aimPose(P, u);
    P.fins.ry = u.t * .9;
    P.orb.y = sin(u.t * 2.6) * .04;
    P.orb.rx = u.t;
    P.orb.s = 1 + sin(u.t * 4) * .08 + kick(u.a, .3) * .4;
  },
  opt: { h: 2.1, muzzle: [1.1, 1.02, .36], ...PERSON },
});
bearer('e_aegis', 0);
bearer('e_aegis_b', 1);
def(
  'e_tank',
  {
    hull: [
      '', [0, .55, 0], S('cera', .55, .05, 0, 0, 1.75, .36, 1), S('navy', .5, 0, -.08, 0, 1.75, .3, .95),
      S('cera', .3, .75, -.02, 0, 1.2, .45, 1.5), T('navy', [.5, 1], [.2, .7], .2, .82, .1, 0, 0, 0, -.25),
      T('cera', [1.3, .9], [.9, .6], .2, -.15, .16, 0),
      ...pair(s => [T('navy', [1.3, .05], [1, .04], .24, -.1, .06, s * .84, s * .12), ...pod(-.35, .3, s * .46, 1, 3, 1, 'navy', .18)]),
      S('gold', .05, 1.08, .0, 0, .6, .7, 5), S('glowB', .06, 1.06, .07, -.2, .6, .6, 1.4), S('glowB', .06, 1.06, .07, .2, .6, .6, 1.4),
      ...pair(s => [
        S('cera', .24, -.1, -.08, s * .62, 2.8, .7, .8), S('team', .14, -.1, .06, s * .64, 3.6, .5, .8),
        S('glowB', .13, .3, -.24, s * .62, 1.8, .35, .9), S('glowB', .13, -.5, -.24, s * .62, 1.8, .35, .9),
        C('navy', .12, .15, .3, -.92, .02, s * .3, 0, 0, 1.57), S('glowB', .1, -1.06, .02, s * .3, .4, 1, 1),
      ]),
    ],
    tur: [
      'hull', [-.1, .2, 0], T('cera', [.95, .8], [.55, .46], .28, -.04, .1, 0), T('navy', [.4, .6], [.2, .4], .2, .32, .08, 0, 0, 0, -.35),
      trim(.4, 0, -.02, 0, .025), S('navy', .16, .2, .14, 0, 1, .7, 1.2), S('team', .16, -.18, .2, 0, 1.3, .4, 1.2),
    ],
    gun: [
      'tur', [.35, .08, 0], L('navy', .1, .08, [0, 0, 0], [.5, 0, 0]), L('silver', .055, .05, [.4, 0, 0], [1.15, 0, 0]),
      ...[.6, .8, 1].map(x => R('glowB', .075, .016, x, 0, 0, 0, 1.57)), S('glowB', .06, 1.18, 0, 0),
    ],
  },
  (P, u) => {
    const f = kick(u.a, .4);
    P.hull.y = sin(u.t * 1.8) * .05 - f * .03;
    P.hull.rz = -.07 * u.mv + f * .06;
    P.hull.rx = (u.sway || 0) * .18;
    P.gun.x = -f * .26;
    P.tur.ry = u.a > 3 ? sin(u.t * .5) * .25 : 0;
  },
  { h: 1.3, muzzle: [1.55, .85, 0] }
);
def(
  'e_wing',
  {
    body: [
      '', [0, .4, 0], S('cera', .24, .1, 0, 0, 3.2, .62, .8), S('navy', .15, .42, .09, 0, 1.7, .6, .75),
      S('glowB', .05, .7, .07, 0, 1.2, .5, 1),
      ...pair(s => [
        L('cera', .11, .03, [-.2, 0, s * .15], [.28, .02, s * 1.02]), L('gold', .025, .01, [-.05, .05, s * .2], [.36, .05, s * 1]),
        S('team', .1, .05, .06, s * .52, 1.2, .3, 2), L('silver', .025, .02, [.2, -.04, s * .82], [.72, -.04, s * .82]),
        C('navy', .1, .12, .44, -.5, .02, s * .2, 0, 0, 1.57), S('glowB', .095, -.74, .02, s * .2, .5, 1, 1),
        L('cera', .05, .015, [-.5, .08, s * .16], [-.78, .4, s * .3]),
      ]),
    ],
  },
  (P, u) => {
    P.body.y = sin(u.t * 1.8) * .06;
    P.body.rz = -.12 * u.mv + kick(u.a, .2) * .03;
    P.body.rx = sin(u.t * 1.3) * .07;
  },
  { h: 1, muzzle: [.7, .4, .82], side: 1 }
);
const engine = (x, y, z, r) => [
  C('navy', r, r * 1.15, r * 2.2, x, y, z, 0, 0, 1.57, 18), trim(r * 1.1, x - r, y, z, r * .12, 0, 1.57),
  S('glowB', r * .85, x - r * 1.15, y, z, .4, 1, 1),
];
const ports = (n, x0, dx, y, z) => Array.from({ length: n }, (_, i) => B('glowB', dx * .5, .025, .02, x0 + i * dx, y, z));
def(
  'e_frig',
  {
    body: [
      '', [0, .55, 0], S('cera', .36, .1, 0, 0, 3.7, .7, .9), S('navy', .3, 0, -.16, 0, 3.6, .5, .85),
      S('cera', .22, 1.1, .0, 0, 1.8, .6, .8), S('gold', .03, 1.48, .0, 0, 1, 1, 1),
      T('cera', [.62, .3], [.3, .2], .34, -.55, .36, 0, 0, 0, 0, -.08), B('glowB', .02, .05, .18, -.42, .45, 0),
      L('silver', .015, .006, [-.62, .5, 0], [-.7, .95, 0]),
      ...pair(s => [
        S('cera', .17, -.35, .02, s * .62, 3.6, .8, .8), L('cera', .1, .08, [-.1, 0, s * .25], [-.3, .02, s * .55]),
        S('team', .12, -.3, .12, s * .62, 3.6, .4, .8), ...engine(-1, .02, s * .62, .13), ...ports(7, -.55, .22, .06, s * .32),
        C('navy', .08, .1, .1, .5, .2, s * .16), L('silver', .03, .022, [.5, .24, s * .16], [.85, .24, s * .16]),
      ]),
      ...engine(-1.28, 0, 0, .17),
    ],
  },
  (P, u) => {
    P.body.y = sin(u.t * 1.1) * .07;
    P.body.rx = sin(u.t * .8) * .03;
    P.body.rz = -.05 * u.mv + kick(u.a, .2) * .015;
  },
  { h: 1.7, muzzle: [.85, .8, .16], side: 1 }
);
// Super unit of the Elites: the flagship. Built for the space between the stars, down here it covers half a village
const twin = (x, y, z, k = 1) => place(
  [
    C('navy', .15, .19, .1, 0, .05, 0, 0, 0, 0, 16), T('cera', [.34, .28], [.2, .2], .14, 0, .16, 0, 0, 0, 0, -.03),
    B('glowB', .02, .03, .1, .155, .18, 0),
    ...pair(q => [
      L('silver', .034, .028, [.1, .16, q * .07], [.52, .17, q * .07]), C('dark', .042, .042, .07, .52, .17, q * .07, 0, 0, 1.57),
      R('glowB', .036, .008, .36, .167, q * .07, 0, 1.57),
    ]),
  ],
  x, y, z, k
);
def(
  'e_dread',
  {
    body: [
      '', [0, .8, 0], T('cera', [1.1, 1.5], [.14, .2], 4.1, .35, 0, 0, 0, 0, -1.57),
      T('navy', [.7, 1.3], [.1, .16], 3.7, .3, -.2, 0, 0, 0, -1.57), S('cera', .7, -.9, .1, 0, 1.5, .75, 1.05),
      T('cera', [1.5, .8], [.9, .4], .42, -.75, .66, 0, 0, 0, 0, -.1), T('cera', [.62, .5], [.34, .3], .4, -.95, 1.04, 0),
      T('navy', [.8, .3], [.5, .2], .12, -.93, 1.28, 0), B('glowB', .03, .07, .34, -.66, 1.1, 0),
      L('silver', .02, .006, [-1.02, 1.3, 0], [-1.1, 2, 0]), L('gold', .03, .02, [-.2, .46, 0], [2.2, .1, 0]),
      ...pair(s => [
        T('cera', [1.5, .12], [.7, .06], .75, -1.05, 0, s * 1.05, s * 1.57, 0, 0, -.25), B('team', .9, .03, .3, -1.05, .08, s * 1),
        S('gold', .06, -.75, .05, s * 1.44, 3, .6, .6),
        ...ports(11, -.9, .24, .16, s * .56).map((p, i) => (p.g.ops.push(at(0, 0, -s * i * .038)), p)),
        ...ports(6, -1.15, .18, .66, s * .37), ...engine(-2, .06, s * .5, .24), ...twin(.1, .4, s * .32, .95),
        ...twin(-.85, .08, s * 1.02, 1.1),
        // gondolas: hangar in front, engine behind, tied to the hull by two wings
        T('cera', [.26, .3], [.2, .2], 1.9, -.35, -.52, s * .92, 0, 0, -1.57),
        T('navy', [.2, .24], [.12, .14], .5, .84, -.52, s * .92, 0, 0, -1.57), B('team', .7, .03, .16, -.4, -.38, s * .92),
        ...engine(-1.42, -.52, s * .92, .15), ...ports(8, -1.05, .18, -.5, s * 1.07),
        ...[-.9, .1].map(x => T('navy', [.34, .06], [.24, .05], .5, x, -.3, s * .76, s * -.75)),
        S('glowB', .06, 1.1, -.52, s * .92, .6, 1, 1),
      ]),
      ...twin(.95, .3, 0, 1), ...engine(-2.1, .06, 0, .32), L('navy', .14, .1, [.8, -.24, 0], [2.5, -.1, 0]),
      ...[1.5, 1.85, 2.2].map(x => R('glowB', .15, .025, x, -.17, 0, 0, 1.57)), S('glowB', .1, 2.54, -.1, 0),
      B('dark', .9, .02, .5, -.3, -.52, 0), B('glowB', .8, .012, .03, -.3, -.535, .2), B('glowB', .8, .012, .03, -.3, -.535, -.2),
    ],
    r1: [
      'body', [-.35, .1, 0], R('silver', 1.3, .045, 0, 0, 0, 0, 1.57, 0, 40),
      ...ringOf(6, a => [S('gold', .08, 0, ca(a) * 1.3, sa(a) * 1.3, 1.4, 1, 1), S('glowB', .035, .1, ca(a) * 1.3, sa(a) * 1.3)]),
    ],
  },
  (P, u) => {
    P.body.y = sin(u.t * .7) * .06;
    P.body.rx = sin(u.t * .5) * .015;
    P.body.rz = -.02 * u.mv + kick(u.a, .5) * .015;
    P.r1.rx = u.t * .35;
  },
  { h: 3.2, muzzle: [3.45, .95, 0] }
);
def(
  'e_pod',
  {
    body: [
      '', [0, .55, 0], C('cera', .3, .42, .8, 0, 0, 0, 0, 0, 0, 20), S('cera', .3, 0, .4, 0, 1, .7, 1), trim(.4, 0, -.28, 0, .03),
      ...ringOf(4, a => [
        B('glowB', .03, .4, .06, ca(a) * .37, .05, sa(a) * .37, 0, -a, .15),
        L('navy', .05, .03, [ca(a + .78) * .36, -.1, sa(a + .78) * .36], [ca(a + .78) * .62, -.52, sa(a + .78) * .62]),
      ]),
    ],
  },
  null, { h: 1.3 }
);
// Cargo cruiser: brings the houses of the Elites, one at a time, between its long arms
def(
  'e_haul',
  {
    body: [
      '', [0, 0, 0], T('cera', [.62, 1.0], [.2, .34], 3.4, .5, .5, 0, 0, 0, -1.57),
      T('navy', [.4, .7], [.16, .24], 3.1, .45, .28, 0, 0, 0, -1.57), T('cera', [1.3, .8], [.8, .44], .34, -.75, .86, 0),
      B('visor', .05, .08, .4, -.18, .92, 0, 0, 0, -.5), ...ports(9, -1.0, .24, .5, .5), ...ports(9, -1.0, .24, .5, -.5),
      T('team', [1.6, .5], [1.2, .3], .05, .7, .78, 0, 0, 0, -.1), L('silver', .025, .01, [-.9, 1, 0], [-1.1, 1.8, 0]),
      S('gold', .07, 2.22, .5, 0),
      ...pair(s => [
        T('cera', [3.2, .3], [2.6, .18], .24, -.1, .2, s * .92), T('navy', [2.9, .22], [3.1, .3], .16, -.1, .02, s * .92),
        ...[-1, 0, 1].map(x => L('cera', .1, .08, [x, .45, s * .3], [x, .24, s * .84])), ...engine(-1.75, .22, s * .92, .24),
        ...engine(-1.3, .62, s * .36, .2),
        ...[-1.25, 0, 1.05].map(x => [L('silver', .05, .035, [x, .0, s * .9], [x, -.34, s * .78]), S('glowB', .06, x, -.36, s * .77)]),
        T('navy', [.8, .06], [.36, .04], .6, -1.2, .5, s * 1.2, s * .9, 0, .2),
      ]),
      S('glowB', .16, 0, .14, 0, 1.4, .5, 1),
    ],
  },
  (P, u) => { P.body.y = sin(u.t * 1.1) * .06; P.body.rx = sin(u.t * .8) * .02; }, { h: 1.6 }
);
// The smallest body of the swarm: a blade, four legs and one eye
def(
  'r_mite',
  {
    body: [
      '', [0, .24, 0], T('gun', [.34, .24], [.16, .1], .13, 0, .04, 0), T('plate', [.2, .2], [.08, .04], .1, -.04, .12, 0),
      ...optic(.045, .16, .05), B('team', .1, .015, .08, -.05, .175, 0), L('char', .008, .004, [-.1, .14, 0], [-.18, .36, 0]),
      S('glowR', .014, -.18, .37, 0),
    ],
    bL: ['body', [.12, .02, -.08], L('gun', .025, .02, [0, 0, 0], [.1, .06, -.05]), spike(.03, [.1, .06, -.05], [.36, -.08, .02])],
    bR: ['body', [.12, .02, .08], L('gun', .025, .02, [0, 0, 0], [.1, .06, .05]), spike(.03, [.1, .06, .05], [.36, -.08, -.02])],
    ...legParts(2, { body: 'body', m: 'gun', m2: 'blade', len: .15, w: .1, up: .12, out: .16, y: .22, r: .026, joint: 'char' }),
  },
  (P, u) => {
    gait(P, u, 2, 9, .7);
    const f = swing(u.a, .3);
    P.body.y = abs(sin(u.w * 9)) * .04 * u.mv;
    P.body.rz = f * .3;
    P.bL.rz = f * 1.1 + .12 * sin(u.t * 3);
    P.bR.rz = f * 1.1 - .12 * sin(u.t * 3);
    P.bL.ry = f * .4;
    P.bR.ry = -f * .4;
  },
  { h: .6 }
);

// =============================== FINE DETAILS ===============================
// Small shapes are left out far away (SKIP), so they only cost something when the camera is close
const pilot = (x, y, z, k = 1) => place(
  [
    S('fair', .09, 0, .06, 0, .95, 1.1, .85), S('cera', .125, -.03, .1, 0, 1.02, 1, 1), B('visor', .02, .05, .17, .118, .085, 0),
    S('suit', .16, -.02, -.2, 0, .8, .8, 1.2), T('cera', [.1, .3], [.08, .22], .08, .02, -.13, 0),
  ],
  x, y, z, k
);
more('e_tank', {
  hull: [
    ...pair(s => [
      ...row(6, i => [B('dark', .02, .1, .012, -.62 + i * .24, .02, s * .855)]),
      ...bolts(Array.from({ length: 7 }, (_, i) => [-.7 + i * .22, .17, s * .5])), B('team', .3, .1, .012, .25, .06, s * .872),
      B('gold', .1, .03, .013, -.05, .07, s * .874), L('dark', .014, .012, [-.5, .22, s * .42], [.5, .24, s * .4]),
      ...row(4, i => [B('dark', .05, .012, .16, -.72 - i * .07, .2, s * .3)]), C('dark', .035, .035, .03, 1.04, .12, s * .34, 0, 0, 1.57),
      S('silver', .03, 1.055, .12, s * .34),
    ]),
    B('dark', .5, .012, .012, .55, .235, 0), ...bolts([[.95, .16, -.3], [.95, .16, .3], [.7, .23, -.32], [.7, .23, .32]]),
  ],
  tur: [
    C('cera', .15, .17, .05, -.16, .29, 0, 0, 0, 0, 16), B('dark', .1, .02, .03, -.16, .325, 0), R('dark', .17, .025, -.16, .27, 0, 1.57),
    T('cera', [.2, .3], [.16, .26], .03, -.38, .34, 0, 0, 0, -1),
    ...pair(s => [
      ...row(3, i => [C('dark', .028, .028, .1, .14 - i * .07, .16, s * .43, s * .9, 0, .5)]),
      ...bolts([[.1, .25, s * .2], [-.3, .25, s * .22]]),
    ]),
    L('dark', .01, .004, [-.4, .25, .26], [-.5, .95, .3]), C('dark', .035, .035, .1, .24, .26, -.18, 0, 0, 1.57),
    S('visor', .03, .3, .26, -.18),
  ],
  gun: [R('dark', .1, .02, .16, 0, 0, 0, 1.57), R('dark', .1, .02, .3, 0, 0, 0, 1.57), B('cera', .3, .05, .16, .22, .08, 0)],
});
more('e_wing', {
  body: [
    S('glassy', .13, .42, .13, 0, 2, .8, .8), ...pilot(.42, .03, 0, .7),
    ...pair(s => [
      ...row(5, i => [B('dark', .012, .012, .1, .12 + i * .05, .055, s * (.3 + i * .13))]), ...missile(.26, -.06, s * .62, 1),
      ...missile(.22, -.06, s * .45, 1), B('team', .16, .012, .05, -.42, .17, s * .06), B('dark', .2, .03, .02, .1, .09, s * .19),
      ...bolts([[-.1, .13, s * .12], [-.3, .13, s * .12]], .012),
    ]),
    L('dark', .01, .004, [.85, 0, 0], [1.1, 0, 0]),
  ],
});
more('e_frig', {
  body: [
    ...pair(s => [
      ...row(9, i => [B('dark', .02, .2, .012, -.9 + i * .22, .02, s * .325), B('cera', .12, .04, .03, -.85 + i * .22, .16, s * .28)]),
      ...row(5, i => [B('dark', .012, .012, .2, -.75 + i * .2, .16, s * .62)]),
      ...bolts(Array.from({ length: 8 }, (_, i) => [-.8 + i * .2, .1, s * .335])), B('team', .36, .1, .012, .55, .02, s * .315),
      L('silver', .012, .006, [-.4, .52, s * .1], [-.45, .8, s * .16]), C('dark', .06, .08, .12, .1, -.2, s * .16),
      L('silver', .02, .016, [.1, -.26, s * .16], [.38, -.28, s * .16]),
      ...row(4, i => [B('dark', .06, .012, .1, -1.05 + i * .02, .12 - i * .06, s * .3)]),
    ]),
    T('cera', [.3, .2], [.2, .12], .1, .55, .26, 0), ...ports(5, .42, .06, .28, .1), R('dark', .3, .012, .9, 0, 0, 0, 1.57),
  ],
});
more('e_dread', {
  body: [
    ...pair(s => [
      ...row(12, i => [
        B('dark', .02, .16, .02, -1.5 + i * .24, .02, s * (.66 - i * .044)),
        B('cera', .14, .06, .05, -1.45 + i * .24, .26 - i * .012, s * (.36 - i * .02)),
      ]),
      ...row(7, i => [T('navy', [.16, .1], [.1, .06], .08, -.2 + i * .28, .36 - i * .03, s * .1)]),
      ...row(5, i => [B('dark', .012, .02, .5, -1.45 + i * .2, .07, s * 1)]),
      ...bolts(Array.from({ length: 9 }, (_, i) => [-1.4 + i * .15, .85, s * .3]), .018),
      L('silver', .014, .005, [-1, 1.25, s * .16], [-1.1, 1.7, s * .3]), B('team', .5, .14, .014, .6, .12, s * .36, 0, s * .18, 0),
      C('dark', .09, .12, .14, -.6, -.36, s * .4), L('silver', .03, .022, [-.6, -.42, s * .4], [-.2, -.46, s * .4]),
    ]),
    ...ports(6, -1.05, .1, .92, .21), ...ports(6, -1.05, .1, .92, -.21), T('cera', [.5, .3], [.3, .16], .16, .35, .4, 0),
    C('dark', .12, .14, .05, -.95, 1.26, 0), S('silver', .1, -.95, 1.32, 0, 1, .5, 1),
  ],
});
// Robots: cables, rams, bolts and vents
more('r_auto', {
  torso: [
    ...pair(s => [
      L('silver', .012, .012, [.06, .06, s * .09], [-.02, -.02, s * .06]), hose(.014, [-.24, .1, s * .1], [.02, .0, s * .12]),
      ...row(4, i => [B('char', .05, .012, .05, -.265, .2 + i * .05, s * .06)]), ...bolts([[.19, .36, s * .12], [.17, .2, s * .08]], .012),
    ]),
    S('glowR', .02, .175, .3, 0, .5, 1.6, 1),
  ],
  head: [
    ...pair(s => [hose(.01, [-.06, .04, s * .07], [-.1, -.08, s * .05]), S('silver', .012, .07, .15, s * .08)]),
    ...row(4, (i, z) => [B('blade', .012, .03, .012, .115, .03, z * .035)]),
  ],
  legL: [L('silver', .014, .014, [-.04, -.03, .02], [-.03, -.22, .02]), ...bolts([[.06, -.05, .06], [.06, -.05, -.06]], .011)],
  legR: [L('silver', .014, .014, [-.04, -.03, -.02], [-.03, -.22, -.02]), ...bolts([[.06, -.05, .06], [.06, -.05, -.06]], .011)],
  shinL: [L('silver', .012, .012, [-.03, -.02, 0], [-.02, -.2, 0])], shinR: [L('silver', .012, .012, [-.03, -.02, 0], [-.02, -.2, 0])],
  armR: [hose(.012, [.05, -.02, .04], [.26, -.12, .05]), ...row(4, i => [B('char', .02, .06, .1, .2 + i * .06, -.17, 0)])],
});
more('r_tri', {
  head: [
    ...pair(s => [
      ...row(5, i => [B('char', .05, .02, .02, -.34 + i * .07, .1, s * .33)]),
      ...bolts([[.24, .1, s * .2], [.0, .3, s * .12], [-.2, .3, s * .12]], .016), hose(.02, [-.3, .1, s * .26], [.05, -.1, s * .28]),
      L('silver', .018, .018, [-.05, -.1, s * .12], [.2, -.14, s * .2]),
    ]),
    ...row(3, i => [B('glowR', .02, .02, .05, -.42, .02 + i * .06, 0)]),
  ],
  hip: ringOf(6, a => [S('silver', .02, ca(a) * .19, .02, sa(a) * .19)]),
  ...Object.fromEntries([0, 1, 2].map(i => {
    const a = i * 2.0944, c = ca(a), s = sa(a);
    return [
      `l${i}`,
      [L('silver', .025, .025, [c * .14, -.05, s * .14], [c * .42, .3, s * .42]), hose(.018, [c * .1, .08, s * .1], [c * .5, .5, s * .5])],
    ];
  })),
});
more('r_thresh', {
  hull: [
    ...pair(s => [
      ...bolts(Array.from({ length: 6 }, (_, i) => [-.5 + i * .2, .22, s * .39]), .018), hose(.022, [-.5, .2, s * .3], [.3, .3, s * .34]),
      ...row(5, i => [B('char', .03, .1, .02, -.45 + i * .07, .36, s * .37)]),
    ]),
    B('char', .02, .06, .4, .6, .28, 0), ...row(5, (i, z) => [spike(.022, [.6, .24, z * .22], [.74, .18, z * .24])]),
  ],
  hop: [...pair(s => [...row(4, i => [S('silver', .018, -.24 + i * .16, .3, s * .35)])])],
});
more('r_moloch', {
  hull: [
    ...pair(s => [
      ...bolts(Array.from({ length: 10 }, (_, i) => [-1.2 + i * .24, .74, s * .72]), .026),
      ...row(6, i => [B('char', .1, .03, .04, -1.05 + i * .13, 1.2, s * .5)]), hose(.04, [-1.2, .5, s * .7], [-.2, .9, s * .68]),
      hose(.03, [-1.05, 1.1, s * .5], [-.2, 1.2, s * .5]), L('silver', .035, .035, [.9, .3, s * .6], [1.45, .15, s * .66]),
    ]),
    ...row(6, (i, z) => [B('glowO', .03, .06, .08, 1.02, .62, z * .4)]),
  ],
  gun: [...pair(s => [...bolts([[-.1, .28, s * .3], [-.1, .28, s * .7]], .025), hose(.03, [-.1, .0, s * .5], [-.1, -.3, s * .3])])],
});
more('r_weld', {
  body: [...pair(s => [...bolts([[.16, .1, s * .1], [-.14, .1, s * .1]], .012), hose(.014, [-.1, .0, s * .12], [.06, -.16, s * .05])])],
});
// Survivors: pouches, buckles, seams
for (const id of ['s_gun', 's_gun_b', 's_gun_c', 's_gun_d']) more(id, {
  hip: [
    ...[-.1, .12].map(z => S('cloth', .04, .15, .02, z, .7, 1, 1)), L('rope', .01, .01, [.1, .04, .15], [.12, -.12, .17]),
    L('blade', .02, .006, [.0, -.02, -.19], [-.02, -.24, -.2]),
  ],
  torso: [...row(5, i => [C('brass', .013, .013, .05, .2 - i * .004, .16, -.09 + i * .04)]), S('bone', .022, .17, .41, .0)],
});
more('s_beast', {
  body: [
    ...pair(s => [
      ...row(4, i => [S('brass', .025, .1 - i * .14, .34, s * .5)]), B('leather', .16, .18, .08, -.34, .16, s * .5),
      L('bone', .02, .006, [.4, .42, s * .3], [.44, .28, s * .4]),
    ]),
    L('hide', .02, .012, [.3, .46, .0], [.62, .32, .0]),
  ],
  head: [
    L('hide', .012, .01, [.3, -.02, -.12], [.05, .16, -.2]),
    ...[0, 1, 2].map(i => L('pink', .012, .008, [.1 + i * .05, .12, -.18], [.16 + i * .05, -.02, -.19])),
  ],
});
for (const id of ['s_tank', 's_tank_b', 's_tank_c', 's_tank_d']) more(id, {
  hull: [
    ...pair(s => [
      ...bolts(Array.from({ length: 6 }, (_, i) => [-.45 + i * .2, .22, s * .4]), .02, 'brass'),
      L('rope', .016, .016, [-.5, .4, s * .5], [.3, .34, s * .46]), L('wood', .02, .02, [-.4, .28, s * .56], [.4, .28, s * .56]),
      S('iron', .045, .46, .28, s * .56, .6, 1.2, 1),
    ]),
    R('dark', .13, .05, -.86, .3, 0, 0, 1.4),
  ],
  tur: [
    B('leather', .14, .1, .2, -.44, .16, .28), S('iron', .05, .0, .42, .28, 1, .6, 1), C('iron', .1, .11, .04, -.2, .42, .2),
    L('iron', .012, .012, [-.25, .45, .2], [-.15, .45, .2]),
  ],
});

// =============================== BUILDINGS ===============================
// stove pipe with a rain cap
const chim = (x, z, h, r = .16) => [
  C('rust', r * .62, r * .7, h, x, h / 2, z), C('iron', r * .74, r * .74, .1, x, h * .55, z),
  C('char', r * .3, r * 1.05, r * .6, x, h + r * .75, z),
  ...[0, 2.1, 4.2].map(a => L('iron', .012, .012, [x + ca(a) * r * .6, h - .02, z + sa(a) * r * .6], [
    x + ca(a) * r * .7, h + r * .5, z + sa(a) * r * .7,
  ])),
];
const riv = (w, d, y) => [
  B('wood', w, .09, .1, 0, y, d / 2), B('wood', w, .09, .1, 0, y, -d / 2), B('dry', .1, .09, d, w / 2, y, 0),
  B('dry', .1, .09, d, -w / 2, y, 0),
];
const slab = (s, h = .22) => [B('dark', s * .96, h, s * .96, 0, h / 2, 0), ...riv(s * .97, s * .97, h)];
const win = (x, y, z, w = .3, side = 0) => B('glowO', side ? .05 : w, .22, side ? w : .05, x, y, z);
const kb = (id, h, smoke, parts, anim, o) => def(id, parts, anim, { h, smoke, ...o });
// Homes out of planks, shipping containers and corrugated iron
// container
const box2 = (m, w, h, d, x, y, z, ry = 0) => place(
  [
    B(m, w, h, d, 0, 0, 0),
    ...Array.from({ length: Math.round(w / .16) }, (_, i) => B(m, .06, h * .86, d + .05, -w / 2 + .1 + i * .16, 0, 0)),
    ...[-1, 1].flatMap(a => [-1, 1].map(b => B('iron', .07, h + .03, .07, a * w / 2, 0, b * d / 2))),
  ],
  x, y, z, 1, 0, ry, 0
);
// corrugated iron
const sheet = (m, w, d, x, y, z, rx = 0, rz = 0) => place(
  [
    B(m, w, .04, d, 0, 0, 0),
    ...Array.from({ length: Math.round(w / .17) }, (_, i) => B(m, .07, .05, d * .99, -w / 2 + .1 + i * .17, .03, 0)),
  ],
  x, y, z, 1, rx, 0, rz
);
const boards = (w, h, x, y, z, side = 0) => Array.from({ length: Math.round(w / .2) }, (_, i) => {
  const k = -w / 2 + .1 + i * .2, H = h * (.94 + (i * 7 % 5) * .025);
  return B(i % 3 === 1 ? 'dry' : 'wood', side ? .04 : .18, H, side ? .18 : .04, x + (side ? 0 : k), y + H / 2, z + (side ? k : 0));
});
kb(
  's_hq', 3.8, [[-.55, 2.75, -.7, .24], [1.4, 1.1, 1.15, .14]],
  {
    base: [
      '', [0, 0, 0], ...slab(4, .3), B('dark', 2.1, 1.2, 1.9, -.1, .9, -.2), ...boards(2.2, 1.25, -.1, .3, .78),
      ...boards(2.2, 1.25, -.1, .3, -1.17), ...boards(1.9, 1.25, 1, .3, -.2, 1), ...sheet('rust', 2.6, 1.25, -.1, 1.72, .38, .36),
      ...sheet('plate', 2.6, 1.25, -.1, 1.72, -.78, -.36), B('team', 1, .03, .8, -.1, 1.8, .4, .36), ...chim(-.55, -.7, 2.6, .2),
      ...box2('denim', .95, .85, 1.9, -1.42, .75, -.3), ...box2('olive', 1.7, .7, .85, -1.0, 1.55, -1.25, .18),
      B('team', .03, .5, .8, -1.93, .8, -.2), win(-.75, 1.05, .82, .34), win(.55, 1.05, .82, .34), win(-1.42, .85, .69, .3),
      B('glowO', .5, .75, .04, -.1, .7, .81),
      ...pair(k => [
        L('wood', .08, .07, [k * .62, .3, 1.68], [k * .58, 1.32, 1.66]), L('rope', .015, .015, [k * .58, 1.25, 1.66], [k * .75, 1.6, .9]),
      ]),
      B('wood', 1.6, .13, .15, 0, 1.3, 1.66), ...sheet('rust', 1.4, .9, 0, 1.42, 1.22, .12), C('rust', .2, .19, .55, 1.4, .58, 1.15),
      S('glowO', .15, 1.4, .86, 1.15, 1, .6, 1),
      // lookout
      ...pair(a => pair(b => [
        L('wood', .07, .06, [1.25 + a * .5, .3, -1.2 + b * .5], [1.25 + a * .4, 2.75, -1.2 + b * .4]),
        L('dry', .03, .03, [1.25 + a * .48, .7, -1.2 + b * .48], [1.25 - a * .42, 1.9, -1.2 + b * .42]),
      ])),
      B('wood', 1.15, .08, 1.15, 1.25, 2.72, -1.2), ...boards(1.1, .4, 1.25, 2.76, -.65), ...boards(1.1, .4, .7, 2.76, -1.2, 1),
      ...pair(a => L('wood', .035, .035, [1.25 + a * .5, 2.7, -1.7], [1.25 + a * .5, 3.7, -1.7])),
      ...pair(a => L('wood', .035, .035, [1.25 + a * .5, 2.7, -.7], [1.25 + a * .5, 3.55, -.7])),
      B('cloth', 1.3, .05, 1.3, 1.25, 3.66, -1.2, -.15), man(1.25, 2.74, -1.2, .95, -.8, 'olive', { hair: 'chest', beard: 1 }),
    ],
    lamp: ['base', [.78, 3.3, -.72], C('iron', .12, .2, .26, .05, 0, 0, 0, 0, 1.4), S('glowO', .16, .17, -.02, 0, .4, 1, 1)],
    flag: [
      'base', [-1.75, 1.2, .55], L('wood', .035, .025, [0, 0, 0], [0, 2.1, 0]), B('team', .85, .5, .025, .45, 1.8, 0),
      S('bone', .09, .45, 1.82, .02, 1, 1, .4),
    ],
  },
  (P, u) => {
    P.lamp.ry = -.8 + sin(u.t * .5) * 1.1;
    P.flag.ry = sin(u.t * 1.1) * .4;
    P.flag.rx = sin(u.t * 2.3) * .03;
  }
);
kb(
  's_sup', 1.9, [[.55, 1.75, -.35, .16]],
  {
    base: [
      '', [0, 0, 0], ...slab(2), ...box2('olive', 1.5, .8, .9, -.05, .64, -.2), ...sheet('rust', 1.75, 1.2, -.05, 1.2, -.15, .1),
      ...chim(.55, -.35, 1.65, .15), B('glowO', .34, .22, .02, .3, .75, .265), B('wood', .34, .6, .04, -.35, .55, .28),
      B('team', .6, .03, .9, -.4, 1.25, -.15, .1), ...pair(k => L('wood', .035, .03, [k * .85, .2, .85], [k * .85, 1.1, .85])),
      L('rope', .01, .01, [-.85, 1.05, .85], [.85, 1.05, .85]),
    ],
    v: ['base', [0, 1.05, .85], wash('wool', -.5, 0, 0, .3, .42), wash('denim', -.12, 0, 0, .24, .5), wash('cloth', .3, 0, 0, .36, .34)],
  },
  (P, u) => { P.v.rx = sin(u.t * 1.6) * .16; }
);
kb(
  's_gas', 2.6, [[-1, 2.2, -1, .25]],
  {
    base: [
      '', [0, 0, 0], ...slab(3), C('dark', .75, .95, .5, 0, .45, 0), C('aether', .55, .55, .1, 0, .7, 0),
      ...ringOf(4, a => [L('iron', .1, .07, [ca(a + .78) * 1.2, .2, sa(a + .78) * 1.2], [ca(a + .78) * .35, 2.2, sa(a + .78) * .35])]),
      ...chim(-1.05, -1.05, 2.1, .16), C('copper', .3, .3, .9, 1, .6, -1), S('copper', .3, 1, 1.05, -1), B('team', .7, .3, .06, 0, .4, 1.4),
    ],
    beam: ['base', [0, 2.2, 0], B('brass', 1.7, .16, .2, 0, 0, 0), C('dark', .16, .16, .3, 0, 0, 0, 1.57)],
    rod: ['base', [.7, 1.4, 0], C('iron', .07, .07, 1.4, -.5, 0, 0), C('brass', .2, .2, .2, -.5, -.5, 0)],
  },
  (P, u) => { P.beam.rz = sin(u.t * 2) * .22; P.rod.y = sin(u.t * 2) * .28; }
);
kb(
  's_bar', 2.2, [[-1.1, 2.2, -.9, .25]],
  {
    base: [
      '', [0, 0, 0], ...slab(3), B('iron', 2.4, 1.1, 1.9, -.1, .75, -.2),
      sh(new THREE.CylinderGeometry(.95, .95, 2.4, 12, 1, false, 0, Math.PI), 'rust', -.1, 1.3, -.2, 0, 0, 1.57, 1, 1, 1),
      ...[-1.1, -.35, .4, 1].map(x => R('brass', .97, .05, x, 1.3, -.2, 0, 1.57)), B('dark', .9, .9, .2, .2, .6, .8), win(-.8, .8, .77),
      win(1, .8, .77, .2), ...chim(-1.15, -1.05, 2.1, .16), B('team', .06, .7, .6, 1.13, .85, -.2),
    ],
    door: ['base', [.2, .6, .9], B('brass', .7, .8, .08, 0, 0, 0), B('dark', .06, .8, .1, 0, 0, 0)],
    flag: ['base', [1.15, 1.5, .8], C('dark', .03, .03, 1.4, 0, 0, 0), B('team', .5, .32, .02, .27, .5, 0)],
  },
  (P, u) => { P.flag.ry = sin(u.t * 1.3) * .35; P.door.y = u.wk * (.4 + sin(u.t * 1.5) * .3); }
);
kb(
  's_tech', 2.4, [[-.95, 2.05, -.95, .15]],
  {
    base: [
      '', [0, 0, 0], ...slab(3), B('dark', 1.7, 1.05, 1.4, -.35, .75, -.45), ...boards(1.8, 1.1, -.35, .22, .27),
      ...boards(1.4, 1.1, .52, .22, -.45, 1), ...sheet('plate', 2.05, 1.8, -.35, 1.42, -.4, .16),
      B('team', .8, .03, .9, -.7, 1.48, -.35, .16), ...chim(-.95, -.95, 1.9, .14), win(-.75, .85, .3, .4),
      B('glowV', .3, .22, .04, .1, .85, .29), ...sheet('rust', 1.2, 1.7, 1.0, 1.32, -.05, 0, -.12),
      ...pair(k => L('wood', .045, .04, [1.42, .2, -.05 + k * .75], [1.42, 1.25, -.05 + k * .75])), B('wood', .75, .08, 1.3, 1.02, .5, .0),
      ...pair(k => B('dry', .06, .3, .06, 1.3, .35, k * .55)),
      ...[0, 1, 2].map(i => [C('glass', .06, .06, .2, .8 + i * .16, .64, -.42), S('glowV', .035, .8 + i * .16, .62, -.42)]),
      L('iron', .04, .025, [-.1, 1.5, -.7], [-.1, 2.6, -.7]),
      ...[0, 2.1, 4.2].map(a => L('rope', .01, .01, [-.1, 2.4, -.7], [-.1 + ca(a) * .8, 1.45, -.7 + sa(a) * .7])),
    ],
    dish: [
      'base', [-.1, 2.45, -.7],
      ...place(
        [
          S('plate', .42, 0, 0, 0, 1, .28, 1), S('char', .37, 0, .06, 0, 1, .22, 1), L('iron', .015, .015, [0, .05, 0], [0, .4, 0]),
          S('glowO', .035, 0, .42, 0),
        ],
        .12, 0, 0, 1, 0, 0, -1.1
      ),
    ],
  },
  (P, u) => { P.dish.ry = sin(u.t * .3) * 2 + u.wk * u.t; }
);
kb(
  's_fac', 2.6, [[-1, 2.8, -1, .3], [-.3, 2.8, -1, .3]],
  {
    base: [
      '', [0, 0, 0], ...slab(3), B('iron', 2.6, 1.3, 1.6, 0, .85, -.4), B('rust', 2.7, .2, 1.7, 0, 1.58, -.4), ...chim(-1, -1, 2.7, .2),
      ...chim(-.3, -1, 2.7, .2), B('dark', 1.6, .95, .15, .3, .7, .42), B('glowO', 1.4, .1, .1, .3, 1.24, .45), win(-1, .9, .42, .3),
      B('team', .06, .6, 1, 1.33, .9, -.4), ...[-.5, .3, 1.1].map(x => B('iron', .12, .1, 1.2, x, .28, .95)),
    ],
    ham: ['base', [.3, 1.6, .8], B('dark', .5, .5, .4, 0, 0, 0), C('brass', .1, .1, 1, 0, .6, 0)],
    arm: [
      'base', [1.05, 1.7, -.2], L('wood', .06, .05, [0, 0, 0], [0, .9, 0]), L('wood', .05, .04, [0, .85, 0], [.1, .95, 1.3]),
      L('rope', .012, .012, [0, .9, -.3], [.1, .95, 1.2]), L('rope', .012, .012, [.1, .93, 1.25], [.1, .1, 1.25]),
      S('iron', .08, .1, .08, 1.25), C('rust', .14, .14, .3, .1, -.12, 1.25),
    ],
  },
  (P, u) => {
    const h = (u.t * .7) % 1;
    P.ham.y = u.wk ? (h < .8 ? h * .5 : (1 - h) * 2) - .35 : .1;
    P.arm.ry = sin(u.t * (.4 + u.wk * .5)) * .5;
  }
);
kb(
  's_air', 3.4, [[-1.6, 2.4, 1.4, .3]],
  {
    base: [
      '', [0, 0, 0], ...slab(4, .3), B('iron', 1.4, 1, 1.6, -1, .8, .8), ...chim(-1.6, 1.4, 2.3, .2),
      ...[[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5]].map(([x, z]) => L('iron', .13, .08, [x, .3, z], [x * .75, 3.1, z * .75])),
      B('brass', 3, .12, .12, 0, 2.6, -1.2), B('brass', .12, .12, 3, 1.2, 2.6, 0), win(-1, .9, 1.62), B('team', .9, .4, .05, -1, 1.1, 1.64),
      C('dark', 1, 1, .1, .4, .35, -.3, 0, 0, 0, 20), R('glowO', .8, .04, .4, .42, -.3, 1.57),
    ],
    ball: ['base', [.4, 1.7, -.3], S('leather', .7, 0, 0, 0, 1.4, .75, .8), R('brass', .54, .03, 0, 0, 0, 0, 1.57)],
    crane: [
      'base', [1.2, 2.75, -1.2], C('dark', .2, .2, .2, 0, 0, 0), L('brass', .07, .05, [0, .05, 0], [-1.4, .3, .5]),
      L('dark', .015, .015, [-1.4, .3, .5], [-1.4, -.5, .5]),
    ],
  },
  (P, u) => {
    P.ball.y = sin(u.t) * .1;
    P.ball.s = u.wk ? .5 + ((u.t * .05) % .5) : .8;
    P.crane.ry = sin(u.t * .5) * .6;
  }
);
kb(
  's_tur', 1.9, [],
  {
    base: [
      '', [0, 0, 0], ...slab(2), C('iron', .45, .7, .9, 0, .6, 0, 0, 0, 0, 8), R('brass', .5, .06, 0, 1.05, 0, 1.57),
      B('team', .4, .3, .05, 0, .55, .68),
    ],
    aim: ['base', [0, 1.2, 0], S('iron', .42, 0, .1, 0, 1, .75, 1), B('glowO', .05, .06, .3, .38, .2, 0)],
    gun: [
      'aim', [.2, .12, 0],
      ...[-.2, .2].flatMap(z => [L('dark', .08, .06, [0, 0, z], [.85, 0, z]), C('brass', .09, .09, .1, .8, 0, z, 0, 0, 1.57)]),
    ],
  },
  (P, u) => { P.aim.ry = u.a < 4 ? -u.aim : -u.t * .4; P.gun.x = -kick(u.a, .15) * .18; }, {}
);

kb(
  's_spit', 2, [],
  {
    base: [
      '', [0, 0, 0], ...slab(2), C('gun', .5, .62, .22, 0, .3, 0, 0, 0, 0, 12),
      ...ringOf(5, a => L('wood', .05, .045, [ca(a) * .72, .16, sa(a) * .72], [ca(a) * .36, .46, sa(a) * .36])),
      B('team', .4, .2, .04, 0, .36, .66, -.3), ...bags(9, i => [ca(i / 9 * 6.283) * .82, .3, sa(i / 9 * 6.283) * .82]),
    ],
    cage: ['base', [0, .44, 0], ...place(PRESS.cage, 0, 0, 0, 1.12)], toad: ['cage', [0, .36, 0], ...put(PRESS.toad, 0, 0, 0, 1.12)],
    plate: ['cage', [0, .68, 0], ...place(PRESS.plate, 0, 0, 0, 1.12)],
  },
  (P, u) => {
    const q = swing(u.a, .7);
    P.cage.ry = u.a < 5 ? -u.aim : -u.t * .15;
    P.plate.y = -q * .17 + sin(u.t * .7) * .012;
    P.plate.ry = -q * 3;
    P.toad.s = 1 + q * .16 + sin(u.t * 3) * .02;
    P.toad.rz = -q * .1;
    P.toad.ry = nz(u.t * 5, 3) * .04;
  },
  { flesh: true, ...PERSON, body: 'machine', zone: null, diag: 1.9, muzzle: [.7, .85, 0] }
);
// Traps. Flat, dirty and nearly invisible until it is too late
const jaw = s => [
  'base', [0, .05, 0],
  ...Array.from({ length: 11 }, (_, i) => {
    const a = -1.45 + i * .29, x = sa(a) * .36, z = ca(a) * .36 * s;
    return [
      L('rust', .03, .03, [x, 0, z], [sa(a + .29) * .36, 0, ca(a + .29) * .36 * s]),
      spike(.034, [x, .01, z], [x * .93, .15, z * .93], i % 3 ? 'iron' : 'blade'),
    ];
  }).flat(),
];
def(
  's_jaw',
  {
    base: [
      '', [0, 0, 0], C('char', .2, .22, .04, 0, .03, 0, 0, 0, 0, 12), C('rust', .12, .12, .03, 0, .06, 0, 0, 0, 0, 8),
      B('iron', .9, .035, .07, 0, .03, 0), ...pair(s => C('gun', .05, .05, .1, s * .38, .05, 0, 1.57)),
      ...Array.from({ length: 5 }, (_, i) => R('iron', .035, .01, -.45 - i * .055, .03, i % 2 * .02, i % 2 * 1.57)),
      L('wood', .035, .012, [-.72, .16, 0], [-.72, -.06, 0]), S('team', .03, .43, .07, 0),
    ],
    jl: jaw(-1), jr: jaw(1),
  },
  (P, u) => {
    const shut = u.open ? Math.max(0, 1 - Math.max(0, u.a - 4) / 9) : 0, k = u.a < .1 ? u.a / .1 : u.open ? shut : 0;
    P.jl.rx = k * 1.35;
    P.jr.rx = -k * 1.35;
  },
  { h: .5 }
);
def(
  's_mine',
  {
    base: [
      '', [0, 0, 0], C('rust', .3, .34, .16, 0, .06, 0, 0, 0, 0, 16), C('iron', .24, .3, .05, 0, .16, 0, 0, 0, 0, 16),
      ...ringOf(8, a => S('iron', .022, ca(a) * .3, .13, sa(a) * .3)),
      ...ringOf(5, a => spike(.018, [ca(a + .3) * .28, .1, sa(a + .3) * .28], [ca(a + .3) * .42, .16, sa(a + .3) * .42], 'iron')),
      R('rope', .33, .018, 0, .06, 0, 1.57), S('team', .025, .16, .19, 0),
    ],
    lamp: ['base', [0, .2, 0], C('char', .07, .08, .05, 0, 0, 0), S('glowO', .035, 0, .035, 0)],
  },
  (P, u) => { P.lamp.s = 1 + Math.max(0, sin(u.t * 4)) * .25; }, { h: .5 }
);
def(
  's_jar',
  {
    base: [
      '', [0, 0, 0], ...ringOf(7, a => L('dry', .03, .02, [ca(a) * .34, .02, sa(a) * .34], [ca(a) * .16, .13, sa(a) * .16])),
      C('glass', .15, .2, .3, 0, .2, 0, 0, 0, 0, 16), C('glowG', .13, .17, .2, 0, .17, 0, 0, 0, 0, 14),
      C('leather', .12, .13, .05, 0, .37, 0), R('rope', .125, .014, 0, .35, 0, 1.57),
      ...pair(s => S('toad', .045, .02 + s * .04, .2, s * .05, 1, .7, 1)), B('team', .1, .1, .01, .0, .2, .19),
    ],
  },
  (P, u) => { P.base.rz = sin(u.t * 2.3) * .015; }, { h: .5 }
);

const crate = (x, z, s = .3, a = .3) => [
    B('wood', s, s, s, x, s / 2 + .22, z, 0, a, 0), B('dark', s * 1.03, s * .12, s * 1.03, x, s / 2 + .22, z, 0, a, 0),
  ],
  fence = (x, z, len, side) => Array.from({ length: Math.round(len / .2) }, (_, i) => {
    const k = i * .2 - len / 2 + .1, h = .5 + (i * 7 % 5) * .07;
    return B(
      i % 4 === 1 ? 'rust' : 'wood', side ? .04 : .17, h, side ? .17 : .04, x + (side ? 0 : k), .2 + h / 2, z + (side ? k : 0), 0, 0,
      (i % 3 - 1) * .05
    );
  });
more('s_hq', {
  base: [
    ...fence(1.2, 1.86, 1.1), ...fence(-1.2, 1.86, 1.1), ...fence(1.86, 0, 2.6, 1),
    ...bags(9, i => [-.7 + (i % 5) * .34 + (i > 4 ? .17 : 0), .36 + (i > 4 ? .12 : 0), 1.98]), ...crate(1.5, 1.45),
    ...crate(-1.5, -.1, .36, .8),
  ],
});
more('s_sup', {
  base: [B('cloth', 1.2, .04, .8, .1, 1.1, -.85, -.5, 0, 0), ...crate(.72, -.7, .26), ...bags(4, i => [-.6 + i * .3, .3, .95])],
});
more('s_bar', {
  base: [
    ...fence(-.7, 1.36, 1.3), ...bags(7, i => [.5 + (i % 4) * .28, .3 + (i > 3 ? .12 : 0), 1.36]), ...crate(-1.2, .95, .34),
    B('plate', .6, .5, .04, -.9, 1.2, .77, 0, 0, .12),
  ],
});
more('s_fac', {
  base: [
    B('plate', .9, .5, .05, -.7, .8, .43, 0, 0, -.08), C('gun', .36, .36, .1, -.95, .3, 1.05, .2, 0, .1),
    S('plate', .3, 1.05, .4, 1.1, 1, .8, 1), C('dark', .12, .12, .06, 1.3, .45, 1.2, 0, 0, 1.57),
    L('gun', .07, .05, [.3, .25, 1.35], [.95, .35, 1.25]), ...tread(1.35, .8, .26, .2).map(s => (s.g.translate(-.9, .4, 0), s)),
    ...crate(1.2, .7, .28),
  ],
});
more('s_tech', {
  base: [
    ...crate(-1.15, 1.1, .32), ...crate(1.15, 1.15, .26, .9), B('plate', .5, .4, .04, .9, .7, .8, 0, .785, .1),
    L('rope', .02, .02, [-.9, 1.3, .3], [-1.3, .3, .9]),
  ],
});
more('s_air', {
  base: [
    ...fence(1.2, 1.88, 1.2), ...crate(1.6, 1.4, .36), B('cloth', 1.2, .05, .7, .5, .45, 1.3, 0, .2, 0),
    ...bags(4, i => [-.2 + i * .28, .4, 1.8]),
  ],
});
more('s_tur', {
  base: [
    ...bags(12, i => { const a = i / 12 * 6.283; return [ca(a) * .82, .32 + (i % 2) * .08, sa(a) * .82]; }),
    B('plate', .5, .3, .04, 0, .8, .58, -.2, 0, .1),
  ],
  aim: [B('rust', .4, .4, .04, .05, .15, .43, 0, 0, .15)],
});
const trophy = (x, z, h = 1.1) => [L('wood', .03, .035, [x, .2, z], [x, h, z]), ...place(autoHead('coal'), x, h, z, 1.3, 0, .6)];
more('s_hq', { base: [...trophy(1.75, 1.75, 1.3), ...trophy(-1.75, 1.75, 1.2), ...place(skull('glowO'), 0, 1.36, 1.72, 1.3, 0, -1.57)] });
more('s_bar', { base: [...place(skull(), .2, 1.3, .92, 1.1, 0, -1.57), ...trophy(1.35, 1.35, .95)] });
more('s_tur', { base: [...place(skull(), 0, .72, .62, .8, 0, -1.57)], aim: [T('plate', [.6, .5], [.4, .3], .24, -.05, .3, 0)] });
more('s_fac', { base: [...place(triHead('coal'), -.6, .62, 1.05, .8, .2, .5, .1), ...place(rShin, .7, .35, 1.3, 1.6, 0, .4, 1.4)] });
more('s_tech', { base: [...place(autoTorso, 1.05, .45, .55, 1.1, .2, .8, 0), ...place(autoHead('glowO'), .98, .9, .5, 1.1, 0, .4)] });
more('s_air', { ball: [S('membrane', .66, .02, .02, 0, 1.42, .74, .8), ...[-.5, .5].map(x => R('bone', .42, .04, x, 0, 0, 0, 1.57))] });

const roots = (n, r, m = 'sinew', w = .13) => ringOf(n, (a, i) => {
  const k = r * (1 + (i * 37 % 10) / 50);
  return [
    L(m, w, w * .7, [ca(a) * k * .45, .45, sa(a) * k * .45], [ca(a) * k * .8, .18, sa(a) * k * .8]),
    L(m, w * .7, .02, [ca(a) * k * .8, .18, sa(a) * k * .8], [ca(a + .15) * k * 1.12, -.02, sa(a + .15) * k * 1.12]),
  ];
});
const beat = u => sin(u.t * 2.2) * .5 + sin(u.t * 4.4) * .25;
// thorns grow in curves
const bent = l => l.flat(9).flatMap(s => {
  if (s.m !== 'bone' || s.d?.y !== 'limb' || s.d.l < .45) return [s];
  const { l: n, r0, r1 } = s.d,
    M = s.g.ops.reduce((a, o) => o.clone().multiply(a), new THREE.Matrix4()),
    P = t => new THREE.Vector3(0, (t - .5) * n, 0).applyMatrix4(M),
    a = P(0), out = new THREE.Vector3(a.x, 0, a.z);
  if (out.length() < .1) out.set(1, 0, 0);
  out.normalize();
  return chain('bone', [0, .25, .5, .75, 1].map(t => {
    const p = P(t).addScaledVector(out, Math.sin(t * Math.PI) * n * .13 - t * t * n * .12);
    return [p.x, p.y, p.z, r0 + (r1 - r0) * t ** 1.4];
  }));
});
const cb = (id, h, parts, anim) => def(
  id, Object.fromEntries(Object.entries(parts).map(([n, [a, p, ...l]]) => [n, [a, p, ...bent(l)]])),
  (P, u) => {
    if (P.sac) P.sac.s = 1 + beat(u) * .07 + u.wk * .04;
    if (P.base) P.base.s = 1 + sin(u.t * 1.1) * .008;
    anim?.(P, u);
  },
  { h, organic: 1, melt: .8, relief: ['crease', .03] }
);
cb(
  'm_hq', 3.6,
  {
    base: [
      '', [0, 0, 0], ...roots(11, 2, 'sinew', .24), S('flesh', 1.5, 0, .6, 0, 1, .72, 1),
      ...ringOf(7, (a, i) => [L('bone', .2, .03, [ca(a) * 1.35, .5, sa(a) * 1.35], [ca(a) * 1.15, 2.6 + (i % 2) * .5, sa(a) * 1.15])]),
      ...ringOf(4, a => [C('rust', .15, .2, 1.5, ca(a + .5) * 1.1, 1.3, sa(a + .5) * 1.1, sa(a) * .2, 0, ca(a) * -.2)]),
      S('team', .5, 0, 1.25, 1.05, 1.4, .6, .7), S('team', .5, 0, 1.25, -1.05, 1.4, .6, .7),
    ],
    sac: [
      'base', [0, 1.75, 0], S('sinew', .8, 0, 0, 0, 1, 1.15, 1), ...ringOf(5, a => [S('glowG', .26, ca(a) * .62, .15, sa(a) * .62)]),
      S('glowG', .35, 0, .75, 0),
    ],
    j0: ['base', [1.45, .7, .3], L('pale', .14, .05, [0, 0, 0], [.5, .7, .1])],
    j1: ['base', [-1.35, .7, -.5], L('pale', .14, .05, [0, 0, 0], [-.45, .75, -.2])],
  },
  (P, u) => {
    P.j0.rz = sin(u.t * 1.3) * .3;
    P.j1.rz = sin(u.t * 1.1 + 1) * .3;
    P.j0.rx = sin(u.t * .9) * .3;
  }
);
cb(
  'm_sup', 2.2,
  {
    base: [
      '', [0, 0, 0], ...roots(7, 1), L('flesh', .5, .22, [0, 0, 0], [0, 1.4, 0], 9), R('rust', .4, .06, 0, .5, 0, 1.57),
      S('team', .25, .25, .8, 0, .6, 1.2, 1),
    ],
    sac: ['base', [0, 1.6, 0], S('pale', .42, 0, 0, 0, 1, .8, 1), ...ringOf(5, a => [S('glowG', .13, ca(a) * .34, .12, sa(a) * .34)])],
  },
  (P, u) => { P.sac.rz = sin(u.t * .8) * .08; }
);
cb('m_gas', 2, {
  base: [
    '', [0, 0, 0], ...roots(8, 1.45, 'sinew', .18), S('flesh', .95, 0, .3, 0, 1.1, .6, 1.1), C('aether', .4, .4, .08, 0, .86, 0),
    R('bone', .48, .1, 0, .85, 0, 1.57), S('team', .3, .75, .55, .5), C('rust', .13, .16, 1, -.8, .7, .5, .2, 0, .3),
  ],
  sac: ['base', [-.5, .9, -.5], S('sinew', .45, 0, 0, 0), S('glowG', .22, -.1, .32, 0)],
});
cb('m_pit', 1.9, {
  base: [
    '', [0, 0, 0], ...roots(8, 1.4), R('flesh', .95, .4, 0, .3, 0, 1.57), C('coal', .8, .8, .1, 0, .2, 0),
    ...ringOf(9, (a, i) => [L('bone', .12, .01, [ca(a) * 1.05, .5, sa(a) * 1.05], [ca(a) * .75, 1.5 + (i % 3) * .2, sa(a) * .75])]),
    S('team', .28, 1.1, .55, 0), S('team', .28, -1.1, .55, 0),
  ],
  sac: ['base', [0, .35, 0], S('glowG', .42, 0, 0, 0, 1, .5, 1)],
});
cb('m_aci', 2.1, {
  base: [
    '', [0, 0, 0], ...roots(8, 1.4), S('flesh', 1, 0, .35, 0, 1.1, .6, 1.1),
    ...[[-.6, .5], [.65, -.5], [.5, .7]].flatMap(([x, z]) => [C('rust', .1, .14, 1.3, x, 1, z), S('glowG', .15, x, 1.68, z)]),
    S('team', .35, 0, .8, -.75, 1.3, .6, .8),
  ],
  sac: ['base', [-.1, 1.15, -.05], S('glowG', .5, 0, 0, 0, 1, 1.1, 1), R('bone', .5, .05, 0, 0, 0, 1.57)],
});
cb(
  'm_den', 2.7,
  {
    base: [
      '', [0, 0, 0], ...roots(9, 1.4), S('sinew', .9, 0, .4, 0, 1.1, .7, 1.1),
      ...ringOf(6, a => a > 3.4 ? [] : [L('bone', .12, .03, [ca(a) * .8, .5, sa(a) * -.4 - .3], [ca(a) * .55, 2.4 + sa(a) * .5, -.5])]),
      S('team', .35, .8, .7, .3), ...[-.4, 0, .4].map(x => C('rust', .08, .1, .9 + Math.abs(x), x, 1.2, -.7)),
    ],
    sac: [
      'base', [0, 1.35, 0], S('pale', .35, 0, 0, 0, 1, 1.3, 1), S('coal', .16, .24, -.05, 0, .7, 1.5, 1), S('glowG', .06, .3, .2, -.13),
      S('glowG', .06, .3, .2, .13),
    ],
  },
  (P, u) => { P.sac.ry = sin(u.t * .4) * .7; P.sac.rz = sin(u.t * .9) * .06; }
);
cb('m_nest', 2.8, {
  base: [
    '', [0, 0, 0], ...roots(8, 1.4), L('sinew', .5, .25, [0, 0, 0], [.2, 1.6, 0], 9),
    ...ringOf(5, (a, i) => [
      L('bone', .1, .02, [.1, 1.2, 0], [ca(a) * 1.2, 2 + (i % 2) * .4, sa(a) * 1.2]),
      S('pale', .22, ca(a) * .95, 1.5 + (i % 2) * .3, sa(a) * .95, 1, 1.5, 1),
      S('glowG', .09, ca(a) * .95, 1.25 + (i % 2) * .3, sa(a) * .95),
    ]),
    S('team', .3, .4, .9, 0, 1, 1.4, 1),
  ],
  sac: ['base', [.2, 1.8, 0], S('flesh', .5, 0, 0, 0), S('glowG', .2, 0, .4, 0)],
});
cb('m_bone', 2.5, {
  base: [
    '', [0, 0, 0], ...roots(8, 1.4, 'rust', .18), S('flesh', 1.05, -.2, .35, 0, 1.1, .6, 1.1),
    ...[-.7, -.35, 0, .35].flatMap(x => [
      L('bone', .12, .08, [x, .4, .9], [x, 1.6, .7]), L('bone', .08, .03, [x, 1.6, .7], [x, 2.1, 0]),
      L('bone', .12, .08, [x, .4, -.9], [x, 1.6, -.7]), L('bone', .08, .03, [x, 1.6, -.7], [x, 2.1, 0]),
    ]),
    S('bone', .4, 1, .7, 0, 1.2, .9, .9), S('coal', .1, 1.35, .8, -.15), S('coal', .1, 1.35, .8, .15), S('team', .25, .7, .9, .7),
    S('team', .25, .7, .9, -.7),
  ],
  sac: ['base', [-.2, 1, 0], S('sinew', .55, 0, 0, 0, 1.3, .9, 1), S('glowG', .2, .3, .4, 0)],
});
cb(
  'm_tur', 2,
  {
    base: ['', [0, 0, 0], ...roots(6, .95), S('flesh', .55, 0, .3, 0, 1, .8, 1), S('team', .2, 0, .5, .4)],
    aim: ['base', [0, .5, 0], L('sinew', .26, .18, [0, 0, 0], [-.2, .8, 0], 9), R('rust', .24, .04, -.12, .45, 0, 1.4)],
    head: [
      'aim', [-.2, .85, 0], S('pale', .24, .1, 0, 0, 1.5, .8, .9), S('glowG', .08, .36, 0, 0),
      L('bone', .06, .01, [0, .1, 0], [-.4, .45, 0]),
    ],
  },
  (P, u) => {
    P.aim.ry = u.a < 4 ? -u.aim : sin(u.t * .5) * 1.5;
    const f = kick(u.a, .35);
    P.aim.rz = -f * .45 + sin(u.t * 1.4) * .06;
    P.head.rz = f * .4;
  }
);

// Robots: black halls with spikes instead of windows, and one red eye that never closes
const pour = (s, h = .24) => [
  T('gun', [s * .97, s * .97], [s * .86, s * .86], h, 0, h / 2, 0),
  ...ringOf(4, a => {
    const q = a + .785, r = s * .62;
    return [spike(.09, [ca(q) * r, h * .4, sa(q) * r], [ca(q) * (r + .1), h + .7, sa(q) * (r + .1)], 'plate')];
  }),
  ...pair(k => [B('glowR', s * .5, .03, .03, 0, h * .6, k * s * .47)]),
];
const rb = (id, h, parts, anim, o) => def(id, parts, anim, { h, ...o });
rb(
  'r_hq', 4.6,
  {
    base: [
      '', [0, 0, 0], ...pour(4, .34), T('gun', [2.9, 2.9], [1.9, 1.9], 1.1, 0, .85, 0), T('plate', [2, 2], [1.1, 1.1], .9, 0, 1.8, 0),
      ...ringOf(4, a => {
        const c = ca(a), s = sa(a), q = a + .785;
        return [
          B('glowR', .04, .5, .1, c * 1.22, 1, s * 1.22, 0, -a, .4),
          ...[-.5, .5].map(k => B('glowR', .04, .3, .06, c * 1.24 - s * k, .85, s * 1.24 + c * k, 0, -a, .4)),
          L('plate', .2, .03, [ca(q) * 1.5, .3, sa(q) * 1.5], [ca(q) * 1, 3.7, sa(q) * 1]),
          L('gun', .13, .1, [ca(q) * 1.8, .2, sa(q) * 1.8], [ca(q) * 1.15, 1.7, sa(q) * 1.15]),
        ];
      }),
      T('team', [.8, .04], [.5, .04], .5, 0, .72, 1.42, -.42), T('team', [.8, .04], [.5, .04], .5, 0, .72, -1.42, .42),
    ],
    core: [
      'base', [0, 2.95, 0], S('char', .52, 0, 0, 0), C('gun', .34, .44, .3, .36, 0, 0, 0, 0, -1.57, 10),
      S('glowR', .3, .48, 0, 0, .5, 1, 1),
      ...ringOf(6, a => [spike(.07, [.3, ca(a) * .42, sa(a) * .42], [.72, ca(a) * .58, sa(a) * .58], 'plate')]),
      spike(.1, [-.3, .3, 0], [-.7, 1, 0], 'plate'),
    ],
    r1: [
      'base', [0, 2.3, 0],
      ...ringOf(6, a => [
        T('plate', [.3, .1], [.16, .06], .3, ca(a) * 1.1, 0, sa(a) * 1.1, 0, -a, .5),
        B('glowR', .03, .04, .2, ca(a) * 1.18, 0, sa(a) * 1.18, 0, -a, 0),
      ]),
    ],
  },
  (P, u) => {
    P.core.ry = twitch(u.t, 3, 2.4) * 1.9;
    P.core.rz = -.18 + twitch(u.t, 8, 3) * .15;
    P.core.s = 1 + u.wk * sin(u.t * 9) * .02;
    P.r1.ry = u.t * .4;
    P.r1.y = sin(u.t * .8) * .1;
  }
);
MODELS.r_hq.parts.push({
  n: 'mind', parent: 0, p: [0, 4.1, 0],
  shapes: [
    O('glowR', .2, 0, 0, 0, 1, 1.5, 1),
    ...ringOf(5, (a, i) => [
      O('gun', .14, ca(a) * .62, (i % 2) * .22 - .1, sa(a) * .62, .7, 1.7, .7),
      S('glowR', .035, ca(a) * .62, .2 + (i % 2) * .22, sa(a) * .62),
    ]),
  ],
});
{
  const M = MODELS.r_hq, q = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 }, was = M.anim;
  M.pose.push(q);
  M.P.mind = q;
  M.h = 4.9;
  M.anim = (P, u) => {
    was(P, u);
    P.mind.ry = u.t * 1.1;
    P.mind.y = sin(u.t * 1.3) * .1;
    P.mind.s = 1 + sin(u.t * 3) * .06;
  };
}
rb(
  'r_pow', 1.9,
  {
    base: [
      '', [0, 0, 0], ...pour(2, .2),
      ...pair(s => [
        T('plate', [.6, .24], [.3, .18], 1.1, 0, .7, s * .68), C('char', .16, .16, .1, 0, .92, s * .82, 1.57, 0, 0, 8),
        B('team', .3, .16, .03, 0, .45, s * .82),
      ]),
      ...pair(s => [
        C('gun', .1, .13, .9, s * .72, .6, 0, 0, 0, 0, 8), ...[.4, .6, .8].map(y => R('warn', .14, .025, s * .72, y, 0, 1.57)),
        S('glowR', .11, s * .72, 1.12, 0),
      ]),
    ],
    rot: [
      'base', [0, .92, 0], C('char', .46, .46, .8, 0, 0, 0, 1.57, 0, 0, 12),
      ...ringOf(8, a => [
        B('plate', .16, .08, .84, ca(a) * .48, sa(a) * .48, 0, 0, 0, a + .5),
        B('glowR', .02, .03, .7, ca(a + .39) * .47, sa(a + .39) * .47, 0),
      ]),
    ],
  },
  (P, u) => { P.rot.rz = -u.t * 9; P.base.x = sin(u.t * 47) * .004; }
);
rb(
  'r_gas', 3,
  {
    base: [
      '', [0, 0, 0], ...pour(3), C('char', .62, .85, .3, 0, .4, 0, 0, 0, 0, 8), C('aether', .5, .5, .1, 0, .56, 0),
      ...ringOf(3, a => [
        L('gun', .15, .08, [ca(a) * 1.25, .2, sa(a) * 1.25], [ca(a) * .9, 1.7, sa(a) * .9]),
        L('plate', .1, .02, [ca(a) * .9, 1.7, sa(a) * .9], [ca(a) * .16, 2.7, sa(a) * .16]), S('glowR', .06, ca(a) * .92, 1.72, sa(a) * .92),
      ]),
      B('team', .5, .3, .06, 0, .42, 1.36), T('plate', [.7, .7], [.4, .4], .8, -.95, .6, -.95), B('glowR', .04, .4, .04, -.68, .65, -.7),
    ],
    rod: [
      'base', [0, 1.5, 0], C('gun', .12, .12, 1.8, 0, 0, 0, 0, 0, 0, 8),
      ...ringOf(6, (a, i) => [
        L('blade', .06, .01, [ca(a) * .1, -.2 - i * .12, sa(a) * .1], [ca(a + .6) * .34, -.36 - i * .12, sa(a + .6) * .34]),
      ]),
      sh(new THREE.ConeGeometry(.2, .5, 6), 'blade', 0, -1.05, 0, 3.14),
    ],
  },
  (P, u) => { P.rod.y = sin(u.t * 2.4) * .3; P.rod.ry = u.t * 7; }
);
rb(
  'r_line', 3,
  {
    base: [
      '', [0, 0, 0], ...pour(4, .3), T('gun', [3.5, 1.7], [3.1, 1.2], 1.5, 0, 1.05, -.9),
      T('plate', [3.3, 1.4], [2.9, .3], .4, 0, 1.98, -.9),
      ...[-1.4, -.7, 0, .7, 1.4].flatMap(x => [
        L('plate', .09, .03, [x, .3, .02], [x, 2.5, -.4]), spike(.07, [x, 2.05, -.9], [x, 2.9, -1.1], 'plate'),
      ]),
      ...[-1.05, -.35, .35, 1.05].map(x => B('glowR', .4, .05, .04, x, 1.3, -.1)), T('team', [.04, 1], [.04, .7], .6, 1.7, .95, -.9),
      T('team', [.04, 1], [.04, .7], .6, -1.7, .95, -.9), B('char', 3.5, .2, .8, 0, .5, .75),
      ...[-1.5, -.9, -.3, .3, .9, 1.5].map(x => C('gun', .12, .12, .84, x, .56, .75, 1.57, 0, 0, 8)),
      ...[-1.45, -.95].map(x => C('char', .16, .22, 1.4, x, 2.3, -1.4, 0, 0, 0, 8)),
    ],
    ...Object.fromEntries([0, 1, 2].map(i => [
      `p${i}`,
      [
        'base', [0, .7, .75], ...autoTorso, T('gun', [.13, .11], [.21, .17], .15, .01, .52, 0),
        ...pair(s => [S('glowR', .021, .125, .53, s * .042)]), ...pair(s => [T('plate', [.2, .1], [.12, .16], .14, 0, .38, s * .27)]),
      ],
    ])),
    a0: [
      'base', [-.75, 1.62, .1], S('char', .12, 0, .06, 0), L('gun', .07, .05, [0, .1, 0], [0, .1, .5]),
      L('plate', .05, .02, [0, .1, .5], [0, -.38, .62]), S('glowR', .035, 0, -.4, .62),
    ],
    a1: [
      'base', [.75, 1.62, .1], S('char', .12, 0, .06, 0), L('gun', .07, .05, [0, .1, 0], [0, .1, .5]),
      L('plate', .05, .02, [0, .1, .5], [0, -.38, .62]), S('glowR', .035, 0, -.4, .62),
    ],
  },
  (P, u) => {
    const v = u.belt || 0;
    for (let i = 0; i < 3; i++) {
      const k = (v + i / 3) % 1;
      P[`p${i}`].x = -1.6 + k * 3.2;
      P[`p${i}`].s = Math.min(1, k * 8, (1 - k) * 8) * (.02 + .98 * u.wk) + .001;
    }
    for (const [k, o] of [['a0', 0], ['a1', 2]]) {
      P[k].rx = (.12 + sin(u.t * 3.4 + o) * .22) * u.wk - .1;
      P[k].ry = sin(u.t * 2.1 + o) * .4 * u.wk;
    }
  },
  { smoke: [[-1.45, 3.1, -1.4, .22], [-.95, 3.1, -1.4, .22]] }
);
rb(
  'r_tech', 2.9,
  {
    base: [
      '', [0, 0, 0], ...pour(3),
      ...[[-.75, -.5, 2], [0, -.75, 2.6], [.75, -.5, 1.8], [-.65, .45, 1.2], [.7, .45, 1.4]].flatMap(([x, z, h]) => [
        T('gun', [.6, .6], [.34, .34], h, x, h / 2 + .2, z), spike(.08, [x, h + .15, z], [x, h + .6, z], 'plate'),
        ...Array.from({ length: Math.floor(h / .3) }, (_, i) => B(
          i % 3 ? 'char' : 'glowR', .34 - i * .012, .05, .03, x, .5 + i * .28, z + .28 - i * .02
        )),
      ]),
      T('team', [.9, .5], [.6, .3], .16, 0, .34, 1),
    ],
    eye: [
      'base', [0, .95, .95], S('char', .24, 0, 0, 0), S('glowR', .13, .16, 0, 0, .6, 1, 1),
      ...ringOf(5, a => [spike(.04, [.1, ca(a) * .2, sa(a) * .2], [.34, ca(a) * .3, sa(a) * .3], 'plate')]),
    ],
    r: ['base', [0, .95, .95], R('gun', .42, .035, 0, 0, 0, 0, 0, 0, 12)],
  },
  (P, u) => {
    P.eye.ry = twitch(u.t, 5, 1.5) * 1.6;
    P.eye.y = sin(u.t * 1.7) * .05;
    P.r.ry = u.t * (1.2 + u.wk * 3);
    P.r.y = sin(u.t * 1.7) * .05;
  }
);
rb(
  'r_heavy', 3.4,
  {
    base: [
      '', [0, 0, 0], ...pour(4, .3), T('gun', [1.5, 3.4], [1.1, 3], 1.9, -1.1, 1.2, 0),
      T('plate', [1.2, 3.1], [.3, 2.6], .5, -1.15, 2.4, 0), ...[-1.1, 0, 1.1].map(z => B('glowR', .04, .06, .8, -.42, 1.6, z)),
      T('team', [1, .05], [.7, .05], .7, -1.12, 1.1, 1.66), T('team', [1, .05], [.7, .05], .7, -1.12, 1.1, -1.66),
      ...pair(s => [
        L('plate', .18, .1, [1.6, .3, s * 1.6], [1.4, 3, s * 1.3]), L('plate', .18, .1, [-.3, .3, s * 1.6], [-.1, 3, s * 1.3]),
        B('gun', 1.9, .2, .2, .65, 3, s * 1.3), spike(.09, [1.4, 3, s * 1.3], [1.6, 3.7, s * 1.5], 'plate'),
      ]),
      B('char', 1.9, .2, 2.4, .65, .42, 0), B('glowO', 1.4, .03, 1.6, .65, .53, 0),
      ...[-1, -.4].map(z => C('char', .2, .28, 1.4, -1.5, 2.8, z, 0, 0, 0, 8)),
    ],
    bridge: ['base', [.65, 3.05, 0], B('gun', .3, .22, 2.7, 0, 0, 0), T('plate', [.5, .5], [.3, .3], .3, 0, .16, 0)],
    hook: [
      'bridge', [0, -.2, 0], L('char', .03, .03, [0, 0, 0], [0, -.6, 0]),
      ...ringOf(3, a => [
        L('gun', .05, .012, [0, -.6, 0], [ca(a) * .22, -.72, sa(a) * .22]),
        spike(.03, [ca(a) * .22, -.72, sa(a) * .22], [ca(a) * .06, -1, sa(a) * .06]),
      ]),
    ],
    job: [
      'base', [.65, 1.05, 0], ...triHead('coal'),
      ...[0, 2.1, 4.2].map(a => L('gun', .08, .05, [ca(a) * .2, -.1, sa(a) * .2], [ca(a) * .7, -.45, sa(a) * .7])),
    ],
  },
  (P, u) => {
    P.bridge.z = sin(u.t * .6) * .7 * (.2 + u.wk);
    P.hook.y = sin(u.t * .9) * .15;
    P.hook.ry = u.t * .4;
    P.job.s = .02 + .98 * u.wk * (.9 + sin(u.t * 1.3) * .02);
  },
  { smoke: [[-1.5, 3.6, -1, .3], [-1.5, 3.6, -.4, .3]] }
);
rb(
  'r_dock', 2.6,
  {
    base: [
      '', [0, 0, 0], ...pour(3), T('gun', [2.5, 2.5], [2, 2], .5, .1, .5, .1),
      ...ringOf(4, a => [
        B('glowR', .6, .03, .05, .1 + ca(a) * .7, .77, .1 + sa(a) * .7, 0, -a, 0),
        T('plate', [.3, .9], [.1, .6], .5, .1 + ca(a) * 1.2, .8, .1 + sa(a) * 1.2, 0, -a, .3),
      ]),
      T('plate', [.7, .7], [.3, .3], 2.1, -1.05, 1.2, -1.05), B('glowR', .3, .05, .3, -1.02, 1.9, -1.02),
      T('team', [.4, .04], [.3, .04], .5, -1.05, 1, -.68), spike(.06, [-1.05, 2.2, -1.05], [-1.05, 3, -1.05], 'gun'),
    ],
    fan: [
      'base', [.1, .78, .1], ...ringOf(6, a => [L('blade', .1, .02, [0, 0, 0], [ca(a) * .75, .02, sa(a) * .75])]), S('char', .12, 0, .02, 0),
    ],
    arm: [
      'base', [-1, 1.5, -.5], L('gun', .08, .05, [0, 0, 0], [.7, .5, .4]), L('plate', .05, .03, [.7, .5, .4], [1.1, -.1, .6]),
      ...missile(1.1, -.2, .6, 1.6),
    ],
  },
  (P, u) => { P.fan.ry = u.t * (.4 + u.wk * 9); P.arm.ry = sin(u.t * .8) * .35 * (.3 + u.wk); }
);
rb(
  'r_tur', 2.6,
  {
    base: [
      '', [0, 0, 0], ...pour(2, .2), T('gun', [1.1, 1.1], [.5, .5], .8, 0, .55, 0), C('char', .16, .22, .6, 0, 1.15, 0, 0, 0, 0, 8),
      T('team', [.6, .04], [.4, .04], .3, 0, .5, .46, -.36), T('team', [.6, .04], [.4, .04], .3, 0, .5, -.46, .36),
    ],
    aim: [
      'base', [0, 1.55, 0], T('gun', [.5, .4], [.34, .26], .34, 0, .04, 0), ...optic(.09, .24, .06),
      spike(.05, [-.1, .2, 0], [-.4, .62, 0], 'plate'),
    ],
    gun: ['aim', [0, .08, 0], ...pair(s => [...pod(.05, .04, s * .42, 2, 2, 1.4, 'plate', .12)])],
  },
  (P, u) => { P.aim.ry = u.a < 4 ? -u.aim : twitch(u.t, 4, 2) * 2.2; P.gun.x = -kick(u.a, .3) * .16; }
);

// The last argument of the Robots. The missile stands upright, forward is up; the same shapes fly later
const warhead = [
  C('gun', .3, .3, 1.7, 0, .95, 0, 0, 0, 0, 20), C('plate', .305, .305, .12, 0, .5, 0, 0, 0, 0, 20),
  C('warn', .306, .306, .1, 0, 1.45, 0, 0, 0, 0, 20), C('hazard', .306, .306, .16, 0, 1.62, 0, 0, 0, 0, 20),
  C('char', .16, .3, .42, 0, 2.0, 0, 0, 0, 0, 20), C('warn', .02, .16, .36, 0, 2.38, 0, 0, 0, 0, 20), S('glowR', .035, 0, 2.58, 0),
  C('char', .2, .27, .16, 0, .06, 0, 0, 0, 0, 16),
  ...ringOf(4, a => [
    T('gun', [.46, .05], [.2, .04], .62, ca(a) * .42, .36, sa(a) * .42, 0, -a, 0, -.12),
    B('warn', .02, .4, .03, ca(a) * .6, .36, sa(a) * .6, 0, -a, 0),
  ]),
  ...ringOf(3, a => [T('char', [.02, .1], [.02, .2], .16, ca(a) * .305, 1.12, sa(a) * .305, 0, -a, 0)]),
  ...[.75, 1, 1.25].map(y => R('char', .302, .008, 0, y, 0, 1.57)),
];
def('r_nuke', { a: ['', [0, 0, 0], ...warhead] }, null, { h: 2.6 });
rb(
  'r_silo', 2.6,
  {
    base: [
      '', [0, 0, 0], ...pour(4, .3), C('char', 1.0, 1.0, .3, 0, .32, 0, 0, 0, 0, 24), R('hazard', 1.1, .09, 0, .5, 0, 1.57, 0, 0, 24),
      ...ringOf(12, (a, i) => B(i % 2 ? 'hazard' : 'char', .3, .1, .2, ca(a) * 1.28, .42, sa(a) * 1.28, 0, -a, 0)),
      // four claws hold the missile, one tower feeds it
      ...ringOf(4, a => {
        const q = a + .785, c = ca(q), z = sa(q);
        return [
          L('gun', .17, .12, [c * 1.62, .25, z * 1.62], [c * 1.3, 1.5, z * 1.3]),
          L('plate', .12, .05, [c * 1.3, 1.5, z * 1.3], [c * .52, 2.1, z * .52]), S('char', .15, c * 1.3, 1.5, z * 1.3),
          S('glowR', .05, c * 1.38, 1.62, z * 1.38), spike(.06, [c * 1.62, .4, z * 1.62], [c * 1.95, 1.5, z * 1.95], 'plate'),
        ];
      }),
      T('gun', [.62, .5], [.36, .32], 2.5, -1.62, 1.5, 0),
      ...[.7, 1.2, 1.7, 2.2].map(y => B('glowR', .03, .05, .26, -1.36 + y * .02, y, 0)),
      L('char', .05, .05, [-1.5, 2.2, .1], [-.34, 1.75, .06]), L('char', .04, .04, [-1.5, 1.5, -.1], [-.34, 1.2, -.06]),
      ...pair(s => [
        T('team', [1.2, .04], [.9, .04], .42, .15, .52, s * 1.86, s * -.4), B('hazard', .5, .3, .03, 1.25, .5, s * 1.84, s * -.4),
        S('char', .07, 1.25, .5, s * 1.88),
      ]),
      C('char', .16, .2, .5, 1.5, .55, -1.2), C('char', .16, .2, .5, 1.5, .55, 1.2),
    ],
    dl: ['base', [-1, .52, 0], T('plate', [1, 1.7], [.92, 1.5], .1, .5, 0, 0), B('hazard', .06, .02, 1.5, .96, .06, 0)],
    dr: ['base', [1, .52, 0], T('plate', [1, 1.7], [.92, 1.5], .1, -.5, 0, 0), B('hazard', .06, .02, 1.5, -.96, .06, 0)],
    rocket: ['base', [0, .1, 0], ...warhead], lamp: ['base', [-1.62, 2.86, 0], C('char', .08, .1, .1, 0, 0, 0), S('glowO', .09, 0, .1, 0)],
  },
  (P, u) => {
    const k = u.load ?? 1, o = Math.min(1, k * 5), up = max0(k - .16) / .84;
    P.dl.rz = o * 1.75;
    P.dr.rz = -o * 1.75;
    P.rocket.y = -2.75 + up * 2.95;
    P.rocket.s = k < .05 ? .01 : 1;
    P.rocket.ry = up * 3;
    P.lamp.s = k >= 1 ? 1 + abs(sin(u.t * 5)) * .9 : .7;
  },
  { smoke: [[1.5, .95, -1.2, .14], [1.5, .95, 1.2, .14]] }
);

// Elites: modules of a ship. They come down in one piece and look as if they were only parked here
const deck = (s, h = .2) => [
  C('cera', s * .52, s * .56, h, 0, h / 2, 0, 0, 0, 0, 40), C('navy', s * .5, s * .5, .03, 0, h + .01, 0, 0, 0, 0, 40),
  R('gold', s * .52, .03, 0, h, 0, 1.57, 0, 0, 44),
  ...ringOf(8, a => [S('glowB', .05, ca(a) * s * .47, h + .02, sa(a) * s * .47, 1, .4, 1)]),
];
rb(
  'e_hq', 4,
  {
    base: [
      '', [0, 0, 0], ...deck(4, .24), S('cera', .95, .1, 1.35, 0, 1.75, .62, .95), S('navy', .85, 0, 1.12, 0, 1.75, .5, .9),
      S('cera', .55, 1.25, 1.3, 0, 1, .6, .8), S('glowB', .3, 1.55, 1.42, 0, .8, .45, 1.4), T('cera', [1.2, .8], [.7, .45], .5, -.6, 2, 0),
      T('cera', [.6, .5], [.35, .3], .42, -.75, 2.42, 0), B('glowB', .03, .08, .34, -.5, 2.5, 0),
      L('silver', .025, .006, [-.85, 2.6, 0], [-.95, 3.6, 0]),
      ...pair(s => [
        T('cera', [1.4, .12], [.7, .06], .7, -.6, 1.25, s * 1.15, s * 1.45, 0, 0, -.2), B('team', .9, .03, .26, -.6, 1.36, s * 1.05),
        ...engine(-1.6, 1.25, s * .42, .26), ...ports(8, -.7, .22, 1.42, s * .87),
        ...[-.9, .8].map(x => [
          L('silver', .09, .07, [x, 1.1, s * .6], [x * 1.15, .3, s * 1.05]), C('navy', .16, .22, .08, x * 1.15, .27, s * 1.05),
        ]),
      ]),
      T('silver', [.8, .5], [.5, .5], .06, 1.5, .5, 0, 0, 0, -.55), S('glowB', .2, 1.05, .98, 0, .6, .5, 1.4),
    ],
    r1: [
      'base', [-.2, 1.35, 0], R('silver', 1.35, .04, 0, 0, 0, 0, 1.57, 0, 44),
      ...ringOf(4, a => [S('gold', .09, 0, ca(a) * 1.35, sa(a) * 1.35, 1.4, 1, 1)]),
    ],
  },
  (P, u) => { P.r1.rx = u.t * (.25 + u.wk); }
);
rb('e_sup', 1.7, {
  base: [
    '', [0, 0, 0], ...deck(2, .18), S('glass', .72, 0, .3, 0, 1, .95, 1),
    ...ringOf(5, a => [L('gold', .025, .02, [ca(a) * .74, .2, sa(a) * .74], [ca(a) * .4, .86, sa(a) * .4])]),
    C('cera', .34, .42, .12, 0, .96, 0, 0, 0, 0, 24), S('team', .2, 0, 1.03, 0, 1, .5, 1),
    ...ringOf(4, a => [
      S('leaf', .16, ca(a) * .34, .42, sa(a) * .34, 1, 1.2, 1),
      L('wood', .025, .02, [ca(a) * .34, .2, sa(a) * .34], [ca(a) * .34, .4, sa(a) * .34]),
    ]),
  ],
});
rb(
  'e_gas', 2.6,
  {
    base: [
      '', [0, 0, 0], ...deck(3), C('aether', .5, .5, .1, 0, .28, 0),
      ...ringOf(3, a => [
        L('cera', .15, .08, [ca(a) * 1.15, .2, sa(a) * 1.15], [ca(a) * .72, 1.9, sa(a) * .72]),
        S('gold', .08, ca(a) * .71, 1.94, sa(a) * .71), S('team', .09, ca(a) * .98, 1, sa(a) * .98, .8, 2, .8),
      ]),
      C('glowB', .06, .14, 1.6, 0, 1.05, 0),
    ],
    r1: [
      'base', [0, 1.4, 0], R('silver', .62, .06, 0, 0, 0, 1.57, 0, 0, 32), ...ringOf(6, a => [S('glowB', .05, ca(a) * .62, 0, sa(a) * .62)]),
    ],
    r2: ['base', [0, .9, 0], R('cera', .5, .05, 0, 0, 0, 1.57, 0, 0, 32)],
  },
  (P, u) => {
    P.r1.y = sin(u.t * 1.6) * .3;
    P.r2.y = -sin(u.t * 1.6) * .25;
    P.r1.ry = u.t;
  }
);
const podShape = (x, z, k) => [
  C('cera', .2 * k, .28 * k, .55 * k, x, .28 + .3 * k, z, 0, 0, 0, 16), S('cera', .2 * k, x, .28 + .57 * k, z, 1, .7, 1),
  B('glowB', .03, .28 * k, .05, x + .25 * k, .28 + .3 * k, z),
];
rb(
  'e_bar', 2.6,
  {
    base: [
      '', [0, 0, 0], ...deck(3), S('cera', .7, -.55, .5, -.45, 1.2, .9, 1), S('navy', .4, -.05, .5, -.3, .9, .8, 1.1),
      S('glowB', .2, .22, .5, -.2, .5, .8, 1.3), S('team', .35, -.7, 1.06, -.45, 1.3, .35, 1),
      L('silver', .03, .008, [-.8, 1.1, -.6], [-.95, 2.4, -.75]), ...podShape(-.95, .75, 1), ...podShape(-.4, 1.05, 1),
      ...podShape(.95, -.85, 1),
    ],
    ring: [
      'base', [.55, .26, .55], R('glowB', .5, .03, 0, 0, 0, 1.57, 0, 0, 32), R('gold', .36, .02, 0, 0, 0, 1.57, 0, 0, 28),
      ...ringOf(4, a => [B('glowB', .16, .02, .04, ca(a) * .2, 0, sa(a) * .2, 0, -a, 0)]),
    ],
  },
  (P, u) => { P.ring.ry = u.t * (.4 + u.wk * 3); P.ring.y = u.wk * (.1 + abs(sin(u.t * 3)) * .25); }
);
rb(
  'e_tech', 3.4,
  {
    base: [
      '', [0, 0, 0], ...deck(3), C('cera', .3, .55, 1.2, 0, .8, 0, 0, 0, 0, 24), trim(.42, 0, .9, 0, .03),
      ...ringOf(3, a => [
        S('cera', .22, ca(a + .5) * .95, .42, sa(a + .5) * .95, 1, 1.2, 1), S('glowB', .06, ca(a + .5) * .95, .7, sa(a + .5) * .95),
      ]),
      S('team', .3, 0, .5, .45, 1.2, .8, .5), S('team', .3, 0, .5, -.45, 1.2, .8, .5),
    ],
    dish: [
      'base', [0, 1.55, 0], S('navy', .2, 0, 0, 0), sh(new THREE.SphereGeometry(.95, 28, 10, 0, 6.283, 0, .95), 'cera', 0, 1.12, 0, 3.14),
      L('silver', .04, .02, [0, .2, 0], [0, .95, 0]), S('glowB', .1, 0, 1, 0), R('gold', .77, .025, 0, .57, 0, 1.57, 0, 0, 40),
    ],
  },
  (P, u) => { P.dish.ry = sin(u.t * .3) * 1.6; P.dish.rz = -.35 + sin(u.t * .43) * .2; }
);
rb(
  'e_fac', 2.4,
  {
    base: [
      '', [0, 0, 0], ...deck(3),
      sh(new THREE.CylinderGeometry(1.1, 1.1, 2.1, 28, 1, false, 0, Math.PI), 'cera', -.15, .3, 0, 0, 0, 1.57, 1, 1, 1),
      ...[-1, -.3, .4].map(x => R('gold', 1.11, .035, x, .3, 0, 0, 1.57, 0, 40)), C('navy', .95, .95, .06, .92, .3, 0, 0, 0, 1.57, 28),
      S('glowB', .5, .95, .62, 0, .08, .7, 1.2), B('team', 1.6, .04, .36, -.2, 1.4, 0), ...engine(-1.3, .6, 0, .25),
      T('silver', [.7, 1.2], [.5, 1.2], .05, 1.25, .26, 0),
    ],
    arm: ['base', [.2, 1.45, 0], S('navy', .12, 0, 0, 0), L('silver', .05, .03, [0, 0, 0], [.7, .3, .2]), S('glowB', .05, .72, .3, .2)],
  },
  (P, u) => { P.arm.ry = sin(u.t * .7) * .8; P.arm.rz = -.1 + u.wk * sin(u.t * 5) * .15; }
);
rb(
  'e_port', 4,
  {
    base: [
      '', [0, 0, 0], ...deck(4, .24),
      ...pair(s => [
        L('cera', .3, .14, [-1, .2, s * 1.2], [-.4, 3.2, s * 1.05]), L('gold', .05, .03, [-.78, .4, s * 1.24], [-.3, 3.2, s * 1.1]),
        S('glowB', .12, -.4, 3.3, s * 1.05), S('team', .18, -.8, 1.3, s * 1.26, .8, 2.6, .6),
        L('silver', .06, .04, [-.6, 2.2, s * 1.1], [.5, 2.2, s * .7]),
      ]),
      S('cera', .45, 1.1, .5, -1, 1, 1, 1), S('glowB', .2, 1.3, .7, -.8, .8, .5, .8), R('glowB', 1.05, .04, .25, .3, 0, 1.57, 0, 0, 40),
    ],
    ship: [
      'base', [.25, 2.2, 0], S('cera', .3, 0, 0, 0, 2.6, .6, .9), S('navy', .24, 0, -.1, 0, 2.6, .5, .85),
      ...pair(s => [...engine(-.8, 0, s * .22, .09), S('cera', .1, -.2, .02, s * .4, 3, .6, .8)]),
    ],
  },
  (P, u) => {
    P.ship.y = u.wk * sin(u.t * .8) * .12;
    P.ship.s = .02 + .98 * u.wk;
    P.ship.rx = sin(u.t * .6) * .05;
  }
);
rb(
  'e_tur', 2,
  {
    base: [
      '', [0, 0, 0], ...deck(2, .18), C('cera', .24, .5, .55, 0, .45, 0, 0, 0, 0, 24), trim(.32, 0, .66, 0, .025),
      S('team', .18, 0, .42, .38, 1, .9, .5), S('team', .18, 0, .42, -.38, 1, .9, .5), S('glowB', .14, 0, .8, 0, 1, .4, 1),
    ],
    aim: [
      'base', [0, 1.3, 0], S('cera', .34, 0, 0, 0, 1.15, .8, 1), S('navy', .2, .2, .02, 0, 1, .7, 1.1), S('glowB', .05, .4, .1, 0, .5, 1, 2),
    ],
    gun: [
      'aim', [.25, -.02, 0],
      ...pair(s => [
        L('silver', .06, .045, [0, 0, s * .26], [.6, 0, s * .26]), R('glowB', .065, .014, .42, 0, s * .26, 0, 1.57),
        S('glowB', .045, .62, 0, s * .26),
      ]),
    ],
  },
  (P, u) => {
    P.aim.ry = u.a < 4 ? -u.aim : sin(u.t * .5) * 2;
    P.aim.y = sin(u.t * 1.8) * .05;
    P.gun.x = -kick(u.a, .25) * .15;
  }
);

// Mission structures
MODELS.x_ark = { ...MODELS.e_hq, id: 'x_ark' };
rb(
  'x_seal', 4.2,
  {
    base: [
      '', [0, 0, 0], ...pour(4, .4), T('gun', [3.4, 2.7], [3, 2.1], 1.7, 0, 1.2, -.2), T('plate', [3.2, 2.3], [2.6, 1.2], .5, 0, 2.3, -.2),
      ...[-1.4, -.5, .5, 1.4].flatMap(x => [
        L('plate', .12, .05, [x, .3, 1.45], [x, 2.5, .8]), B('glowR', .5, .06, .05, x * .7, 1.5, 1.05),
      ]),
      ...pair(s => [
        C('gun', .42, .58, 1.6, s * 1.1, 3, -.7, 0, 0, 0, 10), R('warn', .52, .05, s * 1.1, 3.3, -.7, 1.57),
        T('team', [.05, 1.5], [.05, 1.2], .9, s * 1.68, 1.2, -.2),
      ]),
    ],
    rot: [
      'base', [0, 2.75, .3], C('char', .5, .5, 1.6, 0, 0, 0, 0, 0, 1.57, 14),
      ...ringOf(10, a => [B('plate', 1.64, .08, .12, 0, ca(a) * .52, sa(a) * .52, -a, 0, 0)]),
    ],
  },
  (P, u) => { P.rot.rx = u.t * 7; }, { smoke: [[-1.1, 3.9, -.7, .5], [1.1, 3.9, -.7, .5]] }
);
def(
  'x_train',
  {
    base: [
      '', [0, 0, 0], B('coal', 4, .1, 2.4, 0, .05, 0), B('iron', 4.4, .08, .1, 0, .14, -.6), B('iron', 4.4, .08, .1, 0, .14, .6),
      C('iron', .75, .75, 2.4, .5, 1.25, 0, 0, 0, 1.57, 14), ...[-.5, .1, .7, 1.3].map(x => R('brass', .77, .06, x, 1.25, 0, 0, 1.57)),
      B('dark', 1.1, 1.9, 1.5, -1.25, 1.35, 0), B('rust', 1.3, .12, 1.7, -1.25, 2.35, 0), C('dark', .26, .18, .9, 1.3, 2.3, 0),
      S('brass', .25, .4, 2, 0), C('glowO', .2, .2, .1, 1.74, 1.4, 0, 0, 0, 1.57), B('glowO', .5, .4, 1.54, -1.25, 1.7, 0),
      B('team', .9, .3, 1.56, -1.25, 1.1, 0), sh(new THREE.ConeGeometry(.8, .8, 4), 'iron', 2, .5, 0, 0, 0, -1.57),
    ],
    ...Object.fromEntries([-1.3, -.3, .5, 1.3].map((x, i) => [
      `w${i}`,
      [
        'base', [x, .5, 0], C('dark', .38, .38, 1.5, 0, 0, 0, 1.57, 0, 0, 14), B('brass', .66, .08, 1.56, 0, 0, 0),
        B('brass', .08, .66, 1.56, 0, 0, 0),
      ],
    ])),
  },
  (P, u) => {
    for (let i = 0; i < 4; i++) P[`w${i}`].rz = -u.w * 2.6;
    P.base.y = sin(u.t * 9) * .012;
  },
  { h: 3, smoke: [[1.3, 2.9, 0, .5]] }
);
rb('x_relic', 1.9, {
  base: [
    '', [0, 0, 0], ...pour(2, .2), T('gun', [1, .7], [.7, .5], 1.4, 0, .9, 0, .06, .3, .1),
    ...[.4, .62, .84, 1.06, 1.28].map((y, i) => B(
      i % 2 ? 'char' : 'glowV', .7 - i * .04, .08, .72 - i * .04, -.02 + y * .02, y, 0, .06, .3, .1
    )),
    L('char', .03, .02, [.4, .2, .3], [.85, .05, .6]), L('char', .03, .02, [-.4, .2, -.3], [-.8, .05, -.6]),
  ],
});

// =============================== WORLD ===============================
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
    ...ringOf(5, (a, i) => [leaf('moss', a + .4, .3, .09, .62)]),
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
// Sizes on the battlefield. A person is about 1.4 units tall; tanks, beasts and ships are measured against that (still smaller than in real
// life, or a street would not hold them).
// [size, size for which muzzles and smoke were placed]
const SIZE = {
  s_worker: [1.05], s_worker_b: [1.02], s_gun: [1.05], s_gun_b: [1.02], s_gun_c: [1.05], s_gun_d: [1.02], s_burn_b: [1.05],
  s_catch_b: [1.05], s_walk_b: [1.12], s_catch: [1.05], s_burn: [1.08], s_hound: [1], s_hound_r: [1], s_walk: [1.12], s_beast: [1.25, 1.08],
  s_tank: [1.5], s_tank_b: [1.5], s_tank_c: [1.5], s_tank_d: [1.5], s_ship: [1.42], s_fort: [1.26, 1],
  m_worker: [1.15, 1.4], m_claw: [1.15, 1.4], m_acid: [1.2, 1.35], m_burst: [1.15, 1.35], m_brute: [1.15, 1], m_shell: [1.3, 1.1],
  m_spore: [1.05, 1.05], m_moth: [1.2, 1.35], m_veil: [1.15, 1.25], m_col: [1.28, 1.05], m_vat: [1.2, 1.1], m_brood: [1.15, 1.3],
  m_deep: [1.08, 1],
  r_worker: [1.05, 1.2], r_mite: [1.05, 1.25], r_auto: [1.05], r_weld: [1.05], r_thresh: [1.4, 1.1], r_tri: [1.3], r_bomb: [1.4, 1.1],
  r_moloch: [1.25, 1], r_titan: [1.18, 1],
  e_worker: [1, 1.1], e_worker_b: [1, 1.1], e_guard: [1.05], e_guard_b: [1.05], e_aegis_b: [1.05], e_rail: [1.05], e_aegis: [1.05],
  e_tank: [1.5], e_wing: [1.45], e_frig: [1.55], e_dread: [1.6, 1.35],
};
for (const [id, [sc, was = 1.15]] of Object.entries(SIZE)) {
  const M = MODELS[id], k = sc / was, f = v => v?.map(n => n * k);
  Object.assign(M, { sc, grow: k, h: M.h * k, muzzle: f(M.muzzle), siegeMuzzle: f(M.siegeMuzzle), smoke: M.smoke?.map(f) });
}
