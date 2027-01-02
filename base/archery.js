// People who shoot: how a bow is held and drawn (for atwork.js), and when somebody in a fight looses an arrow and where they stand to do it (for brawl.js).
// The arrow itself is as real as the player's own (arrows.js): it flies to where its mark will be if they go on as they are, and whatever is in its way
// stops it: a wall, a shield, somebody else.
// An entry of People.fray whose gear is GEAR.bow is an archer. More can be said about one: lead(f, o, foe, D): where they have to go first, { x, z, v }, or null once
// they are there; reach: how far off their foe may be before they give up; stays: they do not move from their place by themselves;
// lift: they stand on a bench so high, to see over what is in front of them; leans: how far
// they lean out over it.
import { PART, JOINT } from './moves.js';
import { WOOD, STRAW, IRON } from './stuff.js';
import { stick } from './goods.js';
import { add, mix, unit, cross, arm } from './grips.js';
import { between as halfway } from './sheathed.js';

const { sin, cos, hypot, atan2, min, max, abs, exp } = Math,
  no = { solid: false },
  between = (a, b) => a + (b - a) * Math.random(),
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  TIPS = [
    [0, 0.72, 0.18],
    [0, -0.72, 0.18],
  ];
export const HIGH = 1.45, // from where an arrow leaves
  OUT = 0.45, // and how far in front of them
  FLIES = 40, // metres a second
  NEAR = 3.4, // closer than this a bow is no use, and they take their blade
  FAR = 48;
// All but the stave are one metre long, along y, and are stretched to where they have to reach.
export const THINGS = {
  stave: {
    build: b => {
      const p = [TIPS[1], [0, -0.44, 0.01], [0, 0, -0.04], [0, 0.44, 0.01], TIPS[0]];
      for (let i = 1; i < 5; i++)
        stick(b, p[i - 1], p[i], i === 1 || i === 4 ? 0.013 : 0.017, { mat: WOOD, ...no });
    },
    grips: [{ at: [0, 0, -0.03], r: 0.018 }],
    end: [0, 0.72, 0.18],
  },
  string: { build: b => stick(b, [0, 0, 0], [0, 1, 0], 0.0035, { mat: STRAW, ...no }), grips: [{ at: [0, 0, 0], r: 0.01 }], end: [0, 1, 0] }, // prettier-ignore
  shaft: {
    build: b => {
      stick(b, [0, 0, 0], [0, 0.74, 0], 0.006, { mat: WOOD, ...no });
      for (const a of [0, 2.1, 4.2])
        stick(b, [cos(a) * 0.014, 0.03, sin(a) * 0.014], [cos(a) * 0.01, 0.13, sin(a) * 0.01], 0.011, { mat: STRAW, ...no }); // prettier-ignore
    },
    grips: [{ at: [0, 0, 0], r: 0.008 }],
    end: [0, 0.74, 0],
  },
  // of a crossbow
  bolt: {
    build: b => {
      stick(b, [0, 0, 0], [0, 0.34, 0], 0.0075, { mat: WOOD, ...no });
      for (const a of [0, 3.14])
        stick(b, [cos(a) * 0.014, 0.02, sin(a) * 0.014], [cos(a) * 0.01, 0.1, sin(a) * 0.01], 0.011, { mat: STRAW, ...no }); // prettier-ignore
    },
    grips: [{ at: [0, 0, 0], r: 0.008 }],
    end: [0, 0.36, 0],
  },
  // A throwing spear: a stout shaft, and a third of it a thin neck of iron, which bends in a shield and is not got out in a hurry.
  dart: {
    build: b => {
      stick(b, [0, 0, 0], [0, 0.95, 0], 0.014, { mat: WOOD, ...no });
      stick(b, [0, 0.88, 0], [0, 1.0, 0], 0.021, { mat: IRON, ...no });
      stick(b, [0, 0.98, 0], [0, 1.36, 0], 0.0085, { mat: IRON, ...no });
      stick(b, [0, 1.33, 0], [0, 1.45, 0], 0.017, { mat: IRON, ...no, thin: 0.15 });
    },
    grips: [{ at: [0, 0.8, 0], r: 0.014 }],
    end: [0, 1.45, 0],
  },
  bench: {
    build: b => {
      b.block(0, 0.29, 0, 0.95, 0.06, 0.34, { mat: WOOD, ...no });
      for (const x of [-0.4, 0.4]) b.block(x, 0, 0, 0.07, 0.3, 0.28, { mat: WOOD, ...no });
    },
    grips: [{ at: [0, 0, 0], r: 0.05 }],
    end: [0, 0.35, 0],
  },
  quiver: {
    build: b => {
      stick(b, [0, -0.28, 0], [0, 0.26, 0], 0.052, { mat: WOOD, ...no });
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05,
          x = cos(a) * 0.028,
          z = sin(a) * 0.028;
        stick(b, [x, 0.2, z], [x * 1.4, 0.42, z * 1.4], 0.013, { mat: STRAW, ...no });
      }
    },
    grips: [{ at: [0, 0, 0], r: 0.05 }],
    end: [0, 0.3, 0],
  },
};
export const clamp = v => max(0, min(1, v)),
  // how the arm is held for the bow to come down it, and where that is by then
  off = S => add(S, unit([-0.8, -0.55, -0.2]), 0.57),
  slung = (S, t) => {
    const u = clamp((t - 0.12) / 0.5),
      k = u * u * (3 - 2 * u),
      X = unit(mix([-1, 0, 0], add(off(S), S, -1), clamp(t / 0.25) * 0.9)),
      Z = unit(cross(X, [0, 1, 0.04]));
    return { at: add(mix(add(S, [-0.015, -0.16, 0]), off(S), k), Z, -0.11 + 0.08 * k), X, Y: cross(Z, X), Z };
  };
