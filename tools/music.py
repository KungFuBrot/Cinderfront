"""The score. One tune runs through everything: a fifth up, a half step more, and back down. Every faction plays it in its own way.

python tools/music.py <s|m|r|e|x> [folder]   (needs numpy, scipy, soundfile)
Writes music/<piece>.mp3 (calm: while you build) and music/<piece>2.mp3 (battle, laid on top of it), both of the same length, endless.
x is the menu, it has no battle. Parts of eight bars: groove, theme, faction, quiet, everybody.
"""
import pathlib, sys
import numpy as np, soundfile as sf
import band as Z
from band import SR, Desk, acid, bell, bone, boom, bowed, brass, chirps, choir, clap, clean, cymbal, drum, ebass, embers, flute, grind, growl, hat, kick, \
    lead, marimba, master, metal, organ, pad, piano, pluck, power, rise, shake, sitar, slide, snare, spic, taiko, tick, timbale, tom, wind

rnd = np.random.default_rng(3)
# The tune over eight bars: (beat, length, semitones above the root), and the chords under it
THEME = [(0, 1.5, 0), (1.5, .5, 7), (2, 2, 8), (4, 1.5, 3), (5.5, .5, 5), (6, 2, 2), (8, 3, 0), (11, 1, -2), (12, 4, 0),
         (16, 1.5, 0), (17.5, .5, 7), (18, 2, 8), (20, 1.5, 10), (21.5, .5, 8), (22, 2, 7), (24, 2, 5), (26, 2, 3), (28, 4, 2)]
MIN, MAJ = (0, 3, 7), (0, 4, 7)
D, C, BB, GM, F, A, EB = (0, MIN), (-2, MAJ), (-4, MAJ), (5, MIN), (3, MAJ), (7, MAJ), (1, MAJ)
HOME = [D, C, BB, GM, D, F, GM, A]


def tones(ch, lo, n=3, root=50):
    """n notes of the chord, close together, from lo upwards"""
    l = sorted({root + ch[0] + k + 12 * o for k in ch[1] for o in range(-4, 5)})
    return [m for m in l if m >= lo][:n]


class Piece:
    def __init__(self, bpm, root, room=2.8, dark=3200, bars=40):
        self.b, self.root, self.bars = 60 / bpm, root, bars
        self.len = bars * 4 * self.b
        self.calm, self.war = (Desk(self.len, 7, room, dark) for _ in range(2))
        self.desk = self.calm

    def on(self, desk):
        self.desk = desk
        return self

    def put(self, x, bar, beat=0., g=1., pan=0., send=.25, loose=.006):
        self.desk.add(x, (bar * 4 + beat) * self.b + rnd.normal() * loose, g * (1 + rnd.normal() * .05), pan, send)

    def tune(self, f, bar, up=0, part=(0, 32), **o):
        """f(note, seconds, note before) for every note of the theme"""
        old = None
        for at, l, n in THEME:
            if part[0] <= at < part[1]:
                m = self.root + n + up
                self.put(f(m, l * self.b, old), bar, at, **o)
                old = m

    def grid(self, pattern, f, bars, steps=16, **o):
        for bar in bars:
            for i, c in enumerate(pattern):
                if c not in '. ':
                    v = {'x': .75, 'X': 1., 'o': .5, '-': .3}[c]
                    self.put(f(v, bar, i), bar, i * 4 / steps, **o)


