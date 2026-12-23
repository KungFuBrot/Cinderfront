// Mixer, effects and music. Most effects are recordings (sfx/, made by tools/sfx.py), the rest is synthesised (foley.js), and so is all
// music. Every faction has its own drone, scale and tick.
import { RATE, ALIAS } from './foley.js';
let ctx, master, sfx, small, bed, mus, noise, verb, timer, seq = 0;
export const vol = { sfx: +(localStorage.cfSfx ?? .7), mus: +(localStorage.cfMus ?? .5) };

export function start() {
  // only catches peaks, so that loud stays louder than quiet
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createDynamicsCompressor();
  Object.entries({ threshold: -7, knee: 5, ratio: 8, attack: .003, release: .14 }).forEach(([k, v]) => (master[k].value = v));
  master.connect(ctx.destination);
  sfx = ctx.createGain();
  small = ctx.createGain();
  bed = ctx.createGain();
  mus = ctx.createGain();
  small.connect(sfx);
  sfx.connect(master);
  mus.connect(bed);
  bed.connect(master);
  setVol();
  raw.splice(0).forEach(keep);
  slice();
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const b = ir.getChannelData(c);
    for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 3;
  }
  verb = ctx.createConvolver();
  verb.buffer = ir;
  const g = ctx.createGain();
  g.gain.value = .5;
  verb.connect(g).connect(mus);
}
export function setVol(k, v) {
  if (k) { vol[k] = v; localStorage[k === 'sfx' ? 'cfSfx' : 'cfMus'] = v; }
  if (ctx) { sfx.gain.value = vol.sfx; mus.gain.value = vol.mus * .6; }
}
const env = (g, t, a, v, d) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
};
function tone(type, f0, f1, d, v, pan = 0, out = sfx, a = .004, t = ctx.currentTime) {
  const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
  env(g, t, a, v, d);
  p.pan.value = pan;
  o.connect(g).connect(p).connect(out);
  o.start(t);
  o.stop(t + a + d + .05);
  return g;
}
function hiss(type, f0, f1, d, v, pan = 0, q = 1, out = sfx, a = .003, t = ctx.currentTime) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
  s.buffer = noise;
  s.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d);
  env(g, t, a, v, d);
  p.pan.value = pan;
  s.connect(f).connect(g).connect(p).connect(out);
  s.start(t, Math.random());
  s.stop(t + a + d + .05);
}

// One long mp3 holds all recordings. Decoders shift it by a few milliseconds, so the click at 0.1 s tells where it really starts.
// What has no recording, or everything if the file cannot be loaded, is computed in the background.
const raw = [], bank = {}, near = {},
  HEAVY = { shell: .75, impact: .8, boom: .7, crash: .7, boiler: .8, collapse: .7, bombs: .5, thud: .45, ray: .3 };
