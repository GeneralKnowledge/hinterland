// How the living take hold of the dead, and carry what is left of them: where each hand is, and how far whoever does it has to bend for it. moves.js puts it
// on a body (`drags`, `lifts`, `bears` on a person of the crowd); the limp body that hangs from those hands is haul.js.
//   drags { by, side, both }   by 'shoulders', 'arms', 'arm', 'legs' or 'leg'; side: which one of theirs, -1 left, 1 right; both: two do it side by side, an arm each
//          'collar', or with guard: with the right hand only and backwards, so that the left is free to hold a shield up over both
//   lifts { end }              two between whom somebody hangs: 'head' walks behind and has them under the arms, 'feet' walks in front, between the knees
//   bears { what, low }        an 'arm', a 'leg', a 'head' or a 'weapon' that is taken away; low: only from the elbow or the knee down
// Nobody does it quite like the next one: how high they hold, whether they go forwards or backwards, with which hand, over which shoulder.
import { hash } from './random.js';

const { min, max, hypot, sin, cos, acos, asin, PI } = Math;
export const APART = 1.28; // metres between two who carry somebody
const own = (id, n) => hash(id, n, 5611),
  about = (id, n) => 2 * own(id, n) - 1;

// { way: 1 they walk forwards, -1 backwards; hands: where the left and the right one is, [right, up, back], or null; one: it is held out towards the body
//   with whichever arm that is; pace: metres a second }
const SHOULDERS = { by: 'shoulders' },
  kept = new Map();
export function grip(how, id) {
  if (!how.by && !how.end) how = SHOULDERS;
  const guard = how.by === 'collar' || !!how.guard,
    key = `${id} ${how.end ?? how.by}${how.both ? 2 : ''}${guard ? 'g' : ''}`;
  let g = kept.get(key);
  if (g) return g;
  const h = n => about(id, n),
    two = (x, y, z) => [-1, 1].map(s => [s * x, y, z]);
  if (guard) g = { way: -1, one: true, hands: two(0.16, 0.8 + 0.07 * h(2), -0.46) };
  else if (how.end === 'feet') g = { way: 1, hands: two(0.27 + 0.02 * h(1), 0.9 + 0.04 * h(2), -0.02) };
  else if (how.end) g = { way: 1, hands: two(0.19, 0.95 + 0.05 * h(2), -0.42) };
  else if (how.both) g = { way: 1, one: true, hands: two(0.27, 0.89 + 0.03 * h(2), 0.12) };
  else if (how.by === 'shoulders') g = { way: -1, hands: two(0.19, 0.66 + 0.14 * h(2), -0.46 - 0.04 * h(3)) };
  else if (how.by === 'legs')
    g =
      own(id, 4) < 0.4
        ? { way: 1, hands: two(0.25, 0.78 + 0.05 * h(2), 0.04) } // like the shafts of a barrow
        : { way: -1, hands: two(0.13 + 0.03 * h(1), 0.76 + 0.1 * h(2), -0.48) };
  else if (how.by !== 'arms' && own(id, 5) < 0.5) g = { way: 1, one: true, hands: two(0.28, 0.89 + 0.04 * h(2), 0.12) };
  else g = { way: -1, hands: two(how.by === 'arms' ? 0.14 + 0.03 * h(1) : 0.05, 0.76 + 0.1 * h(2), -0.5) }; // prettier-ignore
  g.right = guard || own(id, 6) < 0.62; // which hand, if it is one
  g.pace = (how.end ? 0.85 : how.both ? 0.8 : g.way > 0 ? 0.7 : 0.6) * (1 + 0.12 * h(7));
  if (kept.size > 400) kept.clear();
  kept.set(key, g);
  return g;
}

// ---- the one who has hold
const TRUNK = [10, 9],
  HANDS = [0, 1],
  LONG = 0.515; // an arm, nearly straight
