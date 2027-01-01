// Houses one can go into. A house is a closed solid with a door painted on it, and stays one: only the house whose door somebody stands at is given an inside,
// and only once they open it. Then its room is built and furnished (household.js), the doorway is cut out of the picture of the house by the
// graphics card, and the solid of the house is replaced by its walls. All the others cost nothing.
//   const within = new Within(stage, { sound })
//   within.from.push((x, z, r) => [house…])   whoever has houses says which doors are near: { id, d: { x, y, z, yaw } the frame it stands in, room as in
//                                             household.js in that frame, who, thick: how thick its walls are, wall: DAUB, STONE or WOOD, proud: how far the painted door stands out of the wall, hollow: it is drawn
//                                             as solid blocks, which have to be cut out of the room too (true, or for a house of several blocks up to
//                                             six boxes [x0, z0, x1, z1, how high]), homes: the Homes that draws it, open: it has a real room already, which only
//                                             wants furniture, plan: what stands in it, if nobody is to work that out (ownroom.js), sig: changes when what
//                                             is to be seen in there does }
//   within.held = id => { push() } or null    somebody holds the door of that house shut from the inside (refuge.js); push() is true when it gives way
//   within.update(dt, st), within.hands(st) for the button, within.hollow(list) for whatever is bumped into.
import * as THREE from './vendor/three.module.min.js';
import { Mason, RUN, whereabouts } from './blocks.js';
import { homeV, homeF } from './glsl-folk.js';
import { DAUB, WOOD, STONE, IRON, EARTH, THATCH } from './homes.js';
import { lightHall } from './hall.js';
import { stick } from './goods.js';
import { drum } from './furniture.js';
import { hash } from './random.js';
import { rough } from './handmade.js';
import { furnish, walls, washed } from './household.js';
import { home, holds, HALF } from './chambers.js';

const { hypot, cos, sin, min, max, abs, atan2, PI, round } = Math,
  HIGH = 1.98, // a doorway, if the room does not say (door.high)
  HEAD = 2.1, // nothing lower stops anybody: they duck, even from a step before the door
  SWING = 1.55,
  NEAR = 5, // how far off a door is looked for
  BOXES = 6, // of one house, at most: as many as cutAway() in glsl-folk.js has
  FAR = 26; // and from here it is forgotten
