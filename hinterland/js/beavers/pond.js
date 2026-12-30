// The beavers' pond in the wood west of the lake: where the dam stands, how high it is by now, how far the water has come up behind it.
// The valley is as it always was. A dam of sticks lies across it where it is narrowest, and the water does the rest: a place is under water as soon
// as the water can get there without going over anything higher. No drawing in it; works.js draws, family.js says what they do all day.
import { isle } from '../isle/kept.js';
import { hash, noise, smooth, lerp } from 'base/random.js';
import { ask } from '../lone.js';

const { hypot, sin, cos, floor, round, min, max, abs } = Math,
  YEAR = 96;
// x, z: the middle of the dam, in the brook. way: where the brook goes on from there. bow: how much its ends are bent downstream. low, full: how high the brook
// stood there, and how high the pond does when the dam is done (tools/beaverplace.mjs finds such places).
export const DAM = { x: -2366.8, z: 2195.3, way: 0.95, bow: 0.006, low: 32.23, full: 34.4 };
const S = 2, // metres to a square
  R = 150,
  N = (2 * R) / S,
  X0 = DAM.x - R,
  Z0 = DAM.z - R,
  UX = sin(DAM.way),
  UZ = cos(DAM.way),
  RIM = 1.3; // how high over the water the land still counts as the pond's shore
export const now = { built: 0, level: DAM.low, crest: DAM.low, flood: 0 };
// How much more water comes down than the dam lets through, 0..1: what has rained since yesterday, and twice that while the snow melts. wet: climate.js.
export function flood(date, wet) {
  const day = floor(date),
    u = ((date % YEAR) + YEAR) % YEAR,
    melts = 1 - smooth(6, 15, u);
  let sum = 0.35 * melts;
  for (let d = day - 2; d <= day; d++)
    for (const r of wet(d)) {
      const to = min(date, d + r.to),
        long = to - d - r.from;
      if (long > 0) sum += long * (r.hard ? 2.6 : 1.1) * (1 + melts) * Math.exp(-(date - to) / 0.45);
    }
  return min(1, sum);
}
let sill = null, // for every square, how high the water must stand to get there
  bed = null, // and how high the ground is
  ends = [0, 0],
  busy = false;

// How far downstream of the dam a place is, and how far along it.
export const across = (x, z) => {
  const dx = x - DAM.x,
    dz = z - DAM.z,
    t = dx * UZ - dz * UX;
  return [dx * UX + dz * UZ + DAM.bow * min(2500, t * t), t];
};
export const on = (s, t) => {
  const p = s - DAM.bow * min(2500, t * t);
  return [DAM.x + UX * p + UZ * t, DAM.z + UZ * p - UX * t];
};
const cell = (x, z) => {
  const i = round((x - X0) / S),
    j = round((z - Z0) / S);
  return i < 1 || j < 1 || i > N - 2 || j > N - 2 ? -1 : j * N + i;
};
function find() {
  if (sill || busy || !ask.ground || isle.of) return !!sill; // on the island there are none yet
  busy = true;
  const l = new Float64Array(N * N).fill(1e9),
    b = new Float64Array(N * N).fill(1e9),
    [x, z] = on(-3, 0),
    from = cell(x, z),
    todo = [[from, DAM.low]];
  l[from] = DAM.low;
  // always on from the lowest place reached so far
  while (todo.length) {
    let k = 0;
    for (let q = 1; q < todo.length; q++) if (todo[q][1] < todo[k][1]) k = q;
    const [c, y] = todo[k];
    todo[k] = todo.at(-1);
    todo.pop();
    if (y > l[c] || y > DAM.full + RIM) continue;
    const i = c % N,
      j = floor(c / N);
    if (i < 1 || j < 1 || i > N - 2 || j > N - 2) continue;
    for (const d of [c - 1, c + 1, c - N, c + N]) {
      const X = X0 + (d % N) * S,
        Z = Z0 + floor(d / N) * S,
        [s, t] = across(X, Z);
      if (b[d] > 1e8) b[d] = ask.ground(X, Z);
      if (s > 0) {
        if (b[d] < DAM.full + 0.3 && y < DAM.full) ends = [min(ends[0], t - 2), max(ends[1], t + 2)];
        continue;
      }
      const h = max(y, b[d]);
      if (h < l[d]) todo.push([d, (l[d] = h)]);
    }
  }
  // the squares along the dam's own line belong to the water as far as the sticks
  sill = l;
  bed = b;
  busy = false;
  return true;
}
export const reach = () => (find(), ends);
const near = (x, z) => abs(x - DAM.x) < R - 4 && abs(z - DAM.z) < R - 4;

