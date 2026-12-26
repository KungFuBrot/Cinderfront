using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;
using static System.Math;

namespace Cinderfront;

/// <summary>Lines, bars and signs over the field, and the small map.</summary>
public sealed partial class Hud {
  /// <summary>Colour of a player for lines and signs, brighter than on the models. Nobody is grey.</summary>
  Color Hue(int i) {
    if (i < 0) return new("a8a297");
    Rgb c = view.TeamCol(i);
    static float L(float x) => MathF.Min(1, .275f + MathF.Sqrt(x) * .843f);
    return new(L(c.r), L(c.g), L(c.b));
  }
  Vector2? On(double x, double y, double up = .12) => view.Screen(x, Max(0, view.GroundY(x, y)) + up, y);
  bool OnScreen(Vector2 p, float m) => p.X > -m && p.Y > -m && p.X < Size.X + m && p.Y < Size.Y + m;

  /// <summary>Circle on the ground, for example the reach of a siege tank.</summary>
  void Reach(Canvas g, double x, double y, double r, Color c) {
    Vector2? last = null;
    for (int i = 0; i <= 96; i++) {
      double a = i / 96.0 * Tau;
      Vector2? p = On(x + Cos(a) * r, y + Sin(a) * r, .1);
      if (i % 4 != 0 && last is Vector2 q && p is Vector2 n) g.DrawLine(q, n, c, 1.5f, true);
      last = p;
    }
  }

  void DrawOverlay(Canvas g) {
    if (game.Paused && ses.result != null) return;
    List<Entity> es = Ents(), mine = es.FindAll(e => e.pl == pl && e.kind != Kind.Node);
    List<Entity> guns = mine.FindAll(e => e.def.siege != null && (e.sieged || hover == "siege"));
    foreach (Entity e in guns.Take(6)) {
      var (x, _, z) = view.PosOf(e);
      Reach(g, x, z, e.def.siege!.rg + e.r, new Color(1, .7f, .35f, e.sieged ? .8f : .47f));
      if (guns.Count == 1) Reach(g, x, z, e.def.siege.min + e.r, new Color(1, .35f, .23f, .6f));
    }
    // how far a dynamo blows
    if (ghost is { def.boom: true } G) Reach(g, G.x, G.y, Grid.Blast, new Color(1, .35f, .23f, .6f));
    foreach (Entity e in mine) if (e.def.boom) Reach(g, e.x, e.y, Grid.Blast, new Color(1, .35f, .23f, .6f));
    if (P.f == 's' && mine.Exists(e => e.def.worker)) Wrecks(g);
    foreach (Entity e in sim.list) {
      if (e.dead || !e.Building || e.pl != pl || (e.jobs.Count == 0 && e.prog >= 1) || e.def.inert) continue;
      if (view.Screen(e.x, view.GroundY(e.x, e.y) + Top(e), e.y) is Vector2 p && OnScreen(p, 60)) Work(g, e, p - new Vector2(0, e.sel || e.hp < e.hpMax ? 32 : 16));
    }
    if (Planning) Plans(g);
    foreach (Entity e in sim.list) if (!e.dead && e.kind != Kind.Node && (e.sel || (e.hp < e.hpMax && view.Lit(e.x, e.y))) && !e.def.inert && view.Shows(e)) Life(g, e);
    Outposts(g);
    foreach (Nuke n in sim.nukes) // seconds until it lands
      if (view.Screen(n.x, view.GroundY(n.x, n.y) + 1.4, n.y) is Vector2 p) g.Write($"{Max(0, Ceiling((n.at - sim.tick) / Rules.Tick))}", p, 30, new Color("ff6a45"), Look.Head, HorizontalAlignment.Center, true);
    foreach (Entity e in mine) if (e.Building && e.rally is Rally r && On(e.x, e.y, .3) is Vector2 a && On(r.x, r.y, .1) is Vector2 b) {
      g.DrawDashedLine(a, b, new Color(1, .85f, .29f, .67f), 2, 8);
      g.DrawArc(b, 6, 0, (float)Tau, 20, new Color(1, .85f, .29f, .67f), 2);
    }
    Vector2 m = Mouse;
    if (drag is Vector2 d && (m - d).Length() > 7) {
      Rect2 box = new Rect2(d, m - d).Abs();
      g.Frame(box, new Color(.49f, 1, .54f, .09f), new Color("7dff8a"));
    }
    if (ghost is { bad: string why }) g.Note(why, m + new Vector2(0, 26), new Color("ff8a70"));
  }

