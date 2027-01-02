using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>Colours and surfaces of a landscape.</summary>
public sealed record Scenery(int fog, int sun, double sunI, int sky, int gnd, int rim, Vector3 a, Vector3 b, Vector3 c, Vector3 cliff, string[] tiles, Vector3 abyss, int dust);

/// <summary>
/// Draws a match. It only reads from the simulation and never changes it. This file holds the scene, the camera and the frame; the rest is
/// spread over View.*.cs: ground, nature, units, effects, events.
/// </summary>
public sealed partial class View : Node3D {
  public Sim sim = null!;
  public int pl;
  /// <summary>Everything is visible: arena, proving ground.</summary>
  public bool reveal;
  /// <summary>What the camera looks at, its distance, and the distance it is moving to.</summary>
  public double lookX = 20, lookZ = 20, zoom = 34, zoomT = 34;
  public double time, alpha;
  double shake;
  /// <summary>How much the camera may shake, 0 to 1.</summary>
  public double shakeK = 1;
  public Gfx gfx = Gfx.Preset("mid");
  public Camera3D cam = null!;
  Scenery th = null!;
  DirectionalLight3D sun = null!, rim = null!;
  Godot.Environment env = null!;
  Node3D world = null!;
  ShaderMaterial unitMat = null!, fleshMat = null!, unitShade = null!, fleshShade = null!, ghostMat = null!, ghostFlesh = null!, screenMat = null!;
  readonly List<ShaderMaterial> mats = [];
  ColorRect screen = null!;
  readonly Dictionary<string, Batch> batches = [];
  Bones bones = null!;
  readonly Dictionary<int, State> states = [];
  Particles pAdd = null!, pSmoke = null!;
  Beams beams = null!;
  Sheet rings = null!, waveSheet = null!, burnSheet = null!, poolSheet = null!, domeSheet = null!;
  readonly List<Wave> waves = [];
  readonly List<Burn> scorch = [];
  List<Pool> glows = [];
  readonly List<Bubble> bubbles = [];
  readonly List<Flyer> flyers = [];
  readonly List<Push> shocks = [];
  readonly List<Later> queue = [];
  readonly List<Slug> slugs = [];
  readonly List<Sprout> sprouts = [];
  readonly List<Cloud> mush = [];
  readonly List<Blip> marks = [];
  readonly List<Corpse> corpses = [];
  readonly Vector4[] fires = new Vector4[6];
  readonly Vector3[] fireColors = new Vector3[6];
  // the searchlights of this frame, see LAMPS in unit.gdshaderinc
  const int Lamps = 3;
  readonly List<(Vector3 at, Vector3 ray, double reach, double wide, Rgb c)> lamps = [];
  readonly Vector4[] lampAt = new Vector4[Lamps], lampRay = new Vector4[Lamps];
  readonly Vector3[] lampColors = new Vector3[Lamps];
  double white;
  static readonly Dictionary<string, Texture2D> tex = [];
  public static Texture2D Tex(string n) => tex.TryGetValue(n, out Texture2D? t) ? t : tex[n] = ResourceLoader.Load<Texture2D>($"res://assets/textures/{n}.png");

  static Vector3 V(double x, double y, double z) => new((float)x, (float)y, (float)z);
  static readonly Dictionary<string, Scenery> Themes = new() {
    // a, b: darkest and brightest ground; c: brightest tone of the second surface; tiles: ground, second surface, cliffs
    ["ash"] = new(0x1d120c, 0xffb070, 3.1, 0x8a6a58, 0x2a1710, 0x4a78b0, V(.022, .016, .013), V(.2, .142, .108), V(.215, .142, .1), V(.2, .14, .11), ["dirt", "plates", "rock"],
      V(1, .32, .06), 0xffa060),
    ["rot"] = new(0x0f150e, 0xd8e0a0, 2.6, 0x66805a, 0x1a2012, 0x9a5ab0, V(.01, .015, .008), V(.14, .165, .07), V(.17, .135, .075), V(.15, .15, .115), ["grass", "litter", "rock"],
      V(.35, .9, .15), 0xb8ff80),
    ["aether"] = new(0x0e0f1e, 0xb8c8ff, 2.8, 0x5c68a0, 0x1a1428, 0xc07040, V(.014, .015, .024), V(.11, .116, .165), V(.125, .132, .185), V(.1, .105, .155), ["dirt", "slab", "rock"],
      V(.45, .3, 1), 0x90b0ff),
  };
  static Color Hex(int c) => new((c >> 16 & 255) / 255f, (c >> 8 & 255) / 255f, (c & 255) / 255f);

