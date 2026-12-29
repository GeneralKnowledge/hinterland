// Great buildings, made from parts that grow in layers: a cathedral, a castle, and whatever one becomes when somebody else moves in. They are never
// pulled down whole, because stone is dear. Every part (nave, aisles, choir, a tower) remembers the year, who paid for it and in which manner it
// was built; a later owner changes what they need and leaves the rest. So what one sees is the record, and the record is plain data:
//   { seed, name, use, parts: { nave: { year, by, manner, ... }, ... }, acts: [{ year, what, by, part }] }
// This file draws a record. How one comes about over the years is in great-past.js. Made of the pieces at the top of this file, all in the Mason's
// blocks: a wall with openings in it, an arch, a pier, a vault, a buttress, a roof, a tower.
// The building lies along z, from its great door at z = 0 to the round end; x is across, 0 the middle, and y = 0 its floor.
import { hash } from './random.js';
import { WOOD, GLOW, IRON, OLD, STONE, BURNT, EARTH, DAUB } from './stuff.js';
import { put, stick, rag } from './goods.js';
import { sign } from './graves.js';
import { person } from './statues.js';

const { sin, cos, acos, sqrt, abs, min, max, round, floor, PI } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  dark = { mat: BURNT, ...no, seed: 0.3 },
  cap = (v, a = 0, b = 1) => min(b, max(a, v)),
  lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------ manners: how a people builds, and how far it has got with it
// clan: a number of its own, 0..1; skill: 0 the first who dared to build in stone, 1 those who have seen it done for three hundred years.
// The clan decides the stone, the trim, what stands on the corners; its skill how thin the walls are and how much of them is window.
const QUARRIES = [
  { stone: { mat: OLD, course: 0.42, glyph: -1 }, trim: { mat: OLD, glyph: -4 } }, // warm, small and square
  { stone: { mat: OLD, course: 0.62, glyph: -5 }, trim: { mat: OLD, glyph: -1 } }, // grey, in large blocks
  { stone: { mat: OLD, course: 0.17, glyph: -3 }, trim: { mat: OLD, glyph: -4 } }, // brick, with pale stone where it matters
  { stone: { mat: OLD, course: 0.36, glyph: -4 }, trim: { mat: OLD, glyph: -5 } }, // pale, trimmed with grey
];
export const quarry = clan => floor(hash(floor(clan * 9973), 2, 1901) * QUARRIES.length); // whose stone it is
export function manner(clan, skill) {
  const h = i => hash(floor(clan * 9973), i, 1901),
    rounds = h(1) < 0.3, // some keep to round arches for ever
    q = QUARRIES[quarry(clan)];
  return {
    clan,
    skill,
    point: rounds ? 0 : skill < 0.25 ? 0 : lerp(0.35, 1.15, h(3)) * cap((skill - 0.1) / 0.5),
    thick: lerp(1.35, 0.85, skill),
    glass: lerp(0.26, 0.62, skill), // how much of a bay is window
    lights: skill < 0.3 ? 1 : skill < 0.65 ? 2 : 3,
    band: h(4) < 0.35, // arches of two colours
    corner: ['ball', 'pin', 'cap'][floor(h(5) * 3)],
    petals: 6 + 2 * floor(h(6) * 4),
    pier: skill < 0.35 ? 'round' : h(7) < 0.5 ? 'bundle' : 'round',
    fly: !rounds && skill > 0.5,
    vault: skill > 0.3,
    steep: lerp(0.75, 1.25, h(8)) * (rounds ? 0.85 : 1),
    ...q,
  };
}

// ------------------------------------------------------------------ pieces
// A piece of wall along x from x0 to x1, z 0 its middle, t thick, with holes in it. top may be a number, or a function of x for a gable.
// holes: from hole() or eye(). Everything above `high` is not there (yet, or any more).
export function wall(f, { x0, x1, y0, y1, t, st, holes = [], high = 1e9, cuts = [], ragged = 0, k = 0 }) {
  const top = typeof y1 === 'function' ? y1 : () => y1,
    H = x => max(y0, min(top(x), high + (ragged ? ragged * (hash(round(x * 3), k, 1902) - 0.7) : 0))),
    o = { ...st, lay: true, ...no },
    piece = (a, b, la, lb, ha, hb) => {
      if (b - a < 1e-3 || (ha - la < 0.02 && hb - lb < 0.02)) return;
      ha = max(ha, la);
      hb = max(hb, lb);
      f.hex([[a, la, -t / 2], [b, lb, -t / 2], [b, lb, t / 2], [a, la, t / 2], [a, ha, -t / 2], [b, hb, -t / 2], [b, hb, t / 2], [a, ha, t / 2]], o); // prettier-ignore
    },
    plain = (a, b) => {
      const l = [a, ...cuts.filter(x => x > a + 0.01 && x < b - 0.01), b];
      if (ragged && high < 1e8) for (let x = a + 0.7; x < b - 0.4; x += 0.8) l.push(x);
      l.sort((p, q) => p - q);
      for (let i = 1; i < l.length; i++) piece(l[i - 1], l[i], y0, y0, H(l[i - 1]), H(l[i]));
    };
  let at = x0;
  for (const q of [...holes].sort((a, b) => a.xs[0] - b.xs[0])) {
    plain(at, q.xs[0]);
    for (let i = 1; i < q.xs.length; i++) {
      const [a, b] = [q.xs[i - 1], q.xs[i]];
      if (q.lo[i] > y0 || q.lo[i - 1] > y0) piece(a, b, y0, y0, min(q.lo[i - 1], H(a)), min(q.lo[i], H(b)));
      piece(a, b, q.hi[i - 1], q.hi[i], H(a), H(b));
    }
    at = q.xs.at(-1);
  }
  plain(at, x1);
}
// The line of an arch from its left foot over the top to its right: [x, y] from the middle of the foot. w: how wide; p: 0 round, 1 pointed.
export function curve(w, p, n = 4) {
  const R = (w / 2) * (1 + p),
    k = R - w / 2,
    a = acos(k / R),
    l = [];
  for (let i = 0; i <= n; i++) l.push([R * cos((a * i) / n) - k, R * sin((a * i) / n)]);
  return [...l.map(([x, y]) => [-x, y]), ...l.slice(0, -1).reverse()];
}
export const rise = (w, p) => sqrt(((w / 2) * (1 + p)) ** 2 - ((w / 2) * p) ** 2);
// A window or a doorway: c its middle, w wide, from y a to where the arch springs, s.
export function hole(c, w, a, s, p, n = 4) {
  const l = curve(w, p, n);
  return { c, w, a, s, p, n, xs: l.map(q => c + q[0]), lo: l.map(() => a), hi: l.map(q => s + q[1]) };
}
// A round one.
export function eye(c, y, r, n = 6) {
  const l = Array.from({ length: 2 * n + 1 }, (_, i) => -cos((PI * i) / (2 * n)) * r),
    v = x => sqrt(max(0, r * r - x * x));
  return { c, y, r, eye: true, xs: l.map(x => c + x), lo: l.map(x => y - v(x)), hi: l.map(x => y + v(x)) };
}
// Cut stones round an arch, d deep outwards, from z0 to z1. alt: every other one of that.
export function stones(f, c, s, w, p, { d = 0.32, z0, z1, st, alt, n = 5, feet = 0 }) {
  const a = curve(w, p, n),
    b = curve(w + 2 * d, (p * w) / (w + 2 * d), n); // the same middles, a longer reach
  for (let i = 1; i < a.length; i++) {
    const [p0, p1, q0, q1] = [a[i - 1], a[i], b[i - 1], b[i]];
    f.hex([[c + p0[0], s + p0[1], z0], [c + p1[0], s + p1[1], z0], [c + p1[0], s + p1[1], z1], [c + p0[0], s + p0[1], z1], [c + q0[0], s + q0[1], z0], [c + q1[0], s + q1[1], z0], [c + q1[0], s + q1[1], z1], [c + q0[0], s + q0[1], z1]], { ...(alt && i % 2 ? alt : st), course: 0, ...no, seed: hash(i, round(c * 9 + s * 5), 1903) }); // prettier-ignore
  }
  if (feet)
    for (const e of [-1, 1]) f.box(min(c + (e * w) / 2, c + e * (w / 2 + d)), max(c + (e * w) / 2, c + e * (w / 2 + d)), s - feet, s, z0, z1, { ...st, course: 0.45, ...no, seed: 0.3 }); // prettier-ignore
}
// A surface of nu by nv squares; at(u, v) with both 0..1 gives [x, y, z], out(p) which way it looks. uv: metres on it, or left out for a smooth one.
export function sheet(b, nu, nv, at, out, { mat = OLD, course = 0, glyph = 0, seed = 0.4, uv, smooth } = {}) {
  const P = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(at(i / nu, j / nv));
  const g = (i, j) => P[j * (nu + 1) + i];
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const Q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], // prettier-ignore
        [a, c, d, e] = Q.map(q => g(...q)),
        u = d.map((v, m) => v - a[m]),
        v = e.map((x, m) => x - c[m]),
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        l = Math.hypot(...n);
      if (l < 1e-7) continue;
      const mid = [0, 1, 2].map(m => (a[m] + c[m] + d[m] + e[m]) / 4),
        to = out(mid),
        s = n[0] * to[0] + n[1] * to[1] + n[2] * to[2] < 0 ? -1 : 1,
        even = i < nu / 2 === j < nv / 2, // cut across so that a crease in a vault stays one
        T = even ? [0, 1, 2, 0, 2, 3] : [0, 1, 3, 1, 2, 3];
      if (s < 0) for (let q = 0; q < 6; q += 3) [T[q + 1], T[q + 2]] = [T[q + 2], T[q + 1]];
      for (const q of T) {
        const p = g(...Q[q]),
          m = smooth ? smooth(p) : n.map(x => (x / l) * s),
          t = uv ? uv(Q[q][0] / nu, Q[q][1] / nv, p) : [p[0], p[2]];
        b.p.push(...p);
        b.n.push(...m);
        b.f.push(t[0], t[1], 90, 90);
        b.m.push(mat, course, seed, glyph);
      }
    }
}
// What a lathe makes: line [[r, y], ...] from below, round (x, z). n: how many sides; flat: they show. from, to: only part of the round, in radians.
export function lathe(b, x, z, line, { n = 10, flat = false, from = 0, to = 2 * PI, ...o } = {}) {
  const at = t => {
      const i = min(line.length - 2, floor(t * (line.length - 1) + 1e-9)),
        k = t * (line.length - 1) - i;
      return [lerp(line[i][0], line[i + 1][0], k), lerp(line[i][1], line[i + 1][1], k)];
    },
    R = max(...line.map(q => q[0]));
  sheet(b, n, line.length - 1, (u, v) => {
      const a = from + (to - from) * u, [r, y] = at(v); // prettier-ignore
      return [x + cos(a) * r, y, z + sin(a) * r];
    }, p => [p[0] - x, 0.3, p[2] - z], { ...o, smooth: flat ? null : p => { const l = Math.hypot(p[0] - x, p[2] - z) || 1; return [(p[0] - x) / l, 0, (p[2] - z) / l]; }, uv: (u, v) => [from + (to - from) * u * R, at(v)[1]] }); // prettier-ignore
}
// Two bodies in one: what is seen from outside and what only from inside. Both are Masons in the same frame.
const both = (l, f) => l.forEach(f);

