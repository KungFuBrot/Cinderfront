using System;
using System.Collections.Generic;
using System.Linq;
using Cinderfront.Core;
using Godot;

namespace Cinderfront;

/// <summary>Games that were kept, one file each.</summary>
public static class Games {
  const string Folder = "user://games";
  const int Most = 60;
  static string[] Files => DirAccess.DirExistsAbsolute(Folder) ? [.. DirAccess.GetFilesAt(Folder).Where(f => f.EndsWith(".json")).OrderDescending()] : [];
  public static int Count => Files.Length;
  /// <summary>The newest first.</summary>
  public static IEnumerable<(string file, Tape tape)> All() {
    foreach (string f in Files) if (Tape.Read(FileAccess.GetFileAsString($"{Folder}/{f}")) is Tape t) yield return (f, t);
  }
  public static bool Keep(Tape t) {
    DirAccess.MakeDirRecursiveAbsolute(Folder);
    using (FileAccess? f = FileAccess.Open($"{Folder}/{t.at:D12}.json", FileAccess.ModeFlags.Write)) {
      if (f == null) return false;
      f.StoreString(t.Text());
    }
    foreach (string old in Files.Skip(Most)) Drop(old);
    return true;
  }
  public static void Drop(string file) => DirAccess.RemoveAbsolute($"{Folder}/{file}");
}

public sealed partial class Shell {
  // What has to be remembered of a match, so that it can be played again. Missions tell a story and are not kept
  Tape? NewTape(Mission m, uint seed) => m switch {
    Arena a => new() { kind = a.bases ? "bases" : "army", map = a.bases ? ar.land : ar.map, sides = [.. a.sides.Select(s => new Core.Side { f = s.f, level = s.level, army = new(s.army) })], rich = a.rich, seed = seed },
    Skirmish => new() { kind = "skirmish", map = sk.map, sides = [new() { f = sk.f }, new() { f = sk.foe, level = level }], seed = seed },
    Duel d => new() { kind = "duel", map = d.deal.Map, sides = [new() { f = d.deal.F0 }, new() { f = d.deal.F1 }], names = [d.deal.Name0, d.deal.Name1], me = d.me, seed = seed },
    _ => null,
  };
  void KeepButton(HBoxContainer h) {
    if (ses?.sim.tape is not Tape t || ses.result is not Result r) return;
    Button b = null!;
    b = h.Add(Look.Btn("Save this game", () => {
      bool[] stands = [ses.sim.Homes(0).Count > 0, ses.sim.Homes(1).Count > 0];
      (t.time, t.at) = (ses.time, (long)Time.GetUnixTimeFromSystem());
      t.end = mis is Arena ? r.winner : stands[0] == stands[1] ? -1 : stands[0] ? 0 : 1;
      b.Text = Games.Keep(t) ? "Saved" : "No room to save";
      b.Disabled = true;
    }));
  }
  void SavedPage() {
    Look.Set('s');
    VBoxContainer p = Page(ArenaPage, true, .55f, false);
    Head(p, "Saved games", "Fights, skirmishes and duels that you kept at the end. They are played again exactly as they were, and you can pause, speed up and look wherever you like.");
    if (Main.Mobile) Buttons(p).Add(Look.Btn("Back", ArenaPage, "Main"));
    GridContainer g = new() { Columns = 7 };
    g.AddThemeConstantOverride("h_separation", 22);
    g.AddThemeConstantOverride("v_separation", 8);
    foreach (var (file, t) in Games.All()) {
      string Who(int i) => t.kind == "duel" ? t.names[i] : Data.Factions[t.sides[i].f].name;
      string Col(int i) => Look.Tint(Css(Data.Factions[t.sides[i].f].color), Who(i));
      Godot.Collections.Dictionary d = Time.GetDatetimeDictFromUnixTime(t.at + (long)Time.GetTimeZoneFromSystem()["bias"] * 60);
      string map = t.kind == "army" ? Arena.Grounds.TryGetValue(t.map, out var o) ? o.name : "" : Maps.Skirmish.TryGetValue(t.map, out var k) ? k.Item1 : "";
      g.Add(Look.Label($"{d["day"]} {"Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".Split(' ')[(int)d["month"] - 1]} {d["year"]}, {(int)d["hour"]:00}:{(int)d["minute"]:00}", 14, Look.Dim));
      g.Add(Look.Rich($"[b]{Col(0)}[/b] vs [b]{Col(1)}[/b]", 15, 250));
      g.Add(Look.Label($"{t.kind switch { "army" => "Two armies", "bases" => "With bases", "duel" => "Duel", _ => "Skirmish" }}, {map}", 14));
      g.Add(Look.Label(Look.Clock(t.time), 14));
      g.Add(Look.Label(t.end < 0 ? "Nobody won" : t.kind == "skirmish" ? t.end == 0 ? "You won" : "You lost" : Who(t.end) + (Who(t.end).EndsWith('s') && t.kind != "duel" ? " win" : " wins"), 14));
      if (t.Playable) g.Add(Look.Btn("Watch", () => Start(Arena.Of(t)), "Small")); else g.Add(Look.Label("Older rules", 14, Look.Dim));
      g.Add(Look.Btn("Delete", () => { Games.Drop(file); SavedPage(); }, "Small"));
    }
    if (g.GetChildCount() > 0) p.Add(g);
    else p.Add(Look.Label("Nothing here yet. When a fight or a skirmish is over, press “Save this game”.", 16));
    if (!Main.Mobile) Buttons(p).Add(Look.Btn("Back", ArenaPage, "Main"));
  }
}
