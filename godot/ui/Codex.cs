using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;

namespace Cinderfront;

/// <summary>Every unit and building of a faction with a moving model, a short text and its numbers.</summary>
public sealed class Codex {
  static readonly Dictionary<string, string> guns = new() {
    ["cannon"] = "Side gun", ["mg"] = "Machine gun", ["glob"] = "Squeezed toad", ["flame"] = "Flamethrower", ["beam"] = "Stolen heat ray", ["harpoon"] = "Harpoon", ["rocket"] = "Rocket rack", ["torpedo"] = "Great rocket", ["thorn"] = "Thorns", ["laser"] = "Laser",
    ["lash"] = "Tentacle", ["mind"] = "Whisper", ["plasma"] = "Plasma turret", ["ebeam"] = "Beam turret", ["slug"] = "Autocannon", ["bite"] = "The wolf", ["coconut"] = "Coconuts", ["bird"] = "Bird", ["disc"] = "Wheel of brambles", ["saw"] = "Chainsaw",
  }, kinds = new() { ["light"] = "Light", ["armored"] = "Armoured", ["bio"] = "Organic", ["mech"] = "Machine", ["massive"] = "Massive", ["building"] = "Building" };
  readonly Shell game;
  readonly char f;
  readonly List<Def> all;
  readonly Dictionary<string, Panel> marks = [];
  readonly Portrait stage = new(1040);
  readonly Portrait.Table table = new();
  readonly HFlowContainer modes;
  readonly VBoxContainer info;
  Def d;
  double spin = .25, drift;
  Vector2? drag;

