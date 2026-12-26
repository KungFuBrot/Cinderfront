using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using Cinderfront.Core;

CultureInfo.DefaultThreadCurrentCulture = CultureInfo.CurrentCulture = CultureInfo.InvariantCulture;
string folder = Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "data");
Data.Load(folder);
Campaign.Load(n => File.ReadAllText(Path.Combine(folder, n + ".json")));

if (args.Length > 0 && args[0] == "net") return NetTest.Run(args[1..]);
if (args.Length > 0 && args[0] == "map") return Map(args[1], args.Length > 2 ? int.Parse(args[2]) : 3);
if (args.Length > 0 && args[0] == "walk") { // walk <mission> <unit> x y tox toy: can it get there?
  double A(int i) => double.Parse(args[i]);
  Mission wm = Campaign.Get(args[1]);
  Sim ws = new(new Terrain(wm.map), wm.players);
  Entity u = ws.Spawn(args[2], 0, A(3), A(4));
  ws.Vision();
  ws.Command([u.id], new Order { t = Do.Attackmove, x = A(5), y = A(6) });
  for (int i = 0; i < 2400; i++) { ws.Step(); ws.events.Clear(); if (i % 200 == 0) Console.WriteLine($"{i / 20} s: {u.x:0.0},{u.y:0.0} orders {u.q.Count}"); }
  return 0;
}
if (args.Length > 0 && args[0] == "play") return Play(args[1], args.Length > 2 ? uint.Parse(args[2]) : 7, args.Contains("-v"), args.Contains("-b"));
if (args.Length > 0 && args[0] == "duel") return Duel(args[1][0], args[2][0], args[3], uint.Parse(args[4]), args.Length > 5 ? double.Parse(args[5]) : 25);
return args.Length > 0 && args[0] == "trace" ? Trace(args[1..]) : 0;

