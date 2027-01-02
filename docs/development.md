# Development notes

Plain ES modules, no build step. Models and textures are generated in code. The asset files are the unit voices, most sound effects, the music and the intro film. Music and film are made by scripts in `tools/`.

## Files

| File | Content |
| --- | --- |
| `src/data.js` | Factions, units, buildings, upgrades, abilities. Balance changes go here. |
| `src/map.js` | Seeded map generator (terrain, resources, landmarks, plants, wrecks, wild nests) and the three skirmish maps |
| `src/sim.js` | Game rules, 20 ticks per second. No DOM, no three.js, runs in Node. State, creation and the tick are here, the rest in `src/sim/`: `orders`, `combat`, `paths`, `factions`, `tiers`, `posts` |
| `src/ai.js` | Computer opponent (easy, normal, hard) |
| `src/arena.js` | Arena: its maps, picking armies, the generals (`General`) who lead them without a base, and fights with bases (`feud`) |
| `src/range.js`, `src/range.worker.js` | Proving ground: its field, and the test that is the same for everybody. The panel is in `src/ui/range.js` |
| `src/missions.js` | Twelve campaign missions and the session around a match |
| `src/shapes.js` | Materials and the basic shapes, hard and soft |
| `src/models.js` | Loads all models and gives them their size. The models with their animations are in `src/models/`, one file per faction for the units, `buildings/` with one file per faction for the buildings, plus `details`, `world`, `plants`, `landmarks` and `wildlife`; what they share is in `kit` |
| `src/people.js` | Human heads, hands, clothes and limbs |
| `src/flesh.js` | Living skin and clothes: melts the soft shapes of a model into one mesh that bends with the skeleton |
| `src/meshes.js`, `src/meshes.worker.js` | Computes sculpted bodies in the background, one level of detail at a time |
| `src/render.js` | Drawing: setup, instancing, fog of war, the frame loop, picking. The rest is in `src/render/`: `ground` (terrain, weather), `nature` (plants, stones, animals), `textures` (close-up surfaces, drawn once at the start), `post` (bloom, tone mapping, smooth edges, sharpening), `units`, `field` (shots, the fallen, landings), `events` (what each event of the simulation looks like), `effects` (explosions, sparks, smoke and the other building blocks), `particles`, `light` (beams, lightning, waves, burns, domes), `portrait` |
| `src/ui.js` | HUD, selection, input, minimap. The command grid is in `src/ui/card.js` |
| `src/codex.js` | Codex: texts, numbers and moving models of all units and buildings |
| `src/audio.js` | Mixer: distance, crowds, the valley around everything, heavy blows push the rest aside |
| `src/music.js` | Plays the score: a calm track per faction, and a battle track of the same length that fades in over it when there is fighting |
| `src/heard.js` | What each event of the simulation sounds like |
| `src/voice.js` | When units speak, and how rarely |
| `voice/` | Unit voices, one mp3 and one index per faction |
| `music/`, `film/` | The score and the intro film, see below |
| `sfx/` | All sound effects in one mp3 with an index. How they are made and where the recordings come from: [sounds.md](sounds.md) |
| `tools/` | `soles.mjs` measures the feet of all walkers, to be run after legs were changed. `lines.json` holds the spoken lines, `voices.py` turns them into `voice/`. `forge.py` with `bench.py` builds `sfx/`. `band.py` holds the instruments and `music.py` the score. `cgi/` makes the intro film. |
| `src/main.js` | Menus, start and end of a match, main loop |
| `gallery.html` | All models of a faction: `?f=s|m|r|e&anim=walk|attack|work|siege`, buildings on their way with `&age=12` (seconds) or `&built=.4` |

`Sim`, `View` and `UI` are one class each, spread over several files: a part file exports an object with methods, and the main file adds it to the class at the end.

Faction prefixes: `s` Survivors, `m` Mutants, `r` Robots, `e` Elites, `x` neutral. A unit keeps its prefix when it changes sides, so rules about the owner ask for `player.f`, rules about the body for `def.f`.

