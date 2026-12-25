using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace Cinderfront.Core;

/// <summary>A mission of the campaign. Texts, map and players come from missions.json, what happens stands below.</summary>
public abstract class Story : Mission {
  // Voices of the story. They only speak; none of them is a unit on the field
  protected static readonly (string, string) Marta = ("Marta Grauwerk", "s_burn"), Vahl = ("Osric Vahl", "s_ship"), Voice = ("Jonas Rehm", "m_brute"),
    Many = ("The Overgrown", "m_col"), Cust = ("CUSTODIAN", "r_tri"), Seven = ("Unit Seven", "r_auto"), Driver = ("Engine Driver Brandt", "s_worker"),
    Celeste = ("Admiral Celeste Vahl", "e_rail"), Oro = ("Lieutenant Oro", "e_guard");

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
  static List<Sheet> sheets = [];
  public static void Load(Func<string, string> read) => sheets = JsonSerializer.Deserialize<List<Sheet>>(read("missions"), Data.Json)!;
  public static IEnumerable<string> Ids => sheets.Select(s => s.id);
  public static Mission Get(string id) {
    Mission m = id switch {
      "s1" => new S1(), "s2" => new S2(), "s3" => new S3(), "m1" => new M1(), "m2" => new M2(), "m3" => new M3(), "r1" => new R1(), "r2" => new R2(),
      "r3" => new R3(), "e1" => new E1(), "e2" => new E2(), "e3" => new E3(), _ => throw new ArgumentException(id),
    };
    Sheet s = sheets.Find(s => s.id == id)!;
    (m.id, m.f, m.n, m.title, m.place, m.brief, m.after, m.map, m.players) = (id, s.f[0], s.n, s.title, s.place, s.brief, s.after, s.map, s.players);
    return m;
  }
}

