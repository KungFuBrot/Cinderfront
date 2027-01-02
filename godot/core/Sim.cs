using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>
/// The whole state of a match and its rules. Twenty ticks per second, the same result for the same seed on every machine, no drawing and no
/// input: view, interface, computer player and tests all use the same commands. This file holds the state, creation and the tick.
/// </summary>
public sealed partial class Sim {
  public readonly Terrain map;
  public readonly int N;
  public int tick, nextId = 1;
  public List<Entity> list = [];
  public readonly Dictionary<int, Entity> byId = [];
  public List<Shot> proj = [];
  public List<Zone> zones = [];
  public List<Remains> remains = [];
  public List<Drop> drops = [];
  public List<InOrbit> orbit = [];
  public List<Nuke> nukes = [];
  public List<Patch> patches = [];
  public List<(int at, Action run)> due = [];
  public readonly List<Entity> posts = [];
  public List<Marker> markers = [];
  public readonly List<Ev> events = [];
  /// <summary>Told about every bit of damage: who did it, his player, how much, to whom.</summary>
  public Action<int, int, double, Entity>? log;
  public readonly Player[] players;
  /// <summary>Per cell: who stands there; overgrown by player n - 1; plants; burnt until this tick.</summary>
  public readonly int[] occ, ash;
  public readonly byte[] creep, flora;
  public int ver, creepVer, floraVer;
  bool creepDirty;
  string? creepSig;
  double scars = double.NegativeInfinity;
  readonly Rng rng;
  readonly Dictionary<int, List<Entity>> grid = [];
  readonly Stack<List<Entity>> spare = new();

  public Sim(Terrain map, IReadOnlyList<PlayerOptions> players, uint seed = 1) {
    this.map = map;
    N = map.N;
    rng = new Rng(seed);
    occ = new int[N * N];
    ash = new int[N * N];
    creep = new byte[N * N];
    flora = (byte[])map.flora.Clone();
    this.players = players.Select((p, i) => new Player {
      id = i, f = p.faction[0], ally = p.ally ?? i, name = p.name ?? Data.Factions[p.faction[0]].name, res = (double[])Data.Bill(p.faction[0], p.res).Clone(),
      color = p.color ?? -1, income = p.income, vis = new byte[N * N], seen = new byte[N * N], wild = p.wild, free = p.free, watch = p.watch,
      dev = p.dev, open = p.open, rich = p.rich, tier = p.tier, start = p.tier, dmgTaken = p.dmgTaken,
      know = Data.Study[p.faction[0]].Values.Where(l => p.know || l.tier < p.tier).Select(l => l.ab).ToHashSet(),
    }).ToArray();
    foreach (NodeSite n in map.nodes) {
      Entity e = Add(new Entity { kind = Kind.Node, t = n.t, x = n.x, y = n.y, amt = n.amt, max = n.amt, r = .6 });
      occ[Ci(n.x, n.y)] = e.id;
    }
    foreach (PostSite p in map.posts) AddPost(p.id, p.x, p.y);
    foreach (WreckSite w in map.wrecks) LeaveWreck(Data.All[w.def], w.x, w.y, w.a, double.PositiveInfinity);
  }

