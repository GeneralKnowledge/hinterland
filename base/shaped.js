// A cabin over any outline (plan.js): log walls on a stone foot that goes down to wherever the ground is, one roof that fits, a floor, a doorway and
// small windows, and living trees for corner posts where the outline goes through them. draw() shows it as far as it has got; the rest are sums.
//   plan: { pts: [[x, z] ...] round (0, 0), trees: [how thick the tree at each corner is, or 0], door: { i: wall, t: metres along it }, floor: 'boards' | 'earth',
//     roof: 'straw' | 'grass', ends: 'slope' | 'gable', hearth: { i, t } or nothing,
//     inner: its inner walls (divide() in plan.js, by rooms here), fine: a porch, carved boards and painted shutters,
//     steep: how much steeper than usual the roof is, shut: [[wall, t] ...] windows somebody has nailed up (both from mended.js) }
import { STONE, DAUB, WOOD, THATCH, STRAW, EARTH, GLOW, BURNT } from './homes.js';
import { grassy } from './climbers.js';
import { area, around, divide, gables, grown, inside, parts, roof, strips } from './plan.js';
import { put, stick, rag } from './goods.js';
import { hash } from './random.js';
import { lost, straw, LEAKS, OPEN, WALLS } from './ruin.js';
import { Past, nail, leavings, prop, stub } from './mended.js';

const { hypot, min, max, ceil, round, floor, atan2, cos, sin, abs } = Math,
  no = { solid: false },
  part = (k, a, b) => max(0, min(1, (k - a) / (b - a)));
export const WALL = 2.3, // from the floor to where the roof begins
  LOG = 0.25,
  DOOR = { wide: 1.12, high: 1.96 };
const EAVES = 0.42,
  VERGE = 0.32, // how far the roof stands out over a gable
  MOSS = 20; // cloth dyed olive: what one sees between the blades

// What it takes: a plain cabin of 5.4 by 4.4 comes to 12, as it always has. A tree that stands there already is a post nobody has to cut.
export const wood = plan =>
  max(
    4,
    round(
      (plan.fine ? 6 : 0) +
        0.3 * (plan.inner ?? []).reduce((s, w) => s + hypot(w.a[0] - w.b[0], w.a[1] - w.b[1]), 0) +
        0.36 * around(plan.pts) +
        (plan.floor === 'earth' ? 0.16 : 0.2) * area(plan.pts) -
        0.5 * plan.trees.filter(Boolean).length +
        (plan.hearth ? 2 : 0),
    ),
  );
// How the ground lies under it: { lo, hi }. h(x, z): its height.
export function ground(pts, h) {
  const xs = pts.map(p => p[0]),
    zs = pts.map(p => p[1]);
  let lo = 1e9,
    hi = -1e9;
  const see = (x, z) => {
    const y = h(x, z);
    lo = min(lo, y);
    hi = max(hi, y);
  };
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length],
      n = ceil(hypot(b[0] - a[0], b[1] - a[1]) / 0.8);
    for (let k = 0; k < n; k++) see(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n);
  });
  for (let x = min(...xs); x < max(...xs); x += 0.8)
    for (let z = min(...zs); z < max(...zs); z += 0.8) if (inside(pts, x, z)) see(x, z);
  return { lo, hi };
}
// A wall, for whoever wants something on it: where it begins and ends, along it, into the room, how long.
export function wall(pts, i) {
  const a = pts[i],
    b = pts[(i + 1) % pts.length],
    L = hypot(b[0] - a[0], b[1] - a[1]),
    u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  return { a, b, L, u, n: [-u[1], u[0]], yaw: atan2(-u[1], u[0]) };
}
// Heights: the floor lies as high as the highest ground inside, so nothing comes up through it.
export function heights(plan, h) {
  const g = ground(plan.pts, h),
    up = plan.ends === 'gable' ? gables(plan.pts) : [],
    r = roof(plan.pts, EAVES, { still: i => up.includes(i), verge: VERGE }),
    pitch = max(0.36, min(0.85, 2.7 / r.most)) * (plan.steep ?? 1),
    base = g.hi + (plan.floor === 'earth' ? 0.02 : 0.1);
  return { ...g, base, top: base + WALL, roof: r, pitch, ridge: base + WALL + r.most * pitch };
}
// The doorway: its middle at the height of the floor, and which way it looks (out along -n).
export function doorway(plan, h) {
  const w = wall(plan.pts, plan.door.i),
    { base } = heights(plan, h),
    [x, z] = [w.a[0] + w.u[0] * plan.door.t, w.a[1] + w.u[1] * plan.door.t];
  return { x, z, y: base, yaw: w.yaw, out: [-w.n[0], -w.n[1]] };
}
// Where in a wall a door can be, if there is room for one: its middle, as near as can be to t.
export function doorFits(plan, i, t) {
  const { L } = wall(plan.pts, i),
    n = plan.pts.length,
    lo = DOOR.wide / 2 + max(0.22, (plan.trees[i] || 0) + 0.1),
    hi = L - DOOR.wide / 2 - max(0.22, (plan.trees[(i + 1) % n] || 0) + 0.1);
  return hi < lo ? null : max(lo, min(hi, t));
}