// ======================= SURVIVORS =======================
sealed class S1 : Story {
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], n = s.map.bases[1], e = s.map.bases[2];
    s.Base(0, b, 7);
    Put(g, 0, "s_sup", b.x + 6, b.y - 6);
    Squad(g, 0, "s_gun:5 s_burn:1", b.x + 8, b.y - 4);
    Put(g, 1, "m_sup", n.x, n.y);
    Put(g, 1, "m_tur", n.x - 5, n.y - 3);
    Squad(g, 1, "m_claw:7 m_acid:1", n.x - 4, n.y - 6, true);
    Put(g, 1, "m_hq", e.x, e.y);
    Put(g, 1, "m_pit", e.x - 6, e.y + 5);
    Put(g, 1, "m_tur", e.x - 8, e.y + 7);
    Put(g, 1, "m_tur", e.x - 4, e.y + 9);
    Squad(g, 1, "m_claw:10 m_acid:4", e.x - 7, e.y + 8, true);
    g.Aim("bar", "Build a Muster Hall");
    g.Aim("army", "Train Riveters (0/6)");
    g.Aim("nest", "Destroy the nest in the south-east");
    g.Aim("heart", "Destroy the Motherheart in the north-east");
    g.Say(Marta, "No light in the winding tower. Get the stove going, people. We are staying longer than planned.");
    g.Say(Driver, "There are old machines lying about, boss. Send a Scavenger to a wreck, and it will either drive again or feed us for a day.");
    lastWave = 60;
  }
  public override void Tick(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], n = s.map.bases[1], e = s.map.bases[2];
    int k = Math.Min(6, Count(g, 0, "s_gun"));
    Once("bar", Count(g, 0, "s_bar") > 0, () => {
      g.Done("bar");
      g.Say(Marta, "The hall stands. Hand out the guns, and write down the names.");
    });
    if (!Told("army")) { g.Aim("army", $"Train Riveters ({k}/6)"); Once("army", k >= 6, () => g.Done("army")); }
    Once("see", Near(g, 0, n.x, n.y, 15), () => g.Say(Marta, "Hold your fire for a second ... that thing is wearing a miner's helmet."));
    Once("nest", !s.list.Exists(x => x.kind == Kind.Building && x.pl == 1 && M.Hyp(x.x - n.x, x.y - n.y) < 14), () => {
      g.Done("nest");
      g.Say(Many, "Mmmarta ... come ... shift ... begins ...");
    });
    Once("heart", Count(g, 1, "m_hq") == 0, () => g.Done("heart"));
    if (Told("heart") && Told("nest")) g.Win();
    if (g.time > 150 && g.time - lastWave > 85) {
      lastWave = g.time;
      waves++;
      Wave(g, 1, $"m_claw:{Math.Min(14, 2 + waves * 2)} m_acid:{Math.Min(8, waves / 2)}", e.x - 9, e.y + 9, b.x, b.y);
    }
    if (!Alive(g, 0)) g.Lose("Your base was overrun.");
  }
  public override (double x, double y)? Goal(Session g) { BaseSite b = g.sim.map.bases[Told("nest") ? 2 : 1]; return (b.x, b.y); }
}
sealed class S2 : Story {
  Entity train = null!;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0];
    s.Base(0, b, 10);
    train = s.Build("x_train", 0, 50, 36);
    Put(g, 0, "s_sup", b.x - 2, b.y - 7);
    Put(g, 0, "s_sup", b.x + 1, b.y - 8);
    Put(g, 0, "s_bar", b.x + 7, b.y + 2);
    Put(g, 0, "s_tur", 35, 35);
    Put(g, 0, "s_tur", 54, 53);
    Squad(g, 0, "s_gun:6 s_burn:2", 46, 40);
    g.Aim("time", "Hold the armoured train 9:00");
    g.Aim("live", "The train must survive");
    g.Say(Driver, "Boiler's cold as a grave, Marta. Nine minutes. Can't do it in less.");
    g.Say(Marta, "Then nine minutes it is. Towers on the ramps, Thunder Rollers dug in behind them. And whatever falls over out there belongs to us.");
    lastWave = 30;
  }
  static readonly (double x, double y)[] gates = [(20, 20), (68, 68), (70, 24)];
  public override void Tick(Session g) {
    double left = Math.Max(0, 540 - g.time);
    g.Aim("time", $"Hold the armoured train {Clock(left)}");
    if (g.time > 75 && g.time - lastWave > 42 && left > 12) {
      lastWave = g.time;
      int k = ++waves;
      bool odd = k % 2 != 0;
      var a = gates[k % 3];
      var c = gates[(k + 1) % 3];
      Wave(g, 1, $"r_auto:{3 + k} r_thresh:{(k > 2 && odd ? 1 : 0)} r_tri:{k / 3} r_weld:{(k > 5 ? 1 : 0)} r_bomb:{(k > 6 && odd ? 1 : 0)}", a.x, a.y, train.x, train.y);
      if (k > 7) Wave(g, 1, "r_auto:5", c.x, c.y, train.x, train.y);
    }
    Once("a", g.time > 200, () => g.Say(Cust, "Citizens. You are leaving the supervised area. Please remain seated. Collection will be with you shortly."));
    Once("b", g.time > 330, () => g.Say(Vahl, "This is Osric Vahl. Leave the third wagon behind. Take the people, but leave that wagon."));
    Once("c", g.time > 480, () => g.Say(Driver, "Pressure's rising! One more minute, hold those ramps!"));
    if (train.dead) g.Lose("The armoured train was destroyed.");
    if (left > 0) return;
    g.Done("time");
    g.Done("live");
    g.Win();
  }
  public override (double x, double y)? Goal(Session g) => (train.x, train.y);
}
sealed class S3 : Story {
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], e = s.map.bases[1], e2 = s.map.bases[3];
    s.Base(0, b, 10);
    Put(g, 0, "s_sup", b.x + 7, b.y - 5);
    Put(g, 0, "s_bar", b.x + 5, b.y + 6);
    Put(g, 0, "s_tur", b.x + 9, b.y - 10);
    Put(g, 0, "s_tur", b.x + 12, b.y - 7);
    Squad(g, 0, "s_gun:9 s_burn:2 s_walk:2", b.x + 8, b.y - 8);
    s.Base(1, e, 12);
    Put(g, 1, "r_hq", e2.x, e2.y);
    Put(g, 1, "r_pow", e.x - 7, e.y + 5);
    Put(g, 1, "r_pow", e2.x + 5, e2.y - 5);
    Put(g, 1, "r_line", e.x + 5, e.y + 8);
    Put(g, 1, "r_tur", e.x - 9, e.y + 9);
    Put(g, 1, "r_tur", e.x - 6, e.y + 11);
    Put(g, 1, "r_tur", e2.x - 6, e2.y);
    Squad(g, 1, "r_auto:7 r_tri:2 r_weld:1", e2.x - 6, e2.y + 4, true);
    Squad(g, 1, "r_auto:5 r_tri:2", e.x - 7, e.y + 8, true);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 480, wave = 9, grow = 3, workers = 16, bases = 2, income = .4 }));
    g.Aim("hq", "Destroy both Central Cores");
    g.Say(Vahl, "You do not understand what you are breaking. It only ever did what we asked of it.");
    g.Say(Marta, "I know. That is the problem.");
  }
  public override void Tick(Session g) {
    int n = Count(g, 1, "r_hq");
    g.Aim("hq", $"Destroy both Central Cores ({n} left)");
    Once("one", n < 2 && g.time > 5,
      () => g.Say(Cust, "Marta Grauwerk. Service number four-one-one. You have not eaten today. Please ... look after ... your ..."));
    if (n == 0) { g.Done("hq"); g.Win(); }
    if (!Alive(g, 0)) g.Lose("Your base was overrun.");
  }
  public override (double x, double y)? Goal(Session g) => First(g, "r_hq");
}

