using System;
using System.Collections.Generic;
using Cinderfront.Core;
using Godot;
using static System.Math;
using static Cinderfront.Tone;

namespace Cinderfront;

/// <summary>Units and buildings, every frame.</summary>
public sealed partial class View {
  static readonly Dictionary<string, bool> shops = [];
  /// <summary>Buildings that sometimes have something to do and sometimes not. The rest (homes, towers, power houses) never sleeps.</summary>
  static bool IsShop(Def d) => shops.TryGetValue(d.id, out bool b) ? b
    : shops[d.id] = !d.special && (Data.Trains(d.id).Count > 0 || d.up || d.hold > 0 || Data.Units.Exists(u => u.F == 'm' && Needs(u, d.id)));
  static bool Needs(Def u, string id) => u.from == id || Array.IndexOf(u.req, id) >= 0;
  // Is this building busy? Mutants work in their pods, so whatever the creature in the pod needs is busy
  double AtWork(Entity e, State st) {
    if (e.jobs.Count > 0 || e.inside is { Count: > 0 }) return 1;
    return e.def.F == 'm' && sim.list.Exists(p => p.uid != null && !p.dead && p.pl == e.pl && Needs(Data.All[p.uid], e.def.id)) ? 1 : 0;
  }
  /// <summary>Crystals are as large as what is left of them.</summary>
  static double OreSize(Entity e) => .35 + .9 * e.amt / e.max;
  readonly Pose pose = new();
  readonly List<Entity> cores = [];
  // Moves the model of one unit, building or resource to where it is now, and adds what belongs to it
  void DrawEntity(Entity e, double dt) {
    double x = e.px + (e.x - e.px) * alpha, z = e.py + (e.y - e.py) * alpha, T = time;
    if (!states.TryGetValue(e.id, out State? st)) states[e.id] = st = new State { w = R() * 6, yaw = e.ang, seed = R(), x = x, z = z, born = T, sg = e.def?.@base != null ? 1 : 0, changed = e.def?.@base != null ? 1 : 0 };
    double g = GroundY(x, z);
    if (e.kind == Kind.Node) {
      if (e.t == "post") { DrawPost(e, st, x, g, z, dt); return; }
      if (!Shows(e) || !Near(x, z)) return;
      Batch n = Get(e.t);
      Put(n, Solve(n, x, g, z, st.seed * 6, st.ld = st.ld == 0 ? OreSize(e) : Moves.Blend(st.ld, OreSize(e), dt * 2)), new(.5, .5, .5));
      return;
    }
    bool air = e.def.air, unit = e.Unit;
    char f = e.def.F;
    bool house = e.def.house != null, still = !unit || house; // a house, wherever it is
    double ty = air ? Max(Rules.Level, g) + 3 : g;
    if (st.sky && !air && !house && st.y is double high) (st.hy, st.hv) = (Max(0, high - g), 5); // it pulls up, unfolds at the top, and comes down after a second, see `morph` in the rules
    st.sky = air;
    st.y = house ? Hover(e, st, x, g, z, ty, dt) : st.y is double was && air ? was + (ty - was) * Min(1, dt * 3.6 * (e.def.@base != null ? Moves.Ss(st.sg, .1, .32) : 1)) : ty; // it ducks before it leaps
    double y = st.y.Value, d = Min(1, Hyp(x - st.x, z - st.z));
    st.x = x;
    st.z = z;
    if (e.sel && !Secret(e)) {
      st.selection = Min(1, st.selection + dt / .24);
      double radius = (e.r * 1.25 + .1) * (1.24 - .24 * Moves.Ss(st.selection, 0, 1));
      Ring(x, g, z, radius, e.pl == pl ? 0x5dff6a : sim.Hostile(pl, e.pl) ? 0xff4a3a : 0xffd84a);
    } else st.selection = 0;
    if (e.mark is { to: not 0, crew: null }) Aimed(e, x, y, z, dt); // also seen by those who cannot see the ship
    if (!Shows(e) || !Near(x, z)) return;
    Sway(e, st, d, air, dt);
    st.fl = Max(0, st.fl - dt * 3.2);
    double V = e.pl >= 0 ? sim.players[e.pl].en.volt : 1;
    // machines in a workshop run down when there is nothing to do; what lives only gets calmer. The swarm shares one clock: every head turns at
    // the same moment
    bool shop = e.Building && IsShop(e.def);
    if (f == 'r' && unit && V > .7) st.t = T;
    else st.t = (st.t != 0 ? st.t : st.seed * 20) + dt * V * (shop ? (f == 'm' ? .55 : .16) + st.wk * (f == 'm' ? .75 : 1.04) : 1);
    double since = (sim.tick + alpha - e.shotAt) * Rules.Dt, busy = unit ? sim.tick - e.work < 4 ? 1 : 0 : (sim.tick + e.id) % 5 != 0 ? st.bz : st.bz = AtWork(e, st);
    st.wk = Moves.Blend(st.wk, busy, dt * (unit ? 9 : 2.2));
    double jet = e.def.w is { Length: > 0 } arms && arms[0].fx == "flame" ? arms[0].cd : 0; // seconds between two bursts of a flamethrower
    if (jet > 0) st.fire = Clamp(st.fire + (since < jet * 1.35 ? dt * 9 : -dt * 5), 0, 1);
    if (st.hv != 0 || st.hy != 0) { // blown off its feet
      st.hy += st.hv * dt;
      st.hv -= 17 * dt;
      if (st.hy <= 0) {
        if (st.hv < -3) pSmoke.Add(x, g + .15, z, 0, .4, 0, .7, .3, 1.2, .3, .24, .19, .5);
        st.hy = st.hv = 0;
      }
    }
    Pose u = pose;
    Job? job = e.jobs.Count > 0 ? e.jobs[0] : null;
    u.t = st.t;
    u.wind = T + st.seed * 9;
    u.w = st.w;
    u.mv = st.mv;
    u.a = since;
    u.wk = st.wk;
    u.sg = st.sg;
    u.tw = st.tw;
    u.sway = st.sw;
    u.pitch = st.pi;
    u.jolt = u.sideHit = 0;
    if (st.jo > 0) {
      double c = Cos(st.yaw), n = Sin(st.yaw);
      u.jolt = st.jo * (st.hx * c + st.hz * n);
      u.sideHit = st.jo * (st.hz * c - st.hx * n);
    }
    u.aim = e.aim;
    u.shots = e.shots;
    u.fire = st.fire;
    u.brace = e.brace > sim.tick;
    Stance(e, st, u, dt);
    u.hot = e.hot;
    u.eat = sim.tick - e.ate < 14 && e.ate > 0 ? 1 : 0;
    u.belt = st.belt += dt * V * .22 * st.wk * (1 + (e.run?.n ?? 0) * .15);
    u.dash = e.dash > sim.tick;
    u.hp = e.hp / e.hpMax;
    u.open = e.open > sim.tick ? 1 : 0;
    u.cg = e.mark is { to: not 0, crew: null } ? Gathered(e) : e.charge > 0 ? Min(1, e.charge / e.def.w![0].charge) : 0;
    u.load = double.IsNaN(e.arm) ? 0 : Clamp((sim.tick - e.arm) / Max(1, e.Ready("sunfall") - e.arm), 0, 1);
    // a beam that wanders: the emitter follows it
    if (e.def.w is { Length: > 0 } W0 && W0[0].sweep > 0) {
      bool on = !double.IsNaN(st.rayX) && e.rayAt > sim.tick - 3;
      st.bm = Clamp(st.bm + (on ? 6 : -2.5) * dt, 0, 1);
      if (on) {
        double DX = st.rayX - x - Cos(st.yaw) * .24, DZ = st.rayZ - z - Sin(st.yaw) * .24, a = Atan2(DZ, DX) - st.yaw;
        st.bmY = Atan2(Sin(a), Cos(a));
        st.bmZ = Atan2(GroundY(st.rayX, st.rayZ) - y - 1.5, Hyp(DX, DZ));
      }
    }
    (u.beam, u.beamY, u.beamZ) = (st.bm, st.bmY, st.bmZ);
    // Whoever comes back into the picture may have delivered long ago: take the load as it is now, without the effect of unloading.
    if (T - st.drawn > dt + .001) st.ld = e.load != 0 ? 1 : 0;
    st.drawn = T;
    double previousLoad = st.ld;
    st.ld = Clamp(st.ld + (e.load != 0 ? 5 : -5) * dt, 0, 1);
    u.carry = Moves.Ss(st.ld, 0, 1);
    u.unfold = e.def.house == "e_hq" ? 1 - st.up : 1;
    u.fly = house ? st.up : 0;
    u.grow = 1;
    u.G = null;
    if (e.guns != null) {
      u.G = new double[e.guns.Length];
      for (int i = 0; i < u.G.Length; i++) u.G[i] = Max(0, e.def.guns![i].cd - e.guns[i]);
    }
    u.tier = e.def.hq || e.def.house == "e_hq" ? Max(1, e.tier) + (job is { tier: > 0 } ? Min(.99, job.t / job.T) : 0) : 1;
    u.made = e.def.cradle && job != null ? Min(1, job.t / job.T) : 0;
    u.saw = Clamp((1 - (T - st.sawn)) * 2.5, 0, 1);
    if (e.whirl > sim.tick && dt > 0 && Lit(x, z)) { // wood, thorns and petals all around her
      double a = T * 13, r = 1.7;
      for (int i = 0; i < 3; i++) pAdd.Add(x + Cos(a + i * 2.1) * r * .5, y + 1 + i * .3, z + Sin(a + i * 2.1) * r * .5, 0, 0, 0, .12, 2, 2.6, .62, .9, .4, .45, 0, 0, SLASH, 0, a + i * 2.1);
      if (R() < dt * 30) Petals(x + (R() - .5) * 2, y + 1, z + (R() - .5) * 2, 1, 2.6, .2);
    }
    u.afloat = e.def.@base != null || e.def.jet != null ? Moves.Ss(st.sg, .14, .36) : 0;
    u.kit = e.kit > sim.tick ? Min(1, (e.kit - sim.tick - alpha) / (e.def.kit * Rules.Tick)) : 0;
    Batch b = Get(e.def.id);
    Rgb C = Fx.Of(f);
    bool org = f == 'm';
    double sc = e.scale, age = T - st.born, flash = Max(st.fl, Max(0, 1 - (sim.tick + alpha - e.hurtAt) * .16) * .16);
    if (e.Building && e.prog < 1) {
      if (Construct(e, b, st, x, g, z, u, dt, flash)) Ambience(e, st, b, b.M.rig.mats, x, g, z, sc, dt, jet, busy, V);
      return;
    }
    // a main building that is being raised: what is new is drawn on its own
    bool next = e.Building && job is { tier: > 0 };
    if (next && !org) u.tier = Max(1, e.tier);
    if (unit && org && age < .4 && e.born > sim.tick - 40) sc *= .3 + .7 * Moves.Ss(age, 0, .4);
    double ln = still ? .22 : 1.15;
    var (tx, tz) = unit && !air ? Tilt(e, st, b.M, x, z, dt) : (0, 0);
    double leap = e.leap != null ? Sin(Min(1, e.leap.t) * PI) * 1.5 : 0;
    Mat[] mats = Solve(b, still ? x : x + st.jx, y + st.hy + leap, still ? z : z + st.jz, st.yaw, still ? sc : sc * b.M.Size, u, still ? 0 : st.bank, st.jx * ln + tx, st.jz * ln + tz);
    Train(e, st, b.M, mats, dt);
    if (e.def.w is { Length: > 0 } && e.def.w[0].fx == "breath") st.mouth = mats[b.M.rig.IndexOf("head")].At(.68, -.03, 0);
    if (e.jump != null || time - st.came < .35) Stretch(mats, st, e, x, y, z, dt);
    if (!still && dt > 0 && Lit(x, z)) {
      if (previousLoad == 1 && e.load == 0) Unload(st, x, y, z);
      if (st.mv > .4 && d > .001 && st.hy == 0 && e.leap == null && zoom < 44)
        Travel(e, st, b.M, x, g, z, d, dt);
    }
    double mind = 0; // a thought runs out from the core through all bodies
    if (f == 'r' && unit && V > .7) foreach (Entity c in cores)
      if (c.pl == e.pl) mind = Max(mind, 1 - Abs(((T * 13 - Hyp(c.x - x, c.y - z)) % 70 + 70) % 70 - 3) / 3);
    double hurt = Max(flash, mind * .1);
    if (unit && f == 'e' && e.def.kit == 0 && Inside(e, x, z)) return;
    if (e.def.kit > 0 || e.def.@base != null) Transform(e, st, b, mats, g, u, dt);
    Put(b, mats, TeamCol(e.pl), 999, hurt + (e.stim > sim.tick ? .12 : 0) + (e.lift != 0 ? .5 * Max(0, 1 - (e.lift - sim.tick) / 44) : 0),
      e.veil > sim.tick && sim.Hidden(e) ? 4 : shop && e.prog >= 1 ? .45 * (1 - st.wk) : 0, (f == 'r' ? 0 : st.seed) + (b.M.flesh || still ? 0 : st.w * e.scale / (sc * b.M.Size)));
    if (e.def.cradle && e.prog >= 1 && job != null) Assemble(e, job, x, g, z, dt);
    if (e.mark is { crew: not null }) Converge(e, st, g, dt);
    else if (e.mark is { to: not 0 }) Daybreak(e, st, x, y, z, dt);
    else if (e.mark is Laser m) {
      double G = GroundY(m.x, m.y), k = Max(0, (m.at - sim.tick - alpha) / 60), X = m.x + Sin(T * 23) * .06, Z = m.y + Cos(T * 19) * .06, r = Data.Abilities["strike"].r;
      Beam(x + Cos(e.aim) * 1.2, y + 1, z + Sin(e.aim) * 1.2, X, G + .05, Z, .025, new(1, .06, .05), .04, 1.6, RAY);
      pAdd.Add(X, G + .08, Z, 0, 0, 0, .06, .55, .4, 1, .1, .08, 1, 0, 0, STAR);
      Ring(m.x, G, m.y, r * (.25 + .75 * k), 0xff3020);
      Ring(m.x, G, m.y, r, 0x701510);
    }
    Ambience(e, st, b, mats, x, g, z, sc, dt, jet, busy, V);
    if (e.Unit && Lit(x, z)) Headlight(e, b, mats);
    if (next) Raising(e, job!, b, x, g, z, u, dt);
    if (e.jump is Jump goal) Arriving(e, goal);
  }
  // A house of the Elites on its engines: how high it is, and what the four jets do to the ground
  double Hover(Entity e, State st, double x, double g, double z, double top, double dt) {
    static double S(double k) => k * k * (3 - 2 * k);
    double T = sim.tick + alpha, up = Clamp(1 - (e.busy - T) / (Aloft.Up * Rules.Tick), 0, 1),
      down = e.q.Count > 0 && e.q[0] is { t: Do.Land, at: > 0 } o ? Clamp(1 - (o.at - T) / (Aloft.Down * Rules.Tick), 0, 1) : 0, k = S(up) * (1 - S(down)),
      y = g + (top - g) * k + Sin(time * 1.7 + st.seed * 9) * .07 * k;
    st.up = k;
    if (Lit(x, z) && dt != 0) Jets(x, y - .3, z, g, Data.All[e.def.house!].size, e.busy > T || down > 0 ? 1 : .5, dt, 1 - Min(1, (y - g) / 2.4));
    return y;
  }
  // The great gun of the flagship: how much light it has gathered, and what that looks like
  public double Gathered(Entity e) => Clamp(1 - (e.mark!.at - sim.tick - alpha) / (Data.Abilities["dawn"].t * Rules.Tick), 0, 1);
  void Daybreak(Entity e, State st, double x, double y, double z, double dt) {
    Laser m = e.mark!;
    double k = Gathered(e), X = x + Cos(st.yaw) * 4.08 * e.scale, Z = z + Sin(st.yaw) * 4.08 * e.scale, Y = y + 1.24 * e.scale;
    if (m.end > 0) { // it burns
      pAdd.Add(X, Y, Z, 0, 0, 0, .06, 4 + Sin(time * 47) * .5, 3, .3, .65, 1, 1, 0, 0, STAR);
      if (R() < dt * 12) Crackle(X, Y, Z, 1.1, 2, new(.3, .65, 1), .16);
      Glow(X, Z, 8, new(.2, .5, 1), .8, .08, 2);
      return;
    }
    // light runs together between the prongs
    for (double l = dt * (40 + 90 * k) + R(); l >= 1; l--) {
      double a = R() * 6.28, b = R() * 3.14, r = 1.1 + R() * 1.6, dx = Cos(a) * Sin(b), dy = Cos(b), dz = Sin(a) * Sin(b), v = r / .42;
      pAdd.Add(X + dx * r, Y + dy * r, Z + dz * r, -dx * v, -dy * v, -dz * v, .4, .12, .05, .35, .7, 1, 1, 0, 0, STREAK);
    }
    pAdd.Add(X, Y, Z, 0, 0, 0, .07, .8 + k * 2.6, .6 + k * 2, .2, .55, 1, .5 + .5 * k, 0, 0, STAR);
    if (R() < dt * 14 * k) Crackle(X, Y, Z, .5 + k * .7, 2, new(.3, .65, 1), .16);
    Glow(X, Z, 3 + k * 5, new(.2, .5, 1), .3 + k * .5, .08, 2);
  }
  // Everybody can see who the great gun is meant for: a line, a mark that closes, and light that drifts along the way in the air. Later the beam
  // itself, as long as it burns
  void Aimed(Entity e, double x, double y, double z, double dt) {
    Laser m = e.mark!;
    if (!Lit(m.x, m.y) && !Shows(e)) return;
    State st = states[e.id];
    double k = Gathered(e), X = x + Cos(st.yaw) * 4.08 * e.scale, Z = z + Sin(st.yaw) * 4.08 * e.scale, Y = y + 1.24 * e.scale, g = GroundY(m.x, m.y), r0 = Data.Abilities["dawn"].r, T = time;
    double top = ((states.TryGetValue(m.to, out State? t) ? t.y : null) ?? g + (m.air ? 3.4 : 0)) + .6;
    double dx = m.x - X, dy = top - Y, dz = m.y - Z, L = Or(Hyp(dx, dy, dz), 1), l2 = Or(Hyp(dx, dz), 1), sx = -dz / l2, sz = dx / l2;
    Rgb pale = new(.62, .84, 1), blue = new(.12, .42, 1);
    if (m.end > 0) {
      double left = (m.end - sim.tick - alpha) * Rules.Dt, w = Min(1, left * 4) * (1 + Sin(T * 43) * .08 + Sin(T * 71) * .05);
      Beam(X, Y, Z, m.x, top, m.y, .15 * w, new(.9, .97, 1), .04, 2.8, RAY);
      Beam(X, Y, Z, m.x, top, m.y, .36 * w, new(.4, .72, 1), .04, 1.5, RAY);
      Beam(X, Y, Z, m.x, top, m.y, .8 * w, blue, .04, .7, FLOW);
      // sparks that wind themselves around it
      for (double n = dt * 130 + R(); n >= 1; n--) {
        double q = R(), a = q * L * 1.5 - T * 16, r = .5 + R() * .25, cx = sx * Cos(a) * r, cy = Sin(a) * r, cz = sz * Cos(a) * r;
        pAdd.Add(X + dx * q + cx, Y + dy * q + cy, Z + dz * q + cz, dx / L * 9 + cx * 2, dy / L * 9 + cy * 2, dz / L * 9 + cz * 2, .28, .12, .03, .5, .8, 1, 1, 0, 0, STREAK);
      }
      Glow(m.x, m.y, 8, blue, .9, .08, 3);
      pAdd.Add(m.x, top, m.y, 0, 0, 0, .06, 3.4 * w, 2.6, .5, .8, 1, 1, 0, 0, STAR);
      if (R() < dt * 26) Spark(m.x, top, m.y, 6, new(.6, .85, 1), 8, .12);
      if (R() < dt * 9) { Crackle(m.x, top, m.y, 1.7, 3, BLUE, .25); ShakeAt(m.x, m.y, .25); }
      if (m.air) return;
      if (R() < dt * 12) Burnt(m.x + (R() - .5) * 1.2, m.y + (R() - .5) * 1.2, 1.5);
      if (R() < dt * 14) Smoke(m.x, g + .3, m.y, 1, 2, new(.2, .22, .26), life: 1.5, up: 1.8);
      if (R() < dt * 5) Wave(m.x, g, m.y, r0 * 1.7, new(.5, .78, 1), .4, .8);
      if (R() < dt * 8) Chunks(m.x, g + .2, m.y, 4, 7, new(.1, .085, .075), .18);
      return;
    }
    Beam(X, Y, Z, m.x, top, m.y, .015 + k * .02, new(.2, .6, 1), .04, .6 + k, RAY);
    Beam(X, Y, Z, m.x, top, m.y, .12 + k * .16, blue, .04, .12 + k * .22, FLOW);
    // light that floats in the air, drawn closer to the line the longer it gathers
    for (double n = dt * (26 + 70 * k) + R(); n >= 1; n--) {
      double q = R(), a = R() * Tau, r = (1.5 - k) * (.35 + R() * .9), cx = sx * Cos(a) * r, cy = Sin(a) * r, cz = sz * Cos(a) * r, life = .9 - k * .4, v = -.7 / life;
      pAdd.Add(X + dx * q + cx, Y + dy * q + cy, Z + dz * q + cz, cx * v - dx / L * (.4 + k * 2.4), cy * v - dy / L * (.4 + k * 2.4), cz * v - dz / L * (.4 + k * 2.4), life, .05, .13, .45, .76, 1, .9, 0, 0, STAR);
    }
    // the mark: a ring that closes, four hands that turn inwards, and a shaft of light above it
    Ring(m.x, g, m.y, r0 * (2.6 - 1.6 * k + Sin(T * 20) * .04 * k), 0x8cd0ff);
    Ring(m.x, g, m.y, r0, 0x3a8ad8);
    double R0 = r0 * (2.1 - .9 * k);
    for (int i = 0; i < 4; i++) {
      double a = i * PI / 2 + T * (.8 + 2.4 * k), c = Cos(a), s = Sin(a), R1 = R0 + .9;
      Beam(m.x + c * R1, GroundY(m.x + c * R1, m.y + s * R1) + .12, m.y + s * R1, m.x + c * R0, g + .12, m.y + s * R0, .055, pale, .04, 1 + k, RAY);
    }
    Beam(m.x, g, m.y, m.x, g + 7, m.y, r0 * .55, blue, .04, .1 + .16 * k, FLOW);
    for (double n = dt * (14 + 30 * k) + R(); n >= 1; n--) {
      double a = R() * Tau, r = r0 * Sqrt(R()) * 1.1;
      pAdd.Add(m.x + Cos(a) * r, g + .1 + R() * 1.2, m.y + Sin(a) * r, -Sin(a) * .8, .9 + R() * 1.5, Cos(a) * .8, 1.1, .1, .02, .45, .78, 1, 1, 0, 0, STAR);
    }
    Glow(m.x, m.y, 3 + k * 3, blue, .3 + k * .5, .08, 2);
  }
  // Whoever stands on a slope is tilted by it: machines and beasts fully, people keep upright. Vehicles also nod when they start or brake and
  // lean out of a curve, only what hovers leans into it
  (double, double) Tilt(Entity e, State st, Model M, double x, double z, double dt) {
    bool legs = M.rig.Has("legL");
    double d = Max(.35, e.r * .8), k = legs ? .15 : 1, m = legs || M.org ? 0 : 1, h = e.def.id == "e_tank" ? -2 : 1, gx = (GroundY(x - d, z) - GroundY(x + d, z)) / (2 * d) * k,
      gz = (GroundY(x, z - d) - GroundY(x, z + d)) / (2 * d) * k, q = Min(1, dt * 7), c = Cos(st.yaw), n = Sin(st.yaw), pi = st.pi * .06 * m, sw = st.sw * .05 * m * h;
    if (double.IsNaN(st.gx)) { st.gx = gx; st.gz = gz; }
    st.gx += (gx - st.gx) * q;
    st.gz += (gz - st.gz) * q;
    return (Clamp(st.gx, -.6, .6) - c * pi + n * sw, Clamp(st.gz, -.6, .6) - n * pi - c * sw);
  }
  // Weight: the body lags behind turns and starts, and swings back when it was struck
  void Sway(Entity e, State st, double d, bool air, double dt) {
    if (e.Unit) {
      st.w += d / Max(.6, e.scale);
      st.mv = Moves.Blend(st.mv, e.move != 0 && d > .001 ? 1 : 0, dt * 11);
      double da = (e.def.house != null ? 0 : e.ang) - st.yaw;
      while (da > PI) da -= Tau;
      while (da < -PI) da += Tau;
      st.yaw += da * (1 - Exp(-dt * 14));
      double pull = Max(-1.2, Min(1.2, da * 1.6));
      double kd = Min(.05, dt);
      st.sv = st.sv + ((pull - st.sw) * 70 - st.sv * 7) * kd;
      st.sw = st.sw + st.sv * kd;
      // heavy ones press into their suspension for as long as they gather speed or brake
      Mass? W = e.def.mass;
      double v = W != null ? e.v / e.def.sp : 0;
      st.vs = st.vs + (v - st.vs) * Min(1, dt * 3);
      double go = W != null ? (v - st.vs) * 1.5 : (e.move != 0 ? 1 : 0) - st.mv;
      st.pv = st.pv + ((go - st.pi) * 60 - st.pv * 6) * kd;
      st.pi = st.pi + st.pv * kd;
      if (air) {
        double limit = .55 / Max(1, e.r);
        double target = Clamp(-da * .85, -limit, limit) * st.mv;
        st.bank += (target - st.bank) * (1 - Exp(-dt * 6));
      }
      bool other = e.def.@base != null;
      st.sg = Max(0, Min(1, st.sg + (e.sieged || other ? dt : -dt) / (other || e.def.jet != null ? Changing : 1.4)));
      if (W?.turret > 0) {
        double ta = (double.IsNaN(e.yaw) ? e.ang : e.yaw) - st.yaw - st.tw;
        st.tw = st.tw + Atan2(Sin(ta), Cos(ta)) * Min(1, dt * 14);
      }
    }
    st.jo = Max(0, st.jo - dt * 3.2);
    if (st.jv) {
      // struck bodies swing back like on a spring
      double j = Min(.05, dt);
      st.jvx += (-st.jx * 170 - st.jvx * 13) * j;
      st.jvz += (-st.jz * 170 - st.jvz * 13) * j;
      st.jx += st.jvx * j;
      st.jz += st.jvz * j;
      if (Abs(st.jx) + Abs(st.jz) + Abs(st.jvx) + Abs(st.jvz) < .01) {
        st.jv = false;
        st.jx = st.jz = st.jvx = st.jvz = 0;
      }
    }
  }
  /// <summary>A nearby foot, engine or delivery. The shell sets the listening distance and stereo position.</summary>
  public Action<string, double, double, double, double>? onMove;
  void Unload(State st, double x, double y, double z) {
    Rgb c = new(.4, .85, 1);
    onMove?.Invoke("ore", x, z, .45, 1);
    for (int i = 0; i < 5; i++) {
      double a = st.yaw + i * Tau / 5;
      pAdd.Add(x, y + .55, z, Cos(a) * .55, .8 + R(), Sin(a) * .55, .36, .12, .02, c, .86, 0, 1.8, STREAK);
    }
  }
  void Travel(Entity e, State st, Model model, double x, double g, double z, double distance, double dt) {
    string? sample = Movement(e.def, model, st, time, dt, g, distance, out Vector3 touch);
    if (sample == null) return;
    double size = Clamp(e.r, .35, 1.8), pitch = 1.12 - size * .26;
    double gain = (.28 + size * .24) * (1 - Moves.Ss(zoom, 14, 44));
    if (model.rig.feet.Length == 0) {
      onMove?.Invoke(sample, x, z, gain * .78, pitch);
      return;
    }
    onMove?.Invoke(sample, touch.X, touch.Z, gain, pitch);
    if (zoom > 30 && size < .7) return;
    double r = .11 + size * .18;
    pSmoke.Add(touch.X, touch.Y + .035, touch.Z, -Cos(st.yaw) * .46, .22, -Sin(st.yaw) * .46,
      .27 + r * .34, r * .55, r * 2.1, .34, .27, .19, .29);
  }
  // Read the pose before another unit uses this rig. The codex follows the same contacts on its turntable.
  internal static string? Movement(Def def, Model model, State st, double now, double dt, double g, double distance, out Vector3 touch) {
    bool start = now - st.lastMove > dt + .001;
    st.lastMove = now;
    touch = default;
    if (model.rig.feet.Length == 0) {
      if (def.air && model.rig.Find("wL") is Joint wing) {
        double was = st.roll;
        st.roll = wing.rx;
        return !start && was > 0 && wing.rx <= 0 ? "wing" : null;
      }
      if (start) st.roll = 0;
      st.roll -= distance;
      if (st.roll > 0) return null;
      bool jet = def.air || def.id == "e_tank";
      st.roll = jet ? Max(2.4, def.sp * 1.3) : .93;
      return jet ? "thrust" : def.F == 'm' ? "paw" : "tracks";
    }
    // Test the same soles that place the body. Several sample points can belong to a single foot.
    ulong mask = 0;
    double low = double.MaxValue;
    foreach (var (joint, px, py, pz) in model.rig.feet) {
      ulong bit = 1UL << joint;
      bool down = (st.planted & bit) != 0;
      Vector3 point = model.rig.mats[joint].At(px, py, pz);
      // The flattest walkers lift a foot by .08, so it has to count as raised below that.
      if (point.Y - g > (down ? .06 : .04) * model.Size) continue;
      mask |= bit;
      if (down || point.Y >= low) continue;
      low = point.Y;
      touch = point;
    }
    bool landed = (mask & ~st.planted) != 0;
    st.planted = mask;
    if (start || !landed || now < st.stepAt) return null;
    st.stepAt = now + .115;
    return def.id switch {
      "s_catch" or "s_beast" => "paw",
      "s_walk" or "e_exo" or "e_inq" => "strut",
      _ => def.F switch { 'm' => "paw", 'r' => "strut", 'e' => "suit", _ => "boot" },
    };
  }
  // The Inquisitor: what locks into place throws sparks, and the drives in its calves carry it up and brake it on the way down
  static readonly (double at, string joint)[] locks = [(.33, "hip"), (.45, "legR"), (.52, "legL"), (.65, "torso"), (.75, "armR"), (.81, "armL"), (.86, "head")];
  /// <summary>Seconds from one shape to the other, a little less than `morph` in the rules.</summary>
  const double Changing = 1.6;
  // The same on the way from walker to aircraft: when which joint snaps into place, see anim in src/models/inquisitor.js
  static readonly (double at, string[] joints)[] snaps = [
    (.3, ["plL", "plR"]), (.34, ["padL", "padR"]), (.46, ["hndL", "hndR"]), (.52, ["ftL", "ftR"]), (.62, ["wingL", "wingR"]), (.66, ["shinL", "shinR"]), (.69, ["nose"]), (.77, ["wtL", "wtR"]),
    (.82, ["tip", "mgL", "mgR"]), (.9, ["rkL", "rkR"]), (.94, ["can"]),
  ];
  void Transform(Entity e, State st, Batch b, Mat[] mats, double g, Pose u, double dt) {
    if (dt == 0 || !Lit(e.x, e.y)) return;
    Rig R0 = b.M.rig;
    Vector3 At(string joint, double x = 0, double y = 0, double z = 0) => mats[R0.IndexOf(joint)].At(x, y, z);
    double built = 1 - u.kit;
    if (built < 1) {
      foreach (var (at, joint) in locks) {
        Vector3 p = At(joint);
        if (st.built < at && built >= at) {
          for (int i = 0; i < 3; i++) Weld(p.X, p.Y, p.Z);
          Spark(p.X, p.Y, p.Z, 12, new Rgb(1, .75, .4), 4, .08);
          Flash(p.X, p.Y, p.Z, .8, BLUE, .12);
          onWork?.Invoke(joint is "torso" or "hip" ? "siege" : "clang", p.X, p.Z);
        } else if (built > at - .13 && built < at && joint != "head") { // carried by small jets
          Beam(p.X, p.Y - .1, p.Z, p.X, Max(g, p.Y - .9 - R() * .3), p.Z, .08, new(.45, .75, 1), .03, 1.4, RAY);
          if (R() < .3) Glow(p.X, p.Z, 1.8, BLUE, .3, .04);
        }
      }
    }
    st.built = built;
    bool air = e.def.air, turning = st.sg > 0 && st.sg < 1;
    if (st.changed != st.sg) {
      double from = Min(st.changed, st.sg), to = Max(st.changed, st.sg);
      bool Passed(double at) => from < at && to >= at;
      foreach (var (at, joints) in snaps) if (Passed(at)) {
        foreach (string joint in joints) {
          Vector3 p = At(joint);
          Weld(p.X, p.Y, p.Z);
          Spark(p.X, p.Y, p.Z, 6, new Rgb(1, .75, .4), 3.4, .07);
          Flash(p.X, p.Y, p.Z, .55, BLUE, .09);
          pSmoke.Add(p.X, p.Y, p.Z, (R() - .5) * 1.4, .5, (R() - .5) * 1.4, .5, .08, .5, .75, .8, .86, .3, 0, 1.6); // compressed air
        }
        onWork?.Invoke(joints[0] is "nose" or "wingL" or "plL" ? "siege" : "clang", e.x, e.y);
      }
      if (air && Passed(.14)) { // off the ground
        Shock(e.x, g + .3, e.y, 3.2, .5, .6);
        Dust(e.x, g, e.y, 1.6);
        Wave(e.x, g, e.y, 2.6, BLUE, .4, .8);
        Glow(e.x, e.y, 5, BLUE, .9, .3);
      }
      if (air && Passed(.995)) foreach (string leg in legs) { // and away: both drives light up at once
        Vector3 p = At(leg, -.24, -.5, 0), d = (At(leg, -.24, -1.5, 0) - p).Normalized();
        Flash(p.X, p.Y, p.Z, 2, BLUE, .14);
        pAdd.Add(p.X, p.Y, p.Z, d.X, d.Y, d.Z, .3, .4, 2.6, .5, .78, 1, .9, 0, 0, RING);
        for (int i = 0; i < 9; i++) pAdd.Add(p.X, p.Y, p.Z, d.X * (4 + R() * 7) + R() - .5, d.Y * 5 + R() - .5, d.Z * (4 + R() * 7) + R() - .5, .4, .14, .03, .5, .8, 1, 1, 0, .8, STREAK);
      }
      // current runs over the open joints
      if (turning && R() < dt * 22) {
        string[] l = snaps[(int)(R() * snaps.Length)].joints;
        Vector3 p = At(l[0]), q = At("torso");
        Bolt(p.X, p.Y, p.Z, q.X, q.Y + .5, q.Z, new Rgb(.45, .75, 1), .1, 1, .09);
      }
      st.changed = st.sg;
    }
    double push = air ? turning ? st.sg < .1 ? .3 : 1.9 : .45 + st.mv * .75 : turning && st.hy > 0 ? 1.5 : 0;
    if (push <= 0) return;
    foreach (string leg in legs) {
      Vector3 a = At(leg, -.24, -.44, 0), d = (At(leg, -.24, -1.44, 0) - a).Normalized(), c = a + d * (float)(push * (.9 + R() * .35));
      Beam(a.X, a.Y, a.Z, c.X, c.Y, c.Z, .13, new(.4, .72, 1), .03, 1.5, RAY);
      pAdd.Add(a.X, a.Y, a.Z, 0, 0, 0, .04, .34 * push + .1, .2, .6, .85, 1, .8);
      if (push < 1 || R() > dt * 26) continue;
      pSmoke.Add(c.X, Max(g + .1, c.Y), c.Z, d.X * 2 + (R() - .5) * 1.6, .3, d.Z * 2 + (R() - .5) * 1.6, .8 + R() * .4, .25, 1.1, .5, .5, .52, .32, 0, 1.4);
    }
    if (!air || turning) Glow(e.x, e.y, 2.4, new(.4, .7, 1), .4, .04);
  }
  static readonly string[] legs = ["shinL", "shinR"];
  // A welding spot: a blue-white point that throws sparks
  void Weld(double x, double y, double z, Rgb? c = null) {
    Rgb c0 = c ?? new Rgb(.7, .85, 1);
    pAdd.Add(x, y, z, 0, 0, 0, .06, .35 + R() * .3, .3, c0, 1, 0, 0, STAR);
    Spark(x, y, z, 2, new Rgb(1, .75, .4), 2, .07);
    if (R() < .4) Glow(x, z, 1.6, c0, .4, .06);
  }
  // Fires, sparks, steam and light that belong to a building. on: how awake it is
  void Signs(Model M, Mat[] mats, State st, double dt, double on = 1) {
    double wk = st.wk, T = time;
    bool Now(double n) => R() < dt * n;
    foreach (Sign s in M.signs) {
      Mat m = mats[M.rig.IndexOf(s.part)];
      Vector3 p = m.At(s.x, s.y, s.z);
      double x = p.X, y = p.Y, z = p.Z, a = s.a;
      Rgb c = s.color is { } q ? new(q[0], q[1], q[2]) : new(1, 1, 1);
      switch (s.kind) {
        case "pool": Glow(x, z, a, c, s.last * on * (.88 + .12 * Sin(T * 7 + st.seed * 9) * Sin(T * 3.1)), .001); break;
        case "fire":
        case "forge":
          if (Now(s.kind == "fire" || wk > .3 ? 17 : 1)) Lick(x + (R() - .5) * a * .3, y - .1, z + (R() - .5) * a * .3, a);
          break;
        case "weld":
          if (wk > .5 && Sin(T * 2.3 + s.x * 9 + s.z * 5) > -.2 && Now(22)) Weld(x, y, z);
          break;
        case "arc": {
          if (!Now(s.last * (on > .99 ? 1 : on * 1.3 - .2))) break;
          Vector3 e = mats[M.rig.IndexOf(s.to!)].At(s.b, s.c, s.d);
          Bolt(x, y, z, e.X, e.Y, e.Z, c, .16, 1.5, .1);
          Flash(e.X, e.Y, e.Z, .3, c, .05);
          break;
        }
        case "steam": // in puffs, like something that breathes out
          if (Sin(T * 1.1 + s.x * 7 + st.seed * 20) > 1.02 - wk * .7 && Now(12))
            pSmoke.Add(x, y, z, (R() - .5) * .5, 1.2, (R() - .5) * .5, 1.2 + R() * .6, a * .6, a * 4, .5, .48, .46, .32);
          break;
        case "mist":
          if (Now(2.2 + wk * 2)) pSmoke.Add(x + (R() - .5) * a, y, z + (R() - .5) * a, .15, .55, 0, 2.4, a * .7, a * 2.4, c, .26);
          break;
        case "spores":
          if (Now(5)) pAdd.Add(x + (R() - .5) * a, y, z + (R() - .5) * a, (R() - .5) * .7, .5 + R() * .4, (R() - .5) * .7, 2.2, .1, .05, .6, 1, .25, .9);
          break;
        case "motes":
          if (Now(19 * on)) pAdd.Add(x + (R() - .5) * a * 2, y, z + (R() - .5) * a * 2, 0, 1 + R(), 0, 1.3, .05, .02, c, .9, 0, .8, STREAK);
          break;
        case "embers":
          if (Now(20 * on)) pAdd.Add(x + (R() - .5) * a * 2, y, z + (R() - .5) * a * 2, (R() - .5) * .8, 1.4 + R(), (R() - .5) * .8, 1.2, .05, .02, 1, .5, .15, 1, 0, .8, STREAK);
          break;
        case "drip":
          if (Now(1.6 + wk * 2)) pSmoke.Add(x, y, z, 0, -.2, 0, .7, .1, .07, .45, .9, .1, 1, 7, .4, GOO);
          break;
        case "bubble":
          if (Now(3)) pSmoke.Add(x + (R() - .5) * a * 1.4, y, z + (R() - .5) * a * 1.4, 0, .15, 0, .6, .03, .1 + R() * .1, .5, .95, .12, 1, 0, 0, GOO);
          break;
        case "jet": {
          double k = s.b > 0 ? m.Size > .3 ? wk : 0 : .3 + .2 * Sin(T * 2);
          if (k > .1) pAdd.Add(x, y, z, 0, 0, 0, .05, a * (2 + R()) * (.6 + k), a, .35, .7, 1, k);
          break;
        }
        case "cone": { // a searchlight: where it points is where it shines
          Vector3 w = (m.At(s.x + 1, s.y, s.z) - p).Normalized();
          double l = Min(a, (y - GroundY(x, z)) / Max(.2, -w.Y)), ex = x + w.X * l, ez = z + w.Z * l, ey = GroundY(ex, ez);
          Beam(x, y, z, ex, ey + .05, ez, .5 + l * .17, c, .02, .75, CONE);
          lamps.Add((p, w, l, .5 + l * .17, c));
          pAdd.Add(x, y, z, 0, 0, 0, .03, .9, .9, c, .8, 0, 0, STAR, 0, 0);
          Glow(ex, ez, .9 + l * .2, c, .42, .001);
          Glow(ex, ez, 1.7 + l * .34, c, .2, .03, 1.2);
          break;
        }
      }
    }
  }
  // A building that has taken damage: first smoke, then fire, or whatever its makers bleed
  void Wounds(Entity e, State st, Batch b, double x, double g, double z, double dt) {
    double k = 1 - e.hp / e.hpMax;
    char f = e.def.F;
    double n = 1 + Floor(k * 3.6);
    double H = b.M.h;
    for (int i = 0; i < n; i++) {
      double a = st.seed * 40 + i * 2.4;
      double r = e.r * (.3 + i * .37 % .5);
      double X = x + Cos(a) * r;
      double Z = z + Sin(a) * r;
      double Y = g + H * (.25 + i * .29 % .4);
      if (f == 'm') {
        if (R() < dt * 5) {
          pSmoke.Add(X, Y, Z, (R() - .5) * 1.4, .6, (R() - .5) * 1.4, .7, .13, .07, .45, .75, .12, 1, 9, .4, GOO);
        }
        if (R() < dt * 4) Petals(X, Y, Z, 1, 1.4, .3);
        if (R() < dt * 1.5) pSmoke.Add(X, Y, Z, .2, .8, 0, 1.6, .3, 1.2, .16, .2, .07, .35);
        continue;
      }
      if (R() < dt * 5) pSmoke.Add(X, Y + .4, Z, .3, 1.5, 0, 2.2, .35, 1.7, .07, .063, .06, .55);
      if (k > .5 && R() < dt * 14) Lick(X + (R() - .5) * .3, Y, Z + (R() - .5) * .3, .45 + k * .4, f == 'e' ? new Rgb(.3, .6, 1) : null);
      if (f != 's' && R() < dt * 1.2) Crackle(X, Y, Z, .45, 1, f == 'e' ? new Rgb(.5, .8, 1) : new Rgb(1, .3, .15), .16);
    }
    if (k > .5) {
      Glow(x, z, e.r * 2.2, f == 'm' ? new Rgb(.4, .8, .12) : f == 'e' ? new Rgb(.35, .65, 1) : new Rgb(1, .4, .1), .3 + .12 * Sin(time * 11 + st.seed * 9),
        .001);
    }
  }
  // Smoke, damage, and the signs of everything that acts on a unit
  void Ambience(Entity e, State st, Batch b, Mat[] mats, double x, double g, double z, double sc, double dt, double jet, double busy, double V) {
    Sim s = sim;
    double y = st.y ?? g;
    double T = time;
    Rgb C = Fx.Of(e.def.F);
    if (!Lit(x, z)) {
      st.jet = null;
      return;
    }
    if (jet > 0) Flamer(b, mats, st, dt);
    // mutants leave something behind wherever they go
    if (e.def.F == 'm' && e.Unit && !e.def.worker && R() < dt * (.5 + st.mv * 1.6 + 2.2 * (1 - e.hp / e.hpMax))) {
      pSmoke.Add(x + (R() - .5) * e.r, y + b.M.h * (.3 + R() * .3), z + (R() - .5) * e.r, 0, -.3, 0, .55, .05 + e.r * .03, .03, .3, .02, .03,
        .95, 9, .2, GOO);
    }
    // on its own lawn it gets well again: light rises out of the grass into the wounds
    if (e.def.F == 'm' && e.Unit && e.hp < e.hpMax && !e.def.air && s.creep[s.Ci(e.x, e.y)] != 0 && R() < dt * (4 + e.r * 7)) {
      double a = R() * 6.28, r = e.r * (.5 + R() * .7);
      pAdd.Add(x + Cos(a) * r, g + .05, z + Sin(a) * r, -Cos(a) * .3, 1 + R() * .6, -Sin(a) * .3, 1, .13, .04, .5, 1, .3, 1);
    }
    Suffer(e, st, x, z, b.M.h * e.scale, dt);
    if (e.rayAt > s.tick - 3 && b.M.lens is { } lens) { // out of the lens of the posed model
      Vector3 p = mats[b.M.rig.IndexOf(lens.part)].At(lens.x, lens.y, lens.z);
      Torch(st, p.X, p.Y, p.Z, e.rx, e.ry, dt);
    } else st.rayX = double.NaN;
    if (st.burn > T && R() < dt * 26) {
      double a = R() * 6.28;
      double r = R() * e.r * .8;
      Lick(x + Cos(a) * r, y + R() * b.M.h * .7, z + Sin(a) * r, .7);
    }
    Model M = b.M;
    if (M.smoke.Length > 0 && e.prog >= 1 && (st.smoke += dt * (e.Building ? (IsShop(e.def) ? .25 + st.wk * 11 : 1.8) : 3 + st.mv * 6 + Max(0, st.pi) * 30 + (e.stim > s.tick ? 14 : 0))) > 1) {
      st.smoke = 0;
      double[] q = M.smoke[(int)(R() * M.smoke.Length)];
      double c = Cos(st.yaw);
      double n = Sin(st.yaw);
      double X = q[0] * sc;
      double Z = q[2] * sc;
      double k = e.Building ? .15 + st.wk * .03 : .18;
      bool hb = e.Building;
      pSmoke.Add(x + X * c - Z * n, y + q[1] * sc, z + X * n + Z * c, .35, hb ? 1.3 : 1.1, .1, hb ? 3.2 : 1.1, q[3] * 1.3, q[3] * (hb ? 6.5 : 4),
        k, k * .9, k * .85, hb ? .4 : .5);
    }
    if (e.Building && e.prog >= 1) {
      if (V > .5) Signs(M, mats, st, dt, IsShop(e.def) ? .22 + .78 * st.wk : 1);
      if (e.hp < e.hpMax * .66) Wounds(e, st, b, x, g, z, dt);
    }
    if (e.rot > s.tick - 12 && R() < dt * 9) {
      double a = R() * 6.28;
      double r = e.r * 1.05;
      pAdd.Add(x + Cos(a) * r, g + .2, z + Sin(a) * r, -Cos(a) * .4, .9, -Sin(a) * .4, 1, .2, .05, .5, 1, .2, .9);
    }
    if (V < .9 && e.def.F == 'r' && R() < dt * 1.6) Crackle(x, y + b.M.h * .5, z, .2 + e.r * .6, 1, new Rgb(1, .3, .15), .14);
    if (e.def.eat && e.ate > s.tick - 12 && R() < dt * 30) {
      double a = st.yaw + R() - .5;
      double r = e.r * .9;
      pSmoke.Add(x + Cos(a) * r, g + .3, z + Sin(a) * r, (R() - .5) * 2 - Cos(a), 2 + R() * 2, (R() - .5) * 2 - Sin(a), .6, .14, .1, .2, .24, .09,
        1, 8, .3);
    }
    if (e.blind > s.tick && R() < dt * 9) {
      pSmoke.Add(x + (R() - .5) * e.r, y + b.M.h * .75, z + (R() - .5) * e.r, 0, .15, 0, .9, .35, .8, .42, .4, .26, .5);
    }
    if (e.brace > s.tick) PutDome(x, y - .1, z, e.r * 1.5, Max(b.M.h * 1.05, e.r * 1.3), C, .55 + .15 * Sin(T * 9 + st.seed * 9) + st.fl * 2);
    // the links of the swarm
    if (e.def.F == 'r' && e.Unit && V > .7 && e.id % 4 == (s.tick >> 3) % 4 && R() < dt * 9) {
      if (s.Near(e.x, e.y, 3.4, o => o.Unit && o.def.F == 'r' && o.pl == e.pl && o != e) is [Entity o, ..]) {
        var q = PosOf(o);
        Beam(x, y + b.M.h * .7, z, q.x, q.y + Model.Get(o.def.id).h * .7, q.z, .03, new Rgb(1, .05, .02), .3, .5, FLOW);
      }
    }
    if (e.def.aura != 0) {
      double r = e.def.aura * (1 + Sin(T * 2 + st.seed * 6) * .012);
      PutDome(x, g, z, r, r * .72, new Rgb(.2, .55, 1), .6 + st.fl * 2);
    }
    if (e.lift != 0) {
      Beam(x, g, z, x, g + 12, z, .25 + e.r * .4, new Rgb(.2, .5, 1), .05, .4, FLOW);
      if (R() < dt * 50) {
        double a = R() * 6.28;
        pAdd.Add(x + Cos(a) * e.r, g + .1, z + Sin(a) * e.r, 0, 6, 0, .8, .06, .03, .5, .8, 1, 1, 0, .8, STREAK);
      }
    }
    if (e.stun > s.tick) {
      if (R() < dt * 12) Crackle(x, y + b.M.h * .5, z, .2 + e.r * .8, 1, new Rgb(.45, .75, 1), .16);
      if (R() < dt * 8) Spark(x + (R() - .5) * e.r, y + b.M.h * R(), z + (R() - .5) * e.r, 3, new Rgb(.5, .8, 1), 1.6, .09);
    }
    if (e.dash > s.tick) pSmoke.Add(x, g + .2, z, 0, .4, 0, .8, .8, 2, .3, .25, .2, .4);
    // heavy things raise dust behind them
    if (e.Unit && !e.def.air && e.r > .55 && st.mv > .5 && R() < dt * 7 * e.r * (1 + Abs(st.pi) * 3)) {
      double c = Cos(st.yaw);
      double n = Sin(st.yaw);
      double w = (R() < .5 ? -1 : 1) * e.r * .6;
      pSmoke.Add(x - c * e.r * .8 - n * w, g + .12, z - n * e.r * .8 + c * w, -c * .6 + (R() - .5) * .5, .35, -n * .6 + (R() - .5) * .5,
        1 + R() * .6, e.r * .25, e.r * (.9 + R() * .5), .27, .21, .165, .28);
    }
    if (e.snare > s.tick && R() < dt * 9) pAdd.Add(x + R() - .5, y + .2, z + R() - .5, 0, .3, 0, .4, .22, .05, 1, .7, .3, 1);
    if (e.slow > s.tick && R() < dt * 5) pSmoke.Add(x, y + .5, z, 0, .4, 0, .8, .3, .7, .3, .6, .1, .4);
    if (e.Unit && e.def.id == "s_worker" && busy > 0 && R() < dt * 14 && e.q.Count > 0 && e.q[0].t is Do.Repair or Do.Salvage) {
      double q = e.r + .5;
      Weld(x + Cos(st.yaw) * q, y + .5, z + Sin(st.yaw) * q, new Rgb(1, .75, .4));
    }
    if (e.Unit && (e.load != 0 || st.ld > 0)) Freight(e, st, b, mats, dt);
  }
  // Where the workers have their load: part of the body, place on it, size
  static readonly Dictionary<string, (string part, double x, double y, double z, double k)> burden = new() {
    ["s_worker"] = ("torso", .36, .13, 0, 1.25), ["e_worker"] = ("torso", .36, .14, 0, 1.2), ["r_worker"] = ("body", -.02, .42, 0, 1.2), ["m_worker"] = ("body", -.1, .36, 0, 1.25),
  };
  // What a worker carries: in both arms, or on its back
  void Freight(Entity e, State st, Batch b, Mat[] mats, double dt) {
    if (!burden.TryGetValue(e.def.id, out var w)) return;
    double q = w.k * st.ld * (e.load != 0 ? 1 + .25 * Max(0, Sin(st.ld * 3.14)) : 1);
    if (q < .02) return;
    Batch L = Get("load_ore");
    Mat[] m = L.M.rig.mats;
    m[0] = mats[b.M.rig.IndexOf(w.part)] * new Mat { a = (float)q, e = (float)q, i = (float)q, x = (float)w.x, y = (float)w.y, z = (float)w.z };
    Put(L, m, TeamCol(e.pl), 999, .05);
    if (R() >= dt * 7) return;
    pAdd.Add(m[0].x, m[0].y + .1, m[0].z, (R() - .5) * .3, .4, (R() - .5) * .3, .5, .09, .03, new Rgb(.4, .85, 1), 1, 0, 0, STAR);
  }
}
