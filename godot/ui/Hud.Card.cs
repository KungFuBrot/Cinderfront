using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;
using static System.Math;

namespace Cinderfront;

/// <summary>The command card: fifteen buttons for whatever is selected.</summary>
public sealed partial class Hud {
  /// <summary>One button. cd: share of the cooldown that is left; act: chosen; off: cannot be used, why says why.</summary>
  sealed class Cmd {
    public string? img, glyph, ab, why;
    public string n = "", d = "";
    public double[]? cost;
    public double sup, cd;
    public bool off, act, locked, tick;
    public Action<bool> run = _ => { };
  }
  Cmd?[] cards = new Cmd?[15];
  string? hover;

  Cmd?[] Cards() {
    Cmd?[] C = new Cmd?[15];
    if (Active() is not string id) return C;
    Def d = Data.All[id];
    List<Entity> mine = Mine(), same = mine.FindAll(e => e.def == d);
    if (d.unit) UnitCards(C, d, same, mine.Where(e => e.Unit).Select(e => e.id).ToList());
    else if (same.Count > 0) HouseCards(C, d, same);
    return C;
  }
  static int[] Ids(List<Entity> l) => [.. l.Select(e => e.id)];
  string Gone(Def b) => $"Requires: {sim.Lacks(pl, b)}";
  Action<bool> Wait(string t, string ab = "", string def = "") => _ => mode = new Mode { t = t, ab = ab, def = def };

  void UnitCards(Cmd?[] C, Def d, List<Entity> same, List<int> us) {
    if (page == "build") {
      int k = 0;
      foreach (Def b in Data.Buildable(P.f)) {
        bool ok = sim.May(pl, b);
        C[k++] = new Cmd {
          img = b.id, n = b.n, cost = b.cost, d = b.d + (b.w != null ? "<br>" + Look.Gun(b.w[0]) : ""), off = !ok || (b.only && !P.open && sim.Builds(pl, x => x.def == b).Count > 0),
          why = ok ? "You can only have one at a time" : Gone(b), act = mode?.def == b.id, run = _ => { if (Afford(b.cost)) mode = new Mode { t = "build", def = b.id }; },
        };
      }
      C[14] = new Cmd { glyph = "back", n = "Back", run = _ => { page = ""; mode = null; } };
      return;
    }
    if (d.house != null) {
      C[0] = new Cmd { glyph = "land", n = $"Land the {d.n}", d = "Sets it down on level ground with enough room.", act = mode?.t == "land", run = Wait("land", "", d.house) };
      C[6] = new Cmd { glyph = "stop", n = "Stop", d = "Stays where it is, in the air.", run = _ => Order(us, Do.Stop) };
      return;
    }
    C[5] = new Cmd { glyph = "attack", n = "Attack move", d = "Move and attack everything on the way. Then click a target.", act = mode?.t == "amove", run = Wait("amove") };
    C[6] = new Cmd { glyph = "stop", n = "Stop", d = "Cancel all orders.", run = _ => Order(us, Do.Stop) };
    C[7] = new Cmd { glyph = "hold", n = "Hold position", d = "Do not move, only fight what is in range.", run = _ => Order(us, Do.Hold) };
    C[8] = new Cmd { glyph = "patrol", n = "Patrol", d = "Walk back and forth between two points.", act = mode?.t == "patrol", run = Wait("patrol") };
    if (d.worker) {
      C[0] = new Cmd { glyph = "build", n = "Build", d = "Opens the build menu.", run = _ => page = "build" };
      if (d.F == 's') {
        C[1] = new Cmd { glyph = "repair", n = "Repair", d = "Repairs buildings and machines.", act = mode?.t == "repair", run = Wait("repair") };
        C[2] = new Cmd {
          glyph = "restore", n = "Restore wreck", d = $"Gets the wreck of a tank, walker or harvester running again for {Wreck.Fix * 100:0}% of its price. It then belongs to you.",
          act = mode?.t == "fix", run = Wait("fix"),
        };
        C[3] = new Cmd { glyph = "strip", n = "Strip wreck", d = "Takes a wreck apart for ore, then the next one nearby.", act = mode?.t == "strip", run = Wait("strip") };
      }
    }
    if (same.Count == 0) return;
    for (int i = 0; i < (d.ab?.Length ?? 0); i++) {
      string ab = d.ab![i];
      Ability A = Data.Abilities[ab];
      if (!sim.Knows(same[0], ab)) {
        C[i] = new Cmd { glyph = ab, n = A.n, d = A.d, off = true, locked = true, why = P.busy.Contains(ab) ? "Is being researched" : Look.At(Data.Study[P.f][ab]) };
        continue;
      }
      double left = same.Min(u => u.Ready(ab) - sim.tick);
      bool dug = ab == "siege" && same.TrueForAll(u => u.sieged) || ab == "morph" && d.@base != null;
      C[i] = new Cmd {
        glyph = dug ? ab == "morph" ? "unmorph" : "unsiege" : ab, ab = ab, n = dug ? A.off!.n : A.n, d = (dug ? A.off!.d : A.d) + (A.cd > 3 ? $"<br><small>Cooldown {Look.Num(A.cd)} s</small>" : ""),
        cd = Max(0, left / (A.cd * Rules.Tick)), off = left > 0, why = "Not ready yet", act = mode?.ab == ab,
        run = _ => {
          if (A.type != "self") { mode = new Mode { t = "ability", ab = ab }; return; }
          if (!game.Talking) {
            if (ab == "siege") Voice.Say(d.id, dug ? "y" : "x", true);
            if (ab == "cloak") Voice.Say(d.id, "c", true);
          }
          Give(new Act { what = Ask.Use, ids = Ids(ab == "siege" && !dug ? same.FindAll(u => !u.sieged) : same), s = ab });
          Sound.Play("order");
        },
      };
    }
  }

