using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>Computer opponent, part: scouting, defence, attack, and the small tricks in a fight.</summary>
public partial class Ai {
  // Where to go
  protected virtual (double x, double y) Enemy() {
    if (L.target is var (tx, ty)) return (tx, ty);
    List<Entity> known = s.list.FindAll(e => e.kind == Kind.Building && s.Hostile(pl, e.pl) && !s.players[e.pl].wild && e.uid == null
      && (e.spot >> pl & 1) != 0 && !e.def.inert);
    var from = front ?? home;
    if (known.Best((a, b) => Dist(a, from) - Dist(b, from)) is Entity k) return (k.x, k.y);
    // buildings before units
    Entity? any = s.list.FindAll(e => e.kind != Kind.Node && s.Hostile(pl, e.pl) && !s.players[e.pl].wild && !e.def.inert)
      .Best((a, b) => (a.kind == Kind.Building ? 0 : 1) - (b.kind == Kind.Building ? 0 : 1));
    return any != null ? (any.x, any.y) : (s.N / 2.0, s.N / 2.0);
  }
  protected (double x, double y) RallyPoint() {
    if (rp is var (ox, oy) && s.tick - rpAt < 900) return (ox, oy);
    var e = Enemy();
    Entity? near = s.Builds(pl, b => b.def.hq).Best((a, b) => Dist(a, e) - Dist(b, e));
    var h = near != null ? (near.x, near.y) : home;
    // in front of the house, best on an edge from which one can shoot down
    double a = M.Atan2(e.y - h.y, e.x - h.x), x = h.x + M.Cos(a) * 7, y = h.y + M.Sin(a) * 7, top = 0;
    if (L.wise) for (int r = 7; r <= 12; r++) foreach (double o in new[] { 0, .3, -.3, .6, -.6 }) {
      double X = h.x + M.Cos(a + o) * r, Y = h.y + M.Sin(a + o) * r;
      if (s.Blocked(X, Y) || s.Height(X, Y) < s.Height(h.x, h.y) - .3) continue;
      double drop = s.Height(X, Y) - s.Height(X + M.Cos(a + o) * 4, Y + M.Sin(a + o) * 4), v = (drop > High.Step ? 3 : 0) - Math.Abs(o) * 2 - r * .05;
      if (v > top) { top = v; x = X; y = Y; }
    }
    (x, y) = s.FreeSpot(x, y);
    rp = (x, y);
    rpAt = s.tick;
    foreach (Entity b in s.Builds(pl)) if (b.rally != null) b.rally = new Rally { x = x, y = y };
    return (x, y);
  }

  // Remember which enemies were seen, and where
  void Scout() {
    int T = s.tick;
    byte[] V = s.players[pl].vis;
    foreach (Entity e in s.list) if (e.kind == Kind.Unit && !e.dead && s.Hostile(pl, e.pl) && !s.players[e.pl].wild && !e.def.worker && !e.def.inert
        && V[s.Ci(e.x, e.y)] != 0)
      seen[e.id] = new Memory { t = T, d = e.def, m = Might(e), x = e.x, y = e.y };
    // an army that has just bled is an army to strike at
    slain *= .985;
    foreach (var (id, r) in seen.ToArray()) if (T - r.t < 40 && s.Get(id) == null) { slain += r.m; seen.Remove(id); }
    // long ago, or gone when we looked again
    if (T % 100 < 10) foreach (var (id, r) in seen.ToArray()) if (T - r.t > 2400 || V[s.Ci(r.x, r.y)] != 0 && T - r.t > 60) seen.Remove(id);
  }
  // Time for another base? Not while an attack is expected that we could not stop
  bool Safe() {
    if (!L.wise || L.passive || s.tick > 7.5 * 1200 || slain > 6) return true;
    double m = Sum(s.Units(pl, Fights), Might);
    return s.tick > 4 * 1200 && m > Math.Max(FoePower() * 1.1, s.tick / 1200.0 * 5);
  }
  static double Sum(IEnumerable<Entity> l, Func<Entity, double> f) { double n = 0; foreach (Entity e in l) n += f(e); return n; }
  // What an enemy who was left alone would have by now
  double Guess() { double m = s.tick / 1200.0; return Math.Max(0, Math.Min(105, 22 + (m - 4) * 17) - slain * 1.5); }
  double FoePower() { double n = 0; foreach (Memory r in seen.Values) n += r.m; return n; }

