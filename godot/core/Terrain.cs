using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

public sealed class BaseSite { public double x, y, a; public int ore = 8, gas = 2; public double amt = 1500, gasAmt = 2500; }
public sealed class NodeSite { public string t = ""; public double x, y, amt; }
public sealed class Prop { public double x, y, a, s; public bool big; public int k; }
public sealed class Mark { public string id = ""; public double x, y, a; }
public sealed class PostSite { public string id = ""; public double x, y; }
public sealed class WreckSite { public string def = ""; public double x, y, a; }
public sealed class WildSite { public double x, y; public int n; }

/// <summary>
/// What describes a map: everything else follows from the seed. plateaus [x, y, radius, level], ramps [x0, y0, x1, y1, width], chasms and
/// mesas [x, y, radius], keep [x, y, radius] stays free. With sym everything is mirrored through the centre.
/// </summary>
public sealed class MapOptions {
  public int N;
  public double seed = 1;
  public string theme = "ash";
  public bool sym;
  public double[][] plateaus = [], ramps = [], chasms = [], mesas = [], keep = [];
  public BaseSite[] bases = [];
  public PostSite[] posts = [];
  public double scatter = 10, flora = 1, wrecks = 6, wilds = 0;
  /// <summary>Large things in the way. Below zero: as many as fit the size.</summary>
  public int marks = -1;
}

/// <summary>Map generator. Heights live on cell corners; a cell whose corners differ too much is a cliff.</summary>
public sealed class Terrain {
  public readonly int N;
  public readonly float[] H;
  public readonly string theme;
  public readonly double seed;
  public readonly List<BaseSite> bases;
  public readonly List<NodeSite> nodes = [];
  public readonly List<Prop> props = [];
  public readonly List<Mark> marks = [];
  public readonly List<PostSite> posts;
  public readonly List<WreckSite> wrecks = [];
  public readonly List<WildSite> wilds = [];
  public readonly byte[] cliff, marked, flora;
  public byte[] reachable;
  readonly int W;
  readonly MapOptions o;

