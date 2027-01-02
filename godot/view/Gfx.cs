using System.Collections.Generic;

namespace Cinderfront;

/// <summary>Graphics settings. Every part can be changed on its own, a preset sets all of them at once.</summary>
public sealed class Gfx {
  public string name = "mid";
  public int models = 2, surface = 1, shadows = 2, effects = 2, nature = 2, edges = 1, glow = 1, weather = 2;
  /// <summary>Share of the pixels of the screen that are really drawn. 0: as many as the machine can take, see View.Pace.</summary>
  public double resolution, auto = 1;
  public double Scale => resolution > 0 ? resolution : auto;
  /// <summary>Key, name, and the choices from cheap to expensive.</summary>
  public static readonly (string key, string name, string[] choices)[] Options = [
    ("models", "Models", ["Simple", "Reduced", "Medium", "Fine", "Very fine"]), ("surface", "Surfaces", ["Plain", "Detailed"]),
    ("shadows", "Shadows", ["Off", "Low", "Medium", "High", "Very high"]), ("effects", "Smoke and explosions", ["Few", "Reduced", "Full"]),
    ("nature", "Plants and animals", ["Few", "Reduced", "Full"]), ("edges", "Smooth edges", ["Off", "Fast", "Good", "Best"]), ("glow", "Glow", ["Off", "On"]),
    ("weather", "Weather", ["Off", "Day and night", "Everything"]),
  ];
  public static readonly OrderedDictionary<string, string> Names = new() {
    ["min"] = "Very low", ["low"] = "Low", ["mid"] = "Medium", ["high"] = "High", ["max"] = "Very high", ["own"] = "Custom",
  };
  public static Gfx Preset(string n) {
    int[] v = n switch {
      "min" => [0, 0, 0, 0, 0, 0, 0, 1], "low" => [1, 0, 1, 1, 1, 1, 0, 2], "high" => [3, 1, 3, 2, 2, 3, 1, 2], "max" => [4, 1, 4, 2, 2, 3, 1, 2], _ => [2, 1, 2, 2, 2, 2, 1, 2],
    };
    Gfx g = new() { name = n, auto = 1 };
    for (int i = 0; i < v.Length; i++) g[Options[i].key] = v[i];
    return g;
  }
  public int this[string k] {
    get => k switch { "models" => models, "surface" => surface, "shadows" => shadows, "effects" => effects, "nature" => nature, "edges" => edges, "weather" => weather, _ => glow };
    set {
      switch (k) {
        case "models": models = value; break;
        case "surface": surface = value; break;
        case "shadows": shadows = value; break;
        case "effects": effects = value; break;
        case "nature": nature = value; break;
        case "edges": edges = value; break;
        case "weather": weather = value; break;
        default: glow = value; break;
      }
    }
  }
  public Gfx Copy() => (Gfx)MemberwiseClone();
  /// <summary>Pixels per cell from which the finest and the middle level are used, and how many corners one picture may have.</summary>
  public static readonly (double fine, double mid, double max)[] ModelsAt = [(1e9, 1e9, 9e4), (1e9, 34, 1.4e5), (78, 21, 2.2e5), (48, 0, 1.6e6), (24, 0, 5e6)];
  public static readonly int[] ShadowSize = [256, 1024, 2048, 3072, 4096];
  public static readonly double[] Particles = [.35, .65, 1], Growth = [0, .4, 1];
}
