// Sound effects, computed sample by sample from layers the way a foley artist stacks recordings:
// a crack, a body, a tail, and the debris that falls afterwards. No DOM and no WebAudio, so Node can check them.
export const RATE = 44100;
const TAU = Math.PI * 2, exp = Math.exp, sin = Math.sin;
let s0 = 1;
const rnd = () => { s0 = (s0 * 1664525 + 1013904223) >>> 0; return s0 / 4294967296; }, R = (a, b) => a + (b - a) * rnd();

const pickOf = l => l[Math.floor(rnd() * l.length)];

// ---------- layers: each adds itself to the buffer b, starting at second t ----------
// Filtered noise. type lp | bp | hp, frequency falls (or rises) from f0 to f1 within about fd seconds; am = how unsteady it is
function hiss(b, { t = 0, v = 1, a = .001, d = .1, type = 'lp', f0 = 1000, f1 = f0, fd = d, q = .7, am = 0, amf = 30 }) {
  let i0 = Math.round(t * RATE), n = Math.min(b.length - i0, Math.ceil((a + d * 7) * RATE)), z1 = 0, z2 = 0,
    g = 0, k = 1 / q, a1 = 0, a2 = 0, a3 = 0, m = 1, mt = 1;
  for (let i = 0; i < n; i++) {
    const s = i / RATE;
    if (i % 16 === 0) {
      g = Math.tan(Math.PI * Math.min(18000, f1 + (f0 - f1) * exp(-s / fd)) / RATE);
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
    }
    if (am && i % Math.round(RATE / amf) === 0) mt = 1 - am * rnd();
    m += (mt - m) * .004;
    const x = rnd() * 2 - 1, v3 = x - z2, v1 = a1 * z1 + a2 * v3, v2 = z2 + a2 * z1 + a3 * v3;
    z1 = 2 * v1 - z1;
    z2 = 2 * v2 - z2;
    b[i0 + i] += (type === 'lp' ? v2 : type === 'bp' ? v1 * k : x - k * v1 - v2) * v * (am ? m : 1) * (s < a ? s / a : exp(-(s - a) / d));
  }
}
// The body of a blow: a tone that drops fast
function thump(b, { t = 0, v = 1, a = .002, d = .15, f0 = 150, f1 = 45, fd = .04 }) {
  const i0 = Math.round(t * RATE), n = Math.min(b.length - i0, Math.ceil((a + d * 7) * RATE));
  let p = 0;
  for (let i = 0; i < n; i++) {
    const s = i / RATE;
    p += (f1 + (f0 - f1) * exp(-s / fd)) / RATE;
    b[i0 + i] += sin(TAU * p) * v * (s < a ? s / a : exp(-(s - a) / d));
  }
}
// Something hard is struck and rings: partials as [ratio, level, seconds]
const PLATE = [[1, 1, .1], [1.52, .8, .08], [2.17, .6, .06], [2.83, .55, .05], [3.71, .35, .035], [4.9, .25, .025]],
  BRASS = [[1, 1, .3], [2.76, .5, .2], [5.4, .22, .1]],
  GLASS = [[1, 1, .12], [1.83, .7, .09], [2.61, .6, .07], [4.02, .3, .04]];
function ring(b, { t = 0, v = 1, f = 400, L = PLATE, d = 1 }) {
  for (const [r, l, s] of L) {
    const w = TAU * f * r * R(.985, 1.015) / RATE, i0 = Math.round(t * RATE),
      n = Math.min(b.length - i0, Math.ceil(s * d * 7 * RATE)), e = exp(-1 / (s * d * RATE)), p = R(0, 1);
    const c = 2 * Math.cos(w) * e, e2 = e * e;
    let y2 = sin(p - 2 * w) * l * v, y1 = sin(p - w) * l * v;
    for (let i = 0; i < n; i++) {
      const y = c * y1 - e2 * y2;
      b[i0 + i] += i < 20 ? y * i / 20 : y;
      y2 = y1;
      y1 = y;
    }
  }
}
// Electric tone: one wave bends another, so it growls instead of beeping
function volt(b, { t = 0, v = 1, a = .003, d = .15, f0 = 400, f1 = 140, fd = .06, r = 1.41, i0: x0 = 4, i1 = .3 }) {
  const o = Math.round(t * RATE), n = Math.min(b.length - o, Math.ceil((a + d * 7) * RATE));
  let p = 0, m = 0;
  for (let i = 0; i < n; i++) {
    const s = i / RATE, f = f1 + (f0 - f1) * exp(-s / fd);
    p += f / RATE;
    m += f * r / RATE;
    b[o + i] += sin(TAU * p + (i1 + (x0 - i1) * exp(-s / fd)) * sin(TAU * m)) * v * (s < a ? s / a : exp(-(s - a) / d));
  }
}
// The body of a laser: two voices a hair apart, rich in overtones, that drop from f0 to f1. It can be held before it dies away
function chirp(b, { t = 0, v = 1, a = .002, hold = 0, d = .1, f0 = 2400, f1 = 300, fd = .05, h = 5, soft = 1.2, det = .006 }) {
  const o = Math.round(t * RATE), n = Math.min(b.length - o, Math.ceil((a + hold + d * 7) * RATE)), g = Array.from({ length: h }, (_, k) => (k + 1) ** -soft / 2);
  let p = rnd(), q = rnd();
  for (let i = 0; i < n; i++) {
    const s = i / RATE, f = f1 + (f0 - f1) * exp(-s / fd);
    p += f / RATE;
    q += f * (1 + det) / RATE;
    let y = 0;
    for (let k = 0; k < h && f * (k + 1) < 8500; k++) y += (sin(TAU * (k + 1) * p) + sin(TAU * (k + 1) * q)) * g[k];
    b[o + i] += y * v * (s < a ? s / a : s < a + hold ? 1 : exp(-(s - a - hold) / d));
  }
}
// Many small things: calls f(time, level) n times, dense at first and thinner later
const many = (n, t0, t1, f) => {
  for (let i = 0; i < n; i++) { const k = rnd() ** 1.7; f(t0 + (t1 - t0) * k, (1 - k * .75) * R(.35, 1)); }
};
// bubbles bend upwards
const drops = (b, n, t0, t1, v) => many(n, t0, t1, (t, l) => thump(b, {
  t, v: v * l, a: .004, d: R(.01, .025), f0: R(260, 500), f1: R(700, 1500), fd: .02,
}));
const rubble = (b, n, t0, t1, v, f = 900) => many(n, t0, t1, (t, l) => {
  hiss(b, { t, v: v * l * 1.6, d: R(.008, .03), type: 'bp', f0: f * R(.4, 2), q: 1.4 });
  thump(b, { t, v: v * l * .5, d: .02, f0: R(180, 340), f1: 110, fd: .01 });
});
const scrap = (b, n, t0, t1, v) => many(n, t0, t1, (t, l) => ring(b, { t, v: v * l, f: R(280, 1100), d: R(.4, 1) }));
const shards = (b, n, t0, t1, v) => many(n, t0, t1, (t, l) => ring(b, { t, v: v * l, f: R(1300, 3800), L: GLASS, d: R(.3, .9) }));
// ---------- treatment ----------
// overload: gives low blows overtones that small speakers can play
const drive = (b, k) => {
  const n = Math.tanh(k);
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k) / n;
};
// open country: dull answers from the hills
const echo = (b, L) => {
  const dry = b.slice();
  for (const [t, v, c = .25] of L) {
    const o = Math.round(t * RATE);
    let y = 0;
    for (let i = o; i < b.length; i++) { y += (dry[i - o] - y) * c; b[i] += y * v; }
  }
};
// less of the lowest bass, more of what small speakers can play
const tune = b => {
  let l1 = 0, l2 = 0, m = 0;
  for (let i = 0; i < b.length; i++) {
    const x = b[i];
    l1 += (x - l1) * .0075;
    l2 += (l1 - l2) * .0075;
    m += (x - m) * .045;
    b[i] = x - l2 * .85 + (x - m) * 1.1;
  }
};

