"""Speaks tools/lines.json with the free Kokoro model and writes voice/<faction>.mp3 plus voice/<faction>.json.

Only needed when lines change: python tools/voices.py <faction s|m|r|e> <kokoro.onnx> <voices.bin>
Needs: pip install kokoro-onnx soundfile scipy (on this PC everything is ready in C:/Education/Tools/kokoro). In the json every unit lists [start, length] per line, in seconds.
"""
import json, sys, pathlib
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, resample
from kokoro_onnx import Kokoro

F, MODEL, VOICES = sys.argv[1:4]
ROOT = pathlib.Path(__file__).resolve().parent.parent
SR = 24000
rng = np.random.default_rng(7)
# voice, pace, pitch in semitones
CAST = {
    's_worker': ('bm_fable', 1.12, 0), 's_gun': ('am_michael', 1.15, 0), 's_burn': ('am_fenrir', 1.05, -2.5), 's_catch': ('af_river', 1.05, 0), 's_beast': ('am_michael', 1.0, -3),
    's_walk': ('bf_emma', 1.1, 0), 's_tank': ('am_onyx', 1.12, -1), 's_ship': ('bm_george', 1.05, -1), 's_fort': ('bf_isabella', 1.0, -2),
    'm_worker': ('af_nicole', 1.25, 1), 'm_claw': ('af_nicole', 1.35, 3), 'm_acid': ('am_echo', 1.05, -2), 'm_burst': ('am_adam', 1.0, -3),
    'm_moth': ('af_nicole', 1.2, 4), 'm_spore': ('bf_isabella', .95, -1), 'm_col': ('am_onyx', .95, -5),
    # Robots: the last number is the note they hum on, in semitones from 130 Hz
    'r_mite': ('af_sky', 1.2, 7), 'r_worker': ('af_sarah', 1.1, 2), 'r_thresh': ('am_fenrir', .95, -9), 'r_auto': ('bm_george', 1.0, -5), 'r_weld': ('af_sky', 1.1, 4),
    'r_tri': ('bf_emma', .92, -2), 'r_bomb': ('bm_daniel', .92, -7), 'r_moloch': ('am_onyx', .85, -14), 'r_titan': ('bm_george', .85, -16), 'r_silo': ('bm_george', .85, -12),
    'e_worker': ('af_nova', 1.12, 0), 'e_guard': ('am_michael', 1.1, 0), 'e_rail': ('bf_emma', 1.0, -1), 'e_aegis': ('am_onyx', 1.0, -2),
    'e_tank': ('am_eric', 1.1, -1), 'e_wing': ('af_bella', 1.15, 0), 'e_frig': ('bm_george', 1.05, 0), 'e_dread': ('bf_isabella', .92, -1),
    'm_brute': ('am_fenrir', .95, -4), 'm_shell': ('am_onyx', .9, -6), 'm_veil': ('af_nicole', 1.1, 3), 'm_vat': ('bm_george', .8, -6), 'm_deep': ('am_onyx', .82, -7),
}
# The same lines from somebody else: people come in more than one shape (LOOKS in src/render/looks.js)
OTHERS = {
    's_worker_b': ('af_sarah', 1.12, 0), 's_gun_b': ('af_kore', 1.15, 0), 's_gun_c': ('bm_lewis', 1.05, -2), 's_gun_d': ('af_aoede', 1.15, 0), 's_burn_b': ('af_alloy', 1.05, -2),
    's_catch_b': ('am_puck', 1.05, -1), 's_walk_b': ('bm_fable', 1.1, -1), 'e_worker_b': ('am_eric', 1.12, 0), 'e_guard_b': ('af_bella', 1.1, 0), 'e_aegis_b': ('bf_alice', 1.0, -1),
}
tts = Kokoro(MODEL, VOICES)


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


fx = {'s': survivors, 'm': mutants, 'r': robots, 'e': elites}[F]
lines = json.loads((ROOT / 'tools/lines.json').read_text('utf8'))
parts, index, at = [], {}, 0
for unit, kinds in [(u, k) for u, k in lines.items()] + [(u, lines[u[:-2]]) for u in OTHERS]:
    if unit[0] != F:
        continue
    for kind, texts in kinds.items():
        for text in texts:
            y = fx(text, *(CAST | OTHERS)[unit])
            y *= .13 / np.sqrt(np.mean(y[np.abs(y) > .02 * np.abs(y).max()] ** 2))
            y = np.tanh(y * 1.1)
            loud = np.flatnonzero(np.abs(y) > .004)
            y = y[:loud[-1] + 1]
            y[-600:] *= np.linspace(1, 0, 600)
            index.setdefault(unit, {}).setdefault(kind, []).append([round(at / SR, 3), round(len(y) / SR, 3)])
            gap = np.zeros(int(.2 * SR))
            parts += [y, gap]
            at += len(y) + len(gap)
out = ROOT / 'voice'
sf.write(out / f'{F}.mp3', np.concatenate(parts).astype(np.float32), SR, format='MP3', compression_level=.72)
(out / f'{F}.json').write_text(json.dumps(index, separators=(',', ':')), 'utf8')
n = sum(len(t) for u in index.values() for t in u.values())
print(F, n, 'lines', round(at / SR, 1), 's', (out / f'{F}.mp3').stat().st_size // 1024, 'KB, longest', max(d for u in index.values() for t in u.values() for _, d in t))
