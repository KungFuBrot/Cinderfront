using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;
using static System.Math;

namespace Cinderfront;

/// <summary>
/// The interface of a match. It talks to the simulation only through its commands. This file: selection, mouse, keyboard and every frame;
/// Hud.Orders.cs what clicks mean, Hud.Card.cs the command card, Hud.Panels.cs the panels, Hud.Draw.cs lines and bars over the field.
/// </summary>
public sealed partial class Hud : Control {
  /// <summary>Closest, farthest and first distance of the camera.</summary>
  public const double Closest = 12, Farthest = 58, First = 36;
  readonly Shell game;
  readonly View view;
  readonly Session ses;
  readonly Sim sim;
  public int pl;
  List<int> sel = [];
  readonly Dictionary<int, List<int>> groups = [];
  /// <summary>A command that waits for a target: build, place, ability, favour, or an order.</summary>
  sealed class Mode { public string t = ""; public string def = "", ab = ""; }
  Mode? mode;
  string page = "";
  int sub, heads, idler;
  Vector2? drag, pan;
  bool mapDrag;
  readonly HashSet<Key> down = [];
  int lastPick;
  ulong lastPickT, tapT;
  int tapN = -1;
  (double x, double y)? lastSpot;
  /// <summary>Spectators: the camera follows the fight.</summary>
  bool follow;
  readonly Field? lab;
  /// <summary>Where the selected building will stand, and why not.</summary>
  (Def def, double x, double y, string? bad)? ghost;
  double vx, vy, slow, step;
  static readonly Key[] keys = [Key.Q, Key.W, Key.E, Key.R, Key.T, Key.A, Key.S, Key.D, Key.F, Key.G, Key.Z, Key.X, Key.C, Key.V, Key.B];
  /// <summary>Keys are bound by position; the labels follow the keyboard layout (Z and Y swap on German keyboards).</summary>
  static readonly string[] caps = Array.ConvertAll(keys, k => OS.GetKeycodeString(DisplayServer.KeyboardGetLabelFromPhysical(k)).ToUpperInvariant());
  Player P => sim.players[pl];
  Vector2 Mouse => GetGlobalMousePosition();

  public Hud(Shell game, View view, Session ses, int pl) {
    this.game = game;
    this.view = view;
    this.ses = ses;
    this.pl = pl;
    sim = ses.sim;
    follow = ses.mis.Watching;
    SetAnchorsPreset(LayoutPreset.FullRect);
    MouseFilter = MouseFilterEnum.Ignore;
    Theme = Look.Theme;
    Build();
    if (ses.mis.Testing) lab = new Field(this);
  }

  List<Entity> Ents() {
    List<Entity> l = [];
    foreach (int i in sel) if (sim.Get(i) is Entity e) l.Add(e);
    return l;
  }
  List<Entity> Mine() => Ents().FindAll(e => e.pl == pl && e.kind != Kind.Node);

  // ---------- selection ----------
  public void Select(IEnumerable<int> ids, bool add = false) {
    foreach (Entity e in Ents()) e.sel = false;
    List<int> l = (add ? sel.Concat(ids) : ids).Distinct().ToList();
    // on the proving ground everybody obeys
    if (lab != null && ids.Any() && sim.Get(ids.First()) is Entity boss && boss.pl >= 0 && boss.pl != pl) lab.Be(boss.pl);
    List<Entity> es = l.Select(sim.Get).Where(e => e != null).ToList()!;
    if (es.Count > 1) {
      List<Entity> k = es.FindAll(e => e.pl == pl && e.Unit);
      if (k.Count == 0) k = es.FindAll(e => e.pl == pl);
      l = (k.Count > 0 ? k : es.GetRange(0, 1)).ConvertAll(e => e.id);
    }
    sel = l.Take(120).ToList();
    es = Ents();
    foreach (Entity e in es) e.sel = true;
    sub = 0;
    page = "";
    mode = null;
    if (es.Count > 0 && es[0].pl == pl && es[0].kind != Kind.Node) {
      Sound.Play("sel_" + es[0].def.F);
      if (es[0].Unit) Speak(true);
    }
    Refresh();
  }
  // The most important unit of the selection answers, unless a story dialogue is running
  void Speak(bool select, bool attack = false) {
    if (Active() is not string id || !Data.All[id].unit || game.Talking) return;
    if (select) Voice.Select(id); else Voice.Order(id, attack);
  }
  /// <summary>Kinds in the selection, those with abilities first.</summary>
  List<string> Types() => Mine().Select(e => e.def).Distinct().ToList().Stable((a, b) => {
    int d = (b.ab != null ? 1 : 0) - (a.ab != null ? 1 : 0);
    return d != 0 ? d : b.sup - a.sup;
  }).ConvertAll(d => d.id);
  string? Active() { List<string> t = Types(); return t.Count > 0 ? t[sub % t.Count] : null; }

