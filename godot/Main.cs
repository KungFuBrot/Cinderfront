using Godot;
using Cinderfront.Core;

namespace Cinderfront;

public partial class Main : Node {
  public override void _Ready() {
    Data.Load(n => FileAccess.GetFileAsString($"res://data/{n}.json"));
    Campaign.Load(n => FileAccess.GetFileAsString($"res://data/{n}.json"));
    Session g = new(new Skirmish('s', 'r', "cauldron", "normal"), 1);
    for (int i = 0; i < 200; i++) g.Step();
    GD.Print($"tick {g.sim.tick}, {g.sim.list.Count} things, {RenderingServer.GetVideoAdapterName()}, {RenderingServer.GetCurrentRenderingMethod()}");
    GetTree().Quit();
  }
}
