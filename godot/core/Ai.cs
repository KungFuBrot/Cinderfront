using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>How good a computer opponent is. Missions change single values.</summary>
public sealed class AiLevel {
  /// <summary>Ticks between two looks at the economy; workers; seconds until the first attack; its size in supply; how much it grows.</summary>
  public int every = 18, workers = 34;
  public double first = 300, wave = 20, grow = 10, income = 1;
  public int bases = 3;
  /// <summary>Uses abilities; remembers, compares and retreats.</summary>
  public bool micro = true, wise = true;
  /// <summary>Outposts: from which second it sends parties, and seconds between two of them.</summary>
  public double raid = 110, rest = 25;
  /// <summary>Never attacks.</summary>
  public bool passive;
  /// <summary>Sets out early with what is there, comes back soon, and does not wait for the perfect moment.</summary>
  public bool bold;
  /// <summary>In the arena somebody is watching. Few and dear or many and small, both are only strong together: they wait longer.</summary>
  public static AiLevel Bold(string level, char f, char foe) {
    AiLevel l = Of(level);
    (l.first, l.wave, l.grow) = (f, foe) switch { // measured with whole fights
      ('s' or 'm', 's' or 'm') => (150, 16, 8), ('s', 'e') => (200, 21, 9), ('s' or 'm', _) => (240, 26, 11),
      (_, 'r' or 'e') => (200, f == 'r' ? 24 : 20, 10), ('r', _) => (390, 44, 15), (_, 's') => (375, 40, 14), _ => (420, 44, 15),
    };
    (l.bold, l.raid) = (true, 70);
    return l;
  }
  /// <summary>A place to attack, whatever else there is.</summary>
  public (double x, double y)? target;
  public static AiLevel Of(string level) => level switch {
    "easy" => new() { every = 34, workers = 22, first = 420, wave = 14, grow = 7, micro = false, bases = 2, wise = false, raid = 260, rest = 90 },
    "hard" => new() { every = 9, workers = 46, first = 240, wave = 26, grow = 12, income = 1.25, raid = 90, rest = 12 },
    _ => new(),
  };
}

