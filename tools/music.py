"""The score. One tune runs through everything: a fifth up, a half step more, and back down. Every faction plays it in its own way.

python tools/music.py <s|m|r|e|x> [folder]   (needs numpy, scipy, soundfile; ready on this PC in C:/Education/Tools/kokoro/venv)
Writes music/<piece>.mp3 (calm: while you build) and music/<piece>2.mp3 (battle, laid on top of it), both of the same length, endless.
x is the menu, it has no battle. Five parts of eight bars: A theme, B faction, A theme with company, C quiet, D everybody.
"""
import pathlib, sys
import numpy as np, soundfile as sf
import band as Z
from band import SR, Desk, bell, bone, boom, bowed, box, brass, choir, cymbal, drum, embers, growl, kick, master, metal, pad, piano, pluck, power, \
    rise, shake, slide, snare, spic, taiko, tick, tom, wind, acid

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
    """Rusty strings on a porch at the end of the world. 92 beats."""
    p = Piece(92, 50, 1.9, 4200)
    b, H = p.b, HOME
    B = [D, D, F, C, BB, BB, C, D]
    song = H + B + H + [D, D, BB, BB, GM, GM, A, A] + H
    # calm: a picked guitar, a slide guitar that knows the tune, a double bass, somebody's boots
    p.desk.add(np.resize(wind(p.len / 2, .35), p.calm.n), 0, .22, -.2, .2)
    p.desk.add(embers(p.len, .5), 0, .3, .35, .1)
    for i, ch in enumerate(song):
        T = tones(ch, 50, 5)
        low = p.root - 12 + ch[0] + (12 if ch[0] < -3 else 0)
        still = 24 <= i < 32
        for k, (s, n) in enumerate(((0, 0), (1, 2), (1.5, 3), (2, 1), (2.5, 4), (3, 2), (3.5, 3))):
            if still and k % 2:
                continue
            p.put(pluck(T[n] if n else low + 12, 3.2, .38 + rnd.random() * .12, 4.5), i, s, .2 if n else .26, -.28 + n * .05, .2)
        p.put(pluck(low, 2.4, .12, 2.4, .35, 1.6), i, 0, .5, .05, .08)
        if i % 2 or not still:
            p.put(pluck(low + 7, 1.2, .12, 1.6, .35, 1.6), i, 2.5, .34, .05, .08)
    lead = lambda m, d, old: slide(m + 12, max(d * 1.25, .5), -2 if old is None else np.clip(old - m, -3, 3))
    p.tune(lead, 0, g=.3, pan=.25, send=.55)
    p.tune(lead, 16, g=.32, pan=.25, send=.55)
    p.tune(lambda m, d, o: bowed(m, d * 1.05, .5, 2, .1, .3, 1, o), 16, g=.3, pan=-.35, send=.5)
    p.tune(lead, 32, up=0, g=.32, pan=.25, send=.55)
    p.tune(lambda m, d, o: bowed(m - 5 if (m - p.root) % 12 == 7 else m - 12, d * 1.05, .55, 3, .1, .3, 1), 32, g=.3, pan=-.3, send=.5)
    for i, n in ((8, 15), (9, 12), (10, 10), (11, 7), (12, 8), (13, 12), (14, 10), (15, 7)):
        p.put(slide(p.root + n, 3.2 * b, 2 if i % 2 else -2), i, .5, .22, .3, .7)
    for i in range(24, 32, 2):
        for m in tones(song[i], 55, 3):
            p.put(bowed(m, 8 * b, .3, 5, 1.2, 1.6), i, 0, .13, rnd.random() - .5, .6)
    boots = [i for i in range(40) if not 24 <= i < 30]
    p.grid('x.......o.......', lambda v, i, s: drum(62, .5, .8, 30, 9, .8, 700) * v, boots, g=.3, send=.15)
    p.grid('....o.......o..-', lambda v, i, s: shake(v), boots, g=.34, pan=.3)
    # battle: amplifiers, a kit that was built from a scrapyard, and everybody stamps
    p.on(p.war)
    riff = 'X.xx..X.x.xX.x..'
    for i, ch in enumerate(song):
        low = p.root - 12 + ch[0] + (12 if ch[0] < -3 else 0)
        for s, c in enumerate(riff):
            if c == '.':
                continue
            long_ = c == 'X'
            for side in (-1, 1):
                p.put(power(low, (.95 if long_ else .2) * b, not long_, side), i, s / 4, .3 if long_ else .24, side * .75, .06, .004)
        for s in (0, 1.5, 2.5, 3):
            p.put(pluck(low, .8, .5, 1.2, .3, 1.2), i, s, .42, 0, .03)
    every = range(40)
    p.grid('X..x..X...x.....', lambda v, i, s: kick(v, .4), every, g=.62, send=.06)
    p.grid('....X.......X...', lambda v, i, s: snare(v), every, g=.5, pan=-.05, send=.22)
    p.grid('....x.......x...', lambda v, i, s: metal(v, 520, 1.1, 5, 4), every, g=.2, pan=.45, send=.35)
    p.grid('x.o.x.o.x.o.x.oo', lambda v, i, s: metal(v, 2600, .25, 22, 8), every, g=.17, pan=-.45, send=.1)
    for i in range(3, 40, 4):
        for s in range(6):
            p.put(tom(.6 + s * .07, 7 - s * 2), i, 2.5 + s / 4, .5, .6 - s * .24, .25)
    for i in range(0, 40, 8):
        p.put(cymbal(1), i, 0, .5, .3, .3)
        p.put(boom(.9), i, 0, .5, 0, .2)
    for start in (0, 16, 32):
        p.tune(lambda m, d, o: power(m, d * 1.02, False, 1), start, up=0, g=.2, pan=.15, send=.3)
    p.tune(lambda m, d, o: choir(m, d, .9, 'oh', 8, .07, .15), 32, g=.3, send=.5)
    return p, .105, .15


