using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>How units and buildings die, what is left of them, and warheads.</summary>
public sealed partial class View {
  // Seconds that a giant staggers before it goes down
  static readonly Dictionary<string, double> agony = new() {
    ["s_tank"] = .55, ["s_ship"] = 1.5, ["m_col"] = 1.3, ["m_drake"] = 2.2, ["m_vat"] = .75, ["m_brute"] = .4, ["m_lotus"] = .3, ["s_beast"] = .5, ["r_thresh"] = .35, ["r_tri"] = .4, ["r_bomb"] = .9,
    ["r_harb"] = .8, ["e_tank"] = .4, ["e_frig"] = 1.1, ["e_dread"] = 2.4, ["s_fort"] = 1.7, ["r_titan"] = 2.4, ["m_deep"] = .5, ["r_tetra"] = .8, ["e_exo"] = .4, ["e_inq"] = .6, ["e_inq_jet"] = .9,
  };
  static Vector3 V(Vector3 a, double k) => a * (float)k;

  void Die(Ev e) {
    Def def = Data.All[e.def!];
    if (e.quiet || !Lit(e.x, e.y)) { states.Remove(e.id); return; }
    State? st = StateOf(e.id);
    Batch b = Get(def.id);
    Model D = b.M;
    char f = def.F;
    bool org = D.org, big = D.h > 2.4 || def.id == "s_ship", house = def.building, air = def.air;
    double g = st?.y ?? GroundY(e.x, e.y), yaw = st?.yaw ?? e.ang;
    Mat[] mats = Solve(b, e.x, g, e.y, yaw, (e.scale > 0 ? e.scale : 1) * (house || def.house != null ? 1 : D.Size), st != null ? new Pose { t = st.t, w = st.w, sg = st.sg } : null);
    double a0 = R() * 6.28;
    bool hot = st != null && time - st.hT < .6;
    double dx = hot ? st!.hx : Cos(a0), dz = hot ? st!.hz : Sin(a0), pw = hot ? .3 + st!.hk : .3, hold = def.house != null ? 1.5 : agony.GetValueOrDefault(def.id);
    // whoever bursts leaves nothing that could lie there; machines fly apart and burn out quickly
    if (corpses.Count < 90 && def.id != "m_burst") corpses.Add(new Corpse {
      m = def.id, f = f, flesh = org, rest = (Mat[])mats.Clone(), x = e.x, y = g, z = e.y, dx = dx, dz = dz, pw = pw,
      far = house ? 0 : pw * (hold > 0 ? .3 : 1.5), fx = Cos(yaw), fz = Sin(yaw), air = air, hold = hold, drop = hold > 0 && air ? Max(0, g - GroundY(e.x, e.y) - .3) : 0, r = def.r, h = D.h,
      roll = (R() - .5) * 1.1, d = org ? big ? 4 : 2.6 : house ? 1.2 + def.size * .16 : big ? 2.3 : 1.5, house = !org && house, c = TeamCol(e.pl) * .5, burn = st?.burn > time,
      doll = org && f != 'm' && Ragdoll.Fits(D.rig) ? new Ragdoll(D.rig, (Mat[])mats.Clone(), V(Cos(yaw), 0, Sin(yaw)) * (float)((st?.mv ?? 0) * def.sp), V(dx * pw, 0, dz * pw)) : null, // people break down, see Ragdoll.cs
    });
    if (corpses.Count > 0 && corpses[^1] is { t: 0, doll: not null } last) last.d = 5; // somebody lies there for a moment
    states.Remove(e.id);
    // the rest follows when it goes down
    if (hold > 0) {
      if (org) Gore(e.x, g + D.h * .5, e.y, 16, dx, dz, 4);
      else Boom(e.x, g + D.h * .4, e.y, .8, Fx.Of(f));
      return;
    }
    double Y = g + D.h * .35;
    Rgb C = Fx.Of(f);
    if (house && def.trap == null && def.id != "m_pod") { Collapse(e.x, g, e.y, def.size, D.h, f, org); return; }
    if (org) {
      Gore(e.x, Y, e.y, 12 + pw * 14, dx * pw, dz * pw, 3.2, f == 'm');
      if (def.id == "m_burst") {
        Boom(e.x, Y, e.y, 1.3, C, new Rgb(.2, .32, .07));
        Goo(e.x, Y, e.y, 26, 5.5);
        Burnt(e.x, e.y, 1.5, 1);
      }
      return;
    }
    Boom(e.x, Y - .2, e.y, big ? 1.9 : D.h * .5, C);
    if (f != 's') Crackle(e.x, Y, e.y, .5 + D.h * .25, 3, f == 'e' ? new(.5, .8, 1) : new(1, .3, .15), .3);
  }

  // Moves the whole pose around the feet: leans it towards where it was thrown, turns it, and presses it flat
  static Mat About(Corpse c, double ox, double oy, double oz, double lean, double spin, double sx = 1, double sy = 1) {
    Basis q = new(new Vector3((float)c.dz, 0, (float)-c.dx).Normalized(), (float)lean);
    if (spin != 0) q *= new Basis(Vector3.Up, (float)spin);
    q = new Basis(V(q.X, sx), V(q.Y, sy), V(q.Z, sx));
    return Of(q, V(c.x + ox, c.y + oy, c.z + oz) - q * V(c.x, c.y, c.z));
  }
  static Mat Of(Basis q, Vector3 o) => new() {
    a = q.X.X, b = q.Y.X, c = q.Z.X, x = o.X, d = q.X.Y, e = q.Y.Y, f = q.Z.Y, y = o.Y, g = q.X.Z, h = q.Y.Z, i = q.Z.Z, z = o.Z,
  };
  static void Move(Mat[] to, Mat m, Mat[] from) { for (int i = 0; i < from.Length; i++) to[i] = m * from[i]; }