## Faction rules

The numbers are in `WRECK`, `GROWTH`, `GRID` and `BUNKER` at the top of `src/data.js`, the rules in `src/sim/factions.js`.

- **The ground** (`grow`, `burn`): `creep` holds which player has overgrown a cell, `flora` the plants, `ash` until when a cell stays burnt. Overgrowth grows new plants, fire and harvesters remove both.
- **The fallen** (`fall`): `sim.remains` holds flesh and, with `mech` set, wrecks. A machine that blew up is drawn as a heap of scrap, only wrecks that were on the map from the start still have their shape. On overgrown ground both turn into ore for its owner.
- **Survivors** (`salvage`, `tame`, `snap`): Scavengers strip or restore wrecks, the net changes the owner of small, weakened mutants. Their towers and traps are `steep`: they fit on any ground. Towers of Robots and Elites are tied to their other buildings (`tie`). Traps are buildings without a footprint, `builds` leaves them out. A bunker has `hold`, whoever may go in has `foot`. Who is inside (`board`) leaves the list of the simulation and stands in `b.inside` until `empty`; `garrison` lets them shoot, and the shots come from the house.
- **Hidden things** (`hidden`, `known`): traps and cloaked units are only seen from close by (`HIDE`). Everything that looks for targets has to ask `sees`.
- **Mutants** (`sprout`, `hatch`, `digest`, `bulk`): a pod is a building without a footprint that turns into a unit. The number of pods depends on the overgrown land. Units that eat while unhurt grow twice at most.
- **Energy** (`power`): main buildings and power houses (`make`) of Mutants, Robots and Elites fill a store. Survivors have none: `bill` turns every price into ore, and `fuel` says where an ability takes its energy from.
- **Robots** (`munch`, `graze`): their machines draw on the energy all the time. When it runs out, `en.volt` drops and slows down movement, fire and production. Assembly lines remember what they built last in `b.run`.
- **The mind** (`mode`, `head`): the Central Core has three directives that reach every machine (`MIND`). Without any core the swarm works at a bit more than half its pace. Machines near each other are linked and fire faster (`rank`). On screen all of them share one clock. New buildings are fired from orbit (`impact`, `LANDING`). The Sunfall Silo (`only: 1`) loads a warhead (`arm`, `first`). A launched one is an entry in `sim.nukes` until it lands (`sunfall`), hits friend and foe, and leaves fallout for everything that lives. The computer opponent stops giving orders while one is falling on its troops (`doomed`).
- **Elites** (`drop`, `fleet`): new troops are entries in `sim.drops` until their pod lands, recalled ones wait in `sim.orbit` and come back healed. Both count as supply. Buildings can have abilities too, they act at any distance on visible ground (`lance`). The Spectre holds a laser for three seconds (`mark`), then the fleet fires (`rod`). The Battle Cruiser gathers light for its great gun in the same way (`mark` with a target in `to`, then `dawn`, which burns until `end`). Lancers join their beams in the same way (`unite`: every free Lancer within `link` cells adds its own share and `gain` on top, up to `crew`). Towers with `join` in their weapon do the same with every shot (`joined`). Cruisers that bring buildings exist only on screen (`haul` in `src/render/field.js`).
- **Super units** have `only: 1` and works of their own: `taken` allows one per player, on the field, in the making or in orbit. Their `guns` aim and fire on their own (`battery`), each from its own muzzle `at` on the model. The breath of the dragon is a spray with `bloom`: it hurts enemies, heals its own creatures and leaves overgrowth behind (`green`, `patches`). It is modelled in `src/models/dragon.js`, with the monkeys on its back and the birds around it, who have guns of their own (`coconut`, `bird`). The Battle Cruiser gathers for two seconds and is somewhere else (`jump`, `leapt`). The Tree of Life has two abilities of its own, `sap` heals, `wither` is a zone with a `sip`, the tree that drinks what is lost there (`drink`).
- **The dance** (`dance`, field `whirl`) of the Lotus Fury (`src/models/lotus.js`) hurts everybody around her and halves what she takes.
- **Long-range missiles** (`r_harb`) fly slowly to the spot where the target stood, so they miss what moves. `bonus.building` is the extra damage to houses, `min` the distance it needs.
- **Spellcaster**: the Deep One changes the owner of a unit for good (`dominate`), for energy.
- **Wild mutants** in skirmish belong to a third player with `wild` set. The computer opponent never attacks them on purpose.

