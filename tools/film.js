// Makes the intro film. Needs times.json from tools/film.py and the dev server with a folder: node serve.mjs 5197 <folder>
// Then open /tools/film.html and call in the console:
//   film.still('m', 4)   one picture, 4 seconds into a scene, to look at
//   film.shoot('m')      renders a scene frame by frame and saves it (v_m.bin, v_m.json); without a name all of them
//   film.finish()        joins the scenes with film.wav to intro.webm
import * as THREE from 'three';
import { View } from '../src/render.js';
import { Sim } from '../src/sim.js';
import { makeMap } from '../src/map.js';
import { prepare } from '../src/meshes.js';
import { heard } from '../src/heard.js';
import { DT, UNITS } from '../src/data.js';
import { webm } from './webm.js';

const { alias } = await (await fetch('/sfx/sfx.json')).json();
const W = 1600, H = 900, FPS = 30, BAR = 104, PI = Math.PI, out = n => fetch('/out/' + n), { sin, cos, min, max } = Math, R = Math.random;
const v = new View(document.getElementById('c')), f = document.getElementById('f'), g = f.getContext('2d');
const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), soft = k => k * k * (3 - 2 * k);
// from, to: [camera x, y, z, looks at x, y, z, angle of view]
const move = (from, to, ease = k => k) => k => mix(from, to, ease(min(1, max(0, k))));

