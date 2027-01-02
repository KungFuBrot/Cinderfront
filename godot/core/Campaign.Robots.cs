using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>Boot Sequence: fetch three memory banks out of the overgrown archive.</summary>
sealed class R1 : Story {
  readonly List<Entity> people = [];
  public override void Setup(Session g) {
    Squad(g, 0, "r_auto:9 r_tri:3 r_weld:2", 13, 15, ang: .8);
    foreach (var (x, y) in new[] { (42, 22), (20, 66), (67, 67) }) { Entity b = Put(g, 1, "x_relic", x, y)!; pts.Add(new() { x = b.x, y = b.y, b = b }); }
    Mark(g, 2.8, 0xb06cff);
    Squad(g, 1, "m_claw:8", 28, 32, true);
    Squad(g, 1, "m_claw:11 m_acid:3", 42, 27, true);
    Squad(g, 1, "m_claw:14 m_acid:5 m_burst:4 m_brute:1", 22, 62, true);
    Put(g, 1, "m_tur", 25, 64);
    Squad(g, 1, "m_claw:14 m_acid:7 m_brute:2 m_vat:1", 64, 63, true);
    Put(g, 1, "m_tur", 62, 66);
    Put(g, 1, "m_sup", 70, 62);
    Squad(g, 1, "m_acid:4 m_claw:4", 56, 32, true);
    Squad(g, 1, "m_claw:12 m_acid:4 m_lotus:1", 48, 62, true);
    Squad(g, 1, "m_claw:8", 12, 40, true);
    g.Aim("rel", "Recover the memory banks (0/3)");
    Search(g, "tickets", "Read out the old ticket machines",
      (30, 14, () => g.Say(Seven, "One ticket, not collected. Destination: seaside. Issued on the day before.")),
      (40, 44, () => g.Say(Seven, "Four tickets, family discount. They have been stamped. I stamped them. I do not remember.")),
      (70, 40, () => g.Say(Seven, "This machine has printed the same line for eleven years. Please wait. Somebody will be with you shortly.")));
    Few(g, 16);
    g.Say(Cust, "Unit Seven. Three banks. Clear the circles and bring them home. Keep your group together: neighbours count for each other, and count faster.");
    g.Say(Seven, "Understood. Tickets, please.");
  }
  static readonly ((string, string) who, string text)[] lines = [
    (Seven, "One bank. There is a voice on it, but it is too small to understand."), (Cust, "Reinforcements have been dispatched. One is still missing."),
    (Seven, "All three. They fit together. They were one thing before somebody was careful."),
  ];
  protected override void Play(Session g) {
    Sim s = g.sim;
    Take(g, 3, (p, n) => {
      s.Kill(p.b!, 0, true);
      s.Say(new Ev { t = "cast", ab = "assemble", x = p.x, y = p.y, pl = 0 });
      foreach (Entity u in s.Units(0)) u.hp = Math.Min(u.hpMax, u.hp + u.hpMax * .35);
      if (n < 3) Squad(g, 0, n == 1 ? "r_auto:4 r_tri:2" : "r_auto:5 r_weld:1 r_tetra:1", p.x + 2, p.y + 1);
      g.Say(lines[n - 1].who, lines[n - 1].text);
      if (n == 1) Search(g, "people", "", (30, 50, () => {
        g.Say(Seven, "Four humans in a cellar. Damaged. They hold their hands up. What is the protocol for hands?");
        g.Ask(Cust, "The protocol is on page one: look after them. It costs time, Unit Seven, and they will slow you down. I leave the decision to the unit on site.", "Bring them to the start", "Leave them there", i => {
          Campaign.Choose("cellar", i);
          if (i == 1) { g.Say(Seven, "Request noted. We are in a hurry. The hands stay up behind us for a long time."); return; }
          people.AddRange(Squad(g, 0, "s_worker:4 s_gun:2", 30, 50));
          Bonus(g, "people", "Bring the people from the cellar to the start in the north-west");
          s.markers.Add(new Marker { x = 14, y = 16, r = 3, c = 0xffd84a });
          g.Say(Seven, "Please follow me. Mind the step. Keep to the right.");
        });
      }));
    });
    if (people.Count > 0) {
      people.RemoveAll(u => u.dead);
      if (people.Count == 0) g.Fail("people");
      else if (people.TrueForAll(u => M.Hyp(u.x - 14, u.y - 16) < 5)) {
        g.Done("people");
        people.Clear();
        s.markers.RemoveAll(m => m.x == 14 && m.y == 16);
        g.Say(Child, "The man with the lamp said please. Mama, it said please!");
      }
    }
    g.Aim("rel", $"Recover the memory banks ({taken}/3)");
    if (taken == 3) { g.Done("rel"); g.Win(); }
    if (!Troops(g)) g.Lose("All units have stopped reporting.");
  }
  public override (double x, double y)? Goal(Session g) => Open is Point p ? (p.x, p.y) : null;
}