  // Aircraft: build what can hit them once we have seen them, and send our own where nobody can shoot up
  void Counter() {
    static bool Up(Def d) => (d.w ?? []).Concat(d.guns ?? []).Any(w => w.air);
    double sum = 0, air = 0, flak = 0;
    foreach (Memory r in seen.Values) { sum += r.m; air += r.d.air ? r.m : 0; flak += Up(r.d) ? r.m : 0; }
    if (sum < 8) return;
    air /= sum;
    flak /= sum;
    foreach (var (id, w) in mix0) {
      Def d = Data.All[id];
      mix[id] = w * (d.only ? 1 : Up(d) ? 1 + air * 1.6 : 1 - air * .8) * (d.air ? 1.5 - flak : 1);
    }
  }
  // How does it stand around a point? Ours and theirs
  protected (double a, double b) Odds(double x, double y, double r = 13) {
    byte[] V = s.players[pl].vis;
    double a = 0, b = 0, z = s.Height(x, y);
    foreach (Entity e in s.Near(x, y, r, e => e.kind != Kind.Node)) if (e.pl == pl) {
      if (e.kind == Kind.Building || Fights(e)) a += Might(e);
    } else if (s.Hostile(pl, e.pl) && V[s.Ci(e.x, e.y)] != 0) b += Might(e) * (!e.def.air && e.z - z > High.Step ? 1.25 : 1); // they stand above us
    return (a, b);
  }

