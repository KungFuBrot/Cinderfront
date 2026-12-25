// Draws the surfaces to godot/assets/textures. Red and green hold the slope, blue the brightness, alpha the height; "wear" holds four patterns
// for units, "fx" the pictures of fire and smoke, "noise" a soft cloud. All of them repeat without a seam. node godot/tools/textures.mjs
import fs from 'fs';
import zlib from 'zlib';
import { Worker, isMainThread, parentPort } from 'worker_threads';
import { fileURLToPath } from 'url';
const SIZE = 1024, out = new URL('../assets/textures/', import.meta.url), { floor, abs, min, max, sqrt, sin, cos } = Math;
const fr = x => x - floor(x), mix = (a, b, t) => a + (b - a) * t, cl = x => (x < 0 ? 0 : x > 1 ? 1 : x), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, step = (a, x) => (x < a ? 0 : 1), md = (x, n) => x - n * floor(x / n);
let hx = 0, hy = 0; // results of h2
function h2(x, y, n) {
  x = md(x, n); y = md(y, n);
  let a = fr(x * .1031), b = fr(y * .1030), c = fr(x * .0973);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d; b += d; c += d;
  hx = fr((a + b) * c); hy = fr((a + c) * b);
}
const h1 = (x, y, n) => { h2(x + 7, y + 7, n); return hx; };
function vn(x, y, n) {
  const i = floor(x), j = floor(y); let u = x - i, v = y - j;
  u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const a = h1(i, j, n), b = h1(i + 1, j, n), c = h1(i, j + 1, n), d = h1(i + 1, j + 1, n);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function fbm(x, y, n) { let a = .5, s = 0; for (let i = 0; i < 6; i++) { s += a * vn(x, y, n); x = x * 2 + 3; y = y * 2 + 3; n *= 2; a *= .5; } return s / .985; }
let c0 = 0, c1 = 0, c2 = 0; // nearest and second nearest point, number of the nearest
function cells(px, py, n) {
  const i = floor(px), j = floor(py), f = px - i, g = py - j; let a = 9, b = 9, id = 0;
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
    h2(i + x, j + y, n);
    const rx = x + hx * .9 + .05 - f, ry = y + hy * .9 + .05 - g, d = rx * rx + ry * ry;
    if (d < a) { b = a; a = d; id = h1(i + x + 31, j + y + 31, n); } else if (d < b) b = d;
  }
  c0 = sqrt(a); c1 = sqrt(b); c2 = id;
}
let sx = 0, sy = 0;
function stones(x, y, n, k) {
  const a = vn(x * 3, y * 3, n * 3) - .5, b = vn(x * 3 + 9, y * 3 + 9, n * 3) - .5;
  cells(x + a * .35, y + b * .35, n);
  const r = .2 + .24 * fr(c2 * 7.3);
  if (c2 < k) { sx = sqrt(max(0, 1 - c0 * c0 / (r * r))) * r * 2.2; sy = fr(c2 * 17.7); } else sx = sy = 0;
}
const puff = (x, y) => { let s = 0, a = .52; for (let i = 0; i < 4; i++) { cells(x, y, 64); s += a * (1 - c0 * c0 * 1.25); x = x * 2.03 + 3.7; y = y * 2.03 + 3.7; a *= .5; } return s; };
const cracks = (x, y, n, w) => { const a = fbm(x * 2, y * 2, n * 2) - .5, b = fbm(x * 2 + 5, y * 2 + 5, n * 2) - .5; cells(x + a * .7, y + b * .7, n); return ss(w, 0, c1 - c0); };
function blades(px, py, n, len, wide, seed) {
  const i = floor(px), j = floor(py); let bx = 0, by = 0;
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) for (let k = 0; k < 3; k++) {
    const gx = i + x, gy = j + y;
    h2(gx + k * 13.7 + seed, gy + k * 13.7 + seed, n); const ox = hx, oy = hy;
    h2(gx + k * 5.1 + seed + 3, gy + k * 5.1 + seed + 3, n); const qx = hx, qy = hy;
    const a = qx * 6.283, dx = cos(a), dy = sin(a), rx = px - gx - ox, ry = py - gy - oy, al = rx * dx + ry * dy, t = cl(al / len), bend = (qy - .5) * .5 * t * t * len;
    const s = abs(-(rx - dx * t * len) * dy + (ry - dy * t * len) * dx - bend) + max(0, abs(al) - t * len), w = wide * (1 - t * .85), h = ss(w, w * .35, s) * (.35 + .65 * t) * (.6 + .4 * qy);
    if (h > bx) { bx = h; by = fr(qy * 9.1) * .6 + t * .4; }
  }
  sx = bx; sy = by;
}
const S = {
  dirt(x, y) {
    const g = fbm(x * 8, y * 8, 8); let h = g * .3 + vn(x * 200, y * 200, 200) * .05, b = .3 + g * .42 + (vn(x * 220, y * 220, 220) - .5) * .16;
    const c = cracks(x * 7, y * 7, 7, .035) * ss(.42, .6, fbm(x * 3 + 2, y * 3 + 2, 3)); h -= c * .16; b -= c * .26;
    for (let i = 0; i < 4; i++) { const n = [13, 27, 52, 96][i]; stones(x * n + i * 3, y * n + i * 3, n, [.16, .22, .3, .42][i]); const k = sx * [.62, .42, .26, .15][i]; if (sx > 0) { h = max(h, h * .4 + .12 + k); b = mix(b, .36 + sy * .6, .75); } }
    return [h, b];
  },
  plates(x, y) {
    cells(x * 6 + (fbm(x * 9, y * 9, 9) - .5) * 1.1, y * 6 + (fbm(x * 9 + 4, y * 9 + 4, 9) - .5) * 1.1, 6);
    const z = c2, e = c1 - c0, k = ss(.02, .1, e), f = cracks(x * 19, y * 19, 19, .05) * .5 * step(.35, z), g = fbm(x * 24, y * 24, 24);
    return [k * (.45 + z * .2 + .2 * ss(.4, .05, e)) + g * .14 - f * .16, .16 + k * (.24 + z * .26) + g * .24 - f * .24 + (vn(x * 230, y * 230, 230) - .5) * .14];
  },
  grass(x, y) {
    const g = fbm(x * 7, y * 7, 7); let h = g * .16, b = .12 + g * .18;
    for (let i = 0; i < 3; i++) { const n = [22, 30, 38][i]; blades(x * n, y * n, n, 1.5, .1, i * 7); if (sx > 0) { h = max(h, .12 + i * .1 + sx * .5); b = mix(b, .28 + sy * .62 + i * .05, ss(0, .25, sx)); } }
    return [h, b];
  },
  litter(x, y) {
    const g = fbm(x * 9, y * 9, 9); let h = g * .2, b = .1 + g * .2;
    for (let i = 0; i < 4; i++) { const n = i < 3 ? 15 + i * 4 : 12; if (i < 3) blades(x * n, y * n, n, .62, .17, i * 7); else blades(x * n, y * n, n, 1.4, .035, 41); if (sx > 0) { h = max(h, .14 + i * .09 + sx * .34); b = mix(b, i < 3 ? .16 + sy * .72 : .4, ss(0, .2, sx)); } }
    return [h, b];
  },
  slab(x, y) {
    let qx = x * 5; const qy = y * 5; qx += .5 * md(floor(qy), 2);
    const i = floor(qx), j = floor(qy), f = qx - i, g0 = qy - j, id = h1(md(i, 5) + 3, md(j, 5) + 3, 5); let e = min(min(f, 1 - f), min(g0, 1 - g0)); e += (fbm(x * 30, y * 30, 30) - .5) * .07;
    const k = ss(0, .035, e), g = fbm(x * 11, y * 11, 11), c = cracks(x * 8, y * 8, 8, .03) * step(.45, id);
    return [k * (.45 + id * .22) + g * .16 - c * .2, .14 + k * (.2 + id * .26) + g * .28 - c * .2 + (1 - k) * .3 * vn(x * 90, y * 90, 90)];
  },
  rock(x, y) {
    const wx = fbm(x * 4, y * 4, 4) - .5, wy = fbm(x * 4 + 8, y * 4 + 8, 4) - .5, l = fbm(x * 3 + wx * 3, y * 14 + wy * 3, 14);
    cells(x * 7 + wx * 1.8, y * 7 + wy * 1.8, 7); const a = c1 - c0, z1 = c2; cells(x * 17 + wx * 2, y * 17 + wy * 2, 17); const b = c1 - c0, z2 = c2;
    const s = .3 * ss(0, .25, a) + .18 * z1 + .14 * ss(0, .22, b) + .12 * z2 + abs(fr(l * 5) - .5) * .24;
    return [s + fbm(x * 40, y * 40, 40) * .14, .14 + s * .72 + (vn(x * 210, y * 210, 210) - .5) * .12 - ss(.05, 0, a) * .16];
  },
  growth(x, y) {
    const wx = fbm(x * 5, y * 5, 5) - .5, wy = fbm(x * 5 + 8, y * 5 + 8, 5) - .5; cells(x * 8 + wx * 2, y * 8 + wy * 2, 8); const cx = c0, v = ss(.14, 0, c1 - c0); cells(x * 23 + wx * 3, y * 23 + wy * 3, 23);
    return [.55 * (1 - cx * cx) + .16 * (1 - c0) + v * .12, .2 + .42 * (1 - cx) + .2 * c2 * (1 - c0) - v * .05 + (vn(x * 200, y * 200, 200) - .5) * .1];
  },
  fx(x, y) {
    const gx = floor(x * 8), gy = floor(y * 8), qx = fr(x * 8) * 2 - 1, qy = fr(y * 8) * 2 - 1, id = gx + gy * 8, l = Math.hypot(qx, qy);
    if (id < 32) {
      const f = id / 31, R = .46 + .46 * sqrt(f); let u = qx / (.52 + .5 * f) * 1.35 + 3.7, v = qy / (.52 + .5 * f) * 1.35 + 9.1 - f * .5; const a = fbm(u * 1.3, v * 1.3, 64) - .5, b = fbm(u * 1.3 + 9, v * 1.3 + 9, 64) - .5;
      const n = puff(u + a * .8, v + b * .8), e = 1 - l / R, d = ss(0, .42, e + (n - .6) * .8) * (1 - ss(.5, 1.05, f + (.62 - n) * .9));
      return [d * (.3 + .7 * n), cl((e * .85 + (n - .5) * 1.7 + .42) * (1.22 - f * 1.55)) * step(.01, d)];
    }
    if (id < 48) {
      let u = qx * 1.35 + id * 5.3, v = qy * 1.35 + id * 5.3; const a = fbm(u * .9, v * .9, 64) - .5, b = fbm(u * .9 + 9, v * .9 + 9, 64) - .5; u += a * .8; v += b * .8;
      const n = puff(u, v) * .75 + fbm(u * 1.6, v * 1.6, 64) * .25, d = ss(0, .8, 1 - l / .95 + (n - .6) * .6); return [d * (.35 + .65 * n), 0];
    }
    const s = id * 3.7, u = qx * 1.5 + (fbm(qy * 1.3 + s, s, 64) - .5) * 1.1 * (qy + 1), h = (qy + 1) * .5, w = .5 * max(0, 1 - h) ** .65 * ss(-.02, .2, h), n = fbm(u * 3 + s, qy * 1.6 + s, 64), d = ss(0, .3, w - abs(u) * .8 + (n - .5) * .62 * (.3 + h));
    return [d * (.45 + .55 * n), cl((w * 2.4 - abs(u) * 1.1 + .18) * (1.15 - h * .6) + (n - .5) * .7)];
  },
};
function wear(x, y) {
  let sc = 0;
  for (let i = 0; i < 4; i++) {
    const a = i * .9 + .35, n = 9 + i * 4, qx = x * n, qy = y * n; h2(floor(qx) + i * 5, floor(qy) + i * 5, n);
    const ox = hx, oy = hy, dx = cos(a + ox * 2.4), dy = sin(a + ox * 2.4), rx = fr(qx) - .5 - (ox - .5) * .5, ry = fr(qy) - .5 - (oy - .5) * .5, t = max(-.42, min(.42, rx * dx + ry * dy));
    sc = max(sc, ss(.022, 0, Math.hypot(rx - dx * t, ry - dy * t)) * step(.4, oy) * (1 - abs(t) * 2));
  }
  const grain = vn(x * 250, y * 250, 250) * .5 + vn(x * 125, y * 125, 125) * .5, f = fbm(x * 9, y * 9, 9), e = fbm(x * 37 + 3, y * 37 + 3, 37), dirt = ss(.38, .62, f * .62 + e * .38);
  const qx = x * 64, qy = y * 64, wv = md(floor(qx) + floor(qy), 2), cloth = mix(1 - abs(fr(qx) - .5) * 1.8, 1 - abs(fr(qy) - .5) * 1.8, wv) * (.75 + .5 * (e - .5));
  cells(x * 46, y * 46, 46); const a = c0, b = c1 - c0, fold = abs(fbm(x * 13 + f * 2, y * 13 + f * 2, 13) - .5) * 2, pore = .2 + ss(0, .34, a) * .38 + ss(0, .2, b) * .1 + (e - .5) * .5 - (1 - ss(0, .1, fold)) * .22;
  return [.35 + grain * .3 + sc * .6, dirt, cloth, pore];
}
function noise() { // gradient noise
  const n = 512, c = 32, k = n / c, d = new Uint8Array(n * n * 4); let a = 77;
  const R = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const L = Array.from({ length: c * c }, () => { const a = R() * 6.2832; return [cos(a), sin(a)]; }), f = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = floor(x / k), j = floor(y / k), u = f(x / k - i), v = f(y / k - j), g = (a, b) => { const G = L[(b % c) * c + (a % c)]; return G[0] * (x / k - a) + G[1] * (y / k - b); };
    d.fill(255 * max(0, min(1, .5 + .95 * ((g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v))), (y * n + x) * 4, (y * n + x) * 4 + 3); d[(y * n + x) * 4 + 3] = 255;
  }
  return [n, d];
}
function png(n, d) {
  const T = Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i >>> 0; }), crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const chunk = (t, b) => { const l = Buffer.alloc(4), c = Buffer.alloc(4), q = Buffer.concat([Buffer.from(t), b]); l.writeUInt32BE(b.length); c.writeUInt32BE(crc(q)); return Buffer.concat([l, q, c]); }, h = Buffer.alloc(13);
  h.writeUInt32BE(n, 0); h.writeUInt32BE(n, 4); h.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc(n * (n * 4 + 1));
  for (let y = 0; y < n; y++) { // difference to the pixel on the left packs best
    const o = y * (n * 4 + 1); raw[o] = 1;
    for (let x = 0; x < n * 4; x++) raw[o + 1 + x] = d[y * n * 4 + x] - (x > 3 ? d[y * n * 4 + x - 4] : 0);
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function draw(name) {
  if (name === 'noise') return png(...noise());
  const n = SIZE, d = new Uint8Array(n * n * 4), u = v => Math.round(cl(v) * 255);
  if (name === 'wear') { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) wear((x + .5) / n, (y + .5) / n).forEach((v, i) => (d[(y * n + x) * 4 + i] = u(v))); return png(n, d); }
  const H = new Float32Array(n * n), B = new Float32Array(n * n), k = n * .0085 * (name === 'fx' ? 1.5 : 1);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) [H[y * n + x], B[y * n + x]] = S[name]((x + .5) / n, (y + .5) / n);
  const h = (x, y) => H[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = (h(x - 1, y) - h(x + 1, y)) * k, b = (h(x, y - 1) - h(x, y + 1)) * k; const l = sqrt(1 + a * a + b * b), o = (y * n + x) * 4;
    d[o] = u(a / l * .5 + .5); d[o + 1] = u(b / l * .5 + .5); d[o + 2] = u(B[y * n + x]); d[o + 3] = u(H[y * n + x]);
  }
  return png(n, d);
}
if (!isMainThread) parentPort.on('message', name => { fs.writeFileSync(new URL(name + '.png', out), draw(name)); parentPort.postMessage(name); });
else {
  fs.mkdirSync(out, { recursive: true });
  const jobs = process.argv.length > 2 ? process.argv.slice(2) : ['noise', 'wear', 'fx', ...Object.keys(S).filter(n => n !== 'fx')], t0 = performance.now();
  await Promise.all([0, 1, 2, 3].map(() => new Promise(ok => {
    const w = new Worker(fileURLToPath(import.meta.url)), next = () => (jobs.length ? w.postMessage(jobs.shift()) : (w.terminate(), ok()));
    w.on('message', next); w.on('error', e => { console.error(e); ok(); }); next();
  })));
  console.log('done', ((performance.now() - t0) / 1000).toFixed(0) + ' s');
}
