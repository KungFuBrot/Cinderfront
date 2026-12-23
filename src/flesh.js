// Living skin for the Mutants. The body shapes of a model melt into one distance field, the field is meshed once
// ("surface nets"), and every vertex remembers which bones it hangs on, so joints bend softly instead of coming apart.
import * as THREE from 'three';

// Weight of a shape at distance d; the blend width k decides how far shapes flow into each other
function field(prims, k) {
  const near = new Float32Array(prims.length), idx = new Int32Array(prims.length); let n = 0;
  const f = { near, idx, get n() { return n; }, at(x, y, z) {
    let sum = 0, far = 1e9; n = 0;
    for (let i = 0; i < prims.length; i++) {
      const p = prims[i], a = x - p.cx, b = y - p.cy, c = z - p.cz, D = Math.sqrt(a * a + b * b + c * c) - p.R; if (D > k * 5) { if (D < far) far = D; continue; }
      const m = p.inv, X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14]; let d;
      if (p.y === 'ball') { const k0 = Math.sqrt(X * X + Y * Y + Z * Z) / p.r, u = X / p.s[0], v = Y / p.s[1], w = Z / p.s[2], k1 = Math.sqrt(u * u + v * v + w * w) / (p.r * p.r); d = k1 < 1e-6 ? -p.r * Math.min(...p.s) : k0 * (k0 - 1) / k1; }
      else if (p.y === 'limb') { const t = Math.max(0, Math.min(1, Y / p.l + .5)), q = Y - (t - .5) * p.l; d = Math.sqrt(X * X + Z * Z + q * q) - (p.r0 + (p.r1 - p.r0) * t); }
      else { const q = Math.sqrt(X * X + Y * Y) - p.r; d = Math.sqrt(q * q + Z * Z) - p.w; }
      near[n] = d; idx[n++] = i; sum += Math.exp(-d / k);
    }
    return sum > 1e-9 ? Math.min(-k * Math.log(sum), k * 20) : Math.min(far, k * 20);
  } };
  return f;
}

// Closed surface where the field is zero. Returns positions and triangle indices.
function surface(f, lo, hi, c) {
  const nx = Math.ceil((hi[0] - lo[0]) / c) + 1, ny = Math.ceil((hi[1] - lo[1]) / c) + 1, nz = Math.ceil((hi[2] - lo[2]) / c) + 1, V = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), pos = [], tri = [], at = (i, j, l) => (l * ny + j) * nx + i;
  for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, l)] = f.at(lo[0] + i * c, lo[1] + j * c, lo[2] + l * c);
  for (let l = 0; l < nz - 1; l++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0; for (let q = 0; q < 8; q++) if (V[at(i + (q & 1), j + (q >> 1 & 1), l + (q >> 2))] < 0) mask |= 1 << q; if (!mask || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) { if (q & b) continue; const r = q | b; if ((mask >> q & 1) === (mask >> r & 1)) continue; const va = V[at(i + (q & 1), j + (q >> 1 & 1), l + (q >> 2))], vb = V[at(i + (r & 1), j + (r >> 1 & 1), l + (r >> 2))], t = va / (va - vb); x += (q & 1) + (b === 1 ? t : 0); y += (q >> 1 & 1) + (b === 2 ? t : 0); z += (q >> 2) + (b === 4 ? t : 0); n++; }
    id[at(i, j, l)] = pos.length / 3; pos.push(lo[0] + (i + x / n) * c, lo[1] + (j + y / n) * c, lo[2] + (l + z / n) * c);
  }
  const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; flip ? tri.push(a, d, b, a, e, d) : tri.push(a, b, d, a, d, e); };
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[at(i, j, l)] < 0;
    if (s !== V[at(i + 1, j, l)] < 0) quad(id[at(i, j - 1, l - 1)], id[at(i, j, l - 1)], id[at(i, j, l)], id[at(i, j - 1, l)], !s);
    if (s !== V[at(i, j + 1, l)] < 0) quad(id[at(i - 1, j, l - 1)], id[at(i - 1, j, l)], id[at(i, j, l)], id[at(i, j, l - 1)], !s);
    if (s !== V[at(i, j, l + 1)] < 0) quad(id[at(i - 1, j - 1, l)], id[at(i, j - 1, l)], id[at(i, j, l)], id[at(i - 1, j, l)], !s);
  }
  return { pos, tri };
}

// Metal turns to hide and bone, lamps to blisters
const SKIN = { rust: 'hide', dark: 'hide', iron: 'bone', copper: 'hide', brass: 'bone', team: 'skin', leather: 'hide' };
const HARD = new Set(['bone', 'coal', 'aether', 'gun', 'plate', 'blade', 'char', 'warn', 'helm', 'glowR', 'shell', 'shellb']); // never melts into the skin
const FINE = [2.5, 1.5, 1]; // cell size per level of detail, relative to the finest