const keep = ([n, i, b]) => {
  const B = ctx.createBuffer(1, b.length, RATE);
  B.copyToChannel(b, 0);
  (bank[n] ||= [])[i] = B;
};
let tape = null;
function slice() {
  if (!ctx || !tape) return;
  const { index, pcm } = tape, r = pcm.sampleRate, x = pcm.getChannelData(0);
  let m = 0;
  for (let i = 0; i < r * .4; i++) if (Math.abs(x[i]) > Math.abs(x[m])) m = i;
  for (const n in index) bank[n] = index[n].map(([at, len]) => {
    const a = Math.max(0, m + Math.round((at - .1) * r) - 40), b = ctx.createBuffer(1, Math.ceil(len * r) + 40, r);
    b.copyToChannel(x.subarray(a, a + b.length), 0);
    return b;
  });
  tape = null;
}
(async () => {
  let known = [];
  try {
    const [index, mp3] = await Promise.all([fetch('sfx/sfx.json').then(r => r.json()), fetch('sfx/sfx.mp3').then(r => r.arrayBuffer())]);
    tape = { index, pcm: await decode(mp3) };
    known = Object.keys(index);
    slice();
  } catch {
    tape = null;
  }
  try {
    const w = new Worker(new URL('./foley.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = e => (ctx ? keep(e.data) : raw.push(e.data));
    w.postMessage(known);
  } catch { /* no sound is no reason to stop the game */ }
})();
const GAP = {
  saw: 110, laser: 45, rocket: 60, glob: 90, eat: 160, rivet: 45, broadside: 60, claw: 55, melee: 60, blade: 60, clang: 80, gore: 80,
  glass: 80, shield: 70, flame: 160, steam: 200, shell: 70, impact: 70, boom: 120, alarm: 6000, err: 200,
};
// v = 1 close by .. 0 out of hearing. Distance also takes the brightness away, and a crowd of equal sounds gets quieter each.
export function play(name, v = 1, pan = 0) {
  name = ALIAS[name] || name;
  const L = bank[name]?.filter(Boolean);
  if (!ctx || ctx.state !== 'running' || !L?.length || v < .03) return;
  const t = performance.now(), N = (near[name] ||= { t: -1e9, n: 0, i: 0 });
  if (t - N.t < (GAP[name] || 40)) return;
  N.n = N.n * Math.exp(-(t - N.t) / (HEAVY[name] ? 1500 : 350)) + 1;
  N.t = t;
  v = Math.min(1, v);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(),
    p = ctx.createStereoPanner(), h = HEAVY[name],
    ui = /^(click|order|err|built|alarm|radio|objective|sel_.)$/.test(name);
  N.i = (N.i + 1 + Math.floor(Math.random() * Math.max(1, L.length - 1))) % L.length;
  s.buffer = L[N.i];
  s.playbackRate.value = ui ? 1 : (.93 + Math.random() * .14);
  f.type = 'lowpass';
  f.frequency.value = 700 + 17000 * v * v;
  f.Q.value = .3;
  g.gain.value = v / (.75 + .25 * N.n);
  p.pan.value = Math.max(-.8, Math.min(.8, pan));
  s.connect(f).connect(g).connect(p).connect(h ? sfx : small);
  s.start();
  if (h) duck(h * v);
}
// A heavy blow pushes everything else aside for a moment: that is what makes it feel loud
function duck(k) {
  const t = ctx.currentTime;
  for (const [b, m] of [[small, k], [bed, k * .8]]) {
    const g = b.gain, now = g.value;
    g.cancelScheduledValues(t);
    g.setValueAtTime(now, t);
    g.linearRampToValueAtTime(Math.min(now, 1 - m), t + .012);
    g.setTargetAtTime(1, t + .16, .16);
  }
}

// Recorded lines: plays a stretch of a buffer and returns a function that stops it
export const decode = raw => (ctx || new OfflineAudioContext(1, 1, 44100)).decodeAudioData(raw);
export function clip(buf, at, len) {
  if (!ctx || ctx.state !== 'running') return null;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf;
  g.gain.value = .85;
  s.connect(g).connect(sfx);
  s.start(0, Math.max(0, at - .02), len + .1);
  return () => { try { s.stop(); } catch {} };
}

// Generative music. Sparse on purpose; `heat` 0..1 (current fighting) adds pulse and drums.
const MOOD = {
  s: { root: 55, sc: [0, 3, 5, 7, 10], w: 'sawtooth' }, m: { root: 49, sc: [0, 1, 5, 6, 8], w: 'sine' },
  e: { root: 58.3, sc: [0, 4, 7, 9, 11], w: 'triangle' }, r: { root: 61.7, sc: [0, 1, 6, 7, 10], w: 'square' },
};
export const music = { heat: 0, wild: 0 }; // wild 0..1: share of the map that is overgrown
// One singer: a buzzing voice shaped into an "ah" by two resonances
function sing(f, t, d, v, pan) {
  const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(), p = ctx.createStereoPanner();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f * .985, t);
  o.frequency.linearRampToValueAtTime(f, t + .7);
  l.frequency.value = 4.6 + Math.random();
  lg.gain.value = f * .006;
  l.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 1.6);
  g.gain.setValueAtTime(v, t + d - 2.2);
  g.gain.linearRampToValueAtTime(0, t + d);
  p.pan.value = pan;
  for (const [F, q, k] of [[640, 7, 1], [1080, 9, .55]]) {
    const b = ctx.createBiquadFilter(), a = ctx.createGain();
    b.type = 'bandpass';
    b.frequency.value = F;
    b.Q.value = q;
    a.gain.value = k;
    o.connect(b).connect(a).connect(g);
  }
  g.connect(p);
  p.connect(mus);
  p.connect(verb);
  o.start(t);
  l.start(t);
  o.stop(t + d + .1);
  l.stop(t + d + .1);
}
export function playMusic(f) {
  if (!ctx) return;
  clearInterval(timer);
  const M = MOOD[f] || MOOD.s;
  seq = 0;
  const hz = n => M.root * 2 ** (n / 12);
  const beat = () => {
    if (ctx.state !== 'running' || document.hidden) return;
    const t = ctx.currentTime + .05, i = seq++, h = music.heat, R = Math.random;
    if (i % 16 === 0) {
      const ch = M.sc[Math.floor(i / 16) % 4 === 3 ? 2 : Math.floor(i / 32) % 2 ? 4 : 0];
      for (const [n, v] of [[ch, .16], [ch + 7, .07], [ch + 12 + (f === 'm' ? 1 : 0), f === 'r' ? .02 : .045]]) {
        const g = ctx.createGain(), o = ctx.createOscillator(), l = ctx.createBiquadFilter();
        o.type = M.w;
        o.frequency.value = hz(n) * (1 + (R() - .5) * .004);
        l.type = 'lowpass';
        l.frequency.setValueAtTime(180, t);
        l.frequency.linearRampToValueAtTime(420 + h * 700, t + 4);
        l.frequency.linearRampToValueAtTime(160, t + 8.5);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v, t + 2.5);
        g.gain.linearRampToValueAtTime(0, t + 9);
        o.connect(l).connect(g);
        g.connect(mus);
        g.connect(verb);
        o.start(t);
        o.stop(t + 9.2);
      }
    }
    if (i % 4 === 2 && R() < .42) {
      const n = M.sc[Math.floor(R() * 5)] + 24 + (R() < .3 ? 12 : 0);
      tone(f === 's' ? 'triangle' : 'sine', hz(n), hz(n) * (f === 'm' ? .97 : 1), 1.8, .055, R() - .5, verb, .02, t);
    }
    if (f === 'e' && i % 8 === 0) for (const k of [0, 7, 11, 16]) tone(
      'sine', hz(M.sc[(i / 8) % 5] + 12 + k), hz(M.sc[(i / 8) % 5] + 12 + k), 4.5, .022, (k % 5) / 5 - .4, verb, .6, t
    );
    if (f === 'r') {
      hiss('highpass', i % 2 ? 5200 : 6800, 6000, .012, .035, .3, 1, mus, .001, t);
      if (i % 4 !== 3) tone(
        'square', hz(M.sc[(i * 3) % 5] + 24), hz(M.sc[(i * 3) % 5] + 24), .07, .012 + h * .012, (i % 3 - 1) * .4, verb, .002, t
      );
      if (i % 8 === 0) {
        tone('sine', 70, 40, .22, .15 + h * .12, 0, mus, .003, t);
        hiss('bandpass', 900, 500, .2, .05, .2, 3, mus, .02, t);
      }
    }
    if (f === 's') {
      if (i % 4 === 0) { tone('sine', 85, 38, .16, .1 + h * .2, 0, mus, .003, t); }
      if (i % 8 === 4) hiss('bandpass', 2300, 1700, .1, .04 + h * .07, -.2, 5, mus, .001, t);
      if (i % 16 === 14) hiss('highpass', 2500, 5000, .5, .03, .4, 1, verb, .1, t);
    }
    if (f === 'm' && i % 16 === 0) {
      const ch = M.sc[Math.floor(i / 16) % 4 === 3 ? 2 : Math.floor(i / 32) % 2 ? 4 : 0], n = Math.round(music.wild * 7);
      [12, 24, 19, 31, 7, 36, 27].slice(0, n).forEach((k, j) => sing(
        hz(ch + k) * (1 + (R() - .5) * .006), t + R() * .5, 9, k > 30 ? .26 : .4, (j % 2 ? 1 : -1) * (.2 + j * .1)
      ));
    }
    if (f === 'm') {
      if (i % 8 === 0 || i % 8 === 1) tone('sine', 62, 34, .18, .16 + h * .1, 0, mus, .01, t);
      if (R() < .07) tone('sawtooth', 200 + R() * 120, 110, 1.4, .02, R() - .5, verb, .3, t);
    }
    if (h > .25) {
      if (i % 2 === 0) tone('sawtooth', hz(12), hz(12) * .99, .11, .04 * h, 0, mus, .003, t);
      if (i % 4 === 2) hiss('lowpass', 2400, 300, .13, .15 * h, 0, 1, mus, .002, t);
      if (i % 8 === 7) tone('sine', 120, 45, .2, .2 * h, 0, mus, .002, t);
    }
    music.heat = Math.max(0, music.heat - .02);
  };
  timer = setInterval(beat, 500);
}
