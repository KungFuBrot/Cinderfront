// Map generator. Heights live on cell corners; a cell whose corners differ too much is a cliff.
// Everything is seeded, so a map is described by a few lines of options.

export const LV = 2; // height of one terrain level

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// opts: {N, seed, theme, sym, plateaus:[[x,y,r,level]], ramps:[[x0,y0,x1,y1,w]], chasms:[[x,y,r]], mesas:[[x,y,r]],
//        bases:[{x,y,a,ore,gas}], posts:[[id,x,y]] outposts, scatter, flora (how green, 1 = normal), wrecks, wilds (how many)} — with sym,
//        everything is mirrored
//        through the map centre.
export function makeMap(o) {
  const N = o.N, W = N + 1, H = new Float32Array(W * W).fill(LV), R = rng(o.seed || 1);
  const phase = [R() * 6, R() * 6, R() * 6];
  const sym = (list, f) => list.flatMap(e => (o.sym ? [e, f(e)] : [e]));
  const flip = e => [N - e[0], N - e[1], ...e.slice(2)];
  const disc = (x, y, r, h, wob = .1) => {
    for (let j = Math.max(0, Math.floor(y - r * 1.4)); j <= Math.min(N, y + r * 1.4); j++)
      for (let i = Math.max(0, Math.floor(x - r * 1.4)); i <= Math.min(N, x + r * 1.4); i++) {
        const dx = i - x, dy = j - y;
        // point-symmetric wobble keeps mirrored maps fair
        const a = Math.atan2(dy, dx),
          w = 1 + wob * (Math.sin(a * 2 + phase[0]) * .5 + Math.sin(a * 4 + phase[1]) * .4 + Math.sin(a * 6 + phase[2]) * .3);
        if (Math.hypot(dx, dy) < r * w) H[j * W + i] = h;
      }
  };
  const bases = sym(o.bases || [], b => ({ ...b, x: N - b.x, y: N - b.y, a: b.a + Math.PI }));
  sym(o.plateaus || [], flip).forEach(([x, y, r, l]) => disc(x, y, r, l * LV));
  sym(o.chasms || [], flip).forEach(([x, y, r]) => disc(x, y, r, -2 * LV, .2));
  sym(o.mesas || [], flip).forEach(([x, y, r]) => disc(x, y, r, 3.6 * LV, .2));
  const hAt = (x, y) => H[Math.round(y) * W + Math.round(x)];
  const ramps = sym(o.ramps || [], ([a, b, c, d, w]) => [N - a, N - b, N - c, N - d, w]);
  for (const [x0, y0, x1, y1, w] of ramps) {
    const h0 = hAt(x0, y0), h1 = hAt(x1, y1), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const t = ((i - x0) * dx + (j - y0) * dy) / L / L, s = Math.abs((i - x0) * dy - (j - y0) * dx) / L;
      if (t >= 0 && t <= 1 && s <= w / 2 + .3) H[j * W + i] = h0 + (h1 - h0) * t;
    }
  }
  const map = { N, H, theme: o.theme || 'ash', seed: o.seed || 1, bases, nodes: [], props: [], cliff: new Uint8Array(N * N) };

  const calc = () => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = H[y * W + x], b = H[y * W + x + 1], c = H[(y + 1) * W + x], d = H[(y + 1) * W + x + 1];
      map.cliff[y * N + x] = (x < 2 || y < 2 || x >= N - 2 || y >= N - 2 || Math.max(a, b, c, d) - Math.min(a, b, c, d) > .75) ? 1 : 0;
    }
  };
  calc();
  const reach = () => { // do all bases still connect?
    if (!bases.length) { map.reachable = map.cliff.map(c => 1 - c); return true; }
    const seen = new Uint8Array(N * N), st = [Math.floor(bases[0].y) * N + Math.floor(bases[0].x)];
    seen[st[0]] = 1;
    while (st.length) {
      const c = st.pop();
      for (const d of [1, -1, N, -N]) {
        const n = c + d;
        if (!seen[n] && !map.cliff[n]) { seen[n] = 1; st.push(n); }
      }
    }
    map.reachable = seen;
    return bases.every(b => seen[Math.floor(b.y) * N + Math.floor(b.x)]);
  };

  // Resources: an arc of ore on one side of the base, geysers next to it
  for (const b of bases) {
    const n = b.ore ?? 8, amt = b.amt || 1500;
    for (let i = 0; i < n; i++) {
      const a = b.a + (i - (n - 1) / 2) * .24, r = 6.6 + (i % 2) * .8;
      map.nodes.push({ t: 'ore', x: Math.floor(b.x + Math.cos(a) * r) + .5, y: Math.floor(b.y + Math.sin(a) * r) + .5, amt });
    }
    for (let i = 0; i < (b.gas ?? 2); i++) {
      const a = b.a + (i ? -1 : 1) * ((n - 1) / 2 * .24 + .55);
      map.nodes.push({
        t: 'gas', x: Math.floor(b.x + Math.cos(a) * 7.3) + .5, y: Math.floor(b.y + Math.sin(a) * 7.3) + .5, amt: b.gasAmt || 2500,
      });
    }
  }
  for (const n of map.nodes) { // pull resources off cliffs toward their base
    const b = bases.reduce((a, c) => (Math.hypot(a.x - n.x, a.y - n.y) < Math.hypot(c.x - n.x, c.y - n.y) ? a : c)),
      g = n.t === 'gas' ? 1 : 0;
    const bad = () => {
      for (let j = -g; j <= g; j++) for (let i = -g; i <= g; i++) if (map.cliff[(Math.floor(n.y) + j) * N + Math.floor(n.x) + i]) return true;
      return map.nodes.some(m => m !== n && Math.hypot(m.x - n.x, m.y - n.y) < (g || m.t === 'gas' ? 2 : .9));
    };
    for (let k = 0; k < 6 && bad(); k++) {
      const d = Math.hypot(b.x - n.x, b.y - n.y) || 1;
      n.x = Math.floor(n.x + (b.x - n.x) / d) + .5;
      n.y = Math.floor(n.y + (b.y - n.y) / d) + .5;
    }
  }
  // Outposts stand on level ground, and nothing gets in their way. One in the very middle has no twin
  const spots = (o.posts || []).flatMap(
    ([id, x, y]) => (o.sym && Math.hypot(N - 2 * x, N - 2 * y) > 2 ? [[id, x, y], [id, N - x, N - y]] : [[id, x, y]])
  );
  const keep = [
    ...bases.map(b => [b.x, b.y, 11]), ...spots.map(([, x, y]) => [x, y, 4.5]), ...ramps.flatMap(r => [[r[0], r[1], 4], [r[2], r[3], 4]]),
    ...(o.keep || []),
  ];
  // Random mesas, each one undone if it cuts the map apart
  let want = o.scatter ?? 10, tries = 0;
  while (want > 0 && tries++ < 200) {
    const x = 6 + R() * (N - 12), y = 6 + R() * (N - 12), r = 1.6 + R() * 2.4;
    if (keep.some(k => Math.hypot(k[0] - x, k[1] - y) < k[2] + r)
        || (o.sym && keep.some(k => Math.hypot(k[0] - N + x, k[1] - N + y) < k[2] + r)))
      continue;
    if (Math.abs(hAt(x, y) - hAt(x + r + 1 > N ? N : x + r + 1, y)) > .1) continue;
    const old = H.slice(), h = hAt(x, y) + (R() < .75 ? 3.2 : -6);
    disc(x, y, r, h, .25);
    if (o.sym) disc(N - x, N - y, r, h, .25);
    calc();
    if (reach()) want--; else { H.set(old); calc(); }
  }
  reach();
  landmarks(map, o, keep, reach);
  map.posts = spots.map(([id, x, y]) => ({ id, x, y }));
  // Decoration: big props sit where nobody walks, small ones anywhere away from bases
  for (let i = 0; i < N * 2.2; i++) {
    const x = 2 + R() * (N - 4), y = 2 + R() * (N - 4), c = Math.floor(y) * N + Math.floor(x);
    if (map.cliff[c] || hAt(x, y) < -1) continue;
    const big = !map.reachable[c];
    if (!big && (keep.some(k => Math.hypot(k[0] - x, k[1] - y) < k[2] * .8) || R() < .35)) continue;
    map.props.push({ x, y, big, k: Math.floor(R() * 4), a: R() * 6.28, s: big ? .8 + R() * .8 : .6 + R() * .6 });
  }
  alive(map, o);
  return map;
}
// Large things in the open that everybody has to walk around: [half length, half width, how far the middle lies ahead]
const LANDMARKS = {
  l_ribs: [6.8, 2.5, .3], l_train: [7.4, 1.5, .2], l_mine: [3.9, 1.7, 1.2], l_statue: [2.4, 1.8, .6], l_tree: [1.9, 1.9, 0],
  l_shrooms: [2.7, 2.5, 0],
  l_chapel: [3.2, 1.9, 0], l_orrery: [3.4, 3, 0], l_crystal: [2.4, 2.2, 0], l_wreck: [4, 2, .4], l_stones: [3.1, 3.1, 0],
};
const HOME = {
  ash: ['l_train', 'l_ribs', 'l_mine', 'l_statue'], rot: ['l_tree', 'l_chapel', 'l_shrooms', 'l_ribs'],
  aether: ['l_orrery', 'l_wreck', 'l_crystal', 'l_stones'],
};
function landmarks(map, o, keep, reach) {
  const { N, H, cliff, theme } = map, W = N + 1, R = rng((o.seed || 1) * 17 + 3), kinds = HOME[theme],
    from = Math.floor(R() * 4), two = o.sym ? 2 : 1;
  map.marks = [];
  map.marked = new Uint8Array(N * N);
  const want = o.marks ?? (o.scatter === 0 || !map.bases.length ? 0 : Math.round(N / 26));
  // cells under it, with a free strip all around
  const under = (x, y, a, [l, w, ahead], rim) => {
    const c = Math.cos(a), s = Math.sin(a), out = [], r = Math.ceil(l + w + rim);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const X = Math.floor(x + i), Y = Math.floor(y + j), dx = X + .5 - x, dy = Y + .5 - y;
      if (Math.abs(dx * c + dy * s - ahead) < l + rim && Math.abs(dy * c - dx * s) < w + rim) out.push([X, Y]);
    }
    return out;
  };
  for (let t = 0, n = 0; n < want && t < 500; t++) {
    const id = kinds[(from + n) % 4], F = LANDMARKS[id], x = 6 + R() * (N - 12), y = 6 + R() * (N - 12),
      a = R() * 6.283, both = [[x, y, a], [N - x, N - y, a + Math.PI]].slice(0, two),
      h = H[Math.floor(y) * W + Math.floor(x)];
    if (keep.some(([kx, ky, r]) => both.some(p => Math.hypot(kx - p[0], ky - p[1]) < r + F[0] * .7 + 2.5))) continue;
    if (both.some(p => map.marks.some(m => Math.hypot(m.x - p[0], m.y - p[1]) < 13))
        || (two > 1 && Math.hypot(N - 2 * x, N - 2 * y) < 13))
      continue;
    const flat = both.every(p => under(...p, F, 1.6).every(([X, Y]) =>
      X > 2 && Y > 2 && X < N - 3 && Y < N - 3 && !cliff[Y * N + X] && map.reachable[Y * N + X] && Math.abs(H[Y * W + X] - h) < .1));
    if (!flat) continue;
    const cells = both.flatMap(p => under(...p, F, 0)).map(([X, Y]) => Y * N + X);
    for (const c of cells) cliff[c] = 1;
    if (!reach()) {
      for (const c of cells) cliff[c] = 0;
      reach();
      continue;
    }
    for (const c of cells) map.marked[c] = 1;
    for (const p of both) map.marks.push({ id, x: p[0], y: p[1], a: p[2] });
    n++;
  }
}