// parts: skeleton with shapes ({g: recipe, m: material, d: description}); bake: turns leftover hard shapes into one geometry
// fine: smaller cells for very large bodies
export function skinned(parts, level, MAT, bake, fine = 1) {
  const rest = []; parts.forEach((p, i) => { const q = p.parent < 0 ? [0, 0, 0] : rest[p.parent]; rest[i] = p.p.map((v, j) => v + q[j]); });
  const all = parts.flatMap((p, bone) => p.shapes.flat(9).map(s => { const M = new THREE.Matrix4(); for (const o of s.g.ops) M.premultiply(o); M.premultiply(new THREE.Matrix4().makeTranslation(...rest[bone])); return { s, bone, M, m: SKIN[s.m] || s.m, d: s.d }; }));
  const ext = (o, r) => { const e = o.M.elements; return [[e[12] - r, e[13] - r, e[14] - r], [e[12] + r, e[13] + r, e[14] + r]]; };
  const rad = o => { const e = o.M.elements, s = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); return o.d.y === 'ball' ? o.d.r * s : o.d.y === 'limb' ? o.d.l / 2 + Math.max(o.d.r0, o.d.r1) : o.d.r + o.d.w; };
  const size = b => Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]), box = l => l.reduce((b, o) => { const e = ext(o, rad(o)); return [b[0].map((v, i) => Math.min(v, e[0][i])), b[1].map((v, i) => Math.max(v, e[1][i]))]; }, [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]);
  const diag = size(box(all.filter(o => o.d && o.m !== 'bone'))), cell = diag * .017 * FINE[level] * fine, k = diag * .017 * fine, soft = [], hard = [];
  for (const o of all) {
    const e = o.M.elements, s = [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])], d = o.d, thin = !d ? 0 : d.y === 'ball' ? d.r * Math.min(...s) : d.y === 'limb' ? Math.min(d.r0, d.r1) : d.w;
    if (!d || HARD.has(o.m) || (MAT[o.m][2] && o.m.startsWith('glow') && thin < diag * .034) || thin < cell * .62) { hard.push(o); if (o.m === 'bone' && d?.y === 'limb' && d.r0 > cell * .5) soft.push({ ...o, m: 'flesh', M: o.M.clone().multiply(new THREE.Matrix4().makeTranslation(0, -d.l / 2, 0)), d: { y: 'ball', r: d.r0 * 1.15 }, s: null, sc: [1, 1, 1] }); } // skin swells where a spike breaks through
    else soft.push({ ...o, sc: s, m: o.m === 'glowG' ? 'pus' : o.m });
  }
  const prims = soft.map(o => ({ ...o.d, bone: o.bone, m: MAT[o.m], c: new THREE.Color(MAT[o.m][0]), s: o.sc, inv: o.M.clone().invert().elements, cx: o.M.elements[12], cy: o.M.elements[13], cz: o.M.elements[14], R: rad(o) }));
  const f = field(prims, k), B = box(soft), pad = cell * 2 + k * 2, { pos, tri } = surface(f, B[0].map(v => v - pad), B[1].map(v => v + pad), cell), n = pos.length / 3;
  for (const o of hard) if (o.d?.y === 'ball' && (o.m === 'coal' || o.m.startsWith('glow'))) { // eyes and mouths sit on the skin, not under it
    const m = o.M.elements, r = rad(o), e = cell * .5; let x = 0, y = 0, z = 0; for (let q = 0; q < 4; q++) { const X = m[12] + x, Y = m[13] + y, Z = m[14] + z, d = f.at(X, Y, Z) - r * (o.m === 'coal' ? -.35 : -.1); if (d >= 0) break; const a = f.at(X + e, Y, Z) - f.at(X - e, Y, Z), b = f.at(X, Y + e, Z) - f.at(X, Y - e, Z), c = f.at(X, Y, Z + e) - f.at(X, Y, Z - e), l = Math.hypot(a, b, c) || 1; x -= a / l * d; y -= b / l * d; z -= c / l * d; } o.up = [x, y, z];
  }
  const H = hard.map(o => ({ o, g: bake([{ g: { make: o.s.g.make, ops: [...o.s.g.ops, new THREE.Matrix4().makeTranslation(...rest[o.bone].map((v, i) => v + (o.up?.[i] || 0)))] }, m: o.m }], level) })), hv = H.reduce((a, h) => a + h.g.attributes.position.count, 0), hi = H.reduce((a, h) => a + h.g.index.count, 0), N = n + hv;
  const P = new Float32Array(N * 3), Q = new Float32Array(N * 3), C = new Float32Array(N * 3), A = new Float32Array(N * 4), I = new Float32Array(N * 4), W = new Float32Array(N * 4), idx = new (N > 65535 ? Uint32Array : Uint16Array)(tri.length + hi), e = cell * .35, bw = new Float32Array(parts.length);
  for (let i = 0; i < n; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], gx, gy, gz;
    for (let r = 0; r < 2; r++) { gx = f.at(x + e, y, z) - f.at(x - e, y, z); gy = f.at(x, y + e, z) - f.at(x, y - e, z); gz = f.at(x, y, z + e) - f.at(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (!r) { const v = Math.max(-cell, Math.min(cell, f.at(x, y, z))) * .8; x -= gx * v; y -= gy * v; z -= gz * v; } }
    P.set([x, y, z], i * 3); Q.set([gx, gy, gz], i * 3);
    const h = k * 4, ao = .45 + .55 * Math.max(0, Math.min(1, f.at(x + gx * h, y + gy * h, z + gz * h) / h)), up = .74 + .26 * (gy * .5 + .5); f.at(x, y, z); // creases are darker
    let sw = 0, r = 0, g = 0, b = 0, m0 = 0, m1 = 0, m2 = 0, m3 = 0, best = 1e9; bw.fill(0); for (let j = 0; j < f.n; j++) best = Math.min(best, f.near[j]);
    for (let j = 0; j < f.n; j++) { const p = prims[f.idx[j]], w = Math.exp((best - f.near[j]) / (k * .55)); sw += w; r += p.c.r * w; g += p.c.g * w; b += p.c.b * w; m0 += p.m[1] * w; m1 += p.m[2] * w; m2 += (p.m[3] || 0) * w; m3 += (p.m[4] || 0) * w; bw[p.bone] += Math.exp((best - f.near[j]) / (k * 1.5)); }
    sw ||= 1; C.set([r / sw * ao * up, g / sw * ao * up, b / sw * ao * up], i * 3); A.set([m0 / sw, m1 / sw, m2 / sw, m3 / sw], i * 4);
    let t = 0; for (let q = 0; q < 4; q++) { let j = 0; for (let a = 1; a < bw.length; a++) if (bw[a] > bw[j]) j = a; I[i * 4 + q] = j; W[i * 4 + q] = bw[j]; t += bw[j]; bw[j] = 0; } for (let q = 0; q < 4; q++) W[i * 4 + q] /= t || 1;
  }
  idx.set(tri); let o = n, q = tri.length;
  for (const { o: h, g } of H) { const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); Q.set(g.attributes.normal.array, o * 3); C.set(g.attributes.color.array, o * 3); A.set(g.attributes.aMat.array, o * 4); for (let i = 0; i < c; i++) { I[(o + i) * 4] = h.bone; W[(o + i) * 4] = 1; } for (const v of g.index.array) idx[q++] = o + v; o += c; g.dispose(); }
  const G = new THREE.BufferGeometry(); G.setIndex(new THREE.BufferAttribute(idx, 1)); for (const [name, a, w] of [['position', P, 3], ['normal', Q, 3], ['color', C, 3], ['aMat', A, 4], ['aBone', I, 4], ['aWt', W, 4]]) G.setAttribute(name, new THREE.BufferAttribute(a, w));
  G.userData = { rest, k }; return G;
}

// Vertex shader: blend the bones of this instance. Three texels hold one bone (the rows of a 3x4 matrix).
export const BONES = `attribute vec4 aBone;attribute vec4 aWt;uniform highp sampler2D tBone;uniform float uT,uWob;
mat4 boneAt(float i){int x=int(i)*3;vec4 a=texelFetch(tBone,ivec2(x,gl_InstanceID),0),b=texelFetch(tBone,ivec2(x+1,gl_InstanceID),0),c=texelFetch(tBone,ivec2(x+2,gl_InstanceID),0);return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}
mat4 skin(){mat4 m=boneAt(aBone.x)*aWt.x;if(aWt.y>0.)m+=boneAt(aBone.y)*aWt.y;if(aWt.z>0.)m+=boneAt(aBone.z)*aWt.z;if(aWt.w>0.)m+=boneAt(aBone.w)*aWt.w;return m;}
float quiver(vec3 p,float s){return (sin(uT*2.1+s*40.+p.x*3.1/uWob*.03)+.6*sin(uT*3.7+p.y*4.3/uWob*.03+s*17.)+.4*sin(uT*5.3+p.z*5.1/uWob*.03))*uWob*.5;}\n`;
