// The island between its squares of 100 m: a height for every place, rivers with banks, sand in dunes, and what kind of country it is there. It follows
// from the squares alone, so what one walks past is what the map shows. It has the island in the game's own metres: SEA is where the sea stands.
// The forest and the dry country put their brooks' beds, roads, villages and clearings into this ground themselves (`where.ground`).
import { noise, smooth, lerp, hash } from 'base/random.js';
import { far } from 'base/lanes.js';
import { isle } from './kept.js';

const { min, max, abs, hypot, sqrt, floor, exp } = Math,
  STRIP = 8, // pieces to a square's length of river
  C = 100,
  SEA = -56;
// Where the island lies on the game's map: the old valley opens to the south just above the inland sea, and the coast by Saltwick runs along the
// edge of a square of the forest (weald/js/shire.js), or there would be no village in it.
export const DX = 8840,
  DZ = -2100;
const {
    n,
    h: H,
    flat: F,
    q: Q,
    to: TO,
    wet,
    shore: S,
    trees,
    stone,
    marsh,
    dry,
    sand,
    high,
    dirs,
    seed,
    wind,
  } = isle.of,
  half = (n * C) / 2,
  N = n * n,
  s7 = seed * 7,
  at = v => max(0, min(n - 1, v)),
  U = x => (x - DX + half) / C, // in squares
  V = z => (z - DZ + half) / C;
export const spot = i => [((i % n) + 0.5) * C - half + DX, (((i / n) | 0) + 0.5) * C - half + DZ],
  square = (x, z) => at(floor(V(z))) * n + at(floor(U(x)));
const flow = i => (Q[i] > 0 ? 0.015 * exp(Q[i] - 1) : 0), // m³/s
  wide = q => max(0.8, 1.36 * sqrt(9 * q)), // half of it
  runs = i => Q[i] >= 0.95 && !wet[i] && TO[i] > 0,
  next = i => i + dirs[TO[i] - 1],
  level = i => (wet[i] === 1 ? 0 : H[i] + F[i]) + SEA;
// Where the most of a river's water comes from, and which squares have a river in them or beside them.
const main = new Int32Array(N).fill(-1),
  near = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  if (!runs(i)) continue;
  const r = next(i);
  if (!wet[r] && (main[r] < 0 || Q[i] > Q[main[r]])) main[r] = i;
  for (let b = -1; b < 2; b++)
    for (let a = -1; a < 2; a++) if (i + a + b * n >= 0 && i + a + b * n < N) near[i + a + b * n] = 1;
}
const W = [0, 0, 0, 0],
  X = [0, 0, 0, 0],
  bend = (w, t) => {
    const u = 1 - t;
    w[0] = (u * u * u) / 6;
    w[1] = (3 * t * t * t - 6 * t * t + 4) / 6;
    w[2] = (3 * u * u * u - 6 * u * u + 4) / 6;
    w[3] = (t * t * t) / 6;
  };
