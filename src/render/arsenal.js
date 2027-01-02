// View, part: the newer weapons. Machine gun, shotgun, lightning, rotary cannon, laser gatling, autocannon, cold, the beam that never goes
// out, and what the Mutants throw: thorns, hornets, dust and boiling sap
import { STAR, STREAK, CHUNK, FIRE, GOO } from './particles.js';
import { TRACE, ROPE } from './light.js';

const R = Math.random, SAP = [1, .5, .1], VOLT = [.35, .6, 1], ICE = [.72, .9, 1], HOT = [1, .2, .05];

export const arsenal = {
  // from the muzzle x, y, z to X, Y, Z in the direction a
  volley(fx, x, y, z, X, Y, Z, a) {
    const C = Math.cos(a), N = Math.sin(a), l = Math.hypot(X - x, Z - z) || 1;
    const shell = (s, v = 1) => this.pSmoke.add( // the empty case
      x - C * .4, y, z - N * .4, -N * (1 + R()) * v, 1.7 + R(), C * (1 + R()) * v, .7, s, s, .8, .55, .2, 1, 12, .3, CHUNK
    );
    switch (fx) {
      case 'mg': // a burst of four, see the sound of the same name
        this.glow(x, z, 2, [1, .5, .18], .28, .3);
        for (let i = 0; i < 4; i++) this.after(i * .082, () => {
          const ex = X + (R() - .5) * .5, ey = Y + (R() - .5) * .4, ez = Z + (R() - .5) * .5;
          this.flash(x, y, z, .45 + R() * .3, [1, .62, .24], .045);
          this.pAdd.add(x + C * .14, y, z + N * .14, 0, 0, 0, .045, .75, .45, 1, .66, .28, .9, 0, 0, STAR);
          this.beam(x, y, z, ex, ey, ez, .022, [1, .64, .26], .055, 1.9, TRACE);
          this.spark(ex, ey, ez, 3, [1, .75, .4], 3, .09);
          this.pSmoke.add(ex, ey, ez, 0, .5, 0, .4, .1, .5, .32, .28, .24, .45);
          shell(.045);
          if (i === 3) this.pSmoke.add(x, y, z, C, .7, N, .8, .12, .6, .42, .4, .38, .35);
        });
        break;
      case 'scatter': // nails and glass, a hand wide at the muzzle and a door wide at the end
        this.flash(x, y, z, 1.7, [1, .68, .3], .07);
        this.fire(x + C * .3, y - .1, z + N * .3, .3, 2, [1, .5, .14]);
        this.glow(x, z, 3, [1, .48, .16], .5, .12);
        for (let i = 0; i < 10; i++) {
          const b = a + (R() * 2 - 1) * .36, d = l * (.65 + R() * .55), ex = x + Math.cos(b) * d, ez = z + Math.sin(b) * d, ey = Y + (R() - .5) * .8;
          this.beam(x, y, z, ex, ey, ez, .02, [1, .7, .34], .07 + R() * .04, 1.9, TRACE);
          if (R() < .5) this.spark(ex, ey, ez, 2, [1, .75, .4], 2.4, .08);
        }
        for (let i = 0; i < 7; i++) this.pSmoke.add(x, y, z, C * (1 + R() * 3) + R() - .5, .4, N * (1 + R() * 3) + R() - .5, .9 + R() * .5, .2, 1, .38, .35, .32, .45, 0, 1.8);
        break;
      case 'sniper': { // one crack: fire to both sides out of the muzzle brake, and a thread of light
        this.flash(x, y, z, 1.9, [1, .82, .5], .06);
        this.glow(x, z, 4, [1, .7, .35], .6, .12);
        for (const q of [-1, 1]) for (let i = 0; i < 5; i++) {
          const v = 2.5 + R() * 4;
          this.pSmoke.add(x, y, z, -N * v * q, .2 + R() * .5, C * v * q, .5 + R() * .4, .14, .8, .62, .6, .58, .42, 0, 3);
        }
        this.beam(x, y, z, X, Y, Z, .03, [1, .9, .7], .08, 3.2, TRACE);
        this.beam(x, y, z, X, Y, Z, .045, [.5, .55, .6], .5, .3);
        this.spark(X, Y, Z, 14, [1, .8, .5], 5, .1);
        this.chunks(X, Y - .2, Z, 3, 4);
        break;
      }
      case 'gatling':
        this.flash(x, y, z, .55 + R() * .25, [.75, .88, 1], .045);
        this.beam(x, y, z, X, Y, Z, .028, [.62, .82, 1], .06, 2.3, TRACE);
        this.spark(X, Y, Z, 3, [.8, .9, 1], 2.8, .08);
        shell(.05);
        if (R() < .3) this.pSmoke.add(x, y, z, C, .5, N, .6, .1, .5, .4, .42, .45, .3);
        break;
      case 'slug':
        this.flash(x, y, z, 1.25, [1, .66, .28], .06);
        this.beam(x, y, z, X, Y, Z, .06, [1, .6, .22], .07, 2.4, TRACE);
        this.glow(x, z, 2.6, [1, .48, .16], .4, .08);
        this.spark(X, Y, Z, 7, [1, .7, .35], 3.6, .1);
        this.chunks(X, Y - .2, Z, 2, 3);
        shell(.1, 1.6);
        this.pSmoke.add(x, y, z, C * 2, .5, N * 2, .8, .2, .9, .34, .32, .3, .4, 0, 1.6);
        break;
      case 'pulse': // one barrel of six: short, red, and the next one is already there
        this.beam(x, y, z, X, Y, Z, .034, [1, .22, .1], .06, 2.8);
        this.beam(x, y, z, X, Y, Z, .1, HOT, .07, .6);
        this.flash(x, y, z, .7 + R() * .3, HOT, .05);
        this.pAdd.add(X, Y, Z, 0, 0, 0, .1, .6, .3, 1, .35, .15, 1, 0, 0, STAR);
        this.glow(X, Z, 1.4, HOT, .4, .1);
        this.spark(X, Y, Z, 4, [1, .5, .25], 3, .07);
        if (R() < .3) this.pSmoke.add(X, Y, Z, 0, .8, 0, .5, .08, .45, .12, .1, .1, .45);
        break;
      case 'arc': this.leapt(x, y, z, X, Y, Z); this.flash(x, y, z, 1, VOLT, .08); break;
      case 'cryo': // a breath of winter
        for (let i = 0; i < 16; i++) {
          const v = (l + .6) / .4 * (.5 + R() * .6), b = a + (R() - .5) * .3;
          this.pSmoke.add(x, y, z, Math.cos(b) * v, (Y - y) / .4 + (R() - .5) * .6, Math.sin(b) * v, .34 + R() * .3, .12, .95, .62, .78, .9, .42, 0, 1.6);
          if (i % 3 === 0) this.pAdd.add(x, y, z, Math.cos(b) * v, (Y - y) / .4 + R() - .5, Math.sin(b) * v, .5, .05, .02, ...ICE, 1, 2, 1.4, STREAK);
        }
        this.glow(X, Z, 2, ICE, .3, .3);
        break;
    }
  },
  // What leaves the mouth of a Mutant, x, y, z, in the direction a
  hurled(fx, x, y, z, a) {
    const C = Math.cos(a), N = Math.sin(a);
    if (fx === 'thorn') this.petals(x, y, z, 3, 1.8, .15);
    else if (fx === 'sting') this.goo(x, y, z, 3, 1.6, [.5, .9, .14], .06, C * 2, N * 2);
    else if (fx === 'dust') for (let i = 0; i < 6; i++) this.pSmoke.add(x, y, z, C * R() * 2 + R() - .5, .3, N * R() * 2 + R() - .5, .9, .2, .9, .66, .55, .36, .4, 0, 1.2);
    else if (fx === 'resin') { this.goo(x, y, z, 5, 2.2, SAP, .13, C * 2, N * 2); this.pSmoke.add(x, y, z, 0, 1, 0, 1, .3, 1.2, .6, .55, .5, .4); }
  },
  // On its way: X, Z the direction, dy how it rises. Returns false if it is none of them
  thrown(fx, p, x, y, z, X, Z, dy) {
    const A = this.pAdd, D = this.pSmoke, T = this.time;
    if (fx === 'coconut') D.add(x, y, z, 0, 0, 0, .045, .26, .26, .3, .17, .08, 1, 0, 0, CHUNK);
    else if (fx === 'disc') { // a wheel of brambles that turns as it flies
      for (let i = 0; i < 8; i++) {
        const q = T * 21 + i * .785, c = q + .785;
        this.beam(x + Math.cos(q) * .3, y, z + Math.sin(q) * .3, x + Math.cos(c) * .3, y, z + Math.sin(c) * .3, .06, [.3, .42, .14], .03, 1.2, ROPE);
      }
    } else if (fx === 'bird') { // wings that beat
      const w = Math.sin(T * 26 + p.x0) * .22;
      this.beam(x - X * .2, y, z - Z * .2, x + X * .2, y, z + Z * .2, .05, [.5, .1, .08], .04, 1, ROPE);
      for (const s of [-1, 1]) this.beam(x, y, z, x - Z * .38 * s, y + w, z + X * .38 * s, .06, [.75, .16, .1], .04, 1, ROPE);
    } else if (fx === 'thorn') {
      const b = p.big > .9 ? 1.25 : 1;
      this.beam(x - X * .75 * b, y - dy * .75, z - Z * .75 * b, x - X * .1, y, z - Z * .1, .06 * b, [.36, .24, .12], .04, 1, ROPE);
      this.beam(x - X * .3 * b, y - dy * .3, z - Z * .3 * b, x + X * .22 * b, y + dy * .2, z + Z * .22 * b, .03 * b, [.86, .78, .55], .04, 1.2, ROPE);
      if (R() < .12) this.petals(x, y, z, 1, .8, .1);
    } else if (fx === 'bees') for (let i = 0; i < 9; i++) { // each one flies its own circles
      const q = T * (17 + i * 2.3) + i * 2.4 + p.x0, r = .16 + (i % 3) * .11, bx = x + Math.cos(q) * r - X * (i % 4) * .14, by = y + Math.sin(q * 1.3) * r * .8, bz = z + Math.sin(q) * r - Z * (i % 4) * .14;
      D.add(bx, by, bz, 0, 0, 0, .045, .075, .075, i % 2 ? .75 : .1, i % 2 ? .48 : .07, .03, 1, 0, 0, CHUNK);
    }
    else if (fx === 'sting') {
      this.beam(x - X * .34, y - dy * .34, z - Z * .34, x + X * .1, y + dy * .1, z + Z * .1, .035, [.12, .09, .07], .04, 1.1, ROPE);
      this.beam(x - X, y - dy, z - Z, x, y, z, .03, [.6, 1, .2], .05, 1.1, TRACE);
    }
    else if (fx === 'dust') {
      D.add(x, y, z, (R() - .5) * .8, .15, (R() - .5) * .8, .9, .3, .95, .68, .57, .38, .42);
      if (R() < .5) A.add(x, y, z, R() - .5, R() * .5, R() - .5, .5, .06, .02, 1, .85, .5, .9, 0, .5, STREAK);
    } else if (fx === 'resin') {
      const w = 1 + Math.sin(T * 31 + p.x0) * .1;
      D.add(x, y, z, 0, 0, 0, .045, .95 * w, .95 * w, 1, .46, .07, 1, 0, 0, GOO);
      A.add(x, y, z, 0, 0, 0, .06, 1.9, 1.5, ...SAP, .55);
      if (R() < .8) D.add(x - X * .4, y, z - Z * .4, X + (R() - .5) * 2, .5, Z + (R() - .5) * 2, .55, .15 + R() * .2, .04, .95, .42, .07, 1, 7, .4, GOO);
      D.add(x, y, z, 0, .5, 0, .8, .4, 1.2, .5, .45, .4, .26);
    } else return false;
    return true;
  },
  // It has arrived, g: how high up. Returns false if it was none of them
  landed(e, g) {
    const { x, y: z, fx } = e;
    if (fx === 'coconut') { this.chunks(x, g, z, 7, 3, [.9, .87, .78], .1); this.chunks(x, g, z, 5, 3, [.3, .17, .08], .1); this.dust(x, g - .4, z, .5); }
    else if (fx === 'bird') this.chunks(x, g, z, 4, 1.6, [.75, .16, .1], .07);
    else if (fx === 'thorn') {
      this.chunks(x, g, z, 6, 3, [.36, .25, .13], .1);
      this.spark(x, g, z, 4, [1, .85, .5], 2.6, .08);
      this.dust(x, g - .4, z, .5);
    } else if (fx === 'bees') for (let i = 0; i < 16; i++) this.after(R() * .5, () => {
      const q = R() * 6.28, v = 2 + R() * 2;
      this.pSmoke.add(x + Math.cos(q) * .5, g + R() * .7 - .2, z + Math.sin(q) * .5, -Math.sin(q) * v, (R() - .5) * 2, Math.cos(q) * v, .3, .08, .07, i % 2 ? .75 : .1, i % 2 ? .48 : .07, .03, 1, 0, 2, CHUNK);
    });
    else if (fx === 'sting') {
      this.goo(x, g, z, 5, 2, [.5, .9, .14], .08);
      this.spark(x, g, z, 3, [.7, 1, .4], 2, .06);
    } else if (fx === 'dust') {
      for (let i = 0; i < 11; i++) { const q = R() * 6.28, r = R() * 1.2; this.pSmoke.add(x + Math.cos(q) * r, g - .2 + R() * .6, z + Math.sin(q) * r, Math.cos(q) * .5, .25, Math.sin(q) * .5, 1.5 + R(), .5, 1.7, .68, .57, .38, .36); }
      for (let i = 0; i < 6; i++) this.pAdd.add(x + (R() - .5) * 2, g + R(), z + (R() - .5) * 2, 0, .3, 0, 1, .08, .02, 1, .85, .5, .8);
    } else if (fx === 'resin') {
      const G = g - .5;
      this.wave(x, G, z, 2.8, SAP, .4, 1);
      this.shakeAt(x, z, .2);
      this.goo(x, G + .2, z, 26, 5.5, [1, .46, .07], .24);
      this.glow(x, z, 4, SAP, .6, .6);
      if (!e.air) this.burnt(x, z, 1.5);
      this.smoke(x, G + .3, z, 1, 7, [.62, .57, .52], { life: 1.7, up: 1.1, a: .4 });
    } else return false;
    return true;
  },
  // Lightning between two points
  leapt(x, y, z, X, Y, Z) {
    for (let i = 0; i < 2; i++) this.bolt(x, y, z, X, Y, Z, i ? [.8, .9, 1] : VOLT, .16 + i * .06, 1.9, .16);
    this.pAdd.add(X, Y, Z, 0, 0, 0, .16, .9, .3, ...VOLT, 1, 0, 0, STAR);
    this.crackle(X, Y, Z, .4, 2, VOLT, .2);
    this.glow(X, Z, 2.2, VOLT, .5, .16);
  },
  // The beam of a Tetrapod: a thread of light, a spot that wanders, and what is left of the ground. gy: height of the ground there
  torch(st, x, y, z, X, Z, dt) {
    const k = Math.min(1, dt * 18);
    if (st.rayX === undefined || Math.hypot(st.rayX - X, st.rayZ - Z) > 3) { st.rayX = X; st.rayZ = Z; }
    X = st.rayX += (X - st.rayX) * k;
    Z = st.rayZ += (Z - st.rayZ) * k;
    const Y = this.groundY(X, Z) + .06, q = .8 + R() * .4;
    this.beam(x, y, z, X, Y, Z, .05 * q, [1, .55, .3], .035, 3);
    this.beam(x, y, z, X, Y, Z, .16 * q, HOT, .035, 1.1);
    this.pAdd.add(x, y, z, 0, 0, 0, .05, .7 * q, .6, ...HOT, 1);
    this.pAdd.add(X, Y + .1, Z, 0, 0, 0, .05, 1.5 * q, 1.2, 1, .5, .2, 1, 0, 0, STAR);
    this.pAdd.add(X, Y + .1, Z, 0, 0, 0, .06, 1.1 * q, .9, ...HOT, 1);
    this.glow(X, Z, 3.4, [1, .36, .1], .7, .03, 1.2);
    if (R() < dt * 45) this.pAdd.add(X, Y, Z, (R() - .5) * 5, 2.5 + R() * 4, (R() - .5) * 5, .5, .07, .02, 1, .6, .2, 1, 9, .5, STREAK);
    if (R() < dt * 22) this.lick(X + (R() - .5) * .5, Y, Z + (R() - .5) * .5, .6);
    if (R() < dt * 10) this.pSmoke.add(X, Y + .3, Z, (R() - .5) * .4, 1.6, (R() - .5) * .4, 1.8, .3, 1.5, .08, .07, .065, .5);
    if (R() < dt * 7) this.burnt(X, Z, .7);
  },
  // Ground that is still burning
  embers(z, dt) {
    const left = Math.min(1, (z.end - this.sim.tick) / 25);
    if (R() < dt * 8 * left) {
      const a = R() * 6.28, r = R() * z.r, X = z.x + Math.cos(a) * r, Z = z.y + Math.sin(a) * r;
      this.lick(X, this.groundY(X, Z), Z, .35 + R() * .35);
    }
    if (R() < dt * 2.5) this.glow(z.x, z.y, 1.7, [1, .36, .08], .3 * left, .4);
  },
  // On fire, or covered with frost
  suffer(e, st, x, z, h, dt) {
    if (e.lit?.end > this.sim.tick && R() < dt * (12 + e.r * 9)) {
      const a = R() * 6.28, r = R() * e.r * .8;
      this.pSmoke.add(x + Math.cos(a) * r, st.y + R() * h * .8, z + Math.sin(a) * r, 0, 1.5 + R(), 0, .4, .35 + e.r * .15, .15, 1, .45, .1, .9, -2, 1, FIRE);
    }
    if (st.cold > this.time && R() < dt * 16) this.pSmoke.add(
      x + (R() - .5) * e.r * 1.4, st.y + R() * h * .7, z + (R() - .5) * e.r * 1.4, 0, -.3, 0, .8, .2, .55, .66, .82, .95, .45
    );
    if (e.rustEnd > this.sim.tick && R() < dt * 4 * e.rust) this.pSmoke.add( // acid at work
      x + (R() - .5) * e.r, st.y + h * (.3 + R() * .5), z + (R() - .5) * e.r, 0, .7, 0, .7, .08, .4, .45, .7, .15, .5
    );
  },
};
