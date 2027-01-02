// Living skin and clothes. The body shapes of a model melt into one distance field, the field is meshed once
// ("surface nets"), and every vertex remembers which bones it hangs on, so joints bend softly instead of coming apart.
// Shapes only melt into shapes of the same layer: skin into skin, cloth into cloth. Where two layers meet stays a seam.
import * as THREE from '../vendor/three.module.js';

const N = 48; // samples along a loft
// A loft is a hand-drawn outline: [position on the axis, upper edge, lower edge, half width, roundness] at a few stations
function sample(st) {
  const n = st.length,
    T = {
      a0: st[0][0], a1: st[n - 1][0], c: new Float32Array(N + 1), h: new Float32Array(N + 1), w: new Float32Array(N + 1),
      e: new Float32Array(N + 1), g: new Float32Array(N + 1),
    },
    step = (T.a1 - T.a0) / N;
  let R = 0;
  // monotone slopes: the outline never swings past the points that were drawn
  const D = [1, 2, 3, 4].map(q => {
    const v = st.map(s => s[q] ?? 2),
      d = v.slice(1).map((y, i) => (y - v[i]) / (st[i + 1][0] - st[i][0])),
      m = v.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
    return { v, m };
  });
  for (let i = 0, j = 0; i <= N; i++) {
    const a = T.a0 + step * i;
    while (j < n - 2 && a > st[j + 1][0]) j++;
    const H = st[j + 1][0] - st[j][0], t = Math.min(1, (a - st[j][0]) / H), t2 = t * t, t3 = t2 * t;
    const [up, lo, w, e] = D.map(({ v, m }) =>
      v[j] * (2 * t3 - 3 * t2 + 1) + m[j] * H * (t3 - 2 * t2 + t) + v[j + 1] * (3 * t2 - 2 * t3) + m[j + 1] * H * (t3 - t2));
    T.c[i] = (up + lo) / 2;
    T.h[i] = Math.max(1e-3, (up - lo) / 2);
    T.w[i] = Math.max(1e-3, w);
    T.e[i] = e;
    R = Math.max(R, Math.hypot(a, Math.max(Math.abs(up), Math.abs(lo)), w));
  }
  for (let i = 0; i <= N; i++) {
    const p = Math.max(0, i - 1), q = Math.min(N, i + 1), s = (q - p) * step,
      d = Math.max(Math.abs(T.h[q] - T.h[p]), Math.abs(T.w[q] - T.w[p])) / s + Math.abs(T.c[q] - T.c[p]) / s * .7;
    T.g[i] = 1 / Math.sqrt(1 + d * d);
  }
  T.R = R;
  return T;
}
// Signed distance to one shape, in its own space
function dist(p, X, Y, Z) {
  if (p.y === 'ball') {
    const k0 = Math.sqrt(X * X + Y * Y + Z * Z) / p.r, u = X / p.s[0], v = Y / p.s[1], w = Z / p.s[2],
      k1 = Math.sqrt(u * u + v * v + w * w) / (p.r * p.r);
    return k1 < 1e-6 ? -p.r * Math.min(...p.s) : k0 * (k0 - 1) / k1;
  }
  if (p.y === 'limb') {
    const t = Math.max(0, Math.min(1, Y / p.l + .5)), q = Y - (t - .5) * p.l;
    return (Math.sqrt(X * X + Z * Z + q * q) - (p.r0 + (p.r1 - p.r0) * t + (p.b ? p.b * 4 * t * (1 - t) : 0))) * p.q;
  }
  if (p.y === 'ring') { const q = Math.sqrt(X * X + Y * Y) - p.r; return (Math.sqrt(q * q + Z * Z) - p.w) * p.q; }
  if (p.y === 'box') {
    const a = Math.abs(X) - p.h[0], b = Math.abs(Y) - p.h[1], c = Math.abs(Z) - p.h[2], A = Math.max(a, 0),
      B = Math.max(b, 0), C = Math.max(c, 0);
    return (Math.sqrt(A * A + B * B + C * C) + Math.min(Math.max(a, b, c), 0) - p.r) * p.q;
  }
  const T = p.T, a = p.axis ? Y : X, b = p.axis ? X : Y;
  let t = (a - T.a0) / (T.a1 - T.a0) * N, over = 0;
  if (t < 0) { over = T.a0 - a; t = 0; } else if (t > N) { over = a - T.a1; t = N; }
  const i = Math.min(N - 1, Math.floor(t)), f = t - i, h = T.h[i] + (T.h[i + 1] - T.h[i]) * f,
    w = T.w[i] + (T.w[i + 1] - T.w[i]) * f, e = T.e[i] + (T.e[i + 1] - T.e[i]) * f,
    g = T.g[i] + (T.g[i + 1] - T.g[i]) * f;
  const u = Math.abs(b - T.c[i] - (T.c[i + 1] - T.c[i]) * f) / h, v = Math.abs(Z) / w;
  let d;
  if (Math.abs(e - 2) < .02) {
    const k0 = Math.sqrt(u * u + v * v), k1 = Math.sqrt(u * u / (h * h) + v * v / (w * w));
    d = k1 < 1e-5 ? -Math.min(h, w) : (k0 - 1) * k0 / k1;
  } else {
    const A = u ** e, B = v ** e, s = A + B;
    if (s < 1e-9) d = -Math.min(h, w);
    else {
      const k = s ** (1 / e), m = k / s, G = (u > 0 ? A / u : 0) / h * m, H = (v > 0 ? B / v : 0) / w * m;
      d = (k - 1) / Math.max(1e-4, Math.sqrt(G * G + H * H));
    }
  }
  d *= g;
  if (over > 0) return (d > 0 ? Math.sqrt(d * d + over * over) : over) * p.q;
  return Math.max(d, T.a0 - a, a - T.a1) * p.q;
}