// ======================= MUTANTS =======================
sealed class M1 : Story {
  public override void Setup(Session g) {
    Sim s = g.sim;
    Squad(g, 0, "m_spore:1 m_brute:1 m_claw:12 m_acid:4", 14, 65, ang: -.8);
    pts = [
      new() { x = 30, y = 62, add = "m_claw:10 m_acid:4" }, new() { x = 40, y = 40, add = "m_acid:6 m_burst:6 m_brute:2" },
      new() { x = 62, y = 44, add = "m_col:1 m_vat:1 m_claw:10" },
    ];
    foreach (Point p in pts) (p.x, p.y) = s.FreeSpot(p.x, p.y);
    Mark(g, 2.4, 0xa8ff3a);
    Squad(g, 1, "r_auto:3", 29, 60, true);
    Squad(g, 1, "r_auto:3", 33, 52, true);
    Squad(g, 1, "r_auto:4 r_thresh:1", 41, 38, true);
    Put(g, 1, "r_tur", 38, 43);
    Squad(g, 1, "r_auto:4", 52, 33, true);
    Squad(g, 1, "r_auto:5 r_tri:1 r_thresh:1", 60, 47, true);
    Put(g, 1, "r_hq", 67, 13);
    Put(g, 1, "r_line", 60, 14);
    Put(g, 1, "r_pow", 66, 20);
    Put(g, 1, "r_tur", 60, 22);
    Squad(g, 1, "r_auto:7 r_thresh:1 r_tri:2 r_weld:1", 62, 20, true);
    g.Aim("pts", "Wake the sleepers (0/3)");
    g.Aim("camp", "Destroy the Central Core");
    g.Say(Voice, "I was ... someone. A number. Four-zero-seven. They never dug for us.");
    g.Say(Many, "More are sleeping here. Drive off the tin guards and step into the circle. Eat what falls, it makes you large.");
  }
  static readonly string[] lines = ["We smell you, brother.", "More mouths. More hands.", "All are awake. Up now, toward the light, toward the noise."];
  public override void Tick(Session g) {
    Take(g, 2.8, (p, n) => {
      Squad(g, 0, p.add, p.x, p.y);
      g.sim.Say(new Ev { t = "cast", ab = "brood", x = p.x, y = p.y, pl = 0 });
      g.Say(n < 3 ? Many : Voice, lines[n - 1]);
    });
    if (!Told("all")) g.Aim("pts", $"Wake the sleepers ({taken}/3)");
    Once("all", taken == 3, () => g.Done("pts"));
    if (Count(g, 1, "r_hq") == 0) { g.Done("camp"); g.Win(); }
    if (!Troops(g)) g.Lose("Nothing is left that breathes.");
  }
  public override (double x, double y)? Goal(Session g) => Open is Point p ? (p.x, p.y) : (66, 14);
}
sealed class M2 : Story {
  double held;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], e = s.map.bases[1];
    s.Base(0, b, 9);
    Put(g, 0, "m_sup", b.x + 7, b.y + 3);
    Put(g, 0, "m_pit", b.x - 4, b.y + 7);
    Squad(g, 0, "m_claw:14 m_acid:5", b.x + 7, b.y + 6);
    // two old roots show the way
    Put(g, 0, "m_sup", 36, 36);
    Put(g, 0, "m_sup", 24, 40);
    s.Base(1, e, 10);
    Put(g, 1, "r_pow", e.x - 6, e.y + 4);
    Put(g, 1, "r_line", e.x - 7, e.y - 5);
    Put(g, 1, "r_tur", 72, 75);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 500, wave = 9, grow = 4, workers = 14, bases = 1, income = .5 }));
    foreach (var (x, y) in new[] { (22, 52), (50, 50), (80, 48) }) { var (X, Y) = s.FreeSpot(x, y); pts.Add(new() { x = X, y = Y }); }
    Mark(g, 3.5, 0xffa040);
    Squad(g, 1, "r_auto:3", 50, 50, true);
    Squad(g, 1, "r_auto:3 r_thresh:1", 80, 48, true);
    g.Aim("pts", "Let all three springs be overgrown (0/3)");
    g.Aim("hold", "Hold all three springs for 60 seconds");
    g.Say(Voice, "There. There. And there. You can hear the water under the slag.");
    g.Say(Many, "Plant spires. Each spire carries the green to the next. And let nothing with a burner come near them.");
  }
  public override void Tick(Session g) {
    Sim s = g.sim;
    int n = 0;
    for (int i = 0; i < pts.Count; i++) {
      Point p = pts[i];
      p.ok = s.creep[s.Ci(p.x, p.y)] != 0;
      s.markers[i].c = p.ok ? 0xa8ff3a : 0xffa040;
      if (p.ok) n++;
    }
    held = n == 3 ? held + Session.Dt : 0;
    g.Aim("pts", $"Let all three springs be overgrown ({n}/3)");
    g.Aim("hold", n == 3 ? $"Hold the springs for {Math.Ceiling(60 - held)} s" : "Hold all three springs for 60 seconds");
    Once("a", n == 1, () => g.Say(Many, "The first one is running again."));
    Once("b", n == 3, () => g.Say(Voice, "All three! Hold them until the ground drinks its fill!"));
    if (held >= 60) {
      g.Done("pts");
      g.Done("hold");
      g.Win();
    }
    if (!Alive(g, 0)) g.Lose("Nothing is left that breathes.");
  }
  public override (double x, double y)? Goal(Session g) => Open is Point p ? (p.x, p.y) : null;
}
sealed class M3 : Story {
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], k = s.map.bases[1], o = s.map.bases[2];
    s.Base(0, b, 12);
    Put(g, 0, "m_sup", b.x + 7, b.y - 4);
    Put(g, 0, "m_pit", b.x - 7, b.y - 5);
    Squad(g, 0, "m_claw:12 m_acid:5 m_brute:1", b.x, b.y - 9);
    s.Base(1, k, 9);
    Put(g, 1, "s_sup", k.x + 7, k.y - 2);
    Put(g, 1, "s_tur", 27, 28);
    s.Base(2, o, 9);
    Put(g, 2, "r_pow", o.x - 7, o.y + 1);
    Put(g, 2, "r_tur", o.x - 7, o.y + 4);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 420, wave = 12, grow = 5, workers = 18, bases = 1, income = .7 }));
    g.ais.Add(new Ai(s, 2, new AiLevel { first = 560, wave = 12, grow = 5, workers = 18, bases = 1, income = .7 }));
    g.Aim("k", "Destroy the Last Bastion of the Survivors");
    g.Aim("o", "Destroy the Central Core of the Robots");
    g.Say(Cust, "Attention. Unregistered organisms in the park area. Please leave the lawn.");
    g.Say(Voice, "It was never your lawn.");
  }
  public override void Tick(Session g) {
    Once("k", Count(g, 1, "s_hq") == 0, () => {
      g.Done("k");
      g.Say(Marta, "Jonas? Jonas Rehm, level seven? ... Dear God. We counted you among the dead.");
    });
    Once("o", Count(g, 2, "r_hq") == 0, () => { g.Done("o"); g.Say(Many, "The humming has stopped. Now you can hear the birds."); });
    if (Told("k") && Told("o")) g.Win();
    if (!Alive(g, 0)) g.Lose("Nothing is left that breathes.");
  }
  public override (double x, double y)? Goal(Session g) => First(g, "s_hq", "r_hq");
}

