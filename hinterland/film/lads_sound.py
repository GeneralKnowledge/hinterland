"""Music and sounds of The Lads: a guitar, two fiddles and a cello, note by note from recordings of real ones, and recorded sounds
of what is seen. The tune is written for the film. Times follow the cut in lads.js; the lengths are its shots in whole frames.

  mkdir x && cd x && for p in tonejs-instrument-guitar-acoustic-wav@1.1.0 tonejs-instrument-violin-wav@1.1.0 \\
      tonejs-instrument-cello-wav@1.1.0 game-sound-effects@0.2.6; do mkdir $p && npm pack -s $p | xargs -I{} tar xzf {} -C $p; done
  python3 hinterland/film/lads_sound.py x out.wav

Needs numpy and ffmpeg. The instruments are CC-BY 3.0 (see lads_sound.txt), the sounds CC0. Every note is brought
to one loudness, on good speakers and on a phone, and then held there, so that none stands out."""
import glob, os, subprocess, sys
import numpy as np

SR = 44100
src, out = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(5)
db = lambda v: 10 ** (v / 20)

# ------------------------------------------------------------------ the cut: when each shot begins
FRAMES = dict(morning=144, split=82, carry=86, cabin=204, weave=106, fish=115, garden=96, dive=110, brew=91, bow=86, cheers=132,
              evening=336, lights=192)  # fmt: skip
AT, end = {}, 0
for name, n in FRAMES.items():
    AT[name] = max(0, end - {"evening": 0.6, "lights": 0.8}.get(name, 1 / 24))
    end = AT[name] + n / 24
N = int((end + 0.05) * SR)
u = np.arange(N) / SR


