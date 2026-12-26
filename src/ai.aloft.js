// Computer opponent, part: the flying houses of the Elites. A house that is about to fall takes off, and a main building without ore moves on
import { BUILDINGS } from './data.js';

const hyp = Math.hypot, up = d => [...(d.w || []), ...(d.guns || [])].some(w => w.vs.includes('a'));

export const lifting = {
  // A place for a house around a point, looked for in a spiral
  room(e, x, y, far) {
    const id = e.def.house || e.def.id;
    const o = BUILDINGS[id].size % 2 ? .5 : 0;
    for (let k = 0; k < far * far * 1.6; k++) {
      const r = Math.sqrt(k) * .8, X = Math.round(x + Math.cos(k * 2.4) * r - o) + o, Y = Math.round(y + Math.sin(k * 2.4) * r - o) + o;
      if (!this.s.canPlace(this.pl, id, X, Y, false, e.id)) return { x: X, y: Y };
    }
    return null;
  },
  // The nearest place for a base that nobody has taken and that still has ore
  meadow(from) {
    const s = this.s;
    return s.map.bases.filter(b =>
      !s.list.some(e => e.kind === 'b' && e.def.hq && !e.dead && hyp(e.x - b.x, e.y - b.y) < 8)
        && s.list.some(e => e.kind === 'n' && e.t === 'ore' && !e.dead && hyp(e.x - b.x, e.y - b.y) < 11)
    ).sort((a, b) => this.dist(a, from) - this.dist(b, from))[0];
  },
  aloft() {
    const s = this.s, pl = this.pl, T = s.tick, foes = (e, r) => s.near(e.x, e.y, r, o => o.kind === 'u' && s.hostile(pl, o.pl) && !o.def.worker && !o.def.inert);
    for (const u of s.units(pl, u => u.def.house && !u.q.length && !(u.busy > T))) {
      if (foes(u, 14).length) continue; // not here
      const main = u.def.house === this.F.hq, at = main && this.meadow(u) || u, G = this.room(u, at.x, at.y, main && at !== u ? 7 : 14);
      if (G) s.orderLand(u.id, G.x, G.y);
    }
    for (const b of s.builds(pl, b => b.def.aloft && b.prog >= 1 && !(b.stun > T))) {
      if (b.hp < b.hpMax * .4 && T - b.hurtAt < 40) { // away from here, unless most of them can shoot upwards
        const l = foes(b, 11);
        if (!l.length || l.filter(o => up(o.def)).length > l.length * .5) continue;
        while (b.q.length) s.cancel(b.id);
        if (!s.takeOff(b.id)) continue;
        const fx = l.reduce((n, o) => n + o.x, 0) / l.length, fy = l.reduce((n, o) => n + o.y, 0) / l.length, L = hyp(b.x - fx, b.y - fy) || 1,
          c = v => Math.max(4, Math.min(s.N - 4, v));
        s.order([b.id], { t: 'move', x: c(b.x + (b.x - fx) / L * 17), y: c(b.y + (b.y - fy) / L * 17) });
        return;
      }
      if (b.def.hq && !b.q.length && T % 100 < 50 && this.mode === 'gather' && !(this.alarm > T - 400)
          && !s.list.some(e => e.kind === 'n' && e.t === 'ore' && !e.dead && hyp(e.x - b.x, e.y - b.y) < 11)) {
        const at = this.meadow(b), G = at && this.room(b, at.x, at.y, 7);
        if (G && !foes(at, 14).length && s.takeOff(b.id)) { s.orderLand(b.id, G.x, G.y); return; }
      }
    }
  },
};
