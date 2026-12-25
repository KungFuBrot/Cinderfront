// Computer opponent, part: outposts. Small parties take what lies on the way, and come back to win it back
const hyp = Math.hypot;

export const outposts = {
  // The outpost that is worth a walk: near, not guarded by more than we can send
  prize() {
    const s = this.s, foe = this.enemy(), T = s.tick;
    let best = null, bn = 1e9;
    for (const e of s.posts) {
      const ours = e.own >= 0 && !s.hostile(this.pl, e.own), d = this.dist(e);
      if (ours && !e.raid || this.shy?.id === e.id && T < this.shy.until) continue;
      if (d > hyp(e.x - foe.x, e.y - foe.y) * (T > 6000 ? 1.6 : 1.25)) continue; // that one is at their door
      let guard = 0;
      for (const r of this.seen?.values() || []) if (hyp(r.x - e.x, r.y - e.y) < 9) guard += r.m;
      const n = d + guard * 3 - (e.def.gives ? 14 : e.def.w ? 6 : 0) - (ours ? 15 : 0);
      if (n < bn) { bn = n; best = { e, guard }; }
    }
    return best;
  },
  // Called now and then. fit: who could go, power: what a unit is worth
  raids(fit, power) {
    const s = this.s, T = s.tick, P = this.party;
    if (!s.posts.length || this.L.passive || this.L.target) return;
    if (P) {
      const us = s.units(this.pl, u => P.ids.has(u.id)),
        e = P.e, ours = e.own >= 0 && !s.hostile(this.pl, e.own),
        calm = !us.some(u => T - u.hurtAt < 60 || T - u.shotAt < 60);
      let lost = false;
      if (us.length && !calm) {
        const x = us.reduce((n, u) => n + u.x, 0) / us.length,
          y = us.reduce((n, u) => n + u.y, 0) / us.length,
          [a, b] = this.odds(x, y, 10);
        lost = b > a * 1.5 + 1;
      }
      if (!us.length || lost || T > P.end || this.alarm > T - 25 && this.mode === 'gather' || calm && ours && e.cap >= 1) {
        // beaten or late: leave this one alone for a while
        if (!us.length || lost || T > P.end) this.shy = { id: e.id, until: T + 1500 };
        this.party = null;
        this.partyAt = T;
        const r = this.rallyPoint();
        if (us.length) s.order(us.map(u => u.id), { t: lost ? 'move' : 'amove', x: r.x, y: r.y });
        return;
      }
      const late = us.filter(u => !u.q.length && hyp(u.x - e.x, u.y - e.y) > 3.2 && !s.get(u.tgt));
      if (late.length) s.order(late.map(u => u.id), { t: 'amove', ...s.beside(e, late[0].x, late[0].y) });
      return;
    }
    if (this.mode !== 'gather' || T < this.L.raid * 20 || T - (this.partyAt ?? -9999) < this.L.rest * 20 || this.alarm > T - 200) return;
    const G = this.prize();
    if (!G) return;
    const can = fit.filter(u => s.holds(u) && !u.sieged && !u.def.only && !u.guest && !u.def.eat && u.hp > u.hpMax * .6).sort(
        (a, b) => power(a) - power(b) || this.dist(a, G.e) - this.dist(b, G.e)
      ),
      all = fit.reduce((n, u) => n + power(u), 0),
      need = Math.max(3.5, G.guard * 1.5 + 2), go = [];
    let n = 0;
    for (const u of can) if (n < need || go.length < 2) { go.push(u); n += power(u); }
    // not if the house would be empty afterwards, except in the first minutes, when nobody comes yet
    if (n < need || n > all * (T < 4800 ? 1 : .45)) return;
    this.party = { e: G.e, ids: new Set(go.map(u => u.id)), end: T + 1400 };
    s.order(go.map(u => u.id), { t: 'amove', ...s.beside(G.e, go[0].x, go[0].y) });
  },
};
