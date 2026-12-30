// A whole land out of a seed and a handful of dials. Rock is pushed up along a few lines, the wind brings rain, the rain carves
// (weir/land/carve.js does that), ice digs the lakes, and what grows where follows from how much rain falls against how much the warmth could
// dry. No forest, desert, marsh, lake or river is put anywhere. No drawing in here.
//
// Numbers from outside: 6.5 degrees colder for each kilometre up; what warmth could dry out in a year is 58.93 mm for each degree of the
// yearly mean (Holdridge); rain divided by that is the aridity index, below 0.2 desert and above 0.65 no longer dryland (UNEP); what the
// plants and the sun leave over for the rivers is after Turc and Pike.
import { noise, smooth, lerp, hash } from 'base/random.js';
import { Land, STEP, STEPS } from 'weir/land/carve.js';
import { COVER } from './cover.js';
export { STEP, STEPS };

const YEAR = 31557600,
  { min, max, abs, hypot, sqrt, exp, cos, sin } = Math,
  clamp = (v, a, b) => max(a, min(b, v));

// ------------------------------------------------------------------ what one sets
// rain: 0 to 1, how much water the wind carries. warm: degrees at the coast, the mean of a year. wind: where it comes from, in degrees, 270 is
// west. high: how hard the rock is pushed up. sea: how much of the map lies under water. lie: along which lines it is pushed up.
// lively: how much the ground still sinks and swells, which is what makes most large lakes.
export const DIALS = { rain: 0.54, warm: 18, wind: 270, high: 1, sea: 0.12, lively: 0.5, lie: 'today' };
// How wide a land can be, in km: how many squares, and how large each is.
export const SIZES = {
  25: { n: 250, size: 100 },
  60: { n: 600, size: 100 },
  150: { n: 1000, size: 150 },
  300: { n: 1000, size: 300 },
};
// Each line: from, to (-1 to 1 across the map, v to the south), how high at either end, how wide. slope: which way the whole land leans to the sea.
const LIES = {
  // two ranges with a valley between them that opens to the south, and the eastern one goes on, lower
  today: () => ({ slope: [0.05, 1], lines: [[-0.2, -0.85, -0.17, 0.02, 1, 0.8, 0.11], [0.17, -1, 0.14, 0.12, 1, 1, 0.115], [0.14, 0.12, 0.06, 0.95, 1, 0.7, 0.095]] }), // prettier-ignore
  // the same between two seas, for Hinterland: water all round, and the seed says how the ranges bend and how high they are
  isle: s => {
    const r = (k, w) => w * (hash(s, k, 60) - 0.5);
    const [a, b, c, d] = [r(1, 0.3), r(2, 0.34), r(3, 0.3), r(4, 0.4)],
      gap = 0.28 + 0.12 * hash(s, 5, 60);
    return {
      slope: [0.02, 0.3],
      round: true,
      lines: [
        [a - gap / 2, -0.8, b - gap / 2, 0.02, 0.8 + r(6, 0.4), 0.8 + r(7, 0.4), 0.11],
        [a + gap / 2, -0.9, b + gap / 2, 0.1, 0.9 + r(8, 0.3), 0.9 + r(9, 0.3), 0.115],
        [b + gap / 2, 0.1, b + d, 0.85, 0.9, 0.55 + r(10, 0.5), 0.095],
      ].map(l => l.map((v, i) => (i === 0 || i === 2 ? v + 0.4 * c : v))),
    };
  },
  across: s => ({ slope: [0.3 * (hash(s, 1, 9) - 0.5), 1], lines: [[-1, -0.25, 1, 0.05, 0.9, 1, 0.13]] }),
  coast: () => ({ slope: [-1, 0.15], lines: [[-0.45, -1, -0.5, 1, 0.9, 0.9, 0.11]] }),
  ring: () => ({ slope: null, lines: [[-0.45, -0.4, 0.4, -0.45, 1, 0.8, 0.1], [0.4, -0.45, 0.45, 0.4, 0.8, 0.9, 0.1], [-0.45, -0.4, -0.42, 0.42, 1, 0.6, 0.1]] }), // prettier-ignore
  seed: s => {
    const a = 6.283 * hash(s, 2, 9),
      n = 1 + Math.floor(3 * hash(s, 3, 9));
    return {
      slope: hash(s, 4, 9) < 0.25 ? null : [cos(a), sin(a)],
      lines: Array.from({ length: n }, (_, k) => {
        const q = 6.283 * hash(s, k, 10),
          x = 1.3 * (hash(s, k, 11) - 0.5),
          z = 1.3 * (hash(s, k, 12) - 0.5),
          l = 0.35 + 0.6 * hash(s, k, 13);
        return [x - l * cos(q), z - l * sin(q), x + l * cos(q), z + l * sin(q), 0.4 + 0.6 * hash(s, k, 14), 0.4 + 0.6 * hash(s, k, 15), 0.07 + 0.07 * hash(s, k, 16)]; // prettier-ignore
      }),
    };
  },
};
export const lies = Object.keys(LIES);

