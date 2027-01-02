// Procedural models. Every model is a small skeleton: named parts with a parent and a pivot, plus an
// animation function that poses the parts each frame. Forward is +X, up is +Y.
// This file holds def() and more() and every building block that several factions share.
import * as THREE from '../../vendor/three.module.js';
import { skinned } from '../flesh.js';
import { SIZE } from './sizes.js';
import {
  setDetail, getDetail, MAT, bake, ca, S, L, C, sh, sa, T, B, pair, E, M, cut, R, chain, loft, paint, ringOf, at, put
} from '../shapes.js';

export const MODELS = {};
// parts: {name: [parent, [pivot], shapes...]}
export function def(id, parts, anim, opt = {}) {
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
export function more(id, parts, fine = 1) { // fine: only visible close up
  for (const [n, shapes] of Object.entries(parts)) {
    const p = MODELS[id].parts.find(p => p.n === n);
    if (!p) throw new Error(id + ' has no part ' + n);
    p.shapes.push(...shapes.flat(9).map(s => (fine ? { ...s, fine } : s)));
  }
}
// Parts that a main building grows on a higher tier: {name: [tier, parent, [pivot], shapes...]}. u.tier runs from 1 to 3, with everything
// in
// between while it is being raised
export function grows(id, parts, anim) {
  const M = MODELS[id], old = M.anim;
  for (const [n, [, parent, p, ...shapes]] of Object.entries(parts)) {
    M.parts.push({ n, parent: M.parts.findIndex(q => q.n === parent), p, shapes });
    M.pose.push(M.P[n] = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 });
  }
  M.anim = Object.assign((P, u) => {
    old(P, u);
    for (const n in parts) {
      const k = Math.max(0, Math.min(1, (u.tier ?? 1) - parts[n][0] + 1));
      P[n].s = k < .02 ? .001 : k + sin(k * 3.14) * .12;
    }
    anim?.(P, u);
  }, { closure: { old, parts, anim } });
}
// ---- animation helpers. u: {t time, w walk phase, mv 0..1 moving, a seconds since shot, wk working 0..1, sg siege 0..1, aim, hp 0..1}
export const sin = Math.sin, abs = Math.abs,
  kick = (a, len = .25) => (a < len ? 1 - a / len : 0),
  swing = (a, len) => (a < len ? sin(a / len * Math.PI) : 0);

// from 0 to 1 between a and b, soft at both ends
export const ss = (v, a, b) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// Houses of the Elites arrive as a bud. u.out: how far one has opened, 0 to 1. What waits h deep below the deck comes up out of it
export const rise = (p, k, h) => { p.y -= h * (1 - k); if (k <= 0) p.s = .001; };
// The leaves of the deck lie down first, then the lid goes away. A house that flies lifts them a little
export const fan = (P, u, n, a0) => {
  const o = u.out ?? 1;
  for (let i = 0; i < n; i++) {
    const p = P['leaf' + i];
    p.ry = -a0 - i * 6.283 / n;
    p.rz = (1 - ss(o, i * .01, .13 + i * .01)) * 1.46 + (u.fly || 0) * .55;
  }
  P.lid.y = -ss(o, .08, .2) * .9;
  if (o > .2) P.lid.s = .001;
};

