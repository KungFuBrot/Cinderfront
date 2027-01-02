using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>What a unit does in one tick, bodies that push each other apart, sight, and the overgrowth.</summary>
public sealed partial class Sim {
  void Next(Entity u) {
    Release(u);
    if (u.q.Count > 0) u.q.RemoveAt(0);
    u.wp = false;
    u.tgt = 0;
    u.best = 0;
    u.gx = u.x;
    u.gy = u.y;
  }

  void StepUnit(Entity u) {
    int T = tick;
    Def d = u.def;
    if (u.die > 0 && T >= u.die) { Kill(u, -1, true); return; }
    if (u.move > 0) u.move--;
    if (u.fly != null) {
      double x = u.x + u.fly.x, y = u.y + u.fly.y;
      if (!Blocked(x, y)) { u.x = x; u.y = y; }
      if (--u.fly.n == 0) { u.fly = null; u.wp = false; }
      return;
    }
    if (u.stun > T) {
      if (u.mark != null) { u.mark.z.end = 0; u.mark = null; }
      u.lend = 0;
      return;
    }
    Player p = players[u.pl];
    if (p.still) return;
    if (u.lend != 0 && T > u.lendEnd) u.lend = 0;
    if (u.mark != null) {
      if (u.mark.to != 0 && byId.TryGetValue(u.mark.to, out Entity? e)) {
        // once the great gun burns, its beam has to travel
        Laser m = u.mark;
        double X = e.x - m.x, Y = e.y - m.y, L = M.Hyp(X, Y), s = m.end > 0 ? Math.Min(1, Data.Abilities["dawn"].speed * Rules.Dt / Math.Max(.01, L)) : 1;
        m.x += X * s;
        m.y += Y * s;
        m.air = e.def.air;
      }
      if (T >= u.mark.at) Rod(u);
    }
    if (u.lift > 0 && T >= u.lift) {
      double back = Math.Max(Orbit.Stay, (1 - u.hp / u.hpMax) / Orbit.Heal);
      orbit.Add(new InOrbit {
        def = d.@base ?? d.id, pl = u.pl, x = u.x, y = u.y, back = T + back * Rules.Tick,
        state = new Healed { scale = u.scale, r = u.r, hpMax = u.hpMax, might = u.might },
      });
      Say(new Ev { t = "beam", x = u.x, y = u.y, pl = u.pl, def = d.id });
      Kill(u, -1, true);
      return;
    }
    if (u.jump != null && T >= u.jump.at) Leapt(u);
    if (d.guns != null) Battery(u);
    if (d.aura > 0 && T % 5 == 0) foreach (Entity e in Near(u.x, u.y, d.aura, e => e.kind == Kind.Unit && e.pl == u.pl && e.def != d)) e.ward = T + 7;
    if (u.cd > 0) u.cd -= Rules.Dt;
    if (d.eat) Munch(u);
    if (d.F == 'm' && u.hp < u.hpMax) u.hp = Math.Min(u.hpMax, u.hp + (creep[Ci(u.x, u.y)] != 0 ? 3 : .5) * Rules.Dt);
    if (u.leap != null) {
      Leap L = u.leap;
      L.t += .1;
      double k = Math.Min(1, L.t);
      u.x = L.x0 + (L.x - L.x0) * k;
      u.y = L.y0 + (L.y - L.y0) * k;
      u.move = 2;
      if (k >= 1) {
        u.leap = null;
        u.gx = u.x;
        u.gy = u.y;
        u.wp = false;
      }
      return;
    }
    if (u.whirl > T && T % 5 == 0) {
      Ability A = Data.Abilities["dance"];
      foreach (Entity e in Near(u.x, u.y, A.r, e => Hostile(u.pl, e.pl) && !e.def.air && !e.def.inert)) {
        Say(new Ev { t = "hurt", id = e.id, by = u.id, x = u.x, y = u.y, d = 11, fx = "claw" });
        Damage(e, A.dps / 4, u.id, u.pl);
      }
    }
    if (u.trample > T && T % 5 == 0) foreach (Entity e in Near(u.x, u.y, u.r + .4, e => Hostile(u.pl, e.pl) && !e.def.air)) if (!e.def.inert) {
      Say(new Ev { t = "hurt", id = e.id, by = u.id, x = u.x, y = u.y, d = 14, fx = "smash" });
      Damage(e, 15, u.id, u.pl);
    }
    if (u.busy > T || d.house != null && u.q.Count == 0) return;
    if (!d.air && Blocked(u.x, u.y) && T % 3 == 0) {
      var (x, y) = FreeSpot(u.x, u.y);
      double L = M.Hyp(x - u.x, y - u.y);
      if (L == 0) L = 1;
      double s = Math.Min(L, .4);
      u.x += (x - u.x) / L * s;
      u.y += (y - u.y) / L * s;
    }
    if (d.heal != null && Mend(u)) return;
    if (u.q.Count == 0) { Idle(u); return; }
    Order o = u.q[0];
    switch (o.t) {
      case Do.Move: if (Go(u, o.x, o.y, .25, o) || Jam(u, o.x, o.y, o.size)) Next(u); break;
      case Do.Patrol:
      case Do.Attackmove:
        if (Fight(u) || T - u.salvo < 40) break; // nothing for the main gun, but the side guns are busy: stay
        if (Go(u, o.x, o.y, .25, o) || Jam(u, o.x, o.y, o.size)) {
          if (o.t == Do.Patrol) { (o.x, o.y, o.x0, o.y0) = (o.x0, o.y0, o.x, o.y); u.best = 0; } else Next(u);
        }
        break;
      case Do.Attack: {
        Entity? e = Get(o.id);
        if (e == null || !Engage(u, e)) Next(u);
        break;
      }
      case Do.Follow: {
        Entity? e = Get(o.id);
        if (e == null) Next(u); else if (!Fight(u, 0)) Go(u, e.x, e.y, u.r + e.r + 1);
        break;
      }
      case Do.Hold: {
        Entity? e = (T + u.id) % 4 != 0 ? Get(u.tgt) : Acquire(u);
        u.tgt = e?.id ?? 0;
        if (e != null) Engage(u, e, false);
        u.gx = u.x;
        u.gy = u.y;
        break;
      }
      case Do.Cast: {
        Ability A = Data.Abilities[o.ab!];
        double rg = A.rg + Math.Max(0, u.r - .8); // a giant reaches further than its middle
        if (u.sieged) { Next(u); break; }
        if (A.each || M.Hyp(o.x - u.x, o.y - u.y) <= rg) {
          u.ang = M.Atan2(o.y - u.y, o.x - u.x);
          Cast(u, o.ab!, o.x, o.y);
          u.busy = u.mark != null ? u.mark.at + 2 + (o.ab == "dawn" ? A.last * Rules.Tick : 0) : u.jump != null ? u.jump.at + 6 : T + 6;
          Next(u);
        } else Go(u, o.x, o.y, rg - .1);
        break;
      }
      case Do.Land: if (SetDown(u, o)) Next(u); break;
      case Do.Enter: {
        Entity? e = Get(o.id);
        if (e?.inside == null || e.pl != u.pl || e.prog < 1 || e.inside.Count >= e.def.hold) { Next(u); break; }
        if (Gap(u, e) > .5) Go(u, e.x, e.y, .1); else Board(e, u);
        break;
      }
      case Do.Gather: Gather(u, o); break;
      case Do.Salvage: Salvage(u, o); break;
      case Do.Build: {
        Def B = Data.All[o.def!];
        double reach = B.size / 2.0 + u.r + .7, dx = Math.Abs(u.x - o.x), dy = Math.Abs(u.y - o.y);
        if (Math.Max(dx, dy) > reach && !Jam(u, o.x, o.y, 9)) { Go(u, o.x, o.y, .1); break; }
        if (Math.Max(dx, dy) > reach + 2) { Next(u); break; }
        string? bad = CanPlace(u.pl, o.def!, o.x, o.y);
        if (bad != null || !Pay(u.pl, B.cost)) {
          if (bad != null) Err(u.pl, bad);
          Next(u);
          Resume(u);
          break;
        }
        Entity b = Build(o.def!, u.pl, o.x, o.y, false);
        Say(new Ev { t = "place", id = b.id, pl = u.pl, x = b.x, y = b.y, def = o.def });
        if (d.F == 'm') { Kill(u, -1, true); break; }
        Next(u);
        if (d.F == 's') u.q.Insert(0, new Order { t = Do.Repair, id = b.id }); else Resume(u);
        break;
      }
      case Do.Repair: {
        Entity? e = Get(o.id);
        if (e == null || (e.kind == Kind.Unit && !e.def.Has(Tag.Mech)) || (e.prog >= 1 && e.hp >= e.hpMax)) {
          Next(u);
          Resume(u);
          break;
        }
        if (Gap(u, e) > .5) { Go(u, e.x, e.y, .1); break; }
        Face(u, M.Atan2(e.y - u.y, e.x - u.x));
        u.work = T;
        if (e.prog < 1) e.crew = T;
        else if (p.res[0] > 1) { e.hp = Math.Min(e.hpMax, e.hp + 20 * Rules.Dt); p.res[0] -= Rules.Dt * 1.2; }
        break;
      }
      default: Next(u); break;
    }
  }