  // The dead: giants stagger and burst, airships crash, flesh is thrown and collapses in one piece, machines fly apart
  void DrawCorpses(double dt) {
    foreach (Corpse c in corpses) {
      c.t += dt;
      Batch b = Get(c.m);
      Mat[] pose = b.M.rig.mats;
      bool vis = Near(c.x, c.z);
      if (c.t < c.hold) {
        double k = c.t / c.hold, sh = Sin(time * 67) * .025 * (1 + k), run = c.drop > 0 ? k * c.hold * 1.6 : 0;
        if (!vis) continue;
        Move(pose, About(c, c.fx * run + sh, -c.drop * k * k, c.fz * run, (c.drop > 0 ? .35 : .16) * k + sh, c.drop > 0 ? k * k * c.roll : 0), c.rest);
        Put(b, pose, c.c, 999, .06 + .1 * Abs(Sin(c.t * 21)), 0, .3);
        if (R() < dt * 9) {
          double x = c.x + c.fx * run + (R() - .5) * c.r * 1.6, z = c.z + c.fz * run + (R() - .5) * c.r * 1.6, y = c.y - c.drop * k * k + R() * c.h * .7;
          if (c.flesh) Gore(x, y, z, 8, 0, 0, 3); else Boom(x, y, z, .5, Fx.Of(c.f));
        }
        continue;
      }
      if (c.hold > 0 && !c.blown) TheEnd(c);
      double t = c.t - c.hold;
      if (!vis) continue;
      if (c.burn && t < 1.8 && R() < dt * 30) {
        double k = c.flesh ? Min(1, t * 2.2) * c.far : 0;
        Vector3 q = c.doll?.Hips ?? V(c.x + c.dx * k, GroundY(c.x, c.z) + .2, c.z + c.dz * k);
        Lick(q.X + (R() - .5) * c.r * 1.5, q.Y + R() * .3, q.Z + (R() - .5) * c.r * 1.5, .7);
      }
      if (c.doll != null) {
        if (c.doll.Move(dt, GroundY)) { Vector3 q = c.doll.Hips; Dust(q.X, GroundY(q.X, q.Z), q.Z, .45); }
        c.doll.Pose(pose, Max(0, t - c.d + 1.4) / 1.4 * .45);
        Put(b, pose, c.c, 999, Max(0, .3 - t), 0, .3);
      } else if (c.flesh) {
        double k = 1 - Pow(1 - Min(1, t * 2.4), 3), end = Max(0, t - c.d + 1.4) / 1.4, fly = Min(1, t * 2.2), far = c.far * (1 - (1 - fly) * (1 - fly)),
          low = GroundY(c.x + c.dx * far, c.z + c.dz * far) - c.y, y = Max(low, (c.air ? 0 : low * fly) - (c.air ? 6 * t * t : 0)) + Sin(fly * PI) * c.far * .4;
        Move(pose, About(c, c.dx * far, y - end * .35, c.dz * far, c.roll * k, c.far * k, 1 + .28 * k, 1 - .62 * k - .2 * end), c.rest);
        Put(b, pose, c.c, 999, Max(0, .3 - t), 0, .3);
      } else if (c.house) { // a building shakes, leans over and goes down into its own rubble
        double k = Min(1, t / c.d), q = Sin(time * 61) * .03 * (1 - k);
        Move(pose, About(c, q, -c.h * 1.05 * Pow(k, 2.2), q, .2 * k + q, 0), c.rest);
        Put(b, pose, c.c, 999, .05 + .1 * Abs(Sin(t * 23)) * (1 - k), k > .3 ? 1 : 0, 0);
      } else {
        c.parts ??= Debris(c, 1);
        float d = (float)dt;
        for (int i = 0; i < c.parts.Count; i++) {
          Piece p = c.parts[i];
          p.v.Y -= 13 * d;
          p.at += p.v * d;
          float fl = (float)GroundY(p.at.X, p.at.Z) + .12f;
          if (p.at.Y < fl && p.v.Y < 0) {
            p.at.Y = fl;
            p.v = new(p.v.X * .55f, p.v.Y * -.3f, p.v.Z * .55f);
            p.w *= .4;
          }
          p.a += p.w * dt;
          pose[i] = Of(new Basis(new Quaternion(p.axis, (float)p.a) * p.q).Scaled(p.scale), new(p.at.X, p.at.Y - (float)(Max(0, t - c.d + 1) * .9), p.at.Z));
        }
        Put(b, pose, c.c, 999, Max(0, .4 - t));
      }
    }
    corpses.RemoveAll(c => c.t >= c.d + c.hold);
  }
  /// <summary>Called when a giant hits the ground: place, and whether it was alive.</summary>
  public Action<double, double, bool>? onCrash;
  /// <summary>Somebody is building: hammer, weld, print or grow, and where.</summary>
  public Action<string, double, double>? onWork;
  // The end of a giant
  void TheEnd(Corpse c) {
    c.blown = true;
    double run = c.drop > 0 ? c.hold * 1.6 : 0;
    Move(c.rest, About(c, c.fx * run, -c.drop, c.fz * run, c.drop > 0 ? .35 : .16, c.drop > 0 ? c.roll : 0), c.rest);
    c.x += c.fx * run;
    c.z += c.fz * run;
    c.y -= c.drop;
    double g = GroundY(c.x, c.z);
    if (c.flesh) {
      Gore(c.x, c.y + c.h * .4, c.z, 40, c.dx, c.dz, 5);
      Dust(c.x, g, c.z, 2.6);
      Wave(c.x, g, c.z, 3.6, new(.5, .4, .3), .5, .5);
      ShakeAt(c.x, c.z, .55);
    } else {
      Boom(c.x, g + .4, c.z, 2.3, Fx.Of(c.f));
      Dust(c.x, g, c.z, 3);
      ShakeAt(c.x, c.z, .75);
      c.parts = Debris(c, 1.5);
      Burnt(c.x, c.z, 1.7);
    }
    onCrash?.Invoke(c.x, c.z, c.flesh);
  }
  // Loose parts, thrown away from the killer
  static List<Piece> Debris(Corpse c, double k) {
    List<Piece> l = [];
    foreach (Mat m in c.rest) {
      double v = 2.6 * k * R(), a = R() * 6.28, d = c.pw * (1 + R() * 2.6);
      Basis q = new(new Vector3(m.a, m.d, m.g), new Vector3(m.b, m.e, m.h), new Vector3(m.c, m.f, m.i));
      Vector3 s = q.Scale;
      l.Add(new Piece {
        at = new(m.x, m.y, m.z), v = V(Cos(a) * v + c.dx * d, (2 + R() * 4) * k + c.pw * R() * 2, Sin(a) * v + c.dz * d), scale = s, w = (R() - .5) * 14 * k,
        q = s.X * s.Y * s.Z == 0 ? Quaternion.Identity : q.Orthonormalized().GetRotationQuaternion(), axis = V(R() - .5, R() - .5, R() - .5).Normalized(),
      });
    }
    return l;
  }

