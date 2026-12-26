// How a person goes down. The body is eleven points held together by rods: hips, shoulders, head, knees, feet and hands. When somebody dies
// the muscles let go within a moment, the knees give way, and whatever speed there was, from running or from the blow, carries on. The
// points then tell every joint of the model where it is. The Godot version has the same in view/Ragdoll.cs
import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), R = Math.random, STEP = 1 / 120;
const HL = 0, HR = 1, SL = 2, SR = 3, HEAD = 4, KL = 5, KR = 6, FL = 7, FR = 8, AL = 9, AR = 10;
// rods: between which points, how stiff
const RODS = [
  [HL, HR, 1], [SL, SR, 1], [HL, SL, .7], [HR, SR, .7], [HL, SR, .7], [HR, SL, .7], [HEAD, SL, 1], [HEAD, SR, 1], [HL, KL, 1], [HR, KR, 1], [KL, FL, 1], [KR, FR, 1], [SL, AL, 1], [SR, AR, 1],
];
// how close two points may come, as a share of how far apart they are in somebody who stands upright: nobody folds up like a knife
const APART = [[HEAD, HL, .9], [HEAD, HR, .9], [SL, KL, .62], [SR, KR, .62], [HL, FL, .42], [HR, FR, .42], [KL, KR, .9], [FL, FR, .8], [AL, HR, .5], [AR, HL, .5], [AL, AR, .45]];
const THICK = [.1, .1, .11, .11, .1, .06, .06, .05, .05, .05, .05]; // of the body at every point
const JOINTS = ['hip', 'torso', 'head', 'legL', 'legR', 'shinL', 'shinR', 'armL', 'armR'];
const a = V(), b = V(), c = V(), d = V(), q0 = Q(), q1 = Q(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);

