using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Text.Json;
using Godot;
using FileAccess = Godot.FileAccess;

namespace Cinderfront;

/// <summary>A light, flame or drip of a building: what it is, the joint it hangs on, where, and the rest as the kind needs it.</summary>
public sealed record Sign(string kind, string part, double x, double y, double z, double a, double b, double c, double d, string? to,
  double[]? color, double last);

/// <summary>One model: skeleton, movement, and the meshes in three levels of detail (0 far away, 2 close up).</summary>
public sealed class Model {
  public string id = "";
  public Rig rig = null!;
  public Action<Rig, Pose> anim = Anims.Of["ore"];
  /// <summary>Height; size on the battlefield, 0 if it is as built; how much it was enlarged after muzzles were placed; trembling of the skin.</summary>
  public double h, sc, grow = 1, wob;
  public bool flesh, org;
  public double[]? muzzle, siegeMuzzle;
  /// <summary>Fires from both sides in turn.</summary>
  public bool side;
  public double[][] smoke = [];
  public Sign[] signs = [];
  /// <summary>Where the flame of a burner comes out: joint and place.</summary>
  public (string part, double x, double y, double z)? nozzle;
  public int[] verts = [0, 0, 0];
  readonly ArrayMesh?[] meshes = new ArrayMesh?[3];
  public double Size => sc > 0 ? sc : 1.15;

  public ArrayMesh Mesh(int level) => meshes[level] ??= Read($"res://assets/models/{id}.{level}.bin");
  public bool Loaded(int level) => meshes[level] != null;

  static unsafe ArrayMesh Read(string path) {
    using MemoryStream packed = new(FileAccess.GetFileAsBytes(path)), raw = new();
    using (BrotliStream b = new(packed, CompressionMode.Decompress)) b.CopyTo(raw);
    byte[] all = raw.GetBuffer();
    ArrayMesh mesh = new();
    fixed (byte* d = all) {
      int n = *(int*)(d + 4), t = *(int*)(d + 8);
      bool flesh = *(int*)(d + 12) != 0;
      float* lo = (float*)(d + 16), hi = lo + 3;
      if (n == 0) return mesh;
      ushort* P = (ushort*)(d + 40);
      sbyte* N = (sbyte*)(P + n * 3);
      byte* C = (byte*)(N + n * 2), A = C + n * 3, B = A + n * 4, I = B + n * (flesh ? 8 : 1);
      Vector3[] pos = new Vector3[n], nor = new Vector3[n];
      Color[] col = new Color[n];
      byte[] mat = new byte[n * 4], bone = new byte[n * 4], wt = flesh ? new byte[n * 4] : [];
      for (int i = 0; i < n; i++) {
        pos[i] = new(lo[0] + P[i * 3] / 65535f * (hi[0] - lo[0]), lo[1] + P[i * 3 + 1] / 65535f * (hi[1] - lo[1]), lo[2] + P[i * 3 + 2] / 65535f * (hi[2] - lo[2]));
        float x = N[i * 2] / 127f, y = N[i * 2 + 1] / 127f, z = 1 - MathF.Abs(x) - MathF.Abs(y);
        if (z < 0) (x, y) = ((1 - MathF.Abs(y)) * (x < 0 ? -1 : 1), (1 - MathF.Abs(x)) * (y < 0 ? -1 : 1));
        nor[i] = new Vector3(x, y, z).Normalized();
        col[i] = new(C[i * 3] / 255f, C[i * 3 + 1] / 255f, C[i * 3 + 2] / 255f);
        for (int k = 0; k < 4; k++) {
          mat[i * 4 + k] = A[i * 4 + k];
          if (flesh) { bone[i * 4 + k] = B[i * 8 + k]; wt[i * 4 + k] = B[i * 8 + 4 + k]; }
        }
        if (!flesh) bone[i * 4] = B[i];
      }
      int[] idx = new int[t];
      // the other way round: Godot looks at triangles from the other side
      for (int i = 0; i < t; i += 3) {
        int a, b, c;
        if (n > 65535) { uint* q = (uint*)I; a = (int)q[i]; b = (int)q[i + 1]; c = (int)q[i + 2]; } else { ushort* q = (ushort*)I; a = q[i]; b = q[i + 1]; c = q[i + 2]; }
        idx[i] = a;
        idx[i + 1] = c;
        idx[i + 2] = b;
      }
      Godot.Collections.Array arrays = [];
      arrays.Resize((int)Godot.Mesh.ArrayType.Max);
      arrays[(int)Godot.Mesh.ArrayType.Vertex] = pos;
      arrays[(int)Godot.Mesh.ArrayType.Normal] = nor;
      arrays[(int)Godot.Mesh.ArrayType.Color] = col;
      arrays[(int)Godot.Mesh.ArrayType.Custom0] = mat;
      arrays[(int)Godot.Mesh.ArrayType.Custom1] = bone;
      if (flesh) arrays[(int)Godot.Mesh.ArrayType.Custom2] = wt;
      arrays[(int)Godot.Mesh.ArrayType.Index] = idx;
      const int U8 = (int)Godot.Mesh.ArrayCustomFormat.Rgba8Unorm;
      long f = U8 << (int)Godot.Mesh.ArrayFormat.FormatCustom0Shift | U8 << (int)Godot.Mesh.ArrayFormat.FormatCustom1Shift;
      if (flesh) f |= (long)U8 << (int)Godot.Mesh.ArrayFormat.FormatCustom2Shift;
      mesh.AddSurfaceFromArrays(Godot.Mesh.PrimitiveType.Triangles, arrays, null, null, (Godot.Mesh.ArrayFormat)f);
      mesh.CustomAabb = new Aabb(-500, -500, -500, 1000, 1000, 1000); // where it stands is only known to the shader
    }
    return mesh;
  }