// ------------------------------------------------------------------ windows
// What fills a hole: 'glass' with its stone tracery, 'slit' walled up but for somewhere to shoot from, 'blind' walled up, 'broken', or nothing.
// f: outer frame, z looking out at -; i: the inner one. t: how thick the wall is. by: the manner of whoever walled it up.
export function window_(f, i, q, { m, t, fill = 'glass', by = m, seed = 0.4, sober = false }) {
  const h = n => hash(floor(seed * 9973), n, 1904),
    z = -t * 0.12;
  if (fill === 'slit' || fill === 'blind') {
    // the arch is still there to be seen, with other people's stone in it
    const st = { ...by.stone, seed: seed * 0.7 + 0.1, lay: true, ...no },
      back = -t * 0.3,
      s = 0.13;
    for (let j = 1; j < q.xs.length; j++) {
      const [a, b] = [q.xs[j - 1], q.xs[j]];
      f.hex([[a, q.lo[j - 1], back], [b, q.lo[j], back], [b, q.lo[j], t * 0.35], [a, q.lo[j - 1], t * 0.35], [a, q.hi[j - 1], back], [b, q.hi[j], back], [b, q.hi[j], t * 0.35], [a, q.hi[j - 1], t * 0.35]], st); // prettier-ignore
    }
    if (fill === 'slit') {
      const y = q.eye ? q.y - 0.7 : lerp(q.a, q.s, 0.35);
      f.box(q.c - 0.34, q.c + 0.34, y - 0.15, y + 1.55, back - 0.06, back + 0.02, {
        ...by.trim,
        course: 0,
        ...no,
        seed: h(1),
      });
      f.box(q.c - s / 2, q.c + s / 2, y, y + 1.4, back - 0.08, back, dark);
      i.box(q.c - s / 2, q.c + s / 2, y, y + 1.4, t * 0.35, t * 0.35 + 0.015, {
        mat: GLOW,
        course: 2,
        ...no,
        seed: 0.11,
      });
    }
    return;
  }
  const T = { ...m.trim, course: 0, ...no },
    pane = (fr, zz, course) => {
      for (let j = 1; j < q.xs.length; j++) {
        if (fill === 'broken' && h(20 + j) < 0.6) continue;
        const [a, b] = [q.xs[j - 1], q.xs[j]];
        fr.hex([[a, q.lo[j - 1], zz], [b, q.lo[j], zz], [b, q.lo[j], zz + 0.012], [a, q.lo[j - 1], zz + 0.012], [a, q.hi[j - 1], zz], [b, q.hi[j], zz], [b, q.hi[j], zz + 0.012], [a, q.hi[j - 1], zz + 0.012]], { mat: GLOW, course, lay: true, pane: q, ...no, seed }); // prettier-ignore
      }
    };
  if (fill !== 'open') {
    pane(f, z - 0.02, 1);
    pane(i, z + 0.02, 2);
  }
  const d0 = z - 0.13,
    d1 = z + 0.13;
  if (q.eye) {
    const n = m.petals;
    for (let k = 0; k < n; k++) {
      const a = (2 * PI * k) / n;
      stick(f, [q.c + cos(a) * q.r * 0.24, q.y + sin(a) * q.r * 0.24, z], [q.c + cos(a) * q.r * 0.98, q.y + sin(a) * q.r * 0.98, z], 0.035 * q.r + 0.03, { ...T, thin: 1, seed: 0.3 }); // prettier-ignore
      hoop(
        f,
        q.c + cos(a + PI / n) * q.r * 0.8,
        q.y + sin(a + PI / n) * q.r * 0.8,
        z,
        min(0.2 * q.r, (PI * 0.8 * q.r) / n),
        0.07,
        0.2,
        6,
        T,
      );
    }
    hoop(f, q.c, q.y, z, q.r * 0.24, 0.05 + 0.04 * q.r, 0.26, 10, T);
    return;
  }
  const n = q.w < 0.9 || sober ? 1 : min(m.lights, max(1, round(q.w / 0.75)));
  if (n > 1) {
    const s = q.w / n,
      foot = q.s - (m.point > 0.3 ? 0.1 : 0.35) * s;
    for (let j = 1; j < n; j++) f.box(q.c - q.w / 2 + j * s - 0.055, q.c - q.w / 2 + j * s + 0.055, q.a, foot + 0.1, d0, d1, { ...T, seed: 0.31 }); // prettier-ignore
    for (let j = 0; j < n; j++)
      stones(f, q.c - q.w / 2 + (j + 0.5) * s, foot, s - 0.05, m.point, { d: 0.09, z0: d0, z1: d1, st: T, n: 2 }); // prettier-ignore
    const r = min(q.w * 0.2, rise(q.w, q.p) * 0.36),
      y = q.s + rise(q.w, q.p) * 0.42;
    if (h(2) < 0.75) {
      hoop(f, q.c, y, z, r, 0.09, 0.26, 10, T);
      const p = 3 + floor(h(3) * 3);
      for (let j = 0; j < p; j++) {
        const a = PI / 2 + (2 * PI * (j + 0.5)) / p;
        stick(f, [q.c, y, z], [q.c + cos(a) * r, y + sin(a) * r, z], 0.035, { ...T, thin: 1, seed: 0.3 });
      }
    } else
      stick(f, [q.c, foot + 0.5 * s, z], [q.c, q.s + rise(q.w, q.p), z], 0.05, { ...T, thin: 1, seed: 0.3 });
  }
  for (let y = q.a + 0.9; y < q.s - 0.2; y += 1.1) f.box(q.c - q.w / 2, q.c + q.w / 2, y - 0.015, y + 0.015, z - 0.05, z + 0.05, { mat: IRON, ...no, seed: 0.2 }); // prettier-ignore
}
function hoop(f, x, y, z, r, t, d, n, o) {
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map(k => (2 * PI * k) / n),
      p = (c, q, e) => [x + cos(c) * q, y + sin(c) * q, z + e];
    f.hex([p(a, r - t, -d / 2), p(b, r - t, -d / 2), p(b, r - t, d / 2), p(a, r - t, d / 2), p(a, r, -d / 2), p(b, r, -d / 2), p(b, r, d / 2), p(a, r, d / 2)], { ...o, seed: 0.3 }); // prettier-ignore
  }
}

// ------------------------------------------------------------------ on top of things
export function battlements(f, x0, x1, y, t, m, k = 0, war = 1) {
  const n = max(1, round((x1 - x0) / 1.9)),
    s = (x1 - x0) / n,
    o = { ...m.stone, lay: true, ...no, seed: 0.37 };
  f.box(x0, x1, y, y + 0.75, -t / 2, t / 2, o);
  for (let i = 0; i < n; i++) {
    if (hash(i, k, 1905) > war) continue;
    const c = x0 + s * (i + 0.5),
      H = 0.95 + 0.12 * hash(i, k, 1906);
    f.box(c - s * 0.31, c + s * 0.31, y + 0.75, y + 0.75 + H, -t / 2, t / 2, o);
    f.box(c - s * 0.34, c + s * 0.34, y + 0.75 + H, y + 0.87 + H, -t / 2 - 0.05, t / 2 + 0.05, { ...m.trim, course: 0, ...no, seed: hash(i, k, 1907) }); // prettier-ignore
  }
  for (let i = 0; i <= round((x1 - x0) / 0.8); i++) f.box(x0 + i * 0.8 - 0.11, x0 + i * 0.8 + 0.11, y - 0.38, y, -t / 2 - 0.22, -t / 2 + 0.05, { ...m.trim, course: 0, ...no, seed: 0.3 }); // prettier-ignore
}
// What a manner sets on a corner that holds something down.
export function pinnacle(b, x, y, z, s, m) {
  const T = { ...m.trim, course: 0, ...no };
  b.block(x, y, z, s, s * 0.9, s, { ...T, seed: 0.2 });
  if (m.corner === 'pin') {
    b.block(x, y + s * 0.9, z, s * 1.2, s * 0.22, s * 1.2, { ...T, seed: 0.5 });
    b.block(x, y + s * 1.1, z, s * 0.85, s * 2.7, s * 0.85, { ...T, seed: 0.6, tx: 0.08, tz: 0.08 });
    b.block(x, y + s * 3.7, z, s * 0.26, s * 0.26, s * 0.26, { ...T, seed: 0.7, yaw: 0.78 });
  } else if (m.corner === 'ball') {
    b.block(x, y + s * 0.9, z, s * 1.15, s * 0.35, s * 1.15, { ...T, seed: 0.5, tx: 0.4, tz: 0.4 });
    lathe(b, x, z, [[0.05, 0], [0.42, 0.22], [0.5, 0.5], [0.36, 0.82], [0, 1]].map(([r, v]) => [r * s, y + s * (1.15 + v * 0.95)]), { n: 7, ...m.trim, course: 0 }); // prettier-ignore
  } else b.block(x, y + s * 0.9, z, s * 1.2, s * 0.9, s * 1.2, { ...T, seed: 0.5, tx: 0.05, tz: 0.05 });
}
// Two slopes along z, from z0 to z1, their feet at x -W and W and at height y, up by R.
export function gabled(
  b,
  W,
  y,
  R,
  z0,
  z1,
  { mat = WOOD, seed = 0.4, lost = 0, over = 0.45, ridge = true, k = 0 } = {},
) {
  const n = max(1, round((z1 - z0) / 4)),
    s = R / W;
  for (const e of [-1, 1])
    for (let i = 0; i < n; i++) {
      if (hash(i, k + e + 2, 1908) < lost) continue;
      const a = lerp(z0, z1, i / n),
        c = lerp(z0, z1, (i + 1) / n),
        q = [[e * (W + over), y - over * s, a], [e * (W + over), y - over * s, c], [0, y + R, c], [0, y + R, a]]; // prettier-ignore
      b.hex([...q, ...q.map(p => [p[0], p[1] + 0.2, p[2]])], { mat, ...no, seed: seed + 0.013 * i });
    }
  if (ridge && lost < 0.2) b.box(-0.17, 0.17, y + R + 0.08, y + R + 0.34, z0, z1, { mat, ...no });
}