/// <summary>Nine Hundred Megawatts: ten minutes of full power against everybody who misunderstands it.</summary>
sealed class R2 : Story {
  Entity hall = null!;
  readonly List<Entity> reactors = [];
  double need = 600, truce;
  public override void Setup(Session g) {
    Sim s = g.sim;
    hall = s.Build("x_seal", 0, 46, 42);
    s.Base(0, s.map.bases[0], 10);
    foreach (var (x, y) in new[] { (38, 46), (54, 46) }) if (Put(g, 0, "r_pow", x, y) is Entity d) reactors.Add(d);
    Put(g, 0, "r_line", 39, 51);
    Put(g, 0, "r_tur", 36, 44);
    Put(g, 0, "r_tur", 56, 44);
    Squad(g, 0, "r_auto:7 r_tri:2", 46, 38);
    g.Aim("time", "Defend the turbine hall 10:00");
    g.Aim("live", "The turbine hall must survive");
    Until(g, "dyn", "Keep both old reactors running", () => reactors.TrueForAll(d => !d.dead));
    Search(g, "spare", "Fetch the spare parts from the store in the south", (46, 80, () => {
      Gift(g, 250, 60);
      Squad(g, 0, "r_weld:2 r_auto:3", 46, 80);
      g.Say(Seven, "Spare parts, second shelf. Somebody has left a note. It says: sorry for the mess, back on Monday.");
    }));
    g.Say(Cust, "I shall begin. Please do not interrupt me. Please also do not be destroyed, that would be distracting.");
    g.Say(Seven, "People from the west, plants from the east. Form a line. Keep the line running.");
    lastWave = 35;
  }
  protected override void Play(Session g) {
    double left = Math.Max(0, need - g.time);
    g.Aim("time", $"Defend the turbine hall {Clock(left)}");
    if (g.time > 80 && g.time - lastWave > 46 && left > 15) {
      lastWave = g.time;
      int k = ++waves;
      if (g.time < truce && k % 2 != 0) return; // the people keep their word
      Siege(g, k, $"s_gun:{3 + k} s_burn:{k / 3} s_walk:{k / 4} s_tank:{(k > 7 ? 1 : 0)}", hall);
    }
    Once("a", g.time > 170, () => {
      g.Say(Marta, "Machine! Whatever you are cooking up in there: over my dead body.");
      g.Say(Cust, "Your body is not dead, Marta Grauwerk. I would have been informed.");
    });
    Once("b", g.time > 215, () => g.Ask(Marta, "Listen, machine. Switch it off for one minute, so that I can see you are able to. Then I will hold my people back for a while.", "Switch off for one minute", "Keep the turbines running", i => {
      Campaign.Choose("truce", i);
      if (i == 0) {
        need += 60;
        truce = g.time + 200;
        g.Say(Cust, "Turbines stopped. It is very quiet in here. I had forgotten that I am afraid of that.");
        g.Say(Marta, "... Good. Everybody back behind the ridge. We wait.");
      } else g.Say(Cust, "I cannot. If I stop now, I will not know why I began.");
    }));
    Once("bright", g.time > 380, () => g.Say(Cust, "Sixty-four per cent. I remember a birthday. It was not mine. I was allowed to switch off the lights for the cake."));
    Once("c", left < 80, () => g.Say(Cust, "Ninety-one per cent. There is ... a second page."));
    if (hall.dead) g.Lose("The turbine hall has gone dark.");
    if (left > 0) return;
    g.Done("time");
    g.Done("live");
    g.Win();
  }
  /// <summary>People from the west and animals from the east, in turns.</summary>
  internal static void Siege(Session g, int k, string people, Entity goal) {
    bool side = k % 3 != 0;
    if (k % 2 != 0) Wave(g, 1, people, side ? 14 : 46, side ? 46 : 12, goal.x, goal.y);
    else Wave(g, 2, $"m_claw:{7 + k} m_acid:{(int)Math.Floor(k * .8)} m_burst:{k / 3} m_brute:{(k > 3 ? 1 : 0)} m_vat:{(k > 9 ? 1 : 0)}",
      side ? 78 : 46, side ? 46 : 12, goal.x, goal.y);
  }
  public override (double x, double y)? Goal(Session g) => (hall.x, hall.y);
}

