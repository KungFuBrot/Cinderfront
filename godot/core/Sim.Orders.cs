using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>The commands. Player, computer and missions all use the same.</summary>
public sealed partial class Sim {
  /// <summary>Gives an order to units, or puts it at the end of their queue.</summary>
  public void Command(IEnumerable<int> ids, Order o, bool queue = false) {
    List<Entity> us = ids.Select(Get).Where(u => u != null && u.kind == Kind.Unit).ToList()!;
    if (us.Count == 0) return;
    // a group is spread around the target point
    foreach (var (u, x, y) in o.Ground ? Formation(us, o.x, o.y) : us.Select(u => (u, o.x, o.y)).ToList()) {
      Order n = o.Copy();
      if (o.Ground) {
        n.x = x;
        n.y = y;
        n.size = us.Count;
        if (us.Count > 1) { n.viaX = o.x; n.viaY = o.y; }
        if (o.t == Do.Patrol) { n.x0 = u.x; n.y0 = u.y; }
      }
      if (o.t == Do.Gather && !u.def.worker || o.t == Do.Enter && !u.def.foot) {
        Entity e = Get(o.id)!;
        n.t = Do.Move;
        n.x = e.x;
        n.y = e.y;
      }
      if (u.def.house != null && o.t is not (Do.Move or Do.Land or Do.Stop)) { if (o.Ground) n.t = Do.Move; else continue; }
      if (o.t is Do.Repair or Do.Salvage && !(u.def.worker && u.def.F == 's')) continue;
      if (u.sieged && n.t is Do.Move or Do.Follow or Do.Attackmove or Do.Patrol) continue; // stays where it is and keeps firing
      if (!queue || o.t == Do.Stop) {
        Release(u);
        u.q = [];
        u.tgt = 0;
        u.wp = false;
        u.food = null;
        u.fast = 0;
        u.best = 0;
      }
      if (o.t == Do.Stop) {
        u.gx = u.x;
        u.gy = u.y;
        continue;
      }
      u.q.Add(n);
    }
  }
  public void Command(IEnumerable<Entity> us, Do t, double x = 0, double y = 0, int id = 0, bool queue = false)
    => Command(us.Select(u => u.id), new Order { t = t, x = x, y = y, id = id }, queue);

  // Whoever was digging makes room for the next one
  void Release(Entity u) {
    if (u.q.Count > 0 && u.q[0] is { t: Do.Gather } o) {
      Entity? n = Get(o.node != 0 ? o.node : o.id);
      if (n != null && n.busyBy == u.id) n.busyBy = 0;
    }
    u.mine = 0;
  }

