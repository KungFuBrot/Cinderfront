using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;

namespace Cinderfront;

/// <summary>
/// One model up close in a small world of its own: the face of whoever is selected or speaking, and the turntable of the codex.
/// </summary>
public sealed partial class Portrait : SubViewport {
  /// <summary>How the codex shows somebody: what it does, and from where one looks.</summary>
  public sealed class Table { public string mode = "idle"; public double yaw = 1.1, pitch = .36, zoom = 1; }
  readonly Camera3D cam = new() { Fov = 30, Near = .05f, Far = 60 };
  readonly DirectionalLight3D key = new() { LightColor = new Color("ffd0a0"), LightEnergy = 3.6f / 3.1416f }, rim = new() { LightEnergy = 4 / 3.1416f };
  readonly Node3D root = new();
  readonly Bones bones = new(1);
  readonly Godot.Environment env = new();
  readonly MeshInstance3D disc = new() { Mesh = new CylinderMesh { TopRadius = 1, BottomRadius = 1.06f, Height = .12f, RadialSegments = 64 }, Visible = false };
  ShaderMaterial hard = null!, soft = null!;
  Particles fire = null!;
  Particles? sparks;
  readonly Vector4[] lights = new Vector4[6];
  readonly Vector3[] colors = new Vector3[6];
  Vector3 flashColor;
  int flashes;
  Batch? batch;
  string id = "";
  Pose u = new();
  State st = new();
  int of;
  double at = 9, talk, tier = 1, acc = 1, zoom = 1;
  Vector3 mid, lo, rest;
  int held = -1;
  Mat[] calm = [];
  float diag, wide;
  bool face;
  double fromSide;

