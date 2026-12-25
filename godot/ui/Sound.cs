using Cinderfront.Core;
namespace Cinderfront;
public static class Sound { public static double volume = .7; public static void Play(string name, double v = 1, double pan = 0) { } }
public static class Music { public static double volume = .5, heat; public static void Play(char f) { } public static void Heat(double k) { } }
public static class Voice {
  public static string mode = "normal"; public static bool Speaking => false;
  public static void Set(string m) => mode = m;
  public static void Load(char f) { }
  public static void Hush() { }
  public static double Talking(string id) => 0;
  public static bool Say(string id, string kind, bool must = false) => false;
  public static void Select(string id) { }
  public static void Order(string id, bool attack) { }
  public static double Story(string who, string text) => 0;
}
public static class Heard {
  public static (double, double) At(View v, double x, double y) => (0, 0);
  public static void Event(Ev e, Sim s, View v, double k, int me) { }
}
