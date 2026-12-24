// Computer opponent, part: when to call in a favour (the abilities that come with the tiers of the main building)
import { specials, trains } from './data.js';

const hyp = Math.hypot;

export const favours = {
  // The place where most of something stands: [entity, weight], each worth val(e), counted within r
  thick(list, r, val) {
    let best = null, n = 0;
    for (const e of list) {
      const k = list.reduce((k, o) => k + (hyp(o.x - e.x, o.y - e.y) < r ? val(o) : 0), 0);
      if (k > n) { n = k; best = e; }
    }
    return [best, n];
  },
  favours() {
    const s = this.s, pl = this.pl, p = s.players[pl], T = s.tick;
    const ready = specials(this.f).filter(A => A.tier <= p.tier && (p.ready[A.id] || 0) <= T && !(A.en && p.res[1] < A.en * 2.4));
    if (!ready.length) return;
    const V = p.vis,
      foes = s.list.filter(e =>
        e.kind !== 'n' && !e.dead && !e.uid && !e.def.inert && !e.def.trap && s.hostile(pl, e.pl) && !s.players[e.pl].wild && V[s.ci(e.x, e.y)]),
      men = foes.filter(e => e.kind === 'u' && !e.def.worker), land = foes.filter(e => !e.def.air),
      ours = s.units(pl, u => !u.def.worker), fight = ours.filter(u => T - u.shotAt < 50 || T - u.hurtAt < 50),
      worth = e => (e.kind === 'b' ? (e.def.w ? 3 : 1.6) : Math.max(.5, e.def.sup)), go = (A, e) => e && s.special(pl, A.id, e.x, e.y);
    for (const A of ready) {
      let best, n;
      switch (A.id) {
        case 'overtime': {
          const busy = s.builds(pl, b => b.q.length && trains(b.def.id).length).length;
          if (busy > 1 || p.res[0] < 90) s.special(pl, A.id);
          break;
        }
        case 'surge': if (p.res[1] < 60 || p.en.volt < .9) s.special(pl, A.id); break;
        case 'tunnel':
        case 'cargo': // next to the enemy's guns, or where we are fighting anyway
          [best, n] = this.thick(fight.length ? men.filter(e => !e.def.air) : [], 4, worth);
          if (n > 6) go(A, best);
          break;
        case 'thunder':
        case 'grasp':
        case 'lance':
          [best, n] = this.thick(land, A.r, worth);
          if (n > (A.id === 'lance' ? 5 : 8)) go(A, best);
          break;
        case 'blackout':
          [best, n] = this.thick(fight.length > 3 ? foes : [], A.r, worth);
          if (n > 11) go(A, best);
          break;
        case 'frenzy':
          [best, n] = this.thick(fight, A.r, e => e.def.sup * (1.5 - e.hp / e.hpMax));
          if (n > 7) go(A, best);
          break;
        case 'bulwark':
          [best, n] = this.thick(fight.filter(e => T - e.hurtAt < 40), A.r, e => e.def.sup * (.4 + e.hp / e.hpMax));
          if (n > 11) go(A, best);
          break;
        case 'bloom': { // under our own feet at the front, or on the lawn of a neighbour
          const at = fight.length > 4 ? this.thick(fight, 4, e => e.def.sup)[0] : null;
          if (at && !at.def.air && !s.creep[s.ci(at.x, at.y)]) go(A, at);
          break;
        }
        case 'survey': { // look before we go
          const e = this.L.wise && T > 3 * 1200 && this.enemy();
          if (e && !V[s.ci(e.x, e.y)]) go(A, e);
          break;
        }
      }
    }
  },
};
