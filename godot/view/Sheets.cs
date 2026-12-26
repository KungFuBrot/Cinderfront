using System;
using System.Collections.Generic;
using Godot;

namespace Cinderfront;

/// <summary>A colour for effects. May be brighter than white.</summary>
public readonly struct Rgb(double r, double g, double b) {
  public readonly float r = (float)r, g = (float)g, b = (float)b;
  public static Rgb operator *(Rgb c, double k) => new(c.r * k, c.g * k, c.b * k);
  public static Rgb Hex(int c) => FromSrgb(new Color((c >> 16 & 255) / 255f, (c >> 8 & 255) / 255f, (c & 255) / 255f));
  public static Rgb FromSrgb(Color c) { Color l = c.SrgbToLinear(); return new(l.R, l.G, l.B); }
  public float[] Array => [r, g, b];
}

/// <summary>Colours that effects share, and what kinds of particles and beams there are.</summary>
public static class Tone {
  public static readonly Rgb EMBER = new(1, .6, .25), RED = new(1, .1, .04), BLUE = new(.15, .46, 1), ACID = new(.45, .88, .12), GREEN = new(.5, .9, .2),
    SIGNAL = new(1, .2, .1), SKY = new(.4, .72, 1);
  /// <summary>The light of a faction, x for nobody.</summary>
  public static class Fx {
    public static readonly Rgb s = new(1, .5, .12), m = new(.55, 1, .15), r = new(1, .24, .1), e = new(.18, .5, 1), x = new(.7, .4, 1);
    public static Rgb Of(char f) => f switch { 's' => s, 'm' => m, 'r' => r, 'e' => e, _ => x };
  }
  // particles: glow, streak, star, ring and slash are light, the others are matter
  public const int GLOW = 0, FIRE = 1, SMOKE = 2, STREAK = 3, STAR = 4, CHUNK = 5, RING = 6, GOO = 7, SLASH = 8, FLAME = 9;
  // beams: laser with a white core; a shot that is brighter at the front; lightning; light that streams from start to end; just a line
  public const int RAY = 0, TRACE = 1, BOLT = 2, FLOW = 3, ROPE = 4, CONE = 5;
  public static readonly Random dice = new();
  /// <summary>Chance, for things that only exist on the screen.</summary>
  public static double R() => dice.NextDouble();
  public static double Hyp(double x, double y) => Math.Sqrt(x * x + y * y);
  public static double Hyp(double x, double y, double z) => Math.Sqrt(x * x + y * y + z * z);
  public static double Or(double? a, double b) => a is double x && x != 0 ? x : b;
}

/// <summary>Many copies of a small shape in one draw call. The shader decides what the numbers of a copy mean.</summary>
public sealed class Sheet {
  const int Floats = 20;
  public int n;
  readonly int max;
  readonly float[] data;
  readonly MultiMesh mm;
  readonly MultiMeshInstance3D node;
  public Sheet(Node3D scene, Mesh mesh, Material mat, int max, int order) {
    this.max = max;
    data = new float[max * Floats];
    mat.RenderPriority = order;
    mm = new() { TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, UseColors = true, UseCustomData = true, Mesh = mesh, InstanceCount = max, VisibleInstanceCount = 0 };
    node = new() { Multimesh = mm, MaterialOverride = mat, CastShadow = GeometryInstance3D.ShadowCastingSetting.Off, CustomAabb = new Aabb(-500, -500, -500, 1500, 1000, 1500) };
    scene.AddChild(node);
  }
  public bool Full => n >= max;
  /// <summary>Columns of the transform, colour, and four numbers more.</summary>
  public void Put(Vector3 x, Vector3 y, Vector3 z, Vector3 o, float r, float g, float b, float a = 1, float k0 = 1, float k1 = 0, float k2 = 0, float k3 = 0) {
    if (n >= max) return;
    int i = n++ * Floats;
    float[] d = data;
    d[i] = x.X; d[i + 1] = y.X; d[i + 2] = z.X; d[i + 3] = o.X;
    d[i + 4] = x.Y; d[i + 5] = y.Y; d[i + 6] = z.Y; d[i + 7] = o.Y;
    d[i + 8] = x.Z; d[i + 9] = y.Z; d[i + 10] = z.Z; d[i + 11] = o.Z;
    d[i + 12] = r; d[i + 13] = g; d[i + 14] = b; d[i + 15] = a;
    d[i + 16] = k0; d[i + 17] = k1; d[i + 18] = k2; d[i + 19] = k3;
  }
  /// <summary>A copy that lies flat, r wide, turned by an angle.</summary>
  public void Lay(double x, double y, double z, double r, Rgb c, double i = 1, double turn = 0, float k0 = 1, float k1 = 0, float k2 = 0, float k3 = 0) {
    float s = (float)(Math.Sin(turn) * r), q = (float)(Math.Cos(turn) * r);
    Put(new(q, 0, -s), new(0, 1, 0), new(s, 0, q), new((float)x, (float)y, (float)z), (float)(c.r * i), (float)(c.g * i), (float)(c.b * i), 1, k0, k1, k2, k3);
  }
  public void Show() {
    node.Visible = n > 0;
    if (n > 0) mm.Buffer = data;
    mm.VisibleInstanceCount = n;
    n = 0;
  }
}

