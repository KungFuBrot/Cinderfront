using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>What only the two giants of the air do: the breath of the dragon, and the jump of the flagship.</summary>
public sealed partial class View {
  static readonly Rgb LIFE = new(.5, 1, .2), DEATH = new(1, .3, .06);
  // ---------- the dragon ----------
  // Fire out of its mouth towards a place that may move. Its left half is the green fire of life, its right half burns like any other
  void Breathe(int id, Func<(double x, double y, double z)> at, double seconds) {
    int n = (int)(seconds / .045);
    for (int k = 0; k < n; k++) {
      double q = k / (double)n, full = Min(1, q * 6) * Min(1, (1 - q) * 4);
      After(.08 + q * seconds, () => {
        if (StateOf(id)?.mouth is not Vector3 m || Who(id) is null) return;
        var (X, Y, Z) = at();
        double dx = X - m.X, dy = Y - m.Y, dz = Z - m.Z, l = Or(Hyp(dx, dy, dz), 1), ux = dx / l, uy = dy / l, uz = dz / l, f = Or(Hyp(ux, uz), 1), sx = -uz / f, sz = ux / f, v = l / .42;
        for (int i = 0; i < 7; i++) {
          double side = R() * 2 - 1, high = R() - .5, w = .3 * v * side, s = .8 + R() * .35, late = .15 + R() * .07 * v; // spread over the time between two pictures, or it would come in puffs
          Rgb c = side < .1 ? new(.42 + R() * .3, 1, .16) : new(1, .36 + R() * .2, .07);
          pSmoke.Add(m.X + ux * late, m.Y + uy * late, m.Z + uz * late, ux * v * s + sx * w, uy * v * s + high * v * .12, uz * v * s + sz * w, .4 + R() * .16, .16, 1.15 * (.6 + full * .5), c, .95 * full, -1, .6, FIRE);
        }
        pAdd.Add(m.X + ux * .15, m.Y + uy * .15, m.Z + uz * .15, 0, 0, 0, .08, .9 * full, .7, 1, .85, .4, .9);
        pSmoke.Add(m.X, m.Y + .1, m.Z, ux * v * .5, 1.2, uz * v * .5, 1.1, .2, 1.4, .07, .065, .06, .3 * full, 0, 1.4, SMOKE, .2);
        if (R() < .6) Petals(m.X + dx * .8, m.Y + dy * .8, m.Z + dz * .8, 1, 1.6, .8);
        double g = GroundY(X, Z);
        Glow(m.X + dx * .55, m.Z + dz * .55, 4, new(1, .6, .15), .4 * full, .14, 1.4);
        if (Y - g > 2) return;
        double a = R() * 6.28, r = R() * 1.5;
        Lick(X + Cos(a) * r, g, Z + Sin(a) * r, .7 + R() * .4, R() < .5 ? LIFE : DEATH);
      });
    }
  }
  // It draws a line of fire across the field; and when the fire has gone out the line turns green
  void Dragonfire(Ev e) {
    double x0 = e.x0 + (e.x - e.x0) * .12, z0 = e.y0 + (e.y - e.y0) * .12, T = time;
    Breathe(e.id, () => {
      double k = Ease(Clamp((time - T - .1) / 1.2, 0, 1)), x = x0 + (e.x - x0) * k, z = z0 + (e.y - z0) * k;
      return (x, GroundY(x, z) + .1, z);
    }, 1.35);
    const int N = 14;
    for (int i = 1; i <= N; i++) {
      double k = i / (double)N, x = x0 + (e.x - x0) * k, z = z0 + (e.y - z0) * k, g = GroundY(x, z);
      After(.3 + k * 1.05, () => {
        Fire(x, g + .1, z, .8, 3, R() < .5 ? LIFE : DEATH, 1);
        Glow(x, z, 3.4, new(1, .5, .14), .5, .9);
        if (R() < .6) Burnt(x, z, 1.1);
        Spark(x, g + .3, z, 4, EMBER, 3, .08);
      });
      if (sprouts.Count < 80) for (int j = 0; j < 2; j++) sprouts.Add(new Sprout {
        x = x + (R() - .5) * 2.4, z = z + (R() - .5) * 2.4, t = -3.8 - k * 1.1 - R() * .6, a = R() * 6.28, k = .7 + R() * .7, pl = e.pl, seed = R(),
      });
      After(4 + k, () => Petals(x, g + .2, z, 4, 2, 1));
    }
    ShakeAt(e.x0, e.y0, .25);
  }

