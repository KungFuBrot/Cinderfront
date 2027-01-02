using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Cinderfront.Core;
using Godot;

namespace Cinderfront;

/// <summary>
/// Mixer and effects. Cut the indexed tapes into individual sounds in the background at startup.
/// </summary>
public static class Sound {
  const int Rate = 44100, Far = 3;
  static readonly Dictionary<string, AudioStreamWav[]> bank = [];
  static Dictionary<string, string> alias = [];
  sealed class Crowd {
    public double t = -1e9, n, level;
    public int i;
  }
  static readonly Dictionary<string, Crowd> near = [];
  static readonly Dictionary<string, double> heavy = new() {
    ["shell"] = .75, ["impact"] = .8, ["boom"] = .7, ["crash"] = .7, ["boiler"] = .8, ["collapse"] = .7, ["bombs"] = .5, ["thud"] = .45, ["ray"] = .3, ["verdict"] = .6, ["slam"] = .8, ["lance"] = .6, ["rail"] = .45, ["sniper"] = .5, ["scatter"] = .3, ["missile"] = .7, ["roar"] = .6, ["leapin"] = .7, ["leapout"] = .5,
  };
  // milliseconds between two equal sounds
  static readonly Dictionary<string, double> gap = new() {
    ["saw"] = 110, ["laser"] = 45, ["rocket"] = 60, ["glob"] = 90, ["eat"] = 160, ["mg"] = 140, ["bees"] = 120, ["broadside"] = 60, ["claw"] = 55, ["melee"] = 60, ["blade"] = 60, ["clang"] = 80, ["gore"] = 80,
    ["glass"] = 80, ["shield"] = 70, ["flame"] = 160, ["steam"] = 200, ["shell"] = 70, ["impact"] = 70, ["boom"] = 120, ["alarm"] = 6000, ["err"] = 200,
    ["ebeam"] = 45, ["torch"] = 220, ["fall"] = 200, ["haul"] = 300, ["setdown"] = 150, ["podland"] = 90, ["hammer"] = 120, ["weld"] = 200, ["unfold"] = 250, ["grow"] = 250,
    ["boot"] = 125, ["paw"] = 125, ["strut"] = 140, ["suit"] = 125, ["tracks"] = 270, ["thrust"] = 500, ["buzz"] = 240, ["wing"] = 260,
    ["ore"] = 320, ["breath"] = 250, ["sniper"] = 70, ["scatter"] = 60, ["sting"] = 70, ["missile"] = 200,
  };
  static readonly HashSet<string> plain = ["click", "order", "err", "built", "alarm", "radio", "objective", "sel_s", "sel_m", "sel_r", "sel_e"];
  static readonly List<AudioStreamPlayer2D> players = [];
  /// <summary>Everything that plays hangs below this node.</summary>
  public static Node home = null!;
  static int next;
  static double duck, quiet, windLevel, rainLevel, thunderAt = -1;
  static readonly AudioStreamPlayer wind = new() { VolumeDb = -80 }, rain = new() { VolumeDb = -80 };
  /// <summary>How hard it blows and rains, from 0 to 1. Set by the shell in every frame.</summary>
  public static double gust, shower;
  /// <summary>Lightning far away: the thunder takes its time.</summary>
  public static void Thunder() => thunderAt = Clock + 1.2 + Random.Shared.NextDouble() * 1.6;
  static string? landscape;
  // Old saves had a single level. Keep it as the initial value for each independent slider.
  static readonly double initial = Settings.Get("sfx", .7);
  static double vol = Settings.Get("effects", initial), voices = Settings.Get("voices", initial);
  public static double ambience = Settings.Get("ambience", initial);
  public static double volume {
    get => vol;
    set {
      vol = value;
      Level("Sfx", value);
    }
  }
  public static double speech {
    get => voices;
    set {
      voices = value;
      Level("Voice", value);
      if (value == 0) Voice.Hush();
    }
  }
  // Use the time of the rendered frame for cooldowns, including offline movie capture.
  internal static double Clock { get; private set; }
  internal static float Db(double v) => v < .0001 ? -80 : (float)(Math.Log10(v) * 20);
  static void Level(string bus, double value) {
    int i = AudioServer.GetBusIndex(bus);
    AudioServer.SetBusVolumeDb(i, Db(value));
    AudioServer.SetBusMute(i, value == 0);
  }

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
    Bus("Speaker", "Voice"); // Read the peaks before the volume slider for lip sync.
    at.AddChild(wind);
    at.AddChild(rain);
    // Everything happens in the same wide valley between ruins. Distance takes the brightness away and leaves more of the valley: three steps
    for (int i = 0; i < Far; i++) foreach (string s in new[] { "Small", "Heavy" }) {
      int b = Bus(s + i, s, i == 0 ? null : new AudioEffectLowPassFilter { CutoffHz = i == 1 ? 5200 : 1700, Resonance = .3f });
      AudioServer.AddBusEffect(b, new AudioEffectReverb { RoomSize = .62f, Damping = .72f, Spread = 1, Hipass = .12f, PredelayMsec = 32, PredelayFeedback = .12f, Dry = 1, Wet = .04f + .07f * i });
    }
    Level("Sfx", volume);
    Level("Voice", speech);
    for (int i = 0; i < 64; i++) {
      AudioStreamPlayer2D p = new() { MaxDistance = 1e6f, Attenuation = 0.0001f, PanningStrength = 1.65f };
      players.Add(p);
      at.AddChild(p);
    }
    Load("sfx");
    Load("movement");
  }
  static void Load(string tape) {
    byte[] mp3 = Bytes(tape + ".tape");
    JsonElement all = Json(tape + ".json"), index = all.GetProperty("index");
    if (all.TryGetProperty("alias", out JsonElement names)) alias = names.Deserialize<Dictionary<string, string>>()!;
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
  public static void Play(string name, double v = 1, double pan = 0, double gain = 1, double pitch = 1) {
    name = alias.GetValueOrDefault(name, name);
    double level = Math.Min(1, v) * gain;
    if (level < .025 || vol < .01 || !bank.TryGetValue(name, out AudioStreamWav[]? l)) return;
    double t = Clock * 1000, h = heavy.GetValueOrDefault(name);
    if (!near.TryGetValue(name, out Crowd? N)) near[name] = N = new Crowd();
    // Let a close shot through even when the far side of the battle fired first.
    if (t - N.t < gap.GetValueOrDefault(name, 55) && level < N.level * 2.5) return;
    N.n = N.n * Math.Exp(-(t - N.t) / (h > 0 ? 1500 : 450)) + 1;
    N.t = t;
    N.level = level;
    N.i = (N.i + 1 + Tone.dice.Next(Math.Max(1, l.Length - 1))) % l.Length;
    // Keep eight places for orders, alerts and selection, even in a full battle.
    bool ui = plain.Contains(name);
    int start = ui ? 0 : 8, count = ui ? 8 : players.Count - start;
    AudioStreamPlayer2D? p = null;
    double longest = -1;
    for (int i = 0; i < count; i++) {
      AudioStreamPlayer2D candidate = players[start + ++next % count];
      if (!candidate.Playing) {
        p = candidate;
        break;
      }
      if (!ui && h == 0 && level < .3) continue;
      double age = candidate.GetPlaybackPosition();
      if (age <= longest) continue;
      longest = age;
      p = candidate;
    }
    if (p == null) return;
    int far = v > .6 ? 0 : v > .3 ? 1 : 2;
    p.Stream = l[N.i];
    p.PitchScale = ui || name == "torch" ? 1 : (float)(pitch * (.93 + Tone.R() * .14));
    p.VolumeDb = Db(level / (.7 + .3 * N.n)) + 3;
    p.Bus = ui ? "Ui" : (h > 0 ? "Heavy" : "Small") + far;
    Vector2 size = home.GetViewport().GetVisibleRect().Size;
    p.Position = new Vector2(size.X * (float)(.5 + Math.Clamp(pan, -.8, .8) * .5), size.Y / 2);
    p.Play();
    if (h > 0) duck = Math.Max(duck, h * level);
  }
  public static void Country(string? theme) {
    near.Clear();
    Heard.Reset();
    duck = 0;
    landscape = theme;
    if (theme == null) return;
    wind.Stream = Music.Loop("wind_" + theme, 22);
    wind.VolumeDb = -80;
    windLevel = 0;
    wind.Play(.25f);
    rain.Stream ??= Music.Loop("rain", 21);
    rain.VolumeDb = -80;
    (rainLevel, gust, shower, thunderAt) = (0, 0, 0, -1);
    rain.Play(.25f);
  }
  /// <summary>Every frame: a heavy blow pushes everything else aside for a moment, that is what makes it feel loud.</summary>
  public static void Step(double dt, bool paused, double zoom) {
    Clock += dt;
    duck *= Math.Exp(-dt / .24);
    Voice.Step();
    double speaking = Voice.Speaking ? 1 : Voice.Active ? .48 : 0;
    quiet += (speaking - quiet) * (1 - Math.Exp(-dt * (speaking > quiet ? 18 : 3)));
    double room = (1 - duck * .5) * (1 - quiet * .5);
    AudioServer.SetBusVolumeDb(AudioServer.GetBusIndex("Small"), Db(room));
    AudioServer.SetBusVolumeDb(AudioServer.GetBusIndex("Heavy"), Db(1 - quiet * .44));
    if (wind.Playing) {
      double target = landscape == null ? 0 : paused ? .035 : Math.Clamp(.27 - zoom * .0035, .1, .23) * (.75 + gust * 1.5);
      windLevel += (target - windLevel) * (1 - Math.Exp(-dt * (target > windLevel ? 1.2 : 5)));
      wind.VolumeDb = Db(windLevel * ambience * room);
      if (landscape == null && windLevel < .001) wind.Stop();
    }
    if (rain.Playing) {
      double target = landscape == null ? 0 : shower * (paused ? .12 : Math.Clamp(.62 - zoom * .006, .3, .52));
      rainLevel += (target - rainLevel) * (1 - Math.Exp(-dt * (target > rainLevel ? .8 : 2)));
      rain.VolumeDb = Db(rainLevel * ambience * room);
      if (landscape == null && rainLevel < .001) rain.Stop();
    }
    if (thunderAt > 0 && Clock > thunderAt && !paused) {
      thunderAt = -1;
      Play("collapse", .3 * ambience, Random.Shared.NextDouble() * 1.2 - .6);
      Play("boom", .12 * ambience, 0);
    }
    Music.Step(dt, (1 - duck * .36) * (1 - quiet * .52), paused);
  }
}