// Round, without a crease from one square to the next; and plain, for what need not be.
function round(A, x, z) {
  const u = U(x) - 0.5,
    v = V(z) - 0.5,
    i = floor(u),
    j = floor(v);
  bend(W, u - i);
  bend(X, v - j);
  const a = at(i - 1),
    b = at(i),
    c = at(i + 1),
    d = at(i + 2);
  let s = 0;
  for (let k = 0; k < 4; k++) {
    const o = at(j + k - 1) * n;
    s += X[k] * (W[0] * A[o + a] + W[1] * A[o + b] + W[2] * A[o + c] + W[3] * A[o + d]);
  }
  return s;
}
function plain(A, x, z) {
  const u = U(x) - 0.5,
    v = V(z) - 0.5,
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

// ------------------------------------------------------------------ rivers
const mid = i => {
    const [x, z] = spot(i);
    return [x + 50 * (hash(i, 1, 9) - 0.5), z + 50 * (hash(i, 2, 9) - 0.5)];
  },
  stray = (x, z) => [x + 16 * noise(x / 95, z / 95, s7 + 80) + 5 * noise(x / 31, z / 31, s7 + 81), z + 16 * noise(x / 95, z / 95, s7 + 82) + 5 * noise(x / 31, z / 31, s7 + 83)], // prettier-ignore
  segs = new Map();
// The pieces of river in a square, each a line of [x, z, height of the water, half its width].
export function reaches(i) {
  let l = segs.get(i);
  if (l) return l;
  l = [];
  if (segs.size > 30000) segs.clear();
  segs.set(i, l);
  if (!runs(i)) return l;
  const line = f => {
      const p = [];
      for (let k = 0; k <= STRIP; k++) {
        const [x, z, y, w] = f(k / STRIP);
        p.push([...stray(x, z), y, w]);
      }
      l.push(p);
    },
    halfway = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    P = mid(i),
    r = next(i),
    R = mid(r),
    q = flow(i),
    y1 = level(i),
    y2 = wet[r] ? level(r) : (y1 + level(r)) / 2,
    end = wet[r] ? R : halfway(P, R),
    w1 = wide(q),
    w2 = wet[r] ? w1 * 1.3 : (w1 + wide(flow(r))) / 2,
    m = main[i],
    from = m >= 0 ? halfway(mid(m), P) : P,
    y0 = m >= 0 ? (level(m) + y1) / 2 : y1,
    w0 = m >= 0 ? (wide(flow(m)) + w1) / 2 : 0.3;
  line(t => {
    const a = (1 - t) ** 2,
      b = 2 * t * (1 - t),
      c = t * t;
    return [a * from[0] + b * P[0] + c * end[0], a * from[1] + b * P[1] + c * end[1], t < 0.5 ? lerp(y0, y1, t * 2) : lerp(y1, y2, t * 2 - 1), t < 0.5 ? lerp(w0, w1, t * 2) : lerp(w1, w2, t * 2 - 1)]; // prettier-ignore
  });
  // those that join it here
  for (const d of dirs) {
    const j = i + d;
    if (j < 0 || j >= N || j === m || !runs(j) || next(j) !== i) continue;
    const a = halfway(mid(j), P),
      e = halfway(halfway(from, P), halfway(P, end)); // where the bend of the greater one really passes
    line(t => [
      lerp(a[0], e[0], t),
      lerp(a[1], e[1], t),
      lerp((level(j) + y1) / 2, y1, t),
      wide(flow(j)) * 1.1,
    ]);
  }
  return l;
}
// The nearest water that runs: B.d metres to its middle, at B.x, B.z. Its level and width there, with every other piece near by having a small say, so
// that between two streams on a slope there is no step. null where there is none within 91 m.
const B = { d: 1e9, level: 0, even: 0, w: 0, x: 0, z: 0, pool: 0, fall: 0, cut: 0 };
export function stream(x, z) {
  const i = floor(U(x)),
    j = floor(V(z));
  if (i < 0 || j < 0 || i >= n || j >= n || !near[j * n + i]) return null;
  B.d = 1e9;
  let sum = 0,
    ys = 0,
    ws = 0,
    side = 0;
  for (let b = max(0, j - 1); b <= min(n - 1, j + 1); b++)
    for (let a = max(0, i - 1); a <= min(n - 1, i + 1); a++)
      for (const p of reaches(b * n + a))
        for (let k = 1; k < p.length; k++) {
          const s = p[k - 1],
            e = p[k],
            dx = e[0] - s[0],
            dz = e[1] - s[1],
            t = max(0, min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))),
            u = s[0] + dx * t,
            v = s[1] + dz * t,
            d = hypot(x - u, z - v);
          if (d < B.d) ((B.d = d), (B.x = u), (B.z = v), (side = (x - u) * dz - (z - v) * dx));
          if (d > 91) continue;
          const m = ((1 - d / 92) / (d * d + 3)) ** 2;
          sum += m;
          ys += m * (s[2] + (e[2] - s[2]) * t);
          ws += m * (s[3] + (e[3] - s[3]) * t);
        }
  if (B.d > 91 || !(sum > 0)) return null;
  B.level = B.even = ys / sum;
  B.w = ws / sum;
  B.cut = smooth(0.1, 0.26, Math.sign(side) * noise(B.x / 46, B.z / 46, 18));
  return B;
}