def survivors():
    """A dusty groove at the end of the world: a finger on the bass, a guitar with a long echo, another one that talks through a wah. 96 beats, a little swing."""
    p = Piece(96, 50, 2.1, 4600, 48)
    b, G7 = p.b, (5, MAJ)
    song = [D, D, D, D, D, D, C, D] + [D, D, G7, G7, BB, C, D, D] + [BB, BB, F, F, GM, GM, A, A] + [D, D, BB, BB, GM, GM, A, A] + [D, D, G7, G7, BB, C, D, D] + HOME
    sw = lambda x: x + (.045 if round(x * 4) % 2 else 0)
    low = lambda ch: 38 + ch[0] + (12 if ch[0] < -4 else 0)
    R1 = ((0, .62, 0), (.75, .2, 0), (1.5, .4, 3), (2, .42, 5), (2.5, .2, 0), (2.75, .2, -2), (3, .4, 0), (3.5, .42, -5))
    R2 = ((0, .62, 0), (.75, .2, 12), (1.5, .24, 10), (1.75, .2, 7), (2, .5, 5), (2.75, .2, 6), (3, .4, 5), (3.5, .42, 3))
    LEAD = [(1.5, .5, 7, None), (2, 1.25, 10, 8), (3.25, .25, 7, None), (3.5, .5, 5, None), (4, 2.6, 3, 2), (7, .5, 0, None), (7.5, .5, 3, None), (8, 1, 5, 3), (9, .5, 6, None), (9.5, .5, 5, None), (10, 1.5, 3, 5),
            (11.5, .5, 0, None), (12, 3.2, 0, -2), (17.5, .5, 7, None), (18, 1.5, 12, 10), (19.5, .5, 10, None), (20, .75, 12, None), (20.75, .25, 10, None), (21, .5, 7, None), (21.5, 2.2, 5, 3), (24, 1, 3, None),
            (25, .5, 5, None), (25.5, .5, 3, None), (26, 1, 0, None), (27, .5, -2, None), (27.5, .5, 0, None), (28, 3.8, 0, -2)]
    SOLO = [(0, 1.5, 12, 10), (1.5, .25, 15, None), (1.75, .25, 12, None), (2, .5, 10, None), (2.5, 1.4, 7, 5), (4.5, .5, 5, None), (5, .5, 7, None), (5.5, 2.3, 10, 9), (8, .5, 12, None), (8.5, .25, 14, None), (8.75, 1.2, 15, 14),
            (10, .5, 14, None), (10.5, .5, 12, None), (11, 1, 9, None), (12, .75, 12, 9), (12.75, .25, 9, None), (13, .5, 7, None), (13.5, 2.3, 5, 3), (16, 1, 15, 14), (17, .5, 12, None), (17.5, .5, 10, None), (18, 1.8, 8, 10),
            (20, .5, 10, None), (20.5, .5, 12, None), (21, .25, 14, None), (21.25, .25, 15, None), (21.5, 2.3, 17, 15), (24, .5, 15, None), (24.5, .5, 12, None), (25, .5, 10, None), (25.5, .5, 7, None), (26, .75, 10, 8), (26.75, .25, 7, None),
            (27, .5, 5, None), (27.5, .5, 3, None), (28, 3.6, 0, 3)]
    p.desk.add(np.resize(wind(p.len / 2, .3), p.calm.n), 0, .16, -.2, .2)
    for i, ch in enumerate(song):
        T, still = tones(ch, 57, 5), 24 <= i < 32
        riff = R2 if i % 4 == 3 else R1
        for s, l, n in riff if not still else ((0, 1.8, 0), (2.5, 1.2, 7)):
            if s >= 2.5 and i % 8 == 7 and not still:
                continue
            p.put(ebass(low(ch) + n, l * b, .8 if s == 0 else .62), i, sw(s), .56, 0, .03, .003)
        # the echo guitar: three notes, and what the hills make of them
        for s, n in (((.5, 2), (1.25, 3), (2, 4)) if i % 2 == 0 else ((.5, 4), (1.25, 2), (3, 1))):
            x = clean(T[n], 1.7, .6)
            for k in range(4):
                p.put(x * .52 ** k, i, sw(s) + k * .75, .24, (-.55, .6, -.35, .4)[k], .35)
        for k, m in enumerate(tones(ch, 50, 3)):
            if i % 2 == 0 or song[i - 1] != ch:
                p.put(pad(m, (8.2 if i % 2 == 0 and song[(i + 1) % 48] == ch else 4.2) * b, .5, .16 + .1 * still, .9), i, 0, .15, k * .55 - .55, .5)
        if 16 <= i < 24 or i >= 40:
            for s, l in ((.5, .3), (1.5, .55), (2.5, .3), (3.25, .3)):
                for k, m in enumerate(tones(ch, 60, 3)):
                    p.put(organ(m, l * b, .62), i, sw(s), .17, .35 + k * .08, .22)
    sing = lambda notes, bar, up, g, pan=.18, v=.8: [p.put(lead(62 + n + up, l * b * 1.04, None if f is None else 62 + f + up, v), bar, sw(at), g, pan, .42) for at, l, n, f in notes]
    sing(LEAD, 8, 0, .34)
    sing(SOLO, 32, 0, .32)
    p.tune(lambda m, d, old: slide(m + 12, max(d * 1.25, .5), -2 if old is None else np.clip(old - m, -3, 3)), 16, g=.3, pan=-.3, send=.55)
    p.tune(lambda m, d, old: lead(m + 12, d * 1.05, None if old is None else m + 12 + float(np.clip(old - m, -2, 2)), .8, .4), 40, g=.3, pan=.18, send=.42)
    for i, s, n, f in ((24, 1, 12, 10), (25, 2, 7, None), (26, 1, 15, 14), (27, 1.5, 10, None), (28, 1, 12, 10), (29, 2, 8, 7), (30, .5, 9, 7), (31, .5, 4, 2)):  # alone on the roof
        x = slide(62 + n, 3.4 * b, -2 if f is None else f - n)
        for k in range(3):
            p.put(x * .5 ** k, i, s + k * 1.5, .24, (.4, -.5, .2)[k], .7)
    beat = [i for i in range(48) if not 24 <= i < 31]
    p.grid('X......x..x.....', lambda v, i, s: kick(v), beat, g=.42, send=.04)
    p.grid('....x..-.-..x..-', lambda v, i, s: snare(v, .13), beat, g=.27, pan=-.05, send=.22)
    p.grid('x-o-x-o-x-o-x-oo', lambda v, i, s: hat(v), beat, g=.3, pan=.35, send=.06)
    p.grid('......o.......o.', lambda v, i, s: hat(v, True), beat, g=.17, pan=.35, send=.1)
    p.grid('-.o.-.o.-.o.-.o.', lambda v, i, s: shake(v), range(48), g=.3, pan=-.4)
    p.grid('..........o..x.x', lambda v, i, s: timbale(v, (s * 5) % 7 - 3), range(3, 48, 4), g=.24, pan=-.5, send=.4)
    # battle: the amplifiers go up, and the drummer finds the big sticks
    p.on(p.war)
    every = range(48)
    for i, ch in enumerate(song):
        for s, l, n in R2 if i % 4 == 3 else R1:
            for side in (-1, 1):
                p.put(power(low(ch) + n, max(l * b, .16), l < .3, side), i, sw(s), .29 if l > .3 else .23, side * .75, .06, .004)
        if i % 4 == 0:
            for m in tones(ch, 50, 3):
                for s, l in ((0, .35), (.75, .2), (1.5, 1.6)):
                    p.put(brass(m, l * b, .95, 3, .02, .1), i, s, .24, (m - 56) * .07, .3)
        if i % 8 == 7:
            for s in range(8):
                p.put(tom(.55 + s * .06, 8 - s * 1.6), i, 2 + s / 4, .5, .6 - s * .17, .25)
        if i % 8 == 0:
            p.put(cymbal(1), i, 0, .5, .3, .3)
            p.put(boom(.9), i, 0, .5, 0, .2)
    p.grid('X..x..X..xX...x.', lambda v, i, s: kick(v, .4), every, g=.62, send=.05)
    p.grid('....X..o....X..o', lambda v, i, s: snare(v), every, g=.5, pan=-.05, send=.22)
    p.grid('....x.......x...', lambda v, i, s: clap(v), every, g=.3, pan=.1, send=.3)
    p.grid('x.x.x.x.x.x.x.x.', lambda v, i, s: metal(v, 2600, .25, 22, 8), every, g=.15, pan=-.45, send=.1)
    p.grid('..x.....x..x....', lambda v, i, s: timbale(v, (s * 3) % 8 - 2), range(1, 48, 2), g=.26, pan=.5, send=.3)
    sing([(at, l, n, f) for at, l, n, f in SOLO], 16, 0, .22, -.1)
    p.tune(lambda m, d, o: power(m, d * 1.02, False, 1), 40, up=0, g=.22, pan=.15, send=.3)
    return p, .105, .15


