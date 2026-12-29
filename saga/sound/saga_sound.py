"""What From Fire to War sounds like, start to end.
  SHOTS="$(node saga/tools/shots.mjs)" PYTHONPATH=hinterland/film python3 saga/sound/saga_sound.py out.wav folder
Needs numpy, ffmpeg and node. The folder holds the recordings of base/nature-data.js (CC0) as mp3: wind.mp3, wave0.mp3 ... Everything else, drums, iron,
voices, the mountain, is made here and in hinterland/film/fight_sound.py. Then: node saga/tools/sound.mjs out.wav"""
import multiprocessing

from fight_sound import *


def sec(shot, u=0.0):
    return A[shot] + u


def end(shot):
    return A[shot] + S[shot]["long"]


def bed(name, g, *l, pan=0.0, room=0.2, lo=0, hi=20000):
    x = rec(name)
    x = loop(x)
    if lo or hi < 20000:
        x = band(x, lo or 1, hi)
    put(x * level((0, 0), *l, (LONG, 0)), 0, g, pan, room)


def rumble(a, b, g, lo=22, hi=120, up=1.0, down=1.5, pan=0.0):
    n = int((b - a) * SR)
    v = np.arange(n) / SR
    roll = np.interp(v, np.arange(0, b - a + 0.3, 0.22), rng.uniform(0.45, 1, int((b - a + 0.3) / 0.22) + 1)[: len(np.arange(0, b - a + 0.3, 0.22))])
    put(unit(band(noise(n), lo, hi)) * roll * np.clip(v / up, 0, 1) * np.clip((b - a - v) / down, 0, 1), a, g, pan, 0.3)


def blast(t, g, long=3.5, pan=0.0):  # the mountain throws something out
    n = int(long * SR)
    v = np.arange(n) / SR
    x = unit(np.sin(2 * np.pi * np.cumsum(30 + 60 * np.exp(-v * 9)) / SR)) * np.exp(-v * 1.7) + 0.8 * unit(band(noise(n), 40, 500)) * np.exp(-v * 2.4) + 0.3 * unit(band(noise(n), 500, 3000)) * np.exp(-v * 7)
    put(np.tanh(1.6 * x) * (1 - np.exp(-v * 400)), t, g, pan, 0.8)


CHOIR = []


def choir(a, b, notes, g, up=1.8, down=2.0, bright=0.3):
    """many people with their mouths half closed, far off: chords that go over into each other. Sung at the end, all at once (`sing`)"""
    for i, m in enumerate(notes):
        for d in (-1, 1):
            CHOIR.append((len(CHOIR), a, b - a, 440 * 2 ** ((m - 69) / 12), i, d, g / len(notes) ** 0.6, up, down, bright))


def throat(q):
    k, a, n, f, i, d, g, up, down, bright = q
    import fight_sound

    fight_sound.rng = np.random.default_rng(k)
    x = voice(n, lambda u: f * (1 + 0.0035 * np.sin(2 * np.pi * (4.3 + 0.3 * i + 0.2 * d) * u * n + i) + 0.0022 * d), lambda u: [(330, 100, 1), (760, 170, 0.35 + bright), (2500, 350, 0.03 + 0.08 * bright)], 0.05, 0.0, 1.0, 3000)
    v = np.arange(len(x)) / SR
    return (x * np.clip(v / up, 0, 1) ** 1.3 * np.clip((n - v) / down, 0, 1) ** 1.2).astype("f4"), a, g, 0.5 * d * (0.4 + 0.2 * i), 1.1


def sing():
    with multiprocessing.get_context("fork").Pool(4) as p:
        for q in p.imap(throat, CHOIR):
            put(*q)
    CHOIR.clear()


def chords(a, l, g, over=1.2, **k):  # l: [(seconds, notes)]
    for long, notes in l:
        choir(a, a + long + over, notes, g, over, over, **k)
        a += long


def one(name, t, g, pan=0.0, room=0.4, many=None):
    x = rec(f"{name}{rng.integers(many) if many else 0}")
    put(x, t, g, pan, room)


