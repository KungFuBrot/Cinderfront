using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>The proving ground: a flat field on which both sides obey the player, and one test that is the same for everybody.</summary>
public sealed class Proving : Mission {
  public static readonly char[] Sides = ['s', 'm', 'r', 'e'];
  const int Enemy = 0xb25be6;
  /// <summary>No cooldowns.</summary>
  public bool fresh;
  public override bool Free => true;
  public override bool Testing => true;
  // Every faction exists twice, players 0 to 3 are friends, 4 to 7 their enemies: so each unit keeps the rules of its own people
  public Proving(char f) {
    this.f = f;
    title = "Proving Ground";
    place = "behind the slag heap";
    map = new MapOptions { N = 88, seed = 12, theme = "ash", sym = true, scatter = 0, marks = 1, wrecks = 0, wilds = 0, flora = .25, bases = [new() { x = 14, y = 74, a = M.Pi * .75, ore = 6, gas = 2 }] };
    players = [.. new[] { 0, 1 }.SelectMany(side => Sides.Select(c => new PlayerOptions {
      faction = c.ToString(), ally = side, tier = 3, know = true, open = true, free = true, dev = true, color = side > 0 ? Enemy : Data.Factions[c].color,
    }))];
  }
  public override void Setup(Session g) { }
  public override void Tick(Session g) {
    if (!fresh) return;
    foreach (Entity e in g.sim.list) e.ab.Clear();
    foreach (Player p in g.sim.players) p.ready.Clear();
  }
  public override (double x, double y)? Goal(Session g) => (44, 44);
  public static int Owner(char f, int side) => Array.IndexOf(Sides, f) + side * 4;

  /// <summary>Is there room for it? Here only the place itself matters, no permits.</summary>
  public static bool Room(Sim s, Def d, double x, double y) {
    int k = d.size, x0 = (int)M.Round(x - k / 2.0), y0 = (int)M.Round(y - k / 2.0);
    if (d.gas) return s.Well(x, y) is { cover: 0 };
    if (x0 < 2 || y0 < 2 || x0 + k > s.N - 2 || y0 + k > s.N - 2) return false;
    for (int j = 0; j < k; j++) for (int i = 0; i < k; i++) {
      int c = (y0 + j) * s.N + x0 + i;
      if (s.occ[c] != 0 || s.map.cliff[c] != 0) return false;
    }
    return true;
  }
  /// <summary>Everything a faction has, in neat rows: houses behind, troops in front.</summary>
  public static List<Entity> LineUp(Sim s, char f, int side) {
    int pl = Owner(f, side), dir = side > 0 ? -1 : 1;
    double X = side > 0 ? 50 : 38, ang = side > 0 ? M.Pi : 0, y = 8, x = X - dir * 12, deep = 0;
    List<Entity> l = [];
    foreach (Def d in Data.Buildable(f)) {
      if (d.gas) continue;
      if (y + d.size > 80) { y = 8; x -= dir * (deep + 1.5); deep = 0; }
      double o = d.size % 2 != 0 ? .5 : 0, px = Math.Floor(x - dir * d.size / 2.0) + o, py = Math.Floor(y + d.size / 2.0) + o;
      if (Room(s, d, px, py)) l.Add(s.Build(d, pl, px, py));
      deep = Math.Max(deep, d.size);
      y += d.size + 1.5;
    }
    y = 10;
    x = X;
    foreach (Def d in Data.Units) {
      if (d.F != f || d.life > 0) continue;
      if (y + d.r * 2 > 78) { y = 10; x -= dir * 5; }
      y += d.r + .6;
      l.Add(s.Spawn(d, pl, x, y, ang));
      y += d.r + .6;
    }
    return l;
  }
  /// <summary>Something to shoot at: a crowd, a tank, an aircraft and a house.</summary>
  public static List<Entity> Targets(Sim s, int pl) {
    List<Entity> l = [];
    for (int i = 0; i < 9; i++) l.Add(s.Spawn("s_gun", pl, 56 + i % 3 * 1.2, 34 + i / 3 * 1.2, M.Pi));
    l.Add(s.Spawn("s_tank", pl, 57, 42, M.Pi));
    l.Add(s.Spawn("s_ship", pl, 57, 48, M.Pi));
    if (Room(s, Data.All["s_bar"], 57.5, 54.5)) l.Add(s.Build("s_bar", pl, 57.5, 54.5));
    return l;
  }
}