  void Army() {
    int T = s.tick;
    List<Entity> all = s.Units(pl, u => Fights(u) && !u.guard);
    if (T % 30 < 10) Raids(all);
    List<Entity> us = party != null ? all.FindAll(u => !party.ids.Contains(u.id)) : all;
    if (us.Count == 0) return;
    double pow = Sum(us, u => u.def.sup);
    if (T % 20 < 10 && Defend(us, T)) return;
    if (mode == "gather") Muster(us, pow, T); else March(us, pow, T);
  }
  // True if everybody has his orders already
  bool Defend(List<Entity> us, int T) {
    List<Entity> foes = s.list.FindAll(e => e.kind == Kind.Unit && s.Hostile(pl, e.pl) && s.Sees(pl, e)
      && s.Near(e.x, e.y, 9, b => b.kind == Kind.Building && b.pl == pl).Count > 0);
    Entity? foe = foes.First();
    if (foe == null || !(mode == "gather" || T % 40 < 10)) return false;
    List<Entity> g = us.FindAll(u => (u.q.Count == 0 || u.q[0].t == Do.Move && T - fled > 100) && Dist(u, foe) < 45 && !u.sieged
      && !(mode == "attack" && squad.Contains(u.id)));
    double danger = Sum(foes, Might);
    if (L.wise) {
      List<Entity> pool = us.FindAll(u => Dist(u, foe) < 45 && !(mode == "attack" && squad.Contains(u.id)));
      double ours = Sum(pool, Might) + Sum(s.Builds(pl, b => b.def.w != null && Dist(b, foe) < 12), Might);
      if (mode == "attack" && danger > 8 && ours < danger * .9 && front is var (fx, fy) && Dist((fx, fy), home) < Dist((fx, fy), Enemy()) * 1.2) {
        FallBack(us.FindAll(u => squad.Contains(u.id)), foe);
        return true;
      }
      if (ours < danger * .6) { // too few: stand together at the house instead of walking to the enemy one by one
        List<Entity> hqs = s.Builds(pl, b => b.def.hq).Stable((a, b) => Dist(a, foe) - Dist(b, foe));
        var h = hqs.Count > 0 ? (hqs[^1].x, hqs[^1].y) : home;
        bool near = Dist(foe, h) < 9;
        alarm = T;
        List<Entity> l = (near ? g : pool.FindAll(u => !u.sieged && !(u.q.Count > 0 && u.q[0].t == Do.Move))).FindAll(u => near || Dist(u, h) > 6);
        if (l.Count > 0) {
          if (near) s.Command(l, Do.Attackmove, foe.x, foe.y);
          else s.Command(l, Do.Move, h.Item1 + Math.Sign(foe.x - h.Item1) * 3.5, h.Item2 + Math.Sign(foe.y - h.Item2) * 3.5);
        }
        return true;
      }
      // a few raiders: the others stay where they are. An army: everybody at once
      if (danger < 5) {
        double n = Sum(pool.Where(u => u.q.Count > 0 && u.q[0].t == Do.Attackmove || u.sieged), Might);
        g.Stable((a, b) => Dist(a, foe) - Dist(b, foe));
        g = g.FindAll(u => {
          if (!(n < danger * 2 + 3)) return false;
          n += Might(u);
          return n != 0;
        });
      }
    }
    if (g.Count > 0) s.Command(g, Do.Attackmove, foe.x, foe.y);
    alarm = T;
    return false;
  }
  void Muster(List<Entity> us, double pow, int T) {
    var r = RallyPoint();
    List<Entity> idle = us.FindAll(u => u.q.Count == 0 && !u.sieged && Dist(u, r) > 9 && T - alarm > 200);
    if (idle.Count > 0) s.Command(idle, Do.Attackmove, r.x, r.y);
    // nobody waits forever for the perfect army
    double wait = Math.Max(0, (T - Math.Max(since, L.first * Rules.Tick)) / Rules.Tick - (L.bold ? 30 : 180)), need = Math.Min(wave, 85) * Math.Max(.35, 1 - wait / (L.bold ? 120 : 300));
    bool go = T > L.first * Rules.Tick && (pow >= need || s.players[pl].sup > Rules.MaxSupply - 8);
    if (L.wise && !L.passive) { // compare: what we have, what we saw, and what they should have by now
      double mine = Sum(us, Might), saw = FoePower();
      go = T - alarm > 60 && (go && (mine > (L.bold ? saw * 1.2 : Math.Max(saw, Guess()) * 1.15) || wait > (L.bold ? 40 : 60) || pow > 95)
        || slain > 7 && T > L.first * Rules.Tick && mine > 20 && mine > (saw + 9) * 1.25);
    }
    if (L.passive || !go) return;
    mode = "attack";
    // early on only one half goes, the other one keeps the house
    if (Half) us = us.Where((_, i) => i % 2 == 0).ToList();
    start = Half ? Sum(us, u => u.def.sup) : pow;
    squad = us.Select(u => u.id).ToHashSet();
    front = null;
    s.Say(new Ev { t = "wave", pl = pl });
  }
  bool Half => L.bold && s.tick < 7 * 1200;
  void March(List<Entity> us, double pow, int T) {
    List<Entity> sq = us.FindAll(u => squad.Contains(u.id));
    double now = Sum(sq, u => u.def.sup);
    if (now < start * .3 || sq.Count == 0) {
      mode = "gather";
      since = T;
      wave += L.grow;
      var r = RallyPoint();
      foreach (Entity u in sq) if (u.sieged) s.UseAbility([u.id], "siege");
      s.Command(sq, Do.Move, r.x, r.y);
      return;
    }
    double cx = Sum(sq, u => u.x) / sq.Count, cy = Sum(sq, u => u.y) / sq.Count;
    front = (cx, cy);
    // reinforcements go together
    if (!Half && T % 100 < 10 && (L.wise ? pow - now > now * .35 + 8 : pow > now * 1.5 + 8)) {
      foreach (Entity u in us) squad.Add(u.id);
      start = Math.Max(start * .8, pow);
    }
    if (L.wise && T % 20 < 10) { // is this fight worth it?
      Entity mid = sq.Best((a, b) => M.Hyp(a.x - cx, a.y - cy) - M.Hyp(b.x - cx, b.y - cy))!;
      var (a, b) = Odds(mid.x, mid.y);
      double all = Sum(sq, Might);
      bool hot = sq.Count(u => T - u.hurtAt < 60 || T - u.shotAt < 60) > sq.Count * .2;
      // half of us are gone and they are still standing
      if (now < start * .5 && all < Math.Max(b, FoePower()) * .9 && s.players[pl].sup < Rules.MaxSupply - 20) { FallBack(sq); return; }
      if (!hot && b > all * 1.25 + 2 && s.players[pl].sup < Rules.MaxSupply - 12 && Dist(mid) > 16) { FallBack(sq); return; }
      if (!hot && b > a * .8 && b > 3 && all > a * 1.25 && !(held > T - 300)) {
        held = T;
        s.Command(sq.FindAll(u => !u.sieged), Do.Attackmove, mid.x, mid.y);
        return;
      }
      if (held > T - 120 && !hot) return;
    }
    var e = Enemy();
    List<Entity> free = sq.FindAll(u => !u.sieged && (u.q.Count == 0 || (u.q[0].t == Do.Attackmove && T % 100 < 10)));
    // keep together: leaders wait for the rest, 15 s at most, the others may have no way to get here
    bool lag = sq.Count(u => M.Hyp(u.x - cx, u.y - cy) > (L.wise ? 9 : 13)) > sq.Count * .3 && Dist((cx, cy), e) > 18;
    lagN = lag ? lagN + 1 : 0;
    if (free.Count == 0) return;
    var (x, y) = lag && lagN < 30 ? s.FreeSpot(cx, cy) : e;
    s.Command(free, Do.Attackmove, x, y);
  }
  // Give up an attack: go home together, or to where help is needed
  void FallBack(List<Entity> sq, Entity? foe = null) {
    var r = foe != null ? (foe.x, foe.y) : RallyPoint();
    mode = "gather";
    fled = since = s.tick;
    wave += L.grow * .5;
    foreach (Entity u in sq) if (u.sieged) s.UseAbility([u.id], "siege");
    s.Command(sq, foe != null ? Do.Attackmove : Do.Move, r.Item1, r.Item2);
  }

