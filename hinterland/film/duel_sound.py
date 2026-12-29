"""What Two Swords sounds like. python3 hinterland/film/duel_sound.py out.wav [folder]   (numpy, ffmpeg and node)
When everything happens is asked of the film itself: a blow is worked out in duel_fight.js, and the shot that shows it says how slowly it goes by. So
the sound is right again whenever this is run after a change. Drums, iron and voices are made here; the folder holds the game's own recordings
(wind, leaves, song0..7, grass0..4, earth0..4 out of base/nature-data.js, CC0). Without it there is only made sound."""
import json, os, subprocess, sys, wave
import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else "duel.wav"
REC = sys.argv[2] if len(sys.argv) > 2 else None
ASK = """await import(process.argv[1] + '/../tests/hooks.mjs');
const { shots, cut } = await import('hinterland/film/duel.js'), { T } = await import('hinterland/film/duel_fight.js');
console.log(JSON.stringify({ T, shots: shots.map((s, i) => ({ name: s.name, long: s.seconds - (i ? cut.fade?.[s.name] ?? 1 / 24 : 0), when: Array.from({ length: 401 }, (_, i) => s.when((i / 400) * s.seconds)) })) }));"""
F = json.loads(subprocess.run(["node", "--input-type=module", "-e", ASK, HERE], capture_output=True, text=True, check=True).stdout)
T, at, end, S = F["T"], {}, 0.0, {}
for s in F["shots"]:
    at[s["name"]], S[s["name"]] = end, s
    end += s["long"]
LONG = end
N = int(SR * LONG)
rng = np.random.default_rng(5)
dry, wet = np.zeros((N, 2)), np.zeros((N, 2))
U = np.arange(N) / SR
A = at


def when(shot, t):
    """the second of the film at which `shot` shows the moment t of the fight"""
    w = S[shot]["when"]
    return at[shot] + S[shot]["long"] * float(np.interp(t, w, np.linspace(0, 1, len(w))))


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


def swell(n, up, down):
    u = np.arange(n) / n
    return np.clip(u / up, 0, 1) ** 1.5 * np.clip((1 - u) / down, 0, 1) ** 1.2


def rec(name):
    if not REC or not os.path.exists(f"{REC}/{name}.mp3"):
        return None
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{REC}/{name}.mp3", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return unit(np.frombuffer(r, "<f4").astype(float))


