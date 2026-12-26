using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>Super units while they are being put together, and the favours that come with the tiers.</summary>
public sealed partial class View {
  // It is finished and leaves the works
  void Unveil(Entity b, Def d) {
    double x = b.x;
    double z = b.y;
    double g = GroundY(x, z);
    char f = d.F;
    Rgb c = Fx.Of(f);
    if (!Lit(x, z)) return;
    Flash(x, g + 1.6, z, 7, c, .25);
    Glow(x, z, 9, c, .9, 1.4, 2);
    for (int i = 0; i < 3; i++) Wave(x, g + .1, z, 6 + i * 2.5, c, .7 + i * .25, .9, i * .16);
    Shock(x, g + 1, z, 8, .7, .7);
    ShakeAt(x, z, .7);
    for (int i = 0; i < 46; i++) {
      double a = i / 46.0 * 6.28 + R() * .1;
      double v = 3.5 + R() * 3;
      pSmoke.Add(x + Cos(a) * 1.6, g + .25, z + Sin(a) * 1.6, Cos(a) * v, .5 + R(), Sin(a) * v, 1.5 + R(), .6, 2.4, f == 'm' ? new Rgb(.12, .2,
        .05) : new Rgb(.42, .39, .36), .5, 0, 1.6);
    }
    if (f == 'm') {
      Goo(x, g + .8, z, 46, 8);
      for (int i = 0; i < 4; i++) Wave(x, g, z, 9, new Rgb(.62, .25, 1), .9, .9, i * .2);
    } else Spark(x, g + 1.4, z, 70, f == 'e' ? new Rgb(.6, .85, 1) : EMBER, 8, .12);
  }
  // A main building reaches the next tier
  void Risen(Ev e) {
    char f = sim.players[e.pl].f;
    Rgb c = Fx.Of(f);
    double g = GroundY(e.x, e.y);
    if (!Lit(e.x, e.y)) return;
    // everybody has watched it grow, so the end of it is only a breath of light
    for (int i = 0; i < e.lvl; i++) Wave(e.x, g, e.y, 6 + i * 3, c, 1.2, .5, i * .25);
    Glow(e.x, e.y, 6, c, .35, 1.4, 3);
    if (f == 'm') Petals(e.x, g + 2.5, e.y, 60, 4, 1.6);
    else Spark(e.x, g + 3, e.y, 24, f == 'e' ? new Rgb(.6, .85, 1) : EMBER, 4, .1);
  }
  // Somebody has called in a favour. Returns true if this was one
  bool Favour(Ev e) {
    double x = e.x;
    double z = e.y;
    double r = e.r;
    string ab = e.ab!;
    double g = GroundY(x, z);
    bool seen = Lit(x, z);
    if (ab == "overtime") {
      if (seen) {
        foreach (var b in sim.Builds(e.pl)) {
          if (Lit(b.x, b.y)) {
            double h = GroundY(b.x, b.y);
            Wave(b.x, h, b.y, b.r * 2.2, new Rgb(1, .62, .2), .7, .8);
            Spark(b.x, h + b.def.size * .5, b.y, 10, EMBER, 4, .1);
            for (int i = 0; i < 7; i++) pSmoke.Add(b.x + (R() - .5) * b.r, h + 1.6, b.y + (R() - .5) * b.r, .3, 2, 0, 1.6, .4, 1.6, .7, .68, .64, .4);
          }
        }
      }
    } else if (ab == "surge") {
      if (seen) {
        Crackle(x, g + 3, z, 2.6, 14, new Rgb(1, .35, .2), .5);
        Wave(x, g, z, 7, SIGNAL, .7, 1.1);
        Glow(x, z, 8, SIGNAL, .9, .8, 3);
        foreach (var b in sim.Builds(e.pl, o => o.def.make != null || o.def.hq)) {
          if (b.id != e.id) After(R() * .3, () => Crackle(b.x, GroundY(b.x, b.y) + 1.4, b.y, 1.3, 7, new Rgb(1, .35, .2), .35));
        }
      }
    } else if (ab == "tunnel") {
      if (seen) {
        for (int k = 0; k < 14; k++) {
          int i = k;
          After(i * .1, () => {
            double a = R() * 6.28;
            double q = R() * 1.3;
            Chunks(x + Cos(a) * q, g + .1, z + Sin(a) * q, 5, 4.5, new Rgb(.16, .12, .08), .2);
            Dust(x + Cos(a) * q, g, z + Sin(a) * q, .9);
            if (i == 13) {
              Boom(x, g + .1, z, .7, EMBER);
              Burnt(x, z, 1.6);
              ShakeAt(x, z, .3);
            }
          });
        }
      }
    } else if (ab == "thunder") {
      if (Lit(e.x0, e.y0)) {
        for (int i = 0; i < 6; i++) {
          After(.35 + i * .7, () => {
            double h = GroundY(e.x0, e.y0) + 4;
            Flash(e.x0 + 1.2, h, e.y0, 3.4, EMBER, .12);
            Smoke(e.x0 + 1.4, h, e.y0, .9, 7, new Rgb(.4, .37, .34));
            ShakeAt(e.x0, e.y0, .3);
          });
        }
      }
      if (seen) Wave(x, g, z, r * 1.2, new Rgb(1, .35, .1), 1.2, .7);
    } else if (ab == "sap") {
      if (seen) {
        for (int i = 0; i < 4; i++) Wave(x, g, z, r, i % 2 != 0 ? new Rgb(1, .8, .3) : GREEN, 1.2, 1, i * .2);
        Glow(x, z, r * 1.6, new Rgb(.6, 1, .3), .8, 1.4, 2);
        for (int i = 0; i < 50; i++) After(R() * .9, () => { // petals rain from the living half
          double a = R() * 6.28, q = R() * r * .8;
          pAdd.Add(x + 1 + Cos(a) * 1.4, g + 6, z + Sin(a) * 1.4, Cos(a) * q * .7, -2.4, Sin(a) * q * .7, 1.7, .13, .05, 1, .62, .72, 1);
        });
        foreach (var u in sim.Near(x, z, r, o => o.Unit && o.pl == e.pl)) for (int i = 0; i < 10; i++) After(.3 + R() * .5, () =>
          pAdd.Add(u.x + (R() - .5) * u.r * 2, GroundY(u.x, u.y) + .1 + R(), u.y + (R() - .5) * u.r * 2, 0, 1.4 + R(), 0, 1, .15, .04, .55, 1, .3, 1));
      }
    } else if (ab == "wither") {
      if (seen) {
        Wave(x, g, z, r * 1.25, new Rgb(.9, .08, .05), .9, 1);
        Wave(x, g, z, r * 1.6, new Rgb(.1, .02, .02), 1.3, 1, .2);
        ShakeAt(x, z, .3);
      }
    } else if (ab == "bloom") {
      if (seen) {
        for (int k = 0; k < 60; k++) {
          int i = k;
          After(R() * .7, () => {
            double a = R() * 6.28;
            double q = Sqrt(R()) * r;
            double X = x + Cos(a) * q;
            double Z = z + Sin(a) * q;
            double Y = GroundY(X, Z);
            pAdd.Add(X, Y + .2, Z, (R() - .5) * .6, 1 + R() * 1.5, (R() - .5) * .6, 1.2, .14, .03, .6, 1, .25, 1);
            if (i % 4 == 0) Goo(X, Y + .2, Z, 4, 2.2, null, .1);
          });
        }
      }
      if (seen) {
        Wave(x, g, z, r * 1.3, GREEN, 1.1, 1.1);
        Glow(x, z, r * 2, GREEN, .5, 1.2);
      }
    } else if (ab == "frenzy") {
      if (seen) {
        for (int i = 0; i < 3; i++) Wave(x, g, z, r * 1.2, new Rgb(1, .1, .08), .7, 1.1, i * .2);
        Glow(x, z, r * 2, new Rgb(1, .1, .05), .8, .8, 1.5);
        foreach (var u in sim.Near(x, z, r, o => o.Unit && o.pl == e.pl)) {
          for (int i = 0; i < 9; i++) {
            pAdd.Add(u.x + (R() - .5) * u.r * 2, GroundY(u.x, u.y) + .2 + R(), u.y + (R() - .5) * u.r * 2, 0, 1.6 + R(), 0, .9, .13, .04, 1, .15,
              .08, 1);
          }
        }
      }
    } else if (ab == "grasp") {
      if (seen) {
        Wave(x, g, z, r * 1.2, new Rgb(.5, .7, .15), .6, 1);
        ShakeAt(x, z, .35);
        for (int i = 0; i < 12; i++) {
          double a = i / 12.0 * 6.28;
          Dust(x + Cos(a) * r * .7, g, z + Sin(a) * r * .7, .8);
        }
      }
    } else if (ab == "cargo") {
      slugs.RemoveAll(s => sim.tick - s.t >= 60);
      slugs.Add(new Slug { x = x, z = z, t = sim.tick, pl = e.pl });
    } else if (ab == "blackout") {
      if (seen) {
        Bubble(x, g, z, r * 1.1, SIGNAL, 1, 2, .1, .6);
        Shock(x, g + .6, z, r * 1.6, .6, .7);
        for (int i = 0; i < 3; i++) Wave(x, g, z, r * 1.4, new Rgb(1, .15, .08), .8, 1.1, i * .14);
        Glow(x, z, r * 2.4, SIGNAL, .9, .9, 2);
        foreach (var o in sim.Near(x, z, r, q => q.kind != Kind.Node && sim.Hostile(e.pl, q.pl))) {
          double h = GroundY(o.x, o.y) + .8;
          Bolt(x, g + 2, z, o.x, h, o.y, new Rgb(1, .4, .3), .4, 1.8, .2);
          Crackle(o.x, h, o.y, o.r + .3, 6, new Rgb(1, .35, .25), .6);
        }
      }
    } else if (ab == "survey") {
      if (sim.players[e.pl].ally != sim.players[pl].ally) return true;
      // only the owner sees the satellite
      for (int i = 0; i < 3; i++) Wave(x, g, z, r, SKY, 1.4, .7, i * .3);
      Beam(x, g, z, x, g + 30, z, .12, SKY, 1.2, 1.2);
    } else if (ab == "bulwark") {
      if (seen) {
        Beam(x, g, z, x, g + 30, z, .9, SKY, .7, 1.4);
        Wave(x, g, z, r * 1.1, SKY, .6, 1.2);
        Glow(x, z, r * 2, SKY, .7, .8, 2);
      }
    } else if (ab != "lance") return false;
    return true;
  }
  /// <summary>calm: only a flower, nobody has stepped on it.</summary>
  sealed class Sprout { public double x, z, t, a, k, seed; public int pl; public bool calm; }
  // One step of the World Mammoth: flowers shoot up all around the foot, and before the next one falls they are dead
  void Footfall(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    int n = gfx.effects == 0 ? 4 : 9;
    for (int i = 0; i < n && sprouts.Count < 90; i++) {
      double a = i / (double)n * 6.28 + R() * .5, d = .7 + R() * 1.7;
      sprouts.Add(new Sprout { x = e.x + Cos(a) * d, z = e.y + Sin(a) * d, t = -R() * .35, a = R() * 6.28, k = .9 + R() * .8, pl = e.pl, seed = R() });
    }
    Dust(e.x, g, e.y, 1.5);
    Wave(e.x, g, e.y, 2.6, new Rgb(.55, 1, .3), .55, .9);
    Wave(e.x, g, e.y, e.r, new Rgb(.85, .08, .05), 1.1, .5, .22);
    ShakeAt(e.x, e.y, .16);
    foreach (var u in sim.Near(e.x, e.y, e.r, o => o.Unit && o.id != e.id && !o.def.air)) { // it goes out of the one and into the other
      double h = GroundY(u.x, u.y) + .5;
      bool foe = sim.Hostile(e.pl, u.pl);
      if (!foe && u.pl != e.pl) continue;
      for (int i = 0; i < 4; i++) {
        double q = R() * .5;
        if (foe) pAdd.Add(u.x, h + q, u.y, (e.x - u.x) * .9, .8, (e.y - u.y) * .9, .9, .12, .03, 1, .14, .08, 1);
        else pAdd.Add(u.x + (R() - .5) * u.r, h - .3 + q, u.y + (R() - .5) * u.r, 0, 1.3, 0, .9, .13, .03, .5, 1, .3, 1);
      }
    }
  }
  void DrawSprouts(double dt) {
    if (sprouts.Count == 0) return;
    Batch live = Get("fx_bloom"), dead = Get("fx_rot");
    foreach (Sprout s in sprouts) {
      s.t += dt;
      if (s.t < 0) continue;
      double y = GroundY(s.x, s.z), over = s.t < .3 ? Sin(Min(1, s.t / .3) * 1.9) * 1.06 : 1;
      Rgb team = TeamCol(s.pl);
      calm.t = time + s.seed * 9;
      if (s.t < 1.7) Put(live, Solve(live, s.x, y, s.z, s.a, s.k * Max(.02, over) * (s.calm ? 1 : 1 - Max(0, s.t - 1.45) * 1.6), calm), team, 999, Max(0, 1 - s.t * 3) * .4, 0, s.seed);
      if (s.calm) {
        if (s.t > 1.7) Put(live, Solve(live, s.x, y, s.z, s.a, s.k * Min(1, (4.8 - s.t) * .6), calm), team, 999, 0, 0, s.seed);
        continue;
      }
      if (s.t > 1.4) Put(dead, Solve(dead, s.x, y - Max(0, s.t - 3.4) * .3, s.z, s.a, s.k * Min(1, (s.t - 1.4) * 4), calm), team, 999, 0, 0, s.seed);
      if (s.t > 1.4 && s.t < 1.4 + dt * 1.5) pSmoke.Add(s.x, y + .3, s.z, 0, .5, 0, 1, .16, .5, .05, .04, .04, .6);
    }
    sprouts.RemoveAll(s => s.t >= 4.8);
  }
  // Favours that last for a while: zones on the ground
  bool DrawFavour(Zone z, double dt, double g, Func<(double, double)> pt) {
    int T = sim.tick;
    if (z.k == "thunder") {
      // the place is marked before the first shell comes in
      if (T < z.from && R() < dt * 5) Wave(z.x, g, z.y, z.r, new Rgb(1, .3, .08), .5, .6);
      return true;
    }
    if (z.k == "grasp") {
      var b = Get("fx_root");
      double up = Min(1, Max(0, (T - z.from + 8) * Rules.Dt * 2.6)) * Min(1, Max(0, (z.end - T) * Rules.Dt * 2));
      const int n = 15;
      if (up <= 0) return true;
      for (int i = 0; i < n; i++) {
        double a = i * 2.4;
        double q = Sqrt((i + .5) / n) * z.r * .95;
        double X = z.x + Cos(a) * q;
        double Z = z.y + Sin(a) * q;
        double k = .75 + i * 37 % 10 / 14.0;
        calm.t = time * 1.4 + i;
        Put(b, Solve(b, X, GroundY(X, Z) - (1 - up) * 2.3 * k, Z, a + time * .2, k, calm), new Rgb(.6, .5, .4), 999, 0, 0, i / (double)n);
      }
      if (R() < dt * 14) {
        var (x, y) = pt();
        Dust(x, g, y, .5);
      }
      if (R() < dt * 9) {
        var (x, y) = pt();
        Goo(x, g + .3, y, 3, 2.4, new Rgb(.4, .05, .05), .1);
      }
      return true;
    }
    if (z.k == "wither") { // everything that was alive there rises as light and goes home to the tree
      double wait = z.from - T, k = wait > 0 ? 1 - wait / 20 : 1;
      if (R() < dt * 6) Wave(z.x, g, z.y, z.r * (1.1 - R() * .5), new Rgb(.8, .06, .04), .6, .6);
      Bubble(z.x, g, z.y, z.r, new Rgb(.5, .03, .03), .06, .35 * k, 1, .4);
      for (int i = 0; i < 2; i++) if (R() < dt * 34 * k) {
        var (x, y) = pt();
        double Y = GroundY(x, y);
        pSmoke.Add(x, Y + .1, y, (z.x - x) * .5, .9, (z.y - y) * .5, 1.5, .3, 1.3, .05, .035, .035, .55);
        pAdd.Add(x, Y + .2, y, (z.x - x) * .7, 2.2 + R(), (z.y - y) * .7, 1.1, .13, .04, .5, 1, .28, 1);
      }
      if (R() < dt * 7) { var (x, y) = pt(); Burnt(x, y, .8 + R() * .6); }
      if (wait <= 0 && R() < dt * 16 && sim.byId.TryGetValue(z.sip, out Entity? b)) {
        double L = Max(1, M.Hyp(b.x - z.x, b.y - z.y)), v = 9 + R() * 5;
        pAdd.Add(z.x, g + 2.4, z.y, (b.x - z.x) / L * v, 1.2 + R(), (b.y - z.y) / L * v, Min(2.2, L / v), .2, .08, .55, 1, .35, 1);
      }
      return true;
    }
    if (z.k == "cargo") return true;
    if (z.k == "bulwark") {
      double k = Min(1, (z.end - T) * Rules.Dt * 2);
      Bubble(z.x, g, z.y, z.r, SKY, .06, .8 * k, 1, .62);
      if (R() < dt * 9) {
        double a = R() * 6.28;
        pAdd.Add(z.x + Cos(a) * z.r, g + .1, z.y + Sin(a) * z.r, 0, 1.4, 0, .9, .12, .03, .5, .8, 1, 1);
      }
      return true;
    }
    return false;
  }
}
