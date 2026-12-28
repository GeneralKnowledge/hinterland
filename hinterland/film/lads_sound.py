"""Music and sounds of The Lads, all made here: a plucked guitar, somebody whistling, a low string or two, the lake and the fire.
python3 hinterland/film/lads_sound.py out.wav    (numpy only)   Times follow the cut in lads.js."""
import sys, wave
import numpy as np

SR = 44100
LONG = 73.4
BAR = 13.0 / 9  # three beats; the ninth bar begins with the cabin
rng = np.random.default_rng(7)
N = int(SR * LONG)
dry = np.zeros((N, 2))
wet = np.zeros((N, 2))
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def put(x, t, gain=1.0, pan=0.0, room=0.3):
    i = int(t * SR)
    if i >= N or i < 0:
        return
    x = x[: N - i] * gain
    lr = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1)
    dry[i : i + len(x)] += lr
    wet[i : i + len(x)] += lr * room


def band(x, lo, hi):
    f = np.fft.rfft(x)
    q = np.fft.rfftfreq(len(x), 1 / SR)
    f *= 1 / (1 + (lo / np.maximum(q, 1)) ** 4) / (1 + (q / hi) ** 4)
    return np.fft.irfft(f, len(x))


# ------------------------------------------------------------------ a string that is plucked
def pluck(m, long=3.0, soft=0.5):
    f = hz(m)
    n = int(SR / f)
    k = n * f / SR  # drawn out a little to be in tune
    L = int(long * SR * k) + n
    burst = rng.uniform(-1, 1, n)
    for _ in range(1 + int(soft * 5)):
        burst = 0.5 * (burst + np.roll(burst, 1))
    p = int(n * 0.17)
    burst = burst - np.roll(burst, p)  # plucked near the end of the string
    burst /= np.abs(burst).max()
    y = np.zeros(L + 1)
    y[1 : n + 1] = burst
    damp = 0.5 ** (1 / (f * (1.5 if m < 55 else 1.0)))
    i = n + 1
    while i < L:
        e = min(n, L - i)
        a = y[i - n : i - n + e]
        b = y[i - n - 1 : i - n - 1 + e]
        y[i : i + e] = damp * (0.62 * a + 0.38 * b)
        i += e
    out = np.interp(np.arange(0, L - 1, k), np.arange(L + 1), y)[: int(long * SR)]
    body = band(out, 85, 5200)
    body += 0.7 * band(out, 90, 240)
    fade = np.minimum(1, (len(out) - np.arange(len(out))) / (0.25 * SR))
    return body * fade


# ------------------------------------------------------------------ somebody whistling
def whistle(notes, t0, gain):
    """notes: (midi, beats) one after another, breathed together"""
    beat = BAR / 3
    total = sum(b for _, b in notes) * beat
    n = int((total + 0.3) * SR)
    f = np.zeros(n)
    a = np.zeros(n)
    t = 0
    for m, b in notes:
        i, j = int(t * SR), int((t + b * beat) * SR)
        if m:
            u = np.arange(j - i) / SR
            vib = 0.18 * np.clip((u - 0.28) * 3, 0, 1) * np.sin(2 * np.pi * 5.4 * u + rng.uniform(0, 6))
            f[i:j] = m + vib - 0.7 * np.exp(-u * 38)
            env = np.minimum(1, u / 0.045) * np.clip((b * beat - u) / 0.07, 0, 1) ** 0.6
            a[i:j] = env * (0.82 + 0.18 * np.exp(-u * 2))
        t += b * beat
    j = int(t * SR)
    f[j:] = f[j - 1]
    f[f == 0] = 74
    w = np.exp(-np.arange(400) / 90.0)
    f = np.convolve(f, w / w.sum())[:n]
    f[:400] = f[400]
    ph = 2 * np.pi * np.cumsum(hz(f)) / SR
    x = np.sin(ph) + 0.05 * np.sin(2 * ph) + 0.012 * np.sin(3 * ph)
    breath = band(rng.normal(0, 1, n), 1200, 5000)
    put((x + 0.05 * breath) * a, t0, gain, 0.18, 0.75)