// ------------------------------------------------------------------ the ground
const ponds = Float32Array.from(wet, v => +(v === 2));
const G = { h: 0, base: 0, off: 1e9, still: -Infinity, calm: 1, lean: 0, b: null };
// The lie of the land with its hills and the banks of its rivers, before anything small.
function lie(x, z) {
  const i = floor(U(x)),
    j = floor(V(z)),
    base = (G.base = round(H, x, z) + SEA);
  let h = base,
    still = -Infinity,
    off = 1e9;
  for (let b = -1; b < 2; b++)
    for (let a = -1; a < 2; a++) {
      const u = i + a,
        v = j + b,
        k = v * n + u;
      if (u < 0 || v < 0 || u >= n || v >= n || wet[k] !== 2) continue;
      still = max(still, level(k));
      off = min(off, hypot(max(0, u - U(x), U(x) - u - 1), max(0, v - V(z), V(z) - v - 1)));
    }
  let calm = still > -1e8 ? lerp(0.12, 1, smooth(0.5, 14, h - still + 16 * smooth(0.5, 0.98, off))) : 1;
  if (still > -1e8) h = min(h, still + 1.4 - 4.2 * smooth(0.2, 0.95, plain(ponds, x, z))); // even the shallowest of them can be seen to be one
  const b = (G.b = stream(x, z));
  if (b) {
    const { d, w, level: y } = b,
      k = smooth(w + 1, w + min(76, 9 + 2 * w + 1.5 * max(0, h - y)), d);
    h = lerp(y + 0.75, h, k * k * 0.6 + k * 0.4);
    if (h < y + 0.6) h = lerp(y + 0.6, h, smooth(w + 6, w + 60, d));
    calm *= smooth(w + 1, w + 26, d);
  }
  const u = 40,
    lean = (G.lean = hypot(round(H, x + u, z) + SEA - base, round(H, x, z + u) + SEA - base) / u),
    k = smooth(0.1, 0.65, lean) * calm;
  if (k > 0) {
    // the steeper, the rougher
    h +=
      k *
      (13 * (1 - 2 * abs(noise(x / 130, z / 130, s7 + 88))) +
        4.6 * (1 - 2 * abs(noise(x / 48, z / 48, s7 + 89))) -
        5);
    if (!far.eye) h += k * 1.5 * noise(x / 15, z / 15, s7 + 90);
  }
  h += calm * 1.6 * noise(x / 74, z / 74, s7 + 91);
  G.still = still;
  G.off = off;
  G.calm = calm;
  return (G.h = h);
}
export const raw = (x, z) => lie(x, z);
// All of it, for where no other land has a say: h; rock: above 0 how bare, below 0 how wet; trees 0 to 1; arid: how much sand; water: its level, if any.
export const got = { h: 0, rock: 0, trees: 0, arid: 0, water: -Infinity };
export function full(x, z) {
  const i = square(x, z),
    e = 40 * noise(x / 210, z / 210, s7 + 84) + 14 * noise(x / 47, z / 47, s7 + 85), // no edge runs along a row of squares
    f = 40 * noise(x / 210, z / 210, s7 + 86) + 14 * noise(x / 47, z / 47, s7 + 87);
  let h = lie(x, z),
    arid = plain(dry, x + e, z + f),
    wood = plain(trees, x + e, z + f),
    bare = plain(stone, x + e, z + f),
    mud = 0,
    water = G.still;
  const { b, calm, lean } = G;
  bare = max(bare, 0.62 * smooth(0.55, 0.95, lean + 0.14 * noise(x / 60, z / 60, s7 + 97)));
  if (arid > 0.3 && bare < 0.4) {
    // sand lies in dunes across the wind, highest where it is level
    const a = (wind * Math.PI) / 180,
      k = smooth(0.4, 1, arid) * smooth(0.3, 0.08, lean) * smooth(0.34, 0.05, bare) * calm;
    if (k > 0) {
      const p = -x * Math.sin(a) + z * Math.cos(a),
        o = 1.1 * noise(x / 420, z / 420, s7 + 92),
        deep = 0.35 + 0.65 * plain(sand, x, z); // high ones only in the empty desert
      h += k * deep * (dune(p / 230 + 1.6 * o + 0.35 * noise(x / 150, z / 150, s7 + 93), 0.2) * 19 * (0.35 + 0.65 * smooth(-0.35, 0.4, noise(x / 900, z / 900, s7 + 94))) - 3); // prettier-ignore
      if (!far.eye) h += k * deep * 1.7 * dune(p / 31 + 0.8 * noise(x / 60, z / 60, s7 + 95) + o, 0.26);
    }
  }
  if (!far.eye)
    h += (0.2 * noise(x / 6.3, z / 6.3, 37) + 0.32 * noise(x / 17, z / 17, 38)) * (0.25 + 0.75 * calm);
  if (b) {
    const { d, w, level: y } = b;
    if (d < w + 3.5) {
      h = lerp(h, y - min(2.6, 0.35 + 0.55 * w ** 0.6), smooth(w + 1.6, w * 0.35, d));
      mud = smooth(w + 3.4, w - 0.4, d + 0.8 * noise(x / 4, z / 4, 40));
      water = max(water, y);
    }
    arid *= smooth(w + 5, w + 60 + 25 * w, d + e * 0.5); // it waters its own banks
    if (arid < 0.4 && dry[i] > 0.5) wood = max(wood, 0.32 * smooth(w + 60, w + 12, d));
    wood *= smooth(w + 0.5, w + 5, d);
  }
  if (water > -1e8) mud = max(mud, smooth(1.3, 0.1, h - water));
  if (h < water + 0.1) wood = 0;
  bare *= 1 - mud;
  mud *= 1 - arid;
  got.h = h;
  got.trees = max(0, min(1, wood));
  got.arid = arid;
  got.rock = mud > 0.02 && mud > bare ? -mud : bare > 0.12 ? bare : 0;
  got.water = h < water ? water : -Infinity;
  return got;
}
function dune(u, lee) {
  const f = u - floor(u),
    k = 1 - lee;
  return f < k ? 0.36 * (1 - Math.cos((Math.PI * f) / k)) + (0.28 * f) / k : ((1 - f) / lee) ** 1.12;
}
// The level of a lake that is there, or whose shore is within some 60 m; -Infinity where there is none.
export function lake(x, z) {
  const i = floor(U(x)),
    j = floor(V(z));
  let s = -Infinity;
  for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (i + a >= 0 && j + b >= 0 && i + a < n && j + b < n && wet[(j + b) * n + i + a] === 2 && hypot(max(0, i + a - U(x), U(x) - i - a - 1), max(0, j + b - V(z), V(z) - j - b - 1)) < 0.6) s = max(s, level((j + b) * n + i + a)); // prettier-ignore
  return s;
}
// What grows and what is bare, for the forest: how much of its trees there is ground for, and how much of it is rock.
export const skin = { trees: 1, bare: 0 };
export function dress(x, z) {
  const e = 40 * noise(x / 210, z / 210, s7 + 84) + 14 * noise(x / 47, z / 47, s7 + 85),
    f = 40 * noise(x / 210, z / 210, s7 + 86) + 14 * noise(x / 47, z / 47, s7 + 87),
    a = round(H, x, z),
    lean = hypot(round(H, x + 40, z) - a, round(H, x, z + 40) - a) / 40;
  skin.trees = smooth(0.02, 0.55, plain(trees, x + e, z + f)) * smooth(1, 0.7, lean);
  skin.bare = max(
    smooth(0.25, 0.8, plain(stone, x + e, z + f)),
    0.62 * smooth(0.55, 0.95, lean + 0.14 * noise(x / 60, z / 60, s7 + 97)),
  );
  return skin;
}
// How much a place belongs to the mountains.
export const height = (x, z) => plain(high, x, z);
// ------------------------------------------------------------------ what kind of country
// [empty sand, dry country people live in, the old valley (none), forest], adding up to 1, as lands.js has them. The mountains count as forest, whose trees
// give out higher up. wide: seen from further off, with softer borders.
const reach = A => {
  // half a kilometre round about, on every fourth square
  const m = n >> 2,
    o = new Float32Array(m * m);
  for (let j = 0; j < m; j++)
    for (let i = 0; i < m; i++) {
      let s = 0;
      for (let b = -6; b <= 9; b += 3)
        for (let a = -6; a <= 9; a += 3) s += A[at(j * 4 + b) * n + at(i * 4 + a)];
      o[j * m + i] = s / 36;
    }
  return (x, z) => {
    const u = max(0, min(m - 1.001, U(x) / 4 - 0.5)),
      v = max(0, min(m - 1.001, V(z) / 4 - 0.5)),
      i = floor(u),
      j = floor(v),
      a = u - i,
      b = v - j;
    return (
      (o[j * m + i] * (1 - a) + o[j * m + i + 1] * a) * (1 - b) +
      (o[(j + 1) * m + i] * (1 - a) + o[(j + 1) * m + i + 1] * a) * b
    );
  };
};
const wideDry = reach(dry),
  wideSand = reach(sand),
  clean = v => smooth(0.04, 0.96, v);
