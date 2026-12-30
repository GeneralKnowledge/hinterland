// Ground to walk on, out of a grown land (grown/). The map says how high, how wet and how overgrown each square of 100 m is and where its water
// goes; here every place in between gets a height, rivers get banks and a bed, and roads and fields wear the ground. Nothing is placed: it all
// follows from the squares, so what one walks past is what the map shows.
import { noise, smooth, lerp, hash } from 'base/random.js';
import { far } from 'base/lanes.js';
import { growing, STEPS } from 'grown/js/ground.js';
import { COVER } from 'grown/js/cover.js';
import { begin, places, roads, SPAN } from 'grown/js/people.js';

const { min, max, abs, hypot, sqrt, floor } = Math,
  LEAST = 0.015, // m³/s: a brook one can step over
  STRIP = 8; // pieces to a square's length of river
export const out = { h: 0, rock: 0, hue: 0, water: -Infinity };
export let land = null; // { g, n, size, half, towns, name(x, z) }
let wet, dry, wood, stone, marsh, main, field, ways, segs, tracks, near, s7, n, C, half, sea, H;

// ------------------------------------------------------------------ making it
// tell(words, land): called now and then while it grows.
export async function make({ seed = 5, km = 60, dials = {} } = {}, tell = () => {}) {
  const rest = () => new Promise(r => setTimeout(r));
  let g,
    t = performance.now();
  for (g of growing(seed, dials, km))
    if (performance.now() - t > 250) {
      tell(`Rain carves the land: ${((g.step / STEPS) * 3.6).toFixed(1)} million years`, g);
      await rest();
      t = performance.now();
    }
  g.settle();
  const y = begin(g);
  for (let k = 0; k < SPAN; k++) {
    y.step();
    if (performance.now() - t < 250) continue;
    tell(`People settle: year ${y.y}`, g);
    await rest();
    t = performance.now();
  }
  take(g, places(y.s), roads(y.film), y.field);
  return land;
}
export function take(g, towns, worn, fields) {
  ({ n, h: H, sea } = g);
  C = g.size;
  half = (n * C) / 2;
  s7 = g.seed * 7;
  const N = n * n,
    { cover, moist, trees, q, to, ocean, pool } = g;
  wet = new Uint8Array(N); // 1 the sea, 2 a lake
  dry = new Float32Array(N);
  wood = new Float32Array(N);
  stone = new Float32Array(N);
  marsh = new Float32Array(N);
  main = new Int32Array(N).fill(-1); // where the most of a river's water comes from
  near = new Uint8Array(N); // 1 a river, 2 a road in this square or one beside it
  ways = new Map();
  segs = new Map();
  tracks = new Map();
  field = fields;
  for (let i = 0; i < N; i++) {
    wet[i] = ocean[i] ? 1 : pool[i] === 1 || pool[i] === 3 ? 2 : 0;
    const c = cover[i];
    dry[i] = c === COVER.sand || c === COVER.stone || c === COVER.salt ? 1 : c === COVER.steppe ? 0.25 + 0.6 * smooth(0.42, 0.2, moist[i]) : 0;
    wood[i] = wet[i] ? 0 : trees[i];
    stone[i] = c === COVER.stone ? 0.5 : c === COVER.rock ? 0.75 : 0;
    marsh[i] = c === COVER.marsh ? 1 : 0;
  }
  land = { g, n, size: C, half, towns: [] };
  const mark = (i, v) => {
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (i + a + b * n >= 0 && i + a + b * n < N) near[i + a + b * n] |= v;
  };
  for (let i = 0; i < N; i++) {
    const r = to[i];
    if (r >= 0 && !wet[r] && q[i] >= LEAST && (main[r] < 0 || q[i] > q[main[r]])) main[r] = i;
    if (q[i] >= LEAST && !wet[i]) mark(i, 1);
  }
  const step = [1, n, n + 1, n - 1];
  for (const [e, v] of worn) {
    const a = e >> 2,
      b = a + step[e & 3];
    if (v < 1 || (wet[a] && wet[b])) continue;
    for (const [i, j] of [[a, b], [b, a]]) (ways.get(i) ?? ways.set(i, []).get(i)).push([j, v]); // prettier-ignore
    mark(a, 2);
    mark(b, 2);
  }
  land.towns = towns.map(p => ({ ...p, x: ((p.at % n) + 0.5) * C - half, z: (((p.at / n) | 0) + 0.5) * C - half, r: p.small ? 14 : 16 + 4.2 * sqrt(p.n) }));
  land.near = new Map(); // towns by square of 800 m
  for (const p of land.towns) {
    const k = floor(p.x / 800) + ',' + floor(p.z / 800);
    (land.near.get(k) ?? land.near.set(k, []).get(k)).push(p);
  }
}
export function townsNear(x, z, r) {
  const l = [];
  for (let i = floor((x - r) / 800); i <= floor((x + r) / 800); i++)
    for (let j = floor((z - r) / 800); j <= floor((z + r) / 800); j++) for (const p of land.near.get(i + ',' + j) ?? []) if (hypot(p.x - x, p.z - z) < r) l.push(p);
  return l;
}

