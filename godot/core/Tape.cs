using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Cinderfront.Core;

/// <summary>
/// A game that can be watched again. A match follows completely from how it starts and from what the players order, so nothing else is
/// kept: who, where, the number the dice begin with, and every command with its tick. That is small, but it only works with the same rules.
/// </summary>
public sealed class Tape {
  /// <summary>army and bases: two computers; skirmish: the player against the computer; duel: two people.</summary>
  public string kind = "army", map = "";
  public int v = Rules.Version;
  public Side[] sides = [];
  public string[] names = [];
  public bool rich;
  public uint seed;
  /// <summary>When it was played (seconds since 1970), how long it took, who has won (-1: nobody), and which side the player had.</summary>
  public long at;
  public double time;
  public int end, me;
  /// <summary>All commands, packed.</summary>
  public byte[] log = [];
  [JsonIgnore] public List<(int tick, int pl, Act a)> acts = [];
  [JsonIgnore] public bool Playable => v == Rules.Version && (kind == "army" ? Arena.Grounds.ContainsKey(map) : Maps.Skirmish.ContainsKey(map));

  static readonly JsonSerializerOptions fields = new() { IncludeFields = true };
  public string Text() {
    MemoryStream m = new();
    BinaryWriter w = new(m);
    foreach (var (tick, pl, a) in acts) { w.Write(tick); w.Write((byte)pl); a.Write(w); }
    log = m.ToArray();
    return JsonSerializer.Serialize(this, fields);
  }
  /// <summary>Null if the text is no such thing.</summary>
  public static Tape? Read(string text) {
    try {
      Tape t = JsonSerializer.Deserialize<Tape>(text, fields)!;
      if (t.sides.Length != 2) return null;
      BinaryReader r = new(new MemoryStream(t.log));
      while (r.BaseStream.Position < r.BaseStream.Length) t.acts.Add((r.ReadInt32(), r.ReadByte(), Act.Read(r)));
      return t;
    } catch (Exception e) when (e is JsonException or IOException or InvalidDataException) { return null; }
  }
}
