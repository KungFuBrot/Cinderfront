using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace Cinderfront.Core;

/// <summary>A mission of the campaign. Texts, map and players come from missions.json, what happens stands below.</summary>
public abstract class Story : Mission {
  // Voices of the story. They only speak; none of them is a unit on the field
  protected static readonly (string, string) Marta = ("Marta Grauwerk", "s_gun"), Vahl = ("Osric Vahl", "e_aegis"), Voice = ("Jonas Rehm", "m_brute"),
    Many = ("The Overgrown", "m_col"), Cust = ("CUSTODIAN", "r_tri"), Seven = ("Unit Seven", "r_auto"), Driver = ("Engine Driver Brandt", "s_worker"),
    Celeste = ("Admiral Celeste Vahl", "e_rail"), Oro = ("Lieutenant Oro", "e_guard"), Hedda = ("Old Hedda", "s_catch"), Lorenz = ("Pater Lorenz", "s_burn"),
    Dorn = ("Sergeant Emil Dorn", "s_walk"), Deep = ("Something below", "m_deep"), Child = ("A child", "s_sup");

  readonly HashSet<string> told = [];
  /// <summary>Does something the first time a condition is true.</summary>
  protected void Once(string key, bool cond, Action f) { if (cond && told.Add(key)) f(); }
  protected bool Told(string key) => told.Contains(key);

  /// <summary>Puts a building at the nearest spot that fits, even on ground that is not overgrown.</summary>
  protected static Entity? Put(Session g, int pl, string id, double x, double y) {
    double o = Data.All[id].size % 2 != 0 ? .5 : 0;
    for (int r = 0; r < 14; r++) for (int i = 0, n = r > 0 ? r * 8 : 1; i < n; i++) {
      double X = Math.Floor(x + M.Cos(i / (double)n * 6.283) * r) + o, Y = Math.Floor(y + M.Sin(i / (double)n * 6.283) * r) + o;
      string? bad = g.sim.CanPlace(pl, id, X, Y, true);
      if (bad == null || bad.StartsWith("Needs")) return g.sim.Build(id, pl, X, Y);
    }
    return null;
  }
  /// <summary>Troops around a place, for example "m_claw:7 m_acid:1". guard: they stay where they are.</summary>
  protected static List<Entity> Squad(Session g, int pl, string list, double x, double y, bool guard = false, double ang = 0) {
    List<Entity> l = [];
    foreach (string s in list.Split(' ', StringSplitOptions.RemoveEmptyEntries)) {
      string[] q = s.Split(':');
      int n = int.Parse(q[1]);
      for (int i = 0; i < Math.Max(n > 0 ? 1 : 0, M.Round(n * Campaign.Few)); i++) {
        double a = i * 2.4, r = .6 * Math.Sqrt(i + 1) + .5;
        Entity u = g.sim.Spawn(q[0], pl, x + M.Cos(a) * r, y + M.Sin(a) * r, ang);
        u.guard = guard;
        l.Add(u);
      }
    }
    return l;
  }
  protected static void Wave(Session g, int pl, string list, double x, double y, double toX, double toY)
    => g.sim.Command(Squad(g, pl, list, x, y, true), Do.Attackmove, toX, toY);
  protected static int Count(Session g, int pl, string id)
    => g.sim.list.Count(e => e.pl == pl && !e.dead && e.kind != Kind.Node && e.def.id == id && (e.kind == Kind.Unit || e.prog >= 1));
  protected static bool Near(Session g, int pl, double x, double y, double r)
    => g.sim.list.Exists(e => e.kind == Kind.Unit && !e.dead && e.pl == pl && M.Hyp(e.x - x, e.y - y) < r);
  protected static bool Alive(Session g, int pl) => g.sim.Builds(pl).Count > 0;
  protected static bool Troops(Session g) => g.sim.Units(0).Count > 0;
  protected static string Clock(double t) => $"{(int)Math.Floor(t / 60)}:{(int)Math.Floor(t % 60):00}";
  protected static (double x, double y)? First(Session g, params string[] ids)
    => g.sim.list.Find(e => e.kind != Kind.Node && !e.dead && ids.Contains(e.def.id)) is Entity e ? (e.x, e.y) : null;

  // Marked circles: a point counts once player troops stand in it and its guards are gone
  protected sealed class Point { public double x, y; public bool ok; public Entity? b; public string add = ""; }
  protected List<Point> pts = [];
  protected int taken;
  protected void Mark(Session g, double r, int color) => g.sim.markers = pts.ConvertAll(p => new Marker { x = p.x, y = p.y, r = r, c = color });
  protected void Take(Session g, double r, Action<Point, int> f) {
    foreach (Point p in pts) {
      if (p.ok || !Near(g, 0, p.x, p.y, r)) continue;
      if (g.sim.list.Exists(e => e.pl == 1 && !e.dead && !e.def.inert && M.Hyp(e.x - p.x, e.y - p.y) < 7)) continue;
      p.ok = true;
      taken++;
      g.sim.markers.RemoveAll(m => m.x == p.x && m.y == p.y);
      f(p, taken);
    }
  }
  protected Point? Open => pts.Find(p => !p.ok);

