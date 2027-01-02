"""What The Cup sounds like. python3 hinterland/film/cup_sound.py out.wav [folder]   (numpy, ffmpeg and node)
What it is made of and how it knows when: fight_sound.py. Snow swallows most of it, so it is a quiet film: one low string that he never answers, breath,
steps, and iron only where iron meets."""
from fight_sound import *

# ------------------------------------------------------------------ snow falls, a fire and some people behind the window
x = rec("wind")
near = level((0, 0.7), (A["sip"], 0.45), (A["cup"], 0.3), (A["rise"], 0.5), (A["axe"], 0.8), (A["mistake"], 0.35), (A["three"], 0.8), (A["eases"], 0.3), (A["leader"], 0.6), (A["bind"], 0.4), (A["knows"], 0.3), (A["wipes"], 0.6), (A["comes"], 0.6), (A["wine"], 0.35), (A["end"], 0.6), (LONG, 1.0))
put(loop(x if x is not None else unit(band(noise(12 * SR), 90, 600))) * near, 0, 0.4, -0.2, 0.3)
x = rec("fire")
if x is not None:
    put(loop(x) * level((0, 0.2), (A["sip"], 1), (A["six"], 0.8), (A["cup"], 1), (A["axe"], 0.6), (A["parry"], 0.2), (A["wipes"], 0.1), (A["takes"], 0.9), (A["comes"], 0.6), (A["beats"], 0.3), (A["sits"], 0.9), (A["end"], 0.7), (LONG, 0.1)), 0, 0.26, 0.3, 0.3)


def snow(t, g, pan=0.0, quick=False):
    """a boot in fresh snow: it gives, then it creaks"""
    n = int((0.16 if quick else 0.27) * SR)
    v = np.linspace(0, 1, n)
    grains = np.abs(band(noise(n), 20, 160))
    a = unit(band(noise(n), 700, 3800) * (0.35 + unit(grains))) * np.exp(-((v - 0.3) ** 2) / 0.05)
    b = unit(band(noise(n), 260, 900)) * np.exp(-((v - 0.2) ** 2) / 0.03)
    put(0.6 * a + 0.8 * b, t, g * rng.uniform(0.8, 1.1), pan, 0.12)
    put(drum(62, 0.05, 0.6, 0.3, 500), t + 0.02, g * 0.6, pan, 0.1)


def cut(t, g, f=640):  # cloth and what is under it
    put(unit(band(noise(int(0.11 * SR)), 700, 3600)) * swell(int(0.11 * SR), 0.1, 0.8), t - 0.02, 0.45 * g, 0, 0.3)
    thud(t, 0.8 * g, 54, 900)
    put(iron(0.7, f, 0.4, 0.2), t, 0.09 * g, 0.05, 0.5)
    hit("big", t, 0.8 * g, 1.0)


def clash(t, g, f, long=1.8, scrape=0.1):
    put(iron(long, f, 0.75, scrape), t, 0.34 * g, 0.03, 0.7)
    put(iron(long * 0.7, f * 1.31, 0.6), t + 0.004, 0.18 * g, -0.1, 0.7)
    hit("low", t, 0.4 * g, 0.7)


def down(t, g, f=44):  # somebody falls in the snow
    thud(t, g, f, 420)
    crumple(t, 0.3 * g, 0.55, 1700)
    snow(t + 0.05, 0.35 * g)


def drops(t, g):  # a sword in the snow
    put(iron(0.5, 900, 0.3), t, 0.09 * g, 0.2, 0.3)
    snow(t, 0.25 * g, 0.2)


def parts(t, g, f=880):  # it goes through the bone as well: one dry crack in the middle of the cut, and what runs out of it
    put(drum(f, 0.018, 0.25, 1.6, 4200), t + 0.008, 0.34 * g, 0.05, 0.25)
    put(drum(f * 0.43, 0.03, 0.3, 0.9, 2200), t + 0.02, 0.3 * g, 0.05, 0.3)
    n = int(0.5 * SR)
    wet = np.abs(band(noise(n), 14, 60))
    put(unit(band(noise(n), 500, 2300) * unit(wet)) * swell(n, 0.05, 0.85), t + 0.03, 0.12 * g, 0.05, 0.25)