// creases of cloth: long, slanting, and only here and there
const fold = (x, y, z) => {
  const a = Math.sin(x * 9 + z * 7 + 1.7 * Math.sin(y * 7)), b = Math.sin(y * 24 + (x + z) * 13 + a * 2.2 + Math.sin(z * 15 - x * 8) * 1.2);
  return (1 - Math.abs(b)) ** 2 * Math.max(0, .25 + .75 * Math.sin(x * 11 - y * 6 + z * 8 + a)) * 1.2 - .25;
};
const lock = (x, y, z) =>
  Math.sin(z * 120 + 2.2 * Math.sin(x * 21 + y * 13)) * .5 + Math.sin(z * 61 + x * 24 + 1.8 * Math.sin(y * 29)) * .5;
const tuft = (x, y, z) =>
  Math.sin(x * 37 + 2 * Math.sin(y * 23 + z * 11)) * Math.sin(z * 41 + 2 * Math.sin(x * 17 + y * 13)) * .6
    + .4 * Math.sin(y * 59 + x * 31 + z * 27);
const wart = (x, y, z) => {
  const q = Math.sin(x * 27 + Math.sin(z * 9)) * Math.sin(y * 29 + 1.3) * Math.sin(z * 25 + Math.sin(x * 11));
  return Math.max(0, q - .35) * 1.5;
};
const crease = (x, y, z) =>
  -Math.max(0, 1 - Math.abs(Math.sin(x * 9 + 1.6 * Math.sin(y * 6 + z * 5))) * 6)
    - .5 * Math.max(0, 1 - Math.abs(Math.sin(y * 13 + 1.4 * Math.sin(x * 8 - z * 6))) * 5);
const RELIEF = { fold, lock, tuft, wart, crease, down: tuft };

