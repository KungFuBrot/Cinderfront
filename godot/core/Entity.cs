using System;
using System.Collections.Generic;

namespace Cinderfront.Core;

public enum Kind : byte { Unit, Building, Node }
public enum Do : byte { Move, Attackmove, Patrol, Attack, Follow, Hold, Cast, Gather, Salvage, Build, Repair, Stop, Land, Enter }

/// <summary>An order in the queue of a unit.</summary>
public sealed class Order {
  public Do t;
  public double x, y, x0, y0;
  public int id, node, size;
  /// <summary>Landing: the tick in which it touches the ground.</summary>
  public double at;
  /// <summary>The point the whole group is heading for.</summary>
  public double viaX = double.NaN, viaY;
  public string? ab, def, how;
  /// <summary>Marks of the computer player: stepping out of fire, coming back from a bombing run.</summary>
  public bool away, back;
  public bool Ground => t is Do.Move or Do.Attackmove or Do.Patrol;
  public Order Copy() => (Order)MemberwiseClone();
}
/// <summary>Something a building is working on: a unit, an upgrade, a lesson or its own next tier.</summary>
public sealed class Job { public string? u, up, ab; public int tier; public double t, T; }
public sealed class Rally { public double x, y; public int id; }
public sealed class Leap { public double t, x0, y0, x, y; }
/// <summary>The flagship is about to be somewhere else: where, since when, and the tick in which it happens.</summary>
public sealed class Jump { public double x, y, t0, at; }
public sealed class Fly { public double x, y; public int n; }
/// <summary>crew: Lancers that lend their light to this beam.</summary>
public sealed class Laser { public double x, y, at, end; public int to; public int[]? crew; public bool air; public Zone z = null!; }
public sealed class Run { public string u = ""; public int n; }

/// <summary>
/// Everything that stands on the map: units, buildings, resources and outposts. One class for all, because the loops of the simulation run
/// over all of them. Times are ticks.
/// </summary>
public sealed class Entity {
  public int id, pl = -1;
  public Kind kind;
  public Def def = null!;
  public bool dead, sel;
  /// <summary>px, py: where it stood one tick ago; z: height of the ground.</summary>
  public double x, y, px, py, z = Rules.Level, r, ang, scale = 1, hp, hpMax;
  public double cd, born, shotAt = -99, hurtAt = -999, cr, aim;
  public int hurtBy, tgt, shots, busyBy;
  public int move;
  public double busy, work = -99;
  /// <summary>Cooldowns: ability and the tick from which it is ready.</summary>
  public Dictionary<string, double> ab = [];
  public bool Unit => kind == Kind.Unit;
  public bool Building => kind == Kind.Building;

  // ---- units ----
  public List<Order> q = [];
  public double gx, gy, die, best, bestAt, mine;
  public bool wp;
  public double wpX, wpY, wpForX = double.NaN, wpForY = double.NaN;
  /// <summary>How much ore a worker carries.</summary>
  public double load;
  public int last, from, home, mendId;
  public bool guard, sieged, guest, starved;
  public double stim, slow, snare, dash, trample, brace, blind, siegeAt, veil, held, lift, rage, away, salvo = -99, post = -99, ward, stun, shield;
  /// <summary>The tick at which it has put itself together.</summary>
  public double kit;
  /// <summary>Dances until then.</summary>
  public double whirl;
  public Leap? leap;
  public Fly? fly;
  public Jump? jump;
  public Laser? mark;
  /// <summary>Lends its light to this Lancer, until that tick.</summary>
  public int lend;
  public double lendEnd;
  public double[]? guns;
  public double charge, dodge, spun;
  /// <summary>Beam that never goes out: its spot, where the ground last caught fire, and the last tick it burnt.</summary>
  public double rx, ry, lx, ly, rayAt = -99;
  /// <summary>Direction of the turret, speed, drift.</summary>
  public double yaw = double.NaN, v, vx, vy;
  public int went, slope;
  /// <summary>Damage per second others are about to do to it, and damage that is already in the air.</summary>
  public double claim, doom;
  /// <summary>On fire until, damage per second, and whose fire it is; points of armour eaten by acid, and until when.</summary>
  public double litEnd, litDps, rust, rustEnd;
  public int litBy = -1;
  public double fed, might, fast, eatAt, ate;
  public int stage, line, hotId;
  public double hot;
  public (Remains? r, int c, double x, double y)? food;