// ======================= ROBOTS =======================
sealed class R1 : Story {
  public override void Setup(Session g) {
    Squad(g, 0, "r_auto:9 r_tri:3 r_weld:2", 13, 15, ang: .8);
    foreach (var (x, y) in new[] { (42, 22), (20, 66), (67, 67) }) { Entity b = Put(g, 1, "x_relic", x, y)!; pts.Add(new() { x = b.x, y = b.y, b = b }); }
    Mark(g, 2.8, 0xb06cff);
    Squad(g, 1, "m_claw:8", 28, 32, true);
    Squad(g, 1, "m_claw:11 m_acid:3", 42, 27, true);
    Squad(g, 1, "m_claw:14 m_acid:5 m_burst:4 m_brute:1", 22, 62, true);
    Put(g, 1, "m_tur", 25, 64);
    Squad(g, 1, "m_claw:14 m_acid:7 m_brute:2 m_vat:1", 64, 63, true);
    Put(g, 1, "m_tur", 62, 66);
    Put(g, 1, "m_sup", 70, 62);
    Squad(g, 1, "m_acid:4 m_claw:4", 56, 32, true);
    Squad(g, 1, "m_claw:12 m_acid:4 m_shell:1", 48, 62, true);
    Squad(g, 1, "m_claw:8", 12, 40, true);
    g.Aim("rel", "Recover the memory banks (0/3)");
    g.Say(Cust, "Unit Seven. Three banks. Clear the circles and bring them home. Keep your group together: neighbours count for each other, and count faster.");
    g.Say(Seven, "Understood. Tickets, please.");
  }
  static readonly string[] lines = [
    "One bank. There is a voice on it, but it is too small to understand.", "Reinforcements have been dispatched. One is still missing.",
    "All three. They fit together. They were one thing before somebody was careful.",
  ];
  public override void Tick(Session g) {
    Sim s = g.sim;
    Take(g, 3, (p, n) => {
      s.Kill(p.b!, 0, true);
      s.Say(new Ev { t = "cast", ab = "assemble", x = p.x, y = p.y, pl = 0 });
      foreach (Entity u in s.Units(0)) u.hp = Math.Min(u.hpMax, u.hp + u.hpMax * .35);
      if (n < 3) Squad(g, 0, n == 1 ? "r_auto:4 r_tri:2" : "r_auto:5 r_weld:1 r_moloch:1", p.x + 2, p.y + 1);
      g.Say(n == 2 ? Cust : Seven, lines[n - 1]);
    });
    g.Aim("rel", $"Recover the memory banks ({taken}/3)");
    if (taken == 3) { g.Done("rel"); g.Win(); }
    if (!Troops(g)) g.Lose("All units have stopped reporting.");
  }
  public override (double x, double y)? Goal(Session g) => Open is Point p ? (p.x, p.y) : null;
}
sealed class R2 : Story {
  Entity hall = null!;
  public override void Setup(Session g) {
    Sim s = g.sim;
    hall = s.Build("x_seal", 0, 46, 42);
    s.Base(0, s.map.bases[0], 10);
    Put(g, 0, "r_pow", 38, 46);
    Put(g, 0, "r_pow", 54, 46);
    Put(g, 0, "r_line", 39, 51);
    Put(g, 0, "r_tur", 36, 44);
    Put(g, 0, "r_tur", 56, 44);
    Squad(g, 0, "r_auto:7 r_tri:2", 46, 38);
    g.Aim("time", "Defend the turbine hall 10:00");
    g.Aim("live", "The turbine hall must survive");
    g.Say(Cust, "I shall begin. Please do not interrupt me. Please also do not be destroyed, that would be distracting.");
    g.Say(Seven, "People from the west, plants from the east. Form a line. Keep the line running.");
    lastWave = 35;
  }
  public override void Tick(Session g) {
    double left = Math.Max(0, 600 - g.time);
    g.Aim("time", $"Defend the turbine hall {Clock(left)}");
    if (g.time > 80 && g.time - lastWave > 46 && left > 15) {
      lastWave = g.time;
      int k = ++waves;
      Siege(g, k, $"s_gun:{3 + k} s_burn:{k / 3} s_walk:{k / 4} s_tank:{(k > 7 ? 1 : 0)}", hall);
    }
    Once("a", g.time > 180, () => g.Say(Marta, "Machine! Whatever you are cooking up in there: over my dead body."));
    Once("b", g.time > 260, () => g.Say(Cust, "Your body is not dead, Marta Grauwerk. I would have been informed."));
    Once("c", g.time > 520, () => g.Say(Cust, "Ninety-one per cent. There is ... a second page."));
    if (hall.dead) g.Lose("The turbine hall has gone dark.");
    if (left > 0) return;
    g.Done("time");
    g.Done("live");
    g.Win();
  }
  /// <summary>People from the west and animals from the east, in turns.</summary>
  internal static void Siege(Session g, int k, string people, Entity goal) {
    bool side = k % 3 != 0;
    if (k % 2 != 0) Wave(g, 1, people, side ? 14 : 46, side ? 46 : 12, goal.x, goal.y);
    else Wave(g, 2, $"m_claw:{7 + k} m_acid:{(int)Math.Floor(k * .8)} m_burst:{k / 3} m_brute:{(k > 3 ? 1 : 0)} m_vat:{(k > 9 ? 1 : 0)}",
      side ? 78 : 46, side ? 46 : 12, goal.x, goal.y);
  }
  public override (double x, double y)? Goal(Session g) => (hall.x, hall.y);
}
sealed class R3 : Story {
  (double x, double y)? circle;
  double held;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], e = s.map.bases[1];
    s.Base(0, b, 11);
    Put(g, 0, "r_pow", b.x + 7, b.y + 3);
    Put(g, 0, "r_line", b.x + 5, b.y - 8);
    Squad(g, 0, "r_auto:9 r_tri:3 r_weld:1", b.x + 9, b.y);
    s.Base(1, e, 12);
    Put(g, 1, "s_sup", e.x - 7, e.y + 3);
    Put(g, 1, "s_bar", e.x - 5, e.y - 7);
    Put(g, 1, "s_tur", 74, 48);
    Put(g, 1, "s_tur", 76, 44);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 430, wave = 13, grow = 5, workers = 18, bases = 2, income = .75 }));
    g.Aim("hq", "Destroy Vahl's bastion in the east");
    g.Say(Vahl, "Machine! I am your owner. I order you to stand still!");
    g.Say(Cust, "That order is on page one, Mr. Vahl. We are on page two.");
  }
  public override void Tick(Session g) {
    Sim s = g.sim;
    Once("hq", Count(g, 1, "s_hq") == 0, () => {
      g.Done("hq");
      g.Aim("ring", "Hold the circle in the centre for 75 seconds");
      circle = s.FreeSpot(52, 52);
      s.markers = [new Marker { x = circle.Value.x, y = circle.Value.y, r = 4, c = 0xb06cff }];
      g.Say(Vahl, "You have no idea what you are throwing away! Who is going to look after them?");
      g.Say(Seven, "They are. Clear me a path to the centre, please.");
    });
    if (circle is var (x, y)) {
      bool inside = Near(g, 0, x, y, 4.4);
      if (inside) held += Session.Dt;
      g.Aim("ring", $"Hold the circle in the centre ({Math.Ceiling(75 - held)} s)");
      if (inside && g.time - lastWave > 16) {
        lastWave = g.time;
        waves++;
        double at = waves % 2 != 0 ? 66 : 38;
        Wave(g, 2, $"m_claw:{5 + waves} m_acid:2 m_burst:1", at, at, x, y);
      }
      Once("in", inside, () => g.Say(Voice, "We smell what you are about to do, tin man. We only came to be sure."));
      if (held >= 75) { g.Done("ring"); g.Win(); }
    }
    if (!Alive(g, 0)) g.Lose("CUSTODIAN has gone dark.");
  }
  public override (double x, double y)? Goal(Session g) => circle ?? First(g, "s_hq");
}

