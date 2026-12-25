using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>Finding a way: one distance field per destination, shared by everybody who goes there. And how bodies move.</summary>
public sealed partial class Sim {
  const ushort Far = 65535;
  static readonly int[] OX = [1, -1, 0, 0, 1, 1, -1, -1], OY = [0, 0, 1, -1, 1, -1, 1, -1], OW = [5, 5, 5, 5, 7, 7, 7, 7];
  readonly Dictionary<int, ushort[]> fields = [];
  readonly Queue<int> fieldAge = new();
  readonly int[][] ring = Enumerable.Range(0, 16).Select(_ => new int[256]).ToArray();
  readonly int[] ringN = new int[16];
  // Closed cells, and what it costs extra to walk right beside one. Only worked out again when something was built or torn down
  byte[] shut = [], tight = [];
  int shutVer = -1;
  void Walls() {
    if (shutVer == ver) return;
    shutVer = ver;
    if (shut.Length == 0) { shut = new byte[N * N]; tight = new byte[N * N]; }
    for (int i = 0; i < shut.Length; i++) shut[i] = map.cliff[i] != 0 || occ[i] != 0 ? (byte)1 : (byte)0;
    for (int i = 0; i < tight.Length; i++) tight[i] = Shut(i + 1) || Shut(i - 1) || Shut(i + N) || Shut(i - N) ? (byte)3 : (byte)0;
  }
  void ClearFields() { fields.Clear(); fieldAge.Clear(); }

  void Push(int slot, int k) {
    if (ringN[slot] == ring[slot].Length) Array.Resize(ref ring[slot], ringN[slot] * 2);
    ring[slot][ringN[slot]++] = k;
  }
  /// <summary>Distance of every cell to a destination, 65535 where there is no way.</summary>
  public ushort[] Field(double tx, double ty) {
    int c = Ci(Math.Max(1, Math.Min(N - 2, tx)), Math.Max(1, Math.Min(N - 2, ty)));
    if (fields.TryGetValue(c, out ushort[]? hit)) return hit;
    Walls();
    byte[] cliff = map.cliff, wall = shut, close = tight;
    ushort[] D = new ushort[N * N];
    Array.Fill(D, Far);
    Array.Clear(ringN);
    if (occ[c] != 0) {
      int id = occ[c];
      for (int i = Math.Max(0, c - 5 * N - 5); i < Math.Min(N * N, c + 5 * N + 6); i++) if (occ[i] == id) { D[i] = 0; Push(0, i); }
    } else if (cliff[c] != 0) {
      var (x, y) = FreeSpot(tx, ty);
      int k = Ci(x, y);
      D[k] = 0;
      Push(0, k);
    } else { D[c] = 0; Push(0, c); }
    for (int d = 0, empty = 0; empty < 16;) {
      int b = d & 15;
      if (ringN[b] == 0) {
        d++;
        empty++;
        continue;
      }
      empty = 0;
      while (ringN[b] > 0) {
        int k = ring[b][--ringN[b]];
        if (D[k] != d) continue;
        for (int i = 0; i < 8; i++) {
          int ox = OX[i], oy = OY[i] * N, n = k + oy + ox;
          if ((uint)n >= (uint)wall.Length || wall[n] != 0) continue;
          if (i > 3 && (wall[k + ox] != 0 || wall[k + oy] != 0)) continue;
          int v = d + OW[i] + close[n];
          if (v < D[n]) { D[n] = (ushort)v; Push(v & 15, n); }
        }
      }
    }
    if (fields.Count > 90) fields.Remove(fieldAge.Dequeue());
    fields[c] = D;
    fieldAge.Enqueue(c);
    return D;
  }
  bool Shut(int c) => c >= 0 && c < occ.Length && (map.cliff[c] != 0 || occ[c] != 0);

