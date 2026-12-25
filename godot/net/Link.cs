using System;
using System.Buffers.Binary;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Threading.Tasks;

namespace Cinderfront.Net;

/// <summary>For tests: a line that is slow, uneven and loses packets.</summary>
public sealed record BadLine(double Lag, double Jitter, double Loss);

/// <summary>
/// The line to the other player: single packets (UDP), signed with the key of the game, without any server in between.
/// In the same network the guest calls out and the host answers. Over the internet both sit behind routers that let nobody in; so each asks
/// a public address service (STUN) how it looks from outside, they swap these addresses as codes, and then both knock at the same time.
/// </summary>
public sealed class Link : IDisposable {
  /// <summary>Ports a host tries, and guests call.</summary>
  const int Port = 46460, Ports = 4;
  const int Head = 18, Sign = 8;
  const byte Mark = 0xCF;
  static readonly byte[] call = "CF?"u8.ToArray(), reply = "CF!"u8.ToArray();
  static readonly (string name, int port)[] services = [("stun.cloudflare.com", 3478), ("stun.l.google.com", 19302)];

  public static string Services => string.Join(" and ", services.Select(s => s.name));

  readonly Socket four;
  readonly Socket? six;
  readonly bool host;
  readonly byte[] box = new byte[2048];
  readonly uint me = BinaryPrimitives.ReadUInt32LittleEndian(RandomNumberGenerator.GetBytes(4));
  uint who;
  public byte[] key;
  /// <summary>Where the other player might be, and where he is.</summary>
  readonly List<IPEndPoint> maybe = [];
  IPEndPoint? peer;
  double now, heardAt, theirSentAt;
  uint theirSent, newest;
  /// <summary>False after a pause, for example while a match was loading: then packets have been lying around, and nobody knows for how long.</summary>
  bool prompt;
  /// <summary>Seconds there and back, and how much that varies. -1: not known yet.</summary>
  public double Ping { get; private set; } = -1;
  public double Shaky { get; private set; }
  readonly Queue<double> trips = new();
  public bool Live => peer != null;
  public double Silent => peer == null ? 0 : now - heardAt;
  public Queue<(byte kind, byte[] data)> Inbox { get; } = new();

  public BadLine? test;
  readonly Random dice = new(5);
  readonly List<(double at, Socket s, byte[] b, IPEndPoint to)> late = [];

  /// <summary>only: listen on this address alone, or, with None, do not listen before having spoken (tests).</summary>
  public Link(bool host, byte[]? key = null, IPAddress? only = null) {
    this.host = host;
    this.key = key ?? RandomNumberGenerator.GetBytes(Invite.KeySize);
    four = Open(AddressFamily.InterNetwork, only ?? IPAddress.Any)!;
    four.EnableBroadcast = true;
    if ((only == null || only.Equals(IPAddress.None)) && Socket.OSSupportsIPv6) try { six = Open(AddressFamily.InterNetworkV6, only ?? IPAddress.IPv6Any); } catch (SocketException) { }
  }
  Socket? Open(AddressFamily a, IPAddress at) {
    Socket s = new(a, SocketType.Dgram, ProtocolType.Udp) { Blocking = false, ReceiveBufferSize = 1 << 20 };
    if (OperatingSystem.IsWindows()) s.IOControl(-1744830452, [0], null); // a packet that nobody wanted must not break the socket
    // whoever only answers gets his port with the first packet he sends; so Windows does not ask him about the firewall
    if (at.Equals(IPAddress.None) || (!host && !at.Equals(IPAddress.Loopback))) return s;
    for (int i = 0; i < Ports && host; i++) try { s.Bind(new IPEndPoint(at, Port + i)); return s; } catch (SocketException) { }
    s.Bind(new IPEndPoint(at, 0));
    return s;
  }
  public int LocalPort => (four.LocalEndPoint as IPEndPoint)?.Port ?? 0;
  public void Dispose() { four.Dispose(); six?.Dispose(); }

