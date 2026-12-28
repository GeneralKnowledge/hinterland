// Where people of a homestead stand to do something, and how they get from one place to another. Whoever builds the place says where things are, and
// whoever fills the day (days.js) only asks here, so that a barn can be moved without anybody walking into its wall.
//   spots(o)     { well, wood, fire, floor, oven, rick, barn, byre: [x, z, yaw] in the world, with yaw the way somebody looks who works there, or null
//                  wait: where others stand meanwhile, seats: [[x, z, yaw], ...] about the fire, closes, fields: [[x, z, yaw], ...] one gate each,
//                  plots: [{ door, yard, quern, wash, pen, shed }, ...] by number
//                  washing, linen, dairy: the middle of the wash place, the line and the dairy (base/housework.js) as [x, z, yaw], or null
//                  stand(at, p): p, a place of theirs in AT, in the world;  churn: in each of plots, where somebody stands at it }
//   way(o, a, b) the points from one place to another, both included: it depends on nothing else, so the same walk is the same every time
import { hash } from 'base/random.js';
import { PEN, inside, turn } from '../steading.js';

const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  { sin, cos, abs, max, hypot, atan2, sign } = Math,
  kept = new WeakMap();
// Which way somebody at p looks who has q before them.
export const facing = (p, q) => atan2(p[0] - q[0], p[1] - q[1]);
export const WELL = [4.4, -2.6];

// Round pieces of free ground near the green, out of everybody's way: where corn is threshed, and where bread is baked.
function free(o, r, n, taken) {
  for (let i = 0; i < 160; i++) {
    const a = hash(o.k, n, 1991) * 6.283 + i * 2.399,
      R = 9 + r + i * 0.07,
      x = o.x + sin(a) * R,
      z = o.z + cos(a) * R;
    if (o.plots.some(p => hypot(p.mx - x, p.mz - z) < 9.4 + r)) continue;
    if (o.fields.some(f => hypot(o.x + f.x - x, o.z + f.z - z) < hypot(f.w, f.d) + r)) continue;
    if (taken.some(t => hypot(t[0] - x, t[1] - z) < t[2] + r + 0.8)) continue;
    if (o.near.some(s => off(s, x, z) < r + 2.6)) continue;
    if (o.way.slice(0, 4).some((p, i, l) => i && off([...l[i - 1], ...p], x, z) < r + 1)) continue;
    return [x, z, r];
  }
  return null;
}
function off(s, x, z) {
  const vx = s[2] - s[0],
    vz = s[3] - s[1],
    t = Math.min(1, max(0, ((x - s[0]) * vx + (z - s[1]) * vz) / (vx * vx + vz * vz || 1)));
  return hypot(x - s[0] - vx * t, z - s[1] - vz * t);
}
export function spots(o) {
  let s = kept.get(o);
  if (s) return s;
  const green = (x, z) => [o.x + x, o.z + z],
    at = (p, q) => [...p, facing(p, q)],
    well = green(...WELL),
    chop = green(-4.6, 3.4),
    taken = [
      [...well, 1.6],
      [...chop, 1.4],
      [o.x, o.z, 4],
    ],
    floor = free(o, 3.1, 1, taken);
  if (floor) taken.push(floor);
  const oven = free(o, 2.5, 2, taken);
  if (oven) taken.push(oven);
  const rick = free(o, 1.8, 3, taken);
  if (rick) taken.push(rick);
  // where they wash, hang it up and make cheese: each with its front to the green
  const [washing, linen, dairy] = [
      [3, 4],
      [2.5, 5],
      [2.6, 6],
    ].map(([r, n]) => {
      // prettier-ignore
      const c = free(o, r, n, taken);
      if (c) taken.push(c);
      return c && [c[0], c[1], atan2(c[0] - o.x, c[1] - o.z)];
    }),
    // from the side the green is on
    before = (c, r) => {
      if (!c) return null;
      const d = hypot(o.x - c[0], o.z - c[1]);
      return at([c[0] + ((o.x - c[0]) / d) * r, c[1] + ((o.z - c[1]) / d) * r], c);
    };
  s = {
    well: at(green(WELL[0] - 1.35, WELL[1] + 0.3), well),
    wood: at(green(-4.6, 4.5), chop),
    fire: [o.x, o.z, 0],
    seats: Array.from({ length: 12 }, (_, i) => {
      // three to a bench; the benches are look.js's
      const a = floor4(i) * 1.5708 + 0.6,
        w = (i % 3) * 0.5 - 0.5,
        p = green(sin(a) * 2.66 + cos(a) * w, cos(a) * 2.66 - sin(a) * w);
      return [...p, a];
    }),
    floor: before(floor, 0.9),
    middle: floor,
    oven: before(oven, 2.2),
    ovenAt: oven && [oven[0], oven[1], before(oven, 1)[2]],
    rick: before(rick, 1.9),
    rickAt: rick,
    washing,
    linen,
    dairy,
    barn: null,
    byre: null,
    closes: [],
    fields: o.fields.map(f => {
      // the side nearest to the green
      const edge = [
        [0, f.d + 0.8],
        [0, -f.d - 0.8],
        [f.w + 0.8, 0],
        [-f.w - 0.8, 0],
      ].map(([u, v]) =>
        // prettier-ignore
        green(f.x + u * f.c + v * f.s, f.z - u * f.s + v * f.c),
      );
      edge.sort((a, b) => D(a, [o.x, o.z]) - D(b, [o.x, o.z]));
      return at(edge[0], green(f.x, f.z));
    }),
    plots: o.plots.map(p => {
      const door = turn(p, (p.seed - 0.5) * p.w * 0.35, -p.d / 2 - 0.5),
        mill = turn(p, -p.w / 2 - 0.4, -p.d / 2 - 1.3);
      return {
        door: [...door, p.yaw + Math.PI],
        yard: [...turn(p, 0.3, -p.d / 2 - 1.9), p.yaw],
        quern: [...mill, p.yaw],
        wash: [...turn(p, p.w / 2 - 0.6, -p.d / 2 - 1.3), p.yaw + Math.PI],
        pen: [...turn(p, PEN.x - PEN.w / 2 - 0.7, PEN.z), p.yaw - Math.PI / 2],
        shed: null,
        churn: [...turn(p, -p.w / 2 + 0.75, -p.d / 2 - 0.5), p.yaw],
      };
    }),
  };
  kept.set(o, s);
  return s;
}
// A place in AT of base/housework.js, for what stands at `at`.
export const stand = (at, [x, z, a = 0]) => [...turn({ x: at[0], z: at[1], yaw: at[2] }, x, z), at[2] + a];
const floor4 = i => Math.floor(i / 3);

