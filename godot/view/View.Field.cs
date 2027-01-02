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
    if (glows.Count >= 170 || beams.frozen) return;
    // in the dark the same fire reaches farther and is seen more clearly
    i *= 1 + .45 * dark;
    r *= 1 + .3 * dark;
    glows.Add(new Pool { x = x, z = z, r = r, c = c, i = i, d = d, y = y, t = 0 });
  }
  readonly Pose rocketU = new();
  /// <summary>A rocket on its way: where it began, and the last place its smoke reached.</summary>
  sealed class Flight { public double x, y, z, seen; public bool lit; }
  readonly Dictionary<int, Flight> flights = [];
  // A rocket flies along one smooth curve: out of the barrel, up a little and apart from the others, and nose first into the target. Body, flame
  // and smoke all follow this curve: the flame points straight back, and the smoke stays where the rocket has been
  void Rocket(Shot p, Source from, double y1, double k) {
    if (!flights.TryGetValue(p.id, out Flight? o)) {
      if (flights.Count > 200) foreach (int id in new List<int>(flights.Keys)) if (time - flights[id].seen > 1) flights.Remove(id);
      flights[p.id] = o = new Flight();
    }
    o.seen = time;
    Vector3 a = from.p, b = new((float)p.tx, (float)y1, (float)p.ty), w = b - a;
    double tot = Or(Hyp(w.X, w.Z), 1), X = w.X / tot, Z = w.Z / tot, apart = p.side * .3 * tot;
    // it leaves along the barrel, and the rest of the curve leads to the target
    Vector3 go = from.d * (float)(tot * .9) + new Vector3((float)(-Z * apart), (float)(p.a0 || y1 - a.Y > 2 ? .1 * tot : .35 * tot), (float)(X * apart)),
      come = w * .8f + new Vector3(0, (float)(-(p.a0 ? .1 : .45) * tot), 0);
    Vector3 At(double q) { // through both ends, with a given slope at each of them
      float g = (float)(q * q * q - 2 * q * q + q), h = (float)(q * q * q - q * q), c = (float)(q * q * (3 - 2 * q));
      return a + w * c + go * g + come * h;
    }
    Vector3 r = At(k), n1 = At(Min(1, k + .01)) - At(Max(0, k - .01));
    if (n1.LengthSquared() < 1e-9) n1 = w;
    n1 = n1.Normalized();
    double rx = r.X, ry = r.Y, rz = r.Z, ux = n1.X, uy = n1.Y, uz = n1.Z;
    double tail = 1 + R() * .5;
    Beam(rx - ux * .22, ry - uy * .22, rz - uz * .22, rx + ux * .22, ry + uy * .22, rz + uz * .22, .055, new Rgb(.5, .46, .42), .04, 1.1, ROPE);
    Beam(rx - ux * .22, ry - uy * .22, rz - uz * .22, rx - ux * tail, ry - uy * tail, rz - uz * tail, .1, new Rgb(1, .5, .15), .04, 1.5, RAY);
    pAdd.Add(rx - ux * .28, ry - uy * .28, rz - uz * .28, 0, 0, 0, .06, .5, .4, 1, .62, .25, 1);
    // smoke, evenly spaced however long the picture took
    double sx = rx - ux * .5, sy = ry - uy * .5, sz = rz - uz * .5, gone = o.lit ? Hyp(sx - o.x, sy - o.y, sz - o.z) : 0;
    int n = Min(12, (int)(gone / .2));
    for (int i = 1; i <= n; i++) {
      double q = i / (double)n;
      pSmoke.Add(o.x + (sx - o.x) * q, o.y + (sy - o.y) * q, o.z + (sz - o.z) * q, -ux * .5 + (R() - .5) * .2, -uy * .5 + .12, -uz * .5 + (R() - .5) * .2,
        .8 + R() * .5, .12, .6, .4, .38, .37, .42);
    }
    if (n > 0 || !o.lit) (o.x, o.y, o.z, o.lit) = (sx, sy, sz, true);
    if (R() < .3)
      pAdd.Add(rx - ux * .4, ry - uy * .4, rz - uz * .4, -ux * 4 + (R() - .5) * 1.5, -uy * 4 + (R() - .5) * 1.5, -uz * 4 + (R() - .5) * 1.5, .25, .05, .02, 1, .6, .25, 1, 6, .8, STREAK);
  }
  // The missile of the Harbinger: slowly off the ramp, over the top, and down on the place where somebody was
  void Missile(Shot p, Source from, double q) {
    Vector3 a = from.p - from.d * 1.3f, b = new((float)p.tx, (float)GroundY(p.tx, p.ty) + .3f, (float)p.ty);
    double far = Hyp(b.X - a.X, b.Z - a.Z), k = Pow(q, 1.25);
    Vector3 c = a + from.d * (float)(far * .62), d = b + new Vector3(0, (float)(far * .62), 0) - new Vector3(from.d.X, 0, from.d.Z) * (float)(far * .1);
    Vector3 At(double t) { float f = (float)t, g = 1 - f; return a * (g * g * g) + c * (3 * g * g * f) + d * (3 * g * f * f) + b * (f * f * f); }
    Vector3 x = At(k), u = (At(Min(1, k + .01)) - At(Max(0, k - .01))).Normalized();
    Batch M = Get("r_missile");
    rocketU.t = time;
    rocketU.pitch = Atan2(u.Y, Hyp(u.X, u.Z));
    Put(M, Solve(M, x.X, x.Y, x.Z, Atan2(u.Z, u.X), Model.Get("r_harb").Size, rocketU), TeamCol(p.pl));
    Vector3 t0 = x - u * .95f, t1 = x - u * (float)(2.6 + R() * .7);
    Beam(t0.X, t0.Y, t0.Z, t1.X, t1.Y, t1.Z, .2, new Rgb(1, .5, .15), .04, 1.8, RAY);
    pAdd.Add(t0.X, t0.Y, t0.Z, 0, 0, 0, .06, 1.2, .9, 1, .62, .25, 1);
    if (!flights.TryGetValue(p.id, out Flight? o)) flights[p.id] = o = new Flight();
    o.seen = time;
    Vector3 s = x - u * 1.4f;
    double gone = o.lit ? Hyp(s.X - o.x, s.Y - o.y, s.Z - o.z) : 0;
    int n = Min(14, (int)(gone / .28));
    for (int i = 1; i <= n; i++) {
      double w = i / (double)n;
      pSmoke.Add(o.x + (s.X - o.x) * w, o.y + (s.Y - o.y) * w, o.z + (s.Z - o.z) * w, (R() - .5) * .4, .15, (R() - .5) * .4, 2 + R() * 1.2, .26, 1.3, .42, .4, .39, .5);
    }
    if (n > 0 || !o.lit) (o.x, o.y, o.z, o.lit) = (s.X, s.Y, s.Z, true);
    Glow(x.X, x.Z, 3.4, new Rgb(1, .45, .15), .3 * Max(0, 1 - (x.Y - GroundY(x.X, x.Z)) / 6), .08);
    // the shadow of what is coming lies on the ground
    Ring(b.X, b.Y - .3, b.Z, p.w.spl * (1.5 - .5 * k), 0xff3a20);
  }
  void DrawProj(double alpha) {
    Homing();
    foreach (var p in sim.proj) {
      if (p.done || !Lit(p.x, p.y)) continue;
      if (p.wait > 0) continue;
      // how far it has come is a matter of the rules; its way runs from the muzzle that fired it to the target
      double L = Hyp(p.tx - p.x, p.ty - p.y), s = Min(L, p.w.v * Rules.Dt * alpha), k = Max(0, Min(1, 1 - (L - s) / Or(Hyp(p.tx - p.x0, p.ty - p.y0), 1)));
      string fx = p.w.fx;
      Source from = From(p);
      double y1 = GroundY(p.tx, p.ty) + (p.air ? 3.4 : .6), dx = p.tx - from.p.X, dz = p.ty - from.p.Z, tot = Or(Hyp(dx, dz), 1), arc = Arc(fx);
      double x = from.p.X + dx * k, z = from.p.Z + dz * k, y = from.p.Y + (y1 - from.p.Y) * k + Sin(k * PI) * arc, X = dx / tot, Z = dz / tot, dyy = (y1 - from.p.Y + Cos(k * PI) * PI * arc) / tot;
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
      } else if (Thrown(fx, p, x, y, z, X, Z, dyy)) {
      } else if (fx is "acid" or "glob") {
        // a wobbling drop that loses smaller ones
        double b = fx == "glob" ? 1 : .42;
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
      } else if (fx == "torpedo") { // the same rocket that lay on the rail: it slides off, climbs, and comes down nose first
        Vector3 rail = from.p - from.d * 1.03f;
        (double x, double y, double z) At(double q) {
          double w = tot * q, m = Ease(Min(1, w / 5)), X1 = from.p.X + X * w, Z1 = from.p.Z + Z * w, Y1 = rail.Y + (y1 - rail.Y) * q + Sin(q * PI) * 1.7;
          return ((rail.X + from.d.X * w) * (1 - m) + X1 * m, (rail.Y + from.d.Y * w) * (1 - m) + Y1 * m, (rail.Z + from.d.Z * w) * (1 - m) + Z1 * m);
        }
        var a = At(k);
        var b = At(Min(1.02, k + .02));
        double dx1 = b.x - a.x, dy1 = b.y - a.y, dz1 = b.z - a.z, l = Or(Hyp(dx1, dz1), 1), h = Hyp(l, dy1), ux = dx1 / h, uy = dy1 / h, uz = dz1 / h, far = 2.3 + R() * .5;
        Batch M = Get("s_rocket");
        rocketU.t = time;
        rocketU.pitch = Atan2(dy1, l);
        Put(M, Solve(M, a.x, a.y, a.z, Atan2(dz1, dx1), 1.06, rocketU), TeamCol(p.pl));
        Beam(a.x - ux * .75, a.y - uy * .75, a.z - uz * .75, a.x - ux * far, a.y - uy * far, a.z - uz * far, .2, new Rgb(1, .5, .15), .04, 1.7, RAY);
        A.Add(a.x - ux * .85, a.y - uy * .85, a.z - uz * .85, 0, 0, 0, .06, 1.1, .8, 1, .62, .25, 1);
        for (int i = 0; i < 2; i++) {
          double q = 1.3 + i * .5;
          D.Add(a.x - ux * q, a.y - uy * q, a.z - uz * q, (R() - .5) * .6, .3, (R() - .5) * .6, 1.6 + R(), .24, 1.4, .4, .38, .37, .5);
        }
        Glow(a.x, a.z, 3.4, new Rgb(1, .45, .15), .35, .08);
      } else if (fx == "missile") Missile(p, from, k);
      else if (fx == "sting") { // as long as a hand, and nobody sees it coming
        Beam(x - X * .34, y - dyy * .34, z - Z * .34, x + X * .1, y + dyy * .1, z + Z * .1, .035, new Rgb(.12, .09, .07), .04, 1.1, ROPE);
        Beam(x - X * 1.0, y - dyy, z - Z * 1.0, x, y, z, .03, new Rgb(.6, 1, .2), .05, 1.1, TRACE);
        if (R() < .4) D.Add(x, y, z, 0, -.2, 0, .4, .05, .03, .45, .85, .12, 1, 5, .3, GOO);
      } else if (fx == "bomblet") {
        D.Add(x, y, z, 0, 0, 0, .045, .13, .13, .16, .15, .14, 1, 0, 0, CHUNK);
        if (R() < .5) A.Add(x, y, z, R() - .5, .3, R() - .5, .3, .12, .03, 1, .5, .15, .9);
      } else if (fx == "rocket") {
        Rocket(p, from, y1, k);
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
    u.down = Min(1, Max(0, open - .5) * 2) * Min(1, .25 + prog * 2.2);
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
      // the ground lights up long before it is there, and the air in front of it is pushed aside
      Glow(x, z, n * (.7 + 1.5 * f), new Rgb(1, .36, .12), .15 + f * f * .9, .01);
      if (f > .55) {
        Beam(X, Y, Z, X + k * 7, Y + 20 * (1.1 - f * .4), Z + k * 4, n * .16, new Rgb(1, .5, .2), .03, 1.7, RAY);
        for (int i = 0; i < 2; i++) {
          double a = R() * 6.28, q = n * (.5 + R() * .5);
          pSmoke.Add(x + Cos(a) * q, g + .1, z + Sin(a) * q, Cos(a) * 4, .3, Sin(a) * 4, .7, .3, 1.1, .36, .28, .21, .4, 0, 1.4);
        }
      }
      return;
    }
    if (open > 0 && open < 1) for (int i = 0; i < 4; i++) if (R() < .6) { // steam shoots out of the seams while it unfolds
      double a = i * 1.571 + .785 + (R() - .5) * .5, v = 3 + R() * 3;
      pSmoke.Add(x + Cos(a) * n * .4, g + .3 + R() * .5, z + Sin(a) * n * .4, Cos(a) * v, .8 + R(), Sin(a) * v, .7 + R() * .5, .25, 1.4, .62, .58, .55, .4, 0, 2.2);
      if (R() < .4) Spark(x + Cos(a) * n * .45, g + .5, z + Sin(a) * n * .45, 2, new Rgb(1, .5, .2), 3, .08);
    }
    double sink = Max(0, prog - .86) * 7;
    if (sink < 1) Put(b, Solve(b, x, g - .1 - sink * n * .3, z, 0, n * .92, u), TeamCol(pl), 999, Max(0, .5 - open * .5));
  }
  // Elites: a dropship brings the folded house under its belly, brakes, hangs in the air, lets it down on four ropes of light, and is off
  // again. It flies like something with mass: speed changes softly, the body leans into every change of speed, and the four engines turn to
  // where the push has to come from. Returns where the house is, and how it leans
  readonly Pose haulU = new();
  (double x, double y, double z, double lx, double lz) Haul(Entity e, double x, double g, double z, double A, double n, double dt) {
    Batch S = Get("e_haul");
    const double G = 13, Drop = 2.2;
    double a = 2.2 + e.id % 5 * .35, c = Cos(a), q = Sin(a), low = Landing.Lower, off = low + .4, sc = .1 + n * .32, L = .3 + .2 * n + .28 * sc, late = Max(0, A - off);
    bool comes = A < In;
    var (left, brake) = Brake(A / In);
    var (way, push) = Go(A - off, 1.4);
    double free = Min(1, Max(0, A - low) * 2.2), // without its load it bobs up
      d = comes ? -42 * left : 12 * way, ax = comes ? -42 * brake / In / In : 12 * push, ay = comes ? 6 * brake / In / In : 1.7 * push,
      y = L + Drop + (comes ? 6 * left : 1.7 * way + Sin((A - In) * 1.6) * .05) + .5 * Ease(free),
      to = Atan2(ax, G + ay), lean = to * .6, lx = c * lean, lz = q * lean, X = x + c * d, Y = g + y, Z = z + q * d;
    if (late < 3.4) {
      double power = Hyp(ax, G + ay) / G * (A < low ? 1 : .8), sx = -Sin(to), sy = -Cos(to);
      bool lit = Lit(X, Z);
      haulU.t = time;
      haulU.aim = to - lean;
      haulU.open = Clamp((A - In - .1) * 3, 0, 1) * (1 - Min(1, late * 1.5));
      Mat[] m = Solve(S, X, Y, Z, a, sc, haulU, 0, lx, lz);
      Put(S, m, TeamCol(e.pl));
      for (int i = 0; i < 4; i++) { // the jets point where the engines point
        Vector3 p = m[S.M.rig.IndexOf("n" + i)].At(0, -.3, 0);
        double l = sc * power * (.75 + R() * .25);
        Beam(p.X, p.Y, p.Z, p.X + c * sx * l, p.Y + sy * l, p.Z + q * sx * l, sc * .2, thrust, .03, .7 + power * .3, RAY);
        pAdd.Add(p.X, p.Y, p.Z, c * sx * 6, sy * 6, q * sx * 6, .07, sc * .6, sc * .3, .5, .8, 1, .8);
        if (lit && (comes || late > .3) && R() < .35)
          pSmoke.Add(p.X, p.Y - .3, p.Z, c * sx * 5 + R() - .5, sy * 4, q * sx * 5 + R() - .5, 1.1 + R(), .2, 1.3, .6, .66, .74, .15, 0, 1);
      }
      double back = late > .1 ? Min(1, late) : 0; // the drives at the back only push when it leaves
      if (back > 0) foreach (int w in Both) {
        Vector3 p = m[0].At(-1.26, .2, w * .24);
        double l = sc * back * (1.6 + R() * .4);
        Beam(p.X, p.Y, p.Z, p.X - c * l, p.Y + l * Sin(lean) * .5, p.Z - q * l, sc * .15, new Rgb(.4, .75, 1), .03, 1.1, RAY);
      }
      if (lit && A > In - .7 && late < .5) { // it hangs on its engines: dust rolls away in a ring
        Glow(x, z, n * 1.6, new Rgb(.35, .65, 1), .4, .04);
        for (int i = 0; i < 3; i++) if (R() < dt * 34) {
          double w = R() * 6.28, r = n * (.5 + R() * .3), v = 3.5 + R() * 2.5;
          pSmoke.Add(x + Cos(w) * r, g + .15, z + Sin(w) * r, Cos(w) * v, .25, Sin(w) * v, 1.1 + R() * .7, .4, 1.9, .42, .38, .34, .34, 0, 1.5);
        }
      }
    }
    if (A >= low) return (x, g, z, 0, 0);
    if (comes) return (X - c * L * Sin(lean), Y - L * Cos(lean), Z - q * L * Sin(lean), lx, lz); // in the claws
    // on its ropes: down softly, still swinging a little from the braking
    double t = A - In, k = Min(1, t / (low - In)), up = Drop * (1 - k * k * k * (10 - 15 * k + 6 * k * k)), sway = .13 * Min(1, t * 2) * Exp(-1.9 * t) * Sin(t * 4.6) * L,
      hx = x + c * sway, hz = z + q * sway;
    foreach (int i in Both) foreach (int j in Both) if (R() < dt * 34)
      Beam(x + (c * i - q * j) * .55 * sc, Y - .4 * sc, z + (q * i + c * j) * .55 * sc, hx + (c * i - q * j) * n * .22, g + up + .3 + .2 * n, hz + (q * i + c * j) * n * .22, .05,
        new Rgb(.4, .75, 1), .1, 1, FLOW);
    return (hx, g + up, hz, c * sway * .3, q * sway * .3);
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
            double r = z.r * (.2 + wait / 60 * 2);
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
          pSmoke.Add(x, g + .3, y, .2, .5, 0, 1.6, .5, 1.7, .3, .22, .24, .4);
        }
        if (R() < dt * 30) {
          var (x, y) = pt();
          A.Add(x, g + R() * 1.5, y, R() - .5, .5, R() - .5, .9, .13, .03, 1, .74, .34, 1);
        }
        if (R() < dt * 5) Glow(z.x, z.y, z.r * 1.8, new Rgb(.7, .45, .3), .18, .4);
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
      } else if (z.k == "pool" && z.hot) { // boiling sap
        Glow(z.x, z.y, z.r * 1.7, SAP, .3, .06);
        if (R() < dt * 26) {
          var (x, y) = pt();
          double s = .14 + R() * .22;
          pSmoke.Add(x, g + .05, y, 0, .12, 0, .6, s * .4, s, 1, .46, .07, 1, 0, 0, GOO);
        }
        if (R() < dt * 12) {
          var (x, y) = pt();
          pSmoke.Add(x, g + .2, y, 0, 1, 0, 1.4, .3, 1.2, .6, .55, .5, .3);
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
            pSmoke.Add(x + Cos(a) * i * .4, g + .2 + i * .8, y + Sin(a) * i * .4, 0, .2, 0, .7 + i * .06, .2, .6, .45, .42, .4, .5);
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
