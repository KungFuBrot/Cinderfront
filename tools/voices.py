"""Speaks tools/lines.json with the free Kokoro model and writes voice/<faction>.mp3 plus voice/<faction>.json.

Only needed when lines change: python tools/voices.py <faction k|c|o> <kokoro.onnx> <voices.bin>
Needs: pip install kokoro-onnx soundfile scipy. In the json every unit lists [start, length] per line, in seconds.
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
    'k_worker': ('bm_fable', 1.12, 0), 'k_guard': ('am_michael', 1.15, 0), 'k_breaker': ('am_fenrir', 1.05, -2.5), 'k_medic': ('af_river', 1.1, 1),
    'k_hunter': ('bf_emma', 1.1, 0), 'k_tank': ('am_onyx', 1.12, -1), 'k_zep': ('bm_george', 1.05, -1),
    'c_worker': ('af_nicole', 1.25, 1), 'c_rip': ('af_nicole', 1.35, 3), 'c_spit': ('am_echo', 1.05, -2), 'c_bloat': ('am_adam', 1.0, -3),
    'c_moth': ('af_nicole', 1.2, 4), 'c_mother': ('bf_isabella', .95, -1), 'c_plow': ('am_onyx', .95, -5),
    'o_worker': ('bf_alice', 1.05, 0), 'o_blade': ('bm_daniel', 1.0, 0), 'o_stalk': ('af_sky', 1.08, -1), 'o_lens': ('bf_lily', 1.05, 1),
    'o_weaver': ('bf_isabella', .95, 0), 'o_mono': ('bm_george', .92, -4), 'o_seraph': ('af_heart', .95, 0),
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


def cartel(t, v, p, s):  # speaking tube and radio: narrow, a little overdriven, squelch at both ends
    x = speak(t, v, p, s)
    x = x / np.abs(x).max()
    y = np.tanh(band(x, 380, 3300) * 3.2) * .55 + x * .22
    y = np.concatenate([np.zeros(700), y, np.zeros(900)])
    hiss = band(rng.normal(size=len(y)), 900, 5000, 2)
    env = np.full(len(y), .012)
    env[:700] = .09
    env[-900:] = np.linspace(.12, 0, 900)
    return y + hiss * env


def choir(t, v, p, s):  # many mouths: three voices slightly apart, trembling, in a wet cave
    a, b, c = speak(t, v, p, s), speak(t, v, p * 1.02, s - 5), speak(t, 'af_nicole', p * .97, s + 2)
    x = mix((a, .8, .03), (b, .75, 0), (c, .9, .055))
    n = np.arange(len(x)) / SR
    x *= 1 - .28 * (.5 + .5 * np.sin(n * 2 * np.pi * 19 + 3 * np.sin(n * 9)))
    return room(x, .7, .4, 150, 2600)


def conclave(t, v, p, s):  # clockwork: metallic comb, an octave below as a shadow, long bright hall
    x, low = speak(t, v, p, s), speak(t, v, p, s - 7)
    y = mix((x, 1, 0), (x, .42, .0065), (x, -.3, .0118), (low, .25, .01))
    return room(y, 1.3, .42, 500, 7000)


fx = {'k': cartel, 'c': choir, 'o': conclave}[F]
lines = json.loads((ROOT / 'tools/lines.json').read_text('utf8'))
parts, index, at = [], {}, 0
for unit, kinds in lines.items():
    if unit[0] != F:
        continue
    for kind, texts in kinds.items():
        for text in texts:
            y = fx(text, *CAST[unit])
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
