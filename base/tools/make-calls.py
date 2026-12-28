#!/usr/bin/env python3
"""Makes base/calls-data.js, the voices of farm animals that base/calls.js plays, from the CC0 recordings in the npm package game-sound-effects.

  npm pack game-sound-effects@0.2.6 && tar xzf game-sound-effects-0.2.6.tgz
  python3 base/tools/make-calls.py package/public/sounds base/calls-data.js

Needs numpy and ffmpeg. As in make-nature.py nothing is kept above some 7 kHz, and each call has the same peak."""
import base64, json, subprocess, sys
import numpy as np

RATE = 24000
src, out = sys.argv[1:3]


def ffmpeg(args, data=None):
    return subprocess.run(['ffmpeg', '-v', 'error', *args], input=data, capture_output=True, check=True).stdout


def one(name, lo, hi=7000, a=0, b=None, fade=0.03):
    x = np.frombuffer(ffmpeg(['-i', f'{src}/{name}.mp3', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-']), np.float32)
    x = x[int(a * RATE):int(b * RATE) if b else None].astype(np.float64)
    f = np.fft.rfftfreq(len(x) + RATE, 1 / RATE) + 1e-9
    x = np.fft.irfft(np.fft.rfft(x, len(x) + RATE) / (1 + (f / hi) ** 6) / (1 + (lo / f) ** 6), len(x) + RATE)[:len(x)]
    n = min(int(fade * RATE), len(x) // 4)
    x[:n // 4] *= np.linspace(0, 1, n // 4)
    x[-n:] *= np.linspace(1, 0, n) ** 2
    x = (x * 0.8 / np.abs(x).max()).astype(np.float32).tobytes()
    raw = ['-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-']
    return base64.b64encode(ffmpeg([*raw, '-c:a', 'libmp3lame', '-b:a', '40k', '-write_xing', '0', '-f', 'mp3', '-'], x)).decode()


O, F = 'opengameart/', 'freesound/'
voices = {
    'hen': [one(F + 'chicken-1', 200), one(F + 'chicken-2', 200), one(F + 'chicken-3', 200), one(F + 'chicken-4', 200, b=1.3, fade=0.2)],
    'crow': [one(F + 'rooster-2', 250, b=2.9, fade=0.2), one(F + 'rooster-5', 250, fade=0.2)],
    'cow': [one(O + 'cow-1', 60, 5000)],
    'sheep': [one(O + 'sheep-1', 150, 5500, fade=0.1), one(O + 'sheep-2', 150, 5500)],
    'dog': [one(O + f'dog-{i}', 120, 6000, fade=0.05) for i in (1, 2, 3, 5)],
    'cat': [one(O + 'cat-1', 200), one(O + 'cat-3', 150)],
}
with open(out, 'w') as f:
    f.write('// Voices for calls.js, made by tools/make-calls.py from CC0 recordings: see licences/nature-CC0.txt.\n')
    f.write('export const VOICES = ' + json.dumps(voices) + ';\n')
for k, l in voices.items():
    print(k, len(l), sum(map(len, l)) // 1024, 'KB')