  /// <summary>Can a unit of radius r walk straight?</summary>
  public bool Clear(double x0, double y0, double x1, double y1, double r) {
    double dx = x1 - x0, dy = y1 - y0, L = M.Hyp(dx, dy);
    if (L < .01) return true;
    double ox = -dy / L * r, oy = dx / L * r;
    for (double s = .4; s < L; s += .4) {
      double x = x0 + dx * s / L, y = y0 + dy * s / L;
      if (Blocked(x + ox, y + oy) || Blocked(x - ox, y - oy)) return false;
    }
    return true;
  }
  public double Speed(Entity u) {
    double s = u.def.sp;
    if (u.stim > tick) s *= 1.5;
    if (u.dash > tick) s *= 2;
    if (u.slow > tick) s *= .55;
    if (u.snare > tick) s *= .3;
    if (u.def.F == 'm' && !u.def.air && creep[Ci(u.x, u.y)] != 0) s *= 1.25;
    Player P = players[u.pl];
    double V = P.en.volt;
    if (P.mode == "hunt") s *= Mind.Speed;
    if (P.rush > tick && u.def.worker) s *= 1.4;
    return V < 1 ? s * (.35 + .65 * V) : s;
  }

  // Walk toward (tx, ty); true once within `stop`. o: the order, for the point of the whole group
  bool Go(Entity u, double tx, double ty, double stop = .25, Order? o = null) {
    double D = M.Hyp(tx - u.x, ty - u.y);
    Mass? W = u.def.mass;
    if (D <= (W != null ? Math.Max(stop, .35) : stop)) return true;
    // braced on its supports, or caught in a trap
    if (u.sieged || u.brace > tick || u.held > tick) return false;
    double wx = tx, wy = ty;
    if (!u.def.air) {
      if (!u.wp || u.wpForX != tx || u.wpForY != ty || (tick + u.id) % 4 == 0) {
        double r = Math.Min(.45, u.r * .7);
        u.wp = true;
        if (D < 16 && Clear(u.x, u.y, tx, ty, r)) { u.wpX = tx; u.wpY = ty; }
        else {
          ushort[] F = o != null && !double.IsNaN(o.viaX) && M.Hyp(o.viaX - u.x, o.viaY - u.y) > 5 ? Field(o.viaX, o.viaY) : Field(tx, ty);
          int k = Ci(u.x, u.y);
          u.wpX = tx;
          u.wpY = ty;
          for (int step = 0; step < 9; step++) {
            int bn = -1, bd = F[k];
            for (int i = 0; i < 8; i++) {
              int n = k + OY[i] * N + OX[i];
              if (n < 0 || n >= N * N || F[n] >= bd) continue;
              if (i > 3 && (Shut(k + OX[i]) || Shut(k + OY[i] * N))) continue;
              bd = F[n];
              bn = n;
            }
            if (bn < 0) break;
            k = bn;
            double cx = k % N + .5, cy = k / N + .5;
            if (step > 0 && !Clear(u.x, u.y, cx, cy, r)) break;
            u.wpX = cx;
            u.wpY = cy;
          }
        }
        u.wpForX = tx;
        u.wpForY = ty;
      }
      wx = u.wpX;
      wy = u.wpY;
    }
    double dx = wx - u.x, dy = wy - u.y, L = M.Hyp(dx, dy);
    if (L == 0) L = 1;
    double s = Math.Min(Speed(u) * Rules.Dt, L);
    if ((tick + u.id) % 4 == 0) u.dodge = Around(u, dx / L, dy / L, L);
    if (u.dodge != 0) {
      double c = M.Cos(u.dodge), n = M.Sin(u.dodge), X = dx * c - dy * n, Y = dx * n + dy * c;
      if (u.def.air || !Blocked(u.x + X / L * (u.r + .3), u.y + Y / L * (u.r + .3))) { dx = X; dy = Y; }
    }
    if (W != null) { Roll(u, W, dx / L, dy / L, D - stop); return false; }
    Face(u, M.Atan2(dy, dx), 9);
    double nx = u.x + dx / L * s, ny = u.y + dy / L * s;
    if (u.def.air || !Blocked(nx, ny) || Blocked(u.x, u.y)) {
      u.x = nx;
      u.y = ny;
    } else if (!Blocked(nx, u.y)) u.x = nx; else if (!Blocked(u.x, ny)) u.y = ny; else u.wp = false;
    u.x = Math.Max(1.2, Math.Min(N - 1.2, u.x));
    u.y = Math.Max(1.2, Math.Min(N - 1.2, u.y));
    u.move = 2;
    return false;
  }

