// The ground each family took in, and the lanes between. Nobody laid it out. First people walked from the green to their doors, fields and pastures,
// the easiest way there was; then everybody cleared outwards from their own house until they met a neighbour, a lane, a field, the road, water or
// ground too steep to be worth it, and put a wall or a hedge there. So the older places have the better ground and no two are alike.
// Worked out once for each hamlet, when somebody first comes near: grown(o) = {
//   crofts: [{ line, gate, lane, open }] one for each plot, closes: [{ id, for, line, gates, x, z, r, blocks, lane }] for cattle, fields: [{ line, gate, lane }] }
// line: [[x, z] ...] all round, in the world, never crossing itself; gate: { x, z, yaw (outwards), w }; lane: the way there from the green;
// open[i]: nothing stands between corner i - 1 and corner i, because the house does.
import { hash, noise } from 'base/random.js';
import { within, outline } from 'base/strips.js';
import { BEDS, PEN, turn, inside, near } from '../steading.js';

const { hypot, min, max, floor, round, sin, cos, atan2, abs } = Math,
  STEP = 1.4,
  N = 104, // cells across
  HALF = (N * STEP) / 2,
  WIDE = 1.5, // a lane, from its middle to the wall beside it
  D = (a, b, x, z) => hypot(a - x, b - z);
// What of a plot is built on or dug, in its own frame: [left, right, front, back].
export const core = p =>
  p.hall
    ? [-p.w / 2 - 2, p.w / 2 + 4, -p.d / 2 - 4.2, 7.4]
    : [-p.w / 2 - 3, max(7.7, p.w / 2 + 3.6), -p.d / 2 - 3.3, 12];
export const front = p => turn(p, 0, -p.d / 2 - (p.hall ? 2.9 : 1.9));

// How it comes out depends a little on where people happened to walk first. Where that leaves somebody's garden outside its own wall, or a wall across a way,
// it is worked out again as if they had begun differently, a few times if need be, and the best of them is kept.
export function grown(o) {
  if (o.grown) return o.grown;
  let best = null;
  for (let again = 0; again < 20; again++) {
    const g = make(o, again),
      n = faults(o, g),
      round = detour(o, g);
    if (!best || n < best.n || (n === best.n && round < best.round)) best = { g, n, round };
    if (!n && round < 160) break; // nobody lays out a field that is so long a walk
  }
  o.faults = best.n;
  return (o.grown = best.g);
}
const GARDEN = [...BEDS.flatMap(b => [-1, 1].flatMap(e => [-1, 1].map(f => [b.x + (e * b.w) / 2, b.z + (f * b.d) / 2]))), [PEN.x + PEN.w / 2, PEN.z - PEN.d / 2], [PEN.x + PEN.w / 2, PEN.z + PEN.d / 2]]; // prettier-ignore
// The longest walk from the green to a field or a pasture, by the lanes.
const detour = (o, g) =>
  max(
    ...[
      ...o.fields.map((f, i) => g.fields[i].gate && [o.x + f.x, o.z + f.z]),
      ...g.closes.map(c => c.gate && [c.x, c.z]),
    ]
      .filter(Boolean)
      .map(to =>
        way(o, [o.x + 1.6, o.z + 7.2], to, g).reduce((v, q, i, l) => v + (i && long(q, l[i - 1])), 0),
      ),
    0,
  );