// Distance to the whole body. k: how far shapes flow into each other. After a call best is the layer on top and near/idx its shapes.
function field(prims, k, layers) {
  const n = prims.length, near = new Float32Array(n), idx = new Int32Array(n),
    sum = new Float64Array(layers.length), D = new Float64Array(layers.length);
  let c = 0;
  const cuts = prims.map((p, i) => (p.cut ? i : -1)).filter(i => i >= 0),
    adds = prims.map((p, i) => (p.cut || p.paint ? -1 : i)).filter(i => i >= 0),
    soft = k * .3;
  const loc = (p, x, y, z) => {
    const m = p.inv;
    return dist(p, m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
  };
  let use = adds, off = cuts;
  const close = (i, x, y, z, r) => {
    const p = prims[i], a = x - p.cx, b = y - p.cy, e = z - p.cz;
    return Math.sqrt(a * a + b * b + e * e) < p.R + r;
  };
  const f = {
    near, idx, best: 0, get n() { return c; }, loc,
    // look only at shapes near this ball from now on (all of them without arguments). Returns false if there is nothing at all
    pick(x, y, z, r) {
      if (r === undefined) {
        use = adds;
        off = cuts;
        return true;
      }
      use = adds.filter(i => close(i, x, y, z, r + k * 5));
      off = cuts.filter(i => close(i, x, y, z, r + .05));
      return use.length > 0;
    },
    at(x, y, z) {
      let far = 1e9;
      c = 0;
      sum.fill(0);
      for (const i of use) {
        const p = prims[i], a = x - p.cx, b = y - p.cy, e = z - p.cz, G = Math.sqrt(a * a + b * b + e * e) - p.R;
        if (G > k * 5) {
          if (G < far) far = G;
          continue;
        }
        const d = loc(p, x, y, z);
        near[c] = d;
        idx[c++] = i;
        sum[p.lay] += Math.exp(-d / p.k);
      }
      let best = -1, out = 1e9;
      for (let l = 0; l < layers.length; l++) D[l] = sum[l] > 1e-12 ? -layers[l].k * Math.log(sum[l]) : 1e9;
      for (const i of off) {
        const p = prims[i], l = p.lay;
        if (D[l] > 1e8) continue;
        const a = x - p.cx, b = y - p.cy, e = z - p.cz;
        if (Math.sqrt(a * a + b * b + e * e) - p.R > p.cut * 2) continue;
        const d = -loc(p, x, y, z), h = Math.max(0, p.cut - Math.abs(d - D[l])) / p.cut;
        D[l] = Math.max(D[l], d) + h * h * p.cut * .25;
      }
      for (let l = 0; l < layers.length; l++) {
        if (D[l] > 1e8) continue;
        const q = layers[l];
        if (q.relief && D[l] < q.amp * 6 && D[l] > -q.amp * 6) D[l] -= q.amp * q.relief(x, y, z);
        if (best < 0) {
          best = l;
          out = D[l];
        } else {
          const h = Math.max(0, soft - Math.abs(D[l] - out)) / soft;
          if (D[l] < out) { out = D[l]; best = l; }
          out -= h * h * soft * .25;
        }
      }
      f.best = best;
      return best < 0 ? Math.min(far, k * 20) : Math.min(out, k * 20);
    },
  };
  return f;
}

// Closed surface where the field is zero. Returns positions and triangle indices.
function surface(f, lo, hi, c) {
  const nx = Math.ceil((hi[0] - lo[0]) / c) + 1, ny = Math.ceil((hi[1] - lo[1]) / c) + 1,
    nz = Math.ceil((hi[2] - lo[2]) / c) + 1, V = new Float32Array(nx * ny * nz),
    id = new Int32Array(nx * ny * nz).fill(-1), pos = [], tri = [], block = [],
    at = (i, j, l) => (l * ny + j) * nx + i;
  // blocks that are clearly inside or outside need only one look
  const K = 4, live = [], reach = c * K * .87 * 2.1;
  for (let l = 0; l < nz; l += K) for (let j = 0; j < ny; j += K) for (let i = 0; i < nx; i += K) {
    const X = lo[0] + (i + 1.5) * c, Y = lo[1] + (j + 1.5) * c, Z = lo[2] + (l + 1.5) * c,
      some = f.pick(X, Y, Z, c * 2.7), d = some ? f.at(X, Y, Z) : 1e3, full = Math.abs(d) < reach,
      I = Math.min(nx, i + K), J = Math.min(ny, j + K), M = Math.min(nz, l + K);
    if (full) live.push([i, j, l]);
    for (let n = l; n < M; n++)
      for (let m = j; m < J; m++) for (let q = i; q < I; q++) V[at(q, m, n)] = full ? f.at(lo[0] + q * c, lo[1] + m * c, lo[2] + n * c) : d;
  }
  for (const [i0, j0, l0] of live) for (let l = l0; l < Math.min(nz - 1, l0 + K); l++)
    for (let j = j0; j < Math.min(ny - 1, j0 + K); j++) for (let i = i0; i < Math.min(nx - 1, i0 + K); i++) {
      let mask = 0;
      for (let q = 0; q < 8; q++) if (V[at(i + (q & 1), j + (q >> 1 & 1), l + (q >> 2))] < 0) mask |= 1 << q;
      if (!mask || mask === 255) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) {
        if (q & b) continue;
        const r = q | b;
        if ((mask >> q & 1) === (mask >> r & 1)) continue;
        const va = V[at(i + (q & 1), j + (q >> 1 & 1), l + (q >> 2))],
          vb = V[at(i + (r & 1), j + (r >> 1 & 1), l + (r >> 2))], t = va / (va - vb);
        x += (q & 1) + (b === 1 ? t : 0);
        y += (q >> 1 & 1) + (b === 2 ? t : 0);
        z += (q >> 2) + (b === 4 ? t : 0);
        n++;
      }
      if (!block.length || block.at(-1)[3] !== i0 + j0 * 1e3 + l0 * 1e6) block.push([
        lo[0] + (i0 + 2) * c, lo[1] + (j0 + 2) * c, lo[2] + (l0 + 2) * c, i0 + j0 * 1e3 + l0 * 1e6, pos.length / 3,
      ]);
      id[at(i, j, l)] = pos.length / 3;
      pos.push(lo[0] + (i + x / n) * c, lo[1] + (j + y / n) * c, lo[2] + (l + z / n) * c);
    }
  f.pick();
  const quad = (a, b, d, e, flip) => {
    if (a < 0 || b < 0 || d < 0 || e < 0) return;
    flip ? tri.push(a, d, b, a, e, d) : tri.push(a, b, d, a, d, e);
  };
  for (const [i0, j0, l0] of live) for (let l = Math.max(1, l0); l < Math.min(nz - 1, l0 + K); l++)
    for (let j = Math.max(1, j0); j < Math.min(ny - 1, j0 + K); j++) for (let i = Math.max(1, i0); i < Math.min(nx - 1, i0 + K); i++) {
      const s = V[at(i, j, l)] < 0;
      if (s !== V[at(i + 1, j, l)] < 0) quad(id[at(i, j - 1, l - 1)], id[at(i, j, l - 1)], id[at(i, j, l)], id[at(i, j - 1, l)], !s);
      if (s !== V[at(i, j + 1, l)] < 0) quad(id[at(i - 1, j, l - 1)], id[at(i - 1, j, l)], id[at(i, j, l)], id[at(i, j, l - 1)], !s);
      if (s !== V[at(i, j, l + 1)] < 0) quad(id[at(i - 1, j - 1, l)], id[at(i, j - 1, l)], id[at(i, j, l)], id[at(i - 1, j, l)], !s);
    }
  return { pos, tri, block, span: c * 3.5 };
}