// A sea within the land, for whoever asks for one: gulf is a line of [x, y, half its width] from its far end out through its mouth, the map being 2 wide.
// How much ground there may be at a place: less than 0 in the water, and gently more away from it.
function gulf(line, x, y, s) {
  const X = x + 0.05 * noise(x * 4.6, y * 4.6, s + 31) + 0.022 * noise(x * 13, y * 13, s + 32),
    Y = y + 0.05 * noise(x * 4.6 + 5, y * 4.6, s + 33) + 0.022 * noise(x * 13, y * 13 + 5, s + 34);
  let e = 1e9;
  for (let k = 1; k < line.length; k++) {
    const [a, b, r] = line[k - 1],
      [c, d, q] = line[k],
      t = clamp(((X - a) * (c - a) + (Y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1);
    e = min(e, hypot(X - a - (c - a) * t, Y - b - (d - b) * t) - lerp(r, q, t));
  }
  return e < 0 ? max(-0.6, 9 * e) : 5 * e;
}

export class Ground extends Land {
  constructor(seed = 1, dials = {}, { n = 250, size = 100 } = {}) {
    super(seed, { n, size });
    const N = n * n;
    this.dials = { ...DIALS, ...dials };
    this.mm = new Float32Array(N); // rain in a year
    this.cold = new Float32Array(N); // degrees, the mean of a year
    this.dry = new Float32Array(N); // what the warmth could dry out in a year, mm
    this.ice = new Float32Array(N); // how thick the ice lay in the last ice age
    this.flat = new Float32Array(N); // the height of the water where there is any, else of the ground
    this.late = new Float32Array(N); // how fast it sinks or swells of late, metres a year
    this.main = new Uint8Array(N); // where the sea was from the start
    this.ocean = new Uint8Array(N); // where it is now. Ground below the sea's height with hills round it is a lake, or dry
    this.lakes = [];
    this.#shape();
    this.ready = true;
    this.route();
    this.weather();
    this.route();
  }
  // ---------------------------------------------------------------- the rock
  #shape() {
    const { n, h, up, hard, seed, dials } = this,
      s = seed * 7,
      { slope, lines, round } = LIES[dials.lie](seed),
      w = (n * this.size) / 25000, // how many times as wide as the first of these lands
      raw = new Float32Array(n * n);
    // a wider land has room for more, smaller ranges between the great ones
    for (let k = 0; k < min(9, Math.round(1.3 * (w - 1))); k++) {
      const q = 6.283 * hash(s, k, 40),
        x = 1.7 * (hash(s, k, 41) - 0.5),
        z = 1.7 * (hash(s, k, 42) - 0.5),
        l = 0.08 + 0.2 * hash(s, k, 43);
      lines.push([
        x - l * cos(q),
        z - l * sin(q),
        x + l * cos(q),
        z + l * sin(q),
        0.2 + 0.4 * hash(s, k, 44),
        0.2 + 0.5 * hash(s, k, 45),
        0.03 + 0.04 * hash(s, k, 46),
      ]);
    }
    const fine = 0.12 * min(1, (w - 1) / 3), // and more bays and hills
      more = 3 * sqrt(w);
    for (let j = 0, i = 0; j < n; j++)
      for (let k = 0; k < n; k++, i++) {
        const x = (k / n) * 2 - 1,
          y = (j / n) * 2 - 1,
          // nobody pushes along a ruler, and no hill sits on squares
          X = x + 0.09 * noise(x * 2.6, y * 2.6 + 3, s + 4) + 0.03 * noise(x * 8, y * 8, s + 5),
          Y = y + 0.09 * noise(x * 2.6 + 7, y * 2.6, s + 6) + 0.03 * noise(x * 8, y * 8, s + 8),
          a = noise(0.8 * X * 1.5 + 0.6 * Y * 1.5 + 9, 0.8 * Y * 1.5 - 0.6 * X * 1.5, s + 1),
          b = noise(2.4 * X + 3.2 * Y, 2.4 * Y - 3.2 * X + 5, s + 2),
          c = noise(x * 11, y * 11, s + 3);
        let push = 0;
        for (const [x0, y0, x1, y1, h0, h1, w] of lines) {
          const dx = x1 - x0,
            dy = y1 - y0,
            t = clamp(((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy), 0, 1),
            d = hypot(X - x0 - dx * t, Y - y0 - dy * t);
          push = max(push, lerp(h0, h1, t) * exp(-((d / w) ** 2)));
        }
        const lean = slope ? -(x * slope[0] + y * slope[1]) : 0.75 - 1.5 * hypot(x, y);
        push *= 0.86 + 0.4 * b + 0.3 * c; // and no range is of one height
        raw[i] =
          lean +
          0.34 * a +
          0.17 * b +
          0.05 * c +
          0.9 * push +
          (fine
            ? fine *
              (noise(X * more, Y * more + 8, s + 14) +
                0.5 * noise(X * more * 2.3 + 4, Y * more * 2.3, s + 15) +
                0.3 * noise(x * more * 6, y * more * 6 + 2, s + 11))
            : 0);
        // An island: the edge of the map is under water, further in on some sides than on others.
        if (round) {
          const q = 3.14 * hash(s, 71, 60), // longer one way than the other
            u = x * cos(q) + y * sin(q),
            v = (y * cos(q) - x * sin(q)) * (1 + 0.22 * hash(s, 72, 60)),
            e =
              hypot(u, v) +
              0.3 * noise(x * 1.7 + 5, y * 1.7, s + 18) +
              0.16 * noise(x * 4.1, y * 4.1 + 3, s + 20) +
              0.05 * noise(x * 12, y * 12, s + 21);
          raw[i] -= 4.2 * smooth(0.5, 1.3, e) + 4 * smooth(0.9, 0.98, max(abs(x), abs(y)));
          push *= smooth(1.1, 0.8, e);
        }
        up[i] = max(0, push);
        // beds of harder and softer rock, tilted
        hard[i] = 6e-6 * (1 + 0.45 * sin((x * 9 + y * 5 + 1.6 * b) * 2.2) + 0.35 * (hash(j, k, s + 5) - 0.5));
      }
    const level =
      Float32Array.from(raw).sort()[Math.floor(n * n * clamp(dials.sea, 0, 0.95))] - (dials.sea ? 0 : 0.1);
    for (let i = 0; i < n * n; i++) {
      const in_ = min(
          raw[i] - level,
          dials.gulf ? gulf(dials.gulf, ((i % n) / n) * 2 - 1, (((i / n) | 0) / n) * 2 - 1, s) : 9,
        ),
        x = ((i % n) * this.size) / 100,
        y = (((i / n) | 0) * this.size) / 100,
        b =
          noise((0.8 * x + 0.6 * y) / 27, (0.8 * y - 0.6 * x) / 27, s + 2) +
          0.5 * noise(x / 9, y / 9, s + 10);
      h[i] =
        in_ > 0
          ? 4 +
            55 * smooth(0, 1.6, in_) +
            500 * dials.high * up[i] * (0.8 + 0.5 * noise(x / 6, y / 6, s + 9)) +
            9 * hash(x, y, s)
          : max(-120, in_ * 190 - 5);
      up[i] =
        in_ > 0
          ? 1e-3 *
            ((0.014 + 0.02 * smooth(0, 0.8, in_) * (1 + b)) * (0.25 + 0.75 * min(1, dials.high)) +
              PUSH * dials.high * up[i])
          : 0;
    }
    this.start = h.slice();
    for (let i = 0; i < n * n; i++) this.main[i] = h[i] <= 0 ? 1 : 0;
    this.#stir(s, w);
  }
  // The ground is never quite at rest. Along a few lines it is pulled apart and a long floor sinks between shoulders that rise, and all of it
  // swells and sags a little. A strong river cuts through what rises across its way; a weak one is held up, and there is a lake.
  #stir(s, w) {
    const { n, late, main, dials } = this,
      cracks = Array.from({ length: Math.round(dials.lively * 2 * min(9, w ** 0.75)) }, (_, k) => {
        const q = 6.283 * hash(s, k, 50),
          l = (0.1 + 0.16 * hash(s, k, 51)) / w ** 0.25;
        return [
          1.5 * (hash(s, k, 52) - 0.5),
          1.5 * (hash(s, k, 53) - 0.5),
          cos(q),
          sin(q),
          l,
          l * (0.16 + 0.14 * hash(s, k, 54)),
          0.35 + 0.65 * hash(s, k, 55),
        ];
      }),
      f = 1.7 * w ** 0.4;
    for (let j = 0, i = 0; j < n; j++)
      for (let k = 0; k < n; k++, i++) {
        if (main[i]) continue;
        const x = (k / n) * 2 - 1,
          y = (j / n) * 2 - 1,
          bend =
            0.4 * noise(x * 5 * sqrt(w), y * 5 * sqrt(w), s + 17) +
            0.25 * noise(x * 13 * sqrt(w), y * 13 * sqrt(w), s + 19);
        let v = SWELL * noise(x * f * 0.8 + y * f * 0.6 + 3, y * f * 0.8 - x * f * 0.6, s + 16);
        for (const [cx, cy, a, b, l, wide, much] of cracks) {
          const u = ((x - cx) * a + (y - cy) * b) / l,
            c = (((y - cy) * a - (x - cx) * b) / wide + bend) / sqrt(max(0.15, 1 - 0.7 * u * u)), // narrow towards its ends
            end = smooth(1.2, 0.4, abs(u + 0.6 * bend));
          if (end)
            v += much * end * SINK * (0.35 * exp(-(((abs(c) - 1.7) / 0.6) ** 2)) - exp(-((c / 0.9) ** 4)));
        }
        late[i] = 1e-3 * v * min(1, dials.lively * 2);
      }
  }
  // The same land in squares half as wide, to go on with: the great valleys are there already, the rain finds the small ones.
  finer() {
    const { n, h, seed, dials, size, step } = this,
      o = new Ground(seed, dials, { n: n * 2, size: size / 2 }),
      m = n * 2;
    for (let j = 0, i = 0; j < m; j++)
      for (let k = 0; k < m; k++, i++) {
        const x = clamp(k / 2 - 0.25, 0, n - 1.001),
          y = clamp(j / 2 - 0.25, 0, n - 1.001),
          a = x | 0,
          b = y | 0,
          u = x - a,
          v = y - b,
          q = b * n + a,
          z = (h[q] * (1 - u) + h[q + 1] * u) * (1 - v) + (h[q + n] * (1 - u) + h[q + n + 1] * u) * v;
        o.h[i] = z + (z > 0 ? 0.02 * o.size * hash(k, j, seed + 18) : 0);
        o.main[i] = this.main[(j >> 1) * n + (k >> 1)];
      }
    o.step = step;
    o.route();
    o.weather();
    o.route();
    return o;
  }
  // ---------------------------------------------------------------- the weather
  // Air holds less water the higher it has to climb. What it cannot hold falls, so behind a range it comes down dry; over the sea it drinks again.
  weather() {
    const { n, h, sea, mm, cold, dry, dials, size, ocean } = this,
      N = n * n,
      // clouds are large: on a wide land four squares by four are one to them
      c = n > 400 ? 4 : 1,
      m = n / c,
      air = {
        n: m,
        size: size * c,
        h: new Float32Array(m * m),
        wet: new Float32Array(m * m),
        mm: new Float32Array(m * m),
      };
    for (let i = 0; i < N; i++) {
      const k = (((i / n) | 0) / c | 0) * m + (((i % n) / c) | 0); // prettier-ignore
      air.h[k] += max(sea, h[i]) / (c * c);
      air.wet[k] += ocean[i] / (c * c); // lakes are too small to fill the air again
    }
    air.even = soft(air.h, m, c > 1 ? 1 : 3);
    // most days it blows from where it is set to, on others from a little to either side
    const turns = n * size > 30000 ? [[-45, 0.07], [-32, 0.12], [-21, 0.14], [-10, 0.16], [0, 0.17], [10, 0.14], [21, 0.1], [32, 0.06], [45, 0.04]] : [[-28, 0.25], [0, 0.5], [28, 0.25]]; // prettier-ignore
    for (const [turn, share] of turns) this.#blow(dials.wind + turn, share, air);
    const fall = soft(air.mm, m, c > 1 ? 2 : 4);
    for (let i = 0; i < N; i++) {
      if (c === 1) mm[i] = fall[i];
      else {
        const x = clamp(((i % n) + 0.5) / c - 0.5, 0, m - 1.001),
          y = clamp((((i / n) | 0) + 0.5) / c - 0.5, 0, m - 1.001),
          u = x % 1,
          v = y % 1,
          k = (y | 0) * m + (x | 0);
        mm[i] =
          (fall[k] * (1 - u) + fall[k + 1] * u) * (1 - v) + (fall[k + m] * (1 - u) + fall[k + m + 1] * u) * v;
      }
      cold[i] = dials.warm - 0.0065 * max(0, h[i] - sea);
      dry[i] = 58.93 * clamp(cold[i], 0, 30);
    }
  }
  #blow(from, share, { n, size, even, wet: water, mm }) {
    const { dials, sea } = this,
      lost = 1 - 0.78 ** (size / 100), // of what is too much, in one square
      a = (from * Math.PI) / 180,
      // the way it goes: from the west (270) to the east
      dx = -sin(a),
      dy = cos(a),
      // deserts are full of valleys because it rained there once: for most of the time it was never quite dry
      carries = this.step < STEPS * 0.75 ? max(0.4, dials.rain) : dials.rain,
      M = Math.ceil(n * 1.45),
      W = new Float32Array(M).fill(START),
      V = new Float32Array(M),
      falls = new Float32Array(M * M),
      usual = 60 + 2100 * carries ** 1.5,
      at = (A, x, y) => {
        x = clamp(x, 0, n - 1.001);
        y = clamp(y, 0, n - 1.001);
        const i = x | 0,
          j = y | 0,
          u = x - i,
          v = y - j,
          k = j * n + i;
        return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + n] * (1 - u) + A[k + n + 1] * u) * v;
      },
      put = (s, r) => [
        n / 2 + (s - M / 2) * dx - (r - M / 2) * dy,
        n / 2 + (s - M / 2) * dy + (r - M / 2) * dx,
      ];
    for (let s = 0; s < M; s++) {
      for (let r = 0; r < M; r++) {
        const [x, y] = put(s, r),
          up = max(0, at(even, x, y) - sea),
          room = exp(-up / 2200); // how much air can hold, up there, against at the coast
        let w = W[r],
          rain = usual * min(1.3, w / room) ** DRYING;
        const over = w - 0.97 * room;
        if (over > 0) {
          rain += ((over * lost) / (size / 100)) * 130000 * carries;
          w -= over * lost;
        }
        const wet = at(water, x, y) > 0.5; // beyond the edge of the map the land, or the sea, goes on as it is at the edge
        w += (START - w) * (wet ? 0.03 : 0.0007) * (size / 100);
        V[r] = w;
        falls[s * M + r] = rain;
      }
      for (let r = 0; r < M; r++) W[r] = 0.84 * V[r] + 0.08 * (V[max(0, r - 1)] + V[min(M - 1, r + 1)]);
    }
    for (let j = 0, i = 0; j < n; j++)
      for (let k = 0; k < n; k++, i++) {
        const x = k - n / 2,
          y = j - n / 2,
          s = clamp(x * dx + y * dy + M / 2 - 4, 0, M - 1.001), // it falls a little way behind where it formed
          r = clamp(-x * dy + y * dx + M / 2, 0, M - 1.001),
          a0 = s | 0,
          b0 = r | 0,
          u = s - a0,
          v = r - b0,
          q = a0 * M + b0;
        mm[i] +=
          share *
          ((falls[q] * (1 - v) + falls[q + 1] * v) * (1 - u) +
            (falls[q + M] * (1 - v) + falls[q + M + 1] * v) * u);
      }
  }
  // Water finds its way as in carve.js, but only what the sun and the plants leave over runs off.
  route() {
    if (!this.ready) return super.route();
    const { n, h, sea, ocean, main, dirs, order, to, q, wet, mm, dry, size, brim, flat } = this,
      N = n * n,
      // the sea reaches as far as it can run in; ground lower than that behind hills keeps out of it
      run = [],
      low = [];
    ocean.fill(0);
    for (let i = 0; i < N; i++)
      if (h[i] <= sea && (main[i] || i < n || i >= N - n || i % n === 0 || i % n === n - 1))
        ((ocean[i] = 1), run.push(i));
    while (run.length) {
      const i = run.pop();
      for (const d of dirs) {
        const o = i + d;
        if (o >= 0 && o < N && !ocean[o] && h[o] <= sea && abs((o % n) - (i % n)) < 2)
          ((ocean[o] = 1), run.push(o));
      }
    }
    for (let i = 0; i < N; i++) if (h[i] <= sea && !ocean[i]) (low.push(i, h[i]), (h[i] = sea + 0.01));
    super.route();
    for (let k = 0; k < low.length; k += 2) h[low[k]] = low[k + 1];
    const count = this.count;
    this.#pools();
    q.fill(0);
    for (let a = 0; a < count; a++) {
      const i = order[a];
      wet[i] = left(mm[i], dry[i]) / 1000;
      q[i] = (wet[i] * size * size) / YEAR;
    }
    flat.set(h);
    // Every hollow fills until it runs over its lowest edge, or until its face is so wide that the sun takes all that runs in.
    const { lakes, pool_: of } = this;
    this.dried = 0;
    for (let a = count - 1; a >= 0; a--) {
      const i = order[a],
        l = lakes[of[i] - 1];
      if (l && i !== l.mouth) {
        q[of[to[i]] === of[i] ? to[i] : l.mouth] += q[i];
        continue;
      }
      if (l) {
        const at = l.all,
          had = q[i] * YEAR;
        let sun = 0,
          k = 0;
        for (; k < at.length; k++) {
          sun += (max(0, dry[at[k]] * 1.1 - mm[at[k]]) / 1000) * size * size;
          if (sun > had) break;
        }
        l.runs = k === at.length;
        l.high = l.runs ? brim[i] : h[at[k]];
        l.fed = q[i];
        for (let e = 0; e < k; e++) flat[at[e]] = l.high;
        q[i] = l.out = l.runs ? (had - sun) / YEAR : 0;
        this.dried += l.fed - q[i];
      }
      if (to[i] >= 0) q[to[i]] += q[i];
    }
  }
  // The hollows: { all: their squares from the deepest up, mouth: where they run over }.
  #pools() {
    const { n, h, brim, order, count, dirs, ocean } = this,
      of = (this.pool_ ??= new Uint32Array(n * n)).fill(0),
      lakes = (this.lakes = []);
    for (let a = 0; a < count; a++) {
      const m = order[a]; // the lowest water of its hollow, so where it leaves
      if (of[m] || brim[m] < h[m] + 0.5 || this.to[m] < 0) continue;
      const all = [m],
        id = lakes.length + 1;
      of[m] = id;
      for (let k = 0; k < all.length; k++)
        for (const d of dirs) {
          const o = all[k] + d;
          if (
            o < 0 ||
            o >= n * n ||
            of[o] ||
            ocean[o] ||
            brim[o] < h[o] + 0.5 ||
            this.to[o] < 0 ||
            abs((o % n) - (all[k] % n)) > 1
          )
            continue;
          of[o] = id;
          all.push(o);
        }
      all.sort((x, y) => h[x] - h[y] || x - y);
      lakes.push({ all, mouth: m });
    }
  }
  grow(years = STEP) {
    if (this.step === STEPS - 7) this.#freeze();
    // Wet rock would melt away and dry rock never be cut; roots hold the one and floods tear the other, so it evens out by half.
    let run = 0;
    for (let a = 0; a < this.count; a++) run += this.wet[this.order[a]];
    const ease = CUT * (0.3 / max(0.01, run / this.count)) ** 0.3;
    this.rock ??= this.hard.slice();
    for (let i = 0; i < this.hard.length; i++) this.hard[i] = this.rock[i] * ease;
    const { n, h, to, order, count, size, dials, up, late, brim, flat, lakes } = this,
      N = n * n,
      was = h.slice(),
      stirs = this.step >= STEPS - LATE;
    if (stirs) for (let i = 0; i < N; i++) up[i] += late[i];
    super.grow(years);
    if (stirs) for (let i = 0; i < N; i++) up[i] -= late[i];
    // carve.js lets every lake silt up alike. But it is the land above that fills it: a wide lake with little land behind it stays.
    for (const l of lakes) {
      const much = clamp((l.fed * YEAR) / (l.all.length * size * size) / 4, 0.12, 2) - 1;
      for (const i of l.all)
        h[i] = min(max(h[i], brim[i]), h[i] + much * min(brim[i] - was[i], 1.2e-4 * years));
    }
    // And a river that comes to a lake cuts no deeper than its water.
    for (let a = 0; a < count; a++) {
      const i = order[a],
        r = to[i];
      if (r >= 0 && flat[r] > was[r] + 0.5 && flat[i] === was[i]) h[i] = max(h[i], min(was[i], flat[r]));
    }
    // Nothing stands steeper than rubble lies: what does, comes down.
    for (let a = 0; a < count; a++) {
      const i = order[a],
        r = to[i];
      if (r >= 0) h[i] = min(h[i], h[r] + 0.62 * size * (abs(r - i) === 1 || abs(r - i) === n ? 1 : 1.4142));
    }
    // The land goes on beyond the edge of the map as it is inside it.
    for (let k = 0; k < n; k++)
      for (const [e, i] of [
        [k, k + n],
        [N - 1 - k, N - 1 - k - n],
        [k * n, k * n + 1],
        [k * n + n - 1, k * n + n - 2],
      ])
        // prettier-ignore
        if (h[i] > 3) h[e] = max(h[e], h[i] - 1.5);
    // The sea comes up when the ice melts, by at most 20 m and no further than was asked for.
    if (this.step >= STEPS - 6) {
      this.high ??= clamp(Float32Array.from(h).sort()[Math.floor(N * clamp(dials.sea, 0, 0.95))], 0, 20);
      this.sea = dials.sea ? this.high * smooth(STEPS - 6, STEPS, this.step) : 0;
    }
    if (this.step % 6 === 0 || this.step >= STEPS - 1) this.weather();
    this.route();
  }
  // An ice age, ten degrees colder: snow that never melts slides down the valleys and digs them out, deepest just before it melts away.
  // So a hollow is left where a valley opens, and fills with water. In a warm land there is no ice, and hardly a lake.
  #freeze() {
    const { n, order, count, to, mm, cold, ice, h, sea } = this;
    const acre = (this.size / 100) ** 2;
    ice.fill(0);
    for (let a = count - 1; a >= 0; a--) {
      const i = order[a],
        t = cold[i] - 10;
      ice[i] = max(0, ice[i] + acre * (t < 0 ? (mm[i] / 1000) * min(1, -t / 5) : -1.3 * t));
      if (to[i] >= 0) ice[to[i]] += ice[i];
    }
    const deep = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) deep[i] = ice[i] > 30 ? min(150, 3.1 * sqrt(ice[i])) : 0;
    const wide = soft(deep, n, 2);
    for (let i = 0; i < n * n; i++) if (h[i] > sea) h[i] -= 0.8 * wide[i];
    this.route();
  }
  // ---------------------------------------------------------------- what comes of it
  settle() {
    const { n, h, brim, to, order, count, q, mm, dry, cold, size, seed } = this,
      N = n * n,
      s = seed * 7;
    // What the hollows hold in the end: water, or where the sun takes it all, a floor of salt. One without a way out is an end for its rivers.
    const pool = (this.pool = new Uint8Array(N)), // 1 lake, 2 salt, 3 a salt lake
      { flat, ocean, lakes } = this,
      ends = [];
    for (const l of lakes) {
      if (l.all.length < 3) continue;
      const deep = l.all.filter(c => flat[c] > h[c] + (l.runs ? 1.5 : 0.7));
      if (l.runs) for (const c of deep) pool[c] = deep.length > 2 ? 1 : 0;
      else {
        const floor = h[l.all[0]];
        l.wet = deep.length > 2;
        for (const c of l.all) if (l.wet ? flat[c] > h[c] : h[c] < floor + 1) pool[c] = l.wet ? 3 : 2;
        // a dent that dries up in summer is no salt flat
        const salty = l.all.filter(c => pool[c]),
          c0 = l.all[0];
        if (salty.length < 6 || mm[c0] > 0.5 * dry[c0])
          for (const c of salty) if (!l.wet || salty.length < 6) pool[c] = 0;
        if (l.wet && pool[c0])
          for (const c of l.all) if (!pool[c] && h[c] < l.high + 1 && mm[c] < 0.4 * dry[c]) pool[c] = 2;
        l.ends = pool[c0] > 0; // or it is only a dent that dries up
        if (l.ends) ends.push(l);
      }
    }
    if (ends.length) this.#ends(ends);
    // How far above the water it drains to, how steep, and how big that water is.
    const over = (this.over = new Float32Array(N).fill(99)),
      by = (this.by = new Float32Array(N)),
      steep = (this.steep = new Float32Array(N)),
      wild = (this.trees = new Float32Array(N)),
      moist = (this.moist = new Float32Array(N)), // rain against drying, with what the ground water adds
      soil = (this.soil = new Float32Array(N)),
      cover = (this.cover = new Uint8Array(N));
    for (let a = 0; a < count; a++) {
      const i = order[a],
        r = to[i];
      if (pool[i] > 1)
        by[i] = 0; // nothing drinks salt
      else if (q[i] > 0.03 || pool[i] === 1 || r < 0) {
        over[i] = 0;
        by[i] = pool[i] === 1 ? 1 : q[i];
      } else {
        over[i] = ocean[r] || pool[r] > 1 ? 99 : over[r] + max(0, flat[i] - flat[r]);
        by[i] = by[r];
      }
    }
    for (let i = 0; i < N; i++) {
      const x = i % n,
        y = (i / n) | 0;
      if (x && y && x < n - 1 && y < n - 1)
        steep[i] = hypot(h[i + 1] - h[i - 1], h[i + n] - h[i - n]) / (2 * size);
    }
    for (let i = 0; i < N; i++) {
      const x = i % n,
        y = (i / n) | 0;
      if (ocean[i]) {
        cover[i] = COVER.sea;
        continue;
      }
      if (pool[i]) {
        cover[i] = pool[i] === 2 ? COVER.salt : COVER.lake;
        continue;
      }
      const t = cold[i],
        // some rock holds water and some lets it through
        rock = 1 + 0.16 * noise(x / 17, y / 17, s + 20) + 0.09 * noise(x / 5, y / 5, s + 21),
        ground = 0.75 * smooth(7, 1, over[i]) * smooth(0.02, 0.3, by[i]) * smooth(0.05, 0.01, steep[i]),
        m = (moist[i] = (mm[i] / max(60, dry[i])) * rock * (1 - 0.35 * smooth(0.25, 0.7, steep[i])) + ground),
        bare = smooth(0.62, 0.95, steep[i] + 0.12 * noise(x / 3, y / 3, s + 22)),
        cool = smooth(1.6, 3.6, t + 0.6 * noise(x / 6, y / 6, s + 23)), // above that no tree gets through a summer
        wood = (wild[i] = smooth(0.42, 0.8, m) * cool * (1 - bare));
      // what a field gives; beside a river that runs through dry land people lead its water onto the ground
      const led = m + 0.6 * smooth(14, 5, over[i]) * smooth(0.02, 0.1, by[i]) * smooth(0.12, 0.04, steep[i]);
      soil[i] = clamp(
        smooth(0.18, 0.62, led) *
          (1 - 0.35 * smooth(1.5, 3.2, m)) *
          smooth(3, 8, t) *
          smooth(0.22, 0.04, steep[i]) *
          (0.72 + 0.4 * smooth(9, 1, over[i])),
        0,
        1,
      );
      cover[i] =
        t < -1.5 || (t < 0.8 && steep[i] < 0.5 && mm[i] > 900) ? COVER.snow
        : bare > 0.5 ? COVER.rock
        : m > 0.7 && by[i] > 0.02 && t > 1 && over[i] < 1.2 + 1.6 * m && steep[i] < 0.004 + 0.005 * m ? COVER.marsh
        : wood > 0.5 ? (t < 7 ? COVER.pine : COVER.leaf)
        : t < 2.8 && m > 0.3 ? COVER.heath
        : m < 0.2 ? (steep[i] + 0.02 * noise(x / 4, y / 4, s + 24) < 0.05 ? COVER.sand : COVER.stone)
        : m < 0.45 ? COVER.steppe
        : COVER.grass; // prettier-ignore
      if (cover[i] === COVER.marsh) {
        wild[i] *= 0.25;
        soil[i] *= 0.35;
      }
    }
    return this;
  }
  // Rivers that never reach the sea: inside such a hollow they run to what water or salt is left at the bottom, not to the edge it never fills to.
  #ends(ends) {
    const { n, h, to, q, wet, size, order, count, dirs, pool, pool_: of } = this;
    for (const l of ends) {
      const id = of[l.all[0]],
        sink = l.all.filter(c => (l.wet ? pool[c] === 3 : pool[c])),
        done = new Set(sink),
        heap = [];
      for (const c of sink) to[c] = -1;
      // from the bottom up, always the lowest ground next to what is done (l.all is sorted, so a simple sweep would leave gaps)
      const push = v => {
          let k = heap.push(v) - 1;
          while (k && heap[(k - 1) >> 1][0] > v[0]) ((heap[k] = heap[(k - 1) >> 1]), (k = (k - 1) >> 1));
          heap[k] = v;
        },
        pop = () => {
          const t = heap[0],
            v = heap.pop();
          if (!heap.length) return t;
          let k = 0;
          for (;;) {
            let d = 2 * k + 1;
            if (d >= heap.length) break;
            if (d + 1 < heap.length && heap[d + 1][0] < heap[d][0]) d++;
            if (heap[d][0] >= v[0]) break;
            heap[k] = heap[d];
            k = d;
          }
          heap[k] = v;
          return t;
        },
        look = (c, v) => {
          for (const d of dirs) {
            const o = c + d;
            if (of[o] !== id || done.has(o) || abs((o % n) - (c % n)) > 1) continue;
            done.add(o);
            to[o] = c;
            push([max(v, h[o]), o]);
          }
        };
      for (const c of sink) look(c, h[c]);
      while (heap.length) {
        const [v, c] = pop();
        look(c, v);
      }
    }
    // the order and the flow once more, from the springs down
    const into = new Uint8Array(n * n),
      on = new Uint8Array(n * n),
      run = [];
    for (let a = 0; a < count; a++) on[order[a]] = 1;
    // a lake that runs over does so in one place, whichever of its squares touch lower ground
    const next = i => {
      const l = this.lakes[of[i] - 1];
      return l && !l.ends && i !== l.mouth && of[to[i]] !== of[i] ? l.mouth : to[i];
    };
    for (let a = 0; a < count; a++) if (next(order[a]) >= 0) into[next(order[a])]++;
    for (let a = 0; a < count; a++) if (!into[order[a]]) run.push(order[a]);
    const keep = new Map(this.lakes.filter(l => !l.ends).map(l => [l.mouth, l]));
    q.fill(0);
    for (let k = 0; k < run.length; k++) {
      const i = run[k],
        r = next(i),
        l = keep.get(i);
      q[i] += (wet[i] * size * size) / YEAR;
      if (l) q[i] = max(0, q[i] - max(0, l.fed - l.out));
      if (r < 0) continue;
      q[r] += q[i];
      if (!--into[r] && !this.ocean[r] && on[r]) run.push(r);
    }
    for (let k = 0; k < run.length; k++) order[k] = run[run.length - 1 - k];
    this.count = run.length;
  }
  // How much of the dry land each kind covers, 0 to 1, by name; and water by itself, of the whole map.
  shares() {
    const o = Object.fromEntries(Object.keys(COVER).map(k => [k, 0])),
      names = Object.keys(COVER);
    for (const c of this.cover) o[names[c]]++;
    const water = o.sea + o.lake,
      land = max(1, this.cover.length - water);
    for (const k of names) o[k] /= k === 'sea' || k === 'lake' ? this.cover.length : land;
    return o;
  }
}
const CUT = 0.34,
  PUSH = 1.25, // millimetres a year at the most
  LATE = 12, // steps, so about half a million years
  SINK = 0.85, // millimetres a year in the middle of a crack
  SWELL = 0.13,
  START = 0.96, // how full of water the air is when it comes in
  DRYING = 6; // how much less it rains out of air that is less than full
