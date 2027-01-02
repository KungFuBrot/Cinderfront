// Made by tools/anims.cjs from the models of the browser version. Do not edit by hand.
using System;
using System.Collections.Generic;
using static Cinderfront.Moves;

namespace Cinderfront;

public static class Anims {
  /// <summary>How every model moves.</summary>
  public static readonly Dictionary<string, Action<Rig, Pose>> Of = new() {
    ["r_worker"] = r_worker,
    ["r_auto"] = r_auto,
    ["r_thresh"] = r_thresh,
    ["r_weld"] = r_weld,
    ["r_tri"] = r_tri,
    ["r_tetra"] = r_tetra,
    ["r_bomb"] = r_bomb,
    ["r_kit"] = r_kit,
    ["r_missile"] = r_missile,
    ["r_harb"] = r_harb,
    ["r_titan"] = r_titan,
    ["m_worker"] = m_worker,
    ["m_claw"] = m_claw,
    ["m_acid"] = m_acid,
    ["m_burst"] = m_burst,
    ["m_veil"] = m_veil,
    ["m_brute"] = m_brute,
    ["m_spore"] = m_spore,
    ["m_col"] = m_col,
    ["m_vat"] = m_vat,
    ["m_deep"] = m_deep,
    ["m_brood"] = m_brood,
    ["bush0"] = bush0,
    ["bush1"] = bush0,
    ["f_ash0"] = bush0,
    ["f_ash1"] = bush0,
    ["f_ash2"] = bush0,
    ["f_ash3"] = bush0,
    ["f_rot0"] = bush0,
    ["f_rot1"] = bush0,
    ["f_rot2"] = bush0,
    ["f_rot3"] = bush0,
    ["f_aether0"] = bush0,
    ["f_aether1"] = bush0,
    ["f_aether2"] = bush0,
    ["f_aether3"] = bush0,
    ["t_ash0"] = bush0,
    ["t_ash1"] = bush0,
    ["t_rot0"] = bush0,
    ["t_rot1"] = bush0,
    ["t_aether0"] = bush0,
    ["t_aether1"] = bush0,
    ["k_ash0"] = bush0,
    ["k_ash1"] = bush0,
    ["k_ash2"] = bush0,
    ["k_rot0"] = bush0,
    ["k_rot1"] = bush0,
    ["k_rot2"] = bush0,
    ["k_aether0"] = bush0,
    ["k_aether1"] = bush0,
    ["k_aether2"] = bush0,
    ["fx_bloom"] = bush0,
    ["fx_vine"] = fx_vine,
    ["m_lotus"] = m_lotus,
    ["m_drake"] = m_drake,
    ["m_nut"] = m_nut,
    ["m_bird"] = m_bird,
    ["s_worker"] = s_worker,
    ["s_gun"] = s_gun,
    ["s_burn"] = s_burn,
    ["s_catch"] = s_catch,
    ["s_beast"] = s_beast,
    ["s_walk"] = s_walk,
    ["s_tank"] = s_tank,
    ["s_ship"] = s_ship,
    ["s_rocket"] = s_rocket,
    ["s_fort"] = s_fort,
    ["e_worker"] = e_worker,
    ["e_guard"] = e_guard,
    ["e_rail"] = e_rail,
    ["e_aegis"] = e_aegis,
    ["e_tank"] = e_tank,
    ["e_wing"] = e_wing,
    ["e_frig"] = e_frig,
    ["e_dread"] = e_dread,
    ["e_pod"] = e_pod,
    ["e_haul"] = e_haul,
    ["e_exo"] = e_exo,
    ["r_mite"] = r_mite,
    ["e_inq"] = e_inq,
    ["s_hq"] = s_hq,
    ["s_sup"] = s_sup,
    ["s_bunk"] = s_bunk,
    ["s_bar"] = s_bar,
    ["s_tech"] = s_tech,
    ["s_fac"] = s_fac,
    ["s_air"] = s_air,
    ["s_tur"] = s_tur,
    ["s_spit"] = s_spit,
    ["s_jaw"] = s_jaw,
    ["s_mine"] = s_mine,
    ["s_jar"] = s_jar,
    ["s_scaf"] = bush0,
    ["m_hq"] = m_hq,
    ["m_sup"] = m_sup,
    ["m_pit"] = m_pit,
    ["m_aci"] = m_aci,
    ["m_den"] = m_den,
    ["m_nest"] = m_nest,
    ["m_bone"] = m_bone,
    ["m_tur"] = m_tur,
    ["m_pod"] = m_pod,
    ["r_hq"] = r_hq,
    ["r_pow"] = r_pow,
    ["r_line"] = r_line,
    ["r_tech"] = Moves.r_tech,
    ["r_heavy"] = r_heavy,
    ["r_dock"] = r_dock,
    ["r_tur"] = r_tur,
    ["r_spire"] = Moves.r_spire,
    ["r_nuke"] = bush0,
    ["r_silo"] = r_silo,
    ["e_hq"] = e_hq,
    ["e_sup"] = e_sup,
    ["e_bar"] = e_bar,
    ["e_tech"] = e_tech,
    ["e_fac"] = e_fac,
    ["e_port"] = e_port,
    ["e_tur"] = e_tur,
    ["x_ark"] = e_hq_old,
    ["s_yard"] = s_yard,
    ["m_womb"] = m_womb,
    ["r_forge"] = r_forge,
    ["e_dock"] = e_dock,
    ["fx_root"] = fx_root,
    ["m_tree"] = m_tree,
    ["x_seal"] = x_seal,
    ["x_train"] = x_train,
    ["x_relic"] = bush0,
    ["x_mast"] = x_mast,
    ["x_rig"] = x_rig,
    ["ore"] = bush0,
    ["load_ore"] = bush0,
    ["scrap"] = bush0,
    ["meat"] = bush0,
    ["p_ash0"] = bush0,
    ["p_ash1"] = bush0,
    ["p_ash2"] = bush0,
    ["p_ash3"] = bush0,
    ["p_rot0"] = bush0,
    ["p_rot1"] = bush0,
    ["p_rot2"] = bush0,
    ["p_rot3"] = bush0,
    ["p_aether0"] = bush0,
    ["p_aether1"] = bush0,
    ["p_aether2"] = bush0,
    ["p_aether3"] = bush0,
    ["l_ribs"] = bush0,
    ["l_train"] = bush0,
    ["l_mine"] = bush0,
    ["l_statue"] = bush0,
    ["l_tree"] = bush0,
    ["l_shrooms"] = bush0,
    ["l_chapel"] = bush0,
    ["l_orrery"] = bush0,
    ["l_crystal"] = bush0,
    ["l_wreck"] = bush0,
    ["l_stones"] = bush0,
    ["c_ash"] = c_ash,
    ["c_rot"] = c_ash,
    ["c_aether"] = c_ash,
    ["c_vulture"] = c_vulture,
    ["c_crow"] = c_vulture,
    ["c_ray"] = c_ray,
    ["c_scorp"] = c_scorp,
    ["c_beetle"] = c_scorp,
    ["c_crab"] = c_scorp,
    ["e_inq_jet"] = e_inq,
  };
  static void r_worker(Rig P, Pose u) {
    P["body"].rz = (-0.12 * u.mv) + (Math.Sin(u.t * 1.8) * 0.03);
    P["body"].ry = ((1.0 - u.mv) * Twitch(u.t, 3.0, 1.4)) * 0.6;
    P["base"].y = (Math.Sin(u.w * 14.0) * 0.01) * u.mv;
    P["armL"].rz = ((u.wk * Math.Sin(u.t * 11.0)) * 0.5) + (Swing(u.a, 0.3) * 0.8);
    P["armR"].rz = ((u.wk * Math.Sin((u.t * 11.0) + 2.4)) * 0.5) + (Swing(u.a, 0.3) * 0.5);
  }
  static void r_auto_own(Rig P, Pose u) {
    P["torso"].rz = (-0.1 * u.mv) - 0.04;
    P["head"].ry = ((1.0 - u.mv) * Twitch(u.t, 2.0, 1.7)) * 0.45;
    P["head"].rz = -0.05;
    Ready(P, u, back: 0.07, lift: 0.05, low: 0.28, rest: 1.6);
    if (u.brace) {
      P["legL"].rz = 0.55;
      P["legR"].rz = -0.45;
      P["shinL"].rz = -0.5;
      P["shinR"].rz = -0.1;
      P["torso"].rz = -0.14;
    }
  }
  static void r_auto(Rig P, Pose u) {
    var w = (u.w * (4.9)) / 1.15;
    var m = u.mv;
    var br = Math.Sin(u.t * 2.1) * 0.02;
    foreach (var (n, q) in new (string, double)[] { ("L", w - 1.5708), ("R", w + 1.5708) }) {
      P[$"leg{n}"].rz = ((Reach(q, 0.5) * 0.6) + (Raise(q, 0.5) * 0.45)) * m;
      P[$"shin{n}"].rz = (-Raise(q, 0.5) * 1.8) * m;
    }
    P["hip"].z = ((Math.Cos(w) * 0.022) * 1.15) * m;
    P["hip"].rx = (-Math.Cos(w) * 0.045) * m;
    P["hip"].ry = (-Math.Sin(w) * 0.1) * m;
    P["torso"].rz = (-0.13 * m) + br;
    P["torso"].ry = (Math.Sin(w) * 0.22) * m;
    P["torso"].rx = (Math.Cos(w) * 0.04) * m;
    P["head"].ry = (((1.0 - m) * Math.Sin(u.t * 0.7)) * 0.3) - ((Math.Sin(w) * 0.1) * m);
    P["head"].rz = 0.1 * m;
    P["armL"].rz = (-Math.Sin(w) * 0.45) * m;
    P["armR"].rz = (Math.Sin(w) * 0.35) * m;
    r_auto_own(P, u);
    P["hip"].y += (br * 0.5) + (Stand(P) * 1.15);
  }
  static void r_thresh(Rig P, Pose u) {
    var run = Math.Max(Math.Max(Math.Max(u.mv * 0.6, u.wk), (u.a < 0.8 ? 1.0 : 0.0)), u.eat);
    P["drum"].rz = -((u.t * 6.0) + (u.w * 3.0));
    P["sawL"].rz = P["sawR"].rz = -u.t * 14.0;
    P["arm"].rz = (Math.Sin(u.t * 1.3) * 0.03) + ((run > 0.5 ? (Math.Sin(u.t * 21.0) * 0.03) - 0.06 : 0.05));
    P["hull"].y = (Math.Sin(u.t * 17.0) * 0.008) + ((Math.Abs(Math.Sin(u.w * 5.0)) * 0.015) * u.mv);
    P["hull"].rz = Kick(u.a, 0.3) * 0.04;
    P["hop"].s = 1.0 + ((Math.Sin(u.t * 9.0) * 0.008) * (1.0 + run));
  }
  static void r_weld(Rig P, Pose u) {
    P["body"].y = Math.Sin(u.t * 2.6) * 0.06;
    P["body"].rz = -0.3 * u.mv;
    P["body"].rx = Math.Sin(u.t * 1.7) * 0.06;
    for (double i = 0.0; i < 4.0; i++) {
      P[$"q{i}"].ry = u.t * (((i % 2.0) != 0 ? 34.0 : -34.0));
    }
    P["arm"].rz = -0.1 + ((u.wk * Math.Sin(u.t * 14.0)) * 0.3);
    P["arm"].ry = (Math.Sin(u.t * 1.9) * 0.4) * (1.0 - u.wk);
  }
  static void r_tri(Rig P, Pose u) {
    var w = u.w * 5.4;
    var m = u.mv;
    var f = Kick(u.a, 0.45);
    for (double i = 0.0; i < 3.0; i++) {
      var p = w + (i * 2.0944);
      var x = (Reach(p, 0.667) * 0.35) * m;
      var y = (Raise(p, 0.667) * 0.22) * m;
      var c = Math.Cos((i * 2.0944) + 3.1416);
      P[$"l{i}"].rz = (-x * 0.31) + ((y * 1.66) / c);
      P[$"l{i}d"].rz = (x * 0.785) - ((y * 1.26) / c);
    }
    P["hip"].rx = (Math.Sin(w) * 0.05) * m;
    P["head"].ry = (((1.0 - m) * Twitch(u.t, 4.0, 1.9)) * 0.5) * ((u.a > 2.0 ? 1.0 : 0.0));
    P["head"].rz = (f * 0.05) - 0.06;
    P["eye"].s = (1.0 + (f * 0.25)) + ((u.hot) * 0.06);
  }
  static void r_tetra(Rig P, Pose u) {
    var w = u.w * 4.5;
    var m = u.mv;
    for (double i = 0.0; i < 4.0; i++) {
      var p = w + new[] { 1.5708, 0.0, 3.1416, 4.7124 }[(int)i];
      var x = (Reach(p, 0.76) * 0.42) * m;
      var y = (Raise(p, 0.76) * 0.26) * m;
      var c = Math.Cos(0.7854 + (i * 1.5708));
      P[$"l{i}"].rz = (-x * 0.28) + ((y * 1.277) / c);
      P[$"l{i}d"].rz = (x * 0.681) - ((y * 0.937) / c);
    }
    P["hip"].rx = (Math.Sin(w) * 0.025) * m;
    var beam = u.beam;
    P["head"].ry = ((((1.0 - m) * Twitch(u.t, 4.0, 1.9)) * 0.4) * (1.0 - beam)) - (((u.beamY) * 0.3) * beam);
    P["gun"].ry = (-(u.beamY) * beam) + ((Twitch(u.t, 3.0, 1.7) * 0.4) * (1.0 - beam));
    P["gun"].rz = ((u.beamZ) * beam) - (0.4 * (1.0 - beam));
    P["gun"].s = 1.0 + ((beam * Math.Sin(u.t * 37.0)) * 0.015);
  }
  static void r_bomb(Rig P, Pose u) {
    P["body"].y = Math.Sin(u.t * 1.9) * 0.05;
    P["body"].rx = Math.Sin(u.t * 1.3) * 0.05;
    P["body"].rz = (-0.16 * u.mv) + (Kick(u.a, 0.3) * 0.06);
    for (double i = 0.0; i < 4.0; i++) {
      P[$"fan{i}"].ry = u.t * (((i % 3.0) != 0 ? 37.0 : -37.0));
    }
    P["lidar"].ry = u.t * 7.0;
    P["cam"].ry = Twitch(u.t, 4.0, 0.9) * 1.4;
    P["cam"].rz = -0.25 + (Twitch(u.t, 7.0, 1.2) * 0.3);
    P["bay"].s = (u.a < 0.9 ? 0.02 : 1.0);
  }
  static void r_kit(Rig P, Pose u) {
    var o = (u.open) * 1.75;
    P["p0"].rz = -o;
    P["p2"].rz = o;
    P["p1"].rx = o;
    P["p3"].rx = -o;
    var d = u.down;
    P["base"].y = -1.35 * d;
    foreach (var p in new[] { P["p0"], P["p1"], P["p2"], P["p3"] }) {
      p.s = 1.0 - (o * 0.27);
      p.y = (1.35 * d) - (0.43 * Math.Min(1.0, (u.open) * 1.2));
    }
  }
  static void r_missile(Rig P, Pose u) {
    P["a"].rz = u.pitch;
    P["a"].rx = u.t * 0.9;
  }
  static void r_harb(Rig P, Pose u) {
    var c = u.cg;
    var late = Ss(u.a, 1.1, 2.6);
    var up = Math.Max(Ss(c, 0.0, 0.75), (u.a < 2.6 ? 1.0 - late : 0.0));
    var feet = Math.Max(Ss(c, 0.0, 0.35), (u.a < 3.4 ? 1.0 - Ss(u.a, 2.4, 3.4) : 0.0)) * (1.0 - u.mv);
    var f = Kick(u.a, 0.9);
    var next = Ss(u.a, 3.0, 5.4);
    P["hull"].y = ((Math.Sin(u.t * 15.0) * 0.005) + (feet * 0.05)) + ((Math.Sin(u.w * 3.4) * 0.012) * u.mv);
    P["hull"].rz = (f * 0.05) + ((Math.Sin(u.w * 3.4) * 0.006) * u.mv);
    P["hull"].x = -f * 0.06;
    for (double i = 0.0; i < 4.0; i++) {
      var z = ((i % 2.0) != 0 ? 1.0 : -1.0);
      P[$"arm{i}"].rx = (-z * 1.5) * (1.0 - feet);
      P[$"arm{i}"].s = 0.55 + (0.45 * feet);
      P[$"pad{i}"].y = (0.06 * (1.0 - feet)) - (0.05 * feet);
    }
    P["ramp"].rz = (up * 0.92) - (f * 0.05);
    var x = -0.9 + (1.15 * Math.Cos(P["ramp"].rz));
    var y = 0.18 + (1.15 * Math.Sin(P["ramp"].rz));
    P["ram"].rz = Math.Atan2(-x, y);
    P["rod"].y = Math.Sqrt((x * x) + (y * y)) - 0.94;
    P["shot"].s = (u.a < 3.0 ? 0.001 : 1.0);
    P["shot"].x = (1.0 - next) * -0.55;
    P["shot"].y = (1.0 - next) * 0.1;
  }
  static void r_titan(Rig P, Pose u) {
    var w = u.w * 2.0;
    var m = u.mv;
    var g = Kick(u.a, 0.14);
    P["thL"].rz = (Reach(w, 0.6) * 0.42) * m;
    P["thR"].rz = (Reach(w + 3.1416, 0.6) * 0.42) * m;
    P["shL"].rz = (Raise(w, 0.6) * 0.6) * m;
    P["shR"].rz = (Raise(w + 3.1416, 0.6) * 0.6) * m;
    P["ftL"].rz = -P["thL"].rz - P["shL"].rz;
    P["ftR"].rz = -P["thR"].rz - P["shR"].rz;
    P["hip"].rx = (Math.Sin(w) * 0.04) * m;
    P["torso"].ry = ((Math.Sin(w) * 0.07) * m) + (((1.0 - m) * Math.Sin(u.t * 0.5)) * 0.08);
    P["torso"].rz = (-0.03 - (0.04 * m)) + (g * 0.008);
    P["torso"].rx = (Math.Sin(w) * -0.03) * m;
    P["head"].ry = ((1.0 - m) * Twitch(u.t, 4.0, 2.1)) * 0.4;
    var near = u.saw;
    var cut = Math.Sin(u.t * 6.5) * near;
    P["armL"].rz = ((0.03 + ((Math.Sin(w) * 0.05) * m)) + (near * 0.1)) + (cut * 0.2);
    P["armL"].rx = near * 0.12;
    P["torso"].ry += (near * -0.16) + (cut * 0.1);
    P["armR"].rz = 0.03 - ((Math.Sin(w) * 0.05) * m);
    P["foreR"].x = -g * 0.03;
    P["foreL"].rz = (((Twitch(u.t, 1.0, 2.3) * 0.05) * (1.0 - near)) - (near * 0.62)) + (cut * 0.55);
    P["foreL"].ry = (near * -0.45) - (cut * 0.25);
    P["tooU"].x = (u.t * (0.5 + (near * 9.0))) % 0.145;
    P["tooD"].x = -P["tooU"].x;
    P["foreR"].rz = Twitch(u.t, 2.0, 2.6) * 0.05;
    P["gat"].rx = u.t * ((u.a < 1.0 ? 24.0 : 1.5));
    P["pods"].rz = Twitch(u.t, 6.0, 3.1) * 0.04;
  }
  static void m_worker_old_old(Rig P, Pose u) {
    Pace(P, u, "trot", 7.0, 0.6, 1.2, 1.0);
    var d = u.wk * Math.Sin(u.t * 13.0);
    P["fl"].rz += d * 0.7;
    P["fr"].rz -= d * 0.7;
    P["body"].rz = (-u.wk * 0.18) + ((Math.Sin(u.w * 7.0) * 0.05) * u.mv);
    P["head"].rz = (Math.Sin(u.t * 9.0) * 0.06) - (Swing(u.a, 0.3) * 0.5);
    Alive(P, u);
  }
  static void m_worker_old(Rig P, Pose u) {
    m_worker_old_old(P, u);
    Fit(P, u, 0.0, 1.0);
  }
  static void m_worker_bloom(Rig P, Pose u) {
    P["snail"].x = Math.Sin(u.t * 0.13) * 0.09;
    P["snail"].ry = Nz(u.t * 0.4, 2.0) * 0.6;
  }
  static void m_worker(Rig P, Pose u) {
    m_worker_old(P, u);
    m_worker_bloom(P, u);
  }
  static void m_claw_old_old(Rig P, Pose u) {
    var p = u.w * 3.7;
    Pace(P, u, "gallop", 3.7, 0.85);
    P["body"].rz = (-Math.Sin(p + 0.1) * 0.16) * u.mv;
    P["head"].rz = ((Math.Sin(p + 0.1) * 0.1) * u.mv) - (Swing(u.a, 0.3) * 0.5);
    P["jaw"].rz = -0.1 - ((u.a < 0.5 ? Math.Abs(Math.Sin(u.a * 14.0)) * 0.6 : 0.0));
    P["tail"].ry = Math.Sin((u.t * 3.0) + (u.w * 2.0)) * 0.3;
    P["tail"].rz = -0.42 - (0.13 * u.mv);
    P["tail2"].ry = Math.Sin(((u.t * 3.0) + (u.w * 2.0)) - 1.0) * 0.6;
    Alive(P, u, breath: 3.0);
  }
  static void m_claw_old(Rig P, Pose u) {
    m_claw_old_old(P, u);
    Fit(P, u, 1.0, 1.0);
  }
  static void m_claw_bloom(Rig P, Pose u) {
    var o = (0.3 + (Max0(Math.Sin(u.t * 1.1)) * 0.5)) - (Max0(Math.Sin((u.t * 1.1) + 1.9) - 0.93) * 9.0);
    P["tU"].rz = -Max0(o);
    P["tD"].rz = Max0(o);
    P["tail"].rz += 0.5;
    P["tail2"].rz += 0.55;
  }
  static void m_claw(Rig P, Pose u) {
    m_claw_old(P, u);
    m_claw_bloom(P, u);
  }
  static void m_acid_old_old(Rig P, Pose u) {
    var p = u.w * 2.1;
    var m = u.mv;
    var h = Math.Abs(Math.Sin(p));
    var v = Math.Cos(p) * Math.Sign(Or(Math.Sin(p), 1.0));
    var f = Kick(u.a, 0.4);
    var g = Max0(Math.Sin(u.t * 1.3)) * (1.0 - m);
    P["body"].y = (h * 0.5) * m;
    P["body"].rz = ((v * 0.4) * m) - (f * 0.2);
    foreach (var s in new[] { "l", "r" }) {
      var e = (h * (0.68 + (0.32 * v))) * m;
      P["h" + s].rz = -e * 2.3;
      P[$"h{s}d"].rz = e * 1.5;
      P["f" + s].rz = (((Max0(-v) * 0.9) - (Max0(v) * 1.1)) * h) * m;
    }
    P["jaw"].rz = -f * 0.7;
    P["sac"].s = ((1.0 + (g * 0.5)) + (((u.a > 0.8 && u.a < 1.2) ? 0.5 : 0.0))) - (f * 0.3);
    Alive(P, u, breath: 2.4);
  }
  static void m_acid_old(Rig P, Pose u) {
    m_acid_old_old(P, u);
    Fit(P, u, 2.0, 1.0);
  }
  static void m_acid_bloom(Rig P, Pose u) {
    var c = ((u.t * 0.27) % 1.0) / 0.2;
    var j = (c < 1.0 ? c : 0.0);
    P["fish"].y = ((j) != 0 ? (Math.Sin(j * 3.14) * 0.34) - 0.04 : -0.06);
    P["fish"].x = (j - 0.5) * 0.22;
    P["fish"].rz = ((j) != 0 ? 1.3 - (j * 2.6) : 0.0);
    P["fish"].s = ((j) != 0 ? 1.15 : 0.3);
  }
  static void m_acid(Rig P, Pose u) {
    m_acid_old(P, u);
    m_acid_bloom(P, u);
  }
  static void m_burst_old_old_own(Rig P, Pose u) {
    var w = u.w * 4.0;
    P["torso"].rx = ((Math.Sin(w) * 0.16) * u.mv) + (Nz(u.t, 2.0) * 0.08);
    P["torso"].s = (1.0 + (Math.Sin(u.t * 4.4) * 0.03)) + (Math.Sin(u.t * 9.7) * 0.015);
    P["head"].rx = Nz(u.t * 1.6, 4.0) * 0.5;
    P["head"].rz = -0.1 + (Nz(u.t, 6.0) * 0.3);
    P["armL"].rz = ((0.5 * u.mv) + ((Math.Sin(w) * 0.35) * u.mv)) + (Nz(u.t, 9.0) * 0.15);
    P["armR"].rz = ((0.5 * u.mv) - ((Math.Sin(w) * 0.35) * u.mv)) + (Nz(u.t, 11.0) * 0.15);
  }
  static void m_burst_old_old(Rig P, Pose u) {
    var w = (u.w * (4.0)) / 1.0;
    var m = u.mv;
    var br = Math.Sin(u.t * 2.1) * 0.02;
    foreach (var (n, q) in new (string, double)[] { ("L", w - 1.5708), ("R", w + 1.5708) }) {
      P[$"leg{n}"].rz = ((Reach(q, 0.5) * 0.6) + (Raise(q, 0.5) * 0.45)) * m;
      P[$"shin{n}"].rz = (-Raise(q, 0.5) * 1.8) * m;
    }
    P["hip"].z = ((Math.Cos(w) * 0.022) * 1.0) * m;
    P["hip"].rx = (-Math.Cos(w) * 0.045) * m;
    P["hip"].ry = (-Math.Sin(w) * 0.1) * m;
    P["torso"].rz = (-0.13 * m) + br;
    P["torso"].ry = (Math.Sin(w) * 0.22) * m;
    P["torso"].rx = (Math.Cos(w) * 0.04) * m;
    P["head"].ry = (((1.0 - m) * Math.Sin(u.t * 0.7)) * 0.3) - ((Math.Sin(w) * 0.1) * m);
    P["head"].rz = 0.1 * m;
    P["armL"].rz = (-Math.Sin(w) * 0.45) * m;
    P["armR"].rz = (Math.Sin(w) * 0.35) * m;
    if (!((m) != 0)) {
      Shift(P, u, 1.0);
    }
    m_burst_old_old_own(P, u);
    P["hip"].y += (br * 0.5) + (Stand(P) * 1.0);
  }
  static void m_burst_old(Rig P, Pose u) {
    m_burst_old_old(P, u);
    Fit(P, u, 3.0, 1.0);
  }
  static void m_burst_bloom(Rig P, Pose u) {
    P["bees"].ry = -u.t * 1.9;
    P["bees"].y = Math.Sin(u.t * 3.1) * 0.06;
    P["bees"].rx = Math.Sin(u.t * 0.9) * 0.25;
    P["bees2"].ry = u.t * 1.5;
    P["bees2"].y = Math.Sin((u.t * 2.3) + 1.0) * 0.07;
    P["bees2"].rz = Math.Sin(u.t * 0.7) * 0.3;
  }
  static void m_burst(Rig P, Pose u) {
    m_burst_old(P, u);
    m_burst_bloom(P, u);
  }
  static void m_veil_old_old(Rig P, Pose u) {
    var p = u.t * 6.2;
    var f = Math.Sin(p) * 0.6;
    var g = Math.Sin(p - 0.7) * 0.55;
    P["wL"].rx = f;
    P["wR"].rx = -f;
    P["vL"].rx = g;
    P["vR"].rx = -g;
    P["body"].y = (-f * 0.16) + (Math.Sin(u.t * 1.3) * 0.1);
    P["body"].rz = (-0.12 * u.mv) + (Kick(u.a, 0.5) * 0.25);
    Alive(P, u);
  }
  static void m_veil_old(Rig P, Pose u) {
    m_veil_old_old(P, u);
    Fit(P, u, 5.0, 1.0);
  }
  static void m_veil_bloom(Rig P, Pose u) {
    P["seeds"].rx = Math.Sin(u.t * 1.7) * 0.22;
    P["seeds"].rz = (Math.Sin((u.t * 1.3) + 1.0) * 0.2) + (u.mv * 0.5);
  }
  static void m_veil(Rig P, Pose u) {
    m_veil_old(P, u);
    m_veil_bloom(P, u);
  }
  static void m_brute_old_old_own(Rig P, Pose u) {
    var w = (u.w * 4.2) / 1.7;
    var f = (u.a < 0.7 ? Math.Max(0.0, Math.Sin(Math.Min(1.0, u.a / 0.28) * Math.PI)) : 0.0);
    var k = u.shots % 3.0;
    P["armR"].rz += (k != 1.0 ? f * 1.7 : 0.0);
    P["armL"].rz += (k != 0.0 ? f * 1.4 : 0.0);
    P["arm3"].rz = ((((Math.Sin(w + 1.0) * 0.2) * u.mv) + (f * 0.5)) + (Nz(u.t, 3.0) * 0.08)) - 0.3;
    P["arm4"].rz = ((((-Math.Sin(w + 1.0) * 0.2) * u.mv) + (f * 0.5)) + (Nz(u.t, 7.0) * 0.08)) - 0.3;
    P["arm3"].ry = 0.55;
    P["arm4"].ry = -0.55;
    P["torso"].rz -= 0.16 + (f * 0.25);
    P["torso"].rx = (Math.Sin(w) * 0.08) * u.mv;
    P["torso"].s = 1.0 + (Math.Sin(u.t * 1.6) * 0.012);
    P["head"].rz = 0.14 + (Nz(u.t, 5.0) * 0.1);
    P["head"].ry += Twitch(u.t, 1.0) * 0.3;
  }
  static void m_brute_old_old(Rig P, Pose u) {
    var w = (u.w * (4.2)) / 1.7;
    var m = u.mv;
    var br = Math.Sin(u.t * 2.1) * 0.02;
    foreach (var (n, q) in new (string, double)[] { ("L", w - 1.5708), ("R", w + 1.5708) }) {
      P[$"leg{n}"].rz = ((Reach(q, 0.5) * 0.6) + (Raise(q, 0.5) * 0.45)) * m;
      P[$"shin{n}"].rz = (-Raise(q, 0.5) * 1.8) * m;
    }
    P["hip"].z = ((Math.Cos(w) * 0.022) * 1.7) * m;
    P["hip"].rx = (-Math.Cos(w) * 0.045) * m;
    P["hip"].ry = (-Math.Sin(w) * 0.1) * m;
    P["torso"].rz = (-0.13 * m) + br;
    P["torso"].ry = (Math.Sin(w) * 0.22) * m;
    P["torso"].rx = (Math.Cos(w) * 0.04) * m;
    P["head"].ry = (((1.0 - m) * Math.Sin(u.t * 0.7)) * 0.3) - ((Math.Sin(w) * 0.1) * m);
    P["head"].rz = 0.1 * m;
    P["armL"].rz = (-Math.Sin(w) * 0.45) * m;
    P["armR"].rz = (Math.Sin(w) * 0.35) * m;
    if (!((m) != 0)) {
      Shift(P, u, 1.7);
    }
    m_brute_old_old_own(P, u);
    P["hip"].y += (br * 0.5) + (Stand(P) * 1.7);
  }
  static void m_brute_old(Rig P, Pose u) {
    m_brute_old_old(P, u);
    Fit(P, u, 6.0, 1.0);
  }
  static void m_brute_bloom(Rig P, Pose u) {
    P["bird"].ry = Math.Round(Math.Sin(u.t * 0.9) * 1.6) * 0.8;
    P["bird"].rz = (-Max0(Math.Sin(u.t * 6.3)) * Max0(Math.Sin(u.t * 0.8) - 0.3)) * 0.9;
    P["bird"].y = (Max0(Math.Sin(u.t * 9.0)) * u.mv) * 0.06;
  }
  static void m_brute(Rig P, Pose u) {
    m_brute_old(P, u);
    m_brute_bloom(P, u);
  }
  static void m_spore_old_old(Rig P, Pose u) {
    Pace(P, u, "trot", 3.3, 0.5);
    var f = Kick(u.a, 0.5);
    P["neck"].rz = ((0.05 - (0.2 * u.mv)) - (f * 0.55)) + (Math.Sin(u.t * 0.8) * 0.05);
    P["head"].rz = -0.05 + (f * 0.3);
    P["sac"].s = (1.0 + (Math.Sin(u.t * 2.2) * 0.1)) + (f * 0.5);
    Alive(P, u, breath: 1.7, k: 1.3);
  }
  static void m_spore_old(Rig P, Pose u) {
    m_spore_old_old(P, u);
    Fit(P, u, 8.0, 1.0);
  }
  static void m_spore_bloom(Rig P, Pose u) {
    P["fly1"].ry = u.t * 0.9;
    P["fly1"].y = (Math.Sin(u.t * 2.7) * 0.09) + (Math.Abs(Math.Sin(u.t * 13.0)) * 0.02);
    P["fly2"].ry = -u.t * 0.6;
    P["fly2"].y = (Math.Sin((u.t * 2.1) + 2.0) * 0.12) + (Math.Abs(Math.Sin(u.t * 12.0)) * 0.02);
  }
  static void m_spore(Rig P, Pose u) {
    m_spore_old(P, u);
    m_spore_bloom(P, u);
  }
  static void m_col_old_old(Rig P, Pose u) {
    Pace(P, u, "walk", 2.15, 0.42);
    var w = u.w * 2.15;
    var n = u.shots;
    var k = n % 4.0;
    var j = (n + 1.0) % 4.0;
    var f = Swing(u.a, 0.7);
    var c = (u.a < 0.65 ? Math.Cos((u.a / 0.65) * 3.1416) : 0.0);
    var pre = (u.a < 1.7 ? Ss(u.a, 0.85, 1.25) * (1.0 - Ss(u.a, 1.4, 1.7)) : 0.0);
    var toss = (k == 0.0 ? f : 0.0);
    var sweep = (k == 1.0 ? c : (k == 2.0 ? -c : 0.0));
    var ram = (k == 3.0 ? f : 0.0);
    var aim = (j == 1.0 ? pre : (j == 2.0 ? -pre : 0.0));
    var side = sweep + aim;
    P["body"].rx = ((Math.Sin(w) * 0.05) * u.mv) + (side * 0.07);
    P["body"].ry = side * 0.16;
    P["body"].x = (ram * 0.55) - (((j == 3.0 ? pre : 0.0)) * 0.3);
    P["head"].rz = (((((-0.05 - (u.mv * 0.1)) + (toss * 1.0)) - (((j == 0.0 ? pre : 0.0)) * 0.4)) - (Math.Abs(side) * 0.2)) - (ram * 0.28)) - (((j == 3.0 ? pre : 0.0)) * 0.2);
    P["head"].ry = side * 0.62;
    P["head"].rx = side * 0.38;
    P["t1"].rz = (((Nz(u.t * 0.8, 2.0) * 0.3) + (toss * 0.8)) + (ram * 1.5)) + (Math.Abs(side) * 0.5);
    P["t2"].rz = ((Nz(u.t * 0.9, 4.0) * 0.4) + (toss * 0.6)) + (ram * 1.1);
    P["t3"].rz = (Nz(u.t, 6.0) * 0.6) + (f * 0.5);
    P["t1"].rx = (Nz(u.t * 0.7, 8.0) * 0.25) - (side * 0.5);
    P["body"].rz = (toss * 0.1) - (ram * 0.07);
    Alive(P, u, breath: 1.0, k: 3.0);
  }
  static void m_col_old(Rig P, Pose u) {
    m_col_old_old(P, u);
    Fit(P, u, 9.0, 0.35);
  }
  static void m_col_bloom(Rig P, Pose u) {
    P["flock"].ry = -u.t * 0.55;
    P["flock"].y = Math.Sin(u.t * 0.9) * 0.12;
    P["flock"].rx = Math.Sin(u.t * 0.4) * 0.16;
  }
  static void m_col(Rig P, Pose u) {
    m_col_old(P, u);
    m_col_bloom(P, u);
  }
  static void m_vat_old_old(Rig P, Pose u) {
    Pace(P, u, "walk", 5.0, 0.55, 1.2, 1.0);
    var pre = (u.a > 1.7 ? 1.0 : 0.0);
    var f = Kick(u.a, 0.6);
    P["body"].y = -f * 0.16;
    P["body"].rx = (Math.Sin(u.w * 5.0) * 0.045) * u.mv;
    P["neck"].x = -f * 0.22;
    P["neck"].rz = (Math.Sin(u.t * 0.9) * 0.08) + (f * 0.2);
    P["sac"].s = (((1.0 + (Math.Sin(u.t * 5.0) * 0.14)) + (Math.Sin(u.t * 8.3) * 0.08)) + (pre * 0.35)) - (f * 0.5);
    P["sac"].y = Math.Sin(u.t * 6.0) * 0.03;
    P["jaw"].rz = -0.1 - (f * 0.4);
    P["body"].rz = f * 0.05;
    Alive(P, u, breath: 1.0, k: 2.0);
  }
  static void m_vat_old(Rig P, Pose u) {
    m_vat_old_old(P, u);
    Fit(P, u, 10.0, 0.35);
  }
  static void m_vat_bloom(Rig P, Pose u) {
    P["king"].s = (1.0 + (Math.Sin(u.t * 2.4) * 0.04)) + (Max0(Math.Sin(u.t * 0.8) - 0.7) * 0.5);
    P["king"].ry = Nz(u.t * 0.5, 4.0) * 0.8;
    P["king"].y = Max0(Math.Sin((u.t * 0.31) + 2.0) - 0.96) * 5.0;
  }
  static void m_vat(Rig P, Pose u) {
    m_vat_old(P, u);
    m_vat_bloom(P, u);
  }
  static void m_deep_old_old(Rig P, Pose u) {
    var m = u.mv;
    var w = u.w * 1.9;
    var f = Swing(u.a, 0.7);
    Func<double, double> tw = (q) => (Math.Sin((u.t * 0.9) + q) * 0.6) + (Math.Sin((u.t * 1.47) + (q * 2.1)) * 0.4);
    for (double i = 0.0; i < 8.0; i++) {
      var a = (i * 0.7854) + 0.39;
      var c = Math.Cos(a);
      var s = Math.Sin(a);
      var q = w + (i * 2.36);
      var up = ((Max0(Math.Cos(q)) * 0.4) * m) + ((Max0(tw(i * 1.7) - 0.55) * 0.5) * (1.0 - m));
      var A = P.Find($"k{i}");
      var K = P.Find($"k{i}b");
      var D = P.Find($"k{i}c");
      var b = tw(i * 2.3) * 0.09;
      var e = (up * 0.9) + b;
      A.rx = -s * up;
      A.rz = c * up;
      A.ry = (((Math.Sin(q) * 0.34) * s) * m) + (tw(i) * 0.08);
      K.rx = (s * e) * 0.5;
      K.rz = (-c * e) * 0.5;
      K.ry = tw(i + 4.0) * 0.1;
      D.rx = -s * (b + (up * 0.7));
      D.rz = c * (b + (up * 0.7));
      D.ry = (tw((i * 1.3) + 2.0) * 0.3) + ((Math.Sin(q - 0.8) * 0.25) * m);
    }
    foreach (var (n, s, o) in new (string, double, double)[] { ("aL", -1.0, 0.0), ("aR", 1.0, 2.6) }) {
      var h = f * ((((u.shots) % 2.0) == ((s > 0.0 ? 1.0 : 0.0)) ? 1.0 : 0.35));
      P[n + 1.0].rz = ((tw(o) * 0.16) + 0.1) - (h * 0.8);
      P[n + 1.0].rx = (-s * 0.1) + (tw(o + 1.0) * 0.08);
      P[n + 2.0].rz = (tw(o + 2.0) * 0.22) - (h * 0.35);
      P[n + 2.0].ry = (s * (0.1 + (h * 0.3))) + (tw(o + 3.0) * 0.15);
      P[n + 3.0].rz = (tw(o + 4.0) * 0.3) + (h * 0.25);
      P[n + 3.0].ry = tw(o + 5.0) * 0.25;
      P[n + 4.0].rz = (tw(o + 6.0) * 0.3) + (h * 0.3);
    }
    for (double j = 0.0; j < 6.0; j++) {
      P[$"f{j}"].rz = ((tw(j * 1.9) * 0.22) + (((u.talk) * Math.Sin((u.t * 9.0) + j)) * 0.2)) + (f * 0.3);
      P[$"f{j}"].rx = tw(j * 2.7) * 0.14;
      P[$"f{j}b"].rz = tw((j * 1.3) + 1.0) * 0.45;
      P[$"f{j}b"].rx = tw(j * 3.1) * 0.25;
    }
    P["lL"].rz = tw(7.0) * 0.16;
    P["lR"].rz = tw(9.0) * 0.16;
    P["lL"].rx = tw(8.0) * 0.12;
    P["lR"].rx = tw(11.0) * 0.12;
    P["jaw"].s = 1.0 + (f * 0.25);
    P["body"].y = ((Math.Sin(w * 2.0) * 0.05) * m) + (Math.Sin(u.t * 0.8) * 0.03);
    P["trunk"].rz = ((-0.04 - (m * 0.08)) - (f * 0.16)) + (tw(3.0) * 0.04);
    P["trunk"].rx = tw(5.0) * 0.05;
    P["head"].rz = (0.05 + (m * 0.08)) + (f * 0.12);
    Alive(P, u, breath: 0.8, k: 3.0);
  }
  static void m_deep_old(Rig P, Pose u) {
    m_deep_old_old(P, u);
    Fit(P, u, 11.0, 0.35);
  }
  static void m_deep_bloom(Rig P, Pose u) {
    P["j1"].ry = u.t * 0.32;
    P["j1"].y = Math.Sin(u.t * 1.4) * 0.16;
    P["j2"].ry = -u.t * 0.24;
    P["j2"].y = Math.Sin((u.t * 1.1) + 2.0) * 0.18;
  }
  static void m_deep(Rig P, Pose u) {
    m_deep_old(P, u);
    m_deep_bloom(P, u);
  }
  static void m_brood_old(Rig P, Pose u) {
    var p = u.w * 7.0;
    P["body"].y = (Math.Abs(Math.Sin(p)) * 0.1) * u.mv;
    P["head"].rz = ((-0.42 * Math.Abs(Math.Sin(p))) * u.mv) - (Swing(u.a, 0.3) * 0.6);
    P["tail"].rz = (0.5 * Math.Abs(Math.Sin(p))) * u.mv;
    Alive(P, u, breath: 4.0);
  }
  static void m_brood(Rig P, Pose u) {
    m_brood_old(P, u);
    Fit(P, u, 12.0, 1.0);
  }
  static void bush0(Rig P, Pose u) { }
  static void fx_vine(Rig P, Pose u) {
    foreach (var (i, n) in new (double, string)[] { (0.0, "a"), (1.0, "b"), (2.0, "c"), (3.0, "d") }) {
      P[n].rx = Math.Sin((u.t * 1.1) - (i * 0.8)) * 0.14;
      P[n].rz = (-0.12 - (i * 0.13)) + (Math.Sin((u.t * 0.8) - (i * 0.7)) * 0.12);
    }
  }
  static void m_lotus_own(Rig P, Pose u) {
    var m = u.mv;
    var e = Math.Max(u.engaged, (u.a < 1.0 ? 1.0 : 0.0));
    var w = (u.dash ? 1.0 : 0.0);
    var o = 1.0 - w;
    var now = u.shots % 3.0;
    var d = (u.a < 0.44 ? Ss(u.a, 0.0, 0.1) * (1.0 - Ss(u.a, 0.18, 0.42)) : 0.0);
    var a = (now == 0.0 ? d : 0.0);
    var b = (now == 1.0 ? d : 0.0);
    var c = (now == 2.0 ? d : 0.0);
    var s1 = Nz(u.t * 0.8, 1.0) * 0.12;
    var s2 = Nz(u.t * 0.8, 4.0) * 0.12;
    var thrown = (u.G != null ? Ss(u.G[0], 0.0, 0.12) * (1.0 - Ss(u.G[0], 0.3, 0.7)) : 0.0);
    P["hip"].ry += (w * u.t) * 13.0;
    P["hip"].y += w * 0.06;
    P["torso"].rz = ((P["torso"].rz * o) - ((e * 0.06) * o)) - (((a + b) + c) * 0.1);
    P["torso"].ry = (((P["torso"].ry * 0.5) * o) + (((b - a) * 0.5) * o)) + (c * 0.4);
    P["head"].ry += ((a - b) * 0.35) * o;
    P["legL"].rz += (((e * (1.0 - m)) * 0.22) * o) + (w * 0.35);
    P["shinL"].rz -= (((e * (1.0 - m)) * 0.3) * o) + (w * 0.7);
    P["legR"].rz -= ((e * (1.0 - m)) * 0.2) * o;
    P["shinR"].rz -= ((e * (1.0 - m)) * 0.16) * o;
    P["armR"].rz = (((((P["armR"].rz * 0.35) + (e * 0.75)) - (a * 1.5)) + (b * 0.3)) * o) + (w * 0.25);
    P["armL"].rz = (((((P["armL"].rz * 0.35) + (e * 0.75)) - (b * 1.5)) + (a * 0.3)) * o) + (w * 0.25);
    P["armR"].ry = (((-e * 0.25) + (a * 0.7)) * o) - (w * 1.1);
    P["armL"].ry = (((e * 0.25) - (b * 0.7)) * o) + (w * 1.1);
    P["armR"].rx = (-w * 0.9) - (e * 0.1);
    P["armL"].rx = (w * 0.9) + (e * 0.1);
    P["upR"].rx = (s1 * o) + (w * 0.8);
    P["upL"].rx = (-s2 * o) - (w * 0.8);
    P["upR"].rz = ((s2 * 0.5) - (thrown * 1.1)) - (m * 0.15);
    P["upL"].rz = (s1 * 0.5) - (m * 0.15);
    P["lowR"].rz = (((s1 + (e * 0.7)) - (c * 1.5)) * o) - (m * 0.2);
    P["lowR"].ry = (-w * 0.9) + (c * 0.5);
    P["lowL"].rz = ((s2 + (e * 0.2)) * o) - (m * 0.2);
    P["lowL"].ry = w * 0.9;
    var crack = ((now == 1.0 && u.a < 0.5) ? (Ss(u.a, 0.0, 0.05) * (1.0 - Ss(u.a, 0.3, 0.5))) * o : 0.0);
    var loose = (1.0 - crack) * o;
    for (double i = 0.0; i < 8.0; i++) {
      var p = P.Find("wh" + i);
      var bend = (i < 3.0 ? -0.62 + (i * 0.1) : (i < 5.0 ? 0.04 : 0.42));
      p.rz = (((((bend * (1.0 - (m * 0.25))) + (Math.Sin((u.t * 1.6) - (i * 0.8)) * 0.07)) - ((i < 1.0 ? e * 0.3 : 0.0))) * loose) + ((Math.Sin((5.0 - (u.a * 34.0)) + (i * 0.85)) * 0.34) * crack)) + ((Math.Sin((u.t * 11.0) - i) * 0.06) * w);
      p.ry = (((Nz(u.t * 0.7, i) * 0.12) * loose) + ((Math.Sin((2.0 - (u.a * 26.0)) + (i * 0.7)) * 0.16) * crack)) - (0.13 * w);
    }
    P["disc"].ry = u.t * 9.0;
    P["disc"].y = thrown * 0.2;
    P["disc"].s = 1.0 - (thrown * 0.999);
  }
  static void m_lotus(Rig P, Pose u) {
    var br = Math.Sin(u.t * 2.1) * 0.02;
    Sprint(P, (u.w * 3.5330634278002697) / 1.5, u.mv, 1.5, 0.95);
    P["torso"].rz += br;
    P["head"].ry += ((1.0 - u.mv) * Math.Sin(u.t * 0.7)) * 0.3;
    m_lotus_own(P, u);
    P["hip"].y += (br * 0.5) + ((Stand(P) * 1.5) * (1.0 - u.mv));
  }
  static void m_drake(Rig P, Pose u) {
    var p = u.t * (2.2 + (u.mv * 0.6));
    var f = Math.Sin(p);
    var g = Math.Sin(p - 0.95);
    var b = Swing(u.a, 1.15);
    var d = Kick(u.a, 0.2);
    P["wR"].rx = -0.16 - (f * 0.42);
    P["wL"].rx = 0.16 + (f * 0.42);
    P["wR2"].rx = 0.12 - (g * 0.5);
    P["wL2"].rx = -0.12 + (g * 0.5);
    P["wR"].ry = (0.1 * f) - (u.mv * 0.14);
    P["wL"].ry = (-0.1 * f) + (u.mv * 0.14);
    P["body"].y = -f * 0.1;
    P["body"].rz = (0.1 - (u.mv * 0.14)) - (b * 0.05);
    P["neck"].rz = ((0.16 - (b * 0.3)) + (Math.Sin(u.t * 0.7) * 0.06)) - (u.mv * 0.12);
    P["neck2"].rz = ((-0.06 - (b * 0.24)) + (Math.Sin((u.t * 0.7) - 0.6) * 0.07)) - (u.mv * 0.1);
    P["neck"].ry = (Nz(u.t * 0.6, 3.0) * 0.16) * (1.0 - b);
    P["neck2"].ry = (Nz(u.t * 0.7, 5.0) * 0.18) * (1.0 - b);
    P["head"].rz = ((-0.22 + (b * 0.5)) + (u.mv * 0.12)) - (d * 0.1);
    P["head"].ry = (Nz(u.t * 0.8, 8.0) * 0.16) * (1.0 - b);
    P["jaw"].rz = (-0.1 - (Max0(Math.Sin(u.t * 0.8)) * 0.06)) - (b * 0.62);
    P["tail"].ry = Math.Sin(u.t * 0.9) * 0.2;
    P["tail2"].ry = Math.Sin((u.t * 0.9) - 0.9) * 0.3;
    P["tail3"].ry = Math.Sin((u.t * 0.9) - 1.8) * 0.42;
    P["tail"].rz = (Math.Sin(p - 0.5) * 0.1) + 0.06;
    P["tail2"].rz = Math.Sin(p - 1.2) * 0.12;
    P["tail3"].rz = Math.Sin(p - 1.9) * 0.14;
    P["fl"].rz = (-0.35 - (u.mv * 0.25)) + (Math.Sin(p - 0.4) * 0.08);
    P["fr"].rz = (-0.35 - (u.mv * 0.25)) + (Math.Sin(p - 0.7) * 0.08);
    P["hl"].rz = (-0.5 - (u.mv * 0.35)) + (Math.Sin(p - 0.9) * 0.1);
    P["hr"].rz = (-0.5 - (u.mv * 0.35)) + (Math.Sin(p - 1.2) * 0.1);
    foreach (var (i, a, q) in new (double, double, double)[] { (0.0, -0.25, 0.0), (1.0, 0.3, 1.9), (2.0, 0.1, 4.1) }) {
      var j = Max0(Math.Sin((u.t * 1.9) + q)) * Max0(Math.Sin((u.t * 0.53) + (q * 2.0)));
      var h = (i < 2.0 ? Swing((u.G != null ? u.G[(int)i] : 9.0), 0.5) : (Max0(Math.Sin(u.t * 0.7)) * Max0(Math.Sin(u.t * 9.0))) * 0.6);
      P[$"ape{i}"].y = (Max0(-f) * 0.02) + (j * 0.05);
      P[$"ape{i}"].ry = -a + (Twitch(u.t, 3.0 + i, 2.1) * 0.5);
      P[$"ape{i}"].rz = (-0.06 + (Math.Sin(p - 0.3) * 0.05)) - (h * 0.25);
      P[$"ape{i}"].rx = Math.Sin((p * 0.5) + q) * 0.08;
      P[$"paw{i}"].rz = ((0.15 + (Math.Sin((u.t * 2.3) + q) * 0.1)) + (h * 1.9)) + (j * 0.8);
    }
    P["flock"].ry = -u.t * 0.62;
    P["flock"].y = Math.Sin(u.t * 0.9) * 0.14;
    P["flock"].rx = Math.Sin(u.t * 0.4) * 0.14;
    P["flock2"].ry = u.t * 0.48;
    P["flock2"].y = Math.Sin((u.t * 0.7) + 2.0) * 0.16;
    P["flock2"].rx = Math.Sin((u.t * 0.35) + 1.0) * 0.12;
    Alive(P, u, breath: 1.0, k: 2.0);
  }
  static void m_nut(Rig P, Pose u) {
    P["body"].rz = -u.t * 11.0;
    P["body"].rx = u.t * 4.0;
  }
  static void m_bird(Rig P, Pose u) {
    var f = Math.Sin(u.t * 24.0);
    P["wL"].rx = 0.3 + (f * 0.8);
    P["wR"].rx = -0.3 - (f * 0.8);
    P["body"].y = -f * 0.04;
    P["body"].rz = u.pitch;
  }
  static void s_worker_own(Rig P, Pose u) {
    if ((u.wk) != 0) {
      P["armR"].rz = -0.2 + (Math.Sin(u.t * 9.0) * 0.7);
      P["armL"].rz = -0.3;
      P["torso"].rz = -0.25 + (Math.Sin(u.t * 9.0) * 0.1);
    }
    P["armR"].rz += Swing(u.a, 0.4) * 1.2;
    Hug(P, u);
  }
  static void s_worker(Rig P, Pose u) {
    var br = Math.Sin(u.t * 2.1) * 0.02;
    Sprint(P, (u.w * 3.4906666666666664) / 1.02, u.mv, 1.02, 1.0);
    P["torso"].rz += br;
    P["head"].ry += ((1.0 - u.mv) * Math.Sin(u.t * 0.7)) * 0.3;
    if (!((u.mv) != 0)) {
      Shift(P, u, 1.02);
    }
    s_worker_own(P, u);
    P["hip"].y += (br * 0.5) + ((Stand(P) * 1.02) * (1.0 - u.mv));
  }
  static void s_gun_own(Rig P, Pose u) {
    Ready(P, u);
    if (u.a < 0.34) {
      P["armR"].x -= 0.035 * (1.0 - ((u.a / 0.082) % 1.0));
    }
  }
  static void s_gun(Rig P, Pose u) {
    var br = Math.Sin(u.t * 2.1) * 0.02;
    Sprint(P, (u.w * 3.5619047619047617) / 1.06, u.mv, 1.06, 1.0);
    P["torso"].rz += br;
    P["head"].ry += ((1.0 - u.mv) * Math.Sin(u.t * 0.7)) * 0.3;
    s_gun_own(P, u);
    P["hip"].y += (br * 0.5) + ((Stand(P) * 1.06) * (1.0 - u.mv));
  }
  static void s_burn_own(Rig P, Pose u) {
    var f = u.fire;
    P["armR"].rz = ((P["armR"].rz * 0.4) * (1.0 - f)) + (f * (0.1 + (Math.Sin(u.t * 19.0) * 0.025)));
    P["torso"].ry += (Math.Sin(u.t * 2.7) * 0.26) * f;
    P["torso"].rz += f * (0.06 + (Math.Sin(u.t * 23.0) * 0.012));
    P["armL"].rz += f * 0.7;
  }
  static void s_burn(Rig P, Pose u) {
    var br = Math.Sin(u.t * 2.1) * 0.02;
    Sprint(P, (u.w * 4.256910569105691) / 1.32, u.mv, 1.32, 0.82);
    P["torso"].rz += br;
    P["head"].ry += ((1.0 - u.mv) * Math.Sin(u.t * 0.7)) * 0.3;
    if (!((u.mv) != 0)) {
      Shift(P, u, 1.32);
    }
    s_burn_own(P, u);
    P["hip"].y += (br * 0.5) + ((Stand(P) * 1.32) * (1.0 - u.mv));
  }
  static void s_catch(Rig P, Pose u) {
    var p = u.w * 1.85;
    var m = u.mv;
    var b = Swing((u.G != null ? u.G[0] : 9.0), 0.45);
    var br = Math.Sin(u.t * 2.1) * 0.02;
    var e = Math.Max(u.engaged, (u.a < 1.1 ? 1.0 : 0.0));
    var q = e * (1.0 - m);
    var f = Kick(u.a, 0.5);
    var pump = Ss(u.a, 0.38, 0.52) * (1.0 - Ss(u.a, 0.62, 0.78));
    var howl = Ss(u.a, 0.2, 0.42) * (1.0 - Ss(u.a, 0.75, 1.05));
    Pace(P, u, "gallop", 1.85, 0.72);
    P["body"].rz = ((((-Math.Sin(p + 0.1) * 0.1) * m) + (b * 0.08)) - (q * 0.07)) + ((f * 0.17) * (1.0 - (m * 0.5)));
    P["body"].x = -f * 0.12;
    P["body"].y = ((((-Math.Abs(Math.Sin((p * 0.5) + 0.4)) * 0.05) * m) + (br * 0.4)) - (q * 0.05)) - (f * 0.05);
    foreach (var n in new[] { "fl", "fr" }) {
      P[n].rz += (q * 0.26) - (f * 0.2);
      P[n + "d"].rz -= q * 0.12;
    }
    foreach (var n in new[] { "hl", "hr" }) {
      P[n].rz += (q * 0.22) + (f * 0.16);
      P[n + "d"].rz -= (q * 0.34) + (f * 0.2);
    }
    P["neck"].rz = ((((0.12 - (m * 0.3)) - (b * 0.55)) - (q * 0.42)) + (howl * 0.2)) + (Nz(u.t * 1.1, 3.0) * 0.06);
    P["neck"].ry = ((((1.0 - m) * (1.0 - e)) * Twitch(u.t, 6.0, 2.2)) * 0.22) + (q * 0.2);
    P["snout"].rz = ((((0.02 + (m * 0.2)) + (b * 0.2)) + (q * 0.4)) + (howl * 0.22)) + (Nz(u.t * 1.4, 2.0) * 0.06);
    P["snout"].ry = ((((1.0 - m) * (1.0 - e)) * Twitch(u.t, 1.0, 1.7)) * 0.35) - (f * 0.2);
    P["jaw"].rz = (((-0.14 - (b * 0.75)) - (howl * 0.5)) - (q * 0.12)) - ((Max0(Math.Sin(u.t * 5.2)) * 0.1) * (0.4 + m));
    P["tail"].ry = ((Nz(u.t * 1.7, 9.0) * 0.3) * (1.0 - (q * 0.6))) + (f * 0.4);
    P["tail"].rz = (((-0.1 + (m * 0.5)) + (q * 0.35)) + (f * 0.5)) + ((Math.Sin(p) * 0.14) * m);
    P["hip"].y = (((0.035 + (Math.Sin((p * 2.0) + 0.6) * 0.03)) * m) + (q * 0.07)) - (f * 0.06);
    P["hip"].x = -f * 0.05;
    P["hip"].rz = (((Math.Sin(p + 0.1) * 0.06) * m) - (b * 0.05)) + (q * 0.07);
    P["torso"].rz = (-0.14 * m) + br;
    P["torso"].ry = (((1.0 - m) * (1.0 - e)) * Math.Sin(u.t * 0.6)) * 0.1;
    P["head"].ry = ((1.0 - m) * Math.Sin(u.t * 0.7)) * 0.3;
    P["head"].rz = 0.08 * m;
    Ready(P, u, lift: 0.34, low: 0.26, rest: 1.5);
    P["torso"].rz += f * 0.2;
    P["torso"].rx = f * 0.09;
    P["armL"].x -= pump * 0.1;
    P["armL"].z += pump * 0.075;
    P["armL"].rz += pump * 0.2;
    P["armR"].rz += pump * 0.12;
  }
  static void s_beast(Rig P, Pose u) {
    Pace(P, u, "walk", 4.2, 0.5);
    var f = Kick(u.a, 0.5);
    P["body"].y = -f * 0.04;
    P["body"].rx = (Math.Sin(u.w * 4.2) * 0.06) * u.mv;
    P["body"].rz = f * 0.07;
    P["rack"].rz = f * 0.16;
    P["rack"].x = -f * 0.08;
    P["neck"].rz = -0.1 + (Math.Sin(u.t * 0.9) * 0.05);
    P["jaw"].rz = (-0.1 - (f * 0.5)) - (Math.Abs(Math.Sin(u.t * 1.6)) * 0.1);
    Alive(P, u, breath: 1.4, k: 1.8);
  }
  static void s_walk(Rig P, Pose u) {
    var w = u.w * 4.2;
    var m = u.mv;
    var f = Kick(u.a, 0.35);
    P["legL"].rz = (Reach(w, 0.58) * 0.42) * m;
    P["legR"].rz = (Reach(w + 3.1416, 0.58) * 0.42) * m;
    P["shinL"].rz = (Raise(w, 0.58) * 0.75) * m;
    P["shinR"].rz = (Raise(w + 3.1416, 0.58) * 0.75) * m;
    P["body"].rz = ((Math.Sin(w * 2.0) * 0.06) * m) + (f * 0.12);
    P["body"].rx = (Math.Sin(w) * 0.08) * m;
    P["body"].ry = ((1.0 - m) * Math.Sin(u.t * 0.6)) * 0.08;
    P["gun"].x = -f * 0.22;
    P["tip"].s = (u.a < 0.7 ? 0.01 : 1.0);
  }
  static void s_tank(Rig P, Pose u) {
    var g = u.sg;
    var a = Ss(g, 0.0, 0.4);
    var l = Ss(g, 0.32, 0.62);
    var b = Ss(g, 0.5, 1.0);
    var f = Kick(u.a, (g > 0.5 ? 0.7 : 0.3));
    var fs = (g > 0.5 ? f * f : 0.0);
    for (double i = 0.0; i < 4.0; i++) {
      var z = ((i % 2.0) != 0 ? 1.0 : -1.0);
      P[$"arm{i}"].rx = (-z * 1.5) * (1.0 - a);
      P[$"arm{i}"].s = 0.5 + (0.5 * a);
      P[$"pad{i}"].s = 0.55 + (0.45 * a);
      P[$"pad{i}"].y = (-0.06 * (1.0 - l)) - (0.12 * l);
    }
    P["hull"].y = (((Math.Sin(u.w * 9.0) * 0.015) * u.mv) + (0.26 * l)) - (0.05 * fs);
    P["hull"].rz = f * 0.05;
    P["tur"].ry = -(u.tw);
    P["gun"].x = ((-f * 0.22) * (1.0 - g)) - (0.75 * b);
    P["gun"].s = 1.0 - (0.45 * b);
    P["big"].rz = 0.5 * b;
    P["big"].y = 0.1 * b;
    P["big"].x = (0.1 * b) - (fs * 0.22);
    P["tube"].x = (-0.95 * (1.0 - b)) - (fs * 0.5);
  }
  static void s_ship(Rig P, Pose u) {
    P["body"].y = Math.Sin(u.t * 1.1) * 0.1;
    P["body"].rx = (Math.Sin(u.t * 0.8) * 0.04) + (Kick(u.a, 0.2) * 0.02);
    P["body"].rz = -0.06 * u.mv;
    P["propL"].rx = u.t * 18.0;
    P["propR"].rx = -u.t * 18.0;
  }
  static void s_rocket(Rig P, Pose u) {
    P["a"].rz = u.pitch;
    P["a"].rx = u.t * 1.4;
  }
  static void s_fort(Rig P, Pose u) {
    var f = Kick(u.a, 0.7);
    var m = u.mv;
    P["hull"].y = (Math.Sin(u.t * 15.0) * 0.006) + ((Math.Abs(Math.Sin(u.w * 4.0)) * 0.025) * m);
    P["hull"].rz = (f * 0.035) + ((Math.Sin(u.w * 4.0) * 0.008) * m);
    P["hull"].rx = (Math.Sin(u.w * 2.7) * 0.012) * m;
    P["gun"].x = (-f * f) * 0.42;
    P["shack"].rx = (Math.Sin((u.t * 15.0) + 1.0) * 0.004) + ((Math.Sin((u.w * 4.0) + 1.0) * 0.015) * m);
    P["mg1"].ry = -0.5 + (Twitch(u.t, 1.0, 1.6) * 0.7);
    P["mg2"].ry = 0.6 + (Twitch(u.t, 2.0, 1.9) * 0.8);
    P["har"].ry = 0.4 + (Twitch(u.t, 3.0, 2.4) * 0.5);
    P["c1"].ry = 0.1 + (Twitch(u.t, 4.0, 2.1) * 0.3);
    P["c2"].ry = -0.1 + (Twitch(u.t, 5.0, 2.2) * 0.3);
    P["mg3"].ry = 0.35 + (Twitch(u.t, 7.0, 1.7) * 0.5);
    P["mg4"].ry = -0.35 + (Twitch(u.t, 8.0, 1.5) * 0.5);
    P["eye"].ry = Twitch(u.t, 9.0, 1.8) * 0.9;
    P["fla"].ry = 0.1 + (Math.Sin(u.t * 1.3) * 0.2);
    P["flb"].ry = -0.1 + (Math.Sin((u.t * 1.1) + 1.0) * 0.2);
    Func<double, double> at = (i) => (u.G != null ? u.G[(int)i] : u.a);
    Func<double, double, double> hit = (i, n) => Swing(at(i), n);
    Func<double, double, double> kk = (i, n) => Kick(at(i), n);
    P["c1"].x = -kk(0.0, 0.3) * 0.14;
    P["c2"].x = -kk(1.0, 0.3) * 0.14;
    P["mg1"].x = -kk(2.0, 0.1) * 0.05;
    P["mg2"].x = -kk(3.0, 0.1) * 0.05;
    P["mg3"].x = -kk(4.0, 0.1) * 0.05;
    P["mg4"].x = -kk(5.0, 0.1) * 0.05;
    P["har"].x = -kk(6.0, 0.4) * 0.12;
    foreach (var (n, i, s) in new (string, double, double)[] { ("a", 7.0, -1.0), ("b", 8.0, 1.0) }) {
      var t = (u.G != null ? at(i) : 99.0);
      var up = Math.Min(1.0, Max0(t - 5.0) / 2.5);
      P["rk" + n].rz = 0.1 + (kk(i, 0.6) * 0.06);
      P["ro" + n].s = (up > 0.0 ? 1.0 : 0.001);
      P["ro" + n].y = (1.0 - up) * -0.4;
      P["ro" + n].z = ((1.0 - up) * s) * 0.7;
    }
    foreach (var (n, i) in new (string, double)[] { ("a", 9.0), ("b", 10.0) }) {
      var q = hit(i, 0.7);
      var fear = Nz(u.t * 5.0, i) * 0.02;
      P["plate" + n].y = (-q * 0.15) + (Math.Sin((u.t * 0.7) + i) * 0.012);
      P["plate" + n].ry = -q * 3.0;
      P["toad" + n].s = (1.0 + (q * 0.16)) + (Math.Sin((u.t * 3.0) + i) * 0.02);
      P["toad" + n].rz = (-q * 0.1) + fear;
      P["toad" + n].ry = fear * 2.0;
    }
    P["flag"].ry = Math.Sin(u.t * 2.2) * 0.25;
    P["flag"].rz = Math.Sin(u.t * 3.1) * 0.05;
    P["mast"].rz = (Math.Sin(u.t * 1.6) * 0.02) - (m * 0.03);
  }
  static void e_worker_own(Rig P, Pose u) {
    if ((u.wk) != 0) {
      P["armR"].rz = -0.1 + (Math.Sin(u.t * 8.0) * 0.5);
      P["armL"].rz = -0.35;
      P["torso"].rz = -0.2 + (Math.Sin(u.t * 8.0) * 0.06);
      P["head"].rz = -0.25;
    }
    P["armR"].rz += Swing(u.a, 0.35) * 1.1;
    Hug(P, u);
  }
  static void e_worker(Rig P, Pose u) {
    var br = Math.Sin(u.t * 2.1) * 0.02;
    Sprint(P, (u.w * 3.4906666666666664) / 1.12, u.mv, 1.12, 1.0);
    P["torso"].rz += br;
    P["head"].ry += ((1.0 - u.mv) * Math.Sin(u.t * 0.7)) * 0.3;
    if (!((u.mv) != 0)) {
      Shift(P, u, 1.12);
    }
    e_worker_own(P, u);
    P["hip"].y += (br * 0.5) + ((Stand(P) * 1.12) * (1.0 - u.mv));
  }
  static void e_guard_own(Rig P, Pose u) {
    var back = 0.08;
    var lift = 0.14;
    Ready(P, u, back: back, lift: lift, low: 0.4, rest: 1.6);
  }
  static void e_guard(Rig P, Pose u) {
    var br = Math.Sin(u.t * 2.1) * 0.02;
    Sprint(P, (u.w * 3.8716356107660452) / 1.28, u.mv, 1.28, 0.92);
    P["torso"].rz += br;
    P["head"].ry += ((1.0 - u.mv) * Math.Sin(u.t * 0.7)) * 0.3;
    e_guard_own(P, u);
    P["hip"].y += (br * 0.5) + ((Stand(P) * 1.28) * (1.0 - u.mv));
  }
  static void e_rail_own(Rig P, Pose u) {
    Marksman(P, u);
  }
  static void e_rail(Rig P, Pose u) {
    var br = Math.Sin(u.t * 2.1) * 0.02;
    Sprint(P, (u.w * 3.5619047619047617) / 1.18, u.mv, 1.18, 1.0);
    P["torso"].rz += br;
    P["head"].ry += ((1.0 - u.mv) * Math.Sin(u.t * 0.7)) * 0.3;
    e_rail_own(P, u);
    P["hip"].y += (br * 0.5) + ((Stand(P) * 1.18) * (1.0 - u.mv));
  }
  static void e_aegis_own(Rig P, Pose u) {
    AimPose(P, u);
    P["fins"].ry = u.t * 0.9;
    P["orb"].y = Math.Sin(u.t * 2.6) * 0.04;
    P["orb"].rx = u.t;
    P["orb"].s = (1.0 + (Math.Sin(u.t * 4.0) * 0.08)) + (Kick(u.a, 0.3) * 0.4);
  }
  static void e_aegis(Rig P, Pose u) {
    var br = Math.Sin(u.t * 2.1) * 0.02;
    Sprint(P, (u.w * 4.19047619047619) / 1.42, u.mv, 1.42, 0.85);
    P["torso"].rz += br;
    P["head"].ry += ((1.0 - u.mv) * Math.Sin(u.t * 0.7)) * 0.3;
    e_aegis_own(P, u);
    P["hip"].y += (br * 0.5) + ((Stand(P) * 1.42) * (1.0 - u.mv));
  }
  static void e_tank(Rig P, Pose u) {
    var f = Kick(u.a, 0.4);
    P["hull"].y = (Math.Sin(u.t * 1.8) * 0.05) - (f * 0.03);
    P["hull"].rz = (-0.07 * u.mv) + (f * 0.06);
    P["hull"].rx = (u.sway) * 0.18;
    P["gun"].x = -f * 0.26;
    P["tur"].ry = -(u.tw) + ((u.a > 3.0 ? Math.Sin(u.t * 0.5) * 0.25 : 0.0));
  }
  static void e_wing(Rig P, Pose u) {
    P["body"].y = Math.Sin(u.t * 1.8) * 0.06;
    P["body"].rz = (-0.12 * u.mv) + (Kick(u.a, 0.2) * 0.03);
    P["body"].rx = Math.Sin(u.t * 1.3) * 0.07;
  }
  static void e_frig(Rig P, Pose u) {
    P["body"].y = Math.Sin(u.t * 1.1) * 0.07;
    P["body"].rx = Math.Sin(u.t * 0.8) * 0.03;
    P["body"].rz = (-0.05 * u.mv) + (Kick(u.a, 0.2) * 0.015);
  }
  static void e_dread(Rig P, Pose u) {
    var c = u.cg;
    P["body"].y = Math.Sin(u.t * 0.5) * 0.05;
    P["body"].rx = Math.Sin(u.t * 0.36) * 0.012;
    P["body"].rz = (-0.015 * u.mv) + (((c * c) * 0.012) * Math.Sin(u.t * 31.0));
    P["core"].s = (0.3 + (0.06 * Math.Sin(u.t * 5.0))) + (c * (1.3 + (0.16 * Math.Sin(u.t * 27.0))));
    P["core"].rx = u.t * 0.6;
    P["dish"].ry = u.t * 0.8;
    for (double i = 0.0; i < 12.0; i++) {
      P[$"g{i}"].ry = (((i % 2.0) != 0 ? -0.35 : 0.35)) + (Twitch(u.t, i, 2.2) * 0.5);
    }
    P["g1"].x = -Kick(u.a, 0.16) * 0.05;
    for (double i = 0.0; i < 10.0; i++) {
      P[$"g{i + 2.0}"].x = -Kick((u.G != null ? u.G[(int)i] : 9.0), 0.16) * 0.05;
    }
  }
  static void e_pod(Rig P, Pose u) {
    var o = u.open;
    var a = Ss(o, 0.0, 0.7) * 1.86;
    var b = Ss(o, 0.08, 0.8) * 1.86;
    var c = Ss(o, 0.18, 0.9) * 1.86;
    var d = Ss(o, 0.28, 1.0) * 1.86;
    P["w0"].rz = -a;
    P["w2"].rz = b;
    P["w1"].rx = c;
    P["w3"].rx = -d;
  }
  static void e_haul(Rig P, Pose u) {
    P["body"].y = Math.Sin(u.t * 1.3) * 0.03;
    P["body"].rx = Math.Sin(u.t * 0.9) * 0.015;
    for (double i = 0.0; i < 4.0; i++) {
      P["n" + i].rz = -u.aim + (Math.Sin((u.t * 5.0) + (i * 2.0)) * 0.012);
      P["c" + i].rx = ((((i % 2.0) != 0 ? -1.0 : 1.0)) * u.open) * 0.5;
      P["c" + i].rz = (((i < 2.0 ? 1.0 : -1.0)) * u.open) * 0.5;
    }
  }
  static void e_exo_own(Rig P, Pose u) {
    var m = u.mv;
    var e = Math.Max(u.engaged, (u.a < 1.5 ? 1.0 : 0.0));
    var d = (u.a < 0.9 ? Ss(u.a, 0.0, 0.16) * (1.0 - Ss(u.a, 0.42, 0.85)) : 0.0);
    var flat = u.shots % 2.0;
    var high = 1.0 - flat;
    var c = e * (1.0 - d);
    var g = 1.0 - e;
    P["torso"].rz = ((-0.08 * m) - 0.02) - (d * (0.08 + (high * 0.1)));
    P["torso"].ry = (((P["torso"].ry * 0.4) * g) - (c * 0.32)) + (d * (0.3 + (flat * 0.35)));
    P["head"].ry = (((((1.0 - m) * g) * Twitch(u.t, 3.0, 1.9)) * 0.4) + (c * 0.3)) - (d * (0.25 + (flat * 0.3)));
    P["armL"].rz = ((0.06 - (P["armL"].rz * 0.12)) + (e * 0.1)) + (m * 0.06);
    P["armL"].ry = (-0.12 - (e * 0.22)) + (d * 0.5);
    P["shield"].rz = -0.06 - (e * 0.05);
    P["shield"].ry = 0.1 + (e * 0.12);
    P["armR"].rz = ((g * (-0.22 + (P["armR"].rz * 0.2))) + (c * (0.15 + (high * 0.8)))) + (d * ((flat * 0.3) - (high * 0.2)));
    P["armR"].ry = ((-g * 0.25) - (c * (0.5 - (high * 0.25)))) + (d * (0.25 + (flat * 0.55)));
    P["blade"].rx = ((g * (1.34 - (m * 0.12))) + (c * (1.45 - (high * 0.85)))) + ((d * flat) * 1.55);
    P["blade"].ry = ((-g * 0.1) - ((c * flat) * 0.45)) + ((d * flat) * 1.5);
    P["blade"].rz = ((c * high) * 0.4) - ((d * high) * 1.5);
  }
  static void e_exo(Rig P, Pose u) {
    var w = (u.w * (4.2)) / 1.75;
    var m = u.mv;
    var br = Math.Sin(u.t * 2.1) * 0.02;
    foreach (var (n, q) in new (string, double)[] { ("L", w - 1.5708), ("R", w + 1.5708) }) {
      P[$"leg{n}"].rz = ((Reach(q, 0.5) * 0.6) + (Raise(q, 0.5) * 0.45)) * m;
      P[$"shin{n}"].rz = (-Raise(q, 0.5) * 1.8) * m;
    }
    P["hip"].z = ((Math.Cos(w) * 0.022) * 1.75) * m;
    P["hip"].rx = (-Math.Cos(w) * 0.045) * m;
    P["hip"].ry = (-Math.Sin(w) * 0.1) * m;
    P["torso"].rz = (-0.13 * m) + br;
    P["torso"].ry = (Math.Sin(w) * 0.22) * m;
    P["torso"].rx = (Math.Cos(w) * 0.04) * m;
    P["head"].ry = (((1.0 - m) * Math.Sin(u.t * 0.7)) * 0.3) - ((Math.Sin(w) * 0.1) * m);
    P["head"].rz = 0.1 * m;
    P["armL"].rz = (-Math.Sin(w) * 0.45) * m;
    P["armR"].rz = (Math.Sin(w) * 0.35) * m;
    e_exo_own(P, u);
    P["hip"].y += (br * 0.5) + (Stand(P) * 1.75);
  }
  static void r_mite(Rig P, Pose u) {
    Gait(P, u, 2.0, 9.0, 0.7);
    var f = Swing(u.a, 0.3);
    P["body"].rz = f * 0.3;
    P["bL"].rz = (f * 1.1) + (0.12 * Math.Sin(u.t * 3.0));
    P["bR"].rz = (f * 1.1) - (0.12 * Math.Sin(u.t * 3.0));
    P["bL"].ry = f * 0.4;
    P["bR"].ry = -f * 0.4;
  }
  static void e_inq_own(Rig P, Pose u) {
    var g = u.sg;
    var on = 1.0 - Ss(g, 0.02, 0.16);
    var a = Ss(g, 0.36, 0.54);
    var b = Ss(g, 0.5, 0.78);
    var m = u.mv * on;
    var crouch = Ss(g, 0.0, 0.1) * (1.0 - Ss(g, 0.13, 0.28));
    var doors = Ss(g, 0.16, 0.3) * (1.0 - Ss(g, 0.74, 0.86));
    var flare = Ss(g, 0.2, 0.34) * (1.0 - Ss(g, 0.58, 0.72));
    var spread = Ss(g, 0.24, 0.4) * (1.0 - Ss(g, 0.5, 0.66));
    var slim = Ss(g, 0.5, 0.66);
    var fists = Ss(g, 0.34, 0.48);
    var screw = Ss(g, 0.42, 0.66);
    var split = Ss(g, 0.36, 0.47) * (1.0 - Ss(g, 0.52, 0.64));
    var c = Ss(g, 0.36, 0.62);
    var tips = Ss(g, 0.6, 0.78);
    var racks = Ss(g, 0.78, 0.9);
    var fins = Ss(g, 0.58, 0.76);
    var lift = Ss(g, 0.34, 0.52);
    var over = Ss(g, 0.48, 0.68);
    var extend = Ss(g, 0.66, 0.82);
    var lid = Ss(g, 0.8, 0.93);
    var roll = Ss(g, 0.74, 1.0);
    var e = Math.Max(u.engaged, (u.a < 1.2 ? 1.0 : 0.0)) * on;
    var z = ((u.a < 0.5 && g < 0.05) ? 1.0 : 0.0);
    var hit = (z * Ss(u.a, 0.0, 0.1)) * (1.0 - Ss(u.a, 0.2, 0.46));
    var now = u.shots % 4.0;
    var last = ((now == 0.0 && u.shots > 0.0) ? 1.0 : 0.0);
    var jab = (now == 1.0 ? hit : 0.0);
    var cross = (now == 2.0 ? hit : 0.0);
    var upper = (now == 3.0 ? hit : 0.0);
    var boot = ((last * z) * Ss(u.a, 0.0, 0.07)) * (1.0 - Ss(u.a, 0.22, 0.4));
    var knee = ((last * z) * (1.0 - Ss(u.a, 0.3, 0.5))) + ((now == 3.0 ? (e * Ss(u.a, 0.34, 0.52)) * (1.0 - Ss(u.a, 0.75, 1.0)) : 0.0));
    var bob = (Math.Sin(u.t * 5.2) * e) * (1.0 - u.mv);
    var guard = e * (1.0 - m);
    var fire = Kick(u.a, 0.09) * b;
    P["legL"].rz = (((P["legL"].rz * on) + (guard * (0.34 - (knee * 0.42)))) + (crouch * 0.9)) + (split * 0.5);
    P["shinL"].rz = (((P["shinL"].rz * on) - (guard * (0.42 - (knee * 0.22)))) - (crouch * 1.5)) - (split * 0.9);
    P["legR"].rz = (((((P["legR"].rz * on) - ((guard * (1.0 - knee)) * 0.22)) + (knee * 1.72)) - (boot * 0.3)) + (crouch * 0.4)) - (split * 0.35);
    P["shinR"].rz = (((((P["shinR"].rz * on) - ((guard * (1.0 - knee)) * 0.3)) - (knee * 1.95)) + (boot * 1.9)) - (crouch * 1.2)) - (split * 0.5);
    P["ftL"].rz = ((-a * 1.5) + (guard * (0.08 + (knee * 0.04)))) + (crouch * 0.6);
    P["ftR"].rz = ((((-a * 1.5) + ((guard * (1.0 - knee)) * 0.5)) + (knee * 0.15)) + (boot * 0.05)) + (crouch * 0.8);
    P["shinL"].y = P["shinR"].y = screw * 0.15;
    P["shinL"].ry = screw * 6.2832;
    P["shinR"].ry = -screw * 6.2832;
    P["legL"].z = (-split * 0.1) + (slim * 0.05);
    P["legR"].z = (split * 0.1) - (slim * 0.05);
    P["finL"].rz = P["finR"].rz = -fins * 1.2;
    P["finL"].rx = fins * 0.22;
    P["finR"].rx = -fins * 0.22;
    P["hip"].ry = (P["hip"].ry * on) + (boot * 0.3);
    P["hip"].rx = ((P["hip"].rx * on) + ((Math.Sin(u.t * 1.3) * 0.05) * roll)) + (roll * 6.2832);
    P["hip"].z *= on;
    P["hip"].x = (boot * 0.22) - (knee * 0.05);
    P["hip"].rz = ((-1.48 * b) + (((u.mv * -0.06) + (fire * 0.012)) * b)) + (((knee * 0.06) + (boot * 0.12)) * (1.0 - b));
    P["hip"].y = ((-b * 0.55) + ((Math.Sin(u.t * 1.9) * 0.06) * b)) + (bob * 0.02);
    P["torso"].rz = ((((P["torso"].rz * on) - (e * 0.12)) + (knee * 0.1)) + (boot * 0.24)) + (upper * 0.16);
    P["torso"].ry = (((((P["torso"].ry * on) + (e * -0.25)) - (jab * 0.35)) + (cross * 0.95)) - (upper * 0.5)) - (boot * 0.15);
    P["torso"].rx = P["torso"].rx * on;
    P["torso"].y = split * 0.12;
    P["head"].ry = ((P["head"].ry * on) + (e * 0.2)) + (((((1.0 - u.mv) * (1.0 - e)) * on) * Twitch(u.t, 3.0, 2.1)) * 0.3);
    P["head"].rz = (P["head"].rz * on) - (boot * 0.2);
    P["head"].y = -Ss(g, 0.28, 0.44) * 0.62;
    P["plL"].ry = doors * 1.9;
    P["plR"].ry = -doors * 1.9;
    P["fan"].rx = (u.t * 6.0) + (Ss(g, 0.1, 0.9) * 25.0);
    P["armL"].rz = ((((((((P["armL"].rz * (1.0 - e)) + (e * 0.75)) * on) + (jab * 0.85)) + (upper * 1.45)) - (cross * 0.2)) + (boot * 0.15)) + (crouch * -0.5)) + (spread * 0.5);
    P["armR"].rz = (((((((P["armR"].rz * (1.0 - e)) + (e * 0.55)) * on) + (cross * 1.05)) - (jab * 0.1)) - (boot * 0.9)) + (crouch * -0.5)) + (spread * 0.5);
    P["armL"].rx = ((0.1 - (e * 0.12)) * on) + (spread * 1.1);
    P["armR"].rx = (-(0.1 - (e * 0.12)) * on) - (spread * 1.1);
    P["armL"].z = (-spread * 0.16) + (slim * 0.12);
    P["armR"].z = (spread * 0.16) - (slim * 0.12);
    P["foreL"].rz = ((((((0.28 + (m * 0.7)) + (e * 1.35)) + (bob * 0.05)) * on) - (jab * 1.55)) - (upper * 0.6)) + (spread * 0.7);
    P["foreR"].rz = ((((((0.28 + (m * 0.7)) + (e * 1.6)) - (bob * 0.05)) * on) - (cross * 1.8)) - (boot * 0.5)) + (spread * 0.7);
    P["foreL"].ry = screw * 3.1416;
    P["foreR"].ry = -screw * 3.1416;
    P["hndL"].y = P["hndR"].y = fists * 0.25;
    P["hndL"].ry = fists * 3.1416;
    P["hndR"].ry = -fists * 3.1416;
    P["padL"].rx = (flare * 1.15) - (slim * 0.2);
    P["padR"].rx = (-flare * 1.15) + (slim * 0.2);
    P["padL"].y = P["padR"].y = flare * 0.08;
    P["wingL"].rx = (((-1.2 * (1.0 - c)) - (m * 0.1)) + (Nz(u.t * 0.8, 1.0) * 0.03)) - (Math.Sin(c * 3.1416) * 0.25);
    P["wingR"].rx = (((1.2 * (1.0 - c)) + (m * 0.1)) + (Nz(u.t * 0.8, 2.0) * 0.03)) + (Math.Sin(c * 3.1416) * 0.25);
    P["wingL"].ry = -0.3 * (1.0 - c);
    P["wingR"].ry = 0.3 * (1.0 - c);
    P["wingL"].rz = P["wingR"].rz = ((m * -0.18) + (crouch * 0.2)) + (knee * 0.08);
    P["wtL"].ry = (1.0 - tips) * 3.05;
    P["wtR"].ry = (tips - 1.0) * 3.05;
    P["wtL"].x = P["wtR"].x = (tips - 1.0) * 0.05;
    P["rkL"].x = P["rkR"].x = (racks - 1.0) * 0.12;
    P["mgL"].y = (-0.3 + (extend * 0.32)) - ((((u.shots % 2.0) != 0 ? fire : 0.0)) * 0.09);
    P["mgR"].y = (-0.3 + (extend * 0.32)) - ((((u.shots % 2.0) != 0 ? 0.0 : fire)) * 0.09);
    P["nose"].x = (over * 0.56) - (Math.Sin(lift * 3.1416) * 0.1);
    P["nose"].y = (-0.2 + (lift * 1.02)) + (over * 0.06);
    P["nose"].rz = (lift - over) * 0.55;
    P["tip"].y = (extend - 1.0) * 0.5;
    P["can"].y = (lid - 1.0) * 0.3;
    P["can"].x = (1.0 - lid) * 0.09;
    P["cnL"].rx = (extend - 1.0) * 1.5;
    P["cnR"].rx = (1.0 - extend) * 1.5;
    if ((u.kit) != 0) {
      var k = 1.0 - u.kit;
      var h = Ss(k, 0.22, 0.33);
      var r = Ss(k, 0.33, 0.45);
      var l = Ss(k, 0.4, 0.52);
      var t = Ss(k, 0.52, 0.65);
      var q = Ss(k, 0.64, 0.75);
      var w = Ss(k, 0.7, 0.81);
      var up = Ss(k, 0.8, 0.87) * (1.0 - Ss(k, 0.93, 1.0));
      var hx = (1.0 - h) * 2.0;
      var hy = ((1.0 - h) * -0.7) + (Math.Sin(h * 3.14) * 0.25);
      var tx = ((1.0 - t) * -2.0) - (hx * (1.0 - t));
      var ty = ((1.0 - t) * (-0.92 - hy)) + (Math.Sin(t * 3.14) * 0.55);
      P["hip"].x = hx;
      P["hip"].y += hy;
      P["legR"].x = (1.0 - r) * (1.0 - hx);
      P["legL"].x = (1.0 - l) * (1.0 - hx);
      P["legR"].y = -(1.0 - r) * hy;
      P["legL"].y = -(1.0 - l) * hy;
      P["legR"].z = (1.0 - r) * 1.435;
      P["legL"].z = (1.0 - l) * -1.435;
      P["torso"].x = tx;
      P["torso"].y = ty;
      P["armR"].x = (1.0 - q) * (-1.0 - tx);
      P["armL"].x = (1.0 - w) * (-1.0 - tx);
      P["armR"].y = ((1.0 - q) * ((-1.05 - ty) - hy)) + (Math.Sin(q * 3.14) * 0.4);
      P["armL"].y = ((1.0 - w) * ((-1.05 - ty) - hy)) + (Math.Sin(w * 3.14) * 0.4);
      P["armR"].z = (1.0 - q) * 0.92;
      P["armL"].z = (1.0 - w) * -0.92;
      P["armR"].ry = (1.0 - q) * 6.28;
      P["armL"].ry = (1.0 - w) * -6.28;
      P["head"].y = -0.34 * (1.0 - Ss(k, 0.8, 0.86));
      P["wingL"].rx += up * 1.1;
      P["wingR"].rx -= up * 1.1;
      P["armL"].rz += up * 0.5;
      P["armR"].rz += up * 0.5;
      P["armL"].rx += up * 0.9;
      P["armR"].rx -= up * 0.9;
      P["foreL"].rz += up * 1.2;
      P["foreR"].rz += up * 1.2;
      P["torso"].rz += up * 0.14;
    }
  }
  static void e_inq(Rig P, Pose u) {
    var w = (u.w * (4.4)) / 2.2;
    var m = u.mv;
    var br = Math.Sin(u.t * 2.1) * 0.02;
    foreach (var (n, q) in new (string, double)[] { ("L", w - 1.5708), ("R", w + 1.5708) }) {
      P[$"leg{n}"].rz = ((Reach(q, 0.5) * 0.6) + (Raise(q, 0.5) * 0.45)) * m;
      P[$"shin{n}"].rz = (-Raise(q, 0.5) * 1.8) * m;
    }
    P["hip"].z = ((Math.Cos(w) * 0.022) * 2.2) * m;
    P["hip"].rx = (-Math.Cos(w) * 0.045) * m;
    P["hip"].ry = (-Math.Sin(w) * 0.1) * m;
    P["torso"].rz = (-0.13 * m) + br;
    P["torso"].ry = (Math.Sin(w) * 0.22) * m;
    P["torso"].rx = (Math.Cos(w) * 0.04) * m;
    P["head"].ry = (((1.0 - m) * Math.Sin(u.t * 0.7)) * 0.3) - ((Math.Sin(w) * 0.1) * m);
    P["head"].rz = 0.1 * m;
    P["armL"].rz = (-Math.Sin(w) * 0.45) * m;
    P["armR"].rz = (Math.Sin(w) * 0.35) * m;
    e_inq_own(P, u);
    P["hip"].y += (br * 0.5) + (Stand(P) * 2.2);
  }
  static void s_hq_old(Rig P, Pose u) {
    var t = u.wind;
    P["lamp"].ry = -1.95 + (Math.Sin((t * 0.19) + (Math.Sin(t * 0.38) * 0.55)) * 1.15);
    P["lamp"].rz = -0.52 + (Math.Sin((t * 0.27) + 2.0) * 0.13);
    P["rotor"].rz = (-t * 1.9) - (Math.Sin(t * 0.4) * 1.5);
    P["gl"].ry = (u.wk * 1.25) + (Math.Sin(u.t * 1.1) * 0.02);
    P["gr"].ry = (-u.wk * 1.25) + (Math.Sin(u.t * 1.3) * 0.02);
    Wave(P, u);
  }
  static void s_hq_anim(Rig P, Pose u) {
    P["gun3"].ry = Math.Sin(u.t * 0.23) * 0.9;
    P["tube3"].rz = 0.42 + (Math.Sin(u.t * 0.31) * 0.1);
    P["tube3"].x = -Kick(u.a, 0.5) * 0.35;
  }
  static void s_hq(Rig P, Pose u) {
    s_hq_old(P, u);
    Grown(P["up2"], u.tier - 2 + 1);
    Grown(P["watch2"], u.tier - 2 + 1);
    Grown(P["gun3"], u.tier - 3 + 1);
    Grown(P["tube3"], u.tier - 3 + 1);
    s_hq_anim(P, u);
  }
  static void s_sup(Rig P, Pose u) {
    foreach (var i in new[] { 0.0, 1.0, 2.0 }) {
      P["w" + i].rz = (Math.Sin((u.t * 2.2) - (i * 1.1)) * 0.32) + 0.1;
    }
  }
  static void s_bunk(Rig P, Pose u) {
    P["cap"].ry = Math.Sin(u.t * 0.35) * 1.3;
    for (double i = 0.0; i < 4.0; i++) {
      var a = i * 1.5708;
      var k = ((u.wk * 0.24) - 0.24) - ((Kick(u.a, 0.14) * 0.05) * u.wk);
      var q = (Math.Sin((u.t * 0.8) + (i * 1.9)) * 0.18) * u.wk;
      P["g" + i].x = Math.Cos(a) * k;
      P["g" + i].z = Math.Sin(a) * k;
      P["g" + i].ry = q;
    }
  }
  static void s_bar(Rig P, Pose u) {
    P["prop"].rx = ((u.wind) * 1.3) + Math.Sin((u.wind) * 0.6);
    P["dummy"].ry = ((Math.Sin(u.t * 6.0) * u.wk) * 0.9) + (Math.Sin(u.t * 0.7) * 0.1);
    P["dummy"].rx = (Math.Abs(Math.Sin(u.t * 6.0)) * u.wk) * 0.22;
    P["door"].y = u.wk * (0.36 + (Math.Sin(u.t * 1.5) * 0.2));
    Wave(P, u, 1.2);
  }
  static void s_tech(Rig P, Pose u) {
    var a = ((u.belt) * 14.0) + (u.t * 0.5);
    P["dish"].ry = (Math.Sin(u.t * 0.3) * 2.0) + ((u.belt) * 5.0);
    P["g0"].rz = a;
    P["g1"].rz = -a * 1.45;
    P["g2"].rz = -a * 1.35;
  }
  static void s_fac(Rig P, Pose u) {
    var h = (u.t * 0.55) % 1.0;
    var d = (h < 0.12 ? h / 0.12 : (h < 0.3 ? 1.0 : Max0(1.0 - ((h - 0.3) / 0.5))));
    P["ram"].y = ((-0.62 * d) * u.wk) + 0.12;
    P["jib"].ry = 0.6 + (Math.Sin(u.t * 0.35) * (0.5 + (u.wk * 0.4)));
    P["mag"].rz = Math.Sin(u.t * 1.7) * 0.07;
    P["mag"].rx = Math.Sin(u.t * 1.3) * 0.07;
    P["car"].ry = Math.Sin(u.t * 0.5) * 0.7;
  }
  static void s_air(Rig P, Pose u) {
    P["ball"].y = (Math.Sin(u.t * 0.9) * 0.06) + (((u.wk) != 0 ? -0.12 * (1.0 - ((u.t * 0.05) % 1.0)) : 0.0));
    P["ball"].rx = Math.Sin(u.t * 0.7) * 0.05;
    P["ball"].rz = Math.Sin(u.t * 0.53) * 0.035;
    P["ball"].s = (1.0 - ((u.wk * 0.14) * (1.0 - ((u.t * 0.05) % 1.0)))) + (Math.Sin(u.t * 1.9) * 0.008);
    P["crane"].ry = (Math.Sin(u.t * 0.5) * 0.55) - 0.2;
    P["fan"].rx = u.t * (0.6 + (u.wk * 11.0));
  }
  static void s_tur(Rig P, Pose u) {
    P["aim"].ry = (u.a < 4.0 ? -u.aim : (Math.Sin(u.t * 0.4) * 1.4) - 0.6);
    P["gun"].x = -Kick(u.a, 0.15) * 0.14;
    P["gun"].rz = Kick(u.a, 0.2) * 0.04;
  }
  static void s_spit(Rig P, Pose u) {
    var q = Swing(u.a, 0.7);
    P["cage"].ry = (u.a < 5.0 ? -u.aim : -u.t * 0.15);
    P["plate"].y = (-q * 0.17) + (Math.Sin(u.t * 0.7) * 0.012);
    P["plate"].ry = -q * 3.0;
    P["toad"].s = (1.0 + (q * 0.16)) + (Math.Sin(u.t * 3.0) * 0.02);
    P["toad"].rz = -q * 0.1;
    P["toad"].ry = Nz(u.t * 5.0, 3.0) * 0.04;
  }
  static void s_jaw(Rig P, Pose u) {
    var shut = ((u.open) != 0 ? Math.Max(0.0, 1.0 - (Math.Max(0.0, u.a - 4.0) / 9.0)) : 0.0);
    var k = (u.a < 0.1 ? u.a / 0.1 : ((u.open) != 0 ? shut : 0.0));
    P["jl"].rx = k * 1.35;
    P["jr"].rx = -k * 1.35;
  }
  static void s_mine(Rig P, Pose u) {
    P["lamp"].s = 1.0 + (Math.Max(0.0, Math.Sin(u.t * 4.0)) * 0.25);
  }
  static void s_jar(Rig P, Pose u) {
    P["base"].rz = Math.Sin(u.t * 2.3) * 0.015;
  }
  static void m_hq_old_anim(Rig P, Pose u) {
    var T = u.t * (0.6 + (u.wk * 0.4));
    var b = Lub(T);
    var q = Lub(T, -0.5);
    var o = Math.Sin(u.t * 1.1);
    P["heart"].s = 1.0 + (b * 0.07);
    P["heart"].ry = Math.Sin(u.t * 0.3) * 0.2;
    P["atria"].s = (1.0 + (q * 0.1)) + (u.wk * 0.2);
    P["atria"].y = b * 0.05;
    P["fly"].ry = u.t * 0.35;
    P["fly"].y = Math.Sin(u.t * 1.9) * 0.2;
    for (double g = 0.0; g < 4.0; g++) {
      var a = (g * 1.571) + 0.785;
      var k = ((0.02 + (o * 0.018)) + (b * 0.012)) + (u.wk * 0.06);
      P["r" + g].rz = -Math.Cos(a) * k;
      P["r" + g].rx = Math.Sin(a) * k;
    }
    foreach (var (i, n) in new (double, string)[] { (0.0, "a"), (1.0, "b"), (2.0, "c"), (3.0, "d") }) {
      Writhe(P, n, 5.0, u.t + (i * 3.1), 1.0 + (u.wk * 0.5), 0.13);
    }
  }
  static void m_hq_old(Rig P, Pose u) {
    P["base"].s = 1.0 + (Math.Sin(u.t * 1.1) * 0.008);
    m_hq_old_anim(P, u);
  }
  static void m_hq_anim(Rig P, Pose u) {
    P["crown3"].ry = u.t * 0.12;
    P["crown3"].rz = Math.Sin(u.t * 0.9) * 0.04;
  }
  static void m_hq(Rig P, Pose u) {
    m_hq_old(P, u);
    Grown(P["ribs2"], u.tier - 2 + 1);
    Grown(P["crown3"], u.tier - 3 + 1);
    m_hq_anim(P, u);
  }
  static void m_sup_anim(Rig P, Pose u) {
    var o = Math.Sin(u.t * 0.5) * 0.05;
    P["head"].rz = (Nz(u.t * 0.5, 2.0) * 0.05) - 0.1;
    P["head"].rx = (Nz(u.t * 0.5, 5.0) * 0.05) - 0.08;
    for (double i = 0.0; i < 7.0; i++) {
      var a = (i * 6.283) / 7.0;
      var k = o + (Nz(u.t * 0.8, i * 1.7) * 0.05);
      P["p" + i].rz = Math.Cos(a) * k;
      P["p" + i].rx = -Math.Sin(a) * k;
    }
    for (double i = 0.0; i < 5.0; i++) {
      P["b" + i].s = 1.0 + ((Math.Pow(Max0(Math.Sin((u.t * 1.3) - (i * 1.257))), 2.0)) * 0.12);
    }
  }
  static void m_sup(Rig P, Pose u) {
    P["base"].s = 1.0 + (Math.Sin(u.t * 1.1) * 0.008);
    m_sup_anim(P, u);
  }
  static void m_pit_anim(Rig P, Pose u) {
    var o = (0.12 + (Math.Sin(u.t * 0.9) * 0.06)) + (u.wk * (0.5 + (Math.Sin(u.t * 3.0) * 0.1)));
    P["up"].rx = -o;
    P["lo"].rx = o;
    P["r0"].ry = (Twitch(u.t, 3.0, 1.3) * 2.6) + 2.0;
    P["r1"].ry = Twitch(u.t, 9.0, 1.7) * 2.2;
    P["r2"].ry = (Twitch(u.t, 5.0, 1.1) * 1.6) + 4.0;
    P["r0"].y = Math.Abs(Math.Sin(u.t * 17.0)) * 0.02;
  }
  static void m_pit(Rig P, Pose u) {
    P["base"].s = 1.0 + (Math.Sin(u.t * 1.1) * 0.008);
    m_pit_anim(P, u);
  }
  static void m_aci_anim(Rig P, Pose u) {
    P["sac"].s = (1.0 + (Math.Sin(u.t * 1.2) * 0.02)) + ((u.wk * Max0(Math.Sin(u.t * 3.0))) * 0.05);
    P["sac"].rz = Nz(u.t * 0.5, 4.0) * 0.05;
    for (double i = 0.0; i < 4.0; i++) {
      P["k" + i].rz = Nz(u.t * 0.7, i * 3.0) * 0.12;
      P["k" + i].rx = Nz(u.t * 0.6, (i * 5.0) + 1.0) * 0.12;
      P["g" + i].s = (1.0 + (Math.Sin((u.t * 1.5) + (i * 1.7)) * 0.04)) + ((u.wk * 0.06) * Math.Sin((u.t * 5.0) + i));
      P["g" + i].rz = Nz(u.t * 0.9, i + 7.0) * 0.14;
    }
  }
  static void m_aci(Rig P, Pose u) {
    P["base"].s = 1.0 + (Math.Sin(u.t * 1.1) * 0.008);
    m_aci_anim(P, u);
  }
  static void m_den_anim(Rig P, Pose u) {
    var b = (Math.Sin(u.t * 0.9) * 0.5) + 0.5;
    var k = u.wk * Max0(Math.Sin(u.t * 3.0));
    P["ml"].s = P["mr"].s = (1.0 + (b * 0.07)) + (k * 0.06);
    P["skull"].y = (b * 0.03) + (u.wk * 0.1);
    P["skull"].rx = (0.05 - (b * 0.04)) - (u.wk * 0.12);
    P["skull"].ry = (Math.Sin(u.t * 0.23) * 0.08) + ((u.wk * Math.Sin(u.t * 0.8)) * 0.15);
    P["jaw"].y = P["skull"].y;
    P["jaw"].rx = (0.03 + (Max0(Math.Sin(u.t * 0.9)) * 0.05)) + (u.wk * 0.14);
    P["jaw"].ry = P["skull"].ry;
    P["fly"].y = (Math.Abs(Math.Sin(u.t * 6.0)) * 0.03) * ((Math.Sin(u.t * 0.5) > 0.0 ? 1.0 : 0.0));
    P["fly"].ry = Twitch(u.t, 2.0, 2.4) * 0.8;
  }
  static void m_den(Rig P, Pose u) {
    P["base"].s = 1.0 + (Math.Sin(u.t * 1.1) * 0.008);
    m_den_anim(P, u);
  }
  static void m_nest_anim(Rig P, Pose u) {
    for (double i = 0.0; i < 5.0; i++) {
      P["c" + i].rz = Nz(u.t * 0.9, i * 4.0) * 0.14;
      P["c" + i].rx = (Nz(u.t * 0.8, (i * 3.0) + 2.0) * 0.14) + ((u.wk * Twitch(u.t, i, 0.5)) * 0.08);
      P["c" + i].s = 1.0 + (Math.Sin((u.t * 2.0) + i) * 0.02);
    }
    foreach (var i in new[] { 0.0, 1.0 }) {
      var c = ((u.t + (i * 3.1)) % 7.0) / 3.4;
      var up = ((c < 1.0 || u.wk > 0.5) ? 1.0 : 0.0);
      var f = ((up) != 0 ? Math.Sin(u.t * 11.0) * 0.75 : -0.5 + (Math.Sin(u.t * 1.4) * 0.4));
      P["l" + i].rx = f;
      P["q" + i].rx = -f;
      P["b" + i].y = (c < 1.0 ? Math.Sin(c * 3.14) * 0.5 : 0.0);
      P["b" + i].x = (c < 1.0 ? Math.Sin(c * 6.28) * 0.45 : 0.0);
      P["b" + i].ry = ((i * 2.0) + 0.8) + ((c < 1.0 ? c * 6.28 : 0.0));
    }
  }
  static void m_nest(Rig P, Pose u) {
    P["base"].s = 1.0 + (Math.Sin(u.t * 1.1) * 0.008);
    m_nest_anim(P, u);
  }
  static void m_bone_anim(Rig P, Pose u) {
    var b = Math.Sin(u.t * 0.8);
    P["rl"].rx = (-0.01 - (b * 0.012)) - (u.wk * 0.03);
    P["rr"].rx = (0.01 + (b * 0.012)) + (u.wk * 0.03);
    P["sac"].s = (1.0 + (Lub(u.t * 0.5) * 0.08)) + (u.wk * 0.15);
    P["skull"].ry = (Math.Sin(u.t * 0.3) * 0.1) + ((u.wk * Twitch(u.t, 4.0, 3.0)) * 0.15);
    P["jaw"].ry = P["skull"].ry;
    P["jaw"].rz = -0.03 - (u.wk * (0.1 + (Math.Sin(u.t * 3.0) * 0.05)));
    P["fly"].ry = u.t * 0.4;
    P["fly"].y = Math.Sin(u.t * 1.6) * 0.25;
  }
  static void m_bone(Rig P, Pose u) {
    P["base"].s = 1.0 + (Math.Sin(u.t * 1.1) * 0.008);
    m_bone_anim(P, u);
  }
  static void m_tur_anim(Rig P, Pose u) {
    var f = Kick(u.a, 0.4);
    var w = (u.a < 0.12 ? 0.0 : f);
    var t = u.t;
    P["aim"].ry = (u.a < 4.0 ? -u.aim : Math.Sin(t * 0.35) * 1.5);
    P["aim"].rz = (-w * 0.5) + (Math.Sin(t * 1.1) * 0.05);
    P["s1"].rz = (-w * 0.55) + (Math.Sin((t * 1.1) - 0.7) * 0.07);
    P["s2"].rz = (-w * 0.4) + (Math.Sin((t * 1.1) - 1.4) * 0.09);
    P["head"].rz = (w * 0.75) + (Math.Sin((t * 1.1) - 2.1) * 0.1);
    P["s1"].rx = Math.Sin(t * 0.7) * 0.07;
    P["s2"].rx = Math.Sin((t * 0.7) - 0.8) * 0.09;
    P["head"].s = (1.0 + (Max0(Math.Sin(t * 1.8)) * 0.04)) + (f * 0.16);
  }
  static void m_tur(Rig P, Pose u) {
    P["base"].s = 1.0 + (Math.Sin(u.t * 1.1) * 0.008);
    m_tur_anim(P, u);
  }
  static void m_pod(Rig P, Pose u) {
    var b = (Math.Sin(u.t * 3.1) * 0.5) + (Math.Sin(u.t * 6.2) * 0.3);
    P["sac"].s = 1.0 + (b * 0.06);
    P["sac"].rx = Nz(u.t, 3.0) * 0.16;
    P["sac"].rz = Nz(u.t, 8.0) * 0.16;
  }
  static void r_hq_old(Rig P, Pose u) {
    P["core"].ry = (Twitch(u.t, 3.0, 2.4) * 1.9) - 1.0;
    P["core"].rz = -0.5 + (Twitch(u.t, 8.0, 3.0) * 0.16);
    P["core"].y = Math.Sin(u.t * 1.1) * 0.05;
    P["core"].s = 1.0 + ((u.wk * Math.Sin(u.t * 9.0)) * 0.02);
    P["r1"].ry = u.t * 0.5;
    P["r1"].rx = 0.22 + (Math.Sin(u.t * 0.6) * 0.12);
    P["r2"].ry = -u.t * (0.7 + u.wk);
    P["r2"].rx = u.t * 0.9;
    P["mind"].ry = u.t * 1.1;
    P["mind"].y = Math.Sin(u.t * 1.3) * 0.1;
    P["mind"].s = 1.0 + (Math.Sin(u.t * 3.0) * 0.06);
  }
  static void r_hq_anim(Rig P, Pose u) {
    P["halo2"].ry = -u.t * 0.35;
    P["halo2"].rx = -0.16 + (Math.Sin(u.t * 0.47) * 0.1);
    P["halo3"].ry = u.t * 0.8;
    P["halo3"].y = Math.Sin(u.t * 0.9) * 0.12;
    P["needle3"].ry = u.t * 0.3;
  }
  static void r_hq(Rig P, Pose u) {
    r_hq_old(P, u);
    Grown(P["halo2"], u.tier - 2 + 1);
    Grown(P["halo3"], u.tier - 3 + 1);
    Grown(P["needle3"], u.tier - 3 + 1);
    r_hq_anim(P, u);
  }
  static void r_pow(Rig P, Pose u) {
    P["star"].s = (1.0 + (Math.Sin(u.t * 9.0) * 0.05)) + (Math.Sin(u.t * 23.0) * 0.03);
    P["star"].y = Math.Sin(u.t * 2.2) * 0.02;
    P["c0"].rx = u.t * 1.7;
    P["c0"].ry = u.t * 0.9;
    P["c1"].rz = -u.t * 2.3;
    P["c1"].ry = u.t * 1.3;
    P["base"].x = Math.Sin(u.t * 47.0) * 0.003;
  }
  static void r_line(Rig P, Pose u) {
    var v = u.belt;
    for (double i = 0.0; i < 3.0; i++) {
      var k = (v + (i / 3.0)) % 1.0;
      P["p" + i].x = -1.5 + (k * 3.0);
      P["p" + i].s = (Math.Min(Math.Min(1.0, k * 9.0), (1.0 - k) * 9.0) * (0.02 + (0.98 * u.wk))) + 0.001;
    }
    foreach (var i in new[] { 0.0, 1.0 }) {
      P["a" + i].ry = (Math.Sin((u.t * 2.1) + (i * 2.0)) * 0.5) * u.wk;
      P["a" + i].rx = ((Math.Sin((u.t * 3.4) + (i * 2.0)) * 0.18) + 0.1) * u.wk;
      P["b" + i].rx = (-0.5 * (1.0 - u.wk)) + ((Math.Sin((u.t * 6.8) + i) * 0.22) * u.wk);
    }
    var h = (v * 3.0) % 1.0;
    P["ham"].y = (u.wk * -((h > 0.86 ? (h - 0.86) / 0.14 : Max0(1.0 - (h * 3.0))))) * 0.62;
  }
  static void r_heavy(Rig P, Pose u) {
    P["bridge"].x = (Math.Sin(u.t * 0.5) * 0.35) * (0.2 + u.wk);
    P["hook"].z = (Math.Sin(u.t * 0.6) * 0.8) * (0.2 + u.wk);
    P["hook"].y = Math.Sin(u.t * 0.9) * 0.15;
    P["hook"].ry = u.t * 0.4;
    P["job"].s = 0.02 + ((0.98 * u.wk) * (0.9 + (Math.Sin(u.t * 1.3) * 0.02)));
    P["job"].ry = u.t * 0.25;
    foreach (var i in new[] { 0.0, 1.0 }) {
      P["w" + i].ry = (Math.Sin((u.t * 1.6) + (i * 2.0)) * 0.5) * (0.15 + u.wk);
      P["w" + i].rz = (Math.Sin((u.t * 3.1) + i) * 0.12) * u.wk;
    }
  }
  static void r_dock(Rig P, Pose u) {
    var o = u.wk * (0.45 + (Math.Sin(u.t * 0.9) * 0.35));
    P["fan"].ry = u.t * (0.6 + (u.wk * 10.0));
    for (double i = 0.0; i < 5.0; i++) {
      var a = (i * 1.257) + 0.3;
      P["p" + i].rz = -Math.Cos(a) * o;
      P["p" + i].rx = Math.Sin(a) * o;
    }
    P["ship"].s = 0.01 + (0.99 * u.wk);
    P["ship"].y = u.wk * (0.1 + (Math.Sin(u.t * 0.9) * 0.16));
    P["ship"].ry = -0.6 + (Math.Sin(u.t * 0.5) * 0.3);
    P["ship"].rx = Math.Sin(u.t * 1.1) * 0.08;
  }
  static void r_tur(Rig P, Pose u) {
    P["aim"].ry = (u.a < 4.0 ? -u.aim : Twitch(u.t, 4.0, 2.0) * 2.2);
    P["gun"].x = -Kick(u.a, 0.3) * 0.2;
    P["gun"].rz = (u.a < 4.0 ? 0.06 : Twitch(u.t, 7.0, 2.0) * 0.12);
    P["dish"].ry = u.t * 3.2;
  }
  static void r_silo(Rig P, Pose u) {
    var k = u.load;
    var o = Math.Min(1.0, k * 5.0);
    var up = Max0(k - 0.16) / 0.84;
    P["dl"].rz = o * 1.75;
    P["dr"].rz = -o * 1.75;
    P["rocket"].y = -2.75 + (up * 2.95);
    P["rocket"].s = (k < 0.05 ? 0.01 : 1.0);
    P["rocket"].ry = up * 3.0;
    P["lamp"].s = (k >= 1.0 ? 1.4 + (Math.Abs(Math.Sin(u.t * 5.0)) * 0.9) : 1.0);
    P["arm"].ry = (1.0 - Math.Min(1.0, Max0(k - 0.7) / 0.3)) * 1.3;
    for (double i = 0.0; i < 4.0; i++) {
      var q = (i * 1.571) + 0.785;
      var w = ((1.0 - (Max0(k - 0.3) / 0.7)) * 0.32) + (Math.Sin((u.t * 0.8) + i) * 0.01);
      P["k" + i].rz = -Math.Cos(q) * w;
      P["k" + i].rx = Math.Sin(q) * w;
    }
  }
  static void e_hq_old(Rig P, Pose u) {
    var o = u.unfold;
    P["gear"].y = (1.0 - Ss(o, 0.0, 0.12)) * 0.62;
    P["bridge"].y = -(1.0 - Ss(o, 0.12, 0.42)) * 0.74;
    P["ramp"].s = Math.Max(0.001, Ss(o, 0.3, 0.4));
    P["ramp"].rz = (1.0 - Ss(o, 0.35, 0.6)) * 1.1;
    Rise(P["yard"], Ss(o, 0.55, 0.8), 1.4);
    P["mast"].s = Math.Max(0.001, Ss(o, 0.45, 0.7));
    P["dish"].s = Math.Max(0.001, Ss(o, 0.7, 0.95));
    P["dish"].ry = u.t * 0.8;
  }
  static void e_hq_anim(Rig P, Pose u) {
    var o = u.unfold;
    var k = u.grow;
    var f = Ss(o, 0.3, 0.7) * Ss(k, 0.12, 0.85);
    var up = Ss(o, 0.5, 0.9) * Ss(k, 0.08, 0.62);
    if (u.tier > 1.9) {
      P["fin2a"].rx = (2.05 * (1.0 - f)) + (Math.Sin(u.t * 0.5) * 0.008);
      P["fin2b"].rx = -P["fin2a"].rx;
      P["fin2a"].s = P["fin2b"].s = Math.Max(0.001, Ss(k, 0.0, 0.14));
      P["bay2"].s = Math.Max(0.001, Ss(k, 0.7, 0.9));
    }
    if (u.tier > 2.9) {
      P["spire3"].s = 1.0;
      Rise(P["spire3"], up, 2.3);
      P["ring3"].s = Math.Max(0.001, Ss(k, 0.66, 0.95) * Ss(o, 0.85, 1.0));
      P["ring3"].ry = u.t * 0.9;
      P["ring3"].rx = Math.Sin(u.t * 0.7) * 0.16;
      P["ring3"].y = Math.Sin(u.t * 1.1) * 0.16;
    }
  }
  static void e_hq(Rig P, Pose u) {
    e_hq_old(P, u);
    Grown(P["fin2a"], u.tier - 2 + 1);
    Grown(P["fin2b"], u.tier - 2 + 1);
    Grown(P["bay2"], u.tier - 2 + 1);
    Grown(P["spire3"], u.tier - 3 + 1);
    Grown(P["ring3"], u.tier - 3 + 1);
    e_hq_anim(P, u);
  }
  static void e_sup(Rig P, Pose u) {
    var o = u.unfold;
    var w = Math.Max(0.001, Ss(o, 0.62, 0.8));
    Fan(P, u, 5.0, 0.31);
    for (double i = 0.0; i < 3.0; i++) {
      Rise(P["cell" + i], Ss(o, 0.2 + (i * 0.04), 0.36 + (i * 0.04)), 0.5);
    }
    Rise(P["mast"], Ss(o, 0.28, 0.48), 1.1);
    P["mast2"].y = -(1.0 - Ss(o, 0.46, 0.62)) * 0.85;
    P["sunL"].rx = (1.0 - Ss(o, 0.72, 0.95)) * 1.5;
    P["sunR"].rx = -(1.0 - Ss(o, 0.72, 0.95)) * 1.5;
    P["wings"].s = Math.Max(0.001, Ss(o, 0.5, 0.64));
    P["wings"].ry = 0.5 + (Math.Sin(u.t * 0.12) * 0.35);
    P["sunL"].rz = P["sunR"].rz = -0.5 - (Math.Sin(u.t * 0.17) * 0.12);
    P["gond"].ry = (Math.Sin(u.t * 0.23) * 0.5) + 0.5;
    P["gond"].s = w;
    P["rotor"].rx = (u.t * (2.6 + (Math.Sin(u.t * 0.4) * 0.7))) * w;
  }
  static void e_bar(Rig P, Pose u) {
    var v = (u.belt) * 1.4;
    var k = v % 1.0;
    var o = u.unfold;
    var up = Ss(o, 0.34, 0.58);
    Fan(P, u, 4.0, 0.785);
    Rise(P["house"], Ss(o, 0.2, 0.42), 2.35);
    Rise(P["mast"], up, 1.95);
    Rise(P["car"], up, 1.95);
    Rise(P["deco"], Ss(o, 0.84, 1.0), 1.0);
    P["pad"].s = Math.Max(0.001, Ss(o, 0.72, 0.86));
    P["car"].ry = ((u.t * 0.12) + (Math.Floor(v) * 1.2566)) + (Math.Min(1.0, k * 4.0) * 1.2566);
    for (double i = 0.0; i < 5.0; i++) {
      var p = P.Find("c" + i);
      var q = Ss(o, 0.56 + (i * 0.05), 0.68 + (i * 0.05));
      p.rz = Math.Sin((u.t * 1.5) + i) * 0.025;
      p.x = (-Math.Cos(i * 1.2566) * 0.5) * (1.0 - q);
      p.z = (-Math.Sin(i * 1.2566) * 0.5) * (1.0 - q);
      p.y = 0.1 * (1.0 - q);
      p.s = 0.4 + (0.6 * q);
    }
    P["fly"].y = (k < 0.5 ? k * 0.1 : (Math.Pow(k - 0.5, 2.4)) * 30.0);
    P["fly"].s = ((u.wk > 0.3 && k > 0.2) ? (Math.Min(1.0, (k - 0.2) * 6.0) * Math.Min(1.0, (1.0 - k) * 8.0)) + 0.001 : 0.001);
    P["fly"].ry = u.t * 2.0;
    P["ring"].y = (((u.t * 0.8) % 1.0) * 0.6) * u.wk;
    P["ring"].s = Math.Max(0.001, Ss(o, 0.86, 1.0)) * (1.0 - ((((u.t * 0.8) % 1.0) * 0.3) * u.wk));
  }
  static void e_tech(Rig P, Pose u) {
    var o = u.unfold;
    var up = Ss(o, 0.2, 0.48);
    var wide = Ss(o, 0.46, 0.72);
    Fan(P, u, 3.0, 1.57);
    Rise(P["mast"], up, 1.75);
    P["dish"].ry = ((Math.Sin(u.t * 0.3) * 1.6) + ((u.wk * Math.Sin(u.t * 0.8)) * 0.5)) * wide;
    P["dish"].rz = (-0.5 + (Math.Sin(u.t * 0.43) * 0.18)) * wide;
    P["dish"].s = 0.28 + (0.72 * wide);
    Rise(P["dish"], up, 1.95);
    Rise(P["table"], Ss(o, 0.56, 0.72), 0.9);
    Rise(P["aux"], Ss(o, 0.68, 0.86), 1.6);
    P["globe"].ry = u.t * (0.5 + (u.wk * 1.6));
    P["globe"].rz = 0.4;
    P["globe"].y = Math.Sin(u.t * 1.4) * 0.04;
    P["globe"].s = Math.Max(0.001, Ss(o, 0.82, 0.92));
    P["moon"].ry = -u.t * 1.3;
    P["moon"].rz = 0.35;
    P["moon"].s = Math.Max(0.001, Ss(o, 0.9, 1.0));
  }
  static void e_fac(Rig P, Pose u) {
    var w = u.wk;
    var o = u.unfold;
    var up = Ss(o, 0.2, 0.42);
    var apart = Ss(o, 0.42, 0.64);
    Fan(P, u, 4.0, 0.0);
    for (double i = 0.0; i < 4.0; i++) {
      Rise(P["h" + i], up, 1.95);
      P["h" + i].x = (0.66 - (i * 0.44)) * (1.0 - apart);
    }
    Rise(P["dl"], up, 1.95);
    Rise(P["dr"], up, 1.95);
    P["dl"].x = P["dr"].x = -0.66 * (1.0 - apart);
    P["dl"].z = -w * 0.62;
    P["dr"].z = w * 0.62;
    P["ramp"].rz = 1.5 * (1.0 - Ss(o, 0.68, 0.84));
    P["ramp"].s = Math.Max(0.001, Ss(o, 0.62, 0.7));
    Rise(P["aux"], Ss(o, 0.82, 0.98), 1.0);
    P["tank"].s = 0.01 + (0.99 * w);
    P["tank"].y = (Math.Sin(u.t * 1.4) * 0.06) + 0.06;
    P["tank"].ry = Math.Sin(u.t * 0.5) * 0.2;
    P["tank"].x = -0.7 * (1.0 - w);
    P["coil"].s = Math.Max(0.001, Ss(o, 0.64, 0.78));
    P["coil"].ry = u.t * (0.5 + (w * 4.0));
    P["coil"].y = Math.Sin(u.t * 1.7) * 0.04;
    P["arm"].s = Math.Max(0.001, Ss(o, 0.74, 0.88));
    P["arm"].ry = Math.Sin(u.t * 0.7) * 0.5;
    P["arm"].rz = (-0.1 + ((w * Math.Sin(u.t * 3.0)) * 0.18)) + (1.4 * (1.0 - Ss(o, 0.8, 0.95)));
  }
  static void e_port(Rig P, Pose u) {
    var o = u.unfold;
    var k = (u.t * 0.5) % 1.0;
    var on = Math.Max(0.001, Ss(o, 0.9, 1.0));
    Fan(P, u, 6.0, 0.0);
    for (double i = 0.0; i < 2.0; i++) {
      Rise(P["f" + i], Ss(o, 0.2 + (i * 0.05), 0.46 + (i * 0.05)), 2.6);
      P["g" + i].rz = -2.5 * (1.0 - Ss(o, 0.48 + (i * 0.05), 0.74 + (i * 0.05)));
      P["d" + i].ry = (u.t * (((i) != 0 ? -0.9 : 0.7))) + (i * 2.0);
      P["d" + i].y = Math.Sin((u.t * 1.9) + (i * 2.0)) * 0.3;
      P["d" + i].s = on;
    }
    Rise(P["house"], Ss(o, 0.66, 0.84), 1.9);
    Rise(P["deco"], Ss(o, 0.84, 1.0), 1.0);
    P["ship"].y = Math.Sin(u.t * 0.8) * 0.1;
    P["ship"].s = 0.02 + (0.98 * u.wk);
    P["ship"].rx = Math.Sin(u.t * 0.6) * 0.05;
    P["beam"].y = k * 1.7;
    P["beam"].s = on * (1.0 - (k * 0.45));
  }
  static void e_tur(Rig P, Pose u) {
    var o = u.unfold;
    Fan(P, u, 3.0, 0.52);
    Rise(P["neck"], Ss(o, 0.2, 0.42), 0.95);
    P["aim"].ry = (u.a < 4.0 ? -u.aim : Math.Sin(u.t * 0.5) * 2.0);
    P["aim"].y = Math.Sin(u.t * 1.8) * 0.05;
    Rise(P["aim"], Ss(o, 0.36, 0.64), 1.75);
    P["gun"].x = (-Kick(u.a, 0.25) * 0.18) - (0.6 * (1.0 - Ss(o, 0.66, 0.86)));
    P["halo"].ry = u.t * ((u.a < 4.0 ? 6.0 : 0.8));
    P["halo"].y = Math.Sin((u.t * 1.8) + 1.0) * 0.05;
    P["halo"].s = Math.Max(0.001, Ss(o, 0.84, 1.0));
  }
  static void s_yard(Rig P, Pose u) {
    var w = u.wk;
    P["bridge"].x = (Math.Sin(u.t * 0.5) * 1.7) * (0.25 + (0.75 * w));
    P["trolley"].z = (Math.Sin((u.t * 0.83) + 1.0) * 1.1) * (0.2 + (0.8 * w));
    P["hook"].y = -0.1 - (((1.0 + Math.Sin(u.t * 1.2)) * 0.3) * w);
    P["hook"].rx = Math.Sin(u.t * 2.1) * 0.07;
  }
  static void m_womb_anim(Rig P, Pose u) {
    for (double i = 0.0; i < 8.0; i++) {
      var a = (i * 0.785) + 0.39;
      var k = ((-0.12 + (u.wk * 0.42)) + (Math.Sin((u.t * 1.1) + i) * 0.03)) + (Lub(u.t) * 0.03);
      P["r" + i].rz = -Math.Cos(a) * k;
      P["r" + i].rx = Math.Sin(a) * k;
    }
    foreach (var (i, n) in new (double, string)[] { (0.0, "a"), (1.0, "b"), (2.0, "c"), (3.0, "d") }) {
      Writhe(P, n, 5.0, u.t + (i * 2.7), 1.0 + (u.wk * 0.6), 0.17);
    }
  }
  static void m_womb(Rig P, Pose u) {
    P["base"].s = 1.0 + (Math.Sin(u.t * 1.1) * 0.008);
    m_womb_anim(P, u);
  }
  static void r_forge(Rig P, Pose u) {
    var k = u.wk;
    for (double i = 0.0; i < 4.0; i++) {
      var a = (i * 1.571) + 0.785;
      var q = Twitch(u.t, (i * 3.0) + 1.0, 0.8) * k;
      var z = Twitch(u.t, (i * 3.0) + 2.0, 0.6) * k;
      P["A" + i].ry = q * 0.35;
      P["B" + i].rz = Math.Cos(a) * ((0.25 - (k * 0.35)) + (z * 0.3));
      P["B" + i].rx = -Math.Sin(a) * ((0.25 - (k * 0.35)) + (z * 0.3));
      P["C" + i].rz = (Math.Cos(a) * z) * 0.5;
      P["C" + i].rx = (-Math.Sin(a) * z) * 0.5;
    }
    P["halo"].y = k * (((u.made) * 4.6) + (Math.Sin(u.t * 2.4) * 0.22));
    P["halo"].ry = u.t * (0.3 + k);
  }
  static void e_dock(Rig P, Pose u) {
    var o = u.unfold;
    Fan(P, u, 8.0, 0.0);
    P["hoop"].y = ((Math.Abs(((u.t * 0.22) % 2.0) - 1.0) - 0.5) * 2.4) * u.wk;
    P["hoop"].s = Math.Max(0.001, Ss(o, 0.78, 0.94) * (1.0 + (Math.Sin(u.t * 1.3) * 0.01)));
    Rise(P["deco"], Ss(o, 0.86, 1.0), 1.0);
    for (double i = 0.0; i < 4.0; i++) {
      P["f" + i].ry = -0.785 - (i * 1.5708);
      Rise(P["f" + i], Ss(o, 0.2 + (i * 0.03), 0.44 + (i * 0.03)), 2.65);
      P["g" + i].rz = 2.52 * (1.0 - Ss(o, 0.46 + (i * 0.04), 0.7 + (i * 0.04)));
      P["d" + i].ry = ((u.t * (((i % 2.0) != 0 ? -0.6 : 0.5))) * (0.4 + u.wk)) + (i * 1.57);
      P["d" + i].y = Math.Sin((u.t * 1.1) + (i * 1.9)) * (0.3 + (0.6 * u.wk));
      P["d" + i].s = Math.Max(0.001, Ss(o, 0.92, 1.0));
    }
  }
  static void fx_root(Rig P, Pose u) {
    P["a"].rx = Math.Sin(u.t * 1.3) * 0.14;
    P["b"].rz = (Math.Sin(u.t * 1.7) * 0.25) - 0.1;
    P["c"].rz = (Math.Sin((u.t * 2.1) + 1.0) * 0.4) - 0.3;
    P["d"].rz = (Math.Sin((u.t * 2.6) + 2.0) * 0.5) - 0.4;
  }
  static void m_tree_anim(Rig P, Pose u) {
    var b = Lub(u.t * 0.5);
    var w = u.wk;
    P["live"].rz = (Math.Sin(u.t * 0.6) * 0.014) - (b * 0.004);
    P["live"].rx = Nz(u.t * 0.4, 3.0) * 0.02;
    P["live"].s = 1.0 + (b * 0.01);
    P["dead"].rz = Math.Sin((u.t * 0.43) + 1.0) * 0.008;
    P["dead"].rx = Nz(u.t * 0.9, 7.0) * 0.012;
    P["sap"].s = (0.8 + (b * 0.06)) + (w * 0.5);
    P["sap"].y = (-w * 0.5) + (Math.Sin(u.t * 1.3) * 0.04);
    P["sap"].ry = u.t * 0.2;
    P["fly"].ry = u.t * 0.35;
    P["fly"].y = Math.Sin(u.t * 0.7) * 0.3;
    P["souls"].ry = -u.t * (0.3 + (w * 0.5));
    P["souls"].y = (Math.Sin(u.t * 0.5) * 0.35) + (Max0(Math.Sin(u.t * 0.23)) * 0.4);
    P["souls"].s = 0.95 + (Math.Sin(u.t * 0.9) * 0.05);
  }
  static void m_tree(Rig P, Pose u) {
    P["base"].s = 1.0 + (Math.Sin(u.t * 1.1) * 0.008);
    m_tree_anim(P, u);
  }
  static void x_seal(Rig P, Pose u) {
    P["rot"].rx = u.t * 7.0;
  }
  static void x_train(Rig P, Pose u) {
    for (double i = 0.0; i < 4.0; i++) {
      P[$"w{i}"].rz = -u.w * 2.6;
    }
    P["base"].y = Math.Sin(u.t * 9.0) * 0.012;
  }
  static void x_mast(Rig P, Pose u) {
    P["dish"].ry = Math.Sin(u.t * 0.35) * 1.9;
    P["ear"].ry = u.t * 0.9;
    P["dish"].rz = (Math.Sin(u.t * 0.5) * 0.06) - (0.1 * (1.0 - u.wk));
  }
  static void x_rig(Rig P, Pose u) {
    var a = u.t * 1.6;
    P["crank"].rz = -a;
    P["beam"].rz = Math.Sin(a) * 0.2;
    P["rod"].x = Math.Cos(a) * 0.2;
    P["rod"].y = -Math.Sin(a) * 0.2;
    P["rod"].s = ((0.72 - (Math.Sin(a) * 0.02)) + (Math.Sin(a) * 0.22)) - 0.02;
    P["rod"].rz = Math.Cos(a) * 0.22;
  }
  static void c_ash(Rig P, Pose u) {
    var w = u.w * 7.0;
    var m = u.mv;
    var run = u.aim;
    var eat = (1.0 - m) * u.wk;
    foreach (var (k, q) in new (string, double)[] { ("al", 0.0), ("br", 0.3 + (run * 0.2)), ("ar", Math.PI - (run * 2.5)), ("bl", (Math.PI + 0.3) - (run * 2.2)) }) {
      P[k].rz = (Math.Sin(w + q) * (0.55 + (run * 0.35))) * m;
      P[k + "d"].rz = ((((k[0] == 'b' ? 1.0 : -1.0)) * Max0(Math.Sin((w + q) + 1.4))) * (0.7 + (run * 0.5))) * m;
    }
    P["body"].y = (Math.Abs(Math.Sin(w)) * (0.03 + (run * 0.1))) * m;
    P["body"].rz = ((Math.Sin(w + 0.6) * run) * 0.12) * m;
    P["neck"].rz = (((-eat * 1.75) + ((Math.Sin(w) * 0.1) * m)) + ((run * 0.25) * m)) + (Math.Sin(u.t * 0.7) * 0.05);
    P["head"].rz = (eat * (0.75 + (Math.Sin(u.t * 6.0) * 0.08))) - ((run * 0.2) * m);
    P["neck"].ry = (((1.0 - m) * (1.0 - eat)) * Math.Sin(u.t * 0.45)) * 0.6;
  }
  static void c_vulture(Rig P, Pose u) {
    var f = u.fire;
    var beat = Math.Sin(u.w * 11.0) * ((Math.Sin((u.t * 0.8) + (u.w * 0.05)) > -0.2 ? 1.0 : 0.15));
    foreach (var (n, s) in new (string, double)[] { ("wl", 1.0), ("wr", -1.0) }) {
      P[n].rx = (s * f) * ((beat * 0.65) + 0.12);
      P[n + "d"].rx = (s * f) * ((Math.Sin((u.w * 11.0) - 0.9) * 0.5) * Math.Abs(beat));
      P[n].ry = (-s * (1.0 - f)) * 1.35;
      P[n + "d"].ry = (-s * (1.0 - f)) * 0.3;
    }
    P["head"].rz = ((-(1.0 - f) * u.wk) * Max0(Math.Sin(u.t * 9.0))) * 1.3;
    P["body"].y = (f * beat) * -0.03;
  }
  static void c_ray(Rig P, Pose u) {
    foreach (var (n, s) in new (string, double)[] { ("wl", 1.0), ("wr", -1.0) }) {
      P[n].rx = (s * Math.Sin(u.w * 3.0)) * 0.4;
      P[n + "d"].rx = (s * Math.Sin((u.w * 3.0) - 0.8)) * 0.55;
    }
    P["body"].rz = Math.Sin((u.w * 3.0) - 1.0) * 0.07;
  }
  static void c_scorp(Rig P, Pose u) {
    for (double i = 0.0; i < 3.0; i++) {
      foreach (var s in new[] { "l", "r" }) {
        var q = ((u.w * 26.0) + (i * 2.1)) + ((s == "l" ? 3.1 : 0.0));
        P[("l" + i) + s].ry = (Math.Sin(q) * 0.5) * u.mv;
        P[("l" + i) + s].rx = ((Max0(Math.Sin(q + 1.5)) * 0.25) * u.mv) * ((s == "l" ? 1.0 : -1.0));
      }
    }
  }
}