/// <summary>
/// Computer opponent. It uses the same commands as a human player and only attacks what it can see (it does know where the enemy started,
/// like anyone who has played the map before).
/// </summary>
public partial class Ai {
  // Building goals in order. T is the tier of the main building, HQ another base, SUPER the works for the one great unit
  static (string id, int n)[] Goals(string s) => s.Split(' ').Select(g => (g[..g.IndexOf(':')], int.Parse(g[(g.IndexOf(':') + 1)..]))).ToArray();
  static readonly Dictionary<char, (string id, int n)[]> Plan = new() {
    ['s'] = Goals("s_sup:1 s_bar:1 s_gas:1 T:2 s_fac:1 s_bar:2 s_tech:1 s_tur:1 HQ:2 s_gas:2 s_fac:2 s_bar:3 s_tur:2 T:3 s_spit:1 s_air:1 s_gas:3 s_bar:4 HQ:3 "
      + "s_spit:2 SUPER:1 s_gas:4 s_fac:3 s_air:2"),
    ['m'] = Goals("m_sup:1 m_pit:1 m_gas:1 m_aci:1 T:2 HQ:2 m_den:1 m_nest:1 m_gas:2 m_sup:4 T:3 m_tur:2 m_bone:1 m_sup:8 m_womb:1 m_gas:4 HQ:3 SUPER:1 m_sup:11"),
    ['r'] = Goals("r_pow:1 r_line:1 r_gas:1 r_line:2 T:2 r_heavy:1 HQ:2 r_gas:2 r_pow:3 r_tech:1 r_tur:2 r_line:3 r_gas:4 r_spire:1 T:3 r_dock:1 r_heavy:2 HQ:3 "
      + "r_pow:6 r_spire:2 SUPER:1 r_silo:1"),
    ['e'] = Goals("e_sup:1 e_bar:1 e_gas:1 e_bar:2 T:2 e_fac:1 e_bar:3 e_tur:1 HQ:2 e_gas:2 e_tech:1 e_fac:2 e_port:1 e_bar:4 T:3 e_tur:3 e_gas:4 SUPER:1 e_port:2 HQ:3"),
  };
  // Elites against Mutants: splash first
  static readonly (string id, int n)[] Swarmed = Goals("e_sup:1 e_bar:1 e_gas:1 e_bar:2 T:2 e_fac:1 e_bar:3 e_tur:2 e_bar:4 e_gas:2 HQ:2 e_tech:1 e_fac:2 e_tur:4 T:3 e_port:1 e_gas:4 SUPER:1 "
    + "HQ:3 e_bar:5 e_fac:3");
  // Wanted army mix, and what changes against a certain enemy. Measured with fights of equal cost: half standard army, half one kind of unit
  static Dictionary<string, double> Weights(string s) => s.Split(' ').Select(g => g.Split(':'))
    .ToDictionary(g => g[0], g => double.Parse(g[1], System.Globalization.CultureInfo.InvariantCulture));
  static readonly Dictionary<char, Dictionary<string, double>> Mix = new() {
    ['s'] = Weights("s_gun:8 s_burn:3 s_catch:1 s_walk:1.5 s_beast:1.5 s_tank:6 s_ship:2.5 s_fort:.4"),
    ['m'] = Weights("m_claw:5 m_acid:9 m_burst:1 m_brute:3 m_shell:2 m_spore:2 m_moth:1.5 m_veil:.6 m_vat:1.8 m_deep:.8 m_col:1.2 m_drake:.4"),
    ['r'] = Weights("r_mite:12 r_auto:10 r_tri:2.5 r_tetra:3 r_weld:1 r_moloch:1.4 r_bomb:3 r_titan:.4"),
    ['e'] = Weights("e_guard:7 e_rail:1.6 e_aegis:1 e_exo:2.5 e_tank:4 e_wing:1.2 e_frig:2.4 e_dread:.4"),
  };
  static readonly Dictionary<string, Dictionary<string, double>> Versus = new() {
    ["sm"] = Weights("s_gun:6 s_burn:4 s_walk:.5 s_tank:7 s_ship:3"), ["sr"] = Weights("s_walk:1.2 s_beast:.8 s_catch:.5 s_tank:5"),
    ["se"] = Weights("s_gun:5 s_burn:8 s_catch:2.5 s_walk:.5 s_beast:1.5 s_tank:3"), ["ms"] = Weights("m_claw:6 m_acid:4 m_spore:4 m_brute:.5 m_moth:3 m_veil:1"),
    ["mr"] = Weights("m_claw:2 m_acid:10 m_spore:2 m_brute:.7 m_shell:2 m_vat:2 m_burst:0 m_moth:.3 m_veil:.3"),
    ["me"] = Weights("m_claw:2.5 m_spore:2.5 m_burst:.5 m_moth:.4 m_veil:.2"), ["rs"] = Weights("r_mite:5 r_auto:7 r_tri:2 r_tetra:4.5 r_moloch:1.6 r_bomb:4"),
    ["rm"] = Weights("r_mite:8 r_tri:3 r_moloch:2 r_tetra:1.6"), ["re"] = Weights("r_mite:10 r_tetra:3.5"), ["em"] = Weights("e_tank:6 e_aegis:1.5 e_rail:.8"),
    ["er"] = Weights("e_tank:5 e_frig:3 e_rail:.8 e_wing:.8"), ["es"] = Weights("e_wing:.7 e_rail:1.8"),
  };

  protected static bool Fights(Entity u) => !u.def.worker && u.def.house == null && u.def.id != "r_thresh";
  static double Price(Def d) => (d.cost[0] + d.cost[1] * .8) / d.pair;
  // What a body is worth in a fight, about 2 for a rifleman; the wounded count for less
  protected static double Might(Entity e) =>
    (e.kind == Kind.Building ? (e.def.w != null && e.prog >= 1 ? e.def.w[0].charge > 0 ? 5 : 2.8 : 0)
      : e.def.worker || e.def.inert || e.def.house != null ? 0
      : e.def.life > 0 ? .4
      : Price(e.def) / 45) * (.35 + .65 * e.hp / e.hpMax);

