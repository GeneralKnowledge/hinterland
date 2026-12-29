// A well, as it came to be: somebody dug down until they struck water, held the sides up with what there was, and laid a rim round the top so that no child
// and no goat falls in. Round, because the ground presses from all sides, but laid by hand and by eye. Others have mended it since, with what they had.
// dug(k, who) decides, drawWell() draws it with a Mason. The same k and who always give the same well.
//   who: { age: years since it was dug, means 0..1, wood 0..1 how much of it grows near, dry: a warm country without trees, folk: how many drink from it,
//          room: how far from its middle nothing else stands, beasts: whether animals are watered there }
//   gives { wall: 'boards' | 'stones' | 'brick', lift: 'rope' | 'beam' | 'sweep' | 'windlass', rim: [[x, z] ...] its inner edge, high, thick, wide: from the middle
//           to the outside of the rim, room: how much room all of it takes, at: [x, z, yaw] where somebody stands who draws, others: [[x, z, yaw] ...] who wait }
// It lies in its own frame: whoever draws stands before it, at -z.
import { hash } from './random.js';
import { STONE, WOOD, BURNT, STRAW, IRON, EARTH, OLD } from './stuff.js';
import { put, stick, bucket } from './goods.js';

const { cos, sin, PI, min, max, floor, round, hypot, atan2, abs } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  rope = { mat: STRAW, ...no, thin: 1 };

export function dug(
  k,
  { age = 40, means = 0.4, wood = 0.5, dry = false, folk = 12, room = 3, beasts = false } = {},
) {
  const h = q => hash(k, q, 2140),
    wall = !dry && wood > 0.45 && means < 0.62 && h(1) < 0.5 ? 'boards' : means > 0.45 && h(2) < (dry ? 0.7 : 0.4) ? 'brick' : 'stones', // prettier-ignore
    // a windlass needs a smith, a sweep needs room and one long pole; where many drink somebody has taken the trouble
    lift = means + 0.012 * folk > 0.62 && h(3) < 0.6 ? 'windlass' : room > 4.4 && h(4) < 0.62 ? 'sweep' : h(5) < 0.22 && age > 15 ? 'rope' : 'beam', // prettier-ignore
    R = (wall === 'boards' ? 0.62 : 0.56) + 0.012 * min(folk, 22) + 0.1 * h(6),
    thick = wall === 'boards' ? 0.13 : wall === 'brick' ? 0.24 : 0.27 + 0.12 * h(7),
    n = 24,
    flat = 0.05 + 0.05 * h(8), // one way it is wider than the other
    turn = PI * h(9);
  // by eye: nobody had a compass. Where the ground pressed hardest it has come in a little
  const rim = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * PI,
      push = max(0, cos(a - 6.28 * h(12))) ** 6 * 0.1 * min(1, age / 60),
      r = R * (1 + flat * cos(2 * (a - turn)) + 0.035 * sin(3 * a + 6.28 * h(10)) + 0.022 * sin(5 * a + 6.28 * h(11)) - push);
    return [cos(a) * r, sin(a) * r];
  }); // prettier-ignore
  const wide = R * (1 + flat) + thick;
  return {
    k, age, means, dry, folk, beasts, stone: dry ? OLD : STONE, wall, lift, rim, thick, wide,
    high: (wall === 'boards' ? 0.72 : 0.62) + 0.2 * h(13) - (age > 60 ? 0.08 : 0),
    room: lift === 'sweep' ? 3.7 : beasts ? 2.7 : wide + 0.5,
    at: [0.12 * (h(14) - 0.5), -wide - 0.36, PI],
    others: [[-1.3, -wide - 0.7, PI + 0.6], [1.35, -wide - 0.9, PI - 0.7], [-0.5, -wide - 1.7, PI]],
  }; // prettier-ignore
}

