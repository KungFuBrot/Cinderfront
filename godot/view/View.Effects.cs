using System;
using System.Linq;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>Short effects: beams, sparks, explosions, blood.</summary>
public sealed partial class View {
  void DrawBubbles(double dt) {
    foreach (var b in bubbles) {
      double k = Min(1, (b.t += dt) / b.d);
      double r = b.r0 + (b.r - b.r0) * (1 - Pow(1 - k, 2.6));
      PutDome(b.x, b.y, b.z, r, r * b.h, b.c, b.i * Pow(1 - k, 1.3));
    }
    bubbles.RemoveAll(b => b.t >= b.d);
  }
  // Burning pieces that draw a trail of smoke
  void DrawFlyers(double dt) {
    foreach (var f in flyers) {
      f.t += dt;
      f.vy -= 13 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      double g = GroundY(f.x, f.z) + .08;
      if (f.y < g) {
        f.y = g;
        f.vy = Abs(f.vy) * .32;
        f.vx *= .5;
        f.vz *= .5;
      }
      double k = 1 - f.t / f.d;
      pSmoke.Add(f.x, f.y, f.z, 0, 0, 0, .05, f.s, f.s, .05, .045, .04, 1, 0, 0, CHUNK);
      if ((f.e += dt) < .035) continue;
      f.e = 0;
      pSmoke.Add(f.x, f.y, f.z, (R() - .5) * .3, .4, (R() - .5) * .3, .5 + R() * .5, f.s * .9, f.s * 3.2, .1, .09, .085, .5 * k);
      pSmoke.Add(f.x, f.y, f.z, 0, .5, 0, .16 + .12 * k, f.s * 2.6 * k + .06, f.s, f.c, .9, 0, .8, FLAME, 0, 0);
    }
    flyers.RemoveAll(f => f.t >= f.d);
  }
  // What happens a little later follows the clock of the game, so it also waits while the game is paused
  void After(double sec, Action f) => queue.Add(new Later { at = time + sec, f = f });
  void RunQueue() {
    if (queue.Count == 0) return;
    Later[] now = [.. queue.Where(q => q.at <= time)];
    queue.RemoveAll(q => q.at <= time);
    foreach (Later q in now) q.f();
  }
  // ---------- building blocks ----------
  // From one point to another; w: half the width of the core, k: how it looks (light.js)
  void Beam(double x0, double y0, double z0, double x1, double y1, double z1, double w, Rgb c, double d = .15, double i = 2, int k = RAY)
    => beams.Add(V(x0, y0, z0), V(x1, y1, z1), w, c, d, i, k);
  // Lightning between two points
  void Bolt(double x0, double y0, double z0, double x1, double y1, double z1, Rgb c, double d = .22, double i = 1.6, double w = .12) {
    Beam(x0, y0, z0, x1, y1, z1, w, c, d * (.7 + R() * .6), i, BOLT);
  }
  // Lightning that crawls over something
  void Crackle(double x, double y, double z, double r, double n, Rgb c, double d = .22) {
    for (int i = 0; i < n; i++) {
      double a = R() * 6.283;
      double b = a + 1 + R() * 2;
      Func<double> q = () => (R() - .3) * r;
      Bolt(x + Cos(a) * r, y + q(), z + Sin(a) * r, x + Cos(b) * r, y + q(), z + Sin(b) * r, c, d, 1.3, .1);
    }
  }
  // Glowing splinters with a tail, they fall and bounce
  void Spark(double x, double y, double z, double n, Rgb c, double v = 3, double sz = .13) {
    for (int i = 0; i < n; i++) {
      double a = R() * 6.28;
      double s = v * (.4 + R() * 1.1);
      pAdd.Add(x, y, z, Cos(a) * s, (.15 + R() * 1.15) * v, Sin(a) * s, .25 + R() * .45, sz * .5, sz * .16, c, 1, 10, .8, STREAK);
    }
  }
  // Muzzle: a star of light for the blink of an eye
  void Flash(double x, double y, double z, double s, Rgb c, double d = .07) {
    pAdd.Add(x, y, z, 0, 0, 0, d, s * 1.3, s * 1.7, c, 1, 0, 0, STAR);
    pAdd.Add(x, y, z, 0, 0, 0, d * 1.5, s * 1.4, s * .6, c, .42);
  }
  // Rolling fire that turns to soot
  void Fire(double x, double y, double z, double r, double n, Rgb c, double spread = .5, double late = 0) {
    for (int i = 0; i < n; i++) {
      double a = R() * 6.28;
      double s = r * spread * R();
      pSmoke.Add(x + Cos(a) * s, y + R() * r * .5, z + Sin(a) * s, Cos(a) * s * 1.5, .5 + R() * r * .9, Sin(a) * s * 1.5,
        (.42 + R() * .38) * (.8 + r * .22), r * (.7 + R() * .4), r * (1.7 + R() * .8), c.r, c.g * (.75 + R() * .4), c.b, 1, 0, 1.6, FIRE,
        late + (i != 0 ? R() * .07 * i / n : 0));
    }
  }
  void Smoke(double x, double y, double z, double r, double n, Rgb c, double late = 0, double up = .8, double life = 1.4, double a = .5, double drift = .6) {
    for (int i = 0; i < n; i++) {
      double w = R() * 6.28;
      double s = r * R();
      pSmoke.Add(x + Cos(w) * s * .5, y + R() * r * .3, z + Sin(w) * s * .5, Cos(w) * s * drift, up * (.6 + R() * .8), Sin(w) * s * drift,
        life * (.7 + R() * .6), r * .6, r * (1.7 + R() * .7), c, a, 0, .9, SMOKE, late * (.4 + R()));
    }
  }
  // Stones, splinters, scrap
  void Chunks(double x, double y, double z, double n, double v, Rgb? c = null, double s = .16) {
    Rgb c0 = c ?? new Rgb(.1, .08, .065);
    for (int i = 0; i < n; i++) {
      double a = R() * 6.28;
      double q = v * (.25 + R() * .75);
      pSmoke.Add(x, y, z, Cos(a) * q * .7, v * (.5 + R() * .9), Sin(a) * q * .7, .7 + R() * .8, s * (.5 + R()), s * .5, c0, 1, 14, .3, CHUNK);
    }
  }
  // Leaves and petals. They fly up, turn over and sail down again
  static readonly Rgb[] Petal = [new(.75, .32, .48), new(.42, .3, .72), new(.2, .42, .08), new(.32, .5, .1)];
  void Petals(double x, double y, double z, double n, double v, double r = .4) {
    for (int i = 0; i < n; i++) {
      double a = R() * 6.28, q = v * (.25 + R() * .75);
      pSmoke.Add(x + Cos(a) * r * R(), y, z + Sin(a) * r * R(), Cos(a) * q, v * (.5 + R() * .8), Sin(a) * q, 1.5 + R() * 1.4, .1 + R() * .08, .08, Petal[i % 4], 1, 2.6, 1.9, CHUNK);
    }
  }
  // Drops of something you do not want to touch
  void Goo(double x, double y, double z, double n, double v, Rgb? c = null, double s = .18, double dx = 0, double dz = 0) {
    Rgb c0 = c ?? new Rgb(.42, .8, .1);
    for (int i = 0; i < n; i++) {
      double a = R() * 6.28;
      double q = v * (.2 + R() * .8);
      pSmoke.Add(x, y, z, Cos(a) * q * .7 + dx, v * (.35 + R() * .9), Sin(a) * q * .7 + dz, .45 + R() * .5, s * (.5 + R()), s * .35, c0, 1, 11, .4,
        GOO);
    }
  }
  // Burning wreckage thrown out of an explosion
  void Fling(double x, double y, double z, double n, double v, Rgb? c = null) {
    Rgb c0 = c ?? Fx.s;
    for (int i = 0; i < n && flyers.Count < 36; i++) {
      double a = R() * 6.28;
      double q = v * (.35 + R() * .65);
      flyers.Add(new Flyer { x = x, y = y, z = z, vx = Cos(a) * q, vy = v * (.7 + R() * .7), vz = Sin(a) * q, t = 0, e = 0, d = .8 + R() * .8,
        s = .1 + R() * .09, c = c0 });
    }
  }
  // A dome of light that swells and fades
  void Bubble(double x, double y, double z, double r, Rgb c, double d = .5, double i = 1.4, double r0 = .1, double h = .8) {
    if (bubbles.Count < 24) bubbles.Add(new Bubble { x = x, y = y, z = z, r = r, r0 = r * r0, c = c, d = d, i = i, h = h, t = 0 });
  }
  // The air itself is pushed aside: bends the picture behind it
  void Shock(double x, double y, double z, double r, double d = .5, double k = 1) {
    if (shocks.Count < 6) shocks.Add(new Push { x = x, y = y, z = z, r = r, d = d, k = k, t = 0 });
  }
  // An explosion: flash, fire that rolls up, splinters, burning pieces, soot, a wave over the ground
  void Boom(double x, double y, double z, double r, Rgb c, Rgb? smoke = null) {
    Rgb smoke0 = smoke ?? new Rgb(.1, .088, .08);
    Scare(x, z, 5 + r * 3);
    Flash(x, y + r * .3, z, r * 2.3, c, .09);
    pAdd.Add(x, y + r * .4, z, 0, 0, 0, .22, r * 2.6, r * 4, c, .3);
    Fire(x, y + r * .15, z, r * .95, Round(3 + r * 2.6), c);
    Glow(x, z, r * 3.6, c, .32, .28 + r * .14);
    if (r > .9) Wave(x, y, z, r * 2.4, c, .4, .7);
    Smoke(x, y + r * .5, z, r * .95, Round(2 + r * 2.4), smoke0, late: .22, up: 1 + r * .3, life: 1.2 + r * .35);
    Spark(x, y + .2, z, Round(6 + r * 8), c, 3.4 + r * 2, .12);
    Chunks(x, y + .1, z, Round(r * 5), 3 + r * 1.6);
    if (r > 1.2) Fling(x, y + .3, z, Round(r * 2), 3 + r * 1.5, c);
    if (r > 1.7) Shock(x, y + .3, z, r * 3, .35 + r * .06, Min(1, r * .3));
    if (r > .9) ShakeAt(x, z, r * .22);
  }
  // Pressure wave running over the ground
  void Wave(double x, double y, double z, double r, Rgb c, double d = .4, double i = 1, double late = 0) {
    waves.Add(new Wave { x = x, y = Max(y, GroundY(x, z) + .15), z = z, r = r, c = c, d = d, i = i, t = -late });
  }
  void Dust(double x, double y, double z, double r) {
    for (int i = 0; i < 12; i++) {
      double a = i / 12.0 * 6.283 + R() * .4;
      double v = r * (1.6 + R());
      pSmoke.Add(x + Cos(a) * .4, y + .2, z + Sin(a) * .4, Cos(a) * v, .3, Sin(a) * v, .8 + R() * .7, r * .2, r * (.55 + R() * .25), .3, .24, .19,
        .5, 0, 2.4);
    }
  }
  void Gore(double x, double y, double z, double n, double dx, double dz, double v = 3, bool acid = true) {
    if (!acid) n = Ceiling(n * .4);
    for (int i = 0; i < n; i++) {
      double a = R() * 6.28;
      double q = v * (.3 + R());
      double X = Cos(a) * q * .55 + dx * q;
      double Z = Sin(a) * q * .55 + dz * q;
      double Y = (.4 + R()) * v * .7;
      bool g = acid && i % 4 == 0;
      pSmoke.Add(x, y, z, X, Y, Z, .4 + R() * .45, .09 + R() * .15, .05, g ? new Rgb(.45, .85, .12) : new Rgb(.3, .025, .035), 1, 11, .3, GOO);
    }
    if (n > 5) {
      for (int i = 0; i < 2; i++) pSmoke.Add(x, y, z, dx * v * .3, .3, dz * v * .3, .4 + R() * .2, .25, .7 + n * .02, .2, .02, .025, .4);
    }
  }
  // Pushes a body; k = speed of the push
  void Shove(State? st, double dx, double dz, double k) {
    if (st == null) return;
    if (!st.jv) {
      st.jx = st.jz = st.jvx = st.jvz = 0;
      st.jv = true;
    }
    st.jvx += dx * k;
    st.jvz += dz * k;
    double l = Hyp(st.jvx, st.jvz);
    if (l > 10) {
      st.jvx *= 10 / l;
      st.jvz *= 10 / l;
    }
  }
  // A hit lands: the body gives way, and what comes out depends on what it is made of
  void Struck(Ev h) {
    Sim s = sim;
    var e = Who(h.id);
    State? st = StateOf(h.id);
    if (e == null || st == null || !Lit(e.x, e.y)) return;
    double dx = e.x - h.x;
    double dz = e.y - h.y;
    double l = Hyp(dx, dz);
    if (l < .35) {
      Entity? b = Who(h.by);
      if (b != null) {
        dx = e.x - b.x;
        dz = e.y - b.y;
        l = Hyp(dx, dz);
      }
    }
    if (l < .05) {
      double a = R() * 6.28;
      dx = Cos(a);
      dz = Sin(a);
      l = 1;
    }
    dx /= l;
    dz /= l;
    bool big = h.fx == "shell";
    bool fire = h.fx is "flame" or "sweep";
    double T = time;
    double k = Min(1, h.d / e.hpMax * 2.9);
    if (big) k = Max(k, .55);
    st.hx = dx;
    st.hz = dz;
    st.hk = fire ? k * .4 : big ? k * 1.8 : k * 1.2;
    st.hT = T;
    if (!fire) Shove(st, dx, dz, (.8 + k * 8.5) * (big ? 1.5 : 1));
    st.jo = Min(.6, Max(st.jo, .06 + k * .6));
    // a shell throws light bodies into the air
    if (big && e.Unit && !e.def.air && !e.sieged && e.r < 1) st.hv = Max(st.hv, (2.2 + 2.4 * R()) / (.55 + e.r));
    if (fire) st.burn = T + 1.3;
    if (h.fx == "cryo") st.cold = T + 1.4;
    st.fl = Max(st.fl, fire ? .12 : .14 + k * .45);
    if (T - st.fxT < .07) return;
    st.fxT = T;
    double x = e.x - dx * e.r * .6;
    double z = e.y - dz * e.r * .6;
    double y = (st.y ?? 0) + Model.Get(e.def.id).h * .45;
    double n = Round(2 + k * 13);
    if (fire) return;
    if (Model.Get(e.def.id).org) Gore(x, y, z, n + 2, dx, dz, 2 + k * 3, e.def.F == 'm');
    else {
      // splinters of steel, and machines also bleed electricity
      Spark(x, y, z, n, e.def.F == 'e' ? new Rgb(.6, .8, 1) : new Rgb(1, .62, .28), 2.3 + k * 3, .1);
      if (k > .2 || e.def.F == 'r') Chunks(x, y, z, 1 + Round(k * 5), 2.6, new Rgb(.1, .095, .095), .11);
      if (e.def.F != 's' && k > .25 && R() < .5) Crackle(x, y, z, .35 + e.r * .4, 1, e.def.F == 'e' ? new Rgb(.5, .8, 1) : new Rgb(1, .3, .15));
    }
  }
  // A thought that reaches into another head: trembling violet threads
  void Psi(double x, double y, double z, double X, double Y, double Z, double w) {
    for (int i = 0; i < 2; i++) Bolt(x, y, z, X, Y, Z, i != 0 ? new Rgb(.45, .2, 1) : new Rgb(.75, .4, 1), .34, 1.3, w * 3);
    Beam(x, y, z, X, Y, Z, w * .7, new Rgb(.45, .16, 1), .3, .4, FLOW);
  }
  // Strong blows count more than many small ones, so a long battle does not rattle all the time
  void ShakeAt(double x, double z, double k) {
    k *= Max(0, 1 - Hyp(x - lookX, z - lookZ) / Max(20, zoom * .85)) * shakeK;
    shake = Min(1, Max(shake, k + shake * .25));
  }
  // A building is finished
  void Finish(Entity b, Rgb c) {
    double g = GroundY(b.x, b.y);
    double n = b.def.size;
    double h = Model.Get(b.def.id).h;
    char f = b.def.F;
    Wave(b.x, g, b.y, n * 1.1, c, .6, 1);
    Glow(b.x, b.y, n * 1.8, c, .6, .6);
    if (f == 'm') {
      Petals(b.x, g + h * .5, b.y, 14 + n * 9, 3.4, n * .4);
      Wave(b.x, g, b.y, n * 1.6, new Rgb(.5, 1, .3), .9, .7);
      return;
    }
    if (f == 's') {
      Dust(b.x, g, b.y, n * .6);
      Spark(b.x, g + h * .7, b.y, 14 + n * 5, c, 4, .12);
      return;
    }
    if (f == 'r') {
      Crackle(b.x, g + h * .4, b.y, n * .55, 3 + n, new Rgb(1, .3, .15), .4);
      Spark(b.x, g + h * .6, b.y, 14 + n * 4, c, 4.5, .11);
      return;
    }
    Bubble(b.x, g, b.y, n * .85, c, .9, 1.3, .5, 1);
    for (int i = 0; i < 10 + n * 6; i++) {
      double a = R() * 6.28;
      double r = n * .5 * R();
      pAdd.Add(b.x + Cos(a) * r, g + .2, b.y + Sin(a) * r, 0, 2 + R() * 3, 0, 1, .06, .02, c, 1, 0, .8, STREAK);
    }
  }
  // The end of a building: it goes in several blows from the edges inwards, and then the rest comes down
  void Collapse(double x, double g, double z, double n, double h, char f, bool org) {
    Rgb c = Fx.Of(f);
    double T = .3 + n * .16;
    ShakeAt(x, z, .5);
    for (int k = 0; k < 2 + n; k++) {
      int i = k;
      After(i / (2 + n) * T, () => {
        double a = i * 2.4 + R();
        double r = n * .4 * (1 - i / (3 + n));
        double X = x + Cos(a) * r;
        double Z = z + Sin(a) * r;
        double Y = g + R() * h * .5;
        if (org) {
          Petals(X, Y, Z, 16, 4);
          Chunks(X, Y, Z, 7, 4, new Rgb(.14, .1, .06), .2);
        } else Boom(X, Y, Z, .75 + n * .1, c);
      });
    }
    After(T, () => {
      if (org) {
        Petals(x, g + h * .4, z, 40 + n * 12, 5.5, n * .4);
        Chunks(x, g + h * .3, z, 16 + n * 4, 6, new Rgb(.14, .1, .06), .26);
        Goo(x, g + h * .3, z, 12, 5);
        Smoke(x, g + .4, z, n * .55, 9, new Rgb(.16, .17, .09), life: 1.8, a: .5);
        Bubble(x, g, z, n * 1.2, new Rgb(.5, 1, .15), .5, 1);
      } else {
        Boom(x, g + h * .25, z, 1.3 + n * .35, c);
        Fling(x, g + h * .4, z, 4 + n, 6.5, c);
        Burnt(x, z, .9 + n * .32);
        Smoke(x, g + .5, z, n * .5, 6 + n, new Rgb(.09, .08, .075), life: 3.4, up: 1.7, a: .6, late: .3);
        if (f != 's') Crackle(x, g + h * .3, z, n * .5, 5, f == 'e' ? new Rgb(.5, .8, 1) : new Rgb(1, .3, .15), .4);
      }
      ShakeAt(x, z, .85);
      Dust(x, g, z, 1.4 + n * .7);
      Wave(x, g, z, n * 1.9, c, .6, 1);
      Wave(x, g, z, n * 2.6, new Rgb(.4, .33, .26), .9, .5, .08);
    });
  }
}
