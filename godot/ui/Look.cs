using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.RegularExpressions;
using Cinderfront.Core;
using Godot;

namespace Cinderfront;

/// <summary>Riveted iron, oxidised brass, one accent per faction: fonts, colours and the building blocks of menus and panels.</summary>
public static class Look {
  public static readonly Color Ink = new("e9dcc4"), Dim = new("a3937a"), Text = new("cfc1a8"), Bad = new("ff9a80"), Good = new("8fe06a"), Dark = new("0d0a08");
  public static Color Accent, Iron, Brass, Brass2, Button1, Button2;
  /// <summary>Letters of a system font; every Windows has them, elsewhere a similar one is found.</summary>
  public static readonly Font Body = Face(400, "Segoe UI", "Noto Sans", "sans-serif"), Bold = Face(600, "Segoe UI Semibold", "Segoe UI", "Noto Sans", "sans-serif"),
    Head = Face(600, "Rockwell", "Roboto Slab", "Bookman Old Style", "Georgia", "serif"), HeadItalic = Slanted();
  static SystemFont Face(int weight, params string[] names) => new() { FontNames = names, FontWeight = weight, Antialiasing = TextServer.FontAntialiasing.Gray };
  static SystemFont Slanted() { SystemFont f = Face(400, "Rockwell", "Georgia", "serif"); f.FontItalic = true; return f; }
  public static readonly Theme Theme = new();
  static readonly StyleBoxFlat panel = Box(2), plain = Box(1), main = Box(1), hover = Box(1), off = Box(1), field = Box(1), small = Box(1), smallHover = Box(1), pressed = Box(1);
  public static StyleBoxFlat Panel => panel;
  static StyleBoxFlat Box(int border) { StyleBoxFlat b = new(); b.SetBorderWidthAll(border); return b; }

  static Look() {
    foreach (StyleBoxFlat b in new[] { plain, main, hover, off }) { b.BorderWidthLeft = 5; b.ContentMarginLeft = 20; b.ContentMarginRight = 20; b.ContentMarginTop = b.ContentMarginBottom = 10; }
    foreach (StyleBoxFlat b in new[] { field, small, smallHover, pressed }) { b.ContentMarginLeft = b.ContentMarginRight = 10; b.ContentMarginTop = b.ContentMarginBottom = 6; }
    panel.ShadowSize = 8;
    panel.ShadowColor = new Color(0, 0, 0, .5f);
    panel.SetContentMarginAll(12);
    StyleBoxEmpty none = new();
    Theme.DefaultFont = Body;
    Theme.DefaultFontSize = 15;
    void Btn(string type, StyleBox n, StyleBox h, Font f, int size) {
      if (type is not ("Button" or "OptionButton")) Theme.SetTypeVariation(type, "Button");
      Theme.SetStylebox("normal", type, n);
      Theme.SetStylebox("hover", type, h);
      Theme.SetStylebox("pressed", type, h);
      Theme.SetStylebox("hover_pressed", type, h);
      Theme.SetStylebox("disabled", type, off);
      Theme.SetStylebox("focus", type, none);
      Theme.SetFont("font", type, f);
      Theme.SetFontSize("font_size", type, size);
      foreach (string c in new[] { "font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color" }) Theme.SetColor(c, type, Ink);
      Theme.SetColor("font_disabled_color", type, Ink with { A = .4f });
    }
    Btn("Button", plain, hover, Head, 18);
    Btn("Main", main, hover, Head, 18);
    Btn("Small", small, smallHover, Bold, 14);
    Btn("On", pressed, pressed, Bold, 14);
    Btn("Flat", none, none, Bold, 14);
    Theme.SetStylebox("disabled", "Small", small);
    Theme.SetStylebox("disabled", "Flat", none);
    Btn("OptionButton", field, field, Body, 15);
    foreach (string s in new[] { "normal", "focus", "read_only" }) Theme.SetStylebox(s, "LineEdit", field);
    foreach (string c in new[] { "font_color", "font_uneditable_color", "caret_color" }) Theme.SetColor(c, "LineEdit", Ink);
    Theme.SetStylebox("panel", "PanelContainer", panel);
    Theme.SetStylebox("panel", "PopupMenu", field);
    Theme.SetStylebox("hover", "PopupMenu", pressed);
    Theme.SetColor("font_color", "PopupMenu", Ink);
    Theme.SetColor("font_color", "Label", Ink);
    Theme.SetColor("default_color", "RichTextLabel", Ink);
    foreach (var (k, f) in new[] { ("normal_font", Body), ("bold_font", Bold), ("italics_font", HeadItalic) }) Theme.SetFont(k, "RichTextLabel", f);
    Set('s');
  }
  /// <summary>Paints everything in the colours of a faction.</summary>
  public static void Set(char f) {
    (Accent, Iron, Brass, Brass2, Button1, Button2) = f switch {
      'm' => (new Color("9fd63a"), new Color("14130f"), new Color("6d6a35"), new Color("bcc26a"), new Color("2c2320"), new Color("3a4a16")),
      'r' => (new Color("ff4a36"), new Color("101114"), new Color("6b3a34"), new Color("e0a79c"), new Color("212329"), new Color("5a1c16")),
      'e' => (new Color("6cc3ff"), new Color("10151d"), new Color("8a7a4c"), new Color("e6d6a4"), new Color("1f2835"), new Color("1f4a6a")),
      _ => (new Color("e8862e"), new Color("17130f"), new Color("8f6a35"), new Color("d9ad62"), new Color("2a2017"), new Color("5a3413")),
    };
    panel.BgColor = Iron;
    plain.BgColor = off.BgColor = Button1;
    main.BgColor = Button2;
    hover.BgColor = Button2.Lightened(.08f);
    field.BgColor = Iron.Lightened(.03f);
    small.BgColor = Button1;
    smallHover.BgColor = Button1.Lightened(.1f);
    pressed.BgColor = Button1.Lightened(.06f);
    foreach (StyleBoxFlat b in new[] { panel, plain, off, field, small }) b.BorderColor = Brass;
    main.BorderColor = hover.BorderColor = pressed.BorderColor = Accent;
    smallHover.BorderColor = Brass2;
  }

