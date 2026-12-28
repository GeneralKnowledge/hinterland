"""Drums, howls and roars of The Wolfmen. python3 hinterland/film/wolfmen_sound.py out.wav [folder]   (numpy and ffmpeg)
120 beats a minute. When each shot begins is read from wolfmen.js, so the sound follows the cut. Drums, voices and roars are made here; the folder
holds the game's own recordings (wolf0.mp3, wolf1.mp3, fire.mp3, wind.mp3 out of base/nature-data.js, CC0). Without it there is only made sound."""
import os, re, subprocess, sys, wave
import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else "wolfmen.wav"
REC = sys.argv[2] if len(sys.argv) > 2 else None
at, end = {}, 0.0
for name, s in re.findall(r"name: '(\w+)',.*?seconds: ([\d.]+)", open(HERE + "/wolfmen.js").read(), re.S):
    at[name] = end
    end += float(s)
LONG = end
N = int(SR * LONG)
rng = np.random.default_rng(11)
dry, wet = np.zeros((N, 2)), np.zeros((N, 2))
U = np.arange(N) / SR


def put(x, t, gain=1.0, pan=0.0, room=0.3):
    i = int(t * SR)
    if i < 0 or i >= N:
        return
    x = x[: N - i] * gain
    a = (pan + 1) * np.pi / 4
    lr = np.stack([x * np.cos(a), x * np.sin(a)], 1)
    dry[i : i + len(x)] += lr
    wet[i : i + len(x)] += lr * room


def band(x, lo, hi):
    q = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) / (1 + (lo / np.maximum(q, 1)) ** 4) / (1 + (q / hi) ** 4), len(x))


noise = lambda n: rng.normal(0, 1, n)
unit = lambda x: x / (np.abs(x).max() + 1e-9)


# ------------------------------------------------------------------ skins and sticks: some of each, so that no two strokes in a row are the same
def drum(f, long, drop=0.5, slap=0.3, hi=2500):
    n = int(SR * long * 5)
    v = np.arange(n) / SR
    k = f * rng.uniform(0.985, 1.015)
    ph = 2 * np.pi * np.cumsum(k * (1 + drop * np.exp(-v * 38))) / SR
    x = np.sin(ph) * np.exp(-v / long)
    for m, g in ((1.59, 0.45), (2.14, 0.28), (2.65, 0.16)):  # how a round skin rings
        x += g * np.sin(m * ph + rng.uniform(0, 6)) * np.exp(-v / long * (1.2 + m))
    x += slap * band(noise(n), 250, hi) * np.exp(-v * 75)
    return unit(np.tanh(1.5 * x))


kit = {
    "big": [drum(52, 0.42, 0.7, 0.35) for _ in range(5)],
    "low": [drum(82, 0.25, 0.45, 0.3) for _ in range(6)],
    "mid": [drum(128, 0.16, 0.35, 0.45, 4000) for _ in range(6)],
    "high": [drum(205, 0.09, 0.25, 0.7, 6000) for _ in range(6)],
    "wood": [unit(band(noise(4000), 900, 4200) * np.exp(-np.arange(4000) / 420) + np.sin(np.arange(4000) * 0.16) * np.exp(-np.arange(4000) / 500)) for _ in range(6)],
}
where = {"big": 0.0, "low": -0.35, "mid": 0.4, "high": -0.6, "wood": 0.65}
gains = {"big": 0.95, "low": 0.55, "mid": 0.4, "high": 0.24, "wood": 0.13}


def hit(k, t, g=1.0, room=0.3):
    put(kit[k][rng.integers(len(kit[k]))], t + abs(rng.normal(0, 0.005)), g * gains[k] * rng.uniform(0.88, 1.08), where[k] + rng.uniform(-0.1, 0.1), room)


# one bar of sixteen steps to a line; x a stroke, X a loud one, o a soft one
FORCE = {"x": 0.75, "X": 1.0, "o": 0.42}