  // ---------- packets ----------
  /// <summary>Sends to the other player, or, while he is not found, to every place where he might be.</summary>
  public void Send(byte kind, ReadOnlySpan<byte> data) {
    if (peer == null && maybe.Count == 0) return;
    byte[] b = new byte[Head + data.Length + Sign];
    b[0] = Mark;
    b[1] = (byte)(kind << 1 | (host ? 1 : 0));
    BinaryPrimitives.WriteUInt32LittleEndian(b.AsSpan(2), me);
    BinaryPrimitives.WriteUInt32LittleEndian(b.AsSpan(6), (uint)(now * 1000) + 1);
    BinaryPrimitives.WriteUInt32LittleEndian(b.AsSpan(10), theirSent);
    BinaryPrimitives.WriteUInt32LittleEndian(b.AsSpan(14), (uint)Math.Max(0, (now - theirSentAt) * 1000));
    data.CopyTo(b.AsSpan(Head));
    HMACSHA256.HashData(key, b.AsSpan(0, Head + data.Length)).AsSpan(0, Sign).CopyTo(b.AsSpan(Head + data.Length));
    foreach (IPEndPoint p in peer != null ? [peer] : maybe) Put(b, p);
  }
  void Put(byte[] b, IPEndPoint to) {
    Socket? s = to.AddressFamily == AddressFamily.InterNetwork ? four : six;
    if (s == null) return;
    if (test is BadLine q) {
      if (dice.NextDouble() >= q.Loss) late.Add((now + q.Lag + dice.NextDouble() * q.Jitter, s, b, to));
      return;
    }
    Out(s, b, to);
  }
  static void Out(Socket s, byte[] b, IPEndPoint to) { try { s.SendTo(b, to); } catch (SocketException) { } } // no way there: the other addresses may do

  /// <summary>Reads everything that has arrived. Call it as often as possible.</summary>
  public void Poll(double time) {
    prompt = time - now < .25;
    now = time;
    for (int i = 0; i < late.Count; i++) if (late[i].at <= now) { Out(late[i].s, late[i].b, late[i].to); late.RemoveAt(i--); }
    foreach (Socket? s in new[] { four, six }) if (s != null) Listen(s);
    Outside();
  }
  void Listen(Socket s) {
    if (!s.IsBound) return;
    for (int k = 0; k < 500; k++) {
      EndPoint from = new IPEndPoint(s.AddressFamily == AddressFamily.InterNetwork ? IPAddress.Any : IPAddress.IPv6Any, 0);
      int n;
      try {
        if (s.Available == 0) return;
        n = s.ReceiveFrom(box, ref from);
      } catch (SocketException) { continue; }
      ReadOnlySpan<byte> b = box.AsSpan(0, n);
      IPEndPoint at = (IPEndPoint)from;
      if (n >= Head + Sign && b[0] == Mark) Take(b, at);
      else if (n >= 20 && b[0] == 1 && b[1] == 1) Mirror(b, at);
      else if (b.StartsWith(call) && host && about != null && !Live) Put([.. reply, .. key, .. about()], at);
      else if (b.StartsWith(reply) && n >= reply.Length + key.Length && !host) Heard(b[reply.Length..], at);
    }
  }
  void Take(ReadOnlySpan<byte> b, IPEndPoint from) {
    int end = b.Length - Sign;
    if ((b[1] & 1) == (host ? 1 : 0)) return; // my own echo
    if (!CryptographicOperations.FixedTimeEquals(HMACSHA256.HashData(key, b[..end]).AsSpan(0, Sign), b[end..])) return;
    uint id = BinaryPrimitives.ReadUInt32LittleEndian(b[2..]), sent = BinaryPrimitives.ReadUInt32LittleEndian(b[6..]), echo = BinaryPrimitives.ReadUInt32LittleEndian(b[10..]),
      held = BinaryPrimitives.ReadUInt32LittleEndian(b[14..]);
    if (peer != null && id != who) return; // a third one is knocking
    if (peer == null || (!peer.Equals(from) && Silent > 2)) peer = from; // or he has a new address
    who = id;
    heardAt = now;
    if (sent > newest) (newest, theirSent, theirSentAt) = (sent, prompt ? sent : 0, now);
    if (echo > 0 && prompt) {
      double p = Math.Clamp(now - (echo - 1 + held) / 1000.0, 0, 5);
      // the middle of the last ones: single stragglers do not count
      if (trips.Count >= 40) trips.Dequeue();
      trips.Enqueue(p);
      double[] l = [.. trips.Order()];
      Ping = l[l.Length / 2];
      Shaky = l[l.Length * 9 / 10] - Ping;
    }
    Inbox.Enqueue(((byte)(b[1] >> 1), b[Head..end].ToArray()));
  }