  // ---------- helpers ----------
  public double Rand() => rng.Next();
  public int Ci(double x, double y) => M.Floor(y) * N + M.Floor(x);
  public bool Inside(double x, double y) => x >= 1 && y >= 1 && x < N - 1 && y < N - 1;
  public bool Blocked(double x, double y) {
    if (!Inside(x, y)) return true;
    int c = Ci(x, y);
    return map.cliff[c] != 0 || occ[c] != 0;
  }
  public double Height(double x, double y) => map.Height(x, y);
  Entity Add(Entity e) {
    e.id = nextId++;
    e.px = e.x;
    e.py = e.y;
    list.Add(e);
    byId[e.id] = e;
    return e;
  }
  public Entity? Get(int id) => id != 0 && byId.TryGetValue(id, out Entity? e) && !e.dead ? e : null;
  Entity? Any(int id) => byId.TryGetValue(id, out Entity? e) ? e : null;
  public void Say(Ev e) => events.Add(e);
  public bool Hostile(int a, int b) => a >= 0 && b >= 0 && players[a].ally != players[b].ally;
  void Stamp(double x, double y, int s, int id) {
    int x0 = (int)M.Round(x - s / 2.0), y0 = (int)M.Round(y - s / 2.0);
    for (int j = 0; j < s; j++) for (int i = 0; i < s; i++) occ[(y0 + j) * N + x0 + i] = id;
    ver++;
    ClearFields();
  }
  public List<Entity> Units(int pl, Func<Entity, bool>? f = null) {
    List<Entity> l = [];
    foreach (Entity e in list) if (e.kind == Kind.Unit && !e.dead && e.pl == pl && (f == null || f(e))) l.Add(e);
    return l;
  }
  /// <summary>Houses of a player, not his traps.</summary>
  public List<Entity> Builds(int pl, Func<Entity, bool>? f = null) {
    List<Entity> l = [];
    foreach (Entity e in list) if (e.kind == Kind.Building && !e.dead && e.pl == pl && e.def.trap == null && (f == null || f(e))) l.Add(e);
    return l;
  }
  public bool Has(int pl, string? id) => id == null || players[pl].have.GetValueOrDefault(id) > 0;
  public bool Has(int pl, string[] ids) { foreach (string i in ids) if (!Has(pl, i)) return false; return true; }
  /// <summary>Name of the first building that is missing, or of the tier.</summary>
  public string? Lacks(int pl, Def d) {
    foreach (string i in d.req) if (!Has(pl, i)) return Data.All[i].n;
    return players[pl].tier < d.tier ? $"{Data.All[Data.Factions[players[pl].f].hq].n} {Rules.Roman[d.tier]}" : null;
  }
  /// <summary>Traps and cloaked units.</summary>
  public bool Hidden(Entity e) => e.def?.trap != null ? e.prog >= 1 && !(e.open > tick) : e.veil > tick && tick - e.shotAt > Hide.Shot;
  public bool Sees(int pl, Entity e) => e.pl == pl
    || (players[pl].vis[Ci(e.x, e.y)] != 0 && (!Hidden(e) || (e.known >> pl & 1) != 0 || !Hostile(pl, e.pl)));
  /// <summary>Distance between hulls.</summary>
  public double Gap(Entity u, Entity e) {
    if (e.kind == Kind.Building) {
      double s = e.def.size / 2.0, dx = Math.Max(0, Math.Abs(u.x - e.x) - s), dy = Math.Max(0, Math.Abs(u.y - e.y) - s);
      return M.Hyp(dx, dy) - (u.kind == Kind.Building ? u.def.r : u.r);
    }
    return M.Hyp(u.x - e.x, u.y - e.y) - u.r - e.r;
  }
  /// <summary>Units and buildings around a place that fulfil a condition. As they stood at the beginning of the tick.</summary>
  public List<Entity> Near(double x, double y, double r, Func<Entity, bool> f) {
    List<Entity> l = [];
    int a = M.Floor((x - r - 2) / 4), b = M.Floor((x + r + 2) / 4), c = M.Floor((y - r - 2) / 4), d = M.Floor((y + r + 2) / 4);
    for (int j = c; j <= d; j++) for (int i = a; i <= b; i++)
      if (grid.TryGetValue(j * 1000 + i, out List<Entity>? g)) foreach (Entity e in g)
        if (!e.dead && M.Hyp(e.x - x, e.y - y) - e.r <= r && f(e)) l.Add(e);
    return l;
  }
  public bool Err(int pl, string msg) { Say(new Ev { t = "err", pl = pl, msg = msg }); return false; }

