// A body as something that can be hit: where its head, trunk, arms and legs are this moment, and the weapon and the shield it holds. A blow or an
// arrow is followed along its real way (blow, line) and stops at the first of them it meets. Bodies come from a Crowd (Crowd.solid) or a
// Traveller (Fight makes one of itself).
import { SHED } from './shed.js';
import { PART, LANDS } from './moves.js';

// What each part is called by those who ask: 'head', 'chest', 'belly', 'arm', 'leg', and the things: 'shield', 'blade'.
// [name, side (-1 left, 1 right, 0 middle), the part of moves.js that carries it, from, to (at rest), radius]
const BODY = [
  ['head', 0, PART.head, [0, 1.56, 0], [0, 1.7, 0], 0.105],
  ['neck', 0, PART.chest, [0, 1.47, 0], [0, 1.53, 0.005], 0.055],
  ['chest', 0, PART.chest, [0, 1.2, 0], [0, 1.4, 0], 0.17],
  ['belly', 0, PART.hips, [0, 0.95, 0], [0, 1.1, 0], 0.155],
  ['arm', -1, PART.armL, [-0.19, 1.4, 0], [-0.222, 1.13, 0], 0.07],
  ['arm', 1, PART.armR, [0.19, 1.4, 0], [0.222, 1.13, 0], 0.07],
  ['arm', -1, PART.foreL, [-0.222, 1.13, 0], [-0.23, 0.84, 0], 0.055],
  ['arm', 1, PART.foreR, [0.222, 1.13, 0], [0.23, 0.84, 0], 0.055],
  ['leg', -1, PART.thighL, [-0.09, 0.9, 0], [-0.09, 0.47, 0], 0.09],
  ['leg', 1, PART.thighR, [0.09, 0.9, 0], [0.09, 0.47, 0], 0.09],
  ['leg', -1, PART.shinL, [-0.09, 0.47, 0], [-0.09, 0.06, 0], 0.075],
  ['leg', 1, PART.shinR, [0.09, 0.47, 0], [0.09, 0.06, 0], 0.075],
];
const LOW = new Set([
  PART.foreL,
  PART.foreR,
  PART.shinL,
  PART.shinR,
  PART.handL,
  PART.handR,
  PART.footL,
  PART.footR,
]);
// Too small to be aimed at with a blade, but something small that flies can go through a hand or a foot.
const ENDS = [
  ['arm', -1, PART.handL, [-0.23, 0.84, 0], [-0.232, 0.73, -0.01], 0.042],
  ['arm', 1, PART.handR, [0.23, 0.84, 0], [0.232, 0.73, -0.01], 0.042],
  ['leg', -1, PART.footL, [-0.09, 0.04, 0.02], [-0.09, 0.035, -0.15], 0.042],
  ['leg', 1, PART.footR, [0.09, 0.04, 0.02], [0.09, 0.035, -0.15], 0.042],
];
// Where the shield sits on the left forearm at rest, facing outwards; crowd.js draws it there.
export const BOARD = { at: [-0.3, 1.0, 0], out: [-1, 0, 0], r: 0.33 };
// A tall one hangs there across the arm: how far it goes up and down from the middle of the arm when that is held in front, and half its width.
export const TALL = { up: 0.36, low: 0.76, wide: 0.33 };
// The thing in the right hand at rest, by GEAR: from and to. A spear stands beside its owner, the others point the way the hand does.
export const HELD = {
  0: [
    [0.23, 0.84, 0.35],
    [0.23, 0.84, -0.8],
  ],
  1: [
    [0.25, 0.05, -0.03],
    [0.25, 2.24, -0.03],
  ],
  4: [
    [0.23, 0.84, 0],
    [0.23, 0.84, -0.93],
  ],
  5: [
    [0.23, 0.84, 0.05],
    [0.23, 0.84, -0.68],
  ],
};
HELD[15] = [[0.25, -0.35, -0.03], [0.25, 3.95, -0.03]]; // a pike
for (const [k, { from, to }] of Object.entries(SHED)) HELD[k] = [[0.23, 0.84, -from], [0.23, 0.84, -to]]; // prettier-ignore
// A point of a part, moved as the part is. d, o: a pose as Moves.write leaves it.
export function moved(d, o, part, p, out = [0, 0, 0]) {
  const q = o + part * 8,
    [x, y, z] = p,
    X = d[q],
    Y = d[q + 1],
    Z = d[q + 2],
    W = d[q + 3],
    a = 2 * (Y * z - Z * y),
    b = 2 * (Z * x - X * z),
    c = 2 * (X * y - Y * x);
  out[0] = x + W * a + Y * c - Z * b + d[q + 4];
  out[1] = y + W * b + Z * a - X * c + d[q + 5];
  out[2] = z + W * c + X * b - Y * a + d[q + 6];
  return out;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// How near two pieces of line come to each other, squared, and where on the first.
function near(a, b, c, d) {
  const u = sub(b, a),
    v = sub(d, c),
    w = sub(a, c),
    A = dot(u, u) || 1e-9,
    B = dot(u, v),
    C = dot(v, v) || 1e-9,
    D = dot(u, w),
    E = dot(v, w),
    den = A * C - B * B;
  let s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : 0;
  const t = clamp((B * s + E) / C, 0, 1);
  s = clamp((B * t - D) / A, 0, 1);
  const p = along(a, b, s),
    m = along(c, d, t),
    q = sub(p, m);
  return [dot(q, q), p, m];
}
export class Solid {
  // caps: [{ part, side, a, b, r }]; blade: { a, b } or null, guard: whether it is held in the way; shield: { at, out, r } or null.
  constructor({ caps, ends = [], blade = null, shield = null, guard = 0 }) {
    Object.assign(this, { caps, ends, blade, shield, guard });
  }
  // Out of a pose. o: { x, y, z, yaw, tall }; gear: what is in the hand; board: whether there is a shield on the arm.
  static from(d, at, { x, y, z, yaw, tall = 1 }, { gear = -1, board = false, guard = 0 } = {}) {
    const c = Math.cos(yaw) * tall,
      s = Math.sin(yaw) * tall,
      w = (part, p) => {
        const q = moved(d, at, part, p);
        return [x + c * q[0] + s * q[2], y + q[1] * tall, z - s * q[0] + c * q[2]];
      },
      cap = ([name, side, part, a, b, r]) => ({
        part: name,
        side,
        bone: part,
        low: LOW.has(part),
        a: w(part, a),
        b: w(part, b),
        r: r * tall,
      }),
      caps = BODY.map(cap),
      h = HELD[gear];
    let shield = null;
    if (board) {
      const m = w(PART.foreL, BOARD.at),
        n = sub(w(PART.foreL, [BOARD.at[0] - 1, BOARD.at[1], BOARD.at[2]]), m);
      shield = { at: m, out: n.map(v => v / tall), r: BOARD.r * tall };
      if (board === 'tall') {
        const way = p => sub(w(PART.foreL, p), m).map(v => v / tall);
        shield.down = way([BOARD.at[0], BOARD.at[1], BOARD.at[2] + 1]);
        shield.across = way([BOARD.at[0], BOARD.at[1] + 1, BOARD.at[2]]);
        shield.k = tall;
      }
    }
    return new Solid({
      caps,
      ends: ENDS.map(cap),
      blade: h && { a: w(PART.grip, h[0]), b: w(PART.grip, h[1]) },
      shield,
      guard,
    });
  }
  // Whether the piece of line from a to b goes through the shield; where.
  #board(a, b, thick) {
    const { shield: S } = this;
    if (!S) return null;
    const p = dot(sub(a, S.at), S.out),
      q = dot(sub(b, S.at), S.out);
    if (p * q > 0 && Math.min(Math.abs(p), Math.abs(q)) > thick) return null;
    const m = along(a, b, Math.abs(p - q) < 1e-6 ? 0.5 : clamp(p / (p - q), 0, 1)),
      e = sub(m, S.at);
    if (S.down) {
      const v = dot(e, S.down) / S.k,
        u = Math.abs(dot(e, S.across)) / S.k,
        t = thick / S.k;
      return v > -TALL.up - t && v < TALL.low + t && u < TALL.wide + t ? m : null;
    }
    return dot(e, e) < (S.r + thick) ** 2 ? m : null;
  }
  // What a thing that lies from a to b touches now: { part, side, x, y, z }, or null. wide: how far away a weapon held up still catches it.
  touch(a, b, thick = 0.02, wide = this.guard > 0.4 ? 0.13 : 0.035, small = false) {
    const m = this.#board(a, b, thick);
    if (m) return { part: 'shield', side: -1, x: m[0], y: m[1], z: m[2] };
    if (this.blade) {
      const [dd, p] = near(a, b, this.blade.a, this.blade.b);
      if (dd < (wide + thick) ** 2) return { part: 'blade', side: 1, x: p[0], y: p[1], z: p[2] };
    }
    let best = null,
      least = 1e9;
    for (const c of small ? [...this.caps, ...this.ends] : this.caps) {
      const [dd, p, m] = near(a, b, c.a, c.b),
        k = Math.sqrt(dd) - c.r - thick;
      if (k < 0 && k < least) {
        least = k;
        best = { part: c.part, side: c.side, low: c.low, bone: c.bone, cap: c, x: p[0], y: p[1], z: p[2], m };
      }
    }
    return best;
  }
  // The first thing something small meets on its way from p to q (an arrow), and how far along, 0 to 1.
  line(p, q) {
    const n = Math.max(1, Math.ceil(Math.hypot(...sub(q, p)) / 0.09));
    for (let i = 0; i < n; i++) {
      const t = this.touch(along(p, q, i / n), along(p, q, (i + 1) / n), 0.015, undefined, true);
      if (t) return { ...t, k: (i + 0.5) / n };
    }
    return null;
  }
  // The same for something that is known to reach them, but not where: somewhere on the side it comes from, the larger parts more often. way: one long.
  // on: 'shield' for somewhere on that, or null if they hold none.
  anywhere(way, on, chance = Math.random) {
    const S = this.shield;
    if (on === 'shield') {
      if (!S) return null;
      const across = S.across ?? [S.out[2], 0, -S.out[0]],
        l = Math.hypot(...across) || 1,
        a = across.map(v => v / l),
        n = Math.hypot(...S.out) || 1,
        o = S.out.map(v => v / n),
        up = [o[1] * a[2] - o[2] * a[1], o[2] * a[0] - o[0] * a[2], o[0] * a[1] - o[1] * a[0]],
        t = chance() * 6.283,
        k = Math.sqrt(chance()) * S.r * 0.85,
        [x, y, z] = S.at.map((v, i) => v + k * (Math.cos(t) * a[i] + Math.sin(t) * up[i]));
      return { part: 'shield', side: -1, x, y, z };
    }
    const all = [...this.caps, ...this.ends],
      large = c => c.r * (Math.hypot(...sub(c.b, c.a)) + c.r),
      sum = all.reduce((n, c) => n + large(c), 0),
      bare = new Solid({ caps: this.caps, ends: this.ends });
    for (let i = 0; i < 8; i++) {
      let u = chance() * sum;
      const c = all.find(c => (u -= large(c)) < 0) ?? all[2],
        m = along(c.a, c.b, chance()).map(v => v + (chance() - 0.5) * 1.6 * c.r),
        hit = bare.line(
          m.map((v, i) => v - way[i] * 1.2),
          m.map((v, i) => v + way[i] * 0.4),
        );
      if (hit) return hit;
    }
    return null;
  }
  // A weapon on its way: ways is a list of [hand, tip], one after the other. The first thing it meets, which way it was going then (dx, dy, dz, one long),
  // and how long after the moment the movement is said to land (when, in seconds of the movement; see sweep).
  // at(i): when each of them is, for a blow that was not recorded (swing.js).
  blow(ways, thick = 0.03, at) {
    for (let i = 1; i < ways.length; i++) {
      const [a0, b0] = ways[i - 1],
        [a1, b1] = ways[i];
      for (let k = 0; k < 3; k++) {
        const u = k / 3,
          t = this.touch(along(a0, a1, u), along(b0, b1, u), thick);
        if (!t) continue;
        const v = sub(b1, b0),
          edge = sub(b1, a1),
          x = t.cap && sub(t.cap.b, t.cap.a),
          n = x && Math.hypot(...x),
          l = Math.hypot(...v) || 1,
          // how straight it comes: 1 at the middle of what it meets, 0 when it only slides past
          e = t.m && sub(t.m, [t.x, t.y, t.z]),
          g = e && Math.hypot(...e);
        return {
          ...t,
          axis: n ? x.map(c => c / n) : null,
          square: g > 1e-6 ? Math.max(0, dot(v, e) / (l * g)) : 1,
          dx: v[0] / l,
          dy: v[1] / l,
          dz: v[2] / l,
          lie: edge.map(c => c / (Math.hypot(...edge) || 1)), // and how the weapon lay
          when: at ? at(i - 1 + u) : ((i - 1 + u) / (STEPS - 1)) * (BEFORE + AFTER) - BEFORE,
        };
      }
    }
    return null;
  }
  // The middle of the trunk, and how high the head is.
  get mid() {
    return along(this.caps[2].a, this.caps[3].b, 0.5);
  }
  get high() {
    return this.caps[0].b[1];
  }
  // Where a blow meant for the head should go: a little above the middle of it.
  get head() {
    return along(this.caps[0].a, this.caps[0].b, 0.85);
  }
}

