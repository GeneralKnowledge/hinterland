"""Music and sounds of The Traveler, note by note from recordings of a guitar, a violin and a cello, and recorded sounds of what is seen.

  mkdir x && cd x && for p in tonejs-instrument-guitar-acoustic-wav@1.1.0 tonejs-instrument-violin-wav@1.1.0 \\
      tonejs-instrument-cello-wav@1.1.0 game-sound-effects@0.2.6; do mkdir $p && npm pack -s $p | xargs -I{} tar xzf {} -C $p; done
  python3 hinterland/film/traveler-sound.py x out.wav

Needs numpy and ffmpeg. Licences: traveler-sound.txt. Lengths and fades have to be the same as in traveler.js; STEPS are the moments
the game puts a foot down, read off the game (onPlant in base/traveller.js). The country comes first here and the music lies behind it."""
import glob, os, subprocess, sys
import numpy as np

SR = 44100
src, out = sys.argv[1:3]
rng = np.random.default_rng(7)
SHOTS = [("dawn", 6, 0), ("boots", 2.6, .8), ("path", 4.6, 0), ("face", 3, 0), ("deep", 5.5, 0), ("deer", 4, 0),
         ("crest", 7.5, .5), ("market", 3.4, 0), ("trade", 3.4, 0), ("farm", 4.5, 0), ("supper", 4.5, .5), ("ridge", 8, .8),
         ("camp", 5.5, 1), ("embers", 4.5, 0), ("owl", 3.4, 0), ("lapse", 9, .8), ("leave", 8, 1.2)]
STEPS = {"boots": [.33, .92, 1.5, 2.08], "path": [.54, 1.13, 1.67, 2.21, 2.75, 3.29, 3.88, 4.46], "face": [.33, 1, 1.63, 2.29, 2.92],
         "deep": [.5, 1.08, 1.71, 2.33, 2.92, 3.5, 4.13, 4.75, 5.33],
         "crest": [0, .46, .88, 1.33, 1.83, 2.29, 2.75, 3.21, 3.71, 4.21, 4.71, 5.21, 5.71, 6.21, 6.71, 7.21],
         "market": [.46, 1, 1.54, 2.13, 2.67, 3.17],
         "leave": [.54, 1.13, 1.67, 2.25, 2.83, 3.42, 4, 4.63, 5.21, 5.83, 6.42, 6.96, 7.54]}
at, end, t = {}, {}, 0
for name, long, fade in SHOTS:
    long, fade = round(long * 24) / 24, round(fade * 24) / 24
    t -= (fade or 1 / 24) if t else 0
    at[name], end[name] = t, t + long
    t += long
LONG = t
N = int(LONG * SR)
T = np.arange(N) / SR
db = lambda v: 10 ** (v / 20)
rms = lambda x: np.sqrt((x ** 2).mean() + 1e-15)


def band(x, lo, hi):
    """Only what lies between two pitches, with soft edges."""
    n = len(x) + SR // 4
    q = np.fft.rfftfreq(n, 1 / SR) + 1e-9
    return np.fft.irfft(np.fft.rfft(x, n) / (1 + (q / hi) ** 4) / (1 + (lo / q) ** 4), n)[:len(x)]


def read(path):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).astype(float)


def level(*points):
    """A line through (second, how much)."""
    return np.interp(T, [p[0] for p in points], [p[1] for p in points])


def during(a, b, r=.4):
    return level((at[a] - r, 0), (at[a] + .1, 1), (end[b] - .1, 1), (end[b] + r, 0))


def put(bus, t, x, loud=1, pan=0):
    i = int(t * SR)
    x = x[max(0, -i):max(0, N - i)] * loud
    i = max(0, i)
    a = (pan + 1) * np.pi / 4
    bus[0, i:i + len(x)] += x * np.cos(a) * 1.414
    bus[1, i:i + len(x)] += x * np.sin(a) * 1.414


guitar, bows, seen, bed = (np.zeros((2, N)) for _ in range(4))