// Metal turns to hide and bone, lamps to blisters
const SKIN = { rust: 'hide', dark: 'hide', iron: 'bone', copper: 'hide', brass: 'bone', team: 'skin', leather: 'hide' };
// never melts into the skin
const HARD = new Set([
  'bone', 'coal', 'aether', 'gun', 'plate', 'blade', 'char', 'warn', 'helm', 'glowR', 'shell', 'shellb', 'eyew', 'iris', 'wood', 'rope',
  'silver',
]);
const FINE = [2.6, 1.9, 1.05], FINE_P = [2.5, 1.6, 1]; // cell size per level of detail, relative to the finest
// People: what is worn and what is grown. Everything else stays the hard thing it is
const LAYER = {
  human: 'skin', fair: 'skin', lip: 'skin', pink: 'skin', stubble: 'skin', chest: 'hair', coalhair: 'hair', platin: 'hair',
  greyhair: 'hair', redhair: 'hair', fur: 'fur',
};
for (const m of [
    'denim', 'olive', 'wool', 'cloth', 'canvas', 'leather', 'suit', 'cloak', 'scarf', 'boot', 'glove', 'sole', 'weave', 'weave2', 'duster',
    'tarp', 'eva', 'under',
  ]) LAYER[m] = m;
for (const m of ['toad', 'toadb', 'husk', 'pus']) LAYER[m] = 'toad'; // caught, not worn
for (const m of ['wolf', 'wolfb', 'wolfd']) LAYER[m] = 'pelt'; // ridden
const WORN = {
  wart: ['toad'], fold: ['denim', 'olive', 'wool', 'cloth', 'canvas', 'cloak', 'scarf', 'duster', 'tarp'], lock: ['hair', 'beard'], tuft: ['fur'], down: ['pelt'],
};

