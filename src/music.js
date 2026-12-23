// The score, played live. Every faction has a band of its own: rusty rock for the Survivors, drums and throats for the Mutants, machines
// for the Robots, strings and brass for the Elites. The beat never stops; `energy` 0..1 (current fighting) decides how many join in.
const TAU = Math.PI * 2;

// ---------- drums: computed once, in the background (foley.worker.js) ----------
export function drums(R) {
  const make = (sec, f) => {
    const d = new Float32Array(Math.ceil(sec * R)), end = Math.floor(R * .004);
    let hp = 0, last = 0, lp = 0;
    const noise = () => Math.random() * 2 - 1,
      tool = {
        high: k => {
          const n = noise();
          hp = k * (hp + n - last);
          last = n;
          return hp;
        },
        low: k => (lp += (noise() - lp) * k),
      };
    for (let i = 0; i < d.length; i++) d[i] = f(i / R, tool);
    for (let i = 0; i < end; i++) d[d.length - 1 - i] *= i / end;
    return d;
  };
  // a drum skin: starts high and falls to f, k: how fast it falls
  const skin = (t, f, bend, k) => Math.sin(TAU * (f * t + f * bend / k * (1 - Math.exp(-k * t))));
  const metal = (t, F, d) => F.reduce((n, f, i) => n + Math.sin(TAU * f * t + i) * Math.exp(-t * d * (1 + i * .35)), 0) / F.length;
  return {
    kick: make(.36, (t, n) => Math.tanh((skin(t, 47, 2.6, 34) * Math.exp(-t * 9) + n.low(.5) * Math.exp(-t * 260) * .9) * 2.2) * .85),
    thump: make(.5, t => Math.tanh(skin(t, 41, 3.6, 40) * Math.exp(-t * 7.5) * 2.6) * .85),
    snare: make(.3, (t, n) =>
      Math.tanh((skin(t, 185, .5, 40) * Math.exp(-t * 24) * .8 + n.high(.72) * Math.exp(-t * 17) * 1.3) * 1.6) * .7),
    clap: make(.3, (t, n) =>
      n.high(.55)
        * ([0, .011, .022].reduce((k, s) => k + (t > s ? Math.exp(-(t - s) * 190) : 0), 0) * .6
          + (t > .026 ? Math.exp(-(t - .026) * 19) * .7 : 0))),
    hat: make(.07, (t, n) => n.high(.35) * Math.exp(-t * 75) * .9),
    open: make(.32, (t, n) => n.high(.38) * Math.exp(-t * 12) * .75),
    crash: make(1.9, (t, n) => (n.high(.5) * .6 + metal(t, [2310, 3170, 4120, 5230, 6410], 1.4) * .5) * Math.exp(-t * 2.4) * .8),
    tom: make(.5, (t, n) => Math.tanh((skin(t, 92, .75, 18) * Math.exp(-t * 8.5) + n.low(.25) * Math.exp(-t * 60) * .6) * 1.8) * .8),
    taiko: make(1.1, (t, n) => Math.tanh((skin(t, 58, 1.1, 24) * Math.exp(-t * 4.6) + n.low(.12) * Math.exp(-t * 32) * 1.6) * 1.7) * .9),
    anvil: make(.5, (t, n) => metal(t, [1180, 1743, 2610, 3905, 5120], 9) * 1.1 + n.high(.4) * Math.exp(-t * 150) * .5),
    chain: make(.22, (t, n) => n.high(.3) * (.35 + .65 * Math.abs(Math.sin(t * 160) * Math.sin(t * 47))) * Math.exp(-t * 15) * .6),
    bone: make(.09, t => (Math.sin(TAU * 910 * t) + Math.sin(TAU * 1490 * t) * .7) * Math.exp(-t * 62) * .7),
    gong: make(2.6, (t, n) => metal(t, [87, 131, 204, 311, 467, 640], 1.1) * 1.5 * Math.min(1, t * 60) + n.low(.1) * Math.exp(-t * 30)),
    shake: make(.11, (t, n) => n.high(.45) * Math.sin(Math.min(1, t / .09) * Math.PI) * .5),
  };
}