def play(lines, a, b, g=1.0, rise=0.0, step=0.125):
    t, i = a, 0
    while t < b - 0.01:
        for k, l in lines.items():
            c = l[i % len(l)]
            if c != ".":
                hit(k, t, FORCE[c] * (g + rise * (t - a) / (b - a)))
        t += step
        i += 1


# ------------------------------------------------------------------ throats
def voice(long, f0, formants, breath=0.1, rough=0.0, dirt=1.0, top=5200):
    """f0(u): pitch in Hz; formants(u): [(Hz, width, how loud)]; u from 0 to 1. rough: how far the voice breaks into the octave below"""
    n = int(long * SR)
    u = np.arange(n) / n
    slow = lambda k: np.interp(np.arange(n), np.linspace(0, n, max(4, int(long * k))), noise(max(4, int(long * k))))
    f = f0(u) * (1 + 0.006 * slow(9) + 0.05 * rough * slow(45))
    ph = 2 * np.pi * np.cumsum(f) / SR
    F = formants(u)
    shape = lambda q: sum(g / (1 + ((q - c) / w) ** 2) for c, w, g in F)
    x = np.zeros(n)
    for h in range(1, int(top / f.min()) + 1):
        q = h * f
        x += np.sin(h * ph) * shape(q) / h**0.55 * (q < top)
    if rough:
        x *= 1 + rough * (0.7 * np.sin(ph / 2) + 0.5 * np.sin(ph / 3 + 1) + 0.35 * slow(70))
    air = noise(n)
    c = [np.mean(np.broadcast_to(q[0], n)) for q in F]
    x = unit(x) + breath * unit(sum(band(air, k * 0.75, k * 1.3) for k in c[:3]))
    return unit(np.tanh(dirt * x))


def howl(long, top, start=0.62, seed=0):
    """up, held, and down: oo - ow - oo"""
    curve = lambda u: top * (np.interp(u, [0, 0.13, 0.22, 0.62, 0.8, 1], [start, 0.9, 1.0, 0.985, 0.87, 0.6]) + 0.012 * np.sin(2 * np.pi * 5.1 * u * long + seed) * np.clip(u * 4 - 1, 0, 1))
    o = lambda u: np.interp(u, [0, 0.2, 0.6, 1], [0, 1, 0.8, 0])
    form = lambda u: [(340 + 260 * o(u), 110, 1), (820 + 230 * o(u), 150, 0.5), (2500, 260, 0.1)]
    n = int(long * SR)
    u = np.arange(n) / n
    return voice(long, curve, form, 0.05, 0.05) * np.clip(u * 9, 0, 1) * np.clip((1 - u) * 3.2, 0, 1) ** 1.3


def swell(n, up, down):
    u = np.arange(n) / n
    return np.clip(u / up, 0, 1) ** 1.5 * np.clip((1 - u) / down, 0, 1) ** 1.2


def bear(long, g0=66):
    f = lambda u: g0 * np.interp(u, [0, 0.2, 0.65, 1], [0.75, 1.25, 1.1, 0.6])
    a = lambda u: np.interp(u, [0, 0.25, 0.7, 1], [0, 1, 0.9, 0.1])
    x = voice(long, f, lambda u: [(280 + 240 * a(u), 130, 1), (760 + 280 * a(u), 200, 0.8), (1900, 500, 0.35)], 0.75, 0.9, 3.0, 4200)
    y = voice(long, lambda u: f(u) * 1.52, lambda u: [(420, 170, 1), (980, 240, 0.7), (2300, 600, 0.4)], 0.5, 1.0, 2.5, 4200)
    v = np.arange(len(x)) / SR
    x = x + 0.6 * y + 0.5 * np.sin(2 * np.pi * np.cumsum(f(v / long) * 0.75) / SR)
    x = band(np.tanh(1.4 * x * (1 + 0.25 * np.sin(2 * np.pi * 23 * v))), 35, 1900)  # a large chest lets little through that is high
    return unit(x) * swell(len(x), 0.16, 0.45)


