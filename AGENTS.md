# Working on Cinderfront

Real-time strategy game in two versions that share models, texts and rules.

| Version | Where | State |
| --- | --- | --- |
| Godot 4.8 .NET, C# (Windows, Android) | `godot/` | Main version, new things go here |
| Browser, three.js, plain ES modules, no build step | `src/` | Kept as it is, fixes only. Its models and data are still the source for the Godot version |

## Read first, only what you need

- [docs/SPEC.md](docs/SPEC.md): what the game is, and decisions that stand
- [docs/development.md](docs/development.md): file map, rules of the factions, looks, tests, music, films
- [godot/README.md](godot/README.md): layout, tests and release of the Godot version
- [docs/sounds.md](docs/sounds.md): sound effects and their sources

## Commands

| Command | Purpose |
| --- | --- |
| `npm start` | Browser version on http://localhost:5195 |
| `npm test` | Rules and saved games, run after every change |
| `node test/missions.mjs [id]` | A bot plays the campaign |
| `node test/range.mjs [s\|m\|r\|e]` | Every unit through the same test, after balance changes |
| `cd godot && dotnet build && godot --path .` | Godot version |
| `cd godot/tests && dotnet build -c Release && ./cmp.sh duel s m cauldron 1 4000 100` | Both versions still follow the same rules |

## Rules

- A push to `master` publishes the website. Push and release only after the owner has said yes.
- The simulation (`src/sim*`, `godot/core/`) reads nothing from the renderer and uses only its own seeded random numbers. In `godot/core/` also no `Math.Sin` and no clock: two machines have to compute the same match.
- When a published rule or number changes, raise `RULES` in `src/data.js` and `Version` in `godot/core/Rules.cs`.
- After changing a model, export it for Godot again (`godot/tools/`). A model can be the base of another one, so export all of them.
- Bots do not click and do not look at the screen. Check controls and pictures by hand too.
- Measure balance over many matches (36 or more per setting). A dozen says nothing.
- Integrated graphics chips are the yardstick for speed. Compare old and new back to back.
- One statement per line, lines up to about 140 characters. Never put a `//` comment inside a long one-line statement.
- Tests bind to loopback only, otherwise Windows shows a firewall prompt.
- No private data in tracked files or packages: no folder paths of a computer, names, addresses, mail or keys. Tools take paths from arguments or variables.
- Docs are English and short. When behaviour changes, update `docs/SPEC.md` in the same change.