/// <summary>What one unit or building achieved in the test. Damage per second, or once: all it does in its only attack. Null: cannot hit it.</summary>
public sealed class Damage { public double v; public bool once; public double Rate => once ? v / Trial.Span : v; }
public sealed class Deed { public string ab = ""; public double dmg; public bool ok; }
public sealed class Row {
  public Def d = null!;
  public bool dug;
  public double life, pace, worth;
  public Dictionary<string, Damage?> hit = [];
  public List<Deed> deeds = [];
}
/// <summary>The same test for everybody: the same targets, the same hail of bullets, the same run.</summary>
public static class Trial {
  /// <summary>Seconds over which damage is counted.</summary>
  public const int Span = 20;
  public static readonly string[] Kinds = ["light", "heavy", "crowd", "air", "house"];
  static Terrain? flat;
  static (Def d, int n) Target(string kind) {
    static Def Dummy(string id, double ar, double r, Tag tag) {
      Def d = Data.All[id].Copy();
      (d.w, d.guns, d.ab, d.siege, d.heal, d.aura) = (null, null, null, null, null, 0);
      if (r > 0) (d.ar, d.r, d.tag) = (ar, r, tag);
      return d;
    }
    return kind switch {
      "light" => (Dummy("s_gun", 0, .45, Tag.Light | Tag.Bio), 1), "heavy" => (Dummy("s_tank", 2, .9, Tag.Armored | Tag.Mech), 1), "crowd" => (Dummy("s_gun", 0, .45, Tag.Light | Tag.Bio), 12),
      "air" => (Dummy("e_wing", 1, .7, Tag.Light | Tag.Mech), 1), _ => (Dummy("s_bar", 0, 0, Tag.None), 1),
    };
  }
  static Sim Bench(Def d) {
    flat ??= new Terrain(new MapOptions { N = 60, seed = 1, theme = "ash", scatter = 0, marks = 0, wrecks = 0, wilds = 0, flora = 0, bases = [] });
    static PlayerOptions P(char f) => new() { faction = f.ToString(), tier = 3, know = true, open = true, free = true, dev = true };
    Sim s = new(flat, [P(d.F), P('s')], 5);
    s.players[1].still = s.players[1].undying = true;
    return s;
  }
  static Entity Put(Sim s, Def d, double x, double y) {
    double o = d.size % 2 != 0 ? .5 : 0;
    return d.building ? s.Build(d, 0, Math.Floor(x) + o, Math.Floor(y) + o) : s.Spawn(d, 0, x, y);
  }
  static List<Entity> Foes(Sim s, string kind, double x, double y, double ring = 0) {
    var (d, n) = Target(kind);
    List<Entity> l = [];
    for (int i = 0; i < n; i++) {
      double a = i * 2.4, r = n > 1 ? ring + .62 * Math.Sqrt(i) : 0;
      Entity e = d.building ? s.Build(d.id, 1, x + .5, y + .5) : s.Spawn(d.id, 1, x + M.Cos(a) * r, y + M.Sin(a) * r);
      e.def = d;
      e.r = d.r;
      e.hp = e.hpMax = 1e6;
      l.Add(e);
    }
    return l;
  }
  static void Go(Sim s) { s.Step(); s.events.Clear(); }

