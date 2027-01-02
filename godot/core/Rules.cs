namespace Cinderfront.Core;

/// <summary>Numbers of the rules. What belongs to a single unit, building or ability stands in data/*.json.</summary>
public static class Rules {
  /// <summary>Saved games only run with the rules they were played with. See RULES in src/data.js.</summary>
  public const int Version = 6;
  /// <summary>Ticks per second.</summary>
  public const int Tick = 20;
  public const double Dt = 1.0 / Tick;
  public const int MaxSupply = 100;
  /// <summary>Height of one terrain level.</summary>
  public const double Level = 2;
  public static readonly string[] Roman = ["", "I", "II", "III"];
}

/// <summary>
/// Survivors: share of the price gained by stripping and paid for restoring, health of a restored machine, seconds a wreck lasts, health
/// share below which mutants can be tamed, largest supply.
/// </summary>
public static class Wreck { public const double Strip = .5, Fix = .35, Hp = .6, Last = 90, Tame = .6, TameSup = 3; }

/// <summary>
/// Mutants: share of a price left as biomass, seconds it lasts, health per biomass, pods without land, cells per extra pod, most pods,
/// damage per second to foreign buildings; growing by eating: stages, factors, biomass per stage as a share of the price; share of
/// overgrown cells that carry plants; reach left in the dust of a Veil Moth.
/// </summary>
public static class Growth {
  public const double Part = .2, Last = 40, Heal = 4, Base = 3, Land = 190, Max = 16, Rot = 1.6, Size = 1.13, Hp = 1.2, Dmg = 1.12, Meal = .45,
    Bush = .16, Dim = .5;
  public const int Stages = 2;
}

/// <summary>
/// Energy of Mutants, Robots and Elites per second: main building, fusion cell, sunleaf, sunwind mast; what can be stored, extra room per power
/// house. Robots only: energy per second used per supply, by a working factory, by a tower; slowest pace without power; energy from a plant and from biomass; assembly line: gain per unit of
/// the same kind, most gain, seconds to change over; seconds the ground stays burnt; explosion of a power house.
/// </summary>
public static class Grid {
  public const double Core = 1.1, Fusion = 1.7, Leaf = 1.1, Wind = 1.1, Store = 300, Cell = 120, Unit = .033, Shop = .4, Gun = .12, Low = .45,
    Start = 60, Plant = 5, Meat = .8, Warm = .15, Hot = .9, Retool = 5, Ash = 60, Blast = 3.4, BurnUnit = 115, BurnBuild = 70;
  public static double Make(string? m) => m switch { "core" => Core, "fusion" => Fusion, "leaf" => Leaf, "wind" => Wind, _ => 0 };
}

/// <summary>Survivors: extra range for whoever shoots out of a bunker.</summary>
public static class Bunker { public const double Rg = 1; }

/// <summary>Robots, the mind: pace without a core, the three directives, how many machines are linked and what each link gives.</summary>
public static class Mind { public const double Lost = .55, Speed = 1.2, Fire = 1.18, Armour = 2, Link = 6, Pulse = .05; }

/// <summary>
/// Elites: seconds a pod falls, its impact and radius, seconds until a recalled unit is gone, seconds it stays at least, share of health per
/// second up there, share of damage that gets through an Aegis.
/// </summary>
public static class Orbit { public const double Fall = 2, Hit = 26, R = 1.5, Up = 2.2, Stay = 5, Heal = .08, Ward = .65; }

/// <summary>Buildings from above. Robots: seconds of the fall, damage and radius; Elites: seconds until the cruiser has set it down.</summary>
public static class Landing { public const double Shot = 1.5, Hit = 32, R = 1.2, Lower = 5; }

/// <summary>Who shoots at whom without an order, see Sim.Crowd.</summary>
public static class Spread { public const double Ahead = 2.5, Free = .5, Each = 4, Most = 4, Dead = 9, Keep = .6, Hot = .5; }

/// <summary>High ground: difference in height that counts, extra range for shots down, share of the damage that shots up do.</summary>
public static class High {
  public const double Step = 1.2, Rg = 1.5, Up = .75;
  /// <summary>These come down from above and do not care.</summary>
  public static bool Lob(string fx) => fx is "shell" or "glob" or "resin" or "missile" or "coconut" or "bird";
}

/// <summary>Outposts: how close soldiers have to stand, seconds to take one, seconds to throw out whoever holds it.</summary>
public static class Post { public const double R = 3.4, Take = 8, Lose = 5; }

/// <summary>Hidden things: cells from which units and towers notice them, ticks a shot gives them away, most traps per player.</summary>
public static class Hide { public const double Near = 2.4, Tower = 5, Shot = 30; public const int Traps = 24; }

/// <summary>The three tiers of a main building: price, seconds, extra health, the house each step needs.</summary>
public static class Tier {
  public static readonly double[][] Cost = [[0, 0], [0, 0], [200, 50], [300, 150]];
  public static readonly double[] T = [0, 0, 45, 65], Hp = [0, 0, 400, 900];
  /// <summary>Seconds until a new favour is ready for the first time.</summary>
  public const double First = 20;
  public static string Req(char f, int n) => (f, n) switch {
    ('s', 2) => "s_bar", ('s', _) => "s_tech", ('m', 2) => "m_pit", ('m', _) => "m_den", ('r', 2) => "r_line", ('r', _) => "r_tech",
    (_, 2) => "e_bar", _ => "e_tech",
  };
}
