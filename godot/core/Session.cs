using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

public sealed class Result { public bool win; public string? why; /* arena: the side that has won, or -1 */ public int winner = -1; }
public sealed class Objective { public string id = "", text = ""; public bool done; }

/// <summary>What makes a match: map, players, how it starts and how it ends. One object per match, it may keep its own state.</summary>
public abstract class Mission {
  public string id = "", title = "", place = "";
  public char f;
  public int n;
  public string[] brief = [], after = [];
  public MapOptions map = new();
  public PlayerOptions[] players = [];
  public virtual bool Free => false;
  public virtual bool Watching => false;
  public virtual bool Testing => false;
  // Free: a match without a story; Watching: two computers fight; Testing: the proving ground
  public abstract void Setup(Session g);
  public virtual void Tick(Session g) { }
  /// <summary>Where the player has to go next.</summary>
  public virtual (double x, double y)? Goal(Session g) => null;
}

/// <summary>Runs the rules of a mission around a Sim. Shared by the game and the tests.</summary>
public sealed class Session {
  public readonly Mission mis;
  public readonly Sim sim;
  public readonly List<Ai> ais = [];
  public readonly List<Objective> objectives = [];
  /// <summary>Somebody speaks: name, the unit that lends its face, text.</summary>
  public Action<string, string, string>? onSay;
  public Action<string>? onDone;
  public double time;
  public const double Dt = .25;
  public Result? result;

  public Session(Mission mis, uint seed, string level = "normal", Action<string, string, string>? onSay = null, Action<string>? onDone = null) {
    this.mis = mis;
    this.onSay = onSay;
    this.onDone = onDone;
    sim = new Sim(new Terrain(mis.map), mis.players, seed);
    if (!mis.Free) sim.players[0].dmgTaken = level switch { "easy" => .7, "hard" => 1.25, _ => 1 };
    mis.Setup(this);
    sim.Vision();
    sim.Count();
  }
  public void Say((string who, string icon) v, string text) => onSay?.Invoke(v.who, v.icon, text);
  public void Aim(string id, string text) {
    Objective? o = objectives.Find(o => o.id == id);
    if (o == null) objectives.Add(new Objective { id = id, text = text }); else if (!o.done) o.text = text;
  }
  public void Done(string id) {
    if (objectives.Find(o => o.id == id) is not { done: false } o) return;
    o.done = true;
    onDone?.Invoke(o.text);
  }
  public void Win() => result ??= new Result { win = true };
  public void Lose(string why) => result ??= new Result { why = why };
  public void Step() {
    foreach (Ai a in ais) a.Update();
    sim.Step();
    time = sim.tick / 20.0;
    if (sim.tick % 5 == 0 && result == null) mis.Tick(this);
  }
}

/// <summary>Two players on one of the skirmish maps.</summary>
public sealed class Skirmish : Mission {
  public override bool Free => true;
  readonly string level;
  public Skirmish(char f, char foe, string mapId, string level) {
    this.level = level;
    this.f = f;
    title = "Skirmish";
    (place, map) = Maps.Skirmish[mapId];
    players = [
      new() { faction = f.ToString() },
      new() { faction = foe.ToString(), color = f == foe ? (f == 'r' ? 0x3a8adf : 0xd83a4a) : null }, Wild.Player,
    ];
  }
  public override void Setup(Session g) {
    g.sim.Base(0, g.sim.map.bases[0]);
    g.sim.Base(1, g.sim.map.bases[1]);
    Wild.Settle(g.sim, 2);
    g.ais.Add(new Ai(g.sim, 1, level));
    g.Aim("win", "Destroy all enemy buildings");
    Tick(g);
  }
  public override void Tick(Session g) {
    List<Entity> P = g.sim.posts;
    int mine = P.Count(e => e.own == 0), theirs = P.Count(e => e.own == 1);
    if (P.Count > 0) g.Aim("posts", $"Outposts: {mine} of {P.Count} yours" + (theirs > 0 ? $", {theirs} theirs" : ""));
    if (g.sim.Builds(1).Count == 0) { g.Done("win"); g.Win(); }
    if (g.sim.Builds(0).Count == 0) g.Lose("All your buildings are gone.");
  }
  public override (double x, double y)? Goal(Session g) => g.sim.Builds(1).First() is Entity e ? (e.x, e.y) : null;
}

/// <summary>Wild mutants: they belong to nobody and guard their thicket.</summary>
public static class Wild {
  public static PlayerOptions Player => new() { faction = "m", wild = true, ally = 99, color = 0x9a8a60 };
  public static void Settle(Sim s, int pl) {
    foreach (WildSite w in s.map.wilds) for (int i = 0; i < M.Round(w.n * Campaign.Few); i++)
      s.Spawn(i == 3 ? "m_acid" : "m_claw", pl, w.x + M.Cos(i * 2.1) * 1.1, w.y + M.Sin(i * 2.1) * 1.1, i);
  }
}
