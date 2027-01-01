using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;

namespace Cinderfront;

/// <summary>
/// For development only: shows a match without anybody playing, takes a picture and measures the frame rate. Started with
/// Godot -- lab map=cauldron a=s b=m skip=6000 x=20 y=20 zoom=34 sec=4 shot=picture.png gfx=mid
/// </summary>
public sealed partial class Lab : Node {
  readonly Dictionary<string, string> o;
  public static bool On;
  Session g = null!;
  View view = null!;
  double acc, t, slowest;
  int frames, step;
  public Lab(IEnumerable<string> args) => o = args.Where(a => a.Contains('=')).Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a[1]);
  string S(string k, string d) => o.GetValueOrDefault(k, d);
  double N(string k, double d) => o.TryGetValue(k, out string? v) ? double.Parse(v, System.Globalization.CultureInfo.InvariantCulture) : d;
  // lab icons=all: photographs every face and every building for assets/icons; icons=m_drake,m_col only these
  Portrait? studio;
  readonly List<string> todo = [], names = [];
  int wait;
  Image? sheet;
  void Photograph() {
    if (wait > 0 && --wait > 0) return;
    int size = studio!.Size.X, k = names.Count - todo.Count;
    if (k > 0) {
      string id = names[k - 1];
      Image p = studio.GetTexture().GetImage();
      p.Resize(128, 128, Image.Interpolation.Lanczos);
      p.Convert(Image.Format.Rgb8);
      p.SavePng(ProjectSettings.GlobalizePath($"res://assets/icons/{id}.png"));
      sheet!.BlitRect(p, new Rect2I(0, 0, 128, 128), new Vector2I((k - 1) % 14 * 128, (k - 1) / 14 * 128));
    }
    if (todo.Count == 0) { sheet!.SavePng(S("shot", "icons.png")); GetTree().Quit(); studio = null; return; }
    string next = todo[0];
    todo.RemoveAt(0);
    char f = Data.All[next].F;
    if (Model.Has(next)) studio.Still(next, Rgb.Hex(Data.Factions.TryGetValue(f, out Faction? F) ? F.color : 0xb090ff));
    wait = 3;
  }
  public override void _Ready() {
    if (o.ContainsKey("icons")) {
      System.IO.Directory.CreateDirectory(ProjectSettings.GlobalizePath("res://assets/icons"));
      AddChild(studio = new Portrait(512));
      names.AddRange(Data.All.Keys.Where(id => !S("icons", "").Contains('_') || S("icons", "").Split(',').Contains(id)));
      todo.AddRange(names);
      sheet = Image.CreateEmpty(14 * 128, (todo.Count + 13) / 14 * 128, false, Image.Format.Rgb8);
      return;
    }
    ulong t0 = Time.GetTicksMsec();
    GetWindow().Mode = Window.ModeEnum.Windowed;
    GetWindow().Size = new Vector2I((int)N("w", 1280), (int)N("h", 800));
    Mission mis = o.TryGetValue("mission", out string? id) ? Campaign.Get(id) : o.ContainsKey("arena")
      ? new Arena(new Core.Side { f = S("a", "s")[0], army = Arena.Draft(S("a", "s")[0], N("worth", 3000), new Random(4).NextDouble) },
        new Core.Side { f = S("b", "m")[0], army = Arena.Draft(S("b", "m")[0], N("worth", 3000), new Random(5).NextDouble) }, S("arena", "ash"))
      : new Skirmish(S("a", "s")[0], S("b", "m")[0], S("map", "cauldron"), "normal");
    g = new Session(mis, (uint)N("seed", 1));
    if (o.ContainsKey("duel")) g.ais.Add(new Ai(g.sim, 0, "normal"));
    for (int i = 0; i < (int)N("skip", 0); i++) { g.Step(); g.sim.events.Clear(); }
    if (o.TryGetValue("set", out string? set)) foreach (string s in set.Split(';')) { // set=s_tank:0:20:22;...
      string[] p = s.Split(':');
      double X = double.Parse(p[2]), Y = double.Parse(p[3]);
      if (Data.All[p[0]].unit) g.sim.Spawn(p[0], int.Parse(p[1]), X, Y); else g.sim.Build(p[0], int.Parse(p[1]), X, Y, true);
    }
    Gfx quality = Gfx.Preset(S("gfx", "mid"));
    quality.resolution = N("res", 1);
    foreach (var (k, _, _) in Gfx.Options) quality[k] = (int)N("q_" + k, quality[k]); // q_edges=2 and so on
    view = new View { gfx = quality, reveal = o.ContainsKey("reveal") };
    AddChild(view);
    ulong t1 = Time.GetTicksMsec();
    view.Show(g.sim, 0);
    if (o.ContainsKey("nologic")) view.time = 1;
    (view.lookX, view.lookZ) = (N("x", g.sim.map.bases[0].x), N("y", g.sim.map.bases[0].y));
    if (o.ContainsKey("fight") && g.sim.list.Where(e => e.Unit && e.shotAt > g.sim.tick - 60).ToList() is [_, ..] f) (view.lookX, view.lookZ) = (f[f.Count / 2].x, f[f.Count / 2].y);
    view.zoom = view.zoomT = N("zoom", 34);
    RenderingServer.ViewportSetMeasureRenderTime(GetViewport().GetViewportRid(), true);
    view.Hide(S("hide", "").Split(',')[0]);
    DisplayServer.WindowSetVsyncMode(DisplayServer.VSyncMode.Disabled);
    GD.Print($"rules {t1 - t0} ms, scene {Time.GetTicksMsec() - t1} ms, {RenderingServer.GetVideoAdapterName()}, {RenderingServer.GetCurrentRenderingMethod()}");
  }
  double tickMs, viewMs, gpu, cpu;
  public override void _Process(double dt) {
    if (o.ContainsKey("icons")) { if (studio != null) Photograph(); return; }
    ulong a = Time.GetTicksUsec();
    if (frames > 5) { t += dt; slowest = Math.Max(slowest, dt); }
    frames++;
    dt = Math.Min(dt, .1);
    if (!o.ContainsKey("still")) for (acc += dt * N("speed", 1); acc >= Rules.Dt; acc -= Rules.Dt) {
      g.Step();
      foreach (Ev e in g.sim.events) view.Event(e);
      g.sim.events.Clear();
    }
    if (o.ContainsKey("tour") && g.sim.list.FindAll(e => e.Unit && e.shotAt > g.sim.tick - 30) is [_, ..] f) (view.lookX, view.lookZ) = (f[f.Count / 2].x, f[f.Count / 2].y); // always where the fight is
    ulong b = Time.GetTicksUsec();
    view.Frame(dt, acc / Rules.Dt, dt);
    tickMs += (b - a) / 1e3;
    viewMs += (Time.GetTicksUsec() - b) / 1e3;
    gpu += RenderingServer.ViewportGetMeasuredRenderTimeGpu(GetViewport().GetViewportRid());
    cpu += RenderingServer.ViewportGetMeasuredRenderTimeCpu(GetViewport().GetViewportRid());
    if (t < N("sec", 3)) return;
    double calls = RenderingServer.GetRenderingInfo(RenderingServer.RenderingInfo.TotalDrawCallsInFrame), tris = RenderingServer.GetRenderingInfo(RenderingServer.RenderingInfo.TotalPrimitivesInFrame);
    string[] steps = S("hide", "").Split(','); // hide=none,units,ground,...: one after the other
    GD.Print($"{(frames - 6) / t:0.0} fps, slowest {slowest * 1000:0} ms, rules {tickMs / frames:0.00} ms, view {viewMs / frames:0.00} ms, draw {cpu / frames:0.0} ms, "
      + $"gpu {gpu / frames:0.0} ms, {calls} calls, {tris / 1000:0}k triangles, {g.sim.list.Count} things, without {steps[step]}");
    if (++step < steps.Length) {
      view.Hide(steps[step]);
      t = slowest = tickMs = viewMs = cpu = gpu = 0;
      frames = 0;
      return;
    }
    if (o.TryGetValue("shot", out string? path)) {
      Image pic = GetViewport().GetTexture().GetImage();
      if (o.TryGetValue("crop", out string? c)) { // crop=x,y,w,h,size
        int[] q = Array.ConvertAll(c.Split(','), int.Parse);
        pic = pic.GetRegion(new Rect2I(q[0], q[1], q[2], q[3]));
        pic.Resize(q[2] * q[4], q[3] * q[4], Image.Interpolation.Nearest);
      }
      pic.SavePng(path);
    }
    GetTree().Quit();
    SetProcess(false);
  }
}
