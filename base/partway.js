// Cuts that go only part of the way: into an arm, a leg or a neck, down between two fingers, into a shoulder, a skull. There are no places made for it beforehand.
// A cut is a plane, wherever the blade went in and however it was turned, that ends at a line inside of them; what is beyond the plane turns about that line as
// far as its weight and what still holds it allow.
//   { group, side, h, N, I, soft, far, now, v, to, t }
// h: a point of that line, at rest; I: the way the blade went in; N: square to the plane, towards what comes away; soft: over how much of the way out of the
// wound it bends (0: all of it turns, as a limb does); far: how much of the way through; now, to: how far it stands open, and is to, in radians.
// gore.js keeps them (`open`), glsl-gore.js draws them.
import { PART } from './moves.js';

const { min, max, hypot, sin, cos, abs, sqrt, atan2, PI } = Math,
  between = (a, b) => a + (b - a) * Math.random(),
  clamp = (x, a, b) => max(a, min(b, x)),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  plus = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]],
  one = a => {
    const l = hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; // prettier-ignore
export const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const turn = ([x, y, z, w], v) => {
  const a = 2 * (y * v[2] - z * v[1]),
    b = 2 * (z * v[0] - x * v[2]),
    c = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
};
const about = (H, a) => [H[0] * sin(a / 2), H[1] * sin(a / 2), H[2] * sin(a / 2), cos(a / 2)];

export const MOST = 3, // of these on one body
  TEXELS = 5, // for each of them, in gore.js's row
  GROUP = { shoulder: 1, skull: 2, neck: 3, arm: 4, leg: 5, hand: 6 };
export const LIMB = { arm: 1, leg: 1, neck: 1 };
const ORDER = Object.keys(GROUP);

// The middle of a limb at a height, and how thick it is there.
function axis(group, side, y) {
  if (group === 'neck') return { c: [0, y, 0.004], r: 0.056, way: [0, 1, 0] };
  if (group === 'leg') return { c: [0.09 * side, y, 0], r: y > 0.47 ? 0.07 + 0.045 * clamp((y - 0.47) / 0.4, 0, 1) : 0.045 + 0.022 * clamp((y - 0.1) / 0.3, 0, 1), way: [0, -1, 0] }; // prettier-ignore
  const up = y > 1.13;
  return { c: [side * (up ? 0.222 - (0.032 * (y - 1.13)) / 0.27 : 0.222 + (0.008 * (1.13 - y)) / 0.29), y, 0], r: up ? 0.05 : 0.043, way: [0, -1, 0] }; // prettier-ignore
}
const RANGE = { arm: [0.9, 1.33], leg: [0.14, 0.86], neck: [1.475, 1.535] };

export const PARTLY = 0.55; // from here on it does not only open a limb, it goes into the bone

// The cut that such a blow makes. lie: which way the edge lay, as they are at rest (left out: nobody knows, and any way will do); far: 0 to 1 of the way through.
export function through(group, { at, way, lie, side = 0, far = between(0.4, 0.9) }) {
  let I = one(way);
  // nobody strikes twice alike, and nobody holds quite still
  I = one(I.map(v => v + between(-0.12, 0.12)));
  let N = lie && cross(lie, I);
  if (!N || hypot(...N) < 0.2) N = cross(I, [between(-1, 1), between(-1, 1), between(-1, 1)]);
  N = one(N);
  const s = side || (at[0] < 0 ? -1 : 1);
  if (LIMB[group]) {
    const [lo, hi] = RANGE[group],
      A = axis(group, s, clamp(at[1], lo, hi));
    if (dot(N, A.way) < 0) N = N.map(v => -v);
    // across the bone, more or less: along it a blade glances off
    const lean = dot(N, A.way),
      least = group === 'neck' ? 0.8 : 0.62;
    if (lean < least) {
      const out = one(plus(N, A.way, -lean));
      N = one(
        plus(
          A.way.map(v => v * least),
          out,
          sqrt(1 - least * least),
        ),
      );
    }
    I = one(plus(I, N, -dot(I, N)));
    // where the plane meets the middle of the limb
    const y = clamp(A.c[1] - dot(N, plus(A.c, at, -1)) / (N[1] || 1), lo, hi),
      B = axis(group, s, y),
      R = B.r / sqrt(max(0.35, 1 - dot(I, A.way) ** 2));
    return { group, side: group === 'neck' ? 0 : s, h: plus(B.c, I, R * (2 * clamp(far, 0.2, 0.93) - 1)), N, I, soft: 0, far, now: 0, v: 0, to: 0, t: 0 }; // prettier-ignore
  }
  if (group === 'hand') {
    // one of the three gaps between four fingers, as they hang there side by side
    const gap = clamp(Math.round((at[2] + between(-0.02, 0.02)) / 0.021), -1, 1) * 0.021;
    N = one([between(-0.25, 0.25), between(-0.2, 0.2), Math.random() < 0.5 ? 1 : -1]);
    I = one(plus([between(-0.2, 0.2), 1, 0], N, -dot([0, 1, 0], N)));
    I = one(plus(I, N, -dot(I, N)));
    return { group, side: s, h: [0.229 * s, between(0.845, 0.885), gap], N, I, soft: 0.035, far, now: 0, v: 0, to: between(0.5, 0.95), t: 0 }; // prettier-ignore
  }
  if (group === 'skull') {
    I = one(plus(I, N, -dot(I, N)));
    const c = [0, 1.655, -0.01];
    // through where it struck, and what is less of it comes away
    let k = dot(N, plus(at, c, -1));
    if (k < 0) ((N = N.map(v => -v)), (k = -k));
    k = clamp(k, 0.008, 0.055);
    return { group, side: 0, h: plus(plus(c, N, k), I, between(0.0, 0.055)), N, I, soft: 0.05, far, now: 0, v: 0, to: between(0.28, 0.6), t: 0 }; // prettier-ignore
  }
  // into the shoulder: from beside the neck, or further out, straight down or slanting, but the arm goes with it
  I = one([clamp(I[0], -0.45, 0.45), -max(0.75, -I[1]), clamp(I[2], -0.45, 0.45)]);
  if (abs(N[0]) < 0.75) N = [0.75 * (N[0] < 0 ? -1 : 1), N[1], N[2]];
  if (N[0] * s < 0) N = N.map(v => -v);
  N = one(plus(N, I, -dot(N, I)));
  const top = [clamp(abs(at[0]), 0.055, 0.135) * s, 1.42, 0],
    h = plus(top, I, between(0.17, 0.36)),
    S = [0.19 * s, 1.4, 0],
    k = dot(N, plus(S, h, -1));
  return { group: 'shoulder', side: s, h: k < 0.05 ? plus(h, N, k - 0.05) : h, N, I, soft: 0.1, far, now: 0, v: 0, to: between(0.34, 0.68), t: 0 }; // prettier-ignore
}
// One more on somebody. list: what is open on them already. A second into the same limb only goes further.
export function adds(list, c) {
  const was = list.find(o => o.group === c.group && o.side === c.side);
  if (was) {
    was.far = min(0.93, max(was.far, c.far) + 0.1);
    if (!was.soft) was.h = plus(was.h, was.I, 0.012);
    was.to = min(1.1, was.to * 1.2);
    return was;
  }
  if (list.length >= MOST) return null;
  list.push(c);
  list.sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group));
  return c;
}
const carrier = c => {
  const r = c.side > 0 ? 1 : 0,
    y = c.h[1];
  if (c.group === 'shoulder' || c.group === 'neck') return PART.chest;
  if (c.group === 'skull') return PART.head;
  if (c.group === 'hand') return PART.handL + r;
  return (c.group === 'arm' ? (y > 1.13 ? PART.armL : PART.foreL) : y > 0.47 ? PART.thighL : PART.shinL) + r;
};
// The one that carries the whole of another away with it: 1 for the first, 0 for none. The arm that hangs by a shoulder is seen to by hangs().
const under = (list, i) => {
  const c = list[i];
  const j = list.findIndex(o => (c.group === 'skull' && o.group === 'neck') || (c.group === 'hand' && o.group === 'arm' && o.side === c.side)); // prettier-ignore
  return j < 0 ? 0 : j + 1;
};
const spring = (c, dt) => {
  c.t += dt;
  const h = min(0.03, dt);
  c.v += ((c.to - c.now) * 130 - c.v * 11) * h;
  c.now = max(0, c.now + c.v * h);
};
export const opening = (list, dt) => {
  for (const c of list) spring(c, dt);
};