  /// <summary>Why a building cannot stand there, or null if it can.</summary>
  public string? CanPlace(int pl, string id, double x, double y, bool ignoreFog = false, int self = 0) {
    Def d = Data.All[id];
    int s = d.size, x0 = (int)M.Round(x - s / 2.0), y0 = (int)M.Round(y - s / 2.0), W = N + 1;
    Player p = players[pl];
    if (x0 < 2 || y0 < 2 || x0 + s > N - 2 || y0 + s > N - 2) return "Outside the map";
    if (d.only && !p.open && list.Exists(e => (e.def == d || e.def?.house == id) && e.pl == pl && !e.dead && e.id != self)) return "You can only have one at a time";
    double h0 = map.H[y0 * W + x0];
    if (!d.steep) for (int j = 0; j <= s; j++) for (int i = 0; i <= s; i++) if (Math.Abs(map.H[(y0 + j) * W + x0 + i] - h0) > .05) return "Ground is not level";
    int lawn = 0;
    for (int j = 0; j < s; j++) for (int i = 0; i < s; i++) {
      int c = (y0 + j) * N + x0 + i;
      if (occ[c] != 0 || map.cliff[c] != 0) return "Space is blocked";
      if (map.reachable[c] == 0) return "Nobody can get there";
      if (!ignoreFog && p.seen[c] == 0) return "Area is unexplored";
      if (creep[c] != 0) lawn++;
    }
    if (d.hq) foreach (Entity e in list) if (e.kind == Kind.Node && e.t != "post" && !e.dead && M.Hyp(e.x - x, e.y - y) < 5.4) return "Too close to resources";
    if (p.open) return null; // the proving ground asks for no permits
    if (d.F == 'm' && !d.free && lawn < (d.near > 0 ? 1 : s * s)) return "Needs overgrown ground";
    if (d.tie > 0 && !list.Exists(e =>
        e.kind == Kind.Building && e.pl == pl && !e.dead && e.prog >= 1 && e.def.w == null && M.Hyp(e.x - x, e.y - y) < d.tie))
      return "Too far from your other buildings";
    if (d.trap != null) {
      List<Entity> T = list.FindAll(e => e.kind == Kind.Building && e.pl == pl && e.def.trap != null && !e.dead);
      if (T.Exists(e => M.Hyp(e.x - x, e.y - y) < 1.4)) return "Too close to another trap";
      if (T.Count >= Hide.Traps) return $"No more than {Hide.Traps} traps";
    }
    return null;
  }
  public bool Pay(int pl, double[] c, bool quiet = false) {
    Player p = players[pl];
    c = Data.Bill(p.f, c);
    string? no = p.res[0] < c[0] ? "ore" : p.res[1] < c[1] ? Data.Factions[p.f].second : null;
    if (no != null) return !quiet && Err(pl, $"Not enough {no}");
    p.res[0] -= c[0];
    p.res[1] -= c[1];
    return true;
  }
  public bool OrderBuild(int uid, string id, double x, double y, bool queue = false) {
    Entity? u = Get(uid);
    if (u == null) return false;
    Def d = Data.All[id];
    if (!May(u.pl, d)) return Err(u.pl, $"Requires: {Lacks(u.pl, d)}");
    string? bad = CanPlace(u.pl, id, x, y);
    if (bad != null) return Err(u.pl, bad);
    Command([uid], new Order { t = Do.Build, def = id, x = x, y = y }, queue);
    return true;
  }
  public bool Train(int bid, string uid, bool quiet = false) {
    Entity? b = Get(bid);
    Def d = Data.All[uid];
    if (b == null || b.prog < 1 || d.from != b.def.id) return false;
    Player p = players[b.pl];
    bool No(string m) => !quiet && Err(b.pl, m);
    bool pod = p.f == 'm' && !b.def.cradle;
    if (!May(b.pl, d)) return No($"Requires: {Lacks(b.pl, d)}");
    if (d.only && Taken(b.pl, uid)) return No($"Only one {d.n} at a time");
    if (pod ? Pods(b.pl).Count >= Slots(b.pl) : b.jobs.Count >= 5) return No(pod ? "No room for another pod: spread the overgrowth" : "Queue is full");
    if (p.sup + SupplyOf(d) > p.cap && !((d.only || b.def.cradle) && p.room))
      return No(p.cap >= Rules.MaxSupply ? "Supply limit reached" : $"More supply needed: {Data.All[Data.Factions[p.f].supply].n}");
    if (!Pay(b.pl, d.cost, quiet)) return false;
    if (pod) return Sprout(b, d);
    b.jobs.Add(new Job { u = uid, T = d.t });
    if (b.loop != null) b.loop = uid;
    Count();
    return true;
  }
  /// <summary>Super units: does the player have one already, on the field, in the making or on its way?</summary>
  public bool Taken(int pl, string id) => !players[pl].open
    && (list.Exists(e => !e.dead && e.pl == pl && (e.def.id == id || e.uid == id || e.jobs.Exists(j => j.u == id)))
      || drops.Exists(d => d.pl == pl && d.def == id) || orbit.Exists(d => d.pl == pl && d.def == id));
  public static double SupplyOf(Def d) => d.sup * d.pair + (d.withId != null ? Data.All[d.withId].sup * d.withN : 0);
  public bool Research(int bid, string up) {
    Entity? b = Get(bid);
    if (b == null || b.prog < 1 || !b.def.up) return false;
    Player p = players[b.pl];
    int l = p.Up(up);
    if (l >= Data.Upgrades[up].max || p.busy.Contains(up)) return false;
    if (p.tier <= l) return Err(b.pl, $"Requires: {Data.All[Data.Factions[p.f].hq].n} {Rules.Roman[l + 1]}");
    if (b.jobs.Count >= 5) return Err(b.pl, "Queue is full");
    if (!Pay(b.pl, Data.UpCost(l))) return false;
    p.busy.Add(up);
    b.jobs.Add(new Job { up = up, T = Data.UpTime(l) });
    return true;
  }
  /// <summary>Whoever has not learned an ability cannot use it.</summary>
  public bool Knows(Entity e, string ab) => e.kind == Kind.Building || e.def.F != players[e.pl].f || Data.Abilities[ab].free || players[e.pl].know.Contains(ab);
  public bool Study(int bid, string ab) {
    Entity? b = Get(bid);
    if (b == null) return false;
    Player p = players[b.pl];
    if (!Data.Study[p.f].TryGetValue(ab, out Lesson? l) || b.prog < 1 || l.at != b.def.id || p.know.Contains(ab) || p.busy.Contains(ab)) return false;
    if (p.tier < l.tier) return Err(b.pl, $"Requires: {Data.All[Data.Factions[p.f].hq].n} {Rules.Roman[l.tier]}");
    if (b.jobs.Count >= 5) return Err(b.pl, "Queue is full");
    if (!Pay(b.pl, l.cost)) return false;
    p.busy.Add(ab);
    b.jobs.Add(new Job { ab = ab, T = l.t });
    return true;
  }
  /// <summary>Gives up what a building is working on, the last thing if i is left out, or a building that is not finished.</summary>
  public void Cancel(int bid, int i = -1) {
    Entity? b = Get(bid);
    if (b == null) return;
    Player p = players[b.pl];
    if (b.prog < 1) {
      double[] c = Data.Bill(p.f, b.uid != null ? Data.All[b.uid].cost : b.def.cost);
      p.res[0] += Math.Floor(c[0] * .75);
      p.res[1] += Math.Floor(c[1] * .75);
      Kill(b, -1, true);
      return;
    }
    b.loop = null;
    if (i < 0) i = b.jobs.Count - 1;
    if (i < 0 || i >= b.jobs.Count) return;
    Job j = b.jobs[i];
    b.jobs.RemoveAt(i);
    double[] back = Data.Bill(p.f, j.u != null ? Data.All[j.u].cost : j.tier > 0 ? Tier.Cost[j.tier] : j.ab != null ? Data.Study[p.f][j.ab].cost : Data.UpCost(p.Up(j.up!)));
    p.res[0] += back[0];
    p.res[1] += back[1];
    if (j.up != null) p.busy.Remove(j.up);
    if (j.ab != null) p.busy.Remove(j.ab);
    Count();
  }
  public void SetRally(int bid, double x, double y, int id = 0) { if (Get(bid) is Entity b) b.rally = new Rally { x = x, y = y, id = id }; }

