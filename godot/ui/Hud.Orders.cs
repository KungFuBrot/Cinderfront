using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;
using static System.Math;

namespace Cinderfront;

/// <summary>What a click means: moving, attacking, gathering, building, abilities.</summary>
public sealed partial class Hud {
  const int Yellow = 0xffd84a, Green = 0x5dff6a, Red = 0xff4030, Cyan = 0x66ccff;
  static double Hyp(double x, double y) => Sqrt(x * x + y * y);
  void Err(string t) => sim.Err(pl, t);
  /// <summary>Every command goes through here: at once, or, against a friend, over the line and a moment later on both machines.</summary>
  bool Give(Act a) {
    if (game.Wire is not Net.Lockstep l) return sim.Run(pl, a);
    l.Give(a);
    return true;
  }
  bool Order(IEnumerable<int> us, Do t, bool q = false, double x = 0, double y = 0, int id = 0, string how = "")
    => Give(new Act { what = Ask.Order, order = t, ids = us.ToArray(), target = id, s = how, x = x, y = y, queue = q });
  bool Afford(double[] c) {
    if (P.res[0] < c[0]) { Err("Not enough ore"); return false; }
    if (P.res[1] < c[1]) { Err($"Not enough {Data.Factions[P.f].second}"); return false; }
    return true;
  }

  // Right click with workers or a main building: a resource wins over whoever stands in front of it
  Entity? ResourceAt(Vector2 at) => Pick(at, e => e.kind == Kind.Node ? e.t != "post" : e.def.gas && e.pl == pl && e.prog >= 1);
  // Survivor workers can do something with a wreck: drive it again if that is possible and paid for, otherwise strip it
  Remains? WreckAt((double x, double y) g) {
    if (P.f != 's' || !Ents().Exists(e => e.pl == pl && e.Unit && e.def.worker)) return null;
    double Far(Remains r) => Hyp(r.x - g.x, r.y - g.y);
    return sim.remains.Where(r => r.mech && r.v > .01 && (view.Lit(r.x, r.y) || r.seen) && Far(r) < Data.All[r.def!].r + .7).MinBy(Far);
  }
  void Salvage(Remains r, string? how, bool q) {
    Def d = Data.All[r.def!];
    double[] c = Sim.FixCost(d);
    List<int> w = Mine().Where(e => e.def.worker).Select(e => e.id).ToList();
    if (w.Count == 0) return;
    if (how == "fix" && !Data.Drivable(d)) { Err("Too far gone: this one can only be stripped"); return; }
    if (how == "fix" && !Afford(c)) return;
    how ??= Data.Drivable(d) && P.res[0] >= c[0] && P.res[1] >= c[1] ? "fix" : "strip";
    Order(how == "fix" ? w.Take(1) : w, Do.Salvage, q, id: r.id, how: how);
    Done(r.x, r.y, Yellow);
    Speak(false);
  }
  void Done(double x, double y, int c) { view.Mark(x, y, c); Sound.Play("order"); }