// ------------------------------------------------------------------ all of it
// How large: numbers, so that a city may have a smaller one. nave and aisle: from wall to pier and pier to pier; bay: from one pier to the next.
export const SIZE = {
  nave: 8,
  aisle: 3.3,
  bay: 4.2,
  bays: 5,
  choir: 2,
  low: 5.6,
  high: 12.5,
  tower: 5,
  arm: 3.4,
};
// Where everything stands, from the parts there are.
export function plan(rec) {
  const S = { ...SIZE, ...rec.size },
    P = rec.parts,
    half = S.nave / 2,
    t0 = P.towers ? S.tower + 0.4 : 1, // the front is as deep as its towers
    z1 = t0 + S.bays * S.bay,
    zc = z1 + (P.transept || P.crossing ? S.nave : 0),
    z2 = zc + (P.choir ? S.choir * S.bay : 0),
    R = half + 0.5;
  return { S, half, side: P.aisles ? half + S.aisle : half, z0: t0, z1, zc, z2, R, end: z2 + (P.choir ? R : 0.6), wing: P.transept ? half + S.aisle + S.arm : half }; // prettier-ignore
}
// A Mason that hands coloured panes on to another.
function apart(m, glass, panes) {
  const { p, n, f, m: M } = m,
    o = {
      p, n, f, m: M,
      block: (...a) => (m.block(...a), o),
      box: (...a) => (m.box(...a), o),
      solidOnly: (...a) => (m.solidOnly(...a), o),
      skin: g => (m.skin(g), o),
      hex(c, a) {
        if (a?.pane) {
          glass.hex(c, a);
          if (a.course > 1) panes?.push({ of: a.pane, c, seed: a.seed });
        } else m.hex(c, a);
        return o;
      },
    }; // prettier-ignore
  return o;
}
// b: the Mason for what is seen from everywhere, inside: for what is only seen from near by or within (may be the same). Solids go into b.
// lit: whether candles burn.
// fine: one for small things on the outside, not worth drawing from far off. glass: a Mason of its own for the coloured panes, so that they need not cast a shadow and the sun comes in; panes collects them for light.js.
export function great(b, inside, rec, { lit = true, glass, panes, fine = b } = {}) {
  if (glass) [b, inside] = [b, inside].map(m => apart(m, glass, panes));
  const { S, half, side, z0, z1, zc, z2, R, end, wing } = plan(rec),
    P = rec.parts,
    sd = rec.seed ?? 0.4,
    k = floor(sd * 9973),
    war = rec.use === 'castle',
    h = (i, j = 0) => hash(k + i, j, 1910),
    M = p => p && manner(p.clan ?? 0.5, p.skill ?? 0.5),
    N = M(P.nave),
    built = p => p?.done ?? 1,
    lost = p => p?.lost ?? 0, // how much of it has come down
    seedOf = p => 0.1 + 0.8 * hash(p.year ?? 0, k, 1911),
    stone = (p, m = M(p)) => ({ ...m.stone, seed: seedOf(p) }),
    solid = (x0, x1, y0, y1, a, c) => b.solidOnly([[x0, y0, a], [x1, y0, a], [x1, y0, c], [x0, y0, c], [x0, y1, a], [x1, y1, a], [x1, y1, c], [x0, y1, c]], OLD), // prettier-ignore
    B = S.bay,
    fillOf = (p, i, j) => {
      const f = p.fill ?? 'glass';
      if (f === 'glass' && lost(p) > 0.05 && h(i, 60 + j) < lost(p) * 1.6) return 'broken';
      if (f === 'slit' && h(i, 70 + j) < 0.35) return 'blind';
      return f;
    },
    // Built to be held, not to be looked through: slits, until somebody cuts windows into it, which are theirs in shape (p.opened)
    narrow = p => p.born === 'castle' && !p.opened,
    how = p => (p.opened ? manner(p.opened.clan, p.opened.skill) : M(p)),
    slits = (o, u, c, y0, y1, t, m, n) => {
      const y = lerp(y0, y1, 0.4);
      for (let j = 0; j < n; j++) {
        const x = c + (j - (n - 1) / 2) * 1.6;
        o.box(x - 0.36, x + 0.36, y - 0.2, y + 1.7, -t / 2 - 0.05, -t / 2 + 0.05, { ...m.trim, course: 0, ...no, seed: h(j, round(y)) }); // prettier-ignore
        o.box(x - 0.07, x + 0.07, y, y + 1.5, -t / 2 - 0.07, -t / 2, dark);
        u.box(x - 0.07, x + 0.07, y, y + 1.5, t / 2, t / 2 + 0.015, {
          mat: GLOW,
          course: 2,
          ...no,
          seed: 0.11,
        });
      }
    },
    who = p => (p.filled ? manner(p.filled.clan, p.filled.skill) : M(p)),
    high = p => (P.nave ? (p.high ?? S.high) : S.high),
    // a frame along a side wall: x runs along the building, -z looks out
    out = (e, x) => q => put(q, x, 0, 0, e < 0 ? PI / 2 : -PI / 2),
    along = (e, z) => (e < 0 ? -z : z); // where z of the building lies in that frame
  // the floor, and what carries it
  const base = { mat: OLD, course: 0.8, glyph: -5, seed: 0.3, lay: true };
  b.box(-side - 0.6, side + 0.6, -1.6, 0.02, -0.2, z1, { ...base, solid: true });
  b.box(-wing - (P.transept ? 0.5 : 0), wing + (P.transept ? 0.5 : 0), -1.6, 0.02, z1, zc, base);
  if (P.choir) {
    b.box(-half - 0.6, half + 0.6, -1.6, 0.02, zc, z2, base);
    lathe(
      b,
      0,
      z2,
      [
        [R + 0.35, -1.6],
        [R + 0.3, 0.02],
      ],
      { n: 10, from: 0, to: PI, ...M(P.choir).stone, seed: 0.3 },
    );
    sheet(b, 10, 1, (u, v) => [cos(PI * u) * R * v, 0.02, z2 + sin(PI * u) * R * v], () => [0, 1, 0], { course: 0.8, glyph: -5, seed: 0.3 }); // prettier-ignore
    solid(-half, half, -1.6, 0.02, z2, z2 + R);
  }
  b.box(-2.2, 2.2, -0.9, -0.16, -1.9, -0.2, { ...base, course: 0.5 });
  b.box(-1.9, 1.9, -0.9, -0.05, -1.1, -0.2, { ...base, course: 0.5 });

  // ---- one bay of a long side. p: the part it belongs to; upper windows sit over the aisle's roof, if there is an aisle there
  const bay = (p, e, i, za, aisled) => {
    const own = M(p),
      m = how(p),
      top = high(p) * min(1, built(p) * 1.3) * (1 - lost(p) * 0.75 * h(i, e + 5)),
      t = own.thick,
      st = stone(p, own),
      ragged = lost(p) > 0.15 || built(p) < 0.75 ? 0.9 : 0,
      zm = za + B / 2,
      o = put(b, e * half, 0, 0, e < 0 ? PI / 2 : -PI / 2),
      u = put(inside, e * half, 0, 0, e < 0 ? PI / 2 : -PI / 2),
      c = along(e, zm),
      holes = [],
      y1 = S.low + 2.2,
      foot = aisled ? y1 : 1.9,
      W = B * m.glass * (aisled ? 1 : 0.85),
      spring = min(high(p) - rise(W, m.point) - 0.7, high(p) * 0.86 - rise(W, m.point) * 0.6);
    if (narrow(p)) {
      if (top > foot + 3) slits(o, u, c, foot, high(p), t, own, 1);
    } else if (spring > foot + 0.3 && top > spring + rise(W, m.point) + 0.2) {
      const q = hole(c, W, foot, spring, m.point);
      holes.push(q);
      window_(o, u, q, { m, t, fill: fillOf(p, i, e), by: who(p), seed: 0.05 + 0.9 * h(i, e + 20) });
      stones(o, c, spring, W, m.point, {
        d: 0.26,
        z0: -t / 2 - 0.07,
        z1: -t / 2 + 0.25,
        st: m.trim,
        alt: m.band && m.stone,
        n: 4,
      });
    }
    if (aisled) {
      // the arcade: this bay stands on two piers
      const A = B - 1.25,
        s = S.low - rise(A, m.point) - 0.15;
      wall(o, { x0: c - B / 2, x1: c + B / 2, y0: s, y1: top, t, st, holes: [hole(c, A, s, s, m.point, 5), ...[]], high: S.low + 1.2 }); // prettier-ignore
      stones(u, c, s, A, m.point, {
        d: 0.34,
        z0: -t / 2 - 0.05,
        z1: t / 2 + 0.05,
        st: m.trim,
        alt: m.band && m.stone,
        n: 5,
      });
      wall(o, { x0: c - B / 2, x1: c + B / 2, y0: S.low + 1.2, y1: high(p), t, st, holes, high: top, ragged, k: i + e }); // prettier-ignore
    } else {
      wall(o, { x0: c - B / 2, x1: c + B / 2, y0: -0.6, y1: high(p), t, st, holes, high: top, ragged, k: i + e }); // prettier-ignore
      solid(e * half - t / 2, e * half + t / 2, -0.5, min(top, 7), za, za + B);
      if (!war) buttress(p, m, e, half + t / 2, za, top);
    }
    // a band of cut stone below the roof, and small blocks under it
    if (top > high(p) - 0.1) {
      o.box(c - B / 2, c + B / 2, high(p) - 0.34, high(p), -t / 2 - 0.16, -t / 2 + 0.1, {
        ...m.trim,
        course: 0,
        ...no,
        seed: h(i, 3),
      });
      if (!(p.war ?? war)) for (let j = 0; j < 5; j++) o.box(c - B / 2 + (j + 0.5) * (B / 5) - 0.1, c - B / 2 + (j + 0.5) * (B / 5) + 0.1, high(p) - 0.62, high(p) - 0.34, -t / 2 - 0.13, -t / 2 + 0.05, { ...m.trim, course: 0, ...no, seed: h(j, i) }); // prettier-ignore
      if (p.war ?? p.keeps)
        battlements(o, c - B / 2, c + B / 2, high(p), min(0.6, t * 0.7), M(p.war ?? p.keeps), i + e * 7 + k);
    }
  };
  // what holds a wall up from outside: a pier in steps
  const buttress = (p, m, e, x, z, top) => {
    const T = { ...stone(p, m), lay: true, ...no },
      H = min(top, high(p)) * 0.82;
    for (const [d, a, c] of [
      [1.15, -0.7, H * 0.4],
      [0.8, H * 0.4, H * 0.72],
      [0.5, H * 0.72, H],
    ]) {
      // prettier-ignore
      b.box(min(e * x, e * (x + d)), max(e * x, e * (x + d)), a, c, z - 0.42, z + 0.42, T);
      b.hex([[e * x, c, z - 0.46], [e * (x + d + 0.05), c - 0.05, z - 0.46], [e * (x + d + 0.05), c - 0.05, z + 0.46], [e * x, c, z + 0.46], [e * x, c + d * 0.7, z - 0.46], [e * (x + d + 0.05), c + 0.08, z - 0.46], [e * (x + d + 0.05), c + 0.08, z + 0.46], [e * x, c + d * 0.7, z + 0.46]], { ...m.trim, course: 0, ...no, seed: 0.3 }); // prettier-ignore
    }
    solid(min(e * x, e * (x + 1.15)), max(e * x, e * (x + 1.15)), -0.7, 3, z - 0.42, z + 0.42);
  };
  // ---- a pier of the arcade
  const pier = (p, x, z, i) => {
    const m = M(p),
      A = B - 1.25,
      s = S.low - rise(A, m.point) - 0.15,
      r = m.pier === 'round' ? 0.52 : 0.4,
      T = { ...m.trim, course: 0, ...no };
    inside.block(x, 0, z, 1.35, 0.32, 1.35, { ...T, seed: h(i, 1) });
    inside.block(x, 0.32, z, 1.2, 0.18, 1.2, { ...T, seed: h(i, 2), tx: 0.9, tz: 0.9 });
    lathe(inside, x, z, [[r + 0.1, 0.45], [r, 0.65], [r * 0.97, s - 0.75], [r * 0.97, s - 0.6]], { n: 10, ...m.stone, seed: seedOf(p) }); // prettier-ignore
    if (m.pier === 'bundle')
      for (let j = 0; j < 4; j++) lathe(inside, x + cos((PI / 2) * j) * 0.42, z + sin((PI / 2) * j) * 0.42, [[0.15, 0.45], [0.14, s - 0.6]], { n: 6, ...m.trim, seed: 0.3 }); // prettier-ignore
    // no two heads are alike: whoever carved one had seen the one before
    inside.block(x, s - 0.62, z, 0.84, 0.44, 0.84, { ...T, seed: h(i, 4), tx: 1.5, tz: 1.5 });
    const n = 4 + floor(h(i, 5) * 4);
    for (let j = 0; j < n; j++) {
      const a = (2 * PI * (j + 0.5 * h(i, 6))) / n;
      inside.block(x + cos(a) * 0.45, s - 0.55, z + sin(a) * 0.45, 0.16, 0.22 + 0.14 * h(i, 7), 0.16, { ...T, seed: h(j, i), yaw: -a + h(i, 8), tx: 1 + h(i, 9), tz: 0.4 + h(i, 10), dx: 0.05 }); // prettier-ignore
    }
    inside.block(x, s - 0.18, z, 1.3, 0.2, 1.3, { ...T, seed: h(i, 11) });
    solid(x - 0.55, x + 0.55, 0, s, z - 0.55, z + 0.55);
  };
  // ---- the ceiling of one bay from z = a to c between x = -W and W; y: where it springs. gone: it has fallen in
  const vault = (p, W, y, a, c, i) => {
    const m = M(p);
    if (built(p) < 0.95 || lost(p) > 0.1 + 0.5 * h(i, 33)) return;
    const X = 2 * W,
      Z = c - a,
      top = min(high(p) - 0.25 - y, rise(X, m.point * 0.6)),
      fx = u =>
        (sqrt(max(0, 1 - (2 * u - 1) ** 2)) * 0.55 + 0.45 * (1 - abs(2 * u - 1) ** (2 - 0.7 * m.point))) *
        top,
      at = (u, v) => [lerp(-W, W, u), y + max(fx(u), fx(v)), lerp(a, c, v)];
    if (!m.vault) return beams(p, W, y + top * 0.4, a, c, i);
    sheet(inside, 8, 8, at, () => [0, -1, 0], {
      ...m.stone,
      course: min(0.3, m.stone.course),
      seed: seedOf(p),
    });
    const rib = (P0, r) => {
      for (let j = 1; j < P0.length; j++)
        stick(inside, P0[j - 1], P0[j], r, { ...m.trim, course: 0, ...no, thin: 1, seed: 0.31 });
    };
    const D = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(j => j / 8);
    rib(D.map(u => at(u, u)), 0.11); // prettier-ignore
    rib(D.map(u => at(u, 1 - u)), 0.11); // prettier-ignore
    rib(
      D.map(u => [lerp(-W, W, u), y + fx(u) - 0.03, a]),
      0.16,
    );
    const b0 = [0, y + top - 0.05, (a + c) / 2];
    inside.block(b0[0], b0[1] - 0.12, b0[2], 0.5, 0.22, 0.5, { ...m.trim, course: 0, ...no, yaw: h(i, 12), tx: 1.2, tz: 1.2, seed: 0.3 }); // prettier-ignore
  };
  const beams = (p, W, y, a, c, i) => {
    for (const z of [a + 0.2, (a + c) / 2]) {
      inside.box(-W, W, y, y + 0.32, z - 0.15, z + 0.15, w);
      for (const e of [-1, 1]) stick(inside, [e * W, y - 1.1, z], [e * (W - 1.2), y + 0.05, z], 0.1);
      stick(inside, [0, y, z], [0, y + 2.6, z], 0.11);
    }
    if (lost(p) < 0.1) inside.box(-W, W, y + 0.32, y + 0.4, a, c, { mat: WOOD, ...no, seed: h(i, 13) });
  };
  // ---- a roof with two slopes over a part
  const roof = (p, W, a, c, more = {}) => {
    const m = M(p);
    if (built(p) < 0.9) return 0;
    const y = high(p);
    if (p.war) {
      // a floor to stand on instead: lead over boards, behind the battlements
      b.box(-W, W, y - 0.25, y, a, c, { mat: IRON, ...no, seed: 0.3 });
      return 0;
    }
    const r = W * m.steep * 1.15;
    gabled(b, W, y, r, a, c, { lost: cap(lost(p) * 1.6), k: k + round(a), seed: seedOf(p), ...more });
    if (lost(p) > 0.1) for (let z = a + 0.8; z < c; z += 1.7) if (h(round(z), 14) > lost(p)) for (const e of [-1, 1]) stick(b, [e * W, y, z], [0, y + r - 0.1, z], 0.1); // prettier-ignore
    return r;
  };

  // ---- the nave, its aisles, and what holds them up
  const aisled = !!P.aisles;
  for (let i = 0; i < S.bays; i++) {
    const za = z0 + i * B;
    for (const e of [-1, 1]) bay(P.nave, e, i, za, aisled);
    vault(P.nave, half - N.thick / 2, high(P.nave) - rise(S.nave, N.point * 0.6) * 0.98 - 0.3, za, za + B, i);
  }
  if (aisled) {
    const p = P.aisles,
      m = M(p),
      t = m.thick * 0.9,
      top = S.low * min(1, built(p) * 1.3),
      st = stone(p, m);
    for (const e of [-1, 1]) {
      const o = put(b, e * side, 0, 0, e < 0 ? PI / 2 : -PI / 2),
        u = put(inside, e * side, 0, 0, e < 0 ? PI / 2 : -PI / 2);
      for (let i = 0; i <= S.bays; i++) pier(P.nave, e * half, z0 + i * B, i * 2 + (e > 0));
      for (let i = 0; i < S.bays; i++) {
        const za = z0 + i * B,
          c = along(e, za + B / 2),
          g = how(p),
          W = B * g.glass * 0.92,
          s = S.low - rise(W, g.point) - 0.75,
          holes = !narrow(p) && s > 2.2 && top > S.low - 0.1 ? [hole(c, W, 1.7, s, g.point)] : [];
        if (narrow(p)) slits(o, u, c, 1.2, S.low, t, m, 1);
        wall(o, { x0: c - B / 2, x1: c + B / 2, y0: -0.6, y1: S.low, t, st, holes, high: top });
        for (const q of holes) {
          window_(o, u, q, {
            m: g,
            t,
            fill: fillOf(p, i, e + 9),
            by: who(p),
            seed: 0.05 + 0.9 * h(i, e + 40),
          });
          stones(o, c, s, W, g.point, {
            d: 0.24,
            z0: -t / 2 - 0.07,
            z1: -t / 2 + 0.25,
            st: m.trim,
            alt: m.band && m.stone,
            n: 4,
          });
        }
        o.box(c - B / 2, c + B / 2, 1.3, 1.5, -t / 2 - 0.1, -t / 2 + 0.1, {
          ...m.trim,
          course: 0,
          ...no,
          seed: h(i, 41),
        });
        o.box(c - B / 2, c + B / 2, -0.7, 0.45, -t / 2 - 0.16, -t / 2 + 0.1, {
          ...m.trim,
          course: 0.5,
          ...no,
          seed: 0.3,
        });
        solid(e * side - t / 2, e * side + t / 2, -0.5, S.low, za, za + B);
        // the lean-to roof over it
        if (top >= S.low && !(h(i, e + 50) < lost(p) * 1.5)) {
          const q = [[e * (side + 0.5), S.low - 0.25, za], [e * (side + 0.5), S.low - 0.25, za + B], [e * (half + N.thick / 2 - 0.1), S.low + 1.9, za + B], [e * (half + N.thick / 2 - 0.1), S.low + 1.9, za]]; // prettier-ignore
          b.hex([...q, ...q.map(v => [v[0], v[1] + 0.18, v[2]])], {
            mat: WOOD,
            ...no,
            seed: seedOf(p) + 0.01 * i,
          });
          inside.hex([...q.map(v => [v[0], v[1] - 0.1, v[2]]), ...q.map(v => [v[0], v[1] - 0.04, v[2]])], { mat: WOOD, ...no, seed: 0.6 }); // prettier-ignore
        }
        for (const z of i === S.bays - 1 ? [za, za + B] : [za]) {
          buttress({ ...p, high: S.low + 2.6 }, m, e, side + t / 2, z, 99);
          const y = S.low + 2.2;
          if (m.fly && N.skill > 0.45 && high(P.nave) > S.low + 5 && built(p) > 0.9 && lost(p) < 0.4) {
            // half an arch from its pier to where the vault pushes
            const x0 = side + t / 2 + 0.75,
              x1 = half + N.thick / 2 - 0.05,
              Y = high(P.nave) * 0.8,
              T = { ...m.stone, course: 0, ...no };
            b.box(min(e * (x0 - 0.75), e * (x0 + 0.35)), max(e * (x0 - 0.75), e * (x0 + 0.35)), y - 0.4, Y - 0.6, z - 0.4, z + 0.4, { ...stone(p, m), lay: true, ...no }); // prettier-ignore
            pinnacle(b, e * (x0 - 0.2), Y - 0.6, z, 0.72, m);
            let was = null;
            for (let j = 0; j <= 5; j++) {
              const v = j / 5,
                x = lerp(x0 - 0.6, x1, v),
                lo = lerp(y + 0.7, Y - 0.3, sin((v * PI) / 2) ** 1.2),
                hi = lerp(Y - 1.3, Y + 0.45, v);
              if (was) b.hex([[e * was[0], was[1], z - 0.22], [e * x, lo, z - 0.22], [e * x, lo, z + 0.22], [e * was[0], was[1], z + 0.22], [e * was[0], was[2], z - 0.22], [e * x, hi, z - 0.22], [e * x, hi, z + 0.22], [e * was[0], was[2], z + 0.22]], { ...T, seed: h(j, i) }); // prettier-ignore
              was = [x, lo, hi];
            }
          } else if (m.skill > 0.3 && built(p) > 0.9 && !p.war)
            pinnacle(b, e * (side + t / 2 + 0.35), S.low * 0.82 + 2.75, z, 0.55, m);
        }
      }
      // its two ends
      for (const [z, on] of [
        [z0, !P.towers],
        [z1, !P.transept],
      ])
        // prettier-ignore
        if (on) {
          const f = put(b, 0, 0, z + (z === z0 ? -0.0 : 0), z === z0 ? 0 : PI),
            a = z === z0 ? e : -e;
          wall(f, { x0: min(a * half, a * (side + t / 2)), x1: max(a * half, a * (side + t / 2)), y0: -0.6, y1: x => S.low + 1.9 * cap((side - abs(x)) / (side - half)), t, st, high: top + 2 }); // prettier-ignore
          solid(min(e * half, e * side), max(e * half, e * side), -0.5, S.low, z - t / 2, z + t / 2);
        }
    }
  }
  const crossing = zc > z1,
    rNave = roof(
      P.nave,
      half + N.thick / 2,
      z0 - (P.towers ? 0.3 : 0),
      crossing ? z1 + (P.crossing ? 0 : S.nave / 2) : z1,
    );

  // ---- the two arms
  if (P.transept) {
    const p = P.transept,
      m = M(p),
      t = m.thick,
      st = stone(p, m),
      H = high(p),
      g = how(p),
      top = H * min(1, built(p) * 1.3) * (1 - lost(p) * 0.5),
      r = lost(p) > 0.15 ? 0 : (S.nave / 2 + t / 2) * m.steep * 1.15,
      zm = (z1 + zc) / 2;
    for (const e of [-1, 1]) {
      const o = put(b, e * wing, 0, zm, e < 0 ? PI / 2 : -PI / 2),
        u = put(inside, e * wing, 0, zm, e < 0 ? PI / 2 : -PI / 2),
        W = 2.5 * (0.6 + g.glass * 0.6),
        s = H * 0.42,
        E = eye(0, H * 0.78, min(1.7, H * 0.12)),
        holes = narrow(p) ? [] : [hole(0, W, 2.6, s, g.point, 5)],
        gable = x => (p.war ? H : H + r * cap(1 - abs(x) / (S.nave / 2 + t / 2)));
      wall(o, {
        x0: -half - t / 2,
        x1: half + t / 2,
        y0: -0.6,
        y1: s + rise(W, m.point) + 0.6,
        t,
        st,
        holes,
        high: top,
      });
      wall(o, { x0: -half - t / 2, x1: half + t / 2, y0: s + rise(W, m.point) + 0.6, y1: gable, t, st, holes: narrow(p) || lost(p) > 0.3 ? [] : [E], high: built(p) < 1 || lost(p) > 0.15 ? top : 1e9, cuts: [0], ragged: lost(p) > 0.15 ? 0.9 : 0, k: e }); // prettier-ignore
      if (narrow(p)) slits(o, u, 0, 2.6, H * 0.6, t, m, 2);
      else window_(o, u, holes[0], { m: g, t, fill: fillOf(p, 1, e), by: who(p), seed: h(e + 3, 42) });
      if (!narrow(p))
        stones(o, 0, s, W, g.point, {
          d: 0.32,
          z0: -t / 2 - 0.08,
          z1: -t / 2 + 0.3,
          st: m.trim,
          alt: m.band && m.stone,
        });
      if (built(p) === 1 && !narrow(p) && lost(p) <= 0.3) {
        window_(o, u, E, { m: g, t, fill: fillOf(p, 2, e), by: who(p), seed: h(e + 3, 43) });
        hoop(o, 0, E.y, -t / 2, E.r + 0.3, 0.3, 0.2, 14, { ...m.trim, course: 0, ...no });
      }
      if (p.war && built(p) === 1)
        battlements(o, -half - t / 2, half + t / 2, H, min(0.6, t * 0.7), M(p.war), e + 30 + k);
      solid(e * wing - t / 2, e * wing + t / 2, -0.5, 8, z1 - t / 2, zc + t / 2);
      for (const [z, y] of [
        [z1, PI],
        [zc, 0],
      ]) {
        // prettier-ignore
        const f = put(b, 0, 0, z, y + PI * 0),
          a = y ? -e : e,
          x0 = min(a * (z === z1 && aisled ? side : half), a * wing),
          x1 = max(a * (z === z1 && aisled ? side : half), a * wing);
        wall(f, { x0, x1, y0: -0.6, y1: H, t, st, high: top });
        if (z === z1 && aisled) wall(f, { x0: min(a * half, a * side), x1: max(a * half, a * side), y0: S.low, y1: H, t, st, high: top }); // prettier-ignore
        solid(min(e * (z === z1 && aisled ? side : half), e * wing), max(e * (z === z1 && aisled ? side : half), e * wing), -0.5, 8, z - t / 2, z + t / 2); // prettier-ignore
        if (p.war && built(p) === 1) battlements(put(b, 0, 0, z, z === z1 ? 0 : PI), min((z === z1 ? e : -e) * half, (z === z1 ? e : -e) * wing), max((z === z1 ? e : -e) * half, (z === z1 ? e : -e) * wing), H, min(0.6, t * 0.7), M(p.war), e + 40 + k); // prettier-ignore
      }
      for (const z of [z1 - t / 2 + 0.3, zc + t / 2 - 0.3]) {
        buttress(p, m, e, wing + t / 2, z, top);
        if (!p.war && built(p) === 1) pinnacle(b, e * wing, H, z, 0.9, m);
      }
      if (built(p) >= 0.9 && !p.war)
        gabled(put(b, 0, 0, zm, PI / 2), S.nave / 2 + t / 2, H, r, e > 0 ? half - 0.5 : -wing - t / 2 + 0.15, e > 0 ? wing + t / 2 - 0.15 : -half + 0.5, { lost: cap(lost(p) * 1.6), k: k + e, seed: seedOf(p), over: 0.3 }); // prettier-ignore
      else if (p.war)
        b.box(min(e * half, e * wing), max(e * half, e * wing), H - 0.25, H, z1, zc, {
          mat: IRON,
          ...no,
          seed: 0.3,
        });
      if (built(p) >= 0.95 && lost(p) < 0.3) inside.box(min(e * half, e * wing), max(e * half, e * wing), H - 0.6, H - 0.45, z1, zc, { mat: WOOD, ...no, seed: 0.4 }); // prettier-ignore
    }
  }
  if (crossing) {
    // four great arches where the arms meet, and above them a tower, a dome or only a ceiling
    const p = P.crossing ?? P.transept,
      m = M(p),
      H = high(P.transept ?? P.nave),
      t = 1.1,
      A = S.nave - 1.3,
      s = min(H - 0.6 - rise(A, m.point * 0.7), H * 0.62),
      zm = (z1 + zc) / 2;
    for (let q = 0; q < 4; q++) {
      const open = q % 2 ? !!P.transept : true,
        a = (q * PI) / 2,
        f = put(inside, sin(a) * -half * 1, 0, zm - cos(a) * half, a);
      if (!open) {
        // no arms yet: a plain wall
        wall(put(b, sin(a) * -half, 0, zm - cos(a) * half, a), {
          x0: -half,
          x1: half,
          y0: -0.6,
          y1: H,
          t,
          st: stone(p, m),
        });
        solid(sin(a) * -half - 0.5, sin(a) * -half + 0.5, -0.5, 8, z1, zc);
        continue;
      }
      if (q === 2 && !P.choir) {
        wall(put(b, 0, 0, zc, PI), { x0: -half, x1: half, y0: -0.6, y1: H, t, st: stone(p, m) });
        solid(-half, half, -0.5, 8, zc - 0.5, zc + 0.5);
        continue;
      }
      wall(f, {
        x0: -half,
        x1: half,
        y0: s,
        y1: H,
        t,
        st: stone(p, m),
        holes: [hole(0, A, s, s, m.point * 0.7, 6)],
      });
      stones(f, 0, s, A, m.point * 0.7, {
        d: 0.4,
        z0: -t / 2 - 0.06,
        z1: t / 2 + 0.06,
        st: m.trim,
        alt: m.band && m.stone,
        n: 7,
      });
    }
    for (const x of [-1, 1])
      for (const z of [z1, zc]) {
        inside.block(x * half, 0, z, 1.7, 0.5, 1.7, { ...m.trim, course: 0, ...no });
        lathe(inside, x * half, z, [[0.8, 0.5], [0.72, 0.8], [0.7, s - 0.4], [0.95, s]], { n: 12, ...m.stone, seed: seedOf(p) }); // prettier-ignore
        for (let j = 0; j < 4; j++) lathe(inside, x * half + cos((PI / 2) * j + PI / 4) * 0.68, z + sin((PI / 2) * j + PI / 4) * 0.68, [[0.17, 0.5], [0.16, s]], { n: 6, ...m.trim, seed: 0.3 }); // prettier-ignore
        solid(x * half - 0.75, x * half + 0.75, 0, s, z - 0.75, z + 0.75);
      }
    if (!P.crossing) {
      if (!P.transept?.war)
        gabled(b, half + 0.5, H, (half + 0.5) * N.steep * 1.15, z1 + 0.1, zc, { lost: cap(lost(p) * 1.6), k, seed: 0.4 }); // prettier-ignore
      else b.box(-half, half, H - 0.25, H, z1, zc, { mat: IRON, ...no, seed: 0.3 });
      vault(p, half - 0.55, H - rise(S.nave, m.point * 0.6) - 0.3, z1 + 0.55, zc - 0.55, 90);
    } else if (P.crossing.kind === 'dome') dome(P.crossing, zm, H);
    else {
      tower(P.crossing, 0, zm, S.nave + 0.9, H - 1, H + (P.crossing.up ?? 9), true);
      vault(p, half - 0.55, H - rise(S.nave, m.point * 0.6) - 0.3, z1 + 0.55, zc - 0.55, 90);
    }
  }

  // ---- the choir, with a round end
  if (P.choir) {
    const p = P.choir,
      m = M(p),
      t = m.thick,
      H = high(p),
      top = H * min(1, built(p) * 1.3) * (1 - lost(p) * 0.4),
      st = stone(p, m);
    for (let i = 0; i < S.choir; i++) {
      for (const e of [-1, 1]) bay(p, e, 20 + i, zc + i * B, false);
      vault(
        p,
        half - t / 2,
        H - rise(S.nave, m.point * 0.6) * 0.98 - 0.3,
        zc + i * B,
        zc + (i + 1) * B,
        20 + i,
      );
    }
    const n = 5,
      L = 2 * half * sin(PI / (2 * n)); // the side of half a ten-sided round
    for (let i = 0; i < n; i++) {
      const a = (PI * (i + 0.5)) / n,
        q = half * cos(PI / (2 * n)),
        yaw = Math.atan2(-cos(a), -sin(a)),
        o = put(b, cos(a) * q, 0, z2 + sin(a) * q, yaw),
        u = put(inside, cos(a) * q, 0, z2 + sin(a) * q, yaw),
        g = how(p),
        shut = narrow(p),
        W = L * lerp(0.4, 0.62, g.skill),
        s = H * 0.84 - rise(W, g.point) - 0.3,
        v = hole(0, W, 2.2, s, g.point),
        x = L / 2 + (t / 2) * Math.tan(PI / (2 * n));
      wall(o, { x0: -x, x1: x, y0: -0.6, y1: H, t, st, holes: top > s + 2 && !shut ? [v] : [], high: top, ragged: lost(p) > 0.15 ? 0.9 : 0, k: i }); // prettier-ignore
      if (shut) slits(o, u, 0, 2.2, H, t, m, 1);
      else if (top > s + 2)
        window_(o, u, v, { m: g, t, fill: fillOf(p, 30 + i, 0), by: who(p), seed: 0.05 + 0.9 * h(i, 44) });
      if (!shut)
        stones(o, 0, s, W, g.point, {
          d: 0.24,
          z0: -t / 2 - 0.07,
          z1: -t / 2 + 0.25,
          st: m.trim,
          alt: m.band && m.stone,
          n: 4,
        });
      if (top >= H - 0.01) {
        o.box(-x, x, H - 0.34, H, -t / 2 - 0.16, -t / 2 + 0.1, {
          ...m.trim,
          course: 0,
          ...no,
          seed: h(i, 3),
        });
        if (p.war) battlements(o, -x, x, H, min(0.6, t * 0.7), M(p.war), i + 50 + k);
      }
      const c = [cos(a) * q, z2 + sin(a) * q];
      solid(c[0] - max(0.5, abs(sin(a)) * L * 0.5), c[0] + max(0.5, abs(sin(a)) * L * 0.5), -0.5, 7, c[1] - max(0.4, abs(cos(a)) * L * 0.5), c[1] + max(0.4, abs(cos(a)) * L * 0.5)); // prettier-ignore
      if (i && !p.war) {
        // a buttress on each corner
        const g = (PI * i) / n,
          f = put(
            b,
            cos(g) * (half + t / 2 + 0.35),
            0,
            z2 + sin(g) * (half + t / 2 + 0.35),
            Math.atan2(-cos(g), -sin(g)),
          );
        f.box(-0.36, 0.36, -0.7, H * 0.8 * min(1, top / H), -0.5, 0.5, { ...st, lay: true, ...no });
        if (top >= H - 0.01) f.hex([[-0.4, H * 0.8, -0.54], [0.4, H * 0.8, -0.54], [0.4, H * 0.8, 0.5], [-0.4, H * 0.8, 0.5], [-0.4, H * 0.8 + 0.12, -0.54], [0.4, H * 0.8 + 0.12, -0.54], [0.4, H * 0.8 + 0.9, 0.5], [-0.4, H * 0.8 + 0.9, 0.5]], { ...m.trim, course: 0, ...no, seed: 0.3 }); // prettier-ignore
      }
    }
    const r = roof(p, half + t / 2, crossing ? zc - (P.crossing ? 0 : 0.2) : zc - 0.3, z2);
    if (r && lost(p) < 0.25) {
      const Q = half + t / 2 + 0.45;
      sheet(b, 10, 1, (u, v) => [cos(PI * u) * Q * (1 - v), H - 0.45 * (r / (half + t / 2)) + 0.2 + (r + 0.45 * (r / (half + t / 2))) * v, z2 + sin(PI * u) * Q * (1 - v)], q => [q[0], 2, q[2] - z2 + 0.5], { mat: WOOD, seed: seedOf(p), uv: (u, v) => [PI * u * Q, v * r * 1.4] }); // prettier-ignore
      sheet(inside, 10, 5, (u, v) => { const a = (v * PI) / 2, g = half - t / 2; return [cos(PI * u) * g * cos(a), H - rise(S.nave, m.point * 0.6) - 0.3 + sin(a) * (rise(S.nave, m.point * 0.6) - 0.1), z2 + sin(PI * u) * g * cos(a)]; }, q => [-q[0], -1, z2 - q[2]], { ...m.stone, seed: seedOf(p), uv: (u, v) => [PI * u * half, v * 6] }); // prettier-ignore
    } else if (p.war) sheet(b, 10, 1, (u, v) => [cos(PI * u) * half * v, H - 0.05, z2 + sin(PI * u) * half * v], () => [0, 1, 0], { mat: IRON }); // prettier-ignore
  } else if (!crossing) {
    const m = N,
      f = put(b, 0, 0, z1, PI),
      H = high(P.nave);
    wall(f, { x0: -half - m.thick / 2, x1: half + m.thick / 2, y0: -0.6, y1: x => H + (P.nave.war ? 0 : rNave * cap(1 - abs(x) / (half + m.thick / 2))), t: m.thick, st: stone(P.nave), cuts: [0], high: H * built(P.nave) * 1.4 }); // prettier-ignore
    solid(-half, half, -0.5, 8, z1 - 0.5, z1 + 0.5);
  }

  // ---- a square tower from y0 (or its foot) to y1. over: it stands on something
  function tower(p, x, z, W, y0, y1, over = false, at = 0) {
    const m = M(p),
      t = 0.9,
      st = stone(p, m),
      H = y0 + (y1 - y0) * min(1, built(p) * 1.15) * (1 - 0.5 * lost(p)),
      n = max(1, round((y1 - y0) / 6.5)),
      half_ = W / 2 - t / 2,
      kind = p.top ?? (m.fly ? 'spire' : 'cap');
    for (let q = 0; q < 4; q++) {
      const a = (q * PI) / 2,
        f = put(b, x - sin(a) * half_, 0, z - cos(a) * half_, a),
        i = put(inside, x - sin(a) * half_, 0, z - cos(a) * half_, a);
      for (let j = 0; j < n; j++) {
        const a0 = lerp(y0, y1, j / n),
          a1 = lerp(y0, y1, (j + 1) / n),
          last = j === n - 1,
          pair = last && W > 4,
          g = last ? W * 0.2 : m.skill > 0.5 ? 0.7 : 0.4,
          s = last ? a1 - rise(g, m.point) - 0.9 : lerp(a0, a1, 0.62),
          holes = H > a1 - 0.05 && (last || j || over) ? (pair ? [-1, 1].map(e => hole(e * W * 0.17, g, a0 + 0.9, s, m.point, 3)) : [hole(0, g, lerp(a0, a1, 0.34), s, m.point, 3)]) : []; // prettier-ignore
        wall(f, { x0: -W / 2, x1: W / 2, y0: j || over ? a0 : -0.8, y1: a1, t, st, holes, high: H, ragged: lost(p) > 0.1 ? 1.2 : 0, k: q + at }); // prettier-ignore
        for (const v of holes) {
          const war_ = p.war && (last || h(q + j, 45) < 0.8);
          if (war_) window_(f, i, v, { m, t, fill: 'slit', by: M(p.war), seed: 0.2 });
          else if (last)
            for (let y = v.a + 0.35; y < v.s; y += 0.42)
              f.block(v.c, y, -0.1, v.w, 0.05, 0.42, { ...w, pitch: 0.5 }); // boards that let the sound of the bells out
          else f.box(v.c - v.w / 2, v.c + v.w / 2, v.a, v.s + 0.2, 0.2, 0.25, dark);
          stones(f, v.c, v.s, v.w, m.point, { d: 0.2, z0: -t / 2 - 0.06, z1: -t / 2 + 0.2, st: m.trim, alt: m.band && m.stone, n: 3, feet: last ? v.s - v.a : 0 }); // prettier-ignore
        }
        if (H > a1 - 0.05) f.box(-W / 2 - 0.13, W / 2 + 0.13, a1 - 0.14, a1 + 0.14, -t / 2 - 0.13, -t / 2 + 0.1, { ...m.trim, course: 0, ...no, seed: h(j, q) }); // prettier-ignore
      }
      // feet on the corners
      if (!over)
        for (const e of [-1, 1]) {
          const y = min(H, lerp(y0, y1, 0.62));
          f.box(e * (W / 2 - 0.42) - 0.42, e * (W / 2 - 0.42) + 0.42, -0.8, y, -t / 2 - 0.5, -t / 2 + 0.05, {
            ...st,
            lay: true,
            ...no,
          });
          f.hex([[e * (W / 2 - 0.42) - 0.45, y, -t / 2 - 0.54], [e * (W / 2 - 0.42) + 0.45, y, -t / 2 - 0.54], [e * (W / 2 - 0.42) + 0.45, y, -t / 2], [e * (W / 2 - 0.42) - 0.45, y, -t / 2], [e * (W / 2 - 0.42) - 0.45, y + 0.1, -t / 2 - 0.54], [e * (W / 2 - 0.42) + 0.45, y + 0.1, -t / 2 - 0.54], [e * (W / 2 - 0.42) + 0.45, y + 0.75, -t / 2], [e * (W / 2 - 0.42) - 0.45, y + 0.75, -t / 2]], { ...m.trim, course: 0, ...no, seed: 0.3 }); // prettier-ignore
        }
      if (H >= y1 - 0.05 && (p.war || kind === 'teeth'))
        battlements(f, -W / 2, W / 2, y1, 0.6, M(p.war ?? p), q + at + k);
    }
    if (!over) solid(x - W / 2, x + W / 2, -0.8, H, z - W / 2, z + W / 2);
    if (H < y1 - 0.05) {
      // not finished: poles round the top, and a wheel that lifts stone
      if (built(p) < 1) scaffold(x, z, W, H);
      return;
    }
    if (p.war || kind === 'teeth') {
      b.box(x - W / 2 + 0.3, x + W / 2 - 0.3, y1 - 0.2, y1, z - W / 2 + 0.3, z + W / 2 - 0.3, {
        mat: IRON,
        ...no,
        seed: 0.3,
      });
      if (p.spired)
        b.block(x, y1, z, W * 0.5, 1.6, W * 0.5, { ...m.stone, course: 0.4, ...no, tx: 0.9, tz: 0.9 }); // what is left of the spire
      return;
    }
    const T = { mat: WOOD, seed: seedOf(p) };
    for (const e of [-1, 1]) for (const g of [-1, 1]) pinnacle(b, x + e * (W / 2 - 0.4), y1 + 0.1, z + g * (W / 2 - 0.4), 0.72, m); // prettier-ignore
    if (kind === 'spire') {
      const r = W / 2 - 0.35,
        L = W * lerp(1.7, 2.5, h(at + 5, 46)) * (over ? 0.68 : 1);
      lathe(b, x, z, [[r * 1.02, y1], [r * 0.96, y1 + 0.5], [r * 0.5, y1 + L * 0.5], [0.05, y1 + L]], { n: 8, flat: true, ...(m.band || h(3, 47) < 0.5 ? { ...m.stone, seed: seedOf(p) } : T), from: PI / 8, to: PI / 8 + 2 * PI }); // prettier-ignore
      if (m.skill > 0.6)
        for (let j = 0; j < 8; j++)
          for (let v = 0.12; v < 0.95; v += 0.11) {
            const g = PI / 8 + (j * PI) / 4,
              q = lerp(r, 0.05, v) + 0.06;
            fine.block(x + cos(g) * q, y1 + L * v, z + sin(g) * q, 0.2, 0.24, 0.2, { ...m.trim, course: 0, ...no, yaw: -g, tx: 0.4, tz: 0.4, dx: 0.12, seed: 0.3 }); // prettier-ignore
          }
      stick(b, [x, y1 + L - 0.2, z], [x, y1 + L + 1.2, z], 0.05, { mat: IRON, ...no });
      if (rec.sign && !p.war) sign(put(b, x, y1 + L + 0.9, z), rec.sign, 1.1, { mat: IRON, ...no });
    } else {
      b.block(x, y1, z, W + 0.5, W * 0.62 * m.steep, W + 0.5, {
        mat: WOOD,
        ...no,
        tx: 0.03,
        tz: 0.03,
        seed: seedOf(p),
      });
      if (rec.sign) sign(put(b, x, y1 + W * 0.62 * m.steep, z), rec.sign, 0.9, { mat: IRON, ...no });
    }
  }
  // ---- round towers at the corners of a castle, half sunk into it
  function drum(p, e, far, i) {
    const m = M(p),
      r = 2.5,
      x = e * (half + r * 0.72),
      z = far ? zc + r + 0.9 : z0 + 1,
      H = high(P.nave) + (p.up ?? 2.5) * (0.85 + 0.3 * h(i, 81)),
      n = 14;
    lathe(b, x, z, [[r + 0.55, -0.8], [r + 0.1, 1.9], [r, 2.1], [r, H - 0.7]], { n, ...stone(p, m) }); // prettier-ignore
    lathe(b, x, z, [[r, H - 0.75], [r + 0.42, H - 0.1], [r + 0.42, H + 0.7]], { n, ...m.stone, seed: seedOf(p) }); // prettier-ignore
    lathe(b, x, z, [[r + 0.42, H + 0.7], [r - 0.1, H + 0.7], [r - 0.12, H + 0.02]], { n, ...m.trim, course: 0 }); // prettier-ignore
    for (const y of [H * 0.45, H - 0.8]) lathe(b, x, z, [[r, y], [r + 0.12, y + 0.05], [r + 0.12, y + 0.22], [r, y + 0.3]], { n, ...m.trim, course: 0 }); // prettier-ignore
    solid(x - r * 0.8, x + r * 0.8, -0.8, H, z - r * 0.8, z + r * 0.8);
    for (let j = 0; j < 9; j++) {
      const a = (2 * PI * j) / 9,
        f = put(b, x + cos(a) * (r + 0.16), 0, z + sin(a) * (r + 0.16), Math.atan2(-cos(a), -sin(a)));
      if (!p.cap) f.box(-0.52, 0.52, H + 0.7, H + 1.6, -0.26, 0.26, { ...m.stone, ...no, seed: 0.37 });
      if (j % 2 && cos(a) * e > -0.3) {
        const y = 3 + 2.4 * (j % 3);
        f.box(-0.3, 0.3, y - 0.15, y + 1.55, 0.08, 0.2, { ...m.trim, course: 0, ...no, seed: h(j, 82) });
        f.box(-0.065, 0.065, y, y + 1.4, 0.05, 0.1, dark);
      }
      if (p.cap) b.block(x + cos(a) * (r + 0.1), H + 0.7, z + sin(a) * (r + 0.1), 0.2, 0.75, 0.2, w);
    }
    if (p.cap) {
      const L = r * 2.4 * m.steep;
      lathe(b, x, z, [[r + 0.8, H + 1.3], [r * 0.5, H + 1.4 + L * 0.5], [0.04, H + 1.4 + L]], { n, mat: WOOD, seed: seedOf(p) }); // prettier-ignore
      sheet(b, n, 1, (u, v) => [x + cos(2 * PI * u) * (r + 0.78) * v, H + 1.3, z + sin(2 * PI * u) * (r + 0.78) * v], () => [0, -1, 0], { mat: BURNT }); // prettier-ignore
      stick(b, [x, H + 1.2 + L, z], [x, H + 2.8 + L, z], 0.04, { mat: IRON, ...no });
    } else sheet(b, n, 1, (u, v) => [x + cos(2 * PI * u) * r * v, H + 0.04, z + sin(2 * PI * u) * r * v], () => [0, 1, 0], { mat: IRON }); // prettier-ignore
  }
  if (P.rounds) [-1, 1].forEach((e, i) => drum(P.rounds, e, true, i));
  function scaffold(x, z, W, H) {
    for (const e of [-1, 1])
      for (const g of [-1, 1]) {
        stick(b, [x + e * (W / 2 + 0.9), max(0, H - 7), z + g * (W / 2 + 0.9)], [x + e * (W / 2 + 0.9), H + 1.4, z + g * (W / 2 + 0.9)], 0.08); // prettier-ignore
        for (const y of [H - 4.4, H - 2, H + 0.3]) {
          stick(
            b,
            [x + e * (W / 2 + 0.9), y, z - (W / 2 + 1.2)],
            [x + e * (W / 2 + 0.9), y, z + W / 2 + 1.2],
            0.055,
          );
          stick(
            b,
            [x - (W / 2 + 1.2), y, z + g * (W / 2 + 0.9)],
            [x + W / 2 + 1.2, y, z + g * (W / 2 + 0.9)],
            0.055,
          );
        }
      }
    for (const e of [-1, 1]) b.box(x + e * (W / 2 + 0.55) - 0.35, x + e * (W / 2 + 0.55) + 0.35, H - 1.95, H - 1.9, z - W / 2 - 0.9, z + W / 2 + 0.9, w); // prettier-ignore
    stick(b, [x, H - 0.5, z], [x, H + 3.6, z], 0.12);
    stick(b, [x, H + 3.2, z], [x + W * 0.75, H + 4.3, z], 0.09);
    stick(b, [x + W * 0.75, H + 4.2, z], [x + W * 0.75, H - 1, z], 0.02);
    b.block(x + W * 0.75, H - 1.6, z, 0.7, 0.5, 0.5, { ...N.trim, course: 0, ...no });
  }
  function dome(p, zm, H) {
    const m = M(p),
      r = half + 0.35,
      D = 2.6,
      n = 12,
      T = stone(p, m);
    if (built(p) < 0.5) return;
    b.block(0, H - 0.1, zm, S.nave + 1.2, 0.9, S.nave + 1.2, { ...T, course: 0.4, ...no });
    for (let i = 0; i < n; i++) {
      const a = (2 * PI * (i + 0.5)) / n,
        q = r * cos(PI / n),
        yaw = Math.atan2(-cos(a), -sin(a)),
        f = put(b, cos(a) * q, 0, zm + sin(a) * q, yaw),
        u = put(inside, cos(a) * q, 0, zm + sin(a) * q, yaw),
        L = 2 * r * sin(PI / n),
        v = hole(0, L * 0.45, H + 1.2, H + D - 0.55, m.point, 3);
      wall(f, {
        x0: -L / 2 - 0.05,
        x1: L / 2 + 0.05,
        y0: H + 0.7,
        y1: H + 0.8 + D,
        t: 0.55,
        st: T,
        holes: [v],
      });
      window_(f, u, v, { m, t: 0.55, fill: fillOf(p, i, 48), by: who(p), seed: h(i, 49), sober: true });
      stick(f, [L / 2, H + 0.8, -0.35], [L / 2, H + D + 0.7, -0.35], 0.16, {
        ...m.trim,
        course: 0,
        ...no,
        thin: 1,
      });
      f.box(-L / 2 - 0.1, L / 2 + 0.1, H + D + 0.65, H + D + 0.95, -0.5, 0.3, {
        ...m.trim,
        course: 0,
        ...no,
        seed: h(i, 50),
      });
    }
    if (built(p) < 0.95) return scaffold(0, zm, S.nave, H + D);
    const Y = H + D + 0.9,
      up = 1 + 0.35 * m.point,
      line = [0, 1, 2, 3, 4, 5, 6].map(i => [
        r * cos((i / 6) * PI * 0.47),
        Y + r * up * sin((i / 6) * PI * 0.5),
      ]);
    lathe(b, 0, zm, line, { n: 16, mat: h(4, 51) < 0.5 ? IRON : WOOD, seed: 0.35 });
    sheet(inside, 16, 5, (u, v) => { const a = (v * PI) / 2; return [cos(2 * PI * u) * (r - 0.4) * cos(a), Y + (r * up - 0.4) * sin(a), zm + sin(2 * PI * u) * (r - 0.4) * cos(a)]; }, q => [-q[0], -1, zm - q[2]], { mat: DAUB, course: 0.6 }); // prettier-ignore
    for (let i = 0; i < 8; i++)
      for (let j = 1; j < line.length; j++) {
        const a = (PI * i) / 4,
          q = l => [cos(a) * (l[0] + 0.04), l[1] + 0.04, zm + sin(a) * (l[0] + 0.04)];
        stick(b, q(line[j - 1]), q(line[j]), 0.1, { ...m.trim, course: 0, ...no, thin: 1, seed: 0.3 });
      }
    const y = line.at(-1)[1];
    lathe(b, 0, zm, [[0.75, y - 0.1], [0.65, y + 1.5], [0.85, y + 1.6], [0.5, y + 2.2], [0, y + 2.8]], { n: 8, ...m.trim, course: 0 }); // prettier-ignore
    if (rec.sign) sign(put(b, 0, y + 2.8, zm), rec.sign, 1.3, { mat: IRON, ...no });
  }

  // ---- the front: the great door in its nest of arches, the round window, a gable, and two towers if they were ever finished
  {
    const p = P.front ?? P.nave,
      m = M(p),
      t = m.thick,
      st = stone(p, m),
      H = high(P.nave),
      zf = P.towers ? 0.9 : z0,
      D = 2.1,
      dh = 2.7,
      o = put(b, 0, 0, zf),
      u = put(inside, 0, 0, zf),
      r = p.war ? 0 : (half + N.thick / 2) * N.steep * 1.15 + 0.5,
      top = H * min(1, built(p) * 1.4),
      E = eye(0, H * 0.755, min(2.2, half * 0.52), 7),
      pt = min(m.point, 0.5), // a broad arch cannot be as sharp as a narrow one, or it reaches the window over it
      step = 0.44,
      mid = E.y - E.r - 0.5,
      X = half + (P.towers ? 0 : N.thick / 2 + 0.1);
    wall(o, { x0: -X, x1: X, y0: -0.6, y1: mid, t, st, holes: [hole(0, D, 0, dh, pt, 5)], high: top });
    wall(o, { x0: -X, x1: X, y0: mid, y1: x => H + (p.war ? 0 : r * cap(1 - abs(x) / (X + 0.3))), t, st, holes: narrow(p) ? [] : [E], cuts: [0], high: built(p) < 1 ? top : 1e9 }); // prettier-ignore
    if (narrow(p)) slits(o, u, 0, mid, H, t, m, 2);
    else if (top > E.y + E.r) {
      window_(o, u, E, { m: how(p), t, fill: fillOf(p, 0, 52), by: who(p), seed: h(1, 53) });
      hoop(o, 0, E.y, -t / 2, E.r + 0.42, 0.42, 0.26, 18, { ...m.trim, course: 0, ...no });
    }
    // one arch inside the other, each a little further out, on thin columns
    const n = 2 + round(m.skill * 2);
    for (let i = 0; i < n; i++) {
      const W = D + 0.1 + i * step,
        z = -t / 2 - 0.05 - i * 0.24;
      stones(o, 0, dh, W, pt, {
        d: step / 2 + 0.01,
        z0: z - 0.24,
        z1: z + 0.12,
        st: m.trim,
        alt: (m.band || i % 2) && m.stone,
        n: 5,
      });
      for (const e of [-1, 1]) {
        const x = e * (W / 2 + 0.11);
        lathe(b, x, zf + z - 0.08, [[0.12, 0], [0.085, 0.25], [0.08, dh - 0.35], [0.13, dh - 0.02]], { n: 7, ...m.trim, seed: 0.2 + 0.1 * i }); // prettier-ignore
        o.box(x - 0.13, x + 0.13, -0.3, 0.12, z - 0.26, z + 0.1, { ...m.trim, course: 0, ...no });
      }
    }
    const deep = t / 2 + 0.05 + n * 0.24,
      Wo = D + n * step + 0.6,
      ga = dh + rise(Wo, pt) + 0.1;
    for (const e of [-1, 1]) o.box(min(e * (Wo / 2 - 0.35), e * (Wo / 2 + 0.35)), max(e * (Wo / 2 - 0.35), e * (Wo / 2 + 0.35)), -0.5, dh + 0.2, -deep, 0, { ...st, lay: true, ...no }); // prettier-ignore
    const g = [[-Wo / 2 - 0.4, dh + 0.2], [0, ga + 0.75]]; // prettier-ignore
    for (const e of [-1, 1]) {
      const q = [[e * -g[0][0], g[0][1], -deep - 0.12], [0, g[1][1], -deep - 0.12], [0, g[1][1], -deep + 0.22], [e * -g[0][0], g[0][1], -deep + 0.22]]; // prettier-ignore
      o.hex([...q, ...q.map(v => [v[0], v[1] + 0.24, v[2]])], { ...m.trim, course: 0, ...no, seed: 0.3 });
      // what fills the corner between the arch and its little roof
      const l = curve(Wo - 0.1, pt, 5).filter(v => v[0] * e >= -1e-6);
      for (let j = 1; j < l.length; j++) {
        const [a, c] = [l[j - 1], l[j]],
          y = x => lerp(g[1][1], g[0][1], abs(x) / (Wo / 2 + 0.4));
        o.hex([[a[0], dh + a[1], -deep], [c[0], dh + c[1], -deep], [c[0], dh + c[1], -t / 2], [a[0], dh + a[1], -t / 2], [a[0], max(dh + a[1], y(a[0])), -deep], [c[0], max(dh + c[1], y(c[0])), -deep], [c[0], max(dh + c[1], y(c[0])), -t / 2], [a[0], max(dh + a[1], y(a[0])), -t / 2]], { ...st, lay: true, ...no }); // prettier-ignore
      }
    }
    if (rec.sign && rec.use !== 'castle')
      sign(put(o, 0, E.y + E.r + 1.1, -t / 2 - 0.12), rec.sign, 1.4, { ...m.trim, course: 0, ...no });
    for (const e of [-1, 1])
      solid(min((e * D) / 2, e * X), max((e * D) / 2, e * X), -0.5, 9, zf - deep, zf + t / 2);
    solid(-X, X, dh + 0.6, H, zf - t / 2, zf + t / 2);
    // a row of whoever ruled while it was built, each in a little house of stone
    const K = rec.kings ?? [];
    if (top > S.low + 3 && m.skill > 0.25) {
      const l = [];
      for (const e of [-1, 1]) {
        const c = P.towers
          ? max(half + S.tower / 2 - 0.1, side + N.thick / 2 - S.tower / 2 + 0.4)
          : half - 0.2;
        for (const d of P.towers ? [-1.05, 0, 1.05] : [0])
          l.push([e * c + d, P.towers ? 0 : zf - t / 2 + 0.02]);
      }
      l.sort((a, c) => a[0] - c[0]).forEach(([x, z], i) =>
        niche(x, S.low - 1, z, m, K.length > i ? K[i] : null, i),
      );
    }
    if (!P.towers && !p.war && built(p) === 1)
      for (const e of [-1, 1]) pinnacle(b, e * (X - 0.4), H + 0.1, zf, 1, m);
    if (p.war) {
      // the great door is half walled up, with a grating that comes down
      const W = M(p.war);
      for (const e of [-1, 1]) o.box(min(e * 0.75, (e * D) / 2), max(e * 0.75, (e * D) / 2), 0, dh, -0.2, t / 2, { ...W.stone, lay: true, ...no, seed: 0.6 }); // prettier-ignore
      o.box(-D / 2, D / 2, 2.3, dh + rise(D, m.point) + 0.05, -0.2, t / 2 - 0.02, {
        ...W.stone,
        lay: true,
        ...no,
        seed: 0.6,
      });
      for (let i = 0; i < 6; i++)
        o.box(-0.7 + i * 0.28 - 0.03, -0.7 + i * 0.28 + 0.03, 1.75, 2.9, -0.32, -0.26, { mat: IRON, ...no });
      battlements(o, -X, X, H, 0.6, W, 60 + k);
    } else {
      // two leaves, standing open
      for (const e of [-1, 1]) o.block(e * (D / 2 - 0.02), 0, t / 2 + 0.45, 0.12, dh + 0.1, 0.98, { mat: WOOD, ...no, yaw: e * 0.12, seed: 0.5 }); // prettier-ignore
    }
    if (P.towers) {
      const q = P.towers,
        W = S.tower,
        x = max(half + W / 2 - 0.1, side + N.thick / 2 - W / 2 + 0.4);
      [-1, 1].forEach((e, i) => {
        const o2 = { ...q, ...(q.each?.[i] ?? {}) };
        tower(o2, e * x, W / 2, W, 0, H + (o2.up ?? 6), false, 100 + i * 10);
      });
    }
  }

  // A place for a statue on a wall that looks to -z: a foot, two thin columns, a pointed roof, and dark behind.
  function niche(x, y, z, m, q, i) {
    const f = put(b, x, y, z),
      T = { ...m.trim, course: 0, ...no };
    f.box(-0.44, 0.44, 0.1, 2.3, -0.1, 0.02, { ...m.stone, course: 0, ...no, seed: 0.05 });
    f.hex([[-0.2, -0.55, -0.12], [0.2, -0.55, -0.12], [0.2, -0.55, 0.05], [-0.2, -0.55, 0.05], [-0.46, 0, -0.62], [0.46, 0, -0.62], [0.46, 0, 0.05], [-0.46, 0, 0.05]], { ...T, seed: 0.4 }); // prettier-ignore
    f.box(-0.52, 0.52, 0, 0.12, -0.68, 0.05, { ...T, seed: 0.5 });
    for (const e of [-1, 1]) {
      f.box(e * 0.45 - 0.05, e * 0.45 + 0.05, 0.12, 1.95, -0.6, -0.5, { ...T, seed: 0.3 });
      f.box(e * 0.45 - 0.07, e * 0.45 + 0.07, 1.95, 2.05, -0.62, -0.02, { ...T, seed: 0.6 });
    }
    stones(f, 0, 1.95, 0.84, m.point, { d: 0.13, z0: -0.62, z1: -0.02, st: T, n: 2 });
    const top = 1.95 + rise(0.84, m.point);
    f.hex([[-0.6, 2.0, -0.66], [0.6, 2.0, -0.66], [0.6, 2.0, -0.02], [-0.6, 2.0, -0.02], [-0.02, top + 0.65, -0.66], [0.02, top + 0.65, -0.66], [0.02, top + 0.65, -0.02], [-0.02, top + 0.65, -0.02]].map(v => [v[0], v[1] + 0.1, v[2] + (v[1] > 2.1 ? 0.06 : 0.12)]), { ...T, seed: 0.7 }); // prettier-ignore
    if (q) person(fine, q, { x, y: y + 0.12, z: z - 0.32, s: 0.88, years: q.years ?? 60, fine: 0.5 });
  }

  // ---- inside
  const T = { ...N.trim, course: 0, ...no },
    altar = P.choir ? z2 - 0.4 : z1 - 2.2,
    gone = max(lost(P.nave), rec.empty ?? 0);
  if (rec.use === 'church') {
    for (let i = 0; i < 3; i++) inside.box(-half + 0.8 + i * 0.4, half - 0.8 - i * 0.4, 0.02 + i * 0.16, 0.18 + i * 0.16, altar - 1.8 + i * 0.5, altar + 2.4, { ...N.trim, course: 0.6, ...no, seed: 0.3 }); // prettier-ignore
    solid(-half + 0.8, half - 0.8, 0, 0.5, altar - 0.8, altar + 2.4);
    inside.block(0, 0.5, altar, 2.8, 0.95, 1.05, { ...T, seed: 0.4 });
    inside.block(0, 1.45, altar, 3.1, 0.16, 1.25, { ...T, seed: 0.5 });
    inside.block(0, 1.615, altar, 1, 0.014, 1.27, rag(5));
    solid(-1.5, 1.5, 0, 1.5, altar - 0.6, altar + 0.6);
    if (rec.sign) {
      // in iron, hung before the middle window, so that at the hour it was built for its shadow lies among those who pray
      const y = 5.6,
        top = high(P.choir ?? P.nave) - 1.2;
      sign(put(inside, 0, y, altar + 1.2), rec.sign, 1.5, { mat: IRON, ...no });
      for (const e of [-1, 1])
        stick(inside, [e * 0.5, y + 1.3, altar + 1.2], [e * 0.5, top, altar + 1.2], 0.015, {
          mat: IRON,
          ...no,
        });
      stick(inside, [-0.6, y + 1.32, altar + 1.2], [0.6, y + 1.32, altar + 1.2], 0.03, { mat: IRON, ...no });
    }
    for (const x of [-1.2, -0.7, 0.7, 1.2]) candle(x, 1.61, altar, 0.3 + 0.12 * abs(x));
    for (const x of [-2.4, 2.4]) {
      stick(inside, [x, 0.3, altar - 1.6], [x, 1.7, altar - 1.6], 0.045, { mat: IRON, ...no });
      candle(x, 1.7, altar - 1.6, 0.4);
    }
    for (const q of pews(rec)) {
      if (hash(round(q.z * 7), q.x > 0 ? 1 : 0, 1912) < gone) continue;
      solid(q.x - q.w / 2, q.x + q.w / 2, 0, 0.9, q.z - 0.28, q.z + 0.16);
      inside.block(q.x, 0.42, q.z, q.w, 0.08, 0.36, w);
      inside.block(q.x, 0.55, q.z + (q.back ?? -0.24), q.w, 0.42, 0.05, { ...w, pitch: 0.08 });
      for (const e of [-1, 1]) inside.block(q.x + (e * q.w) / 2, 0, q.z - 0.05, 0.08, 1.02, 0.5, w);
    }
    // cloths that hang between the piers, from those who paid
    if (aisled && gone < 0.4)
      for (let i = 1; i < S.bays; i += 2)
        for (const e of [-1, 1]) inside.block(e * (half - N.thick / 2 - 0.08), S.low + 0.2 - 2.6 + 1.4, z0 + i * B, 0.03, 2.4, 0.9, rag(floor(h(i, e + 54) * 14))); // prettier-ignore
  } else if (rec.use === 'castle') {
    // a hall now: long tables, a high seat where the altar was, and racks along the walls
    for (const e of [-1, 1])
      for (let z = z0 + 3; z < z1 - 3; z += 4.4) {
        inside.block(e * 1.9, 0.72, z + 1.5, 1, 0.09, 3.6, w);
        for (const g of [0.2, 2.8]) inside.block(e * 1.9, 0, z + g, 0.8, 0.72, 0.12, w);
        for (const g of [-0.85, 0.85]) inside.block(e * 1.9 + g, 0.4, z + 1.5, 0.32, 0.07, 3.4, w);
        solid(e * 1.9 - 0.5, e * 1.9 + 0.5, 0, 0.8, z - 0.3, z + 3.3);
      }
    inside.box(-half + 1, half - 1, 0.02, 0.4, altar - 1.5, altar + 2, { ...N.trim, course: 0.6, ...no });
    solid(-half + 1, half - 1, 0, 0.4, altar - 1.5, altar + 2);
    inside.block(0, 0.4, altar + 0.8, 1.2, 0.5, 0.9, { ...w, mat: WOOD });
    inside.block(0, 0.9, altar + 1.2, 1.2, 1.9, 0.12, { mat: WOOD, ...no, tx: 0.7 });
    for (const e of [-1, 1]) inside.block(e * 0.6, 0.9, altar + 0.8, 0.12, 0.35, 0.9, w);
    for (const e of [-1, 1]) for (let i = 0; i < S.bays; i++) inside.block(e * (half - N.thick / 2 - 0.05), S.low + 0.6, z0 + (i + 0.5) * B, 0.03, 2.8, 1.3, rag(rec.dye ?? 1, { glyph: 1 + (rec.folk ?? 0) })); // prettier-ignore
  }
  function candle(x, y, z, l) {
    if (gone > 0.5) return;
    inside.block(x, y, z, 0.07, l, 0.07, { mat: DAUB, course: 1, ...no });
    if (lit) inside.block(x, y + l, z, 0.03, 0.09, 0.03, { mat: GLOW, ...no, tx: 0.2, tz: 0.2 });
  }
  // what has come down lies where it fell
  for (const [p, a, c] of [
    [P.nave, z0, z1],
    [P.choir, zc, end],
  ]) {
    // prettier-ignore
    const n = p ? round(lost(p) * 60) : 0;
    for (let i = 0; i < n; i++) {
      const s = 0.25 + 0.7 * h(i, 55) ** 2,
        x = (h(i, 56) - 0.5) * 2 * (half - 0.8);
      b.block(x + (abs(x) < 0.9 ? 1.6 : 0), 0, lerp(a + 1, c - 1, h(i, 57)), s * 1.3, s * 0.8, s, { ...M(p).trim, course: 0, solid: s > 0.5, yaw: 6 * h(i, 58), pitch: 0.4 * (h(i, 59) - 0.5), roll: 0.4 * (h(i, 60) - 0.5) }); // prettier-ignore
    }
  }
  // the roof as something that keeps the rain off
  if (lost(P.nave) < 0.3 && built(P.nave) === 1) {
    const l = (x0, x1, y, a, c) => solid(x0, x1, y, y + 0.3, a, c);
    l(-half, half, high(P.nave) - 0.4, z0, zc);
    if (aisled)
      for (const e of [-1, 1]) l(min(e * half, e * side), max(e * half, e * side), S.low - 0.1, z0, z1);
    if (P.transept) l(-wing, wing, high(P.transept) - 0.4, z1, zc);
    if (P.choir) l(-half, half, high(P.choir) - 0.4, zc, end - 0.8);
  }
  return b;
}
// How dark it is within, for light.js: the middle of the room and half its size, its door, and where candles burn.
export function hallOf(rec) {
  const { S, side, z0, z2, zc, end, wing } = plan(rec),
    H = max(...['nave', 'choir', 'transept'].map(k => rec.parts[k]?.high ?? 0), S.high),
    altar = rec.parts.choir ? z2 - 0.4 : zc - 2.2;
  return {
    c: [0, H / 2, end / 2 + 0.3],
    h: [max(side, rec.parts.transept ? wing : 0) + 0.2, H / 2 + 0.2, end / 2 - 0.2],
    mouth: [0, 1.6, z0],
    lamps: rec.use === 'church' ? [[0, 2.6, altar - 0.3, 1.1], [-2.4, 2.4, altar - 1.6, 0.5], [2.4, 2.4, altar - 1.6, 0.5]] : [], // prettier-ignore
    dark: 0.62,
  };
}
// Benches, on both sides of the way to the altar: { x, z, w }.
export function pews(rec) {
  const { S, half, z0, z1 } = plan(rec),
    l = [];
  for (let z = z0 + 3.2; z < z1 - 1.6; z += 1.5)
    for (const e of [-1, 1]) l.push({ x: (e * (half - 0.4 + 0.9)) / 2, z, w: half - 2 + (S.nave - 8) * 0.2 });
  return l;
}
