using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using Cinderfront.Core;

namespace Cinderfront.Net;

/// <summary>
/// Two players at one table: they meet, choose their factions, play, and come back for another round. Each side simply repeats all it has
/// to say several times a second, so it does not matter which packet is lost.
/// </summary>
public sealed class Room : IDisposable {
  /// <summary>Only the same program computes the same match, down to the last digit.</summary>
  static readonly byte[] build = typeof(Sim).Module.ModuleVersionId.ToByteArray();
  const byte Table = 1, Turn = 2, Bye = 3;
  /// <summary>Seconds without a sign until the line counts as lost.</summary>
  public const double Patience = 40;

  public readonly bool host;
  public readonly Link link;
  /// <summary>Which of the two players sits here.</summary>
  public int Me => host ? 0 : 1;
  public string name, friend = "";
  public char f, theirF = 's';
  public string map = "cauldron";
  /// <summary>Which round somebody is ready for. 0: not ready.</summary>
  int ready, theirReady;
  string theirMap = "";
  /// <summary>The round that is being played, the last one that is over, and who has won it (2: nobody).</summary>
  int round, over, won = 2, theirOver, theirWon = 2;
  Deal? deal;
  public Lockstep? Match { get; private set; }
  /// <summary>A match is about to begin. Whoever hears it builds the session and calls Begin.</summary>
  public Action<Deal>? onDeal;
  /// <summary>The other one has another version of the game; has gone; does not answer any more.</summary>
  public string Stranger { get; private set; } = "";
  public bool Gone { get; private set; }
  public bool Lost => link.Silent > Patience;
  public bool Together => link.Live && friend != "";
  public bool Ready => ready == round + 1;
  public bool TheirReady => theirReady == round + 1;
  double now, toldAt = -1, calledAt = -9;
  /// <summary>Guest: looks for games in the same network.</summary>
  public bool searching;

  public Room(bool host, string name, char f, byte[]? key = null, IPAddress? only = null) {
    this.host = host;
    this.name = name;
    this.f = f;
    link = new Link(host, key, only);
    if (host) link.about = () => Pack(w => { w.Write(build); w.Write(Clean(this.name)); w.Write(map); });
  }
  public void Dispose() {
    for (int i = 0; i < 4; i++) link.Send(Bye, []);
    link.Dispose();
  }
  static byte[] Pack(Action<BinaryWriter> f) {
    MemoryStream m = new();
    f(new BinaryWriter(m));
    return m.ToArray();
  }
  /// <summary>Names come from other machines: nothing in them may look like formatting.</summary>
  public static string Clean(string s) {
    StringBuilder b = new();
    foreach (char c in s.Trim()) if (b.Length < 16 && (char.IsLetterOrDigit(c) || c is ' ' or '-' or '_' or '.' or '!' or '\'')) b.Append(c);
    return b.Length == 0 ? "Nameless" : b.ToString();
  }

  // ---------- meeting ----------
  /// <summary>Games in this network: who has opened it, on which map, and whether it is the same version.</summary>
  public IEnumerable<(Link.Found game, string name, string map, bool same)> Games() {
    foreach (Link.Found g in link.games) {
      string n, m;
      bool same;
      try {
        BinaryReader r = new(new MemoryStream(g.About));
        same = r.ReadBytes(16).AsSpan().SequenceEqual(build);
        (n, m) = (Clean(r.ReadString()), r.ReadString());
      } catch (IOException) { continue; }
      yield return (g, n, m, same);
    }
  }
  public void Join(Link.Found g) { searching = false; link.key = g.Key; link.Knock([g.At]); }
  /// <summary>Guest: takes the invitation. Host: takes the answer. Returns what is wrong with the code, or null.</summary>
  public string? Take(string code) {
    if (Invite.Read(code) is not Invite v) return "This is not a complete code. Copy all of it.";
    if (v.Answer != host) return host ? "This is an invitation, not an answer. Your friend has to enter the code from your screen." : "This is an answer. It belongs on the screen of whoever has opened the game.";
    if (host && !v.Key.AsSpan().SequenceEqual(link.key)) return "This answer belongs to another game. Send the code again.";
    if (!host) { link.key = v.Key; searching = false; }
    link.Knock(v.At);
    return null;
  }
  public string Code() => new Invite(link.key, !host, link.Addresses()).ToString();

