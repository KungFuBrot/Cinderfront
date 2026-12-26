using System;
using System.Collections.Generic;

namespace Cinderfront.Core;

/// <summary>
/// Buildings of the Elites that take off. The main building and everything that calls units can leave the ground, fly to another place and
/// set down there. It stays one and the same body with the same number, only what it is changes: a house, or something that flies. In the
/// air it can do nothing but move, and only those who can shoot upwards can hurt it.
/// </summary>
public static class Aloft {
  /// <summary>Seconds a house needs to rise and to set down again, and its speed in the air.</summary>
  public const double Up = 2.4, Down = 2.4, Sp = 1.8;
}
public sealed partial class Sim {
  /// <summary>Everything that counts as a home, on the ground or in the air.</summary>
  public List<Entity> Homes(int pl) => list.FindAll(e => !e.dead && e.pl == pl && (e.kind == Kind.Building ? e.def.trap == null : e.def?.house != null));
  public bool TakeOff(int bid) {
    int T = tick;
    if (Get(bid) is not Entity b || b.kind != Kind.Building || !b.def.aloft || b.prog < 1 || b.stun > T) return false;
    if (b.jobs.Count > 0) return Err(b.pl, "Finish or cancel what is being made here first");
    int size = b.def.size;
    Stamp(b.x, b.y, size, 0);
    b.kind = Kind.Unit;
    b.def = Data.All[b.def.id + "_aloft"];
    (b.r, b.gx, b.gy, b.busy, b.tgt, b.wp, b.best) = (b.def.r, b.x, b.y, T + Aloft.Up * Rules.Tick, 0, false, 0);
    Say(new Ev { t = "aloft", id = b.id, x = b.x, y = b.y, size = size, pl = b.pl });
    Count();
    return true;
  }
  public bool OrderLand(int uid, double x, double y, bool queue = false) {
    if (Get(uid) is not Entity u || u.def?.house == null) return false;
    if (CanPlace(u.pl, u.def.house, x, y, false, uid) is string bad) return Err(u.pl, bad);
    Command([uid], new Order { t = Do.Land, x = x, y = y }, queue);
    return true;
  }
  // Once it hangs over the spot it sinks. What walked there meanwhile is pushed aside, what was built there makes it stay up.
  // Returns true if the order is done
  bool SetDown(Entity u, Order o) {
    int T = tick;
    string id = u.def.house!;
    Def d = Data.All[id];
    if (o.at == 0) {
      if (!Go(u, o.x, o.y, .35)) return false;
      if (CanPlace(u.pl, id, o.x, o.y, false, u.id) is string no) { Err(u.pl, no); return true; }
      o.at = T + Aloft.Down * Rules.Tick;
      Say(new Ev { t = "sink", id = u.id, x = o.x, y = o.y, size = d.size, pl = u.pl });
    }
    u.x += (o.x - u.x) * .3;
    u.y += (o.y - u.y) * .3;
    if (T < o.at) return false;
    if (CanPlace(u.pl, id, o.x, o.y, false, u.id) is string bad) { Err(u.pl, bad); return true; }
    u.kind = Kind.Building;
    u.def = d;
    (u.r, u.x, u.y, u.ang, u.q, u.move, u.tgt, u.wp) = (d.r, o.x, o.y, 0, [], 0, 0, false);
    Stamp(u.x, u.y, d.size, u.id);
    Say(new Ev { t = "touch", id = u.id, x = u.x, y = u.y, size = d.size, pl = u.pl });
    Count();
    return false; // there is no queue any more
  }
}
