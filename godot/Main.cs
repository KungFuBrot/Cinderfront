using Godot;
using Cinderfront.Core;

namespace Cinderfront;

/// <summary>The program: loads the data and shows the menu.</summary>
public sealed partial class Main : Node {
  public override void _Ready() {
    static string Read(string n) => FileAccess.GetFileAsString($"res://data/{n}.json");
    Data.Load(Read);
    Campaign.Load(Read);
    Model.LoadAll();
    string[] args = OS.GetCmdlineUserArgs();
    if (args.Length > 0 && args[0] == "lab") { AddChild(new Lab(args)); return; }
    GetTree().Quit();
  }
}