// What runs off, out of so much rain where so much could dry.
export const left = (mm, dry) => (dry <= 0 ? mm : mm - mm / sqrt(1 + (mm / dry) ** 2));
// Each value the mean of those round it, three times over, so that it comes out round.
function soft(a, n, r, f = v => v) {
  let A = Float32Array.from(a, f),
    B = new Float32Array(n * n);
  for (let k = 0; k < 3; k++) {
    for (let j = 0; j < n; j++) {
      let s = 0;
      const o = j * n,
        g = x => A[o + clamp(x, 0, n - 1)];
      for (let x = -r; x <= r; x++) s += g(x);
      for (let x = 0; x < n; x++) {
        B[x * n + j] = s / (2 * r + 1); // turned over, so the second time does the other way
        s += g(x + r + 1) - g(x - r);
      }
    }
    [A, B] = [B, A];
    for (let j = 0; j < n; j++) {
      let s = 0;
      const o = j * n,
        g = x => A[o + clamp(x, 0, n - 1)];
      for (let x = -r; x <= r; x++) s += g(x);
      for (let x = 0; x < n; x++) {
        B[x * n + j] = s / (2 * r + 1);
        s += g(x + r + 1) - g(x - r);
      }
    }
    [A, B] = [B, A];
  }
  return A;
}

// A land of any of the SIZES, a step at a time: each time it hands over the land as it is. A wide one starts in squares four times as wide.
export function* growing(seed, dials = {}, km = 25) {
  const { n, size } = SIZES[km],
    much = n > 400 ? 4 : 1;
  let g = new Ground(seed, dials, { n: n / much, size: size * much });
  while (g.step < STEPS) {
    if (much > 1 && (g.step === 54 || g.step === 74)) g = g.finer();
    g.grow();
    yield g;
  }
}
export function whole(seed, dials, km) {
  let g;
  for (g of growing(seed, dials, km));
  return g.settle();
}
