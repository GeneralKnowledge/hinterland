// Boundaries that were not all made by the same hand: dry stone here, a hedge there, stumps that were dragged to the edge when the ground was
// cleared, and trees that stood there already, with rails nailed from one trunk to the next. The plain kinds of fence are handmade.js, which this uses.
//   bound(b, line, g, how)  draws it along line ([[x, z] ...]) in stretches of different kinds; runs(line, how) says which, without drawing
//   trunks(line, how)       where along it living trees stand, { x, z, s }: whoever plants the trees (trees.js, Grove's `also`) puts them there
//   Gates                   gates on a hinge that open for whoever comes, and fall shut behind them
import { fence, of, board, rough } from './handmade.js';
import { hedge } from './climbers.js';
import { drum } from './homestead.js';
import { stick, put, rock } from './goods.js';
import { STONE, WOOD, IRON, EARTH, STRAW } from './stuff.js';
import { Mason } from './blocks.js';

const { hypot, max, min, round, floor, sin, cos, sign } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  long = (a, b) => hypot(b[0] - a[0], b[1] - a[1]);
// What a stretch can be. `trees` needs a land where trees grow, and so does `hedge`.
export const KINDS = ['wall', 'hedge', 'trees', 'stumps', 'rails', 'poles', 'hurdle', 'pales'];

// Cuts a line into its stretches, [{ kind, pts, k }], each of a few corners. how: { seed, kinds: { kind: how common } }; a kind that is none of KINDS,
// such as `none`, is a stretch where nothing stands. The same line with the same seed is always cut the same way.
export function runs(line, { seed = 0.5, kinds }) {
  const l = [],
    all = Object.values(kinds).reduce((a, v) => a + v, 0),
    pick = (r, not) => {
      let k = r * all;
      const e = Object.entries(kinds).find(([, v]) => (k -= v) < 0) ?? ['rails'];
      return e[0] === not ? null : e[0];
    };
  let now = null,
    left = 0,
    n = 0;
  for (let i = 1; i < line.length; i++) {
    const h = of(seed + 0.013 * i);
    if (!now || left <= 0) {
      const was = now?.kind;
      now = { kind: pick(h(1), was) ?? pick(h(2)), pts: [line[i - 1]], k: n++ };
      left = 9 + 20 * h(3);
      l.push(now);
    }
    now.pts.push(line[i]);
    left -= long(line[i - 1], line[i]);
  }
  return l;
}
// Living trees that hold up a stretch: [{ x, z, s: how big for its kind, k }], in `trees` stretches every few metres, in hedges and along walls now and then.
export function trunks(line, how) {
  const l = [];
  for (const r of runs(line, how)) {
    const every = { trees: 4.8, hedge: 16, wall: 30, stumps: 26, rails: 30 }[r.kind];
    if (!every) continue;
    const h = of(how.seed * 0.5 + 0.017 * r.k);
    let to = r.kind === 'trees' ? 0.4 : every * (0.3 + 0.6 * h(1)),
      i = 0;
    walk(r.pts, (x, z, d) => {
      if (d < to) return;
      const u = h(10 + i),
        s = r.kind === 'trees' ? 0.17 + 0.13 * u : 0.22 + 0.22 * u;
      l.push({ x, z, s, k: i });
      to = d + every * (0.75 + 0.5 * h(40 + i++));
    });
  }
  return l;
}
// Goes along a line in small steps: f(x, z, how far it is by now).
function walk(pts, f, step = 0.25) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    const L = long(pts[i - 1], pts[i]),
      n = max(1, round(L / step));
    for (let k = 0; k < n; k++)
      f(
        pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * k) / n,
        pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * k) / n,
        d + (L * k) / n,
      );
    d += L;
  }
}
// The line with the trees that stand on it as corners, and those trees.
const through = (pts, trees) => {
  const l = [],
    mine = [];
  for (let i = 1; i < pts.length; i++) {
    const L = long(pts[i - 1], pts[i]);
    l.push(pts[i - 1]);
    const on = trees
      .map(t => ({ t, d: long(pts[i - 1], [t.x, t.z]) }))
      .filter(({ t, d }) => d + long([t.x, t.z], pts[i]) < L + 0.02)
      .sort((a, b) => a.d - b.d);
    for (const { t } of on) {
      l.push([t.x, t.z]);
      mine.push(t);
    }
  }
  l.push(pts.at(-1));
  return { mine, line: l.filter((q, i) => !i || long(q, l[i - 1]) > 0.3) };
};