// The rim at angle a (0 along x), d further out.
const on = (o, a, d = 0) => {
  const n = o.rim.length,
    u = (((a / (2 * PI)) % 1) + 1) % 1,
    i = floor(u * n),
    t = u * n - i,
    p = o.rim[i],
    q = o.rim[(i + 1) % n],
    x = p[0] + (q[0] - p[0]) * t,
    z = p[1] + (q[1] - p[1]) * t,
    r = hypot(x, z);
  return [x * (1 + d / r), z * (1 + d / r)];
};
// one: bricks from one kiln look alike.
// One course laid round, each stone as long as it happened to be. long: [from, to]; skip(a): nothing lies there any more.
function course(b, o, y, H, long, j, { mat = o.stone, thick = o.thick, out = 0, loose = 0, one, skip } = {}) {
  const h = q => hash(o.k + j * 7, q, 2141),
    list = [];
  let sum = 0;
  while (sum < 40) {
    const L = long[0] + (long[1] - long[0]) * h(list.length);
    list.push(L);
    sum += L;
    const all = 2 * PI * (hypot(...on(o, 0)) + thick / 2);
    if (sum >= all - long[0] * 0.5) {
      const f = all / sum; // the last one is hewn until it fits, and so are the others a little
      for (let i = 0; i < list.length; i++) list[i] *= f;
      sum = all;
      break;
    }
  }
  let a = 6.28 * h(90);
  list.forEach((L, i) => {
    const da = (L / sum) * 2 * PI,
      m = a + da / 2;
    a += da;
    if (skip?.(m, i)) return;
    const p = on(o, m - da / 2, thick / 2),
      q = on(o, m + da / 2, thick / 2),
      e = loose * (h(100 + i) - 0.5),
      way = atan2(-(q[1] - p[1]), q[0] - p[0]);
    const c = on(o, m, thick / 2 + out + 0.35 * e);
    b.block(c[0], y + 0.02 * loose * h(200 + i), c[1], hypot(q[0] - p[0], q[1] - p[1]) * 1.04, H * (1 + 0.5 * e), thick * (1 + 0.8 * e), {
      mat, ...no, course: -1, yaw: way + 0.5 * e, roll: 0.25 * e, seed: one === undefined ? h(300 + i) : one + 0.02 * h(300 + i), tx: 1 - 0.12 * loose, tz: 1 - 0.14 * loose,
    }); // prettier-ignore
  });
}

