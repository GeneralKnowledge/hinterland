#!/usr/bin/env python3
"""Makes base/nature-data.js, the recordings base/nature.js plays, from the CC0 ones in the npm package game-sound-effects.

  npm pack game-sound-effects@0.2.6 && tar xzf game-sound-effects-0.2.6.tgz
  python3 base/tools/make-nature.py package/public/sounds base/nature-data.js [folder for wav copies to listen to]

Needs numpy and ffmpeg. Loops are made from pieces of a recording laid over each other in another order, so that a few seconds of water last
fourteen and have no seam. What it leaves out on purpose: everything above some 7 kHz, which is what makes water and rain sound like static.
"""
import base64, json, subprocess, sys
import numpy as np

RATE = 24000
src, out = sys.argv[1], sys.argv[2]
wavs = sys.argv[3] if len(sys.argv) > 3 else None
rng = np.random.default_rng(11)


def read(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{src}/{name}.mp3', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def band(x, lo=0, hi=7000, soft=0.35):
    """Keeps lo..hi Hz, with soft shoulders."""
    n = len(x) + RATE
    f = np.fft.rfftfreq(n, 1 / RATE) + 1e-9
    k = 1 / (1 + (f / hi) ** (2 / soft))
    if lo:
        k = k / (1 + (lo / f) ** (2 / soft))
    return np.fft.irfft(np.fft.rfft(x, n) * k, n)[:len(x)]


def speed(x, k):
    return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)


def even(x, win=0.4, most=3.0):
    """Takes out slow swells, so that a loop has no place one recognises."""
    n = int(win * RATE)
    e = np.sqrt(np.convolve(np.pad(x * x, n, mode='reflect'), np.ones(n) / n, 'same')[n:-n]) + 1e-6
    return x * np.clip(np.median(e) / e, 1 / most, most)


def weave(xs, seconds, piece, step, bends=(1, 1)):
    """A loop out of overlapping pieces, taken from anywhere in the recordings. What runs over the end comes in at the beginning."""
    n = int(seconds * RATE)
    o = np.zeros(n)
    for at in np.arange(0, seconds, step):
        x = xs[rng.integers(len(xs))]
        m = min(int(piece * RATE * rng.uniform(0.8, 1.25)), int(len(x) * 0.95))
        k = rng.uniform(*bends)
        s = rng.integers(0, max(1, len(x) - m))
        g = speed(x[s:s + m], k)
        g = g * np.sin(np.linspace(0, np.pi, len(g))) ** 1.0
        i = (int((at + rng.uniform(-0.2, 0.2) * step) * RATE) + np.arange(len(g))) % n
        np.add.at(o, i, g)
    return o


def seam(x, seconds, fade=1.0):
    """A loop out of one stretch as it is, its end faded into its beginning."""
    n, f = int(seconds * RATE), int(fade * RATE)
    o = x[:n].copy()
    t = np.linspace(0, np.pi / 2, f)
    o[:f] = x[:f] * np.sin(t) + x[n:n + f] * np.cos(t)
    return o


def rms(x, db):
    x = x * 10 ** (db / 20) / np.sqrt(np.mean(x * x))
    p = np.max(np.abs(x))
    return np.tanh(x * 1.0) if p > 0.95 else x


def one(x, lo, hi, fade=0.03, peak=0.8):
    x = band(x, lo, hi)
    n = min(int(fade * RATE), len(x) // 3)
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n) ** 2
    return x * peak / np.max(np.abs(x))


