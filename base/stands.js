// A gallery where people look down on something: a floor on posts, a rail, a roof over it. Nobody ever built one of these in one go. Each stretch from post to post
// was put up by whoever had the wood that year, so each has a roof of its own at a height of its own, a rail of its own, boards as long as they came; what broke
// was mended with something else, and where there was money a stretch was built further out than the rest.
//   gallery(b, { x, z, yaw, posts, ... })   b: a Mason. In its own frame u runs along it, v from the posts (0) back to the wall behind, and -v is what one looks at.
//     posts: where they stand along u, at least two; up: the floor; top: the roof over the posts; deep: from the posts to the wall; k: which of its kind;
//     dry: it never rains there, so cloth over it and not straw; dye; out: { which stretch: how far it stands out }; high: { which stretch: how much higher };
//     corner: [whether there is a post at the first, at the last], where two galleries share one
// What is walked on and bumped into is level and straight, whatever it looks like.
import { THATCH, STONE, WOOD, STRAW, IRON } from './stuff.js';
import { hash } from './random.js';
import { put, stick, rag } from './goods.js';
import { awning } from './awning.js';
import { board, prop } from './handmade.js';
import { patch } from './patches.js';

const { PI, sin, cos, abs, min, max, floor, round, hypot, atan2 } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  mix = (a, b, t) => a + (b - a) * t;