// How far the hips have to come down so that the lower foot touches the ground, for legs of length 1/4 + 1/4
const stand = P => {
  let low = 9;
  for (const s of ['L', 'R']) {
    const a = P['leg' + s].rz, b = a + P['shin' + s].rz;
    for (const x of [-.06, .14]) low = Math.min(low, -.25 * ca(a) + x * sa(b) - .287 * ca(b));
  }
  return -.537 - low;
};
// Whoever waits puts the weight on one leg, and after a while on the other
const shift = (P, u, k) => {
  const q = max0(Math.min(1, sin(u.t * .33) * 3)), r = max0(Math.min(1, -sin(u.t * .33) * 3));
  P.hip.z = (q - r) * .018 * k;
  P.hip.rx = (r - q) * .035;
  P.torso.rx = (q - r) * .04;
  P.legL.rz = q * .1;
  P.shinL.rz = -q * .2;
  P.legR.rz = r * .1;
  P.shinR.rz = -r * .2;
};
// Two hands on a weapon: the left shoulder points forward, the eyes stay on the target. wield() lays the weapon into the arms, ready()
// moves
// both arms with it. Shapes of the weapon lie along x, with the grip at .17 and the barrel at a height of -.16
const TURN = .7;
export const wield = (l, x = 0, y = .06, z = .04) => put(l, x, y, z, 1, 0, TURN, 0);
export const ready = (P, u, { back = .1, lift = .12, low = .38, rest = 1.3 } = {}) => {
  const f = kick(u.a, .2), q = max0(Math.min(1, (u.a - rest) * 3)) * (1 - u.mv * .75), // lowered after a while without a target
    r = u.mv * max0(Math.min(1, u.a * 2 - 1)), turn = TURN * (1 - r * .8); // whoever only runs carries it across the chest and faces forward
  P.torso.ry = P.torso.ry * (.4 + r * .45) - turn;
  P.head.ry = P.head.ry * (.3 + q) + turn;
  P.head.rz -= (1 - q) * .07 * (1 - u.mv);
  P.head.rx = (1 - q) * .1;
  for (const s of ['armL', 'armR']) {
    P[s].rz = P[s].rz * .12 + f * lift - q * low - r * .2;
    P[s].x = -f * back * ca(TURN);
    P[s].z = f * back * sa(TURN);
  }
  P.torso.rz += f * .05 - (1 - q) * .05;
};

// A rifle as long as its owner: a joint of its own, and both hands find it wherever it is. Shoulder, elbow and wrist of the resting arms are
// in MARK, all seen from the chest. Three ways to hold it: kneeling behind it, across the chest on the run, and lowered
const MARK = {
  L: { s: [0, .3835, -.2419], e: [.11, -.17, .03], w: [.2, .05, .14], out: [-.1, -1, -.25] },
  R: { s: [0, .3835, .2419], e: [-.05, -.2, .05], w: [.12, .055, -.09], out: [-.5, -.8, .6] },
};
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit3 = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); },
  // the turn that brings a to A and the plane of a and n to that of A and N, as angles of a joint
  turned = (a, n, A, N) => {
    const f = [unit3(a), unit3(n)], F = [unit3(A), unit3(N)];
    f.push(cross3(f[0], f[1]));
    F.push(cross3(F[0], F[1]));
    return [0, 1, 2].map(i => [0, 1, 2].map(j => F[0][i] * f[0][j] + F[1][i] * f[1][j] + F[2][i] * f[2][j]));
  },
  bend = (p, m) => { p.rx = Math.asin(Math.max(-1, Math.min(1, -m[1][2]))); p.ry = Math.atan2(m[0][2], m[2][2]); p.rz = Math.atan2(m[1][0], m[1][1]); };
