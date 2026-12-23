"""Cuts and mixes the recorded sound effects into sfx/sfx.mp3 plus sfx/sfx.json ({name: [[start, seconds], ...]}).

Usage: python tools/sfx.py <folder with the recordings> <folder with synthesised layers>
Recordings: see docs/sounds.md (all CC0). Synthesised layers: node tools/layers.mjs <folder>. Needs numpy and soundfile.
A name that is missing here is synthesised in the browser instead (src/foley.js).
"""
import json, pathlib, sys
import numpy as np, soundfile as sf

SR = 44100
root, synth, here = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), pathlib.Path(__file__).resolve().parent.parent
FILES = sorted(p for p in root.rglob('*') if p.suffix.lower() in ('.flac', '.ogg', '.wav'))
rng = np.random.default_rng(7)

def eq(x, lo=0, hi=0, tilt=None):
    """Soft low cut, high cut and an optional shelf (hertz, factor) above a frequency."""
    n = len(x) * 2
    X = np.fft.rfft(x, n)
    f = np.fft.rfftfreq(n, 1 / SR) + 1e-3
    g = np.ones_like(f)
    if lo: g *= 1 / np.sqrt(1 + (lo / f) ** 6)
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** 6)
    if tilt: g *= 1 + (tilt[1] - 1) / (1 + (tilt[0] / f) ** 2)
    return np.fft.irfft(X * g, n)[:len(x)]

def loud(x):
    """Strongest 60 ms without the lowest bass, the same measure as in src/foley.js."""
    y = eq(x, 120)
    w = int(SR * .06)
    c = np.cumsum(np.concatenate([[0], y ** 2]))
    return np.sqrt((c[w:] - c[:-w]).max() / w) if len(y) > w else np.sqrt((y ** 2).mean() + 1e-12)

def cut(name, at=None, sec=1., v=1., p=1., lo=0, hi=0, out=.35, a=.002, d=None, tilt=None):
    """A piece of a recording, equally loud whatever the source: p = pitch (below 1 is lower), a = fade in, out = share of the length that fades out, d = decay in seconds."""
    f = next((q for q in FILES if name in q.as_posix()), None)
    if f is None: raise SystemExit('missing recording: ' + name)
    r = sf.info(f).samplerate
    x, _ = sf.read(f, dtype='float32', always_2d=True, start=int((at or 0) * r), frames=-1 if at is None else int((sec * p + .3) * r))
    x = x.mean(1).astype(float)
    if at is None:  # small files: start at their first loud moment
        h = max(1, int(r * .004))
        e = np.abs(x[:len(x) // h * h]).reshape(-1, h).max(1)
        x = x[max(0, (int(np.argmax(e > e.max() * .16)) - 1) * h):]
    n = int(min(sec, len(x) / r / p) * SR)
    y = np.interp(np.arange(n) * p * r / SR, np.arange(len(x)), x)
    if p * r > SR * 1.05: y = eq(y, hi=SR * .45)
    y = eq(np.pad(y, (0, 400)), max(lo, 35), hi, tilt)[:n]
    t = np.arange(n) / SR
    y *= np.minimum(1, t / a)
    k = max(1, int(n * out))
    y[-k:] *= np.linspace(1, 0, k) ** 1.6
    if d: y *= np.exp(-t / d)
    return y / (loud(y) + 1e-9) * v

def syn(name, v=1., i=0, sec=None):
    y = np.fromfile(synth / f'{name}-{i}.f32', dtype='<f4').astype(float)
    y = y[:int(sec * SR)] if sec else y
    return y / loud(y) * v

def crack(v=1., d=.006, lo=2200):  # the bright edge that old recordings have lost
    n = int(d * 9 * SR)
    y = eq(rng.standard_normal(n), lo) * np.exp(-np.arange(n) / SR / d)
    return y / (abs(y).max()) * v

def sub(v=1., f0=150, f1=48, d=.22, fd=.05):
    n = int(d * 6 * SR)
    t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / fd)) / SR
    return np.sin(ph) * np.exp(-t / d) * np.minimum(1, t / .003) * v * .65

