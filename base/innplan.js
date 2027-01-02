// How the houses of an inn stand round their yard: only where, nothing is drawn here (innyard.js) and nobody is told what to do (inns.js). No plan is
// written down anywhere. The taproom is put where the road is, everything else after it, one at a time and each where it is of use: the stable near the way in,
// the beds away from the stable, the barn where there is room, and if that is over the road, then there. Some never had the money for a barn.
// All of it in the yard's own frame: its middle is 0, 0, and the road is towards -z. The same `k` on the same ground always gives the same yard.
import { hash } from './random.js';

const { PI, cos, sin, hypot, abs, min, max } = Math;
// What each house covers, in its own frame, front to -z: [x0, x1, z0, z1], with galleries and lean-tos; and what has to be kept open before its door.
export const COVERS = { tavern: [-7.3, 7.3, -4.9, 4.9], stable: [-8.2, 8.2, -4.5, 4.5], rooms: [-7.9, 7.9, -4.9, 3.4], barn: [-6.9, 6.9, -4.4, 6.5] }; // prettier-ignore
const APRONS = { tavern: [-4.6, 4.6, -9, -4.9], stable: [-1.6, 4, -10, -4.5], rooms: [-5, 6, -7.6, -4.9], barn: [-2.4, 4.4, -9, -4.4] }, // prettier-ignore
  DOORS = { tavern: [-1.6, -6.1], stable: [1.2, -5.6], rooms: [0.5, -5.5], barn: [1, -5.7] };
// What was built on to a house once it had grown too small, so that none of them is a plain box: [{ kind, side: 'left', 'right' or 'back' of the house, at: where
// along that wall the doorway is, lo, hi: from where to where it stands there, deep: how far out, top, low: the height of its roof at the wall and at the far end }].
//   store: what is eaten and drunk; sun: a room with more window than wall, where she grows her herbs; stair: up to the floor above; shed: a roof on posts;
//   wagon: one that is deep enough to drive in under
// k: which inn, floors: how many the taproom has. Two of them never have the same.
export function annexes(k, floors = 1) {
  const h = i => hash(Math.floor(k * 1e5) + i, i, 1996),
    has = h(0) < 0.82,
    sun = !has || h(1) < 0.75,
    behind = has && h(2) < 0.3, // the store is at the back, on the side of the hearth
    lo = behind ? -6.2 + 0.9 * h(3) : h(3) < 0.35 ? -5.3 + 0.3 * h(4) : -4.35 + 0.5 * h(4),
    x = 0.5 + 0.9 * h(6),
    back = -7.8 + 8 * h(14),
    end = i => ({
      at: 0,
      side: h(i) < 0.5 ? 'left' : 'right',
      deep: 2 + 1.1 * h(i + 1),
      top: 2.5,
      low: 1.95,
    });
  return {
    tavern: [
      has && { kind: 'store', side: behind ? 'back' : 'right', at: behind ? -2.55 : -3.05, lo, hi: lo + 4.3 + 1.2 * h(5), deep: 2.7 + 1.4 * h(7), top: 2.85, low: 2.05 }, // prettier-ignore
      sun && { kind: 'sun', side: 'back', at: 3, lo: x, hi: x + 4 + 1.5 * h(8), deep: 2.6 + 0.9 * h(9), top: 2.9, low: 2.25 }, // prettier-ignore
      floors > 1 && { kind: 'stair', side: 'left', at: -3.55, lo: -4.15, hi: 1.75, deep: 1.5, top: 5.75, low: 5.2 }, // prettier-ignore
    ].filter(Boolean),
    // whoever carries things for others wants them dry: most inns have a roof beside or behind the stable that takes a whole wagon
    stable:
      h(10) < 0.62
        ? [{ kind: 'wagon', at: 0, deep: 3.6 + 0.7 * h(12), top: 2.75, low: 2.2, ...(h(11) < 0.4 ? { side: 'back', lo: back, hi: back + 6.4 + h(13) } : { side: h(13) < 0.5 ? 'left' : 'right', lo: -4.1, hi: 2.6 + 1.5 * h(14) }) }]
        : h(10) < 0.85
          ? [{ kind: 'shed', ...end(11), lo: -3.9 + 3 * h(13), hi: 2.2 + 1.8 * h(14) }]
          : [], // prettier-ignore
    rooms: h(15) < 0.7 ? [{ kind: 'shed', ...end(16), lo: -2.9 + 2 * h(18), hi: 1.6 + 1.4 * h(19) }] : [],
    barn: [],
  };
}
const HALF = { tavern: [7, 4.5], stable: [8, 4.2], rooms: [7.75, 3.1], barn: [6.75, 4.1] },
  OUT = 0.4; // how far its roof stands out
