// Ways as feet make them. Nobody drew them: somebody went first, the next went where the ground was already trodden, and what nobody used grew over
// again. So they go round what is in the way, keep to firm ground, take a slope aslant, and run together and part again where that saves steps.
// tread() lets the people of a country walk all its ways like that, several times over; wind() is the same for one way alone. Each begins as a rough way
// (from lanes.js route(), or a few points somebody chose), and what comes out is how people would really have gone near it.
import { Heap } from './easiest.js';
import { noise } from './random.js';

const { hypot, abs, min, max, round, floor } = Math,
  STEP = 17,
  NEXT = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1], [-1, 2], [-1, 1], [-2, 1], [-1, 0], [-2, -1], [-1, -1], [-1, -2], [0, -1], [1, -2], [1, -1], [2, -1]].map(([u, v]) => [u, v, Math.sqrt(u * u + v * v)]); // prettier-ignore
// Climbing costs more the steeper it is, and not evenly: up to about one metre in five it is quickest to go straight on, and on anything steeper a longer
// way aslant is less work. That is the whole reason for a bend in a hill path.
export const STEEP = 0.21;
// A loaded cart is stuck long before that: nobody drives one up more than about one metre in nine if there is a longer way round.
export const CART = 0.085;
const climb = (g, s = STEEP) => 1 + (g / s) ** 2, // what a metre costs that rises by g
  hill = (g, s = STEEP) => (g < s ? climb(g, s) : (2 * g) / s); // the same for who may go to and fro on the way, as climbs() lets them