// How far a limb that is cut so deep falls open: as its weight takes it, and no further than what still holds it lets it. d, o: the pose; y: how high they are off the ground.
function falls(c, d, o) {
  const p = o + carrier(c) * 8,
    q = [d[p], d[p + 1], d[p + 2], d[p + 3]],
    H = turn(q, cross(c.N, c.I)),
    // how far it is to its end, and where that is now
    long = c.group === 'neck' ? 0.16 : c.group === 'arm' ? c.h[1] - 0.76 : c.h[1] - 0.03,
    e = turn(q, [0, c.group === 'neck' ? long : -long, 0]),
    h = turn(q, c.h),
    high = h[1] + d[p + 5],
    a = c.far,
    least = 0.2 + 0.5 * a * a,
    most = 0.35 + 2.0 * a * a * a,
    k = dot(H, e),
    f = plus(e, H, -k),
    g = plus([0, -1, 0], H, H[1]);
  let to = hypot(...g) < 0.1 ? least : atan2(dot(H, cross(f, g)), dot(f, g));
  if (to < -PI * 0.5) to = most; // it cannot fall that way, and goes the other
  to = clamp(to, least, most);
  // and not into the ground they lie on
  const lies = c.group === 'neck' ? 0.09 : 0.05,
    s = cross(H, f);
  for (let n = 0; n < 8 && to > least; n++) {
    if (high + f[1] * cos(to) + s[1] * sin(to) + k * H[1] > lies) break;
    to = max(least, to - (most - least) / 8);
  }
  return to;
}
// Before every picture, after Moves.write(): how far each is to open, and the arm of an open shoulder hangs down from it. d, o: the pose.
export function hangs(d, o, list) {
  for (const c of list) {
    if (LIMB[c.group]) c.to = falls(c, d, o);
    else if (c.group === 'shoulder') arm(d, o, c);
  }
}
function arm(d, o, s) {
  if (s.now < 1e-3) return;
  const f = about(cross(s.N, s.I), s.now),
    c = o + PART.chest * 8,
    qc = [d[c], d[c + 1], d[c + 2], d[c + 3]],
    q0 = mul(qc, f),
    // where the shoulder comes to be, and what hangs from it as at rest
    S = [0.19 * s.side, 1.4, 0],
    e = plus(turn(f, plus(S, s.h, -1)), s.h),
    W = plus(turn(qc, e), [d[c + 4], d[c + 5], d[c + 6]]),
    way = turn(q0, [0, -1, 0]),
    up = clamp((turn(qc, [0, 1, 0])[1] - 0.2) / 0.5, 0, 1),
    upright = up * up * (3 - 2 * up);
  // down is down: it swings to where its weight takes it, as long as they are upright
  let q = q0;
  if (upright > 0) {
    const m = one(way.map((v, i) => v + ([0, -1, 0][i] - v) * 0.85 * upright)),
      x = cross(way, m),
      w = 1 + dot(way, m),
      n = hypot(...x, w) || 1;
    q = mul([x[0] / n, x[1] / n, x[2] / n, w / n], q0);
  }
  const t = plus(W, turn(q, S), -1);
  for (const i of s.side > 0
    ? [PART.armR, PART.foreR, PART.handR, PART.grip]
    : [PART.armL, PART.foreL, PART.handL])
    d.set([...q, ...t], o + i * 8);
}
// For the graphics card, from k on in d; pose, o: the pose they are in.
export function writes(d, k, list, pose, o) {
  for (let i = 0; i < list.length; i++, k += TEXELS * 4) {
    const c = list[i],
      p = o + carrier(c) * 8,
      q = [pose[p], pose[p + 1], pose[p + 2], pose[p + 3]],
      at = turn(q, c.h);
    for (let j = 0; j < 3; j++) {
      d[k + j] = c.h[j];
      d[k + 4 + j] = c.N[j];
      d[k + 8 + j] = c.I[j];
      d[k + 12 + j] = at[j] + pose[p + 4 + j];
    }
    d[k + 3] = GROUP[c.group] + (c.side > 0 ? 0.5 : 0);
    d[k + 7] = c.soft;
    d[k + 11] = c.now;
    d[k + 15] = under(list, i);
    d.set(q, k + 16);
  }
}
// Whether a place on somebody at rest is beyond a cut.
export const beyond = (c, p) => dot(c.N, plus(p, c.h, -1)) > 0 && (!c.soft || dot(c.I, plus(p, c.h, -1)) < 0);