  void HouseCards(Cmd?[] C, Def d, List<Entity> same) {
    Entity b = same.MinBy(x => x.jobs.Count)!;
    Player p = P;
    if (same.TrueForAll(x => x.prog < 1)) {
      C[14] = new Cmd { glyph = "cancel", n = "Cancel construction", d = "Refunds 75% of the cost.", run = _ => Give(new Act { what = Ask.Cancel, ids = [same[0].id], n = -1 }) };
      return;
    }
    bool pods = p.f == 'm' && !d.cradle, full = pods && sim.Pods(pl).Count >= sim.Slots(pl);
    Cmd Train(Def u) {
      bool ok = sim.May(pl, u), one = u.only && sim.Taken(pl, u.id);
      string line = !d.line ? "" : "<br><small>" + (b.run?.u == u.id ? $"The line is running: {Round(Min(Grid.Hot, b.run.n * Grid.Warm) * 100)}% faster"
        : b.run != null ? $"Changing over takes {Grid.Retool} s" : "Gets faster with every one of the same kind") + "</small>";
      return new Cmd {
        img = u.id, n = u.n + (u.pair > 1 ? " ×2" : ""), cost = u.cost, sup = Sim.SupplyOf(u),
        d = u.d + (u.w != null ? "<br>" + Look.Arms(u) : "")
          + (u.ab != null ? $"<br>Ability: {string.Join(", ", u.ab.Select(a => Data.Abilities[a].n + (p.know.Contains(a) ? "" : " (not researched)")))}" : "") + line,
        off = !ok || full || one, why = one ? "You can only have one at a time" : ok ? "No room for another pod: spread the overgrowth" : Gone(u),
        run = many => Give(new Act { what = Ask.Train, ids = Ids(same), s = u.id, n = many ? 5 : 1 }),
      };
    }
    List<Def> list = Data.Trains(d.id);
    List<string> bodies = list.Where(u => u.body != null).Select(u => u.body!).Distinct().ToList(); // Mutants: first the size, then the creature
    if (bodies.Contains(page)) {
      int k = 0;
      foreach (Def u in list.Where(u => u.body == page)) C[k++] = Train(u);
      C[14] = new Cmd { glyph = "back", n = "Back", run = _ => page = "" };
      return;
    }
    int at = 0;
    foreach (Def u in list.Where(u => u.body == null)) C[at++] = Train(u);
    for (int i = 0; i < bodies.Count; i++) {
      string B = bodies[i];
      List<Def> l = list.FindAll(u => u.body == B);
      C[bodies.Count < 5 ? i + 1 : i] = new Cmd {
        img = l[0].id, n = $"{B} creatures", d = string.Join(", ", l.Select(u => sim.May(pl, u) ? u.n : $"<s>{u.n}</s>")), off = !l.Exists(u => sim.May(pl, u)), why = Gone(l[0]), run = _ => page = B,
      };
    }
    for (int i = 0; i < (d.ab?.Length ?? 0); i++) {
      string ab = d.ab![i];
      Ability A = Data.Abilities[ab];
      double left = same.Min(x => x.Ready(ab) - sim.tick), span = A.first > 0 && !double.IsNaN(same[0].arm) ? (same[0].Ready(ab) - same[0].arm) / Rules.Tick : A.cd;
      bool on = p.mode == ab;
      C[10 + i] = new Cmd {
        glyph = ab, ab = ab, n = A.n, cost = A.ore > 0 ? [A.ore, A.en] : null, act = on || mode?.ab == ab, cd = Max(0, left / (Max(.01, span) * Rules.Tick)), off = left > 0 || on,
        d = A.d + $"<br><small>{(left > 0 && A.first > 0 ? $"Ready in {Ceiling(left / Rules.Tick)} s" : $"Cooldown {Look.Num(A.cd)} s")}</small>", why = on ? "This directive is in force" : "Not ready yet",
        run = _ => {
          if (A.type == "self") { Give(new Act { what = Ask.Use, ids = Ids(same), s = ab }); Sound.Play("order"); }
          else if (A.en == 0 || Afford([A.ore, A.en])) mode = new Mode { t = "ability", ab = ab };
        },
      };
    }
    int next = same.Min(x => Sim.NextTier(x) is > 0 and int n ? n : 4);
    if (d.hq && next < 4) {
      string need = Tier.Req(p.f, next);
      bool ok = sim.Has(pl, need), rises = same.Exists(x => x.jobs is [{ tier: > 0 }, ..]);
      Ability A = Data.Specials(p.f).Find(a => a.tier == next)!;
      IEnumerable<string> opens = Data.All.Values.Where(x => x.F == p.f && x.tier == next && !x.special && x.@base == null).Select(x => x.n);
      C[9] = new Cmd {
        glyph = "tier" + next, n = $"{d.n} {Rules.Roman[next]}", cost = Tier.Cost[next],
        d = $"{Data.TierLook[p.f][next]}. +{Tier.Hp[next] - Tier.Hp[next - 1]} health."
          + (p.tier < next ? $"<br>Opens: {string.Join(", ", opens)}.<br>Favour: <strong>{A.n}</strong>. {A.d}" : "") + $"<br><small>Takes {Tier.T[next]} s, and nobody is trained here meanwhile.</small>",
        off = !ok || rises, why = rises ? "Already in progress" : $"Requires: {Data.All[need].n}",
        run = _ => Give(new Act { what = Ask.Raise, ids = Ids(same), n = next }),
      };
    }
    if (d.line) C[10] = new Cmd {
      glyph = "loop", n = "Keep the line running", d = "Builds the same machine again and again, as long as ore and energy last.", act = b.loop != null,
      run = _ => Give(new Act { what = Ask.Loop, ids = Ids(same), n = b.loop == null ? 1 : 0 }),
    };
    string hq = Data.All[Data.Factions[p.f].hq].n;
    if (d.up) {
      int k = 0;
      foreach (var (key, U) in Data.Upgrades) {
        int l = p.Up(key);
        bool most = l >= U.max;
        C[k++] = new Cmd {
          glyph = key, n = $"{U.n[p.f.ToString()]} {new string('I', Min(3, l + 1))}", cost = most ? null : Data.UpCost(l), d = U.d, off = most || p.busy.Contains(key) || p.tier <= l,
          why = most ? "Fully upgraded" : p.busy.Contains(key) ? "Already in progress" : $"Requires: {hq} {Rules.Roman[Min(3, l + 1)]}", run = _ => Give(new Act { what = Ask.Research, ids = [b.id], s = key }),
        };
      }
    }
    at = d.up || list.Count > 0 ? 5 : 0; // below what is trained here
    foreach (Lesson l in Data.LessonsAt(d.id)) {
      Ability A = Data.Abilities[l.ab];
      bool done = p.know.Contains(l.ab), shut = p.tier < l.tier, busy = p.busy.Contains(l.ab);
      C[at++] = new Cmd {
        glyph = l.ab, n = A.n, cost = done ? null : l.cost, tick = done, d = $"For: {string.Join(", ", l.who.Select(u => u.n))}.<br>{A.d}" + (done ? "" : $"<br><small>Takes {l.t} s</small>"),
        off = done || busy || shut, locked = shut && !done, why = done ? "Researched" : busy ? "Already in progress" : $"Requires: {hq} {Rules.Roman[l.tier]}", run = _ => Give(new Act { what = Ask.Study, ids = [b.id], s = l.ab }),
      };
    }
    if (d.hold > 0) C[0] = new Cmd {
      glyph = "out", n = "Everybody out", d = "The people inside climb out.", off = !same.Exists(x => x.inside is { Count: > 0 }), why = "Nobody is inside. Select people and right-click the bunker",
      run = _ => { if (Give(new Act { what = Ask.Out, ids = Ids(same) })) Sound.Play("order"); },
    };
    if (d.aloft) C[14] = new Cmd {
      glyph = "lift", n = "Take off", d = "The whole building flies to another place. In the air it can do nothing but move, and only those who can shoot upwards can hurt it.",
      run = _ => { if (Give(new Act { what = Ask.Rise, ids = Ids(same) })) Sound.Play("order"); },
    };
    if (b.jobs.Count > 0 || same.Exists(x => x.jobs.Count > 0))
      C[14] = new Cmd { glyph = "cancel", n = "Cancel last", d = "Refunds the full cost.", run = _ => Give(new Act { what = Ask.Cancel, ids = Ids(same), n = -1 }) };
  }

  void PressCard(int i, bool shift) {
    cards = Cards();
    if (cards[i] is not Cmd c) return;
    Sound.Play("click");
    if (c.off) {
      if (c.why != null) Err(c.why);
      return;
    }
    c.run(shift);
    Refresh();
  }
  Cmd FavourTip(Ability A) {
    double left = Ceiling((P.Ready(A.id) - sim.tick) / Rules.Tick);
    bool shut = P.tier < A.tier;
    return new Cmd {
      ab = A.id, n = A.n, cost = A.en > 0 ? [0, A.en] : null, d = $"{A.d}<br><small>Favour of tier {Rules.Roman[A.tier]} · ready every {Look.Num(A.cd)} s</small>", off = shut || left > 0,
      why = shut ? $"Requires: {Data.All[Data.Factions[P.f].hq].n} {Rules.Roman[A.tier]}" : $"Ready in {left} s",
    };
  }
}
