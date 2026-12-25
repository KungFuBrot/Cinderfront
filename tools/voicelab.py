"""What voices.py and story.py share: speaking with Kokoro, and what the four factions do to a voice."""
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, resample
from kokoro_onnx import Kokoro

SR = 24000
rng = np.random.default_rng(7)
tts = None


def load(model, voices):
    global tts
    tts = Kokoro(model, voices)


def trim(x):
    on = np.flatnonzero(np.abs(x) > .012)
    return x[max(0, on[0] - 240):on[-1] + 900] if len(on) else x


def speak(text, voice, pace, semi):
    """Raise or lower the voice without changing the pace: speak slower or faster, then resample."""
    k = 2 ** (semi / 12)
    x, _ = tts.create(text, voice=voice, speed=float(np.clip(pace / k, .5, 2)), lang='en-gb' if voice[0] == 'b' else 'en-us')
    return trim(resample(x, int(len(x) / k)))


def band(x, lo, hi, n=3):
    return sosfilt(butter(n, [lo, hi], 'bandpass', fs=SR, output='sos'), x)


def mix(*layers):  # (signal, gain, delay in s)
    out = np.zeros(max(len(x) + int(d * SR) for x, _, d in layers))
    for x, g, d in layers:
        i = int(d * SR)
        out[i:i + len(x)] += x * g
    return out


def room(x, length, wet, lo, hi):
    n = int(length * SR)
    ir = band(rng.normal(size=n), lo, hi, 2) * np.exp(-np.arange(n) / n * 5.5)
    return mix((x, 1, 0), (fftconvolve(x, ir / np.sqrt((ir ** 2).sum())), wet, .012))


def survivors(t, v, p, s):  # speaking tube and radio: narrow, a little overdriven, squelch at both ends
    x = speak(t, v, p, s)
    x = x / np.abs(x).max()
    y = np.tanh(band(x, 380, 3300) * 3.2) * .55 + x * .22
    y = np.concatenate([np.zeros(700), y, np.zeros(900)])
    hiss = band(rng.normal(size=len(y)), 900, 5000, 2)
    env = np.full(len(y), .012)
    env[:700] = .09
    env[-900:] = np.linspace(.12, 0, 900)
    return y + hiss * env


def mutants(t, v, p, s):  # many mouths: three voices slightly apart, trembling, in a wet cave
    a, b, c = speak(t, v, p, s), speak(t, v, p * 1.02, s - 5), speak(t, 'af_nicole', p * .97, s + 2)
    x = mix((a, 1.15, 0), (b, .5, .02), (c, .5, .045))  # one of them leads, so that the words can be made out
    n = np.arange(len(x)) / SR
    x *= 1 - .2 * (.5 + .5 * np.sin(n * 2 * np.pi * 19 + 3 * np.sin(n * 9)))
    return room(x, .7, .26, 150, 3600)


def robots(t, v, p, s):  # no lungs, no mercy: the words are played by a growling tone that never changes its note
    x = speak(t, v, p, 0)
    x = np.concatenate([x / np.abs(x).max(), np.zeros(1200)])
    n, f = np.arange(len(x)) / SR, 130 * 2 ** (s / 12)
    buzz = 2 * (n * f % 1) - 1 + .7 * (2 * (n * f * 1.008 % 1) - 1) + .6 * (2 * (n * f / 2 % 1) - 1)
    edges = np.geomspace(80, 7600, 26)
    smooth = butter(2, 40, 'lowpass', fs=SR, output='sos')
    y = np.zeros(len(x))
    for lo, hi in zip(edges, edges[1:]):
        env = np.maximum(sosfilt(smooth, np.abs(band(x, lo, hi, 2))), 0)
        carrier = band(buzz if lo < 3200 else rng.normal(size=len(x)) * .8, lo, hi, 2)
        y += carrier / np.sqrt(np.mean(carrier ** 2)) * env
    y = y / np.abs(y).max() * .8 + band(x, 700, 5200) * .5  # the consonants stay human, or nobody would understand them
    y = mix((y, 1, 0), (y, .35, .0058), (y, .2, .0131))  # tin housing
    click = (rng.normal(size=900) * .5 + np.sin(2 * np.pi * f * n[:900])) * np.exp(-n[:900] * 160) * .5  # a relay closes
    return room(mix((click, 1, 0), (np.tanh(y * 1.8) * .7, 1, .05)), .45, .2, 150, 4200)


def elites(t, v, p, s):  # a perfect line from orbit: clear, close, with the size of the ship behind it
    x = speak(t, v, p, s)
    x = x / np.abs(x).max()
    y = band(x, 160, 7200) * .9 + np.tanh(band(x, 900, 4200) * 2) * .16
    n = np.arange(1100) / SR
    ping = np.sin(2 * np.pi * 1568 * n) * np.exp(-n * 90) * .14
    return room(mix((ping, 1, 0), (y, 1, .07), (ping * .7, 1, .1 + len(y) / SR)), .9, .13, 300, 6500)


def level(y):
    """Equal loudness, no clipping, no silence at the end."""
    y = y * .13 / np.sqrt(np.mean(y[np.abs(y) > .02 * np.abs(y).max()] ** 2))
    y = np.tanh(y * 1.1)
    loud = np.flatnonzero(np.abs(y) > .004)
    y = y[:loud[-1] + 1]
    y[-600:] *= np.linspace(1, 0, 600)
    return y