# ------------------------------------------------------------------ a bow drawn slowly
def bowed(m, long, t, gain, pan=0.0):
    n = int(long * SR)
    u = np.arange(n) / SR
    x = np.zeros(n)
    for d in (-0.05, 0.04, 0.0):
        f = hz(m + d) * (1 + 0.0022 * np.sin(2 * np.pi * 4.9 * u + d * 60))
        ph = 2 * np.pi * np.cumsum(f) / SR
        for h in range(1, 9):
            x += np.sin(h * ph + h * d * 40) / h**1.7
    env = np.clip(u / 1.1, 0, 1) ** 1.4 * np.clip((long - u) / 1.4, 0, 1)
    put(x * env, t, gain, pan, 0.9)


# ------------------------------------------------------------------ the tune
CH = {
    "G": (43, 50, 55, 59, 62, 67),
    "C": (48, 52, 55, 60, 64, 67),
    "D": (50, 57, 62, 66, 69, 74),
    "Em": (40, 52, 55, 59, 64, 67),
    "Am": (45, 52, 57, 60, 64, 69),
    "B": (47, 50, 55, 59, 62, 67),
}
A = ["G", "B", "C", "G", "Em", "C", "D", "D"]
B = ["C", "C", "G", "G", "Am", "C", "D", "D"]
bars = ["G", "G", "C", "G", "Em", "C", "D", "D", "D"] + A + B + ["G", "B", "C", "G", "Em", "C", "D", "G"] + ["C", "D", "G"]
for i, c in enumerate(bars):
    t = i * BAR
    s = CH[c]
    loud = 0.55 if i < 9 else 0.62
    put(pluck(s[0], 3.2, 0.7), t + (1.1 if i == 0 else 0), loud * 1.0, -0.12, 0.35)
    if i == 0:
        continue
    pat = [(1, 2), (2, 3), (3, 4), (4, 3), (5, 5), (6 - 1, 2)] if i % 2 else [(1, 3), (2, 2), (3, 5), (4, 4), (5, 3)]
    for k, st in pat:
        put(pluck(s[min(st, 5)], 2.2, 0.45), t + k * BAR / 6 + rng.normal(0, 0.006), loud * rng.uniform(0.5, 0.66), -0.12, 0.35)
    if 9 <= i < 33:  # a second one, brushed on two and three
        for k in (2, 4):
            for q, m in enumerate(s[2:]):
                put(pluck(m + (12 if q == 0 else 0), 0.55, 0.3), t + k * BAR / 6 + q * 0.011, 0.17, 0.45, 0.3)

T1 = [[(74, 1), (79, 1), (81, 1), (83, 2), (81, 1)], [(79, 1.5), (76, 0.5), (79, 1), (74, 2.6), (0, 0.4)],
      [(76, 1), (79, 1), (83, 1), (84, 2), (83, 1)], [(81, 1.5), (79, 0.5), (78, 1), (81, 2.4), (0, 0.6)]]  # fmt: skip
T2 = [[(84, 1.5), (83, 0.5), (81, 1), (79, 2), (76, 1)], [(74, 1), (79, 1), (83, 1), (83, 2.5), (0, 0.5)],
      [(84, 1.5), (83, 0.5), (81, 1), (76, 1), (79, 1), (81, 1)], [(78, 2), (81, 1), (74, 2.4), (0, 0.6)]]  # fmt: skip
T3 = T1[:3] + [[(81, 1.5), (79, 0.5), (78, 1), (79, 2.6), (0, 0.4)]]
for at, tune in ((9, T1), (17, T2), (25, T3)):
    for k, p in enumerate(tune):
        whistle(p, (at + k * 2) * BAR, 0.075)
for i, (c, l) in enumerate([("G", 4), ("C", 2), ("D", 2), ("C", 4), ("D", 4), ("G", 4), ("Am", 2), ("D", 2)]):
    pass
for at, m, l in ((17, 55, 4), (19, 60, 2.5), (21, 57, 3), (23, 54, 3), (25, 55, 4), (29, 52, 3), (31, 57, 3)):
    bowed(m, l * BAR * 0.95, at * BAR, 0.05, -0.4)