  // ---------- all of them ----------
  static readonly Dictionary<string, Model> all = [];
  public static Model Get(string id) => all[id];
  public static bool Has(string id) => all.ContainsKey(id);
  public static IEnumerable<Model> All => all.Values;
  public static void LoadAll() {
    if (all.Count > 0) return;
    using JsonDocument doc = JsonDocument.Parse(FileAccess.GetFileAsString("res://assets/models/models.json"));
    static double[]? Nums(JsonElement e) => e.ValueKind != JsonValueKind.Array ? null : Array.ConvertAll([.. e.EnumerateArray()], x => x.GetDouble());
    foreach (JsonElement m in doc.RootElement.EnumerateArray()) {
      JsonElement[] parts = [.. m.GetProperty("parts").EnumerateArray()];
      Model M = new() {
        id = m.GetProperty("id").GetString()!, h = m.GetProperty("h").GetDouble(), sc = m.GetProperty("sc").GetDouble(), grow = m.GetProperty("grow").GetDouble(),
        wob = m.GetProperty("wob").GetDouble(), flesh = m.GetProperty("flesh").GetBoolean(), org = m.GetProperty("org").GetBoolean(),
        muzzle = Nums(m.GetProperty("muzzle")), siegeMuzzle = Nums(m.GetProperty("siegeMuzzle")), side = m.GetProperty("side").GetDouble() != 0,
        rig = new Rig(Array.ConvertAll(parts, p => p.GetProperty("n").GetString()!), Array.ConvertAll(parts, p => p.GetProperty("parent").GetInt32()),
          Array.ConvertAll(parts, p => Nums(p.GetProperty("p"))!)),
        verts = Array.ConvertAll(Nums(m.GetProperty("verts"))!, x => (int)x),
      };
      if (m.GetProperty("smoke") is { ValueKind: JsonValueKind.Array } sm) M.smoke = Array.ConvertAll([.. sm.EnumerateArray()], e => Nums(e)!);
      if (m.GetProperty("nozzle") is { ValueKind: JsonValueKind.Array } nz) M.nozzle = (nz[0].GetString()!, nz[1].GetDouble(), nz[2].GetDouble(), nz[3].GetDouble());
      if (m.GetProperty("signs") is { ValueKind: JsonValueKind.Array } sg) M.signs = Array.ConvertAll([.. sg.EnumerateArray()], e => {
        double At(int i) => i < e.GetArrayLength() && e[i].ValueKind == JsonValueKind.Number ? e[i].GetDouble() : double.NaN;
        double[]? color = null;
        for (int i = 5; i < e.GetArrayLength(); i++) if (e[i].ValueKind == JsonValueKind.Array) color = Nums(e[i]);
        return new Sign(e[0].GetString()!, e[1].GetString()!, At(2), At(3), At(4), At(5), At(6), At(7), At(8),
          e.GetArrayLength() > 5 && e[5].ValueKind == JsonValueKind.String ? e[5].GetString() : null, color, At(e.GetArrayLength() - 1));
      });
      if (Anims.Of.TryGetValue(M.id, out var anim)) M.anim = anim;
      all[M.id] = M;
    }
  }
}

/// <summary>All instances of one model that are to be drawn in this frame. One draw call, and one more for the shadow.</summary>
public sealed class Batch {
  public readonly Model M;
  public int n;
  float[] data = new float[16 * 12];
  readonly MultiMesh main = new() { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D }, shade = new() { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D };
  readonly MultiMeshInstance3D a, b;
  int cap, level = -1;
  public int want;

  public Batch(Model m, Node3D scene, Material mat, uint layers = 1) {
    M = m;
    a = new() { Multimesh = main, MaterialOverride = mat, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off, Layers = layers };
    b = new() { Multimesh = shade, MaterialOverride = mat, CastShadow = GeometryInstance3D.ShadowCastingSetting.ShadowsOnly, Layers = layers };
    scene.AddChild(a);
    scene.AddChild(b);
  }
  public void Free() { a.QueueFree(); b.QueueFree(); }
  /// <summary>bone: where its joints start in the texture; cut: height above which nothing is drawn; mode: see unit.gdshaderinc.</summary>
  public void Put(int bone, float[] team, double cut, double flash, double mode, double seed) {
    if (n * 12 + 12 > data.Length) Array.Resize(ref data, data.Length * 2);
    // rows of a transform; the shader reads its columns
    int o = n++ * 12;
    data[o] = bone;
    data[o + 4] = (float)cut;
    data[o + 8] = (float)flash;
    data[o + 1] = (float)mode;
    data[o + 5] = (float)seed;
    data[o + 9] = team[0];
    data[o + 2] = team[1];
    data[o + 6] = team[2];
    data[o + 10] = (float)M.wob;
  }
  /// <summary>Hands everything to the graphics card.</summary>
  public void Show(bool shadows) {
    a.Visible = n > 0;
    b.Visible = n > 0 && shadows;
    if (n == 0) return;
    if (level != want || main.Mesh == null) { level = want; main.Mesh = M.Mesh(want); }
    if (shadows && shade.Mesh == null) shade.Mesh = M.Mesh(0);
    if (cap < n) {
      cap = Math.Max(n, cap * 2);
      main.InstanceCount = cap;
      shade.InstanceCount = cap;
    }
    if (data.Length != cap * 12) Array.Resize(ref data, cap * 12);
    main.Buffer = data;
    main.VisibleInstanceCount = n;
    if (!shadows) return;
    shade.Buffer = data;
    shade.VisibleInstanceCount = n;
  }
}