def mutants():
    """In threes, like something that limps. A nursery rhyme that nobody sang to them. 72 beats, twelve eighths to the bar."""
    p = Piece(72, 50, 4.2, 2400)
    b = p.b
    song = HOME + [D, EB, D, EB, D, D, EB, D] + HOME + [D, D, EB, EB, D, D, C, EB] + [D, C, BB, GM, D, EB, D, EB]
    ds = 8 * b
    for i in range(0, 40, 2):  # a throat under the floor, and breath
        p.put(choir(38, ds * 1.1, .7, 'mm', 5, 1.2, 1.4, .75), i, 0, .5, -.1, .3)
        p.put(choir(50, ds * .8, .4, 'oo', 6, 1.4, 1.6), i, 1, .16, .3, .7)
        n = int(3.4 * b * SR)
        k = np.sin(np.linspace(0, np.pi, n)) ** 2
        p.put(Z.bp(Z.noise(n), 500 + 300 * (i % 4), 2400) * k * .05, i, rnd.random() * 3, 1, -.7 if i % 4 else .7, .5)
    for i in range(40):  # a heart
        for s, v in ((0, 1), (1 / 3, .62)):
            p.put(drum(43, .6, .8, 26, 8, .15, 300) * v, i, s, .5, 0, .12)
            if i % 2:
                p.put(drum(43, .6, .8, 26, 8, .15, 300) * v * .8, i, s + 2, .45, 0, .12)
    sick = lambda up, wrong: lambda m, d, o: box(m + 24 + up, 2.6, .7, wrong + rnd.normal() * 9)
    p.tune(sick(0, -18), 0, g=.17, pan=.35, send=.8)
    p.tune(sick(0, -18), 16, g=.16, pan=.35, send=.8)
    p.tune(sick(1, 20), 16, part=(8, 20), g=.07, pan=-.5, send=1)
    p.tune(lambda m, d, o: choir(m + 12, d * 1.1, .5, 'ah', 6, .25, .5, .15), 16, g=.22, pan=-.25, send=.8)
    p.tune(lambda m, d, o: bowed(m - 12, d, .5, 3, .12, .3, 1.4, o), 32, part=(0, 20), g=.4, pan=-.1, send=.5)
    for i in list(range(8, 16)) + list(range(24, 40)):  # a cluster that creeps up
        if i % 2 == 0:
            for k, m in enumerate((62, 63, 68, 69)):
                p.put(bowed(m, 7.6 * b, .25 + (i % 8) * .04, 4, 2, 2, 1.5, m - .6), i, 0, .1, k * .5 - .75, .7)
    for i in (9, 13, 25, 29, 35):
        p.put(growl(31 + i % 3, 2.6 * b), i, 1.4, .32, -.5 + (i % 4) * .33, .5)
        p.put(choir(74, 2.4 * b, .5, 'ah', 5, .3, 1.2, .3, -4), i, 2, .09, .6, 1)
    p.grid('o..-....o.-.', lambda v, i, s: bone(v, rnd.integers(-3, 6)), range(4, 40), 12, g=.22, pan=.55, send=.4)
    # battle: skins, bones, and all of them shout
    p.on(p.war)
    every = range(40)
    p.grid('X..x..X..x.x', lambda v, i, s: taiko(v, 0), every, 12, g=.62, pan=-.12, send=.25)
    p.grid('..x.xx..x.xx', lambda v, i, s: tom(v, (s * 5) % 7), every, 12, g=.44, pan=.35, send=.25)
    p.grid('x-ox-ox-ox-o', lambda v, i, s: bone(v, (s * 7) % 5 - 2), every, 12, g=.3, pan=-.5, send=.2)
    p.grid('oxoxoxoxoxox', lambda v, i, s: shake(v), every, 12, g=.3, pan=.5)
    p.grid('X.....X.....', lambda v, i, s: kick(v), every, 12, g=.5, send=.05)
    for i, ch in enumerate(song):
        low = 38 + ch[0] + (12 if ch[0] < -5 else 0)
        for s, v in ((0, 1), (1, .7), (2, 1), (3, .7), (3.67, .8)):
            p.put(growl(low - 12, .8 * b, v), i, s - .06, .42, 0, .1)
            p.put(bowed(low, .34, v, 5, .01, .2, 0) * np.exp(-Z.t_(.34) * 4), i, s, .6, -.2, .15)
        if i % 2:
            for s in (2, 2.67, 3.33):
                for m in (50, 57, 62):
                    p.put(choir(m + ch[0], .3, 1, 'ah', 9, .02, .14, .35, -1.5), i, s, .3, (m - 56) * .08, .45)
        if i % 4 == 3:
            for s in range(6):
                p.put(taiko(.6 + s * .08, 8 - s), i, 2 + s / 3, .45, .5 - s * .2, .3)
    for i in range(0, 40, 8):
        p.put(boom(1), i, 0, .6, 0, .3)
        p.put(metal(1, 88, 5, .8, 6), i, 0, .5, 0, .6)
        p.put(rise(4 * b, .8, 200, 3000), i + 7, 0, .35, 0, .4)
    for start, part in ((0, (0, 32)), (16, (0, 32)), (32, (0, 20))):  # the last time it does not get to the end
        p.tune(lambda m, d, o: choir(m, d * 1.02, 1, 'ah', 9, .06, .2, .3), start, part=part, g=.42, send=.5)
        p.tune(lambda m, d, o: brass(m - 12, d, .9, 4), start, part=part, g=.45, pan=.1, send=.35)
    return p, .1, .15