  Entity? Pick(Vector2 at, Func<Entity, bool>? only = null) {
    Entity? best = null;
    double bs = 1.15, sc = view.Density;
    foreach (Entity e in sim.list) {
      if (e.dead || !view.Shows(e) || e.cover != 0 || (only != null && !only(e))) continue;
      var (x, y, z) = view.PosOf(e);
      if (view.Screen(x, y + (e.Building ? .8 : e.t == "post" ? .9 : !e.Unit ? .4 : .6 * e.scale), z) is not Vector2 s) continue;
      double r = (e.Building ? e.def.size * .52 : Max(.55, e.r * 1.25)) * sc, d = (s - at).Length() / r + (e.Unit ? 0 : e.Building ? .15 : .1);
      if (d < bs) { bs = d; best = e; }
    }
    return best;
  }
  List<int> Boxed(Rect2 box, bool ownOnly) {
    List<Entity> all = sim.list.FindAll(e => {
      if (e.dead || e.pl < 0 || (e.pl != pl && ownOnly)) return false;
      var (x, y, z) = view.PosOf(e);
      return view.Screen(x, y + .5, z) is Vector2 s && box.HasPoint(s);
    });
    if (!ownOnly) { // the largest group in the box
      int most = all.Where(e => e.Unit).GroupBy(e => e.pl).OrderByDescending(g => g.Count()).Select(g => g.Key).FirstOrDefault(-1);
      if (most >= 0) all = all.FindAll(e => e.pl == most);
    }
    return all.ConvertAll(e => e.id);
  }
  List<int> SameType(Def d) => Boxed(new Rect2(Vector2.Zero, Size), true).FindAll(i => sim.Get(i)!.def == d);

  // ---------- mouse ----------
  /// <summary>Whatever no panel has used.</summary>
  public override void _UnhandledInput(InputEvent e) {
    if (game.Paused) return;
    if (Main.Mobile) { Touch(e); return; }
    if (e is InputEventMouseButton b) {
      Vector2 at = Mouse;
      if (b.Pressed && b.ButtonIndex is MouseButton.WheelUp or MouseButton.WheelDown) {
        view.zoomT = Clamp(view.zoomT * (b.ButtonIndex == MouseButton.WheelUp ? 1 / 1.09 : 1.09), Closest, Farthest);
        return;
      }
      if (b.Pressed) Down(b, at); else Up(b, at);
    } else if (e is InputEventMouseMotion m && pan is Vector2 q) {
      double k = 1 / view.Density;
      view.lookX -= (Mouse.X - q.X) * k;
      view.lookZ -= (Mouse.Y - q.Y) * k * 1.3;
      pan = Mouse;
    }
  }
  // ---------- fingers: one moves the camera, two zoom, two taps let the camera follow the fight again ----------
  readonly Dictionary<int, Vector2> fingers = [];
  Vector2 tapFrom;
  bool slid;
  ulong tapped;
  void Touch(InputEvent e) {
    if (e is InputEventScreenTouch t) {
      if (t.Pressed) {
        slid = fingers.Count > 0;
        fingers[t.Index] = tapFrom = t.Position;
        return;
      }
      fingers.Remove(t.Index);
      if (slid || fingers.Count > 0) return;
      ulong now = Time.GetTicksMsec();
      if (now - tapped < 380 && ses.mis.Watching) follow = true;
      tapped = now;
    } else if (e is InputEventScreenDrag d && fingers.TryGetValue(d.Index, out Vector2 was)) {
      if (!slid && (d.Position - tapFrom).Length() < 12) return;
      if (!slid) was = d.Position; // no jump when the finger lets go of the spot
      slid = true;
      follow = false;
      Vector2 by = (d.Position - was) / fingers.Count;
      if (fingers.Count == 2) {
        Vector2 other = fingers.First(f => f.Key != d.Index).Value;
        view.zoomT = Clamp(view.zoomT * (was - other).Length() / Max(20, (d.Position - other).Length()), Closest, Farthest);
      }
      double k = 1 / view.Density;
      view.lookX -= by.X * k;
      view.lookZ -= by.Y * k * 1.3;
      fingers[d.Index] = d.Position;
    }
  }
  void Down(InputEventMouseButton b, Vector2 at) {
    if (b.ButtonIndex == MouseButton.Middle) { pan = at; return; }
    var g = view.Ground(at);
    if (b.ButtonIndex == MouseButton.Right) {
      if (mode != null) { mode = null; return; }
      Entity? t = Pick(at), res = Mine().Exists(o => o.def.worker || o.def.hq) && !(t != null && sim.Hostile(pl, t.pl)) ? ResourceAt(at) : null;
      if (res == null && (t == null || t.kind == Kind.Node) && WreckAt(g) is Remains w) Salvage(w, null, b.ShiftPressed); else Smart(g, res ?? t, b.ShiftPressed);
      return;
    }
    if (b.ButtonIndex != MouseButton.Left) return;
    if (mode != null) { Target(g, Pick(at), b.ShiftPressed); return; }
    drag = at;
  }
  void Up(InputEventMouseButton b, Vector2 at) {
    if (b.ButtonIndex == MouseButton.Middle) pan = null;
    if (b.ButtonIndex != MouseButton.Left || drag is not Vector2 from) return;
    drag = null;
    bool shift = b.ShiftPressed;
    if ((at - from).Length() > 7) {
      List<int> l = Boxed(new Rect2(from, at - from).Abs(), lab == null);
      if (l.Count > 0 || !shift) Select(l, shift);
      return;
    }
    if (Pick(at) is not Entity t) {
      if (!shift) Select([]);
      return;
    }
    ulong now = Time.GetTicksMsec();
    bool twice = lastPick == t.id && now - lastPickT < 350;
    (lastPick, lastPickT) = (t.id, now);
    if (t.pl == pl && t.kind != Kind.Node && (twice || b.CtrlPressed)) Select(SameType(t.def), shift);
    else if (shift && sel.Contains(t.id)) Select(sel.Where(i => i != t.id).ToList());
    else Select([t.id], shift);
  }