  // ---------- setting up ----------
  public override void _Ready() {
    cam = new Camera3D { Fov = 38, Near = 1, Far = 160, Current = true };
    AddChild(cam);
    env = new Godot.Environment {
      BackgroundMode = Godot.Environment.BGMode.Color, AmbientLightSource = Godot.Environment.AmbientSource.Sky, AmbientLightSkyContribution = 1, AmbientLightEnergy = .75f,
      ReflectedLightSource = Godot.Environment.ReflectionSource.Sky, TonemapMode = Godot.Environment.ToneMapper.Aces, TonemapExposure = 1.157f, TonemapWhite = 16,
      FogEnabled = true, FogMode = Godot.Environment.FogModeEnum.Depth, FogDepthCurve = 1, FogLightEnergy = 1, FogDensity = 1, FogSkyAffect = 0, FogSunScatter = 0,
      GlowBlendMode = Godot.Environment.GlowBlendModeEnum.Additive, GlowHdrThreshold = .9f, GlowIntensity = .5f, GlowStrength = 1f, GlowHdrScale = 2,
      Sky = new Sky { SkyMaterial = new ShaderMaterial { Shader = Load("sky") }, RadianceSize = Sky.RadianceSizeEnum.Size128, ProcessMode = Sky.ProcessModeEnum.Quality },
    };
    AddChild(new WorldEnvironment { Environment = env });
    sun = new DirectionalLight3D { DirectionalShadowMode = DirectionalLight3D.ShadowMode.Orthogonal, ShadowBias = .05f, ShadowNormalBias = 1.2f, LightAngularDistance = 0 };
    rim = new DirectionalLight3D { LightEnergy = 1.5f / 3.1416f, ShadowEnabled = false, LightCullMask = 1 }; // ground and plants reckon it themselves, that is cheaper
    AddChild(sun);
    AddChild(rim);
    rim.LookAtFromPosition(new Vector3(-20, 14, -30), Vector3.Zero);
    CanvasLayer top = new() { Layer = -1 };
    screenMat = new ShaderMaterial { Shader = Load("screen") };
    screen = new ColorRect { Material = screenMat, MouseFilter = Control.MouseFilterEnum.Ignore, Visible = false };
    screen.SetAnchorsPreset(Control.LayoutPreset.FullRect);
    top.AddChild(screen);
    AddChild(top);
  }
  static Shader Load(string n) => ResourceLoader.Load<Shader>($"res://shaders/{n}.gdshader");
  /// <summary>A material that knows the fog of war, the noise and the time.</summary>
  ShaderMaterial Make(string shader, bool light = false) {
    ShaderMaterial m = new() { Shader = Load(shader) };
    m.SetShaderParameter("fow", fowTex);
    m.SetShaderParameter("noise_tex", Tex("noise"));
    m.SetShaderParameter("map_size", sim.N);
    if (light) {
      m.SetShaderParameter("sky_color", Hex(th.sky));
      m.SetShaderParameter("ground_color", Hex(th.gnd));
      m.SetShaderParameter("hemisphere", 1.5f / 3.1416f);
      m.SetShaderParameter("rim_color", Hex(th.rim));
      m.SetShaderParameter("rim_dir", new Vector3(-20, 14, -30).Normalized());
    }
    mats.Add(m);
    return m;
  }