// How high the water has to stand before it gets to a place.
function when(x, z) {
  let c = cell(x, z);
  if (c < 0) return 1e9;
  let l = sill[c];
  // between the sticks and the last whole square
  if (l > 1e8) for (const d of [c - 1, c + 1, c - N, c + N]) l = min(l, sill[d]);
  return l;
}
// built: 0 to 1.
export function set(built) {
  now.built = built = max(0, min(1, built));
  now.level = lerp(DAM.low, DAM.full, built);
  now.crest = built > 0.005 ? now.level + 0.16 : DAM.low - 9;
}
// How far they had come by a day: begun shortly before a new game begins, done a month later. In spring the water takes a piece of it, and they mend it.
export function byDay(day, first) {
  const k = (day - first + 7) / 34;
  if (k < 1) return smooth(-0.1, 1.05, max(0, k));
  const u = (((day - first) % YEAR) + YEAR) % YEAR;
  return 1 - (k > 2 ? 0.22 * smooth(0, 2, u) * (1 - smooth(5, 16, u)) : 0);
}
// Whether the whole pond will reach a place, or the dam: no old tree stands there.
export const drowned = (x, z) =>
  near(x, z) &&
  find() &&
  (when(x, z) < DAM.full + 0.2 || (abs(across(x, z)[0]) < 8 && top(...across(x, z)) !== null));
// Where the land beside the pond lies hardly higher than the water it soaks full: hummocks, with shallows and reeds between them, as in the fens (weald/js/land.js).
const SOFT = 0.5, // so much higher than the water, at the most
  soft = () => smooth(0.25, 0.6, now.built);
