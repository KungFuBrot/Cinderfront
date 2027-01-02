using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>The ground, the fog of war, and what lies flat on the earth: burns, light, waves.</summary>
public sealed partial class View {
  ShaderMaterial groundMat = null!, dustMat = null!;
  MultiMeshInstance3D dust = null!;
  readonly List<(string m, double x, double y, double z, double a, double s, double r)> statics = [];

  void MakeGround(string lean) {
    Terrain map = sim.map;
    int N = sim.N, W = N + 1, G = N * 3 + 1;
    const int K = 3;
    float[] H = map.H;
    Vector3[] pos = new Vector3[G * G], nor = new Vector3[G * G];
    Rng rnd = new(5);
    static double Step(double f) { f = Clamp((f - .18) / .64, 0, 1); return f * f * (3 - 2 * f); }
    for (int j = 0, k = 0; j < G; j++) for (int i = 0; i < G; i++, k++) {
      double x = i / (double)K, y = j / (double)K, h, ox = 0, oy = 0;
      int cx = Min(N - 1, (int)x), cy = Min(N - 1, (int)y), a = cy * W + cx;
      if (Max(Max(H[a], H[a + 1]), Max(H[a + W], H[a + W + 1])) - Min(Min(H[a], H[a + 1]), Min(H[a + W], H[a + W + 1])) > .75) { // a cliff: steep in the middle, and rugged
        double fx = Step(x - cx), fy = Step(y - cy);
        h = (H[a] * (1 - fx) + H[a + 1] * fx) * (1 - fy) + (H[a + W] * (1 - fx) + H[a + W + 1] * fx) * fy + (rnd.Next() - .5) * .35;
        if (i % K != 0 && j % K != 0) { ox = (rnd.Next() - .5) * .22; oy = (rnd.Next() - .5) * .22; }
      } else h = map.Height(x, y) + Sin(x * 1.3 + Sin(y * .9)) * .03 * (map.cliff[cy * N + cx] != 0 ? 1 : .7);
      pos[k] = V(x + ox, h, y + oy);
    }
    for (int j = 0; j < G - 1; j++) for (int i = 0; i < G - 1; i++) {
      int a = j * G + i;
      foreach (var (p, q, r) in new[] { (a, a + 1, a + G), (a + 1, a + G + 1, a + G) }) {
        Vector3 n = (pos[r] - pos[p]).Cross(pos[q] - pos[p]);
        nor[p] += n;
        nor[q] += n;
        nor[r] += n;
      }
    }
    for (int i = 0; i < nor.Length; i++) nor[i] = nor[i].Normalized();
    groundMat = Make("ground" + lean, true);
    foreach (var (n, t) in new[] { ("tile_a", th.tiles[0]), ("tile_b", th.tiles[1]), ("tile_c", th.tiles[2]), ("tile_g", "grass") }) groundMat.SetShaderParameter(n, Tex(t));
    foreach (var (n, v) in new[] { ("dark", th.a), ("bright", th.b), ("second", th.c), ("cliff", th.cliff), ("abyss", th.abyss) }) groundMat.SetShaderParameter(n, v);
    groundMat.RenderPriority = 100; // drawn last, so that nothing is computed that a unit covers
    groundMat.SetShaderParameter("sun_color", Hex(th.sun));
    groundMat.SetShaderParameter("sun_dir", new Vector3(17, 34, 12).Normalized());
    // in tiles, so that only what the camera sees is drawn. Only cliffs throw a shadow
    const int T = 10 * K;
    for (int ty = 0; ty < G - 1; ty += T) for (int tx = 0; tx < G - 1; tx += T) {
      int w = Min(T, G - 1 - tx), h = Min(T, G - 1 - ty), n = 0;
      Vector3[] P = new Vector3[(w + 1) * (h + 1)], Q = new Vector3[P.Length];
      int[] idx = new int[w * h * 6];
      double lo = 99, hi = -99;
      for (int j = 0, k = 0; j <= h; j++) for (int i = 0; i <= w; i++, k++) {
        int a = (ty + j) * G + tx + i;
        P[k] = pos[a];
        Q[k] = nor[a];
        lo = Min(lo, pos[a].Y);
        hi = Max(hi, pos[a].Y);
        if (i == w || j == h) continue;
        foreach (int c in new[] { k, k + 1, k + w + 1, k + 1, k + w + 2, k + w + 1 }) idx[n++] = c;
      }
      Godot.Collections.Array arr = [];
      arr.Resize((int)Mesh.ArrayType.Max);
      arr[(int)Mesh.ArrayType.Vertex] = P;
      arr[(int)Mesh.ArrayType.Normal] = Q;
      arr[(int)Mesh.ArrayType.Index] = idx;
      ArrayMesh mesh = new();
      mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arr);
      world.AddChild(new MeshInstance3D {
        Mesh = mesh, MaterialOverride = groundMat, Layers = 2, CastShadow = hi - lo > 1 ? GeometryInstance3D.ShadowCastingSetting.On : GeometryInstance3D.ShadowCastingSetting.Off,
      });
    }

