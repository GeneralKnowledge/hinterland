"""The sound of The Traveler, made from nothing but arithmetic: python3 traveler-sound.py out.wav (needs numpy).

A plucked string, a low whistle and a soft drone, over wind, birds, steps, a market, a fire, an owl and a wolf.
Lengths and fades have to be the same as in traveler.js; STEPS are the moments the game puts a foot down, read off the game."""
import sys, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)
SHOTS = [("dawn", 6, 0), ("boots", 2.6, .8), ("path", 4.6, 0), ("face", 3, 0), ("deep", 5.5, 0), ("deer", 4, 0),
         ("crest", 7.5, .5), ("market", 5, 0), ("farm", 4.5, 0), ("supper", 4.5, .5), ("ridge", 8, .8), ("camp", 5.5, 1),
         ("embers", 4.5, 0), ("lapse", 9, .8), ("leave", 8, 1.2)]
STEPS = {"boots": [.08, .71, 1.38, 2], "path": [.29, .92, 1.54, 2.17, 2.83, 3.46, 4.08], "face": [.17, .92, 1.63, 2.38],
         "deep": [.46, 1.13, 1.79, 2.42, 3.04, 3.71, 4.33, 4.96],
         "crest": [.42, 1.04, 1.63, 2.25, 2.88, 3.46, 4.08, 4.71, 5.38, 6.04, 6.67, 7.29],
         "market": [.5, 1.13, 1.79, 2.38, 2.96, 3.5],
         "leave": [.46, 1.13, 1.83, 2.46, 3.08, 3.75, 4.38, 5.08, 5.71, 6.38, 7.04, 7.71]}
at, end, t = {}, {}, 0
for name, long, fade in SHOTS:
    long, fade = round(long * 24) / 24, round(fade * 24) / 24
    t -= (fade or 1 / 24) if t else 0
    at[name], end[name] = t, t + long
    t += long
LONG = t
N = int(LONG * SR)
T = np.arange(N) / SR


def band(x, lo, hi):
    """Only what lies between two pitches, with soft edges."""
    F = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(F / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / hi) ** 4), len(x))


def noise(n, lo, hi):
    x = band(rng.standard_normal(n), lo, hi)
    return x / np.std(x)


def level(*points):
    """A line through (second, loudness)."""
    return np.interp(T, [p[0] for p in points], [p[1] for p in points])


def during(a, b, rise=.5, fall=.5):
    return level((at[a] - rise / 2, 0), (at[a] + rise / 2, 1), (end[b] - fall / 2, 1), (end[b] + fall / 2, 0))


def put(bus, t, x, loud=1, pan=0):
    i = int(t * SR)
    if i >= N or i < 0:
        return
    x = x[:N - i] * loud
    bus[0, i:i + len(x)] += x * np.sqrt((1 - pan) / 2) * 1.41
    bus[1, i:i + len(x)] += x * np.sqrt((1 + pan) / 2) * 1.41


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def pluck(m, long=3.5, bright=.5):
    """A gut string: partials that die away the faster the higher they are."""
    n = int(long * SR)
    t = np.arange(n) / SR
    f = hz(m)
    x = np.zeros(n)
    for k in range(1, 15):
        if f * k > 9000:
            break
        x += np.sin(np.pi * k * .23) / k ** (1.7 - bright) * np.sin(2 * np.pi * f * k * np.sqrt(1 + 6e-5 * k * k) * t) \
            * np.exp(-t * (.75 + .5 * k * (f / 220) ** .5))
    x[:220] *= np.linspace(0, 1, 220)
    x += .04 * noise(n, 900, 4000) * np.exp(-t * 90)
    return x * np.minimum(1, (long - t) / .3)