/// <summary>
/// The score: two tracks per faction, equally long and always in step. A calm one while you build, and one that is laid over it as soon as
/// there is fighting.
/// </summary>
public static class Music {
  const double Lead = .25; // the files start this much before the loop
  static readonly Dictionary<char, double> length = new() { ['s'] = 48 * 240 / 96.0, ['m'] = 40 * 240 / 76.0, ['r'] = 48 * 240 / 100.0, ['e'] = 48 * 240 / 84.0, ['x'] = 32 * 240 / 66.0 };
  public static double volume = Settings.Get("music", .5);
  static double heat, peak, war, hold, rest;
  static char now;
  sealed class Tape {
    public AudioStreamPlayer p = null!;
    public AudioStreamSynchronized? s;
    public double k;
    public bool leaving;
  }
  static readonly List<Tape> tapes = [];
  internal static AudioStreamMP3 Loop(string name, double seconds) => new() {
    Data = FileAccess.GetFileAsBytes($"res://assets/sound/{name}.tape"),
    Loop = true, LoopOffset = Lead, BeatCount = 100, Bpm = 6000 / (Lead + seconds),
  };
  public static void Heat(double k) {
    heat = Math.Min(1, heat + k);
    if (heat >= peak) {
      peak = heat;
      hold = 1.8;
    }
  }
  // Only heard or visible combat drives the arrangement. A single burst of a rapid weapon carries little weight.
  public static void Battle(Ev e, View view) {
    double near = Heard.At(view, e.x, e.y).v;
    if (e.t == "shot") near = Math.Max(near, Heard.At(view, e.tx, e.ty).v);
    if (near <= 0) return;
    double weight = e.t switch {
      "ray" => e.first ? .13 : .04,
      "sunfall" or "rod" or "dawn" or "unite" => .5,
      _ => WeaponWeight(e.fx),
    };
    Heat(weight * Math.Sqrt(near));
  }
  static double WeaponWeight(string? fx) => fx switch {
      "flame" or "gatling" or "pulse" or "broadside" => .016,
      "shell" or "rail" or "sniper" or "missile" or "smash" or "torpedo" or "verdict" => .16,
      "rocket" or "cannon" or "beam" => .09,
      _ => .052,
  };
  public static void Play(char f) {
    heat = peak = hold = war = 0;
    if (now == f) return;
    now = f;
    foreach (Tape t in tapes) t.leaving = true;
    AudioStreamSynchronized s = new() { StreamCount = f == 'x' ? 1 : 2 };
    for (int i = 0; i < s.StreamCount; i++) {
      s.SetSyncStream(i, Loop($"music_{f}{(i > 0 ? "2" : "")}", length[f]));
      s.SetSyncStreamVolume(i, i > 0 ? -80 : 0);
    }
    AudioStreamPlayer p = new() { Stream = s, Bus = "Music", VolumeDb = -80 };
    Sound.home.AddChild(p);
    p.Play((float)Lead);
    tapes.Add(new Tape { p = p, s = s });
  }
  // Fade the battle out under a single ending. The wind remains on the results screen.
  public static void Finish(Result r, bool watching) {
    string ending = r.off || (watching && r.winner < 0) ? "draw" : watching || r.win ? "victory" : "defeat";
    foreach (Tape t in tapes) t.leaving = true;
    now = default;
    AudioStreamMP3 stream = new() { Data = FileAccess.GetFileAsBytes($"res://assets/sound/{ending}.tape") };
    AudioStreamPlayer player = new() { Stream = stream, Bus = "Music", VolumeDb = Sound.Db(volume * .6) };
    Sound.home.AddChild(player);
    player.Play();
    tapes.Add(new Tape { p = player, k = 1 });
  }
  internal static double BattleLevel => war;
  /// <summary>For testing the loop. Jumps to a place and says where it is.</summary>
  public static double Seek(double to = -1) {
    if (tapes.Count == 0) return 0;
    AudioStreamPlayer p = tapes[^1].p;
    if (to >= 0) p.Seek((float)to);
    return p.GetPlaybackPosition();
  }
  // Hold a volley briefly, but let old shots lose weight even while a single gun keeps firing.
  public static void Step(double dt, double room, bool paused) {
    if (!paused) {
      heat *= Math.Exp(-dt / 3.2);
      if ((hold -= dt) <= 0) peak = heat;
    }
    double to = paused ? 0 : Moves.Ss(peak, .08, .68);
    war += (to - war) * (1 - Math.Exp(-dt / (paused ? .4 : to > war ? .7 : 2.4)));
    rest += ((paused ? 1 : 0) - rest) * (1 - Math.Exp(-dt * 3));
    for (int i = tapes.Count - 1; i >= 0; i--) {
      Tape t = tapes[i];
      t.k = Math.Clamp(t.k + (t.leaving ? -dt / (now == default ? .75 : 1.6) : dt / 1.6), 0, 1);
      if (t.k == 0 || (t.s == null && !t.p.Playing)) {
        t.p.QueueFree();
        tapes.RemoveAt(i);
        continue;
      }
      double gain = Math.Sin(t.k * Math.PI / 2) * (t.s == null ? 1 : 1 - rest * .42);
      t.p.VolumeDb = Sound.Db(gain * volume * .6 * room);
      if (t.s == null || t.s.StreamCount < 2 || t.leaving) continue;
      t.s.SetSyncStreamVolume(0, Sound.Db(1 - .28 * war));
      t.s.SetSyncStreamVolume(1, Sound.Db(.88 * war));
    }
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
  static readonly AudioStreamPlayer player = new() { Bus = "Speaker" };
  static Dictionary<string, double[]> story = [];
  static AudioStreamMP3? storyTape; // half an hour, so it is played from the file and not cut into pieces
  static double storyEnd;
  static string on = "", seen = "";
  static double until = -99, seenAt = -99;
  public static string mode = Settings.Get("voice", "normal");
  /// <summary>Are the lines of the story spoken?</summary>
  public static bool tales = Settings.Get("tales", true);
  static double Now => Sound.Clock;
  public static void Start(Node at) {
    at.AddChild(player);
    player.Finished += () => on = "";
    if (!FileAccess.FileExists("res://assets/sound/story.json")) return;
    story = Sound.Json("story.json").Deserialize<Dictionary<string, double[]>>()!;
    storyTape = new AudioStreamMP3 { Data = FileAccess.GetFileAsBytes("res://assets/sound/story.tape") };
  }
  public static void Set(string m) {
    mode = m;
    Settings.Set("voice", m);
    if (m == "off" && !Speaking) Hush();
  }
  public static async void Load(char f) {
    if (packs.ContainsKey(f) || !"smre".Contains(f)) return;
    Pack p = packs[f] = new Pack();
    p.lines = Sound.Json($"voice_{f}.json").Deserialize<Dictionary<string, Dictionary<string, double[][]>>>()!;
    p.tape = await Sound.Tape($"voice_{f}.tape");
  }
  public static void Hush() {
    player.Stop();
    on = "";
    Mouth = 0;
    until = -99;
    seen = "";
  }
  public static bool Active => on.Length != 0 && player.Playing;
  public static double Mouth { get; private set; }
  public static double Talking(string id) => on == id ? Mouth : 0;
  /// <summary>Somebody of the story is speaking.</summary>
  public static bool Speaking => on == "story" && Active;
  // The codex can use the same player while a mission is paused.
  public static double? Bookmark => Speaking ? player.GetPlaybackPosition() : null;
  public static void Resume(double at) {
    if (tales && Sound.speech > 0 && storyTape != null && at < storyEnd) Speak("story", storyTape, at);
  }
  /// <summary>Drive the portrait with the peaks of the voice alone. Pause between words and stop at the next line on the tape.</summary>
  public static void Step() {
    if (news is var (who, kind) && Now < newsEnd) { if (Say(who, kind, true)) news = null; } else news = null;
    if (Speaking && player.GetPlaybackPosition() > storyEnd) Hush();
    if (!Active) {
      Mouth = 0;
      return;
    }
    float db = AudioServer.GetBusPeakVolumeLeftDb(AudioServer.GetBusIndex("Speaker"), 0);
    Mouth = Moves.Ss(db, -46, -10);
  }
  static void Speak(string who, AudioStream s, double from = 0) {
    on = who;
    player.Stream = s;
    player.VolumeDb = 1;
    player.Play((float)from);
  }
  /// <summary>must: a line the player asked for, such as siege mode. It only waits for the current line to end.</summary>
  public static bool Say(string id, string kind, bool must = false) {
    if (!packs.TryGetValue(id[0], out Pack? P)) { Load(id[0]); return false; } // a captured machine or a tamed mutant: next time it will answer
    if (P.tape == null || mode == "off" || Sound.speech == 0 || on != "" || Now < until + (must ? .5 : pauses[mode].gap))
      return false;
    if (!P.lines.TryGetValue(id.Replace("_jet", ""), out var kinds) || !kinds.TryGetValue(kind, out double[][]? l)) return false;
    int i = Tone.dice.Next(l.Length);
    if (l.Length > 1 && last.TryGetValue(id + kind, out int was) && was == i) i = (i + 1) % l.Length;
    last[id + kind] = i;
    Speak(id, Sound.Line(P.tape, l[i][0], l[i][1]));
    until = Now + l[i][1];
    return true;
  }
  static (string who, string kind)? news;
  static double newsEnd;
  /// <summary>Something the player should hear: it waits some seconds for whoever is speaking. Returns false if there is no voice for it.</summary>
  public static bool Announce(string id, string kind) {
    if (mode == "off" || Sound.speech == 0 || !packs.TryGetValue(id[0], out Pack? P) || P.tape == null || P.lines.GetValueOrDefault(id)?.ContainsKey(kind) != true) return false;
    (news, newsEnd) = ((id, kind), Now + 8);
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
  public static double Length(string text) =>
    storyTape != null && tales && Sound.speech > 0 && story.TryGetValue(text, out double[]? l) ? l[1] : 0;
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
    ["shell"] = "impact", ["cannon"] = "pop", ["harpoon"] = "pierce", ["acid"] = "sizzle", ["glob"] = "splash", ["resin"] = "sizzle", ["coconut"] = "clang", ["disc"] = "pierce", ["bird"] = "pierce", ["thorn"] = "pierce", ["sting"] = "pierce", ["missile"] = "impact", ["rocket"] = "pop", ["torpedo"] = "impact", ["plasma"] = "zap", ["bomblet"] = "pop",
  }, cast = new() {
    ["pool"] = "acid", ["siege"] = "siege", ["vent"] = "steam", ["snare"] = "harpoon", ["dance"] = "claw", ["net"] = "harpoon", ["leap"] = "claw", ["bombs"] = "bombs", ["barrage"] = "bombs", ["detonate"] = "burst",
    ["hurl"] = "smash", ["stampede"] = "smash", ["scorch"] = "ignite", ["sear"] = "sweep", ["assemble"] = "siege", ["brace"] = "siege", ["lance"] = "lance", ["dawn"] = "charge", ["unite"] = "charge", ["ion"] = "storm", ["swarm"] = "claw",
    ["allguns"] = "siege", ["scream"] = "storm", ["dominate"] = "sweep", ["sap"] = "cast_m", ["wither"] = "collapse", ["tunnel"] = "collapse", ["thunder"] = "cannon", ["frenzy"] = "cast_m",
    ["grasp"] = "collapse", ["cargo"] = "rocket", ["blackout"] = "storm", ["bulwark"] = "shield", ["jump"] = "leapout", ["morph"] = "siege", ["dragonfire"] = "roar",
  };
  static readonly Dictionary<int, int> burning = []; // flamethrowers hiss once per burst, not once per flame
  public static void Reset() => burning.Clear();

  /// <summary>How loud something is over there, and from which side.</summary>
  public static (double v, double pan) At(View w, double x, double y) {
    if (!w.Lit(x, y)) return (0, 0);
    double r = Tone.Hyp(x - w.lookX, y - w.lookZ);
    return (Math.Max(0, 1 - r / Math.Max(30, w.zoom * 1.05)), (x - w.lookX) / Math.Max(8, w.zoom * .67));
  }

  public static void Event(Ev e, Sim s, View w, double loud, int me) {
    void Play(string n, double x, double y, double k = 1) {
      var (v, p) = At(w, x, y);
      Sound.Play(n, v, p, loud * k);
    }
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
        if (e.fx == "fist" && e.size > 1) Play("slam", e.x, e.y, .5); // the kick
        break;
      case "hit": if (hit.TryGetValue(e.fx!, out string? h)) Here(h); break;
      case "hurt":
        if (e.d < 13 || hit.ContainsKey(e.fx ?? "") || !s.byId.TryGetValue(e.id, out Entity? t) || t.kind == Kind.Node) break;
        // The event's x,y give the direction of the blow. The material rings at the victim's position.
        if (w.Shows(t)) Play(t.def.F == 'm' || t.def.id == "s_catch" ? "gore" : "clang", t.x, t.y, Math.Min(1, .35 + e.d / 60));
        break;
      case "arc": Here("zap"); break;
      case "join": Play(e.fx!, e.x0, e.y0, .4); break;
      case "enter" or "exit": Play("clang", e.x, e.y, .35); break;
      case "ray": Here(e.first ? "sweep" : "torch"); break;
      case "charge": Here("charge"); break;
      case "blast": Here("boiler"); break;
      case "place" when d!.F is 'r' or 'e': Here(d.F == 'r' ? "fall" : "haul"); break;
      case "impact": Here("slam"); break;
      case "touch": Here("setdown"); break;
      case "slam": Here("slam", "smash"); break;
      case "aloft" or "sink": Here("liftoff"); break;
      case "raise": Here("siege"); break;
      case "tier": Play(s.players[e.pl].f switch { 's' => "hammer", 'm' => "grow", 'r' => "weld", _ => "unfold" }, e.x, e.y, .7); break; // the news itself is spoken
      case "trained":
        if (d!.only && s.byId.TryGetValue(e.id, out Entity? b)) foreach (string n in new[] { "boom", "siege", d.F == 'm' ? "roar" : "storm" }) Play(n, b.x, b.y);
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
      case "jump":
        Play("leapin", e.x, e.y);
        break;
      case "rod": Here("lance", "boom", "collapse"); break;
      case "unite": foreach (string n in e.size > 2 ? new[] { "lance", "verdict" } : ["verdict"]) Play(n, e.x0, e.y0); break;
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
        Here(d.pod ? "squish" : d.building ? d.F == 'm' ? "thud" : d.F == 'r' ? "collapse" : "boom" : d.F == 'm' || (d.id == "s_catch" && (e.id & 1) == 0) ? "squish" : d.Has(Tag.Massive) ? "pop"
          : d.F == 'r' || d.id == "s_catch" ? "shatter" : "die");
        if (d.id == "m_burst") Here("burst");
        break;
      case "cast":
        if (e.ab == "morph") Play("liftoff", e.x, e.y, .8);
        Here(cast.GetValueOrDefault(e.ab!, "cast_" + (e.pl >= 0 ? s.players[e.pl].f : 's')));
        break;
    }
  }
}
