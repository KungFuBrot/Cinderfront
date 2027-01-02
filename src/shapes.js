// The clay everything is made of: materials and simple shapes. A model lists shapes, they become geometry when it is first drawn.
import * as THREE from '../vendor/three.module.js'; // by path, because workers know no import map

// colour, metalness, roughness, glow, team tint. Below zero the second number names a surface instead: -1 cloth, -.8 leather, -.5 clean
// skin, -.44 hair
export const MAT = {
  iron: [0x5a5c63, .85, .48], dark: [0x2a2b31, .7, .6], brass: [0x86704a, .6, .62], copper: [0x7d5641, .5, .7], rust: [0x7a4127, .45, .85],
  leather: [0x54392a, -.8, .78], coal: [0x18161a, .1, .95],
  hide: [0x4f2422, 0, .42], skin: [0xc4c4c4, 0, .45, .06, 1], pus: [0x9fd43c, 0, .3, .55],
  flesh: [0x74483f, 0, .62], pale: [0x9c8a72, 0, .68], bone: [0xddd0b0, 0, .55], sinew: [0x5e2f35, 0, .5], moss: [0x4d5a2a, 0, .95],
  stone: [0x3f4454, .25, .7], slate: [0x272b38, .4, .55], silver: [0xaab4c8, .95, .28], gold: [0xd9b061, 1, .27],
  denim: [0x36455c, -1, .95], olive: [0x4e5135, -1, .95], wool: [0x5f4238, -1, .98], canvas: [0x7a6a4c, -1, .95],
  scarf: [0xb8b8b8, -1, .9, .03, 1], boot: [0x33241a, -.8, .7], glove: [0x2b2622, -.8, .75], sole: [0x17130f, -.8, .9],
  weave: [0x39424f, -.7, .42], weave2: [0x1c222b, -.7, .5], greyhair: [0x8d857a, -.44, .8], redhair: [0x7a3a1c, -.44, .7],
  eyew: [0xcfc6b8, 0, .25], iris: [0x20140c, 0, .15], stubble: [0x5a463c, -.5, .75], tent: [0x2a2433, 0, .42], tentb: [0x75606a, 0, .45],
  brain: [0x5b3444, 0, .42, .05],
  hazard: [0xc99a1e, .2, .6], wood: [0x6b4a2c, 0, .9], cloth: [0x857657, -1, .95], rope: [0xb09a6a, 0, .95], leaf: [0x49552a, 0, .9],
  dry: [0x5a4630, 0, .95],
  cera: [0x9fabb8, .4, .42], navy: [0x1d2a42, .6, .42], fair: [0xb4917c, -.5, .58], lip: [0x9a4f45, -.5, .5], platin: [0xe2d2ae, -.44, .6],
  chest: [0x5a3522, -.44, .6], coalhair: [0x1d1714, -.44, .55], suit: [0x232c3c, -1, .9], cloak: [0x2f3b34, -1, .95],
  visor: [0x3fa8e8, .2, .15, .55], glassy: [0x24425e, .5, .1, .05], glass: [0x8fcdf0, .3, .12, .12],
  gun: [0x4b5058, .62, .46], plate: [0x686f78, .65, .42], blade: [0xb4bdc8, 1, .22], char: [0x303338, .45, .6], warn: [0xb0261a, .3, .5],
  gore: [0x5e0d10, 0, .16], gut: [0x8c3a36, 0, .2], glowE: [0xffc861, 0, .4, 2.1], glowD: [0xc9861c, 0, .2, .55], gaunt: [0x2c2420, 0, .85], shroud: [0x3d372f, 0, .9],
  glowR: [0xff0400, 0, .6, .85], helm: [0x6b4d22, .7, .62],
  human: [0xa98368, -.5, .62], bruise: [0x6e4a63, 0, .5], pink: [0xb4766e, 0, .5], mole: [0x322d33, 0, .8], rat: [0x40352f, 0, .75],
  toad: [0x48511f, 0, .3], toadb: [0x968c58, 0, .32], night: [0x211a26, 0, .55], membrane: [0x4e1f30, 0, .85], dust: [0x8c8360, 0, .95],
  rhino: [0x4d4b4c, 0, .55], heart: [0x74202c, 0, .3, .07], heartb: [0xa04c44, 0, .36, .08],
  deer: [0x50341f, 0, .92], mush: [0xd86c25, 0, .5, .3], mushb: [0x7650d8, 0, .5, .55], shag: [0x3a2218, 0, .95], shell: [0x26331f, .1, .6],
  shellb: [0x7d6c34, .1, .6], leech: [0x4a2230, 0, .3], wolf: [0x4e5a6a, -.82, .95], wolfb: [0x728090, -.82, .95], wolfd: [0x242b36, -.82, .95], dog: [0x6a4a34, 0, .9], dogb: [0xa58a68, 0, .9], bear: [0x3d2c22, 0, .95],
  bearb: [0x6b5138, 0, .95], fur: [0x6b553c, -.12, .98],
  husk: [0x8a7c68, 0, .42], horn: [0x2a221c, 0, .45], horn2: [0xb3a27c, 0, .6], horn3: [0xc7b48c, 0, .6], bone2: [0xd9cba8, 0, .45],
  carap: [0x2f3b22, 0, .5], carapb: [0x8a7638, 0, .55],
  rock: [0x6b5f55, 0, .95], straw: [0x8f7440, 0, .95], cactus: [0x4f7048, 0, .8], bloom: [0xe0482c, 0, .6, .35], fern: [0x3b521c, 0, .9],
  petal: [0xb794ee, 0, .5, .55], frost: [0x54709f, 0, .5, .03], frond: [0x34548a, 0, .7], oak: [0x5a4632, 0, .88], drift: [0xa39d90, 0, .85], bark: [0x43362c, 0, .95],
  birch: [0xa9a08e, 0, .9],
  plume: [0x2a2a30, 0, .8], beak: [0xc98a2c, 0, .5], wool2: [0xb8a688, -.12, .98], chitin: [0x3a4a6a, .1, .35],
  capr: [0x7c422a, 0, .5, .02], capv: [0x4b3373, 0, .45, .1], redrock: [0x5b4033, 0, .95],
  mossrock: [0x6b6d58, 0, .95], crete: [0x4f4a45, .05, .95], bus: [0x9a6d22, .32, .7], paint: [0x8f8a80, .32, .7],
  granite: [0x7a7268, .05, .9], hull: [0x8f979f, .28, .45], hull2: [0x24304a, .28, .45], ore: [0x6fb6c9, .7, .25, .25],
  // found in the ruins: tyres, road signs, a car door, tarpaulin
  duster: [0x7d6543, -1, .95], tarp: [0x8a5a34, -1, .95], tyre: [0x1b1a1b, -.8, .92], sign: [0xc9951c, .3, .5], signr: [0x9c2f22, .3, .5],
  teal: [0x3f6f6a, .3, .55], steel: [0x7c7f84, .8, .42],
  // what grows on the Mutants
  sprig: [0x4f8a26, 0, .7, .03], sprig2: [0x8fb03a, 0, .7, .04], vine: [0x35521f, 0, .85], blossom: [0xf09ab8, 0, .6, .14], lily: [0xf3e9d2, 0, .6, .06],
  grove: [0x3c5c22, 0, .75, .02], grove2: [0x67772c, 0, .75, .02], rose: [0x6b1620, 0, .55, .09], abyss: [0x0b2a2b, .1, .08, .08], dusk: [0x54385f, 0, .6, .09], wilt: [0x6d5a3c, 0, .95], ashwood: [0x8d887c, 0, .85],
  honey: [0xffb028, 0, .25, .7], comb: [0xb27a2a, 0, .5], pond: [0x1f8f86, .1, .08, .22], coral: [0xe8604a, 0, .6, .12], jelly: [0x8fd8ff, 0, .2, .6],
  glowC: [0x35e6c4, 0, .5, 1.5],
  azure: [0x38597a, -.5, .5], serpent: [0x2f3a20, 0, .38], wasp: [0xd8981c, 0, .42, .05], wing: [0x8c9a8a, .1, .25, .04],
  // the Elites: enamelled armour, the pressure suit under it, a visor that lets no light in
  shellw: [0xb9c2cc, .32, .3], shelln: [0x243553, .4, .32], eva: [0xa9afb6, -1, .85], under: [0x1b212b, -.8, .7],
  mirror: [0x2f8fe0, .6, .1, .6], amber: [0xe0962a, .85, .14, .12],
  team: [0xb8b8b8, .35, .45, .04, 1], glowO: [0xff7a1e, 0, .5, 1.9], glowG: [0x93e030, 0, .5, 1.15], glowB: [0x46a8f0, 0, .5, 1.7],
  glowV: [0xb06cff, 0, .5, 2.2], aether: [0x9b6cff, .1, .3, 1.1],
  // Lights that live: the last number below zero says how. -1 blinks, -2 flickers like fire, -3 runs upwards, -4 is a bad screen.
  // -5 is no light: a caterpillar track, its links move as far as the vehicle has driven
  blinkR: [0xff1a08, 0, .5, 2.4, -1], blinkO: [0xffa030, 0, .5, 2.4, -1], blinkB: [0x6cc4ff, 0, .5, 2.4, -1],
  fire: [0xff6a14, 0, .5, 2.3, -2],
  runR: [0xff1404, 0, .5, 1.7, -3], runB: [0x46a8f0, 0, .5, 2.2, -3], runG: [0x93e030, 0, .5, 1.7, -3], runV: [0xb06cff, 0, .5, 2.4, -3],
  tube: [0x7fd8c8, 0, .4, 1.3, -4], track: [0x1d1e22, .6, .6, 0, -5], glowT: [0xffffff, 0, .5, 1.5, 1],
};
// How finely shapes are built: 0 far away and shadows (tiny shapes left out), 1 medium, 2 close up
let DETAIL = 1;
export const setDetail = l => (DETAIL = l), getDetail = () => DETAIL;
const SKIP = [.09, .034, .012];
export const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// A shape is a recipe. It is built when a model is first needed, at the current detail, so call sites can still turn and move it.
export function lazy(m, make, first, d) { // d describes simple shapes, so that they can melt into living skin
  const ops = first ? [first] : [],
    g = {
      make, ops, rotateX: a => (ops.push(new THREE.Matrix4().makeRotationX(a)), g),
      rotateZ: a => (ops.push(new THREE.Matrix4().makeRotationZ(a)), g),
      translate: (x, y, z) => (ops.push(new THREE.Matrix4().makeTranslation(x, y, z)), g),
    };
  return { g, m, d };
}
export const at = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(
  V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)
);
const flat = g => {
  g = g.index ? g.toNonIndexed() : g;
  g.computeVertexNormals();
  return g;
};
// Surface of revolution from [radius, y, normal r, normal y]
function lathe(pr, n) {
  const pos = [], nor = [], idx = [], k = pr.length;
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, c = Math.cos(a), t = Math.sin(a);
    for (const [r, y, nr, ny] of pr) {
      const l = Math.hypot(nr, ny) || 1;
      pos.push(r * c, y, r * t);
      nor.push(nr * c / l, ny / l, nr * t / l);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) {
    const p = i * k + j, q = p + k;
    if (pr[j][0] > 0) idx.push(p, p + 1, q);
    if (pr[j + 1][0] > 0) idx.push(q, p + 1, q + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
const round = r => (r < .08 ? [5, 8, 12] : r > .9 ? [16, 24, 36] : [7, 14, 20])[DETAIL];
function cyl(a, b, h, n) { // cylinder with softened rims
  if (n <= 4) return flat(new THREE.CylinderGeometry(a, b, h, n));
  const e = Math.min(h * .3, Math.max(a, b) * .22, .06), sl = (b - a) / h, A = Math.max(0, a - e), B = Math.max(0, b - e);
  return lathe(
    [
      [0, -h / 2, 0, -1], [B, -h / 2, 0, -1], [b, -h / 2 + Math.min(e, h * .3), 1, sl], [a, h / 2 - Math.min(e, h * .3), 1, sl],
      [A, h / 2, 0, 1], [0, h / 2, 0, 1],
    ],
    Math.max(round(Math.max(a, b)), n > 12 ? n : 0)
  );
}
function box(w, h, d) { // box with rounded edges
  const m = Math.min(w, h, d), r = Math.min(m * .42, .11), k = m < [.3, .035, .02][DETAIL] ? 0 : DETAIL === 2 && m > .12 ? 2 : 1;
  if (!k) return new THREE.BoxGeometry(w, h, d);
  const n = k * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position,
    q = g.attributes.normal, H = [w / 2, h / 2, d / 2];
  const T = x => {
    const i = Math.round((x + .5) * n);
    return i <= k ? [-1, i === k ? 0 : 1 - i / k] : [1, i === k + 1 ? 0 : (i - k - 1) / k];
  };
  for (let i = 0; i < p.count; i++) {
    const c = [p.getX(i), p.getY(i), p.getZ(i)].map(T),
      v = c.map(([s, o]) => s * Math.tan(o * Math.PI / 4)),
      l = Math.hypot(...v) || 1,
      u = v.map(x => x / l);
    p.setXYZ(i, ...c.map(([s], j) => s * (H[j] - r) + u[j] * r));
    q.setXYZ(i, ...u);
  }
  return g;
}
function ball(r) {
  const k = r < .07 ? [[5, 3], [8, 6], [12, 8]] : r > .6 ? [[13, 8], [22, 14], [32, 20]] : [[7, 5], [16, 10], [22, 14]];
  return new THREE.SphereGeometry(r, ...k[DETAIL]);
}
function gem(r) { // softened octahedron for worked metal and stone
  const g = ball(Math.max(r, .08)), p = g.attributes.position, q = g.attributes.normal, e = 1.3;
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)],
      l = v.reduce((n, x) => n + Math.abs(x) ** e, 0) ** (1 / e),
      u = v.map(x => x / l),
      k = u.map(x => Math.sign(x) * Math.abs(x) ** (e - 1)),
      m = Math.hypot(...k) || 1;
    p.setXYZ(i, ...u.map(x => x * r));
    q.setXYZ(i, ...k.map(x => x / m));
  }
  return g;
}
// A boulder: a ball hewn by a handful of planes, with worn edges. Every size has its own shape
function rock(r) {
  const g = new THREE.SphereGeometry(r, ...[[10, 7], [20, 13], [30, 20]][DETAIL]), p = g.attributes.position,
    q = g.attributes.normal,
    h = n => { const v = Math.sin(n * 91.7 + r * 517) * 4375.5; return v - Math.floor(v); },
    P = Array.from({ length: 15 }, (_, i) => {
      const y = 1 - (i + .5) / 7.5, a = i * 2.4 + h(i), k = Math.sqrt(1 - y * y);
      return [Math.cos(a) * k, y + (h(i + 40) - .5) * .4, Math.sin(a) * k, r * (.66 + .34 * h(i + 20))];
    });
  for (let i = 0; i < p.count; i++) {
    const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)), u = [p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l];
    let sum = 0, t = 0;
    const n = [0, 0, 0];
    for (const [a, b, c, d] of P) {
      const e = u[0] * a + u[1] * b + u[2] * c;
      if (e < .15) continue;
      const w = Math.exp(-26 * d / e / r);
      sum += w;
      t += w * d / e;
      n[0] += a * w;
      n[1] += b * w;
      n[2] += c * w;
    }
    const k = sum ? Math.min(t / sum, r * 1.15) : r, m = Math.hypot(...n) || 1;
    p.setXYZ(i, u[0] * k, u[1] * k, u[2] * k);
    q.setXYZ(i, n[0] / m, n[1] / m, n[2] / m);
  }
  return g;
}
export function sh(g, m, ...t) { // plain three.js geometry as a recipe
  const p = g.parameters, y = g.type;
  return lazy(
    m,
    () =>
      y === 'DodecahedronGeometry'
        ? rock(p.radius)
        : y === 'ConeGeometry' && !p.openEnded ? cyl(.004, p.radius, p.height, p.radialSegments)
        : y === 'CylinderGeometry' && !p.openEnded && p.thetaLength > 6 ? cyl(p.radiusTop, p.radiusBottom, p.height, p.radialSegments)
        : y === 'CylinderGeometry'
        ? new THREE.CylinderGeometry(
          p.radiusTop, p.radiusBottom, p.height, [10, 18, 28][DETAIL], 1, p.openEnded, p.thetaStart, p.thetaLength
        )
        : g.clone(),
    at(...t)
  );
}
export const B = (m, w, h, d, ...t) => lazy(m, () => box(w, h, d), at(...t));
export const C = (m, a, b, h, x, y, z, rx, ry, rz, n = 10) => lazy(
  m, () => cyl(a, b, h, n), at(x, y, z, rx, ry, rz), { y: 'limb', r0: b, r1: a, l: h * .8 }
);
export const S = (m, r, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0) => lazy(
  m, () => ball(r), at(x, y, z, 0, 0, rz, sx, sy, sz), { y: 'ball', r }
);
export const R = (m, r, w, x, y, z, rx, ry, rz, n = 20) => lazy(
  m, () => new THREE.TorusGeometry(r, w, [3, 7, 10][DETAIL], Math.round((r < .15 ? 12 : n) * [r > .4 ? .75 : .5, 1.2, 1.8][DETAIL])),
  at(x, y, z, rx, ry, rz), { y: 'ring', r, w }
);
// Bent sheet metal: a sphere, open below. a: angle from the pole down to the edge, w: how thick. The last three numbers stretch it
export const D = (m, r, a, w, ...t) => lazy(m, () => {
  const k = [2, 4, 9][DETAIL], q = r - w, pr = [], arc = (i, R, s) => {
    const f = a * i / k;
    pr.push([R * Math.sin(f), R * Math.cos(f), s * Math.sin(f), s * Math.cos(f)]);
  };
  for (let i = 0; i <= k; i++) arc(i, q, -1);
  for (const R of [q, r]) pr.push([R * Math.sin(a), R * Math.cos(a), Math.cos(a), -Math.sin(a)]);
  for (let i = k; i >= 0; i--) arc(i, r, 1);
  pr[0][0] = pr.at(-1)[0] = 0;
  return lathe(pr, [6, 12, 22][DETAIL]);
}, at(...t));
// crystal
export const O = (m, r, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => lazy(
  m, () => MAT[m][3] || m === 'ore' ? new THREE.OctahedronGeometry(r) : gem(r), at(x, y, z, 0, ry, 0, sx, sy, sz)
);
const METAL = new Set([
  'cera', 'navy', 'iron', 'dark', 'brass', 'copper', 'rust', 'silver', 'gold', 'slate', 'gun', 'plate', 'blade', 'char', 'helm',
]);
export const L = (m, r0, r1, a, b) => { // tapered limb from a to b: rounded ends, slightly fuller in the middle
  const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(),
    mid = new THREE.Matrix4().compose(
      V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()),
      V(1, 1, 1)
    );
  return lazy(
    m,
    () => {
      const k = [1, 2, 4][DETAIL], c = METAL.has(m) ? .4 : .95, sl = (r0 - r1) / l, bulge = METAL.has(m) ? 1 : 1.09, pr = [];
      for (let i = 0; i <= k; i++) {
        const t = i / k * Math.PI / 2;
        pr.push([r0 * Math.sin(t), -l / 2 - r0 * c * Math.cos(t), Math.sin(t) * c, -Math.cos(t)]);
      }
      if (bulge > 1) pr.push([(r0 * .6 + r1 * .4) * bulge, -l * .1, 1, sl]);
      for (let i = k; i >= 0; i--) {
        const t = i / k * Math.PI / 2;
        pr.push([r1 * Math.sin(t), l / 2 + r1 * c * Math.cos(t), Math.sin(t) * c, Math.cos(t)]);
      }
      return lathe(pr, round(Math.max(r0, r1)));
    },
    mid, { y: 'limb', r0, r1, l }
  );
};
export const fine = (...l) => l.flat(9).map(s => ({ ...s, fine: 1 })); // only there close up
export const pair = f => [f(-1), f(1)].flat();
export const gear = (m, r, n, w) => [
  C(m, r * .82, r * .82, w, 0, 0, 0, 0, 0, 0, 16),
  ...Array.from({ length: n }, (_, i) => {
    const a = i / n * 6.283;
    return B(m, r * .3, w, r * .26, Math.cos(a) * r * .9, 0, Math.sin(a) * r * .9, 0, -a, 0);
  }),
];
export const ringOf = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * 6.283, i)).flat();
export const ca = Math.cos, sa = Math.sin;

