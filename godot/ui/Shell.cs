using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;
using static System.Math;

namespace Cinderfront;

/// <summary>
/// Everything around a match: starting and ending it, the main loop, story dialogue. The pages of the menu are in Shell.Menu.cs,
/// Shell.Arena.cs, Shell.Tests.cs and Codex.cs.
/// </summary>
public sealed partial class Shell : Node {
  public View view = null!;
  public Hud? hud;
  public Session? ses;
  public Mission? mis;
  public bool Paused { get; private set; }
  /// <summary>Moving the camera at the edge of the screen; endless money; game speed; the player's faction.</summary>
  public bool edge = !Main.Mobile && Settings.Get("edge", true), dev = Settings.Get("dev", false);
  public double speed = 1;
  /// <summary>In the arena, on top of that.</summary>
  public double haste = 1;
  /// <summary>Somebody has stopped the clock of the arena.</summary>
  public bool halted;
  public char fac = 's';
  string level = Settings.Get("level", "normal");
  bool demo;
  double acc, endT, was;
  double? bookmark;
  /// <summary>A match against a friend goes on behind the menu.</summary>
  bool Still => Paused && (mis is not Duel || endT > End);
  const double End = 2.2;
  readonly CanvasLayer over = new() { Layer = 1 }, top = new() { Layer = 5 };
  readonly ColorRect fade = new() { Color = new Color("070504"), MouseFilter = Control.MouseFilterEnum.Ignore }, vignette = new() { MouseFilter = Control.MouseFilterEnum.Ignore };
  readonly Label meter = Look.Label("", 13, Look.Brass2, Look.Bold);