// All that a house covers, whatever was built on to it as well: [[x0, x1, z0, z1], ...]
export const covers = h => [
  COVERS[h.kind],
  ...(h.annex ?? []).map(({ side, lo, hi, deep }) => {
    const [W, D] = HALF[h.kind];
    return side === 'back'
      ? [lo - OUT, hi + OUT, D, D + deep + OUT]
      : side === 'right'
        ? [W, W + deep + OUT, lo - OUT, hi + OUT]
        : [-W - deep - OUT, -W, lo - OUT, hi + OUT];
  }),
];
export const BARNS = ['none', 'over', 'left', 'right', 'behind'], // where the barn is
  WAYS = ['back', 'road', 'side']; // where the taproom is: across the yard, right at the road with the yard behind it, or along one side

// From a house's frame to the yard's. h: { x, z, yaw, flip }, flip: -1 for a house built the other way round.
export const out = (h, x, z) => {
  const c = (h.c ??= cos(h.yaw)),
    s = (h.s ??= sin(h.yaw)),
    u = x * h.flip;
  return [h.x + u * c + z * s, h.z - u * s + z * c];
};
const into = (h, x, z) => {
  const c = (h.c ??= cos(h.yaw)),
    s = (h.s ??= sin(h.yaw)),
    X = x - h.x,
    Z = z - h.z;
  return [(X * c - Z * s) * h.flip, X * s + Z * c];
};
const corners = (h, [a, b, c, d], by = 0) =>
  [[a - by, c - by], [b + by, c - by], [b + by, d + by], [a - by, d + by]].map(q => out(h, ...q)); // prettier-ignore
// How far a point is from what a house covers, 0 inside.
export const from = (h, x, z, only) => {
  const [u, v] = into(h, x, z);
  return (only ? [only] : covers(h)).reduce(
    (d, r) => min(d, hypot(max(r[0] - u, 0, u - r[1]), max(r[2] - v, 0, v - r[3]))),
    1e9,
  );
};
// Whether two four-cornered floors keep clear of each other.
const apart = (A, B) =>
  [A, B].some(R =>
    [0, 1].some(i => {
      const n = [R[i + 1][1] - R[i][1], R[i][0] - R[i + 1][0]],
        on = Q => Q.map(p => p[0] * n[0] + p[1] * n[1]),
        a = on(A),
        b = on(B);
      return max(...a) < min(...b) || max(...b) < min(...a);
    }),
  );
export const along = ([ax, az, bx, bz], x, z) => {
  const u = bx - ax,
    v = bz - az,
    t = max(0, min(1, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1)));
  return hypot(ax + u * t - x, az + v * t - z);
};
const crosses = ([ax, az, bx, bz], [cx, cz, dx, dz]) => {
  const s = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  return (
    s(ax, az, bx, bz, cx, cz) * s(ax, az, bx, bz, dx, dz) < 0 &&
    s(cx, cz, dx, dz, ax, az) * s(cx, cz, dx, dz, bx, bz) < 0
  );
};

