# Cinderfront

A dark real-time strategy game for Windows and the browser. The woods eat the cities, the machines eat the woods, and in between people are still alive.

![Battle](docs/battle.jpg)

- **Survivors**: people in coats and work boots who use whatever they find. They get wrecks running again, tame mutants, strap missiles to a bear, dig in with siege tanks, and hide traps and towers anywhere on the map.
- **Mutants**: rats, toads, stags, a man who used to be a miner. Twelve different creatures sprout anywhere on overgrown ground, and whoever eats the dead grows.
- **Robots**: a swarm with one mind. The Central Core commands every machine at once. It starts with masses of cheap bodies, and builds its war machines once it has stored enough energy. Its buildings are shot down from orbit, and a steel needle burns whatever comes too close. Very late, one silo can fire an atomic bomb.
- **Elites**: the ones who built the mind, lost control of it and fled into space. Cruisers set down their buildings, soldiers land in drop pods, and a cloaked agent marks targets for the fleet. Their flagship and barracks can take off and land somewhere else.

Main buildings can be raised to three tiers. Every tier opens better units, and the second and third each bring a favour: an ability you can call in again and again, from a tunnel crew to a blackout.

Each faction can build one super unit at a time, in works of its own where you can watch it being put together: a tank with everybody's guns and two squeezed toads on it, a dragon that is half forest and half bones, a giant mech, or a battle cruiser.

Story missions for every faction, one against one with a friend (Windows version, same network or internet), skirmish against the AI on maps with outposts to fight over (a radio mast, a derrick), an arena where two AIs fight, with armies you pick or with bases and as much money as you like, saved games to watch again, a proving ground where you can try out and measure every unit and building, a codex of everything you can build, and an intro film that tells how it all came about.

## Play

**[Download for Windows](https://github.com/KungFuBrot/Cinderfront/releases/latest)**: unpack the archive and start `Cinderfront.exe`. The newest version, with large maps and a spoken campaign of sixteen missions, bonus goals and decisions.

**Android app** (arena, codex and intro film for now): the `.apk` on the same page. It is new.

**[Play in the browser](https://kungfubrot.github.io/Cinderfront/)** (desktop with mouse and keyboard, WebGL 2): the earlier version with twelve missions.

To run it locally you need [Node.js](https://nodejs.org) as a small file server:

```
npm start
```

Then open http://localhost:5195.

| Input | Action |
| --- | --- |
| Left click, drag | Select |
| Right click | Move, attack, gather, salvage a wreck, set rally point |
| Letter keys | Command grid at the bottom right |
| J, K | Favours of your main building |
| Ctrl + number | Create a control group |
| Esc | Cancel, pause |

The full list is in the game under "How to play".

## Development

The Windows version is made with Godot and C#, see [godot/README.md](godot/README.md). The rest of this section is about the browser version.

`npm test` checks the rules. What the game is meant to be: [docs/SPEC.md](docs/SPEC.md). How the code is organised: [docs/development.md](docs/development.md).

Built with [three.js](https://threejs.org) (MIT, in `vendor/`) and [Godot](https://godotengine.org) (MIT). Voices spoken by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Sound effects made from [CC0 recordings](docs/sounds.md), mostly the USC Sound Effects Library.
