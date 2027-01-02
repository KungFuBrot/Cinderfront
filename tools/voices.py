"""Speaks tools/lines.json with the free Kokoro model and writes voice/<faction>.mp3 plus voice/<faction>.json.

Only needed when lines change: python tools/voices.py <faction s|m|r|e> <kokoro.onnx> <voices.bin>
Needs: pip install kokoro-onnx soundfile scipy. In the json every unit lists [start, length] per line, in seconds.
"""
import json, sys, pathlib
import numpy as np, soundfile as sf
import voicelab
from voicelab import SR, survivors, mutants, robots, elites, level

F, MODEL, VOICES = sys.argv[1:4]
ROOT = pathlib.Path(__file__).resolve().parent.parent
# voice, pace, pitch in semitones
CAST = {
    's_worker': ('bm_fable', 1.12, 0), 's_gun': ('af_kore', 1.15, 0), 's_burn': ('am_fenrir', 1.05, -2.5), 's_catch': ('af_river', 1.05, 0), 's_beast': ('am_michael', 1.0, -3),
    's_walk': ('bf_emma', 1.1, 0), 's_tank': ('am_onyx', 1.12, -1), 's_ship': ('bm_george', 1.05, -1), 's_fort': ('bf_isabella', 1.0, -2),
    'm_worker': ('af_nicole', 1.25, 1), 'm_claw': ('af_nicole', 1.35, 3), 'm_acid': ('am_echo', 1.05, -2), 'm_burst': ('am_adam', 1.0, -3),
    'm_wasp': ('af_nicole', 1.3, 5), 'm_spore': ('bf_isabella', .95, -1), 'm_col': ('am_onyx', .95, -5),
    # Robots: the last number is the note they hum on, in semitones from 130 Hz
    'r_mite': ('af_sky', 1.2, 7), 'r_worker': ('af_sarah', 1.1, 2), 'r_thresh': ('am_fenrir', .95, -9), 'r_auto': ('bm_george', 1.0, -5), 'r_weld': ('af_sky', 1.1, 4),
    'r_tri': ('bf_emma', .92, -2), 'r_tetra': ('bf_emma', .86, -10), 'r_bomb': ('bm_daniel', .92, -7), 'r_harb': ('am_onyx', .9, -13), 'r_titan': ('bm_george', .85, -16), 'r_silo': ('bm_george', .85, -12),
    'e_worker': ('af_nova', 1.12, 0), 'e_guard': ('am_michael', 1.1, 0), 'e_rail': ('bf_emma', 1.0, -1), 'e_aegis': ('am_onyx', 1.0, -2),
    'e_inq': ('bm_daniel', 1.0, -3),
    'e_tank': ('am_eric', 1.1, -1), 'e_exo': ('af_kore', 1.08, -1), 'e_wing': ('af_bella', 1.15, 0), 'e_frig': ('bm_george', 1.05, 0), 'e_dread': ('bf_isabella', .92, -1),
    'm_brute': ('am_fenrir', .95, -4), 'm_lotus': ('bf_isabella', .95, 1), 'm_veil': ('af_nicole', 1.1, 3), 'm_vat': ('bm_george', .8, -6), 'm_deep': ('am_onyx', .82, -7), 'm_drake': ('bf_isabella', .82, -6),
    # the main buildings only speak when they reach a new tier
    's_hq': ('bf_emma', 1.02, -1.5), 'm_hq': ('bf_isabella', .88, -3), 'r_hq': ('bm_daniel', .88, -9), 'e_hq': ('bf_alice', 1.0, 0),
}
voicelab.load(MODEL, VOICES)


fx = {'s': survivors, 'm': mutants, 'r': robots, 'e': elites}[F]
lines = json.loads((ROOT / 'tools/lines.json').read_text('utf8'))
parts, index, at = [], {}, 0
for unit, kinds in lines.items():
    if unit[0] != F:
        continue
    for kind, texts in kinds.items():
        for text in texts:
            y = level(fx(text, *CAST[unit]))
            index.setdefault(unit, {}).setdefault(kind, []).append([round(at / SR, 3), round(len(y) / SR, 3)])
            gap = np.zeros(int(.2 * SR))
            parts += [y, gap]
            at += len(y) + len(gap)
out = ROOT / 'voice'
sf.write(out / f'{F}.mp3', np.concatenate(parts).astype(np.float32), SR, format='MP3', compression_level=.72)
(out / f'{F}.json').write_text(json.dumps(index, separators=(',', ':')), 'utf8')
n = sum(len(t) for u in index.values() for t in u.values())
print(F, n, 'lines', round(at / SR, 1), 's', (out / f'{F}.mp3').stat().st_size // 1024, 'KB, longest', max(d for u in index.values() for t in u.values() for _, d in t))
