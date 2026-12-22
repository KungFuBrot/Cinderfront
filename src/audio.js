// Effects and music are synthesised with WebAudio: no files. Only the unit voices are recordings (voice.js). Every faction has its own drone, scale and tick.
let ctx, master, sfx, mus, noise, verb, timer, seq = 0; const last = {};
export const vol = { sfx: +(localStorage.cfSfx ?? .7), mus: +(localStorage.cfMus ?? .5) };

export function start() {
  if (ctx) { ctx.resume(); return; } ctx = new AudioContext(); master = ctx.createDynamicsCompressor(); master.connect(ctx.destination);
  sfx = ctx.createGain(); mus = ctx.createGain(); sfx.connect(master); mus.connect(master); setVol();
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate); for (let c = 0; c < 2; c++) { const b = ir.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 3; } verb = ctx.createConvolver(); verb.buffer = ir; const g = ctx.createGain(); g.gain.value = .5; verb.connect(g).connect(mus);
}
export function setVol(k, v) { if (k) { vol[k] = v; localStorage[k === 'sfx' ? 'cfSfx' : 'cfMus'] = v; } if (ctx) { sfx.gain.value = vol.sfx; mus.gain.value = vol.mus * .6; } }
const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function tone(type, f0, f1, d, v, pan = 0, out = sfx, a = .004, t = ctx.currentTime) { const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); env(g, t, a, v, d); p.pan.value = pan; o.connect(g).connect(p).connect(out); o.start(t); o.stop(t + a + d + .05); return g; }
function hiss(type, f0, f1, d, v, pan = 0, q = 1, out = sfx, a = .003, t = ctx.currentTime) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); env(g, t, a, v, d); p.pan.value = pan; s.connect(f).connect(g).connect(p).connect(out); s.start(t, Math.random()); s.stop(t + a + d + .05); }