# ------------------------------------------------------------------ the wood in the morning; it holds its breath when time slows down, and at the last blow
def loop(x):
    a = int(0.3 * SR)
    x = x[a:-a]
    return np.tile(x, N // len(x) + 1)[:N]


def level(*l):
    return np.interp(U, [q[0] for q in l], [q[1] for q in l])


slow, back = A["dodge"] + 0.5, A["cross"]
quiet = level((0, 0), (1.5, 1), (A["charge"], 1), (slow, 0.35), (back - 0.6, 0.3), (back, 0.6), (A["hits"] + 0.4, 0.5), (A["run"], 0.5), (A["blow"] + 1, 0.9), (A["looks"], 1), (LONG, 1))
wind, leaves = rec("wind"), rec("leaves")
put(loop(wind if wind is not None else unit(band(noise(12 * SR), 100, 500))) * quiet, 0, 0.07, -0.2, 0.2)
put(loop(leaves if leaves is not None else unit(band(noise(12 * SR), 900, 4200))) * quiet, 0, 0.055, 0.25, 0.2)
for k, t, g, p in ((0, 0.7, 0.05, -0.7), (2, 2.6, 0.035, 0.6), (5, 4.4, 0.03, -0.3), (1, A["looks"] + 0.2, 0.03, 0.7), (3, A["take"] + 0.8, 0.035, -0.6), (6, A["end"] + 0.6, 0.05, 0.5), (0, A["end"] + 2.4, 0.045, -0.7)):
    x = rec(f"song{k}")
    if x is not None:
        put(x * swell(len(x), 0.05, 0.2), t, g, p, 1.2)


# ------------------------------------------------------------------ what things sound like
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


kit = {"big": [drum(50, 0.45, 0.7, 0.25, 1600) for _ in range(5)], "low": [drum(80, 0.25, 0.45, 0.22, 1800) for _ in range(6)], "mid": [drum(122, 0.15, 0.35, 0.35, 2800) for _ in range(6)]}
gains, where = {"big": 0.8, "low": 0.42, "mid": 0.26}, {"big": 0.0, "low": -0.3, "mid": 0.35}


def hit(k, t, g=1.0, room=0.5):
    put(kit[k][rng.integers(len(kit[k]))], t + abs(rng.normal(0, 0.004)), g * gains[k] * rng.uniform(0.9, 1.06), where[k] + rng.uniform(-0.1, 0.1), room)


FORCE = {"x": 0.75, "X": 1.0, "o": 0.42}


def play(lines, a, b, g=1.0, rise=0.0, step=0.125):
    t, i = a, 0
    while t < b - 0.03:
        for k, l in lines.items():
            c = l[i % len(l)]
            if c != ".":
                hit(k, t, FORCE[c] * (g + rise * (t - a) / (b - a)))
        t += step
        i += 1


def iron(long, f0, bright=1.0, scrape=0.0):
    """a blade that is struck: it rings in many notes that are no chord, the high ones gone first; struck softly the high ones are hardly there"""
    n = int(long * SR)
    v = np.arange(n) / SR
    x = np.zeros(n)
    for m, g, d in ((1, 0.5, 1.0), (2.01, 0.42, 1.5), (2.76, 0.6, 2.1), (4.07, 0.36, 3.2), (5.4, 0.42 * bright, 4.5), (8.93, 0.25 * bright, 7.5), (11.3, 0.12 * bright, 10)):
        f = f0 * m * rng.uniform(0.995, 1.005)
        for w in (0.9985, 1.0015):  # each a little apart from itself, so that it shimmers
            x += g * np.sin(2 * np.pi * f * w * v + rng.uniform(0, 6)) * np.exp(-v * d * 2.2 / long)
    x += 0.8 * bright * band(noise(n), 1800, 6000) * np.exp(-v * 90)
    x *= 1 - np.exp(-v * 900)
    if scrape:
        k = int(scrape * SR)
        r = band(noise(k), 2200, 5200) * (0.6 + 0.4 * np.sin(2 * np.pi * 70 * np.arange(k) / SR)) * swell(k, 0.3, 0.5)
        x[:k] += 0.5 * unit(r)
    return unit(x)


def whoosh(t, long, g, lo=250, hi=1500, pan=0.0, to=None):
    n = int(long * SR)
    u = np.arange(n) / n
    x = unit(band(noise(n), lo, hi)) * np.sin(np.pi * u) ** 3
    if to is None:
        return put(x, t, g, pan, 0.3)
    put(x * (1 - u) ** 0.5, t, g, pan, 0.3)
    put(x * u**0.5, t, g, to, 0.3)


def thud(t, g, f=46, soft=700):
    put(drum(f, 0.16, 0.9, 1.0, soft), t, g, 0, 0.4)


def crumple(t, g, long=0.4, hi=1500):  # cloth and leaves under somebody who falls
    n = int(long * SR)
    put(unit(band(noise(n), 200, hi) * (0.5 + 0.5 * np.abs(band(noise(n), 1, 30)) * 6)) * swell(n, 0.05, 0.85), t, g, rng.uniform(-0.2, 0.2), 0.3)


def step(t, g, pan=0.0, run=False):
    x = rec(f"{'earth' if run else 'grass'}{rng.integers(5)}")
    if x is None:
        n = int(0.2 * SR)
        x = unit(band(noise(n), 200, 2200)) * swell(n, 0.1, 0.8)
    put(x, t, g * rng.uniform(0.8, 1.1), pan, 0.25)
    if run:
        put(drum(60, 0.05, 0.6, 0.6, 700), t + 0.01, g * 0.7, pan, 0.2)


def voice(long, f0, formants, breath=0.1, rough=0.0, dirt=1.0, top=5200):
    n = int(long * SR)
    u = np.arange(n) / n
    drift = lambda k: np.interp(np.arange(n), np.linspace(0, n, max(4, int(long * k))), noise(max(4, int(long * k))))
    f = f0(u) * (1 + 0.006 * drift(9) + 0.05 * rough * drift(45))
    ph = 2 * np.pi * np.cumsum(f) / SR
    form = formants(u)
    shape = lambda q: sum(g / (1 + ((q - c) / w) ** 2) for c, w, g in form)
    x = np.zeros(n)
    for h in range(1, int(top / f.min()) + 1):
        q = h * f
        x += np.sin(h * ph) * shape(q) / h**0.55 * (q < top)
    if rough:
        x *= 1 + rough * (0.7 * np.sin(ph / 2) + 0.5 * np.sin(ph / 3 + 1) + 0.35 * drift(70))
    air = noise(n)
    c = [np.mean(np.broadcast_to(q[0], n)) for q in form]
    x = unit(x) + breath * unit(sum(band(air, k * 0.75, k * 1.3) for k in c[:3]))
    return unit(np.tanh(dirt * x))


def shout(long, g0=140, open_=1.0, peak=0.35):
    f = lambda u: g0 * np.interp(u, [0, peak, 0.7, 1], [0.85, 1.4, 1.3, 0.8])
    x = voice(long, f, lambda u: [(480 + 220 * open_, 130, 1), (1000 + 160 * open_, 170, 0.7), (2600, 320, 0.3), (3500, 400, 0.12)], 0.35, 0.6, 2.2, 5200)
    return x * swell(len(x), 0.12, 0.4)


def grunt(f=105, long=0.26):
    x = voice(long, lambda u: f * (1.18 - 0.42 * u), lambda u: [(520, 120, 1), (900, 150, 0.6), (2400, 300, 0.1)], 0.5, 0.35, 1.8)
    return x * swell(len(x), 0.06, 0.8)


def breathe(t, g, out=True, long=0.5, pan=0.0):
    n = int(long * SR)
    put(unit(band(noise(n), 380 if out else 900, 1300 if out else 2600)) * swell(n, 0.35, 0.6), t, g, pan, 0.15)


def drone(a, b, m0, m1, g, up=1.5, down=0.4):
    n = int((b - a) * SR)
    v = np.arange(n) / SR
    f = m0 * (m1 / m0) ** (v / (b - a))
    x = np.zeros(n)
    for d in (-0.3, 0.0, 0.37):
        ph = 2 * np.pi * np.cumsum(f + d) / SR
        x += sum(np.sin(h * ph + d * h) / h**1.35 for h in range(1, 8))
    put(unit(x) * np.clip(v / up, 0, 1) * np.clip((b - a - v) / down, 0, 1), a, g, 0, 0.4)


def hum(a, long, f, g, pan=0.0):  # a man with his mouth closed, far back in the picture
    x = voice(long, lambda u: f * (1 + 0.004 * np.sin(2 * np.pi * 4.6 * u * long)), lambda u: [(290, 90, 1), (720, 160, 0.18), (2200, 300, 0.02)], 0.04, 0.0, 1.0, 2600)
    put(x * swell(len(x), 0.3, 0.45), a, g, pan, 1.3)


def heart(t, g):
    hit("big", t, 0.4 * g, 0.2)
    hit("big", t + 0.27, 0.24 * g, 0.2)


# ================================================================== I. they have found him
drone(0.8, A["dodge"] + 0.3, 41.2, 41.2, 0.13, 4, 0.5)
for t in (2.0, 3.25, 4.5, 5.6):
    heart(t, 1.0)
breathe(A["face"] + 0.25, 0.05, False, 0.7)
breathe(A["face"] + 1.2, 0.06, True, 0.8)
put(shout(1.3, 128), A["charge"] + 0.1, 0.16, 0.05, 0.9)  # the one who comes
for i in range(6):
    step(A["charge"] + 0.05 + 0.29 * i, 0.08 + 0.02 * i, 0.05, True)
play({"low": "x..x..x.x..x..xx", "big": "X.......X......."}, A["charge"], A["dodge"] - 0.1, 0.55, 0.45)
n = int(1.1 * SR)  # yew and hemp under strain
creak = np.zeros(n)
for i in np.cumsum(rng.uniform(0.018, 0.05, 40)):
    k = int(i * SR)
    if k < n - 400:
        creak[k : k + 400] += np.exp(-np.arange(400) / 60) * np.sin(np.arange(400) * 2 * np.pi * rng.uniform(420, 640) / SR)
put(unit(creak) * swell(n, 0.4, 0.2), A["draw"] + 0.2, 0.07, -0.3, 0.2)


def string(t, g, pan):
    n = int(0.5 * SR)
    v = np.arange(n) / SR
    put(unit(np.sin(2 * np.pi * 118 * v * (1 - 0.1 * v)) * np.exp(-v * 16) + 0.5 * np.sin(2 * np.pi * 236 * v) * np.exp(-v * 26) + 0.35 * band(noise(n), 400, 2400) * np.exp(-v * 60)), t, g, pan, 0.4)


string(when("draw", T["first"]), 0.42, -0.35)
# --- II. time goes slowly: the first one passes, the second one is met
drone(A["dodge"], A["cross"], 36.7, 36.7, 0.17, 0.5, 0.4)
t = when("dodge", T["passes"])
whoosh(t - 0.62, 1.15, 0.34, 180, 900, 0.7, -0.7)
string(when("dodge", T["second"]), 0.2, 0.5)
heart(A["dodge"] + 0.25, 1.0)
heart(A["ready"] + 0.2, 1.1)
whoosh(A["ready"] + 0.35, 1.1, 0.16, 200, 900, -0.3, 0.3)  # the blade comes round
t = when("glance", T["meets"])
whoosh(t - 0.8, 0.95, 0.26, 180, 1000, 0.7, 0.15)
put(iron(3.4, 610, 0.55, 0.28), t, 0.3, 0.1, 1.1)
put(drum(150, 0.05, 0.3, 0.8, 1500), t, 0.22, 0.1, 0.5)
hit("big", t, 0.75, 1.3)
for i in range(4):  # the arrow goes off end over end
    whoosh(t + 0.55 + 0.26 * i, 0.24, 0.13 * 0.8**i, 300, 1300, 0.15 + 0.15 * i)
# --- III. the third
play({"big": "X.....X.X.......", "low": "..x.x..x..x.x.xx", "mid": "....o.......o.o."}, A["spins"] + 0.6, when("disarm", T["wrench"]) - 0.05, 0.75, 0.3)
put(shout(0.95, 150, 1.0, 0.5), when("cross", T["parry"]) - 0.75, 0.26, 0.2, 0.6)
for i in range(4):
    step(A["cross"] - 0.25 + 0.24 * i, 0.13, 0.3, True)
whoosh(when("cross", T["parry"]) - 0.22, 0.26, 0.24, 300, 1700)
put(iron(1.7, 760, 0.8), when("cross", T["parry"]), 0.36, 0, 0.7)
thud(when("cross", T["parry"]), 0.3, 70, 1200)
t = when("disarm", T["wrench"])
put(iron(1.9, 690, 0.8, 0.22), t - 0.12, 0.32, 0.1, 0.7)
hit("big", t, 0.8, 1.0)
for i in range(4):
    whoosh(t + 0.2 + 0.24 * i, 0.22, 0.17 * 0.85**i, 280, 1300, 0.1 * i)
put(grunt(128, 0.3), t + 0.04, 0.16, 0.2, 0.3)
t = when("kick", T["kick"])
whoosh(t - 0.24, 0.26, 0.2, 200, 1100)
put(grunt(98), t - 0.03, 0.2, -0.2, 0.3)
thud(t, 0.85)
hit("big", t, 0.75, 1.0)
put(grunt(150, 0.42), t + 0.03, 0.26, 0.25, 0.4)
t = when("kick", T["down"])
thud(t, 0.6, 42, 500)
crumple(t, 0.2, 0.6)
put(drum(95, 0.05, 0.5, 1.2, 1800), t + 0.12, 0.2, 0.4, 0.3)  # and his sword stands in the ground
put(iron(0.9, 520, 0.3), t + 0.12, 0.05, 0.4, 0.4)
# --- IV. one sword less
drone(A["wind"], when("hits", T["sticks"]) + 0.1, 41.2, 49, 0.17, 0.8, 0.1)
play({"low": "oooooooxxxxxXXXX"}, when("wind", T["throws"]) - 1.5, when("wind", T["throws"]) - 0.02, 0.45, 0.5, 0.094)
t = when("wind", T["throws"])
put(grunt(112, 0.34), t - 0.12, 0.28, -0.1, 0.5)
whoosh(t - 0.28, 0.42, 0.32, 220, 1300, 0.2, -0.2)
a, b = A["flight"] + 0.02, when("hits", T["sticks"])
for i, q in enumerate(np.arange(a, b - 0.1, 0.27)):  # it turns in the air
    whoosh(q, 0.25, 0.3 - 0.02 * i, 230, 1200, 0.1 - 0.06 * i)
thud(b, 0.85, 52, 900)
hit("big", b, 0.9, 1.4)
put(shout(0.55, 172, 0.7, 0.15), b + 0.03, 0.17, 0.15, 0.6)
t = when("hits", T["sticks"] + 1.0)
thud(t, 0.45, 42, 450)
crumple(t, 0.17, 0.7)
# --- V. the other one
H = {"big": "X..X..X.X..X..X.", "low": "x.xo.xx.x.xo.xxx", "mid": "..x...x...x...xx"}
play(H, A["run"], when("tackle", T["tackle"]) - 0.02, 0.62, 0.45)
for q in np.arange(A["run"] + 0.05, A["tackle"] + 0.1, 0.27):
    step(q, 0.2, 0, True)
for i in range(5):
    breathe(A["run"] + 0.1 + 0.54 * i, 0.09, i % 2 == 0, 0.3)
put(grunt(180, 0.3), A["nerves"] + 0.9, 0.08, -0.4, 0.3)
t = when("tackle", T["tackle"])
put(iron(0.8, 480, 0.25), t - 0.25, 0.06, 0.4, 0.4)  # he lets the other one go
thud(t, 0.9)
hit("big", t, 0.9, 1.2)
put(grunt(104, 0.3), t - 0.03, 0.24, -0.1, 0.3)
put(shout(0.7, 178, 0.8, 0.2), t + 0.02, 0.2, 0.2, 0.5)
t = when("tackle", T["ground"])
thud(t, 0.85, 41, 500)
crumple(t, 0.26, 0.7)
put(grunt(150, 0.3), t + 0.02, 0.2, 0.2, 0.3)
t = when("blow", T["punch"])
for i in range(3):
    crumple(A["blow"] + 0.05 + 0.25 * i, 0.06, 0.3)
put(grunt(112, 0.26), t - 0.12, 0.24, -0.1, 0.3)
whoosh(t - 0.2, 0.22, 0.16, 250, 1200)
put(drum(74, 0.07, 0.7, 1.4, 1400), t, 0.75, 0, 0.35)
hit("big", t, 0.7, 1.3)
breathe(t + 0.5, 0.1, True, 0.6)
# --- VI. nobody but the wood, and one who is not finished
breathe(A["looks"] + 0.35, 0.07, False, 0.6)
breathe(A["looks"] + 1.1, 0.07, True, 0.7)
for i in range(3):
    step(A["looks"] + 0.55 + 0.52 * i, 0.12)
drone(A["looks"] + 0.8, when("boot", T["boot"]), 36.7, 41.2, 0.15, 2.2, 0.05)
for i in range(3):
    crumple(A["crawl"] + 0.15 + 0.95 * i, 0.12, 0.6, 1900)
    breathe(A["crawl"] + 0.45 + 0.95 * i, 0.12, True, 0.5, 0.2)
for i in range(6):  # the steps come nearer
    step(A["crawl"] + 0.2 + 0.56 * i, 0.06 + 0.02 * i, -0.1)
for i in range(4):
    heart(A["crawl"] + 0.1 + 1.0 * i, 0.9 + 0.1 * i)
t = when("boot", T["boot"])
play({"low": "ooxxxXXX"}, t - 0.75, t - 0.02, 0.4, 0.5, 0.094)
whoosh(t - 0.26, 0.28, 0.22, 200, 1100)
put(grunt(100, 0.26), t - 0.05, 0.22, 0.1, 0.3)
thud(t, 0.95)
hit("big", t, 1.0, 1.6)
put(grunt(146, 0.4), t + 0.03, 0.26, -0.2, 0.4)
t = when("boot", T["boot"] + 0.46)
thud(t, 0.55, 41, 450)
crumple(t, 0.2, 0.7)
# --- VII. his morning again
breathe(A["take"] + 0.2, 0.08, True, 0.8)
t = when("take", T["take"] + 0.15)
put(band(noise(int(0.5 * SR)), 300, 2400) * swell(int(0.5 * SR), 0.5, 0.3) * 0.3, t, 0.12, 0.1, 0.3)  # out of the earth
put(iron(2.4, 560, 0.25), t + 0.42, 0.1, 0.1, 0.9)
a = A["take"] + 1.6
drone(a, LONG - 0.2, 36.7, 36.7, 0.13, 2.0, 2.2)
for f, d, g, p in ((73.4, 0, 0.2, -0.3), (110, 0.4, 0.13, 0.3), (146.8, 1.5, 0.09, -0.1), (174.6, 2.6, 0.055, 0.4)):
    hum(a + d, LONG - a - d - 0.1, f, g, p)
hit("big", A["end"] + 0.02, 0.75, 1.6)
hit("big", A["end"] + 2.5, 0.5, 1.6)
for i in range(3):
    step(A["end"] + 1.0 + 0.6 * i, 0.05)

# ------------------------------------------------------------------ the wood gives it back
n = int(2.2 * SR)
tail = noise(2 * n).reshape(n, 2) * np.exp(-np.arange(n) / SR * 3.1)[:, None]
for c in (0, 1):
    tail[:, c] = band(tail[:, c], 160, 2800)
tail[: int(0.02 * SR)] = 0
tail /= np.sqrt((tail**2).sum(0))
M = 1 << int(np.ceil(np.log2(N + n)))
rev = np.stack([np.fft.irfft(np.fft.rfft(wet[:, c], M) * np.fft.rfft(tail[:, c], M), M)[:N] for c in (0, 1)], 1)
mix = dry + 0.45 * rev
mix *= (np.clip(U / 0.8, 0, 1) * np.clip((LONG - 0.1 - U) / 2.2, 0, 1))[:, None]
mix = np.tanh(mix / np.percentile(np.abs(mix), 99.8) * 0.8) * 0.82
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