function faults(o, g) {
  const cells = [...g.crofts, ...g.fields, ...g.closes],
    green = [o.x + 1.6, o.z + 7.2];
  let n = 0;
  const go = to => {
    const l = way(o, green, to, g);
    for (let i = 1; i < l.length; i++) {
      for (const c of cells)
        if (c.line.some((q, j) => j && !c.open?.[j] && cut(c.line[j - 1], q, l[i - 1], l[i]) !== null))
          n += 3;
      for (const p of o.plots)
        for (let t = 0; t < 1; t += 0.2) {
          const [u, v] = inside(o, p, l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t); // prettier-ignore
          if (abs(u) < p.w / 2 - 0.2 && abs(v) < p.d / 2 - 0.2) n += 3;
        }
    }
  };
  for (const c of cells) if (!c.gate) n += 20;
  g.crofts.forEach((c, i) => {
    const p = o.plots[i];
    if (!p.hall)
      for (const q of GARDEN) {
        const at = turn(p, ...q);
        if (!within1(c.line, ...at) || g.closes.some(e => within1(e.line, ...at))) n += 2; // nor with a pasture's wall through it
      }
    for (const q of p.hall ? [[0, -p.d / 2 - 0.5]] : [[0, -p.d / 2 - 0.5], [-5.2, 5.6], [1.4, 9.7], [-p.w / 2 - 1.9, 0.2]]) go(turn(p, ...q)); // prettier-ignore
  });
  for (const [i, f] of o.fields.entries()) if (g.fields[i].gate) go([o.x + f.x, o.z + f.z]);
  for (const c of g.closes) if (c.gate) go([c.x, c.z]);
  return n;
}
function make(o, again) {
  o.paths ??= o.land.paths(o.x, o.z, 90).filter(s => far([s[0], s[1]], [s[2], s[3]], o.x, o.z) < 80);
  const lay = (o.lay ??= terrain(o)),
    closes = pastures(o, lay, again),
    aims = [
      ...o.plots.map(p => ({ p, at: front(p) })),
      ...o.fields.map(f => ({ f, at: [o.x + f.x, o.z + f.z] })),
      ...closes.map(c => ({ c, at: [c.x, c.z] })),
    ],
    lanes = trodden(o, aims, closes, again),
    r = (a, b) => hash(o.k, a, 1620 + b),
    // the straight line halfway between two houses is nobody's idea of a boundary
    bent = (x, z) => [x + 1.5 * noise(x / 9, z / 9, 1613), z + 1.5 * noise(x / 9, z / 9, 1614)],
    beside = lined(o, lanes),
    lane = (x, z, but) => !(beside(x, z) & ~(1 << but)),
    fields = (x, z, by) =>
      o.fields.every(f => {
        const [u, v] = within(f, x - o.x - f.x, z - o.z - f.z);
        return abs(u) > f.w + by || abs(v) > f.d + by;
      }),
    road = (x, z) =>
      o.near.every(s => far([s[0], s[1]], [s[2], s[3]], x, z) > 3.8) &&
      o.paths.every(s => far([s[0], s[1]], [s[2], s[3]], x, z) > 1.9);
  const crofts = o.plots.map((p, i) => {
    const C = core(p),
      big = 0.85 + 0.4 * r(i, 1),
      own = (x, z) => {
        const [a, b] = bent(x, z),
          e = D(p.mx, p.mz, a, b);
        return o.plots.every(q => q === p || D(q.mx, q.mz, a, b) > e);
      };
    const line = spread(
      p.mx,
      p.mz,
      28,
      a => {
        // never less than what is built on, whatever stands in the way
        const [u, v] = [sin(a), cos(a)];
        let s = 0;
        for (let k = 1; k < 30; k++) {
          const [x, z] = inside(o, p, p.mx + u * k * 0.5, p.mz + v * k * 0.5);
          if (x > C[0] && x < C[1] && z > C[2] && z < C[3]) s = k * 0.5;
        }
        return s + 0.5;
      },
      a => {
        const back = 0.5 + 0.5 * cos(a - p.yaw); // long behind the house, where nobody else wanted the ground
        return big * (12 + 9 * back) * (1 + 0.28 * noise(3 * sin(a) + p.i * 7, 3 * cos(a) + o.k, 1615));
      },
      (x, z) =>
        D(o.x, o.z, x, z) > 10.9 + 6 * max(0, noise(x / 7, z / 7, 1616)) && // GREEN and room to pass
        D(o.x + o.well[0], o.z + o.well[1], x, z) > 2.9 &&
        own(x, z) &&
        lane(x, z, i) &&
        fields(x, z, 2) &&
        closes.every(c => D(c.x, c.z, x, z) > 10) &&
        road(x, z) &&
        lay(x, z),
    );
    return { line, lane: lanes[i] };
  });
  // Two gardens that both need the same corner: the older one has it.
  crofts.forEach((c, i) => {
    const p = o.plots[i];
    for (const q of c.line)
      for (let k = 0; k < 12 && crofts.some((e, j) => j < i && within1(e.line, ...q)); k++) {
        q[0] += (p.mx - q[0]) * 0.04;
        q[1] += (p.mz - q[1]) * 0.04;
      }
  });
  // And a lane was there before any wall.
  // Of one's own only the last few steps lie inside.
  crofts.forEach((c, i) => {
    const p = o.plots[i],
      end = front(p),
      l = lanes[i];
    let n = l.length;
    while (n > 1 && D(...end, ...l[n - 1]) < 4.5) n--;
    clear(c.line, p.mx, p.mz, [...lanes.filter((q, j) => j !== i), l.slice(0, n)]);
  });
  const n0 = o.plots.length,
    n1 = n0 + o.fields.length;
  closes.forEach((c, i) => {
    c.lane = lanes[n1 + i];
    c.line = spread(
      c.x,
      c.z,
      32,
      () => 6,
      a => 23 * (1 + 0.4 * noise(2 * sin(a) + i * 7, 2 * cos(a) + o.k, 1617)),
      (x, z) =>
        closes.every(q => q === c || D(q.x, q.z, x, z) > D(c.x, c.z, x, z) + 1.6) &&
        lane(x, z, n1 + i) &&
        fields(x, z, 1.8) &&
        crofts.every(q => !within1(q.line, x, z)) &&
        D(o.x, o.z, x, z) > 14 &&
        D(o.x + o.well[0], o.z + o.well[1], x, z) > 4 &&
        road(x, z) &&
        lay(x, z),
    );
    clear(c.line, c.x, c.z, lanes.filter((l, j) => j !== n1 + i)); // prettier-ignore
    c.r = c.line.reduce((v, q, j) => min(v, far(q, c.line[(j + 1) % c.line.length], c.x, c.z)), 99);
  });
  const cells = [
    ...crofts,
    ...o.fields.map((f, i) => ({ line: outline(f, 1.2).map(q => [o.x + f.x + q[0], o.z + f.z + q[1]]), lane: lanes[n0 + i], f })), // prettier-ignore
    ...closes,
  ];
  for (const c of cells) if (c.lane) c.gate = across(c, c.f || c.id ? 2.4 : 1.5);
  // Where a wall would run into the house, the house is the wall.
  crofts.forEach((c, i) => {
    const p = o.plots[i];
    c.open = c.line.map((q, j) => {
      if (!j) return false;
      for (let t = 0; t <= 1; t += 0.2) {
        const [u, v] = inside(o, p, c.line[j - 1][0] + (q[0] - c.line[j - 1][0]) * t, c.line[j - 1][1] + (q[1] - c.line[j - 1][1]) * t); // prettier-ignore
        if (hypot(max(0, abs(u) - p.w / 2), max(0, abs(v) - p.d / 2)) < 1.7) return true;
      }
      return false;
    });
  });
  for (const c of closes) c.gates = c.gate ? [c.gate] : [];
  return { crofts, closes, fields: cells.slice(n0, n1), lanes };
}

