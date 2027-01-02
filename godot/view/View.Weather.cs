using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>
/// The time of day and the weather. Only looks and sounds: no rule knows about it. Both follow from the clock of the match and from the map, so
/// two players see the same sky and a saved game has the same weather again.
/// </summary>
public sealed partial class View {
  /// <summary>Seconds of a whole day, of one kind of weather, and until it has changed.</summary>
  const double Day = 720, Spell = 80, Change = 14;
  /// <summary>Hour from 0 (midnight) over .5 (noon) to 1, clouds, rain and wind from 0 to 1.</summary>
  public struct Sky4 { public double hour, cloud, rain, wind; }
  /// <summary>For development: this weather and no other.</summary>
  public Sky4? forced;
  /// <summary>The weather of this moment, how wet the ground is, how bright it is between night (0) and day (1).</summary>
  public Sky4 weather;
  public double wet, daylight = 1;
  /// <summary>0 by day, 1 in the middle of the night.</summary>
  double dark;
  /// <summary>Lightning somewhere behind the mountains: told when it flashes.</summary>
  public Action? onLightning;
  static readonly Vector3 Noon = new(17, 34, 12);
  Vector3 sunAt = Noon;
  double bolt, drift, blow;
  Color sunTone;
  double sunPower = 1;
  ShaderMaterial rainMat = null!;
  MultiMeshInstance3D rainfall = null!;