def whistle(m, long, bend=0):
    n = int(long * SR)
    t = np.arange(n) / SR
    vib = .0045 * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - .35) / .6, 0, 1)
    f = hz(m) * (1 + vib - bend * np.exp(-t * 16))
    p = 2 * np.pi * np.cumsum(f) / SR
    env = np.minimum(1, t / .09) * np.minimum(1, (long - t) / .22)
    return (np.sin(p) + .2 * np.sin(2 * p) + .07 * np.sin(3 * p) + .035 * noise(n, 1200, 5000)) * env


dry, wet, nature = np.zeros((2, N)), np.zeros((2, N)), np.zeros((2, N))

# ---- the tune: D dorian, a slow three
BEAT = .46
CHORDS = {"Dm": [38, 50, 57, 62, 65, 69], "C": [36, 48, 55, 60, 64, 67], "F": [41, 53, 57, 60, 65, 69],
          "G": [43, 50, 55, 59, 62, 67], "Am": [45, 52, 57, 60, 64, 69], "Bb": [46, 53, 58, 62, 65, 70]}
SONG = ["Dm", "Dm", "C", "G", "Dm", "F", "C", "Am", "Bb", "F", "C", "Dm", "G", "Dm", "F", "C", "Am", "Bb", "C", "Dm", "Dm",
        "Dm", "Bb", "F", "C", "Dm", "G", "Dm", "Dm"]
bar, start = BEAT * 6, 1.6
quiet = lambda t: .5 if at["camp"] < t < at["lapse"] else 1
for b, c in enumerate(SONG):
    t0 = start + b * bar
    if t0 > at["leave"] + 5.2:
        break
    ch = CHORDS[c]
    thin = at["camp"] - .5 < t0 < at["lapse"] - .5
    for k, s in enumerate([0, 2, 3, 4, 5, 3]):
        if (thin and k in (1, 2, 4, 5)) or (b < 2 and k in (1, 4)):
            continue
        t = t0 + k * BEAT + rng.normal(0, .009)
        x = pluck(ch[s] + (0 if s else 0), bright=.45)
        put(dry, t, x, (.17 if k else .22) * quiet(t) * rng.uniform(.85, 1.1), -.15 + .08 * s)
        put(wet, t, x, .09 * quiet(t))
# the last chord
for k, m in enumerate([38, 50, 57, 62, 66, 69, 74]):
    x = pluck(m, 5)
    put(dry, at["leave"] + 5.6 + .07 * k, x, .17)
    put(wet, at["leave"] + 5.6 + .07 * k, x, .12)
# the whistle: at the ridge over the valley, above the city, and in the morning
def tune(t0, notes, loud):
    for m, beats in notes:
        if m:
            x = whistle(m, beats * BEAT * 1.02, .03)
            put(dry, t0, x, loud * .45, .2)
            put(wet, t0, x, loud)
        t0 += beats * BEAT


on_bar = lambda name, more=0: start + bar * (np.ceil((at[name] + more - start) / bar))
tune(on_bar("crest", -1), [(74, 3), (77, 2), (76, 1), (74, 2), (72, 1), (69, 4), (0, 1), (72, 1), (74, 4)], .075)
tune(on_bar("ridge", -.5), [(69, 1), (74, 3), (76, 1), (77, 3), (76, 1), (74, 1), (72, 2), (74, 5)], .075)
tune(on_bar("lapse", 1), [(62, 3), (65, 3), (67, 3), (69, 6)], .05)
tune(on_bar("leave", -.6), [(74, 3), (77, 2), (76, 1), (74, 2), (72, 1), (74, 5)], .07)
# a drone that swells where the country opens
swell = level((0, 0), (4, .5), (at["boots"], .22), (at["crest"], .25), (at["crest"] + 4, 1), (at["market"], .3),
              (at["ridge"], .35), (at["ridge"] + 4, 1), (at["camp"], .45), (at["embers"] + 1, .15), (at["lapse"], .3),
              (at["lapse"] + 6, 1.1), (at["leave"], .45), (at["leave"] + 5, .8), (LONG, 0))
