using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Cinderfront.Core;

[Flags]
public enum Tag { None = 0, Light = 1, Armored = 2, Bio = 4, Mech = 8, Massive = 16, Building = 32 }

public sealed class Weapon {
  /// <summary>Damage, range in cells, seconds between shots, splash radius, projectile speed (0 = instant), cells a victim is thrown back.</summary>
  public double dmg, rg, cd, spl, v, push;
  /// <summary>Smallest range; seconds of blindness; extra damage per hit in a row; seconds to gather current; energy per shot.</summary>
  public double min, blind, heat, charge, en;
  /// <summary>Missiles per salvo.</summary>
  public int n = 1;
  /// <summary>'g' ground, 'a' air. fx is the look and the sound.</summary>
  public string vs = "g", fx = "";
  /// <summary>Muzzle on the model, for the side guns of super units.</summary>
  public double[]? at;
  /// <summary>Extra damage against a tag.</summary>
  public Dictionary<string, double>? bonus;
  public bool suicide;
  /// <summary>
  /// Half angle of a spray that hits everybody in it; jumps of a lightning; share of the damage for everybody else in the line of fire;
  /// seconds the victim is slowed; armour eaten per hit; share of the damage that heals the shooter; gain in pace while it keeps firing;
  /// cells per second of a beam that never goes out, and seconds the ground burns behind it.
  /// </summary>
  public double cone, line, slow, rust, drink, spin, sweep, trail;
  public int chain;
  /// <summary>Side guns that cannot be pointed backwards: how far to each side, in radians.</summary>
  public double arc;
  /// <summary>Sets the victim on fire; a puddle that stays; the small bombs it sheds.</summary>
  public Blaze? fire;
  /// <summary>Towers that stand together add their shots to this one.</summary>
  public Join? join;
  /// <summary>A spray that heals its own side and lets the ground bloom.</summary>
  public Bloom? bloom;
  public Combo? combo;
  public Cloud? pool;
  public Weapon? bomb;
  [JsonIgnore] public (Tag tag, double d)[] extra = [];
  [JsonIgnore] public bool ground, air;
  public void Ready() {
    extra = bonus?.Select(b => (Enum.Parse<Tag>(b.Key, true), b.Value)).ToArray() ?? [];
    ground = vs.Contains('g');
    air = vs.Contains('a');
    bomb?.Ready();
  }
}
/// <summary>How a heavy unit moves: seconds to full speed and to a stop, radians per second for hull and turret, and whether it drifts.</summary>
public sealed class Mass { public double acc, stop, turn, turret; public bool glide; }
/// <summary>Cells to the next tower, how many of them help, and how much every one more adds for all.</summary>
public sealed class Join { public double link, gain; public int crew; }
/// <summary>Every n-th blow does mul times the damage and throws the victim push cells back.</summary>
public sealed class Combo { public int n; public double mul, push; }
public sealed class Trap { public double r, dmg, hold, again, spl; public Cloud? cloud; }
public sealed class Cloud { public double r, dps, t; }
public sealed class Bloom { public double heal, lawn, last; }
public sealed class Blaze { public double dps, t; }
public sealed class Heal { public double rate, rg; }

/// <summary>A unit or a building. The names are those of the data files.</summary>
public sealed class Def {
  public string id = "", n = "", d = "";
  public string f = "", kind = "";
  public string[] tags = [];
  public double hp, ar, sp, r, si, sup, t;
  /// <summary>Ore and energy. Survivors pay everything in ore, see Data.Bill.</summary>
  public double[] cost = [0, 0];
  public int tier = 1;
  public string? from;
  public string[] req = [];
  public Weapon[]? w, guns;
  public Weapon? siege;
  public string[]? ab;
  public bool worker, air, only, eat, boom;
  /// <summary>Units: how many come from one order; who comes along; seconds of life; who fires together; radius of the shield.</summary>
  public int pair = 1;
  public JsonElement? with;
  public double life, rank, aura, nose;
  /// <summary>Share of a hit from the front that the shield takes; can go into a bunker; how many a bunker has room for.</summary>
  public double block;
  public bool foot;
  public int hold;
  /// <summary>Seconds it needs to put itself together after it has landed in pieces; what it turns into in the air, and what it was on the ground.</summary>
  public double kit;
  public string? jet, @base;
  public Heal? heal;
  public Mass? mass;
  public string? body, gene;
  // buildings
  public int size;
  public bool hq, up, cradle, steep, pod, special, line, inert, free;
  public double creep, near, tie;
  public string? make;
  public Trap? trap;
  public double[]? gives;
  /// <summary>Elites: this house can take off; what it is in the air has the name of the house here.</summary>
  public bool aloft;
  public string? house;