def robots():
    """It has all the time in the world, and it counts it. 108 beats."""
    p = Piece(108, 50, 3.2, 5000, 48)
    b = p.b
    song = HOME + [D, D, D, EB, D, D, EB, C] + HOME + [D] * 4 + [EB] * 2 + [D] * 2 + HOME + [D, D, EB, EB, D, D, C, EB]
    hum = p.len
    t = Z.t_(hum)
    p.desk.add((np.sin(Z.TAU * Z.hz(26) * t) + .3 * np.sin(Z.TAU * Z.hz(38.02) * t)) * (.8 + .2 * np.sin(Z.TAU * t / (8 * b))), 0, .16, 0, .05)
    for i, ch in enumerate(song):
        T, k = tones(ch, 50, 4), .5 - .5 * np.cos(i / 48 * Z.TAU * 3)
        for s in range(16):  # it thinks: a line that opens and closes
            m = (T[0] - 12, T[0], T[1], T[0], T[2], T[0], T[1], T[3])[(s * 3) % 8]
            p.put(acid(m, .19 * b * 1.2, .8 if s % 4 == 0 else .5, .08 + .3 * k, 3.2, .3), i, s / 4, .2, (-.5, .1, .5, -.1)[s % 4], .3, .0005)
        if i % 2 == 0:
            for q, m in enumerate(tones(ch, 57, 3)):
                p.put(pad(m, 8.4 * b, .6, .12 + .15 * k), i, 0, .16, q * .6 - .6, .5)
        p.put(acid(38 + ch[0], 1.8 * b, .7, .1, 1.5, 1), i, 0, .3, 0, .04, .0005)
    chime = lambda m, d, o: bell(m + 24, 4, .7, 3.5, 1.6)
    p.tune(chime, 0, g=.17, pan=.2, send=.8, loose=0)
    p.tune(chime, 16, g=.17, pan=.2, send=.8, loose=0)
    p.tune(lambda m, d, o: bell(m + 36, 2.5, .5, 7.01, 1), 16, g=.07, pan=-.5, send=1, loose=0)
    p.tune(lambda m, d, o: pad(m + 12, d * 1.1, .8, .5, .05), 32, g=.22, pan=-.1, send=.6, loose=0)
    p.tune(chime, 32, g=.15, pan=.3, send=.8, loose=0)
    p.grid('x.......-.....o.', lambda v, i, s: kick(v * .6), range(48), g=.26, send=.1, loose=0)
    p.grid('..-...o...-...-o', lambda v, i, s: tick(v, 6500, 120), range(48), g=.36, pan=.4, send=.2, loose=0)
    p.grid('............x...', lambda v, i, s: metal(v, 300, 2.4, 2.4, 12), range(1, 48, 2), g=.13, pan=-.6, send=.8, loose=0)
    for i in (12, 28, 44):  # a line of numbers goes by
        for s in range(24):
            p.put(np.sin(Z.TAU * (1200 + 300 * rnd.integers(0, 6)) * Z.t_(.05)) * Z.env(.05, .002, .02), i, s / 6, .035, .7 - s * .06, .5, 0)
    # battle: a factory that runs at full load
    p.on(p.war)
    every = range(48)
    p.grid('X...X...X...X...', lambda v, i, s: kick(v, .8), every, g=.72, send=.04, loose=0)
    p.grid('....X.......X..o', lambda v, i, s: snare(v, .12) + metal(v * .6, 410, .5, 9, 14), every, g=.42, send=.2, loose=0)
    p.grid('..X...X...X...X.', lambda v, i, s: tick(v, 5200, 26), every, g=.55, pan=.12, send=.05, loose=0)
    p.grid('x.xxx.xxx.xxx.xx', lambda v, i, s: tick(v, 8000, 110), every, g=.4, pan=-.3, loose=0)
    p.grid('..x..x....x..x..', lambda v, i, s: metal(v, 760, .35, 12, 21), every, g=.2, pan=.55, send=.25, loose=0)
    line = (0, 0, 12, 0, 1, 0, 12, 7, 0, 0, 12, 0, 10, 0, 7, 6)
    for i, ch in enumerate(song):
        low, k = 38 + ch[0], .5 - .5 * np.cos(i / 48 * Z.TAU * 6)
        for s in range(16):
            if s % 4 == 0:
                continue  # room for the hammer
            y = acid(low + line[s] - (12 if i % 16 > 7 else 0), .23 * b, 1, .3 + .5 * k, 4, .7)
            p.put(np.tanh(y * 3.2) * .5, i, s / 4, .5, 0, .04, 0)
        for s in (0, .75, 1.5, 2.5):
            for m in (50, 57, 62, 65 if i % 8 != 3 else 63):
                p.put(np.tanh(acid(m + ch[0], .3 * b, .8, .7, 1.2, 0) * 2), i, s, .1, (m - 58) * .09, .3, 0)
        if i % 8 == 7:
            p.put(rise(4 * b, 1), i, 0, .5, 0, .3)
            for s in range(8):
                p.put(snare(.4 + s * .07, .1), i, 2 + s / 4, .35, 0, .2, 0)
        if i % 8 == 0:
            p.put(boom(1), i, 0, .6, 0, .2)
            p.put(cymbal(1), i, 0, .4, 0, .3)
    for start in (0, 16, 32):
        p.tune(lambda m, d, o: np.tanh(sum(Z.saw(np.full(int(d * SR), Z.hz(m) * 2 ** (c / 1200))) for c in (-9, 0, 9)) * .8) * Z.env(d, .01, .08) * .5,
               start, g=.2, send=.4, loose=0)
        p.tune(lambda m, d, o: brass(m - 12, d, 1, 3), start, g=.36, send=.35, loose=0)
    return p, .1, .15


