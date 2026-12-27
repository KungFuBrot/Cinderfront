using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Cinderfront.Core;
using Godot;

namespace Cinderfront;

/// <summary>
/// Mixer and effects. All effects lie in one long file with an index (tools/forge.py); it is cut into pieces in the background when the game
/// starts.
/// </summary>
public static class Sound {
  const int Rate = 44100, Far = 3;
  static readonly Dictionary<string, AudioStreamWav[]> bank = [];
  static Dictionary<string, string> alias = [];
  sealed class Crowd { public double t = -1e9, n; public int i; }
  static readonly Dictionary<string, Crowd> near = [];
  static readonly Dictionary<string, double> heavy = new() {
    ["shell"] = .75, ["impact"] = .8, ["boom"] = .7, ["crash"] = .7, ["boiler"] = .8, ["collapse"] = .7, ["bombs"] = .5, ["thud"] = .45, ["ray"] = .3, ["verdict"] = .6, ["slam"] = .8, ["lance"] = .6,
  };
  // milliseconds between two equal sounds
  static readonly Dictionary<string, double> gap = new() {
    ["saw"] = 110, ["laser"] = 45, ["rocket"] = 60, ["glob"] = 90, ["eat"] = 160, ["mg"] = 140, ["bees"] = 120, ["broadside"] = 60, ["claw"] = 55, ["melee"] = 60, ["blade"] = 60, ["clang"] = 80, ["gore"] = 80,
    ["glass"] = 80, ["shield"] = 70, ["flame"] = 160, ["steam"] = 200, ["shell"] = 70, ["impact"] = 70, ["boom"] = 120, ["alarm"] = 6000, ["err"] = 200,
    ["ebeam"] = 45, ["torch"] = 220, ["fall"] = 200, ["haul"] = 300, ["setdown"] = 150, ["podland"] = 90, ["hammer"] = 120, ["weld"] = 200, ["unfold"] = 250, ["grow"] = 250,
  };
  static readonly HashSet<string> plain = ["click", "order", "err", "built", "alarm", "radio", "objective", "sel_s", "sel_m", "sel_r", "sel_e"];
  static readonly List<AudioStreamPlayer2D> players = [];
  /// <summary>Everything that plays hangs below this node.</summary>
  public static Node home = null!;
  static int next;
  static double duck, quiet;
  static double vol = Settings.Get("sfx", .7);
  public static double volume { get => vol; set { vol = value; Level(); } }
  static float Db(double v) => v < .001 ? -80 : (float)(Math.Log10(v) * 20);
  static void Level() { if (AudioServer.GetBusIndex("Sfx") is > 0 and int i) AudioServer.SetBusVolumeDb(i, Db(vol)); }

  static int Bus(string name, string to, AudioEffect? fx = null) {
    int i = AudioServer.BusCount;
    AudioServer.AddBus();
    AudioServer.SetBusName(i, name);
    AudioServer.SetBusSend(i, to);
    if (fx != null) AudioServer.AddBusEffect(i, fx);
    return i;
  }
  static byte[] Bytes(string f) => FileAccess.GetFileAsBytes("res://assets/sound/" + f);
  public static JsonElement Json(string f) => JsonDocument.Parse(FileAccess.GetFileAsString("res://assets/sound/" + f)).RootElement;