const S = {
  rivet: (v, p) => { hiss('bandpass', 2600, 900, .06, v * .5, p, 1.2); tone('square', 240, 90, .05, v * .16, p); }, broadside: (v, p) => S.rivet(v * .8, p),
  flame: (v, p) => hiss('bandpass', 500, 1500, .4, v * .4, p, .7), cannon: (v, p) => { hiss('lowpass', 1800, 150, .3, v * .7, p); tone('sine', 150, 40, .25, v * .6, p); }, shell: (v, p) => { hiss('lowpass', 2500, 100, .6, v, p); tone('sine', 120, 28, .5, v, p); }, harpoon: (v, p) => { hiss('highpass', 1500, 4000, .16, v * .3, p); tone('triangle', 500, 160, .12, v * .3, p); },
  claw: (v, p) => hiss('bandpass', 1800 + Math.random() * 900, 700, .07, v * .28, p, 3), melee: (v, p) => S.claw(v, p), smash: (v, p) => { tone('sine', 110, 35, .3, v * .8, p); hiss('lowpass', 900, 120, .25, v * .5, p); }, acid: (v, p) => { hiss('bandpass', 700, 1900, .14, v * .4, p, 5); tone('sine', 380, 130, .12, v * .25, p); }, spore: (v, p) => S.acid(v * .7, p), burst: (v, p) => { hiss('lowpass', 1600, 200, .3, v * .8, p); tone('sine', 220, 50, .2, v * .5, p); },
  blade: (v, p) => { tone('triangle', 2100, 1300, .22, v * .13, p); hiss('highpass', 4000, 6500, .1, v * .22, p); }, bolt: (v, p) => tone('sawtooth', 1300, 260, .14, v * .16, p), beam: (v, p) => { tone('sine', 1700, 1500, .3, v * .16, p); tone('sawtooth', 850, 430, .24, v * .08, p); }, sweep: (v, p) => { tone('sawtooth', 300, 950, .4, v * .18, p); tone('sine', 1100, 500, .4, v * .14, p); }, ray: (v, p) => { tone('sawtooth', 180, 90, .5, v * .3, p); tone('sine', 1400, 700, .4, v * .16, p); },
  boom: (v, p) => { hiss('lowpass', 1500, 60, .8, v, p); tone('sine', 95, 26, .7, v, p); }, die: (v, p) => { hiss('lowpass', 1200, 150, .25, v * .5, p); }, squish: (v, p) => { hiss('bandpass', 900, 250, .2, v * .6, p, 2); }, shatter: (v, p) => { for (let i = 0; i < 4; i++) tone('sine', 1400 + Math.random() * 2000, 900, .25, v * .09, p, sfx, .002, ctx.currentTime + i * .03); },
  clang: (v, p) => { tone('triangle', 480 + Math.random() * 260, 300, .13, v * .3, p); hiss('bandpass', 1900, 700, .07, v * .45, p, 2); tone('sine', 130, 60, .1, v * .5, p); }, gore: (v, p) => { hiss('lowpass', 900, 180, .13, v * .8, p, 3); tone('sine', 150, 55, .1, v * .5, p); }, glass: (v, p) => { for (let i = 0; i < 2; i++) tone('sine', 1500 + Math.random() * 1500, 1100, .16, v * .13, p, sfx, .002, ctx.currentTime + i * .025); tone('sine', 140, 60, .1, v * .4, p); },
  crash: (v, p) => { hiss('lowpass', 2200, 45, 1.5, v * 1.3, p); tone('sine', 80, 20, 1.1, v * 1.4, p); for (let i = 0; i < 4; i++) hiss('bandpass', 1500 - i * 250, 400, .16, v * .4, p, 2, sfx, .002, ctx.currentTime + .18 + i * .13); }, thud: (v, p) => { tone('sine', 85, 24, .7, v * 1.3, p); hiss('lowpass', 700, 60, .6, v, p); },
  storm: (v, p) => { for (let i = 0; i < 6; i++) hiss('highpass', 2500, 700, .2, v * .4, p, 1, sfx, .002, ctx.currentTime + i * .55); }, blink: (v, p) => tone('sine', 300, 2200, .18, v * .25, p), cast: (v, p) => tone('triangle', 260, 780, .35, v * .3, p),
  rewind: (v, p) => { tone('sine', 1900, 240, .45, v * .25, p); hiss('highpass', 7000, 1500, .4, v * .2, p); }, lock: (v, p) => { for (let i = 0; i < 4; i++) tone('triangle', 1400 - i * 260, 1380 - i * 260, .5, v * .2, p, sfx, .003, ctx.currentTime + i * .13); tone('sine', 90, 45, .7, v * .5, p); },
  click: () => { hiss('bandpass', 3000, 2000, .025, .25, 0, 4); tone('square', 900, 700, .02, .04); }, order: () => { tone('triangle', 420, 560, .06, .1); }, err: () => { tone('square', 170, 130, .16, .09); }, built: () => { for (const [i, f] of [330, 440, 660].entries()) tone('triangle', f, f, .3, .1, 0, sfx, .01, ctx.currentTime + i * .09); }, alarm: () => { for (let i = 0; i < 2; i++) tone('sawtooth', 380, 300, .28, .12, 0, sfx, .03, ctx.currentTime + i * .34); }, radio: () => { hiss('bandpass', 1500, 1700, .12, .12, 0, 3); }, objective: () => { for (const [i, f] of [262, 392, 523].entries()) tone('sine', f, f, .7, .12, 0, sfx, .02, ctx.currentTime + i * .13); },
  // selection voices: a short signature per faction
  sel_k: () => { tone('sawtooth', 105, 85, .1, .12); hiss('highpass', 3000, 5000, .22, .08); }, sel_c: () => { tone('sawtooth', 130 + Math.random() * 60, 60, .22, .12); hiss('bandpass', 600, 1100, .16, .15, 0, 6); }, sel_o: () => { tone('sine', 660, 662, .4, .07); tone('sine', 992, 990, .4, .05); },
};
export function play(name, v = 1, pan = 0) {
  if (!ctx || ctx.state !== 'running' || !S[name] || v < .03) return; const t = performance.now(), gap = { rivet: 45, broadside: 60, claw: 55, melee: 60, acid: 60, blade: 60, bolt: 50, die: 60, squish: 60, clang: 90, gore: 90, glass: 90, boom: 90, flame: 120, alarm: 6000, err: 200 }[name] || 40;
  if (t - (last[name] || -1e9) < gap) return; last[name] = t; S[name](Math.min(1, v) * .55, Math.max(-1, Math.min(1, pan)));
}

// Recorded lines: plays a stretch of a buffer and returns a function that stops it
export const decode = raw => (ctx || new OfflineAudioContext(1, 1, 44100)).decodeAudioData(raw);
export function clip(buf, at, len) {
  if (!ctx || ctx.state !== 'running') return null; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = .85; s.connect(g).connect(sfx); s.start(0, Math.max(0, at - .02), len + .1); return () => { try { s.stop(); } catch {} };
}