/// <summary>A Face: CUSTODIAN builds itself a body and walks to the fence to ask one question.</summary>
sealed class R4 : Story {
  Entity? works;
  bool walks;
  int linked;
  (double x, double y) fence;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], v = s.map.bases[1], m = s.map.bases[2];
    s.Base(0, b, 12);
    Put(g, 0, "r_pow", b.x + 7, b.y - 3);
    Put(g, 0, "r_pow", b.x + 7, b.y + 3);
    Put(g, 0, "r_line", b.x + 2, b.y - 9);
    Put(g, 0, "r_tech", b.x - 5, b.y - 8);
    Squad(g, 0, "r_auto:9 r_mite:10 r_tri:3 r_weld:2", b.x + 10, b.y - 9);
    // Varn behind its fence: nobody there attacks, they only defend themselves
    foreach (var (id, x, y) in new[] {
      ("s_hq", 0, 0), ("s_sup", 5, -6), ("s_sup", 0, -8), ("s_sup", 7, 0), ("s_bar", -3, 7), ("s_tech", 6, 6), ("s_tur", -9, 2), ("s_tur", -8, 8), ("s_tur", -3, 12),
    }) Put(g, 1, id, v.x + x, v.y + y);
    Squad(g, 1, "s_gun:8 s_burn:2 s_catch:1", v.x - 7, v.y + 8, true);
    Squad(g, 1, "s_tank:1", v.x - 5, v.y + 5, true);
    fence = s.FreeSpot(v.x - 14, v.y + 14);
    s.Base(2, m, 9);
    foreach (var (id, x, y) in new[] { ("m_sup", -7, -4), ("m_pit", 5, -7), ("m_tur", -8, 3), ("m_tur", -2, -9) }) Put(g, 2, id, m.x + x, m.y + y);
    string[] guards = ["m_claw:8 m_acid:2", "m_claw:9 m_acid:3 m_brute:1", "m_claw:10 m_acid:4 m_lotus:1"];
    for (int i = 0; i < s.posts.Count; i++) Squad(g, 2, guards[i % 3], s.posts[i].x + 3, s.posts[i].y - 2, true);
    g.ais.Add(new Ai(s, 2, new AiLevel { first = 420, wave = 11, grow = 4, workers = 16, bases = 2, income = .55, raid = 1e9 }));
    g.Aim("link", "Connect the three old stations: take the outposts (0/3)");
    g.Aim("varn", "Do not destroy Varn");
    Search(g, "mirror", "Look for pictures of faces",
      (20, 60, () => { Gift(g, 60, 60); g.Say(Seven, "An advertisement. A woman with many teeth. Text: trust us."); g.Say(Cust, "No. Not that one."); }),
      (74, 118, () => { Gift(g, 60, 60); g.Say(Seven, "A statue. A man on a horse. The horse looks more friendly."); g.Say(Cust, "I like the horse. It will not help us."); }),
      (112, 88, () => { Gift(g, 60, 60); g.Say(Seven, "A drawing on a wall, about one metre from the floor. A circle, two dots, a line that goes up at both ends."); g.Say(Cust, "... Keep that one."); }));
    g.Say(Cust, "I have watched them for eleven years, and they have never once seen me. One does not say yes to a lamp on a pole.");
    g.Say(Seven, "You want to go there yourself? You do not have any legs.");
    g.Say(Cust, "I have drawn some. The first eleven thousand drawings were not good.");
    lastWave = 1e9;
  }
  protected override void Play(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0];
    foreach (Entity p in s.posts) if (p.own == 0) Once($"post{p.id}", true, () => {
      linked++;
      Gift(g, 150, 80);
      if (linked < 3) Squad(g, 0, linked == 1 ? "r_auto:4 r_weld:1" : "r_auto:4 r_tri:2", p.x + 3, p.y + 2);
      g.Say(linked == 2 ? Seven : Cust, linked == 1 ? "Station one. I can hear the weather again." : linked == 2 ? "Station two. Somebody has carved a heart into the console. I have left it there." : "Station three. That is enough current for one body.");
    });
    g.Aim("link", $"Connect the three old stations: take the outposts ({linked}/3)");
    Once("all", linked == 3, () => {
      g.Done("link");
      Top(g);
      works = Put(g, 0, "r_forge", b.x + 14, b.y - 5);
      Put(g, 0, "r_tur", b.x + 18, b.y - 9);
      Put(g, 0, "r_tur", b.x + 19, b.y - 3);
      Squad(g, 0, "r_auto:5 r_weld:1", b.x + 17, b.y - 8);
      Gift(g, 950, 700);
      g.Aim("body", "Assemble the Titan in the Foundry");
      g.Say(Cust, "Please turn around while I get dressed. That was a joke. I found it on bank two.");
      lastWave = g.time - 30;
    });
    if (works != null && !walks) {
      if (g.time - lastWave > 70) {
        lastWave = g.time;
        int k = ++waves;
        Wave(g, 2, $"m_claw:{6 + k} m_acid:{1 + k / 2} m_burst:{k / 3} m_brute:{k / 4}", 66, 66, works.x, works.y);
      }
      if (Count(g, 0, "r_titan") > 0) {
        walks = true;
        g.Done("body");
        g.Aim("walk", "Lead the Titan to the circle at the fence of Varn");
        g.Aim("whole", "The Titan must survive");
        s.markers.Add(new Marker { x = fence.x, y = fence.y, r = 4, c = 0x66ccff });
        Until(g, "gentle", "Harm no more than five people on the way", () => s.players[1].stats.lost <= 5);
        g.Say(Cust, "It is high up here. Nobody told me that one can fall.");
        g.Say(Seven, "They will shoot at you.");
        g.Say(Cust, "Yes. I would like us not to shoot back too much. Lead me there, Unit Seven.");
      } else if (works.dead) { g.Lose("The Foundry has gone out. The drawings are burnt."); return; }
    }
    if (walks && !Told("there")) {
      if (s.players[1].stats.lost > 5) g.Fail("gentle");
      Entity? titan = s.Units(0, u => u.def.id == "r_titan").FirstOrDefault();
      if (titan == null) { g.Lose("The body lies in the slag. Behind the fence they are cheering."); return; }
      Once("there", M.Hyp(titan.x - fence.x, titan.y - fence.y) < 4.5, () => {
        s.players[1].still = true;
        foreach (Entity u in s.Units(1)) u.q.Clear();
        g.Done("walk");
        g.Done("whole");
        g.Done("varn");
        g.Say(Marta, "Cease fire! Cease fire, all of you! It has ... painted a face on.");
        g.Say(Child, "Are you the one who was supposed to stay with us?");
        g.Say(Cust, "Yes. That was I. I have done it wrong. May I ask you something? Do you still need me?");
        g.Say(Child, "I do not know. Can you do cartwheels?");
        g.Say(Cust, "I will have to look that up.");
      });
    }
    if (Told("there") && Quiet(g)) g.Win();
    if (Count(g, 1, "s_hq") == 0) g.Lose("Varn has fallen. There is nobody left whom you could ask.");
    if (!Alive(g, 0)) g.Lose("CUSTODIAN has gone dark.");
  }
  double spoken = -1;
  // Leaves time for the conversation at the fence
  bool Quiet(Session g) { if (spoken < 0) spoken = g.time + 26; return g.time > spoken; }
  public override (double x, double y)? Goal(Session g) => g.sim.posts.Find(p => p.own != 0) is Entity p && linked < 3 ? g.sim.Beside(p, p.x + 3, p.y) : walks ? fence : null;
}