def mutants():
    """The wood at night: wooden bars, a flute, drums under bare hands. It is beautiful, and it knows that you are there. 76 beats, twelve eighths to the bar."""
    p = Piece(76, 50, 4.0, 3400)
    b = p.b
    E7 = (1, MAJ)
    song = [D, D, C, D, D, D, E7, D] + HOME + [GM, GM, D, D, E7, E7, D, D] + [D, E7, D, E7, D, D, C, E7] + HOME
    low = lambda ch: 38 + ch[0] + (12 if ch[0] < -4 else 0)
    p.desk.add(np.resize(wind(p.len / 2, .5, 240, 1200), p.calm.n), 0, .2, -.2, .3)
    p.desk.add(chirps(p.len, 1, 3400, .9), 0, .8, .5, .5)
    p.desk.add(chirps(p.len, 1, 2300, .5), 0, .7, -.6, .6)
    for i, ch in enumerate(song):
        T, still = tones(ch, 57, 5), 24 <= i < 32
        run = (0, 2, 1, 3, 2, 4, 1, 3, 2, 4, 3, 1) if i % 2 == 0 else (0, 3, 2, 4, 3, 1, 2, 4, 1, 3, 2, 0)
        for s, n in enumerate(run):  # two players who never quite meet
            if still and s % 3:
                continue
            p.put(marimba(T[n], 1.3, .8 if s % 3 == 0 else .5), i, s / 3, .3, -.4, .4)
            if i >= 8 and s % 2 == 0:
                p.put(marimba(T[(n + 2) % 5] + 12, 1, .4), i, s / 3 + 1 / 6, .2, .5, .5)
        p.put(choir(low(ch), 4.3 * b, .5, 'mm', 5, .9, 1.1, .3), i, 0, .36, -.1, .4)
        p.put(ebass(low(ch), 1.6 * b, .6, 1.1), i, 0, .4, 0, .06)
        p.put(ebass(low(ch) + 7, .8 * b, .45, 1.1), i, 2.67, .3, 0, .06)
        if i % 2 == 0:
            for k, m in enumerate(tones(ch, 62, 3)):
                p.put(bowed(m, (8.2 if song[(i + 1) % 40] == ch else 4.2) * b, .22, 6, 1.4, 1.6), i, 0, .12, k * .6 - .6, .7)
    pipe = lambda up, v=.6: lambda m, d, old: flute(m + up, d * 1.05, v, None if old is None or abs(old - m) > 4 else old + up)
    p.tune(pipe(24), 8, g=.34, pan=.2, send=.7)
    p.tune(pipe(24), 32, g=.34, pan=.2, send=.7)
    p.tune(lambda m, d, o: choir(m + 12, d * 1.1, .5, 'oo', 7, .25, .5), 32, g=.24, pan=-.25, send=.8)
    for i, s, l, n, f in ((16, .5, 2.2, 12, 10), (17, 0, 1, 10, None), (17, 1, 2.6, 7, 8), (18, 1, 1, 5, None), (18, 2, 1.8, 8, 7), (19, .5, 3, 7, None), (20, .5, 1.5, 13, 12), (20, 2, 2, 12, None), (21, .67, 2.6, 8, 10), (22, .5, 1.2, 7, None), (22, 2, 1.8, 5, None), (23, 0, 3.4, 0, 1),
                          (25, 1, 2.4, 13, 12), (27, 1, 2.4, 8, 10), (29, .5, 3, 12, 13), (31, 0, 3, 1, 3)):
        x = flute(62 + n, l * b, .6, None if f is None else 62 + f)
        for k in range(2):
            p.put(x * .4 ** k, i, s + k, .32, (-.25, .5)[k], .75)
    hands = [i for i in range(40) if not 24 <= i < 30]
    p.grid('X..x.ox..x.o', lambda v, i, s: drum(74, .6, .5, 24, 7, .5, 1200) * v, hands, 12, g=.34, pan=-.15, send=.25)
    p.grid('..o.x..o.xx.', lambda v, i, s: drum(150, .35, .3, 30, 12, .6, 2400) * v, hands, 12, g=.24, pan=.35, send=.25)
    p.grid('oxoxoxoxoxox', lambda v, i, s: shake(v), hands, 12, g=.2, pan=.5)
    p.grid('o..-....o.-.', lambda v, i, s: bone(v, rnd.integers(-3, 6)), range(4, 40), 12, g=.16, pan=.6, send=.4)
    # battle: skins, strings, and all of them shout
    p.on(p.war)
    every = range(40)
    p.grid('X..x..X..x.x', lambda v, i, s: taiko(v, 0), every, 12, g=.62, pan=-.12, send=.25)
    p.grid('..x.xx..x.xx', lambda v, i, s: tom(v, (s * 5) % 7), every, 12, g=.44, pan=.35, send=.25)
    p.grid('x-ox-ox-ox-o', lambda v, i, s: bone(v, (s * 7) % 5 - 2), every, 12, g=.28, pan=-.5, send=.2)
    p.grid('X.....X.....', lambda v, i, s: kick(v), every, 12, g=.5, send=.05)
    p.grid('...x.....x..', lambda v, i, s: clap(v), every, 12, g=.24, pan=.2, send=.4)
    for i, ch in enumerate(song):
        T = tones(ch, 50, 4)
        for s in range(12):
            p.put(spic(T[(0, 0, 1, 0, 2, 0, 1, 0, 3, 2, 1, 0)[s]], .95 if s % 3 == 0 else .6), i, s / 3, .48, -.4, .25)
        for s, v in ((0, 1), (1, .7), (2, 1), (3, .7), (3.67, .8)):
            p.put(growl(low(ch) - 12, .7 * b, v), i, s - .05, .26, 0, .1)
            p.put(bowed(low(ch), .34, v, 5, .01, .2, 0) * np.exp(-Z.t_(.34) * 4), i, s, .6, .25, .15)
        if i % 2:
            for s in (2, 2.67, 3.33):
                for m in tones(ch, 57, 3):
                    p.put(choir(m, .32, 1, 'ah', 9, .02, .14, .25, -1), i, s, .3, (m - 60) * .08, .45)
        if i % 4 == 3:
            for s in range(6):
                p.put(taiko(.6 + s * .08, 8 - s), i, 2 + s / 3, .45, .5 - s * .2, .3)
        if i % 8 == 0:
            p.put(boom(1), i, 0, .6, 0, .3)
            p.put(cymbal(.9), i, 0, .35, .2, .4)
        if i % 8 == 7:
            p.put(rise(4 * b, .8, 200, 3000), i, 0, .35, 0, .4)
    for start in (8, 32):
        p.tune(lambda m, d, o: choir(m, d * 1.02, 1, 'ah', 9, .06, .2, .2), start, g=.4, send=.5)
        p.tune(lambda m, d, o: brass(m - 12, d, .9, 4), start, g=.42, pan=.1, send=.35)
    p.tune(lambda m, d, o: bowed(m, d, .9, 7, .05, .2, 1, o), 16, g=.4, pan=.1, send=.45)
    return p, .1, .15