  public override void _Ready() {
    GetTree().QuitOnGoBack = false;
    Window w = GetWindow();
    w.MinSize = new(1024, 640);
    w.SizeChanged += Scale;
    Scale();
    Window.ModeEnum mode = Settings.Get("fullscreen", true) ? Window.ModeEnum.Fullscreen : Window.ModeEnum.Windowed;
    if (!Lab.On) w.Mode = mode;
    view = new View { gfx = Settings.Graphics(), shakeK = Settings.Get("shake", 1.0) };
    AddChild(view);
    AddChild(over);
    AddChild(top);
    Sound.Start(this);
    Voice.Start(this);
    vignette.Material = new ShaderMaterial { Shader = new Shader { Code = "shader_type canvas_item;\nvoid fragment(){float d=length((UV-vec2(.5,.45))*vec2(1.1,1.2));COLOR=vec4(0.,0.,0.,smoothstep(.42,.85,d)*.6);}" } };
    vignette.SetAnchorsPreset(Control.LayoutPreset.FullRect);
    over.AddChild(vignette);
    BuildMenu();
    fade.SetAnchorsPreset(Control.LayoutPreset.FullRect);
    top.AddChild(fade);
    meter.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.CenterTop);
    meter.Visible = Engine.GetWriteMoviePath() == "" && Settings.Get("meter", false);
    top.AddChild(meter);
    BuildTalk();
    patient.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.CenterTop, Control.LayoutPresetMode.Minsize, 90);
    patient.GrowHorizontal = Control.GrowDirection.Both;
    patient.AddThemeConstantOverride("outline_size", 6);
    patient.AddThemeColorOverride("font_outline_color", Colors.Black);
    top.AddChild(patient);
    Settings.Remember();
    view.onCrash = (x, y, flesh) => Local(flesh ? "thud" : "crash", x, y, 1, 1);
    view.onWork = (what, x, y) => Local(what, x, y, .8, 1);
    view.onMove = Local;
    view.onLightning = Sound.Thunder;
    void Local(string what, double x, double y, double gain, double pitch) {
      var (v, p) = Heard.At(view, x, y);
      Sound.Play(what, v, p, gain * FieldLevel, pitch);
    }
    Rate();
    Demo();
    Home();
    Music.Play('x');
    Reveal();
  }
  /// <summary>The battle behind the menu is only a picture: nobody wants to hear guns while choosing something.</summary>
  double FieldLevel => demo ? 0 : 1;
  // Panels keep their size in relation to the screen, also on very large ones
  void Scale() {
    Window w = GetWindow();
    if (Main.Mobile) { // by the size of a finger, not of the screen
      double dpi = Lab.On ? w.Size.Y / 2.6 : DisplayServer.ScreenGetDpi();
      w.ContentScaleFactor = (float)Clamp(Min(dpi / 160 * .92, w.Size.X / 940.0), .8, 5);
      return;
    }
    w.ContentScaleFactor = (float)Clamp(Min(w.Size.Y / 900.0, w.Size.X / 1500.0), .8, 3);
  }
  // Never more pictures than the screen can show. Waiting for the screen looks best, but a machine that needs a little longer than one turn of
  // it would drop to half the pictures, so weak ones do not wait
  void Rate() {
    int cap = Settings.Get("rate", 0), hz = (int)Round(DisplayServer.ScreenGetRefreshRate());
    string sync = Settings.Get("sync", "auto");
    Engine.MaxFps = cap > 0 ? cap : hz > 0 ? hz : 60;
    DisplayServer.WindowSetVsyncMode(sync == "on" || (sync == "auto" && (Main.Mobile || !Settings.Weak)) ? DisplayServer.VSyncMode.Enabled : DisplayServer.VSyncMode.Disabled);
  }
  void Reveal() { Tween t = CreateTween(); t.TweenProperty(fade, "color:a", 0f, .5); }
  void Hide(Action then) {
    fade.MouseFilter = Control.MouseFilterEnum.Stop;
    Tween t = CreateTween();
    t.TweenProperty(fade, "color:a", 1f, .4);
    t.TweenCallback(Callable.From(() => { fade.MouseFilter = Control.MouseFilterEnum.Ignore; then(); Reveal(); }));
  }
  public override void _Notification(int what) {
    if (what == NotificationWMGoBackRequest) { // the back button of the phone
      if (film != null) EndFilm();
      else if (!menu.Visible) Pause(true);
      else if (back != null) { Sound.Play("click"); back(); }
      else if (hud == null) GetTree().Quit();
      return;
    }
    if (what == NotificationApplicationFocusOut && hud != null && ses?.result == null && mis is not Duel && !OS.HasFeature("editor") && !Lab.On) Pause(true);
  }

  // ---------- match ----------
  // A battle between three computers runs behind the menu
  sealed class Battle : Mission {
    static readonly (string id, int n)[][] armies = [
      [("s_gun", 9), ("s_tank", 2), ("s_burn", 3), ("s_walk", 2), ("s_catch", 3)], [("m_claw", 18), ("m_acid", 6), ("m_brute", 3), ("m_vat", 1), ("m_deep", 1)],
      [("r_auto", 9), ("r_tri", 4), ("r_thresh", 2), ("r_harb", 1)],
    ];
    static readonly (double x, double y)[] camps = [(39, 60), (62, 60), (51, 41)];
    public override bool Free => true;
    public Battle() { map = Maps.Skirmish["cauldron"].o; players = [new() { faction = "s" }, new() { faction = "m" }, new() { faction = "r" }]; }
    static void Fill(Sim s, int p, double share, double wide) {
      foreach (var (id, n) in armies[p]) for (int i = 0; i < Ceiling(n * share); i++) s.Spawn(id, p, camps[p].x + (Tone.R() - .5) * wide, camps[p].y + (Tone.R() - .5) * wide);
    }
    public override void Setup(Session g) {
      Sim s = g.sim;
      for (int x = 54; x < 74; x++) for (int y = 52; y < 72; y++)
        if (s.map.cliff[y * s.N + x] == 0 && Core.M.Hyp(x - 63, y - 62) < 9 + Sin(x) * 2) s.creep[y * s.N + x] = 2;
      for (int p = 0; p < 3; p++) Fill(s, p, 1, 7);
    }
    public override void Tick(Session g) {
      Sim s = g.sim;
      if (s.tick % 100 != 5) return;
      s.players[2].res[1] = 200;
      for (int p = 0; p < 3; p++) {
        List<Entity> us = s.Units(p, u => !u.sieged), foes = s.Units((p + 1 + s.tick / 100 % 2) % 3);
        if (foes.Count > 0 && us.Count > 0) s.Command(us, Do.Attackmove, foes[0].x, foes[0].y);
        if (us.Count < 9) Fill(s, p, .7, 6);
      }
    }
  }
  void Demo() {
    hud?.QueueFree();
    hud = null;
    demo = true;
    mis = null;
    ses = new Session(new Battle(), 3);
    view.reveal = true;
    view.Show(ses.sim, 0);
    (view.lookX, view.lookZ, view.zoom, view.zoomT) = (50, 54, 27, 27);
    Look.Set('s');
  }

  public void Start(Mission m) => Hide(() => {
    if (m is Duel && room == null) { Home(); return; } // left while the curtain was falling
    Close();
    hud?.QueueFree();
    mis = m;
    fac = m.f;
    demo = false;
    Paused = false;
    bookmark = null;
    Voice.Hush();
    Voice.Load(fac);
    Look.Set(fac);
    lines.Clear();
    talking = null;
    if (asked != null) CloseQuestion();
    talkBox.Visible = false;
    Tape? old = (m as Arena)?.tape;
    uint seed = m is Duel d ? d.deal.Seed : old?.seed ?? (uint)Time.GetTicksUsec();
    ses = new Session(m, seed, level, Say, t => { Sound.Play("objective"); hud?.Toast("Objective complete: " + t.Split(" (")[0]); }) { play = old };
    ses.sim.tape = old == null ? NewTape(m, seed) : null;
    Develop();
    if (m is Duel) { room!.Begin(ses); (speed, stood) = (1, 0); prepare?.Invoke(ses); }
    int me = (m as Arena)?.Guest ?? (m as Duel)?.me ?? 0; // in the arena the player only watches
    view.reveal = m.Watching || m.Testing;
    haste = 1;
    halted = false;
    view.Show(ses.sim, me, m is Duel);
    hud = new Hud(this, view, ses, me);
    over.AddChild(hud);
    var (x, y) = m is Arena a ? a.focus : m.Testing ? (44, 44) : ses.sim.Builds(me, b => b.def.hq) is [Entity b, ..] ? (b.x, b.y) : ses.sim.Units(0) is [Entity u, ..] ? (u.x, u.y) : (ses.sim.N / 2.0, ses.sim.N / 2.0);
    (view.lookX, view.lookZ) = (x, y + 2);
    view.zoomT = Clamp(Settings.Get("zoom", Hud.First), Hud.Closest, Hud.Farthest);
    view.zoom = view.zoomT * 1.3;
    hud.Refresh();
    Music.Play(fac);
    Sound.Country(ses.sim.map.theme);
    acc = endT = 0;
    if (m.Watching) hud.Toast("The camera follows the fight. " + (Main.Mobile ? "Drag to look around, two fingers to zoom, tap twice to follow again." : "Space: let it follow again. P: pause. + and −: speed. M: map. H: panels."));
  });
  /// <summary>Developer mode only ever helps the person in front of the screen, and it can be switched in the middle of a match.</summary>
  void Develop() { if (ses != null && !demo && mis is { Watching: false, Testing: false } and not Duel) {
    ses.sim.players[0].dev = dev;
    if (dev) ses.sim.tape = null; // such a match cannot be played again from the commands alone
  } }

  public void Pause(bool on) {
    if (hud == null || ses!.result != null || Paused == on) return;
    Paused = on;
    if (!on) {
      Close();
      if (bookmark is double at) Voice.Resume(at);
      bookmark = null;
      return;
    }
    if (Still) bookmark = Voice.Bookmark;
    if (!Lab.On) Settings.Set("zoom", view.zoomT);
    Look.Set(fac);
    PauseMenu();
  }
  void Quit(Action then) => Hide(() => {
    Mission m = mis!;
    Paused = false;
    talkBox.Visible = false;
    Demo();
    haste = 1;
    halted = false;
    Music.Play('x');
    Sound.Country(null);
    if (was > 0) { speed = was; was = 0; } // the proving ground has a clock of its own
    then();
  });

  // ---------- the loop ----------
  public override void _Process(double real) {
    double dt = Min(.1, real);
    (Sound.gust, Sound.shower) = (view.weather.wind, view.weather.rain);
    Sound.Step(dt, Still || halted, view.zoom);
    NetStep();
    if (ses == null) return;
    if (!Still) {
      if (!halted) acc = Min(acc + dt * speed * haste * (Wire?.Rate(Clock, Max(0, room!.link.Ping) / 2) ?? 1), Rules.Dt * 5);
      while (acc >= Rules.Dt) {
        if (mis is Duel && !Turn(dt)) { acc = Rules.Dt; break; } // the other one is not that far yet
        acc -= Rules.Dt;
        if (Wire is Net.Lockstep l) l.Step(); else ses.Step();
        foreach (Ev e in ses.sim.events) {
          view.Event(e);
          hud?.Event(e);
          if (FieldLevel > 0) Heard.Event(e, ses.sim, view, FieldLevel, hud?.pl ?? -1);
          if (!demo && e.t is "shot" or "ray" or "sunfall" or "rod" or "dawn" or "unite") Music.Battle(e, view);
        }
        ses.sim.events.Clear();
      }
      if (hud != null) {
        ulong a = Time.GetTicksUsec();
        hud.Frame(dt);
        view.hudTook += ((Time.GetTicksUsec() - a) / 1000.0 - view.hudTook) * .05;
        TalkStep(dt);
        AskStep();
      } else {
        view.lookX = 49 + Sin(view.time / 9) * 4;
        view.lookZ = 53 + Cos(view.time / 12) * 3;
      }
      if (ses.result != null && !demo && (endT += dt) > End) {
        Paused = true;
        Music.Finish(ses.result, mis!.Watching);
        Finish();
      }
    }
    codex?.Frame(dt);
    ulong b = Time.GetTicksUsec();
    view.Frame(Still || halted ? 0 : dt, acc / Rules.Dt, Still ? 0 : dt);
    view.took += ((Time.GetTicksUsec() - b) / 1000.0 - view.took) * .05;
    view.Pace(real);
    if (meter.Visible) {
      Vector2I size = GetWindow().Size;
      double k = view.gfx.Scale;
      meter.Text = $"{Engine.GetFramesPerSecond()} fps · {size.X * k:0} × {size.Y * k:0}";
    }
  }

  // ---------- story dialogue ----------
  sealed class Line {
    public string who = "", icon = "", text = "";
    public double t, end, speed = 38;
    public bool recorded;
  }
  readonly Queue<Line> lines = new();
  Line? talking;
  readonly PanelContainer talkBox = new() { Visible = false };
  readonly Label talkWho = Look.Label("", 15, null, Look.Head);
  readonly RichTextLabel talkText = Look.Rich("", 15, 330);
  readonly Portrait talkFace = new(176);
  /// <summary>Somebody in the story is speaking: the units keep quiet.</summary>
  public bool Talking => talking != null || asked != null;
  void BuildTalk() {
    talkBox.Theme = Look.Theme;
    talkBox.SetAnchorsPreset(Control.LayoutPreset.BottomLeft);
    talkBox.GrowVertical = Control.GrowDirection.Begin;
    (talkBox.OffsetLeft, talkBox.OffsetBottom, talkBox.OffsetTop) = (12, -232, -330);
    HBoxContainer h = talkBox.Add(new HBoxContainer().Gap(12));
    AddChild(talkFace);
    h.Add(new TextureRect { Texture = talkFace.GetTexture(), ExpandMode = TextureRect.ExpandModeEnum.IgnoreSize, CustomMinimumSize = new(88, 88), SizeFlagsVertical = Control.SizeFlags.ShrinkBegin });
    VBoxContainer v = h.Add(new VBoxContainer());
    v.Add(talkWho);
    talkText.CustomMinimumSize = new(330, 62);
    v.Add(talkText);
    v.Add(answers);
    talkBox.GuiInput += e => { if (e is InputEventMouseButton { Pressed: true }) NextLine(); };
    over.AddChild(talkBox);
  }
  // ---------- questions ----------
  readonly VBoxContainer answers = new VBoxContainer { Visible = false }.Gap(6);
  readonly ProgressBar patience = new() { ShowPercentage = false, CustomMinimumSize = new(0, 5), MaxValue = 1, MouseFilter = Control.MouseFilterEnum.Ignore };
  Question? asked;
  // Shows what is being asked as soon as everybody has finished speaking. The clock of the question stands still until then
  void AskStep() {
    Question? q = ses!.question;
    if (q == null) { if (asked != null) CloseQuestion(); return; }
    if (asked != q && (talking != null || lines.Count > 0)) { q.until = ses.time + Session.Think; return; }
    if (asked != q) {
      asked = q;
      ShowLine(q.who, q.icon, q.text);
      talkText.VisibleCharacters = -1;
      Look.Clear(answers);
      for (int i = 0; i < q.answers.Length; i++) {
        int n = i;
        Button b = answers.Add(Look.Btn($"{i + 1}   {q.answers[i]}", () => { ses!.Answer(n); CloseQuestion(); }, "Small"));
        b.Alignment = HorizontalAlignment.Left;
      }
      answers.AddChild(patience.GetParent() == null ? patience : new Control());
      answers.Visible = true;
      Sound.Play("objective");
    }
    patience.Value = (q.until - ses.time) / Session.Think;
    talkFace.Step(GetProcessDeltaTime(), Rgb.Hex(Data.Factions[q.icon[0]].color), talking: Voice.Talking("story"));
  }
  /// <summary>1 or 2 on the keyboard answers as well. Returns false if nobody is asking.</summary>
  public bool AnswerKey(int n) {
    if (asked == null || n < 1 || n > asked.answers.Length) return false;
    Sound.Play("click");
    ses!.Answer(n - 1);
    CloseQuestion();
    return true;
  }
  void CloseQuestion() {
    asked = null;
    answers.RemoveChild(patience);
    answers.Visible = false;
    Voice.Hush();
    if (talking == null) NextLine();
    talkBox.ResetSize();
  }
  void Say(string who, string icon, string text) {
    lines.Enqueue(new Line { who = who, icon = icon, text = text });
    if (!Voice.Speaking) Voice.Hush(); // units fall silent, but whoever tells the story may finish
    if (talking == null && asked == null) NextLine(); // a question stays open until it is answered
  }
  void NextLine() {
    Voice.Hush();
    talking = lines.Count > 0 ? lines.Dequeue() : null;
    talkBox.Visible = talking != null;
    if (talking is not Line t) return;
    double spoken = ShowLine(t.who, t.icon, t.text);
    t.recorded = spoken > 0;
    t.end = spoken > 0 ? spoken + .7 : t.text.Length / 38.0 + 3.2 + t.text.Length / 45.0;
    t.speed = spoken > 0 ? Max(38, t.text.Length / spoken * 1.15) : 38;
  }
  // Returns how many seconds are spoken
  double ShowLine(string who, string icon, string text) {
    talkWho.Text = who;
    talkWho.AddThemeColorOverride("font_color", Look.Brass2);
    talkText.Text = text;
    talkText.VisibleCharacters = 0;
    talkFace.Set(icon, 0, true);
    Sound.Play("radio");
    talkBox.Visible = true;
    talkBox.ResetSize();
    talkBox.MoveToFront();
    return Voice.Story(text);
  }
  void TalkStep(double dt) {
    if (talking is not Line t) return;
    t.t += dt;
    talkText.VisibleCharacters = t.t * t.speed >= t.text.Length ? -1 : (int)(t.t * t.speed);
    double mouth = t.recorded ? Voice.Talking("story") : t.t * 38 < t.text.Length ? .5 + .4 * Sin(t.t * 29) : 0;
    talkFace.Step(dt, Rgb.Hex(Data.Factions[t.icon[0]].color), talking: mouth);
    if (t.t > t.end) NextLine();
  }
}