// Bends hips, back and knees until the shoulders are near enough to the hands. at: [left, right], places or null. ahead: how far the back is bowed at the least.
function stoop(moves, a, k, at, out, o, ahead) {
  const were = Float64Array.from(a),
    // what is beside them does not get nearer by bowing: then it is the knees
    side = max(0, min(1, (max(...at.map(h => h?.[2] ?? -9)) + 0.3) / 0.25)),
    does = s => {
      a.set(were);
      // the back first, the knees when that is not enough
      const deep = (1 - side) * max(0, (s - 0.25) / 0.75) ** 1.4 + side * s,
        bow = s * (1 - 0.8 * side),
        up = acos(1 - 0.62 * min(0.7, deep)), // no lower than on their heels
        down = asin(min(1, (sin(up) * 0.46) / 0.385));
      a[1] -= (0.46 * (1 - cos(up)) + 0.385 * (1 - cos(down))) * k;
      moves.turn(a, [0], -(0.15 * ahead + 0.8 * bow) * k);
      moves.turn(a, TRUNK, -(ahead + 1.25 * bow) * k);
      moves.turn(a, [9], (0.45 * ahead + 0.75 * bow) * k); // looking at what they do, and not at their own belly
      moves.turn(a, [1, 2], up * k);
      moves.turn(a, [3, 4], -down * k);
      moves.write(a, out, o);
      return max(...HANDS.map(i => (at[i] ? hypot(...[0, 1, 2].map(c => at[i][c] - moves.at[(5 + i) * 3 + c])) : 0))); // prettier-ignore
    };
  let lo = 0,
    hi = 1;
  if (does(0) < LONG) return;
  for (let i = 0; i < 6; i++) {
    const s = (lo + hi) / 2;
    if (does(s) > LONG) lo = s;
    else hi = s;
  }
  does(hi);
}
// how.grips: where the hands are now, [left, right], if a limp body says so (haul.js).
export function drags(moves, a, k, how, t, out, o, id = 0) {
  const g = grip(how, id),
    at = how.grips ?? g.hands.map((h, i) => (g.one && !!i !== g.right ? null : h)),
    // going backwards one leans away from the weight, going forwards into it
    heavy = how.end ? (how.end === 'feet' ? 0.04 : -0.02) : g.way > 0 ? 0.17 : 0.26;
  stoop(moves, a, k, at, out, o, heavy + 0.08 * about(id, 8));
  // a jerk with every step
  const pull = 0.035 * sin(t * 4 * PI);
  moves.turn(a, TRUNK, pull * k);
  if (g.one && !how.end) {
    const i = at[0] ? 0 : 1,
      z = at[i]?.[2] ?? 0;
    // the shoulder of that arm goes with it, the face stays to the front
    moves.turn(a, [10], (i ? -1 : 1) * 0.5 * max(-0.3, min(1, z / 0.12)) * k, 1);
  }
  for (const i of HANDS)
    if (at[i]) {
      const s = i ? 1 : -1,
        z = at[i][2];
      moves.reach(a, i, at[i], z > -0.1 ? [s * 0.5, 0.1, 1] : [s * 0.7, 0.05, 0.6], out, o, k);
    }
}

// Low, on bent knees, with the head up to see: whatever the legs do otherwise, standing, walking or running, they do it like that. deep: 0 to 1.
export function ducks(moves, a, k, { deep = 0.6 }, t, out, o, id = 0) {
  const d = deep * (0.9 + 0.2 * own(id, 21)) * k,
    up = acos(1 - 0.62 * min(0.75, d * 0.2)),
    down = asin(min(1, (sin(up) * 0.46) / 0.385)),
    bow = d * (0.62 + 0.3 * own(id, 22));
  a[1] -= 0.46 * (1 - cos(up)) + 0.385 * (1 - cos(down));
  moves.turn(a, [0], -0.25 * bow);
  moves.turn(a, TRUNK, -bow);
  moves.turn(a, [9], 0.85 * bow);
  moves.turn(a, [1, 2], up);
  moves.turn(a, [3, 4], -down);
}