export const toWorld = (d, x, z) => [
  d.x + x * cos(d.yaw) + z * sin(d.yaw),
  d.z - x * sin(d.yaw) + z * cos(d.yaw),
];
export const toLocal = (d, X, Z) => {
  const a = X - d.x,
    b = Z - d.z;
  return [a * cos(d.yaw) - b * sin(d.yaw), a * sin(d.yaw) + b * cos(d.yaw)];
};
// The outline moved inwards by t, for walls that thick. Convex or not; corners stay corners.
export function inset(pts, t) {
  const E = walls(pts),
    n = E.length;
  return E.map((e, i) => {
    const a = E[(i + n - 1) % n],
      k = a.ox * e.oz - a.oz * e.ox,
      A = a.ox * e.x + a.oz * e.z - t,
      B = e.ox * e.x + e.oz * e.z - t;
    if (abs(k) < 0.08) return [e.x - e.ox * t, e.z - e.oz * t];
    return [(A * e.oz - B * a.oz) / k, (a.ox * B - e.ox * A) / k];
  });
}
// One flat face, seen from the side `to`. P: corners in order.
function pane(b, P, to, { mat, seed = 0.5, course = 0, uv }) {
  const n = [0, 0, 0];
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length];
    n[0] += (p[1] - q[1]) * (p[2] + q[2]);
    n[1] += (p[2] - q[2]) * (p[0] + q[0]);
    n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  });
  const l = hypot(...n);
  if (l < 1e-6) return;
  const flip = n[0] * to[0] + n[1] * to[1] + n[2] * to[2] < 0,
    k = (flip ? -1 : 1) / l;
  for (let i = 1; i < P.length - 1; i++)
    for (const j of flip ? [0, i + 1, i] : [0, i, i + 1]) {
      b.p.push(...P[j]);
      b.n.push(n[0] * k, n[1] * k, n[2] * k);
      b.f.push(...uv(P[j]), 9, 9);
      b.m.push(mat, course, seed, 0);
    }
}
// Something upright to bump into, over any convex outline.
function upright(o, y0, y1, mat) {
  const xs = o.map(p => p[0]),
    zs = o.map(p => p[1]);
  return {
    planes: [...walls(o).map(e => [e.ox, 0, e.oz, e.ox * e.x + e.oz * e.z]), [0, 1, 0, y1], [0, -1, 0, -y0]],
    lo: [min(...xs), y0, min(...zs)],
    hi: [max(...xs), y1, max(...zs)],
    mat,
  };
}
const holes = (room, e, tall) => {
  // the doorway and the windows in this wall: [from, to, sill, top]
  const l = [],
    on = (v, wide, lo, hi) => {
      const t = (v.x - e.x) * e.ux + (v.z - e.z) * e.uz,
        off = abs((v.x - e.x) * e.ox + (v.z - e.z) * e.oz);
      if (off < 0.4 && t > 0 && t < e.L) l.push([max(0.02, t - wide / 2), min(e.L - 0.02, t + wide / 2), lo, min(hi, tall - 0.03)]); // prettier-ignore
    };
  for (const v of [room.door, ...(room.ways ?? [])]) on(v, v.wide ?? 1, 0, v.high ?? HIGH);
  for (const v of room.windows ?? [])
    on(v, v.wide ?? 0.6, v.sill ?? 0.95, (v.sill ?? 0.95) + (v.tall ?? 0.75));
  return l.sort((a, b) => a[0] - b[0]);
};
// above: { mat, from }: from about that height on the walls are of something else, because they were built up again on what was left of older ones.
// Walls, floor and roof as they are seen from inside; gives back what there is to bump into.
export function shell(
  b,
  room,
  { thick: outer = 0.3, wall = DAUB, wash = 0, means = 0.4, seed = 0.5, poles = true, above = null } = {},
) {
  const E = walls(room.pts),
    solids = [],
    q = i => hash(round(seed * 7919) + i, i, 2011),
    { high } = room,
    top = room.top ?? high,
    open = top > high + 0.3, // one sees up into the roof
    ys = E.map(() => high);
  E.forEach((e, i) => {
    // a wall between two rooms: each of them draws the side it sees, and half of what is between
    const inner = !!room.thin?.[i],
      thick = inner ? HALF : outer,
      // how far the wall goes on past its ends, to meet the next one
      past = [E.length - 1, 1].map(k => (room.thin?.[(i + k) % E.length] ? HALF : outer));
    const at = (t, y, out = 0) => [e.x + e.ux * t + e.ox * out, y, e.z + e.uz * t + e.oz * out],
      uv = p => [(p[0] - e.x) * e.ux + (p[2] - e.z) * e.uz, p[1]],
      look = { mat: wall, seed: q(1), uv, course: wall === DAUB ? wash : 0 },
      to = [-e.ox, 0, -e.oz],
      H = holes(room, e, ys[i]);
    let t = 0;
    const part = (a, c, y0, y1, l) => c - a > 0.005 && y1 - y0 > 0.005 && pane(b, [at(a, y0), at(c, y0), at(c, y1), at(a, y1)], to, l); // prettier-ignore
    // where something older ends and something later begins, course by course
    const strip = (a, c, y0, y1) => {
      if (!above || inner) return part(a, c, y0, y1, look);
      for (let u = a, n; u < c; u = n) {
        n = min(c, u + 0.35 + 0.3 * q(200 + i * 40 + round(u * 9)));
        const y = max(y0, min(y1, above.from + 0.22 * round(2.4 * (q(210 + i * 40 + round(u * 9)) - 0.5))));
        part(u, n, y0, y, look);
        part(u, n, y, y1, { ...look, mat: above.mat, course: above.mat === DAUB ? wash : 0, seed: q(7) });
      }
    };
    for (const [a, c, lo, hi] of H) {
      if (a < t) continue;
      strip(t, a, 0, high);
      strip(a, c, 0, lo);
      strip(a, c, hi, high);
      const side = { mat: WOOD, seed: q(2), uv: p => [p[1], (p[0] - e.x) * e.ox + (p[2] - e.z) * e.oz] },
        u = [e.ux, 0, e.uz];
      pane(b, [at(a, lo), at(a, hi), at(a, hi, thick), at(a, lo, thick)], u, side);
      pane(b, [at(c, lo), at(c, hi), at(c, hi, thick), at(c, lo, thick)], u.map(v => -v), side); // prettier-ignore
      const flat = { ...side, uv };
      pane(b, [at(a, hi), at(c, hi), at(c, hi, thick), at(a, hi, thick)], [0, -1, 0], flat);
      pane(b, [at(a, lo), at(c, lo), at(c, lo, thick), at(a, lo, thick)], [0, 1, 0], flat);
      // a frame of timber, hewn by eye
      for (const x of [a - 0.05, c + 0.05])
        stick(b, at(x, max(0, lo - 0.05), 0.01), at(x + 0.012 * (q(3 + x) - 0.5), hi + 0.05, 0.01), 0.055, { mat: WOOD, seed: q(4), solid: false, thin: 1 }); // prettier-ignore
      stick(b, at(a - 0.14, hi + 0.05, 0.0), at(c + 0.14, hi + 0.05 + 0.02 * (q(5) - 0.5), 0.0), 0.06, { mat: WOOD, seed: q(6), solid: false, thin: 1 }); // prettier-ignore
      t = c;
    }
    strip(t, e.L, 0, high);
    // the skirting, worn and dirty, and a post in every corner
    if (wall !== STONE)
      for (let a = 0, n = 0; a < e.L; a += 1.1, n++) {
        const c = min(e.L, a + 1.1);
        if (H.some(h => h[2] < 0.3 && h[0] < c && h[1] > a)) continue;
        stick(b, at(a, 0.05, -0.005), at(c, 0.05, -0.005), 0.05, { mat: WOOD, seed: q(20 + n + i * 5), solid: false, thin: 1 }); // prettier-ignore
      }
    stick(b, at(0, 0, 0.02), at(0.02 * q(i + 40), high, 0.02), 0.09, { mat: WOOD, seed: q(30 + i), solid: false, thin: 0.9 }); // prettier-ignore
    // walls to bump into, with a gap where a door is
    const doors = H.filter(h => h[2] === 0);
    for (const [a, c] of [-past[0], ...doors.map(h => h[1])].map((a, j) => [a, doors[j]?.[0] ?? e.L + past[1]])) // prettier-ignore
      if (c - a > 0.02)
        solids.push(upright([at(a, 0), at(c, 0), at(c, 0, thick), at(a, 0, thick)].map(p => [p[0], p[2]]), -0.5, high, wall)); // prettier-ignore
    for (const D of doors)
      solids.push(upright([at(D[0], 0), at(D[1], 0), at(D[1], 0, thick), at(D[0], 0, thick)].map(p => [p[0], p[2]]), max(HEAD, D[3]), max(high, HEAD, D[3]) + 0.1, wall)); // prettier-ignore
  });
  // the floor: earth trodden hard, or boards for who can pay for them
  const xs = room.pts.map(p => p[0]),
    zs = room.pts.map(p => p[1]),
    X0 = min(...xs),
    X1 = max(...xs),
    Z0 = min(...zs),
    Z1 = max(...zs),
    P = room.pts,
    tri = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(...p)), []); // prettier-ignore
  for (const t of tri) pane(b, t.map(i => [P[i][0], 0, P[i][1]]), [0, 1, 0], { mat: room.floor ?? (means > 0.5 ? WOOD : EARTH), course: room.tiles && room.floor === STONE ? 5 : 0, seed: q(50), uv: p => [p[0], p[2]] }); // prettier-ignore
  const D = room.door,
    dw = (D.wide ?? 1) / 2,
    thick = outer;
  const de = E.reduce((a, e) => (abs((D.x - e.x) * e.ox + (D.z - e.z) * e.oz) < abs((D.x - a.x) * a.ox + (D.z - a.z) * a.oz) ? e : a)); // prettier-ignore
  const sill = [[-dw, 0], [dw, 0], [dw, thick + 0.12], [-dw, thick + 0.12]].map(([u, o]) => [D.x + de.ux * u + de.ox * o, D.z + de.uz * u + de.oz * o]); // prettier-ignore
  const front = !room.thin?.[E.indexOf(de)];
  if (front) b.block((sill[0][0] + sill[2][0]) / 2, -0.25, (sill[0][1] + sill[2][1]) / 2, dw * 2, 0.26, thick + 0.12, { mat: STONE, yaw: atan2(de.ox, de.oz), seed: q(51), solid: false, course: -1 }); // prettier-ignore
  solids.push(upright([[X0 - 0.2, Z0 - 0.2], [X1 + 0.2, Z0 - 0.2], [X1 + 0.2, Z1 + 0.2], [X0 - 0.2, Z1 + 0.2]], -1.5, 0, room.floor ?? (means > 0.5 ? WOOD : EARTH))); // prettier-ignore
  if (front) solids.push(upright(sill, -1.5, 0.01, STONE));
  solids.push(
    upright(
      [
        [X0, Z0],
        [X1, Z0],
        [X1, Z1],
        [X0, Z1],
      ],
      max(HEAD, high),
      max(HEAD, high) + 0.25,
      WOOD,
    ),
  );
  // overhead
  const W = X1 - X0,
    L = Z1 - Z0,
    beam = (p, c, r, s) => stick(b, p, c, r, { mat: WOOD, seed: q(s), solid: false, thin: 0.92 });
  if (open) {
    const mx = (X0 + X1) / 2,
      mz = (Z0 + Z1) / 2,
      under = { mat: THATCH, seed: q(60), course: 0.4, uv: p => [p[0], (p[1] - high) * 1.3 + p[2] * 0.3] };
    for (const e of [-1, 1]) {
      const z = e > 0 ? Z1 : Z0;
      pane(
        b,
        [
          [X0, high, z],
          [X1, high, z],
          [X1, top, mz],
          [X0, top, mz],
        ],
        [0, -1, -e],
        under,
      );
      const x = e > 0 ? X1 : X0;
      pane(b, [[x, high, Z0], [x, high, Z1], [x, top, mz]], [-e, 0, 0], { mat: wall, course: wall === DAUB ? wash : 0, seed: q(1), uv: p => [p[2], p[1]] }); // prettier-ignore
      beam([X0, high - 0.02, z - e * 0.03], [X1, high - 0.02, z - e * 0.03], 0.08, 61 + e);
      for (let i = 0, n = max(3, round(W / 0.75)); i <= n; i++) {
        const X = X0 + 0.06 + ((W - 0.12) * i) / n;
        beam([X, high, z - e * 0.03], [X + 0.05 * (q(70 + i) - 0.5), top - 0.05, mz], 0.045, 80 + i);
      }
      for (let i = 1; i < 4; i++) {
        const u = i / 4;
        stick(b, [X0, high + (top - high) * u, z + (mz - z) * u - e * 0.02], [X1, high + (top - high) * u, z + (mz - z) * u - e * 0.02], 0.022, { mat: WOOD, seed: q(90 + i), solid: false }); // prettier-ignore
      }
    }
    beam([X0, top - 0.06, mz], [X1, top - 0.06, mz], 0.07, 63);
    for (let i = 1, n = max(2, round(W / 1.7)); i < n; i++)
      beam(
        [X0 + (W * i) / n, high, Z0],
        [X0 + (W * i) / n + 0.1 * (q(64 + i) - 0.5), high + 0.02, Z1],
        0.075,
        64 + i,
      );
    void mx;
  } else {
    for (const t of tri) pane(b, t.map(i => [P[i][0], high, P[i][1]]), [0, -1, 0], { mat: WOOD, seed: q(65), uv: p => (W > L ? [p[2], p[0]] : [p[0], p[2]]) }); // prettier-ignore
    // joists the short way, each cut off where the wall is
    const across = W > L,
      // the further they reach, the heavier they are, and the fewer
      far = min(W, L),
      n = round((across ? W : L) / (far > 7 ? 1.7 : 0.85));
    for (let i = 0; i < n; i++) {
      const u = (across ? X0 : Z0) + ((i + 0.5) * (across ? W : L)) / n,
        s = [];
      P.forEach((p, j) => {
        const c = P[(j + 1) % P.length],
          [a, d, v, w] = across ? [p[0], c[0], p[1], c[1]] : [p[1], c[1], p[0], c[0]];
        if (a > u !== d > u) s.push(v + ((w - v) * (u - a)) / (d - a));
      });
      s.sort((a, c) => a - c);
      for (let j = 0; j + 1 < s.length; j += 2) {
        const at = v => (across ? [u, high - 0.05, v] : [v, high - 0.05, u]);
        beam(at(s[j]), at(s[j + 1]), far > 7 ? 0.17 : 0.065, 66 + i);
      }
    }
  }
  // poles along the walls, on which things are hung (household.js hangs them there)
  if (poles && !room.paint && high > 1.8)
    for (const [i, e] of E.entries()) {
      if (e.L < 1.4) continue;
      const y = min(high - 0.04, 2.35),
        a = 0.05,
        c = e.L - 0.05,
        P = (t, o) => [e.x + e.ux * t - e.ox * o, y + 0.02, e.z + e.uz * t - e.oz * o];
      stick(b, P(a, 0.4), P(c, 0.4), 0.02, { mat: WOOD, seed: q(100 + i), solid: false, thin: 1 });
    }
  if (room.pillars)
    for (const [i, [x, z, r]] of (room.posts ?? []).entries()) {
      const o = { mat: STONE, solid: false, seed: q(120 + i) };
      b.block(x, 0, z, r * 2.3, 0.5, r * 2.3, { ...o, tx: 0.86, tz: 0.86 });
      for (let y = 0.5, n = 0; y < high - 0.65; y += 0.86, n++) drum(b, [x, y, z], [x, min(high - 0.6, y + 0.85), z], r * (0.9 - 0.012 * n), { ...o, seed: q(130 + i * 9 + n) }, 14); // prettier-ignore
      b.block(x, high - 0.62, z, r * 1.8, 0.62, r * 1.8, { ...o, tx: 1.35, tz: 1.35 });
    }
  for (const [x, z, r] of room.posts ?? []) solids.push(upright([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], 0, high, WOOD)); // prettier-ignore
  return solids;
}
function leaf(wide, HIGH, seed) {
  const b = new Mason(seed),
    w = wide - 0.05,
    n = max(3, round(w / 0.22)),
    no = { solid: false };
  for (let i = 0; i < n; i++)
    b.block(((i + 0.5) * w) / n, 0.03 + 0.012 * (i % 2), -0.03, w / n - 0.01, HIGH - 0.06, 0.05, { mat: WOOD, ...no, seed: (seed * 7 + 0.13 * i) % 1 }); // prettier-ignore
  for (const y of [0.3, HIGH - 0.45]) {
    b.block(w / 2, y, -0.075, w - 0.08, 0.13, 0.04, { mat: WOOD, ...no, seed });
    b.block(w * 0.3, y + 0.04, -0.1, w * 0.5, 0.045, 0.012, { mat: IRON, ...no });
  }
  b.block(w - 0.12, HIGH * 0.48, -0.09, 0.05, 0.15, 0.05, { mat: IRON, ...no });
  return b;
}