// Which lanes run past a place, as bits: worked out once for every square of the hamlet, because it is asked for very often.
function lined(o, lanes) {
  const at = new Int32Array(N * N),
    s = WIDE + STEP / 2,
    cell = v => floor((v + HALF) / STEP);
  lanes.forEach((l, i) => {
    for (let j = 1; j < l.length; j++)
      for (let t = 0; t < 1; t += 0.34) {
        const x = l[j - 1][0] + (l[j][0] - l[j - 1][0]) * t - o.x,
          z = l[j - 1][1] + (l[j][1] - l[j - 1][1]) * t - o.z;
        for (let a = max(0, cell(x - s)); a <= min(N - 1, cell(x + s)); a++)
          for (let b = max(0, cell(z - s)); b <= min(N - 1, cell(z + s)); b++) at[b * N + a] |= 1 << i;
      }
  });
  return (x, z) => at[cell(z - o.z) * N + cell(x - o.x)] ?? 0;
}
const far = (a, b, x, z) => {
  const u = b[0] - a[0],
    v = b[1] - a[1],
    t = max(0, min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1)));
  return hypot(a[0] + u * t - x, a[1] + v * t - z);
};
export const away = (line, x, z) =>
  line.reduce((v, q, i) => min(v, far(q, line[(i + 1) % line.length], x, z)), 1e9);