  static readonly Rgb rust = new(.25, .2, .17), raw = new(.6, .5, .4);
  readonly Pose stillU = new() { t = 2, w = .4 }, nukeU = new(), kitU = new();
  // What stays: flesh lies in heaps, machines stand burnt out where they stopped
  void DrawRemains(double dt) {
    foreach (Remains r in sim.remains) {
      if (!Near(r.x, r.y) || !(r.seen |= Lit(r.x, r.y))) continue;
      double g = GroundY(r.x, r.y), age = (sim.tick - r.born) * Rules.Dt, left = Min(1, (r.end - sim.tick) / 40);
      if (r.mech) {
        bool fresh = r.end < double.PositiveInfinity;
        if (age < 1.2 && fresh) continue; // first the explosion, then the wreck
        Def d = Data.All[r.def!];
        Batch b = Get(d.id);
        double up = r.fix, v = r.v / r.max, h = r.id * 2.4 % 1, big = d.r, lie = big < .5 ? 1.25 + h * .3 : big < .95 ? .5 + h * .3 : .14 + h * .1;
        // what exploded here has no body any more: a heap of scrap that shrinks while somebody works on it
        if (fresh) {
          double k = (.42 + big * .78) * (.72 + .28 * v) * (1 - up * .7) * Min(1, (age - 1) * 3);
          Batch H = Get("scrap");
          Put(H, Solve(H, r.x, g - (1 - left) * .7, r.y, h * 6.28, k), rust, 999, 0, 0, h);
        } else Put(b, Solve(b, r.x, g + (big < .5 ? .1 : big < .95 ? -.12 : -.18) * (1 - up) - (1 - up) * (1 - v) * .5 - (1 - left) * 1.2, r.y, r.ang, b.M.Size, stillU,
          (1 - up) * lie * (h > .5 ? 1 : -1), (1 - up) * .12), rust, 999, 0, 1);
        if (up > 0) Put(b, Solve(b, r.x, g, r.y, r.ang, b.M.Size * 1.02, stillU), TeamCol(pl), g + .1 + b.M.h * 1.15 * up);
        if (R() < dt * (age < 25 ? 5 : .6))
          pSmoke.Add(r.x + (R() - .5) * .6, g + (fresh ? .3 : b.M.h * .5), r.y + (R() - .5) * .6, .3, 1.1, 0, 1.9, .3, 1.5, .07, .065, .06, .45);
        if (R() < dt * .7) Spark(r.x + R() - .5, g + .5, r.y + R() - .5, 3, new(1, .6, .3), 2, .08);
      } else {
        Batch b = Get("meat");
        // where a person fell, the body lies first; the heap only comes when it is gone, and where it came to rest
        if (age < 6 && corpses.Find(c => c.doll != null && Abs(c.x - r.x) + Abs(c.z - r.y) < .02) is Corpse body) { Vector3 q = body.doll!.Hips; (r.lx, r.lz, r.wait) = (q.X, q.Z, body.d - 1.4); }
        double k = Clamp((age - r.wait) / 1.4, 0, 1) * left * (.35 + .65 * r.v / r.max), sc = (.6 + Min(1.5, Sqrt(r.max) * .13)) * k * (r.wait > 0 ? .8 : 1),
          X = r.wait > 0 ? r.lx : r.x, Z = r.wait > 0 ? r.lz : r.y;
        if (k > .01) Put(b, Solve(b, X, GroundY(X, Z) - (1 - r.v / r.max) * .12, Z, r.id * 2.4, sc), raw, 999, 0, 0, r.id % 7 / 7.0);
      }
      if (r.sink > sim.tick - 11 && R() < dt * 9) {
        double a = R() * 6.28, d = .3 + R() * .5;
        pAdd.Add(r.x + Cos(a) * d, g + .5 + R() * .4, r.y + Sin(a) * d, -Cos(a) * d, -.7, -Sin(a) * d, .7, .2, .05, .6, 1, .25, 1);
      }
    }
  }