export function kinds(o, x, z, far_) {
  const d = clean(
      far_
        ? wideDry(x, z)
        : plain(dry, x + 90 * noise(x / 900, z / 900, 701), z + 90 * noise(x / 900, z / 900, 703)),
    ),
    s = min(d, clean(far_ ? wideSand(x, z) : plain(sand, x, z)));
  o[0] = s;
  o[1] = d - s;
  o[2] = 0;
  o[3] = 1 - d;
  return o;
}
// ------------------------------------------------------------------ the sea
// Metres inland, less than 0 out at sea; 1000 where it is not near.
export const inland = (x, z) => {
  const u = U(x),
    v = V(z);
  return u < 1 || v < 1 || u > n - 2 || v > n - 2 ? -1000 : plain(S, x, z);
};
// The same from anywhere, in steps of half a kilometre: how far it is to the nearest water of the sea.
const M = n / 5,
  off = new Float32Array(M * M).fill(1e9);
for (let j = 0; j < M; j++)
  for (let i = 0; i < M; i++)
    for (let k = 0; k < 25; k++) if (S[(j * 5 + ((k / 5) | 0)) * n + i * 5 + (k % 5)] < 0) off[j * M + i] = 0;
for (const w of [1, -1])
  for (let k = 0; k < M * M; k++) {
    const q = w > 0 ? k : M * M - 1 - k,
      i = q % M,
      j = (q / M) | 0;
    for (const [a, b, d] of [
      [-w, 0, 500],
      [0, -w, 500],
      [-w, -w, 707],
      [w, -w, 707],
    ])
      // prettier-ignore
      if (i + a >= 0 && i + a < M && j + b >= 0 && j + b < M) off[q] = min(off[q], off[q + b * M + a] + d);
  }