export class Band {
  // skins: what drums(rate) returned
  constructor(ctx, out, skins, rate) {
    this.ctx = ctx;
    this.kit = Object.fromEntries(Object.entries(skins).map(([n, d]) => {
      const b = ctx.createBuffer(1, d.length, rate);
      b.copyToChannel(d, 0);
      return [n, b];
    }));
    const gain = v => {
        const g = ctx.createGain();
        g.gain.value = v;
        return g;
      },
      glue = ctx.createDynamicsCompressor();
    Object.entries({ threshold: -18, knee: 9, ratio: 3, attack: .012, release: .16 }).forEach(([k, v]) => (glue[k].value = v));
    this.out = gain(.9);
    // louder in battle; and less boom, more bite than a speaker cone would like to give
    this.swell = gain(.7);
    const eq = [['highpass', 32, 0], ['lowshelf', 130, -4], ['peaking', 1900, 3], ['highshelf', 4200, 6]].map(
      ([type, f, g]) => {
        const q = ctx.createBiquadFilter();
        q.type = type;
        q.frequency.value = f;
        q.gain.value = g;
        return q;
      }
    );
    [...eq, glue, this.swell, this.out, out].reduce((a, b) => (a.connect(b), b));
    this.dry = gain(1);
    this.dry.connect(eq[0]);
    // everything that has to make room for the kick
    this.pump = gain(1);
    this.pump.connect(eq[0]);
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.7, ctx.sampleRate), wet = gain(.38), hall = ctx.createConvolver();
    for (let c = 0; c < 2; c++) {
      const b = ir.getChannelData(c);
      for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 3.4;
    }
    hall.buffer = ir;
    this.hall = gain(1);
    this.hall.connect(hall).connect(wet).connect(eq[0]);
    // an amplifier turned up too far
    const amp = ctx.createWaveShaper(), box = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(),
      low = ctx.createBiquadFilter(), curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 7 + .25) - Math.tanh(.25); }
    amp.curve = curve;
    amp.oversample = '2x';
    Object.assign(box, { type: 'lowpass' }).frequency.value = 3300;
    Object.assign(body, { type: 'peaking' }).frequency.value = 850;
    body.gain.value = 5;
    Object.assign(low, { type: 'highpass' }).frequency.value = 75;
    this.amp = gain(.5);
    const after = gain(.46);
    this.amp.connect(amp).connect(body).connect(box).connect(low).connect(after).connect(eq[0]);
    after.connect(this.hall);
  }

  hit(name, t, v, pan = 0, rate = 1, bus = this.dry, wet = 0) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner();
    s.buffer = this.kit[name];
    s.playbackRate.value = rate;
    g.gain.value = v;
    p.pan.value = pan;
    s.connect(g).connect(p).connect(bus);
    if (wet) {
      const w = this.ctx.createGain();
      w.gain.value = wet;
      p.connect(w).connect(this.hall);
    }
    s.start(t);
  }

  // o: type, det (several slightly different ones), a attack, cut [from, to] of the filter, q, pan, bus, wet, slide (from which pitch), vib
  note(f, t, d, v, o = {}) {
    const c = this.ctx, g = c.createGain(), L = o.cut && c.createBiquadFilter(), p = c.createStereoPanner(),
      a = o.a ?? .004, end = t + d + .03;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    if (o.hold) {
      g.gain.setValueAtTime(v, Math.max(t + a, t + d - (o.r ?? .1)));
      g.gain.linearRampToValueAtTime(0, t + d);
    } else g.gain.exponentialRampToValueAtTime(v * .001, t + d);
    if (L) {
      L.type = 'lowpass';
      L.Q.value = o.q ?? .8;
      L.frequency.setValueAtTime(o.cut[0], t);
      L.frequency.exponentialRampToValueAtTime(o.cut[1], t + (o.sweep ?? d));
      L.connect(g);
    }
    for (const k of o.det || [0]) {
      const s = c.createOscillator();
      s.type = o.type || 'sawtooth';
      s.detune.value = k;
      if (o.slide) {
        s.frequency.setValueAtTime(o.slide, t);
        s.frequency.exponentialRampToValueAtTime(f, t + (o.glide ?? .06));
      } else s.frequency.setValueAtTime(f, t);
      if (o.vib) {
        const l = c.createOscillator(), m = c.createGain();
        l.frequency.value = 5.4;
        m.gain.setValueAtTime(0, t);
        m.gain.linearRampToValueAtTime(f * .009, t + Math.min(d, .5));
        l.connect(m).connect(s.frequency);
        l.start(t);
        l.stop(end);
      }
      s.connect(L || g);
      s.start(t);
      s.stop(end);
    }
    p.pan.value = o.pan || 0;
    g.connect(p).connect(o.bus || this.pump);
    if (o.wet) {
      const w = c.createGain();
      w.gain.value = o.wet;
      p.connect(w).connect(this.hall);
    }
  }

  // a throat: a buzz shaped into "oh" or "ah" by resonances
  sing(f, t, d, v, pan = 0, vowel = [[500, 8, 1], [880, 9, .5]], fall = 1) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner(), s = c.createOscillator(),
      l = c.createOscillator(), m = c.createGain();
    s.type = 'sawtooth';
    s.frequency.setValueAtTime(f * .97, t);
    s.frequency.linearRampToValueAtTime(f, t + .12);
    s.frequency.linearRampToValueAtTime(f * fall, t + d);
    l.frequency.value = 4.7 + Math.random();
    m.gain.value = f * .007;
    l.connect(m).connect(s.frequency);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + Math.min(.18, d * .3));
    g.gain.setValueAtTime(v, t + d * .7);
    g.gain.linearRampToValueAtTime(0, t + d);
    for (const [F, q, k] of vowel) {
      const b = c.createBiquadFilter(), a = c.createGain();
      b.type = 'bandpass';
      b.frequency.value = F;
      b.Q.value = q;
      a.gain.value = k * 2.4;
      s.connect(b).connect(a).connect(g);
    }
    p.pan.value = pan;
    g.connect(p);
    p.connect(this.pump);
    p.connect(this.hall);
    s.start(t);
    l.start(t);
    s.stop(t + d + .05);
    l.stop(t + d + .05);
  }

  duck(t, k, back) {
    const g = this.pump.gain;
    g.setValueAtTime(1 - k, t);
    g.linearRampToValueAtTime(1, t + back);
  }
}