  // ---------- text ----------
  /// <summary>The few tags that appear in texts, for a RichTextLabel.</summary>
  public static string Bb(string html) => Regex.Replace(html.Replace("<br>", "\n").Replace("<b>", $"[color=#{Brass2.ToHtml(false)}][b]").Replace("</b>", "[/b][/color]")
    .Replace("<strong>", "[b]").Replace("</strong>", "[/b]").Replace("<small>", $"[color=#{Dim.ToHtml(false)}]").Replace("</small>", "[/color]")
    .Replace("<em>", $"[color=#{Bad.ToHtml(false)}]").Replace("</em>", "[/color]").Replace("<s>", "[s]").Replace("</s>", "[/s]"), "</?p>", "");
  public static string Tint(Color c, string t) => $"[color=#{c.ToHtml()}]{t}[/color]";
  public static readonly Color Ore = new("7fd8ea"), Gas = new("a77bff"), Pow = new("ffc23a"), Pod = new("a8ff3a");
  public static string Cost(double[] c, char f) => Tint(Ore, "◆") + $" {c[0]:0}" + (c[1] > 0 ? "   " + Tint(f == 'r' ? Pow : Gas, f == 'r' ? "▮" : "●") + $" {c[1]:0}" : "");
  public static string Num(double v) => Math.Round(v, 2).ToString("0.##", System.Globalization.CultureInfo.InvariantCulture);
  static readonly Dictionary<string, string> against = new() { ["light"] = "light", ["armored"] = "armoured", ["building"] = "buildings", ["massive"] = "massive", ["mech"] = "machines" };
  /// <summary>What a weapon does, in one line.</summary>
  public static string Gun(Weapon w) => (w.n > 1 ? w.n + " × " : "") + (w.sweep > 0 ? $"{Num(w.dmg / w.cd)} damage/s" : $"{Num(w.dmg)} damage") + string.Concat((w.bonus ?? []).Select(b => $" (+{Num(b.Value)} vs {against[b.Key]})"))
    + $" · range {(w.rg < 1 ? "melee" : Num(w.rg))} · " + (w.ground && w.air ? "ground & air" : w.ground ? "ground only" : "air only") + (w.push > 0 ? " · throws back" : "")
    + (w.blind > 0 ? $" · blinds for {Num(w.blind)} s" : "") + (w.heat > 0 ? " · heats up" : "") + (w.charge > 0 ? $" · charges for {Num(w.charge)} s" : "");
  public static string Arms(Def d) => Gun(d.w![0]) + (d.guns != null ? $"<br>{d.guns.Length} more guns, each finds its own targets" : "");
  /// <summary>Where an ability is learned.</summary>
  public static string At(Lesson l) => $"Researched in the {Data.All[l.at].n}{(l.tier > 1 ? $", tier {Rules.Roman[l.tier]}" : "")}";
  public static string Clock(double t) => $"{(int)(t / 60)}:{(int)(t % 60):00}";