export function offshore(x, z) {
  const i = floor(U(x) / 5),
    j = floor(V(z) / 5);
  return i < 0 || j < 0 || i >= M || j >= M ? 0 : max(0, off[j * M + i] - 700);
}
// ------------------------------------------------------------------ for those who draw water
// The rivers that begin in a square of the map: lines of [x, z].
export function lines(x, z, size) {
  const l = [];
  for (let j = floor(V(z)) - 1; j <= V(z + size); j++)
    for (let i = floor(U(x)) - 1; i <= U(x + size); i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const [a, b] = spot(j * n + i);
      if (a >= x && a < x + size && b >= z && b < z + size)
        for (const p of reaches(j * n + i)) l.push(p.map(q => [q[0], q[1]]));
    }
  return l;
}
// Its lakes in pieces of at most 1.6 km: { id, x, y, z, squares: [[x, z], ...] }, each square 100 m wide and the shore in them too.
const pieces = new Map();
for (let i = 0; i < N; i++) {
  if (wet[i] !== 2) continue;
  const y = level(i);
  for (let b = -1; b < 2; b++)
    for (let a = -1; a < 2; a++) {
      const k = i + a + b * n,
        c = k % n,
        r = (k / n) | 0,
        id = `${c >> 4},${r >> 4},${y.toFixed(2)}`;
      if (wet[k] === 2 && k !== i) continue;
      let p = pieces.get(id);
      if (!p)
        pieces.set(
          id,
          (p = {
            id,
            x: ((c >> 4) * 16 + 8) * C - half + DX,
            y,
            z: ((r >> 4) * 16 + 8) * C - half + DZ,
            squares: new Set(),
          }),
        );
      p.squares.add(k);
    }
}
export const lakes = [...pieces.values()].map(p => ({ ...p, squares: [...p.squares].map(spot) }));
// ------------------------------------------------------------------ roads
// The way from one place to another, along those the island's people have worn where that is no detour: [[x, z], ...], about 100 m apart.
export function path([x0, z0], [x1, z1]) {
  const from = square(x0, z0),
    to = square(x1, z1),
    cost = new Float32Array(N).fill(1e9),
    came = new Int32Array(N).fill(-1),
    done = new Uint8Array(N),
    worn = new Set(isle.of.ways.flatMap(([a, b]) => [a * N + b, b * N + a])),
    rest = k => 0.55 * hypot((k % n) - (to % n), ((k / n) | 0) - ((to / n) | 0)),
    bins = []; // squares by how long the whole way would be
  const put = (k, c) => (bins[floor(c * 4)] ??= []).push(k);
  cost[from] = 0;
  put(from, rest(from));
  for (let b = 0; b < bins.length && !done[to]; b++)
    while (bins[b]?.length) {
      const k = bins[b].pop();
      if (done[k]) continue;
      done[k] = 1;
      for (const d of dirs) {
        const r = k + d;
        if (r < 0 || r >= N || done[r] || wet[r]) continue;
        const l = hypot((r % n) - (k % n), ((r / n) | 0) - ((k / n) | 0));
        if (l > 1.5) continue;
        const up = abs(H[r] - H[k]) / (C * l),
          c = cost[k] + l * (worn.has(k * N + r) ? 0.55 : 1 + 60 * up * up + 4 * up + (Q[r] > 2.5 ? 2 : 0));
        if (c < cost[r]) {
          cost[r] = c;
          came[r] = k;
          put(r, max(c + rest(r), b / 4));
        }
      }
    }
  const l = [];
  if (!done[to]) return [[x0, z0], [x1, z1]]; // prettier-ignore
  for (let k = to; k >= 0; k = came[k]) l.push(k);
  l.reverse();
  // no squares to be seen in it: every bend is drawn out over some hundred metres
  let p = l.map(k => stray(...spot(k)));
  p[0] = [x0, z0];
  p[p.length - 1] = [x1, z1];
  for (let s = 0; s < 3; s++)
    p = p.map((q, i) =>
      i && i < p.length - 1 ? [0, 1].map(a => (p[i - 1][a] + 2 * q[a] + p[i + 1][a]) / 4) : q,
    );
  const out = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const [a, b, c, d] = [p[max(0, i - 2)], p[i - 1], p[i], p[min(p.length - 1, i + 1)]];
    for (const t of [0.25, 0.5, 0.75, 1]) out.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); // prettier-ignore
  }
  return out;
}
export { marsh };
