// Looks at a finished thing and says what it can do. It is given pieces and where they are, and never what anything was meant for, so a thing
// can turn out to be good for something nobody made it for. Everything here is measured on the solid boxes of form.js.
import { boxes, kilos, add, sub, dot, cross, len } from './form.js';
import { MATTER } from './matter.js';

const NEAR = 0.014; // two pieces this close are fixed to each other
const G = 9.81;

// How far box b reaches along direction x, from its middle.
const reach = (b, x) =>
  b.h[0] * Math.abs(dot(b.a[0], x)) + b.h[1] * Math.abs(dot(b.a[1], x)) + b.h[2] * Math.abs(dot(b.a[2], x));
export function meet(p, q, e = NEAR) {
  const d = sub(q.c, p.c);
  if (len(d) > len(p.h) + len(q.h) + e) return false;
  const apart = x => {
    const l = len(x);
    return l > 1e-5 && Math.abs(dot(d, x)) / l > (reach(p, x) + reach(q, x)) / l + e;
  };
  for (const x of p.a) if (apart(x)) return false;
  for (const x of q.a) if (apart(x)) return false;
  for (const x of p.a) for (const y of q.a) if (apart(cross(x, y))) return false;
  return true;
}
// The nearest point of a box to v.
const into = (b, v) => {
  const d = sub(v, b.c);
  let o = b.c;
  for (let k = 0; k < 3; k++) o = add(o, b.a[k], Math.max(-b.h[k], Math.min(b.h[k], dot(d, b.a[k]))));
  return o;
};
const between = (p, q) => {
  let v = p.c;
  for (let i = 0; i < 10; i++) v = into(p, into(q, v));
  return v;
};
export const low = b => b.c[1] - reach(b, [0, 1, 0]),
  top = b => b.c[1] + reach(b, [0, 1, 0]);
const corners = b => {
  const L = [];
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      for (const k of [-1, 1])
        L.push(add(add(add(b.c, b.a[0], b.h[0] * i), b.a[1], b.h[1] * j), b.a[2], b.h[2] * k));
  return L;
};
function hull(P) {
  P = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    half = L => {
      const H = [];
      for (const p of L) {
        while (H.length > 1 && turn(H[H.length - 2], H[H.length - 1], p) <= 1e-9) H.pop();
        H.push(p);
      }
      H.pop();
      return H;
    };
  return P.length < 3 ? P : [...half(P), ...half([...P].reverse())];
}