// Draws a map with letters and checks it: # cliff, ~ chasm, : high ground, digits bases, letters outposts
static int Map(string id, int k) {
  Stopwatch w = Stopwatch.StartNew();
  Terrain m = new(Maps.Skirmish.TryGetValue(id, out var sk) ? sk.o : Campaign.Get(id).map);
  long ms = w.ElapsedMilliseconds;
  int N = m.N;
  char At(int x, int y) {
    for (int i = 0; i < m.bases.Count; i++) if (Math.Abs(m.bases[i].x - x - k / 2.0) < k / 2.0 && Math.Abs(m.bases[i].y - y - k / 2.0) < k / 2.0) return "0123456789ABCDEF"[i];
    foreach (PostSite p in m.posts) if (Math.Abs(p.x - x - k / 2.0) <= k / 2.0 && Math.Abs(p.y - y - k / 2.0) <= k / 2.0) return p.id[2];
    int c = Math.Min(N - 1, y + k / 2) * N + Math.Min(N - 1, x + k / 2);
    float h = m.H[Math.Min(N - 1, y + k / 2) * (N + 1) + Math.Min(N - 1, x + k / 2)];
    return h < -1 ? '~' : m.marked[c] != 0 ? '%' : m.cliff[c] != 0 ? '#' : m.reachable[c] == 0 ? 'o' : h > 3 ? ':' : m.flora[c] != 0 ? '"' : '.';
  }
  for (int y = 0; y < N; y += k) Console.WriteLine(string.Concat(Enumerable.Range(0, (N + k - 1) / k).Select(x => At(x * k, y))));
  Sim s = new(m, [new() { faction = "s" }, new() { faction = "m" }, Wild.Player]);
  Console.WriteLine($"{id} {N}: {m.bases.Count} bases, {m.nodes.Count} nodes, {m.posts.Count} outposts, {m.wrecks.Count} wrecks, {m.wilds.Count} wild nests, {m.marks.Count} landmarks, {ms} ms");
  ushort[] f = s.Field(m.bases[1].x, m.bases[1].y);
  bool Ok(double x, double y) => m.reachable[(int)y * N + (int)x] != 0;
  foreach (BaseSite b in m.bases) if (!Ok(b.x, b.y)) Console.WriteLine($"  base {b.x},{b.y} cannot be reached");
  foreach (PostSite p in m.posts) if (!Ok(p.x + 2.5, p.y) && !Ok(p.x - 2.5, p.y)) Console.WriteLine($"  outpost {p.x},{p.y} cannot be reached");
  foreach (NodeSite n in m.nodes) if (m.cliff[(int)n.y * N + (int)n.x] != 0) Console.WriteLine($"  {n.t} {n.x},{n.y} stands on a cliff");
  for (int i = 0; i < m.bases.Count; i += 2) for (int j = -2; j <= 2; j++) for (int q = -2; q <= 2; q++)
    if (m.cliff[(int)(m.bases[i].y + j) * N + (int)(m.bases[i].x + q)] != 0) { Console.WriteLine($"  no room for the house at base {i}"); j = 9; break; }
  Console.WriteLine($"  way from start to start: {f[(int)m.bases[0].y * N + (int)m.bases[0].x]}");
  return 0;
}
// Plays a mission with a computer in the player's seat: it runs the base, goes where the mission points, and looks for the bonus goals if -b
static int Play(string id, uint seed, bool talk, bool bonus) {
  Mission mis = Campaign.Get(id);
  Session g = new(mis, seed, "normal", talk ? (who, _, text) => Console.WriteLine($"    {who}: {text}") : null, talk ? t => Console.WriteLine($"  [x] {t}") : null);
  Sim s = g.sim;
  bool home = s.Builds(0, b => b.def.hq).Count > 0 && s.Units(0, u => u.def.worker).Count > 0;
  Ai bot = home ? new(s, 0, new AiLevel { workers = 40, first = id[1] == '2' && id != "m2" ? 9999 : 200, wave = 30, raid = 1e9, target = id == "r4" ? (s.map.bases[2].x, s.map.bases[2].y) : null, passive = id == "r4" }) : new(s, 0);
  int due = 1200;
  double worst = 0;
  Stopwatch w = Stopwatch.StartNew();
  while (g.result == null && s.tick < 45 * 1200) {
    double t0 = w.Elapsed.TotalMilliseconds;
    (double x, double y)? G = mis.Goal(g);
    bool save = id is "m2" or "m4" && s.tick > due && G != null && s.players[0].res[0] < 100; // hold the money for the next spire
    if (home) { if (!save) bot.Update(); } else if (s.tick % 7 == 0) bot.Micro();
    if (s.tick % 20 == 0) foreach (Entity c in s.Builds(0, b => b.def.cradle && b.prog >= 1 && b.jobs.Count == 0)) s.Train(c.id, Data.Trains(c.def.id)[0].id, true);
    g.Step();
    s.events.Clear();
    worst = Math.Max(worst, w.Elapsed.TotalMilliseconds - t0);
    if (talk && s.tick == 20) Console.WriteLine($"  supply at the start {s.players[0].sup} of {s.players[0].cap}");
    if (talk && s.tick % 1200 == 0) { Entity? big = s.Units(0, u => u.def.only).FirstOrDefault(); Console.WriteLine($"  {g.time / 60:0} min: ore {s.players[0].res[0]:0} {s.players[0].res[1]:0}, supply {s.players[0].sup}, foes {string.Join("/", s.players.Skip(1).Select(q => q.sup))}, works {string.Join(" ", s.Builds(0, b => b.def.cradle).Select(b => b.def.id + " " + b.hp + (b.jobs.Count > 0 ? $" {b.jobs[0].t:0}/{b.jobs[0].T}" : "")))} {(big != null ? $"{big.def.id} at {big.x:0},{big.y:0} hp {big.hp:0} {(big.q.Count > 0 ? big.q[0].t + $" {big.q[0].x:0},{big.q[0].y:0}" : "")}" : "")}"); }
    List<Entity> own = s.Units(0, u => !u.def.worker && !(home && u.def.id == "r_thresh"));
    if (own.Count == 0) continue;
    if (id == "r4" && s.tick % 60 == 0 && own.Find(u => u.def.only) is Entity titan && G is var (tx, ty)) s.Command([titan.id], new Order { t = Do.Move, x = tx, y = ty });
    Marker? find = bonus ? s.markers.FirstOrDefault(m => m.r == 1.1) : null;
    if (!home && s.tick % 40 == 0) { // no base: fight forward together, rest until healed, then step onto the goal
      bool foes = own.Exists(u => s.Near(u.x, u.y, 11, e => e.pl == 1 && !e.def.inert).Count > 0), rest = own.Count(u => u.hp < u.hpMax * .75) > own.Count * .3 && (mis.f != 'r' || own.Exists(u => u.def.heal != null));
      if (!foes && rest) {
        s.Command(own, Do.Stop);
        foreach (Entity u in own) if (u.hp < u.hpMax * .75 && u.Can("recall") && u.lift == 0) s.UseAbility([u.id], "recall");
      } else if (find != null) s.Command(own, Do.Attackmove, find.x, find.y);
      else if (G is var (x, y)) s.Command(own, Do.Attackmove, x, y);
    } else if (home && s.tick % 200 == 0 && s.tick > 1200) {
      if (find != null && own.Count > 8) s.Command(own.Take(8), Do.Move, find.x, find.y);
      // where the computer would not go by itself: circles, outposts, the way of the Titan
      bool special = s.markers.Exists(m => m.r > 3 && m.r < 5) || id[1] == '4';
      if (G is var (x, y) && special && (own.Count > 14 || s.markers.Exists(m => m.r == 4))) s.Command(own.Skip(find != null ? 8 : 0), Do.Attackmove, x, y);
    }
    if (id is "m2" or "m4" && s.tick > due && s.tick % 20 == 0 && G is var (gx, gy)) { // spread the overgrowth along the walking path
      Player p = s.players[0];
      Array.Fill(p.seen, (byte)1);
      if (p.res[0] < 100 || s.Units(0, u => u.q.Exists(o => o.def == "m_sup")).Count > 0 || s.creep[s.Ci(gx, gy)] != 0) continue;
      ushort[] F = s.Field(gx, gy);
      Entity? hand = s.Units(0, u => u.def.worker && !u.q.Exists(o => o.t == Do.Build)).FirstOrDefault();
      (double x, double y)? best = null;
      int bd = int.MaxValue;
      foreach (Entity b in s.Builds(0, b => b.def.creep > 0 && b.prog >= 1)) for (double a = 0; a < 6.28; a += .4) {
        double X = Math.Round(b.x + Math.Cos(a) * 9), Y = Math.Round(b.y + Math.Sin(a) * 9);
        int c = s.Ci(Math.Clamp(X, 1, s.N - 2), Math.Clamp(Y, 1, s.N - 2));
        if (F[c] < bd && s.CanPlace(0, "m_sup", X, Y) == null) { bd = F[c]; best = (X, Y); }
      }
      if (hand != null && best is var (bx, by) && s.OrderBuild(hand.id, "m_sup", bx, by)) due = s.tick + 300;
    }
  }
  string end = g.result == null ? "TIMEOUT" : g.result.win ? "WIN" : "LOSE " + g.result.why;
  Console.WriteLine($"{id} {end} at {g.time / 60:0.0} min, lost {s.players[0].stats.lost}, {w.Elapsed.TotalSeconds:0} s, slowest {worst:0} ms | {string.Join("; ", g.objectives.Select(o => (o.done ? "[x] " : o.failed ? "[-] " : "[ ] ") + (o.bonus ? "* " : "") + o.text))}");
  return 0;
}
// Computer against computer, prints who wins and how fast the rules run
static int Duel(char a, char b, string map, uint seed, double minutes) {
  Terrain m = new(Maps.Skirmish[map].o);
  Sim s = new(m, [new() { faction = a.ToString() }, new() { faction = b.ToString() }, Wild.Player], seed);
  s.Base(0, m.bases[0]);
  s.Base(1, m.bases[1]);
  Wild.Settle(s, 2);
  s.Vision();
  Ai[] ais = [new(s, 0), new(s, 1)];
  Stopwatch w = Stopwatch.StartNew();
  double worst = 0;
  int most = 0, taken = 0;
  while (s.tick < minutes * 1200 && s.Builds(0).Count > 0 && s.Builds(1).Count > 0) {
    double t = w.Elapsed.TotalMilliseconds;
    foreach (Ai x in ais) x.Update();
    s.Step();
    s.events.Clear();
    worst = Math.Max(worst, w.Elapsed.TotalMilliseconds - t);
    if (s.tick % 200 == 0) { most = Math.Max(most, s.Builds(0, x => x.def.hq).Count + s.Builds(1, x => x.def.hq).Count); taken = Math.Max(taken, s.posts.Count(p => p.own >= 0)); }
  }
  string win = s.Builds(0).Count == 0 ? b.ToString() : s.Builds(1).Count == 0 ? a.ToString() : "-";
  Console.WriteLine($"{a}{b} {map} -> {win} after {s.tick / 1200.0:0.0} min, {w.Elapsed.TotalMilliseconds / s.tick:0.00} ms/tick, slowest {worst:0} ms, {most} main buildings at most, {taken} outposts taken, lost {s.players[0].stats.lost}/{s.players[1].stats.lost}");
  return 0;
}

