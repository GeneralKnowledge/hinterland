// Boils many recordings of the same movement down to a few keys and the ways in which people differ in it: base/takes-data.js, for base/takes.js.
//   node base/tools/takes.mjs <folder of Carnegie Mellon's recordings as .bvh, from github.com/sfd158/cmu-mocap> [look]
// Where they come from and what may be done with them: base/moves.md. Only wanted for adding movements; games use the result.
//
// For each kind of movement (KINDS): every recording is cut into single rounds or strokes, all are laid over one another in time, and what comes out is
//   the middle of them all, how it changes with the pace, the `ways` in which ordinary people differ (principal components, the largest first),
//   and `dials`: from an ordinary one to an old, a drunk, a limping one, taken from the same person doing both wherever there is one.
import fs from 'node:fs';
import path from 'node:path';
import { read, mul, turn, log } from './bvh.mjs';
import { KINDS } from './takes-list.mjs';

const [dir, look] = process.argv.slice(2),
  P = 15,
  W = 3 + P * 3, // numbers in a key: how far the hips are from their place at rest, and a turn for each part as axis times angle
  sub = (a, b) => a.map((x, i) => x - b[i]),
  add = (a, b) => a.map((x, i) => x + b[i]),
  part = (r, f, p) => r.turns.subarray(f * 60 + p * 4, f * 60 + p * 4 + 4);
const cache = {};
const load = id =>
  (cache[id] ??= read(path.join(dir, 'data', id.split('_')[0].padStart(3, '0'), id + '.bvh')));
// Where an ankle and a wrist are, from the hips and the chest; and the lowest point of a sole.
const ankle = (r, f, s) =>
    [[0, [s ? 0.09 : -0.09, -0.02, 0]], [1 + s, [0, -0.46, 0]], [3 + s, [0, -0.385, 0]]].reduce((a, [p, v]) => add(a, turn(part(r, f, p), v)), [0, 0, 0]), // prettier-ignore
  wrist = (r, f, s) =>
    [[0, [0, 0.15, 0]], [10, [s ? 0.185 : -0.185, 0.32, 0]], [5 + s, [0, -0.292, 0]], [7 + s, [0, -0.24, 0]]].reduce((a, [p, v]) => add(a, turn(part(r, f, p), v)), [0, 0, 0]), // prettier-ignore
  sole = (r, f, s) => {
    const a = ankle(r, f, s),
      q = part(r, f, 13 + s);
    return Math.min(a[1] + turn(q, [0, -0.085, 0.065])[1], a[1] + turn(q, [0, -0.085, -0.13])[1]);
  };