def roar(a, long, g, many=26, peak=0.35):
    """a hundred throats"""
    for i in range(many):
        k = long * rng.uniform(0.35, 0.8)
        put(shout(k, rng.uniform(105, 190), rng.uniform(0.6, 1.2), rng.uniform(0.2, 0.6)), a + rng.uniform(0, long - k) * (0.4 + 0.6 * rng.random()), g * rng.uniform(0.35, 1), rng.uniform(-0.9, 0.9), 0.9)
    n = int(long * SR)
    put(unit(band(noise(n), 300, 1600) * (1 + 0.3 * np.abs(band(noise(n), 2, 12)))) * swell(n, peak, 0.5), a, g * 1.1, 0, 0.6)


def feet(a, b, g, rate, many=5):
    for m in range(many):
        t, k = a + rng.random() / rate, rate * rng.uniform(0.9, 1.1)
        while t < b:
            step(t + rng.normal(0, 0.012), g * rng.uniform(0.5, 1), rng.uniform(-0.8, 0.8), True)
            t += 1 / k


def moan(t, g, long=1.4, f=125, pan=0.0):
    x = voice(long, lambda u: f * (1.05 + 0.18 * np.sin(np.pi * u) - 0.22 * u), lambda u: [(430, 120, 1), (880, 160, 0.6), (2400, 300, 0.12)], 0.35, 0.4, 1.4)
    put(x * swell(len(x), 0.25, 0.6), t, g, pan, 0.6)


def horn(t, g, f=146, long=2.2, pan=0.4):
    x = voice(long, lambda u: f * np.interp(u, [0, 0.06, 1], [0.94, 1, 0.985]), lambda u: [(300, 200, 1), (700, 260, 0.7), (1300, 400, 0.35)], 0.06, 0.12, 2.0, 3500)
    put(band(x, 80, 1500) * swell(len(x), 0.08, 0.3), t, g, pan, 1.6)


# ================================================================== the sea, and the fire under it
sea = [(0.1, 0.3), (2, 1), (sec("grows"), 0.8), (end("grows"), 0.35), (end("rain"), 0.12), (end("valley"), 0)]
bed("river", 0.10, *sea, lo=60, hi=900)
bed("wind", 0.12, (0.1, 0.4), (sec("fire"), 0.7), (sec("rain"), 0.8), (end("valley"), 0.35), (sec("spread"), 0.4), (sec("two"), 0.5), (sec("face"), 0.6), (sec("go"), 0.3), (sec("swing"), 0.1), (sec("alive") - 0.01, 0.1), (sec("alive") + 0.02, 0.8), (LONG, 1.1))
for i in range(6):
    one("wave", 0.4 + 2.9 * i, 0.34, (-1) ** i * 0.4, 0.4, 4)
drone(0.8, sec("fire") + 0.2, 36.7, 36.7, 0.10, 4, 0.5)
rumble(sec("fire") - 2.2, end("fire"), 0.34, up=3)
drone(sec("fire"), end("grows"), 36.7, 38.9, 0.2, 3, 2)
for t, g in ((3.0, 0.5), (4.6, 0.75), (6.1, 0.55), (7.4, 0.85), (9.0, 0.6)):
    blast(sec("fire", t), g, 3.5, rng.uniform(-0.4, 0.4))