  // ---------- the flagship ----------
  // Pulls a posed model long in the direction it is heading: just before it leaves, and as it arrives. And the light that gathers meanwhile
  void Stretch(Mat[] mats, State st, Entity e, double x, double y, double z, double dt) {
    double s = 1, since = time - st.came;
    if (e.jump is Jump j) {
      double left = (j.at - sim.tick - alpha) * Rules.Dt, k = Clamp(1 - left / (j.at - j.t0) / Rules.Dt, 0, 1);
      Gather(e, j, x, y, z, k, dt);
      if (left < .22) s = 1 + Pow(1 - left / .22, 2) * 2.4;
    } else s = 1 + Pow(1 - since / .35, 3) * 2.6;
    if (s < 1.01) return;
    double c = Cos(st.yaw), n = Sin(st.yaw), q = s - 1, thin = 1 / Sqrt(s), push = e.jump != null ? q * 1.6 : -q * 1.6; // it grows forwards when it leaves, and the tail comes last
    Mat S = new() {
      a = (float)(thin + (s - thin) * c * c), c = (float)((s - thin) * c * n), e = (float)thin, g = (float)((s - thin) * c * n), i = (float)(thin + (s - thin) * n * n),
    };
    (S.x, S.y, S.z) = ((float)(x - (S.a * x + S.c * z) + c * push), (float)(y * (1 - thin)), (float)(z - (S.g * x + S.i * z) + n * push));
    for (int i = 0; i < mats.Length; i++) mats[i] = S * mats[i];
  }
  // k: 0 it begins, 1 it goes
  void Gather(Entity e, Jump j, double x, double y, double z, double k, double dt) {
    double r = e.r * (1.5 - .5 * k);
    if (Lit(x, z) && dt > 0) {
      for (double n = dt * (30 + 190 * k * k); n > 0; n--) if (R() < n) { // space runs together towards the hull
        double a = R() * 6.28, h = (R() - .5) * 1.6, l = r * (1.1 + R()), ux = Cos(a) * Cos(h), uy = Sin(h), uz = Sin(a) * Cos(h), v = l / .5;
        pAdd.Add(x + ux * l, y + 1 + uy * l, z + uz * l, -ux * v, -uy * v, -uz * v, .45, .07 + k * .05, .03, .4, .72, 1, 1, 0, 0, STREAK);
      }
      Glow(x, z, 5 + k * 5, SKY, .25 + k * .5, .05, 3);
      if (R() < dt * (2 + k * 9)) Crackle(x, y + 1, z, e.r * .8, 2, BLUE, .2);
      if (k > .55 && R() < dt * 7) pAdd.Add(x, y + 1, z, 0, 0, 0, .3, e.r * 2.6, .4, BLUE, .5, 0, 0, RING);
    }
  }
  // Its outline of light is there before it is. Comes last, because it poses the same skeleton once more
  void Arriving(Entity e, Jump j) {
    if (e.pl != pl && !reveal || !Lit(j.x, j.y)) return;
    double k = Clamp((sim.tick + alpha - j.t0) / (j.at - j.t0), 0, 1), g = Max(Rules.Level, GroundY(j.x, j.y)) + 3;
    Batch b = Get(e.def.id);
    Put(b, Solve(b, j.x, g, j.y, e.ang, b.M.Size * (.9 + .1 * k), calm), SKY, 999, 0, 4);
    Ring(j.x, GroundY(j.x, j.y), j.y, e.r * (1.6 - .6 * k), 0x58b0ff);
  }
  // Gone here, and there
  void OnJump(Ev e) {
    double dx = e.x - e.x0, dz = e.y - e.y0, l = Or(Hyp(dx, dz), 1), ux = dx / l, uz = dz / l;
    if (StateOf(e.id) is State st) {
      (st.x, st.z, st.y, st.came, st.yaw) = (e.x, e.y, Max(Rules.Level, GroundY(e.x, e.y)) + 3, time, Who(e.id)?.ang ?? st.yaw);
      st.fl = .8;
      st.bank = st.sw = st.pi = 0;
    }
    if (Lit(e.x0, e.y0)) { // behind it the air falls into the hole
      double g = GroundY(e.x0, e.y0), y = Max(Rules.Level, g) + 4;
      Beam(e.x0, y, e.y0, e.x0 + ux * Min(l, 16), y + 1.5, e.y0 + uz * Min(l, 16), .5, SKY, .4, 1, FLOW);
      Beam(e.x0, y, e.y0, e.x0 + ux * Min(l, 11), y + 1, e.y0 + uz * Min(l, 11), .3, new(.7, .88, 1), .28, 2.4);
      pAdd.Add(e.x0, y, e.y0, 0, 0, 0, .35, 7, .2, BLUE, .9, 0, 0, RING);
      Flash(e.x0, y, e.y0, 3.4, SKY, .14);
      Shock(e.x0, y, e.y0, 7, .5, .9);
      Glow(e.x0, e.y0, 10, SKY, .8, .5, 3);
      for (int i = 0; i < 26; i++) {
        double a = R() * 6.28, r = 1.5 + R() * 2;
        pSmoke.Add(e.x0 + Cos(a) * r, y - .6 + R() * 1.4, e.y0 + Sin(a) * r, -Cos(a) * r * 1.6, .2, -Sin(a) * r * 1.6, .9 + R() * .6, .5, 1.5, .5, .58, .7, .22, 0, 1.2);
      }
    }
    if (!Lit(e.x, e.y)) return;
    double G = GroundY(e.x, e.y), Y = Max(Rules.Level, G) + 4;
    Beam(e.x - ux * Min(l, 14), Y + 1.2, e.y - uz * Min(l, 14), e.x, Y, e.y, .5, SKY, .45, 1, FLOW);
    Flash(e.x, Y, e.y, 4.4, SKY, .16);
    Shock(e.x, Y, e.y, 9, .6, 1.1);
    pAdd.Add(e.x, Y, e.y, 0, 0, 0, .5, .8, 8, BLUE, .8, 0, 0, RING);
    Crackle(e.x, Y, e.y, 2.8, 9, BLUE, .5);
    Glow(e.x, e.y, 11, SKY, .9, .8, 3);
    Dust(e.x, G, e.y, 3);
    ShakeAt(e.x, e.y, .5);
    for (int i = 0; i < 30; i++) {
      double a = R() * 6.28, v = 3 + R() * 4;
      pSmoke.Add(e.x + Cos(a) * 1.6, Y - .5 + R(), e.y + Sin(a) * 1.6, Cos(a) * v, .2, Sin(a) * v, 1 + R() * .7, .5, 2, .52, .6, .72, .24, 0, 1.8);
    }
  }
}
