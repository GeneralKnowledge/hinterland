// What a building keeps of every time it was mended. Nothing is ever put back as it was: whoever mends it takes what there is, builds round what still
// stands, and one can see each time for good. No two are mended alike, and none breaks in the same places twice.
//   o.past: [{ n, day, worn (how far it had gone), burnt, grey (0 new wood .. 2 as grey as the rest), nail: [wall, t] something nailed over a hole,
//     open: still being mended }], oldest first; o.rests: [{ pts, burnt, n }], the foot of a part that was given up
// begin() before the first piece of wood goes in, finish() when it is sound, ages() now and then. Past is for whoever draws it.
import { STONE, WOOD, STRAW, BURNT } from './stuff.js';
import { put, stick } from './goods.js';
import { plate } from './patches.js';
import { hash } from './random.js';
import { area, fault, gables } from './plan.js';
import { lost, LEAKS, WALLS } from './ruin.js';
import { inner, wall, windows, wood } from './shaped.js';

const { floor, round, hypot, max } = Math,
  no = { solid: false },
  MOST = 8, // times that are remembered; what was done before that has long been mended again
  FILL = ['boards', 'daub', 'stone', 'logs', 'boards', 'daub'],
  ROOF = ['straw', 'boards', 'turf', 'straw', 'boards'],
  key = o => Math.abs(round(o.x * 10));

export function begin(o, day) {
  const list = (o.past ??= []);
  let l = list.at(-1);
  if (l?.open) {
    // it was left half done, and has gone further since
    l.worn = max(l.worn, o.worn);
    if (o.burnt) l.burnt = o.burnt;
    return l;
  }
  l = { n: l ? l.n + 1 : 0, day: floor(day), worn: +o.worn.toFixed(2), open: 1 };
  if (o.burnt) l.burnt = o.burnt;
  if (o.worn > 0.9) raise(o, l);
  list.push(l);
  if (list.length > MOST) list.shift();
  // a window nobody could mend is shut for good, as long as others are left
  if (o.plan && o.worn > LEAKS) {
    const all = o.plan.pts.flatMap((_, i) => windows(o.plan, i).map(t => [i, +t.toFixed(3)]));
    if (all.length > 2) {
      l.nail = all[floor(hash(key(o), l.n, 1621) * all.length)];
      (o.plan.shut ??= []).push(l.nail);
    }
  }
  return l;
}
export function finish(o, day) {
  const l = o.past?.at(-1);
  if (!l?.open) return;
  delete l.open;
  l.day = floor(day);
}
// New wood goes grey, in half a year and in two. True if something has changed.
export function ages(o, day) {
  let did = false;
  for (const l of o.past ?? []) {
    const g = day - l.day > 190 ? 2 : day - l.day > 48 ? 1 : 0;
    if (g !== (l.grey ?? 0)) did = l.grey = g || undefined;
  }
  return did;
}
// It had fallen in. The foot, the chimney and the lowest logs are used again; often one end is given up, and what is left of it stays lying there. The
// plain cabin becomes one with an outline of its own, since nobody raises the same house twice.
function raise(o, l) {
  const q = i => hash(key(o), l.n * 20 + i, 1622);
  if (!o.plan) {
    const c = Math.cos(o.yaw),
      s = Math.sin(o.yaw),
      at = ([x, z]) => [+(x * c + z * s).toFixed(3), +(z * c - x * s).toFixed(3)],
      pts = [[-2.7, -2.2], [2.7, -2.2], [2.7, 2.2], [-2.7, 2.2]].map(at); // prettier-ignore
    const plan = { pts, trees: [0, 0, 0, 0], floor: 'boards', roof: 'straw', ends: 'gable', door: { i: 0, t: 2.7 } }; // prettier-ignore
    Object.assign(o, { kind: 'shaped', plan, yaw: 0, r: 3.5, wood: wood(plan) });
  }
  const { plan } = o;
  delete plan.shut;
  const had = plan.inner;
  delete plan.inner;
  for (const e of o.past) delete e.nail;
  if (q(1) < 0.8) {
    const from = floor(q(2) * plan.pts.length);
    for (let k = 0; k < plan.pts.length; k++) {
      const p = narrower(plan, (from + k) % plan.pts.length, 0.9 + 0.8 * q(3));
      if (!p) continue;
      (o.rests ??= []).push({ pts: p.rest, burnt: o.burnt, n: l.n });
      if (o.rests.length > 2) o.rests.shift();
      Object.assign(plan, p.plan);
      break;
    }
  }
  if (gables(plan.pts).length && q(4) < 0.5) plan.ends = plan.ends === 'gable' ? 'slope' : 'gable';
  // the rooms are not where they were, either
  if (had) {
    const now = inner(plan, key(o) + 7 * l.n, had.length + 1);
    if (now.length) plan.inner = now;
  }
  plan.steep = +(0.82 + 0.42 * q(5)).toFixed(2);
}
// The same house with wall i moved in by d: { plan: what changes, rest: the old corners outside of it }, or null where the door, the hearth or a tree is in
// the way, or too little would be left.
export function narrower(plan, i, d) {
  const { pts, trees, door, hearth } = plan,
    n = pts.length,
    j = (i + 1) % n,
    g = (i + n - 1) % n,
    [w, a, c] = [wall(pts, i), wall(pts, g), wall(pts, j)];
  if (n < 4 || trees[i] || trees[j] || door.i === i || hearth?.i === i) return null;
  const da = -(a.u[0] * w.n[0] + a.u[1] * w.n[1]),
    dc = c.u[0] * w.n[0] + c.u[1] * w.n[1];
  if (da < 0.6 || dc < 0.6) return null;
  const sa = d / da,
    sc = d / dc,
    A = [w.a[0] - a.u[0] * sa, w.a[1] - a.u[1] * sa],
    B = [w.b[0] + c.u[0] * sc, w.b[1] + c.u[1] * sc];
  if (a.L - sa < 1.6 || c.L - sc < 1.6 || hypot(A[0] - B[0], A[1] - B[1]) < 1.4) return null;
  // what stands in the walls on either side, and how much room it wants to its left and right
  const out = {};
  for (const [name, e, r] of [
    ['door', door, 0.85],
    ['hearth', hearth, 1.05],
  ]) {
    // prettier-ignore
    if (!e) continue;
    if (e.i === g && e.t + r > a.L - sa) return null;
    if (e.i === j && e.t - r < sc) return null;
    out[name] = e.i === j ? { ...e, t: +(e.t - sc).toFixed(3) } : e;
  }
  const flat = p => p.map(v => +v.toFixed(3)),
    now = pts.map((p, k) => (k === i ? flat(A) : k === j ? flat(B) : p));
  if (fault(now) || area(now) < max(11, 0.62 * area(pts))) return null;
  return { plan: { ...out, pts: now }, rest: [flat(A), pts[i], pts[j], flat(B)] };
}

