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
    if (w.sweep > 0 && ok) Sweep(u, e, w);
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
      if (p.res[p.Fuel] < w.en) return false;
      Say(new Ev { t = "charge", id = u.id, x = u.x, y = u.y, d = w.charge });
    }
    u.charge += Rules.Dt * p.en.volt;
    if (u.charge < w.charge) return false;
    u.charge = 0;
    p.res[p.Fuel] = Math.Max(0, p.res[p.Fuel] - w.en);
    return true;
  }
  // A beam that never goes out: its spot wanders after the target and weaves across it, and where it has been the ground burns
  void Sweep(Entity u, Entity e, Weapon w) {
    int T = tick;
    double a = M.Atan2(e.y - u.y, e.x - u.x);
    if (!(u.rayAt >= T - 2)) {
      u.rx = u.x + M.Cos(a) * (u.r + 1.2);
      u.ry = u.y + M.Sin(a) * (u.r + 1.2);
      u.lx = u.ly = -9;
      Say(new Ev { t = "ray", id = u.id, x = u.x, y = u.y, first = true });
    } else if ((T + u.id) % 10 == 0) Say(new Ev { t = "ray", id = u.id, x = u.x, y = u.y });
    u.rayAt = T;
    double q = M.Sin(T * .16 + u.id) * (e.r + .7), X = e.x - M.Sin(a) * q - u.rx, Y = e.y + M.Cos(a) * q - u.ry, L = M.Hyp(X, Y), s = Math.Min(L, w.sweep * Rules.Dt);
    if (L > .001) { u.rx += X / L * s; u.ry += Y / L * s; }
    if (M.Hyp(u.rx - u.lx, u.ry - u.ly) < .55) return;
    u.lx = u.rx;
    u.ly = u.ry;
    zones.Add(new Zone { k = "blaze", x = u.rx, y = u.ry, r = .7, end = T + w.trail * Rules.Tick, pl = u.pl, ground = true, lit = w.fire });
    Burn(u.rx, u.ry, .7, 20);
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
    if (w.spin > 0) { // the barrels need a moment to get going
      u.spun = tick - u.shotAt < w.cd * Rules.Tick + 8 ? Math.Min(1, u.spun + .07) : 0;
      pace *= 1 - w.spin * u.spun;
    }
    u.cd = w.cd * pace * (.95 + Rand() * .1);
    u.shotAt = tick;
    u.shots++;
    int n = w.join != null ? Joined(u, e, w, k) : 0;
    if (n > 0) k *= (1 + n) * (1 + w.join!.gain * n);
    Combo? C = w.combo != null && u.shots % w.combo.n == 0 ? w.combo : null;
    Launch(u, e, w, C != null ? k * C.mul : k, u.pl, w.at, C != null ? 2 : n + 1);
    if (C != null && !e.dead) Knock(e, u.x, u.y, C.push);
    if (w.suicide) Kill(u, -1);
  }
  // Towers of the same kind that stand close and are ready give their light to this shot, whatever they were aiming at: whoever is ready first
  // fires for all of them. Only as many as it takes to bring the target down. How many of them
  int Joined(Entity u, Entity e, Weapon w, double k) {
    Player p = players[u.pl];
    int T = tick, n = 0;
    Join J = w.join!;
    foreach (Entity q in Near(u.x, u.y, J.link, q => q != u && q.kind == Kind.Building && q.def == u.def && q.pl == u.pl && q.prog >= 1 && !(q.stun > T) && q.cd <= 0)) {
      if (n >= J.crew || w.en > 0 && p.res[p.Fuel] < w.en || Bite(w, k * (1 + n) * (1 + J.gain * n), e) >= e.hp) break;
      if (w.en > 0) p.res[p.Fuel] -= w.en;
      q.cd = w.cd;
      q.charge = 0;
      q.shotAt = T;
      n++;
      Say(new Ev { t = "join", id = q.id, to = u.id, x0 = q.x, y0 = q.y, x = u.x, y = u.y, fx = w.fx });
    }
    return n;
  }
  static readonly double[] Slit = [1.45, .8, 0]; // where the shots leave a bunker, seen in the direction of the target
  // Whoever sits in a bunker shoots out of it. The shots come from the house, so nobody can shoot back at the people
  void Garrison(Entity b) {
    int T = tick;
    Player P = players[b.pl];
    foreach (Entity u in b.inside!.ToArray()) {
      Weapon w = u.def.w![0];
      if (u.cd > 0) u.cd -= Rules.Dt;
      if (w.rg < 2 || u.cd > 0 || (T + u.id) % 5 != 0) continue;
      double rg = w.rg + Bunker.Rg, bd = 1e9;
      Entity? best = null;
      foreach (Entity e in Near(b.x, b.y, rg + High.Rg + b.r, e => e.kind != Kind.Node && !e.def.inert && e.def.trap == null && Hostile(b.pl, e.pl)
          && (e.def.air ? w.air : w.ground) && Sees(b.pl, e))) {
        double g = Gap(b, e), s = g + (e.doom >= e.hp ? Spread.Dead : 0) + (e.kind == Kind.Building && e.def.w == null ? Spread.Dead : 0);
        if (g <= rg + (Above(b, e) ? High.Rg : 0) && s < bd) { bd = s; best = e; }
      }
      if (best == null) continue;
      u.cd = w.cd * (u.stim > T ? .66 : 1) * (.95 + Rand() * .1);
      b.shotAt = T;
      b.shots++;
      Launch(b, best, w, (1 + .1 * P.atk) * (u.might == 0 ? 1 : u.might), b.pl, Slit);
    }
  }
  void Board(Entity b, Entity u) {
    Release(u);
    u.q = [];
    u.dead = true;
    u.tgt = 0;
    u.wp = false;
    u.litEnd = 0;
    u.x = b.x;
    u.y = b.y;
    byId.Remove(u.id);
    b.inside!.Add(u);
    Say(new Ev { t = "enter", id = u.id, to = b.id, x = b.x, y = b.y, pl = b.pl });
    Count();
  }
  /// <summary>Everybody out of a bunker. False if nobody was inside.</summary>
  public bool Empty(Entity? b) {
    if (b?.inside is not { Count: > 0 } l) return false;
    double far = b.dead ? .7 : b.def.size / 2.0 + .7;
    b.inside = [];
    for (int i = 0; i < l.Count; i++) {
      Entity u = l[i];
      double a = 1.2 + i / (double)l.Count * 6.283;
      var (x, y) = FreeSpot(b.x + M.Cos(a) * far, b.y + M.Sin(a) * far);
      u.dead = false;
      u.x = u.px = u.gx = x;
      u.y = u.py = u.gy = y;
      u.ang = a;
      u.best = 0;
      byId[u.id] = u;
      if (!list.Contains(u)) list.Add(u);
      Say(new Ev { t = "exit", id = u.id, to = b.id, x = x, y = y, pl = u.pl });
    }
    Count();
    return true;
  }
  void Launch(Entity u, Entity e, Weapon w, double k, int pl, double[]? mz = null, int size = 1) {
    bool low = !High.Lob(w.fx) && Above(e, u);
    if (low) k *= High.Up;
    if (u.kind == Kind.Unit && w.rg > 2) u.slope = low ? -1 : Above(u, e) ? 1 : 0;
    Hit hit = new() { w = w, src = u.id, pl = pl, mul = k, x0 = u.x, y0 = u.y };
    if (w.sweep > 0) { Land(hit, null, u.rx, u.ry); return; }
    Say(new Ev {
      t = "shot", hot = (int)u.hot, mz = mz ?? w.at, size = size, id = u.id, to = e.id, fx = w.fx, x = u.x, y = u.y, tx = e.x, ty = e.y, air = u.def.air, tair = e.def.air, v = w.v,
    });
    if (w.v == 0) {
      if (w.cone > 0) { Spray(u, e, hit); return; }
      Land(hit, e, e.x, e.y);
      // too fast to be seen, but it still tears up the ground
      if (w.fx == "shell") Say(new Ev { t = "hit", fx = w.fx, x = e.x, y = e.y, air = e.def.air, spl = w.spl });
      return;
    }
    double cut = Bite(w, k, e);
    e.doom += cut * w.n;
    for (int i = 0; i < w.n; i++) proj.Add(new Shot {
      w = w, src = u.id, pl = pl, mul = k, cut = cut, id = nextId++, x = u.x, y = u.y, x0 = u.x, y0 = u.y, to = e.id, tx = e.x, ty = e.y, air = e.def.air,
      a0 = u.def.air, big = u.r, wait = i * 3, side = i - (w.n - 1) / 2.0,
    });
  }
  // Some guns cannot be pointed backwards
  static bool Ahead(Entity u, Weapon w, Entity e) {
    if (w.arc == 0) return true;
    double a = M.Atan2(e.y - u.y, e.x - u.x) - u.ang;
    return Math.Abs(M.Atan2(M.Sin(a), M.Cos(a))) < w.arc;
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
      bool Within(Entity e) => Gap(u, e) <= w.rg + (Above(u, e) ? High.Rg : 0) && Ahead(u, w, e);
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
    if (w.pool != null && !p.air) zones.Add(new Zone { k = "pool", x = x, y = y, r = w.pool.r, end = tick + w.pool.t * Rules.Tick, dps = w.pool.dps, pl = p.pl, ground = true, hot = w.fx == "resin" });
    if (w.spl > 0) {
      bool air = e != null ? e.def.air : p.air;
      foreach (Entity t in Near(x, y, w.spl, t => t.kind != Kind.Node && Hostile(p.pl, t.pl) && t.def.air == air)) {
        double d = Math.Max(0, M.Hyp(t.x - x, t.y - y) - t.r);
        Hurt(t, p, t == e ? 1 : d < w.spl * .5 ? .75 : .45);
      }
    } else if (e != null && !e.dead) Hurt(e, p, 1);
    if (w.chain > 0 && e != null) Arc(p, e);
    if (w.line > 0 && e != null) Skewer(p, e);
  }
  // Pellets: everybody in a cone, and the farther away the fewer of them
  void Spray(Entity u, Entity e, Hit p) {
    Weapon w = p.w;
    double a = M.Atan2(e.y - u.y, e.x - u.x);
    if (w.bloom != null) Bloom(u, e.x, e.y, a, e.def.air, w);
    p.hx = e.x;
    p.hy = e.y;
    foreach (Entity t in Near(u.x, u.y, Reach(u, w, e) + u.r, t => t.kind != Kind.Node && Hostile(p.pl, t.pl) && t.def.air == e.def.air)) {
      double b = M.Atan2(t.y - u.y, t.x - u.x) - a, d = M.Hyp(t.x - u.x, t.y - u.y);
      if (t != e && Math.Abs(M.Atan2(M.Sin(b), M.Cos(b))) > w.cone + t.r / Math.Max(.5, d)) continue;
      Hurt(t, p, 1.25 - .7 * Math.Min(1, Math.Max(0, Gap(u, t)) / w.rg));
    }
  }
  // Lightning jumps on to whoever stands closest, and loses strength on the way
  void Arc(Hit p, Entity e) {
    List<Entity> met = [e];
    Entity from = e;
    double k = 1;
    for (int i = 0; i < p.w.chain; i++) {
      Entity? best = null;
      double bd = 9;
      foreach (Entity t in Near(from.x, from.y, 2.8, t => t.kind != Kind.Node && !t.def.inert && t.def.trap == null && Hostile(p.pl, t.pl) && !met.Contains(t))) {
        double d = M.Hyp(t.x - from.x, t.y - from.y);
        if (d < bd) { bd = d; best = t; }
      }
      if (best == null) return;
      k *= .7;
      Say(new Ev { t = "arc", id = from.id, to = best.id, x0 = from.x, y0 = from.y, x = best.x, y = best.y, fx = p.w.fx });
      met.Add(best);
      from = best;
      Hurt(best, p, k);
    }
  }
  // A slug that does not stop at the first one
  void Skewer(Hit p, Entity e) {
    Weapon w = p.w;
    double X = e.x - p.x0, Y = e.y - p.y0, L = M.Hyp(X, Y);
    if (L == 0) L = 1;
    double ux = X / L, uy = Y / L, far = w.rg * 1.2 + 1;
    foreach (Entity t in Near(p.x0 + ux * far / 2, p.y0 + uy * far / 2, far / 2, t => t != e && t.kind != Kind.Node && Hostile(p.pl, t.pl) && t.def.air == e.def.air)) {
      double a = t.x - p.x0, b = t.y - p.y0, k = a * ux + b * uy;
      if (k > 0 && k < far && Math.Abs(a * uy - b * ux) < t.r + .15) Hurt(t, p, w.line);
    }
  }
  readonly List<Shot> shards = [];
  // A missile that opens over its target
  void Shed(Shot p, Weapon b) {
    for (int i = 0; i < b.n; i++) {
      double a = (double)i / b.n * 6.283 + Rand() * .9, r = .7 + Rand() * .7;
      shards.Add(new Shot {
        w = b, src = p.src, pl = p.pl, mul = p.mul, id = nextId++, x = p.tx, y = p.ty, x0 = p.tx, y0 = p.ty, tx = p.tx + M.Cos(a) * r, ty = p.ty + M.Sin(a) * r, big = .3,
      });
    }
  }
  // Sets somebody on fire. Flames do not add up, the hotter ones win
  void Ignite(Entity e, Blaze f, int pl) {
    if (e.def.inert) return;
    bool old = e.litEnd > tick;
    e.litEnd = Math.Max(old ? e.litEnd : 0, tick + f.t * Rules.Tick);
    e.litDps = Math.Max(old ? e.litDps : 0, f.dps);
    e.litBy = pl;
  }
  void Smoulder(Entity e) {
    if (e.litEnd <= tick) e.litEnd = 0;
    else Damage(e, e.litDps / 4 * (e.kind == Kind.Building ? .5 : 1), 0, e.litBy);
  }
  /// <summary>What one hit of this weapon, k times as strong, does to e.</summary>
  double Bite(Weapon w, double k, Entity e) {
    Player P = players[e.pl];
    double d = w.dmg;
    foreach (var (t, more) in w.extra) if (e.def.Has(t)) d += more;
    double ar = Math.Max(0, e.def.ar + P.arm - (e.rustEnd > tick ? e.rust : 0));
    return Math.Max(1, d * k - (ar + (P.mode == "endure" && e.kind == Kind.Unit ? Mind.Armour : 0)));
  }
  public void Hurt(Entity e, Hit p, double k) {
    if (e.dead || e.def.inert) return;
    double d = Bite(p.w, p.mul * k, e);
    bool parry = false;
    if (e.def.block > 0 && !(e.stun > tick) && !double.IsNaN(p.x0)) { // the shield only covers the front
      double a = M.Atan2(p.y0 - e.y, p.x0 - e.x) - e.ang;
      parry = Math.Abs(M.Atan2(M.Sin(a), M.Cos(a))) < 1.2;
      if (parry) d *= 1 - e.def.block;
    }
    Say(new Ev { t = "hurt", id = e.id, by = p.src, x = p.hx, y = p.hy, d = d, fx = p.w.fx, parry = parry });
    Weapon w = p.w;
    if (w.blind > 0) e.blind = tick + w.blind * Rules.Tick;
    if (w.fire != null) Ignite(e, w.fire, p.pl);
    if (w.slow > 0 && e.kind == Kind.Unit && !e.def.Has(Tag.Massive)) e.slow = Math.Max(e.slow, tick + w.slow * Rules.Tick);
    if (w.rust > 0) { // acid eats armour, up to three points of it
      e.rust = Math.Min(3, (e.rustEnd > tick ? e.rust : 0) + w.rust);
      e.rustEnd = tick + 6 * Rules.Tick;
    }
    if (w.drink > 0 && Any(p.src) is Entity thirsty) thirsty.hp = Math.Min(thirsty.hpMax, thirsty.hp + d * w.drink);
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
    if (e.brace > tick || e.whirl > tick) d *= .5;
    if (e.ward > tick) d *= Orbit.Ward;
    if (e.shield > tick) d *= .4;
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
      Empty(e);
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
