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
export const DIALS = { rain: 0.54, warm: 18, wind: 270, high: 1, sea: 0.12, lie: 'today' };
// Each line: from, to (-1 to 1 across the map, v to the south), how high at either end, how wide. slope: which way the whole land leans to the sea.
const LIES = {
  // two ranges with a valley between them that opens to the south, and the eastern one goes on, lower
  today: () => ({ slope: [0.05, 1], lines: [[-0.2, -0.85, -0.17, 0.02, 1, 0.8, 0.11], [0.17, -1, 0.14, 0.12, 1, 1, 0.115], [0.14, 0.12, 0.06, 0.95, 1, 0.7, 0.095]] }), // prettier-ignore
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

export class Ground extends Land {
  constructor(seed = 1, dials = {}, { n = 250, size = 100 } = {}) {
    super(seed, { n, size });
    const N = n * n;
    this.dials = { ...DIALS, ...dials };
    this.mm = new Float32Array(N); // rain in a year
    this.cold = new Float32Array(N); // degrees, the mean of a year
    this.dry = new Float32Array(N); // what the warmth could dry out in a year, mm
    this.ice = new Float32Array(N); // how thick the ice lay in the last ice age
    this.#shape();
    this.ready = true;
    this.weather();
    this.route();
  }
  // ---------------------------------------------------------------- the rock
  #shape() {
    const { n, h, up, hard, seed, dials } = this,
      s = seed * 7,
      { slope, lines } = LIES[dials.lie](seed),
      raw = new Float32Array(n * n);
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
        raw[i] = lean + 0.34 * a + 0.17 * b + 0.05 * c + 0.9 * push;
        up[i] = max(0, push);
        // beds of harder and softer rock, tilted
        hard[i] = 6e-6 * (1 + 0.45 * sin((x * 9 + y * 5 + 1.6 * b) * 2.2) + 0.35 * (hash(j, k, s + 5) - 0.5));
      }
    const level = Float32Array.from(raw).sort()[Math.floor(n * n * clamp(dials.sea, 0, 0.95))] - (dials.sea ? 0 : 0.1);
    for (let i = 0; i < n * n; i++) {
      const in_ = raw[i] - level,
        x = i % n,
        y = (i / n) | 0,
        b = noise((0.8 * x + 0.6 * y) / 27, (0.8 * y - 0.6 * x) / 27, s + 2) + 0.5 * noise(x / 9, y / 9, s + 10);
      h[i] = in_ > 0 ? 4 + 55 * smooth(0, 1.6, in_) + 500 * dials.high * up[i] * (0.8 + 0.5 * noise(x / 6, y / 6, s + 9)) + 9 * hash(x, y, s) : max(-120, in_ * 190 - 5);
      up[i] = in_ > 0 ? 1e-3 * ((0.014 + 0.02 * smooth(0, 0.8, in_) * (1 + b)) * (0.25 + 0.75 * min(1, dials.high)) + PUSH * dials.high * up[i]) : 0;
    }
    this.start = h.slice();
  }
  // ---------------------------------------------------------------- the weather
  // Air holds less water the higher it has to climb. What it cannot hold falls, so behind a range it comes down dry; over the sea it drinks again.
  weather() {
    const { n, h, sea, mm, cold, dry, dials } = this,
      N = n * n,
      even = soft(h, n, 3, (v, i) => max(sea, h[i]));
    mm.fill(0);
    // most days it blows from where it is set to, on others from a little to either side
    for (const [turn, share] of [[-28, 0.25], [0, 0.5], [28, 0.25]]) this.#blow(dials.wind + turn, share, even); // prettier-ignore
    const fall = soft(mm, n, 4);
    for (let i = 0; i < N; i++) {
      mm[i] = fall[i];
      cold[i] = dials.warm - 0.0065 * max(0, h[i] - sea);
      dry[i] = 58.93 * clamp(cold[i], 0, 30);
    }
  }
  #blow(from, share, even) {
    const { n, mm, dials, sea, h, size } = this,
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
      put = (s, r) => [n / 2 + (s - M / 2) * dx - (r - M / 2) * dy, n / 2 + (s - M / 2) * dy + (r - M / 2) * dx];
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
        const wet = at(h, x, y) <= sea; // beyond the edge of the map the land, or the sea, goes on as it is at the edge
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
        mm[i] += share * ((falls[q] * (1 - v) + falls[q + 1] * v) * (1 - u) + (falls[q + M] * (1 - v) + falls[q + M + 1] * v) * u);
      }
  }
  // Water finds its way as in carve.js, but only what the sun and the plants leave over runs off.
  route() {
    super.route();
    if (!this.ready) return;
    const { order, count, to, q, wet, mm, dry, size } = this;
    q.fill(0);
    for (let a = 0; a < count; a++) {
      const i = order[a];
      wet[i] = left(mm[i], dry[i]) / 1000;
      q[i] = (wet[i] * size * size) / YEAR;
    }
    for (let a = count - 1; a >= 0; a--) {
      const i = order[a];
      if (to[i] >= 0) q[to[i]] += q[i];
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
    super.grow(years);
    const { n, h, to, order, count, size, dials } = this,
      N = n * n;
    // Nothing stands steeper than rubble lies: what does, comes down.
    for (let a = 0; a < count; a++) {
      const i = order[a],
        r = to[i];
      if (r >= 0) h[i] = min(h[i], h[r] + 0.62 * size * (abs(r - i) === 1 || abs(r - i) === n ? 1 : 1.4142));
    }
    // The land goes on beyond the edge of the map as it is inside it.
    for (let k = 0; k < n; k++)
      for (const [e, i] of [[k, k + n], [N - 1 - k, N - 1 - k - n], [k * n, k * n + 1], [k * n + n - 1, k * n + n - 2]]) // prettier-ignore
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
    ice.fill(0);
    for (let a = count - 1; a >= 0; a--) {
      const i = order[a],
        t = cold[i] - 10;
      ice[i] = max(0, ice[i] + (t < 0 ? (mm[i] / 1000) * min(1, -t / 5) : -1.3 * t));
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
    const { n, h, sea, brim, to, order, count, q, mm, dry, cold, size, seed } = this,
      N = n * n,
      s = seed * 7;
    // A lake lives if more runs in than the sun takes off it; if not, only salt is left on its bed.
    const pool = (this.pool = new Uint8Array(N)), // 1 lake, 2 salt
      seen = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (seen[i] || h[i] <= sea || brim[i] < h[i] + 1.5) continue;
      const all = [i];
      seen[i] = 1;
      let most = 0,
        sun = 0;
      for (let k = 0; k < all.length; k++) {
        const c = all[k];
        most = max(most, q[c]);
        sun += (max(0, dry[c] * 1.1 - mm[c]) / 1000) * size * size;
        for (const d of this.dirs) {
          const o = c + d;
          if (o < 0 || o >= N || abs((o % n) - (c % n)) > 1 || seen[o] || h[o] <= sea || brim[o] < h[o] + 1.5) continue;
          seen[o] = 1;
          all.push(o);
        }
      }
      if (all.length < 3) continue;
      const lives = most * YEAR > sun;
      for (const c of all) pool[c] = lives ? 1 : 2;
    }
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
      if (q[i] > 0.03 || pool[i] === 1 || r < 0) {
        over[i] = 0;
        by[i] = pool[i] === 1 ? 1 : q[i];
      } else {
        over[i] = h[r] <= sea ? 99 : over[r] + max(0, brim[i] - brim[r]);
        by[i] = by[r];
      }
    }
    for (let i = 0; i < N; i++) {
      const x = i % n,
        y = (i / n) | 0;
      if (x && y && x < n - 1 && y < n - 1) steep[i] = hypot(h[i + 1] - h[i - 1], h[i + n] - h[i - n]) / (2 * size);
    }
    for (let i = 0; i < N; i++) {
      const x = i % n,
        y = (i / n) | 0;
      if (h[i] <= sea) {
        cover[i] = COVER.sea;
        continue;
      }
      if (pool[i]) {
        cover[i] = pool[i] === 1 ? COVER.lake : COVER.salt;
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
      soil[i] = clamp(smooth(0.18, 0.62, led) * (1 - 0.35 * smooth(1.5, 3.2, m)) * smooth(3, 8, t) * smooth(0.22, 0.04, steep[i]) * (0.72 + 0.4 * smooth(9, 1, over[i])), 0, 1);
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
