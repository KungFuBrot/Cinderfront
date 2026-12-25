# Cinderfront

A dark real-time strategy game for the browser. The woods eat the cities, the machines eat the woods, and in between people are still alive.

![Battle](docs/battle.jpg)

- **Survivors**: people in coats and work boots who use whatever they find. They get wrecks running again, tame mutants, strap missiles to a bear, dig in with siege tanks, and hide traps and towers anywhere on the map.
- **Mutants**: rats, toads, stags, a man who used to be a miner. Twelve different creatures sprout anywhere on overgrown ground, and whoever eats the dead grows.
- **Robots**: a swarm with one mind. The Central Core commands every machine at once. It starts with masses of cheap bodies, and builds its war machines once it has stored enough energy. Its buildings are shot down from orbit, and a black needle burns whatever comes too close. Very late, one silo can fire an atomic bomb.
- **Elites**: the ones who built the mind, lost control of it and fled into space. Cruisers set down their buildings, soldiers land in drop pods, and a cloaked agent marks targets for the fleet.

Main buildings can be raised to three tiers. Every tier opens better units and brings a favour: an ability you can call in again and again, from a tunnel crew to a blackout.

Each faction can build one super unit at a time, in works of its own where you can watch it being put together: a tank with everybody's guns and two squeezed toads on it, a tentacled thing that takes over minds, a giant mech, or a battle cruiser.

Twelve story missions (three per faction), skirmish against the AI on three maps with outposts to fight over (a radio mast, a howitzer, a derrick), an arena where two AIs fight with armies you pick, a proving ground where you can try out and measure every unit and building, a codex of everything you can build, and an intro film that tells how it all came about.

## Play

**[Play in the browser](https://kungfubrot.github.io/Cinderfront/)** (desktop with mouse and keyboard, WebGL 2)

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
| J, K, L | Favours of your main building |
| Ctrl + number | Create a control group |
| Esc | Cancel, pause |

The full list is in the game under "How to play".

## Development

`npm test` checks the rules. How the code is organised: [docs/development.md](docs/development.md).

Built with [three.js](https://threejs.org) (MIT, in `vendor/`). Unit voices spoken by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Sound effects cut from [CC0 recordings](docs/sounds.md), mostly the USC Sound Effects Library.
