using Godot;
using Cinderfront.Core;

namespace Cinderfront;

/// <summary>The program: loads the data and shows the menu.</summary>
public sealed partial class Main : Node {
  /// <summary>The Android version: fingers instead of a mouse, and for now only arena, codex, intro film and settings.</summary>
  public static bool Mobile;
  public override void _Ready() {
    System.Globalization.CultureInfo.CurrentCulture = System.Globalization.CultureInfo.DefaultThreadCurrentCulture = System.Globalization.CultureInfo.InvariantCulture; // 1.5 and not 1,5
    string[] args = OS.GetCmdlineUserArgs();
    Mobile = OS.HasFeature("mobile") || System.Array.IndexOf(args, "mobile=1") >= 0;
    static string Read(string n) => FileAccess.GetFileAsString($"res://data/{n}.json");
    Data.Load(Read);
    Campaign.Load(Read);
    Look.Load(Read);
    Model.LoadAll();
    if (args.Length > 1 && args[0] == "licenses") { Licenses(args[1]); GetTree().Quit(); return; }
    if (args.Length > 0 && args[0] == "lab") { Lab.On = true; AddChild(new Lab(args)); return; }
    if (args.Length > 0 && args[0] == "tour") { Lab.On = true; AddChild(new Tour(args)); return; }
    AddChild(new Shell());
  }
  // Writes what the engine asks to be passed on with every game
  static void Licenses(string path) {
    System.Text.StringBuilder s = new("Cinderfront\n\nUnit and story voices: Kokoro-82M by hexgrad (Apache License 2.0), https://huggingface.co/hexgrad/Kokoro-82M\n"
      + "Sound effects: cut from CC0 recordings, mostly the USC Sound Effects Library, see https://github.com/KungFuBrot/Cinderfront/blob/master/docs/sounds.md\n"
      + "Runs on .NET, Copyright (c) .NET Foundation and Contributors (MIT License, text as below)\n\nMade with the Godot Engine, https://godotengine.org\n\n");
    s.Append(Engine.GetLicenseText()).Append("\n\nParts of the engine that come from others\n\n");
    foreach (Godot.Collections.Dictionary c in Engine.GetCopyrightInfo()) {
      s.Append(c["name"]).Append('\n');
      foreach (Godot.Collections.Dictionary q in (Godot.Collections.Array)c["parts"]) {
        foreach (Variant who in (Godot.Collections.Array)q["copyright"]) s.Append("  Copyright (c) ").Append(who).Append('\n');
        s.Append("  License: ").Append(q["license"]).Append('\n');
      }
    }
    foreach (var (k, v) in Engine.GetLicenseInfo()) s.Append("\n---------- ").Append(k).Append(" ----------\n").Append(v).Append('\n');
    System.IO.File.WriteAllText(path, s.ToString());
  }
}