  /// <summary>Uses an ability. Those without a target affect the whole selection, the others the closest unit that is ready.</summary>
  public bool UseAbility(IEnumerable<int> ids, string ab, double x = 0, double y = 0, bool queue = false) {
    Ability A = Data.Abilities[ab];
    List<Entity> can = ids.Select(Get).Where(u => u != null && u.Can(ab)).ToList()!, ready = can.FindAll(u => u.Ready(ab) <= tick && !(u.kit > tick) && Knows(u, ab)); // nobody does anything while it lies there in pieces
    if (ready.Count == 0) {
      if (can.Count > 0 && !Knows(can[0], ab)) Err(can[0].pl, $"{A.n} has to be researched first");
      return false;
    }
    Player p = players[ready[0].pl];
    if (A.en > 0 && p.res[p.Fuel] < A.en) return Err(p.id, $"Not enough {(p.f == 's' ? "ore" : Data.Factions[p.f].second)}");
    if (A.ore > 0 && p.res[0] < A.ore) return Err(p.id, "Not enough ore");
    if (A.set) { Cast(ready[0], ab, ready[0].x, ready[0].y); return true; }
    if (A.type == "self") { foreach (Entity u in ready) Cast(u, ab, u.x, u.y); return true; }
    // buildings act at any distance
    if (ready[0].kind == Kind.Building) {
      Entity b = ready[0];
      if (ab == "sunfall") {
        if (p.seen[Ci(x, y)] == 0) return Err(b.pl, "Explore the target first");
      } else if (p.vis[Ci(x, y)] == 0) return Err(b.pl, "You have to see the target");
      Cast(b, ab, x, y);
      return true;
    }
    if (ab == "jump" && p.seen[Ci(x, y)] == 0) return Err(p.id, "Explore the target first");
    void Send(Entity u) {
      if (!queue) { Release(u); u.q = []; }
      u.q.Add(new Order { t = Do.Cast, ab = ab, x = x, y = y });
    }
    if (A.each) ready.ForEach(Send); else Send(ready.Best((a, b) => M.Hyp(a.x - x, a.y - y) - M.Hyp(b.x - x, b.y - y))!);
    return true;
  }

