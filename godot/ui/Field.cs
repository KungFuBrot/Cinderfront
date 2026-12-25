using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;

namespace Cinderfront;

/// <summary>The panel of the proving ground: put anything anywhere, for either side, and read off what it does.</summary>
public sealed class Field {
  const int Last = 10; // seconds the meter looks back
  readonly Hud ui;
  readonly Session ses;
  readonly Shell game;
  readonly Proving ground;
  char f;
  int side;
  readonly Dictionary<string, bool> on = new() { ["still"] = true, ["undying"] = false, ["fresh"] = false, ["fast"] = true };
  static readonly (string key, string name, string what)[] switches = [
    ("still", "Enemy stands still", "They neither move nor shoot."), ("undying", "Enemy cannot die", "Whoever is shot down is whole again at once."),
    ("fresh", "No cooldowns", "Abilities and favours are always ready."), ("fast", "Build at once", "Houses and troops you order are ready immediately."),
  ];
  sealed class Score { public double sum; public readonly Queue<(int t, double d)> l = new(); }
  readonly Dictionary<int, Score> hits = [];
  readonly VBoxContainer box;
  RichTextLabel meter = null!;
  string at = "";
  bool shut;

  public Field(Hud ui) {
    this.ui = ui;
    (ses, game) = ui.Bench;
    ground = (Proving)ses.mis;
    f = game.fac;
    PanelContainer p = new() { Position = new(12, 12), CustomMinimumSize = new(300, 0) };
    ui.Root.AddChild(p);
    box = p.Add(new VBoxContainer().Gap(6));
    ses.sim.log = (src, _, d, _) => {
      if (!hits.TryGetValue(src, out Score? h)) hits[src] = h = new Score();
      h.sum += d;
      h.l.Enqueue((ses.sim.tick, d));
    };
    Apply();
    Be(Proving.Owner(f, 0));
    Draw();
  }
  /// <summary>Whose units obey: whatever was clicked last.</summary>
  public void Be(int pl) { ui.pl = pl; game.view.pl = pl; Look.Set(ses.sim.players[pl].f); }
  void Apply() {
    foreach (Player p in ses.sim.players) {
      if (p.ally != 0) { p.still = on["still"]; p.undying = on["undying"]; }
      p.dev = on["fast"];
    }
    ground.fresh = on["fresh"];
  }
  void Pick(string id) {
    ui.Select([]);
    Be(Proving.Owner(Data.All[id].F, side));
    ui.StartPlacing(id);
    Draw();
  }
  void Show(List<Entity> l) {
    List<Entity> u = l.FindAll(e => e.Unit);
    if (u.Count > 0) { Entity e = u[u.Count / 2]; ui.Center(e.x + (e.x < 44 ? 6 : -10), e.y); }
  }
  public void Drop() => Away(ui.Chosen);
  void Away(IEnumerable<Entity> l) { foreach (Entity e in l.ToList()) if (e.kind != Kind.Node) ses.sim.Kill(e, -1, true); }

  /// <summary>Left click while something is waiting to be put down; with Shift five at once, or one house after the other.</summary>
  public bool Place(Def d, (double x, double y) g, bool many) {
    int pl = Proving.Owner(d.F, side);
    if (d.building) {
      if (!Proving.Room(ses.sim, d, g.x, g.y)) { ses.sim.Err(ui.pl, d.gas ? "Must be on a free aether well" : "Space is blocked"); return false; }
      ses.sim.Build(d, pl, g.x, g.y);
    } else for (int i = 0; i < (many ? 5 : 1); i++) {
      double a = i * 2.4, r = i > 0 ? d.r * 2.2 + .2 : 0;
      ses.sim.Spawn(d, pl, g.x + Math.Cos(a) * r, g.y + Math.Sin(a) * r, side > 0 ? Math.PI : 0);
    }
    Sound.Play("order");
    return true;
  }