// ---------- the stage ----------
const stage = (theme, players, o = {}) => {
  const { sky, ...opts } = o,
    s = new Sim(
      makeMap({ N: 84, seed: 7, theme, scatter: 0, marks: 0, wrecks: 2, wilds: 0, flora: .8, bases: [], ...opts }),
      [...players].map(faction => ({ faction, free: 1, res: [9e3, 9e3] })), 5
    );
  for (const p of s.players) { p.watch = 1; p.res = [9e3, 9e3]; }
  s.sky = sky;
  return s;
};
const group = (s, pl, l, x, y, wide, ang) => { // rows of units, facing ang
  const us = [], c = cos(ang), n = sin(ang);
  let a = 0, b = 0, row = 0;
  for (const [id, k] of l) for (let i = 0; i < k; i++) {
    const w = UNITS[id].r * 2 + .5;
    if (a + w > wide) {
      a = 0;
      b += row;
      row = 0;
    }
    row = max(row, w);
    const q = a + w / 2 - wide / 2 + (R() - .5) * .3, X = x - b * c - q * n, Y = y - b * n + q * c;
    us.push(s.spawn(id, pl, X, Y, { ang }));
    a += w;
  }
  for (const u of us) {
    u.px = u.x;
    u.py = u.y;
    u.gx = u.x;
    u.gy = u.y;
  }
  return us;
};
const go = (s, us, dx, dy, t = 'move') => { for (const u of us) if (!u.dead) s.order([u.id], { t, x: u.x + dx, y: u.y + dy }); };
const chimney = (x, y, z, k, dt, c = .05) => {
  if (R() < dt * 9) v.pSmoke.add(
    x + (R() - .5) * k, y, z + (R() - .5) * k, .9 + R() * .5, 1.7 + R(), .1, 6 + R() * 3, .8 * k, 4.6 * k, c * 1.2, c, c, .5, -.02, .15
  );
};
const ember = (dt, x, z, r, n = 30) => {
  if (R() < dt * n) v.pAdd.add(
    x + (R() - .5) * r, .5 + R() * 3 + 2, z + (R() - .5) * r, .8 + R(), .5 + R() * .8, (R() - .5) * .6, 3 + R() * 2, .05, .02, 1, .42, .1,
    1, 0, .1
  );
};
// a sky: colours from top to horizon, and stars
const sky = (stops, stars = 0, horizon = .62) => {
  const c = Object.assign(document.createElement('canvas'), { width: 800, height: 450 }),
    q = c.getContext('2d'), G = q.createLinearGradient(0, 0, 0, 450 * horizon);
  stops.forEach((s, i) => G.addColorStop(i / (stops.length - 1), s));
  q.fillStyle = G;
  q.fillRect(0, 0, 800, 450);
  for (let i = 0; i < stars; i++) { q.fillStyle = `rgba(220,230,255,${.2 + R() * .8})`; q.fillRect(R() * 800, R() ** 1.4 * 260, 1, 1); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const DUSK = [['#0a0608', '#2a100b', '#7a2c12', '#b5531e'], 60],
  NIGHT = [['#020308', '#060a18', '#131a35', '#27305a'], 420],
  SICK = [['#040604', '#0a120a', '#1c2a14', '#33451c'], 40];

// ---------- the scenes ----------
// make: builds the stage; each(s, t, dt): every frame; cuts: [second, camera path, seconds it takes]
const SCENES = {
  smoke: {
    make() {
      const s = stage('ash', 'sr', { sky: DUSK, seed: 12, flora: .5 });
      for (const [id, x, y] of [
          ['s_fac', 34, 26], ['s_fac', 47, 22], ['s_gas', 41, 30], ['s_hq', 40, 20], ['s_tech', 53, 28], ['s_air', 29, 20],
          ['s_sup', 46, 31],
          ['s_sup', 36, 33], ['s_bar', 55, 20], ['s_gas', 26, 28],
        ]) s.build(id, 0, x, y);
      s.build('x_train', 0, 42, 37);
      for (const b of s.builds(0)) if (b.def.id === 's_fac') b.q.push({ u: 's_tank', t: 0, T: 999 });
      group(s, 0, [['s_worker', 9]], 38, 39, 16, 0);
      return s;
    },
    each(s, t, dt) {
      for (const [x, z, k] of [
          [34, 25, 1], [47, 21, 1.1], [40, 19, 1.4], [53, 27, .8], [29, 19, 1], [60, 14, 1.8], [22, 12, 1.8], [44, 10, 2],
        ]) chimney(x, 5.5, z, k, dt);
      ember(dt, 42, 34, 30, 22);
    },
    cuts: [[0, move([22, 3.6, 45, 38, 5.4, 26, 40], [36, 4.8, 46.5, 43, 5.6, 26, 38]), 15]],
  },
  machine: {
    make() {
      const s = stage('aether', 'rs', { sky: NIGHT, seed: 4, flora: .4 });
      s.build('r_hq', 0, 42, 34);
      for (const [x, y] of [[34, 28], [50, 28], [33, 38], [51, 38]]) s.build('r_pow', 0, x, y);
      this.us = group(s, 1, [['s_worker', 16]], 42, 44, 13, -PI / 2);
      s.players[1].ally = s.players[0].ally;
      return s;
    },
    cuts: [
      [0, move([36, 3.4, 53, 42, 4.6, 34, 40], [40, 3.6, 49.5, 42, 5, 34, 36]), 6.4],
      [6.4, move([42, 3.4, 42.6, 42, 5.3, 34, 40], [42, 4.4, 40.6, 42, 5.4, 34, 34]), 3.6],
    ],
  },
  no: {
    make() {
      const s = stage('aether', 'rs', { sky: NIGHT, seed: 4, flora: .2 });
      s.build('r_hq', 0, 42, 22);
      this.us = group(s, 0, [['r_auto', 21]], 42, 38, 11, -PI / 2);
      this.run = group(s, 1, [['s_worker', 8]], 42, 44, 9, PI / 2);
      s.players[1].ally = s.players[0].ally;
      return s;
    },
    each(s, t) {
      if (t > 2.6) for (const u of this.us) u.ang += (PI / 2 - u.ang) * .12;
      if (t > 3.3 && !this.fled) { this.fled = 1; go(s, this.run, 0, 14); }
    },
    cuts: [
      [0, move([38.5, 2.9, 45, 42, 2.9, 36, 36], [39.5, 2.7, 43.6, 42, 3, 36, 30]), 2.9],
      [2.9, move([42, 2.9, 45, 42, 3.1, 36, 32], [42, 3, 43.4, 42, 3.2, 36, 27]), 3.8],
    ],
  },
  ships: {
    make() {
      const s = stage('ash', 'es', { sky: DUSK, seed: 21, flora: .5 });
      this.fleet = [];
      for (let i = 0; i < 16; i++) {
        const [u] = group(
          s, 0, [[i % 5 ? 'e_frig' : 'e_dread', 1]], 20 + (i * 7 % 44) + R() * 3, 46 - Math.floor(i / 3) * 5 - R() * 3, 3, -PI / 2
        );
        u.alt = 3 + (i * 5 % 7) * .7;
        u.rise = .5 + R() * .5;
        this.fleet.push(u);
      }
      go(s, this.fleet, 0, -60);
      this.us = group(s, 1, [['s_worker', 11], ['s_gun', 4]], 42, 56, 17, -PI / 2);
      s.players[1].ally = s.players[0].ally;
      return s;
    },
    each(s, t, dt) {
      for (const u of this.fleet) u.alt += dt * u.rise * (1 + t * .35);
      ember(dt, 42, 50, 24, 14);
    },
    cuts: [
      [0, move([42, 3.4, 47, 41, 8, 30, 46], [42, 3.8, 45, 43, 11, 26, 46]), 5],
      [5, move([37, 3.1, 64, 41.5, 6.4, 44, 40], [44, 3, 63.4, 42, 7, 44, 38]), 6.7],
    ],
  },
  s: {
    make() {
      const s = stage('ash', 'sm', { sky: DUSK, seed: 33, flora: .7 });
      for (const [id, x, y] of [
          ['s_hq', 40, 28], ['s_bar', 50, 27], ['s_fac', 31, 24], ['s_tech', 48, 19], ['s_sup', 34, 32], ['s_sup', 45, 33],
          ['s_tur', 54, 34], ['s_tur', 29, 35], ['s_gas', 57, 24],
        ]) s.build(id, 0, x, y);
      for (const b of s.builds(0)) if (/fac|bar/.test(b.def.id)) b.q.push({ u: 's_tank', t: 0, T: 999 });
      const w = s.build('s_air', 0, 24, 44, false);
      w.prog = .45;
      this.crew = group(s, 0, [['s_worker', 4]], 28, 46, 6, PI);
      s.order(this.crew.map(u => u.id), { t: 'repair', id: w.id });
      this.walk = group(s, 0, [['s_catch', 1], ['s_hound', 3], ['s_gun', 6], ['s_burn', 2]], 30, 41, 5, 0);
      go(s, this.walk, 34, 1);
      this.big = group(s, 0, [['s_fort', 1]], 49, 48.5, 6, PI);
      this.tanks = group(s, 0, [['s_tank', 2], ['s_walk', 2]], 58, 49, 8, PI);
      go(s, [...this.big, ...this.tanks], -26, 0);
      return s;
    },
    each(s, t, dt) {
      ember(dt, 42, 40, 30, 12);
      chimney(31, 5, 23, .8, dt, .07);
      chimney(40, 5.6, 27, .7, dt, .09);
    },
    cuts: [
      [0, move([37, 3.7, 47, 41, 3.4, 34, 38], [42, 3.4, 46, 45, 3.2, 36, 36]), 4.4],
      [4.4, move([22, 3.6, 51, 25, 3.2, 44, 40], [24, 3.4, 50, 26, 3.2, 44, 38]), 2.8],
      [7.2, move([26, 3, 57, 44, 5.4, 49, 42], [24.5, 3.2, 55.5, 38, 5.2, 49, 42]), 6.2],
    ],
  },
  m: {
    make() {
      const s = stage('rot', 'ms', { sky: SICK, seed: 41, flora: 1.5 });
      for (let i = 0; i < s.creep.length; i++) if (Math.hypot(i % s.N - 42, i / s.N - 40) < 24) s.creep[i] = 1;
      this.a = group(s, 0, [['m_burst', 3], ['m_claw', 6], ['m_acid', 2]], 40, 34, 7, PI / 2);
      this.b = group(s, 0, [['m_spore', 2], ['m_brute', 3], ['m_shell', 2]], 56, 34, 6, PI / 2);
      this.c = group(s, 0, [['m_deep', 1]], 26, 30, 5, PI / 2);
      this.d = group(s, 0, [['m_claw', 8], ['m_acid', 3], ['m_vat', 1]], 26, 24, 9, PI / 2);
      return s;
    },
    each(s, t) {
      if (s.tick === 1) { go(s, this.a, 0, 12); go(s, this.b, 0, 14); }
      if (t > 6.6 && !this.up) {
        this.up = 1;
        go(s, this.c, 0, 9);
        go(s, this.d, 0, 12);
      }
    },
    cuts: [
      [0, move([42.5, 3.1, 45.5, 40.4, 3, 37, 38], [41.6, 2.9, 48.5, 40.2, 3, 40, 36]), 3.8],
      [3.8, move([52.5, 3.2, 53, 56, 3.5, 41, 38], [53.5, 3, 54, 56, 3.5, 43, 36]), 3.1],
      [6.9, move([24, 2.8, 45, 26, 5.6, 32, 42], [25, 2.9, 44, 26, 5.8, 34, 40]), 4.8],
    ],
  },
  r: {
    make() {
      const s = stage('aether', 'rs', { sky: NIGHT, seed: 52, flora: .2 });
      s.build('r_hq', 0, 42, 20);
      for (const [id, x, y] of [['r_pow', 34, 20], ['r_pow', 50, 20]]) s.build(id, 0, x, y);
      this.a = group(s, 0, [['r_auto', 45]], 42, 38, 13, PI / 2);
      this.b = group(s, 0, [['r_tri', 4], ['r_mite', 14]], 60, 40, 11, PI / 2);
      this.c = group(s, 0, [['r_titan', 1], ['r_moloch', 2]], 24, 36, 9, PI / 2);
      return s;
    },
    each(s, t) {
      if (s.tick === 1) { go(s, this.a, 0, 22); go(s, this.b, 0, 24); }
      if (t > 7 && !this.up) { this.up = 1; go(s, this.c, 0, 14); }
    },
    cuts: [
      [0, move([42, 6.5, 52, 42, 3.4, 34, 40], [42, 3.2, 50, 42, 3.4, 38, 34]), 4.6],
      [4.6, move([54, 2.7, 63, 60, 3.8, 50, 40], [55, 2.7, 68, 60, 3.8, 56, 40]), 3.2],
      [7.8, move([19.5, 2.9, 53, 24, 5, 38, 44], [20.5, 3, 58, 24, 5.2, 43, 42]), 5.6],
    ],
  },
  e: {
    make() {
      const s = stage('ash', 'es', { sky: NIGHT, seed: 61, flora: .5 });
      this.sky = [
        ['e_dread', 42, 27, 3.5], ['e_frig', 35, 22, 3], ['e_frig', 49, 21, 4.5], ['e_frig', 30, 15, 6], ['e_frig', 54, 14, 5],
        ['e_dread', 41, 12, 7],
      ].map(([id, x, y, alt]) => {
        const [u] = group(s, 0, [[id, 1]], x, y, 3, PI / 2);
        u.alt = alt;
        return u;
      });
      this.hold = group(s, 0, [['e_guard', 5], ['e_rail', 2]], 60, 40, 7, PI / 2);
      return s;
    },
    each(s, t) {
      if (s.tick === 1) go(s, this.sky, 0, 46);
      if (t > 3.4 && !this.pods) {
        this.pods = 1;
        for (let i = 0; i < 9; i++) s.drops.push({
          def: i % 3 ? 'e_guard' : 'e_aegis', pl: 0, x: 24 + (i % 3) * 2.6 + R() * .5, y: 38 + Math.floor(i / 3) * 2.6,
          at: s.tick + 36 + i * 5, id: s.nextId++, ang: PI / 2,
        });
      }
      if (!this.b) { this.b = s.build('e_bar', 0, 60, 34, false); this.b.born = s.tick + 72; }
    },
    cuts: [
      [0, move([45, 2.6, 45, 42, 7.6, 30, 50], [44, 2.6, 45, 42, 9.4, 33, 52]), 4.6],
      [4.6, move([21, 3.4, 50, 26.5, 3.6, 40, 40], [23, 3, 49, 26.5, 3.2, 40, 36]), 4.2],
      [8.8, move([54, 3, 48.5, 60, 4.4, 37, 40], [56, 3, 47.5, 60, 4, 37, 36]), 4.6],
    ],
  },
  war: {
    rate: 5.2e6, // so much happens at once that it would fall apart into blocks
    make() {
      const s = stage('ash', 'smre', { sky: DUSK, seed: 72, flora: .5, wrecks: 6 });
      const a = this.all = [
        group(s, 0, [['s_gun', 9], ['s_burn', 3], ['s_beast', 1], ['s_tank', 3], ['s_fort', 1]], 32, 42, 11, 0),
        group(s, 1, [['m_claw', 12], ['m_brute', 3], ['m_acid', 4], ['m_shell', 2], ['m_vat', 1]], 53, 42, 12, PI),
        group(s, 2, [['r_auto', 12], ['r_tri', 4], ['r_moloch', 1]], 42, 27, 12, PI / 2),
        group(s, 3, [['e_guard', 8], ['e_tank', 3], ['e_aegis', 2], ['e_frig', 2]], 42, 57, 12, -PI / 2),
      ];
      a.forEach(l => { for (const u of l) s.order([u.id], { t: 'amove', x: 42 + R() * 4 - 2, y: 42 + R() * 4 - 2 }); });
      return s;
    },
    each(s, t, dt) {
      ember(dt, 42, 42, 26, 40);
      for (let i = 0; i < 9; i++) if (R() < dt * 7) v.lick(24 + i * 4.5 + R() * 3, 2.1, 42 + sin(i * 2.1) * 3 + R(), 1.3); // the burning line
      if (t > 13.2 && !this.bomb) {
        this.bomb = 1;
        s.nukes.push({ x0: 70, y0: 20, x: 42, y: 40, t0: s.tick - 20, at: s.tick + 26, pl: 2, r: 9 });
      }
    },
    cuts: [
      [0, move([25, 5, 56, 42, 2.6, 41, 42], [32, 4.4, 55, 43, 2.8, 41, 40]), 3.4],
      [3.4, move([28, 3.6, 53, 40, 3.2, 42, 38], [30, 3.4, 52, 41, 3.2, 42, 36]), 2.6],
      [6, move([57, 3.2, 50, 47, 2.9, 43, 38], [55, 3, 50, 45, 3, 42, 36]), 2.6],
      [8.6, move([36, 3, 24, 42, 3.2, 40, 40], [38, 3.2, 23, 42, 3.2, 40, 38]), 2.4],
      [11, move([37, 9, 55, 42, 2.6, 41, 42], [36, 11, 60, 42, 4, 40, 44]), 7.4],
    ],
  },
  end: {
    make() { const s = stage('ash', 's', { sky: DUSK, seed: 81, flora: .3, scatter: 3, wrecks: 9 }); return s; },
    each(s, t, dt) {
      ember(dt, 42, 42, 30, 60);
      for (let i = 0; i < 12; i++) if (R() < dt * 6) v.lick(20 + i * 4 + R() * 3, 2.1, 38 + sin(i * 1.7) * 3 + R(), 1.5);
      for (const [x, z] of [[30, 30], [52, 28], [42, 24]]) chimney(x, 2.5, z, 1.3, dt);
    },
    cuts: [[0, move([42, 4.4, 58, 42, 6, 36, 40], [42, 5.4, 54, 42, 7.4, 34, 38]), 10]],
  },
};

// ---------- playing a scene ----------
let times, now, sounds = [];
class Take {
  constructor(id) {
    this.S = Object.create(SCENES[id]);
    this.T = times.scenes.find(s => s.id === id);
    this.id = id;
    this.t = this.acc = 0;
    this.s = this.S.make();
    v.reveal = true;
    v.film = { p: [0, 9, 0], t: [1, 2, 1], fov: 40, near: 16, far: 74 };
    v.time = 0;
    for (const p of [v.pAdd, v.pSmoke]) if (p) p.n = 0;
    if (v.beams) v.beams.l = [];
    v.queue = [];
    v.bubbles = [];
    v.load(this.s, 0);
    v.animals = []; // they always walk in front of the camera
    const [stops, stars] = this.s.sky || DUSK;
    v.scene.background = sky(stops, stars);
    v.scene.fog.color.set(stops.at(-1)).multiplyScalar(.55);
    v.scene.backgroundIntensity = .75;
    v.shake = 0;
  }

  frame(dt, draw = true) {
    const s = this.s;
    this.S.each?.call(this.S, s, this.t, dt);
    this.acc += dt;
    while (this.acc >= DT - 1e-9) {
      this.acc -= DT;
      s.step();
      for (const e of s.events) {
        v.event(e);
        heard(e, {
          sim: s, view: v, k: 1,
          play: (n, k = 1, pan = 0) => {
            if (k > .03) sounds.push([+(this.T.at + this.t).toFixed(3), alias[n] || n, +k.toFixed(2), +pan.toFixed(2)]);
          },
        });
      }
      s.events.length = 0;
    }
    const cut = this.S.cuts.filter(c => c[0] <= this.t).at(-1);
    // after a cut, and once a scene has faded in, the encoder starts with a whole picture
    const bright = this.t > .5;
    this.fresh = cut !== this.last || bright !== this.lit;
    this.last = cut;
    this.lit = bright;
    const c = cut[1]((this.t - cut[0]) / cut[2]);
    Object.assign(v.film, { p: c.slice(0, 3), t: c.slice(3, 6), fov: c[6] });
    if (draw) { v.frame(dt, this.acc / DT, null); this.print(); }
    this.t += dt;
  }

  // The picture as it will be seen: bars, titles, words, fades
  print() {
    const t = this.t, { d, title, lines, at } = this.T, all = t + at;
    g.globalAlpha = 1;
    g.drawImage(v.r.domElement, 0, 0, W, H);
    const G = g.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .62);
    G.addColorStop(0, 'rgba(0,0,0,0)');
    G.addColorStop(1, 'rgba(0,0,0,.62)');
    g.fillStyle = G;
    g.fillRect(0, 0, W, H);
    const first = this.id === 'smoke', flash = this.S.bomb && t > 14.5 ? max(0, 1 - (t - 14.5) * 1.1) : 0,
      dark = max(
        first ? 1 - t / 2.6 : 1 - t / .5,
        this.id === 'end' ? (t - d + 2.2) / 2 : this.id === 'war' ? (t - d + 1.6) / 1.4 : (t - d + .45) / .4,
        0
      );
    if (flash) { g.fillStyle = `rgba(255,236,200,${flash * .8})`; g.fillRect(0, 0, W, H); }
    g.fillStyle = `rgba(0,0,0,${min(1, dark)})`;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, BAR);
    g.fillRect(0, H - BAR, W, BAR);
    if (title && t > .3) {
      const k = min(1, (t - .3) / .7) * min(1, max(0, (4.4 - t) / .7));
      if (k > 0) {
        g.save();
        g.globalAlpha = k;
        g.shadowColor = 'rgba(0,0,0,.9)';
        g.shadowBlur = 26;
        g.font = '700 74px Georgia, serif';
        g.letterSpacing = `${3 + t}px`;
        g.fillStyle = '#f0dfc0';
        g.fillText(title, 96, H - BAR - 60);
        g.fillStyle = { s: '#e8862e', m: '#9fd63a', r: '#e0301e', e: '#5fb4f0' }[this.id];
        g.fillRect(98, H - BAR - 40, 330 * soft(min(1, (t - .3) / 1.2)), 4);
        g.restore();
      }
    }
    if (this.id === 'end') {
      const k = soft(min(1, max(0, (t - .6) / 1.8))) * min(1, max(0, (d - t) / 1.4));
      g.save();
      g.globalAlpha = k;
      g.textAlign = 'center';
      g.shadowColor = 'rgba(255,120,30,.9)';
      g.shadowBlur = 50;
      g.font = '700 168px Georgia, serif';
      g.letterSpacing = `${4 + t * 1.2}px`;
      g.fillStyle = '#f4e4c4';
      g.fillText('Cinderfront', W / 2, H / 2 + 30);
      g.restore();
    }
    const l = lines.find(l => all >= l.at - .1 && all < l.at + l.d + .45);
    if (l) {
      g.save();
      g.textAlign = 'center';
      g.globalAlpha = min(1, (all - l.at + .1) / .25) * min(1, (l.at + l.d + .45 - all) / .25);
      g.font = 'italic 31px Georgia, serif';
      g.fillStyle = '#e9dcc0';
      g.fillText(l.text, W / 2, H - BAR / 2 + 11);
      g.restore();
    }
  }
}

