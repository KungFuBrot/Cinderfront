using System;
using System.Linq;
using Cinderfront.Core;
using Cinderfront.Net;
using Godot;

namespace Cinderfront;

/// <summary>Playing against a friend: finding each other, the table where both choose, and what the line means for a running match.</summary>
public sealed partial class Shell {
  public Room? room;
  string nick = Settings.Get("nick", "");
  /// <summary>Tests only: listen on this address alone, make the line bad, change a match before it begins.</summary>
  public System.Net.IPAddress? only;
  public BadLine? badLine;
  public Action<Session>? prepare;
  /// <summary>Who takes the commands while two people play. null: the simulation itself.</summary>
  public Lockstep? Wire => mis is Duel ? room?.Match : null;
  /// <summary>Which page of the two-player menu is open, and what it showed when it was built.</summary>
  enum Spot { None, Door, Table, Codes }
  Spot spot;
  string shown = "", typed = "";
  Label? live;
  readonly Label patient = Look.Label("", 20, Look.Brass2, Look.Head);
  const string Knocking = "Knocking at the other router ...";

  static double Clock => Time.GetTicksUsec() / 1e6;
  Room Sit(Room r) {
    r.link.test = badLine;
    r.onDeal = d => Start(new Duel(d, r.Me));
    return r;
  }
  void CloseRoom() { room?.Dispose(); room = null; }
  string Nick => nick.Trim() == "" ? "Nameless" : Room.Clean(nick);

  // ---------- the pages ----------
  void DuelPage() => DoorPage();
  void DoorPage(string trouble = "") {
    CloseRoom();
    try { room = Sit(new Room(false, Nick, sk.f, null, only) { searching = true }); } catch (System.Net.Sockets.SocketException) { trouble = "This computer does not let the game use the network."; }
    ShowDoor(trouble);
  }
  void ShowDoor(string trouble = "") {
    Look.Set(sk.f);
    VBoxContainer p = Page(() => { CloseRoom(); Home(); }, false, .5f);
    (spot, shown, live) = (Spot.Door, Doors(), null);
    Head(p, "Two players", "One against one, in the same network or over the internet. Both need the same version of the game. If Windows asks whether Cinderfront may use the network, allow it.");
    if (trouble != "") p.Add(Look.Rich(trouble, 17, 700, Look.Bad));
    Field(Form(p), "Your name", Look.Edit(nick, "Nameless", v => { nick = v; if (room != null) room.name = Nick; Settings.Set("nick", v); }, 16));
    p.Add(new Control { CustomMinimumSize = new(0, 6) });
    p.Add(Look.Btn("Open a game", OpenTable, "Main", 300)).SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
    p.Add(new Control { CustomMinimumSize = new(0, 6) });
    p.Add(Look.Label("Games in your network", 20, Look.Brass2, Look.Head));
    var games = room?.Games().ToList() ?? [];
    if (games.Count == 0) p.Add(Look.Label("Nobody has opened one yet. As soon as somebody does, it appears here.", 15, Look.Dim));
    foreach (var (g, name, map, same) in games) {
      string at = Maps.Skirmish.TryGetValue(map, out var o) ? o.name : "";
      Button b = p.Add(Look.Btn(same ? $"{name}   ·   {at}" : $"{name}   ·   has another version of the game", () => { room!.Join(g); since = Clock; TablePage(); }, "", 460));
      b.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
      b.Disabled = !same;
    }
    p.Add(new Control { CustomMinimumSize = new(0, 6) });
    p.Add(Look.Label("Invited over the internet", 20, Look.Brass2, Look.Head));
    Code(p, "Code from your friend", code => {
      if (room == null) return;
      if (room.Take(code) is string why) { ShowDoor(why); return; }
      room.link.LookOutside();
      since = Clock;
      CodesPage();
    });
    Buttons(p).Add(Look.Btn("Back", () => { CloseRoom(); Home(); }));
  }
  string Doors() => room == null ? "" : string.Join("|", room.Games().Select(g => g.name + g.map + g.same));
  // A field for a code, filled with the keyboard or from the clipboard
  void Code(VBoxContainer p, string hint, Action<string> go) {
    HBoxContainer h = p.Add(new HBoxContainer().Gap(8));
    LineEdit e = h.Add(Look.Edit(typed, hint, v => typed = v, 200, 460));
    h.Add(Look.Btn("Paste", () => e.Text = typed = DisplayServer.ClipboardGet().Trim(), "Small"));
    h.Add(Look.Btn("Connect", () => { string c = typed; typed = ""; go(c); }, "Small"));
  }