// ------------------------------------------------------------------ the way there
// Whose ground a place is on, garden and all.
const whose = (o, [x, z]) =>
  o.plots.find(p => {
    const [u, v] = inside(o, p, x, z);
    return abs(u) < p.w / 2 + 3.4 && v > -p.d / 2 - 2.2 && v < 13;
  }) ?? null;
const front = p => turn(p, 0, -max(p.d / 2 + 2.6, hypot(p.w, p.d) / 2 + 0.9));
export function way(o, a, b) {
  const p = whose(o, a),
    q = whose(o, b),
    // 2 behind the house, 1 or -1 to one side of it, 0 before it
    kind = (r, x) => {
      const [u, v] = inside(o, r, ...x);
      return v > r.d / 2 + 0.3 ? 2 : v > -r.d / 2 - 0.3 && abs(u) > r.w / 2 ? sign(u) : 0;
    },
    out = (r, x) => {
      const k = kind(r, x),
        corner = (e, v) => turn(r, e * (r.w / 2 + 1.2), v);
      return k === 2
        ? [corner(1, r.d / 2 + 0.9), corner(1, -r.d / 2 - 1)]
        : k
          ? [corner(k, -r.d / 2 - 1)]
          : [];
    };
  a = a.slice(0, 2);
  b = b.slice(0, 2);
  if (p && p === q) return kind(p, a) === kind(p, b) ? [a, b] : [a, ...out(p, a), ...out(p, b).reverse(), b];
  const l = [a];
  if (p) l.push(...out(p, a), front(p));
  const to = q ? front(q) : b;
  l.push(...past(o, l.at(-1), to, p, q, 4), to);
  if (q) l.push(...out(q, b).reverse(), b);
  return l;
}
// The steps aside between two places: round whatever homestead, well, fire or oven lies in the way, and then the same again for each half.
function past(o, a, b, p, q, deep) {
  const len = D(a, b);
  if (!deep || len < 0.5) return [];
  const [ux, uz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len],
    { ovenAt, rickAt, washing, linen, dairy } = kept.get(o) ?? {};
  let worst = null;
  const look = (cx, cz, R) => {
    const u = (cx - a[0]) * ux + (cz - a[1]) * uz;
    if (u < 0.3 || u > len - 0.3) return;
    const side = (cz - a[1]) * ux - (cx - a[0]) * uz;
    if (abs(side) < R && (!worst || R - abs(side) > worst.in))
      worst = { in: R - abs(side), cx, cz, s: side > 0 ? 1 : -1, R };
  };
  for (const r of o.plots)
    if (r === p || r === q) look(r.x, r.z, hypot(r.w, r.d) / 2 + 0.3);
    else look(r.mx, r.mz, 9);
  look(o.x + WELL[0], o.z + WELL[1], 1.2);
  look(o.x, o.z, 0.8);
  if (ovenAt) look(ovenAt[0], ovenAt[1], 1.7);
  if (rickAt) look(rickAt[0], rickAt[1], 1.5);
  // unless it is where they are going, or come from
  for (const [c, R] of [
    [washing, 2.9],
    [linen, 2.3],
    [dairy, 2.5],
  ])
    // prettier-ignore
    if (c && D(c, a) > R && D(c, b) > R) look(c[0], c[1], R);
  if (!worst) return [];
  const { cx, cz, s, R } = worst,
    c = [cx + uz * s * (R + 0.7), cz - ux * s * (R + 0.7)];
  return [...past(o, a, c, p, q, deep - 1), c, ...past(o, c, b, p, q, deep - 1)];
}