def lands(t, g, f=70, pan=0.0, wood=False):  # an arm, a leg or a head comes down
    thud(t, 0.5 * g, f, 700)
    if wood:
        put(drum(f * 2.3, 0.05, 0.3, 0.8, 1500), t, 0.5 * g, pan, 0.35)
    else:
        snow(t, 0.4 * g, pan)


calm = {"yard": 0.35, "leader": 1.1, "wipes": 0.7, "stands": 1.1, "takes": 0.9, "end": 0.3, "sits": 0.9}
for k, t, v in falls("he"):
    snow(t, 0.27 * calm.get(k, 0.8), 0.0)
for who, pan in (("one", 0.25), ("two", -0.2), ("three", -0.35), ("four", 0.35), ("five", -0.3), ("six", 0.2), ("seven", 0.1)):
    for k, t, v in falls(who):
        snow(t, (0.05 if k in ("yard", "comes") else 0.12) * min(1.6, 0.6 + v), pan, True)
for k, t in (("rise", T["rise"] + 0.95), ("sits", T["sits"] + 0.05)):  # cloth, when he gets up and when he sits down
    crumple(when(k, t) - 0.35, 0.12, 0.5, 2200)

# ================================================================== I. he has company
drone(0.4, A["cup"] + 0.3, 36.7, 36.7, 0.11, 3.5, 1.2)
hum(1.6, 3.2, 73.4, 0.07, -0.2)
t = when("sip", 1.2)
put(unit(band(noise(int(0.3 * SR)), 1200, 3200)) * swell(int(0.3 * SR), 0.6, 0.3), t, 0.05, 0, 0.1)
breathe(when("sip", 1.9), 0.09, True, 0.8)
x = voice(0.75, lambda u: 104 * (1.05 - 0.2 * u + 0.05 * np.sin(18 * u)), lambda u: [(np.interp(u, [0, 0.3, 0.55, 1], [420, 640, 380, 560]), 110, 1), (np.interp(u, [0, 0.4, 0.7, 1], [1500, 1100, 1700, 1000]), 160, 0.5), (2500, 300, 0.12)], 0.2, 0.15, 1.4, 4200)
put(x * swell(len(x), 0.1, 0.4) * (0.55 + 0.45 * np.abs(np.sin(np.linspace(0, 9.4, len(x))))), when("six", 2.65), 0.1, 0.1, 1.0)
t = when("cup", T["down"])  # copper on wood
put(drum(310, 0.035, 0.12, 0.8, 2600), t, 0.4, 0.1, 0.5)
put(iron(0.5, 1180, 0.2), t, 0.05, 0.1, 0.5)
thud(t, 0.25, 70, 600)
drone(t + 0.35, when("axe", T["one"]) - 0.02, 36.7, 43.7, 0.15, 2.0, 0.05)
put(iron(1.3, 740, 0.35, 0.5), when("rise", 4.0), 0.07, -0.1, 0.8)
# --- II. the first
t = when("axe", T["one"])
play({"low": "x..x..x.x.x.xxxx"}, A["axe"] + 0.2, t - 0.1, 0.45, 0.5)
put(shout(0.95, 128, 1.0, 0.6), t - 1.0, 0.22, 0.2, 0.7)
whoosh(t - 0.26, 0.28, 0.3, 140, 900, 0.2)
put(drum(150, 0.07, 0.3, 1.4, 2200), t, 0.7, 0.1, 0.7)
put(iron(0.5, 420, 0.3), t, 0.09, 0.1, 0.5)
hit("big", t, 0.9, 1.4)
put(grunt(98, 0.3), when("neck", T["one"] + 0.36), 0.2, 0.2, 0.4)
put(unit(band(noise(int(0.35 * SR)), 300, 900)) * swell(int(0.35 * SR), 0.5, 0.4), when("neck", T["one"] + 0.3), 0.06, 0.1, 0.4)  # wood that holds on to it
t = when("neck", T["cut"])
whoosh(t - 0.26, 0.32, 0.36, 260, 1600, -0.1)
cut(t, 1.0, 590)
parts(t, 1.0, 760)
for u, g in ((0.34, 0.9), (0.5, 0.45)):
    lands(when("neck", T["cut"] + u), g, 74, -0.2, True)
