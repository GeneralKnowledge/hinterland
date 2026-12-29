// The sums of an outline: any simple shape drawn on the ground, as corners [x, z] going round once. Nothing here draws anything.
//   tidy(pts)        the same shape with its corners going round one way, without doubles and without corners that turn nothing
//   fault(pts)       why it can't be built on, in a word: 'few', 'crossed', 'narrow' (a corner too sharp), 'short' (a wall too short), or null
//   roof(pts, over)  the one roof that fits it, whatever its shape: every wall carries a slope, all of them equally steep, and where two slopes meet
//                    there is a hip, a valley or a ridge (a straight skeleton: the outline is shrunk evenly and what its walls sweep over is the roof)
//   gables(pts)      which walls would be the gables, if it is to have any: the ends of the long way through it
//   clip(pts, a, b)  what is left of it on one side of a line; inset(pts, d): the same shape, smaller all round
//   strips(pts, w)   it as boards lie on a floor: four-cornered pieces w wide, side by side
//   divide(pts, o)   inner walls that make several rooms of it, none of them before a door, a window or a hearth; parts(pts, inner): those rooms
//   past(pts, a, b)  the way from one place outside to another, round it and not through it
//   simple(stroke)   the few corners somebody meant who drew it with a finger
const { hypot, abs, min, max, sign, ceil, acos } = Math,
  sub = (a, b) => [a[0] - b[0], a[1] - b[1]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1],
  cross = (a, b) => a[0] * b[1] - a[1] * b[0],
  add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k],
  unit = a => {
    const l = hypot(...a) || 1;
    return [a[0] / l, a[1] / l];
  };

export const area = p => p.reduce((s, a, i) => s + cross(a, p[(i + 1) % p.length]), 0) / 2;
export const around = p => p.reduce((s, a, i) => s + hypot(...sub(p[(i + 1) % p.length], a)), 0);
export function middle(p) {
  const A = area(p);
  if (abs(A) < 1e-6) return [0, 1].map(k => p.reduce((s, a) => s + a[k], 0) / p.length);
  let x = 0,
    z = 0;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length],
      c = cross(a, b);
    x += (a[0] + b[0]) * c;
    z += (a[1] + b[1]) * c;
  });
  return [x / (6 * A), z / (6 * A)];
}
export function inside(p, x, z) {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (
      p[i][1] > z !== p[j][1] > z &&
      x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]
    )
      r = !r;
  return r;
}
// The wall nearest to a place: { i, d: how far off, t: metres along it from its first corner }
export function wallAt(p, x, z) {
  let best = { i: -1, d: 1e9, t: 0 };
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length],
      u = sub(b, a),
      L = hypot(...u) || 1,
      t = max(0, min(L, dot([x - a[0], z - a[1]], u) / L)),
      d = hypot(a[0] + (u[0] * t) / L - x, a[1] + (u[1] * t) / L - z);
    if (d < best.d) best = { i, d, t };
  });
  return best;
}
// What is left of it on the inner side of the line through a and b (left of it, as the inside lies left of a wall). For shapes without dents.
export function clip(p, a, b) {
  const s = p.map(q => cross(sub(b, a), sub(q, a))),
    out = [];
  p.forEach((q, i) => {
    const j = (i + 1) % p.length;
    if (s[i] >= 0) out.push(q);
    if (s[i] >= 0 !== s[j] >= 0) out.push(add(q, sub(p[j], q), s[i] / (s[i] - s[j])));
  });
  return out;
}
// The same shape with every wall moved in by d (out, below 0). For shapes without dents; [] when nothing is left.
export const inset = (p, d) =>
  p.reduce(
    (l, a, i) => {
      const b = p[(i + 1) % p.length],
        u = unit(sub(b, a)),
        n = [-u[1] * d, u[0] * d];
      return l.length ? (d >= 0 ? clip(l, add(a, n), add(b, n)) : l) : l;
    },
    d < 0 ? grown(p, -d) : p,
  );
// The same moved out by d, or in, below 0, for any shape, as long as no wall of it is shorter than that takes away.
export const grown = (p, d) =>
  p.map((a, i) => {
    const u = unit(sub(a, p.at(i - 1))),
      w = unit(sub(p[(i + 1) % p.length], a)),
      k = d / (1 + dot(u, w));
    return [a[0] + (u[1] + w[1]) * k, a[1] - (u[0] + w[0]) * k];
  });