  void OpenTable() {
    CloseRoom();
    try { room = Sit(new Room(true, Nick, sk.f, null, only)); } catch (System.Net.Sockets.SocketException) { DoorPage("This computer does not let the game use the network."); return; }
    room.Choose(sk.map);
    TablePage();
  }
  void TablePage() {
    if (room is not Room r) { DoorPage(); return; }
    Look.Set(r.f);
    VBoxContainer p = Page(() => DoorPage(), true, .6f);
    (spot, shown) = (Spot.Table, Table());
    Head(p, r.Together ? $"{Room.Clean(r.name)} against {r.friend}" : r.host ? "Your game is open" : "Connecting ...", r.Together ? "" : r.host ? "Whoever opens \"Two players\" in the same network sees it. Friends elsewhere need an invitation." : "");
    Cards(p, r.f, f => { r.Choose(sk.f = f); TablePage(); });
    GridContainer g = Form(p);
    if (r.host) Field(g, "Map", Look.Pick(Maps.Skirmish.Select(m => (m.Key, m.Value.name)), r.map, v => { sk.map = v; r.Choose(v); TablePage(); }));
    else if (r.Together) Field(g, "Map", Look.Label($"{Maps.Skirmish[r.map].name}, chosen by {r.friend}"));
    if (r.Together) Field(g, r.friend, Look.Label($"{Data.Factions[r.theirF].name}, {(r.TheirReady ? "ready" : "still choosing")}", 15, r.TheirReady ? Look.Good : null));
    live = Field(g, "Connection", Look.Label("", 15, Look.Dim));
    HBoxContainer h = Buttons(p);
    if (r.Together) h.Add(Look.Btn(r.Ready ? $"Waiting for {r.friend}. Click to change your mind" : "Ready", () => { r.SetReady(!r.Ready); TablePage(); }, r.Ready ? "" : "Main"));
    else if (r.host) h.Add(Look.Btn("Invite over the internet", () => { r.link.LookOutside(); CodesPage(); }, "Main"));
    h.Add(Look.Btn(r.host ? "Close the game" : "Leave", () => DoorPage()));
  }
  string Table() => room is Room r ? $"{r.Together}{r.friend}{r.theirF}{r.TheirReady}{r.Ready}{r.map}" : "";

  // Two codes, one in each direction: the host invites, the guest answers
  void CodesPage(string trouble = "") {
    if (room is not Room r) { DoorPage(); return; }
    Look.Set(r.f);
    VBoxContainer p = Page(() => { if (r.host) TablePage(); else DoorPage(); }, false, .6f);
    (spot, shown) = (Spot.Codes, Codes());
    Head(p, r.host ? "Invite a friend" : "Answer the invitation", r.host
      ? "Send your friend the code, for example in a chat. Your friend enters it under \"Two players\" and sends you an answer."
      : "Send this answer back. As soon as your friend has entered it, the two of you are connected.");
    if (trouble != "") p.Add(Look.Rich(trouble, 17, 700, Look.Bad));
    p.Add(Look.Label(r.host ? "1.  Your code" : "Your answer", 20, Look.Brass2, Look.Head));
    if (r.link.Seen == Link.Sight.Asking) p.Add(Look.Label("Asking how this computer looks from outside ...", 15, Look.Dim));
    else if (r.link.Seen == Link.Sight.Failed) p.Add(Look.Rich("Nobody on the internet has answered, so there is no code. In the same network you do not need one.", 15, 700, Look.Bad));
    else {
      string code = r.Code();
      HBoxContainer h = p.Add(new HBoxContainer().Gap(8));
      LineEdit e = h.Add(Look.Edit(code, "", _ => { }, 200, 560));
      e.Editable = false;
      e.SelectAllOnFocus = true;
      Button b = null!;
      b = h.Add(Look.Btn("Copy", () => { DisplayServer.ClipboardSet(code); b.Text = "Copied"; }, "Small"));
      if (r.link.Strict) p.Add(Look.Rich("Your router opens a new door for everybody it talks to. It is quite possible that your friend cannot get through.", 15, 700, Look.Bad));
    }
    if (r.host) {
      p.Add(new Control { CustomMinimumSize = new(0, 8) });
      p.Add(Look.Label("2.  The answer", 20, Look.Brass2, Look.Head));
      Code(p, "Answer from your friend", code => {
        string? why = r.Take(code);
        knocks = why == null;
        since = Clock;
        CodesPage(why ?? "");
      });
    }
    live = p.Add(Look.Label("", 16, Look.Accent));
    p.Add(Look.Rich($"The code contains the public internet address of your connection, because your friend's computer has to find yours, and nothing else about you or this computer. Only give it to people you know. To find that address the game asks two public services ({Link.Services}); the match itself runs directly between the two computers.", 13, 700, Look.Dim));
    Buttons(p).Add(Look.Btn("Back", () => { if (r.host) TablePage(); else DoorPage(); }));
  }
  bool knocks;
  /// <summary>Since when one has been trying to reach the other.</summary>
  double since;
  string Codes() => room is Room r ? $"{r.link.Seen}{r.link.Strict}" : "";

