// Sim, part: buildings of the Elites that take off. The main building and everything that calls units can leave the ground, fly to another
// place and set down there. It stays one and the same body with the same number, only what it is changes: a house, or something that flies.
// In the air it can do nothing but move, and only those who can shoot upwards can hurt it
import { ALOFT, BUILDINGS, DEF, TICK } from '../data.js';
import { hyp } from './shared.js';

export const aloft = {
  // Everything that counts as a home, on the ground or in the air
  homes(pl) { return this.list.filter(e => !e.dead && e.pl === pl && (e.kind === 'b' ? !e.def.trap : e.def.house)); },
  takeOff(bid) {
    const b = this.get(bid), T = this.tick;
    if (!b || b.kind !== 'b' || !b.def.aloft || b.prog < 1 || b.stun > T) return false;
    if (b.q.length) return this.err(b.pl, 'Finish or cancel what is being made here first');
    const d = DEF[b.def.id + '_aloft'];
    this.stamp(b.x, b.y, b.def.size, 0);
    Object.assign(b, { kind: 'u', def: d, r: d.r, gx: b.x, gy: b.y, busy: T + ALOFT.up * TICK, tgt: 0, wp: null, best: 0 });
    this.ev('aloft', { id: b.id, x: b.x, y: b.y, size: BUILDINGS[d.house].size, pl: b.pl });
    this.count();
    return true;
  },
  orderLand(uid, x, y, queue) {
    const u = this.get(uid);
    if (!u?.def.house) return false;
    const bad = this.canPlace(u.pl, u.def.house, x, y, false, uid);
    if (bad) return this.err(u.pl, bad);
    this.order([uid], { t: 'land', x, y }, queue);
    return true;
  },
  // Once it hangs over the spot it sinks. What walked there meanwhile is pushed aside, what was built there makes it stay up.
  // Returns true if the order is done
  setDown(u, o) {
    const T = this.tick, id = u.def.house;
    if (!o.at) {
      if (!this.go(u, o.x, o.y, .35)) return false;
      const bad = this.canPlace(u.pl, id, o.x, o.y, false, u.id);
      if (bad) { this.err(u.pl, bad); return true; }
      o.at = T + ALOFT.down * TICK;
      this.ev('sink', { id: u.id, x: o.x, y: o.y, size: BUILDINGS[id].size, pl: u.pl });
    }
    u.x += (o.x - u.x) * .3;
    u.y += (o.y - u.y) * .3;
    if (T < o.at) return false;
    const bad = this.canPlace(u.pl, id, o.x, o.y, false, u.id), d = BUILDINGS[id];
    if (bad) { this.err(u.pl, bad); return true; }
    Object.assign(u, { kind: 'b', def: d, r: d.r, x: o.x, y: o.y, ang: 0, q: [], move: 0, tgt: 0, wp: null });
    this.stamp(u.x, u.y, d.size, u.id);
    this.ev('touch', { id: u.id, x: u.x, y: u.y, size: d.size, pl: u.pl });
    this.count();
    return false; // there is no queue any more
  },
};