const grip = (up, fore, { s, e, w, out }, h) => {
  const a = Math.hypot(...e), b = Math.hypot(...w), t = h.map((v, i) => v - s[i]), L = Math.min(Math.hypot(...t), (a + b) * .995), u = unit3(t),
    d = (a * a - b * b + L * L) / (2 * L), q = Math.sqrt(Math.max(0, a * a - d * d)), k = out[0] * u[0] + out[1] * u[1] + out[2] * u[2],
    o = unit3(out.map((v, i) => v - u[i] * k)), E = u.map((v, i) => v * d + o[i] * q), F = u.map((v, i) => v * L - E[i]), n = cross3(e, w), N = cross3(E, F),
    U = turned(e, n, E, N), W = turned(w, n, F, N);
  bend(up, U);
  bend(fore, [0, 1, 2].map(i => [0, 1, 2].map(j => U[0][i] * W[0][j] + U[1][i] * W[1][j] + U[2][i] * W[2][j])));
};
export const marksman = (P, u) => {
  const run = Math.min(1, u.mv * 1.4), aim = Math.max(u.engaged || 0, u.a < 2.6 ? 1 : 0) * (1 - run), low = (1 - aim) * (1 - run), f = kick(u.a, .32), turn = .85, G = P.gun;
  // kneeling: one knee on the ground, the other one carries the elbow
  P.legL.rz += (1.58 - P.legL.rz) * aim;
  P.shinL.rz += (-1.56 - P.shinL.rz) * aim;
  P.legR.rz += (-.14 - P.legR.rz) * aim;
  P.shinR.rz += (-1.92 - P.shinR.rz) * aim;
  P.legL.ry = .12 * aim;
  P.legR.ry = -.5 * aim;
  P.hip.x = -f * .05 * aim;
  P.hip.z *= 1 - aim;
  P.hip.rx *= 1 - aim;
  P.torso.rx *= 1 - aim;
  P.torso.ry = P.torso.ry * (.25 * run) - turn * (1 - run);
  P.torso.rz = P.torso.rz * (1 - aim) + aim * (-.13 + f * .09);
  P.head.ry = P.head.ry * (1 - aim) * (.4 + .6 * run) + turn * (1 - run);
  P.head.rx = .16 * aim;
  P.head.rz = P.head.rz * (1 - aim) + aim * (.02 - f * .05);
  // where the rifle is: at the shoulder, across the chest, or with the muzzle down
  G.x = aim * (.1 - f * .11) + run * .15 + low * .1;
  G.y = aim * .115 + run * -.285 + low * -.015 + run * sin(u.w * 3.6) * .012;
  G.z = aim * (-.03 + f * .08) + run * -.1 + low * -.02;
  G.ry = aim * turn + run * 1.12 + low * turn;
  G.rz = aim * (.13 + f * .05) + run * .72 + low * -.5;
  G.rx = run * -.25;
  const cy = ca(G.ry), sy = sa(G.ry), cz = ca(G.rz), sz = sa(G.rz), cx = ca(G.rx), sx = sa(G.rx),
    at = (x, y) => [(cy * cz + sy * sx * sz) * x + (sy * sx * cz - cy * sz) * y + G.x, cx * sz * x + cx * cz * y + .4435 + G.y, (cy * sx * sz - sy * cz) * x + (sy * sz + cy * sx * cz) * y + .2619 + G.z];
  P.armL.x = P.armL.y = P.armL.z = P.armR.x = P.armR.y = P.armR.z = 0;
  grip(P.armR, P.foreR, MARK.R, at(.03, -.2));
  grip(P.armL, P.foreL, MARK.L, at(.33 - run * .03, -.195));
};

// Something heavy in both arms: they stop swinging, and the back leans against the weight
export const hug = (P, u) => {
  const k = u.carry || 0;
  P.armL.rz += (.16 - P.armL.rz) * k;
  P.armR.rz += (.16 - P.armR.rz) * k;
  P.torso.rz += .1 * k;
};