  // ---------- pictures ----------
  static Dictionary<string, string[]> signs = [];
  static readonly Dictionary<string, Texture2D> glyphs = [], icons = [];
  public static Dictionary<string, string> Lore = [];
  public static void Load(Func<string, string> read) {
    signs = JsonSerializer.Deserialize<Dictionary<string, string[]>>(read("glyphs"))!;
    Lore = JsonSerializer.Deserialize<Dictionary<string, string>>(read("lore"))!;
  }
  // Signs of commands: light, middle and dark of every tone
  static readonly Dictionary<string, (string a, string b, string c)> tones = new() {
    ["fire"] = ("#ffe0a0", "#e8591c", "#8a2410"), ["steel"] = ("#eef3f7", "#7f8d9c", "#39434f"), ["life"] = ("#dcff9e", "#55a52c", "#235a1c"), ["bile"] = ("#f0ff8a", "#8fb320", "#47600f"),
    ["blood"] = ("#ffb9a6", "#cf3326", "#6e1414"), ["volt"] = ("#dcf3ff", "#3f93e0", "#173f78"), ["violet"] = ("#f0d8ff", "#8e50de", "#3f1f78"), ["gold"] = ("#ffeeb8", "#cf9138", "#6b4214"),
  };
  /// <summary>
  /// The sign of a command, in its own colours. data/glyphs.json holds a tone and then layers from back to front, drawn on a 24 grid: a letter, perhaps
  /// @x,y,angle,size, and a path. f body, d darker part, l light, k hole, s thick line, t thin line, x crossed out. tile: with a glow behind it, for buttons.
  /// </summary>
  public static Texture2D Glyph(string k, bool tile = false) {
    string key = tile ? k + "#" : k;
    if (glyphs.TryGetValue(key, out Texture2D? t)) return t;
    string[] l = signs.GetValueOrDefault(k, ["gold", "f M6 6h12v12H6z"]);
    var (a, b, c) = tones[l[0]];
    string shade = "", body = "";
    foreach (string q in l.Skip(1)) {
      int cut = q.IndexOf(' ');
      string path = q[(cut + 1)..], turn = "";
      if (cut > 1) { string[] n = q[2..cut].Split(','); turn = $" transform=\"translate({n[0]} {n[1]}) rotate({n[2]}) scale({n[3]})\""; }
      bool line = q[0] is 's' or 't' or 'x';
      if (q[0] != 'k') shade += $"<g{turn}><path d=\"{path}\" fill=\"{(line ? "none" : "#000")}\" stroke=\"#000\" stroke-width=\"{q[0] switch { 's' or 'x' => "4", 't' => "2.8", _ => "1.8" }}\"/></g>";
      string how = q[0] switch {
        'f' => $"fill=\"url(#a)\" stroke=\"{c}\" stroke-width=\".5\"", 'd' => $"fill=\"url(#b)\" stroke=\"{c}\" stroke-width=\".5\"", 'l' => $"fill=\"{a}\"", 'k' => "fill=\"#140e0a\"",
        's' => "fill=\"none\" stroke=\"url(#a)\" stroke-width=\"2.1\"", 't' => $"fill=\"none\" stroke=\"{a}\" stroke-width=\"1.2\"", _ => "fill=\"none\" stroke=\"#ff5a3c\" stroke-width=\"2.4\"",
      };
      body += $"<g{turn}><path d=\"{path}\" {how}/></g>";
    }
    string Ramp(string id, string from, string to) =>
      $"<linearGradient id=\"{id}\" gradientUnits=\"userSpaceOnUse\" x1=\"0\" y1=\"1\" x2=\"0\" y2=\"23\"><stop offset=\"0\" stop-color=\"{from}\"/><stop offset=\"1\" stop-color=\"{to}\"/></linearGradient>";
    string glow = tile ? "<rect x=\"-5\" y=\"-5\" width=\"34\" height=\"34\" fill=\"url(#g)\"/>" : "", box = tile ? "-5 -5 34 34" : "0 0 24 24";
    Image i = new();
    i.LoadSvgFromString($"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"{box}\" width=\"{(tile ? 136 : 96)}\" height=\"{(tile ? 136 : 96)}\"><defs>{Ramp("a", a, b)}{Ramp("b", b, c)}"
      + $"<radialGradient id=\"g\" gradientUnits=\"userSpaceOnUse\" cx=\"12\" cy=\"12\" r=\"19\"><stop offset=\"0\" stop-color=\"{b}\" stop-opacity=\".42\"/><stop offset=\"1\" stop-color=\"{c}\" stop-opacity=\"0\"/></radialGradient></defs>"
      + $"{glow}<g stroke-linecap=\"round\" stroke-linejoin=\"round\"><g opacity=\".6\" transform=\"translate(0 .5)\">{shade}</g>{body}</g></svg>", 1);
    i.GenerateMipmaps();
    return glyphs[key] = ImageTexture.CreateFromImage(i);
  }
  /// <summary>The face of a unit or the picture of a building.</summary>
  public static Texture2D? Icon(string id) {
    id = Model.Look(id);
    if (icons.TryGetValue(id, out Texture2D? t)) return t;
    string p = $"res://assets/icons/{id}.png";
    return ResourceLoader.Exists(p) ? icons[id] = ResourceLoader.Load<Texture2D>(p) : null;
  }