  public Terrain(MapOptions o) {
    this.o = o;
    N = o.N;
    W = N + 1;
    H = new float[W * W];
    Array.Fill(H, (float)Rules.Level);
    theme = o.theme;
    seed = o.seed;
    cliff = new byte[N * N];
    marked = new byte[N * N];
    flora = new byte[N * N];
    reachable = [];
    Rng R = new(Rng.Seed(o.seed == 0 ? 1 : o.seed));
    double[] phase = [R.Next() * 6, R.Next() * 6, R.Next() * 6];

    void Disc(double x, double y, double r, double h, double wob = .1) {
      for (int j = Math.Max(0, M.Floor(y - r * 1.4)); j <= Math.Min(N, y + r * 1.4); j++)
        for (int i = Math.Max(0, M.Floor(x - r * 1.4)); i <= Math.Min(N, x + r * 1.4); i++) {
          double dx = i - x, dy = j - y;
          // a point-symmetric wobble keeps mirrored maps fair
          double a = M.Atan2(dy, dx),
            w = 1 + wob * (M.Sin(a * 2 + phase[0]) * .5 + M.Sin(a * 4 + phase[1]) * .4 + M.Sin(a * 6 + phase[2]) * .3);
          if (M.Hyp(dx, dy) < r * w) H[j * W + i] = (float)h;
        }
    }
    IEnumerable<double[]> Both(double[][] l, int pairs = 1) {
      foreach (double[] e in l) {
        yield return e;
        if (!o.sym) continue;
        double[] m = (double[])e.Clone();
        for (int k = 0; k < pairs * 2; k++) m[k] = N - m[k];
        yield return m;
      }
    }
    bases = [];
    foreach (BaseSite b in o.bases) {
      bases.Add(b);
      if (o.sym) bases.Add(new BaseSite { x = N - b.x, y = N - b.y, a = b.a + M.Pi, ore = b.ore, gas = b.gas, amt = b.amt, gasAmt = b.gasAmt });
    }
    foreach (double[] p in Both(o.plateaus)) Disc(p[0], p[1], p[2], p[3] * Rules.Level);
    foreach (double[] p in Both(o.chasms)) Disc(p[0], p[1], p[2], -2 * Rules.Level, .2);
    foreach (double[] p in Both(o.mesas)) Disc(p[0], p[1], p[2], 3.6 * Rules.Level, .2);
    double HAt(double x, double y) => H[(int)M.Round(y) * W + (int)M.Round(x)];
    List<double[]> ramps = Both(o.ramps, 2).ToList();
    foreach (double[] q in ramps) {
      double x0 = q[0], y0 = q[1], x1 = q[2], y1 = q[3], w = q[4], h0 = HAt(x0, y0), h1 = HAt(x1, y1), dx = x1 - x0, dy = y1 - y0, L = M.Hyp(dx, dy);
      for (int j = 0; j <= N; j++) for (int i = 0; i <= N; i++) {
        double t = ((i - x0) * dx + (j - y0) * dy) / L / L, s = Math.Abs((i - x0) * dy - (j - y0) * dx) / L;
        if (t >= 0 && t <= 1 && s <= w / 2 + .3) H[j * W + i] = (float)(h0 + (h1 - h0) * t);
      }
    }
    Calc();

    // Resources: an arc of ore on one side of the base, wells next to it
    foreach (BaseSite b in bases) {
      int n = b.ore;
      for (int i = 0; i < n; i++) {
        double a = b.a + (i - (n - 1) / 2.0) * .24, r = 6.6 + i % 2 * .8;
        nodes.Add(new NodeSite { t = "ore", x = M.Floor(b.x + M.Cos(a) * r) + .5, y = M.Floor(b.y + M.Sin(a) * r) + .5, amt = b.amt });
      }
      for (int i = 0; i < b.gas; i++) {
        double a = b.a + (i > 0 ? -1 : 1) * ((n - 1) / 2.0 * .24 + .55);
        nodes.Add(new NodeSite { t = "gas", x = M.Floor(b.x + M.Cos(a) * 7.3) + .5, y = M.Floor(b.y + M.Sin(a) * 7.3) + .5, amt = b.gasAmt });
      }
    }
    foreach (NodeSite n in nodes) { // pull resources off cliffs toward their base
      BaseSite b = bases[0];
      foreach (BaseSite c in bases) if (!(M.Hyp(b.x - n.x, b.y - n.y) < M.Hyp(c.x - n.x, c.y - n.y))) b = c;
      int g = n.t == "gas" ? 1 : 0;
      bool Bad() {
        for (int j = -g; j <= g; j++) for (int i = -g; i <= g; i++) if (cliff[(M.Floor(n.y) + j) * N + M.Floor(n.x) + i] != 0) return true;
        return nodes.Exists(m => m != n && M.Hyp(m.x - n.x, m.y - n.y) < (g > 0 || m.t == "gas" ? 2 : .9));
      }
      for (int k = 0; k < 6 && Bad(); k++) {
        double d = M.Hyp(b.x - n.x, b.y - n.y);
        if (d == 0) d = 1;
        n.x = M.Floor(n.x + (b.x - n.x) / d) + .5;
        n.y = M.Floor(n.y + (b.y - n.y) / d) + .5;
      }
    }
    // Outposts stand on level ground, and nothing gets in their way. One in the very middle has no twin
    posts = [];
    foreach (PostSite p in o.posts) {
      posts.Add(p);
      if (o.sym && M.Hyp(N - 2 * p.x, N - 2 * p.y) > 2) posts.Add(new PostSite { id = p.id, x = N - p.x, y = N - p.y });
    }
    List<double[]> keep = [
      .. bases.Select(b => new[] { b.x, b.y, 11 }), .. posts.Select(p => new[] { p.x, p.y, 4.5 }),
      .. ramps.SelectMany(r => new[] { new[] { r[0], r[1], 4 }, [r[2], r[3], 4] }), .. o.keep,
    ];
    // Random mesas, each one undone if it cuts the map apart
    double want = o.scatter;
    for (int tries = 0; want > 0 && tries < 200; tries++) {
      double x = 6 + R.Next() * (N - 12), y = 6 + R.Next() * (N - 12), r = 1.6 + R.Next() * 2.4;
      if (keep.Exists(k => M.Hyp(k[0] - x, k[1] - y) < k[2] + r) || (o.sym && keep.Exists(k => M.Hyp(k[0] - N + x, k[1] - N + y) < k[2] + r))) continue;
      if (Math.Abs(HAt(x, y) - HAt(x + r + 1 > N ? N : x + r + 1, y)) > .1) continue;
      float[] old = (float[])H.Clone();
      double h = HAt(x, y) + (R.Next() < .75 ? 3.2 : -6);
      Disc(x, y, r, h, .25);
      if (o.sym) Disc(N - x, N - y, r, h, .25);
      Calc();
      if (Reach()) want--; else { old.CopyTo(H, 0); Calc(); }
    }
    Reach();
    Landmarks(keep);
    // Decoration: big props where nobody walks, small ones anywhere away from bases
    for (int i = 0; i < N * 2.2; i++) {
      double x = 2 + R.Next() * (N - 4), y = 2 + R.Next() * (N - 4);
      int c = M.Floor(y) * N + M.Floor(x);
      if (cliff[c] != 0 || HAt(x, y) < -1) continue;
      bool big = reachable[c] == 0;
      if (!big && (keep.Exists(k => M.Hyp(k[0] - x, k[1] - y) < k[2] * .8) || R.Next() < .35)) continue;
      props.Add(new Prop { x = x, y = y, big = big, k = M.Floor(R.Next() * 4), a = R.Next() * 6.28, s = big ? .8 + R.Next() * .8 : .6 + R.Next() * .6 });
    }
    Alive();
  }

