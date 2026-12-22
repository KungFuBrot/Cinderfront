# Cinderfront

A dark real-time strategy game for the browser. The woods eat the cities, the machines eat the woods, and in between people are still alive.

![Battle](docs/battle.jpg)

- **Survivors**: few people, many guns. They get the wrecks of enemy machines running again, tame mutants, and dig in with siege tanks.
- **Mutants**: pick a body and a mutation, and it sprouts anywhere on overgrown ground. Whoever eats the dead grows.
- **Robots**: no supply, only energy. Harvesters devour plants and corpses, assembly lines get faster the longer they build the same machine.

Nine story missions (three per faction), skirmish against the AI on three maps, and a codex of everything you can build.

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
| Ctrl + number | Create a control group |
| Esc | Cancel, pause |

The full list is in the game under "How to play".

## Development

`npm test` checks the rules. How the code is organised: [docs/development.md](docs/development.md).

Built with [three.js](https://threejs.org) (MIT, in `vendor/`). Unit voices spoken by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Sound effects cut from [CC0 recordings](docs/sounds.md), mostly the USC Sound Effects Library.
