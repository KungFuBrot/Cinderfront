using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>
/// What grows and lives between the armies: plants, trees, stones, herds and birds. The rules know nothing about it, except for the bushes
/// that machines can eat (Sim.flora).
/// </summary>
public sealed partial class View {
  sealed class Plant { public string k = ""; public double x, y, z, a, s; public int c; public bool small; }
  /// <summary>All copies of one plant.</summary>
  sealed class Bed {
    public string id = "";
    public MultiMesh mm = null!;
    public MultiMeshInstance3D node = null!;
    public float[] data = [];
    public int n, max;
  }
  static double Hash(double n) { double v = Sin(n * 12.9898) * 43758.5; return v - Floor(v); }
  // how thick the small growth stands, and how the four kinds share the ground
  static readonly Dictionary<string, (double thick, double[] mix)> wild = new() {
    ["ash"] = (.5, [.55, .1, .2, .15]), ["rot"] = (1.1, [.55, .29, .04, .12]), ["aether"] = (.5, [.5, .14, .22, .14]),
  };
  static readonly Dictionary<string, (string herd, string bird, string crawl)> beasts = new() {
    ["ash"] = ("c_ash", "c_vulture", "c_scorp"), ["rot"] = ("c_rot", "c_crow", "c_beetle"), ["aether"] = ("c_aether", "c_ray", "c_crab"),
  };
  readonly Dictionary<int, List<Plant>> wildAt = [];
  readonly Dictionary<string, Bed> beds = [];
  string plantKey = "";
  int plantFine;

