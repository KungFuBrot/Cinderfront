// Mixer and effects. Most effects are recordings (sfx/, made by tools/sfx.py), the rest is synthesised (foley.js).
import { RATE, ALIAS } from './foley.js';
import { Score } from './music.js';
let ctx, master, sfx, small, bed, mus, score = null, wanted = '';
export const vol = { sfx: +(localStorage.cfSfx ?? .7), mus: +(localStorage.cfMus ?? .5) };

// Browsers only allow sound while they see somebody touch the page. With a finger that counts when it is lifted, not when it comes down,
// and
// phones silence a page again after a call or a locked screen. So this is called for every tap and simply tries until it runs.
export function start() {
  if (ctx) {
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return;
  }
  ctx = new AudioContext({ latencyHint: .05 }); // a little more in advance, so that nothing stutters while the page is busy
  // only catches peaks, so that loud stays louder than quiet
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
  if (wanted) playMusic(wanted);
}
export function setVol(k, v) {
  if (k) { vol[k] = v; localStorage[k === 'sfx' ? 'cfSfx' : 'cfMus'] = v; }
  if (ctx) { sfx.gain.value = vol.sfx; mus.gain.value = vol.mus * .6; }
}

// One long mp3 holds all recordings. Decoders shift it by a few milliseconds, so the click at 0.1 s tells where it really starts.
// What has no recording, or everything if the file cannot be loaded, is computed in the background.
const raw = [], bank = {}, near = {},
  HEAVY = { shell: .75, impact: .8, boom: .7, crash: .7, boiler: .8, collapse: .7, bombs: .5, thud: .45, ray: .3, verdict: .6, slam: .8 };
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
  // then the few effects without a recording stay silent
  try {
    const w = new Worker(new URL('./foley.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = e => { if (ctx) keep(e.data); else raw.push(e.data); };
    w.postMessage(known);
  } catch {}
})();
const GAP = {
  saw: 110, laser: 45, ebeam: 45, torch: 220, fall: 200, haul: 300, setdown: 150, podland: 90, hammer: 120, weld: 200, unfold: 250, grow: 250, rocket: 60, glob: 90, eat: 160, mg: 95, bees: 120, broadside: 60, claw: 55, melee: 60, blade: 60, clang: 80, gore: 80,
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
  s.playbackRate.value = ui || name === 'torch' ? 1 : (.93 + Math.random() * .14);
  f.type = 'lowpass';
  f.frequency.value = 700 + 17000 * v * v;
  f.Q.value = .3;
  g.gain.value = v / (.75 + .25 * N.n);
  p.pan.value = Math.max(-.8, Math.min(.8, pan));
  s.connect(f).connect(g).connect(p).connect(h || ui ? sfx : small); // what the player does himself is never pushed aside
  s.start();
  if (h) duck(h * v);
}
// A heavy blow pushes everything else aside for a moment: that is what makes it feel loud
function duck(k) {
  const t = ctx.currentTime;
  for (const [b, m] of [[small, k * .6], [bed, k * .7]]) {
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

// Music: see music.js. Every shot adds a little heat, and with it the battle track.
export function playMusic(f) {
  wanted = f;
  if (ctx) (score ||= new Score(ctx, mus, decode)).play(f);
}
export function heat(k) { if (score) score.heat = k ? Math.min(1, score.heat + k) : 0; }
