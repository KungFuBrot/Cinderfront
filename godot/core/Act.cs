using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace Cinderfront.Core;

public enum Ask : byte { Order, Build, Train, Research, Study, Raise, Cancel, Rally, Loop, Use, Favour, Rise, Land, Out }

/// <summary>
/// A wish of a player, small enough to be sent to another machine. The interface gives all its commands this way, so that a match against
/// a friend and a match alone run through the same door.
/// </summary>
public sealed class Act {
  public const int Most = 120;
  public Ask what;
  public Do order;
  /// <summary>Who is meant; what they shall do it to; how many, which one, on or off.</summary>
  public int[] ids = [];
  public int target, n;
  /// <summary>What is wanted: a unit, a building, an upgrade, an ability, or what to do with a wreck.</summary>
  public string s = "";
  public double x, y;
  public bool queue;

  public void Write(BinaryWriter w) {
    w.Write((byte)what);
    w.Write((byte)order);
    w.Write(queue);
    w.Write7BitEncodedInt(ids.Length);
    foreach (int i in ids) w.Write7BitEncodedInt(i);
    w.Write7BitEncodedInt(target);
    w.Write((sbyte)n);
    w.Write(s);
    w.Write((float)x);
    w.Write((float)y);
  }
  /// <summary>Throws if the bytes are not an act.</summary>
  public static Act Read(BinaryReader r) {
    Act a = new() { what = (Ask)r.ReadByte(), order = (Do)r.ReadByte(), queue = r.ReadBoolean() };
    int n = r.Read7BitEncodedInt();
    if (n is < 0 or > Most) throw new InvalidDataException();
    a.ids = new int[n];
    for (int i = 0; i < n; i++) a.ids[i] = r.Read7BitEncodedInt();
    a.target = r.Read7BitEncodedInt();
    a.n = r.ReadSByte();
    a.s = r.ReadString();
    a.x = r.ReadSingle();
    a.y = r.ReadSingle();
    return a;
  }
}

public sealed partial class Sim {
  /// <summary>Everything the players order is written down here, so that the game can be watched again.</summary>
  public Tape? tape;
  /// <summary>
  /// Does what a player has asked for. Between the click and this moment the target may have died, and what comes from another machine may be
  /// anything, so everything is checked here. Returns false if it could not be done.
  /// </summary>
  public bool Run(int pl, Act a) {
    if (!double.IsFinite(a.x) || !double.IsFinite(a.y)) return false;
    tape?.acts.Add((tick, pl, a));
    // rounded like on another machine or in a saved game
    double x = Math.Clamp((float)a.x, 0, N - .01), y = Math.Clamp((float)a.y, 0, N - .01);
    char f = players[pl].f;
    if (a.what == Ask.Favour) return Special(pl, a.s, x, y);
    List<Entity> us = a.ids.Select(Get).Where(e => e != null && e.pl == pl && e.kind != Kind.Node).ToList()!;
    if (us.Count == 0) return false;
    List<int> ids = us.ConvertAll(e => e.id);
    switch (a.what) {
      case Ask.Order: {
        Entity? t = Get(a.target);
        bool ok = a.order switch {
          Do.Move or Do.Attackmove or Do.Patrol or Do.Hold or Do.Stop => true,
          Do.Attack => t != null && Hostile(pl, t.pl),
          Do.Follow or Do.Repair => t?.pl == pl,
          Do.Gather => t?.kind == Kind.Node,
          Do.Enter => t?.pl == pl && t.inside != null,
          Do.Salvage => a.s is "fix" or "strip" && remains.Exists(r => r.id == a.target),
          _ => false,
        };
        if (ok) Command(ids, new Order { t = a.order, x = x, y = y, id = a.target, how = a.s == "" ? null : a.s }, a.queue);
        return ok;
      }
      case Ask.Build: return us[0].def.worker && Data.Buildable(f).Any(d => d.id == a.s) && OrderBuild(ids[0], a.s, x, y, a.queue);
      case Ask.Train: {
        if (!Data.All.TryGetValue(a.s, out Def? d) || !d.unit) return false;
        int k = 0;
        while (k < Math.Clamp(a.n, 1, 5) && us.Where(b => b.prog >= 1).MinBy(b => b.jobs.Count) is Entity b && Train(b.id, a.s)) k++; // always where the queue is shortest
        return k > 0;
      }
      case Ask.Research: return Data.Upgrades.ContainsKey(a.s) && Research(ids[0], a.s);
      case Ask.Study: return Study(ids[0], a.s);
      case Ask.Raise: return us.FindAll(b => NextTier(b) == a.n) is [Entity first, ..] l && Raise((l.Find(b => b.jobs.Count == 0) ?? first).id);
      case Ask.Cancel: Cancel(us.MaxBy(b => b.jobs.Count)!.id, a.n); return true;
      case Ask.Rally: foreach (int i in ids) SetRally(i, x, y, a.target); return true;
      case Ask.Loop:
        foreach (Entity b in us) b.loop = a.n > 0 && b.def.line ? (b.jobs.Count > 0 ? b.jobs[0].u : null) ?? b.run?.u : null;
        return a.n == 0 || us.Exists(b => b.loop != null) || Err(pl, "Build one first, then the line repeats it");
      case Ask.Rise: { // all of them that can
        bool up = false;
        foreach (int i in ids) up |= TakeOff(i);
        return up;
      }
      case Ask.Land: return OrderLand(ids[0], x, y, a.queue);
      case Ask.Out: { // everybody out of the bunkers
        bool any = false;
        foreach (Entity b in us) any |= Empty(b);
        return any;
      }
      case Ask.Use: return Data.Abilities.ContainsKey(a.s) && UseAbility(ids, a.s, x, y, a.queue);
      default: return false;
    }
  }

  /// <summary>A number that is the same on two machines as long as their matches are.</summary>
  public ulong Hash() {
    ulong h = 14695981039346656037;
    void Add(double v) => h = System.Numerics.BitOperations.RotateLeft((h ^ BitConverter.DoubleToUInt64Bits(v)) * 1099511628211, 23);
    Add(tick);
    Add(nextId);
    Add(rng.State);
    foreach (Player p in players) { Add(p.res[0]); Add(p.res[1]); Add(p.sup); Add(p.tier); Add(p.atk + p.arm * 10 + p.know.Count * 100); }
    foreach (Entity e in list) {
      Add(e.id);
      Add(e.x);
      Add(e.y);
      Add(e.hp);
      Add(e.ang);
      Add(e.q.Count + e.jobs.Count * 100 + e.tgt * 10000.0);
      Add(e.kind == Kind.Node ? e.amt : e.prog + e.load);
      foreach (Entity u in e.inside ?? []) { Add(u.id); Add(u.hp); Add(u.cd); }
    }
    foreach (Shot p in proj) { Add(p.x); Add(p.y); }
    foreach (Remains r in remains) Add(r.v);
    return h;
  }
}
