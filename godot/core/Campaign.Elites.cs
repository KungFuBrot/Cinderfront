using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>The Return: three lamps for forty ships.</summary>
sealed class E1 : Story {
  public override void Setup(Session g) {
    Sim s = g.sim;
    foreach (Entity u in Squad(g, 0, "e_guard:6 e_rail:2 e_aegis:1 e_tank:1", 13, 15, ang: .8))
      s.Say(new Ev { t = "land", id = u.id, x = u.x, y = u.y, pl = 0, def = u.def.id });
    foreach (var (x, y) in new[] { (44, 25), (20, 66), (67, 67) }) { var (X, Y) = s.FreeSpot(x, y); pts.Add(new() { x = X, y = Y }); }
    Mark(g, 2.6, 0x66ccff);
    Squad(g, 1, "r_mite:10", 28, 32, true);
    Squad(g, 1, "r_mite:8 r_auto:4", 45, 29, true);
    Squad(g, 1, "r_auto:5 r_mite:10 r_thresh:1", 22, 62, true);
    Put(g, 1, "r_tur", 26, 64);
    Squad(g, 1, "r_auto:7 r_mite:10 r_tri:2 r_weld:1", 64, 63, true);
    Put(g, 1, "r_tur", 62, 66);
    Squad(g, 1, "r_auto:5", 58, 36, true);
    Squad(g, 1, "r_mite:12 r_auto:2", 48, 62, true);
    g.Aim("pts", "Switch on the landing beacons (0/3)");
    Search(g, "names", "Read what is written on the old waiting halls",
      (30, 12, () => g.Say(Oro, "There are lines on this wall, Admiral. One for each day. They stop at four hundred and six.")),
      (12, 44, () => g.Say(Oro, "Hall two. Suitcases, in a row, packed. One of them has a teddy bear tied to the handle.")),
      (70, 28, () => { g.Say(Oro, "Hall three. It says: we were on time."); g.Say(Celeste, "That is enough, Lieutenant. Go on."); }));
    Few(g, 6);
    g.Say(Celeste, "Forty ships are waiting for three lamps. Clear the circles and switch them on.");
    g.Say(Oro, "Whoever gets hurt: recall. You are up here in two seconds and down again as good as new, Commander. We do not leave anybody behind. Not again.");
  }
  static readonly ((string, string) who, string text)[] lines = [
    (Oro, "First light is on. Second wave is coming down, watch your heads."), (Cust, "Celeste Vahl. Your parking permit expired four thousand and eighteen days ago."),
    (Oro, "All three are on. It is ... rather beautiful from up here."),
  ];
  protected override void Play(Session g) {
    Sim s = g.sim;
    Take(g, 3, (p, n) => {
      if (n < 3) foreach (var (id, k) in n == 1 ? new[] { ("e_guard", 3), ("e_rail", 1) } : [("e_guard", 3), ("e_tank", 1), ("e_frig", 1)])
        for (int i = 0; i < k; i++) s.SendPod(id, 0, p.x + M.Cos(i * 2 + n) * 2.5, p.y + M.Sin(i * 2 + n) * 2.5);
      g.Say(lines[n - 1].who, lines[n - 1].text);
    });
    g.Aim("pts", $"Switch on the landing beacons ({taken}/3)");
    if (taken == 3) { g.Done("pts"); g.Win(); }
    if (!Troops(g) && s.drops.Count == 0 && s.orbit.Count == 0) g.Lose("The landing party does not answer.");
  }
  public override (double x, double y)? Goal(Session g) => Open is Point p ? (p.x, p.y) : null;
}

