"""What The Man in Plate sounds like. python3 hinterland/film/plate_sound.py out.wav [folder]   (numpy, ffmpeg and node)
What it is made of and how it knows when: fight_sound.py. His steps are the ones that are seen: they are the drum of it."""
from fight_sound import *

# ------------------------------------------------------------------ a storm before the arch, fire on the walls
near = level((0, 0.55), (A["gate"], 0.6), (A["gate"] + 0.2, 1), (A["aim"], 1), (A["aim"] + 0.2, 0.4), (A["glance"], 1), (A["swing"], 0.9), (A["sword"], 0.6), (A["held"], 0.3), (A["slam"], 0.5), (A["fourth"], 0.4), (A["turns"], 0.25), (A["door"], 0.3), (A["falls"], 0.2), (A["end"], 0.45), (LONG, 1.0))
for name, lo, hi, g, p in (("rain", 500, 5000, 0.07, 0.15), ("wind", 90, 500, 0.075, -0.2)):
    x = rec(name)
    put(loop(x if x is not None else unit(band(noise(12 * SR), lo, hi))) * near, 0, g, p, 0.35)
x = rec("fire")
if x is not None:
    put(loop(x) * (1.15 - near), 0, 0.055, -0.3, 0.4)


def thunder(t, g, long=4.5):
    n = int(long * SR)
    v = np.arange(n) / SR
    roll = np.interp(v, np.linspace(0, long, 26), rng.uniform(0.25, 1, 26))
    x = unit(band(noise(n), 28, 170)) + 0.35 * unit(band(noise(n), 150, 700)) * np.exp(-v * 2.2)
    put(unit(x) * roll * (1 - np.exp(-v * 9)) * np.exp(-v * 0.85), t, g, 0.1, 0.5)


thunder(A["wait"] + 2.1, 0.32)
thunder(A["gate"] + 1.5, 0.24)
thunder(A["end"] + 3.0, 0.32)


# ------------------------------------------------------------------ steel
def plates(t, g, n=5, pan=0.0):
    """a suit of steel that moves: small pieces, each with its own dull note"""
    for i in range(n):
        k = int(0.16 * SR)
        v = np.arange(k) / SR
        f = rng.uniform(900, 2600)
        x = sum(np.sin(2 * np.pi * f * m * v + rng.uniform(0, 6)) * np.exp(-v * d) for m, d in ((1, 45), (1.47, 60), (2.31, 80))) + 0.9 * band(noise(k), 1200, 5000) * np.exp(-v * 110)
        put(unit(x), t + rng.uniform(0, 0.1), g * rng.uniform(0.3, 1) / (1 + 0.3 * i), pan + rng.uniform(-0.15, 0.15), 0.5)


def tread(t, g, pan=0.0):  # a hundred kilos on stone
    put(drum(58, 0.09, 0.8, 1.1, 1100), t, 0.6 * g, pan, 0.55)
    x = rec(f"earth{rng.integers(5)}")
    if x is not None:
        put(x, t, 0.22 * g, pan, 0.4)
    plates(t + 0.015, 0.16 * g, 4, pan)


def ring(t, f, g, long=2.2, bright=0.6, scrape=0.0, body=0.6):
    """iron on plate: the blade rings, and the hollow suit under it knocks"""
    put(iron(long, f, bright, scrape), t, g, 0.05, 0.9)
    put(drum(170, 0.06, 0.25, 0.9, 2200), t, g * body, 0, 0.6)


def helmet(t, g, out=True, long=0.9):  # breath behind iron
    n = int(long * SR)
    x = unit(band(noise(n), 260 if out else 520, 700 if out else 1250))
    d = int(0.0021 * SR)
    for _ in range(3):
        x[d:] += 0.45 * x[:-d]
    put(unit(x) * swell(n, 0.4, 0.5), t, g, 0, 0.2)


def body(t, g, f=43):  # somebody falls on stone
    thud(t, g, f, 650)
    crumple(t, 0.25 * g, 0.5)
    put(drum(120, 0.04, 0.4, 1.0, 1500), t + 0.09, 0.2 * g, 0.1, 0.4)