# the evening: slower, held notes under a few high ones, until it comes to rest with the lights in the sky
E0 = 36 * BAR
slow = [("G", 0), ("C", 2), ("Em", 4), ("C", 6), ("G", 8), ("D", 10), ("G", 12)]
for c, b in slow:
    t = E0 + b * BAR * 1.0
    s = CH[c]
    put(pluck(s[0], 5, 0.8), t, 0.6, -0.1, 0.8)
    for k, st in ((1, 2), (2, 3), (3, 4), (4, 5), (6, 4), (8, 5)) if b < 12 else ((1, 2), (2, 3), (3, 4), (4.2, 5), (5.8, 5)):
        put(pluck(s[st] + (12 if st == 5 and b >= 6 else 0), 3.6, 0.6), t + k * BAR / 4.5, 0.34, -0.1 + 0.05 * k, 0.9)
    long = 2 * BAR + 1.6 if b < 12 else 4.4
    bowed(s[1] if s[1] > 47 else s[2], long, t - 0.3, 0.075, -0.35)
    bowed(s[3], long, t - 0.1, 0.05, 0.35)
    if b >= 6:
        bowed(s[4] + 12, long, t + 0.2, 0.017, 0.1)
whistle([(74, 2), (79, 2), (83, 4.4), (0, 1)], E0 + 8 * BAR, 0.04)

# ------------------------------------------------------------------ the place
u = np.arange(N) / SR


def span(a, b, ramp=0.8):
    return np.clip((u - a) / ramp, 0, 1) * np.clip((b - u) / ramp, 0, 1)


water = band(rng.normal(0, 1, N), 250, 1500)
water *= 0.5 + 0.5 * np.sin(2 * np.pi * 0.23 * u + 2 * np.sin(u * 0.31))
near = 0.4 * span(-1, 6.2) + 0.12 * span(6, 25) + 0.5 * span(25.5, 30.8, 0.3) + 0.6 * span(34.5, 39.4, 0.3) + 0.3 * span(51, 80, 2)
put(water * near, 0, 0.05, 0.1, 0.1)
air = band(rng.normal(0, 1, N), 120, 600) * (0.6 + 0.4 * np.sin(u * 0.5))
put(air * (0.6 * span(-1, 52, 2) + 0.3 * span(50, 80, 3)), 0, 0.035, -0.2, 0.1)
fire = band(rng.normal(0, 1, N), 90, 420) * (0.7 + 0.3 * np.sin(u * 7.3 + 2 * np.sin(u * 3)))
f_env = 0.35 * span(1, 6) + 0.9 * span(46.4, 52.2, 0.4) + 0.75 * span(51.6, 66, 1) + 0.35 * span(65, 80, 3)
put(fire * f_env, 0, 0.055, 0, 0.1)
for t in np.sort(rng.uniform(0, LONG, 520)):
    k = np.interp(t, u[::4410], f_env[::4410])
    if rng.uniform() < k:
        n = int(SR * rng.uniform(0.004, 0.022))
        c = rng.normal(0, 1, n) * np.exp(-np.arange(n) / (n / 5))
        put(c, t, 0.10 * k * rng.uniform(0.2, 1) ** 2, rng.uniform(-0.3, 0.3), 0.2)


def bird(t, kind, gain, pan):
    if kind == 0:
        for j in range(rng.integers(3, 6)):
            n = int(0.09 * SR)
            v = np.arange(n) / n
            put(np.sin(2 * np.pi * np.cumsum(3600 + 900 * np.sin(v * 5) + 120 * j) / SR) * np.sin(np.pi * v) ** 2, t + j * 0.13, gain, pan, 1.2)
    else:
        for j, f in enumerate((2900, 2350)):
            n = int(0.26 * SR)
            v = np.arange(n) / n
            put(np.sin(2 * np.pi * np.cumsum(f * (1 - 0.03 * v)) / SR) * np.sin(np.pi * v) ** 1.5, t + j * 0.3, gain, pan, 1.4)


for t in (0.7, 2.1, 3.0, 4.6, 5.3, 8.4, 11.2, 14.4, 19.8, 22.4, 26.6, 29.6, 31.4, 33.3, 41.0, 43.5, 44.6, 45.9):
    bird(t + rng.uniform(0, 0.4), rng.integers(0, 2), rng.uniform(0.010, 0.024), rng.uniform(-0.8, 0.8))
