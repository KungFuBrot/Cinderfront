using System;
using Cinderfront.Core;
using Godot;
using static System.Math;

namespace Cinderfront;

/// <summary>What spectators get: the board with both sides, the clock, and the buttons for time and map.</summary>
public sealed partial class Hud {
  const float SideW = 268, ClockW = 92;
  readonly Canvas board = new() { MouseFilter = MouseFilterEnum.Ignore };
  readonly Label haste = Look.Label("1×", 17);
  Button? less, more, stop, chart;
  Panel mapBox = null!;
  static readonly (double v, string n)[] Hastes = [(.25, "¼"), (.5, "½"), (1, "1×"), (2, "2×"), (4, "4×"), (8, "8×")];

  void BuildWatch() {
    Button Make(string? glyph, string text, Action go, float right, float wide = 40) {
      Button b = Look.Btn(text, go, "Small");
      b.AddThemeFontSizeOverride("font_size", 20);
      b.FocusMode = FocusModeEnum.None;
      if (glyph != null) { b.Icon = Look.Glyph(glyph); b.ExpandIcon = true; b.IconAlignment = HorizontalAlignment.Center; }
      return this.Add(Place(b, -right - wide, 10, -right, 46, 1, 0, 1, 0));
    }
    chart = Make("map", "", () => Chart(!mapBox.Visible), 60);
    more = Make(null, "+", () => Hurry(1), 112);
    this.Add(Place(haste, -200, 10, -152, 46, 1, 0, 1, 0));
    (haste.HorizontalAlignment, haste.VerticalAlignment) = (HorizontalAlignment.Center, VerticalAlignment.Center);
    less = Make(null, "−", () => Hurry(-1), 200);
    stop = Make("pause", "", Halt, 250);
    Hurry(0);
    board.draw = DrawBoard;
    this.Add(board);
    Chart(Settings.Get("chart", false));
    Chart(mapBox.Visible);
  }
  /// <summary>Faster or slower by one step, 0 for normal.</summary>
  void Hurry(int by) {
    int i = by == 0 ? 2 : Clamp(Array.FindIndex(Hastes, h => h.v == game.haste) + by, 0, Hastes.Length - 1);
    (game.haste, haste.Text) = Hastes[i];
    if (less != null) less.Disabled = i == 0;
    if (more != null) more.Disabled = i == Hastes.Length - 1;
  }
  /// <summary>Stops the clock. The camera goes on.</summary>
  void Halt() {
    game.halted = !game.halted;
    stop!.Icon = Look.Glyph(game.halted ? "run" : "pause");
    stop.Modulate = game.halted ? new Color(1.5f, 1.2f, .8f) : Colors.White;
    board.QueueRedraw();
  }
  void Chart(bool on) {
    mapBox.Visible = on;
    chart!.Modulate = on ? new Color(1.5f, 1.2f, .8f) : Colors.White;
    Settings.Set("chart", on);
    float d = Main.Mobile && on ? 88 : 0; // on a phone the map would cover the beginning of a line
    (toasts.OffsetLeft, toasts.OffsetRight) = (-300 + d, 300 + d);
  }

  void DrawBoard(Canvas c) {
    if (ses.mis is not Arena A) return;
    float w = SideW * 2 + ClockW, h = 54;
    c.Frame(new Rect2(0, 0, w, h), new Color(Look.Dark, .87f), Look.Brass);
    for (int i = 0; i < 2; i++) {
      Player p = sim.players[i];
      Color col = Hue(i);
      float x = i == 0 ? 12 : w - SideW + 6, end = x + SideW - 18;
      c.DrawRect(new Rect2(i == 0 ? 0 : w - SideW, 0, SideW, 3), col);
      if (i == 0) c.Write(A.Name(i), new Vector2(x, 22), 16, col, Look.Head); else c.Write(A.Name(i), new Vector2(end, 22), 16, col, Look.Head, HorizontalAlignment.Right);
      string Has(int k) => p.rich ? "∞" : $"{Floor(p.res[k])}";
      (string, string, bool)[] l = A.bases
        ? [("ore", Has(0), false), (p.f == 'r' ? "pow" : "gas", Has(1), false), ("sup", $"{Ceiling(p.sup)}/{p.cap}", p.sup >= p.cap), ("men", $"{A.sent[i]}", false), ("house", $"{A.left[i]}", false)]
        : [("men", $"{A.left[i]}/{A.sent[i]}", false), ("sup", $"{Ceiling(p.sup)}", false), (p.f == 'r' ? "pow" : "gas", Has(1), false)];
      foreach (var (sign, text, full) in l) {
        Sign(c, sign, new Vector2(x, 36));
        c.Write(text, new Vector2(x + 16, 46), 14, full ? new Color("ff7a5a") : Look.Ink);
        x += A.bases ? sign == "sup" ? 68 : sign is "men" or "house" ? 42 : 52 : 76;
      }
    }
    string note = game.halted ? "Paused" : A.tape != null ? "Saved game" : "";
    c.Write(Look.Clock(ses.time), new Vector2(w / 2, note == "" ? 35 : 28), 21, Look.Ink, Look.Bold, HorizontalAlignment.Center);
    if (note != "") c.Write(note, new Vector2(w / 2, 46), 12, Look.Accent, Look.Bold, HorizontalAlignment.Center);
  }
  // Small signs, drawn by hand because not every phone has them in its fonts
  static void Sign(Canvas c, string what, Vector2 at) {
    Vector2[] P(params float[] v) { Vector2[] q = new Vector2[v.Length / 2]; for (int i = 0; i < q.Length; i++) q[i] = at + new Vector2(v[i * 2], v[i * 2 + 1]) * 11; return q; }
    Color bone = new("e6d9bf");
    switch (what) {
      case "ore": c.DrawColoredPolygon(P(.5f, 0, 1, .5f, .5f, 1, 0, .5f), Look.Ore); break;
      case "gas": c.DrawCircle(at + new Vector2(5.5f, 5.5f), 5, Look.Gas); break;
      case "pow": c.DrawColoredPolygon(P(.62f, 0, .1f, .58f, .46f, .58f, .3f, 1.1f, .92f, .42f, .54f, .42f), Look.Pow); break;
      case "sup": c.DrawColoredPolygon(P(0, .35f, .5f, 0, 1, .35f, 1, 1, 0, 1), Look.Accent); break;
      case "men": c.DrawCircle(at + new Vector2(5.5f, 2.6f), 2.7f, bone); c.DrawColoredPolygon(P(0, 1.05f, .08f, .6f, .92f, .6f, 1, 1.05f), bone); break;
      default: c.DrawColoredPolygon(P(0, 1, 0, .3f, .34f, .48f, .34f, .3f, .66f, .48f, .66f, 0, 1, 0, 1, 1), bone); break;
    }
  }
  // In the middle, unless the buttons are in the way
  void PlaceBoard() {
    float w = SideW * 2 + ClockW, x = Max(8, Min((Size.X - w) / 2, Size.X - 302 - w));
    board.Position = new Vector2(x, 9);
    board.Size = new Vector2(w, 54);
  }
}