// a turn that brings the side of the body to z and its spine to y
const frame = (l, r, lo, hi, out) => {
  const z = a.subVectors(r, l).normalize(), y = b.subVectors(hi, lo), x = c.crossVectors(y, z).normalize();
  return out.setFromRotationMatrix(m0.makeBasis(x, d.crossVectors(z, x), z));
};
export class Ragdoll {
  static fits(M) { return JOINTS.every(n => M.P[n]); }
  // rest: the joints in the world when it happened; run: speed it was going at; hit: direction of the blow (length: how hard)
  constructor(M, rest, run, hit) {
    const at = n => M.parts.findIndex(p => p.n === n), I = (this.I = JOINTS.map(at)), o = i => V().setFromMatrixPosition(rest[I[i]]);
    this.rest = rest;
    this.parent = M.parts.map(p => p.parent);
    const hl = o(3), hr = o(4), kl = o(5), kr = o(6), k = (this.k = hl.distanceTo(kl) / .25), sc = rest[I[1]].getMaxScaleOnAxis(),
      tip = (i, x, y, z) => V().set(x * k / sc, y * k / sc, z * k / sc).applyMatrix4(rest[I[i]]);
    this.p = [hl, hr, o(7), o(8), tip(2, .01, .12, 0), kl, kr, tip(5, .02, -.24, 0), tip(6, .02, -.24, 0), tip(7, .12, -.24, 0), tip(8, .12, -.24, 0)];
    this.from = this.p.map(v => v.clone());
    this.len = RODS.map(([i, j]) => this.p[i].distanceTo(this.p[j]));
    // lengths of somebody who stands: knees and hands may be anywhere at this moment
    this.gap = APART.map(([i, , s]) => s * k * (i === HEAD ? .5 : i === SL || i === SR ? .55 : i === HL || i === HR ? .49 : i === KL ? .14 : i === FL ? .17 : .45));
    this.hipQ = frame(hl, hr, this.mid(HL, HR), this.mid(SL, SR), Q()).invert();
    this.topQ = frame(this.p[SL], this.p[SR], this.mid(HL, HR), this.mid(SL, SR), Q()).invert();
    // the blow takes the upper body along, the legs only follow. Nobody falls exactly like the one before
    const turn = (R() - .5) * 1.6, up = Math.max(0, hit.length() - .7) * 1.5;
    this.old = this.p.map((v, i) => {
      const s = i === HEAD ? 1.25 : i === SL || i === SR ? 1.1 : i > 8 ? 1.3 : i < 2 ? .7 : i < 7 ? .35 : .12;
      a.copy(run).multiplyScalar(i > 6 && i < 9 ? .85 : 1).addScaledVector(hit, s * 1.8);
      a.y += up * (.5 + s * .5);
      if (i === SL || i === AL) a.addScaledVector(run.lengthSq() > .1 ? run : hit, turn * .4);
      if (i === SR || i === AR) a.addScaledVector(run.lengthSq() > .1 ? run : hit, -turn * .4);
      return v.clone().addScaledVector(a, -STEP);
    });
    this.weak = R() < .5 ? KL : KR; // this knee gives way first
    this.hold = .1 + R() * .22; // seconds until the last strength is gone
    this.t = this.rest0 = 0;
  }
  mid(i, j) { return V().addVectors(this.p[i], this.p[j]).multiplyScalar(.5); }
  // ground(x, z): height there. Returns true at the moment the body hits it
  step(dt, ground) {
    if (this.t > 2.2) return false;
    const { p, old, k } = this, low = p.map((v, i) => ground(v.x, v.z) + THICK[i] * k);
    let hit = false;
    this.rest0 += Math.min(.1, dt);
    for (; this.rest0 >= STEP; this.rest0 -= STEP) {
      this.t += STEP;
      const slack = Math.min(1, this.t / this.hold), drag = this.t > 1.1 ? .97 : .996;
      for (let i = 0; i < 11; i++) {
        a.subVectors(p[i], old[i]).multiplyScalar(drag);
        old[i].copy(p[i]);
        p[i].add(a);
        p[i].y -= 8.5 * (i < 5 ? .3 + .7 * slack : 1) * STEP * STEP;
      }
      const top = (p[HL].y + p[HR].y) / 2; // nobody turns a somersault
      for (let i = KL; i <= FR; i++) if (p[i].y > top && p[i].y > old[i].y) old[i].y += (p[i].y - old[i].y) * .35;
      // forward, as the hips see it
      const F = c.subVectors(this.mid(SL, SR), this.mid(HL, HR)).cross(b.subVectors(p[HR], p[HL])).normalize().clone();
      if (this.t < this.hold) p[this.weak].addScaledVector(F, k * .0016);
      for (let n = 0; n < 5; n++) {
        RODS.forEach(([i, j, s], r) => {
          a.subVectors(p[j], p[i]);
          const l = a.length() || 1e-6, e = (l - this.len[r]) / l * .5 * s;
          p[i].addScaledVector(a, e);
          p[j].addScaledVector(a, -e);
        });
        APART.forEach(([i, j], r) => {
          a.subVectors(p[j], p[i]);
          const l = a.length() || 1e-6;
          if (l >= this.gap[r]) return;
          const e = (l - this.gap[r]) / l * .5;
          p[i].addScaledVector(a, e);
          p[j].addScaledVector(a, -e);
        });
        for (const [h, kn, f] of [[HL, KL, FL], [HR, KR, FR]]) { // knees only bend one way
          const s = a.addVectors(p[h], p[f]).multiplyScalar(-.5).add(p[kn]).dot(F);
          if (s < .01 * k) { p[kn].addScaledVector(F, (.01 * k - s) * .5); p[f].addScaledVector(F, (s - .01 * k) * .25); }
        }
        for (let i = 0; i < 11; i++) if (p[i].y < low[i]) {
          if (!this.down && i < 5 && old[i].y - p[i].y > .8 * STEP) this.down = hit = true;
          p[i].y = low[i];
          if (n) continue;
          const g = i > 6 && i < 9 ? .1 : .2; // the feet still take a step, the rest slides and stops
          old[i].x += (p[i].x - old[i].x) * g;
          old[i].z += (p[i].z - old[i].z) * g;
          old[i].y = p[i].y;
        }
      }
    }
    return hit;
  }
  // Puts every joint where the points say. y: how far everything has sunk
  pose(out, y = 0) {
    const { p, from, I, rest } = this, D = (this.D ||= rest.map(() => new THREE.Matrix4())), known = (this.known ||= new Set(I)),
      set = (j, q, now, was) => D[I[j]].compose(a.copy(now), q, one).multiply(m1.makeTranslation(-was.x, -was.y, -was.z)),
      hip = frame(p[HL], p[HR], this.mid(HL, HR), this.mid(SL, SR), Q()).multiply(this.hipQ), top = frame(p[SL], p[SR], this.mid(HL, HR), this.mid(SL, SR), Q()).multiply(this.topQ),
      half = (l, i, j) => V().addVectors(l[i], l[j]).multiplyScalar(.5),
      // a bone turns with what it hangs on, and then the shortest way to where its end is
      bone = (j, base, i, e) => {
        a.subVectors(from[e], from[i]).applyQuaternion(base).normalize();
        b.subVectors(p[e], p[i]).normalize();
        const q = q0.setFromUnitVectors(a, b).multiply(base).clone();
        set(j, q, p[i], from[i]);
        return q;
      };
    set(0, hip, half(p, HL, HR), half(from, HL, HR));
    set(1, top, half(p, SL, SR), half(from, SL, SR));
    { // the head sits on the neck, which is part of the chest
      const neck = V().setFromMatrixPosition(rest[I[2]]), now = neck.clone().applyMatrix4(D[I[1]]);
      a.subVectors(from[HEAD], neck).applyQuaternion(top).normalize();
      b.subVectors(p[HEAD], now).normalize();
      set(2, q1.setFromUnitVectors(a, b).multiply(top), now, neck);
    }
    const l = bone(3, hip, HL, KL), r = bone(4, hip, HR, KR);
    bone(5, l, KL, FL);
    bone(6, r, KR, FR);
    bone(7, top, SL, AL);
    bone(8, top, SR, AR);
    for (let i = 0; i < rest.length; i++) {
      if (!known.has(i)) D[i].copy(D[this.parent[i]]);
      out[i].multiplyMatrices(D[i], rest[i]).elements[13] -= y;
    }
  }
  get at() { return this.mid(HL, HR); }
}