export function marshy(x, z) {
  if (busy || !near(x, z) || now.built < 0.25 || !find()) return 0;
  const [s] = across(x, z),
    w = s < -2 ? when(x, z) - now.level : 9;
  return w > SOFT
    ? 0
    : soft() *
        smooth(-2, -6, s) *
        smooth(SOFT, 0.24, w + 0.12 * noise(x / 6, z / 6, 2951)) *
        smooth(-0.42, -0.18, bed[cell(x, z)] - now.level);
}
// How high the pond stands there, or null where it is not.
export function held(x, z) {
  if (busy || !near(x, z) || now.built < 0.02 || !find()) return null;
  const [s] = across(x, z);
  return s < 0.6 && when(x, z) < now.level + (s < -3 ? soft() * SOFT : 0) ? now.level : null;
}
// How deep it is; below nothing on the shore. Quick, for those who swim there all day.
export function deep(x, z) {
  if (!find()) return -1;
  const u = (x - X0) / S,
    v = (z - Z0) / S,
    i = floor(u),
    j = floor(v);
  if (i < 0 || j < 0 || i > N - 2 || j > N - 2 || across(x, z)[0] > -0.4) return -1;
  const c = j * N + i,
    a = u - i,
    b = v - j,
    h = q => min(bed[q], 99),
    g = (h(c) * (1 - a) + h(c + 1) * a) * (1 - b) + (h(c + N) * (1 - a) + h(c + N + 1) * a) * b;
  return when(x, z) < now.level ? now.level - g : -0.1 - max(0, g - now.level);
}
// The top of the dam at a place, with how it dips and bulges; null where it does not reach.
export function top(s, t, crest = now.crest) {
  if (t < ends[0] || t > ends[1]) return null;
  const c = crest + 0.1 * noise(t / 3.1, 4.5, 2931) + 0.05 * noise(t / 1.1, 7.5, 2932);
  return s > 0 ? c - max(0, s - 0.55) * 0.5 : c - max(0, -s - 0.5) * 1.15;
}
// The lodge: off the deep of the channel, some way up from the dam.
let house = null;
export function lodge() {
  if (house || !find()) return house;
  let best = -1e9;
  for (let s = -17; s > -48; s -= 2)
    for (let t = -22; t <= 22; t += 2) {
      const [x, z] = on(s, t),
        d = DAM.full - ask.ground(x, z);
      if (when(x, z) > DAM.full || d < 0.6) continue;
      let room = 0; // open water all round it
      for (let q = 0; q < 8; q++)
        room += +(DAM.full - ask.ground(x + 8 * cos(q * 0.785), z + 8 * sin(q * 0.785)) > 0.35) / 8;
      const v = room * 3 - abs(d - 1.0) * 1.5 - abs(s + 27) * 0.03 + 0.3 * hash(s, t, 2933);
      if (v > best) [best, house] = [v, { x, z, y: ask.ground(x, z), r: 3.3, turn: hash(s, t, 2934) * 6.28 }];
    }
  house.top = DAM.full + 1.55;
  const [x, z] = on(-20, 0); // its door is under water, towards the channel
  house.door = Math.atan2(x - house.x, z - house.z);
  return house;
}
// How far the lodge has grown: they begin it when there is water round it.
export const homely = () => smooth(0.4, 0.85, now.built);
export function mound(x, z, k = homely()) {
  const o = lodge();
  if (!o || k <= 0) return -1e9;
  const d = hypot(x - o.x, z - o.z) / (o.r * (0.6 + 0.4 * k));
  return d > 1.15
    ? -1e9
    : lerp(o.y - 0.2, o.top, k) - (o.top - o.y) * 0.96 * d ** 2.5 + 0.16 * noise(x / 0.9, z / 0.9, 2935);
}
// What it does to the ground: the dam and the lodge are something one can stand on, grass goes where it is deep, and no tree lives in it or right beside it.
export function dammed(o, x, z, h) {
  if (busy || !near(x, z) || !find()) return h;
  const [s, t] = across(x, z),
    w = when(x, z);
  if (o.hue > 0) {
    if (s > -9 && s < 10 && t > ends[0] - 3 && t < ends[1] + 3) o.hue *= smooth(5, 10, abs(s));
    if (w < 1e8)
      o.hue *= smooth(DAM.full + 0.25, DAM.full + RIM, max(h, w) + 0.2 * noise(x / 6, z / 6, 2936)) * 0.9;
  }
  if (now.built < 0.02) return h;
  // what grew on the meadow has gone from where it is deep, and stands in the shallows as sedge does
  if (s < 0.6 && w < now.level)
    o.rock = min(o.rock, -0.7 * smooth(0.45, 0.8, now.level - h + 0.2 * noise(x / 1.7, z / 1.7, 2937)));
  const k = marshy(x, z);
  if (k > 0) {
    h = lerp(
      h,
      now.level + 0.01 + 0.27 * noise(x / 7.5, z / 7.5, 2952) + 0.15 * noise(x / 2.9, z / 2.9, 2953),
      0.85 * k,
    );
    // as wet as reeds like it
    o.rock = min(o.rock, -k * lerp(0.26, 0.09, smooth(-0.05, 0.22, h - now.level)));
    if (o.hue > 0) o.hue *= 1 - 0.85 * k;
  }
  if (s > -4.5 && s < 7) {
    const y = top(s, t);
    if (y !== null && y > h) {
      h = y;
      o.rock = 0.22;
      if (o.hue > 0) o.hue = 0;
    }
  }
  const m = mound(x, z);
  if (m > h) {
    h = m;
    o.rock = 0.22;
  }
  return h;
}
// Three or four bays for the birds, far enough from each other: { id, x, z, r, ducks, swans, young }. There are none before there is room for them.
let bays = null;
export function pools(x, z, r) {
  if (now.built < 0.45 || hypot(x - DAM.x, z - DAM.z) > r + 90 || !find()) return [];
  if (!bays) {
    bays = [];
    const l = [];
    for (let c = 0; c < N * N; c++)
      if (sill[c] < DAM.full && DAM.full - bed[c] > 0.45) {
        const X = X0 + (c % N) * S,
          Z = Z0 + floor(c / N) * S;
        let room = 0;
        for (let q = 0; q < 12; q++)
          for (const k of [5, 9])
            room += +(DAM.full - (bed[cell(X + k * cos(q * 0.5236), Z + k * sin(q * 0.5236))] ?? 99) > 0.2);
        l.push([room + hash(c, 1, 2938), X, Z]);
      }
    l.sort((a, b) => b[0] - a[0]);
    for (const [, X, Z] of l)
      if (
        bays.length < 4 &&
        bays.every(p => hypot(p.x - X, p.z - Z) > 20) &&
        hypot(X - lodge().x, Z - lodge().z) > 11
      )
        bays.push({ id: `beavers ${bays.length}`, x: X, z: Z, r: 9 });
    // the swans have the widest water to themselves
    for (const [i, p] of bays.entries())
      Object.assign(
        p,
        i ? { ducks: [0, 6, 4, 3][i], swans: 0, young: [0, 7, 0, 5][i] } : { ducks: 0, swans: 2, young: 4 },
      );
  }
  return bays
    .filter(p => hypot(p.x - x, p.z - z) < r + p.r)
    .slice(0, now.built < 0.7 ? 1 : 9)
    .map(p => ({ ...p }));
}
// A place on the shore now, looking for one from the middle of the pond in a direction: where the water ends, and a step back from it. deer drink there.
export function shore(a, back = 0.5) {
  const [x, z] = middle();
  let d = 2,
    was = 0;
  while (d < 120) {
    if (deep(x + sin(a) * d, z + cos(a) * d) > 0.04) was = d;
    else if (d - was > 5) break;
    d += 0.5;
  }
  d = was + back;
  return { x: x + sin(a) * d, z: z + cos(a) * d, yaw: a, r: d };
}
export const middle = () => on(-24, 0);