  // The flamethrower. The jet leaves the nozzle of the posed model, so it follows every step and turn; fuel already in the air keeps its
  // course and trails behind.
  void Flamer(Batch b, Mat[] mats, State st, double dt) {
    double f = st.fire, len = Jet(b, mats, st, dt, pSmoke, 1, Max(2.3, st.jl > 0 ? st.jl : 2.7), double.IsNaN(st.jy) ? -.15 : st.jy);
    if (len == 0) return;
    var (p, d) = st.jet!.Value;
    Flash(p.X, p.Y, p.Z, .3, new(1, .8, .45), .04);
    double ex = p.X + d.X * len * .92, ez = p.Z + d.Z * len * .92, G = GroundY(ex, ez);
    Glow(p.X + d.X * len * .7, p.Z + d.Z * len * .7, 3.4, new(1, .36, .08), (.5 + R() * .16) * f, .01);
    if (R() < dt * 30 * f) Lick(ex + (R() - .5) * 1.3, G + .05, ez + (R() - .5) * 1.3, .8);
    if (R() < dt * 14 * f) pSmoke.Add(ex, G + .8, ez, d.X * 1.5, 1.6, d.Z * 1.5, 1.4, .5, 1.9, .06, .052, .05, .5);
    if (R() < dt * 18 * f) pAdd.Add(ex, G + .4, ez, d.X * 2 + (R() - .5) * 2, 2 + R() * 2, d.Z * 2 + (R() - .5) * 2, .9, .05, .02, 1, .6, .2, 1, 1, .8, STREAK);
    if (R() < dt * 2.5 * f) Burnt(ex, ez, .7 + R() * .4);
  }
  /// <summary>Pilot light and jet alone, also for portraits. Returns how long the jet is.</summary>
  public static double Jet(Batch b, Mat[] mats, State st, double dt, Particles A, double size, double reach, double drop) {
    if (b.M.nozzle is not var (part, nx, ny, nz)) return 0;
    Mat m = mats[b.M.rig.IndexOf(part)];
    Vector3 p = m.At(nx, ny, nz), d = (m.At(nx + 1, ny, nz) - p).Normalized();
    var q = st.jet ?? (p, d);
    double f = st.fire;
    st.jet = (p, d);
    if (R() < dt * 30) A.Add(p.X, p.Y, p.Z, d.X, .3, d.Z, .12, .16, .06, .3, .5, 1, .9, 0, .8, FLAME, 0, 0);
    if (f < .05 || dt == 0) return 0;
    double len = reach * (.55 + .45 * f), n = Min(26, 220 * dt * f) + R();
    for (int i = 1; i < n; i++) { // spread over the time since the last picture, so that the jet has no gaps at low frame rates
      double k = R(), h = R(), life = .16 + h * .34, v = len / .3 * (1.2 - h * .4), w = .05 + h * .3, back = (1 - k) * dt;
      Vector3 o = q.p.Lerp(p, (float)k), t = q.d.Lerp(d, (float)k);
      double X = (t.X + (R() - .5) * w) * v, Y = (drop + (R() - .5) * w * .8) * v, Z = (t.Z + (R() - .5) * w) * v;
      if (back > life * .8) continue;
      if (h < .2) A.Add(o.X + X * back, o.Y + Y * back, o.Z + Z * back, X, Y, Z, life * .8, .1 * size, .45 * size, 1, .75, .35, .9, 0, 1, FLAME, 0, Atan2(-X, -Z * .7));
      else A.Add(o.X + X * back, o.Y + Y * back, o.Z + Z * back, X, Y, Z, life, .16 * size, (.7 + h * 1.15) * size, 1, .5 - h * .2, .1, .85, -7 * h, 2.2, FIRE);
    }
    return len;
  }

