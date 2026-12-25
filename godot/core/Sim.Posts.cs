using System;
using System.Collections.Generic;

namespace Cinderfront.Core;

/// <summary>
/// Outposts: things from before the war that still work, and belong to whoever keeps soldiers next to them. An outpost is a node of the map,
/// so nobody shoots at it and it counts as nobody's house. own = the player who holds it or -1, by = who is taking it, cap = how far it is
/// held, 0 to 1.
/// </summary>
public sealed partial class Sim {
  const int PostStep = 5; // ticks between two looks at who stands there

  public Entity AddPost(string id, double x, double y) {
    Entity e = Add(new Entity { kind = Kind.Node, t = "post", def = Data.All[id], x = x, y = y, r = 1, hp = 1, hpMax = 1, z = Height(x, y) });
    Stamp(x, y, 2, e.id);
    posts.Add(e);
    return e;
  }
  /// <summary>Who can hold an outpost: soldiers on the ground, no workers, no short-lived creatures and nothing wild.</summary>
  public bool Holds(Entity u) => u.kind == Kind.Unit && !u.def.air && !u.def.worker && !u.def.inert && u.def.life == 0 && !players[u.pl].wild;
  void Outposts() {
    int T = tick;
    if (T % PostStep == 0) foreach (Entity e in posts) Seize(e, PostStep * Rules.Dt);
    if (T % 10 == 0) foreach (Entity e in posts) if (e.own >= 0 && e.def.gives != null) {
      Player p = players[e.own];
      p.res[0] += e.def.gives[0] / 2;
      p.stats.mined += e.def.gives[0] / 2;
      if (p.f != 'r') p.res[1] += e.def.gives[1] / 2; // energy of the robots: see Power
    }
    foreach (Entity e in posts) if (e.own >= 0 && e.def.w != null) Shell(e);
  }
  void Seize(Entity e, double s) {
    int A = -1;
    bool two = false;
    foreach (Entity u in Near(e.x, e.y, Post.R, Holds)) if (A < 0) A = u.pl; else if (Hostile(A, u.pl)) two = true;
    e.raid = false;
    if (two) { e.raid = true; return; } // while they fight over it, nothing changes
    if (A < 0 || e.own >= 0 && !Hostile(A, e.own)) { // nobody wants it: back to how it was
      e.cap = e.own >= 0 ? Math.Min(1, e.cap + s / Post.Lose) : Math.Max(0, e.cap - s / Post.Take);
      return;
    }
    e.raid = true;
    if (e.own >= 0) {
      if (e.cap >= 1) Say(new Ev { t = "raid", id = e.id, x = e.x, y = e.y, pl = e.own, by = A });
      e.cap -= s / Post.Lose;
      if (e.cap > 0) return;
      Say(new Ev { t = "post", id = e.id, x = e.x, y = e.y, own = -1, was = e.own, by = A });
      e.own = -1;
      e.by = A;
      e.cap = 0;
    } else if (e.by != A && e.cap > 0) e.cap = Math.Max(0, e.cap - s / Post.Lose);
    else {
      e.by = A;
      e.cap += s / Post.Take;
      if (e.cap < 1) return;
      e.cap = 1;
      e.own = A;
      Say(new Ev { t = "post", id = e.id, x = e.x, y = e.y, own = A, was = -1, by = A });
    }
  }
  // The old howitzer turns slowly and cannot hit what stands right in front of it
  void Shell(Entity e) {
    Weapon w = e.def.w![0];
    if (e.cd > 0) e.cd -= Rules.Dt;
    bool Fits(Entity f) {
      double d = M.Hyp(f.x - e.x, f.y - e.y) - f.r;
      return d <= w.rg + (Above(e, f) ? High.Rg : 0) && d >= w.min && Sees(e.own, f);
    }
    Entity? f = Get(e.tgt);
    if (f == null || !Hostile(e.own, f.pl) || !Fits(f) || (tick + e.id) % 20 == 0) {
      f = null;
      double best = 1e9;
      foreach (Entity o in Near(e.x, e.y, w.rg + 2, o =>
          Hostile(e.own, o.pl) && !o.def.inert && o.def.trap == null && !o.def.air && (o.kind == Kind.Unit || o.def.w != null) && Fits(o))) {
        double s = M.Hyp(o.x - e.x, o.y - e.y) - o.def.sup + (o.doom >= o.hp ? 9 : 0);
        if (s < best) { best = s; f = o; }
      }
      e.tgt = f?.id ?? 0;
    }
    if (f == null) return;
    e.aim = M.Atan2(f.y - e.y, f.x - e.x);
    if (!Swivel(e, e.aim, 1.3) || e.cd > 0) return;
    e.cd = w.cd;
    e.shotAt = tick;
    Launch(e, f, w, 1, e.own);
  }
  /// <summary>A free spot next to an outpost, on the side of (x, y).</summary>
  public (double x, double y) Beside(Entity e, double x, double y) {
    double a = M.Atan2(y - e.y, x - e.x);
    return FreeSpot(e.x + M.Cos(a) * 2.2, e.y + M.Sin(a) * 2.2);
  }
}
