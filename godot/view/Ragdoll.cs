using System;
using System.Linq;
using Godot;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>
/// How a person goes down. The body is eleven points held together by rods: hips, shoulders, head, knees, feet and hands. When somebody dies
/// the muscles let go within a moment, the knees give way, and whatever speed there was, from running or from the blow, carries on. The
/// points then tell every joint of the model where it is. The browser version has the same in src/render/ragdoll.js
/// </summary>
public sealed class Ragdoll {
  const int HL = 0, HR = 1, SL = 2, SR = 3, HEAD = 4, KL = 5, KR = 6, FL = 7, FR = 8, AL = 9, AR = 10, N = 11;
  const float Step = 1 / 120f;
  /// <summary>Rods: between which points, how stiff.</summary>
  static readonly (int i, int j, float s)[] rods = [
    (HL, HR, 1), (SL, SR, 1), (HL, SL, .7f), (HR, SR, .7f), (HL, SR, .7f), (HR, SL, .7f), (HEAD, SL, 1), (HEAD, SR, 1), (HL, KL, 1), (HR, KR, 1), (KL, FL, 1), (KR, FR, 1), (SL, AL, 1), (SR, AR, 1),
  ];
  /// <summary>How close two points may come, as a share of how far apart they are in somebody who stands upright: nobody folds up like a knife.</summary>
  static readonly (int i, int j, float s)[] apart = [
    (HEAD, HL, .9f), (HEAD, HR, .9f), (SL, KL, .62f), (SR, KR, .62f), (HL, FL, .42f), (HR, FR, .42f), (KL, KR, .9f), (FL, FR, .8f), (AL, HR, .5f), (AR, HL, .5f), (AL, AR, .45f),
  ];
  /// <summary>Of the body at every point.</summary>
  static readonly float[] thick = [.1f, .1f, .11f, .11f, .1f, .06f, .06f, .05f, .05f, .05f, .05f];
  static readonly string[] joints = ["hip", "torso", "head", "legL", "legR", "shinL", "shinR", "armL", "armR"];
  static readonly (int h, int k, int f)[] legs = [(HL, KL, FL), (HR, KR, FR)];
  readonly Mat[] rest, D;
  readonly int[] parent, I;
  readonly Vector3[] p, from, old = new Vector3[N];
  readonly float[] len, gap, low = new float[N];
  readonly float k, hold;
  readonly Quaternion hipQ, topQ;
  readonly int weak;
  float t, left;
  bool down;

  public static bool Fits(Rig r) => joints.All(r.Has);
  /// <summary>rest: the joints in the world when it happened; run: speed it was going at; hit: direction of the blow (length: how hard).</summary>
  public Ragdoll(Rig rig, Mat[] rest, Vector3 run, Vector3 hit) {
    this.rest = rest;
    D = new Mat[rest.Length];
    parent = rig.parent;
    I = [.. joints.Select(rig.IndexOf)];
    Vector3 O(int i) => At(rest[I[i]]);
    k = O(3).DistanceTo(O(5)) / .25f;
    float sc = rest[I[1]].Size;
    Vector3 Tip(int i, double x, double y, double z) => rest[I[i]].At(x * k / sc, y * k / sc, z * k / sc);
    p = [O(3), O(4), O(7), O(8), Tip(2, .01, .12, 0), O(5), O(6), Tip(5, .02, -.24, 0), Tip(6, .02, -.24, 0), Tip(7, .12, -.24, 0), Tip(8, .12, -.24, 0)];
    from = [.. p];
    len = [.. rods.Select(r => p[r.i].DistanceTo(p[r.j]))];
    // lengths of somebody who stands: knees and hands may be anywhere at this moment
    gap = [.. apart.Select(r => r.s * k * (r.i switch { HEAD => .5f, SL or SR => .55f, HL or HR => .49f, KL => .14f, FL => .17f, _ => .45f }))];
    hipQ = Frame(p[HL], p[HR]).Inverse();
    topQ = Frame(p[SL], p[SR]).Inverse();
    // the blow takes the upper body along, the legs only follow. Nobody falls exactly like the one before
    float turn = (float)(R() - .5) * 1.6f, up = Math.Max(0, hit.Length() - .7f) * 1.5f;
    Vector3 way = run.LengthSquared() > .1f ? run : hit;
    for (int i = 0; i < N; i++) {
      float s = i == HEAD ? 1.25f : i is SL or SR ? 1.1f : i > 8 ? 1.3f : i < 2 ? .7f : i < 7 ? .35f : .12f;
      Vector3 v = run * (i is FL or FR ? .85f : 1) + hit * (s * 1.8f);
      v.Y += up * (.5f + s * .5f);
      if (i is SL or AL) v += way * (turn * .4f);
      if (i is SR or AR) v -= way * (turn * .4f);
      old[i] = p[i] - v * Step;
    }
    weak = R() < .5 ? KL : KR; // this knee gives way first
    hold = (float)(.1 + R() * .22); // seconds until the last strength is gone
  }
  static Vector3 At(in Mat m) => new(m.x, m.y, m.z);
  Vector3 Mid(int i, int j) => (p[i] + p[j]) * .5f;
  public Vector3 Hips => Mid(HL, HR);
  // a turn that brings the side of the body to z and its spine to y
  Quaternion Frame(Vector3 l, Vector3 r) {
    Vector3 z = (r - l).Normalized(), x = (Mid(SL, SR) - Mid(HL, HR)).Cross(z).Normalized();
    return new Basis(x, z.Cross(x), z).GetRotationQuaternion();
  }
  // the shortest way from one direction to another
  static Quaternion Between(Vector3 a, Vector3 b) {
    a = a.Normalized();
    b = b.Normalized();
    float w = 1 + a.Dot(b);
    Vector3 c = a.Cross(b);
    return w < 1e-5f ? new Quaternion(Math.Abs(a.X) > .9f ? new Vector3(-a.Y, a.X, 0).Normalized() : new Vector3(0, -a.Z, a.Y).Normalized(), MathF.PI) : new Quaternion(c.X, c.Y, c.Z, w).Normalized();
  }
  void Rod(int i, int j, float want, float s) {
    Vector3 a = p[j] - p[i];
    float l = Math.Max(1e-6f, a.Length());
    a *= (l - want) / l * .5f * s;
    p[i] += a;
    p[j] -= a;
  }

