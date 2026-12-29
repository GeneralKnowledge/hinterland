// What stands along the boundaries of a hamlet and in its yards: which stretch of wall is whose, where trees were left to grow in it, and where each
// family found room for a barn, a shed, the bees and the dung heap. Only where; farmyard.js draws it. yards(o) = {
//   pieces: [{ pts, by, near, seed, trees }]  a stretch of boundary: whose it is, and who else is glad of it (as '0', '1' ... a plot, 'c0' a close, 'f0' a field)
//   trees: [{ x, z, s, ... }]  every living tree in them
//   crofts: [{ barn, shed, bees, dung, coop, rick }]  each { x, z, yaw, r } or null, for each plot
//   closes: [{ shed, trough }] }
import { hash } from 'base/random.js';
import { runs, trunks } from 'base/bounds.js';
import { inside, turn } from '../steading.js';
import { away, barred, core, grown, way, within1 } from './bounds.js';

const { hypot, max, sin, cos, atan2 } = Math,
  D = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
// How common each kind of boundary is, by the land: what lies about, and what grows.
const LAND = {
  wood: { trees: 4, stumps: 2.2, hedge: 2, rails: 1.6, hurdle: 1.6, wall: 1.6, poles: 0.8 },
  vale: { wall: 5, hedge: 3, trees: 2.6, stumps: 0.6, hurdle: 1.2, rails: 0.8 },
  sand: { wall: 6, hurdle: 1.6, poles: 1.4, rails: 0.5 },
};
const kinds = (o, what) => {
  const l = { ...(LAND[o.node.land] ?? LAND[o.dry ? 'sand' : 'vale']) };
  if (what === 'c') Object.assign(l, { hurdle: 0, wall: 1.5 * l.wall }); // cattle lean on things
  if (what === 'f') Object.assign(l, { hurdle: 0, poles: 0, none: 5 }); // many a side of a field was never closed
  return l;
};
export const yards = o => (o.yards ??= make(o));
function make(o) {
  const g = grown(o),
    all = [
      ...g.crofts.map((c, i) => ({ id: String(i), c })),
      ...g.closes.map((c, i) => ({ id: 'c' + i, c })),
      ...g.fields.map((c, i) => ({ id: 'f' + i, c })),
    ],
    pieces = [];
  all.forEach(({ id, c }, n) => {
    let now = null;
    for (let i = 1; i < c.line.length; i++) {
      const [a, b] = [c.line[i - 1], c.line[i]],
        m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        by = all.map((e, k) => (k !== n && away(e.c.line, ...m) < 1.5 ? k : -1)).filter(k => k >= 0);
      // what somebody older has walled already need not be walled twice, but the end is brought up to it
      if (c.open?.[i] || by.some(k => k < n)) {
        if (now) now.pts.push(...meet(b, now.pts.at(-1), by, all));
        now = null;
        continue;
      }
      const near = by.map(k => all[k].id),
        sig = near.join();
      if (!now || now.sig !== sig) {
        const first = !now && i > 1 ? meet(a, a, all.map((e, k) => k).filter(k => k < n), all) : []; // prettier-ignore
        now = { pts: [...first, a], sig, by: id, near };
        pieces.push(now);
      }
      now.pts.push(b);
    }
  });
  pieces.forEach((p, i) => {
    p.seed = hash(o.k, i, 1631);
    p.kinds = kinds(o, p.by[0]);
    p.trees = (o.dry ? [] : trunks(p.pts, p)).map(t => ({ ...t, seed: hash(o.k + i, t.k, 1632) }));
  });
  return {
    pieces,
    trees: pieces.flatMap(p => p.trees),
    crofts: g.crofts.map((c, i) => furnish(o, c, i, g)),
    closes: g.closes.map((c, i) => shelter(o, c, i, pieces)),
  };
}
// The nearest corner or place on one of those lines, if it is close enough to go on to.
function meet(b, from, by, all) {
  let best = null;
  for (const k of by)
    all[k].c.line.forEach((q, i, l) => {
      if (!i) return;
      const p = l[i - 1],
        u = [q[0] - p[0], q[1] - p[1]],
        t = max(0, Math.min(1, ((from[0] - p[0]) * u[0] + (from[1] - p[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2 || 1))),
        at = [p[0] + u[0] * t, p[1] + u[1] * t],
        d = D(at, from);
      if (d < 2.2 && d > 0.3 && (!best || d < best.d)) best = { d, at };
    }); // prettier-ignore
  return best ? [best.at] : [];
}

// ------------------------------------------------------------------ yards
export const BARN = { w: 5.6, d: 4.1 },
  SHED = { w: 3, d: 2 };
// Room in a garden for one thing after another, the largest first. Nobody builds on beds, across the way to the door, or against a gate.
function furnish(o, c, i, g) {
  const p = o.plots[i],
    C = core(p),
    r = q => hash(o.k + 7 * i, q, 1633),
    taken = [],
    gate = c.gate && [c.gate.x, c.gate.z],
    door = turn(p, 0, -p.d / 2 - 1),
    free = (x, z, R) => {
      if (!within1(c.line, x, z) || away(c.line, x, z) < R + 0.35) return false;
      const [u, v] = inside(o, p, x, z);
      if (hypot(max(0, C[0] - u, u - C[1]), max(0, C[2] - v, v - C[3])) < R + 0.2) return false;
      if (gate)
        for (let t = 0; t <= 1; t += 0.1)
          if (D([x, z], [gate[0] + (door[0] - gate[0]) * t, gate[1] + (door[1] - gate[1]) * t]) < R + 1.2) return false; // prettier-ignore
      return taken.every(q => D([q.x, q.z], [x, z]) > q.r + R + 0.7);
    },
    // from the gate and from the door one gets to the front of it, whatever corners the wall has
    got = ([x, z], R, yaw) =>
      [0.05, 0.4].every(d => {
        const to = [x - sin(yaw) * (R + d), z - cos(yaw) * (R + d)];
        return [door, c.ins ?? gate].every(a => !a || way(o, a, to, g).every((q, j, l) => !j || !barred(g, l[j - 1], q))); // prettier-ignore
      }),
    find = (R, q) => {
      let best = null;
      for (let k = 0; k < 160; k++) {
        const d = 5 + 0.1 * k,
          a = k * 2.399 + r(q) * 6.283,
          x = p.mx + sin(a) * d,
          z = p.mz + cos(a) * d;
        if (!free(x, z, R)) continue;
        // near the house, and close to a wall
        const e = 0.5 * D([x, z], [p.x, p.z]) + away(c.line, x, z) + 2 * hash(k, q, 1634);
        // its front to the house, more or less
        const yaw = atan2(x - p.x, z - p.z) + 0.7 * (r(q + 1) - 0.5);
        if ((!best || e < best.e) && got([x, z], R, yaw)) best = { x, z, r: R, yaw, e };
      }
      if (!best) return null;
      const l = { x: best.x, z: best.z, r: R, yaw: best.yaw };
      taken.push(l);
      return l;
    };
  return {
    barn: find(p.hall ? 4 : 3.4, 1),
    shed: find(1.75, 3),
    dung: find(1.1, 5),
    rick: find(1.2, 7),
    bees: o.dry ? null : find(0.9, 9),
    coop: find(0.8, 11),
  };
}
// In a close: somewhere for the beasts to stand out of the rain, against the wall, between two of its trees if they stand right for it; and water by the gate.
function shelter(o, c, i, pieces) {
  let best = null;
  const gate = [c.gate.x, c.gate.z],
    see = (a, b, trees) => {
      const L = D(a, b),
        x = (a[0] + b[0]) / 2,
        z = (a[1] + b[1]) / 2;
      if (L < 3 || L > 6.4 || D([x, z], gate) < 5) return;
      let n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; // inwards
      if ((c.x - x) * n[0] + (c.z - z) * n[1] < 0) n = [-n[0], -n[1]];
      if ([1.1, 1.8, 3.4].some(k => !within1(c.line, x + n[0] * k, z + n[1] * k))) return;
      const e = (trees ? 20 : 0) + hash(o.k + i, Math.round(L * 40), 1635);
      if (!best || e > best.e) best = { e, trees, x: x + n[0] * (trees ? 0 : 0.7), z: z + n[1] * (trees ? 0 : 0.7), yaw: atan2(-n[0], -n[1]), w: trees ? L : 3.4 }; // prettier-ignore
    };
  for (const p of pieces)
    if (p.by === 'c' + i)
      for (const r of runs(p.pts, p)) {
        if (r.kind !== 'trees') continue;
        const l = p.trees.filter(t => r.pts.some((q, j) => j && D(q, [t.x, t.z]) + D(r.pts[j - 1], [t.x, t.z]) < D(q, r.pts[j - 1]) + 0.02)); // prettier-ignore
        l.forEach((t, j) => j && see([l[j - 1].x, l[j - 1].z], [t.x, t.z], [l[j - 1], t]));
      }
  c.line.forEach((q, j) => j && see(c.line[j - 1], q));
  const u = [sin(c.gate.yaw), cos(c.gate.yaw)],
    e = hash(o.k, i, 1636) < 0.5 ? -1 : 1,
    at = [c.gate.x - u[0] * 2 + u[1] * e * 3.1, c.gate.z - u[1] * 2 - u[0] * e * 3.1],
    trough = within1(c.line, ...at) && away(c.line, ...at) > 0.5 ? { x: at[0], z: at[1], yaw: c.gate.yaw, r: 1 } : null; // prettier-ignore
  if (trough) c.blocks.push({ x: trough.x, z: trough.z, r: 1.1 });
  if (best) {
    c.blocks.push({ x: best.x - 1.1 * sin(best.yaw), z: best.z - 1.1 * cos(best.yaw), r: 0.5 * best.w + 0.4, shed: true }); // prettier-ignore
  }
  return { shed: best, trough };
}
