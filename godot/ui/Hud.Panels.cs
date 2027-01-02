using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;
using static System.Math;

namespace Cinderfront;

/// <summary>The panels: resources, goals, messages, who is selected, buttons, favours.</summary>
public sealed partial class Hud {
  const float Cell = 55, Gap = 4;
  readonly Canvas overlay = new(), minimap = new(), card = new(), crowd = new(), favours = new(), idle = new(), teams = new(), pic = new();
  readonly RichTextLabel res = new(), goals = new(), about = new();
  readonly VBoxContainer toasts = new();
  readonly PanelContainer tip = new();
  RichTextLabel tipText = null!;
  readonly Portrait portrait = new(264);
  Entity? face;
  string faceId = "";
  int cardOver = -1, favourOver = -1, crowdOver = -1;
  /// <summary>Little buttons in the middle panel: units of a group, or jobs of a building.</summary>
  readonly List<(Rect2 r, string? img, string? glyph, double k, Color c, bool act, Action<InputEventMouseButton> go)> chips = [];
  /// <summary>Panels of the proving ground hang here.</summary>
  public Control Root => this;

  static T Place<T>(T c, float left, float top, float right, float bottom, float al, float at, float ar, float ab) where T : Control {
    (c.AnchorLeft, c.AnchorTop, c.AnchorRight, c.AnchorBottom) = (al, at, ar, ab);
    (c.OffsetLeft, c.OffsetTop, c.OffsetRight, c.OffsetBottom) = (left, top, right, bottom);
    return c;
  }
  static RichTextLabel Bb(RichTextLabel r, int size) {
    r.BbcodeEnabled = true;
    r.ScrollActive = false;
    r.MouseFilter = MouseFilterEnum.Ignore;
    foreach (string k in new[] { "normal_font_size", "bold_font_size", "italics_font_size" }) r.AddThemeFontSizeOverride(k, size);
    r.AddThemeConstantOverride("outline_size", 4);
    r.AddThemeColorOverride("font_outline_color", new Color(0, 0, 0, .7f));
    return r;
  }
  static Panel Back(MouseFilterEnum m = MouseFilterEnum.Stop) => new() { MouseFilter = m, ThemeTypeVariation = "" };

  // Spectators see the fight and nothing else, unless they ask for the panels
  Control[] bars = [];
  bool bare;
  void Bare(bool on) {
    bare = on;
    foreach (Control c in bars) c.Visible = !on;
    (toasts.OffsetTop, toasts.OffsetBottom) = on ? (-230, -26) : (-430, -226);
  }
  void Build() {
    overlay.MouseFilter = MouseFilterEnum.Ignore;
    overlay.draw = DrawOverlay;
    this.Add(Place(overlay, 0, 0, 0, 0, 0, 0, 1, 1));

    this.Add(Place(Bb(res, 17), -700, 12, -66, 44, 1, 0, 1, 0)).HorizontalAlignment = HorizontalAlignment.Right;
    Button menu = Look.Btn("≡", () => game.Pause(true), "Small");
    menu.AddThemeFontSizeOverride("font_size", 20);
    this.Add(Place(menu, -52, 10, -12, 46, 1, 0, 1, 0));
    this.Add(Place(Bb(goals, 14), 14, 12, 404, 330, 0, 0, 0, 0));
    toasts.Alignment = BoxContainer.AlignmentMode.End;
    toasts.MouseFilter = MouseFilterEnum.Ignore;
    this.Add(Place(toasts, -300, -430, 300, -226, .5f, 1, .5f, 1));

    // bottom left: the map
    Panel m = mapBox = Back();
    m.AddThemeStyleboxOverride("panel", Look.Panel);
    this.Add(Place(m, 0, -220, 220, 0, 0, 1, 0, 1));
    minimap.draw = DrawMap;
    minimap.input = OnMap;
    m.Add(Place(minimap, 7, 7, -7, -7, 0, 0, 1, 1));

    // bottom right: the commands
    float cw = 5 * Cell + 4 * Gap + 20, ch = 3 * Cell + 2 * Gap + 20;
    Panel c = Back();
    c.AddThemeStyleboxOverride("panel", Look.Panel);
    this.Add(Place(c, -cw, -ch, 0, 0, 1, 1, 1, 1));
    card.draw = DrawCard;
    card.over = p => { cardOver = p is Vector2 q ? CardAt(q) : -1; Tip(cardOver >= 0 ? cards[cardOver] : null); card.QueueRedraw(); };
    card.input = e => { if (e is InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Left } b && CardAt(b.Position) is >= 0 and int i) PressCard(i, b.ShiftPressed); };
    c.Add(Place(card, 10, 10, -10, -10, 0, 0, 1, 1));