// What still grows: thickets, old wrecks and the nests of wild mutants. Own random numbers, so the ground itself does not depend on them.
function alive(map, o) {
  const { N, bases, cliff, H } = map, R = rng((o.seed || 1) * 31 + 7),
    F = (map.flora = new Uint8Array(N * N)),
    both = f => (x, y, ...a) => {
      f(x, y, ...a);
      if (o.sym) f(N - x, N - y, ...a);
    };
  const free = (x, y) => {
    const c = Math.floor(y) * N + Math.floor(x);
    return x > 3 && y > 3 && x < N - 3 && y < N - 3 && !cliff[c] && (!map.reachable || map.reachable[c])
      && H[Math.floor(y) * (N + 1) + Math.floor(x)] > -1;
  };
  const far = (x, y, d, l = bases) => l.every(b =>
      Math.hypot(b.x - x, b.y - y) > d && (!o.sym || Math.hypot(b.x - N + x, b.y - N + y) > d)),
    taken = new Set(map.nodes.flatMap(n => [-1, 0, 1].flatMap(j => [-1, 0, 1].map(i => (Math.floor(n.y) + j) * N + Math.floor(n.x) + i))));
  for (const p of map.posts) for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) taken.add((p.y + j) * N + p.x + i);
  const grove = both((x, y, r, k, s) => {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const X = Math.floor(x + i), Y = Math.floor(y + j), d = Math.hypot(i, j) / r,
        h = Math.abs(Math.sin(X * 12.9 + Y * 78.2 + s) * 43758.5) % 1;
      if (d < 1 && h < k * (1.15 - d) && free(X + .5, Y + .5) && !taken.has(Y * N + X) && far(X, Y, 4.5)) F[Y * N + X] = 1;
    }
  });
  for (let n = Math.round(N * N / 430 * (o.flora ?? 1)), t = 0; n > 0 && t < 400; t++) {
    const x = 4 + R() * (N - 8), y = 4 + R() * (N - 8);
    if (!free(x, y) || !far(x, y, 7)) continue;
    grove(x, y, 3 + Math.floor(R() * 5), .35 + R() * .3, o.sym ? 0 : R() * 9);
    n -= o.sym ? 2 : 1;
  }
  // fair for both sides
  if (o.sym) for (let c = 0; c < N * N; c++) if (F[c]) {
    const m = N * N - 1 - c;
    if (!cliff[m] && !taken.has(m)) F[m] = 1;
  }
  map.wrecks = [];
  map.wilds = [];
  const spots = (n, d, list, make) => {
    for (let t = 0; list.length < n && t < 900; t++) {
      const x = 5 + R() * (N - 10), y = 5 + R() * (N - 10);
      if (!free(x, y) || !far(x, y, d) || !far(x, y, 13, [...map.wrecks, ...map.wilds]) || !far(x, y, 11, map.posts)
          || !far(x, y, d * 1.7, bases.slice(0, 2)))
        continue;
      const e = make(list.length);
      list.push({ x, y, ...e });
      if (o.sym && free(N - x, N - y)) list.push({ x: N - x, y: N - y, ...e });
    }
  };
  spots(o.wrecks ?? 6, 9, map.wrecks, i => ({ def: ['r_tri', 's_tank', 'r_thresh', 's_walk'][(i >> 1) % 4], a: R() * 6.28 }));
  spots(o.wilds ?? 0, 13, map.wilds, i => ({ n: 3 + (i >> 1) % 2 }));
}