// Where something that flies along dx, dy, dz and has met a part (hit, from line) has come through the skin: back from there, to where that part begins.
export function entry({ x, y, z, dx, dy, dz, cap }) {
  const u = cap && sub(cap.b, cap.a),
    l = u && Math.hypot(...u),
    way = [dx, dy, dz];
  if (!l) return { x, y, z };
  const c = u.map(v => v / l),
    e = sub([x, y, z], cap.a),
    flat = v => v.map((a, i) => a - dot(v, c) * c[i]), // across the bone
    E = flat(e),
    W = flat(way),
    A = dot(W, W),
    B = dot(E, W),
    D = B * B - A * (dot(E, E) - cap.r ** 2);
  if (A < 0.02 || D < 0) return { x, y, z };
  const t = clamp((B + Math.sqrt(D)) / A, 0, 2.5 * cap.r);
  return { x: x - t * dx, y: y - t * dy, z: z - t * dz };
}

// ---- the way a weapon goes in a recorded blow
const LIMB = {
  'punch-cross': [PART.foreR, [0.222, 1.13, 0], [0.23, 0.79, 0]],
  'punch-jab': [PART.foreL, [-0.222, 1.13, 0], [-0.23, 0.79, 0]],
  'melee-hook': [PART.foreR, [0.222, 1.13, 0], [0.23, 0.79, 0]],
  'kick-front': [PART.shinL, [-0.09, 0.47, 0], [-0.09, 0.02, -0.1]],
};
const SHOULDER = 1.4,
  kept = new Map(),
  AFTER = 0.13,
  STEPS = 27;