  // Whoever is heavy first turns, then gathers speed, and brakes in time. (cx, cy) is where it wants to go, `left` how far it is at least
  void Roll(Entity u, Mass W, double cx, double cy, double left) {
    int T = tick;
    double full = Speed(u), brake = full / W.stop, up = full / W.acc * Rules.Dt, a = M.Atan2(cy, cx);
    Face(u, a, W.turn);
    double on = M.Cos(a - u.ang), fwd = Math.Max(0, on), want = full * (W.glide ? Math.Max(.3, on) : fwd * Math.Sqrt(fwd));
    // nobody brakes for a stop that is only a corner of the way
    if (!(u.q.Count > 1 && u.q[1].Ground)) want = Math.Min(want, Math.Sqrt(2 * brake * Math.Max(0, left)) + .3);
    // turning and starting is progress too, see Jam
    if (on < .9 || u.v < want - up) u.bestAt = T;
    u.went = T;
    u.move = 2;
    if (W.glide) {
      double X = cx * want - u.vx, Y = cy * want - u.vy, n = M.Hyp(X, Y), k = n > up * 1.5 ? up * 1.5 / n : 1;
      u.vx += X * k;
      u.vy += Y * k;
      u.v = M.Hyp(u.vx, u.vy);
      if (!Shove(u, u.vx * Rules.Dt, u.vy * Rules.Dt)) {
        u.vx = u.vy = 0;
        if (!Shove(u, cx * want * Rules.Dt, cy * want * Rules.Dt)) u.wp = false;
      }
      return;
    }
    u.v = u.v < want ? Math.Min(want, u.v + up) : Math.Max(want, u.v - brake * 1.5 * Rules.Dt);
    double s = u.v * Rules.Dt;
    if (!Shove(u, M.Cos(u.ang) * s, M.Sin(u.ang) * s) && !Shove(u, cx * s, cy * s)) u.wp = false;
  }
  // One step, along the wall if there is one. False if nothing is possible
  bool Shove(Entity u, double dx, double dy) {
    double x = Math.Max(1.2, Math.Min(N - 1.2, u.x + dx)), y = Math.Max(1.2, Math.Min(N - 1.2, u.y + dy));
    if (u.def.air || !Blocked(x, y) || Blocked(u.x, u.y)) { u.x = x; u.y = y; }
    else if (!Blocked(x, u.y)) u.x = x;
    else if (!Blocked(u.x, y)) u.y = y;
    else return false;
    return true;
  }
  // Nobody steers any more: it rolls to a stop
  void Coast(Entity u) {
    Mass W = u.def.mass!;
    int T = tick;
    double v = u.v - Speed(u) / W.stop * Rules.Dt;
    if (v <= 0 || u.sieged || u.brace > T || u.held > T || u.stun > T || u.fly != null || u.leap != null) { u.v = u.vx = u.vy = 0; return; }
    double k = W.glide ? v / u.v : 0;
    u.vx *= k;
    u.vy *= k;
    u.v = v;
    u.move = 2;
    if (!(W.glide ? Shove(u, u.vx * Rules.Dt, u.vy * Rules.Dt) : Shove(u, M.Cos(u.ang) * v * Rules.Dt, M.Sin(u.ang) * v * Rules.Dt)))
      u.v = u.vx = u.vy = 0;
  }