export function within1(line, x, z) {
  let on = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [a, b] = line[i],
      [c, d] = line[j];
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) on = !on;
  }
  return on;
}
// Whether it is in a pasture, where nothing else should lie about.
export const pastured = (x, z) => near(x, z, 0).some(o => grown(o).closes.some(c => within1(c.line, x, z)));
// Outwards from a place, in n directions, until something is in the way. least and most: how far at least and at most in that direction.
function spread(x, z, n, least, most, free) {
  const lo = [],
    R = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      u = sin(a),
      v = cos(a),
      top = most(a);
    let s = (lo[i] = least(a));
    while (s + 0.6 < top && free(x + u * (s + 0.6), z + v * (s + 0.6))) s += 0.6;
    R.push(s);
  }
  // nobody walls in a narrow tongue of ground
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < n; i++) R[i] = max(lo[i], min(R[i], 0.62 * (R[(i + 1) % n] + R[(i + n - 1) % n])));
  return R.map((s, i) => [x + sin((i / n) * 6.2832) * s, z + cos((i / n) * 6.2832) * s]);
}
// Draws a line round (x, z) in wherever one of the lanes would touch it.
function clear(line, x, z, lanes) {
  const n = line.length,
    near = lanes.flatMap(l => l.filter((q, i) => i && i < l.length).flatMap((q, i) => [q, [(q[0] + l[i][0]) / 2, (q[1] + l[i][1]) / 2]])).filter(q => hypot(q[0] - x, q[1] - z) < 32); // prettier-ignore
  for (const q of near) {
    const i = floor(((atan2(q[0] - x, q[1] - z) / 6.2832 + 1) % 1) * n) % n,
      l = [line[i], line[(i + 1) % n]],
      d = hypot(q[0] - x, q[1] - z) - 0.75;
    for (let k = 0; k < 30; k++) {
      // how far out the line is in that direction
      const u = [(q[0] - x) / (d + 0.75), (q[1] - z) / (d + 0.75)],
        t = cut(l[0], l[1], [x, z], [x + u[0] * 60, z + u[1] * 60]);
      if (t === null || hypot(l[0][0] + (l[1][0] - l[0][0]) * t - x, l[0][1] + (l[1][1] - l[0][1]) * t - z) < d) break; // prettier-ignore
      for (const e of l) {
        e[0] += (x - e[0]) * 0.03;
        e[1] += (z - e[1]) * 0.03;
      }
    }
  }
}
// Whether the ground is worth having: dry, and not much steeper than the rest of the hamlet.
function terrain(o) {
  const { ground, water, old } = o.land,
    kept = new Map();
  return (x, z) => {
    const i = round(x / 4),
      j = round(z / 4),
      key = i * 1e5 + j;
    let v = kept.get(key);
    if (v === undefined) {
      const X = i * 4,
        Z = j * 4,
        y = ground(X, Z);
      v =
        // also a step to either side: beside a fall the water stands metres higher just round the corner
        [0, 1, 2, 3, 4].every(k => y > water(X + [0, 3, -3, 0, 0][k], Z + [0, 0, 0, 3, -3][k]) + 0.4) &&
        old(X, Z) > 1 &&
        abs(y - o.y - o.gx * (X - o.x) - o.gz * (Z - o.z)) < 5.5 &&
        hypot(ground(X + 3, Z) - y, ground(X, Z + 3) - y) < 1.3;
      kept.set(key, v);
    }
    return v;
  };
}
// Where cattle can be kept: whatever is left between the houses and the fields.
function pastures(o, lay, again) {
  const l = [];
  for (let i = 0; i < 420 && l.length < 2; i++) {
    const r = 30 + i * 0.07,
      a = i * 2.399 + hash(o.k, 3 + 10 * again, 1602) * 6.283,
      x = o.x + sin(a) * r,
      z = o.z + cos(a) * r,
      R = 10.5;
    if (
      o.plots.some(p => D(p.mx, p.mz, x, z) < 10.5 + R) ||
      l.some(q => D(q.x, q.z, x, z) < 2.4 * R) ||
      o.near.some(s => far([s[0], s[1]], [s[2], s[3]], x, z) < R + 4) ||
      o.paths.some(s => far([s[0], s[1]], [s[2], s[3]], x, z) < 8) ||
      o.fields.some(f => {
        const [u, v] = within(f, x - o.x - f.x, z - o.z - f.z);
        return hypot(max(0, abs(u) - f.w), max(0, abs(v) - f.d)) < R + 1.5;
      })
    )
      continue;
    let ok = lay(x, z);
    for (let k = 0; ok && k < 8; k++) ok = lay(x + R * sin(k * 0.785), z + R * cos(k * 0.785));
    if (ok) l.push({ id: `${o.id}/close${l.length}`, for: o.id, x, z, blocks: [] });
  }
  return l;
}
// The easiest ways from the green to each of the places in aims ({ at }), as lines of points; null where there is none.
function trodden(o, aims, closes, again) {
  const cost = new Float32Array(N * N),
    from = new Int32Array(N * N).fill(-1),
    dist = new Float64Array(N * N).fill(1e9),
    X = i => o.x - HALF + ((i % N) + 0.5) * STEP,
    Z = i => o.z - HALF + (floor(i / N) + 0.5) * STEP,
    cell = (x, z) => floor((z - o.z + HALF) / STEP) * N + floor((x - o.x + HALF) / STEP),
    houses = o.plots.map(p => ({
      C: core(p),
      w: p.w / 2,
      d: p.d / 2,
      x: p.x,
      z: p.z,
      c: cos(p.yaw),
      s: sin(p.yaw),
    })),
    // 0: free; 1: garden, pen or yard; 2: the house, with room to pass it
    built = (x, z, by) => {
      for (const p of houses) {
        const { C } = p,
          a = x - p.x,
          b = z - p.z;
        if (a * a + b * b > 300) continue;
        const u = a * p.c - b * p.s,
          v = a * p.s + b * p.c;
        if (u > C[0] - by && u < C[1] + by && v > C[2] - by && v < C[3] + by)
          return abs(u) < p.w + 1.2 && abs(v) < p.d + 1.2 ? 2 : 1;
      }
      return 0;
    };
  for (let i = 0; i < N * N; i++) {
    const x = X(i),
      z = Z(i);
    const b = built(x, z, 0.6 + 0.12 * min(again, 10)); // if it did not come out, they keep further off the gardens
    cost[i] = b
      ? [0, 40 * (1 + again), 4000][b]
      : (o.fields.some(f => {
          const [u, v] = within(f, x - o.x - f.x, z - o.z - f.z);
          return abs(u) < f.w + 2 && abs(v) < f.d + 2;
        }) || closes.some(c => D(c.x, c.z, x, z) < 11)
          ? 14 * (1 + again)
          : 1) *
        (1.35 + 0.8 * noise(x / 8 + again * 7, z / 8, 1618));
  }
  // outwards from the green, the nearest first
  const heap = [],
    push = (d, i) => {
      let k = heap.push([d, i]) - 1;
      while (k && heap[(k - 1) >> 1][0] > heap[k][0]) {
        [heap[k], heap[(k - 1) >> 1]] = [heap[(k - 1) >> 1], heap[k]];
        k = (k - 1) >> 1;
      }
    },
    pop = () => {
      const top = heap[0],
        last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let k = 0; ;) {
          let c = 2 * k + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= heap[k][0]) break;
          [heap[c], heap[k]] = [heap[k], heap[c]];
          k = c;
        }
      }
      return top;
    };
  const start = cell(o.x, o.z);
  dist[start] = 0;
  push(0, start);
  while (heap.length) {
    const [d, i] = pop();
    if (d > dist[i]) continue;
    const a = i % N,
      b = floor(i / N);
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++) {
        if ((!u && !v) || a + u < 0 || a + u >= N || b + v < 0 || b + v >= N) continue;
        const j = i + u + v * N,
          e = d + 0.5 * (cost[i] + cost[j]) * (u && v ? 1.414 : 1);
        if (e < dist[j]) {
          dist[j] = e;
          from[j] = i;
          push(e, j);
        }
      }
  }
  return aims.map(({ at }) => {
    let i = cell(...at);
    const l = [at];
    while (i !== start && i >= 0) {
      i = from[i];
      if (i >= 0 && i !== start) l.push([X(i), Z(i)]);
    }
    l.push([o.x, o.z]);
    l.reverse();
    // feet cut the corners, as long as nothing stands there
    for (let k = 0; k < 8; k++)
      for (let j = 1; j < l.length - 1; j++) {
        const x = (l[j - 1][0] + 2 * l[j][0] + l[j + 1][0]) / 4,
          z = (l[j - 1][1] + 2 * l[j][1] + l[j + 1][1]) / 4;
        if (!built(x, z, 0.4)) l[j] = [x, z];
      }
    return l.filter((q, j) => !j || j === l.length - 1 || j % 2 === 0);
  });
}
// Where a lane first goes through a boundary: there the gate is, square to the wall. The line gets a corner on either side of it.
function across(c, w) {
  const { line, lane } = c;
  for (let i = 1; i < lane.length; i++) {
    const a = lane[i - 1],
      b = lane[i];
    if (!within1(line, ...b) || within1(line, ...a)) continue;
    for (let j = 0; j < line.length; j++) {
      const p = line[j],
        q = line[(j + 1) % line.length],
        t = cut(p, q, a, b);
      if (t === null) continue;
      const L = hypot(q[0] - p[0], q[1] - p[1]),
        u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
      // a stretch too short for it takes in some of its neighbours
      const s = max(min(t * L, L - w / 2 - 0.1), min(w / 2 + 0.1, L / 2)),
        m = [p[0] + u[0] * s, p[1] + u[1] * s],
        g = { x: m[0], z: m[1], w, yaw: atan2(a[0] - b[0], a[1] - b[1]) },
        l = [m[0] - (u[0] * w) / 2, m[1] - (u[1] * w) / 2],
        r = [m[0] + (u[0] * w) / 2, m[1] + (u[1] * w) / 2],
        n = [-u[1], u[0]];
      g.yaw = (a[0] - m[0]) * n[0] + (a[1] - m[1]) * n[1] > 0 ? atan2(n[0], n[1]) : atan2(-n[0], -n[1]);
      const rest = [];
      for (let k = 1; k <= line.length; k++) {
        const e = line[(j + k) % line.length];
        if (hypot(e[0] - m[0], e[1] - m[1]) > w / 2 + 0.6) rest.push(e);
      }
      c.out = lane.slice(0, i).reverse();
      c.line = [r, ...rest, l]; // it begins and ends at the gate
      return g;
    }
  }
  return null;
}
function cut(p, q, a, b) {
  const x = q[0] - p[0],
    y = q[1] - p[1],
    u = b[0] - a[0],
    v = b[1] - a[1],
    d = x * v - y * u;
  if (abs(d) < 1e-9) return null;
  const t = ((a[0] - p[0]) * v - (a[1] - p[1]) * u) / d,
    s = ((a[0] - p[0]) * y - (a[1] - p[1]) * x) / d;
  return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? t : null;
}