  // ---------- all the time ----------
  void NetStep() {
    if (room is not Room r) return;
    r.Poll(Clock);
    if (hud != null || mis is Duel) { patient.Visible = Waits() is string w && (patient.Text = w) != ""; return; }
    patient.Visible = false;
    if (!menu.Visible || spot == Spot.None) return;
    if (r.Stranger != "") { DoorPage($"{(r.friend == "" ? "The other player" : r.friend)} has another version of the game. Get the newest one on both computers."); return; }
    if (spot != Spot.Door && (r.Gone || r.Lost)) { DoorPage(r.Gone ? $"{r.friend} has left." : $"The line to {r.friend} is dead."); return; }
    switch (spot) {
      case Spot.Door: if (Doors() != shown && !(GetViewport().GuiGetFocusOwner() is LineEdit { Text: not "" } e && e.IsEditing())) ShowDoor(); break;
      case Spot.Table:
        if (!r.host && !r.Together && Clock - since > 10) { DoorPage("That game does not answer. Perhaps Windows on the other computer keeps Cinderfront out of the network, or somebody else was faster."); return; }
        if (Table() != shown) TablePage();
        if (live != null) live.Text = r.Together ? r.link.Ping < 0 ? "good" : $"{r.link.Ping * 1000:0} ms there and back" : r.host ? "Nobody is here yet" : "Knocking ...";
        break;
      case Spot.Codes:
        if (r.Together) { knocks = false; Sound.Play("objective"); TablePage(); }
        else if (Codes() != shown) CodesPage();
        else if (live != null) live.Text = r.host && !knocks ? "" : Clock - since > (r.host ? 20 : 180) ? "Still no answer. Swap fresh codes, or let the other one open the game."
          : Knocking[..^3] + new string('.', 1 + (int)(Clock * 2) % 3);
        break;
    }
  }
  /// <summary>What to tell somebody who has to wait for the other one.</summary>
  string? Waits() {
    if (hud == null || ses?.result != null || room?.Match is not Lockstep m) return null;
    if (!m.Met) return $"{room.friend} is still loading ...";
    return stood > 1.5 ? $"No sign of {room.friend} for {Math.Max(stood, room.link.Silent):0} s" : null;
  }
  double stood;
  /// <summary>May the match go on by one tick? Decides as well whether it is over because of the line.</summary>
  bool Turn(double dt) {
    if (room?.Match is not Lockstep m) return false;
    if (ses!.result == null) Judge(room, m);
    if (m.Broken == 0 && m.Ready()) { stood = 0; return true; }
    stood += dt;
    return false;
  }
  void Judge(Room r, Lockstep m) {
    if (m.Broken > 0) ses!.result = new Result { off = true, why = $"The two computers no longer agree about this battle (tick {m.Broken}). Nobody has won." };
    else if (r.Verdict == r.Me) ses!.result = new Result { win = true, why = $"{r.friend} has given up." };
    else if (r.Verdict != null && stood > 3) ses!.result = new Result { why = "" };
    else if (r.Gone) ses!.result = new Result { win = true, why = $"{r.friend} has left the battle." };
    else if (r.Lost) ses!.result = new Result { off = true, why = $"The line to {r.friend} is dead. Nobody has won." };
  }
  void FinishDuel(Duel d) {
    Result r = ses!.result!;
    room?.Over(r.off ? 2 : r.win ? d.me : 1 - d.me);
    VBoxContainer p = Page(null, false, .5f);
    Head(p, r.off ? "Broken off" : r.win ? "Victory" : "Defeat", r.why ?? "");
    Count(p, ses.sim.players[d.me]);
    HBoxContainer h = Buttons(p);
    if (room is { Gone: false, Lost: false }) h.Add(Look.Btn("Back to the table", Leave, "Main"));
    if (!r.off) KeepButton(h);
    h.Add(Look.Btn("Main menu", () => { CloseRoom(); Quit(Home); }));
  }
  public override void _ExitTree() => CloseRoom();
}
