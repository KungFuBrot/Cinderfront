using System;
using System.Collections.Generic;
using System.IO;
using Cinderfront.Core;

namespace Cinderfront.Net;

/// <summary>
/// Keeps the same match running on two machines. Only the commands travel: what somebody orders now is carried out a few ticks later, on
/// both sides in the same tick. Nobody computes a tick before he knows what the other one has ordered for it.
/// </summary>
public sealed class Lockstep(Session ses, int me, int round) {
  const int Fewest = 2, Most = 16, Second = 20, Room = 1050;
  readonly Dictionary<int, byte[]> mine = [];
  readonly Dictionary<int, List<Act>> own = [], theirs = [];
  readonly List<Act> fresh = [];
  readonly Dictionary<int, ulong> marks = [], theirMarks = [];
  readonly Session ses = ses;
  public readonly int round = round, me = me;
  /// <summary>closed: up to this tick my commands are final. acked: the other has them. got: I have his.</summary>
  int closed, acked, got;
  int delay = Fewest + 1, extra, waits, theirWaits, theirTick, markTick;
  double theirAt, calmAt, extraAt, sentAt = -1;
  bool waiting;
  /// <summary>The first tick in which the two matches were not the same any more.</summary>
  public int Broken { get; private set; }
  public int Tick => ses.sim.tick;
  public int Delay => delay;
  public int Waits => waits;
  /// <summary>The other one has loaded the match.</summary>
  public bool Met => got > 0;

  public void Give(Act a) {
    if (a.ids.Length > Act.Most) a.ids = a.ids[..Act.Most];
    fresh.Add(a);
  }
  static byte[] Pack(List<Act> l) {
    MemoryStream m = new();
    BinaryWriter w = new(m);
    w.Write((byte)l.Count);
    foreach (Act a in l) a.Write(w);
    return m.ToArray();
  }
  static List<Act> Unpack(BinaryReader r) {
    List<Act> l = [];
    for (int n = r.ReadByte(); n > 0; n--) l.Add(Act.Read(r));
    return l;
  }
  void Close() {
    while (closed < Tick + delay) {
      List<Act> l = [];
      int size = 0;
      while (l.Count < fresh.Count && l.Count < 200 && size < 500) { Act a = fresh[l.Count]; l.Add(a); size += 24 + a.ids.Length * 3; }
      fresh.RemoveRange(0, l.Count);
      byte[] b = Pack(l);
      mine[++closed] = b;
      own[closed] = Unpack(new BinaryReader(new MemoryStream(b))); // rounded exactly like on the other side
    }
  }

  /// <summary>May the next tick be computed? If not, somebody is waited for.</summary>
  public bool Ready() {
    Close();
    bool ok = got > Tick;
    if (!ok && !waiting && Met) waits++;
    waiting = !ok;
    return ok;
  }
  public void Step() {
    int t = Tick + 1;
    for (int p = 0; p < 2; p++) foreach (Act a in p == me ? own[t] : theirs[t]) ses.sim.Run(p, a);
    own.Remove(t);
    theirs.Remove(t);
    ses.Step();
    if (t % Second == 0) {
      marks[markTick = t] = ses.sim.Hash();
      Compare(t);
    }
    Close();
  }
  void Compare(int t) {
    if (!marks.TryGetValue(t, out ulong a) || !theirMarks.TryGetValue(t, out ulong b)) return;
    if (a != b && Broken == 0) Broken = t;
    marks.Remove(t - 10 * Second);
    theirMarks.Remove(t);
  }

  /// <summary>
  /// The two clocks never run at the same speed. Whoever is ahead slows down a little, whoever is behind hurries; nobody notices, and nobody
  /// has to wait. oneWay: how long a packet travels.
  /// </summary>
  public double Rate(double now, double oneWay) {
    if (!Met) return 1;
    double ahead = Tick - (theirTick + (Math.Min(now - theirAt, .3) + oneWay) / Rules.Dt);
    return Math.Clamp(ahead > .5 ? 1 - (ahead - .5) * .06 : ahead < -1.5 ? 1 - (ahead + 1.5) * .06 : 1, .9, 1.12);
  }
  /// <summary>How many ticks ahead commands are given: as few as the line allows.</summary>
  public void Tune(double now, double ping, double shaky) {
    if (extra > 0 && now - extraAt > 20) { extra--; extraAt = now; }
    int want = Math.Clamp((int)Math.Ceiling((Math.Max(0, ping) / 2 + shaky + .045) / Rules.Dt) + 1 + extra, Fewest, Most);
    if (want >= delay) { delay = want; calmAt = now; }
    else if (now - calmAt > 1.5) { delay--; calmAt = now; }
  }

  /// <summary>Is it time to write to the other one? After every tick, and also while nothing moves.</summary>
  public bool Due(double now) => Tick != sentTick || now - sentAt > Rules.Dt;
  int sentTick = -1;
  public void Write(BinaryWriter w, double now) {
    Close();
    (sentAt, sentTick) = (now, Tick);
    w.Write7BitEncodedInt(round);
    w.Write7BitEncodedInt(got);
    w.Write7BitEncodedInt(Tick);
    w.Write7BitEncodedInt(waits);
    w.Write7BitEncodedInt(markTick);
    w.Write(marks.GetValueOrDefault(markTick));
    // everything he has not confirmed yet, every time: so a lost packet costs nothing
    int n = 0, size = 0;
    while (acked + n < closed && (n == 0 || size + mine[acked + n + 1].Length < Room)) size += mine[acked + ++n].Length;
    w.Write7BitEncodedInt(acked + 1);
    w.Write7BitEncodedInt(n);
    for (int i = 1; i <= n; i++) w.Write(mine[acked + i]);
  }
  /// <summary>Reads what the other one has written. Throws if it is no such thing.</summary>
  public void Read(BinaryReader r, double now) {
    if (r.Read7BitEncodedInt() != round) return;
    int has = r.Read7BitEncodedInt(), at = r.Read7BitEncodedInt(), w = r.Read7BitEncodedInt(), mt = r.Read7BitEncodedInt();
    ulong m = r.ReadUInt64();
    if (has > closed || at < 0) throw new InvalidDataException();
    for (; acked < has; acked++) mine.Remove(acked + 1);
    if (at >= theirTick) (theirTick, theirAt) = (at, now);
    if (w > theirWaits) { // he had to wait for me: my commands have to leave earlier
      theirWaits = w;
      extra = Math.Min(extra + 1, 6);
      extraAt = now;
    }
    if (mt > markTick - 10 * Second && mt < Tick + 400) { theirMarks[mt] = m; Compare(mt); }
    int first = r.Read7BitEncodedInt(), n = r.Read7BitEncodedInt();
    for (int t = first; t < first + n; t++) {
      List<Act> l = Unpack(r);
      if (t != got + 1 || t > Tick + 400) continue;
      theirs[t] = l;
      got = t;
    }
  }
}
