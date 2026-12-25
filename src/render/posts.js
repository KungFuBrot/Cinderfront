// View, part: outposts, and what it looks like when one changes hands
import { DT, POST } from '../data.js';

const R = Math.random, NOBODY = [.36, .34, .31];

export const outposts = {
  drawPost(e, st, x, g, z, dt, near, ring) {
    if (!this.shows(e) || !near(x, z)) return;
    const s = this.sim, held = e.own >= 0, b = this.model(e.def.id), c = held ? this.teamCol(e.own) : NOBODY, M = b.M;
    // nobody there: it sleeps, only the wind moves it
    st.wk += ((held ? 1 : 0) - st.wk) * Math.min(1, dt * 1.4);
    st.t = (st.t || st.seed * 20) + dt * (.03 + .97 * st.wk);
    const ta = (e.yaw ?? st.seed * 6) - (st.tw ??= st.seed * 6);
    st.tw += Math.atan2(Math.sin(ta), Math.cos(ta)) * Math.min(1, dt * 12);
    if (e.sel) ring(x, g, z, 1.7, 0xffd84a);
    const u = this.uP ||= {};
    Object.assign(u, { t: st.t, w: 0, mv: 0, a: (s.tick + this.alpha - e.shotAt) * DT, wk: st.wk, sg: 0, tw: st.tw, aim: 0, shots: 0 });
    const mats = this.solve(b, x, g, z, 0, M.sc || 1, u);
    this.put(b, mats, c, 999, Math.max(0, st.fl || 0), .45 * (1 - st.wk), st.seed);
    st.fl = Math.max(0, (st.fl || 0) - dt);
    if (!this.lit(x, z) || !held) return;
    if (M.signs) this.signs(M, mats, st, dt, st.wk);
    if (M.smoke && R() < dt * 5 * st.wk)
      for (const [a, h, k, r] of M.smoke) this.pSmoke.add(x + a, g + h, z + k, .3, 1.2, .1, 2, r, r * 5, .13, .12, .115, .45);
  },
  // Somebody has taken it, or it is nobody's again
  flagged(e) {
    if (!this.lit(e.x, e.y)) return;
    const p = this.sim.byId.get(e.id), g = this.groundY(e.x, e.y),
      c = e.own < 0 ? [.6, .55, .48] : this.teamCol(e.own), st = this.st.get(e.id);
    if (st) st.fl = e.own < 0 ? 0 : .6;
    this.wave(e.x, g, e.y, POST.r * 1.15, c, .7, 1);
    this.glow(e.x, e.y, 5, c, .6, .7);
    if (e.own < 0) { this.smoke(e.x, g + .4, e.y, .8, 4); return; }
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * 6.283;
      this.pAdd.add(
        e.x + Math.cos(a) * 1.5, g + .3, e.y + Math.sin(a) * 1.5, 0, 2.2 + R() * 2.4, 0, .9 + R() * .5, .12, .02,
        ...c.map(v => v * 1.6 + .1), 1
      );
    }
    this.spark(e.x, g + p.def.size * .8, e.y, 14, [1, .8, .45], 3.4, .12);
  },
};
