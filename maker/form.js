// The pieces a thing is built of, and the solid boxes each comes down to. The judge (judge.js) sees only those boxes: not what a piece was
// meant for, not what the thing is called. Metres; y is up, the ground is y = 0, -z is the front.
// A piece: { form, of, job, ...where it is }. job is its part in the thing (leg, floor, wall, roof, brace, handle ...), for telling and for repairs.
//   pole   a, b, r            cord   a, b, r, slack (it hangs through by so much)
//   board  a, b, w, t, n      n: the way its broad side faces. panel: the same, a ready-made one out of several boards; gap: how wide its gaps are
//   stone  c, s: [w, h, d], yaw
//   sheet  p: four corners going round, sag, gap
//   drum   a, b, r, R, t: hollow, closed at a, open at b. half: it is cut along its length and lies open to `up`. gap: woven
//   wheel  c, axis, R, t
import { MATTER } from './matter.js';

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len = a => Math.hypot(a[0], a[1], a[2]),
  unit = a => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// Two directions square to d; the first is `hint` made square, if there is one.
export function square(d, hint) {
  let n = hint ?? (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
  n = add(n, d, -dot(n, d));
  if (len(n) < 1e-4) n = cross(d, Math.abs(d[0]) > 0.7 ? [0, 0, 1] : [1, 0, 0]);
  n = unit(n);
  return [n, cross(d, n)];
}
const box = (c, ax, h, o) => ({ c, a: ax, h, ...o }),
  bar = (a, b, w, t, n, o) => {
    const d = unit(sub(b, a)),
      [N, side] = square(d, n);
    return box(mix(a, b, 0.5), [d, side, N], [len(sub(b, a)) / 2, w / 2, t / 2], o);
  };
export const SIDES = 10;
export function boxes(p, i = 0) {
  const m = MATTER[p.of],
    o = { i, d: m.d, gap: p.gap ?? 0, tight: !!(p.tight ?? m.tight), soft: !!m.soft };
  if (p.form === 'pole') return [bar(p.a, p.b, p.r * 1.8, p.r * 1.8, null, o)];
  if (p.form === 'cord') {
    if (!p.slack) return [bar(p.a, p.b, p.r * 2, p.r * 2, null, o)];
    const m = add(mix(p.a, p.b, 0.5), [0, -p.slack, 0]);
    return [bar(p.a, m, p.r * 2, p.r * 2, null, o), bar(m, p.b, p.r * 2, p.r * 2, null, o)];
  }
  if (p.form === 'board' || p.form === 'panel') {
    // a panel is mostly air if its gaps are wide
    const air = p.form === 'panel' && p.gap ? 0.55 : 1;
    return [bar(p.a, p.b, p.w, p.t, p.n, { ...o, d: o.d * air })];
  }
  if (p.form === 'stone') {
    const c = Math.cos(p.yaw ?? 0),
      s = Math.sin(p.yaw ?? 0);
    return [box(p.c, [[c, 0, -s], [0, 1, 0], [s, 0, c]], p.s.map(v => v / 2), o)]; // prettier-ignore
  }
  if (p.form === 'sheet') {
    const n = 4,
      L = [],
      t = p.t ?? 0.006;
    for (let u = 0; u < n; u++)
      for (let v = 0; v < n; v++) {
        const q = [[u, v], [u + 1, v], [u + 1, v + 1], [u, v + 1]].map(([i, j]) => on(p, i / n, j / n)), // prettier-ignore
          c = q.reduce((s, k) => add(s, k, 0.25), [0, 0, 0]),
          U = sub(mix(q[1], q[2], 0.5), mix(q[0], q[3], 0.5)),
          V = sub(mix(q[3], q[2], 0.5), mix(q[0], q[1], 0.5)),
          d = unit(U),
          N = unit(cross(U, V));
        L.push(box(c, [d, cross(N, d), N], [len(U) / 2 + 0.004, len(V) / 2 + 0.004, t / 2], o));
      }
    return L;
  }
  if (p.form === 'drum' || p.form === 'half') {
    const d = unit(sub(p.b, p.a)),
      half = p.form === 'half',
      [N, side] = square(d, half ? (p.up ?? [0, 1, 0]) : null),
      L = [],
      n = half ? 6 : SIDES,
      span = half ? Math.PI : Math.PI * 2,
      R = p.R ?? p.r;
    for (let k = 0; k < n; k++) {
      const a = (half ? Math.PI / 2 : 0) + ((k + 0.5) / n) * span,
        w = add([N[0] * Math.cos(a), N[1] * Math.cos(a), N[2] * Math.cos(a)], side, Math.sin(a)),
        wide = 2 * Math.max(p.r, R) * Math.tan(span / n / 2) * 1.02;
      L.push(bar(add(p.a, w, p.r - p.t / 2), add(p.b, w, R - p.t / 2), wide, p.t, w, o));
    }
    const end = (at, e, r) => {
      const s = p.t * 0.9;
      if (half)
        L.push(box(add(add(at, d, e * s * 0.5), N, -r * 0.45), [d, side, N], [s / 2, r * 0.8, r * 0.45], o));
      else L.push(box(add(at, d, e * s * 0.5), [d, side, N], [s / 2, r * 0.9, r * 0.9], o));
    };
    if (!p.open) end(p.a, 1, p.r);
    if (half && !p.open) end(p.b, -1, R);
    if (p.shut) end(p.b, -1, R);
    return L;
  }
  if (p.form === 'wheel') {
    const x = unit(p.axis ?? [1, 0, 0]),
      [N, side] = square(x),
      L = [],
      at = (a, r) => add(add(p.c, N, Math.cos(a) * r), side, Math.sin(a) * r);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2,
        b = ((k + 1) / 12) * Math.PI * 2;
      L.push(bar(at(a, p.R * 0.93), at(b, p.R * 0.93), p.t, p.R * 0.14, add(at((a + b) / 2, 1), p.c, -1), o));
    }
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI + 0.3;
      L.push(bar(at(a, p.R * 0.9), at(a + Math.PI, p.R * 0.9), 0.04, 0.04, null, o));
    }
    return L;
  }
  throw new Error('no such form: ' + p.form);
}
// A point of a sheet: u along its first side, v across.
export function on(p, u, v) {
  const q = mix(mix(p.p[0], p.p[1], u), mix(p.p[3], p.p[2], u), v);
  return add(q, [0, -(p.sag ?? 0) * 16 * u * (1 - u) * v * (1 - v), 0]);
}
export const long = p =>
  p.a ? len(sub(p.b, p.a)) : p.p ? len(sub(p.p[1], p.p[0])) : p.s ? Math.max(...p.s) : p.R * 2;
export const kilos = L => L.reduce((s, b) => s + 8 * b.h[0] * b.h[1] * b.h[2] * b.d, 0);
// The whole thing turned: f is given a point and says where it goes, and turns directions too.
export function turned(p, f) {
  const at = f,
    way = v => sub(f(v), f([0, 0, 0])),
    q = { ...p };
  for (const k of ['a', 'b', 'c']) if (p[k]) q[k] = at(p[k]);
  for (const k of ['n', 'axis', 'up']) if (p[k]) q[k] = way(p[k]);
  if (p.p) q.p = p.p.map(at);
  if (p.form === 'stone') {
    // a stone is a box along its own directions, and stays one when it is stood on end by a quarter turn
    const c = Math.cos(p.yaw ?? 0),
      s = Math.sin(p.yaw ?? 0),
      A = [way([c, 0, -s]), way([0, 1, 0]), way([s, 0, c])],
      up = A.findIndex(v => Math.abs(v[1]) > 0.7),
      flat = [0, 1, 2].filter(i => i !== up);
    q.s = [p.s[flat[0]], p.s[up], p.s[flat[1]]];
    q.yaw = Math.atan2(-A[flat[0]][2], A[flat[0]][0]);
  }
  return q;
}