  // The minds behind the lines: directives of the core, and the warhead
  void Orders() {
    int T = s.tick;
    if ((T + off) % 21 != 0) return;
    if (f == 'm') Grove();
    if (f != 'r') return;
    Entity? h = s.Builds(pl, b => b.def.hq && b.prog >= 1).First();
    List<Entity> us = s.Units(pl, Fights);
    int hot = us.Count(u => T - u.shotAt < 40), hurt = us.Count(u => T - u.hurtAt < 40);
    string want = hot > 5 ? (hurt > hot * 1.2 ? "endure" : "burn") : "hunt";
    if (h != null && s.players[pl].mode != want) s.UseAbility([h.id], want);
    if (L.wise) Bomb();
  }
  // The Tree of Life heals when it is worth it, and drinks where many of them stand together
  void Grove() {
    int T = s.tick;
    Player p = s.players[pl];
    Ability H = Data.Abilities["sap"], A = Data.Abilities["wither"];
    Entity? b = s.Builds(pl, b => b.def.id == "m_tree" && b.prog >= 1).First();
    if (b == null) return;
    if (b.Ready("sap") <= T && p.res[1] >= H.en
        && Sum(s.Near(b.x, b.y, H.r, e => e.Unit && e.pl == pl && !e.def.inert), e => Math.Min(e.hpMax - e.hp, e.hpMax * H.heal)) > 500) {
      s.UseAbility([b.id], "sap", b.x, b.y);
      return;
    }
    if (!L.wise || b.Ready("wither") > T || p.res[1] < A.en + 40) return;
    List<Entity> foes = s.list.FindAll(e => e.Unit && s.Hostile(pl, e.pl) && !e.def.inert && e.def.life == 0 && p.vis[s.Ci(e.x, e.y)] != 0);
    static double Worth(Entity e) => Price(e.def) * (e.def.Has(Tag.Bio) ? 1 : .3);
    Entity? best = null;
    double bn = 420;
    foreach (Entity e in foes) {
      double n = Sum(foes, o => M.Hyp(o.x - e.x, o.y - e.y) < A.r * .85 ? Worth(o) : 0) - Sum(s.Near(e.x, e.y, A.r + .6, o => o.Unit && o.pl == pl), o => Worth(o) * 1.5);
      if (n > bn) { bn = n; best = e; }
    }
    if (best != null) s.UseAbility([b.id], "wither", best.x, best.y);
  }
  // The warhead goes where it hurts most: houses and troops it knows about, and none of its own
  void Bomb() {
    Player p = s.players[pl];
    Ability A = Data.Abilities["sunfall"];
    Entity? b = s.Builds(pl, b => b.def.id == "r_silo" && b.prog >= 1 && b.Ready("sunfall") <= s.tick).First();
    if (b == null || p.res[1] < A.en + 40 || p.res[0] < A.ore) return;
    List<Entity> foes = s.list.FindAll(e => e.kind != Kind.Node && s.Hostile(pl, e.pl) && !s.players[e.pl].wild && e.def.trap == null && !e.def.inert
      && (p.vis[s.Ci(e.x, e.y)] != 0 || e.kind == Kind.Building && (e.spot >> pl & 1) != 0));
    // troops can walk away
    static double Worth(Entity e) => e.kind == Kind.Building ? (e.def.cost[0] + e.def.cost[1]) * (e.def.hq ? .6 : 1) : Price(e.def) * .4;
    Entity? best = null;
    double bn = 450;
    foreach (Entity e in foes) if (e.kind == Kind.Building || e.def.sup > 2) {
      double n = Sum(foes, o => M.Hyp(o.x - e.x, o.y - e.y) < A.r * .75 ? Worth(o) : 0) - Sum(s.Near(e.x, e.y, A.r + 1, o => o.pl == pl), o => Worth(o) * 1.5);
      if (n > bn) { bn = n; best = e; }
    }
    if (best != null) s.UseAbility([b.id], "sunfall", best.x, best.y);
  }
  bool Doomed() => s.nukes.Exists(n => s.tick - n.t0 > 12 && s.Near(n.x, n.y, n.r + 3, e => e.kind == Kind.Unit && e.pl == pl).Count > 0);