// How far it is turned at corner i, in radians: 0 straight on, above 0 outwards, below 0 back into the shape.
const turn = (p, i) => {
  const n = p.length,
    a = unit(sub(p[i], p[(i + n - 1) % n])),
    b = unit(sub(p[(i + 1) % n], p[i]));
  return sign(cross(a, b)) * acos(max(-1, min(1, dot(a, b))));
};
export function tidy(pts, least = 0.05, flat = 0.06) {
  let p = pts.map(a => [a[0], a[1]]);
  for (let again = true; again && p.length > 3;) {
    again = false;
    for (let i = 0; i < p.length && p.length > 3; i++)
      if (hypot(...sub(p[(i + 1) % p.length], p[i])) < least || abs(turn(p, i)) < flat) {
        p.splice(i--, 1);
        again = true;
      }
  }
  if (area(p) < 0) p.reverse();
  return p;
}
const meet = (a, b, c, d) => {
  const f = (p, q, r) => cross(sub(q, p), sub(r, p));
  return f(a, b, c) * f(a, b, d) <= 0 && f(c, d, a) * f(c, d, b) <= 0;
};
export function crossed(p) {
  const n = p.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 2; j < n; j++)
      if ((j + 1) % n !== i && meet(p[i], p[i + 1], p[j], p[(j + 1) % n])) return true;
  return false;
}
export function fault(p, { side = 0.9, sharp = 0.6 } = {}) {
  if (p.length < 3) return 'few';
  if (crossed(p)) return 'crossed';
  for (let i = 0; i < p.length; i++) if (Math.PI - abs(turn(p, i)) < sharp) return 'narrow';
  for (let i = 0; i < p.length; i++) if (hypot(...sub(p[(i + 1) % p.length], p[i])) < side) return 'short';
  // a waist so thin that nobody gets through: a corner nearly touching a wall that isn't its own
  for (let i = 0; i < p.length; i++)
    for (let j = 0; j < p.length; j++) {
      const n = p.length;
      if (j === i || (j + 1) % n === i) continue;
      if (wallAt([p[j], p[(j + 1) % n]], ...p[i]).d < side * 0.8) return 'narrow';
    }
  return null;
}