  // Wrecks within sight, for those who can use them
  void Wrecks(Canvas g) {
    Remains? at = WreckAt(view.Ground(Mouse));
    foreach (Remains r in sim.remains) {
      if (!r.mech || !(view.Lit(r.x, r.y) || r.seen) || On(r.x, r.y) is not Vector2 p || !OnScreen(p, 40)) continue;
      Def d = Data.All[r.def!];
      Reach(g, r.x, r.y, d.r + .25, new Color(1, .82f, .48f, Data.Drivable(d) ? .8f : .33f));
      if (r.fix > 0) {
        g.DrawRect(new Rect2(p.X - 21, p.Y - 34, 42, 6), new Color(0, 0, 0, .67f));
        g.DrawRect(new Rect2(p.X - 20, p.Y - 33, 40 * (float)r.fix, 4), new Color("ffd27a"));
      }
      if (r != at) continue;
      double[] c = Sim.FixCost(d);
      g.Note(Data.Drivable(d) ? $"{d.n}: restore for {c[0]} ore, {c[1]} aether" : $"{d.n}: strip for {Round(r.v)} ore", p + new Vector2(0, 16), new Color("ffd9a0"));
    }
  }
  // Where the bars of a building hang: above most of it, but still on the screen for tall ones
  static double Top(Entity e) => Max(e.def.size * .55 + .8, Model.Get(e.def.id).h * .82);
  // What a building of one's own is making: its picture and how far it has got
  static void Work(Canvas g, Entity e, Vector2 at) {
    Job? j = e.jobs.Count > 0 ? e.jobs[0] : null;
    string? id = e.uid ?? j?.u;
    double k = e.uid != null || e.prog < 1 ? e.prog : j!.t / j.T;
    float pic = id != null ? 24 : 0, x = MathF.Round(at.X - 31 - pic / 2), y = MathF.Round(at.Y);
    g.DrawRect(new Rect2(x - 2, y - 2, 66 + pic, 28), new Color(0, 0, 0, .8f));
    if (id != null && Look.Icon(id) is Texture2D t) g.DrawTextureRect(t, new Rect2(x, y, 24, 24), false);
    x += pic;
    g.DrawRect(new Rect2(x + 3, y + 7, 56, 10), new Color("3a2c18"));
    g.DrawRect(new Rect2(x + 3, y + 7, 56 * (float)Clamp(k, .02, 1), 10), new Color(j?.up != null || j?.ab != null ? "66ccff" : "ffb84a"));
    for (int i = 1; i < e.jobs.Count; i++) g.DrawRect(new Rect2(x - 3 + i * 6, y + 20, 4, 3), Colors.White); // one dot for each that waits
  }
  void Life(Canvas g, Entity e) {
    var (x, y, z) = view.PosOf(e);
    if (view.Screen(x, y + (e.Building ? Top(e) : e.r * 1.1 + 1.05 * e.scale), z) is not Vector2 s || !OnScreen(s, 50)) return;
    float w = MathF.Max(18, (float)(e.r * 1.7 * view.Density)), k = (float)(e.hp / e.hpMax), X = s.X - w / 2, Y = s.Y;
    g.DrawRect(new Rect2(X - 1, Y - 1, w + 2, 6), new Color(0, 0, 0, .67f));
    g.DrawRect(new Rect2(X, Y, w * k, 4), e.pl != pl && sim.Hostile(pl, e.pl) ? new Color("e8432c") : Health(k));
    if (view.StateOf(e.id) is State st) { // what was just lost stays white for a moment
      if (double.IsNaN(st.bar)) st.bar = k;
      st.bar = Max(k, st.bar - step * (st.bar - k > .3 ? 1.1 : .45));
      if (st.bar > k + .004) g.DrawRect(new Rect2(X + w * k, Y, w * (float)(st.bar - k), 4), new Color("fff3d8"));
    }
    if (w > 30) for (int i = 1; i < w / 8; i++) g.DrawRect(new Rect2(X + i * 8, Y, 1, 4), new Color(0, 0, 0, .4f));
    if (e.Building && e.prog < 1 && e.pl != pl) g.DrawRect(new Rect2(X, Y + 6, w * (float)e.prog, 3), new Color("ffd27a"));
    // standing above or below whoever it shoots at; without a target: standing on high ground
    if (!e.sel || !e.Unit || e.pl != pl || e.def.air || !(e.def.w?[0].rg > 2)) return;
    bool hot = sim.tick - e.shotAt < 60, up = hot ? e.slope > 0 : e.z - Rules.Level > High.Step, low = hot && e.slope < 0;
    if (!up && !low) return;
    float q = low ? -1 : 1, mx = X - 8, my = Y + 2;
    g.DrawColoredPolygon([new(mx - 4.5f, my + 4 * q), new(mx + 4.5f, my + 4 * q), new(mx, my - 4.5f * q)], new Color(low ? "ff9a4a" : "9fe8ff"));
  }
  // Outposts: the circle in which soldiers have to stand, and a dial while they are changing hands
  void Outposts(Canvas g) {
    foreach (Entity e in sim.posts) {
      if (!view.Shows(e) || view.Screen(e.x, view.GroundY(e.x, e.y) + 3.2, e.y) is not Vector2 p || !OnScreen(p, 200)) continue;
      Reach(g, e.x, e.y, Post.R, Hue(e.own) with { A = e.sel || e.raid ? .93f : .53f });
      if (!view.Lit(e.x, e.y) || !(e.raid || e.cap is > 0 and < 1)) continue;
      g.DrawArc(p, 16, 0, (float)Tau, 32, new Color(0, 0, 0, .67f), 6);
      g.DrawArc(p, 16, -PIf / 2, -PIf / 2 + (float)(Tau * e.cap), 32, Hue(e.own >= 0 ? e.own : e.by), 4);
    }
  }

