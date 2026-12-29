// One valley: a brook that gathers on the wet ground at its head (north, -z; see source.js) down to a river that
// goes by along the foot of it (eastwards, +x). A mill stands two thirds of the way down, with its own
// bank and spillway across the brook, a leat that leads water along the hillside, and a race that takes it back below the wheel. A larger
// one stands in the river itself, in a race between the shore and a row of piles.
import { noise, smooth, lerp, hash } from 'base/random.js';
import { Source, SHOWS, SEEPS } from './source.js';

export const SIZE = 0.75, // one square of the water, in metres
  GRID = { nx: 160, nz: 448, size: SIZE, x0: -60, z0: -180 },
  HEAD = -124, // from here up the valley steepens
  TOP = -168, // and from here up the brook is small streams, too narrow for the squares of the water
  FOOT = 128, // where the brook runs into the river
  RIVER = { z: 137, half: 7, bed: -0.9, fall: 0.0022 };
export const out = { h: 0, rock: 0, hue: 0 };
// The middle of the brook, and its bed.
export const mid = z => 7 * Math.sin(z / 31 + 0.6) * smooth(66, 20, z) + 2.6 * Math.sin(z / 13) * smooth(52, 10, z) - 6 + 4.6 * Math.sin((z - 76) / 7.6) * smooth(76, 86, z) * smooth(127, 117, z) + 2.7 * Math.sin(z / 7.1 + 1.4 * Math.sin(z / 31)) * smooth(-66, -82, z) * smooth(-172, -158, z);
export const bedAt = z =>
  -0.55 + 0.005 * (FOOT - z) + 0.0095 * Math.max(0, 42 - z) + 2.3 * (1 - smooth(43, 59, z)) + 13 * smooth(10, 165, HEAD - z) ** 1.2;
// The river: its middle, and its bed at x.
export const riverZ = x => RIVER.z + 5 * Math.sin((x + 6) / 70) ** 2 + 2.5 * noise(x / 60, 5, 23) * smooth(30, 90, Math.abs(x));
export const riverBed = x => RIVER.bed - RIVER.fall * (x + 6);
const half = z => lerp(0.8, 1.9, smooth(TOP, -70, z)) + 0.35 * noise(z / 9, 3, 11);
// Where the brook bends hardest it digs into the outer bank: a wide, deep hole where the water hardly moves. Found from the shape of the brook.
const turn = z => (mid(z + 3) + mid(z - 3) - 2 * mid(z)) / 9;
export const HOLES = [];
for (let z = HEAD + 12; z < FOOT - 8; z += 0.5) {
  const t = Math.abs(turn(z));
  if (t > 0.011 && t >= Math.abs(turn(z - 0.5)) && t > Math.abs(turn(z + 0.5)) && !(z > 8 && z < 78))
    HOLES.push({ z, side: -Math.sign(turn(z)), big: Math.min(1, t / 0.03) * (0.8 + 0.4 * hash(Math.round(z), 1, 31)) });
}
const hole = z => {
  let k = 0,
    side = 1;
  for (const o of HOLES) {
    const g = o.big * smooth(8.5, 2.5, Math.abs(z - o.z - 1.5));
    if (g > k) ((k = g), (side = o.side));
  }
  return { k, side };
};
// A bend the brook has left: it cut through the neck, and the old bed stays as a pond, open to the brook only at its lower end.
export const OLD = { x: mid(103) + 17.5, z: 103, r: 8.2, wide: 2.7, bed: bedAt(108) - 0.42 };
const oldBed = (x, z) => {
  const dx = x - OLD.x,
    dz = z - OLD.z,
    a = Math.atan2(dz, dx), // the arc is open towards the brook
    gap = Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))),
    ring = Math.abs(Math.hypot(dx, dz * 0.86) - OLD.r) + 6 * smooth(0.75, 0.35, gap);
  // the ditch from its lower horn to the brook
  const bx = mid(113),
    hx = OLD.x - OLD.r * 0.72,
    hz = OLD.z + OLD.r * 0.72,
    t = Math.max(0, Math.min(1, ((x - hx) * (bx - hx) + (z - hz) * (113 - hz)) / ((bx - hx) ** 2 + (113 - hz) ** 2)));
  return { d: ring, ditch: Math.hypot(x - hx - (bx - hx) * t, z - hz - (113 - hz) * t) };
};
// How wide the level floor beside the brook is: here a neck, there a meadow.
const floor = z => lerp(4 + 12 * (0.5 + 0.5 * Math.sin(z / 19 + 2.2)) ** 1.4, 7, smooth(20, 40, z));