t = when("neck", T["cut"] + 0.5)
for i in range(5):  # it rolls a little further
    put(drum(150 - 8 * i, 0.03, 0.2, 0.5, 900), t + 0.09 * i + 0.012 * i * i, 0.16 * (1 - 0.17 * i), -0.25, 0.3)
down(when("neck", T["cut"] + 0.58), 0.6, 60)
# --- the second and the third
play({"big": "X.......X.......", "low": "..x...x...x.x.x."}, A["parry"], when("spear", T["spear"]) - 0.08, 0.5, 0.45)
t = when("parry", T["parry"])
put(shout(0.7, 162, 0.9, 0.6), t - 0.75, 0.18, -0.2, 0.7)
clash(t, 0.9, 760)
crumple(when("spear", T["parry"] + 0.3), 0.2, 0.4, 2400)
t = when("spear", T["spear"])
put(shout(0.6, 140, 0.8, 0.6), t - 0.62, 0.17, 0.3, 0.7)
thud(t, 0.9, 58, 1000)
cut(t, 0.6, 500)
hit("big", t, 0.8, 1.6)
put(voice(0.55, lambda u: 190 - 60 * u, lambda u: [(640, 130, 1), (1150, 170, 0.6), (2600, 300, 0.2)], 0.7, 0.5, 1.8) * swell(int(0.55 * SR), 0.05, 0.7), t + 0.03, 0.22, -0.1, 0.8)
drops(when("spear", T["spear"] + 0.16) + 0.4, 0.9)
for i in range(3):
    breathe(A["mistake"] + 0.05 + 0.42 * i, 0.13, i % 2 == 0, 0.34, 0.1)
heart(A["mistake"] + 0.2, 0.9)
heart(A["mistake"] + 0.85, 1.0)
t = when("three", T["three"])
whoosh(t - 0.34, 0.42, 0.42, 200, 1500, -0.3, 0.3)
cut(t, 1.05, 660)
parts(t, 0.9, 1050)
put(grunt(150, 0.4), t + 0.03, 0.2, 0.2, 0.7)
down(when("three", T["three"] + 0.76), 0.75)
# --- the one with two knives
play({"low": "xx.xx.xxxx.xx.xx"}, A["knives"] + 0.1, when("leg", T["leg"]) - 0.05, 0.35, 0.5, 0.11)
for q, p in ((T["first"], 0.4), (T["second"], -0.3)):
    t = when("knives", q)
    whoosh(t - 0.12, 0.17, 0.26, 600, 3200, p, -p)
    put(grunt(178, 0.18), t - 0.05, 0.15, 0.3, 0.4)
t = when("leg", T["leg"])
whoosh(t - 0.24, 0.32, 0.4, 180, 1200, 0.3, -0.3)
cut(t, 0.9, 700)
parts(t, 0.9, 640)
for u, g in ((0.41, 0.8), (0.59, 0.35)):
    lands(when("leg", T["leg"] + u), g, 66, -0.3)
put(shout(0.5, 196, 0.8, 0.1), t + 0.03, 0.2, 0.1, 0.8)
snow(when("leg", T["leg"] + 0.42), 0.4)
t = when("behind", T["four"])
breathe(t - 0.75, 0.12, False, 0.5, -0.2)
thud(t, 0.8, 60, 1000)
cut(t, 0.7, 540)
put(grunt(140, 0.35), t + 0.04, 0.17, -0.1, 0.7)
down(when("behind", T["four"] + 0.8) + 0.25, 0.35)
# --- III. the one who did not want to come
for i in range(4):
    breathe(A["clash"] - 0.1 + 0.42 * i, 0.15, i % 2 == 0, 0.32, -0.3)
for i, k in enumerate(("c1", "c2", "c3")):
    clash(when("clash", T[k]), 0.8 + 0.12 * i, (820, 690, 900)[i], 1.5)
    put(grunt(170 + 12 * i, 0.2), when("clash", T[k]) - 0.08, 0.13, -0.3, 0.5)
