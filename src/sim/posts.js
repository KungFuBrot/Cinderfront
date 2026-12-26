// Sim, part: outposts. Things from before the war that still work, and belong to whoever keeps soldiers next to them.
// An outpost is a node of the map (kind 'n', t 'post'), so nobody shoots at it and it counts as nobody's house. own = player who holds it
// or -1, by = who is taking it, cap = how far it is held, 0 to 1
import { BUILDINGS, POST, DT } from '../data.js';
import { hyp } from './shared.js';

const STEP = 5; // ticks between two looks at who stands there

export const posts = {
  post(id, x, y) {
    const e = this.add({
      kind: 'n', t: 'post', def: BUILDINGS[id], x, y, px: x, py: y, r: 1, hp: 1, hpMax: 1, own: -1, by: -1, cap: 0, raid: 0, z: this.h(x, y),
    });
    this.stamp(x, y, 2, e.id);
    this.posts.push(e);
    return e;
  },
  // Who can hold an outpost: soldiers on the ground, no workers, no short-lived creatures and nothing wild
  holds(u) { return u.kind === 'u' && !u.def.air && !u.def.worker && !u.def.inert && !u.def.life && !this.players[u.pl].wild; },
  outposts() {
    const T = this.tick;
    if (T % STEP === 0) for (const e of this.posts) this.seize(e, STEP * DT);
    if (T % 10 === 0) for (const e of this.posts) if (e.own >= 0 && e.def.gives) {
      const p = this.players[e.own], [a, b] = e.def.gives;
      p.res[0] += a / 2;
      p.stats.mined += a / 2;
      if (p.f !== 'r') p.res[1] += b / 2; // energy of the robots: see power()
    }
  },
  seize(e, s) {
    let A = -1, two = false;
    for (const u of this.near(e.x, e.y, POST.r, u => this.holds(u))) { if (A < 0) A = u.pl; else if (this.hostile(A, u.pl)) two = true; }
    e.raid = 0;
    if (two) { e.raid = 1; return; } // while they fight over it, nothing changes
    if (A < 0 || e.own >= 0 && !this.hostile(A, e.own)) { // nobody wants it: back to how it was
      e.cap = e.own >= 0 ? Math.min(1, e.cap + s / POST.lose) : Math.max(0, e.cap - s / POST.take);
      return;
    }
    e.raid = 1;
    if (e.own >= 0) {
      if (e.cap >= 1) this.ev('raid', { id: e.id, x: e.x, y: e.y, pl: e.own, by: A });
      e.cap -= s / POST.lose;
      if (e.cap > 0) return;
      this.ev('post', { id: e.id, x: e.x, y: e.y, own: -1, was: e.own, by: A });
      e.own = -1;
      e.by = A;
      e.cap = 0;
    } else if (e.by !== A && e.cap > 0) e.cap = Math.max(0, e.cap - s / POST.lose);
    else {
      e.by = A;
      e.cap += s / POST.take;
      if (e.cap < 1) return;
      e.cap = 1;
      e.own = A;
      this.ev('post', { id: e.id, x: e.x, y: e.y, own: A, was: -1, by: A });
    }
  },
  // A free spot next to an outpost, on the side of (x, y)
  beside(e, x, y) {
    const a = Math.atan2(y - e.y, x - e.x), [X, Y] = this.freeSpot(e.x + Math.cos(a) * 2.2, e.y + Math.sin(a) * 2.2);
    return { x: X, y: Y };
  },
};