  protected readonly Sim s;
  protected readonly int pl;
  protected readonly AiLevel L;
  readonly char f;
  readonly Faction F;
  readonly Def great;
  readonly Dictionary<string, double> mix, mix0;
  readonly bool swarmed;
  protected string mode = "gather";
  /// <summary>Ticks by which this player is shifted against the others, so that not everybody thinks at the same time.</summary>
  public int off;
  protected (double x, double y) home;
  protected (double x, double y)? front;
  double wave, start;
  int lastPlace = -999;
  double alarm = -999, fled = -999, held = double.NegativeInfinity, bare = double.NegativeInfinity, since, slain;
  HashSet<int> squad = [];
  int lagN;
  (double x, double y)? rp;
  int rpAt;
  sealed class Memory { public int t; public Def d = null!; public double m, x, y; }
  readonly OrderedDictionary<int, Memory> seen = [];
  readonly Dictionary<Zone, int> saw = [];

  public Ai(Sim sim, int pl, string level = "normal") : this(sim, pl, AiLevel.Of(level)) { }
  public Ai(Sim sim, int pl, AiLevel level) {
    s = sim;
    this.pl = pl;
    L = level;
    Player me = sim.players[pl];
    f = me.f;
    F = Data.Factions[f];
    great = Data.Units.Find(u => u.only && u.F == f)!;
    // knows the terrain
    me.income = L.income;
    Array.Fill(me.seen, (byte)1);
    List<char> foes = sim.players.Where(p => !p.wild && sim.Hostile(pl, p.id)).Select(p => p.f).Distinct().ToList();
    swarmed = foes.Contains('m');
    mix = new(Mix[f]);
    if (foes.Count == 1 && Versus.TryGetValue($"{f}{foes[0]}", out var v)) foreach (var (id, w) in v) mix[id] = w;
    mix0 = new(mix);
    wave = L.wave;
    off = pl * 3;
    Entity? hq = sim.Builds(pl, b => b.def.hq).First();
    home = hq != null ? (hq.x, hq.y) : (sim.N / 2.0, sim.N / 2.0);
  }

  public virtual void Update() {
    int T = s.tick + off;
    bool run = L.micro && L.wise && Doomed(); // a warhead is on its way: nobody gets new orders until it has landed
    if (T % L.every == 0) {
      if (!run) Economy();
      Produce();
    }
    if (T % 10 == 0) {
      if (L.wise) Scout();
      if (!run) Army();
    }
    if (L.wise && T % 200 == 0) Counter();
    if (L.wise && f == 's' && T % 460 == 0) SetTraps();
    if (L.micro && T % 7 == 0) Micro();
    if (L.micro && T % 13 == 0 && !run) Favours();
    if (L.wise && f == 'e' && T % 25 == 0) Lifting();
  }

  protected static double Dist((double x, double y) a, (double x, double y) b) => M.Hyp(a.x - b.x, a.y - b.y);
  protected static double Dist(Entity a, (double x, double y) b) => M.Hyp(a.x - b.x, a.y - b.y);
  protected static double Dist(Entity a, Entity b) => M.Hyp(a.x - b.x, a.y - b.y);
  double Dist(Entity a) => Dist(a, home);

