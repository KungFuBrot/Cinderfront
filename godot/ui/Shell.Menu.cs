using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;

namespace Cinderfront;

/// <summary>The pages of the menu.</summary>
public sealed partial class Shell {
  readonly Control menu = new() { Visible = false, MouseFilter = Control.MouseFilterEnum.Stop };
  readonly TextureRect shade = new() { MouseFilter = Control.MouseFilterEnum.Ignore, StretchMode = TextureRect.StretchModeEnum.Scale, ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize };
  readonly ScrollContainer scroll = new() { HorizontalScrollMode = ScrollContainer.ScrollMode.Disabled };
  Codex? codex;
  /// <summary>What Escape does on the open page.</summary>
  Action? back;
  static readonly Dictionary<string, string> levels = new() { ["easy"] = "Easy", ["normal"] = "Normal", ["hard"] = "Hard" };
  static readonly Dictionary<char, string[]> faces = new() {
    ['s'] = ["s_gun", "s_catch", "s_tank"], ['m'] = ["m_claw", "m_brute", "m_vat"], ['r'] = ["r_mite", "r_auto", "r_harb"], ['e'] = ["e_guard", "e_tank", "e_dread"],
  };

  void BuildMenu() {
    menu.Theme = Look.Theme;
    menu.SetAnchorsPreset(Control.LayoutPreset.FullRect);
    shade.SetAnchorsPreset(Control.LayoutPreset.FullRect);
    scroll.SetAnchorsPreset(Control.LayoutPreset.FullRect);
    menu.AddChild(shade);
    menu.AddChild(scroll);
    top.AddChild(menu);
  }
  /// <summary>Opens an empty page. solid: how much of the field shines through on the right.</summary>
  VBoxContainer Page(Action? back, bool wide = false, float solid = .25f, bool middle = true) {
    codex = null;
    spot = Spot.None;
    this.back = back;
    Voice.Hush();
    Look.Clear(scroll);
    menu.Visible = true;
    Gradient g = new() { Offsets = [0, .42f, 1], Colors = [new Color("0a0705", .96f), new Color("0a0705", .55f + solid * .5f + .2f), new Color("0a0705", solid)] };
    shade.Texture = new GradientTexture2D { Gradient = g, Width = 256, Height = 4 };
    MarginContainer m = new() { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, SizeFlagsVertical = Control.SizeFlags.ExpandFill };
    foreach (var (k, v) in Main.Mobile ? [("left", 44), ("right", 44), ("top", 18), ("bottom", 18)] : new[] { ("left", wide ? 50 : 90), ("right", 50), ("top", 36), ("bottom", 36) }) m.AddThemeConstantOverride("margin_" + k, v);
    scroll.AddChild(m);
    m.Modulate = new Color(1, 1, 1, .2f);
    m.CreateTween().TweenProperty(m, "modulate:a", 1f, .18).SetTrans(Tween.TransitionType.Quad).SetEase(Tween.EaseType.Out);
    scroll.ScrollVertical = 0;
    if (Main.Mobile) { scroll.ScrollDeadzone = 12; Callable.From(() => Look.Slide(scroll)).CallDeferred(); }
    return m.Add(new VBoxContainer { Alignment = middle ? BoxContainer.AlignmentMode.Center : BoxContainer.AlignmentMode.Begin }.Gap(10));
  }
  void Close() { menu.Visible = false; spot = Spot.None; codex = null; back = null; Look.Clear(scroll); }
  public override void _UnhandledKeyInput(InputEvent e) {
    if (!menu.Visible || e is not InputEventKey { Pressed: true, Echo: false } k) return;
    if (film != null) { GetViewport().SetInputAsHandled(); EndFilm(); return; }
    if (codex?.Key(k) == true) { GetViewport().SetInputAsHandled(); return; }
    if (k.PhysicalKeycode != Godot.Key.Escape || back == null) return;
    GetViewport().SetInputAsHandled();
    Sound.Play("click");
    back();
  }
  static void Head(VBoxContainer p, string title, string sub = "") {
    p.Add(Look.Label(title, 38, Look.Brass2, Look.Head));
    if (sub != "") p.Add(Look.Rich(sub, 16, 0, Look.Dim)).CustomMinimumSize = new(0, 34);
  }
  static HBoxContainer Buttons(VBoxContainer p) {
    p.Add(new Control { CustomMinimumSize = new(0, 10) });
    return p.Add(new HBoxContainer().Gap(10));
  }
  static GridContainer Form(Control p, int name = 170) {
    GridContainer g = p.Add(new GridContainer { Columns = 2 });
    g.AddThemeConstantOverride("h_separation", 18);
    g.AddThemeConstantOverride("v_separation", 9);
    return g;
  }
  static T Field<T>(GridContainer g, string name, T c, string note = "") where T : Control {
    Label l = g.Add(Look.Label(name));
    l.CustomMinimumSize = new(170, 0);
    g.Add(c);
    if (note == "") return c;
    g.Add(new Control());
    g.Add(Look.Rich(note, 13, 260, Look.Dim)).SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
    return c;
  }
  OptionButton Level() => Look.Pick(levels.Select(l => (l.Key, l.Value)), level, v => { level = v; Settings.Set("level", v); });