    // in the middle: who is selected
    Control mid = this.Add(Place(new Control { MouseFilter = MouseFilterEnum.Ignore }, 226, -220, -cw - 6, 0, 0, 1, 1, 1));
    Panel info = Back();
    info.AddThemeStyleboxOverride("panel", Look.Panel);
    mid.Add(Place(info, 0, -158, 0, 2, 0, 1, 1, 1));
    AddChild(portrait);
    pic.draw = k => { k.DrawTextureRect(portrait.GetTexture(), new Rect2(Vector2.Zero, k.Size), false); k.DrawRect(new Rect2(Vector2.Zero, k.Size), Look.Brass, false, 1); };
    pic.input = e => { if (e is InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Left } && face != null) Center(face.x, face.y); };
    info.Add(Place(pic, 13, 12, 145, 144, 0, 0, 0, 0));
    info.Add(Place(Bb(about, 14), 160, 10, -12, -8, 0, 0, 1, 1));
    crowd.draw = DrawCrowd;
    crowd.input = e => {
      if (e is not InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Left } b) return;
      int i = chips.FindIndex(x => x.r.HasPoint(b.Position));
      if (i >= 0) chips[i].go(b); else crowd.AcceptEvent();
    };
    crowd.over = p => { crowdOver = p is Vector2 q ? chips.FindIndex(x => x.r.HasPoint(q)) : -1; crowd.QueueRedraw(); };
    info.Add(Place(crowd, 160, 12, -12, -8, 0, 0, 1, 1));

    bars = ses.mis.Watching ? [c, mid] : [res, goals, m, c, mid];
    res.Visible = !ses.mis.Watching;
    Bare(ses.mis.Watching);
    if (ses.mis.Watching) BuildWatch();

    // above it: idle workers, groups, favours
    idle.draw = DrawIdle;
    idle.input = e => { if (e is InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Left }) Idle(); };
    mid.Add(Place(idle, 6, -210, 56, -164, 0, 1, 0, 1));
    teams.draw = DrawTeams;
    teams.MouseFilter = MouseFilterEnum.Ignore;
    mid.Add(Place(teams, 64, -190, 400, -164, 0, 1, 0, 1));
    favours.draw = DrawFavours;
    favours.over = p => {
      favourOver = p is Vector2 q ? (int)(q.X / 53) : -1;
      List<Ability> l = Data.Specials(P.f);
      Tip(favourOver >= 0 && favourOver < l.Count ? FavourTip(l[favourOver]) : null);
      favours.QueueRedraw();
    };
    favours.input = e => { if (e is InputEventMouseButton { Pressed: true, ButtonIndex: MouseButton.Left } b && (int)(b.Position.X / 53) is var i && i < Data.Specials(P.f).Count) AskFavour(Data.Specials(P.f)[i]); };
    mid.Add(Place(favours, -159, -210, 0, -164, 1, 1, 1, 1));

    tip.Visible = false;
    tip.MouseFilter = MouseFilterEnum.Ignore;
    tip.GrowVertical = GrowDirection.Begin;
    this.Add(Place(tip, -312, -240, -12, -206, 1, 1, 1, 1));
    tipText = Bb(new RichTextLabel { FitContent = true, AutowrapMode = TextServer.AutowrapMode.WordSmart, CustomMinimumSize = new(276, 0) }, 14);
    tip.AddChild(tipText);
  }

  // ---------- messages ----------
  Label? latest;
  string latestText = "";
  int repeated;
  ulong latestTime;
  public void Toast(string t, string kind = "") {
    // Several targets can be marked on the same tick. Leave space for other warnings.
    ulong now = Time.GetTicksMsec();
    if (t == latestText && now - latestTime < 750 && IsInstanceValid(latest) && !latest!.IsQueuedForDeletion()) {
      latest.Text = $"{t}  ×{++repeated}";
      return;
    }
    if (toasts.GetChildCount() >= 4) {
      Node oldest = toasts.GetChild(0);
      toasts.RemoveChild(oldest);
      oldest.QueueFree();
    }
    Label l = Look.Label(t, kind == "warn" ? 18 : 15, kind == "err" ? Look.Bad : kind == "warn" ? new Color("ffcf5a") : Look.Ink, Look.Bold);
    (latest, latestText, repeated, latestTime) = (l, t, 1, now);
    l.HorizontalAlignment = HorizontalAlignment.Center;
    l.AddThemeConstantOverride("outline_size", 6);
    l.AddThemeColorOverride("font_outline_color", new Color(0, 0, 0, .8f));
    toasts.AddChild(l);
    Tween w = l.CreateTween();
    w.TweenProperty(l, "modulate:a", 1f, .12).From(.25f);
    w.TweenInterval(kind == "err" ? 2 : 4);
    w.TweenProperty(l, "modulate:a", 0f, .3);
    w.TweenCallback(Callable.From(l.QueueFree));
  }
  /// <summary>News that matter for the rest of the match: a headline and a line below it, for as long as somebody needs to read it.</summary>
  public void Tidings(string head, string text) {
    VBoxContainer v = new VBoxContainer { MouseFilter = MouseFilterEnum.Ignore }.Gap(2);
    foreach (var (t, size, c, f) in new[] { (head, 26, Look.Brass2, Look.Head), (text, 15, Look.Ink, Look.Body) }) {
      Label l = v.Add(Look.Label(t, size, c, f));
      l.HorizontalAlignment = HorizontalAlignment.Center;
      l.AddThemeConstantOverride("outline_size", 7);
      l.AddThemeColorOverride("font_outline_color", new Color(0, 0, 0, .8f));
    }
    AddChild(v);
    v.SetAnchorsAndOffsetsPreset(LayoutPreset.CenterTop, LayoutPresetMode.Minsize, 96);
    v.GrowHorizontal = GrowDirection.Both;
    Tween w = v.CreateTween();
    w.TweenProperty(v, "modulate:a", 1f, .5).From(0f);
    w.TweenInterval(5);
    w.TweenProperty(v, "modulate:a", 0f, .8);
    w.TweenCallback(Callable.From(v.QueueFree));
  }
  double darkAt = -99, hungry = -99, lastAlert = -999;
  string lastErr = "";
  ulong lastErrT;
  readonly List<(double x, double y, double t, Color c)> pings = [];
  void Spot(double x, double y, Color? ping = null, double from = 0) {
    lastSpot = (x, y);
    if (ping is Color c) pings.Add((x, y, from, c));
  }
  void Pings(double dt) {
    for (int i = 0; i < pings.Count; i++) pings[i] = pings[i] with { t = pings[i].t + dt };
    pings.RemoveAll(p => p.t >= 3);
  }
  static readonly Color alarm = new("ff4030");
  void Warn(string t) { Toast(t, "warn"); Sound.Play("alarm"); }

  /// <summary>Something has happened in the simulation.</summary>
  public void Event(Ev e) {
    bool me = e.pl == pl;
    string Name(string? id) => Data.All[id!].n;
    switch (e.t) {
      case "dark" when me && ses.time - darkAt > 30:
        darkAt = ses.time;
        Warn("Power is running out! Everything slows down.");
        break;
      case "headless" when me: Warn("The last core is gone. The swarm has lost its mind!"); break;
      case "starved" when me && ses.time - hungry > 25:
        hungry = ses.time;
        Toast("A Thresher has nothing left to eat");
        Spot(e.x, e.y, new Color("66d0ff"));
        break;
      case "tame" when me: Toast($"Tamed: {sim.Get(e.id)?.def.n}"); break;
      case "fixed" when me: Toast($"{Name(e.def)} is running again"); break;
      case "spawn" when me && lab == null && ses.time > 5 && !game.Talking: Voice.Say(e.def!, "r"); break;
      case "err" when me:
        if (lastErr == e.msg && Time.GetTicksMsec() - lastErrT < 900) return;
        (lastErr, lastErrT) = (e.msg!, Time.GetTicksMsec());
        Toast(e.msg!, "err");
        Sound.Play("err");
        break;
      case "launch":
        Toast(me ? "Warhead launched" : "Warhead in the air! Get away from the mark", me ? "" : "warn");
        Spot(e.x, e.y, alarm, -8);
        break;
      case "post" or "raid": Outpost(e); break;
      case "marked" when me && (view.Lit(e.x, e.y) || sim.Near(e.x, e.y, 4, o => o.pl == pl).Count > 0):
        Toast(e.ab == "wither" ? "Something is drinking the life out of the ground!" : "Target laser! The fleet is about to fire");
        Spot(e.x, e.y);
        break;
      case "built" when me:
        Sound.Play("built");
        Toast($"{Name(e.def)} complete");
        if (sim.Get(e.id) is Entity b) Spot(b.x, b.y);
        break;
      case "upgrade" when me:
        Sound.Play("built");
        Toast($"{Data.Upgrades[e.up!].n[P.f.ToString()]} {new string('I', e.lvl)} researched");
        break;
      case "learned" when me:
        Sound.Play("built");
        Toast($"{Data.Abilities[e.ab!].n} researched");
        break;
      case "tier" when me:
        Tidings($"{Name(Data.Factions[P.f].hq)} {Rules.Roman[e.lvl]}", Data.TierLook[P.f][e.lvl] + "." + (e.first && Data.Specials(P.f).Find(a => a.tier == e.lvl) is Ability A ? $" New favour: {A.n}" : ""));
        if (!Voice.Announce(Data.Factions[P.f].hq, "t" + e.lvl)) Sound.Play("built");
        Spot(e.x, e.y);
        break;
      case "trained" when me && Data.All[e.def!].only:
        Toast($"{Name(e.def)} is ready");
        if (sim.Get(e.id) is Entity w) Spot(w.x, w.y);
        break;
      case "cast" when Data.Abilities[e.ab!].tier > 1 && sim.Hostile(pl, e.pl) && sim.Near(e.x, e.y, 7, o => o.pl == pl).Count > 0:
        Toast($"{Who(e.pl)}: {Data.Abilities[e.ab!].n}!", "warn");
        Spot(e.x, e.y, alarm);
        break;
    }
  }
  // People are called by their names, everybody else by his faction
  string Who(int i) => ses.mis is Duel && !sim.players[i].wild ? sim.players[i].name : Data.Factions[sim.players[i].f].name;
  void Outpost(Ev e) {
    string n = sim.byId[e.id].def.n, foe = Who(e.by);
    bool one = ses.mis is Duel && !sim.players[e.by].wild;
    int was = e.t == "raid" ? e.pl : e.was;
    bool Ours(int i) => i >= 0 && !sim.Hostile(pl, i);
    if (e.t == "post" && e.own == pl) Toast($"{n} taken");
    else if (Ours(was)) {
      Warn(e.t == "raid" ? $"{foe} {(one ? "is" : "are")} taking the {n}!" : $"{n} lost!");
      Spot(e.x, e.y, alarm);
    } else if (e.t == "post" && e.own >= 0 && !Ours(e.own)) Toast($"{foe} {(one ? "has" : "have")} taken {("AEIOU".Contains(n[0]) ? "an" : "a")} {n}");
    else return;
    lastSpot = (e.x, e.y);
  }
  void Alerts() {
    foreach (Entity e in sim.list) {
      if (e.pl != pl || e.dead || e.kind == Kind.Node || sim.tick - e.hurtAt >= 12 || Hyp(e.x - view.lookX, e.y - view.lookZ) < view.zoom * .7) continue;
      if (sim.tick - lastAlert > 200) {
        lastAlert = sim.tick;
        Warn(e.Building ? "Your base is under attack!" : e.def.worker ? "Your workers are under attack!" : "Your troops are in combat!");
        Spot(e.x, e.y, alarm);
      }
      return;
    }
  }

  // ---------- what the panels say ----------
  static void Say(RichTextLabel r, string html) { string t = Look.Bb(html); if (r.Text != t) r.Text = t; }
  void Tip(Cmd? c) {
    hover = c?.ab;
    tip.Visible = c != null;
    if (c == null) return;
    string price = c.cost != null ? Look.Cost(c.cost, P.f) + (c.sup > 0 ? "   " + Look.Tint(Look.Accent, "▲") + $" {Look.Num(c.sup)}" : "") : "";
    tipText.Text = $"[font_size=16][color=#{Look.Brass2.ToHtml(false)}][b]{c.n}[/b][/color][/font_size]" + (price != "" ? "   [b]" + price + "[/b]" : "") + (c.d != "" ? "\n" + Look.Tint(Look.Text, Look.Bb(c.d)) : "")
      + (c.off && c.why != null ? "\n" + Look.Tint(Look.Bad, c.why) : "");
    tip.ResetSize();
  }
  static string Icon(Color c, string sign, string text, bool alarm = false) => Look.Tint(c, sign) + (alarm ? Look.Tint(new Color("ff7a5a"), " " + text) : " " + text) + "    ";

  /// <summary>Brings all panels up to date.</summary>
  public void Refresh() {
    Player p = P;
    cards = Cards();
    card.QueueRedraw();
    string clock = Look.Tint(Look.Dim, Look.Clock(ses.time));
    if (ses.mis.Watching) {
      PlaceBoard();
      board.QueueRedraw();
    } else if (ses.mis.Testing) Say(res, clock);
    else {
      double power = p.en.make + p.en.eat - p.en.need;
      Say(res, "[b]" + Icon(Look.Ore, "◆", $"{Floor(p.res[0])}")
        + (p.f != 's' ? Icon(Look.Pow, "▮", $"{Floor(p.res[1])} [font_size=13]{(power < 0 ? "−" : "+")}{Abs(power):0.0}[/font_size]", p.en.volt < .9) : "")
        + (p.f == 'm' ? Icon(Look.Pod, "⬮", $"{sim.Pods(pl).Count}/{sim.Slots(pl)}") : "") + Icon(Look.Accent, "▲", $"{Ceiling(p.sup)}/{p.cap}", p.sup >= p.cap) + "[/b]" + clock
        + (p.dev ? "   [bgcolor=#7a2a10] DEV [/bgcolor]" : ""));
    }
    bool home = !p.watch && !ses.mis.Watching && sim.Builds(pl, e => e.def.hq && e.prog >= 1).Count > 0;
    favours.Visible = home;
    favours.QueueRedraw();
    idle.Visible = sim.Units(pl, u => u.def.worker && u.q.Count == 0).Count > 0;
    idle.QueueRedraw();
    teams.QueueRedraw();
    goals.Visible = lab == null && !bare && !ses.mis.Watching;
    Say(goals, $"[font_size=15][color=#{Look.Brass2.ToHtml(false)}][b]Objectives[/b][/color][/font_size]\n" + string.Join("\n", ses.objectives.Where(o => !o.bonus).Select(o => o.done
      ? Look.Tint(Look.Accent, "◆ ") + Look.Tint(Look.Dim, $"[s]{o.text}[/s]") : Look.Tint(Look.Brass2, "◇ ") + o.text))
      + (ses.objectives.Exists(o => o.bonus) ? $"\n[font_size=6] [/font_size]\n" + string.Join("\n", ses.objectives.Where(o => o.bonus).Select(o => o.done ? Look.Tint(Look.Accent, "★ ") + Look.Tint(Look.Dim, o.text)
        : o.failed ? Look.Tint(Look.Dim, $"☆ [s]{o.text}[/s]") : Look.Tint(Look.Brass2, "☆ ") + o.text)) : ""));
    About();
  }
  void Chip(float x, float y, float s, string? img, string? glyph, double k, Color c, bool act, Action<InputEventMouseButton> go) => chips.Add((new Rect2(x, y, s, s), img, glyph, k, c, act, go));
  static Color Health(double k) => k > .6 ? new("6fd04a") : k > .3 ? new("e8b13a") : new("e0442e");
  static string H(string t, string more = "") => $"[font_size=20][color=#{Look.Brass2.ToHtml(false)}][b]{t}[/b][/color][/font_size]{more}\n";
  static string St(string t) => "\n" + Look.Tint(Look.Dim, t);
  static string Bad(string t) => "\n" + Look.Tint(Look.Bad, t);
  static string Bar(double k) => Look.Tint(Look.Accent, new string('█', (int)Round(k * 24))) + Look.Tint(new Color(1, 1, 1, .14f), new string('█', 24 - (int)Round(k * 24))) + $" {k * 100:0}%";

  void About() {
    List<Entity> es = Ents();
    chips.Clear();
    Entity? e = es.Count > 0 ? es[0] : null;
    string? act = Active();
    face = es.Count > 1 ? es.Find(x => x.kind != Kind.Node && x.def.id == act) ?? e : e;
    faceId = face == null ? "" : face.kind == Kind.Node && face.t != "post" ? face.t : face.def.id;
    pic.Visible = e != null;
    about.OffsetLeft = e != null ? 160 : 14;
    crowd.QueueRedraw();
    if (e == null) { Say(about, $"\n\n[center][font_size=18][i]{Look.Tint(new Color("8f7f64"), P.watch ? "You are watching. Click a unit to see how it is doing." : Data.Factions[P.f].motto)}[/i][/font_size][/center]"); return; }
    if (e.t == "post") {
      Say(about, H(e.def.n) + (e.own == pl ? "Yours" : e.own >= 0 ? $"Held by {Who(e.own)}" : "Belongs to nobody") + (e.cap is > 0 and < 1 ? "\n" + Bar(e.cap) : "")
        + "\n" + Look.Tint(Look.Text, e.def.d)
        + (e.own == pl ? "" : St($"Keep soldiers next to it for {Post.Take + (e.own >= 0 ? Post.Lose : 0)} s to take it")));
      return;
    }
    if (e.kind == Kind.Node) { Say(about, H("Ore crystals") + $"{Max(0, Round(e.amt))} left"); return; }
    if (es.Count > 1) {
      Say(about, "");
      List<string> t = Types();
      float s = es.Count > 24 ? 31 : 43, w = Max(200, crowd.Size.X);
      int per = Max(1, (int)(w / (s + 4))), i = 0;
      foreach (Entity x in es.OrderBy(x => t.IndexOf(x.def.id)).Take(per * (int)(140 / (s + 4)))) {
        int id = x.id;
        Chip(i % per * (s + 4), i / per * (s + 4), s, x.def.id, null, x.hp / x.hpMax, Health(x.hp / x.hpMax), x.def.id == act, b => {
          if (b.ShiftPressed) Select(sel.Where(k => k != id).ToList());
          else if (b.CtrlPressed && sim.Get(id) is Entity u) Select(sel.Where(k => sim.Get(k)?.def == u.def).ToList()); else Select([id]);
        });
        i++;
      }
      return;
    }
    One(e);
  }
  static float Max(float a, float b) => a > b ? a : b;
  static double Max(double a, double b) => Math.Max(a, b);
  static int Max(int a, int b) => Math.Max(a, b);

  // Everything about one unit or building
  void One(Entity e) {
    Def d = e.def;
    Player? o = e.pl >= 0 ? sim.players[e.pl] : null;
    Player p = P;
    bool mine = e.pl == pl;
    Weapon? w = d.w != null ? e.sieged ? d.siege : d.w[0] : null;
    string x = H(d.n, (d.hq && e.tier > 0 ? "  " + Look.Tint(Look.Accent, Rules.Roman[e.tier]) : "") + (e.sieged ? "  " + Look.Tint(Look.Accent, "siege mode") : ""))
      + Look.Tint(Look.Good, $"[b]{Ceiling(e.hp)} / {e.hpMax}[/b]") + (e.stage > 0 ? "   " + Look.Tint(new Color("7cc6ff"), $"grown {new string('I', e.stage)}") : "") + "\n";
    if (mine && e.Building && e.prog < 1)
      x += (e.uid != null ? $"Growing: {Data.All[e.uid].n}" : "Under construction" + (d.F == 's' && e.crew <= sim.tick - 5 ? Look.Tint(Look.Bad, "  (no Scavenger at work)") : "")) + "\n" + Bar(e.prog);
    else if (mine && e.jobs.Count > 0) {
      x += "\n\n";
      for (int i = 0; i < Min(8, e.jobs.Count); i++) {
        Job j = e.jobs[i];
        int k = i, id = e.id;
        Chip(i * 57, 52, 50, j.u, j.u != null ? null : j.tier > 0 ? "tier" + j.tier : j.up ?? j.ab, j.t / j.T, Look.Accent, false, _ => { Give(new Act { what = Ask.Cancel, ids = [id], n = k }); Sound.Play("click"); });
      }
    } else x += Look.Tint(Look.Text, d.d);
    if (w != null) x += St($"⚔ {(w.n > 1 ? w.n + "×" : "")}{Round(w.dmg * (1 + .1 * (o?.atk ?? 0)))} · ◎ {(w.rg < 1 ? "melee" : Look.Num(w.rg))} · ⛨ {d.ar + (o?.arm ?? 0)}");
    if (mine && d.id == "m_hq") x += St($"Overgrown: {p.land} fields · room for {sim.Slots(pl)} pods · {Floor(p.stats.fed)} ore from the dead");
    if (mine && d.line && e.run != null) x += St($"Line speed +{Round(Min(Grid.Hot, e.run.n * Grid.Warm) * 100)}%{(e.loop != null ? " · running on" : "")}");
    if (mine && p.f != 's' && d.make != null) x += St($"Energy +{p.en.make:0.0} made{(p.f == 'r' ? $", +{p.en.eat:0.0} eaten, −{p.en.need:0.0} used" : "")} · room for {p.en.room}");
    if (d.hold > 0 && mine) x += St($"Inside: {e.inside?.Count ?? 0} of {d.hold}" + (e.inside is { Count: > 0 } l ? " · " + string.Join(", ", l.Select(u => u.def.n)) : ""));
    if (mine && d.id == "r_hq") x += St($"Directive: {(p.mode != "" ? Data.Abilities[p.mode].n.Split(": ")[^1] : "none")}");
    if (mine && d.id == "e_hq") { int n = sim.orbit.Count(q => q.pl == pl); x += St($"In orbit: {(n > 0 ? n + " healing" : "nobody")}"); }
    if (mine && d.w?[0].rg > 2 && !d.air) {
      if (e.Unit && sim.tick - e.shotAt < 60 && e.slope < 0) x += Bad($"Shoots uphill: {Round((1 - High.Up) * 100)}% less damage");
      else if (e.z - Rules.Level > High.Step) x += St($"High ground: +{High.Rg} range against everybody below");
    }
    if (e.guest) x += St($"Helps out for {Ceiling((e.die - sim.tick) / Rules.Tick)} s");
    if (e.shield > sim.tick) x += St("Under a shield from orbit");
    if (e.stun > sim.tick) x += Bad("Switched off");
    if (mine && p.en.volt < .9) x += Bad($"{(p.head == false ? "No core, no mind" : "Power is short")}: works at {Round(p.en.volt * 100)}%");
    if (mine && e.rot > sim.tick - 20) x += Bad("The overgrowth is eating this building!");
    if (e.blind > sim.tick) x += Bad("Blinded: half range");
    Say(about, x);
  }
  void Face(double dt) {
    if (face == null) return;
    int own = face.t == "post" ? face.own : face.pl;
    portrait.Set(faceId, face.id, true);
    portrait.Step(dt, own >= 0 ? view.TeamCol(own) : new Rgb(.21, .27, .35), face.kind == Kind.Node ? null : face, sim, view.alpha, Voice.Talking(faceId));
    pic.QueueRedraw();
  }

  // ---------- painted by hand ----------
  static Rect2 CardCell(int i) => new(i % 5 * (Cell + Gap), i / 5 * (Cell + Gap), Cell, Cell);
  static int CardAt(Vector2 p) { for (int i = 0; i < 15; i++) if (CardCell(i).HasPoint(p)) return i; return -1; }
  void DrawCard(Canvas c) {
    for (int i = 0; i < 15; i++) {
      Rect2 r = CardCell(i);
      if (cards[i] is not Cmd k) { c.Frame(r, new Color(0, 0, 0, .27f), new Color(1, 1, 1, .04f)); continue; }
      bool on = i == cardOver;
      Color shade = k.off && !k.tick ? new Color(.45f, .43f, .42f) : on ? new Color(1.2f, 1.2f, 1.2f) : Colors.White;
      c.DrawRect(r, on ? Look.Button1.Lightened(.1f) : Look.Button1);
      if (k.img != null && Look.Icon(k.img) is Texture2D t) c.DrawTextureRect(t, r, false, shade);
      else if (k.glyph != null) c.DrawTextureRect(Look.Glyph(k.glyph, true), r.Grow(-1), false, k.tick ? new Color(1, 1, 1, .55f) : shade);
      if (k.cd > 0) c.DrawRect(new Rect2(r.Position + new Vector2(0, Cell * (1 - (float)Min(1, k.cd))), new Vector2(Cell, Cell * (float)Min(1, k.cd))), new Color(0, 0, 0, .73f));
      if (k.locked) { // a small lock
        Vector2 q = r.End - new Vector2(16, 13);
        c.DrawArc(q + new Vector2(5.5f, 0), 3.5f, PIf, 2 * PIf, 10, Look.Brass2, 1.6f);
        c.DrawRect(new Rect2(q, 11, 8), Look.Brass2);
      }
      if (k.tick) c.DrawPolyline([r.End - new Vector2(17, 12), r.End - new Vector2(13, 8), r.End - new Vector2(6, 17)], new Color("7fd06a"), 2.2f);
      c.DrawRect(r, k.act ? Look.Accent : on ? Look.Brass2 : Look.Brass, false, k.act ? 2 : 1);
      c.Write(caps[i], r.Position + new Vector2(4, 13), 12, Look.Brass2, null, HorizontalAlignment.Left, true);
    }
  }
  const float PIf = (float)PI;
  void DrawFavours(Canvas c) {
    int i = 0;
    foreach (Ability A in Data.Specials(P.f)) {
      Rect2 r = new(i * 53, 0, 48, 46);
      double left = Max(0, P.Ready(A.id) - sim.tick) / Rules.Tick;
      bool shut = P.tier < A.tier, on = i == favourOver;
      c.DrawRect(r, on ? Look.Button1.Lightened(.12f) : Look.Button1);
      c.DrawTextureRect(Look.Glyph(A.id, true), r.Grow(-1), false, shut ? new Color(.5f, .5f, .5f, .6f) : left > 0 ? new Color(.8f, .8f, .8f, .8f) : Colors.White);
      if (!shut && left > 0) { float h = 46 * (float)Min(1, left / A.cd); c.DrawRect(new Rect2(r.Position + new Vector2(0, 46 - h), 48, h), new Color(0, 0, 0, .7f)); }
      if (shut || left > 0) c.Write(shut ? Rules.Roman[A.tier] : $"{Ceiling(left)}", r.End - new Vector2(4, 4), 12, Look.Brass2, null, HorizontalAlignment.Right, true);
      c.DrawRect(r, mode?.ab == A.id || (!shut && left == 0) ? Look.Accent : Look.Brass, false, mode?.ab == A.id ? 2 : 1);
      c.Write("JK"[i].ToString(), r.Position + new Vector2(4, 12), 12, Look.Brass2, null, HorizontalAlignment.Left, true);
      i++;
    }
  }
  void DrawIdle(Canvas c) {
    Rect2 r = new(Vector2.Zero, c.Size);
    c.DrawRect(r, Look.Dark);
    if (Look.Icon(Data.Factions[P.f].worker) is Texture2D t) c.DrawTextureRect(t, new Rect2(2, 0, 46, 46), false);
    c.DrawRect(r, Look.Accent, false, 1);
    c.Write(sim.Units(pl, u => u.def.worker && u.q.Count == 0).Count.ToString(), r.End - new Vector2(4, 4), 15, Look.Ink, null, HorizontalAlignment.Right, true);
  }
  void DrawTeams(Canvas c) {
    float x = 0;
    foreach (int n in groups.Keys.Order()) {
      int k = groups[n].Count(i => sim.Get(i) != null);
      if (k == 0) continue;
      c.Frame(new Rect2(x, 0, 44, 25), new Color(Look.Dark, .85f), Look.Brass);
      c.Write(n.ToString(), new(x + 6, 17), 12, Look.Brass2);
      c.Write(k.ToString(), new(x + 38, 17), 13, Look.Ink, null, HorizontalAlignment.Right);
      x += 48;
    }
  }
  void DrawCrowd(Canvas c) {
    for (int i = 0; i < chips.Count; i++) {
      var (r, img, glyph, k, col, act, _) = chips[i];
      c.DrawRect(r, Colors.Black);
      if (img != null && Look.Icon(img) is Texture2D t) c.DrawTextureRect(t, r, false);
      else if (glyph != null) c.DrawTextureRect(Look.Glyph(glyph, true), r.Grow(-1), false);
      c.DrawRect(new Rect2(r.Position.X, r.End.Y - 5, r.Size.X * (float)Clamp(k, 0, 1), 5), col);
      c.DrawRect(r, act || i == crowdOver ? Look.Brass2 : new Color("4a3a24"), false, 1);
    }
  }
}
