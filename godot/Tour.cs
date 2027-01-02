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
/// lazy=1 draws the 3D picture only for the shots, for machines without a graphics chip (together with --fixed-fps 10).
/// Godot -- tour out=folder "do=wait:1;shot:home;call:SettingsPage;shot:settings;match:s,m,cauldron;steps:2000;select:s_worker;key:Q;click:600,400"
/// </summary>
public sealed partial class Tour(IEnumerable<string> args) : Node {
  readonly Dictionary<string, string> o = args.Where(a => a.Contains('=')).Select(a => a.Split('=', 2)).ToDictionary(a => a[0], a => a[1]);
  readonly Queue<string> todo = new();
  Shell shell = null!;
  readonly AudioEffectCapture ear = new() { BufferLength = 8 };
  string? again;
  double wait = .5, slowest, sum, gpu, cpu, code;
  int frames;
  List<(string id, int slot, double side, double up, double reach)>? gauge;
  public override void _Ready() {
    GetWindow().Mode = Window.ModeEnum.Windowed;
    GetWindow().Size = new Vector2I(int.Parse(o.GetValueOrDefault("w", "1500")), int.Parse(o.GetValueOrDefault("h", "900")));
    foreach (string s in o.GetValueOrDefault("do", "").Split(';', StringSplitOptions.RemoveEmptyEntries)) todo.Enqueue(s.Trim());
    RenderingServer.ViewportSetMeasureRenderTime(GetViewport().GetViewportRid(), true);
    AddChild(shell = new Shell { only = System.Net.IPAddress.Loopback });
    AudioServer.AddBusEffect(0, ear);
  }
  static double D(string s) => double.Parse(s, CultureInfo.InvariantCulture);
  public override void _Process(double dt) {
    gauge?.AddRange(shell.view.Alignment());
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
    if (o.ContainsKey("lazy")) { // without a graphics chip: only the last pictures before a shot are really drawn
      bool shot = todo.Peek().StartsWith("shot");
      if (GetViewport().Disable3D == shot) {
        GetViewport().Disable3D = !shot;
        // nothing at all is drawn in between. Needs --fixed-fps, and that no particles live on the graphics chip
        RenderingServer.RenderLoopEnabled = shot;
        if (shot) { wait = 1.5 * dt; return; }
      }
    }
    string step = again ?? todo.Dequeue();
    again = null;
    string[] p = step.Split(':', 2), a = p.Length > 1 ? p[1].Split(',') : [];
    wait = .12;
    Sim? sim = shell.ses?.sim;
    switch (p[0]) {
      case "wait": wait = D(a[0]); break;
      case "until": // until:e_inq_jet,1 waits for the next shot of this weapon, 0 is the main one. The picture after it shows the flash
        if (!sim!.list.Any(q => q.def?.id == a[0] && shell.view.StateOf(q.id) is State w && w.arms.Count > (int)D(a[1]) && w.arms[(int)D(a[1])].last >= shell.view.time - .02)) { again = step; wait = 0; }
        break;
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
      case "feud": shell.Start(new Arena(new Core.Side { f = a[0][0] }, new Core.Side { f = a[1][0] }, a[2], true, true)); wait = 2.5; break;
      case "ai": shell.ses!.ais.Add(new Ai(sim!, 0, "normal")); break; // somebody has to play
      case "steps": for (int i = 0; i < (int)D(a[0]); i++) { shell.ses!.Step(); sim!.events.Clear(); } break;
      case "spawn": sim!.Spawn(a[0], (int)D(a[1]), D(a[2]), D(a[3])); break;
      case "cast": foreach (Entity q in sim!.list.Where(q => q.def?.id == a[0] && !q.dead).Take(1).ToArray()) { sim.players[q.pl].know.Add(a[1]); sim.UseAbility([q.id], a[1], D(a[2]), D(a[3])); } break;
      case "fell": foreach (Entity q in sim!.list.Where(q => q.def?.id == a[0] && !q.dead).ToArray()) sim.Kill(q); break; // see how they go down
      case "march": sim!.Command(sim.list.Where(q => q.Unit && !q.dead).ToList(), Do.Move, D(a[0]), D(a[1])); break;
      case "build": sim!.Build(a[0], (int)D(a[1]), D(a[2]), D(a[3])); break;
      case "site": { // a building that is not finished yet: how far it is
        Entity q = sim!.Build(a[0], (int)D(a[1]), D(a[2]), D(a[3]));
        q.prog = D(a[4]);
        q.born = sim.tick - (int)(q.prog * q.def.t * Rules.Tick);
        break;
      }
      case "raise": // raise:2,.5 starts half way to tier II, raise:2,.5,still stays there
        if (a.Length > 2) { foreach (Entity q in sim!.list.Where(q => q.jobs is [{ tier: > 0 }, ..])) (q.tier, q.jobs[0].t) = ((int)D(a[0]) - 1, D(a[1]) * q.jobs[0].T); break; }
        foreach (Entity q in sim!.list.Where(q => q.def is { hq: true } && q.Building).ToArray()) q.jobs.Insert(0, new Job { tier = (int)D(a[0]), t = D(a[1]) * 100, T = 100 }); break;
      case "zoo": { // on the proving ground: one of everything there is, houses in the air included
        int k = 0;
        foreach (Def d in Data.All.Values) {
          if (d.cost == null || d.kind is not ("u" or "b")) continue;
          double x = 6 + k % 14 * 5.6, y = 6 + k / 14 * 6;
          k++;
          int me = Proving.Owner("smre".Contains(d.F) ? d.F : 's', 0);
          if (d.building) sim!.Build(d, me, Math.Floor(x) + .5 * (d.size % 2), Math.Floor(y) + .5 * (d.size % 2)); else sim!.Spawn(d, me, x, y);
        }
        GD.Print($"fps - {k} different things");
        break;
      }
      case "pod": sim!.drops.Add(new Drop { def = Data.All[a[0]].id, pl = (int)D(a[1]), x = D(a[2]), y = D(a[3]), at = sim.tick + 40, id = 90000 + sim.tick }); break;
      case "cargo": foreach (Entity q in sim!.list.Where(q => q.def is { worker: true })) { q.load = 5; } break;
      case "tiers": foreach (Entity q in sim!.list.Where(q => q.def is { hq: true })) q.tier = (int)D(a[0]); break;
      case "rich": { Player q = sim!.players[0]; q.res = [5000, 5000]; q.tier = 3; q.dev = true; break; }
      case "nodev": foreach (Player q in sim!.players) q.dev = false; break; // everything takes as long as in a real match
      case "rise": foreach (Entity q in sim!.list.Where(q => q.def?.id == a[0]).ToArray()) sim.TakeOff(q.id); break;
      case "speed": shell.haste = D(a[0]); break;
      case "select": shell.hud!.Select(sim!.list.Where(e => e.kind != Kind.Node && !e.dead && e.pl == shell.hud.pl && e.def.id == a[0]).Take(a.Length > 1 ? (int)D(a[1]) : 1).Select(e => e.id).ToList()); break;
      case "look": (shell.view.lookX, shell.view.lookZ) = (D(a[0]), D(a[1])); if (a.Length > 2) shell.view.zoomT = shell.view.zoom = D(a[2]); break;
      case "watch": { // the camera goes to the first of its kind: watch:s_hq,12
        if (sim!.list.FirstOrDefault(q => q.def?.id == a[0] && !q.dead) is not Entity q) { GD.PrintErr($"ERROR no {a[0]} at tick {sim.tick}"); break; }
        (shell.view.lookX, shell.view.lookZ) = (q.x, q.y);
        shell.view.zoomT = shell.view.zoom = D(a[1]);
        break;
      }
      case "mouse": Move(new((float)D(a[0]), (float)D(a[1]))); break;
      case "click": {
        Vector2 at = new((float)D(a[0]), (float)D(a[1]));
        Move(at);
        foreach (bool on in new[] { true, false }) Input.ParseInputEvent(new InputEventMouseButton {
          Position = at, GlobalPosition = at, ButtonIndex = a.Contains("right") ? MouseButton.Right : MouseButton.Left, Pressed = on, ShiftPressed = a.Contains("shift"),
        });
        break;
      }
      case "touch": Input.ParseInputEvent(new InputEventScreenTouch { Index = (int)D(a[0]), Position = new((float)D(a[1]), (float)D(a[2])), Pressed = a[3] == "down" }); break;
      case "slide": Input.ParseInputEvent(new InputEventScreenDrag { Index = (int)D(a[0]), Position = new((float)D(a[1]), (float)D(a[2])) }); break;
      case "cam": GD.Print($"fps - camera {shell.view.lookX:0.0},{shell.view.lookZ:0.0} zoom {shell.view.zoomT:0.0}"); break;
      case "key": foreach (bool on in new[] { true, false }) Input.ParseInputEvent(new InputEventKey { PhysicalKeycode = Enum.Parse<Key>(a[0]), Pressed = on, ShiftPressed = a.Contains("shift"), CtrlPressed = a.Contains("ctrl") }); break;
      case "scale": { Gfx x = shell.view.gfx.Copy(); x.resolution = D(a[0]); shell.view.SetGfx(x); break; }
      case "gfx": shell.view.SetGfx(Gfx.Preset(a[0])); break;
      case "weather": shell.view.forced = a.Length < 4 ? null : new View.Sky4 { hour = D(a[0]), cloud = D(a[1]), rain = D(a[2]), wind = D(a[3]) }; break; // weather:hour,clouds,rain,wind, weather:off lets it go on
      case "hide": shell.view.Hide(a[0]); break;
      case "signals": // as in a match between two people
        (sim!.players[0].color, sim.players[4].color) = (0xf00020, 0x1c74ff);
        shell.view.Signal(true);
        break;
      case "arms": { // everybody against targets all around, a few seconds long: how far barrel and line of fire are apart. arms:s or arms:s_gun
        char f = a[0][0];
        int me = Proving.Owner(f, 0), foe = Proving.Owner(f == 's' ? 'm' : 's', 1), k = 0;
        foreach (Def d in Data.All.Values.Where(d => d.F == f && d.w != null && (d.guns != null || d.w[0].rg > 1) && (a[0].Length == 1 || d.id == a[0]))) {
          double x = 14 + k % 4 * 17, y = 14 + k / 4 * 15;
          k++;
          Entity u = d.building ? sim!.Build(d, me, Math.Floor(x) + .5 * (d.size % 2), Math.Floor(y) + .5 * (d.size % 2)) : sim!.Spawn(d, me, x, y);
          double far = Math.Min(7, Math.Max(3, d.w![0].rg * .8)) + d.r;
          for (int i = 0; i < 7; i++) sim.Spawn(i % 2 == 0 && d.w[0].air ? "e_wing" : "s_tank", foe, x + Math.Cos(i * .9) * far, y + Math.Sin(i * .9) * far);
        }
        foreach (Player q in sim!.players) q.undying = true;
        gauge = [];
        break;
      }
      case "gauge": // what came out of it
        foreach (var l in gauge!.GroupBy(q => (q.id, q.slot)).OrderBy(q => q.Key.id)) {
          double Worst(Func<(string id, int slot, double side, double up, double reach), double> v) => l.Select(q => Math.Abs(v(q))).Order().ElementAt((int)(l.Count() * .95));
          GD.Print($"fps - {(Worst(q => q.side) > 3 || Worst(q => q.up) > 4 ? "OFF" : "ok ")} {l.Key.id} {l.Key.slot}: {l.Count()} pictures, to the side {Worst(q => q.side):0.0}, up {Worst(q => q.up):0.0} degrees");
        }
        if (a.Contains("list")) foreach (var q in gauge!) GD.Print($"fps - {q.id} {q.slot}: to the side {q.side:0.0}, up {q.up:0.0} degrees, {q.reach:0.0} away"); // every single shot
        gauge = null;
        break;
      case "soles": // how far the lowest point of everybody who walks is from the ground, over a few steps
        foreach (Model M in Model.All.Where(M => M.rig.feet.Length > 0)) {
          var low = Enumerable.Range(0, 60).Select(i => M.Bounds(M.rig.Solve(M.anim, new Pose { t = 1.2 + i * .02, w = i * .05, mv = 1 }, 0, 0, 0, 0, 1)).lo.Y).ToArray();
          GD.Print($"fps - {M.id} {low.Min():0.000} to {low.Max():0.000}");
        }
        break;
      case "nohud": shell.hud!.Visible = a[0] != "on"; break;
      case "listen": { // how loud it was since the last time
        int n = ear.GetFramesAvailable();
        double l = 0, r = 0, peak = 0;
        foreach (Vector2 q in n > 0 ? ear.GetBuffer(n) : []) { l += q.X * q.X; r += q.Y * q.Y; peak = Math.Max(peak, Math.Max(Math.Abs(q.X), Math.Abs(q.Y))); }
        double seconds = n / AudioServer.GetMixRate();
        l = Math.Sqrt(l / Math.Max(1, n));
        r = Math.Sqrt(r / Math.Max(1, n));
        GD.Print($"fps - {a.FirstOrDefault()}: {seconds:0.00} s, left {l:0.0000}, right {r:0.0000}, peak {peak:0.00}");
        break;
      }
      case "rec": { // what was heard since the last time, as a file
        int n = ear.GetFramesAvailable();
        using System.IO.BinaryWriter w = new(System.IO.File.Create($"{o["out"]}/{a[0]}.raw"));
        foreach (Vector2 q in n > 0 ? ear.GetBuffer(n) : []) { w.Write(q.X); w.Write(q.Y); }
        break;
      }
      case "sound": Sound.Play(a[0], a.Length > 1 ? D(a[1]) : 1, a.Length > 2 ? D(a[2]) : 0); break;
      case "voice": GD.Print($"fps - voice {a[0]} {a[1]}: {Voice.Say(a[0], a[1], true)}"); break;
      case "load": Voice.Load(a[0][0]); break;
      case "heat": Music.Heat(D(a[0])); break;
      case "mix":
        GD.Print($"fps - {a.FirstOrDefault()} battle {Music.BattleLevel:0.00}, voice {Voice.Mouth:0.00}, story {Voice.Bookmark:0.00}");
        break;
      case "seek": GD.Print($"fps - music at {Music.Seek(D(a[0])):0.00} s"); break;
      case "music": Music.volume = D(a[0]); break;
      case "tales": Voice.tales = a[0] == "on"; break;
      case "levels": // Set the four sliders for a listening test without changing the saved settings.
        Sound.volume = D(a[0]);
        Sound.ambience = D(a[1]);
        Music.volume = D(a[2]);
        Sound.speech = D(a[3]);
        break;
      case "sel": GD.Print($"fps - {a.FirstOrDefault()}: " + string.Join(", ", sim!.list.Where(e => e.sel).Take(4).Select(e => $"{e.def?.id ?? e.t} hp {e.hp:0} orders [{string.Join(" ", e.q.Select(q => q.t + (q.def != null ? ":" + q.def : "")))}] jobs [{string.Join(" ", e.jobs.Select(j => j.u ?? j.up ?? j.ab ?? "tier" + j.tier))}]")) + $", {sim.list.Count(e => e.sel)} selected, paused {shell.Paused}"); break;
      case "at": { // clicks on a place of the map: at:20,20,right
        if (shell.view.Screen(D(a[0]), shell.view.GroundY(D(a[0]), D(a[1])), D(a[1])) is not Vector2 q) break;
        float k = GetWindow().ContentScaleFactor;
        todo.Enqueue($"click:{(q.X * k).ToString(CultureInfo.InvariantCulture)},{(q.Y * k).ToString(CultureInfo.InvariantCulture)}{(a.Length > 2 ? "," + string.Join(",", a.Skip(2)) : "")}");
        for (int i = 0; i < todo.Count - 1; i++) todo.Enqueue(todo.Dequeue());
        break;
      }
      case "deeds": { // on the proving ground: every ability, favour and super unit of a faction at once
        char f = a[0][0];
        int me = Proving.Owner(f, 0), foe = Proving.Owner('s', 1), k = 0;
        List<(int id, string ab, double x, double y)> later = [];
        foreach (Def d in Data.All.Values.Where(d => d.F == f && d.ab != null && !d.special)) foreach (string ab in d.ab!) {
          double x = 24 + k % 6 * 7, y = 22 + k / 6 * 9;
          k++;
          if (d.building && !Proving.Room(sim!, d, x, y)) continue;
          Entity u = d.building ? sim!.Build(d, me, x + .5 * (d.size % 2), y + .5 * (d.size % 2)) : sim!.Spawn(d, me, x, y);
          for (int i = 0; i < 4; i++) sim.Spawn(i == 3 ? "m_claw" : "s_gun", foe, x + 3 + i * .7, y + i % 2);
          later.Add((u.id, ab, x + 3.5, y));
        }
        foreach (Def d in Data.Buildable(f).Where(d => d.cradle)) if (Proving.Room(sim!, d, 60, 60)) {
          sim!.players[me].dev = false; // slowly, to see it being put together
          sim.players[me].res = [9000, 9000];
          sim.Train(sim.Build(d, me, 60, 60).id, Data.Trains(d.id)[0].id);
        }
        sim!.Vision();
        CreateTween().TweenCallback(Callable.From(() => {
          foreach (var (id, ab, x, y) in later) sim.UseAbility([id], ab, x, y);
          double at = 40;
          foreach (Ability A in Data.Specials(f)) sim.Special(me, A.id, at += 6, 36);
        })).SetDelay(.6);
        break;
      }
      case "vsync": DisplayServer.WindowSetVsyncMode(Enum.Parse<DisplayServer.VSyncMode>(a[0])); if (a.Length > 1) Engine.MaxFps = (int)D(a[1]); GD.Print($"fps - {DisplayServer.WindowGetVsyncMode()} {Engine.MaxFps} {DisplayServer.ScreenGetRefreshRate()}"); break;
      case "ask": shell.ses!.Ask(("Osric Vahl", "s_ship"), "Uncouple the third wagon, and I will have ore and aether dropped for you. The train will be lighter, too. Nobody needs to know what was in it.", "Uncouple it", "It stays on the train", i => GD.Print($"fps - answer {i}")); break;
      case "tell": shell.ses!.Say(("Lieutenant Oro", "e_guard"), "... Keep firing."); break;
      case "skip": for (int i = 0; i < 12; i++) typeof(Shell).GetMethod("NextLine", BindingFlags.Instance | BindingFlags.NonPublic)!.Invoke(shell, []); break;
      case "story": GD.Print($"fps - {shell.ses!.time:0.0} s: speaking {Voice.Speaking}, {typeof(Shell).GetField("talkWho", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(shell) switch { Label l => l.Text, _ => "" }}"); break;
      case "done": shell.ses!.Done(a[0]); break;
      case "failed": shell.ses!.Fail(a[0]); break;
      // two programs on this machine: one opens a game, the other joins
      case "line": shell.badLine = new Net.BadLine(D(a[0]), D(a[1]), D(a[2])); break;
      case "join": if (shell.room!.Games().FirstOrDefault().game is Net.Link.Found g) { shell.room.Join(g); Call("TablePage"); } else GD.PrintErr("ERROR no game found"); break;
      case "side": shell.room!.Choose(a[0][0]); break;
      case "ready": shell.room!.SetReady(true); break;
      case "codeout": System.IO.File.WriteAllText($"{o["out"]}/{a[0]}.txt", shell.room!.Code()); break;
      case "codein": GD.Print($"fps - code: {shell.room!.Take(System.IO.File.ReadAllText($"{o["out"]}/{a[0]}.txt")) ?? "taken"}"); break;
      case "both": // two computer players on both machines, for a match in which a lot happens
        shell.prepare = q => { for (int i = 0; i < 2; i++) { q.ais.Add(new Ai(q.sim, i, "hard")); q.sim.players[i].res = [3000, 3000]; } shell.speed = a.Length > 0 ? D(a[0]) : 1; };
        break;
      case "order": { // everybody marches over there, as if clicked
        Entity[] us = sim!.Units(shell.hud!.pl, u => !u.def.worker).ToArray();
        Act act = new() { what = Ask.Order, order = Do.Attackmove, ids = us.Select(u => u.id).ToArray(), x = D(a[0]), y = D(a[1]) };
        if (shell.Wire is Net.Lockstep l) l.Give(act); else sim.Run(shell.hud.pl, act);
        break;
      }
      case "wire": {
        Net.Lockstep? l = shell.Wire;
        GD.Print($"fps - {a.FirstOrDefault()} together {shell.room?.Together}, tick {sim?.tick}, broken {l?.Broken}, ahead {l?.Delay}, waits {l?.Waits}, ping {shell.room?.link.Ping * 1000:0} ms, {string.Join(" ", sim!.players.Select(q => $"{q.f}{sim.Units(q.id).Count}+{sim.Builds(q.id).Count}"))}, "
          + $"result {shell.ses!.result?.win} {shell.ses.result?.why}");
        break;
      }
      case "win": shell.ses!.Win(); break;
      case "lose": shell.ses!.Lose("Test"); break;
      case "say": GD.Print($"tick {sim!.tick}, player {string.Join(" ", sim.players.Select(q => $"{q.f}:{sim.Units(q.id).Count}u{sim.Builds(q.id).Count}b"))}, ore {sim.players[0].res[0]:0}, result {shell.ses!.result?.win}"); break;
      default: GD.PrintErr("unknown step " + step); break;
    }
  }
  void Call(string n) => typeof(Shell).GetMethod(n, BindingFlags.Instance | BindingFlags.NonPublic)!.Invoke(shell, []);
  static void Move(Vector2 at) { Input.WarpMouse(at); Input.ParseInputEvent(new InputEventMouseMotion { Position = at, GlobalPosition = at }); }
}
