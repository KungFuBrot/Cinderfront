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

if (args.Length > 0 && args[0] == "map") return Map(args[1], args.Length > 2 ? int.Parse(args[2]) : 3);
if (args.Length > 0 && args[0] == "duel") return Duel(args[1][0], args[2][0], args[3], uint.Parse(args[4]), args.Length > 5 ? double.Parse(args[5]) : 25);
return args.Length > 0 && args[0] == "trace" ? Trace(args[1..]) : 0;

// Draws a map with letters and checks it: # cliff, ~ chasm, : high ground, digits bases, letters outposts
static int Map(string id, int k) {
  Stopwatch w = Stopwatch.StartNew();
  Terrain m = new(Maps.Skirmish[id].o);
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
    g = new Session(new Arena(new Side { f = a[1][0], army = Army(a[1][0]) }, new Side { f = a[2][0], army = Army(a[2][0]) }, a[3]), uint.Parse(a[4]));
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