  // ---------- goals beside the way ----------
  /// <summary>Something that lies on the map, or somebody who waits there: happens when the first of the player's units comes close.</summary>
  sealed class Spot { public string id = ""; public double x, y; public Action f = () => { }; public Marker mark = null!; }
  readonly List<Spot> spots = [];
  readonly Dictionary<string, (string text, int n, int all)> finds = [];
  readonly List<(string id, Func<bool> ok)> last = [];
  int most = int.MaxValue;
  protected void Bonus(Session g, string id, string text) => g.Aim(id, text, true);
  /// <summary>A bonus goal: visit all these places. Each has something to tell.</summary>
  protected void Search(Session g, string id, string text, params (double x, double y, Action f)[] l) {
    finds[id] = (text, 0, l.Length);
    if (text != "") Bonus(g, id, l.Length > 1 ? $"{text} (0/{l.Length})" : text);
    foreach (var (x, y, f) in l) {
      var (X, Y) = g.sim.FreeSpot(x, y);
      Marker m = new() { x = X, y = Y, r = 1.1, c = 0xe8dcc0 };
      g.sim.markers.Add(m);
      spots.Add(new Spot { id = id, x = X, y = Y, f = f, mark = m });
    }
  }
  /// <summary>A bonus goal: bring most of them home.</summary>
  protected void Few(Session g, int n) { most = n; Bonus(g, "few", $"Lose no more than {n} units"); last.Add(("few", () => g.sim.players[0].stats.lost <= n)); }
  protected void Quick(Session g, int minutes) { Bonus(g, "quick", $"Finish within {minutes} minutes"); last.Add(("quick", () => g.time <= minutes * 60)); }
  /// <summary>A bonus goal that is decided when the mission is won.</summary>
  protected void Until(Session g, string id, string text, Func<bool> ok) { Bonus(g, id, text); last.Add((id, ok)); }
  public sealed override void Tick(Session g) {
    foreach (Spot s in spots.ToList()) {
      if (!Near(g, 0, s.x, s.y, 2.6)) continue;
      spots.Remove(s);
      g.sim.markers.Remove(s.mark);
      s.f();
      var (text, n, all) = finds[s.id];
      finds[s.id] = (text, ++n, all);
      if (text == "") continue;
      if (all > 1) g.Aim(s.id, $"{text} ({n}/{all})");
      if (n == all) g.Done(s.id);
    }
    if (g.sim.players[0].stats.lost > most) g.Fail("few");
    Play(g);
  }
  protected abstract void Play(Session g);
  public sealed override void Won(Session g) { foreach (var (id, ok) in last) if (ok()) g.Done(id); else g.Fail(id); }
  /// <summary>Something for the player's purse.</summary>
  protected static void Gift(Session g, double ore, double energy = 0) {
    Player p = g.sim.players[0];
    double[] c = Data.Bill(p.f, [ore, energy]);
    p.res[0] += c[0];
    p.res[1] += c[1];
  }
  /// <summary>Opens the last tier, so that the works of the super unit can be used, and makes room for it.</summary>
  protected static void Top(Session g) {
    g.sim.players[0].room = true;
    g.sim.players[0].start = 3;
    foreach (Entity b in g.sim.Builds(0, b => b.def.hq)) b.tier = 3;
  }
  // Attacks that come again and again
  protected double lastWave;
  protected int waves;
}

public static class Campaign {
  /// <summary>Few but tough: the numbers in the missions are from a time of larger armies.</summary>
  public const double Few = .7;
  sealed class Sheet {
    public string id = "", f = "", title = "", place = "";
    public int n;
    public string[] brief = [], after = [];
    public MapOptions map = new();
    public PlayerOptions[] players = [];
  }
  /// <summary>What the player has decided so far. Later missions remember it.</summary>
  public static readonly Dictionary<string, int> choices = [];
  public static Action<string, int>? onChoice;
  public static void Choose(string what, int how) { choices[what] = how; onChoice?.Invoke(what, how); }
  public static bool Chose(string what, int how) => choices.TryGetValue(what, out int v) && v == how;
  static List<Sheet> sheets = [];
  public static void Load(Func<string, string> read) => sheets = JsonSerializer.Deserialize<List<Sheet>>(read("missions"), Data.Json)!;
  public static IEnumerable<string> Ids => sheets.Select(s => s.id);
  public static Mission Get(string id) {
    Mission m = id switch {
      "s1" => new S1(), "s2" => new S2(), "s3" => new S3(), "m1" => new M1(), "m2" => new M2(), "m3" => new M3(), "r1" => new R1(), "r2" => new R2(),
      "r3" => new R3(), "e1" => new E1(), "e2" => new E2(), "e3" => new E3(), "s4" => new S4(), "m4" => new M4(), "r4" => new R4(), "e4" => new E4(), _ => throw new ArgumentException(id),
    };
    Sheet s = sheets.Find(s => s.id == id)!;
    (m.id, m.f, m.n, m.title, m.place, m.brief, m.after, m.map, m.players) = (id, s.f[0], s.n, s.title, s.place, s.brief, s.after, s.map, s.players);
    return m;
  }
}