  // ---------- creation ----------
  public Entity Spawn(string id, int pl, double x, double y, double ang = 0, double scale = 1) => Spawn(Data.All[id], pl, x, y, ang, scale);
  public Entity Spawn(Def def, int pl, double x, double y, double ang = 0, double scale = 1) {
    if (!def.air && Blocked(x, y)) (x, y) = FreeSpot(x, y);
    Entity u = Add(new Entity {
      kind = Kind.Unit, def = def, pl = pl, x = x, y = y, ang = ang, r = def.r * scale, scale = scale, hpMax = def.hp, hp = def.hp, gx = x, gy = y,
      born = tick, die = def.life > 0 ? tick + def.life * Rules.Tick : 0, z = Height(x, y),
    });
    // whoever comes in pieces needs a moment. Not at the start of a match, when everybody already stands there
    if (def.kit > 0 && tick > 0) u.kit = u.busy = tick + def.kit * Rules.Tick;
    Say(new Ev { t = "spawn", id = u.id, x = x, y = y, pl = pl, def = def.id });
    return u;
  }
  public Entity Build(string id, int pl, double x, double y, bool done = true) => Build(Data.All[id], pl, x, y, done);
  public Entity Build(Def def, int pl, double x, double y, bool done = true) {
    Entity b = Add(new Entity {
      kind = Kind.Building, def = def, pl = pl, x = x, y = y, r = def.r, hpMax = def.hp, hp = done ? def.hp : def.hp * .1, prog = done ? 1 : 0,
      born = tick, z = Height(x, y),
    });
    if (def.hold > 0) b.inside = [];
    if (!def.pod && def.trap == null) Stamp(x, y, def.size, b.id);
    if (done) {
      Finish(b, true);
      if (def.creep > 0) b.cr = def.creep * .8;
    }
    return b;
  }
  void Finish(Entity b, bool quiet) {
    b.prog = 1;
    if (b.def.hq && b.tier == 0) {
      b.tier = 1;
      if (quiet) SetTier(b, players[b.pl].start);
    }
    foreach (string a in b.def.ab ?? []) if (Data.Abilities[a].first > 0) { b.arm = tick; b.ab[a] = tick + Data.Abilities[a].first * Rules.Tick; }
    Count();
    if (!quiet) Say(new Ev { t = "built", id = b.id, pl = b.pl, def = b.def.id });
  }
  public (double x, double y) FreeSpot(double x, double y, Func<double, double, bool>? taken = null) {
    for (double r = 0; r < 24; r += .5) for (int i = 0, n = Math.Max(1, M.Floor(r * 6)); i < n; i++) {
      double a = i / (double)n * 6.283, X = x + M.Cos(a) * r, Y = y + M.Sin(a) * r;
      if (!Blocked(X, Y) && (taken == null || !taken(X, Y))) return (X, Y);
    }
    return (x, y);
  }
  /// <summary>Start position of a player: main building and workers, already mining.</summary>
  public Entity Base(int pl, BaseSite b, int workers = 6) {
    Player p = players[pl];
    Faction F = Data.Factions[p.f];
    Entity hq = Build(F.hq, pl, M.Round(b.x), M.Round(b.y));
    for (int i = 0; i < workers; i++) {
      Entity w = Spawn(F.worker, pl, b.x + M.Cos(i) * 3.2, b.y + M.Sin(i) * 3.2);
      if (ClosestOre(w) is Entity o) w.q = [new Order { t = Do.Gather, id = o.id }];
    }
    if (p.f != 's') p.res[1] = Math.Max(p.res[1], Grid.Start);
    return hq;
  }
  public void Count() {
    foreach (Player p in players) {
      p.have.Clear();
      p.cap = p.sup = 0;
      p.tier = p.start;
    }
    foreach (Entity e in list) {
      if (e.dead || e.pl < 0) continue;
      Player p = players[e.pl];
      if (e.kind == Kind.Building) {
        if (e.prog >= 1) {
          p.have[e.def.id] = p.have.GetValueOrDefault(e.def.id) + 1;
          p.cap += e.def.sup;
          p.tier = Math.Max(p.tier, e.tier);
        }
        if (e.uid != null) p.sup += Data.All[e.uid].sup * Data.All[e.uid].pair;
        foreach (Job j in e.jobs) if (j.u != null) p.sup += Data.All[j.u].sup * Data.All[j.u].pair;
        foreach (Entity u in e.inside ?? []) if (!u.guest) p.sup += u.def.sup;
      } else if (e.def.house is string h) { // in the air it is still what it was
        p.have[h] = p.have.GetValueOrDefault(h) + 1;
        p.cap += Data.All[h].sup;
        p.tier = Math.Max(p.tier, e.tier);
      } else if (!e.guest) p.sup += e.def.sup;
    }
    // on their way, or up there
    foreach (Drop d in drops) players[d.pl].sup += Data.All[d.def].sup;
    foreach (InOrbit d in orbit) players[d.pl].sup += Data.All[d.def].sup;
    foreach (Player p in players) p.cap = p.open ? 999 : p.f != 's' ? Rules.MaxSupply : Math.Min(Rules.MaxSupply, p.cap);
  }