  // Back to work after something else
  void Resume(Entity u) {
    if (u.q.Count == 0 && Get(u.last) != null) u.q = [new Order { t = Do.Gather, id = u.last }];
    else if (u.q.Count == 0 && u.def.worker && ClosestOre(u, false, 25) is Entity o) u.q = [new Order { t = Do.Gather, id = o.id }];
  }

  // Crowded destination: accept being close once progress stops
  bool Jam(Entity u, double x, double y, int size) {
    double D = M.Hyp(x - u.x, y - u.y);
    if (u.best == 0 || D < u.best - .25) {
      u.best = D;
      u.bestAt = tick;
      return false;
    }
    double wait = tick - u.bestAt;
    return (wait > 14 && D < 1 + Math.Sqrt(size == 0 ? 1 : size) * u.r * 1.3) || (wait > 240 && D < 9);
  }

  bool Fight(Entity u, double extra = 1.5) {
    Entity? e = Get(u.tgt);
    bool lost = !Valid(u, e);
    // whoever has just lost a target looks for the next one at once, instead of walking on
    if (lost ? u.tgt != 0 || (tick + u.id) % 4 == 0 : (tick + u.id) % 8 == 0) {
      e = Acquire(u, extra);
      u.tgt = e?.id ?? 0;
    } else if (lost) e = null;
    return e != null && Engage(u, e);
  }

