// Ways as feet make them: nobody drew them, so they go round what is in the way, up a slope aslant, over water where it is easiest, along with an
// older way for as long as that helps, and never straight for long.
// wind() takes a rough way (from lanes.js route(), or a few points somebody chose) and finds how people would really have gone near it.
import { noise } from './random.js';

const { hypot, abs, min, max, round } = Math,
  STEP = 17,
  NEXT = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2], [1, -2], [2, -1]].map(([u, v]) => [u, v, Math.sqrt(u * u + v * v)]); // prettier-ignore
export const long = l =>
  l.reduce((v, q, i) => v + (i ? hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0);
// What makes one bit of open ground a little better to walk on than the next, for no reason that anybody could give: -1..1.
const whim = (x, z) => 0.62 * noise(x / 105, z / 105, 2101) + 0.38 * noise(x / 44, z / 44, 2102);

// What is cheapest comes out first. v: the costs, k: what they are for, kept apart so that nothing has to be made for each.
class Heap {
  v = [];
  k = [];
  push(c, o) {
    const { v, k } = this;
    let i = v.length;
    v.push(c);
    k.push(o);
    while (i) {
      const p = (i - 1) >> 1;
      if (v[p] <= c) break;
      v[i] = v[p];
      k[i] = k[p];
      i = p;
    }
    v[i] = c;
    k[i] = o;
  }
  pop() {
    const { v, k } = this,
      top = k[0],
      c = v.pop(),
      o = k.pop(),
      n = v.length;
    if (n) {
      let i = 0;
      for (;;) {
        let q = 2 * i + 1;
        if (q >= n) break;
        if (q + 1 < n && v[q + 1] < v[q]) q++;
        if (v[q] >= c) break;
        v[i] = v[q];
        k[i] = k[q];
        i = q;
      }
      v[i] = c;
      k[i] = o;
    }
    return top;
  }
}

// height(x, z): the ground before anybody walked on it. hard(x, z), always asked right after height() of the same place: how much worse than open level ground a metre there is, from 0 on (1: twice as long).
// wide: how far from the rough way they may stray. free: 1 as people wander, near 0 for a road that somebody had laid out. trodden: a Set shared
// by the ways of one country, so that a later one keeps to an earlier one where both go the same way.
export function wind(rough, { height, hard = () => 0, wide = 115, free = 1, trodden = null, step = STEP }) {
  const a = rough[0],
    b = rough.at(-1);
  if (hypot(a[0] - b[0], a[1] - b[1]) < step * 3) return rough.map(q => [...q]);
  const key = (i, j) => (i + 50000) * 100000 + j + 50000,
    known = new Map(),
    line = thin(rough, 9, 1e9),
    parts = line.slice(1).map((q, i) => {
      const [u, v] = line[i],
        dx = q[0] - u,
        dz = q[1] - v;
      return { u, v, dx, dz, l: dx * dx + dz * dz || 1 };
    }),
    off = (x, z) => {
      let d = 1e18;
      for (const { u, v, dx, dz, l } of parts) {
        const t = max(0, min(1, ((x - u) * dx + (z - v) * dz) / l)),
          p = x - u - dx * t,
          q = z - v - dz * t;
        d = min(d, p * p + q * q);
      }
      return Math.sqrt(d);
    },
    at = (i, j) => {
      const k = key(i, j);
      let o = known.get(k);
      if (!o) {
        const x = i * step,
          z = j * step,
          d = off(x, z);
        o = { i, j, k, best: 1e18, from: null, done: d > wide, y: 0, c: 0 };
        if (!o.done) {
          o.y = height(x, z);
          o.c =
            (1 + max(0, hard(x, z))) *
            (1 + free * 2 * max(0, 0.45 + whim(x, z))) *
            (trodden?.has(k) ? 0.62 : 1) *
            (1 + 0.6 * max(0, d / wide - 0.6));
        }
        known.set(k, o);
      }
      return o;
    },
    ends = [a, b].map(q => [round(q[0] / step), round(q[1] / step)]),
    [s, e] = ends.map(q => at(...q)),
    left = o => 1.3 * step * hypot(o.i - e.i, o.j - e.j), // about what easy ground costs: they look ahead, and do not search the whole country
    open = new Heap();
  s.best = 0;
  open.push(left(s), s);
  while (open.v.length) {
    const o = open.pop();
    if (o === e) break;
    if (o.done) continue;
    o.done = true;
    for (const [u, v, far] of NEXT) {
      const n = at(o.i + u, o.j + v);
      if (n.done) continue;
      const l = far * step,
        up = abs(n.y - o.y) / l,
        c = o.best + l * ((o.c + n.c) / 2 + 16 * up * up + 60 * max(0, up - 0.3));
      if (c < n.best) {
        n.best = c;
        n.from = o;
        open.push(c + left(n), n);
      }
    }
  }
  if (!e.from) return rough.map(q => [...q]);
  let l = [];
  for (let o = e; o; o = o.from) {
    l.unshift([o.i * step, o.j * step]);
    trodden?.add(o.k);
  }
  // Corner by corner nobody walks: the grid is smoothed out of it, and then each few steps go a little to one side.
  l = l.flatMap((q, i) => (i && hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 1.9 * step ? [[(q[0] + l[i - 1][0]) / 2, (q[1] + l[i - 1][1]) / 2], q] : [q])); // prettier-ignore
  l[0] = [...a];
  l[l.length - 1] = [...b];
  for (let k = 0; k < 3; k++)
    l = l.map((q, i) =>
      i && i < l.length - 1 ? [0, 1].map(n => (l[i - 1][n] + 2 * q[n] + l[i + 1][n]) / 4) : q,
    );
  return thin(sway(l, free));
}
// The small bends: up to some four metres to one side and the other, none at the ends. The same place always sways the same way, so two ways that run together stay together.
export function sway(l, free = 1, by = 4.5) {
  const all = long(l);
  let m = 0;
  return l.map((q, i) => {
    if (!i || i === l.length - 1) return q;
    m += hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]);
    const k = by * free * min(1, m / 45, (all - m) / 45);
    return [q[0] + k * noise(q[0] / 37, q[1] / 37, 2103), q[1] + k * noise(q[0] / 37, q[1] / 37, 2104)];
  });
}
// Leaves out points that say nothing, but none so far apart that the height of the road would forget the ground.
export function thin(l, off = 0.45, most = 42) {
  const keep = [l[0]];
  let i = 0;
  while (i < l.length - 1) {
    let j = i + 1;
    while (j + 1 < l.length && hypot(l[j + 1][0] - l[i][0], l[j + 1][1] - l[i][1]) < most) {
      const [x, z] = l[i],
        dx = l[j + 1][0] - x,
        dz = l[j + 1][1] - z,
        q = hypot(dx, dz) || 1;
      let bad = false;
      for (let k = i + 1; k <= j && !bad; k++) bad = abs((l[k][0] - x) * dz - (l[k][1] - z) * dx) / q > off;
      if (bad) break;
      j++;
    }
    keep.push(l[j]);
    i = j;
  }
  return keep;
}
// Somewhere to keep off: places [{ x, z, r }], each as bad as `much` in its middle and still a little beyond its edge.
export const around =
  (l, much = 14, soft = 14) =>
  (x, z) => {
    let c = 0;
    for (const o of l) {
      const d = hypot(x - o.x, z - o.z) - o.r;
      if (d < soft) c = max(c, d < 0 ? much : much * 0.35 * (1 - d / soft));
    }
    return c;
  };
