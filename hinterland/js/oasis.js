// Where water comes up in the lived-in desert: a hollow in the dunes with one pool, mud and reeds round it, and palms as far as their roots
// reach the water. At most one to a realm, off the road but not far from it, clear of everything people have made. Only where, and how the
// ground lies there; what is drawn on it and who comes is watering.js. Found last, so that nothing else has moved because of it.
import { hash, noise, smooth, lerp } from 'base/random.js';
import { where, fits } from 'base/where.js';
import { mine, realm, SIZE } from 'ashlar/js/realm.js';
import { own, out, waysNear } from 'ashlar/js/land.js';
import { far } from 'base/lanes.js';
import { sites, dens } from './steading.js';

let li = NaN,
  lj = NaN,
  last = null;
const found = new Map(),
  D = (p, x, z) => Math.hypot(p.x - x, p.z - z);
// What sunk() found besides the height: how green the ground is, 0..1, and how wet.
export const G = { green: 0, wet: 0 };

// { id, x, z, y: its water, r, wide, long, c, s, palms: [{ x, z, size }] }
export function oasisOf(i, j) {
  const key = i + ',' + j;
  let o = found.get(key);
  if (o !== undefined) return o;
  if (!sites.length) return null; // the farms have to have their places first (steading.js)
  if (found.size > 1000) found.clear();
  o = null;
  found.set(key, o); // whoever asks while it is being looked for finds nothing
  const h = (k, q) => hash(i * 17 + k, j, 1680 + q),
    was = { ...out };
  if (mine(i, j) && (h(0, 0) < 0.6 || (i === 0 && j === 1))) {
    const R = realm(i, j),
      r = 12 + 7 * h(0, 1),
      all = r + 60;
    let best = 1e9;
    for (let k = 1; k < 220; k++) {
      const x = (i + 0.08 + 0.84 * h(k, 2)) * SIZE,
        z = (j + 0.08 + 0.84 * h(k, 3)) * SIZE;
      if (!fits('ashlar', x, z, all + 60) || where.taken?.(x, z, all) || where.crossed?.(x, z, all)) continue;
      if (R.places.some(p => D(p, x, z) < p.R + all + 60)) continue;
      if (R.ruins.some(q => D(q, x, z) < q.r * 2.4 + all + 15)) continue;
      if (sites.some(s => D(s, x, z) < all + 130)) continue;
      if (dens.some(l => Math.hypot(l[0] - x, l[1] - z) < 90)) continue;
      const near = waysNear(x, z, 420).reduce((d, s) => Math.min(d, off(s, x, z)), 999);
      if (near < all) continue;
      let lo = 1e9,
        hi = -1e9,
        y = 0;
      for (let q = 0; q < 12; q++) {
        const e = own(x + Math.cos(q * 0.5236) * (r + 62), z + Math.sin(q * 0.5236) * (r + 62));
        lo = Math.min(lo, e);
        hi = Math.max(hi, e);
        y += e / 12;
      }
      const mid = own(x, z),
        score = (hi - lo) * 0.6 + 0.9 * Math.max(0, mid - y + 3) + (near > 400 ? 9 : near / 90);
      if (score >= best) continue;
      best = score;
      o = { id: 'oasis ' + key, x, z, y: Math.min(y - 2.6, lo + 0.4), r };
    }
    if (o) {
      const t = h(0, 4) * 3.14,
        wide = 0.74 + 0.2 * h(0, 5);
      Object.assign(o, { wide, long: 1 / wide, c: Math.cos(t), s: Math.sin(t), palms: [] });
      // They stand in families, young ones round the foot of an old one, leaning over the water where they can.
      for (let k = 0; k < 170 && o.palms.length < 64; k++) {
        const a = h(k, 6) * 6.283,
          d = o.r + 4 + 27 * h(k, 7) ** 1.5,
          x = o.x + Math.cos(a) * d,
          z = o.z + Math.sin(a) * d,
          e = reach(o, x, z);
        if (e < o.r + 2.6 || e > o.r + 30 || o.palms.some(p => D(p, x, z) < 2.9)) continue;
        if (noise(x / 13, z / 13, 1690) < -0.25) continue; // gaps, to come through
        const size = 0.72 + 0.5 * h(k, 8);
        o.palms.push({ x, z, size });
        for (let q = 0; q < 3; q++)
          if (h(k * 3 + q, 9) < 0.4) {
            const b = h(k * 3 + q, 10) * 6.283;
            o.palms.push({ x: x + 1.1 * Math.cos(b), z: z + 1.1 * Math.sin(b), size: 0.22 + 0.3 * h(k * 3 + q, 11) });
          } // prettier-ignore
      }
      // One stretch of shore is bare, where the palms leave the widest gap: no reeds, and from there one sees who comes. Its middle, as atan2(x, z) has it.
      const round = [...Array(24).keys()].map(k => {
        const a = k * 0.2618;
        return [Math.min(3, ...o.palms.filter(p => D(p, o.x, o.z) < o.r + 16).map(p => apart(Math.atan2(p.x - o.x, p.z - o.z), a))), a]; // prettier-ignore
      });
      o.beach = round.sort((a, b) => b[0] - a[0])[0][1];
      found.set(key, o);
    }
  }
  Object.assign(out, was);
  li = NaN; // the ground may have been asked for here meanwhile
  return o;
}
const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export const off = (s, x, z) => {
  const u = s[2] - s[0],
    v = s[3] - s[1],
    t = Math.max(0, Math.min(1, ((x - s[0]) * u + (z - s[1]) * v) / (u * u + v * v || 1)));
  return Math.hypot(s[0] + u * t - x, s[1] + v * t - z);
};
// How far out a place is: at o.r the water ends.
export function reach(o, x, z) {
  const dx = x - o.x,
    dz = z - o.z,
    e = Math.hypot((dx * o.c + dz * o.s) * o.wide, (dz * o.c - dx * o.s) * o.long);
  return e + smooth(0, o.r * 0.6, e) * (3.2 * noise(x / 16, z / 16, 1691) + 0.9 * noise(x / 5, z / 5, 1692));
}
const here = (x, z) => {
  const i = Math.floor(x / SIZE),
    j = Math.floor(z / SIZE);
  if (i !== li || j !== lj || !sites.length) {
    // more than 2 km off nobody makes out a pool, and to look for it every village there would have to be laid out first
    if (far.on && !found.has(i + ',' + j)) return null;
    last = oasisOf(i, j);
    li = i;
    lj = j;
  }
  return last && Math.abs(x - last.x) < 170 && Math.abs(z - last.z) < 170 ? last : null;
};
// The ground there, given what it would be without.
export function sunk(x, z, h) {
  G.green = G.wet = 0;
  const o = here(x, z);
  if (!o) return h;
  const e = reach(o, x, z),
    q = e - o.r;
  if (q > 105) return h;
  let y = o.y + 0.12 + 0.05 * Math.max(0, q) + (0.16 * noise(x / 11, z / 11, 1693) + 0.07 * noise(x / 3, z / 3, 1694)) * smooth(0, 5, q); // prettier-ignore
  if (q < 1.5) y = lerp(y, o.y - 0.3 - 1.9 * smooth(-1, -o.r * 0.7, q), smooth(1.5, -2.5, q));
  G.wet = q < 5 ? Math.max(0.24 * smooth(5, 0.5, q), 0.95 * smooth(-1.5, -5, q)) : 0;
  G.green = smooth(42, 12, q + 9 * noise(x / 17, z / 17, 1695));
  if (q > -5 && q < 16) {
    const bare = smooth(
      0.62,
      0.4,
      apart(Math.atan2(x - o.x, z - o.z), o.beach) + 0.1 * noise(x / 3, z / 3, 1696),
    );
    G.wet *= 1 - bare * smooth(-5, -2.5, q);
    G.green *= 1 - 0.85 * bare * smooth(16, 7, q);
  }
  return lerp(y, h, smooth(28, 105, q));
}
// How high the water of an oasis stands at a place, or -Infinity where there is none.
export function pool(x, z) {
  const o = here(x, z);
  return o && reach(o, x, z) < o.r + 3 ? o.y : -Infinity;
}
export const oasesNear = (x, z, d) => {
  const l = [];
  for (let i = Math.floor((x - d) / SIZE); i <= Math.floor((x + d) / SIZE); i++)
    for (let j = Math.floor((z - d) / SIZE); j <= Math.floor((z + d) / SIZE); j++) {
      const o = oasisOf(i, j);
      if (o && D(o, x, z) < d) l.push(o);
    }
  return l;
};
