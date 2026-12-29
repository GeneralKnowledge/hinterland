// Where people of a homestead stand to do something, and how they get from one place to another. Whoever builds the place says where things are, and
// whoever fills the day (days.js) only asks here, so that a barn can be moved without anybody walking into its wall.
//   spots(o)     { well, wood, fire, floor, oven, rick, barn, byre: [x, z, yaw] in the world, with yaw the way somebody looks who works there, or null
//                  middle, ovenAt, rickAt: where those things are themselves, seats: [[x, z, yaw], ...] about the fire, sticks: [[x, z], ...] at the edge of the wood, with 4 m of room, fields: [[x, z, yaw], ...] before the gate of each,
//                  closes: [{ gate, in: [x, z], shed, trough }, ...], plots: [{ door, yard, quern, wash, pen, shed, barn, coop, bees, dung, rick, churn, milk, into }, ...] by number
//                  washing, linen, dairy: the middle of the wash place, the line and the dairy (base/housework.js) as [x, z, yaw], or null }
//   stand(at, p) p, a place of theirs in AT there, in the world
//                barn is the landlord's, where there is one; everybody else's own is in plots. byre is the shed in the nearest pasture.
//   way(o, a, b) the points from one place to another, both included: it depends on nothing else, so the same walk is the same every time
// The boundaries, lanes and gates are bounds.js's, and what stands in the yards is yard.js's.
import { hash } from 'base/random.js';
import { PEN, turn } from '../steading.js';
import { away, barred, cellAt, grown, way as walk, WELL } from './bounds.js';
import { yards, BARN, SHED } from './yard.js';

export { WELL };
const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  { sin, cos, hypot, atan2, floor: whole } = Math,
  kept = new WeakMap();
// Which way somebody at p looks who has q before them.
export const facing = (p, q) => atan2(p[0] - q[0], p[1] - q[1]);

// Round pieces of common ground, on the green or just outside it, out of everybody's way: where corn is threshed, and where bread is baked.
function free(o, r, n, taken) {
  const g = grown(o),
    cells = [...g.crofts, ...g.fields, ...g.closes],
    ways = g.lanes.flatMap(l => l.slice(1).map((q, i) => [l[i], q]));
  for (const room of [0.5, 0.15])
    for (let i = 0; i < 640; i++) {
      const a = hash(o.k, n, 1991) * 6.283 + i * 2.399,
        R = 5 + r + i * 0.07,
        x = o.x + sin(a) * R,
        z = o.z + cos(a) * R;
      if (taken.some(t => D(t, [x, z]) < t[2] + r + 0.7)) continue;
      if (cells.some(c => away(c.line, x, z) < r + 0.3) || cellAt(o, x, z)) continue;
      if (ways.some(w => (R > 11 || D(w[1], [o.x, o.z]) > 9) && off(...w, x, z) < r + room)) continue;
      if (o.near.some(s => off([s[0], s[1]], [s[2], s[3]], x, z) < r + 2.6)) continue;
      if (o.paths.some(s => off([s[0], s[1]], [s[2], s[3]], x, z) < r + 1)) continue;
      if (R > 11 && !o.lay(x, z)) continue;
      // and nothing between it and where people walk
      const l = walk(o, [o.x, o.z], [x, z]);
      if (l.reduce((v, q, i) => v + (i && D(q, l[i - 1])), 0) > 2 * R + 25) continue; // a stone's throw off, but all the way round the gardens
      if (cells.some(c => l.some((q, i) => i && [0.25, 0.5, 0.75, 1].some(t => away(c.line, l[i - 1][0] + (q[0] - l[i - 1][0]) * t, l[i - 1][1] + (q[1] - l[i - 1][1]) * t) < 0.35)))) continue; // prettier-ignore
      return [x, z, r];
    }
  return null;
}
function off(a, b, x, z) {
  const u = b[0] - a[0],
    v = b[1] - a[1],
    t = Math.min(1, Math.max(0, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1)));
  return hypot(a[0] + u * t - x, a[1] + v * t - z);
}
// Whether somebody gets to p and about it from the green without climbing over a wall: a corner between walls may have no way in.
const reached = (o, g, [x, z]) =>
  Array.from({ length: 13 }, (_, i) => (i ? [x + 3 * sin(i * 0.524), z + 3 * cos(i * 0.524)] : [x, z])).every(
    p => walk(o, [o.x, o.z], p).every((q, i, l) => !i || !barred(g, l[i - 1], q)),
  );
