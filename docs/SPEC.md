# Cinderfront: specification

What the game is supposed to be. How it is built is in [development.md](development.md). Planned changes are GitHub issues, not part of this file.

## Idea

A dark real-time strategy game. The woods eat the cities, the machines eat the woods, and in between people are still alive. Four factions that play differently, small armies, and fights that can be read and steered.

## Versions

| | Windows (Godot) | Android (Godot) | Browser (three.js) |
| --- | --- | --- | --- |
| Campaign | 16 spoken missions, bonus goals, decisions | no | 12 missions |
| Skirmish against the computer | yes | no | yes |
| One against one (LAN, internet) | yes, no server | no | no |
| Arena, codex, intro film, settings | yes | yes | yes |
| Proving ground | yes | no | yes |
| Saved games (under Arena) | yes | yes | yes |

The browser version is frozen apart from fixes, because Godot cannot export C# to the web.

The intro follows Marta and her sister's boarding pass from the evacuation of Varn to the fleet's return.
All versions play the same cut with spoken dialogue and English subtitles.

## Factions

| Faction | Core idea | Super unit |
| --- | --- | --- |
| Survivors | Use what they find: salvage wrecks, tame small mutants, siege tanks, bunkers, traps and towers anywhere | Old Bertha |
| Mutants | Grow from overgrown ground, eat the dead, each modelled on a different animal or human | Dragon of Life and Death, hatched in the Tree of Life |
| Robots | A swarm with one mind that draws on its energy all the time, masses first and war machines later, one atomic bomb very late | Titan |
| Elites | Fled into space: drop pods, buildings from cruisers, recall to orbit, houses that can fly | Battle Cruiser |

## Rules of play

- Main buildings have three tiers. Each opens better units. Tier II and III each bring one favour (an ability with a cooldown).
- Ore is the only thing to dig for. A crystal is as large as what is left of it.
- Survivors pay everything in ore and need supply from shelters. The others need no supply houses but energy: Robots from small fusion reactors, Mutants from leaves that store sunlight, Elites from wind and sun. Energy pays for the better half of their units, buildings and abilities.
- Weather and the time of day (rain, wind, clouds, sun, night) are only to be seen and heard. No rule knows about them, and the night stays bright enough to play.
- At night fire, shots and explosions light up more of what is around them, and one machine of each side has a headlight (Godot): Thunder Roller, Tripod and Lancer. Mutants have none.
- Abilities of units are researched once per player. Favours and abilities of buildings are not.
- One super unit per player at a time, from works of its own with a visible construction.
- Outposts on skirmish maps (radio mast, derrick) can be captured but not destroyed. No guns to capture.
- High ground reaches farther, and shots uphill do less damage.
- A sieged tank hits at once, without a flying shell.
- Units on the ground and units in the air never push each other, however big they are.
- The Battle Cruiser cannot be recalled, and neither can the Frigate. The cruiser jumps: up to 30 cells, to any place its side has explored.
- The Titan has a laser gatling on one arm and a chainsaw on the other, for everybody who comes too close. It has no flamethrower.
- The Harbinger of the Robots is a launcher for long-range missiles: devastating against buildings, helpless against anything that moves or stands close.
- The Spectre kneels to shoot, and runs with the rifle in both hands.
- Lancers can join their beams on one target: one takes aim, up to five nearby add their light, and nobody moves meanwhile.
- The great gun of the Battle Cruiser gathers light for three seconds, and everybody sees where it points. Then the beam burns for three seconds and follows its victim.
- Laser towers (Sentinel, Verdict Spire) that stand close together join their beams: whoever is ready first fires with the light of the others, as many as it takes.
- A bunker of the Survivors holds four people on foot. They shoot out of it one cell farther, cannot be hurt inside, and climb out when it falls.
- The Tamer rides a cyborg wolf. The wolf bites and smells hidden things, the shotgun and the net stay with the rider. There are no dogs. It is grey, shaggy and wild. Shooting has its own animation: the wolf digs in, both are thrown back, the rider pumps.
- The Paladin is a close fighter with a blade of light and a tower shield. He holds the blade level and out to his right, one edge ahead. The shield takes half of every hit from the front, and only from there.
- The Inquisitor of the Elites is a fighting machine twice the height of a soldier. It is delivered in six boxes and puts itself together within five seconds, helpless until then. It turns into an aircraft and back whenever the player wants, without research. On the ground it boxes, every fourth blow is a hard kick straight ahead that throws the victim back, and it comes down with a blow. In the air it has machine guns and missiles. The change takes a little under two seconds, and every part has its own turn in it: doors, fists, calves, nose, wings, missiles, cockpit. It is one unit in two shapes: health, orders and cooldowns stay.
- The Lotus Fury of the Mutants is what the woods made of a god with six arms: blue skin with bark and moss in it, a crown that is a hollow stump, and nothing of metal on her. She has a club of root wood, a cudgel, a whip of thorns that grows out of her hand, and a wheel of brambles that comes back. Her dance hurts everybody around her and halves what hits her. She took the place of the Web Cobra.
- The Dread Hornet is out of the game for now. The Roost unlocks the Veil Moth.
- The World Mammoth is an ordinary giant. Against the ground it has its two tusks and nothing else. The dragon is the super unit: its breath burns enemies, heals its own side, and the ground blooms after it. The birds around it dive at enemies, and the monkeys throw coconuts.
- Two armies of the same value fight for about 40 seconds.
- Developer mode (endless money, fast building) is off by default and never helps the computer.