const WALL = {
  // whatever stones came out of the hole and off the field, the largest at the bottom
  stones(b, o, y, h) {
    const n = 3 + (h(20) < 0.5 ? 1 : 0),
      worn = h(21) * 0.5; // before whoever draws the edge has been rubbed low
    let t = -0.35;
    for (let j = 0; j < n; j++) {
      const H = ((o.high + 0.35 - t) / (n - j)) * (0.88 + 0.24 * h(22 + j));
      course(b, o, y + t, H, [0.52 - 0.09 * j, 0.92 - 0.13 * j], j, { loose: 0.36, thick: o.thick * (1.18 - 0.1 * j), skip: j === n - 1 && o.age > 25 ? m => cos(m + PI / 2 - worn) > 0.88 || (o.means < 0.4 && cos(m - 6.28 * h(26)) > 0.955) : null }); // prettier-ignore
      t += H;
    }
    // where a stone has gone in, somebody has laid a board across
    if (o.age > 25 && o.means < 0.4) {
      const m = 6.28 * h(26),
        [x, z] = on(o, m, o.thick / 2);
      b.block(x, y + o.high * 0.74, z, 0.62, 0.05, 0.24, { ...w, yaw: PI / 2 - m, roll: 0.05, seed: h(27) });
    }
  },
  // bricks on what is left of an older rim of stones; mended here and there with others
  brick(b, o, y, h) {
    const old = o.age > 50 ? 0.12 + 0.16 * h(20) : -0.1;
    course(b, o, y - 0.35, old + 0.36, [0.5, 0.85], 0, { loose: 0.3, thick: o.thick * 1.3 });
    const n = max(3, round((o.high - old) / 0.095)),
      H = (o.high - old) / n,
      bad = 6.28 * h(28);
    for (let j = 0; j < n; j++)
      course(b, o, y + old + j * H, H * 0.94, [0.23, 0.27], 10 + j, { mat: j === n - 1 ? o.stone : EARTH, one: h(27), loose: 0.12, out: j === n - 1 ? 0.02 : 0, skip: j >= n - 2 && o.age > 40 ? m => cos(m - bad) > 0.93 : null }); // prettier-ignore
    if (o.age > 40) {
      const [x, z] = on(o, bad, o.thick / 2);
      b.block(x, y + o.high - 2 * H, z, 0.52, 2 * H, 0.27, { mat: o.stone, ...no, yaw: PI / 2 - bad, seed: h(29), tx: 0.86, tz: 0.8 }); // prettier-ignore
    }
  },
  // split logs laid across each other at the corners, as one builds a hut
  boards(b, o, y, h) {
    const n = 4,
      R = hypot(...on(o, 0)) + 0.06,
      H = (o.high + 0.25) / n,
      c = put(b, 0, 0, 0, 0.12 * (h(20) - 0.5));
    for (let j = 0; j < n; j++)
      for (const s of [0, 1])
        for (const e of [-1, 1]) {
          const q = j * 4 + s * 2 + (e > 0),
            L = R + 0.13 + 0.13 * h(30 + q),
            Y = y - 0.25 + (j + 0.5 + (s ? 0.42 : 0)) * H,
            t = 0.03 * (h(60 + q) - 0.5),
            p = s ? [e * (R + t), Y, -L] : [-L, Y, e * (R + t)],
            z = s ? [e * (R - t), Y + t, L] : [L, Y + t, e * (R - t)];
          // one has rotted, and a lighter one lies in its place
          if (j === n - 1 && q % 4 === floor(4 * h(21)) && o.age > 12) stick(c, p, z, H * 0.34, { mat: WOOD, ...no, seed: 0.93 });
          else stick(c, p, z, H * (0.5 + 0.06 * h(40 + q)), { mat: WOOD, ...no, seed: h(50 + q) });
        } // prettier-ignore
  },
};

