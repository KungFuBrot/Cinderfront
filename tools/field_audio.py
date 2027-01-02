"""Godot arrangements of the original score and CC0 takes. Run with the same Python as music.py."""
import json

import numpy as np
import soundfile as sf

import band
import forge
from bench import HERE, R, SR, T, burst, glass, mix, take, thump
from forge import clean, hollow, iron, sound, steel
from music import THEME

OUT = HERE / 'godot/assets/sound'
original = set(forge.S)


def grit():
    return burst(.16, .052, .017, 210, 4700, -1.5, .42)


@sound(.075, 5)
def boot(i):
    return iron(mix(.26, grit(), thump(.8, 205, 87, .036, h=.25),
                    (R(.025, .055), take('melee', i, p=1.2, v=.27, sec=.14, d=.032, hi=2800))))


@sound(.078, 5)
def paw(i):
    return hollow(mix(.3, thump(1, 150, 73, .05, h=.5), grit() * .6,
                      (.026, take('squish', i, p=1.24, v=.32, sec=.18, d=.048))))


@sound(.086, 5)
def strut(i):
    return steel(mix(.32, thump(1, 220, 72, .055, h=.3), grit(),
                     (.012, take('clang', i, p=.72, v=.4, sec=.22, d=.058, hi=3400))))


@sound(.07, 4)
def suit(i):
    return clean(mix(.25, thump(1, 193, 91, .03, h=.26), grit() * .8,
                     (.03, take('steam', i, p=1.55, v=.18, sec=.16, d=.04))))


@sound(.083, 4)
def tracks(i):
    return iron(mix(.48, thump(.7, 120, 63, .08, h=.5), burst(.4, .15, .06, 110, 1700, -3, .46),
                    *[(t, take('pierce', i + j, p=R(.42, .69), v=.27, sec=.16, d=.05, hi=2600))
                      for j, t in enumerate((.01, .11, .23))]))


@sound(.08, 3)
def thrust(i):
    return clean(take('flame', i, at=.18, p=.52, v=1, sec=1.1, a=.14, lo=88, hi=1200, d=.42))


@sound(.071, 4)
def wing(i):
    cloth = take('blade', i, p=.62, v=.52, sec=.34, d=.1, a=.045, lo=90, hi=1800)
    return hollow(mix(.37, cloth, (.055, burst(.29, .085, .038, 70, 760, -2, .5))))


@sound(.08, 3)
def ore(i):
    return mix(.52, thump(.8, 160, 76, .07, h=.45), (.023, take('clang', i, p=1.3, v=.35, sec=.33, d=.076)),
               (.098, take('pierce', i, p=1.5, v=.25, sec=.24, d=.05)))


@sound(.075, 3)
def aether(i):
    return mix(.6, take('steam', i, p=.9, v=.4, sec=.45, d=.1), (.04, glass(587, .11)), (.14, glass(880, .09)))


@sound(.055, 4)
def buzz(i):
    """Two pairs of torn wings that do not keep time with each other."""
    f, t = R(150, 176), T(.52)
    y = 0
    for k, q in ((1, 1), (.8, 1.07)):
        p = 2 * np.pi * np.cumsum(q * f * (1 + .05 * np.sin(2 * np.pi * 3.1 * t + i))) / SR
        y = y + k * sum(v * np.sin(n * p) for n, v in ((1, .6), (2, 1), (3, .7), (4, .55), (5, .35), (7, .25)))
    return hollow(y / 4 * np.sin(np.pi * t / .52) ** .7)


def write(name, y):
    sf.write(OUT / (name + '.tape'), y.T.astype(np.float32), SR, format='MP3', compression_level=.6)


