using System;
using System.Collections.Generic;
using Godot;

namespace Cinderfront;

/// <summary>What the picture remembers about one unit or building between two frames. The rules know nothing about it.</summary>
public sealed class State {
  /// <summary>Way walked, 0 to 1 moving, dug in, direction, chance number, working, own clock, time of birth.</summary>
  public double w, mv, sg, yaw, seed, wk, t, born, bz;
  public double x, z;
  /// <summary>Height, unknown until it was drawn once.</summary>
  public double? y;
  public double smoke, fl, fire, tw, bank, belt;
  // Ground contact and the last part of the track or engine sound.
  public ulong planted;
  public double stepAt, roll, lastMove = -1;
  public double selection;
  /// <summary>When it was last drawn. Off screen and in the fog this stands still.</summary>
  public double drawn = -1;
  /// <summary>Slope of the ground below it.</summary>
  public double gx = double.NaN, gz;
  // springs: swinging after a turn, nodding, thrown back by a blow, blown off its feet
  public double sw, sv, pi, pv, vs, jo, jx, jz, jvx, jvz, hv, hy;
  public bool jv;
  // the last blow: direction, strength, time; burning until; last effect
  public double hx, hz, hk, hT = -9, burn, fxT = -9, cold;
  /// <summary>Where the spot of its beam is drawn.</summary>
  public double rayX = double.NaN, rayZ;
  /// <summary>How much its beam burns and where the emitter points; how high a house hangs; how much of its load a worker shows (crystals: their size).</summary>
  public double bm, bmY, bmZ, up, ld;
  /// <summary>Was in the air a moment ago; how far it has put itself together.</summary>
  public bool sky;
  /// <summary>When its saw last cut.</summary>
  public double sawn = -9;
  public double built = 1;
  /// <summary>How far its change from walker to aircraft had come in the last frame.</summary>
  public double changed;
  /// <summary>When it arrived from a jump.</summary>
  public double came = -9;
  /// <summary>Flame of a burner: length and slope, and where the nozzle was in the last frame.</summary>
  public double jl, jy = double.NaN;
  public (Vector3 p, Vector3 d)? jet;
  /// <summary>Where the mouth of the dragon was when it was last drawn.</summary>
  public Vector3? mouth;
  /// <summary>Its weapons (see View.Aim.cs), whom it is fighting, and how far it has gone into its stance.</summary>
  public readonly List<Aiming> arms = [];
  public int quarry;
  public double engaged;
  /// <summary>Health bar: the part that was just lost runs after.</summary>
  public double bar = double.NaN;
}
public sealed class Wave { public double x, y, z, r, d, i, t; public Rgb c; }
public sealed class Burn { public double x, y, z, r, a, s, t, d; public int acid; }
public sealed class Pool { public double x, z, r, i, d, y, t; public Rgb c; }
public sealed class Bubble { public double x, y, z, r, r0, d, i, h, t; public Rgb c; }
public sealed class Push { public double x, y, z, r, d, k, t; }
public sealed class Flyer { public double x, y, z, vx, vy, vz, t, e, d, s; public Rgb c; }
public sealed class Later { public double at; public Action f = () => { }; }
public sealed class Slug { public double x, z; public int t, pl; }
public sealed class Cloud { public double x, y, g, t, d; }
public sealed class Blip { public double x, y, t; public Rgb c; }
/// <summary>Somebody who has just died.</summary>
public sealed class Corpse {
  public string m = "";
  public char f;
  public bool flesh, house, air, blown, burn;
  public Mat[] rest = [];
  public double x, y, z, dx, dz, pw, far, fx, fz, hold, drop, r, h, roll, t, d;
  public Rgb c;
  public List<Piece>? parts;
  public Ragdoll? doll;
}
public sealed class Piece { public Vector3 at, v, axis, scale; public Quaternion q; public double a, w; }
/// <summary>Something that lives between the armies.</summary>
public sealed class Animal {
  public string kind = "", m = "";
  public Herd? herd;
  public Flock? flock;
  public double x, z, y = 9, yaw, s = 1, t, mv, w, eat, seed, look, gallop, a, r, o, air, bank;
  public int run, id;
  public (double x, double z)? go;
  public bool feed;
}
public sealed class Herd { public double x, z; }
public sealed class Flock { public double x, z, a, t, high; public bool up = true; }
