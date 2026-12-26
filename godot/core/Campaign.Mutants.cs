using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>Awakening: up out of the mine, and wake whoever sleeps on the way.</summary>
sealed class M1 : Story {
  public override void Setup(Session g) {
    Sim s = g.sim;
    Squad(g, 0, "m_spore:1 m_brute:1 m_claw:12 m_acid:4", 14, 65, ang: -.8);
    pts = [
      new() { x = 30, y = 62, add = "m_claw:10 m_acid:4" }, new() { x = 40, y = 40, add = "m_acid:6 m_burst:6 m_brute:2" },
      new() { x = 62, y = 44, add = "m_vat:2 m_brute:1 m_claw:10" },
    ];
    foreach (Point p in pts) (p.x, p.y) = s.FreeSpot(p.x, p.y);
    Mark(g, 2.4, 0xa8ff3a);
    Squad(g, 1, "r_auto:3", 29, 60, true);
    Squad(g, 1, "r_auto:3", 33, 52, true);
    Squad(g, 1, "r_auto:4 r_thresh:1", 41, 38, true);
    Put(g, 1, "r_tur", 38, 43);
    Squad(g, 1, "r_auto:4", 52, 33, true);
    Squad(g, 1, "r_auto:5 r_tri:1 r_thresh:1", 60, 47, true);
    Put(g, 1, "r_hq", 67, 13);
    Put(g, 1, "r_line", 60, 14);
    Put(g, 1, "r_pow", 66, 20);
    Put(g, 1, "r_tur", 60, 22);
    Squad(g, 1, "r_auto:7 r_thresh:1 r_tri:2 r_weld:1", 62, 20, true);
    g.Aim("pts", "Wake the sleepers (0/3)");
    g.Aim("camp", "Destroy the Central Core");
    Search(g, "old", "Find the oldest of the sleepers in the north-west", (20, 28, () => {
      Squad(g, 0, "m_shell:2 m_veil:1", 20, 28);
      g.Say(Many, "This one slept before there was a mine. It does not know what a machine is. It wants to find out how they break.");
    }));
    Bonus(g, "fat", "Let four of you grow by eating the dead");
    g.Say(Voice, "I was ... someone. A number. Four-zero-seven. They never dug for us.");
    g.Say(Many, "More are sleeping here. Drive off the tin guards and step into the circle. Eat what falls, it makes you large.");
  }
  static readonly ((string, string) who, string text)[] lines = [
    (Many, "We smell you, brother."), (Many, "More mouths. More hands."), (Voice, "All are awake. Up now, toward the light, toward the noise."),
  ];
  protected override void Play(Session g) {
    Take(g, 2.8, (p, n) => {
      Squad(g, 0, p.add, p.x, p.y);
      g.sim.Say(new Ev { t = "cast", ab = "brood", x = p.x, y = p.y, pl = 0 });
      g.Say(lines[n - 1].who, lines[n - 1].text);
    });
    if (g.sim.Units(0, u => u.stage > 0).Count >= 4) g.Done("fat");
    Once("lamp", Near(g, 0, 52, 33, 9), () => g.Say(Voice, "That lamp up there. I used to look at it at the end of every shift. It means that somebody is waiting for you."));
    if (!Told("all")) g.Aim("pts", $"Wake the sleepers ({taken}/3)");
    Once("all", taken == 3, () => g.Done("pts"));
    if (Count(g, 1, "r_hq") == 0) { g.Done("camp"); g.Win(); }
    if (!Troops(g)) g.Lose("Nothing is left that breathes.");
  }
  public override (double x, double y)? Goal(Session g) => Open is Point p ? (p.x, p.y) : (66, 14);
}

