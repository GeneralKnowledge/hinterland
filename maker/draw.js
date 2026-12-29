// Draws the pieces of a thing with a Mason (base/blocks.js), in the stuff and with the surfaces the game has. What the inventor thinks of as a straight pole
// is a crooked one here; nails and cord come where two pieces meet, because that is where they are needed.
import { hash } from '../base/random.js';
import { STONE, DAUB, WOOD, STRAW, IRON } from '../base/stuff.js';
import { MATTER, FINDS } from './matter.js';
import { add, sub, mix, unit, cross, dot, len, square, on } from './form.js';

const no = { solid: false },
  CLOTH = { hide: 14, cloth: 5 };
const stuff = (p, h) => {
  const age = p.worn ?? (p.from ? 0.75 : 0);
  if (p.of === 'hide') return { mat: 10 + CLOTH.hide, glyph: -1, ...no, seed: h(90) };
  if (p.of === 'cloth') return { mat: 10 + CLOTH.cloth, glyph: -1, ...no, seed: h(90) };
  const m = MATTER[p.of].mat;
  return {
    mat: m,
    ...no,
    seed: h(91),
    course: m === WOOD ? (1 - age) * (0.35 + 0.4 * h(92)) : m === STONE ? -2 : 0,
  };
};
// A flat piece from a to b, w across and t thick, n the way its broad side looks.
function plank(b, a, c, w, t, n, o, slim = 1) {
  const d = unit(sub(c, a)),
    [N, S] = square(d, n),
    at = (e, i, j, k) => add(add(e, S, (i * w * k) / 2), N, (j * t) / 2);
  b.hex([at(a, -1, -1, 1), at(a, 1, -1, 1), at(a, 1, 1, 1), at(a, -1, 1, 1), at(c, -1, -1, slim), at(c, 1, -1, slim), at(c, 1, 1, slim), at(c, -1, 1, slim)], o); // prettier-ignore
}
// Rods woven in and out between stakes.
function weave(b, a, c, w, n, o, h) {
  const L = len(sub(c, a)),
    d = unit(sub(c, a)),
    [N, S] = square(d, n),
    k = Math.max(3, Math.round(L / 0.24)),
    rows = Math.max(3, Math.round(w / 0.062)),
    P = (u, v, e) => add(add(add(a, d, u * L), S, (v - 0.5) * w), N, e);
  for (let i = 0; i <= k; i++) {
    const u = Math.min(0.985, Math.max(0.015, i / k));
    b.round(
      P(u, 0, 0),
      P(u, 1 + 0.05 * h(i + 60) * (Math.abs(S[1]) > 0.5 ? 1 : 0), 0),
      0.012,
      0.01,
      { mat: WOOD, course: 0.35, seed: h(i) },
      5,
    );
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < k; i++) {
      const s = (i + j) % 2 ? 1 : -1,
        v = (j + 0.5) / rows,
        q = { mat: WOOD, ...no, seed: h(j * 7 + 3), course: 0.25 + 0.35 * h(j * 7) },
        x = i / k,
        y = (i + 1) / k,
        z = (x + y) / 2;
      plank(b, P(x, v, 0), P(z, v, s * 0.017), (w / rows) * 0.92, 0.014, n, q);
      plank(b, P(z, v, s * 0.017), P(y, v, 0), (w / rows) * 0.92, 0.014, n, q);
    }
}
function panel(b, p, o, h) {
  const { a, b: c, w, t, n } = p,
    L = len(sub(c, a)),
    d = unit(sub(c, a)),
    [N, S] = square(d, n),
    P = (u, v, e = 0) => add(add(add(a, d, u * L), S, (v - 0.5) * w), N, e),
    what = p.from?.what,
    bar = (x, y, wide, thick, q) =>
      plank(b, x, y, wide, thick, n, { ...o, seed: h(q), course: o.course * (0.6 + 0.8 * h(q + 1)) });
  if (p.of === 'wicker') return weave(b, a, c, w, n, o, h);
  // which way its boards run is known from what it was, however it lies now
  const F = FINDS[what],
    turned = F && Math.abs(F.size[0] - L) > Math.abs(F.size[0] - w) && F.size[0] !== F.size[1];
  const Q = turned ? (u, v, e) => P(v, u, e) : P,
    [LL, WW] = turned ? [w, L] : [L, w];
  if (what === 'ladder') {
    for (const v of [0.07, 0.93]) b.round(Q(0, v), Q(1, v), 0.03, 0.027, { ...o }, 7);
    for (let i = 0; i < LL / 0.28; i++)
      b.round(
        Q((i + 0.5) / (LL / 0.28), 0.04),
        Q((i + 0.5) / (LL / 0.28), 0.96),
        0.017,
        0.016,
        { ...o, seed: h(i) },
        6,
      );
    return;
  }
  const many =
      { door: 5, shutter: 4, cartside: 4, tailboard: 3, tabletop: 4, rack: 9, bedframe: 6 }[what] ??
      Math.max(1, Math.round(WW / 0.17)),
    gap = Math.min(p.gap ?? 0, (WW / many) * 0.45),
    across = what === 'bedframe' || what === 'rack';
  if (across) {
    // slats across a frame
    for (const v of [0.05, 0.95]) bar(Q(0, v), Q(1, v), 0.065, t, v * 9);
    const k = Math.round(LL / (0.09 + (p.gap ?? 0.05)));
    for (let i = 0; i < k; i++) if (h(i + 40) > 0.06) bar(Q((i + 0.5) / k, 0.02, t * 0.28), Q((i + 0.5) / k, 0.98, t * 0.28), 0.085, t * 0.4, i); // prettier-ignore
    return;
  }
  for (let i = 0; i < many; i++)
    bar(
      Q(0.004 * h(i + 7), (i + 0.5) / many),
      Q(1 - 0.012 * h(i + 9), (i + 0.5) / many),
      WW / many - gap - 0.004,
      t * 0.55,
      i,
    );
  for (const u of what === 'cartside' ? [0.06, 0.5, 0.94] : [0.16, 0.84])
    bar(Q(u, 0.03, t * 0.42), Q(u, 0.97, t * 0.42), 0.085, t * 0.45, u * 20);
  if (what === 'door' || what === 'shutter')
    for (const u of [0.16, 0.84])
      plank(
        b,
        Q(u, 0.0, -t * 0.34),
        Q(u, 0.4, -t * 0.34),
        0.035,
        0.012,
        n,
        { mat: IRON, ...no, seed: 0.3 },
        0.6,
      ); // its old hinges
}
// Something round and hollow. rows of points up the outside, over the rim and down inside.
function pot(b, p, o, h, n = 14) {
  const d = unit(sub(p.b, p.a)),
    [N, S] = square(d),
    L = len(sub(p.b, p.a)),
    clay = p.of === 'clay',
    R = t => p.r + (p.R - p.r) * t + (clay ? 0.16 * p.R * Math.sin(Math.min(1, t * 1.15) * 3.1) : 0),
    ring = (t, r) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return add(add(add(p.a, d, t * L), N, Math.cos(a) * r), S, Math.sin(a) * r);
      }),
    T = [0, 0.25, 0.5, 0.75, 1];
  b.loft([...(p.open ? [] : [ring(0, 0.01)]), ...T.map(t => ring(t, R(t)))], o);
  b.loft(
    [
      ...[1, 0.6, 0.25, 0.06].map(t => ring(t, Math.max(0.01, R(t) - p.t))),
      ...(p.open ? [] : [ring(0.06, 0.004)]),
    ].reverse(),
    o,
  );
  b.loft([ring(1, R(1) + 0.004), ring(1.012, R(1) - p.t * 0.5), ring(1, R(1) - p.t)], o);
}
// A basket: rods wound round stakes.
function round(b, p, o, h) {
  const L = len(sub(p.b, p.a)),
    n = Math.max(12, Math.round(p.R / 0.017)),
    rows = Math.max(4, Math.round(L / 0.045)),
    R = t => p.r + (p.R - p.r) * t + 0.05 * p.R * Math.sin(t * 3.1),
    P = (i, t, r) =>
      add(mix(p.a, p.b, t), [Math.cos((i / n) * 6.2832) * r, 0, Math.sin((i / n) * 6.2832) * r]),
    wood = q => ({ mat: WOOD, ...no, seed: h(q), course: 0.25 + 0.4 * h(q + 50) });
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      const e = ((i + j) % 2 ? 1 : -1) * 0.007,
        t = j / rows,
        u = (j + 0.95) / rows,
        [r, s] = [R(t) - 0.006, R(u) - 0.006],
        q = (i, t, r, e) => P(i, t, r + e);
      b.hex([q(i, t, r - 0.006, e), q(i + 1, t, r - 0.006, -e), q(i + 1, t, r + 0.006, -e), q(i, t, r + 0.006, e), q(i, u, s - 0.006, e), q(i + 1, u, s - 0.006, -e), q(i + 1, u, s + 0.006, -e), q(i, u, s + 0.006, e)], wood(j)); // prettier-ignore
    }
  for (let i = 0; i < n; i += 2)
    b.round(P(i, 0, R(0) - 0.006), P(i, 1.03, R(1) - 0.006), 0.006, 0.005, wood(i), 4);
  for (let i = 0; i < n; i++)
    b.round(P(i, 1.01, R(1) - 0.006), P(i + 1, 1.01, R(1) - 0.006), 0.012, 0.012, { ...wood(3), caps: 0 }, 5);
  b.round(add(p.a, [0, 0.012, 0]), add(p.a, [0, 0.02, 0]), p.r - 0.01, p.r - 0.01, wood(4), n);
}
function staves(b, p, o, h) {
  const half = p.form === 'half',
    d = unit(sub(p.b, p.a)),
    [N, S] = square(d, half ? (p.up ?? [0, 1, 0]) : null),
    n = half ? 9 : 15,
    span = half ? Math.PI : Math.PI * 2,
    R = p.R ?? p.r,
    way = a => add([N[0] * Math.cos(a), N[1] * Math.cos(a), N[2] * Math.cos(a)], S, Math.sin(a)),
    out = half ? 1.12 : 1;
  for (let i = 0; i < n; i++) {
    const a = (half ? Math.PI / 2 : 0) + (i / n) * span,
      c = a + span / n,
      [A, C] = [way(a), way(c)],
      q = half ? { ...o, seed: h(3) } : { ...o, seed: h(i) },
      belly = half ? 0 : 0.05 * R,
      M = mix(p.a, p.b, 0.5),
      rm = (p.r + R) / 2 + belly,
      seg = (e, f, r0, r1) => b.hex([add(e, A, r0 - p.t), add(e, C, r0 - p.t), add(e, C, r0 * out), add(e, A, r0 * out), add(f, A, r1 - p.t), add(f, C, r1 - p.t), add(f, C, r1 * out), add(f, A, r1 * out)], q); // prettier-ignore
    if (half) seg(p.a, p.b, p.r, R);
    else {
      seg(p.a, M, p.r, rm);
      seg(M, p.b, rm, R);
    }
  }
  const disc = (at, r, k) => {
    for (let i = 0; i < 4; i++) {
      const v = -1 + (i + 0.5) / 2,
        w = Math.sqrt(1 - Math.min(0.95, v * v)) * r;
      if (half) {
        const y = (i + 0.5) / 4,
          W = Math.sqrt(1 - y * y * 0.98) * r;
        plank(b, add(add(at, N, -y * r), S, -W), add(add(at, N, -y * r), S, W), r / 4, 0.03, d, {
          ...o,
          seed: h(k + i),
        });
      } else
        plank(b, add(add(at, N, v * r), S, -w), add(add(at, N, v * r), S, w), r / 2, 0.02, d, {
          ...o,
          seed: h(k + i),
        });
    }
  };
  if (!p.open) disc(add(p.a, d, 0.03), p.r - 0.01, 20);
  if (half && !p.open) disc(add(p.b, d, -0.03), R - 0.01, 30);
  if (!half)
    for (const t of [0.1, 0.32, 0.72, 0.92]) {
      const r = p.r + (R - p.r) * t + 0.05 * R * (1 - Math.abs(2 * t - 1)) + 0.004,
        hoop = p.from || h(50) < 0.4 ? { mat: IRON, seed: 0.4 } : { mat: STRAW, seed: 0.3 },
        c = mix(p.a, p.b, t);
      b.round(add(c, d, -0.014), add(c, d, 0.014), r, r, { ...hoop, caps: 0 }, 18);
    }
}
function wheel(b, p, o, h) {
  const x = unit(p.axis),
    [N, S] = square(x),
    n = 12,
    at = (a, r, e = 0) => add(add(add(p.c, N, Math.cos(a) * r), S, Math.sin(a) * r), x, e),
    t = p.t / 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      c = ((i + 1) / n) * 6.2832,
      r = p.R * 0.86;
    b.hex([at(a, r, -t), at(c, r, -t), at(c, r, t), at(a, r, t), at(a, p.R, -t), at(c, p.R, -t), at(c, p.R, t), at(a, p.R, t)], { ...o, seed: h(i >> 1) }); // prettier-ignore
  }
  for (let i = 0; i < 6; i++) if (!p.from || h(i + 30) > 0.12) b.round(at((i / 6) * 6.2832, 0.04), at((i / 6) * 6.2832, p.R * 0.88), 0.022, 0.018, o, 6); // prettier-ignore
  b.round(add(p.c, x, -t * 2.2), add(p.c, x, t * 2.2), 0.07, 0.07, o, 10);
}
function pole(b, p, o, h) {
  const L = len(sub(p.b, p.a)),
    n = p.job === 'stump' || p.r > 0.12 ? 11 : p.r > 0.04 ? 8 : 6,
    d = unit(sub(p.b, p.a)),
    [N, S] = square(d),
    // grown, not turned: a bend in it, thinner at one end
    k = MATTER[p.of].mat === IRON || p.true ? 0 : Math.min(0.018, 0.012 * L) * (p.r > 0.12 ? 0 : 1),
    a = h(4) * 6.283,
    side = add([N[0] * Math.cos(a), N[1] * Math.cos(a), N[2] * Math.cos(a)], S, Math.sin(a)),
    thin = p.of === 'iron' ? 1 : 0.86,
    m = 0.35 + 0.3 * h(5),
    M = add(mix(p.a, p.b, m), side, k);
  if (L > 0.5 && k) {
    b.round(p.a, M, p.r * 1.06, p.r * (1.06 - (1.06 - thin) * m), o, n);
    b.round(M, p.b, p.r * (1.06 - (1.06 - thin) * m), p.r * thin, o, n);
  } else b.round(p.a, p.b, p.r, p.r * thin, o, n);
  if (p.job === 'stump')
    b.round(
      add(p.b, d, 0.001),
      add(p.b, d, 0.004),
      p.r * 0.83,
      p.r * 0.8,
      { mat: WOOD, course: 0.9, seed: h(9) },
      n,
    );
  // where a twig was cut off
  if (p.of === 'hazel' || (p.of !== 'iron' && h(6) < 0.3 && L > 0.7)) {
    const e = add(mix(p.a, p.b, 0.2 + 0.6 * h(7)), side, p.r * 0.7);
    if (p.r > 0.014) b.round(e, add(add(e, side, 0.035), d, 0.02), p.r * 0.35, p.r * 0.28, o, 5);
  }
}