// ------------------------------------------------------------------ the roof
// Two walls that move in side by side, each at its own speed s: which way their corner goes meanwhile.
function corner(e, f) {
  const k = cross(e.n, f.n);
  if (abs(k) < 1e-5) return dot(e.n, f.n) > 0 ? [e.n[0] * e.s, e.n[1] * e.s] : [0, 0]; // in one line; or face to face, and then it is over
  return [(e.s * f.n[1] - f.s * e.n[1]) / k, (e.n[0] * f.s - f.n[0] * e.s) / k];
}
// Where they meet at t. at: where, if they are in one line.
function crossing(e, f, t, at) {
  const k = cross(e.n, f.n),
    a = e.c + e.s * t,
    b = f.c + f.s * t;
  return abs(k) < 1e-5 ? at : [(a * f.n[1] - b * e.n[1]) / k, (e.n[0] * b - f.n[0] * a) / k];
}
// Gives { pieces: [{ i: which wall, q: [[x, z, t] * 4] }], peaks: [[x, z, t]], most }, t being how far that point is from the nearest walls, level.
// q begins with the lower edge. over: how far the roof stands out beyond the outline (t is below 0 there).
// still(i): true for a wall that carries no slope and goes straight up to the roof instead, as a gable; its pieces are upright, and say so (still).
// Two of them facing each other make a gabled roof, all but one a lean-to; never all. verge: how far the roof stands out over those.
export function roof(pts, over = 0, { still = () => false, verge = 0 } = {}) {
  const n = pts.length,
    E = pts.map((a, i) => {
      const u = unit(sub(pts[(i + 1) % n], a)),
        w = [-u[1], u[0]],
        up = still(i);
      return { i, u, n: w, c: dot(w, a) - (up ? verge : 0), s: up ? 0 : 1 };
    }),
    pieces = [],
    peaks = [];
  // a node is a corner on its way in: it was at p at the time t and goes along v; e is the wall that follows it, s when that wall's piece began
  const node = (p, t, before, e) => ({ p, t, e, before, v: corner(before, e), s: t }),
    at = (a, t) => add(a.p, a.v, t - a.t),
    close = (a, b, t) => {
      if (t - a.s < 1e-6) return;
      const q = [at(a, a.s), at(b, a.s), at(b, t), at(a, t)],
        w = [a.s, a.s, t, t];
      if (max(hypot(...sub(q[1], q[0])), hypot(...sub(q[2], q[3]))) < 1e-3) return;
      pieces.push({ i: a.e.i, still: !a.e.s, q: q.map((p, k) => [...p, w[k]]) });
    };
  let loops = [
      pts.map((p, i) => {
        const a = E[(i + n - 1) % n],
          b = E[i],
          v = corner(a, b);
        return { p: crossing(a, b, -over, add(p, v, -over)), t: -over, e: b, before: a, v, s: -over };
      }),
    ],
    now = -over;
  for (let guard = 0; loops.length && guard < 400; guard++) {
    // what happens next: a wall shrinks to nothing, or a corner that points inwards runs into a wall
    let next = null;
    for (const l of loops)
      l.forEach((a, i) => {
        const b = l[(i + 1) % l.length],
          d = sub(at(b, now), at(a, now)),
          len = dot(d, a.e.u),
          rate = dot(sub(b.v, a.v), a.e.u);
        if (len < 1e-7 || rate < -1e-9) {
          const t = now + max(0, len < 1e-7 ? 0 : -len / rate);
          if (!next || t < next.t - 1e-9) next = { t, l, i };
        }
      });
    for (const l of loops)
      if (l.length > 3)
        l.forEach((r, i) => {
          if (cross(r.before.u, r.e.u) > -1e-6) return;
          l.forEach((a, j) => {
            const b = l[(j + 1) % l.length];
            if (a === r || b === r) return;
            const e = a.e,
              gap = dot(e.n, at(r, now)) - e.c - e.s * now,
              rate = dot(e.n, r.v) - e.s;
            if (rate > -1e-9 || gap < -1e-6) return;
            const t = now + max(0, -gap / rate);
            if (next && t >= next.t - 1e-9) return;
            const p = at(r, t),
              x = dot(sub(p, at(a, t)), e.u),
              y = dot(sub(at(b, t), p), e.u);
            if (x > -1e-6 && y > -1e-6) next = { t, l, i, j };
          });
        });
    if (!next) break;
    const { t, l, i, j } = next;
    now = t;
    loops = loops.filter(q => q !== l);
    const m = l.length,
      at_ = k => l[((k % m) + m) % m],
      done = q => {
        // nothing left of it but a line or a point
        if (q.length > 2 && area(q.map(a => at(a, now))) > 1e-5) return loops.push(q);
        q.forEach((a, k) => {
          close(a, q[(k + 1) % q.length], now);
          peaks.push([...at(a, now), now]);
        });
      };
    if (j === undefined) {
      const a = at_(i),
        b = at_(i + 1),
        p = at(a, now);
      close(at_(i - 1), a, now);
      close(a, b, now);
      close(b, at_(i + 2), now);
      peaks.push([...p, now]);
      at_(i - 1).s = now;
      done(l.map(q => (q === a ? node(p, now, a.before, b.e) : q)).filter(q => q !== b));
    } else {
      const r = at_(i),
        a = at_(j),
        p = at(r, now);
      close(at_(i - 1), r, now);
      close(r, at_(i + 1), now);
      close(a, at_(j + 1), now);
      peaks.push([...p, now]);
      at_(i - 1).s = a.s = now;
      const one = [node(p, now, r.before, a.e)],
        two = [node(p, now, a.e, r.e)];
      for (let k = j + 1; at_(k) !== r; k++) one.push(at_(k));
      for (let k = i + 1; ; k++) {
        two.push(at_(k));
        if (at_(k) === a) break;
      }
      done(one);
      done(two);
    }
  }
  return { pieces, peaks, most: peaks.reduce((a, p) => max(a, p[2]), 0) };
}

export function gables(pts) {
  const n = pts.length,
    U = pts.map((a, i) => sub(pts[(i + 1) % n], a)),
    // the way most of the walls run
    long = U.map(u => unit(u))
      .map(u => ({ u, w: U.reduce((s, v) => s + abs(dot(u, v)), 0) }))
      .sort((a, b) => b.w - a.w)[0].u;
  return U.map((u, i) => i).filter(
    i =>
      abs(dot(unit(U[i]), long)) < 0.45 &&
      hypot(...U[i]) > 1.4 &&
      turn(pts, i) > 0.3 &&
      turn(pts, (i + 1) % n) > 0.3 &&
      abs(dot(unit(U[(i + n - 1) % n]), long)) > 0.6 &&
      abs(dot(unit(U[(i + 1) % n]), long)) > 0.6,
  );
}