  // ---------- one tick ----------
  public void Step() {
    foreach (Player p in players) if (p.dev || p.open || p.rich) p.res[0] = p.res[1] = 9999;
    int T = ++tick;
    foreach (List<Entity> g in grid.Values) { g.Clear(); spare.Push(g); }
    grid.Clear();
    foreach (Entity e in list) {
      if (e.kind == Kind.Node) continue;
      int k = M.Floor(e.y / 4) * 1000 + M.Floor(e.x / 4);
      if (!grid.TryGetValue(k, out List<Entity>? g)) grid[k] = g = spare.Count > 0 ? spare.Pop() : [];
      g.Add(e);
      e.px = e.x;
      e.py = e.y;
    }
    if (T % 5 == 1) Vision();
    if (T % 4 == 0) Claims();
    if (T % 10 == 0) {
      Grow();
      if (remains.Count > 0) Digest();
      foreach (Player p in players) if (p.f != 's') Power(p);
    }
    for (int i = 0; i < list.Count; i++) { // whoever is born in this tick acts in it too
      Entity e = list[i];
      if (e.dead) continue;
      if (e.litEnd > 0 && T % 5 == 0) {
        Smoulder(e);
        if (e.dead) continue;
      }
      if (e.kind == Kind.Unit) {
        StepUnit(e);
        if (e.v > 0 && e.went != T) Coast(e);
        if (!double.IsNaN(e.yaw) && T - e.shotAt > 30 && !e.sieged) Swivel(e, e.ang, 1.6); // nobody left to aim at
      } else if (e.kind == Kind.Building) StepBuild(e);
    }
    Separate();
    for (int i = 0; i < proj.Count; i++) {
      Shot p = proj[i];
      if (p.wait > 0) { p.wait--; continue; } // missiles of a salvo leave one after the other
      Entity? e = Any(p.to);
      if (e != null && p.w.min == 0) { p.tx = e.x; p.ty = e.y; }
      double dx = p.tx - p.x, dy = p.ty - p.y, L = M.Hyp(dx, dy), s = p.w.v * Rules.Dt;
      if (L <= s) {
        p.done = true;
        if (e != null) e.doom = Math.Max(0, e.doom - p.cut);
        Land(p, e != null && !e.dead && M.Hyp(e.x - p.tx, e.y - p.ty) < 1.5 + e.r ? e : null, p.tx, p.ty);
        Say(new Ev { t = "hit", fx = p.w.fx, x = p.tx, y = p.ty, air = p.air, spl = p.w.spl });
        if (p.w.bomb != null && !p.air) Shed(p, p.w.bomb);
      } else {
        p.x += dx / L * s;
        p.y += dy / L * s;
      }
    }
    if (proj.Count > 0) proj.RemoveAll(p => p.done);
    if (shards.Count > 0) { proj.AddRange(shards); shards.Clear(); }
    if (drops.Count > 0 || orbit.Count > 0) Fleet();
    Later();
    if (posts.Count > 0) Outposts();
    if (nukes.Count > 0) {
      foreach (Nuke n in nukes.ToArray()) if (T >= n.at) Sunfall(n);
      nukes.RemoveAll(n => !(T < n.at));
    }
    if (T % 5 == 0) for (int i = 0; i < zones.Count; i++) {
      Zone z = zones[i];
      if (z.dps == 0 && z.lit == null || z.from > T) continue;
      foreach (Entity e in Near(z.x, z.y, z.r, e => (z.all ? e.def.Has(Tag.Bio) : Hostile(z.pl, e.pl) || z.sip != 0 && e.def.Has(Tag.Bio)) && !(z.ground && e.def.air))) {
        if (z.lit != null) Ignite(e, z.lit, z.pl);
        else if (z.sip != 0) Drink(z, e);
        else if (!e.def.inert) Damage(e, z.dps / 4 * (e.kind == Kind.Building && !z.ground ? .3 : 1), 0, Hostile(z.pl, e.pl) ? z.pl : -1);
        if (z.slow) e.slow = T + 10;
      }
    }
    if (zones.Count > 0) zones.RemoveAll(z => !(z.end > T));
    if (T % 20 == 0) Count();
    if (list.Exists(e => e.dead)) list = list.FindAll(e => !e.dead);
  }

  /// <summary>How much faster things are built: developer mode, or the favour of the Survivors.</summary>
  double Haste(Player p) => p.dev ? 30 : 1;