  /// <summary>Builds the mixer below a node. Heavy blows have a way of their own, because they push everything else aside for a moment.</summary>
  public static void Start(Node at) {
    home = at;
    AudioServer.AddBusEffect(0, new AudioEffectHardLimiter { CeilingDb = -.5f });
    Bus("Sfx", "Master", new AudioEffectCompressor { Threshold = -4, Ratio = 5, AttackUs = 4000, ReleaseMs = 110 }); // only catches peaks, so that loud stays louder than quiet
    Bus("Small", "Sfx");
    Bus("Heavy", "Sfx");
    Bus("Ui", "Sfx"); // what the player does himself is never pushed aside
    Bus("Music", "Master");
    Bus("Voice", "Master");
    // Everything happens in the same wide valley between ruins. Distance takes the brightness away and leaves more of the valley: three steps
    for (int i = 0; i < Far; i++) foreach (string s in new[] { "Small", "Heavy" }) {
      int b = Bus(s + i, s, i == 0 ? null : new AudioEffectLowPassFilter { CutoffHz = i == 1 ? 5200 : 1700, Resonance = .3f });
      AudioServer.AddBusEffect(b, new AudioEffectReverb { RoomSize = .62f, Damping = .72f, Spread = 1, Hipass = .12f, PredelayMsec = 32, PredelayFeedback = .12f, Dry = 1, Wet = .04f + .07f * i });
    }
    Level();
    for (int i = 0; i < 64; i++) {
      AudioStreamPlayer2D p = new() { MaxDistance = 1e6f, Attenuation = 0.0001f, PanningStrength = 3 };
      players.Add(p);
      at.AddChild(p);
    }
    byte[] mp3 = Bytes("sfx.tape");
    JsonElement all = Json("sfx.json"), index = all.GetProperty("index");
    alias = all.GetProperty("alias").Deserialize<Dictionary<string, string>>()!;
    Task.Run(() => {
      Dictionary<string, AudioStreamWav[]> b = [];
      short[] x = Decode(mp3);
      int click = 0; // decoders shift the tape by a few milliseconds, so the click at 0.1 s tells where it really starts
      for (int i = 0; i < Rate * .4; i++) if (Math.Abs((int)x[i]) > Math.Abs((int)x[click])) click = i;
      foreach (JsonProperty p in index.EnumerateObject())
        b[p.Name] = [.. p.Value.EnumerateArray().Select(e => Cut(x, Math.Max(0, click + (int)((e[0].GetDouble() - .1) * Rate) - 40), (int)(e[1].GetDouble() * Rate) + 40))];
      Callable.From(() => { foreach (var (k, v) in b) bank[k] = v; }).CallDeferred();
    });
  }
  /// <summary>A whole mp3 as mono samples.</summary>
  static short[] Decode(byte[] mp3) {
    AudioStreamMP3 s = new() { Data = mp3 };
    AudioStreamPlayback p = s.InstantiatePlayback();
    p.Start();
    int n = (int)(s.GetLength() * Rate), at = 0;
    float k = Rate / (float)AudioServer.GetMixRate();
    short[] x = new short[n];
    while (at < n) {
      Vector2[] v = p.MixAudio(k, Math.Min(4096, n - at));
      if (v.Length == 0) break;
      foreach (Vector2 q in v) x[at++] = (short)Math.Clamp((q.X + q.Y) * 16383f, -32767, 32767);
    }
    return x;
  }
  static AudioStreamWav Cut(short[] x, int at, int len) {
    len = Math.Max(1, Math.Min(len, x.Length - at));
    byte[] d = new byte[len * 2];
    Buffer.BlockCopy(x, at * 2, d, 0, d.Length);
    return new AudioStreamWav { Data = d, Format = AudioStreamWav.FormatEnum.Format16Bits, MixRate = Rate };
  }
  /// <summary>One line out of a tape with voices.</summary>
  public static async Task<short[]> Tape(string file) { byte[] b = Bytes(file); return await Task.Run(() => Decode(b)); }
  public static AudioStreamWav Line(short[] tape, double at, double len) => Cut(tape, (int)(Math.Max(0, at - .02) * Rate), (int)((len + .1) * Rate));