  // ---- buildings and pods ----
  public List<Job> jobs = [];
  public double prog = 1;
  public Rally? rally;
  public int tier, crew = -99, uidHome;
  /// <summary>Bunkers: who sits inside. They are not in the list of the simulation meanwhile.</summary>
  public List<Entity>? inside;
  /// <summary>Pods: the creature that grows inside, and how long it takes.</summary>
  public string? uid;
  public double T, open, arm = double.NaN, rot = -999;
  public string? loop;
  public Run? run;
  /// <summary>Bit per player: who has seen this building; who knows where this hidden thing is.</summary>
  public uint spot, known;
  /// <summary>Computer player: no more workers here until this tick.</summary>
  public double hush;

  // ---- resources and outposts ----
  public string t = "";
  public double amt, max;
  public int own = -1, by = -1;
  public double cap;
  public bool raid;

  public double Ready(string a) => ab.TryGetValue(a, out double t) ? t : 0;
  public bool Can(string a) => def.ab != null && Array.IndexOf(def.ab, a) >= 0;
}

public sealed class Energy { public double make, need, eat, got, room, volt = 1; }
public sealed class Stats { public int kills, lost; public double mined, fed; }

/// <summary>How a player starts.</summary>
public sealed class PlayerOptions {
  public string faction = "s";
  public string? name;
  public double[] res = [200, 0];
  public int? ally;
  public int tier = 1;
  public int? color;
  public double income = 1, dmgTaken = 1;
  /// <summary>wild: belongs to nobody; free: no base, no energy; watch: only looks; dev: endless money; open: no permits; rich: money never runs out; know: all lessons.</summary>
  public bool wild, free, watch, dev, open, rich, know;
}
public sealed class Player {
  public int id, ally, tier, start, color;
  public char f;
  public string name = "";
  public double[] res = [0, 0];
  public double income, sup, cap, land, dmgTaken;
  /// <summary>Missions that are about the super unit: it may be built whatever the supply.</summary>
  public bool room;
  public int atk, arm;
  public HashSet<string> busy = [], know = [];
  public Dictionary<string, int> have = [];
  public Dictionary<string, double> ready = [];
  public byte[] vis = [], seen = [];
  public bool wild, free, watch, dev, open, rich, still, undying;
  public bool? head;
  public string mode = "";
  public Energy en = new();
  public Stats stats = new();
  /// <summary>Where the energy of an ability comes from: Survivors have none and pay with ore.</summary>
  public int Fuel => f == 's' ? 0 : 1;
  public int Up(string u) => u == "atk" ? atk : arm;
  public double Ready(string a) => ready.TryGetValue(a, out double t) ? t : 0;
}

public class Hit { public Weapon w = null!; public int src, pl; public double mul = 1, hx, hy, x0 = double.NaN, y0 = double.NaN; public bool air; }
public sealed class Shot : Hit {
  public int id, to, wait;
  public double x, y, tx, ty, big, side, cut;
  /// <summary>Fired by something that flies.</summary>
  public bool a0, done;
}
/// <summary>A place where something goes on for a while: acid, smoke, fire from orbit.</summary>
public sealed class Zone { public string k = ""; public double x, y, r, from, end, dps; public int pl, sip; public bool ground, slow, all, hot; public Blaze? lit; }
/// <summary>The fallen: flesh, or with mech a wreck.</summary>
public sealed class Remains { public int id; public double x, y, v, max, end, born, ang, fix, sink = -99; public bool mech, seen; public string? def;
  /// <summary>For the view: where the body of a person came to rest, and for how long it lies there before only a heap is left.</summary>
  public double lx = double.NaN, lz, wait;
}
/// <summary>Condition of a unit that comes back from orbit.</summary>
public sealed class Healed { public double scale, r, hpMax, might; }
public sealed class Drop { public string def = ""; public int pl, id, from; public double x, y, at, ang = 1; public Healed? state; public Rally? to; public bool done; }
public sealed class InOrbit { public string def = ""; public int pl; public double x, y, back; public Healed state = null!; public bool done; }
public sealed class Nuke { public double x0, y0, x, y, t0, at, r; public int pl; }
public sealed class Patch { public string id = ""; public double x, y, cr, end; public int pl; }
/// <summary>A circle on the ground that a mission points at.</summary>
public sealed class Marker { public double x, y, r; public int c; }

/// <summary>Something that happened, for everybody who draws, plays sounds or gives messages. t says what, the rest depends on it.</summary>
public struct Ev {
  public string t;
  public int id, to, by, pl, own, was, lvl, hot, size;
  public double x, y, x0, y0, tx, ty, d, r, v, spl, ang, scale;
  public string? def, fx, ab, up, msg;
  public double[]? mz;
  public bool air, tair, quiet, big, first, parry;
}