export const long = l =>
  l.reduce((v, q, i) => v + (i ? hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0);
// What is too small for the land to show: a root, a bush, a soft place. -1..1.
const whim = (x, z) => 0.62 * noise(x / 105, z / 105, 2101) + 0.38 * noise(x / 44, z / 44, 2102);
// How far a place is from a line.
function beside(line) {
  const parts = line.slice(1).map((q, i) => {
    const [u, v] = line[i],
      dx = q[0] - u,
      dz = q[1] - v;
    return { u, v, dx, dz, l: dx * dx + dz * dz || 1 };
  });
  return (x, z) => {
    let d = 1e18;
    for (const { u, v, dx, dz, l } of parts) {
      const t = max(0, min(1, ((x - u) * dx + (z - v) * dz) / l)),
        p = x - u - dx * t,
        q = z - v - dz * t;
      d = min(d, p * p + q * q);
    }
    return Math.sqrt(d);
  };
}
const key = (i, j) => (i + 50000) * 100000 + j + 50000;

// wear: how trodden each square of a country is, 0..1. Whoever is given the same one later keeps to what others have trodden.
export class Wear extends Map {
  // So many more have gone along these squares; those beside them were trodden a little too, which is what draws two ways near each other into one.
  add(squares, much = 1) {
    for (const [i, j] of squares)
      for (let u = -1; u <= 1; u++)
        for (let v = -1; v <= 1; v++) {
          const k = key(i + u, j + v);
          this.set(k, min(1, (this.get(k) ?? 0) + much * (u || v ? 0.12 : 0.55)));
        }
  }
  fade(left) {
    for (const [k, w] of this) w * left < 0.03 ? this.delete(k) : this.set(k, w * left);
  }
}

// ways: [{ way, keep }]: keep(x, z), if given, is what only those on this way keep off, counted as `hard`.
// height(x, z): the ground before anybody walked on it. hard(x, z), always asked right after height() of the same place: how much worse than open level ground a metre there is, from 0 on (1: twice as long).
// wide: how far from the rough way they may stray. free: 1 as people wander, near 0 for a road that somebody had laid out. trodden: a Wear shared
// with the ways of others. rounds: how often everybody walks; with only one, the first of them never learn where the others go.
export function tread(
  ways,
  { height, hard = () => 0, wide = 115, free = 1, trodden = null, step = STEP, rounds = 1 },
) {
  const ground = new Map(), // by square: { y, c }
    look = (i, j) => {
      const k = key(i, j);
      let o = ground.get(k);
      if (!o) {
        const x = i * step,
          z = j * step,
          y = height(x, z);
        ground.set(k, (o = { y, c: 1 + max(0, hard(x, z)), low: NaN }));
      }
      return o;
    },
    // In a hollow the ground is soft and stays wet; on a rise it is firm. 0..1.
    low = (i, j) => {
      const o = look(i, j);
      if (o.low !== o.low) o.low = max(0, min(1, (look(i + 1, j).y + look(i - 1, j).y + look(i, j + 1).y + look(i, j - 1).y - 4 * o.y) / (0.014 * step * step))); // prettier-ignore
      return o.low;
    },
    walkers = ways.map(({ way, keep = () => 0 }) => {
      const a = way[0],
        b = way.at(-1);
      if (hypot(a[0] - b[0], a[1] - b[1]) < step * 3) return { way, short: true };
      const off = beside(thin(way, 9, 1e9)),
        known = new Map(), // what does not change from one round to the next
        cost = (i, j, k) => {
          let c = known.get(k);
          if (c === undefined) {
            const x = i * step,
              z = j * step,
              d = off(x, z);
            c = d > wide ? 0 : (look(i, j).c + keep(x, z)) * (1 + free * (1.1 * low(i, j) + 0.5 * max(0, 0.3 + whim(x, z)))) * (1 + 0.6 * max(0, d / wide - 0.6)); // prettier-ignore
            known.set(k, c);
          }
          return c;
        };
      return { way, a, b, keep, cost };
    }),
    wear = trodden ?? new Wear();
  for (let n = 0; n < rounds; n++) {
    const go = walkers.map(w => (w.short ? null : (w.by = search(w, { look, wear, step }) ?? w.by)));
    if (n < rounds - 1) wear.fade(0.35); // what nobody needed any more grows over
    for (const by of go) if (by) wear.add(by, 1 / (1 + 0.5 * (rounds - 1 - n)));
  }
  const fine = new Map(); // the bends on a slope that somebody has trodden already
  return walkers.map(w => {
    if (w.short || !w.by) return w.way.map(q => [...q]);
    let l = w.by.map(([i, j]) => [i * step, j * step]);
    // Corner by corner nobody walks: the grid is smoothed out of it, and then each few steps go a little to one side.
    l = l.flatMap((q, i) => (i && hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 1.9 * step ? [[(q[0] + l[i - 1][0]) / 2, (q[1] + l[i - 1][1]) / 2], q] : [q])); // prettier-ignore
    l[0] = [...w.a];
    l[l.length - 1] = [...w.b];
    l = sway(rounded(l, 3), free);
    return thin(climbs(l, { height, hard, keep: w.keep, fine }));
  });
}
export const wind = (rough, o) => tread([{ way: rough }], o)[0];
const rounded = (l, times) => {
  for (let k = 0; k < times; k++)
    l = l.map((q, i) =>
      i && i < l.length - 1 ? [0, 1].map(n => (l[i - 1][n] + 2 * q[n] + l[i + 1][n]) / 4) : q,
    );
  return l;
};
// One walk from end to end: [[i, j], ...] by squares, or null.
function search({ a, b, cost }, { look, wear, step }) {
  const nodes = new Map(),
    at = (i, j) => {
      const k = key(i, j);
      let o = nodes.get(k);
      if (!o) {
        const c = cost(i, j, k);
        o = { i, j, best: 1e18, from: null, done: !c, y: c ? look(i, j).y : 0, c: c * (1 - 0.42 * (wear.get(k) ?? 0)) }; // prettier-ignore
        nodes.set(k, o);
      }
      return o;
    },
    [s, e] = [a, b].map(q => at(round(q[0] / step), round(q[1] / step))),
    left = o => {
      const d = step * hypot(o.i - e.i, o.j - e.j);
      return d && 1.2 * d * hill(abs(o.y - e.y) / d);
    }, // about what easy ground costs: they look ahead, and do not search the whole country
    open = new Heap();
  s.best = 0;
  open.push(left(s), s);
  while (open.length) {
    const o = open.pop();
    if (o === e) break;
    if (o.done) continue;
    o.done = true;
    for (const [u, v, far] of NEXT) {
      const n = at(o.i + u, o.j + v);
      if (n.done) continue;
      const l = far * step,
        up = abs(n.y - o.y) / l,
        c = o.best + l * ((o.c + n.c) / 2) * (hill(up) + 25 * max(0, up - 0.7));
      if (c < n.best) {
        n.best = c;
        n.from = o;
        open.push(c + left(n), n);
      }
    }
  }
  if (!e.from) return null;
  const l = [];
  for (let o = e; o; o = o.from) l.unshift([o.i, o.j]);
  return l;
}

// Where a way still goes up too steeply, it is walked again with smaller steps by somebody who minds turning round: they go aslant as far as it helps,
// turn, and come back higher up. How long each stretch gets and how often they turn is up to the hill.
const SMALL = 6,
  ROOM = 90, // how far to either side there is
  WAYS = [[1, 0], [3, 1], [2, 1], [1, 1], [1, 2], [1, 3]].flatMap((_, k, l) => [0, 1, 2, 3].map(q => [...l[k], q])) // all round, four times as many
    .map(([u, v, q]) => [[u, v], [-v, u], [-u, -v], [v, -u]][q]).map(([u, v]) => [u, v, Math.sqrt(u * u + v * v)]), // prettier-ignore
  A = WAYS.length,
  // what a turn from one of them to another costs, in metres of level ground: little for a bend, and for turning right round as much as 34
  TURN = WAYS.map(([a, b, c]) => WAYS.map(([u, v, w]) => 17 * (1 - (a * u + b * v) / (c * w))));
export function climbs(l, { height, hard = () => 0, keep = () => 0, fine = new Map() }) {
  // in steps all of the same length, how steep it is at each
  const p = even(l, 12),
    y = p.map(q => height(...q)),
    bad = p.map((_, i) => {
      const [a, b] = [max(0, i - 2), min(p.length - 1, i + 2)];
      return abs(y[b] - y[a]) / (12 * (b - a) || 1) > 1.12 * STEEP;
    });
  if (!bad.includes(true)) return l;
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const next = bad.indexOf(true, i);
    if (next < 0) {
      out.push(...p.slice(i));
      break;
    }
    const from = max(i, next - 4);
    let to = next;
    for (let k = next; k < p.length && k < to + 9; k++) if (bad[k]) to = k;
    to = min(p.length - 1, to + 4);
    const up = to - from > 2 && aslant(p.slice(from, to + 1), { height, hard, keep, fine });
    out.push(...p.slice(i, from), ...(up || p.slice(from, to + 1)));
    i = to;
  }
  return out;
}
export function even(l, step) {
  const out = [l[0]],
    n = max(1, round(long(l) / step)),
    by = long(l) / n;
  let m = 0,
    want = by;
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]],
      d = hypot(b[0] - a[0], b[1] - a[1]);
    for (; want <= m + d && out.length < n; want += by)
      out.push([0, 1].map(k => a[k] + ((b[k] - a[k]) * (want - m)) / (d || 1)));
    m += d;
  }
  out.push(l.at(-1));
  return out;
}
// steep: what is too much for them. room: how far to either side they may go. wide: how much worse a turn is for them than for feet. Nobody goes where
// it is as hard as `never`.
export function aslant(
  line,
  {
    height,
    hard,
    keep = () => 0,
    fine = new Map(),
    steep = STEEP,
    room = ROOM,
    wide = 1,
    never = 1e9,
    step = SMALL,
  },
) {
  const s = step,
    xs = line.map(q => q[0]),
    zs = line.map(q => q[1]),
    I = floor((min(...xs) - room) / s),
    J = floor((min(...zs) - room) / s),
    W = floor((max(...xs) + room) / s) - I + 1,
    H = floor((max(...zs) + room) / s) - J + 1,
    off = beside(thin(line, 4, 1e9)),
    Y = new Float32Array(W * H).fill(NaN),
    C = new Float32Array(W * H),
    look = n => {
      const i = n % W,
        x = (I + i) * s,
        z = (J + (n - i) / W) * s,
        d = off(x, z);
      Y[n] = d > room ? 0 : height(x, z);
      const bad = d > room ? never : max(0, hard(x, z)) + keep(x, z);
      C[n] = bad >= never ? 0 : (1 + bad) * (1 + 0.9 * (d / room) ** 2) * (fine.get(key(I + i, J + (n - i) / W)) ?? 1); // prettier-ignore
    },
    best = new Float64Array(W * H * A).fill(1e18),
    from = new Int32Array(W * H * A).fill(-1),
    done = new Uint8Array(W * H * A),
    cell = q => round(q[0] / s) - I + (round(q[1] / s) - J) * W,
    [a, e] = [cell(line[0]), cell(line.at(-1))],
    [ex, ez] = [e % W, floor(e / W)],
    left = n => {
      const d = s * hypot((n % W) - ex, floor(n / W) - ez);
      return d && 1.1 * d * hill(abs(Y[n] - Y[e]) / d, steep); // no way from there is less work than that
    },
    open = new Heap();
  look(a);
  look(e);
  for (let h = 0; h < A; h++) {
    best[a * A + h] = 0;
    open.push(left(a), a * A + h);
  }
  let end = -1;
  while (open.length) {
    const o = open.pop();
    if (done[o]) continue;
    done[o] = 1;
    const h = o % A,
      n = (o - h) / A;
    if (n === e) {
      end = o;
      break;
    }
    const i = n % W,
      j = (n - i) / W;
    for (let g = 0; g < A; g++) {
      const [u, v, far] = WAYS[g],
        x = i + u,
        z = j + v;
      if (x < 0 || z < 0 || x >= W || z >= H) continue;
      const m = x + z * W,
        q = m * A + g;
      if (done[q]) continue;
      if (Y[m] !== Y[m]) look(m);
      if (!C[m]) continue;
      if (far > 1.5 && never < 1e9) {
        // nor over what lies between two steps
        const k = i + round(u / 2) + (j + round(v / 2)) * W;
        if (Y[k] !== Y[k]) look(k);
        if (!C[k]) continue;
      }
      const l = far * s,
        up = abs(Y[m] - Y[n]) / l,
        c =
          best[o] +
          l * ((C[n] + C[m]) / 2) * (climb(up, steep) + 30 * max(0, up - 1.25 * steep)) +
          wide * TURN[h][g];
      if (c < best[q]) {
        best[q] = c;
        from[q] = o;
        open.push(c + left(m), q);
      }
    }
  }
  if (end < 0) return null;
  const l = [];
  for (let o = end; o >= 0; o = from[o]) {
    const n = floor(o / A),
      i = n % W,
      j = (n - i) / W;
    l.unshift([(I + i) * s, (J + j) * s]);
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) fine.set(key(I + i + u, J + j + v), 0.55);
  }
  l[0] = line[0];
  l[l.length - 1] = line.at(-1);
  return rounded(l, 3);
}
// The small bends: up to some three metres to one side and the other, none at the ends. The same place always sways the same way, so two ways that run together stay together.
export function sway(l, free = 1, by = 3) {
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