  // ---------- economy ----------
  sealed class Load { public Entity h = null!; public int n; public List<Entity> ore = []; }
  void Economy() {
    Player p = s.players[pl];
    List<Entity> ws = s.Units(pl, u => u.def.worker), bs = s.Builds(pl), hqs = bs.FindAll(b => b.def.hq);
    if (hqs.Count == 0 && p.res[0] < 400) return;
    List<Entity> done = hqs.FindAll(b => b.prog >= 1);
    // Idle and surplus workers: spread over the bases
    List<Load> load = done.ConvertAll(h => new Load {
      h = h, ore = s.list.FindAll(e => e.kind == Kind.Node && e.t == "ore" && !e.dead && M.Hyp(e.x - h.x, e.y - h.y) < 11),
    });
    foreach (Entity w in ws) if (Digs(w)) {
      Entity? n = s.Get(w.q[0].id);
      if (n?.kind == Kind.Node && load.Find(l => l.ore.Contains(n)) is Load l) l.n++;
    }
    void Send(Entity w) {
      Load? l = load.FindAll(l => l.ore.Count > 0).Best((a, b) => a.n / (double)a.ore.Count - b.n / (double)b.ore.Count);
      if (l == null) return;
      s.Command([w], Do.Gather, id: l.ore[M.Floor(s.Rand() * l.ore.Count)].id);
      l.n++;
    }
    foreach (Entity w in ws.FindAll(w => w.q.Count == 0)) Send(w);
    Load? over = load.Find(l => l.n > l.ore.Count * 2 + 2), under = load.Find(l => l.ore.Count > 0 && l.n < l.ore.Count);
    if (over != null && under != null) {
      Entity? w = ws.Find(w => Digs(w) && w.load == 0 && s.Get(w.q[0].id) is Entity n && over.ore.Contains(n));
      if (w != null) Send(w);
    }
    foreach (Entity g in bs.FindAll(b => b.def.gas && !b.def.auto && b.prog >= 1)) {
      List<Entity> on = ws.FindAll(w => Digs(w) && w.q[0].id == g.id);
      int max = L.wise
        ? (p.res[1] > (f == 'm' ? 220 : 100) && p.res[1] > p.res[0] * 1.5 ? 1 : 3)
        : p.res[1] > 350 && p.res[1] > p.res[0] * 1.5 ? 1 : 3;
      if (on.Count > max) { if (on.Find(w => w.load == 0) is Entity w) Send(w); }
      // enough aether for now
      else if (on.Count < max && ws.Count > 8) {
        Entity? w = ws.Find(w => Digs(w) && w.load == 0 && s.Get(w.q[0].id)?.kind == Kind.Node);
        if (w != null) s.Command([w], Do.Gather, id: g.id);
      }
    }
    if (f == 's') Scavenge(ws, hqs);
    if (f == 'r') Feed(hqs);
    // Finish abandoned construction and repair (Survivors)
    if (f == 's') foreach (Entity b in bs)
      if ((b.prog < 1 || b.hp < b.hpMax * .6) && !ws.Exists(w => w.q.Count > 0 && w.q[0].t == Do.Repair && w.q[0].id == b.id) && FreeWorker(b.x, b.y) is Entity w)
        s.Command([w], Do.Repair, id: b.id);
    // Workers
    int queued = hqs.Sum(h => h.jobs.Count(j => j.u == F.worker)) + s.Pods(pl).Count(q => q.uid == F.worker),
      want = Math.Min(L.workers, load.Sum(l => l.ore.Count * 2) + bs.Count(b => b.def.gas && !b.def.auto) * 3 + 2);
    if (ws.Count + queued < want && queued < done.Count + (f == 'm' ? 1 : 0))
      foreach (Entity h in done) if (h.jobs.Count < 1 && !(h.hush > s.tick) && p.res[0] >= 50 && p.sup < p.cap) { s.Train(h.id, F.worker); break; }
  }
  static bool Digs(Entity w) => w.q.Count > 0 && w.q[0].t == Do.Gather;