# ------------------------------------------------------------------ the instruments
STEP = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def load(kind):
    """{ note: (recording, how far it lies from that note in half tones) }"""
    bank = {}
    for p in glob.glob(f"{src}/tonejs-instrument-{kind}-wav@*/package/*.wav"):
        n = os.path.basename(p)[:-4]
        if " " in n:
            continue
        m, x = STEP[n[0]] + ("s" in n) + 12 * (int(n[-1]) + 1), read(p)
        k = band(np.abs(x), 1, 30)
        x = x[max(0, (k > .25 * k[:SR * 2].max()).argmax() - int(.03 * SR)):]
        y = x[SR // 3:SR // 3 + SR]
        X = np.abs(np.fft.rfft(y * np.hanning(len(y)), 1 << 19))
        w, q = np.arange(-.6, .61, .02), np.arange(1, 7)
        bank[m] = x, w[np.argmax([(np.interp(hz(m + d) * q, np.arange(len(X)) * SR / (1 << 19), X) / q ** .5).sum() for d in w])]
    assert bank, kind
    return bank


GUITAR, VIOLIN, CELLO = load("guitar-acoustic"), load("violin"), load("cello")


def tone(bank, m, skip, long):
    k = min(bank, key=lambda q: (abs(q - m), q))
    x, off = bank[k]
    r = 2 ** ((m - k - off) / 12)
    x = x[int(skip * SR):]
    x = np.interp(np.arange(0, min(len(x) - 1, int(long * SR * r)), r), np.arange(len(x)), x)
    return x


# as loud as it seems, on good speakers or on a phone, whichever makes more of it
seems = lambda x: max(rms(band(x, 90, 9000)), 1.6 * rms(band(x, 380, 9000)))
memo = {}


def pluck(m, t, loud, long=2.6, pan=-.15):
    if m not in memo:
        x = band(tone(GUITAR, m, 0, 5), 70, 5000)
        memo[m] = x / seems(x[:int(.45 * SR)])
    x = memo[m][:int((long + .3) * SR)].copy()
    x *= np.clip((len(x) - np.arange(len(x))) / (.3 * SR), 0, 1)
    put(guitar, t, x, loud * .1, pan)


def bow(bank, notes, t, beat, loud, pan, hi):
    """notes: (midi, beats), one after another; 0 is a rest."""
    last = 0
    for m, b in notes:
        d = b * beat
        if m:
            x = band(tone(bank, m, .5 if last else 0, d + .25), 150 if bank is VIOLIN else 60, hi)
            v, L = np.arange(len(x)) / SR, len(x) / SR
            x = x / seems(x[int(.05 * SR):]) * np.minimum(1, v / (.12 if last else .3)) * np.clip((L - v) / .24, 0, 1)
            put(bows, t, x * (.75 + .25 * np.sin(np.pi * np.clip(v / d, 0, 1))), loud * .1, pan)
        t, last = t + d, m


# ------------------------------------------------------------------ the tune: D dorian, a slow three
BEAT = .47
BAR, START = BEAT * 6, 1.7
CHORDS = {"Dm": (38, 50, 57, 62, 65), "C": (43, 48, 55, 60, 64), "F": (41, 53, 57, 60, 65), "G": (43, 50, 55, 59, 62),
          "Am": (45, 52, 57, 60, 64), "Bb": (46, 53, 58, 62, 65), "D5": (38, 50, 57, 62, 69)}
SONG = ["D5", "Dm", "C", "G", "Dm", "F", "C", "Am", "Bb", "F", "C", "Dm", "G", "Dm", "F", "C", "Am", "Bb", "C", "Dm", "D5", "Dm", "D5",
        "Bb", "F", "C", "Dm", "G", "Dm", "C", "Dm", "Dm"]
FINE = at["leave"] + 5.7
for b, c in enumerate(SONG):
    t0, ch = START + b * BAR, CHORDS[c]
    if t0 > FINE - BAR * .7:
        break
    still = at["camp"] - .5 < t0 < at["lapse"] - .5  # by the fire there is hardly any music
    for k, s in enumerate((0, 2, 3, 4, 3, 2)):
        if (still and k not in (0, 3)) or (b < 2 and k in (1, 4, 5)):
            continue
        pluck(ch[s], t0 + k * BEAT + rng.normal(0, .008), (.5 if k == 0 else .4 if k == 3 else .32) * (.6 if still else 1))
    if not still and b > 2:
        bow(CELLO, [(ch[0] if ch[0] > 40 else ch[0] + 12, 6)], t0, BEAT, .34, .2, 1400)
for k, m in enumerate((38, 50, 57, 62, 66, 69)):
    pluck(m, FINE + .08 * k, .42, 4.5)
bow(CELLO, [(50, 7)], FINE, BEAT, .3, .2, 1400)
bar_at = lambda name, more=0: START + BAR * np.round((at[name] + more - START) / BAR)
for name, more, loud, notes in [("crest", .5, .5, [(62, 3), (65, 2), (64, 1), (62, 2), (60, 1), (57, 4)]),
                                ("ridge", 1, .5, [(69, 3), (74, 3), (72, 2), (69, 1), (67, 2), (69, 4)]),
                                ("lapse", 2, .42, [(62, 3), (65, 3), (67, 2), (65, 1), (69, 6)]),
                                ("leave", 1, .5, [(74, 3), (72, 2), (69, 1), (67, 2), (65, 1), (62, 4)])]:
    bow(VIOLIN, notes, bar_at(name, more), BEAT, loud, .35, 3600)

# ------------------------------------------------------------------ what is seen
OGA, IMP, RPG, FRE = "opengameart/", "impact-sounds/", "rpg-audio/", "freesound/"
got = {}


def sound(name, lo=60, hi=9000):
    if (name, lo, hi) not in got:
        x = band(read(f"{src}/game-sound-effects@0.2.6/package/public/sounds/{name}.mp3"), lo, hi)
        got[name, lo, hi] = x / np.abs(x).max()
    return got[name, lo, hi]


def hit(name, t, peak, pan=0., pitch=1., lo=60, hi=9000, long=None):
    x = sound(name, lo, hi)
    x = np.interp(np.arange(0, len(x) - 1, pitch), np.arange(len(x)), x)[:int(long * SR) if long else None]
    n = min(len(x) // 3, int(.3 * SR) if long else int(.05 * SR))
    x[-n:] *= np.linspace(1, 0, n)
    put(seen, t, x, db(peak), pan)


def under(names, shape, loud, lo, hi, pan=0.):
    """One recording after another, woven together under the picture; shape says how loud, in time."""
    o, t, j = np.zeros(N + SR * 20), 0., 0
    while t < LONG:
        x = sound(names[j % len(names)], lo, hi)
        x = x / rms(x)
        f = int(min(.8, len(x) / SR / 4) * SR)
        w = np.ones(len(x))
        w[:f] = np.sin(np.linspace(0, np.pi / 2, f)) ** 2
        w[-f:] = np.cos(np.linspace(0, np.pi / 2, f)) ** 2
        i = int(t * SR)
        o[i:i + len(x)] += x * w
        t += (len(x) - f) / SR
        j += 1
    put(bed, 0, o[:N] * shape, db(loud), pan)


wind = level((0, .7), (at["boots"], .3), (at["crest"], .4), (at["crest"] + 4, 1.2), (at["market"], .2), (at["ridge"], .3), (at["ridge"] + 1.5, 1.4),
             (at["camp"], .4), (at["lapse"], .4), (at["lapse"] + 7, .7), (at["leave"], .5), (LONG, .7))
under([OGA + "wind-1"], wind, -38, 120, 3000)
wood = during("boots", "deer") + .35 * during("farm", "farm") + .5 * during("leave", "leave") + .4 * during("dawn", "dawn")
under([OGA + "forest-5", OGA + "forest-4"], wood, -36, 500, 8000)
under([OGA + "crickets-1"], during("camp", "lapse", 1), -46, 1500, 7000, .4)
under([OGA + "campfire-2"], .8 * during("supper", "supper") + during("camp", "camp", .6) + 1.4 * during("embers", "embers", .1) + .25 * during("owl", "owl", .1)
      + .5 * during("lapse", "lapse", .5), -35, 110, 7000)
under([OGA + "crowd-1"], during("market", "trade", .1), -38, 200, 4000)
for name, dt, k, peak, pan in [("dawn", 1.2, 1, -26, .6), ("dawn", 3.8, 3, -28, -.6), ("path", 1.4, 3, -24, -.5), ("face", .7, 1, -24, .6),
                               ("deep", 2.6, 3, -27, .4), ("deer", .5, 1, -28, -.6), ("farm", 1.2, 3, -28, .6), ("leave", 1.5, 1, -26, .5),
                               ("leave", 5, 3, -30, -.5)]:
    hit(f"{OGA}bird-{k}", at[name] + dt, peak, pan, lo=900, hi=7000, long=3)
PEAK = dict(boots=-13, path=-18, face=-20, deep=-20, crest=-21, market=-19, leave=-21)
for name, l in STEPS.items():
    for k, s in enumerate(l):
        away = -1.6 * s if name in ("deep", "crest", "leave") else 0  # the camera stays behind
        kind = "concrete" if name == "market" else "grass"
        hit(f"{IMP}footstep_{kind}_00{rng.integers(0, 5)}", at[name] + s, PEAK[name] + away + rng.uniform(-2, 1), .1 * (-1) ** k, rng.uniform(.9, 1.08))
        if name in ("boots", "path", "face") and k % 2:
            hit(f"{RPG}handleSmallLeather{'2' if k % 4 == 1 else ''}", at[name] + s + .08, PEAK[name] - 10, .1, .85)
for t, k in ((.5, 2), (1.1, 3), (1.7, 2), (4.1, 3), (4.7, 2)):
    hit(f"{OGA}hammer-{k}", at["market"] + t, -29, .6, .9, 200, 6000)
hit(RPG + "handleCoins", at["trade"] + 1.5, -19, .1)
hit(RPG + "cloth2", at["trade"] + .8, -24, 0)
for t in (.5, 1.9, 3.3):
    hit(RPG + "knifeSlice", at["farm"] + t, -24, .1, .8)
    hit(OGA + "leaves-1", at["farm"] + t + .1, -23, .1, 1.1)
hit(RPG + "metalPot1", at["supper"] + 1.1, -25, .3, .9)
for t in (.6, 1.9, 2.6, 4):
    hit(OGA + "wing_flap-1", at["camp"] + t, -31, rng.uniform(-.7, .7), 1.9, 300, 7000, .5)
hit(FRE + "wolf_howl-1", at["embers"] + .5, -20, .55, 1, 150, 3000)
hit(FRE + "wolf_howl-2", at["lapse"] + 1, -27, -.5, .95, 150, 2200)
hit(FRE + "owl-1", at["owl"] + .5, -18, -.1, 1, 150, 4000, 2.8)
hit(FRE + "owl-2", at["lapse"] + 4.6, -29, .6, 1, 150, 3000)

# ------------------------------------------------------------------ a room for it, the balance, and out
n = int(2.2 * SR)
size = 1 << int(np.ceil(np.log2(N + n)))
tails = [band(rng.standard_normal(n), 220, 4000) * np.exp(-np.arange(n) / SR * 3.2) * np.minimum(1, np.arange(n) / 900) for _ in range(2)]
room = lambda x: np.stack([np.fft.irfft(np.fft.rfft(x[c], size) * np.fft.rfft(tails[c] / np.sqrt((tails[c] ** 2).sum()), size), size)[:N] for c in (0, 1)])


def even(x, ratio, over=0.):
    """Holds back what is louder than the rest, quick to catch and slow to let go, so that no note stands out."""
    h = 220
    e = np.sqrt((x ** 2).sum(0)[:N // h * h].reshape(-1, h).mean(1) + 1e-12)
    e = 20 * np.log10(np.maximum.reduce([e, np.roll(e, -1), np.roll(e, -2)]))
    for i in range(1, len(e)):
        e[i] = max(e[i], e[i - 1] - .12)
    g = -np.maximum(0, e - np.median(e[e > -60]) - over) * (1 - 1 / ratio)
    g = np.convolve(np.pad(g, 2, "edge"), np.ones(5) / 5, "valid")
    return x * db(np.interp(np.arange(N) / h, np.arange(len(g)), g))


guitar = even(guitar, 4)
music = even(.75 * guitar + .22 * room(guitar) + bows + .45 * room(bows), 2.5, 2)
music *= db(-25.5) / rms(music)
country = 1.1 * seen + .3 * room(seen) + bed
# the music steps back while something is to be heard
e = np.sqrt(np.convolve((seen ** 2).sum(0)[::441], np.ones(5) / 5, "same"))
d = np.clip(e / .1, 0, 1) * (1 - db(-5))
for i in range(1, len(d)):
    d[i] = max(d[i], d[i - 1] * .965)
d = np.convolve(np.pad(d, 6, "edge"), np.ones(13) / 13, "valid")
music *= 1 - np.interp(np.arange(N) / 441, np.arange(len(d)), d)
mix = (music + country) * db(5) * level((0, 0), (1, 1), (LONG - 2.2, 1), (LONG, 0))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af",
                "alimiter=limit=0.8:attack=4:release=80:level=false", out], input=mix.T.astype("<f4").tobytes(), check=True)
print(f"{LONG:.2f} s", {k: round(v, 2) for k, v in at.items()})
for name, x in [("music", music), ("country", country)]:
    print(name, *(f"{k}:{20 * np.log10(rms(x[:, int(at[k] * SR):int(end[k] * SR)])):.0f}" for k in at))
