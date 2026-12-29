// Behind the door of the seat of the throne. js/greats.js builds the outside, and this follows it wall by wall: in the sand country a tower with lower halls leaning on
// it, by the forest a great hall with a porch, a tower at one corner and a wing behind the tower. shape() says how large each of these is, for both.
// The hall of the throne comes first and takes the best of it; the kitchen and the guard lie where the food and the noise come in, counsel, prayer and the
// treasure on the other side, and whoever rules lives behind the throne. Who planned it had to make do with the walls there were: a wing too narrow for a room stays shut,
// and what finds no room there is done without. What stands in the rooms is up to base/household.js, and to who lives there.
import { finish, HALF } from 'base/chambers.js';
import { STONE } from 'base/homes.js';
import { hash } from 'base/random.js';

const { min, max, round, floor, PI, abs } = Math,
  THICK = 0.8,
  LEAST = 2.7, // no room is narrower
  LOW = 3.3, // every room but the hall
  WIDE = 1.06, // of a door
  clamp = (v, a, b) => max(a, min(b, v));

// The open court before the seat, and where the throne stands on it, along z: 0 is the middle of its ground.
export const court = p => ({ from: p.deep / 2 - 9, throne: p.deep / 2 - 6.6 });
export const chance = p => i => hash(round(p.x * 7) + i, round(p.z * 7), 2241);
// The blocks it is built of, in its own frame: x across, z towards whoever comes.
export function shape(p, dry) {
  const q = chance(p),
    { wide } = p,
    front = court(p).from,
    trim = e => p.trim?.[e < 0 ? 0 : 1] ?? 0; // where a street cuts off a corner, what stands on that side is built narrower
  if (dry) {
    // a tower in steps, and lower halls leaning on it, more on one side than on the other
    const T = min(front + p.deep / 2, wide * 0.6),
      off = (wide - T) * (q(1) - 0.5) * 0.9;
    return {
      dry, q, front, D: T, back: front - T, T, off, h: 11 + 4 * q(2),
      wings: [-1, 1].map(e => {
        const side = wide / 2 - e * off - T / 2 - trim(e);
        return { e, side, x: off + e * (T / 2 + side / 2 - 0.2), d: T * (0.6 + 0.4 * q(8 + e)), h: 5 + 4 * q(6 + e) };
      }).filter(w => w.side >= 3),
      door: { x: off, z: front },
    }; // prettier-ignore
  }
  // a great hall under a steep roof, a tower at one corner of it, and wings that were built when there was money
  const back = -p.deep / 2,
    D = front - back,
    e = q(1) < 0.5 ? -1 : 1,
    all = wide * (0.55 + 0.1 * q(2)),
    W1 = all - trim(e),
    x = (e * (wide - all - trim(e))) / 2,
    t = 8 + 2 * q(4),
    rest = wide - all - t + 1 - trim(-e);
  return {
    dry, q, front, D, back, e, W1, x, H: 8 + 3 * q(3), t, X: x - e * (W1 / 2 + t / 2 - 1), zt: front - t / 2, top: 24 + 8 * q(6),
    wing: rest > 3 ? { side: rest, x: -e * (wide / 2 - trim(-e) - rest / 2), d: D * 0.7, h: 4.5 + 2 * q(8) } : null,
    door: { x: x + e * W1 * 0.18, z: front + 0.1 },
  }; // prettier-ignore
}

