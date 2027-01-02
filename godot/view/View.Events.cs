using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>What every event of the simulation looks like.</summary>
public sealed partial class View {
  // Weight of a shot for the one who fires it: positive pushes back, negative lunges forward
  static readonly Dictionary<string, double> Kick = new() {
    ["mg"] = .6, ["thorn"] = 1, ["resin"] = 2.6, ["broadside"] = .25, ["cannon"] = 2.4, ["shell"] = 3, ["harpoon"] = 2.6, ["acid"] = 1, ["glob"] = 2.6, ["laser"] = .35, ["rocket"] = 1.6, ["torpedo"] = 3, ["plasma"] = 1.2,
    ["rail"] = 2.6, ["ebeam"] = .3, ["nova"] = 1.6, ["beam"] = .2, ["claw"] = -1.6, ["bite"] = -1.6, ["blade"] = -2.2, ["fist"] = -1.2, ["prism"] = .4, ["coconut"] = .5, ["melee"] = -1, ["smash"] = -2.8, ["lash"] = -1.2,
    ["scatter"] = 2.6, ["sniper"] = 2.4, ["sting"] = .7, ["missile"] = 2.2, ["gatling"] = .35, ["slug"] = .8, ["pulse"] = .15, ["arc"] = .5, ["cryo"] = .2,
  };
  /// <summary>Something has happened in the simulation.</summary>
  public void Event(Ev e) {
    switch (e.t) {
      case "shot": if (!Loaded(e)) OnShot(e); break;
      case "hit": OnHit(e); break;
      case "arc": OnArc(e); break;
      case "charge": OnCharge(e); break;
      case "blast": OnBlast(e); break;
      case "feed": OnFeed(e); break;
      case "eat": OnEat(e); break;
      case "bulk": OnBulk(e); break;
      case "land": OnLand(e); break;
      case "slam": OnSlam(e); break;
      case "beam": OnBeam(e); break;
      case "headless": OnHeadless(e); break;
      case "sprout": OnSprout(e); break;
      case "jump": OnJump(e); break;
      case "tame": OnTame(e); break;
      case "mind": OnMind(e); break;
      case "fixed": OnFixed(e); break;
      case "cast": OnCast(e); break;
      case "heal": OnHeal(e); break;
      case "spawn": OnSpawn(e); break;
      case "impact": OnImpact(e); break;
      case "touch": OnTouch(e); break;
      case "snap": OnSnap(e); break;
      case "sunfall": OnSunfall(e); break;
      case "rod": OnRod(e); break;
      case "dawn": OnDawn(e); break;
      case "unite": OnUnite(e); break;
      case "trained": OnTrained(e); break;
      case "built": OnBuilt(e); break;
      case "die": Die(e); break;
      case "hurt": Struck(e); if (e.parry) Parried(e); break;
      case "join": OnJoin(e); break;
      case "enter" or "exit":
        states.Remove(e.id);
        if (Lit(e.x, e.y)) Dust(e.x, GroundY(e.x, e.y), e.y, .6);
        break;
      case "tier": Risen(e); break;
      case "post": Flagged(e); break;
    }
  }
  /// <summary>A place the player has clicked on.</summary>
  public void Mark(double x, double y, int c) {
    Rgb color = Rgb.Hex(c);
    marks.Add(new Blip { x = x, y = y, c = color });
    Wave(x, GroundY(x, y), y, 1.2, color, .38, .68);
  }
  // gun: the barrel it leaves, if we can see it
  void OnShot(Ev e, Aiming? gun = null) {
    Sim s = sim;
    if (!Lit(e.x, e.y) && !Lit(e.tx, e.ty)) return;
    var u = Who(e.id);
    var to = Who(e.to);
    Model? M = u != null ? Model.Get(u.def.id) : null;
    State? st = StateOf(e.id);
    double a = Atan2(e.ty - e.y, e.tx - e.x);
    double k = Or(u?.scale, 1);
    double[] mz = e.mz != null ? Array.ConvertAll(e.mz, n => n * (M?.grow ?? 1)) : (u?.sieged == true ? M?.siegeMuzzle : null) ?? M?.muzzle ?? [.4, (M?.h ?? 1) * .6, 0];
    double side = M?.side > 0 ? (R() < .5 ? -1 : 1) : 1;
    double ox = mz[0] * k * (M?.side == 2 ? R() * 2 - .8 : 1);
    double oz = mz[2] * side * k;
    double x = e.x + ox * Cos(a) - oz * Sin(a);
    double z = e.y + ox * Sin(a) + oz * Cos(a);
    double y = (st?.y ?? GroundY(e.x, e.y)) + mz[1] * k;
    double tr = Or(to?.r, .4);
    State? ts2 = StateOf(e.to);
    double Y = (ts2?.y ?? GroundY(e.tx, e.ty)) + (to != null ? Model.Get(to.def.id).h * .45 : .5);
    if (gun != null) {
      (x, y, z) = (gun.tip.X, gun.tip.Y, gun.tip.Z);
      a = Hyp(gun.dir.X, gun.dir.Z) > .2 ? Atan2(gun.dir.Z, gun.dir.X) : Atan2(e.ty - z, e.tx - x);
    }
    Func<double> j = () => (R() - .5) * tr;
    double X = e.tx + j();
    double Z = e.ty + j();
    if (st != null && Kick.TryGetValue(e.fx!, out double kick)) Shove(st, -Cos(a), -Sin(a), kick * (e.mz != null ? .15 : e.fx == "mg" || u?.def.air == true ? .6 : 1));
    switch (e.fx) {
      case "broadside":
        Flash(x, y, z, .55, EMBER, .05);
        Beam(x, y, z, X, Y, Z, .045, new Rgb(1, .66, .28), .08, 2.2, TRACE);
        Spark(X, Y, Z, 4, new Rgb(1, .7, .3), 2.8, .1);
        pSmoke.Add(X, Y, Z, 0, .4, 0, .4, .1, .45, .3, .26, .22, .4);
        // the empty case
        if (R() < .5) {
          pSmoke.Add(x - Cos(a) * .3, y, z - Sin(a) * .3, -Sin(a) * (1 + R()), 1.6 + R(), Cos(a) * (1 + R()), .6, .05, .05, .8, .55, .2, 1, 12, .3);
        }
        pSmoke.Add(x, y, z, R() - .5, .3, R() - .5, .9, .2, .9, .3, .28, .26, .4);
        break;
      case "thorn" or "bees" or "dust" or "resin" or "sting" or "bird": Hurled(e.fx, x, y, z, a); break;
      case "mg" or "scatter" or "gatling" or "slug" or "pulse" or "arc" or "cryo" or "sniper": Volley(e.fx, x, y, z, X, Y, Z, a); break;
      // see flamer()
      case "flame":
        if (e.mz != null) {
          double l = Or(Hyp(e.tx - x, e.ty - z), 1);
          double cx = (e.tx - x) / l;
          double cz = (e.ty - z) / l;
          for (int i = 0; i < 20; i++) {
            double q = R();
            double v = (l + 1) / .3 * (1.1 - q * .4);
            pSmoke.Add(x + cx * q * .5, y, z + cz * q * .5, cx * v + (R() - .5) * v * .16, (Y - y) / .35 + R() - .5, cz * v + (R() - .5) * v * .16,
              .22 + q * .28, .2, 1.2, 1, .5 - q * .2, .1, .9, -4, 2, FIRE);
          }
          Glow(x + cx * l * .7, z + cz * l * .7, 3, new Rgb(1, .36, .08), .4, .25);
          Lick(e.tx, GroundY(e.tx, e.ty) + .1, e.ty, .9);
          break;
        }
        if (st != null) {
          double l = Max(1.4, Hyp(e.tx - x, e.ty - z) + tr * .4);
          st.jl = l;
          st.jy = Max(-.6, Min(.3, (Y - y) / l));
        }
        break;
      case "cannon":
      case "shell": {
        double b = e.fx == "shell" ? 1.6 : 1;
        double C = Cos(a);
        double N = Sin(a);
        Flash(x, y, z, 1.5 * b, new Rgb(1, .62, .26), .08);
        Fire(x + C * .3, y - .1, z + N * .3, .3 * b, 2, new Rgb(1, .5, .12));
        Glow(x, z, 3.4 * b, new Rgb(1, .48, .16), .5, .14);
        for (int i = 0; i < 5 * b; i++) {
          pSmoke.Add(x, y, z, C * (1 + R() * 2.4) + R() - .5, .4, N * (1 + R() * 2.4) + R() - .5, .9 + R() * .4, .2 * b, .9 * b, .35, .32, .3, .45,
            0, 1.6);
        }
        if (b > 1) {
          // the great gun: a tongue of fire, two jets of smoke out of the muzzle brake, and the ground jumps
          double G = GroundY(e.x, e.y);
          ShakeAt(x, z, .4);
          Shock(x, y, z, 4, .3, .45);
          Glow(x, z, 8, new Rgb(1, .45, .14), .75, .22, 2);
          Beam(x, y, z, x + C * 2.6, y + 1.1, z + N * 2.6, .3, new Rgb(1, .55, .2), .09, 1.8);
          for (int i = 0; i < 9; i++) {
            double v = 5 + R() * 11;
            pSmoke.Add(x, y, z, C * v + (R() - .5) * 2.4, v * .42 + (R() - .5) * 2, N * v + (R() - .5) * 2.4, .14 + R() * .16, .35, 1.1, 1, .5, .14,
              1, 0, 3, FIRE);
          }
          foreach (var q in new[] { -1, 1 }) {
            for (int i = 0; i < 6; i++) {
              double v = 2 + R() * 4;
              pSmoke.Add(x, y, z, -N * v * q + C * v * .3, .3 + R() * .5, C * v * q + N * v * .3, .8 + R() * .7, .35, 1.6, .42, .38, .34, .6, 0, 2.6);
            }
          }
          Smoke(x + C * .4, y, z + N * .4, 1, 5, new Rgb(.4, .36, .33), life: 1.6, up: .5);
          Dust(e.x, G, e.y, 2.3);
          Wave(e.x, G, e.y, 3.6, new Rgb(.55, .4, .25), .4, .8);
          Spark(x, y, z, 14, new Rgb(1, .7, .3), 6, .1);
        }
        break;
      }
      case "breath":
        if (u != null) Breathe(e.id, () => (X, Y, Z), 1.1);
        break;
      case "harpoon":
        pSmoke.Add(x, y, z, Cos(a), .4, Sin(a), .6, .3, .8, .6, .58, .55, .5);
        pAdd.Add(x, y, z, 0, 0, 0, .18, .2, 1, .9, .8, .6, .5, 0, 0, RING);
        break;
      case "fist": { // one, two, an uppercut; the fourth is a kick, see combo in the rules
        bool boot = e.size > 1;
        double w = boot ? 2.6 : 1.3;
        pAdd.Add(X, Y, Z, 0, 0, 0, .14, w * .5, w * 1.5, .55, .8, 1, .9, 0, 0, RING);
        pAdd.Add(X, Y, Z, 0, 0, 0, .09, w, w * .4, .8, .92, 1, 1, 0, 0, STAR);
        if (boot) {
          pAdd.Add(X, Y - .2, Z, 0, 0, 0, .26, 2.4, 3.6, .45, .75, 1, .8, 0, 0, SLASH, 0, -a + 1.4);
          Shock(X, Y, Z, 2.4, .3, .5);
          Dust(e.x, GroundY(e.x, e.y), e.y, .9);
          ShakeAt(X, Z, .14);
        }
        Flash(X, Y, Z, w * .8, BLUE, .08);
        Spark(X, Y, Z, boot ? 16 : 7, new Rgb(.75, .9, 1), boot ? 6 : 4, .09);
        Glow(X, Z, w * 1.5, BLUE, .5, .14);
        break;
      }
      case "blade": { // a sickle of light through everybody in front of it
        bool across = u?.shots % 2 != 0;
        for (int i = 0; i < 3; i++) pAdd.Add(X, Y + .1 * i, Z, 0, 0, 0, .2 + i * .05, 2.2 + i * .3, 3.3, .3 + i * .2, .7 + i * .1, 1, .9 - i * .25, 0, 0, SLASH, 0, -a + (across ? 1.3 : .2) + (R() - .5) * .3);
        for (int i = 0; i < 9; i++) {
          double q = a + (i / 8.0 - .5) * 1.9, r = 1.9 + R() * .3;
          pAdd.Add(e.x + Cos(q) * r, y + (across ? 0 : (4 - i) * .12), e.y + Sin(q) * r, -Sin(q) * 3, 0, Cos(q) * 3, .22, .16, .03, .5, .82, 1, 1, 0, 0, STREAK);
        }
        Flash(X, Y, Z, 1.1, BLUE, .1);
        Glow(X, Z, 3, BLUE, .6, .25);
        Spark(X, Y, Z, 12, new Rgb(.7, .9, 1), 5, .1);
        ShakeAt(X, Z, .08);
        break;
      }
      case "bite":
      case "claw":
      case "melee": {
        // the cut itself, and what it hits
        bool org = to != null && Model.Get(to.def.id).org;
        double w = Max(.9, tr * 2.4);
        Rgb c0 = u?.def.F == 'm' ? new Rgb(.75, 1, .45) : u?.def.F == 'r' ? new Rgb(1, .35, .2) : new Rgb(1, .85, .6);
        pAdd.Add(X, Y, Z, 0, 0, 0, .16, w, w * 1.25, c0, .8, 0, 0, SLASH, 0, -a + (R() - .5) * 1.8);
        if (org) Goo(X, Y, Z, 3, 2, new Rgb(.3, .025, .035), .1);
        else Spark(X, Y, Z, 4, to?.def.F == 'e' ? new Rgb(.6, .85, 1) : EMBER, 2.4, .09);
        break;
      }
      case "saw": {
        bool org = to != null && Model.Get(to.def.id).org;
        double A = a + 1.57;
        for (int i = 0; i < 4; i++) {
          double v = 3 + R() * 3;
          if (org) pSmoke.Add(X, Y, Z, Cos(A) * v * .6, 1.5 + R() * 2, Sin(A) * v * .6, .5, .11, .05, .32, .03, .04, 1, 11, .3, GOO);
          else pAdd.Add(X, Y, Z, Cos(A) * v, 1 + R() * 2, Sin(A) * v, .4, .06, .02, 1, .75, .4, 1, 10, .8, STREAK);
        }
        break;
      }
      case "verdict": {
        // everything it has gathered, in one stroke
        double G = GroundY(e.tx, e.ty);
        Rgb C = new Rgb(1, .09, .04);
        double n = Max(1, e.size); // spires that stand together
        Beam(x, y, z, X, Y, Z, .07 + n * .08, C, .6, 1.5);
        Beam(x, y, z, X, Y, Z, .02 + n * .03, new Rgb(1, .62, .5), .42, 3);
        for (int i = 0; i < 2; i++) Bolt(x, y, z, X, Y, Z, new Rgb(1, .16, .08), .22 + i * .12, 1.2, .16);
        Flash(x, y, z, 2.8, C, .16);
        pAdd.Add(x, y, z, 0, 0, 0, .35, .3, 2.6, C, .8, 0, 0, RING);
        Glow(e.x, e.y, 5, C, .5, .4);
        Glow(X, Z, 4.5, new Rgb(1, .25, .08), .55, .6, 2);
        Boom(X, G + .2, Z, 1.25, Fx.r);
        Wave(X, G, Z, 3, new Rgb(1, .4, .2), .4, 1.1);
        Spark(X, Y, Z, 18, new Rgb(1, .5, .25), 5.5, .1);
        Smoke(X, G + .3, Z, .8, 5, new Rgb(.12, .1, .1), life: 1.8, up: 1.1);
        Burnt(e.tx, e.ty, 1.2);
        ShakeAt(X, Z, .3);
        break;
      }
      case "laser":
        // a needle, gone at once
        Beam(x, y, z, X, Y, Z, .017, RED, .1, 2.4);
        Flash(x, y, z, .3, new Rgb(1, .2, .1), .05);
        pAdd.Add(X, Y, Z, 0, 0, 0, .14, .45, .2, 1, .3, .12, 1);
        Glow(X, Z, 1, RED, .4, .12);
        Spark(X, Y, Z, 4, new Rgb(1, .45, .2), 2.6, .06);
        pSmoke.Add(X, Y, Z, 0, .8, 0, .5, .06, .35, .12, .1, .1, .45);
        break;
      case "plasma":
        Flash(x, y, z, .5, BLUE, .07);
        pAdd.Add(x, y, z, 0, 0, 0, .14, .2, .6, BLUE, .6, 0, 0, RING);
        Glow(x, z, 1.5, BLUE, .35, .12);
        break;
      case "rail": {
        // a needle of light, rings of air around it, and a spiral that slowly fades
        Beam(x, y, z, X, Y, Z, .024, new Rgb(.14, .42, 1), .45, 2.3);
        Beam(x, y, z, X, Y, Z, .08, new Rgb(.08, .28, 1), .3, .45, FLOW);
        double l = Hyp(X - x, Y - y, Z - z);
        double n = Min(26, Round(l * 3));
        double C = -Sin(a);
        double N = Cos(a);
        for (int i = 1; i < n; i++) {
          double q = i / n;
          double w = q * l * 2.4;
          double q1 = Cos(w) * .11;
          pAdd.Add(x + (X - x) * q + C * q1, y + (Y - y) * q + Sin(w) * .11, z + (Z - z) * q + N * q1, C * q1 * 1.5, Sin(w) * .25, N * q1 * 1.5,
            .35 + q * .3, .09, .03, .45, .75, 1, .8);
        }
        for (int i = 1; i < 4; i++) {
          pAdd.Add(x + (X - x) * i * .12, y + (Y - y) * i * .12, z + (Z - z) * i * .12, 0, 0, 0, .3, .2, 1.3 - i * .25, BLUE, .5, 0, 0, RING);
        }
        Flash(x, y, z, 1.3, BLUE, .1);
        Glow(x, z, 3.2, BLUE, .5, .16);
        Boom(X, Y - .2, Z, .55, Fx.e, new Rgb(.14, .15, .18));
        Crackle(X, Y, Z, .5, 2, BLUE);
        break;
      }
      case "prism": { // the more towers, the broader and the whiter
        double n = Max(1, e.size), h = (n - 1) / 3;
        Beam(x, y, z, X, Y, Z, .03 + n * .022, new Rgb(.35 + h * .5, .7 + h * .25, 1), .2 + h * .2, 2.6);
        Beam(x, y, z, X, Y, Z, .09 + n * .06, new Rgb(.12, .42, 1), .26 + h * .25, .9, FLOW);
        Flash(x, y, z, .6 + n * .3, BLUE, .09);
        Flash(X, Y, Z, .7 + n * .45, BLUE, .12);
        pAdd.Add(X, Y, Z, 0, 0, 0, .25, .3, 1.2 + n * .5, BLUE, .9, 0, 0, RING);
        Glow(X, Z, 2 + n, BLUE, .6, .3);
        Spark(X, Y, Z, 5 + n * 5, new Rgb(.6, .85, 1), 3 + n * .7, .09);
        if (n > 1) { Crackle(X, Y, Z, .4 + n * .2, (int)n, BLUE, .25); if (!e.tair) Burnt(e.tx, e.ty, .5 + n * .2); ShakeAt(X, Z, .05 * n); }
        break;
      }
      case "ebeam":
        Beam(x, y, z, X, Y, Z, .03, new Rgb(.12, .42, 1), .28, 2);
        pAdd.Add(X, Y, Z, 0, 0, 0, .22, .8, .3, BLUE, 1);
        Flash(X, Y, Z, .45, BLUE, .1);
        Glow(X, Z, 1.6, BLUE, .4, .2);
        Spark(X, Y, Z, 6, new Rgb(.6, .85, 1), 3, .09);
        break;
      case "nova": {
        double G = GroundY(e.tx, e.ty);
        Beam(x, y, z, X, Y, Z, .1, new Rgb(.08, .34, 1), .5, 2);
        for (int i = 0; i < 2; i++) Bolt(x, y, z, X, Y, Z, new Rgb(.2, .5, 1), .3 + i * .1, 1.1, .2);
        Flash(x, y, z, 2.6, BLUE, .14);
        Boom(X, Y - .3, Z, 1.8, Fx.e, new Rgb(.14, .15, .18));
        Bubble(X, G, Z, 3.2, BLUE, .5, 1.8);
        Wave(X, G, Z, 3.6, new Rgb(.4, .75, 1), .5, 1.1);
        Crackle(X, Y, Z, 1.4, 4, BLUE, .35);
        ShakeAt(X, Z, .5);
        if (!e.tair) Burnt(e.tx, e.ty, 1.7);
        break;
      }
      case "missile": { // everything behind the ramp is fire and dust for a moment
        double C = Cos(a), N = Sin(a), g = GroundY(e.x, e.y), bx = e.x - C * 1.1, bz = e.y - N * 1.1;
        Flash(bx, g + 1.2, bz, 4, new Rgb(1, .62, .26), .2);
        Glow(bx, bz, 8, new Rgb(1, .42, .14), .9, .9, 2);
        Fire(bx, g + .5, bz, .8, 8, new Rgb(1, .5, .14));
        for (int i = 0; i < 34; i++) {
          double q = a + PI + (R() - .5) * 2.4, v = 2 + R() * 6;
          pSmoke.Add(bx, g + .3 + R() * .5, bz, Cos(q) * v, .3 + R() * 1.1, Sin(q) * v, 1.6 + R() * 1.3, .5, 2.9, .5, .46, .42, .55, 0, 1.7);
        }
        Shock(bx, g + .5, bz, 4.5, .4, .5);
        ShakeAt(e.x, e.y, .4);
        break;
      }
      case "torpedo": { // the great rocket heaves itself off its rail
        double C = Cos(a), N = Sin(a);
        Flash(x - C * 1.6, y, z - N * 1.6, 2.6, new Rgb(1, .6, .25), .16);
        Glow(x, z, 7, new Rgb(1, .42, .14), .7, .6);
        Fire(x - C * 2, y - .1, z - N * 2, .6, 6, new Rgb(1, .5, .14));
        for (int i = 0; i < 26; i++) pSmoke.Add(x - C * 1.4, y, z - N * 1.4, -C * (2 + R() * 7) + (R() - .5) * 2, .2 + R() * .9, -N * (2 + R() * 7) + (R() - .5) * 2,
          1.4 + R(), .4, 2.6, .46, .43, .4, .55, 0, 1.6);
        ShakeAt(x, z, .3);
        break;
      }
      case "rocket": {
        double C = Cos(a);
        double N = Sin(a);
        Flash(x, y, z, 1, new Rgb(1, .6, .25), .09);
        Glow(x, z, 3.4, new Rgb(1, .42, .14), .5, .25);
        Fire(x - C * .4, y - .1, z - N * .4, .22, 2, new Rgb(1, .5, .14));
        for (int i = 0; i < 8; i++) {
          pSmoke.Add(x, y, z, -C * (1 + R() * 3.4) + R() - .5, .3 + R() * .6, -N * (1 + R() * 3.4) + R() - .5, .8 + R() * .6, .2, 1.2, .42, .4, .38,
            .45, 0, 2);
        }
        break;
      }
      case "glob":
      case "acid":
        Goo(x, y, z, e.mz != null ? 11 : 3, e.mz != null ? 3 : 1.6, null, e.mz != null ? .15 : .09, Cos(a) * (e.mz != null ? 3.4 : 1.6),
          Sin(a) * (e.mz != null ? 3.4 : 1.6));
        pAdd.Add(x, y, z, 0, .5, 0, .2, e.mz != null ? .9 : .5, .3, ACID, .7);
        break;
      case "lash": {
        double px = x;
        double py = y;
        double pz = z;
        for (int i = 1; i <= 7; i++) {
          double q = i / 7.0;
          double w = Sin(q * PI);
          double nx = x + (X - x) * q - Sin(a) * w * .5;
          double ny = y + (Y - y) * q + w * .9;
          double nz = z + (Z - z) * q + Cos(a) * w * .5;
          Beam(px, py, pz, nx, ny, nz, .1 * (1.25 - q), new Rgb(.42, .2, .5), .26, .9, ROPE);
          px = nx;
          py = ny;
          pz = nz;
        }
        Dust(e.tx, GroundY(e.tx, e.ty), e.ty, .7);
        pAdd.Add(X, Y, Z, 0, 0, 0, .18, 1.1, 1.5, .8, .55, 1, .9, 0, 0, SLASH, 0, -a);
        Goo(X, Y, Z, 4, 2.4, new Rgb(.4, .2, .5), .1);
        break;
      }
      case "mind":
        Psi(x, y, z, X, Y, Z, .05);
        pAdd.Add(X, Y, Z, 0, 0, 0, .35, .4, 1.7, .7, .35, 1, .9, 0, 0, RING);
        break;
      case "smash": {
        double G = GroundY(e.tx, e.ty);
        Dust(X, G, Z, 1.2);
        Chunks(X, G + .1, Z, 9, 4.4, new Rgb(.13, .1, .08), .17);
        Spark(X, Y, Z, 6, new Rgb(1, .8, .5), 3.4, .09);
        Wave(X, G, Z, 2.1, new Rgb(.5, .38, .26), .32, .9);
        pAdd.Add(X, Y, Z, 0, 0, 0, .14, 1.2, 1.6, 1, .85, .6, .8, 0, 0, STAR);
        Burnt(X, Z, .8);
        ShakeAt(X, Z, .26);
        break;
      }
      case "beam": {
        // thin as a wire at first, the longer it stays the hotter; only the Titan's is broad
        double h = Min(1, e.hot / 7);
        Rgb C = new Rgb(1, .03 + h * .26, .01 + h * .05);
        double w = u?.def.only == true && e.mz == null ? 1.9 : 1;
        Beam(x, y, z, e.tx, Y, e.ty, (.014 + h * .026) * w, C, .5, 1.6 + h * .9);
        Glow(e.tx, e.ty, 1 + h * 1.2 * w, C, .35 + h * .3, .3);
        pAdd.Add(e.tx, Y, e.ty, 0, 0, 0, .12, (.3 + h * .5) * w, (.4 + h * .5) * w, C, 1, 0, 0, STAR);
        pAdd.Add(e.tx, Y, e.ty, 0, 0, 0, .3, (.4 + h * .7) * w, .2, C, 1);
        pAdd.Add(x, y, z, 0, 0, 0, .3, (.35 + h * .25) * w, .2, C, 1);
        if (h > .4) {
          Spark(X, Y, Z, 3 + h * 5, C, 3, .1);
          pSmoke.Add(X, Y, Z, 0, 1, 0, .8, .15, .8, .1, .085, .08, .5);
        }
        break;
      }
    }
  }
  void OnHit(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y) + (e.air ? 3.4 : .5);
    if (e.fx == "torpedo") {
      Boom(e.x, g + .3, e.y, 1.6, new Rgb(1, .55, .2));
      Shock(e.x, g + .4, e.y, 5.5, .5, .6);
    }
    if (e.fx == "missile") {
      Boom(e.x, g + .3, e.y, 2.2, new Rgb(1, .5, .18));
      Shock(e.x, g + .4, e.y, 8, .6, .9);
      Fling(e.x, g, e.y, 9, 7, new Rgb(1, .5, .15));
      for (int i = 0; i < 6; i++) Burnt(e.x + Cos(i * 1.05) * 1.3, e.y + Sin(i * 1.05) * 1.3, 1.2);
    }
    if (e.fx is "shell" or "torpedo" or "missile") {
      // earth and fire go up, the pressure wave runs out, and a black crater stays
      double G = g - .5;
      Glow(e.x, e.y, 9, new Rgb(1, .4, .1), .35, .5, 2);
      Boom(e.x, G + .2, e.y, 2.3, Fx.s);
      Dust(e.x, G, e.y, 2.9);
      Wave(e.x, G, e.y, 4.8, new Rgb(1, .8, .5), .32, 1.2);
      ShakeAt(e.x, e.y, .6);
      Burnt(e.x, e.y, 1.9);
      Chunks(e.x, G + .2, e.y, 22, 7.5, new Rgb(.11, .085, .065), .26);
      for (int i = 0; i < 9; i++) {
        // a column of earth
        double a = R() * 6.28;
        double v = R() * 1.3;
        pSmoke.Add(e.x, G + .3, e.y, Cos(a) * v, 2.4 + i * .65, Sin(a) * v, 1.3 + R() * .9, .7, 2.5 - i * .08, .17, .14, .115, .75, 1.5, .9);
      }
    } else if (e.fx == "cannon") {
      Boom(e.x, g, e.y, .95, Fx.s);
      ShakeAt(e.x, e.y, .13);
      if (!e.air) {
        Chunks(e.x, g - .3, e.y, 6, 4.5, new Rgb(.12, .09, .07), .15);
        if (R() < .4) Burnt(e.x, e.y, .8);
      }
    } else if (e.fx == "harpoon") {
      Spark(e.x, g, e.y, 10, new Rgb(1, .8, .4), 4);
      Flash(e.x, g, e.y, .9, EMBER, .08);
      Chunks(e.x, g, e.y, 3, 3);
    } else if (e.fx == "rocket") {
      double G = g - .5;
      Boom(e.x, e.air ? g : G + .2, e.y, e.spl != 0 ? .95 : .7, Fx.s);
      ShakeAt(e.x, e.y, .1);
      if (!e.air && R() < .5) Burnt(e.x, e.y, .8);
    } else if (e.fx == "bomblet") {
      Boom(e.x, g - .3, e.y, .55, Fx.s);
      Chunks(e.x, g - .3, e.y, 3, 3.4, new Rgb(.12, .09, .07), .12);
      if (R() < .4) Burnt(e.x, e.y, .6);
    } else if (e.fx == "glob") {
      double G = g - .5;
      Wave(e.x, G, e.y, 2.8, ACID, .4, 1);
      Bubble(e.x, G, e.y, 1.9, ACID, .35, 1.2, .3, .6);
      ShakeAt(e.x, e.y, .2);
      Goo(e.x, G + .2, e.y, 26, 5.5, null, .24);
      for (int i = 0; i < 14; i++) {
        // the crown of a splash
        double a = i / 14.0 * 6.283;
        pSmoke.Add(e.x + Cos(a) * .4, G + .1, e.y + Sin(a) * .4, Cos(a) * 3, 4.6, Sin(a) * 3, .7, .2, .1, .5, .95, .14, 1, 12, .3, GOO);
      }
      Glow(e.x, e.y, 4, ACID, .5, .5);
      if (!e.air) Burnt(e.x, e.y, 1.7, 1);
      Smoke(e.x, G + .3, e.y, 1, 6, new Rgb(.2, .32, .07), life: 1.7, up: .7, a: .42);
    } else if (Landed(e, g)) return;
    else if (e.fx == "acid") {
      Goo(e.x, g, e.y, 7, 2.6, null, .13);
      pAdd.Add(e.x, g, e.y, 0, 0, 0, .2, .9, .4, ACID, .8);
      pSmoke.Add(e.x, g, e.y, 0, .6, 0, .8, .25, .95, .24, .38, .08, .42);
      if (!e.air && R() < .35) Burnt(e.x, e.y, .55, 1);
    } else if (e.fx == "plasma") {
      bool big = e.spl > 1;
      Fire(e.x, g - .2, e.y, big ? .8 : .32, big ? 4 : 2, new Rgb(.3, .62, 1));
      Flash(e.x, g, e.y, big ? 2 : .9, BLUE, .09);
      pAdd.Add(e.x, g, e.y, 0, 0, 0, .25, .3, big ? 3 : 1.3, BLUE, .8, 0, 0, RING);
      Glow(e.x, e.y, big ? 4.5 : 2, BLUE, .5, .22);
      Spark(e.x, g, e.y, big ? 16 : 5, Fx.e, 3, .1);
      if (big || R() < .3) Crackle(e.x, g, e.y, big ? 1 : .4, big ? 3 : 1, BLUE);
      if (big) {
        Wave(e.x, g - .4, e.y, 2.4, new Rgb(.35, .65, 1), .3, 1);
        ShakeAt(e.x, e.y, .1);
        if (!e.air) Burnt(e.x, e.y, .8);
      }
    } else {
      Spark(e.x, g, e.y, 6, Fx.r, 3);
      Flash(e.x, g, e.y, .9, Fx.r, .1);
    }
  }
  void OnCharge(Ev e) {
    // the hum: the ground around the needle turns red
    if (Lit(e.x, e.y)) Glow(e.x, e.y, 3.4, new Rgb(1, .1, .04), .3, e.d + .15);
  }
  void OnBlast(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    Boom(e.x, g + .4, e.y, 2.4, Fx.s);
    Dust(e.x, g, e.y, 3);
    Burnt(e.x, e.y, 2.2);
    Bubble(e.x, g, e.y, e.r * 1.1, new Rgb(1, .5, .25), .45, 1.6);
    Wave(e.x, g, e.y, e.r * 1.5, new Rgb(1, .6, .35), .55, 1.2);
    ShakeAt(e.x, e.y, .7);
    for (int k = 0; k < 8; k++) {
      double a = k * .785 + R() * .5;
      double l = 2.2 + R() * 1.6;
      Bolt(e.x, g + .8, e.y, e.x + Cos(a) * l, g + .2 + R(), e.y + Sin(a) * l, new Rgb(1, .5, .25), .35, 2, .2);
    }
    Smoke(e.x, g + .5, e.y, 1.6, 9, new Rgb(.7, .66, .62), drift: 1.6, life: 1.8, up: 1.4);
  }
  void OnFeed(Ev e) {
    Sim s = sim;
    var u = Who(e.id);
    if (u != null && Lit(e.x, e.y)) {
      double g = GroundY(e.x, e.y) + .3;
      for (int i = 0; i < 3; i++) {
        pAdd.Add(e.x + (R() - .5) * .4, g, e.y + (R() - .5) * .4, (u.x - e.x) * 2, 1, (u.y - e.y) * 2, .5, .22, .05, .55, 1, .25, 1);
      }
      Gore(e.x, g, e.y, 2, 0, 0, 1.2);
    }
  }
  void OnEat(Ev e) {
    Sim s = sim;
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    var u = Who(e.id);
    Chunks(e.x, g + .3, e.y, 5, 2.6, new Rgb(.22, .26, .1), .15);
    if (u != null) {
      for (int i = 0; i < 3; i++) pAdd.Add(e.x, g + .4, e.y, (u.x - e.x) * 2, 1.6, (u.y - e.y) * 2, .5, .24, .05, 1, .35, .12, 1);
    }
  }
  void OnBulk(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    Gore(e.x, g + .6, e.y, 10, 0, 0, 2.4);
    Petals(e.x, g + .6, e.y, 8, 2.6);
    Bubble(e.x, g, e.y, 1.5, Fx.m, .4, 1.1, .4, 1);
    Wave(e.x, g, e.y, 1.9, new Rgb(.5, 1, .2), .45, .8);
  }
  // Whoever comes down on both feet: the ground gives way, dust runs out in a ring
  void OnSlam(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    Dust(e.x, g, e.y, 2.2);
    Wave(e.x, g, e.y, e.r * 1.6, new Rgb(.75, .85, 1), .4, .9);
    Shock(e.x, g + .3, e.y, e.r * 1.7, .4, .6);
    Chunks(e.x, g + .2, e.y, 12, 5, new Rgb(.16, .12, .1), .15);
    Glow(e.x, e.y, 3.4, BLUE, .6, .3);
    Burnt(e.x, e.y, 1.1);
    ShakeAt(e.x, e.y, .3);
  }
  void OnLand(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    if (Data.All[e.def!].air) {
      Wave(e.x, g, e.y, 2.4, BLUE, .5, .8);
      pAdd.Add(e.x, g + 3, e.y, 0, 0, 0, .4, .6, 4, BLUE, .6, 0, 0, RING);
      return;
    }
    // the legs give way, the dampers sigh, a ring of dust runs out; the rest is in DrawPods
    Dust(e.x, g, e.y, 1.3);
    for (int i = 0; i < 9; i++) {
      double a = i * .698, v = 1.4 + R();
      pSmoke.Add(e.x + Cos(a) * .4, g + .15, e.y + Sin(a) * .4, Cos(a) * v, .35, Sin(a) * v, .9 + R() * .4, .18, .9, .72, .76, .8, .32, 0, 1.8);
    }
    ShakeAt(e.x, e.y, .1);
    if (Data.All[e.def!].kit > 0) return; // see OnSpawn
    if (pods.Count < 40) pods.Add(new Capsule { x = e.x, z = e.y, g = g, r = Data.All[e.def!].r, ang = Who(e.id)?.ang ?? 1, pl = e.pl, id = e.id });
  }
  void OnBeam(Ev e) {
    if (Lit(e.x, e.y)) {
      double g = GroundY(e.x, e.y);
      Beam(e.x, g - .3, e.y, e.x, g + 22, e.y, .4, new Rgb(.35, .7, 1), .55, 1.8);
      Beam(e.x, g + 14, e.y, e.x, g, e.y, .7, new Rgb(.3, .6, 1), .7, .8, FLOW);
      Bubble(e.x, g, e.y, 1.6, BLUE, .5, 1.4);
      Wave(e.x, g, e.y, 2.2, BLUE, .5, 1);
      for (int i = 0; i < 16; i++) {
        double a = R() * 6.28;
        pAdd.Add(e.x + Cos(a) * .7, g + .1, e.y + Sin(a) * .7, 0, 4 + R() * 6, 0, .8, .06, .03, Fx.e, 1, 0, .8, STREAK);
      }
    }
  }
  void OnHeadless(Ev e) {
    Sim s = sim;
    foreach (var b in s.Units(e.pl)) {
      if (Lit(b.x, b.y)) {
        double g = GroundY(b.x, b.y);
        Spark(b.x, g + .8, b.y, 6, Fx.r, 2.4, .12);
        Crackle(b.x, g + .7, b.y, .5, 2, new Rgb(1, .3, .15), .4);
      }
    }
  }
  void OnSprout(Ev e) {
    if (Lit(e.x, e.y)) {
      double g = GroundY(e.x, e.y);
      Dust(e.x, g, e.y, .8);
      Chunks(e.x, g + .1, e.y, 5, 2.4, new Rgb(.12, .09, .06), .1);
      Petals(e.x, g + .1, e.y, 6, 2);
    }
  }
  void OnTame(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    Wave(e.x, g, e.y, 1.7, new Rgb(1, .7, .3), .5, 1);
    pAdd.Add(e.x, g + .8, e.y, 0, 0, 0, .4, .4, 2.4, 1, .7, .3, .8, 0, 0, RING);
    Spark(e.x, g + .8, e.y, 12, Fx.s, 2.4, .12);
  }
  void OnMind(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    double y0 = GroundY(e.x0, e.y0) + 3.2;
    for (int i = 0; i < 3; i++) Psi(e.x0, y0, e.y0, e.x, g + 1, e.y, .09);
    for (int i = 0; i < 3; i++) Wave(e.x, g, e.y, 2.5, new Rgb(.7, .3, 1), .7, 1.1, i * .16);
    Bubble(e.x, g, e.y, 1.7, new Rgb(.6, .3, 1), .8, 1.5, .5, 1.1);
    for (int i = 0; i < 22; i++) {
      // thoughts are drawn upwards
      double a = i * 2.4;
      double r = .5 + R() * .9;
      pAdd.Add(e.x + Cos(a) * r, g + .2, e.y + Sin(a) * r, -Cos(a) * r, 2 + R() * 2, -Sin(a) * r, 1, .07, .03, .75, .4, 1, 1, 0, .4, STREAK);
    }
  }
  void OnFixed(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    Spark(e.x, g + .8, e.y, 24, new Rgb(1, .8, .4), 4, .12);
    Wave(e.x, g, e.y, 1.8, EMBER, .4, .9);
    Smoke(e.x, g + .8, e.y, .7, 6, new Rgb(.09, .08, .075), up: 1.4);
  }
  void OnCast(Ev e) {
    if (Favour(e)) return;
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    if (e.ab == "hunt" || e.ab == "burn" || e.ab == "endure") {
      for (int i = 0; i < 3; i++) Wave(e.x, g, e.y, 26, RED, 1.5, .45, i * .26);
      Beam(e.x, g + 3, e.y, e.x, g + 18, e.y, .22, new Rgb(1, .08, .03), .9, 2);
      Bubble(e.x, g, e.y, 5, RED, .8, 1.2, .3);
      Flash(e.x, g + 4.3, e.y, 5, RED, .3);
      Glow(e.x, e.y, 14, RED, .7, 1.2, 4);
    } else if (e.ab == "ion") {
      Wave(e.x, g, e.y, e.r * 1.5, BLUE, .5, 1.3);
      Bubble(e.x, g, e.y, e.r * 1.15, BLUE, .7, 2.2);
      Shock(e.x, g + .5, e.y, e.r * 1.5, .5, .6);
      Glow(e.x, e.y, e.r * 2.4, BLUE, .8, .6, 2);
      Flash(e.x, g + .8, e.y, 3.4, BLUE, .15);
      for (int k = 0; k < 12; k++) {
        double a = k * .524 + R() * .3;
        double r = e.r * (.7 + R() * .35);
        double X = e.x + Cos(a) * r;
        double Z = e.y + Sin(a) * r;
        After(k % 3 * .09, () => Bolt(e.x, g + .9, e.y, X, GroundY(X, Z) + .15, Z, new Rgb(.45, .78, 1), .35, 1.9, .24));
        Spark(X, g + .2, Z, 2, Fx.e, 2, .08);
      }
    } else if (e.ab == "scream") {
      for (int i = 0; i < 4; i++) {
        Wave(e.x, g, e.y, Or(e.r, 6) * 1.35, new Rgb(.62, .25, 1), .8, 1.1, i * .17);
        After(i * .17, () => {
          Shock(e.x, g + 1, e.y, Or(e.r, 6) * 1.4, .6, .55);
          Bubble(e.x, g, e.y, Or(e.r, 6) * 1.1, new Rgb(.55, .25, 1), .7, 1, .1, .5);
        });
      }
      Glow(e.x, e.y, 9, new Rgb(.5, .2, 1), .9, .8, 2);
      ShakeAt(e.x, e.y, .35);
      for (int i = 0; i < 40; i++) {
        double a = R() * 6.28;
        double r = 1 + R() * 2;
        double v = 5 + R() * 5;
        pAdd.Add(e.x + Cos(a) * r, g + .4 + R() * 1.5, e.y + Sin(a) * r, Cos(a) * v, .3, Sin(a) * v, .9, .08, .03, .65, .3, 1, .9, 0, .8, STREAK);
      }
    } else if (e.ab == "allguns") {
      Wave(e.x, g, e.y, 4.6, new Rgb(1, .7, .3), .5, 1.1);
      Bubble(e.x, g, e.y, 2.8, new Rgb(1, .55, .2), .5, 1);
      Spark(e.x, g + 1, e.y, 24, EMBER, 6, .11);
      for (int i = 0; i < 20; i++) {
        double a = i / 20.0 * 6.28;
        pSmoke.Add(e.x + Cos(a) * 2, g + .4, e.y + Sin(a) * 2, Cos(a) * 2, 1, Sin(a) * 2, 1.1, .5, 1.8, .4, .37, .33, .5);
      }
    } else if (e.ab == "net") {
      double n = 14;
      double r = e.r;
      Rgb w = new Rgb(.8, .62, .38);
      Beam(e.x0, GroundY(e.x0, e.y0) + .9, e.y0, e.x, g + .5, e.y, .03, w, .25, 1, ROPE);
      for (int i = 0; i < n; i++) {
        double a = i / n * 6.283;
        void Cord(double to, double thick) => Beam(e.x + Cos(a) * r, g + .1, e.y + Sin(a) * r, e.x + Cos(to) * r, g + .1, e.y + Sin(to) * r, thick, w, 1, 1, ROPE);
        Cord(a + 2.2, .02);
        Cord(a + 6.283 / n, .03);
      }
      Dust(e.x, g, e.y, 1.2);
    } else if (e.ab == "hurl" || e.ab == "stampede") {
      Wave(e.x, g, e.y, Or(e.r, 1.6) * 1.5, new Rgb(.55, .42, .3), .4, 1.2);
      Dust(e.x, g, e.y, 2.4);
      Chunks(e.x, g + .1, e.y, 14, 6, new Rgb(.13, .1, .08), .22);
      Shock(e.x, g, e.y, Or(e.r, 1.6) * 2, .35, .4);
      ShakeAt(e.x, e.y, .35);
      if (e.r != 0) Burnt(e.x, e.y, 1.1);
    } else if (e.ab == "scorch") {
      for (int i = 0; i < 70; i++) {
        double a = R() * 6.283;
        double r = Sqrt(R()) * e.r;
        Lick(e.x + Cos(a) * r, g + .1, e.y + Sin(a) * r, 1.1);
      }
      Fire(e.x, g + .2, e.y, e.r * .5, 9, new Rgb(1, .45, .1), 1.6);
      Glow(e.x, e.y, e.r * 2.4, new Rgb(1, .4, .1), .8, .8, 1.5);
      Wave(e.x, g, e.y, e.r * 1.2, new Rgb(1, .5, .15), .5, 1.2);
      for (int i = 0; i < 5; i++) {
        double a = i * 1.257;
        Burnt(e.x + Cos(a) * e.r * .5, e.y + Sin(a) * e.r * .5, 1.3);
      }
    } else if (e.ab == "sear") {
      double dx = e.x - e.x0;
      double dz = e.y - e.y0;
      double y0 = GroundY(e.x0, e.y0) + 1.8;
      for (int i = 1; i <= 16; i++) {
        double k = i / 16.0;
        double X = e.x0 + dx * k;
        double Z = e.y0 + dz * k;
        double Y = GroundY(X, Z) + .1;
        After(k * .3, () => {
          Beam(e.x0, y0, e.y0, X, Y, Z, .04, new Rgb(1, .14, .04), .09, 2.4);
          Fire(X, Y, Z, .34, 1, new Rgb(1, .45, .12));
          Spark(X, Y, Z, 3, EMBER, 3, .08);
          for (int j = 0; j < 3; j++) Lick(X + (R() - .5) * .7, Y, Z + (R() - .5) * .7, 1);
        });
        if (i % 3 == 0) {
          Glow(X, Z, 2.4, new Rgb(1, .4, .1), .5, .6);
          Burnt(X, Z, .7);
        }
      }
    } else if (e.ab == "dragonfire") Dragonfire(e);
    else if (e.ab == "assemble") {
      Spark(e.x, g + 1.2, e.y, 30, Fx.r, 4, .12);
      Crackle(e.x, g + 1, e.y, 1.3, 5, new Rgb(1, .3, .15), .4);
      Wave(e.x, g, e.y, 2.6, RED, .5, 1);
      Bubble(e.x, g, e.y, 1.9, RED, .6, 1.2);
      for (int i = 0; i < 12; i++) {
        double a = i / 12.0 * 6.28;
        pSmoke.Add(e.x + Cos(a) * 1.6, g + .3, e.y + Sin(a) * 1.6, Cos(a), 1.2, Sin(a), 1.2, .5, 1.6, .7, .7, .72, .5);
      }
    } else if (e.ab == "brood") {
      Goo(e.x, g + .5, e.y, 18, 4, new Rgb(.32, .08, .06));
      Wave(e.x, g, e.y, 2.4, new Rgb(.8, .2, .12), .4, 1);
    } else if (e.ab == "vent") {
      Wave(e.x, g, e.y, 3.2, new Rgb(.7, .6, .5), .4, 1);
      for (int i = 0; i < 26; i++) {
        double a = i / 26.0 * 6.28;
        pSmoke.Add(e.x, g + .6, e.y, Cos(a) * 5, .5, Sin(a) * 5, .9 + R() * .4, .4, 1.8, .75, .7, .66, .5, 0, 2);
      }
    } else if (e.ab == "web") { // thrown from the hind part, and it opens like a hand
      double y0 = GroundY(e.x0, e.y0) + 1.5, r = e.r;
      Rgb w = new Rgb(.86, .88, .9);
      for (int i = 0; i < 4; i++) Beam(e.x0, y0, e.y0, e.x + (R() - .5) * r, g + .4, e.y + (R() - .5) * r, .018, w, .3, 1.1, ROPE);
      const int spokes = 11;
      for (int i = 0; i < spokes; i++) {
        double a = i * Tau / spokes, b = a + Tau / spokes, l = r * (.9 + R() * .25);
        Beam(e.x, g + .22, e.y, e.x + Cos(a) * l, g + .07, e.y + Sin(a) * l, .018, w, 4.6, .9, ROPE);
        foreach (double q in new[] { .28, .5, .72, .93 }) // the threads between the spokes hang through a little
          Beam(e.x + Cos(a) * r * q, g + .2 - q * .1, e.y + Sin(a) * r * q, e.x + Cos(b) * r * q, g + .2 - q * .1, e.y + Sin(b) * r * q, .012, w, 4.6, .8, ROPE);
      }
      Dust(e.x, g, e.y, .8);
    } else if (e.ab == "snare") {
      for (int i = 0; i < 8; i++) {
        double a = i / 8.0 * 6.28;
        Beam(e.x, g + .3, e.y, e.x + Cos(a) * e.r, g + .15, e.y + Sin(a) * e.r, .025, new Rgb(.9, .7, .4), .7, 1, ROPE);
        Spark(e.x + Cos(a) * e.r, g + .15, e.y + Sin(a) * e.r, 2, EMBER, 2, .07);
      }
      Spark(e.x, g + .3, e.y, 14, Fx.s, 4);
    } else if (e.ab == "leap") {
      Dust(e.x0, g, e.y0, .8);
      Chunks(e.x0, g + .1, e.y0, 4, 3, new Rgb(.13, .1, .08), .1);
    } else if (e.ab == "siege") {
      for (int i = 0; i < 12; i++) {
        double a = i / 12.0 * 6.28;
        pSmoke.Add(e.x + Cos(a), g + .1, e.y + Sin(a), Cos(a), .4, Sin(a), 1, .3, 1, .5, .48, .45, .5);
      }
    }
  }
  void OnHeal(Ev e) {
    Sim s = sim;
    var a = Who(e.id);
    var b = Who(e.to);
    if (a != null && b != null && Lit(a.x, a.y)) {
      var p = PosOf(a);
      var q = PosOf(b);
      Beam(p.x, p.y + .8, p.z, q.x, q.y + .6, q.z, .09, new Rgb(1, .6, .2), .3, 1.5, FLOW);
      pAdd.Add(q.x, q.y + .6, q.z, 0, .4, 0, .4, .3, .9, 1, .75, .35, .6, 0, .8, RING);
      for (int i = 0; i < 2; i++) {
        pAdd.Add(q.x + (R() - .5) * b.r, q.y + .2, q.z + (R() - .5) * b.r, 0, 1.4, 0, .6, .05, .02, 1, .8, .4, 1, 0, .8, STREAK);
      }
    }
  }
  void OnSpawn(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    if (Data.All[e.def!].kit > 0 && Who(e.id) is { kit: > 0 }) { // six boxes in a ring
      double turn = Who(e.id)?.ang ?? 1;
      for (int i = 0; i < Pieces; i++) {
        double a = turn + i * Tau / Pieces, X = e.x + Cos(a) * Ring6, Z = e.y + Sin(a) * Ring6;
        pods.Add(new Capsule { x = X, z = Z, g = GroundY(X, Z), r = Small, ang = a, pl = e.pl, id = e.id });
        Dust(X, g, Z, .7);
      }
      return;
    }
    if (e.def![0] == 'm') {
      Petals(e.x, g + .3, e.y, 9, 2.8);
      Gore(e.x, g + .4, e.y, 5, 0, 0, 2);
    } else if (e.def[0] == 'r') Spark(e.x, g + .5, e.y, 8, Fx.r, 2.4, .1);
    else if (e.def[0] == 'e') Wave(e.x, g, e.y, 1.4, BLUE, .4, .8);
    else Dust(e.x, g, e.y, .5);
  }
  void OnImpact(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    double n = e.size;
    Boom(e.x, g + .3, e.y, .9 + n * .5, Fx.r);
    Dust(e.x, g, e.y, n * 1.4);
    Wave(e.x, g, e.y, n * 1.7, new Rgb(1, .5, .28), .5, 1);
    Wave(e.x, g, e.y, n * 2.4, new Rgb(.5, .4, .3), .8, .5);
    Burnt(e.x, e.y, Min(2.2, n * .6));
    Glow(e.x, e.y, n * 3, new Rgb(1, .4, .14), .8, .5);
    ShakeAt(e.x, e.y, .25 + n * .12);
    Chunks(e.x, g + .2, e.y, 10 + n * 4, 6, new Rgb(.1, .08, .07), .22);
    Fling(e.x, g + .3, e.y, 2 + n, 5.5, Fx.r);
    Shock(e.x, g + .3, e.y, n * 2.6, .5, .7);
    for (int i = 0; i < 16 + n * 4; i++) { // the ground is thrown up in a column and comes down as gravel
      double a = R() * 6.28, q = R() * n * .3, v = 5 + R() * 6;
      pSmoke.Add(e.x + Cos(a) * q, g + .2, e.y + Sin(a) * q, Cos(a) * (1 + R() * 2.4), v, Sin(a) * (1 + R() * 2.4), 1.2 + R() * .9, .4, 1.7, .3, .22, .16, .6, 7, 1.1);
    }
    double x = e.x, y = e.y;
    for (int k = 0; k < 3; k++) {
      int i = k;
      After(.12 + i * .16, () => Wave(x, g, y, n * (1.6 + i * .8), i > 0 ? new Rgb(.5, .4, .3) : new Rgb(1, .45, .2), .7, .7));
    }
    After(.35, () => {
      for (int i = 0; i < 9; i++) {
        double a = i * .7 + R(), q = n * (.6 + R() * .5);
        Dust(x + Cos(a) * q, g, y + Sin(a) * q, .7);
      }
    });
  }
  void OnTouch(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    double n = e.size;
    Wave(e.x, g, e.y, n * 1.5, BLUE, .5, 1.1);
    Bubble(e.x, g, e.y, n * .9, BLUE, .6, .9, .6);
    for (int i = 0; i < 16 + n * 6; i++) {
      double a = i * 2.4;
      double v = 2 + R() * 3;
      pSmoke.Add(e.x + Cos(a) * n * .5, g + .15, e.y + Sin(a) * n * .5, Cos(a) * v, .3, Sin(a) * v, 1, .4, 1.5, .4, .37, .34, .45, 0, 1.6);
    }
    for (int i = 0; i < 8; i++) { // the landing gear gives way with a hiss, and the lamps of the deck go on one after the other
      double a = i * .785, X = e.x + Cos(a) * n * .5, Z = e.y + Sin(a) * n * .5;
      for (int k = 0; k < 3; k++) pSmoke.Add(X, g + .25, Z, Cos(a) * (1.5 + k), .7, Sin(a) * (1.5 + k), .6 + R() * .4, .14, .9, .8, .86, .92, .4, 0, 2.4);
      After(.15 + i * .05, () => { Flash(X, g + .3, Z, .5, BLUE, .3); Glow(X, Z, 1.4, BLUE, .8, .4); });
    }
    ShakeAt(e.x, e.y, .24);
  }
  void OnSnap(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    if (e.def == "s_jaw") {
      Spark(e.x, g + .3, e.y, 12, new Rgb(1, .8, .5), 3.4, .1);
      Flash(e.x, g + .3, e.y, .9, EMBER, .06);
      Dust(e.x, g, e.y, .7);
      Wave(e.x, g, e.y, 1.2, new Rgb(.7, .6, .45), .25, .8);
      ShakeAt(e.x, e.y, .1);
    } else if (e.def == "s_mine") {
      Boom(e.x, g + .2, e.y, 1.5, Fx.s);
      Dust(e.x, g, e.y, 2);
      Burnt(e.x, e.y, 1.4);
      Wave(e.x, g, e.y, 2.6, new Rgb(1, .6, .3), .4, 1);
      ShakeAt(e.x, e.y, .4);
      Spark(e.x, g + .3, e.y, 26, new Rgb(1, .85, .6), 7, .1);
    } else {
      Goo(e.x, g + .3, e.y, 14, 4);
      Spark(e.x, g + .3, e.y, 12, new Rgb(.7, .95, 1), 3.5, .08);
      Burnt(e.x, e.y, 1.6, 1);
      Wave(e.x, g, e.y, 2.4, ACID, .5, 1);
    }
  }
  void OnSunfall(Ev e) {
    // seen from afar, whoever is watching the place
    double g = GroundY(e.x, e.y);
    double far = Hyp(e.x - lookX, e.y - lookZ);
    double near = Max(0, 1 - far / 70);
    white = near * (shakeK != 0 ? 1 : .3);
    if (far > 60) return;
    mush.Add(new Cloud { x = e.x, y = e.y, g = g, t = 0, d = 8 });
    foreach (var (q, d) in new[] { (.8, .5), (1.15, .9), (1.7, 1.5), (2.4, 2.3) }) Wave(e.x, g, e.y, e.r * q, new Rgb(1, .78, .5), d, 1);
    Glow(e.x, e.y, e.r * 3.4, new Rgb(1, .6, .25), 1.5, 2.4);
    Boom(e.x, g + 1, e.y, 5, new Rgb(1, .6, .25));
    Bubble(e.x, g, e.y, e.r * 1.25, new Rgb(1, .7, .45), 1.3, 2.6, .05);
    Shock(e.x, g + 1, e.y, e.r * 3.4, 1.3, 1.6);
    After(.25, () => Shock(e.x, g + 1, e.y, e.r * 2.6, 1, 1));
    Fling(e.x, g + 1, e.y, 22, 13, new Rgb(1, .5, .15));
    for (int i = 0; i < 18; i++) {
      double a = R() * 6.28;
      double v = R() * 3.4;
      pSmoke.Add(e.x + Cos(a) * v, g + 1 + R() * 3, e.y + Sin(a) * v, Cos(a) * 3, 1.5 + R() * 2, Sin(a) * 3, 1.2 + R() * .9, 2.4, 6, 1,
        .5 + R() * .2, .14, 1, 0, .8, FIRE);
    }
    for (int i = 0; i < 100; i++) {
      double a = i / 100.0 * 6.283;
      double v = 13 + R() * 5;
      pSmoke.Add(e.x + Cos(a) * 1.5, g + .3 + R() * .5, e.y + Sin(a) * 1.5, Cos(a) * v, .4 + R(), Sin(a) * v, 1.5 + R() * 1.2, .9, 3, .42, .34, .27,
        .6, 0, 1.7);
    }
    foreach (var (q, n) in new[] { (0, 1), (1, 6), (2, 12) }) {
      for (int i = 0; i < n; i++) {
        double a = i / (double)n * 6.283;
        Burnt(e.x + Cos(a) * q * e.r * .32, e.y + Sin(a) * q * e.r * .32, 2.1);
      }
    }
    ShakeAt(e.x, e.y, 2.5);
  }
  void OnDawn(Ev e) {
    if (!Lit(e.x, e.y) && !Lit(e.x0, e.y0)) return;
    State? st = states.GetValueOrDefault(e.id);
    double k = Who(e.id)?.scale ?? 1, g = GroundY(e.x, e.y), yaw = st?.yaw ?? Atan2(e.y - e.y0, e.x - e.x0), x = e.x0 + Cos(yaw) * 4.08 * k, z = e.y0 + Sin(yaw) * 4.08 * k;
    double y = (st?.y ?? GroundY(e.x0, e.y0) + 4) + 1.24 * k, Y = e.tair ? g + 4.2 : g + .5;
    for (int i = 0; i < 4; i++) After(i * .1, () => Bolt(x, y, z, e.x, Y, e.y, new Rgb(.35, .7, 1), .3, 1.6, .28));
    Flash(x, y, z, 6, BLUE, .25);
    Crackle(x, y, z, 1.8, 6, BLUE, .4);
    Bubble(e.x, e.tair ? Y - 1 : g, e.y, e.r * 2, new Rgb(.55, .8, 1), .8, 2.2);
    Shock(e.x, Y, e.y, e.r * 4, .7, 1.2);
    Boom(e.x, Y, e.y, 3, Fx.e);
    Boom(e.x, Y - .2, e.y, 2, new Rgb(1, .6, .3));
    Crackle(e.x, Y, e.y, 2.4, 8, BLUE, .6);
    Spark(e.x, Y, e.y, 40, new Rgb(.6, .85, 1), 9, .14);
    Glow(e.x, e.y, 12, BLUE, .9, .8, 3);
    ShakeAt(e.x, e.y, 1.1);
    Shove(st, -Cos(yaw), -Sin(yaw), 3);
    if (e.tair) return;
    foreach (var (q, d) in new[] { (1.4, .4), (2.2, .8) }) Wave(e.x, g, e.y, e.r * q, new Rgb(.6, .8, 1), d, 1);
    Dust(e.x, g, e.y, 4);
    Burnt(e.x, e.y, 2.4);
    Chunks(e.x, g + .3, e.y, 18, 8, new Rgb(.1, .085, .075), .22);
  }
  // A tower that has nothing to shoot at sends its light to the one that has
  void OnJoin(Ev e) {
    if (!Lit(e.x0, e.y0) && !Lit(e.x, e.y)) return;
    Vector3 Top(int id, double x, double y) => StateOf(id) is { } s && s.arms.Count > 0 && s.arms[0].drawn ? s.arms[0].tip
      : new((float)x, (float)(GroundY(x, y) + (Who(id) is { } q ? Model.Get(q.def.id).h : 2) * .9), (float)y);
    Vector3 a = Top(e.id, e.x0, e.y0), b = Top(e.to, e.x, e.y);
    Rgb c = e.fx == "verdict" ? new(1, .14, .06) : new(.3, .66, 1);
    double late = e.fx == "verdict" ? .3 : 0;
    Beam(a.X, a.Y, a.Z, b.X, b.Y, b.Z, .06, c, .28 + late, 2.6);
    Beam(a.X, a.Y, a.Z, b.X, b.Y, b.Z, .18, c, .36 + late, .8, FLOW);
    Flash(a.X, a.Y, a.Z, .7, c, .1);
    Flash(b.X, b.Y, b.Z, 1.2, c, .14);
    Glow(e.x0, e.y0, 2.4, c, .45, .28);
  }
  // The shield of a Paladin has taken it
  double rang = -1;
  void Parried(Ev e) {
    if (Who(e.id) is not { } u || !Lit(u.x, u.y)) return;
    double yaw = StateOf(e.id)?.yaw ?? u.ang, x = u.x + Cos(yaw) * .95, z = u.y + Sin(yaw) * .95, y = GroundY(u.x, u.y) + 1.1 + R() * .5;
    pAdd.Add(x, y, z, 0, 0, 0, .2, .3, 1.3, .35, .72, 1, .8, 0, 0, RING);
    Spark(x, y, z, 4, new(.7, .9, 1), 3, .08);
    if (time - rang > .1) { rang = time; Glow(x, z, 1.8, BLUE, .35, .15); }
  }
  // Several Lancers, one beam: the more of them, the broader and the whiter
  void OnUnite(Ev e) {
    if (!Lit(e.x, e.y) && !Lit(e.x0, e.y0)) return;
    State? st = StateOf(e.id);
    Vector3 p = st?.arms.Count > 0 && st.arms[0].drawn ? st.arms[0].tip : new((float)e.x0, (float)GroundY(e.x0, e.y0) + 1, (float)e.y0);
    double n = e.size, k = Min(1, (n - 1) / 5), g = GroundY(e.x, e.y), Y = g + .7, a = Atan2(e.y - p.Z, e.x - p.X);
    Beam(p.X, p.Y, p.Z, e.x, Y, e.y, .06 + n * .035, new Rgb(.5 + k * .4, .8 + k * .15, 1), .45 + k * .3, 3);
    Beam(p.X, p.Y, p.Z, e.x, Y, e.y, .16 + n * .09, new Rgb(.12, .42, 1), .6 + k * .35, 1, FLOW);
    for (int i = 0; i < n; i++) After(i * .05, () => Bolt(p.X, p.Y, p.Z, e.x, Y, e.y, new Rgb(.35, .7, 1), .25, 1 + k, .2));
    Flash(p.X, p.Y, p.Z, 1.6 + n * .5, BLUE, .2);
    Shove(st, -Cos(a), -Sin(a), 1.5 + k * 2);
    Boom(e.x, g + .3, e.y, .9 + n * .28, Fx.e, new Rgb(.14, .15, .18));
    Bubble(e.x, g, e.y, 1.3 + n * .25, BLUE, .6, 1.6);
    Wave(e.x, g, e.y, 2 + n * .5, new Rgb(.5, .78, 1), .5, 1);
    if (n > 2) Shock(e.x, Y, e.y, n * 1.1, .5, .3 + k * .6);
    Crackle(e.x, Y, e.y, .8 + n * .2, 2 + (int)n, BLUE, .4);
    Spark(e.x, Y, e.y, 8 + n * 5, new Rgb(.6, .85, 1), 4 + n * .7, .11);
    Glow(e.x, e.y, 4 + n, BLUE, .8, .6, 2);
    Burnt(e.x, e.y, 1 + n * .2);
    Chunks(e.x, g + .2, e.y, 4 + n * 2, 5, new Rgb(.1, .085, .075), .18);
    ShakeAt(e.x, e.y, .12 + n * .09);
  }
  void OnRod(Ev e) {
    if (!Lit(e.x, e.y)) return;
    double g = GroundY(e.x, e.y);
    Beam(e.x - 5, g + 46, e.y - 3, e.x, g, e.y, .5, new Rgb(.5, .75, 1), .55, 2.6);
    Beam(e.x - 5, g + 46, e.y - 3, e.x, g, e.y, 1, new Rgb(.4, .65, 1), .8, .7, FLOW);
    Bubble(e.x, g, e.y, e.r * 1.5, new Rgb(.6, .8, 1), .7, 2);
    Shock(e.x, g + .5, e.y, e.r * 3, .7, 1.2);
    Crackle(e.x, g + .8, e.y, 2.2, 6, BLUE, .5);
    Fling(e.x, g + .5, e.y, 10, 9, Fx.e);
    Boom(e.x, g + .5, e.y, 3.4, Fx.e);
    Boom(e.x, g + .2, e.y, 2.2, new Rgb(1, .6, .3));
    Dust(e.x, g, e.y, 5);
    foreach (var (k, d) in new[] { (1.3, .4), (2, .7), (2.8, 1.1) }) Wave(e.x, g, e.y, e.r * k, new Rgb(.7, .85, 1), d, 1);
    Burnt(e.x, e.y, 2.2);
    for (int i = 0; i < 6; i++) Burnt(e.x + Cos(i * 1.05) * 1.9, e.y + Sin(i * 1.05) * 1.9, 1.3);
    Glow(e.x, e.y, 12, BLUE, .9, .7, 3);
    ShakeAt(e.x, e.y, 1.3);
    Chunks(e.x, g + .3, e.y, 34, 10, new Rgb(.1, .085, .075), .28);
    for (int i = 0; i < 14; i++) {
      pSmoke.Add(e.x, g + .4, e.y, (R() - .5) * 2, 2.5 + i * .5, (R() - .5) * 2, 2 + R(), 1.2, 3.6 - i * .1, .22, .2, .19, .7, 1.2, .8);
    }
  }
  void OnTrained(Ev e) {
    Def d = Data.All[e.def!];
    if (d.only && Who(e.id) is Entity b) Unveil(b, d);
  }
  void OnBuilt(Ev e) {
    Sim s = sim;
    var b = Who(e.id);
    if (b != null && Lit(b.x, b.y)) Finish(b, Fx.Of(b.def.F));
  }
}