/// <summary>Seed in the Rust: carry the overgrowth to three springs, and decide who may drink from the river.</summary>
sealed class M2 : Story {
  double held;
  Entity? pump;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], e = s.map.bases[1];
    s.Base(0, b, 9);
    Put(g, 0, "m_sup", b.x + 7, b.y + 3);
    Put(g, 0, "m_pit", b.x - 4, b.y + 7);
    Squad(g, 0, "m_claw:14 m_acid:5", b.x + 7, b.y + 6);
    // two old roots show the way
    Put(g, 0, "m_sup", 36, 36);
    Put(g, 0, "m_sup", 24, 40);
    s.Base(1, e, 10);
    Put(g, 1, "r_pow", e.x - 6, e.y + 4);
    Put(g, 1, "r_line", e.x - 7, e.y - 5);
    Put(g, 1, "r_tur", 72, 75);
    pump = Put(g, 1, "r_pow", 78, 22);
    Squad(g, 1, "r_auto:4 r_mite:6", 75, 25, true);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 500, wave = 9, grow = 4, workers = 14, bases = 1, income = .5 }));
    foreach (var (x, y) in new[] { (22, 52), (50, 50), (80, 48) }) { var (X, Y) = s.FreeSpot(x, y); pts.Add(new() { x = X, y = Y }); }
    Mark(g, 3.5, 0xffa040);
    Squad(g, 1, "r_auto:3", 50, 50, true);
    Squad(g, 1, "r_auto:3 r_thresh:1", 80, 48, true);
    g.Aim("pts", "Let all three springs be overgrown (0/3)");
    g.Aim("hold", "Hold all three springs for 60 seconds");
    Bonus(g, "pump", "Break the pump station in the north-east");
    Bonus(g, "land", "Cover 1500 fields with green");
    g.Say(Voice, "There. There. And there. You can hear the water under the slag.");
    g.Say(Many, "Plant spires. Each spire carries the green to the next. And let nothing with a burner come near them.");
  }
  protected override void Play(Session g) {
    Sim s = g.sim;
    int n = 0;
    for (int i = 0; i < pts.Count; i++) {
      Point p = pts[i];
      p.ok = s.creep[s.Ci(p.x, p.y)] != 0;
      s.markers[i].c = p.ok ? 0xa8ff3a : 0xffa040;
      if (p.ok) n++;
    }
    held = n == 3 ? held + Session.Dt : 0;
    g.Aim("pts", $"Let all three springs be overgrown ({n}/3)");
    g.Aim("hold", n == 3 ? $"Hold the springs for {Math.Ceiling(60 - held)} s" : "Hold all three springs for 60 seconds");
    if (s.players[0].land >= 1500) g.Done("land");
    Once("pump", pump is { dead: true }, () => { g.Done("pump"); Gift(g, 200, 50); g.Say(Many, "The iron lung has stopped. Now the river can breathe in."); });
    Once("a", n == 1, () => g.Say(Many, "The first one is running again."));
    Once("two", n >= 2, () => g.Ask(Many, "The people behind the fence drink from this river too. We could give them what the mine gave us. They would become like us, or they would become quiet.",
      "Let them drink clean water", "Give it to them", i => {
        Campaign.Choose("river", i);
        if (i == 0) g.Say(Voice, "No. I know what it tastes like. Leave them their river.");
        else g.Say(Voice, "They let us drink it for eleven years. Now it is their turn.");
      }));
    Once("b", n == 3, () => g.Say(Voice, "All three! Hold them until the ground drinks its fill!"));
    if (held >= 60) {
      g.Done("pts");
      g.Done("hold");
      g.Win();
    }
    if (!Alive(g, 0)) g.Lose("Nothing is left that breathes.");
  }
  public override (double x, double y)? Goal(Session g) => Open is Point p ? (p.x, p.y) : null;
}