const UPPER = [10, 9, 5, 6, 7, 8, 11, 12],
  span = (p, q) => {
    const Y = add(q, p, -1),
      X = unit(cross(Y, [0.31, 0.2, 0.93]));
    return { at: p, X, Y, Z: unit(cross(X, Y)) };
  };
// Bends a body to its bow. B: { up: 0 at their side to 1 in front of them, draw: 0..1, pitch, nocked }, or nothing for somebody who only carries one. body: what
// atwork.js knows of arms: { BODY, shoulder(a, i), chest(a), rot(a, part, v), arm(M, a, i, g, k) }. Gives the things to draw, and which hands are closed.
// t: 0 while it hangs over the left shoulder, the arm between wood and string, to 1 in the hand; it comes down along the arm and goes back up the same way.
// hip: their arrows are at the right hip, and not on the back.
export function hold(M, a, B, kept, { BODY, shoulder, chest, rot, arm: turn, t = 1, hip = false }) {
  const { up = 0, draw = 0, pitch = 0, nocked = false } = B ?? {},
    p = pitch * up;
  if (up > 0.01) {
    // side on to it, and the face over the shoulder
    M.turn(a, UPPER, -1.05 * up, 1);
    M.turn(a, [PART.head], 0.95 * up, 1);
    M.turn(a, UPPER, p * 0.55);
  }
  const d = [0, sin(p), -cos(p)],
    Zb = unit(mix([0, 0.85, 0.5], [-d[0], -d[1], -d[2]], up)),
    Y0 = unit(mix([0, 0.5, -0.85], [0.1, cos(p), sin(p)], up)),
    X = unit(cross(Y0, Zb)),
    Y = cross(Zb, X),
    S = shoulder(a, 0),
    fist = add(add(S, mix([-0.1, -0.52, -0.1], d.map(v => v * 0.53), up)), [0, 0.03 * up, 0]), // prettier-ignore
    H = { at: add(fist, Zb, 0.03), X, Y, Z: Zb },
    lets = clamp((t - 0.6) / 0.4),
    T = t < 1 ? halfway(slung(S, t), H, lets) : H,
    from = v => add(add(add(T.at, T.X, v[0]), T.Y, v[1]), T.Z, v[2]),
    nock = from([0, 0, 0.18 + 0.37 * draw]),
    // the hand that draws has to fetch the next arrow in between
    k = (kept.k = (kept.k ?? 0) + ((nocked ? up : 0) - (kept.k ?? 0)) * 0.3);
  kept.l = arm(S, -1, { at: fist, way: Y, r: 0.018 }, BODY, kept.l);
  if (t < 1 && t > 0) {
    // the arm goes out for it to slide along
    const out = clamp(t / 0.25) * (1 - lets);
    turn(M, a, 0, (kept.o = arm(S, -1, { at: off(S), way: [0, 0.2, -1], r: 0.018, either: true }, BODY, kept.o)), out); // prettier-ignore
  }
  turn(M, a, 0, kept.l, (0.55 + 0.45 * up) * lets);
  const V = v => rot(a, hip ? PART.hips : PART.chest, v),
    // where the arrows are, and which way they come out
    q = unit(hip ? [0.1, 0.84, -0.5] : [-0.42, 1, 0]),
    box = hip
      ? add(add(JOINT[0], [a[0], a[1], a[2]]), V(add([0.225, 0.93, 0.13], JOINT[0], -1)))
      : add(chest(a), V([0.03, 0.12, 0.17]));
  // the next one is fetched from there
  kept.f = (kept.f ?? 0) + ((up > 0.4 && !nocked && k < 0.5 ? 1 : 0) - (kept.f ?? 0)) * 0.14;
  if (k > 0.02 || kept.f > 0.02) {
    const f = kept.f * (1 - k),
      g = f > 0.5 || k < 0.02 ? add(box, V(q), 0.34) : nock;
    kept.r = arm(shoulder(a, 1), 1, { at: g, way: Y, r: 0.012, pole: [0.9, 0.35, 0.5] }, BODY, kept.r);
    turn(M, a, 1, kept.r, max(k, f));
  }
  const list = [
    { thing: 'stave', T, open: 0 },
    ...TIPS.map(t => ({ thing: 'string', T: span(from(t), nock), open: 0 })),
  ];
  if (nocked && k > 0.4) {
    const s = span(nock, add(nock, d));
    list.push({ thing: 'shaft', T: s, open: 0 });
  }
  const x = unit(cross(q, [0, 0, 1]));
  list.push({ thing: 'quiver', T: { at: box, Y: V(q), X: V(x), Z: V(cross(x, q)) }, open: 0 });
  if (B?.lift) list.push({ thing: 'bench', T: { at: [0, -0.35, 0], X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] }, open: 0 }); // prettier-ignore
  return { list, shut: [t > 0.75, k > 0.4] };
}