  // Survivors: send a few workers to wrecks that nobody guards
  void Scavenge(List<Entity> ws, List<Entity> hqs) {
    Player p = s.players[pl];
    int busy = ws.Count(w => w.q.Count > 0 && w.q[0].t == Do.Salvage);
    if (ws.Count < 9) return;
    foreach (Remains r in s.remains) {
      if (busy > 2) return;
      if (!r.mech || r.fix > 0 || r.v < 12 || ws.Exists(w => w.q.Count > 0 && w.q[0].id == r.id)
          || !(hqs.Exists(h => M.Hyp(h.x - r.x, h.y - r.y) < 34) || front is var (fx, fy) && M.Hyp(fx - r.x, fy - r.y) < 12))
        continue;
      if (s.Near(r.x, r.y, 9, e => s.Hostile(pl, e.pl)).Count > 0) continue;
      Def d = Data.All[r.def!];
      double[] c = Sim.FixCost(d);
      Entity? w = FreeWorker(r.x, r.y);
      if (w == null) return;
      s.Command([w.id], new Order {
        t = Do.Salvage, id = r.id, how = Data.Drivable(d) && p.res[0] >= c[0] && p.res[1] >= c[1] && p.sup + d.sup <= p.cap ? "fix" : "strip",
      });
      busy++;
    }
  }
  // Survivors: traps on the way that the enemy has to take
  void SetTraps() {
    Player p = s.players[pl];
    int n = s.list.Count(e => e.kind == Kind.Building && e.def.trap != null && e.pl == pl), N = s.N;
    if (p.res[0] < 220 || n > 11 || !s.Has(pl, "s_bar") || !Safe()) return;
    List<Entity> hqs = s.Builds(pl, b => b.def.hq && b.prog >= 1);
    int pick = M.Floor(s.Rand() * hqs.Count);
    var e = Enemy();
    if (hqs.Count == 0) return;
    Entity h = hqs[pick];
    ushort[] F = s.Field(e.x, e.y);
    var (hx, hy) = s.FreeSpot(h.x, h.y);
    int c = s.Ci(hx, hy);
    // follow the path to the enemy for a few steps
    double to = 11 + s.Rand() * 7;
    for (int i = 0; i < to; i++) {
      int best = c;
      foreach (var (a, b) in new[] { (1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1) }) {
        int k = c + b * N + a;
        if (F[k] < F[best]) best = k;
      }
      c = best;
    }
    double x = c % N + .5, y = c / N + .5;
    string id = s.Has(pl, "s_tech") && p.res[1] > 60 && s.Rand() < .3 ? "s_jar" : s.Rand() < .5 ? "s_mine" : "s_jaw";
    for (int k = 0; k < 14; k++) {
      double X = Math.Floor(x + (s.Rand() - .5) * 4) + .5, Y = Math.Floor(y + (s.Rand() - .5) * 4) + .5;
      if (s.CanPlace(pl, id, X, Y) != null) continue;
      Entity? w = FreeWorker(X, Y);
      if (w != null && Dist(w, (X, Y)) < 30) s.OrderBuild(w.id, id, X, Y);
      return;
    }
  }
  // Robots: keep harvesters alive and fed
  void Feed(List<Entity> hqs) {
    Player p = s.players[pl];
    int N = s.N, T = s.tick;
    List<Entity> us = s.Units(pl, u => u.def.id == "r_thresh"), done = hqs.FindAll(h => h.prog >= 1);
    var foe = Enemy();
    foreach (Entity u in us) {
      if (u.hp < u.hpMax * .5 && T - u.hurtAt < 60) { s.Command([u], Do.Move, home.x + 4, home.y + 4); continue; }
      if (!u.starved || u.q.Count > 0) continue;
      (double x, double y)? best = null;
      double bd = 1e9;
      for (int c = 0; c < N * N; c++) if (s.flora[c] != 0) {
        double x = c % N + .5, y = c / N + .5, h = Dist((x, y), home);
        if (h > M.Hyp(x - foe.x, y - foe.y) || h > 48) continue;
        double d = M.Hyp(x - u.x, y - u.y) + h * .5;
        if (d < bd) { bd = d; best = (x, y); }
      }
      u.starved = false;
      if (best is var (bx, by)) s.Command([u], Do.Move, bx, by); else bare = T;
    }
    int want = bare > T - 2400 ? 1 : Math.Min(L.bases + 1, 1 + T / 3600), n = us.Count + hqs.Sum(h => h.jobs.Count(j => j.u == "r_thresh"));
    if (n < want && s.Units(pl, u => u.def.worker).Count > 9 && p.res[0] >= 125 && done.Find(h => h.jobs.Count == 0 && !(h.hush > T)) is Entity b)
      s.Train(b.id, "r_thresh");
  }
  public Entity? FreeWorker(double x, double y) =>
    s.Units(pl, u => u.def.worker && u.load == 0 && (u.q.Count == 0 || u.q[0].t == Do.Gather)).Best((a, b) => Dist(a, (x, y)) - Dist(b, (x, y)));