// ------------------------------------------------------------------ getting about
// Where in a hamlet a place is: the garden, field or pasture round it, or null on the green, in a lane or beyond them all.
export const cellAt = (o, x, z, g = grown(o)) => {
  const i = g.crofts.findIndex(c => within1(c.line, x, z));
  if (i >= 0) return { ...g.crofts[i], p: o.plots[i], i };
  return g.fields.find(c => within1(c.line, x, z)) ?? g.closes.find(c => within1(c.line, x, z)) ?? null;
};
const GREEN = 8.5,
  long = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
// The way from a to b, as points: through the gates, round the house and along the lanes, never through a wall. It depends on nothing but the places.
export function way(o, a, b, g = grown(o)) {
  const A = cellAt(o, ...a, g),
    B = cellAt(o, ...b, g);
  if (A && B && (A.gate === B.gate || A === B)) return about(g, A, a, b);
  // from one place in the wood to the next, not by way of the village
  const wild = q => long(q, [o.x, o.z]) > GREEN + 2.5;
  if (!A && !B && wild(a) && wild(b) && open(g, a, b)) return [a, b];
  const out = leaving(o, A, a, g),
    into = leaving(o, B, b, g);
  // two lanes that begin as one part where they part, not on the green
  for (let i = 0; i < out.length; i++)
    for (let j = 0; j < into.length; j++)
      if (long(out[i], into[j]) < 1.4 && !barred(g, out[i], into[j]))
        return tidy([...out.slice(0, i + 1), ...into.slice(0, j + 1).reverse()]);
  // each lane as far as the edge of the green, or further in where somebody's wall stands out between the two
  const wall = () => {
    const l = [out.at(-1), ...past(o, out.at(-1), into.at(-1)), into.at(-1)];
    return l.some((q, i) => i && barred(g, l[i - 1], q));
  };
  if (wall())
    for (const [l, c] of [
      [out, A],
      [into, B],
    ]) {
      const q = c?.out?.find(q => long(q, [o.x, o.z]) <= GREEN);
      if (q) l.push(q);
    }
  if (wall())
    for (const l of [out, into]) l.push([o.x + (l.at(-1)[0] - o.x) * 0.7, o.z + (l.at(-1)[1] - o.z) * 0.7]);
  return tidy([...out, ...past(o, out.at(-1), into.at(-1)), ...into.reverse()]);
}
export const barred = (g, a, b) =>
  [...g.crofts, ...g.fields, ...g.closes].some(c =>
    c.line.some((q, i) => i && !c.open?.[i] && cut(c.line[i - 1], q, a, b) !== null),
  );
