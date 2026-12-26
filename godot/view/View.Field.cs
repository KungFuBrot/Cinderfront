using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>Fire, shots, landings and warheads.</summary>
public sealed partial class View {
  // ---------- fire ----------
  // A tongue of flame that stands upright and is gone
  void Lick(double x, double y, double z, double s, Rgb? c = null) {
    Rgb c0 = c ?? new Rgb(1, .42, .08);
    pSmoke.Add(x, y + s * .3, z, (R() - .5) * .3, .7 + R() * .8, (R() - .5) * .3, .3 + R() * .3, s * (.9 + R() * .5), s * .7, c0.r,
      c0.g * (.75 + R() * .5), c0.b, .95, 0, .8, FLAME, 0, (R() - .5) * .5);
    if (R() < .16) pSmoke.Add(x, y + s * .7, z, .2, 1.3, 0, 1.1, s * .4, s * 1.5, .07, .06, .055, .4, 0, .8, SMOKE, .15);
    if (R() < .12) pAdd.Add(x, y + s * .4, z, R() - .5, 1.5 + R() * 1.5, R() - .5, .8, .05, .02, 1, .6, .2, 1, 0, .8, STREAK);
  }
  // Scorched ground. It stays for a while, so a battlefield shows where the shells came down.
  // acid: a puddle instead of a burn
  void Burnt(double x, double z, double r, int acid = 0) {
    double y = GroundY(x, z);
    double k = r * .7;
    if (Max(Max(Abs(GroundY(x + k, z) - y), Abs(GroundY(x - k, z) - y)), Max(Abs(GroundY(x, z + k) - y), Abs(GroundY(x, z - k) - y))) > .25) return;
    Burn? o = scorch.Find(s => s.acid == acid && Hyp(s.x - x, s.z - z) < Max(s.r, r) * .6);
    if (o != null) {
      o.r = Min(2.8, Max(o.r, r) + .06);
      o.t = Min(o.t, .8);
      return;
    }
    scorch.Add(new Burn { x = x, y = y, z = z, r = r, acid = acid, a = R() * 6.28, s = R(), t = 0, d = acid != 0 ? 9 : 34 });
    if (scorch.Count > 90) scorch.RemoveAt(0);
  }
  // Firelight on the ground, and the strongest four also fall on units and buildings
  void Glow(double x, double z, double r, Rgb c, double i, double d, double y = 1) {
    if (glows.Count < 130 && !beams.frozen) glows.Add(new Pool { x = x, z = z, r = r, c = c, i = i, d = d, y = y, t = 0 });
  }
  void DrawProj(double alpha) {
    foreach (var p in sim.proj) {
      if (p.done || !Lit(p.x, p.y)) continue;
      double dx = p.tx - p.x;
      double dy = p.ty - p.y;
      double L = Or(Hyp(dx, dy), 1);
      double s = Min(L, p.w.v * Rules.Dt * alpha);
      double x = p.x + dx / L * s;
      double z = p.y + dy / L * s;
      double tot = Or(Hyp(p.tx - p.x0, p.ty - p.y0), 1);
      double k = Max(0, Min(1, 1 - (L - s) / tot));
      string fx = p.w.fx;
      double y0 = GroundY(p.x0, p.y0) + (p.a0 ? 3.4 : .7 + p.big * .8);
      double y1 = GroundY(p.tx, p.ty) + (p.air ? 3.4 : .6);
      double arc = fx == "shell" ? 3.2 : fx == "glob" ? 4.2 : fx == "acid" ? 1.1 : fx == "spore" ? .7 : fx == "bomblet" ? 1.3 : 0;
      double y = y0 + (y1 - y0) * k + Sin(k * PI) * arc;
      double X = dx / L;
      double Z = dy / L;
      double dyy = (y1 - y0) / tot;
      if (p.wait > 0) continue;
      Particles A = pAdd;
      Particles D = pSmoke;
      if (fx == "harpoon") {
        Beam(x - X * 1.1, y - dyy * 1.1, z - Z * 1.1, x, y, z, .07, new Rgb(1, .75, .4), .04, 1.6, TRACE);
        Beam(x - X * 5 * k, y - dyy * 5 * k, z - Z * 5 * k, x - X, y - dyy, z - Z, .025, new Rgb(.5, .4, .25), .04, .8, ROPE);
        D.Add(x - X, y, z - Z, 0, .1, 0, .6, .12, .45, .5, .45, .4, .35);
      } else if (fx == "cannon" || fx == "shell") {
        bool big = fx == "shell";
        double b = big ? 1.6 : 1;
        Beam(x - X * b, y - dyy * b, z - Z * b, x, y, z, .06 * b, new Rgb(1, .6, .2), .04, 2.2, TRACE);
        A.Add(x, y, z, 0, 0, 0, .05, .5 * b, .4 * b, 1, .7, .35, 1);
        if (big) {
          D.Add(x, y, z, 0, .2, 0, .9, .25, .9, .22, .2, .18, .45);
          Lick(x - X * .3, y - .2, z - Z * .3, .35);
        } else if (R() < .6) D.Add(x, y, z, 0, .2, 0, .6, .12, .5, .25, .22, .2, .35);
      } else if (fx == "acid" || fx == "glob" || fx == "spore") {
        // a wobbling drop that loses smaller ones
        double b = fx == "glob" ? 1 : fx == "acid" ? .42 : .3;
        double w = 1 + Sin(time * 31 + p.x0) * .12;
        D.Add(x, y, z, 0, 0, 0, .045, b * w, b * w, .45, .88, .13, 1, 0, 0, GOO);
        A.Add(x, y, z, 0, 0, 0, .06, b * 1.9, b * 1.5, .4, .9, .12, .5);
        if (R() < (fx == "glob" ? .9 : .35)) {
          D.Add(x - X * b * .4, y, z - Z * b * .4, X + (R() - .5) * b * 2, .5, Z + (R() - .5) * b * 2, .55, b * (.15 + R() * .2), .04, .42, .85, .1,
            1, 7, .4, GOO);
        }
        if (fx == "glob") D.Add(x, y, z, 0, .2, 0, .7, .4, 1.1, .2, .32, .07, .3);
      } else if (fx == "plasma") {
        double b = p.big > .9 ? 1.5 : 1;
        A.Add(x, y, z, 0, 0, 0, .05, .55 * b, .45 * b, .35, .68, 1, 1);
        Beam(x - X * 1.1 * b, y - dyy * 1.1 * b, z - Z * 1.1 * b, x, y, z, .06 * b, new Rgb(.25, .6, 1), .05, 2.1, TRACE);
        if (R() < .5) {
          A.Add(x - X * .4, y, z - Z * .4, (R() - .5) * 1.5, (R() - .5) * 1.5, (R() - .5) * 1.5, .25, .05, .02, .5, .8, 1, 1, 0, .8, STREAK);
        }
        if (b > 1 && R() < .1) Bolt(x - X * .9, y, z - Z * .9, x + X * .2, y + (R() - .5) * .6, z + Z * .2, new Rgb(.45, .75, 1), .08, 1, .08);
      } else if (fx == "torpedo") { // large enough to be seen: body, nose, fins, and a long tail of fire
        double w = Cos(k * PI) * PI / tot * 1.1 + dyy, ry = y + Sin(k * PI) * 1.1;
        void Rod(double a, double b, double r, Rgb c, double glow, int kind) => Beam(x + X * a, ry + w * a, z + Z * a, x + X * b, ry + w * b, z + Z * b, r, c, .04, glow, kind);
        Rod(-1.1, .55, .25, new Rgb(.52, .5, .47), 1.1, ROPE);
        Rod(.5, 1.05, .19, new Rgb(.85, .12, .08), 1.2, ROPE);
        foreach (int fin in Both) Beam(x - X * 1.15, ry - w * 1.15, z - Z * 1.15, x - X * .7 - Z * fin * .42, ry - w * .7, z - Z * .7 + X * fin * .42, .06, new Rgb(.5, .24, .13), .04, 1, ROPE);
        Rod(-1.1, -3, .3, new Rgb(1, .5, .15), 1.6, RAY);
        A.Add(x - X * 1.3, ry - w * 1.3, z - Z * 1.3, 0, 0, 0, .06, 1.5, 1.1, 1, .62, .25, 1);
        for (int i = 0; i < 2; i++) {
          double q = 1.8 + i * .5;
          D.Add(x - X * q, ry - w * q, z - Z * q, (R() - .5) * .8, .3, (R() - .5) * .8, 1.6 + R(), .32, 1.7, .4, .38, .37, .55);
        }
        Glow(x, z, 4, new Rgb(1, .45, .15), .35, .08);
      } else if (fx == "bomblet") {
        D.Add(x, y, z, 0, 0, 0, .045, .13, .13, .16, .15, .14, 1, 0, 0, CHUNK);
        if (R() < .5) A.Add(x, y, z, R() - .5, .3, R() - .5, .3, .12, .03, 1, .5, .15, .9);
      } else if (fx == "rocket") {
        double q = Sin(k * PI) * p.side * .8;
        double up = Sin(k * PI) * (p.a0 ? .3 : 1.6);
        double rx = x - Z * q;
        double rz = z + X * q;
        double ry = y + up;
        double w = Cos(k * PI) * PI / tot * (p.a0 ? .3 : 1.6) + dyy;
        Beam(rx - X * .42, ry - w * .42, rz - Z * .42, rx, ry, rz, .055, new Rgb(.5, .46, .42), .04, 1.1, ROPE);
        Beam(rx - X * .42, ry - w * .42, rz - Z * .42, rx - X * 1.25, ry - w * 1.25, rz - Z * 1.25, .1, new Rgb(1, .5, .15), .04, 1.5, RAY);
        A.Add(rx - X * .5, ry - w * .5, rz - Z * .5, 0, 0, 0, .06, .5, .4, 1, .62, .25, 1);
        D.Add(rx - X * .9, ry - w * .9, rz - Z * .9, (R() - .5) * .5, .2, (R() - .5) * .5, .8 + R() * .5, .14, .7, .4, .38, .37, .5);
        if (R() < .3) {
          A.Add(rx - X * .6, ry, rz - Z * .6, -X * 3 + (R() - .5) * 2, R(), -Z * 3 + (R() - .5) * 2, .3, .05, .02, 1, .6, .25, 1, 6, .8, STREAK);
        }
      } else {
        Beam(x - X * .7, y - dyy * .7, z - Z * .7, x, y, z, .07, new Rgb(1, .3, .12), .04, 1.8, TRACE);
        A.Add(x, y, z, 0, 0, 0, .05, .5, .4, 1, .4, .2, 1);
      }
    }
  }
  // Robots: the foundry in orbit fires a kit at the marked spot. f: how far it has fallen, open: how far its plates have folded out
  // prog: how much of the building stands already
  void Kit(int pl, double prog, double x, double g, double z, double f, double n, double open) {
    var b = Get("r_kit");
    Pose u = kitU;
    u.open = open;
    if (f < 1) {
      double k = 1 - f;
      double X = x - k * 16;
      double Y = g + k * 46;
      double Z = z - k * 9;
      Put(b, Solve(b, X, Y, Z, 0, n * .8, u, .1, .28, .16), TeamCol(pl), 999, .35 * f);
      for (int i = 0; i < 3; i++) {
        double q = R() * 3;
        pSmoke.Add(X - q * .34, Y + q, Z - q * .2, (R() - .5) * 1.5, 1, (R() - .5) * 1.5, .35, n * .4, n * .85, 1, .4, .1, 1, 0, .8, FIRE);
      }
      pAdd.Add(X, Y - .3, Z, 0, 0, 0, .08, n * 1.5, n * 1.2, 1, .6, .3, .9);
      pAdd.Add(X, Y, Z, (R() - .5) * 8, 6 + R() * 8, (R() - .5) * 8, .5, .07, .03, 1, .6, .25, 1, 4, .8, STREAK);
      pSmoke.Add(X - .8, Y + 2.2, Z - .5, R() - .5, .4, R() - .5, 1.8, n * .3, n * .9, .16, .145, .14, .5);
      if (f > .75) Glow(x, z, n * 1.6 * f, new Rgb(1, .4, .14), (f - .75) * 2, .01);
      return;
    }
    double sink = Max(0, prog - .8) * 5;
    if (sink < 1) Put(b, Solve(b, x, g - .1 - sink * n * .7, z, 0, n * .92, u), TeamCol(pl), 999, Max(0, .5 - open * .5));
  }
  // Elites: a cruiser carries the module in, lets it down on light and leaves. Returns the height at which the module hangs, or -1 while it
  // is not in sight
  double Haul(Entity e, Batch b, double x, double g, double z, double A, double n, double dt) {
    var S = Get("e_haul");
    double a = 2.2 + e.id % 5 * .35;
    double c = Cos(a);
    double q = Sin(a);
    double top = b.M.h + 2.4;
    double sc = .55 + n * .32;
    double in1 = 2.1;
    double low = Landing.Lower;
    double go = low + .5;
    double d = 0;
    double y = top;
    bool h = false;
    if (A < in1) {
      double j = 1 - A / in1;
      d = -j * j * 44;
      y = top + j * j * 15;
      h = true;
    } else if (A > go) {
      double j = A - go;
      d = j * j * 7;
      y = top + j * j * 2.6;
    }
    if (A < go + 3) {
      Put(S, Solve(S, x + c * d, g + y, z + q * d, a, sc, new Pose { t = time }, 0, c * (A < in1 ? .1 : 0),
        q * (A < in1 ? .1 : 0)), TeamCol(e.pl));
      foreach (var w in new[] { -1, 1 }) {
        double X = x + c * (d - 1.9 * sc) - q * w * .92 * sc;
        double Z = z + q * (d - 1.9 * sc) + c * w * .92 * sc;
        double Y = g + y + .25 * sc;
        Beam(X, Y, Z, X - c * sc * (1.1 + R() * .3), Y, Z - q * sc * (1.1 + R() * .3), sc * .14, new Rgb(.35, .7, 1), .03, 1.2, RAY);
      }
    }
    if (A >= low) return 0;
    double k = Max(0, (A - in1) / (low - in1));
    double up = (1 - k * k * (3 - 2 * k)) * 2.1;
    if (h) return -1;
    foreach (var w in new[] { -1, 1 }) {
      foreach (var v in new[] { -1, 1 }) {
        if (R() < dt * 30) {
          Beam(x + c * v * sc - q * w * .77 * sc, g + top - .36 * sc, z + q * v * sc + c * w * .77 * sc, x + (c * v - q * w) * n * .42, g + up + .2,
            z + (q * v + c * w) * n * .42, .06, new Rgb(.35, .7, 1), .12, 1, FLOW);
        }
      }
    }
    return up;
  }
  void DrawZones(double dt) {
    double T = time;
    Particles A = pAdd;
    foreach (var z in sim.zones) {
      if (z.k == "strike" || z.k == "sunfall" || !Lit(z.x, z.y)) continue;
      double g = GroundY(z.x, z.y);
      Func<(double, double)> pt = () => {
        double a = R() * 6.28;
        double r = Sqrt(R()) * z.r;
        return (z.x + Cos(a) * r, z.y + Sin(a) * r);
      };
      if (z.k == "blaze") { Embers(z, dt); continue; }
      if (DrawFavour(z, dt, g, pt)) continue;
      if (z.k == "lance") {
        // first the fleet takes aim, then it burns
        double wait = z.from - sim.tick;
        if (wait > 0) {
          for (int i = 0; i < 3; i++) {
            double a = T * 3 + i * 2.094;
            double r = z.r * (.2 + wait / 30 * 2);
            Beam(z.x + Cos(a) * r, g + 14, z.y + Sin(a) * r, z.x + Cos(a) * r * .6, g + .1, z.y + Sin(a) * r * .6, .06, new Rgb(.3, .7, 1), .05, 1.5);
            A.Add(z.x + Cos(a) * r * .6, g + .15, z.y + Sin(a) * r * .6, 0, 0, 0, .06, .7, .5, .5, .8, 1, 1, 0, 0, STAR);
          }
          continue;
        }
        Beam(z.x, g - .4, z.y, z.x, g + 24, z.y, z.r * (.3 + Sin(T * 40) * .02), new Rgb(.25, .55, 1), .05, 1.5);
        for (int i = 0; i < 2; i++) {
          // lightning winds itself around the pillar
          double a = R() * 6.283;
          double b = a + 1.6;
          Bolt(z.x + Cos(a) * z.r * .8, g + R() * 2, z.y + Sin(a) * z.r * .8, z.x + Cos(b) * z.r * .5, g + 4 + R() * 5, z.y + Sin(b) * z.r * .5,
            new Rgb(.5, .78, 1), .12, 1.5, .25);
        }
        Glow(z.x, z.y, z.r * 4.5, new Rgb(.4, .7, 1), .55, .1, 2);
        ShakeAt(z.x, z.y, .3);
        if (R() < dt * 9) {
          Wave(z.x, g, z.y, z.r * 2.4, new Rgb(.35, .65, 1), .35, .8);
          Shock(z.x, g + .5, z.y, z.r * 2.6, .4, .4);
        }
        for (int i = 0; i < 3; i++) {
          var (x, y) = pt();
          A.Add(x, g + .2, y, (x - z.x) * 3, 3 + R() * 5, (y - z.y) * 3, .6, .08, .03, .6, .85, 1, 1, 8, .8, STREAK);
        }
        if (R() < .3) {
          var (x, y) = pt();
          pSmoke.Add(x, g + .2, y, x - z.x, 1, y - z.y, .5, .6, 1.6, .3, .6, 1, 1, 0, 1, FIRE);
        }
        if (R() < .4) {
          var (x, y) = pt();
          pSmoke.Add(x, g + .3, y, x - z.x, 1.5, y - z.y, 1.6, .6, 2.4, .2, .19, .19, .5);
        }
        if (R() < .15) Burnt(z.x + (R() - .5) * z.r, z.y + (R() - .5) * z.r, 1.4);
        continue;
      }
      if (z.k == "spores") {
        if (R() < dt * 45) {
          var (x, y) = pt();
          pSmoke.Add(x, g + .3, y, .2, .5, 0, 1.6, .5, 1.7, .1, .2, .03, .4);
        }
        if (R() < dt * 30) {
          var (x, y) = pt();
          A.Add(x, g + R() * 1.5, y, R() - .5, .5, R() - .5, .9, .13, .03, .7, 1, .3, 1);
        }
        if (R() < dt * 5) Glow(z.x, z.y, z.r * 1.8, new Rgb(.35, .6, .1), .18, .4);
      } else if (z.k == "fallout") {
        if (R() < dt * 50) {
          var (x, y) = pt();
          pSmoke.Add(x, g + 2.5 + R() * 2, y, .3, -.7, .1, 2.2, .09, .07, .55, .53, .48, .8);
        }
        if (R() < dt * 26) {
          var (x, y) = pt();
          A.Add(x, g + .2 + R() * .8, y, 0, .3, 0, 1.4, .2, .05, .75, 1, .25, .7);
        }
        if (R() < dt * 9) {
          var (x, y) = pt();
          pSmoke.Add(x, g + .3, y, .2, .3, 0, 2.4, 1, 2.8, .34, .36, .2, .22);
        }
      } else if (z.k == "pool") {
        Burnt(z.x, z.y, z.r * .9, 1);
        if (R() < dt * 16) {
          var (x, y) = pt();
          double s = .1 + R() * .16;
          pSmoke.Add(x, g + .04, y, 0, .12, 0, .5, s * .3, s, .42, .85, .1, 1, 0, 0, GOO);
        }
        if (R() < dt * 9) {
          var (x, y) = pt();
          Goo(x, g + .1, y, 2, 1.6, null, .08);
        }
        if (R() < dt * 12) {
          var (x, y) = pt();
          pSmoke.Add(x, g + .2, y, 0, .7, 0, 1.4, .3, 1.1, .2, .32, .07, .32);
        }
      } else if (z.k == "barrage") {
        if (R() < dt * 16) {
          var (x, y) = pt();
          double a = R() * 6.28;
          for (int i = 0; i < 7; i++) {
            pSmoke.Add(x + Cos(a) * i * .4, g + .5 + i * .75, y + Sin(a) * i * .4, 0, .2, 0, .7 + i * .06, .2, .6, .45, .42, .4, .5);
          }
          Beam(x + Cos(a) * 2.6, g + 5.4, y + Sin(a) * 2.6, x, g + .2, y, .08, new Rgb(1, .5, .2), .12, 2, TRACE);
          Boom(x, g + .2, y, 1, new Rgb(1, .5, .12));
        }
      } else if (z.k == "bombs" && R() < dt * 15) {
        var (x, y) = pt();
        Boom(x, g + .2, y, 1, new Rgb(1, .5, .12));
      }
    }
  }
}