  // ---------- building ----------
  bool PlaceHouse(string id) {
    Def d = Data.All[id];
    if (s.tick - lastPlace < 50) return false;
    (double x, double y)? spot = null;
    List<Entity> hqs = s.Builds(pl, b => b.def.hq);
    if (d.gas) {
      foreach (Entity h in hqs) {
        Entity? g = s.list.Find(e => e.kind == Kind.Node && e.t == "gas" && !e.dead && e.cover == 0 && M.Hyp(e.x - h.x, e.y - h.y) < 11);
        if (g != null) { spot = (g.x, g.y); break; }
      }
    } else if (d.hq) {
      List<BaseSite> free = s.map.bases.FindAll(b =>
        !s.list.Exists(e => e.kind == Kind.Building && e.def.hq && M.Hyp(e.x - b.x, e.y - b.y) < 8)
          && s.list.Exists(e => e.kind == Kind.Node && e.t == "ore" && !e.dead && M.Hyp(e.x - b.x, e.y - b.y) < 11));
      // the marked place may touch the ore: look around it
      foreach (BaseSite b in free.Stable((a, b) => Dist((a.x, a.y), home) - Dist((b.x, b.y), home)).Take(2)) {
        for (int k = 0; k < 60 && spot == null; k++) {
          double r = k * .1, x = M.Round(b.x + M.Cos(k * 2.4) * r), y = M.Round(b.y + M.Sin(k * 2.4) * r);
          if (s.CanPlace(pl, id, x, y) == null) spot = (x, y);
        }
        if (spot != null) break;
      }
    } else {
      List<Entity> anchors = [.. hqs, .. s.Builds(pl, b => b.def.creep > 0 && b.prog >= 1)];
      var e = Enemy();
      int pick = M.Floor(s.Rand() * anchors.Count);
      if (anchors.Count == 0) return false;
      Entity h0 = anchors[pick];
      for (int k = 0; k < 90 && spot == null; k++) {
        double r = 4 + s.Rand() * (d.creep > 0 ? 11 : d.size > 3 ? 12 : 9), toFoe = M.Atan2(e.y - h0.y, e.x - h0.x),
          a = d.w != null ? toFoe + (s.Rand() - .5) * 1.4 : s.Rand() * 6.283, o = d.size % 2 != 0 ? .5 : 0,
          x = Math.Floor(h0.x + M.Cos(a) * r) + o, y = Math.Floor(h0.y + M.Sin(a) * r) + o;
        if (s.CanPlace(pl, id, x, y) != null) continue;
        // leave lanes: the ring around the building must be free, and nothing between main building and ore
        double m = d.size / 2.0 + 1;
        bool ok = true;
        bool Taken(double X, double Y) { int c = s.Ci(X, Y); return c >= 0 && c < s.occ.Length && s.occ[c] != 0; }
        for (double i = -m + .5; i < m && ok; i++)
          if (Taken(x + i, y - m + .5) || Taken(x + i, y + m - .5) || Taken(x - m + .5, y + i) || Taken(x + m - .5, y + i)) ok = false;
        if (ok && s.list.Exists(n => n.kind == Kind.Node && M.Hyp(n.x - x, n.y - y) < 4 + d.size / 2.0
            && hqs.Exists(h => M.Hyp(h.x - n.x, h.y - n.y) < 11 && M.Hyp(h.x - x, h.y - y) < M.Hyp(h.x - n.x, h.y - n.y))))
          ok = false;
        if (ok) spot = (x, y);
      }
    }
    if (spot is not var (sx, sy) || FreeWorker(sx, sy) is not Entity w) return false;
    if (!s.OrderBuild(w.id, id, sx, sy)) return false;
    lastPlace = s.tick;
    return true;
  }