// One round or stroke of a recording, from frame a to b, as T keys; yaw: which way they face or go, which becomes straight ahead.
function keys(r, a, b, T, { yaw, far = 0, round, centre = round, floor = true }) {
  const c = new Float64Array(T * W + 2),
    R = [0, -Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
  for (let k = 0; k < T; k++) {
    const f = Math.min(r.n - 1, Math.round(a + ((b - a) * k) / (round ? T : T - 1))),
      h = turn(R, [0, 1, 2].map(j => r.hips[f * 3 + j] - r.hips[a * 3 + j])); // prettier-ignore
    c[k * W] = h[0];
    c[k * W + 1] = floor ? -Math.min(sole(r, f, 0), sole(r, f, 1)) - 0.95 : r.hips[f * 3 + 1];
    c[k * W + 2] = h[2] + (far * k) / T;
    for (let p = 0; p < P; p++) {
      const o = k * W + 3 + p * 3;
      let l = log(mul(R, [...part(r, f, p)]));
      if (k) {
        // the way round that goes on from the key before
        const w = c.subarray(o - W, o - W + 3),
          m = Math.hypot(...l) || 1e-9,
          other = l.map(x => (x * (m - 2 * Math.PI)) / m);
        if (Math.hypot(...sub(other, w)) < Math.hypot(...sub(l, w))) l = other;
      }
      l.forEach((x, j) => (c[o + j] = x));
    }
  }
  for (const j of centre ? [0, 2] : []) {
    let m = 0;
    for (let k = 0; k < T; k++) m += c[k * W + j] / T;
    for (let k = 0; k < T; k++) c[k * W + j] -= m;
  }
  if (!floor) {
    // off the ground for a while: the lowest moment is on it
    let low = 1e9;
    for (let k = 0; k < T; k++) {
      const f = Math.round(a + ((b - a) * k) / T);
      low = Math.min(low, c[k * W + 1] + sole(r, f, 0), c[k * W + 1] + sole(r, f, 1));
    }
    for (let k = 0; k < T; k++) c[k * W + 1] -= low + 0.95;
  }
  return c;
}
// Rounds of walking or running: from one furthest reach of the left foot to the next, while they go straight on at an even pace.
function steps(r, { T, run, slow = 0.25, quick = 2.1 }) {
  const { n, fps, hips } = r,
    X = [],
    Z = [],
    yaw = [],
    v = [],
    s = [],
    out = [];
  for (const [c, to] of [
    [0, X],
    [2, Z],
  ])
    // prettier-ignore
    for (let f = 0; f < n; f++) {
      let q = 0,
        k = 0;
      for (let i = Math.max(0, f - 24); i <= Math.min(n - 1, f + 24); i++, k++) q += hips[i * 3 + c];
      to[f] = q / k;
    }
  for (let f = 0; f < n; f++) {
    const a = Math.max(0, f - 15),
      b = Math.min(n - 1, f + 15),
      dx = X[b] - X[a],
      dz = Z[b] - Z[a],
      d = sub(ankle(r, f, 0), ankle(r, f, 1));
    v[f] = (Math.hypot(dx, dz) * fps) / (b - a);
    yaw[f] = Math.atan2(-dx, -dz);
    s[f] = -d[0] * Math.sin(yaw[f]) - d[2] * Math.cos(yaw[f]);
  }
  const tops = [],
    near = run ? 9 : 14;
  const edge = run ? 3 : 12;
  for (let f = edge; f < n - edge; f++) {
    let top = s[f] > 0.04;
    for (let k = -near; top && k <= near; k++)
      if (f + k >= 0 && f + k < n && (s[f + k] > s[f] || (s[f + k] === s[f] && k < 0))) top = false;
    if (top) tops.push(f);
  }
  for (let i = 0; i + 1 < tops.length; i++) {
    const a = tops[i],
      b = tops[i + 1],
      long = (b - a) / fps,
      way = Math.atan2(X[a] - X[b], Z[a] - Z[b]),
      far = Math.hypot(hips[b * 3] - hips[a * 3], hips[b * 3 + 2] - hips[a * 3 + 2]),
      go = far / long,
      R = [0, -Math.sin(way / 2), 0, Math.cos(way / 2)];
    let low = 9,
      bent = false;
    for (let f = a; f <= b; f++) {
      low = Math.min(low, s[f]);
      bent ||= Math.cos(yaw[f] - way) < 0.92;
    }
    if (long < 0.4 || long > 2.6 || bent || low > -0.02 || go < slow || go > quick || Math.abs(v[a] - v[b]) > 0.3 * go) continue; // prettier-ignore
    if (turn(mul(R, [...part(r, (a + b) >> 1, 0)]), [0, 0, -1])[2] > -0.6) continue; // backwards or sideways
    const c = keys(r, a, b, T, { yaw: way, far, round: true, floor: !run });
    c[T * W] = long;
    c[T * W + 1] = far;
    out.push(c);
  }
  return out;
}
// Strokes: each time a hand (or both) is at the top, the front or the lowest, or moves fastest, with so much before and after it. The key moment comes to
// lie at the same place in all of them. That is how a blow, a bend to the ground, a sweep of a broom is found in a long recording.
const SIGNS = {
  front: (r, f, s, way) => { const w = wrist(r, f, s); return -w[0] * Math.sin(way) - w[2] * Math.cos(way); }, // prettier-ignore
  high: (r, f, s) => wrist(r, f, s)[1] + r.hips[f * 3 + 1],
  low: (r, f, s) => -wrist(r, f, s)[1] - r.hips[f * 3 + 1],
  bends: (r, f) => -r.hips[f * 3 + 1] - turn(part(r, f, 10), [0, 0.5, 0])[1],
  side: (r, f, s, way) => { const w = wrist(r, f, s); return w[0] * Math.cos(way) - w[2] * Math.sin(way); }, // prettier-ignore
};
function strokes(r, { T, by, hand = 1, before, after, rest = before + after, most = 0.35, round }) {
  const { n, fps } = r,
    facing = f => {
      const d = turn(part(r, f, 0), [0, 0, -1]);
      return Math.atan2(-d[0], -d[2]);
    },
    s = [],
    out = [];
  let hx = 0,
    hz = 0;
  for (let f = 0; f < n; f++) {
    const w = facing(f);
    hx += (Math.sin(w) - hx) * (f ? 0.02 : 1);
    hz += (Math.cos(w) - hz) * (f ? 0.02 : 1);
    s[f] = SIGNS[by](r, f, hand, Math.atan2(hx, hz));
  }
  const sorted = [...s].sort((a, b) => a - b),
    low = sorted[Math.floor(n * 0.1)],
    high = sorted[Math.floor(n * 0.985)],
    tops = [];
  if (high - low < 0.08) return out;
  const near = Math.round(rest * fps * 0.5);
  for (let f = 5; f < n - 5; f++) {
    if (s[f] < low + (high - low) * (1 - most)) continue;
    let top = true;
    for (let k = -near; top && k <= near; k++)
      if (f + k >= 0 && f + k < n && (s[f + k] > s[f] || (s[f + k] === s[f] && k < 0))) top = false;
    if (top) tops.push(f);
  }
  tops.forEach((f, i) => {
    let a = Math.round(f - before * fps),
      b = Math.round(f + after * fps);
    if (round) {
      // as long as it is to the next one
      if (i + 1 >= tops.length) return;
      a = f;
      b = tops[i + 1];
      if ((b - a) / fps > (before + after) * 1.7) return;
    }
    if (a < 2 || b >= n) return;
    const c = keys(r, a, b, T, { yaw: facing(round ? (a + b) >> 1 : a), round });
    c[T * W] = (b - a) / fps;
    c[T * W + 1] = Math.hypot(r.hips[b * 3] - r.hips[a * 3], r.hips[b * 3 + 2] - r.hips[a * 3 + 2]);
    out.push(c);
  });
  return out;
}
// Standing, sitting, talking: pieces of `long` seconds in which they stay where they are and face one way. They have no round: one is faded into the next.
function pieces(r, { T, long, roam = 0.3, turns = 0.6, upright = 9, seated }) {
  const { n, fps } = r,
    L = Math.round(long * fps),
    out = [];
  for (let a = 20; a + L < n - 5; a += Math.round(L * 0.5)) {
    const b = a + L;
    let x = 0,
      z = 0,
      far = 0;
    const way = [];
    for (let f = a; f < b; f += 3) {
      const d = turn(part(r, f, 0), [0, 0, -1]);
      x -= d[0];
      z -= d[2];
      way.push(d);
      far = Math.max(far, Math.hypot(r.hips[f * 3] - r.hips[a * 3], r.hips[f * 3 + 2] - r.hips[a * 3 + 2]));
    }
    const l = Math.hypot(x, z);
    if (far > roam || way.some(d => -(d[0] * x + d[2] * z) / l / Math.hypot(d[0], d[2]) < Math.cos(turns))) continue; // prettier-ignore
    const c = keys(r, a, b, T, { yaw: Math.atan2(x, z), centre: true });
    c[T * W] = long;
    // whoever stands about bent over, hands on their knees, is not wanted here
    let bent = 0;
    for (let k = 0; k < T; k++) bent = Math.max(bent, -c[k * W + 3 + 10 * 3]);
    if (bent > upright) continue;
    // sitting is where both thighs lie more flat than not, all the time
    if (
      seated &&
      Array.from({ length: T }, (_, k) => Math.min(c[k * W + 6], c[k * W + 9])).some(v => v < 0.8)
    )
      continue;
    c.stir = moved(c, T);
    out.push(c);
  }
  return out;
}
// How much goes on in it.
const moved = (c, T) => {
  let s = 0;
  for (let i = W; i < T * W; i++) s += Math.abs(c[i] - c[i - W]);
  return s / T;
};
// So many of them, each as unlike those before it as can be.
function unlike(L, m) {
  const D = (a, b) => a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0),
    got = [[...L].sort((a, b) => a.stir - b.stir)[L.length >> 1]];
  while (got.length < Math.min(m, L.length))
    got.push(L.reduce((best, c) => { const d = Math.min(...got.map(g => D(g, c))); return d > best[0] ? [d, c] : best; }, [-1])[1]); // prettier-ignore
  return got;
}
// Of all the rounds of one recording, what the middle one and its nearest companions have in common.
function middle(L, most = 12) {
  const far = (a, b) => a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0),
    D = L.map(a => L.map(b => far(a, b))),
    mid = D.map(d => [...d].sort((a, b) => a - b)[L.length >> 1]),
    at = mid.indexOf(Math.min(...mid)),
    N = L.filter((_, i) => D[at][i] <= mid[at] * 1.01 + 1e-6).slice(0, most);
  return N[0].map((_, i) => N.reduce((s, c) => s + c[i], 0) / N.length);
}
const SWAP = [0, 2, 1, 4, 3, 6, 5, 8, 7, 9, 10, 12, 11, 14, 13];
// The same with left and right changed over. In a walk that is also half a round later.
function mirror(c, T, half) {
  const o = Float64Array.from(c);
  for (let k = 0; k < T; k++) {
    const s = ((k + half) % T) * W,
      d = k * W;
    o[d] = -c[s];
    o[d + 1] = c[s + 1];
    o[d + 2] = c[s + 2];
    for (let p = 0; p < P; p++) {
      const a = s + 3 + SWAP[p] * 3,
        b = d + 3 + p * 3;
      o[b] = c[a];
      o[b + 1] = -c[a + 1];
      o[b + 2] = -c[a + 2];
    }
  }
  return o;
}
// The largest ways in which they differ. A symmetric matrix is turned until nothing is left beside its diagonal (Jacobi).
function ways(X, m) {
  const n = X.length,
    D = X[0].length,
    heavy = j => (j >= D - 2 ? 2 : j % W < 3 ? 3 : [1, 1, 1, 1, 1, 0.7, 0.7, 0.7, 0.7, 0.7, 1.6, 0.25, 0.25, 0.5, 0.5][((j % W) - 3) / 3 | 0]), // prettier-ignore
    Y = X.map(x => x.map((v, i) => v * heavy(i))),
    A = Y.map(a => Y.map(b => a.reduce((s, v, i) => s + v * b[i], 0) / n)),
    V = A.map((_, i) => A.map((_, j) => +(i === j)));
  for (let round = 0, off = 1; round < 20 && off > 1e-12; round++) {
    off = 0;
    for (let p = 0; p < n - 1; p++)
      for (let q = p + 1; q < n; q++) {
        const x = A[p][q];
        off += x * x;
        if (Math.abs(x) < 1e-12) continue;
        const h = (A[q][q] - A[p][p]) / (2 * x),
          t = (h < 0 ? -1 : 1) / (Math.abs(h) + Math.sqrt(h * h + 1)),
          c = 1 / Math.sqrt(t * t + 1),
          s = t * c;
        for (const M of [A, V])
          for (let k = 0; k < n; k++) {
            const a = M[k][p],
              b = M[k][q];
            M[k][p] = c * a - s * b;
            M[k][q] = s * a + c * b;
          }
        for (let k = 0; k < n; k++) {
          const a = A[p][k],
            b = A[q][k];
          A[p][k] = c * a - s * b;
          A[q][k] = s * a + c * b;
        }
      }
  }
  const all = A.reduce((s, r, i) => s + r[i], 0),
    order = A.map((_, i) => i).sort((a, b) => A[b][b] - A[a][a]).slice(0, m); // prettier-ignore
  return {
    kept: order.reduce((s, i) => s + A[i][i], 0) / all,
    list: order.map(i => {
      const c = new Float64Array(D);
      for (let a = 0; a < n; a++) for (let j = 0; j < D; j++) c[j] += (V[a][i] * Y[a][j]) / Math.sqrt(n);
      return c.map((v, j) => v / heavy(j));
    }),
  };
}
const CUT = { steps, strokes, pieces },
  avg = L => L[0].map((_, i) => L.reduce((s, c) => s + c[i], 0) / L.length),
  names = Object.fromEntries(fs.readFileSync(path.join(dir, 'cmu-mocap-index-text.txt'), 'utf8').split(/\r?\n/).map(l => l.split('\t')).filter(l => /^\d+_\d+$/.test(l[0]))), // prettier-ignore
  out = {},
  blobs = [];