// Generative music. Sparse on purpose; `heat` 0..1 (current fighting) adds pulse and drums.
const MOOD = { k: { root: 55, sc: [0, 3, 5, 7, 10], w: 'sawtooth' }, c: { root: 49, sc: [0, 1, 5, 6, 8], w: 'sine' }, o: { root: 65.4, sc: [0, 2, 3, 7, 8], w: 'triangle' } };
export const music = { heat: 0, choir: 0 }; // choir 0..1: share of the map under mycelium
// One singer: a buzzing voice shaped into an "ah" by two resonances
function sing(f, t, d, v, pan) {
  const o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(), p = ctx.createStereoPanner(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .985, t); o.frequency.linearRampToValueAtTime(f, t + .7); l.frequency.value = 4.6 + Math.random(); lg.gain.value = f * .006; l.connect(lg).connect(o.frequency);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 1.6); g.gain.setValueAtTime(v, t + d - 2.2); g.gain.linearRampToValueAtTime(0, t + d); p.pan.value = pan;
  for (const [F, q, k] of [[640, 7, 1], [1080, 9, .55]]) { const b = ctx.createBiquadFilter(), a = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = F; b.Q.value = q; a.gain.value = k; o.connect(b).connect(a).connect(g); }
  g.connect(p); p.connect(mus); p.connect(verb); o.start(t); l.start(t); o.stop(t + d + .1); l.stop(t + d + .1);
}
export function playMusic(f) {
  if (!ctx) return; clearInterval(timer); const M = MOOD[f] || MOOD.k; seq = 0; const hz = n => M.root * 2 ** (n / 12);
  const beat = () => {
    if (ctx.state !== 'running' || document.hidden) return; const t = ctx.currentTime + .05, i = seq++, h = music.heat, R = Math.random;
    if (i % 16 === 0) { const ch = M.sc[Math.floor(i / 16) % 4 === 3 ? 2 : Math.floor(i / 32) % 2 ? 4 : 0]; for (const [n, v] of [[ch, .16], [ch + 7, .07], [ch + 12 + (f === 'c' ? 1 : 0), .045]]) { const g = ctx.createGain(), o = ctx.createOscillator(), l = ctx.createBiquadFilter(); o.type = M.w; o.frequency.value = hz(n) * (1 + (R() - .5) * .004); l.type = 'lowpass'; l.frequency.setValueAtTime(180, t); l.frequency.linearRampToValueAtTime(420 + h * 700, t + 4); l.frequency.linearRampToValueAtTime(160, t + 8.5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 2.5); g.gain.linearRampToValueAtTime(0, t + 9); o.connect(l).connect(g); g.connect(mus); g.connect(verb); o.start(t); o.stop(t + 9.2); } }
    if (i % 4 === 2 && R() < .42) { const n = M.sc[Math.floor(R() * 5)] + 24 + (R() < .3 ? 12 : 0); tone(f === 'k' ? 'triangle' : 'sine', hz(n), hz(n) * (f === 'c' ? .97 : 1), 1.8, .055, R() - .5, verb, .02, t); }
    if (f === 'o') { hiss('highpass', i % 2 ? 5200 : 6800, 6000, .02, .05, .3, 1, mus, .001, t); if (i % 32 === 0) for (const k of [0, 7.02, 12.1, 19.2]) tone('sine', hz(k + 12), hz(k + 12), 4, .035, 0, verb, .005, t); }
    if (f === 'k') { if (i % 4 === 0) { tone('sine', 85, 38, .16, .1 + h * .2, 0, mus, .003, t); } if (i % 8 === 4) hiss('bandpass', 2300, 1700, .1, .04 + h * .07, -.2, 5, mus, .001, t); if (i % 16 === 14) hiss('highpass', 2500, 5000, .5, .03, .4, 1, verb, .1, t); }
    if (f === 'c' && i % 16 === 0) { const ch = M.sc[Math.floor(i / 16) % 4 === 3 ? 2 : Math.floor(i / 32) % 2 ? 4 : 0], n = Math.round(music.choir * 7); [12, 24, 19, 31, 7, 36, 27].slice(0, n).forEach((k, j) => sing(hz(ch + k) * (1 + (R() - .5) * .006), t + R() * .5, 9, k > 30 ? .26 : .4, (j % 2 ? 1 : -1) * (.2 + j * .1))); }
    if (f === 'c') { if (i % 8 === 0 || i % 8 === 1) tone('sine', 62, 34, .18, .16 + h * .1, 0, mus, .01, t); if (R() < .07) tone('sawtooth', 200 + R() * 120, 110, 1.4, .02, R() - .5, verb, .3, t); }
    if (h > .25) { if (i % 2 === 0) tone('sawtooth', hz(12), hz(12) * .99, .11, .04 * h, 0, mus, .003, t); if (i % 4 === 2) hiss('lowpass', 2400, 300, .13, .15 * h, 0, 1, mus, .002, t); if (i % 8 === 7) tone('sine', 120, 45, .2, .2 * h, 0, mus, .002, t); }
    music.heat = Math.max(0, music.heat - .02);
  };
  timer = setInterval(beat, 500);
}