## Abilities and research

- What a unit can do besides shooting has to be researched once per player. `STUDY` in `src/data.js` is made from the units: a lesson belongs to the tier of the first unit that has the ability. `LAB` holds prices, times and the house that teaches it (Mutants: the house that unlocks the creature, everybody else: the house with the upgrades).
- `study(building, ability)` starts it, `knows(unit, ability)` asks. A captured unit of another faction keeps what it knows. Abilities of buildings and favours need no research.
- Players who start on a higher tier know the lessons of the lower ones. `know: 1` on a player means everything: arena, proving ground, missions without a base.
- The computer opponent researches what most of its army can use (`learn`).
- Weapons with `charge` gather current before each shot and take `en` energy from the store (Verdict Spire).

## Tiers, favours and super units

- `jet` of a unit in `src/data.js` is what it turns into (`morph`). It becomes an entry of its own in `DEF` (`e_inq_jet`, field `base`), which is in no list of units. `kit`: seconds it needs to put itself together after landing. Both shapes share one model, `src/models/inquisitor.js`. The list at the top of its `anim` says which part moves when, `snaps` in `godot/view/View.Units.cs` adds the sparks, and the two have to fit together. On the way down it hits the ground one second after the order.
- `TIER` in `src/data.js` holds price, time and the house that each step of a main building needs, `STEP` lists what opens on tier II and III. `may(pl, def)` is the question to ask before something is built, `lacks` names what is missing. A player keeps the tier of his best main building; `tier` in the players of a mission sets the tier to begin with.
- Favours are abilities with `f` and `tier`, one for tier II and one for tier III. They belong to the player (`players[i].ready`), not to a building, and are called with `special(pl, id, x, y)`. Each one is a method in `src/sim/tiers.js`, its look is in `favour` and `drawFavour` in `src/render/works.js`. The computer opponent decides in `src/ai.favours.js`.
- Guests (`guest`) are troops that need no supply and leave after a while. `later` runs something after some seconds, `patches` overgrown spots without a building.
- Super units come out of buildings with `cradle`. `assemble` in `src/render/works.js` draws them while they are being put together: part by part, out of the water, or first as light.
- What a main building grows with each tier is in `src/models/buildings/tiers.js` (`grows`): parts that appear when `u.tier` reaches their number.

## Computer opponent

- It remembers which enemies it saw (`scout`), compares strength (`might`, `odds`, `guess`), attacks only with an advantage, turns round before a hopeless fight, and strikes back after a repelled attack. Easy (`wise: 0`) does none of this.
- A few raiders are met by a few defenders, an army by everybody. Units step out of announced area fire (`evade`).
- Build orders (`PLAN`) and army mixes per enemy (`MIX`, `VERSUS`) come from measurements: growth without an enemy, and equal-cost fights. After balance changes, measure again.
- To judge a change, let the new version play the old one in mirror matches with many seeds. A dozen matches say nothing.

## Arena and developer mode

- The arena is a `Session` like a mission. Players 0 and 1 are the armies, the last player watches (`watch`: sees everything, owns nothing). In a fight with bases (`feud`) both sides are led by the normal computer opponent and player 2 are the wild mutants. `rich` keeps ore and energy full. Whoever watches sees no panels (`bare`), H brings them back. Units and generals start in random order, otherwise the side that is counted first would win every even fight.
- In a fight with bases the computers set out early (`bold` in `src/ai.js`): until minute seven one half of the army attacks while the other half stays at home.
- **Saved games** (`src/replay.js`, `godot/core/Tape.cs`) hold the start and every command, not the pictures. They only run with the rules they were made with: raise `RULES` in `src/data.js` and `Version` in `godot/core/Rules.cs` whenever a published rule or number changes. `node test/replay.mjs` notices if you forgot.
- Developer mode (settings, off by default) sets `dev` on the human player: `purse` refills the money, `haste` speeds up everything that is built. It never helps the computer.

