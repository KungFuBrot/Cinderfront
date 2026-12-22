# Cinderfront

A dark steampunk real-time strategy game for the browser. Three factions fight over Varn, a dying mining world with something asleep in its core.

![Battle](docs/battle.jpg)

- **Iron Cartel**: steam, steel and gun lines. Boilers feed the workshops through pipes, and explode when they are hit.
- **Pale Choir**: a fungal swarm on spreading mycelium. Turns the dead into ore and fuses its wounded into something bigger.
- **Conclave of Silence**: few, expensive, shielded machines. Warps in troops, steps back in time and freezes buildings.

Nine story missions (three per faction), seven units each, skirmish against the AI on three maps, and a codex of everything you can build.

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
| Right click | Move, attack, gather, set rally point |
| Letter keys | Command grid at the bottom right |
| Ctrl + number | Create a control group |
| Esc | Cancel, pause |

The full list is in the game under "How to play".

## Development

`npm test` checks the rules. How the code is organised: [docs/development.md](docs/development.md).

Built with [three.js](https://threejs.org) (MIT, in `vendor/`). Unit voices spoken by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0). Sound effects cut from [CC0 recordings](docs/sounds.md), mostly the USC Sound Effects Library.
