using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>
/// How buildings come into being, and how a main building is raised to its next tier. Nothing appears at once: Survivors put up
/// scaffolding, a frame and then plate after plate, Robots print the house upwards out of a frame, what belongs to the Elites unfolds by itself,
/// and what belongs to the Mutants grows out of the ground.
/// </summary>
public sealed partial class View {
  /// <summary>The plates of one level come one after the other: so far apart in height, see the cut in unit.gdshaderinc.</summary>
  const double Plates = .8;
  static readonly Rgb wood = new(.3, .2, .11), steel = new(.2, .21, .24), thrust = new(.35, .7, 1);
  /// <summary>Parts that a tier adds, from which to which height they reach, and where their scaffolding stands.</summary>
  sealed record Added(string[] parts, double lo, double hi, double[]? at = null);
  static readonly Dictionary<(char, int), Added> added = new() {
    [('s', 2)] = new(["up2", "watch2"], 1.2, 3.9, [1.1, 1.25, -.35, .5]), [('s', 3)] = new(["gun3", "tube3"], 2.3, 4.9, [1.1, 2.35, -.35, .4]),
    [('r', 2)] = new(["halo2"], 2.2, 3.3), [('r', 3)] = new(["halo3", "needle3"], 3.7, 7),
    [('e', 2)] = new(["fin2a", "fin2b", "bay2"], 1.9, 1.9), [('e', 3)] = new(["spire3", "ring3"], 2.9, 2.9),
  };
  readonly Pose bare = new();

