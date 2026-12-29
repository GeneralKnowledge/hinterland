// An arm or a leg that something heavy has gone into: a mace, a cart, the wheels of a mill. Nothing is cut through. The bone is broken where it was hit, so that
// the limb bends where there is no joint, swells, goes dark in the hours after, and hangs; now and then the bone has come through the skin.
//   c = breaks(what, side, low, { at, way, much })     one of them; adds() puts it on somebody: gore.of(p).broken
//   bends(out, o, list)      in the pose: whatever is beyond the break goes with it. The rest of it is in glsl-gore.js (mashed)
import { PART } from './moves.js';
import { WEAR } from './crowd.js';

const { min, max, abs, sin, cos, exp, hypot, atan2, sqrt } = Math,
  chance = () => Math.random(),
  between = (a, b) => a + (b - a) * Math.random(),
  clamp = (x, a, b) => max(a, min(b, x));
export const MOST = 2, // that many on one body are drawn
  TEXELS = 3;
// Between which heights each bone may break, and how far out from the middle its skin is.
const BONE = {
  arm: { up: [1.19, 1.35, 0.046], low: [0.92, 1.07, 0.036], x: 0.224 },
  leg: { up: [0.58, 0.8, 0.075], low: [0.16, 0.38, 0.05], x: 0.09 },
};
// How much has to be behind it, where 1 is a good blow with something of one kilogram; the upper part, and the lower.
const TAKES = { arm: [1.35, 1.05], leg: [1.85, 1.4] };
// Whether a blow does that: something blunt and heavy. weight: what of it came in, square on or not. No two bones are the same, and the same blow does not do it twice. Iron plates share it out.
export function mangles(hit, weight, wear = 0) {
  const need = TAKES[hit.part];
  if (!need || hit.edge) return null;
  const n = weight * between(0.6, 1.15);
  if (n < need[hit.low ? 1 : 0] * (wear & WEAR.plates ? 1.5 : 1)) return null;
  const much = min(1, 0.35 + 0.5 * (n / need[hit.low ? 1 : 0] - 1) + 0.35 * chance());
  // bone: it has come through the skin
  return {
    what: hit.part,
    side: hit.side > 0 ? 1 : -1,
    low: !!hit.low,
    much,
    bone: much > 0.45 && chance() < 0.55 * much,
  };
}
// at: where on somebody at rest; way: which way it went there; much: 0 to 1, from a clean break to a limb that is only held together by its skin.
export function breaks(what, side, low, { at, way = [0, 0, 1], much = 0.6, bone = false } = {}) {
  const B = BONE[what],
    [lo, hi, r] = low ? B.low : B.up,
    y = clamp(at?.[1] ?? between(lo, hi), lo, hi),
    // it gives the way it was pushed, more or less
    a = atan2(way[2], way[0] || 1e-3) + between(-0.7, 0.7);
  return { what, side, low: !!low, y, r, way: a, to: 0.2 + (what === 'leg' ? 0.55 : low ? 0.7 : 0.35) * much * between(0.6, 1.2), now: 0, v: 0, t: 0, much, bone, round: between(0, 6.28) }; // prettier-ignore
}
export function adds(list, c) {
  const was = list.find(o => o.what === c.what && o.side === c.side);
  if (was) {
    was.much = min(1, was.much + 0.3 * c.much);
    was.to = min(1.25, was.to + 0.25);
    was.bone ||= c.bone;
    return was;
  }
  if (list.length >= MOST) return null;
  list.push(c);
  return c;
}
// It gives at once, and settles; the swelling takes its time. set: a barber has pulled it straight and bound it to a stick.
export function goes(list, dt) {
  for (const c of list) {
    c.t += dt;
    const to = c.set ? 0.06 + 0.1 * c.much : c.to;
    c.v += ((to - c.now) * 90 - c.v * 9) * min(dt, 0.03);
    c.now += c.v * min(dt, 0.03);
  }
}
const swells = c => (0.25 + 0.75 * (1 - exp(-c.t / 40))) * (0.35 + 0.65 * c.much) * (c.set ? 0.5 : 1);
const host = c => (c.what === 'arm' ? (c.low ? PART.foreL : PART.armL) : c.low ? PART.shinL : PART.thighL) + (c.side > 0 ? 1 : 0); // prettier-ignore
const axis = c => [-sin(c.way), 0, cos(c.way)];
const times = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const turn = (q, v) => {
  const t = [2 * (q[1] * v[2] - q[2] * v[1]), 2 * (q[2] * v[0] - q[0] * v[2]), 2 * (q[0] * v[1] - q[1] * v[0])]; // prettier-ignore
  return [v[0] + q[3] * t[0] + q[1] * t[2] - q[2] * t[1], v[1] + q[3] * t[1] + q[2] * t[0] - q[0] * t[2], v[2] + q[3] * t[2] + q[0] * t[1] - q[1] * t[0]]; // prettier-ignore
};
// What goes with it, for the upper bone and for the lower.
const BEYOND = {
  arm: [[PART.foreL, PART.handL], [PART.handL]],
  leg: [[PART.shinL, PART.footL], [PART.footL]],
};
export function bends(d, o, list) {
  for (const c of list ?? []) {
    if (abs(c.now) < 0.01) continue;
    const h = o + host(c) * 8,
      q = [d[h], d[h + 1], d[h + 2], d[h + 3]],
      a = axis(c).map(v => v * sin(c.now / 2)),
      S = times(times(q, [...a, cos(c.now / 2)]), [-q[0], -q[1], -q[2], q[3]]),
      C = turn(q, [BONE[c.what].x * c.side, c.y, 0]).map((v, i) => v + d[h + 4 + i]),
      right = c.side > 0 ? 1 : 0,
      parts = BEYOND[c.what][c.low ? 1 : 0].map(i => i + right);
    if (right && c.what === 'arm') parts.push(PART.grip);
    for (const i of parts) {
      const k = o + i * 8,
        p = times(S, [d[k], d[k + 1], d[k + 2], d[k + 3]]),
        T = turn(S, [d[k + 4] - C[0], d[k + 5] - C[1], d[k + 6] - C[2]]);
      for (let j = 0; j < 4; j++) d[k + j] = p[j];
      for (let j = 0; j < 3; j++) d[k + 4 + j] = T[j] + C[j];
    }
  }
}
// For the graphics card: the bone and where it is broken, which way it gives and how far, and what one sees of it.
export function writes(d, o, list) {
  list.forEach((c, i) => {
    const k = o + i * TEXELS * 4,
      A = axis(c);
    d.set([BONE[c.what].x * c.side, c.y, 0, host(c)], k);
    d.set([A[0], A[2], c.now, c.r], k + 4);
    d.set([swells(c), 1 - exp(-c.t / 25), c.bone && !c.set ? 1 : 0, c.way + 0.9 * sin(c.round)], k + 8);
  });
}
