// Sim, part: commands, used by player, AI and missions
import {
  BUILDINGS, HIDE, FACTIONS, UNITS, trains, MAX_SUPPLY, DEF, UPGRADES, upCost, upTime, ABILITIES, TICK, WRECK, GRID, ORBIT, TIER, ROMAN,
  STUDY, bill
} from '../data.js';
import { hyp, has, fuel } from './shared.js';

export const orders = {
  order(ids, o, queue) {
    const us = ids.map(i => this.get(i)).filter(u => u && u.kind === 'u');
    if (!us.length) return;
    const ground = o.t === 'move' || o.t === 'amove' || o.t === 'patrol';
    let slots = null;
    if (ground) { // spread the group around the target point
      slots = this.formation(us, o);
    }
    for (const [u, s] of slots || us.map(u => [u, null])) {
      const n = { ...o };
      if (s) {
        n.x = s[0];
        n.y = s[1];
        n.size = us.length;
        if (us.length > 1) n.via = [o.x, o.y];
        if (o.t === 'patrol') { n.x0 = u.x; n.y0 = u.y; }
      }
      if ((o.t === 'gather' && !u.def.worker) || (o.t === 'enter' && !u.def.foot)) {
        const e = this.get(o.id);
        n.t = 'move';
        n.x = e.x;
        n.y = e.y;
      }
      if (u.def.house && !['move', 'land', 'stop'].includes(o.t)) { if (ground) n.t = 'move'; else continue; }
      if ((o.t === 'repair' || o.t === 'salvage') && !(u.def.worker && u.def.f === 's')) continue;
      if (u.sieged && ['move', 'follow', 'amove', 'patrol'].includes(n.t)) continue; // stays where it is and keeps firing
      if (!queue || o.t === 'stop') {
        this.release(u);
        u.q = [];
        u.tgt = 0;
        u.wp = null;
        u.food = null;
        u.fast = 0;
        u.best = 0;
      }
      if (o.t === 'stop') {
        u.gx = u.x;
        u.gy = u.y;
        continue;
      }
      u.q.push(n);
    }
  },
  release(u) {
    const o = u.q[0];
    if (o?.t === 'gather') {
      const n = this.get(o.node || o.id);
      if (n && n.busy === u.id) n.busy = 0;
    }
    u.mine = 0;
  },
  // self: a flying house that wants to come down here
  canPlace(pl, id, x, y, ignoreFog, self) {
    const d = BUILDINGS[id], s = d.size, x0 = Math.round(x - s / 2), y0 = Math.round(y - s / 2),
      p = this.players[pl], N = this.N, W = N + 1;
    if (x0 < 2 || y0 < 2 || x0 + s > N - 2 || y0 + s > N - 2) return 'Outside the map';
    if (d.only && !p.open && this.list.some(e => (e.def === d || e.def?.house === id) && e.pl === pl && !e.dead && e.id !== self)) return 'You can only have one at a time';
    const h0 = this.map.H[y0 * W + x0];
    if (!d.steep) for (let j = 0; j <= s; j++)
      for (let i = 0; i <= s; i++) if (Math.abs(this.map.H[(y0 + j) * W + x0 + i] - h0) > .05) return 'Ground is not level';
    let creep = 0;
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const c = (y0 + j) * N + x0 + i;
      if (this.occ[c] || this.map.cliff[c]) return 'Space is blocked';
      if (this.map.reachable && !this.map.reachable[c]) return 'Nobody can get there';
      if (!ignoreFog && !p.seen[c]) return 'Area is unexplored';
      if (this.creep[c]) creep++;
    }
    if (d.hq)
      for (const e of this.list) if (e.kind === 'n' && e.t !== 'post' && !e.dead && hyp(e.x - x, e.y - y) < 5.4) return 'Too close to resources';
    if (p.open) return null; // the proving ground asks for no permits
    if (d.f === 'm' && !d.free && creep < (d.near ? 1 : s * s)) return 'Needs overgrown ground';
    if (d.tie
        && !this.list.some(e => e.kind === 'b' && e.pl === pl && !e.dead && e.prog >= 1 && !e.def.w && hyp(e.x - x, e.y - y) < d.tie))
      return 'Too far from your other buildings';
    if (d.trap) {
      const T = this.list.filter(e => e.kind === 'b' && e.pl === pl && e.def.trap && !e.dead);
      if (T.some(e => hyp(e.x - x, e.y - y) < 1.4)) return 'Too close to another trap';
      if (T.length >= HIDE.traps) return `No more than ${HIDE.traps} traps`;
    }
    return null;
  },
  pay(pl, c, quiet) {
    const p = this.players[pl];
    c = bill(p.f, c);
    const no = p.res[0] < c[0] ? 'ore' : p.res[1] < c[1] ? FACTIONS[p.f].second : 0;
    if (no) return quiet ? false : this.err(pl, `Not enough ${no}`);
    p.res[0] -= c[0];
    p.res[1] -= c[1];
    return true;
  },
  orderBuild(uid, id, x, y, queue) {
    const u = this.get(uid);
    if (!u) return false;
    const d = BUILDINGS[id];
    if (!this.may(u.pl, d)) return this.err(u.pl, `Requires: ${this.lacks(u.pl, d)}`);
    const bad = this.canPlace(u.pl, id, x, y);
    if (bad) return this.err(u.pl, bad);
    this.order([uid], { t: 'build', def: id, x, y }, queue);
    return true;
  },
  train(bid, uid, quiet) {
    const b = this.get(bid), d = UNITS[uid];
    if (!b || b.prog < 1 || !trains(b.def.id).includes(d)) return false;
    const p = this.players[b.pl], no = m => (quiet ? false : this.err(b.pl, m)), pod = p.f === 'm' && !b.def.cradle;
    if (!this.may(b.pl, d)) return no(`Requires: ${this.lacks(b.pl, d)}`);
    if (d.only && this.taken(b.pl, uid)) return no(`Only one ${d.n} at a time`);
    if (pod ? this.pods(b.pl).length >= this.slots(b.pl) : b.q.length >= 5) return no(
      pod ? 'No room for another pod: spread the overgrowth' : 'Queue is full'
    );
    if (p.sup + this.supOf(d) > p.cap) return no(
      p.cap >= MAX_SUPPLY ? 'Supply limit reached' : `More supply needed: ${BUILDINGS[FACTIONS[p.f].supply].n}`
    );
    if (!this.pay(b.pl, d.cost, quiet)) return false;
    if (pod) return this.sprout(b, d);
    b.q.push({ u: uid, t: 0, T: d.t });
    if (b.loop) b.loop = uid;
    this.count();
    return true;
  },
  // Super units: does the player have one already, on the field, in the making or on its way?
  taken(pl, id) {
    if (this.players[pl].open) return false;
    return this.list.some(e => !e.dead && e.pl === pl && (e.def.id === id || e.uid === id || e.q?.some?.(j => j.u === id)))
      || [...this.drops, ...this.orbit].some(d => d.pl === pl && d.def === id);
  },
  supOf(d) { return d.sup * (d.pair || 1) + (d.with ? DEF[d.with[0]].sup * d.with[1] : 0); },
  research(bid, up) {
    const b = this.get(bid);
    if (!b || b.prog < 1 || !b.def.up) return false;
    const p = this.players[b.pl], l = p.up[up];
    if (l >= UPGRADES[up].max || p.busy[up]) return false;
    if (p.tier <= l) return this.err(b.pl, `Requires: ${BUILDINGS[FACTIONS[p.f].hq].n} ${ROMAN[l + 1]}`);
    if (b.q.length >= 5) return this.err(b.pl, 'Queue is full');
    if (!this.pay(b.pl, upCost(l))) return false;
    p.busy[up] = true;
    b.q.push({ up, t: 0, T: upTime(l) });
    return true;
  },
  // Abilities: whoever has not learned one cannot use it
  knows(e, ab) { const p = this.players[e.pl]; return e.kind === 'b' || e.def.f !== p.f || !!ABILITIES[ab].free || !!p.know[ab]; },
  study(bid, ab) {
    const b = this.get(bid), p = b && this.players[b.pl], l = p && STUDY[p.f][ab];
    if (!l || b.prog < 1 || l.at !== b.def.id || p.know[ab] || p.busy[ab]) return false;
    if (p.tier < l.tier) return this.err(b.pl, `Requires: ${BUILDINGS[FACTIONS[p.f].hq].n} ${ROMAN[l.tier]}`);
    if (b.q.length >= 5) return this.err(b.pl, 'Queue is full');
    if (!this.pay(b.pl, l.cost)) return false;
    p.busy[ab] = true;
    b.q.push({ ab, t: 0, T: l.t });
    return true;
  },
  cancel(bid, i) {
    const b = this.get(bid);
    if (!b) return;
    const p = this.players[b.pl];
    if (b.prog < 1) {
      const c = bill(p.f, b.uid ? UNITS[b.uid].cost : b.def.cost);
      p.res[0] += Math.floor(c[0] * .75);
      p.res[1] += Math.floor(c[1] * .75);
      this.kill(b, null, true);
      return;
    }
    b.loop = null;
    const j = b.q[i ?? b.q.length - 1];
    if (!j) return;
    b.q.splice(b.q.indexOf(j), 1);
    const c = bill(p.f, j.u ? UNITS[j.u].cost : j.tier ? TIER.cost[j.tier] : j.ab ? STUDY[p.f][j.ab].cost : upCost(p.up[j.up]));
    p.res[0] += c[0];
    p.res[1] += c[1];
    if (j.up || j.ab) p.busy[j.up || j.ab] = false;
    this.count();
  },
  // Assembly lines: build the same again and again, or stop that. Returns false if there is nothing to repeat
  keepOn(ids, on) {
    const l = ids.map(i => this.get(i)).filter(b => b?.def.line);
    for (const b of l) b.loop = on ? b.q[0]?.u || b.run?.u || null : null;
    return !on || l.some(b => b.loop) || this.err(l[0]?.pl, 'Build one first, then the line repeats it');
  },
  setRally(bid, x, y, id) {
    const b = this.get(bid);
    if (b) b.rally = { x, y, id };
  },
  // Fire an ability. Self abilities hit the whole selection, point abilities use the closest ready unit.
  ability(ids, ab, x, y, queue) {
    const A = ABILITIES[ab],
      can = ids.map(i => this.get(i)).filter(u => u && u.def.ab?.includes(ab)),
      ready = can.filter(u => (u.ab[ab] || 0) <= this.tick && !(u.kit > this.tick) && this.knows(u, ab)); // nobody does anything while it lies there in pieces
    if (!ready.length) {
      if (can[0] && !this.knows(can[0], ab)) this.err(can[0].pl, `${A.n} has to be researched first`);
      return false;
    }
    const p = this.players[ready[0].pl];
    if (A.en && p.res[fuel(p)] < A.en) return this.err(p.id, `Not enough ${FACTIONS[p.f].second || 'ore'}`);
    if (A.ore && p.res[0] < A.ore) return this.err(p.id, 'Not enough ore');
    if (A.set) { this.cast(ready[0], ab, ready[0].x, ready[0].y); return true; }
    if (A.type === 'self') { ready.forEach(u => this.cast(u, ab, u.x, u.y)); return true; }
    // buildings act at any distance
    if (ready[0].kind === 'b') {
      const b = ready[0];
      if (ab === 'sunfall') {
        if (!p.seen[this.ci(x, y)]) return this.err(b.pl, 'Explore the target first');
      } else if (!p.vis[this.ci(x, y)]) return this.err(b.pl, 'You have to see the target');
      this.cast(b, ab, x, y);
      return true;
    }
    if (ab === 'jump' && !p.seen[this.ci(x, y)]) return this.err(p.id, 'Explore the target first');
    const go = u => {
      if (!queue) { this.release(u); u.q = []; }
      u.q.push({ t: 'cast', ab, x, y });
    };
    if (A.each) ready.forEach(go);
    else go(ready.sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y))[0]);
    return true;
  },
  // The flagship has gathered enough: it is gone here, and there
  leapt(u) {
    const { x, y } = u.jump;
    this.ev('jump', { id: u.id, x0: u.x, y0: u.y, x, y, pl: u.pl });
    u.x = u.px = u.gx = x;
    u.y = u.py = u.gy = y;
    u.wp = null;
    u.tgt = 0;
    u.jump = null;
  },
  // Somebody becomes something else and stays who it is: same number, same wounds, same orders. On the way down it comes as a blow
  morph(u, A) {
    const T = this.tick, d = DEF[u.def.jet || u.def.base];
    Object.assign(u, {
      def: d, r: d.r * u.scale, busy: T + A.t * TICK, cd: Math.max(u.cd, 1), charge: 0, guns: undefined, tgt: 0, wp: null, best: 0, v: 0, vx: 0, vy: 0, gx: u.x, gy: u.y,
    });
    if (d.air) return;
    this.later(1, () => {
      if (u.dead) return;
      this.ev('slam', { id: u.id, x: u.x, y: u.y, r: A.r });
      for (const e of this.near(u.x, u.y, A.r, e => this.hostile(u.pl, e.pl) && !e.def.air && !e.def.inert)) {
        this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: A.dmg, fx: 'smash' });
        this.knock(e, u.x, u.y, 1.4);
        this.damage(e, A.dmg, u.id, u.pl);
      }
    });
  },
  cast(u, ab, x, y) {
    const A = ABILITIES[ab], T = this.tick, p = this.players[u.pl];
    if (A.en) {
      if (p.res[fuel(p)] < A.en) return;
      p.res[fuel(p)] -= A.en;
    }
    if (A.ore) p.res[0] -= A.ore;
    u.ab[ab] = T + A.cd * TICK;
    if (ab === 'sear' || ab === 'dragonfire') {
      const a = Math.atan2(y - u.y, x - u.x);
      x = u.x + Math.cos(a) * A.rg;
      y = u.y + Math.sin(a) * A.rg;
    }
    this.ev('cast', { ab, id: u.id, x, y, x0: u.x, y0: u.y, pl: u.pl, r: A.r });
    if (ab === 'stim') {
      if (u.hp > A.hp + 2) { u.hp -= A.hp; u.stim = T + 6 * TICK; }
    } else if (ab === 'vent') for (const e of this.near(u.x, u.y, A.r, e => this.hostile(u.pl, e.pl) && !e.def.air)) {
      if (e.def.inert) continue;
      e.slow = T + 60;
      this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: A.dmg, fx: 'vent' });
      this.damage(e, A.dmg, u.id, u.pl);
    }
    else if (ab === 'snare') for (const e of this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl))) e.snare = T + 100;
    else if (ab === 'leap') {
      const d = hyp(x - u.x, y - u.y) || 1;
      let k = Math.min(1, A.rg / d);
      while (k > .05 && !this.clear(u.x, u.y, u.x + (x - u.x) * k, u.y + (y - u.y) * k, .1)) k *= .7;
      u.leap = { t: 0, x0: u.x, y0: u.y, x: u.x + (x - u.x) * k, y: u.y + (y - u.y) * k };
    } else if (ab === 'pool') this.zones.push({ k: ab, x, y, r: A.r, end: T + 100, dps: A.dps, pl: u.pl, ground: 1, hot: u.def.w[0].fx === 'resin' });
    else if (ab === 'detonate') {
      const w = u.def.w[0];
      this.land({ w, src: u.id, pl: u.pl, mul: 1 + .1 * this.players[u.pl].up.atk }, null, u.x, u.y);
      this.kill(u, null);
    } else if (ab === 'stampede') {
      u.dash = T + 60;
      u.trample = T + 60;
    } else if (ab === 'siege') {
      u.sieged = !u.sieged;
      u.siegeAt = T;
      u.busy = T + 30;
      u.q = [];
      u.cd = Math.max(u.cd, 1.5);
      u.gx = u.x;
      u.gy = u.y;
    } else if (ab === 'dance') u.dash = u.whirl = T + A.t * TICK;
    else if (ab === 'morph') this.morph(u, A);
    else if (ab === 'brood') for (let i = 0; i < 4; i++) {
      const b = this.spawn('m_brood', u.pl, u.x + Math.cos(i * 1.57) * 1.2, u.y + Math.sin(i * 1.57) * 1.2, { ang: u.ang });
      b.q = u.q.filter(o => o.t === 'amove').map(o => ({ ...o }));
    }
    else if (ab === 'net') for (const e of this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl))) {
      e.slow = T + 80;
      if (e.def.f === 'm' && !e.def.air && !has(e.def, 'massive') && !e.def.life && e.def.sup <= WRECK.tameSup
          && (this.players[e.pl].wild || e.hp < e.hpMax * WRECK.tame))
        this.tame(e, u.pl);
    }
    else if (ab === 'hurl') for (const e of this.near(u.x, u.y, A.r + u.r, e => this.hostile(u.pl, e.pl) && !e.def.air && !e.def.inert)) {
      this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: A.dmg, fx: 'smash' });
      this.knock(e, u.x, u.y, 2.6);
      this.damage(e, A.dmg, u.id, u.pl);
    }
    else if (ab === 'scorch') {
      const n = this.burn(u.x, u.y, A.r, GRID.ash);
      if (n) this.energy(u, n * GRID.plant * .7, u.x, u.y);
    } else if (ab === 'brace') u.brace = T + 100;
    else if (ab === 'swarm') u.dash = T + 50;
    else if (ab === 'allguns') u.rage = T + 100;
    else if (ab === 'dominate') {
      const e = this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl) && !e.def.only && !e.def.house && !e.def.life && this.sees(u.pl, e)).sort(
        (a, b) => b.def.sup - a.def.sup
      )[0];
      if (e && this.tame(e, u.pl, 1)) this.ev('mind', { x0: u.x, y0: u.y, x: e.x, y: e.y, id: u.id, to: e.id });
      else {
        u.ab[ab] = T + 40;
        p.res[fuel(p)] += A.en;
      }
    } else if (ab === 'sap') for (const e of this.near(u.x, u.y, A.r, e => e.kind === 'u' && e.pl === u.pl && !e.def.inert)) e.hp = Math.min(e.hpMax, e.hp + e.hpMax * A.heal);
    else if (ab === 'wither') {
      this.zones.push({ k: ab, x, y, r: A.r, from: T + TICK, end: T + (1 + A.t) * TICK, dps: A.dps, pl: u.pl, sip: u.id });
      this.later(1.5, () => this.burn(x, y, A.r, A.ash));
      for (const q of this.players) if (this.hostile(u.pl, q.id)) this.ev('marked', { pl: q.id, x, y, ab });
    } else if (ab === 'scream') for (const e of this.near(u.x, u.y, A.r + u.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl) && !e.def.inert)) {
      if (has(e.def, 'mech')) e.slow = T + 80; else e.stun = T + (e.def.only ? 20 : 60);
    }
    else if (A.set) {
      p.mode = ab;
      for (const b of this.builds(u.pl, b => b.def.hq)) for (const a of ['hunt', 'burn', 'endure']) b.ab[a] = T + A.cd * TICK;
    } else if (ab === 'recall') u.lift = T + ORBIT.up * TICK;
    else if (ab === 'cloak') u.veil = T + A.t * TICK;
    else if (ab === 'snipe') {
      const e = this.near(x, y, A.r, e => e.kind === 'u' && this.hostile(u.pl, e.pl) && !e.def.inert && this.sees(u.pl, e)).sort(
        (a, b) => b.def.cost[0] + b.def.cost[1] - a.def.cost[0] - a.def.cost[1] || b.hp - a.hp
      )[0];
      if (!e) {
        u.ab[ab] = T + 10;
        p.res[fuel(p)] += A.en;
      } else {
        u.shotAt = T;
        u.shots++;
        u.cd = u.def.w[0].cd;
        this.ev('shot', { id: u.id, to: e.id, fx: 'sniper', x: u.x, y: u.y, tx: e.x, ty: e.y, air: false, tair: !!e.def.air, v: 0, big: 1 });
        this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: A.dmg, fx: 'sniper' });
        this.damage(e, A.dmg, u.id, u.pl);
      }
    } else if (ab === 'strike') {
      u.mark = {
        x, y, at: T + A.t * TICK, z: { k: ab, x, y, r: A.r, from: T + A.t * TICK, end: T + A.t * TICK, dps: 1, pl: u.pl, ground: 1 },
      };
      this.zones.push(u.mark.z);
      u.aim = Math.atan2(y - u.y, x - u.x);
      for (const q of this.players) if (this.hostile(u.pl, q.id)) this.ev('marked', { pl: q.id, x, y });
    } else if (ab === 'dawn') {
      const e = this.near(x, y, A.r, e => e.kind !== 'n' && this.hostile(u.pl, e.pl) && !e.def.inert && this.sees(u.pl, e)).sort(
        (a, b) => b.hp - a.hp
      )[0];
      if (!e) {
        u.ab[ab] = T + 10;
        p.res[fuel(p)] += A.en;
      } else {
        u.mark = { x: e.x, y: e.y, at: T + A.t * TICK, to: e.id, z: { end: 0 } };
        u.aim = Math.atan2(e.y - u.y, e.x - u.x);
        for (const q of this.players) if (this.hostile(u.pl, q.id)) this.ev('marked', { pl: q.id, x: e.x, y: e.y });
      }
    } else if (ab === 'unite') {
      const e = this.near(x, y, A.r, e => e.kind !== 'n' && this.hostile(u.pl, e.pl) && !e.def.inert && !e.def.air && this.sees(u.pl, e)).sort(
        (a, b) => b.hp - a.hp
      )[0];
      if (!e) {
        u.ab[ab] = T + 10;
        p.res[fuel(p)] += A.en;
      } else {
        const at = T + A.t * TICK, l = this.near(u.x, u.y, A.link, q =>
          q !== u && q.pl === u.pl && q.def === u.def && !q.mark && !q.lend && !(q.stun > T) && !q.lift && (q.ab[ab] || 0) <= T).slice(0, A.crew);
        for (const q of l) {
          q.ab[ab] = u.ab[ab];
          q.lend = { to: u.id, at: at + 2 };
          q.busy = at + 2;
          q.v = q.vx = q.vy = 0;
        }
        u.mark = { x: e.x, y: e.y, at, to: e.id, crew: l.map(q => q.id), z: { end: 0 } };
        u.aim = Math.atan2(e.y - u.y, e.x - u.x);
        u.v = u.vx = u.vy = 0;
      }
    } else if (ab === 'ion') for (const e of this.near(x, y, A.r, e => this.hostile(u.pl, e.pl) && !e.def.inert)) {
      if (e.kind === 'b' || has(e.def, 'mech')) e.stun = T + (has(e.def, 'massive') ? 45 : 80);
      else e.slow = T + 80;
    }
    else if (ab === 'sunfall') {
      const at = T + A.t * TICK;
      u.arm = T;
      this.nukes.push({ x0: u.x, y0: u.y, x, y, t0: T, at, pl: u.pl, r: A.r });
      this.zones.push({ k: ab, x, y, r: A.r, from: at, end: at, dps: 1, pl: u.pl });
      this.ev('launch', { x0: u.x, y0: u.y, x, y, pl: u.pl });
    } else if (ab === 'sear') {
      const dx = (x - u.x) / A.rg, dy = (y - u.y) / A.rg;
      for (let i = 1; i <= A.rg; i++) this.burn(u.x + dx * i, u.y + dy * i, .8, 20);
      for (const e of this.near(u.x + dx * 4, u.y + dy * 4, 6, e => this.hostile(u.pl, e.pl) && !e.def.air && !e.def.inert)) {
        const X = e.x - u.x, Y = e.y - u.y, k = X * dx + Y * dy;
        if (k < -e.r || k > A.rg + e.r || Math.abs(X * dy - Y * dx) > A.r + e.r) continue;
        this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: A.dmg, fx: 'sweep' });
        this.damage(e, A.dmg, u.id, u.pl);
      }
    } else if (ab === 'dragonfire') {
      const dx = (x - u.x) / A.rg, dy = (y - u.y) / A.rg, line = [];
      for (let i = 2; i <= A.rg; i += 2) line.push([u.x + dx * i, u.y + dy * i]);
      for (const e of this.near(u.x + dx * 5, u.y + dy * 5, 7, e => e.kind !== 'n' && !e.def.inert && e !== u)) {
        const X = e.x - u.x, Y = e.y - u.y, k = X * dx + Y * dy;
        if (k < -e.r || k > A.rg + e.r || Math.abs(X * dy - Y * dx) > A.r + e.r) continue;
        if (this.hostile(u.pl, e.pl)) {
          this.ev('hurt', { id: e.id, by: u.id, x: u.x, y: u.y, d: A.dmg, fx: 'breath' });
          this.damage(e, A.dmg, u.id, u.pl);
        } else if (e.pl === u.pl && e.kind === 'u' && has(e.def, 'bio')) e.hp = Math.min(e.hpMax, e.hp + A.heal);
      }
      for (const [X, Y] of line) this.zones.push({ k: 'blaze', x: X, y: Y, r: A.r, end: T + A.t * TICK, pl: u.pl, ground: 1, lit: A.fire });
      this.later(A.t, () => { for (const [X, Y] of line) this.green(X, Y, A.lawn, A.last, u.pl); });
    } else if (ab === 'jump') {
      u.jump = { x: Math.max(2, Math.min(this.N - 2, x)), y: Math.max(2, Math.min(this.N - 2, y)), t0: T, at: T + A.t * TICK };
      u.v = u.vx = u.vy = 0;
    } else if (ab === 'spores') this.zones.push({ k: ab, x, y, r: A.r, end: T + 120, dps: A.dps, pl: u.pl, slow: 1 });
    else if (ab === 'bombs' || ab === 'barrage') this.zones.push({ k: ab, x, y, r: A.r, end: T + 32, dps: A.dps, pl: u.pl, ground: 1 });
  },
};
