// Unit voices: one mp3 per faction with all its lines, plus a json that says where each line starts.
// Made by tools/voices.py. They stay rare on purpose: one voice at a time, a pause after every line,
// and most orders are carried out in silence.
import { clip, decode, vol } from './audio.js';

// Kinds of lines: s = selected, o = ordered to move, a = ordered to attack, r = ready for duty, x / y = siege mode on / off, c / n / k =
// the Spectre vanishes, aims, marks a target
const GAP = { off: [1e9, 0], rare: [10, .2], normal: [5, .35] }; // seconds of silence between lines, share of orders that are answered
const base = id => id.replace(/_[b-d]$/, ''); // people come in several shapes, each with a voice of its own
const now = () => performance.now() / 1000, last = {}, pack = {};
let on = null, stop = null, until = 0, seen = '', seenAt = -99;

export const voice = {
  mode: localStorage.cfVoice || 'normal',
  set(m) {
    this.mode = localStorage.cfVoice = m;
    if (m === 'off') this.hush();
  },
  hush() { stop?.(); on = stop = null; },
  talking: id => (on && base(on) === base(id) ? 1 : 0),
  async load(f) {
    if (pack[f]) return;
    pack[f] = { lines: {} };
    // no sound is no reason to stop the game
    try {
      const [lines, raw] = await Promise.all([
        fetch(`voice/${f}.json`).then(r => r.json()), fetch(`voice/${f}.mp3`).then(r => r.arrayBuffer()),
      ]);
      pack[f] = { lines, buf: await decode(raw) };
    } catch {
      delete pack[f];
    }
  },
  // must: a line the player asked for, such as siege mode. It only waits for the current line to end.
  say(id, kind, must) {
    if (!pack[id[0]]) { this.load(id[0]); return false; } // a captured machine or a tamed mutant: next time it will answer
    const P = pack[id[0]];
    if (!P.lines[id]) id = base(id);
    const l = P?.lines[id]?.[kind], t = now(), [gap] = GAP[this.mode];
    if (!l || !P.buf || this.mode === 'off' || vol.sfx < .02 || on || t < (must ? until - gap + .5 : until)) return false;
    let i = Math.floor(Math.random() * l.length);
    if (l.length > 1 && i === last[id + kind]) i = (i + 1) % l.length;
    last[id + kind] = i;
    stop = clip(P.buf, l[i][0], l[i][1]);
    if (!stop) return false;
    on = id;
    until = t + l[i][1] + gap;
    const me = stop;
    setTimeout(() => { if (stop === me) on = stop = null; }, l[i][1] * 1000);
    return true;
  },
  // A click on the same kind of unit again stays quiet for a while
  select(id) {
    const t = now();
    if (id === seen && t - seenAt < 20) return;
    if (this.say(id, 's')) { seen = id; seenAt = t; }
  },
  order(id, attack) { if (Math.random() < GAP[this.mode][1] && !this.say(id, attack ? 'a' : 'o') && attack) this.say(id, 'o'); },
};