// ---------- the four pieces ----------
// play(B, s, bar, t, e, x): one sixteenth note. s: 0..15, e: energy, x: length of a sixteenth and more
const on = (pattern, s) => pattern[s % pattern.length], hz = (root, n) => root * 2 ** (n / 12);
const PIECES = {
  // 124 beats, a riff on loose strings, stamping boots, scrap metal instead of cymbals
  s: {
    bpm: 124, root: 55, chords: [0, 0, 3, 5, 0, 0, 7, 3],
    play(B, s, bar, t, e, { len, part, chord, root }) {
      const low = hz(root, chord), riff = part % 2 ? 'x.xx.xx.x.xx.xx.' : 'x.xxx.x.x.xx.x.x',
        bend = part % 2 ? [0, 0, 0, 0, 0, 3, 3, 0, 0, 0, 0, 0, 0, 5, 3, 0] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 5],
        fill = bar % 4 === 3 && s > 11;
      if ('x..x..x.x.....x.'[s] === 'x' && !fill) B.hit('kick', t, .62);
      if (s % 8 === 4) { B.hit('snare', t, .5 + e * .25, 0, 1, B.dry, .15); B.hit('anvil', t, .1 + e * .1, .35, 1, B.dry, .3); }
      if (s % 2 === 0) B.hit('chain', t, s % 4 ? .2 : .32, -.35, s % 8 === 6 ? 1.2 : 1);
      if (fill) B.hit('tom', t, .75, (s - 13.5) * .3, 1.5 - (s - 12) * .2);
      if (s === 0 && bar % 8 === 0) B.hit('crash', t, .3 + e * .25, .2, .9, B.dry, .3);
      // bass and, once it gets serious, two guitars
      if (on(riff, s) === 'x') {
        const f = low * 2 ** (bend[s] / 12), open = s % 8 === 0;
        B.note(f, t, len * 1.7, .2, { type: 'sawtooth', cut: [1500 + e * 1300, 260], q: 1.2, bus: B.dry });
        if (e > .3) for (const [m, k] of [[2, 1], [3, .8]]) B.note(
          f * m, t, open ? len * 3.4 : len * .95, .3 * k * Math.min(1, e * 1.5), { type: 'sawtooth', det: [-6, 7], bus: B.amp, a: .002 }
        );
        else B.note(f * 2, t, len * .9, .09, { type: 'square', cut: [1500, 300], pan: .25 });
      }
      // a slide guitar somewhere on a porch
      const song = [[0, 12, 6], [6, 15, 4], [10, 17, 6]], answer = [[0, 19, 4], [4, 17, 4], [8, 15, 4], [12, 12, 4]];
      if (part !== 0 && bar % 2 === 0)
        for (const [at, n, l] of bar % 4 ? answer : song) if (at === s) B.note(hz(root, n + 12), t, len * l * 1.3, .07 + e * .03, {
          type: 'triangle', slide: hz(root, n + 10), glide: .12, vib: 1, wet: .8, pan: -.2, hold: 1,
        });
      if (e > .6 && s % 4 === 2) B.hit('open', t, .16, .3);
      if (e > .72 && part > 1 && s % 2 === 0) B.note(
        hz(root, [24, 27, 29, 31, 29, 27, 24, 22][(s / 2 + bar * 3) % 8]), t, len * 1.6, .13, { type: 'sawtooth', bus: B.amp }
      );
    },
  },
  // 104 beats but in threes: a hunt. Skins, bones, many throats
  m: {
    bpm: 104, root: 49, chords: [0, 0, 1, 0, 0, -2, 1, 0], swing: .1,
    play(B, s, bar, t, e, { len, part, chord, root, wild }) {
      const low = hz(root, chord), a = 'x..x..x..x..x.x.', b = '..x..x..x.x..x.x', turn = bar % 4 === 3;
      if (on(a, s) === 'x') B.hit('taiko', t, s === 0 ? .7 : .45, -.1, s === 0 ? .9 : 1, B.dry, .25);
      if (on(b, s) === 'x') B.hit('tom', t, .42 + e * .2, .3, 1.15 + (s % 3) * .16);
      if (e > .25 || part % 2) if (s % 2 === 1 || turn) B.hit('tom', t, .2 + e * .28, -.4, 1.75 + (s % 5) * .07);
      if ('x.x.xx.x'[s % 8] === 'x') B.hit('bone', t, .34 + e * .16, .5 - (s % 4) * .3, .8 + (s * 7 % 5) * .12);
      B.hit('shake', t, (s % 3 === 0 ? .9 : .45) * (.7 + e * .6), -.45, 1 + (s % 2) * .12);
      if (s % 4 === 0) B.hit('kick', t, .4 + e * .2);
      if (s === 0 && bar % 8 === 0) B.hit('gong', t, .5, 0, 1, B.dry, .4);
      // something large breathes in time
      if (s % 2 === 0) B.note(low * (s % 8 === 6 ? 1.0595 : 1), t, len * 1.9, .3, {
        type: 'sawtooth', det: [-9, 9], cut: [260 + e * 700 + (s % 8 === 0 ? 300 : 0), 90], q: 5, bus: B.dry,
      });
      const n = 1 + Math.round(wild * 3 + e * 2), ah = [[640, 7, 1], [1080, 9, .55]];
      if (s === 0 && (bar % 2 === 0 || e > .5)) [12, 19, 24, 13, 31, 7].slice(0, n).forEach((k, i) => B.sing(
        hz(root, chord + k), t + i * .015, len * (e > .5 ? 7 : 13), .16, (i % 2 ? 1 : -1) * (.15 + i * .12), i % 2 ? ah : undefined
      ));
      if (e > .4 && (s === 8 || s === 11 || s === 14))
        for (const k of [12, 19]) B.sing(hz(root, chord + k + (s === 14 ? 1 : 0)), t, len * 2, .2, k > 12 ? .3 : -.3, ah, .94);
      if (part % 2 && s % 2 === 0) B.note(
        hz(root, [24, 25, 29, 25, 24, 30, 29, 25][(s / 2 + bar) % 8]), t, len * 1.4, .05 + e * .04,
        { type: 'triangle', wet: .7, pan: Math.sin(bar + s) * .5 }
      );
      if (e > .65 && s === 12 && bar % 2) B.sing(hz(root, 36), t, len * 5, .1, .4, ah, .7);
    },
  },
  // 132 beats, four to the floor, a bass line that never tires
  r: {
    bpm: 132, root: 46.25, chords: [0, 0, 0, 0, 1, 1, -2, 3],
    play(B, s, bar, t, e, { len, part, chord, root }) {
      const low = hz(root, chord), rest = part === 2 && bar % 8 < 2,
        line = part % 2 ? [0, 0, 12, 0, 1, 0, 12, 7, 0, 0, 12, 0, 10, 0, 7, 6] : [0, 12, 0, 0, 12, 0, 1, 0, 0, 12, 0, 7, 0, 12, 6, 1];
      if (s % 4 === 0 && !rest) { B.hit('thump', t, .5); B.duck(t, .72, len * 3.2); }
      if (s % 4 === 2) B.hit('open', t, .42 + e * .2, .15);
      B.hit('hat', t, s % 4 === 0 ? .34 : s % 2 ? .22 + e * .24 : .42, -.2, 1 + (s % 3) * .05);
      if (s % 8 === 4) B.hit('clap', t, .38 + e * .2, 0, 1, B.dry, .25);
      if ('...x..x....x.x..'[s] === 'x') B.hit('anvil', t, .09 + e * .1, .5, 1.6, B.dry, .4);
      if (s === 0 && bar % 8 === 0) B.hit('crash', t, .3, 0, 1.1, B.dry, .3);
      const open = .35 + .65 * (.5 - .5 * Math.cos((bar * 16 + s) / 128 * TAU));
      B.note(low * 2 ** (line[s] / 12) * 1.0, t, len * .92, .33, {
        type: 'sawtooth', cut: [300 + (900 + e * 2400) * open * (s % 4 === 3 ? 1.5 : 1), 130], q: 9, sweep: len * .9,
      });
      if (s % 4 === 0) B.note(low, t, len * 3, .07, { type: 'sine' });
      // the machine thinks aloud
      if (part || e > .35) B.note(
        hz(root, chord + [24, 27, 31, 36, 34, 31, 27, 25][(s * 3 + bar) % 8] + (part === 3 ? 12 : 0)), t, len * .8, .045 + e * .04,
        { type: 'square', cut: [3200, 700], pan: (s % 4 - 1.5) * .4, wet: .5 }
      );
      if (e > .4 && (s === 0 || s === 3 || s === 6 || s === 10)) for (const k of [12, 13 + (part % 2) * 2, 19]) B.note(
        hz(root, chord + k + 12), t, len * 1.8, .07 * e + .02,
        { type: 'sawtooth', det: [-12, 12], cut: [4200, 500], wet: .4, pan: (k - 15) * .08 }
      );
      if (e > .7 && s % 2 === 0) B.note(low * 4, t, len * .7, .2, { type: 'sawtooth', det: [-8, 8], bus: B.amp });
      if (bar % 8 === 7 && s > 7) B.hit('snare', t, (s - 7) * .055, 0, 1 + (s - 8) * .04);
    },
  },
  // 116 beats: running strings, a drum corps, horns that would like to be remembered
  e: {
    bpm: 116, root: 58.27, chords: [0, 0, -4, -4, 3, 3, -2, -2],
    play(B, s, bar, t, e, { len, part, chord, root }) {
      const minor = chord === 0 || chord === 5, triad = [0, minor ? 3 : 4, 7], low = hz(root, chord),
        run = part % 2 ? [0, 2, 1, 2, 0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2] : [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 2, 0, 3, 2],
        turn = bar % 4 === 3;
      const tone = i => triad[i % 3] + (i > 2 ? 12 : 0);
      if ('x.....x.x..x....'[s] === 'x') B.hit('taiko', t, s === 0 ? .7 : .48, 0, 1.1, B.dry, .35);
      if ('x..xx.x.x..xx.xx'[s] === 'x' || turn) B.hit(
        'snare', t, (s % 4 ? .1 : .2) + e * .16 + (turn ? s * .01 : 0), .15, 1.25, B.dry, .2
      );
      if (e > .3 && s % 4 === 0) B.hit('kick', t, .4 + e * .35);
      if (s === 0 && bar % 4 === 0) B.hit('crash', t, .24 + e * .2, -.2, 1, B.dry, .4);
      if (e > .5 && s % 2 === 0) B.hit('hat', t, .14, .3);
      // strings: short strokes, low and high
      B.note(hz(root, chord + 12 + tone(run[s])), t, len * 1.05, .14 + (s % 4 ? 0 : .05), {
        type: 'sawtooth', det: [-9, 0, 8], cut: [2100 + e * 1500, 700], a: .008, pan: -.25, wet: .35,
      });
      if (s % 2 === 0) B.note(low, t, len * 1.6, .27, { type: 'sawtooth', det: [-7, 7], cut: [900, 220], a: .008, bus: B.dry, wet: .15 });
      if (e > .45 || part > 1) B.note(
        hz(root, chord + 24 + tone(run[(s + 5) % 16])), t, len * .9, .045 + e * .03,
        { type: 'sawtooth', det: [-10, 10], cut: [5200, 1600], a: .006, pan: .35, wet: .5 }
      );
      // brass: long chords, then a theme
      if (s === 0 && bar % 2 === 0) for (const k of [...triad, 12]) B.note(hz(root, chord + k), t, len * 30, .05 + e * .035, {
        type: 'sawtooth', det: [-5, 6], cut: [260, 900 + e * 1500], sweep: len * 12, a: .35, hold: 1, r: .5, wet: .5, pan: (k - 6) * .05,
      });
      const theme = {
        0: [[0, 12, 6], [6, 15, 2], [8, 19, 8]], 1: [[0, 17, 4], [4, 15, 4], [8, 14, 8]], 2: [[0, 15, 6], [6, 19, 2], [8, 20, 8]],
        3: [[0, 19, 4], [4, 17, 4], [8, 15, 8]],
      }[(bar >> 1) % 4];
      if ((part % 2 || e > .55) && bar % 2 === 0) for (const [at, n, l] of theme)
        if (at === s) for (const o of e > .6 ? [0, 12] : [0]) B.note(hz(root, n + o), t, len * l * 1.02, .085 + e * .04, {
          type: 'sawtooth', det: [-4, 5], cut: [600, 2300 + e * 1500], sweep: .12, a: .03, hold: 1, r: .08, wet: .5, pan: .1,
        });
      if (s === 0 && (part > 1 || e > .7))
        for (const k of [12, 19, 24]) B.sing(
          hz(root, chord + k), t, len * 15.5, .05 + e * .03, (k - 18) * .05, [[720, 6, 1], [1150, 8, .5]]
        );
      if (e > .4 && turn && s > 11) B.hit('taiko', t, .5 + (s - 12) * .12, (s - 13.5) * .3, 1.6 - (s - 12) * .12);
    },
  },
};

export const LEN = f => 60 / (PIECES[f] || PIECES.s).bpm / 4;
// Sixteenth number i, sounding at time t
export function play(B, f, i, t, energy, wild) {
  const P = PIECES[f] || PIECES.s, len = 60 / P.bpm / 4, s = i % 16, bar = Math.floor(i / 16);
  if (s % 8 === 0) B.swell.gain.setTargetAtTime(.5 + energy * .5, t, .4);
  P.play(B, s, bar, t + (P.swing && s % 2 ? len * P.swing : 0), energy, {
    len, part: Math.floor(bar / 8) % 4, chord: P.chords[bar % P.chords.length], root: P.root, wild,
  });
}
