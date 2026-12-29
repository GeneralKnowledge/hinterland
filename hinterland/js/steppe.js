// The dry land round an oasis (oasis.js), as far as its gazelles go in a day: umbrella acacias that they eat from and lie under, young ones that have
// come up where they rest, from the seeds they carried there, and at some of them an old trap: two low walls of stone, coming together over a hundred metres, and a ring at
// the end (a "desert kite"; there are thousands in Arabia and Jordan). Nobody has mended it for a long time, and it still works.
// Only where; what is drawn is watering.js and grows.js, and what the animals make of it is base/drinkers.js.
import { hash } from 'base/random.js';
import { where, fits } from 'base/where.js';
import { waysNear } from 'ashlar/js/land.js';
import { realm, SIZE } from 'ashlar/js/realm.js';
import { off, reach } from './oasis.js';
import { sites } from './steading.js';
import { sample } from './map.js';

const D = (p, x, z) => Math.hypot(p.x - x, p.z - z),
  found = new Map();
export const FAR = 330; // nothing of it is further from the water

// Clear of towns and of what is left of older ones.
export const alone = (x, z, r) => {
  const R = realm(Math.floor(x / SIZE), Math.floor(z / SIZE));
  return (
    !R.places.some(p => D(p, x, z) < p.R + 40 + r) && !R.ruins.some(q => D(q, x, z) < q.r * 1.6 + 14 + r)
  );
};
const free = (o, x, z, r) =>
  alone(x, z, r) &&
  fits('ashlar', x, z, r + 4) &&
  !where.taken?.(x, z, r) &&
  !where.crossed?.(x, z, r) &&
  !sites.some(s => D(s, x, z) < 90 + r) &&
  !waysNear(x, z, r + 14).some(s => off(s, x, z) < r + 6) &&
  reach(o, x, z) > o.r + 34 + r * 0.5;
const slope = (x, z, r) => {
  let lo = 1e9,
    hi = -1e9;
  for (let q = 0; q < 6; q++) {
    const y = sample(x + r * Math.cos(q * 1.047), z + r * Math.sin(q * 1.047));
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  return hi - lo;
};

// { a: which way from the water they live, rest: [x, z], trees: [{ x, z, s }], old ones first, kite: null or
//   { x, z, r: its ring, a: which way it opens (as sin, cos), gap, long, wide: half its mouth, walls: [line, line], ring: line } }
export function steppe(o) {
  let s = found.get(o.id);
  if (s) return s;
  if (found.size > 200) found.clear();
  const K = Math.round(Math.abs(o.x) * 3 + Math.abs(o.z)),
    h = (k, q) => hash(K, k, 2600 + q);
  // They live where the ground is easiest.
  let a = 0,
    rest = [o.x, o.z],
    best = 1e9;
  for (let k = 0; k < 24; k++) {
    const b = 6.283 * h(k, 0),
      d = o.r + 85 + 25 * h(k, 1),
      x = o.x + Math.sin(b) * d,
      z = o.z + Math.cos(b) * d,
      v = slope(x, z, 14) + slope(x, z, 45) * 0.4 + (free(o, x, z, 12) ? 0 : 50);
    if (v < best) [best, a, rest] = [v, b, [x, z]];
  }
  found.set(o.id, (s = { a, rest, trees: [], kite: null }));
  // The trap first, since it needs the room: the ring a good run from where they rest, the mouth towards it. The oasis nearest to where a game begins always has one.
  for (let k = 0; k < 40 && !s.kite && (h(0, 2) < 0.7 || o.id === 'oasis 0,1'); k++) {
    const b = 6.283 * h(k, 3),
      long = 95 + 25 * h(k, 4),
      d = long + 40 + 15 * h(k, 5),
      t = { x: rest[0] - Math.sin(b) * d, z: rest[1] - Math.cos(b) * d, r: 7 + 1.5 * h(k, 6), a: b, gap: 2.6, long, wide: 34 + 9 * h(k, 7) }, // prettier-ignore
      at = (u, w) => [t.x + Math.sin(b) * u + Math.cos(b) * w, t.z + Math.cos(b) * u - Math.sin(b) * w];
    if (D(o, t.x, t.z) > FAR - 20) continue;
    let ok = slope(t.x, t.z, t.r) < 1.6 && free(o, t.x, t.z, t.r + 1); // no road through the ring either
    for (let u = 0; u <= 1 && ok; u += 0.125)
      for (const w of [-1, 0, 1]) {
        const [x, z] = at(t.r + u * long, w * (t.gap + (t.wide - t.gap) * u));
        if (!free(o, x, z, 7) || slope(x, z, 6) > 4.2) ok = false;
      }
    if (!ok) continue;
    // laid by eye, with a sag in it, by people who began at both ends
    t.walls = [-1, 1].map(w =>
      Array.from({ length: 29 }, (_, i) => {
        const u = i / 28;
        return at(
          t.r * 0.93 + u * long,
          w * (t.gap + (t.wide - t.gap) * u) +
            1.1 * Math.sin(u * 7 + 9 * h(k + (w > 0), 8)) * u * (1 - u) * 4,
        );
      }),
    );
    const g = Math.asin(t.gap / t.r);
    t.ring = Array.from({ length: 23 }, (_, i) => {
      const q = g + ((6.283 - 2 * g) * i) / 22,
        r = t.r * (1 + 0.05 * Math.sin(q * 3 + 6 * h(k, 9)) * Math.sin(q / 2));
      return at(Math.cos(q) * r, Math.sin(q) * r);
    });
    s.kite = t;
  }
  const inKite = (x, z) => {
    const t = s.kite;
    if (!t) return false;
    const u = (x - t.x) * Math.sin(t.a) + (z - t.z) * Math.cos(t.a),
      w = Math.abs((x - t.x) * Math.cos(t.a) - (z - t.z) * Math.sin(t.a));
    return u > -t.r - 5 && u < t.r + t.long + 6 && w < Math.max(t.r + 5, (t.wide * u) / t.long + 7);
  };
  const put = (x, z, size, room) =>
    !inKite(x, z) && free(o, x, z, 3) && slope(x, z, 4) < 3 && !s.trees.some(p => D(p, x, z) < room)
      ? s.trees.push({ x, z, s: size })
      : 0;
  // Old ones stand far apart, each with the ground to itself, nearer together where the herd lives.
  for (let k = 0; k < 90 && s.trees.length < 15; k++) {
    const near = k % 3 === 0,
      b = 6.283 * h(k, 10),
      d = near ? 12 + 45 * h(k, 11) : o.r + 50 + 190 * Math.sqrt(h(k, 11));
    put((near ? rest[0] : o.x) + Math.sin(b) * d, (near ? rest[1] : o.z) + Math.cos(b) * d, 0.75 + 0.45 * h(k, 12), 19); // prettier-ignore
  }
  s.trees.sort((p, q) => D(p, ...rest) - D(q, ...rest));
  s.old = s.trees.length;
  // Seed goes through a gazelle and comes up where it lay: round the place where they rest, and in the shade they use at noon.
  for (let k = 0; k < 40 && s.trees.length < s.old + 11; k++) {
    const by = k % 2 && s.old ? s.trees[Math.floor(3 * h(k, 13)) % s.old] : { x: rest[0], z: rest[1] },
      b = 6.283 * h(k, 14),
      d = 4 + 11 * h(k, 15);
    put(by.x + Math.sin(b) * d, by.z + Math.cos(b) * d, 0.14 + 0.24 * h(k, 16) ** 2, 3.2);
  }
  return s;
}
