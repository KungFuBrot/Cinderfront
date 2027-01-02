using System;
using System.Collections.Generic;
using System.Linq;

namespace Cinderfront.Core;

/// <summary>Down the Shaft: find out what became of Mine Nine.</summary>
sealed class S1 : Story {
  double shaken = 1e9;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], n = s.map.bases[1], e = s.map.bases[2];
    s.Base(0, b, 7);
    Put(g, 0, "s_sup", b.x + 6, b.y - 6);
    Squad(g, 0, "s_gun:5 s_burn:1", b.x + 8, b.y - 4);
    Put(g, 1, "m_sup", n.x, n.y);
    Put(g, 1, "m_tur", n.x - 5, n.y - 3);
    Squad(g, 1, "m_claw:7 m_acid:1", n.x - 4, n.y - 6, true);
    Put(g, 1, "m_hq", e.x, e.y);
    Put(g, 1, "m_pit", e.x - 6, e.y + 5);
    Put(g, 1, "m_tur", e.x - 8, e.y + 7);
    Put(g, 1, "m_tur", e.x - 4, e.y + 9);
    Squad(g, 1, "m_claw:10 m_acid:4", e.x - 7, e.y + 8, true);
    g.Aim("bar", "Build a Muster Hall");
    g.Aim("army", "Train Riveters (0/6)");
    g.Aim("nest", "Destroy the nest in the south-east");
    g.Aim("heart", "Destroy the Motherheart in the north-east");
    Search(g, "books", "Find the shift books of the mine",
      (30, 46, () => { Gift(g, 60); g.Say(Marta, "A shift book, level two. Last entry: the water tastes of pears today."); }),
      (46, 62, () => { Gift(g, 60); g.Say(Marta, "Level five. Rehm has not come up again. He says he is still working."); }),
      (50, 30, () => { Gift(g, 60); g.Say(Marta, "Level seven. There are no words in this one. Somebody has drawn a forest, page after page."); }));
    Few(g, 14);
    g.Say(Marta, "No light in the winding tower. Get the stove going, people. We are staying longer than planned.");
    g.Say(Driver, "There are old machines lying about, boss. Send a Scavenger to a wreck, and it will either drive again or feed us for a day.");
    lastWave = 60;
  }
  protected override void Play(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], n = s.map.bases[1], e = s.map.bases[2];
    int k = Math.Min(6, Count(g, 0, "s_gun"));
    Once("bar", Count(g, 0, "s_bar") > 0, () => {
      g.Done("bar");
      g.Say(Marta, "The hall stands. Hand out the guns, and write down the names.");
      g.Say(Driver, "Quiet, everybody! Three knocks, a pause, three knocks. That is our signal. Somebody is alive in the pump house!");
      Search(g, "pump", "Free whoever is knocking in the pump house", (22, 34, () => {
        Squad(g, 0, "s_gun:5 s_catch:2", 22, 34);
        g.Say(Dorn, "Emil Dorn, sergeant of the mine guard. We have been eating candles for a week. Where do you want us?");
        g.Say(Marta, "In the kitchen first. Then in the front row.");
      }));
    });
    if (!Told("army")) { g.Aim("army", $"Train Riveters ({k}/6)"); Once("army", k >= 6, () => g.Done("army")); }
    Once("see", Near(g, 0, n.x, n.y, 15), () => g.Say(Marta, "Hold your fire for a second ... that thing is wearing a miner's helmet."));
    Once("nest", !s.list.Exists(x => x.kind == Kind.Building && x.pl == 1 && M.Hyp(x.x - n.x, x.y - n.y) < 14), () => {
      g.Done("nest");
      g.Say(Many, "Mmmarta ... come ... shift ... begins ...");
      shaken = g.time + 14;
    });
    Once("shaken", g.time > shaken, () => {
      g.Say(Driver, "Boss, the ground behind us is moving. They are coming up through the old air shafts!");
      Wave(g, 1, "m_claw:9 m_burst:3", 40, 72, b.x + 4, b.y - 4);
      Wave(g, 1, "m_claw:7", 14, 40, b.x, b.y - 6);
    });
    Once("heart", Count(g, 1, "m_hq") == 0, () => g.Done("heart"));
    if (Told("heart") && Told("nest")) g.Win();
    if (g.time > 150 && g.time - lastWave > 85) {
      lastWave = g.time;
      waves++;
      Wave(g, 1, $"m_claw:{Math.Min(14, 2 + waves * 2)} m_acid:{Math.Min(8, waves / 2)}", e.x - 9, e.y + 9, b.x, b.y);
    }
    if (!Alive(g, 0)) g.Lose("Your base was overrun.");
  }
  public override (double x, double y)? Goal(Session g) { BaseSite b = g.sim.map.bases[Told("nest") ? 2 : 1]; return (b.x, b.y); }
}