  // Decides once per map where everything stands
  void Layout() {
    Terrain map = sim.map;
    int N = sim.N, W = N + 1;
    Rng rnd = new((uint)(map.seed * 13 + 5));
    string t = map.theme;
    var (thick, mix) = wild[t];
    wildAt.Clear();
    void Add(string k, double x, double z, double s, bool small = false) {
      int key = ((int)x >> 3) * 100 + ((int)z >> 3);
      if (!wildAt.TryGetValue(key, out List<Plant>? l)) wildAt[key] = l = [];
      l.Add(new Plant { k = k, x = x, z = z, y = map.Height(x, z), a = rnd.Next() * Tau, s = s, c = (int)Floor(z) * N + (int)Floor(x), small = small });
    }
    static double Swell(double x, double y, double f, double o) =>
      .5 + .25 * (Sin(x * f + Sin(y * f * 1.3 + o) * 1.7 + o) + Sin(y * f * 1.1 + Sin(x * f * .8 - o) * 1.9 + o * 2));
    for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) {
      int c = y * N + x;
      double a = map.H[y * W + x], b = map.H[y * W + x + 1], d = map.H[(y + 1) * W + x], e = map.H[(y + 1) * W + x + 1], lo = Min(Min(a, b), Min(d, e)), hi = Max(Max(a, b), Max(d, e));
      bool edge = x < 2 || y < 2 || x >= N - 2 || y >= N - 2;
      if (map.marked[c] != 0 || lo < -1) continue;
      if (hi - lo > .75) { // the foot of a cliff collects what falls down
        if (rnd.Next() >= .34) continue;
        double px = a == lo || d == lo ? x : x + 1, py = a == lo || (b == lo && d != lo) ? y : y + 1;
        Add("k_" + t + (rnd.Next() < .55 ? 0 : 1), px + (x + .5 - px) * .45, py + (y + .5 - py) * .45, .5 + rnd.Next() * .75);
        continue;
      }
      bool lone = edge || map.reachable[c] == 0;
      if (lone) {
        if (rnd.Next() < (edge ? .12 : .16)) { Add("t_" + t + (rnd.Next() < .62 ? 0 : 1), x + rnd.Next(), y + rnd.Next(), .7 + rnd.Next() * .6); continue; }
        if (rnd.Next() < .1) Add("k_" + t + (rnd.Next() < .5 ? 0 : 1), x + rnd.Next(), y + rnd.Next(), .6 + rnd.Next());
      } else if (rnd.Next() < .035) Add("k_" + t + 2, x + rnd.Next(), y + rnd.Next(), .6 + rnd.Next() * .9, true);
      double field = Swell(x, y, .19, map.seed) * Swell(x, y, .47, map.seed + 3) * 2.2;
      for (double n = (field - .18) * thick * 2.6 * (lone ? 1.4 : 1); n > 0; n--) if (rnd.Next() < n) {
        double r = Hash(x / 3 * 31 + y / 3 * 17 + map.seed) * .75 + rnd.Next() * .25;
        int k = 0;
        while (k < 3 && (r -= mix[k]) > 0) k++;
        Add("f_" + t + k, x + rnd.Next(), y + rnd.Next(), .75 + rnd.Next() * .65, true);
      }
    }
  }
  ShaderMaterial leafMat = null!, stoneMat = null!;
  void MakePlants() {
    Layout();
    ShaderMaterial leafy = leafMat = Make("plant", true), stony = stoneMat = Make("plant", true);
    foreach (ShaderMaterial m in new[] { leafy, stony }) {
      m.SetShaderParameter("wear_tex", Tex("wear"));
      m.SetShaderParameter("leafy", m == leafy);
    }
    beds.Clear();
    void Bed(string id, int max, Material m, bool shadow) {
      MultiMesh mm = new() { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = Model.Get(id).Mesh(0), InstanceCount = max, VisibleInstanceCount = 0 };
      MultiMeshInstance3D node = new() {
        Layers = 2,
        Multimesh = mm, MaterialOverride = m, CastShadow = shadow ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off,
        CustomAabb = new Aabb(-500, -500, -500, 1500, 1000, 1500),
      };
      world.AddChild(node);
      beds[id] = new Bed { id = id, node = node, mm = mm, data = new float[max * 12], max = max };
    }
    string t = sim.map.theme;
    for (int k = 0; k < 2; k++) Bed("bush" + k, 1100, leafy, false);
    for (int k = 0; k < 4; k++) Bed("f_" + t + k, 1200, leafy, false);
    for (int k = 0; k < 2; k++) Bed("t_" + t + k, 120, leafy, true);
    for (int k = 0; k < 3; k++) Bed("k_" + t + k, 260, stony, k < 2);
    plantKey = "";
    plantFine = 0;
  }
  // They are only laid out again when the camera has moved on or something was eaten
  void DrawPlants() {
    int N = sim.N;
    double z = zoom, side = z * 1.15 * wide + 6;
    string key = $"{(int)lookX >> 2},{(int)lookZ >> 2},{(int)z >> 2},{sim.floraVer},{sim.creepVer},{sim.tick >> 5}";
    int fine = Density * gfx.Scale > new[] { 1e9, 1e9, 85, 45, 30 }[gfx.models] ? 1 : 0;
    if (fine != plantFine) { // finer shapes when the camera is close
      plantFine = fine;
      foreach (Bed b in beds.Values) b.mm.Mesh = Model.Get(b.id).Now(fine);
    }
    if (key == plantKey) return;
    plantKey = key;
    foreach (Bed b in beds.Values) b.n = 0;
    int x0 = (int)Max(0, Floor(lookX - side)), x1 = (int)Min(N, lookX + side), y0 = (int)Max(0, Floor(lookZ - z * 1.35 - 6)), y1 = (int)Min(N, lookZ + z * .75 + 6);
    void Put(string k, double x, double y, double z, double a, double sx, double sy) {
      Bed b = beds[k];
      if (b.n >= b.max) return;
      int o = b.n++ * 12;
      float c = (float)(Cos(a) * sx), s = (float)(Sin(a) * sx);
      float[] d = b.data;
      d[o] = c; d[o + 1] = 0; d[o + 2] = s; d[o + 3] = (float)x;
      d[o + 4] = 0; d[o + 5] = (float)sy; d[o + 6] = 0; d[o + 7] = (float)y;
      d[o + 8] = -s; d[o + 9] = 0; d[o + 10] = c; d[o + 11] = (float)z;
    }
    for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) {
      int c = y * N + x;
      if (sim.flora[c] == 0) continue;
      double h = Abs(Sin(c * 12.9898) * 43758.5) % 1, g = h * 7.7 % 1, X = x + .2 + h * .6, Z = y + .2 + g * .6;
      bool over = sim.creep[c] != 0;
      double sc = (over ? .85 : .8) + g * .6;
      Put(over ? "bush1" : "bush0", X, GroundY(X, Z) - .03, Z, h * 6.28, sc, sc * (.8 + h * .5));
    }
    // small growth gives way to buildings, overgrowth and fire
    bool far = z > 46;
    double thick = Gfx.Growth[gfx.nature];
    for (int j = y0 >> 3; j <= y1 >> 3; j++) for (int i = x0 >> 3; i <= x1 >> 3; i++) {
      if (!wildAt.TryGetValue(i * 100 + j, out List<Plant>? l)) continue;
      foreach (Plant q in l) {
        if (q.small && (sim.creep[q.c] != 0 || sim.ash[q.c] > sim.tick || sim.occ[q.c] != 0 || (far && Hash(q.x) < .4) || Hash(q.x * 3.1 + q.z) >= thick)) continue;
        Put(q.k, q.x, q.y - .04, q.z, q.a, q.s, q.s);
      }
    }
    foreach (Bed b in beds.Values) {
      b.mm.VisibleInstanceCount = b.n;
      if (b.n > 0) b.mm.Buffer = b.data;
    }
  }

  // ---------- animals ----------
  readonly List<Animal> animals = [];
  readonly List<Flock> flocks = [];
  void Fauna() {
    Terrain map = sim.map;
    int N = sim.N;
    var (herd, bird, crawl) = beasts[map.theme];
    animals.Clear();
    flocks.Clear();
    if (gfx.nature == 0) return;
    (double x, double z)? Spot(double far = 14) {
      for (int t = 0; t < 80; t++) {
        double x = 5 + R() * (N - 10), z = 5 + R() * (N - 10);
        if (Meadow(x, z) && map.bases.TrueForAll(b => Hyp(b.x - x, b.y - z) > far)) return (x, z);
      }
      return null;
    }
    for (int i = 0; i < N / 26.0; i++) {
      if (Spot() is not var (x, z)) continue;
      Herd h = new() { x = x, z = z };
      for (int k = 0; k < 3 + R() * 4; k++) animals.Add(new Animal {
        kind = "herd", m = herd, herd = h, x = x + (R() - .5) * 5, z = z + (R() - .5) * 5, yaw = R() * Tau, s = .85 + R() * .3 - (k > 3 ? .25 : 0), t = R() * 6, w = R() * 9, seed = R(),
      });
    }
    for (int i = 0; i < N / 70.0; i++) { // a few small birds, they must not be mistaken for units
      var (x, z) = Spot(6) ?? (N / 2.0, N / 2.0);
      Flock f = new() { x = x, z = z, a = R() * Tau, t = R() * 20, high = map.theme == "aether" ? 3.4 : 6 + R() * 2.5 };
      flocks.Add(f);
      for (int k = 0; k < 3 + R() * 2; k++) animals.Add(new Animal {
        kind = "bird", m = bird, flock = f, x = x, z = z, s = .4 + R() * .12, a = R() * Tau, r = 1.6 + R() * 4, o = R() * 1.6, w = R() * 9, air = 1, t = R() * 9, seed = R(),
      });
    }
    for (int i = 0; i < N / 5.0; i++) if (Spot(4) is var (x, z))
      animals.Add(new Animal { kind = "crawl", m = crawl, x = x, z = z, yaw = R() * Tau, s = .9 + R() * .5, t = R() * 4, seed = R() });
  }
  bool Meadow(double x, double z) {
    int N = sim.N, c = (int)Floor(z) * N + (int)Floor(x);
    return x > 2 && z > 2 && x < N - 2 && z < N - 2 && sim.map.cliff[c] == 0 && sim.map.reachable[c] != 0 && GroundY(x, z) > -.5;
  }
  // Something loud happened
  void Scare(double x, double z, double r) {
    foreach (Flock f in flocks) if (!f.up && Hyp(f.x - x, f.z - z) < r + 4) { f.up = true; f.t = 14 + R() * 20; }
    foreach (Animal a in animals) if (a.kind != "bird" && Hyp(a.x - x, a.z - z) < r) Flee(a, x, z);
  }
  static void Flee(Animal a, double x, double z) {
    double w = Atan2(a.z - z, a.x - x) + (R() - .5) * .9, d = a.kind == "herd" ? 7 + R() * 6 : 2.5;
    a.go = (a.x + Cos(w) * d, a.z + Sin(w) * d);
    a.run = 1;
    a.t = 5;
    if (a.herd != null) { a.herd.x += Cos(w) * 3; a.herd.z += Sin(w) * 3; }
  }
  Entity? Danger(double x, double z, double r) => sim.Near(x, z, r, e => e.Unit && !e.def.inert) is [Entity e, ..] ? e : null;
  readonly Pose wildU = new();
  void DrawAnimals(double dt) {
    double T = time;
    foreach (Flock f in flocks) {
      f.t -= dt;
      f.a += dt * .05;
      if (f.up) {
        f.x += Cos(f.a * 3) * dt * .9;
        f.z += Sin(f.a * 2.3) * dt * .9;
        if (f.x < 8 || f.z < 8 || f.x > sim.N - 8 || f.z > sim.N - 8) { f.x += (sim.N / 2.0 - f.x) * dt * .05; f.z += (sim.N / 2.0 - f.z) * dt * .05; }
        if (f.t >= 0 || f.high <= 4) continue;
        // carrion first, any quiet meadow otherwise
        Remains? r = sim.remains.Count > 0 && R() < .6 ? sim.remains[(int)(R() * sim.remains.Count)] : null;
        double x = r?.x ?? f.x + (R() - .5) * 8, z = r?.y ?? f.z + (R() - .5) * 8;
        f.t = 3;
        if (Meadow(x, z) && Danger(x, z, 6) == null) { f.x = x; f.z = z; f.up = false; f.t = 14 + R() * 24; }
      } else if (f.t < 0 || (Floor(T * 3) != Floor((T - dt) * 3) && Danger(f.x, f.z, 4.6) != null)) { f.up = true; f.t = 15 + R() * 25; }
    }
    foreach (Animal a in animals) {
      bool vis = Near(a.x, a.z, 3);
      if (!vis && ++a.id % 8 != 0) continue; // out of sight they only think now and then
      double d = vis ? dt : dt * 8;
      a.t -= d;
      if (a.kind == "bird") Fly(a, d); else Roam(a, d);
      if (!vis || !Lit(a.x, a.z)) continue;
      Pose u = wildU;
      u.t = T + a.seed * 30;
      u.w = a.w;
      u.mv = a.mv;
      u.wk = a.eat;
      u.aim = a.gallop;
      u.fire = a.air;
      Batch b = Get(a.m);
      Put(b, Solve(b, a.x, a.kind == "bird" ? a.y : GroundY(a.x, a.z), a.z, a.yaw, a.s, u, a.bank), new(.5, .5, .5), 999, 0, 0, a.seed);
    }
  }
  void Roam(Animal a, double d) {
    bool herd = a.herd != null;
    if (a.t < 0 || (a.look -= d) < 0) {
      a.look = .35;
      if (Danger(a.x, a.z, herd ? 5 : 1.8) is Entity e) Flee(a, e.x, e.y);
    }
    if (a.t < 0) {
      a.run = 0;
      if (a.herd is Herd h) {
        if (R() < .06) {
          double x = h.x + (R() - .5) * 16, z = h.z + (R() - .5) * 16;
          if (Meadow(x, z)) { h.x = x; h.z = z; }
        }
        a.go = Hyp(a.x - h.x, a.z - h.z) > 5 || R() < .45 ? (h.x + (R() - .5) * 6, h.z + (R() - .5) * 6) : null;
        a.feed = a.go == null && R() < .75;
        a.t = 2 + R() * 5;
      } else {
        a.go = R() < .6 ? (a.x + (R() - .5) * 3, a.z + (R() - .5) * 3) : null;
        a.t = .6 + R() * 2.4;
      }
    }
    double v = 0;
    if (a.go is var (gx, gz)) {
      double dx = gx - a.x, dz = gz - a.z, w = Atan2(dz, dx);
      a.yaw += Atan2(Sin(w - a.yaw), Cos(w - a.yaw)) * Min(1, d * (a.run != 0 ? 9 : 4));
      v = herd ? a.run != 0 ? 5.4 : .85 : a.run != 0 ? 3.2 : 1.1;
      double x = a.x + Cos(a.yaw) * v * d, z = a.z + Sin(a.yaw) * v * d;
      if (Hyp(dx, dz) < .3) a.go = null;
      else if (Meadow(x, z)) { a.x = x; a.z = z; }
      else a.go = R() < .2 ? null : (a.x - dx * .5 + (R() - .5) * 4, a.z - dz * .5 + (R() - .5) * 4);
    }
    a.mv += ((v > 0 ? 1 : 0) - a.mv) * Min(1, d * 8);
    a.gallop += (a.run - a.gallop) * Min(1, d * 6);
    a.w += v * d * (herd && a.run != 0 ? .42 : 1);
    a.eat += ((a.feed && v == 0 ? 1 : 0) - a.eat) * Min(1, d * 3);
  }
  void Fly(Animal a, double d) {
    Flock f = a.flock!;
    bool ray = f.high < 4;
    a.a += d * (ray ? .32 : .5) * (1 + a.o * .2);
    double r = f.up ? a.r + 2.5 : a.r * .55, dx = f.x + Cos(a.a) * r - a.x, dz = f.z + Sin(a.a * (f.up ? 1 : 1.7)) * r - a.z, g = Max(GroundY(a.x, a.z), Rules.Level * .5), l = Or(Hyp(dx, dz), 1);
    if (!f.up && l < 1.2 && a.y - g < .25) {
      a.air -= a.air * Min(1, d * 7);
      a.y = g;
      a.eat = 1;
      a.bank = 0;
      return;
    }
    a.air += (1 - a.air) * Min(1, d * 6);
    a.eat = 0;
    double v = Min(ray ? 1.5 : 4.4, l * 1.6 + .4), w = Atan2(dz, dx), t = Atan2(Sin(w - a.yaw), Cos(w - a.yaw)), high = f.up ? g + f.high + a.o : g + (l > 1.2 ? .8 + l * .3 : 0);
    a.yaw += t * Min(1, d * 3.4);
    a.bank += (Clamp(t, -.6, .6) - a.bank) * Min(1, d * 3);
    a.x += Cos(a.yaw) * v * d;
    a.z += Sin(a.yaw) * v * d;
    a.y += Clamp(high - a.y, -3 * d, 3.4 * d);
    a.w += d;
  }
}