  // Step out of fire that stays on the ground; half a second to notice it, like a person
  void Evade() {
    int T = s.tick;
    if (saw.Count > 60) foreach (Zone z in saw.Keys.ToArray()) if (z.end < T) saw.Remove(z);
    foreach (Zone z in s.zones.ToArray()) {
      bool big = z.k == "sunfall";
      if (z.dps == 0 || !(big || z.sip != 0 || s.Hostile(z.pl, pl)) || z.end - T < 12) continue;
      if (!saw.TryGetValue(z, out int since)) saw[z] = since = T;
      if (T - since < 9) continue;
      foreach (Entity u in s.Near(z.x, z.y, z.r + (big ? 1.5 : .3), e => e.kind == Kind.Unit && e.pl == pl && !e.sieged && !(z.ground && e.def.air) && !(e.away > T))) {
        double dx = u.x - z.x, dy = u.y - z.y, d = M.Hyp(dx, dy), a = d > .2 ? M.Atan2(dy, dx) : u.id * 2.4,
          R = z.r + u.r + (big ? 2.2 + u.id % 5 * .5 : .8);
        List<Order> q = u.q.FindAll(o => o.t != Do.Move || o.away);
        (double x, double y)? at = null;
        foreach (double t in new[] { 0, .7, -.7, 1.4, -1.4, 2.4, -2.4 }) {
          double x = z.x + M.Cos(a + t) * R, y = z.y + M.Sin(a + t) * R;
          if (u.def.air || !s.Blocked(x, y) && s.Clear(u.x, u.y, x, y, .2)) { at = (x, y); break; }
        }
        if (at == null && z.r > 4) at = s.FreeSpot(z.x + M.Cos(a) * R, z.y + M.Sin(a) * R); // a long way out: find a path
        if (at is not var (X, Y)) continue;
        u.away = T + 24;
        s.Command([u], Do.Move, X, Y);
        if (!big) u.q.AddRange(q);
      }
    }
  }