  /// <summary>A right click: the most sensible thing to do there.</summary>
  void Smart((double x, double y) g, Entity? t, bool q) {
    List<Entity> es = Mine();
    if (es.Count == 0) return;
    List<int> us = es.Where(e => e.Unit).Select(e => e.id).ToList();
    if (t?.t == "post") { // soldiers go and take it; everybody else only walks there
      g = sim.Beside(t, es[0].x, es[0].y);
      t = null;
      if (us.Exists(i => sim.Holds(sim.Get(i)!))) {
        Order(us, Do.Attackmove, q, g.x, g.y);
        Done(g.x, g.y, 0xffc040);
        Speak(false, true);
        return;
      }
      if (us.Count > 0) Err("Only soldiers on the ground can hold an outpost");
    }
    bool node = t?.kind == Kind.Node, well = t is { Building: true } && t.def.gas;
    if (us.Count == 0) {
      var (x, y) = node ? (t!.x, t.y) : g;
      Give(new Act { what = Ask.Rally, ids = es.Where(b => Data.Trains(b.def.id).Count > 0).Select(b => b.id).ToArray(), x = x, y = y, target = node || well ? t!.id : 0 });
      Done(x, y, Yellow);
      return;
    }
    Sound.Play("order");
    if (t != null && sim.Hostile(pl, t.pl) && !t.def.inert) {
      Order(us, Do.Attack, q, id: t.id);
      view.Mark(t.x, t.y, Red);
      Speak(false, true);
      return;
    }
    if (node || (well && t!.pl == pl && t.prog >= 1)) {
      if (node && t!.t == "gas") { Err($"Build this first: {Data.All[Data.Factions[P.f].gas].n}"); return; }
      if (well && t!.def.auto) { Err("The tap works on its own"); return; }
      Order(us, Do.Gather, q, id: t!.id);
      view.Mark(t.x, t.y, Green);
      return;
    }
    if (t != null && t.pl == pl && P.f == 's' && (t.hp < t.hpMax || t.prog < 1) && (t.Building || t.def.Has(Tag.Mech))) {
      List<int> w = us.FindAll(i => sim.Get(i)!.def.worker && i != t.id);
      if (w.Count > 0) {
        Order(w, Do.Repair, q, id: t.id);
        view.Mark(t.x, t.y, Yellow);
        return;
      }
    }
    if (t is { Unit: true } && t.pl == pl && !us.Contains(t.id)) { Order(us, Do.Follow, q, id: t.id); return; }
    Order(us, Do.Move, q, g.x, g.y);
    view.Mark(g.x, g.y, Green);
    Speak(false);
  }

  /// <summary>A left click while a command waits for its target.</summary>
  void Target((double x, double y) g, Entity? t, bool q) {
    Mode m = mode!;
    List<int> us = Mine().Where(e => e.Unit || m.t == "ability").Select(e => e.id).ToList();
    switch (m.t) {
      case "place": {
        Def d = Data.All[m.def];
        if (lab!.Place(d, d.building ? GhostAt(d) : g, q) && d.building && !q) mode = null;
        return;
      }
      case "build": {
        Def d = Data.All[m.def];
        var (x, y) = GhostAt(d);
        if (Unfit(d, x, y) is string why) { Err(why); return; }
        int Jobs(Entity e) => e.q.Count(o => o.t == Do.Build) + (e.q is [{ t: Do.Repair } o, ..] && sim.Get(o.id)?.prog < 1 ? 1 : 0);
        Entity? w = Mine().Where(e => e.def.worker).OrderBy(Jobs).ThenBy(e => Hyp(e.x - x, e.y - y)).FirstOrDefault();
        if (w == null) { mode = null; return; }
        if (!Afford(d.cost) || !Give(new Act { what = Ask.Build, ids = [w.id], s = d.id, x = x, y = y, queue = q })) return;
        Sound.Play("order");
        if (!q) { mode = null; page = ""; }
        return;
      }
      case "land":
        if (Flying(m.def) is Entity up) {
          var (hx, hy) = GhostAt(Data.All[m.def]);
          if (Unfit(Data.All[m.def], hx, hy) is string no) { Err(no); return; }
          if (Give(new Act { what = Ask.Land, ids = [up.id], x = hx, y = hy, queue = q })) Done(hx, hy, Green);
        }
        mode = null;
        return;
      case "strip" or "fix":
        if (WreckAt(g) is not Remains r) { Err("Click a wreck"); return; }
        Salvage(r, m.t, q);
        if (!q) mode = null;
        return;
      case "ability":
        Give(new Act { what = Ask.Use, ids = [.. us], s = m.ab, x = g.x, y = g.y, queue = q });
        if (!game.Talking) {
          if (m.ab == "snipe") Voice.Say("e_rail", "n", true);
          if (m.ab == "strike") Voice.Say("e_rail", "k", true);
          if (m.ab == "jump") Voice.Say("e_dread", "j", true);
          if (m.ab == "sunfall") Voice.Say("r_silo", "k", true);
        }
        Done(g.x, g.y, Cyan);
        if (!q) mode = null;
        return;
      case "favour":
        if (!view.Lit(g.x, g.y)) { Err("You have to see the target"); return; }
        if (!Give(new Act { what = Ask.Favour, s = m.ab, x = g.x, y = g.y })) return;
        Done(g.x, g.y, Cyan);
        mode = null;
        return;
    }
    if (t?.t == "post" && us.Count > 0) g = sim.Beside(t, sim.Get(us[0])!.x, sim.Get(us[0])!.y);
    bool attack = m.t == "amove";
    if (attack && t != null && sim.Hostile(pl, t.pl)) Order(us, Do.Attack, q, id: t.id);
    else if (m.t == "repair") {
      if (t != null && t.pl == pl) Order(us, Do.Repair, q, id: t.id);
    } else Order(us, attack ? Do.Attackmove : Do.Patrol, q, g.x, g.y);
    Done(g.x, g.y, attack ? Red : Green);
    Speak(false, attack);
    if (!q) mode = null;
  }

