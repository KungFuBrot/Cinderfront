"""The instruments for tools/music.py: strings that are plucked, bowed and overdriven, throats, brass, skins and scrap metal.

Nothing here is a recording. Every sound is computed, so the score belongs to the game alone. All functions return mono arrays.
"""
from functools import lru_cache
import numpy as np
from scipy.signal import butter, fftconvolve, lfilter, sosfilt, sosfilt_zi

SR = 44100
TAU = 2 * np.pi
rng = np.random.default_rng(11)


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def t_(d):
    return np.arange(int(d * SR)) / SR


def lp(x, f, n=2):
    return sosfilt(butter(n, min(f, 20000), 'lowpass', fs=SR, output='sos'), x)


def hp(x, f, n=2):
    return sosfilt(butter(n, f, 'highpass', fs=SR, output='sos'), x)


def bp(x, lo, hi, n=2):
    return sosfilt(butter(n, [lo, min(hi, 20000)], 'bandpass', fs=SR, output='sos'), x)


def peak(x, f, q, db):
    a, w = 10 ** (db / 40), TAU * f / SR
    k = np.sin(w) / (2 * q)
    b = np.array([1 + k * a, -2 * np.cos(w), 1 - k * a])
    c = np.array([1 + k / a, -2 * np.cos(w), 1 - k / a])
    return lfilter(b / c[0], c / c[0], x)


def noise(n):
    return rng.normal(size=n)


def env(d, a=.01, r=.1, hold=1.):
    """rises within a, falls within r at the end, sinks slowly to hold in between"""
    n = int(d * SR)
    e = np.linspace(1, hold, n)
    k, m = max(1, min(n, int(a * SR))), max(1, min(n, int(r * SR)))
    e[:k] *= .5 - .5 * np.cos(np.linspace(0, np.pi, k))
    e[-m:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, m))
    return e


def crowd(k, spread):
    """how far everybody in a section is out of tune, in cents; together they are right"""
    c = rng.normal(size=k) * spread
    return c - c.mean()


def slow(n, rate):
    """a wandering value around 0, about -1..1"""
    k = max(4, int(n / SR * rate) + 4)
    return np.interp(np.linspace(0, k - 1, n), np.arange(k), rng.normal(size=k) * .6)


def saw(f, phase=None):
    """band limited; f is an array"""
    dt = f / SR
    p = (np.cumsum(dt) + (rng.random() if phase is None else phase)) % 1
    y = 2 * p - 1
    a, b = p < dt, p > 1 - dt
    u, v = p[a] / dt[a], (p[b] - 1) / dt[b]
    y[a] -= 2 * u - u * u - 1
    y[b] -= v * v + 2 * v + 1
    return y