put(drum(120, 0.05, 0.4, 1.0, 1200), when("clash", T["c3"] + 0.3), 0.35, -0.4, 0.5)  # the well is behind him
t = when("thrust", T["five"])
breathe(t - 0.75, 0.16, False, 0.6, -0.3)
cut(t, 0.85, 610)
put(voice(0.5, lambda u: 215 - 70 * u, lambda u: [(560, 120, 1), (1250, 170, 0.5), (2700, 300, 0.15)], 0.8, 0.3, 1.4) * swell(int(0.5 * SR), 0.05, 0.75), t + 0.03, 0.17, -0.2, 0.8)
drone(t + 0.4, A["leader"] + 1.2, 36.7, 34.6, 0.1, 1.6, 1.4)
for i, (u, g) in enumerate(((0.1, 0.17), (0.85, 0.13), (1.7, 0.09), (2.5, 0.05))):
    breathe(A["eases"] + u, g, True, 0.55 + 0.1 * i, -0.2)
hum(A["eases"] + 0.5, 3.2, 87.3, 0.06, 0.2)
crumple(when("eases", T["eased"]) - 0.3, 0.16, 0.6, 1800)
# --- IV. the one who sent them
play({"big": "X.......X.......", "low": "....x.......x.x."}, A["leader"] + 0.2, A["duel"] - 0.05, 0.4, 0.4)
play({"big": "X...X...X...X...", "low": "..x.x.x...x.x.xx"}, A["duel"], when("bind", T["k3"]) - 0.05, 0.55, 0.45)
clash(when("duel", T["k1"]), 1.15, 640, 2.2)
clash(when("duel", T["k2"]), 1.05, 780, 1.8)
put(grunt(88, 0.28), when("duel", T["k1"]) - 0.1, 0.18, 0.2, 0.5)
put(grunt(94, 0.26), when("duel", T["k2"]) - 0.1, 0.17, 0.2, 0.5)
t = when("bind", T["k3"])
clash(t, 1.1, 560, 2.4, 0.5)
n = int(1.2 * SR)
put(unit(band(noise(n), 1500, 4200) * (0.5 + 0.5 * np.sin(2 * np.pi * 23 * np.arange(n) / SR) ** 2)) * swell(n, 0.3, 0.5), t + 0.25, 0.05, 0, 0.6)  # two edges that slide
drone(t, when("pommel", T["pommel"]) - 0.02, 41.2, 49.0, 0.15, 0.7, 0.04)
put(grunt(80, 0.7), t + 0.35, 0.15, 0.2, 0.5)
t = when("pommel", T["pommel"])
put(drum(190, 0.05, 0.2, 1.3, 2400), t, 0.6, 0.05, 0.6)
thud(t, 0.7, 70, 1300)
put(grunt(112, 0.3), t + 0.02, 0.2, 0.2, 0.6)
t = when("pommel", T["slash"])
whoosh(t - 0.3, 0.5, 0.5, 170, 1300, -0.4, 0.4)
cut(t, 1.15, 620)
parts(t, 1.0, 980)
lands(when("knows", T["slash"] + 0.56), 0.6, 82, -0.3)
hit("big", t, 1.0, 2.4)
# he stands there, and it is still: only his heart, and it stops
for i, u in enumerate((0.5, 1.35, 2.35)):
    heart(A["knows"] + u, 1.0 - 0.22 * i)