  // ---------- building blocks ----------
  public static Label Label(string t, int size = 15, Color? c = null, Font? f = null) {
    Label l = new() { Text = t };
    l.AddThemeFontSizeOverride("font_size", size);
    if (c is Color k) l.AddThemeColorOverride("font_color", k);
    if (f != null) l.AddThemeFontOverride("font", f);
    return l;
  }
  /// <summary>Text with tags that breaks into lines and grows as high as it needs to.</summary>
  public static RichTextLabel Rich(string html, int size = 15, float width = 0, Color? c = null) {
    RichTextLabel r = new() { BbcodeEnabled = true, FitContent = true, ScrollActive = false, AutowrapMode = TextServer.AutowrapMode.WordSmart, MouseFilter = Control.MouseFilterEnum.Ignore, Text = Bb(html) };
    foreach (string k in new[] { "normal_font_size", "bold_font_size", "italics_font_size" }) r.AddThemeFontSizeOverride(k, size);
    if (c is Color q) r.AddThemeColorOverride("default_color", q);
    if (width > 0) r.CustomMinimumSize = new(width, 0); else r.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
    return r;
  }
  /// <summary>Nothing that is pressed with a finger may be smaller than this.</summary>
  static float Finger => Main.Mobile ? 42 : 0;
  public static Button Btn(string t, Action go, string look = "", float width = 0) {
    Button b = new() { Text = t, FocusMode = Control.FocusModeEnum.None, Alignment = look is "Small" or "On" ? HorizontalAlignment.Center : HorizontalAlignment.Left };
    if (look != "") b.ThemeTypeVariation = look;
    b.CustomMinimumSize = new(Math.Max(width, Finger), Finger);
    b.Pressed += () => { Sound.Play("click"); go(); };
    return b;
  }
  /// <summary>A line to write in.</summary>
  public static LineEdit Edit(string t, string hint, Action<string> set, int most, float width = 260) {
    LineEdit e = new() { Text = t, PlaceholderText = hint, MaxLength = most, CustomMinimumSize = new(width, 0), ContextMenuEnabled = true };
    e.TextChanged += v => set(v);
    e.TextSubmitted += _ => e.ReleaseFocus();
    return e;
  }
  /// <summary>A list to choose from.</summary>
  public static OptionButton Pick<T>(IEnumerable<(T key, string name)> list, T now, Action<T> set, float width = 260) {
    OptionButton o = new() { FocusMode = Control.FocusModeEnum.None, CustomMinimumSize = new(width, Finger) };
    List<T> keys = [];
    foreach (var (k, n) in list) {
      if (EqualityComparer<T>.Default.Equals(k, now)) o.Selected = -1;
      o.AddItem(n);
      if (EqualityComparer<T>.Default.Equals(k, now)) o.Select(keys.Count);
      keys.Add(k);
    }
    o.ItemSelected += i => { Sound.Play("click"); set(keys[(int)i]); };
    return o;
  }
  public static T Add<T>(this Node to, T n) where T : Node { to.AddChild(n); return n; }
  public static T Gap<T>(this T box, int sep) where T : BoxContainer { box.AddThemeConstantOverride("separation", sep); return box; }
  /// <summary>A page that can be pushed with a finger: whoever lies on it passes the finger on.</summary>
  public static void Slide(Node n) {
    foreach (Node c in n.GetChildren()) {
      if (c is BaseButton or PanelContainer or RichTextLabel) ((Control)c).MouseFilter = Control.MouseFilterEnum.Pass;
      Slide(c);
    }
  }
  public static void Clear(Node n) { foreach (Node c in n.GetChildren()) { n.RemoveChild(c); c.QueueFree(); } }
}