  /// <summary>ground: height at a place. Returns true at the moment the body hits it.</summary>
  public bool Move(double dt, Func<double, double, double> ground) {
    if (t > 2.2f) return false;
    bool hit = false;
    for (int i = 0; i < N; i++) low[i] = (float)ground(p[i].X, p[i].Z) + thick[i] * k;
    for (left += (float)Math.Min(.1, dt); left >= Step; left -= Step) {
      t += Step;
      float slack = Math.Min(1, t / hold), drag = t > 1.1f ? .97f : .996f;
      for (int i = 0; i < N; i++) {
        Vector3 v = (p[i] - old[i]) * drag;
        old[i] = p[i];
        p[i] += v;
        p[i].Y -= 8.5f * (i < 5 ? .3f + .7f * slack : 1) * Step * Step;
      }
      float top = (p[HL].Y + p[HR].Y) / 2; // nobody turns a somersault
      for (int i = KL; i <= FR; i++) if (p[i].Y > top && p[i].Y > old[i].Y) old[i].Y += (p[i].Y - old[i].Y) * .35f;
      Vector3 F = (Mid(SL, SR) - Mid(HL, HR)).Cross(p[HR] - p[HL]).Normalized(); // forward, as the hips see it
      if (t < hold) p[weak] += F * (k * .0016f);
      for (int n = 0; n < 5; n++) {
        for (int r = 0; r < rods.Length; r++) Rod(rods[r].i, rods[r].j, len[r], rods[r].s);
        for (int r = 0; r < apart.Length; r++) if (p[apart[r].i].DistanceTo(p[apart[r].j]) < gap[r]) Rod(apart[r].i, apart[r].j, gap[r], 1);
        foreach (var (h, kn, f) in legs) { // knees only bend one way
          float s = .01f * k - (p[kn] - (p[h] + p[f]) * .5f).Dot(F);
          if (s <= 0) continue;
          p[kn] += F * (s * .5f);
          p[f] -= F * (s * .25f);
        }
        for (int i = 0; i < N; i++) {
          if (p[i].Y >= low[i]) continue;
          if (!down && i < 5 && old[i].Y - p[i].Y > .8f * Step) down = hit = true;
          p[i].Y = low[i];
          if (n > 0) continue;
          float g = i is FL or FR ? .1f : .2f; // the feet still take a step, the rest slides and stops
          old[i] = new(old[i].X + (p[i].X - old[i].X) * g, p[i].Y, old[i].Z + (p[i].Z - old[i].Z) * g);
        }
      }
    }
    return hit;
  }

  static Mat Turn(Quaternion q, Vector3 now, Vector3 was) {
    Basis b = new(q);
    Vector3 o = now - b * was;
    return new Mat { a = b.X.X, b = b.Y.X, c = b.Z.X, x = o.X, d = b.X.Y, e = b.Y.Y, f = b.Z.Y, y = o.Y, g = b.X.Z, h = b.Y.Z, i = b.Z.Z, z = o.Z };
  }
  // a bone turns with what it hangs on, and then the shortest way to where its end is
  Quaternion Bone(int j, Quaternion on, int i, int e) {
    Quaternion q = (Between(on * (from[e] - from[i]), p[e] - p[i]) * on).Normalized();
    D[I[j]] = Turn(q, p[i], from[i]);
    return q;
  }
  /// <summary>Puts every joint where the points say. sunk: how far everything has gone into the ground.</summary>
  public void Pose(Mat[] to, double sunk) {
    Quaternion hip = (Frame(p[HL], p[HR]) * hipQ).Normalized(), top = (Frame(p[SL], p[SR]) * topQ).Normalized();
    D[I[0]] = Turn(hip, Mid(HL, HR), (from[HL] + from[HR]) * .5f);
    D[I[1]] = Turn(top, Mid(SL, SR), (from[SL] + from[SR]) * .5f);
    Vector3 neck = At(rest[I[2]]), now = D[I[1]].At(neck.X, neck.Y, neck.Z); // the head sits on the neck, which is part of the chest
    D[I[2]] = Turn((Between(top * (from[HEAD] - neck), p[HEAD] - now) * top).Normalized(), now, neck);
    Quaternion l = Bone(3, hip, HL, KL), r = Bone(4, hip, HR, KR);
    Bone(5, l, KL, FL);
    Bone(6, r, KR, FR);
    Bone(7, top, SL, AL);
    Bone(8, top, SR, AR);
    for (int i = 0; i < rest.Length; i++) {
      if (Array.IndexOf(I, i) < 0) D[i] = D[parent[i]];
      to[i] = D[i] * rest[i];
      to[i].y -= (float)sunk;
    }
  }
}