  // ---------- keyboard ----------
  public override void _UnhandledKeyInput(InputEvent e) {
    if (e is not InputEventKey k) return;
    Key c = k.PhysicalKeycode;
    if (!k.Pressed) { down.Remove(c); return; }
    if (c == Key.F10 || (c == Key.Escape && (game.Paused || (mode == null && page == "" && sel.Count == 0)))) {
      if (!k.Echo) game.Pause(!game.Paused);
      Used();
      return;
    }
    if (game.Paused) return;
    down.Add(c);
    if (k.Echo && c is not (>= Key.A and <= Key.Z)) return;
    if (Press(c, k)) Used();
  }
  void Used() => GetViewport().SetInputAsHandled();
  bool Press(Key c, InputEventKey k) {
    bool ctrl = k.CtrlPressed || k.AltPressed || k.MetaPressed;
    if (c is >= Key.Key0 and <= Key.Key9) {
      int n = (int)(c - Key.Key0);
      if (!ctrl && !k.ShiftPressed && game.AnswerKey(n)) return true;
      if (ctrl) groups[n] = [.. sel];
      else if (k.ShiftPressed) groups[n] = groups.GetValueOrDefault(n, []).Union(sel).ToList();
      else {
        List<int> l = groups.GetValueOrDefault(n, []).FindAll(i => sim.Get(i) != null);
        if (l.Count == 0) return true;
        Select(l);
        ulong now = Time.GetTicksMsec();
        if (tapN == n && now - tapT < 350) { Entity u = sim.Get(l[0])!; Center(u.x, u.y); }
        (tapN, tapT) = (n, now);
      }
      return true;
    }
    if (ses.mis.Watching && (k.Unicode is '+' or '=' or '-')) { Hurry(k.Unicode == '-' ? -1 : 1); return true; } // by the letter, wherever it is on the keyboard
    switch (c) {
      case Key.Escape:
        if (mode != null) mode = null;
        else if (page != "") page = "";
        else if (Ents() is [Entity { kind: Kind.Building } b, ..] && b.pl == pl && (b.jobs.Count > 0 || b.prog < 1)) Give(new Act { what = Ask.Cancel, ids = [b.id], n = -1 });
        else Select([]);
        return true;
      case Key.F1: Idle(); return true;
      case Key.F2: Select(sim.Units(pl, u => !u.def.worker && u.def.house == null && u.def.id != "r_thresh").ConvertAll(u => u.id)); return true;
      case Key.Tab: sub++; return true;
      case Key.Delete: lab?.Drop(); return true;
      case Key.H when ses.mis.Watching: Bare(!bare); return true;
      case Key.M when ses.mis.Watching: Chart(!mapBox.Visible); return true;
      case Key.P when ses.mis.Watching: Halt(); return true;
      case Key.Space:
        if (ses.mis.Watching) follow = !follow; else if (lastSpot is var (x, y)) Center(x, y);
        return true;
      case Key.Backspace:
        List<Entity> h = sim.Builds(pl, b => b.def.hq);
        if (h.Count > 0) { Entity q = h[heads++ % h.Count]; Center(q.x, q.y); }
        return true;
    }
    if (ctrl) return false;
    int v = Array.IndexOf([Key.J, Key.K, Key.L], c), i = Array.IndexOf(keys, c);
    if (v >= 0 && Data.Specials(P.f) is var fav && v < fav.Count) { AskFavour(fav[v]); return true; }
    if (i < 0) return false;
    PressCard(i, k.ShiftPressed);
    return true;
  }
  void Idle() {
    List<Entity> w = sim.Units(pl, u => u.def.worker && u.q.Count == 0);
    if (w.Count == 0) return;
    Entity e = w[idler++ % w.Count];
    Select([e.id]);
    Center(e.x, e.y);
  }
  public void Center(double x, double y) { view.lookX = x; view.lookZ = y; follow = false; }
  bool Planning => down.Contains(Key.Shift);