// Inner walls for it, by chance k, or none if it is too small: never across the way in, before the fire, or through a window.
export function inner(plan, k, most = 4) {
  const { pts, door, hearth } = plan,
    on = (i, t, s) => {
      const w = wall(pts, i);
      return [w.a[0] + w.u[0] * t + w.n[0] * s, w.a[1] + w.u[1] * t + w.n[1] * s];
    },
    keep = [[...on(door.i, door.t, 0), 0.95], [...on(door.i, door.t, 1), 0.85]]; // prettier-ignore
  if (hearth) keep.push([...on(hearth.i, hearth.t, 0), 1.2], [...on(hearth.i, hearth.t, 1.1), 1.25]);
  pts.forEach((_, i) => windows(plan, i).forEach(t => keep.push([...on(i, t, 0), 0.55])));
  return divide(pts, { luck: n => hash(k, n, 1701), keep, most });
}
const gap = w => {
  const L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]),
    u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L];
  return { L, u, x: w.a[0] + u[0] * w.t, z: w.a[1] + u[1] * w.t };
};
export const GAP = { wide: 1.04, high: 1.9 }; // a doorway between two rooms
// Where the hearth goes: the longest wall without a door in it, in the middle; nowhere if every wall is short.
export function hearthFor(plan) {
  const l = plan.pts
    .map((_, i) => ({ i, L: wall(plan.pts, i).L }))
    .filter(w => w.i !== plan.door.i && w.L > 2.2)
    .sort((a, b) => b.L - a.L)[0];
  return l ? { i: l.i, t: +(l.L / 2).toFixed(2) } : null;
}
// The place of the fire in it, and how high its stack goes.
export function hearthAt(plan, h) {
  if (!plan.hearth) return null;
  const w = wall(plan.pts, plan.hearth.i),
    H = heights(plan, h),
    at = s => [w.a[0] + w.u[0] * plan.hearth.t + w.n[0] * s, w.a[1] + w.u[1] * plan.hearth.t + w.n[1] * s];
  return {
    w,
    at,
    base: H.base,
    lo: H.lo,
    fire: at(0.52),
    top: max(H.top + 1.6, min(H.ridge + 0.55, H.top + 2.6)),
  };
}
// Small windows in wall i, as metres along it: in every wall that is long enough, where the door and the hearth leave room.
export function windows(plan, i) {
  const { L } = wall(plan.pts, i),
    door = plan.door?.i === i ? plan.door.t : null,
    l = door !== null ? [door - 1.7, door + 1.7] : L > 6.5 ? [L * 0.27, L * 0.73] : L > 2.6 ? [L * 0.5] : [];
  return l.filter(
    t =>
      t > 0.75 &&
      t < L - 0.75 &&
      !(plan.hearth?.i === i && abs(t - plan.hearth.t) < 1.15) &&
      !plan.shut?.some(q => q[0] === i && abs(q[1] - t) < 0.1),
  );
}
// Posts that hold up a wide roof in the middle, never before the hearth: [x, z, ...]. H: its heights.
function posts(plan, { roof: { peaks, most } }) {
  const got = [],
    { hearth: q } = plan,
    w = q && wall(plan.pts, q.i),
    fire = q && [w.a[0] + w.u[0] * q.t + w.n[0], w.a[1] + w.u[1] * q.t + w.n[1]];
  if (most > 2.9)
    for (const p of [...peaks].sort((a, c) => c[2] - a[2]))
      if (
        p[2] > 2.4 &&
        inside(plan.pts, p[0], p[1]) &&
        !(fire && hypot(fire[0] - p[0], fire[1] - p[1]) < 1.9) &&
        !(plan.inner ?? []).some(w => hypot(gap(w).x - p[0], gap(w).z - p[1]) < 0.75) &&
        got.every(g => hypot(g[0] - p[0], g[1] - p[1]) > 2.6)
      )
        got.push(p);
  return got;
}
// The rooms as whoever furnishes them needs them, in the building's own frame, heights from where it stands: first the one behind the door, then
// each after one it can be reached from. pts: along the inside of the walls; floor, top: where it stands on, and where the roof begins; doors, windows:
// { x, z, yaw (looking out of that room), wide }, the first door is the way in; posts: [x, z]; hearth: { x, z, yaw (looking into the room), wide, deep } or null.
export function rooms(plan, h) {
  const H = heights(plan, h),
    on = (i, t, s) => {
      const w = wall(plan.pts, i);
      return { x: w.a[0] + w.u[0] * t + w.n[0] * s, z: w.a[1] + w.u[1] * t + w.n[1] * s, yaw: w.yaw };
    },
    e = plan.hearth && on(plan.hearth.i, plan.hearth.t, 0),
    front = { ...on(plan.door.i, plan.door.t, 0), wide: DOOR.wide },
    panes = plan.pts.flatMap((_, i) => windows(plan, i).map(t => ({ ...on(i, t, 0), wide: 0.6, low: 1.05 }))),
    held = posts(plan, H).map(p => [p[0], p[1]]),
    // whether it is in one of this room's walls, or within reach inside it
    at = (r, { x, z, yaw }) => inside(r, x + sin(yaw) * 0.3, z + cos(yaw) * 0.3),
    all = parts(plan.pts, plan.inner).map(r => ({
      r,
      pts: grown(r, -0.17),
      floor: H.base,
      top: H.top,
      doors: at(r, front) ? [front] : [],
      windows: panes.filter(w => at(r, w)),
      posts: held.filter(p => inside(r, ...p)),
      hearth: e && at(r, e) ? { ...e, yaw: e.yaw + Math.PI, wide: 1.7, deep: 1.2 } : null,
      area: area(r),
    }));
  // from the door on, through one doorway after another
  const l = all.filter(r => r.doors.length),
    ways = (plan.inner ?? []).map(w => {
      const { u, x, z } = gap(w),
        yaw = atan2(-u[1], u[0]); // looking out along -n, as wall() does
      return [0, Math.PI].map(q => ({ x, z, yaw: yaw + q, wide: GAP.wide }));
    });
  for (let k = 0; k < l.length; k++)
    for (const two of ways) {
      const out = two.find(d => at(l[k].r, d)),
        into = two.find(d => d !== out),
        next = out && all.find(r => !r.doors.length && at(r.r, into));
      if (!next) continue;
      next.doors.push(into);
      l[k].doors.push(out);
      l.push(next);
    }
  return l.map(({ r, ...q }) => (void r, q));
}
// Only the first of them, which may be all there is. ways: its doorways to the others.
export function room(plan, h) {
  const { doors, ...r } = rooms(plan, h)[0];
  return { ...r, door: doors[0], ways: doors.slice(1) };
}
export function draw(b, k, o, h) {
  const { plan } = o,
    { worn = 0, burnt = 0 } = k < 1 ? {} : o,
    fallen = part(worn, WALLS, 1), // walls come down after the roof
    { pts, trees } = plan,
    n = pts.length;
  if (k < 1) string(b, pts, trees, h);
  if (k <= 0) return {};
  const H = heights(plan, h),
    { base, top } = H,
    seed = q => hash(round(o.x * 10), q, 1501),
    foot = part(k, 0, 0.2),
    rows = floor(((WALL - 0.24) / LOG + 1e-6) * part(k, 0.18, 0.7)),
    all = floor((WALL - 0.24) / LOG + 1e-6),
    log = (WALL - 0.24) / all,
    past = new Past(k < 1 ? {} : o, round(o.x * 10)),
    old = q => past.wood(q), // what a piece of wood looks like: as old as the rest, new, or black
    // how many rows of logs were left on each other in wall i, that far gone
    stood = (i, w, m) =>
      w > WALLS ? max(1, round(rows - part(w, WALLS, 1) * all * (0.35 + 0.6 * seed(i + 500 + 37 * m)))) : 99;
  for (let i = 0; i < n; i++) {
    const w = wall(pts, i),
      from = trees[i] ? trees[i] * 0.75 : 0,
      to = w.L - (trees[(i + 1) % n] ? trees[(i + 1) % n] * 0.75 : 0),
      at = (t, y, s) => [w.a[0] + w.u[0] * t + w.n[0] * s, y, w.a[1] + w.u[1] * t + w.n[1] * s],
      slab = (t0, t1, y0, y1, s0, s1, m, y0b = y0) =>
        b.hex(
          [
            at(t0, y0, s0),
            at(t1, y0b, s0),
            at(t1, y0b, s1),
            at(t0, y0, s1),
            at(t0, y1, s0),
            at(t1, y1, s0),
            at(t1, y1, s1),
            at(t0, y1, s1),
          ],
          m,
        ),
      g = t => h(...at(t, 0, 0).filter((_, q) => q !== 1)),
      door = plan.door?.i === i ? plan.door.t : null,
      holes = [],
      // how many rows of logs still lie on each other in this wall
      left = stood(i, worn, past.n);
    // the foot, stone by stone as the ground goes
    const parts = door === null ? [[from, to]] : [[from, door - DOOR.wide / 2], [door - DOOR.wide / 2, door + DOOR.wide / 2], [door + DOOR.wide / 2, to]]; // prettier-ignore
    parts.forEach(([p, r], j) => {
      const m = ceil((r - p) / 1.3);
      for (let q = 0; q < m; q++) {
        const t0 = p + ((r - p) * q) / m,
          t1 = p + ((r - p) * (q + 1)) / m,
          y0 = g(t0),
          y1 = g(t1),
          lip = 0.2 + 0.05 * seed(i * 40 + q + 13 * j),
          up = max(y0, y1) + 0.1 + (base + 0.2 - max(y0, y1) - 0.1) * foot,
          sill = door !== null && j === 1;
        slab(t0, t1, y0 - 0.5, sill ? min(up, base) : up, -lip, 0.17, { mat: STONE }, y1 - 0.5);
      }
    });
    if (door !== null) holes.push([door - DOOR.wide / 2, door + DOOR.wide / 2, -1, DOOR.high + 0.02]);
    for (const t of windows(plan, i)) holes.push([t - 0.3, t + 0.3, 1.05, 1.62]);
    const spans = (y0, y1) => {
      let l = [[from, to]];
      for (const [t0, t1, a, c] of holes)
        if (y0 < c - 0.03 && y1 > a + 0.03) l = l.flatMap(([p, q]) => (t1 <= p || t0 >= q ? [[p, q]] : [[p, t0], [t1, q]])); // prettier-ignore
      return l.filter(([p, q]) => q - p > 0.05);
    };
    // Rows r0 to r1 of a wall that had fallen, made good with whatever there was: boards set upright, mud between posts, or field stones.
    const infill = (what, r0, r1, l) => {
      const y0 = 0.2 + r0 * log,
        y1 = 0.2 + r1 * log,
        q = m => seed(i * 90 + m + 31 * l.n),
        columns = (step, wide, s0, s1, m) => {
          for (let t = from, j = 0; t < to - 0.04; j++) {
            const w = min(to - t, step * (0.75 + 0.5 * q(600 + j)));
            let l = [[y0, y1]];
            const t1 = min(to, t + (wide ?? w - 0.012));
            for (const [a, c, y, z] of holes) if (t < c - 0.02 && t1 > a + 0.02) l = l.flatMap(([p, r]) => (z <= p || y >= r ? [[p, r]] : [[p, y], [z, r]])); // prettier-ignore
            for (const [p, r] of l)
              if (r - p > 0.06)
                slab(t, t1, base + p, base + r, s0 - 0.03 * q(640 + j), s1, {
                  ...m,
                  seed: q(680 + j),
                  ...no,
                });
            t += w;
          }
        };
      if (what === 'boards') return columns(0.3, null, -0.09, 0.05, past.fresh(l));
      if (what === 'daub') {
        // one smooth face, cut only where a window or the door begins or ends
        const ys = [y0, ...holes.flatMap(q => [q[2], q[3]]).filter(y => y > y0 && y < y1), y1].sort((a, c) => a - c); // prettier-ignore
        for (let k = 0; k < ys.length - 1; k++)
          if (ys[k + 1] - ys[k] > 0.01)
            for (const [p, z] of spans(ys[k], ys[k + 1]))
              slab(p, z, base + ys[k], base + ys[k + 1], -0.1, 0.1, { mat: DAUB, course: past.fresh(l).course, seed: q(1), ...no }); // prettier-ignore
        return columns(1.15, 0.15, -0.13, 0.13, past.fresh(l));
      }
      const by = 2;
      for (let r = r0; r < r1; r += by) {
        const a = 0.2 + r * log,
          c = 0.2 + min(r1, r + by) * log;
        // a course of two rows would run across the top of the door or a window
        for (const [d, e] of holes.some(h => (h[2] > a && h[2] < c) || (h[3] > a && h[3] < c))
          ? [
              [a, (a + c) / 2],
              [(a + c) / 2, c],
            ]
          : [[a, c]])
          // prettier-ignore
          for (const [p, z] of spans(d, e)) {
            const m = max(1, round((z - p) / 0.62));
            let t = p;
            for (let j = 0; j < m; j++) {
              const t1 = j === m - 1 ? z : p + ((z - p) * (j + 1 + 0.5 * (q(700 + r * 9 + j) - 0.5))) / m;
              slab(t, t1, base + d, base + e, -0.15 - 0.06 * q(800 + r * 9 + j), 0.14, { mat: STONE, seed: q(900 + r * 9 + j), ...no }); // prettier-ignore
              t = t1;
            }
          }
      }
    };
    const up = min(rows, left),
      since = Array.from({ length: up }, (_, r) => past.last(l => r >= stood(i, l.worn, l.n))); // who put that row there, after it had come down
    for (let r = 0; r < up; r++) {
      if (since[r] && past.fill(i, since[r]) !== 'logs') {
        let e = r + 1;
        while (e < up && since[e] === since[r]) e++;
        infill(past.fill(i, since[r]), r, e, since[r]);
        r = e - 1;
        continue;
      }
      const y0 = base + 0.2 + r * log;
      for (const [p, q] of spans(y0 - base, y0 - base + log)) {
        const s = 0.115 + 0.02 * seed(i * 90 + r);
        const e = r >= left - 2 && fallen ? (q - p) * 0.4 * seed(i * 70 + r) : 0; // the topmost have broken off short
        slab(p + (r % 2 ? e : 0), q - (r % 2 ? 0 : e), y0, y0 + log + 0.005, -s, s, {
          ...(since[r] ? past.fresh(since[r]) : old(i * 60 + r)),
          ...no,
        });
      }
    }
    if (rows) {
      const y1 = base + 0.2 + up * log;
      for (const [p, q] of door === null
        ? [[from, to]]
        : [
            [from, door - DOOR.wide / 2],
            [door + DOOR.wide / 2, to],
          ])
        // prettier-ignore
        if (q - p > 0.03)
          b.solidOnly([at(p, base, -0.13), at(q, base, -0.13), at(q, base, 0.13), at(p, base, 0.13), at(p, y1, -0.13), at(q, y1, -0.13), at(q, y1, 0.13), at(p, y1, 0.13)], WOOD);
    }
    if (rows === all && !fallen) {
      slab(from - 0.05, to + 0.05, top - 0.06, top + 0.1, -0.15, 0.15, { ...old(570 + i), ...no }); // the plate the roof sits on
      for (const [t0, t1, y0, y1] of holes) {
        const s = y0 < 0 ? base - 0.04 : base + y0;
        for (const t of [t0, t1])
          slab(t - 0.05, t + 0.05, s, base + y1 + 0.04, -0.17, 0.16, { mat: WOOD, ...no });
        slab(t0 - 0.12, t1 + 0.12, base + y1, base + y1 + 0.11, -0.18, 0.17, { mat: WOOD, ...no });
        if (y0 > 0) slab(t0 - 0.1, t1 + 0.1, s - 0.05, s + 0.03, -0.21, 0.18, { mat: WOOD, ...no });
      }
    }
    if (rows === all) {
      // stones to step up on, where the ground outside lies too far below the door
      if (door !== null) {
        const drop = base - h(...at(door, 0, -0.75).filter((_, q) => q !== 1)),
          c = ceil(drop / 0.3) - 1;
        for (let q = 0; q < c; q++) {
          const y = base - ((q + 1) * drop) / (c + 1);
          slab(
            door - 0.62 - 0.05 * q,
            door + 0.6 + 0.06 * q,
            y - drop - 0.6,
            y,
            -0.2 - 0.36 * (q + 1),
            -0.12,
            { mat: STONE },
          );
        }
      }
    }
    // a post at the corner, unless a tree does that
    if (!trees[i] && k > 0.12) {
      const y = h(...pts[i]),
        high = rows
          ? base + 0.2 + rows * log + (rows === all ? 0.1 : 0.35) - fallen * WALL * 0.75 * seed(i + 540)
          : y + 1.3;
      b.block(pts[i][0], y - 0.5, pts[i][1], 0.32, high - y + 0.5, 0.32, {
        ...old(i + 560),
        yaw: w.yaw,
        tx: 0.94,
        tz: 0.94,
        solid: rows > 2,
      });
    }
  }
  if (plan.inner && k > 0.72 && worn < WALLS) within(b, plan, H, seed, past);
  if (plan.fine && k > 0.95 && !fallen) finery(b, plan, H, h, seed, past);
  if (plan.hearth && k > 0.45) hearth(b, plan, h, k, o.warm);
  const lawn = k > 0.7 ? cover(b, H, part(k, 0.7, 0.93), seed, plan, o, past) : [];
  if (k > 0.9) boards(b, plan, H, h, seed, worn, past);
  if (worn > LEAKS) rubble(b, plan, H, h, seed, worn, old);
  // what every time it was mended has left about it
  if (k >= 1) {
    for (const e of o.rests ?? []) stub(b, e, h);
    const clear = (i, t, r) =>
      i !== plan.door?.i && !(plan.hearth?.i === i && abs(t - plan.hearth.t) < 0.9 + r);
    for (const l of past.done) {
      if (l.nail && !fallen) {
        const w = wall(pts, l.nail[0]);
        nail(b, w, l.nail[1], base + 0.98, seed(l.n + 960));
      }
      const m = floor(seed(l.n + 940) * n);
      for (let j = 0; j < n; j++) {
        const i = (m + j) % n,
          w = wall(pts, i),
          t = w.L * (0.3 + 0.4 * seed(l.n + 950));
        if (w.L < 2.4 || !clear(i, t, 0.6)) continue;
        leavings(b, w, t, h, l, seed(l.n + 970));
        break;
      }
      if (l.worn > OPEN || l.n % 3 === 2)
        for (let j = 0; j < n; j++) {
          const i = (m + 1 + j) % n,
            w = wall(pts, i),
            t = seed(l.n + 980) < 0.5 ? 0.5 : w.L - 0.5;
          if (w.L < 1.8 || !clear(i, t, 0.3) || trees[i] || trees[(i + 1) % n] || fallen) continue;
          prop(b, w, t, base + WALL * 0.86, h, past.fresh(l));
          break;
        }
    }
  }
  if (k < 1) pile(b, pts, h, k);
  return {
    green: lawn.length
      ? grassy(lawn, { seed: seed(77) * 0.9 + 0.05, per: plan.roof === 'grass' ? undefined : 7 })
      : null,
  };
}
// Thin walls inside: boards set upright between two rails, with a doorway in each, and a cloth before some of them.
function within(b, plan, H, seed, past) {
  plan.inner.forEach((w, i) => {
    const { L, u } = gap(w),
      n = [-u[1], u[0]],
      y0 = plan.floor === 'earth' ? H.lo - 0.1 : H.base - 0.02,
      at = (t, y, s) => [w.a[0] + u[0] * t + n[0] * s, y, w.a[1] + u[1] * t + n[1] * s],
      slab = (t0, t1, y0, y1, s0, s1, m) => b.hex([at(t0, y0, s0), at(t1, y0, s0), at(t1, y0, s1), at(t0, y0, s1), at(t0, y1, s0), at(t1, y1, s0), at(t1, y1, s1), at(t0, y1, s1)], m), // prettier-ignore
      [g0, g1] = [w.t - GAP.wide / 2, w.t + GAP.wide / 2],
      over = H.base + GAP.high,
      daub = seed(i + 1100) < 0.35;
    for (const [p, q] of [
      [0.1, g0],
      [g1, L - 0.1],
    ]) {
      if (q - p < 0.05) continue;
      slab(p, q, H.base, H.top, -0.06, 0.06, { mat: daub ? DAUB : WOOD, solid: true, seed: seed(i + 1110), ...(daub ? {} : { course: 0.1 }) }); // prettier-ignore
      const m = max(1, round((q - p) / (daub ? 1.1 : 0.27)));
      for (let j = 0; j < m + (daub ? 1 : 0); j++) {
        const t = daub ? p + ((q - p - 0.1) * j) / m : p + ((q - p) * j) / m,
          s = 0.066 + 0.012 * seed(1120 + 40 * i + j);
        slab(t, t + (daub ? 0.1 : (q - p) / m - 0.014), y0, H.top, -s, s, { ...past.wood(1200 + 40 * i + j), ...no, seed: seed(1160 + 40 * i + j) }); // prettier-ignore
      }
    }
    slab(g0, g1, over, H.top, -0.06, 0.06, { mat: daub ? DAUB : WOOD, ...no, seed: seed(i + 1111) });
    for (const t of [g0 - 0.05, g1 + 0.05]) slab(t - 0.05, t + 0.05, y0, over + 0.08, -0.09, 0.09, { mat: WOOD, ...no }); // prettier-ignore
    slab(g0 - 0.14, g1 + 0.12, over, over + 0.1, -0.1, 0.1, { mat: WOOD, ...no });
    if (seed(i + 1130) < 0.55) {
      // drawn aside, on a rod
      const c = put(b, ...at(w.t, 0, 0), wallYaw(u));
      stick(c, [-0.5, over - 0.06, -0.11], [0.5, over - 0.05, -0.11], 0.012, { mat: WOOD, ...no });
      const dye = [1, 3, 5, 7, 4][floor(5 * seed(i + 1131))];
      for (let j = 0; j < 3; j++) c.block(-0.43 + 0.075 * j, H.base + 0.15 + 0.04 * j, -0.11 - 0.02 * (j % 2), 0.085, GAP.high - 0.24, 0.05, rag(dye, { tx: 0.7, seed: 0.3 + 0.2 * j })); // prettier-ignore
    }
  });
}
const wallYaw = u => atan2(-u[1], u[0]);
// What nobody needs and somebody was proud of: a roof over the door on carved posts, shutters, and boards along the gables.
function finery(b, plan, H, h, seed, past) {
  const { pts, door } = plan,
    dye = [2, 3, 4, 7, 13, 0][floor(6 * seed(1300))],
    lift = 0.12 * seed(1301);
  {
    const w = wall(pts, door.i),
      half = min(1.5, door.t - 0.1, w.L - door.t - 0.1),
      c = put(b, w.a[0] + w.u[0] * door.t, 0, w.a[1] + w.u[1] * door.t, w.yaw),
      g = (u, v) => h(w.a[0] + w.u[0] * (door.t + u) + w.n[0] * v, w.a[1] + w.u[1] * (door.t + u) + w.n[1] * v), // prettier-ignore
      deep = 1.35 + 0.3 * seed(1302),
      y0 = H.top - 0.06,
      y1 = H.base + DOOR.high + 0.02 + lift;
    for (const e of [-1, 1]) {
      const u = e * (half - 0.12),
        y = g(u, -deep + 0.15);
      c.block(u, y - 0.4, -deep + 0.15, 0.2, 0.75, 0.2, { mat: STONE });
      c.block(u, y + 0.3, -deep + 0.15, 0.13, y1 - y - 0.3, 0.13, {
        ...past.wood(1310 + e),
        tx: 0.85,
        tz: 0.85,
      });
      // rings cut into it
      for (const v of [0.55, 0.72, 1.3]) c.block(u, y + v, -deep + 0.15, 0.17, 0.05, 0.17, { mat: WOOD, ...no, yaw: 0.785 * (v > 1 ? 1 : 0) }); // prettier-ignore
      stick(c, [u, y1 - 0.45, -deep + 0.15], [u - e * 0.34, y1 - 0.02, -deep + 0.15], 0.035, {
        mat: WOOD,
        ...no,
      });
    }
    c.block(0, y1 - 0.04, -deep + 0.15, half * 2 + 0.1, 0.12, 0.14, { mat: WOOD, ...no });
    const r = [[-half - 0.18, y1 + 0.02, -deep - 0.2], [half + 0.18, y1 + 0.02, -deep - 0.2], [half + 0.18, y0, -0.05], [-half - 0.18, y0, -0.05]], // prettier-ignore
      n = max(4, round((half * 2 + 0.36) / 0.34));
    for (let i = 0; i < n; i++) {
      const lerp = (p, q, t) => p.map((v, j) => v + (q[j] - v) * t),
        c4 = [lerp(r[0], r[1], i / n), lerp(r[0], r[1], (i + 0.96) / n), lerp(r[3], r[2], (i + 0.96) / n), lerp(r[3], r[2], i / n)]; // prettier-ignore
      c.hex([...c4, ...c4.map(p => [p[0], p[1] + 0.05 + 0.02 * seed(1320 + i), p[2]])], { ...past.wood(1330 + i), solid: true, seed: seed(1340 + i) }); // prettier-ignore
    }
  }
  pts.forEach((_, i) => {
    const w = wall(pts, i);
    for (const t of windows(plan, i)) {
      const c = put(b, w.a[0] + w.u[0] * t, H.base + 1.02, w.a[1] + w.u[1] * t, w.yaw);
      for (const e of [-1, 1]) {
        const q = put(c, e * 0.38, 0, -0.17, e * (0.15 + 0.5 * seed(1350 + 9 * i + e + round(t))));
        q.block(e * 0.17, 0, 0, 0.33, 0.64, 0.035, rag(dye, { seed: 0.4 }));
        for (const y of [0.1, 0.5]) q.block(e * 0.17, y, -0.022, 0.3, 0.05, 0.012, { mat: WOOD, ...no });
      }
    }
  });
  // two boards along each gable, crossing at the top and cut into heads
  H.roof.pieces.forEach(({ i, still, q }) => {
    if (!still || q[3][2] <= 0) return;
    const { n } = wall(pts, i),
      y = t => H.top + 0.1 + t * H.pitch + 0.27,
      out = v => [v[0] - n[0] * 0.05, y(v[2]), v[1] - n[1] * 0.05],
      [a, c, top0, top1] = [q[0], q[1], q[3], q[2]].map(out);
    for (const [p, r] of [
      [a, top0],
      [c, top1],
    ]) {
      const over = p.map((v, j) => r[j] + ((r[j] - v) / (hypot(...r.map((x, m) => x - p[m])) || 1)) * 0.55);
      stick(b, p, over, 0.055, { mat: WOOD, ...no, thin: 0.9 });
      b.block(over[0], over[1] - 0.07, over[2], 0.2, 0.2, 0.09, { mat: WOOD, ...no, yaw: wallYaw(wall(pts, i).u), tx: 0.5 }); // prettier-ignore
    }
  });
}
// Field stones: two cheeks, a slab over them, and the stack that goes up through the roof.
function hearth(b, plan, h, k, warm) {
  const { w, at, base, lo, top } = hearthAt(plan, h),
    up = base + (top - base) * part(k, 0.45, 0.85),
    st = (t, s, y0, y1, W, D, m = {}) => {
      const [x, z] = at(s);
      b.block(x + w.u[0] * t, y0, z + w.u[1] * t, W, y1 - y0, D, { mat: STONE, yaw: w.yaw, ...m });
    };
  st(0, 0.62, lo - 0.4, base + 0.07, 1.7, 1.15); // what it all stands on, and where the ashes fall
  for (const e of [-1, 1]) st(e * 0.62, 0.45, base, min(up, base + 0.95), 0.36, 0.64);
  st(0, 0.17, base, min(up, base + 0.95), 1.0, 0.12);
  if (up > base + 0.95) st(0, 0.45, base + 0.95, min(up, base + 1.25), 1.62, 0.7);
  if (up > base + 1.25) st(0, 0.44, base + 1.25, min(up, base + 1.85), 1.5, 0.64, { tx: 0.6, tz: 0.9 });
  if (up > base + 1.85) st(0, 0.43, base + 1.84, up, 0.88, 0.58, { tx: 0.86, tz: 0.9 });
  if (up >= top - 0.01) for (const e of [-1, 1]) st(e * 0.33, 0.43, top - 0.02, top + 0.14, 0.16, 0.56, no);
  if (k < 1) return;
  for (let i = 0; i < 4; i++) {
    const [x, z] = at(0.5 + 0.09 * (i % 2)),
      mat = warm && i % 2 ? GLOW : BURNT;
    b.block(x, base + 0.08 + 0.07 * i, z, 0.62 - 0.06 * i, 0.09, 0.1, {
      mat,
      yaw: w.yaw + (i - 1.5) * 0.25,
      ...no,
    });
  }
  if (warm) st(0, 0.5, base + 0.08, base + 0.55, 0.34, 0.16, { mat: GLOW, tx: 0.15, tz: 0.4, ...no });
}
function string(b, pts, trees, h) {
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length],
      n = ceil(hypot(q[0] - p[0], q[1] - p[1]) / 1.5);
    if (!trees[i]) b.block(p[0], h(...p) - 0.25, p[1], 0.09, 0.95, 0.09, { mat: WOOD, ...no });
    for (let j = 0; j < n; j++) {
      const at = t => [p[0] + (q[0] - p[0]) * t, 0, p[1] + (q[1] - p[1]) * t],
        a = at(j / n),
        c = at((j + 1) / n);
      a[1] = h(a[0], a[2]) + 0.5;
      c[1] = h(c[0], c[2]) + 0.5;
      const up = (v, y, s) => [v[0] + s, v[1] + y, v[2] + s];
      b.hex(
        [
          up(a, 0, 0),
          up(c, 0, 0),
          up(c, 0, 0.025),
          up(a, 0, 0.025),
          up(a, 0.025, 0),
          up(c, 0.025, 0),
          up(c, 0.025, 0.025),
          up(a, 0.025, 0.025),
        ],
        { mat: STRAW, ...no },
      );
    }
  });
}
// The roof, r of it: first the poles where its slopes meet, then the thatch from the eaves up.
function cover(b, H, r, seed, plan, { worn = 0, burnt = 0 }, past) {
  const { pieces, peaks, most } = H.roof,
    y = t => H.top + 0.1 + t * H.pitch,
    grass = plan.roof === 'grass',
    lawn = [], // what of it is overgrown, for climbers.js
    old = q => past.wood(q),
    thick = grass ? 0.2 : 0.26;
  const pole = (p, q, s, m = { mat: WOOD }) => {
    const d = [q[0] - p[0], q[1] - p[1]],
      L = hypot(...d);
    if (L < 0.25) return;
    const n = [(-d[1] / L) * s, (d[0] / L) * s],
      e = (v, k, dy) => [v[0] + n[0] * k, y(v[2]) + dy, v[1] + n[1] * k];
    b.hex(
      [
        e(p, -1, -0.17),
        e(q, -1, -0.17),
        e(q, 1, -0.17),
        e(p, 1, -0.17),
        e(p, -1, -0.01),
        e(q, -1, -0.01),
        e(q, 1, -0.01),
        e(p, 1, -0.01),
      ],
      { ...m, ...no },
    );
  };
  pieces.forEach(({ i: side, still, q }, i) => {
    if (still) {
      // a gable: boards standing on the wall, up to the roof
      if (r < 0.35 || q[3][2] <= 0 || worn > WALLS - 0.08 * seed(610 + i)) return;
      const { n } = wall(plan.pts, side),
        c = q.map((v, j) => {
          const o = q[3 - j],
            t = v[2] < 0 ? -v[2] / (o[2] - v[2]) : 0;
          return [
            v[0] + (o[0] - v[0]) * t + n[0] * VERGE,
            y(max(0, v[2])) - 0.02,
            v[1] + (o[1] - v[1]) * t + n[1] * VERGE,
          ];
        }),
        [A, B] = [-0.09, 0.09].map(s => c.map(v => [v[0] + n[0] * s, v[1], v[2] + n[1] * s]));
      b.hex([A[0], A[1], B[1], B[0], A[3], A[2], B[2], B[3]], { ...old(610 + i), seed: 0.3 });
      return;
    }
    let bar = 100 * i;
    const beam = (p, r, s) => past.gone(620, bar++, worn, 0.66, WALLS + 0.02) || pole(p, r, s, old(bar)); // the thatch goes first, then what it lay on
    beam(q[1], q[2], 0.07);
    if (
      hypot(q[2][0] - q[3][0], q[2][1] - q[3][1]) > 0.3 &&
      peaks.some(p => hypot(p[0] - q[2][0], p[1] - q[2][1]) < 0.05) &&
      peaks.some(p => hypot(p[0] - q[3][0], p[1] - q[3][1]) < 0.05)
    )
      beam(q[2], q[3], 0.07);
    // rafters between them
    const w = hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]),
      n = floor(w / 1.1),
      mix = (a, c, t) => a.map((v, j) => v + (c[j] - v) * t);
    for (let j = 1; j <= n; j++) beam(mix(q[0], q[1], j / (n + 1)), mix(q[3], q[2], j / (n + 1)), 0.045);
    const to = -EAVES + (most + EAVES) * r;
    if (q[0][2] >= to - 0.01) return;
    const t = min(1, (to - q[0][2]) / (q[3][2] - q[0][2] || 1)),
      c = [q[0], q[1], mix(q[1], q[2], t), mix(q[0], q[3], t)].map(v => [v[0], y(v[2]), v[1]]);
    // One piece while it is sound; once it wears or has been mended, laid in patches, some gone and some new.
    const cut = r >= 1 && (worn > 0.12 || past.done.length),
      wide = hypot(c[1][0] - c[0][0], c[1][2] - c[0][2]),
      U = cut ? max(1, round(wide / 1.25)) : 1,
      V = cut ? max(1, round(hypot(...[0, 1, 2].map(j => c[3][j] - c[0][j])) / 1.15)) : 1;
    for (let u = 0; u < U; u++)
      for (let v = 0; v < V; v++) {
        const id = 1000 * i + 40 * u + v,
          at = (s, t) => mix(mix(c[0], c[1], s), mix(c[3], c[2], s), t),
          // no patch is square: the corners they share lie anywhere near where they would be, but for those along the edge
          node = (a, d) => {
            const q = k => hash(1000 * i + 40 * a + d, k, 1604) - 0.5;
            return at((a + (a % U && 0.62 * q(1))) / U, (d + (d % V && 0.55 * q(2))) / V);
          },
          p = [node(u, v), node(u + 1, v), node(u + 1, v + 1), node(u, v + 1)];
        if (cut && past.gone(630, id, straw(worn, burnt))) continue;
        const l = cut && past.since(630, id, l => straw(l.worn, l.burnt)), // who closed a hole here
          how = l ? past.patch(id, l, grass) : grass ? 'turf' : 'old',
          turf = how === 'turf',
          lift = d => p.map(a => [a[0], a[1] + d, a[2]]);
        if (how !== 'boards') b.hex([...lift(-0.012), ...lift(0.05)], { mat: STRAW, ...no }); // no moss grows on the inside
        if (how === 'boards') {
          // three planks up the slope, no two as long as each other
          for (let j = 0; j < 3; j++) {
            const q = m => hash(id * 3 + j, m, 1605),
              e = (s, t) => mix(mix(p[0], p[1], s), mix(p[3], p[2], s), t),
              c = [e(j / 3, -0.06 * q(1)), e((j + 0.94) / 3, -0.06 * q(1)), e((j + 0.94) / 3, 1 + 0.08 * q(2)), e(j / 3, 1 + 0.08 * q(2))], // prettier-ignore
              up = d => c.map(a => [a[0], a[1] + d, a[2]]);
            b.hex([...up(thick - 0.05), ...up(thick + 0.03 + 0.03 * q(3))], { ...past.fresh(l), seed: q(4), solid: r >= 1 && !j }); // prettier-ignore
          }
          continue;
        }
        b.hex([...p, ...lift(thick + (l ? 0.035 + 0.03 * hash(id, 5, 1602) : 0))], {
          mat: turf ? EARTH : how === 'straw' && !l.grey ? STRAW : THATCH,
          course: how === 'straw' ? past.fresh(l).course : 0,
          solid: r >= 1,
          seed: 0.2 + 0.6 * seed(700) + 0.02 * (i % 3) + (cut ? 0.15 * hash(id, 3, 1602) : 0),
        });
        if (turf && r >= 1) {
          b.hex([...lift(thick - 0.01), ...lift(thick + 0.03)], { mat: MOSS, ...no, seed: 0.4 });
          lawn.push(lift(thick + 0.03));
        } else if (worn > 0.12 && !burnt && v * 2 < V && !l && lost(seed(650), id, worn, 0.08, 0.7))
          lawn.push(lift(thick)); // seeds take root in old straw, near the eaves
      }
  });
  // a wide roof is held up in the middle, from the floor
  if (worn < WALLS + 0.05)
    for (const p of posts(plan, H))
      b.block(p[0], H.lo - 0.4, p[1], 0.26, y(p[2]) - 0.1 - H.lo + 0.4, 0.26, {
        mat: WOOD,
        yaw: p[0] + p[1],
      });
  return lawn;
}
// Sawn boards, level and with air under them; or the ground itself, cleared and trodden hard, going up and down as it does.
function boards(b, plan, H, h, seed, worn, past) {
  const earth = plan.floor === 'earth';
  strips(plan.pts, earth ? 0.9 : 0.34).forEach((q, i) => {
    if (!earth) {
      if (past.gone(640, i, worn, 0.75, 1.5)) return;
      const l = past.since(640, i, l => l.worn, 0.75, 1.5);
      const c = y => q.map(p => [p[0], y, p[1]]);
      b.hex([...c(H.base - 0.12), ...c(H.base - 0.006 * seed(800 + i))], { ...(l ? past.fresh(l) : { mat: WOOD }), seed: seed(900 + i) }); // prettier-ignore
      return;
    }
    const n = max(1, ceil(hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) / 0.9)),
      at = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
    for (let j = 0; j < n; j++) {
      const c = [
          at(q[0], q[1], j / n),
          at(q[0], q[1], (j + 1) / n),
          at(q[3], q[2], (j + 1) / n),
          at(q[3], q[2], j / n),
        ],
        y = d => c.map(p => [p[0], h(...p) + d, p[1]]);
      b.hex([...y(-0.2), ...y(0.035)], { mat: EARTH, ...no, seed: 0.4 });
    }
  });
}
// What is still to be used, lying beside it.
function pile(b, pts, h, k) {
  const w = wall(pts, 0),
    n = ceil(9 * (1 - k)),
    x = w.a[0] + (w.u[0] * w.L) / 2 - w.n[0] * 1.9,
    z = w.a[1] + (w.u[1] * w.L) / 2 - w.n[1] * 1.9;
  for (let i = 0; i < n; i++) {
    const r = (i % 4) - 1.5 + 0.4 * floor(i / 4),
      X = x - w.n[0] * r * 0.34,
      Z = z - w.n[1] * r * 0.34;
    b.block(X, h(X, Z) - 0.05 + floor(i / 4) * 0.27, Z, min(3, w.L), 0.28, 0.3, {
      mat: WOOD,
      yaw: w.yaw + 0.03 * sin(i * 5),
      tz: 0.8,
      solid: i === 1,
      seed: cos(i) * 0.4 + 0.5,
    });
  }
}
// What has come down, lying where it fell: first a little thatch, in the end half the roof.
function rubble(b, plan, H, h, seed, worn, old) {
  const { pts } = plan,
    xs = pts.map(p => p[0]),
    zs = pts.map(p => p[1]),
    [x0, x1, z0, z1] = [min(...xs), max(...xs), min(...zs), max(...zs)],
    n = round(area(pts) * 0.9 * part(worn, LEAKS, 1)),
    fire = plan.hearth && hearthAt(plan, h).at(0.6);
  for (let i = 0; i < n; i++) {
    const x = x0 + (x1 - x0) * hash(i, 1, 1603),
      z = z0 + (z1 - z0) * hash(i, 2, 1603),
      e = hash(i, 3, 1603),
      long = worn > OPEN && i % 3 === 0;
    if (!inside(pts, x, z) || (fire && hypot(x - fire[0], z - fire[1]) < 1)) continue;
    if (pts.some((_, j) => { const w = wall(pts, j); return abs((x - w.a[0]) * w.n[0] + (z - w.a[1]) * w.n[1]) < (long ? 0.9 : 0.4); })) continue; // prettier-ignore
    if (long) b.block(x, H.base + 0.05, z, 1.6 + e, 0.16, 0.16, { ...old(660 + i), yaw: e * 6, roll: 0.25 * (e - 0.3), ...no });
    else b.block(x, H.base - 0.03, z, 0.5 + 0.6 * e, 0.1 + 0.16 * e * worn, 0.45 + 0.4 * e, { mat: plan.roof === 'grass' ? EARTH : THATCH, yaw: e * 9, tx: 0.6, tz: 0.6, ...no }); // prettier-ignore
  }
}