  // The atomic bomb: out of the silo, out of sight, and down on the mark. The mark is visible to everybody, fog or not
  void DrawNukes(double dt) {
    double T = time;
    foreach (Nuke n in sim.nukes) {
      double a = (sim.tick + alpha - n.t0) * Rules.Dt, left = (n.at - sim.tick - alpha) * Rules.Dt, g = GroundY(n.x, n.y), g0 = GroundY(n.x0, n.y0), p = .5 + .5 * Sin(T * (left < 3 ? 16 : 7));
      Ring(n.x, g, n.y, n.r, p > .5 ? 0xff3a20 : 0x7a1408);
      Ring(n.x, g, n.y, n.r * Max(.02, left / Data.Abilities["sunfall"].t), 0xffb040);
      for (int i = 0; i < 3; i++) Ring(n.x + Cos(T + i * 2.094) * n.r * .5, g, n.y + Sin(T + i * 2.094) * n.r * .5, .35, 0xff3a20);
      Batch b = Get("r_nuke");
      Rgb c = TeamCol(n.pl);
      if (a < 5) {
        double y = g0 + .35 + 1.5 * Pow(Max(0, a - .7), 2.7), k = Min(1, a / .7);
        if (y < g0 + 70 && Lit(n.x0, n.y0)) {
          Put(b, Solve(b, n.x0 + (R() - .5) * .03 * k, y, n.y0, a * .4, 1, nukeU), c);
          Beam(n.x0, y, n.y0, n.x0, y - (1.6 + R() * .5) * k, n.y0, .34, new(1, .55, .2), .03, 2, RAY);
          pAdd.Add(n.x0, y - .1, n.y0, 0, -4, 0, .1, 2.4 * k, 1.4, 1, .62, .28, .9);
          for (int i = 0; i < 4; i++) pSmoke.Add(n.x0 + (R() - .5) * .3, Max(g0 + .3, y - .4 - R() * 1.2), n.y0 + (R() - .5) * .3, (R() - .5) * 2, y - g0 > 2 ? -5 : .4, (R() - .5) * 2, .4,
            .5, 1.5, 1, .45, .12, 1, 0, 1.5, FIRE);
          for (int i = 0; i < 3; i++) {
            double w = R() * 6.28, v = a < 2 ? 3 + R() * 3 : .6;
            pSmoke.Add(n.x0, Max(g0 + .3, y - 1), n.y0, Cos(w) * v, .5, Sin(w) * v, 2 + R() * 1.4, .7, 2.8, .5, .47, .44, .55, 0, 1.4);
          }
          if (a < 2.5) { Glow(n.x0, n.y0, 8, new(1, .5, .18), .5, .08); ShakeAt(n.x0, n.y0, .22 * k); }
        }
      }
      if (left >= 1.5) continue;
      double h = g + left * 42, x = n.x - left * 7;
      Put(b, Solve(b, x, h + 2.2, n.y, 0, 1.25, nukeU, PI, .16), c, 999, .1);
      Beam(x, h + 2, n.y, x - 1.1, h + 9, n.y, .3, new(1, .5, .18), .03, 1.6, TRACE);
      for (int i = 0; i < 3; i++) {
        double q = R() * 5;
        pSmoke.Add(x - q * .16, h + 2 + q, n.y, R() - .5, 2, R() - .5, .4, .5, 1.3, 1, .45, .12, 1, 0, .8, FIRE);
      }
      pSmoke.Add(x, h + 4, n.y, (R() - .5) * .4, .3, (R() - .5) * .4, 2.4, .6, 1.8, .4, .38, .36, .5);
    }
    foreach (Cloud m in mush) Mushroom(m, dt);
    mush.RemoveAll(m => m.t >= m.d);
    white = Max(0, white - dt * (white > .5 ? 2.6 : .7));
    env.TonemapExposure = (float)(1.25 * (1 + Pow(white, 1.6) * 5));
  }
  // The cloud: a stem that sucks up the ground, and a cap that rolls outwards
  void Mushroom(Cloud m, double dt) {
    m.t += dt;
    double k = m.t / m.d, h = 1.5 + 9 * (1 - Pow(1 - Min(1, k * 1.6), 2.4)), n = Ceiling(dt * 170 * Max(0, 1 - k * 1.15)), hot = Max(0, 1 - m.t / 3.4), cap = 1.6 + 4.6 * Pow(Min(1, k * 1.8), .65);
    for (int i = 0; i < n; i++) {
      double a = R() * 6.28, C = Cos(a), S = Sin(a), c = .022 + R() * .035;
      if (i % 3 == 0) {
        double y = R() * h * .9, w = .9 + 1.4 * Pow(1 - y / h, 3) + R() * .5, e = hot * (1 - y / h) * .5;
        pSmoke.Add(m.x + C * w, m.g + y, m.y + S * w, -C * .5, 2.8, -S * .5, 1.3 + R(), 1.6, 2.8, c * 1.3 + e * .5, c + e * .17, c * .8 + e * .03, .85, 0, .5);
      } else {
        double w = cap * (.5 + R() * .5), o = w / cap - .5, e = hot * (1 - o) * .8 * R();
        pSmoke.Add(m.x + C * w, m.g + h + (R() - .35) * 2, m.y + S * w, C * 1.5, .7 - o * 4, S * 1.5, 1.6 + R() * 1.5, 2.4, 4.6, c * 1.4 + e * .75, c + e * .24, c * .75 + e * .04, .88, 0, .6);
      }
      if (hot > .06 && i % 2 != 0) {
        double w = cap * .85 * R();
        pSmoke.Add(m.x + C * w, m.g + h + R() * 1.6 - .3, m.y + S * w, C * 1.4, 1.6 - w * .5, S * 1.4, .7 + hot * .5, 1.6, 3.4 + 1.4 * hot, 1, .36 + hot * .2, .07, .4 + hot * .6, 0, .8, FIRE);
      }
    }
    if (hot > 0) Glow(m.x, m.y, 13 * hot + 3, new(1, .4, .1), .6 * hot, .1, h);
    if (hot > .3 && R() < dt * 9)
      Bolt(m.x + (R() - .5) * cap, m.g + h, m.y + (R() - .5) * cap, m.x + (R() - .5) * cap * 1.6, m.g + h * .4, m.y + (R() - .5) * cap, new(1, .7, .5), .2, 1.4, .25);
  }