// parts: skeleton with shapes ({g: recipe, m: material, d: description}); bake: turns leftover hard shapes into one geometry
// o: { fine: smaller cells, people: clothed person, zone: {part: factor} own finer surface for heads and hands (shapes marked both belong
// to it as well), relief: [name, strength], melt: how far shapes flow }
export function skinned(parts, level, MAT, bake, o = {}) {
  const zf = z => (o.zone?.[z] ?? .55) * (level === 2 && z === 'head' ? .8 : 1); // faces get a finer mesh
  const rest = [], people = o.people, zoneOf = p => o.zone && (o.zone[p] ? p : null);
  parts.forEach((p, i) => { const q = p.parent < 0 ? [0, 0, 0] : rest[p.parent]; rest[i] = p.p.map((v, j) => v + q[j]); });
  const all = parts.flatMap((p, bone) => p.shapes.flat(9).filter(s => level === 2 || !s.fine).map(s => {
    const M = new THREE.Matrix4();
    for (const o of s.g.ops) M.premultiply(o);
    M.premultiply(new THREE.Matrix4().makeTranslation(...rest[bone]));
    return { s, bone, part: p.n, M, m: people ? s.m : SKIN[s.m] || s.m, d: s.d, zone: s.zone || zoneOf(p.n) || '' };
  }));
  const col = (e, i) => Math.hypot(e[i], e[i + 1], e[i + 2]), uni = o => Math.cbrt(Math.abs(o.M.determinant()));
  const rad = o => {
    const d = o.d, e = o.M.elements;
    return d.y === 'ball'
      ? d.r * Math.max(col(e, 0), col(e, 4), col(e, 8))
      : uni(o)
        * (d.y === 'limb'
          ? d.l / 2 + Math.max(d.r0, d.r1) + (d.b || 0)
          : d.y === 'box' ? Math.hypot(...d.h) + d.r
          : d.y === 'loft' ? d.T.R
          : d.r + d.w);
  };
  for (const q of all) if (q.d?.y === 'loft') { q.d.T ||= sample(q.d.st); }
  const ext = q => { const e = q.M.elements, r = rad(q); return [[e[12] - r, e[13] - r, e[14] - r], [e[12] + r, e[13] + r, e[14] + r]]; };
  const size = b => Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]),
    box = l => l.reduce((b, o) => {
      const e = ext(o);
      return [b[0].map((v, i) => Math.min(v, e[0][i])), b[1].map((v, i) => Math.max(v, e[1][i]))];
    }, [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]);
  const body = all.filter(q => q.d && !q.s.cut && !q.s.paint && q.m !== 'bone' && (!people || LAYER[q.m])),
    diag = o.diag || size(box(body)), fine = o.fine || 1, k0 = diag * .017 * fine * (o.melt || 1), hard = [],
    zones = {};
  for (const q of all) {
    const F = q.zone ? zf(q.zone) : 1, cell = diag * .017 * (people ? FINE_P : FINE)[level] * fine * F,
      e = q.M.elements, s = [col(e, 0), col(e, 4), col(e, 8)], d = q.d, u = d ? uni(q) : 0,
      thin = !d
        ? 0
        : d.y === 'ball' ? d.r * Math.min(...s)
        : u * (d.y === 'limb' ? Math.min(d.r0, d.r1) + (d.b || 0) * .5 : d.y === 'box' ? Math.min(...d.h) + d.r : d.y === 'loft' ? 1 : d.w),
      Z = (zones[q.zone] ||= { cell, k: k0 * (q.zone ? Math.min(1, F * 1.15) : 1), soft: [] });
    const extra = q.s.cut || q.s.paint,
      grown = people ? LAYER[q.m] : !HARD.has(q.m) && !(MAT[q.m][2] && q.m.startsWith('glow') && thin < diag * .034);
    if (extra ? !d || (q.s.cut && thin < cell * .3) : false) continue;
    if (q.s.soft && thin < cell * (people ? .4 : .62)) continue; // too fine for this level
    // skin swells where a spike breaks through
    if (!extra && (!d || !grown || q.s.hard || thin < cell * (people ? .4 : .62))) {
      hard.push({ ...q, cell });
      if (!people && q.m === 'bone' && d?.y === 'limb' && d.r0 > cell * .5 && !q.s.hard) Z.soft.push({
        ...q, m: 'flesh', M: q.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, -d.l / 2, 0)), d: { y: 'ball', r: d.r0 * 1.15 },
        s: { ...q.s }, sc: [1, 1, 1],
      });
      continue;
    }
    const S = { ...q, sc: s, m: q.m === 'glowG' && !people ? 'pus' : q.m };
    Z.soft.push(S);
    const t = q.s.both;
    if (t && !q.zone) (zones[t] ||= { cell: cell * zf(t), k: k0 * Math.min(1, zf(t) * 1.15), soft: [] }).soft.push(S);
  }
  const info = {}, P = [], Q = [], C = [], A = [], I = [], W = [], idx = [];
  let n = 0;
  for (const Z of Object.values(zones)) {
    if (!Z.soft.some(q => !q.s?.cut && !q.s?.paint)) continue;
    const { cell, k } = Z, names = [...new Set(Z.soft.map(q => q.s?.lay || (people ? LAYER[q.m] : 'a')))];
    const layers = names.map(l => {
      const r = people ? Object.keys(WORN).find(x => WORN[x].includes(l)) : l === 'a' && o.relief?.[0];
      return {
        k: k * (people ? (l === 'skin' ? .8 : l === 'hair' || l === 'beard' ? .6 : 1) : 1),
        relief: r && cell < diag * .02 ? RELIEF[r] : null,
        amp: people ? { fold: .0075, lock: .0045, tuft: .012, wart: .012, down: .0035 }[r] * (diag / 1.5) : (o.relief?.[1] || 0),
      };
    });
    const prims = Z.soft.map(q => {
      const lay = names.indexOf(q.s?.lay || (people ? LAYER[q.m] : 'a'));
      return {
        ...q.d, axis: q.d.axis, bone: q.bone, lay, k: layers[lay].k, cut: (q.s?.cut || 0) * (q.s?.k || 1), paint: q.s?.paint || 0,
        blur: (q.s?.blur || 0) * (q.s?.k || 1), m: MAT[q.m], c: new THREE.Color(MAT[q.m][0]), s: q.sc, q: uni(q),
        inv: q.M.clone().invert().elements, cx: q.M.elements[12], cy: q.M.elements[13], cz: q.M.elements[14], R: rad(q),
      };
    });
    const paints = prims.filter(p => p.paint),
      f = field(prims, k, layers),
      B = box(Z.soft.filter(q => !q.s?.cut && !q.s?.paint)),
      pad = cell * 2 + k * 1.5,
      { pos, tri, block, span } = surface(f, B[0].map(v => v - pad), B[1].map(v => v + pad), cell),
      m = pos.length / 3;
    Z.f = f;
    info[Object.keys(zones).find(n => zones[n] === Z) || 'body'] = [m, +cell.toFixed(4), prims.length];
    const e = cell * .35, bw = new Float32Array(parts.length), kb = Math.max(k, diag * .012), h = people ? diag * .02 : k * 4;
    for (let i = 0, q = 0; i < m; i++) {
      if (block[q]?.[4] === i) { f.pick(block[q][0], block[q][1], block[q][2], span + h); q++; }
      let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], gx, gy, gz;
      for (let r = 0; r < 2; r++) {
        const a = f.at(x + e, y - e, z - e), b = f.at(x - e, y - e, z + e), c = f.at(x - e, y + e, z - e), d = f.at(x + e, y + e, z + e);
        gx = a - b - c + d;
        gy = c + d - a - b;
        gz = b + d - a - c;
        const l = Math.hypot(gx, gy, gz) || 1;
        gx /= l;
        gy /= l;
        gz /= l;
        if (!r) {
          const v = Math.max(-cell, Math.min(cell, (a + b + c + d) / 4)) * .8;
          x -= gx * v;
          y -= gy * v;
          z -= gz * v;
        }
      }
      P.push(x, y, z);
      Q.push(gx, gy, gz);
      // creases are darker
      const h2 = h * .3, o1 = Math.max(0, Math.min(1, f.at(x + gx * h, y + gy * h, z + gz * h) / h)),
        o2 = Math.max(0, Math.min(1, f.at(x + gx * h2, y + gy * h2, z + gz * h2) / h2)),
        ao = (.45 + .55 * o1) * (.55 + .45 * o2), up = .74 + .26 * (gy * .5 + .5);
      f.at(x, y, z);
      let sw = 0, r = 0, g = 0, b = 0, m0 = 0, m1 = 0, m2 = 0, m3 = 0, best = 1e9;
      const top = f.best;
      bw.fill(0);
      for (let j = 0; j < f.n; j++) if (prims[f.idx[j]].lay === top) best = Math.min(best, f.near[j]);
      for (let j = 0; j < f.n; j++) {
        const p = prims[f.idx[j]];
        if (p.lay !== top) continue;
        const w = Math.exp((best - f.near[j]) / (k * (people ? .3 : .55)));
        sw += w;
        r += p.c.r * w;
        g += p.c.g * w;
        b += p.c.b * w;
        m0 += p.m[1] * w;
        m1 += p.m[2] * w;
        m2 += (p.m[3] || 0) * w;
        m3 += (p.m[4] || 0) * w;
        bw[p.bone] += Math.exp((best - f.near[j]) / (kb * 1.5));
      }
      sw ||= 1;
      r /= sw;
      g /= sw;
      b /= sw;
      m0 /= sw;
      m1 /= sw;
      m2 /= sw;
      m3 /= sw;
      for (const p of paints) {
        if (p.lay !== top) continue;
        const d = f.loc(p, x, y, z);
        let w = Math.max(0, Math.min(1, .5 - d / p.blur));
        if (!w) continue;
        w = w * w * (3 - 2 * w) * p.paint;
        r += (p.c.r - r) * w;
        g += (p.c.g - g) * w;
        b += (p.c.b - b) * w;
        m0 += (p.m[1] - m0) * w;
        m1 += (p.m[2] - m1) * w;
        m2 += ((p.m[3] || 0) - m2) * w;
        m3 += ((p.m[4] || 0) - m3) * w;
      }
      C.push(r * ao * up, g * ao * up, b * ao * up);
      A.push(m0, m1, m2, m3);
      let t = 0;
      const w4 = [];
      for (let q = 0; q < 4; q++) {
        let j = 0;
        for (let a = 1; a < bw.length; a++) if (bw[a] > bw[j]) j = a;
        I.push(j);
        w4.push(bw[j]);
        t += bw[j];
        bw[j] = 0;
      }
      for (const v of w4) W.push(v / (t || 1));
    }
    for (const v of tri) idx.push(n + v);
    n += m;
    f.pick();
  }
  if (!people) for (const q of hard)
    if (q.d?.y === 'ball' && !q.s.hard && (q.m === 'coal' || q.m.startsWith('glow'))) { // blisters and mouths sit on the skin, not under it
      const f = zones[q.zone]?.f || zones['']?.f;
      if (!f) continue;
      const m = q.M.elements, r = rad(q), e = q.cell * .5;
      let x = 0, y = 0, z = 0;
      for (let i = 0; i < 4; i++) {
        const X = m[12] + x, Y = m[13] + y, Z = m[14] + z, d = f.at(X, Y, Z) - r * (q.m === 'coal' ? -.35 : -.1);
        if (d >= 0) break;
        const a = f.at(X + e, Y, Z) - f.at(X - e, Y, Z), b = f.at(X, Y + e, Z) - f.at(X, Y - e, Z),
          c = f.at(X, Y, Z + e) - f.at(X, Y, Z - e), l = Math.hypot(a, b, c) || 1;
        x -= a / l * d;
        y -= b / l * d;
        z -= c / l * d;
      }
      q.up = [x, y, z];
    }
  // hard shapes of one bone are baked together, so that tiny ones can be left out far away
  const by = new Map();
  for (const q of hard) (by.get(q.bone) || by.set(q.bone, []).get(q.bone)).push({
    g: { make: q.s.g.make, ops: [...q.s.g.ops, new THREE.Matrix4().makeTranslation(...rest[q.bone].map((v, i) => v + (q.up?.[i] || 0)))] },
    m: q.m,
  });
  const H = [...by].map(([bone, l]) => ({ bone, g: bake(l, level) })),
    hv = H.reduce((a, h) => a + h.g.attributes.position.count, 0),
    hi = H.reduce((a, h) => a + h.g.index.count, 0),
    T = n + hv,
    F = (a, w) => {
      const r = new Float32Array(T * w);
      r.set(a);
      return r;
    };
  const p = F(P, 3), q = F(Q, 3), c = F(C, 3), a = F(A, 4), bi = F(I, 4), wt = F(W, 4),
    ix = new (T > 65535 ? Uint32Array : Uint16Array)(idx.length + hi);
  ix.set(idx);
  let at = n, j = idx.length;
  for (const { bone, g } of H) {
    const m = g.attributes.position.count;
    p.set(g.attributes.position.array, at * 3);
    q.set(g.attributes.normal.array, at * 3);
    c.set(g.attributes.color.array, at * 3);
    a.set(g.attributes.aMat.array, at * 4);
    for (let i = 0; i < m; i++) { bi[(at + i) * 4] = bone; wt[(at + i) * 4] = 1; }
    for (const v of g.index.array) ix[j++] = at + v;
    at += m;
    g.dispose();
  }
  const G = new THREE.BufferGeometry();
  G.setIndex(new THREE.BufferAttribute(ix, 1));
  for (const [name, v, w] of [['position', p, 3], ['normal', q, 3], ['color', c, 3], ['aMat', a, 4], ['aBone', bi, 4], ['aWt', wt, 4]])
    G.setAttribute(name, new THREE.BufferAttribute(v, w));
  info.hard = hv;
  G.userData = { info, rest, k: people ? 1e-4 : k0 };
  return G;
}

// Vertex shader: blend the bones of this instance. Three texels hold one bone (the rows of a 3x4 matrix).
export const BONES = `attribute vec4 aBone;attribute vec4 aWt;uniform highp sampler2D tBone;uniform float uT,uWob;
mat4 boneAt(float i){
  int x=int(i)*3;
  vec4 a=texelFetch(tBone,ivec2(x,gl_InstanceID),0),b=texelFetch(tBone,ivec2(x+1,gl_InstanceID),0),c=texelFetch(tBone,ivec2(x+2,gl_InstanceID),0);
  return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);
}
mat4 skin(){
  mat4 m=boneAt(aBone.x)*aWt.x;
  if(aWt.y>0.)m+=boneAt(aBone.y)*aWt.y;
  if(aWt.z>0.)m+=boneAt(aBone.z)*aWt.z;
  if(aWt.w>0.)m+=boneAt(aBone.w)*aWt.w;
  return m;
}
float quiver(vec3 p,float s){
  return (sin(uT*2.1+s*40.+p.x*3.1/uWob*.03)+.6*sin(uT*3.7+p.y*4.3/uWob*.03+s*17.)+.4*sin(uT*5.3+p.z*5.1/uWob*.03))*uWob*.5;
}\n`;