// Two-legged figures share one skeleton
// How people run: hip and knee over one stride, as sums of four waves. They are fitted so that the foot that carries stays where it is on the
// ground; it carries for a quarter of the stride, and between two steps nobody touches the ground at all. q: 0 when the heel comes down.
// far: how far somebody reaches out, less under a heavy load. One stride of legs of length 1/4 + 1/4 covers 1.8 cells
const STRIDE = 1.8, HIP = [0, .342, -.554, -.066, .057, -.044, .02, -.035, -.015], KNEE = [.978, -.626, -.513, .019, .246, -.106, .079, -.038, -.019];
const waves = (l, q) => {
  let r = l[0];
  for (let i = 1; i < 5; i++) r += l[i * 2 - 1] * ca(q * i) + l[i * 2] * sa(q * i);
  return r;
};
export const sprint = (P, w, m, k, far) => {
  const lead = ca(w + 1.02), on = ca(w - .94), hop = sin(w * 2);
  for (const [n, q] of [['L', w], ['R', w + 3.1416]]) {
    P['leg' + n].rz = (.24 + waves(HIP, q) * far) * m;
    P['shin' + n].rz = -Math.max(.08, waves(KNEE, q)) * m;
  }
  // the hips go with the leg that swings forward, shoulders and arms against it, and the head looks where it is going
  P.hip.y = (.04 - .022 * hop) * k * m;
  P.hip.z = -on * .012 * k * m;
  P.hip.rx = on * .07 * m;
  P.hip.ry = -lead * .17 * m;
  P.torso.rx = -on * .1 * m;
  P.torso.ry = lead * .4 * m;
  P.torso.rz = (-.27 + hop * .035) * m;
  P.head.ry = -lead * .2 * m;
  P.head.rz = (.2 - hop * .03) * m;
  P.armL.rz = (.15 - lead * .75) * m;
  P.armR.rz = (.15 + lead * .75) * m;
  P.armL.y = P.armR.y = hop * .014 * k * m;
};
export function biped(id, o) {
  const k = o.k || 1, H = .52 * k, s = (o.wide || .13) * k, far = o.far || 1, pace = 6.2832 / (STRIDE * far * (SIZE[id]?.[0] || 1.15));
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
    o.opt?.people ? Object.assign((P, u) => {
      const br = sin(u.t * 2.1) * .02;
      sprint(P, u.w * pace / k, u.mv, k, far);
      P.torso.rz += br;
      P.head.ry += (1 - u.mv) * sin(u.t * .7) * .3;
      if (!u.mv && !o.hold) shift(P, u, k);
      o.anim?.(P, u);
      P.hip.y += br * .5 + stand(P) * k * (1 - u.mv);
    }, { closure: { o, k, pace, far } }) : Object.assign((P, u) => { // machines and beasts walk
      const w = u.w * (o.pace || 4.9) / k, m = u.mv, br = sin(u.t * 2.1) * .02;
      // the left foot stands while w runs from 1.57 to 4.71. Who swings a leg forward lifts the knee and folds the shank
      for (const [n, q] of [['L', w - 1.5708], ['R', w + 1.5708]]) {
        P[`leg${n}`].rz = (reach(q, .5) * .6 + raise(q, .5) * .45) * m;
        P[`shin${n}`].rz = -raise(q, .5) * 1.8 * m;
      }
      // the weight moves over the leg that stands, the hips turn with the step and the shoulders against it
      P.hip.z = ca(w) * .022 * k * m;
      P.hip.rx = -ca(w) * .045 * m;
      P.hip.ry = -sin(w) * .1 * m;
      P.torso.rz = -.13 * m + br;
      P.torso.ry = sin(w) * .22 * m;
      P.torso.rx = ca(w) * .04 * m;
      P.head.ry = (1 - m) * sin(u.t * .7) * .3 - sin(w) * .1 * m;
      P.head.rz = .1 * m;
      P.armL.rz = -sin(w) * .45 * m;
      P.armR.rz = sin(w) * .35 * m;
      if (!m && !o.hold) shift(P, u, k);
      o.anim?.(P, u);
      P.hip.y += br * .5 + stand(P) * k;
    }, { closure: { o, k } }), // the exporter for Godot has to know what the function uses
    { h: 1.25 * k, ...o.opt }
  );
}

export const max0 = v => Math.max(0, v);
export const bolts = (l, r = .014, m = 'silver') => l.map(p => S(m, r, ...p)),
  row = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) * 2 - 1 : 0)).flat(9);