    ShaderMaterial deep = Make("abyss");
    deep.SetShaderParameter("crust", Tex("plates"));
    deep.SetShaderParameter("abyss", th.abyss);
    world.AddChild(new MeshInstance3D {
      Mesh = new PlaneMesh { Size = new Vector2(N, N) }, MaterialOverride = deep, Position = V(N / 2.0, -3.3, N / 2.0), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off,
    });
    Skirt(pos, G);
    // stones and landmarks
    statics.Clear();
    foreach (Prop p in map.props) statics.Add(($"p_{map.theme}{p.k}", p.x, map.Height(p.x, p.y) - .05, p.y, p.a, p.big ? p.s : p.s * .38, 5));
    foreach (Mark p in map.marks) statics.Add((p.id, p.x, map.Height(p.x, p.y) - .04, p.y, p.a, 1, 11));
    // sparks or seeds in the air
    dustMat = new ShaderMaterial { Shader = Load("dust") };
    dustMat.SetShaderParameter("tone", Hex(th.dust));
    mats.Add(dustMat);
    MultiMesh mm = new() { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, Mesh = new QuadMesh { Size = new Vector2(2, 2) }, InstanceCount = 500 };
    Rng air = new(9);
    for (int i = 0; i < 500; i++) mm.SetInstanceTransform(i, new Transform3D(Basis.Identity, V(air.Next(), air.Next(), air.Next())));
    dust = new() { Multimesh = mm, MaterialOverride = dustMat, CustomAabb = new Aabb(-500, -500, -500, 1500, 1000, 1500), CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
    world.AddChild(dust);
  }

