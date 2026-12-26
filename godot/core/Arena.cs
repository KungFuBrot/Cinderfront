using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

public sealed class Side { public char f = 's'; public Dictionary<string, int> army = []; public string level = "normal"; }

/// <summary>Leads an army that has nothing to go home to: find them, stay together, use every trick, no retreat.</summary>
public sealed class General : Ai {
  int lag;
  double fell = -999;
  public General(Sim s, int pl, string level) : base(s, pl, level) => skip = ["recall", "assemble"]; // there is no fleet to go to and no factory to run
  public override void Update() {
    int T = s.tick + off;
    if (s.tick < Rules.Tick) return;
    if (T % 10 == 0) Battle();
    if (L.micro && T % 7 == 0) Micro();
  }
  void Battle() {
    int T = s.tick;
    List<Entity> us = s.Units(pl, u => !u.def.inert && u.def.life == 0),
      foes = s.list.FindAll(e => e.kind == Kind.Unit && !e.dead && s.Hostile(pl, e.pl) && !e.def.inert);
    if (us.Count == 0 || foes.Count == 0) return;
    double cx = 0, cy = 0;
    foreach (Entity u in us) { cx += u.x; cy += u.y; }
    cx /= us.Count;
    cy /= us.Count;
    static Entity Nearest((double x, double y) at, List<Entity> l) => l.Best((a, b) => Dist(a, at) - Dist(b, at))!;
    mode = "attack";
    front = (cx, cy);
    Entity goal = Nearest((cx, cy), foes);
    List<Entity> low = foes.FindAll(e => !e.def.air);
    bool hot = us.Exists(u => T - u.hurtAt < 60 || T - u.shotAt < 60),
      // on the way the fast ones wait for the slow ones, but not for ever
      wait = !hot && Dist(goal, (cx, cy)) > 14 && us.Count(u => Dist(u, (cx, cy)) > 8) > us.Count * .25;
    lag = wait ? lag + 1 : 0;
    foreach (Entity u in us) {
      Order? o = u.q.First();
      if (u.sieged || o != null && (o.t == Do.Cast || o.back || (o.t == Do.Attackmove && T % 60 >= 10) || (o.t == Do.Move && T - fell < 30))) continue;
      if (s.Get(u.tgt) != null && T - u.shotAt < 30) continue;
      // whoever cannot shoot upwards looks for somebody on the ground
      bool up = (u.def.w ?? []).Concat(u.def.guns ?? []).Any(w => w.air);
      Entity e = hot ? Nearest((u.x, u.y), up || low.Count == 0 ? foes : low) : goal;
      var (x, y) = wait && lag < 25 ? s.FreeSpot(cx, cy) : (e.x, e.y);
      s.Command([u], Do.Attackmove, x, y);
    }
  }
  protected override (double x, double y) Enemy() => front ?? home;
}

/// <summary>Two computer generals, with two hand-picked armies or with a base each. The player watches.</summary>
public sealed class Arena : Mission {
  public const int Limit = 80; // units per army
  /// <summary>Workers at the start of a fight with bases: more than in a skirmish, because nobody wants to watch the first two minutes.</summary>
  public const int Crew = 10;
  static MapOptions Ground(string theme, double seed) => new() {
    N = 72, seed = seed, theme = theme, sym = true, scatter = 5, marks = 1, wrecks = 2, flora = .8, bases = [new() { x = 13, y = 36, a = M.Pi, ore = 0, gas = 0 }],
  };
  public static readonly OrderedDictionary<string, (string name, Func<MapOptions> o)> Grounds = new() {
    ["basin"] = ("Ash Basin", () => { var o = Ground("ash", 7); o.chasms = [[36, 12, 4]]; return o; }),
    ["hollow"] = ("Green Hollow", () => { var o = Ground("rot", 19); o.plateaus = [[36, 36, 6, 2]]; o.ramps = [[31, 36, 25, 36, 6]]; return o; }),
    ["heights"] = ("Cold Heights", () => { var o = Ground("aether", 31); o.scatter = 8; return o; }),
  };
  public static int Size(Dictionary<string, int> army) => army.Values.Sum();
  public static double Worth(Dictionary<string, int> army) => army.Sum(a => Data.All[a.Key].Price / Data.All[a.Key].pair * a.Value);
  /// <summary>A mixed army for about that much ore and aether.</summary>
  public static Dictionary<string, int> Draft(char f, double value, Func<double> rand) {
    List<Def> l = Data.Fighters(f);
    Dictionary<string, int> army = [];
    for (int i = 0; i < 400 && Size(army) < Limit; i++) {
      Def d = l[M.Floor(Math.Pow(rand(), 1.4) * l.Count)];
      if (d.only && army.ContainsKey(d.id)) continue;
      if (Worth(army) + d.Price / d.pair <= value) army[d.id] = army.GetValueOrDefault(d.id) + 1;
    }
    return army;
  }