for m, loud in [(38, .5), (45, .4), (50, .5), (57, .35), (62, .22), (69, .1)]:
    for side in (0, 1):
        x = np.zeros(N)
        for d in (-.05, .04):
            f = hz(m + d + .03 * side)
            for k in range(1, 6):
                x += np.sin(2 * np.pi * f * k * T + rng.uniform(0, 6.28)) / k ** 1.9
        x *= swell * loud * (.85 + .15 * np.sin(2 * np.pi * T / rng.uniform(5, 9)))
        dry[side] += .016 * x
        wet[side] += .02 * x

# ---- the country
gusts = np.interp(T, np.arange(0, LONG + 2, 1.7), rng.uniform(.35, 1, int((LONG + 2) / 1.7) + 1))
height = level((0, .9), (at["boots"], .35), (at["crest"], .4), (at["crest"] + 4, 1.1), (at["market"], .15), (at["ridge"], .3),
               (at["ridge"] + 1.5, 1.4), (at["camp"], .5), (at["lapse"], .4), (at["lapse"] + 7, .7), (at["leave"], .5), (LONG, .6))
for side in (0, 1):
    nature[side] += .022 * height * gusts * noise(N, 150, 650) + .006 * height * gusts * noise(N, 1500, 5000)


def chirp(kind):
    out = []
    f0 = rng.uniform(2600, 5200)
    for _ in range(rng.integers(2, 7)):
        n = int(rng.uniform(.05, .13) * SR)
        u = np.linspace(0, 1, n)
        f = f0 * (1 + rng.uniform(-.25, .25) * u + (.05 * np.sin(2 * np.pi * u * 4) if kind else 0))
        out += [np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u) ** 1.5, np.zeros(int(rng.uniform(.03, .1) * SR))]
    return np.concatenate(out)


for a, b, many in [("dawn", "dawn", 7), ("boots", "deep", 26), ("deer", "deer", 5), ("crest", "crest", 4), ("farm", "farm", 6),
                   ("supper", "supper", 2), ("leave", "leave", 11)]:
    for _ in range(many):
        c, t, far = chirp(rng.integers(0, 2)), rng.uniform(at[a], end[b] - .6), rng.uniform(.25, 1)
        put(nature, t, c, .022 * far, rng.uniform(-.9, .9))
        put(wet, t, c, .012)


def step(hard):
    n = int(.22 * SR)
    t = np.arange(n) / SR
    thud = noise(n, 60, 240) * np.exp(-t * 38)
    grit = noise(n, 900, 5200) * np.exp(-t * 26) * (.4 + rng.random(n)) * np.minimum(1, t / .012)
    return thud * .8 + grit * (.55 if not hard else .3)


LOUD = {"boots": .085, "path": .045, "face": .04, "deep": .036, "crest": .032, "market": .035, "leave": .03}
for name, l in STEPS.items():
    for k, s in enumerate(l):
        far = 1 - .75 * s / 8 if name in ("deep", "crest", "leave") else 1
        put(nature, at[name] + s, step(name == "market"), LOUD[name] * far * rng.uniform(.8, 1.15), .12 * (-1) ** k)

# the market: voices without words, and a smith
for side in (0, 1):
    m = np.zeros(N)
    for v in range(9):
        f = rng.uniform(280, 800)
        talk = np.interp(T, np.arange(0, LONG + 1, .13), np.maximum(0, rng.normal(.1, .6, int((LONG + 1) / .13) + 1)))
        m += noise(N, f * .8, f * 1.25) * talk
    nature[side] += .012 * m * during("market", "market", .1, .1)
for t in (.6, 1.25, 1.9, 3.1, 3.75, 4.4):
    n = int(.7 * SR)
    u = np.arange(n) / SR
    put(nature, at["market"] + t, sum(np.sin(2 * np.pi * f * u) * np.exp(-u * d) for f, d in [(1870, 9), (3130, 13), (4710, 18)]), .008, .5)

# the sickle
for t in (.7, 2.1, 3.5):
    n = int(.4 * SR)
    u = np.linspace(0, 1, n)
    put(nature, at["farm"] + t, noise(n, 1800, 7000) * np.sin(np.pi * u ** .6) ** 3, .03)