def country(theme):
    """Two overlapping gusts in opposite directions, with the sounds of this landscape carried on them."""
    desk = band.Desk(22, 12, 2.8, 2400)
    for at, pan in ((0, -.62), (11, .62)):
        air = band.wind(22, 1, 110, 720) + band.wind(22, .28, 470, 1650)
        if theme == 'ash':
            air += band.embers(22, .38)
        elif theme == 'rot':
            air += band.chirps(22, .85, 2700, .45)
        else:
            air += band.wind(22, .32, 900, 2600)
            for t, note in ((3, 74), (4.4, 81), (14, 69)):
                desk.add(band.bell(note, 3, .32), at + t, .055, pan, .8)
        desk.add(air * np.hanning(len(air)), at, 1, pan, .28)
    y = desk.done()
    y *= .033 / np.sqrt(np.mean(y ** 2))
    # Keep the seam inside the file, as in music.py.
    lead = SR // 4
    write('wind_' + theme, np.concatenate([y[:, -lead:], y, y[:, :lead]], 1))


def rain():
    """A steady fall on earth and leaves, drops close by, and a low roof of air above it. Nothing recorded."""
    n = int(22 * SR)
    rng = np.random.default_rng(7)

    def side(k):
        fall = band.hp(band.noise(n), 900) * .5 + band.bp(band.noise(n), 300, 1500) * .55
        drops = np.zeros(n)
        for i in rng.integers(0, n - 2600, 22 * 85):
            m = rng.integers(180, 1500)
            f = rng.uniform(900, 4200)
            t = np.arange(m) / SR
            drops[i:i + m] += (np.sin(2 * np.pi * f * (1 - t * 2.5) * t) * .5 + band.noise(m) * .5) * np.exp(-t * rng.uniform(160, 600)) * rng.random() ** 2.4
        return fall * (.8 + .2 * band.slow(n, .3)) * .5 + band.bp(drops, 500, 7500) * 1.5
    y = np.stack([side(0), side(1)])
    # the end runs into the beginning
    f = SR
    k = np.linspace(0, 1, f) ** .5
    y[:, :f] = y[:, :f] * k + y[:, -f:] * k[::-1]
    y = y[:, :-f]
    y *= .05 / np.sqrt(np.mean(y ** 2))
    lead = SR // 4
    write('rain', np.concatenate([y[:, -lead:], y, y[:, :lead]], 1))


def ending(name):
    """The first phrase from the menu, answered by brass, solo cello or an unresolved fifth."""
    desk = band.Desk(8, 2, 3.6, 3200)
    won = name == 'victory'
    lost = name == 'defeat'
    desk.add(band.boom(.7), 0, .42)
    desk.add(band.bowed(38, 5, .45, 4, .32, .9), 0, .34, -.15, .6)
    phrase = THEME[:3] + [(4, 1, 7), (5, 1, 10), (6, 4, 12)]
    if lost:
        phrase = [(0, 2, 8), (2, 2, 7), (4, 2, 3), (6, 4, 0)]
    elif not won:
        phrase = [(0, 2, 0), (2, 2, 7), (5, 4, 0)]
    beat = .52 if won else .65
    for at, length, n in phrase:
        t = .1 + at * beat
        desk.add(band.piano(62 + n, 3, .46), t, .36, .21, .55)
        voice = band.brass if won else band.bowed
        desk.add(voice(50 + n, length * beat, .58, 4 if won else 1, .1, .35), t, .38, -.2, .5)
    if won:
        for at in (0, 3, 5.5, 6):
            desk.add(band.taiko(.72), at * beat, .36)
        desk.add(band.cymbal(.6), 6 * beat, .26, .2, .5)
    for i, n in enumerate((50, 53, 57) if won or lost else (50, 57)):
        desk.add(band.bowed(n, 3, .43, 4, .5, .9), 5.9 * beat, .21, i * .5 - .5, .7)
    y = band.master(desk.done(loop=False), .11)
    y[:, -SR:] *= np.linspace(1, 0, SR)
    write(name, y)


if __name__ == '__main__':
    index, _ = forge.tape([k for k in forge.S if k not in original], OUT / 'movement.tape')
    (OUT / 'movement.json').write_text(json.dumps({'index': index}, separators=(',', ':')) + '\n', newline='\n')
    for name in ('victory', 'defeat', 'draw'):
        ending(name)
    for theme in ('ash', 'rot', 'aether'):
        country(theme)
    rain()
