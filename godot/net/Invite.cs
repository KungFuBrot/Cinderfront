using System;
using System.Collections.Generic;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;

namespace Cinderfront.Net;

/// <summary>The code that friends send each other: the key of the game and the addresses under which its owner may be reached.</summary>
public sealed record Invite(byte[] Key, bool Answer, List<IPEndPoint> At) {
  public const int KeySize = 9;
  const byte Version = 1;
  const string Letters = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // no I, L, O, U: nobody can mix them up

  public override string ToString() {
    List<byte> b = [(byte)(Version << 1 | (Answer ? 1 : 0)), .. Key];
    foreach (IPEndPoint p in At) {
      byte[] a = p.Address.GetAddressBytes();
      b.Add((byte)a.Length);
      b.AddRange(a);
      b.Add((byte)(p.Port >> 8));
      b.Add((byte)p.Port);
    }
    b.AddRange(SHA256.HashData(b.ToArray())[..2]);
    StringBuilder s = new();
    int bits = 0, have = 0;
    foreach (byte x in b) {
      bits = bits << 8 | x;
      for (have += 8; have >= 5; have -= 5) s.Append(Letters[bits >> (have - 5) & 31]);
      bits &= 31;
    }
    if (have > 0) s.Append(Letters[bits << (5 - have) & 31]);
    return s.ToString();
  }
  /// <summary>null if this is not a code, or a piece is missing.</summary>
  public static Invite? Read(string code) {
    List<byte> b = [];
    int bits = 0, have = 0;
    foreach (char q in code.ToUpperInvariant()) {
      if (char.IsWhiteSpace(q) || q is '-' or '"') continue;
      int v = Letters.IndexOf(q switch { 'O' => '0', 'I' or 'L' => '1', _ => q });
      if (v < 0 || b.Count > 200) return null;
      bits = bits << 5 | v;
      if ((have += 5) >= 8) { b.Add((byte)(bits >> (have - 8))); have -= 8; }
      bits &= (1 << have) - 1;
    }
    if (b.Count < 1 + KeySize + 2 || b[0] >> 1 != Version) return null;
    byte[] all = [.. b], sum = SHA256.HashData(all[..^2]);
    if (sum[0] != all[^2] || sum[1] != all[^1]) return null;
    List<IPEndPoint> at = [];
    for (int i = 1 + KeySize; i < all.Length - 2;) {
      int n = all[i++];
      if (n is not (4 or 16) || i + n + 2 > all.Length - 2) return null;
      at.Add(new IPEndPoint(new IPAddress(all[i..(i + n)]), all[i + n] << 8 | all[i + n + 1]));
      i += n + 2;
    }
    return new Invite(all[1..(1 + KeySize)], (all[0] & 1) != 0, at);
  }
}
