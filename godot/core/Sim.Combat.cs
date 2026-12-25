using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>Targets, shots and damage.</summary>
public sealed partial class Sim {
  Weapon? WeaponFor(Entity u, Entity e) {
    if (u.kind == Kind.Building && u.prog < 1) return null;
    Weapon? w = u.sieged ? u.def.siege : u.def.w?[0];
    if (w == null) return null;
    return (e.def?.air ?? false ? w.air : w.ground) ? w : null;
  }
  /// <summary>How far it can shoot at e: less with spores in the eyes, more from above.</summary>
  public double Reach(Entity u, Weapon w, Entity? e = null) {
    double rg = e != null && w.rg > 2 && Above(u, e) ? w.rg + High.Rg : w.rg;
    return u.blind > tick ? Math.Max(.5, rg * Growth.Dim) : rg;
  }
  public bool Above(Entity u, Entity e) => !(u.def?.air ?? false) && !(e.def?.air ?? false) && u.z - e.z > High.Step;
  bool Valid(Entity u, Entity? e) =>
    e != null && !e.dead && e.kind != Kind.Node && Hostile(u.pl, e.pl) && !e.def.inert && Sees(u.pl, e) && WeaponFor(u, e) != null;

  Entity? Acquire(Entity u, double extra = 0) {
    Weapon? w = u.sieged ? u.def.siege : u.def.w?[0];
    if (w == null) return null;
    bool still = u.kind == Kind.Building || u.sieged;
    double up = w.rg > 2 && !u.def.air ? High.Rg : 0, R = Math.Max(Reach(u, w) + up, still ? 0 : players[u.pl].wild ? 4 : 7) + extra + u.r;
    Entity? best = null;
    double bs = 1e9;
    foreach (Entity e in Near(u.x, u.y, R, e => e.def.trap == null && Valid(u, e))) {
      double s = Gap(u, e);
      if (w.min > 0 && s < w.min) continue;
      double rg = Reach(u, w, e);
      if (s > rg) {
        if (still) continue;
        s += 4; // rather somebody it can hit from here than a walk to a better target
      }
      s += Crowd(u, w, e);
      if (e.kind == Kind.Building && e.def.w == null) s += e.uid != null ? 2 : w.suicide ? 3 : 14; else if (e.def.worker) s += 3;
      foreach (var (t, _) in w.extra) if (e.def.Has(t)) s -= 2;
      s += e.hp / 400;
      if (s < bs) { bs = s; best = e; }
    }
    if (best != null && best.id != u.tgt) { // for those who choose right after this one
      best.claim += Rate(u, w, best);
      if (Any(u.tgt) is Entity old) old.claim = Math.Max(0, old.claim - Rate(u, w, old));
    }
    return best;
  }
  // Spread the fire: how unattractive e is because others already take care of it
  double Crowd(Entity u, Weapon w, Entity e) {
    bool mine = e.id == u.tgt;
    double s = mine ? -(w.heat > 0 ? Spread.Hot : Spread.Keep) : 0;
    if (e.doom >= e.hp) return s + Spread.Dead;
    double k = (e.doom + (e.claim - (mine ? Rate(u, w, e) : 0)) * Spread.Ahead) / e.hp;
    return s + Math.Min(Spread.Most, Math.Max(0, k - Spread.Free) * Spread.Each);
  }
  /// <summary>Damage per second against e.</summary>
  double Rate(Entity u, Weapon w, Entity e) => Bite(w, 1, e) * w.n / w.cd;
  // Who is being shot at, and how hard
  void Claims() {
    foreach (Entity e in list) e.claim = 0;
    foreach (Entity u in list) if (u.kind != Kind.Node && !u.dead) {
      Entity? e = Any(u.q.Count > 0 && u.q[0].t == Do.Attack ? u.q[0].id : u.tgt);
      if (e == null || e.kind == Kind.Node || e.dead) continue;
      Weapon? w = WeaponFor(u, e);
      if (w != null && Gap(u, e) < Reach(u, w, e) + 2) e.claim += Rate(u, w, e);
    }
  }