def blade(t, g):  # a sword falls on flagstones
    for i, d in enumerate((0, 0.16, 0.27, 0.34)):
        put(iron(0.8, 1050 * rng.uniform(0.9, 1.1), 0.5), t + d, g * 0.6**i, 0.2, 0.7)


loud = {"wait": 0.5, "gate": 1.6, "aim": 0.4, "on": 1.2, "turns": 0.8, "last": 1.3, "nothing": 1.2, "door": 0.7, "sees": 1.2}
for k, t, v in falls("hero"):
    tread(t, loud.get(k, 0.85) * min(1.15, 0.65 + 0.35 * v))
for who, pan in (("one", 0.3), ("two", -0.3), ("three", 0.2), ("four", 0.2), ("five", -0.3), ("six", 0.1)):
    for k, t, v in falls(who):
        x = rec(f"earth{rng.integers(5)}")
        if x is not None:
            put(x, t, 0.09 * min(1.5, 0.5 + v), pan, 0.4)

# ================================================================== I. they hear him
drone(0.5, when("aim", T["bolt"]), 36.7, 36.7, 0.13, 3.5, 0.3)
for i, t in enumerate((0.5, 1.3, 2.2, 2.9)):
    breathe(t, 0.07, i % 2 == 0, 0.6, (-1) ** i * 0.5)
for t in (0.7, 1.95, 3.2):
    heart(t, 0.9)
helmet(A["gate"] + 0.9, 0.09, True, 1.2)
breathe(A["aim"] + 0.2, 0.11, False, 0.6)
heart(A["aim"] + 0.35, 1.1)
heart(A["aim"] + 1.05, 1.2)
# --- a bolt
t = when("glance", T["hit1"])
string(A["glance"] - 0.06, 0.4, 0.4)
put(drum(140, 0.05, 0.3, 1.2, 2600), A["glance"] - 0.06, 0.25, 0.4, 0.8)
whoosh(A["glance"], t - A["glance"] + 0.1, 0.22, 300, 1500, 0.6, 0.0)
ring(t, 880, 0.34, 2.8, 0.6, 0.12)
hit("big", t, 0.8, 1.2)
for i in range(4):
    whoosh(t + 0.4 + 0.24 * i, 0.2, 0.12 * 0.8**i, 350, 1500, -0.15 * i)
