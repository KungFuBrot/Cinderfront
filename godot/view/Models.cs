using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Text.Json;
using System.Threading.Tasks;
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
  /// <summary>Fires from both sides in turn: 1 from there, 2 from anywhere along the hull.</summary>
  public int side;
  /// <summary>Barrels of the main weapon, of a dug-in tank and of the side guns, see View.Aim.cs.</summary>
  public Barrel[] arms = [], siege = [];
  /// <summary>One list for each side gun. A rack has a barrel for every missile.</summary>
  public Barrel[][] guns = [];
  public double[][] smoke = [];
  public Sign[] signs = [];
  /// <summary>Where the flame of a burner comes out: joint and place.</summary>
  public (string part, double x, double y, double z)? nozzle;
  /// <summary>Where a beam that wanders comes out.</summary>
  public (string part, double x, double y, double z)? lens;
  public int[] verts = [0, 0, 0];
  /// <summary>Bands that shine in the colour of the player in matches between people, see unit.gdshaderinc.</summary>
  public Vector4 bandA, bandB, bandZ;
  readonly ArrayMesh?[] meshes = new ArrayMesh?[3];
  public double Size => sc > 0 ? sc : 1.15;

  readonly bool[] asked = new bool[3];
  /// <summary>Places and joints of the simplest level, kept for measuring.</summary>
  Vector3[] places = [];
  byte[] joints = [], weights = [];

  /// <summary>One level, loaded right now.</summary>
  public ArrayMesh Now(int level) => meshes[level] ??= Read(level);
  /// <summary>One level, or the closest one that is there already while the right one is still being loaded in the background.</summary>
  public ArrayMesh Mesh(int level) {
    if (meshes[level] is ArrayMesh m) return m;
    if (level > 0 && !asked[level]) {
      asked[level] = true;
      Task.Run(() => { ArrayMesh x = Read(level); Callable.From(() => meshes[level] ??= x).CallDeferred(); });
    }
    return (level == 2 ? meshes[1] : meshes[2]) ?? Now(0);
  }

  unsafe ArrayMesh Read(int level) {
    using MemoryStream packed = new(FileAccess.GetFileAsBytes($"res://assets/models/{id}.{level}.bin")), raw = new();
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
      if (level == 0) (places, joints, weights) = (pos, bone, wt);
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

  /// <summary>The space a posed model takes up, or only what hangs on one joint.</summary>
  public (Vector3 lo, Vector3 hi) Bounds(Mat[] m, int joint = -1) {
    Now(0);
    Vector3[] p = places;
    byte[] bone = joints, wt = weights;
    Vector3 lo = new(1e9f, 1e9f, 1e9f), hi = -lo;
    for (int i = 0; i < p.Length; i++) {
      int k = 0;
      if (flesh) for (int j = 1; j < 4; j++) if (wt[i * 4 + j] > wt[i * 4 + k]) k = j;
      int b = bone[i * 4 + k];
      if (joint >= 0 && b != joint) continue;
      float[] r = rig.rest[b];
      Vector3 q = m[b].At(p[i].X - r[0], p[i].Y - r[1], p[i].Z - r[2]);
      lo = lo.Min(q);
      hi = hi.Max(q);
    }
    return (lo, hi);
  }

  // ---------- all of them ----------
  static readonly Dictionary<string, Model> all = [];
  /// <summary>A house of the Elites looks the same in the air.</summary>
  public static string Look(string id) => id.EndsWith("_aloft") ? id[..^6] : id;
  public static Model Get(string id) => all[Look(id)];
  public static bool Has(string id) => all.ContainsKey(id);
  public static IEnumerable<Model> All => all.Values;
  public static void LoadAll() {
    if (all.Count > 0) return;
    using JsonDocument doc = JsonDocument.Parse(FileAccess.GetFileAsString("res://assets/models/models.json"));
    using JsonDocument marks = JsonDocument.Parse(FileAccess.GetFileAsString("res://data/marks.json"));
    static double[]? Nums(JsonElement e) => e.ValueKind != JsonValueKind.Array ? null : Array.ConvertAll([.. e.EnumerateArray()], x => x.GetDouble());
    foreach (JsonElement m in doc.RootElement.EnumerateArray()) {
      JsonElement[] parts = [.. m.GetProperty("parts").EnumerateArray()];
      Model M = new() {
        id = m.GetProperty("id").GetString()!, h = m.GetProperty("h").GetDouble(), sc = m.GetProperty("sc").GetDouble(), grow = m.GetProperty("grow").GetDouble(),
        wob = m.GetProperty("wob").GetDouble(), flesh = m.GetProperty("flesh").GetBoolean(), org = m.GetProperty("org").GetBoolean(),
        muzzle = Nums(m.GetProperty("muzzle")), siegeMuzzle = Nums(m.GetProperty("siegeMuzzle")), side = m.GetProperty("side").GetInt32(),
        rig = new Rig(Array.ConvertAll(parts, p => p.GetProperty("n").GetString()!), Array.ConvertAll(parts, p => p.GetProperty("parent").GetInt32()),
          Array.ConvertAll(parts, p => Nums(p.GetProperty("p"))!)),
        verts = Array.ConvertAll(Nums(m.GetProperty("verts"))!, x => (int)x),
      };
      if (m.GetProperty("smoke") is { ValueKind: JsonValueKind.Array } sm) M.smoke = Array.ConvertAll([.. sm.EnumerateArray()], e => Nums(e)!);
      if (m.GetProperty("nozzle") is { ValueKind: JsonValueKind.Array } nz) M.nozzle = (nz[0].GetString()!, nz[1].GetDouble(), nz[2].GetDouble(), nz[3].GetDouble());
      if (m.TryGetProperty("lens", out JsonElement le) && le.ValueKind == JsonValueKind.Array) M.lens = (le[0].GetString()!, le[1].GetDouble(), le[2].GetDouble(), le[3].GetDouble());
      if (m.GetProperty("signs") is { ValueKind: JsonValueKind.Array } sg) M.signs = Array.ConvertAll([.. sg.EnumerateArray()], e => {
        double At(int i) => i < e.GetArrayLength() && e[i].ValueKind == JsonValueKind.Number ? e[i].GetDouble() : double.NaN;
        double[]? color = null;
        for (int i = 5; i < e.GetArrayLength(); i++) if (e[i].ValueKind == JsonValueKind.Array) color = Nums(e[i]);
        return new Sign(e[0].GetString()!, e[1].GetString()!, At(2), At(3), At(4), At(5), At(6), At(7), At(8),
          e.GetArrayLength() > 5 && e[5].ValueKind == JsonValueKind.String ? e[5].GetString() : null, color, At(e.GetArrayLength() - 1));
      });
      if (m.TryGetProperty("arms", out JsonElement ar) && ar.ValueKind == JsonValueKind.Object) {
        Vector3 Place(JsonElement e) => new(e[0].GetSingle(), e[1].GetSingle(), e[2].GetSingle());
        Barrel One(JsonElement b) {
          double Of(string k) => b.GetArrayLength() > 4 && b[4].TryGetProperty(k, out JsonElement v) ? v.GetDouble() : 0;
          return new Barrel(M.rig.IndexOf(b[0].GetString()!), Place(b[1]), Place(b[2]), M.rig.IndexOf(b[3].GetString()!), Of("yaw"), Of("pitch"), Of("lob") != 0, Of("slow") != 0);
        }
        JsonElement[] Items(string n) => ar.TryGetProperty(n, out JsonElement l) ? [.. l.EnumerateArray()] : [];
        (M.arms, M.siege) = (Array.ConvertAll(Items("w"), One), Array.ConvertAll(Items("siege"), One));
        M.guns = Array.ConvertAll(Items("guns"), b => b[0].ValueKind == JsonValueKind.Array ? Array.ConvertAll([.. b.EnumerateArray()], One) : [One(b)]);
      }
      M.rig.feet = Array.ConvertAll([.. m.GetProperty("feet").EnumerateArray()], e => (e[0].GetInt32(), e[1].GetSingle(), e[2].GetSingle(), e[3].GetSingle()));
      M.rig.light = m.GetProperty("light").GetSingle();
      if (marks.RootElement.TryGetProperty(M.id, out JsonElement mk)) {
        float[] a = mk[0].Deserialize<float[]>()!, b = mk[1].Deserialize<float[]>()!;
        (M.bandA, M.bandB, M.bandZ) = (new(a[0], a[1], a[2], a[3]), new(b[0], b[1], b[2], b[3]), new(a[4], a[5], b[4], b[5]));
      }
      if (Anims.Of.TryGetValue(M.id, out var anim)) M.anim = anim;
      all[M.id] = M;
    }
    // an aircraft that was a walker a moment ago has the feet of the walker
    foreach (Model M in all.Values) if (M.id.EndsWith("_jet")) M.rig.feet = all[M.id[..^4]].rig.feet;
  }
}