  public Portrait(int size) { Size = new(size, size); OwnWorld3D = true; RenderTargetUpdateMode = UpdateMode.Disabled; Msaa3D = Msaa.Msaa4X; }
  public override void _Ready() {
    AddChild(root);
    env.BackgroundMode = Godot.Environment.BGMode.Color;
    env.AmbientLightSource = Godot.Environment.AmbientSource.Sky;
    env.AmbientLightEnergy = .7f;
    env.ReflectedLightSource = Godot.Environment.ReflectionSource.Sky;
    env.TonemapMode = Godot.Environment.ToneMapper.Aces;
    env.TonemapExposure = 1.157f;
    env.TonemapWhite = 16;
    env.Sky = new Sky { SkyMaterial = new ShaderMaterial { Shader = ResourceLoader.Load<Shader>("res://shaders/sky.gdshader") }, RadianceSize = Sky.RadianceSizeEnum.Size128 };
    root.AddChild(new WorldEnvironment { Environment = env });
    foreach (Node n in new Node[] { cam, key, rim, disc }) root.AddChild(n);
    disc.MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color("2a231c"), Metallic = .7f, Roughness = .55f };
    hard = Skin("unit");
    soft = Skin("flesh");
    ShaderMaterial matter = new() { Shader = ResourceLoader.Load<Shader>("res://shaders/particles_matter.gdshader") };
    matter.SetShaderParameter("atlas", View.Tex("fx"));
    fire = new Particles(root, 260, false, matter, (_, _) => -99);
  }
  ShaderMaterial Skin(string shader) {
    ShaderMaterial m = new() { Shader = ResourceLoader.Load<Shader>($"res://shaders/{shader}.gdshader") };
    m.SetShaderParameter("bones", bones.tex);
    m.SetShaderParameter("wear_tex", View.Tex("wear"));
    m.SetShaderParameter("noise_tex", View.Tex("noise"));
    m.SetShaderParameter("fow_on", false);
    m.SetShaderParameter("sky_color", new Color("b0b8d0"));
    m.SetShaderParameter("ground_color", new Color("402818"));
    m.SetShaderParameter("hemisphere", 1.3f / 3.1416f);
    return m;
  }

  /// <summary>What stands for the face of those who have none: the joint, or nothing for all of it.</summary>
  static readonly Dictionary<string, (string? joint, double yaw, double near)> faces = new() {
    ["s_tank"] = ("tur", .5, .62), ["s_fort"] = ("tur", .5, .62), ["e_tank"] = (null, .5, .6), ["r_harb"] = (null, .5, .7), ["m_lotus"] = ("head", .28, .8), ["r_tri"] = ("head", .3, .85), ["r_weld"] = (null, .35, .55),
    ["s_catch"] = (null, .55, .6), ["s_walk"] = ("body", .3, .5), ["r_mite"] = (null, .35, .52), ["r_thresh"] = (null, .5, .6), ["r_bomb"] = (null, .45, .58), ["m_acid"] = ("body", .3, .7), ["m_spore"] = ("head", .35, 1.15),
    ["r_worker"] = (null, .35, .55), ["s_ship"] = (null, .5, .6), ["e_wing"] = (null, .5, .6), ["e_frig"] = (null, .5, .58), ["e_dread"] = (null, .55, .58), ["m_worker"] = ("head", .3, .85),
    ["m_brood"] = (null, .3, .6), ["m_drake"] = ("head", .5, .95),
  };
  /// <summary>Puts a model on the stage. closeUp: only the face, seen from the front.</summary>
  public void Set(string id, int of, bool closeUp) {
    if (this.id == id && this.of == of && face == closeUp) return;
    this.id = id;
    this.of = of;
    batch?.Free();
    Model M = Model.Get(id);
    batch = new Batch(M, root, M.flesh ? soft : hard);
    fire.Clear();
    sparks?.Clear();
    ClearLight();
    u = new Pose { t = Tone.R() * 9, aim = -.6 };
    st = new State();
    (at, talk, tier, acc) = (9, 0, 1, 1);
    Mat[] m = View.Solve(batch, 0, 0, 0, 0, 1, new Pose { t = 1.2, w = .4, aim = -.6 });
    face = closeUp && Data.All.TryGetValue(id, out Def? d) && d.unit;
    var (joint, yaw, near) = faces.GetValueOrDefault(id, ("head", .28, .92));
    fromSide = yaw;
    int k = face && joint != null ? M.rig.IndexOf(joint) : -1;
    var (a, b) = M.Bounds(m, k);
    if (a.X > b.X) (a, b) = M.Bounds(m);
    mid = (a + b) / 2;
    lo = a;
    held = face ? Max(0, k) : -1;
    calm = [.. m];
    if (held >= 0) rest = new(m[held].x, m[held].y, m[held].z);
    diag = (b - a).Length() * (float)(face ? near : 1);
    wide = MathF.Max(b.X - a.X, b.Z - a.Z);
    if (M.rig.Has("armR") && M.rig.Has("legR")) wide = MathF.Min(wide, (b.Y - a.Y) * 1.1f); // a long blade needs no larger disc
  }

  /// <summary>One step of time, and a new picture. e: who it is on the field, if anybody; talking: 0 to 1.</summary>
  public void Step(double dt, Rgb team, Entity? e = null, Sim? s = null, double alpha = 0, double talking = 0, Table? o = null, double beat = .03) {
    if (batch == null || (acc += dt) < (o != null ? .015 : beat)) return;
    dt = Min(.1, acc);
    acc = 0;
    Model M = batch.M;
    Def? d = Data.All.GetValueOrDefault(id);
    // up close every breath looks like shaking: faces take their time, and the camera stays on them
    bool quiet = o == null || o.mode is "idle" or "tier2" or "tier3";
    u.t += dt * (o == null && face ? .35 + .4 * talk : quiet && d?.unit == true ? .6 : 1);
    bool idle = e == null || (s!.tick - e.shotAt) * Rules.Dt > 4, busy = o != null ? o.mode == "work" : e != null && (e.Building ? e.jobs.Count > 0 : s!.tick - e.work < 4), dug = e?.sieged ?? o?.mode == "siege";
    bool flies = d?.@base != null || o?.mode == "jet";
    Weapon? w = d?.w != null ? dug ? d.siege : o?.mode == "jet" ? Data.All[d.jet!].w![0] : d.w[0] : null;
    bool hit = o != null && w != null && (o.mode == "attack" || ((dug || o.mode == "jet") && u.sg == 1));
    at = hit ? at + dt : 9;
    bool shot = hit && at > Max(.8, w!.cd);
    if (shot) {
      at = 0;
      u.shots++;
    }
    u.mv = Moves.Blend(u.mv, e?.move > 0 || o?.mode == "walk" ? 1 : 0, dt * 10);
    double distance = dt * (d?.sp ?? 0) * .85 * u.mv;
    u.w += distance;
    u.wk = Moves.Blend(u.wk, busy ? 1 : 0, dt * 9);
    u.sg = Clamp(u.sg + (dug || flies ? dt : -dt) / 1.4, 0, 1);
    talk = Moves.Blend(talk, talking, dt * (talking > talk ? 36 : 17));
    tier += ((o != null ? o.mode == "tier2" ? 2 : o.mode == "tier3" ? 3 : 1 : Max(1, e?.tier ?? 1)) - tier) * Min(1, dt * 3);
    u.a = hit ? at : e == null || idle ? 9 : (s!.tick + alpha - e.shotAt) * Rules.Dt;
    if (o != null) u.aim = hit ? 0 : Moves.Blend(u.aim, -.6, dt * 7);
    if (e != null) u.shots = e.shots;
    u.belt = u.t * .2;
    u.brace = e != null && e.brace > s!.tick;
    u.eat = o?.mode == "work" ? 1 : 0;
    u.load = o != null ? o.mode == "work" ? u.t * .12 % 1.25 : 1 : e != null && !double.IsNaN(e.arm) ? Min(1, (s!.tick - e.arm) / Max(1, e.Ready("sunfall") - e.arm)) : 0;
    u.cg = o?.mode == "work" && d?.ab?.Contains("dawn") == true ? u.t * .3 % 1.15 % 1 : w is not { charge: > 0 } ? 0 : hit ? Max(0, 1 - (w.cd - at) / w.charge) : (e?.charge ?? 0) / w.charge;
    u.tier = tier;
    u.made = u.t * .07 % 1;
    u.hp = e != null ? e.hp / e.hpMax : 1;
    u.talk = talk;
    if (d?.w != null && d.w[0].fx == "flame") u.fire = Clamp(u.fire + (u.a < d.w[0].cd * 1.35 ? dt * 9 : -dt * 5), 0, 1);

    Moves.calm = quiet;
    // an aircraft hovers above the disc, and its long nose moves back into the picture
    double high = d?.jet != null ? Moves.Ss(u.sg, .2, .8) : 0;
    u.afloat = high;
    Mat[] m = View.Solve(batch, -.5 * high, .55 * high, 0, 0, 1, u);
    Moves.calm = false;
    if (shot) Preview(o!.mode == "jet" ? Model.Get(d!.jet!) : M, d!, w!, dug, m);
    if (o?.mode == "walk" && d != null && u.mv > .4 && View.Movement(d, M, st, u.t, dt, 0, distance, out _) is string sample)
      Sound.Play(sample, gain: .46, pitch: 1.12 - Math.Clamp(d.r, .35, 1.8) * .26);
    // Keep the framing steady even as the voice changes level between syllables.
    if (o == null && face) for (int i = 0; i < m.Length; i++) m[i] = Mat.Mix(calm[i], m[i], .46f);
    batch.n = 0;
    batch.want = 2;
    batch.Put(bones.Add(M.rig, m), team.Array, 999, e != null ? Max(0, 1 - (s!.tick + alpha - e.hurtAt) * .16) * .22 : 0, 0, .3);
    batch.Show(false);
    bones.Show();
    if (M.nozzle != null) {
      st.fire = u.fire;
      View.Jet(batch, m, st, dt, fire, .45, 2.7, -.05);
    }
    fire.Step(dt);
    sparks?.Step(dt);
    if (flashes > 0) FlashLight(M);
    foreach (ShaderMaterial k in new[] { hard, soft }) k.SetShaderParameter("time", u.t);
    rim.LightColor = new Color(team.r * .6f + .4f, team.g * .6f + .4f, team.b * .6f + .4f).LinearToSrgb();
    rim.LightEnergy = (float)((4 + (d?.F is 'r' or 'e' ? talk * 2.2 : 0)) / PI);
    env.BackgroundColor = new Color(.012f + team.r * .018f, .012f + team.g * .018f, .014f + team.b * .018f).LinearToSrgb();
    disc.Visible = o != null;
    if (o != null) {
      disc.Scale = new(wide * .54f, 1, wide * .54f);
      disc.Position = new(mid.X, lo.Y - .06f - (d?.air == true ? .5f : 0), mid.Z);
    }
    if (o != null) zoom = Moves.Blend(zoom, o.zoom, dt * 15);
    double D = o != null ? diag * 1.95 * zoom : diag * (face ? 2 : 1.75) * (1 + u.sg * .3);
    double yaw = o?.yaw ?? (face ? fromSide : .75), h = o?.pitch ?? (face ? .1 : .42);
    Look(yaw, h, D, o == null && held >= 0 ? new Vector3(m[held].x, m[held].y, m[held].z) - rest : default);
    RenderTargetUpdateMode = UpdateMode.Once;
  }
  // Only the codex plays a sample. An in-game portrait must never echo the real weapon.
  void Preview(Model model, Def d, Weapon w, bool dug, Mat[] m) {
    Sound.Play(w.fx, gain: .46);
    double[]? muzzle = dug ? model.siegeMuzzle : model.muzzle;
    if (muzzle == null || w.fx is "flame" or "saw" or "dust") return;
    if (sparks == null) {
      ShaderMaterial light = new() { Shader = ResourceLoader.Load<Shader>("res://shaders/particles_light.gdshader") };
      sparks = new Particles(root, 48, true, light, (_, _) => -99);
    }
    double scale = d.unit ? 1 / model.Size : 1;
    double x = muzzle[0] * scale, y = muzzle[1] * scale, z = muzzle[2] * scale;
    if (model.side > 0 && u.shots % 2 == 0) z *= -1;
    // where the body is posed right now, whatever the table says
    if ((dug && model.siege.Length > 0 ? model.siege : model.arms) is { Length: > 0 } l) {
      Barrel b = l[(int)u.shots % l.Length];
      Vector3 p = m[b.joint].At(b.tip.X, b.tip.Y, b.tip.Z);
      (x, y, z) = (p.X, p.Y, p.Z);
    }
    bool powder = w.fx is "mg" or "cannon" or "broadside" or "shell" or "scatter" or "slug";
    Rgb c = w.fx switch {
      "gatling" or "cryo" => new(.75, .88, 1),
      "arc" => new(.35, .6, 1),
      "pulse" => Tone.RED,
      _ => powder ? Tone.EMBER : Tone.Fx.Of(d.F),
    };
    double r = Math.Clamp(diag * .14, .2, .75);
    flashes = w.fx == "mg" ? 4 : w.fx == "gatling" ? 3 : 1;
    lights[0] = new Vector4((float)x, (float)y, (float)z, diag * .78f);
    flashColor = new Vector3(c.r, c.g, c.b);
    for (int i = 0; i < flashes; i++) {
      double delay = i * .082;
      sparks.Add(x, y, z, 0, 0, 0, .13, r * 1.5, .04, c, .94, kind: Tone.STAR, late: delay);
      sparks.Add(x, y, z, 3.2, 0, 0, .15, r * .4, .02, c, 1, kind: Tone.STREAK, late: delay);
    }
    if (powder) fire.Add(x, y, z, .6, .48, 0, .55, r * .6, r * 2.4, .45, .37, .31, .45);
  }
  // The barrel, hands and armour catch each flash in the same rhythm as the muzzle particles.
  void FlashLight(Model model) {
    double age = at - Min(flashes - 1, Floor(at / .082)) * .082;
    if (age >= .14) {
      ClearLight();
      return;
    }
    ShaderMaterial material = model.flesh ? soft : hard;
    colors[0] = flashColor * (float)(3 * Moves.Kick(age, .14));
    material.SetShaderParameter("fires", lights);
    material.SetShaderParameter("fire_colors", colors);
  }
  void ClearLight() {
    if (flashes == 0) return;
    flashes = 0;
    colors[0] = Vector3.Zero;
    hard.SetShaderParameter("fire_colors", colors);
    soft.SetShaderParameter("fire_colors", colors);
  }
  void Look(double yaw, double h, double D, Vector3 off = default) {
    Vector3 to = new((float)(Cos(yaw) * Cos(h)), (float)Sin(h), (float)(Sin(yaw) * Cos(h)));
    cam.LookAtFromPosition(mid + off + to * (float)D, mid + off);
    // the light comes along, so that a face is never in the dark
    key.LookAtFromPosition(to.Rotated(Vector3.Up, -.75f) + new Vector3(0, .75f, 0), Vector3.Zero);
    rim.LookAtFromPosition(to.Rotated(Vector3.Up, 2.5f) + new Vector3(0, .5f, 0), Vector3.Zero);
  }

  /// <summary>For the tool that makes the icons: a still picture of a unit's face or of a whole building.</summary>
  public void Still(string id, Rgb team) {
    Model.Get(id).Now(2);
    Set(id, 0, true);
    acc = 1;
    u.t = 1.2;
    u.made = .5;
    Step(.0001, team);
    if (!face) Look(1.15, .5, diag * 1.42); else Look(fromSide, .1, diag * 1.95);
    env.BackgroundColor = new Color(id[0] switch { 's' => "382a1b", 'm' => "293120", 'r' => "3a2527", 'e' => "223549", _ => "2e2a32" });
    rim.LightColor = new Color("9fc0ff");
  }
}