  public Codex(Shell game, VBoxContainer page, char f, string? id) {
    this.game = game;
    this.f = f;
    List<Def> us = Data.Units.FindAll(u => u.F == f), bs = Data.Buildable(f);
    all = [.. us, .. bs];
    d = all[0];
    Voice.Load(f);
    HBoxContainer head = page.Add(new HBoxContainer().Gap(26));
    head.Add(Look.Label("Codex", 38, Look.Brass2, Look.Head));
    foreach (char c in Proving.Sides) head.Add(Look.Btn(Data.Factions[c].name, () => game.OpenCodex(c, null), c == f ? "On" : "Small")).SizeFlagsVertical = Control.SizeFlags.ShrinkCenter;
    HBoxContainer body = page.Add(new HBoxContainer().Gap(26));
    VBoxContainer list = body.Add(new VBoxContainer { CustomMinimumSize = new(Main.Mobile ? 232 : 330, 0) }.Gap(6));
    foreach (var (name, l) in new[] { ("Units", us), ("Buildings", bs) }) {
      list.Add(Look.Label(name, 15, Look.Brass2, Look.Head));
      GridContainer g = list.Add(new GridContainer { Columns = Main.Mobile ? 4 : 5 });
      g.AddThemeConstantOverride("h_separation", 5);
      g.AddThemeConstantOverride("v_separation", 5);
      foreach (Def x in l) {
        TextureButton b = new() { TextureNormal = Look.Icon(x.id), IgnoreTextureSize = true, StretchMode = TextureButton.StretchModeEnum.Scale, CustomMinimumSize = Main.Mobile ? new(54, 54) : new(62, 62), FocusMode = Control.FocusModeEnum.None, TooltipText = x.n };
        b.Pressed += () => { Sound.Play("click"); Pick(x); };
        Panel edge = b.Add(new Panel { MouseFilter = Control.MouseFilterEnum.Ignore });
        edge.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        marks[x.id] = edge;
        g.Add(b);
      }
    }
    VBoxContainer mid = body.Add(new VBoxContainer().Gap(10));
    mid.AddChild(stage);
    TextureRect pic = mid.Add(new TextureRect { Texture = stage.GetTexture(), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, CustomMinimumSize = Main.Mobile ? new(330, 330) : new(500, 500), MouseFilter = Control.MouseFilterEnum.Stop, TooltipText = "Drag to turn, wheel to zoom" });
    pic.GuiInput += Turn;
    modes = mid.Add(new HFlowContainer());
    info = body.Add(new VBoxContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill }.Gap(8));
    Pick(Data.All.TryGetValue(id ?? "", out Def? q) && q.F == f ? q : all[0]);
  }
  void Turn(InputEvent e) {
    if (e is InputEventMouseButton b) {
      if (b.ButtonIndex == MouseButton.Left) {
        drag = b.Pressed ? b.Position : null;
        if (b.Pressed) spin = drift = 0;
      }
      if (b.Pressed && b.ButtonIndex is MouseButton.WheelUp or MouseButton.WheelDown) { table.zoom = Math.Clamp(table.zoom * (b.ButtonIndex == MouseButton.WheelUp ? .9 : 1.1), .45, 1.4); game.GetViewport().SetInputAsHandled(); }
    } else if (e is InputEventMouseMotion m && drag != null) {
      table.yaw += m.Relative.X * .01;
      drift = Math.Clamp(m.Relative.X * .28, -2, 2);
      table.pitch = Math.Clamp(table.pitch + m.Relative.Y * .008, -.05, 1.35);
    }
  }
  public bool Key(InputEventKey k) {
    int n = k.PhysicalKeycode switch { Godot.Key.Right or Godot.Key.Down => 1, Godot.Key.Left or Godot.Key.Up => -1, _ => 0 };
    if (n == 0) return false;
    Pick(all[(all.IndexOf(d) + n + all.Count) % all.Count]);
    return true;
  }
  public void Frame(double dt) {
    if (drag == null) table.yaw += (spin + drift) * dt;
    drift *= Math.Exp(-dt * 7);
    stage.Step(dt, Rgb.Hex(Data.Factions[f].color), talking: Voice.Talking(d.id), o: table);
  }

  void Pick(Def x) {
    if (d != x) Voice.Hush();
    d = x;
    table.mode = "idle";
    drift = 0;
    table.zoom = 1;
    stage.Set(d.id, 1, false);
    foreach (var (id, p) in marks) {
      StyleBoxFlat s = new() { BgColor = Colors.Transparent, BorderColor = id == d.id ? Look.Accent : new Color("4a3a24") };
      s.SetBorderWidthAll(id == d.id ? 3 : 1);
      p.AddThemeStyleboxOverride("panel", s);
    }
    Look.Clear(info);
    bool u = d.unit;
    info.Add(Look.Label(d.n, 32, Look.Accent, Look.Head));
    info.Add(Look.Label(string.Join(" · ", d.tags.Where(t => u || t != "building").Select(t => kinds[t])) + (d.air ? " · Flying" : ""), 14, Look.Dim));
    info.Add(Look.Rich(d.d, 17));
    if (Look.Lore.TryGetValue(d.id, out string? lore)) info.Add(Look.Rich($"[i]{lore}[/i]", 16, 0, new Color("cdb994")));
    GridContainer g = info.Add(new GridContainer { Columns = 2 });
    g.AddThemeConstantOverride("h_separation", 14);
    void Line(string k, string? v, IEnumerable<Def>? links = null) {
      if (string.IsNullOrEmpty(v) && (links == null || !links.Any())) return;
      Label l = g.Add(Look.Label(k, 15, Look.Brass2, Look.Bold));
      l.CustomMinimumSize = new(104, 0);
      l.SizeFlagsVertical = Control.SizeFlags.ShrinkBegin;
      if (links == null) { g.Add(Look.Rich(v!, 15)); return; }
      HFlowContainer h = g.Add(new HFlowContainer { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill });
      foreach (Def q in links) {
        Button b = h.Add(Look.Btn(q.n + (v ?? ""), () => Pick(q), "Flat"));
        b.AddThemeColorOverride("font_color", Look.Ink);
        b.AddThemeColorOverride("font_hover_color", Look.Accent);
      }
    }
    void Gun(Weapon? w, string n) {
      if (w != null) Line(n, Look.Gun(w) + (w.sweep > 0 || w.suicide ? "" : $" · every {Math.Round(w.cd + w.charge, 1)} s") + string.Concat(Traits(w).Select(t => " · " + t)));
    }
    // what a weapon does besides its damage
    static IEnumerable<string> Traits(Weapon w) {
      if (w.spl > 0) yield return "splash";
      if (w.cone > 0) yield return "hits everybody in a cone";
      if (w.chain > 0) yield return $"jumps on {w.chain} times";
      if (w.line > 0) yield return "goes through";
      if (w.fire != null) yield return "sets on fire";
      if (w.slow > 0) yield return "slows";
      if (w.rust > 0) yield return "eats armour";
      if (w.drink > 0) yield return "heals itself";
      if (w.spin > 0) yield return "gets faster";
      if (w.pool != null) yield return "leaves a puddle";
      if (w.bomb != null) yield return "sheds small bombs";
      if (w.sweep > 0) yield return "never goes out";
      if (w.suicide) yield return "dies with it";
    }
    static IEnumerable<Def> Named(IEnumerable<string> l) => l.Select(i => Data.All[i]);
    if (d.Price > 0) Line("Cost", Look.Cost(d.cost, f) + (u && d.sup > 0 ? "   " + Look.Tint(Look.Accent, "▲") + $" {Look.Num(d.sup * d.pair)}" : "") + $"   <small>{d.t} s</small>");
    Line("Health", $"{d.hp}");
    if (d.ar > 0) Line("Armour", $"{d.ar}");
    if (d.sp > 0) Line("Speed", Look.Num(d.sp));
    Line("Sight", Look.Num(d.si));
    Gun(d.w?[0], d.siege != null ? "Twin guns" : "Weapon");
    Gun(d.siege, "Siege gun");
    if (d.jet != null) {
      Def air = Data.All[d.jet];
      Line("In the air", $"{air.n} · speed {Look.Num(air.sp)} · armour {air.ar}");
      Gun(air.w![0], "Machine guns");
      Gun(air.guns![0], "Missiles");
    }
    foreach (var k in (d.guns ?? []).GroupBy(w => (w.fx, w.dmg))) Gun(k.First(), $"{k.Count()} × {guns[k.Key.fx]}"); // guns of the same kind share a row
    if (d.heal != null) Line("Repairs", $"{d.heal.rate} health per second · range {d.heal.rg}");
    if (d.life > 0) Line("Lifetime", $"{d.life} s");
    Line("Mutation", d.gene);
    if (d.withId != null) Line("Comes with", $" ×{d.withN}", Named([d.withId]));
    if (u && d.from != null) Line("Comes from", null, Named([d.from]));
    Line("Requires", null, Named(d.req));
    if (d.tier > 1) Line("Tier", $"{Rules.Roman[d.tier]} <small>({Data.All[Data.Factions[f].hq].n})</small>");
    if (!u) Line(f == 'm' ? "Grows" : f == 'r' ? "Builds" : "Trains", null, Data.Trains(d.id));
    Line("Unlocks", null, all.Where(q => q.req.Contains(d.id)));
    foreach (string a in d.ab ?? []) Ability(a, u ? Data.Study[f].GetValueOrDefault(a) : null, "");
    if (d.hq) {
      info.Add(Look.Label("Favours, one for each tier", 16, Look.Brass2, Look.Head));
      foreach (Ability a in Data.Specials(f)) Ability(a.id, null, Rules.Roman[a.tier] + " · ");
    }
    Modes();
  }
  void Ability(string a, Lesson? l, string before) {
    Ability A = Data.Abilities[a];
    HBoxContainer h = info.Add(new HBoxContainer().Gap(12));
    h.Add(new TextureRect { Texture = Look.Glyph(a), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, CustomMinimumSize = new(36, 36), SizeFlagsVertical = Control.SizeFlags.ShrinkBegin });
    h.Add(Look.Rich($"<b>{before}{A.n}</b> {A.d}{(A.cd > 3 ? $" <small>Ready every {Look.Num(A.cd)} s.</small>" : "")}{(l != null ? $" <small>{Look.At(l)} for</small> {Look.Cost(l.cost, f)}" : "")}", 15));
  }
  void Modes() {
    Look.Clear(modes);
    List<(string m, string n)> l = [("idle", d.unit ? "Stand" : "Rest")];
    if (d.unit) l.Add(("walk", d.air ? "Fly" : "Move"));
    if (d.w != null) l.Add(("attack", "Attack"));
    if (d.ab?.Contains("sunfall") == true) l.Add(("work", "Load"));
    if (d.ab?.Contains("dawn") == true) l.Add(("work", "Charge"));
    if (d.eat) l.Add(("work", "Devour"));
    if (d.siege != null) l.Add(("siege", "Siege mode"));
    if (d.jet != null) l.Add(("jet", "Aircraft"));
    if (d.hq) l.AddRange([("tier2", "Tier II"), ("tier3", "Tier III")]);
    else if (!d.unit && (Data.Trains(d.id).Count > 0 || d.up)) l.Add(("work", "At work"));
    foreach (var (m, n) in l) modes.Add(Look.Btn(n, () => {
      if (m == table.mode) return;
      if (m is "siege" or "jet" || table.mode is "siege" or "jet") Sound.Play("siege", gain: .45);
      if (m == "work") Sound.Play(d.F switch { 'm' => "grow", 'e' => "unfold", 'r' => "weld", _ => "hammer" }, gain: .35);
      table.mode = m;
      Modes();
    }, m == table.mode ? "On" : "Small"));
    if (d.unit && d.from != null && Voice.mode != "off" && Sound.speech > 0)
      modes.Add(Look.Btn("Speak", () => Voice.Say(d.id, "s", true), "Small"));
  }
}