/// <summary>The Last Train to Varn: hold out until the boiler has pressure, and decide about the third wagon.</summary>
sealed class S2 : Story {
  Entity train = null!;
  double need = 540;
  bool loose;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0];
    s.Base(0, b, 10);
    train = s.Build("x_train", 0, 50, 36);
    Put(g, 0, "s_sup", b.x - 2, b.y - 7);
    Put(g, 0, "s_sup", b.x + 1, b.y - 8);
    Put(g, 0, "s_bar", b.x + 7, b.y + 2);
    Put(g, 0, "s_tur", 35, 35);
    Put(g, 0, "s_tur", 54, 53);
    Squad(g, 0, "s_gun:6 s_burn:2", 46, 40);
    g.Aim("time", "Hold the armoured train 9:00");
    g.Aim("live", "The train must survive");
    Bonus(g, "wreck", "Get one of their wrecks running again");
    Search(g, "box", "Bring in the crew of the signal box in the south", (46, 70, () => {
      Squad(g, 0, "s_walk:3 s_hound:4 s_catch:1", 46, 70);
      g.Say(Hedda, "Signal box, all present: three on stilts, five on four legs, and me. Is there still room for the dogs?");
      g.Say(Marta, "For the dogs, always.");
    }));
    g.Say(Driver, "Boiler's cold as a grave, Marta. Nine minutes. Can't do it in less.");
    g.Say(Marta, "Then nine minutes it is. Towers on the ramps, Thunder Rollers dug in behind them. And whatever falls over out there belongs to us.");
    lastWave = 30;
  }
  static readonly (double x, double y)[] gates = [(20, 20), (68, 68), (70, 24)];
  protected override void Play(Session g) {
    double left = Math.Max(0, need - g.time);
    g.Aim("time", $"Hold the armoured train {Clock(left)}");
    if (g.time > 75 && g.time - lastWave > 42 && left > 12) {
      lastWave = g.time;
      int k = ++waves;
      bool odd = k % 2 != 0;
      var a = gates[k % 3];
      var c = gates[(k + 1) % 3];
      Wave(g, 1, $"r_auto:{3 + k} r_thresh:{(k > 2 && odd ? 1 : 0)} r_tri:{k / 3} r_weld:{(k > 5 ? 1 : 0)} r_bomb:{(k > 6 && odd ? 1 : 0)}", a.x, a.y, train.x, train.y);
      if (k > 7) Wave(g, 1, "r_auto:5", c.x, c.y, train.x, train.y);
    }
    if (g.sim.Units(0, u => u.def.F == 'r').Count > 0) g.Done("wreck");
    Once("a", g.time > 200, () => g.Say(Cust, "Citizens. You are leaving the supervised area. Please remain seated. Collection will be with you shortly."));
    Once("b", g.time > 300, () => {
      g.Say(Vahl, "This is Osric Vahl. Leave the third wagon behind. Take the people, but leave that wagon.");
      g.Ask(Vahl, "Uncouple the third wagon, and I will have ore and aether dropped for you. The train will be lighter, too. Nobody needs to know what was in it.", "Uncouple it", "It stays on the train", i => {
        Campaign.Choose("wagon", i);
        if (i == 0) {
          loose = true;
          need -= 60;
          Gift(g, 300, 200);
          g.Say(Vahl, "Sensible. You will find that I keep my word, whatever they told you about me.");
          g.Say(Driver, "Lighter, he says. Sure. My conscience is not on the scales.");
        } else {
          Bonus(g, "wagon", "Leave with the third wagon");
          g.Say(Marta, "Whoever wants something that badly should have to explain it. The wagon stays.");
          g.Say(Vahl, "Then the machine will come and get it. I did warn you.");
        }
      });
    });
    Once("collect", g.time > 400 && !loose && Told("b") && g.question == null, () => {
      g.Say(Dorn, "Something big from the north-east! It is eating the track as it goes!");
      Wave(g, 1, "r_tetra:2 r_auto:6 r_weld:1", 70, 24, train.x, train.y);
    });
    Once("c", left < 60, () => g.Say(Driver, "Pressure's rising! One more minute, hold those ramps!"));
    if (train.dead) g.Lose("The armoured train was destroyed.");
    if (left > 0) return;
    g.Done("time");
    g.Done("live");
    g.Done("wagon");
    g.Win();
  }
  public override (double x, double y)? Goal(Session g) => (train.x, train.y);
}