// Where the wood begins, in up to eight directions: room for somebody to look for sticks in, that nobody has walled in.
function edges(o) {
  const g = grown(o),
    cells = [...g.crofts, ...g.fields, ...g.closes],
    l = [];
  for (let i = 0; i < 8 && !o.dry; i++) {
    const a = (i + 0.6 * hash(o.k, i, 1992)) * 0.785;
    for (let R = 38; R < 84; R += 3) {
      const x = o.x + sin(a) * R,
        z = o.z + cos(a) * R;
      if (cellAt(o, x, z) || cells.some(c => away(c.line, x, z) < 4.2) || !o.lay(x, z)) continue;
      if (o.near.some(s => off([s[0], s[1]], [s[2], s[3]], x, z) < 7)) continue;
      if (!reached(o, g, [x, z])) continue;
      l.push([x, z]);
      break;
    }
  }
  return l;
}
export function spots(o) {
  let s = kept.get(o);
  if (s) return s;
  const G = grown(o),
    Y = yards(o),
    green = (x, z) => [o.x + x, o.z + z],
    at = (p, q) => [...p, facing(p, q)],
    well = green(...WELL),
    chop = green(-4.6, 3.4),
    taken = [
      [...well, 1.6],
      [...chop, 1.4],
      [o.x, o.z, 3.4],
    ];
  const [floor, oven, rick] = [
    [3.1, 1],
    [2.5, 2],
    [1.8, 3],
  ].map(([r, n]) => {
    const c = free(o, r, n, taken);
    if (c) taken.push(c);
    return c;
  });
  // where they wash, hang it up and make cheese: each with its front to the green
  const [washing, linen, dairy] = [
    [3, 4],
    [2.5, 5],
    [2.6, 6],
  ].map(([r, n]) => {
    const c = free(o, r, n, taken);
    if (c) taken.push(c);
    return c && [c[0], c[1], atan2(c[0] - o.x, c[1] - o.z)];
  });
  o.stands = [
    [oven, 1.9],
    [rick, 1.7],
    [washing, 2.9],
    [linen, 2.3],
    [dairy, 2.5],
  ].flatMap(([c, r]) => (c ? [[c[0], c[1], r]] : []));
  // from the side the green is on
  const before = (c, r) => {
      if (!c) return null;
      const d = D(c, [o.x, o.z]);
      return at([c[0] + ((o.x - c[0]) / d) * r, c[1] + ((o.z - c[1]) / d) * r], c);
    },
    // in front of something that stands in a yard, d from its middle; what is built there has its front towards -yaw
    front = (e, d) => (e ? [e.x - sin(e.yaw) * d, e.z - cos(e.yaw) * d, e.yaw + Math.PI] : null),
    closes = G.closes.map((c, i) => {
      const { shed, trough } = Y.closes[i],
        { x, z, yaw } = c.gate;
      return {
        gate: [x + sin(yaw), z + cos(yaw), yaw],
        in: [c.x, c.z],
        shed: front(shed, shed?.trees ? 2.6 : 2),
        trough: trough && at([trough.x - 0.9 * sin(yaw), trough.z - 0.9 * cos(yaw)], [trough.x, trough.z]),
      };
    });
  s = {
    well: at(green(WELL[0] - 1.35, WELL[1] + 0.3), well),
    wood: at(green(-4.6, 4.5), chop),
    sticks: edges(o),
    fire: [o.x, o.z, 0],
    seats: Array.from({ length: 12 }, (_, i) => {
      // three to a bench; the benches are look.js's
      const a = whole(i / 3) * 1.5708 + 0.6,
        w = (i % 3) * 0.5 - 0.5,
        p = green(sin(a) * 2.7 + cos(a) * w, cos(a) * 2.7 - sin(a) * w);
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
    byre: closes.map(c => c.shed).find(Boolean) ?? null,
    closes,
    fields: G.fields.map(({ gate, f }) => {
      if (!gate) return at(green(f.x, f.z), green(f.x, f.z + 1));
      return at([gate.x + 1.4 * sin(gate.yaw), gate.z + 1.4 * cos(gate.yaw)], [gate.x, gate.z]);
    }),
    plots: o.plots.map((p, i) => {
      const door = turn(p, (p.seed - 0.5) * p.w * 0.35, -p.d / 2 - 0.5),
        mill = turn(p, -p.w / 2 - 0.4, -p.d / 2 - 1.3),
        y = Y.crofts[i];
      return {
        door: [...door, p.yaw + Math.PI],
        yard: [...turn(p, 0.3, -p.d / 2 - 1.9), p.yaw],
        quern: [...mill, p.yaw],
        wash: [...turn(p, p.w / 2 - 0.6, -p.d / 2 - 1.3), p.yaw + Math.PI],
        pen: [...turn(p, PEN.x - PEN.w / 2 - 0.7, PEN.z), p.yaw - Math.PI / 2],
        milk: [...turn(p, PEN.x - 0.4, PEN.z - 1.15), p.yaw - Math.PI / 2],
        back: turn(p, PEN.x - PEN.w / 2 - 0.7, PEN.z + PEN.d / 2 + 0.4), // the corner that who comes from behind the pen goes round
        into: [-0.7, 0.6].map(e => turn(p, PEN.x - PEN.w / 2 + e, PEN.z - PEN.d / 2 + 0.93)),
        barn: front(y.barn, BARN.d / 2 + 0.9),
        shed: front(y.shed, SHED.d / 2 + 0.8),
        coop: front(y.coop, 1.2),
        bees: front(y.bees, 1.3),
        dung: front(y.dung, 1.5),
        rick: front(y.rick, 1.6),
        churn: [...turn(p, -p.w / 2 + 0.75, -p.d / 2 - 0.5), p.yaw],
      };
    }),
  };
  const hall = o.plots.findIndex(p => p.hall);
  if (hall >= 0) s.barn = s.plots[hall].barn;
  kept.set(o, s);
  return s;
}
// A place in AT of base/housework.js, for what stands at `at`.
export const stand = (at, [x, z, a = 0]) => [...turn({ x: at[0], z: at[1], yaw: at[2] }, x, z), at[2] + a];
// What stands on the green has to be known first, or the first walk would be another than the second.
export const way = (o, a, b) => (spots(o), [...walk(o, a.slice(0, 2), b.slice(0, 2))]);