  /// <summary>
  /// v: 1 close by to 0 out of hearing, pan: -1 left to 1 right. Distance also takes the brightness away, and a crowd of equal sounds gets
  /// quieter each.
  /// </summary>
  public static void Play(string name, double v = 1, double pan = 0) {
    name = alias.GetValueOrDefault(name, name);
    if (v < .03 || vol < .01 || !bank.TryGetValue(name, out AudioStreamWav[]? l)) return;
    double t = Time.GetTicksMsec(), h = heavy.GetValueOrDefault(name);
    if (!near.TryGetValue(name, out Crowd? N)) near[name] = N = new Crowd();
    if (t - N.t < gap.GetValueOrDefault(name, 55)) return;
    N.n = N.n * Math.Exp(-(t - N.t) / (h > 0 ? 1500 : 450)) + 1;
    N.t = t;
    N.i = (N.i + 1 + Tone.dice.Next(Math.Max(1, l.Length - 1))) % l.Length;
    v = Math.Min(1, v);
    // one that is free, or the one that has been busy the longest: otherwise long sounds would be cut off in a big battle
    AudioStreamPlayer2D? p = null;
    for (int i = 0; i < players.Count && p == null; i++) if (!players[++next % players.Count].Playing) p = players[next % players.Count];
    p ??= players.MaxBy(q => q.GetPlaybackPosition())!;
    int far = v > .6 ? 0 : v > .3 ? 1 : 2;
    p.Stream = l[N.i];
    p.PitchScale = plain.Contains(name) || name == "torch" ? 1 : (float)(.93 + Tone.R() * .14);
    p.VolumeDb = Db(v / (.7 + .3 * N.n)) + 3; // for the engine the middle of the picture is 6 dB quieter than one side, for the browser 3
    p.Bus = plain.Contains(name) ? "Ui" : (h > 0 ? "Heavy" : "Small") + far;
    Vector2 size = home.GetViewport().GetVisibleRect().Size;
    p.Position = new Vector2(size.X * (float)(.5 + Math.Clamp(pan, -.8, .8) * .5), size.Y / 2);
    p.Play();
    if (h > 0) duck = Math.Max(duck, h * v);
  }
  /// <summary>Every frame: a heavy blow pushes everything else aside for a moment, that is what makes it feel loud.</summary>
  public static void Step(double dt) {
    duck *= Math.Exp(-dt / .2);
    Voice.Step();
    quiet += ((Voice.Speaking ? 1 : 0) - quiet) * Math.Min(1, dt * 4); // whoever tells the story is not talked over
    AudioServer.SetBusVolumeDb(AudioServer.GetBusIndex("Small"), Db((1 - duck * .55) * (1 - quiet * .35)));
    AudioServer.SetBusVolumeDb(AudioServer.GetBusIndex("Heavy"), Db(1 - quiet * .3));
    Music.Step(dt, (1 - duck * .75) * (1 - quiet * .5));
  }
}

/// <summary>
/// The score: two tracks per faction, equally long and always in step. A calm one while you build, and one that is laid over it as soon as
/// there is fighting.
/// </summary>
public static class Music {
  const double Lead = .25; // the files start this much before the loop
  static readonly Dictionary<char, double> length = new() { ['s'] = 48 * 240 / 96.0, ['m'] = 40 * 240 / 76.0, ['r'] = 48 * 240 / 100.0, ['e'] = 48 * 240 / 84.0, ['x'] = 32 * 240 / 66.0 };
  public static double volume = Settings.Get("music", .5), heat;
  static double war;
  static char now;
  sealed class Tape { public AudioStreamPlayer p = null!; public AudioStreamSynchronized s = null!; public double k; public bool out_; }
  static readonly List<Tape> tapes = [];
  public static void Heat(double k) => heat = Math.Min(1, heat + k);
  public static void Play(char f) {
    if (now == f) return;
    now = f;
    foreach (Tape t in tapes) t.out_ = true;
    AudioStreamSynchronized s = new() { StreamCount = f == 'x' ? 1 : 2 };
    for (int i = 0; i < s.StreamCount; i++) {
      AudioStreamMP3 m = new() { Data = FileAccess.GetFileAsBytes($"res://assets/sound/music_{f}{(i > 0 ? "2" : "")}.tape"), Loop = true, LoopOffset = Lead, BeatCount = 100, Bpm = 6000 / (Lead + length[f]) };
      s.SetSyncStream(i, m);
      s.SetSyncStreamVolume(i, i > 0 ? -60 : 0);
    }
    AudioStreamPlayer p = new() { Stream = s, Bus = "Music", VolumeDb = -60 };
    Sound.home.AddChild(p);
    p.Play((float)Lead);
    tapes.Add(new Tape { p = p, s = s });
    war = 0;
  }
  /// <summary>For testing the loop: jumps to a place and says where it is.</summary>
  public static double Seek(double to = -1) {
    AudioStreamPlayer p = tapes[^1].p;
    if (to >= 0) p.Seek((float)to);
    return p.GetPlaybackPosition();
  }
  // The fight fades in quickly and leaves slowly
  public static void Step(double dt, double room) {
    static float Db(double v) => v < .001 ? -60 : (float)(Math.Log10(v) * 20);
    heat = Math.Max(0, heat - dt * .045);
    double q = Math.Clamp((heat - .1) / .4, 0, 1), to = q * q * (3 - 2 * q);
    war += (to - war) * Math.Min(1, dt / (to > war ? .5 : 2));
    foreach (Tape t in tapes) {
      t.k = Math.Clamp(t.k + (t.out_ ? -dt / 1.8 : dt / 1.5), 0, 1);
      t.p.VolumeDb = Db(t.k * t.k * volume * .6 * room);
      if (t.s.StreamCount < 2 || t.out_) continue;
      t.s.SetSyncStreamVolume(0, Db(1 - .3 * war));
      t.s.SetSyncStreamVolume(1, Db(war));
    }
    foreach (Tape t in tapes.Where(t => t.out_ && t.k == 0)) t.p.QueueFree();
    tapes.RemoveAll(t => t.out_ && t.k == 0);
  }
}

