using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>
/// The newer weapons: machine gun, shotgun, sniper rifle, lightning, rotary cannon, laser gatling, autocannon, cold, the beam that never goes out, and
/// what the Mutants throw: thorns, hornets, stings, dust and boiling sap.
/// </summary>
public sealed partial class View {
  static readonly Rgb VOLT = new(.35, .6, 1), WHITE = new(.8, .9, 1), ICE = new(.72, .9, 1), HOT = new(1, .2, .05), SAP = new(1, .5, .1), BARK = new(.36, .24, .12);

  // From the muzzle x, y, z to X, Y, Z in the direction a. muzzle: where it is a moment later, for bursts out of something that moves on
  void Volley(string fx, double x, double y, double z, double X, double Y, double Z, double a, Func<Vector3>? muzzle = null) {
    double C = Cos(a), N = Sin(a), l = Or(Hyp(X - x, Z - z), 1);
    void Case(double s, double v = 1) => // the empty case
      pSmoke.Add(x - C * .4, y, z - N * .4, -N * (1 + R()) * v, 1.7 + R(), C * (1 + R()) * v, .7, s, s, .8, .55, .2, 1, 12, .3, CHUNK);
    switch (fx) {
      case "mg": // a burst of four, see the sound of the same name
        Glow(x, z, 2, new Rgb(1, .5, .18), .22, .3);
        for (int k = 0; k < 4; k++) {
          int i = k;
          After(i * .082, () => {
            if (muzzle != null) { Vector3 m = muzzle(); (x, y, z) = (m.X, m.Y, m.Z); }
            double ex = X + (R() - .5) * .5, ey = Y + (R() - .5) * .4, ez = Z + (R() - .5) * .5;
            Flash(x, y, z, .34 + R() * .22, new Rgb(1, .55, .16), .045);
            pAdd.Add(x + C * .14, y, z + N * .14, 0, 0, 0, .045, .6, .35, 1, .6, .2, .8, 0, 0, STAR);
            Beam(x, y, z, ex, ey, ez, .017, new Rgb(1, .55, .16), .05, 1.1, TRACE);
            Spark(ex, ey, ez, 3, new Rgb(1, .75, .4), 3, .09);
            pSmoke.Add(ex, ey, ez, 0, .5, 0, .4, .1, .5, .32, .28, .24, .45);
            Case(.045);
            if (i == 3) pSmoke.Add(x, y, z, C, .7, N, .8, .12, .6, .42, .4, .38, .35);
          });
        }
        break;
      case "scatter": // nails and glass, a hand wide at the muzzle and a door wide at the end
        Flash(x, y, z, 1.7, new Rgb(1, .68, .3), .07);
        Fire(x + C * .3, y - .1, z + N * .3, .3, 2, new Rgb(1, .5, .14));
        Glow(x, z, 3, new Rgb(1, .48, .16), .5, .12);
        for (int i = 0; i < 10; i++) {
          double b = a + (R() * 2 - 1) * .36, d = l * (.65 + R() * .55), ex = x + Cos(b) * d, ez = z + Sin(b) * d, ey = Y + (R() - .5) * .8;
          Beam(x, y, z, ex, ey, ez, .02, new Rgb(1, .7, .34), .07 + R() * .04, 1.9, TRACE);
          if (R() < .5) Spark(ex, ey, ez, 2, new Rgb(1, .75, .4), 2.4, .08);
        }
        for (int i = 0; i < 7; i++)
          pSmoke.Add(x, y, z, C * (1 + R() * 3) + R() - .5, .4, N * (1 + R() * 3) + R() - .5, .9 + R() * .5, .2, 1, .38, .35, .32, .45, 0, 1.8);
        break;
      case "sniper": { // one crack: fire to both sides out of the muzzle brake, a thread of light, and a trail of air that closes slowly
        Flash(x, y, z, 1.9, new Rgb(1, .82, .5), .06);
        pAdd.Add(x + C * .2, y, z + N * .2, 0, 0, 0, .06, 1.7, 1.1, 1, .8, .5, 1, 0, 0, STAR);
        Glow(x, z, 4, new Rgb(1, .7, .35), .6, .12);
        foreach (int q in Both) for (int i = 0; i < 5; i++) {
          double v = 2.5 + R() * 4;
          pSmoke.Add(x, y, z, -N * v * q - C * v * .35, .2 + R() * .5, C * v * q - N * v * .35, .5 + R() * .4, .14, .8, .62, .6, .58, .42, 0, 3);
        }
        Beam(x, y, z, X, Y, Z, .03, new Rgb(1, .9, .7), .08, 3.2, TRACE);
        Beam(x, y, z, X, Y, Z, .05, new Rgb(.35, .5, .7), .55, .35, FLOW);
        for (int i = 1; i < l * 2; i++) {
          double q = i / (l * 2);
          pSmoke.Add(x + (X - x) * q, y + (Y - y) * q, z + (Z - z) * q, (R() - .5) * .12, .05, (R() - .5) * .12, .7 + q * .3, .04, .16, .72, .76, .8, .2);
        }
        Spark(X, Y, Z, 14, new Rgb(1, .8, .5), 5, .1);
        Flash(X, Y, Z, .9, new Rgb(1, .8, .5), .06);
        Chunks(X, Y - .2, Z, 3, 4);
        Dust(x, GroundY(x, z), z, .5); // the ground below the muzzle jumps
        Case(.09, 1.3);
        break;
      }
      case "gatling":
        Flash(x, y, z, .55 + R() * .25, new Rgb(.75, .88, 1), .045);
        Beam(x, y, z, X, Y, Z, .028, new Rgb(.62, .82, 1), .06, 2.3, TRACE);
        Spark(X, Y, Z, 3, WHITE, 2.8, .08);
        Case(.05);
        if (R() < .3) pSmoke.Add(x, y, z, C, .5, N, .6, .1, .5, .4, .42, .45, .3);
        break;
      case "slug":
        Flash(x, y, z, 1.25, new Rgb(1, .66, .28), .06);
        Beam(x, y, z, X, Y, Z, .06, new Rgb(1, .6, .22), .07, 2.4, TRACE);
        Glow(x, z, 2.6, new Rgb(1, .48, .16), .4, .08);
        Spark(X, Y, Z, 7, new Rgb(1, .7, .35), 3.6, .1);
        Chunks(X, Y - .2, Z, 2, 3);
        Case(.1, 1.6);
        pSmoke.Add(x, y, z, C * 2, .5, N * 2, .8, .2, .9, .34, .32, .3, .4, 0, 1.6);
        break;
      case "pulse": // one barrel of six: short, red, and the next one is already there
        Beam(x, y, z, X, Y, Z, .034, new Rgb(1, .22, .1), .06, 2.8);
        Beam(x, y, z, X, Y, Z, .1, HOT, .07, .6);
        Flash(x, y, z, .7 + R() * .3, HOT, .05);
        pAdd.Add(X, Y, Z, 0, 0, 0, .1, .6, .3, 1, .35, .15, 1, 0, 0, STAR);
        Glow(X, Z, 1.4, HOT, .4, .1);
        Spark(X, Y, Z, 4, new Rgb(1, .5, .25), 3, .07);
        if (R() < .3) pSmoke.Add(X, Y, Z, 0, .8, 0, .5, .08, .45, .12, .1, .1, .45);
        break;
      case "arc":
        Leapt(x, y, z, X, Y, Z);
        Flash(x, y, z, 1, VOLT, .08);
        break;
      case "cryo": // a breath of winter
        for (int i = 0; i < 16; i++) {
          double v = (l + .6) / .4 * (.5 + R() * .6), b = a + (R() - .5) * .3;
          pSmoke.Add(x, y, z, Cos(b) * v, (Y - y) / .4 + (R() - .5) * .6, Sin(b) * v, .34 + R() * .3, .12, .95, .62, .78, .9, .42, 0, 1.6);
          if (i % 3 == 0) pAdd.Add(x, y, z, Cos(b) * v, (Y - y) / .4 + R() - .5, Sin(b) * v, .5, .05, .02, ICE, 1, 2, 1.4, STREAK);
        }
        Glow(X, Z, 2, ICE, .3, .3);
        break;
    }
  }
  // What leaves the mouth of a Mutant, x, y, z, in the direction a
  void Hurled(string fx, double x, double y, double z, double a) {
    double C = Cos(a), N = Sin(a);
    switch (fx) {
      case "thorn": Petals(x, y, z, 3, 1.8, .15); break;
      case "bird": Petals(x, y, z, 2, 1.2, .1); break;
      case "sting":
        Goo(x, y, z, 3, 1.6, new Rgb(.5, .9, .14), .06, C * 2, N * 2);
        pAdd.Add(x, y, z, 0, 0, 0, .08, .4, .2, .6, 1, .2, .7, 0, 0, STAR);
        break;
      case "dust": for (int i = 0; i < 6; i++) pSmoke.Add(x, y, z, C * R() * 2 + R() - .5, .3, N * R() * 2 + R() - .5, .9, .2, .9, .66, .55, .36, .4, 0, 1.2); break;
      case "resin":
        Goo(x, y, z, 5, 2.2, SAP, .13, C * 2, N * 2);
        pSmoke.Add(x, y, z, 0, 1, 0, 1, .3, 1.2, .6, .55, .5, .4);
        break;
    }
  }
  // On its way: X, Z the direction, dy how it rises. Returns false if it is none of them
  bool Thrown(string fx, Shot p, double x, double y, double z, double X, double Z, double dy) {
    Particles A = pAdd, D = pSmoke;
    double T = time;
    switch (fx) {
      case "thorn": {
        double b = p.big > .9 ? 1.25 : 1;
        Beam(x - X * .75 * b, y - dy * .75, z - Z * .75 * b, x - X * .1, y, z - Z * .1, .06 * b, BARK, .04, 1, ROPE);
        Beam(x - X * .3 * b, y - dy * .3, z - Z * .3 * b, x + X * .22 * b, y + dy * .2, z + Z * .22 * b, .03 * b, new Rgb(.86, .78, .55), .04, 1.2, ROPE);
        if (R() < .12) Petals(x, y, z, 1, .8, .1);
        return true;
      }
      case "disc": { // a wheel of brambles that turns as it flies and loses its leaves
        for (int i = 0; i < 8; i++) {
          double q = T * 21 + i * .785, c = q + .785, b = q + .3;
          Beam(x + Cos(q) * .28, y, z + Sin(q) * .28, x + Cos(c) * .28, y, z + Sin(c) * .28, .06, new Rgb(.3, .42, .14), .03, 1.2, ROPE);
          Beam(x + Cos(q) * .28, y, z + Sin(q) * .28, x + Cos(b) * .46, y, z + Sin(b) * .46, .035, new Rgb(.86, .78, .55), .03, 1.2, ROPE);
        }
        Beam(x - X * .9, y - dy * .9, z - Z * .9, x, y, z, .14, new Rgb(.6, .9, .3), .05, .5, TRACE);
        if (R() < .2) Petals(x, y, z, 1, .7, .15);
        return true;
      }
      case "coconut": case "bird": {
        Batch M = Get(fx == "bird" ? "m_bird" : "m_nut");
        flown.t = T + p.id * .37;
        flown.pitch = Atan(dy) * .7;
        Put(M, Solve(M, x, y, z, Atan2(Z, X), fx == "bird" ? 1.15 : 1, flown), TeamCol(p.pl));
        return true;
      }
      case "bees":
        for (int i = 0; i < 9; i++) { // each one flies its own circles
          double q = T * (17 + i * 2.3) + i * 2.4 + p.x0, r = .16 + i % 3 * .11;
          bool gold = i % 2 != 0;
          D.Add(x + Cos(q) * r - X * (i % 4) * .14, y + Sin(q * 1.3) * r * .8, z + Sin(q) * r - Z * (i % 4) * .14, 0, 0, 0, .045, .075, .075, gold ? .75 : .1, gold ? .48 : .07, .03, 1, 0, 0, CHUNK);
        }
        return true;
      case "dust":
        D.Add(x, y, z, (R() - .5) * .8, .15, (R() - .5) * .8, .9, .3, .95, .68, .57, .38, .42);
        if (R() < .5) A.Add(x, y, z, R() - .5, R() * .5, R() - .5, .5, .06, .02, 1, .85, .5, .9, 0, .5, STREAK);
        return true;
      case "resin": {
        double w = 1 + Sin(T * 31 + p.x0) * .1;
        D.Add(x, y, z, 0, 0, 0, .045, .95 * w, .95 * w, 1, .46, .07, 1, 0, 0, GOO);
        A.Add(x, y, z, 0, 0, 0, .06, 1.9, 1.5, SAP, .55);
        if (R() < .8) D.Add(x - X * .4, y, z - Z * .4, X + (R() - .5) * 2, .5, Z + (R() - .5) * 2, .55, .15 + R() * .2, .04, .95, .42, .07, 1, 7, .4, GOO);
        D.Add(x, y, z, 0, .5, 0, .8, .4, 1.2, .5, .45, .4, .26);
        return true;
      }
    }
    return false;
  }
  readonly Pose flown = new();
  readonly List<(int to, double x, double y, double z, double t)> homing = [];
  // The birds that have struck fly back to their dragon
  void Homing() {
    const double Way = 1.1;
    for (int i = homing.Count - 1; i >= 0; i--) {
      var (to, x, y, z, t) = homing[i];
      double k = (time - t) / Way;
      if (k >= 1 || Who(to) is not { } q) { homing.RemoveAt(i); continue; }
      var p = PosOf(q);
      double s = k * k * (3 - 2 * k), X = p.x - x, Yy = p.y + 2.4 - y, Z = p.z - z;
      if (!Lit(x + X * s, z + Z * s)) continue;
      Batch M = Get("m_bird");
      flown.t = time + i;
      flown.pitch = Atan2(Yy, Or(Hyp(X, Z), 1)) * .7;
      Put(M, Solve(M, x + X * s, y + Yy * s + Sin(k * PI) * .8, z + Z * s, Atan2(Z, X), 1.15 * Min(1, (1 - k) * 6), flown), TeamCol(q.pl));
    }
  }
  // It has arrived, g: how high up. Returns false if it was none of them
  bool Landed(Ev e, double g) {
    double x = e.x, z = e.y;
    switch (e.fx) {
      case "coconut": // it breaks: brown shell, white flesh, a splash of milk
        Chunks(x, g, z, 7, 3.4, new Rgb(.3, .17, .08), .12);
        Chunks(x, g, z, 6, 3, new Rgb(.9, .87, .78), .1);
        Goo(x, g, z, 5, 2.4, new Rgb(.85, .86, .82), .07);
        Dust(x, g - .4, z, .5);
        return true;
      case "bird": // it pecks, and is on its way home again
        Chunks(x, g, z, 3, 1.6, new Rgb(.94, .6, .72), .06);
        Spark(x, g, z, 3, new Rgb(1, .8, .6), 2, .06);
        if (sim.list.FindAll(q => q.def?.id == "m_drake" && !q.dead).MinBy(q => Hyp(q.x - x, q.y - z)) is { } home) homing.Add((home.id, x, g, z, time));
        return true;
      case "sting":
        Goo(x, g, z, 5, 2, new Rgb(.5, .9, .14), .08);
        Spark(x, g, z, 3, new Rgb(.7, 1, .4), 2, .06);
        return true;
      case "thorn":
        Chunks(x, g, z, 6, 3, new Rgb(.36, .25, .13), .1);
        Spark(x, g, z, 4, new Rgb(1, .85, .5), 2.6, .08);
        Dust(x, g - .4, z, .5);
        return true;
      case "bees":
        for (int k = 0; k < 16; k++) {
          bool gold = k % 2 != 0;
          After(R() * .5, () => {
            double q = R() * 6.28, v = 2 + R() * 2;
            pSmoke.Add(x + Cos(q) * .5, g + R() * .7 - .2, z + Sin(q) * .5, -Sin(q) * v, (R() - .5) * 2, Cos(q) * v, .3, .08, .07, gold ? .75 : .1, gold ? .48 : .07, .03, 1, 0, 2, CHUNK);
          });
        }
        return true;
      case "dust":
        for (int i = 0; i < 11; i++) {
          double q = R() * 6.28, r = R() * 1.2;
          pSmoke.Add(x + Cos(q) * r, g - .2 + R() * .6, z + Sin(q) * r, Cos(q) * .5, .25, Sin(q) * .5, 1.5 + R(), .5, 1.7, .68, .57, .38, .36);
        }
        for (int i = 0; i < 6; i++) pAdd.Add(x + (R() - .5) * 2, g + R(), z + (R() - .5) * 2, 0, .3, 0, 1, .08, .02, 1, .85, .5, .8);
        return true;
      case "resin": {
        double G = g - .5;
        Wave(x, G, z, 2.8, SAP, .4, 1);
        ShakeAt(x, z, .2);
        Goo(x, G + .2, z, 26, 5.5, new Rgb(1, .46, .07), .24);
        Glow(x, z, 4, SAP, .6, .6);
        if (!e.air) Burnt(x, z, 1.5);
        Smoke(x, G + .3, z, 1, 7, new Rgb(.62, .57, .52), life: 1.7, up: 1.1, a: .4);
        return true;
      }
    }
    return false;
  }
  // Lightning between two points
  void Leapt(double x, double y, double z, double X, double Y, double Z) {
    for (int i = 0; i < 2; i++) Bolt(x, y, z, X, Y, Z, i > 0 ? WHITE : VOLT, .16 + i * .06, 1.9, .16);
    pAdd.Add(X, Y, Z, 0, 0, 0, .16, .9, .3, VOLT, 1, 0, 0, STAR);
    Crackle(X, Y, Z, .4, 2, VOLT, .2);
    Glow(X, Z, 2.2, VOLT, .5, .16);
  }
  // It goes on to the next one
  void OnArc(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double High(int id, double x, double y) => (StateOf(id)?.y ?? GroundY(x, y)) + (Who(id) is { } o ? Model.Get(o.def.id).h : 1) * .5;
    Leapt(e.x0, High(e.id, e.x0, e.y0), e.y0, e.x, High(e.to, e.x, e.y), e.y);
  }
  // The beam of a Tetrapod: a thread of light, a spot that wanders, and what is left of the ground
  void Torch(State st, double x, double y, double z, double X, double Z, double dt) {
    double k = Min(1, dt * 18);
    if (double.IsNaN(st.rayX) || Hyp(st.rayX - X, st.rayZ - Z) > 3) (st.rayX, st.rayZ) = (X, Z);
    X = st.rayX += (X - st.rayX) * k;
    Z = st.rayZ += (Z - st.rayZ) * k;
    double Y = GroundY(X, Z) + .06, q = .8 + R() * .4;
    Beam(x, y, z, X, Y, Z, .05 * q, new Rgb(1, .55, .3), .035, 3);
    Beam(x, y, z, X, Y, Z, .16 * q, HOT, .035, 1.1);
    pAdd.Add(x, y, z, 0, 0, 0, .05, .7 * q, .6, HOT, 1);
    pAdd.Add(X, Y + .1, Z, 0, 0, 0, .05, 1.5 * q, 1.2, 1, .5, .2, 1, 0, 0, STAR);
    pAdd.Add(X, Y + .1, Z, 0, 0, 0, .06, 1.1 * q, .9, HOT, 1);
    Glow(X, Z, 3.4, new Rgb(1, .36, .1), .7, .03, 1.2);
    if (R() < dt * 45) pAdd.Add(X, Y, Z, (R() - .5) * 5, 2.5 + R() * 4, (R() - .5) * 5, .5, .07, .02, 1, .6, .2, 1, 9, .5, STREAK);
    if (R() < dt * 22) Lick(X + (R() - .5) * .5, Y, Z + (R() - .5) * .5, .6);
    if (R() < dt * 10) pSmoke.Add(X, Y + .3, Z, (R() - .5) * .4, 1.6, (R() - .5) * .4, 1.8, .3, 1.5, .08, .07, .065, .5);
    if (R() < dt * 7) Burnt(X, Z, .7);
  }
  // Ground that is still burning
  void Embers(Zone z, double dt) {
    double left = Min(1, (z.end - sim.tick) / 25);
    double wide = Max(1, z.r * z.r);
    for (double n = dt * 8 * left * wide; n > 0; n--) if (R() < n) {
      double a = R() * 6.28, r = R() * z.r, X = z.x + Cos(a) * r, Z = z.y + Sin(a) * r;
      Lick(X, GroundY(X, Z), Z, .35 + R() * .35);
    }
    if (R() < dt * 2.5) Glow(z.x, z.y, 1.7, new Rgb(1, .36, .08), .3 * left, .4);
  }
  // On fire, covered with frost, or eaten by acid
  void Suffer(Entity e, State st, double x, double z, double h, double dt) {
    double sy = st.y ?? 0;
    if (e.litEnd > sim.tick && R() < dt * (12 + e.r * 9)) {
      double a = R() * 6.28, r = R() * e.r * .8;
      pSmoke.Add(x + Cos(a) * r, sy + R() * h * .8, z + Sin(a) * r, 0, 1.5 + R(), 0, .4, .35 + e.r * .15, .15, 1, .45, .1, .9, -2, 1, FIRE);
    }
    if (e.litEnd > sim.tick) Glow(x, z, 1.4 + e.r * 1.8, new Rgb(1, .4, .1), .26 + .08 * Sin(time * 13 + e.id), .001);
    if (st.cold > time && R() < dt * 16)
      pSmoke.Add(x + (R() - .5) * e.r * 1.4, sy + R() * h * .7, z + (R() - .5) * e.r * 1.4, 0, -.3, 0, .8, .2, .55, .66, .82, .95, .45);
    if (e.rustEnd > sim.tick && R() < dt * 4 * e.rust)
      pSmoke.Add(x + (R() - .5) * e.r, sy + h * (.3 + R() * .5), z + (R() - .5) * e.r, 0, .7, 0, .7, .08, .4, .45, .7, .15, .5);
  }
}