// Made for killing: bare grey steel, sharp edges and one red light. Their parts are functions, because the Survivors build with them.
export const spike = (r, a, b, m = 'blade') => L(m, r, r * .08, a, b), hose = (r, a, b) => L('char', r, r, a, b);
export const missile = (x, y, z, k = 1, rz = 0) => [
  C('plate', .036 * k, .036 * k, .26 * k, x, y, z, 0, 0, 1.57 + rz),
  sh(new THREE.ConeGeometry(.036 * k, .1 * k, 6), 'warn', x + .18 * k * ca(rz), y + .18 * k * sa(rz), z, 0, 0, -1.57 + rz),
];
export const pod = (x, y, z, ny, nz, k = 1, m = 'gun', rz = 0) => [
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
export const tread = (z, l, h, w = .3) => [
  B('track', l, h, w, 0, 0, z), ...[-1, 1].map(s => C('track', h / 2, h / 2, w, s * l / 2, 0, z, 1.57, 0, 0, 18)),
  B('char', l * .98, h * .62, w + .03, 0, 0, z), ...[-1, 1].map(s => C('char', h * .34, h * .34, w + .04, s * l / 2, 0, z, 1.57, 0, 0, 16)),
  // wheels are round, so nobody misses that they turn
  ...[-.36, -.12, .12, .36].map(k => C('plate', h * .23, h * .23, w + .07, k * l, -h * .08, z, 1.57, 0, 0, 16)),
];
export const optic = (r, x, y, z = 0, m = 'glowR') => [
  C('char', r * 1.5, r * 1.7, .1, x - .02, y, z, 0, 0, 1.57, 8), S(m, r, x + .02, y, z, .6, 1, 1),
];
// The line soldier: a skeleton of steel around a laser
export const autoHead = (e = 'glowR') => [
  T('gun', [.13, .11], [.21, .17], .15, .01, .08, 0), T('plate', [.18, .185], [.1, .1], .07, -.01, .18, 0),
  B('char', .05, .035, .15, .1, .085, 0),
  ...pair(s => [S(e, .021, .125, .088, s * .042, .6, 1, 1), B('char', .05, .1, .02, .06, .0, s * .06)]),
  T('plate', [.06, .1], [.09, .12], .06, .07, -.01, 0), C('char', .035, .045, .1, -.02, -.03, 0),
];
export const autoTorso = [
  T('gun', [.16, .2], [.28, .4], .34, 0, .22, 0),
  ...pair(s => [
    T('plate', [.06, .13], [.1, .18], .2, .12, .27, s * .1, 0, s * .3, -.12), L('char', .02, .02, [.1, .12, s * .03], [.02, .02, s * .1]),
    L('char', .02, .02, [.11, .17, s * .03], [.02, .08, s * .13]),
  ]),
  B('char', .2, .26, .24, -.17, .26, 0), ...pair(s => [C('gun', .04, .05, .3, -.25, .32, s * .08), S('glowR', .02, -.25, .48, s * .08)]),
];
export const rLeg = [
    L('gun', .055, .035, [0, 0, 0], [0, -.25, 0]), T('plate', [.07, .1], [.13, .13], .2, .02, -.1, 0), S('char', .05, 0, -.25, 0),
  ],
  rShin = [
    L('gun', .035, .03, [0, 0, 0], [0, -.21, 0]), T('plate', [.05, .07], [.11, .12], .2, .035, -.1, 0),
    T('char', [.24, .12], [.1, .09], .07, .04, -.245, 0), spike(.02, [.13, -.25, .035], [.24, -.27, .045]),
    spike(.02, [.13, -.25, -.035], [.24, -.27, -.045]),
  ];
export const threshHull = (e = 'glowR', cab = 1) => [ // cab: the cabin; whoever puts a turret there leaves it out
  ...tread(-.5, 1.3, .44, .28), ...tread(.5, 1.3, .44, .28), T('gun', [1.35, .74], [.95, .56], .34, -.04, .16, 0),
  ...(cab ? [T('plate', [.5, .7], [.2, .4], .3, .34, .42, 0, 0, 0, -.18, -.1), ...pair(s => B(e, .03, .035, .17, .5, .4, s * .14))] : []),
  ...pair(s => [
    T('plate', [.9, .07], [.6, .04], .2, -.08, .32, s * .4, s * .3),
    spike(.05, [.1, .3, s * .42], [.02, .5, s * .72]), spike(.05, [-.3, .3, s * .42], [-.4, .5, s * .72]),
  ]),
];
export const triHead = (e = 'glowR') => [
  T('gun', [.62, .4], [.8, .62], .2, .02, -.02, 0), T('plate', [.78, .6], [.3, .26], .24, -.02, .2, 0, 0, 0, 0, -.12),
  T('plate', [.4, .3], [.12, .1], .3, .46, .02, 0, 0, 0, -1.57),
  ...pair(s => [
    T('plate', [.5, .04], [.2, .02], .3, -.2, .2, s * .32, s * .5), L('char', .05, .04, [.1, .1, s * .33], [.62, .1, s * .27]),
    B(e, .03, .03, .13, .42, .1, s * .12), hose(.025, [-.3, .0, s * .18], [-.1, -.16, s * .1]),
  ]),
  spike(.05, [-.25, .28, 0], [-.6, .72, 0], 'plate'),
];

// Living things never move evenly: noise, sudden twitches, weight that swings after every turn, legs that shift while standing
export const nz = (t, k) => (sin(t * 1.31 + k) + sin(t * 2.13 + k * 1.7) + sin(t * .71 + k * 2.9)) / 3,
  hash = n => { const v = sin(n * 91.7) * 4375.5; return (v - Math.floor(v)) * 2 - 1; };
// calm: somebody who is only looked at, in the codex or as a portrait, moves softly
export const still = { calm: false };
export const twitch = (t, k, len = 1.6) => {
  if (still.calm) return (sin(t * .9 / len + k * 2.1) + sin(t * 1.7 / len + k * 5.3)) * .3;
  const q = t / len + k * 7.3, i = Math.floor(q), f = Math.min(1, (q - i) * 7), e = f * f * (3 - 2 * f);
  return hash(i + k * 13 - 1) * (1 - e) + hash(i + k * 13) * e;
};
export const alive = (P, u, o = {}) => { // call last: adds to whatever the pose already does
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
export function quad(o) {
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
// How a foot walks: for a part of the step, the duty, it stands still while the body passes over it, then it swings forward, lifted.
// q: where in the step, a whole one is 2 pi. reach: 1 in front, -1 behind; raise: 0 on the ground, 1 at its highest
const part = q => q / 6.28318531 - Math.floor(q / 6.28318531);
export const reach = (q, duty) => (part(q) < duty ? 1 - 2 * part(q) / duty : -ca((part(q) - duty) / (1 - duty) * 3.14159265)),
  raise = (q, duty) => (part(q) < duty ? 0 : sin((part(q) - duty) / (1 - duty) * 3.14159265));
// Four legs: the duty, and where in the step each leg is. So that no foot slides, sp has to be duty * 3.14 / (sin(amp) * height of the
// hip * size)
const GAIT = { trot: [.5, 0, .5, .5, 0], gallop: [.38, 0, .08, .46, .54], walk: [.56, 0, .5, .25, .75] };
export const pace = (P, u, g, sp, amp, fold = 1.8, knee = .8) => ['fl', 'fr', 'hl', 'hr'].forEach((n, i) => {
  const [duty, ...at] = GAIT[g], q = u.w * sp + at[i] * 6.28318531, m = u.mv, c = (u.t * .17 + i * .27) % 1,
    step = (1 - m) * (c < .05 ? sin(c / .05 * Math.PI) : 0);
  P[n].rz = (reach(q, duty) * amp + raise(q, duty) * knee) * m + step * .3;
  P[n + 'd'].rz = -raise(q, duty) * fold * m - step * .5;
});
// Toes one by one, each with its claw
export const paw = (n, r = 0, len = 0, mat) => (fr, s, x, y, R, m2) => {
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
export const both = l => [l].flat(9).map(s => ({ ...s, both: 'head' })); // a neck: part of the body and of the finer mesh of the head
// Eye deep in its socket, with lids around it. z points away from the head
export const orb = (sk, x, y, z, r, m = 'glowE') => {
  const s = Math.sign(z);
  return [
    cut(r * .9, E(sk, [x, y, z + s * r * .6], [r * 1.7, r * 1.25, r * 1.2])), { ...S(m, r, x, y, z), hard: 1 },
    { ...R(sk, r * 1.16, r * .36, x, y, z + s * r * .3, 0, s * .15, 0), soft: 1 },
    { ...L(sk, r * .5, r * .3, [x + r * 1.5, y + r * .9, z + s * r * .1], [x - r * 1.7, y + r * 1.0, z + s * r * .2]), soft: 1 },
  ];
};
export const ribs = (m, xs, top, side, low, z, r) => pair(s => xs.flatMap(x => chain(
  m, [[x, top, s * z * .7, r], [x - r * 2, side, s * z, r], [x - r, low, s * z * .72, r * .6]], { soft: 1 }
)));
export const bristles = (m, n, f, r = .02) => Array.from({ length: n * 3 }, (_, i) => {
  const [a, b] = f(i / 3), q = hash(i * 3.7) * r * 1.6, k = .5 + hash(i * 1.3) * .12;
  return L(m, r * .55, r * .08, [a[0], a[1] - r * .6, a[2] + q], a.map((v, j) => v + (b[j] - v) * k + (j === 2 ? q : 0)));
});
export const BEAST = { zone: { head: .6 }, melt: .5 };
export const bags = (n, f) => Array.from({ length: n }, (_, i) => {
  const [x, y, z] = f(i);
  return S('cloth', .069, x, y, z, 1.81, .9, 1.38); // small enough to count as a small ball, they come in heaps
});
export const skull = (eye = 'coal') => [
  S('bone', .15, 0, .06, 0, 1.1, .95, .9), L('bone', .1, .06, [.06, 0, 0], [.3, -.07, 0]),
  ...pair(s => [
    S(eye, .042, .1, .07, s * .085, .8, 1, .7), L('bone', .04, .008, [-.02, .14, s * .1], [-.1, .38, s * .24]),
    ...[.14, .2, .26].map(x => L('bone', .014, .003, [x, -.05, s * .05], [x + .01, -.14, s * .05])),
  ]),
  S('coal', .02, .3, -.05, 0),
];
// People first: faces, jackets, work boots (people.js). The parts are tied, strapped and screwed on top, and none of them matches
export const PERSON = { people: true, flesh: true, body: 'person', fine: .72, melt: .65, zone: { head: .5, hand: .62 }, hy: .47 };
// Somebody who only stands there: a sculpted person as one solid shape, for towers and cockpits. stone: a figure hewn from one material
export const statue = (l, x, y, z, k = 1, ry = 0, stone = '', rx = 0, rz = 0) => ({
  statue: 1, m: 'human',
  g: {
    make: () => {
      const g = skinned([{ n: 'a', parent: -1, p: [0, 0, 0], shapes: l }], getDetail(), MAT, bake, { ...PERSON, diag: 1.5 });
      if (stone) {
        const [c, metal, rough] = MAT[stone], q = new THREE.Color(c), { color, aMat, normal } = g.attributes;
        for (let i = 0; i < color.count; i++) {
          const v = .75 + .25 * normal.getY(i);
          color.setXYZ(i, q.r * v, q.g * v, q.b * v);
          aMat.setXYZW(i, metal, rough, 0, 0);
        }
      }
      return g;
    },
    ops: [at(x, y, z, rx, ry, rz, k, k, k)],
  },
});

// A Bile Toad in a screw press. Turn the wheel, and it spits. Three pieces: the cage, the toad, and the plate that comes down on it
export const PRESS = {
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
export const wash = (m, x, y, z, w, h) => B(m, w, h, .02, x, y - h / 2, z);

// Everything money could buy before the war: white ceramic, gold trim, blue light, and nothing ever touches the ground if it can hover
export const trim = (r, x, y, z, w = .02, rx = 1.57, rz = 0) => R('gold', r, w, x, y, z, rx, 0, rz, 26);
export const engine = (x, y, z, r) => [
  C('navy', r, r * 1.15, r * 2.2, x, y, z, 0, 0, 1.57, 18), R('gold', r * 1.13, r * .09, x - r * .95, y, z, 0, 1.57),
  S('glowB', r * .85, x - r * 1.15, y, z, .4, 1, 1),
];
export const ports = (n, x0, dx, y, z) => Array.from({ length: n }, (_, i) => B('glowB', dx * .5, .025, .02, x0 + i * dx, y, z));