  // ---------- every frame ----------
  public void Frame(double dt) {
    step = dt;
    Vector2 m = Mouse;
    double dx = 0, dy = 0, N = sim.N, sp = dt * view.zoom * 1.15;
    if (down.Contains(Key.Left)) dx--;
    if (down.Contains(Key.Right)) dx++;
    if (down.Contains(Key.Up)) dy--;
    if (down.Contains(Key.Down)) dy++;
    if (game.edge && drag == null && pan == null && GetWindow().HasFocus() && new Rect2(-2, -2, Size.X + 4, Size.Y + 4).HasPoint(m)) {
      if (m.X < 8) dx--;
      if (m.X > Size.X - 8) dx++;
      if (m.Y < 8) dy--;
      if (m.Y > Size.Y - 8) dy++;
    }
    if (game.Paused) dx = dy = 0; // against a friend the battle goes on behind the menu
    if (dx != 0 || dy != 0 || pan != null || mapDrag) follow = false;
    if (follow && ses.mis is Arena a) { // the camera goes where the blows fall
      double k = M.Hyp(a.focus.x - view.lookX, a.focus.y - view.lookZ) > 30 ? 1 : Min(1, dt * .9); // to the other end of the map there is a cut
      view.lookX += (a.focus.x - view.lookX) * k;
      view.lookZ += (a.focus.y + 1.5 - view.lookZ) * k;
    }
    vx += (dx - vx) * Min(1, dt * 14);
    vy += (dy - vy) * Min(1, dt * 14);
    view.lookX = Clamp(view.lookX + vx * sp, 4, N - 4);
    view.lookZ = Clamp(view.lookZ + vy * sp, 4, N - 2);
    sel.RemoveAll(i => sim.Get(i) == null);
    if (mode != null && sel.Count == 0 && mode.t is not ("favour" or "place")) mode = null;
    Ghosts(m);
    Input.SetDefaultCursorShape(mode != null ? Input.CursorShape.Cross : Input.CursorShape.Arrow);
    if ((slow += dt) > .1) {
      slow = 0;
      Refresh();
      if (lab != null) lab.Read(); else Alerts();
      Pings(.1);
      minimap.QueueRedraw();
    }
    Face(dt);
    overlay.QueueRedraw();
  }
  // What the field shows for the command that is being given
  void Ghosts(Vector2 m) {
    ghost = null;
    view.ghosts.Clear();
    view.aim = null;
    if (mode?.t == "build" || Planning) foreach (var (d, x, y) in Planned(mode?.t == "build")) view.ghosts.Add((d.id, x, y, 2, 0));
    if (mode == null) return;
    var g = view.Ground(m);
    if (mode.t is "build" or "place" or "land" && Data.All[mode.def] is { building: true } b) {
      var (x, y) = GhostAt(b);
      string? bad = mode.t is "build" or "land" ? Unfit(b, x, y) : Proving.Room(sim, b, x, y) ? null : "Space is blocked";
      ghost = (b, x, y, bad);
      view.ghosts.Add((b.id, x, y, bad == null ? 2 : 3, b.w != null ? b.w[0].rg + b.r : 0));
    } else if (mode.t == "place") view.aim = (g.x, g.y, Data.All[mode.def].r);
    else if (mode.t is "ability" or "favour") view.aim = (g.x, g.y, Data.Abilities[mode.ab].r > 0 ? Data.Abilities[mode.ab].r : .8);
  }
}
