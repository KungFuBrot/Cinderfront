using System;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>The newer weapons: blunderbuss, lightning, rotary cannon, laser gatling, autocannon, cold, and the beam that never goes out.</summary>
public sealed partial class View {
  static readonly Rgb VOLT = new(.35, .6, 1), WHITE = new(.8, .9, 1), ICE = new(.72, .9, 1), HOT = new(1, .2, .05);

  // From the muzzle x, y, z to X, Y, Z in the direction a
  void Volley(string fx, double x, double y, double z, double X, double Y, double Z, double a) {
    double C = Cos(a), N = Sin(a), l = Or(Hyp(X - x, Z - z), 1);
    void Case(double s, double v = 1) => // the empty case
      pSmoke.Add(x - C * .4, y, z - N * .4, -N * (1 + R()) * v, 1.7 + R(), C * (1 + R()) * v, .7, s, s, .8, .55, .2, 1, 12, .3, CHUNK);
    switch (fx) {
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
    if (R() < dt * 8 * left) {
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
    if (st.cold > time && R() < dt * 16)
      pSmoke.Add(x + (R() - .5) * e.r * 1.4, sy + R() * h * .7, z + (R() - .5) * e.r * 1.4, 0, -.3, 0, .8, .2, .55, .66, .82, .95, .45);
    if (e.rustEnd > sim.tick && R() < dt * 4 * e.rust)
      pSmoke.Add(x + (R() - .5) * e.r, sy + h * (.3 + R() * .5), z + (R() - .5) * e.r, 0, .7, 0, .7, .08, .4, .45, .7, .15, .5);
  }
}
