using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>What only one faction can do: biomass, energy, wrecks, landings; and the three tiers with their favours.</summary>
public sealed partial class Sim {
  // The fallen: flesh feeds Mutants and Threshers, machines become wrecks
  void Fall(Entity e) {
    Def d = e.def;
    if (d.life > 0 || d.house != null || d.w?[0].suicide == true) return;
    bool mech = d.Has(Tag.Mech);
    if (!players.Any(p => !p.wild && (p.f == 'm' || p.f == (mech ? 's' : 'r')))) return;
    if (mech) { LeaveWreck(d, e.x, e.y, e.ang, tick + Wreck.Last * Rules.Tick); return; }
    double v = Math.Max(8, d.Price / d.pair * Growth.Part);
    if (Any(e.hurtBy) is Entity k && k.def.eat && Gap(k, e) < 1.5) { Feed(k, v * Grid.Meat, e.x, e.y); return; }
    remains.Add(new Remains { id = nextId++, x = e.x, y = e.y, v = v, max = v, end = tick + Growth.Last * Rules.Tick, born = tick });
    if (remains.Count > 140) remains.RemoveAt(Math.Max(0, remains.FindIndex(r => r.end < double.PositiveInfinity)));
  }
  void LeaveWreck(Def d, double x, double y, double ang, double end) {
    if (Blocked(x, y)) (x, y) = FreeSpot(x, y);
    if (map.reachable[Ci(x, y)] == 0) return;
    double v = d.Price * Wreck.Strip;
    remains.Add(new Remains { id = nextId++, x = x, y = y, v = v, max = v, end = end, born = tick, mech = true, def = d.id, ang = ang });
  }
  // Survivors: a Scavenger takes a wreck apart, or gets it running again
  void Salvage(Entity u, Order o) {
    Player p = players[u.pl];
    int T = tick;
    Remains? r = remains.Find(r => r.id == o.id && r.v > .01);
    void Done() { Next(u); Resume(u); }
    if (r == null) {
      Remains? n = o.how != "strip" ? null : remains.FindAll(r => r.mech && r.v > .01 && r.fix == 0 && M.Hyp(r.x - u.x, r.y - u.y) < 8)
        .Best((a, b) => M.Hyp(a.x - u.x, a.y - u.y) - M.Hyp(b.x - u.x, b.y - u.y));
      if (n != null) o.id = n.id; else Done();
      return;
    }
    Def d = Data.All[r.def!];
    if (M.Hyp(r.x - u.x, r.y - u.y) > d.r + u.r + .25) {
      if (Go(u, r.x, r.y, .1) || Jam(u, r.x, r.y, 4)) Done();
      return;
    }
    Face(u, M.Atan2(r.y - u.y, r.x - u.x));
    u.work = T;
    if (o.how == "fix") {
      if (!Data.Drivable(d)) { o.how = "strip"; return; }
      if (r.fix == 0) {
        if (p.sup + d.sup > p.cap) {
          Err(u.pl, "More supply needed for this machine");
          Done();
          return;
        }
        if (!Pay(u.pl, FixCost(d))) { Done(); return; }
      }
      r.fix += Rules.Dt / (d.t * .4);
      r.end = Math.Max(r.end, T + 200);
      if (r.fix < 1) return;
      r.v = 0;
      Entity m = Spawn(d, u.pl, r.x, r.y, r.ang);
      m.hp = m.hpMax * Wreck.Hp;
      Say(new Ev { t = "fixed", id = m.id, pl = u.pl, x = r.x, y = r.y, def = d.id });
      Count();
      Done();
    } else {
      double g = Math.Min(r.v, 10 * Rules.Dt);
      r.v -= g;
      p.res[0] += g;
      p.stats.fed += g;
    }
  }
  /// <summary>What it costs to get the wreck of a machine running again.</summary>
  public static double[] FixCost(Def d) => [Math.Ceiling(d.cost[0] * Wreck.Fix), Math.Ceiling(d.cost[1] * Wreck.Fix)];
  bool Tame(Entity e, int pl, bool force = false) {
    Player p = players[pl];
    if (!force && p.sup + e.def.sup > p.cap) return Err(pl, "More supply needed to keep it");
    Release(e);
    e.pl = pl;
    e.q = [];
    e.lift = e.tgt = e.hurtBy = 0;
    e.guard = e.wp = false;
    e.gx = e.x;
    e.gy = e.y;
    e.hurtAt = -999;
    e.hp = Math.Max(e.hp, e.hpMax * .5);
    Say(new Ev { t = "tame", id = e.id, pl = pl, x = e.x, y = e.y });
    Count();
    return true;
  }
  // Mutants: remains sink into the overgrowth as ore; elsewhere they heal whoever eats them, and make him grow
  void Digest() {
    int T = tick;
    foreach (Remains r in remains) {
      int own = creep[Ci(r.x, r.y)];
      if (own > 0 && r.fix == 0) {
        Player p = players[own - 1];
        double v = Math.Min(r.v, 2.5);
        r.v -= v;
        p.res[0] += v;
        p.stats.fed += v;
        r.sink = T;
      } else if (!r.mech) foreach (Entity u in Near(r.x, r.y, 1.4, e => e.kind == Kind.Unit && e.def.F == 'm' && !e.def.air && e.def.life == 0 && !e.def.worker
          && (e.hp < e.hpMax || e.stage < Growth.Stages) && T - e.hurtAt > 40 && T - e.shotAt > 40)) {
        double v = Math.Min(r.v, 2);
        if (v <= 0) break;
        r.v -= v;
        Say(new Ev { t = "feed", id = u.id, x = r.x, y = r.y });
        if (u.hp < u.hpMax) u.hp = Math.Min(u.hpMax, u.hp + v * Growth.Heal);
        else {
          u.fed += v;
          if (u.fed >= u.def.Price / u.def.pair * Growth.Meal) Bulk(u);
        }
      }
    }
    remains.RemoveAll(r => !(r.v > .01 && r.end > T));
  }
  void Bulk(Entity u) {
    double h = u.hpMax * (Growth.Hp - 1);
    u.fed = 0;
    u.stage++;
    u.scale *= Growth.Size;
    u.r *= Growth.Size;
    u.hpMax += h;
    u.hp += h;
    u.might = (u.might == 0 ? 1 : u.might) * Growth.Dmg;
    Say(new Ev { t = "bulk", id = u.id, pl = u.pl, x = u.x, y = u.y });
  }
  /// <summary>Room for pods, by overgrown land.</summary>
  public int Slots(int pl) => (int)Math.Min(Growth.Max, Growth.Base + Math.Floor(players[pl].land / Growth.Land));
  public List<Entity> Pods(int pl) => list.FindAll(e => e.uid != null && !e.dead && e.pl == pl);
  // A pod sprouts at the rally point if that is overgrown, otherwise next to the Motherheart
  bool Sprout(Entity b, Def d) {
    int pl = b.pl;
    Rally? r = b.rally;
    bool Own(double x, double y) => creep[Ci(x, y)] == pl + 1;
    List<Entity> pods = Pods(pl);
    double a = r != null ? M.Atan2(r.y - b.y, r.x - b.x) : 1.2;
    bool at = r != null && r.id == 0 && Own(r.x, r.y);
    var (x, y) = FreeSpot(at ? r!.x : b.x + M.Cos(a) * 3.6, at ? r!.y : b.y + M.Sin(a) * 3.6,
      (X, Y) => !Own(X, Y) || pods.Exists(p => M.Hyp(p.x - X, p.y - Y) < 1));
    Entity p = Build("m_pod", pl, x, y, false);
    p.uid = d.id;
    p.T = d.t;
    p.uidHome = b.id;
    p.hpMax = 60 + d.Price * .4;
    p.r = Math.Min(.9, .3 + d.r * .5);
    p.hp = p.hpMax * .3;
    Say(new Ev { t = "sprout", id = p.id, pl = pl, x = x, y = y });
    Count();
    return true;
  }
  void Hatch(Entity p) {
    Def d = Data.All[p.uid!];
    Rally? r = Get(p.uidHome)?.rally;
    Kill(p, -1, true);
    for (int i = 0; i < d.pair; i++) {
      Entity u = Spawn(d, p.pl, p.x + i * .5, p.y);
      u.from = p.uidHome;
      if (r != null && (r.id != 0 || M.Hyp(r.x - p.x, r.y - p.y) > 6)) Muster(u, r); else if (d.worker) Resume(u);
    }
    Say(new Ev { t = "trained", pl = p.pl, def = d.id, id = p.id });
    Count();
  }
  // Robots: energy. Current comes from the core, dynamos, taps and whatever the harvesters eat; every machine draws some
  void Power(Player p) {
    if (p.free) { p.res[1] = Math.Max(p.res[1], 80); return; } // troops without a base, supplied from far away
    double make = 0, need = 0, room = Grid.Store;
    bool head = false;
    foreach (Entity e in list) {
      if (e.dead || e.pl != p.id) continue;
      if (e.kind == Kind.Unit) { need += e.def.sup * Grid.Unit; continue; }
      if (e.prog < 1) continue;
      double m = Grid.Make(e.def.make);
      if (e.def.make == "tap") {
        Entity? n = Any(e.node);
        if (n != null && n.amt > 0) n.amt -= m / 2; else m = Grid.Dry;
      }
      make += m;
      head |= e.def.hq;
      if (e.def.make == "dynamo") room += Grid.Cell;
      if (e.jobs.Count > 0) need += Grid.Shop;
      if (e.def.w != null) need += Grid.Gun;
    }
    foreach (Entity e in posts) if (e.own == p.id && e.def.gives != null) make += e.def.gives[1];
    make *= p.income;
    Energy E = p.en;
    double was = E.volt;
    p.res[1] = Math.Min(Math.Max(room, p.res[1] - 5), p.res[1] + (make - need) / 2);
    E.room = room;
    E.make = make;
    E.need = need;
    E.eat += (E.got * 2 - E.eat) * .06;
    E.got = 0;
    // a swarm without its mind staggers
    bool dark = p.res[1] <= 0;
    if (dark) p.res[1] = 0;
    if (p.head == true && !head) Say(new Ev { t = "headless", pl = p.id });
    p.head = head;
    E.volt += (Math.Min(head ? 1 : Mind.Lost, dark ? Math.Max(Grid.Low, Math.Min(1, make / Math.Max(.1, need))) : 1) - E.volt) * .25;
    if (was >= .85 && E.volt < .85) Say(new Ev { t = "dark", pl = p.id });
  }
  // Elites: everything comes from orbit. Whoever is recalled heals up there and lands again
  public void SendPod(string def, int pl, double x, double y, Healed? state = null, int from = 0, double ang = 1, Rally? to = null) {
    Def d = Data.All[def];
    if (!d.air) (x, y) = FreeSpot(x, y, (X, Y) => drops.Exists(o => M.Hyp(o.x - X, o.y - Y) < d.r + .5));
    drops.Add(new Drop { def = def, pl = pl, x = x, y = y, at = tick + Orbit.Fall * Rules.Tick, id = nextId++, state = state, from = from, ang = ang, to = to });
    Say(new Ev { t = "drop", x = x, y = y, pl = pl, def = def });
  }
  void Fleet() {
    int T = tick;
    foreach (InOrbit o in orbit) if (T >= o.back) {
      o.done = true;
      Entity? h = Builds(o.pl, b => b.def.hq && b.prog >= 1).First();
      double x = o.x, y = o.y;
      if (h?.rally != null && players[o.pl].vis[Ci(h.rally.x, h.rally.y)] != 0) (x, y) = (h.rally.x, h.rally.y);
      else if (h != null) (x, y) = (h.x + 3.5, h.y + 3.5);
      SendPod(o.def, o.pl, x, y, o.state);
    }
    orbit.RemoveAll(o => o.done);
    for (int i = 0; i < drops.Count; i++) {
      Drop d = drops[i];
      if (T < d.at) continue;
      d.done = true;
      Def D = Data.All[d.def];
      Entity u = Spawn(D, d.pl, d.x, d.y, d.ang);
      u.from = d.from;
      if (d.state != null) {
        (u.scale, u.r, u.hpMax, u.might) = (d.state.scale, d.state.r, d.state.hpMax, d.state.might);
        u.hp = u.hpMax;
        u.ab["recall"] = T + Data.Abilities["recall"].cd * Rules.Tick;
      }
      Say(new Ev { t = "land", id = u.id, x = d.x, y = d.y, pl = d.pl, def = d.def });
      if (!D.air) foreach (Entity e in Near(d.x, d.y, Orbit.R, e => Hostile(d.pl, e.pl) && !e.def.air && !e.def.inert)) {
        Say(new Ev { t = "hurt", id = e.id, by = u.id, x = d.x, y = d.y, d = Orbit.Hit, fx = "smash" });
        Knock(e, d.x, d.y, 1.6);
        Damage(e, Orbit.Hit, u.id, d.pl);
      }
      if (d.to != null) Muster(u, d.to);
    }
    drops.RemoveAll(d => d.done);
  }
  // Energy for whoever has eaten something
  void Feed(Entity u, double v, double x, double y) {
    Player p = players[u.pl];
    v *= p.income;
    p.res[1] += v;
    p.stats.fed += v;
    p.en.got += v;
    u.ate = tick;
    Say(new Ev { t = "eat", id = u.id, x = x, y = y, v = v });
  }
  // The World Mammoth: every step, and every blow, is one for the living and one against them
  void Tread(Entity u, Tread W) {
    if (double.IsNaN(u.sx)) { u.sx = u.x; u.sy = u.y; u.trod = u.shots; }
    if (M.Hyp(u.x - u.sx, u.y - u.sy) < W.each && u.trod == u.shots) return;
    u.sx = u.x;
    u.sy = u.y;
    u.trod = u.shots;
    u.foot++;
    double s = (u.foot % 2 != 0 ? 1 : -1) * u.r * .42, x = u.x + M.Cos(u.ang) * u.r * .4 - M.Sin(u.ang) * s, y = u.y + M.Sin(u.ang) * u.r * .4 + M.Cos(u.ang) * s;
    foreach (Entity e in Near(u.x, u.y, W.r + u.r, e => e.Unit && e != u && !e.def.inert)) {
      if (e.pl == u.pl) { if (e.def.Has(Tag.Bio)) e.hp = Math.Min(e.hpMax, e.hp + W.heal); } else if (Hostile(u.pl, e.pl) && !e.def.air) Damage(e, W.dmg, u.id, u.pl);
    }
    if (u.foot % 2 == 0) {
      patches.Add(new Patch { id = $"t{u.id}.{u.foot}", x = u.x, y = u.y, cr = W.lawn, pl = u.pl, end = tick + W.last * Rules.Tick });
      creepDirty = true;
    }
    Say(new Ev { t = "tread", id = u.id, x = x, y = y, pl = u.pl, r = W.r + u.r });
  }
  // Last Breath: whatever lives there loses it, and the tree drinks half of that
  void Drink(Zone z, Entity e) {
    if (e.def.inert || e.kind == Kind.Node) return;
    double hurt = z.dps / 4 * (e.def.Has(Tag.Bio) ? 1 : 1.0 / 3), was = e.hp;
    Entity? tree = Get(z.sip);
    Damage(e, hurt, 0, Hostile(z.pl, e.pl) ? z.pl : -1);
    if (tree != null) tree.hp = Math.Min(tree.hpMax, tree.hp + Math.Max(0, was - e.hp) * .5);
  }
  // Fire and machines leave burnt ground: plants and overgrowth are gone, nothing grows back for a while
  int Burn(double x, double y, double r, double sec) {
    int n = 0;
    double end = tick + sec * Rules.Tick;
    for (int j = Math.Max(0, M.Floor(y - r)); j <= Math.Min(N - 1, y + r); j++) for (int i = Math.Max(0, M.Floor(x - r)); i <= Math.Min(N - 1, x + r); i++) {
      if (M.Hyp(i + .5 - x, j + .5 - y) > r) continue;
      int c = j * N + i;
      if (flora[c] != 0) {
        flora[c] = 0;
        floraVer++;
        n++;
      }
      if (creep[c] != 0) creepDirty = true;
      if (ash[c] < end) ash[c] = (int)end;
    }
    scars = end;
    return n;
  }
  // What lies under the drum of a harvester is gone
  void Munch(Entity u) {
    int T = tick;
    if (u.eatAt > T) return;
    double R = u.r + .55;
    Remains? r = remains.Find(r => !r.mech && r.v > .01 && M.Hyp(r.x - u.x, r.y - u.y) < R + .5);
    if (r != null) {
      double v = Math.Min(r.v, 6);
      r.v -= v;
      u.eatAt = T + 8;
      Feed(u, v * Grid.Meat, r.x, r.y);
      return;
    }
    for (int j = M.Floor(u.y - R); j <= u.y + R; j++) for (int i = M.Floor(u.x - R); i <= u.x + R; i++) {
      int c = j * N + i;
      if (c < 0 || c >= flora.Length || flora[c] == 0 || M.Hyp(i + .5 - u.x, j + .5 - u.y) > R) continue;
      Burn(i + .5, j + .5, .9, Grid.Ash);
      u.eatAt = T + 11;
      Feed(u, Grid.Plant, i + .5, j + .5);
      return;
    }
  }
  // Idle harvesters look for the next bush themselves
  bool Graze(Entity u) {
    int T = tick;
    if (u.fast > T) return false;
    if (u.food is not var (fr, fc, _, _) || (fr == null && flora[fc] == 0) || (fr != null && !(fr.v > .01))) {
      u.food = null;
      double bd = 13;
      foreach (Remains r in remains) if (!r.mech && !Blocked(r.x, r.y)) {
        double d = M.Hyp(r.x - u.x, r.y - u.y) - 3;
        if (d < bd) { bd = d; u.food = (r, 0, r.x, r.y); }
      }
      int x0 = M.Floor(u.x), y0 = M.Floor(u.y);
      for (int k = 0; k < 13 && k <= bd; k++) for (int j = -k; j <= k; j++) for (int i = -k; i <= k; i += Math.Abs(j) == k ? 1 : k > 0 ? 2 * k : 1) {
        int X = x0 + i, Y = y0 + j;
        if (X < 1 || Y < 1 || X >= N - 1 || Y >= N - 1 || flora[Y * N + X] == 0) continue;
        double d = M.Hyp(i, j);
        if (d < bd) { bd = d; u.food = (null, Y * N + X, X + .5, Y + .5); }
      }
      if (u.food == null) {
        u.fast = T + 60;
        if (!u.starved) { u.starved = true; Say(new Ev { t = "starved", id = u.id, pl = u.pl, x = u.x, y = u.y }); }
        return false;
      }
      u.best = 0;
    }
    u.starved = false;
    u.gx = u.x;
    u.gy = u.y;
    var (_, _, x, y) = u.food!.Value;
    if (Go(u, x, y, u.r + .2)) {
      if (T - u.ate > 60) u.food = null;
    } else if (Jam(u, x, y, 1)) { u.food = null; u.fast = T + 40; }
    return true;
  }
  // A dynamo goes up and takes friend and foe with it
  void Blast(Entity b, int pl) {
    Say(new Ev { t = "blast", x = b.x, y = b.y, r = Grid.Blast });
    foreach (Entity e in Near(b.x, b.y, Grid.Blast, e => e != b && !e.def.inert && !e.def.air)) {
      double d = (e.kind == Kind.Building ? Grid.BurnBuild : Grid.BurnUnit)
        * (1 - .5 * Math.Min(1, Math.Max(0, M.Hyp(e.x - b.x, e.y - b.y) - e.r) / Grid.Blast));
      Say(new Ev { t = "hurt", id = e.id, x = b.x, y = b.y, d = d, fx = "shell" });
      Damage(e, d, 0, pl);
    }
  }