  // Somebody of ours stands in the way: the angle that leads past him
  double Around(Entity u, double dx, double dy, double L) {
    if (u.def.worker && u.q.Count > 0 && u.q[0].t == Do.Gather) return 0;
    double best = double.NaN, bd = 1e9;
    foreach (Entity e in Near(u.x + dx * (u.r + .5), u.y + dy * (u.r + .5), u.r + .5, e =>
        e.kind == Kind.Unit && e != u && e.def.air == u.def.air && !Hostile(u.pl, e.pl) && !(e.def.worker && e.q.Count > 0 && e.q[0].t == Do.Gather))) {
      double ex = e.x - u.x, ey = e.y - u.y, a = ex * dx + ey * dy, l = dx * ey - dy * ex, m = (u.r + e.r) * .95;
      if (a <= 0 || a > L || Math.Abs(l) >= m || a - Math.Sqrt(m * m - l * l) > .8) continue;
      // walks along with us
      if (e.move > 0 && M.Cos(e.ang) * dx + M.Sin(e.ang) * dy > .3 && Speed(e) >= Speed(u) * .85) continue;
      if (a < bd) { bd = a; best = l; }
    }
    if (double.IsNaN(best)) return 0;
    int side = Math.Abs(best) < .08 ? (u.dodge != 0 ? Math.Sign(u.dodge) : u.id % 2 != 0 ? 1 : -1) : -Math.Sign(best);
    return side * 1.05;
  }
  // Turn toward an angle; true once it is close enough
  bool Face(Entity u, double a, double rate = 12) {
    double d = a - u.ang;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    double m = rate * Rules.Dt;
    u.ang += Math.Max(-m, Math.Min(m, d));
    return Math.Abs(d) < .7;
  }

  // A place for everybody around (x, y): the group keeps its shape, pulls together, and nobody stands inside anybody else
  sealed class Slot { public Entity u = null!; public double x, y, r; public bool air; }
  List<(Entity u, double x, double y)> Formation(List<Entity> us, double ox, double oy) {
    int n = us.Count;
    if (n < 2) return us.Select(u => (u, ox, oy)).ToList();
    double cx = us.Sum(u => u.x) / n, cy = us.Sum(u => u.y) / n;
    const double pad = .16;
    List<Slot> P = us.Select(u => new Slot { u = u, x = u.x - cx, y = u.y - cy, r = u.r + pad, air = u.def.air }).ToList();
    double area = 0, wide = 0;
    foreach (Slot p in P) { area += p.r * p.r; wide = wide + p.x * p.x + p.y * p.y; }
    double want = Math.Sqrt(area / .8), now = Math.Sqrt(wide / n) * 1.414;
    if (now == 0) now = 1;
    double k = Math.Min(1, want / now * .9);
    foreach (Slot p in P) { p.x = p.x * k + (p.u.id % 7 - 3) * .02; p.y = p.y * k + (p.u.id % 5 - 2) * .02; }
    P.Stable((a, b) => a.x - b.x); // so that only neighbours are compared
    double big = P.Max(p => p.r);
    for (int it = 0; it < 26; it++) {
      int moved = 0;
      for (int a = 0; a < n; a++) for (int b = a + 1; b < n; b++) {
        Slot A = P[a], C = P[b];
        double dx = C.x - A.x;
        if (dx > A.r + big + .6) break;
        if (A.air != C.air) continue;
        double m = A.r + C.r, dy = C.y - A.y;
        if (Math.Abs(dy) >= m || Math.Abs(dx) >= m) continue;
        double d = M.Hyp(dx, dy);
        if (d >= m) continue;
        double f = (m - d) / (d == 0 ? 1 : d), wa = C.r * C.r / (A.r * A.r + C.r * C.r), ex = d != 0 ? dx : .1, ey = d != 0 ? dy : .1 * (a % 2 != 0 ? 1 : -1);
        A.x -= ex * f * wa;
        A.y -= ey * f * wa;
        C.x += ex * f * (1 - wa);
        C.y += ey * f * (1 - wa);
        moved++;
      }
      if (moved == 0) break;
      if (it < 14) foreach (Slot p in P) { p.x *= .985; p.y *= .985; }
    }
    return P.Select(p => { // on cliffs and in houses there is no room: move toward the middle
      foreach (double q in new[] { 1, .75, .5, .25 }) {
        double x = ox + p.x * q, y = oy + p.y * q;
        if (Inside(x, y) && (p.air || !Blocked(x, y) && Clear(ox, oy, x, y, .1))) return (p.u, x, y);
      }
      return (p.u, ox, oy);
    }).ToList();
  }
}
