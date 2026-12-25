// Sim, part: path finding, one distance field per destination, shared by everybody going there
import { MIND, DT } from '../data.js';
import { INF, hyp } from './shared.js';

const NB = [[1, 0, 5], [-1, 0, 5], [0, 1, 5], [0, -1, 5], [1, 1, 7], [1, -1, 7], [-1, 1, 7], [-1, -1, 7]];

export const paths = {
  field(tx, ty) {
    const N = this.N;
    let c = this.ci(Math.max(1, Math.min(N - 2, tx)), Math.max(1, Math.min(N - 2, ty)));
    const key = c, hit = this.fields.get(key);
    if (hit) return hit;
    const cliff = this.map.cliff, occ = this.occ, D = new Uint16Array(N * N).fill(INF),
      B = Array.from({ length: 16 }, () => []),
      seeds = [];
    if (occ[c]) {
      const id = occ[c];
      for (let i = Math.max(0, c - 5 * N - 5); i < Math.min(N * N, c + 5 * N + 6); i++) if (occ[i] === id) seeds.push(i);
    } else if (cliff[c]) { const [x, y] = this.freeSpot(tx, ty); seeds.push(this.ci(x, y)); } else seeds.push(c);
    for (const s of seeds) { D[s] = 0; B[0].push(s); }
    let d = 0, empty = 0;
    while (empty < 16) {
      const b = B[d & 15];
      if (!b.length) {
        d++;
        empty++;
        continue;
      }
      empty = 0;
      while (b.length) {
        const k = b.pop();
        if (D[k] !== d) continue;
        for (const [ox, oy, w] of NB) {
          const n = k + oy * N + ox;
          if (n < 0 || n >= N * N || cliff[n] || occ[n]) continue;
          if (w === 7 && (cliff[k + ox] || occ[k + ox] || cliff[k + oy * N] || occ[k + oy * N])) continue;
          const wall = cliff[n + 1] || cliff[n - 1] || cliff[n + N] || cliff[n - N] || occ[n + 1] || occ[n - 1] || occ[n + N] || occ[n - N]
            ? 3
            : 0;
          const v = d + w + wall;
          if (v < D[n]) { D[n] = v; B[v & 15].push(n); }
        }
      }
    }
    if (this.fields.size > 90) this.fields.delete(this.fields.keys().next().value);
    this.fields.set(key, D);
    return D;
  },
  clear(x0, y0, x1, y1, r) { // can a unit of radius r walk straight?
    const dx = x1 - x0, dy = y1 - y0, L = hyp(dx, dy);
    if (L < .01) return true;
    const ox = -dy / L * r, oy = dx / L * r;
    for (let s = .4; s < L; s += .4) {
      const x = x0 + dx * s / L, y = y0 + dy * s / L;
      if (this.blocked(x + ox, y + oy) || this.blocked(x - ox, y - oy)) return false;
    }
    return true;
  },
  speed(u) {
    let s = u.def.sp;
    if (u.stim > this.tick) s *= 1.5;
    if (u.dash > this.tick) s *= 2;
    if (u.slow > this.tick) s *= .55;
    if (u.snare > this.tick) s *= .3;
    if (u.def.f === 'm' && !u.def.air && this.creep[this.ci(u.x, u.y)]) s *= 1.25;
    const P = this.players[u.pl], V = P.en.volt;
    if (P.mode === 'hunt') s *= MIND.speed;
    if (P.rush > this.tick && u.def.worker) s *= 1.4;
    return V < 1 ? s * (.35 + .65 * V) : s;
  },
  // Walk toward (tx,ty); true once within `stop`
  go(u, tx, ty, stop = .25, via) {
    // braced on its supports, or caught in a trap
    const D = hyp(tx - u.x, ty - u.y), W = u.def.mass;
    if (D <= (W ? Math.max(stop, .35) : stop)) return true;
    if (u.sieged || u.brace > this.tick || u.held > this.tick) return false;
    let wx = tx, wy = ty;
    if (!u.def.air) {
      if (!u.wp || u.wpx !== tx || u.wpy !== ty || (this.tick + u.id) % 4 === 0) {
        const r = Math.min(.45, u.r * .7);
        if (D < 16 && this.clear(u.x, u.y, tx, ty, r)) u.wp = [tx, ty];
        else {
          const F = via && hyp(via[0] - u.x, via[1] - u.y) > 5 ? this.field(via[0], via[1]) : this.field(tx, ty), N = this.N;
          let k = this.ci(u.x, u.y), best = null;
          for (let step = 0; step < 9; step++) {
            let bn = -1, bd = F[k];
            for (const [ox, oy, w] of NB) {
              const n = k + oy * N + ox;
              if (n < 0 || n >= N * N || F[n] >= bd) continue;
              if (w === 7 && (this.map.cliff[k + ox] || this.occ[k + ox] || this.map.cliff[k + oy * N] || this.occ[k + oy * N])) continue;
              bd = F[n];
              bn = n;
            }
            if (bn < 0) break;
            k = bn;
            const cx = k % N + .5, cy = Math.floor(k / N) + .5;
            if (step > 0 && !this.clear(u.x, u.y, cx, cy, r)) break;
            best = [cx, cy];
          }
          u.wp = best || [tx, ty];
        }
        u.wpx = tx;
        u.wpy = ty;
      }
      [wx, wy] = u.wp;
    }
    let dx = wx - u.x, dy = wy - u.y;
    const L = hyp(dx, dy) || 1, s = Math.min(this.speed(u) * DT, L);
    if ((this.tick + u.id) % 4 === 0) u.dodge = this.around(u, dx / L, dy / L, L);
    if (u.dodge) {
      const c = Math.cos(u.dodge), n = Math.sin(u.dodge), X = dx * c - dy * n, Y = dx * n + dy * c;
      if (u.def.air || !this.blocked(u.x + X / L * (u.r + .3), u.y + Y / L * (u.r + .3))) { dx = X; dy = Y; }
    }
    if (W) { this.roll(u, W, dx / L, dy / L, D - stop); return false; }
    this.face(u, Math.atan2(dy, dx), 9);
    const nx = u.x + dx / L * s, ny = u.y + dy / L * s;
    if (u.def.air || !this.blocked(nx, ny) || this.blocked(u.x, u.y)) {
      u.x = nx;
      u.y = ny;
    } else if (!this.blocked(nx, u.y)) u.x = nx; else if (!this.blocked(u.x, ny)) u.y = ny; else u.wp = null;
    u.x = Math.max(1.2, Math.min(this.N - 1.2, u.x));
    u.y = Math.max(1.2, Math.min(this.N - 1.2, u.y));
    u.move = 2;
    return false;
  },
  // Whoever is heavy first turns, then gathers speed, and brakes in time. (cx, cy) is where it wants to go, `left` how far it is at least
  roll(u, W, cx, cy, left) {
    const T = this.tick, full = this.speed(u), brake = full / W.stop, up = full / W.acc * DT, a = Math.atan2(cy, cx);
    this.face(u, a, W.turn);
    const on = Math.cos(a - u.ang), next = u.q[1]?.t;
    let want = full * (W.glide ? Math.max(.3, on) : Math.max(0, on) * Math.sqrt(Math.max(0, on)));
    // nobody brakes for a stop that is only a corner of the way
    if (next !== 'move' && next !== 'amove' && next !== 'patrol') want = Math.min(want, Math.sqrt(2 * brake * Math.max(0, left)) + .3);
    // turning and starting is progress too, see jam()
    if (on < .9 || u.v < want - up) u.bestAt = T;
    u.went = T;
    u.move = 2;
    if (W.glide) {
      const X = cx * want - u.vx, Y = cy * want - u.vy, n = hyp(X, Y), k = n > up * 1.5 ? up * 1.5 / n : 1;
      u.vx += X * k;
      u.vy += Y * k;
      u.v = hyp(u.vx, u.vy);
      if (!this.push(u, u.vx * DT, u.vy * DT)) {
        u.vx = u.vy = 0;
        if (!this.push(u, cx * want * DT, cy * want * DT)) u.wp = null;
      }
      return;
    }
    u.v = u.v < want ? Math.min(want, u.v + up) : Math.max(want, u.v - brake * 1.5 * DT);
    const s = u.v * DT;
    if (!this.push(u, Math.cos(u.ang) * s, Math.sin(u.ang) * s) && !this.push(u, cx * s, cy * s)) u.wp = null;
  },
  // One step, along the wall if there is one. False if nothing is possible
  push(u, dx, dy) {
    const x = Math.max(1.2, Math.min(this.N - 1.2, u.x + dx)), y = Math.max(1.2, Math.min(this.N - 1.2, u.y + dy));
    if (u.def.air || !this.blocked(x, y) || this.blocked(u.x, u.y)) {
      u.x = x;
      u.y = y;
    } else if (!this.blocked(x, u.y)) u.x = x; else if (!this.blocked(u.x, y)) u.y = y; else return false;
    return true;
  },
  // Nobody steers any more: it rolls to a stop
  coast(u) {
    const W = u.def.mass, T = this.tick, v = u.v - this.speed(u) / W.stop * DT;
    if (v <= 0 || u.sieged || u.brace > T || u.held > T || u.stun > T || u.fly || u.leap) { u.v = u.vx = u.vy = 0; return; }
    const k = W.glide ? v / u.v : 0;
    u.vx *= k;
    u.vy *= k;
    u.v = v;
    u.move = 2;
    if (!(W.glide ? this.push(u, u.vx * DT, u.vy * DT) : this.push(u, Math.cos(u.ang) * v * DT, Math.sin(u.ang) * v * DT)))
      u.v = u.vx = u.vy = 0;
  },
  // Somebody of ours stands in the way: the angle that leads past him
  around(u, dx, dy, L) {
    let best = null, bd = 1e9;
    const ghost = u.def.worker && u.q[0]?.t === 'gather';
    if (ghost) return 0;
    for (const e of this.near(u.x + dx * (u.r + .5), u.y + dy * (u.r + .5), u.r + .5, e =>
        e.kind === 'u' && e !== u && !!e.def.air === !!u.def.air && !this.hostile(u.pl, e.pl)
          && !(e.def.worker && e.q[0]?.t === 'gather'))) {
      // walks along with us
      const ex = e.x - u.x, ey = e.y - u.y, a = ex * dx + ey * dy, l = dx * ey - dy * ex, m = (u.r + e.r) * .95;
      if (a <= 0 || a > L || Math.abs(l) >= m || a - Math.sqrt(m * m - l * l) > .8
          || (e.move && Math.cos(e.ang) * dx + Math.sin(e.ang) * dy > .3 && this.speed(e) >= this.speed(u) * .85))
        continue;
      if (a < bd) { bd = a; best = l; }
    }
    if (best === null) return 0;
    const side = Math.abs(best) < .08 ? (u.dodge ? Math.sign(u.dodge) : u.id % 2 ? 1 : -1) : -Math.sign(best);
    return side * 1.05;
  },
  face(u, a, rate = 12) {
    let d = a - u.ang;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const m = rate * DT;
    u.ang += Math.max(-m, Math.min(m, d));
    return Math.abs(d) < .7;
  },
  // A place for everybody around (o.x, o.y): the group keeps its shape, pulls together, and nobody stands inside anybody else
  formation(us, o) {
    const n = us.length;
    if (n < 2) return us.map(u => [u, [o.x, o.y]]);
    const cx = us.reduce((s, u) => s + u.x, 0) / n,
      cy = us.reduce((s, u) => s + u.y, 0) / n,
      pad = .16,
      P = us.map(u => ({ u, x: u.x - cx, y: u.y - cy, r: u.r + pad, air: !!u.def.air }));
    const want = Math.sqrt(P.reduce((s, p) => s + p.r * p.r, 0) / .8),
      now = Math.sqrt(P.reduce((s, p) => s + p.x * p.x + p.y * p.y, 0) / n) * 1.414 || 1,
      k = Math.min(1, want / now * .9);
    for (const p of P) { p.x = p.x * k + (p.u.id % 7 - 3) * .02; p.y = p.y * k + (p.u.id % 5 - 2) * .02; }
    // sorted by x, so that only neighbours are compared
    P.sort((a, b) => a.x - b.x);
    const big = Math.max(...P.map(p => p.r));
    for (let it = 0; it < 26; it++) {
      let moved = 0;
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = P[a], C = P[b], dx = C.x - A.x;
        if (dx > A.r + big + .6) break;
        if (A.air !== C.air) continue;
        const m = A.r + C.r, dy = C.y - A.y;
        if (Math.abs(dy) >= m || Math.abs(dx) >= m) continue;
        const d = hyp(dx, dy);
        if (d >= m) continue;
        const f = (m - d) / (d || 1), wa = C.r * C.r / (A.r * A.r + C.r * C.r), ex = d ? dx : .1, ey = d ? dy : .1 * (a % 2 ? 1 : -1);
        A.x -= ex * f * wa;
        A.y -= ey * f * wa;
        C.x += ex * f * (1 - wa);
        C.y += ey * f * (1 - wa);
        moved++;
      }
      if (!moved) break;
      if (it < 14) for (const p of P) { p.x *= .985; p.y *= .985; }
    }
    return P.map(
      p => { // on cliffs and in houses there is no room: move toward the middle
        for (const q of [1, .75, .5, .25]) {
          const x = o.x + p.x * q, y = o.y + p.y * q;
          if (this.inside(x, y) && (p.air || !this.blocked(x, y) && this.clear(o.x, o.y, x, y, .1))) return [p.u, [x, y]];
        }
        return [p.u, [o.x, o.y]];
      }
    );
  },
};