// ------------------------------------------------------------------ the mill's works, on the squares of the water
const snap = v => Math.round(v / SIZE) * SIZE;
export const WEIR = { z: 38.25, wide: 2.6, crest: bedAt(38.25) + 0.9 };
const X = snap(mid(63)) + 0.0;
export const MILL = {
  brook: X,
  z: 63.375, // the middle of the flume, the wheel and the race
  leatEnd: X + 17.25,
  flumeEnd: X + 12, // where the water leaves it
  bed: bedAt(38.25) + 0.52, // of leat and flume; as good as level
  wheel: { x: X + 11.55, r: 1.2, wide: 1.1 },
  pit: bedAt(63) + 0.2,
  house: { x: X + 11, z: 68.6, y: bedAt(63) + 1.35 },
};
MILL.wheel.y = MILL.pit + 0.28 + MILL.wheel.r;
// The larger mill on the river: a race along this shore, with a wall of piles towards the stream that also gathers water into it.
const RZ = snap(riverZ(26) - RIVER.half + 1.2);
export const RACE2 = { x0: 17, x1: 35, z0: RZ, z1: RZ + 2.25, x: 27, z: RZ + 1.125, bed: riverBed(27) - 0.05, wheel: { r: 2.4, wide: 1.75 } };
export const MILL2 = { x: 27, z: RZ - 5.2, y: riverBed(27) + 1.95 };
// The leat: out of the pond beside the spillway, round along the slope to the flume.
export const LEAT = [
  [mid(35) + 2.2, 34.5],
  [mid(35) + 6.5, 35.5],
  [mid(38) + 10.5, 39.5],
  [X + 13, 46],
  [X + 16.2, 53],
  [X + 17.6, 59.5],
  [X + 17.25, MILL.z],
].flatMap((p, i, l) => {
  // rounded: a few points between every two
  if (i === l.length - 1) return [p];
  const a = l[i - 1] ?? p,
    b = l[i + 1],
    c = l[i + 2] ?? b;
  return [0, 0.25, 0.5, 0.75].map(t =>
    [0, 1].map(
      k =>
        0.5 *
        (2 * p[k] +
          (b[k] - a[k]) * t +
          (2 * a[k] - 5 * p[k] + 4 * b[k] - c[k]) * t * t +
          (3 * p[k] - a[k] - 3 * b[k] + c[k]) * t * t * t),
    ),
  );
});
const toLine = (l, x, z) => {
  let best = 1e9;
  for (let i = 0; i < l.length - 1; i++) {
    const [ax, az] = l[i],
      dx = l[i + 1][0] - ax,
      dz = l[i + 1][1] - az,
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
const RACE = [
  [MILL.flumeEnd + 0.6, MILL.z],
  [X + 7, MILL.z],
  [X + 3, MILL.z + 2],
  [X, MILL.z + 6],
];

// The lie of the land before any small water has cut it: the meadow, the slopes, the hills.
function valley(x, z) {
  const c = mid(z),
    d = Math.abs(x - c),
    up = smooth(HEAD, TOP - 30, z),
    f = floor(z) * (x > c ? 1 : 0.85) * (1 - 0.6 * up),
    wild = noise(x / 23, z / 23, 12),
    past = Math.max(0, d - f + 1.6 * wild),
    b = bedAt(z);
  let h = b + lerp(0.72, 0.4, up) + (0.022 + 0.05 * up) * Math.min(d, 24) + 0.12 * noise(x / 5, z / 5, 13);
  h += lerp(1, 0.5, up) * ((0.27 * past * past) / (past + 5) + 0.7 * wild * smooth(4, 20, past));
  return Math.min(h, b + 11 + 0.05 * past + 5 * noise(x / 90, z / 90, 14));
}
export const source = new Source({ valley, mid, bed: bedAt, top: TOP, full: 0.7, box: [-120, -318, 110, -62] });
const FIRST = source.streams[0].points[8];

export function sample(x, z) {
  const c = mid(z),
    d = Math.abs(x - c),
    dug = hole(z),
    outer = dug.k > 0 && (x - c) * dug.side > 0 ? dug.k : 0,
    w = half(z) + 4.6 * outer,
    b = bedAt(z),
    f = floor(z) * (x > c ? 1 : 0.85),
    wild = noise(x / 23, z / 23, 12);
  let h = valley(x, z),
    rock = 0,
    wet = 0,
    worn = 0,
    dry = 1; // no trees where a trickle runs
  // the small streams, and the soaked ground they come out of
  if (z < -60) {
    h += source.lift(x, z);
    const o = source.at(x, z);
    wet = 0.045 * source.damp(x, z) * smooth(-62, -72, z);
    if (o) {
      const e = o.d + 0.12 * noise(x / 0.9, z / 0.9, 90),
        shows = smooth(SEEPS * 1.6, SHOWS, o.a),
        hw = o.half * lerp(0.5, 1, shows);
      h = lerp(h, Math.min(h, o.y), smooth(hw + 0.3 + 1.1 * Math.max(0, h - o.y), hw * 0.75, e));
      wet = Math.max(wet, 0.045 * smooth(hw + 1.7 + 5 * o.seep, hw + 0.2 + 2 * o.seep, e + (0.7 + 2 * o.seep) * noise(x / 2.4, z / 2.4, 91)), (0.09 + 0.7 * Math.sqrt(o.a)) * shows * smooth(hw + 0.25, hw * 0.6, e));
      dry = smooth(hw + 0.5 + 3 * o.seep, hw + 2.6 + 5 * o.seep, o.d);
    }
    // open round the head of the longest, where one looks for the beginning
    dry *= smooth(10, 26, Math.hypot(x - FIRST.x, z - FIRST.z));
    dry *= 1 - 0.75 * smooth(0.02, 0.045, wet);
  }
  // the river at its foot, with meadows on this side and woods on the other
  const rz = riverZ(x),
    rd = Math.abs(z - rz),
    ry = riverBed(x),
    low = smooth(FOOT - 34, FOOT - 6, z);
  if (low > 0) {
    const flat = ry + 1.55 + 0.014 * rd + 0.1 * noise(x / 5, z / 5, 13),
      rise = (0.2 * Math.max(0, rd - 24 - 8 * wild) ** 2) / (Math.max(0, rd - 24 - 8 * wild) + 14);
    h = lerp(h, z < rz ? Math.min(h, flat + rise * smooth(20, 60, d)) : flat + Math.min(26, rise * 1.5), low);
  }
  // the bed of the brook
  if (z > TOP - 2 && z < rz && d < w + 3) {
    const small = smooth(TOP, -100, z),
      deep = b - 0.62 * dug.k * smooth(w, w * 0.45, d) + lerp(0.4, 1, small) * (0.1 * noise(x / 1.7, z / 1.7, 17) + 0.14 * noise(x / 6, z / 6, 18));
    // steep on the outside of a bend, a shelving bank on the inside; stones here, grass down to the water there
    const inner = Math.max(0, Math.min(1, (mid(z + 6) + mid(z - 6) - 2 * c) * Math.sign(x - c) * 0.8)) * smooth(29, 18, z),
      stony = noise(x / 9, z / 9, 20) + 0.5 * noise(x / 2.5, z / 2.5, 26) + 0.8 * inner;
    h = lerp(h, Math.min(h, deep), smooth(w + 1.1 + 2 * inner, w * 0.62, d + 0.35 * noise(x / 2.3, z / 2.3, 19)));
    wet = Math.max(wet, smooth(w + 0.7 + 1.5 * stony * small, w - 0.9 + 0.9 * stony * small, d));
  }
  if (z > 88 && z < 118 && x > c - 2) {
    const o = oldBed(x, z),
      e = o.d + 0.5 * noise(x / 3, z / 3, 27),
      g = o.ditch + 0.25 * noise(x / 2, z / 2, 28);
    h = lerp(h, Math.min(h, OLD.bed + 0.1 * noise(x / 3, z / 3, 29)), smooth(OLD.wide + 0.6, OLD.wide * 0.35, e));
    h = lerp(h, Math.min(h, bedAt(112) + 0.02), smooth(1.5, 0.5, g));
    wet = Math.max(wet, smooth(OLD.wide + 0.2, OLD.wide - 1.4, e), smooth(1.2, 0.5, g));
  }
  if (rd < RIVER.half + 4) {
    const e = rd + 0.6 * noise(x / 4, z / 4, 24);
    h = lerp(h, Math.min(h, ry + 0.12 * noise(x / 3, z / 3, 25)), smooth(RIVER.half + 1.4, RIVER.half - 1.6, e));
    wet = Math.max(wet, smooth(RIVER.half + 1.6, RIVER.half, e));
  }
  // the race of the larger mill, straight-sided, and level ground for its house
  const g2 = RACE2,
    in2 = Math.min(x - g2.x0, g2.x1 - x);
  if (in2 > -4 && z > g2.z0 - 14 && z < g2.z1 + 1) {
    const m = Math.max(Math.abs(x - MILL2.x) - 6, Math.abs(z - MILL2.z) - 4.6);
    h = lerp(h, MILL2.y, smooth(4, 0.4, m));
    if (z > g2.z0 - 0.5) h = lerp(h, g2.bed, smooth(-3, 0, in2) * smooth(g2.z0 - 0.4, g2.z0 - 0.05, z));
    if (m < 3) worn = Math.max(worn, 0.22 * smooth(3, 0, m));
  }
  // the mill's bank across the valley, with a gap for the spillway and one for the leat
  const e = Math.abs(z - WEIR.z),
    top = WEIR.crest + 0.55,
    toLeat = z > 32 && z < 68 && x > X - 8 && x < X + 24 ? toLine(LEAT, x, z) : 99;
  if (e < 5 && h < top + 0.4) {
    const k = smooth(3.4, 1.1, e) * smooth(WEIR.wide + 0.2, WEIR.wide + 1, Math.abs(x - mid(WEIR.z)));
    if (d < 34 && top > h) {
      h = lerp(h, top, k);
      worn = 0.2 * k;
    }
  }
  if (toLeat < 4.5) {
    // a ditch with a bank thrown up on both sides
    h = lerp(h, Math.max(Math.min(h, top + 0.3), top - 0.06), smooth(3.2, 1.5, toLeat) * smooth(33, 36, z));
    h = lerp(h, MILL.bed, smooth(1.25, 0.72, toLeat));
    wet = Math.max(wet, smooth(1.5, 0.8, toLeat));
    worn = Math.max(worn, 0.16 * smooth(3, 1.6, toLeat));
  }
  // where the mill stands, the pit under the wheel, and the race back to the brook
  const H = MILL.house,
    a = Math.max(Math.abs(x - H.x) - 4, Math.abs(z - H.z) - 3.6);
  if (a < 5 && toLeat > 1.4) h = lerp(h, H.y, smooth(3.4, 0.3, a) * smooth(1.4, 3.4, toLeat));
  if (z > 56 && z < 74 && x > X - 3 && x < X + 16) {
    const r = toLine(RACE, x, z),
      y = lerp(bedAt(68), MILL.pit, smooth(X + 1, X + 9, x)),
      side = smooth(1.35, 0.95, r);
    h = lerp(h, y, side);
    wet = Math.max(wet, smooth(1.8, 1, r));
  }
  if (a < 6) worn = Math.max(worn, 0.24 * smooth(5, 1, a + 1.5 * noise(x / 3, z / 3, 21)));
  out.rock = rock > 0.05 ? rock : worn > wet ? worn : -wet;
  out.hue = woods(x, z, d, f, a, toLeat) * dry;
  return (out.h = h);
}
// How thick the wood is: open meadow by the water with a few trees, thick on the slopes.
function woods(x, z, d, f, a, toLeat) {
  const n = noise(x / 27, z / 27, 22);
  return (
    Math.max(0, Math.min(1, smooth(f + 1, f + 13, d + 6 * n) * lerp(1, smooth(RIVER.z + 8, RIVER.z + 24, z + 5 * n), smooth(FOOT - 46, FOOT - 22, z)) + 0.5 * smooth(0.1, 0.45, n))) *
    smooth(RIVER.half + 1, RIVER.half + 5, Math.abs(z - riverZ(x))) *
    smooth(2.6 + 4.6 * hole(z).k, 6 + 4.6 * hole(z).k, d) *
    (z > 86 && z < 120 ? smooth(OLD.r + 4, OLD.r + 9, Math.hypot(x - OLD.x, z - OLD.z)) : 1) *
    smooth(4, 12, a) *
    smooth(2.5, 6, toLeat) *
    smooth(12, 20, Math.hypot(x - MILL2.x, z - MILL2.z)) *
    // higher up it opens: single trees and thickets on wet grass
    lerp(1, 0.16 + 0.6 * smooth(0.1, 0.5, n), smooth(HEAD - 26, TOP - 34, z))
  );
}
