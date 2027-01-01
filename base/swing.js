// Blows that nobody recorded: a cut from any side, or a thrust, that goes through a point somebody has chosen. From one description follow the way of the weapon,
// which solid.js can hold against whoever is in its way, and what the body does, so what one sees is what hits.
// A swing: {
//   at      where it is meant to go, [x, y, z] in the body's own space as in moves.js: x to the right, y up, and -z ahead. It may still be moved while they wind up
//   way     which way the edge goes as it gets there, as an angle: 0 to the right, a quarter turn up, half a turn to the left. A thrust has none
//   thrust  true: with the point
//   long    how far the weapon reaches beyond the hand
//   lands   seconds from the first movement until it is there
//   hard    0 to 1, how much of them they put into it: hard ones are wound up further, come faster and take longer to get back from
//   both    both hands on it
//   after   { hand, blade } where the weapon is as it begins, held against something (held() below): there is no winding up then, it goes on from there
//   butt    true: not the blade but the end of the hilt; `thrust` belongs to it. palm: where their left hand goes meanwhile, if it can reach that
//   round   1 or -1: they turn once round, to the left or to the right, before it lands
//   low     0 to 1: down on bent legs for it
//   from    seconds after the first movement from which nothing about it can be changed any more; made here
// }
import { PART, OFF } from './moves.js';

const { sin, cos, min, max, hypot, PI } = Math,
  clamp = (x, a, b) => max(a, min(b, x)),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  unit = v => {
    const l = hypot(...v) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  },
  ease = v => v * v * (3 - 2 * v);
const SHOULDER = [0.185, 1.42, 0],
  HIP = [0, 0.95, 0],
  ARM = 0.52, // from the shoulder to the fist, nearly straight
  AFTER = 0.17, // seconds it still goes on for
  BACK = 0.34, // and until they stand as before
  END = 0.13; // from the fist to the end of the hilt
// asked for when it is needed, because moves.js needs this file too
let up;
const upper = () => [
  PART.chest,
  PART.armL,
  PART.armR,
  PART.foreL,
  PART.foreR,
  PART.handL,
  PART.handR,
  PART.head,
];
export const TAKES = AFTER + BACK;

// The fast part of it: from when, in seconds before it lands.
const fast = s => 0.25 - 0.09 * (s.hard ?? 0.5);
export const swing = o => ({ hard: 0.5, long: 0.93, way: PI, ...o, from: o.lands - fast(o) });