  static double Chance(double n) { double v = Sin(n * 127.1 + 11.7) * 43758.5453; return v - Floor(v); }
  // What the sky does in one spell. The first one is always fair
  Sky4 Mood(int i) {
    if (i <= 0) return new() { cloud = .12, wind = .2 };
    double q = Chance(sim.map.seed * .731 + sim.N * .17 + i * 3.37), m = Chance(i * 7.91 + sim.map.seed * .29);
    var (fair, dull, windy) = sim.map.theme switch { "rot" => (.36, .52, .66), "ash" => (.44, .58, .86), _ => (.42, .6, .78) };
    return q < fair ? new() { cloud = .05 + m * .2, wind = .1 + m * .25 } : q < dull ? new() { cloud = .5 + m * .3, wind = .3 + m * .2 }
      : q < windy ? new() { cloud = .3 + m * .3, wind = .85 + m * .15 } : new() { cloud = .9, rain = .55 + m * .45, wind = .35 + m * .5 };
  }
  // Who switches on the light when it gets dark: joint, place on it, half the distance between two lamps, how far down it points, how far it
  // reaches, and its colour
  static readonly Rgb Warm = new(1, .8, .5), Cold = new(1, .62, .52), White = new(.72, .86, 1);
  static readonly Dictionary<string, (string joint, double x, double y, double apart, double down, double reach, Rgb c)> Headlights = new() {
    ["s_worker"] = ("head", .15, .12, 0, .42, 3.4, Warm), ["s_tank"] = ("hull", .74, .12, .3, .1, 7, Warm), ["s_walk"] = ("body", .5, .1, 0, .3, 6.5, Warm), ["s_beast"] = ("rack", .3, .2, 0, .32, 6, Warm),
    ["s_ship"] = ("body", .9, -.3, 0, .75, 9, Warm), ["s_fort"] = ("hull", 2.6, .3, .6, .12, 9, Warm),
    ["r_worker"] = ("body", .22, .2, 0, .4, 3.4, Cold), ["r_thresh"] = ("hull", .62, .42, .2, .22, 6, Cold), ["r_harb"] = ("hull", .95, .2, .3, .16, 6.5, Cold), ["r_tri"] = ("eye", .15, 0, 0, .34, 7, Cold),
    ["r_tetra"] = ("hip", .5, -.1, 0, .42, 7, Cold), ["r_bomb"] = ("cam", .1, 0, 0, .8, 7, Cold), ["r_titan"] = ("torso", 1, .1, .5, .34, 10, Cold),
    ["e_worker"] = ("head", .14, .17, 0, .42, 3.6, White), ["e_exo"] = ("torso", .34, .5, .22, .34, 6, White), ["e_tank"] = ("hull", 1.08, .07, .2, .14, 7, White), ["e_wing"] = ("body", .72, -.05, 0, .7, 7, White),
    ["e_frig"] = ("body", 1.3, -.12, 0, .8, 8, White), ["e_dread"] = ("body", 2.2, -.45, .6, .9, 10, White),
  };
  int shining;
  void Headlight(Entity e, State st, Batch b, Mat[] mats, double dt) {
    if (dark < .3 || shining > 34 || e.stun > sim.tick || dt == 0 && beams.frozen || sim.Hidden(e) || !Headlights.TryGetValue(e.def.id, out var l)) return;
    // not all of them at the same moment
    double k = Moves.Ss(dark, .34 + st.seed * .2, .42 + st.seed * .2);
    if (k <= 0) return;
    if (k < 1) k *= R() < .4 ? .3 : 1;
    shining++;
    Mat m = mats[b.M.rig.IndexOf(l.joint)];
    Vector3 p = m.At(l.x, l.y, 0), w = (m.At(l.x + 1, l.y, 0) - p) with { Y = 0 };
    w = (w.Normalized() with { Y = -(float)l.down }).Normalized();
    double reach = l.reach * Min(1.3, e.scale), way = Min(reach, (p.Y - GroundY(p.X, p.Z)) / Max(.12, -w.Y));
    double ex = p.X + w.X * way, ez = p.Z + w.Z * way, ey = GroundY(Clamp(ex, 1, sim.N - 1), Clamp(ez, 1, sim.N - 1)), wide = .35 + way * .2;
    foreach (double s in l.apart > 0 ? new[] { -l.apart, l.apart } : [0.0]) {
      Vector3 q = m.At(l.x, l.y, s);
      pAdd.Add(q.X, q.Y, q.Z, 0, 0, 0, .05, .3 + wide * .22, .3, l.c, .8 * k, 0, 0, STAR, 0, 0);
    }
    Beam(p.X, p.Y, p.Z, ex, ey + .05, ez, wide, l.c, .02, .34 * k, CONE);
    lamps.Add((p, w, way, wide, l.c * (.75 * k)));
    Glow(ex, ez, .9 + way * .26, l.c, .24 * k, .001);
  }
  void MakeRain() {
    (wet, bolt) = (0, 0);
    rainMat = new ShaderMaterial { Shader = Load("rain") };
    mats.Add(rainMat);
    const int Drops = 1500;
    MultiMesh mm = new() { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = new QuadMesh { Size = new Vector2(2, 2) }, InstanceCount = Drops };
    Rng r = new(23);
    for (int i = 0; i < Drops; i++) mm.SetInstanceTransform(i, new Transform3D(Basis.Identity, V(r.Next(), r.Next(), r.Next())));
    rainfall = new() {
      Multimesh = mm, MaterialOverride = rainMat, CustomAabb = new Aabb(-500, -500, -500, 1500, 1000, 1500), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off, Visible = false,
    };
    world.AddChild(rainfall);
  }
  void Weather(double dt) {
    double T = (sim.tick + alpha) / Rules.Tick, s = T / Spell, k = Moves.Ss((s - Floor(s)) * Spell, 0, Change);
    Sky4 a = Mood((int)s - 1), b = Mood((int)s), w = new() {
      hour = (.36 + T / Day) % 1, cloud = a.cloud + (b.cloud - a.cloud) * k, rain = a.rain + (b.rain - a.rain) * k, wind = a.wind + (b.wind - a.wind) * k,
    };
    if (forced is Sky4 f) w = f;
    if (gfx.weather < 2) w.cloud = w.rain = w.wind = 0;
    if (gfx.weather < 1) w.hour = .5;
    weather = w;
    wet = Clamp(wet + dt * (w.rain > .1 ? w.rain / 12 : -1 / 35.0), 0, 1);
    if (forced != null) wet = w.rain;
    double gust = w.wind * (.65 + .35 * Sin(time * .7) * Sin(time * .31 + 2));
    blow += dt * gust;
    drift += dt * (.15 + w.wind * .9);
    if (w.rain > .75 && R() < dt / 22) { bolt = 1; onLightning?.Invoke(); }
    bolt = Max(0, bolt - dt * 3);

    // the sun goes from one side to the other, and after it the moon. Between them only the sky is bright for a moment
    double arc = (w.hour - .25) * Tau, h = Sin(arc), up = Moves.Ss(h, .0, .16), moon = Moves.Ss(-h, .0, .2), low = Exp(-h * h / .07);
    bool still = gfx.weather < 1;
    daylight = still ? 1 : Moves.Ss(h, -.3, .2);
    dark = 1 - daylight;
    if (still) { sunAt = Noon; up = 1; moon = low = 0; }
    else {
      double c = Cos(arc) * (h > 0 ? 1 : -1);
      sunAt = V(17 * .35 + c * 27, 19 + 17 * Abs(h), 13 + 5 * (1 - Abs(h)));
    }
    Color day = Hex(th.sun).Lerp(new Color(1, .5f, .24f), (float)(low * .7)), night = new(.5f, .64f, 1);
    sunTone = (h > 0 || still ? day : night).Lerp(new Color(.8f, .85f, .92f), (float)(w.cloud * .4));
    sunPower = (still ? 1 : up * 1.04 + moon * .62) * (1 - .55 * w.cloud * w.cloud);
    double flash = bolt * bolt * (.6 + .4 * Sin(time * 90));
    sun.LightColor = flash > .05 ? sunTone.Lerp(new Color(.82f, .9f, 1), (float)flash) : sunTone;
    sun.LightEnergy = (float)((th.sunI * sunPower + flash * 2.4) / PI);
    double air = (.5 + .5 * daylight) * (1 - .12 * w.cloud) + low * .4 + flash * .5;
    Color sky = Hex(th.sky).Lerp(new Color(.25f, .34f, .62f), (float)((1 - daylight) * .75)).Lerp(new Color(1, .56f, .4f), (float)(low * .3)), gnd = Hex(th.gnd).Lerp(new Color(.05f, .06f, .12f), (float)((1 - daylight) * .6));
    env.AmbientLightEnergy = (float)(.75 * (.62 + .38 * daylight) * (1 - .1 * w.cloud));
    env.TonemapExposure = (float)(1.157 * (1 + .14 * (1 - daylight)));
    Color fog = Hex(th.fog).Lerp(new Color(.02f, .025f, .05f), (float)((1 - daylight) * .6)).Lerp(new Color(.16f, .18f, .22f), (float)(w.rain * .35 * (.4 + .6 * daylight)));
    env.FogLightColor = fog;
    env.BackgroundColor = fog.Darkened(.45f);
    rim.LightEnergy = (float)(1.5 / PI * (.7 + .3 * daylight));
    Color lamp = sunTone * (float)sunPower;
    foreach (ShaderMaterial m in mats) {
      if (m == dustMat || m == rainMat) continue;
      m.SetShaderParameter("sky_color", sky);
      m.SetShaderParameter("ground_color", gnd);
      m.SetShaderParameter("hemisphere", 1.5f / 3.1416f * (float)air);
      m.SetShaderParameter(m == unitMat || m == fleshMat ? "rain_wet" : "wet", wet);
      m.SetShaderParameter("gust", gust);
      m.SetShaderParameter("blow", blow);
    }
    groundMat.SetShaderParameter("sun_color", lamp);
    groundMat.SetShaderParameter("sun_dir", sunAt.Normalized());
    groundMat.SetShaderParameter("clouds", Max(0, 4 * w.cloud * (1 - w.cloud)) * sunPower); // under a closed sky nothing throws a shadow any more
    groundMat.SetShaderParameter("drift", drift);

    rainfall.Visible = w.rain > .02;
    if (rainfall.Visible) {
      rainMat.SetShaderParameter("around", V(lookX, 0, lookZ));
      rainMat.SetShaderParameter("amount", w.rain * (.35 + .65 * Gfx.Particles[gfx.effects]));
      rainMat.SetShaderParameter("slant", new Vector2((float)(2 + 9 * gust), (float)(1 + 2 * gust)));
      rainMat.SetShaderParameter("size", Clamp(zoom / 22, .6, 2));
      rainMat.SetShaderParameter("bright", .35 + .65 * daylight + flash);
      for (double n = Min(14, dt * w.rain * 110 * Gfx.Particles[gfx.effects]) + R(); n >= 1; n--) { // where drops strike
        double x = lookX + (R() - .5) * zoom * 1.9 * wide, z = lookZ + (R() - .62) * zoom * 1.5;
        if (x < 1 || z < 1 || x > sim.N - 1 || z > sim.N - 1 || !Lit(x, z)) continue;
        double g = GroundY(x, z) + .06;
        if (g < 0) continue;
        pSmoke.Add(x, g, z, 0, 1.1, 0, .2, .05, .13 + R() * .08, .62, .7, .82, .3 * (.4 + .6 * daylight), 6);
      }
    }
    if (w.wind < .5 || dt == 0) return;
    // gusts carry dust along the ground
    Color d = Hex(th.dust).Lerp(new Color(.5f, .42f, .34f), .7f);
    for (double n = dt * (w.wind - .4) * 34 * (1 - .8 * wet) * Gfx.Particles[gfx.effects] + R(); n >= 1; n--) {
      double x = lookX + (R() - .7) * zoom * 1.9 * wide, z = lookZ + (R() - .6) * zoom * 1.4;
      if (x < 1 || z < 1 || x > sim.N - 1 || z > sim.N - 1 || !Lit(x, z)) continue;
      double v = 5 + 7 * gust, l = .9 + R() * .8;
      pSmoke.Add(x, GroundY(x, z) + .2 + R() * .7, z, v, .15 + R() * .3, v * .25 + (R() - .5), l, .5, 2.1, d.R * .8, d.G * .8, d.B * .8, .13 * (.45 + .55 * daylight), 0, .3);
      if (R() < .35) pAdd.Add(x, GroundY(x, z) + .3 + R() * 1.6, z, v * 1.5, R() - .4, v * .4, .8, .05, .02, d.R, d.G, d.B, .4 * (.4 + .6 * daylight), 0, 0, STREAK);
    }
  }
}