  void Idle(Entity u) {
    if (u.def.worker) {
      if (Get(u.hurtBy) is Entity e && tick - u.hurtAt < 40 && Gap(u, e) < 2) Engage(u, e);
      return;
    }
    if (Fight(u, .5)) return;
    if (u.def.eat && u.def.sup < 5 && Graze(u)) return;
    if (tick - u.hurtAt < 30 && !u.sieged && Get(u.hurtBy) is Entity by && Valid(u, by)) { Engage(u, by); return; }
    if (!u.sieged && M.Hyp(u.x - u.gx, u.y - u.gy) > 2.5) {
      if (Go(u, u.gx, u.gy, 1) || Jam(u, u.gx, u.gy, 20)) {
        u.gx = u.x;
        u.gy = u.y;
        u.best = 0;
      }
    }
  }

  bool Mend(Entity u) {
    Heal H = u.def.heal!;
    int T = tick;
    Entity? e = Get(u.mendId);
    if (e == null || e.hp >= e.hpMax || Gap(u, e) > H.rg + 4 || T % 10 == 0) {
      e = Near(u.x, u.y, H.rg + 4, e => e.kind == Kind.Unit && e.pl == u.pl && e != u && e.hp < e.hpMax && e.def.heal == null)
        .Best((a, b) => a.hp / a.hpMax - b.hp / b.hpMax);
      u.mendId = e?.id ?? 0;
    }
    if (e == null || u.q.Count > 0 && u.q[0].t == Do.Move) { u.mendId = 0; return false; }
    if (Gap(u, e) > H.rg) Go(u, e.x, e.y);
    else {
      Face(u, M.Atan2(e.y - u.y, e.x - u.x));
      e.hp = Math.Min(e.hpMax, e.hp + H.rate * Rules.Dt);
      u.work = T;
      if (T % 6 == 0) Say(new Ev { t = "heal", id = u.id, to = e.id });
    }
    u.gx = u.x;
    u.gy = u.y;
    return true;
  }