// A length shared out among rooms: l: [[use, how much of it, how readily it is done without]…] → [[use, from, to]…]
function share(a, b, l, by) {
  l = l.slice();
  const least = () => min(...l.map(o => ((b - a) * o[1]) / l.reduce((s, v) => s + v[1], 0)));
  while (l.length > 1 && least() < LEAST) l.splice(l.reduce((k, o, i) => (o[2] > l[k][2] ? i : k), 0), 1); // prettier-ignore
  if (b - a < LEAST) return [];
  const all = l.reduce((s, v) => s + v[1], 0),
    spare = least() - LEAST;
  let at = 0;
  return l.map(([use, k], i) => {
    const from = i ? at : a;
    at =
      i === l.length - 1
        ? b
        : a + ((b - a) * l.slice(0, i + 1).reduce((s, v) => s + v[1], 0)) / all + by(i) * min(0.6, spare);
    return [use, from, at];
  });
}
// The outline round a few boxes that touch.
function around(l) {
  const lines = k => [...new Set(l.flatMap(r => [r[k], r[k + 2]]).map(v => +v.toFixed(4)))].sort((a, b) => a - b).filter((v, i, o) => !i || v - o[i - 1] > 0.002), // prettier-ignore
    [X, Z] = [lines(0), lines(1)],
    full = (i, j) => {
      if (i < 0 || j < 0 || i > X.length - 2 || j > Z.length - 2) return false;
      const x = (X[i] + X[i + 1]) / 2,
        z = (Z[j] + Z[j + 1]) / 2;
      return l.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
    },
    next = new Map(),
    side = (a, b) => next.set(a.join(), b);
  for (let i = 0; i < X.length - 1; i++)
    for (let j = 0; j < Z.length - 1; j++) {
      if (!full(i, j)) continue;
      if (!full(i, j - 1)) side([i, j], [i + 1, j]);
      if (!full(i + 1, j)) side([i + 1, j], [i + 1, j + 1]);
      if (!full(i, j + 1)) side([i + 1, j + 1], [i, j + 1]);
      if (!full(i - 1, j)) side([i, j + 1], [i, j]);
    }
  const first = next.keys().next().value.split(',').map(Number),
    pts = [];
  let at = first;
  do pts.push(at);
  while ((at = next.get(at.join())).join() !== first.join());
  return pts
    .filter((p, i) => {
      const a = pts.at(i - 1),
        b = pts[(i + 1) % pts.length];
      return !(a[0] === p[0] && b[0] === p[0]) && !(a[1] === p[1] && b[1] === p[1]);
    })
    .map(([i, j]) => [X[i], Z[j]]);
}