  void Calc() {
    for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) {
      double a = H[y * W + x], b = H[y * W + x + 1], c = H[(y + 1) * W + x], d = H[(y + 1) * W + x + 1];
      cliff[y * N + x] = x < 2 || y < 2 || x >= N - 2 || y >= N - 2
        || Math.Max(Math.Max(a, b), Math.Max(c, d)) - Math.Min(Math.Min(a, b), Math.Min(c, d)) > .75 ? (byte)1 : (byte)0;
    }
  }
  /// <summary>Do all bases still connect?</summary>
  bool Reach() {
    if (bases.Count == 0) {
      reachable = cliff.Select(c => (byte)(1 - c)).ToArray();
      return true;
    }
    byte[] seen = new byte[N * N];
    Stack<int> st = new();
    int c0 = M.Floor(bases[0].y) * N + M.Floor(bases[0].x);
    st.Push(c0);
    seen[c0] = 1;
    Span<int> dirs = [1, -1, N, -N];
    while (st.Count > 0) {
      int c = st.Pop();
      foreach (int d in dirs) {
        int n = c + d;
        if (seen[n] == 0 && cliff[n] == 0) { seen[n] = 1; st.Push(n); }
      }
    }
    reachable = seen;
    return bases.TrueForAll(b => seen[M.Floor(b.y) * N + M.Floor(b.x)] != 0);
  }

  // Large things in the open that everybody has to walk around: half length, half width, how far the middle lies ahead
  static readonly Dictionary<string, double[]> Sizes = new() {
    ["l_ribs"] = [6.8, 2.5, .3], ["l_train"] = [7.4, 1.5, .2], ["l_mine"] = [3.9, 1.7, 1.2], ["l_statue"] = [2.4, 1.8, .6], ["l_tree"] = [1.9, 1.9, 0],
    ["l_shrooms"] = [2.7, 2.5, 0], ["l_chapel"] = [3.2, 1.9, 0], ["l_orrery"] = [3.4, 3, 0], ["l_crystal"] = [2.4, 2.2, 0], ["l_wreck"] = [4, 2, .4],
    ["l_stones"] = [3.1, 3.1, 0],
  };
  static readonly Dictionary<string, string[]> Home = new() {
    ["ash"] = ["l_train", "l_ribs", "l_mine", "l_statue"], ["rot"] = ["l_tree", "l_chapel", "l_shrooms", "l_ribs"],
    ["aether"] = ["l_orrery", "l_wreck", "l_crystal", "l_stones"],
  };
  // Cells under a landmark, with a free strip all around
  static List<(int x, int y)> Under(double x, double y, double a, double[] s, double rim) {
    double c = M.Cos(a), n = M.Sin(a);
    List<(int, int)> l = [];
    int r = (int)Math.Ceiling(s[0] + s[1] + rim);
    for (int j = -r; j <= r; j++) for (int i = -r; i <= r; i++) {
      int X = M.Floor(x + i), Y = M.Floor(y + j);
      double dx = X + .5 - x, dy = Y + .5 - y;
      if (Math.Abs(dx * c + dy * n - s[2]) < s[0] + rim && Math.Abs(dy * c - dx * n) < s[1] + rim) l.Add((X, Y));
    }
    return l;
  }
  void Landmarks(List<double[]> keep) {
    Rng R = new(Rng.Seed((seed == 0 ? 1 : seed) * 17 + 3));
    string[] kinds = Home[theme];
    int from = M.Floor(R.Next() * 4), want = o.marks >= 0 ? o.marks : o.scatter == 0 || bases.Count == 0 ? 0 : (int)M.Round(N / 26.0);
    for (int t = 0, n = 0; n < want && t < 500; t++) {
      string id = kinds[(from + n) % 4];
      double[] F = Sizes[id];
      double x = 6 + R.Next() * (N - 12), y = 6 + R.Next() * (N - 12), a = R.Next() * 6.283;
      List<(double x, double y, double a)> both = [(x, y, a)];
      if (o.sym) both.Add((N - x, N - y, a + M.Pi));
      double h = H[M.Floor(y) * W + M.Floor(x)];
      if (keep.Exists(k => both.Exists(p => M.Hyp(k[0] - p.x, k[1] - p.y) < k[2] + F[0] * .7 + 2.5))) continue;
      if (both.Exists(p => marks.Exists(m => M.Hyp(m.x - p.x, m.y - p.y) < 13)) || (o.sym && M.Hyp(N - 2 * x, N - 2 * y) < 13)) continue;
      bool flat = both.TrueForAll(p => Under(p.x, p.y, p.a, F, 1.6).TrueForAll(q =>
        q.x > 2 && q.y > 2 && q.x < N - 3 && q.y < N - 3 && cliff[q.y * N + q.x] == 0 && reachable[q.y * N + q.x] != 0 && Math.Abs(H[q.y * W + q.x] - h) < .1));
      if (!flat) continue;
      List<int> cells = both.SelectMany(p => Under(p.x, p.y, p.a, F, 0)).Select(q => q.y * N + q.x).ToList();
      foreach (int c in cells) cliff[c] = 1;
      if (!Reach()) {
        foreach (int c in cells) cliff[c] = 0;
        Reach();
        continue;
      }
      foreach (int c in cells) marked[c] = 1;
      foreach (var p in both) marks.Add(new Mark { id = id, x = p.x, y = p.y, a = p.a });
      n++;
    }
  }

  // What still grows: thickets, old wrecks and the nests of wild mutants. Own random numbers, so the ground does not depend on them
  void Alive() {
    Rng R = new(Rng.Seed((seed == 0 ? 1 : seed) * 31 + 7));
    bool Free(double x, double y) {
      int c = M.Floor(y) * N + M.Floor(x);
      return x > 3 && y > 3 && x < N - 3 && y < N - 3 && cliff[c] == 0 && reachable[c] != 0 && H[M.Floor(y) * W + M.Floor(x)] > -1;
    }
    bool Far(double x, double y, double d, IEnumerable<(double x, double y)> l) {
      foreach (var b in l) if (!(M.Hyp(b.x - x, b.y - y) > d && (!o.sym || M.Hyp(b.x - N + x, b.y - N + y) > d))) return false;
      return true;
    }
    List<(double x, double y)> home = bases.Select(b => (b.x, b.y)).ToList(), first = home.Take(2).ToList(), stations = posts.Select(p => (p.x, p.y)).ToList();
    HashSet<int> taken = [];
    foreach (NodeSite n in nodes) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) taken.Add((M.Floor(n.y) + j) * N + M.Floor(n.x) + i);
    foreach (PostSite p in posts) for (int j = -2; j < 2; j++) for (int i = -2; i < 2; i++) taken.Add(((int)p.y + j) * N + (int)p.x + i);
    void Grove(double x, double y, int r, double k, double s) {
      for (int j = -r; j <= r; j++) for (int i = -r; i <= r; i++) {
        int X = M.Floor(x + i), Y = M.Floor(y + j);
        double d = M.Hyp(i, j) / r, h = Math.Abs(M.Sin(X * 12.9 + Y * 78.2 + s) * 43758.5) % 1;
        if (d < 1 && h < k * (1.15 - d) && Free(X + .5, Y + .5) && !taken.Contains(Y * N + X) && Far(X, Y, 4.5, home)) flora[Y * N + X] = 1;
      }
    }
    double m = M.Round(N * N / 430.0 * o.flora);
    for (int t = 0; m > 0 && t < 400; t++) {
      double x = 4 + R.Next() * (N - 8), y = 4 + R.Next() * (N - 8);
      if (!Free(x, y) || !Far(x, y, 7, home)) continue;
      int r = 3 + M.Floor(R.Next() * 5);
      double k = .35 + R.Next() * .3, s = o.sym ? 0 : R.Next() * 9;
      Grove(x, y, r, k, s);
      if (o.sym) Grove(N - x, N - y, r, k, s);
      m -= o.sym ? 2 : 1;
    }
    if (o.sym) for (int c = 0; c < N * N; c++) if (flora[c] != 0) { // fair for both sides
      int q = N * N - 1 - c;
      if (cliff[q] == 0 && !taken.Contains(q)) flora[q] = 1;
    }
    void Spots(double n, double d, Func<int> count, Action<double, double> make) {
      for (int t = 0; count() < n && t < 900; t++) {
        double x = 5 + R.Next() * (N - 10), y = 5 + R.Next() * (N - 10);
        var others = wrecks.Select(w => (w.x, w.y)).Concat(wilds.Select(w => (w.x, w.y)));
        if (!Free(x, y) || !Far(x, y, d, home) || !Far(x, y, 13, others) || !Far(x, y, 11, stations) || !Far(x, y, d * 1.7, first)) continue;
        make(x, y);
      }
    }
    string[] left = ["r_tri", "s_tank", "r_thresh", "s_walk"];
    Spots(o.wrecks, 9, () => wrecks.Count, (x, y) => {
      string def = left[(wrecks.Count >> 1) % 4];
      double a = R.Next() * 6.28;
      wrecks.Add(new WreckSite { def = def, x = x, y = y, a = a });
      if (o.sym && Free(N - x, N - y)) wrecks.Add(new WreckSite { def = def, x = N - x, y = N - y, a = a });
    });
    Spots(o.wilds, 13, () => wilds.Count, (x, y) => {
      int n = 3 + (wilds.Count >> 1) % 2;
      wilds.Add(new WildSite { x = x, y = y, n = n });
      if (o.sym && Free(N - x, N - y)) wilds.Add(new WildSite { x = N - x, y = N - y, n = n });
    });
  }

  /// <summary>Height of the ground between the corners of a cell.</summary>
  public double Height(double x, double y) {
    int i = Math.Max(0, Math.Min(N - 1, M.Floor(x))), j = Math.Max(0, Math.Min(N - 1, M.Floor(y)));
    double fx = Math.Max(0, Math.Min(1, x - i)), fy = Math.Max(0, Math.Min(1, y - j));
    int k = j * W + i;
    return (H[k] * (1 - fx) + H[k + 1] * fx) * (1 - fy) + (H[k + W] * (1 - fx) + H[k + W + 1] * fx) * fy;
  }
}