/// <summary>
/// A cloud of particles in one draw call. There are two of them: light, which only adds, and matter (smoke, fire, dirt), which also covers.
/// </summary>
public sealed class Particles(Node3D scene, int max, bool light, Material mat, Func<double, double, double> ground) {
  struct Bit { public float x, y, z, vx, vy, vz, t, life, s0, s1, r, g, b, a, grav, drag, seed, rot, spin; public int kind; }
  readonly Bit[] d = new Bit[max];
  readonly Sheet sheet = new(scene, Quad, mat, max, light ? 4 : 3);
  int n;
  /// <summary>Fewer of them on weak machines, 0 to 1.</summary>
  public double keep = 1;
  /// <summary>While the game is paused nothing new appears.</summary>
  public bool frozen;
  static readonly ArrayMesh Quad = MakeQuad();
  static ArrayMesh MakeQuad() {
    Godot.Collections.Array a = [];
    a.Resize((int)Mesh.ArrayType.Max);
    a[(int)Mesh.ArrayType.Vertex] = new Vector3[] { new(-1, -1, 0), new(1, -1, 0), new(1, 1, 0), new(-1, 1, 0) };
    a[(int)Mesh.ArrayType.Index] = new[] { 0, 1, 2, 0, 2, 3 };
    ArrayMesh m = new();
    m.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a);
    return m;
  }

  /// <summary>
  /// Place, speed, life in seconds, size at the start and at the end, colour and strength. Without a kind: light glows, small heavy things are
  /// pieces, the rest is smoke. late: seconds until it appears; turn: angle, any if left out.
  /// </summary>
  public void Add(double x, double y, double z, double vx, double vy, double vz, double life, double s0, double s1, Rgb c, double a, double grav = 0, double drag = .8,
      int kind = -1, double late = 0, double turn = double.NaN) {
    if (frozen || n >= max || (keep < 1 && life > .15 && Tone.R() > keep)) return; // what only lights up for a moment always stays
    if (kind < 0) kind = light ? Tone.GLOW : grav > 5 && s0 < .4 ? Tone.CHUNK : Tone.SMOKE;
    bool any = double.IsNaN(turn);
    d[n++] = new Bit {
      x = (float)x, y = (float)y, z = (float)z, vx = (float)vx, vy = (float)vy, vz = (float)vz, t = (float)-late, life = (float)life, s0 = (float)s0, s1 = (float)s1,
      r = c.r, g = c.g, b = c.b, a = (float)a, grav = (float)grav, drag = (float)drag, kind = kind, seed = (float)Tone.R(), rot = (float)(any ? Tone.R() * 6.283 : turn),
      spin = any ? (float)((Tone.R() - .5) * (kind == Tone.CHUNK ? 16 : kind == Tone.SMOKE ? .9 : .4)) : 0,
    };
  }
  public void Add(double x, double y, double z, double vx, double vy, double vz, double life, double s0, double s1, double r, double g, double b, double a, double grav = 0,
      double drag = .8, int kind = -1, double late = 0, double turn = double.NaN)
    => Add(x, y, z, vx, vy, vz, life, s0, s1, new Rgb(r, g, b), a, grav, drag, kind, late, turn);
  public void Clear() => n = 0;

  public void Step(double time) {
    float dt = (float)time;
    for (int i = 0; i < n; i++) {
      ref Bit q = ref d[i];
      q.t += q.t == 0 ? Math.Min(dt, q.life * .5f) : dt; // everything is drawn at least once, also at a low frame rate
      if (q.t >= q.life) {
        d[i--] = d[--n];
        continue;
      }
      if (q.t < 0) continue;
      float f = Math.Max(0, 1 - q.drag * dt), k = q.t / q.life;
      q.vy -= q.grav * dt;
      q.vx *= f;
      q.vz *= f;
      if (q.grav == 0 && q.vy > 0) q.vy *= 1 - (1 - f) * .5f;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      q.rot += q.spin * dt;
      if (q.grav > 5 && q.vy < 0) { // sparks and stones bounce
        float g = (float)ground(q.x, q.z) + .04f;
        if (q.y < g) {
          q.y = g;
          q.vy *= -.35f;
          q.vx *= .55f;
          q.vz *= .55f;
          q.spin *= .4f;
        }
      }
      float slow = q.kind is Tone.FIRE or Tone.SMOKE ? 1 - (1 - k) * (1 - k) : k; // clouds open quickly, then slow down
      float a = q.a * (q.kind == Tone.FIRE ? Math.Min(1, (1 - k) * 5) : q.kind is Tone.CHUNK or Tone.GOO ? Math.Min(1, (1 - k) * 4) : 1 - k) * Math.Min(1, k * 12 + .4f);
      sheet.Put(new(q.s0 + (q.s1 - q.s0) * slow, q.rot, 0), new(q.vx, q.vy, q.vz), Vector3.Zero, new(q.x, q.y, q.z), q.r, q.g, q.b, a, q.kind, q.seed, 0, k);
    }
    sheet.Show();
  }
}

