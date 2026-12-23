// What every event of the simulation looks like. The functions run as methods of the View.
import { MODELS } from '../models.js';
import { DEF } from '../data.js';
import { FXCOL } from './shared.js';

// Weight of a shot for the one who fires it: positive pushes back, negative lunges forward
const KICK = {
  rivet: .5, broadside: .25, cannon: 2.4, shell: 3, harpoon: 2.6, acid: 1, glob: 2.6, laser: .35, rocket: 1.6, plasma: 1.2, rail: 2.6,
  ebeam: .3, nova: 1.6, beam: .2, claw: -1.6, melee: -1, smash: -2.8, lash: -1.2,
};

export const ON = {
  shot(e) {
    const s = this.sim, c = FXCOL;
    if (!this.lit(e.x, e.y) && !this.lit(e.tx, e.ty)) return;
    const u = s.byId.get(e.id), to = s.byId.get(e.to), M = u && MODELS[u.def.id], st = u && this.st.get(e.id),
      a = Math.atan2(e.ty - e.y, e.tx - e.x), k = u?.scale || 1;
    const mz = (e.mz && e.mz.map(n => n * (M.grow || 1)))
        || (u?.def.id === 's_tur'
          ? [1, 1.4, 0]
          : u?.def.id === 'r_tur' ? [.35, 1.7, .42]
          : u?.sieged ? M.siegeMuzzle
          : M?.muzzle || [.4, (M?.h || 1) * .6, 0]), side = M?.side ? (Math.random() < .5 ? -1 : 1) : 1,
      ox = mz[0] * k * (M?.side ? Math.random() * 2 - .8 : 1), oz = mz[2] * side * k;
    const x = e.x + ox * Math.cos(a) - oz * Math.sin(a), z = e.y + ox * Math.sin(a) + oz * Math.cos(a),
      y = (st?.y ?? this.groundY(e.x, e.y)) + mz[1] * k, tr = to?.r || .4, ts2 = to && this.st.get(e.to),
      Y = (ts2?.y ?? this.groundY(e.tx, e.ty)) + (to ? (MODELS[to.def.id]?.h || 1) * .45 : .5),
      j = () => (Math.random() - .5) * tr,
      X = e.tx + j(), Z = e.ty + j();
    if (st && KICK[e.fx]) this.shove(st, -Math.cos(a), -Math.sin(a), KICK[e.fx] * (e.mz ? .15 : e.fx === 'rivet' || u.def.air ? .6 : 1));
    switch (e.fx) {
      case 'rivet':
      case 'broadside':
        this.pAdd.add(x, y, z, 0, 0, 0, .07, .6, .2, 1, .7, .3, 1);
        this.beam(x, y, z, X, Y, Z, .035, [1, .7, .35], .07, 1.8);
        this.spark(X, Y, Z, 2, [1, .7, .3], 2, .09);
        if (e.fx === 'broadside') this.pSmoke.add(x, y, z, Math.random() - .5, .3, Math.random() - .5, .8, .2, .7, .3, .28, .26, .4);
        break;
      // see flamer()
      case 'flame':
        if (e.mz) {
          const R = Math.random, l = Math.hypot(e.tx - x, e.ty - z) || 1, cx = (e.tx - x) / l, cz = (e.ty - z) / l;
          for (let i = 0; i < 26; i++) {
            const q = R(), v = (l + 1) / .3 * (1.1 - q * .4);
            this.pAdd.add(
              x + cx * q * .5, y, z + cz * q * .5, cx * v + (R() - .5) * v * .16, (Y - y) / .35 + (R() - .5),
              cz * v + (R() - .5) * v * .16, .2 + q * .25, .3, 1.1, 1, .5 - q * .25, .09, .55, -4, 2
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
        const b = e.fx === 'shell' ? 1.6 : 1;
        this.pAdd.add(x, y, z, 0, 0, 0, .1, 1.4 * b, .5, 1, .75, .4, 1);
        for (let i = 0; i < 6 * b; i++) this.pSmoke.add(
          x, y, z, Math.cos(a) * (1 + Math.random() * 2), .4, Math.sin(a) * (1 + Math.random() * 2), .9, .25 * b, .9 * b, .35, .32, .3, .5
        );
        if (b > 1) { // the great gun: a tongue of fire, two jets of smoke out of the muzzle brake, and the ground jumps
          const C = Math.cos(a), N = Math.sin(a), G = this.groundY(e.x, e.y), R = Math.random;
          this.shakeAt(x, z, .4);
          this.pAdd.add(x, y, z, 0, 0, 0, .09, 5.5, 3, 1, .85, .6, 1);
          this.glow(x, z, 7, [1, .45, .14], .6, .22);
          for (let i = 0; i < 16; i++) {
            const v = 4 + R() * 11;
            this.pAdd.add(
              x, y, z, C * v + (R() - .5) * 2.4, v * .42 + (R() - .5) * 2, N * v + (R() - .5) * 2.4, .1 + R() * .16, .9, .25, 1,
              .55 + R() * .25, .15, .9, 0, 3
            );
          }
          for (const q of [-1, 1]) for (let i = 0; i < 6; i++) {
            const v = 2 + R() * 4;
            this.pSmoke.add(
              x, y, z, -N * v * q + C * v * .3, .3 + R() * .5, C * v * q + N * v * .3, .8 + R() * .7, .35, 1.6, .42, .38, .34, .6, 0, 2.6
            );
          }
          for (let i = 0; i < 6; i++) this.pSmoke.add(
            x + C * .4, y, z + N * .4, C * (1 + R() * 3), .5, N * (1 + R() * 3), 1.3 + R(), .5, 2.1, .4, .36, .33, .5, 0, 1.4
          );
          this.dust(e.x, G, e.y, 2.3);
          this.wave(e.x, G, e.y, 3.4, [.55, .4, .25], .4, .7);
          this.spark(x, y, z, 10, [1, .7, .3], 5, .11);
        }
        break;
      }
      case 'harpoon': this.pSmoke.add(x, y, z, Math.cos(a), .4, Math.sin(a), .6, .3, .8, .6, .58, .55, .5); break;
      case 'claw':
      case 'melee': this.spark(X, Y, Z, 3, to?.def.f === 's' ? [1, .7, .3] : to?.def.f === 'r' ? [.5, .8, 1] : [.6, .9, .2], 2, .1); break;
      case 'saw': this.spark(X, Y, Z, 4, to && MODELS[to.def.id]?.org ? [.6, .9, .2] : [1, .8, .5], 3.4, .1); break;
      case 'laser':
        this.beam(x, y, z, X, Y, Z, .1, [1, .02, .01], .15, 1);
        this.beam(x, y, z, X, Y, Z, .028, [1, .3, .2], .12, 1.1);
        this.pAdd.add(x, y, z, 0, 0, 0, .09, .8, .2, 1, .25, .1, 1);
        this.pAdd.add(X, Y, Z, 0, 0, 0, .16, .9, .2, 1, .35, .15, 1);
        this.spark(X, Y, Z, 4, [1, .45, .2], 2.6, .09);
        break;
      case 'plasma': this.pAdd.add(x, y, z, 0, 0, 0, .1, 1.1, .3, .45, .78, 1, 1); this.glow(x, z, 2, [.4, .7, 1], .25, .12); break;
      case 'rail': {
        this.beam(x, y, z, X, Y, Z, .05, [.75, .9, 1], .5, 1.6);
        this.beam(x, y, z, X, Y, Z, .16, [.2, .45, 1], .3, .8);
        const n = 14;
        for (let i = 1; i < n; i++) {
          const q = i / n, w = i * 1.3;
          this.pAdd.add(
            x + (X - x) * q + Math.cos(w) * .16, y + (Y - y) * q + Math.sin(w) * .16, z + (Z - z) * q, 0, .1, 0, .5, .18, .05, .5, .8, 1,
            .9
          );
        }
        this.pAdd.add(x, y, z, 0, 0, 0, .14, 1.8, .4, .7, .9, 1, 1);
        this.boom(X, Y - .2, Z, .5, c.e, [.14, .15, .18]);
        break;
      }
      case 'ebeam':
        this.beam(x, y, z, X, Y, Z, .09, [.25, .6, 1], .32, 1.1);
        this.beam(x, y, z, X, Y, Z, .03, [.8, .95, 1], .28, 1.3);
        this.pAdd.add(X, Y, Z, 0, 0, 0, .25, 1.2, .3, .5, .8, 1, 1);
        this.spark(X, Y, Z, 6, [.6, .85, 1], 3, .1);
        break;
      case 'nova':
        this.beam(x, y, z, X, Y, Z, .42, [.2, .5, 1], .55, 1);
        this.beam(x, y, z, X, Y, Z, .14, [.85, .95, 1], .45, 1.5);
        this.pAdd.add(x, y, z, 0, 0, 0, .3, 4, 1, .5, .8, 1, 1);
        this.boom(X, Y - .3, Z, 1.8, c.e, [.14, .15, .18]);
        this.wave(X, this.groundY(e.tx, e.ty), Z, 3.4, [.4, .75, 1], .5, 1);
        this.shakeAt(X, Z, .5);
        if (!e.tair) this.burnt(e.tx, e.ty, 1.6);
        break;
      case 'rocket': {
        const R = Math.random;
        this.pAdd.add(x, y, z, 0, 0, 0, .12, 1.5, .5, 1, .6, .25, 1);
        this.glow(x, z, 3.4, [1, .42, .14], .4, .25);
        for (let i = 0; i < 9; i++) this.pSmoke.add(
          x, y, z, -Math.cos(a) * (1 + R() * 3) + (R() - .5), .3 + R() * .6, -Math.sin(a) * (1 + R() * 3) + (R() - .5), .8 + R() * .5,
          .22, 1.1, .45, .42, .4, .5, 0, 2
        );
        break;
      }
      case 'glob':
      case 'acid':
        if (e.mz) {
          const R = Math.random;
          for (let i = 0; i < 12; i++) this.pSmoke.add(
            x, y, z, Math.cos(a) * (2 + R() * 4) + (R() - .5) * 2, 1.5 + R() * 2.5, Math.sin(a) * (2 + R() * 4) + (R() - .5) * 2,
            .5 + R() * .3, .16, .08, .5, .85, .12, 1, 11, .4
          );
          this.pAdd.add(x, y, z, 0, .5, 0, .2, .7, .2, .6, 1, .2, .8);
        }
        break;
      case 'lash': {
        let px = x, py = y, pz = z;
        for (let i = 1; i <= 7; i++) {
          const q = i / 7, w = Math.sin(q * Math.PI), nx = x + (X - x) * q - Math.sin(a) * w * .5,
            ny = y + (Y - y) * q + w * .9, nz = z + (Z - z) * q + Math.cos(a) * w * .5;
          this.beam(px, py, pz, nx, ny, nz, .13 * (1.2 - q), [.34, .16, .42], .26, .8);
          px = nx;
          py = ny;
          pz = nz;
        }
        this.dust(e.tx, this.groundY(e.tx, e.ty), e.ty, .7);
        this.spark(X, Y, Z, 6, [.8, .6, .9], 3, .1);
        break;
      }
      case 'mind': this.psi(x, y, z, X, Y, Z, .05); this.pAdd.add(X, Y, Z, 0, 0, 0, .35, .4, 1.5, .7, .35, 1, .9); break;
      case 'smash':
        this.pSmoke.add(X, this.groundY(e.tx, e.ty) + .2, Z, 0, .5, 0, .8, .6, 1.8, .3, .25, .2, .5);
        this.spark(X, Y, Z, 10, [1, .8, .5], 4);
        this.wave(X, this.groundY(e.tx, e.ty), Z, 1.9, [.45, .35, .25], .3, .7);
        this.shakeAt(X, Z, .26);
        break;
      case 'beam': {
        const h = Math.min(1, e.hot / 7), C = [1, .03 + h * .5, .01 + h * .34];
        this.beam(x, y, z, e.tx, Y, e.ty, .05 + h * .08, C, .55, .95 + h * .7);
        this.pAdd.add(e.tx, Y, e.ty, 0, 0, 0, .3, .8 + h * 1.2, .3, ...C, 1);
        this.pAdd.add(x, y, z, 0, 0, 0, .3, .7 + h * .4, .3, ...C, 1);
        if (h > .4) this.spark(X, Y, Z, 3 + h * 5, C, 3, .1);
        break;
      }
    }
  },
  hit(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y) + (e.air ? 3.4 : .5);
    if (e.fx === 'shell') { // earth and fire go up, the pressure wave runs out, and a black crater stays
      const G = g - .5, R = Math.random;
      this.pAdd.add(e.x, G + 1.5, e.y, 0, 0, 0, .09, 5.5, 4, 1, .8, .5, .8);
      this.glow(e.x, e.y, 9, [1, .42, .12], .55, .5);
      this.boom(e.x, G + .2, e.y, 2.2, c.s);
      this.dust(e.x, G, e.y, 2.9);
      this.wave(e.x, G, e.y, 4.6, [1, .8, .5], .3, 1);
      this.shakeAt(e.x, e.y, .6);
      this.burnt(e.x, e.y, 1.7);
      for (let i = 0; i < 26; i++) {
        const a = R() * 6.28, v = R() * 3.4;
        this.pSmoke.add(
          e.x, G + .2, e.y, Math.cos(a) * v, 4 + R() * 7, Math.sin(a) * v, .8 + R() * .7, .12 + R() * .26, .1, .11, .085, .065, 1, 15, .3
        );
      }
      for (let i = 0; i < 9; i++) {
        const a = R() * 6.28, v = R() * 1.3;
        this.pSmoke.add(
          e.x, G + .3, e.y, Math.cos(a) * v, 2 + i * .55, Math.sin(a) * v, 1.3 + R() * .9, .7, 2.5 - i * .08, .2, .165, .135, .7, 1.5, .9
        );
      }
    } else if (e.fx === 'cannon') {
      this.boom(e.x, g, e.y, .9, c.s);
      this.shakeAt(e.x, e.y, .13);
      if (!e.air) for (let i = 0; i < 7; i++) this.pSmoke.add(
        e.x, g - .3, e.y, (Math.random() - .5) * 4, 2.5 + Math.random() * 3, (Math.random() - .5) * 4, .5, .14, .08, .12, .09, .07, 1, 13,
        .3
      );
    } else if (e.fx === 'harpoon') this.spark(e.x, g, e.y, 9, [1, .8, .4], 4);
    else if (e.fx === 'rocket') {
      const G = g - .5;
      this.boom(e.x, e.air ? g : G + .2, e.y, e.spl ? .95 : .7, c.s);
      this.shakeAt(e.x, e.y, .1);
      if (!e.air && Math.random() < .5) this.burnt(e.x, e.y, .8);
    } else if (e.fx === 'glob') {
      const G = g - .5, R = Math.random;
      this.wave(e.x, G, e.y, 2.6, [.45, .9, .15], .4, .9);
      this.shakeAt(e.x, e.y, .2);
      for (let i = 0; i < 30; i++) {
        const a = R() * 6.28, v = R() * 4.5;
        this.pAdd.add(e.x, G + .3, e.y, Math.cos(a) * v, 2 + R() * 4, Math.sin(a) * v, .5 + R() * .5, .3, .06, .5, .95, .12, 1, 11, .4);
      }
      for (let i = 0; i < 8; i++) this.pSmoke.add(
        e.x + (R() - .5) * 1.5, G + .3, e.y + (R() - .5) * 1.5, 0, .7, 0, 1.6, .6, 1.9, .28, .42, .1, .5
      );
    } else if (e.fx === 'acid' || e.fx === 'spore') {
      this.spark(e.x, g, e.y, 7, c.m, 2.4, .17);
      this.pSmoke.add(e.x, g, e.y, 0, .5, 0, .8, .3, .9, .35, .55, .1, .45);
    } else if (e.fx === 'plasma') {
      this.pAdd.add(e.x, g, e.y, 0, 0, 0, .2, e.spl > 1 ? 3 : 1.4, .5, .45, .78, 1, 1);
      this.spark(e.x, g, e.y, e.spl > 1 ? 16 : 6, c.e, 3, .12);
      if (e.spl > 1) { this.wave(e.x, g - .4, e.y, 2.2, [.35, .65, 1], .3, .9); this.shakeAt(e.x, e.y, .1); }
    } else {
      this.spark(e.x, g, e.y, 6, c.r, 3);
      this.pAdd.add(e.x, g, e.y, 0, 0, 0, .15, 1, .2, ...c.r, .9);
    }
  },
  hurt(e) { this.struck(e); },
  die(e) { this.die(e); },
  blast(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    this.boom(e.x, g + .4, e.y, 2.4, c.s);
    this.dust(e.x, g, e.y, 3);
    this.burnt(e.x, e.y, 2);
    this.wave(e.x, g, e.y, e.r * 1.5, [1, .6, .35], .55, 1);
    this.shakeAt(e.x, e.y, .7);
    for (let k = 0; k < 7; k++) {
      let px = e.x, py = g + .8, pz = e.y;
      const a = k * .9 + Math.random();
      for (let i = 1; i < 5; i++) {
        const nx = e.x + Math.cos(a) * i * .8 + (Math.random() - .5) * .6, ny = g + .4 + Math.random(),
          nz = e.y + Math.sin(a) * i * .8 + (Math.random() - .5) * .6;
        this.beam(px, py, pz, nx, ny, nz, .08, [1, .5, .25], .35, 2.4);
        px = nx;
        py = ny;
        pz = nz;
      }
    }
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * 6.28, v = 2 + Math.random() * 5;
      this.pSmoke.add(
        e.x, g + .6, e.y, Math.cos(a) * v, 1 + Math.random() * 3, Math.sin(a) * v, 1.4 + Math.random(), .6, 2.6, .8, .76, .72, .6, 0, 1.6
      );
    }
  },
  feed(e) {
    const s = this.sim;
    const u = s.byId.get(e.id);
    if (u && this.lit(e.x, e.y)) {
      const g = this.groundY(e.x, e.y) + .3;
      for (let i = 0; i < 3; i++) this.pAdd.add(
        e.x + (Math.random() - .5) * .4, g, e.y + (Math.random() - .5) * .4, (u.x - e.x) * 2, 1, (u.y - e.y) * 2, .5, .22, .05, .55, 1,
        .25, 1
      );
      this.gore(e.x, g, e.y, 2, 0, 0, 1.2);
    }
  },
  eat(e) {
    const s = this.sim;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y), u = s.byId.get(e.id), R = Math.random;
    for (let i = 0; i < 5; i++) this.pSmoke.add(
      e.x, g + .3, e.y, (R() - .5) * 3, 1.5 + R() * 2.5, (R() - .5) * 3, .7, .16, .1, .22, .26, .1, 1, 8, .3
    );
    if (u) for (let i = 0; i < 3; i++) this.pAdd.add(e.x, g + .4, e.y, (u.x - e.x) * 2, 1.6, (u.y - e.y) * 2, .5, .24, .05, 1, .35, .12, 1);
  },
  bulk(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    this.gore(e.x, g + .6, e.y, 12, 0, 0, 2.4);
    this.spark(e.x, g + .6, e.y, 12, c.m, 2.6, .16);
    this.wave(e.x, g, e.y, 1.8, [.5, 1, .2], .45, .7);
  },
  land(e) {
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    if (DEF[e.def].air) { this.wave(e.x, g, e.y, 2.4, [.35, .7, 1], .5, .6); return; }
    this.boom(e.x, g + .1, e.y, 1, [1, .6, .3]);
    this.dust(e.x, g, e.y, 2.2);
    this.wave(e.x, g, e.y, 2.6, [.5, .75, 1], .4, .9);
    this.burnt(e.x, e.y, 1.1);
    this.shakeAt(e.x, e.y, .3);
  },
  beam(e) {
    const c = FXCOL;
    if (this.lit(e.x, e.y)) {
      const g = this.groundY(e.x, e.y);
      this.beam(e.x, g, e.y, e.x, g + 18, e.y, .7, [.35, .7, 1], .5, 1.2);
      this.spark(e.x, g + .6, e.y, 18, c.e, 3, .14);
    }
  },
  headless(e) {
    const s = this.sim, c = FXCOL;
    for (const b of s.units(e.pl)) if (this.lit(b.x, b.y)) this.spark(b.x, this.groundY(b.x, b.y) + .8, b.y, 6, c.r, 2.4, .12);
  },
  sprout(e) {
    if (this.lit(e.x, e.y)) {
      const g = this.groundY(e.x, e.y);
      this.dust(e.x, g, e.y, .8);
      this.gore(e.x, g + .1, e.y, 6, 0, 0, 1.6);
    }
  },
  tame(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    this.wave(e.x, g, e.y, 1.6, [1, .7, .3], .5, .9);
    this.spark(e.x, g + .8, e.y, 12, c.s, 2.4, .14);
  },
  mind(e) {
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y), y0 = this.groundY(e.x0, e.y0) + 3.2;
    for (let i = 0; i < 3; i++) this.psi(e.x0, y0, e.y0, e.x, g + 1, e.y, .09);
    for (let i = 0; i < 3; i++) setTimeout(() => this.scene && this.wave(e.x, g, e.y, 2.4, [.7, .3, 1], .7, 1), i * 160);
    this.spark(e.x, g + 1.2, e.y, 26, [.75, .4, 1], 2.6, .16);
  },
  fixed(e) {
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    this.spark(e.x, g + .8, e.y, 24, [1, .8, .4], 4, .14);
    for (let i = 0; i < 8; i++) this.pSmoke.add(
      e.x, g + 1, e.y, (Math.random() - .5) * 2, 1.4, (Math.random() - .5) * 2, 1.2, .4, 1.5, .1, .09, .085, .5
    );
  },
  cast(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    if (e.ab === 'hunt' || e.ab === 'burn' || e.ab === 'endure') {
      for (let i = 0; i < 3; i++) setTimeout(() => this.scene && this.wave(e.x, g, e.y, 26, [1, .1, .04], 1.5, .3), i * 260);
      this.beam(e.x, g + 3, e.y, e.x, g + 14, e.y, .25, [1, .08, .03], .8, 1);
    } else if (e.ab === 'ion') {
      this.wave(e.x, g, e.y, e.r * 1.5, [.4, .75, 1], .5, 1);
      for (let k = 0; k < 9; k++) {
        const a = k * .7, r = e.r;
        let px = e.x, py = g + .8, pz = e.y;
        for (let i = 1; i < 5; i++) {
          const nx = e.x + Math.cos(a) * r * i / 4 + (Math.random() - .5) * .4,
            ny = g + .3 + Math.random() * .9, nz = e.y + Math.sin(a) * r * i / 4 + (Math.random() - .5) * .4;
          this.beam(px, py, pz, nx, ny, nz, .06, [.45, .78, 1], .5, 1.6);
          px = nx;
          py = ny;
          pz = nz;
        }
      }
    } else if (e.ab === 'scream') {
      for (let i = 0; i < 4; i++) setTimeout(() => this.scene && this.wave(e.x, g, e.y, (e.r || 6) * 1.35, [.62, .25, 1], .8, .9), i * 170);
      this.glow(e.x, e.y, 9, [.5, .2, 1], .8, .8);
      this.shakeAt(e.x, e.y, .35);
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * 6.28, r = 1 + Math.random() * 5;
        this.pAdd.add(
          e.x + Math.cos(a) * r, g + .4 + Math.random(), e.y + Math.sin(a) * r, Math.cos(a) * 2, .6, Math.sin(a) * 2, .9, .3, .05, .65,
          .3, 1, .9
        );
      }
    } else if (e.ab === 'allguns') {
      this.wave(e.x, g, e.y, 4.5, [1, .7, .3], .5, .9);
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * 6.28;
        this.pSmoke.add(
          e.x + Math.cos(a) * 2, g + .4, e.y + Math.sin(a) * 2, Math.cos(a) * 2, 1, Math.sin(a) * 2, 1.1, .5, 1.8, .4, .37, .33, .5
        );
      }
    } else if (e.ab === 'net') {
      const n = 14, r = e.r;
      this.beam(e.x0, this.groundY(e.x0, e.y0) + .9, e.y0, e.x, g + .5, e.y, .03, [1, .8, .5], .2, 1.2);
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283, b = a + 2.2;
        this.beam(
          e.x + Math.cos(a) * r, g + .1, e.y + Math.sin(a) * r, e.x + Math.cos(b) * r, g + .35, e.y + Math.sin(b) * r, .025, [1, .8, .5],
          .9, 1.1
        );
      }
      this.dust(e.x, g, e.y, 1.2);
    } else if (e.ab === 'hurl' || e.ab === 'stampede') {
      this.wave(e.x, g, e.y, (e.r || 1.6) * 1.5, [.55, .42, .3], .4, 1);
      this.dust(e.x, g, e.y, 2.4);
      this.shakeAt(e.x, e.y, .35);
      if (e.r) this.burnt(e.x, e.y, 1.1);
    } else if (e.ab === 'scorch') {
      for (let i = 0; i < 70; i++) {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * e.r;
        this.lick(e.x + Math.cos(a) * r, g + .1, e.y + Math.sin(a) * r, 1.1);
      }
      this.glow(e.x, e.y, e.r * 2, [1, .4, .1], .7, .7);
      this.wave(e.x, g, e.y, e.r * 1.2, [1, .5, .15], .5, 1);
    } else if (e.ab === 'sear') {
      const dx = e.x - e.x0, dz = e.y - e.y0, y0 = this.groundY(e.x0, e.y0) + 1.8;
      for (let i = 1; i <= 16; i++) {
        const k = i / 16, X = e.x0 + dx * k, Z = e.y0 + dz * k, Y = this.groundY(X, Z) + .1;
        this.beam(e.x0, y0, e.y0, X, Y, Z, .05, [1, .2, .06], .18 + k * .4, 1.6);
        for (let j = 0; j < 3; j++) this.lick(X + (Math.random() - .5) * .7, Y, Z + (Math.random() - .5) * .7, 1);
        if (i % 3 === 0) { this.glow(X, Z, 2.4, [1, .4, .1], .5, .6); this.burnt(X, Z, .7); }
      }
    } else if (e.ab === 'assemble') {
      this.spark(e.x, g + 1.2, e.y, 30, c.r, 4, .15);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.28;
        this.pSmoke.add(
          e.x + Math.cos(a) * 1.6, g + .3, e.y + Math.sin(a) * 1.6, Math.cos(a), 1.2, Math.sin(a), 1.2, .5, 1.6, .7, .7, .72, .5
        );
      }
    } else if (e.ab === 'brood') this.spark(e.x, g + .5, e.y, 24, c.m, 4, .2);
    else if (e.ab === 'vent') for (let i = 0; i < 26; i++) {
      const a = i / 26 * 6.28;
      this.pSmoke.add(e.x, g + .6, e.y, Math.cos(a) * 5, .5, Math.sin(a) * 5, .9, .5, 1.7, .75, .7, .66, .6, 0, 2);
    }
    else if (e.ab === 'snare') {
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.28;
        this.beam(e.x, g + .3, e.y, e.x + Math.cos(a) * e.r, g + .15, e.y + Math.sin(a) * e.r, .05, [1, .7, .35], .7, 1.4);
      }
      this.spark(e.x, g + .3, e.y, 14, c.s, 4);
    } else if (e.ab === 'leap') this.pSmoke.add(e.x0, g + .2, e.y0, 0, .3, 0, .6, .4, 1.2, .3, .26, .2, .5);
    else if (e.ab === 'siege') for (let i = 0; i < 12; i++) {
      const a = i / 12 * 6.28;
      this.pSmoke.add(e.x + Math.cos(a), g + .1, e.y + Math.sin(a), Math.cos(a), .4, Math.sin(a), 1, .3, 1, .5, .48, .45, .5);
    }
  },
  heal(e) {
    const s = this.sim;
    const a = s.byId.get(e.id), b = s.byId.get(e.to);
    if (a && b && this.lit(a.x, a.y)) {
      const p = this.posOf(a), q = this.posOf(b);
      this.beam(p[0], p[1] + .8, p[2], q[0], q[1] + .6, q[2], .04, [1, .6, .2], .3, 1.6);
      this.spark(q[0], q[1] + .6, q[2], 2, [1, .8, .4], 1.5, .09);
    }
  },
  spawn(e) {
    const c = FXCOL;
    if (!(this.lit(e.x, e.y))) return;
    const g = this.groundY(e.x, e.y);
    if (e.def[0] === 'm') { this.spark(e.x, g + .3, e.y, 8, c.m, 2.5, .16); this.gore(e.x, g + .4, e.y, 7, 0, 0, 2); }
  },
  impact(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y), n = e.size, R = Math.random;
    this.boom(e.x, g + .3, e.y, .9 + n * .5, c.r);
    this.dust(e.x, g, e.y, n * 1.4);
    this.wave(e.x, g, e.y, n * 1.7, [1, .5, .28], .5, 1);
    this.wave(e.x, g, e.y, n * 2.4, [.5, .4, .3], .8, .5);
    this.burnt(e.x, e.y, Math.min(2.2, n * .6));
    this.glow(e.x, e.y, n * 3, [1, .4, .14], .8, .5);
    this.shakeAt(e.x, e.y, .25 + n * .12);
    for (let i = 0; i < 10 + n * 5; i++) {
      const a = R() * 6.28, v = 3 + R() * 6;
      this.pSmoke.add(
        e.x + Math.cos(a) * n * .5, g + .1, e.y + Math.sin(a) * n * .5, Math.cos(a) * v, 2 + R() * 5, Math.sin(a) * v, .7 + R() * .4, .2,
        .12, .1, .08, .07, 1, 12, .4
      );
    }
  },
  touch(e) {
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y), n = e.size;
    this.wave(e.x, g, e.y, n * 1.5, [.4, .72, 1], .5, .9);
    for (let i = 0; i < 16 + n * 6; i++) {
      const a = i * 2.4, v = 2 + Math.random() * 3;
      this.pSmoke.add(
        e.x + Math.cos(a) * n * .5, g + .15, e.y + Math.sin(a) * n * .5, Math.cos(a) * v, .3, Math.sin(a) * v, 1, .4, 1.5, .4, .37, .34,
        .45, 0, 1.6
      );
    }
    this.shakeAt(e.x, e.y, .16);
  },
  snap(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y);
    if (e.def === 's_jaw') {
      this.spark(e.x, g + .3, e.y, 12, [1, .8, .5], 3.4, .11);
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
      this.gore(e.x, g + .3, e.y, 7, 0, 0, 2);
      this.spark(e.x, g + .3, e.y, 16, [.7, .95, 1], 3.5, .1);
      this.wave(e.x, g, e.y, 2.4, [.5, 1, .2], .5, .8);
    }
  },
  sunfall(e) {
    // seen from afar, whoever is watching the place
    const g = this.groundY(e.x, e.y), R = Math.random, far = Math.hypot(e.x - this.look.x, e.y - this.look.z),
      near = Math.max(0, 1 - far / 70);
    this.flash = near * (this.shakeK ? 1 : .3);
    if (far > 60) return;
    this.mush.push({ x: e.x, y: e.y, g, t: 0, d: 8 });
    for (const [q, d] of [[.8, .5], [1.15, .9], [1.7, 1.5], [2.4, 2.3]]) this.wave(e.x, g, e.y, e.r * q, [1, .78, .5], d, 1);
    this.glow(e.x, e.y, e.r * 3.4, [1, .6, .25], 1.5, 2.4);
    this.boom(e.x, g + 1, e.y, 5, [1, .7, .35]);
    for (let i = 0; i < 26; i++) {
      const a = R() * 6.28, v = R() * 3;
      this.pAdd.add(
        e.x + Math.cos(a) * v, g + 1 + R() * 3, e.y + Math.sin(a) * v, Math.cos(a) * 2, 1.5 + R() * 2, Math.sin(a) * 2, 1 + R() * .8, 6,
        2, 1, .62 + R() * .3, .3, .9, 0, .8
      );
    }
    for (let i = 0; i < 130; i++) {
      const a = i / 130 * 6.283, v = 13 + R() * 5;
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
  rod(e) {
    const c = FXCOL;
    if (!this.lit(e.x, e.y)) return;
    const g = this.groundY(e.x, e.y), R = Math.random;
    for (const [w, i, d] of [[.9, 1.4, .5], [.35, 2.4, .4]]) this.beam(e.x - 5, g + 46, e.y - 3, e.x, g, e.y, w, [.75, .9, 1], d, i);
    this.boom(e.x, g + .5, e.y, 3.4, c.e);
    this.boom(e.x, g + .2, e.y, 2.2, [1, .6, .3]);
    this.dust(e.x, g, e.y, 5);
    for (const [k, d] of [[1.3, .4], [2, .7], [2.8, 1.1]]) this.wave(e.x, g, e.y, e.r * k, [.7, .85, 1], d, 1);
    this.burnt(e.x, e.y, 2.2);
    for (let i = 0; i < 6; i++) this.burnt(e.x + Math.cos(i * 1.05) * 1.9, e.y + Math.sin(i * 1.05) * 1.9, 1.3);
    this.glow(e.x, e.y, 12, [.7, .85, 1], 1.2, .7);
    this.shakeAt(e.x, e.y, 1.3);
    for (let i = 0; i < 40; i++) {
      const a = R() * 6.28, v = 4 + R() * 9;
      this.pSmoke.add(e.x, g + .3, e.y, Math.cos(a) * v, 4 + R() * 9, Math.sin(a) * v, 1 + R() * .6, .26, .14, .1, .085, .075, 1, 14, .3);
    }
    for (let i = 0; i < 14; i++) this.pSmoke.add(
      e.x, g + .4, e.y, (R() - .5) * 2, 2.5 + i * .5, (R() - .5) * 2, 2 + R(), 1.2, 3.6 - i * .1, .22, .2, .19, .7, 1.2, .8
    );
  },
  built(e) {
    const s = this.sim, c = FXCOL;
    const b = s.byId.get(e.id);
    if (b && this.lit(b.x, b.y)) this.spark(b.x, this.groundY(b.x, b.y) + 1, b.y, 26, c[b.def.f], 5, .18);
  },
};
