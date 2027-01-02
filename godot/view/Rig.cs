using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

namespace Cinderfront;

/// <summary>How a joint is moved from its resting place: offset, angles (turned in the order y, x, z) and size.</summary>
public sealed class Joint {
  public double x, y, z, rx, ry, rz, s = 1;
  public void Rest() { x = y = z = rx = ry = rz = 0; s = 1; }
}

/// <summary>What a body is doing right now. Everything the animations know about a unit or building.</summary>
public sealed class Pose {
  /// <summary>Time, time of the wind, way walked, 0 to 1 moving, seconds since the last shot, 0 to 1 working, 0 to 1 dug in.</summary>
  public double t, wind, w, mv, a = 9, wk, sg;
  /// <summary>Turret against the hull, swinging after a turn, nodding, thrown head, where it aims, shots so far, fire of a burner.</summary>
  public double tw, sway, pitch, jolt, aim, shots, fire, hot, eat, belt, hp = 1, open, talk;
  public double sideHit;
  /// <summary>Gathered charge, warhead ready, tier, how far the super unit in the works is.</summary>
  public double cg, load = 1, tier = 1, made = .5;
  public bool brace, dash;
  /// <summary>How far a house of the Elites has unfolded, how far its newest parts have come out, how high it flies.</summary>
  public double unfold = 1, grow = 1, fly;
  /// <summary>How far the kit of the Robots has gone down, a load in both arms.</summary>
  public double down, carry;
  /// <summary>How much of its delivery an Inquisitor still has to put together, 1 to 0.</summary>
  public double kit;
  /// <summary>0 to 1: off the ground, its feet no longer look for it.</summary>
  public double afloat;
  /// <summary>0 to 1: its saw is at work.</summary>
  public double saw;
  /// <summary>A beam that burns: 0 to 1, and where its spot lies seen from the body, to the side and upwards.</summary>
  public double beam, beamY, beamZ;
  /// <summary>0 to 1: has found somebody in reach and takes its stance.</summary>
  public double engaged;
  /// <summary>Seconds since the last shot of each side gun.</summary>
  public double[]? G;
}

/// <summary>A row-major 3x4 matrix.</summary>
[StructLayout(LayoutKind.Sequential)]
public struct Mat {
  public float a, b, c, x, d, e, f, y, g, h, i, z;

  /// <summary>Turned by the angles in the order y, x, z, scaled, then moved.</summary>
  public static Mat Of(double x, double y, double z, double rx, double ry, double rz, double s) {
    float sx = MathF.Sin((float)rx), cx = MathF.Cos((float)rx), sy = MathF.Sin((float)ry), cy = MathF.Cos((float)ry), sz = MathF.Sin((float)rz), cz = MathF.Cos((float)rz),
      k = (float)s;
    return new Mat {
      a = (cy * cz + sy * sx * sz) * k, b = (sy * sx * cz - cy * sz) * k, c = sy * cx * k, x = (float)x,
      d = cx * sz * k, e = cx * cz * k, f = -sx * k, y = (float)y,
      g = (cy * sx * sz - sy * cz) * k, h = (sy * sz + cy * sx * cz) * k, i = cy * cx * k, z = (float)z,
    };
  }
  public static Mat operator *(in Mat p, in Mat q) => new() {
    a = p.a * q.a + p.b * q.d + p.c * q.g, b = p.a * q.b + p.b * q.e + p.c * q.h, c = p.a * q.c + p.b * q.f + p.c * q.i, x = p.a * q.x + p.b * q.y + p.c * q.z + p.x,
    d = p.d * q.a + p.e * q.d + p.f * q.g, e = p.d * q.b + p.e * q.e + p.f * q.h, f = p.d * q.c + p.e * q.f + p.f * q.i, y = p.d * q.x + p.e * q.y + p.f * q.z + p.y,
    g = p.g * q.a + p.h * q.d + p.i * q.g, h = p.g * q.b + p.h * q.e + p.i * q.h, i = p.g * q.c + p.h * q.f + p.i * q.i, z = p.g * q.x + p.h * q.y + p.i * q.z + p.z,
  };
  /// <summary>Part of the way from one pose to another that is not far from it.</summary>
  public static Mat Mix(in Mat p, in Mat q, float k) => new() {
    a = p.a + (q.a - p.a) * k, b = p.b + (q.b - p.b) * k, c = p.c + (q.c - p.c) * k, x = p.x + (q.x - p.x) * k,
    d = p.d + (q.d - p.d) * k, e = p.e + (q.e - p.e) * k, f = p.f + (q.f - p.f) * k, y = p.y + (q.y - p.y) * k,
    g = p.g + (q.g - p.g) * k, h = p.h + (q.h - p.h) * k, i = p.i + (q.i - p.i) * k, z = p.z + (q.z - p.z) * k,
  };
  public readonly Godot.Vector3 At(double px, double py, double pz) => new(
    (float)(a * px + b * py + c * pz + x), (float)(d * px + e * py + f * pz + y), (float)(g * px + h * py + i * pz + z));
  public readonly float Size => MathF.Sqrt(a * a + d * d + g * g);
  /// <summary>Leans a turned body: by an angle around a horizontal axis.</summary>
  public static Mat Lean(double lx, double lz) {
    double l = Math.Sqrt(lx * lx + lz * lz);
    if (l < 1e-6) return new Mat { a = 1, e = 1, i = 1 };
    double n = Math.Min(.6, l), ux = lz / l, uz = -lx / l, c = Math.Cos(n), s = Math.Sin(n), t = 1 - c;
    return new Mat {
      a = (float)(t * ux * ux + c), b = (float)(-s * uz), c = (float)(t * ux * uz), d = (float)(s * uz), e = (float)c, f = (float)(-s * ux), g = (float)(t * ux * uz), h = (float)(s * ux),
      i = (float)(t * uz * uz + c),
    };
  }
}