// What of a geometry comes within R of (x, z) in its own frame, apart from the rest: the same points, drawn in a few goes. The hole costs the graphics card
// something on everything it is asked of, so it is only asked of the house that has it and not of the whole street.
export function parted(g, x, z, R) {
  const r = whereabouts(g),
    all = (g.index ?? g.attributes.position).count,
    goes = [];
  let any = false;
  for (let k = 0; k * RUN < all; k++) {
    const near = r[4 * k] < x + R && r[4 * k + 1] < z + R && r[4 * k + 2] > x - R && r[4 * k + 3] > z - R,
      n = min(RUN, all - k * RUN),
      last = goes.at(-1);
    any ||= near;
    if (last?.near === near) last.n += n;
    else if (last && !near && goes.length > 12)
      last.n += n; // many small goes cost more than they save
    else goes.push({ from: k * RUN, n, near });
  }
  if (!any) return null;
  const o = new THREE.BufferGeometry();
  o.attributes = { ...g.attributes };
  o.index = g.index;
  o.boundingSphere = g.boundingSphere;
  o.boundingBox = g.boundingBox;
  for (const { from, n, near } of goes) o.addGroup(from, n, +near);
  return o;
}
export class Within {
  constructor(stage, { sound, onOpen } = {}) {
    Object.assign(this, { stage, sound, onOpen, from: [], now: null, wait: 0, inside: false, at: [] });
    const v = () => ({ value: new THREE.Vector4() });
    this.U = { uCutA: v(), uCutB: v(), uCutC: v(), uCutD: v(), uCutE: { value: Array.from({ length: BOXES }, () => new THREE.Vector4()) }, uCutF: { value: Array(BOXES).fill(-9) } }; // prettier-ignore
    this.mats = new Map(); // of each Homes: what is drawn inside, and its houses with the hole in them
    this.swapped = new Map();
    this.hollowed = new WeakMap();
    this.clear = new WeakSet(); // geometries that have nothing of this house
    stage.before.push(() => this.#aim());
  }
  of(homes) {
    let m = this.mats.get(homes);
    if (!m) {
      const { stage, U } = this;
      m = {
        mat: stage.mat(homeV, homeF, homes.U, { defines: { FOLKS: 16, WITHIN: 1 } }),
        cut: stage.mat(homeV, homeF, { ...homes.U, ...U }, { defines: { FOLKS: 16, CUT: 1 } }),
      };
      this.mats.set(homes, m);
    }
    return m;
  }
  // The graphics card needs a moment for what it has not drawn before: it gets that at the first door one comes to, not at the first one opened.
  #warm() {
    const { homes } = this.at[0].h;
    if (this.mats.has(homes)) return;
    const { mat, cut } = this.of(homes),
      none = new THREE.BufferGeometry();
    for (const m of [mat, cut]) this.stage.soon?.(new THREE.Mesh(none, m));
  }
  // The doors near by, nearest first.
  doors(st, r = NEAR) {
    const l = [];
    for (const f of this.from)
      for (const h of f(st.x, st.z, r) ?? []) {
        const [x, z] = toWorld(h.d, h.room.door.x, h.room.door.z),
          far = hypot(x - st.x, z - st.z);
        if (far < r + 1 && abs(h.d.y - st.y) < 2.5) l.push({ h, far });
      }
    return l.sort((a, b) => a.far - b.far);
  }
  build(h) {
    this.drop();
    const { stage } = this,
      { d, room } = h,
      { mat } = this.of(h.homes),
      thick = h.thick ?? 0.3,
      plan = h.plan ?? home(room, h.who),
      E = walls(room.pts),
      e = E.reduce((a, e) => {
        const off = e => hypot(...[(room.door.x - e.x) * e.ox + (room.door.z - e.z) * e.oz, max(0, -((room.door.x - e.x) * e.ux + (room.door.z - e.z) * e.uz), (room.door.x - e.x) * e.ux + (room.door.z - e.z) * e.uz - e.L)]); // prettier-ignore
        return off(e) < off(a) ? e : a;
      });
    const wide = room.door.wide ?? 1,
      high = room.door.high ?? HIGH,
      out = atan2(e.ox, e.oz), // the way out, in the house's frame
      // the leaf hangs where the wall ends, on the side with more wall to fold back against
      t = (room.door.x - e.x) * e.ux + (room.door.z - e.z) * e.uz,
      side = t > e.L / 2 ? -1 : 1,
      hinge = [room.door.x - (e.ux * side * wide) / 2, room.door.z - (e.uz * side * wide) / 2],
      [hx, hz] = toWorld(d, ...hinge),
      l = leaf(wide, high, (plan.who.seed * 13) % 1),
      lm = new THREE.Mesh(l.geometry(), mat);
    lm.renderOrder = 1;
    const yaw0 = d.yaw + atan2(-e.uz * side, e.ux * side),
      at = { x: hx, y: d.y, z: hz },
      R = 1 + max(...room.pts.map(p => hypot(...p)));
    lm.rotation.y = yaw0;
    const ox = sin(out),
      oz = cos(out),
      gap = [[-1, -0.02], [1, -0.02], [1, 0.1], [-1, 0.1]].map(([u, o]) => [room.door.x + (e.ux * u * wide) / 2 + ox * o, room.door.z + (e.uz * u * wide) / 2 + oz * o]); // prettier-ignore
    const shut = upright(gap, 0, max(HEAD, high), WOOD),
      xs = room.pts.map(p => p[0]),
      zs = room.pts.map(p => p[1]),
      mid = [(min(...xs) + max(...xs)) / 2, (min(...zs) + max(...zs)) / 2],
      half = [(max(...xs) - min(...xs)) / 2, (max(...zs) - min(...zs)) / 2];
    this.now = {
      h,
      plan,
      e,
      out,
      thick,
      wide,
      high,
      mid,
      half,
      at,
      yaw0,
      swing: -side * (e.ox * e.uz > e.oz * e.ux ? 1 : -1), // into the room
      to: 0,
      open: 0,
      on: h.open ? [] : [stage.put(lm, at, false)],
      leaf: lm,
      shut: h.open ? null : shut,
      // what is left of the house where no room is: [x0, z0, x1, z1, how high]
      rest: (h.rest ?? []).map(([a, c, e, f, y]) => upright([[a, c], [e, c], [e, f], [a, f]], -2, y, STONE)), // prettier-ignore
      parts: plan.parts.map(p => ({ plan: p, solids: null })),
      inner: h.open ? [] : plan.doors.map((o, i) => this.#hang(o, i, h, plan)),
      part: 0, // the room they are in
      pass: (x, z) => this.pass(x, z), // for the people of the house, who open what is shut (athome.js)
      thing: { d, solids: [], rooms: h.open ? [] : [{ c: [mid[0], room.high / 2, mid[1]], h: [half[0], room.high / 2, half[1]] }], R, reach: R }, // prettier-ignore
      R,
      door: toWorld(d, room.door.x, room.door.z),
      // the way out of it: a stair or a beam may hang low over that
      before: [0, 0.4, 0.8, 1.2, 1.6, 2].map(k => toWorld(d, room.door.x + e.ox * k, room.door.z + e.oz * k)),
      // where a point in the wall of the house is taken to be part of it
      probes: [
        ...[0.3, 0.8, 1.3, 1.8, ...(h.hollow && room.top > room.high ? [room.high + 0.2] : [])].map(y => [
          ...mid,
          y,
        ]),
        ...[0.15, 0.6, 1.1, 1.6].flatMap(y => [0.5, 0.95].map(k => [room.door.x + ox * thick * k, room.door.z + oz * thick * k, y])), // prettier-ignore
        ...(h.hollow?.length ? h.hollow.flatMap(b => [0.3, 0.8, 1.3, 1.8].map(y => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, y])) : []), // prettier-ignore
        ...[0.3, 1.2].flatMap(y =>
          room.pts.map(p => [p[0] * 0.8 + mid[0] * 0.2, p[1] * 0.8 + mid[1] * 0.2, y]),
        ),
      ].map(([x, z, y]) => [...toWorld(d, x, z), d.y + y]),
    };
    this.hollowed = new WeakMap();
    for (const o of this.now.inner) if (o.leaf) this.now.on.push(stage.put(o.leaf, o.at, false));
    this.#seen();
    return this.now;
  }
  // The door between two rooms. A bedroom's is shut as often as not, others stand open as somebody left them, and a kitchen has none.
  #hang(o, i, h, { who }) {
    const { mat } = this.of(h.homes),
      { d } = h,
      q = n => hash(round(who.seed * 65521) + i, n, 2045),
      u = [Math.cos(o.yaw), -sin(o.yaw)],
      n = [sin(o.yaw), cos(o.yaw)],
      gap = [[-1, -HALF], [1, -HALF], [1, HALF], [-1, HALF]].map(([a, c]) => [o.x + (u[0] * a * o.wide) / 2 + n[0] * c, o.z + (u[1] * a * o.wide) / 2 + n[1] * c]), // prettier-ignore
      way = { ...o, to: 1, open: 1, shut: upright(gap, 0, max(HEAD, o.high), WOOD), by: 0 };
    if (!o.leaf) return { ...way, leaf: null };
    // it opens into the room it belongs to, and back against whatever wall is nearer
    const E = walls(h.room.pts),
      side = [-1, 1].map(s => {
        const p = [o.x + u[0] * s, o.z + u[1] * s];
        return min(...E.map(e => abs((p[0] - e.x) * e.ox + (p[1] - e.z) * e.oz)));
      }),
      s = side[0] < side[1] ? -1 : 1,
      leafed = new THREE.Mesh(leaf(o.wide, o.high, q(1)).geometry(), mat),
      [x, z] = toWorld(d, o.x + (u[0] * s * o.wide) / 2 + n[0] * HALF, o.z + (u[1] * s * o.wide) / 2 + n[1] * HALF), // prettier-ignore
      open = q(2) < (['chamber', 'treasury', 'store'].includes(o.use) ? 0.3 : 0.55) ? 1 : 0;
    leafed.renderOrder = 1;
    Object.assign(way, { at: { x, y: d.y, z }, yaw0: d.yaw + o.yaw + (s > 0 ? PI : 0), swing: s, to: open, open, leaf: leafed }); // prettier-ignore
    leafed.rotation.y = way.yaw0 + way.swing * SWING * open;
    return way;
  }
  // Rooms are built and furnished when there is a way to see into them, one after the other: whoever opens the front door does not wait for the attic.
  #seen() {
    const n = this.now,
      { h, plan } = n,
      see = new Set(h.open ? n.parts.keys() : [0]);
    if (!h.open) {
      see.add(n.part);
      for (const i of see) for (const o of n.inner) if (o.open > 0 || o.to) if (o.a === i) see.add(o.b); else if (o.b === i) see.add(o.a); // prettier-ignore
    }
    for (const i of see) {
      const o = n.parts[i];
      if (o.solids) continue;
      const b = new Mason(o.plan.who.seed);
      o.solids = h.open ? [] : shell(b, o.plan.room, { thick: n.thick, above: h.above, wall: o.plan.room.paint ? DAUB : (h.wall ?? DAUB), wash: o.plan.room.paint ?? washed({ ...plan.who, seed: plan.who.seed }, i), means: plan.who.means, seed: plan.who.seed }); // prettier-ignore
      rough(b, o.plan.who.seed, m => furnish(m, o.plan), 0.012 * (1.3 - plan.who.means));
      o.solids.push(...b.solids);
      const m = new THREE.Mesh(b.geometry(), this.of(h.homes).mat);
      m.rotation.y = h.d.yaw;
      m.renderOrder = 1;
      n.on.push(this.stage.put(m, h.d, false));
    }
    this.#solid();
    n.shine = null;
  }
  // What there is to bump into just now.
  #solid() {
    const n = this.now;
    n.thing.solids = [
      ...n.parts.flatMap(o => o.solids ?? []),
      ...n.rest,
      ...n.inner.filter(o => o.leaf && o.open < 0.05).map(o => o.shut),
      ...(n.shut && n.open < 0.05 ? [n.shut] : []),
    ];
  }
  // Somebody of the house walks through here, in the house's own frame: they open what is shut, and shut it again behind them.
  pass(x, z) {
    for (const o of this.now?.inner ?? [])
      if (o.leaf && hypot(o.x - x, o.z - z) < 0.85) {
        if (!o.to) this.turn(1, o);
        else if (!o.by) continue;
        o.by = 1.6;
      }
  }
  // A place in the house that is open now, in the world.
  place(x, z) {
    return toWorld(this.now.h.d, x, z);
  }
  drop() {
    const n = this.now;
    if (!n) return;
    this.clear = new WeakSet();
    this.#mend();
    for (const p of n.on) {
      this.stage.take(p);
      p.object.geometry.dispose();
    }
    lightHall(this.stage, this, null);
    this.now = null;
    this.inside = false;
    this.hollowed = new WeakMap();
  }
  // What stands in that house has changed while somebody is in it: a plan of its own (h.plan) is looked at again.
  renew(h) {
    const n = this.now;
    if (!h?.open || (n && n.h.id !== h.id && (this.inside || n.open > 0))) return;
    const { inside } = this;
    this.build(h);
    this.inside = inside && n?.h.id === h.id;
  }
  #mend() {
    for (const [o, { material, geometry, part }] of this.swapped) {
      o.material = material;
      if (o.geometry === part) o.geometry = geometry;
      part.attributes = {}; // they are the house's own, and stay
      part.index = null;
      part.dispose();
    }
    this.swapped.clear();
  }
  // Whatever of a house is drawn round here is drawn with a hole in it as long as the door stands open or somebody is inside.
  #open() {
    const n = this.now,
      { homes } = n.h,
      { cut } = this.of(homes),
      c = new THREE.Vector3();
    for (const [o, { material, part }] of this.swapped)
      if (o.geometry !== part) {
        // built anew by whoever keeps it
        o.material = material;
        this.swapped.delete(o);
      }
    for (const { object: o, at } of this.stage.placed) {
      if (o.material !== homes.mat || !o.geometry || this.clear.has(o.geometry)) continue;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const { center, radius } = o.geometry.boundingSphere;
      c.copy(center).applyAxisAngle(o.up, o.rotation.y);
      if (hypot(at.x + c.x - n.door[0], at.z + c.z - n.door[1]) > radius + n.R) continue;
      const part = parted(o.geometry, ...toLocal({ x: at.x, z: at.z, yaw: o.rotation.y }, ...toWorld(n.h.d, ...n.mid)), n.R + 1); // prettier-ignore
      if (!part) {
        this.clear.add(o.geometry);
        continue;
      }
      this.swapped.set(o, { material: o.material, geometry: o.geometry, part });
      o.material = [o.material, cut];
      o.geometry = part;
    }
  }
  #aim() {
    const n = this.now;
    if (!n) return;
    const { eye } = this.stage,
      { d, room, hollow } = n.h,
      U = this.U,
      // from the inside of the wall to a little before it, where the painted door and its frame are
      a = 0,
      b = n.thick + (n.h.proud ?? 0.34),
      [x, z] = toWorld(d, room.door.x + (sin(n.out) * (a + b)) / 2, room.door.z + (cos(n.out) * (a + b)) / 2);
    U.uCutA.value.set(x - eye.x, d.y + n.high / 2 + 0.02 - eye.y, z - eye.z, d.yaw + n.out);
    U.uCutB.value.set(n.open > 0.01 ? n.wide / 2 : 0, n.high / 2 - 0.02, (b - a) / 2, 0);
    const [mx, mz] = toWorld(d, ...n.mid),
      top = room.top ?? room.high;
    U.uCutC.value.set(mx - eye.x, d.y + room.high + 0.02 - eye.y, mz - eye.z, d.yaw);
    U.uCutD.value.set(
      hollow?.length ? -1 : hollow ? n.half[0] + 0.03 : 0,
      n.half[1] + 0.03,
      room.high + 0.3,
      top - room.high,
    );
    if (hollow?.length)
      for (let i = 0; i < BOXES; i++) {
        const [x0, z0, x1, z1, high] = hollow[i] ?? [0, 0, 0, 0, 0];
        U.uCutE.value[i].set(x0 - n.mid[0], z0 - n.mid[1], x1 - n.mid[0], z1 - n.mid[1]);
        U.uCutF.value[i] = high - room.high;
      }
  }
  within(x, z, by = 0) {
    const n = this.now;
    if (!n) return false;
    return holds(by ? inset(n.h.room.pts, -by) : n.h.room.pts, ...toLocal(n.h.d, x, z));
  }
  turn(to, o = this.now) {
    if (!o || o.to === to) return;
    o.to = to;
    this.sound?.thud?.(0.25);
    if (o !== this.now) to && this.#seen();
    else if (to) this.onOpen?.(o);
  }
  // A shoulder against a door that somebody holds shut: it gives by a hand's breadth and falls to again, or flies open.
  #pushes(h) {
    if (this.now?.h.id !== h.id) this.build(h);
    const n = this.now,
      gives = this.held?.(h.id)?.push() ?? true;
    this.sound?.thud?.(1);
    n.to = 1;
    n.bursts = gives;
    n.open = gives ? 0.2 : 0.045;
    if (!gives) n.to = 0;
    else this.onOpen?.(n);
    return gives ? '' : null;
  }
  // The button for whoever stands at a door: [{ d, label, act }]. The room is only built when somebody opens. In a narrow lane two doors are in reach:
  // then it is the one they look at.
  hands(st, reach = 1.9) {
    const n = this.now,
      l = [],
      // through a thick wall it is further to the leaf
      deep = h => reach + max(0, (h.thick ?? 0.3) - 0.45),
      look = (x, z, far) => far - (0.7 * ((st.x - x) * sin(st.yaw) + (st.z - z) * cos(st.yaw))) / (far || 1);
    if (n && !n.h.open) {
      const [x, z] = n.door,
        far = hypot(x - st.x, z - st.z);
      if (far < deep(n.h) && abs(n.h.d.y - st.y) < 1.5)
        l.push({ d: far, by: look(x, z, far), ...(!n.to && this.held?.(n.h.id) ? { label: 'Push the door in', act: () => this.#pushes(n.h) } : { label: n.to ? 'Shut the door' : 'Open the door', act: () => this.turn(n.to ? 0 : 1) }) }); // prettier-ignore
    }
    if (n && this.inside)
      for (const o of n.inner) {
        const [x, z] = toWorld(n.h.d, o.x, o.z),
          far = hypot(x - st.x, z - st.z);
        if (o.leaf && far < reach) l.push({ d: far, by: look(x, z, far), label: o.to ? 'Shut the door' : 'Open the door', act: () => ((o.by = 0), this.turn(o.to ? 0 : 1, o)) }); // prettier-ignore
      }
    if (!this.inside)
      for (const { h, far } of this.at)
        if (!h.open && far <= deep(h) && h.id !== n?.h.id)
          l.push({ d: far, by: look(...toWorld(h.d, h.room.door.x, h.room.door.z), far), ...(this.held?.(h.id) ? { label: 'Push the door in', act: () => this.#pushes(h) } : { label: 'Open the door', act: () => (this.build(h), this.turn(1)) }) }); // prettier-ignore
    return l
      .sort((a, b) => a.by - b.by)
      .slice(0, 1)
      .map(({ d, label, act }) => ({ d, label, act }));
  }
  update(dt, st, { day = 1 } = {}) {
    this.feet = st.y;
    let n = this.now;
    if ((this.wait -= dt) < 0) {
      this.wait = 0.35;
      this.inside = !!n && this.within(st.x, st.z);
      const far = n ? hypot(n.door[0] - st.x, n.door[1] - st.z) : 1e9;
      this.at = this.inside ? [] : this.doors(st);
      const open = this.at.find(o => o.h.open),
        same = n && this.at.find(o => o.h.id === n.h.id);
      if (n && far > FAR && !this.inside) this.drop();
      else if (n && n.open === 0 && !this.inside && same && same.h.sig !== n.h.sig) this.drop(); // somebody has moved out, or the year has turned
      if (open && !this.inside && (!this.now || (this.now.open === 0 && this.now.h.id !== open.h.id)))
        this.build(open.h);
      if (this.at.length) this.#warm();
      n = this.now;
      if (n && this.inside && n.parts.length > 1) {
        const [x, z] = toLocal(n.h.d, st.x, st.z),
          i = n.parts.findIndex(o => holds(o.plan.room.pts, x, z));
        if (i >= 0 && i !== n.part) {
          n.part = i;
          n.shine = null;
          this.#seen();
        }
      }
      if (n && !n.h.open && (n.open > 0 || this.inside)) this.#open();
    }
    if (!n) return;
    if (n.open !== n.to) {
      n.open +=
        Math.sign(n.to - n.open) *
        min(abs(n.to - n.open), dt * (n.bursts && n.to ? 6 : n.to || n.open > 0.05 ? 1.8 : 0.25));
      const k = n.open * (2 - n.open);
      n.leaf.rotation.y = n.yaw0 + n.swing * SWING * k;
      this.#solid();
      if (n.open === 0) {
        this.sound?.thud?.(0.5);
        if (!this.inside) this.#mend();
      } else this.#open();
    }
    for (const o of n.inner) {
      if (o.by > 0 && (o.by -= dt) <= 0) {
        o.by = 0;
        this.turn(0, o);
      }
      if (o.open === o.to) continue;
      o.open += Math.sign(o.to - o.open) * min(abs(o.to - o.open), dt * 1.8);
      o.leaf.rotation.y = o.yaw0 + o.swing * SWING * o.open * (2 - o.open);
      if (o.open === 0) this.sound?.thud?.(0.4);
      if (o.open === 0) this.#seen();
      else this.#solid();
    }
    const lit = this.inside || n.open > 0 || !!n.h.open;
    lightHall(this.stage, this, lit ? this.#light(n, day) : null);
  }
  #light(n, day) {
    const { room, d } = n.h,
      here = n.parts[n.part].plan.room,
      wins = here.windows ?? [],
      win = wins[0],
      by = (n.h.open ? 0.7 : n.part ? 0 : n.open) * 2.2 + 0.9 * min(3, wins.length),
      m = (n.part ? !win : n.open > 0.3 || !win) ? here.door : win;
    if (!n.shine) {
      // of a house of several blocks: the one they are in, for between two of them it is open sky
      const X = here.pts.reduce((v, p) => v + p[0], 0) / here.pts.length,
        Z = here.pts.reduce((v, p) => v + p[1], 0) / here.pts.length,
        [x0, z0, x1, z1, high] = (n.part && n.h.hollow?.length && n.h.hollow.find(b => X > b[0] && X < b[2] && Z > b[1] && Z < b[3])) || n.h.hollow?.[0] || [n.mid[0] - n.half[0], n.mid[1] - n.half[1], n.mid[0] + n.half[0], n.mid[1] + n.half[1], room.high]; // prettier-ignore
      n.shine = { hall: { c: [(x0 + x1) / 2, high / 2, (z0 + z1) / 2], h: [((x1 - x0) / 2) * 0.98, high / 2 + 0.1, ((z1 - z0) / 2) * 0.98], dark: 1, mouth: [0, 1.4, 0] }, lamps: this.#lamps(n) }; // prettier-ignore
    }
    n.shine.hall.mouth[0] = m.x;
    n.shine.hall.mouth[2] = m.z;
    // Eyes made for the dark outside would see nothing but glare here: by night candles and the fire count for as much less as the picture is brighter.
    const lamp = min(1, 1.3 / (this.stage.exposure || 1));
    // By day it is the other way about: whoever has just got used to the room sees it as bright as it is, and no brighter for a third window.
    const glare = min(1, 0.62 / (this.stage.exposure || 1));
    return { d, plan: n.shine, lamps: [lamp, lamp, lamp, lamp], day: min(2.1, max(0.3, by)) * glare * day };
  }
  // The four lights that count: those of the room they are in, then those seen through a door that stands open. A wall keeps out all the others.
  #lamps(n) {
    const l = [...n.parts[n.part].plan.lamps];
    for (const o of n.inner)
      if (o.a === n.part || o.b === n.part)
        if (o.open > 0 || o.to) l.push(...n.parts[o.a === n.part ? o.b : o.a].plan.lamps.slice(0, 1));
    return l.slice(0, 4);
  }
  // What stands near, with this house's own solid taken out and its walls and furniture put in.
  hollow(list) {
    const n = this.now;
    if (!n) return list;
    if (n.h.open) return [...list, n.thing];
    // whoever goes in or out ducks; whoever is on the stair above has to have its steps
    const ducks = this.feet < n.h.d.y + 0.6;
    if (ducks !== this.ducks) this.hollowed = new WeakMap();
    this.ducks = ducks;
    const l = list.map(e => {
      if (!e.solids?.length || hypot(e.d.x - n.h.d.x, e.d.z - n.h.d.z) > 90) return e;
      let o = this.hollowed.get(e.solids);
      if (!o) {
        const P = n.probes.map(([x, z, y]) => {
          const [u, t] = toLocal(e.d, x, z);
          return [u, y - (e.d.y ?? 0), t];
        });
        const B = ducks ? n.before.map(([x, z]) => toLocal(e.d, x, z)) : [],
          up = n.h.d.y - (e.d.y ?? 0),
          low = s => s.lo[1] > up + 1.25 && s.lo[1] < up + HEAD && s.hi[1] - s.lo[1] < 0.5 && B.some(([x, z]) => s.planes.every(q => abs(q[1]) > 0.7 || q[0] * x + q[2] * z < q[3] + 0.45)); // prettier-ignore
        const keep = e.solids.filter(s => !low(s) && !P.some(p => p.every((v, i) => v > s.lo[i] && v < s.hi[i]) && s.planes.every(q => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] < q[3]))); // prettier-ignore
        this.hollowed.set(e.solids, (o = keep.length === e.solids.length ? e.solids : keep));
      }
      return o === e.solids ? e : { ...e, solids: o };
    });
    l.push(n.thing);
    return l;
  }
}