/// <summary>The joints of everything that is drawn in one frame, as a texture for the shader: three texels each, the rows of a matrix.</summary>
public sealed class Bones {
  /// <summary>Texels in a row: whole joints only, so that none runs over the edge. bones.gdshaderinc counts on it.</summary>
  const int Wide = 341 * 3;
  readonly int rows;
  readonly float[] data;
  readonly byte[] bytes;
  readonly Image img;
  public readonly ImageTexture tex;
  int n;
  public Bones(int rows) {
    this.rows = rows;
    data = new float[Wide * 4 * rows];
    bytes = new byte[data.Length * 4];
    img = Image.CreateEmpty(Wide, rows, false, Image.Format.Rgbaf);
    tex = ImageTexture.CreateFromImage(img);
  }
  /// <summary>Puts a posed skeleton in and returns where it starts, -1 if there is no room left.</summary>
  public int Add(Rig rig, Mat[] m) {
    int first = n;
    if ((n + m.Length) * 12 > data.Length) return -1;
    for (int k = 0, o = n * 12; k < m.Length; k++, o += 12) { // relative to the resting pose
      ref Mat q = ref m[k];
      float[] r = rig.rest[k];
      data[o] = q.a; data[o + 1] = q.b; data[o + 2] = q.c; data[o + 3] = q.x - q.a * r[0] - q.b * r[1] - q.c * r[2];
      data[o + 4] = q.d; data[o + 5] = q.e; data[o + 6] = q.f; data[o + 7] = q.y - q.d * r[0] - q.e * r[1] - q.f * r[2];
      data[o + 8] = q.g; data[o + 9] = q.h; data[o + 10] = q.i; data[o + 11] = q.z - q.g * r[0] - q.h * r[1] - q.i * r[2];
    }
    n += m.Length;
    return first;
  }
  public void Show() {
    Buffer.BlockCopy(data, 0, bytes, 0, n * 48);
    img.SetData(Wide, rows, false, Image.Format.Rgbaf, bytes);
    tex.Update(img);
    n = 0;
  }
}

/// <summary>All instances of one model that are to be drawn in this frame. One draw call, and one more for the shadow.</summary>
public sealed class Batch {
  public readonly Model M;
  public int n;
  float[] data = new float[16 * 12];
  readonly MultiMesh main = new() { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D }, shade = new() { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D };
  readonly MultiMeshInstance3D a, b;
  int cap;
  ArrayMesh? shown;
  public int want;
  /// <summary>See-through things throw no shadow.</summary>
  public bool ghost;

  public Batch(Model m, Node3D scene, Material mat, Material? shadow = null) {
    M = m;
    a = new() { Multimesh = main, MaterialOverride = mat, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off };
    b = new() { Multimesh = shade, MaterialOverride = shadow ?? mat, CastShadow = GeometryInstance3D.ShadowCastingSetting.ShadowsOnly };
    a.SetInstanceShaderParameter("band_a", m.bandA);
    a.SetInstanceShaderParameter("band_b", m.bandB);
    a.SetInstanceShaderParameter("band_z", m.bandZ);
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
    ArrayMesh mesh = M.Mesh(want);
    if (shown != mesh) main.Mesh = shown = mesh;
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