// ------------------------------------------------------------------ the floor
// Boards along the longest wall. Each: [[x, z] * 4], its two long sides being 0-1 and 3-2.
export function strips(pts, w = 0.4) {
  const n = pts.length;
  let u = [1, 0],
    L = 0;
  pts.forEach((a, i) => {
    const d = sub(pts[(i + 1) % n], a);
    if (hypot(...d) > L) {
      L = hypot(...d);
      u = unit(d);
    }
  });
  const v = [-u[1], u[0]],
    q = pts.map(p => [dot(p, u), dot(p, v)]),
    ys = q.map(p => p[1]),
    lo = min(...ys),
    hi = max(...ys),
    out = [],
    // where a board ends at an angle it is cut at that angle, so the rows are also cut where a corner is
    cuts = [
      ...new Set(
        [...Array.from({ length: ceil((hi - lo) / w) }, (_, i) => lo + i * w), ...ys].map(y => +y.toFixed(3)),
      ),
    ].sort((a, b) => a - b);
  cuts.push(hi);
  for (let k = 0; k + 1 < cuts.length; k++) {
    const y0 = cuts[k],
      y1 = cuts[k + 1],
      m = (y0 + y1) / 2;
    if (y1 - y0 < 0.004) continue;
    const xs = [];
    q.forEach((a, i) => {
      const b = q[(i + 1) % n];
      if (a[1] > m === b[1] > m) return;
      const f = y => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
      xs.push([f(m), f(y0), f(y1)]);
    });
    xs.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const p = (x, y) => [u[0] * x + v[0] * y, u[1] * x + v[1] * y];
      out.push([p(xs[i][1], y0), p(xs[i + 1][1], y0), p(xs[i + 1][2], y1), p(xs[i][2], y1)]);
    }
  }
  return out;
}

// ------------------------------------------------------------------ drawn with a finger
export function simple(stroke, { off = 0.5, side = 1.1, most = 12 } = {}) {
  if (stroke.length < 3) return [];
  let a = 0,
    b = 0,
    d = -1;
  // the two places furthest from each other are corners for certain
  for (let i = 0; i < stroke.length; i++)
    for (let j = i + 1; j < stroke.length; j++) {
      const e = hypot(...sub(stroke[i], stroke[j]));
      if (e > d) [a, b, d] = [i, j, e];
    }
  const cut = (l, e) => {
    let k = 0,
      f = e;
    for (let i = 1; i < l.length - 1; i++) {
      const g = wallAt([l[0], l.at(-1)], ...l[i]).d;
      if (g > f) [k, f] = [i, g];
    }
    return k ? [...cut(l.slice(0, k + 1), e).slice(0, -1), ...cut(l.slice(k), e)] : [l[0], l.at(-1)];
  };
  const one = stroke.slice(a, b + 1),
    two = [...stroke.slice(b), ...stroke.slice(0, a + 1)];
  for (let e = off; ; e *= 1.25) {
    const p = tidy([...cut(one, e).slice(0, -1), ...cut(two, e).slice(0, -1)], side, 0.3);
    if (p.length <= most || e > 20) return p;
  }
}

// How far a place is from the piece between a and b.
const off = (a, b, p) => {
  const u = sub(b, a),
    t = max(0, min(1, dot(sub(p, a), u) / (dot(u, u) || 1)));
  return hypot(...sub(p, add(a, u, t)));
};
// Where a line from p along d, from inside wall i, meets the next wall: { j, q }.
function across(pts, i, p, d) {
  let best = null;
  pts.forEach((a, j) => {
    if (j === i) return;
    const u = sub(pts[(j + 1) % pts.length], a),
      k = cross(d, u);
    if (abs(k) < 1e-6) return;
    const r = sub(a, p),
      t = cross(r, u) / k,
      s = cross(r, d) / k;
    if (t > 0.05 && s > -1e-6 && s < 1 + 1e-6 && (!best || t < best.t)) best = { j, t, q: add(p, d, t), s };
  });
  return best;
}
const cut = (pts, { i, j, a, b }) => {
  const go = (from, to) => {
    const l = [];
    for (let k = (from + 1) % pts.length; ; k = (k + 1) % pts.length) {
      l.push(pts[k]);
      if (k === to) return l;
    }
  };
  // without corners that are none
  return [
    [a, ...go(i, j), b],
    [b, ...go(j, i), a],
  ].map(l => {
    const two = l.filter((p, k) => hypot(...sub(p, l.at(k - 1))) > 0.02);
    return two.filter((p, k) => abs(cross(unit(sub(p, two.at(k - 1))), unit(sub(two[(k + 1) % two.length], p)))) > 0.01); // prettier-ignore
  });
};
const mm = p => p.map(v => +v.toFixed(3));
// Whether some corner of it is too narrow to turn round in.
const cramped = p =>
  p.some((c, i) =>
    p.some((a, j) => j !== i && (j + 1) % p.length !== i && off(a, p[(j + 1) % p.length], c) < 1.25),
  );