  [JsonIgnore] public char F;
  [JsonIgnore] public bool unit, building;
  [JsonIgnore] public Tag tag;
  [JsonIgnore] public string? withId;
  [JsonIgnore] public int withN;
  public bool Has(Tag t) => (tag & t) != 0;
  public Def Copy() => (Def)MemberwiseClone();
  public double Price => cost[0] + cost[1];
  public void Ready() {
    F = f[0];
    unit = kind == "u";
    building = kind == "b";
    foreach (string s in tags) tag |= Enum.Parse<Tag>(s, true);
    foreach (Weapon x in Arms) x.Ready();
    if (with is JsonElement e) { withId = e[0].GetString(); withN = e[1].GetInt32(); }
  }
  [JsonIgnore] public IEnumerable<Weapon> Arms => (w ?? []).Concat(guns ?? []).Concat(siege != null ? [siege] : []);
}

public sealed class Ability {
  public string id = "", n = "", d = "", type = "";
  /// <summary>Seconds of cooldown, health it costs, radius, damage, range, damage per second, energy, ore.</summary>
  public double cd, hp, r, dmg, rg, dps, en, ore;
  /// <summary>Seconds it lasts, seconds of warning before it starts, seconds until it is ready for the first time.</summary>
  public double t, wait, first, wreck, ash, heal, gain, speed;
  /// <summary>free: nobody has to research it.</summary>
  public bool each, set, free;
  public int shells;
  /// <summary>Joined Beam: how close the others have to be, how many of them, and how much each one more adds for all (gain).</summary>
  public double link;
  public int crew;
  public Off? off;
  /// <summary>Dragonfire: what the ground does while it burns, and the overgrowth after it (radius, seconds). Daybreak: seconds it burns (last), cells per second the beam travels (speed).</summary>
  public Blaze? fire;
  public double lawn, last;
  public Cloud? fallout;
  /// <summary>Favours only: faction and tier.</summary>
  public string? f;
  public int tier;
  public string[]? who;
  public sealed class Off { public string n = "", d = ""; }
}
public sealed class Faction {
  public string id = "", name = "", motto = "", style = "", worker = "", hq = "", supply = "", second = "";
  public int color, glow;
  public string[] traits = [];
}
public sealed class Upgrade { public Dictionary<string, string> n = []; public string d = ""; public int max; }
/// <summary>What has to be researched before units can use an ability.</summary>
public sealed class Lesson { public string ab = "", at = ""; public int tier = 9; public List<Def> who = []; public double[] cost = [0, 0]; public double t; }

/// <summary>Everything from the data files, loaded once at the start.</summary>
public static class Data {
  public static readonly List<Def> Units = [], Buildings = [];
  public static readonly Dictionary<string, Def> All = [];
  public static readonly List<Ability> AbilityList = [];
  public static readonly Dictionary<string, Ability> Abilities = [];
  public static readonly Dictionary<char, Faction> Factions = [];
  public static readonly Dictionary<string, Upgrade> Upgrades = [];
  public static readonly Dictionary<char, string[]> TierLook = [];
  /// <summary>Faction, then ability. The order is the order of the units.</summary>
  public static readonly Dictionary<char, OrderedDictionary<string, Lesson>> Study = [];

  sealed class Flag : JsonConverter<bool> { // the files write 1 for yes
    public override bool Read(ref Utf8JsonReader r, Type t, JsonSerializerOptions o) => r.TokenType switch {
      JsonTokenType.Number => r.GetDouble() != 0, JsonTokenType.True => true, _ => false,
    };
    public override void Write(Utf8JsonWriter w, bool v, JsonSerializerOptions o) => w.WriteBooleanValue(v);
  }
  public static readonly JsonSerializerOptions Json = new() { IncludeFields = true, Converters = { new Flag() } };

