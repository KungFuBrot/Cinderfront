using System;
using System.Collections.Generic;

namespace Cinderfront.Core;

/// <summary>
/// Mathematics of the simulation. Sine, cosine and arc tangent are computed here instead of asking the system, because their last digits
/// differ from machine to machine, and a match has to run exactly the same way everywhere.
/// </summary>
public static class M {
  public const double Pi = Math.PI;
  const double InvHalfPi = 6.36619772367581382433e-01, HalfPi1 = 1.57079632673412561417e+00, HalfPi1T = 6.07710050650619224932e-11;

  public static double Hyp(double x, double y) => Math.Sqrt(x * x + y * y);

  static double KSin(double x) {
    double z = x * x, v = z * x;
    double r = 8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06
      + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10)));
    return x + v * (-1.66666666666666324348e-01 + z * r);
  }
  static double KCos(double x) {
    double z = x * x;
    double r = z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05
      + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11)))));
    return 1 - (0.5 * z - z * r);
  }
  public static double Sin(double x) {
    double n = Math.Floor(x * InvHalfPi + .5), r = x - n * HalfPi1 - n * HalfPi1T;
    int q = (int)((long)n & 3);
    return q switch { 0 => KSin(r), 1 => KCos(r), 2 => -KSin(r), _ => -KCos(r) };
  }
  public static double Cos(double x) {
    double n = Math.Floor(x * InvHalfPi + .5), r = x - n * HalfPi1 - n * HalfPi1T;
    int q = (int)((long)n & 3);
    return q switch { 0 => KCos(r), 1 => -KSin(r), 2 => -KCos(r), _ => KSin(r) };
  }
  static double Atan(double x) { // for x >= 0
    double hi = 0, lo = 0;
    if (x >= 2.4375) { x = -1 / x; hi = 1.57079632679489655800e+00; lo = 6.12323399573676603587e-17; }
    else if (x >= 1.1875) { x = (x - 1.5) / (1 + 1.5 * x); hi = 9.82793723247329054082e-01; lo = 1.39033110312309984516e-17; }
    else if (x >= .6875) { x = (x - 1) / (x + 1); hi = 7.85398163397448278999e-01; lo = 3.06161699786838301793e-17; }
    else if (x >= .4375) { x = (2 * x - 1) / (2 + x); hi = 4.63647609000806093515e-01; lo = 2.26987774529616870924e-17; }
    double z = x * x, w = z * z;
    double a = z * (3.33333333333329318027e-01 + w * (1.42857142725034663711e-01 + w * (9.09088713343650656196e-02
      + w * (6.66107313738753120669e-02 + w * (4.97687799461593236017e-02 + w * 1.62858201153657823623e-02)))));
    double b = w * (-1.99999999998764832476e-01 + w * (-1.11111104054623557880e-01 + w * (-7.69187620504482999495e-02
      + w * (-5.83357013379057348645e-02 + w * -3.65315727442169155270e-02))));
    return hi == 0 ? x - x * (a + b) : hi - (x * (a + b) - lo - x);
  }
  public static double Atan2(double y, double x) {
    if (x == 0 && y == 0) return 0;
    double ax = Math.Abs(x), ay = Math.Abs(y);
    double r = ax == 0 ? Pi / 2 : Atan(ay / ax);
    if (x < 0) r = Pi - r;
    return y < 0 ? -r : r;
  }
  public static double Clamp(double v, double a, double b) => Math.Max(a, Math.Min(b, v));
  /// <summary>Rounds halves up, like JavaScript.</summary>
  public static double Round(double x) => Math.Floor(x + .5);
  public static int Floor(double x) => (int)Math.Floor(x);

  /// <summary>Sorts in place and keeps the order of equals.</summary>
  public static List<T> Stable<T>(this List<T> l, Func<T, T, double> cmp) {
    if (l.Count < 2) return l;
    if (l.Count <= 24) {
      for (int i = 1; i < l.Count; i++) {
        T x = l[i];
        int j = i - 1;
        while (j >= 0 && cmp(l[j], x) > 0) { l[j + 1] = l[j]; j--; }
        l[j + 1] = x;
      }
      return l;
    }
    T[] a = l.ToArray(), b = new T[a.Length];
    for (int w = 1; w < a.Length; w *= 2) {
      for (int i = 0; i < a.Length; i += 2 * w) {
        int p = i, m = Math.Min(i + w, a.Length), q = m, e = Math.Min(i + 2 * w, a.Length);
        for (int k = i; k < e; k++) b[k] = p < m && (q >= e || !(cmp(a[p], a[q]) > 0)) ? a[p++] : a[q++];
      }
      (a, b) = (b, a);
    }
    for (int i = 0; i < a.Length; i++) l[i] = a[i];
    return l;
  }
  /// <summary>What would stand in front after sorting, or default.</summary>
  public static T? Best<T>(this List<T> l, Func<T, T, double> cmp) {
    if (l.Count == 0) return default;
    T b = l[0];
    for (int i = 1; i < l.Count; i++) if (cmp(b, l[i]) > 0) b = l[i];
    return b;
  }
  public static T? First<T>(this List<T> l) => l.Count > 0 ? l[0] : default;
}

/// <summary>Random numbers from a seed, the same on every machine.</summary>
public sealed class Rng(uint seed) {
  uint a = seed;
  public uint State => a;
  public double Next() {
    a += 0x6d2b79f5;
    uint t = (a ^ (a >> 15)) * (1 | a);
    t = (t + (t ^ (t >> 7)) * (61 | t)) ^ t;
    return (t ^ (t >> 14)) / 4294967296.0;
  }
  public static uint Seed(double s) => unchecked((uint)(long)s);
}