  // From orbit: a pod on a tail of fire, or a ship that sinks through the clouds
  void DrawDrops() {
    foreach (Drop d in sim.drops) {
      if (!Near(d.x, d.y, 9)) continue;
      Def D = Data.All[d.def];
      if (D.kit == 0) { DrawDrop(d, D, d.x, d.y, D.r, 0); continue; }
      for (int i = 0; i < Pieces; i++) { // one box for every piece, and not all at the same moment
        double a = d.ang + i * Tau / Pieces;
        DrawDrop(d, D, d.x + Cos(a) * Ring6, d.y + Sin(a) * Ring6, Small, (i * 5 % 6) * .035);
      }
    }
  }
  // What comes in pieces stands in a ring, see src/models/inquisitor.js
  const int Pieces = 6;
  /// <summary>Radius of somebody who would fit into such a small box.</summary>
  const double Small = -.55;
  const double Ring6 = 2.2;
  void DrawDrop(Drop d, Def D, double X, double Z, double size, double late) {
    double g = GroundY(X, Z), k = Max(0, (d.at - sim.tick - alpha) / 40 + late * Min(1, (d.at - sim.tick) / 10)),
      // a pod falls, brakes on its jets, and touches the ground at a walking pace
      fall = k * k * (.25 + .75 * k), y = D.air ? Max(Rules.Level, g) + 3 + k * k * 22 : g + fall * 34, x = X - (D.air ? 0 : fall * 5);
    Batch b = Get(D.air ? d.def : "e_pod");
    Ring(X, g, Z, Max(.5, size + .5) + k * 1.2, 0x7ccfff);
    Put(b, Solve(b, x, y, Z, d.ang, D.air ? b.M.Size : PodSize(size), new Pose { t = time }, 0, D.air ? 0 : fall * .5), TeamCol(d.pl), 999, k > .62 && !D.air ? (k - .62) * .5 : 0);
    if (D.air) {
      Beam(X, y - .3, Z, X, g + .1, Z, size * .5, new(.3, .66, 1), .03, .4, FLOW);
      pAdd.Add(X, y - .6, Z, 0, -4, 0, .3, size * 1.5, .3, .35, .7, 1, .35);
      return;
    }
    if (k > .62) { // still glowing from the way down
      double h = (k - .62) * 2.6;
      pAdd.Add(x, y - .2, Z, 0, 0, 0, .1, 1.3, .8, 1, .62, .28, h);
      Beam(x, y, Z, x - .55 * h, y + 3.4 * h, Z, .14, new(1, .5, .2), .03, 1.3 * h, TRACE);
      return;
    }
    // four small jets, and dust that drifts away
    double j = Min(1, (.66 - k) * 5) * (.55 + .45 * Min(1, k * 6)), l = (1 + R() * .3) * j * (.8 + k * 2), w = .3 * PodSize(size), near = 1 - Min(1, (y - g) / 3);
    foreach (int a in Both) foreach (int c in Both) Beam(x + a * w, y + .25, Z + c * w, x + a * w * 1.3, Max(g, y + .15 - l), Z + c * w * 1.3, .09, new(.45, .75, 1), .03, 1.5, RAY);
    if (near > 0) {
      Glow(x, Z, 2.6, new(.4, .7, 1), .5 * near, .04);
      for (int i = 0; i < 2; i++) if (R() < .5 * near) {
        double a = R() * 6.28, v = 1.6 + R() * 1.4;
        pSmoke.Add(x + Cos(a) * .4, g + .1, Z + Sin(a) * .4, Cos(a) * v, .25, Sin(a) * v, 1 + R() * .5, .25, 1.1, .45, .41, .37, .32, 0, 1.4);
      }
    }
    if (R() < .4) pSmoke.Add(x, y + .9, Z, (R() - .5) * .4, .5, (R() - .5) * .4, 1.2, .16, .8, .62, .64, .68, .22);
  }
  static double PodSize(double r) => .92 + r * .42;
  /// <summary>A pod that stands on the ground, t: seconds since it came down. id: who came in it.</summary>
  sealed class Capsule { public double x, z, g, r, ang, t; public int pl, id; public bool thud; }
  readonly List<Capsule> pods = [];
  readonly Pose podU = new();
  // It sinks into its legs, the walls fold down and the one inside walks out. When nobody is left in there it closes, and its jets carry it back to the fleet
  void DrawPods(double dt) {
    const double Open = .22, Down = 1.15, Close = 3.4, Shut = 4.3, Off = 4.5, Gone = 7.2;
    Batch b = Get("e_pod");
    pods.RemoveAll(p => p.t > Gone || sim.occ[sim.Ci(p.x, p.z)] != 0); // or somebody has built a house there
    foreach (Capsule p in pods) {
      p.t += dt;
      // it waits until everybody is out of the way
      if (p.t > Close && p.t < Close + .3 && sim.Near(p.x, p.z, 1.5 * PodSize(p.r), e => e.Unit && !e.def.air).Count > 0) p.t = Close - .2;
      if (!Near(p.x, p.z, 9) || !Lit(p.x, p.z)) continue;
      double t = p.t, sc = PodSize(p.r), up = Max(0, t - Off), rise = up * up * (2.2 + up * 2.4), sag = t < Off ? -.09 * sc * Exp(-t * 3.2) * Cos(t * 11) : 0;
      podU.t = time;
      podU.open = t < Close ? Min(1, Max(0, t - Open) / (Down - Open)) : 1 - Min(1, (t - Close) / (Shut - Close));
      podU.open += t > Down && t < Down + .3 ? Sin((t - Down) / .3 * PI) * -.05 : 0; // the walls bounce once
      double y = p.g + sag + rise, drift = up * up * .5;
      Put(b, Solve(b, p.x + drift * .6, y, p.z - drift, p.ang, sc, podU, 0, Min(.16, up * .1), 0), TeamCol(p.pl), 999, Max(0, .18 - t * .5));
      if (t > Open && t < Down) { // air hisses out along the edges, and the light from inside falls on the ground
        Glow(p.x, p.z, 2.6 * sc, BLUE, .3 * (1 - podU.open * .5), .05);
        for (int i = 0; i < 2; i++) if (R() < dt * 26) {
          double a = p.ang + .785 + (int)(R() * 4) * 1.571, v = 1.4 + R();
          pSmoke.Add(p.x + Cos(a) * .5 * sc, p.g + .3 + R() * 1.1, p.z + Sin(a) * .5 * sc, Cos(a) * v, .3, Sin(a) * v, .5 + R() * .3, .1, .7, .78, .84, .9, .34, 0, 2.4);
        }
      }
      if (t >= Down && !p.thud) { // and down they are
        p.thud = true;
        onWork?.Invoke("unfold", p.x, p.z);
        for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
          double a = p.ang + i * 1.571 + (R() - .5) * .7, v = 1 + R();
          pSmoke.Add(p.x + Cos(a) * 1.7 * sc, p.g + .1, p.z + Sin(a) * 1.7 * sc, Cos(a) * v, .25, Sin(a) * v, .7 + R() * .4, .14, .7, .38, .32, .26, .36, 0, 2);
        }
      }
      if (t < Off - .25) continue;
      double push = Min(1, (t - Off + .25) * 3), l = (1.1 + R() * .4) * push * (1 + Min(1.5, up)), near = Max(0, 1 - rise / 4);
      for (int i = 0; i < 4; i++) {
        double a = -p.ang + i * 1.571, X = p.x + drift * .6 + Cos(a) * .3 * sc, Z = p.z - drift + Sin(a) * .3 * sc;
        Beam(X, y + .1, Z, X, Max(p.g, y - l), Z, .09 * sc, new(.45, .75, 1), .03, 1.5, RAY);
        if (near <= 0 || R() > .5 * near) continue;
        double v = 2 + R() * 2;
        pSmoke.Add(X, p.g + .12, Z, Cos(a) * v, .3, Sin(a) * v, 1 + R() * .5, .25, 1.3, .45, .41, .37, .34, 0, 1.4);
      }
      if (near > 0) Glow(p.x, p.z, 2.8, new(.4, .7, 1), .5 * near * push, .04);
    }
  }
  // Still behind the walls of its pod?
  bool Inside(Entity e, double x, double z) => pods.Count > 0 && pods.Exists(p => p.id == e.id && p.t < .42 && Hyp(p.x - x, p.z - z) < .9);
  void DrawSlugs() { // Swarm Slugs on their way down
    double Fall(Slug s) => (sim.tick + alpha - s.t) * Rules.Dt / 1.5;
    slugs.RemoveAll(s => Fall(s) >= 1);
    foreach (Slug s in slugs) if (Lit(s.x, s.z)) Kit(s.pl, 0, s.x, GroundY(s.x, s.z), s.z, Fall(s), 2, 0);
  }

  // ---------- outposts ----------
  static readonly Rgb nobody = new(.36, .34, .31);
  void DrawPost(Entity e, State st, double x, double g, double z, double dt) {
    if (!Shows(e) || !Near(x, z)) return;
    bool held = e.own >= 0;
    Batch b = Get(e.def.id);
    Model M = b.M;
    // nobody there: it sleeps, only the wind moves it
    st.wk += ((held ? 1 : 0) - st.wk) * Min(1, dt * 1.4);
    st.t = (st.t != 0 ? st.t : st.seed * 20) + dt * (.03 + .97 * st.wk);
    if (st.born >= 0) { st.born = -1; st.tw = st.seed * 6; }
    double ta = (double.IsNaN(e.yaw) ? st.seed * 6 : e.yaw) - st.tw;
    st.tw += Atan2(Sin(ta), Cos(ta)) * Min(1, dt * 12);
    if (e.sel) Ring(x, g, z, 1.7, 0xffd84a);
    Mat[] mats = Solve(b, x, g, z, 0, M.sc > 0 ? M.sc : 1, new Pose { t = st.t, a = (sim.tick + alpha - e.shotAt) * Rules.Dt, wk = st.wk, tw = st.tw });
    Put(b, mats, held ? TeamCol(e.own) : nobody, 999, st.fl, .45 * (1 - st.wk), st.seed);
    st.fl = Max(0, st.fl - dt);
    if (!Lit(x, z) || !held) return;
    Signs(M, mats, st, dt, st.wk);
    if (R() < dt * 5 * st.wk) foreach (double[] s in M.smoke) pSmoke.Add(x + s[0], g + s[1], z + s[2], .3, 1.2, .1, 2, s[3], s[3] * 5, .13, .12, .115, .45);
  }
  // Somebody has taken it, or it is nobody's again
  void Flagged(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    Rgb c = e.own < 0 ? new(.6, .55, .48) : TeamCol(e.own);
    if (StateOf(e.id) is State st) st.fl = e.own < 0 ? 0 : .6;
    Wave(e.x, g, e.y, Post.R * 1.15, c, .7, 1);
    Glow(e.x, e.y, 5, c, .6, .7);
    if (e.own < 0) { Smoke(e.x, g + .4, e.y, .8, 4, new(.1, .09, .08)); return; }
    for (int i = 0; i < 26; i++) {
      double a = i / 26.0 * 6.283;
      pAdd.Add(e.x + Cos(a) * 1.5, g + .3, e.y + Sin(a) * 1.5, 0, 2.2 + R() * 2.4, 0, .9 + R() * .5, .12, .02, c.r * 1.6 + .1, c.g * 1.6 + .1, c.b * 1.6 + .1, 1);
    }
    Spark(e.x, g + (Who(e.id)?.def.size ?? 2) * .8, e.y, 14, new(1, .8, .45), 3.4, .12);
  }

  // ---------- super units ----------
  readonly Pose calm = new() { t = 0 };
  static double Ease(double k) => k * k * (3 - 2 * k);
  // Survivors and Robots mount it part by part, the Deep One surfaces, the cruiser is light first
  void Assemble(Entity e, Job j, double x, double g, double z, double dt) {
    if (j.u == null) return;
    Def d = Data.All[j.u];
    double T = time, k = Min(1, j.t / j.T);
    Batch b = Get(d.id);
    double sc = b.M.Size;
    Rgb team = TeamCol(e.pl);
    char f = d.F;
    bool lit = Lit(x, z);
    calm.t = f == 'm' ? T : .4;
    if (d.id == "m_drake") { // in a drop of sap between the roots, no larger than the hollow lets it
      double up = Ease(k), q = sc * (.16 + .36 * up), beat = Max(0, Sin(T * 3.2));
      z += 1.1; // in front of the trunk, where everybody can see it
      Put(b, Solve(b, x, g + 1.15 - up * .55 + Sin(T * 1.3) * .05, z, .9 + Sin(T * .3) * .3, q, calm), team, 999, beat * .16 * (1 - k * .5));
      if (!lit) return;
      Bubble(x, g + .35, z, .9 + up * 1.15, new(1, .74, .3), .1, .1 + beat * .05);
      if (R() < dt * (8 + k * 14)) { // life comes down from the right, death from the left
        int s = R() < .5 ? 1 : -1;
        double a = (R() - .5) * 2.2 + (s > 0 ? 0 : PI), X = x + Cos(a) * 2.1, Z = z + Sin(a) * 2.1;
        pAdd.Add(X, g + 1 + R() * 2, Z, (x - X) * .9, -.3, (z - Z) * .9, 1, .13, .04, s > 0 ? new(.55, 1, .35) : new(1, .16, .08), 1);
      }
      if (R() < dt * .9) Wave(x, g + .1, z, 2.6, new(.6, 1, .35), .9, .5);
      return;
    }
    if (f == 'm') {
      double up = Ease(k), Y = g - (1 - up) * b.M.h * sc * .92 + Sin(T * 1.3) * .06;
      Put(b, Solve(b, x, Y, z, 1.2 + Sin(T * .4) * .12, sc * (.55 + .45 * up), calm), team, 999, Max(0, Sin(T * 3.2)) * .12 * (1 - k));
      if (!lit) return;
      if (R() < dt * (5 + k * 9)) {
        double a = R() * 6.28, r = .5 + R() * 1.4;
        pSmoke.Add(x + Cos(a) * r, g + .36, z + Sin(a) * r, 0, .5, 0, .5, .06, .22 + R() * .2, .05, .07, .03, 1, 0, 0, GOO);
        if (R() < .4) Goo(x + Cos(a) * r, g + .4, z + Sin(a) * r, 3, 2.4, null, .1);
      }
      if (R() < dt * 1.1) Wave(x, g + .3, z, 2.2, GREEN, .9, .5);
      if (R() < dt * 4) pSmoke.Add(x + (R() - .5) * 3, g + .5, z + (R() - .5) * 3, .1, .5, 0, 2.2, .6, 2, .1, .16, .05, .35);
      return;
    }
    double y = g + (f == 'e' ? 1.7 + Sin(T * .8) * .08 : f == 'r' ? .32 : .12), yaw = f == 'e' ? .785 : f == 'r' ? .8 : 0;
    if (f == 'e') {
      double h = b.M.h * sc, cut = y - h * .5 + h * 1.45 * k;
      Put(b, Solve(b, x, y, z, yaw, sc, calm), team, cut, Max(0, 1 - (1 - k) * 40) * .6);
      if (k < 1) Put(b, Solve(b, x, y, z, yaw, sc * (1 + Sin(T * 31) * .0015), calm), new(.25, .62, 1), 999, 0, 6);
      if (lit) for (int i = 0; i < 4; i++) if (R() < dt * 9) { // the drones weld along the edge of what is already there
        double a = T * (i % 2 != 0 ? -.6 : .5) + i * 1.57, r = d.r * (.25 + R() * .7), q = R() * 6.28, X = x + Cos(q) * r, Z = z + Sin(q) * r * .7;
        Beam(x + Cos(a) * 1.9, y + .8, z - Sin(a) * 1.9, X, cut, Z, .03, SKY, .09, 1.6);
        pAdd.Add(X, cut, Z, 0, 0, 0, .1, .55, .3, .6, .85, 1, 1, 0, 0, STAR);
        if (R() < .4) Spark(X, cut, Z, 3, new(.6, .85, 1), 2, .07);
      }
      return;
    }
    Mat[] mats = Solve(b, x, y, z, yaw, sc, calm);
    int n = mats.Length;
    double at = k * (n + .15);
    for (int i = 0; i < n; i++) {
      double q = Min(1, at - i);
      ref Mat m = ref mats[i];
      if (q <= .02) { m.a = m.b = m.c = m.d = m.e = m.f = m.g = m.h = m.i = 0; continue; }
      if (q >= 1) continue;
      double w = 1 - Ease(Min(1, q * 1.25)), a = i * 2.4, ox = m.x, oy = m.y, oz = m.z; // the last bit of the time it only gets screwed on
      if (w > 0) {
        double mx = f == 's' ? Sin(T * 1.4 + i) * w * .5 : Cos(a) * w * 2.6, my = w * (f == 's' ? 4.6 - (oy - y) * .6 : 1.1), mz = f == 's' ? Cos(T * 1.1 + i) * w * .4 : Sin(a) * w * 2.6;
        m.x += (float)mx;
        m.y += (float)my;
        m.z += (float)mz;
        if (f == 's' && lit) foreach (int s in Both) // it hangs on the chain of the crane
          Beam(ox + mx + s * .3, oy + my + .2, oz + mz, ox + mx, g + 5.1, oz + mz, .025, new(.28, .25, .22), .03, .5, TRACE);
        if (f == 'r' && lit && R() < dt * 30) Beam(x + Cos(a) * 2.2, g + 2.6, z + Sin(a) * 2.2, m.x, m.y, m.z, .03, SIGNAL, .06, 1.4);
      } else if (lit && R() < dt * 16) {
        double X = ox + (R() - .5) * .9, Y = oy + (R() - .4) * .7, Z = oz + (R() - .5) * .9;
        Spark(X, Y, Z, 5, f == 's' ? EMBER : new(1, .45, .25), 3, .08);
        pAdd.Add(X, Y, Z, 0, 0, 0, .09, .9, .5, f == 's' ? new(.75, .85, 1) : new(1, .4, .3), 1, 0, 0, STAR);
      }
    }
    Put(b, mats, team);
    if (f == 'r') Put(b, Solve(b, x, y, z, yaw, sc, calm), new(1, .12, .06), 999, 0, 6);
  }
  static readonly int[] Both = [-1, 1];
}