export function heightAt(map, x, y) {
  const W = map.N + 1, i = Math.max(0, Math.min(map.N - 1, Math.floor(x))), j = Math.max(0, Math.min(map.N - 1, Math.floor(y)));
  const fx = Math.max(0, Math.min(1, x - i)), fy = Math.max(0, Math.min(1, y - j)), H = map.H, k = j * W + i;
  return (H[k] * (1 - fx) + H[k + 1] * fx) * (1 - fy) + (H[k + W] * (1 - fx) + H[k + W + 1] * fx) * fy;
}

const PI = Math.PI;
export const MAPS = {
  cauldron: {
    name: 'The Cauldron',
    opts: {
      N: 100, seed: 11, wilds: 4, theme: 'ash', sym: 1, scatter: 7,
      posts: [['x_gun', 50, 50], ['x_mast', 56, 28], ['x_rig', 30, 62]],
      plateaus: [[18, 18, 15, 2], [50, 50, 9, 2]], chasms: [[72, 24, 7]],
      ramps: [[28, 28, 34, 34, 6], [43, 50, 36, 50, 6]],
      bases: [
        { x: 17, y: 17, a: PI * 1.25 }, { x: 40, y: 15, a: -PI / 2 }, { x: 14, y: 50, a: PI, ore: 7, gas: 1 },
        { x: 86, y: 12, a: -PI / 4, ore: 6, gas: 1 },
      ],
    },
  },
  maw: {
    name: 'Maw of Varn',
    opts: {
      N: 112, seed: 23, wilds: 4, theme: 'rot', sym: 1, scatter: 9,
      posts: [['x_gun', 56, 38], ['x_mast', 48, 96], ['x_rig', 42, 72]],
      plateaus: [[18, 56, 15, 2], [40, 20, 10, 2]], chasms: [[56, 56, 8]],
      ramps: [[30, 50, 37, 46, 6], [46, 28, 51, 34, 6]],
      bases: [
        { x: 17, y: 56, a: PI }, { x: 28, y: 82, a: PI * .75 }, { x: 40, y: 18, a: -PI / 2, ore: 7, gas: 1 },
        { x: 14, y: 14, a: -PI * .75, ore: 6, gas: 1 },
      ],
    },
  },
  orrery: {
    name: 'Broken Orrery',
    opts: {
      N: 108, seed: 41, wilds: 4, theme: 'aether', sym: 1, scatter: 8,
      posts: [['x_gun', 40, 38], ['x_rig', 34, 64]],
      plateaus: [[20, 86, 15, 2], [54, 54, 7, 3]], chasms: [[24, 40, 7], [54, 78, 5]],
      ramps: [[30, 77, 36, 71, 6]],
      bases: [
        { x: 19, y: 88, a: PI * .75 }, { x: 46, y: 94, a: PI / 2 }, { x: 14, y: 60, a: PI, ore: 7, gas: 1 },
        { x: 16, y: 18, a: -PI * .75, ore: 6, gas: 1 },
      ],
    },
  },
};