export function gallery(
  b,
  {
    x,
    z,
    yaw = 0,
    posts,
    up = 3.3,
    top = 6.1,
    deep = 3.5,
    k = 0.4,
    dry = false,
    dye = 3,
    out = {},
    high = {},
    corner = [true, true],
  },
) {
  const o = put(b, x, 0, z, yaw),
    id = floor(k * 7919) + round(x * 31 + z * 17),
    q = (i, j) => hash(id + i * 211, j, 2963),
    off = (i, j, by) => (q(i, j) - 0.5) * 2 * by,
    n = posts.length - 1,
    // what each stretch is like
    bays = Array.from({ length: n }, (_, i) => {
      const wide = posts[i + 1] - posts[i],
        lift = (high[i] ?? 0) + mix(-0.1, 0.34, q(i, 1));
      return {
        i,
        u0: posts[i],
        u1: posts[i + 1],
        mid: (posts[i] + posts[i + 1]) / 2,
        wide,
        out: out[i] ?? 0,
        // the roof: low over what one looks at, higher at the wall; one end of it has gone down
        front: top + 0.1 + lift,
        back: top + 0.62 + lift * 0.6,
        tip: off(i, 2, 0.11),
        sag: 0.1 + 0.16 * q(i, 3),
        roof: q(i, 4) < (dry ? 0.75 : 0.66) ? (dry ? 'cloth' : 'straw') : 'boards',
        rail: ['bars', 'cross', 'bars', 'planks', 'poles'][floor(q(i, 5) * 4.99)],
      };
    }),
    // one stretch has lost most of its roof and nobody has been up yet; never the best one
    lost = floor(q(0, 6) * n);
  if (!high[lost] && !out[lost] && n > 2) bays[lost].roof = 'bare';
  // no two alike beside each other
  for (let i = 1; i < n; i++) if (bays[i].rail === bays[i - 1].rail) bays[i].rail = bays[i].rail === 'bars' ? 'cross' : 'bars'; // prettier-ignore
  const over = (t, u, v) => {
    const s = (u - t.u0) / t.wide,
      r = (v + 0.5) / (deep + 0.8);
    return (
      mix(t.front, t.back, r) + t.tip * (2 * s - 1) - t.sag * max(0, 1 - (2 * s - 1) ** 2) * (1 - 0.4 * r)
    );
  };

  // ---- the posts
  posts.forEach((u, j) => {
    if ((j === 0 && !corner[0]) || (j === n && !corner[1])) return;
    const Q = m => q(40 + j, m),
      by = bays.filter(t => t.i === j || t.i === j - 1),
      tall = max(...by.map(t => over(t, min(t.u1, max(t.u0, u)), 0))),
      a = 0.56 + 0.16 * Q(1),
      r = 0.26 + 0.1 * Q(2),
      foot = 0.34 + 0.3 * Q(3);
    o.block(u, 0, 0, a, foot, a, { mat: STONE, seed: Q(4), tx: 0.86, tz: 0.86, yaw: 0.2 * (Q(5) - 0.5) });
    if (Q(6) < 0.3) o.round([u, foot, 0], [u + 0.06 * (Q(7) - 0.5), up - 0.2, 0], r * 0.62, r * 0.5, { mat: WOOD, seed: Q(8), caps: 0 }, 9); // a trunk with the bark off
    else o.block(u, foot, 0, r, up - 0.2 - foot, r, { ...w, seed: Q(8), tx: 0.88, tz: 0.88, dx: 0.07 * (Q(7) - 0.5) }); // prettier-ignore
    o.solidOnly([0.2, up - 0.3].flatMap(y => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, f]) => [u + e * 0.15, y, f * 0.15]))); // prettier-ignore
    o.block(u + 0.1 * (Q(9) - 0.5), up - 0.47, 0, 0.72 + 0.4 * Q(10), 0.2 + 0.07 * Q(11), 0.3 + 0.06 * Q(12), { ...w, seed: Q(13), roll: 0.05 * (Q(14) - 0.5) }); // prettier-ignore
    // on from there to the roof, thinner, and not quite over the one below
    stick(o, [u + 0.05 * (Q(15) - 0.5), up - 0.1, 0.02], [u + 0.16 * (Q(16) - 0.5), tall - 0.02, 0.06 * (Q(17) - 0.5)], 0.07 + 0.035 * Q(18), { ...w, seed: Q(19) }); // prettier-ignore
    // at the wall a short one
    stick(o, [u, up + 1, deep - 0.05], [u + 0.1 * (Q(20) - 0.5), max(...by.map(t => over(t, u, deep))) - 0.03, deep - 0.05], 0.08, { ...w, seed: Q(21) }); // prettier-ignore
    if (Q(22) < 0.34) {
      // it has begun to lean, and somebody has seen to that
      const e = Q(23) < 0.5 ? -1 : 1;
      if (j + e >= 0 && j + e <= n) prop(o, [u + e * 0.95, 0, 0.25], [u + e * 0.1, up - 0.55, 0.05], 0.06);
    }
  });

  for (const t of bays) {
    const { i, u0, u1, mid, wide } = t,
      Q = m => q(i, m),
      f = -t.out; // where its edge is
    // ---- the floor: level to walk on, its boards as long as they came, a few with nothing beside them
    o.solidOnly([up - 0.22, up].flatMap(y => [[u0, f], [u1, f], [u1, deep], [u0, deep]].map(([a, c]) => [a, y, c]))); // prettier-ignore
    o.box(u0, u1, up - 0.2, up - 0.06, 0.55, deep, { ...w, seed: Q(10) });
    for (let u = u0, j = 0; u < u1 - 0.06 && j < 24; j++) {
      const h = m => q(i, 100 + j * 7 + m),
        a = min(u1 - u, 0.2 + 0.24 * h(0)),
        long = 0.07 + 0.24 * h(1) ** 2,
        gap = h(2) < 0.06;
      if (!gap) o.box(u + 0.006, u + a - 0.006, up - 0.075, up - 0.012 + 0.018 * h(3), f - long, h(5) < 0.5 ? 1.15 : 0.8, { ...w, seed: h(4), course: h(5) < 0.12 ? 0.8 : 0 }); // prettier-ignore
      u += a;
    }
    o.box(u0, u1, up - 0.06, up - 0.01, 0.78, deep, { ...w, seed: Q(11), big: true });
    // joists, whose ends show under it
    for (let j = 0, m = round(wide / 0.85); j < m; j++) o.block(u0 + ((j + 0.5 + 0.3 * (q(i, 300 + j) - 0.5)) * wide) / m, up - 0.24, (f + deep) / 2 - 0.1 - 0.12 * q(i, 310 + j), 0.12, 0.16, deep - f + 0.1, { ...w, seed: q(i, 320 + j) }); // prettier-ignore
    // the beam it rests on: hewn from one tree, so thicker at one end, and laid past the post because it was too long
    const beam = (c, a0, a1, m) => o.bend(([a, y, d]) => [a, y - 0.07 * sin((PI * (a - u0)) / wide), d + 0.03 * sin(a * 1.3 + m)], e => e.block((a0 + a1) / 2, up - 0.45 - 0.05 * Q(m), c, a1 - a0, 0.23 + 0.06 * Q(m + 1), 0.24, { ...w, seed: Q(m + 2), roll: off(i, m + 3, 0.012) })); // prettier-ignore
    beam(0.04 * (i % 2 ? 1 : -1), u0 - 0.1 - 0.25 * Q(12), u1 + 0.1 + 0.25 * Q(13), 14);
    if (t.out) {
      // the stretch that stands out: its own beam, held up from the posts by arms of crooked timber
      beam(f + 0.1, u0 - 0.06, u1 + 0.06, 20);
      for (const [u, e] of [
        [u0, 1],
        [mid - 0.1, 1],
        [u1, -1],
      ]) {
        // prettier-ignore
        if (u !== mid - 0.1) stick(o, [u + e * 0.04, up - 1.35, -0.08], [u + e * 0.12, up - 0.4, f + 0.14], 0.085, { ...w, seed: Q(25) }); // prettier-ignore
        o.box(u + e * 0.12 - 0.08, u + e * 0.12 + 0.08, up - 0.42, up - 0.24, f - 0.16, 0.3, {
          ...w,
          seed: Q(26),
        });
      }
    }
    // its colour: cloth hung in swags, or paint where paint has held
    const face = (t.out ? f + 0.1 : 0) - 0.15;
    if (Q(27) < 0.5 || t.out)
      for (let j = 0, m = max(1, round(wide / 2.2)); j < m; j++) {
        const a = u0 + 0.12 + ((wide - 0.24) * j) / m,
          l = (wide - 0.24) / m,
          low = 0.2 + 0.16 * q(i, 330 + j),
          droop = s => low * (1 - (2 * s - 1) ** 2);
        o.sheet((s, c) => [a + s * l, up - 0.16 - 0.04 * sin(s * 9 + j) - droop(s) * (0.35 + 0.65 * c) - 0.24 * c * (0.45 + 0.55 * sin(PI * s)), face - 0.03 - 0.05 * sin(PI * s) * (1 - c * 0.5)], 8, 3, { ...rag(j % 2 ? 5 : dye), seed: q(i, 340 + j), w: l, h: 0.4 }); // prettier-ignore
      }
    else
      for (let u = u0 + 0.3 * Q(28), j = 0; u < u1 - 0.3 && j < 9; j++) {
        const l = min(u1 - u, 0.5 + 1.5 * q(i, 350 + j)),
          sink = 0.07 * sin((PI * (u + l / 2 - u0)) / wide);
        if (q(i, 360 + j) > 0.22) o.block(u + l / 2, up - 0.37 - sink, face + 0.018, l * 0.97, 0.1 + 0.03 * q(i, 370 + j), 0.014, { ...rag(dye), seed: q(i, 380 + j), roll: off(i, 390 + j, 0.02) }); // prettier-ignore
        u += l + 0.04;
      }

    // ---- the rail
    const sides = t.out ? [[u0, 0, u0, f], [u0, f, u1, f], [u1, f, u1, 0]] : [[u0, 0, u1, 0]]; // prettier-ignore
    for (const [s, [a, c, a1, c1]] of sides.entries()) railing(o, a, c, a1, c1, up, t.rail, m => q(i, 400 + s * 130 + m), dye); // prettier-ignore

    // ---- the roof
    roof(b, o, t, { over, deep, dye, dry, q: m => q(i, 800 + m) });
  }
  return b;
}