const tidy = l => l.filter((q, i) => !i || long(q, l[i - 1]) > 0.05);
// From a place to the green.
function leaving(o, c, a, g) {
  const { lanes } = g;
  const on = q => hypot(q[0] - o.x, q[1] - o.z);
  if (!c) {
    if (on(a) < GREEN + 2.5) return [a];
    // outside everything: round whatever is walled to the nearest lane, and along that
    const { l: go, lane, i } = outside(o, g, a);
    return [...go, ...lanes[lane].slice(0, i + 1).filter(q => on(q) > GREEN).reverse()]; // prettier-ignore
  }
  const { gate } = c;
  if (!gate) return [a];
  // a step before it and a step after it, or less where the wall turns sharply beside it
  const step = (e, on) => {
      const at = d => [gate.x + e * d * sin(gate.yaw), gate.z + e * d * cos(gate.yaw)];
      return at([1, 0.7, 0.45].find(d => within1(c.line, ...at(d)) === on) ?? 0.25);
    },
    ins = (c.ins ??= step(-1, true)),
    beyond = (c.beyond ??= step(1, false));
  return [...about(g, c, a, ins), beyond, ...c.out.filter(q => on(q) > GREEN)];
}
const WIDER = N + 48, // as wide as that, because a pasture may go beyond the net the lanes are found with
  EDGE = (WIDER * STEP) / 2;