// One shape as geometry. At medium distance small ones do with the coarse version
const build = s => {
  const g = s.g.make();
  let turned = 1;
  for (const o of s.g.ops) {
    g.applyMatrix4(o);
    if (o.determinant() < 0) turned = -turned;
  }
  if (turned < 0 && g.index) {
    const i = g.index.array;
    for (let k = 0; k < i.length; k += 3) {
      const t = i[k];
      i[k] = i[k + 1];
      i[k + 1] = t;
    }
  }
  g.computeBoundingSphere();
  return { g, m: s.m };
};
const small = s => {
  if (DETAIL !== 1 || s.statue) return null;
  DETAIL = 0;
  const q = build(s);
  DETAIL = 1;
  if (q.g.boundingSphere.radius < .085) return q;
  q.g.dispose();
  return null;
};
export function bake(shapes) {
  let all = shapes.flat(9).filter(s => DETAIL === 2 || !s.fine).map(s => small(s) || build(s));
  // glowing eyes are seen from further away than anything else of that size
  const big = all.filter(s => s.g.boundingSphere.radius >= SKIP[DETAIL] * (MAT[s.m][3] > .5 ? .3 : 1));
  if (big.length) all = big;
  let n = 0, t = 0;
  for (const { g } of all) { n += g.attributes.position.count; t += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3),
    mat = new Float32Array(n * 4), idx = new (n > 65535 ? Uint32Array : Uint16Array)(t),
    c = new THREE.Color();
  let o = 0, q = 0;
  for (const { g, m } of all) {
    const k = g.attributes.position.count, M = MAT[m], N = g.attributes.normal.array;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(N, o * 3);
    c.set(M[0]);
    const own = g.attributes.aMat;
    if (own) {
      col.set(g.attributes.color.array, o * 3);
      mat.set(own.array, o * 4);
    }
    // already coloured
    else for (let i = 0; i < k; i++) {
      const ao = M[3] > 1 ? 1 : .72 + .28 * (N[i * 3 + 1] * .5 + .5);
      col.set([c.r * ao, c.g * ao, c.b * ao], (o + i) * 3);
      mat.set([M[1], M[2], M[3] || 0, M[4] || 0], (o + i) * 4);
    }
    if (g.index) for (const i of g.index.array) idx[q++] = o + i;
    else for (let i = 0; i < k; i++) idx[q++] = o + i;
    o += k;
    g.dispose();
  }
  const G = new THREE.BufferGeometry();
  G.setIndex(new THREE.BufferAttribute(idx, 1));
  G.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  G.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  G.setAttribute('color', new THREE.BufferAttribute(col, 3));
  G.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
  return G;
}
export const T = (m, [w0, d0], [w1, d1], h, x, y, z, rx = 0, ry = 0, rz = 0, shift = 0) => lazy(
  m,
  () => { // tapered armour block: bottom w0 x d0, top w1 x d1
    const g = new THREE.BoxGeometry(1, h, 1).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const top = p.getY(i) > 0;
      p.setX(i, p.getX(i) * (top ? w1 : w0) + (top ? shift : 0));
      p.setZ(i, p.getZ(i) * (top ? d1 : d0));
    }
    g.computeVertexNormals();
    return g;
  },
  at(x, y, z, rx, ry, rz)
);
// a finished group of shapes, used again somewhere else
export const place = (l, x, y, z, k = 1, rx = 0, ry = 0, rz = 0) => l.flat(9).map(s => ({
  ...s, d: undefined,
  g: {
    make: s.g.make, ops: [...s.g.ops, at(x, y, z, rx, ry, rz, k, k, k)], rotateX() { return this; }, rotateZ() { return this; },
    translate() { return this; },
  },
}));

