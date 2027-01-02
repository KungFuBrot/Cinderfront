# Cinderfront for Windows and Android

The desktop version, made with [Godot](https://godotengine.org) 4.8 (.NET edition) and C#. The browser version in `src/` came first and stays as it is; new things are added here.

## Run

Open this folder in the Godot editor and press F5. Without the editor: `dotnet build`, then `godot --path .`

## How it is organised

| Folder | What |
| --- | --- |
| `core/` | The rules: simulation, computer player, missions, maps. Plain C# without Godot, twenty ticks per second, the same result for the same seed on every machine |
| `data/` | Units, buildings, abilities, texts |
| `net/` | Two players: `Link.cs` the line (UDP, finding each other, STUN), `Lockstep.cs` keeps both matches in step, `Room.cs` the table where they meet. Plain C# without Godot |
| `view/` | Draws a match and never changes it. `View.cs` is the frame, the other parts are named after what they draw |
| `shaders/` | Units, ground, particles, beams |
| `ui/` | Menus, panels, orders, codex, sound |
| `tools/` | Node scripts that write `data/`, `assets/` and `view/Anims.g.cs` from the browser version |
| `tests/` | Plays matches with the browser version and with these rules, and compares both number by number: `dotnet build -c Release`, then `./cmp.sh duel s m cauldron 1 4000 100`. `tests.dll play s1` lets a bot play a mission, `tests.dll map scar` draws a map, `tests.dll watch s m cauldron 1 25` lets two computers fight in the arena and tells when it got going, `tests.dll tapes` plays saved games again, `tests.dll net` plays two players against each other over bad lines, `tests.dll net outside` asks the address services on the internet |

The missions are in `core/Campaign*.cs`, their texts and maps in `data/missions.json`. After changing what somebody says, run `../tools/story.py` to record it again.

Against a friend both machines compute the same match, and only commands travel (`core/Act.cs`). So everything in `core/` has to give the same result on every machine: no `Math.Sin`, no clock, no chance except `Sim.Rand()`, and `ui/` gives its commands through `Hud.Give` only. Once a second both compare a checksum.

All units of one kind are one draw call. Their joints lie in a texture that the shader reads (`Batch` and `Bones` in `view/Models.cs`, `shaders/bones.gdshaderinc`). A row holds whole joints only: what lies outside of a texture is read differently by every graphics chip.

Signs of commands are in `data/glyphs.json`: a tone and a few layers of paths each, painted by `Look.Glyph`. `-- lab icons=m_drake` photographs a model for `assets/icons`.

`view/View.Weather.cs` makes the time of day and the weather. It reads the clock of the match and the map and nothing else, so both players see the same sky. `-- tour "do=...;weather:0,.1,0,.2"` sets hour, clouds, rain and wind for a picture. The rain is made by `../tools/field_audio.py`.

`Lab.cs` and `Tour.cs` are for development: they show a match without a player, or play the whole program from a list of steps, take pictures and measure the frame rate.

After building, run `node tests/mix.mjs [godot-executable]` to check the four audio levels, stereo, dialogue and battle music.
Without a graphics chip, `lazy=1` together with `--fixed-fps 10` lets a tour draw only the pictures it keeps.
The tour uses the dummy audio driver and leaves saved settings alone.

Matches between two people use signal colours: red and blue bands on every unit, painted by the shader where `data/marks.json` says (boxes around the resting model).

## Build the release

Install the export templates of Godot 4.8 .NET, then `godot --headless --path . --export-release Windows build/Cinderfront.exe`. `../tools/release.sh` also packs it.

Android: `../tools/android.sh` builds the app, the comment at its top says what it needs. The app only offers arena, codex, intro film and settings (`Main.Mobile`). To try it on a PC, start `Tour.cs` with `mobile=1`, for example `-- tour mobile=1 w=1560 h=720 out=folder "do=wait:2;shot:home"`; `touch` and `slide` are the fingers.

The [intro film](../docs/development.md#intro-film) in `assets/film` uses Ogg Theora and Vorbis at 1280 × 720, 24 fps.
The browser version comes from the same lossless edit.