## Proving ground

- Eight players: every faction once on each side, so each unit keeps the rules of its own people. `open` on a player means no requirements, no supply limit, full sight. Whatever is clicked obeys, `Lab.be` changes the player the interface speaks for.
- `still` and `undying` on a player make targets that neither fight nor die. `sim.log` reports every bit of damage.
- `measure` in `src/range.js` sends one unit or building through the test: 20 seconds of fire at five kinds of targets, a steady hail of small hits, a run, and each ability once into a crowd. The game shows the rows as a table, `node test/range.mjs` prints them. Use it after every change to the balance.

## Pace

Fights are meant to be read and steered: few units that take a lot, limited supply (`MAX_SUPPLY`), slow movement, and abilities that decide more than numbers. Two armies of the same value should fight for about 40 seconds. When changing health or damage, keep the relation to abilities, towers and healing, and scale the squads in the missions with `FEW` in `src/missions.js`.

## Weight, fire and high ground

- `MASS` in `src/data.js` lists everybody who is heavy: seconds until full speed, seconds to stop, turning speed. `roll` in `src/sim/paths.js` drives them, `coast` lets them roll to a stop when nobody steers any more. `turret` units aim with `yaw`, independent of the hull; `glide` units drift.
- `crowd` in `src/sim/combat.js` spreads the fire: a target gets less attractive the more damage others are about to do to it (`claim`, summed up every four ticks) and the more is already in the air (`doom`). Numbers are in `SPREAD`. An attack order ignores all of it.
- `HIGH`: whoever stands higher (`above`) reaches farther, and shots up do less damage, except for the weapons in `lob`. `slope` on a unit remembers how it shot last, for the arrow next to the health bar.

## Outposts

- The mast and the derrick on skirmish maps are nodes of the map (`kind: 'n'`, `t: 'post'`), not buildings: nobody shoots at them and they do not count as somebody's last house. The holder is in `own`, not in `pl`.
- Their places are `posts` in `MAPS`, their rules in `src/sim/posts.js` (`seize`), their numbers in `POST` and the `x_` entries of `BUILDINGS`.
- The computer sends small parties (`src/ai.posts.js`) while it gathers its army. `raid` and `rest` in `LEVELS` say from when and how often.

## Moving in groups

`formation` keeps the shape of a group and packs it by body size, `around` leads past friends who stand still, `separate` pushes bodies apart. Whoever is shooting from close enough (`post`) can be pushed aside but not forward, otherwise the back rows would shove the front into the enemy. The ground and the air never push each other, however big they are. The collision radius `r` in `src/data.js` has to fit the size of the model (`SIZE` in `src/models.js`), or units look stacked.

## Looks