// ---- soft shapes. They only make sense in living skin (flesh.js), where they melt into their neighbours
const turn = (p, r = []) => at(p[0], p[1], p[2], r[0] || 0, r[1] || 0, r[2] || 0);
const clay = (m, d, M, make, o) => ({ ...lazy(m, make, M, d), ...o });
// Ellipsoid: middle, three radii, turned by r
export const E = (m, p, s, r = [], o) => {
  const R = Math.max(...s);
  return {
    ...lazy(m, () => ball(R), at(p[0], p[1], p[2], r[0] || 0, r[1] || 0, r[2] || 0, s[0] / R, s[1] / R, s[2] / R), { y: 'ball', r: R }),
    ...o,
  };
};
// Block with round edges: middle, half sizes, rounding
export const X = (m, p, h, r, t, o) => clay(
  m, { y: 'box', h, r }, turn(p, t), () => box(2 * (h[0] + r), 2 * (h[1] + r), 2 * (h[2] + r)), o
);
// Muscle from a to b, thickest in the middle
export const M = (m, r0, belly, r1, a, b, o) => {
  const s = L(m, r0, r1, a, b);
  s.d.b = belly;
  return { ...s, ...o };
};
// Outline drawn along x (up and down edge) or y (front and back edge): [position, edge, edge, half width, roundness 2 = ellipse, 4 = nearly
// a box]. In skin and cloth it melts into its neighbours, in metal it is a smooth piece of armour
export const loft = (m, axis, st, p = [0, 0, 0], t, o) => clay(
  m, { y: 'loft', axis: axis === 'y' ? 1 : 0, st }, turn(p, t), () => forged(st, axis === 'y'), o
);
function forged(st, tall) {
  const n = [6, 11, 22][DETAIL], k = [1, 1, 3][DETAIL], pos = [], idx = [], rings = [], last = st.length - 1;
  const D = [1, 2, 3, 4].map(q => {
    const v = st.map(l => l[q] ?? 2),
      d = v.slice(1).map((y, i) => (y - v[i]) / (st[i + 1][0] - st[i][0]));
    return { v, m: v.map((_, i) => (!i ? d[0] : i === last ? d[last - 1] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))) };
  });
  for (let i = 0; i < last; i++) for (let j = i ? 1 : 0; j <= k; j++) {
    const H = st[i + 1][0] - st[i][0], t = j / k, a = t * t, b = a * t;
    rings.push([st[i][0] + H * t, ...D.map(({ v, m }) =>
      v[i] * (2 * b - 3 * a + 1) + m[i] * H * (b - 2 * a + t) + v[i + 1] * (3 * a - 2 * b) + m[i + 1] * H * (b - a))]);
  }
  const at = ([a, up, lo, w, e], j) => {
    const f = j / n * Math.PI * 2, c = Math.cos(f), q = Math.sin(f), r = v => Math.sign(v) * Math.abs(v) ** (2 / e),
      u = (up + lo) / 2 + (up - lo) / 2 * r(c), z = w * r(q);
    return tall ? [u, a, z] : [a, u, z];
  };
  for (const l of rings) for (let j = 0; j < n; j++) pos.push(...at(l, j));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n;
    idx.push(...(tall ? [a, a + n, b, b, a + n, b + n] : [a, b, a + n, b, b + n, a + n]));
  }
  // both ends are closed by corners of their own, so that their edge stays an edge
  for (const l of [rings[0], rings.at(-1)]) {
    const o = pos.length / 3, end = l !== rings[0], m = (l[1] + l[2]) / 2;
    for (let j = 0; j < n; j++) pos.push(...at(l, j));
    pos.push(...(tall ? [m, l[0], 0] : [l[0], m, 0]));
    for (let j = 0; j < n; j++) {
      const a = o + j, b = o + (j + 1) % n;
      idx.push(...(end === tall ? [o + n, b, a] : [o + n, a, b]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// A row of limbs through points [x, y, z, radius]
export const chain = (m, l, o) => l.slice(1).map((b, i) => ({ ...L(m, l[i][3], b[3], l[i], b), ...o }));
export const cut = (w, s) => ({ ...s, cut: w }); // takes away instead of adding, with an edge as soft as w
export const paint = (k, blur, s) => ({ ...s, paint: k, blur }); // only colours what is already there
// like place, but stays soft
export const put = (l, x, y, z, k = 1, rx = 0, ry = 0, rz = 0) => l.flat(9).map(s => ({
  ...s, k: (s.k || 1) * k, g: { make: s.g.make, ops: [...s.g.ops, at(x, y, z, rx, ry, rz, k, k, k)] },
}));
// the same for the other side
export const flip = l => l.flat(9).map(s => ({ ...s, g: { make: s.g.make, ops: [...s.g.ops, new THREE.Matrix4().makeScale(1, 1, -1)] } }));