/// <summary>The skeleton of a model: named joints, each hanging on another one.</summary>
public sealed class Rig {
  public readonly string[] names;
  public readonly int[] parent;
  public readonly double[][] pivot;
  /// <summary>Where the joints are when nothing moves.</summary>
  public readonly float[][] rest;
  public readonly Joint[] joints;
  readonly Dictionary<string, int> index = [];
  /// <summary>Points under the feet of whoever walks, each seen from its joint, and how much of a leap is spent in the air.</summary>
  public (int joint, float x, float y, float z)[] feet = [];
  public float light;
  /// <summary>Joints in the world after Solve.</summary>
  public readonly Mat[] mats;
  public int Count => joints.Length;

  public Rig(string[] names, int[] parent, double[][] pivot) {
    this.names = names;
    this.parent = parent;
    this.pivot = pivot;
    joints = new Joint[names.Length];
    mats = new Mat[names.Length];
    rest = new float[names.Length][];
    for (int i = 0; i < names.Length; i++) {
      joints[i] = new Joint();
      index[names[i]] = i;
      float[] q = parent[i] < 0 ? [0, 0, 0] : rest[parent[i]];
      rest[i] = [q[0] + (float)pivot[i][0], q[1] + (float)pivot[i][1], q[2] + (float)pivot[i][2]];
    }
  }
  public Joint this[string n] => joints[index[n]];
  public Joint? Find(string n) => index.TryGetValue(n, out int i) ? joints[i] : null;
  public bool Has(string n) => index.ContainsKey(n);
  public int IndexOf(string n) => index.GetValueOrDefault(n, -1);

  /// <summary>Poses the skeleton and puts it into the world.</summary>
  public Mat[] Solve(Action<Rig, Pose> anim, Pose? u, double x, double y, double z, double yaw, double s, double tilt = 0, double lx = 0, double lz = 0) {
    foreach (Joint j in joints) j.Rest();
    if (u != null) {
      anim(this, u);
      if (feet.Length > 0 && Find("torso") is Joint torso && Find("head") is Joint head)
        Moves.Balance(u, torso, head);
      if (u.talk > 0) {
        if (Find("jaw") is Joint jaw) jaw.rz -= .48 * u.talk;
        if ((Find("head") ?? Find("bust") ?? Find("tur") ?? Find("body") ?? Find("hull")) is Joint h) {
          h.rz += (.048 + Math.Sin(u.t * 3.7) * .046) * u.talk;
          h.ry += Math.Sin(u.t * 2.3) * .085 * u.talk;
        }
      }
      if ((u.jolt != 0 || u.sideHit != 0) && (Find("head") ?? Find("bust") ?? Find("tur")) is Joint q) {
        q.rz -= u.jolt * .66;
        q.rx += u.sideHit * .48;
        q.ry -= u.sideHit * .26;
      }
    }
    Mat root = Mat.Of(0, 0, 0, tilt, -yaw, 0, s);
    if (lx != 0 || lz != 0) root = Mat.Lean(lx, lz) * root;
    root.x = (float)x;
    root.y = (float)y;
    root.z = (float)z;
    for (int i = 0; i < joints.Length; i++) {
      Joint a = joints[i];
      double[] p = pivot[i];
      Mat m = Mat.Of(p[0] + a.x, p[1] + a.y, p[2] + a.z, a.rx, a.ry, a.rz, a.s);
      mats[i] = parent[i] < 0 ? root * m : mats[parent[i]] * m;
    }
    if (u != null && feet.Length > 0) { // the lowest foot stands on the ground, whatever the rest of the body does
      float a = root.b, c = root.e, d = root.h, low = 9;
      foreach (var (k, px, py, pz) in feet) {
        ref Mat e = ref mats[k];
        low = MathF.Min(low, (e.a * px + e.b * py + e.c * pz + e.x - root.x) * a + (e.d * px + e.e * py + e.f * pz + e.y - root.y) * c
          + (e.g * px + e.h * py + e.i * pz + e.z - root.z) * d);
      }
      low /= a * a + c * c + d * d;
      if (low > 0) low *= 1 - light;
      low *= 1 - (float)u.afloat;
      for (int i = 0; i < mats.Length; i++) { mats[i].x -= a * low; mats[i].y -= c * low; mats[i].z -= d * low; }
    }
    return mats;
  }
}