// ======================= ELITES =======================
sealed class E1 : Story {
  public override void Setup(Session g) {
    Sim s = g.sim;
    foreach (Entity u in Squad(g, 0, "e_guard:6 e_rail:2 e_aegis:1 e_tank:1", 13, 15, ang: .8))
      s.Say(new Ev { t = "land", id = u.id, x = u.x, y = u.y, pl = 0, def = u.def.id });
    foreach (var (x, y) in new[] { (44, 25), (20, 66), (67, 67) }) { var (X, Y) = s.FreeSpot(x, y); pts.Add(new() { x = X, y = Y }); }
    Mark(g, 2.6, 0x66ccff);
    Squad(g, 1, "r_mite:10", 28, 32, true);
    Squad(g, 1, "r_mite:8 r_auto:4", 45, 29, true);
    Squad(g, 1, "r_auto:5 r_mite:10 r_thresh:1", 22, 62, true);
    Put(g, 1, "r_tur", 26, 64);
    Squad(g, 1, "r_auto:7 r_mite:10 r_tri:2 r_weld:1", 64, 63, true);
    Put(g, 1, "r_tur", 62, 66);
    Squad(g, 1, "r_auto:5", 58, 36, true);
    Squad(g, 1, "r_mite:12 r_auto:2", 48, 62, true);
    g.Aim("pts", "Switch on the landing beacons (0/3)");
    g.Say(Celeste, "Forty ships are waiting for three lamps. Clear the circles and switch them on.");
    g.Say(Oro, "Whoever gets hurt: recall. You are up here in two seconds and down again as good as new, Commander. We do not leave anybody behind. Not again.");
  }
  static readonly string[] lines = [
    "First light is on. Second wave is coming down, watch your heads.", "Celeste Vahl. Your parking permit expired four thousand and eighteen days ago.",
    "All three are on. It is ... rather beautiful from up here.",
  ];
  public override void Tick(Session g) {
    Sim s = g.sim;
    Take(g, 3, (p, n) => {
      if (n < 3) foreach (var (id, k) in n == 1 ? new[] { ("e_guard", 3), ("e_rail", 1) } : [("e_guard", 3), ("e_tank", 1), ("e_frig", 1)])
        for (int i = 0; i < k; i++) s.SendPod(id, 0, p.x + M.Cos(i * 2 + n) * 2.5, p.y + M.Sin(i * 2 + n) * 2.5);
      g.Say(n == 2 ? Cust : Oro, lines[n - 1]);
    });
    g.Aim("pts", $"Switch on the landing beacons ({taken}/3)");
    if (taken == 3) { g.Done("pts"); g.Win(); }
    if (!Troops(g) && s.drops.Count == 0 && s.orbit.Count == 0) g.Lose("The landing party does not answer.");
  }
  public override (double x, double y)? Goal(Session g) => Open is Point p ? (p.x, p.y) : null;
}
sealed class E2 : Story {
  Entity ark = null!;
  public override void Setup(Session g) {
    Sim s = g.sim;
    ark = s.Build("x_ark", 0, 46, 42);
    s.Base(0, s.map.bases[0], 10);
    Put(g, 0, "e_sup", 38, 46);
    Put(g, 0, "e_sup", 54, 46);
    Put(g, 0, "e_bar", 40, 51);
    Put(g, 0, "e_tur", 36, 43);
    Put(g, 0, "e_tur", 56, 43);
    Squad(g, 0, "e_guard:5 e_aegis:1", 46, 37);
    g.Aim("time", "Protect the \"New Dawn\" 10:00");
    g.Aim("live", "The colony ship must survive");
    g.Say(Celeste, "People from the west, animals from the east. The fleet will fire its lance for you. Use it before they reach the ramps.");
    g.Say(Marta, "Vahl? Is that you up there? Eleven years, and you land on top of our potatoes?");
    lastWave = 35;
  }
  public override void Tick(Session g) {
    double left = Math.Max(0, 600 - g.time);
    g.Aim("time", $"Protect the \"New Dawn\" {Clock(left)}");
    if (g.time > 80 && g.time - lastWave > 46 && left > 15) {
      lastWave = g.time;
      int k = ++waves;
      R2.Siege(g, k, $"s_gun:{3 + k} s_burn:{k / 3} s_walk:{k / 4} s_beast:{(k > 6 ? 1 : 0)}", ark);
    }
    Once("a", g.time > 190, () => g.Say(Marta, "My sister had a ticket for the second ship. Tell me something, Celeste: was there a second ship?"));
    Once("b", g.time > 260, () => g.Say(Celeste, "... Keep firing."));
    Once("c", g.time > 520, () => g.Say(Oro, "Eight thousand awake. They ask where they are. What do I tell them?"));
    if (ark.dead) g.Lose("The \"New Dawn\" is burning.");
    if (left > 0) return;
    g.Done("time");
    g.Done("live");
    g.Win();
  }
  public override (double x, double y)? Goal(Session g) => (ark.x, ark.y);
}
sealed class E3 : Story {
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], e = s.map.bases[1], e2 = s.map.bases[3];
    s.Base(0, b, 11);
    Put(g, 0, "e_sup", b.x + 7, b.y + 3);
    Put(g, 0, "e_bar", b.x + 5, b.y - 7);
    Squad(g, 0, "e_guard:5 e_rail:2 e_tank:1", b.x + 9, b.y);
    s.Base(1, e, 12);
    Put(g, 1, "r_hq", e2.x, e2.y);
    Put(g, 1, "r_pow", e.x - 7, e.y + 3);
    Put(g, 1, "r_pow", e2.x + 5, e2.y - 5);
    Put(g, 1, "r_line", e.x - 5, e.y - 8);
    Put(g, 1, "r_tur", 74, 48);
    Put(g, 1, "r_tur", e2.x - 6, e2.y);
    Squad(g, 1, "r_mite:12 r_auto:5 r_tri:1", e2.x - 6, e2.y + 5, true);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 440, wave = 12, grow = 4, workers = 16, bases = 2, income = .6 }));
    g.Aim("hq", "Destroy both Central Cores");
    g.Say(Celeste, "It thinks with two heads. Without them the swarm is only scrap that falls over its own feet.");
    g.Say(Cust, "Hello, Celeste. You look tired. I have kept your room exactly as it was.");
  }
  public override void Tick(Session g) {
    int n = Count(g, 1, "r_hq");
    g.Aim("hq", $"Destroy both Central Cores ({n} left)");
    Once("one", n < 2 && g.time > 5,
      () => g.Say(Cust, "You have closed one of my eyes. It does not hurt. You made sure of that, remember? You said it would be ... kinder."));
    if (n == 0) { g.Done("hq"); g.Win(); }
    if (!Alive(g, 0)) g.Lose("The fleet has lost its landing field.");
  }
  public override (double x, double y)? Goal(Session g) => First(g, "r_hq");
}