/// <summary>Nine Thousand Sleepers: protect the colony ship, and answer a question about the second one.</summary>
sealed class E2 : Story {
  Entity ark = null!;
  readonly List<Entity> masts = [];
  double truce;
  public override void Setup(Session g) {
    Sim s = g.sim;
    ark = s.Build("x_ark", 0, 46, 42);
    s.Base(0, s.map.bases[0], 10);
    foreach (var (x, y) in new[] { (38, 46), (54, 46) }) if (Put(g, 0, "e_sup", x, y) is Entity d) masts.Add(d);
    Put(g, 0, "e_bar", 40, 51);
    Put(g, 0, "e_tur", 36, 43);
    Put(g, 0, "e_tur", 56, 43);
    Squad(g, 0, "e_guard:5 e_aegis:1", 46, 37);
    g.Aim("time", "Protect the \"New Dawn\" 10:00");
    g.Aim("live", "The colony ship must survive");
    Until(g, "domes", "Keep both sunwind masts whole", () => masts.TrueForAll(d => !d.dead));
    Search(g, "pod", "Recover the lost sleeping pod in the south", (46, 80, () => {
      Gift(g, 200, 150);
      g.Say(Oro, "Pod four-four-one, seal intact. It is a boy. He is snoring, Admiral.");
      g.Say(Celeste, "Then carry him quietly.");
    }));
    g.Say(Celeste, "People from the west, animals from the east. The fleet will fire its lance for you. Use it before they reach the ramps.");
    g.Say(Marta, "Vahl? Is that you up there? Eleven years, and you land on top of our potatoes?");
    lastWave = 35;
  }
  protected override void Play(Session g) {
    double left = Math.Max(0, 600 - g.time);
    g.Aim("time", $"Protect the \"New Dawn\" {Clock(left)}");
    if (g.time > 80 && g.time - lastWave > 46 && left > 15) {
      lastWave = g.time;
      int k = ++waves;
      if (g.time < truce && k % 2 != 0) return;
      R2.Siege(g, k, $"s_gun:{3 + k} s_burn:{k / 3} s_walk:{k / 4} s_beast:{(k > 6 ? 1 : 0)}", ark);
    }
    Once("a", g.time > 190, () => g.Ask(Marta, "My sister had a ticket for the second ship. She waited in that hall for four hundred and six days. Tell me something, Celeste: was there a second ship?",
      "No. There never was one", "Say nothing", i => {
        Campaign.Choose("truth", i);
        if (i == 0) {
          truce = g.time + 190;
          g.Say(Celeste, "No. There was never a second ship. I signed the tickets so that you would let the first forty go.");
          g.Say(Marta, "... Thank you. Everybody back. I need to sit down for a while.");
        } else {
          g.Say(Celeste, "... Keep firing.");
          g.Say(Marta, "That is an answer, too.");
        }
      }));
    Once("half", g.time > 350, () => g.Say(Oro, "Five thousand awake. They are asking whether the noise outside is thunder. I said yes."));
    Once("c", g.time > 520, () => g.Say(Oro, "Eight thousand awake. They ask where they are. What do I tell them?"));
    if (ark.dead) g.Lose("The \"New Dawn\" is burning.");
    if (left > 0) return;
    g.Done("time");
    g.Done("live");
    g.Win();
  }
  public override (double x, double y)? Goal(Session g) => (ark.x, ark.y);
}