  void Produce() {
    Player p = s.players[pl];
    List<Entity> bs = s.Builds(pl);
    if (bs.Count == 0) return;
    static Order? Plans(Entity u) => u.q.Find(o => o.t == Do.Build);
    int Coming(string id) => bs.Count(b => b.def.id == id) + s.Units(pl, u => u.def.house == id || u.q.Exists(o => o.t == Do.Build && o.def == id)).Count;
    double pending = 0, due = 0;
    foreach (Entity u in s.Units(pl)) if (Plans(u) is Order o) {
      Def d = Data.All[o.def!];
      pending += d.cost[0];
      // a builder who is almost there needs his money now, a new base is saved for from the start
      if (d.hq || M.Hyp(o.x - u.x, o.y - u.y) < 7) due += d.cost[0];
    }
    double[] hold = [0, 0]; // savings for the next building
    int makers = bs.Count(b => b.prog >= 1 && Data.Trains(b.def.id).Count > 0);
    double supComing = bs.Where(b => b.prog < 1 && b.def.sup > 0).Sum(b => b.def.sup)
      + s.Units(pl, u => u.q.Exists(o => o.t == Do.Build && o.def == F.supply)).Count * 8;
    Energy E = p.en;
    if (f == 'r' && Coming("r_pow") > 0 && !bs.Exists(b => b.def.id == "r_pow" && b.prog < 1) && p.res[1] < 90
        && (E.make + E.eat * .7 < E.need * 1.15 + .4 || p.res[0] > 700 && Coming("r_pow") < 9)) {
      if (p.res[0] - pending >= 125) PlaceHouse("r_pow");
      hold = [125, 0];
    } else if (p.cap + supComing < Rules.MaxSupply && p.sup + 3 + makers * 1.8 > p.cap + supComing) {
      if (p.res[0] - pending >= 100) PlaceHouse(F.supply);
      hold = [100, 0];
    } else {
      bool wait = false;
      foreach (var (g, n) in f == 'e' && swarmed ? Swarmed : Plan[f]) {
        if (g == "T") { // raise the main building
          if (p.tier >= n || bs.Exists(b => b.jobs.Exists(j => j.tier > 0))) continue;
          Entity? b = bs.FindAll(b => b.def.hq && b.prog >= 1).Best((a, b) => b.tier - a.tier);
          string need = Tier.Req(f, n);
          if (b == null) continue;
          if (!s.Has(pl, need)) {
            if (Coming(need) > 0) continue;
            if (p.res[0] - pending >= Data.All[need].cost[0] && p.res[1] >= Data.All[need].cost[1]) PlaceHouse(need);
            break;
          }
          if (b.jobs.Count > 0) b.hush = s.tick + 400; // no more workers until it is empty
          else if (s.Raise(b.id, true)) break;
          if (p.res[0] < Tier.Cost[n][0] + 250) hold = Tier.Cost[n]; else if (b.jobs.Count == 0) continue; // it is the aether that is missing
          break;
        }
        string id = g == "HQ" ? F.hq : g == "SUPER" ? great.from! : g;
        if (g == "SUPER" && s.tick < 8 * 1200) continue;
        if (g == "HQ" && n > L.bases) continue;
        // No second base yet: only soldiers and the houses they come from, no luxury
        if (g == "HQ" && Coming(id) < n && !Safe()) { wait = true; continue; }
        if (wait && Coming(id) < n && Data.Trains(id).Count == 0 && p.res[0] < 500) continue;
        if (Coming(id) >= n) continue;
        Def d = Data.All[id];
        string? miss = d.req.FirstOrDefault(i => !s.Has(pl, i));
        if (p.tier < d.tier) continue;
        if (miss != null) {
          if (Coming(miss) > 0) continue;
          if (p.res[0] - pending >= Data.All[miss].cost[0]) PlaceHouse(miss);
          break;
        }
        if (d.gas && !s.list.Exists(e => e.kind == Kind.Node && e.t == "gas" && e.cover == 0 && bs.Exists(h => h.def.hq && M.Hyp(e.x - h.x, e.y - h.y) < 11))) continue;
        if (p.res[0] - pending >= d.cost[0] && p.res[1] >= d.cost[1]) {
          if (PlaceHouse(id)) break;
          continue; // no room for it: go on with the next step
        }
        if (p.res[0] < d.cost[0] + 300) hold = d.cost;
        if (p.res[0] > d.cost[0] + 300) continue; // stuck on aether or space: do not hoard, look at the next step
        break;
      }
    }
    Learn(bs);
    foreach (Entity b in bs) if (b.def.up && b.prog >= 1 && b.jobs.Count == 0) foreach (string up in new[] { "atk", "arm" }) {
      int l = p.Up(up);
      if (l >= p.tier || p.busy.Contains(up) || !(p.res[0] > Data.UpCost(l)[0] + 100) || !(p.res[1] > Data.UpCost(l)[1] + 25)) continue;
      s.Research(b.id, up);
      break;
    }
    // Train toward the wanted mix
    Dictionary<string, double> cnt = [];
    void Add(string id, double n) => cnt[id] = cnt.GetValueOrDefault(id) + n;
    foreach (Entity u in s.Units(pl)) Add(u.def.id, u.def.pair > 1 ? .5 : 1);
    foreach (Entity b in bs) {
      foreach (Job j in b.jobs) if (j.u != null) Add(j.u, 1);
      if (b.uid != null) Add(b.uid, 1);
    }
    // put something aside for the one great unit
    bool save = p.sup > 45 && s.Has(pl, great.from) && s.May(pl, great) && !s.Taken(pl, great.id) && p.sup + great.sup <= p.cap;
    if (save) hold = great.cost;
    // and for the warhead
    if (f == 'r' && L.wise && bs.Exists(b => b.def.id == "r_silo" && b.prog >= 1 && b.Ready("sunfall") - s.tick < 500)) hold = [
      Math.Max(hold[0], Data.Abilities["sunfall"].ore), Math.Max(hold[1], Data.Abilities["sunfall"].en * (save ? 1.2 : 2.4)),
    ];
    double Ratio(Def u) => cnt.GetValueOrDefault(u.id) / mix[u.id];
    // Robots get aether without lifting a hand, and their small ones need none: ore for the large one we lack most is put aside
    Def? Lack() {
      if (!L.wise || f != 'r') return null;
      List<Def> l = [];
      foreach (Entity b in bs) if (b.prog >= 1 && b.jobs.Count == 0 && !(b.hush > s.tick)) foreach (Def u in Data.Trains(b.def.id))
        if (u.cost[1] != 0 && !u.only && mix.GetValueOrDefault(u.id) != 0 && s.May(pl, u) && p.sup + Sim.SupplyOf(u) <= p.cap
            && p.res[1] >= hold[1] + u.cost[1]) l.Add(u);
      return l.Best((a, c) => Ratio(a) - Ratio(c));
    }
    foreach (Entity b in bs) {
      if (b.prog < 1) continue;
      for (int k = 0; k < 6; k++) {
        if (b.hush > s.tick) break;
        if (f == 'm' && !b.def.cradle ? s.Pods(pl).Count >= s.Slots(pl) : b.jobs.Count > (p.res[0] > 600 ? 1 : 0)) break;
        // leave something for what we lack most
        List<Def> opt = Data.Trains(b.def.id)
          .FindAll(u => mix.GetValueOrDefault(u.id) != 0 && s.May(pl, u) && !(u.only && s.Taken(pl, u.id)) && p.sup + Sim.SupplyOf(u) <= p.cap)
          .Stable((a, c) => Ratio(a) - Ratio(c));
        Def? first = Lack();
        double Kept(Def u) => first != null && Ratio(first) < Ratio(u) ? first.cost[0] : 0;
        bool Pays(Def u) => u.only
          ? p.res[0] >= u.cost[0] && p.res[1] >= u.cost[1]
          : p.res[0] - u.cost[0] >= hold[0] + due + Kept(u) && (u.cost[1] == 0 || p.res[1] - u.cost[1] >= hold[1] * (save ? 1 : .5))
            && (u == opt[0] || u.cost[1] == 0 || p.res[1] - u.cost[1] >= opt[0].cost[1] * .5);
        // changing an assembly line over takes time
        Def? u = opt.Find(Pays), run = b.run != null ? opt.Find(u => u.id == b.run.u) : null;
        if (run != null && Pays(run) && Ratio(run) < Ratio(opt[0]) * 1.6 + .25) u = run;
        if (u == null || !s.Train(b.id, u.id)) break;
        Add(u.id, 1);
      }
      if (b.rally == null && !b.def.hq && Data.Trains(b.def.id).Count > 0) { var r = RallyPoint(); s.SetRally(b.id, r.x, r.y); }
    }
  }
  // Have an ability researched as soon as there are enough of those who need it, the most useful one first
  void Learn(List<Entity> bs) {
    if (!L.micro) return;
    Player p = s.players[pl];
    Dictionary<string, double> n = [];
    foreach (Entity u in s.Units(pl)) n[u.def.id] = n.GetValueOrDefault(u.def.id) + Price(u.def);
    foreach (Entity b in bs) if (b.prog >= 1 && b.jobs.Count == 0) {
      double Worth(Lesson l) { double k = 0; foreach (Def u in l.who) k += n.GetValueOrDefault(u.id); return k; }
      Lesson? l = Data.LessonsAt(b.def.id)
        .FindAll(l => !p.know.Contains(l.ab) && !p.busy.Contains(l.ab) && p.tier >= l.tier && Worth(l) > (l.cost[0] + l.cost[1]) * 1.5)
        .Best((a, b) => Worth(b) - Worth(a));
      if (l != null && p.res[0] > l.cost[0] + 60 && p.res[1] > l.cost[1] + 15) s.Study(b.id, l.ab);
    }
  }
}