  void Gather(Entity u, Order o) {
    Player p = players[u.pl];
    if (u.load > 0) {
      Entity? hq = null;
      double bd = 1e9;
      foreach (Entity e in list) if (e.kind == Kind.Building && e.pl == u.pl && e.def.hq && e.prog >= 1 && !e.dead) {
        double D = M.Hyp(e.x - u.x, e.y - u.y);
        if (D < bd) { bd = D; hq = e; }
      }
      if (hq == null) return;
      if (Gap(u, hq) > .35) { Go(u, hq.x, hq.y, .1); return; }
      double sum = u.load * p.income;
      p.res[0] += sum;
      p.stats.mined += sum;
      u.load = 0;
      return;
    }
    Entity? n = Get(o.node != 0 ? o.node : o.id);
    if (n == null || n.t != "ore") {
      n = ClosestOre(u, true, 14) ?? ClosestOre(u, false, 30);
      if (n == null) { Next(u); return; }
      o.id = o.node = n.id;
    }
    u.last = o.id;
    if (Gap(u, n) > .3) { Go(u, n.x, n.y, .1); return; }
    if (n.busyBy != 0 && n.busyBy != u.id && Get(n.busyBy) != null) {
      if ((tick + u.id) % 15 == 0 && ClosestOre(u, true, 9) is Entity m) o.node = m.id;
      return;
    }
    n.busyBy = u.id;
    u.work = tick;
    u.mine += Rules.Dt;
    Face(u, M.Atan2(n.y - u.y, n.x - u.x));
    if (u.mine < 2) return;
    u.mine = 0;
    n.busyBy = 0;
    double amt = Math.Min(5, n.amt);
    n.amt -= amt;
    u.load = amt;
    if (n.amt <= 0) {
      n.dead = true;
      byId.Remove(n.id);
      occ[Ci(n.x, n.y)] = 0;
      ver++;
      ClearFields();
      Say(new Ev { t = "mined", id = n.id });
    }
  }

  readonly List<(Entity u, Entity e, double wu, double we)> pairs = [];
  void Separate() {
    int T = tick;
    pairs.Clear();
    static bool Ghost(Entity u) => u.def.worker && u.q.Count > 0 && u.q[0].t == Do.Gather;
    // shooters who have a target in reach keep their distance: those behind may push them aside, but not forward
    bool Posted(Entity a) => a.post >= T - 1;
    double Heavy(Entity a) => (a.sieged || a.brace > T || a.q.Count > 0 && a.q[0].t == Do.Hold ? 50 : Posted(a) ? 3 : 1) * a.r * a.r * (a.move > 0 ? 1 : 1.5);
    foreach (Entity u in list) if (u.kind == Kind.Unit && !u.dead && !Ghost(u))
      foreach (Entity e in Near(u.x, u.y, u.r + .15, e => e.kind == Kind.Unit && e.id > u.id && !Ghost(e))) {
        if (e.def.air == u.def.air) pairs.Add((u, e, Heavy(u), Heavy(e)));
        // giants do not hang inside each other either: whoever flies makes room, unless it only passes over
        else if (u.r > .9 && e.r > .9 && u.r + e.r > 2.6) {
          Entity over = u.def.air ? u : e;
          if (over.q.Count == 0 || over.q[0].t is not (Do.Cast or Do.Move)) pairs.Add(u.def.air ? (u, e, 0, 1) : (u, e, 1, 0));
        }
      }
    for (int it = 0; it < 3; it++) foreach (var (u, e, wu, we) in pairs) {
      double dx = e.x - u.x, dy = e.y - u.y, d = M.Hyp(dx, dy), o = u.r + e.r - d;
      if (o <= .01) continue;
      if (d < .01) {
        dx = Rand() - .5;
        dy = Rand() - .5;
        d = M.Hyp(dx, dy);
        if (d == 0) d = 1;
      }
      double s = Math.Min(o, .3) * .4;
      Shift(u, dx / d * s * (we / (wu + we)) * -1, dy / d * s * (we / (wu + we)) * -1);
      Shift(e, dx / d * s * (wu / (wu + we)) * 1, dy / d * s * (wu / (wu + we)) * 1);
    }
    void Shift(Entity a, double X, double Y) {
      if (Posted(a)) {
        double c = M.Cos(a.aim), n = M.Sin(a.aim), f = Math.Max(0, X * c + Y * n);
        X -= f * c;
        Y -= f * n;
      }
      double x = a.x + X, y = a.y + Y;
      if (a.def.air ? Inside(x, y) : !Blocked(x, y)) { a.x = x; a.y = y; }
    }
  }