hum(A["knows"] + 0.3, 3.8, 73.4, 0.1, -0.2)
drops(when("knows", T["drops"]) + 0.42, 1.4)
breathe(A["knows"] + 1.2, 0.12, False, 0.8, 0.1)
breathe(when("knows", T["kneels"]) + 0.1, 0.14, True, 1.0, 0.1)
snow(when("knows", T["kneels"]), 0.5)
thud(when("knows", T["kneels"]), 0.4, 50, 500)
down(when("six-falls", T["six"]), 0.95, 40)
hit("big", when("six-falls", T["six"]), 0.7, 2.0)
# --- V. then it is quiet
n = int(0.9 * SR)
put(unit(band(noise(n), 1600, 5200)) * swell(n, 0.4, 0.4), when("wipes", T["six"] + 0.85), 0.15, 0, 0.4)
put(iron(1.8, 1240, 0.3, 0.3), when("wipes", T["six"] + 1.4), 0.05, 0.1, 0.9)
t = when("stands", T["stands"])
snow(t - 0.02, 0.35)
put(iron(1.6, 480, 0.35), t, 0.12, 0.1, 0.8)
put(drum(300, 0.03, 0.1, 0.5, 2400), when("takes", T["cup"] + 0.06), 0.12, 0, 0.4)
# --- and one more
t = when("comes", 33.1)
put(shout(1.0, 232, 1.0, 0.4), t, 0.15, 0.1, 1.5)
drone(A["comes"] + 0.4, when("catch", T["catch"]) - 0.02, 36.7, 46.2, 0.12, 1.8, 0.03)
t = when("catch", T["catch"])
play({"low": "x.x.xxx.x.xxxxxx"}, A["catch"], t - 0.08, 0.4, 0.5, 0.11)
put(shout(0.8, 224, 1.0, 0.6), t - 0.85, 0.2, 0.2, 0.7)
thud(t, 0.55, 88, 1800)
hit("big", t, 0.5, 0.9)
put(grunt(205, 0.3), when("catch", T["catch"] + 0.36), 0.18, 0.2, 0.5)
drops(when("catch", T["catch"] + 0.34) + 0.42, 1.0)
for shot, q, g, f in (("beats", "belly", 0.9, 54), ("beats", "face", 0.8, 92), ("kick", "kick", 1.0, 50)):
    t = when(shot, T[q])
    whoosh(t - 0.18, 0.2, 0.22, 200, 1100)
    thud(t, g, f, 1300)
    crumple(t, 0.2, 0.2, 2800)
    hit("big", t, 0.6 * g, 0.9)
    put(grunt(196 if q != "face" else 230, 0.32), t + 0.03, 0.22, 0.15, 0.5)
snow(when("beats", T["hands"]) - 0.03, 0.4)
for i in range(3):
    breathe(A["kick"] + 0.05 + 0.4 * i, 0.15, i % 2 == 0, 0.34, 0.1)
down(when("kick", T["kick"] + 0.6), 0.7, 50)
t = when("pours", T["boot"])
thud(t, 0.6, 52, 800)
put(grunt(180, 0.4), t + 0.02, 0.18, 0.1, 0.5)
for i in range(4):
    breathe(t + 0.45 + 0.44 * i, 0.12, i % 2 == 0, 0.34, 0.15)
a, b = when("pours", T["pours"] + 0.36), when("wine", T["pours"] + 1.55)  # what was left, on a face
n = int((b - a) * SR)
v = np.arange(n) / SR
x = np.zeros(n)
for q in np.arange(0.12, b - a - 0.1, 0.034):
    k = int(0.05 * SR)
    f = rng.uniform(500, 1500)
    i = int((q + rng.uniform(0, 0.02)) * SR)
    w = np.arange(k) / SR
    x[i : i + k] += (np.sin(2 * np.pi * f * w * (1 + 5 * w)) * np.exp(-w * 90) * rng.uniform(0.3, 1))[: n - i]
put(unit(x + 0.25 * band(noise(n), 900, 3800) * swell(n, 0.2, 0.2) * 0.4), a, 0.13, 0.1, 0.3)
put(voice(0.7, lambda u: 210 + 18 * np.sin(14 * u), lambda u: [(480, 120, 1), (1200, 200, 0.4), (2600, 300, 0.1)], 0.9, 0.7, 1.6) * swell(int(0.7 * SR), 0.2, 0.5), A["wine"] + 0.5, 0.11, 0.1, 0.5)
# --- VI. he sits down again
t = when("sits", T["sits"] + 0.1)
thud(t, 0.3, 74, 600)
put(unit(band(noise(int(0.3 * SR)), 250, 800)) * swell(int(0.3 * SR), 0.4, 0.5), t, 0.07, 0, 0.4)
breathe(t + 0.5, 0.12, True, 1.1)
t = A["end"]
drone(t - 1.2, LONG - 0.2, 36.7, 36.7, 0.1, 2.6, 2.2)
for f, d, g, p in ((73.4, 0.3, 0.13, -0.3), (87.3, 1.3, 0.08, 0.3), (110, 2.2, 0.065, -0.1)):
    hum(t + d, LONG - t - d - 0.1, f, g, p)
finish(1.6, 4.2, 180, 2200, 0.4, 2.2)