/// <summary>What Sleeps Below: open three flooded shafts for something very old, let it surface, and decide how much it may have.</summary>
sealed class M4 : Story {
  Entity? pool;
  bool awake, mercy;
  int opened;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], p = s.map.bases[1], r = s.map.bases[2];
    s.Base(0, b, 11);
    Put(g, 0, "m_sup", b.x + 7, b.y + 4);
    Put(g, 0, "m_sup", b.x - 7, b.y + 3);
    Put(g, 0, "m_sup", b.x + 1, b.y - 8);
    Put(g, 0, "m_pit", b.x - 3, b.y + 8);
    Put(g, 0, "m_aci", b.x + 8, b.y - 4);
    Squad(g, 0, "m_claw:14 m_acid:5 m_brute:1 m_spore:1", b.x + 9, b.y + 9);
    s.Base(1, p, 10);
    Put(g, 1, "s_sup", p.x + 5, p.y - 6);
    Put(g, 1, "s_bar", p.x - 6, p.y + 6);
    Put(g, 1, "s_tur", p.x - 10, p.y + 5);
    Put(g, 1, "s_tur", p.x - 5, p.y + 10);
    s.Base(2, r, 10);
    Put(g, 2, "r_pow", r.x + 6, r.y - 4);
    Put(g, 2, "r_line", r.x - 6, r.y - 6);
    Put(g, 2, "r_tur", r.x - 10, r.y - 5);
    Put(g, 2, "r_tur", r.x - 4, r.y - 10);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 440, wave = 9, grow = 4, workers = 14, bases = 1, income = .5 }));
    g.ais.Add(new Ai(s, 2, new AiLevel { first = 520, wave = 9, grow = 4, workers = 14, bases = 1, income = .5 }));
    foreach (var (x, y) in new[] { (50, 26), (26, 52), (58, 60) }) { var (X, Y) = s.FreeSpot(x, y); pts.Add(new() { x = X, y = Y }); }
    Mark(g, 3, 0xb06cff);
    Squad(g, 1, "s_gun:4 s_burn:1", 50, 29, true);
    Squad(g, 2, "r_auto:4 r_mite:5", 29, 54, true);
    Squad(g, 2, "r_auto:4 r_tri:1", 60, 62, true);
    g.Aim("pts", "Let the green reach the three flooded shafts (0/3)");
    Bonus(g, "fat", "Let six of you grow by eating the dead");
    Search(g, "lamps", "Find the lamps of the shift that did not come back",
      (40, 14, () => { Gift(g, 60, 40); g.Say(Voice, "Lamp two-one-eight. That was Karel. He could whistle through his ears."); }),
      (14, 74, () => { Gift(g, 60, 40); g.Say(Voice, "Three-zero-zero. She always gave me half her bread. I do not remember her name. I remember the bread."); }),
      (80, 80, () => { Gift(g, 60, 40); g.Say(Voice, "Four-zero-seven. That one is mine."); }));
    g.Say(Voice, "Do you hear that? Under the shafts, under the water. Something is counting.");
    g.Say(Many, "It was there before the mine. It listened to the hammers for eleven years. It knows every name that was ever called down there. Open the shafts for it.");
  }
  protected override void Play(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0];
    if (pool == null) {
      for (int i = 0; i < pts.Count; i++) {
        Point p = pts[i];
        if (p.ok || s.creep[s.Ci(p.x, p.y)] == 0) continue;
        p.ok = true;
        s.markers[i].c = 0xa8ff3a;
        opened++;
        Gift(g, 120, 60);
        if (opened == 1) g.Say(Deep, "Jonas. Rehm. Level seven. You hum when you are afraid.");
        else if (opened == 2) g.Say(Deep, "Two. I have counted your steps. There were nine million. Not one of them was for you.");
      }
      g.Aim("pts", $"Let the green reach the three flooded shafts ({opened}/3)");
      if (opened == 3) {
        g.Done("pts");
        s.markers.RemoveAll(m => m.r == 3);
        Top(g);
        pool = Put(g, 0, "m_womb", b.x + 13, b.y + 13);
        Gift(g, 900, 650);
        g.Aim("rise", "Let it surface in the Black Pool");
        g.Say(Deep, "Three. The door is wide enough. Make the water still. I am coming up.");
        g.Say(Voice, "Brothers, nobody goes near that pool. And nobody else may get near it either!");
        lastWave = g.time - 10;
      }
    } else if (!awake) {
      if (g.time - lastWave > 60) {
        lastWave = g.time;
        int k = ++waves;
        if (k % 2 != 0) Wave(g, 1, $"s_gun:{4 + k} s_burn:{k / 2}", 74, 34, pool.x, pool.y);
        else Wave(g, 2, $"r_auto:{4 + k} r_mite:8 r_tri:{k / 3}", 60, 72, pool.x, pool.y);
      }
      if (Count(g, 0, "m_deep") > 0) {
        awake = true;
        Entity old = s.Units(0, u => u.def.id == "m_deep")[0]; // the first of them, and by far the largest
        (old.scale, old.r, old.hpMax, old.might) = (1.9, old.r * 1.7, old.hpMax * 4.5, 2.2);
        old.hp = old.hpMax;
        g.Done("rise");
        g.Aim("r", "Destroy the Central Core of the Robots");
        g.Aim("p", "Destroy the Last Bastion of the Survivors");
        Until(g, "deep", "The Deep One stays with you", () => Count(g, 0, "m_deep") > 0);
        g.Say(Deep, "So this is the sky. I had imagined it lower.");
        g.Ask(Deep, "I can hear them all from here. The small warm ones behind their fence, and the one cold voice in the machines. I can make every one of them lie down. Shall I take them all, Jonas?",
          "Only the machine", "All of them", i => {
            Campaign.Choose("minds", i);
            if (i == 0) {
              mercy = true;
              g.Done("p");
              s.players[1].still = true;
              g.Say(Deep, "Then I will only sing the others to sleep. They will wake up with a headache, and with a dream about water.");
              g.Say(Voice, "Good. Leave them. They would only have asked for bread.");
            } else {
              g.Say(Deep, "Good. It has been so quiet down there.");
              g.Say(Many, "Jonas? You are humming again.");
            }
          });
      } else if (pool.dead) { g.Lose("The pool has run dry. Nobody will come up there any more."); return; }
    } else {
      Once("r", Count(g, 2, "r_hq") == 0, () => { g.Done("r"); g.Say(Cust, "Something is reading over my shoulder. It turns the pages with ... with ..."); });
      if (!mercy && Count(g, 1, "s_hq") == 0) g.Done("p");
      if (Count(g, 2, "r_hq") == 0 && (mercy || Count(g, 1, "s_hq") == 0) && g.question == null) g.Win();
    }
    if (s.Units(0, u => u.stage > 0).Count >= 6) g.Done("fat");
    if (!Alive(g, 0)) g.Lose("Nothing is left that breathes.");
  }
  public override (double x, double y)? Goal(Session g) => pool == null ? Open is Point p ? (p.x, p.y) : null : !awake ? null : First(g, mercy ? ["r_hq"] : ["r_hq", "s_hq"]);
}