// Cloth hung over the edge: from (0, 0) down h, w wide, looking to -v; it has folds, and its hem has seen better days.
export const drape = (o, w, h, k, dye) => {
  const a = 6 * hash(floor(k * 7919), 1, 2971),
    c = hash(floor(k * 7919), 2, 2971) - 0.5;
  o.sheet((s, t) => [(s - 0.5) * w * (1 - 0.05 * t) + 0.05 * c * t, -h * t * (1 + 0.06 * sin(s * 7 + a) + 0.1 * c * (s - 0.5)), -0.05 * sin(s * 13 + a) * (0.25 + t) - 0.03 * t], 10, 3, { ...rag(dye), seed: k, w, h }); // prettier-ignore
};
// One stretch of rail from (a, c) to (a1, c1), in the way of whoever made it, with what has happened to it since.
// kept: by somebody who has people to see to it, so nothing is patched
export function railing(o, a, c, a1, c1, up, kind, Q, dye, kept = false) {
  const L = hypot(a1 - a, c1 - c),
    r = put(o, (a + a1) / 2, up, (c + c1) / 2, atan2(c - c1, a1 - a)),
    h0 = 0.9 + 0.1 * Q(0),
    h1 = 0.9 + 0.1 * Q(1),
    sag = 0.05 * Q(2) * min(1, L / 3),
    at = u => mix(h0, h1, u / L + 0.5) - sag * (1 - ((2 * u) / L) ** 2);
  r.solidOnly([0, 1].flatMap(y => [[-L / 2, -0.07], [L / 2, -0.07], [L / 2, 0.07], [-L / 2, 0.07]].map(([u, v]) => [u, y, v]))); // prettier-ignore
  const along = (y, t, e, m) => {
    const n = max(1, round(L / 1.5));
    for (let i = 0; i < n; i++) {
      const [s, q] = [i, i + 1].map(j => (j / n - 0.5) * L);
      stick(r, [s - e, y(s), 0], [q + e, y(q), 0], t, { ...w, seed: Q(m), thin: 0.92 });
    }
  };
  along(at, kind === 'poles' ? 0.045 : 0.055, 0.03 + 0.1 * Q(3), 4);
  if (kind === 'bars') {
    along(() => 0.13, 0.035, 0, 5);
    const n = max(2, round(L / 0.5));
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5 + 0.3 * (Q(10 + i) - 0.5)) / n - 0.5) * L;
      if (Q(30 + i) < 0.1) continue; // somebody leant on it
      const m = Q(50 + i) < 0.1 ? 0.16 : 0.02;
      r.block(u, 0.1, 0, 0.05 + 0.02 * Q(70 + i), at(u) - 0.1, 0.05, { ...w, seed: Q(90 + i), dx: m * (Q(70 + i) - 0.5) * 3, course: Q(50 + i) > 0.9 ? 0.85 : 0 }); // prettier-ignore
    }
  } else if (kind === 'cross') {
    const n = max(1, round(L / 1.45));
    for (let i = 0; i < n; i++) {
      const [s, q] = [i, i + 1].map(j => (j / n - 0.5) * L);
      if (i) r.block(s, 0, 0, 0.09, at(s), 0.09, { ...w, seed: Q(10 + i) });
      stick(r, [s + 0.05, 0.08, 0.025], [q - 0.05, at(q) - 0.05, 0.025], 0.032, { ...w, seed: Q(20 + i) });
      if (Q(30 + i) > 0.18) stick(r, [s + 0.05, at(s) - 0.05, -0.025], [q - 0.05, 0.08, -0.025], 0.032, { ...w, seed: Q(40 + i) }); // prettier-ignore
    }
  } else if (kind === 'planks') {
    for (let u = -L / 2, i = 0; u < L / 2 - 0.05 && i < 26; i++) {
      const a2 = min(L / 2 - u, 0.17 + 0.16 * Q(10 + i));
      if (Q(40 + i) > 0.07) r.block(u + a2 / 2, 0.02 + 0.06 * Q(70 + i), -0.04, a2 - 0.014, 0.68 + 0.36 * Q(100 + i) ** 2, 0.028, { ...w, seed: Q(20 + i), roll: 0.02 * (Q(60 + i) - 0.5), course: Q(50 + i) < 0.12 ? 0.9 : 0 }); // prettier-ignore
      u += a2;
    }
  } else {
    // thin poles one above the other, tied to uprights
    for (const y of [0.3, 0.6]) along(u => y * at(u) + 0.05 * sin(u * 1.1 + y * 9), 0.032, 0.05, 6 + y * 10);
    for (let n = max(1, round(L / 1.6)), i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * L * 0.97;
      stick(r, [u, 0, 0.04], [u + 0.05 * (Q(10 + i) - 0.5), at(u) + 0.12 * Q(20 + i), 0.04], 0.04, { ...w, seed: Q(30 + i) }); // prettier-ignore
      for (const y of [0.3, 0.6, 0.98]) r.block(u, y * at(u) - 0.03, 0.01, 0.1, 0.06, 0.13, { mat: STRAW, ...no, seed: 0.4 }); // prettier-ignore
    }
  }
  if (kept) return;
  // a hole shut with whatever lay about, and sometimes only a board across it
  if (L > 2 && Q(7) < 0.45)
    patch(put(r, (Q(8) - 0.5) * (L - 1.6), 0.06, -0.07), 0, 0, 0, 1 + 0.4 * Q(9), 0.72, Q(6));
  else if (L > 2) board(r, (Q(8) - 0.5) * (L - 1.6), 0.5, -0.06, 1.2, off3(Q(9)), Q(6), 0.15);
  if (L > 2 && Q(5) < 0.3)
    r.sheet(
      (s, t) => [(Q(4) - 0.5) * (L - 1.2) + (s - 0.5) * 0.7, 0.97 - 0.62 * t, -0.1 - 0.03 * sin(s * 8) * t],
      4,
      2,
      { ...rag([9, 14, 12, dye][floor(Q(3) * 4)]), seed: Q(2), w: 0.7, h: 0.6 },
    ); // somebody's blanket
}
const off3 = v => (v - 0.5) * 0.5;

