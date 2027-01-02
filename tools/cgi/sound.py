"""Sound of the scene in the hall and at the gate: python tools/cgi/sound.py <work folder>   (needs kokoro-onnx; the variable KOKORO names the folder of the model) -> scene.wav

The times follow the frames in shots.py, 24 per second. filmsound.py puts the scene into the whole film."""
import json, os, pathlib, sys
from functools import lru_cache
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve, resample

ROOT, OUT = pathlib.Path(__file__).resolve().parent.parent.parent, pathlib.Path(sys.argv[1])
sys.path.insert(0, str(ROOT / 'tools'))
import band as Z
from band import SR, TAU, boom, bowed, bp, brass, choir, cymbal, drum, env, growl, hall, hp, hz, kick, lp, metal, noise, pad, peak, power, rise, slow, snare, spic, \
    sweep, t_, taiko, wind

A, B, C, CUT, END = 0, 138 / 24, 206 / 24, 318 / 24, 17.25  # move() shifts them
TURN = 98  # the frame in which the mind makes up its own
at = lambda shot, f: shot + (f - 1) / 24
KOKORO = pathlib.Path(os.environ.get('KOKORO', 'kokoro'))


def move(t):
    global A, B, C, CUT, END
    A, B, C, CUT, END = (x + t for x in (A, B, C, CUT, END))


@lru_cache(None)
def narrator():
    from kokoro_onnx import Kokoro
    return Kokoro(str(KOKORO / 'kokoro-v1.0.onnx'), str(KOKORO / 'voices-v1.0.bin'))


def speak(text, pace=.91, pitch=-1.6):
    f = OUT / ('say_' + ''.join(c for c in text if c.isalnum())[:24] + '.wav')
    if not f.exists():
        tts, k = narrator(), 2 ** (pitch / 12)
        x, r = tts.create(text, voice='bm_george', speed=pace / k, lang='en-gb')
        on = np.flatnonzero(np.abs(x) > .012)
        x = x[max(0, on[0] - 300):on[-1] + 2400]
        x = resample(x, int(len(x) / k * SR / r))
        x[-1500:] *= np.linspace(1, 0, 1500)
        sf.write(f, (x / np.sqrt(np.mean(x[np.abs(x) > .05 * np.abs(x).max()] ** 2)) * .1).astype(np.float32), SR)
    return sf.read(f)[0]


_rec = {}


def rec(name, i=0):
    """a recording from the game"""
    if not _rec:
        x, r = sf.read(ROOT / 'sfx/sfx.mp3')
        index = json.loads((ROOT / 'sfx/sfx.json').read_text('utf8'))['index']
        _rec.update(x=x if x.ndim == 1 else x.mean(1), r=r, ix=index)
        _rec['first'] = int(np.abs(_rec['x'][:int(r * .4)]).argmax())
    t, d = _rec['ix'][name][i % len(_rec['ix'][name])][:2]
    a = max(0, _rec['first'] + round((t - .1) * _rec['r']) - 40)
    y = _rec['x'][a:a + int(d * _rec['r'])]
    return resample(y, int(len(y) * SR / _rec['r'])) if _rec['r'] != SR else y


def tone(f, d, shape=(1, .5, .33, .2, .12)):
    """f: a number or a curve in Hz"""
    n = int(d * SR)
    p = TAU * np.cumsum(np.broadcast_to(f, n)) / SR
    return sum(a * np.sin(p * (i + 1)) for i, a in enumerate(shape))


def servo(d, a, b, v=1.):
    """a strong little motor that turns something heavy"""
    n = int(d * SR)
    k = np.linspace(0, 1, n)
    f = a + (b - a) * np.sin(k * np.pi) ** .6
    x = np.tanh(tone(f, d, (1, .7, .5, .5, .3)) * 1.4) * .5 + bp(noise(n), 1500, 6000) * .25 + tone(f * 3.02, d, (.3, .2)) * .4
    return bp(x, 180, 6500) * env(d, .02, .06) * v * .4