  public readonly Side[] sides;
  public int[] sent = [0, 0], left = [0, 0];
  /// <summary>Where to look.</summary>
  public (double x, double y) focus = (36, 36);
  /// <summary>Both start with a base and build up, like in a skirmish; ore and aether never run out.</summary>
  public readonly bool bases, rich;
  /// <summary>Whose eyes the spectator has.</summary>
  public int Guest => players.Length - 1;
  /// <summary>A saved game that is being watched; if a person has played it: the match it was.</summary>
  public readonly Tape? tape;
  readonly Mission? match;
  int quiet;
  public override bool Free => true;
  public override bool Watching => true;
  static PlayerOptions Watcher(char f) => new() { faction = f.ToString(), wild = true, ally = 99, watch = true }; // sees everything, owns nothing
  /// <summary>The same match once more, for somebody who only watches.</summary>
  public static Arena Of(Tape t) => new(t);
  Arena(Tape t) : this(t.sides[0], t.sides[1], t.map, t.kind != "army", t.rich) {
    tape = t;
    title = "Saved game";
    if (t.kind is not ("skirmish" or "duel")) return;
    match = t.kind == "duel" ? new Duel(new Deal(0, t.seed, t.map, t.sides[0].f, t.sides[1].f, t.names[0], t.names[1]), t.me) : new Skirmish(t.sides[0].f, t.sides[1].f, t.map, t.sides[1].level);
    players = [.. match.players, Watcher(t.sides[0].f)];
  }
  public Arena(Side a, Side b, string ground, bool bases = false, bool rich = false) {
    sides = [a, b];
    (this.bases, this.rich) = (bases, rich);
    f = a.f;
    title = "Arena";
    (place, map) = bases ? Maps.Skirmish[ground] : (Grounds[ground].name, Grounds[ground].o());
    int? tint = a.f == b.f ? (a.f == 'r' ? 0x3a8adf : 0xd83a4a) : null;
    PlayerOptions guest = Watcher(a.f);
    players = bases
      ? [new() { faction = a.f.ToString(), res = [350, 0], rich = rich }, new() { faction = b.f.ToString(), res = [350, 0], rich = rich, color = tint }, Wild.Player, guest]
      : [
        new() { faction = a.f.ToString(), free = true, know = true, res = [0, 600], rich = rich },
        new() { faction = b.f.ToString(), free = true, know = true, res = [0, 600], rich = rich, color = tint }, guest,
      ];
  }
  public string Name(int p) => tape?.kind == "duel" ? tape.names[p] : tape?.kind == "skirmish" ? Data.Factions[sides[p].f].name + (p == 0 ? " (you)" : "") : sides[0].f == sides[1].f ? $"{Data.Factions[f].name} ({(p == 0 ? "left" : "right")})" : Data.Factions[sides[p].f].name;
  public override void Setup(Session g) {
    Sim s = g.sim;
    if (match != null) { match.Setup(g); Survey(g); return; }
    if (bases) {
      for (int p = 0; p < 2; p++) s.Base(p, s.map.bases[p], Crew);
      Wild.Settle(s, 2);
      int one = s.Rand() < .5 ? 0 : 1;
      foreach (int p in new[] { one, 1 - one }) g.ais.Add(new Ai(s, p, AiLevel.Bold(sides[p].level, sides[p].f, sides[1 - p].f)));
      Tick(g);
      return;
    }
    sent = sides.Select(x => Size(x.army)).ToArray();
    List<(Def d, int p, double x, double y, double ang)> line = [];
    for (int p = 0; p < 2; p++) {
      BaseSite home = s.map.bases[p];
      int dir = p > 0 ? -1 : 1;
      // short arms in front, long arms behind
      static double Reach(Def d) => (d.air ? 5 : 0) + (d.siege != null ? d.siege.rg : Math.Max(1, d.w?.Max(w => w.rg) ?? 0));
      List<Def> l = sides[p].army.SelectMany(a => Enumerable.Repeat(Data.All[a.Key], a.Value)).ToList().Stable((x, y) => Reach(x) - Reach(y));
      double x = home.x + dir * 6, y = 0, row = 0;
      foreach (Def d in l) {
        double w = d.r * 2 + .35;
        if (y + w > 24) {
          x -= dir * (row + .4);
          y = row = 0;
        }
        row = Math.Max(row, w);
        // from the middle outwards
        int k = (int)M.Round(y / w);
        double at = (k % 2 != 0 ? 1 : -1) * Math.Ceiling(k / 2.0) * w;
        line.Add((d, p, x + s.Rand() * .3, home.y + at + s.Rand() * .3, p > 0 ? M.Pi : 0));
        y += w;
      }
    }
    // whoever is counted first shoots first: shuffle, or the same side would win every even fight
    for (int i = line.Count - 1; i > 0; i--) { int j = M.Floor(s.Rand() * (i + 1)); (line[i], line[j]) = (line[j], line[i]); }
    foreach (var (d, p, x, y, ang) in line) s.Spawn(d, p, x, y, ang);
    int first = s.Rand() < .5 ? 0 : 1;
    foreach (int p in new[] { first, 1 - first }) g.ais.Add(new General(s, p, sides[p].level) { off = M.Floor(s.Rand() * 10) });
    Tick(g);
  }
  // Counts what both sides have, and finds out where to look
  void Survey(Session g) {
    Sim s = g.sim;
    for (int p = 0; p < 2; p++) {
      left[p] = s.Homes(p).Count;
      sent[p] = s.Units(p, u => u.def.house == null).Count;
      g.Aim("side" + p, $"{Name(p)}: {left[p]} buildings, {sent[p]} units");
    }
    // where to look: at the blows; while it is quiet, at one base and then at the other
    Entity? hot = null;
    int most = 0;
    foreach (Entity e in s.list) if (e.kind != Kind.Node && !e.dead && e.pl < 2 && s.tick - e.hurtAt < 40) {
      int n = s.Near(e.x, e.y, 7, o => o.pl < 2 && s.tick - o.hurtAt < 40).Count;
      if (n > most) (most, hot) = (n, e);
    }
    if (hot != null) {
      focus = (hot.x, hot.y);
      quiet = s.tick;
    } else if (s.tick == 0 || s.tick - quiet > 100) {
      List<Entity> l = s.Builds(s.tick / (14 * Rules.Tick) % 2);
      if (l.Count > 0) focus = (l.Average(e => e.x), l.Average(e => e.y));
    }
  }
  public override void Tick(Session g) {
    if (bases) {
      match?.Tick(g);
      Survey(g);
      if (match == null) { if (left[0] == 0 || left[1] == 0) g.result ??= new Result { winner = left[0] > 0 ? 0 : left[1] > 0 ? 1 : -1 }; }
      else if (g.result is { winner: -1 } r) r.winner = left[0] > 0 ? 0 : left[1] > 0 ? 1 : -1;
      return;
    }
    Sim s = g.sim;
    for (int p = 0; p < 2; p++) {
      left[p] = s.Units(p, u => u.def.life == 0 && !u.def.inert).Count;
      g.Aim("side" + p, $"{Name(p)}: {left[p]} of {sent[p]}");
    }
    List<Entity> us = s.list.FindAll(e => e.kind == Kind.Unit && !e.dead && e.pl < 2), hit = us.FindAll(u => s.tick - u.hurtAt < 40), at = hit.Count > 0 ? hit : us;
    // at the blows, before that halfway between the armies
    if (at.Count > 0) focus = (at.Average(u => u.x), at.Average(u => u.y));
    if (hit.Count > 0 || s.proj.Count > 0) quiet = s.tick;
    if (left[0] == 0 || left[1] == 0) g.result ??= new Result { winner = left[0] > 0 ? 0 : left[1] > 0 ? 1 : -1 };
    else if (s.tick - quiet > 60 * Rules.Tick) g.result ??= new Result { why = "The two armies can no longer reach each other." };
  }
}