const LIFT = {
  // no more than a rope over the edge, and the grooves it has cut
  rope(b, o, y, h) {
    const x = 0.14 * (h(31) - 0.5),
      z = -o.wide;
    for (let i = 0; i < 3; i++) b.block(x + 0.11 * (i - 1) + 0.03 * h(32 + i), y + o.high * 0.86, z + o.thick / 2, 0.035, 0.012 + 0.1 * o.high * 1.2, o.thick * 1.05, { mat: BURNT, ...no }); // prettier-ignore
    stick(b, [x, y + 0.2, z + o.thick + 0.06], [x, y + o.high + 0.03, z + o.thick / 2], 0.013, rope);
    stick(b, [x, y + o.high + 0.03, z + o.thick / 2], [x + 0.3, y + 0.03, z - 0.25], 0.013, rope);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3 + h(36);
      stick(b, [x + 0.42 + 0.15 * cos(a), y + 0.025, z - 0.35 + 0.13 * sin(a)], [x + 0.42 + 0.15 * cos(a + 1.35), y + 0.035, z - 0.35 + 0.13 * sin(a + 1.35)], 0.014, rope); // prettier-ignore
    }
    bucket(put(b, x - 0.45, y, z - 0.3, 6 * h(37)));
  },
  // two forked posts and a pole across
  beam(b, o, y, h) {
    const X = o.wide + 0.1,
      H = 1.62 + 0.25 * h(31),
      l = 0.1 * (h(32) - 0.5);
    for (const e of [-1, 1]) {
      const t = H + e * l;
      stick(b, [e * X, y - 0.4, 0.04 * e], [e * (X - 0.03), y + t, 0], 0.062);
      stick(b, [e * (X - 0.03), y + t - 0.12, 0], [e * (X - 0.02), y + t + 0.13, 0.13], 0.035);
      stick(b, [e * (X - 0.03), y + t - 0.12, 0], [e * (X - 0.02), y + t + 0.12, -0.12], 0.035);
    }
    stick(b, [-X - 0.2, y + H - l + 0.02, 0], [X + 0.24, y + H + l + 0.03, 0.02], 0.05, { ...w, thin: 0.85 });
    const x = 0.2 * (h(33) - 0.5);
    stick(b, [x, y + H, 0], [x + 0.02, y + o.high + 0.32, 0], 0.012, rope);
    bucket(put(b, x + 0.02, y + o.high + 0.04, 0));
    stick(b, [x, y + H, 0.05], [X - 0.05, y + 0.95, 0.05], 0.011, rope); // tied to the post
    if (o.age > 30) stick(b, [-X - 0.55, y - 0.1, 0.35], [-X + 0.02, y + H * 0.62, 0.02], 0.045); // and propped, since it leans
  },
  // a long pole in the fork of a post, with a stone tied to its short end: it lifts the water, one only has to pull it down
  sweep(b, o, y, h) {
    const e = h(31) < 0.5 ? -1 : 1,
      a = 0.25 * (h(32) - 0.5),
      X = e * (o.wide + 0.95),
      Z = 0.25 + 0.2 * h(33),
      H = 2.05 + 0.3 * h(34);
    stick(b, [X, y - 0.5, Z], [X, y + H, Z], 0.1, { ...w, thin: 0.85 });
    for (const s of [-1, 1]) stick(b, [X, y + H - 0.2, Z], [X, y + H + 0.26, Z + 0.17 * s], 0.055);
    const tip = [0.02, y + 3.05, 0],
      f = 1.72 + 0.12 * h(35),
      end = [X * f, y + H + 0.07 - (3.05 - H) * (f - 1), Z * f + a];
    stick(b, end, tip, 0.075, { ...w, thin: 0.55 });
    b.block(end[0] * 0.95, end[1] - 0.24, end[2] * 0.95, 0.42, 0.33, 0.36, { mat: o.stone, ...no, tx: 0.7, tz: 0.75, roll: 0.3 * e, seed: h(36) }); // prettier-ignore
    for (const s of [-0.09, 0.1]) stick(b, [end[0] * 0.95 + s, end[1] - 0.24, end[2] * 0.95 - 0.19], [end[0] * 0.95 + s, end[1] + 0.13, end[2] * 0.95], 0.013, rope); // prettier-ignore
    stick(b, tip, [0.04, y + o.high + 0.32, -0.04], 0.014, { ...w, thin: 1 });
    bucket(put(b, 0.04, y + o.high + 0.03, -0.04));
    for (const s of [-1, 1]) b.block(X + 0.2 * s, y - 0.1, Z + 0.16 * h(37 + s), 0.3, 0.26, 0.26, { mat: o.stone, ...no, tx: 0.7, tz: 0.7, seed: h(40 + s) }); // prettier-ignore
  },
  // a log one turns, with a crank, and where there is a coin to spare a roof over it
  windlass(b, o, y, h) {
    const X = o.wide + 0.04,
      H = 1.2 + 0.1 * h(31),
      roof = o.means > 0.4 && h(32) < 0.75,
      T = roof ? 2.05 + 0.2 * h(33) : H + 0.12;
    for (const e of [-1, 1]) b.block(e * X, y - 0.35, 0.02 * e, 0.15, T + 0.35, 0.13, { ...w, roll: 0.02 * (h(34 + e) - 0.5), seed: h(35 + e) }); // prettier-ignore
    stick(b, [-X - 0.12, y + H, 0], [X + 0.14, y + H + 0.015, 0], 0.085, { ...w, thin: 0.96 });
    for (let i = 0; i < 4; i++) b.round([-0.12 + 0.045 * i, y + H, 0], [-0.085 + 0.045 * i, y + H, 0], 0.099, 0.099, { ...rope, caps: 0, course: 0.5 }); // prettier-ignore
    stick(b, [X + 0.14, y + H, 0], [X + 0.17, y + H - 0.26, -0.12], 0.018, { mat: IRON, ...no });
    stick(b, [X + 0.17, y + H - 0.26, -0.12], [X + 0.4, y + H - 0.25, -0.12], 0.022, w);
    stick(b, [0.02, y + H - 0.09, -0.08], [0.02, y + o.high + 0.32, -0.08], 0.012, rope);
    bucket(put(b, 0.02, y + o.high + 0.03, -0.08));
    if (!roof) return;
    stick(b, [-X - 0.2, y + T + 0.36, 0], [X + 0.2, y + T + 0.33, 0], 0.045);
    for (const e of [-1, 1]) for (const s of [-1, 1]) stick(b, [e * X, y + T - 0.05, 0], [e * X, y + T - 0.02, s * 0.55], 0.03); // prettier-ignore
    const n = 6;
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const W = (2 * X + 0.5) / n,
          x = -X - 0.25 + (i + 0.5) * W,
          gone = o.age > 35 && s > 0 && i === floor(n * h(38));
        if (gone) continue;
        b.block(x, y + T + 0.14 + 0.012 * h(60 + i), s * (0.34 + 0.02 * h(70 + i + 9 * s)), W * 0.97, 0.03, 0.8 + 0.12 * h(50 + i + 9 * s), { ...w, pitch: s * 0.6, seed: h(80 + i + 9 * s) }); // prettier-ignore
      }
  },
};