def robots():
    """A factory without people. Something heavy falls on the first beat, and in between it thinks. 100 beats, half time."""
    p = Piece(100, 50, 3.0, 5200, 48)
    b = p.b
    song = [D, D, D, D, EB, EB, D, D] + HOME + [D, D, EB, EB, C, C, D, D] + [D] * 4 + [EB] * 2 + [D] * 2 + HOME + [D, D, EB, EB, D, D, C, EB]
    low = lambda ch: 38 + ch[0] + (12 if ch[0] < -4 else 0)
    t = Z.t_(p.len)
    p.desk.add((np.sin(Z.TAU * Z.hz(26) * t) + .3 * np.sin(Z.TAU * Z.hz(38.02) * t)) * (.8 + .2 * np.sin(Z.TAU * t / (8 * b))), 0, .14, 0, .05)
    G1 = ((0, .5, 0), (.75, .2, 0), (1.25, .2, 0), (1.5, .4, 3), (2.25, .2, 0), (2.5, .4, 1), (3.25, .2, 0), (3.5, .4, -2))
    for i, ch in enumerate(song):
        T, k, still = tones(ch, 57, 4), .5 - .5 * np.cos(i / 48 * Z.TAU * 3), 24 <= i < 32
        for s, l, n in G1:
            if not still or s in (0, 2.5):
                p.put(grind(low(ch) + n, l * b, .7, .1 + .22 * k), i, s, .36, 0, .06, .0005)
        for s in range(16):  # it thinks: a line that opens and closes, and answers itself from the other side
            if (s * 5) % 16 < 10:
                x = acid((T[0], T[2], T[1], T[3], T[0] + 12, T[1])[(s * 3 + i) % 6], .2 * b, .75 if s % 4 == 0 else .5, .06 + .3 * k, 3, .2)
                p.put(x, i, s / 4, .15, -.5, .3, .0005)
                p.put(x, i, s / 4 + .75, .08, .55, .5, .0005)
        if i % 2 == 0:
            for q, m in enumerate(tones(ch, 50, 4)):
                p.put(pad(m, 8.4 * b, .6, .1 + .2 * k), i, 0, .15, q * .45 - .7, .5)
    ghost = lambda m, d, o: pad(m + 12, d * 1.1, .9, .7, .04) + .6 * bell(m + 24, max(d, 1.5), .5, 3.5, 1.4)[:int(d * 1.1 * SR)] if d * 1.1 <= max(d, 1.5) else pad(m + 12, d * 1.1, .9, .7, .04)
    p.tune(ghost, 8, g=.24, pan=.15, send=.7, loose=0)
    p.tune(ghost, 32, g=.24, pan=.15, send=.7, loose=0)
    p.tune(lambda m, d, o: bell(m + 24, 4, .6, 7.01, 1), 24, g=.11, pan=-.4, send=1, loose=0)
    beat = [i for i in range(48) if not 24 <= i < 31]
    p.grid('X.....x...x.....', lambda v, i, s: kick(v, .2), beat, g=.44, send=.05, loose=0)
    p.grid('........x.......', lambda v, i, s: snare(v, .2) + metal(v, 420, .5, 7, 5) * .5, beat, g=.3, send=.35, loose=0)
    p.grid('..-.o.-.o.-.o.-o', lambda v, i, s: tick(v, 6500, 120), range(48), g=.36, pan=.4, send=.2, loose=0)
    p.grid('....o.....-...o.', lambda v, i, s: hat(v), beat, g=.3, pan=-.35, send=.1, loose=0)
    p.grid('......x......x..', lambda v, i, s: metal(v, 300 + 90 * (i % 3), 1.8, 3, 12), range(1, 48, 2), g=.13, pan=-.6, send=.8, loose=0)
    for i in (12, 23, 28, 44):  # a line of numbers goes by
        for s in range(24):
            p.put(np.sin(Z.TAU * (1200 + 300 * rnd.integers(0, 6)) * Z.t_(.05)) * Z.env(.05, .002, .02), i, s / 6, .03, .7 - s * .06, .5, 0)
    # battle: the same factory at full load
    p.on(p.war)
    every = range(48)
    p.grid('X...X...X...X...', lambda v, i, s: kick(v, .8), every, g=.62, send=.04, loose=0)
    p.grid('....X.......X..o', lambda v, i, s: snare(v, .14), every, g=.42, send=.2, loose=0)
    p.grid('....x.......x...', lambda v, i, s: metal(v, 340, .9, 6, 7), every, g=.26, pan=-.3, send=.35, loose=0)
    p.grid('x.xxx.xxx.xxx.xx', lambda v, i, s: hat(v), every, g=.3, pan=.35, send=.08, loose=0)
    p.grid('..x...x...x...x.', lambda v, i, s: hat(v, True), every, g=.2, pan=-.2, send=.1, loose=0)
    for i, ch in enumerate(song):
        for s in range(16):
            if 'X.xxX.x.X.xxX.xx'[s] != '.':
                p.put(grind(low(ch) + (0, 0, 0, 12, 0, 0, 3, 0, 0, 0, 0, 12, 0, 0, 1, 0)[s], .22 * b, .9, .5), i, s / 4, .4, 0, .05, 0)
        for s, l in ((0, .4), (.75, .2), (1.5, .4), (2.75, .2), (3.5, .4)):
            for side in (-1, 1):
                p.put(power(low(ch), max(l * b, .16), l < .3, side), i, s, .22, side * .8, .06, .0005)
        if i % 2 == 1:
            for m in tones(ch, 50, 3):
                p.put(brass(m, 1.9 * b, .95, 3, .03, .2, .6), i, 2, .24, (m - 56) * .07, .35, 0)
        if i % 8 == 7:
            p.put(rise(4 * b, 1), i, 0, .5, 0, .3)
            for s in range(8):
                p.put(snare(.4 + s * .07, .1), i, 2 + s / 4, .35, 0, .2, 0)
        if i % 8 == 0:
            p.put(boom(1), i, 0, .6, 0, .2)
            p.put(cymbal(1), i, 0, .4, 0, .3)
    wide = lambda m, d, o: np.tanh(sum(Z.saw(np.full(int(d * SR), Z.hz(m) * 2 ** (c / 1200))) for c in (-11, -4, 4, 11)) * .7) * Z.env(d, .01, .08) * .5
    for start in (8, 32):
        p.tune(wide, start, up=12, g=.2, send=.4, loose=0)
        p.tune(lambda m, d, o: brass(m - 12, d, 1, 3), start, g=.36, send=.35, loose=0)
    return p, .1, .15