  // The selected house of this kind that is in the air
  Entity? Flying(string house) => Mine().Find(e => e.def.house == house);
  // Buildings snap to the grid, taps to the nearest well
  (double x, double y) GhostAt(Def d) {
    var g = view.Ground(Mouse);
    if (d.gas && sim.list.Where(e => e.kind == Kind.Node && e.t == "gas" && e.cover == 0 && !e.dead).MinBy(e => Hyp(e.x - g.x, e.y - g.y)) is Entity n && Hyp(n.x - g.x, n.y - g.y) < 3) return (n.x, n.y);
    double o = d.size % 2 != 0 ? .5 : 0;
    return (Core.M.Round(g.x - o) + o, Core.M.Round(g.y - o) + o);
  }
  // Buildings that workers are going to put up: all of them, or only those of the selected workers
  IEnumerable<(Def d, double x, double y)> Planned(bool all) => (all ? sim.Units(pl, u => u.def.worker) : Mine().FindAll(e => e.Unit)).SelectMany(u => u.q).Where(o => o.t == Do.Build)
    .Select(o => (Data.All[o.def!], o.x, o.y));
  // Why something cannot be built there: the rules, or another plan that is in the way
  string? Unfit(Def d, double x, double y) => sim.CanPlace(pl, d.id, x, y, false, mode?.t == "land" ? Flying(d.id)?.id ?? 0 : 0)
    ?? (Planned(true).Any(p => Max(Abs(p.x - x), Abs(p.y - y)) < (p.d.size + d.size) / 2.0 - .01) ? "Something is planned here already" : null);

  /// <summary>One of the favours was asked for: do it at once, or let the player point at a place.</summary>
  void AskFavour(Ability A) {
    if (P.watch) return;
    Sound.Play("click");
    if (mode?.ab == A.id) { mode = null; return; }
    if (P.tier < A.tier || P.Ready(A.id) > sim.tick || P.res[1] < A.en) {
      if (Give(new Act { what = Ask.Favour, s = A.id })) Sound.Play("order");
      return;
    }
    mode = new Mode { t = "favour", ab = A.id };
  }
  void OnMap(InputEvent e) {
    if (e is InputEventMouseButton { ButtonIndex: MouseButton.Left or MouseButton.Right } b) {
      if (!b.Pressed) { mapDrag = false; return; }
      var g = MapSpot(b.Position);
      if (b.ButtonIndex == MouseButton.Right) Smart(g, null, b.ShiftPressed);
      else if (mode != null && mode.t is not ("build" or "place" or "land")) Target(g, null, b.ShiftPressed);
      else { mapDrag = true; Center(g.x, g.y); }
    } else if (e is InputEventMouseMotion m && mapDrag) { var g = MapSpot(m.Position); Center(g.x, g.y); }
  }
  (double x, double y) MapSpot(Vector2 p) => (Clamp(p.X / minimap.Size.X * sim.N, 1, sim.N - 1), Clamp(p.Y / minimap.Size.Y * sim.N, 1, sim.N - 1));
}