// how: { k: 0..1 which one it is, gate: [x, z] where one leaves the road, roads: [[ax, az, bx, bz], ...] thereabouts, rise(x, z): the height of the ground
// above the yard's middle, wet(x, z): whether there is water, free(x, z): whether anybody else has the place, sand: a land without rain, floors: of the taproom,
// not: { way: [...], barn: [...] } how others have done it already, whom nobody wants to have copied }.
// Gives { way, barn, houses: { tavern, stable, rooms, barn? }, spots, post, well, coop, herbs, fences, litter, rails, table, brewing (without a barn), lane, spokes, R }, or null if there is no room.
// A house: { kind, x, z, y, yaw, flip, annex }.
export function lay({
  k,
  gate,
  roads = [],
  rise = () => 0,
  wet = () => false,
  free = () => true,
  sand = false,
  not = {},
  floors = 1,
}) {
  // prettier-ignore
  let n = 0;
  const r = () => hash(Math.floor(k * 1e5), n++, 1990),
    off = (x, z) => roads.reduce((d, s) => min(d, along(s, x, z)), 99),
    over = (x, z) => roads.some(s => crosses(s, [0, 0, x, z])),
    shuffled = (l, no = []) => {
      const m = l.map(v => [r() + (no.includes(v) ? 1 : 0) - (v === 'over' ? 0.35 : 0), v]); // there is seldom room over the road, so where there is, it is asked early
      return m.sort((a, b) => a[0] - b[0]).map(q => q[1]);
    },
    all = [],
    OPEN = 6.5; // so much of the middle stays a yard
  // What is wrong with a house there: nothing to be done about it (null), or how uneven its ground is.
  const fits = (h, open = OPEN) => {
    const parts = covers(h).map(c => corners(h, c, 0.9)),
      A = parts[0],
      door = corners(h, APRONS[h.kind]);
    if (from(h, 0, 0) < open) return null;
    for (const o of all) {
      const way = corners(o, APRONS[o.kind]);
      if (parts.some(p => !apart(p, way))) return null;
      for (const c of covers(o)) {
        const C = corners(o, c, 0.9);
        if (parts.some(p => !apart(p, C)) || !apart(door, corners(o, c, 0.3))) return null;
      }
    }
    const pts = [...parts.slice(1).flat(), ...A, ...A.map((p, i) => [(p[0] + A[(i + 1) % 4][0]) / 2, (p[1] + A[(i + 1) % 4][1]) / 2]), [h.x, h.z]], // prettier-ignore
      y = pts.map(p => rise(...p));
    if (pts.some(p => off(...p) < 4 || wet(...p) || !free(...p)) || from(h, ...gate) < 7) return null;
    const uneven = max(...y) - min(...y);
    return uneven > 3.2 ? null : uneven;
  };
  const best = (tries, make, worth, open) => {
    let b = null,
      v = -1e9;
    for (let i = 0; i < tries; i++) {
      const h = make(i),
        u = fits(h, open);
      if (u === null) continue;
      const w = worth(h) - 1.1 * u + 1.2 * r();
      if (w > v) [b, v] = [h, w];
    }
    if (b) all.push(b);
    return b;
  };
  const built = annexes(k, floors),
    house = (kind, x, z, yaw) => ({ kind, x, z, y: 0, yaw, flip: r() < 0.5 ? -1 : 1, annex: built[kind] }),
    askew = by => by * (r() - 0.5),
    way = shuffled(WAYS, not.way).find(w => {
      const e = r() < 0.5 ? -1 : 1;
      return best(
        90,
        () =>
          w === 'back'
            ? house('tavern', askew(12), 12.5 + askew(5), askew(0.5))
            : w === 'road'
              ? house('tavern', askew(24), -13 + askew(7), askew(0.5))
              : house('tavern', e * (12.8 + askew(4)), askew(14), e * (PI / 2) + askew(0.6)),
        h => -0.05 * hypot(h.x, h.z),
        5,
      );
    });
  if (!way) return null;
  const [T] = all,
    turn = () => T.yaw + (Math.floor(4 * r()) * PI) / 2 + askew(0.36), // roughly square to what is there already, never quite
    // its door towards the yard
    looks = h => {
      const d = hypot(h.x, h.z) || 1;
      return (sin(h.yaw) * h.x + cos(h.yaw) * h.z) / d;
    },
    about = (kind, R = 31) => {
      const a = 6.283 * r(),
        d = 9 + (R - 9) * r();
      return house(kind, cos(a) * d, sin(a) * d, turn());
    },
    quiet = 0.4 + 0.8 * r();
  const stable = best(
      700,
      () => about('stable'),
      h => 2.5 * looks(h) - 0.1 * hypot(h.x, h.z) - 0.05 * hypot(h.x - gate[0], h.z - gate[1]),
    ),
    rooms =
      stable &&
      best(
        700,
        () => about('rooms'),
        h => 2.5 * looks(h) - 0.12 * hypot(h.x, h.z) + quiet * 0.08 * min(26, hypot(h.x - stable.x, h.z - stable.z)) + 0.03 * min(30, off(h.x, h.z)), // prettier-ignore
      );
  if (!rooms) return null;
  const need = h => 2 * looks(h) - 0.1 * hypot(h.x, h.z) - 0.04 * hypot(h.x - stable.x, h.z - stable.z),
    SIDE = { left: h => h.x < -8, right: h => h.x > 8, behind: h => h.z > 12 };
  let barn = 'none';
  for (const b of shuffled(sand ? ['none', ...BARNS] : BARNS, not.barn)) {
    if (b === 'none') break;
    const h =
      b === 'over'
        ? best(
            900,
            () => {
              const a = 6.283 * r(),
                d = 24 + 32 * r();
              return house('barn', cos(a) * d, sin(a) * d, turn());
            },
            h => (over(h.x, h.z) ? 0 : -1e6) + need(h),
          )
        : best(700, () => about('barn', 36), h => (SIDE[b](h) ? 0 : -1e6) + need(h)); // prettier-ignore
    if (h && (b === 'over' ? !over(h.x, h.z) : !SIDE[b](h))) all.pop();
    else if (h) {
      if (b === 'over') h.y = rise(h.x, h.z);
      barn = b;
      break;
    }
  }
  const houses = Object.fromEntries(all.map(h => [h.kind, h])),
    door = kind => out(houses[kind], ...DOORS[kind]);

  // ---- what stands and lies in the yard, each where nothing else is
  const held = [],
    clear = (x, z, R, apron = 0.6) =>
      all.every(h => from(h, x, z) > R && from(h, x, z, APRONS[h.kind]) > R * apron) &&
      held.every(q => hypot(q[0] - x, q[1] - z) > q[2] + R) &&
      off(x, z) > R + 1.6 &&
      !wet(x, z) &&
      free(x, z),
    spot = (R, [x, z], near, far, worth = () => 0, apron) => {
      let b = null,
        v = -1e9;
      for (let i = 0; i < 160; i++) {
        const a = 6.283 * r(),
          d = near + (far - near) * r(),
          X = x + cos(a) * d,
          Z = z + sin(a) * d;
        if (!clear(X, Z, R, apron)) continue;
        const w = worth(X, Z) - 0.08 * d - 0.6 * abs(rise(X, Z)) + 0.5 * r();
        if (w > v) [b, v] = [[X, Z], w];
      }
      if (b) held.push([...b, R]);
      return b;
    };
  const tap = door('tavern'),
    lane = route(all, gate, tap),
    path = (x, z) => lane.reduce((d, p, i) => (i ? min(d, along([...lane[i - 1], ...p], x, z)) : d), 99),
    beside = R => (x, z) => (path(x, z) < R + 1.2 ? -9 : 0),
    well = spot(1.3, tap, 4, 17, (x, z) => beside(1.3)(x, z) - 0.05 * hypot(x, z)) ?? [0, 0],
    fire = spot(3.5, [0, 0], 0, 24, (x, z) => 0.05 * hypot(x, z) + beside(2.5)(x, z)) ?? [0, 0],
    grind = spot(1.1, out(houses.stable, -2, -6), 0, 14, beside(1.1)) ?? [3, 3],
    wood = spot(1.6, out(T, 6.5, 0), 0, 16, beside(1.5)) ?? [-3, 3],
    post = spot(0.5, gate, 3, 14, (x, z) => (off(x, z) > 7 ? -2 : 0)) ?? [gate[0] + 3, gate[1] + 3];
  // carts stand near the stable, but some always stop at the first free place inside the gate
  const carts = [];
  for (const [i, by] of [door('stable'), [0, 0], gate, [0, 0]].entries()) {
    const p = spot(1.9, by, 2, i === 2 ? 26 : 20, beside(1.6), 0.9) ?? [2.5 * i - 4, -4];
    carts.push([...p, 6.283 * r()]);
  }
  // whoever has no barn brews under a roof on posts, near the taproom
  const brew = barn === 'none' ? spot(2.7, tap, 5, 24, beside(2.4)) : null,
    brewing = brew && { x: brew[0], z: brew[1], yaw: Math.atan2(brew[0], brew[1]) };
  const rails = [door('stable'), tap].map(q => spot(1.9, q, 3.5, 15, beside(1.5))).filter(Boolean).map(p => [...p, PI * r()]), // prettier-ignore
    table = spot(1.7, tap, 3, 13, beside(1.6)),
    litter = [];
  for (let i = 0, m = 3 + Math.floor(5 * r()); i < m; i++) {
    const h = all[Math.floor(r() * all.length)],
      p = spot(0.7, [h.x, h.z], 6, 13, beside(0.8));
    if (p) litter.push([...p, 6.283 * r(), Math.floor(8 * r())]);
  }
  // hens, near the kitchen, and a bed of herbs where she can see it from her window
  const sun = built.tavern.find(a => a.kind === 'sun'),
    kitchen = out(T, sun ? (sun.lo + sun.hi) / 2 : 4, 4.5 + (sun?.deep ?? 0)),
    coop = spot(1.5, kitchen, 2, 17, beside(1.6)),
    herbs = spot(1.5, kitchen, 1.8, 13, beside(1.6));
  const round = [0, 1, 2, 3, 4].map(i => {
    const p = spot(0.5, [0, 0], 4 + 2 * i, 22);
    if (p) held.pop();
    return p ?? [0, 0];
  });
  // ---- fences behind it, as far as somebody got with them: never all the way round, nor over the road
  const fences = [],
    reach = a => {
      let R = 13;
      for (const h of all) {
        if (h.y || over(h.x, h.z)) continue;
        for (const p of covers(h).flatMap(c => corners(h, c, 1.6))) {
          const d = hypot(...p);
          if (abs(turnOf(Math.atan2(p[1], p[0]) - a)) < 0.45) R = max(R, d);
        }
      }
      return R + 1;
    };
  for (let i = 0, a = 6.283 * r(), m = 1 + Math.floor(3 * r()); i < m; i++, a += 0.7 + 1.4 * r()) {
    let l = [];
    const to = a + 0.8 + 1.3 * r();
    for (; a < to; a += 0.22) {
      const R = reach(a) + askew(1.6),
        p = [cos(a) * R, sin(a) * R];
      if (
        off(...p) > 4.5 &&
        path(...p) > 3.5 &&
        !wet(...p) &&
        free(...p) &&
        all.every(h => from(h, ...p) > 0.8) &&
        [coop, herbs].every(q => !q || hypot(q[0] - p[0], q[1] - p[1]) > 2.2)
      )
        l.push(p);
      else {
        if (l.length > 2) fences.push(l);
        l = [];
      }
    }
    if (l.length > 2) fences.push(l);
  }
  const spokes = all.map(h => (h === T ? lane : route(all, [0, 0], out(h, ...DOORS[h.kind]))));
  return {
    way,
    barn,
    houses,
    post,
    well,
    fences,
    litter,
    rails,
    table,
    lane,
    spokes,
    wood,
    grind,
    fire,
    brewing,
    coop,
    herbs,
    spots: { carts, round, gate },
    R: max(...all.map(h => hypot(h.x, h.z))) + 11,
  };
}
const turnOf = a => a - 2 * PI * Math.round(a / (2 * PI));

