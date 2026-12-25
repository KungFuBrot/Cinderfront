using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Reflection;
using Cinderfront.Core;
using Godot;

namespace Cinderfront;

/// <summary>
/// For development only: plays the whole program by itself from a list of steps and takes pictures.
/// Godot -- tour out=folder "do=wait:1;shot:home;call:SettingsPage;shot:settings;match:s,m,cauldron;steps:2000;select:s_worker;key:Q;click:600,400"
/// </summary>
public sealed partial class Tour(IEnumerable<string> args) : Node {
  readonly Dictionary<string, string> o = args.Where(a => a.Contains('=')).Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a[1]);
  readonly Queue<string> todo = new();
  Shell shell = null!;
  double wait = .5, slowest, sum, gpu, cpu, code;
  int frames;
  public override void _Ready() {
    GetWindow().Mode = Window.ModeEnum.Windowed;
    GetWindow().Size = new Vector2I(int.Parse(o.GetValueOrDefault("w", "1500")), int.Parse(o.GetValueOrDefault("h", "900")));
    foreach (string s in o.GetValueOrDefault("do", "").Split(';', StringSplitOptions.RemoveEmptyEntries)) todo.Enqueue(s.Trim());
    RenderingServer.ViewportSetMeasureRenderTime(GetViewport().GetViewportRid(), true);
    AddChild(shell = new Shell());
  }
  static double D(string s) => double.Parse(s, CultureInfo.InvariantCulture);
  public override void _Process(double dt) {
    if (frames++ > 3) {
      slowest = Math.Max(slowest, dt);
      sum += dt;
      Rid v = GetViewport().GetViewportRid();
      gpu += RenderingServer.ViewportGetMeasuredRenderTimeGpu(v);
      cpu += RenderingServer.ViewportGetMeasuredRenderTimeCpu(v) + RenderingServer.GetFrameSetupTimeCpu();
      code += Performance.GetMonitor(Performance.Monitor.TimeProcess) * 1000;
    }
    if ((wait -= dt) > 0) return;
    if (todo.Count == 0) { GetTree().Quit(); return; }
    string step = todo.Dequeue();
    string[] p = step.Split(':', 2), a = p.Length > 1 ? p[1].Split(',') : [];
    wait = .12;
    Sim? sim = shell.ses?.sim;
    switch (p[0]) {
      case "wait": wait = D(a[0]); break;
      case "shot": GetViewport().GetTexture().GetImage().SavePng($"{o["out"]}/{a[0]}.png"); break;
      case "fps":
        GD.Print($"{(frames - 4) / sum:0.0} fps, slowest {slowest * 1000:0} ms, {a.FirstOrDefault()}, scale {shell.view.gfx.Scale:0.00}, code {code / (frames - 4):0.0} ms (view {shell.view.took:0.0}, hud {shell.view.hudTook:0.0}), draw {cpu / (frames - 4):0.0} ms, gpu {gpu / (frames - 4):0.0} ms");
        frames = 0;
        slowest = sum = gpu = cpu = code = 0;
        break;
      case "call": {
        MethodInfo m = typeof(Shell).GetMethod(a[0], BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public)!;
        object?[] v = m.GetParameters().Select((q, i) => i + 1 >= a.Length ? q.DefaultValue : q.ParameterType == typeof(char) ? a[i + 1][0] : q.ParameterType == typeof(bool) ? a[i + 1] == "true" : (object?)a[i + 1]).ToArray();
        m.Invoke(shell, v);
        break;
      }
      case "match": shell.Start(new Skirmish(a[0][0], a[1][0], a[2], "normal")); wait = 2.5; break;
      case "mission": shell.Start(Campaign.Get(a[0])); wait = 2.5; break;
      case "field": shell.Start(new Proving('s')); wait = 2.5; break;
      case "arena": shell.Start(new Arena(new Core.Side { f = a[0][0], army = Arena.Draft(a[0][0], D(a[2]), new Random(4).NextDouble) }, new Core.Side { f = a[1][0], army = Arena.Draft(a[1][0], D(a[2]), new Random(5).NextDouble) }, a[3])); wait = 2.5; break;
      case "ai": shell.ses!.ais.Add(new Ai(sim!, 0, "normal")); break; // somebody has to play
      case "steps": for (int i = 0; i < (int)D(a[0]); i++) { shell.ses!.Step(); sim!.events.Clear(); } break;
      case "spawn": sim!.Spawn(a[0], (int)D(a[1]), D(a[2]), D(a[3])); break;
      case "build": sim!.Build(a[0], (int)D(a[1]), D(a[2]), D(a[3])); break;
      case "rich": { Player q = sim!.players[0]; q.res = [5000, 5000]; q.tier = 3; q.dev = true; break; }
      case "select": shell.hud!.Select(sim!.list.Where(e => e.kind != Kind.Node && !e.dead && e.pl == shell.hud.pl && e.def.id == a[0]).Take(a.Length > 1 ? (int)D(a[1]) : 1).Select(e => e.id).ToList()); break;
      case "look": (shell.view.lookX, shell.view.lookZ) = (D(a[0]), D(a[1])); if (a.Length > 2) shell.view.zoomT = shell.view.zoom = D(a[2]); break;
      case "mouse": Move(new((float)D(a[0]), (float)D(a[1]))); break;
      case "click": {
        Vector2 at = new((float)D(a[0]), (float)D(a[1]));
        Move(at);
        foreach (bool on in new[] { true, false }) Input.ParseInputEvent(new InputEventMouseButton {
          Position = at, GlobalPosition = at, ButtonIndex = a.Contains("right") ? MouseButton.Right : MouseButton.Left, Pressed = on, ShiftPressed = a.Contains("shift"),
        });
        break;
      }
      case "key": foreach (bool on in new[] { true, false }) Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = Enum.Parse<Key>(a[0]), Pressed = on, ShiftPressed = a.Contains("shift"), CtrlPressed = a.Contains("ctrl") }); break;
      case "scale": Gfx x = shell.view.gfx.Copy(); x.resolution = D(a[0]); shell.view.SetGfx(x); break;
      case "gfx": shell.view.SetGfx(Gfx.Preset(a[0])); break;
      case "hide": shell.view.Hide(a[0]); break;
      case "nohud": shell.hud!.Visible = a[0] != "on"; break;
      case "say": GD.Print($"tick {sim!.tick}, player {string.Join(" ", sim.players.Select(q => $"{q.f}:{sim.Units(q.id).Count}u{sim.Builds(q.id).Count}b"))}, ore {sim.players[0].res[0]:0}, result {shell.ses!.result?.win}"); break;
      default: GD.PrintErr("unknown step " + step); break;
    }
  }
  static void Move(Vector2 at) { Input.WarpMouse(at); Input.ParseInputEvent(new InputEventMouseMotion { Position = at, GlobalPosition = at }); }
}
