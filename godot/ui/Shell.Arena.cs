using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Cinderfront.Core;
using Godot;

namespace Cinderfront;

/// <summary>Arena and proving ground: choosing armies, the result of a fight, and the table of the big test.</summary>
public sealed partial class Shell {
  sealed class Fight { public string map = "basin", land = "cauldron"; public bool bases, rich; public Core.Side[] sides = []; }
  Fight ar = new();
  static readonly Random dice = new();
  static readonly JsonSerializerOptions fields = new() { IncludeFields = true };
  static Color Css(int c) => new((c >> 16 & 255) / 255f, (c >> 8 & 255) / 255f, (c & 255) / 255f);

  Arena Bout() => new(ar.sides[0], ar.sides[1], ar.bases ? ar.land : ar.map, ar.bases, ar.rich);
  void ArenaPage() {
    if (ar.sides.Length != 2) {
      try { ar = JsonSerializer.Deserialize<Fight>(Settings.Get("arena", ""), fields)!; } catch (JsonException) { }
      if (ar.sides.Length != 2 || !Arena.Grounds.ContainsKey(ar.map) || !Maps.Skirmish.ContainsKey(ar.land)) ar = new Fight { sides = [.. "sr".Select(f => new Core.Side { f = f, army = Arena.Draft(f, 2400, dice.NextDouble) })] };
    }
    Settings.Set("arena", JsonSerializer.Serialize(ar, fields));
    int at = scroll.ScrollVertical;
    Look.Set(ar.sides[0].f);
    VBoxContainer p = Page(Home, true, .7f, false);
    Head(p, "Arena", "Two computer generals, and you watch. " + (ar.bases
      ? "Both start with a base, gather, build and attack until one of them has no building left."
      : "Two armies of your choice, no bases, until one side has nobody left." + (Main.Mobile ? "" : " Hold Shift to change numbers by five.")));
    GridContainer form = Form(p);
    Field(form, "Kind of fight", Look.Pick([(false, "Two armies"), (true, "With bases")], ar.bases, v => { ar.bases = v; ArenaPage(); }));
    Field(form, "Resources", Look.Pick([(false, "Normal"), (true, "Unlimited")], ar.rich, v => { ar.rich = v; ArenaPage(); }));
    if (ar.bases) Field(form, "Ground", Look.Pick(Maps.Skirmish.Select(g => (g.Key, g.Value.Item1)), ar.land, v => { ar.land = v; ArenaPage(); }));
    else Field(form, "Ground", Look.Pick(Arena.Grounds.Select(g => (g.Key, g.Value.name)), ar.map, v => { ar.map = v; ArenaPage(); }));
    void Go() {
      HBoxContainer h = Buttons(p);
      h.Add(Look.Btn("Let them fight", () => Start(Bout()), "Main")).Disabled = !ar.bases && ar.sides.Any(s => s.army.Count == 0);
      int n = Games.Count;
      h.Add(Look.Btn("Saved games" + (n > 0 ? $" ({n})" : ""), SavedPage));
      h.Add(Look.Btn("Back", Home));
    }
    if (Main.Mobile) Go(); // the armies are a long way to push up
    HBoxContainer two = p.Add(new HBoxContainer().Gap(16));
    for (int i = 0; i < 2; i++) Army(two, i);
    if (!Main.Mobile) Go();
    Callable.From(() => scroll.ScrollVertical = at).CallDeferred();
  }
  void Army(HBoxContainer to, int k) {
    Core.Side S = ar.sides[k];
    Color c = Css(Data.Factions[S.f].color);
    PanelContainer box = to.Add(new PanelContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill });
    VBoxContainer v = box.Add(new VBoxContainer().Gap(8));
    v.Add(Look.Label((k > 0 ? "Right " : "Left ") + (ar.bases ? "side" : "army"), 20, c, Look.Head));
    HBoxContainer pick = v.Add(new HBoxContainer().Gap(10));
    void Again(Action f) { f(); ArenaPage(); }
    pick.Add(Look.Pick(Proving.Sides.Select(f => (f, Data.Factions[f].name)), S.f, f => Again(() => { S.f = f; S.army = Arena.Draft(f, 2400, dice.NextDouble); }), 200));
    pick.Add(Look.Pick(levels.Select(l => (l.Key, l.Value)), S.level, l => Again(() => S.level = l), 130));
    if (ar.bases) return;
    GridContainer g = v.Add(new GridContainer { Columns = Main.Mobile ? 1 : 2 });
    g.AddThemeConstantOverride("h_separation", 18);
    foreach (Def d in Data.Fighters(S.f)) {
      int n = S.army.GetValueOrDefault(d.id);
      HBoxContainer r = g.Add(new HBoxContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, Modulate = n > 0 ? Colors.White : new Color(1, 1, 1, .62f) }.Gap(6));
      r.Add(new TextureRect { Texture = Look.Icon(d.id), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, CustomMinimumSize = new(40, 40) });
      VBoxContainer t = r.Add(new VBoxContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill }.Gap(0));
      t.Add(Look.Label(d.n, 14, null, Look.Bold));
      t.Add(Look.Rich(Look.Cost(d.cost, d.F), 13));
      void Change(int by) => Again(() => {
        by *= Input.IsKeyPressed(Key.Shift) ? 5 : 1;
        int next = Math.Max(0, n + Math.Min(Arena.Limit - Arena.Size(S.army), by));
        if (next == 0) S.army.Remove(d.id); else S.army[d.id] = next;
      });
      r.Add(Look.Btn("−", () => Change(-1), "Small")).Disabled = n == 0;
      Label count = r.Add(Look.Label(n.ToString(), 17, null, Look.Bold));
      count.CustomMinimumSize = new(28, 0);
      count.HorizontalAlignment = HorizontalAlignment.Center;
      r.Add(Look.Btn("+", () => Change(1), "Small"));
      if (Main.Mobile) r.Add(Look.Btn("+5", () => Change(5), "Small"));
    }
    v.Add(Look.Rich($"<b>{Arena.Size(S.army)}</b> of {Arena.Limit} units, worth <b>{Math.Round(Arena.Worth(S.army))}</b>", 14, 0, Look.Dim));
    HBoxContainer h = v.Add(new HBoxContainer().Gap(8));
    h.Add(Look.Btn("Random army", () => Again(() => S.army = Arena.Draft(S.f, 1500 + dice.NextDouble() * 3500, dice.NextDouble)), "Small"));
    h.Add(Look.Btn("Match value", () => Again(() => S.army = Arena.Draft(S.f, Arena.Worth(ar.sides[1 - k].army) is > 0 and double w ? w : 2400, dice.NextDouble)), "Small")).TooltipText
      = "A random army of the same value as the other side";
    h.Add(Look.Btn("Clear", () => Again(S.army.Clear), "Small"));
  }
  void FinishArena(Arena a) {
    Result r = ses!.result!;
    int w = r.winner;
    VBoxContainer p = Page(null, false, .5f);
    Head(p, w < 0 ? "Nobody wins" : a.Name(w) + (a.Name(w).EndsWith('s') ? " win" : " wins"), r.why ?? $"{a.place}, after {Look.Clock(ses.time)} minutes");
    GridContainer g = p.Add(new GridContainer { Columns = 5 });
    g.AddThemeConstantOverride("h_separation", 30);
    foreach (string t in a.bases ? new[] { "", "Units", "Buildings", "Destroyed", "Gathered" } : ["", "Sent", "Left", "Destroyed", "Value"]) g.Add(Look.Label(t, 15, Look.Dim, Look.Bold));
    for (int i = 0; i < 2; i++) {
      Player q = ses.sim.players[i];
      g.Add(Look.Label(a.Name(i), 19, Css(q.color >= 0 ? q.color : Data.Factions[q.f].color), Look.Head));
      foreach (double v in new[] { a.sent[i], a.left[i], q.stats.kills, Math.Round(a.bases ? q.stats.mined : Arena.Worth(a.sides[i].army)) }) g.Add(Look.Label(v.ToString(), 17, null, i == w ? Look.Bold : Look.Body));
    }
    HBoxContainer h = Buttons(p);
    h.Add(Look.Btn(a.tape != null ? "Watch again" : "Once more", Again, "Main"));
    KeepButton(h);
    h.Add(Look.Btn(a.tape != null ? "Saved games" : "Change the fight", Leave));
    h.Add(Look.Btn("Main menu", () => Quit(Home)));
  }

  // ---------- proving ground ----------
  void ProvingPage() {
    Look.Set('s');
    VBoxContainer p = Page(Home, false, .5f);
    Head(p, "Proving ground", "Every unit and every building of all four factions, on one flat field.");
    HBoxContainer two = p.Add(new HBoxContainer().Gap(40));
    foreach (var (title, text, name, go) in new (string, string, string, Action)[] {
      ("Try it yourself", "Put down whatever you like, for your side or for the enemy. Both sides obey you, everything is researched and nothing costs anything. A meter shows the damage of whoever you have selected. Enemies can "
        + "stand still or refuse to die, and time can run slower.", "To the field", () => { was = speed; Start(new Proving('s')); }),
      ("The same test for everybody", "The computer sends each of them through the same course, one after the other: 20 seconds of fire at the same five targets, the same hail of bullets, the same run, and each ability once into "
        + "the same crowd. It takes less than a minute.", "Test them all", TestPage),
    }) {
      VBoxContainer v = two.Add(new VBoxContainer().Gap(10));
      v.Add(Look.Label(title, 20, Look.Brass2, Look.Head));
      v.Add(Look.Rich(text, 15, 400));
      v.Add(Look.Btn(name, go, name == "To the field" ? "Main" : "")).SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
    }
    Buttons(p).Add(Look.Btn("Back", Home));
  }

  // One table for all. The rows are measured in the background, and they stay until the game is closed
  readonly List<Row> rows = [];
  double tested;
  bool testing;
  (string by, int up, string show, char f) table = ("", 1, "u", ' ');
  VBoxContainer? tableBox;
  void TestPage() {
    VBoxContainer p = Page(ProvingPage, true, .85f, false);
    Head(p, "The same test for everybody", "Damage per second over 20 seconds. Click a heading to sort.");
    GridContainer g = Form(p);
    Field(g, "Faction", Look.Pick([(' ', "All of them"), .. Proving.Sides.Select(f => (f, Data.Factions[f].name))], table.f, v => { table.f = v; Rows(); }));
    Field(g, "Show", Look.Pick([("u", "Units"), ("a", "Abilities"), ("w", "Towers and traps"), ("b", "Other buildings")], table.show, v => { table.show = v; Rows(); }));
    tableBox = p.Add(new VBoxContainer());
    p.Add(Look.Rich("<b>Endures</b>: seconds under ten hits of 10 damage per second. <b>Crowd</b>: twelve light targets close together. <b>Strength</b>: damage and endurance for the money, 100 is the average. <b>!</b>: all it can do in "
      + "its only attack. Abilities are cast once into the crowd, with a tank in the middle of it, and all the damage is added up.", 14, 900, Look.Dim)).SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
    Buttons(p).Add(Look.Btn("Back", ProvingPage, "Main"));
    if (!testing) {
      testing = true;
      List<(Def d, bool dug)> todo = Trial.Entries();
      Task.Run(() => {
        foreach (var (d, dug) in todo) {
          Row r = Trial.Measure(d, dug);
          Callable.From(() => {
            rows.Add(r);
            tested = rows.Count / (double)todo.Count;
            if (tested == 1) Trial.Rate(rows);
            if (rows.Count % 6 == 0 || tested == 1) Rows();
          }).CallDeferred();
        }
      });
    }
    Rows();
  }
  void Rows() {
    if (tableBox == null || !IsInstanceValid(tableBox)) return;
    Look.Clear(tableBox);
    if (tested < 1) tableBox.Add(new ProgressBar { Value = tested * 100, CustomMinimumSize = new(460, 10), ShowPercentage = false, SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin });
    bool deeds = table.show == "a", unit = table.show is "u" or "a", fight = table.show != "b";
    static bool Armed(Def d) => d.w != null || d.trap != null || d.ab?.Contains("sunfall") == true;
    static string Say(Damage? m) => m == null ? "·" : m.once ? $"{Math.Round(m.v)}!" : $"{m.v:0.0}";
    Lesson L(Row r, Deed a) => Data.Study[r.d.F][a.ab];
    // key, heading, number to sort by, text
    List<(string k, string name, Func<Row, Deed?, IComparable> by, Func<Row, Deed?, string> say)> cols = [("n", "Name", (r, _) => r.d.n, (r, _) => r.d.n + (r.dug ? " <small>dug in</small>" : ""))];
    if (deeds) cols.AddRange([
      ("ab", "Ability", (_, a) => Data.Abilities[a!.ab].n, (_, a) => Data.Abilities[a!.ab].n + (a.ok ? "" : " <em>failed</em>")), ("dmg", "Damage", (_, a) => a!.dmg, (_, a) => a!.dmg > 0 ? $"{Math.Round(a.dmg)}" : "·"),
      ("cd", "Ready every", (_, a) => Data.Abilities[a!.ab].cd, (_, a) => $"{Look.Num(Data.Abilities[a!.ab].cd)} s"), ("lab", "Research", (r, a) => L(r, a!).cost.Sum(), (r, a) => Look.Cost(L(r, a!).cost, r.d.F)),
      ("at", "Where", (r, a) => Data.All[L(r, a!).at].n, (r, a) => Data.All[L(r, a!).at].n),
    ]); else {
      cols.AddRange([("cost", "Cost", (r, _) => r.d.Price / r.d.pair, (r, _) => Look.Cost(r.d.cost, r.d.F)), ("hp", "Health", (r, _) => r.d.hp, (r, _) => $"{r.d.hp}"),
        ("life", "Endures", (r, _) => r.life, (r, _) => (r.life < 10 ? $"{r.life:0.0}" : $"{r.life:0}") + " s")]);
      if (unit) cols.Add(("pace", "Speed", (r, _) => r.pace, (r, _) => $"{r.pace:0.0}"));
      if (fight) {
        static double Reach(Row r) => (r.dug ? r.d.siege : r.d.w?[0])?.rg ?? 0;
        cols.Add(("rg", "Range", (r, _) => Reach(r), (r, _) => Reach(r) is var g && g == 0 ? "·" : g < 1 ? "melee" : Look.Num(g)));
        foreach (var (k, n) in new[] { ("light", "Light"), ("heavy", "Armoured"), ("crowd", "Crowd"), ("air", "Aircraft"), ("house", "Building") }) cols.Add((k, n, (r, _) => r.hit[k]?.Rate ?? -1, (r, _) => Say(r.hit[k])));
        cols.Add(("worth", "Strength", (r, _) => r.worth, (r, _) => tested < 1 ? "…" : r.worth > 0 ? $"{r.worth}" : "·"));
      } else cols.Add(("t", "Build time", (r, _) => r.d.t, (r, _) => $"{r.d.t} s"));
    }
    IEnumerable<(Row r, Deed? a)> l = rows.Where(r => (table.f == ' ' || r.d.F == table.f) && (unit ? r.d.unit : r.d.building && Armed(r.d) == fight)).SelectMany(r => deeds ? r.deeds.Select(a => (r, (Deed?)a)) : [(r, null)]);
    var by = cols.Find(c => c.k == table.by).by;
    if (by != null) l = table.up > 0 ? l.OrderBy(x => by(x.r, x.a)) : l.OrderByDescending(x => by(x.r, x.a));
    GridContainer g = tableBox.Add(new GridContainer { Columns = cols.Count });
    g.AddThemeConstantOverride("h_separation", 22);
    foreach (var (k, name, _, _) in cols) {
      Button b = g.Add(Look.Btn(name, () => { table.up = table.by == k ? -table.up : k == "n" ? 1 : -1; table.by = k; Rows(); }, "Flat"));
      b.AddThemeColorOverride("font_color", table.by == k ? Look.Accent : Look.Dim);
    }
    foreach (var (r, a) in l) foreach (var (k, _, _, say) in cols) {
      if (k != "n") { g.Add(Look.Rich(say(r, a), 14)).CustomMinimumSize = new(k is "cost" or "ab" or "at" or "lab" ? 130 : 74, 0); continue; }
      HBoxContainer h = g.Add(new HBoxContainer().Gap(9));
      h.Add(new TextureRect { Texture = Look.Icon(r.d.id), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, CustomMinimumSize = new(34, 34) });
      h.Add(Look.Rich(say(r, a), 15, 180, Css(Data.Factions[r.d.F].color)));
    }
  }
}
