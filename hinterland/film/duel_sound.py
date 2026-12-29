"""What Two Swords sounds like. python3 hinterland/film/duel_sound.py out.wav [folder]   (numpy, ffmpeg and node)
What it is made of and how it knows when: fight_sound.py."""
from fight_sound import *

# ------------------------------------------------------------------ the wood in the morning; it holds its breath when time slows down, and at the last blow
slow, back = A["dodge"] + 0.5, A["cross"]
quiet = level((0, 0), (1.5, 1), (A["charge"], 1), (slow, 0.35), (back - 0.6, 0.3), (back, 0.6), (A["hits"] + 0.4, 0.5), (A["run"], 0.5), (A["blow"] + 1, 0.9), (A["looks"], 1), (LONG, 1))
wind, leaves = rec("wind"), rec("leaves")
put(loop(wind if wind is not None else unit(band(noise(12 * SR), 100, 500))) * quiet, 0, 0.07, -0.2, 0.2)
put(loop(leaves if leaves is not None else unit(band(noise(12 * SR), 900, 4200))) * quiet, 0, 0.055, 0.25, 0.2)
for k, t, g, p in ((0, 0.7, 0.05, -0.7), (2, 2.6, 0.035, 0.6), (5, 4.4, 0.03, -0.3), (1, A["looks"] + 0.2, 0.03, 0.7), (3, A["take"] + 0.8, 0.035, -0.6), (6, A["end"] + 0.6, 0.05, 0.5), (0, A["end"] + 2.4, 0.045, -0.7)):
    x = rec(f"song{k}")
    if x is not None:
        put(x * swell(len(x), 0.05, 0.2), t, g, p, 1.2)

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

finish()