// t: { pieces }, m: its Measured, for where the pieces meet.
export function drawThing(b, t, m, seed = 0.5) {
  t.pieces.forEach((p, i) => {
    const h = q => hash(Math.floor(seed * 9973) + i * 31, q, 1777),
      o = stuff(p, h);
    if (p.form === 'pole') pole(b, p, o, h);
    else if (p.form === 'cord') {
      const c = {
        ...stuff({ ...p, of: 'cord' }, h),
        mat: p.of === 'hide' ? 10 + CLOTH.hide : STRAW,
        course: 0.5,
      };
      if (p.slack) {
        const q = [0, 0.25, 0.5, 0.75, 1].map(u =>
          add(mix(p.a, p.b, u), [0, -p.slack * (1 - (2 * u - 1) ** 2), 0]),
        );
        for (let k = 0; k < 4; k++) b.round(q[k], q[k + 1], p.r, p.r, c, 5);
      } else b.round(p.a, p.b, p.r, p.r, c, 5);
    } else if (p.form === 'board') {
      if (p.of === 'straw' && p.t > 0.06) {
        // bundles laid side by side, thicker at the foot
        const d = unit(sub(p.b, p.a)),
          [N, S] = square(d, p.n),
          L = len(sub(p.b, p.a)),
          n = Math.max(3, Math.round(L / 0.16)),
          down = S[1] > 0 ? -1 : 1;
        for (let k = 0; k < n; k++) {
          const c = add(p.a, d, ((k + 0.5) / n) * L),
            e = 0.05 * h(k),
            q = { mat: STRAW, course: 0.2, seed: h(k + 20) };
          b.round(add(c, S, down * (p.w / 2 + e)), add(c, S, -down * p.w * 0.5), 0.115, 0.075, q, 7);
        }
        b.round(
          add(add(p.a, S, -down * p.w * 0.36), N, 0.06),
          add(add(p.b, S, -down * p.w * 0.36), N, 0.06),
          0.016,
          0.014,
          { mat: WOOD, course: 0.4, seed: h(2) },
          5,
        );
      } else
        plank(b, p.a, p.b, p.w - 0.004 - 0.012 * h(1), p.t * (0.85 + 0.3 * h(2)), p.n, o, 0.94 + 0.08 * h(3));
    } else if (p.form === 'panel') panel(b, p, o, h);
    else if (p.form === 'stone') {
      if (p.job === 'drystone') {
        const [w, y, d] = p.s,
          [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)],
          rows = Math.max(3, Math.round(y / 0.2));
        for (let j = 0; j < rows; j++)
          for (let x = -w / 2 - 0.1 * h(j), k = 0; x < w / 2; k++) {
            const H = q => h(j * 41 + k * 7 + q),
              l = 0.2 + 0.26 * H(1) * (1.15 - (0.6 * j) / rows),
              u = x + l / 2,
              e = 0.05 * (H(2) - 0.5),
              hi = (y / rows) * (1.06 + (j === rows - 1 ? 0.7 * H(3) - 0.3 : 0));
            b.block(p.c[0] + u * c + e * s, p.c[1] - y / 2 + (y * j) / rows - 0.02, p.c[2] - u * s + e * c, l * 1.03, hi, d * (1.08 - (0.34 * j) / rows) * (0.86 + 0.2 * H(4)), { ...o, seed: H(5), yaw: p.yaw + 0.14 * (H(6) - 0.5), roll: 0.07 * (H(7) - 0.5), tx: 0.86 + 0.1 * H(8), tz: 0.86 + 0.1 * H(9), dx: 0.03 * (H(10) - 0.5) }); // prettier-ignore
            x += l;
          }
      } else if (p.from?.what === 'millstone')
        b.round(add(p.c, [0, -p.s[1] / 2, 0]), add(p.c, [0, p.s[1] / 2, 0]), p.s[0] / 2, p.s[0] / 2, o, 16);
      else {
        // two lumps grown together, so that it has no corners where one looks for them
        const [w, y, d] = p.s;
        b.block(p.c[0], p.c[1] - y / 2, p.c[2], w * 0.96, y * 0.6, d * 0.98, {
          ...o,
          yaw: p.yaw,
          tx: 1.04,
          tz: 1.02,
          dx: 0.02 * (h(1) - 0.5),
        });
        b.block(p.c[0], p.c[1] - y / 2 + y * 0.58, p.c[2], w, y * 0.42, d, {
          ...o,
          yaw: p.yaw,
          tx: 0.84 + 0.1 * h(2),
          tz: 0.82 + 0.12 * h(3),
          dx: 0.04 * w * (h(4) - 0.5),
        });
      }
    } else if (p.form === 'sheet') {
      const n = 7;
      if (p.gap) {
        for (let u = 0; u <= n * 2; u++)
          for (let v = 0; v < n; v++) {
            const c = { mat: STRAW, course: 0.6, seed: 0.4 };
            b.round(
              on(p, u / n / 2, v / n),
              on(p, u / n / 2, (v + 1) / n),
              0.0035,
              0.0035,
              { ...c, caps: 0 },
              3,
            );
            b.round(
              on(p, v / n, u / n / 2),
              on(p, (v + 1) / n, u / n / 2),
              0.0035,
              0.0035,
              { ...c, caps: 0 },
              3,
            );
          }
      } else
        for (let u = 0; u < n; u++)
          for (let v = 0; v < n; v++) {
            const Q = [[u, v], [u + 1, v], [u + 1, v + 1], [u, v + 1]].map(([i, j]) => on(p, i / n, j / n)), // prettier-ignore
              N = unit(cross(sub(Q[1], Q[0]), sub(Q[3], Q[0])));
            b.hex([...Q.map(q => add(q, N, -0.004)), ...Q.map(q => add(q, N, 0.004))], { ...o, seed: h(90) });
          }
    } else if (p.form === 'drum' || p.form === 'half') {
      if (p.job === 'lash') b.round(p.a, p.b, p.r, p.R, { mat: STRAW, course: 0.6 }, 9);
      else if (p.of === 'iron') {
        // a basket of iron: hoops and ribs
        const n = 10;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * 6.283,
            c = [Math.cos(a), 0, Math.sin(a)];
          b.round(add(p.a, c, p.r), add(p.b, c, p.R), 0.007, 0.007, o, 4);
        }
        for (const u of [0.02, 0.5, 0.98]) { const q = mix(p.a, p.b, u), r = p.r + (p.R - p.r) * u; for (let k = 0; k < 14; k++) { const A = (k / 14) * 6.283, B = ((k + 1) / 14) * 6.283; b.round(add(q, [Math.cos(A), 0, Math.sin(A)], r), add(q, [Math.cos(B), 0, Math.sin(B)], r), 0.008, 0.008, o, 4); } } // prettier-ignore
        b.round(p.a, add(p.a, [0, 0.01, 0]), p.r, p.r, o, 12);
      } else if (p.of === 'wicker') round(b, p, o, h);
      else if (['clay', 'wicker', 'straw', 'cord'].includes(p.of))
        pot(b, p, { ...o, course: p.of === 'straw' ? 0.2 : 0 }, h);
      else staves(b, p, o, h);
    } else if (p.form === 'wheel') wheel(b, p, o, h);
  });
  if (m) joints(b, t, m, seed);
}
// Cord round poles, a nail through boards.
function joints(b, t, m, seed) {
  let n = 0;
  for (const { i, j, at } of m.joins.touch) {
    const [p, q] = [t.pieces[i], t.pieces[j]],
      h = k => hash(i * 131 + j, k, Math.floor(seed * 997));
    if (++n > 90) break;
    const stick = [p, q].filter(
        v => v.form === 'pole' && v.r < 0.12 && v.of !== 'iron' && !['tooth', 'pin'].includes(v.job),
      ),
      flat = [p, q].find(
        v => (v.form === 'board' && v.of !== 'straw') || (v.form === 'panel' && v.of !== 'wicker'),
      );
    if (
      [p, q].some(
        v =>
          v.form === 'stone' ||
          v.form === 'drum' ||
          v.form === 'half' ||
          v.form === 'cord' ||
          v.of === 'clay',
      )
    )
      continue;
    if (stick.length === 2) {
      // round the one that goes on past the place, once this way and once that
      for (const v of stick) {
        const d = unit(sub(v.b, v.a)),
          l = len(sub(v.b, v.a)),
          s = Math.max(0.02, Math.min(l - 0.02, dot(sub(at, v.a), d))),
          c = add(v.a, d, s);
        for (const e of [-0.018, 0.012])
          b.round(
            add(c, d, e - 0.011),
            add(c, d, e + 0.013),
            v.r * 1.22 + 0.004,
            v.r * 1.2 + 0.004,
            { mat: STRAW, course: 0.55, seed: h(1) },
            7,
          );
      }
    } else if (flat && stick.length && (flat.n || flat.a)) {
      const N = unit(flat.n),
        s = Math.sign(dot(sub(flat.a, stick[0].a), N)) || 1,
        c = add(add(at, N, dot(sub(flat.a, at), N)), N, (flat.t / 2 + 0.003) * s),
        [A, B] = square(N);
      const g = (x, y, z) => add(add(add(c, A, x), B, y), N, z * s);
      b.hex([g(-0.009, -0.009, -0.01), g(0.009, -0.009, -0.01), g(0.009, 0.009, -0.01), g(-0.009, 0.009, -0.01), g(-0.007, -0.007, 0.004), g(0.007, -0.007, 0.004), g(0.007, 0.007, 0.004), g(-0.007, 0.007, 0.004)], { mat: IRON, ...no, seed: 0.3 }); // prettier-ignore
    }
  }
}