let at = 0;
for (const [name, K] of Object.entries(KINDS)) {
  const { T, cut, round = cut === 'steps', both, dials = {}, m } = K,
    take = (ids, how = K) =>
      ids.flatMap(id => {
        const left = id.startsWith('-'),
          one = id.replace('-', '');
        let L;
        try {
          L = CUT[cut](load(one), { ...how, round });
        } catch (e) {
          if (e.code !== 'ENOENT') throw e;
          console.log('  not there:', one);
          return [];
        }
        if (look) console.log(' ', id.padEnd(8), (names[one] ?? '').slice(0, 40).padEnd(41), L.length, L.length ? middle(L).slice(-2).map(x => x.toFixed(2)).join(' ') : ''); // prettier-ignore
        if (!L.length) return [];
        const c = middle(L);
        // of strokes, which are few, each is kept
        return (cut === 'steps' ? [c] : L.slice(0, K.each ?? 6)).map(c => {
          const o = left ? mirror(c, T, cut === 'steps' ? T / 2 : 0) : c;
          return Object.assign(o, { id: one, stir: c.stir });
        });
      }),
    ids = typeof K.from === 'function' ? Object.keys(names).filter(i => K.from(names[i], i)) : K.from;
  if (look) console.log(name);
  let L = take(ids);
  if (K.few) {
    const by = {};
    L = L.filter(c => (by[c.id.split('_')[0]] = (by[c.id.split('_')[0]] ?? 0) + 1) <= K.few);
  }
  // whoever is nothing like the others is not ordinary
  for (let go = 0; go < 2 && L.length > 8; go++) {
    const M = avg(L),
      d = L.map(c => Math.sqrt(c.reduce((s, x, i) => s + (x - M[i]) ** 2, 0) / T)),
      mid = [...d].sort((a, b) => a - b)[d.length >> 1];
    L = L.filter((_, i) => d[i] < mid * 1.9);
  }
  if (cut === 'pieces') {
    // these are not laid over one another: people go from one to the next
    const got = unlike(L, m),
      top = Math.max(...got.flatMap(r => [...r].map(Math.abs))) / 32767;
    out[name] = { T, m: got.length, round: 0, pieces: 1, long: K.long, dials: [], at, by: top };
    for (const r of got) blobs.push(Int16Array.from(r, x => Math.round(x / top)));
    at += got.length * got[0].length;
    console.log(name.padEnd(8), `${ids.length} recordings, ${L.length} pieces, ${got.length} kept: ${got.map(c => c.id).join(' ')}`); // prettier-ignore
    continue;
  }
  const X = both ? L.flatMap(c => [c, mirror(c, T, cut === 'steps' ? T / 2 : 0)]) : L,
    M = avg(X),
    N = M.length,
    pace = c => c[N - 1] / c[N - 2],
    V = avg(X.map(c => [pace(c)]))[0],
    B = new Float64Array(N);
  if (cut === 'steps') {
    let vv = 0;
    for (const c of X) {
      vv += (pace(c) - V) ** 2;
      for (let i = 0; i < N; i++) B[i] += (pace(c) - V) * (c[i] - M[i]);
    }
    for (let i = 0; i < N; i++) B[i] /= vv;
  }
  const S = ways(X.map(c => c.map((x, i) => x - M[i] - (cut === 'steps' ? (pace(c) - V) * B[i] : 0))), Math.min(m, X.length - 1)), // prettier-ignore
    D = Object.entries(dials).map(([n, list]) => {
      const each = list.map(([from, to]) => {
        const a = take(from.split(' '), { ...K, quick: 3 }),
          b = to ? take(to.split(' ')) : [];
        if (!a.length) return null;
        const A = avg(a),
          O = b.length ? avg(b) : M;
        // the difference, without what comes from the pace alone
        return A.map((x, i) => x - O[i] - (cut === 'steps' ? (pace(A) - pace(O)) * B[i] : 0));
      });
      return [n, avg(each.filter(Boolean))];
    }),
    rows = [M, B, ...S.list, ...D.map(d => d[1])],
    top = Math.max(...rows.flatMap(r => [...r].map(Math.abs))) / 32767;
  out[name] = { T, m: S.list.length, round: +round, steps: cut === 'steps' ? (K.run ? 2 : 1) : 0, pace: +V.toFixed(3), long: +M[N - 2].toFixed(3), far: +M[N - 1].toFixed(3), key: K.before && !round ? +(K.before / (K.before + K.after)).toFixed(3) : 0, dials: D.map(d => d[0]), at, by: top }; // prettier-ignore
  for (const r of rows) blobs.push(Int16Array.from(r, x => Math.round(x / top)));
  at += rows.length * N;
  console.log(name.padEnd(8), `${ids.length} recordings, ${L.length} used, ${S.list.length} ways hold ${Math.round(S.kept * 100)} percent, ${D.length} dials`); // prettier-ignore
}
const raw = Buffer.concat(blobs.map(b => Buffer.from(b.buffer)));
fs.writeFileSync(
  new URL('../takes-data.js', import.meta.url),
  `// Made by base/tools/takes.mjs from recordings of Carnegie Mellon University's motion capture library (mocap.cs.cmu.edu, made with funding from NSF EIA-0196217). See base/moves.md. Do not edit.\nexport const KINDS = ${JSON.stringify(out)};\nexport const KEYS =\n  '${raw.toString('base64')}';\n`,
);
console.log(Math.round((raw.length * 4) / 3 / 1024), 'KB');