x = rec("fall")
n = int(9 * SR)
put(np.tile(x, 9 * SR // len(x) + 1)[:n] * swell(n, 0.3, 0.4), sec("fire", 2.5), 0.10, 0, 0.3)
rumble(sec("grows"), end("grows") + 1.5, 0.42, 20, 100, 0.6, 4)
for t in (0.6, 2.2, 3.1, 5.0, 6.6, 7.7, 9.3):
    blast(sec("grows", t), rng.uniform(0.35, 0.8) * (1 - t / 14), 3.2, rng.uniform(-0.6, 0.6))
M = {"big": "X.......X...x...", "low": "....x.....x...xx"}
play(M, sec("fire", 3), end("grows") - 2, 0.35, 0.4, 0.2)
chords(sec("grows", 1), [(5.5, [38, 45, 50, 53]), (5.5, [36, 43, 48, 52])], 0.10)
# ================================================================== rain
bed("rain", 0.16, (sec("rain"), 0), (sec("rain", 2.5), 1), (sec("rain", 9), 0.8), (sec("rain", 14), 0.15), (sec("rain", 17), 0))
for t, g, p in ((0.8, 0.5, 0.3), (5.4, 0.35, -0.5), (9.8, 0.2, 0.5)):
    rumble(sec("rain", t), sec("rain", t + 4.5), g, 28, 260, 0.05, 4, p)
bed("brook", 0.075, (sec("rain", 5), 0), (sec("rain", 9), 1), (end("rain"), 0.8), (end("valley"), 0.3), (sec("paths"), 0), pan=0.2)
chords(sec("rain", 1), [(4.6, [38, 45, 53]), (4.6, [34, 41, 50, 53]), (4.6, [41, 48, 57]), (4.6, [36, 43, 52, 55])], 0.09, bright=0.4)
bed("leaves", 0.05, (sec("rain", 12), 0), (end("rain"), 1), (end("other"), 0.6), (sec("spread"), 0.2), (sec("two"), 0.3), (sec("down"), 0))
for i in range(13):
    one("song", sec("rain", 13.5) + i * 1.9 + rng.uniform(-0.4, 0.4), rng.uniform(0.04, 0.10), rng.uniform(-0.8, 0.8), 0.5, 8)
chords(sec("valley", 0.4), [(4.2, [38, 45, 50, 54, 57]), (4.2, [43, 50, 55, 59, 62])], 0.13, bright=0.6)
# ================================================================== people
hit("big", sec("ashore", 0.2), 0.8, 1.2)
bed("crowd", 0.10, (sec("ashore"), 0), (sec("ashore", 6), 0.25), (sec("paths", 6), 0.5), (sec("walls"), 0.8), (end("road"), 1), (sec("spread", 1), 0.15), (sec("two"), 0.7), (sec("two", 5), 0.3), (sec("down", 3), 0))
t = sec("ashore", 3)
while t < end("road"):
    k = (t - sec("ashore")) / (end("road") - sec("ashore"))
    one("hammer" if rng.random() < 0.7 else "chop", t, rng.uniform(0.05, 0.12) * (1.7 if sec("walls", 4.5) < t < end("walls") else 1), rng.uniform(-0.8, 0.8), 0.5, 2)
    t += rng.uniform(0.18, 0.9) * (1.2 - 0.6 * k)
W = {"low": "x...o.o.x...o...", "mid": "..o...o...o.oo.o"}
G = {"big": "X.......x.......", "low": "x...o.o.x.o.o...", "mid": "..o.o.o...o.oo.o"}
play(W, sec("ashore", 4), end("paths"), 0.35, 0.2, 0.19)
play(G, sec("other"), end("road"), 0.45, 0.3, 0.17)
chords(sec("ashore", 0.6), [(4, [38, 45, 50, 57]), (4, [43, 50, 59]), (4.5, [41, 48, 57]), (4.5, [36, 43, 55, 60]), (4, [38, 45, 54, 57]), (4, [43, 50, 55, 62]), (4.7, [34, 46, 53, 62]), (4.7, [36, 48, 55, 64]), (4.7, [38, 50, 57, 62]), (4.8, [33, 45, 57, 61])], 0.10, bright=0.6)
# --- the island at dusk
bed("crickets", 0.045, (sec("spread"), 0), (sec("spread", 2.5), 1), (end("spread") - 0.5, 0.8), (end("spread") + 0.3, 0))
chords(sec("spread", 0.1), [(3.6, [38, 50, 57, 65]), (3.6, [34, 46, 58, 65]), (3.7, [36, 48, 60, 67])], 0.15, bright=0.8)
drone(sec("spread"), end("spread"), 36.7, 36.7, 0.08, 2, 2)
# --- no longer enough for both
drone(sec("two"), sec("face"), 36.7, 38.9, 0.2, 5, 1.5)
chords(sec("two", 0.3), [(4.8, [38, 45, 53, 57]), (4.8, [37, 45, 52, 58])], 0.12)
play({"big": "X...............", "low": "............o.oo"}, sec("two", 1), end("two"), 0.45, 0.25, 0.125)
play({"big": "X.......X.......", "low": "x.o.x.ooo.x.o.oo"}, sec("down"), end("down") - 0.4, 0.45, 0.45, 0.125)
chords(sec("down", 0.2), [(3.7, [38, 45, 50, 53]), (3.9, [38, 44, 50, 56])], 0.13)
# ================================================================== the line
horn(sec("rank", 0.3), 0.20, 146, 2.4, 0.7)
horn(sec("rank", 2.6), 0.16, 110, 2.2, -0.7)
for t in np.arange(sec("rank"), end("face"), 0.33):  # iron, leather, somebody shifts from one foot to the other
    if rng.random() < 0.6:
        put(iron(0.35, rng.uniform(1300, 2600), 0.3), t + rng.uniform(0, 0.2), 0.022, rng.uniform(-0.8, 0.8), 0.3)
    if rng.random() < 0.5:
        crumple(t + rng.uniform(0, 0.2), 0.04, 0.25, 1500)
for t in np.arange(sec("rank", 0.5), end("rank"), 1.25):
    hit("big", t, 0.5, 1.2)
for i, t in enumerate(np.arange(sec("face", 0.1), end("face") - 0.2, 0.62)):  # him
    breathe(t, 0.15, i % 2 == 0, 0.5)
for t in np.arange(sec("face", 0.2), end("face"), 0.78):
    heart(t, 1.25)
rumble(sec("them"), end("them"), 0.12, 30, 160, 0.3, 0.3)
horn(sec("them", 0.5), 0.2, 98, 2.6, 0.2)
roar(sec("them", 1.4), 2.6, 0.07, 14)
put(shout(1.1, 150, 1.2, 0.3), sec("go") - 0.75, 0.42, -0.2, 1.0)
T0 = sec("crash", 0.47)  # they meet
roar(sec("go") - 0.1, T0 - sec("go") + 0.2, 0.15, 44, 0.8)
feet(sec("go", 0.5), T0, 0.16, 2.9, 7)
rumble(sec("go"), T0, 0.26, 28, 130, 2, 0.05)
play({"big": "X...x...X...x...", "low": "x.xxx.xxx.xxx.xx", "mid": "x.o.x.o.x.o.x.oo"}, sec("go", 0.1), T0 - 0.1, 0.6, 0.5, 0.125)
for i, t in enumerate(np.arange(sec("go", 1), T0, 0.42)):
    breathe(t, 0.12, i % 2 == 0, 0.34)
# ================================================================== they meet
blast(T0, 0.75, 2.4)
hit("big", T0, 1.3, 2.0)
for i in range(16):
    t = T0 + abs(rng.normal(0, 0.22))
    p = rng.uniform(-0.8, 0.8)
    put(drum(rng.uniform(70, 150), 0.09, 0.5, 1.0, 2200), t, 0.5 * rng.uniform(0.4, 1), p, 0.5)
    if i % 2:
        put(iron(1.4, rng.uniform(420, 1100), 0.7, 0.1), t, 0.17, p, 0.7)
    crumple(t, 0.15, 0.3, 2500)
roar(T0, 3.2, 0.10, 20, 0.1)
fend = end("swing")
t = T0 + 0.5
while t < fend - 0.05:
    p, k = rng.uniform(-0.9, 0.9), rng.random()
    near = 0.4 + 0.6 * rng.random()
    if k < 0.45:
        put(iron(rng.uniform(0.7, 1.6), rng.uniform(420, 1300), rng.uniform(0.4, 1), 0.1 * (rng.random() < 0.3)), t, 0.16 * near, p, 0.6)
    elif k < 0.75:
        put(drum(rng.uniform(85, 170), 0.07, 0.4, 1.0, 2400), t, 0.4 * near, p, 0.4)
    elif k < 0.9:
        put(shout(rng.uniform(0.35, 0.9), rng.uniform(120, 230), rng.uniform(0.7, 1.2), 0.2), t, 0.15 * near, p, 0.7)
    else:
        put(grunt(rng.uniform(85, 140)), t, 0.2 * near, p, 0.4)
        crumple(t + 0.1, 0.14, 0.5, 2000)
    t += rng.uniform(0.03, 0.2)
feet(sec("crash", 2), fend, 0.07, 1.8, 5)
play({"big": "X.....X.X.....x.", "low": "x.xx.xx.x.xx.xxx"}, sec("fight"), sec("swing"), 0.45, 0.35, 0.115)
for i, t in enumerate(np.arange(sec("fight"), fend, 0.4)):
    breathe(t, 0.16, i % 2 == 0, 0.32)
heart(sec("swing", 0.1), 1.3)
roar(sec("swing", 0.1), S["swing"]["long"] - 0.3, 0.11, 16, 0.6)
play({"low": "x.x.x.x.xxxxxxXX"}, sec("swing"), fend - 0.45, 0.5, 0.6, 0.115)
put(shout(0.8, 135, 1.2, 0.7), fend - 0.75, 0.5, 0, 0.6)
whoosh(fend - 0.42, 0.5, 0.6, 130, 1100, -0.4, 0.5)
sing()
# nothing: whatever rang is cut off with the picture
c = int(sec("alive") * SR)
dry[c:] = 0
cutoff = np.clip((c - np.arange(N)) / (0.02 * SR), 0, 1)[:, None] * (np.arange(N) < c)[:, None]
KEEP = (dry * cutoff, wet * cutoff)
dry[:], wet[:] = 0, 0
# ================================================================== afterwards
a = sec("alive")
v = U[c:] - a
ring = sum(g * np.sin(2 * np.pi * f * v) for f, g in ((3140, 1), (3151, 0.6), (4270, 0.25))) * np.exp(-v * 0.42) * np.clip(v / 0.25, 0, 1)
put(unit(ring), a, 0.035, 0, 0.1)
x = rec("wind")
put(loop(x)[: N - c] * np.clip(v / 3, 0, 1), a, 0.13, 0.1, 0.2)
for i, t in enumerate(np.arange(a + 0.25, a + 9.4, 0.68)):
    breathe(t, 0.32 * (0.6 if i > 8 else 1), i % 2 == 0, 0.56)
    if i % 4 == 2:
        moan(t + 0.05, 0.07, 0.4, 96)
for t in np.arange(a + 0.3, a + 6, 0.86):
    heart(t, 0.9 * (1 - (t - a) / 9))
t = a + 3
while t < LONG - 3:
    far = rng.uniform(0.3, 1)
    moan(t, 0.10 * far, rng.uniform(0.8, 2.2), rng.uniform(95, 190), rng.uniform(-0.9, 0.9))
    t += rng.uniform(0.7, 2.4) * (1 if t < sec("field", 3) else 2)
for t in (a + 4.2, sec("crawl", 2), sec("begs", 0.7), sec("limps", 3.1), sec("field", 2), sec("field", 6.5), sec("field", 10)):
    one("crow", t, 0.08, rng.uniform(-0.8, 0.8), 0.9)
for i in range(6):
    crumple(sec("crawl", 0.4 + 1.2 * i), 0.13, 0.7, 1300)
moan(sec("crawl", 3), 0.14, 1.8, 118, 0.3)
# somebody asks, and somebody comes
for t, f, l in ((0.5, 178, 0.7), (1.5, 190, 0.9), (2.7, 205, 1.1), (3.6, 230, 0.6)):
    moan(sec("begs", t), 0.15, l, f, 0.1)
for i in range(6):
    step(sec("begs", 0.4 + 0.58 * i), 0.16 + 0.03 * i, -0.4 + 0.07 * i)
KILL = sec("begs", 4.3)
put(grunt(92, 0.3), KILL - 0.15, 0.16, -0.1, 0.3)
thud(KILL, 0.4, 70, 1400)
crumple(KILL, 0.3, 0.35, 2600)
moan(KILL + 0.05, 0.13, 0.5, 170, 0.1)
for i in range(8):
    crumple(sec("limps", 0.5 + 0.8 * i), 0.2 + 0.08 * (i % 2), 0.35, 1100)
    breathe(sec("limps", 0.4 + 0.8 * i), 0.07, i % 2 == 0, 0.5, 0.2)
chords(sec("field", 0.2), [(3.6, [38, 45, 50, 53]), (3.6, [34, 41, 50, 53]), (3.6, [31, 38, 46, 55]), (4.2, [33, 40, 45, 52])], 0.22, 1.6, bright=0.3)
drone(sec("field"), LONG, 36.7, 36.7, 0.08, 3, 3)
sing()
dry += KEEP[0]
wet += KEEP[1]
finish(2.4, 3.0, 140, 3000, 0.42, 2.6)