def elites():
    """A hymn for people who left. 88 beats."""
    p = Piece(88, 50, 4.4, 4600)
    b = p.b
    B = [BB, C, D, D, BB, C, F, A]
    song = HOME + B + HOME + [GM, D, BB, F, GM, D, A, A] + HOME
    for i, ch in enumerate(song):
        T, soft = tones(ch, 57, 4), 24 <= i < 32
        low = 38 + ch[0] + (12 if ch[0] < -3 else 0)
        for k, m in enumerate(T[:3]):
            p.put(bowed(m, 4.3 * b, .35 + .1 * (i >= 32), 7, .5, .7), i, 0, .2, (-.55, .1, .6)[k], .6)
        p.put(bowed(low, 4.3 * b, .4, 5, .3, .6, .4), i, 0, .4, .25, .35)
        p.put(bowed(low - 12, 4.3 * b, .3, 4, .3, .6, .2), i, 0, .3, .1, .25)
        run = (0, 2, 1, 3, 2, 1, 2, 3)
        for s in range(8):
            p.put(bell(T[run[s]] + 12, 1.8, .35 if s % 2 else .5, 2, .6) if soft else pluck(T[run[s]] + 12, 1.6, .5, 1.8, .12, .2), i, s / 2,
                  .075 if soft else .13, .5 - s * .12, .6)
    horn = lambda v: lambda m, d, o: brass(m, d * 1.05, v, 3, .11, .28)
    p.tune(horn(.42), 0, g=.44, pan=-.2, send=.7)
    p.tune(horn(.5), 16, g=.46, pan=-.2, send=.7)
    p.tune(lambda m, d, o: choir(m + 12, d * 1.1, .55, 'ah', 8, .2, .4), 16, g=.24, pan=.2, send=.8)
    for i, n, l in ((8, 8, 4), (9, 7, 4), (10, 3, 3), (10.75, 5, 1), (11, 7, 4), (12, 8, 3), (12.75, 10, 1), (13, 12, 4), (14, 10, 4), (15, 7, 4)):
        p.put(bowed(p.root + n + 12, l * b * 1.08, .6, 6, .18, .4), int(i), (i % 1) * 4, .34, -.35, .6)
    p.tune(lambda m, d, o: piano(m + 12, max(d, 2.2), .5), 24, up=0, part=(0, 32), g=.26, pan=.15, send=.6)
    for i in range(24, 32, 2):
        for m in tones(song[i], 62, 3):
            p.put(choir(m, 8.3 * b, .4, 'oo', 7, 1.3, 1.6), i, 0, .16, rnd.random() - .5, .8)
    p.tune(lambda m, d, o: bowed(m + 12, d * 1.05, .75, 8, .09, .25, 1, o), 32, g=.36, pan=-.3, send=.6)
    p.tune(horn(.6), 32, g=.42, pan=.2, send=.7)
    p.grid('X...............', lambda v, i, s: taiko(v * .8, 0), range(0, 40, 4), g=.4, send=.5)
    for i in (7, 15, 31):
        p.put(rise(4 * b, .5, 600, 6000), i, 0, .22, 0, .5)
    # battle: short strokes, a drum corps, and all the brass there is
    p.on(p.war)
    every = range(40)
    for i, ch in enumerate(song):
        T, low = tones(ch, 50, 4), 38 + ch[0] + (12 if ch[0] < -3 else 0)
        for s in range(16):
            v = .95 if s % 4 == 0 else .7 if s % 2 == 0 else .55
            p.put(spic(T[(0, 0, 1, 0, 2, 0, 1, 0, 3, 0, 1, 0, 2, 0, 1, 2)[s]], v), i, s / 4, .52, -.45, .25)
            if s % 2 == 0:
                p.put(spic(T[(s // 2) % 3] + 12, v), i, s / 4, .32, .1, .3)
        for s in (0, .75, 1.5, 2, 2.75, 3.5):
            p.put(spic(low, 1, .34), i, s, .75, .4, .18)
        for m in tones(ch, 50, 3):
            p.put(brass(m, 3.7 * b, .85, 3, .05, .3, .5), i, 0, .2, (m - 56) * .06, .4)
        p.put(brass(low, 3.7 * b, .9, 3, .05, .3, .3), i, 0, .36, .3, .3)
        if i % 4 == 3:
            for s in range(8):
                p.put(taiko(.5 + s * .07, 5 - s * .6), i, 2 + s / 4, .45, .5 - s * .14, .35)
    p.grid('X..x..X.x..x..x.', lambda v, i, s: taiko(v, 0), every, g=.56, send=.3)
    p.grid('x.ooX.ooxoooX.oo', lambda v, i, s: snare(v * .8, .14), every, g=.3, pan=.12, send=.3)
    p.grid('X.......X.......', lambda v, i, s: kick(v), every, g=.5, send=.1)
    for i in range(0, 40, 8):
        p.put(cymbal(1, 4), i, 0, .5, -.2, .4)
        p.put(boom(1), i, 0, .55, 0, .3)
    for start in (0, 16, 32):
        p.tune(lambda m, d, o: brass(m + 12, d * 1.02, 1, 4, .035, .12), start, g=.36, pan=.1, send=.45)
        p.tune(lambda m, d, o: choir(m + 12, d * 1.05, 1, 'ah', 9, .07, .2), start, g=.36, pan=-.1, send=.6)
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