def clunk(v=1., seed=0):
    """a big switch falls, far away in a steel hall"""
    x = np.zeros(int(1.6 * SR))
    for y, g in ((drum(72, .6, .6, 30, 9, 1., 1800), .9), (metal(1, 210, 1.5, 4.5, seed), .8), (metal(1, 640, .8, 8, seed + 4), .4)):
        x[:len(y)] += y[:len(x)] * g
    return x * v


def spark(v=1.):
    n = int(.16 * SR)
    return hp(noise(n) * (np.random.default_rng(3).random(n) > .6), 1800) * env(.16, .001, .1) * v * .5 + tone(100, .16, (0, .4, 0, .4, 0)) * env(.16, .002, .08) * v * .3


def step(v=1., i=0):
    """thirty machines put down a foot at once"""
    x = np.zeros(int(1.4 * SR))
    for k in range(9):
        o = int((abs(np.random.default_rng(i * 20 + k).normal()) * .012) * SR)
        for y, g in ((drum(48 + k * 3, .5, .7, 26, 9, 1., 1100), .34), (metal(1, 300 + k * 70, .7, 10, k + i), .10)):
            y = y[:len(x) - o]
            x[o:o + len(y)] += y * g
    return x * v


def music(k, name=True):
    b = .513 / 2
    # A: something hums, and nobody asks what it thinks about
    for m, g in ((26, .5), (38, .35), (45, .2), (53, .13), (57, .12)):
        k.add(pad(m, 4.2, .7, .25, 1.6), A, g, (m - 45) * .02, .5)
    for i, m in enumerate((62, 65, 64, 57)):
        k.add(bowed(m + 12, 1.5, .3, 4, .4, .6), A + .3 + i * .85, .12, .3, .7)
    k.add(bowed(74, 1.8, .7, 6, 1.4, .05), at(A, TURN) - 1.8, .16, -.3, .5)
    k.add(rise(.95, 1.), at(A, TURN) - .95, .30, 0, .4)
    # the eye opens
    t = at(A, TURN + 6)
    for m, g in ((26, .55), (33, .3), (38, .42), (39, .22), (45, .24)):
        k.add(brass(m, 1.6, 1., 5, .03, 1.1), t, g, (m - 36) * .05, .7)
    k.add(power(26, 1.5, False, 0), t, .3, -.6, .3)
    k.add(power(26, 1.5, False, 1), t, .3, .6, .3)
    k.add(boom(1), t, 1.1, 0, .6)
    k.add(choir(50, 1.5, .8, 'ah', 9, .05, .7), t, .22, -.2, .8)
    # B: a heart that is none
    for i in range(6):
        s = B + .05 + i * .47
        k.add(kick(.9), s, .5, 0, .2)
        k.add(kick(.6), s + .16, .4, 0, .2)
    for m in (50, 51, 57):
        k.add(bowed(m + 12, 2.8, .5 + (m == 51) * .2, 6, 1.6, .06), B, .11, (m - 53) * .1, .6)
    k.add(growl(26, 1.0), at(B, 33), .25, 0, .4)
    k.add(rise(1.3, 1., 200, 5000), C - .85, .25, 0, .4)
    # C: they march
    first = at(C, (1 - .35) / .08125)
    for i in range(1, 9):
        s = first + i * .513
        if s > at(C, 104):
            break
        k.add(taiko(1), s, .55 + .03 * i, -.15, .3)
        k.add(taiko(.7, 5), s + .513 * .75, .4, .25, .3)
        if i > 2:
            k.add(snare(.7, .16), s + .513 / 2, .28, .1, .3)
        for j in range(4):
            k.add(spic((50, 50, 51, 50, 53, 51, 50, 48)[(i * 4 + j) % 8], .9 if j == 0 else .6), s + j * .513 / 4, .42, -.4, .25)
            k.add(spic((38, 38, 39, 38, 41, 39, 38, 36)[(i * 4 + j) % 8], .9 if j == 0 else .6), s + j * .513 / 4, .42, .4, .25)
    for i, ch in enumerate(((26, 38, 50, 57), (24, 36, 51, 55), (22, 34, 50, 58))):
        s, d = first + (2 + i * 2) * .513, 1.05
        for m in ch:
            k.add(brass(m, d, .95, 4, .04, .3, .3), s, .26, (m - 40) * .03, .45)
            if m > 45:
                k.add(choir(m + 12, d, .9, 'ah', 7, .06, .3), s, .16, (m - 53) * -.05, .7)
    k.add(rise(1.7, 1.2), at(C, 104) - 1.7, .4, 0, .4)
    k.dry[:, int(CUT * SR):] = 0
    k.wet[:, int(CUT * SR):] = 0
    if not name:
        return
    k.add(boom(1), CUT + 1.75, .9, 0, .7)
    for m in (38, 45, 50, 53):
        k.add(choir(m, 2.6, .6, 'oh', 8, .5, 1.6), CUT + 1.75, .2, (m - 46) * .04, .8)