export class Measured {
  // fixed: boxes of what stands there anyway (a wall, a tree, a bough), which a thing may be fastened to
  constructor(pieces, fixed = []) {
    this.pieces = pieces;
    this.fixed = fixed;
    this.L = pieces.flatMap((p, i) => boxes(p, i));
    this.kilos = kilos(this.L);
  }
  // Who touches whom, and how many steps it is from each piece to the ground. A piece that nothing holds up has none.
  get joins() {
    if (this._joins) return this._joins;
    const n = this.pieces.length,
      by = Array.from({ length: n }, () => []),
      of = Array.from({ length: n }, () => []);
    this.L.forEach(b => of[b.i].push(b));
    const touch = [];
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        let at = null;
        out: for (const p of of[i])
          for (const q of of[j])
            if (meet(p, q)) {
              at = between(p, q);
              break out;
            }
        if (at) {
          touch.push({ i, j, at });
          by[i].push({ to: j, at });
          by[j].push({ to: i, at });
        }
      }
    const deep = Array(n).fill(Infinity),
      feet = [],
      held = [];
    let row = [];
    for (let i = 0; i < n; i++) {
      const f = of[i].flatMap(b => (low(b) < 0.03 ? corners(b).filter(c => c[1] < 0.05) : []));
      if (f.length) feet.push(...f);
      const w = this.fixed.find(b => of[i].some(q => meet(q, b, 0.03)));
      if (w)
        held.push(
          between(
            of[i].find(q => meet(q, w, 0.03)),
            w,
          ),
        );
      if (f.length || w) {
        deep[i] = 0;
        row.push(i);
      }
    }
    while (row.length) {
      const next = [];
      for (const i of row)
        for (const { to } of by[i])
          if (deep[to] === Infinity) {
            deep[to] = deep[i] + 1;
            next.push(to);
          }
      row = next;
    }
    return (this._joins = { by, touch, deep, feet, held, of });
  }
  loose() {
    return this.joins.deep.flatMap((d, i) => (d === Infinity ? [i] : []));
  }
  // cargo: [{ at, kilos }]. Lets every weight run down through the pieces to the ground, and says how near each is to breaking (1: it breaks),
  // and how far the thing can be tipped before it goes over by itself, in degrees.
  bear(cargo = []) {
    const { by, deep, feet, held, of } = this.joins,
      n = this.pieces.length,
      load = Array.from({ length: n }, () => []),
      mid = of.map(L => {
        const k = kilos(L) || 1;
        return L.reduce((s, b) => add(s, b.c, (8 * b.h[0] * b.h[1] * b.h[2] * b.d) / k), [0, 0, 0]);
      });
    of.forEach((L, i) => load[i].push([mid[i], kilos(L)]));
    for (const q of cargo) {
      // it lies on whatever is highest beneath it
      let best = null,
        y = -1e9;
      for (const b of this.L) {
        if (top(b) > q.at[1] + 0.06) continue;
        const v = into(b, [q.at[0], top(b), q.at[2]]);
        if (Math.hypot(v[0] - q.at[0], v[2] - q.at[2]) > 0.09) continue;
        if (top(b) > y) {
          y = top(b);
          best = b;
        }
      }
      if (best) load[best.i].push([[q.at[0], y, q.at[2]], q.kilos]);
    }
    const order = [...Array(n).keys()].sort((a, b) => deep[b] - deep[a] || mid[b][1] - mid[a][1]);
    let worst = { use: 0, i: -1 };
    for (const i of order) {
      if (deep[i] === Infinity) continue;
      const L = of[i],
        b = L[0],
        k = [0, 1, 2].sort((p, q) => b.h[q] - b.h[p])[0],
        d = b.a[k],
        flat = Math.sqrt(Math.max(0, 1 - d[1] * d[1])),
        t = v => dot(sub(v, b.c), d) * flat,
        rest = by[i]
          .filter(
            c =>
              deep[c.to] < deep[i] ||
              (deep[c.to] === deep[i] && c.at[1] <= mid[i][1] + 0.01 && mid[c.to][1] < mid[i][1]),
          ) // prettier-ignore
          .map(c => ({ to: c.to, t: t(c.at), at: c.at }))
          .sort((p, q) => p.t - q.t),
        p = this.pieces[i];
      if (deep[i] === 0 || !rest.length) continue;
      // how much every span between two supports has to bear, and what hangs out past the last
      const spans = Array(rest.length + 1).fill(0);
      for (const [v, kg] of load[i]) {
        const s = t(v);
        let j = rest.findIndex(r => r.t >= s);
        if (j === 0 || j === -1) {
          const r = rest[j ? rest.length - 1 : 0];
          spans[j ? rest.length : 0] += kg * G * Math.abs(s - r.t);
          load[r.to].push([r.at, kg]);
        } else {
          const A = rest[j - 1],
            B = rest[j],
            w = B.t - A.t || 1e-6,
            u = (s - A.t) / w;
          spans[j] += kg * G * u * (1 - u) * w;
          load[A.to].push([A.at, kg * (1 - u)]);
          load[B.to].push([B.at, kg * u]);
        }
      }
      if (L.length > 2 || p.form === 'stone' || MATTER[p.of].soft) continue;
      const [e, f] = [0, 1, 2].filter(q => q !== k),
        up = Math.abs(b.a[e][1]) > Math.abs(b.a[f][1]) ? [e, f] : [f, e],
        round = p.form === 'pole',
        Z = round ? (Math.PI * p.r ** 3) / 4 : (2 * b.h[up[1]] * (2 * b.h[up[0]]) ** 2) / 6,
        far = by[i].map(c => t(c.at)),
        // a slanting piece fixed at both ends is only pressed or pulled along its length
        tied = Math.max(...far) - Math.min(...far) > Math.max(0.1, b.h[k] * flat),
        one = (rest.length === 1 || rest.at(-1).t - rest[0].t < 0.05) && !tied,
        // held in one place only, it is the lashing that has to keep it from turning, and that is not worth much
        knot = one && flat > 0.5 ? Math.max(...spans) / (round ? 18 + 900 * p.r : 60) : 0,
        use =
          tied && rest.length === 1 && Math.abs(d[1]) > 0.4
            ? 0
            : Math.max(knot, Math.max(...spans) / Z / (MATTER[p.of].pa * 1e6 * (1 - 0.6 * (p.worn ?? 0))));
      if (use > worst.use) worst = { use, i };
    }
    // an upright that is held in one place only, and isn't dug in, folds over sideways
    this.pieces.forEach((p, i) => {
      if (p.form !== 'pole' || worst.use > 1 || p.job === 'shaft' || p.job === 'stump') return;
      const l = len(sub(p.b, p.a)),
        lo = Math.min(p.a[1], p.b[1]),
        up = Math.abs(p.b[1] - p.a[1]);
      if (up / l < 0.8 || l < 0.5 || lo < -0.25) return;
      const Y = by[i].map(c => c.at[1]).concat(lo < 0.05 ? [0] : []);
      if (Math.max(...Y) - Math.min(...Y) < up * 0.22) worst = { use: 1.5, i, folds: true };
    });
    let kg = this.kilos,
      c = of.reduce((s, L, i) => add(s, mid[i], kilos(L)), [0, 0, 0]);
    for (const q of cargo) {
      c = add(c, q.at, q.kilos);
      kg += q.kilos;
    }
    c = c.map(v => v / (kg || 1));
    const dug = this.pieces.filter(p => p.a && Math.min(p.a[1], p.b[1]) < -0.25).length,
      H = hull(feet.map(f => [f[0], f[2]]));
    let tip = 90;
    if (!(dug > 1 || (dug && this.pieces.some(p => p.stout)) || held.some(h => h[1] > c[1] * 0.6))) {
      let d = H.length < 3 ? -1 : 1e9;
      for (let k = 0; k < H.length && H.length > 2; k++) {
        const a = H[k],
          b = H[(k + 1) % H.length],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        d = Math.min(d, ((b[0] - a[0]) * (c[2] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / l);
      }
      tip = (Math.atan2(d, Math.max(0.05, c[1])) * 180) / Math.PI;
    }
    return { worst, tip, mass: kg, middle: c, dug };
  }
  // Which places something as thick as 2 * grain can't get out of. shut: not even upwards. Gives the largest such place.
  //   { litres, lo, hi, floor, mouth }  (mouth: how high its edge is)
  hold(grain, { shut = false, tight = false, cell, high } = {}) {
    const key = [grain, shut, tight, cell, high].join();
    this._hold ??= new Map();
    if (this._hold.has(key)) return this._hold.get(key);
    const L = this.L.filter(b => (tight ? b.tight && !b.gap : b.gap <= grain * 2 || b.gap === 0)),
      out = this.#hold(L, grain, shut, cell, high, tight);
    this._hold.set(key, out);
    return out;
  }
  #hold(L, grain, shut, cell, high, tight) {
    if (!L.length) return null;
    const lo = [1e9, 0, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const b of L)
      for (let k = 0; k < 3; k++) {
        const e = [0, 0, 0];
        e[k] = 1;
        const r = reach(b, e);
        if (k !== 1) lo[k] = Math.min(lo[k], b.c[k] - r);
        hi[k] = Math.max(hi[k], b.c[k] + r);
      }
    if (high) hi[1] = Math.min(hi[1], high);
    const c = cell ?? Math.max(0.02, grain * 0.7, Math.max(hi[0] - lo[0], hi[1], hi[2] - lo[2]) / 52),
      r = Math.max(grain, 0.011, c * 0.55),
      n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / c) + (k === 1 ? 2 : 4)),
      o = [lo[0] - 1.5 * c, 0, lo[2] - 1.5 * c],
      N = n[0] * n[1] * n[2],
      id = (x, y, z) => x + n[0] * (z + n[2] * y),
      full = new Uint8Array(N);
    for (const b of L) {
      const R = [0, 1, 2].map(k => reach(b, [k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0]) + r),
        f = k => Math.max(0, Math.floor((b.c[k] - R[k] - o[k]) / c)),
        t = k => Math.min(n[k] - 1, Math.ceil((b.c[k] + R[k] - o[k]) / c));
      for (let y = f(1); y <= t(1); y++)
        for (let z = f(2); z <= t(2); z++)
          for (let x = f(0); x <= t(0); x++) {
            const i = id(x, y, z);
            if (full[i]) continue;
            const v = [o[0] + (x + 0.5) * c - b.c[0], (y + 0.5) * c - b.c[1], o[2] + (z + 0.5) * c - b.c[2]];
            let s = 0;
            for (let k = 0; k < 3; k++) {
              const q = Math.abs(dot(v, b.a[k])) - b.h[k];
              if (q > 0) s += q * q;
            }
            if (s < r * r) full[i] = 1;
          }
    }
    // Backwards from outside: whatever a thing could fall or roll out of. (1: solid, 2: it gets out)
    const row = [];
    const go = i => {
      if (!full[i]) {
        full[i] = 2;
        row.push(i);
      }
    };
    for (let y = 0; y < n[1]; y++)
      for (let z = 0; z < n[2]; z++)
        for (let x = 0; x < n[0]; x++)
          if (!x || !z || x === n[0] - 1 || z === n[2] - 1 || (shut && y === n[1] - 1) || (tight && !y))
            go(id(x, y, z));
    while (row.length) {
      const i = row.pop(),
        x = i % n[0],
        q = (i - x) / n[0],
        z = q % n[2],
        y = (q - z) / n[2];
      if (x) go(i - 1);
      if (x < n[0] - 1) go(i + 1);
      if (z) go(i - n[0]);
      if (z < n[2] - 1) go(i + n[0]);
      if (y < n[1] - 1) go(i + n[0] * n[2]);
      if (shut && y) go(i - n[0] * n[2]);
    }
    let best = null;
    for (let s = 0; s < N; s++) {
      if (full[s]) continue;
      const a = [1e9, 1e9, 1e9],
        b = [-1, -1, -1],
        sum = [0, 0, 0],
        st = [s];
      let m = 0;
      full[s] = 3;
      while (st.length) {
        const i = st.pop(),
          x = i % n[0],
          q = (i - x) / n[0],
          z = q % n[2],
          y = (q - z) / n[2];
        m++;
        [x, y, z].forEach((v, k) => ((a[k] = Math.min(a[k], v)), (b[k] = Math.max(b[k], v)), (sum[k] += v)));
        for (const [ok, j] of [
          [x, i - 1],
          [x < n[0] - 1, i + 1],
          [z, i - n[0]],
          [z < n[2] - 1, i + n[0]],
          [y, i - n[0] * n[2]],
          [y < n[1] - 1, i + n[0] * n[2]],
        ])
          // prettier-ignore
          if (ok && !full[j]) {
            full[j] = 3;
            st.push(j);
          }
      }
      if (best && m <= best.m) continue;
      // a ball's middle stays its own thickness away from the walls; what is held reaches right up to them
      const big = [0, 1, 2].reduce((p, k) => {
        const w = (b[k] - a[k] + 1) * c;
        return (p * (w + (k === 1 ? 1 : 2) * (r - c * 0.25))) / w;
      }, 1);
      best = {
        m,
        litres: m * c ** 3 * big * 1000,
        lo: a.map((v, k) => o[k] + v * c - r + c * 0.5),
        hi: b.map((v, k) => o[k] + (v + 1) * c + (k === 1 ? 0 : r - c * 0.5)),
        middle: sum.map((v, k) => o[k] + (v / m + 0.5) * c),
      };
    }
    if (!best) return null;
    best.floor = Math.max(0, best.lo[1]);
    best.mouth = best.hi[1];
    return best;
  }
  // Level places to put something down: [{ y, w, d, area, room, middle }], the largest first. bridge: gaps it doesn't mind.
  flats(bridge = 0.05) {
    if (this._flats) return this._flats;
    const c = 0.04,
      S = new Map(),
      E = this.L.filter(b => !b.soft || b.h[2] < 0.01);
    for (const b of E) {
      const k = b.a.findIndex(a => Math.abs(a[1]) > 0.975);
      if (k < 0 || (b.soft && b.d < 300)) continue;
      const [e, f] = [0, 1, 2].filter(q => q !== k),
        y = top(b),
        R = [reach(b, [1, 0, 0]), 0, reach(b, [0, 0, 1])];
      for (let x = Math.floor((b.c[0] - R[0] - bridge) / c); x <= (b.c[0] + R[0] + bridge) / c; x++)
        for (let z = Math.floor((b.c[2] - R[2] - bridge) / c); z <= (b.c[2] + R[2] + bridge) / c; z++) {
          const v = [x * c - b.c[0], 0, z * c - b.c[2]];
          if (
            Math.abs(dot(v, b.a[e])) > b.h[e] + bridge / 2 ||
            Math.abs(dot(v, b.a[f])) > b.h[f] + bridge / 2
          )
            continue;
          const q = x * 4001 + z,
            l = S.get(q) ?? S.set(q, []).get(q);
          if (!l.some(u => Math.abs(u - y) < 0.045)) l.push(y);
        }
    }
    const all = [],
      done = new Set();
    for (const [q, l] of S)
      for (const y of l) {
        if (done.has(q + ':' + y.toFixed(3))) continue;
        const st = [[q, y]],
          C = [];
        done.add(q + ':' + y.toFixed(3));
        while (st.length) {
          const [p, h] = st.pop();
          C.push([p, h]);
          for (const r of [p - 1, p + 1, p - 4001, p + 4001])
            for (const u of S.get(r) ?? [])
              if (Math.abs(u - h) < 0.03 && !done.has(r + ':' + u.toFixed(3))) {
                done.add(r + ':' + u.toFixed(3));
                st.push([r, u]);
              }
        }
        if (C.length < 30) continue;
        const X = C.map(([p]) => Math.round(p / 4001)),
          Z = C.map(([p], i) => p - X[i] * 4001),
          x0 = Math.min(...X),
          x1 = Math.max(...X),
          z0 = Math.min(...Z),
          z1 = Math.max(...Z), // prettier-ignore
          w = (x1 - x0 + 1) * c,
          d = (z1 - z0 + 1) * c,
          area = C.length * c * c,
          h = C.reduce((s, v) => s + v[1], 0) / C.length,
          middle = [((x0 + x1) / 2) * c, h, ((z0 + z1) / 2) * c];
        let room = 3;
        for (const b of this.L)
          if (low(b) > h + 0.03 && low(b) - h < room) {
            const v = into(b, middle);
            if (Math.hypot(v[0] - middle[0], v[2] - middle[2]) < 0.12) room = low(b) - h;
          }
        all.push({ y: h, w, d, area, full: area / (w * d), room, middle });
      }
    return (this._flats = all.sort((a, b) => b.area - a.area));
  }
  // Metres of bar or line that something `drop` long can hang from without touching anything, no lower than y.
  hang(drop, y = 0) {
    let m = 0;
    const at = [];
    this.pieces.forEach((p, i) => {
      // a wheel lying flat: all round its rim
      if (p.form === 'wheel' && Math.abs(p.axis[1]) > 0.9 && p.c[1] - drop - p.t >= y)
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          m += (p.R * Math.PI * 2) / 24;
          at.push([p.c[0] + Math.cos(a) * p.R * 0.93, p.c[1] - p.t / 2, p.c[2] + Math.sin(a) * p.R * 0.93]);
        }
      if (!p.a || !(p.form === 'cord' || (p.form === 'pole' && p.r < 0.05))) return;
      const l = len(sub(p.b, p.a)),
        n = Math.max(2, Math.round(l / 0.08));
      if (Math.abs(p.a[1] - p.b[1]) / l > 0.3) return;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n,
          v = add(p.a, sub(p.b, p.a), t),
          h = v[1] - (p.slack ?? 0) * (1 - Math.abs(2 * t - 1)) - p.r;
        if (h - drop < y) continue;
        if (this.L.some(b => b.i !== i && low(b) < h - 0.03 && top(b) > h - drop && Math.hypot(...[0, 2].map(q => into(b, [v[0], h - drop / 2, v[2]])[q] - v[q])) < 0.05)) continue; // prettier-ignore
        m += l / n;
        at.push([v[0], h, v[2]]);
      }
    });
    return { m, at };
  }
  // How much of a place is out of the rain. lo, hi: two corners of it; its upper side is what has to be covered.
  dry(lo, hi) {
    let n = 0,
      all = 0;
    const R = this.L.filter(b => !b.gap && (b.d !== MATTER.cloth.d || !b.soft));
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        const x = lo[0] + ((i + 0.5) / 6) * (hi[0] - lo[0]),
          z = lo[2] + ((j + 0.5) / 6) * (hi[2] - lo[2]);
        all++;
        // straight up from there: does any piece stand in the way
        if (R.some(b => top(b) > hi[1] - 0.05 && crosses(b, x, z, hi[1] - 0.05))) n++;
      }
    return n / all;
  }
}
// Whether the line straight up from (x, y, z) meets the box, a finger's breadth to spare.
function crosses(b, x, z, y) {
  let a = y,
    e = 1e9;
  for (let k = 0; k < 3; k++) {
    const q = b.a[k],
      s = (x - b.c[0]) * q[0] + (z - b.c[2]) * q[2] - b.c[1] * q[1],
      h = b.h[k] + 0.012;
    if (Math.abs(q[1]) < 1e-6) {
      if (Math.abs(s) > h) return false;
      continue;
    }
    const u = (-h - s) / q[1],
      v = (h - s) / q[1];
    a = Math.max(a, Math.min(u, v));
    e = Math.min(e, Math.max(u, v));
  }
  return e >= a;
}