/// <summary>
/// Voices of units and of the story. Units stay rare on purpose: one voice at a time, a pause after every line, and most orders are carried
/// out in silence.
/// </summary>
public static class Voice {
  // Kinds of lines: s = selected, o = ordered to move, a = ordered to attack, r = ready for duty, x / y = siege mode on / off, c / n / k = the
  // Spectre vanishes, aims, marks a target
  static readonly Dictionary<string, (double gap, double share)> pauses = new() { ["off"] = (1e9, 0), ["rare"] = (10, .2), ["normal"] = (5, .35) };
  sealed class Pack { public short[]? tape; public Dictionary<string, Dictionary<string, double[][]>> lines = []; }
  static readonly Dictionary<char, Pack> packs = [];
  static readonly Dictionary<string, int> last = [];
  static readonly AudioStreamPlayer player = new() { Bus = "Voice" };
  static Dictionary<string, double[]> story = [];
  static AudioStreamMP3? storyTape; // half an hour, so it is played from the file and not cut into pieces
  static double storyEnd;
  static string on = "", seen = "";
  static double until, seenAt = -99;
  public static string mode = Settings.Get("voice", "normal");
  /// <summary>Are the lines of the story spoken?</summary>
  public static bool tales = Settings.Get("tales", true);
  static double Now => Time.GetTicksMsec() / 1000.0;
  public static void Start(Node at) {
    at.AddChild(player);
    player.Finished += () => on = "";
    if (!FileAccess.FileExists("res://assets/sound/story.json")) return;
    story = Sound.Json("story.json").Deserialize<Dictionary<string, double[]>>()!;
    storyTape = new AudioStreamMP3 { Data = FileAccess.GetFileAsBytes("res://assets/sound/story.tape") };
  }
  public static void Set(string m) { mode = m; Settings.Set("voice", m); if (m == "off") Hush(); }
  public static async void Load(char f) {
    if (packs.ContainsKey(f) || !"smre".Contains(f)) return;
    Pack p = packs[f] = new Pack();
    p.lines = Sound.Json($"voice_{f}.json").Deserialize<Dictionary<string, Dictionary<string, double[][]>>>()!;
    p.tape = await Sound.Tape($"voice_{f}.tape");
  }
  public static void Hush() { player.Stop(); on = ""; }
  /// <summary>1 while this one is speaking: portraits move their mouth.</summary>
  public static double Talking(string id) => on == id && player.Playing ? 1 : 0;
  /// <summary>Somebody of the story is speaking.</summary>
  public static bool Speaking => on == "story" && player.Playing;
  /// <summary>Every frame: a line of the story ends where the next one begins on the tape.</summary>
  public static void Step() { if (Speaking && player.GetPlaybackPosition() > storyEnd) Hush(); }
  static void Speak(string who, AudioStream s, double from = 0) {
    on = who;
    player.Stream = s;
    player.VolumeDb = (float)(Math.Log10(Math.Max(.001, Sound.volume)) * 20) + 1;
    player.Play((float)from);
  }
  /// <summary>must: a line the player asked for, such as siege mode. It only waits for the current line to end.</summary>
  public static bool Say(string id, string kind, bool must = false) {
    if (!packs.TryGetValue(id[0], out Pack? P)) { Load(id[0]); return false; } // a captured machine or a tamed mutant: next time it will answer
    double t = Now, gap = pauses[mode].gap;
    if (P.tape == null || mode == "off" || Sound.volume < .02 || on != "" || t < (must ? until - gap + .5 : until) || !P.lines.TryGetValue(id, out var kinds) || !kinds.TryGetValue(kind, out double[][]? l)) return false;
    int i = Tone.dice.Next(l.Length);
    if (l.Length > 1 && last.TryGetValue(id + kind, out int was) && was == i) i = (i + 1) % l.Length;
    last[id + kind] = i;
    Speak(id, Sound.Line(P.tape, l[i][0], l[i][1]));
    until = t + l[i][1] + gap;
    return true;
  }
  /// <summary>A click on the same kind of unit again stays quiet for a while.</summary>
  public static void Select(string id) {
    if (id == seen && Now - seenAt < 20) return;
    if (Say(id, "s")) { seen = id; seenAt = Now; }
  }
  public static void Order(string id, bool attack) {
    if (Tone.R() < pauses[mode].share && !Say(id, attack ? "a" : "o") && attack) Say(id, "o");
  }
  /// <summary>Seconds a line of the story takes, 0 if there is no recording of it.</summary>
  public static double Length(string text) => storyTape != null && tales && Sound.volume >= .02 && story.TryGetValue(text, out double[]? l) ? l[1] : 0;
  /// <summary>A line of the story. Returns how many seconds it takes, 0 if there is no recording of it.</summary>
  public static double Story(string text) {
    if (Length(text) == 0) return 0;
    double[] l = story[text];
    Speak("story", storyTape!, l[0]);
    storyEnd = l[0] + l[1] + .06;
    return l[1];
  }
}