def read(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(raw.stdout, np.float32).astype(np.float64)


def band(x, lo=0, hi=20000):
    M = len(x) + SR // 4
    q = np.fft.rfftfreq(M, 1 / SR) + 1e-9
    k = 1 / (1 + (q / hi) ** 4) / (1 + (lo / q) ** 4)
    return np.fft.irfft(np.fft.rfft(x, M) * k, M)[: len(x)]


rms = lambda x: np.sqrt((x**2).mean() + 1e-15)
# as loud as it seems, on good speakers or on a phone, whichever makes more of it
seems = lambda x: max(rms(band(x, 90, 9000)), 1.6 * rms(band(x, 380, 9000)))


def level(x, ratio, over=0.0):
    """Holds back what is louder than the rest (by more than `over` dB), quick to catch and slow to let go."""
    h = 220
    e = np.sqrt((x**2).sum(1)[: len(x) // h * h].reshape(-1, h).mean(1) + 1e-12)
    e = 20 * np.log10(np.maximum.reduce([e, np.roll(e, -1), np.roll(e, -2)]))
    for i in range(1, len(e)):
        e[i] = max(e[i], e[i - 1] - 0.12)
    mid = np.median(e[e > -60]) + over
    g = -np.maximum(0, e - mid) * (1 - 1 / ratio)
    g = np.convolve(np.pad(g, 2, "edge"), np.ones(5) / 5, "valid")
    return x * db(np.interp(np.arange(len(x)) / h, np.arange(len(g)), g))[:, None]


def even(x, ratio):
    """The same for what lies under, in and above the middle, each by itself: a body that booms on one note is held on that note."""
    a = np.stack([band(x[:, c], 0, 300) for c in (0, 1)], 1)
    b = np.stack([band(x[:, c], 0, 1200) for c in (0, 1)], 1)
    return level(a, ratio) + level(b - a, ratio) + level(x - b, ratio)


class Track:
    def __init__(self):
        self.x = np.zeros((N, 2))

    def put(self, x, t, gain=1.0, pan=0.0):
        i = int(t * SR)
        if i < 0:
            x, i = x[-i:], 0
        x = x[: max(0, N - i)] * gain
        a = (pan + 1) * np.pi / 4
        self.x[i : i + len(x), 0] += x * np.cos(a) * 1.414
        self.x[i : i + len(x), 1] += x * np.sin(a) * 1.414


gtr, fid, cel, fx, bed = (Track() for _ in range(5))

# ------------------------------------------------------------------ the instruments
STEP = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def load(kind):
    o = {}
    for p in glob.glob(f"{src}/tonejs-instrument-{kind}-wav@*/package/*.wav"):
        n = os.path.basename(p)[:-4]
        if " " in n:
            continue
        x = read(p)
        k = band(np.abs(x), 0, 30)
        on = (k > 0.25 * k[: SR * 2].max()).argmax()
        o[STEP[n[0]] + ("s" in n) + 12 * (int(n[-1]) + 1)] = x[max(0, on - int(0.03 * SR)) :]
    assert o, kind
    return o


GTR, FID, CEL = load("guitar-acoustic"), load("violin"), load("cello")


def tune(x, m):
    """How far a recording lies from its note, in half tones."""
    M = 1 << 19
    y = x[SR // 3 : SR // 3 + SR]
    X, w = np.abs(np.fft.rfft(y * np.hanning(len(y)), M)), np.arange(-0.6, 0.61, 0.02)
    q = np.arange(1, 7)
    return w[np.argmax([(np.interp(440 * 2 ** ((m + d - 69) / 12) * q, np.arange(len(X)) * SR / M, X) / q**0.5).sum() for d in w])]


OFF = {id(b): {m: tune(x, m) for m, x in b.items()} for b in (GTR, FID, CEL)}


def tone(bank, m, skip=0.0, long=3.0):
    k = min(bank, key=lambda q: (abs(q - m), q))
    x = bank[k][int(skip * SR) :]
    r = 2 ** ((m - k - OFF[id(bank)][k]) / 12)
    return np.interp(np.arange(0, min(len(x) - 1, int(long * SR * r)), r), np.arange(len(x)), x)


memo = {}


def pluck(m, t, vel, long=2.4, pan=-0.15):
    if m not in memo:
        x = band(tone(GTR, m, 0, 5), 70, 6500)
        memo[m] = x / seems(x[: int(0.45 * SR)])
    x = memo[m][: int((long + 0.25) * SR)].copy()
    x *= np.clip((len(x) - np.arange(len(x))) / (0.25 * SR), 0, 1)
    gtr.put(x, t, vel * 0.1, pan)


def bow(track, bank, notes, t0, beat, gain, pan, hi=7000, grace=()):
    """notes: (midi, beats), one after another; 0 is a rest. Those that touch are drawn in one bow."""
    t, last = t0, 0
    for j, (m, b) in enumerate(notes):
        d = b * beat
        if m:
            slur = last and j % 4 != 0
            if j in grace:
                bow(track, bank, [(m + 2, 1)], t - 0.01, 0.075, gain * 0.7, pan, hi)
            x = band(tone(bank, m, 0.9 + rng.uniform(0, 0.8) if slur else 0, d + 0.16), 150 if bank is FID else 60, hi)
            x = x / seems(x[int(0.05 * SR) :])
            v = np.arange(len(x)) / SR
            L = len(x) / SR
            e = np.minimum(1, v / (0.07 if slur else 0.05)) * np.clip((L - v) / 0.15, 0, 1)
            e *= 0.8 + 0.2 * np.sin(np.pi * np.clip(v / max(d, 0.3), 0, 1))  # it swells a little and falls back
            track.put(x * e, t + rng.normal(0, 0.006), gain * 0.1 * (0.93 if b < 1 else 1), pan)
        last = m
        t += d


# ------------------------------------------------------------------ the tune
BAR = 13.0 / 9  # three beats; the ninth bar begins with the cabin
CH = dict(G=(43, 50, 55, 59, 62, 67), C=(48, 52, 55, 60, 64, 67), D=(50, 57, 62, 66, 69, 74), Em=(40, 52, 55, 59, 64, 67),
          Am=(45, 52, 57, 60, 64, 69), Bm=(47, 54, 59, 62, 66, 71))  # fmt: skip
A1 = [[(67, 1), (71, 1), (74, 1)], [(71, 2), (69, 1)], [(67, 1), (64, 2)], [(62, 2), (62, 1)],
      [(64, 1), (67, 1), (69, 1)], [(71, 1.5), (69, 0.5), (67, 1)], [(69, 3)], [(69, 2), (62, 1)]]  # fmt: skip
A2 = [[(67, 1), (71, 1), (74, 1)], [(76, 2), (74, 1)], [(76, 1.5), (74, 0.5), (72, 1)], [(71, 2), (67, 1)],
      [(64, 1), (67, 1), (69, 1)], [(71, 1.5), (69, 0.5), (66, 1)], [(67, 3)], [(67, 2), (0, 1)]]  # fmt: skip
B = [[(76, 1.5), (78, 0.5), (79, 1)], [(76, 2), (72, 1)], [(74, 1), (71, 1), (67, 1)], [(71, 2), (67, 0.5), (69, 0.5)],
     [(72, 1), (71, 1), (69, 1)], [(67, 1), (64, 1), (67, 1)], [(69, 2), (71, 1)], [(69, 2), (62, 1)]]  # fmt: skip
cA1 = ["G", "G", "C", "G", "Em", "C", "D", "D"]
cA2 = ["G", "C", "C", "G", "Em", "D", "G", "G"]
cB = ["C", "C", "G", "G", "Am", "C", "D", "D"]
flat = lambda t: [n for b in t for n in b]
jit = lambda: rng.normal(0, 0.007)

# the morning: the guitar alone, tune and all
pluck(43, 0.55, 0.62, 3)
pluck(62, 1.0, 0.6, 2)
for i, (c, line) in enumerate(zip(cA1, A1)):
    t, s = (i + 1) * BAR, CH[c]
    pluck(s[0], t + jit(), 0.62, BAR * 1.05)
    q = 0
    for m, b in line:
        pluck(m, t + q * BAR / 3 + jit(), 0.8, max(0.9, b * BAR / 3 + 0.4), -0.05)
        q += b
    for k, st in ((1, 2), (1.5, 3), (2.0, 2), (2.5, 3)):
        if s[st] not in [m for m, _ in line]:
            pluck(s[st], t + k * BAR / 3 + 0.012 + jit(), 0.42, 0.9, -0.2)
# the work: the fiddle has the tune, the guitar walks under it
chords = cA2 + cB + cA2
for i, c in enumerate(chords):
    t, s = (i + 9) * BAR, CH[c]
    pluck(s[0] if i % 2 == 0 or c == "Em" else s[1], t + jit(), 0.66, BAR)
    for k in (1, 2):
        for q, m in enumerate(s[2:5]):
            pluck(m, t + k * BAR / 3 + q * 0.014 + jit() * 0.5, 0.36 if k == 1 else 0.31, 0.5, -0.25)
    for k, st in ((0.5, 3), (1.5, 4), (2.5, 3)):
        pluck(s[st], t + k * BAR / 3 + 0.02 + jit(), 0.33, 0.7, -0.2)
beat = BAR / 3
bow(fid, FID, flat(A2), 9 * BAR, beat, 0.62, 0.22, grace=(4, 9))
bow(fid, FID, flat(B), 17 * BAR, beat, 0.62, 0.22, grace=(3, 12))
bow(fid, FID, flat(A2), 25 * BAR, beat, 0.62, 0.22, grace=(4, 9))
# a second fiddle under it the last time round
low = [(62, 1), (67, 1), (71, 1), (72, 2), (71, 1), (72, 1.5), (71, 0.5), (67, 1), (67, 2), (62, 1),
       (59, 1), (64, 1), (66, 1), (66, 1.5), (66, 0.5), (62, 1), (59, 3), (59, 2), (0, 1)]  # fmt: skip
bow(fid, FID, low, 25 * BAR, beat, 0.36, -0.3, 5000)
bow(cel, CEL, [(48, 6), (55, 6), (45, 3), (48, 3), (50, 3), (54, 3), (55, 3), (52, 3), (48, 3), (47, 3), (52, 3), (50, 3), (43, 5)],
    17 * BAR, beat, 0.4, -0.35, 3500)  # fmt: skip
# they drink: the guitar takes it down
for i, (c, st) in enumerate((("C", (1, 3, 4)), ("G", (1, 3, 4)), ("D", (1, 2, 3)))):
    t = (33 + i) * BAR + 0.12 * i
    pluck(CH[c][0], t, 0.55, 1.6)
    for k, q in enumerate(st):
        pluck(CH[c][q], t + (k + 1) * BAR / 4, 0.45, 1.6)
# the evening: the same tune, slow, on the cello; it comes home as the name comes up
SLOW = 2.5
E0 = 67.35 - 6 * SLOW
sb = SLOW / 3
bow(cel, CEL, [(m - 12 if m else 0, b) for m, b in flat(A2)][:-3], E0, sb, 0.62, 0.05, 2000)
bow(cel, CEL, [(55, 5.4)], E0 + 6 * SLOW, sb, 0.5, 0.05, 2000)
for i, c in enumerate(cA2[:7]):
    t, s = E0 + i * SLOW, CH[c]
    pluck(s[0], t + jit(), 0.5, 3)
    for k, st in ((1, 2), (1.5, 3), (2, 4), (2.5, 3)):
        pluck(s[st], t + k * sb + jit(), 0.34, 2.2)
for k, m in enumerate((62, 67, 71)):
    pluck(m, E0 + 7 * SLOW + 0.1 + k * 0.42, 0.38 - 0.04 * k, 3)
bow(fid, FID, [(67, 3), (71, 3), (69, 3), (71, 5.4)], E0 + 3 * SLOW, sb, 0.2, 0.35, 3800)

# ------------------------------------------------------------------ what is seen
SOUNDS = src + "/game-sound-effects@0.2.6/package/public/sounds/"
got = {}


def sound(name, lo=60, hi=9000):
    if (name, lo, hi) not in got:
        x = band(read(SOUNDS + name + ".mp3"), lo, hi)
        got[name, lo, hi] = x / np.abs(x).max()
    return got[name, lo, hi]


OGA, IMP, RPG, FRE = "opengameart/", "impact-sounds/", "rpg-audio/", "freesound/"


def hit(name, t, level, pan=0.0, pitch=1.0, lo=60, hi=9000, long=None, skip=0.0):
    """level: the peak, in dB under full"""
    x = sound(name, lo, hi)[int(skip * SR) :]
    if pitch != 1:
        x = np.interp(np.arange(0, len(x) - 1, pitch), np.arange(len(x)), x)
    if long:
        x = x[: int(long * SR)]
    n = min(len(x) // 3, int(0.05 * SR))
    x = x.copy()
    x[-n:] *= np.linspace(1, 0, n)
    fx.put(x, t, db(level + 5 * np.clip((-18 - level) / 4, 0, 1) * (not name.startswith((OGA + "bird", FRE + "owl")))), pan)


def steps(kind, t0, t1, every, level, pan):
    t = t0
    while t < t1:
        hit(f"{IMP}footstep_{kind}_00{rng.integers(0, 5)}", t, level + rng.uniform(-2, 1), pan, rng.uniform(0.92, 1.1))
        if kind == "wood":  # what a phone can give of a board
            hit(f"{IMP}impactWood_light_00{rng.integers(0, 5)}", t, level - 1, pan, rng.uniform(1.3, 1.6), 300)
        t += every * rng.uniform(0.94, 1.06)


def under(names, shape, level, lo=60, hi=6000, pan=0.0):
    """One recording after another, woven together under the picture; shape says how loud, in time."""
    o, t = np.zeros(N + SR * 20), 0.0
    j = 0
    while t < N / SR:
        x = sound(names[j % len(names)], lo, hi)
        x = x / rms(x)
        f = int(min(0.6, len(x) / SR / 4) * SR)
        w = np.ones(len(x))
        w[:f] = np.sin(np.linspace(0, np.pi / 2, f)) ** 2
        w[-f:] = np.cos(np.linspace(0, np.pi / 2, f)) ** 2
        o[int(t * SR) : int(t * SR) + len(x)] += x * w
        t += (len(x) - f) / SR
        j += 1
    bed.put(o[:N] * shape, 0, db(level), pan)


span = lambda a, b, r=0.5: np.clip((u - a) / r + 0.5, 0, 1) * np.clip((b - u) / r + 0.5, 0, 1)
S = lambda k, t=0: AT[k] + t
day = span(-1, S("cheers"), 1)
under([OGA + "water_flow-3", OGA + "water_flow-2"],
      0.8 * span(-1, S("split"), 0.3) + 0.5 * span(S("carry"), S("cabin"), 0.3) + span(S("fish"), S("garden"), 0.3)
      + span(S("dive"), S("brew"), 0.3) + 0.35 * span(S("evening"), 80, 3), -46, 150, 2600, 0.2)  # fmt: skip
under([OGA + "campfire-1"], 0.35 * span(0, S("split"), 0.3) + 0.25 * span(S("weave"), S("fish"), 0.3)
      + 0.9 * span(S("cheers"), 80, 0.5) - 0.45 * span(S("lights", 1), 80, 5), -37, 120, 7000)  # fmt: skip
under([OGA + "crickets-2", OGA + "crickets-1"], span(S("evening", 6), 80, 5), -47, 1500, 7000, 0.5)
for t, k, l, p in ((0.4, 1, -25, 0.6), (4.3, 4, -27, -0.6), (9.8, 3, -29, 0.4), (17.2, 2, -31, -0.5), (22.4, 4, -29, 0.7),
                   (26.6, 1, -30, -0.6), (31.2, 3, -28, 0.5), (39.8, 2, -31, -0.4), (43.3, 1, -26, 0.5)):  # fmt: skip
    hit(f"{OGA}bird-{k}", t, l, p, lo=900, hi=7000, long=3)
# water into the bucket
hit(OGA + "swim-1", 2.2, -23, -0.3, 0.9, hi=5000)
hit(OGA + "pour-2", 3.4, -25, -0.3, 0.95, hi=5000, long=2)
# the axe goes through, and the halves fall
hit(OGA + "wood_chop-1", S("split", 1.95), -8, 0, 1, long=1.2)
hit(IMP + "impactWood_heavy_001", S("split", 1.95), -11, 0, 0.9)
hit(IMP + "impactWood_light_002", S("split", 2.2), -18, 0.2)
hit(IMP + "impactWood_light_004", S("split", 2.33), -20, -0.2, 0.9)
steps("grass", S("carry", 0.1), S("cabin"), 0.52, -20, 0.2)
steps("grass", S("carry", 0.33), S("cabin"), 0.52, -23, -0.3)
# the cabin: a hammer or a saw, as lads.js has them change about, the hammers on the beat of the tune
for i in (0, 1):
    for n in range(0, 14):
        t = (n - i * 0.5) / 1.9
        if t < 0 or t > 6.3:
            continue
        pan = (((n * 3 + i * 2) % 5) - 2) * 0.22
        if ((n * 3 + i * 2) % 5) % 2:
            hit(OGA + "sawing-2", S("cabin", t), -23, pan, 1.15, 200, 6000, 0.5, 0.62 + 0.65 * (n % 2))
        else:
            for k in (0, 1):
                q = np.round(S("cabin", t + 0.06 + 0.24 * k) / (BAR / 6)) * BAR / 6
                hit(OGA + f"hammer-{1 + (n + k) % 2}", q, -17 - 3 * k, pan, rng.uniform(0.95, 1.12), 120, 6000)
hit(IMP + "impactWood_heavy_003", S("cabin", 6.55), -16, 0.1, 0.8)  # the door is in
# withies creak
for t, k in ((0.5, 1), (1.6, 3), (2.7, 2), (3.7, 1)):
    hit(f"{RPG}creak{k}", S("weave", t), -27, -0.2, 1.35, 400, 6000)
    hit(f"{RPG}cloth{k}", S("weave", t + 0.3), -26, -0.2)
hit(OGA + "splash-1", S("fish", 1.95), -20, -0.3, 0.9, hi=5000)
hit(FRE + "drip-3", S("fish", 2.4), -25, -0.2, long=2)
# watering, and earth
hit(OGA + "water_flow-1", S("garden", 0.1), -25, -0.4, 1.1, 500, 6500, 3.2)
hit(OGA + "dig-1", S("garden", 1.4), -27, 0.2, 0.85, hi=4500)
hit(OGA + "dig-1", S("garden", 2.8), -28, 0.2, 0.75, hi=4500)
# down the dock, and in
steps("wood", S("dive", 0.05), S("dive", 1.5), 0.27, -15, 0.35)
steps("wood", S("dive", 0.18), S("dive", 2.2), 0.27, -17, 0.45)
for t, l, r, p in ((2.27, -11, 0.95, 0), (2.98, -10, 0.85, -0.15)):
    hit(OGA + "splash-3", S("dive", t), l, p, r, hi=6000, long=1.5)
    hit(OGA + "splash-4", S("dive", t), l - 2, p, r * 0.8)
hit(OGA + "swim-1", S("dive", 3.6), -20, 0.1, 0.9, hi=5000)
# the paddle goes round in the tub
for k in range(5):
    hit(OGA + "swim-1", S("brew", 0.1 + 0.72 * k), -25, 0.1, 0.62, 100, 2200, 0.8)
    hit(IMP + f"impactWood_light_00{k % 5}", S("brew", 0.42 + 0.72 * k), -26, 0.15, 0.8)
hit(OGA + "bubbles-1", S("brew", 0.3), -27, 0, 0.8, long=3)
steps("grass", S("bow", 0.15), S("cheers"), 0.55, -18, 0.1)
# two mugs, a laugh, a drink
hit(IMP + "impactWood_medium_002", S("cheers", 0.72), -10, -0.05, 1.5, 200)
hit(IMP + "impactGlass_light_002", S("cheers", 0.72), -19, 0.05, 0.8, 300, 5000)
hit(OGA + "laugh-1", S("cheers", 1.35), -18.5, -0.2, 0.94, 120, 5000)
hit(OGA + "drink-4", S("cheers", 3.75), -20, 0.25)
hit(OGA + "drink-5", S("cheers", 4.35), -21, 0.25, 0.9)
hit(OGA + "laugh-1", S("evening", 2.6), -29, 0.1, 0.86, 120, 2800)
hit(FRE + "owl-1", 61.2, -28, -0.7, 1, 200, 3000)
hit(FRE + "owl-1", 69.4, -31, -0.7, 0.98, 200, 3000)
hit(OGA + "frog-2", 58.7, -31, 0.7, 0.9, 200, 4000)
hit(OGA + "frog-1", 63.4, -32, 0.8, 0.9, 200, 4000)

# ------------------------------------------------------------------ the room, the balance, and out
n = int(1.6 * SR)
tail = np.exp(-np.arange(n) / SR * 4.4)[:, None] * rng.normal(0, 1, (n, 2))
tail[: int(0.014 * SR)] = 0
M = 1 << int(np.ceil(np.log2(N + n)))
for c in (0, 1):
    tail[:, c] = band(tail[:, c], 220, 4200)
tail /= np.sqrt((tail**2).sum(0))
room = lambda x: np.stack([np.fft.irfft(np.fft.rfft(x[:, c], M) * np.fft.rfft(tail[:, c], M), M)[:N] for c in (0, 1)], 1)
gtr.x = even(gtr.x, 3)
fid.x, cel.x = even(fid.x, 2), even(cel.x, 4)
music = 0.68 * gtr.x + 1.6 * fid.x + 1.15 * cel.x
music += 0.2 * room(gtr.x) + 0.34 * room(fid.x + cel.x)
music = even(music, 2.5)
music *= db(-19.5) / np.sqrt((music**2).mean() * 2)
seen = fx.x + 0.12 * room(fx.x)
# the music steps back while something is to be heard
e = np.sqrt(np.convolve((seen**2).sum(1)[::441], np.ones(5) / 5, "same"))
d = np.clip(e / 0.12, 0, 1) * (1 - db(-5))
for i in range(1, len(d)):
    d[i] = max(d[i], d[i - 1] * 0.965)
d = np.convolve(np.pad(d, 6, "edge"), np.ones(13) / 13, "valid")
music *= (1 - np.interp(np.arange(N) / 441, np.arange(len(d)), d))[:, None]
mix = (music + 1.25 * seen + 1.3 * bed.x) * db(2)
mix *= (np.clip(u / 0.5, 0, 1) * np.clip((N / SR - 0.05 - u) / 1.8, 0, 1))[:, None]


def save(x, path):
    raw = x.astype("<f4").tobytes()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af",
                    "alimiter=limit=0.84:attack=4:release=80:level=false", path], input=raw, check=True)  # fmt: skip


save(mix, out)
if len(sys.argv) > 3:  # the parts by themselves, to measure
    for k, x in dict(music=music, guitar=gtr.x, fiddle=fid.x, cello=cel.x, seen=seen, bed=bed.x).items():
        save(x, f"{sys.argv[3]}/{k}.wav")