- **Robots** are dark grey steel, angular and lit in red, and nothing on them is there for the looks. Their parts are functions in `src/models/robots.js` and `src/models/kit.js` (`autoHead`, `autoTorso`, `triHead`, `threshHull`, `pod`, `saw`).
- **Bodies** are drawn, not assembled. `loft` takes an outline (upper edge, lower edge, width at a few stations), `M` lays a muscle over it, `cut` takes something away (eye sockets, mouths, folds) and `paint` only colours. Shapes melt within a layer: skin into skin, cloth into cloth. Heads get a finer mesh of their own (`zone`), necks belong to both (`both`).
- **Mutants** are each modelled on a different animal or a human. `quad` gives four-legged ones their legs, everything else is their own. `src/models/horror.js` lays the open flanks, bones, extra mouths and faces over them, and makes them twitch. `src/models/garden.js` adds what nature did about it: moss, flowers, trees, bees and birds that live on them. Everything there is wrapped in `place`, so it neither melts into the skin nor counts when the body is measured. Metal and bone never melt into the skin (`HARD` in `src/flesh.js`).
- **People** come from `src/people.js`: `head` takes hair, beard, jaw, nose and age, `jacket`, `sleeve`, `arm`, `thigh` and `shin` do the rest. Every unit type has one look and one voice, and the types are split between women and men.
- **Survivors** wear coats, bandanas and work boots, and whatever round thing makes good armour: `tyrePad`, `sportPad`, `hubcap`, `roadSign`. Skulls and bones only now and then.
- **Elites** are soldiers in space suits: a soft layer (`under`, `eva`) and enamelled plates over it (`eLegs`, `eBoots`, `eChest`, `ePack`, `pauldron`, `helmet`). Only the Engineer has a window. Their vehicles hover.
- **Armour** is bent, not boxed: `loft` in a metal is a smooth plate, `D` a bowl of sheet metal. `fine(...)` keeps small parts for the close view.
- **Buildings** have no neat square underneath: rubble, claws or landing gear, and trodden ground around them (`tread` in `src/render.js`). Each one moves while it waits and moves more while it works (`u.wk`).
- **Construction** never happens at once (`src/render/raise.js`): Survivors put up scaffolding, a frame and plate after plate, Robots print upwards, houses of the Elites arrive as a bud under a dropship (`haul`) and unfold by themselves (`u.out`, with `fan` and `rise` in `src/models/kit.js`), Mutants let it grow. `raising` does the same for the parts a new tier adds, listed in `NEW`.
- **The Mutants' ground** is a meadow, and their buildings grow out of what has died: to the right (+x) moss, blossoms and warm light, to the left bleached wood, thorns, bones and the cold light of the dead (`src/models/buildings/mutants.js`, `meadow.js`, `grove.js`). No open flesh there, that belongs to the creatures.
- **People run** (`sprint` in `src/models/kit.js`): hip and knee are waves fitted so that the carrying foot does not slide, with a moment in the air between two steps. Machines and beasts on two legs still walk (`biped`).
- **People break down** when they die (`src/render/ragdoll.js`, `godot/view/Ragdoll.cs`): eleven points and rods that keep the speed from running and from the blow. The body lies for a few seconds, then the heap appears where it came to rest. To look at it: `tour "do=field;spawn:s_gun,0,26,28;march:40,28;wait:1;fell:s_gun"`.
- **Living lights**: materials such as `blinkR`, `fire`, `runB` and `tube` in `src/shapes.js` blink, flicker or run without any animation code. `track` is a caterpillar track whose links follow the distance driven.
- **Working or not**: `atWork` in `src/render/units.js` decides whether a building is busy. Without work its machines run down, chimneys stop and the lights go out (`nap` in the unit shader), for every player to see. One's own buildings also show what they make (`drawWork` in `src/ui.js`).
- **Signs of life** of a building are listed in its model as `signs`: fire, welding, lightning, steam, drops, light on the ground. `signs` in `src/render/units.js` knows the kinds.
- **Weapons** are data (`w` and `guns` in `src/data.js`, the comment at its top explains every property): cones, lightning that jumps, slugs that go through, fire, cold, acid that eats armour, cluster bombs, barrels that spin up, and a beam that wanders (`sweep`). The rules are in `src/sim/combat.js`, how they look in `src/render/events.js` and `src/render/arsenal.js`.
- **Barrels** are listed in `src/models/arms.js`: joint, rear end, muzzle, and the joint that turns. New weapons need a line there, side guns with several missiles a list of barrels. Flash and projectile start at that muzzle, also in the codex and when the unit moves on during a burst. In Godot `godot/view/View.Aim.cs` turns every barrel onto its target after the animation; `arc` on a gun in `src/data.js` limits how far it turns. To check: `tour "do=field;arms:s;gauge:x"` fires every weapon of a faction (or one unit) and prints the angle between barrel and shot, `gauge:x,list` every single one. `until:e_inq_jet,1;shot:x` takes the picture at the moment weapon 1 fires.
- **Slime** is for the Bile Toad and the toads the Survivors squeeze. Every other Mutant fights in its own way: webs, hornets, a scream, dust, boiling sap (`hurled`, `thrown`, `landed` in `src/render/arsenal.js`).
- **Sharp**: the automatic resolution never goes below 85 to 90 %. Patterns (ghosts, plans of light) lie in the world and not in the pixels, and shadows are not softened with scattered dots.
- **Physics**: rifles are held with both hands (`wield`, `ready` in `src/models/kit.js`), the lowest foot always touches the ground (`feet` in `src/models.js`, `solve` in `src/render.js`), a foot that stands does not slide (`reach`, `raise`, `pace`), and what has wheels or four legs is tilted by the slope (`tilt` in `src/render/units.js`). Nothing may float without an engine or a strut.
- **Lasers** are thin, and each weapon has its own: a needle that is gone at once (Automaton), a wire that gets hotter (Tripod), a bolt that travels (plasma). Only super units and the fleet have broad ones.
- **Effects** are put together from a few building blocks in `src/render/effects.js` (`flash`, `fire`, `smoke`, `spark`, `chunks`, `goo`, `bolt`, `bubble`, `wave`, `shock`). Fireballs and smoke are pictures drawn once at the start (`fx` in `src/render/textures.js`). Delays use `after`, never `setTimeout`, so they stop with the game. The four strongest fires also light up units and buildings.
- **Surfaces** come from tiles that hold slope, brightness and height (`src/render/textures.js`): earth, mud, grass, leaves, slabs, rock and overgrowth for the ground, scratches, dirt, cloth and pores for units. Noise alone looks washed out.
- **Landscape**: `LANDMARKS` in `src/map.js` holds the footprint of large objects, nobody walks through them. Small growth, trees at the edge, boulders and animals exist only on screen (`src/render/nature.js`).
- **Details** that only matter up close are added with `more` in `src/models/details.js`. They only exist on the finest level; `SKIP` also leaves out small shapes from further away. Seams, scratches, fur, cloth and pores come from the unit shader and cost no geometry.