/// <summary>What every event of the simulation sounds like, how loud and from which side.</summary>
public static class Heard {
  // Sounds of impacts and abilities; everything else plays the sound named like its weapon
  static readonly Dictionary<string, string> hit = new() {
    ["shell"] = "impact", ["cannon"] = "pop", ["harpoon"] = "pierce", ["acid"] = "sizzle", ["glob"] = "splash", ["resin"] = "sizzle", ["thorn"] = "pierce", ["howl"] = "thud", ["rocket"] = "pop", ["torpedo"] = "impact", ["plasma"] = "zap", ["bomblet"] = "pop",
  }, cast = new() {
    ["pool"] = "acid", ["siege"] = "siege", ["vent"] = "steam", ["snare"] = "harpoon", ["net"] = "harpoon", ["leap"] = "claw", ["bombs"] = "bombs", ["barrage"] = "bombs", ["detonate"] = "burst",
    ["hurl"] = "smash", ["stampede"] = "smash", ["scorch"] = "ignite", ["sear"] = "sweep", ["assemble"] = "siege", ["brace"] = "siege", ["lance"] = "lance", ["dawn"] = "charge", ["ion"] = "storm", ["swarm"] = "claw",
    ["allguns"] = "siege", ["scream"] = "storm", ["dominate"] = "sweep", ["sap"] = "cast_m", ["wither"] = "collapse", ["tunnel"] = "collapse", ["thunder"] = "cannon", ["frenzy"] = "cast_m",
    ["grasp"] = "collapse", ["cargo"] = "rocket", ["blackout"] = "storm", ["bulwark"] = "shield",
  };
  static readonly Dictionary<int, int> burning = []; // flamethrowers hiss once per burst, not once per flame

  /// <summary>How loud something is over there, and from which side.</summary>
  public static (double v, double pan) At(View w, double x, double y) =>
    (Math.Max(0, 1 - Tone.Hyp(x - w.lookX, y - w.lookZ) / Math.Max(30, w.zoom * 1.05)) * (w.Lit(x, y) ? 1 : 0), (x - w.lookX) / 22);

