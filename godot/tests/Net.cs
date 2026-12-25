using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using Cinderfront.Core;
using Cinderfront.Net;

/// <summary>Two players on one machine, over real sockets but with a clock that runs faster, and a line as bad as we like.</summary>
static class NetTest {
  static readonly Random dice = new(3);
  static int bad;
  static void Check(string what, bool ok) { Console.WriteLine($"  {(ok ? "ok  " : "FAIL")} {what}"); if (!ok) bad++; }

  sealed class Seat {
    public Room room = null!;
    public Session? ses;
    public double acc, stood, longest, still;
    public int deals;
    public bool rich;
    public void Listen() => room.onDeal = d => {
      deals++;
      ses = new Session(new Duel(d, room.Me), d.Seed);
      if (rich) Fill(ses.sim);
      room.Begin(ses);
    };
    // everything is allowed and everybody is there, so that all of it comes to pass
    static void Fill(Sim s) {
      for (int p = 0; p < 2; p++) {
        Player q = s.players[p];
        q.open = true;
        q.start = q.tier = 3;
        q.know = Data.Study[q.f].Keys.ToHashSet();
        Entity h = s.Builds(p)[0];
        foreach (Def d in Data.Units.Where(d => d.F == q.f && !d.special)) for (int i = 0; i < 3; i++) s.Spawn(d, p, h.x + 4 + i, h.y + 4);
      }
    }
    // the same loop as in Shell._Process
    public void Frame(double now, double dt) {
      room.Poll(now);
      if (room.Match is not Lockstep m || ses == null) return;
      acc = Math.Min(acc + dt * m.Rate(now, Math.Max(0, room.link.Ping) / 2), Rules.Dt * 5);
      while (acc >= Rules.Dt) {
        if (!m.Ready()) { acc = Rules.Dt; stood += dt; longest = Math.Max(longest, still += dt); break; }
        still = 0;
        acc -= Rules.Dt;
        m.Step();
        ses.sim.events.Clear();
      }
    }
  }
  // Every kind of wish, sensible ones and nonsense
  static Act Wish(Sim s, int pl) {
    List<Entity> us = s.Units(pl), bs = s.Builds(pl), all = s.list;
    int[] Some(List<Entity> l) => l.Where(_ => dice.NextDouble() < .5).Take(120).Select(e => e.id).ToArray();
    Entity any = all[dice.Next(all.Count)];
    double x = dice.NextDouble() * s.N, y = dice.NextDouble() * s.N;
    char f = s.players[pl].f;
    List<Def> make = Data.Buildable(f), units = Data.Units.Where(d => d.F == f).ToList();
    return dice.Next(14) switch {
      0 or 1 or 2 => new Act { what = Ask.Order, order = Do.Attackmove, ids = Some(us), x = x, y = y, queue = dice.Next(3) == 0 },
      3 => new Act { what = Ask.Order, order = (Do)dice.Next(12), ids = Some(us), target = any.id, x = x, y = y },
      4 or 5 => new Act { what = Ask.Build, ids = Some(us.FindAll(u => u.def.worker)), s = make[dice.Next(make.Count)].id, x = Math.Round(x) + .5 * dice.Next(2), y = Math.Round(y) },
      6 or 7 => new Act { what = Ask.Train, ids = Some(bs), s = units[dice.Next(units.Count)].id, n = dice.Next(6) },
      8 => new Act { what = Ask.Use, ids = Some(dice.Next(2) == 0 ? us : bs), s = Data.Abilities.Keys.ElementAt(dice.Next(Data.Abilities.Count)), x = x, y = y },
      9 => new Act { what = Ask.Favour, s = Data.Specials(f)[dice.Next(Data.Specials(f).Count)].id, x = x, y = y },
      10 => new Act { what = Ask.Rally, ids = Some(bs), x = x, y = y, target = any.id },
      11 => new Act { what = Ask.Cancel, ids = Some(bs.FindAll(b => b.jobs.Count > 0)), n = dice.Next(-1, 6) },
      12 => new Act { what = dice.Next(2) == 0 ? Ask.Research : Ask.Raise, ids = Some(bs), s = dice.Next(2) == 0 ? "atk" : "arm", n = dice.Next(4) },
      _ => new Act { what = (Ask)dice.Next(14), order = (Do)dice.Next(20), ids = [any.id, -5, 99999999], s = "nonsense", target = dice.Next(), n = dice.Next(-100, 100), x = double.NaN, y = 1e30 },
    };
  }
  static (Seat a, Seat b) Meet(BadLine? line, ref double now, string f = "sm", bool rich = false) {
    Seat a = new() { room = new Room(true, "Anna", f[0], null, IPAddress.Loopback) }, b = new() { room = new Room(false, "Ben", f[1], null, IPAddress.Loopback) };
    a.room.link.test = b.room.link.test = line;
    a.rich = b.rich = rich;
    a.Listen();
    b.Listen();
    b.room.searching = true;
    Link.Found? Mine() => b.room.Games().FirstOrDefault(g => g.game.Key.SequenceEqual(a.room.link.key)).game; // another test may be running
    for (int i = 0; i < 600 && Mine() == null; i++) { now += .016; a.Frame(now, .016); b.Frame(now, .016); }
    if (Mine() is Link.Found g) b.room.Join(g);
    for (int i = 0; i < 900 && !(a.room.Together && b.room.Together); i++) { now += .016; a.Frame(now, .016); b.Frame(now, .016); }
    return (a, b);
  }
  static void Go(Seat a, Seat b, ref double now, double seconds, Action? each = null) {
    for (double end = now + seconds; now < end;) {
      double da = .012 + dice.NextDouble() * .01; // pictures never take the same time
      now += da;
      a.Frame(now, da * 1.004); // and no two clocks run alike
      b.Frame(now, da);
      each?.Invoke();
    }
  }