def man(long, g0=150):
    f = lambda u: g0 * np.interp(u, [0, 0.2, 0.7, 1], [0.8, 1.55, 1.45, 0.8])
    x = voice(long, f, lambda u: [(720, 130, 1), (1180, 170, 0.75), (2650, 320, 0.4), (3500, 400, 0.2)], 0.35, 0.65, 2.6, 6500)
    return x * swell(len(x), 0.1, 0.35)


def grunt(f=105):  # hoh!
    x = voice(0.24, lambda u: f * (1.15 - 0.4 * u), lambda u: [(520, 120, 1), (900, 150, 0.6), (2500, 300, 0.12)], 0.4, 0.3, 1.8)
    return x * swell(len(x), 0.06, 0.8)


def pant(out=True, k=1.0):
    n = int(0.17 * SR)
    return unit(band(noise(n), 500 if out else 1100, 1700 * k if out else 3600 * k)) * swell(n, 0.25, 0.6)


men = [grunt(f) for f in (88, 97, 104, 112, 121, 133)]


def hoh(t, g, n=6):
    for i in range(n):
        put(men[i], t + abs(rng.normal(0, 0.016)), g * rng.uniform(0.7, 1), rng.uniform(-0.8, 0.8), 0.7)


# ------------------------------------------------------------------ the night
def rec(name):
    if not REC or not os.path.exists(f"{REC}/{name}.mp3"):
        return None
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{REC}/{name}.mp3", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return unit(np.frombuffer(r, "<f4").astype(float))