  // ---------- the same network ----------
  /// <summary>A game somebody has opened in this network.</summary>
  public sealed record Found(byte[] Key, byte[] About, IPEndPoint At) { public double seen; }
  public readonly List<Found> games = [];
  /// <summary>Host: what those who look for games are told. null: nobody shall find it.</summary>
  public Func<byte[]>? about;
  /// <summary>Asks who has opened a game.</summary>
  public void Call() {
    games.RemoveAll(g => now - g.seen > 4);
    List<IPAddress> to = [IPAddress.Broadcast, IPAddress.Loopback];
    if ((four.LocalEndPoint as IPEndPoint)?.Address.Equals(IPAddress.Loopback) == true) to.RemoveAt(0);
    foreach (IPAddress a in to) for (int i = 0; i < Ports; i++) Put(call, new IPEndPoint(a, Port + i));
  }
  void Heard(ReadOnlySpan<byte> b, IPEndPoint at) {
    byte[] k = b[..Invite.KeySize].ToArray();
    // the same game may answer from two addresses
    int i = games.FindIndex(g => g.Key.AsSpan().SequenceEqual(k));
    if (i >= 0 && !games[i].At.Equals(at) && now - games[i].seen < 3) return;
    Found f = new(k, b[Invite.KeySize..].ToArray(), at) { seen = now };
    if (i < 0) games.Add(f); else games[i] = f;
  }
  /// <summary>Where the other one may be found from now on.</summary>
  public void Knock(IEnumerable<IPEndPoint> at) { foreach (IPEndPoint p in at) if (!maybe.Contains(p) && maybe.Count < 12) maybe.Add(p); }

  // ---------- the internet ----------
  /// <summary>How this machine looks from outside: not asked, waiting for the answer, known, nobody answers.</summary>
  public enum Sight { None, Asking, Known, Failed }
  public Sight Seen { get; private set; }
  /// <summary>The router uses another port for everybody it talks to. Then knocking at the same time does not help.</summary>
  public bool Strict { get; private set; }
  readonly List<Task<IPAddress[]>> names = [];
  readonly Dictionary<IPEndPoint, IPEndPoint?> asked = [];
  readonly byte[] ticket = RandomNumberGenerator.GetBytes(12);
  double askAt, since;
  /// <summary>Finds out how this machine looks from outside, and keeps the way in open.</summary>
  public void LookOutside() {
    if (Seen is Sight.Asking or Sight.Known) return;
    Seen = Sight.Asking;
    (since, askAt) = (now, 0);
    names.Clear();
    asked.Clear();
    foreach (var (n, _) in services) names.Add(Dns.GetHostAddressesAsync(n));
  }
  void Outside() {
    if (Seen is Sight.None or Sight.Failed || Live) return;
    for (int i = 0; i < names.Count; i++) if (names[i].IsCompletedSuccessfully) {
      foreach (AddressFamily f in new[] { AddressFamily.InterNetwork, AddressFamily.InterNetworkV6 })
        if (names[i].Result.FirstOrDefault(a => a.AddressFamily == f) is IPAddress a) asked.TryAdd(new IPEndPoint(a, services[i].port), null);
    }
    bool four = asked.Any(a => a.Value?.AddressFamily == AddressFamily.InterNetwork), any = asked.Values.Any(v => v != null);
    if (Seen == Sight.Asking) {
      if (four || (any && now - since > 2)) Seen = Sight.Known; else if (now - since > 6) Seen = Sight.Failed;
    }
    if (now - askAt < (Seen == Sight.Known ? 12 : .5)) return; // routers forget a way that nobody uses
    askAt = now;
    byte[] q = [0, 1, 0, 0, 0x21, 0x12, 0xA4, 0x42, .. ticket];
    foreach (IPEndPoint p in asked.Keys.ToList()) Put(q, p);
  }
  // The service holds up a mirror
  void Mirror(ReadOnlySpan<byte> b, IPEndPoint from) {
    if (!b[8..20].SequenceEqual(ticket) || !asked.ContainsKey(from)) return;
    for (int i = 20; i + 4 <= b.Length;) {
      int type = b[i] << 8 | b[i + 1], len = b[i + 2] << 8 | b[i + 3];
      i += 4;
      if (i + len > b.Length) return;
      if (type is 0x20 or 1 && len is 8 or 20) {
        byte[] v = b.Slice(i + 2, len - 2).ToArray();
        if (type == 0x20) for (int k = 0; k < v.Length; k++) v[k] ^= k < 2 ? b[4 + k] : b[4 + k - 2];
        asked[from] = new IPEndPoint(new IPAddress(v[2..]), v[0] << 8 | v[1]);
        Strict = asked.Values.Where(p => p?.AddressFamily == AddressFamily.InterNetwork).Distinct().Count() > 1;
        return;
      }
      i += len + 3 & ~3;
    }
  }
  /// <summary>
  /// Where this machine can be reached from outside, and nothing else about it: no address of the home network, no names. In the same network
  /// nobody needs a code.
  /// </summary>
  public List<IPEndPoint> Addresses() {
    if (four.LocalEndPoint is IPEndPoint { Address: var a } own && IPAddress.IsLoopback(a)) return [own]; // tests
    return asked.Values.Where(p => p != null).Distinct().Take(3).ToList()!;
  }
}
