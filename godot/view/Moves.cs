using System;

namespace Cinderfront;

/// <summary>What the animations are made of, and the few that are written by hand. The others are in Anims.g.cs.</summary>
public static class Moves {
  static double Sin(double x) => Math.Sin(x);
  static double Cos(double x) => Math.Cos(x);
  public static double Max0(double v) => Math.Max(0, v);
  public static double Or(double a, double b) => a != 0 ? a : b;
  public static double Ss(double v, double a, double b) { v = Math.Clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  /// <summary>Reach the actual rest pose, including animations that check for zero movement or work.</summary>
  public static double Blend(double from, double to, double rate) {
    if (from == to || rate <= 0) return from;
    double left = (from - to) * Math.Exp(-rate);
    return Math.Abs(left) < .008 ? to : to + left;
  }
  /// <summary>Fast recoil with a soft stop at the end of the return stroke.</summary>
  public static double Kick(double a, double len = .25) {
    if (a >= len) return 0;
    double x = 1 - Max0(a) / len;
    return x * x * (2 - x);
  }
  /// <summary>There and back within len seconds.</summary>
  public static double Swing(double a, double len) => a < len ? Sin(a / len * Math.PI) : 0;
  // Living things never move evenly: noise, sudden twitches, weight that swings after every turn, legs that shift while standing
  public static double Nz(double t, double k) => (Sin(t * 1.31 + k) + Sin(t * 2.13 + k * 1.7) + Sin(t * .71 + k * 2.9)) / 3;
  public static double Hash(double n) { double v = Sin(n * 91.7) * 4375.5; return (v - Math.Floor(v)) * 2 - 1; }
  /// <summary>Somebody who is only looked at, in the codex or as a portrait, moves softly: nothing twitches.</summary>
  public static bool calm;
  public static double Twitch(double t, double k, double len = 1.6) {
    if (calm) return (Sin(t * .9 / len + k * 2.1) + Sin(t * 1.7 / len + k * 5.3)) * .3;
    double q = t / len + k * 7.3, i = Math.Floor(q), f = Math.Min(1, (q - i) * 7), e = f * f * (3 - 2 * f);
    return Hash(i + k * 13 - 1) * (1 - e) + Hash(i + k * 13) * e;
  }
  /// <summary>Heartbeat.</summary>
  public static double Lub(double t, double k = 0) => Math.Pow(Max0(Sin(t * 3.4 - k)), 7) + .6 * Math.Pow(Max0(Sin(t * 3.4 - k - 1.05)), 7);

  /// <summary>How far the hips have to come down so that the lower foot touches the ground.</summary>
  public static double Stand(Rig P) {
    double low = 9;
    foreach (string s in Sides) {
      double a = P["leg" + s].rz, b = a + P["shin" + s].rz;
      foreach (double x in Soles) low = Math.Min(low, -.25 * Cos(a) + x * Sin(b) - .287 * Cos(b));
    }
    return -.537 - low;
  }
  static readonly string[] Sides = ["L", "R"], Arms = ["armL", "armR"], Legs = ["fl", "fr", "hl", "hr"], Limbs = ["armL", "armR", "arm3", "arm4", "fl", "fr", "wL2", "wR2"];
  static readonly double[] Soles = [-.06, .14];
  /// <summary>Whoever waits puts the weight on one leg, and after a while on the other.</summary>
  public static void Shift(Rig P, Pose u, double k) {
    double q = Max0(Math.Min(1, Sin(u.t * .33) * 3)), r = Max0(Math.Min(1, -Sin(u.t * .33) * 3));
    P["hip"].z = (q - r) * .018 * k;
    P["hip"].rx = (r - q) * .035;
    P["torso"].rx = (q - r) * .04;
    P["legL"].rz = q * .1;
    P["shinL"].rz = -q * .2;
    P["legR"].rz = r * .1;
    P["shinR"].rz = -r * .2;
  }
  /// <summary>Something heavy in both arms: they stop swinging, and the back leans against the weight.</summary>
  public static void Hug(Rig P, Pose u) {
    double k = u.carry;
    P["armL"].rz += (.16 - P["armL"].rz) * k;
    P["armR"].rz += (.16 - P["armR"].rz) * k;
    P["torso"].rz += .1 * k;
  }
  /// <summary>How people run: hip and knee over one stride, as sums of four waves. Explained in src/models/kit.js.</summary>
  static readonly double[] Hip = [0, .342, -.554, -.066, .057, -.044, .02, -.035, -.015], Knee = [.978, -.626, -.513, .019, .246, -.106, .079, -.038, -.019];
  static double Waves(double[] l, double q) {
    double r = l[0];
    for (int i = 1; i < 5; i++) r += l[i * 2 - 1] * Cos(q * i) + l[i * 2] * Sin(q * i);
    return r;
  }
  public static void Sprint(Rig P, double w, double m, double k, double far) {
    double lead = Cos(w + 1.02), on = Cos(w - .94), hop = Sin(w * 2);
    for (int i = 0; i < 2; i++) {
      double q = w + i * 3.1416;
      P[Thighs[i]].rz = (.24 + Waves(Hip, q) * far) * m;
      P[Shins[i]].rz = -Math.Max(.08, Waves(Knee, q)) * m;
    }
    Joint H = P["hip"], T = P["torso"], N = P["head"], L = P["armL"], R = P["armR"];
    H.y = (.04 - .022 * hop) * k * m;
    H.z = -on * .012 * k * m;
    H.rx = on * .07 * m;
    H.ry = -lead * .17 * m;
    T.rx = -on * .1 * m;
    T.ry = lead * .4 * m;
    T.rz = (-.27 + hop * .035) * m;
    N.ry = -lead * .2 * m;
    N.rz = (.2 - hop * .03) * m;
    L.rz = (.15 - lead * .75) * m;
    R.rz = (.15 + lead * .75) * m;
    L.y = R.y = hop * .014 * k * m;
  }
  static readonly string[] Thighs = ["legL", "legR"], Shins = ["shinL", "shinR"];
  /// <summary>What waits h deep below the deck of an Elite house comes up out of it.</summary>
  public static void Rise(Joint p, double k, double h) {
    p.y -= h * (1 - k);
    if (k <= 0) p.s = .001;
  }
  /// <summary>The leaves of the deck lie down first, then the lid goes away. A house that flies lifts them a little.</summary>
  public static void Fan(Rig P, Pose u, double n, double a0) {
    double o = u.unfold;
    for (int i = 0; i < n; i++) {
      Joint p = P["leaf" + i];
      p.ry = -a0 - i * 6.283 / n;
      p.rz = (1 - Ss(o, i * .01, .13 + i * .01)) * 1.46 + u.fly * .55;
    }
    P["lid"].y = -Ss(o, .08, .2) * .9;
    if (o > .2) P["lid"].s = .001;
  }
  const double Turn = .7;
  /// <summary>Two hands on a weapon: the left shoulder points forward, the eyes stay on the target. Lowered after a while without one.</summary>
  public static void Ready(Rig P, Pose u, double back = .1, double lift = .12, double low = .38, double rest = 1.3) {
    double f = Kick(u.a, .2), q = Ss(u.a, rest, rest + .48) * (1 - u.mv * .75);
    double r = u.mv * Ss(u.a, .5, 1.05), turn = Turn * (1 - r * .8);
    Joint T = P["torso"], H = P["head"];
    T.ry = T.ry * (.4 + r * .45) - turn;
    H.ry = H.ry * (.3 + q) + turn;
    H.rz -= (1 - q) * .07 * (1 - u.mv);
    H.rx = (1 - q) * .1;
    foreach (string s in Arms) {
      Joint A = P[s];
      A.rz = A.rz * .12 + f * lift - q * low - r * .2;
      A.x = -f * back * Cos(Turn);
      A.z = f * back * Sin(Turn);
    }
    T.rz += f * .05 - (1 - q) * .05;
  }
  // ---- a rifle as long as its owner, see marksman in src/models/kit.js ----
  readonly record struct Arm(Godot.Vector3 s, Godot.Vector3 e, Godot.Vector3 w, Godot.Vector3 o);
  static readonly Arm MarkL = new(new(0, .3835f, -.2419f), new(.11f, -.17f, .03f), new(.2f, .05f, .14f), new(-.1f, -1, -.25f)),
    MarkR = new(new(0, .3835f, .2419f), new(-.05f, -.2f, .05f), new(.12f, .055f, -.09f), new(-.5f, -.8f, .6f));
  /// <summary>The turn that brings a to A, and the plane of a and n to that of A and N.</summary>
  static Godot.Basis Turned(Godot.Vector3 a, Godot.Vector3 n, Godot.Vector3 A, Godot.Vector3 N) {
    (a, n, A, N) = (a.Normalized(), n.Normalized(), A.Normalized(), N.Normalized());
    return new Godot.Basis(A, N, A.Cross(N)) * new Godot.Basis(a, n, a.Cross(n)).Transposed();
  }
  static void Bend(Joint p, in Godot.Basis m) {
    p.rx = Math.Asin(Math.Clamp(-m[2][1], -1, 1));
    p.ry = Math.Atan2(m[2][0], m[2][2]);
    p.rz = Math.Atan2(m[0][1], m[1][1]);
  }
  /// <summary>Shoulder and elbow so that the hand is at h, seen from the chest.</summary>
  static void Grip(Joint up, Joint fore, in Arm q, Godot.Vector3 h) {
    float a = q.e.Length(), b = q.w.Length();
    Godot.Vector3 t = h - q.s, u = t.Normalized();
    float L = Math.Min(t.Length(), (a + b) * .995f), d = (a * a - b * b + L * L) / (2 * L), r = MathF.Sqrt(Math.Max(0, a * a - d * d));
    Godot.Vector3 o = (q.o - u * q.o.Dot(u)).Normalized(), E = u * d + o * r, F = u * L - E, n = q.e.Cross(q.w), N = E.Cross(F);
    Godot.Basis U = Turned(q.e, n, E, N);
    Bend(up, U);
    Bend(fore, U.Transposed() * Turned(q.w, n, F, N));
  }
  /// <summary>Kneeling behind the rifle, across the chest on the run, or lowered. Both hands stay on it.</summary>
  public static void Marksman(Rig P, Pose u) {
    double run = Math.Min(1, u.mv * 1.4), aim = Math.Max(Ss(u.engaged, 0, 1), u.a < 2.6 && u.engaged > .9 ? 1 : 0) * (1 - run), low = (1 - aim) * (1 - run), f = Kick(u.a, .32);
    const double turn = .85;
    Joint G = P["gun"], lL = P["legL"], lR = P["legR"], sL = P["shinL"], sR = P["shinR"], H = P["hip"], T = P["torso"], N = P["head"];
    lL.rz += (1.58 - lL.rz) * aim;
    sL.rz += (-1.56 - sL.rz) * aim;
    lR.rz += (-.14 - lR.rz) * aim;
    sR.rz += (-1.92 - sR.rz) * aim;
    lL.ry = .12 * aim;
    lR.ry = -.5 * aim;
    H.x = -f * .05 * aim;
    H.z *= 1 - aim;
    H.rx *= 1 - aim;
    T.rx *= 1 - aim;
    T.ry = T.ry * (.25 * run) - turn * (1 - run);
    T.rz = T.rz * (1 - aim) + aim * (-.13 + f * .09);
    N.ry = N.ry * (1 - aim) * (.4 + .6 * run) + turn * (1 - run);
    N.rx = .16 * aim;
    N.rz = N.rz * (1 - aim) + aim * (.02 - f * .05);
    G.x = aim * (.1 - f * .11) + run * .15 + low * .1;
    G.y = aim * .115 + run * -.285 + low * -.015 + run * Sin(u.w * 3.6) * .012;
    G.z = aim * (-.03 + f * .08) + run * -.1 + low * -.02;
    G.ry = aim * turn + run * 1.12 + low * turn;
    G.rz = aim * (.13 + f * .05) + run * .72 + low * -.5;
    G.rx = run * -.25;
    Mat g = Mat.Of(G.x, .4435 + G.y, .2619 + G.z, G.rx, G.ry, G.rz, 1);
    Joint L = P["armL"], R = P["armR"];
    L.x = L.y = L.z = R.x = R.y = R.z = 0;
    Grip(R, P["foreR"], MarkR, g.At(.03, -.2, 0));
    Grip(L, P["foreL"], MarkL, g.At(.33 - run * .03, -.195, 0));
  }
  /// <summary>Eyes lead a turn. Shoulders lean in, then come back under the head as the feet catch up.</summary>
  public static void Balance(Pose u, Joint torso, Joint head) {
    double turn = Math.Clamp(u.sway, -1, 1), lean = Math.Clamp(u.pitch, -1, 1);
    double free = (1 - .75 * u.wk) * Ss(u.a, .22, .7);
    torso.rx += turn * .105 * u.mv;
    torso.rz -= lean * .12;
    head.rz += lean * .09;
    head.rx -= turn * .08 * u.mv;
    head.ry -= turn * .26 * free;
    // An occasional glance while waiting. The shoulders follow only part of the way.
    double idle = free * (1 - u.mv) * (1 - u.carry);
    if (idle > .02) {
      double glance = Twitch(u.t, 2.4, 2.7) * idle;
      head.ry += glance * .16;
      torso.ry += glance * .045;
    }
  }
  public static void AimPose(Rig P, Pose u, double back = .08, double lift = .14) => Ready(P, u, back, lift, .4, 1.6);
  /// <summary>Breath, noise and swinging weight. Comes last: adds to whatever the pose already does.</summary>
  public static void Alive(Rig P, Pose u, double breath = 1.9, double k = 1) {
    double sw = u.sway, br = Sin(u.t * breath) + .3 * Sin(u.t * 4.1), calm = 1 - u.mv;
    Joint B = P["body"];
    B.rx += Nz(u.t * .9, 1) * .05 + sw * .22;
    B.ry += Nz(u.t * .6, 4) * .06 * calm - sw * .18;
    B.rz += Nz(u.t * .8, 7) * .03 + u.pitch * .3;
    B.y += br * .012 * k;
    B.s *= 1 + br * .012;
    Joint? neck = P.Find("neck"), head = P.Find("head"), H = head ?? neck, bust = P.Find("bust"), tail = P.Find("tail"), sac = P.Find("sac"), jaw = P.Find("jaw");
    if (H != null) {
      H.ry += Twitch(u.t, 1) * .32 * (1 - u.mv * .6) + sw * .55;
      H.rx += Twitch(u.t, 5, 2.3) * .22;
      H.rz += Nz(u.t * 1.4, 2) * .07 - u.pitch * .4;
    }
    if (neck != null && head != null) { neck.rz += Nz(u.t * 1.1, 3) * .08; neck.rx += Nz(u.t * .9, 6) * .08; }
    if (bust != null) { bust.rx += Nz(u.t * .8, 5) * .1 + sw * .2; bust.ry += Nz(u.t * .7, 8) * .15; }
    if (tail != null) { tail.ry += Nz(u.t * 1.7, 9) * .25 - sw * 1.1; tail.rz += Nz(u.t * 1.2, 11) * .15; }
    if (sac != null && sac != H) sac.s *= 1 + .06 * Sin(u.t * 3.1) + .04 * Sin(u.t * 5.7);
    if (jaw != null) jaw.rz -= Max0(Twitch(u.t, 8, 1.1)) * .2;
  }
  static double Part(double q) => q / 6.28318531 - Math.Floor(q / 6.28318531);
  /// <summary>How a foot walks: for a part of the step, the duty, it stands still while the body passes over it, then it swings forward. 1 in front, -1 behind.</summary>
  public static double Reach(double q, double duty) => Part(q) is var f && f < duty ? 1 - 2 * f / duty : -Cos((f - duty) / (1 - duty) * 3.14159265);
  /// <summary>How far it is lifted meanwhile: 0 on the ground, 1 at its highest.</summary>
  public static double Raise(double q, double duty) => Part(q) is var f && f < duty ? 0 : Sin((f - duty) / (1 - duty) * 3.14159265);
  /// <summary>Four legs: trot, gallop or walk. The duty, and where in the step each leg is.</summary>
  public static void Pace(Rig P, Pose u, string gait, double sp, double amp, double fold = 1.8, double knee = .8) {
    double[] g = gait switch { "trot" => [.5, 0, .5, .5, 0], "gallop" => [.38, 0, .08, .46, .54], _ => [.56, 0, .5, .25, .75] };
    for (int i = 0; i < 4; i++) {
      double q = u.w * sp + g[i + 1] * 6.28318531, m = u.mv, c = (u.t * .17 + i * .27) % 1, step = (1 - m) * (c < .05 ? Sin(c / .05 * Math.PI) : 0);
      P[Legs[i]].rz = (Reach(q, g[0]) * amp + Raise(q, g[0]) * knee) * m + step * .3;
      P[Legs[i] + "d"].rz = -Raise(q, g[0]) * fold * m - step * .5;
    }
  }
  /// <summary>Many small legs on both sides.</summary>
  public static void Gait(Rig P, Pose u, double n, double sp, double amp = .4) {
    for (int i = 0; i < n; i++) for (int s = -1; s < 2; s += 2) {
      double p = u.w * sp + (i + (s > 0 ? 1 : 0)) * Math.PI + i * .4;
      string k = $"l{i}{(s > 0 ? 'r' : 'l')}";
      P[k].ry = Reach(p, .5) * amp * u.mv * s;
      P[k].rx = -Raise(p, .5) * .45 * s * u.mv;
      P[k + "d"].rx = Raise(p, .5) * .3 * s * u.mv + Sin(u.t * 1.3 + i) * .02;
    }
  }
  /// <summary>A flag. The wind does not care whether anybody works.</summary>
  public static void Wave(Rig P, Pose u, double k = 1) {
    double t = u.wind;
    P["fl0"].ry = .5 + Sin(t * .7) * .3;
    for (int i = 0; i < 3; i++) P["fl" + i].ry += Sin(t * 5.2 * k - i * 1.5) * (.16 + i * .12);
    P["fl2"].rx = Sin(t * 3.1) * .1;
  }
  /// <summary>An arm without bones.</summary>
  public static void Writhe(Rig P, string id, double n, double t, double k = 1, double amp = .16) {
    for (int i = 0; i < n; i++) {
      P[id + i].rx = Sin(t * 1.3 * k - i * .85) * amp + Nz(t * k, i) * amp * .5;
      P[id + i].rz = Sin(t * .9 * k - i * .7 + 2) * amp + Nz(t * k * .8, i + 9) * amp * .5;
    }
  }
  /// <summary>A part that a building only has from a certain tier on.</summary>
  public static void Grown(Joint p, double k) {
    k = Math.Clamp(k, 0, 1);
    p.s = k < .02 ? .001 : k + Sin(k * 3.14) * .12;
  }
  /// <summary>Mutants do not move the way animals do: now and then a fit runs through the whole body, and the head turns too far.</summary>
  public static void Fit(Rig P, Pose u, double i, double big) {
    double q = u.t / 2.3 + i * .37, n = Math.Floor(q), f = q - n, fit = !calm && Hash(n * 3.1 + i) > .35 ? Max0(1 - f * 3.4) * big : 0;
    Joint? B = P.Find("torso") ?? P.Find("body"), H = P.Find("head");
    if (fit > 0) {
      double k = Math.Floor(u.t * 24);
      B!.rx += Hash(k) * .13 * fit;
      B.rz += Hash(k + 7) * .1 * fit;
      if (H != null) { H.ry += Hash(k + 3) * .5 * fit; H.rz += Hash(k + 5) * .3 * fit; }
      foreach (string a in Limbs) if (P.Find(a) is Joint j) j.rz += Hash(k + a[^1]) * .25 * fit;
      if (P.Find("jaw") is Joint jaw) jaw.rz -= fit * .5;
    }
    // slowly the head sinks to one side
    if (H != null) H.rx += Max0(Sin(u.t * .43 + i * 1.9) - .3) * .75 * (1 - u.mv * .7) * (calm || Hash(n + 9) > 0 ? 1 : .8) + Nz(u.t, i) * .05;
  }

  // ---------- by hand ----------
  // A cube of eight: one half turns, then the next one
  public static void r_tech(Rig P, Pose u) {
    double q = u.t * (.45 + u.wk * .8), n = Math.Floor(q), f = Math.Min(1, (q - n) * 2.4), e = f * f * (3 - 2 * f);
    int ax = (int)(n % 3);
    P["cube"].y = Sin(u.t * 1.3) * .07;
    P["cube"].ry = u.t * .35;
    P["cube"].rz = .5;
    for (int i = 0; i < 8; i++) {
      bool side = (i >> ax & 1) != 0;
      double a = side ? e * 1.5708 : 0, d = (side ? 1 : -1) * (.03 + Sin(e * 3.14) * .09);
      Joint p = P["c" + i];
      p.s = 1 + Sin(u.t * 2) * .02;
      if (ax == 0) { p.rx = a; p.x = d; } else if (ax == 1) { p.ry = a; p.y = d; } else { p.rz = a; p.z = d; }
    }
    P["r"].ry = -u.t * (.6 + u.wk * 2);
    P["r"].rx = Sin(u.t * .8) * .3;
  }
  public static void r_spire(Rig P, Pose u) {
    double k = u.cg, f = Kick(u.a, .5);
    for (int i = 0; i < 3; i++) P["c" + (i + 1)].s = Math.Max(.001, Math.Max(Math.Min(1, Max0(k * 3.6 - i) * 2), f * (1 + f * .25)));
    P["gem"].y = Sin(u.t * 1.3) * .03;
    P["gem"].ry = u.t * .7 + k * k * 9;
    P["gem"].s = 1 + k * .7 + f * .9;
  }
}