crick = np.sin(2 * np.pi * 4350 * u) * np.clip(np.sin(2 * np.pi * 21 * u), 0, 1) ** 2 * (np.sin(2 * np.pi * 0.83 * u) > -0.1)
put(band(crick, 3000, 7000) * span(55, 80, 5), 0, 0.012, 0.7, 0.3)
for t in (60.6, 69.0):  # an owl, a long way off
    for j, (d, l) in enumerate(((0, 0.28), (0.5, 0.16), (0.72, 0.6))):
        n = int(l * SR)
        v = np.arange(n) / n
        put(np.sin(2 * np.pi * np.cumsum(395 - 18 * v) / SR) * np.sin(np.pi * v), t + d, 0.022, -0.7, 2.2)


def knock(t, f, gain, long=0.09, noise=0.5, pan=0.0, room=0.6):
    n = int(SR * long * 4)
    v = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * v * (1 + 0.4 * np.exp(-v * 60))) + 0.5 * np.sin(2 * np.pi * f * 2.76 * v)
    x += noise * band(rng.normal(0, 1, n), 500, 5000) * np.exp(-v * 60)
    put(x * np.exp(-v / long * 2.2), t, gain, pan, room)


def splash(t, gain, long=1.5):
    n = int(SR * long)
    v = np.arange(n) / SR
    x = band(rng.normal(0, 1, n), 180, 3800) * np.minimum(1, v / 0.012) * (np.exp(-v * 4.2) + 0.35 * np.exp(-((v - 0.42) ** 2) / 0.02))
    x += 0.9 * np.sin(2 * np.pi * np.cumsum(120 - 50 * v) / SR) * np.exp(-v * 11)
    put(x, t, gain, 0, 0.6)


knock(6.0, 210, 0.12, 0.05)
knock(7.9, 190, 0.34, 0.07, 0.9)  # the axe goes through
knock(8.35, 520, 0.08, 0.03, 0.2, 0.2)
knock(8.5, 430, 0.07, 0.03, 0.2, -0.2)
for i in range(9, 15):  # the cabin: hammers fall in with the tune
    for k in (0, 2, 3) if i % 2 else (0, 2, 4, 5):
        t = i * BAR + k * BAR / 6
        if t < 19.4:
            knock(t + rng.normal(0, 0.008), rng.choice([620, 540, 700]), 0.055, 0.03, 0.5, rng.uniform(-0.4, 0.4))
splash(27.8, 0.05, 0.8)
splash(36.75, 0.2)
splash(37.45, 0.24)
for f, g in ((1650, 0.03), (2480, 0.018)):  # two mugs of wood with iron bands
    knock(47.35, f, g, 0.12, 0.3)
knock(47.35, 330, 0.14, 0.05, 0.4)
for i in range(6):  # something being stirred
    n = int(0.5 * SR)
    v = np.arange(n) / n
    put(band(rng.normal(0, 1, n), 200, 1100) * np.sin(np.pi * v) ** 2, 39.4 + i * 0.6, 0.06, 0.1, 0.2)

# ------------------------------------------------------------------ the room, and out
n = int(2.6 * SR)
tail = np.exp(-np.arange(n) / SR * 2.7)[:, None] * rng.normal(0, 1, (n, 2))
tail[:, 0] = band(tail[:, 0], 180, 4200)
tail[:, 1] = band(tail[:, 1], 180, 4200)
tail[: int(0.012 * SR)] = 0
tail /= np.sqrt((tail**2).sum(0))
M = 1 << int(np.ceil(np.log2(N + n)))
rev = np.stack([np.fft.irfft(np.fft.rfft(wet[:, c], M) * np.fft.rfft(tail[:, c], M), M)[:N] for c in (0, 1)], 1)
mix = dry + 0.55 * rev
mix *= (np.clip(u / 0.8, 0, 1) * np.clip((LONG - 0.4 - u) / 2.6, 0, 1) * (1 - 0.3 * np.clip((u - 50) / 5, 0, 1)))[:, None]
mix = np.tanh(mix / np.percentile(np.abs(mix), 99.9) * 0.75) * 0.82
for a in range(0, int(LONG), 6):
    print(a, "%.3f" % np.sqrt((mix[a * SR : (a + 6) * SR] ** 2).mean()))
with wave.open(sys.argv[1] if len(sys.argv) > 1 else "lads.wav", "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