def noises(k):
    # A: transformers, air, then the power fails
    d = at(0, TURN)
    hum = tone(50 * (1 + .002 * slow(int(d * SR), 1)), d, (.7, 1, .3, .6, .2, .3, 0, .2)) * .16
    fall = tone(np.geomspace(100, 22, int(.5 * SR)), .5, (1, .6, .5, .3)) * env(.5, .005, .3) * .22
    k.add(hum * env(d, .6, .02), A, .5, 0, .2)
    k.add(fall, at(A, TURN - 1), .9, 0, .4)
    k.add(wind(4, .6, 120, 500), A, .5, .2, .3)
    k.add(clunk(1, 1), at(A, TURN - 8), .30, -.1, .8)
    k.add(clunk(1, 2), at(A, TURN), .75, 0, .8)
    hot = tone(55 * (1 + .01 * slow(int(4.4 * SR), 5)), 4.4, (.6, .9, .7, .6, .5, .4, .3))
    k.add(lp(np.tanh(hot), 900) * env(4.4, .05, .3) * .2, at(A, TURN + 6), .55, 0, .3)
    for i, x in enumerate((-24.2, -15.4, -6.6, 2.2, 11)):  # the lamps go red one after another, towards us
        f = TURN + 6 + (x + 30) / 42 * (138 - TURN - 6)
        k.add(clunk(1, 10 + i), at(A, f), .35 + i * .13, (-.25, .25)[i % 2], .9 - i * .12)
        k.add(spark(), at(A, f) + .04, .2 + i * .06, (.3, -.3)[i % 2], .5)
    # B: eyes, head, neck
    for f, v in ((20, .7), (25.5, .8), (29.5, 1.)):
        k.add(spark(1), at(B, f), v * .55, .3, .3)
        k.add(tone(np.linspace(900, 1900, int(.1 * SR)), .1, (1, .3)) * env(.1, .002, .06) * .12, at(B, f), v, .3, .4)
    k.add(tone(np.linspace(380, 760, int(1.5 * SR)), 1.5, (.6, .2, .2)) * env(1.5, .3, .8) * .05, at(B, 29.5), .8, .3, .5)
    k.add(servo(.30, 90, 420), at(B, 32), .85, .3, .3)
    k.add(clunk(.6, 5), at(B, 37), .5, .3, .4)
    k.add(servo(.24, 140, 610), at(B, 43), .8, .35, .3)
    k.add(metal(.7, 900, .5, 14, 7), at(B, 48), .4, .35, .3)
    # C: the gate
    k.add(servo(.55, 40, 70, 1.4), at(C, 1), .5, 0, .5)
    k.add(clunk(1, 21), at(C, 6), .6, -.1, .7)
    k.add(clunk(1, 22), at(C, 11), .8, .1, .7)
    t = at(C, 14)
    for n, i, g, p in (('impact', 0, 1.3, 0), ('boom', 0, 1.2, -.2), ('shell', 1, 1., .3), ('collapse', 0, .8, 0), ('crash', 0, .8, -.5), ('shatter', 0, .5, .5)):
        k.add(rec(n, i), t, g, p, .4)
    k.add(boom(1), t, 1.5, 0, .5)
    k.add(lp(noise(int(2.6 * SR)), 240) * np.exp(-t_(2.6) * 1.7) * .9, t, .9, 0, .3)
    r = np.random.default_rng(6)
    for i in range(16):  # pieces come down
        k.add(metal(r.uniform(.4, 1), r.uniform(140, 700), 1.1, 6, i), t + .5 + abs(r.normal()) * .7, .35 * r.random() + .1, r.uniform(-.8, .8), .4)
    fire = bp(noise(int(4.2 * SR)), 90, 900) * (.6 + .5 * slow(int(4.2 * SR), 9)).clip(.1) * env(4.2, .5, .1)
    k.add(fire, t + .3, .16, -.3, .1)
    k.add(Z.embers(4, 1.), t + .4, .6, .3, .1)
    for i in range(2, 10):  # left, right, left
        f = (i - .35) / .08125
        if f < 104:
            k.add(step(1, i), at(C, f), .35 + .1 * i, 0, .35)
    k.add(servo(.5, 80, 360), at(C, 76), .5, -.1, .3)
    n = int(.70 * SR)
    k.add((tone(np.geomspace(140, 2600, n), .7, (1, .5, .4, .2)) + .4 * tone(np.geomspace(143, 2680, n), .7)) * np.linspace(0, 1, n) ** 2 * .2, at(C, 104) - .7, 1., 0, .3)
    d = CUT - at(C, 104)
    n = int(d * SR)
    ray = np.tanh((tone(np.geomspace(900, 95, n), d, (1, .8, .7, .6, .5)) + noise(n) * 1.2) * 1.6)
    k.add(ray * env(d, .002, .01), at(C, 104), .55, 0, .3)
    k.add(rec('beam', 0)[:n], at(C, 104), .9, 0, .2)
    k.add(boom(1)[:n], at(C, 104), .9, 0, 0)
    k.dry[:, int(CUT * SR):] = 0
    k.wet[:, int(CUT * SR):] *= 0
    k.add(metal(.5, 70, 2.5, 1.6, 2), CUT + .02, .16, 0, .8)  # the ears ring