  // The flagship has gathered enough: it is gone here, and there
  void Leapt(Entity u) {
    double x = u.jump!.x, y = u.jump.y;
    Say(new Ev { t = "jump", id = u.id, x0 = u.x, y0 = u.y, x = x, y = y, pl = u.pl });
    u.x = u.px = u.gx = x;
    u.y = u.py = u.gy = y;
    u.wp = false;
    u.tgt = 0;
    u.jump = null;
  }
  // Somebody becomes something else and stays who it is: same number, same wounds, same orders. On the way down it comes as a blow
  void Morph(Entity u, Ability A) {
    Def d = Data.All[(u.def.jet ?? u.def.@base)!];
    u.def = d;
    (u.r, u.busy, u.cd, u.charge, u.guns, u.tgt, u.wp, u.best) = (d.r * u.scale, tick + A.t * Rules.Tick, Math.Max(u.cd, 1), 0, null, 0, false, 0);
    (u.v, u.vx, u.vy, u.gx, u.gy) = (0, 0, 0, u.x, u.y);
    if (d.air) return;
    After(1, () => {
      if (u.dead) return;
      Say(new Ev { t = "slam", id = u.id, x = u.x, y = u.y, r = A.r });
      foreach (Entity e in Near(u.x, u.y, A.r, e => Hostile(u.pl, e.pl) && !e.def.air && !e.def.inert)) {
        Say(new Ev { t = "hurt", id = e.id, by = u.id, x = u.x, y = u.y, d = A.dmg, fx = "smash" });
        Knock(e, u.x, u.y, 1.4);
        Damage(e, A.dmg, u.id, u.pl);
      }
    });
  }
  public void Cast(Entity u, string ab, double x, double y) {
    Ability A = Data.Abilities[ab];
    int T = tick;
    Player p = players[u.pl];
    if (A.en > 0) {
      if (p.res[p.Fuel] < A.en) return;
      p.res[p.Fuel] -= A.en;
    }
    if (A.ore > 0) p.res[0] -= A.ore;
    u.ab[ab] = T + A.cd * Rules.Tick;
    if (ab is "sear" or "dragonfire") {
      double a = M.Atan2(y - u.y, x - u.x);
      x = u.x + M.Cos(a) * A.rg;
      y = u.y + M.Sin(a) * A.rg;
    }
    Say(new Ev { t = "cast", ab = ab, id = u.id, x = x, y = y, x0 = u.x, y0 = u.y, pl = u.pl, r = A.r });
    void Hurts(Entity e, double d, string fx) {
      Say(new Ev { t = "hurt", id = e.id, by = u.id, x = u.x, y = u.y, d = d, fx = fx });
    }
    void AddZone(double seconds, bool ground, bool slow = false) => zones.Add(new Zone {
      k = ab, x = x, y = y, r = A.r, end = T + seconds, dps = A.dps, pl = u.pl, ground = ground, slow = slow, hot = ab == "pool" && u.def.w![0].fx == "resin",
    });
    switch (ab) {
      case "stim": if (u.hp > A.hp + 2) { u.hp -= A.hp; u.stim = T + 6 * Rules.Tick; } break;
      case "vent":
        foreach (Entity e in Near(u.x, u.y, A.r, e => Hostile(u.pl, e.pl) && !e.def.air)) {
          if (e.def.inert) continue;
          e.slow = T + 60;
          Hurts(e, A.dmg, "vent");
          Damage(e, A.dmg, u.id, u.pl);
        }
        break;
      case "snare": foreach (Entity e in Near(x, y, A.r, e => e.kind == Kind.Unit && Hostile(u.pl, e.pl))) e.snare = T + 100; break;
      case "leap": {
        double d = M.Hyp(x - u.x, y - u.y);
        if (d == 0) d = 1;
        double k = Math.Min(1, A.rg / d);
        while (k > .05 && !Clear(u.x, u.y, u.x + (x - u.x) * k, u.y + (y - u.y) * k, .1)) k *= .7;
        u.leap = new Leap { x0 = u.x, y0 = u.y, x = u.x + (x - u.x) * k, y = u.y + (y - u.y) * k };
        break;
      }
      case "pool": AddZone(100, true); break;
      case "detonate":
        Land(new Hit { w = u.def.w![0], src = u.id, pl = u.pl, mul = 1 + .1 * p.atk }, null, u.x, u.y);
        Kill(u, -1);
        break;
      case "stampede": u.dash = u.trample = T + 60; break;
      case "siege":
        u.sieged = !u.sieged;
        u.siegeAt = T;
        u.busy = T + 30;
        u.q = [];
        u.cd = Math.Max(u.cd, 1.5);
        u.gx = u.x;
        u.gy = u.y;
        break;
      case "dance": u.dash = u.whirl = T + A.t * Rules.Tick; break;
      case "morph": Morph(u, A); break;
      case "brood":
        for (int i = 0; i < 4; i++) {
          Entity b = Spawn("m_brood", u.pl, u.x + M.Cos(i * 1.57) * 1.2, u.y + M.Sin(i * 1.57) * 1.2, u.ang);
          b.q = u.q.Where(o => o.t == Do.Attackmove).Select(o => o.Copy()).ToList();
        }
        break;
      case "net":
        foreach (Entity e in Near(x, y, A.r, e => e.kind == Kind.Unit && Hostile(u.pl, e.pl))) {
          e.slow = T + 80;
          if (e.def.F == 'm' && !e.def.air && !e.def.Has(Tag.Massive) && e.def.life == 0 && e.def.sup <= Wreck.TameSup
              && (players[e.pl].wild || e.hp < e.hpMax * Wreck.Tame))
            Tame(e, u.pl);
        }
        break;
      case "hurl":
        foreach (Entity e in Near(u.x, u.y, A.r + u.r, e => Hostile(u.pl, e.pl) && !e.def.air && !e.def.inert)) {
          Hurts(e, A.dmg, "smash");
          Knock(e, u.x, u.y, 2.6);
          Damage(e, A.dmg, u.id, u.pl);
        }
        break;
      case "scorch": {
        int n = Burn(u.x, u.y, A.r, Grid.Ash);
        if (n > 0) Feed(u, n * Grid.Plant * .7, u.x, u.y);
        break;
      }
      case "brace": u.brace = T + 100; break;
      case "swarm": u.dash = T + 50; break;
      case "allguns": u.rage = T + 100; break;
      case "dominate": {
        Entity? e = Near(x, y, A.r, e => e.kind == Kind.Unit && Hostile(u.pl, e.pl) && !e.def.only && e.def.house == null && e.def.life == 0 && Sees(u.pl, e))
          .Best((a, b) => b.def.sup - a.def.sup);
        if (e != null && Tame(e, u.pl, true)) Say(new Ev { t = "mind", x0 = u.x, y0 = u.y, x = e.x, y = e.y, id = u.id, to = e.id });
        else {
          u.ab[ab] = T + 40;
          p.res[p.Fuel] += A.en;
        }
        break;
      }
      case "sap": foreach (Entity e in Near(u.x, u.y, A.r, e => e.Unit && e.pl == u.pl && !e.def.inert)) e.hp = Math.Min(e.hpMax, e.hp + e.hpMax * A.heal); break;
      case "wither":
        zones.Add(new Zone { k = ab, x = x, y = y, r = A.r, from = T + Rules.Tick, end = T + (1 + A.t) * Rules.Tick, dps = A.dps, pl = u.pl, sip = u.id });
        After(1.5, () => Burn(x, y, A.r, A.ash));
        foreach (Player q in players) if (Hostile(u.pl, q.id)) Say(new Ev { t = "marked", pl = q.id, x = x, y = y, ab = ab });
        break;
      case "scream":
        foreach (Entity e in Near(u.x, u.y, A.r + u.r, e => e.kind == Kind.Unit && Hostile(u.pl, e.pl) && !e.def.inert))
          if (e.def.Has(Tag.Mech)) e.slow = T + 80; else e.stun = T + (e.def.only ? 20 : 60);
        break;
      case "hunt" or "burn" or "endure":
        p.mode = ab;
        foreach (Entity b in Builds(u.pl, b => b.def.hq)) foreach (string a in new[] { "hunt", "burn", "endure" }) b.ab[a] = T + A.cd * Rules.Tick;
        break;
      case "recall": u.lift = T + Orbit.Up * Rules.Tick; break;
      case "cloak": u.veil = T + A.t * Rules.Tick; break;
      case "snipe": {
        Entity? e = Near(x, y, A.r, e => e.kind == Kind.Unit && Hostile(u.pl, e.pl) && !e.def.inert && Sees(u.pl, e)).Best((a, b) => {
          double c = b.def.cost[0] + b.def.cost[1] - a.def.cost[0] - a.def.cost[1];
          return c != 0 ? c : b.hp - a.hp;
        });
        if (e == null) {
          u.ab[ab] = T + 10;
          p.res[p.Fuel] += A.en;
          break;
        }
        u.shotAt = T;
        u.shots++;
        u.cd = u.def.w![0].cd;
        Say(new Ev { t = "shot", id = u.id, to = e.id, fx = "sniper", x = u.x, y = u.y, tx = e.x, ty = e.y, tair = e.def.air, big = true });
        Hurts(e, A.dmg, "sniper");
        Damage(e, A.dmg, u.id, u.pl);
        break;
      }
      case "strike": {
        double at = T + A.t * Rules.Tick;
        u.mark = new Laser { x = x, y = y, at = at, z = new Zone { k = ab, x = x, y = y, r = A.r, from = at, end = at, dps = 1, pl = u.pl, ground = true } };
        zones.Add(u.mark.z);
        u.aim = M.Atan2(y - u.y, x - u.x);
        foreach (Player q in players) if (Hostile(u.pl, q.id)) Say(new Ev { t = "marked", pl = q.id, x = x, y = y });
        break;
      }
      case "dawn": {
        Entity? e = Near(x, y, A.r, e => e.kind != Kind.Node && Hostile(u.pl, e.pl) && !e.def.inert && Sees(u.pl, e)).Best((a, b) => b.hp - a.hp);
        if (e == null) {
          u.ab[ab] = T + 10;
          p.res[p.Fuel] += A.en;
          break;
        }
        u.mark = new Laser { x = e.x, y = e.y, at = T + A.t * Rules.Tick, to = e.id, z = new Zone() };
        u.aim = M.Atan2(e.y - u.y, e.x - u.x);
        foreach (Player q in players) if (Hostile(u.pl, q.id)) Say(new Ev { t = "marked", pl = q.id, x = e.x, y = e.y });
        break;
      }
      case "unite": {
        Entity? e = Near(x, y, A.r, e => e.kind != Kind.Node && Hostile(u.pl, e.pl) && !e.def.inert && !e.def.air && Sees(u.pl, e)).Best((a, b) => b.hp - a.hp);
        if (e == null) {
          u.ab[ab] = T + 10;
          p.res[p.Fuel] += A.en;
          break;
        }
        double at = T + A.t * Rules.Tick;
        List<Entity> l = Near(u.x, u.y, A.link, q => q != u && q.pl == u.pl && q.def == u.def && q.mark == null && q.lend == 0 && !(q.stun > T) && q.lift == 0 && q.Ready(ab) <= T).Take(A.crew).ToList();
        foreach (Entity q in l) {
          q.ab[ab] = u.ab[ab];
          q.lend = u.id;
          q.lendEnd = q.busy = at + 2;
          q.v = q.vx = q.vy = 0;
        }
        u.mark = new Laser { x = e.x, y = e.y, at = at, to = e.id, crew = [.. l.Select(q => q.id)], z = new Zone() };
        u.aim = M.Atan2(e.y - u.y, e.x - u.x);
        u.v = u.vx = u.vy = 0;
        break;
      }
      case "ion":
        foreach (Entity e in Near(x, y, A.r, e => Hostile(u.pl, e.pl) && !e.def.inert))
          if (e.kind == Kind.Building || e.def.Has(Tag.Mech)) e.stun = T + (e.def.Has(Tag.Massive) ? 45 : 80); else e.slow = T + 80;
        break;
      case "sunfall": {
        double at = T + A.t * Rules.Tick;
        u.arm = T;
        nukes.Add(new Nuke { x0 = u.x, y0 = u.y, x = x, y = y, t0 = T, at = at, pl = u.pl, r = A.r });
        zones.Add(new Zone { k = ab, x = x, y = y, r = A.r, from = at, end = at, dps = 1, pl = u.pl });
        Say(new Ev { t = "launch", x0 = u.x, y0 = u.y, x = x, y = y, pl = u.pl });
        break;
      }
      case "sear": {
        double dx = (x - u.x) / A.rg, dy = (y - u.y) / A.rg;
        for (int i = 1; i <= A.rg; i++) Burn(u.x + dx * i, u.y + dy * i, .8, 20);
        foreach (Entity e in Near(u.x + dx * 4, u.y + dy * 4, 6, e => Hostile(u.pl, e.pl) && !e.def.air && !e.def.inert)) {
          double X = e.x - u.x, Y = e.y - u.y, k = X * dx + Y * dy;
          if (k < -e.r || k > A.rg + e.r || Math.Abs(X * dy - Y * dx) > A.r + e.r) continue;
          Hurts(e, A.dmg, "sweep");
          Damage(e, A.dmg, u.id, u.pl);
        }
        break;
      }
      case "dragonfire": {
        double dx = (x - u.x) / A.rg, dy = (y - u.y) / A.rg;
        List<(double x, double y)> line = [];
        for (int i = 2; i <= A.rg; i += 2) line.Add((u.x + dx * i, u.y + dy * i));
        foreach (Entity e in Near(u.x + dx * 5, u.y + dy * 5, 7, e => e.kind != Kind.Node && !e.def.inert && e != u)) {
          double X = e.x - u.x, Y = e.y - u.y, k = X * dx + Y * dy;
          if (k < -e.r || k > A.rg + e.r || Math.Abs(X * dy - Y * dx) > A.r + e.r) continue;
          if (Hostile(u.pl, e.pl)) {
            Hurts(e, A.dmg, "breath");
            Damage(e, A.dmg, u.id, u.pl);
          } else if (e.pl == u.pl && e.Unit && e.def.Has(Tag.Bio)) e.hp = Math.Min(e.hpMax, e.hp + A.heal);
        }
        foreach (var (X, Y) in line) zones.Add(new Zone { k = "blaze", x = X, y = Y, r = A.r, end = T + A.t * Rules.Tick, pl = u.pl, ground = true, lit = A.fire });
        int pl = u.pl;
        After(A.t, () => { foreach (var (X, Y) in line) Green(X, Y, A.lawn, A.last, pl); });
        break;
      }
      case "jump":
        u.jump = new Jump { x = Math.Max(2, Math.Min(N - 2, x)), y = Math.Max(2, Math.Min(N - 2, y)), t0 = T, at = T + A.t * Rules.Tick };
        u.v = u.vx = u.vy = 0;
        break;
      case "spores": AddZone(120, false, true); break;
      case "bombs" or "barrage": AddZone(32, true); break;
    }
  }
}
