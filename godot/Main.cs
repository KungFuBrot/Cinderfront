using Godot;
using Cinderfront.Core;

namespace Cinderfront;

/// <summary>The program: loads the data and shows the menu.</summary>
public sealed partial class Main : Node {
  public override void _Ready() {
    System.Globalization.CultureInfo.CurrentCulture = System.Globalization.CultureInfo.DefaultThreadCurrentCulture = System.Globalization.CultureInfo.InvariantCulture; // 1.5 and not 1,5
    static string Read(string n) => FileAccess.GetFileAsString($"res://data/{n}.json");
    Data.Load(Read);
    Campaign.Load(Read);
    Look.Load(Read);
    Model.LoadAll();
    string[] args = OS.GetCmdlineUserArgs();
    if (args.Length > 0 && args[0] == "lab") { Lab.On = true; AddChild(new Lab(args)); return; }
    if (args.Length > 0 && args[0] == "tour") { Lab.On = true; AddChild(new Tour(args)); return; }
    AddChild(new Shell());
  }
}