  static Damage? Power(Def d, string kind, bool dug) {
    if (d.trap != null) return kind == "crowd" ? new Damage { v = Sprung(d), once = true } : null;
    if (!d.Arms.Any(w => kind == "air" ? w.air : w.ground) || (dug && kind == "air")) return null;
    Sim s = Bench(d);
    double y = 30, x = 14, sum = 0;
    int t0 = 0;
    Entity u = Put(s, d, x, y);
    // towers and dug-in tanks do not walk: there the target stands within reach
    List<Entity> T = Foes(s, kind, d.building ? x + d.r + 3.5 : x + (dug ? 9 : 11), y);
    s.log = (_, pl, n, e) => {
      if (pl != 0 || e.pl != 1) return;
      if (t0 == 0) t0 = s.tick;
      if (s.tick <= t0 + Span * Rules.Tick) sum += n;
    };
    s.Vision();
    if (dug) s.Cast(u, "siege", u.x, u.y); else if (d.unit) s.Command([u.id], new Order { t = Do.Attack, id = T[0].id });
    while (s.tick < 60 * Rules.Tick && !(t0 > 0 && s.tick > t0 + Span * Rules.Tick) && !(u.dead && s.tick > t0 + 5)) Go(s);
    return u.dead ? new Damage { v = sum, once = true } : new Damage { v = sum / Span };
  }
  // A trap under the feet of a crowd
  static double Sprung(Def d) {
    Sim s = Bench(d);
    Entity b = Put(s, d, 30, 30);
    Foes(s, "crowd", 30, 30);
    double sum = 0;
    s.log = (_, _, n, e) => { if (e.pl == 1) sum += n; };
    s.Vision();
    for (int i = 0; i < 10 * Rules.Tick; i++) {
      Go(s);
      if (d.trap!.again > 0 && b.open > s.tick) b.open = s.tick + 99;
    }
    return sum;
  }
  // Seconds it lives under ten hits of 10 damage per second
  static double Toughness(Def d) {
    Sim s = Bench(d);
    Entity e = Put(s, d, 30, 30);
    Hit hit = new() { w = new Weapon { dmg = 10 }, src = 0, pl = 1, mul = 1, hx = 30, hy = 30 };
    s.players[0].still = true;
    while (!e.dead && s.tick < 900 * Rules.Tick) {
      Go(s);
      if (s.tick % 2 == 0) s.Hurt(e, hit, 1);
    }
    return s.tick / (double)Rules.Tick;
  }
  // Cells per second, measured on the move
  static double Pace(Def d) {
    if (d.building) return 0;
    Sim s = Bench(d);
    Entity u = Put(s, d, 8, 30);
    s.Vision();
    s.Command([u.id], new Order { t = Do.Move, x = 54, y = 30 });
    double x = 0;
    for (int i = 0; i < 6 * Rules.Tick; i++) {
      Go(s);
      if (i == Rules.Tick) x = u.x;
    }
    return (u.x - x) / (5 - 1.0 / Rules.Tick);
  }
  // What an ability does to a crowd of twelve around one tank, its owner holds fire meanwhile
  static Deed Try(Def d, string ab) {
    Ability a = Data.Abilities[ab];
    Sim s = Bench(d);
    Entity u = Put(s, d, 18, 30);
    bool self = a.type == "self", seen = false;
    double x = 18 + (self ? 0 : Math.Min(5, (a.rg > 0 ? a.rg : 9) - .5) + (d.building ? 8 : 0)), y = 30, sum = 0;
    Foes(s, "crowd", x, y, self ? d.r + .3 : 0);
    Foes(s, "heavy", x + (self ? d.r + 1.5 : 0), y);
    if (self && d.unit) u.q = [new Order { t = Do.Hold }];
    s.log = (_, _, n, e) => { if (e.pl == 1) sum += n; };
    s.Vision();
    s.Step();
    for (int i = 0; i < (a.t + 8) * Rules.Tick; i++) {
      u.cd = 1e6;
      if (d.guns != null) u.guns = Array.ConvertAll(d.guns, _ => 1e6);
      if (i == 2) { s.Cast(u, ab, x, y); seen = s.events.Exists(e => e.t == "cast" && e.ab == ab); }
      Go(s);
    }
    return new Deed { ab = ab, dmg = sum, ok = seen };
  }

  /// <summary>Everybody who takes the test. The siege tank takes it twice.</summary>
  public static List<(Def d, bool dug)> Entries() => [
    .. Proving.Sides.SelectMany(f => Data.Units.Where(u => u.F == f)).SelectMany(d => d.siege != null ? new[] { (d, false), (d, true) } : [(d, false)]),
    .. Proving.Sides.SelectMany(Data.Buildable).Select(d => (d, false)),
  ];
  public static Row Measure(Def d, bool dug) {
    Row r = new() { d = d, dug = dug, life = Toughness(d), pace = dug ? 0 : Pace(d) };
    foreach (string k in Kinds) r.hit[k] = Power(d, k, dug);
    if (!dug) foreach (string a in d.ab ?? []) if (a != "siege" && !Data.Abilities[a].set) r.deeds.Add(Try(d, a));
    return r;
  }
  /// <summary>Strength for the money: damage times endurance, 100 = the average of all who can fight. Needs all rows.</summary>
  public static void Rate(List<Row> rows) {
    static double Hits(Row r) => new[] { "light", "heavy", "crowd" }.Sum(k => r.hit[k] is { once: false } m ? m.v : 0) / 3;
    static double Of(Row r) => r.d.Price > 0 && Hits(r) > 0 ? Math.Sqrt(Hits(r) * r.life) / (r.d.Price / r.d.pair) : 0;
    double mid = rows.Where(r => r.d.unit && !r.d.worker).Select(Of).Where(v => v > 0).Average();
    foreach (Row r in rows) r.worth = Math.Round(Of(r) / mid * 100);
  }
}