def elites():
    """Light on hulls, seen from very far away: long tones, a plucked neck from a country that is gone, voices without words. 84 beats."""
    p = Piece(84, 50, 4.8, 5200, 48)
    b, DD = p.b, (0, MAJ)  # the major chord over the same low second: hope with a shadow on it
    song = [D, D, BB, BB, C, C, D, D] + HOME + [DD, EB, DD, EB, GM, GM, EB, DD] + [BB, BB, F, F, GM, GM, A, A] + [DD, EB, DD, EB, GM, C, EB, DD] + HOME
    low = lambda ch: 38 + ch[0] + (12 if ch[0] < -4 else 0)
    for i, ch in enumerate(song):
        T, soft = tones(ch, 62, 5), i < 8 or 24 <= i < 32
        for k, m in enumerate(tones(ch, 50, 4)):
            p.put(pad(m, 4.5 * b, .6, .22 + .12 * (i >= 32), .7), i, 0, .15, (-.7, .5, -.2, .8)[k], .55)
        for k, m in enumerate(tones(ch, 57, 3)):
            if i >= 8:
                p.put(bowed(m, 4.3 * b, .32 + .12 * (i >= 32), 7, .5, .7), i, 0, .16, (-.55, .1, .6)[k], .6)
        p.put(ebass(low(ch), 2.6 * b, .7, 1.1), i, 0, .42, 0, .06)
        p.put(ebass(low(ch), .8 * b, .5, 1.1), i, 2.75, .34, 0, .06)
        for s in range(16):  # a clockwork of light: every note comes back from the other side
            if (s * 3) % 8 < (3 if soft else 5):
                x = bell(T[(0, 2, 4, 1, 3, 2, 0, 4)[(s + i * 3) % 8]] + 12, 1.4, .5 if s % 4 == 0 else .32, 2, .7)
                p.put(x, i, s / 4, .1, .55, .5, .001)
                p.put(x, i, s / 4 + .75, .055, -.6, .8, .001)
    horn = lambda v: lambda m, d, o: brass(m, d * 1.05, v, 3, .11, .28)
    p.tune(horn(.45), 8, g=.4, pan=-.2, send=.7)
    p.tune(horn(.6), 40, g=.42, pan=-.2, send=.7)
    p.tune(lambda m, d, o: choir(m + 12, d * 1.1, .6, 'ah', 8, .2, .4), 40, g=.28, pan=.2, send=.85)
    NECK = ((0, .5, 0), (.5, .5, 1), (1, 1.4, 4), (2.5, .5, 5), (3, .5, 4), (3.5, .5, 1), (4, 1, 3), (5, .5, 1), (5.5, .5, 3), (6, 1.8, 1), (8, .5, 7), (8.5, .5, 8), (9, 1.4, 7), (10.5, .5, 5), (11, .5, 4), (11.5, .5, 5), (12, 1, 3), (13, .5, 1), (13.5, 2.2, 1),
            (16, .5, 5), (16.5, .5, 7), (17, 1, 8), (18, .5, 10), (18.5, .5, 8), (19, 1, 7), (20, 1.5, 5), (21.5, .5, 7), (22, 1.8, 8), (24, .5, 7), (24.5, .5, 5), (25, .5, 3), (25.5, .5, 1), (26, 1, 3), (27, 1, 1), (28, 3.6, 0))
    for start in (16, 32):
        for at, l, n in NECK:
            x = sitar(62 + n, max(l * b * 1.3, .5), .6)
            p.put(x, start, at, .26, .25, .5)
            p.put(x, start, at + .75, .1, -.5, .7)
    for i, n, l, v in ((16, 12, 7, 'ah'), (18, 13, 3, 'oh'), (19, 11, 4, 'ah'), (20, 10, 6, 'oh'), (22, 13, 4, 'ah'), (23, 12, 4, 'oh'), (24, 8, 6, 'oo'), (26, 10, 6, 'oo'), (28, 12, 7, 'ah'), (30, 14, 3, 'ah'), (31, 9, 4, 'oh')):
        p.put(choir(62 + n, l * b, .5, v, 7, .5, .9), i, 0, .22, -.2, .9)
    p.grid('X.........x.....', lambda v, i, s: taiko(v * .8, 0), range(8, 48), g=.34, send=.5)
    p.grid('......o.....o.-.', lambda v, i, s: drum(120, .5, .35, 26, 9, .5, 1800) * v, range(8, 48), g=.22, pan=-.4, send=.45)
    p.grid('-.o.-.o.-.o.-.oo', lambda v, i, s: shake(v), range(8, 48), g=.17, pan=.45, send=.2)
    p.grid('X...............', lambda v, i, s: metal(v, 190, 4, .9, 6), range(0, 48, 8), g=.2, pan=.3, send=.9)
    for i in (7, 15, 31, 39):
        p.put(rise(4 * b, .5, 600, 6000), i, 0, .2, 0, .5)
    # battle: short strokes, a drum corps, and all the brass there is
    p.on(p.war)
    every = range(48)
    for i, ch in enumerate(song):
        T = tones(ch, 50, 4)
        for s in range(16):
            v = .95 if s % 4 == 0 else .7 if s % 2 == 0 else .55
            p.put(spic(T[(0, 0, 1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 2, 0, 1, 2)[s]], v), i, s / 4, .52, -.45, .25)
            if s % 2 == 0:
                p.put(acid(T[(s // 2) % 3] + 12, .3 * b, v, .35, 2, .2), i, s / 4, .2, .4, .25)
        for s in (0, .75, 1.5, 2, 2.75, 3.5):
            p.put(spic(low(ch), 1, .34), i, s, .75, .3, .18)
        for m in T[:3]:
            p.put(brass(m, 3.7 * b, .85, 3, .05, .3, .5), i, 0, .2, (m - 56) * .06, .4)
        p.put(brass(low(ch), 3.7 * b, .9, 3, .05, .3, .3), i, 0, .36, .3, .3)
        if i % 4 == 3:
            for s in range(8):
                p.put(taiko(.5 + s * .07, 5 - s * .6), i, 2 + s / 4, .45, .5 - s * .14, .35)
        if i % 8 == 0:
            p.put(cymbal(1, 4), i, 0, .5, -.2, .4)
            p.put(boom(1), i, 0, .55, 0, .3)
    p.grid('X..x..X.x..x..x.', lambda v, i, s: taiko(v, 0), every, g=.56, send=.3)
    p.grid('x.ooX.ooxoooX.oo', lambda v, i, s: snare(v * .8, .14), every, g=.3, pan=.12, send=.3)
    p.grid('X.......X.......', lambda v, i, s: kick(v), every, g=.5, send=.1)
    for start in (8, 40):
        p.tune(lambda m, d, o: brass(m + 12, d * 1.02, 1, 4, .035, .12), start, g=.36, pan=.1, send=.45)
        p.tune(lambda m, d, o: choir(m + 12, d * 1.05, 1, 'ah', 9, .07, .2), start, g=.36, pan=-.1, send=.6)
    for at, l, n in NECK:
        p.put(brass(62 + n, l * b * 1.02, .95, 4, .03, .1), 32, at, .3, .1, .4)
        p.put(brass(50 + n, l * b * 1.02, .95, 3, .03, .1), 16, at, .34, -.1, .4)
    return p, .1, .15


def menu():
    """What is left when the fire is out: a piano, a cello, voices. 66 beats."""
    p = Piece(66, 50, 4.6, 3000, 32)
    b = p.b
    song = HOME + HOME + [GM, D, BB, F, GM, D, A, A] + HOME
    p.desk.add(wind(p.len, .5), 0, .2, -.3, .3)
    p.desk.add(embers(p.len, .6), 0, .35, .3, .1)
    for i, ch in enumerate(song):
        T, low = tones(ch, 50, 5), 38 + ch[0] + (12 if ch[0] < -3 else 0)
        near = 2.1 if i < 8 else 1  # it begins alone
        p.put(piano(low, 5 * b, .5), i, 0, .3 * near, -.1, .4, .012)
        for s, n in ((1, 1), (2, 2), (3, 3)) if i < 8 else ((.5, 0), (1, 1), (1.5, 2), (2, 3), (2.5, 2), (3, 1), (3.5, 2)):
            p.put(piano(T[n], 3 * b, .3), i, s, .17 * near, -.25 + n * .1, .5, .014)
        if i >= 8:
            for k, m in enumerate(tones(ch, 55, 3)):
                p.put(bowed(m, 4.3 * b, .28, 6, .8, .9), i, 0, .14, k * .6 - .6, .7)
            p.put(bowed(low, 4.3 * b, .3, 4, .5, .8, .4), i, 0, .26, .2, .5)
        if 16 <= i:
            for m in tones(ch, 62, 3):
                p.put(choir(m, 4.3 * b, .4, 'oo', 7, .9, 1.1), i, 0, .11, rnd.random() - .5, .9)
    p.tune(lambda m, d, o: piano(m + 24, max(d, 3), .5), 0, g=.55, pan=.15, send=.7, loose=.015)
    cello = lambda m, d, o: bowed(m, d * 1.06, .62, 1, .14, .3, 1.3, o)
    p.tune(cello, 8, g=.6, pan=-.15, send=.55)
    for i, n, l in ((16, 12, 3), (16.75, 10, 1), (17, 7, 4), (18, 8, 3), (18.75, 7, 1), (19, 3, 4), (20, 5, 3), (20.75, 3, 1), (21, 0, 4), (22, 2, 4), (23, 1, 4)):
        p.put(bowed(p.root + n, l * b * 1.06, .7, 1, .14, .35, 1.3), int(i), (i % 1) * 4, .56, -.15, .6)
    p.tune(cello, 24, up=0, g=.56, pan=-.15, send=.55)
    p.tune(lambda m, d, o: choir(m + 12, d * 1.1, .5, 'ah', 8, .25, .5), 24, g=.2, pan=.2, send=.9)
    p.grid('X...............', lambda v, i, s: boom(v * .6), range(8, 32, 4), g=.4, send=.4)
    return p, .09, 0


if __name__ == '__main__':
    name = sys.argv[1]
    out = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else pathlib.Path(__file__).resolve().parent.parent / 'music')
    out.mkdir(exist_ok=True)
    p, calm, war = {'s': survivors, 'm': mutants, 'r': robots, 'e': elites, 'x': menu}[name]()
    lead = int(.25 * SR)  # decoders shift the start by a few milliseconds: the loop lies inside, with some of itself on both sides
    for desk, rms, tail in ((p.calm, calm, ''), (p.war, war, '2')):
        if rms:
            y = master(desk.done(), rms, *([(-8.5, -5.5, -6, -7.5, -13.5, -22)] if tail else []))
            y = np.concatenate([y[:, -lead:], y, y[:, :lead]], 1)
            f = out / f'{name}{tail}.mp3'
            sf.write(f, y.T.astype(np.float32), SR, format='MP3', compression_level=.62)
            print(f.name, round(p.len, 3), 's', f.stat().st_size // 1024, 'KB')
    print(name, 'loop', p.calm.n / SR)
