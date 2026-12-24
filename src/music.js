// The score, made by tools/music.py. Two tracks per faction, equally long and always in step: a calm one while you build, and one that is
// laid over it as soon as there is fighting.
// the files start this much before the loop, because decoders shift them by a few milliseconds
const LONG = { s: 40 * 240 / 92, m: 40 * 240 / 72, r: 48 * 240 / 108, e: 40 * 240 / 88, x: 32 * 240 / 66 },
  // seconds until it repeats
  LEAD = .25;

export class Score {
  heat = 0;
  constructor(ctx, out, decode) { Object.assign(this, { ctx, out, decode }); setInterval(() => this.step(.25), 250); }

  async play(f) {
    if (this.now === f) return;
    this.now = f;
    if (!f) return this.fade(1);
    const load = n => fetch(`music/${n}.mp3`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then(this.decode);
    let tapes;
    try {
      tapes = await Promise.all(f === 'x' ? [load(f)] : [load(f), load(f + '2')]);
    } catch { // no music is no reason to stop the game; the next call tries again
      if (this.now === f) this.now = null;
      return;
    }
    if (this.now !== f) return;
    const c = this.ctx, t = c.currentTime + .1;
    this.fade(1.8);
    this.on = tapes.map((buffer, i) => {
      const s = c.createBufferSource(), g = c.createGain();
      Object.assign(s, { buffer, loop: true, loopStart: LEAD, loopEnd: LEAD + LONG[f] });
      g.gain.value = 0;
      if (!i) g.gain.setTargetAtTime(1, t, .5);
      s.connect(g).connect(this.out);
      s.start(t, LEAD);
      return { s, g: g.gain };
    });
  }

  fade(sec) {
    const c = this.ctx, t = c.currentTime;
    for (const { s, g } of this.on || []) {
      g.cancelScheduledValues(t);
      g.setTargetAtTime(0, t, sec / 4);
      s.stop(t + sec);
    }
    this.on = null;
  }

  // The fight fades in quickly and leaves slowly
  step(dt) {
    this.heat = Math.max(0, this.heat - dt * .045);
    if (!this.on?.[1]) return;
    const k = Math.min(1, Math.max(0, (this.heat - .1) / .4)), war = k * k * (3 - 2 * k), t = this.ctx.currentTime;
    this.on[1].g.setTargetAtTime(war, t, war > (this.war || 0) ? .5 : 2);
    this.on[0].g.setTargetAtTime(1 - .3 * war, t, 1);
    this.war = war;
  }
}