// How somebody goes over open ground from a to b, u of the way (0..1): not along a ruler, but with a bend in it, and always the same for the same luck.
// On a long way the bend gets no larger than most and a little more, and there are small ones in it.
// Gives { x, z, dx, dz }: where, and which way they are going.
export function stroll(ax, az, bx, bz, u, luck = 0, most = 6) {
  const X = bx - ax,
    Z = bz - az,
    d = hypot(X, Z);
  if (d < 5 || !most) return { x: ax + X * u, z: az + Z * u, dx: X, dz: Z };
  const w = min(most + 0.02 * d, 0.085 * d),
    r = q => ((luck * 0.61803 + q * 0.7548) % 1) * 2 - 1,
    one = r(1) < 0 ? r(1) - 0.35 : r(1) + 0.35,
    two = 0.45 * r(2),
    P = 3.14159265,
    Q = 2 * P * Math.round(d / (70 + 25 * r(3))),
    few = Q > 7 ? 0.35 * w : 0,
    s = w * (one * Math.sin(P * u) + two * Math.sin(2 * P * u)) + few * Math.sin(Q * u) * Math.sin(P * u),
    t =
      (w * P * (one * Math.cos(P * u) + 2 * two * Math.cos(2 * P * u)) +
        few * (Q * Math.cos(Q * u) * Math.sin(P * u) + P * Math.sin(Q * u) * Math.cos(P * u))) /
      d;
  return { x: ax + X * u - (Z / d) * s, z: az + Z * u + (X / d) * s, dx: X - Z * t, dz: Z + X * t };
}
// Over open country step by step: how far to one side of the straight way to a goal `far` off somebody turns just now (radians). Less and less as they
// come near it. when: goes up by one with each step.
export const stray = (who, when, far, step) =>
  0.55 *
  Math.sin(when * 0.83 + who * 2.4) *
  Math.sin(when * 0.31 + who) *
  Math.max(0, Math.min(1, (far - 1.5 * step) / (3 * step)));