// The counterpart of trace.mjs: prints the same checksums
static int Trace(string[] a) {
  Session? g = null;
  Sim s;
  Action step;
  int ticks, every, from;
  int I(int i) => a.Length > i ? int.Parse(a[i]) : 0;
  if (a[0] == "trial") {
    static string Num(Damage? m) => m == null ? "-" : D(m.v) + (m.once ? "!" : "");
    foreach (var (d, dug) in Trial.Entries().Where((_, i) => i % I(1) == I(2))) {
      Row r = Trial.Measure(d, dug);
      Console.WriteLine($"{d.id} {(dug ? 1 : 0)} {D(r.life)} {D(r.pace)} {string.Join(" ", Trial.Kinds.Select(k => Num(r.hit[k])))} {string.Join(" ", r.deeds.Select(q => $"{q.ab}:{D(q.dmg)}:{(q.ok ? "true" : "false")}"))}");
    }
    return 0;
  }
  static Dictionary<string, int> Army(char f) => Data.Units.Where(u => u.F == f && u.from != null && !u.worker).Select((u, i) => (u.id, n: u.only ? 1 : 1 + i % 3)).ToDictionary(x => x.id, x => x.n);
  if (a[0] == "duel") {
    (ticks, every, from) = (I(5), I(6), I(7));
    Terrain m = new(Maps.Skirmish[a[3]].o);
    s = new Sim(m, [new() { faction = a[1] }, new() { faction = a[2] }, Wild.Player], uint.Parse(a[4]));
    s.Base(0, m.bases[0]);
    s.Base(1, m.bases[1]);
    Wild.Settle(s, 2);
    s.Vision();
    Ai[] ais = [new(s, 0), new(s, 1)];
    step = () => { foreach (Ai x in ais) x.Update(); s.Step(); };
  } else if (a[0] == "mission") {
    (ticks, every, from) = (I(3), I(4), I(5));
    g = new Session(Campaign.Get(a[1]), uint.Parse(a[2]));
    s = g.sim;
    Ai hands = new(s, 0);
    bool bot = s.Builds(0, b => b.def.hq).Count > 0 && s.Units(0, u => u.def.worker).Count > 0;
    step = () => {
      if (bot) hands.Update();
      else {
        if (s.tick % 7 == 0) hands.Micro();
        if (s.tick % 40 == 0 && g.mis.Goal(g) is var (x, y)) s.Command(s.Units(0), Do.Attackmove, x, y);
      }
      g.Step();
    };
  } else {
    (ticks, every, from) = (I(5), I(6), I(7));
    g = new Session(new Arena(new Side { f = a[1][0], army = Army(a[1][0]) }, new Side { f = a[2][0], army = Army(a[2][0]) }, a[3], a[0] == "feud", a[0] == "feud"), uint.Parse(a[4]));
    s = g.sim;
    step = g.Step;
  }
  static string D(double x) => x.ToString("R", CultureInfo.InvariantCulture);
  string Line() {
    double x = 0, y = 0, hp = 0, q = 0;
    int n = 0;
    foreach (Entity e in s.list) { n++; x += e.x; y += e.y; hp += e.t == "post" ? 1 : e.hp; q += e.amt; }
    string end = g?.result is not Result r ? "" : r.win ? "win" : g.mis.Watching ? r.winner.ToString() : "lose";
    return $"{s.tick} {n} {D(x)} {D(y)} {D(hp)} {D(q)} {string.Join(",", s.players.Select(p => D(p.res[0]) + "/" + D(p.res[1])))} {s.proj.Count} {s.zones.Count} {s.remains.Count} {end}";
  }
  Terrain t = s.map;
  double sum = 0;
  foreach (float h in t.H) sum += h;
  Console.WriteLine($"map {D(sum)} {t.cliff.Sum(c => c)} {t.flora.Sum(c => c)} {t.wrecks.Count} {t.wilds.Count} {t.props.Count} {t.marks.Count}");
  Console.WriteLine(Line());
  int who = int.Parse(Environment.GetEnvironmentVariable("WHO") ?? "-1");
  Stopwatch w = Stopwatch.StartNew();
  for (int i = 0; i < ticks; i++) {
    step();
    s.events.Clear();
    if (s.tick >= from && s.tick % every == 0) Console.WriteLine(Line());
    if (s.tick == who) foreach (Entity e in s.list) if (e.kind != Kind.Node) {
      string jobs = e.kind == Kind.Unit ? string.Join("|", e.q.Select(o => o.t.ToString().ToLower())) : string.Join("|", e.jobs.Select(j => j.u ?? j.up ?? j.ab ?? j.tier.ToString()));
      Console.WriteLine($"   {e.id} {e.def.id} {D(e.x)} {D(e.y)} {D(e.hp)} {D(e.ang)} {D(e.cd)} {e.tgt} {jobs}");
    }
  }
  Console.Error.WriteLine($"c# {w.Elapsed.TotalMilliseconds / ticks:0.000} ms/tick");
  return 0;
}