  void StepBuild(Entity b) {
    Def d = b.def;
    int T = tick;
    Player p = players[b.pl];
    if (b.uid != null) {
      b.prog += Rules.Dt * Haste(p) / b.T;
      b.hp = Math.Min(b.hpMax, b.hp + Rules.Dt * Haste(p) / b.T * b.hpMax * .7);
      if (b.prog >= 1) Hatch(b);
      return;
    }
    if (b.prog < 1) {
      double age = T - b.born;
      if (d.F == 'r' && age == Landing.Shot * Rules.Tick) Impact(b);
      if (d.F == 'e' && age == Landing.Lower * Rules.Tick) Say(new Ev { t = "touch", id = b.id, x = b.x, y = b.y, size = d.size, pl = b.pl });
      if (d.F != 's' || b.crew > T - 3) {
        double s = Rules.Dt * Haste(p) / d.t;
        b.prog += s;
        b.hp = Math.Min(b.hpMax, b.hp + s * b.hpMax * .9);
        if (b.prog >= 1) Finish(b, false);
      }
      return;
    }
    if (d.trap != null) {
      if (!(b.open > T)) {
        Entity? e = Near(b.x, b.y, d.trap.r, e => e.kind == Kind.Unit && Hostile(b.pl, e.pl) && !e.def.air && !e.def.inert && e.leap == null).First();
        if (e != null) Snap(b, e);
      }
      return;
    }
    // roots in the walls
    if (d.F == 'm') b.hp = Math.Min(b.hpMax, b.hp + 1.2 * Rules.Dt);
    else if (!d.special && T % 10 == 0 && creep[Ci(b.x, b.y)] != 0 && Hostile(b.pl, creep[Ci(b.x, b.y)] - 1)) {
      b.hp -= Growth.Rot / 2;
      b.rot = T;
      if (b.hp <= 0) { Kill(b, creep[Ci(b.x, b.y)] - 1); return; }
    }
    if (b.stun > T || p.still) return;
    if (b.cd > 0) b.cd -= Rules.Dt;
    if (b.inside != null) Garrison(b);
    if (d.w != null) {
      Entity? e = Get(b.tgt);
      if (!Valid(b, e) || Gap(b, e!) > Reach(b, d.w[0])) { e = (T + b.id) % 5 != 0 ? null : Acquire(b); b.tgt = e?.id ?? 0; }
      if (e != null) Engage(b, e, false); else if (b.charge > 0) b.charge = Math.Max(0, b.charge - Rules.Dt * .4); // the current seeps away
    }
    if (b.loop != null && b.jobs.Count == 0 && T % 10 == 0) Train(b.id, b.loop, true); // keep the line running
    if (b.jobs.Count == 0) return;
    Job j = b.jobs[0];
    double pace = Haste(p) * p.en.volt;
    if (d.line) {
      if (b.run?.u != j.u) {
        if (b.run != null) j.T += Grid.Retool;
        b.run = new Run { u = j.u ?? "" };
      }
      pace *= 1 + Math.Min(Grid.Hot, b.run!.n * Grid.Warm);
    }
    j.t += Rules.Dt * pace;
    if (j.t < j.T) return;
    b.jobs.RemoveAt(0);
    if (j.tier > 0) Raised(b, j.tier);
    else if (j.up != null) {
      if (j.up == "atk") p.atk++; else p.arm++;
      p.busy.Remove(j.up);
      Say(new Ev { t = "upgrade", pl = b.pl, up = j.up, lvl = p.Up(j.up) });
    } else if (j.ab != null) {
      p.know.Add(j.ab);
      p.busy.Remove(j.ab);
      Say(new Ev { t = "learned", pl = b.pl, ab = j.ab });
    } else {
      if (b.run != null) b.run.n++;
      Deliver(b, Data.All[j.u!]);
    }
  }