/// <summary>A piece of the interface that is painted by hand.</summary>
public sealed partial class Canvas : Control {
  public Action<Canvas>? draw;
  public Action<InputEvent>? input;
  /// <summary>Where the mouse is, or null when it has left.</summary>
  public Action<Vector2?>? over;
  public override void _Ready() { MouseExited += () => over?.Invoke(null); }
  public override void _Draw() => draw?.Invoke(this);
  public override void _GuiInput(InputEvent e) {
    if (e is InputEventMouseMotion m) over?.Invoke(m.Position);
    input?.Invoke(e);
  }
  public void Write(string t, Vector2 at, int size, Color c, Font? f = null, HorizontalAlignment how = HorizontalAlignment.Left, bool shade = false) {
    f ??= Look.Bold;
    float w = how == HorizontalAlignment.Left ? 0 : f.GetStringSize(t, HorizontalAlignment.Left, -1, size).X;
    at.X -= how == HorizontalAlignment.Center ? w / 2 : how == HorizontalAlignment.Right ? w : 0;
    if (shade) DrawStringOutline(f, at, t, HorizontalAlignment.Left, -1, size, 5, new Color(0, 0, 0, .85f));
    DrawString(f, at, t, HorizontalAlignment.Left, -1, size, c);
  }
  /// <summary>A line of text on a dark strip.</summary>
  public void Note(string t, Vector2 mid, Color c) {
    float w = Look.Body.GetStringSize(t, HorizontalAlignment.Left, -1, 14).X + 16;
    DrawRect(new Rect2(mid.X - w / 2, mid.Y, w, 22), new Color(0, 0, 0, .73f));
    Write(t, new(mid.X, mid.Y + 16), 14, c, Look.Body, HorizontalAlignment.Center);
  }
  public void Frame(Rect2 r, Color fill, Color line, float w = 1) {
    DrawRect(r, fill);
    DrawRect(r, line, false, w);
  }
}