function roof(b, o, t, { over, deep, dye, dry, q }) {
  const { u0, u1, wide, mid } = t,
    v0 = -0.55 - t.out,
    v1 = deep + 0.75,
    y = (u, v) => over(t, u, v);
  // poles from the wall out over the edge, as long as they grew, and two across them
  const n = round(wide / 1.1),
    straw = t.roof === 'straw',
    bare = t.roof === 'bare';
  for (let i = 0; i <= n; i++) {
    const u = mix(u0 + 0.08, u1 - 0.08, i / n) + (i && i < n ? 0.3 * (q(i) - 0.5) : 0),
      far = v0 - 0.08 - 0.42 * q(20 + i);
    stick(o, [u + 0.12 * (q(30 + i) - 0.5), y(u, v1 - 0.2) - 0.07, v1 - 0.25], [u, y(u, far) - 0.07, far], 0.055, { ...w, seed: q(40 + i), thin: 0.75 }); // prettier-ignore
  }
  for (const v of [-t.out * 0.9 - 0.02, 1.7, 3.3])
    for (let j = 0; j < 3; j++) {
      const [a, c] = [j, j + 1].map(m => mix(u0 - 0.15, u1 + 0.15, m / 3));
      stick(o, [a, y(a, v) - 0.15, v], [c, y(c, v) - 0.15, v], v < 1 ? 0.075 : 0.045, { ...w, seed: q(50 + v), thin: 1 }); // prettier-ignore
    }
  if (t.out) // what stands out has posts of its own for its roof
    for (const [u, e] of [[u0, 1], [u1, -1]]) stick(o, [u + e * 0.06, 3.2, 0.06 - t.out], [u + e * 0.1, y(u, -t.out) - 0.1, 0.06 - t.out], 0.06, { ...w, seed: q(60) }); // prettier-ignore
  if (!bare) o.cover([0, 0.1].flatMap(d => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [u, y(u, v) + d, v]))); // prettier-ignore

  if (straw || bare) {
    // straw as it lies: thick here and thin there, hanging over the edge by as much as the birds have left
    const lay = (a, c, from, k, thick) => {
      const rows = max(4, round((c - a) / 0.3)),
        edge = j => from + 0.3 * (q(100 + k + j) - 0.5) + 0.14 * sin(j * 0.9 + 6 * q(k)),
        ring = j => {
          const u = mix(a, c, j / rows) + (j && j < rows ? 0.1 * (q(140 + k + j) - 0.5) : 0),
            e = edge(j),
            th = thick * (0.8 + 0.45 * q(180 + k + j)),
            end = j === 0 || j === rows ? 0.7 : 1,
            V = [0, 0.16, 0.34, 0.52, 0.7, 0.86, 0.97],
            upper = V.map((s, m) => { const v = mix(v1, e, s); return [u, y(u, v) + th * end * (m > 5 ? 0.8 : 1) + 0.09 * (hash(floor(q(k) * 9999) + j, m, 2969) - 0.5), v]; }), // prettier-ignore
            low = 0.05 + 0.13 * q(220 + k + j);
          return [
            ...upper,
            [u, y(u, e) + th * 0.35, e - 0.05],
            [u, y(u, e) - low, e + 0.06],
            [u, y(u, e + 0.4) - 0.01, e + 0.4],
            [u, y(u, mix(e, v1, 0.55)), mix(e, v1, 0.55)],
            [u, y(u, v1), v1],
          ];
        },
        from0 = b.f.length,
        all = Array.from({ length: rows + 1 }, (_, j) => ring(j)),
        shut = r => { const m = [0, 1, 2].map(i => r.reduce((s, p) => s + p[i] / r.length, 0)); return r.map(() => m); }; // prettier-ignore
      // each row begins at the eaves, where there is no doubt which side is the outside
      o.loft(
        [...all, shut(all.at(-1))].map(r => [...r.slice(7), ...r.slice(0, 7)]),
        { mat: THATCH, seed: q(70 + k), course: q(75 + k) < 0.3 ? 0.6 : 0 },
      );
      // the end it begins with
      const first = all[0];
      o.sheet((s, c) => { const m = 6 * min(1, max(0, s)), n = min(5, floor(m)), p = [0, 1, 2].map(i => mix(first[n][i], first[n + 1][i], m - n)); return [p[0], mix(p[1], y(p[0], p[2]) - 0.01, c), p[2]]; }, 6, 1, { mat: THATCH, seed: q(70 + k), w: v1 - from, h: thick }); // prettier-ignore
      // the stalks lie down the slope
      for (let i = from0; i < b.f.length; i += 4) [b.f[i], b.f[i + 1]] = [b.f[i + 1], b.f[i]];
      // and some hang
      for (let j = 0, m = round((c - a) * 3.2); j < m; j++) {
        const u = mix(a, c, (j + q(260 + k + j)) / m),
          e = from + 0.1 * (q(290 + k + j) - 0.5),
          l = 0.1 + 0.26 * q(320 + k + j) ** 2;
        o.block(u, y(u, e) - 0.02 - l, e + 0.02, 0.012 + 0.02 * q(350 + k + j), l + 0.12, 0.02, { mat: THATCH, ...no, seed: q(380 + k + j), tx: 3.5, tz: 2.5, roll: 0.5 * (q(410 + k + j) - 0.5) }); // prettier-ignore
      }
    };
    if (bare) {
      // what is left of it lies at the wall, and a few boards against the worst
      lay(u0 - 0.05, u1 + 0.05, 2.5, 1, 0.16);
      for (let j = 0; j < 4; j++) { const v = 2 - j * 0.33, u = mid - 0.5 + 0.5 * q(440 + j), l = 1.7 + 0.9 * q(445 + j); o.block(u, y(u, v) - 0.01, v, l, 0.035, 0.27, { ...w, seed: q(450 + j), course: 0.9 * q(455 + j), yaw: 0.07 * (q(460 + j) - 0.5), pitch: atan2(t.front - t.back, v1 - v0) * -1 }); } // prettier-ignore
      return;
    }
    lay(u0 - 0.14, u1 + 0.14, v0, 1, 0.26);
    // new straw where it let the rain in
    if (q(470) < 0.6) {
      const a = mix(u0, u1 - 1.3, q(471)),
        v = mix(0.1, 1.9, q(472)),
        l = 1 + 0.7 * q(473),
        d = 0.9 + 0.5 * q(474);
      o.sheet((s, c) => { const e = min(s, 1 - s, c, 1 - c), u = a + l * (s + 0.06 * sin(c * 9)), p = v + d * (c + 0.07 * sin(s * 11)); return [u, y(u, p) + 0.27 + min(1, e * 5) * 0.11, p]; }, 5, 5, { mat: THATCH, course: 1, seed: q(475), w: l, h: d }); // prettier-ignore
    }
    // poles that hold it down against the wind, pegged, and boards where the straw had run out
    for (const v of [v0 + 0.45, 1.5])
      for (let j = 0; j < 2; j++) { const [a, c] = [j, j + 1].map(m => mix(u0, u1, m / 2)); stick(o, [a - 0.1, y(a, v) + 0.33 + 0.05 * q(480 + j), v + 0.1 * (q(482 + j) - 0.5)], [c + 0.1, y(c, v) + 0.33, v], 0.032, { ...w, seed: q(484 + j) }); } // prettier-ignore
    if (q(490) < 0.45)
      for (let j = 0; j < 3; j++) { const u = mix(u0 + 0.9, u1 - 0.9, q(491)) + 0.1 * (q(492 + j) - 0.5), v = v0 + 0.1 + j * 0.27; o.block(u, y(u, v) + 0.3, v, 1 + 0.5 * q(495 + j), 0.035, 0.29, { ...w, seed: q(498 + j), course: q(501 + j), yaw: 0.1 * (q(504 + j) - 0.5), pitch: -atan2(t.front - t.back, v1 - v0) }); } // prettier-ignore
    return;
  }
  // boards, or cloth hung from pole to pole: as over a stall, only larger, and as crooked as the rest of this roof
  const a = y(mid, v0) + t.sag;
  o.bend(
    ([u, h, v]) => [u, h + y(u, v) - mix(t.front, t.back, (v - v0) / (v1 - v0)) + (t.roof === 'cloth' ? -0.13 * sin(PI * min(1, max(0, (v - v0) / (v1 - v0)))) : 0), v], // prettier-ignore
    e => awning(e, e, q(510), { x0: u0 - 0.06, x1: u1 + 0.06, z0: v0, z1: v1, y0: t.front + 0.03, y1: t.back + 0.03, dyes: q(511) < 0.6 ? [dye, 5] : [5, 9], drop: 0.34, kind: t.roof }), // prettier-ignore
  );
}