// g(x, z): the ground in the well's frame.
export function drawWell(b, o, g = () => 0) {
  const h = q => hash(o.k, q, 2142),
    y = g(0, 0);
  WALL[o.wall](b, o, y, h);
  // down there it is dark, and there is water
  const R = min(...o.rim.map(p => hypot(...p)));
  b.round([0, y - 0.05, 0], [0, y + 0.14, 0], R * 1.2, R * 1.2, { mat: BURNT, ...no, caps: 2 }, 10);
  LIFT[o.lift](b, o, y, h);
  const W = o.wide;
  b.solidOnly([y - 0.3, y + o.high].flatMap(v => [[-W * 0.86, v, -W * 0.86], [W * 0.86, v, -W * 0.86], [W * 0.86, v, W * 0.86], [-W * 0.86, v, W * 0.86]])); // prettier-ignore
  // something flat to stand on where the ground is always wet
  const n = 2 + floor(3 * h(1));
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.55 + 0.2 * (h(2 + i) - 0.5),
      z = -W - 0.32 - 0.25 * h(9 + i);
    b.block(x, g(x, z) - 0.1, z, 0.42 + 0.2 * h(20 + i), 0.13 + 0.03 * h(30 + i), 0.34 + 0.14 * h(40 + i), { mat: o.stone, ...no, yaw: 1.2 * (h(50 + i) - 0.5), tx: 0.86, tz: 0.84, seed: h(60 + i) }); // prettier-ignore
  }
  if (h(3) < 0.7) {
    const x = (h(4) < 0.5 ? -1 : 1) * (W + 0.42);
    bucket(put(b, x, g(x, -W * 0.8), -W * 0.8, 6 * h(5)));
  }
  if (!o.beasts) return;
  // what the animals drink from: a log somebody hollowed out, or a stone that was something else before
  const x = 0.3 * (h(70) - 0.5),
    z = W + 0.62,
    t = put(b, x, g(x, z) - 0.04, z, 0.3 * (h(71) - 0.5)),
    s = o.wall === 'boards' ? WOOD : o.stone,
    L = 1.5 + 0.5 * h(72);
  t.block(0, 0, 0, L, 0.1, 0.5, { mat: s, seed: h(73) });
  for (const e of [-1, 1]) {
    t.block(0, 0.08, 0.21 * e, L, 0.27, 0.09, { mat: s, ...no, seed: h(74) });
    t.block((e * (L - 0.1)) / 2, 0.08, 0, 0.1, 0.27, 0.36, { mat: s, ...no, seed: h(75) });
  }
  t.block(0, 0.24, 0, L - 0.2, 0.02, 0.34, { mat: BURNT, ...no });
}