  /// <summary>read: gives the text of a data file.</summary>
  public static void Load(Func<string, string> read) {
    if (All.Count > 0) return;
    foreach (string file in new[] { "units", "buildings" }) foreach (Def d in JsonSerializer.Deserialize<List<Def>>(read(file), Json)!) {
      d.Ready();
      if (d.@base == null) (d.unit ? Units : Buildings).Add(d); // what somebody turns into is in no list, only All knows it
      All[d.id] = d;
    }
    foreach (Def b in Buildings) if (b.aloft) { // nobody trains it and it is in no list, only All knows it
      Def d = new() {
        id = b.id + "_aloft", kind = "u", f = b.f, house = b.id, n = b.n, d = "In the air. It can only move, and land where there is room for it.", hp = b.hp, ar = b.ar,
        sp = Aloft.Sp, r = b.size * .42, si = b.si, cost = b.cost, t = b.t, tier = b.tier, tags = ["armored", "mech", "massive"], air = true,
      };
      d.Ready();
      All[d.id] = d;
    }
    foreach (Ability a in JsonSerializer.Deserialize<List<Ability>>(read("abilities"), Json)!) { AbilityList.Add(a); Abilities[a.id] = a; }
    foreach (Faction f in JsonSerializer.Deserialize<List<Faction>>(read("factions"), Json)!) Factions[f.id[0]] = f;
    using JsonDocument up = JsonDocument.Parse(read("upgrades"));
    foreach (JsonProperty p in up.RootElement.EnumerateObject()) {
      if (p.Name != "look") Upgrades[p.Name] = p.Value.Deserialize<Upgrade>(Json)!;
      else foreach (JsonProperty q in p.Value.EnumerateObject()) TierLook[q.Name[0]] = q.Value.Deserialize<string[]>(Json)!;
    }
    foreach (char f in Factions.Keys) Study[f] = Lessons(f);
  }
  public static void Load(string folder) => Load(n => File.ReadAllText(Path.Combine(folder, n + ".json")));

  // Price and seconds go by the tier of the first unit that has the ability
  static readonly double[][] LabCost = [[0, 0], [50, 25], [75, 75], [100, 100]];
  static readonly double[] LabT = [0, 25, 35, 45];
  static string LabAt(char f, string ab) => f switch {
    's' => "s_tech", 'r' => "r_tech", 'e' => "e_tech",
    _ => ab switch {
      "leap" => "m_pit", "pool" or "detonate" or "spores" or "brood" => "m_aci", "hurl" => "m_den", "dominate" or "scream" => "m_womb", "dragonfire" => "m_tree", _ => "m_bone",
    },
  };
  static OrderedDictionary<string, Lesson> Lessons(char f) {
    OrderedDictionary<string, Lesson> all = [];
    foreach (Def u in Units) if (u.F == f) foreach (string ab in u.ab ?? []) {
      if (Abilities[ab].free) continue;
      if (!all.TryGetValue(ab, out Lesson? l)) all[ab] = l = new Lesson { ab = ab, at = LabAt(f, ab) };
      l.who.Add(u);
      l.tier = Math.Min(l.tier, u.tier);
      l.cost = ab == "recall" ? [100, 75] : LabCost[l.tier];
      l.t = LabT[l.tier];
    }
    return all;
  }

  static readonly Dictionary<string, List<Def>> trains = [];
  /// <summary>Units a building can train.</summary>
  public static List<Def> Trains(string id) => trains.TryGetValue(id, out List<Def>? l) ? l : trains[id] = Units.Where(u => u.from == id).ToList();
  static readonly Dictionary<char, List<Ability>> specials = [];
  /// <summary>The favours of a faction, by tier.</summary>
  public static List<Ability> Specials(char f) => specials.TryGetValue(f, out List<Ability>? l) ? l
    : specials[f] = AbilityList.Where(a => a.tier > 0 && a.f![0] == f).OrderBy(a => a.tier).ToList();
  public static List<Def> Buildable(char f) => Buildings.Where(b => b.F == f && !b.special).ToList();
  /// <summary>Wrecks of these machines can be driven again.</summary>
  public static bool Drivable(Def d) => d.unit && d.Has(Tag.Mech) && !d.Has(Tag.Massive) && !d.worker && d.sup > 2;
  static readonly Dictionary<string, List<Lesson>> lessons = [];
  /// <summary>What a building teaches.</summary>
  public static List<Lesson> LessonsAt(string bid) {
    if (lessons.TryGetValue(bid, out List<Lesson>? l)) return l;
    return lessons[bid] = Study.TryGetValue(bid[0], out var s) ? s.Values.Where(x => x.at == bid).OrderBy(x => x.tier).ToList() : [];
  }
  /// <summary>Survivors have no energy. Whatever asks for some costs them ore instead.</summary>
  public static double[] Bill(char f, double[] c) => f == 's' && c[1] != 0 ? [c[0] + c[1], 0] : c;
  public static double[] UpCost(int lvl) => [75 + 75 * lvl, 75 + 50 * lvl];
  public static double UpTime(int lvl) => 45 + 20 * lvl;
  /// <summary>Everybody who can fight and stays on the field.</summary>
  public static List<Def> Fighters(char f) => Units.Where(u => u.F == f && u.from != null && !u.worker && (u.w != null || u.ab != null)).ToList();
}