// g(x, z): how high the ground is. how: as in runs(), and years, means, bald (no moss), high (metres), trees: what trunks() gave, if anybody planted them.
// Gives back leaves for the hedges as a geometry, or null: Homes.thing takes it as `green`.
export function bound(b, line, g, how) {
  const { seed = 0.5, years = 0.6, means = 0.4, high = 1.1, trees = [], bald = false } = how,
    green = [],
    l = runs(line, how);
  l.forEach((r, i) => {
    const s = (seed * 0.61 + 0.0719 * r.k) % 1,
      h = of(s),
      { mine, line: on } = through(r.pts, trees);
    if (!KINDS.includes(r.kind)) return;
    if (r.kind === 'stumps') stumps(b, r.pts, g, s);
    else if (r.kind === 'hedge') {
      green.push({ pts: r.pts, high: high * (1 + 0.45 * h(1)), wide: 0.7 + 0.4 * h(2), seed: s });
      stakes(b, r.pts, g, s, high);
    } else {
      const kind = r.kind === 'trees' ? (h(3) < 0.6 ? 'rails' : 'poles') : r.kind;
      fence(b, on, g, { seed: s, bald, years, means, kind, high: high * (kind === 'wall' ? 1.05 : 1) }); // prettier-ignore
    }
    if (r.kind === 'trees') for (const t of mine) tied(b, t, g, of(s + 0.01 * t.k));
    // where one kind of work ends and another begins stands whatever was there already: a stump, a stone, a stout post
    if (i && KINDS.includes(l[i - 1].kind)) {
      const [x, z] = r.pts[0];
      if (h(5) < 0.45) stub(b, x, g(x, z), z, 0.2 + 0.1 * h(6), 0.9 + 0.35 * h(7), h(8));
      else if (h(5) < 0.75 && !bald)
        rock(put(b, x, g(x, z), z, h(6) * 6), 0.45 + 0.15 * h(7), floor(h(8) * 99));
      else drum(b, [x, g(x, z) - 0.4, z], [x + 0.06, g(x, z) + 1.35, z], 0.11, { mat: WOOD, seed: h(8) }, 6);
    }
  });
  return green.length ? hedge(green, g) : null;
}
// The foot of a tree that was cut long ago, roots and all.
export function stub(b, x, y, z, r = 0.25, h = 0.7, seed = 0.5) {
  const q = of(seed),
    n = 3 + floor(q(1) * 3),
    lean = 0.12 * h * (q(2) - 0.5);
  drum(b, [x, y - 0.25, z], [x + lean, y + h, z + lean], r * 1.12, { mat: WOOD, seed: q(3), thin: 0.86 });
  drum(b, [x + lean, y + h - 0.01, z + lean], [x + lean, y + h + 0.015, z + lean], r * 0.9, { ...w, course: 0.55, seed: 0.2 }); // prettier-ignore
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + q(4 + i),
      l = r * (1.6 + 1.1 * q(10 + i));
    stick(b, [x + cos(a) * r * 0.5, y + 0.2 + 0.1 * q(20 + i), z + sin(a) * r * 0.5], [x + cos(a) * l, y - 0.1, z + sin(a) * l], r * 0.34, { ...w, thin: 0.45, seed: q(3) }); // prettier-ignore
  }
}
// Stumps dragged to the edge of the clearing, some standing and some on their side with the roots in the air, and trunks nobody could use between them.
function stumps(b, pts, g, seed) {
  let to = 0.3,
    i = 0,
    from = null;
  walk(pts, (x, z, d) => {
    if (d < to) return;
    const h = of(seed + 0.007 * ++i),
      y = g(x, z);
    if (h(1) < 0.36) over(put(b, x, y, z, h(2) * 6.283), 0.24 + 0.13 * h(3), h);
    else stub(b, x, y, z, 0.22 + 0.13 * h(3), 0.5 + 0.55 * h(4), h(5));
    if (from && h(6) < 0.85) {
      const lift = 0.32 + 0.3 * h(7);
      drum(b, [from[0], from[1] + lift, from[2]], [x, y + lift + 0.2 * (h(8) - 0.5), z], 0.12 + 0.05 * h(9), { ...w, thin: 0.75, seed: h(10) }, 6); // prettier-ignore
      if (h(11) < 0.6) stick(b, [from[0], from[1] + lift + 0.38, from[2]], [x, y + lift + 0.3, z], 0.055, { ...w, thin: 0.6, seed: h(12) }); // prettier-ignore
      bar(b, [from[0], from[2]], [x, z], from[1], y, 0.85);
    }
    from = [x, y, z];
    to = d + 1.5 + 0.9 * h(13);
  });
}
// One on its side: a short piece of trunk, and a wheel of roots.
function over(b, r, h) {
  drum(b, [0, r * 0.8, -0.1], [0, r * 0.95, 1.05], r, { mat: WOOD, seed: h(20), thin: 0.85 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283 + 0.5 * h(21 + i),
      l = 0.5 + 0.45 * h(30 + i);
    stick(b, [cos(a) * r * 0.5, r * 0.85 + sin(a) * r * 0.5, 0], [cos(a) * l, max(-0.05, r * 0.85 + sin(a) * l), -0.22 - 0.2 * h(40 + i)], 0.06, { ...w, thin: 0.35, seed: h(20) }); // prettier-ignore
  }
  b.block(0, r * 0.35, -0.06, r * 1.3, r * 1.1, 0.14, { mat: EARTH, ...no, tx: 0.7 });
}
// A hedge grows through whatever fence was there first: a few stakes and a rail still show.
function stakes(b, pts, g, seed, high) {
  const h = of(seed);
  let to = 1,
    i = 0;
  walk(pts, (x, z, d) => {
    if (d < to) return;
    const y = g(x, z);
    stick(b, [x, y - 0.3, z], [x + 0.12 * (h(50 + i) - 0.5), y + high * (0.9 + 0.35 * h(60 + i)), z], 0.045, { ...w, seed: h(70 + i) }); // prettier-ignore
    to = d + 2.4 + 2.5 * h(80 + i++);
  });
  for (let j = 1; j < pts.length; j++) bar(b, pts[j - 1], pts[j], g(...pts[j - 1]), g(...pts[j]), high, 0.3);
}
// What one bumps into along a stretch.
function bar(b, p, q, y0, y1, high, wide = 0.15) {
  const d = long(p, q) || 1,
    x = (-(q[1] - p[1]) / d) * wide,
    z = ((q[0] - p[0]) / d) * wide;
  b.solidOnly([-0.3, high].flatMap(y => [[p[0] - x, y0 + y, p[1] - z], [q[0] - x, y1 + y, q[1] - z], [q[0] + x, y1 + y, q[1] + z], [p[0] + x, y0 + y, p[1] + z]])); // prettier-ignore
}
// A tree that serves as a post: cord round it, a board nailed to it, sometimes a hook with something on it.
function tied(b, t, g, h) {
  const y = g(t.x, t.z),
    r = t.r ?? 0.62 * t.s;
  for (const v of [0.38, 0.86])
    if (h(1 + v) < 0.7) drum(b, [t.x, y + v, t.z], [t.x, y + v + 0.07, t.z], r * 1.12, { mat: STRAW, ...no, seed: 0.4 }); // prettier-ignore
  if (h(4) < 0.35) {
    const a = h(5) * 6.283;
    board(put(b, t.x + sin(a) * r * -1.05, y, t.z - cos(a) * r * 1.05, -a), 0, 1.25, 0, 0.42, 0.2 * (h(6) - 0.5), h(7)); // prettier-ignore
  }
}

// ------------------------------------------------------------------ gates
// What a gate hangs on, at both ends of a gap `wide` across: (x, z) its middle, yaw as the gate's. on: 'stone', 'stump' or 'wood'.
export function posts(b, x, z, yaw, wide, g, { seed = 0.5, on = 'wood', bald = false } = {}) {
  const h = of(seed);
  for (const e of [-1, 1]) {
    const X = x + (cos(yaw) * e * wide) / 2,
      Z = z - (sin(yaw) * e * wide) / 2,
      y = g(X, Z);
    if (on === 'stone')
      for (let i = 0; i < 4; i++)
        b.block(X, y - 0.2 + i * 0.36, Z, 0.52 - 0.03 * i + 0.05 * h(i), 0.38, 0.5 - 0.03 * i, { mat: STONE, course: bald ? -2 : -1, yaw: yaw + 0.25 * (h(4 + i + e) - 0.5), tx: 0.95, tz: 0.94, solid: i === 0 || i === 2 }); // prettier-ignore
    else if (on === 'stump') stub(b, X, y, Z, 0.24 + 0.05 * h(e + 2), 1.25 + 0.2 * h(e + 5), h(e + 8));
    else drum(b, [X, y - 0.4, Z], [X + 0.07 * (h(e + 3) - 0.5), y + 1.4 + 0.2 * h(e + 6), Z], 0.12, { mat: WOOD, seed: h(e + 9) }, 6); // prettier-ignore
  }
}
// The leaf, from the hinge at 0 along x: bars between two uprights and a brace that keeps it from sagging, which it does all the same.
export function leaf(b, wide, { seed = 0.5, years = 0.5, high = 1.05 } = {}) {
  const h = of(seed),
    L = wide - 0.3,
    n = L < 1.6 ? 4 : 5,
    drop = 0.05 + 0.09 * years * h(1);
  stick(b, [0.05, 0.06, 0], [0.05, high + 0.18, 0], 0.045, w);
  stick(b, [L, 0.06 - drop / 2, 0], [L, high + 0.04 - drop, 0], 0.035, w);
  for (let i = 0; i < n; i++) {
    const y = 0.16 + ((high - 0.2) * i) / (n - 1);
    stick(b, [0, y, 0], [L + 0.05 * h(i + 2), y - drop, 0], 0.028, { ...w, seed: h(i + 9), course: h(i + 15) < 0.12 ? 0.7 : 0 }); // prettier-ignore
  }
  stick(b, [0.08, 0.16, -0.04], [L - 0.05, high - 0.08 - drop, -0.04], 0.026, w);
  if (h(3) < 0.5) board(put(b, L * 0.55, 0, -0.05), 0, 0.62, 0, 0.7, 0.1, h(4));
  for (const y of [0.24, high - 0.12]) b.block(-0.02, y, 0, 0.16, 0.05, 0.1, { mat: h(5) < 0.5 ? IRON : STRAW, ...no }); // prettier-ignore
  b.solidOnly([-0.1, high].flatMap(y => [[0, y, -0.06], [L, y, -0.06], [L, y, 0.06], [0, y, 0.06]])); // prettier-ignore
}
const SWING = 1.5; // radians
// The gates of a place. homes: a Homes; sound: { thud(loud) } or nothing.
export class Gates {
  constructor(homes, { sound } = {}) {
    Object.assign(this, { homes, sound, all: new Map() });
  }
  // (x, z): the middle of the gap, y the ground there; yaw: outwards; w: how wide. It swings inwards, or away from whoever comes.
  set(id, { x, y, z, yaw, w }, how) {
    if (this.all.has(id)) return;
    const b = new Mason(how?.seed ?? 0.5);
    rough(b, how?.seed ?? 0.5, o => leaf(o, w, how), 0.012);
    const hinge = { x: x - cos(yaw) * (w / 2 - 0.13), y: y + 0.02, z: z + sin(yaw) * (w / 2 - 0.13), yaw },
      e = this.homes.thing('gate ' + id, hinge, b, { reach: w });
    this.all.set(id, { x, z, yaw, w, e, solids: e.solids, now: 0, way: 1, held: 0 });
  }
  drop(id) {
    if (this.all.delete(id)) this.homes.drop('gate ' + id);
  }
  // near: whoever is about, [{ x, z }]; a gate opens for anybody within reach of it, and falls shut when they have gone through.
  update(dt, near) {
    for (const d of this.all.values()) {
      let to = 0;
      for (const p of near) {
        const u = p.x - d.x,
          v = p.z - d.z;
        if (u * u + v * v > (d.w / 2 + 1.1) ** 2) continue;
        to = 1;
        if (d.now === 0) d.way = sign(u * sin(d.yaw) + v * cos(d.yaw)) || 1; // away from them
        break;
      }
      d.held = to ? 0.8 : max(0, d.held - dt);
      if (d.held > 0) to = 1;
      if (d.now === to) continue;
      const was = d.now;
      d.now += sign(to - was) * min(Math.abs(to - was), dt * (to ? 2.2 : 1.3));
      const k = d.now * d.now * (3 - 2 * d.now);
      d.e.d.yaw = d.yaw + d.way * SWING * k;
      for (const p of d.e.on) p.object.rotation.y = d.e.d.yaw;
      d.e.solids = d.now === 0 ? d.solids : [];
      this.homes.stage.dirty?.();
      if (d.now === 0) this.sound?.thud?.(0.12);
    }
  }
}