def mix(sec, *layers, drive=0, air=0, punch=0):
    """layers: sound or (second, sound). drive = overload, air = bright noise that follows the loudness, punch = seconds after which the first blow gives way to the quieter tail."""
    b = np.zeros(int(sec * SR))
    for l in layers:
        t, y = l if isinstance(l, tuple) else (0, l)
        o = int(t * SR)
        y = y[:len(b) - o]
        b[o:o + len(y)] += y
    if air:
        w = int(SR * .006)
        e = np.sqrt(np.convolve(b ** 2, np.ones(w) / w, 'same'))
        b += eq(rng.standard_normal(len(b)), 4200, 13000) * e * air
    if drive: b = np.tanh(b * drive) / np.tanh(drive)
    if punch: b *= .34 + .66 * np.exp(-np.maximum(0, np.arange(len(b)) / SR - punch * .4) / punch)
    k = int(min(.2, sec * .3) * SR)
    b[-k:] *= np.linspace(1, 0, k) ** 1.5
    return b

OGA = lambda pack, n: f'{pack}/{n}.ogg'
hit = lambda n, **k: cut(OGA('sfx_breaking_and_falling', 'bfh1_' + n), **k)
met = lambda n, **k: cut(OGA('100-CC0-wood-metal-SFX', n), **k)
bang = lambda n, **k: cut(OGA('25-CC0-bang-sfx', n), **k)
slime = lambda n, **k: cut(OGA('water-splash-slime-sfx', n), **k)
mud = lambda n, **k: cut(OGA('25-CC0-mud-sfx', f'mud_{n:02d}'), **k)
cr1 = lambda n, **k: cut(OGA('80-CC0-creature-SFX', n), **k)
cr2 = lambda n, **k: cut(OGA('80-CC0-creature-sfx-2', n), **k)

GUN, HOW, ART = 'G33-05', 'R12-36', 'R12-07'  # large gun, 155 mm howitzer, single artillery shots
BIG, BLAST = 'R30-06', 'EXPLReal_Large_explosion'
STEAM, SWISH, SWORD, SPARK, ARC, BOLT = 'Steam_or_fire', 'R26-27', 'R26-32', 'Huge_hissing', 'Electrical_arcing', 'lightning_explosions'
stones = lambda i, t=.25, v=.3: (t, hit(f'rock_falling_0{i}', sec=.9, v=v, p=.8))