## Rules worth keeping

- Player, AI and missions use the same commands (`order`, `orderBuild`, `train`, `ability` and so on).
- The simulation never reads anything from the renderer, and it only uses its own seeded random numbers.
- Units may have abilities, there are no heroes. Named characters only speak.
- All game text is English.
- One statement per line, lines up to about 140 characters.

## Tests

| Command | Purpose |
| --- | --- |
| `node test/sim.mjs` | Rules, data, and whether every map is walkable (seconds) |
| `node test/replay.mjs [--rules]` | Saved games play again exactly, and the version of the rules is right |
| `node test/missions.mjs [id ...] [-v]` | A bot plays the campaign missions |
| `node test/range.mjs [s\|m\|r\|e]` | The same test for every unit and building, as a table |
| `node test/arena.mjs [rounds] [value] [pair=sr]` | Random armies of the same value fight in the arena |
| `node test/duel.mjs [rounds] [level] [pair=sr] [-v]` | AI against AI, prints who wins which matchup |

The bots show that a mission can be won and that no faction is hopeless. They do not show whether it feels fair to a person.

## Graphics quality

`src/render/options.js` lists every setting, the five presets and what the steps mean. The graphics chip decides between Medium and High at first. A part that is changed on its own turns the preset into Custom. The choice is kept in `cfQuality` and `cfGfx`. Plain surfaces set `LEAN` in the shaders. In a battle at 1920 × 1080 on an Intel UHD 620, Very low takes about 40 % of the time of Medium, and High about one and a half times as long.

Resolution is a separate setting: Automatic follows the screen and drops to 80 % at most when frames take too long, the other values are fixed multiples of the screen resolution. The last pass scales the picture to the screen and sharpens it. Integrated graphics chips are the yardstick: every extra texture read on the ground costs milliseconds there.