def sweep(x, f, q=.8):
    """low pass whose corner moves; f is an array as long as x"""
    out, z, step = np.empty_like(x), None, 128
    for i in range(0, len(x), step):
        w = TAU * min(f[i], 18000) / SR
        k, c = np.sin(w) / (2 * q), np.cos(w)
        s = np.array([[(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + k, -2 * c, 1 - k]]) / (1 + k)
        if z is None:
            z = sosfilt_zi(s) * x[0]
        out[i:i + step], z = sosfilt(s, x[i:i + step], zi=z)
    return out


# ---------- strings that are plucked ----------
def pluck(m, d, bright=.5, t60=4., pos=.2, body=1.):
    f = hz(m)
    n, L = int(d * SR), SR / f
    k = int(L)
    s = L - k
    x = np.zeros(n)
    b = lp(noise(k + 1), 900 + bright * 9000, 1)
    b -= b.mean()
    x[:k + 1] = b
    c = max(1, int(k * pos))
    x[c:] -= .9 * x[:-c]
    g = 10 ** (-3 / (f * t60))
    s = min(max(s, .08), .92)
    y = lfilter([1], np.concatenate([[1], np.zeros(k - 1), [-g * (1 - s), -g * s]]), x)
    if body:
        y = y + body * (.5 * bp(y, 90, 140) + .45 * bp(y, 190, 260) + .25 * bp(y, 380, 520))
    y *= env(d, .001, min(.08, d * .3))
    return y / (np.abs(y).max() + 1e-9)


def bend(x, cents):
    """plays x faster and slower: cents is an array of pitch offsets"""
    pos = np.cumsum(2 ** (cents / 1200))
    return np.interp(pos, np.arange(len(x)), x, right=0)


def slide(m, d, frm=-2., glide=.16, bright=.35):
    """steel guitar: arrives from below, trembles when it stays"""
    x = pluck(m, d + .4, bright, 6, .12, .6)
    t = t_(d)
    c = frm * 100 * np.exp(-t / glide * 2.6) + np.sin(TAU * 5.1 * t) * 16 * np.clip((t - .45) * 2, 0, 1)
    return bend(x, c)[:len(t)] * env(d, .004, .12)


def power(m, d, mute=False, take=0):
    """two strings and an octave through an amplifier turned up too far"""
    x = sum(pluck(m + i, d, .75 if not mute else .35, 3.2 if not mute else .28, .14, 0) * g for i, g in ((0, 1), (7, .8), (12, .5)))
    x = hp(x, 95) * (1 + .03 * slow(len(x), 3))
    y = np.tanh(x * (7 if not mute else 9) + .15) - np.tanh(.15)
    y = peak(peak(lp(hp(y, 85), 4300, 4), 2300 + take * 160, 1.1, 5), 420, 1, -4)
    return y * env(d, .001, .05) * .5


# ---------- strings that are bowed ----------
def bowed(m, d, v=.7, voices=6, a=.12, r=.25, vib=1., frm=None, spread=6.):
    n = int(d * SR)
    t, y = np.arange(n) / SR, np.zeros(n)
    for off in crowd(voices, spread):
        depth = np.clip((t - .12) * 2.2, 0, 1) * vib * (9 + rng.random() * 6)
        c = off + np.sin(TAU * (5 + rng.random()) * t + rng.random() * 6) * depth + slow(n, 3) * 4
        if frm is not None:
            c = c + (frm - m) * 100 * np.exp(-t / .045)
        y += saw(hz(m) * 2 ** (c / 1200))
    y /= voices ** .6
    k = 1500 + v * 5200
    y = lp(y, k) * .7 + lp(y, k * .35) * .6
    for f, q, g in ((290, 2, 4), (480, 2.5, 3), (1100, 1.5, -3), (2600, 1.5, 3)):
        y = peak(y, f, q, g)
    y += bp(noise(n), 1800, 8500) * .045 * (.4 + v)
    return hp(y, max(35, hz(m) * .7)) * env(d, a, min(r, d * .5)) * (.55 + .45 * v) * .4


def spic(m, v=.7, d=.22):
    """a short stroke that lets the string ring"""
    y = bowed(m, d, v, 5, .008, d * .8, 0)
    return y * np.exp(-t_(d) * 9) * 1.7


# ---------- throats ----------
VOWEL = {
    'ah': ((760, 9, 1), (1180, 10, .6), (2700, 12, .3), (3600, 13, .16)), 'oh': ((440, 8, 1), (790, 9, .45), (2650, 12, .14), (3400, 13, .08)),
    'oo': ((310, 7, 1), (680, 9, .18), (2400, 12, .05), (3200, 13, .03)), 'mm': ((240, 5, 1), (900, 8, .06), (2100, 10, .03), (3000, 10, .01)),
}


def choir(m, d, v=.6, vowel='oh', voices=7, a=.35, r=.6, rough=0., fall=0.):
    n = int(d * SR)
    t, y = np.arange(n) / SR, np.zeros(n)
    for off in crowd(voices, 11):
        c = off + np.sin(TAU * (4.6 + rng.random() * 1.2) * t + rng.random() * 6) * (10 + 10 * rng.random()) \
            * np.clip(t * 1.6, 0, 1) + slow(n, 5) * 9 + fall * 100 * (t / d) ** 2
        s = lp(saw(hz(m) * 2 ** (c / 1200)), 1500, 1)
        if rough:
            s *= 1 - rough * (.5 + .5 * np.sin(np.cumsum(TAU * (hz(m) / 2 * (1 + .02 * slow(n, 9))) / SR)))
        y += s
    y /= voices ** .6
    k = 1 if m < 60 else 1.13
    z = sum(bp(y, f * k * (1 - .5 / q * 1.6), f * k * (1 + .5 / q * 1.6), 1) * g for f, q, g in VOWEL[vowel])
    z += bp(noise(n), 2200, 9000) * .03
    return z * env(d, a, min(r, d * .5)) * (.5 + .5 * v) * 1.5


def growl(m, d, v=.8):
    """something large breathes out"""
    n = int(d * SR)
    f = hz(m) * (1 + .07 * slow(n, 7)) * np.linspace(1.12, .86, n)
    x = np.tanh((saw(f) + .8 * saw(f * .5) + .4 * noise(n)) * 2.2)
    x *= .55 + .45 * np.sin(TAU * np.cumsum(23 + 6 * slow(n, 6)) / SR)
    y = bp(x, 180, 520) + .6 * bp(x, 700, 1300) + .5 * lp(x, 150)
    return y * env(d, d * .3, d * .5) * v * .6


# ---------- brass ----------
def brass(m, d, v=.7, voices=3, a=.07, r=.18, swell=0.):
    n = int(d * SR)
    t, y = np.arange(n) / SR, np.zeros(n)
    for off in crowd(voices, 6):
        c = off + slow(n, 4) * 4 - 45 * np.exp(-t * 38) + np.sin(TAU * 4.8 * t) * 5 * np.clip(t - .4, 0, 1)
        y += saw(hz(m) * 2 ** (c / 1200))
    y /= voices ** .6
    e = env(d, a, min(r, d * .5), .82)
    if swell:
        e *= (1 - swell) + swell * (t / d) ** 1.6
    e2 = e ** 2 * v
    lo, mid, hi = lp(y, 480), lp(y, 1500), lp(y, 5200)
    z = lo * (1 - e2 * .5) + mid * e2 * .9 + hi * e2 ** 2 * .75
    return hp(np.tanh(peak(z, 1150, 1.2, 3) * 1.3), 60) * e * (.4 + .6 * v) * .5


# ---------- keys ----------
@lru_cache(None)
def _piano(m, d, v):
    f, t, y = hz(m), t_(d), 0
    for i in range(1, 22):
        g = f * i * np.sqrt(1 + .0004 * i * i)
        if g > 9000:
            break
        a = np.exp(-i * (.34 - .2 * v)) / (1 + .1 * i) * abs(np.sin(np.pi * i / 7.4) + .12)
        for c in (-.7, .7):
            y = y + a * np.sin(TAU * g * 2 ** (c / 1200) * t + i) * (.7 * np.exp(-t * (.9 + i * .32) * (m / 60) ** 2) + .3 * np.exp(-t * .5 * (m / 60) ** 2))
    y += lp(noise(len(t)), 900 + 1800 * v) * np.exp(-t * 90) * .35 * v
    return y / np.abs(y).max() * env(d, .003, min(.4, d * .4))


def piano(m, d, v=.5):
    return _piano(m, round(d, 3), round(v, 1)) * (.35 + .65 * v)


def box(m, d=2.2, v=.6, wrong=0.):
    """a music box that has been lying in the mud"""
    t, f = t_(d), hz(m) * 2 ** (wrong / 1200)
    y = sum(g * np.sin(TAU * f * k * t) * np.exp(-t * q) for k, g, q in ((1, 1, 2.2), (2.76, .3, 5), (5.4, .16, 9), (8.9, .08, 16)))
    return (y + noise(len(t)) * np.exp(-t * 500) * .5) * env(d, .001, .3) * v * .6


def bell(m, d=4., v=.6, k=3.5, index=2.2):
    t, f = t_(d), hz(m)
    return np.sin(TAU * f * t + index * np.exp(-t * 2.6) * np.sin(TAU * f * k * t)) * np.exp(-t * 1.5) * env(d, .001, .5) * v * .6


# ---------- machines ----------
def acid(m, d, v=.7, open_=.5, q=5., sub=.4):
    n = int(d * SR)
    t = np.arange(n) / SR
    f = np.full(n, hz(m))
    x = saw(f) * .8 + saw(f * 1.006) * .5 + sub * np.sin(TAU * hz(m) * t)
    return np.tanh(sweep(x, 90 + (350 + 5200 * open_) * np.exp(-t * (7 + 5 * (1 - open_))), q) * 1.5) * env(d, .002, min(.04, d * .4)) * v * .55


def pad(m, d, v=.5, bright=.3, a=1.2):
    n = int(d * SR)
    y = sum(saw(np.full(n, hz(m) * 2 ** (c / 1200))) for c in (-14, -6, 0, 7, 13)) / 3
    return sweep(y, (260 + 2600 * bright) * (1 + .5 * slow(n, .5)).clip(.3), 1.1) * env(d, min(a, d * .4), min(1.6, d * .4)) * v * .5


# ---------- skins and scrap ----------
def drum(f, d, fall=.7, k=26, decay=5., hit=.5, tone=900, drive=1.6):
    t = t_(d)
    y = np.sin(TAU * (f * t + f * fall / k * (1 - np.exp(-k * t)))) * np.exp(-t * decay)
    y += .45 * np.sin(TAU * f * 1.59 * t) * np.exp(-t * decay * 1.7) + .25 * np.sin(TAU * f * 2.3 * t) * np.exp(-t * decay * 2.6)
    y += lp(noise(len(t)), tone) * np.exp(-t * 42) * hit * 1.6
    return np.tanh(y * drive) / np.tanh(drive) * env(d, .001, d * .3)


def taiko(v=1., p=0.):
    return drum(56 * 2 ** (p / 12), 1.5, .5, 20, 3.4, .7, 1500) * v


def boom(v=1.):
    return drum(34, 3.2, 1.1, 9, 1.5, .5, 260, 1.9) * v


def kick(v=1., hard=0.):
    y = drum(46, .5, 3.2, 38, 8, .5, 3200, 2 + hard * 3)
    return y * v


def tom(v=1., p=0.):
    return drum(88 * 2 ** (p / 12), .7, .55, 18, 6.5, .5, 2200) * v


def snare(v=1., long_=.18):
    t = t_(.5)
    y = np.sin(TAU * 188 * t) * np.exp(-t * 26) * .7 + np.sin(TAU * 331 * t) * np.exp(-t * 34) * .35
    y += bp(noise(len(t)), 900, 9500) * np.exp(-t / long_ * 2.6) * 1.1
    return np.tanh(y * 1.5) * v * .8


def metal(v=1., f=640., d=1.6, damp=3.2, seed=0):
    t, g = t_(d), np.random.default_rng(seed)
    y = sum(np.sin(TAU * f * r * t + i) * np.exp(-t * damp * (1 + i * .4)) / (1 + i * .3) for i, r in enumerate(np.sort(1 + g.random(8) * 7)))
    return (y / 3 + hp(noise(len(t)), 3000) * np.exp(-t * 130) * .7) * env(d, .0005, .2) * v * .6


def tick(v=1., lo=5000, k=90):
    t = t_(.12)
    return hp(noise(len(t)), lo) * np.exp(-t * k) * v * .5


def shake(v=1.):
    t = t_(.14)
    return bp(noise(len(t)), 3800, 11000) * np.sin(np.clip(t / .12, 0, 1) * np.pi) ** 1.5 * v * .5


def bone(v=1., p=0.):
    t, f = t_(.12), 820 * 2 ** (p / 12)
    return (np.sin(TAU * f * t) + .7 * np.sin(TAU * f * 1.63 * t)) * np.exp(-t * 58) * v * .5


def cymbal(v=1., d=3.5):
    t = t_(d)
    return hp(noise(len(t)) + metal(1, 1900, d, 1.2, 3) * 3, 3200) * np.exp(-t * 1.6) * v * .32


def rise(d, v=1., lo=300, hi=7000):
    n = int(d * SR)
    k = np.linspace(0, 1, n)
    return sweep(noise(n), lo * (hi / lo) ** k, 2.2) * k ** 2.2 * v * .5


def wind(d, v=1., lo=180, hi=900):
    n = int(d * SR)
    return sweep(noise(n), lo + (hi - lo) * (.5 + .4 * slow(n, .35)).clip(.05, 1), 1.6) * (.55 + .4 * slow(n, .4)).clip(.1) * v * .5


def embers(d, v=1.):
    n = int(d * SR)
    x = np.zeros(n)
    for i in rng.integers(0, n - 400, int(d * 7)):
        k = rng.integers(20, 300)
        x[i:i + k] += noise(k) * np.exp(-np.arange(k) / k * 5) * rng.random() ** 3
    return bp(x, 1200, 9000) * v * 1.6


# ---------- amplifiers, pipes and wood ----------
def ebass(m, d, v=.8, drive=1.6):
    """an electric bass played with the fingers: a round tone, a knock, a little of the amplifier"""
    n = int(d * SR)
    t = np.arange(n) / SR
    f = np.full(n, hz(m))
    y = np.sin(TAU * hz(m) * t) * .9 + sweep(saw(f), 160 + (500 + 1500 * v) * np.exp(-t * 9), 1.1) * .8 + pluck(m, d, .3, 2.2, .16, .4) * .5
    y += lp(noise(n), 1400) * np.exp(-t * 160) * .3 * v
    return np.tanh(y * drive) / np.tanh(drive) * env(d, .003, min(.05, d * .3)) * np.exp(-t * .7) * v * .7


def lead(m, d, frm=None, v=.8, wah=.6, glide=.09):
    """a guitar that sings: one string, far too much amplifier, and a foot on the wah. frm: bends up (or down) from there"""
    n = int(d * SR)
    t = np.arange(n) / SR
    c = (frm - m) * 100 * np.exp(-(t / glide) ** 1.5) if frm is not None else -35 * np.exp(-t * 45)
    c = c + np.sin(TAU * 5.4 * t) * 24 * np.clip((t - .28) * 2.4, 0, 1) + slow(n, 4) * 3
    f = hz(m) * 2 ** (c / 1200)
    p = rng.random()
    x = saw(f, p) - .8 * saw(f, p + .27) + .25 * saw(f * .5, p)
    x = np.tanh((x + noise(n) * .02) * 3.4 * (.55 + .45 * np.exp(-t * 1.4)))
    k = 420 + 1900 * (wah * np.clip(t / .11, 0, 1) * np.exp(-t * 1.9) + (1 - wah) * .5 + .22 * wah * np.sin(TAU * .9 * t + 1))
    y = sweep(x, k.clip(300), 3.2) * .55 + x * .3
    y = peak(peak(lp(hp(y, 170), 4400, 4), 2100, 1.3, 5), 500, 1, -3)
    y[:300] += noise(min(300, n)) * np.exp(-np.arange(min(300, n)) / 60) * .25 if n >= 300 else 0
    return y * env(d, .004, min(.09, d * .35)) * v * .42


def clean(m, d, v=.6):
    """a clean guitar with a chorus"""
    x = pluck(m, d + .1, .62, 3.4, .14, .5)
    t = t_(d + .1)
    y = x * .7 + bend(x, np.sin(TAU * .7 * t) * 9 - 5) * .45 + bend(x, np.sin(TAU * .9 * t + 2) * 9 + 5) * .45
    return y[:int(d * SR)] * env(d, .001, min(.3, d * .4)) * v * .6


def organ(m, d, v=.6, speed=6.4):
    """drawbars, and a loudspeaker that turns"""
    t = t_(d)
    w = np.sin(TAU * speed * t)
    y = sum(g * np.sin(TAU * hz(m) * k * t + .012 * k * hz(m) / speed * .02 * w + k) for k, g in ((.5, .7), (1, 1), (1.5, .6), (2, .5), (3, .25), (4, .22), (6, .1)))
    return np.tanh(y * 1.1) * (.8 + .2 * w) * env(d, .012, min(.12, d * .4)) * v * .3


def flute(m, d, v=.6, frm=None):
    """a wooden flute: more breath than tone, and it arrives a little late"""
    n = int(d * SR)
    t = np.arange(n) / SR
    c = np.sin(TAU * 4.9 * t) * 16 * np.clip((t - .25) * 2, 0, 1) + slow(n, 3) * 7 + ((frm - m) * 100 * np.exp(-t / .05) if frm is not None else -60 * np.exp(-t * 22))
    ph = TAU * np.cumsum(hz(m) * 2 ** (c / 1200)) / SR
    y = np.sin(ph) + .28 * np.sin(2 * ph + .4) + .1 * np.sin(3 * ph)
    b = bp(noise(n), hz(m) * .92, hz(m) * 1.09, 1) * 1.6 + bp(noise(n), 2200, 7000) * .05
    return (y * (.85 + .1 * np.sin(TAU * 4.9 * t)) + b * (.35 + .5 * np.exp(-t * 14))) * env(d, .06, min(.2, d * .4)) * v * .42


def marimba(m, d=1.2, v=.6):
    t, f = t_(d), hz(m)
    y = np.sin(TAU * f * t) * np.exp(-t * 5) + .32 * np.sin(TAU * f * 3.93 * t) * np.exp(-t * 17) + .1 * np.sin(TAU * f * 9.2 * t) * np.exp(-t * 42)
    return (y + lp(noise(len(t)), 1800) * np.exp(-t * 190) * .5) * env(d, .001, .2) * v * .55


def sitar(m, d, v=.6):
    """a long neck, and a bridge that buzzes"""
    x = pluck(m, d, .8, 5, .08, .3)
    t = t_(d)
    y = np.tanh(x * 3) * .5 + bp(np.tanh(x * 14), 1500, 6500) * .5 * (.4 + .6 * np.exp(-t * 2))
    return bend(np.concatenate([y, np.zeros(400)]), np.concatenate([-90 * np.exp(-t * 18) + np.sin(TAU * 5 * t) * 10 * np.clip(t - .3, 0, 1), np.zeros(400)]))[:len(t)] * env(d, .001, .2) * v * .55


def grind(m, d, v=.8, open_=.4):
    """a machine that hums a bass line through its teeth"""
    n = int(d * SR)
    t = np.arange(n) / SR
    f = np.full(n, hz(m))
    x = saw(f) + saw(f * 1.007) + .8 * np.sign(np.sin(TAU * hz(m) * .5 * t))
    y = np.tanh(sweep(np.tanh(x * 1.8), 110 + (300 + 3800 * open_) * np.exp(-t * 7), 3) * 2.2)
    return (y * .8 + np.sin(TAU * hz(m) * t) * .5) * env(d, .002, min(.03, d * .4)) * v * .45


def clap(v=1.):
    t = t_(.4)
    y = bp(noise(len(t)), 900, 5200)
    e = sum(np.exp(-np.clip(t - s, 0, None) * 220) * (t >= s) for s in (0, .011, .021)) * .7 + np.exp(-t * 17) * .5
    return y * e * v * .8


def hat(v=1., open_=False):
    d = .4 if open_ else .07
    t = t_(d)
    return hp(noise(len(t)) + metal(1, 3100, d, 2, 9) * 2, 6500) * np.exp(-t * (9 if open_ else 65)) * v * .4


def timbale(v=1., p=0.):
    t = t_(.5)
    f = 330 * 2 ** (p / 12)
    y = np.sin(TAU * (f * t + f * .12 / 30 * (1 - np.exp(-30 * t)))) * np.exp(-t * 13) + metal(1, f * 2.2, .5, 9, 4) * .7
    return (y + hp(noise(len(t)), 2500) * np.exp(-t * 90) * .4) * v * .6


def chirps(d, v=1., f=3200, rate=.6):
    """crickets and small birds, far apart"""
    n = int(d * SR)
    x = np.zeros(n)
    for _ in range(int(d * rate)):
        i, k, g = rng.integers(0, n - SR), rng.integers(2, 7), f * 2 ** (rng.normal() * .35)
        for q in range(k):
            t = t_(.03 + rng.random() * .05)
            o = i + int(q * SR * (.07 + rng.random() * .03))
            y = np.sin(TAU * (g * t + g * rng.normal() * 3 * t * t)) * np.sin(np.pi * t / t[-1]) ** 2
            x[o:o + len(y)] += y[:n - o] * (.3 + .7 * rng.random())
    return x * v * .1


# ---------- the room and the desk ----------
def hall(size=2.8, dark=3200, seed=5):
    g, n = np.random.default_rng(seed), int(size * SR)
    t, out = np.arange(n) / SR, []
    for _ in range(2):
        x = g.normal(size=n)
        y = lp(x, 500) * np.exp(-t / size * 5.2) * 1.5 + bp(x, 500, dark) * np.exp(-t / size * 7) + hp(x, dark) * np.exp(-t / size * 13) * .5
        y[:int(.018 * SR)] *= np.linspace(0, 1, int(.018 * SR)) ** 2
        out.append(hp(y, 110) / np.sqrt((y ** 2).sum()))
    return out


class Desk:
    """Collects notes. send: how much of a sound goes into the hall."""

    def __init__(self, d, tail=6., room=2.8, dark=3200):
        self.n, self.room, self.dark = int(d * SR), room, dark
        self.dry = np.zeros((2, self.n + int(tail * SR)))
        self.wet = np.zeros_like(self.dry)

    def add(self, x, t, g=1., pan=0., send=.25):
        i = int(t * SR)
        if i < 0:
            x, i = x[-i:], 0
        x = x[:self.dry.shape[1] - i]
        a = (pan + 1) * np.pi / 4
        for c, k in enumerate((np.cos(a), np.sin(a))):
            self.dry[c, i:i + len(x)] += x * g * k * 1.2
            self.wet[c, i:i + len(x)] += x * g * (.35 + .65 * k) * send

    def done(self, loop=True):
        y = self.dry + np.stack([fftconvolve(w, h)[:self.dry.shape[1]] for w, h in zip(self.wet, hall(self.room, self.dark))]) * 1.5
        if loop:  # what still rings at the end belongs to the beginning
            y[:, :y.shape[1] - self.n] += y[:, self.n:]
            y = y[:, :self.n]
        return y


def even(y, want, most=9.):
    """moves the balance of low and high notes towards what sounds full on small and large speakers. want: dB below the whole, per octave band"""
    F = np.fft.rfft(y)  # over the whole loop, so that its end still fits its beginning
    f, e = np.fft.rfftfreq(y.shape[1], 1 / SR), (np.abs(F) ** 2).sum(0)
    edge = (20, 60, 200, 800, 3000, 8000, 16000)
    have = [10 * np.log10(e[(f >= a) & (f < b)].sum() / e.sum() + 1e-9) for a, b in zip(edge, edge[1:])]
    g = np.clip(np.array(want) - have, -most, most) * .85
    mid = np.log([np.sqrt(a * b) for a, b in zip(edge, edge[1:])])
    x = np.log(np.maximum(f, 1))
    curve = np.convolve(np.interp(np.linspace(0, x[-1], 2000), mid, g), np.hanning(240) / np.hanning(240).sum(), 'same')
    k = np.interp(x, np.linspace(0, x[-1], 2000), curve)
    return np.fft.irfft(F * 10 ** (k / 20) * (f > 28), y.shape[1])


def master(y, rms, want=(-12, -6, -4.5, -8, -15.5, -25), top=.86, warm=1.15):
    """balance, loudness, a little warmth, and no peak above top"""
    y = even(y, want)
    e = np.sqrt(np.convolve((y ** 2).mean(0), np.ones(4096) / 4096, 'same'))
    y *= rms / np.sqrt(np.mean(e[e > e.max() * .1] ** 2))
    y = np.tanh(y * warm) / warm
    p = np.abs(y).max(0)
    k = 480
    p = np.max([np.roll(p, s) for s in range(-k, k + 1, 48)], 0)
    g = np.minimum(1, top / np.maximum(p, 1e-6))
    g = np.minimum(g, np.convolve(np.concatenate([g[-2400:], g, g[:2400]]), np.hanning(2400) / np.hanning(2400).sum(), 'same')[2400:-2400])
    return y * g
