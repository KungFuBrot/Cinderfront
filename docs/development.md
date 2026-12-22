# Development notes

Plain ES modules, no build step. Models, textures, sounds and music are generated in code. The only asset files are the unit voices and most sound effects.

## Files

| File | Content |
| --- | --- |
| `src/data.js` | Factions, units, buildings, upgrades, abilities. Balance changes go here. |
| `src/map.js` | Seeded map generator and the three skirmish maps |
| `src/sim.js` | Game rules, 20 ticks per second. No DOM, no three.js, runs in Node. |
| `src/ai.js` | Computer opponent (easy, normal, hard) |
| `src/missions.js` | Nine campaign missions and the session around a match |
| `src/models.js` | Unit and building models with their animation functions |
| `src/flesh.js` | Living skin of the Choir: melts the shapes of a model into one mesh that bends with the skeleton |
| `src/render.js` | Drawing: instancing, terrain, fog of war, effects, picking |
| `src/ui.js` | HUD, selection, input, command grid, minimap |
| `src/codex.js` | Codex: texts, numbers and moving models of all units and buildings |
| `src/foley.js` | Synthesised sound effects: used where there is no recording, and for all if the recordings cannot be loaded |
| `src/foley.worker.js` | Computes them in the background after the page has loaded |
| `src/audio.js` | Mixer (distance, crowds, heavy blows push the rest aside) and music |
| `src/voice.js` | When units speak, and how rarely |
| `voice/` | Unit voices, one mp3 and one index per faction |
| `sfx/` | Recorded sound effects in one mp3 with an index. Sources and how to rebuild it: [sounds.md](sounds.md) |
| `tools/` | `lines.json` holds the spoken lines, `voices.py` turns them into `voice/`. `sfx.py` and `layers.mjs` build `sfx/`. |
| `src/main.js` | Menus, start and end of a match, main loop |
| `gallery.html` | All models of a faction: `?f=k|c|o&anim=walk|attack|work|siege` |

Faction prefixes: `k` Cartel, `c` Choir, `o` Conclave, `x` neutral.

## Faction rules

The numbers are in `STEAM`, `FLESH` and `TIME` at the top of `src/data.js`, the rules in `src/sim.js`.

- **Steam** (`plumb`, `blast`): finished Cartel buildings with a gap of up to 5 cells are joined by pipes. Pressure = boilers / workshops of that network, at most 1. Badly damaged boilers leak until they are repaired or explode.
- **Biomass** (`digest`, `fuse`): `sim.remains` holds the fallen. Mycelium turns them into ore, wounded Choir units eat them elsewhere when no longer fighting. Fused units become a `c_amal`, which cannot be trained.
- **Time** (`rewind`, `lock` in `cast`): Conclave warriors note place and health twice per second in `u.past`. A locked building uses the same `stasis` field as frozen units.

## Rules worth keeping

- Player, AI and missions use the same commands (`order`, `orderBuild`, `train`, `ability` and so on).
- The simulation never reads anything from the renderer, and it only uses its own seeded random numbers.
- Units may have abilities, there are no heroes. Named characters only speak.
- All game text is English.

## Tests

| Command | Purpose |
| --- | --- |
| `node test/sim.mjs` | Rules, data, and whether every map is walkable (seconds) |
| `node test/missions.mjs [id ...] [-v]` | A bot plays the campaign missions |
| `node test/duel.mjs [rounds] [level] [pair=ko] [-v]` | AI against AI, prints who wins which matchup |

The bots show that a mission can be won and that no faction is hopeless. They do not show whether it feels fair to a person.

## Graphics quality

Low, Medium and High are chosen by graphics chip and can be changed in the settings. Resolution is a separate setting: Automatic follows the screen and drops when frames take too long, the other values are fixed multiples of the screen resolution.

Every model exists in three levels of detail, built from the same shapes in `src/models.js`. The renderer picks one by zoom and by how much is on screen. Shadows always use the coarsest level.

## Voices

The lines are spoken by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) and then filtered per faction: a radio for the Cartel, a whispering crowd for the Choir, a clockwork hall for the Conclave. To change a line, edit `tools/lines.json` and run `tools/voices.py` for that faction. The script lists what it needs.