const post = (n, body) => fetch('/out/' + n, { method: 'POST', body });
const CODEC = {
  codec: 'vp09.00.41.08', width: W, height: H, framerate: FPS, bitrate: 2.1e6, bitrateMode: 'variable', latencyMode: 'quality',
};
const film = (window.film = {
  v, state: 'starting', done: 0,
  async still(id, t) {
    now = new Take(id);
    while (now.t < t - 1.2) now.frame(1 / 15, false); // nobody looks yet
    for (; now.t < t;) now.frame(1 / FPS);
    return id + ' ' + now.t.toFixed(2);
  },
  async shoot(ids = Object.keys(SCENES)) {
    for (const id of [ids].flat()) {
      sounds = [];
      const T = new Take(id), n = Math.round(T.T.d * FPS), index = [], data = [];
      let bad;
      const enc = new VideoEncoder({
        output: c => {
          const b = new Uint8Array(c.byteLength);
          c.copyTo(b);
          index.push([c.timestamp / 1000, c.type === 'key', b.length]);
          data.push(b);
        },
        error: e => (bad = e),
      });
      enc.configure({ ...CODEC, bitrate: SCENES[id].rate || CODEC.bitrate });
      for (let i = 0; i < n; i++) {
        T.frame(1 / FPS);
        const F = new VideoFrame(f, { timestamp: Math.round((T.T.at + i / FPS) * 1e6), duration: Math.round(1e6 / FPS) });
        enc.encode(F, { keyFrame: i % 120 === 0 || T.fresh });
        F.close();
        this.state = `${id} ${i + 1}/${n}`;
        if (enc.encodeQueueSize > 3 || i % 8 === 0) await new Promise(r => {
          const c = new MessageChannel();
          c.port1.onmessage = () => (enc.encodeQueueSize > 2 ? c.port2.postMessage(0) : r());
          c.port2.postMessage(0);
        });
        if (bad) throw bad;
      }
      await enc.flush();
      enc.close();
      await post(`v_${id}.bin`, new Blob(data));
      await post(`v_${id}.json`, JSON.stringify({ index, sounds }));
      this.done++;
    }
    this.state = 'done';
  },
  async finish() {
    const video = [];
    for (const s of times.scenes) {
      const { index } = await out(`v_${s.id}.json`).then(r => r.json()),
        b = new Uint8Array(await out(`v_${s.id}.bin`).then(r => r.arrayBuffer()));
      let at = 0;
      for (const [t, key, n] of index) { video.push({ t, key, data: b.subarray(at, at + n) }); at += n; }
    }
    const pcm = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await out('film.wav').then(r => r.arrayBuffer())),
      audio = [];
    let head;
    const enc = new AudioEncoder({
      output: (c, m) => {
        if (m.decoderConfig?.description) head = new Uint8Array(m.decoderConfig.description.slice(0));
        const b = new Uint8Array(c.byteLength);
        c.copyTo(b);
        audio.push({ t: c.timestamp / 1000, data: b });
      },
      error: e => (this.state = String(e)),
    });
    enc.configure({ codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 144000 });
    for (let i = 0; i < pcm.length; i += 9600) {
      const n = min(9600, pcm.length - i), d = new Float32Array(n * 2);
      for (let c = 0; c < 2; c++) d.set(pcm.getChannelData(c).subarray(i, i + n), c * n);
      const a = new AudioData({
        format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d,
      });
      enc.encode(a);
      a.close();
    }
    await enc.flush();
    const file = webm(video, audio, { w: W, h: H, d: times.d * 1000, head });
    await post('intro.webm', file);
    this.state = `intro.webm ${(file.length / 1048576).toFixed(1)} MB`;
  },
});
times = await out('times.json').then(r => r.json());
v.setQuality('high');
v.setRes('1');
await prepare(1);
film.state = 'medium models ready';
await prepare(2);
film.state = 'ready';
