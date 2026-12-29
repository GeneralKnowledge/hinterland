"""What the sound of a choreographed fight is made of; the films' own scripts (duel_sound.py, plate_sound.py) say what is heard when.
When everything happens is asked of the film itself: a blow is worked out in <film>_fight.js, and the shot that shows it says how slowly it goes by. So
the sound is right again whenever it is made anew after a change. Drums, iron and voices are made here; the folder holds the game's own recordings
(wind, leaves, song0..7, grass0..4, earth0..4 out of base/nature-data.js, CC0). Without it there is only made sound."""
import functools, json, os, subprocess, sys, wave
import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.basename(sys.argv[0]).split("_")[0]
OUT = sys.argv[1] if len(sys.argv) > 1 else FILM + ".wav"
REC = sys.argv[2] if len(sys.argv) > 2 else None
ASK = """await import(process.argv[1] + '/../tests/hooks.mjs');
const { shots, cut } = await import(`hinterland/film/${process.argv[2]}.js`), { fight } = await import(`hinterland/film/${process.argv[2]}_fight.js`), { T } = fight();
// when anybody's foot comes down, and how hard: [name, when, how many metres a second]
const feet = [];
for (const [name, m] of Object.entries(fight().men)) for (const f of ['footL', 'footR']) for (let t = 0, was = 9, up = false, top = 0; t < (T.end ?? 30); t += 0.02) {
  const y = m.part(t, f).at[1];
  up &&= y > 0.092 || (feet.push([name, t, top / 0.02]), false);
  if (y > 0.105) up ||= !(top = 0);
  top = Math.max(top, was - y), was = y;
}
console.log(JSON.stringify({ T, feet, shots: shots.map((s, i) => ({ name: s.name, long: s.seconds - (i ? cut.fade?.[s.name] ?? 1 / 24 : 0), when: Array.from({ length: 401 }, (_, i) => s.when((i / 400) * s.seconds)) })) }));"""
# another film, whose shots are known already, hands them over: SHOTS='{"T":{},"feet":[],"shots":[{"name","long","when":[0,long]}]}'
F = json.loads(os.environ["SHOTS"]) if "SHOTS" in os.environ else json.loads(subprocess.run(["node", "--input-type=module", "-e", ASK, HERE, FILM], capture_output=True, text=True, check=True).stdout)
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


def falls(who):
    """every step of theirs that is seen: (shot, second of the film, how hard)"""
    return [(k, when(k, t), v) for name, t, v in F["feet"] if name == who for k, s in S.items() if s["when"][0] <= t < s["when"][-1]]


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


@functools.cache
def rec(name):
    if not REC or not os.path.exists(f"{REC}/{name}.mp3"):
        return None
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", f"{REC}/{name}.mp3", "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    return unit(np.frombuffer(r, "<f4").astype(float))



def loop(x):
    a = int(0.3 * SR)
    x = x[a:-a]
    return np.tile(x, N // len(x) + 1)[:N]


def level(*l):
    return np.interp(U, [q[0] for q in l], [q[1] for q in l])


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


def string(t, g, pan):
    n = int(0.5 * SR)
    v = np.arange(n) / SR
    put(unit(np.sin(2 * np.pi * 118 * v * (1 - 0.1 * v)) * np.exp(-v * 16) + 0.5 * np.sin(2 * np.pi * 236 * v) * np.exp(-v * 26) + 0.35 * band(noise(n), 400, 2400) * np.exp(-v * 60)), t, g, pan, 0.4)


# ------------------------------------------------------------------ the place gives it back, and all of it is written
def finish(long=2.2, fade=3.1, lo=160, hi=2800, room=0.45, out=2.2):
    """long, fade: how long an echo lives and how fast it dies away; lo, hi: what is left of it; room: how much; out: the last seconds"""
    n = int(long * SR)
    tail = noise(2 * n).reshape(n, 2) * np.exp(-np.arange(n) / SR * fade)[:, None]
    for c in (0, 1):
        tail[:, c] = band(tail[:, c], lo, hi)
    tail[: int(0.02 * SR)] = 0
    tail /= np.sqrt((tail**2).sum(0))
    M = 1 << int(np.ceil(np.log2(N + n)))
    rev = np.stack([np.fft.irfft(np.fft.rfft(wet[:, c], M) * np.fft.rfft(tail[:, c], M), M)[:N] for c in (0, 1)], 1)
    mix = dry + room * rev
    mix *= (np.clip(U / 0.8, 0, 1) * np.clip((LONG - 0.1 - U) / out, 0, 1))[:, None]
    mix = np.tanh(mix / np.percentile(np.abs(mix), 99.8) * 0.8) * 0.82
    for k, a in at.items():
        b = min([v for v in at.values() if v > a] + [LONG])
        x = mix[int(a * SR) : int(b * SR)]
        print(f"{k:9}{a:6.1f}  {20 * np.log10(np.sqrt((x**2).mean()) + 1e-9):6.1f} dB  peak {np.abs(x).max():.2f}")
    with wave.open(OUT, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((mix * 32767).astype("<i2").tobytes())