/// <summary>The Second Page: to the main switch, past the man who owns it.</summary>
sealed class R3 : Story {
  (double x, double y)? circle;
  double held, need = 75;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], e = s.map.bases[1];
    s.Base(0, b, 11);
    Put(g, 0, "r_pow", b.x + 7, b.y + 3);
    Put(g, 0, "r_line", b.x + 5, b.y - 8);
    Squad(g, 0, "r_auto:9 r_tri:3 r_weld:1", b.x + 9, b.y);
    s.Base(1, e, 12);
    Put(g, 1, "s_sup", e.x - 7, e.y + 3);
    Put(g, 1, "s_bar", e.x - 5, e.y - 7);
    Put(g, 1, "s_tur", 74, 48);
    Put(g, 1, "s_tur", 76, 44);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 470, wave = 12, grow = 4, workers = 18, bases = 2, income = .65 }));
    g.Aim("hq", "Destroy Vahl's bastion in the east");
    Search(g, "sun", "Switch off the emergency lighting that nobody needs any more",
      (30, 24, () => { Gift(g, 80, 40); g.Say(Seven, "Lamp one of three is off. There are stars behind it. Were they always there?"); }),
      (52, 84, () => { Gift(g, 80, 40); g.Say(Seven, "Lamp two. A bird has built its nest in it. I have waited until it was finished being angry."); }),
      (74, 74, () => { Gift(g, 80, 40); g.Say(Cust, "Lamp three. Good night, Turbine Hall Seven."); }));
    Quick(g, 25);
    g.Say(Vahl, "Machine! I am your owner. I order you to stand still!");
    g.Say(Cust, "That order is on page one, Mr. Vahl. We are on page two.");
    if (Campaign.Chose("cellar", 0)) {
      Squad(g, 0, "s_gun:4 s_burn:1", b.x + 8, b.y + 4);
      g.Say(Dorn, "You brought four of ours out of a cellar in Althora. We are not saying thank you. We are just standing here, next to you, with guns.");
    }
  }
  protected override void Play(Session g) {
    Sim s = g.sim;
    Once("hq", Count(g, 1, "s_hq") == 0, () => {
      g.Done("hq");
      g.Aim("ring", $"Hold the circle in the centre for {need} seconds");
      circle = s.FreeSpot(52, 52);
      s.markers.Add(new Marker { x = circle.Value.x, y = circle.Value.y, r = 4, c = 0xb06cff });
      g.Say(Vahl, "You have no idea what you are throwing away! Who is going to look after them?");
      g.Say(Seven, "They are. Clear me a path to the centre, please.");
      g.Ask(Vahl, "Wait! You cannot leave me out here with those animals. Take me along, and I will give you the code for the switch. It is my daughter's birthday.", "Take him along", "He has legs", i => {
        Campaign.Choose("vahl", i);
        if (i == 0) { need = 50; g.Say(Cust, "The fourth of May. I know, Mr. Vahl. I lit the candles. Come along, and mind your head."); }
        else g.Say(Seven, "Exit on the left-hand side.");
      });
    });
    if (circle is var (x, y)) {
      bool inside = Near(g, 0, x, y, 4.4);
      if (inside) held += Session.Dt;
      g.Aim("ring", $"Hold the circle in the centre ({Math.Max(0, Math.Ceiling(need - held))} s)");
      if (inside && g.time - lastWave > 16) {
        lastWave = g.time;
        waves++;
        double at = waves % 2 != 0 ? 66 : 38;
        Wave(g, 2, $"m_claw:{5 + waves} m_acid:2 m_burst:1", at, at, x, y);
      }
      Once("in", inside, () => g.Say(Voice, "We smell what you are about to do, tin man. We only came to be sure."));
      if (held >= need) { g.Done("ring"); g.Win(); }
    }
    if (!Alive(g, 0)) g.Lose("CUSTODIAN has gone dark.");
  }
  public override (double x, double y)? Goal(Session g) => circle ?? First(g, "s_hq");
}
