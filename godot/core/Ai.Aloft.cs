using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>The flying houses of the Elites: one that is about to fall takes off, and a main building without ore moves on.</summary>
public partial class Ai {
  // A place for a house around a point, looked for in a spiral
  (double x, double y)? RoomFor(Entity e, double x, double y, int far) {
    string id = e.def.house ?? e.def.id;
    double o = Data.All[id].size % 2 != 0 ? .5 : 0;
    for (int k = 0; k < far * far * 1.6; k++) {
      double r = Math.Sqrt(k) * .8, X = M.Round(x + M.Cos(k * 2.4) * r - o) + o, Y = M.Round(y + M.Sin(k * 2.4) * r - o) + o;
      if (s.CanPlace(pl, id, X, Y, false, e.id) == null) return (X, Y);
    }
    return null;
  }
  // The nearest place for a base that nobody has taken and that still has ore
  BaseSite? Meadow(Entity from) => s.map.bases.FindAll(b =>
    !s.list.Exists(e => e.kind == Kind.Building && e.def.hq && !e.dead && M.Hyp(e.x - b.x, e.y - b.y) < 8) && OreAt(b.x, b.y))
    .Stable((a, b) => M.Hyp(a.x - from.x, a.y - from.y) - M.Hyp(b.x - from.x, b.y - from.y)).FirstOrDefault();
  bool OreAt(double x, double y) => s.list.Exists(e => e.kind == Kind.Node && e.t == "ore" && !e.dead && M.Hyp(e.x - x, e.y - y) < 11);

  void Lifting() {
    int T = s.tick;
    List<Entity> Foes(double x, double y, double r) => s.Near(x, y, r, o => o.kind == Kind.Unit && s.Hostile(pl, o.pl) && !o.def.worker && !o.def.inert);
    foreach (Entity u in s.Units(pl, u => u.def.house != null && u.q.Count == 0 && !(u.busy > T))) {
      if (Foes(u.x, u.y, 14).Count > 0) continue; // not here
      BaseSite? at = u.def.house == F.hq ? Meadow(u) : null;
      if (RoomFor(u, at?.x ?? u.x, at?.y ?? u.y, at != null ? 7 : 14) is var (x, y)) s.OrderLand(u.id, x, y);
    }
    foreach (Entity b in s.Builds(pl, b => b.def.aloft && b.prog >= 1 && !(b.stun > T))) {
      if (b.hp < b.hpMax * .4 && T - b.hurtAt < 40) { // away from here, unless most of them can shoot upwards
        List<Entity> l = Foes(b.x, b.y, 11);
        if (l.Count == 0 || l.Count(o => (o.def.w ?? []).Concat(o.def.guns ?? []).Any(w => w.air)) > l.Count * .5) continue;
        while (b.jobs.Count > 0) s.Cancel(b.id);
        if (!s.TakeOff(b.id)) continue;
        double fx = 0, fy = 0;
        foreach (Entity o in l) { fx += o.x; fy += o.y; }
        fx /= l.Count;
        fy /= l.Count;
        double L = M.Hyp(b.x - fx, b.y - fy);
        if (L == 0) L = 1;
        double C(double v) => Math.Max(4, Math.Min(s.N - 4, v));
        s.Command([b.id], new Order { t = Do.Move, x = C(b.x + (b.x - fx) / L * 17), y = C(b.y + (b.y - fy) / L * 17) });
        return;
      }
      if (b.def.hq && b.jobs.Count == 0 && T % 100 < 50 && mode == "gather" && !(alarm > T - 400) && !OreAt(b.x, b.y)
          && Meadow(b) is BaseSite at && RoomFor(b, at.x, at.y, 7) is var (X, Y) && Foes(at.x, at.y, 14).Count == 0 && s.TakeOff(b.id)) {
        s.OrderLand(b.id, X, Y);
        return;
      }
    }
  }
}
