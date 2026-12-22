# Development notes

Plain ES modules, no build step, no asset files. Models, textures, sounds and music are generated in code.

## Files

| File | Content |
| --- | --- |
| `src/data.js` | Factions, units, buildings, upgrades, abilities. Balance changes go here. |
| `src/map.js` | Seeded map generator and the three skirmish maps |
| `src/sim.js` | Game rules, 20 ticks per second. No DOM, no three.js, runs in Node. |
| `src/ai.js` | Computer opponent (easy, normal, hard) |
| `src/missions.js` | Nine campaign missions and the session around a match |
| `src/models.js` | Unit and building models with their animation functions |
| `src/render.js` | Drawing: instancing, terrain, fog of war, effects, picking |
| `src/ui.js` | HUD, selection, input, command grid, minimap |
| `src/audio.js` | Synthesised sounds and music |
| `src/main.js` | Menus, start and end of a match, main loop |
| `gallery.html` | All models of a faction: `?f=k|c|o&anim=walk|attack|work` |

Faction prefixes: `k` Cartel, `c` Choir, `o` Conclave, `x` neutral.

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
| `node test/duel.mjs [rounds] [level] [-v]` | AI against AI, prints who wins which matchup |

The bots show that a mission can be won and that no faction is hopeless. They do not show whether it feels fair to a person.

## Graphics quality

Low, Medium and High are chosen by graphics chip and can be changed in the settings. Resolution is a separate setting: Automatic follows the screen and drops when frames take too long, the other values are fixed multiples of the screen resolution.

Every model exists in three levels of detail, built from the same shapes in `src/models.js`. The renderer picks one by zoom and by how much is on screen. Shadows always use the coarsest level.