// luck(n): 0 to 1, the same for the same n. keep: [[x, z, how far a wall stays off] ...]. most: rooms; small: square metres a room has at least.
// Gives [{ of: which part it cuts, i, j: from which wall of that part to which, a, b: its ends, t: the middle of its doorway along it }]
export function divide(pts, { luck = () => 0.5, keep = [], most = 4, small = 7.5, wide = 1.04 } = {}) {
  const inner = [],
    rooms = [pts],
    whole = new Set(), // those that can't be cut again
    held = [...keep];
  while (rooms.length < most) {
    const R = rooms.filter(r => !whole.has(r)).sort((p, q) => area(q) - area(p))[0],
      of = rooms.indexOf(R),
      A = R ? area(R) : 0,
      n = inner.length * 100;
    if (A < small * 2.4) break;
    let best = null;
    const see = (i, a, d, luck) => {
      const hit = across(R, i, a, d);
      if (!hit || hit.t < 1.9 || held.some(([x, z, r]) => off(a, hit.q, [x, z]) < r)) return;
      const w = { of, i, j: hit.j, a: mm(a), b: mm(hit.q) },
        two = cut(R, w),
        less = min(...two.map(area));
      if (less < small || two.some(cramped)) return;
      // a short wall is the least work, and no two rooms need to be alike
      const v = hit.t / 6 + 0.8 * luck - (less / A) * 0.7;
      if (!best || v < best.v) best = { w, v, L: hit.t };
    };
    R.forEach((p, i) => {
      const c = R[(i + 1) % R.length],
        u = unit(sub(c, p)),
        L = hypot(...sub(c, p)),
        l = unit(sub(p, R.at(i - 1)));
      if (cross(l, u) < -0.3) see(i, p, l, luck(n + 90 + i) * 0.6); // on from the corner where a wing begins
      if (L < 3.2) return;
      for (let k = 0; k < 7; k++)
        see(i, add(p, u, L * (0.2 + 0.1 * k) + 0.3 * (luck(n + 7 * i + k) - 0.5)), [-u[1], u[0]], luck(n + 50 + 7 * i + k)); // prettier-ignore
    });
    if (!best) {
      whole.add(R);
      continue;
    }
    const { w, L } = best;
    w.t = +max(wide / 2 + 0.25, min(L - wide / 2 - 0.25, L * (0.2 + 0.6 * luck(n + 99)))).toFixed(3);
    const d = add(w.a, unit(sub(w.b, w.a)), w.t);
    held.push([...d, wide / 2 + 0.45]);
    inner.push(w);
    rooms.splice(of, 1, ...cut(R, w));
  }
  return inner;
}
export function parts(pts, inner = []) {
  const rooms = [pts];
  for (const w of inner) rooms.splice(w.of, 1, ...cut(rooms[w.of], w));
  return rooms;
}
export function past(p, a, b, by = 1.2) {
  const n = p.length,
    hits = p.some((c, i) => {
      const d = p[(i + 1) % n];
      return cross(sub(b, a), sub(c, a)) * cross(sub(b, a), sub(d, a)) < 0 && cross(sub(d, c), sub(a, c)) * cross(sub(d, c), sub(b, c)) < 0; // prettier-ignore
    });
  if (!hits) return [a, b];
  const ring = inset(p, -by),
    i = wallAt(p, ...a).i,
    j = wallAt(p, ...b).i,
    there = [],
    back = [];
  for (let k = i; k !== j; k = (k + 1) % n) there.push(ring[(k + 1) % n]);
  for (let k = i; k !== j; k = (k + n - 1) % n) back.push(ring[k]);
  const long = l => l.reduce((s, q, k) => s + (k ? hypot(...sub(q, l[k - 1])) : 0), 0),
    [u, v] = [there, back].map(l => [a, ...l, b]);
  return long(u) < long(v) ? u : v;
}