// ------------------------------------------------------------------ between the squares
const at = v => max(0, min(n - 1, v)),
  square = (x, z) => at(floor((z + half) / C)) * n + at(floor((x + half) / C)),
  W = [0, 0, 0, 0],
  V = [0, 0, 0, 0],
  bend = (w, t) => {
    const u = 1 - t;
    w[0] = (u * u * u) / 6;
    w[1] = (3 * t * t * t - 6 * t * t + 4) / 6;
    w[2] = (3 * u * u * u - 6 * u * u + 4) / 6;
    w[3] = (t * t * t) / 6;
  };
// Round, without a crease from one square to the next.
function round(A, x, z) {
  const u = (x + half) / C - 0.5,
    v = (z + half) / C - 0.5,
    i = floor(u),
    j = floor(v);
  bend(W, u - i);
  bend(V, v - j);
  let s = 0;
  for (let b = 0; b < 4; b++) {
    const o = at(j + b - 1) * n;
    s += V[b] * (W[0] * A[o + at(i - 1)] + W[1] * A[o + at(i)] + W[2] * A[o + at(i + 1)] + W[3] * A[o + at(i + 2)]);
  }
  return s;
}
function flat(A, x, z) {
  const u = (x + half) / C - 0.5,
    v = (z + half) / C - 0.5,
    i = floor(u),
    j = floor(v),
    a = u - i,
    b = v - j,
    o = at(j) * n,
    p = at(j + 1) * n,
    I = at(i),
    K = at(i + 1);
  return (A[o + I] * (1 - a) + A[o + K] * a) * (1 - b) + (A[p + I] * (1 - a) + A[p + K] * a) * b;
}
// The middle of a square, a little off, and the way everything that runs through the land wanders: the same shift for the same place.
const mid = i => [((i % n) + 0.5 + 0.5 * (hash(i, 1, 9) - 0.5)) * C - half, (((i / n) | 0) + 0.5 + 0.5 * (hash(i, 2, 9) - 0.5)) * C - half],
  stray = (x, z, k) => [x + k * (16 * noise(x / 95, z / 95, s7 + 80) + 5 * noise(x / 31, z / 31, s7 + 81)), z + k * (16 * noise(x / 95, z / 95, s7 + 82) + 5 * noise(x / 31, z / 31, s7 + 83))];

// ------------------------------------------------------------------ rivers
const wide = q => max(0.7, 1.36 * sqrt(9 * q)), // half of it
  level = i => (wet[i] === 1 ? sea : land.g.flat[i]);