  // ---------- the table ----------
  public void Choose(char f) { if (Match == null && this.f != f) { this.f = f; ready = 0; } }
  public void Choose(string map) { if (host && Match == null && this.map != map) { this.map = map; ready = 0; } }
  public void SetReady(bool on) => ready = on ? round + 1 : 0;
  byte[] Say() => Pack(w => {
    w.Write(build);
    w.Write(Clean(name));
    w.Write((byte)f);
    w.Write(map);
    w.Write7BitEncodedInt(ready);
    w.Write7BitEncodedInt(over);
    w.Write((byte)won);
    // the host also says what is being played, until the other one has heard it
    w.Write(host && deal != null);
    if (!host || deal is not Deal d) return;
    w.Write7BitEncodedInt(d.Round);
    w.Write(d.Seed);
    w.Write(d.Map);
    w.Write((byte)d.F0);
    w.Write((byte)d.F1);
  });
  void Hear(BinaryReader r) {
    if (!r.ReadBytes(16).AsSpan().SequenceEqual(build)) { Stranger = Clean(r.ReadString()); return; }
    string n = Clean(r.ReadString());
    char c = (char)r.ReadByte();
    string m = r.ReadString();
    if (!Data.Factions.ContainsKey(c) || !Maps.Skirmish.ContainsKey(m)) throw new InvalidDataException();
    (friend, theirF, theirMap) = (n, c, m);
    if (!host) map = m;
    theirReady = r.Read7BitEncodedInt();
    theirOver = r.Read7BitEncodedInt();
    theirWon = r.ReadByte();
    if (host || !r.ReadBoolean()) return;
    Deal d = new(r.Read7BitEncodedInt(), r.ReadUInt32(), r.ReadString(), (char)r.ReadByte(), (char)r.ReadByte(), friend, Clean(name));
    if (d.Round <= round || !Maps.Skirmish.ContainsKey(d.Map) || !Data.Factions.ContainsKey(d.F0) || !Data.Factions.ContainsKey(d.F1)) return;
    Open(d);
  }
  void Open(Deal d) {
    (deal, round, ready) = (d, d.Round, 0);
    onDeal?.Invoke(d);
  }
  public void Begin(Session s) => Match = new Lockstep(s, Me, round);
  /// <summary>The match has ended here. winner: 0, 1, or 2 for nobody.</summary>
  public void Over(int winner) { if (over < round) (over, won) = (round, winner); }
  /// <summary>Back to the table. Whoever leaves before the end has given up.</summary>
  public void Leave() { Over(1 - Me); Match = null; }
  /// <summary>The other one has left this match, or it is over for him: who has won.</summary>
  public int? Verdict => Match != null && theirOver == round ? theirWon : null;

  /// <summary>Everything that has to happen all the time, whatever is on the screen.</summary>
  public void Poll(double time) {
    now = time;
    link.Poll(now);
    while (link.Inbox.TryDequeue(out var p)) {
      try {
        BinaryReader r = new(new MemoryStream(p.data));
        if (p.kind == Table) Hear(r); else if (p.kind == Turn) Match?.Read(r, now); else if (p.kind == Bye) Gone = true;
      } catch (Exception e) when (e is IOException or FormatException or ArgumentException) { } // broken or forged: as if it had been lost
    }
    if (searching && now - calledAt > 1) { calledAt = now; link.Call(); }
    // both are ready for the same thing: the host deals
    if (host && Match == null && Together && Ready && TheirReady && theirMap == map && over == round)
      Open(new Deal(round + 1, BitConverter.ToUInt32(RandomNumberGenerator.GetBytes(4)), map, f, theirF, Clean(name), friend));
    if (now - toldAt > .2) { toldAt = now; link.Send(Table, Say()); }
    if (Match is not Lockstep m) return;
    m.Tune(now, link.Ping, link.Shaky);
    if (m.Due(now)) link.Send(Turn, Pack(w => m.Write(w, now)));
  }
}