// The outline of all that will be under water, for whoever draws it: [x, z, how far it goes in each direction].
let rim = null,
  verge = null;
const line = by => {
  find();
  const l = [];
  for (let c = N; c < N * N - N; c++)
    if (sill[c] < DAM.full + by && [c - 1, c + 1, c - N, c + N].some(d => !(sill[d] < DAM.full + by)))
      l.push([X0 + (c % N) * S, Z0 + floor(c / N) * S]);
  return l;
};
const edge = () => (rim ??= line(0));
export function shores() {
  const [x, z] = middle(),
    l = (verge ??= line(SOFT));
  return [x, z, a => {
    let far = 8;
    for (const p of l) {
      const e = Math.atan2(p[1] - z, p[0] - x) - a;
      if (abs(Math.atan2(sin(e), cos(e))) < 0.09) far = max(far, hypot(p[0] - x, p[1] - z));
    }
    // over the dam it must not reach: the land behind it lies lower
    let d = 0;
    while (d < far + 5 && across(x + cos(a) * d, z + sin(a) * d)[0] < 0.5) d += 0.25;
    return d;
  }]; // prettier-ignore
}
// The nearest place on the shore of the full pond, and how far that is.
shores.next = (x, z) =>
  edge().reduce((m, p) => (hypot(p[0] - x, p[1] - z) < hypot(m[0] - x, m[1] - z) ? p : m), [1e9, 1e9]);
shores.far = (x, z) => {
  const [a, b] = shores.next(x, z);
  return hypot(a - x, b - z);
};
// Trees that stood there before the water came, grey and without leaves: { x, y, z, k }.
export function snags(n = 10) {
  find();
  const l = [];
  for (let i = 0; i < 900 && l.length < n; i++) {
    const [x, z] = on(-6 - 62 * hash(i, 1, 2948), -46 + 92 * hash(i, 2, 2948)),
      c = cell(x, z),
      d = c < 0 ? -1 : DAM.full - bed[c];
    if (!(sill[c] < DAM.full) || d < 0.25 || d > 1.2 || hypot(x - lodge().x, z - lodge().z) < 7) continue;
    if (l.some(p => hypot(p.x - x, p.z - z) < 4 + 11 * hash(i, 4, 2948))) continue;
    l.push({ x, y: ask.ground(x, z), z, k: hash(i, 3, 2948) });
  }
  return l;
}

// Where fish can live by now: [{ id, x, z, r, deep: how deep it is there }]. Shoals in the deep, small fry in the shallows.
let holes = null;
export function schools(x, z, r) {
  if (now.built < 0.12 || hypot(x - DAM.x, z - DAM.z) > r + 100 || !find()) return [];
  if (!holes) {
    holes = [];
    for (let i = 0; i < 2600 && holes.length < 13; i++) {
      const p = on(-4 - 72 * hash(i, 1, 2954), -40 + 82 * hash(i, 2, 2954)),
        c = cell(...p),
        d = c < 0 || !(sill[c] < DAM.full) ? 0 : DAM.full - bed[c],
        fry = holes.length % 3 === 2;
      if (fry ? d < 0.52 || d > 0.75 : d < 0.95) continue;
      if (
        hypot(p[0] - lodge().x, p[1] - lodge().z) < 6 ||
        holes.some(q => hypot(q.x - p[0], q.z - p[1]) < 11)
      )
        continue;
      holes.push({ id: `beavers ${holes.length}`, x: p[0], z: p[1], r: fry ? 2.5 : 5, fry });
    }
  }
  return holes
    .map(p => ({ ...p, deep: deep(p.x, p.z) }))
    .filter(p => p.deep > 0.34 && hypot(p.x - x, p.z - z) < r + p.r);
}

// The middle of the widest piece of marsh beside the full pond.
let widest = null;
export function swamp() {
  if (widest || !find()) return widest ?? { x: DAM.x, z: DAM.z };
  let best = -1;
  for (let c = 0; c < N * N; c++) {
    if (!(sill[c] < DAM.full + 0.35)) continue;
    const i = c % N,
      j = floor(c / N);
    let n = 0;
    for (let a = -6; a <= 6; a++)
      for (let b = -6; b <= 6; b++) {
        const q = (j + b) * N + i + a;
        n += +(sill[q] > DAM.full - 0.2 && sill[q] < DAM.full + 0.35);
      }
    if (n > best) [best, widest] = [n, { x: X0 + i * S, z: Z0 + j * S }];
  }
  return widest;
}