// The pieces of river in a square: { x, z, y, w, ex, ez, ey, ew } from one end to the other; `line` keeps those together that make one reach.
export function reaches(i) {
  let l = segs.get(i);
  if (l) return l;
  l = [];
  segs.set(i, l);
  const { q, to } = land.g;
  if (q[i] < LEAST || wet[i] || to[i] < 0) return l;
  const line = f => {
      const p = [];
      for (let k = 0; k <= STRIP; k++) {
        const [x, z, y, w] = f(k / STRIP),
          [X, Z] = stray(x, z, 1);
        p.push([X, Z, y, w]);
      }
      l.push(p);
    },
    P = mid(i),
    r = to[i],
    R = mid(r),
    half_ = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    y1 = level(i),
    y2 = wet[r] ? level(r) : (y1 + level(r)) / 2,
    end = wet[r] ? R : half_(P, R),
    w1 = wide(q[i]),
    w2 = wet[r] ? w1 * 1.3 : (w1 + wide(q[r])) / 2;
  const m = main[i],
    from = m >= 0 ? half_(mid(m), P) : P,
    y0 = m >= 0 ? (wet[m] ? level(m) : (level(m) + y1) / 2) : y1,
    w0 = m >= 0 && !wet[m] ? (wide(q[m]) + w1) / 2 : m >= 0 ? w1 : 0.3;
  line(t => {
    const a = (1 - t) ** 2,
      b = 2 * t * (1 - t),
      c = t * t;
    return [a * from[0] + b * P[0] + c * end[0], a * from[1] + b * P[1] + c * end[1], t < 0.5 ? lerp(y0, y1, t * 2) : lerp(y1, y2, t * 2 - 1), t < 0.5 ? lerp(w0, w1, t * 2) : lerp(w1, w2, t * 2 - 1)];
  });
  // those that join it here
  for (const d of land.g.dirs) {
    const j = i + d;
    if (j < 0 || j >= n * n || j === m || to[j] !== i || q[j] < LEAST) continue;
    const a = half_(mid(j), P),
      e = half_(half_(from, P), half_(P, end)), // where the bend of the greater one really passes
      ya = wet[j] ? level(j) : (level(j) + y1) / 2,
      wa = wet[j] ? wide(q[j]) : (wide(q[j]) + w1) / 2;
    line(t => [lerp(a[0], e[0], t), lerp(a[1], e[1], t), lerp(ya, y1, t), min(wa, wide(q[j]) * 1.2)]);
  }
  return l;
}
function paths(i) {
  let l = tracks.get(i);
  if (l) return l;
  l = [];
  tracks.set(i, l);
  const P = mid(i);
  for (const [j, v] of ways.get(i) ?? []) {
    const R = mid(j),
      p = [];
    for (let k = 0; k <= 4; k++) p.push([...stray(lerp(P[0], R[0], k / 8), lerp(P[1], R[1], k / 8), 0.8), v]);
    l.push(p);
  }
  return l;
}
// The nearest piece of any line in the squares round a place: how far (D), and how far along it (T) between which two points (A, B).
// Y, W: height and width of it, with every other piece near by having a small say, so that between two streams on a slope there is no step.
let D = 1e9,
  T = 0,
  Y = 0,
  WD = 0,
  A = null,
  B = null;