## Decisions that stand

**Play**
- No heroes. Units may have abilities, named characters only speak.
- Few units that take a lot, slow movement, abilities before numbers. New content keeps armies small.
- Units must be readable from above before they are realistic.
- The arena has no panels for whoever watches, starts at normal speed, and can be paused.

**Looks**
- Sharpness goes before frames per second.
- People look like people, not like shapes put together. Women and men are split evenly over the unit types, and one type always looks the same.
- Survivors: tinkered, but no steampunk robots. Skulls and bones only now and then, none on Old Bertha.
- Mutants: organic and frightening, never robotic, no centipedes, no human faces on the spider. Their ground has few flowers. Their buildings stand between life and death. Green slime only for the Bile Toad and the toads the Survivors use.
- The dragon is bulky, with few bones and no tree on it. Birds circle it, and monkeys ride on its back.
- Robots: plain, functional, dark grey, never black, nothing for the looks.
- Elites: soldiers in space suits, visors are never transparent.
- Nothing floats without an engine, and no weapon sticks in a limb or a hull.
- Barrel, flash and projectile always point the same way, at the target.
- Plans of buildings and cloaked units are see-through, without stripes. Selection rings are thin lines.
- In Godot, whoever stands in a searchlight is lit by it, and rockets, flame and smoke follow one curve out of the barrel.
- A main building changes for the whole time of its upgrade. The end of it is no explosion: a headline and a spoken line tell the player.
- Drop pods land, fold open, and fly back once nobody stands in them.
- Signal colours on units only in matches between two people.
- In Godot, heads lead turns, bodies react to the direction of a hit, and nearby feet kick up dust on contact.
- Godot portraits follow the speaker's voice. The codex previews movement and weapons with sound. Whoever only stands there moves softly, the twitching of the Mutants belongs to the field.

**Sound**
- Unit voices are rare. Every faction has its own sound body.
- The Spectre sounds like a real sniper rifle, the Tamer like a real pump shotgun.
- Lasers are thin and each has its own sound. Only super units and the fleet have broad ones.
- Nothing may flutter between 14 and 70 times a second unless it is a gun.
- In Godot, each landscape has its own wind, rain is heard, and thunder is rare and far away. Steps, tracks, wings, engines and deliveries are easiest to hear up close.
- Godot saves separate levels for effects, ambience, music and voices. Older saves start with their effects level for ambience and voices.
- The battle behind the main menu is silent.
- Nearby visible fighting brings in the battle music. Isolated shots fade from the mix between volleys.
- Pausing softens the score and holds the current story line.
- Victory, defeat and a draw have different endings to the theme. Orders and warnings keep their own channels during battles.

**Text and money**
- All game text is English.
- Only free tools, models and recordings. Recordings must be CC0.

## Not planned

- Further CGI films
- Voice control and play through a language model (ideas, parked)