/// <summary>The skirmish maps.</summary>
public static class Maps {
  const double PI = M.Pi;
  public static readonly OrderedDictionary<string, (string name, MapOptions o)> Skirmish = new() {
    ["cauldron"] = ("The Cauldron", new MapOptions {
      N = 100, seed = 11, wilds = 4, theme = "ash", sym = true, scatter = 7,
      posts = [new() { id = "x_gun", x = 50, y = 50 }, new() { id = "x_mast", x = 56, y = 28 }, new() { id = "x_rig", x = 30, y = 62 }],
      plateaus = [[18, 18, 15, 2], [50, 50, 9, 2]], chasms = [[72, 24, 7]], ramps = [[28, 28, 34, 34, 6], [43, 50, 36, 50, 6]],
      bases = [
        new() { x = 17, y = 17, a = PI * 1.25 }, new() { x = 40, y = 15, a = -PI / 2 }, new() { x = 14, y = 50, a = PI, ore = 7, gas = 1 },
        new() { x = 86, y = 12, a = -PI / 4, ore = 6, gas = 1 },
      ],
    }),
    ["maw"] = ("Maw of Varn", new MapOptions {
      N = 112, seed = 23, wilds = 4, theme = "rot", sym = true, scatter = 9,
      posts = [new() { id = "x_gun", x = 56, y = 38 }, new() { id = "x_mast", x = 48, y = 96 }, new() { id = "x_rig", x = 42, y = 72 }],
      plateaus = [[18, 56, 15, 2], [40, 20, 10, 2]], chasms = [[56, 56, 8]], ramps = [[30, 50, 37, 46, 6], [46, 28, 51, 34, 6]],
      bases = [
        new() { x = 17, y = 56, a = PI }, new() { x = 28, y = 82, a = PI * .75 }, new() { x = 40, y = 18, a = -PI / 2, ore = 7, gas = 1 },
        new() { x = 14, y = 14, a = -PI * .75, ore = 6, gas = 1 },
      ],
    }),
    ["orrery"] = ("Broken Orrery", new MapOptions {
      N = 108, seed = 41, wilds = 4, theme = "aether", sym = true, scatter = 8,
      posts = [new() { id = "x_gun", x = 40, y = 38 }, new() { id = "x_rig", x = 34, y = 64 }],
      plateaus = [[20, 86, 15, 2], [54, 54, 7, 3]], chasms = [[24, 40, 7], [54, 78, 5]], ramps = [[30, 77, 36, 71, 6]],
      bases = [
        new() { x = 19, y = 88, a = PI * .75 }, new() { x = 46, y = 94, a = PI / 2 }, new() { x = 14, y = 60, a = PI, ore = 7, gas = 1 },
        new() { x = 16, y = 18, a = -PI * .75, ore = 6, gas = 1 },
      ],
    }),
    // large ones: longer ways, more places to live, room for flanks and a second front
    ["scar"] = ("The Long Scar", new MapOptions {
      N = 168, seed = 57, wilds = 8, theme = "ash", sym = true, scatter = 16, wrecks = 10,
      posts = [
        new() { id = "x_gun", x = 84, y = 84 }, new() { id = "x_mast", x = 104, y = 34 }, new() { id = "x_rig", x = 46, y = 88 }, new() { id = "x_gun", x = 122, y = 60 }, new() { id = "x_mast", x = 70, y = 58 },
      ],
      plateaus = [[24, 26, 18, 2], [84, 84, 11, 2], [122, 60, 8, 2]], chasms = [[62, 106, 8], [50, 118, 7], [38, 131, 6], [74, 30, 6]],
      ramps = [[36, 36, 44, 44, 7], [76, 84, 66, 84, 7], [126, 64, 133, 72, 6]],
      bases = [
        new() { x = 23, y = 24, a = PI * 1.25 }, new() { x = 56, y = 20, a = -PI / 2 }, new() { x = 20, y = 62, a = PI }, new() { x = 62, y = 62, a = PI * 1.25, ore = 7, gas = 1 },
        new() { x = 96, y = 16, a = -PI / 2, ore = 7, gas = 1 }, new() { x = 146, y = 22, a = -PI / 4, ore = 8, gas = 2, amt = 2200 },
      ],
    }),
    ["mire"] = ("Drowned Mire", new MapOptions {
      N = 176, seed = 73, wilds = 10, theme = "rot", sym = true, scatter = 18, wrecks = 8,
      posts = [
        new() { id = "x_gun", x = 88, y = 58 }, new() { id = "x_rig", x = 60, y = 88 }, new() { id = "x_mast", x = 88, y = 88 }, new() { id = "x_mast", x = 46, y = 150 }, new() { id = "x_rig", x = 126, y = 30 },
      ],
      plateaus = [[22, 88, 18, 2], [88, 58, 9, 2]], chasms = [[70, 74, 6], [66, 104, 6], [44, 62, 5], [122, 18, 5]],
      ramps = [[36, 80, 45, 74, 7], [36, 97, 45, 103, 6], [82, 52, 75, 46, 6], [94, 64, 101, 70, 6]],
      bases = [
        new() { x = 20, y = 88, a = PI }, new() { x = 34, y = 122, a = PI * .75 }, new() { x = 30, y = 48, a = PI * 1.25 }, new() { x = 62, y = 26, a = -PI / 2, ore = 7, gas = 1 },
        new() { x = 72, y = 152, a = PI / 2, ore = 7, gas = 1 }, new() { x = 18, y = 158, a = PI * .75, ore = 8, gas = 2, amt = 2200 }, new() { x = 20, y = 16, a = PI * 1.25, ore = 7, gas = 1 },
      ],
    }),
    ["heaven"] = ("Fallen Heaven", new MapOptions {
      N = 192, seed = 91, wilds = 10, theme = "aether", sym = true, scatter = 20, wrecks = 12,
      posts = [
        new() { id = "x_gun", x = 96, y = 96 }, new() { id = "x_rig", x = 60, y = 100 }, new() { id = "x_mast", x = 72, y = 60 }, new() { id = "x_gun", x = 40, y = 66 }, new() { id = "x_mast", x = 30, y = 30 },
      ],
      plateaus = [[24, 166, 18, 2], [96, 96, 13, 2], [40, 66, 9, 2], [150, 170, 14, 2]], chasms = [[76, 128, 7], [52, 78, 5], [96, 62, 6], [118, 178, 5]],
      ramps = [[36, 154, 45, 146, 7], [104, 88, 111, 80, 7], [45, 65, 55, 62, 6], [38, 61, 33, 51, 6], [140, 162, 132, 156, 6]],
      bases = [
        new() { x = 23, y = 168, a = PI * .75 }, new() { x = 58, y = 170, a = PI / 2 }, new() { x = 20, y = 130, a = PI }, new() { x = 62, y = 140, a = PI * .75, ore = 7, gas = 1 },
        new() { x = 18, y = 92, a = PI, ore = 7, gas = 1 }, new() { x = 96, y = 172, a = PI / 2, ore = 7, gas = 1 }, new() { x = 152, y = 172, a = PI / 2, ore = 9, gas = 2, amt = 2200 },
      ],
    }),
  };
}