helmet(A["on"] + 0.15, 0.13, True, 1.0)
M = {"big": "X.......X.......", "low": "......x.......xx"}
play(M, A["on"] + 0.1, A["swing"] - 0.05, 0.55, 0.25)
# --- II. the first
t = when("swing", T["one"])
put(shout(1.0, 150, 1.0, 0.5), t - 1.0, 0.2, 0.2, 0.8)
play({"low": "x.x.x.xxx.xxxxxx"}, A["swing"], t - 0.1, 0.4, 0.5)
whoosh(t - 0.42, 0.62, 0.5, 130, 900, -0.4, 0.5)
put(iron(0.9, 640, 0.5, 0.15), t, 0.12, 0, 0.6)
thud(t, 0.95, 50, 900)
crumple(t, 0.3, 0.3, 2600)
hit("big", t, 1.0, 1.4)
put(shout(0.7, 176, 0.8, 0.15), t + 0.04, 0.22, 0.3, 0.8)
t = when("wall", T["one"] + 0.58)
body(t, 0.7, 52)
blade(t + 0.3, 0.09)
crumple(t + 0.35, 0.12, 0.8, 1800)
put(grunt(120, 0.5), t + 0.02, 0.16, -0.3, 0.6)
# --- the spear, and back again
t = when("spear", T["spear"])
play(M, A["spear"], t - 0.05, 0.6, 0.3)
put(shout(0.85, 138, 0.9, 0.6), t - 0.9, 0.2, -0.3, 0.8)
ring(t, 520, 0.3, 1.8, 0.7, 0.4)
hit("big", t, 0.6, 1.0)
t = when("back", T["two"])
whoosh(t - 0.4, 0.58, 0.5, 130, 950, 0.5, -0.5)
put(grunt(84, 0.3), t - 0.2, 0.16, 0, 0.5)
thud(t, 0.95, 50, 900)
put(iron(1.1, 700, 0.5), t, 0.14, 0, 0.8)
hit("big", t, 1.0, 1.4)
put(shout(0.4, 160, 0.7, 0.1), t + 0.02, 0.18, -0.3, 0.8)
body(when("back", T["two"] + 0.55), 0.7)
# --- III. as well as anybody can
t = when("sword", T["sword"])
play({"big": "X.....X.X.......", "low": "..x.x..x..x.x.xx"}, A["sword"], t - 0.05, 0.6, 0.35)
put(shout(0.95, 158, 1.0, 0.6), t - 1.0, 0.24, 0.2, 0.8)
whoosh(t - 0.22, 0.25, 0.22, 300, 1700)
ring(t, 610, 0.4, 3.0, 0.7)
hit("big", t, 0.6, 1.3)
t = when("throat", T["grab"])
plates(t - 0.1, 0.25, 6)
thud(t, 0.5, 74, 1300)
put(grunt(170, 0.22), t + 0.02, 0.2, 0.2, 0.5)
blade(when("throat", T["grab"] + 0.35), 0.1)
helmet(t + 0.55, 0.14, True, 1.0)
drone(A["throat"] + 0.4, when("slam", T["floor"]) - 0.02, 36.7, 46.2, 0.2, 1.6, 0.03)
for i in range(3):  # he gets no air
    x = voice(0.4, lambda u: 190 + 30 * np.sin(9 * u), lambda u: [(620, 120, 1), (1350, 200, 0.6), (2700, 300, 0.2)], 0.9, 0.8, 2.0)
    put(x * swell(len(x), 0.2, 0.5), A["held"] + 0.1 + 0.52 * i, 0.09, 0.2, 0.5)
for i in range(3):
    heart(A["held"] + 0.05 + 0.62 * i, 1.0 + 0.1 * i)
t = when("slam", T["floor"])
put(grunt(80, 0.45), t - 0.5, 0.26, 0, 0.6)
whoosh(t - 0.42, 0.45, 0.32, 120, 700)
thud(t, 1.1, 38, 700)
hit("big", t, 1.15, 2.0)
plates(t, 0.4, 9)
crumple(t + 0.03, 0.3, 0.6)
# --- over him, and on
t = when("boot", T["chest"])
helmet(A["boot"] + 0.1, 0.13, False, 0.8)
thud(t, 0.8, 48, 800)
plates(t, 0.3, 5)
crumple(t + 0.02, 0.25, 0.25, 3200)
put(grunt(140, 0.4), t + 0.02, 0.22, 0.2, 0.6)
hit("big", t, 0.7, 1.4)
play(M, t + 0.5, A["helm"] - 0.05, 0.45, 0.4)
for i in range(3):
    breathe(A["fourth"] + 0.1 + 0.5 * i, 0.12, i % 2 == 0, 0.4, 0.1)