  // Attack e, walking closer if allowed. False when the target is gone
  bool Engage(Entity u, Entity e, bool chase = true) {
    Weapon? w = WeaponFor(u, e);
    if (w == null || !Valid(u, e)) return false;
    double g = Gap(u, e), rg = Reach(u, w, e);
    if (g > rg || (w.min > 0 && g < w.min)) {
      if (!chase || u.sieged || u.kind == Kind.Building || (w.min > 0 && g < w.min)) return false;
      Go(u, e.x, e.y, .1);
      return true;
    }
    double a = M.Atan2(e.y - u.y, e.x - u.x);
    u.aim = a;
    if (w.rg > 2 && g < rg * (u.def.air ? .75 : .85)) u.post = tick; // close enough, see Separate
    Mass? W = u.def.mass;
    bool ok = u.kind == Kind.Building || u.sieged || Face(u, a, W?.turn ?? 14); // a dug-in tank only turns its turret
    if (W != null && W.turret > 0) ok = Swivel(u, a, u.sieged ? 9 : W.turret) || u.sieged;
    if (u.cd <= 0 && ok && (w.charge == 0 || Charged(u, w))) Fire(u, e, w);
    return true;
  }
  // The turret turns on its own, also while the hull still looks somewhere else
  bool Swivel(Entity u, double a, double rate) {
    if (double.IsNaN(u.yaw)) u.yaw = u.ang;
    double d = M.Atan2(M.Sin(a - u.yaw), M.Cos(a - u.yaw)), m = rate * Rules.Dt;
    u.yaw += Math.Max(-m, Math.Min(m, d));
    return Math.Abs(d) < .25;
  }
  // Weapons that gather current first. They take it from the store of the whole side, and with little power it takes longer
  bool Charged(Entity u, Weapon w) {
    Player p = players[u.pl];
    if (u.charge == 0) {
      if (p.res[1] < w.en) return false;
      Say(new Ev { t = "charge", id = u.id, x = u.x, y = u.y, d = w.charge });
    }
    u.charge += Rules.Dt * p.en.volt;
    if (u.charge < w.charge) return false;
    u.charge = 0;
    p.res[1] = Math.Max(0, p.res[1] - w.en);
    return true;
  }
  void Fire(Entity u, Entity e, Weapon w) {
    Player p = players[u.pl];
    double k = (1 + .1 * p.atk) * (u.might == 0 ? 1 : u.might), pace = u.stim > tick ? .66 : 1, V = p.en.volt;
    if (V < 1) pace /= V;
    if (p.mode == "burn") pace /= Mind.Fire;
    if (u.def.rank > 0) { // linked machines fire as one
      u.line = Math.Min((int)Mind.Link, Near(u.x, u.y, 3, o => o.def.F == 'r' && o.pl == u.pl && o != u && o.kind == Kind.Unit).Count);
      pace /= 1 + Mind.Pulse * u.line;
    }
    if (w.heat > 0) {
      u.hot = u.hotId == e.id && tick - u.shotAt < 40 ? Math.Min(7, u.hot + 1) : 0;
      u.hotId = e.id;
      k *= 1 + w.heat * u.hot;
    }
    u.cd = w.cd * pace * (.95 + Rand() * .1);
    u.shotAt = tick;
    u.shots++;
    Launch(u, e, w, k, u.pl);
    if (w.suicide) Kill(u, -1);
  }
  void Launch(Entity u, Entity e, Weapon w, double k, int pl) {
    bool low = !High.Lob(w.fx) && Above(e, u);
    if (low) k *= High.Up;
    if (u.kind == Kind.Unit && w.rg > 2) u.slope = low ? -1 : Above(u, e) ? 1 : 0;
    Say(new Ev {
      t = "shot", hot = (int)u.hot, mz = w.at, id = u.id, to = e.id, fx = w.fx, x = u.x, y = u.y, tx = e.x, ty = e.y, air = u.def.air, tair = e.def.air, v = w.v,
    });
    if (w.v == 0) { Land(new Hit { w = w, src = u.id, pl = pl, mul = k }, e, e.x, e.y); return; }
    double cut = Bite(w, k, e);
    e.doom += cut * w.n;
    for (int i = 0; i < w.n; i++) proj.Add(new Shot {
      w = w, src = u.id, pl = pl, mul = k, cut = cut, id = nextId++, x = u.x, y = u.y, x0 = u.x, y0 = u.y, to = e.id, tx = e.x, ty = e.y, air = e.def.air,
      a0 = u.def.air, big = u.r, wait = i * 3, side = i - (w.n - 1) / 2.0,
    });
  }
  // The other guns of a super unit look for targets of their own
  void Battery(Entity u) {
    int T = tick;
    Weapon[] G = u.def.guns!;
    u.guns ??= [.. Enumerable.Range(0, G.Length).Select(i => i * .2)];
    Player P = players[u.pl];
    for (int i = 0; i < G.Length; i++) {
      Weapon w = G[i];
      if (u.guns[i] > 0) { u.guns[i] -= Rules.Dt * (u.rage > T ? 3 : 1) * P.en.volt; continue; }
      if ((T + i * 2) % 5 != 0) continue;
      double far = High.Rg + w.rg + u.r;
      bool Within(Entity e) => Gap(u, e) <= w.rg + (Above(u, e) ? High.Rg : 0);
      List<Entity> L = Near(u.x, u.y, far, e => e.kind != Kind.Node && !e.def.inert && e.def.trap == null && Hostile(u.pl, e.pl)
        && (e.def.air ? w.air : w.ground) && Sees(u.pl, e) && Within(e) && !(e.kind == Kind.Building && e.def.w == null && e.uid == null));
      List<Entity> fresh = L.FindAll(e => e.doom < e.hp);
      if (fresh.Count > 0) L = fresh;
      if (L.Count == 0) L = Near(u.x, u.y, far, e => e.kind == Kind.Building && !e.def.inert && e.def.trap == null && Hostile(u.pl, e.pl) && w.ground
        && Sees(u.pl, e) && Within(e));
      if (L.Count == 0) continue;
      Entity t = L[M.Floor(Rand() * L.Count)];
      u.guns[i] = w.cd * (.9 + Rand() * .2);
      if (w.rg > 5) u.salvo = T;
      Launch(u, t, w, 1 + .1 * P.atk, u.pl);
    }
  }
  // Something arrives where it was sent
  void Land(Hit p, Entity? e, double x, double y) {
    Weapon w = p.w;
    p.hx = x;
    p.hy = y;
    if (w.fx == "flame") Burn(x, y, .8, 25);
    if (w.fx == "verdict") Burn(x, y, 1, 20);
    if (w.spl > 0) {
      bool air = e != null ? e.def.air : p.air;
      foreach (Entity t in Near(x, y, w.spl, t => t.kind != Kind.Node && Hostile(p.pl, t.pl) && t.def.air == air)) {
        double d = Math.Max(0, M.Hyp(t.x - x, t.y - y) - t.r);
        Hurt(t, p, t == e ? 1 : d < w.spl * .5 ? .75 : .45);
      }
    } else if (e != null && !e.dead) Hurt(e, p, 1);
  }
  /// <summary>What one hit of this weapon, k times as strong, does to e.</summary>
  double Bite(Weapon w, double k, Entity e) {
    Player P = players[e.pl];
    double d = w.dmg;
    foreach (var (t, more) in w.extra) if (e.def.Has(t)) d += more;
    return Math.Max(1, d * k - (e.def.ar + P.arm + (P.mode == "endure" && e.kind == Kind.Unit ? Mind.Armour : 0)));
  }
  public void Hurt(Entity e, Hit p, double k) {
    if (e.dead || e.def.inert) return;
    double d = Bite(p.w, p.mul * k, e);
    Say(new Ev { t = "hurt", id = e.id, by = p.src, x = p.hx, y = p.hy, d = d, fx = p.w.fx });
    if (p.w.blind > 0) e.blind = tick + p.w.blind * Rules.Tick;
    if (p.w.push > 0 && Any(p.src) is Entity u) Knock(e, u.x, u.y, p.w.push * k);
    Damage(e, d, p.src, p.pl);
  }
  // Thrown away from (x, y)
  void Knock(Entity e, double x, double y, double d) {
    if (e.kind != Kind.Unit || e.def.air || e.sieged || e.def.Has(Tag.Massive)) return;
    double a = M.Atan2(e.y - y, e.x - x), k = d * (e.def.Has(Tag.Armored) ? .5 : 1) / 5;
    e.fly = new Fly { x = M.Cos(a) * k, y = M.Sin(a) * k, n = 5 };
  }
  void Damage(Entity e, double d, int src, int pl) {
    Player P = players[e.pl];
    d *= P.dmgTaken;
    e.hurtAt = tick;
    e.hurtBy = src;
    if (e.brace > tick) d *= .5;
    if (e.ward > tick) d *= Orbit.Ward;
    if (e.shield > tick) d *= .3;
    log?.Invoke(src, pl, d, e);
    e.hp -= d;
    if (e.hp > 0) return;
    if (P.undying) e.hp = e.hpMax; else Kill(e, pl);
  }
  /// <summary>pl: who did it, or -1. quiet: it just disappears.</summary>
  public void Kill(Entity e, int pl = -1, bool quiet = false) {
    if (e.dead) return;
    e.dead = true;
    if (e.kind == Kind.Unit) Release(e);
    if (e.mark != null) e.mark.z.end = 0;
    byId.Remove(e.id);
    if (e.kind == Kind.Building && e.uid == null && e.def.trap == null) {
      Stamp(e.x, e.y, e.def.size, 0);
      if (e.node != 0 && Any(e.node) is Entity g) { g.cover = 0; Stamp(g.x, g.y, 3, g.id); }
      foreach (Job j in e.jobs) {
        if (j.up != null) players[e.pl].busy.Remove(j.up);
        if (j.ab != null) players[e.pl].busy.Remove(j.ab);
      }
    }
    if (e.pl >= 0 && !quiet) {
      players[e.pl].stats.lost++;
      if (pl >= 0) players[pl].stats.kills++;
    }
    Say(new Ev { t = "die", id = e.id, def = e.def.id, x = e.x, y = e.y, ang = e.ang, pl = e.pl, scale = e.scale, quiet = quiet, by = pl });
    Count();
    if (quiet) return;
    if (e.def.boom && !(e.prog < 1)) Blast(e, pl);
    if (e.kind == Kind.Unit) Fall(e);
  }
}