// Whether one of their own stands between two places, each [x, y, z].
export function blocked(fray, f, a, b) {
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    dd = dx * dx + dz * dz || 1;
  for (const g of fray.values()) {
    if (g === f || g.mode === 'down' || g.foe !== f.foe) continue;
    const k = ((g.x - a[0]) * dx + (g.z - a[2]) * dz) / dd;
    if (k < 0.02 || k > 0.97) continue;
    if (hypot(a[0] + dx * k - g.x, a[2] + dz * k - g.z) > 0.55) continue;
    const y = a[1] + (b[1] - a[1]) * k - (g.y ?? a[1] - HIGH);
    if (y > -0.1 && y < 1.95) return true;
  }
  return false;
}
// One step of an archer's fight: gives which way they go, [vx, vz]. foe has x, y, z, and v: [x, z], how fast they are going. s: skill, 0 to 1.
export function shoots(people, f, o, foe, D, s, dt) {
  const B = (f.bow ??= {
      up: 0,
      draw: 0,
      pitch: 0,
      wait: between(0.2, 1),
      look: 0,
      held: 0,
      sure: between(-1, 1),
    }),
    { land } = people,
    y = land.up(f.x, f.z) + (f.lift ?? 0),
    fy = foe.y ?? land.up(foe.x, foe.z);
  f.y = y;
  B.wait -= dt;
  B.lift = f.lift > 0.3;
  const to = atan2(f.x - foe.x, f.z - foe.z),
    ux = (foe.x - f.x) / (D || 1),
    uz = (foe.z - f.z) / (D || 1),
    from = { x: f.x + ux * (f.leans ?? OUT), y: y + HIGH, z: f.z + uz * (f.leans ?? OUT) },
    far = f.shoots ?? FAR;
  if ((B.look -= dt) < 0) {
    B.look = between(0.25, 0.4);
    const at = { x: foe.x, y: fy + 1.15, z: foe.z };
    B.free =
      D < far &&
      !blocked(people.fray, f, [from.x, from.y, from.z], [at.x, at.y, at.z]) &&
      (people.sees?.(from, at) ?? true);
  }
  let vx = 0,
    vz = 0;
  const put = f.lead?.(f, o, foe, D);
  if (put) {
    const l = hypot(put.x - f.x, put.z - f.z) || 1,
      v = min(put.v ?? 4, l / max(dt, 1e-3));
    vx = ((put.x - f.x) / l) * v;
    vz = ((put.z - f.z) / l) * v;
  } else if (!f.stays && !(f.stun > 0)) {
    // near enough and with a clear view, but not within reach of a blade
    if (D < 8 && !(B.draw > 0.3)) [vx, vz] = [-ux * 2.6, -uz * 2.6];
    else if (D > far * 0.7) [vx, vz] = [ux * 4.2, uz * 4.2];
    else if (!B.free) {
      f.way ||= 1;
      [vx, vz] = [-uz * f.way * 2.2 + ux * (D > 14 ? 1.4 : 0), ux * f.way * 2.2 + uz * (D > 14 ? 1.4 : 0)];
      if ((B.stuck = (B.stuck ?? 0) + dt) > 2.5) {
        B.stuck = 0;
        f.way = -f.way;
      }
    }
  }
  if (f.lame) {
    vx *= 0.35;
    vz *= 0.35;
  }
  const moves = hypot(vx, vz) > 0.4,
    ready = !moves && !(f.stun > 0) && !(f.open > 0) && B.free;
  if (moves) f.yaw += max(-8 * dt, min(8 * dt, wrap(atan2(-vx, -vz) - f.yaw)));
  else f.yaw += max(-6 * dt, min(6 * dt, wrap(to - f.yaw)));
  const wants = ready && B.wait < 0.5;
  B.up += max(-2.2 * dt, min(3 * dt, (wants || B.after > 0 ? 1 : 0) - B.up));
  B.after = max(0, (B.after ?? 0) - dt);
  B.nocked = wants && B.up > 0.35;
  if (B.nocked && B.up > 0.8 && B.wait < 0) {
    B.draw = min(1, B.draw + dt / (1.15 - 0.35 * s));
    if (B.draw === 1) B.held += dt;
  } else B.draw = max(0, B.draw - dt * 5);
  const t = hypot(D, fy - y) / FLIES,
    [fx, fz] = foe.v ?? [0, 0],
    lead = 0.8 + 0.3 * s, // how well they judge where somebody will be
    X = foe.x + fx * t * lead,
    Z = foe.z + fz * t * lead,
    H = fy + 1.1 - from.y,
    pitch = atan2(H + 4.9 * t * t, D);
  B.pitch += (pitch - B.pitch) * (1 - exp(-dt * 8));
  if (B.held > B.steady && abs(wrap(to - f.yaw)) < 0.15) {
    // the first one of each archer goes wide more often: they have to find the distance
    const off = (D * (0.01 + 0.022 * (1 - s)) + 0.08) * (B.shot ? 1 : 1.7),
      g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15 * off;
    people.onLoose?.(o, from, { x: X + g(), y: fy + 1.1 + g() * 0.6, z: Z + g() }, { speed: FLIES, hurt: 0.15 + 0.07 * Math.random(), skill: s }); // prettier-ignore
    B.shot = (B.shot ?? 0) + 1;
    B.draw = 0;
    B.held = 0;
    B.steady = undefined;
    B.after = 0.35;
    B.wait = between(1.1, 2.2) * (1.5 - 0.6 * s);
  }
  B.steady ??= between(0.12, 0.6);
  return [vx, vz];
}
