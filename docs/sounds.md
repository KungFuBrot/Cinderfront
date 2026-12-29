# Sound effects

`sfx/sfx.mp3` holds all effects in one file, `sfx/sfx.json` says where each version starts. `tools/forge.py` builds both, for the browser and for Godot (about 20 seconds). Every sound is one short function in it: layers of real recordings, noise and simulated things that swing. The tools for that are in `tools/bench.py`, among them a tight steel cable (lasers), creaking wood, jet engines and servos.

```
python tools/forge.py
```

Godot also uses `python tools/field_audio.py` (NumPy, SciPy and SoundFile). It cuts steps, tracks, thrust, wingbeats and deliveries
from the same sources into `movement.tape` and `movement.json`. It arranges the menu theme for three results and mixes a 22-second
stereo loop for each landscape. All outputs go into `godot/assets/sound/`. The browser files stay unchanged.

The effects slider controls the landscape and voices too. The music slider controls both layers of the score and the ending.
In a Godot tour, `listen` reports the stereo levels and `mix` reports battle intensity, mouth movement and the story position.

Rules that have proved useful:

- Every faction passes its sounds through a body of its own: iron plate (Survivors), a hollow trunk (Mutants), a steel hull (Robots), a clean shell (Elites).
- Nothing may rattle between 14 and 70 times a second unless it is a gun: that sounds like a broken loudspeaker.
- The room is not part of the files. Both versions add the same valley while they play, more of it the further away something is.

`tools/takes.mp3` is the raw material: cuts of the recordings below. To cut them again, put the recordings into one folder (archives unpacked, spaces in file names replaced by `_`) and run `python tools/takes.py <folder>`.

## Sources

All recordings are CC0 1.0 (public domain dedication). Naming them is not required, but deserved.

**USC Sound Effects Library**, digitised by Craig Smith, from the Internet Archive (FLAC files):

- [GOLD TAPE 32 Electricity](https://archive.org/details/GOLD_TAPE_32_Electricity): G32-10-Massive Electrical Discharges; G32-08-Buzzing Sparks
- [GOLD TAPE 33 Explosions and War](https://archive.org/details/GOLD_TAPE_33_Explosions_and_War): G33-05-Large Gun Firing; G33-16-Explosion with Metallic Debris; G33-18-Explosion with Debris; G33-02 37mm Anti-Tank Gun; G33-25-Bazooka
- [Red Library Explosions](https://archive.org/details/Red_Library_Explosions): R09-48-Huge Explosion with Wood and Sand Debris; R09-49-Short Explosion with Debris; R09-53-Huge Explosion; R11-53-Explosive Blast; R20-34-Steam Engine Explodes; R29-33-Large Explosion with Metal and Glass Debris; R30-06-Big Crisp Explosions
- [Red Library Guns Artillery](https://archive.org/details/Red_Library_Guns_Artillery): R12-07-Artillery Single Shots; R12-36-155mm Howitzer Fires; R12-38-Large Artillery Gun; R12-37-75mm Gun Firing; R12-28-Cannon Shot and Whistling; R12-12-Large Gun in Metal Bunker
- [Red Library Metal](https://archive.org/details/Red_Library_Metal): R08-55-Metal Clanks; R15-05-Clanging Metal; R16-35-Metal Thump; R27-37-Metal Clanks and Hits
- [Red Library Sci-Fi](https://archive.org/details/Red_Library_Sci-Fi): R02-19-Ray Gun and Explosion
- [Red Library Weapons Swords](https://archive.org/details/Red_Library_Weapons_Swords): R26-27-Sword Whooshes; R26-32-Single Sword Hits; R27-03-Large Sword Rings
- [SSE Library AIR](https://archive.org/details/SSE_Library_AIR): AIRBrst Carbon dioxide fire extinguisher; AIRBrst Steam or fire extinguisher blasts
- [SSE Library CREATURES](https://archive.org/details/SSE_Library_CREATURES): CREADrgn Dragon spits fire; breathy roar; gas jet; CREADrgn Dragon spits flame; CREAMnstr Panther growl slowed down to create a monster; CREABeast Mythical beast groans and screams; CREADino Large alligator growls; dinosaur or monster
- [SSE Library DESTRUCTION](https://archive.org/details/SSE_Library_DESTRUCTION): DESTRClpse Wooden building collapses quickly
- [SSE Library ELECTRICITY](https://archive.org/details/SSE_Library_ELECTRICITY): ELECSprk Huge hissing electric sparks nearby; ELECSprk Loud electrical effect; sparks and hum; ELECZap Machine made electrical lightning explosions; ELECArc Electrical arcing and sparking
- [SSE Library EXPLOSIONS](https://archive.org/details/SSE_Library_EXPLOSIONS): EXPLReal Heavy sharp explosion with reverb; EXPLReal Large explosion with debris; EXPLReal Napalm bomb explosion; EXPLReal Single heavy explosions 1
- [SSE Library FIRE](https://archive.org/details/SSE_Library_FIRE): FIREBrst Flame thrower; FIREGas Igniting gas jets; trike and gas flame; FIREWhsh Flare whoosh
- [SSE Library GLASS](https://archive.org/details/SSE_Library_GLASS): GLASBrk Small & medium glass breaking; many takes; GLASCrsh Small glass breaks
- [SSE Library MECHANICAL](https://archive.org/details/SSE_Library_MECHANICAL): MECHClik Metal clicks; several takes
- [SSE Library METAL](https://archive.org/details/SSE_Library_METAL): METLImpt Metal objects hitting and fall; METLCrsh Large hard metal crash; optical; METLImpt Metal barrel being hit with wooden hammer;; METLImpt Blacksmith hitting anvil with hammer; two

**OpenGameArt**:

- rubberduck: [breaking, falling, hit](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx), [metal and wood](https://opengameart.org/content/100-cc0-metal-and-wood-sfx), [water, splash, slime](https://opengameart.org/content/40-cc0-water-splash-slime-sfx), [mud](https://opengameart.org/content/25-cc0-mud-sfx), [bangs](https://opengameart.org/content/25-cc0-bang-firework-sfx), creatures [1](https://opengameart.org/content/80-cc0-creature-sfx) and [2](https://opengameart.org/content/80-cc0-creture-sfx-2)
- bart: [steam release sounds](https://opengameart.org/content/steam-release-sounds)