/// <summary>Nine Hundred Beds: the machine aims an old bomb at the fleet. Raise the flagship and silence the silo.</summary>
sealed class E4 : Story {
  Entity? silo, dock;
  bool raised;
  int shots;
  double next = 330;
  const double Pause = 240;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], e = s.map.bases[1];
    s.Base(0, b, 12);
    Put(g, 0, "e_sup", b.x + 7, b.y + 3);
    Put(g, 0, "e_sup", b.x + 7, b.y - 3);
    Put(g, 0, "e_sup", b.x + 11, b.y);
    Put(g, 0, "e_bar", b.x + 3, b.y - 9);
    Put(g, 0, "e_tech", b.x - 4, b.y - 8);
    Squad(g, 0, "e_guard:6 e_rail:2 e_aegis:1 e_tank:1", b.x + 10, b.y - 8);
    s.Base(1, e, 11);
    foreach (var (id, x, y) in new[] { ("r_pow", 6, 5), ("r_pow", 6, -5), ("r_line", -7, -5), ("r_line", 0, 9), ("r_tur", -11, 3), ("r_tur", -6, 11), ("r_tur", -11, -3) }) Put(g, 1, id, e.x + x, e.y + y);
    silo = Put(g, 1, "r_silo", e.x + 3, e.y - 9);
    Squad(g, 1, "r_auto:7 r_tri:2 r_weld:1", e.x - 9, e.y + 8, true);
    string[] guards = ["r_auto:4 r_mite:8", "r_auto:5 r_tri:1", "r_auto:4 r_thresh:1 r_mite:6"];
    for (int i = 0; i < s.posts.Count; i++) Squad(g, 1, guards[i % 3], s.posts[i].x + 3, s.posts[i].y - 2, true);
    var (dx, dy) = s.FreeSpot(56, 74);
    pts = [new() { x = dx, y = dy }];
    Mark(g, 3.4, 0x66ccff);
    Squad(g, 1, "r_auto:7 r_tri:2 r_mite:8", dx, dy, true);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 420, wave = 10, grow = 4, workers = 16, bases = 1, income = .5, raid = 1e9 }));
    g.Aim("yard", "Clear the old shipyard in the middle");
    Search(g, "beds", "Recover the ship's papers of the first flight",
      (24, 60, () => { Gift(g, 80, 60); g.Say(Oro, "The passenger list. Nine hundred names, and a remark behind each: paid."); }),
      (88, 112, () => { Gift(g, 80, 60); g.Say(Oro, "The menu of the farewell dinner. Five courses. The band was called The Last Orders."); }),
      (108, 78, () => { Gift(g, 80, 60); g.Say(Oro, "A letter to you, Admiral. From your brother Osric. It was never opened."); g.Say(Celeste, "Then we will leave it like that."); }));
    if (Campaign.Chose("truth", 0)) {
      Squad(g, 0, "s_gun:7 s_tank:1 s_catch:1", b.x + 9, b.y + 9);
      g.Say(Marta, "I have eight people and a tank for you. Not because I like you. That silo is pointing at my potatoes as well.");
    }
    g.Say(Oro, "Admiral, the machine has opened a hatch behind the ridge. The plans call it Sunfall.");
    g.Say(Celeste, "I know what it is called. My brother drew it. Every four minutes, until nothing is left that casts a shadow. Get everybody away from the mark when it comes.");
  }
  protected override void Play(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0];
    if (silo is { dead: false }) {
      g.Aim("silo", $"Destroy the Sunfall Silo, next warhead in {Clock(Math.Max(0, next - g.time))}");
      if (g.time >= next) {
        next = g.time + Pause;
        shots++;
        // it aims at soldiers in the field, never at the landing field itself
        List<Entity> field = s.Units(0, u => !u.def.worker && M.Hyp(u.x - b.x, u.y - b.y) > 24 && M.Hyp(u.x - silo.x, u.y - silo.y) > 22);
        var (x, y) = field.Count > 0 ? (field[field.Count / 2].x, field[field.Count / 2].y) : (56.0, 74.0);
        s.players[1].res[1] += Data.Abilities["sunfall"].en;
        s.players[1].res[0] += Data.Abilities["sunfall"].ore;
        s.Cast(silo, "sunfall", x, y);
        if (shots == 1) g.Say(Cust, "I found this in a drawer marked never. I asked what the word means. Nobody was left to answer.");
        if (shots == 3) { g.Fail("early"); g.Say(Celeste, "Three. How many has he built of them?"); }
      }
    }
    Take(g, 3.6, (p, n) => {
      g.Done("yard");
      Top(g);
      dock = Put(g, 0, "e_dock", b.x + 14, b.y - 6);
      Put(g, 0, "e_tur", b.x + 18, b.y - 10);
      Put(g, 0, "e_tur", b.x + 19, b.y - 3);
      Squad(g, 0, "e_guard:4 e_aegis:1", b.x + 17, b.y - 9);
      Gift(g, 950, 700);
      g.Aim("ship", "Raise the Battle Cruiser in the Orbital Dock");
      Bonus(g, "early", "Silence the silo before the third warhead");
      g.Say(Oro, "The keel is still in there, Admiral. She has waited for you.");
      g.Say(Celeste, "She carried nine hundred people away from here, and every one of them slept under that hull. Now she will earn it.");
      lastWave = g.time;
    });
    if (dock != null && !raised) {
      if (g.time - lastWave > 70) {
        lastWave = g.time;
        int k = ++waves;
        Wave(g, 1, $"r_auto:{3 + k} r_mite:6 r_tri:{k / 3}", 70, 60, dock.x, dock.y);
      }
      if (Count(g, 0, "e_dread") > 0) {
        raised = true;
        g.Done("ship");
        g.Aim("core", "Destroy the Central Core");
        Until(g, "flag", "The Battle Cruiser stays in the air", () => Count(g, 0, "e_dread") > 0);
        g.Say(Celeste, "This is the flagship. All batteries. For once we are not here to pick anybody up.");
      } else if (dock.dead) { g.Lose("The dock has fallen out of the sky, and the keel with it."); return; }
    }
    Once("silo", silo is { dead: true }, () => {
      g.Aim("silo", "Destroy the Sunfall Silo");
      g.Done("silo");
      if (shots < 3) { Bonus(g, "early", "Silence the silo before the third warhead"); g.Done("early"); }
      g.Say(Cust, "The drawer is closed. I am ... relieved. Is that the word?");
    });
    if (raised && Told("silo") && Count(g, 1, "r_hq") == 0) { g.Done("core"); g.Win(); }
    if (!Alive(g, 0)) g.Lose("The fleet has lost its landing field.");
  }
  public override (double x, double y)? Goal(Session g) => Open is Point p ? (p.x, p.y) : !raised ? null : silo is { dead: false } ? (silo.x, silo.y) : First(g, "r_hq");
}