  // Somebody stepped on it
  void Snap(Entity b, Entity e) {
    Trap q = b.def.trap!;
    int T = tick;
    b.shotAt = T;
    Say(new Ev { t = "snap", id = b.id, to = e.id, x = b.x, y = b.y, def = b.def.id, pl = b.pl });
    foreach (Entity o in q.spl > 0 ? Near(b.x, b.y, q.spl, o => Hostile(b.pl, o.pl) && !o.def.air && !o.def.inert) : [e]) {
      double d = Math.Max(1, q.dmg - o.def.ar);
      Say(new Ev { t = "hurt", id = o.id, by = b.id, x = b.x, y = b.y, d = d, fx = q.hold > 0 ? "claw" : "smash" });
      if (q.hold == 0) Knock(o, b.x, b.y, 1.4);
      Damage(o, d, 0, b.pl);
    }
    if (q.hold > 0 && !e.dead) {
      e.snare = Math.Max(e.snare, T + q.hold * Rules.Tick);
      if (!e.def.Has(Tag.Massive)) e.held = T + q.hold * Rules.Tick;
    }
    if (q.cloud != null) zones.Add(new Zone {
      k = "pool", x = b.x, y = b.y, r = q.cloud.r, end = T + q.cloud.t * Rules.Tick, dps = q.cloud.dps, pl = b.pl, ground = true, slow = true,
    });
    if (q.again > 0) b.open = T + q.again * Rules.Tick; else Kill(b, -1, true);
  }

  // Robots: a building kit arrives from orbit
  void Impact(Entity b) {
    Say(new Ev { t = "impact", id = b.id, x = b.x, y = b.y, size = b.def.size, pl = b.pl });
    foreach (Entity e in Near(b.x, b.y, b.r + Landing.R, e => e.kind == Kind.Unit && Hostile(b.pl, e.pl) && !e.def.air && !e.def.inert)) {
      Say(new Ev { t = "hurt", id = e.id, by = b.id, x = b.x, y = b.y, d = Landing.Hit, fx = "smash" });
      Knock(e, b.x, b.y, 2);
      Damage(e, Landing.Hit, 0, b.pl);
    }
  }

  // The warhead lands. It does not ask whose side anybody is on
  void Sunfall(Nuke n) {
    Ability A = Data.Abilities["sunfall"];
    Say(new Ev { t = "sunfall", x = n.x, y = n.y, r = n.r, pl = n.pl });
    foreach (Entity e in Near(n.x, n.y, n.r, e => e.kind != Kind.Node && !e.def.inert)) {
      double k = Math.Max(0, M.Hyp(e.x - n.x, e.y - n.y) - e.r) / n.r,
        d = A.dmg * (k < .3 ? 1 : 1 - (k - .3) * 1.05) * (e.kind == Kind.Building && e.uid == null ? A.wreck : 1);
      Say(new Ev { t = "hurt", id = e.id, x = n.x, y = n.y, d = d, fx = "shell" });
      Knock(e, n.x, n.y, 5);
      Damage(e, d, 0, Hostile(n.pl, e.pl) ? n.pl : -1);
    }
    Burn(n.x, n.y, n.r * .9, A.ash);
    zones.Add(new Zone { k = "fallout", x = n.x, y = n.y, r = n.r * .85, end = tick + A.fallout!.t * Rules.Tick, dps = A.fallout.dps, pl = n.pl, all = true });
  }