  public static void Event(Ev e, Sim s, View w, double loud, int me) {
    void Play(string n, double x, double y, double k = 1) { var (v, p) = At(w, x, y); Sound.Play(n, v * loud * k, p); }
    void Here(params string[] l) { foreach (string n in l) Play(n, e.x, e.y); }
    Def? d = e.def != null ? Data.All.GetValueOrDefault(e.def) : null;
    switch (e.t) {
      case "shot":
        if (e.fx == "flame") {
          if (s.tick - burning.GetValueOrDefault(e.id, -99) > 24) Here("ignite");
          burning[e.id] = s.tick;
          if (burning.Count > 200) burning.Clear();
        }
        Here(e.fx!);
        break;
      case "hit": if (hit.TryGetValue(e.fx!, out string? h)) Here(h); break;
      case "hurt":
        if (e.d >= 13 && !hit.ContainsKey(e.fx ?? "") && s.byId.TryGetValue(e.id, out Entity? t) && t.kind != Kind.Node) Play(t.def.F == 'm' || t.def.id == "s_hound" ? "gore" : "clang", e.x, e.y, Math.Min(1, .35 + e.d / 60));
        break;
      case "arc": Here("zap"); break;
      case "ray": Here(e.first ? "sweep" : "torch"); break;
      case "charge": Here("charge"); break;
      case "blast": Here("boiler"); break;
      case "place" when d!.F is 'r' or 'e': Here(d.F == 'r' ? "fall" : "haul"); break;
      case "impact": Here("slam"); break;
      case "touch": Here("setdown"); break;
      case "aloft" or "sink": Here("liftoff"); break;
      case "raise": Here("siege"); break;
      case "tier": Here("boiler", "siege"); break;
      case "trained":
        if (d!.only && s.byId.TryGetValue(e.id, out Entity? b)) foreach (string n in new[] { "boom", "siege", d.F == 'm' ? "cast_m" : "storm" }) Play(n, b.x, b.y);
        break;
      case "snap": Here(e.def switch { "s_jaw" => "clang", "s_mine" => "boiler", _ => "glass" }); break;
      case "launch":
        Sound.Play("alarm");
        Play("rocket", e.x0, e.y0);
        Play("boiler", e.x0, e.y0);
        break;
      case "sunfall": {
        var (v, p) = At(w, e.x, e.y);
        foreach (string n in new[] { "boom", "boiler", "collapse", "storm" }) Sound.Play(n, Math.Max(v, .5) * loud, p);
        break;
      }
      case "tread": { var (v, p) = At(w, e.x, e.y); Sound.Play("smash", v * .3 * loud, p); break; }
      case "rod": Here("lance", "boom", "collapse"); break;
      case "dawn": Here("verdict", "lance", "boom"); break;
      case "post":
        Here(e.own < 0 ? "clang" : "siege");
        if (e.own == me && me >= 0) Sound.Play("objective");
        break;
      case "marked": if (e.pl == me) Sound.Play("alarm"); break;
      case "bulk": Here("squish"); break;
      case "feed": Play("gore", e.x, e.y, .25); break;
      case "eat": Play("eat", e.x, e.y, .6); break;
      case "fixed": Here("siege"); break;
      case "land": Here(d!.air ? "cast_e" : "podland"); break;
      case "beam": Here("cast_e"); break;
      case "sprout": Play("spore", e.x, e.y, .5); break;
      case "die" when !e.quiet:
        if (d!.building && d.F == 'm') Here("burst");
        Here(d.pod ? "squish" : d.building ? d.F == 'm' ? "thud" : d.F == 'r' ? "collapse" : "boom" : d.F == 'm' || (d.id == "s_hound" && (e.id & 1) == 0) ? "squish" : d.Has(Tag.Massive) ? "pop"
          : d.F == 'r' || d.id == "s_hound" ? "shatter" : "die");
        if (d.id == "m_burst") Here("burst");
        break;
      case "cast": Here(cast.GetValueOrDefault(e.ab!, "cast_" + (e.pl >= 0 ? s.players[e.pl].f : 's'))); break;
    }
  }
}
