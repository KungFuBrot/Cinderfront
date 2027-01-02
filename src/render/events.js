// What every event of the simulation looks like. The functions run as methods of the View.
import { MODELS } from '../models.js';
import { DEF, UNITS } from '../data.js';
import { FXCOL } from './shared.js';
import { TRACE, FLOW, ROPE } from './light.js';
import { FIRE, STREAK, STAR, RING, GOO, SLASH } from './particles.js';

const R = Math.random, EMBER = [1, .6, .25], RED = [1, .1, .04], BLUE = [.15, .46, 1], ACID = [.45, .88, .12];

// Weight of a shot for the one who fires it: positive pushes back, negative lunges forward
const KICK = {
  sniper: 2.4, sting: .7, missile: 2.2, mg: .6, thorn: 1, resin: 2.6, broadside: .25, cannon: 2.4, shell: 3, harpoon: 2.6, acid: 1, glob: 2.6, laser: .35, rocket: 1.6, torpedo: 3, plasma: 1.2, rail: 2.6,
  ebeam: .3, nova: 1.6, beam: .2, claw: -1.6, blade: -2.4, prism: .4, coconut: .6, melee: -1, smash: -2.8, lash: -1.2,
  scatter: 2.2, gatling: .35, slug: .8, pulse: .15, arc: .5, cryo: .2,
};