// ---- the one who takes something away. Where it is held: hands as above, end: where the hand, the foot or the point of it is, to: which way the rest of it goes
export function load(how, id) {
  const { what, low } = how,
    x = own(id, 11) < 0.7 ? 1 : -1, // which side
    h = n => about(id, n),
    r = [x * (0.31 + 0.03 * h(12)), 0.83, 0.02 + 0.05 * h(13)],
    way = own(id, 14),
    hands = [null, null],
    side = x > 0 ? 1 : 0;
  hands[side] = r;
  if (what === 'head') {
    // by the hair, a little away from them; or in front, in both hands
    if (way < 0.6) return { hands, mid: [r[0], r[1] - 0.17, r[2]], to: [0, -1, 0], sways: 1 };
    const y = 1.02 + 0.05 * h(15);
    return { hands: [[-0.13, y, -0.33], [0.13, y, -0.33]], mid: [0, y + 0.02, -0.34], to: [0.1, -1, 0.1] }; // prettier-ignore
  }
  const long = what === 'leg' ? (low ? 0.24 : 0.42) : what === 'arm' ? (low ? 0.17 : 0.28) : 0.42; // from the middle to the end
  if (what === 'arm' && way < 0.55)
    return { hands, mid: [r[0], r[1] - long + 0.02, r[2]], to: [0, 1, 0], sways: 1 };
  if (what === 'leg' && low && way < 0.4) return { hands, mid: [r[0], r[1] - long + 0.02, r[2]], to: [0, 1, 0], sways: 1 }; // prettier-ignore
  if (what !== 'arm' && way < 0.75) {
    // over the shoulder: held by its end in front of them
    const at = [x * 0.2, 1.24 + 0.03 * h(15), -0.3],
      l = hypot(0.24, 0.3),
      to = [0, -0.24 / l, -0.3 / l];
    hands[side] = at;
    const deep = what === 'weapon' ? 0.05 : 0.06;
    return {
      hands,
      mid: at.map((v, c) => v - to[c] * (long - deep) + (c === 1 ? 0.03 : 0)),
      to: what === 'weapon' ? to.map(v => -v) : to,
    }; // that one by its handle
  }
  // across both arms, in front
  const y = 1.0 + 0.05 * h(15),
    apart = min(0.2, long * 0.7),
    to = [x, 0.12 * h(16), 0.05],
    l = hypot(...to);
  return { hands: [[-apart, y - 0.04, -0.33], [apart, y - 0.04, -0.33]], mid: [0, y + 0.03, -0.34], to: to.map(v => v / l) }; // prettier-ignore
}
export function carries(moves, a, k, how, t, out, o, id = 0) {
  const L = load(how, id),
    swing = L.sways ? 0.05 * sin(t * 2 * PI + 6 * own(id, 17)) : 0;
  // it goes with whatever the hips do, as the arms that hold it
  const lift = (moves.write(a, out, o)[10 * 3 + 1] - 1.1) * 0.8,
    held = [0, lift, swing];
  if (!L.sways) moves.turn(a, [10], (L.hands[0] && L.hands[1] ? 0.09 : 0.03) * k);
  L.hands.forEach((h, i) => {
    if (!h) return;
    const s = i ? 1 : -1;
    moves.reach(a, i, h.map((v, c) => v + held[c]), [s * 0.6, -0.6, 0.7], out, o, k); // prettier-ignore
  });
  how.held = held;
}
// Where that is in the world, for whoever draws it: { at: its middle, q: how it is turned from hanging down at rest; a weapon: from pointing ahead }.
// p: the person, with bears; what: that, if it is not on them.
export function heldAt(p, how = p.bears) {
  const L = load(how, p.id),
    move = p.bears?.held ?? [0, 0, 0],
    tall = p.tall ?? 1,
    c = cos(p.yaw),
    s = sin(p.yaw),
    [x, y, z] = L.mid.map((v, i) => (v + move[i]) * tall),
    to = [c * L.to[0] + s * L.to[2], L.to[1], c * L.to[2] - s * L.to[0]],
    rest = how.what === 'weapon' ? [0, 0, -1] : [0, -1, 0],
    w = 1 + rest[0] * to[0] + rest[1] * to[1] + rest[2] * to[2],
    q = w < 1e-4 ? [c, 0, -s, 0] : [rest[1] * to[2] - rest[2] * to[1], rest[2] * to[0] - rest[0] * to[2], rest[0] * to[1] - rest[1] * to[0], w], // prettier-ignore
    l = hypot(...q);
  // a head looks where they look, or away from them
  const turn = how.what === 'head' ? p.yaw + 1.2 * about(p.id, 18) : 0,
    [e, f] = [sin(turn / 2), cos(turn / 2)],
    [X, Y, Z, W] = q.map(v => v / l);
  return {
    at: [p.x + c * x + s * z, p.y + y, p.z + c * z - s * x],
    q: [X * f - Z * e, Y * f + W * e, Z * f + X * e, W * f - Y * e],
  };
}