  void Home() {
    Look.Set('s');
    VBoxContainer p = Page(null, false, .1f);
    p.Add(Look.Label("Cinderfront", Main.Mobile ? 68 : 104, new Color("f0dfc0"), Look.Head));
    p.Add(Look.Rich("Varn burns along one long line. On this side the woods eat the cities, on that side the machines eat the woods. In between, people are still alive, and overhead those who left are coming back. "
      + (Main.Mobile ? "" : "Pick a side."), Main.Mobile ? 15 : 18, 560, new Color("d3c3a6"))).SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
    p.Add(new Control { CustomMinimumSize = new(0, Main.Mobile ? 6 : 14) });
    (string, Action)[] all = [
      ("Campaign", CampaignPage), ("Skirmish", () => SkirmishPage()), ("Two players", DuelPage), ("Arena", ArenaPage), ("Proving ground", ProvingPage), ("Codex", () => CodexPage()),
      ("Intro video", Film), ("How to play", Help), ("Settings", SettingsPage), ("Exit", () => GetTree().Quit()),
    ];
    // everything else needs a mouse and a keyboard for now
    if (Main.Mobile) all = [.. all.Where(x => x.Item1 is "Arena" or "Codex" or "Intro video" or "Settings")];
    foreach (var (n, go) in all) p.Add(Look.Btn(n, go, n == all[0].Item1 ? "Main" : "", 300)).SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
    p.Add(Look.Label("Version " + ProjectSettings.GetSetting("application/config/version"), 13, Look.Dim));
  }

  // The intro film fills the screen until it is over or somebody has seen enough
  VideoStreamPlayer? film;
  double loud;
  void Film() {
    const string file = "res://assets/film/intro.ogv";
    if (film != null || !ResourceLoader.Exists(file)) return;
    loud = Music.volume;
    Music.volume = 0;
    ColorRect dark = new() { Color = Colors.Black };
    dark.SetAnchorsPreset(Control.LayoutPreset.FullRect);
    AspectRatioContainer frame = dark.Add(new AspectRatioContainer { Ratio = 16 / 9f, MouseFilter = Control.MouseFilterEnum.Ignore });
    frame.SetAnchorsPreset(Control.LayoutPreset.FullRect);
    film = frame.Add(new VideoStreamPlayer { Stream = GD.Load<VideoStream>(file), Expand = true, MouseFilter = Control.MouseFilterEnum.Ignore, VolumeDb = (float)Mathf.LinearToDb(Math.Max(.001, Sound.volume)) });
    dark.GuiInput += e => { if (e is InputEventMouseButton { Pressed: true }) EndFilm(); };
    film.Finished += EndFilm;
    top.AddChild(dark);
    film.Play();
  }
  void EndFilm() {
    if (film == null) return;
    film.Stop();
    film.GetParent().GetParent().QueueFree();
    film = null;
    Music.volume = loud;
  }

