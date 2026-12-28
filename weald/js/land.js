// The ground of the forest: one function of place gives its height, how wet or bare it is, and how thickly the trees stand.
import { noise, smooth, lerp, hash } from 'base/random.js';
import { Lanes } from 'base/lanes.js';
import { balk } from 'base/strips.js';
import { shiresNear, raw, brook, mere, fen, tide, copse } from './shire.js';
import { laid } from 'base/where.js';

// out.rock: above 0 bare earth, below 0 wet. out.hue: how thick the wood is.
export const out = { h: 0, rock: 0, hue: 0 };
export const lived = new Map(); // for each clearing that is open now: { wild: 0..1 how far the forest has it back, used: [which fields are dug] }
const FIELD = 0.16,
  TROD = 0.24;
const lanes = new Lanes({
  near: shiresNear,
  raw,
  pads(r, x, z, e) {
    const l = [];
    for (const p of r.places)
      if (Math.hypot(p.x - x, p.z - z) < e + 130)
        l.push({ p, x: p.x, z: p.z, y: p.y, a: p.R + 2, b: p.R + 48 });
    for (const q of r.ruins)
      if (Math.hypot(q.x - x, q.z - z) < e + q.r * 1.6 + 26)
        l.push({ q, x: q.x, z: q.z, y: q.y, a: q.r, b: q.r * 1.6 + 14 });
    return l;
  },
});
export const road = (x, z) => lanes.road(x, z),
  waysNear = (x, z, r) => lanes.ways(x, z, r);
// Glades, where something came down once and the light got in; and the very old trees, which let nothing stand near them.
export const glade = (x, z) =>
  smooth(0.62, 0.76, noise(x / 131, z / 131, 31) + 0.35 * noise(x / 41, z / 41, 32));
export const OLD = 290,
  eldest = (i, j) =>
    hash(i, j, 41) > 0.55
      ? null
      : { x: (i + 0.1 + 0.8 * hash(i, j, 42)) * OLD, z: (j + 0.1 + 0.8 * hash(i, j, 43)) * OLD };