  static void Battle(string title, BadLine? line, string f, double seconds, uint seed) {
    double now = 1;
    var (a, b) = Meet(line, ref now, f, true);
    Check($"{title}: found and connected", a.room.Together && b.room.Together && a.room.friend == "Ben" && b.room.friend == "Anna");
    a.room.Choose("maw");
    a.room.SetReady(true);
    b.room.SetReady(true);
    Go(a, b, ref now, 3);
    if (a.ses == null || b.ses == null) { Check("started", false); return; }
    int wishes = 0;
    Stopwatch w = Stopwatch.StartNew();
    Go(a, b, ref now, seconds, () => {
      if (dice.NextDouble() < .12) { a.room.Match!.Give(Wish(a.ses.sim, 0)); wishes++; }
      if (dice.NextDouble() < .12) { b.room.Match!.Give(Wish(b.ses.sim, 1)); wishes++; }
    });
    Go(a, b, ref now, 1);
    Sim p = a.ses.sim, q = b.ses.sim;
    double alike = 0;
    while (p.tick != q.tick && alike < 5) { now += .004; if (p.tick < q.tick) { a.Frame(now, .004); b.Frame(now, 0); } else { b.Frame(now, .004); a.Frame(now, 0); } alike += .004; }
    Lockstep m = a.room.Match!, n = b.room.Match!;
    Check($"same match after {p.tick} ticks, {wishes} wishes, {p.list.Count} things on the field, {p.players[0].stats.lost}+{p.players[1].stats.lost} lost", p.tick == q.tick && p.Hash() == q.Hash() && m.Broken == 0 && n.Broken == 0);
    double lateness = (seconds + 3) * 20 - p.tick;
    Console.WriteLine($"       ping {a.room.link.Ping * 1000:0} ms, commands {m.Delay * 50}/{n.Delay * 50} ms ahead, waited {a.stood:0.00}/{b.stood:0.00} s, longest {a.longest * 1000:0}/{b.longest * 1000:0} ms, {lateness:0} ticks late, {w.ElapsedMilliseconds} ms");
    Check("hardly anybody waits", a.stood + b.stood < seconds * (line == null ? .01 : .04) + .3);
    a.room.Dispose();
    b.room.Dispose();
  }