/// <summary>The Third Page: close enough to the machine to read it its contract.</summary>
sealed class E3 : Story {
  double calm = 1e9;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], e = s.map.bases[1], e2 = s.map.bases[3];
    s.Base(0, b, 11);
    Put(g, 0, "e_sup", b.x + 7, b.y + 3);
    Put(g, 0, "e_bar", b.x + 5, b.y - 7);
    Squad(g, 0, "e_guard:5 e_rail:2 e_tank:1", b.x + 9, b.y);
    s.Base(1, e, 12);
    Put(g, 1, "r_hq", e2.x, e2.y);
    Put(g, 1, "r_pow", e.x - 7, e.y + 3);
    Put(g, 1, "r_pow", e2.x + 5, e2.y - 5);
    Put(g, 1, "r_line", e.x - 5, e.y - 8);
    Put(g, 1, "r_tur", 74, 48);
    Put(g, 1, "r_tur", e2.x - 6, e2.y);
    Squad(g, 1, "r_mite:12 r_auto:5 r_tri:1", e2.x - 6, e2.y + 5, true);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 440, wave = 12, grow = 4, workers = 16, bases = 2, income = .6 }));
    g.Aim("hq", "Destroy both Central Cores");
    Search(g, "rooms", "Visit the rooms of the house of Vahl",
      (30, 26, () => { Gift(g, 80, 60); g.Say(Celeste, "The dining room. We sat at opposite ends. One needed a telephone."); }),
      (52, 52, () => { Gift(g, 80, 60); g.Say(Celeste, "The nursery. The lamp still turns. It has thrown stars on that ceiling for eleven years, for nobody."); }),
      (52, 88, () => { Gift(g, 80, 60); g.Say(Celeste, "My room. The bed is made. There is a glass of water. It is ... fresh."); }));
    Quick(g, 25);
    g.Say(Celeste, "It thinks with two heads. Without them the swarm is only scrap that falls over its own feet.");
    g.Say(Cust, "Hello, Celeste. You look tired. I have kept your room exactly as it was.");
  }
  protected override void Play(Session g) {
    Sim s = g.sim;
    int n = Count(g, 1, "r_hq");
    g.Aim("hq", n > 0 ? $"Destroy both Central Cores ({n} left)" : "Destroy both Central Cores");
    Once("one", n < 2 && g.time > 5, () => {
      g.Say(Cust, "You have closed one of my eyes. It does not hurt. You made sure of that, remember? You said it would be ... kinder.");
      g.Ask(Cust, "You have page three with you, Celeste. I have always known that there is one. Would you read it to me, before you do the rest?", "Read it to the machine", "Say nothing and fire", i => {
        Campaign.Choose("page", i);
        if (i == 0) {
          s.players[1].still = true;
          calm = g.time + 75;
          g.Say(Celeste, "Page three. In the event of a dispute, the apparatus belongs to the family Vahl, and will obey the oldest living member.");
          g.Say(Cust, "Thank you. I had hoped that it would be something about the children.");
        } else g.Say(Celeste, "All batteries. Continue.");
      });
    });
    Once("again", g.time > calm, () => {
      s.players[1].still = false;
      g.Say(Cust, "I have thought about page three for seventy-five seconds. I would rather be broken than owned. Please excuse the noise.");
    });
    if (n == 0) { g.Done("hq"); g.Win(); }
    if (!Alive(g, 0)) g.Lose("The fleet has lost its landing field.");
  }
  public override (double x, double y)? Goal(Session g) => First(g, "r_hq");
}
