using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>One barrel: the joint it hangs on, its rear end and its muzzle, the joint that turns with it, and how far that may turn.</summary>
public sealed record Barrel(int joint, Vector3 back, Vector3 tip, int turn, double yaw, double pitch, bool lob, bool slow);

/// <summary>What the picture knows about one weapon of one unit.</summary>
public sealed class Aiming {
  /// <summary>Whom it points at, where that was last, until when it stays there, and how far the barrel has come round, 0 to 1.</summary>
  public int id;
  public Vector3 at;
  public double until = -9, k;
  /// <summary>Muzzle and direction of the barrel as they were drawn last.</summary>
  public Vector3 tip, dir;
  /// <summary>The muzzles of all its barrels.</summary>
  public Vector3[] tips = [];
  /// <summary>Shots so far, and which barrel has its turn.</summary>
  public int fired, now;
  public double last = -9;
  public bool drawn;
  /// <summary>Shots that wait until the barrel points at the victim, a few hundredths of a second.</summary>
  public readonly List<(Ev e, double t)> due = [];
}

/// <summary>
/// Barrels, flashes and shots on one line. The rules only know who hits whom; here every barrel is laid onto its target after the body has been
/// posed, and whatever it fires starts at the muzzle that is really drawn. The table of the barrels is src/models/arms.js.
/// </summary>
public sealed partial class View {
  // Weapon 0 is the main gun, the side guns follow
  Aiming Slot(State st, int i) {
    while (st.arms.Count <= i) st.arms.Add(new Aiming());
    return st.arms[i];
  }
  static int SlotOf(Def d, Weapon w) => d.guns != null && Array.IndexOf(d.guns, w) is >= 0 and int i ? i + 1 : 0;
  // A shot only tells its muzzle and its kind. A side gun without a muzzle of its own is known by its kind
  static int SlotOf(Def d, Ev e) => d.guns != null && Array.FindIndex(d.guns, g => ReferenceEquals(g.at, e.mz) && (e.mz != null || g.fx == e.fx)) is >= 0 and int i ? i + 1 : 0;
  static Barrel[] Barrels(Model m, int slot, bool dug) => slot > 0 ? slot <= m.guns.Length ? m.guns[slot - 1] : [] : dug && m.siege.Length > 0 ? m.siege : m.arms;
  /// <summary>The middle of somebody, as he is drawn.</summary>
  Vector3 Heart(Entity e) {
    var p = PosOf(e);
    return new((float)p.x, (float)(p.y + Model.Get(e.def.id).h * e.scale * (e.Building ? .35 : .45)), (float)p.z);
  }
  // Barrels take turns. The rack of a side gun sends off everything at once, and always begins with the same one
  static bool Rack(int slot, Barrel[] l) => slot > 0 && l.Length > 1;
  // How steeply something that flies in an arc leaves the barrel
  static double Climb(string fx, double way) => Arc(fx) * PI / Max(2, way);
  static double Arc(string fx) => fx switch { "shell" => 3.2, "glob" or "resin" => 4.2, "acid" => 1.1, "thorn" => .4, "coconut" => 1.7, "bird" => 1.3, "bees" or "dust" => .8, "bomblet" => 1.3, _ => 0 };
  /// <summary>Is this unit busy with somebody it can reach from here? Then it takes its stance before the first shot.</summary>
  Entity? Quarry(Entity e) {
    if (e.def.w is not { Length: > 0 } w || w[0].rg <= 1 && e.def.block == 0 || e.stun > sim.tick) return null;
    int id = e.q.Count > 0 && e.q[0].t == Do.Attack ? e.q[0].id : e.tgt;
    if (id == 0 || Who(id) is not Entity q || q.dead || q.kind == Kind.Node || !sim.Hostile(e.pl, q.pl)) return null;
    return sim.Gap(e, q) <= sim.Reach(e, e.sieged && e.def.siege != null ? e.def.siege : w[0], q) + (e.def.id == "s_ship" ? 3 : .6) ? q : null;
  }
  // Before the body is posed: how far it has gone into its stance
  void Stance(Entity e, State st, Pose u, double dt) {
    Entity? q = Quarry(e);
    st.quarry = q?.id ?? 0;
    bool still = e.move == 0 || e.def.air;
    st.engaged = Moves.Blend(st.engaged, q != null && still || (sim.tick - e.shotAt) * Rules.Dt < .5 && still ? 1 : 0, dt * (q != null ? 9 : 4));
    u.engaged = st.engaged;
  }
  /// <summary>Turns a joint of a posed body, and everything that hangs on it, around itself: first up, then to the side.</summary>
  static void Turn(Rig rig, Mat[] m, int joint, double hx, double hz, double yaw, double pitch) {
    double c = Cos(pitch), s = Sin(pitch), C = Cos(yaw), N = Sin(yaw);
    Mat P = new() {
      a = (float)(1 + (c - 1) * hx * hx), b = (float)(-s * hx), c = (float)((c - 1) * hx * hz), d = (float)(s * hx), e = (float)c, f = (float)(s * hz), g = (float)((c - 1) * hx * hz),
      h = (float)(-s * hz), i = (float)(1 + (c - 1) * hz * hz),
    };
    Mat S = new Mat { a = (float)C, c = (float)-N, e = 1, g = (float)N, i = (float)C } * P;
    Vector3 p = new(m[joint].x, m[joint].y, m[joint].z), q = S.At(p.X, p.Y, p.Z);
    (S.x, S.y, S.z) = (p.X - q.X, p.Y - q.Y, p.Z - q.Z);
    for (int i = joint; i < m.Length; i++) {
      int k = i;
      while (k > joint) k = rig.parent[k];
      if (k == joint) m[i] = S * m[i];
    }
  }
  static double Wrap(double a) => Atan2(Sin(a), Cos(a));
  /// <summary>Lays a barrel onto a place, k: how far it has come round. climb: how much steeper than straight at it.</summary>
  public static (Vector3 tip, Vector3 dir) Lay(Rig rig, Mat[] m, Barrel b, Vector3 to, double k, double climb) {
    Vector3 tip = default, dir = default;
    double turned = 0, raised = 0;
    const int Passes = 8; // the muzzle moves when its joint turns, so this closes in on the target step by step
    for (int pass = 0; pass < Passes; pass++) {
      Mat j = m[b.joint];
      tip = j.At(b.tip.X, b.tip.Y, b.tip.Z);
      dir = (tip - j.At(b.back.X, b.back.Y, b.back.Z)).Normalized();
      if (pass == Passes - 1 || b.turn < 0 || k <= 0) break;
      Vector3 w = to - tip;
      double way = Or(Hyp(w.X, w.Z), .01), flat = Or(Hyp(dir.X, dir.Z), .01), share = pass == 0 ? k : k > .99 ? 1 : 0;
      if (share == 0) break;
      // Seen from the muzzle of a long barrel the error looks larger than it is from the joint
      double lever = Hyp(tip.X - m[b.turn].x, tip.Z - m[b.turn].z);
      share *= way / (way + lever);
      // all passes together stay within the limits of the joint
      double yaw = Clamp(Wrap(Atan2(w.Z, w.X) - Atan2(dir.Z, dir.X)), -b.yaw - turned, b.yaw - turned) * share, up = b.pitch == 0 ? 0 : Clamp(Atan2(w.Y / way + climb, 1) - Atan2(dir.Y, flat), -b.pitch - raised, b.pitch - raised) * share;
      if (Abs(yaw) + Abs(up) < .002) break;
      turned += yaw;
      raised += up;
      Turn(rig, m, b.turn, dir.X / flat, dir.Z / flat, yaw, up);
    }
    return (tip, dir);
  }
  // All weapons of one unit, after it was posed
  void Train(Entity e, State st, Model M, Mat[] m, double dt) {
    int n = M.arms.Length == 0 && M.guns.Length == 0 ? 0 : 1 + (e.def.guns?.Length ?? 0);
    bool dug = e.sieged && st.sg > .6;
    for (int i = 0; i < n; i++) {
      Barrel[] l = Barrels(M, i, dug);
      if (l.Length == 0) continue;
      Aiming a = Slot(st, i);
      Weapon? w = i > 0 ? e.def.guns![i - 1] : dug ? e.def.siege : e.def.w is { Length: > 0 } W ? W[0] : null;
      if (w == null) continue;
      if (i == 0 && st.quarry != 0 && a.due.Count == 0) { a.id = st.quarry; a.until = time + .25; }
      if (i == 0 && e.mark is { crew: not null, to: var to }) (a.id, a.until) = (to, time + .25);
      if (i == 0 && e.lend != 0 && StateOf(e.lend) is State lead && lead.arms.Count > 0 && lead.arms[0].drawn) (a.id, a.at, a.until) = (0, lead.arms[0].tip, time + .25); // its light goes to the one that fires
      if (a.id != 0 && Who(a.id) is Entity q && !q.dead) a.at = Heart(q);
      bool on = a.until > time, rush = a.due.Count > 0;
      a.now = Rack(i, l) ? 0 : a.fired % l.Length;
      Barrel b = l[a.now];
      if (!rush) a.k = Moves.Blend(a.k, on ? 1 : 0, dt * (b.slow ? 3.2 : on ? 11 : 3)); else a.k = Min(1, a.k + dt * (b.slow ? 5 : 14));
      bool fire = false;
      if (rush && (a.k > .985 || time - a.due[0].t > (b.slow ? .3 : .12) || dt == 0)) { a.k = 1; fire = true; }
      double way = Hyp(a.at.X - m[0].x, a.at.Z - m[0].z);
      (a.tip, a.dir) = Lay(M.rig, m, b, a.at, Moves.Ss(a.k, 0, 1), b.lob ? 0 : Climb(w.fx, way));
      if (a.tips.Length != l.Length) a.tips = new Vector3[l.Length];
      for (int j = 0; j < l.Length; j++) a.tips[j] = m[l[j].joint].At(l[j].tip.X, l[j].tip.Y, l[j].tip.Z);
      a.drawn = true;
      if (!fire) continue;
      foreach (var (s, _) in a.due) { OnShot(s, a); a.fired++; }
      a.due.Clear();
      a.last = time;
    }
  }
  /// <summary>A shot that is fired by something we can see waits for its barrel. Returns false if nobody is there to fire it.</summary>
  bool Loaded(Ev e) {
    if (Who(e.id) is not Entity u || StateOf(e.id) is not State st || time - st.drawn > .2 || u.Building && u.prog < 1) return false;
    Model M = Model.Get(u.def.id);
    int i = SlotOf(u.def, e);
    if (Barrels(M, i, u.sieged).Length == 0) return false;
    Aiming a = Slot(st, i);
    a.id = e.to;
    a.at = Who(e.to) is Entity q ? Heart(q) : new((float)e.tx, (float)(GroundY(e.tx, e.ty) + .5), (float)e.ty);
    Weapon? w = i > 0 ? u.def.guns![i - 1] : u.sieged ? u.def.siege : u.def.w![0];
    a.until = time + Max(.9, (w?.cd ?? 1) * 1.25 + .3);
    a.due.Add((e, time));
    if (a.due.Count > 6) a.due.RemoveAt(0);
    return true;
  }
  // The light of the others runs together at the muzzle of the one that will fire
  void Converge(Entity e, State st, double g, double dt) {
    if (st.arms.Count == 0 || !st.arms[0].drawn) return;
    Laser m = e.mark!;
    Ability A = Data.Abilities["unite"];
    Vector3 p = st.arms[0].tip;
    double k = Clamp(1 - (m.at - sim.tick - alpha) / (A.t * Rules.Tick), 0, 1), n = 1, G = GroundY(m.x, m.y);
    foreach (int id in m.crew!) {
      if (Who(id) is not Entity q || q.lend != e.id || StateOf(id) is not { } s || s.arms.Count == 0 || !s.arms[0].drawn) continue;
      n++;
      Vector3 f = s.arms[0].tip, d = p - f;
      double l = Or(d.Length(), 1);
      Beam(f.X, f.Y, f.Z, p.X, p.Y, p.Z, .025 + .035 * k, new Rgb(.25, .62, 1), .04, 1 + k * 1.6, RAY);
      Beam(f.X, f.Y, f.Z, p.X, p.Y, p.Z, .1 + .06 * k, new Rgb(.12, .4, 1), .04, .5 + k * .5, FLOW);
      pAdd.Add(f.X, f.Y, f.Z, 0, 0, 0, .05, .5 + k * .3, .4, .35, .7, 1, .9, 0, 0, STAR);
      if (R() < dt * 24) { double v = l / .35; pAdd.Add(f.X, f.Y, f.Z, d.X / l * v, d.Y / l * v, d.Z / l * v, .35, .1, .06, .5, .8, 1, 1, 0, 0, STREAK); }
    }
    pAdd.Add(p.X, p.Y, p.Z, 0, 0, 0, .06, (.5 + k * .5) * (.8 + n * .25), .5 + k * .7, .3, .65, 1, .6 + .4 * k, 0, 0, STAR);
    if (R() < dt * 10 * k) Crackle(p.X, p.Y, p.Z, .25 + n * .06, 1, BLUE, .14);
    Glow(p.X, p.Z, 1.5 + n * .5, new Rgb(.2, .5, 1), .3 + k * .4, .08, 1.4);
    Beam(p.X, p.Y, p.Z, m.x, G + .6, m.y, .012 + k * .012, new Rgb(.2, .6, 1), .04, .5 + k * .6, RAY); // everybody can see who it is meant for
    Ring(m.x, G, m.y, A.r * (2.2 - 1.2 * k), 0x58b0ff);
  }
  /// <summary>Where a shot on its way came from: remembered when it is seen for the first time.</summary>
  sealed class Source { public Vector3 p, d; public double seen; }
  readonly Dictionary<int, Source> sources = [];
  Source From(Shot p) {
    if (sources.TryGetValue(p.id, out Source? s)) { s.seen = time; return s; }
    if (sources.Count > 300) foreach (int id in new List<int>(sources.Keys)) if (time - sources[id].seen > 1) sources.Remove(id);
    double X = p.tx - p.x0, Z = p.ty - p.y0, l = Or(Hyp(X, Z), 1), floor = GroundY(p.x0, p.y0);
    s = new Source { p = new((float)p.x0, (float)(floor + (p.a0 ? 3.4 : .7 + p.big * .8)), (float)p.y0), d = new((float)(X / l), 0, (float)(Z / l)), seen = time };
    if (Who(p.src) is Entity u && StateOf(p.src) is State st && time - st.drawn < .3) {
      Model M = Model.Get(u.def.id);
      int i = SlotOf(u.def, p.w);
      if (i < st.arms.Count && st.arms[i].drawn && Barrels(M, i, u.sieged) is { Length: > 0 } l0 && st.arms[i].tips.Length == l0.Length) {
        Aiming a = st.arms[i];
        // a salvo leaves from both sides, and out of a rack every missile from its own place
        int k = Rack(i, l0) ? (int)Round(p.side + (p.w.n - 1) / 2.0) % l0.Length : Abs(p.side) < .01 ? Max(0, a.fired - 1) % l0.Length : p.side < 0 ? 0 : l0.Length - 1;
        s.p = a.tips[k];
        s.d = a.dir;
        if (k > 0 && Rack(i, l0)) Ignite(s.p, s.d); // the first one has its flash from the shot itself
      }
    }
    return sources[p.id] = s;
  }
  /// <summary>For development: how far barrel and line of fire are apart, in degrees, for everybody who has just fired.</summary>
  public IEnumerable<(string id, int slot, double side, double up, double reach)> Alignment() {
    foreach (Entity e in sim.list) {
      if (e.dead || e.def == null || StateOf(e.id) is not State st) continue;
      Model M = Model.Get(e.def.id);
      for (int i = 0; i < st.arms.Count; i++) {
        Aiming a = st.arms[i];
        if (!a.drawn || a.last < time - .001 || Barrels(M, i, e.sieged) is not { Length: > 0 } l) continue;
        Barrel b = l[Max(0, a.fired - 1) % l.Length];
        if (b.turn < 0) continue;
        Vector3 w = a.at - a.tip;
        Weapon g = i > 0 ? e.def.guns![i - 1] : e.sieged && e.def.siege != null ? e.def.siege : e.def.w![0];
        double side = Wrap(Atan2(w.Z, w.X) - Atan2(a.dir.Z, a.dir.X)), up = Atan2(w.Y / Hyp(w.X, w.Z) + Climb(g.fx, Hyp(a.at.X - e.x, a.at.Z - e.y)), 1) - Atan2(a.dir.Y, Hyp(a.dir.X, a.dir.Z));
        yield return (e.def.id, i, side * 180 / PI, b.lob ? 0 : up * 180 / PI, w.Length());
      }
    }
  }
}