  public static int Run(string[] a) {
    string only = a.Length > 0 ? a[0] : "";
    if (only is "" or "code") Code();
    if (only is "" or "battle") {
      Battle("same network", null, "sm", 240, 1);
      Battle("internet, 40 ms", new BadLine(.018, .006, .005), "re", 240, 2);
      Battle("bad line, 160 ms, 5% lost", new BadLine(.07, .03, .05), "ms", 240, 3);
      Battle("twins on a very bad line", new BadLine(.12, .08, .15), "rr", 120, 4);
    }
    if (only is "" or "table") Tables();
    if (only == "outside") Outside();
    Console.WriteLine(bad == 0 ? "net ok" : $"{bad} failed");
    return bad;
  }
  static void Code() {
    Invite v = new([1, 2, 3, 4, 5, 6, 7, 8, 9], false, [new(IPAddress.Parse("203.0.113.7"), 46460), new(IPAddress.Parse("2001:db8::17"), 50001), new(IPAddress.Parse("198.51.100.20"), 46460)]);
    string s = v.ToString();
    Console.WriteLine($"  {s} ({s.Length})");
    bool Same(string t) => Invite.Read(t) is Invite u && u.Key.SequenceEqual(v.Key) && u.At.SequenceEqual(v.At) && !u.Answer;
    Check("a code comes back whole", Same(s) && Same($"  {s.ToLowerInvariant()}\n") && Same(s[..10] + " " + s[10..]) && Same(s.Replace('0', 'O')));
    int wrong = 0;
    for (int i = 0; i < s.Length; i++) if (Invite.Read(s[..i] + (s[i] == 'A' ? 'B' : 'A') + s[(i + 1)..]) != null) wrong++;
    for (int i = 0; i < s.Length; i++) if (Invite.Read(s[..i]) != null) wrong++;
    Check($"typing errors are noticed ({wrong} slipped through)", wrong == 0);
    for (int i = 0; i < 20000; i++) Invite.Read(new string(Enumerable.Range(0, dice.Next(120)).Select(_ => (char)dice.Next(32, 127)).ToArray()));
    Check("rubbish does no harm", true);
  }
  // Asks the real address services, and tries to reach itself from outside. Needs the internet. Addresses are not shown
  static void Outside() {
    Link a = new(true, null, IPAddress.None), b = new(false, a.key, IPAddress.None);
    Stopwatch w = Stopwatch.StartNew();
    void Go(double s, Func<bool> done) { for (double end = w.Elapsed.TotalSeconds + s; w.Elapsed.TotalSeconds < end && !done(); System.Threading.Thread.Sleep(5)) { a.Poll(w.Elapsed.TotalSeconds); b.Poll(w.Elapsed.TotalSeconds); } }
    Go(.05, () => false);
    a.LookOutside();
    b.LookOutside();
    Go(7, () => a.Seen is Link.Sight.Known or Link.Sight.Failed && b.Seen is Link.Sight.Known or Link.Sight.Failed);
    Check($"address service: {a.Seen} after {w.ElapsedMilliseconds} ms", a.Seen == Link.Sight.Known && b.Seen == Link.Sight.Known);
    Go(1.5, () => false);
    List<IPEndPoint> at = a.Addresses();
    foreach (IPEndPoint p in at) Console.WriteLine($"       {p.AddressFamily}, port {(p.Port == a.LocalPort ? "kept" : "changed")}, {(p.Address.ToString() is string s && (s.StartsWith("192.168.") || s.StartsWith("10.") || s.StartsWith("172.")) ? "inside" : "outside")}");
    Console.WriteLine($"       router {(a.Strict ? "opens a new door for everybody (strict)" : "keeps one door for all")}, code of {new Invite(a.key, false, at).ToString().Length} letters");
    static bool Out(IPEndPoint p) => p.AddressFamily == System.Net.Sockets.AddressFamily.InterNetwork && p.Address.GetAddressBytes()[0] is not (10 or 172 or 192);
    a.Knock(b.Addresses().Where(Out));
    b.Knock(at.Where(Out));
    double t0 = w.Elapsed.TotalSeconds, k = 0;
    Go(5, () => { if (w.Elapsed.TotalSeconds > k) { k = w.Elapsed.TotalSeconds + .2; a.Send(1, [1]); b.Send(1, [1]); } return a.Live && b.Live; });
    Console.WriteLine($"       around through the own router: {(a.Live && b.Live ? $"connected after {(w.Elapsed.TotalSeconds - t0) * 1000:0} ms" : "not possible here, which says nothing about friends elsewhere")}");
    a.Dispose();
    b.Dispose();
  }
  static void Tables() {
    double now = 1;
    var (a, b) = Meet(null, ref now);
    a.room.SetReady(true);
    Go(a, b, ref now, 1);
    Check("one alone does not start", a.ses == null && b.ses == null && b.room.TheirReady);
    a.room.Choose("orrery");
    Go(a, b, ref now, 1);
    Check("another map: ready no more", !a.room.Ready && !b.room.TheirReady && b.room.map == "orrery");
    a.room.SetReady(true);
    b.room.SetReady(true);
    Go(a, b, ref now, 6);
    Check("started once on both sides", a.deals == 1 && b.deals == 1 && a.ses!.sim.tick > 60 && a.ses.mis.place == b.ses!.mis.place);
    // a third one
    Room c = new(false, "Cleo", 'e', a.room.link.key, IPAddress.Loopback);
    c.link.Knock([new IPEndPoint(IPAddress.Loopback, a.room.link.LocalPort)]);
    for (int i = 0; i < 100; i++) { now += .016; c.Poll(now); a.Frame(now, .016); b.Frame(now, .016); }
    Check("a third one stays outside", !c.link.Live && a.room.friend == "Ben");
    c.Dispose();
    // the end of the match is seen by both
    foreach (Seat p in new[] { a, b }) p.room.Match!.Give(new Act { what = Ask.Order, order = Do.Stop, ids = [1] });
    b.room.Leave();
    Go(a, b, ref now, 1);
    Check("whoever leaves has lost", a.room.Verdict == 0);
    a.room.Over(0);
    a.room.Leave();
    Go(a, b, ref now, 1);
    a.room.SetReady(true);
    b.room.SetReady(true);
    Go(a, b, ref now, 2);
    Check("second round", a.deals == 2 && b.deals == 2 && a.room.Match != null && b.room.Match != null && a.ses.sim.tick == b.ses.sim.tick || Math.Abs(a.ses.sim.tick - b.ses.sim.tick) < 4);
    // the line goes dead for a while
    int t0 = a.ses.sim.tick;
    a.room.link.test = b.room.link.test = new BadLine(0, 0, 1);
    Go(a, b, ref now, 10);
    int t1 = a.ses.sim.tick;
    Check($"no line: both stand still ({t1 - t0} ticks)", t1 - t0 < 12 && a.room.link.Silent > 9 && !a.room.Lost);
    a.room.link.test = b.room.link.test = null;
    Go(a, b, ref now, 5);
    Check($"and go on ({a.ses.sim.tick - t1} ticks in 5 s)", a.ses.sim.tick - t1 > 90 && a.room.Match!.Broken == 0);
    a.room.Poll(now += 1.5); // a machine that stands still for a moment is no slow line
    b.room.Poll(now);
    Go(a, b, ref now, 2);
    Check($"a pause does not count as a slow line ({a.room.link.Ping * 1000:0}/{b.room.link.Ping * 1000:0} ms)", a.room.link.Ping + b.room.link.Ping < .1 && a.room.Match!.Delay < 5);
    // somebody cheats, or a rule has a hole
    a.ses.sim.players[0].res[0] += 500;
    Go(a, b, ref now, 3);
    Check($"a difference is noticed (tick {a.room.Match!.Broken})", a.room.Match.Broken > 0 && b.room.Match!.Broken > 0);
    b.room.Dispose();
    Go(a, a, ref now, .5);
    Check("goodbye is heard", a.room.Gone);
    a.room.Dispose();
    // the way over the internet: two codes
    a = new() { room = new Room(true, "Anna [b]", 's', null, IPAddress.Loopback) };
    b = new() { room = new Room(false, "", 'm', null, IPAddress.Loopback) };
    Check("own code is refused", a.room.Take(a.room.Code()) != null && b.room.Take(b.room.Code()) != null && b.room.Take("hello") != null);
    Check("invitation and answer", b.room.Take(a.room.Code()) == null && a.room.Take(b.room.Code()) == null);
    Go(a, b, ref now, 1);
    Check($"connected by code as {b.room.friend} and {a.room.friend}", a.room.Together && b.room.Together && b.room.friend == "Anna b");
    a.room.link.test = new BadLine(0, 0, 1);
    Go(b, b, ref now, 45);
    Check("the line counts as lost in the end", b.room.Lost);
    a.room.link.test = null;
    Go(a, b, ref now, 1);
    Check("unless it comes back", !b.room.Lost);
    // rubbish on the line
    using System.Net.Sockets.Socket s = new(System.Net.Sockets.AddressFamily.InterNetwork, System.Net.Sockets.SocketType.Dgram, System.Net.Sockets.ProtocolType.Udp);
    byte[] x = new byte[300];
    for (int i = 0; i < 3000; i++) { dice.NextBytes(x); if (i % 2 == 0) x[0] = 0xCF; else if (i % 3 == 0) (x[0], x[1]) = (1, 1); s.SendTo(x.AsSpan(0, dice.Next(300)), new IPEndPoint(IPAddress.Loopback, a.room.link.LocalPort)); if (i % 50 == 0) { now += .01; a.Frame(now, .01); } }
    Go(a, b, ref now, 1);
    Check("rubbish on the line does no harm", a.room.Together && a.room.link.Silent < .5);
    a.room.Dispose();
    b.room.Dispose();
  }
}