function nearest(of, x, z) {
  D = 1e9;
  let sum = 0,
    ys = 0,
    ws = 0;
  const i = floor((x + half) / C),
    j = floor((z + half) / C);
  for (let b = max(0, j - 1); b <= min(n - 1, j + 1); b++)
    for (let a = max(0, i - 1); a <= min(n - 1, i + 1); a++)
      for (const p of of(b * n + a))
        for (let k = 1; k < p.length; k++) {
          const s = p[k - 1],
            e = p[k],
            dx = e[0] - s[0],
            dz = e[1] - s[1],
            t = max(0, min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))),
            d = hypot(x - s[0] - dx * t, z - s[1] - dz * t);
          if (d < D) ((D = d), (T = t), (A = s), (B = e));
          if (d > 91) continue;
          const m = ((1 - d / 92) / (d * d + 3)) ** 2;
          sum += m;
          ys += m * (s[2] + (e[2] - s[2]) * t);
          ws += m * (s[3] + (e[3] - s[3]) * t);
        }
  Y = ys / sum;
  WD = ws / sum;
}
// ------------------------------------------------------------------ one place
export function sample(x, z) {
  const i = square(x, z),
    ground = round(H, x, z),
    e = 40 * noise(x / 210, z / 210, s7 + 84) + 14 * noise(x / 47, z / 47, s7 + 85), // no edge runs along a row of squares
    f = 40 * noise(x / 210, z / 210, s7 + 86) + 14 * noise(x / 47, z / 47, s7 + 87);
  let h = ground,
    off = 1e9, // how far the nearest still water is, in squares
    arid = smooth(0.12, 0.9, flat(dry, x + e, z + f)),
    trees = flat(wood, x + e, z + f),
    bare = flat(stone, x + e, z + f),
    damp = flat(marsh, x + e, z + f),
    worn = 0,
    mud = 0,
    water = -Infinity,
    calm = 1; // how much of its own small shape the ground keeps here
  // still water: the level of the lake in this square or the next one
  for (let b = -1; b < 2; b++)
    for (let a = -1; a < 2; a++) {
      const k = i + a + b * n;
      if (k < 0 || k >= n * n || !wet[k]) continue;
      water = max(water, level(k));
      const u = (x + half) / C,
        v = (z + half) / C;
      off = min(off, hypot(max(0, (k % n) - u, u - (k % n) - 1), max(0, ((k / n) | 0) - v, v - ((k / n) | 0) - 1)));
    }
  if (water > -1e8) {
    calm = lerp(0.12, 1, smooth(0.5, 14, h - water + 16 * smooth(0.5, 0.98, off)));
    mud = smooth(1.3, 0.1, h - water);
  }
  D = 1e9;
  const eye = far.eye;
  let bank = 1;
  if (near[i] & 1) {
    nearest(reaches, x, z);
    if (D < 91) {
      const y = Y,
        w = WD,
        cut = max(0, h - y),
        reach = min(76, 9 + 2 * w + 1.5 * cut),
        k = smooth(w + 1, w + reach, D);
      bank = k;
      h = lerp(y + 0.55, h, k * k * 0.6 + k * 0.4);
      if (h < y + 0.35) h = lerp(y + 0.35, h, smooth(w + 6, w + 40, D));
      calm *= smooth(w + 1, w + 26, D);
      if (D < w + 3.5) {
        const deep = min(2.6, 0.35 + 0.55 * w ** 0.6);
        h = lerp(h, y - deep, smooth(w + 1.6, w * 0.35, D));
        mud = max(mud, smooth(w + 3.4, w - 0.4, D + 0.8 * noise(x / 4, z / 4, 40)));
        water = max(water, y);
      }
      arid *= smooth(w + 5, w + 60 + 25 * w, D + e * 0.5); // it waters its own banks
      if (arid < 0.4) trees = max(trees, 0.32 * smooth(w + 60, w + 12, D) * (dry[i] > 0.5 ? 1 : 0));
      trees *= smooth(w + 0.5, w + 5, D);
    }
  }
  // the shape of the ground between the squares: the steeper the land, the rougher
  const u = 40,
    lean = hypot(round(H, x + u, z) - ground, round(H, x, z + u) - ground) / u,
    rough = smooth(0.1, 0.65, lean) * calm;
  if (rough > 0) {
    const r1 = 1 - 2 * abs(noise(x / 130, z / 130, s7 + 88)),
      r2 = 1 - 2 * abs(noise(x / 48, z / 48, s7 + 89));
    h += rough * (13 * r1 + 4.6 * r2 - 5);
    if (!eye) h += rough * 1.5 * noise(x / 15, z / 15, s7 + 90);
    bare = max(bare, 0.62 * smooth(0.62, 0.95, lean + 0.2 * r1 + 0.12 * r2));
  }
  h += calm * (1 - arid) * 1.6 * noise(x / 74, z / 74, s7 + 91);
  if (!eye) h += (0.2 * noise(x / 6.3, z / 6.3, 37) + 0.32 * noise(x / 17, z / 17, 38)) * (0.25 + 0.75 * calm);
  // sand lies in dunes across the wind, highest where it is level
  if (arid > 0.3 && bare < 0.4) {
    const a = (land.g.dials.wind * Math.PI) / 180,
      wx = -Math.sin(a),
      wz = Math.cos(a),
      k = smooth(0.4, 1, arid) * smooth(0.3, 0.08, lean) * smooth(0.34, 0.05, bare) * calm;
    if (k > 0) {
      const p = x * wx + z * wz,
        o = 1.1 * noise(x / 420, z / 420, s7 + 92),
        big = dune(p / 230 + 1.6 * o + 0.35 * noise(x / 150, z / 150, s7 + 93), 0.2);
      h += k * (big * 19 * (0.35 + 0.65 * smooth(-0.35, 0.4, noise(x / 900, z / 900, s7 + 94))) - 3);
      if (!eye) h += k * 1.7 * dune(p / 31 + 0.8 * noise(x / 60, z / 60, s7 + 95) + o, 0.26);
    }
  }
  if (near[i] & 2 && !eye) {
    nearest(paths, x, z);
    if (D < 9) {
      const v = A[2],
        k = smooth(0.7 + 0.45 * v, 0.2, D + 0.6 * noise(x / 5, z / 5, 33));
      worn = 0.24 * k * (0.6 + 0.2 * v);
      trees *= smooth(1.5, 6, D);
    }
  }
  // where people live: trodden earth, and the fields they work
  if (!eye || trees > 0.1)
    for (const p of townsNear(x, z, 260)) {
      const d = hypot(p.x - x, p.z - z) + 9 * noise(x / 23, z / 23, 35);
      trees *= smooth(p.r + 6, p.r + 70, d);
      if (d < p.r + 12) worn = max(worn, 0.24 * smooth(p.r + 10, p.r * 0.6, d) * smooth(-0.25, 0.25, noise(x / 11, z / 11, 36) + 0.12));
    }
  if (field?.[i] && !wet[i] && bank > 0.5) {
    const a = ((x + half) / C) % 1,
      b = ((z + half) / C) % 1,
      m = min(a, b, 1 - a, 1 - b) * C + 2.5 * noise(x / 19, z / 19, 39);
    trees *= smooth(9, 2, m);
    if (m > 6) worn = max(worn, 0.16 * smooth(6, 7.5, m));
    arid *= smooth(14, 2, m);
  }
  if (damp > 0.2) {
    // hummocks and shallow pools
    const v = noise(x / 9, z / 9, 346) + 0.5 * noise(x / 3.7, z / 3.7, 347);
    h += damp * calm * 0.35 * v;
    mud = max(mud, damp * lerp(0.05, 0.4, smooth(0.1, -0.5, v)));
  }
  if (h < water + 0.1) trees = 0;
  out.water = h < water ? water : -Infinity;
  worn *= 1 - mud;
  bare *= 1 - mud;
  mud *= 1 - arid;
  // what the drawing asks (hinterland/js/shade.js): hue above 0 is how thick the wood is, below 0 how much of the ground is sand, and which sand
  out.hue = arid > 0.05 ? -arid * (1 + 0.45 + 0.3 * noise(x / 700, z / 700, s7 + 96)) : max(0, min(1, trees));
  out.rock = mud > 0.02 && mud > worn && mud > bare ? -mud : max(worn, bare > 0.12 ? bare : 0);
  return (out.h = h);
}
function dune(u, lee) {
  const f = u - floor(u),
    k = 1 - lee;
  return f < k ? 0.36 * (1 - Math.cos((Math.PI * f) / k)) + (0.28 * f) / k : ((1 - f) / lee) ** 1.12;
}
export function water(x, z) {
  sample(x, z);
  return out.water;
}
// How far the nearest river is, and how wide: { d, w, y }, or null.
export function river(x, z) {
  if (!(near[square(x, z)] & 1)) return null;
  nearest(reaches, x, z);
  return D < 91 ? { d: D, w: WD, y: Y } : null;
}
export const squareAt = square;
export const isWet = i => wet[i];
export const levelOf = level;
export const coldAt = (x, z) => land.g.cold[square(x, z)];
export const kindAt = (x, z) => land.g.cover[square(x, z)];