// What does not change while it is under way, worked out again when `at` does.
function plan(s) {
  const key = s.at[0] * 97 + s.at[1] * 13 + s.at[2] + s.way * 1009;
  if (s.key === key) return s.plan;
  s.key = key;
  const { hard } = s,
    // down to whatever is low: the back bends, and the knees with it
    lean = clamp((1.12 - s.at[1]) * (0.62 - 0.3 * (s.low ?? 0)), -0.08, 0.6) + 0.06 + 0.1 * hard,
    across = s.thrust ? -0.55 : cos(s.way),
    ahead = 0.1 + 0.12 * hard + (s.butt ? 0.1 : 0), // their weight goes onto the front foot
    S = shoulder(s.thrust ? 0.35 : 0, lean, [ahead, sinks(lean, s.low)]),
    v = plus(s.at, S, -1),
    D = hypot(...v),
    u = unit(v);
  // the way of the edge, square to the way to the target
  let d = s.thrust ? [0, -1, 0] : [cos(s.way), sin(s.way), 0];
  d = unit(plus(d, u, -dot(d, u)));
  // backhanded there is less room to wind up in
  const room = 1 - 0.27 * max(0, across);
  return (s.plan = {
    u,
    d,
    lean,
    ahead,
    turns: 0.5 + 0.35 * hard,
    across,
    arm: (1.05 + 0.4 * hard) * room,
    lag: (1.0 + 0.55 * hard) * room,
    // the part of the blade that bites is some three quarters out; whoever is nearer than that is met nearer the hand
    r: clamp(D - (s.butt ? END : s.thrust ? s.long - 0.12 : s.long * 0.72), 0.24, s.butt ? ARM - 0.03 : ARM),
    reach: D - ARM - (s.butt ? END : s.long), // more than 0: too far off
  });
}
const ROOM = 1.55;
const sinks = (lean, low = 0) => 0.03 + 0.2 * max(0, lean - 0.1) + 0.26 * low;
// The right shoulder of somebody who has turned (more than 0: to the left), leans forward and has moved their hips [ahead, down].
function shoulder(turn, lean, [ahead, down]) {
  const y = SHOULDER[1] - HIP[1],
    x = SHOULDER[0] * cos(turn),
    z = -SHOULDER[0] * sin(turn);
  return [x, HIP[1] + y * cos(lean) - down, z - y * sin(lean) - ahead];
}
// How they stand t seconds after it began: { hand, tip, blade, edge, turn, lean, w }: where the fist is and which way what it holds and its edge point, how far the
// trunk has turned and leans, and how much of all that there is, 0 to 1, the rest being whatever they stand in otherwise.
export function during(s, t) {
  const q = inside(s, t),
    a = about(s, t);
  if (a) for (const k of ['hand', 'blade', 'tip', 'edge', 'side']) q[k] = turned(q[k], a);
  return q;
}
// How far they have yet to turn before they face whoever it is meant for again: most of the way round goes by before the blade comes.
export function about(s, t) {
  if (!s.round || t <= 0 || t >= s.lands) return 0;
  const p = t / s.lands;
  return s.round * 2 * PI * (ease(p) * 0.75 + ease(min(1, p * 1.15)) * 0.25 - (p > 0.5 ? 1 : 0));
}
const turned = ([x, y, z], a) => [x * cos(a) + z * sin(a), y, -x * sin(a) + z * cos(a)];
// The same, for somebody who does not turn round.
function inside(s, t) {
  const p = plan(s),
    F = fast(s),
    k = t - s.lands,
    e0 = ease(F / (F + AFTER));
  let n, // -1 wound up, 0 at the target, and on
    w = 1;
  if (k < -F) {
    n = -1;
    w = ease(clamp(t / max(0.05, s.lands - F) / 0.85, 0, 1));
  } else {
    n = -1 + ease(clamp((k + F) / (F + AFTER), 0, 1)) / e0;
    if (k > AFTER) w = 1 - ease(clamp((k - AFTER) / BACK, 0, 1));
  }
  let turn = s.thrust ? clamp(0.35 + 0.8 * n, -0.45, 0.45) : -p.across * p.turns * n,
    lean = p.lean * (n < 0 ? 1 + 0.75 * n : 1),
    go = [p.ahead * (n < 0 ? 1 + 1.4 * n : 1), sinks(lean, (s.low ?? 0) * (n < 0 ? 1 + 0.4 * n : 1))];
  const S = shoulder(turn, lean, go),
    { u, d } = p;
  let hand, blade;
  if (s.thrust) {
    const r = n < 0 ? p.r + (p.r - (s.butt ? 0.27 : 0.06)) * n : p.r + (s.butt ? 0.02 : 0.08) * min(1, n);
    hand = plus(S, u, r);
    // drawn back beside the ribs
    if (n < 0) hand = plus(hand, s.butt ? [0.12, -0.52, -0.05] : [0.06, -0.24, 0], -n);
    blade = unit(plus(s.at, hand, -1));
    if (n > 0) blade = u;
    // the point back over the shoulder, the end of the hilt ahead
    if (s.butt) blade = unit(plus([0.5, 0.6, 0], u, -0.8 - 0.25 * n));
  } else {
    const a = p.arm * n,
      far = (p.arm + p.lag) * n,
      // on the left there is no room for the blade behind them: it would lie through their own chest
      b = (n < 0 && p.across > 0.3 ? ROOM * Math.tanh(far / ROOM) : far) + 0.05 * (1 - n * n),
      r = n < 0 ? p.r + (0.36 - p.r) * n * n : p.r + (0.42 - p.r) * min(1, n * n * 2);
    hand = plus(plus(S, u, r * cos(a)), d, r * sin(a));
    blade = plus(plus([0, 0, 0], u, cos(b)), d, sin(b));
    // not through their own chest or head
    const mid = [0, hand[1], S[2] + SHOULDER[0] * sin(turn)],
      off = hypot(hand[0] - mid[0], hand[2] - mid[2]);
    if (hand[1] < 1.85 && off < 0.3) hand[2] -= (0.3 - off) * min(1, 4 * n * n);
  }
  if (s.after) {
    // on from where it was held, over in one go
    const e = ease(clamp(t / max(0.05, s.lands - F * 0.45), 0, 1));
    hand = plus(s.after.hand, plus(hand, s.after.hand, -1), e);
    // round in front of their own face
    hand[2] -= 0.26 * sin(PI * e);
    blade = unit(plus(s.after.blade, plus(blade, s.after.blade, -1), e));
    if (k <= AFTER) w = 1;
    turn *= e;
    lean *= e;
    go = go.map(v => v * e);
    // no further than the arm is long
    const from = shoulder(turn, lean, go),
      v = plus(hand, from, -1);
    hand = plus(from, v, min(1, (ARM + 0.03) / hypot(...v)));
  }
  const side = s.thrust ? cross(blade, d) : cross(d, blade);
  return {
    hand,
    blade,
    tip: plus(hand, blade, s.butt ? -END : s.long),
    edge: d,
    side: unit(side),
    turn,
    lean,
    go,
    n,
    w,
  };
}
// How fast the tip goes as it lands, metres a second.
export function speed(s) {
  const a = during(s, s.lands - 0.012).tip,
    b = during(s, s.lands + 0.012).tip;
  return hypot(...plus(b, a, -1)) / 0.024;
}
// The way the weapon takes, as solid.js wants it: [hand, tip] for n moments from the time it gets fast. Also when each is, in seconds from the moment it lands.
export function ways(s, n = 12) {
  const F = fast(s) * 0.62,
    to = AFTER * 0.8,
    at = i => -F + ((F + to) * i) / (n - 1);
  return { ways: Array.from({ length: n }, (_, i) => { const o = during(s, s.lands + at(i)); return [o.hand, o.tip]; }), at }; // prettier-ignore
}
// Puts it on a body: a a pose of moves.js that already stands somehow, out, o where it is written to. t: seconds since it began. w: how much of it.
export function strike(moves, a, s, t, out, o, w = 1) {
  const q = inside(s, t),
    k = q.w * w,
    a0 = about(s, t),
    UPPER = (up ??= upper());
  if (k < 0.005) return null;
  // which way round the arm goes is settled once, as it sets out (point() in moves.js)
  if (!s.keep || t < s.keep.t || t > s.keep.t + 0.25) s.keep = {};
  s.keep.t = t;
  const { keep } = s;
  // the feet stay where they are, the hips go with it
  moves.write(a, out, o);
  const feet = [PART.footL, PART.footR].map(i => [0, 1, 2].map(c => moves.at[i * 3 + c]));
  a[1] -= q.go[1] * k;
  a[2] -= q.go[0] * k;
  moves.turn(a, [PART.hips], q.turn * 0.45 * k, 1);
  moves.write(a, out, o);
  // turning on one foot, the other is off the ground
  if (a0) feet[s.round > 0 ? 1 : 0][1] += 0.13 * sin(PI * clamp(t / s.lands, 0, 1)) * k;
  feet.forEach((f, i) => stand(moves, a, i, f));
  moves.turn(a, UPPER, q.turn * k, 1);
  moves.turn(a, UPPER, -q.lean * k);
  // the eyes stay on it
  moves.turn(a, [PART.head], -q.turn * 0.85 * k, 1);
  moves.turn(a, [PART.head], q.lean * 0.5 * k);
  const pole = [0.75, -0.75 + max(0, (q.hand[1] - 1.35) * 1.8), 0.45];
  moves.reach(a, 1, q.hand, pole, out, o, k, keep);
  // the hand closes on it so that the edge goes first
  const X = cross(plus([0, 0, 0], q.edge, 1), q.blade);
  moves.point(a, PART.handR, plus(q.edge, q.blade, -dot(q.edge, q.blade)), X, k, keep);
  if (s.both) moves.reach(a, 0, plus(q.hand, q.blade, -0.26), [-0.75, -0.6, 0.3], out, o, k, keep);
  else if (s.palm) {
    // no further than the arm is long
    moves.write(a, out, o);
    const j = PART.armL * 3,
      v = plus(s.palm, [moves.at[j], moves.at[j + 1], moves.at[j + 2]], -1),
      l = hypot(...v);
    moves.reach(a, 0, plus(s.palm, v, -max(0, l - ARM) / l), [-0.75, -0.7, 0.2], out, o, k * ease(clamp((q.n + 1) * 1.4, 0, 1)), keep); // prettier-ignore
  }
  // the other arm balances it
  else if (!s.keeps) {
    const arm = [PART.armL, PART.foreL, PART.handL];
    moves.spin(a, arm, [0, 0, 1], -0.35 * k * (1 - Math.abs(q.n) * 0.4));
    // and gets out of its way on the left
    moves.spin(a, arm, [1, 0, 0], -0.9 * clamp(0.05 - q.hand[0], 0, 0.6) * k);
  }
  if (a0) {
    moves.turn(a, ALL, a0, 1);
    const [x, , z] = turned([a[0], 0, a[2]], a0);
    a[0] = x;
    a[2] = z;
    return { ...during(s, t), w: k };
  }
  return { ...q, w: k };
}
const ALL = Array.from({ length: 15 }, (_, i) => i);
// ---- turning one away
// Where something has to be held to stop a blow, in the space of whoever holds it: { at, way, comes }: the place it will come through, how the weapon lies there, and
// which way it goes. blow: a swing of somebody at from, who faces yaw; o: whoever it is meant for, facing oyaw. early: how far before it gets there it is met, metres.
export function stops(s, from, yaw, o, oyaw, early = 0.3) {
  const v = max(4, speed(s)),
    q = i => placed([[during(s, i).hand, during(s, i).tip]], from, yaw)[0],
    [h, t] = q(s.lands - (s.thrust ? 0.02 : early / v)),
    [h1, t1] = q(s.lands),
    to = own(t, o, oyaw),
    ho = own(h, o, oyaw),
    k = s.thrust ? 0.85 : 0.7,
    at = ho.map((p, i) => p + (to[i] - p) * k),
    end = own(t1, o, oyaw).map((p, i) => own(h1, o, oyaw)[i] * (1 - k) + p * k);
  // in front of them, not inside them
  at[2] = min(at[2], -0.34);
  return {
    at,
    way: s.thrust ? [1, 0, 0] : unit(plus(to, ho, -1)),
    comes: s.thrust ? unit(plus(to, ho, -1)) : unit(plus(end, at, -1)),
  };
}
// Puts what they hold there. q: from stops(); how: { shield, long }. w: how much of it.
export function parries(moves, a, q, { shield, long = 0.93, both }, w, out, o) {
  const { at, way, comes } = q;
  if (shield) {
    // the flat of it towards whoever strikes: mostly ahead, a little towards the side it comes from
    const face = unit(plus([0, 0, -1], comes, -0.5)),
      along = unit(plus([0.8, 0.5, 0], face, -dot([0.8, 0.5, 0], face))),
      hand = plus(plus(at, along, 0.11), face, -0.09);
    moves.turn(a, [PART.chest], -0.12 * w, 1);
    moves.reach(a, 0, hand, [-0.8, -0.7, 0.2], out, o, w);
    moves.point(a, PART.foreL, along, face.map(v => -v), w); // prettier-ignore
    return;
  }
  const { hand, blade: B } = held(q, long),
    edge = comes.map(v => -v);
  moves.reach(a, 1, hand, [0.8, -0.7, 0.3], out, o, w);
  moves.point(a, PART.handR, edge.map((v, i) => v - B[i] * dot(edge, B)), cross(edge, B), w); // prettier-ignore
  if (both) moves.reach(a, 0, plus(hand, B, 0.6), [-0.7, -0.7, 0.2], out, o, w);
}
// Where hand and blade are then: square to the blade that comes, the point up, or across to the left when it comes down.
export function held({ at, way, comes }, long = 0.93) {
  let blade = unit(cross(way, comes));
  if (blade[1] * 1.0 - blade[0] * 0.7 < 0) blade = blade.map(v => -v);
  const hand = plus(at, blade, -min(0.42, long * 0.45));
  hand[2] = min(hand[2], -0.24);
  return { hand, blade };
}
// Bends a leg so that its ankle is at `to` again. side: 0 left, 1 right. After write().
function stand(moves, a, side, to) {
  const thigh = PART.thighL + side,
    shin = PART.shinL + side,
    S = [0, 1, 2].map(c => moves.at[thigh * 3 + c]),
    A = hypot(...OFF[shin]),
    B = hypot(...OFF[PART.footL + side]),
    v = plus(to, S, -1),
    l = hypot(...v) || 1,
    D = clamp(l, 0.2, A + B - 0.004),
    n = v.map(q => q / l),
    along = (A * A - B * B + D * D) / (2 * D),
    off = Math.sqrt(max(0, A * A - along * along)),
    // the knee goes the way the toes point
    toe = [side ? 0.2 : -0.2, 0, -1],
    e = unit(plus(toe, n, -dot(toe, n))),
    E = plus(plus([0, 0, 0], n, along), e, off);
  moves.point(a, thigh, E, [1, 0, 0]);
  moves.point(a, shin, plus(plus([0, 0, 0], n, D), E, -1), [1, 0, 0]);
}
// ---- where to, from one body to another
// The way of a weapon in the world, for somebody at from { x, y, z, tall } who faces yaw.
export function placed(list, { x, y, z, tall = 1 }, yaw) {
  const c = cos(yaw) * tall,
    n = sin(yaw) * tall,
    w = p => [x + c * p[0] + n * p[2], y + p[1] * tall, z - n * p[0] + c * p[2]];
  return list.map(([a, b]) => [w(a), w(b)]);
}
// A place in the world, as they have it in front of them.
export function own(p, { x, y, z, tall = 1 }, yaw) {
  const c = cos(yaw) / tall,
    n = sin(yaw) / tall,
    dx = p[0] - x,
    dz = p[2] - z;
  return [c * dx - n * dz, (p[1] - y) / tall, n * dx + c * dz];
}
// What a blow of theirs would be, seen from outside: whether somebody has done the same before (much the same height, side and kind).
export const kindOf = s =>
  (s.thrust ? 9 : Math.round(s.way / (PI / 4)) & 7) + 10 * (s.at[1] > 1.42 ? 2 : s.at[1] < 0.75 ? 0 : 1);