def main():
    n = int(END * SR)
    m, e = Z.Desk(END, 2, 3.4, 3800), Z.Desk(END, 2, 2.4, 4200)
    music(m)
    noises(e)
    m, e = Z.master(m.done(False)[:, :n], .12, (-10, -6, -5, -8, -14, -22)), e.done(False)[:, :n]
    v = np.zeros(n)
    for text, t in (('We built a mind, and told it to keep the lights on.', .35), ('It did.', CUT + .75)):
        x = speak(text)
        i = int(t * SR)
        v[i:i + len(x)] += x
        print(text, round(t, 2), '->', round(t + len(x) / SR, 2))
    v = peak(peak(v, 180, .9, 2), 3200, 1, 3)
    talk = lp((np.abs(v) > .01).astype(float), 2, 1).clip(0, 1)
    room = [fftconvolve(v, h)[:n] * .06 for h in hall(1.9, 3000, 9)]
    y = np.stack([m[c] * .8 * (1 - .5 * talk) + np.tanh(e[c] * .5) * .8 * (1 - .4 * talk) + v * 1.35 + room[c] for c in (0, 1)])
    y = np.tanh(y * 1.2) / 1.2
    y *= .9 / np.abs(y).max()
    y[:, -int(.8 * SR):] *= np.linspace(1, 0, int(.8 * SR)) ** 1.5
    sf.write(OUT / 'scene.wav', y.T.astype(np.float32), SR)
    q = lambda a, b: round(float(20 * np.log10(np.sqrt(np.mean(y[:, int(a * SR):int(b * SR)] ** 2)) + 1e-9)), 1)
    print('dB  A', q(0, 3.7), 'dark', q(4.06, 4.27), 'eye', q(4.3, 5.7), 'B', q(B, C), 'gate', q(C, C + .5), 'blast', q(C + .55, C + 1.4), 'march', q(C + 1.6, C + 4), 'shot', q(CUT - .37, CUT), 'after', q(CUT + .1, CUT + .7), 'name', q(CUT + 1.7, END))


if __name__ == '__main__':
    main()