// ---------- the sounds: [seconds, variants, loudness, recipe] ----------
// A gun of any size: k 0 (rivet) .. 1 (siege gun)
const gun = (b, k) => {
  hiss(b, { v: 1.1, d: .004 + k * .004, type: 'hp', f0: 1800 });
  hiss(b, { v: 1.5, d: .025 + k * .11, f0: 5200 - k * 1800, f1: 260, fd: .02 + k * .07 });
  hiss(b, { v: 1.3 + k * .8, d: .02 + k * .1, type: 'bp', f0: 1500 - k * 500, f1: 420 - k * 120, fd: .02 + k * .08, q: .8 });
  thump(b, { v: .55 + k * .35, d: .04 + k * .2, f0: 260 - k * 60, f1: 92 - k * 34, fd: .02 + k * .05 });
};
const blast = (b, k) => { // k = size
  hiss(b, { v: 1.2, d: .008, type: 'hp', f0: 900 });
  hiss(b, { v: 2.2, a: .003, d: .1 + k * .14, f0: 6000, f1: 260, fd: .08 + k * .06 });
  hiss(b, { v: 2.2, a: .004, d: .08 + k * .16, type: 'bp', f0: 1100, f1: 330, fd: .1 + k * .1, q: .7 });
  thump(b, { v: .9, d: .14 + k * .16, f0: 190, f1: 54, fd: .06 + k * .03 });
  thump(b, { v: .6, d: .1, f0: 340, f1: 120, fd: .05 });
};
const S = {
  // ---- Survivors: powder, steam, plate ----
  rivet: [
    .3, 5, .075,
    b => {
      gun(b, 0);
      ring(b, { v: .3, f: R(700, 950), d: .35 });
      hiss(b, { t: .025, v: .16, a: .01, d: .035, type: 'hp', f0: 3200 });
    },
  ],
  mg: [ // a machine gun that means it: four hard blows, steel on steel in between, and the answer from the hills
    .75, 6, .13,
    b => {
      const q = R(.94, 1.06);
      for (let i = 0; i < 4; i++) {
        const t = i * .082, v = i ? R(.86, 1) : 1.08;
        hiss(b, { t, v: 1.3 * v, d: .0025, type: 'hp', f0: 2400 });
        hiss(b, { t, v: 1.8 * v, d: .015, f0: 6200 * q, f1: 480, fd: .011 });
        hiss(b, { t, v: 1.7 * v, d: .021, type: 'bp', f0: 1280 * q, f1: 520 * q, fd: .02, q: .9 });
        thump(b, { t, v: 1.7 * v, d: .027, f0: 205 * q, f1: 64, fd: .013 });
        ring(b, { t: t + .03, v: .1, f: R(1750, 2050), L: BRASS, d: .09 });
      }
      drive(b, 3.2);
      echo(b, [[.11, .2, .2], [.25, .11, .12]]);
    },
  ],
  thorn: [ // a branch that was bent, and lets go
    .4, 5, .08,
    b => { thump(b, { v: 1, a: .001, d: .022, f0: R(300, 360), f1: 130, fd: .02 }); hiss(b, { v: 1, a: .004, d: .04, type: 'bp', f0: 2100, f1: 700, fd: .06, q: 1.1 }); thump(b, { t: .03, v: .4, d: .05, f0: 150, f1: 95 }); },
  ],
  bees: [ // a nest wakes up and leaves
    .8, 4, .05,
    b => { for (const [f, v] of [[R(205, 225), .6], [R(238, 262), .5]]) chirp(b, { v, a: .13, hold: .1, d: .1, f0: f * 1.12, f1: f, fd: .25, h: 7, soft: 1.1, det: .013 }); hiss(b, { v: .35, a: .12, d: .16, type: 'bp', f0: 2600, f1: 1800, q: .8 }); },
  ],
  howl: [ // too high for most, and it still hurts
    .6, 5, .085,
    b => {
      const q = R(.92, 1.1);
      chirp(b, { v: 1, a: .012, hold: .04, d: .07, f0: 3300 * q, f1: 1250 * q, fd: .11, h: 3, soft: 1.6, det: .021 });
      hiss(b, { v: .6, a: .012, d: .08, type: 'bp', f0: 3000, f1: 1200, fd: .1, q: 1.4 });
      echo(b, [[.08, .24, .3], [.17, .12, .2]]);
    },
  ],
  dust: [ // a wingbeat full of powder
    .6, 4, .05, b => { hiss(b, { v: 1, a: .07, d: .11, type: 'bp', f0: 1500, f1: 480, fd: .18, q: .6 }); shards(b, 3, .05, .25, .05); },
  ],
  broadside: [.45, 5, .1, b => { gun(b, .22); echo(b, [[.09, .3]]); }],
  cannon: [
    1.1, 4, .24,
    b => {
      gun(b, .5);
      drive(b, 1.8);
      echo(b, [[.13, .3], [.29, .18, .12]]);
      ring(b, { t: .16, v: .13, f: R(210, 250), d: .8 });
    },
  ],
  shell: [
    2.7, 3, .52,
    b => {
      gun(b, 1);
      hiss(b, { v: .9, d: .3, f0: 900, f1: 120, fd: .3 });
      drive(b, 3);
      echo(b, [[.17, .38], [.36, .27, .14], [.64, .2, .08], [1.05, .12, .06]]);
      ring(b, { t: .24, v: .2, f: R(120, 135), d: 1.6 });
      ring(b, { t: .52, v: .26, f: R(180, 200), d: 1 });
      hiss(b, { t: .55, v: .07, a: .05, d: .2, type: 'hp', f0: 2600 });
    },
  ],
  impact: [
    2.7, 3, .6,
    b => {
      blast(b, 1);
      drive(b, 3.2);
      rubble(b, 46, .12, 1.7, .2, 700);
      hiss(b, { t: .05, v: .3, a: .08, d: .5, f0: 420, f1: 90, fd: .5, am: .6, amf: 16 });
      echo(b, [[.21, .3, .12], [.5, .2, .07]]);
    },
  ],
  pop: [
    .9, 4, .2,
    b => {
      blast(b, 0);
      drive(b, 2);
      rubble(b, 9, .05, .4, .14);
    },
  ],
  flame: [
    1.5, 4, .13,
    b => {
      hiss(b, { v: 1.1, a: .16, d: .3, f0: 620, f1: 480, am: .75, amf: 38 });
      hiss(b, { v: .8, a: .14, d: .28, type: 'bp', f0: 1500, f1: 1100, q: .5, am: .8, amf: 55 });
      hiss(b, { v: .7, a: .12, d: .3, type: 'bp', f0: 190, f1: 150, q: 1.2, am: .6, amf: 24 });
    },
  ],
  ignite: [
    .8, 3, .17,
    b => {
      hiss(b, { v: 1, d: .006, type: 'bp', f0: 2600 });
      hiss(b, { t: .03, v: 1.6, a: .03, d: .1, f0: 300, f1: 1300, fd: .08, am: .4, amf: 40 });
      thump(b, { t: .03, v: .7, a: .02, d: .07, f0: 90, f1: 130 });
    },
  ],
  steam: [
    1.2, 3, .13,
    b => {
      hiss(b, { v: .8, a: .02, d: .25, type: 'bp', f0: 4200, f1: 1900, fd: .5, q: .5, am: .3 });
      ring(b, { v: .3, f: 420, d: .6 });
      thump(b, { v: .4, d: .05, f0: 160, f1: 80 });
    },
  ],
  harpoon: [
    .8, 4, .16,
    b => {
      gun(b, .15);
      hiss(b, { t: .01, v: .5, a: .02, d: .07, type: 'bp', f0: 1200, f1: 3200, fd: .08 });
      many(9, .05, .4, (t, l) => ring(b, { t, v: .11 * l, f: R(1100, 1900), d: .3 }));
    },
  ],
  pierce: [
    .5, 4, .15,
    b => {
      ring(b, { v: .6, f: R(260, 330), d: .7 });
      thump(b, { v: .9, d: .05, f0: 210, f1: 80 });
      hiss(b, { v: .8, d: .015, type: 'bp', f0: 1800 });
      drive(b, 1.6);
    },
  ],
  clang: [
    .45, 5, .1,
    b => {
      ring(b, { v: .55, f: R(210, 340), d: .6 });
      hiss(b, { v: .8, d: .01, type: 'bp', f0: 1500, q: 1 });
      thump(b, { v: .9, d: .045, f0: 190, f1: 75 });
    },
  ],
  siege: [
    2, 2, .22,
    b => {
      hiss(b, { v: .35, a: .1, d: .35, type: 'bp', f0: 1500, f1: 2600, fd: .5, q: .6, am: .4 });
      for (const [t, f, v] of [[.38, 150, .8], [.46, 170, .5], [.84, 105, 1.1], [1.36, 190, 1]]) {
        ring(b, { t, v: v * .5, f, d: 1.1 });
        thump(b, { t, v, d: .08, f0: 130, f1: 48 });
        hiss(b, { t, v: v * .7, d: .02, f0: 2400, f1: 500 });
      }
      many(16, .9, 1.3, t => ring(b, { t, v: .06, f: 620, d: .25 }));
      drive(b, 1.5);
    },
  ],
  die: [
    .8, 5, .12,
    b => {
      thump(b, { v: 1, d: .07, f0: 150, f1: 60 });
      hiss(b, { v: .8, d: .05, f0: 1400, f1: 300 });
      scrap(b, 5, .06, .4, .16);
      hiss(b, { t: .04, v: .2, a: .03, d: .1, type: 'bp', f0: 3200, f1: 1800, q: .6 });
    },
  ],
  boom: [
    3.2, 3, .5,
    b => {
      blast(b, .9);
      blast(b.subarray(Math.round(.13 * RATE)), .4);
      drive(b, 2.6);
      rubble(b, 40, .2, 2, .18, 600);
      scrap(b, 18, .25, 2.1, .13);
      echo(b, [[.26, .28, .1], [.6, .18, .07]]);
    },
  ],
  crash: [
    3.2, 2, .55,
    b => {
      blast(b, 1);
      drive(b, 3);
      scrap(b, 30, .1, 2.2, .2);
      for (const t of [.35, .62]) { ring(b, { t, v: .4, f: R(90, 130), d: 2.4 }); thump(b, { t, v: .8, d: .12, f0: 110, f1: 40 }); }
      rubble(b, 26, .3, 2.2, .16);
    },
  ],
  boiler: [
    3, 2, .58,
    b => {
      blast(b, .9);
      drive(b, 3);
      ring(b, { v: .7, f: 170, d: 3 });
      hiss(b, { t: .06, v: .8, a: .05, d: .5, type: 'bp', f0: 3400, f1: 900, fd: .7, q: .5, am: .3 });
      scrap(b, 20, .3, 2, .17);
      echo(b, [[.24, .25, .12]]);
    },
  ],
  bombs: [
    3, 1, .4,
    b => {
      for (let i = 0; i < 6; i++) blast(b.subarray(Math.round((.05 + i * .27 + R(0, .06)) * RATE)), R(.1, .5));
      drive(b, 2);
      rubble(b, 40, .3, 2.6, .14);
    },
  ],
  // ---- Mutants: wet, soft, bone ----
  claw: [
    .3, 6, .06,
    b => {
      hiss(b, { v: .7, a: .018, d: .03, type: 'bp', f0: 900, f1: 2400, fd: .03, q: 1.2 });
      hiss(b, { t: .03, v: .9, d: .02, f0: 1500, f1: 300 });
      thump(b, { t: .03, v: .5, d: .03, f0: 170, f1: 90 });
    },
  ],
  melee: [.3, 4, .06, b => { thump(b, { v: .8, d: .04, f0: 170, f1: 80 }); hiss(b, { v: .8, d: .02, f0: 1700, f1: 400 }); }],
  smash: [
    1.4, 4, .32,
    b => {
      thump(b, { v: 1, d: .15, f0: 170, f1: 52, fd: .05 });
      hiss(b, { v: 2.2, d: .09, f0: 2400, f1: 320 });
      drive(b, 2.4);
      many(4, .01, .09, (t, l) => hiss(b, { t, v: .7 * l, d: .008, type: 'bp', f0: R(900, 2200), q: 2 }));
      rubble(b, 16, .08, .8, .15, 600);
    },
  ],
  acid: [
    .5, 5, .1,
    b => {
      hiss(b, { v: 1, a: .02, d: .045, type: 'bp', f0: 450, f1: 1500, fd: .06, q: 2.2 });
      thump(b, { v: .6, a: .008, d: .04, f0: 150, f1: 260, fd: .04 });
      drops(b, 5, .03, .2, .3);
    },
  ],
  sizzle: [
    .9, 4, .07,
    b => {
      hiss(b, { v: .8, d: .03, f0: 1300, f1: 400 });
      drops(b, 8, 0, .3, .3);
      hiss(b, { t: .02, v: .28, a: .02, d: .2, type: 'hp', f0: 3600, am: .9, amf: 90 });
    },
  ],
  spore: [ // something ripe opens: a soft plop and a breath
    .7, 4, .09,
    b => { thump(b, { v: 1, a: .004, d: .035, f0: R(190, 240), f1: R(420, 520), fd: .03 }); hiss(b, { t: .02, v: .5, a: .04, d: .13, type: 'bp', f0: R(1100, 1500), f1: 500, fd: .2, q: .8 }); },
  ],
  gore: [
    .35, 6, .1,
    b => {
      thump(b, { v: 1, d: .04, f0: 150, f1: 65 });
      hiss(b, { v: 1.2, d: .03, f0: 1300, f1: 250, q: 1.4 });
      drops(b, 5, .01, .13, .28);
    },
  ],
  squish: [
    .7, 6, .13,
    b => {
      many(5, 0, .08, (t, l) => hiss(b, { t, v: .8 * l, d: .009, type: 'bp', f0: R(800, 2000), q: 2.5 }));
      hiss(b, { v: 1.2, d: .07, f0: 1200, f1: 220, q: 1.5 });
      thump(b, { v: .8, d: .06, f0: 140, f1: 60 });
      drops(b, 12, .03, .4, .3);
    },
  ],
  burst: [
    1.2, 3, .28,
    b => {
      thump(b, { v: 1.4, d: .12, f0: 200, f1: 48 });
      hiss(b, { v: 1.8, d: .1, f0: 2600, f1: 260, q: 1.2 });
      drive(b, 2);
      drops(b, 26, .03, .8, .3);
      many(16, .1, .8, (t, l) => hiss(b, { t, v: .35 * l, d: .02, f0: 1400, f1: 500 }));
    },
  ],
  thud: [
    1.8, 3, .42,
    b => {
      thump(b, { v: 1, d: .2, f0: 140, f1: 50, fd: .06 });
      hiss(b, { v: 2.2, d: .14, f0: 1500, f1: 260, q: 1.2 });
      drive(b, 2.6);
      many(8, .02, .3, (t, l) => hiss(b, { t, v: .6 * l, d: .012, type: 'bp', f0: R(500, 1500), q: 2.5 }));
      drops(b, 18, .1, 1, .2);
    },
  ],
  // ---- Robots: current, steel, glass ----
  blade: [
    .6, 5, .11,
    b => {
      hiss(b, { v: .7, a: .03, d: .035, type: 'bp', f0: 700, f1: 2600, fd: .05, q: 1 });
      ring(b, { t: .04, v: .3, f: R(820, 980), L: GLASS, d: .9 });
      thump(b, { t: .04, v: .8, d: .04, f0: 190, f1: 80 });
      hiss(b, { t: .04, v: .6, d: .012, type: 'bp', f0: 2600 });
    },
  ],
  bolt: [
    .5, 5, .11,
    b => {
      volt(b, { v: .8, d: .06, f0: 620, f1: 130, fd: .035, i0: 5 });
      hiss(b, { v: .5, d: .018, type: 'bp', f0: 2400, f1: 900 });
      thump(b, { v: .7, d: .05, f0: 180, f1: 70 });
    },
  ],
  zap: [
    .45, 4, .08,
    b => {
      volt(b, { v: .6, d: .05, f0: 260, f1: 90, fd: .03, r: 2.3, i0: 6 });
      many(7, 0, .15, (t, l) => hiss(b, { t, v: .7 * l, d: .004, type: 'hp', f0: 2600 }));
    },
  ],
  beam: [ // the ray of a Tripod: stands in the air for a moment and sings
    .7, 5, .1,
    b => {
      const q = R(.95, 1.05);
      hiss(b, { v: .4, d: .004, type: 'hp', f0: 2600 });
      chirp(b, { v: .7, a: .006, hold: .12, d: .07, f0: 980 * q, f1: 440 * q, fd: .03, h: 6, soft: 1.1, det: .011 });
      chirp(b, { v: .7, a: .006, hold: .12, d: .09, f0: 330, f1: 110 * q, fd: .02, h: 6, soft: .9, det: .007 });
      hiss(b, { v: .5, a: .01, d: .11, type: 'bp', f0: 2600, f1: 1500, q: 1.4 });
      thump(b, { v: .5, d: .05, f0: 190, f1: 80 });
      drive(b, 1.5);
      echo(b, [[.08, .18, .25]]);
    },
  ],

  sweep: [ // a great beam goes on: it draws breath, then it is there
    1.7, 3, .24,
    b => {
      chirp(b, { v: .45, a: .2, d: .02, f0: 90, f1: 1300, fd: .3, h: 4, soft: 1.4 });
      hiss(b, { v: .4, a: .2, d: .02, type: 'bp', f0: 700, f1: 5200, fd: .3, q: 1.6 });
      hiss(b, { t: .2, v: 1.5, d: .09, f0: 5600, f1: 600, fd: .07 });
      thump(b, { t: .2, v: 1.3, d: .16, f0: 200, f1: 48 });
      chirp(b, { t: .2, v: 1, a: .004, hold: .3, d: .22, f0: 900, f1: 110, fd: .05, h: 9, soft: .85, det: .012 });
      hiss(b, { t: .2, v: .6, a: .02, d: .32, type: 'bp', f0: 1900, f1: 1100, q: .9, am: .2, amf: 60 });
      drive(b, 1.8);
      echo(b, [[.13, .2, .2]]);
    },
  ],

  ray: [
    1.6, 3, .3,
    b => {
      hiss(b, { v: 1, d: .01, type: 'hp', f0: 1500 });
      thump(b, { v: 1.3, d: .16, f0: 190, f1: 42 });
      volt(b, { v: .9, d: .25, f0: 240, f1: 78, fd: .12, r: 1.51, i0: 5, i1: 1 });
      hiss(b, { v: .7, a: .01, d: .2, type: 'bp', f0: 2600, f1: 600, fd: .2, am: .6, amf: 70 });
      drive(b, 2.2);
      echo(b, [[.19, .25, .15]]);
    },
  ],
  // a transformer that wakes up: the hum climbs, and something begins to sing in it
  charge: [
    1.3, 2, .13,
    b => {
      volt(b, { v: .9, a: 1, d: .06, f0: 62, f1: 190, fd: .8, r: 1.5, i0: 1, i1: 4 });
      volt(b, { v: .5, a: 1.05, d: .05, f0: 420, f1: 1500, fd: .9, r: 2.01, i0: .4, i1: 2 });
      hiss(b, { v: .5, a: 1.05, d: .05, type: 'bp', f0: 600, f1: 4200, fd: .9, q: 1.4, am: .6, amf: 60 });
    },
  ],
  verdict: [
    2, 2, .36,
    b => {
      hiss(b, { v: 1.2, d: .012, type: 'hp', f0: 1200 });
      thump(b, { v: 1.7, d: .3, f0: 170, f1: 34 });
      volt(b, { v: 1, a: .004, d: .4, f0: 520, f1: 92, fd: .16, r: 1.51, i0: 7, i1: 2 });
      hiss(b, { v: .8, a: .01, d: .35, type: 'bp', f0: 3200, f1: 420, fd: .3, am: .7, amf: 55 });
      drive(b, 2.4);
      echo(b, [[.21, .3, .15], [.43, .16, .2]]);
    },
  ],
  shield: [
    .45, 5, .08,
    b => {
      volt(b, { v: .8, a: .002, d: .07, f0: 340, f1: 190, fd: .05, r: 1.5, i0: 1.6, i1: .2 });
      hiss(b, { v: .35, d: .03, type: 'bp', f0: 3000, f1: 1600, am: .7, amf: 90 });
    },
  ],
  glass: [
    .4, 5, .09,
    b => {
      ring(b, { v: .45, f: R(480, 700), L: GLASS, d: .7 });
      thump(b, { v: .8, d: .04, f0: 180, f1: 80 });
      hiss(b, { v: .7, d: .01, type: 'bp', f0: 2200 });
    },
  ],
  shatter: [
    1, 5, .13,
    b => {
      thump(b, { v: .9, d: .06, f0: 170, f1: 60 });
      hiss(b, { v: .8, d: .02, type: 'bp', f0: 2600, f1: 1400 });
      shards(b, 16, .005, .55, .17);
      volt(b, { v: .35, d: .12, f0: 420, f1: 60, fd: .12, r: 1.41, i0: 2 });
    },
  ],
  collapse: [
    3, 2, .45,
    b => {
      blast(b, .6);
      drive(b, 2.2);
      shards(b, 46, .05, 1.9, .16);
      volt(b, { v: .7, d: .5, f0: 300, f1: 30, fd: .5, r: 1.41, i0: 3 });
      rubble(b, 26, .15, 1.8, .15, 800);
    },
  ],
  storm: [
    4.3, 1, .26,
    b => {
      hiss(b, { v: .7, a: .3, d: 1.4, f0: 260, f1: 160, am: .7, amf: 9 });
      for (let i = 0; i < 9; i++) {
        const t = i * .43 + R(0, .15), v = R(.5, 1);
        hiss(b, { t, v: 1.2 * v, d: .012, type: 'hp', f0: 1200 });
        hiss(b, { t: t + .01, v: 1.2 * v, d: .1, f0: 3200, f1: 250, am: .9, amf: 70 });
        thump(b, { t, v: .7 * v, d: .1, f0: 120, f1: 45 });
      }
      drive(b, 1.6);
    },
  ],
  // ---- any ability without a sound of its own ----
  cast_s: [.9, 2, .13, b => S.steam[3](b)],
  cast_m: [
    1, 2, .13,
    b => {
      hiss(b, { v: 1, a: .1, d: .14, type: 'bp', f0: 330, f1: 620, fd: .2, q: 3, am: .5, amf: 26 });
      thump(b, { v: .5, a: .05, d: .15, f0: 85, f1: 60 });
      drops(b, 9, .1, .6, .2);
    },
  ],
  cast_r: [
    1.1, 2, .12,
    b => {
      volt(b, { v: .5, a: .12, d: .16, f0: 110, f1: 220, fd: .2, r: 1.5, i0: .5, i1: 2 });
      ring(b, { t: .1, v: .2, f: 660, L: BRASS, d: .7 });
      hiss(b, { v: .3, a: .12, d: .1, type: 'bp', f0: 900, f1: 2600 });
    },
  ],
  // ---- interface: small mechanical noises, quiet and dry ----
  click: [ // a fingertip on a wooden key: one soft knock and nothing after it
    .16, 1, .036,
    b => { thump(b, { v: 1, a: .0015, d: .016, f0: 720, f1: 430, fd: .012 }); thump(b, { v: .4, a: .001, d: .009, f0: 1750, f1: 1300, fd: .01 }); thump(b, { v: .5, d: .022, f0: 210, f1: 150 }); },
  ],
  order: [ // understood: two short notes, the second a little higher
    .3, 1, .036,
    b => { for (const [t, f, v] of [[0, 392, .8], [.062, 587, 1]]) { thump(b, { t, v, a: .003, d: .034, f0: f * 1.06, f1: f, fd: .01 }); thump(b, { t, v: v * .25, a: .002, d: .018, f0: f * 3, f1: f * 3 }); } },
  ],
  err: [
    .35, 1, .06,
    b => { for (const t of [0, .1]) { thump(b, { t, v: 1, d: .035, f0: 170, f1: 105 }); ring(b, { t, v: .2, f: 230, d: .4 }); } },
  ],
  built: [
    1.4, 1, .09,
    b => {
      ring(b, { v: .6, f: 392, L: BRASS, d: 1 });
      ring(b, { t: .16, v: .7, f: 587, L: BRASS, d: 1.2 });
      hiss(b, { v: .5, d: .008, type: 'bp', f0: 2000 });
      thump(b, { v: .5, d: .04, f0: 180, f1: 90 });
    },
  ],
  alarm: [
    1.5, 1, .11,
    b => {
      for (const t of [0, .5]) {
        volt(b, { t, v: .7, a: .05, d: .13, f0: 196, f1: 185, fd: .3, r: 1, i0: 1, i1: 2.4 });
        volt(b, { t, v: .4, a: .05, d: .13, f0: 294, f1: 277, fd: .3, r: 1, i0: 1, i1: 2 });
      }
      echo(b, [[.12, .3, .2]]);
    },
  ],
  radio: [ // somebody presses the key of a radio
    .32, 1, .045, b => { hiss(b, { v: .5, a: .004, d: .035, type: 'bp', f0: 1500, q: 1.2 }); thump(b, { v: .7, a: .004, d: .05, f0: 880, f1: 870 }); thump(b, { t: .09, v: .6, a: .004, d: .05, f0: 1175, f1: 1165 }); },
  ],
  objective: [
    3, 1, .1,
    b => {
      ring(b, { v: .8, f: 196, L: BRASS, d: 2.4 });
      ring(b, { t: .3, v: .6, f: 294, L: BRASS, d: 2 });
      ring(b, { t: .6, v: .6, f: 392, L: BRASS, d: 2 });
    },
  ],
  sel_s: [ // a boot on gravel, and a strap
    .4, 1, .045, b => { thump(b, { v: 1, a: .003, d: .03, f0: 170, f1: 95 }); hiss(b, { v: .7, a: .006, d: .035, type: 'bp', f0: 1300, f1: 700, q: .8 }); ring(b, { t: .07, v: .12, f: 1480, L: BRASS, d: .22 }); },
  ],
  sel_m: [ // a short breath through a large nose
    .5, 1, .05, b => { hiss(b, { v: 1, a: .06, d: .07, type: 'bp', f0: 300, f1: 210, fd: .15, q: 2 }); thump(b, { v: .6, a: .05, d: .08, f0: 105, f1: 72, fd: .12 }); },
  ],
  sel_e: [.6, 1, .04, b => { ring(b, { v: .5, f: 880, L: GLASS, d: 1.2 }); ring(b, { t: .07, v: .5, f: 1318, L: GLASS, d: 1.4 }); }],
  cast_e: [
    1, 2, .12,
    b => {
      ring(b, { v: .4, f: 660, L: GLASS, d: 1.6 });
      hiss(b, { v: .8, a: .15, d: .2, type: 'bp', f0: 900, f1: 3200, fd: .3, q: 2 });
      volt(b, { v: .3, a: .1, d: .2, f0: 220, f1: 440, fd: .2, r: 2, i0: .8, i1: .3 });
    },
  ],
  lance: [
    3.4, 1, .4,
    b => {
      volt(b, { v: .5, a: 1.2, d: .4, f0: 90, f1: 260, fd: 1.2, r: 1.5, i0: 1, i1: 3 });
      hiss(b, { t: 1.4, v: 2, a: .02, d: .7, f0: 4200, f1: 500, fd: .8 });
      thump(b, { t: 1.4, v: 1, d: .7, f0: 90, f1: 38 });
      hiss(b, { t: 1.4, v: .8, a: .05, d: .9, type: 'bp', f0: 1800, f1: 900, q: 1, am: .7, amf: 60 });
    },
  ],
  sel_r: [
    .3, 1, .04,
    b => {
      volt(b, { v: .5, d: .05, f0: 880, f1: 860, r: 2, i0: .6, i1: .2 });
      volt(b, { t: .08, v: .5, d: .07, f0: 1320, f1: 1310, r: 2, i0: .6, i1: .2 });
    },
  ],
  saw: [
    .4, 4, .09,
    b => {
      ring(b, { v: .4, f: R(500, 700), d: .5 });
      hiss(b, { v: 1, a: .01, d: .09, type: 'bp', f0: R(1500, 2100), f1: 900, fd: .1, q: 2, am: .8, amf: 75 });
      volt(b, { v: .4, a: .01, d: .1, f0: 120, f1: 95, r: 1.02, i0: 3, i1: 2 });
    },
  ],
  laser: [ // the rifle of an Automaton: short, dry, with weight behind it
    .42, 6, .08,
    b => {
      const q = R(.92, 1.08);
      hiss(b, { v: .5, d: .003, type: 'hp', f0: 3000 });
      chirp(b, { v: 1, d: .05, f0: 2500 * q, f1: 310 * q, fd: .026, h: 5, soft: 1.1 });
      chirp(b, { v: .5, d: .08, f0: 1250 * q, f1: 155 * q, fd: .038, h: 3 });
      hiss(b, { v: .5, d: .035, type: 'bp', f0: 3800, f1: 900, fd: .04, q: 2.2 });
      thump(b, { v: .8, d: .045, f0: 240, f1: 80, fd: .02 });
      drive(b, 1.5);
      echo(b, [[.07, .2, .3], [.15, .09, .2]]);
    },
  ],
  ebeam: [ // the side guns of a warship: clean, bright, and with a lot of room around them
    .6, 6, .075,
    b => {
      const q = R(.94, 1.06);
      hiss(b, { v: .3, d: .003, type: 'hp', f0: 4200 });
      chirp(b, { v: .8, a: .003, hold: .025, d: .06, f0: 1650 * q, f1: 620 * q, fd: .045, h: 4, soft: 1.5, det: .004 });
      chirp(b, { v: .6, a: .003, hold: .03, d: .1, f0: 820 * q, f1: 310 * q, fd: .05, h: 3, soft: 1.3, det: .008 });
      ring(b, { v: .1, f: 1240 * q, L: GLASS, d: .8 });
      thump(b, { v: .6, d: .05, f0: 210, f1: 85 });
      echo(b, [[.09, .24, .22], [.19, .12, .15]]);
    },
  ],

  rocket: [
    1.1, 4, .16,
    b => {
      thump(b, { v: .7, d: .07, f0: 170, f1: 70 });
      hiss(b, { v: 1.3, a: .012, d: .16, type: 'bp', f0: 900, f1: 2600, fd: .25, q: .8, am: .35, amf: 60 });
      hiss(b, { t: .03, v: .7, a: .05, d: .28, type: 'hp', f0: 2400, am: .4, amf: 50 });
    },
  ],
  glob: [
    .8, 3, .13,
    b => {
      hiss(b, { v: 1, a: .03, d: .1, type: 'bp', f0: 300, f1: 700, fd: .1, q: 2, am: .5, amf: 22 });
      thump(b, { v: .8, a: .01, d: .12, f0: 90, f1: 150, fd: .06 });
      drops(b, 9, .05, .45, .4);
    },
  ],
  splash: [
    1.2, 3, .2,
    b => {
      hiss(b, { v: 1.6, a: .004, d: .12, f0: 2600, f1: 300, fd: .1 });
      thump(b, { v: .8, d: .14, f0: 150, f1: 60 });
      drops(b, 22, .04, .8, .5);
      hiss(b, { t: .1, v: .5, a: .05, d: .3, type: 'hp', f0: 3500, am: .7, amf: 40 });
    },
  ],
  // ---- the newer weapons ----
  scatter: [ // a barrel full of nails: one flat clap, and iron that rattles away
    1.1, 4, .2,
    b => {
      hiss(b, { v: 1.8, d: .03, f0: 5200, f1: 700, q: 1 });
      thump(b, { v: 1.4, d: .09, f0: 210, f1: 55 });
      drive(b, 2.4);
      rubble(b, 14, .03, .45, .16, 2400);
      echo(b, [[.13, .22, .2]]);
    },
  ],
  gatling: [
    .28, 6, .1,
    b => {
      hiss(b, { v: 1, d: .008, type: 'bp', f0: R(2100, 2900), f1: 900, q: .9 });
      thump(b, { v: .9, d: .03, f0: 230, f1: 90 });
      ring(b, { t: .01, v: .12, f: R(900, 1300), L: GLASS, d: .25 });
      drive(b, 1.7);
    },
  ],
  slug: [ // the autocannon: heavy, short, with a breech that slams
    .7, 5, .17,
    b => {
      thump(b, { v: 1.5, d: .08, f0: 190, f1: 48 });
      hiss(b, { v: 1.3, d: .03, f0: 3200, f1: 420, q: 1.1 });
      drive(b, 2.3);
      ring(b, { t: .09, v: .2, f: R(300, 380), L: GLASS, d: .2 });
    },
  ],
  pulse: [ // one shot of the laser gatling: a knuckle of light
    .26, 7, .085,
    b => {
      const q = R(.94, 1.06);
      chirp(b, { v: 1, d: .026, f0: 1900 * q, f1: 250 * q, fd: .013, h: 6, soft: .9 });
      hiss(b, { v: .6, d: .005, type: 'bp', f0: 3200, q: 1 });
      thump(b, { v: .9, d: .03, f0: 260, f1: 85, fd: .012 });
      drive(b, 1.7);
    },
  ],

  arc: [
    .6, 5, .11,
    b => {
      volt(b, { v: .7, d: .09, f0: 180, f1: 90, fd: .05, r: 2.3, i0: 7, i1: 2 });
      many(12, 0, .28, (t, l) => hiss(b, { t, v: .9 * l, d: .004, type: 'hp', f0: 2800 }));
      thump(b, { v: .6, d: .04, f0: 170, f1: 70 });
    },
  ],
  cryo: [
    .9, 4, .09,
    b => {
      hiss(b, { v: 1, a: .03, d: .16, type: 'hp', f0: 3800, f1: 2200, fd: .2, am: .4, amf: 40 });
      shards(b, 9, .08, .5, .12);
    },
  ],
  torch: [ // the beam of the Tetrapod while it burns. One starts in the middle of the other, so together they are one steady hum
    1, 3, .1,
    b => {
      chirp(b, { v: .8, a: .001, hold: 1, f0: 110, f1: 110, h: 9, soft: .9, det: .009 });
      chirp(b, { v: .35, a: .001, hold: 1, f0: 330, f1: 330, h: 5, soft: 1.1, det: .013 });
      hiss(b, { v: .55, d: 3, type: 'bp', f0: 1500, f1: 1500, q: .9, am: .2, amf: 42 });
      hiss(b, { v: .5, d: 3, f0: 320 });
      drive(b, 1.4);
      for (let i = 0; i < b.length; i++) b[i] *= sin(Math.PI * i / b.length) ** 2;
    },
  ],
  // ---- buildings that arrive, take off, and are being put together ----
  fall: [ // out of orbit: first a whistle, then the sky tears open
    1.75, 2, .26,
    b => {
      hiss(b, { v: .9, a: 1.42, d: .04, type: 'bp', f0: 3000, f1: 480, fd: .8, q: 1.2, am: .3, amf: 40 });
      hiss(b, { v: 1.3, a: 1.46, d: .04, f0: 160, f1: 1100, fd: 1.5, am: .3, amf: 22 });
      chirp(b, { v: .3, a: 1.3, d: .05, f0: 1700, f1: 380, fd: .75, h: 2, soft: 1.6, det: .01 });
    },
  ],
  slam: [ // it is down. The ground answers, and then the plates fold out one by one
    3.6, 2, .62,
    b => {
      blast(b, 1);
      thump(b, { v: 1.5, d: .4, f0: 120, f1: 30, fd: .08 });
      drive(b, 3);
      ring(b, { t: .02, v: .5, f: 74, d: 5 });
      rubble(b, 40, .12, 1.6, .18, 650);
      for (const [t, f] of [[.62, 150], [.84, 170], [1.06, 140], [1.28, 185]]) {
        ring(b, { t, v: .34, f, d: 1.3 });
        thump(b, { t, v: .8, d: .07, f0: 140, f1: 52 });
        hiss(b, { t: t - .12, v: .22, a: .1, d: .05, type: 'bp', f0: 1600, f1: 3200, q: 1.2 });
      }
      volt(b, { t: .45, v: .22, a: .5, d: .3, f0: 90, f1: 210, fd: .6, r: 2.01, i0: 1, i1: 2 });
      echo(b, [[.24, .25, .1], [.55, .14, .07]]);
    },
  ],
  haul: [ // a ship comes in, hangs on its engines, and lets something down
    4.8, 1, .19,
    b => {
      hiss(b, { v: 1.1, a: 2, d: .8, type: 'bp', f0: 260, f1: 1000, fd: 1.6, q: .7 });
      hiss(b, { v: .8, a: 1.9, d: 1, f0: 140, f1: 300, fd: 2 });
      chirp(b, { v: .4, a: 1.9, hold: 1.4, d: .35, f0: 58, f1: 92, fd: 1.5, h: 6, soft: 1, det: .01 });
      chirp(b, { t: 2.1, v: .2, a: .25, hold: 1.5, d: .25, f0: 392, f1: 294, fd: 1.4, h: 3, soft: 1.5, det: .006 });
    },
  ],
  setdown: [ // dampers, a hiss, two notes that say: all is well; and the engines go away
    3.2, 2, .26,
    b => {
      thump(b, { v: 1.2, d: .17, f0: 115, f1: 40 });
      ring(b, { v: .2, f: 128, d: 1.4 });
      hiss(b, { t: .03, v: .8, a: .03, d: .22, type: 'bp', f0: 3600, f1: 1500, fd: .4, q: .5 });
      ring(b, { t: .42, v: .3, f: 587, L: BRASS, d: .9 });
      ring(b, { t: .57, v: .3, f: 880, L: BRASS, d: 1.1 });
      hiss(b, { t: .5, v: .8, a: .7, d: .5, type: 'bp', f0: 800, f1: 260, fd: 1, q: .8 });
    },
  ],
  liftoff: [
    3, 1, .26,
    b => {
      thump(b, { v: .8, d: .1, f0: 130, f1: 55 });
      ring(b, { v: .2, f: 150, d: 1 });
      hiss(b, { v: 1.2, a: .9, d: .6, f0: 240, f1: 1300, fd: 1.2 });
      hiss(b, { v: .7, a: .8, d: .7, type: 'bp', f0: 900, f1: 2200, fd: 1, q: .7 });
      chirp(b, { v: .45, a: .8, hold: .3, d: .5, f0: 48, f1: 124, fd: .9, h: 6, soft: 1, det: .01 });
    },
  ],
  podland: [ // small jets, a soft step, a hatch
    1.3, 4, .13,
    b => {
      hiss(b, { v: .9, a: .05, d: .13, type: 'bp', f0: 1700, f1: 600, fd: .2, q: .6, am: .2 });
      thump(b, { t: .1, v: 1, d: .08, f0: 130, f1: 52 });
      hiss(b, { t: .3, v: .5, a: .02, d: .12, type: 'hp', f0: 3600 });
      ring(b, { t: .42, v: .22, f: 340, d: .5 });
    },
  ],
  hammer: [.5, 5, .05, b => { ring(b, { v: .6, f: R(520, 760), d: .7 }); thump(b, { v: .8, d: .03, f0: 230, f1: 110 }); hiss(b, { v: .7, d: .006, type: 'bp', f0: 2200 }); if (rnd() < .5) thump(b, { t: .16, v: .4, d: .03, f0: 210, f1: 110 }); }],
  weld: [ // a flame that bites into steel, and two sparks
    .8, 4, .045,
    b => { hiss(b, { v: 1, a: .05, d: .16, type: 'bp', f0: 2600, f1: 1700, fd: .3, q: .7 }); hiss(b, { v: .6, a: .05, d: .16, f0: 420 }); for (const t of [R(.05, .15), R(.2, .35)]) ring(b, { t, v: .12, f: R(1500, 2400), L: GLASS, d: .3 }); },
  ],
  unfold: [ // a servo turns something heavy, air escapes, and it falls into its lock
    1.5, 4, .06,
    b => {
      const f = R(96, 132), t = R(.6, .8);
      chirp(b, { v: .5, a: .12, hold: t - .25, d: .08, f0: f, f1: f * 1.6, fd: .5, h: 5, soft: 1.2, det: .008 });
      hiss(b, { v: .5, a: .1, d: .3, type: 'bp', f0: 900, f1: 1700, fd: .5, q: 1.6 });
      thump(b, { t, v: 1, d: .05, f0: 190, f1: 70 });
      ring(b, { t, v: .22, f: R(300, 380), d: .5 });
      hiss(b, { t: t + .04, v: .5, a: .01, d: .14, type: 'hp', f0: 3200 });
    },
  ],
  grow: [ // wood that stretches slowly, and a leaf that comes open
    1.1, 5, .045,
    b => {
      hiss(b, { v: 1, a: .25, d: .2, type: 'bp', f0: R(240, 330), f1: R(380, 520), fd: .3, q: 3 });
      thump(b, { t: R(.3, .5), v: .5, a: .004, d: .03, f0: R(200, 260), f1: R(420, 520), fd: .03 });
      hiss(b, { t: R(.45, .6), v: .3, a: .04, d: .08, type: 'hp', f0: 3000 });
    },
  ],

  eat: [
    .5, 4, .06,
    b => {
      rubble(b, 6, 0, .3, .45, 1500);
      hiss(b, { v: .8, a: .02, d: .12, type: 'bp', f0: 900, f1: 500, fd: .15, q: 1.2 });
    },
  ],
};
// Weapons that share a sound with another one
export const ALIAS = { plasma: 'bolt', rail: 'ray', nova: 'ray', lash: 'claw', mind: 'spore', torpedo: 'rocket', resin: 'glob' };
export const NAMES = Object.keys(S), variants = n => S[n][1];
// How loud a listener finds it: the strongest 60 ms, without the lowest bass
export function loudness(b) {
  let y = 0, x0 = 0, e = 0, m = 0;
  const w = Math.round(RATE * .06), q = new Float32Array(b.length);
  for (let i = 0; i < b.length; i++) {
    y = .983 * (y + b[i] - x0);
    x0 = b[i];
    q[i] = y * y;
    e += q[i] - (i >= w ? q[i - w] : 0);
    if (e > m) m = e;
  }
  return Math.sqrt(m / w);
}
export function make(name, i = 0) {
  const [len, , level, f] = S[name];
  s0 = i * 7919 + 17 + [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  for (let k = 0; k < 4; k++) rnd();
  const b = new Float32Array(Math.ceil(len * RATE));
  f(b);
  tune(b);
  const n = b.length, k = level / loudness(b), z = Math.min(n, Math.round(Math.min(.15, len * .25) * RATE));
  let peak = 0;
  for (let j = 0; j < n; j++) {
    b[j] *= k * (j >= n - z ? (n - j) / z : 1);
    if (Math.abs(b[j]) > peak) peak = Math.abs(b[j]);
  }
  if (peak > 1.5) for (let j = 0; j < n; j++) b[j] = Math.tanh(b[j] / 1.5) * 1.5 / Math.tanh(peak / 1.5);
  return b;
}