/// <summary>Beams and lightning, each alive for a moment.</summary>
public sealed class Beams(Node3D scene, Material mat, int max) {
  struct Ray { public Vector3 a, b; public float w, d, i, s, t; public int k; public bool seen; public Rgb c; }
  readonly List<Ray> l = [];
  public bool frozen;
  readonly Sheet sheet = new(scene, Strip(), mat, max, 4);
  static ArrayMesh Strip() {
    Godot.Collections.Array a = [];
    a.Resize((int)Mesh.ArrayType.Max);
    a[(int)Mesh.ArrayType.Vertex] = new Vector3[] { new(0, -1, 0), new(1, -1, 0), new(1, 1, 0), new(0, 1, 0) };
    a[(int)Mesh.ArrayType.Index] = new[] { 0, 1, 2, 0, 2, 3 };
    ArrayMesh m = new();
    m.AddSurfaceFromArrays(Mesh.PrimitiveType.Triangles, a);
    return m;
  }
  public void Add(Vector3 a, Vector3 b, double w, Rgb c, double d, double i, int k) {
    if (l.Count < max && !frozen) l.Add(new Ray { a = a, b = b, w = (float)w, c = c, d = (float)d, i = (float)i, k = k, s = (float)Tone.R() });
  }
  public void Clear() => l.Clear();
  public void Step(double dt) {
    int o = 0;
    for (int i = 0; i < l.Count; i++) {
      Ray r = l[i];
      if (r.seen) r.t += (float)dt; // everything is drawn at least once, also at a low frame rate
      r.seen = true;
      if (r.t >= r.d) continue;
      l[o++] = r;
      float k = 1 - r.t / r.d;
      sheet.Put(r.a, r.b, new(r.w * (.45f + .55f * k), r.k, r.s), Vector3.Zero, r.c.r, r.c.g, r.c.b, 1, r.i * k, 1);
    }
    l.RemoveRange(o, l.Count - o);
    sheet.Show();
  }
}