t = when("helm", T["helm"])
put(shout(0.7, 118, 1.0, 0.6), t - 0.72, 0.22, 0.1, 0.8)
whoosh(t - 0.2, 0.22, 0.2, 300, 1600)
ring(t, 455, 0.46, 3.4, 0.6)
hit("big", t, 0.55, 1.2)
t = when("butt", T["butt"])
plates(t - 0.35, 0.2, 5)
put(grunt(86, 0.26), t - 0.16, 0.2, 0, 0.5)
ring(t, 340, 0.22, 1.2, 0.3, 0, 1.6)
thud(t, 0.95, 62, 1300)
hit("big", t, 0.95, 1.5)
put(grunt(132, 0.35), t + 0.03, 0.22, 0.2, 0.6)
blade(t + 0.7, 0.08)
body(when("butt", T["flat"] - 0.14), 0.75)
# --- IV. from the side
t = when("mace", T["mace"])
put(shout(0.6, 146, 1.0, 0.6), t - 0.66, 0.2, -0.3, 0.8)
whoosh(t - 0.26, 0.28, 0.26, 200, 1200)
ring(t, 290, 0.5, 4.0, 0.4, 0, 0.9)
thud(t, 0.7, 66, 1500)
hit("big", t, 0.8, 1.8)
drone(A["turns"], when("high", T["three"]) - 0.1, 36.7, 41.2, 0.17, 0.8, 0.1)
helmet(A["turns"] + 0.25, 0.17, False, 0.9)
helmet(A["turns"] + 1.35, 0.2, True, 1.2)
plates(A["turns"] + 0.6, 0.14, 4)
for i in range(4):
    breathe(A["turns"] + 0.2 + 0.62 * i, 0.07, i % 2 == 0, 0.4, 0.5)
    heart(A["turns"] + 0.1 + 0.7 * i, 0.8 + 0.1 * i)
t = when("high", T["three"])
play({"low": "ooxxxXXX"}, t - 0.75, t - 0.08, 0.5, 0.5, 0.094)
put(grunt(78, 0.4), t - 0.34, 0.24, 0, 0.6)
whoosh(t - 0.36, 0.5, 0.55, 120, 900)
put(iron(1.6, 380, 0.5, 0.1), t, 0.18, 0, 0.9)
thud(t, 1.0, 46, 900)
hit("big", t, 1.05, 1.8)
body(when("high", T["three"] + 0.6), 0.8)
# --- V. one is left
for i in range(5):
    breathe(A["last"] + 0.05 + 0.4 * i, 0.12, i % 2 == 0, 0.32, 0.3)
drone(A["last"], A["falls"] + 1.25, 36.7, 43.7, 0.16, 2.5, 0.05)
t = when("last", T["bolt2"])
string(t, 0.42, 0.3)
put(drum(140, 0.05, 0.3, 1.2, 2600), t, 0.25, 0.3, 0.8)
t = when("nothing", T["hit2"])
ring(t, 830, 0.34, 2.4, 0.6, 0.08)
hit("big", t, 0.6, 1.2)
helmet(t + 0.7, 0.18, True, 1.0)
play({"big": "X.......X.......", "low": "x...x...x...x.x."}, A["door"], A["falls"] - 0.05, 0.4, 0.55)
for i, q in enumerate((0.35, 0.62, 0.85, 1.2, 1.42, 1.66, 1.9, 2.1)):  # fists on oak, and a bolt that will not move
    put(drum(105 + 8 * (i % 3), 0.07, 0.3, 1.3, 1500), A["door"] + q, 0.3 + 0.02 * i, -0.2, 0.7)
    if i % 2:
        put(iron(0.3, 330, 0.3), A["door"] + q + 0.04, 0.07, -0.2, 0.6)
put(shout(0.7, 190, 0.8, 0.3), A["door"] + 0.9, 0.12, -0.1, 0.9)
for i in range(5):
    breathe(A["sees"] + 0.05 + 0.42 * i, 0.12, i % 2 == 0, 0.32, -0.1)
helmet(A["sees"] + 1.2, 0.16, False, 0.9)
put(shout(0.9, 205, 0.9, 0.3), A["falls"] + 0.3, 0.17, 0, 1.0)
whoosh(A["falls"] + 0.8, 0.5, 0.5, 110, 800)
# --- VI. what is left of them
t = A["end"]
thud(t, 1.0, 40, 700)
hit("big", t, 1.1, 2.2)
helmet(t + 1.5, 0.08, True, 1.4)
drone(t + 0.8, LONG - 0.2, 36.7, 36.7, 0.11, 2.0, 2.0)
for f, d, g, p in ((73.4, 0.6, 0.14, -0.3), (87.3, 1.4, 0.09, 0.3), (110, 2.0, 0.07, -0.1)):
    hum(t + d, LONG - t - d - 0.1, f, g, p)
finish(3.4, 1.9, 130, 2400, 0.6, 2.0)