/// <summary>What You Took: the last forest against the people and their machine.</summary>
sealed class M3 : Story {
  int huts;
  HashSet<int> standing = [];
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], k = s.map.bases[1], o = s.map.bases[2];
    bool spared = Campaign.Chose("river", 0), poisoned = Campaign.Chose("river", 1);
    s.Base(0, b, 12);
    Put(g, 0, "m_sup", b.x + 7, b.y - 4);
    Put(g, 0, "m_pit", b.x - 7, b.y - 5);
    Squad(g, 0, "m_claw:12 m_acid:5 m_brute:1", b.x, b.y - 9);
    s.Base(1, k, 9);
    Put(g, 1, "s_sup", k.x + 7, k.y - 2);
    Put(g, 1, "s_tur", 27, 28);
    s.Base(2, o, 9);
    Put(g, 2, "r_pow", o.x - 7, o.y + 1);
    Put(g, 2, "r_tur", o.x - 7, o.y + 4);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = spared ? 560 : 420, wave = 12, grow = 5, workers = 18, bases = 1, income = spared ? .5 : poisoned ? .85 : .7 }));
    g.ais.Add(new Ai(s, 2, new AiLevel { first = 560, wave = 12, grow = 5, workers = 18, bases = 1, income = .7 }));
    g.Aim("k", "Destroy the Last Bastion of the Survivors");
    g.Aim("o", "Destroy the Central Core of the Robots");
    Until(g, "huts", "Leave the huts of the people standing", () => huts < 2);
    Search(g, "home", "Find the house with the blue door", (34, 44, () => {
      g.Say(Voice, "A blue door. I painted it. There is a hook for a lamp, and the hook is empty.");
      g.Say(Many, "Do you want us to tear it down?");
      g.Say(Voice, "No. Grow around it.");
      Gift(g, 250, 100);
    }));
    g.Say(Cust, "Attention. Unregistered organisms in the park area. Please leave the lawn.");
    g.Say(Voice, "It was never your lawn.");
    if (spared) g.Say(Marta, "Hold on. The water in the wells is clean again. Somebody has done that. Think about it before you shoot.");
    if (poisoned) g.Say(Marta, "Forty people are sick from the river. No more talking. Fire at everything that is green!");
  }
  protected override void Play(Session g) {
    HashSet<int> now = [.. g.sim.Builds(1, b => b.def.id == "s_sup").Select(b => b.id)];
    huts += standing.Count(i => !now.Contains(i));
    standing = now;
    if (huts >= 2) g.Fail("huts");
    Once("k", Count(g, 1, "s_hq") == 0, () => {
      g.Done("k");
      g.Say(Marta, "Jonas? Jonas Rehm, level seven? ... Dear God. We counted you among the dead.");
    });
    Once("o", Count(g, 2, "r_hq") == 0, () => { g.Done("o"); g.Say(Many, "The humming has stopped. Now you can hear the birds."); });
    if (Told("k") && Told("o")) g.Win();
    if (!Alive(g, 0)) g.Lose("Nothing is left that breathes.");
  }
  public override (double x, double y)? Goal(Session g) => First(g, "s_hq", "r_hq");
}