span = lambda a, b, up=0.8, down=0.8: np.clip((U - a) / up, 0, 1) * np.clip((b - U) / down, 0, 1)
A = at
loop = lambda x: np.tile(x[int(0.3 * SR) : -int(0.3 * SR)], N // (len(x) - int(0.6 * SR)) + 1)[:N]
wind, fire = rec("wind"), rec("fire")
wind = loop(wind) if wind is not None else unit(band(noise(N), 100, 500)) * (0.6 + 0.4 * np.sin(U * 0.7))
fire = loop(fire) if fire is not None else unit(band(noise(N), 90, 900)) * 0.5
put(wind * (0.5 * span(-1, 10, 1, 3) + 1.0 * span(A["howl"] - 0.1, A["fours"], 0.4, 0.3) + 0.45 * span(A["meet"], A["rush"], 1) + 0.6 * span(A["down"], A["circle"], 0.3) + 0.7 * span(A["falls"] + 1, A["pelt"], 1) + 0.4 * span(A["pelt"] - 0.4, LONG + 9, 1)), 0, 0.16, 0, 0.1)
put(fire * (0.25 * span(1, A["eyes"], 4, 0.05) + 1.0 * span(A["eyes"], A["round"], 0.05, 0.1) + 0.55 * span(A["round"], A["howl"], 0.1, 0.03) + 0.5 * span(A["answer"], A["fours"], 0.2, 0.05) + 0.9 * span(A["pelt"] - 0.3, LONG + 9, 0.6)), 0, 0.3, 0, 0.1)


def wolf(i, t, g, pan):
    x = rec(f"wolf{i}")
    put(x if x is not None else howl(3.6, 520, 0.7, i), t, g, pan, 1.6)


# ------------------------------------------------------------------ a low note that is felt more than heard
def drone(a, b, m0, m1, g, up=1.5, down=0.05):
    n = int((b - a) * SR)
    v = np.arange(n) / SR
    f = m0 * (m1 / m0) ** (v / (b - a))
    x = np.zeros(n)
    for d in (-0.35, 0.0, 0.42):
        ph = 2 * np.pi * np.cumsum(f + d) / SR
        x += sum(np.sin(h * ph + d * h) / h**1.25 for h in range(1, 9))
    put(unit(x) * np.clip(v / up, 0, 1) * np.clip((b - a - v) / down, 0, 1), a, g, 0, 0.4)


# --- I. far off
wolf(0, 1.0, 0.16, -0.6)
for t in (4.0, 5.0):
    hit("big", t, 0.45, 0.9)
    hit("big", t + 0.25, 0.25, 0.9)
drone(3.0, A["round"], 41.2, 41.2, 0.1, 5)
play({"big": "X.o.....x.o....."}, A["eyes"], A["round"], 0.5, 0.2)
play({"wood": "....o.......o.o."}, A["eyes"] + 2, A["round"], 0.7)
# --- II. the ring: one more joins at each cut, and everybody stamps
R = {
    "big": "X..x..x.X..x..x.",
    "low": "..x..x....x..x.x",
    "mid": "x...X...x...X.xx",
    "high": "..oo..oo..oo.xoo",
    "wood": "x.o.x.o.x.o.x.oo",
}
some = lambda *k: {q: R[q] for q in k}
play(some("big", "low", "wood"), A["round"], A["drummer"], 0.85)
play(some("big", "low", "mid", "wood"), A["drummer"], A["among"], 0.9)
play(R, A["among"], A["above"], 0.95)
play(R, A["above"], A["howl"] - 1, 1.0, 0.15)
play({"mid": "ooxxxxXX", "low": "oxoxxxXX", "big": "x.x.x.XX"}, A["howl"] - 1, A["howl"], 1.0, 0.3)
drone(A["round"], A["howl"], 41.2, 41.2, 0.13, 0.3)
t = A["round"]
while t < A["howl"] - 1:
    k = (t - A["round"]) / (A["howl"] - A["round"])
    if t >= A["drummer"]:
        hoh(t + 0.5, 0.07 + 0.09 * k, 4 if t < A["among"] else 6)
    if t >= A["above"]:
        hoh(t, 0.1, 6)
    t += 1.0
# --- III. all stop on one stroke; one voice, then every voice, then the wolves
hit("big", A["howl"], 1.1, 1.6)
hit("low", A["howl"], 1.0, 1.6)
put(howl(4.3, 415), A["howl"] + 1.1, 0.6, 0.05, 1.5)
for i, (d, f, l, g) in enumerate(((0.05, 330, 3.2, 0.15), (0.35, 440, 3.0, 0.14), (0.6, 372, 3.1, 0.14), (0.8, 495, 2.7, 0.1), (1.05, 294, 2.8, 0.14), (1.3, 415, 2.6, 0.12))):
    put(howl(l, f, 0.6 + 0.02 * i, i), A["answer"] + d, 1.7 * g, -0.8 + 0.32 * i, 1.0)
wolf(1, A["answer"] + 1.4, 0.22, 0.8)
play({"low": "oooooxxxxxXXXXXX"}, A["fours"] - 1, A["fours"], 0.4, 0.7, 0.0625)
# --- IV. the hunt: twice as many strokes, and breath
H = {
    "big": "X..X..X.X..X..x.",
    "low": "x.xx.xx.x.xx.xxx",
    "mid": "..X...X...X...Xx",
    "high": "xoxoxoxoxoxoxoxx",
}
play(H, A["fours"], A["meet"], 0.95, 0.2)
t = A["fours"]
while t < A["meet"] - 0.1:
    put(pant(True), t, 0.12, 0.15, 0.15)
    put(pant(False), t + 0.25, 0.07, 0.15, 0.15)
    t += 0.5
drone(A["fours"], A["meet"], 46.2, 55, 0.13, 0.2)
# --- V. the bear: one stroke, nothing, a heart
hit("big", A["meet"], 1.15, 1.8)
hit("big", A["meet"] + 0.02, 0.8, 1.8)
t = A["meet"] + 1
while t < A["back"] + 1.4:
    if not A["roar"] - 0.2 < t < A["back"] - 0.1:
        hit("big", t, 0.38, 0.2)
        hit("big", t + 0.27, 0.22, 0.2)
    t += 1.0
for i, d in enumerate((0.9, 2.5, 4.3)):  # its breath
    n = int(1.15 * SR)
    v = np.arange(n) / SR
    put(unit(band(noise(n), 70, 420) * (1 + 0.8 * np.sin(2 * np.pi * 27 * v))) * swell(n, 0.35, 0.6), A["meet"] + d, 0.16 + 0.05 * i, 0.1, 0.3)
drone(A["meet"] + 1, A["roar"] + 0.2, 36.7, 49, 0.17, 3)
put(bear(2.7), A["roar"] + 0.15, 1.7, 0.05, 0.8)
for i in range(3):  # his
    put(pant(True, 0.8), A["back"] + 0.35 + 0.42 * i, 0.1, -0.1, 0.1)
put(man(2.5), A["back"] + 1.5, 1.35, -0.05, 0.7)
play({"low": "ooooxxxxXXXXXXXX", "mid": "....ooooxxxxXXXX"}, A["rush"] - 1, A["rush"], 0.5, 0.7, 0.0625)
# --- VI. the fight: every blow leaves less of the drums
def whoosh(t, long, g, lo=300, hi=1800):
    n = int(long * SR)
    put(unit(band(noise(n), lo, hi)) * np.sin(np.pi * np.arange(n) / n) ** 3, t, g, 0, 0.3)


def thud(t, g):
    put(drum(44, 0.2, 0.9, 1.2, 900), t, g, 0, 0.5)


drone(A["rush"], A["down"], 55, 65.4, 0.15, 0.05)
play(H, A["rush"], A["thrown"], 1.15)
thud(A["wrestle"], 0.9)
put(bear(1.9, 60), A["wrestle"] + 0.05, 0.75, 0.25, 0.4)
put(man(1.5, 138), A["wrestle"] + 0.3, 0.45, -0.2, 0.3)
whoosh(A["thrown"] - 0.2, 0.4, 0.4)
thud(A["thrown"], 0.9)
put(grunt(140), A["thrown"] + 0.03, 0.4, 0, 0.3)
thud(A["thrown"] + 0.6, 0.6)
play({"big": "X.......X.......", "low": "....o.......o.oo"}, A["stick"], A["thrust"], 0.9)
for i in range(4):
    put(pant(i % 2 == 0), A["stick"] + 0.2 + 0.42 * i, 0.12, 0, 0.1)
play(H, A["thrust"], A["slash"] + 0.4, 1.2)
put(man(0.8, 165), A["thrust"] - 0.1, 0.7, 0, 0.4)
whoosh(A["thrust"] + 0.1, 0.3, 0.35, 600, 3500)
thud(A["thrust"] + 0.35, 0.7)
put(bear(0.9, 84), A["thrust"] + 0.35, 0.7, 0.2, 0.4)
whoosh(A["slash"] + 0.12, 0.36, 0.6, 500, 3200)  # the paw, and everything stops with it
hit("big", A["slash"] + 0.42, 1.2, 1.8)
thud(A["slash"] + 0.42, 1.0)
put(unit(band(noise(int(0.16 * SR)), 1500, 6500)) * swell(int(0.16 * SR), 0.1, 0.8), A["slash"] + 0.41, 0.3, 0.1, 0.3)
thud(A["down"] + 0.7, 0.7)
t = A["down"] + 0.5  # his heart, slower than before
while t < A["come"] + 1.5:
    hit("big", t, 0.36, 0.2)
    hit("big", t + 0.3, 0.2, 0.2)
    t += 1.25
for i in range(3):
    put(pant(i % 2 == 1, 0.8), A["wound"] + 0.1 + 0.5 * i, 0.13, -0.1, 0.1)
drone(A["down"] + 0.5, A["come"], 34.6, 34.6, 0.16, 1.5, 0.6)
put(bear(2.2, 58), A["looms"] + 0.15, 1.5, 0.05, 0.8)
# the pack: one howl behind it, then sticks on sticks, then everything there is
put(howl(3.0, 392), A["come"] + 0.5, 0.45, -0.5, 1.6)
put(howl(2.4, 466, 0.62, 3), A["come"] + 1.9, 0.3, 0.6, 1.4)
for i in range(12):
    hit("wood", A["come"] + 1 + 0.25 * i, 0.9 + 0.12 * i, 0.6)
play({"low": "ooooxxxxXXXXXXXX", "mid": "....ooooxxxxXXXX"}, A["circle"] - 1, A["circle"], 0.5, 0.7, 0.0625)
drone(A["come"] + 1, A["falls"], 41.2, 55, 0.15, 2)
play(R, A["circle"], A["sticks"], 1.05)
play(H, A["sticks"], A["falls"], 1.2, 0.1)
t = A["circle"]
while t < A["falls"] - 0.1:
    hoh(t, 0.17, 6)
    t += 0.5
put(bear(2.2, 72), A["circle"] + 0.5, 0.8, 0.1, 0.5)
for i in range(6):
    whoosh(A["sticks"] + 0.1 + 0.3 * i, 0.22, 0.22, 700, 3500)
    thud(A["sticks"] + 0.27 + 0.3 * i, 0.55)
put(bear(1.6, 90), A["sticks"] + 0.4, 0.7, 0, 0.5)
hit("big", A["falls"], 1.2, 1.8)
put(bear(2.0, 50), A["falls"] + 0.2, 0.55, 0, 0.8)
thud(A["falls"] + 1.9, 1.3)
hit("big", A["falls"] + 1.9, 0.9, 1.5)
# --- VII. after it
for i in range(8):  # steps in the grass
    n = int(0.22 * SR)
    put(unit(band(noise(n), 350, 2600)) * swell(n, 0.2, 0.7), A["pelt"] + 0.4 + i * 0.62, 0.05 + 0.006 * i, 0.12, 0.1)
hit("big", A["end"] - 1, 0.5, 1.0)
hit("big", A["end"] - 0.5, 0.6, 1.0)
hit("big", A["end"], 1.1, 1.6)
for i, (d, f, l, g) in enumerate(((0.1, 415, 4.0, 0.2), (0.3, 330, 3.8, 0.15), (0.5, 494, 3.4, 0.11), (0.6, 370, 3.7, 0.14), (0.85, 294, 3.6, 0.14), (1.0, 440, 3.2, 0.12))):
    put(howl(l, f, 0.62, i + 7), A["end"] + d, 1.6 * g, 0.8 - 0.32 * i, 1.1)
wolf(0, A["end"] + 2.2, 0.16, -0.7)

# ------------------------------------------------------------------ the wood gives it back
n = int(2.8 * SR)
tail = noise(2 * n).reshape(n, 2) * np.exp(-np.arange(n) / SR * 2.5)[:, None]
for c in (0, 1):
    tail[:, c] = band(tail[:, c], 160, 3200)
tail[: int(0.025 * SR)] = 0
for d, g in ((0.31, 9), (0.52, 6)):  # and the hills, twice
    tail[int(d * SR) : int(d * SR) + 60] += g * rng.normal(0, 1, (60, 2))
tail /= np.sqrt((tail**2).sum(0))
M = 1 << int(np.ceil(np.log2(N + n)))
rev = np.stack([np.fft.irfft(np.fft.rfft(wet[:, c], M) * np.fft.rfft(tail[:, c], M), M)[:N] for c in (0, 1)], 1)
mix = dry + 0.5 * rev
mix *= (np.clip(U / 0.6, 0, 1) * np.clip((LONG - 0.1 - U) / 2.2, 0, 1))[:, None]
mix = np.tanh(mix / np.percentile(np.abs(mix), 99.8) * 0.8) * 0.85
if __name__ == "__main__":
    for k, a in at.items():
        b = min([v for v in at.values() if v > a] + [LONG])
        x = mix[int(a * SR) : int(b * SR)]
        print(f"{k:9}{a:6.1f}  {20 * np.log10(np.sqrt((x**2).mean()) + 1e-9):6.1f} dB  peak {np.abs(x).max():.2f}")
    with wave.open(OUT, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix * 32767).astype("<i2").tobytes())