  // A faction to choose: three faces, what it wants and what it can do
  static PanelContainer Card(char f, bool on, Action go) {
    Faction F = Data.Factions[f];
    Color c = new(Rgb.Hex(F.color).r, Rgb.Hex(F.color).g, Rgb.Hex(F.color).b);
    c = c.LinearToSrgb();
    StyleBoxFlat s = new() { BgColor = new Color("120e0b", .93f), BorderColor = on ? c : new Color("4a3a24"), ContentMarginLeft = 12, ContentMarginRight = 12, ContentMarginTop = 10, ContentMarginBottom = 14 };
    s.SetBorderWidthAll(on ? 2 : 1);
    s.BorderWidthTop = 4;
    PanelContainer p = new() { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, MouseFilter = Control.MouseFilterEnum.Stop, MouseDefaultCursorShape = Control.CursorShape.PointingHand, CustomMinimumSize = new(270, 0) };
    p.AddThemeStyleboxOverride("panel", s);
    p.MouseEntered += () => { s.BorderColor = c; };
    p.MouseExited += () => { if (!on) s.BorderColor = new Color("4a3a24"); };
    p.GuiInput += e => { if (e is InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Left }) { Sound.Play("click"); go(); } };
    VBoxContainer v = p.Add(new VBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore }.Gap(6));
    HBoxContainer h = v.Add(new HBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore }.Gap(0));
    foreach (string i in faces[f]) h.Add(new TextureRect {
      Texture = Look.Icon(i), ExpandMode = TextureRect.ExpandModeEnum.FitWidthProportional, SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, CustomMinimumSize = new(0, 84), StretchMode = TextureRect.StretchModeEnum.KeepAspectCovered,
      MouseFilter = Control.MouseFilterEnum.Ignore,
    });
    v.Add(Look.Label(F.name, 22, c, Look.Head));
    v.Add(Look.Rich($"[i]{F.motto}[/i]", 15, 0, Look.Dim));
    v.Add(Look.Rich(F.style, 14));
    v.Add(Look.Rich(string.Join("\n", F.traits.Select(t => "• " + t)), 13, 0, Look.Text));
    return p;
  }
  static void Cards(VBoxContainer p, char on, Action<char> go) {
    HBoxContainer h = p.Add(new HBoxContainer().Gap(12));
    foreach (char f in Proving.Sides) h.Add(Card(f, f == on, () => go(f)));
  }

  void CampaignPage() {
    Look.Set('s');
    VBoxContainer p = Page(Home, true, .6f);
    Head(p, "Campaign", "Four stories about the same end of the world. The Survivors are the gentlest start.");
    Cards(p, ' ', Missions);
    Buttons(p).Add(Look.Btn("Back", Home));
  }
  static string Stars(string id) { int all = Settings.Get("goals_" + id, 0), n = Math.Min(all, Settings.Stars(id)); return new string('★', n) + new string('☆', all - n); }
  void Missions(char f) {
    Look.Set(f);
    VBoxContainer p = Page(CampaignPage);
    Head(p, Data.Factions[f].name, Data.Factions[f].motto);
    string? before = null;
    foreach (Mission m in Campaign.Ids.Select(Campaign.Get).Where(m => m.f == f)) {
      bool open = before == null || Settings.Won(before), won = Settings.Won(m.id);
      Button b = p.Add(Look.Btn("", () => Brief(m.id), "", 700));
      b.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
      b.CustomMinimumSize = new(700, 74);
      b.Disabled = !open;
      Color k = open ? Colors.White : new Color(1, 1, 1, .45f);
      foreach (var (t, x, y, s, c, font) in new[] {
        (m.n.ToString(), 24f, 14f, 34, Look.Accent, Look.Head), (m.title, 76f, 13f, 19, Look.Ink, Look.Head), (m.place, 76f, 40f, 14, Look.Dim, Look.Body), (won ? "Completed  " + Stars(m.id) : open ? "" : "Locked", 540f, 26f, 15, Look.Accent, Look.Bold),
      }) { Label l = b.Add(Look.Label(t, s, c * k, font)); l.Position = new(x, y); l.MouseFilter = Control.MouseFilterEnum.Ignore; }
      before = m.id;
    }
    Buttons(p).Add(Look.Btn("Back", CampaignPage));
  }
  void Brief(string id) {
    Mission m = Campaign.Get(id);
    Look.Set(m.f);
    VBoxContainer p = Page(() => Missions(m.f));
    p.Add(Look.Label($"{Data.Factions[m.f].name}, mission {m.n} · {m.place}", 16, Look.Dim));
    p.Add(Look.Label(m.title, 38, Look.Brass2, Look.Head));
    Story(p, m.brief);
    Field(Form(p), "Difficulty", Level());
    HBoxContainer h = Buttons(p);
    h.Add(Look.Btn("Begin mission", () => Start(Campaign.Get(id)), "Main"));
    h.Add(Look.Btn("Back", () => Missions(m.f)));
  }
  // Paragraphs appear one after the other, each when the narrator begins to read it
  void Story(VBoxContainer p, string[] text) {
    double late = .3;
    foreach (string t in text) {
      RichTextLabel r = p.Add(Look.Rich(t, 19, 700));
      r.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
      r.Modulate = new Color(1, 1, 1, 0);
      Tween w = r.CreateTween();
      w.TweenInterval(late);
      double spoken = Voice.Length(t);
      if (spoken > 0) w.TweenCallback(Callable.From(() => Voice.Story(t)));
      w.TweenProperty(r, "modulate:a", 1f, .7);
      late += spoken > 0 ? spoken + .6 : .45;
    }
  }

  (char f, char foe, string map) sk = ('s', 'm', "cauldron");
  void SkirmishPage() {
    Look.Set(sk.f);
    VBoxContainer p = Page(Home, true, .6f);
    Head(p, "Skirmish", "Build a base, raise an army, tear down everything the enemy owns.");
    Cards(p, sk.f, f => { sk.f = f; SkirmishPage(); });
    GridContainer g = Form(p);
    Field(g, "Opponent", Look.Pick(Proving.Sides.Select(f => (f, Data.Factions[f].name)), sk.foe, v => sk.foe = v));
    Field(g, "Map", Look.Pick(Maps.Skirmish.Select(m => (m.Key, m.Value.name)), sk.map, v => sk.map = v));
    Field(g, "Difficulty", Level());
    HBoxContainer h = Buttons(p);
    h.Add(Look.Btn("Start battle", () => Start(new Skirmish(sk.f, sk.foe, sk.map, level)), "Main"));
    h.Add(Look.Btn("Back", Home));
  }

  void CodexPage(char f = ' ', string? id = null) {
    if (f == ' ') f = hud != null ? fac : codexF;
    codexF = f;
    Look.Set(f);
    VBoxContainer p = Page(Return, true, .85f, false);
    codex = new Codex(this, p, f, id);
    Buttons(p).Add(Look.Btn("Back", Return, "Main"));
  }
  char codexF = 's';
  /// <summary>From a page that is open in the main menu and in the pause menu alike.</summary>
  void Return() { if (hud != null) { Look.Set(fac); PauseMenu(); } else Home(); }
  public void OpenCodex(char f, string? id) => CodexPage(f, id);

  void PauseMenu() {
    VBoxContainer p = Page(() => Pause(false), false, mis is Duel ? .05f : .8f);
    if (mis is Duel) { DuelMenu(p); return; }
    Head(p, "Paused", $"{mis!.title}, {mis.place}");
    foreach (var (n, go) in new (string, Action)[] {
      ("Resume", () => Pause(false)), ("Codex", () => CodexPage()), ("How to play", Help), ("Settings", SettingsPage), ("Restart", Again),
      (mis.Watching ? "End the fight" : mis.Testing ? "Leave the field" : "Leave battle", Leave),
    }.Where(x => !Main.Mobile || x.Item1 != "How to play")) p.Add(Look.Btn(n, go, n == "Resume" ? "Main" : "", 300)).SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
  }
  // Nobody can stop the clock of the other one
  void DuelMenu(VBoxContainer p) {
    Head(p, $"Against {room?.friend}", "The battle goes on meanwhile.");
    foreach (var (n, go) in new (string, Action)[] { ("Back to the battle", () => Pause(false)), ("Codex", () => CodexPage()), ("How to play", Help), ("Settings", SettingsPage) })
      p.Add(Look.Btn(n, go, n[0] == 'B' ? "Main" : "", 300)).SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
    Button b = null!;
    b = p.Add(Look.Btn("Give up", () => { if (b.Text == "Give up") b.Text = "Give up: are you sure?"; else Leave(); }, "", 300));
    b.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
  }
  // Every match gets a new mission object, because it keeps its own state
  Mission Fresh() => mis switch { Arena { tape: Tape t } => Arena.Of(t), Arena => Bout(), Proving q => new Proving(q.f), Skirmish => new Skirmish(sk.f, sk.foe, sk.map, level), _ => Campaign.Get(mis!.id) };
  void Again() => Start(Fresh());
  void Leave() {
    Mission m = mis!;
    if (m is Duel) { room?.Leave(); Quit(TablePage); return; }
    Quit(() => { if (m is Arena { tape: not null }) SavedPage(); else if (m.Watching) ArenaPage(); else if (m.Testing) ProvingPage(); else if (m.Free) SkirmishPage(); else Missions(m.f); });
  }

  // The match in four numbers
  void Count(VBoxContainer p, Player me) {
    GridContainer g = p.Add(new GridContainer { Columns = 4 });
    g.AddThemeConstantOverride("h_separation", 34);
    foreach (string v in new[] { Look.Clock(ses!.time), $"{Math.Round(me.stats.mined)}", $"{me.stats.kills}", $"{me.stats.lost}" }) g.Add(Look.Label(v, 30, Look.Accent, Look.Head));
    foreach (string v in new[] { "Time", "Gathered", "Destroyed", "Lost" }) g.Add(Look.Label(v, 15, Look.Dim));
  }
  void Finish() {
    if (mis is Arena a) { FinishArena(a); return; }
    if (mis is Duel d) { FinishDuel(d); return; }
    Result r = ses!.result!;
    Player me = ses.sim.players[0];
    bool story = !mis!.Free;
    List<Objective> extra = ses.objectives.FindAll(o => o.bonus);
    if (r.win && story) { Settings.Set("goals_" + mis.id, extra.Count); Settings.Win(mis.id, extra.Count(o => o.done)); }
    VBoxContainer p = Page(null, false, .5f);
    Head(p, r.win ? "Victory" : "Defeat", r.win ? "" : r.why ?? "");
    if (r.win) Story(p, mis.after);
    Count(p, me);
    foreach (Objective o in r.win ? extra : []) p.Add(Look.Label((o.done ? "★  " : "☆  ") + o.text, 16, o.done ? Look.Brass2 : Look.Dim));
    HBoxContainer h = Buttons(p);
    List<string> all = Campaign.Ids.Where(i => Campaign.Get(i).f == mis.f).ToList();
    int next = all.IndexOf(mis.id) + 1;
    if (r.win && story && next < all.Count) h.Add(Look.Btn("Next mission", () => Quit(() => Brief(all[next])), "Main"));
    h.Add(Look.Btn(r.win ? "Play again" : "Try again", Again, r.win ? "" : "Main"));
    KeepButton(h);
    h.Add(Look.Btn("Main menu", Leave));
  }

  // ---------- settings ----------
  void SettingsPage() {
    VBoxContainer p = Page(Return, false, .8f);
    Head(p, "Settings");
    BoxContainer two = p.Add(new BoxContainer { Vertical = Main.Mobile }.Gap(Main.Mobile ? 20 : 60));
    VBoxContainer left = two.Add(new VBoxContainer().Gap(12)), right = two.Add(new VBoxContainer().Gap(12));
    void Set(Gfx x) { view.SetGfx(x); Settings.Save(x); SettingsPage(); }
    left.Add(Look.Label("Graphics", 20, Look.Brass2, Look.Head));
    GridContainer g = Form(left);
    Gfx now = view.gfx;
    Field(g, "Preset", Look.Pick(Gfx.Names.Select(n => (n.Key, n.Value)), now.name, v => {
      Gfx x = v == "own" ? now.Copy() : Gfx.Preset(v);
      x.name = v;
      x.resolution = now.resolution;
      Set(x);
    }));
    Field(g, "Resolution", Look.Pick([(0.0, "Automatic"), (.5, "50 %, fastest"), (.67, "67 %, faster"), (.8, "80 %"), (1.0, "100 %, sharp"), (1.5, "150 %, strong graphics card")], now.resolution, v => { Gfx x = now.Copy(); x.resolution = v; Set(x); }),
      "Automatic lowers it when the machine cannot keep up. This and plain surfaces help the most.");
    foreach (var (k, n, choices) in Gfx.Options) Field(g, n, Look.Pick(choices.Select((c, i) => (i, c)), now[k], v => { Gfx x = now.Copy(); x[k] = v; x.name = "own"; Set(x); }));
    Field(g, "Frame rate", Look.Pick([(0, "As fast as the screen"), (60, "60 per second"), (30, "30 per second, quiet and cool")], Settings.Get("rate", 0), v => { Settings.Set("rate", v); Rate(); }));
    if (!Main.Mobile) Field(g, "Wait for the screen", Look.Pick([("auto", "Automatic"), ("on", "On, no tearing"), ("off", "Off, faster")], Settings.Get("sync", "auto"), v => { Settings.Set("sync", v); Rate(); }));
    Field(g, "Show frame rate", Switch(meter.Visible, v => { meter.Visible = v; Settings.Set("meter", v); }));
    if (!Main.Mobile) Field(g, "Window", Look.Pick([(true, "Full screen"), (false, "Window")], Settings.Get("fullscreen", true), v => {
      Settings.Set("fullscreen", v);
      GetWindow().Mode = v ? Window.ModeEnum.Fullscreen : Window.ModeEnum.Maximized;
    }));
    right.Add(Look.Label("Sound", 20, Look.Brass2, Look.Head));
    g = Form(right);
    void Volume(string title, string key, double level, Action<double> apply) {
      Field(g, title, Slider(level, v => {
        apply(v);
        Settings.Set(key, v);
      }));
    }
    Volume("Sound effects", "effects", Sound.volume, v => {
      Sound.volume = v;
      Sound.Play("click");
    });
    Volume("Ambience", "ambience", Sound.ambience, v => Sound.ambience = v);
    Volume("Music", "music", Music.volume, v => Music.volume = v);
    Volume("Voice volume", "voices", Sound.speech, v => Sound.speech = v);
    Field(g, "Unit voices", Look.Pick([("normal", "Now and then"), ("rare", "Rare"), ("off", "Off")], Voice.mode, Voice.Set));
    if (!Main.Mobile) Field(g, "Story voices", Switch(Voice.tales, v => { Voice.tales = v; Settings.Set("tales", v); if (!v) Voice.Hush(); }));
    right.Add(Look.Label("Game", 20, Look.Brass2, Look.Head));
    g = Form(right);
    Field(g, "Screen shake", Look.Pick([(1.0, "Full"), (.4, "Light"), (0.0, "Off")], view.shakeK, v => { view.shakeK = v; Settings.Set("shake", v); }));
    if (!Main.Mobile) Field(g, "Scroll at screen edge", Switch(edge, v => { edge = v; Settings.Set("edge", v); }));
    Field(g, "Game speed", Look.Pick([(.75, "Slow"), (1.0, "Normal"), (1.35, "Fast")], speed, v => speed = v));
    if (!Main.Mobile) Field(g, "Developer mode", Switch(dev, v => { dev = v; Settings.Set("dev", v); Develop(); }), "Endless money for you, and everything you order is built at once. For trying things out.");
    HBoxContainer h = Buttons(p);
    h.Add(Look.Btn("Done", Return, "Main"));
    if (Godot.FileAccess.FileExists(terms)) h.Add(Look.Btn("Licenses", Licenses));
  }
  // What the makers of the engine and of the voices ask to be passed on. The Windows version has it as a file next to the program
  const string terms = "res://assets/licenses.txt";
  void Licenses() {
    VBoxContainer p = Page(SettingsPage, true, .8f, false);
    Head(p, "Licenses");
    Buttons(p).Add(Look.Btn("Back", SettingsPage, "Main"));
    foreach (string part in Godot.FileAccess.GetFileAsString(terms).Replace("\r", "").Split("\n\n")) {
      Label l = p.Add(Look.Label(part, 12, Look.Dim));
      l.AutowrapMode = TextServer.AutowrapMode.WordSmart;
      l.CustomMinimumSize = new(600, 0);
    }
  }
  static OptionButton Switch(bool on, Action<bool> set) => Look.Pick([(false, "Off"), (true, "On")], on, set);
  static HSlider Slider(double v, Action<double> set) {
    HSlider s = new() { MinValue = 0, MaxValue = 1, Step = .05, Value = v, CustomMinimumSize = new(260, 24), FocusMode = Control.FocusModeEnum.None };
    s.ValueChanged += x => set(x);
    return s;
  }

  void Help() {
    VBoxContainer p = Page(Return, true, .8f, false);
    Head(p, "How to play");
    HBoxContainer cols = p.Add(new HBoxContainer().Gap(44));
    VBoxContainer[] c = [cols.Add(new VBoxContainer().Gap(8)), cols.Add(new VBoxContainer().Gap(8)), cols.Add(new VBoxContainer().Gap(8))];
    foreach (VBoxContainer v in c) v.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
    void Part(int i, string title, string text) { c[i].Add(Look.Label(title, 18, Look.Brass2, Look.Head)); c[i].Add(Look.Rich(text, 14)); }
    static string Keys(params (string k, string what)[] l) => string.Join("\n", l.Select(x => $"<b>{x.k}</b>  {x.what}"));
    Part(0, "Mouse", Keys(("Left click, drag", "Select units"), ("Double click", "All units of that type"), ("Right click", "Move, attack, gather, repair, salvage, set rally point"), ("Wheel", "Zoom"),
      ("Screen edge, middle drag", "Move the camera")));
    Part(0, "Keyboard", Keys(("Letter keys", "The command grid at the bottom right"), ("Shift", "Queue orders and see the whole plan, train five"), ("Ctrl or Alt + number", "Create a group"), ("Shift + number", "Add to a group"),
      ("Number, twice", "Select group, jump to it"), ("F1 / F2", "Idle worker / whole army"), ("Tab", "Next unit type in the selection"), ("Space, Backspace", "Last event, main building"), ("Esc", "Cancel, pause")));
    Part(0, "First minutes", "Keep training workers and send them to the ore. There is nothing else to dig for, and the crystals shrink until they are gone. Survivors need shelters for their supply, everybody else houses that make energy. Then add military buildings and scout.");
    Part(0, "Missions", "A star marks a bonus goal: you do not need it to win, but the list of missions remembers it. Small bright circles on the map are places where something is to be found. Now and then somebody asks you "
      + "a question. Answer with a click or with 1 and 2; whoever says nothing for half a minute has chosen the first answer. Later missions remember what you decided.");
    Part(1, "Factions differ", "<b>Survivors</b> stay on the building site. Right-click a wreck with a Scavenger to get it running again, or to strip it for ore. Tamers catch small mutants with a net. Send people into a bunker with a right click. Only they can put up towers "
      + "and hidden traps anywhere on the map.<br><b>Mutants</b> turn into the building, and need overgrown ground. Choose a creature at the Motherheart: its pod sprouts at the rally point if that is overgrown. More land means more "
      + "pods at once, wounds close quickly on it, and whoever eats the dead grows. Sunleaves store energy.<br><b>Robots</b> draw on their energy all the time. Threshers eat plants and corpses by themselves, fusion cells do the rest. Assembly lines get faster the longer they build the "
      + "same. The Central Core gives one directive to all machines; without a core they stagger. Their buildings are fired down from orbit and hurt enemies on the spot. Very late they can build one silo with an atomic bomb: "
      + "everybody sees the mark and has eleven seconds to leave it.<br><b>Elites</b> live on sun and wind, and land in drop pods at any rally point they can see. Recalled units heal in orbit and come back, on tier II a shield from orbit covers your troops, and on tier III the fleet fires its lance. "
      + "Their flagship and everything that trains troops can take off and land somewhere else. The Spectre can vanish, and marks targets for a strike: three seconds that she has to survive.<br>Late in a match every faction can build one super unit. It is expensive, comes out of works of its own, and you can only have "
      + "one at a time.");
    Part(2, "Three tiers", "Raise your main building to tier II and III: select it and press the button with the steps. Every tier opens better units and buildings, the third one also the works for the super unit. Tier II and tier III each "
      + "bring a <b>favour</b>, an ability that belongs to you and not to a building. The two buttons above the command grid show when they are ready (J, K). Nobody is trained in the main building while it is being raised.");
    Part(2, "High ground and outposts", "Whoever shoots down from a height reaches farther, and shots up at him do a quarter less damage. Shells and acid globs fly in an arc and do not care. On skirmish maps there are <b>outposts</b>: the "
      + "Radio Mast sees far, the Old Derrick brings ore and energy. Right-click one with soldiers and keep them there for eight seconds.");
    Part(2, "Fire and weight", "Without orders your units spread their fire. Right-click an enemy to put all guns on it. Tanks, giants and big ships need time to get going, to turn and to stop, so move them early.");
    Part(2, "Abilities", "What a unit can do besides shooting has to be researched once: Survivors in the Tinker Shop, Robots in the Logic Core, Elites in the Uplink, Mutants in the building that unlocked the creature. A small lock "
      + "marks what nobody knows yet. On the proving ground everything is known from the start.");
    Part(2, "Watching", "In the arena the board at the top shows the clock and what both sides own. P pauses, + and − change the speed, M shows the map, H the panels. When a fight, a skirmish or a duel is over, you can save it and "
      + "watch it again under \"Saved games\" in the arena.");
    Part(2, "Two players", "One opens a game, the other sees it under \"Two players\" if both are in the same network. Over the internet you swap two codes, the invitation and the answer. The battle never stops: the menu "
      + "opens in front of it, and whoever leaves has given up.");
    Buttons(p).Add(Look.Btn("Back", Return, "Main"));
  }
}