// → { room, thick, hollow } as base/within.js wants them. own: the windows of the small rooms, which are drawn on the outside as well.
export function palace(p, dry) {
  const S = shape(p, dry),
    { q, back, front, D } = S,
    by = (i, w) => (q(100 + i) - 0.5) * w,
    parts = [],
    doors = [],
    own = [],
    hollow = [],
    cuts = [],
    // e: which way u runs. x = cx + e * u, so that one plan serves whichever side the tower or the kitchen came to be on
    cx = dry ? S.off : S.x,
    e = dry ? (S.wings.length > 1 && S.wings[0].side > S.wings[1].side ? 1 : -1) : S.e,
    X = u => cx + e * u,
    box = (u0, z0, u1, z1) => [min(X(u0), X(u1)), z0, max(X(u0), X(u1)), z1],
    // a box to cut out of the solid block it is built as
    open = (r, high) => hollow.push([r[0] - 0.03, r[1] - 0.03, r[2] + 0.03, r[3] + 0.03, high + 0.3]),
    room = (use, u0, z0, u1, z1, o = {}) => parts.push({ use, r: box(u0, z0, u1, z1), high: LOW, ...o }) - 1,
    id = use => parts.findIndex(p => p.use === use),
    // the wall two rooms share: along x (z is the same) or along z
    between = (a, b) => {
      const [A, B] = [parts[a].r, parts[b].r];
      for (const k of [0, 1])
        for (const [i, j] of [[k, k + 2], [k + 2, k]]) if (abs(A[i] - B[j]) < 0.01) {
          const m = 1 - k,
            from = max(A[m], B[m]),
            to = min(A[m + 2], B[m + 2]);
          if (to - from > 0.1) return { k, at: A[i], from, to, s: i === k ? -1 : 1 };
        }
      return null;
    }, // prettier-ignore
    // a way from room a into room b, about k of the way along the wall (0: the end with the lower x or z)
    way = (a, b, k, o = {}) => {
      if (a < 0 || b < 0) return false;
      const w = between(a, b),
        wide = o.wide ?? WIDE;
      if (!w || w.to - w.from < wide + 0.24) return false;
      const t = w.from + 0.12 + wide / 2 + (w.to - w.from - 0.24 - wide) * clamp(k, 0, 1);
      doors.push({ x: w.k ? t : w.at, z: w.k ? w.at : t, high: 2, yaw: w.k ? (w.s > 0 ? 0 : PI) : (w.s * PI) / 2, a, b, leaf: true, ...o, wide }); // prettier-ignore
      return true;
    },
    // a window in the outer wall of a room, on the side that looks along (nx, nz)
    light = (i, nx, nz) => {
      const [x0, z0, x1, z1] = parts[i].r,
        L = nx ? z1 - z0 : x1 - x0,
        n = L > 7 ? 2 : 1;
      for (let j = 0; j < n; j++) {
        const t = ((j + 0.5) / n - 0.5) * L + by(40 + own.length, min(1, L / n - 2));
        own.push({ x: nx ? (nx > 0 ? x1 : x0) : (x0 + x1) / 2 + t, z: nz ? (nz > 0 ? z1 : z0) : (z0 + z1) / 2 + t, wide: 0.62, sill: 1.35, tall: 1.15, nx, nz }); // prettier-ignore
      }
    },
    DIM = ['store', 'treasury'];
  let door, pillars, throne, high, wins;
  if (dry) {
    const h = S.T / 2 - THICK,
      z0 = back + THICK,
      z1 = front - THICK,
      zt = z0 + clamp(0.3 * D, 4.4, 5.8) + by(1, 0.6);
    high = 7.5;
    throne = room('throne', -h, zt, h, z1, { high });
    open(box(-h, z0, h, z1), high);
    const wing = s => S.wings.find(w => w.e === s * e && w.side - 0.2 > LEAST),
      [K, C] = [wing(1), wing(-1)];
    // behind the throne
    for (const [use, a, b] of share(
      -h,
      h,
      [
        ['study', 1, 2],
        ['chamber', 1.4, 0],
        [K ? 'children' : 'kitchen', 1.05, 3],
      ],
      i => by(2 + i, 1.6),
    )) {
      // prettier-ignore
      const i = room(use, a, z0, b, zt);
      if (use !== 'chamber') continue;
      light(i, 0, -1);
      way(throne, i, X(0) > (parts[i].r[0] + parts[i].r[2]) / 2 ? 0.08 : 0.92);
    }
    way(throne, id('study'), e > 0 ? 0.2 : 0.8);
    if (K) way(id('chamber'), id('children'), 0.3 + by(4, 0.4));
    else way(throne, id('kitchen'), e > 0 ? 0.8 : 0.2, { leaf: false });
    for (const i of [id('study'), id('children'), id('kitchen')]) if (i >= 0) light(i, 0, -1);
    // The wing with the noise in it, from the door inwards.
    if (K) {
      const out = h + K.side - 0.2,
        zf = back + K.d - THICK;
      open(box(h, z0, out, zf), min(LOW, K.h - 0.6));
      let last = -1;
      for (const [use, a, b] of share(
        -zf,
        -z0,
        [
          ['guard', 1.25, 1],
          ['kitchen', 1.4, 0],
          ['store', 0.8, 2],
          ['servants', 0.9, 3],
        ],
        i => by(5 + i, 1),
      )) {
        // prettier-ignore
        const i = room(use, h, -b, out, -a, { high: min(LOW, K.h - 0.6) });
        if (!DIM.includes(use)) light(i, e, 0);
        if (last < 0) light(i, 0, 1);
        if (['store', 'servants'].includes(use) || !way(throne, i, 0.5 + by(9, 0.5), { wide: 1.2, leaf: false })) way(last, i, 0.5 + by(8, 0.7)); // prettier-ignore
        last = i;
      }
    }
    // And the quiet one: counsel, prayer with the treasure beside it, whoever is on a visit.
    if (C) {
      const out = h + C.side - 0.2,
        zf = back + C.d - THICK,
        top = min(LOW, C.h - 0.6),
        two = out - h > 2 * LEAST + 0.6;
      open(box(-out, z0, -h, zf), top);
      let last = -1;
      for (const [use, a, b] of share(
        -zf,
        -z0,
        [
          ['council', 1.2, 0],
          ['chapel', 1, 1],
          ['guests', 1.05, 2],
        ],
        i => by(10 + i, 1.2),
      )) {
        // prettier-ignore
        const mid = -(h + out) / 2 + by(13, 0.8),
          split = use === 'chapel' && two,
          i = room(use, split ? mid : -out, -b, -h, -a, { high: top });
        if (last < 0) light(i, 0, 1);
        if (split) {
          const t = room('treasury', -out, -b, mid, -a, { high: top });
          if (!way(last, t, 0.5 + by(14, 0.6))) way(i, t, 0.5);
        } else light(i, -e, 0);
        if (use === 'guests') light(i, 0, -1);
        if (use === 'guests' ? !way(id('study'), i, 0.5 + by(15, 0.6)) : !way(throne, i, 0.6 + by(16, 0.4), { wide: 1.2, high: 2.2 })) way(throne, i, 0.1) || way(last, i, 0.5); // prettier-ignore
        last = i;
      }
    }
    // the throne where everybody who comes in looks at it, and the tables down both sides, as straight as those who carry them in every feast leave them
    const deep = z1 - zt;
    parts[throne].place = [
      { kind: 'throne', x: cx, z: zt + HALF + 1, yaw: PI },
      ...[-1, 1].map(s => ({ kind: 'candles', x: cx + s * 2.6, z: zt + 0.55, yaw: PI })),
      ...[0, 1, 2, 3].filter(i => i !== floor(4.6 * q(130))).map(i => ({ kind: 'trestle', x: cx + (i & 1 ? 1 : -1) * (min(3.2, h * 0.34) + by(31 + i, 0.3)), z: z1 - deep * (i > 1 ? 0.6 : 0.3) + by(35 + i, 0.4), yaw: PI / 2 + by(39 + i, 0.09) })),
    ]; // prettier-ignore
    pillars = [-1, 1].flatMap(s => [0.2, 0.5, 0.8].map(t => [cx + s * h * 0.62, zt + deep * t, 0.42]));
    door = { x: S.door.x, z: z1 };
    const tall = S.h * 0.4;
    wins = [-1, 0, 1].map(i => ({ x: cx + i * S.T * 0.2, z: z1, wide: 1, sill: tall, tall: high - 0.3 - tall })); // prettier-ignore
  } else {
    const z0 = back + 0.09 * D + THICK,
      z1 = back + 0.91 * D - THICK,
      zt = z0 + clamp(0.36 * (z1 - z0), 4.2, 5.4) + by(1, 0.4),
      zp = front + 0.1 - THICK,
      du = 0.18 * S.W1,
      u0 = 0.5 - S.W1 / 2, // in the middle of what the hall and the tower share
      u1 = S.W1 / 2 - THICK,
      low = u1 - du - 2.4 > LEAST ? max(du + 2.4, u1 - 5.6 - by(2, 1)) : u1; // past the porch: where the smoke is
    high = min(7.5, S.H - 1);
    const porch = room('porch', du - 2.2, z1, du + 2.2, zp, { high: 3.7 });
    throne = room('throne', u0, zt, low, z1, { high });
    open(box(u0, z0, u1, z1), high);
    open(box(du - 2.2, z1 - 0.1, du + 2.2, zp), 3.7);
    way(porch, throne, 0.5, { wide: 1.7, high: 2.5, leaf: false });
    if (low < u1) {
      const kz = z0 + (z1 - z0) * (0.42 + by(3, 0.08)),
        k = room('kitchen', low, kz, u1, z1),
        s = room('store', low, z0, u1, kz);
      light(k, e, 0);
      way(throne, k, 0.45 + by(4, 0.4), { wide: 1.2, leaf: false });
      way(k, s, 0.5 + by(5, 0.6));
    }
    // behind the hall, from the end with the throne to the end with the kitchen
    for (const [use, a, b] of share(
      u0,
      low,
      [
        ['chamber', 1.45, 0],
        ['children', 1, 2],
        ['study', 1.05, 1],
        ['guests', 1, 3],
        [low < u1 ? 'servants' : 'kitchen', 1.05, low < u1 ? 4 : 0],
      ],
      i => by(6 + i, 1.4),
    )) {
      // prettier-ignore
      const i = room(use, a, z0, b, zt),
        k = by(12 + i, 0.6);
      light(i, 0, -1);
      if (use !== 'children' || !way(id('chamber'), i, 0.5 + k)) way(throne, i, 0.5 + k, use === 'kitchen' ? { wide: 1.2, leaf: false } : {}); // prettier-ignore
    }
    // the tower: counsel, and past it, where nobody comes by chance, what is worth guarding
    const U = 1 - S.W1 / 2 - S.t, // its far side, where the wing begins
      tz = front - S.t + THICK,
      wing = S.wing,
      wz = back + (wing?.d ?? 0) - THICK,
      joined = wing && wing.side - THICK > LEAST && min(wz, zp - 0.1) - tz > WIDE + 0.26,
      far = joined ? U : U + THICK,
      c = room('council', far, tz, u0, front - THICK, { high: 3.6 });
    open(box(far + (joined ? 0.18 : 0), tz, u0 + 0.1, front - THICK), 3.6);
    light(c, 0, 1);
    way(throne, c, 0.92, { wide: 1.2, high: 2.2 });
    if (joined) {
      cuts.push([X(U), back, X(U), front]); // all along the wing: its own wall there is the tower's
      const out = U - wing.side + THICK,
        top = min(LOW, wing.h - 0.6),
        w0 = back + THICK,
        two = U - out > 2 * LEAST + 0.4;
      open(box(out, w0, U - 0.06, wz), top);
      let last = c;
      for (const [use, a, b] of share(
        -wz,
        -w0,
        [
          ['guard', 1.25, 0],
          ['treasury', 1, 1],
        ],
        i => by(20 + i, 1.2),
      )) {
        // prettier-ignore
        const mid = (U + out) / 2 + by(22, 0.8),
          split = use === 'treasury' && two,
          i = room(use, split ? mid : out, -b, U, -a, { high: top });
        if (use === 'guard') {
          light(i, 0, 1);
          light(i, -e, 0);
          const w = way(c, i, 0.5) && doors.at(-1);
          open(box(U - 0.4, w.z - w.wide / 2, U + 0.5, w.z + w.wide / 2), 1.7);
        } else way(last, i, 0.5 + by(23, 0.7));
        if (split) {
          const h = room('chapel', out, -b, mid, -a, { high: top });
          light(h, 0, -1);
          way(last, h, 0.5 + by(24, 0.7));
        }
        last = i;
      }
    }
    const mz = (zt + z1) / 2,
      long = low - u0;
    parts[throne].place = [
      { kind: 'throne', x: X(u0 + HALF + 1), z: mz - 0.4, yaw: (-e * PI) / 2 },
      ...[-1, 1].map(s => ({ kind: 'candles', x: X(u0 + 0.55), z: mz - 0.4 + s * 2.3, yaw: (-e * PI) / 2 })), // prettier-ignore
      ...[0, 1, 2, 3].filter(i => i !== floor(4.6 * q(130))).map(i => ({ kind: 'trestle', x: X(u0 + long * (i > 1 ? 0.66 : 0.38) + by(31 + i, 0.5)), z: mz + (i & 1 ? 1 : -1) * ((z1 - zt) * 0.2 + by(35 + i, 0.2)), yaw: by(39 + i, 0.07) })),
    ]; // prettier-ignore
    door = { x: S.door.x, z: zp };
    wins = [-2, -1, 0, 1, 2]
      .map(i => ({ x: cx + (i * S.W1) / 6, z: z1, wide: 1.1, sill: S.H * 0.35, tall: min(S.H * 0.45, high - 0.3 - S.H * 0.35) })) // prettier-ignore
      .filter(w => abs(w.x - door.x) > 2.9 && w.x > parts[throne].r[0] + 0.7 && w.x < parts[throne].r[2] - 0.7); // prettier-ignore
  }
  // which walls are thin: every one that two rooms share, as far as either reaches
  for (let a = 0; a < parts.length; a++)
    for (let b = 0; b < a; b++) {
      const w = between(a, b);
      if (!w) continue;
      const m = 1 - w.k,
        [A, B] = [parts[a].r, parts[b].r],
        from = min(A[m], B[m]) - 0.1,
        to = max(A[m + 2], B[m + 2]) + 0.1;
      cuts.push(w.k ? [from, w.at, to, w.at] : [w.at, from, w.at, to]);
    }
  const whole = {
    pts: around(parts.map(p => p.r)),
    high,
    door: { ...door, wide: 1.7, high: 2.6 },
    windows: [...wins, ...own],
    posts: pillars ?? [],
    pillars: true,
    floor: STONE,
  };
  whole.parts = finish(whole, parts.map(({ r: [x0, z0, x1, z1], ...o }) => ({ ...o, pts: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] })), doors, cuts); // prettier-ignore
  return { room: whole, thick: THICK, hollow, own };
}