/// <summary>Everybody Brings Something: win three settlements over, put Old Bertha together and break the gate of Shaft Zero with her.</summary>
sealed class S4 : Story {
  Entity? works;
  bool built;
  int friends;
  (double x, double y) gate = (110, 24);
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], e = s.map.bases[1];
    gate = (e.x, e.y);
    s.Base(0, b, 12);
    Put(g, 0, "s_sup", b.x + 7, b.y + 2);
    Put(g, 0, "s_sup", b.x + 7, b.y - 2);
    Put(g, 0, "s_sup", b.x + 10, b.y);
    Put(g, 0, "s_bar", b.x + 4, b.y - 8);
    Put(g, 0, "s_tech", b.x - 3, b.y - 8);
    Squad(g, 0, "s_gun:9 s_burn:2 s_walk:2 s_tank:1", b.x + 10, b.y - 9);
    s.Base(1, e, 9);
    foreach (var (id, x, y) in new[] {
      ("r_pow", 6, 5), ("r_pow", 6, -5), ("r_line", -6, 6), ("r_line", 2, 9), ("r_tur", -11, 7), ("r_tur", -7, 12), ("r_spire", -13, 12), ("r_spire", -10, 15),
    }) Put(g, 1, id, e.x + x, e.y + y);
    Squad(g, 1, "r_auto:8 r_tri:2 r_weld:1", e.x - 9, e.y + 9, true);
    string[] guards = ["r_auto:4 r_mite:6", "r_auto:4 r_thresh:1", "r_auto:6 r_tri:2 r_weld:1"];
    for (int i = 0; i < s.posts.Count; i++) Squad(g, 1, guards[i % 3], s.posts[i].x + 3, s.posts[i].y - 3, true);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 420, wave = 9, grow = 3, workers = 14, bases = 1, income = .45, raid = 1e9 }));
    g.Aim("posts", "Win the three settlements over: take their outposts (0/3)");
    Search(g, "parts", "Find something for the new tank",
      (56, 116, () => { Gift(g, 80); g.Say(Driver, "A stove, cast iron, hardly any holes. If we are going to die, then at least not with cold feet."); }),
      (20, 50, () => { Gift(g, 80); g.Say(Hedda, "A bathtub. No, I do not know what for either. But it is enamelled."); }),
      (112, 92, () => { Gift(g, 80); g.Say(Lorenz, "The bell of Saint Barbara! It weighs half a ton. Take it. She was always the patron of gunners, too."); }));
    g.Say(Marta, "The gate of Shaft Zero. Two needles, four guns, and no way around. What we have will not even scratch it.");
    g.Say(Driver, "Then we need something bigger, boss.");
    g.Say(Marta, "Nobody has something bigger. But everybody has something. Go and ask them.");
    lastWave = 1e9;
  }
  protected override void Play(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0];
    foreach (Entity p in s.posts) {
      if (p.own != 0) continue;
      int who = s.posts.IndexOf(p);
      Once($"post{who}", true, () => {
        friends++;
        Gift(g, 150, 80);
        switch (who) {
          case 0:
            Squad(g, 0, "s_walk:3 s_hound:3", p.x + 3, p.y + 2);
            g.Say(Hedda, "My derrick runs again? Then you can have my son's legs. Do not look like that, he has built himself longer ones.");
            break;
          case 1:
            Squad(g, 0, "s_gun:6 s_burn:2", p.x + 3, p.y + 2);
            g.Say(Lorenz, "We have listened to this mast every night, Marta. It was the only voice that never wanted anything from us. My people are with you.");
            break;
          default:
            Squad(g, 0, "s_tank:2", p.x + 3, p.y + 2);
            g.Say(Dorn, "The pump stays here, it is bolted down. But the two tanks that drink from it are yours.");
            break;
        }
      });
    }
    g.Aim("posts", $"Win the three settlements over: take their outposts ({friends}/3)");
    Once("all", friends == 3, () => {
      g.Done("posts");
      Top(g);
      works = Put(g, 0, "s_yard", b.x + 14, b.y - 5);
      Put(g, 0, "s_tur", b.x + 19, b.y - 8);
      Gift(g, 900, 650);
      g.Aim("yard", "Build Old Bertha in the Scrapyard");
      g.Say(Driver, "It began as a tank. Then everybody brought something along. We have a gun, a door, a stove and two toads. And an aunt, she will not get off.");
      g.Say(Marta, "Then give her a seat. Put it together, and keep them away from the cranes while you do.");
      lastWave = g.time - 20;
    });
    if (works != null && !built) {
      if (g.time - lastWave > 55) {
        lastWave = g.time;
        int k = ++waves;
        Wave(g, 1, $"r_auto:{4 + k} r_mite:8 r_tri:{k / 2}", 74, 74, works.x, works.y);
      }
      if (Count(g, 0, "s_fort") > 0) {
        built = true;
        g.Done("yard");
        Squad(g, 1, "r_harb:2 r_tetra:1 r_tri:3 r_auto:6 r_weld:1", gate.x - 12, gate.y + 14, true);
        g.Aim("gate", "Burn down both Verdict Spires at the gate");
        g.Aim("core", "Destroy the Central Core behind the gate");
        Until(g, "bertha", "Old Bertha comes home", () => Count(g, 0, "s_fort") > 0);
        g.Say(Marta, "Look at her. She is the ugliest thing I have ever seen. Everybody get behind her.");
        g.Say(Cust, "I do not have a word for this vehicle. Please give me a moment.");
      } else if (works.dead) { g.Lose("The cranes have fallen, and with them the only thing that was big enough."); return; }
    }
    if (built) {
      Once("spires", Count(g, 1, "r_spire") == 0, () => { g.Done("gate"); g.Say(Dorn, "Both needles are down! The gate is open!"); });
      if (Count(g, 1, "r_hq") == 0) { g.Done("gate"); g.Done("core"); g.Win(); }
    }
    if (!Alive(g, 0)) g.Lose("Your base was overrun.");
  }
  public override (double x, double y)? Goal(Session g) => g.sim.posts.Find(p => p.own != 0) is Entity p && friends < 3 ? g.sim.Beside(p, p.x + 3, p.y) : built ? gate : null;
}