# name: (loudness, [versions])
S = {
    # ---- Survivors ----
    'shell': (.52, [mix(2.8, cut(GUN, g, 2.7, .8, .92, tilt=(1500, 1.4)), cut(HOW, h, 2.4, .7, .84), crack(1.5, .008), sub(1.1, 140, 46, .26), (.27, cut('R16-35', .66, .5, .16, .62)), (.55, met('metal_close_01', sec=.5, v=.14, p=.7)), drive=1.5, air=.22, punch=.2) for g, h in ((11.29, 13.55), (18.34, 8.24), (24.99, 38.0))]),
    'impact': (.6, [
        mix(2.9, cut('Heavy_sharp', .03, 1.9, .9, .9), cut(BLAST, .03, 2.8, .7, .95, d=1.6), crack(1.5, .009), sub(1.2, 150, 44, .3), stones(1), stones(3, .7, .22), drive=1.6, air=.3, punch=.2),
        mix(2.9, cut(BIG, 9.76, 2.6, .9, .88), cut('R09-48', 1.14, 2.8, .6, d=1.4), crack(1.5, .009), sub(1.2, 140, 46, .3), stones(9, .3), stones(2, .8, .2), drive=1.6, air=.3, punch=.2),
        mix(2.9, cut(BIG, 24.7, 2.6, .9, .92), cut('Single_heavy', .01, 2.7, .7, .9, d=1.5), crack(1.5, .009), sub(1.2, 160, 45, .3), stones(3, .28), stones(8, .75, .22), drive=1.6, air=.3, punch=.2)]),
    'cannon': (.24, [mix(1.2, cut(ART, t, 1.1, .8, p), bang(b, sec=.8, v=.5, p=.8), crack(1.1, .005), sub(.7, 170, 58, .12), drive=1.3, air=.2, punch=.1) for t, p, b in ((.58, .95, 'cannon_04'), (3.09, .9, 'cannon_02'), (5.9, 1, 'bang_10'), (8.83, .93, 'cannon_01'))]),
    'pop': (.2, [mix(1, bang(b, sec=.9, v=.9, p=.78), crack(.7, .004), sub(.6, 180, 60, .1), stones(s, .08, .25), drive=1.3, air=.15, punch=.08) for b, s in (('bang_02', 4), ('bang_06', 7), ('cannon_03', 8), ('bang_04', 5))]),
    'rivet': (.075, [mix(.3, bang(b, sec=.22, v=.8, p=.9, d=.05), met(m, sec=.2, v=.42, p=.8, d=.05), crack(.35, .002)) for b, m in (('shot_01', 'metal_hit_01'), ('shot_02', 'metal_hit_04'), ('shot_03', 'metal_hit_05'), ('shot_01', 'hammer_04'), ('shot_02', 'metal_sheet_05'))]),
    'broadside': (.1, [mix(.6, bang(b, sec=.55, v=.9, p=p, d=.16), crack(.45, .003), sub(.35, 190, 75, .06)) for b, p in (('bang_08', .9), ('bang_10', .95), ('bang_05', .85), ('cannon_05', .85), ('bang_07', .85))]),
    'harpoon': (.16, [mix(.9, bang(b, sec=.5, v=.7, p=1.05, d=.09), met(m, sec=.5, v=.45, p=.75), (.06, met(k, sec=.5, v=.25, p=.8)), crack(.4, .003)) for b, m, k in (('bang_08', 'metal_spring_01', 'keys_03'), ('bang_10', 'metal_spring_02', 'keys_02'), ('bang_05', 'metal_spring_01', 'keys_07'))]),
    'pierce': (.15, [mix(.6, a, b, crack(.4, .003), sub(.4, 170, 70, .06), drive=1.2) for a, b in ((met('metal_slam_01', sec=.55, v=.7, p=.9), cut('R16-35', .66, .5, .5, .8)), (hit('metal_hit_02', sec=.5, v=.7, p=.8), cut('R16-35', 1.78, .5, .5, .75)), (hit('metal_hit_04', sec=.4, v=.7, p=.8), cut('R16-35', 4.05, .5, .5, .85)))]),
    'clang': (.1, [mix(.45, hit(m, sec=.42, v=.8, p=p, hi=7000), sub(.25, 190, 80, .04)) for m, p in (('metal_hit_02', .85), ('metal_hit_03', .8), ('metal_hit_04', .9), ('metal_hit_05', .85), ('metal_hit_06', .7))] + [mix(.45, met('metal_sheet_05', sec=.4, v=.8, p=.75), sub(.25, 180, 80, .04))]),
    'steam': (.13, [mix(.95, cut(STEAM, t, .9, .9, p, a=.015, lo=300)) for t, p in ((8.02, 1), (9.07, .95), (3.49, 1.05))]),
    'siege': (.22, [mix(2.1, cut('extinguisher_CS', 1.8, 1.5, .22, .9, a=.1), (.38, met('metal_slam_01', sec=.5, v=.7, p=.72)), (.46, cut('R16-35', 1.78, .5, .35, .65)), (.84, cut('Metal_barrel', 23.76, .6, .9, .62)), (.84, sub(.7, 130, 50, .1)), (.95, met('lock_open_01', sec=.6, v=.25, p=.8)), (1.36, met('metal_close_01', sec=.5, v=.75, p=.7)), (1.36, sub(.5, 150, 60, .07)), drive=1.2)]),
    'flame': (.13, [mix(1.5, cut('Flame_thrower', t, 1.5, .8, 1.12, lo=110, a=.2, out=.5, tilt=(900, 2.2)), cut(STEAM, 17.8, 1.4, .16, .7, a=.25, out=.6, lo=500, hi=6000)) for t in (61.5, 64.5, 68, 71.5)]),
    'ignite': (.18, [mix(1.4, cut('Flame_thrower', t, 1.35, .8, 1.15, lo=60, a=.02, tilt=(900, 1.8)), cut('Igniting_gas', g, 1, .5, 1, a=.004), crack(.25, .003)) for t, g in ((6.75, 2.27), (12.0, 6.02))]),
    'die': (.12, [mix(.9, hit(b, sec=.5, v=.8, p=.85), (.05, hit(f, sec=.8, v=.32, p=.85)), sub(.3, 150, 65, .06)) for b, f in (('hit_07', 'metal_falling_01'), ('hit_02', 'metal_falling_02'), ('wood_hit_02', 'metal_falling_05'), ('hit_06', 'metal_falling_03'), ('wood_hit_03', 'metal_falling_01'))]),
    'boom': (.5, [mix(3.2, cut(BIG, t, 3, .9, .86), cut(BLAST, .03, 3, .5, .85, d=1.7), crack(1.3, .008), sub(1.1, 140, 44, .3), (.12, cut('Large_hard_metal', .03, 1, .45, .75)), (.4, cut('Metal_objects', m, 2.4, .26, .7)), stones(3, .5), drive=1.6, air=.25, punch=.24) for t, m in ((3.15, .6), (9.76, 3.1), (24.7, 1.6))]),
    'crash': (.52, [mix(3.2, cut(e, t, 2.6, .8, .85), crack(1.2, .008), sub(1.1, 130, 42, .3), (.05, cut('Large_hard_metal', .03, 1.2, .8, .6)), (.35, cut('Metal_objects', .6, 2.8, .5, .62)), (.62, cut('Metal_barrel', .13, .8, .4, .5)), drive=1.6, air=.2, punch=.25) for e, t in (('Heavy_sharp', .03), ('R09-53', .15))]),
    'boiler': (.56, [mix(3.2, cut('R20-34', .04, 3.1, .9, .95), cut('Heavy_sharp', .03, 1.8, .6), crack(1.4, .008), sub(1, 150, 48, .25), (.08, cut(STEAM, 17.76, 1.6, .4, .7, a=.03)), (.45, cut('Metal_objects', 3.1, 2.4, .32, .75)), drive=1.5, air=.2, punch=.25)]),
    'bombs': (.4, [mix(3, *[(.04 + i * .29, mix(1.3, cut(BIG, (3.15, 9.76, 24.7)[i % 3], 1.2, .8, .95 + .08 * (i % 4), d=.4), crack(.9, .006), sub(.7, 150, 50, .14))) for i in range(6)], drive=1.3, air=.2)]),
    # ---- Mutants ----
    'claw': (.06, [mix(.35, cut(SWISH, w, .2, .4, 1.5), (.03, x)) for w, x in ((2.86, slime('slime_04', sec=.25, v=.8, p=.9)), (5.48, mud(10, sec=.25, v=.8, p=.85)), (10.06, slime('slime_08', sec=.28, v=.8, p=.85)), (11.88, mud(24, sec=.2, v=.8, p=.9)), (13.9, slime('slime_02', sec=.25, v=.8, p=.8)), (16.3, mud(25, sec=.2, v=.8, p=.9)))]),
    'melee': (.06, [mix(.35, hit(h, sec=.3, v=.9, p=.95)) for h in ('hit_06', 'hit_08', 'wood_hit_03')]),
    'smash': (.32, [mix(1.4, hit('hit_07', sec=.7, v=.8, p=.7), cut('Wooden_building', w, .9, .6, .8, d=.35), (.02, hit(r, sec=.9, v=.4, p=.75)), sub(1, 150, 48, .16), crack(.4, .005), drive=1.4) for w, r in ((4.05, 'rock_breaking_01'), (3.78, 'rock_breaking_02'), (4.55, 'rock_falling_02'))]),
    'acid': (.1, [mix(.6, a, b) for a, b in ((cr1('spit_01', sec=.45, v=.5, p=.8), slime('slime_09', sec=.5, v=.7, p=.9)), (cr1('spit_02', sec=.5, v=.5, p=.8), mud(3, sec=.4, v=.7)), (cr1('spit_03', sec=.35, v=.7, p=.75), slime('slime_08', sec=.5, v=.5, p=.8)), (cr2('misc_19', sec=.3, v=.5, p=.8), slime('slime_04', sec=.45, v=.7, p=.8)))]),
    'sizzle': (.07, [mix(.95, slime(s, sec=.5, v=.7, p=.85), (.03, cut(f'steam hisses - Marker #{m}', None, .9, .35, .6, a=.02))) for s, m in (('slime_05', 1), ('slime_08', 2), ('slime_03', 3))]),
    'spore': (.06, [mix(.6, cr2('breath_02', sec=.4, v=.6, p=.8), slime(s, sec=.5, v=.4, p=.7)) for s in ('slime_06', 'bubble_02')]),
    'gore': (.1, [mix(.4, x, sub(.45, 150, 65, .05)) for x in (slime('slime_04', sec=.38, v=.9, p=.8), slime('slime_09', sec=.38, v=.9, p=.95), mud(3, sec=.38, v=.9, p=.9), mud(12, sec=.35, v=.9, p=.8), cr1('eat_02', sec=.3, v=.9, p=.85), mud(8, sec=.3, v=.9, p=.8))]),
    'squish': (.13, [mix(.9, x, (.02, met(b, sec=.25, v=.3, p=.8)), (.03, y), sub(.4, 140, 60, .06)) for x, b, y in (
        (slime('slime_10', sec=.55, v=.7, p=.9), 'wood_cracking_02', cr2('die_02', sec=.7, v=.4, p=.75)), (mud(17, sec=.7, v=.7, p=.9), 'wood_cracking_04', cr2('monster_08', sec=.55, v=.4, p=.72)), (mud(4, sec=.7, v=.7, p=.85), 'wood_cracking_01', cr2('die_03', sec=.7, v=.4, p=.75)),
        (mud(19, sec=.7, v=.7, p=.9), 'wood_cracking_03', cr2('monster_15', sec=.45, v=.4, p=.75)), (slime('slime_03', sec=.6, v=.7, p=.8), 'wood_breaking_01', cr2('monster_10', sec=.5, v=.38, p=.7)))]),
    'burst': (.28, [mix(1.3, slime('splash_04', sec=1.1, v=.7, p=.75), slime('slime_10', sec=.6, v=.7, p=.7), (.02, mud(m, sec=.6, v=.6, p=.75)), sub(1, 190, 50, .12), crack(.3, .004), (.2, slime(s, sec=.8, v=.25, p=.8)), drive=1.4) for m, s in ((3, 'splash_08'), (12, 'splash_13'))]),
    'thud': (.42, [mix(2.4, cr2('stomp_01', sec=.6, v=.7, p=.7), cut('Wooden_building', 4.05, 1, .5, .7, d=.4), (.02, slime('slime_10', sec=.8, v=.5, p=.6)), (.05, g), (.15, slime('splash_04', sec=1.2, v=.25, p=.6)), sub(1.2, 125, 42, .26), drive=1.5) for g in (cut('Mythical', 3.26, 1.9, .5, .85), cut('Panther', 29.1, 2, .45, .9))]),
    'cast_m': (.13, [mix(1.5, cut('alligator_growls', 1.2, 1.4, .9, .9, a=.05), (.1, slime('slime_06', sec=.5, v=.15, p=.7))), mix(1.1, cut('Panther', 20.18, 1, .9, .9, a=.04))]),
    # ---- Robots ----
    'blade': (.11, [mix(.7, cut(SWISH, w, .3, .5, 1.05), (.05, cut(SWORD, h, .5, .6, .72, d=.14)), (.05, sub(.4, 190, 80, .04))) for w, h in ((19.34, 3.42), (13.9, 6.26), (2.86, 15.3), (5.48, 19.85), (11.88, 28.01))]),
    'bolt': (.11, [mix(.5, syn('bolt', .75, i), cut(SPARK, t, .3, .5, .85, d=.06), sub(.3, 180, 75, .05)) for i, t in ((0, .18), (1, .7), (2, 1.3), (3, 2.85))]),
    'zap': (.08, [mix(.45, syn('zap', .5, i), cut(ARC, t, .4, .7, .8, d=.07)) for i, t in ((0, 11.24), (1, 12.77), (2, 23.87), (3, 22.45))]),
    'beam': (.11, [mix(.8, syn('beam', .7, i), cut(ARC, t, .7, .5, .75, d=.2, hi=8000)) for i, t in ((0, 12.77), (1, 11.6), (2, 24.1))]),
    'ray': (.3, [mix(1.9, cut(BOLT, t, 1.8, .9, .95, d=.8), syn('ray', .6, i), crack(.8, .006), sub(.7, 170, 50, .14), drive=1.3, punch=.22) for i, t in ((0, .04), (1, 7.0))]),
    'sweep': (.22, [mix(1.3, syn('sweep', .7, i), cut('G32-10', t, 1.2, .6, .9, a=.04)) for i, t in ((0, 2.6), (1, 14.5))]),
    'shield': (.08, [mix(.45, syn('shield', .8, i), cut(SPARK, t, .3, .35, .7, d=.05)) for i, t in ((0, .4), (1, 1.1), (2, 3.1), (3, 3.6))]),
    'glass': (.09, [mix(.45, hit(g, sec=.4, v=.45, p=.6), hit(h, sec=.3, v=.7, p=.9), sub(.25, 180, 80, .04)) for g, h in (('glass_hit_01', 'hit_08'), ('glass_hit_02', 'metal_hit_04'), ('glass_hit_01', 'metal_hit_02'))]),
    'shatter': (.13, [mix(1.2, hit(g, sec=1.1, v=.7, p=.72), hit('hit_07', sec=.4, v=.6), (.02, cut(ARC, t, .7, .35, .8, d=.18)), sub(.35, 170, 60, .06)) for g, t in (('glass_breaking_01', 11.3), ('glass_breaking_03', 13.0), ('glass_breaking_04', 23.9), ('glass_breaking_06', 22.6))]),
    'collapse': (.46, [mix(3.2, cut(BOLT, t, 2.6, .9, .85, d=1.2), cut('Heavy_sharp', .03, 1.8, .5, .9), crack(1, .008), sub(1, 140, 44, .28), (.08, hit('glass_breaking_04', sec=1.2, v=.4, p=.6)), (.35, hit('glass_breaking_06', sec=1.4, v=.35, p=.55)), (.5, cut('Wooden_building', .1, 2.4, .35, .8)), (.9, hit('glass_falling_02', sec=1.2, v=.2, p=.6)), drive=1.4, air=.15, punch=.28) for t in (.04, 7.0)]),
    'storm': (.26, [mix(4.3, *[(t, mix(1.8, cut(BOLT, s, 1.7, v, p, d=.5), crack(.5 * v, .006))) for t, s, v, p in ((0, .04, 1, 1), (.75, 7.0, .7, 1.1), (1.5, .04, .8, .9), (2.2, 7.0, .9, 1), (2.9, .04, .6, 1.15))], cut('G32-10', 2.6, 4.2, .3, .8, a=.2), drive=1.2)]),
    # ---- interface ----
    'click': (.045, [mix(.12, cut('Metal_clicks', 12.68, .1, 1, .9))]),
    'order': (.035, [mix(.16, met('wood_hit_05', sec=.12, v=1, p=1.1))]),
    'built': (.09, [mix(1.5, cut('Blacksmith', 21.14, .7, .7, .62), (.24, cut('Blacksmith', 8.74, 1.1, .9, .62)))]),
    'sel_s': (.045, [mix(.45, met('metal_close_01', sec=.3, v=.8, p=.9), (.05, cut(STEAM, 8.02, .35, .25, 1.2, a=.02)))]),
    'sel_m': (.045, [mix(.7, cr1('burble_01', sec=.6, v=1, p=.75))]),
}

parts, index = [np.zeros(int(.1 * SR)), .9 * np.sin(np.linspace(0, 6 * np.pi, 66)), np.zeros(int(.5 * SR))], {}  # a click at 0.1 s: the game finds it again and knows how far the mp3 decoder has shifted everything
at = sum(map(len, parts))
for name, (level, L) in S.items():
    for y in L:
        y = y * level / loud(y)
        pk = abs(y).max()
        y = np.tanh(y / .97) * .97 if pk > .97 else y
        index.setdefault(name, []).append([round(at / SR, 4), round(len(y) / SR, 3), round(float(loud(y)), 3)])
        parts += [y, np.zeros(int(.06 * SR))]
        at += len(y) + int(.06 * SR)
out = here / 'sfx'
out.mkdir(exist_ok=True)
sf.write(out / 'sfx.mp3', np.concatenate(parts).astype(np.float32), SR, format='MP3', bitrate_mode='VARIABLE', compression_level=.35)
(out / 'sfx.json').write_text(json.dumps(index, separators=(',', ':')) + '\n', newline='\n')
print(len(index), 'sounds,', sum(map(len, index.values())), 'versions,', round(at / SR), 's,', (out / 'sfx.mp3').stat().st_size // 1024, 'KB')
