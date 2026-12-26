using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>What two players have agreed on before a match. Both machines get the same.</summary>
public sealed record Deal(int Round, uint Seed, string Map, char F0, char F1, string Name0, string Name1);

/// <summary>Two people against each other, each at his own machine. me: who sits in front of this one.</summary>
public sealed class Duel : Mission {
  public override bool Free => true;
  public readonly int me;
  public readonly Deal deal;
  public string Foe => me == 0 ? deal.Name1 : deal.Name0;
  public Duel(Deal deal, int me) {
    this.deal = deal;
    this.me = me;
    f = me == 0 ? deal.F0 : deal.F1;
    title = "Duel";
    (place, map) = Maps.Skirmish[deal.Map];
    // signal colours: whoever opened the table is red, the guest is blue
    players = [
      new() { faction = deal.F0.ToString(), name = deal.Name0, color = 0xf00020 }, new() { faction = deal.F1.ToString(), name = deal.Name1, color = 0x1c74ff },
      Wild.Player,
    ];
  }
  public override void Setup(Session g) {
    int a = (int)(deal.Seed & 1); // nobody always gets the same corner
    g.sim.Base(0, g.sim.map.bases[a]);
    g.sim.Base(1, g.sim.map.bases[1 - a]);
    Wild.Settle(g.sim, 2);
    g.Aim("win", $"Destroy all buildings of {Foe}");
    Tick(g);
  }
  // Goals and result are seen from this side of the table. They never change the simulation
  public override void Tick(Session g) {
    List<Entity> P = g.sim.posts;
    int mine = P.Count(e => e.own == me), theirs = P.Count(e => e.own == 1 - me);
    if (P.Count > 0) g.Aim("posts", $"Outposts: {mine} of {P.Count} yours" + (theirs > 0 ? $", {theirs} theirs" : ""));
    bool standing = g.sim.Builds(me).Count > 0, foe = g.sim.Builds(1 - me).Count > 0;
    if (standing && !foe) { g.Done("win"); g.Win(); }
    if (!standing) g.Lose(foe ? "All your buildings are gone." : "Nothing is left standing on either side.");
  }
}