Every model exists in three levels of detail, built from the same shapes. The renderer picks one by zoom and by how much is on screen. Shadows always use the coarsest level.

## Music

One tune runs through everything (`THEME` in `tools/music.py`): a fifth up, a half step more, and back down. Every faction plays it with its own instruments, the menu with a piano and a cello. Nothing is recorded or taken from elsewhere: `tools/band.py` computes every string, throat and drum. `python tools/music.py <s|m|r|e|x>` writes the tracks of one piece and takes a few minutes. When the tempo or the number of bars changes, change `LONG` in `src/music.js` too.

## Intro film

Marta tells the story of the second ship. The cut uses the 1536 × 640 CGI film below, two new shots of the ticket
and a new title. The old soundtrack, title and subtitle strip are left out. The original three.js intro tools are in `tools/film.*`.

Use an empty work folder, Blender 5.2, the Python setup for voices plus Pillow, and FFmpeg with libass, x264, VP9, Opus,
Theora and Vorbis. Set `KOKORO` to the model folder and optionally `FFMPEG` to the executable. Fonts on Windows are
Georgia Bold, Impact, Consolas Bold and Segoe UI Semibold. Run from the repository root.

```text
python tools/cgi/intro.py <folder> voice
python tools/cgi/intro.py <folder> score
python tools/cgi/intro.py <folder> mix
python tools/cgi/pass.py <folder>
blender -b --factory-startup -P tools/cgi/ticket.py -- <folder>
python tools/cgi/title.py <folder>
python tools/cgi/edit.py <folder> <cgi-film.mp4>
```

The script and cues are in `intro.py`. Check the gaps after changing the dialogue. Run `voice`, `mix` and the edit again.
Use a fresh `ticket/` after changing the prop or camera. Pass `preview` to `ticket.py` for six test frames.
Copy `intro.ogv` to `godot/assets/film/` and `intro.webm` to `film/`. Keep the MP4 preview and work files outside Git.

## CGI film (trial scene)

`tools/cgi/` builds a scene for Blender 5.2 from code. `forge` makes armour plates, joints, cables and lights, `sentinel` the robot and its march, `hall` and `yard` the sets, `blast` the fire simulation and `shots` the cameras, light and timing. The rest of the film is in `story` and `story2`, with figures of the game (`export.mjs`, `cast`) on stages made of `stage` and people made in `folk`.

1. `blender -b --factory-startup -P tools/cgi/blast.py -- <folder>/blast 160 112` simulates the explosion.
2. `blender -b --factory-startup -P tools/cgi/shots.py -- <folder> a` renders a shot, then `b` and `c`. A stopped run goes on where it was. `<first> <last> <step> <width> <samples>` at the end makes a preview.
3. `python tools/cgi/sound.py <folder>` makes the sound (same Python as `voices.py`).
4. `blender -b --factory-startup -P tools/cgi/cut.py -- <folder> <out.mp4>` puts everything together.

To rebuild the full source film, keep shots a, b and c from above. Run the following in the same folder.
Repeat the `story.py` command for each shot in `SHOTS` in both `story.py` and `story2.py`.

```text
node tools/cgi/export.mjs <folder>/models r_thresh r_tri e_dread e_frig e_guard e_wing e_tank
node tools/cgi/export.mjs <folder>/models m_claw m_brute m_acid m_deep m_col m_lotus s_tank s_worker s_gun s_burn s_fort s_walk
blender -b --factory-startup -P tools/cgi/blast.py -- <folder>/burst 88 60 burst
blender -b --factory-startup -P tools/cgi/story.py -- <folder> <shot>
python tools/cgi/filmsound.py <folder>
blender -b --factory-startup -P tools/cgi/cut.py -- <folder> <cgi-film.mp4> film
```

## Voices

The lines are spoken by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) and then filtered per faction: a radio for the Survivors, a whispering crowd for the Mutants, a growling machine for the Robots, a clear line from orbit for the Elites. To change a line, edit `tools/lines.json` and run `tools/voices.py` for that faction. The script lists what it needs.