export const BEFORE = 0.2;
// Hand and tip in the body's own space from a little before a blow lands to a little after; and where the tip is as it goes past straight ahead:
// { ways, x, y, far }. long: how far the weapon reaches beyond the hand; 0: a fist or a foot.
export function sweep(moves, name, long) {
  const key = name + long;
  if (kept.has(key)) return kept.get(key);
  const d = new Float32Array(128),
    limb = !long && (LIMB[name] ?? LIMB['punch-cross']),
    lands = LANDS[name] ?? moves.long(name) * 0.4,
    ways = Array.from({ length: STEPS }, (_, i) => {
      moves.write(moves.sample(name, lands - BEFORE + ((BEFORE + AFTER) * i) / (STEPS - 1)), d, 0);
      return limb
        ? [moved(d, 0, limb[0], limb[1]), moved(d, 0, limb[0], limb[2])]
        : [moved(d, 0, PART.grip, [0.23, 0.84, 0]), moved(d, 0, PART.grip, [0.23, 0.84, -long])];
    });
  let best = ways[0][1],
    least = 1e9;
  for (const [, t] of ways) {
    const k = Math.abs(t[0]) + 0.8 * Math.max(0, 0.9 - -t[2]);
    if (k < least) {
      least = k;
      best = t;
    }
  }
  const o = { ways, x: best[0], y: best[1], far: -best[2] };
  kept.set(key, o);
  return o;
}
// How far the arms are to be raised (or, less than 0, lowered) for a blow to go that high, by somebody that tall: the recorded ones all go where they go.
export function raised(s, high, tall = 1) {
  const far = Math.max(0.7, s.far),
    to = Math.atan2(high / tall - SHOULDER, far) - Math.atan2(s.y - SHOULDER, far);
  return clamp(to, -0.75, 0.75);
}
// That way in the world, for somebody at `from` { x, y, z, tall } who faces yaw, so that it goes through `at` { x, y, z }. loose: how much further than
// they can reach it may be moved to get there.
export function aimed(s, from, yaw, at, loose = 0.7) {
  const c = Math.cos(yaw),
    n = Math.sin(yaw),
    tall = from.tall ?? 1,
    ex = at.x - from.x,
    ez = at.z - from.z,
    ahead = -(n * ex + c * ez), // how far in front of them, and how far to the right
    right = c * ex - n * ez,
    fwd = clamp(ahead + 0.12 - s.far * tall, -1.6, loose),
    side = clamp(right - s.x * tall, -loose, loose),
    up = at.y - from.y - s.y * tall,
    w = p => {
      const x = p[0] * tall + side,
        z = p[2] * tall - fwd;
      return [from.x + c * x + n * z, from.y + p[1] * tall + up, from.z - n * x + c * z];
    };
  return s.ways.map(([a, b]) => [w(a), w(b)]);
}