  // The great gun of the flagship has gathered enough light. It burns for some seconds and follows its victim
  void Dawn(Entity u, Laser m) {
    Ability A = Data.Abilities["dawn"];
    byId.TryGetValue(m.to, out Entity? t);
    if (m.end == 0) {
      m.end = tick + A.last * Rules.Tick;
      Say(new Ev { t = "dawn", id = u.id, x0 = u.x, y0 = u.y, x = m.x, y = m.y, r = A.r, tair = m.air, pl = u.pl });
    }
    if (tick >= m.end) { u.mark = null; return; }
    if ((m.end - tick) % 5 != 0) return;
    foreach (Entity e in Near(m.x, m.y, A.r, e => e.kind != Kind.Node && !e.def.inert && Hostile(u.pl, e.pl) && e.def.air == m.air)) {
      double d = A.dmg * (e == t ? 1 : .35) * 5 / (A.last * Rules.Tick);
      Say(new Ev { t = "hurt", id = e.id, by = u.id, x = u.x, y = u.y, d = d, fx = "nova" });
      Damage(e, d, u.id, u.pl);
    }
  }
  // Lancers with their beams joined: whoever still stands and lends its light counts, and every one more makes all of them stronger
  void United(Entity u, Laser m) {
    Ability A = Data.Abilities["unite"];
    int n = 1;
    foreach (int id in m.crew!) if (byId.TryGetValue(id, out Entity? q) && !q.dead && q.lend == u.id) { n++; q.lend = 0; }
    double D = A.dmg * n * (1 + A.gain * (n - 1));
    byId.TryGetValue(m.to, out Entity? t);
    u.mark = null;
    u.shotAt = tick;
    u.shots++;
    u.cd = u.def.w![0].cd;
    Say(new Ev { t = "unite", id = u.id, x0 = u.x, y0 = u.y, x = m.x, y = m.y, r = A.r, size = n, pl = u.pl });
    foreach (Entity e in Near(m.x, m.y, A.r, e => e.kind != Kind.Node && !e.def.inert && !e.def.air && Hostile(u.pl, e.pl))) {
      double d = D * (e == t ? 1 : .35);
      Say(new Ev { t = "hurt", id = e.id, by = u.id, x = u.x, y = u.y, d = d, fx = "nova" });
      Damage(e, d, u.id, u.pl);
    }
  }
  // A Spectre held the laser long enough
  void Rod(Entity u) {
    Laser m = u.mark!;
    if (m.crew != null) { United(u, m); return; }
    if (m.to != 0) { Dawn(u, m); return; }
    Ability A = Data.Abilities["strike"];
    u.mark = null;
    Say(new Ev { t = "rod", x = m.x, y = m.y, r = A.r, pl = u.pl });
    foreach (Entity e in Near(m.x, m.y, A.r, e => e.kind != Kind.Node && !e.def.inert && !e.def.air)) {
      double d = A.dmg * (Hostile(u.pl, e.pl) ? 1 : .5) * (M.Hyp(e.x - m.x, e.y - m.y) < A.r * .55 ? 1 : .65);
      Say(new Ev { t = "hurt", id = e.id, by = u.id, x = m.x, y = m.y, d = d, fx = "smash" });
      Knock(e, m.x, m.y, 2.4);
      Damage(e, d, u.id, u.pl);
    }
  }

  void Deliver(Entity b, Def d) {
    Rally? r = b.rally;
    double a = r != null ? M.Atan2(r.y - b.y, r.x - b.x) : 1.2;
    for (int i = 0; i < d.pair + d.withN; i++) {
      string id = i < d.pair ? d.id : d.withId!;
      if (d.F == 'e' && b.def.F == 'e' && !d.worker && !b.def.cradle) {
        bool see = r != null && players[b.pl].vis[Ci(r.x, r.y)] != 0;
        double qx = see ? r!.x : b.x + M.Cos(a) * (b.def.size / 2.0 + 2.5), qy = see ? r!.y : b.y + M.Sin(a) * (b.def.size / 2.0 + 2.5);
        SendPod(id, b.pl, qx, qy, null, b.id, a, r != null && !see ? r : null);
        continue;
      }
      double s = b.def.size / 2.0 + d.r + .3;
      var (x, y) = FreeSpot(b.x + M.Cos(a) * s * 1.2 + i * .5, b.y + M.Sin(a) * s * 1.2);
      Entity u = Spawn(id, b.pl, x, y, r != null ? M.Atan2(r.y - y, r.x - x) : 1.2);
      u.from = b.id;
      if (r != null) Muster(u, r); else if (d.worker) Resume(u);
    }
    Say(new Ev { t = "trained", pl = b.pl, def = d.id, id = b.id });
    Count();
  }

  // Send a new unit to the rally point
  void Muster(Entity u, Rally r) {
    Entity? n = r.id != 0 ? Get(r.id) : null;
    if (n != null && u.def.worker && n.kind == Kind.Node) u.q = [new Order { t = Do.Gather, id = n.id }];
    else if (n?.inside != null && u.def.foot) u.q = [new Order { t = Do.Enter, id = n.id }];
    else Command([u.id], new Order {
      t = u.def.worker || u.def.eat ? Do.Move : Do.Attackmove, x = r.x + (Rand() - .5) * 2, y = r.y + (Rand() - .5) * 2,
    });
  }

  public Entity? ClosestOre(Entity u, bool notBusy = false, double max = 1e9) {
    Entity? best = null;
    double bd = max;
    foreach (Entity e in list) if (e.kind == Kind.Node && e.t == "ore" && !e.dead && !(notBusy && e.busyBy != 0 && e.busyBy != u.id)) {
      double d = M.Hyp(e.x - u.x, e.y - u.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
}