export const ON = {
  // The flagship is gone here, and there. Plain here, the whole show is in the Godot version
  jump(e) {
    for (const [x, z] of [[e.x0, e.y0], [e.x, e.y]]) {
      if (!this.lit(x, z)) continue;
      const g = this.groundY(x, z), y = Math.max(2, g) + 4;
      this.flash(x, y, z, 4, [.4, .72, 1], .16);
      this.wave(x, g, z, 6, [.4, .72, 1], .5, 1);
      this.glow(x, z, 10, [.4, .72, 1], .8, .6, 3);
      this.crackle(x, y, z, 2.6, 7, [.15, .46, 1], .45);
    }
  },
  shot(e) {
    const s = this.sim, c = FXCOL;
    if (!this.lit(e.x, e.y) && !this.lit(e.tx, e.ty)) return;
    const u = s.byId.get(e.id), to = s.byId.get(e.to), M = u && MODELS[u.def.id], st = u && this.st.get(e.id),
      a = Math.atan2(e.ty - e.y, e.tx - e.x), k = u?.scale || 1;
    const own = e.mz ? M?.gunMuzzles?.[u.def.guns?.findIndex(g => g.at === e.mz)] : null,
      mz = own || (e.mz && e.mz.map(n => n * (M.grow || 1))) || (u?.sieged ? M.siegeMuzzle : M?.muzzle || [.4, (M?.h || 1) * .6, 0]),
      side = M?.side ? (R() < .5 ? -1 : 1) : 1, ox = mz[0] * k * (M?.side === 2 ? R() * 2 - .8 : 1),
      oz = mz[2] * side * k;
    const x = e.x + ox * Math.cos(a) - oz * Math.sin(a), z = e.y + ox * Math.sin(a) + oz * Math.cos(a),
      y = (st?.y ?? this.groundY(e.x, e.y)) + mz[1] * k, tr = to?.r || .4, ts2 = to && this.st.get(e.to),
      Y = (ts2?.y ?? this.groundY(e.tx, e.ty)) + (to ? (MODELS[to.def.id]?.h || 1) * .45 : .5),
      j = () => (R() - .5) * tr,
      X = e.tx + j(), Z = e.ty + j();
    if (st && KICK[e.fx]) this.shove(st, -Math.cos(a), -Math.sin(a), KICK[e.fx] * (e.mz ? .15 : e.fx === 'mg' || u.def.air ? .6 : 1));
    switch (e.fx) {
      case 'broadside':
        this.flash(x, y, z, .55, EMBER, .05);
        this.beam(x, y, z, X, Y, Z, .045, [1, .66, .28], .08, 2.2, TRACE);
        this.spark(X, Y, Z, 4, [1, .7, .3], 2.8, .1);
        this.pSmoke.add(X, Y, Z, 0, .4, 0, .4, .1, .45, .3, .26, .22, .4);
        // the empty case
        if (R() < .5) this.pSmoke.add(
          x - Math.cos(a) * .3, y, z - Math.sin(a) * .3, -Math.sin(a) * (1 + R()), 1.6 + R(), Math.cos(a) * (1 + R()), .6, .05, .05, .8,
          .55, .2, 1, 12, .3
        );
        this.pSmoke.add(x, y, z, R() - .5, .3, R() - .5, .9, .2, .9, .3, .28, .26, .4);
        break;
      case 'thorn':
      case 'bees':
      case 'sting':
      case 'dust':
      case 'resin': this.hurled(e.fx, x, y, z, a); break;
      case 'mg':
      case 'scatter':
      case 'gatling':
      case 'slug':
      case 'pulse':
      case 'arc':
      case 'sniper':
      case 'cryo': this.volley(e.fx, x, y, z, X, Y, Z, a); break;
      case 'breath': { // green and red fire, side by side
        const l = Math.hypot(X - x, Y - y, Z - z) || 1, v = l / .42, ux = (X - x) / l, uy = (Y - y) / l, uz = (Z - z) / l;
        for (let k = 0; k < 18; k++) this.after(k * .05, () => {
          for (let i = 0; i < 5; i++) {
            const q = R() * 2 - 1, w = .3 * v * q, c = q < .1 ? [.55, 1, .16] : [1, .45, .07];
            this.pSmoke.add(x, y, z, ux * v - uz * w, uy * v + (R() - .5) * v * .12, uz * v + ux * w, .45, .16, 1.1, ...c, .9, -1, .6, FIRE);
          }
        });
        this.glow(x + (X - x) * .6, z + (Z - z) * .6, 4, [1, .6, .15], .5, 1);
        break;
      }
      // see flamer()
      case 'flame':
        if (e.mz) {
          const l = Math.hypot(e.tx - x, e.ty - z) || 1, cx = (e.tx - x) / l, cz = (e.ty - z) / l;
          for (let i = 0; i < 20; i++) {
            const q = R(), v = (l + 1) / .3 * (1.1 - q * .4);
            this.pSmoke.add(
              x + cx * q * .5, y, z + cz * q * .5, cx * v + (R() - .5) * v * .16, (Y - y) / .35 + (R() - .5), cz * v + (R() - .5) * v * .16,
              .22 + q * .28,
              .2, 1.2, 1, .5 - q * .2, .1, .9, -4, 2, FIRE
            );
          }
          this.glow(x + cx * l * .7, z + cz * l * .7, 3, [1, .36, .08], .4, .25);
          this.lick(e.tx, this.groundY(e.tx, e.ty) + .1, e.ty, .9);
          break;
        }
        if (st) {
          const l = Math.max(1.4, Math.hypot(e.tx - x, e.ty - z) + tr * .4);
          st.jl = l;
          st.jy = Math.max(-.6, Math.min(.3, (Y - y) / l));
        }
        break;
      case 'cannon':
      case 'shell': {
        const b = e.fx === 'shell' ? 1.6 : 1, C = Math.cos(a), N = Math.sin(a);
        this.flash(x, y, z, 1.5 * b, [1, .62, .26], .08);
        this.fire(x + C * .3, y - .1, z + N * .3, .3 * b, 2, [1, .5, .12]);
        this.glow(x, z, 3.4 * b, [1, .48, .16], .5, .14);
        for (let i = 0; i < 5 * b; i++) this.pSmoke.add(
          x, y, z, C * (1 + R() * 2.4) + (R() - .5), .4, N * (1 + R() * 2.4) + (R() - .5), .9 + R() * .4, .2 * b, .9 * b, .35, .32, .3, .45,
          0, 1.6
        );
        if (b > 1) { // the great gun: a tongue of fire, two jets of smoke out of the muzzle brake, and the ground jumps
          const G = this.groundY(e.x, e.y);
          this.shakeAt(x, z, .4);
          this.shock(x, y, z, 4, .3, .45);
          this.glow(x, z, 8, [1, .45, .14], .75, .22, 2);
          this.beam(x, y, z, x + C * 2.6, y + 1.1, z + N * 2.6, .3, [1, .55, .2], .09, 1.8);
          for (let i = 0; i < 9; i++) {
            const v = 5 + R() * 11;
            this.pSmoke.add(
              x, y, z, C * v + (R() - .5) * 2.4, v * .42 + (R() - .5) * 2, N * v + (R() - .5) * 2.4, .14 + R() * .16, .35, 1.1, 1, .5, .14,
              1, 0, 3, FIRE
            );
          }
          for (const q of [-1, 1]) for (let i = 0; i < 6; i++) {
            const v = 2 + R() * 4;
            this.pSmoke.add(
              x, y, z, -N * v * q + C * v * .3, .3 + R() * .5, C * v * q + N * v * .3, .8 + R() * .7, .35, 1.6, .42, .38, .34, .6, 0, 2.6
            );
          }
          this.smoke(x + C * .4, y, z + N * .4, 1, 5, [.4, .36, .33], { life: 1.6, up: .5 });
          this.dust(e.x, G, e.y, 2.3);
          this.wave(e.x, G, e.y, 3.6, [.55, .4, .25], .4, .8);
          this.spark(x, y, z, 14, [1, .7, .3], 6, .1);
        }
        break;
      }
      case 'harpoon':
        this.pSmoke.add(x, y, z, Math.cos(a), .4, Math.sin(a), .6, .3, .8, .6, .58, .55, .5);
        this.pAdd.add(x, y, z, 0, 0, 0, .18, .2, 1, .9, .8, .6, .5, 0, 0, RING);
        break;
      case 'fist': { // one, two, an uppercut; the fourth is a kick
        const w = e.size > 1 ? 2.6 : 1.3;
        this.pAdd.add(X, Y, Z, 0, 0, 0, .14, w * .5, w * 1.5, .55, .8, 1, .9, 0, 0, RING);
        if (e.size > 1) this.pAdd.add(X, Y - .2, Z, 0, 0, 0, .26, 2.4, 3.6, .45, .75, 1, .8, 0, 0, SLASH, 0, -a + 1.4);
        this.flash(X, Y, Z, w * .8, BLUE, .08);
        this.spark(X, Y, Z, e.size > 1 ? 16 : 7, [.75, .9, 1], 4, .09);
        break;
      }
      case 'blade':
        this.pAdd.add(X, Y, Z, 0, 0, 0, .2, 2.4, 3, .35, .75, 1, .9, 0, 0, SLASH, 0, -a + (R() - .5));
        this.glow(X, Z, 2, BLUE, .5, .2);
        this.spark(X, Y, Z, 9, [.6, .85, 1], 4, .09);
        break;
      case 'bite':
      case 'claw':
      case 'melee': { // the cut itself, and what it hits
        const org = to && MODELS[to.def.id]?.org, w = Math.max(.9, tr * 2.4),
          c0 = u?.def.f === 'm' ? [.75, 1, .45] : u?.def.f === 'r' ? [1, .35, .2] : [1, .85, .6];
        this.pAdd.add(X, Y, Z, 0, 0, 0, .16, w, w * 1.25, ...c0, .8, 0, 0, SLASH, 0, -a + (R() - .5) * 1.8);
        if (org) this.goo(X, Y, Z, 3, 2, [.3, .025, .035], .1);
        else this.spark(X, Y, Z, 4, to?.def.f === 'e' ? [.6, .85, 1] : EMBER, 2.4, .09);
        break;
      }
      case 'saw': {
        const org = to && MODELS[to.def.id]?.org, A = a + 1.57;
        for (let i = 0; i < 4; i++) {
          const v = 3 + R() * 3;
          if (org) this.pSmoke.add(
            X, Y, Z, Math.cos(A) * v * .6, 1.5 + R() * 2, Math.sin(A) * v * .6, .5, .11, .05, .32, .03, .04, 1, 11, .3, GOO
          );
          else this.pAdd.add(X, Y, Z, Math.cos(A) * v, 1 + R() * 2, Math.sin(A) * v, .4, .06, .02, 1, .75, .4, 1, 10, .8, STREAK);
        }
        break;
      }
      case 'verdict': { // everything it has gathered, in one stroke
        const G = this.groundY(e.tx, e.ty), C = [1, .09, .04];
        this.beam(x, y, z, X, Y, Z, .15, C, .6, 1.5);
        this.beam(x, y, z, X, Y, Z, .05, [1, .62, .5], .42, 3);
        for (let i = 0; i < 2; i++) this.bolt(x, y, z, X, Y, Z, [1, .16, .08], .22 + i * .12, 1.2, .16);
        this.flash(x, y, z, 2.8, C, .16);
        this.pAdd.add(x, y, z, 0, 0, 0, .35, .3, 2.6, ...C, .8, 0, 0, RING);
        this.glow(e.x, e.y, 5, C, .5, .4);
        this.glow(X, Z, 4.5, [1, .25, .08], .55, .6, 2);
        this.boom(X, G + .2, Z, 1.25, c.r);
        this.wave(X, G, Z, 3, [1, .4, .2], .4, 1.1);
        this.spark(X, Y, Z, 18, [1, .5, .25], 5.5, .1);
        this.smoke(X, G + .3, Z, .8, 5, [.12, .1, .1], { life: 1.8, up: 1.1 });
        this.burnt(e.tx, e.ty, 1.2);
        this.shakeAt(X, Z, .3);
        break;
      }
      case 'laser':
        // a needle, gone at once
        this.beam(x, y, z, X, Y, Z, .017, RED, .1, 2.4);
        this.flash(x, y, z, .3, [1, .2, .1], .05);
        this.pAdd.add(X, Y, Z, 0, 0, 0, .14, .45, .2, 1, .3, .12, 1);
        this.glow(X, Z, 1, RED, .4, .12);
        this.spark(X, Y, Z, 4, [1, .45, .2], 2.6, .06);
        this.pSmoke.add(X, Y, Z, 0, .8, 0, .5, .06, .35, .12, .1, .1, .45);
        break;
      case 'plasma':
        this.flash(x, y, z, .5, BLUE, .07);
        this.pAdd.add(x, y, z, 0, 0, 0, .14, .2, .6, ...BLUE, .6, 0, 0, RING);
        this.glow(x, z, 1.5, BLUE, .35, .12);
        break;
      case 'rail': { // a needle of light, rings of air around it, and a spiral that slowly fades
        this.beam(x, y, z, X, Y, Z, .024, [.14, .42, 1], .45, 2.3);
        this.beam(x, y, z, X, Y, Z, .08, [.08, .28, 1], .3, .45, FLOW);
        const l = Math.hypot(X - x, Y - y, Z - z), n = Math.min(26, Math.round(l * 3)), C = -Math.sin(a), N = Math.cos(a);
        for (let i = 1; i < n; i++) {
          const q = i / n, w = q * l * 2.4, k = Math.cos(w) * .11;
          this.pAdd.add(
            x + (X - x) * q + C * k, y + (Y - y) * q + Math.sin(w) * .11, z + (Z - z) * q + N * k, C * k * 1.5, Math.sin(w) * .25,
            N * k * 1.5, .35 + q * .3,
            .09, .03, .45, .75, 1, .8
          );
        }
        for (let i = 1; i < 4; i++) this.pAdd.add(
          x + (X - x) * i * .12, y + (Y - y) * i * .12, z + (Z - z) * i * .12, 0, 0, 0, .3, .2, 1.3 - i * .25, ...BLUE, .5, 0, 0, RING
        );
        this.flash(x, y, z, 1.3, BLUE, .1);
        this.glow(x, z, 3.2, BLUE, .5, .16);
        this.boom(X, Y - .2, Z, .55, c.e, [.14, .15, .18]);
        this.crackle(X, Y, Z, .5, 2, BLUE);
        break;
      }
      case 'prism': { // the more towers, the broader
        const n = e.size || 1;
        this.beam(x, y, z, X, Y, Z, .03 + n * .025, [.3, .62, 1], .2 + n * .05, 2.4);
        this.flash(X, Y, Z, .7 + n * .4, BLUE, .12);
        this.glow(X, Z, 1.5 + n, BLUE, .5, .25);
        this.spark(X, Y, Z, 4 + n * 4, [.6, .85, 1], 3 + n * .6, .09);
        break;
      }
      case 'ebeam':
        this.beam(x, y, z, X, Y, Z, .03, [.12, .42, 1], .28, 2);
        this.pAdd.add(X, Y, Z, 0, 0, 0, .22, .8, .3, ...BLUE, 1);
        this.flash(X, Y, Z, .45, BLUE, .1);
        this.glow(X, Z, 1.6, BLUE, .4, .2);
        this.spark(X, Y, Z, 6, [.6, .85, 1], 3, .09);
        break;
      case 'nova': {
        const G = this.groundY(e.tx, e.ty);
        this.beam(x, y, z, X, Y, Z, .1, [.08, .34, 1], .5, 2);
        for (let i = 0; i < 2; i++) this.bolt(x, y, z, X, Y, Z, [.2, .5, 1], .3 + i * .1, 1.1, .2);
        this.flash(x, y, z, 2.6, BLUE, .14);
        this.boom(X, Y - .3, Z, 1.8, c.e, [.14, .15, .18]);
        this.bubble(X, G, Z, 3.2, BLUE, .5, 1.8);
        this.wave(X, G, Z, 3.6, [.4, .75, 1], .5, 1.1);
        this.crackle(X, Y, Z, 1.4, 4, BLUE, .35);
        this.shakeAt(X, Z, .5);
        if (!e.tair) this.burnt(e.tx, e.ty, 1.7);
        break;
      }
      case 'missile': { // everything behind the ramp is fire and dust for a moment
        const g = this.groundY(e.x, e.y), bx = e.x - Math.cos(a) * 1.1, bz = e.y - Math.sin(a) * 1.1;
        this.flash(bx, g + 1.2, bz, 4, [1, .62, .26], .2);
        this.glow(bx, bz, 8, [1, .42, .14], .9, .9, 2);
        for (let i = 0; i < 30; i++) {
          const q = a + Math.PI + (R() - .5) * 2.4, v = 2 + R() * 6;
          this.pSmoke.add(bx, g + .3 + R() * .5, bz, Math.cos(q) * v, .3 + R() * 1.1, Math.sin(q) * v, 1.6 + R() * 1.3, .5, 2.9, .5, .46, .42, .55, 0, 1.7);
        }
        this.shakeAt(e.x, e.y, .4);
        break;
      }
      case 'torpedo': { // the great rocket heaves itself off its rail
        const C = Math.cos(a), N = Math.sin(a);
        this.flash(x - C * 1.6, y, z - N * 1.6, 2.6, [1, .6, .25], .16);
        this.glow(x, z, 7, [1, .42, .14], .7, .6);
        this.fire(x - C * 2, y - .1, z - N * 2, .6, 6, [1, .5, .14]);
        for (let i = 0; i < 26; i++) this.pSmoke.add(
          x - C * 1.4, y, z - N * 1.4, -C * (2 + R() * 7) + (R() - .5) * 2, .2 + R() * .9, -N * (2 + R() * 7) + (R() - .5) * 2, 1.4 + R(), .4, 2.6, .46, .43,
          .4, .55, 0, 1.6
        );
        this.shakeAt(x, z, .3);
        break;
      }
      case 'rocket': {
        const C = Math.cos(a), N = Math.sin(a);
        this.flash(x, y, z, 1, [1, .6, .25], .09);
        this.glow(x, z, 3.4, [1, .42, .14], .5, .25);
        this.fire(x - C * .4, y - .1, z - N * .4, .22, 2, [1, .5, .14]);
        for (let i = 0; i < 8; i++) this.pSmoke.add(
          x, y, z, -C * (1 + R() * 3.4) + (R() - .5), .3 + R() * .6, -N * (1 + R() * 3.4) + (R() - .5), .8 + R() * .6, .2, 1.2, .42, .4,
          .38, .45, 0, 2
        );
        break;
      }
      case 'glob':
      case 'acid':
        this.goo(
          x, y, z, e.mz ? 11 : 3, e.mz ? 3 : 1.6, undefined, e.mz ? .15 : .09, Math.cos(a) * (e.mz ? 3.4 : 1.6),
          Math.sin(a) * (e.mz ? 3.4 : 1.6)
        );
        this.pAdd.add(x, y, z, 0, .5, 0, .2, e.mz ? .9 : .5, .3, ...ACID, .7);
        break;
      case 'lash': {
        let px = x, py = y, pz = z;
        for (let i = 1; i <= 7; i++) {
          const q = i / 7, w = Math.sin(q * Math.PI), nx = x + (X - x) * q - Math.sin(a) * w * .5,
            ny = y + (Y - y) * q + w * .9, nz = z + (Z - z) * q + Math.cos(a) * w * .5;
          this.beam(px, py, pz, nx, ny, nz, .1 * (1.25 - q), [.42, .2, .5], .26, .9, ROPE);
          px = nx;
          py = ny;
          pz = nz;
        }
        this.dust(e.tx, this.groundY(e.tx, e.ty), e.ty, .7);
        this.pAdd.add(X, Y, Z, 0, 0, 0, .18, 1.1, 1.5, .8, .55, 1, .9, 0, 0, SLASH, 0, -a);
        this.goo(X, Y, Z, 4, 2.4, [.4, .2, .5], .1);
        break;
      }
      case 'mind': this.psi(x, y, z, X, Y, Z, .05); this.pAdd.add(X, Y, Z, 0, 0, 0, .35, .4, 1.7, .7, .35, 1, .9, 0, 0, RING); break;
      case 'smash': {
        const G = this.groundY(e.tx, e.ty);
        this.dust(X, G, Z, 1.2);
        this.chunks(X, G + .1, Z, 9, 4.4, [.13, .1, .08], .17);
        this.spark(X, Y, Z, 6, [1, .8, .5], 3.4, .09);
        this.wave(X, G, Z, 2.1, [.5, .38, .26], .32, .9);
        this.pAdd.add(X, Y, Z, 0, 0, 0, .14, 1.2, 1.6, 1, .85, .6, .8, 0, 0, STAR);
        this.burnt(X, Z, .8);
        this.shakeAt(X, Z, .26);
        break;
      }
      case 'beam': {
        // thin as a wire at first, the longer it stays the hotter; only the Titan's is broad
        const h = Math.min(1, e.hot / 7), C = [1, .03 + h * .26, .01 + h * .05], w = u?.def.only && !e.mz ? 1.9 : 1;
        this.beam(x, y, z, e.tx, Y, e.ty, (.014 + h * .026) * w, C, .5, 1.6 + h * .9);
        this.glow(e.tx, e.ty, 1 + h * 1.2 * w, C, .35 + h * .3, .3);
        this.pAdd.add(e.tx, Y, e.ty, 0, 0, 0, .12, (.3 + h * .5) * w, (.4 + h * .5) * w, ...C, 1, 0, 0, STAR);
        this.pAdd.add(e.tx, Y, e.ty, 0, 0, 0, .3, (.4 + h * .7) * w, .2, ...C, 1);
        this.pAdd.add(x, y, z, 0, 0, 0, .3, (.35 + h * .25) * w, .2, ...C, 1);
        if (h > .4) { this.spark(X, Y, Z, 3 + h * 5, C, 3, .1); this.pSmoke.add(X, Y, Z, 0, 1, 0, .8, .15, .8, .1, .085, .08, .5); }
        break;
      }
    }
  },
  arc(e) { // lightning goes on to the next one
    const a = this.sim.byId.get(e.id), b = this.sim.byId.get(e.to), at = (o, x, y) => [
      x, (this.st.get(o?.id)?.y ?? this.groundY(x, y)) + (MODELS[o?.def.id]?.h || 1) * .5, y,
    ];
    if (this.lit(e.x, e.y)) this.leapt(...at(a, e.x0, e.y0), ...at(b, e.x, e.y));
  },
  hit(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y) + (e.air ? 3.4 : .5);
    if (e.fx === 'torpedo') { this.boom(e.x, g + .3, e.y, 1.6, [1, .55, .2]); this.shock(e.x, g + .4, e.y, 5.5, .5, .6); }
    if (e.fx === 'missile') { this.boom(e.x, g + .3, e.y, 2.2, [1, .5, .18]); this.shock(e.x, g + .4, e.y, 8, .6, .9); }
    if (e.fx === 'shell' || e.fx === 'torpedo' || e.fx === 'missile') { // earth and fire go up, the pressure wave runs out, and a black crater stays
      const G = g - .5;
      this.glow(e.x, e.y, 9, [1, .4, .1], .35, .5, 2);
      this.boom(e.x, G + .2, e.y, 2.3, c.s);
      this.dust(e.x, G, e.y, 2.9);
      this.wave(e.x, G, e.y, 4.8, [1, .8, .5], .32, 1.2);
      this.shakeAt(e.x, e.y, .6);
      this.burnt(e.x, e.y, 1.9);
      this.chunks(e.x, G + .2, e.y, 22, 7.5, [.11, .085, .065], .26);
      for (let i = 0; i < 9; i++) { // a column of earth
        const a = R() * 6.28, v = R() * 1.3;
        this.pSmoke.add(
          e.x, G + .3, e.y, Math.cos(a) * v, 2.4 + i * .65, Math.sin(a) * v, 1.3 + R() * .9, .7, 2.5 - i * .08, .17, .14, .115, .75, 1.5, .9
        );
      }
    } else if (e.fx === 'cannon') {
      this.boom(e.x, g, e.y, .95, c.s);
      this.shakeAt(e.x, e.y, .13);
      if (!e.air) {
        this.chunks(e.x, g - .3, e.y, 6, 4.5, [.12, .09, .07], .15);
        if (R() < .4) this.burnt(e.x, e.y, .8);
      }
    } else if (e.fx === 'harpoon') {
      this.spark(e.x, g, e.y, 10, [1, .8, .4], 4);
      this.flash(e.x, g, e.y, .9, EMBER, .08);
      this.chunks(e.x, g, e.y, 3, 3);
    } else if (e.fx === 'rocket') {
      const G = g - .5;
      this.boom(e.x, e.air ? g : G + .2, e.y, e.spl ? .95 : .7, c.s);
      this.shakeAt(e.x, e.y, .1);
      if (!e.air && R() < .5) this.burnt(e.x, e.y, .8);
    } else if (e.fx === 'bomblet') {
      this.boom(e.x, g - .3, e.y, .55, c.s);
      this.chunks(e.x, g - .3, e.y, 3, 3.4, [.12, .09, .07], .12);
      if (R() < .4) this.burnt(e.x, e.y, .6);
    } else if (e.fx === 'glob') {
      const G = g - .5;
      this.wave(e.x, G, e.y, 2.8, ACID, .4, 1);
      this.bubble(e.x, G, e.y, 1.9, ACID, .35, 1.2, .3, .6);
      this.shakeAt(e.x, e.y, .2);
      this.goo(e.x, G + .2, e.y, 26, 5.5, undefined, .24);
      for (let i = 0; i < 14; i++) { // the crown of a splash
        const a = i / 14 * 6.283;
        this.pSmoke.add(
          e.x + Math.cos(a) * .4, G + .1, e.y + Math.sin(a) * .4, Math.cos(a) * 3, 4.6, Math.sin(a) * 3, .7, .2, .1, .5, .95, .14, 1, 12,
          .3, GOO
        );
      }
      this.glow(e.x, e.y, 4, ACID, .5, .5);
      if (!e.air) this.burnt(e.x, e.y, 1.7, 1);
      this.smoke(e.x, G + .3, e.y, 1, 6, [.2, .32, .07], { life: 1.7, up: .7, a: .42 });
    } else if (this.landed(e, g)) return;
    else if (e.fx === 'acid') {
      this.goo(e.x, g, e.y, 7, 2.6, undefined, .13);
      this.pAdd.add(e.x, g, e.y, 0, 0, 0, .2, .9, .4, ...ACID, .8);
      this.pSmoke.add(e.x, g, e.y, 0, .6, 0, .8, .25, .95, .24, .38, .08, .42);
      if (!e.air && R() < .35) this.burnt(e.x, e.y, .55, 1);
    } else if (e.fx === 'plasma') {
      const big = e.spl > 1;
      this.fire(e.x, g - .2, e.y, big ? .8 : .32, big ? 4 : 2, [.3, .62, 1]);
      this.flash(e.x, g, e.y, big ? 2 : .9, BLUE, .09);
      this.pAdd.add(e.x, g, e.y, 0, 0, 0, .25, .3, big ? 3 : 1.3, ...BLUE, .8, 0, 0, RING);
      this.glow(e.x, e.y, big ? 4.5 : 2, BLUE, .5, .22);
      this.spark(e.x, g, e.y, big ? 16 : 5, c.e, 3, .1);
      if (big || R() < .3) this.crackle(e.x, g, e.y, big ? 1 : .4, big ? 3 : 1, BLUE);
      if (big) {
        this.wave(e.x, g - .4, e.y, 2.4, [.35, .65, 1], .3, 1);
        this.shakeAt(e.x, e.y, .1);
        if (!e.air) this.burnt(e.x, e.y, .8);
      }
    } else {
      this.spark(e.x, g, e.y, 6, c.r, 3);
      this.flash(e.x, g, e.y, .9, c.r, .1);
    }
  },
  hurt(e) { this.struck(e); },
  charge(e) { // the hum: the ground around the needle turns red
    if (this.lit(e.x, e.y)) this.glow(e.x, e.y, 3.4, [1, .1, .04], .3, e.t + .15);
  },
  die(e) { this.die(e); },
  blast(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    this.boom(e.x, g + .4, e.y, 2.4, c.s);
    this.dust(e.x, g, e.y, 3);
    this.burnt(e.x, e.y, 2.2);
    this.bubble(e.x, g, e.y, e.r * 1.1, [1, .5, .25], .45, 1.6);
    this.wave(e.x, g, e.y, e.r * 1.5, [1, .6, .35], .55, 1.2);
    this.shakeAt(e.x, e.y, .7);
    for (let k = 0; k < 8; k++) {
      const a = k * .785 + R() * .5, l = 2.2 + R() * 1.6;
      this.bolt(e.x, g + .8, e.y, e.x + Math.cos(a) * l, g + .2 + R(), e.y + Math.sin(a) * l, [1, .5, .25], .35, 2, .2);
    }
    this.smoke(e.x, g + .5, e.y, 1.6, 9, [.7, .66, .62], { out: 1.6, life: 1.8, up: 1.4 });
  },
  feed(e) {
    const s = this.sim;
    const u = s.byId.get(e.id);
    if (u && this.lit(e.x, e.y)) {
      const g = this.groundY(e.x, e.y) + .3;
      for (let i = 0; i < 3; i++) this.pAdd.add(
        e.x + (R() - .5) * .4, g, e.y + (R() - .5) * .4, (u.x - e.x) * 2, 1, (u.y - e.y) * 2, .5, .22, .05, .55, 1,
        .25, 1
      );
      this.gore(e.x, g, e.y, 2, 0, 0, 1.2);
    }
  },
  eat(e) {
    const s = this.sim;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y), u = s.byId.get(e.id);
    this.chunks(e.x, g + .3, e.y, 5, 2.6, [.22, .26, .1], .15);
    if (u) for (let i = 0; i < 3; i++) this.pAdd.add(e.x, g + .4, e.y, (u.x - e.x) * 2, 1.6, (u.y - e.y) * 2, .5, .24, .05, 1, .35, .12, 1);
  },
  bulk(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    this.gore(e.x, g + .6, e.y, 10, 0, 0, 2.4);
    this.petals(e.x, g + .6, e.y, 8, 2.6);
    this.bubble(e.x, g, e.y, 1.5, c.m, .4, 1.1, .4, 1);
    this.wave(e.x, g, e.y, 1.9, [.5, 1, .2], .45, .8);
  },
  slam(e) { // down on both feet
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    this.dust(e.x, g, e.y, 2.2);
    this.wave(e.x, g, e.y, e.r * 1.6, BLUE, .4, .9);
  },
  land(e) {
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    if (DEF[e.def].air) {
      this.wave(e.x, g, e.y, 2.4, BLUE, .5, .8);
      this.pAdd.add(e.x, g + 3, e.y, 0, 0, 0, .4, .6, 4, ...BLUE, .6, 0, 0, RING);
      return;
    }
    // it sets down softly: a sigh of the dampers, a ring of dust, and the hatch goes open
    this.dust(e.x, g, e.y, 1.1);
    this.wave(e.x, g, e.y, 2.2, BLUE, .6, .7);
    this.flash(e.x, g + .6, e.y, 1.1, BLUE, .2);
    for (let i = 0; i < 9; i++) {
      const a = i * .698, v = 1.4 + R();
      this.pSmoke.add(e.x + Math.cos(a) * .4, g + .15, e.y + Math.sin(a) * .4, Math.cos(a) * v, .35, Math.sin(a) * v, .9 + R() * .4, .18, .9, .72, .76, .8, .32, 0, 1.8);
    }
    this.shakeAt(e.x, e.y, .06);
  },
  beam(e) {
    const c = FXCOL;
    if (this.lit(e.x, e.y)) {
      const g = this.groundY(e.x, e.y);
      this.beam(e.x, g - .3, e.y, e.x, g + 22, e.y, .4, [.35, .7, 1], .55, 1.8);
      this.beam(e.x, g + 14, e.y, e.x, g, e.y, .7, [.3, .6, 1], .7, .8, FLOW);
      this.bubble(e.x, g, e.y, 1.6, BLUE, .5, 1.4);
      this.wave(e.x, g, e.y, 2.2, BLUE, .5, 1);
      for (let i = 0; i < 16; i++) {
        const a = R() * 6.28;
        this.pAdd.add(e.x + Math.cos(a) * .7, g + .1, e.y + Math.sin(a) * .7, 0, 4 + R() * 6, 0, .8, .06, .03, ...c.e, 1, 0, .8, STREAK);
      }
    }
  },
  headless(e) {
    const s = this.sim, c = FXCOL;
    for (const b of s.units(e.pl)) if (this.lit(b.x, b.y)) {
      const g = this.groundY(b.x, b.y);
      this.spark(b.x, g + .8, b.y, 6, c.r, 2.4, .12);
      this.crackle(b.x, g + .7, b.y, .5, 2, [1, .3, .15], .4);
    }
  },
  sprout(e) {
    if (this.lit(e.x, e.y)) {
      const g = this.groundY(e.x, e.y);
      this.dust(e.x, g, e.y, .8);
      this.chunks(e.x, g + .1, e.y, 5, 2.4, [.12, .09, .06], .1);
      this.petals(e.x, g + .1, e.y, 6, 2);
    }
  },
  tame(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    this.wave(e.x, g, e.y, 1.7, [1, .7, .3], .5, 1);
    this.pAdd.add(e.x, g + .8, e.y, 0, 0, 0, .4, .4, 2.4, 1, .7, .3, .8, 0, 0, RING);
    this.spark(e.x, g + .8, e.y, 12, c.s, 2.4, .12);
  },
  mind(e) {
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y), y0 = this.groundY(e.x0, e.y0) + 3.2;
    for (let i = 0; i < 3; i++) this.psi(e.x0, y0, e.y0, e.x, g + 1, e.y, .09);
    for (let i = 0; i < 3; i++) this.wave(e.x, g, e.y, 2.5, [.7, .3, 1], .7, 1.1, i * .16);
    this.bubble(e.x, g, e.y, 1.7, [.6, .3, 1], .8, 1.5, .5, 1.1);
    for (let i = 0; i < 22; i++) { // thoughts are drawn upwards
      const a = i * 2.4, r = .5 + R() * .9;
      this.pAdd.add(
        e.x + Math.cos(a) * r, g + .2, e.y + Math.sin(a) * r, -Math.cos(a) * r, 2 + R() * 2, -Math.sin(a) * r, 1, .07, .03, .75, .4, 1, 1,
        0, .4, STREAK
      );
    }
  },
  fixed(e) {
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    this.spark(e.x, g + .8, e.y, 24, [1, .8, .4], 4, .12);
    this.wave(e.x, g, e.y, 1.8, EMBER, .4, .9);
    this.smoke(e.x, g + .8, e.y, .7, 6, [.09, .08, .075], { up: 1.4 });
  },
  cast(e) {
    if (this.favour(e)) return;
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    if (e.ab === 'hunt' || e.ab === 'burn' || e.ab === 'endure') {
      for (let i = 0; i < 3; i++) this.wave(e.x, g, e.y, 26, RED, 1.5, .45, i * .26);
      this.beam(e.x, g + 3, e.y, e.x, g + 18, e.y, .22, [1, .08, .03], .9, 2);
      this.bubble(e.x, g, e.y, 5, RED, .8, 1.2, .3);
      this.flash(e.x, g + 4.3, e.y, 5, RED, .3);
      this.glow(e.x, e.y, 14, RED, .7, 1.2, 4);
    } else if (e.ab === 'ion') {
      this.wave(e.x, g, e.y, e.r * 1.5, BLUE, .5, 1.3);
      this.bubble(e.x, g, e.y, e.r * 1.15, BLUE, .7, 2.2);
      this.shock(e.x, g + .5, e.y, e.r * 1.5, .5, .6);
      this.glow(e.x, e.y, e.r * 2.4, BLUE, .8, .6, 2);
      this.flash(e.x, g + .8, e.y, 3.4, BLUE, .15);
      for (let k = 0; k < 12; k++) {
        const a = k * .524 + R() * .3, r = e.r * (.7 + R() * .35), X = e.x + Math.cos(a) * r, Z = e.y + Math.sin(a) * r;
        this.after(k % 3 * .09, () => this.bolt(e.x, g + .9, e.y, X, this.groundY(X, Z) + .15, Z, [.45, .78, 1], .35, 1.9, .24));
        this.spark(X, g + .2, Z, 2, c.e, 2, .08);
      }
    } else if (e.ab === 'scream') {
      for (let i = 0; i < 4; i++) {
        this.wave(e.x, g, e.y, (e.r || 6) * 1.35, [.62, .25, 1], .8, 1.1, i * .17);
        this.after(i * .17, () => {
          this.shock(e.x, g + 1, e.y, (e.r || 6) * 1.4, .6, .55);
          this.bubble(e.x, g, e.y, (e.r || 6) * 1.1, [.55, .25, 1], .7, 1, .1, .5);
        });
      }
      this.glow(e.x, e.y, 9, [.5, .2, 1], .9, .8, 2);
      this.shakeAt(e.x, e.y, .35);
      for (let i = 0; i < 40; i++) {
        const a = R() * 6.28, r = 1 + R() * 2, v = 5 + R() * 5;
        this.pAdd.add(
          e.x + Math.cos(a) * r, g + .4 + R() * 1.5, e.y + Math.sin(a) * r, Math.cos(a) * v, .3, Math.sin(a) * v, .9, .08, .03, .65, .3, 1,
          .9, 0, .8, STREAK
        );
      }
    } else if (e.ab === 'allguns') {
      this.wave(e.x, g, e.y, 4.6, [1, .7, .3], .5, 1.1);
      this.bubble(e.x, g, e.y, 2.8, [1, .55, .2], .5, 1);
      this.spark(e.x, g + 1, e.y, 24, EMBER, 6, .11);
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * 6.28;
        this.pSmoke.add(
          e.x + Math.cos(a) * 2, g + .4, e.y + Math.sin(a) * 2, Math.cos(a) * 2, 1, Math.sin(a) * 2, 1.1, .5, 1.8, .4, .37, .33, .5
        );
      }
    } else if (e.ab === 'net') {
      const n = 14, r = e.r, w = [.8, .62, .38];
      this.beam(e.x0, this.groundY(e.x0, e.y0) + .9, e.y0, e.x, g + .5, e.y, .03, w, .25, 1, ROPE);
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283, q = k => [e.x + Math.cos(k) * r, g + .1, e.y + Math.sin(k) * r];
        this.beam(...q(a), ...q(a + 2.2), .02, w, 1, 1, ROPE);
        this.beam(...q(a), ...q(a + 6.283 / n), .03, w, 1, 1, ROPE);
      }
      this.dust(e.x, g, e.y, 1.2);
    } else if (e.ab === 'hurl' || e.ab === 'stampede') {
      this.wave(e.x, g, e.y, (e.r || 1.6) * 1.5, [.55, .42, .3], .4, 1.2);
      this.dust(e.x, g, e.y, 2.4);
      this.chunks(e.x, g + .1, e.y, 14, 6, [.13, .1, .08], .22);
      this.shock(e.x, g, e.y, (e.r || 1.6) * 2, .35, .4);
      this.shakeAt(e.x, e.y, .35);
      if (e.r) this.burnt(e.x, e.y, 1.1);
    } else if (e.ab === 'scorch') {
      for (let i = 0; i < 70; i++) {
        const a = R() * 6.283, r = Math.sqrt(R()) * e.r;
        this.lick(e.x + Math.cos(a) * r, g + .1, e.y + Math.sin(a) * r, 1.1);
      }
      this.fire(e.x, g + .2, e.y, e.r * .5, 9, [1, .45, .1], 1.6);
      this.glow(e.x, e.y, e.r * 2.4, [1, .4, .1], .8, .8, 1.5);
      this.wave(e.x, g, e.y, e.r * 1.2, [1, .5, .15], .5, 1.2);
      for (let i = 0; i < 5; i++) { const a = i * 1.257; this.burnt(e.x + Math.cos(a) * e.r * .5, e.y + Math.sin(a) * e.r * .5, 1.3); }
    } else if (e.ab === 'sear') {
      const dx = e.x - e.x0, dz = e.y - e.y0, y0 = this.groundY(e.x0, e.y0) + 1.8;
      for (let i = 1; i <= 16; i++) {
        const k = i / 16, X = e.x0 + dx * k, Z = e.y0 + dz * k, Y = this.groundY(X, Z) + .1;
        this.after(k * .3, () => {
          this.beam(e.x0, y0, e.y0, X, Y, Z, .04, [1, .14, .04], .09, 2.4);
          this.fire(X, Y, Z, .34, 1, [1, .45, .12]);
          this.spark(X, Y, Z, 3, EMBER, 3, .08);
          for (let j = 0; j < 3; j++) this.lick(X + (R() - .5) * .7, Y, Z + (R() - .5) * .7, 1);
        });
        if (i % 3 === 0) { this.glow(X, Z, 2.4, [1, .4, .1], .5, .6); this.burnt(X, Z, .7); }
      }
    } else if (e.ab === 'assemble') {
      this.spark(e.x, g + 1.2, e.y, 30, c.r, 4, .12);
      this.crackle(e.x, g + 1, e.y, 1.3, 5, [1, .3, .15], .4);
      this.wave(e.x, g, e.y, 2.6, RED, .5, 1);
      this.bubble(e.x, g, e.y, 1.9, RED, .6, 1.2);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.28;
        this.pSmoke.add(
          e.x + Math.cos(a) * 1.6, g + .3, e.y + Math.sin(a) * 1.6, Math.cos(a), 1.2, Math.sin(a), 1.2, .5, 1.6, .7, .7, .72, .5
        );
      }
    } else if (e.ab === 'brood') {
      this.goo(e.x, g + .5, e.y, 18, 4, [.32, .08, .06]);
      this.wave(e.x, g, e.y, 2.4, [.8, .2, .12], .4, 1);
    } else if (e.ab === 'vent') {
      this.wave(e.x, g, e.y, 3.2, [.7, .6, .5], .4, 1);
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * 6.28;
        this.pSmoke.add(e.x, g + .6, e.y, Math.cos(a) * 5, .5, Math.sin(a) * 5, .9 + R() * .4, .4, 1.8, .75, .7, .66, .5, 0, 2);
      }
    } else if (e.ab === 'web') { // thrown from the hind part, and it opens like a hand
      const w = [.86, .88, .9], r = e.r;
      this.beam(e.x0, this.groundY(e.x0, e.y0) + 1.5, e.y0, e.x, g + .4, e.y, .03, w, .3, 1.1, ROPE);
      for (let i = 0; i < 11; i++) {
        const p = i * .5712, n = p + .5712, at = (b, q) => [e.x + Math.cos(b) * r * q, g + .2 - q * .1, e.y + Math.sin(b) * r * q];
        this.beam(...at(p, 0), ...at(p, 1.05), .018, w, 4.6, .9, ROPE);
        for (const q of [.28, .5, .72, .93]) this.beam(...at(p, q), ...at(n, q), .012, w, 4.6, .8, ROPE);
      }
    } else if (e.ab === 'snare') {
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.28;
        this.beam(e.x, g + .3, e.y, e.x + Math.cos(a) * e.r, g + .15, e.y + Math.sin(a) * e.r, .025, [.9, .7, .4], .7, 1, ROPE);
        this.spark(e.x + Math.cos(a) * e.r, g + .15, e.y + Math.sin(a) * e.r, 2, EMBER, 2, .07);
      }
      this.spark(e.x, g + .3, e.y, 14, c.s, 4);
    } else if (e.ab === 'leap') {
      this.dust(e.x0, g, e.y0, .8);
      this.chunks(e.x0, g + .1, e.y0, 4, 3, [.13, .1, .08], .1);
    } else if (e.ab === 'siege') for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.28;
      this.pSmoke.add(e.x + Math.cos(a), g + .1, e.y + Math.sin(a), Math.cos(a), .4, Math.sin(a), 1, .3, 1, .5, .48, .45, .5);
    }
  },
  heal(e) {
    const s = this.sim;
    const a = s.byId.get(e.id), b = s.byId.get(e.to);
    if (a && b && this.lit(a.x, a.y)) {
      const p = this.posOf(a), q = this.posOf(b);
      this.beam(p[0], p[1] + .8, p[2], q[0], q[1] + .6, q[2], .09, [1, .6, .2], .3, 1.5, FLOW);
      this.pAdd.add(q[0], q[1] + .6, q[2], 0, .4, 0, .4, .3, .9, 1, .75, .35, .6, 0, .8, RING);
      for (let i = 0; i < 2; i++) this.pAdd.add(
        q[0] + (R() - .5) * b.r, q[1] + .2, q[2] + (R() - .5) * b.r, 0, 1.4, 0, .6, .05, .02, 1, .8, .4, 1, 0, .8, STREAK
      );
    }
  },
  spawn(e) {
    const c = FXCOL;
    if (!(this.lit(e.x, e.y))) return;
    const g = this.groundY(e.x, e.y);
    if (e.def[0] === 'm') {
      this.petals(e.x, g + .3, e.y, 9, 2.8);
      this.gore(e.x, g + .4, e.y, 5, 0, 0, 2);
    } else if (e.def[0] === 'r') this.spark(e.x, g + .5, e.y, 8, c.r, 2.4, .1);
    else if (e.def[0] === 'e') this.wave(e.x, g, e.y, 1.4, BLUE, .4, .8); else this.dust(e.x, g, e.y, .5);
  },
  impact(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y), n = e.size;
    this.boom(e.x, g + .3, e.y, .9 + n * .5, c.r);
    this.dust(e.x, g, e.y, n * 1.4);
    this.wave(e.x, g, e.y, n * 1.7, [1, .5, .28], .5, 1);
    this.wave(e.x, g, e.y, n * 2.4, [.5, .4, .3], .8, .5);
    this.burnt(e.x, e.y, Math.min(2.2, n * .6));
    this.glow(e.x, e.y, n * 3, [1, .4, .14], .8, .5);
    this.shakeAt(e.x, e.y, .25 + n * .12);
    this.chunks(e.x, g + .2, e.y, 10 + n * 4, 6, [.1, .08, .07], .22);
    this.fling(e.x, g + .3, e.y, 2 + n, 5.5, c.r);
    this.shock(e.x, g + .3, e.y, n * 2.6, .5, .7);
    for (let i = 0; i < 16 + n * 4; i++) { // the ground is thrown up in a column and comes down as gravel
      const a = R() * 6.28, q = R() * n * .3, v = 5 + R() * 6;
      this.pSmoke.add(e.x + Math.cos(a) * q, g + .2, e.y + Math.sin(a) * q, Math.cos(a) * (1 + R() * 2.4), v, Math.sin(a) * (1 + R() * 2.4), 1.2 + R() * .9, .4, 1.7, .3, .22, .16, .6, 7, 1.1);
    }
    for (let i = 0; i < 3; i++) this.after(.12 + i * .16, () => this.wave(e.x, g, e.y, n * (1.6 + i * .8), i ? [.5, .4, .3] : [1, .45, .2], .7, .7));
    this.after(.35, () => { for (let i = 0; i < 9; i++) { const a = i * .7 + R(), q = n * (.6 + R() * .5); this.dust(e.x + Math.cos(a) * q, g, e.y + Math.sin(a) * q, .7); } });
  },
  touch(e) {
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y), n = e.size;
    this.wave(e.x, g, e.y, n * 1.5, BLUE, .5, 1.1);
    this.bubble(e.x, g, e.y, n * .9, BLUE, .6, .9, .6);
    for (let i = 0; i < 16 + n * 6; i++) {
      const a = i * 2.4, v = 2 + R() * 3;
      this.pSmoke.add(
        e.x + Math.cos(a) * n * .5, g + .15, e.y + Math.sin(a) * n * .5, Math.cos(a) * v, .3, Math.sin(a) * v, 1, .4, 1.5, .4, .37, .34,
        .45, 0, 1.6
      );
    }
    for (let i = 0; i < 8; i++) { // the landing gear gives way with a hiss, and the lamps of the deck go on one after the other
      const a = i * .785, X = e.x + Math.cos(a) * n * .5, Z = e.y + Math.sin(a) * n * .5;
      for (let k = 0; k < 3; k++) this.pSmoke.add(X, g + .25, Z, Math.cos(a) * (1.5 + k), .7, Math.sin(a) * (1.5 + k), .6 + R() * .4, .14, .9, .8, .86, .92, .4, 0, 2.4);
      this.after(.15 + i * .05, () => { this.flash(X, g + .3, Z, .5, BLUE, .3); this.glow(X, Z, 1.4, BLUE, .8, .4); });
    }
    this.shakeAt(e.x, e.y, .24);
  },
  snap(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    if (e.def === 's_jaw') {
      this.spark(e.x, g + .3, e.y, 12, [1, .8, .5], 3.4, .1);
      this.flash(e.x, g + .3, e.y, .9, EMBER, .06);
      this.dust(e.x, g, e.y, .7);
      this.wave(e.x, g, e.y, 1.2, [.7, .6, .45], .25, .8);
      this.shakeAt(e.x, e.y, .1);
    } else if (e.def === 's_mine') {
      this.boom(e.x, g + .2, e.y, 1.5, c.s);
      this.dust(e.x, g, e.y, 2);
      this.burnt(e.x, e.y, 1.4);
      this.wave(e.x, g, e.y, 2.6, [1, .6, .3], .4, 1);
      this.shakeAt(e.x, e.y, .4);
      this.spark(e.x, g + .3, e.y, 26, [1, .85, .6], 7, .1);
    } else {
      this.goo(e.x, g + .3, e.y, 14, 4);
      this.spark(e.x, g + .3, e.y, 12, [.7, .95, 1], 3.5, .08);
      this.burnt(e.x, e.y, 1.6, 1);
      this.wave(e.x, g, e.y, 2.4, ACID, .5, 1);
    }
  },
  sunfall(e) {
    // seen from afar, whoever is watching the place
    const g = this.groundY(e.x, e.y), far = Math.hypot(e.x - this.look.x, e.y - this.look.z), near = Math.max(0, 1 - far / 70);
    this.white = near * (this.shakeK ? 1 : .3);
    if (far > 60) return;
    this.mush.push({ x: e.x, y: e.y, g, t: 0, d: 8 });
    for (const [q, d] of [[.8, .5], [1.15, .9], [1.7, 1.5], [2.4, 2.3]]) this.wave(e.x, g, e.y, e.r * q, [1, .78, .5], d, 1);
    this.glow(e.x, e.y, e.r * 3.4, [1, .6, .25], 1.5, 2.4);
    this.boom(e.x, g + 1, e.y, 5, [1, .6, .25]);
    this.bubble(e.x, g, e.y, e.r * 1.25, [1, .7, .45], 1.3, 2.6, .05);
    this.shock(e.x, g + 1, e.y, e.r * 3.4, 1.3, 1.6);
    this.after(.25, () => this.shock(e.x, g + 1, e.y, e.r * 2.6, 1, 1));
    this.fling(e.x, g + 1, e.y, 22, 13, [1, .5, .15]);
    for (let i = 0; i < 18; i++) {
      const a = R() * 6.28, v = R() * 3.4;
      this.pSmoke.add(
        e.x + Math.cos(a) * v, g + 1 + R() * 3, e.y + Math.sin(a) * v, Math.cos(a) * 3, 1.5 + R() * 2, Math.sin(a) * 3, 1.2 + R() * .9, 2.4,
        6, 1, .5 + R() * .2, .14, 1, 0, .8, FIRE
      );
    }
    for (let i = 0; i < 100; i++) {
      const a = i / 100 * 6.283, v = 13 + R() * 5;
      this.pSmoke.add(
        e.x + Math.cos(a) * 1.5, g + .3 + R() * .5, e.y + Math.sin(a) * 1.5, Math.cos(a) * v, .4 + R(), Math.sin(a) * v, 1.5 + R() * 1.2,
        .9, 3, .42, .34, .27, .6, 0, 1.7
      );
    }
    for (let q = 0; q < 3; q++) for (let i = 0; i < [1, 6, 12][q]; i++) {
      const a = i / [1, 6, 12][q] * 6.283;
      this.burnt(e.x + Math.cos(a) * q * e.r * .32, e.y + Math.sin(a) * q * e.r * .32, 2.1);
    }
    this.shakeAt(e.x, e.y, 2.5);
  },
  // It begins to burn; the beam itself is drawn in daybreak as long as it lasts
  dawn(e) {
    const c = FXCOL, u = this.sim.byId.get(e.id), st = this.st.get(e.id), a = Math.atan2(e.y - e.y0, e.x - e.x0), k = u?.scale || 1;
    if (!this.lit(e.x, e.y) && !this.lit(e.x0, e.y0)) return;
    const g = this.groundY(e.x, e.y), yaw = st?.yaw ?? a, x = e.x0 + Math.cos(yaw) * 4.08 * k, z = e.y0 + Math.sin(yaw) * 4.08 * k,
      y = (st?.y ?? this.groundY(e.x0, e.y0) + 4) + 1.24 * k, Y = e.tair ? g + 4.2 : g + .5;
    for (let i = 0; i < 4; i++) this.after(i * .1, () => this.bolt(x, y, z, e.x, Y, e.y, [.35, .7, 1], .3, 1.6, .28));
    this.flash(x, y, z, 6, BLUE, .25);
    this.crackle(x, y, z, 1.8, 6, BLUE, .4);
    this.bubble(e.x, e.tair ? Y - 1 : g, e.y, e.r * 2, [.55, .8, 1], .8, 2.2);
    this.shock(e.x, Y, e.y, e.r * 4, .7, 1.2);
    this.boom(e.x, Y, e.y, 3, c.e);
    this.boom(e.x, Y - .2, e.y, 2, [1, .6, .3]);
    this.crackle(e.x, Y, e.y, 2.4, 8, BLUE, .6);
    this.spark(e.x, Y, e.y, 40, [.6, .85, 1], 9, .14);
    this.glow(e.x, e.y, 12, BLUE, .9, .8, 3);
    this.shakeAt(e.x, e.y, 1.1);
    if (st) this.shove(st, -Math.cos(yaw), -Math.sin(yaw), 3);
    if (e.tair) return;
    for (const [q, d] of [[1.4, .4], [2.2, .8]]) this.wave(e.x, g, e.y, e.r * q, [.6, .8, 1], d, 1);
    this.dust(e.x, g, e.y, 4);
    this.burnt(e.x, e.y, 2.4);
    this.chunks(e.x, g + .3, e.y, 18, 8, [.1, .085, .075], .22);
  },
  // An idle tower sends its light to the one that fires
  join(e) {
    if (!this.lit(e.x0, e.y0) && !this.lit(e.x, e.y)) return;
    const at = (id, x, y) => this.groundY(x, y) + (MODELS[this.sim.byId.get(id)?.def.id]?.h || 2) * .85;
    this.beam(e.x0, at(e.id, e.x0, e.y0), e.y0, e.x, at(e.to, e.x, e.y), e.y, .05, e.fx === 'verdict' ? [1, .12, .05] : [.3, .62, 1], .22, 2.2);
  },
  unite(e) {
    if (!this.lit(e.x, e.y) && !this.lit(e.x0, e.y0)) return;
    const n = e.size, a = Math.atan2(e.y - e.y0, e.x - e.x0), x = e.x0 + Math.cos(a) * 1.5, z = e.y0 + Math.sin(a) * 1.5, y = this.groundY(e.x0, e.y0) + 1.05, g = this.groundY(e.x, e.y);
    this.beam(x, y, z, e.x, g + .7, e.y, .06 + n * .035, [.7, .9, 1], .5, 3);
    this.beam(x, y, z, e.x, g + .7, e.y, .16 + n * .09, [.12, .42, 1], .7, 1, FLOW);
    this.flash(x, y, z, 1.6 + n * .5, BLUE, .2);
    this.boom(e.x, g + .3, e.y, .9 + n * .28, FXCOL.e);
    this.bubble(e.x, g, e.y, 1.3 + n * .25, BLUE, .6, 1.6);
    this.crackle(e.x, g + .7, e.y, .8 + n * .2, 2 + n, BLUE, .4);
    this.glow(e.x, e.y, 4 + n, BLUE, .8, .6, 2);
    this.burnt(e.x, e.y, 1 + n * .2);
    this.shakeAt(e.x, e.y, .12 + n * .09);
  },
  rod(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    this.beam(e.x - 5, g + 46, e.y - 3, e.x, g, e.y, .5, [.5, .75, 1], .55, 2.6);
    this.beam(e.x - 5, g + 46, e.y - 3, e.x, g, e.y, 1, [.4, .65, 1], .8, .7, FLOW);
    this.bubble(e.x, g, e.y, e.r * 1.5, [.6, .8, 1], .7, 2);
    this.shock(e.x, g + .5, e.y, e.r * 3, .7, 1.2);
    this.crackle(e.x, g + .8, e.y, 2.2, 6, BLUE, .5);
    this.fling(e.x, g + .5, e.y, 10, 9, c.e);
    this.boom(e.x, g + .5, e.y, 3.4, c.e);
    this.boom(e.x, g + .2, e.y, 2.2, [1, .6, .3]);
    this.dust(e.x, g, e.y, 5);
    for (const [k, d] of [[1.3, .4], [2, .7], [2.8, 1.1]]) this.wave(e.x, g, e.y, e.r * k, [.7, .85, 1], d, 1);
    this.burnt(e.x, e.y, 2.2);
    for (let i = 0; i < 6; i++) this.burnt(e.x + Math.cos(i * 1.05) * 1.9, e.y + Math.sin(i * 1.05) * 1.9, 1.3);
    this.glow(e.x, e.y, 12, BLUE, .9, .7, 3);
    this.shakeAt(e.x, e.y, 1.3);
    this.chunks(e.x, g + .3, e.y, 34, 10, [.1, .085, .075], .28);
    for (let i = 0; i < 14; i++) this.pSmoke.add(
      e.x, g + .4, e.y, (R() - .5) * 2, 2.5 + i * .5, (R() - .5) * 2, 2 + R(), 1.2, 3.6 - i * .1, .22, .2, .19, .7, 1.2, .8
    );
  },
  // Ready: every maker has his own way of saying so
  tier(e) { this.risen(e); },
  post(e) { this.flagged(e); },
  trained(e) {
    const d = UNITS[e.def], b = d.only && this.sim.byId.get(e.id);
    if (b) this.unveil(b, d);
  },
  built(e) {
    const s = this.sim, c = FXCOL;
    const b = s.byId.get(e.id);
    if (b && this.lit(b.x, b.y)) this.finish(b, c[b.def.f]);
  },
};
