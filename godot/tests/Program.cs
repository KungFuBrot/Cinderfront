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

return args.Length > 0 && args[0] == "trace" ? Trace(args[1..]) : 0;

// The counterpart of trace.mjs: prints the same checksums
static int Trace(string[] a) {
  Session? g = null;
  Sim s;
  Action step;
  int ticks, every, from;
  int I(int i) => a.Length > i ? int.Parse(a[i]) : 0;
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