  // ---------- tiers and favours ----------
  /// <summary>What somebody can build right now: the houses it takes, and a main building that is far enough.</summary>
  public bool May(int pl, Def d) => players[pl].open || (Has(pl, d.req) && players[pl].tier >= d.tier);
  /// <summary>The next tier of a main building, 0 if there is none.</summary>
  public static int NextTier(Entity b) => b.def.hq && b.tier < 3 ? b.tier + 1 : 0;
  public bool Raise(int bid, bool quiet = false) {
    Entity? b = Get(bid);
    int n = b != null && b.prog >= 1 ? NextTier(b) : 0;
    if (b == null || n == 0) return false;
    bool No(string m) => !quiet && Err(b.pl, m);
    string need = Tier.Req(b.def.F, n);
    if (b.jobs.Exists(j => j.tier > 0)) return No("Already in progress");
    if (!Has(b.pl, need)) return No($"Requires: {Data.All[need].n}");
    if (b.jobs.Count > 0) return No("Building is busy");
    if (!Pay(b.pl, Tier.Cost[n], quiet)) return false;
    b.jobs.Add(new Job { tier = n, T = Tier.T[n] });
    Say(new Ev { t = "raise", id = b.id, pl = b.pl, x = b.x, y = b.y, lvl = n });
    return true;
  }
  // It is done: thicker walls, better machines, and a favour that can be called in again and again
  void Raised(Entity b, int n) {
    Player p = players[b.pl];
    int old = p.tier;
    SetTier(b, n);
    Count();
    if (p.tier > old) foreach (Ability A in Data.Specials(p.f)) if (A.tier == n) p.ready[A.id] = tick + Tier.First * Rules.Tick;
    Say(new Ev { t = "tier", id = b.id, pl = b.pl, x = b.x, y = b.y, lvl = n, first = p.tier > old });
  }
  static void SetTier(Entity b, int n) {
    double more = Tier.Hp[n] - Tier.Hp[b.tier];
    b.tier = n;
    b.hpMax += more;
    b.hp += more;
  }
  /// <summary>Calls in a favour. It belongs to the player, not to a building: more bases do not make it come back faster.</summary>
  public bool Special(int pl, string ab, double x = 0, double y = 0) {
    Player p = players[pl];
    int T = tick;
    if (!Data.Abilities.TryGetValue(ab, out Ability? A) || A.tier == 0 || A.f![0] != p.f) return false;
    Entity? hq = Builds(pl, b => b.def.hq && b.prog >= 1).Best((a, b) => b.tier - a.tier);
    if (hq == null || p.tier < A.tier) return Err(pl, $"Requires: {Data.All[Data.Factions[p.f].hq].n} {Rules.Roman[A.tier]}");
    if (p.Ready(ab) > T) return Err(pl, "Not ready yet");
    if (A.en > 0 && p.res[1] < A.en) return Err(pl, $"Not enough {Data.Factions[p.f].second}");
    if (A.type == "self") (x, y) = (hq.x, hq.y);
    else if (!Inside(x, y)) return false;
    else if (!A.blind && p.vis[Ci(x, y)] == 0) return Err(pl, "You have to see the target");
    if (A.en > 0) p.res[1] -= A.en;
    p.ready[ab] = T + A.cd * Rules.Tick;
    Say(new Ev { t = "cast", ab = ab, id = hq.id, x = x, y = y, x0 = hq.x, y0 = hq.y, pl = pl, r = A.r });
    Zone Z(double from, double end, double dps, bool ground = false, bool slow = false) => new() {
      k = ab, x = x, y = y, r = A.r, from = from, end = end, dps = dps, pl = pl, ground = ground, slow = slow,
    };
    switch (ab) {
      case "overtime": p.rush = T + A.t * Rules.Tick; break;
      case "tunnel": After(1.4, () => Guests(pl, A.who!, x, y, A.t)); break;
      case "thunder":
        zones.Add(Z(T + 30, T + 30 + A.shells * 14, 1));
        for (int i = 0; i < A.shells; i++) {
          double a = Rand() * 6.283, d = i > 0 ? Math.Sqrt(Rand()) * (A.r - .8) : 0, X = x + M.Cos(a) * d, Y = y + M.Sin(a) * d;
          After(1.5 + i * .7, () => {
            Say(new Ev { t = "hit", fx = "shell", x = X, y = Y, spl = 2.1, big = true });
            Land(new Hit { w = new Weapon { dmg = A.dmg, spl = 2.1, fx = "shell", push = 1.6 }, pl = pl }, null, X, Y);
          });
        }
        break;
      case "bloom":
        patches.Add(new Patch { id = $"p{T}", x = x, y = y, cr = A.r, pl = pl, end = T + A.t * Rules.Tick });
        creepDirty = true;
        break;
      case "frenzy":
        foreach (Entity e in Near(x, y, A.r, e => e.kind == Kind.Unit && e.pl == pl && !e.def.worker)) {
          e.hp = Math.Min(e.hpMax, e.hp + e.hpMax * A.heal);
          e.stim = Math.Max(e.stim, T + A.t * Rules.Tick);
        }
        break;
      case "grasp":
        zones.Add(Z(T + 12, T + 12 + A.t * Rules.Tick, A.dps, true, true));
        After(.6, () => {
          foreach (Entity e in Near(x, y, A.r, e => e.kind == Kind.Unit && Hostile(pl, e.pl) && !e.def.air && !e.def.inert))
            e.held = tick + (e.def.Has(Tag.Massive) ? A.t / 2 : A.t) * Rules.Tick;
        });
        break;
      case "surge": p.res[1] += A.gain; break;
      case "cargo":
        zones.Add(Z(T + 30, T + 31, 1));
        After(1.5, () => {
          Say(new Ev { t = "impact", x = x, y = y, size = 2, pl = pl });
          foreach (Entity e in Near(x, y, A.r, e => Hostile(pl, e.pl) && !e.def.air && !e.def.inert)) {
            Say(new Ev { t = "hurt", id = e.id, x = x, y = y, d = A.dmg, fx = "smash" });
            Knock(e, x, y, 2.4);
            Damage(e, A.dmg, 0, pl);
          }
          Guests(pl, A.who!, x, y, A.t);
        });
        break;
      case "blackout":
        foreach (Entity e in Near(x, y, A.r, e => e.kind != Kind.Node && Hostile(pl, e.pl) && !e.def.inert))
          if (e.kind == Kind.Building || e.def.Has(Tag.Mech)) e.stun = T + (e.def.Has(Tag.Massive) ? A.t / 2 : A.t) * Rules.Tick;
          else e.blind = T + A.t * Rules.Tick;
        break;
      case "survey": eyes.Add(new Eye { pl = pl, x = x, y = y, r = A.r, end = T + A.t * Rules.Tick }); break;
      case "lance": zones.Add(Z(T + 30, T + 92, A.dps, true)); break;
      case "bulwark":
        zones.Add(Z(0, T + A.t * Rules.Tick, 0));
        foreach (Entity e in Near(x, y, A.r, e => e.kind != Kind.Node && e.pl == pl)) e.shield = T + A.t * Rules.Tick;
        break;
    }
    return true;
  }
  // Something that happens a little later
  void After(double seconds, Action run) => due.Add((tick + (int)M.Round(seconds * Rules.Tick), run));
  void Later() {
    if (due.Count > 0) {
      var now = due.FindAll(d => d.at <= tick);
      if (now.Count > 0) {
        due.RemoveAll(d => d.at <= tick);
        foreach (var (_, run) in now) run();
      }
    }
    if (eyes.Count > 0) eyes.RemoveAll(e => !(e.end > tick));
  }
  // Troops that only help out: they need no supply and leave again
  void Guests(int pl, string[] l, double x, double y, double t) {
    for (int i = 0; i < l.Length; i++) {
      double a = i / (double)l.Length * 6.283;
      var (X, Y) = FreeSpot(x + M.Cos(a) * 1.1, y + M.Sin(a) * 1.1);
      Entity u = Spawn(l[i], pl, X, Y, a);
      u.guest = true;
      u.die = tick + t * Rules.Tick;
      u.q = [new Order { t = Do.Attackmove, x = X, y = Y }];
    }
    Count();
  }
  // Places that are watched from orbit; nothing stays hidden there
  void Watched() {
    foreach (Eye o in eyes) foreach (Player p in players) if (p.ally == players[o.pl].ally)
      for (int y = Math.Max(0, M.Floor(o.y - o.r)); y <= Math.Min(N - 1, o.y + o.r); y++) for (int x = Math.Max(0, M.Floor(o.x - o.r)); x <= Math.Min(N - 1, o.x + o.r); x++)
        if (M.Hyp(x + .5 - o.x, y + .5 - o.y) <= o.r) p.vis[y * N + x] = p.seen[y * N + x] = 1;
  }
  void Exposed() {
    foreach (Eye o in eyes) foreach (Entity e in Near(o.x, o.y, o.r, e => e.kind != Kind.Node && Hidden(e) && Hostile(o.pl, e.pl)))
      foreach (Player p in players) if (p.ally == players[o.pl].ally) e.known |= 1u << p.id;
  }
}