  /// <summary>Bands in the colour of the player on every unit.</summary>
  public void Signal(bool on) { foreach (ShaderMaterial m in new[] { unitMat, fleshMat }) m.SetShaderParameter("signals", on); }
  /// <summary>Builds the scene of a match. duel: between people, so that units carry bands in the colour of their side.</summary>
  public void Show(Sim s, int player, bool duel = false) {
    sim = s;
    pl = player;
    world?.QueueFree();
    world = new Node3D();
    AddChild(world);
    batches.Clear();
    mats.Clear();
    states.Clear();
    foreach (System.Collections.IList l in new System.Collections.IList[] { waves, scorch, glows, bubbles, flyers, shocks, queue, slugs, sprouts, mush, marks, corpses, pods }) l.Clear();
    white = shake = 0;
    th = Themes[s.map.theme];
    env.BackgroundColor = Hex(th.fog).Darkened(.45f);
    env.FogLightColor = Hex(th.fog);
    sun.LightColor = Hex(th.sun);
    sun.LightEnergy = (float)(th.sunI / PI);
    rim.LightColor = Hex(th.rim);
    MakeFow();
    bones = new Bones(32);
    string lean = gfx.surface > 0 ? "" : "_lean";
    unitMat = UnitMaterial("unit" + lean);
    fleshMat = UnitMaterial("flesh" + lean);
    unitShade = new ShaderMaterial { Shader = Load("shade") };
    fleshShade = new ShaderMaterial { Shader = Load("shade_flesh") };
    foreach (ShaderMaterial m in new[] { unitShade, fleshShade }) m.SetShaderParameter("bones", bones.tex);
    ghostMat = GhostMaterial("ghost");
    ghostFlesh = GhostMaterial("ghost_flesh");
    Signal(duel);
    MakeGround(lean);
    MakePlants();
    MakeRain();
    Fauna();
    ShaderMaterial matter = new() { Shader = Load("particles_matter") };
    matter.SetShaderParameter("atlas", Tex("fx"));
    pAdd = new Particles(world, 3500, true, new ShaderMaterial { Shader = Load("particles_light") }, GroundY);
    pSmoke = new Particles(world, 3000, false, matter, GroundY);
    beams = new Beams(world, Make("beam"), 500);
    rings = new Sheet(world, Disc(.86f, 36), new ShaderMaterial { Shader = Load("ring") }, 300, 2);
    waveSheet = new Sheet(world, Disc(.3f, 56), Make("wave"), 60, 3);
    burnSheet = new Sheet(world, Disc(.001f, 24), Make("burn"), 90, 1);
    poolSheet = new Sheet(world, Disc(.001f, 20), new ShaderMaterial { Shader = Load("pool") }, 130, 2);
    domeSheet = new Sheet(world, new SphereMesh { Radius = 1, Height = 1, IsHemisphere = true, RadialSegments = 32, Rings = 12 }, Make("dome"), 40, 4);
    SetGfx(gfx);
    UpdateFow(true);
  }
  ShaderMaterial UnitMaterial(string shader) {
    ShaderMaterial m = Make(shader, true);
    m.SetShaderParameter("bones", bones.tex);
    m.SetShaderParameter("wear_tex", Tex("wear"));
    return m;
  }
  // Two turns: first the depth, then the picture
  ShaderMaterial GhostMaterial(string shader) {
    ShaderMaterial first = UnitMaterial(shader + "_depth"), then = UnitMaterial(shader);
    first.RenderPriority = 1;
    then.RenderPriority = 2;
    first.NextPass = then;
    return first;
  }
  /// <summary>A flat ring around the middle, from inner to 1.</summary>
  static ArrayMesh Disc(float inner, int seg) {
    Vector3[] p = new Vector3[(seg + 1) * 2];
    int[] idx = new int[seg * 6];
    for (int i = 0; i <= seg; i++) {
      float a = i / (float)seg * MathF.Tau, c = MathF.Cos(a), s = MathF.Sin(a);
      p[i * 2] = new(c * inner, 0, s * inner);
      p[i * 2 + 1] = new(c, 0, s);
      if (i == seg) break;
      int o = i * 6, k = i * 2;
      (idx[o], idx[o + 1], idx[o + 2], idx[o + 3], idx[o + 4], idx[o + 5]) = (k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    Godot.Collections.Array a2 = [];
    a2.Resize((int)Mesh.ArrayType.Max);
    a2[(int)Mesh.ArrayType.Vertex] = p;
    a2[(int)Mesh.ArrayType.Index] = idx;
    ArrayMesh m = new();
    m.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a2);
    return m;
  }

  /// <summary>Graphics settings, see Gfx.cs.</summary>
  public void SetGfx(Gfx g) {
    bool surface = g.surface != gfx.surface, nature = g.nature != gfx.nature;
    gfx = g;
    Viewport v = GetViewport();
    v.Scaling3DScale = (float)g.Scale;
    v.Msaa3D = g.edges switch { 3 => Viewport.Msaa.Msaa4X, 2 => Viewport.Msaa.Msaa2X, _ => Viewport.Msaa.Disabled };
    v.ScreenSpaceAA = g.edges == 1 ? Viewport.ScreenSpaceAAEnum.Fxaa : Viewport.ScreenSpaceAAEnum.Disabled;
    sun.ShadowEnabled = g.shadows > 0;
    RenderingServer.DirectionalShadowAtlasSetSize(Gfx.ShadowSize[g.shadows], false);
    RenderingServer.DirectionalSoftShadowFilterSetQuality(RenderingServer.ShadowQuality.Hard); // the softer kinds scatter dots over everything that lies in the shade
    env.GlowEnabled = g.glow > 0;
    if (sim == null) return;
    pAdd.keep = pSmoke.keep = Gfx.Particles[g.effects];
    dust.Visible = g.effects > 0;
    if (nature) { plantKey = ""; Fauna(); }
    if (!surface) return;
    string lean = g.surface > 0 ? "" : "_lean";
    unitMat.Shader = Load("unit" + lean);
    fleshMat.Shader = Load("flesh" + lean);
    groundMat.Shader = Load("ground" + lean);
  }

  /// <summary>For measuring: leaves something out.</summary>
  public void Hide(string what) {
    foreach (Bed b in beds.Values) b.node.Visible = !what.Contains("plants");
    foreach (Node n in world.GetChildren()) if (n is MeshInstance3D m) m.Visible = !what.Contains("ground");
    hideUnits = what.Contains("units");
    env.GlowEnabled = !what.Contains("glow") && gfx.glow > 0;
    sun.ShadowEnabled = !what.Contains("shadow") && gfx.shadows > 0;
    rim.Visible = !what.Contains("rim");
    GetViewport().Scaling3DScale = (float)gfx.Scale * (what.Contains("half") ? .5f : 1);
    screenOff = what.Contains("screen");
    string lean = gfx.surface > 0 && !what.Contains("lean") ? "" : "_lean";
    unitMat.Shader = Load("unit" + lean);
    fleshMat.Shader = Load("flesh" + lean);
    groundMat.Shader = Load("ground" + lean);
  }
  bool screenOff;
  /// <summary>Milliseconds of the last pictures, for measuring.</summary>
  public double took, hudTook;
  /// <summary>
  /// Automatic resolution: watches how long pictures take and draws fewer or more pixels. Half a second is measured at a time, and it only goes
  /// up again after a while, so that it does not swing back and forth.
  /// </summary>
  public void Pace(double dt) {
    if (gfx.resolution > 0) return;
    paceT += dt;
    paceN++;
    if (paceT < .5) return;
    double fps = paceN / paceT, want = Engine.MaxFps is > 0 and < 34 ? Engine.MaxFps * .8 : 27; // a sharp picture is worth more than a few more of them
    (paceT, paceN) = (0, 0);
    double next = fps < want ? Max(.85, gfx.auto - .05) : fps > want * 1.3 && ++paceUp > 6 ? Min(1, gfx.auto + .05) : gfx.auto;
    if (next == gfx.auto) return;
    paceUp = 0;
    gfx.auto = next;
    GetViewport().Scaling3DScale = (float)next;
  }
  double paceT;
  int paceN, paceUp;
  bool hideUnits;

  // ---------- drawing models ----------
  public Batch Get(string id) {
    if (batches.TryGetValue(id, out Batch? b)) return b;
    Model m = Model.Get(id);
    return batches[id] = new Batch(m, world, m.flesh ? fleshMat : unitMat, m.flesh ? fleshShade : unitShade);
  }
  /// <summary>The same model, but see-through.</summary>
  Batch Ghost(Batch b) {
    string id = b.M.id + "~";
    return batches.TryGetValue(id, out Batch? g) ? g : batches[id] = new Batch(b.M, world, b.M.flesh ? ghostFlesh : ghostMat) { ghost = true };
  }
  /// <summary>Poses a model and puts it into the world. tilt: around its own axis; lx, lz: lean of the whole body in the world.</summary>
  public static Mat[] Solve(Batch b, double x, double y, double z, double yaw, double s, Pose? u = null, double tilt = 0, double lx = 0, double lz = 0)
    => b.M.rig.Solve(b.M.anim, u, x, y, z, yaw, s, tilt, lx, lz);
  public void Put(Batch b, Mat[] m, Rgb team, double cut = 999, double flash = 0, double mode = 0, double seed = 0) {
    if (bones.Add(b.M.rig, m) is not (>= 0 and int first)) return; // far more than any battle has
    teamArr[0] = team.r;
    teamArr[1] = team.g;
    teamArr[2] = team.b;
    if (mode is > 1.5 and < 4.5) b = Ghost(b); // plans and cloaked units
    b.Put(first, teamArr, cut, flash, mode, seed);
  }
  readonly float[] teamArr = new float[3];
  readonly Dictionary<int, Rgb> teamCols = [];
  /// <summary>Colour of a player on his units.</summary>
  public Rgb TeamCol(int p) {
    if (p < 0) return new(.6, .5, .4);
    int c = sim.players[p].color >= 0 ? sim.players[p].color : Data.Factions[sim.players[p].f].color;
    return teamCols.TryGetValue(c, out Rgb t) ? t : teamCols[c] = Rgb.Hex(c);
  }
  // Finer models when the camera is close, coarser ones when a big battle would exceed the budget of corners
  void PickLods() {
    double px = Density * GetViewport().Scaling3DScale;
    var (fine, mid, max) = Gfx.ModelsAt[gfx.models];
    int want = px > fine ? 2 : px > mid ? 1 : 0;
    List<Batch> l = [];
    double sum = 0;
    foreach (Batch b in batches.Values) if (b.n > 0) { b.want = want; l.Add(b); sum += (double)b.n * b.M.verts[want]; }
    while (sum > max) {
      Batch? big = null;
      double most = 0;
      foreach (Batch b in l) if (b.want > 0 && (double)b.n * b.M.verts[b.want] > most) { most = (double)b.n * b.M.verts[b.want]; big = b; }
      if (big == null) break;
      big.want--;
      sum += (double)big.n * big.M.verts[big.want] - most;
    }
  }

  // ---------- what is visible ----------
  public bool Secret(Entity e) => !reveal && sim.Hostile(pl, e.pl) && sim.Hidden(e) && (e.known >> pl & 1) == 0;
  public bool Shows(Entity e) {
    if (reveal || e.pl == pl) return true;
    if (e.kind == Kind.Node) return sim.players[pl].seen[sim.Ci(e.x, e.y)] != 0;
    if (Secret(e)) return false;
    return sim.players[pl].vis[sim.Ci(e.x, e.y)] != 0 || (e.kind == Kind.Building && (e.spot >> pl & 1) != 0);
  }
  /// <summary>Is a place in sight right now?</summary>
  public bool Lit(double x, double y) => reveal || sim.players[pl].vis[sim.Ci(Max(0, Min(sim.N - 1, x)), Max(0, Min(sim.N - 1, y)))] != 0;
  public double GroundY(double x, double y) => sim.map.Height(x, y);
  Entity? Who(int id) => sim.byId.GetValueOrDefault(id);
  public State? StateOf(int id) => states.GetValueOrDefault(id);
  /// <summary>Where something is drawn, between two ticks.</summary>
  public (double x, double y, double z) PosOf(Entity e) =>
    (e.px + (e.x - e.px) * alpha, StateOf(e.id)?.y ?? GroundY(e.x, e.y), e.py + (e.y - e.py) * alpha);

  // ---------- one frame ----------
  double camY = 2;
  void AimCamera(double dt) {
    double pitch = .84 + (zoom - 25) * .008, gy = camY += (Max(Rules.Level, GroundY(lookX, lookZ)) - camY) * Min(1, dt * 4), q = shake * shake * .02 * zoom,
      sx = Sin(time * 51) * q, sy = Sin(time * 63) * q;
    env.FogDepthBegin = (float)(zoom + 20);
    env.FogDepthEnd = (float)(zoom * 1.6 + 70 - 18 * weather.rain);
    sun.DirectionalShadowMaxDistance = (float)(zoom * 1.5 + 14);
    cam.LookAtFromPosition(V(lookX + sx, gy + Sin(pitch) * zoom + sy, lookZ + Cos(pitch) * zoom), V(lookX + sx, gy, lookZ));
    sun.LookAtFromPosition(V(lookX + sunAt.X, sunAt.Y, lookZ + sunAt.Z), V(lookX, 0, lookZ));
  }
  bool Near(double x, double z, double m = 5) => Abs(x - lookX) < zoom * 1.15 * wide + m && z > lookZ - zoom * 1.35 - m && z < lookZ + zoom * .75 + m;
  double wide = 1;
  /// <summary>A circle on the ground.</summary>
  public void Ring(double x, double y, double z, double r, int c) => Ring(x, y, z, r, Rgb.Hex(c));
  void Ring(double x, double y, double z, double r, Rgb c) => rings.Lay(x, y + .07, z, r, c);

  /// <summary>What the interface wants to have drawn into the world: building ghosts, targets. Set anew in every frame.</summary>
  public readonly List<(string model, double x, double y, int mode, double range)> ghosts = [];
  public (double x, double y, double r)? aim;

  /// <summary>dt: seconds since the last picture, 0 while the game is paused. alpha: how far it is from the last tick to the next one.</summary>
  /// <summary>dt: how far the battle has gone on; real: how long the last picture took, even while the battle stands still.</summary>
  public void Frame(double dt, double alpha, double real) {
    if (sim == null) return;
    this.alpha = alpha;
    time += dt;
    pAdd.frozen = pSmoke.frozen = beams.frozen = dt == 0;
    wide = Max(1, GetViewport().GetVisibleRect().Size.Aspect() / 1.6);
    if ((fowT += dt) > .07) { fowT = 0; UpdateFow(false); }
    if (time > treadT || time < treadT - 2) { treadT = time + 1; Tread(); }
    zoom += (zoomT - zoom) * Min(1, real * 9);
    shake = Max(0, shake - dt * 1.7);
    Weather(dt);
    AimCamera(dt);
    foreach (Batch b in batches.Values) b.n = 0;
    lamps.Clear();
    shining = 0;
    foreach (var p in statics) if (Near(p.x, p.z, p.r)) {
      Batch b = Get(p.m);
      Put(b, Solve(b, p.x, p.y, p.z, p.a, p.s), new(.6, .5, .4));
    }
    cores.Clear();
    foreach (Entity e in sim.list) if (e.kind == Kind.Building && e.def.id == "r_hq" && !e.dead) cores.Add(e);
    foreach (Entity e in sim.list) if (!e.dead) DrawEntity(e, dt);
    RunQueue();
    DrawBubbles(dt);
    DrawFlyers(dt);
    DrawDrops();
    DrawPods(dt);
    DrawSlugs();
    DrawSprouts(dt);
    DrawNukes(dt);
    DrawPlants();
    DrawAnimals(dt);
    DrawRemains(dt);
    DrawScorch(dt);
    DrawCorpses(dt);
    DrawProj(alpha);
    DrawZones(dt);
    Pose still = new() { t = time };
    foreach (var (m, x, y, mode, range) in ghosts) {
      Batch b = Get(m);
      Put(b, Solve(b, x, GroundY(x, y), y, 0, 1, still), mode == 2 ? new Rgb(1, 1, 1) : TeamCol(pl), 999, 0, mode);
      if (range > 0) Ring(x, GroundY(x, y), y, range, 0xffffff);
    }
    if (aim is var (ax, ay, ar)) Ring(ax, GroundY(ax, ay), ay, ar, 0x88ccff);
    foreach (Blip m in marks) {
      m.t += dt;
      double k = Moves.Ss(m.t, 0, .45);
      Ring(m.x, GroundY(m.x, m.y), m.y, .85 - .72 * k, m.c * (1 - .7 * k));
    }
    marks.RemoveAll(m => m.t >= .45);
    foreach (Marker m in sim.markers) Ring(m.x, GroundY(m.x, m.y), m.y, m.r * (.96 + Sin(time * 3) * .04), m.c);
    DrawWaves(dt);
    PickLods();
    if (hideUnits) foreach (Batch b in batches.Values) b.n = 0;
    foreach (Batch b in batches.Values) b.Show(gfx.shadows > 0 && !b.ghost);
    rings.Show();
    domeSheet.Show();
    bones.Show();
    beams.Step(dt);
    pAdd.Step(dt);
    pSmoke.Step(dt);
    Bend(dt);
    foreach (ShaderMaterial m in mats) m.SetShaderParameter("time", time);
    Shine();
    foreach (ShaderMaterial m in new[] { unitMat, fleshMat, leafMat, stoneMat }) {
      m.SetShaderParameter("fires", fires);
      m.SetShaderParameter("fire_colors", fireColors);
      if (m == leafMat || m == stoneMat) continue;
      m.SetShaderParameter("lamps", lampAt);
      m.SetShaderParameter("lamp_rays", lampRay);
      m.SetShaderParameter("lamp_colors", lampColors);
    }
    dustMat.SetShaderParameter("around", V(lookX, 0, lookZ));
    if (states.Count > sim.list.Count + 200) foreach (int id in states.Keys.Where(k => !sim.byId.ContainsKey(k)).ToArray()) states.Remove(id);
  }
  // The searchlights closest to the middle of the picture also fall on whoever stands in them
  void Shine() {
    lamps.Sort((a, b) => Hyp(a.at.X - lookX, a.at.Z - lookZ).CompareTo(Hyp(b.at.X - lookX, b.at.Z - lookZ)));
    for (int i = 0; i < Lamps; i++) {
      if (i >= lamps.Count) { lampAt[i] = default; continue; }
      var (at, ray, reach, wide, c) = lamps[i];
      lampAt[i] = new(at.X, at.Y, at.Z, (float)reach);
      lampRay[i] = new(ray.X, ray.Y, ray.Z, (float)wide);
      lampColors[i] = new Vector3(c.r, c.g, c.b) * 3.2f;
    }
  }
  // Pushed air, as circles on the screen
  void Bend(double dt) {
    foreach (Push q in shocks) q.t += dt;
    shocks.RemoveAll(q => q.t >= q.d);
    int n = 0;
    Vector2 size = GetViewport().GetVisibleRect().Size;
    Vector4[] w = new Vector4[3];
    foreach (Push q in shocks) {
      if (n == 3) break;
      double k = q.t / q.d;
      Vector2 p = cam.UnprojectPosition(V(q.x, q.y, q.z)) / size;
      w[n++] = new(p.X, p.Y, (float)(q.r * Density / size.Y * (1 - (1 - k) * (1 - k))), (float)(q.k * (1 - k) * shakeK));
    }
    screen.Visible = (n > 0 || gfx.models > 2 || gfx.Scale < .95) && !screenOff;
    if (!screen.Visible) return;
    screenMat.SetShaderParameter("count", n);
    screenMat.SetShaderParameter("waves", w);
  }

  // ---------- from the screen to the world and back ----------
  /// <summary>The place on the ground under a pixel.</summary>
  public (double x, double y) Ground(Vector2 at) {
    Vector3 d = cam.ProjectRayNormal(at), o = cam.ProjectRayOrigin(at);
    double h = Rules.Level, x = 0, z = 0;
    for (int i = 0; i < 7; i++) {
      double t = (h - o.Y) / d.Y;
      x = o.X + d.X * t;
      z = o.Z + d.Z * t;
      h += (Max(-3, GroundY(x, z)) - h) * .8;
    }
    return (Max(1, Min(sim.N - 1, x)), Max(1, Min(sim.N - 1, z)));
  }
  /// <summary>The pixel of a place, or null if it lies behind the camera.</summary>
  public Vector2? Screen(double x, double y, double z) {
    Vector3 p = V(x, y, z);
    return cam.IsPositionBehind(p) ? null : cam.UnprojectPosition(p);
  }
  /// <summary>Pixels per cell at the place the camera looks at.</summary>
  public double Density => GetViewport().GetVisibleRect().Size.Y / (2 * Tan(cam.Fov * PI / 360) * zoom);
}