// Where a village struck water: the lowest dry ground between its houses, and away from its dead. h: a village as homes.js lays it out; ground, water: the
// land; road(x, z): how far the nearest road is. Sets h.well, in the frame of the village, and keeps the place free.
export function strike(h, { ground, water = () => -1e3, road = () => 99 }) {
  const k = floor(abs(h.x)) * 3 + floor(abs(h.z)),
    R = 2.1;
  let best = null;
  for (let i = 0; i < 260; i++) {
    const a = i * 2.399 + 6.28 * hash(k, 1, 2143),
      r = 7.5 + i * 0.085,
      x = cos(a) * r,
      z = sin(a) * r,
      y = ground(h.x + x, h.z + z);
    if (road(h.x + x, h.z + z) < R + 1.5 || water(h.x + x, h.z + z) > y - 0.6) continue;
    if (h.plots.some(p => hypot(p.x - x, p.z - z) < p.r + R + 0.4)) continue;
    if (h.fields.some(f => abs(x - f.x) < f.w + R && abs(z - f.z) < f.d + R)) continue;
    if ((h.spots ?? []).some(p => hypot(p.x - x, p.z - z) < p.r + R)) continue;
    if (h.pole && hypot(h.pole.x - x, h.pole.z - z) < R + 1.5) continue;
    if ([0, 1, 2, 3].some(q => abs(ground(h.x + x + 1.8 * cos(q * 1.57), h.z + z + 1.8 * sin(q * 1.57)) - y) > 0.45)) continue; // prettier-ignore
    const near = min(...h.plots.map(p => hypot(p.x - x, p.z - z) - p.r)),
      dead = h.graves ? max(0, 16 - hypot(h.graves.x - x, h.graves.z - z)) : 0,
      v = y + 0.05 * near + 0.03 * r + 0.3 * dead + 0.6 * hash(k, i, 2144);
    if (!best || v < best.v) best = { v, x, z };
  }
  if (!best) return null;
  (h.spots ??= []).push({ x: best.x, z: best.z, r: R });
  return (h.well = { x: best.x, z: best.z });
}
// The well of a village: as old as the place, dug by those who live there; whoever draws comes from the middle. Gives what dug() does, and yaw, and
// stands: [[x, z, yaw] ...] in the frame of the village, first where one draws, then where one waits.
export function wellOf(h, dry = false) {
  if (h.dug) return h.dug;
  const k = floor(abs(h.x)) * 7 + floor(abs(h.z)),
    { x, z } = h.well,
    n = h.plots.length,
    o = dug(k, { age: 30 + 150 * hash(k, 1, 2145), means: 0.2 + 0.4 * hash(k, 2, 2145), wood: dry ? 0.1 : 0.75, dry, folk: min(24, 2 * n), beasts: hash(k, 3, 2145) < 0.6 }), // prettier-ignore
    yaw = atan2(x, z),
    [c, s] = [cos(yaw), sin(yaw)];
  o.yaw = yaw;
  o.stands = [o.at, ...o.others].map(([u, v, a]) => [x + u * c + v * s, z - u * s + v * c, yaw + a]);
  return (h.dug = o);
}
// Into b, which is drawn in the frame of the village; y(x, z): the ground there.
export function villageWell(b, h, y, dry) {
  const o = wellOf(h, dry),
    { x, z } = h.well,
    [c, s] = [cos(o.yaw), sin(o.yaw)],
    v = y(x, z);
  drawWell(put(b, x, v, z, o.yaw), o, (u, w) => y(x + u * c + w * s, z - u * s + w * c) - v);
}