// ---- for whoever draws it. id: a number of its own for each building
export class Past {
  constructor({ past, burnt = 0 }, id) {
    this.done = past ?? [];
    const l = this.done.at(-1);
    Object.assign(this, { id, burnt, n: l ? l.n + (l.open ? 0 : 1) : 0 });
  }
  // Is piece i, of a sort of its own, gone now? And if not, who put it there: the last time it was mended after that piece had gone.
  gone(sort, i, worn, a, b) {
    return lost(this.#seed(sort), i, worn, a, b, this.n);
  }
  since(sort, i, worn, a, b) {
    return this.last(l => lost(this.#seed(sort), i, worn(l), a, b, l.n));
  }
  last(f) {
    return this.done.findLast(f);
  }
  #seed = sort => hash(this.id, sort, 1501);
  #q = (i, n, k) => hash(this.id + 13 * n, i, k);
  // Wood that is new: its material and how new it looks.
  fresh = l => ({ mat: WOOD, course: [1, 0.55, 0.15][l.grey ?? 0] });
  // Piece q of the old wood: black where a fire has been, until somebody has put a new one there.
  wood(q) {
    const black = b => b && this.#q(q, 0, 1501) < b * 1.3;
    if (black(this.burnt)) return { mat: BURNT };
    for (let k = this.done.length - 1; k >= 0; k--) {
      const l = this.done[k];
      if (this.#q(q, l.n, 1623) < (black(l.burnt) ? 0.4 : 0.22 * l.worn)) return this.fresh(l);
      if (black(l.burnt)) return { mat: BURNT };
    }
    return { mat: WOOD };
  }
  // What wall i was made good with, and what a hole in the roof was closed with: mostly one thing each time, and now and then another.
  fill = (i, l) => FILL[floor(this.#q(i, l.n, 1624) * FILL.length)];
  patch(i, l, turf) {
    const one = turf ? 'turf' : ROOF[floor(this.#q(0, l.n, 1625) * ROOF.length)];
    return this.#q(i, l.n, 1626) < 0.84 ? one : ROOF[floor(this.#q(i, l.n, 1627) * ROOF.length)];
  }
}
// w: a wall as wall() in shaped.js gives it, t metres along it, s out from it.
const on = (w, t, s) => [w.a[0] + w.u[0] * t - w.n[0] * s, w.a[1] + w.u[1] * t - w.n[1] * s];
// Something never made for it, nailed on from the outside.
export function nail(b, w, t, y, seed) {
  const [x, z] = on(w, t, 0);
  plate(put(b, x, y, z, w.yaw), 0, 0, -0.17, 0.86, 0.74, seed);
}
// Beams and boards that were left over, or came out of it, against the wall and in the grass.
export function leavings(b, w, t, h, l, seed) {
  const q = i => hash(floor(seed * 65521), i, 1628),
    m = l.burnt ? { mat: BURNT, ...no } : { mat: WOOD, ...no },
    n = 2 + floor(3 * q(1)),
    foot = (t, s, up) => {
      const [x, z] = on(w, t, s);
      return [x, h(x, z) + up, z];
    };
  for (let i = 0; i < n; i++) {
    const a = 0.4 + 0.75 * q(2 + i),
      s = 0.5 + 0.17 * i,
      k = 0.3 * (q(10 + i) - 0.5);
    stick(b, foot(t - a, s + k, 0.06), foot(t + a * 0.8, s - k, 0.07), 0.05 + 0.04 * q(20 + i), { ...m, seed: q(30 + i) }); // prettier-ignore
  }
  if (q(5) < 0.6) stick(b, foot(t + 0.5, 0.75, 0), foot(t + 0.75, 0.2, 1.5 + 0.5 * q(6)), 0.05, { ...m, seed: q(7) }); // prettier-ignore
  if (!l.burnt && q(8) < 0.5) {
    const [x, y, z] = foot(t - 0.6, 1.1, 0);
    b.block(x, y - 0.03, z, 0.7, 0.14, 0.5, { mat: STRAW, yaw: 6 * q(9), tx: 0.5, tz: 0.5, ...no });
  }
}
// A post set against a wall that had begun to lean, with a stone at its foot.
export function prop(b, w, t, y, h, m) {
  const [x0, z0] = on(w, t, 1.15),
    [x1, z1] = on(w, t, 0.14),
    y0 = h(x0, z0);
  stick(b, [x0, y0 - 0.05, z0], [x1, y, z1], 0.075, { ...m, ...no });
  const [sx, sz] = on(w, t, 1.3);
  b.block(sx, h(sx, sz) - 0.12, sz, 0.42, 0.3, 0.3, { mat: STONE, yaw: w.yaw + 0.3, tx: 0.8, tz: 0.8 });
}
// The foot of the part that was given up: stones, some of them gone, and the ends of the lowest logs.
export function stub(b, { pts, burnt, n }, h) {
  for (let k = 0; k < pts.length - 1; k++) {
    const [p, r] = [pts[k], pts[k + 1]],
      L = hypot(r[0] - p[0], r[1] - p[1]),
      m = max(1, round(L / 0.7)),
      yaw = Math.atan2(-(r[1] - p[1]), r[0] - p[0]);
    for (let i = 0; i < m; i++) {
      const q = j => hash(i + 40 * k + 200 * n, j + round(L * 100), 1629),
        t = (i + 0.5) / m,
        x = p[0] + (r[0] - p[0]) * t,
        z = p[1] + (r[1] - p[1]) * t,
        y = h(x, z);
      if (q(1) < 0.2) continue;
      const up = 0.12 + 0.34 * q(2) * (1 - 0.5 * t);
      b.block(x, y - 0.4, z, (L / m) * (0.8 + 0.3 * q(3)), 0.4 + up, 0.36 + 0.1 * q(4), { mat: STONE, yaw: yaw + 0.2 * (q(5) - 0.5), tx: 0.86, tz: 0.82 }); // prettier-ignore
      if (q(6) < 0.35) b.block(x, y + up - 0.02, z, 0.5 + 0.9 * q(7), 0.2, 0.2, { mat: burnt ? BURNT : WOOD, yaw: yaw + 0.5 * (q(8) - 0.5), roll: 0.2 * (q(9) - 0.5), ...no }); // prettier-ignore
    }
  }
}