export function elder(x, z) {
  const i = Math.floor(x / OLD),
    j = Math.floor(z / OLD);
  let b = null,
    d = 1e9;
  for (let a = -1; a <= 1; a++)
    for (let c = -1; c <= 1; c++) {
      const o = eldest(i + a, j + c);
      if (!o) continue;
      const e = Math.hypot(x - o.x, z - o.z);
      if (e < d) {
        d = e;
        b = o;
      }
    }
  return b && { ...b, d };
}
// How far outside the nearest field of a village a place is, below 0 inside it; 99 where there is none near.
export function field(x, z) {
  let b = 99;
  for (const { p } of lanes.at(x, z).pads)
    for (const f of p?.fields ?? []) {
      const dx = x - p.x - f.x,
        dz = z - p.z - f.z;
      b = Math.min(b, -Math.min(f.w - Math.abs(dx * f.c - dz * f.s), f.d - Math.abs(dx * f.s + dz * f.c)));
    }
  return b;
}
export const sample = (x, z) => laid('weald', x, z, own(x, z));
export function own(x, z) {
  let h = raw(x, z),
    wood = 1 - glade(x, z),
    worn = 0,
    wet = 0;
  const b = brook(x, z),
    { d: bd, level, w, pool, cut } = b,
    t = lanes.at(x, z);
  let best = 1e9,
    by = 0,
    use = 0;
  for (const p of t.ways) {
    const m = Math.max(0, Math.min(1, ((x - p.a[0]) * p.dx + (z - p.a[1]) * p.dz) * p.o)),
      d = Math.hypot(x - p.a[0] - p.dx * m, z - p.a[1] - p.dz * m);
    if (d < best) {
      best = d;
      by = p.y0 + p.dy * m;
      use = p.use;
    }
  }
  if (best < 16) {
    const near = smooth(w + 1, w + 14, bd);
    h = lerp(h, by, (1 - smooth(2.2, 16, best)) * near);
    const n = noise(x / 5, z / 5, 33),
      k = smooth(2.0, 0.6, best + 0.7 * n) * (0.55 + 0.45 * use);
    worn = TROD * k;
    h -= 0.1 * k;
    wood *= smooth(1.6, 5.2, best + n);
  } // a way sunk a little between its banks
  for (const o of t.pads) {
    const dx = x - o.x,
      dz = z - o.z,
      e = Math.hypot(dx, dz);
    if (e > 135) continue;
    const k = 1 - smooth(o.a, o.b, e + 4 * noise(x / 14, z / 14, 34));
    if (k > 0) h = lerp(h, o.y, k * 0.92);
    if (o.q) {
      if (o.q.type !== 'barrow')
        wood *= lerp(1, smooth(o.q.r * 0.55, o.q.r * 1.05, e), o.q.type === 'stones' ? 1 : 0.85);
      if (o.q.type === 'barrow') {
        const m = 1 - smooth(3, 13, e);
        h += 4.6 * m;
        wood *= 1 - m;
      }
      if (o.q.type === 'den') {
        const c = Math.cos(o.q.yaw),
          s = Math.sin(o.q.yaw),
          X = dx * c - dz * s,
          Z = dx * s + dz * c,
          m =
            (1 - smooth(3, 13, e + noise(x / 5, z / 5, 47))) *
            (1 - (1 - smooth(1.7, 3.4, Math.abs(X))) * smooth(-4.4, -5.6, Z));
        h += 5.4 * m;
        wood *= Z < -5 ? smooth(4, 9, Math.abs(X)) : 1;
        if (Z < -7)
          worn = Math.max(
            worn,
            TROD * smooth(2.4, 0.8, Math.abs(X) + 0.5 * noise(x / 3, z / 3, 48)) * smooth(-19, -11, Z),
          );
      }
      if (o.q.type === 'ring') h -= 3.4 * (1 - smooth(15, 33, e));
      continue;
    }
    const L = lived.get(o.p.id),
      wild = L ? L.wild : o.p.folk ? 0 : 1;
    wood *= lerp(smooth(50, 84, e + 12 * noise(x / 23, z / 23, 35)), 1, wild * 0.8);
    if (wild >= 1) continue;
    const u = 6 * noise(x / 7, z / 7, 36);
    worn = Math.max(worn, TROD * smooth(24, 13, e + u) * (1 - wild));
    o.p.fields.forEach((f, i) => {
      const a = (dx - f.x) * f.c - (dz - f.z) * f.s,
        q = (dx - f.x) * f.s + (dz - f.z) * f.c,
        m = Math.min(f.w - Math.abs(a), f.d - Math.abs(q));
      if (m > -6) {
        wood *= smooth(0, -6, m);
        if (m > 0 && (L ? L.used[i] : f.used))
          worn = Math.max(worn, FIELD * smooth(0, 1.2, m + 0.1 * u) * balk(f, a) * (1 - wild));
      }
    });
  }
  h += 0.22 * noise(x / 6.3, z / 6.3, 37) + 0.35 * noise(x / 17, z / 17, 38) * wood; // roots, hollows, places where trees fell
  if (bd < w + 9) {
    h = lerp(h, level + 0.42, 1 - smooth(w, w + 8, bd));
    const steep = cut * smooth(5, 12, best); // but nobody leads a road over it there
    h = lerp(h, Math.max(h, level + 1.15), steep * smooth(w + 0.3, w + 1.1, bd) * smooth(w + 9, w + 4, bd));
    h = lerp(
      h,
      level - 0.62 - 0.6 * pool + 0.16 * noise(x / 2.7, z / 2.7, 39),
      1 - smooth(w * 0.35, w + 0.7, bd),
    );
    wet = 1 - smooth(w - 0.4, w + 2.6 - 1.9 * steep, bd + 0.8 * noise(x / 4, z / 4, 40));
    wood *= smooth(w + 0.5, w + 5, bd);
  }
  const { m, e } = mere(x, z);
  if (m && e < m.r + 60) {
    // the shore of a mere: a strip of bare wet ground, and then the bottom going down
    if (e < m.r + 9) {
      h = lerp(h, m.y - 0.35 - 5.5 * smooth(m.r - 2, m.r * 0.3, e), smooth(m.r + 8, m.r - 4, e));
      wet = Math.max(wet, smooth(m.r + 5, m.r - 1, e + noise(x / 4, z / 4, 40)));
    }
    wood *= smooth(m.r + 5, m.r + 34, e + 9 * noise(x / 19, z / 19, 41));
  }
  const { f, e: fe } = fen(x, z);
  if (f && fe < f.r + 55) {
    // a fen: hummocks a hand above the water, shallows between them, and a pool or two that nobody has seen the bottom of
    let g = f.y - 0.04 + 0.42 * noise(x / 9, z / 9, 346) + 0.2 * noise(x / 3.7, z / 3.7, 347),
      deep = 0;
    for (const p of f.pools) {
      const d = Math.hypot(x - p.x, z - p.z) + 2.6 * noise(x / 7, z / 7, 348),
        k = smooth(p.r + 2.5, p.r - 4.5, d);
      if (k > 0) {
        g = lerp(g, f.y - p.deep, k);
        deep = Math.max(deep, k);
      }
    }
    g = lerp(g, f.y + 0.42 + 0.02 * Math.max(0, fe - f.r), smooth(f.r - 7, f.r + 1, fe));
    h = lerp(g, h, smooth(f.r + 5, f.r + 55, fe));
    // as wet as reeds like it, and only the pools too wet for them
    wet = Math.max(wet, lerp(lerp(0.27, 0.1, smooth(f.y - 0.05, f.y + 0.3, g)), 0.95, deep) * smooth(f.r + 2, f.r - 5, fe)); // prettier-ignore
    wood *= smooth(f.r - 4, f.r + 26, fe + 9 * noise(x / 19, z / 19, 41));
  }
  // ground that is only damp, near water: too little for reeds or mud, enough for ferns and moss (`wet` up to 0.009, see DAMP in grows.js)
  if (wet < 0.009) {
    const n = 9 * noise(x / 21, z / 21, 349);
    let near = smooth(w + 30, w + 5, bd + n);
    if (m) near = Math.max(near, smooth(m.r + 42, m.r + 10, e + n));
    if (f) near = Math.max(near, smooth(f.r + 45, f.r + 8, fe + n));
    wet = Math.max(wet, 0.009 * near);
  }
  const { c, e: ce, part, open } = copse(x, z);
  if (c && ce < c.r + 12) {
    // a bank to keep cattle out, its ditch on their side, and inside as much light as the last cutting has let in
    const bank = Math.exp(-(((ce - c.r) / 1.25) ** 2)),
      ditch = Math.exp(-(((ce - c.r - 2.7) / 1.1) ** 2));
    h += (0.85 * bank - 0.5 * ditch) * (1 - open);
    wood = lerp([0.05, 0.52, 0.72][part], wood, smooth(c.r - 1, c.r + 5, ce));
    wood *= 1 - 0.7 * open * smooth(c.r + 8, c.r, ce);
    worn *= smooth(c.r - 4, c.r + 4, ce);
  }
  worn *= 1 - wet;
  out.rock = worn > 0.02 && worn > wet ? worn : -wet;
  out.hue = Math.max(0, Math.min(1, wood));
  return (out.h = h);
}
export function water(x, z) {
  const { m, e } = mere(x, z);
  if (m && e < m.r + 12) return m.y;
  const { f, e: fe } = fen(x, z);
  if (f && fe < f.r + 4) return f.y + tide.y;
  const b = brook(x, z);
  return b.d < b.w + 1 ? b.level : -Infinity;
}