  // A building that is not finished yet. Returns false if there is nothing to be seen of it
  bool Construct(Entity e, Batch b, State st, double x, double g, double z, Pose u, double dt, double hurt) {
    char f = e.def.F;
    int n = e.def.size;
    double H = b.M.h, A = (sim.tick + alpha - e.born) * Rules.Dt, p = e.prog;
    Rgb team = TeamCol(e.pl);
    if (f == 'm') { Sprouting(e, b, st, x, g, z, u, dt, hurt); return true; }
    if (f == 'e' && e.def.hq) { Arrive(e, b, x, g, z, A, u, dt, hurt); return true; }
    if (f == 'e') {
      var (X, Y, Z, lx, lz) = Haul(e, x, g, z, A, n, dt);
      double low = Landing.Lower / e.def.t, k = Max(0, (e.prog - low) / (1 - low));
      bool down = A >= Landing.Lower;
      u.unfold = !down ? 0 : k < .12 ? k / .6 : .2 + (k - .12) / 1.1; // the leaves open quickly, the rest takes its time
      Put(b, Solve(b, X, Y, Z, 0, 1, u, 0, lx, lz), team, 999, hurt, .45 * (1 - u.unfold));
      if (Lit(x, z)) if (down) Unfolding(x, z, g, e.r, H, u.unfold, dt); else Ring(x, g, z, n * .5, 0x58b0ff);
      return true;
    }
    if (f == 'r') {
      double fall = A / Landing.Shot, t = Landing.Shot + .8;
      Kit(e.pl, e.prog, x, g, z, fall, n, Clamp((A - Landing.Shot - .25) / 1.4, 0, 1));
      if (fall < 1) { Ring(x, g, z, n * .55 + (1 - fall) * 1.6, 0xff3a20); return false; }
      p = Min(1, Max(0, (A - t) / (e.def.t - t))) * .5 + e.prog * .5; // it can be faster than the clock
    }
    double cut = g + .12 + (H + Plates) * p;
    Mat[] mats = Solve(b, x, g, z, 0, 1, u);
    Put(b, mats, team, cut, hurt);
    if (f == 's') {
      double up = Min(1, p * 14), q = n / 3.0, top = 4.4 * q;
      Batch F = Get("s_scaf");
      Put(b, mats, wood, Min(cut + 1.1, g + H + .1), cut - Plates, 7);
      // the scaffolding is always one floor ahead, and is taken down at the end
      Put(F, Solve(F, x, g, z, 0, q * 1.04, bare), wood, g + .2 + (p > .9 ? top * (1 - p) * 10 : Min(top + 1, (H * p + 1.6) * up)), 0, .3);
    } else Put(b, mats, steel, Min(cut + 1.5, g + H + .1), cut - Plates, 7);
    if (Lit(x, z)) Workers(f, x, z, e.r, Min(cut - Plates * .5, g + H), g, dt, f != 's' || e.crew > sim.tick - 5);
    return true;
  }
  // The main building of the Elites is a ship: it comes by itself, sets down, and unfolds what it has brought along
  void Arrive(Entity e, Batch b, double x, double g, double z, double A, Pose u, double dt, double hurt) {
    var (q, push) = Brake(A / In);
    double low = Landing.Lower, k = Clamp((A - In) / (low - In), 0, 1), done = low / e.def.t,
      Y = g + (A < low ? 3.6 * (1 - Ease(k)) + q * 15 : 0), X = x - q * 46, unfold = A < low ? .12 * k : .12 + .88 * Max(0, (e.prog - done) / (1 - done));
    int n = e.def.size;
    bool lit = Lit(x, z);
    u.unfold = unfold;
    Put(b, Solve(b, X, Y, z, 0, 1, u, 0, A < In ? -push * .13 : 0), TeamCol(e.pl), 999, hurt, A < low ? 0 : .45 * (1 - unfold));
    if (A >= low) { if (lit) Unfolding(x, z, g, e.r, 3.4, unfold, dt); return; }
    if (lit) { Ring(x, g, z, n * .62, 0x58b0ff); Jets(X, Y, z, g, n, q > 0 ? .8 : 1, dt, 1 - Min(1, (Y - g) / 4)); }
    if (A < In) foreach (int s in Both) {
      double v = 1.2 + q * 4;
      Beam(X - 2.1, Y + 1.42, z + s * .5, X - 2.1 - v, Y + 1.42 + q, z + s * .5, .3, thrust, .03, 1.7, RAY);
      if (R() < .8) pSmoke.Add(X - 2.6, Y + 1.4, z + s * .5, -5 + R(), .3, R() - .5, 1.8 + R(), .35, 2, .6, .66, .74, .22, 0, .8);
    }
  }
  /// <summary>How something heavy comes to rest within a unit of time: part of the way that is left, and how hard it is pushed. The push swells and
  /// fades, so nothing jerks. In: seconds the ships of the Elites take for it.</summary>
  const double In = 3;
  static (double left, double push) Brake(double k) { k = Clamp(k, 0, 1); return (1 - 2 * (k - k * k * k + k * k * k * k / 2), 12 * k * (1 - k)); }
  /// <summary>How it gets going again: it takes T seconds until the full push is there.</summary>
  static (double way, double push) Go(double t, double T) {
    if (t <= 0) return (0, 0);
    double k = Min(1, t / T), r = Max(0, t - T);
    return (T * T * (Pow(k, 4) / 4 - Pow(k, 5) / 10) + T / 2 * r + r * r / 2, Ease(k));
  }
  // Whatever unfolds is driven by air: it hisses out of the joints, dust runs from under the deck, and lamps go along the edge. open: 0 to 1
  void Unfolding(double x, double z, double g, double r, double H, double open, double dt) {
    double a = R() * 6.28, q = r * (.4 + R() * .5), v = 1.2 + R();
    if (open < .2) { // the leaves lie down
      if (R() < dt * 26) pSmoke.Add(x + Cos(a) * r, g + .15, z + Sin(a) * r, Cos(a) * v * 1.6, .25, Sin(a) * v * 1.6, 1.1 + R() * .5, .3, 1.5, .42, .38, .34, .3, 0, 1.6);
    } else if (R() < dt * 9) pSmoke.Add(x + Cos(a) * q, g + .4 + R() * H * Min(1, open * 1.3) * .8, z + Sin(a) * q, Cos(a) * v * 1.5, .3, Sin(a) * v * 1.5, .5 + R() * .4, .1, .8, .72, .8, .88, .3, 0, 2.4);
    for (int i = 0; i < 2; i++) {
      double w = time * 1.6 + i * PI;
      pAdd.Add(x + Cos(w) * r * 1.02, g + .42, z + Sin(w) * r * 1.02, 0, 0, 0, .35, .22, .04, .4, .75, 1, .8, 0, 0, STAR);
    }
    if (R() < dt * .9) {
      pSmoke.Add(x + Cos(a) * q, g + .42, z + Sin(a) * q, Cos(a) * v, .45, Sin(a) * v, .65, .25, 1.2, .7, .82, 1, .52);
      onWork?.Invoke("unfold", x + Cos(a) * q, z + Sin(a) * q);
    }
  }
  // Four engines that hold a house in the air. near: 0 high up, 1 just above the ground
  void Jets(double x, double y, double z, double g, double n, double full, double dt, double near) {
    foreach (int a in Both) foreach (int b in Both) {
      double X = x + a * n * .3, Z = z + b * n * .3, l = (1.1 + R() * .4) * (.6 + full * .8);
      Beam(X, y + .5, Z, X, Max(g, y + .3 - l), Z, .11 + full * .05, new Rgb(.3, .62, 1), .03, .8, RAY);
      pAdd.Add(X, y + .35, Z, 0, -3, 0, .1, .9, .5, .4, .75, 1, .8);
      if (!(near > 0) || R() >= dt * 30 * near) continue; // dust rolls away from under it
      double w = Atan2(b, a) + (R() - .5) * 1.6, v = 2 + R() * 2.5;
      pSmoke.Add(X, g + .15, Z, Cos(w) * v, .35, Sin(w) * v, 1.3 + R() * .6, .5, 2.1, .42, .39, .36, .34 * near + .1, 0, 1.4);
    }
    if (near > .1) Glow(x, z, n * 1.5, new Rgb(.35, .65, 1), .5 * near, .05);
  }
  // Whoever is at work around the edge of what is finished: sparks, lasers
  void Workers(char f, double x, double z, double r, double y, double g, double dt, bool busy = true) {
    if (!busy) return;
    if (f == 's') {
      if (R() < dt * 9) {
        double a = R() * Tau, q = r * (.5 + R() * .45);
        double X = x + Cos(a) * q, Z = z + Sin(a) * q;
        Weld(X, y, Z, new Rgb(1, .75, .4));
        if (R() < 1.0 / 6) onWork?.Invoke("hammer", X, Z);
      }
      if (R() < dt * 4) pSmoke.Add(x + (R() - .5) * r * 2, g + .2, z + (R() - .5) * r * 2, .2, .4, 0, 1.4, .3, 1.3, .4, .33, .26, .3);
      return;
    }
    for (int i = 0; i < 4; i++) if (R() < dt * 11) { // the arms of the kit draw along the edge
      double a = .785 + i * 1.571, w = R() * 6.28, d = r * (.2 + R() * .7), X = x + Cos(w) * d, Z = z + Sin(w) * d;
      Beam(x + Cos(a) * r, y + .9, z + Sin(a) * r, X, y, Z, .03, new Rgb(1, .22, .1), .1, 1.7);
      pAdd.Add(X, y, Z, 0, 0, 0, .1, .6, .3, new Rgb(1, .6, .4), 1, 0, 0, STAR);
      if (R() < .5) Spark(X, y, Z, 3, new Rgb(1, .5, .25), 2.2, .08);
      if (R() < .03) onWork?.Invoke("weld", X, Z);
    }
  }
  // Everything that grows: first a mound with roots around it, then it stretches towards the light
  void Sprouting(Entity e, Batch b, State st, double x, double g, double z, Pose u, double dt, double hurt) {
    bool pod = e.uid != null;
    double k = Clamp(e.prog, 0, 1), T = time, wide = pod ? .3 + .7 * Ease(k) : .16 + .84 * Pow(Ease(Min(1, k * 1.25)), .8), high = pod ? wide : .05 + .95 * Ease(k),
      beat = 1 + Sin(T * 4.2 + st.seed * 9) * .02 * (1 - k * .5), w = wide * beat, h = high / beat;
    Mat[] mats = Solve(b, x, g, z, st.yaw, e.scale, u);
    Mat S = new() { a = (float)w, e = (float)h, i = (float)w, x = (float)(x * (1 - w)), y = (float)(g * (1 - h)), z = (float)(z * (1 - w)) };
    for (int i = 0; i < mats.Length; i++) mats[i] = S * mats[i];
    Put(b, mats, TeamCol(e.pl), 999, hurt + Max(0, Sin(T * 3.1 + st.seed * 9)) * .07 * (1 - k), 0, st.seed);
    if (pod || !Lit(x, z)) return;
    Batch root = Get("fx_vine");
    int n = 5 + e.def.size;
    double up = Min(1, k * 7) * Min(1, (1 - k) * 4);
    for (int i = 0; i < n && up > .02; i++) { // vines feel their way up around it, and sink back at the end
      double a = i / (double)n * 6.28 + st.seed * 6 + Sin(T * .3 + i) * .1, q = e.r * (.55 + .55 * wide);
      bare.t = T * .8 + i * 1.7;
      Put(root, Solve(root, x + Cos(a) * q, g - (1 - up) * 1.3, z + Sin(a) * q, PI - a, (.65 + e.def.size * .17) * (.5 + .5 * up), bare), TeamCol(e.pl), 999, 0, 0, i / (double)n);
    }
    if (R() < dt * 16) Pollen(x, g + .1 + R() * b.M.h * high, z, e.r * (.3 + R() * .8), .7, 1.3, .1); // pollen and leaves
    if (R() < dt * 5) pSmoke.Add(x + (R() - .5) * e.r * 2, g + .08, z + (R() - .5) * e.r * 2, R() - .5, 1.6 + R(), R() - .5, .7, .12, .1, .2, .13, .07, 1, 7, .3, GOO);
    if (R() < dt * 1.6) {
      Flower(e, x, z, .5 + R() * .4);
      if (R() < .56) onWork?.Invoke("grow", x, z);
    }
  }
  void Pollen(double x, double y, double z, double q, double v, double d, double s) {
    double a = R() * 6.28;
    pAdd.Add(x + Cos(a) * q, y, z + Sin(a) * q, Cos(a + 1.6) * v, v + R() * .7, Sin(a + 1.6) * v, d, s, .03, .65, 1, .3, 1);
  }
  void Flower(Entity e, double x, double z, double k) {
    double a = R() * 6.28;
    if (sprouts.Count < 80) sprouts.Add(new Sprout { x = x + Cos(a) * e.r * 1.15, z = z + Sin(a) * e.r * 1.15, a = R() * 6.28, k = k, pl = e.pl, seed = R(), calm = true });
  }
  // A main building on its way to the next tier: its new parts are put together where they will stay
  void Raising(Entity e, Job j, Batch b, double x, double y, double z, Pose u, double dt) {
    char f = e.def.F;
    bool lit = Lit(x, z);
    double H = b.M.h, k = Min(1, j.t / j.T);
    if (!added.TryGetValue((f, j.tier), out Added? N)) { // it grows by itself
      if (!lit) return;
      if (R() < dt * 22) Pollen(x, y + .1 + R() * H, z, e.r * (.6 + R() * .5), .9, 1.4, .13);
      if (R() < dt * .9) {
        Wave(x, y + .05, z, e.r * 1.9, new Rgb(.5, 1, .3), 1.2, .5);
        onWork?.Invoke("grow", x, z);
      }
      if (R() < dt * 2) Flower(e, x, z, .8);
      return;
    }
    double was = u.tier, cut = y + N.lo + (N.hi - N.lo + Plates) * k;
    u.tier = j.tier;
    u.grow = f == 'e' ? k : 1;
    Mat[] mats = Solve(b, x, y, z, 0, 1, u);
    u.tier = was;
    u.grow = 1;
    for (int i = 0; i < mats.Length; i++) if (Array.IndexOf(N.parts, b.M.rig.names[i]) < 0) { ref Mat m = ref mats[i]; m.a = m.b = m.c = m.d = m.e = m.f = m.g = m.h = m.i = 0; }
    if (f == 'e') { // it comes out of the hull and swings into place
      Put(b, mats, TeamCol(e.pl));
      if (lit) Unfolding(x, z, y + N.lo - .6, e.r * .62, 1.6, .2 + .8 * k, dt);
      return;
    }
    Put(b, mats, TeamCol(e.pl), cut);
    Put(b, mats, f == 's' ? wood : steel, cut + 1.2, cut - Plates, 7);
    double[] o = N.at ?? [0, 0, 0, 0];
    if (N.at != null) {
      Batch F = Get("s_scaf");
      double q = o[3], full = 4.4 * q;
      Put(F, Solve(F, x + o[0], y + o[1], z + o[2], 0, q, bare), wood, y + o[1] + .1 + (k > .92 ? full * (1 - k) * 12.5 : Min(full, (N.hi - N.lo) * k + 1.3) * Min(1, k * 14)), 0, .3);
    }
    if (!lit) return;
    Workers(f, x + o[0], z + o[2], N.at != null ? .8 : e.r * .85, Min(y + N.hi, cut - Plates * .5), y, dt);
  }
}