# fires
fire = np.maximum(during("supper", "supper") * .8, during("camp", "lapse", 1, 1) * level((0, 1), (at["embers"], 1), (at["embers"] + .1, 1.3),
                                                                                          (end["embers"], 1.3), (end["embers"] + .6, .6)))
crack = np.zeros(N)
for i in rng.integers(0, N - 3000, int(LONG * 13)):
    n = rng.integers(150, 1400)
    crack[i:i + n] += rng.standard_normal(n) * np.exp(-np.arange(n) / (n / 5)) * rng.random() ** 3
crack = band(crack, 700, 7000)
for side in (0, 1):
    nature[side] += fire * (.012 * noise(N, 90, 420) * gusts + .3 * np.roll(crack, side * 25))
# crickets
cricket = np.sin(2 * np.pi * 4350 * T) * np.clip(np.sin(2 * np.pi * 27 * T), 0, 1) * (np.sin(2 * np.pi * .9 * T) > .1)
night = during("camp", "lapse", 1.5, 1.2)
nature[0] += .0045 * band(cricket, 3500, 5500) * night
nature[1] += .003 * np.roll(cricket, 9000) * night


def owl():
    out = []
    for long, gap in [(.28, .3), (.12, .1), (.12, .1), (.62, 0)]:
        n = int(long * SR)
        u = np.linspace(0, 1, n)
        f = 375 * (1 + .05 * np.sin(np.pi * u))
        out += [np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u) ** .7, np.zeros(int(gap * SR))]
    return np.concatenate(out)


def howl(f0, long):
    n = int(long * SR)
    u = np.linspace(0, 1, n)
    f = f0 * np.interp(u, [0, .14, .3, .75, 1], [.62, .93, 1, .97, .7]) * (1 + .006 * np.sin(2 * np.pi * 4.6 * u * long))
    p = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(p) + .45 * np.sin(2 * p) + .16 * np.sin(3 * p) + .03 * noise(n, 400, 1500)) * np.sin(np.pi * u ** .8) ** .8


for t, l, p in [(at["camp"] + 2.6, .035, -.6), (at["lapse"] + 3.6, .028, .6)]:
    put(nature, t, owl(), l, p)
    put(wet, t, owl(), l * 1.3, p)
for t, f, long, l, p in [(at["embers"] + .8, 470, 3.2, .03, .55), (at["embers"] + 2.7, 560, 2.7, .02, -.2),
                         (at["lapse"] + 1.0, 420, 3.4, .015, .8)]:
    put(nature, t, howl(f, long), l * .5, p)
    put(wet, t, howl(f, long), l * 1.8, p)

# ---- a wide valley answers
n = int(3.2 * SR)
u = np.arange(n) / SR
size = 2 ** int(np.ceil(np.log2(N + n)))
room = np.zeros((2, N))
for side in (0, 1):
    ir = band(rng.standard_normal(n), 180, 4200) * np.exp(-u * 2.1) * np.minimum(1, u / .02)
    ir /= np.sqrt(np.sum(ir ** 2))
    room[side] = np.fft.irfft(np.fft.rfft(wet[side], size) * np.fft.rfft(ir, size), size)[:N]
mix = .8 * dry + .6 * room + 1.9 * nature
mix *= level((0, 0), (1.2, 1), (LONG - 2.4, 1), (LONG, 0))
mix = np.tanh(mix / np.max(np.abs(mix)) * 1.1) * .9
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix.T * 32767).astype("<i2").tobytes())
print(f"{LONG:.2f} s", {k: round(v, 2) for k, v in at.items()})
for name, x in [("music", dry), ("room", room), ("country", nature)]:
    print(name, *(f"{k}:{20 * np.log10(np.std(x[:, int(at[k] * SR):int(end[k] * SR)]) + 1e-9):.0f}" for k in at))