O, F, I = 'opengameart/', 'freesound/', 'impact-sounds/footstep_'
leaf = [read(O + f'leaves-{i}') for i in (1, 2, 3, 4, 5)]
# These are leaves being trodden on. Wind makes no crunch: the sharp moments are pressed flat before anything is woven from them.
leaf = [even(even(x, 0.012, 30), 0.05, 6) for x in leaf]
leaf = [x / np.sqrt(np.mean(x * x)) for x in leaf]
loops = {
    'wind': rms(even(seam(band(read(O + 'wind-4'), 60, 1500), 13, 1.5)), -20),
    'leaves': rms(even(band(weave(leaf, 13, 0.7, 0.09, (0.5, 0.8)), 250, 2600, 0.7), 1.0), -20),
    'brook': rms(even(band(weave([read(O + 'water_flow-1')], 13, 1.6, 0.85, (0.78, 1.02)), 150, 5200), 0.8), -20),
    'river': rms(even(band(weave([read(O + 'water_flow-2')], 13, 3.0, 1.7, (0.72, 0.95)), 90, 3800, 0.5), 0.8), -20),
    'fall': rms(even(band(weave([read(O + 'water_flow-3')], 11, 2.8, 1.2, (0.42, 0.6)), 50, 2600, 0.6)), -20),
    'rain': rms(even(band(weave([read(O + 'rain-2')], 13, 3.4, 2.0, (0.8, 1.0)), 120, 4600, 0.5)), -20),
    'crickets': rms(even(seam(speed(band(read(O + 'crickets-2'), 1800, 7500), 0.9), 14, 1.2)), -20),
    'fire': rms(seam(band(read(O + 'campfire-1'), 260, 6500), 13, 1), -20),
    'crowd': rms(even(seam(band(read(O + 'crowd-1'), 120, 3000, 0.5), 13.5, 1)), -20),
}
dawn = read(O + 'forest-1')
cut = lambda x, a, b: x[int(a * RATE):int(b * RATE)]
ones = {
    'song': [one(read(O + f'bird-{i}'), 1500, 7500) for i in (1, 2, 3, 4)]
            + [one(read(O + 'bird-5'), 1200, 7500)]
            + [one(cut(dawn, a, b), 1800, 7500, 0.15) for a, b in ((0.0, 2.6), (4.6, 7.4), (9.4, 12.2))],
    'crow': [one(read(O + 'crow-1'), 300, 6000)],
    'wings': [one(read(p), 100, 5000) for p in ('opengameart/wing_flap-1', 'opengameart/wing_flap-2')],
    'cricket': [one(read(O + 'crickets-1')[:int(3.2 * RATE)], 1800, 7000, 0.1), one(read(O + 'crickets-4')[:int(3 * RATE)], 1500, 7000, 0.1)],
    'owl': [one(read(F + f'owl-{i}'), 150, 3000) for i in (1, 2, 3)],
    'wolf': [one(read(F + f'wolf_howl-{i}'), 150, 3000, 0.3) for i in (1, 2)],
    'frog': [one(read(O + f'frog-{i}'), 200, 5000) for i in (1, 2)],
    'wave': [one(read(O + f'ocean_wave-{i}'), 80, 2400, 0.4) for i in (1, 2, 3, 4)],
    'hammer': [one(read(O + f'hammer-{i}'), 100, 6000) for i in (1, 2, 5)],
    # Steps, all without an edge: on grass and fallen leaves, on trodden earth, in shallow water; and a few leaves that shift under the foot.
    'grass': [one(read(I + f'grass_00{i}')[:int(0.45 * RATE)], 70, 1500, 0.012) for i in range(5)],
    'earth': [one(read(I + f'carpet_00{i}'), 60, 1100, 0.01) for i in range(5)],
    'splash': [one(read(O + f'splash-{i}'), 120, 2200, 0.03) for i in (1, 2, 4, 5)],
    'rustle': [one(cut(leaf[k], a, a + 0.4), 500, 2600, 0.13) for k, a in ((0, 0.2), (1, 0.9), (2, 0.2), (3, 0.6), (3, 1.4), (4, 0.7))],
    'chop': [one(read(O + f'wood_chop-{i}'), 80, 6000) for i in (3, 4)],
}


def mp3(x, name):
    raw = np.clip(x, -1, 1).astype(np.float32).tobytes()
    if wavs:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', f'{wavs}/{name}.wav'], input=raw, check=True)
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k',
                           '-write_xing', '0', '-f', 'mp3', '-'], input=raw, capture_output=True, check=True).stdout


PAD = int(0.3 * RATE)
data = {'loops': {}, 'ones': {}}
for k, x in loops.items():
    data['loops'][k] = [round(len(x) / RATE, 5), base64.b64encode(mp3(np.concatenate([x[-PAD:], x, x[:PAD]]), k)).decode()]
for k, l in ones.items():
    data['ones'][k] = [base64.b64encode(mp3(x, f'{k}{i}')).decode() for i, x in enumerate(l)]
with open(out, 'w') as f:
    f.write('// Recordings for nature.js, made by tools/make-nature.py from CC0 ones: see licences/nature-CC0.txt.\n')
    f.write('// LOOPS: [seconds, mp3], with 0.3 s of the loop again before and after it. ONES: some of each kind.\n')
    f.write('export const LOOPS = ' + json.dumps(data['loops']) + ';\n')
    f.write('export const ONES = ' + json.dumps(data['ones']) + ';\n')
for k, v in data['loops'].items():
    print(k, v[0], 's', len(v[1]) // 1024, 'KB')
for k, v in data['ones'].items():
    print(k, len(v), sum(map(len, v)) // 1024, 'KB')