// The common ground round the hamlet as a net: from every square of it, which square is next on the way to the nearest lane, and never through a wall.
function commons(o, g) {
  const cells = [...g.crofts, ...g.fields, ...g.closes],
    next = new Int32Array(WIDER * WIDER).fill(-2), // -2: walled in, or not seen yet
    lane = new Int32Array(WIDER * WIDER),
    at = i => [o.x - EDGE + ((i % WIDER) + 0.5) * STEP, o.z - EDGE + (floor(i / WIDER) + 0.5) * STEP],
    shut = new Uint8Array(WIDER * WIDER),
    q = [];
  for (const c of cells) {
    const xs = c.line.map(p => p[0]),
      zs = c.line.map(p => p[1]),
      a = v => max(0, min(WIDER - 1, floor((v + EDGE) / STEP)));
    for (let i = a(min(...xs) - o.x - 1); i <= a(max(...xs) - o.x + 1); i++)
      for (let j = a(min(...zs) - o.z - 1); j <= a(max(...zs) - o.z + 1); j++) {
        const p = at(j * WIDER + i);
        if (within1(c.line, ...p) || away(c.line, ...p) < 0.5) shut[j * WIDER + i] = 1;
      }
  }
  g.lanes.forEach((l, n) =>
    l.forEach((p, k) => {
      const i = floor((p[1] - o.z + EDGE) / STEP) * WIDER + floor((p[0] - o.x + EDGE) / STEP);
      if (!(i >= 0 && i < WIDER * WIDER) || next[i] !== -2 || cellAt(o, ...p, g)) return;
      next[i] = -1;
      lane[i] = n * 1000 + k;
      q.push(i);
    }),
  );
  for (let k = 0; k < q.length; k++) {
    const i = q[k],
      a = i % WIDER,
      b = floor(i / WIDER);
    for (const [u, v] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      // prettier-ignore
      const j = i + u + v * WIDER;
      if (a + u < 0 || a + u >= WIDER || b + v < 0 || b + v >= WIDER || shut[j] || next[j] !== -2) continue;
      if (u && v && (shut[i + u] || shut[i + v * WIDER])) continue;
      next[j] = i;
      lane[j] = lane[i];
      q.push(j);
    }
  }
  return { next, lane, at };
}
function outside(o, g, a) {
  const { next, lane, at } = (g.commons ??= commons(o, g)),
    c = v => max(0, min(WIDER - 1, floor((v + EDGE) / STEP))),
    [x, z] = [c(a[0] - o.x), c(a[1] - o.z)];
  let i = -1;
  for (let r = 0, d = 1e9; r < 12 && i < 0; r++)
    for (let u = -r; u <= r; u++)
      for (let v = -r; v <= r; v++) {
        if (max(abs(u), abs(v)) !== r || x + u < 0 || x + u >= WIDER || z + v < 0 || z + v >= WIDER) continue;
        const j = (z + v) * WIDER + x + u,
          e = long(at(j), a);
        if (next[j] !== -2 && e < d && !barred(g, a, at(j))) ((d = e), (i = j));
      }
  if (i < 0) i = g.lanes[0] && next.findIndex(n => n === -1); // walled in all round: nobody can stand there, but a walk has to have an end
  const l = [a];
  for (let j = i; j >= 0; j = next[j]) l.push(at(j));
  while (i >= 0 && next[i] >= 0) i = next[i];
  const n = floor(lane[i] / 1000),
    k = lane[i] % 1000;
  l.push(g.lanes[n][k]);
  // straight on wherever nothing is in the way
  const short = [a];
  for (let j = 0; j < l.length - 1;) {
    let m = l.length - 1;
    while (m > j + 1 && !open(g, l[j], l[m])) m--;
    short.push(l[(j = m)]);
  }
  return { l: short, lane: n, i: k };
}
// Whether one can walk straight from a to b with room to spare on either side.
function open(g, a, b) {
  const L = long(a, b) || 1,
    u = ((b[1] - a[1]) / L) * 0.45,
    v = (-(b[0] - a[0]) / L) * 0.45;
  return [0, 1, -1].every(e => !barred(g, [a[0] + u * e, a[1] + v * e], [b[0] + u * e, b[1] + v * e]));
}
// Within one garden round the corners of the house; within a field or a pasture straight there, or by its middle if the wall bends in between.
function about(g, c, a, b) {
  const { p } = c;
  if (!p) {
    // straight there, or round the bend of a pasture and past the corners of the yards beside it
    const clear = (u, v) => !barred(g, u, v);
    if (!clear(a, b)) {
      let best = null,
        least = 1e9;
      const m = c.x === undefined ? mid(c.line) : [c.x, c.z];
      for (let i = 0; i < 60; i++) {
        const R = 4 * Math.sqrt(i),
          q = [m[0] + R * sin(i * 2.4), m[1] + R * cos(i * 2.4)],
          L = long(a, q) + long(q, b);
        if (L < least && within1(c.line, ...q) && away(c.line, ...q) > 1 && clear(a, q) && clear(q, b)) [best, least] = [q, L]; // prettier-ignore
      }
      return [a, best ?? m, b];
    }
    return [a, b];
  }
  const side = x => {
      const [u, v] = inside(null, p, ...x);
      return v > p.d / 2 + 0.3 ? 2 : v > -p.d / 2 - 0.3 && abs(u) > p.w / 2 ? Math.sign(u) : 0; // behind it, to one side, before it
    },
    corner = (e, v) => {
      const at = d => turn(p, e * (p.w / 2 + d), v + Math.sign(v) * (d - 1.2) * 0.5);
      return at([1.2, 0.8].find(d => within1(c.line, ...at(d))) ?? 0.5);
    },
    out = x => {
      const k = side(x);
      return k === 2
        ? [corner(1, p.d / 2 + 0.9), corner(1, -p.d / 2 - 1)]
        : k
          ? [corner(k, -p.d / 2 - 1)]
          : [];
    };
  if (side(a) !== side(b)) return [a, ...out(a), ...out(b).reverse(), b];
  if (!barred(g, a, b)) return [a, b];
  // on the same side of the house, but the wall has a bend there
  let best = null,
    least = 1e9;
  for (let i = 1; i < 60; i++) {
    const R = 1.2 * Math.sqrt(i),
      q = [0, 1].map(k => (a[k] + b[k]) / 2 + R * [sin, cos][k](i * 2.4)),
      L = long(a, q) + long(q, b);
    if (L < least && side(q) === side(a) && within1(c.line, ...q) && !barred(g, a, q) && !barred(g, q, b))
      [best, least] = [q, L];
  }
  return best ? [a, best, b] : [a, b];
}
const mid = l => [l.reduce((v, q) => v + q[0], 0) / l.length, l.reduce((v, q) => v + q[1], 0) / l.length];
// Across the green, not through the fire or the well.
function past(o, a, b) {
  const L = long(a, b),
    l = [];
  if (L < 0.5) return l;
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  for (const [x, z, r] of [
    [o.x, o.z, 1.5],
    [o.x + o.well[0], o.z + o.well[1], 1.7],
    ...(o.stands ?? []), // an oven or a rick: spots.js
  ]) {
    // prettier-ignore
    const t = (x - a[0]) * u[0] + (z - a[1]) * u[1],
      off = (z - a[1]) * u[0] - (x - a[0]) * u[1];
    if (t < r || t > L - r || abs(off) > r) continue;
    const s = off > 0 ? 1 : -1;
    l.push([t, [x + u[1] * s * r, z - u[0] * s * r]]);
  }
  return l.sort((p, q) => p[0] - q[0]).map(e => e[1]);
}