// The shortest way from a to b that goes round the houses, not through them: [[x, z], ...] with both ends.
export function route(houses, a, b) {
  const l = Array.isArray(houses) ? houses : Object.values(houses),
    box = l.flatMap(h => covers(h).map(c => corners(h, c, 0.45))),
    open = (p, q) =>
      box.every(C => {
        for (let i = 0; i < 4; i++) if (crosses([...p, ...q], [...C[i], ...C[(i + 1) % 4]])) return false;
        return !crosses([...p, ...q], [...C[0], ...C[2]]) && !crosses([...p, ...q], [...C[1], ...C[3]]);
      });
  if (open(a, b)) return [a, b];
  const at = [a, b, ...l.flatMap(h => covers(h).flatMap(c => corners(h, c, 1)))],
    far = at.map((_, i) => (i ? 1e9 : 0)),
    by = [],
    done = new Set();
  for (;;) {
    let i = -1;
    for (let j = 0; j < at.length; j++) if (!done.has(j) && far[j] < (far[i] ?? 1e8)) i = j;
    if (i < 0) return [a, b]; // no way round: straight on
    if (i === 1) break;
    done.add(i);
    for (let j = 1; j < at.length; j++) {
      const d = far[i] + hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]);
      if (d < far[j] && open(at[i], at[j])) [far[j], by[j]] = [d, i];
    }
  }
  const w = [];
  for (let i = 1; i !== undefined; i = by[i]) w.unshift(at[i]);
  return w;
}