  // ---------- sight ----------
  public void Vision() {
    foreach (Player p in players) {
      bool all = p.watch || p.open;
      Array.Fill(p.vis, all ? (byte)1 : (byte)0);
      if (all) Array.Fill(p.seen, (byte)1);
    }
    foreach (Entity e in list) {
      if (e.dead || e.pl < 0) continue;
      e.z = Height(e.x, e.y);
      Look(e, e.pl, e.prog < 1 ? 3 : e.def.si, e.def.air ? 99 : e.z + Rules.Level * .6);
    }
    foreach (Entity e in posts) if (e.own >= 0) Look(e, e.own, e.def.si, e.def.id == "x_mast" ? 99 : e.z + Rules.Level * .6);
    foreach (Entity e in list) if (e.kind == Kind.Building && e.def.trap == null)
      foreach (Player p in players) if (p.vis[Ci(e.x, e.y)] != 0) e.spot |= 1u << p.id;
    foreach (Entity e in list) if (!e.dead && e.kind != Kind.Node && Hidden(e)) {
      e.known = 0;
      foreach (Entity o in Near(e.x, e.y, Hide.Tower, o => Hostile(o.pl, e.pl) && o.def.trap == null
          && (o.kind == Kind.Building ? o.def.w != null && o.prog >= 1 : M.Hyp(o.x - e.x, o.y - e.y) < (o.def.nose > 0 ? o.def.nose : Hide.Near) + o.r)))
        foreach (Player p in players) if (p.ally == players[o.pl].ally) e.known |= 1u << p.id;
    }
  }
  // What the side of a player sees from a place: everything within R that is not higher than h
  void Look(Entity e, int pl, double R, double h) {
    int ally = players[pl].ally, W = N + 1;
    int x0 = Math.Max(0, M.Floor(e.x - R)), x1 = Math.Min(N - 1, M.Floor(e.x + R)), y0 = Math.Max(0, M.Floor(e.y - R)), y1 = Math.Min(N - 1, M.Floor(e.y + R));
    foreach (Player p in players) if (p.ally == ally) for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
      double dx = x + .5 - e.x, dy = y + .5 - e.y;
      if (dx * dx + dy * dy <= R * R && map.H[y * W + x] <= h) { p.vis[y * N + x] = 1; p.seen[y * N + x] = 1; }
    }
  }

  // The overgrowth spreads, withers, and grows bushes; burnt ground stays bare
  void Grow() {
    int T = tick;
    List<Entity> houses = list.FindAll(e => e.kind == Kind.Building && e.def.creep > 0 && !e.dead && e.prog >= 1);
    patches.RemoveAll(q => !(q.end > T));
    bool any = houses.Count + patches.Count > 0, changed = creepDirty;
    if (T % 200 == 0) foreach (Entity e in list) if (e.kind == Kind.Building && e.def.F == 'r' && !e.dead) Burn(e.x, e.y, e.r + 1.7, 12);
    foreach (Entity b in houses) if (b.cr < b.def.creep) { b.cr = Math.Min(b.def.creep, b.cr + .35); changed = true; }
    if (any && T % 100 == 0 && scars > T - 200) changed = true; // ash turns back into soil
    for (int i = 0; i < 9 && any; i++) {
      int x = 1 + M.Floor(Rand() * (N - 2)), y = 1 + M.Floor(Rand() * (N - 2)), c = y * N + x;
      if (creep[c] == 0 || flora[c] != 0 || occ[c] != 0) continue;
      int n = 0;
      for (int j = -2; j <= 2; j++) for (int k = -2; k <= 2; k++) {
        int q = (y + j) * N + x + k;
        if (q >= 0 && q < flora.Length && flora[q] != 0) n++;
      }
      if (n < 25 * Growth.Bush) { flora[c] = 1; floraVer++; }
    }
    string sig = string.Join(",", houses.Select(b => b.id.ToString()).Concat(patches.Select(p => p.id)));
    if (!changed && sig == creepSig) return;
    creepSig = sig;
    creepDirty = false;
    Array.Clear(creep);
    creepVer++;
    foreach (Player p in players) p.land = 0;
    void Spread(double bx, double by, double cr, int pl) {
      for (int y = Math.Max(0, M.Floor(by - cr)); y < Math.Min(N, by + cr); y++) for (int x = Math.Max(0, M.Floor(bx - cr)); x < Math.Min(N, bx + cr); x++) {
        int c = y * N + x;
        double d = M.Hyp(x + .5 - bx, y + .5 - by), wob = M.Sin(x * 1.7 + y * 2.3) * .7;
        if (d < cr + wob && creep[c] == 0 && map.cliff[c] == 0 && ash[c] <= T) {
          creep[c] = (byte)(pl + 1);
          players[pl].land++;
        }
      }
    }
    foreach (Entity b in houses) Spread(b.x, b.y, b.cr, b.pl);
    foreach (Patch p in patches) Spread(p.x, p.y, p.cr, p.pl);
  }
}