  // Where an order leads
  (double x, double y, Color c)? Goal(Order o) {
    Color go = new("7dff8a"), work = new("ffd84a"), fight = new("ff6a50");
    Entity? e = sim.Get(o.node > 0 ? o.node : o.id);
    switch (o.t) {
      case Do.Attack: return e != null ? (e.x, e.y, fight) : null;
      case Do.Gather: return e != null ? (e.x, e.y, Look.Ore) : null;
      case Do.Follow: return e != null ? (e.x, e.y, go) : null;
      case Do.Repair: return e != null ? (e.x, e.y, work) : null;
      case Do.Salvage: return sim.remains.Find(r => r.id == o.id) is Remains r ? (r.x, r.y, work) : null;
      case Do.Hold or Do.Stop: return null;
    }
    var (x, y) = double.IsNaN(o.viaX) ? (o.x, o.y) : (o.viaX, o.viaY); // a group shares one point
    return (x, y, o.t == Do.Attackmove ? fight : o.t is Do.Build or Do.Land ? work : o.t == Do.Cast ? new Color("66ccff") : go);
  }
  // The way through all orders of the selected units, with numbers. Shared stretches are only drawn once
  void Plans(Canvas g) {
    HashSet<(int, int, int, int)> done = [];
    Dictionary<(int, int), (double x, double y, Color c, int n)> marks = [];
    List<(double x, double y)> ends = [];
    static int K(double v) => (int)Round(v * 10);
    void Line((double x, double y) a, (double x, double y) b, Color c, float w) {
      if (done.Add((K(a.x), K(a.y), K(b.x), K(b.y))) && On(a.x, a.y) is Vector2 p && On(b.x, b.y) is Vector2 q) g.DrawDashedLine(p, q, c, w, 9);
    }
    foreach (Entity u in Mine()) {
      if (!u.Unit) continue;
      (double x, double y) a = (u.x, u.y);
      int n = 0;
      foreach (Order o in u.q) {
        if (Goal(o) is not var (x, y, c)) continue;
        Line(a, (x, y), c with { A = n > 0 ? .87f : .47f }, n > 0 ? 2.5f : 1.5f);
        a = (x, y);
        marks.TryAdd((K(x), K(y)), (x, y, c, ++n));
        if (o.t == Do.Patrol) Line(a, (o.x0, o.y0), c with { A = .6f }, 2);
      }
      ends.Add(a);
    }
    var m = ghost is var (_, gx, gy, _) ? (gx, gy) : view.Ground(Mouse); // the next step, while it is being chosen
    foreach (var a in ends.Take(12)) Line(a, m, new Color(mode?.t == "amove" ? "ff6a50" : mode != null ? "ffd84a" : "ffffff", .4f), 1.5f);
    foreach (var (x, y, c, n) in marks.Values) if (On(x, y) is Vector2 p) {
      g.DrawCircle(p, 10, new Color(0, 0, 0, .73f));
      g.DrawArc(p, 10, 0, (float)Tau, 24, c, 2, true);
      g.Write(n.ToString(), p + new Vector2(0, 4), 12, Colors.White, null, HorizontalAlignment.Center);
    }
  }