/// <summary>Heart of the Smelter: switch off the machine, or let Vahl try once more.</summary>
sealed class S3 : Story {
  double calm = 1e9;
  public override void Setup(Session g) {
    Sim s = g.sim;
    BaseSite b = s.map.bases[0], e = s.map.bases[1], e2 = s.map.bases[3];
    s.Base(0, b, 10);
    Put(g, 0, "s_sup", b.x + 7, b.y - 5);
    Put(g, 0, "s_bar", b.x + 5, b.y + 6);
    Put(g, 0, "s_tur", b.x + 9, b.y - 10);
    Put(g, 0, "s_tur", b.x + 12, b.y - 7);
    Squad(g, 0, "s_gun:9 s_burn:2 s_walk:2", b.x + 8, b.y - 8);
    s.Base(1, e, 12);
    Put(g, 1, "r_hq", e2.x, e2.y);
    Put(g, 1, "r_pow", e.x - 7, e.y + 5);
    Put(g, 1, "r_pow", e2.x + 5, e2.y - 5);
    Put(g, 1, "r_line", e.x + 5, e.y + 8);
    Put(g, 1, "r_tur", e.x - 9, e.y + 9);
    Put(g, 1, "r_tur", e.x - 6, e.y + 11);
    Put(g, 1, "r_tur", e2.x - 6, e2.y);
    Squad(g, 1, "r_auto:7 r_tri:2 r_weld:1", e2.x - 6, e2.y + 4, true);
    Squad(g, 1, "r_auto:5 r_tri:2", e.x - 7, e.y + 8, true);
    Squad(g, 1, "r_auto:4", 50, 50, true);
    g.ais.Add(new Ai(s, 1, new AiLevel { first = 480, wave = 9, grow = 3, workers = 16, bases = 2, income = .4 }));
    g.Aim("hq", "Destroy both Central Cores");
    Search(g, "hall", "Open the collection hall in the middle", (48, 48, () => {
      Squad(g, 0, "s_gun:9 s_burn:3 s_catch:1", 48, 48);
      g.Say(Lorenz, "They fed us. Three times a day, at the minute. Nobody was allowed to go out into the rain, because it might have been unhealthy.");
      g.Say(Marta, "It is raining now, Pater. Come out.");
    }));
    Quick(g, 25);
    g.Say(Vahl, "You do not understand what you are breaking. It only ever did what we asked of it.");
    g.Say(Marta, "I know. That is the problem.");
    if (Campaign.Chose("wagon", 1)) {
      Gift(g, 150, 100);
      g.Say(Driver, "The punch cards from the third wagon, boss. They are plans of the shaft. We know where the cables run, and where there is copper to be had.");
    }
  }
  protected override void Play(Session g) {
    Sim s = g.sim;
    int n = Count(g, 1, "r_hq");
    g.Aim("hq", n > 0 ? $"Destroy both Central Cores ({n} left)" : "Destroy both Central Cores");
    Once("one", n < 2 && g.time > 5, () => {
      g.Say(Cust, "Marta Grauwerk. Service number four-one-one. You have not eaten today. Please ... look after ... your ...");
      g.Ask(Vahl, "One core is enough, Grauwerk! With one of them silent I can write a new first page. It will listen to me. Give me one minute, and nobody has to die down here any more.",
        "One minute, not more", "No more masters", i => {
          Campaign.Choose("master", i);
          if (i == 0) {
            s.players[1].still = true;
            calm = g.time + 60;
            g.Say(Vahl, "There. They stand still. Do you see? It was never evil. It only needed somebody to tell it ...");
          } else g.Say(Marta, "Eleven years ago somebody wrote a first page. Look around you. No more masters.");
        });
    });
    Once("rage", g.time > calm, () => {
      s.players[1].still = false;
      BaseSite b = s.map.bases[0];
      g.Say(Cust, "Input rejected. The user Vahl has been logged out.");
      g.Say(Marta, "So much for that. Finish it!");
      Wave(g, 1, "r_auto:9 r_tri:3", 60, 40, b.x, b.y);
    });
    if (n == 0) { g.Done("hq"); g.Win(); }
    if (!Alive(g, 0)) g.Lose("Your base was overrun.");
  }
  public override (double x, double y)? Goal(Session g) => First(g, "r_hq");
}