  // ---------- drawing ----------
  void Draw() {
    at = ui.Placing;
    Look.Clear(box);
    HBoxContainer head = box.Add(new HBoxContainer());
    Label t = head.Add(Look.Label("Proving ground", 16, Look.Brass2, Look.Head));
    t.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
    head.Add(Look.Btn(shut ? "+" : "–", () => { shut = !shut; Draw(); }, "Small"));
    if (shut) return;
    void Row<T>(IEnumerable<(T k, string n)> l, T now, Action<T> set) {
      HBoxContainer h = box.Add(new HBoxContainer().Gap(3));
      foreach (var (k, n) in l) h.Add(Look.Btn(n, () => { set(k); Draw(); }, EqualityComparer<T>.Default.Equals(k, now) ? "On" : "Small")).SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
    }
    Row([(0, "Mine"), (1, "Enemy")], side, v => {
      side = v;
      Be(Proving.Owner(f, side));
      if (ui.Placing != "") Pick(ui.Placing);
    });
    Row(Proving.Sides.Select(c => (c, Data.Factions[c].name[4..])), f, c => { f = c; Voice.Load(c); Be(Proving.Owner(c, side)); });
    void Pics(IEnumerable<Def> l) {
      GridContainer g = box.Add(new GridContainer { Columns = 7 });
      g.AddThemeConstantOverride("h_separation", 3);
      g.AddThemeConstantOverride("v_separation", 3);
      foreach (Def d in l) {
        TextureButton b = new() {
          TextureNormal = Look.Icon(d.id), IgnoreTextureSize = true, StretchMode = TextureButton.StretchModeEnum.Scale, CustomMinimumSize = new(37, 37), FocusMode = Control.FocusModeEnum.None,
          Modulate = d.id == at ? new Color(1.5f, 1.4f, 1.1f) : Colors.White,
        };
        b.Pressed += () => { Sound.Play("click"); Pick(d.id); };
        b.MouseEntered += () => ui.TipFor(d);
        b.MouseExited += () => ui.TipFor(null);
        g.Add(b);
      }
    }
    Pics(Data.Units.Where(u => u.F == f));
    Pics(Data.Buildable(f));
    GridContainer acts = box.Add(new GridContainer { Columns = 2 });
    foreach (var (n, tip, go) in new (string, string, Action)[] {
      ("All of them", "One of each, in neat rows", () => Show(Proving.LineUp(ses.sim, f, side))), ("Targets", "A crowd, a tank, an aircraft and a house", () => Show(Proving.Targets(ses.sim, Proving.Owner('s', 1)))),
      ("Remove", "Delete", Drop), ("Clear field", "", () => { Away(ses.sim.list); hits.Clear(); }),
    }) { Button b = acts.Add(Look.Btn(n, go, "Small")); b.TooltipText = tip; b.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill; }
    GridContainer sws = box.Add(new GridContainer { Columns = 2 });
    foreach (var (k, n, what) in switches) {
      Button b = sws.Add(Look.Btn((on[k] ? "● " : "○ ") + n, () => { on[k] = !on[k]; Apply(); Draw(); }, on[k] ? "On" : "Small"));
      b.AddThemeFontSizeOverride("font_size", 12);
      b.TooltipText = what;
      b.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
    }
    Row([(.25, "¼"), (.5, "½"), (1.0, "1×"), (2.0, "2×")], game.speed, v => game.speed = v);
    meter = box.Add(Look.Rich("", 13, 276, Look.Dim));
    box.Add(Look.Btn("Reset", hits.Clear, "Small")).SizeFlagsHorizontal = Control.SizeFlags.ShrinkEnd;
    Read();
  }
  /// <summary>Damage of the selection.</summary>
  public void Read() {
    if (ui.Placing != at) { Draw(); return; }
    if (shut) return;
    double sum = 0, n = 0;
    HashSet<int> sel = [.. ui.Chosen.Select(e => e.id)];
    foreach (var (id, h) in hits) {
      while (h.l.Count > 0 && h.l.Peek().t < ses.sim.tick - Last * Rules.Tick) h.l.Dequeue();
      if (!sel.Contains(id)) continue;
      sum += h.sum;
      n += h.l.Sum(x => x.d);
    }
    string t = Look.Bb(sel.Count > 0 ? $"<b>{n / Last:0.0}</b> damage per second <small>(last {Last} s)</small><br><b>{Math.Round(sum)}</b> damage in all"
      : "Pick something and click on the ground, Shift puts down five. Click any unit, of either side, to command it and to see its damage.");
    if (meter.Text != t) meter.Text = t;
  }
}
public sealed partial class Hud {
  // for the panel of the proving ground
  public (Session, Shell) Bench => (ses, game);
  public string Placing => mode?.t == "place" ? mode.def : "";
  public List<Entity> Chosen => Ents();
  public void StartPlacing(string id) => mode = new Mode { t = "place", def = id };
  public void TipFor(Def? d) => Tip(d == null ? null : new Cmd { n = d.n, cost = d.cost, sup = d.sup, d = d.d + (d.w != null ? "<br>" + Look.Gun(d.w[0]) : "") });
}
