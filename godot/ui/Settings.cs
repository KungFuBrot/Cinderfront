using System;
using Godot;

namespace Cinderfront;

/// <summary>What the player has chosen, and the missions he has won. Kept in a file.</summary>
public static class Settings {
  const string Path = "user://settings.cfg";
  static readonly ConfigFile file = new();
  static Settings() => file.Load(Path);
  public static T Get<[MustBeVariant] T>(string k, T d) => file.HasSectionKey("game", k) ? file.GetValue("game", k).As<T>() : d;
  public static void Set<[MustBeVariant] T>(string k, T v) { file.SetValue("game", k, Variant.From(v)); file.Save(Path); }

  public static bool Won(string id) => Get("won_" + id, false);
  /// <summary>Most bonus goals reached in one go.</summary>
  public static int Stars(string id) => Get("stars_" + id, 0);
  public static void Win(string id, int stars) { Set("won_" + id, true); Set("stars_" + id, Math.Max(stars, Stars(id))); }
  /// <summary>Decisions of the campaign, so that later missions remember them.</summary>
  public static void Remember() {
    if (file.HasSection("choices")) foreach (string k in file.GetSectionKeys("choices")) Core.Campaign.choices[k] = file.GetValue("choices", k).As<int>();
    Core.Campaign.onChoice = (k, v) => { file.SetValue("choices", k, v); file.Save(Path); };
  }
  /// <summary>No graphics card of its own. Strong defaults are only for those that can take them.</summary>
  public static bool Weak => RenderingServer.GetVideoAdapterType() != RenderingDevice.DeviceType.DiscreteGpu;
  /// <summary>Graphics: a preset, or every part on its own.</summary>
  public static Gfx Graphics() {
    string n = Get("gfx", "");
    if (n is "" or "own") {
      Gfx g = Gfx.Preset(Main.Mobile ? "low" : Weak ? "mid" : "high");
      if (n == "") return Res(g);
      g.name = "own";
      foreach (var (k, _, choices) in Gfx.Options) g[k] = Math.Clamp(Get("gfx_" + k, g[k]), 0, choices.Length - 1);
      return Res(g);
    }
    return Res(Gfx.Preset(n));
    static Gfx Res(Gfx g) { g.resolution = Get("resolution", 0.0); return g; }
  }
  public static void Save(Gfx g) {
    Set("gfx", g.name);
    Set("resolution", g.resolution);
    if (g.name == "own") foreach (var (k, _, _) in Gfx.Options) Set("gfx_" + k, g[k]);
  }
}