  // ---------- the small map ----------
  ImageTexture? mapBase, mapFog;
  Image fogImg = null!;
  byte[] fogData = [];
  void MapPictures() {
    Terrain map = sim.map;
    int N = sim.N;
    var (r, g, b) = map.theme switch { "rot" => (72, 82, 56), "aether" => (72, 76, 104), _ => (96, 74, 58) };
    var (r2, g2, b2) = map.theme switch { "rot" => (60, 130, 30), "aether" => (80, 56, 170), _ => (150, 50, 14) };
    byte[] d = new byte[N * N * 3];
    for (int i = 0; i < N * N; i++) {
      double h = map.H[i / N * (N + 1) + i % N], k = map.cliff[i] != 0 ? .3 : .45 + h / Rules.Level * .22;
      (d[i * 3], d[i * 3 + 1], d[i * 3 + 2]) = h < -1 ? ((byte)r2, (byte)g2, (byte)b2) : ((byte)(r * k), (byte)(g * k), (byte)(b * k));
    }
    mapBase = ImageTexture.CreateFromImage(Image.CreateFromData(N, N, false, Image.Format.Rgb8, d));
    fogData = new byte[N * N * 4];
    fogImg = Image.CreateEmpty(N, N, false, Image.Format.Rgba8);
    mapFog = ImageTexture.CreateFromImage(fogImg);
  }
  void DrawMap(Canvas g) {
    int N = sim.N;
    if (mapBase == null) MapPictures();
    float W = g.Size.X, k = W / N;
    float[] F = view.Fog;
    byte[] I = fogData;
    for (int i = 0; i < N * N; i++) {
      bool see = F[i] > .2f, c = sim.creep[i] != 0 && see, f = !c && sim.flora[i] != 0 && see, a = !c && sim.ash[i] > sim.tick && see;
      I[i * 4] = (byte)(c ? 92 : f ? 70 : 0);
      I[i * 4 + 1] = (byte)(c ? 150 : f ? 96 : 0);
      I[i * 4 + 2] = (byte)(c ? 52 : f ? 40 : 0);
      I[i * 4 + 3] = (byte)(c ? 130 : f || a ? 170 : 235 * (1 - MathF.Min(1, F[i] * 1.15f)));
    }
    fogImg.SetData(N, N, false, Image.Format.Rgba8, I);
    mapFog!.Update(fogImg);
    Rect2 all = new(Vector2.Zero, g.Size);
    g.DrawTextureRect(mapBase, all, false);
    g.DrawTextureRect(mapFog, all, false);
    void Dot(double x, double y, float s, Color c) => g.DrawRect(new Rect2((float)x * k - s / 2, (float)y * k - s / 2, s, s), c);
    if (P.f == 's') foreach (Remains r in sim.remains) if (r.mech && (r.seen || view.Lit(r.x, r.y))) Dot(r.x, r.y, 3, new Color("ffd27a"));
    foreach (Entity e in sim.posts) { // everybody knows where they are, and whose they are
      Vector2 p = new((float)e.x * k, (float)e.y * k);
      float q = 4.6f + (e.raid ? MathF.Sin((float)view.time * 9) * 1.4f : 0);
      Vector2[] s = [p - new Vector2(0, q), p + new Vector2(q, 0), p + new Vector2(0, q), p - new Vector2(q, 0), p - new Vector2(0, q)];
      g.DrawColoredPolygon(s[..4], e.own == pl ? new Color("5dff6a") : Hue(e.own));
      g.DrawPolyline(s, Colors.White, 1.5f);
    }
    foreach (Entity e in sim.list) {
      if (e.dead || e.cover != 0 || e.t == "post" || !view.Shows(e)) continue;
      if (e.kind == Kind.Node) { Dot(e.x, e.y, 3, e.t == "ore" ? Look.Ore : Look.Gas); continue; }
      Dot(e.x, e.y, e.Building ? e.def.size * k : MathF.Max(2.6f, (float)e.r * 2.2f * k), e.pl == pl && !P.watch ? e.sel ? Colors.White : new Color("5dff6a") : Hue(e.pl));
    }
    foreach (Nuke n in sim.nukes) g.DrawCircle(new((float)n.x * k, (float)n.y * k), (float)n.r * k, new Color(1, .25f, .16f, Sin(view.time * 8) > 0 ? .53f : .2f));
    foreach (Marker m in sim.markers) g.DrawArc(new((float)m.x * k, (float)m.y * k), 5 + MathF.Sin((float)view.time * 4) * 1.5f, 0, (float)Tau, 20, new Color("ffc040"), 2);
    foreach (var (x, y, t, c) in pings) g.DrawArc(new((float)x * k, (float)y * k), MathF.Max(1, 20 * (1 - (float)((t % 1 + 1) % 1))), 0, (float)Tau, 24, c, 2);
    Vector2[] edge = new Vector2[5];
    Vector2[] corners = [Vector2.Zero, new(Size.X, 0), Size, new(0, Size.Y)];
    for (int i = 0; i < 5; i++) { var (x, y) = view.Ground(corners[i % 4]); edge[i] = new((float)x * k, (float)y * k); }
    g.DrawPolyline(edge, new Color(1, 1, 1, .8f), 1.5f);
  }
}