  /// <summary>Abilities it never uses.</summary>
  protected string[] skip = [];
  public void Micro() {
    Orders();
    if (L.wise) Evade();
    int T = s.tick;
    List<Entity> Foes(Entity u, double r, Func<Entity, bool>? f = null) =>
      s.Near(u.x, u.y, r, e => e.kind != Kind.Node && s.Hostile(pl, e.pl) && s.Sees(pl, e) && (f == null || f(e)));
    static bool Ground(Entity e) => !e.def.air;
    foreach (Entity u in s.Units(pl, u => u.def.ab != null)) foreach (string ab in u.def.ab!) {
      if (Array.IndexOf(skip, ab) >= 0 || !s.Knows(u, ab)) continue;
      // afterwards on with the march; if the order was refused, nothing has changed
      if (u.Ready(ab) > T || u.q.Count > 0 && u.q[0].t == Do.Cast) continue;
      int[] id = [u.id];
      void Now() => s.UseAbility(id, ab);
      void Use(Entity at) {
        List<Order> q = u.q;
        double x = u.x, y = u.y;
        s.UseAbility(id, ab, at.x, at.y);
        if (u.q == q) return;
        if (u.def.air && ab == "bombs") u.q.Add(new Order { t = Do.Move, x = x, y = y, back = true }); // over them, drop, and out of reach again
        u.q.AddRange(q.FindAll(o => o.t == Do.Attackmove));
      }
      Player p = s.players[pl];
      switch (ab) {
        case "net": {
          List<Entity> c = Foes(u, 9, e => e.kind == Kind.Unit && !e.def.air);
          Entity? t = c.Find(e => e.def.F == 'm' && !e.def.Has(Tag.Massive) && e.def.sup <= Wreck.TameSup && e.def.sup > 0
            && (s.players[e.pl].wild || e.hp < e.hpMax * Wreck.Tame)) ?? (c.Count > 4 ? c[0] : null);
          if (t != null) Use(t);
          break;
        }
        case "hurl": if (Foes(u, 2.4 + u.r, Ground).Count > 2) Now(); break;
        case "scorch": {
          if (T % 5 != 0) break;
          double n = 0;
          for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
            int c = s.Ci(u.x + i, u.y + j);
            if (c >= 0 && c < s.flora.Length) n += s.flora[c] + (s.creep[c] != 0 && s.creep[c] - 1 != pl ? .5 : 0);
          }
          if (n > 7) Now();
          break;
        }
        case "brace": if (T - u.hurtAt < 8 && u.hp < u.hpMax * .6 && T - u.shotAt < 25) Now(); break;
        case "recall": if (u.hp < u.hpMax * (mode == "attack" ? .34 : .2) && T - u.hurtAt < 30) Now(); break;
        case "jump": { // out of a fight that is lost, back to the docks
          Entity? h = s.Builds(pl, b => b.def.hq).FirstOrDefault();
          if (h != null && u.hp < u.hpMax * .35 && T - u.hurtAt < 30 && M.Hyp(h.x - u.x, h.y - u.y) > 14) s.UseAbility(id, ab, h.x + 4, h.y + 4);
          break;
        }
        case "cloak": if (p.res[1] > 60 && (T - u.hurtAt < 20 || Foes(u, 9).Count > 3)) Now(); break;
        case "snipe": {
          if (!(p.res[1] > 55)) break;
          static double Prize(Entity e) => Price(e.def) * (e.hp < 111 ? 2 : 1);
          Entity? e = Foes(u, 11, e => e.kind == Kind.Unit && !e.def.inert && Price(e.def) >= 150 && e.hp > 60 && e.hp < 400).Best((a, b) => Prize(b) - Prize(a));
          if (e != null) Use(e);
          break;
        }
        case "strike": {
          if (p.res[1] < 140) break;
          List<Entity> c = Foes(u, 12, e => !e.def.air && !e.def.inert);
          Entity? best = null;
          double bn = 7;
          foreach (Entity e in c) {
            double n = Sum(c, o => M.Hyp(o.x - e.x, o.y - e.y) < 2.8 ? (o.kind == Kind.Building ? 1.5 : Math.Max(.5, o.def.sup)) : 0)
              - s.Near(e.x, e.y, 3, o => o.pl == pl && o.kind == Kind.Unit).Count * 2;
            if (n > bn) { bn = n; best = e; }
          }
          if (best != null) Use(best);
          break;
        }
        case "allguns": if (Foes(u, 8).Count > 3) Now(); break;
        case "scream": if (Foes(u, 6, e => e.kind == Kind.Unit).Count > 4) Now(); break;
        case "dominate": {
          Entity? e = Foes(u, 10, e => e.kind == Kind.Unit && !e.def.only && e.def.sup > 2).Best((a, b) => b.def.sup - a.def.sup);
          if (e != null) Use(e);
          break;
        }
        case "swarm": if (Foes(u, 6, Ground).Count > 1) Now(); break;
        case "dawn": {
          if (!(p.res[1] > 60)) break;
          Entity? e = Foes(u, 13, e => !e.def.inert && e.hp > 300 && (e.kind == Kind.Unit || e.def.w != null)).Best((a, b) => b.hp - a.hp);
          if (e != null) Use(e);
          break;
        }
        case "unite": { // worth it from three on
          if (s.Near(u.x, u.y, 6, q => q.pl == pl && q.def == u.def && q.mark == null && q.lend == 0 && q.Ready(ab) <= T).Count < 3) break;
          Entity? e = Foes(u, 9, e => !e.def.air && !e.def.inert && e.hp > 250 && (e.kind == Kind.Unit || e.def.w != null)).Best((a, b) => b.hp - a.hp);
          if (e != null) Use(e);
          break;
        }
        case "ion": {
          List<Entity> c = Foes(u, 9, e => e.kind == Kind.Building && e.def.w != null || e.def.Has(Tag.Mech) && e.def.sup > 1);
          if (c.Count > 1) Use(c[0]);
          break;
        }
        case "stim": if (u.hp > 35 && T - u.shotAt < 15) Now(); break;
        case "siege": if (Foes(u, u.sieged ? 13.5 : 11, Ground).Count > 0 != u.sieged) Now(); break;
        case "morph": { // up against whatever flies, down to everybody else
          List<Entity> l = Foes(u, 10, e => !e.def.inert);
          int sky = l.Count(e => e.def.air), low = l.Count - sky;
          if (u.def.air ? low > 0 && low >= sky : sky > low) Now();
          break;
        }
        case "dance": if (Foes(u, 3, Ground).Count > 1) Now(); break;
        case "vent": if (Foes(u, 2.6, Ground).Count > 1) Now(); break;
        case "stampede": if (Foes(u, 7, Ground).Count > 1) Now(); break;
        case "detonate": if (Foes(u, 1.9, e => e.kind == Kind.Unit && !e.def.air).Count > 3) Now(); break;
        case "leap": {
          Entity? e = s.Get(u.tgt);
          double d = e != null ? M.Hyp(e.x - u.x, e.y - u.y) : 0;
          if (e?.kind == Kind.Unit && d > 2 && d < 5.5) Use(e);
          break;
        }
        case "brood": if (Foes(u, 9).Count > 1) Now(); break;
        default: { // area spells: densest spot
          List<Entity> c = Foes(u, 11, e => e.kind == Kind.Unit && !(ab is "bombs" or "barrage" && e.def.air));
          Entity? best = null;
          double bn = ab == "bombs" ? 2 : 3;
          foreach (Entity e in c) {
            double n = Sum(c.Where(o => M.Hyp(o.x - e.x, o.y - e.y) < 2.4), o => Math.Max(1, o.def.sup));
            if (n > bn) { bn = n; best = e; }
          }
          if (best != null && !s.zones.Exists(z => z.pl == pl && M.Hyp(z.x - best.x, z.y - best.y) < 3)) Use(best);
          break;
        }
      }
    }
  }

  // ---------- favours ----------
  // The place where most of something stands: each is worth val(e), counted within r
  static (Entity? best, double n) Thick(List<Entity> l, double r, Func<Entity, double> val) {
    Entity? best = null;
    double n = 0;
    foreach (Entity e in l) {
      double k = Sum(l, o => M.Hyp(o.x - e.x, o.y - e.y) < r ? val(o) : 0);
      if (k > n) { n = k; best = e; }
    }
    return (best, n);
  }
  void Favours() {
    Player p = s.players[pl];
    int T = s.tick;
    List<Ability> ready = Data.Specials(f).FindAll(A => A.tier <= p.tier && p.Ready(A.id) <= T && !(A.en > 0 && p.res[1] < A.en * 2.4));
    if (ready.Count == 0) return;
    List<Entity> foes = s.list.FindAll(e => e.kind != Kind.Node && !e.dead && e.uid == null && !e.def.inert && e.def.trap == null && s.Hostile(pl, e.pl)
        && !s.players[e.pl].wild && p.vis[s.Ci(e.x, e.y)] != 0),
      men = foes.FindAll(e => e.kind == Kind.Unit && !e.def.worker), land = foes.FindAll(e => !e.def.air),
      fight = s.Units(pl, u => !u.def.worker).FindAll(u => T - u.shotAt < 50 || T - u.hurtAt < 50);
    static double Worth(Entity e) => e.kind == Kind.Building ? (e.def.w != null ? 3 : 1.6) : Math.Max(.5, e.def.sup);
    foreach (Ability A in ready) {
      void Go(Entity? e) { if (e != null) s.Special(pl, A.id, e.x, e.y); }
      void If((Entity? best, double n) t, double more) { if (t.n > more) Go(t.best); }
      switch (A.id) {
        // next to the enemy's guns, or where we are fighting anyway
        case "tunnel" or "cargo": If(Thick(fight.Count > 0 ? men.FindAll(e => !e.def.air) : [], 4, Worth), 6); break;
        case "thunder" or "grasp" or "lance": If(Thick(land, A.r, Worth), A.id == "lance" ? 5 : 8); break;
        case "blackout": If(Thick(fight.Count > 3 ? foes : [], A.r, Worth), 11); break;
        case "frenzy": If(Thick(fight, A.r, e => e.def.sup * (1.5 - e.hp / e.hpMax)), 7); break;
        case "bulwark": If(Thick(fight.FindAll(e => T - e.hurtAt < 40), A.r, e => e.def.sup * (.4 + e.hp / e.hpMax)), 8); break;
      }
    }
  }

  // ---------- outposts ----------
  sealed class Party { public Entity e = null!; public HashSet<int> ids = []; public int end; }
  Party? party;
  int partyAt = -9999, shyId, shyUntil;
  // The outpost that is worth a walk: near, not guarded by more than we can send
  (Entity e, double guard)? Prize() {
    var foe = Enemy();
    int T = s.tick;
    (Entity, double)? best = null;
    double bn = 1e9;
    foreach (Entity e in s.posts) {
      bool ours = e.own >= 0 && !s.Hostile(pl, e.own);
      double d = Dist(e);
      if (ours && !e.raid || shyId == e.id && T < shyUntil) continue;
      if (d > M.Hyp(e.x - foe.x, e.y - foe.y) * (T > 6000 ? 1.6 : 1.25)) continue; // that one is at their door
      double guard = 0;
      foreach (Memory r in seen.Values) if (M.Hyp(r.x - e.x, r.y - e.y) < 9) guard += r.m;
      double n = d + guard * 3 - (e.def.gives != null ? 14 : e.def.w != null ? 6 : 0) - (ours ? 15 : 0);
      if (n < bn) { bn = n; best = (e, guard); }
    }
    return best;
  }
  // Small parties take what lies on the way, and come back to win it back
  void Raids(List<Entity> fit) {
    int T = s.tick;
    if (s.posts.Count == 0 || L.passive || L.target != null) return;
    if (party is Party P) {
      List<Entity> us = s.Units(pl, u => P.ids.Contains(u.id));
      Entity e = P.e;
      bool ours = e.own >= 0 && !s.Hostile(pl, e.own), calm = !us.Exists(u => T - u.hurtAt < 60 || T - u.shotAt < 60), lost = false;
      if (us.Count > 0 && !calm) {
        var (a, b) = Odds(Sum(us, u => u.x) / us.Count, Sum(us, u => u.y) / us.Count, 10);
        lost = b > a * 1.5 + 1;
      }
      if (us.Count == 0 || lost || T > P.end || alarm > T - 25 && mode == "gather" || calm && ours && e.cap >= 1) {
        // beaten or late: leave this one alone for a while
        if (us.Count == 0 || lost || T > P.end) (shyId, shyUntil) = (e.id, T + 1500);
        party = null;
        partyAt = T;
        var r = RallyPoint();
        if (us.Count > 0) s.Command(us, lost ? Do.Move : Do.Attackmove, r.x, r.y);
        return;
      }
      List<Entity> late = us.FindAll(u => u.q.Count == 0 && M.Hyp(u.x - e.x, u.y - e.y) > 3.2 && s.Get(u.tgt) == null);
      if (late.Count > 0) { var b = s.Beside(e, late[0].x, late[0].y); s.Command(late, Do.Attackmove, b.x, b.y); }
      return;
    }
    if (mode != "gather" || T < L.raid * 20 || T - partyAt < L.rest * 20 || alarm > T - 200) return;
    if (Prize() is not var (goal, guard)) return;
    List<Entity> can = fit.FindAll(u => s.Holds(u) && !u.sieged && !u.def.only && !u.guest && !u.def.eat && u.hp > u.hpMax * .6).Stable((a, b) => {
      double d = Might(a) - Might(b);
      return d != 0 ? d : Dist(a, goal) - Dist(b, goal);
    });
    double all = Sum(fit, Might), need = Math.Max(3.5, guard * 1.5 + 2), n = 0;
    List<Entity> go = [];
    foreach (Entity u in can) if (n < need || go.Count < 2) { go.Add(u); n += Might(u); }
    // not if the house would be empty afterwards, except in the first minutes, when nobody comes yet
    if (n < need || n > all * (T < 4800 ? 1 : .45)) return;
    party = new Party { e = goal, ids = go.Select(u => u.id).ToHashSet(), end = T + 1400 };
    var at = s.Beside(goal, go[0].x, go[0].y);
    s.Command(go, Do.Attackmove, at.x, at.y);
  }
}
