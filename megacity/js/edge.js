// Where a town ends: the line round all that hangs together, whatever shape that has. It is found on squares and drawn with as few corners as will do.
// Where a town has not grown past its old line the new one is the old one, corner for corner.
import { beside } from 'base/townplan.js';

const { hypot, min, max, sqrt } = Math;
export const area = l =>
  l.reduce((t, p, i) => t + p[0] * l[(i + 1) % l.length][1] - p[1] * l[(i + 1) % l.length][0], 0) / 2;
export function within(l, x, z) {
  let k = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++)
    if (
      l[i][1] > z !== l[j][1] > z &&
      x < ((l[j][0] - l[i][0]) * (z - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]
    )
      k = !k;
  return k;
}
// How far every square is from the nearest one that counts, in squares.
function far(on, W, H) {
  const d = new Float32Array(W * H),
    q = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = on(i) ? 0 : 1e6;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (i) d[k] = min(d[k], d[k - 1] + 1);
      if (j) {
        d[k] = min(d[k], d[k - W] + 1);
        if (i) d[k] = min(d[k], d[k - W - 1] + q);
        if (i < W - 1) d[k] = min(d[k], d[k - W + 1] + q);
      }
    }
  for (let j = H - 1; j >= 0; j--)
    for (let i = W - 1; i >= 0; i--) {
      const k = j * W + i;
      if (i < W - 1) d[k] = min(d[k], d[k + 1] + 1);
      if (j < H - 1) {
        d[k] = min(d[k], d[k + W] + 1);
        if (i) d[k] = min(d[k], d[k + W - 1] + q);
        if (i < W - 1) d[k] = min(d[k], d[k + W + 1] + q);
      }
    }
  return d;
}
// Whatever hangs together with one of the starting squares.
function spread(m, from, W, H) {
  const o = new Uint8Array(W * H),
    l = [];
  for (const k of from) if (m[k] && !o[k]) ((o[k] = 1), l.push(k));
  while (l.length) {
    const k = l.pop(),
      i = k % W;
    for (const e of [i ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W])
      if (e >= 0 && e < W * H && m[e] && !o[e]) ((o[e] = 1), l.push(e));
  }
  return o;
}
export function fewer(l, by) {
  const keep = (a, b) => {
    let m = 0,
      at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = beside([l[a], l[b]], ...l[i])[0];
      if (d > m) ((m = d), (at = i));
    }
    return m > by ? [...keep(a, at), ...keep(at, b)] : [a];
  };
  return [...keep(0, l.length - 1), l.length - 1].map(i => l[i]);
}
// grid: { W, H, X0, Z0, CELL }; at: the squares somebody lives on (1) or that are inside an older line (2); from: squares it begins at.
// Returns the squares inside.
export function blob({ W, H, CELL }, at, from, { room = 15, bays = 39, thin = 33 } = {}) {
  const near = far(i => at[i], W, H),
    wide = new Uint8Array(W * H).map((_, i) => near[i] * CELL <= room + bays),
    out = far(i => !wide[i], W, H);
  let m = new Uint8Array(W * H).map((_, i) => out[i] * CELL > bays || at[i] === 2);
  // a row of houses along a road is not the town yet
  const slim = far(i => !m[i], W, H),
    core = new Uint8Array(W * H).map((_, i) => slim[i] * CELL > thin || at[i] === 2),
    back = far(i => core[i], W, H);
  m = m.map((v, i) => v && (back[i] * CELL <= thin + 1 || at[i] === 2));
  m = spread(m, from, W, H);
  // no holes
  const no = new Uint8Array(W * H).map((_, i) => !m[i]),
    sea = spread(no, [0, W - 1, W * H - 1, W * (H - 1)], W, H);
  return m.map((_, i) => !sea[i]);
}
// What a line has to take in besides: ground outside it, within a bowshot, from which one could look down on whoever stands behind the wall. The line goes
// out over it until it runs along the brow, and only stops there. high: how high every square lies; may(i): whether it can be built on at all.
export function heed(
  { W, H, CELL },
  b,
  high,
  may,
  { shot = 66, over = 5.5, horn = 27, keep = () => false } = {},
) {
  let m = b;
  for (let t = 0; t < 7; t++) {
    const d = far(i => m[i], W, H),
      n = m.slice(),
      R = Math.ceil(shot / CELL);
    let did = 0;
    for (let k = 0; k < W * H; k++) {
      if (m[k] || d[k] * CELL > shot || !may(k)) continue;
      // the lowest of the edge that lies before it
      const i = k % W,
        j = (k - i) / W;
      let low = null;
      for (let a = 0; a < 16; a++)
        for (let r = 1; r <= R; r++) {
          const x = Math.round(i + r * Math.cos(a * 0.3927)),
            z = Math.round(j + r * Math.sin(a * 0.3927));
          if (x < 0 || z < 0 || x >= W || z >= H) break;
          const q = z * W + x;
          if (!m[q]) continue;
          if (low === null || high[q] < low) low = high[q];
          break;
        }
      if (low !== null && high[k] > low + over) ((n[k] = 1), did++);
    }
    if (!did) break;
    // and what lies between
    const w = far(i => n[i], W, H),
      o = far(i => w[i] * CELL > 27, W, H);
    m = n.map((v, i) => v || o[i] * CELL > 27);
  }
  // no horns: nobody builds out round a few steps of ground and back again
  const thin = far(i => !m[i], W, H),
    core = far(i => thin[i] * CELL > horn, W, H);
  return m.map((v, i) => keep(i) || (v && core[i] * CELL <= horn + 1));
}
// A new wall is the old one or stands well away from it: what is thinner than that between the two is left out, or, where many live there (at 1), made wide.
export function apart({ W, H, CELL }, b, at, gap = 66) {
  const old = far(i => at[i] === 2, W, H),
    folk = far(i => at[i] === 1 && b[i], W, H),
    m = b.map((v, i) => v || (old[i] * CELL < gap + 9 && folk[i] * CELL < 40)),
    thin = far(i => !m[i] || at[i] === 2, W, H),
    core = far(i => thin[i] * CELL > gap / 2 - 3, W, H);
  return m.map((v, i) => at[i] === 2 || (v && core[i] * CELL <= gap / 2 + 1));
}
// The line round those squares.
export function trace({ W, X0, Z0, CELL }, m) {
  // edges between a square inside and one outside, each with the inside on the same hand
  const next = new Map(),
    N = W + 1,
    put = (a, b) => next.set(a, [...(next.get(a) ?? []), b]);
  m.forEach((v, k) => {
    if (!v) return;
    const i = k % W,
      j = (k - i) / W,
      p = j * N + i;
    if (!m[k - W]) put(p, p + 1);
    if (!m[k + 1]) put(p + 1, p + 1 + N);
    if (!m[k + W]) put(p + 1 + N, p + N);
    if (!m[k - 1]) put(p + N, p);
  });
  let best = [];
  while (next.size) {
    const start = next.keys().next().value,
      l = [];
    let k = start;
    do {
      l.push(k);
      const e = next.get(k);
      if (!e) break;
      const to = e.pop();
      if (!e.length) next.delete(k);
      k = to;
    } while (k !== start);
    if (l.length > best.length) best = l;
  }
  let l = best.map(k => [X0 + ((k % N) - 0.5) * CELL, Z0 + (Math.floor(k / N) - 0.5) * CELL]);
  for (let t = 0; t < 3; t++) l = l.map((p, i) => [0, 1].map(c => (p[c] * 2 + l[(i + 1) % l.length][c] + l.at(i - 1)[c]) / 4)); // prettier-ignore
  return area(l) < 0 ? l.reverse() : l;
}
// The new line of a town: round l (many points close together), but along the older lines wherever it comes near one.
export function join(l, olds, { near = 15, least = 45 } = {}) {
  const n = l.length,
    step = l.reduce((s, p, i) => s + hypot(p[0] - l[(i + 1) % n][0], p[1] - l[(i + 1) % n][1]), 0) / n,
    loops = olds.map(o => [...o, o[0]]);
  let on = l.map(p => {
    let b = -1,
      d = near;
    loops.forEach((o, i) => {
      const e = beside(o, ...p)[0];
      if (e < d) ((d = e), (b = i));
    });
    return b;
  });
  // short pieces go with what is round them
  const runs = () => {
    const r = [];
    let s = on.findIndex((v, i) => v !== on.at(i - 1));
    if (s < 0) return [{ from: 0, to: n - 1, v: on[0], all: true }];
    for (let i = 0; i < n; i++) {
      const k = (s + i) % n;
      if (r.length && r.at(-1).v === on[k]) r.at(-1).n++;
      else r.push({ from: k, n: 1, v: on[k] });
    }
    return r;
  };
  for (const kind of [v => v < 0, v => v >= 0])
    for (const r of runs()) {
      if (r.all || !kind(r.v) || r.n * step > least) continue;
      const by = on.at(r.from - 1);
      for (let i = 0; i < r.n; i++) on[(r.from + i) % n] = kind(-1) ? by : -1;
    }
  const R = runs();
  if (R[0].all && R[0].v >= 0) return { line: olds[R[0].v], fresh: 0 };
  if (R[0].all) {
    const s = l.reduce((b, p, i) => (p[0] > l[b][0] ? i : b), 0),
      p = [...l.slice(s), ...l.slice(0, s)],
      h = n >> 1;
    return { line: tidy([...fewer(p.slice(0, h + 1), 7).slice(0, -1), ...fewer([...p.slice(h), p[0]], 7).slice(0, -1)]), fresh: n * step }; // prettier-ignore
  }
  const line = [];
  let fresh = 0;
  R.forEach((r, i) => {
    const pts = Array.from({ length: r.n }, (_, k) => l[(r.from + k) % n]);
    if (r.v < 0) {
      fresh += r.n * step;
      // from where it leaves the old line to where it comes back
      const a = R.at(i - 1),
        b = R[(i + 1) % R.length],
        on = (r, p) => {
          const o = loops[r.v];
          return foot(o, p);
        };
      const q = [
        a.v >= 0 ? on(a, pts[0]) : pts[0],
        ...pts.slice(2, -2),
        b.v >= 0 ? on(b, pts.at(-1)) : pts.at(-1),
      ];
      line.push(...fewer(q, 7));
      return;
    }
    const o = olds[r.v],
      loop = loops[r.v],
      whole = loop.reduce((s, p, i) => (i ? s + hypot(p[0] - loop[i - 1][0], p[1] - loop[i - 1][1]) : 0), 0),
      a = beside(loop, ...pts[0])[1],
      b = (beside(loop, ...pts.at(-1))[1] - a + whole) % whole;
    let s = 0;
    const v = o
      .map((p, i) => {
        if (i) s += hypot(p[0] - o[i - 1][0], p[1] - o[i - 1][1]);
        return [(s - a + whole) % whole, p];
      })
      .filter(([t]) => t > 0.5 && t < b - 0.5)
      .sort((p, q) => p[0] - q[0]);
    line.push(...v.map(e => e[1]));
  });
  return { line: tidy(line), fresh };
}
function foot(o, p) {
  let b = null,
    d = 1e9;
  for (let i = 1; i < o.length; i++) {
    const a = o[i - 1],
      u = o[i][0] - a[0],
      v = o[i][1] - a[1],
      t = min(1, max(0, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1))),
      q = [a[0] + u * t, a[1] + v * t],
      e = hypot(q[0] - p[0], q[1] - p[1]);
    if (e < d) ((d = e), (b = q));
  }
  return b;
}
// No corner right beside another, and none that goes back on itself.
function tidy(l) {
  l = l.filter((p, i) => hypot(p[0] - l.at(i - 1)[0], p[1] - l.at(i - 1)[1]) > 9);
  for (let i = 0; i < l.length && l.length > 6; i++) {
    const a = l.at(i - 1),
      b = l[i],
      c = l[(i + 1) % l.length],
      u = [b[0] - a[0], b[1] - a[1]],
      v = [c[0] - b[0], c[1] - b[1]],
      k = (u[0] * v[0] + u[1] * v[1]) / (hypot(...u) * hypot(...v));
    if (k < -0.35) (l.splice(i, 1), (i = max(-1, i - 2)));
  }
  return l;
}
export const round = l => l.reduce((s, p, i) => s + hypot(p[0] - l.at(i - 1)[0], p[1] - l.at(i - 1)[1]), 0);