  // The edge of the world drops into the dark. Without it the glowing flood of the abyss, which lies deeper, would show as a strip below the last row
  void Skirt(Vector3[] pos, int G) {
    const float Deep = -40;
    List<Vector3> P = [];
    List<int> I = [];
    for (int side = 0; side < 4; side++) for (int i = 0; i < G; i++) {
      int a = side switch { 0 => i, 1 => (G - 1) * G + i, 2 => i * G, _ => i * G + G - 1 };
      P.Add(pos[a]);
      P.Add(pos[a] with { Y = Deep });
      if (i == 0) continue;
      int k = P.Count - 4;
      I.AddRange([k, k + 1, k + 2, k + 1, k + 3, k + 2]);
    }
    Godot.Collections.Array arr = [];
    arr.Resize((int)Mesh.ArrayType.Max);
    arr[(int)Mesh.ArrayType.Vertex] = P.ToArray();
    arr[(int)Mesh.ArrayType.Index] = I.ToArray();
    ArrayMesh mesh = new();
    mesh.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, arr);
    world.AddChild(new MeshInstance3D {
      Mesh = mesh, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off, MaterialOverride = new StandardMaterial3D {
        ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, CullMode = BaseMaterial3D.CullModeEnum.Disabled, AlbedoColor = env.BackgroundColor, DisableFog = true,
      },
    });
  }

  // ---------- fog of war ----------
  // red: how clearly it is seen, green: overgrown, blue: trodden down, alpha: burnt
  byte[] fowData = [];
  float[] fowv = [];
  Image fowImg = null!;
  ImageTexture fowTex = null!;
  double fowT, treadT;
  /// <summary>How clearly a cell is seen, 0 to 1. For the small map.</summary>
  public float[] Fog => fowv;
  void MakeFow() {
    int N = sim.N;
    fowData = new byte[N * N * 4];
    fowv = new float[N * N];
    fowImg = Image.CreateEmpty(N, N, false, Image.Format.Rgba8);
    fowTex = ImageTexture.CreateFromImage(fowImg);
    fowT = treadT = 0;
  }
  void UpdateFow(bool now) {
    int N = sim.N;
    Player p = sim.players[pl];
    for (int i = 0; i < N * N; i++) {
      float t = reveal || p.vis[i] != 0 ? 1 : p.seen[i] != 0 ? .3f : .035f;
      fowv[i] += (t - fowv[i]) * (now ? 1 : .3f);
      fowData[i * 4] = (byte)(fowv[i] * 255);
      int c = sim.creep[i] != 0 ? 255 : 0, g = fowData[i * 4 + 1], h = sim.ash[i] > sim.tick ? 255 : 0, q = fowData[i * 4 + 3];
      fowData[i * 4 + 1] = (byte)(now ? c : Abs(c - g) < 6 ? c : g + (c - g) * .2);
      if (h != q) fowData[i * 4 + 3] = (byte)(now ? h : h > 0 ? Min(255, q + 26) : Max(0, q - 4));
    }
    fowImg.SetData(N, N, false, Image.Format.Rgba8, fowData);
    fowTex.Update(fowImg);
  }
  // The ground around buildings is trodden down
  void Tread() {
    int N = sim.N;
    for (int i = 2; i < fowData.Length; i += 4) fowData[i] = 0;
    foreach (Entity b in sim.list) {
      if (b.kind != Kind.Building || b.dead || b.def.F == 'm' || b.def.trap != null) continue;
      double r = b.def.size / 2.0 + .5;
      for (int y = (int)Floor(b.y - r); y < b.y + r; y++) for (int x = (int)Floor(b.x - r); x < b.x + r; x++) {
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        double d = Hyp(Max(0, Abs(x + .5 - b.x) - r + 1.2), Max(0, Abs(y + .5 - b.y) - r + 1.2));
        int q = (y * N + x) * 4 + 2;
        fowData[q] = (byte)Max(fowData[q], 255 * Clamp(1.25 - d * .7, 0, 1) * (b.prog < 1 ? .4 + .6 * b.prog : 1));
      }
    }
  }

  // ---------- light and dirt on the ground ----------
  void DrawWaves(double dt) {
    foreach (Wave w in waves) {
      w.t += dt;
      double k = w.t / w.d;
      if (k is >= 1 or < 0) continue;
      waveSheet.Lay(w.x, w.y, w.z, w.r * (1 - Pow(1 - k, 3)), w.c, Pow(1 - k, 1.5) * w.i);
    }
    waves.RemoveAll(w => w.t >= w.d);
    waveSheet.Show();
  }
  /// <summary>A half ball of light.</summary>
  void PutDome(double x, double y, double z, double r, double h, Rgb c, double i)
    => domeSheet.Put(V(r, 0, 0), V(0, h, 0), V(0, 0, r), V(x, y, z), (float)(c.r * i), (float)(c.g * i), (float)(c.b * i));
  // Firelight on the ground, and the strongest four also fall on units and buildings
  void DrawScorch(double dt) {
    List<(Pool l, double k, double w)> strong = [];
    bool night = dark > .4; // then also whatever burns on and on lights up those around it
    foreach (Pool l in glows) {
      double k = l.i * Pow(1 - l.t / l.d, 2);
      poolSheet.Lay(l.x, GroundY(l.x, l.z) + .06, l.z, l.r, l.c, k);
      if ((l.d > .02 || night && l.c.r > l.c.b) && k * l.r > .25) strong.Add((l, k, k * l.r - Hyp(l.x - lookX, l.z - lookZ) * .03));
      l.t += dt;
    }
    poolSheet.Show();
    strong.Sort((a, b) => b.w.CompareTo(a.w));
    for (int i = 0; i < fires.Length; i++) {
      if (i >= strong.Count) { fires[i] = new(0, -99, 0, 1); fireColors[i] = Vector3.Zero; continue; }
      var (l, k, _) = strong[i];
      fires[i] = new((float)l.x, (float)(GroundY(l.x, l.z) + l.y), (float)l.z, (float)(l.r * 1.25));
      fireColors[i] = new Vector3(l.c.r, l.c.g, l.c.b) * (float)(k * 6);
    }
    glows.RemoveAll(l => l.t >= l.d);
    foreach (Burn s in scorch) {
      s.t += dt;
      if (!Lit(s.x, s.z)) continue;
      burnSheet.Lay(s.x, s.y + .045, s.z, s.r * Min(1, s.t * 12 + .3) * 1.25, new(1, 1, 1), 1, s.a, (float)s.t, (float)s.s, s.acid, (float)Min(1, (s.d - s.t) / (s.acid > 0 ? 3 : 8)));
    }
    scorch.RemoveAll(s => s.t >= s.d);
    burnSheet.Show();
  }
}
