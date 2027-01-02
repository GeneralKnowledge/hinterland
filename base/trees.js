// Trees: grown from a few numbers, planted by a rule, and drawn in three ways. Close by, every branch and spray; further
// off, a plainer tree with a tenth of the parts; far away, a photograph of the first one, taken from eight sides when the game starts.
import * as THREE from 'base/vendor/three.module.min.js';
import * as G from './glsl-green.js';
import { BROAD, FINE, FROND, IVY, LARCH, NEEDLE, WILLOW } from './plants.js';
import { hash, rng, lerp, smooth } from './random.js';
import { FarWood } from './farwood.js';
import { handed } from './handed.js';
import { spare } from './spare.js';
import { MOST, trunkOf, wedges, bare } from './notch.js';

export const KINDS = [
  {
    name: 'broad',
    high: 19,
    trunk: 0.55,
    bare: 0.24,
    limbs: 9,
    out: [0.55, 1.15],
    reach: 0.46,
    turns: 3,
    layer: BROAD,
    spray: 3.5,
    sprays: 5,
    droop: 0.02,
    tint: [0x14240d, 0x5c7a30],
  },
  {
    name: 'tall',
    high: 27,
    trunk: 0.42,
    bare: 0.4,
    limbs: 13,
    out: [0.5, 1.0],
    reach: 0.19,
    turns: 2,
    layer: FINE,
    spray: 3.0,
    sprays: 4,
    droop: 0,
    tint: [0x1c2e10, 0x7f8f40],
  },
  {
    name: 'fir',
    high: 29,
    trunk: 0.46,
    bare: 0.1,
    limbs: 46,
    out: [1.45, 1.75],
    reach: 0.23,
    turns: 1,
    layer: NEEDLE,
    spray: 3.4,
    sprays: 2,
    droop: 0.12,
    cone: true,
    tint: [0x0c1a10, 0x34502a],
  },
  {
    name: 'willow',
    high: 11,
    trunk: 0.38,
    bare: 0.22,
    limbs: 9,
    out: [0.7, 1.2],
    reach: 0.52,
    turns: 3,
    layer: WILLOW,
    spray: 3.3,
    sprays: 4,
    droop: 0.1,
    hang: true,
    tint: [0x25361a, 0x8a9850],
  },
];
// Two that people have made. A kind with `cut` is a trunk cut off at a height, with `rods` straight poles, `long`, out of the cut.
export const POLLARD = {
  name: 'pollard',
  high: 8.4,
  trunk: 0.5,
  cut: { at: 2.7, rods: 17, long: 5, lean: 0.8, thick: 0.075 },
  limbs: 0,
  layer: FINE,
  spray: 2.1,
  sprays: 5,
  droop: 0,
  tint: [0x22360f, 0x8d9f48],
};
export const COPPICE = {
  name: 'coppice',
  high: 6.6,
  trunk: 0.5,
  cut: { at: 0.28, rods: 15, long: 6, lean: 0.5, thick: 0.055 },
  limbs: 0,
  layer: BROAD,
  spray: 1.7,
  sprays: 5,
  droop: 0,
  tint: [0x1f3510, 0x7d9a3c],
};
// A date palm: one bare trunk and a head of `fronds`, each `long`, the youngest upright and the oldest hanging down dead.
export const PALM = {
  name: 'palm',
  high: 11,
  trunk: 0.24,
  fronds: 40,
  long: 3.7,
  wide: 1.5,
  limbs: 0,
  layer: FROND,
  tint: [0x1c2a14, 0x7d8a48],
  bark: [1.5, 1.25, 1.0],
};
// Four that stand high up in the mountains: larch, bare in winter, and stone pine as the last trees; above them mountain pine, all boughs
// and no trunk, and green alder, whose stems lie down under the snow and get up again.
export const HIGH = [
  {
    name: 'larch',
    high: 23,
    trunk: 0.42,
    bare: 0.16,
    limbs: 44,
    out: [1.3, 1.7],
    reach: 0.21,
    turns: 1,
    layer: LARCH,
    spray: 3.0,
    sprays: 2,
    droop: 0.07,
    cone: true,
    tint: [0x2c4417, 0x93a84a],
  },
  {
    name: 'stone pine',
    high: 15,
    trunk: 0.5,
    bare: 0.14,
    limbs: 26,
    out: [0.6, 1.25],
    reach: 0.21,
    turns: 2,
    layer: NEEDLE,
    spray: 2.3,
    sprays: 4,
    droop: 0,
    tint: [0x12221a, 0x4a6a48],
  },
  {
    name: 'mountain pine',
    high: 2.3,
    trunk: 0.13,
    cut: { at: 0.1, rods: 17, long: 2.5, lean: 1.25, thick: 0.05 },
    limbs: 0,
    layer: NEEDLE,
    spray: 1.15,
    sprays: 6,
    droop: 0,
    tint: [0x12240f, 0x4d6e30],
  },
  {
    name: 'green alder',
    high: 3.6,
    trunk: 0.15,
    cut: { at: 0.1, rods: 15, long: 3.7, lean: 0.95, thick: 0.045 },
    limbs: 0,
    layer: BROAD,
    spray: 1.25,
    sprays: 6,
    droop: 0,
    tint: [0x1d3a12, 0x6f9638],
  },
];
// An umbrella thorn: short bare trunk, limbs that lean far out, and all its leaf in one flat roof at the height where nothing can reach it.
// `roof`: how thick that is, in metres; the sprays of a kind that has one all end up there.
export const ACACIA = {
  name: 'acacia',
  high: 5.4,
  trunk: 0.23,
  bare: 0.42,
  limbs: 9,
  out: [0.85, 1.2],
  reach: 0.66,
  turns: 3,
  layer: FINE,
  spray: 1.7,
  sprays: 5,
  droop: 0,
  roof: 0.8,
  tint: [0x2c3a18, 0x8d9650],
  bark: [1.15, 0.95, 0.8],
};
// The rest of what niche.js knows, each as it looks where it does well.
const [BROADLEAF, , FIR] = KINDS;
export const OAK = {
  ...BROADLEAF,
  name: 'oak',
  roots: 7,
  high: 21,
  trunk: 0.66,
  bare: 0.27,
  limbs: 10,
  reach: 0.48,
  tint: [0x15260c, 0x5f7c2e],
  bark: [0.62, 0.62, 0.62],
};
export const BEECH = {
  ...KINDS[1],
  name: 'beech',
  roots: 8,
  high: 31,
  trunk: 0.5,
  bare: 0.46,
  limbs: 14,
  reach: 0.22,
  tint: [0x1d3410, 0x86983e],
  bark: [0.86, 0.95, 0.98],
};
export const SPRUCE = { ...FIR, roots: 5, high: 32, bare: 0.2, bark: [0.66, 0.56, 0.5] };
export const BIRCH = {
  ...BEECH,
  name: 'birch',
  roots: 4,
  high: 17,
  trunk: 0.19,
  bare: 0.34,
  limbs: 13,
  reach: 0.19,
  spray: 2.2,
  sprays: 4,
  droop: 0.05,
  tint: [0x2a3f14, 0x9aa94a],
  bark: [3.2, 3.6, 3.7],
};
// Scots pine: a tall bare trunk, foxy red, and a flat broken crown on top of it.
export const PINE = {
  name: 'pine',
  roots: 5,
  high: 24,
  trunk: 0.36,
  bare: 0.56,
  limbs: 13,
  out: [0.8, 1.35],
  reach: 0.21,
  turns: 2,
  layer: NEEDLE,
  spray: 2.3,
  sprays: 4,
  droop: 0,
  tint: [0x16281a, 0x587a4a],
  bark: [1.4, 0.93, 0.66],
};
// Alder: a narrow dark tree with its feet in the water, often from an old stool, and still green when the others turn.
export const ALDER = {
  name: 'alder',
  roots: 5,
  high: 16,
  trunk: 0.27,
  bare: 0.2,
  limbs: 15,
  out: [0.7, 1.25],
  reach: 0.2,
  turns: 2,
  layer: BROAD,
  spray: 2.1,
  sprays: 4,
  droop: 0,
  tint: [0x12240c, 0x4a6c26],
  bark: [0.5, 0.5, 0.48],
};
// Holm oak: low and round, grey-green, and never bare. The picture of ivy is small, dark and stays all year, as its leaves do.
export const HOLM = {
  name: 'holm oak',
  roots: 5,
  high: 8.5,
  trunk: 0.42,
  bare: 0.24,
  limbs: 11,
  out: [0.6, 1.3],
  reach: 0.52,
  turns: 3,
  layer: IVY,
  spray: 1.9,
  sprays: 5,
  droop: 0.02,
  tint: [0x1c2716, 0x74804e],
  bark: [0.7, 0.66, 0.6],
};
// Tamarisk: many thin stems out of one foot and leaves like feathers, where there is water under the sand.
export const TAMARISK = {
  name: 'tamarisk',
  high: 4.6,
  trunk: 0.16,
  cut: { at: 0.12, rods: 13, long: 4.6, lean: 1.0, thick: 0.05 },
  limbs: 0,
  layer: WILLOW,
  spray: 1.25,
  sprays: 8,
  droop: 0.03,
  tint: [0x333f2a, 0x8a9670],
  bark: [1.2, 0.85, 0.7],
};
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0);
// The bones of a tree: pieces of wood [from, to, thick, thin, order, sway] and sprays of leaves [middle, size, heading].
export function grow(k, seed = 0.3) {
  const R = rng(seed),
    wood = [],
    leaves = [],
    H = k.high,
    top = V(0, 0, 0);
  const limb = (p, d, len, r, order, sw) => {
    const n = order ? 3 : 7;
    let a = p.clone(),
      dir = d.clone();
    const pts = [a.clone()];
    for (let i = 0; i < n; i++) {
      dir
        .add(
          V(R() - 0.5, (R() - 0.5) * 0.5 + (order ? 0.1 - k.droop * 3 : 0.35), R() - 0.5).multiplyScalar(
            order ? 0.34 : 0.13,
          ),
        )
        .normalize();
      const b = a.clone().addScaledVector(dir, len / n),
        t0 = i / n,
        t1 = (i + 1) / n,
        // a tree that has been cut again and again ends in a swollen fist
        f = t => (k.fronds ? r * (1 - 0.3 * t) : k.cut && !order ? r * (1 - 0.14 * t + 0.42 * smooth(0.6, 1, t)) : r * (1 - 0.82 * t)); // prettier-ignore
      wood.push([
        a.clone(),
        b.clone(),
        f(t0) * (order || i ? 1 : 1.5),
        f(t1),
        order,
        sw + t0 * 0.12 * (order + 1),
        sw + t1 * 0.12 * (order + 1),
      ]);
      a = b;
      pts.push(a.clone());
    }
    const own = wood.slice(-n),
      way = own.map(w => w[1].clone().sub(w[0]).normalize());
    own.forEach((w, i) =>
      w.push(
        way[i]
          .clone()
          .add(way[Math.max(0, i - 1)])
          .normalize(),
        way[i]
          .clone()
          .add(way[Math.min(n - 1, i + 1)])
          .normalize(),
      ),
    ); // which way it runs at each joint, so that two pieces meet without a crack
    return pts;
  };
  const trunk = limb(
      top,
      V(0.06 * (R() - 0.5), 1, 0.06 * (R() - 0.5)),
      k.cut ? k.cut.at : H * 0.9,
      k.trunk,
      0,
      0,
    ),
    at = t => {
      const x = Math.min(6.999, t * 7),
        i = Math.floor(x);
      return trunk[i].clone().lerp(trunk[i + 1], x - i);
    };
  if (k.fronds) {
    const blades = [];
    for (let i = 0; i < k.fronds; i++) {
      const a = i * 2.39996 + 0.3 * R(),
        u = (i + 0.5) / k.fronds, // how old it is
        len = k.long * (0.82 + 0.3 * R()) * (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, 0.25 + u))),
        p = trunk[7].clone().add(V(0, 0.15 - 0.3 * u, 0)),
        pts = [p.clone()];
      let el = lerp(1.35, -0.75, u ** 1.15) + 0.2 * (R() - 0.5);
      for (let j = 0; j < 6; j++) {
        p.add(
          V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)).multiplyScalar(len / 6),
        );
        pts.push(p.clone());
        el = Math.max(-1.45, el - (0.13 + 0.05 * j) * (0.8 + 0.4 * R()));
      }
      blades.push({ pts, a, old: u > 0.86 ? 1 : 0.5 * u });
      leaves.push([pts[3], k.long, a, u]);
    }
    return { k, wood, leaves, blades };
  }
  if (k.cut) {
    // straight poles out of the place where it was last cut, all of one age
    const { rods, long, lean, thick } = k.cut;
    for (let i = 0; i < rods; i++) {
      const a = i * 2.39996 + R() * 0.5,
        el = lean * Math.sqrt((i + 0.4) / rods) * (0.8 + 0.4 * R()),
        o = k.trunk * 0.95 * Math.sqrt((i + 0.4) / rods),
        len = long * (0.78 + 0.34 * R()),
        p = trunk[7].clone().add(V(Math.cos(a) * o, -0.12, Math.sin(a) * o)),
        L = limb(
          p,
          V(Math.cos(a) * Math.sin(el), Math.cos(el), Math.sin(a) * Math.sin(el)),
          len,
          thick,
          1,
          0.05,
        );
      for (let q = 0; q < k.sprays; q++) {
        const t = lerp(0.3, 1, (q + 0.6) / k.sprays) * 3,
          j = Math.min(2, Math.floor(t));
        leaves.push([
          L[j]
            .clone()
            .lerp(L[j + 1], t - j)
            .add(V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(k.spray * 0.5)),
          k.spray * (0.7 + 0.45 * R()),
          R() * 6.28,
          R(),
        ]);
      }
    }
    return { k, wood, leaves };
  }
  for (let i = 0; i < k.limbs; i++) {
    const t = lerp(k.bare, 0.97, (i + 0.4) / k.limbs),
      a = i * 2.39996 + R() * 0.5,
      el = lerp(k.out[1], k.out[0], t),
      d = V(Math.cos(a) * Math.sin(el), Math.cos(el), Math.sin(a) * Math.sin(el)),
      shape = k.cone
        ? 1.05 - t
        : Math.sin(Math.PI * Math.min(1, 0.3 + (0.72 * (t - k.bare)) / (1 - k.bare))) ** 0.7,
      len = H * k.reach * (0.8 + 0.4 * R()) * Math.max(0.12, shape),
      p = at(t),
      r = k.trunk * (1 - 0.8 * t) * 0.45;
    const L = limb(p, d, len, r, 1, 0.12 * t);
    if (k.cone) {
      // One long bough, and on the longer limbs one to either side of it: [way from the trunk to the tip, half as wide].
      const end = L[3].clone().add(V(0, -len * k.droop * 1.6, 0)),
        way = t => L[0].clone().lerp(L[2], 2 * t * (1 - t)).lerp(end, t * t), // prettier-ignore
        main = [0.1, 0.4, 0.72, 1.06].map(way),
        wide = Math.min(k.spray, len * 0.62 + 0.5);
      leaves.push([way(0.6), wide, a, 0.4 * R(), main]);
      if (len > 2.2)
        for (const s of [-1, 1]) {
          const from = way(0.26 + 0.16 * R()),
            b = a + s * (0.62 + 0.25 * R()),
            l = len * (0.46 + 0.16 * R()),
            to = u => from.clone().add(V(Math.cos(b) * l * u, (d.y - 0.1) * l * u - l * (0.1 + k.droop) * u * u, Math.sin(b) * l * u)); // prettier-ignore
          leaves.push([to(0.5), wide * 0.72, b, 0.5 * R(), [to(0.05), to(0.5), to(1)]]);
        }
      continue;
    }
    const subs = k.turns > 2 ? 3 : 2;
    for (let q = 0; q < subs; q++) {
      const s = L[1 + (q % 3)],
        b = a + (q % 2 ? 1 : -1) * (0.6 + 0.6 * R()),
        e2 = 0.6 + 0.7 * R(),
        M = limb(
          s,
          V(Math.cos(b) * Math.sin(e2), Math.cos(e2), Math.sin(b) * Math.sin(e2)),
          len * 0.48,
          r * 0.45,
          2,
          0.2,
        );
      for (let j = 0; j < Math.ceil(k.sprays * 0.6); j++)
        leaves.push([
          M[1 + (j % 3)].clone().add(V(R() - 0.5, R() - 0.4, R() - 0.5).multiplyScalar(k.spray * 0.55)),
          k.spray * (0.75 + 0.4 * R()),
          R() * 6.28,
          R(),
        ]);
    }
    for (let j = 0; j < k.sprays; j++)
      leaves.push([
        L[2 + (j % 2)].clone().add(V(R() - 0.5, R() - 0.35, R() - 0.5).multiplyScalar(k.spray * 0.7)),
        k.spray * (0.8 + 0.4 * R()),
        R() * 6.28,
        R(),
      ]);
  }
  if (!k.cone)
    for (let j = 0; j < 5; j++)
      leaves.push([
        trunk[7].clone().add(V(R() - 0.5, R() * 0.5 - 0.5, R() - 0.5).multiplyScalar(k.spray)),
        k.spray,
        R() * 6.28,
        R(),
      ]);
  if (k.roof) {
    // The further out, the more everything has come up to one height.
    const all = leaves.reduce((r, [c]) => Math.max(r, Math.hypot(c.x, c.z)), 1),
      up = (p, thick) => {
        const u = smooth(0.08, 0.62, Math.hypot(p.x, p.z) / all);
        p.y = lerp(p.y, H * 0.93 - 0.35 * u * u + thick * (Math.min(1, p.y / H) - 0.7), u);
      };
    for (const [c] of leaves) {
      up(c, k.roof);
      c.y = Math.max(c.y, H * 0.8);
    }
    for (const w of wood) if (w[4]) { up(w[0], k.roof); up(w[1], k.roof); } // prettier-ignore
  }
  return { k, wood, leaves };
}
// Bones to a mesh. fine 1: all of it; less: that share of the sprays, each larger, and only the stouter wood.
export function flesh({ k, wood, leaves, blades }, fine = 1, seed = 0.5) {
  const P = [],
    N = [],
    F = [],
    T = [],
    I = [],
    R = rng(seed),
    push = (p, n, f, t) => {
      P.push(p.x, p.y, p.z);
      N.push(n.x, n.y, n.z);
      F.push(...f);
      T.push(...t);
      return P.length / 3 - 1;
    };
  let lo = 1e9,
    hi = 0,
    wide = 0;
  for (const [c] of leaves) {
    lo = Math.min(lo, c.y);
    hi = Math.max(hi, c.y);
    wide = Math.max(wide, Math.hypot(c.x, c.z));
  }
  const mid = V(0, lerp(lo, hi, 0.42), 0),
    half = (hi - lo) / 2 + 1;
  wide += 1;
  for (const [a, b, r0, r1, order, s0, s1, d0, d1] of wood) {
    if (fine < 1 && (order > 1 || (k.cone && order))) continue;
    const sides = fine < 1 ? 4 : order ? (order > 1 ? 3 : 4) : 8,
      row = [];
    for (const [p, r, s, d] of [
      [a, r0, s0, d0],
      [b, r1, s1, d1],
    ])
      for (
        let i = 0,
          x = order ? V(d.z, 0, -d.x) : V(1, 0, 0).addScaledVector(d, -d.x),
          z = (x.lengthSq() < 1e-3 ? x.set(1, 0, 0) : x).normalize() && d.clone().cross(x);
        i <= sides;
        i++
      ) {
        const e = (i / sides) * 6.2832,
          n = x.clone().multiplyScalar(Math.cos(e)).addScaledVector(z, Math.sin(e)),
          flare = order === 0 && p.y < 0.1 ? 1 + 0.35 * Math.max(0, Math.cos(e * 5)) : 1;
        row.push(
          push(
            p
              .clone()
              .addScaledVector(n, r * flare)
              .add(V(0, order === 0 && p.y < 0.1 ? -0.8 : 0, 0)),
            n,
            [i / sides, 0, -1, s],
            [order ? 0.55 : 0.9, 0],
          ),
        );
      }
    for (let i = 0; i < sides; i++)
      I.push(row[i], row[i + sides + 1], row[i + 1], row[i + 1], row[i + sides + 1], row[i + sides + 2]);
  }
  // Roots that run out from the foot along the ground and dive under it. Only for kinds that say how many.
  const own = rng(seed + 0.23); // luck of their own, or the leaves would change with them
  if (k.roots && fine >= 1)
    for (let q = 0; q < k.roots; q++) {
      const a = ((q + 0.25 + 0.5 * own()) / k.roots) * 6.2832,
        len = k.trunk * (3.2 + 3.4 * own()),
        bend = (own() - 0.5) * 1.3,
        thick = k.trunk * (0.2 + 0.1 * own()),
        rows = [0, 0.1, 0.24, 0.42, 0.68, 1].map(u => {
          const e = a + bend * u * u + 0.035 * Math.sin(u * 8 + q * 2),
            d = k.trunk * 0.7 + len * u,
            w = thick * (1.5 * (1 - u) ** 6 + 1 - 0.75 * u),
            y = k.trunk * 0.75 * (1 - u) ** 5 + 0.28 - 0.3 * u * u, // a tree stands 0.28 m deep
            c = V(Math.cos(e), 0, Math.sin(e)),
            side = V(-c.z, 0, c.x);
          return [-1.25, -0.72, 0, 0.72, 1.25].map(s =>
            push(
              c
                .clone()
                .multiplyScalar(d)
                .addScaledVector(side, s * w)
                .setY(y + w * (0.4 - 0.95 * s * s)),
              side
                .clone()
                .multiplyScalar(s * 0.9)
                .add(V(c.x * 0.3, 0.75, c.z * 0.3))
                .normalize(),
              [0.07 * s + q * 0.31, 0, -1, 0],
              [0.6, 0],
            ),
          );
        });
      for (let i = 0; i < rows.length - 1; i++)
        for (let s = 0; s < 4; s++)
          I.push(
            rows[i][s],
            rows[i][s + 1],
            rows[i + 1][s],
            rows[i][s + 1],
            rows[i + 1][s + 1],
            rows[i + 1][s],
          );
    }
  // Fronds: a strip along a curve, folded down a little on either side of its rib.
  if (blades) {
    const step = fine < 1 ? 2 : 1;
    blades.forEach(({ pts, a, old }, i) => {
      if (fine < 1 && i % 3 === 1) return;
      const side = V(-Math.sin(a), 0, Math.cos(a)),
        rows = [];
      for (let j = 0; j < pts.length; j += step) {
        const t = j / (pts.length - 1),
          w = (k.wide / 2) * (fine < 1 ? 1.35 : 1);
        rows.push(
          [-1, 0, 1].map(q =>
            push(
              pts[j]
                .clone()
                .addScaledVector(side, q * w)
                .add(V(0, -0.3 * w * Math.abs(q), 0)),
              V(Math.cos(a) * 0.35 * t, 1, Math.sin(a) * 0.35 * t)
                .addScaledVector(side, q * 0.45)
                .normalize(),
              [q * 0.5 + 0.5, 1 - t, k.layer, 0.15 + 0.7 * t * t],
              [0.45 + 0.55 * t, old],
            ),
          ),
        );
      }
      for (let j = 1; j < rows.length; j++)
        for (const q of [0, 1])
          I.push(
            rows[j - 1][q],
            rows[j][q],
            rows[j - 1][q + 1],
            rows[j - 1][q + 1],
            rows[j][q],
            rows[j][q + 1],
          );
    });
    leaves = [];
  }
  // Boughs of needles: a strip along the limb, folded down on either side of it like a roof, so that it has a body from wherever one looks.
  if (k.cone) {
    const few = fine < 1;
    leaves.forEach(([, size, a, old, way], i) => {
      if (few && (way.length < 4 || i % 2)) return;
      const pts = few ? [way[0], way[2], way[3]] : way,
        side = V(-Math.sin(a), 0, Math.cos(a)),
        w = (size / 2) * (few ? 1.5 : 1),
        rows = pts.map((p, j) => {
          const t = j / (pts.length - 1);
          return [-1, 0, 1].map(q => {
            const at = p.clone().addScaledVector(side, q * w).add(V(0, -Math.abs(q) * w * (0.5 + 0.2 * t), 0)), // prettier-ignore
              o = V((at.x - mid.x) / wide, (at.y - mid.y) / half, (at.z - mid.z) / wide),
              deep = Math.min(
                1,
                Math.hypot(at.x, at.z) / (0.6 + wide * (1.04 - 0.96 * smooth(0, 1, at.y / hi))),
              ); // how far out from the trunk, where a cone is that wide
            return push(
              at,
              V(Math.cos(a) * 0.45, 0.75, Math.sin(a) * 0.45)
                .addScaledVector(side, q * 0.7)
                .addScaledVector(o, 0.3)
                .normalize(),
              [q * 0.5 + 0.5, t, k.layer, 0.14 + 0.4 * deep * t],
              [Math.min(1, 0.2 + 0.55 * deep + 0.25 * t - 0.1 * Math.abs(q)), old],
            );
          });
        });
      for (let j = 1; j < rows.length; j++)
        for (const q of [0, 1])
          I.push(rows[j - 1][q], rows[j][q], rows[j - 1][q + 1], rows[j - 1][q + 1], rows[j][q], rows[j][q + 1]); // prettier-ignore
    });
    leaves = [];
  }
  const every = Math.round(1 / fine),
    big = fine < 1 ? Math.sqrt(every) * 0.74 : 1;
  leaves.forEach(([c, size, a, old], i) => {
    if (i % every) return;
    const s = (size * big) / 2,
      X = V(1, 0, 0),
      Y = V(0, 1, 0);
    if (k.hang) {
      X.set(Math.cos(a), 0, Math.sin(a));
    } else {
      const e = new THREE.Euler((R() - 0.5) * 2.2, a, (R() - 0.5) * 2.2);
      X.applyEuler(e);
      Y.applyEuler(e);
    }
    const q = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([u, v]) => {
      const p = c
          .clone()
          .addScaledVector(X, u * s)
          .addScaledVector(Y, v * s * (k.hang ? 1.25 : 1)),
        o = V((p.x - mid.x) / wide, (p.y - mid.y) / half, (p.z - mid.z) / wide),
        deep = Math.min(1, o.length()),
        n = o
          .normalize()
          .multiplyScalar(0.85)
          .add(V(0, 0.25, 0))
          .normalize();
      return push(
        p,
        n,
        [u * 0.5 + 0.5, k.hang ? 0.5 - v * 0.5 : v * 0.5 + 0.5, k.layer, 0.18 + 0.5 * deep * deep],
        [Math.min(1, 0.18 + 0.82 * deep ** 1.7 * (0.62 + (0.38 * (p.y - lo)) / (hi - lo + 1))), old],
      );
    });
    if (fine < 1 || k.hang) return void I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    // Close by it is no flat plate but hollow like a hand, its middle further out than its rim.
    const out = c.clone().sub(mid),
      e = X.clone().cross(Y),
      m = c.clone().addScaledVector(e, (e.dot(out) < 0 ? -1 : 1) * s * 0.42),
      at = k => [k * 3, k * 3 + 1, k * 3 + 2],
      N4 = q.map(i => V(...at(i).map(j => N[j]))),
      c4 = push(
        m,
        N4[0].add(N4[1]).add(N4[2]).add(N4[3]).normalize(),
        [0.5, 0.5, k.layer, F[q[0] * 4 + 3]],
        [Math.min(1, Math.max(...q.map(i => T[i * 2])) + 0.05), old],
      );
    for (let i = 0; i < 4; i++) I.push(q[i], q[(i + 1) % 4], c4);
  });
  const f = (d, n) => new THREE.BufferAttribute(new Float32Array(d), n),
    g = new THREE.BufferGeometry();
  g.setAttribute('position', f(P, 3));
  g.setAttribute('normal', f(N, 3));
  g.setAttribute('aLeaf', f(F, 4));
  g.setAttribute('aTone', f(T, 2));
  g.setIndex(I);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

const CELL = 96,
  SLOTS = 164; // a square of forest, and the most trees it holds
export class Grove {
  // plant(x, z): null, or { kind, size, y } for a tree at that place. spacing: metres between places tried.
  // also(x, z, size): trees that stand in that square come what may, each { x, z, y, s: how big, kind }.
  // stands(x, z), if a game lets trees be cut (felling.js): 1 for a whole tree, 0 for none, or how far it has grown back.
  // beyond: whether the wood goes on behind the last of its trees, as far as one can see (farwood.js).
  constructor(stage, { plant, also, stands, spacing = 7.5, far = 1900, kinds = KINDS, beyond = false }) {
    Object.assign(this, {
      stage,
      plant,
      also,
      stands,
      spacing,
      far,
      kinds,
      near: 58,
      mid: 165,
      cells: new Map(),
      queue: [],
      amount: 1,
      dirty: false,
    });
    this.rows = Math.min(2048, Math.ceil(Math.PI * (far / CELL + 1.5) ** 2) + 40);
    this.free = Array.from({ length: this.rows }, (_, i) => this.rows - 1 - i);
    this.data = new Float32Array(SLOTS * 2 * this.rows * 4);
    this.from = { value: new THREE.Vector3() };
    this.tex = new THREE.DataTexture(this.data, SLOTS * 2, this.rows, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this.base = { x: 0, y: 0, z: 0 };
    this.bones = kinds.map((k, i) => grow(k, 0.31 + i * 0.17));
    this.close = this.bones.map(b => flesh(b, 1));
    this.plain = this.bones.map(b => flesh(b, 0.24));
    this.#photograph();
    const inst = (g, n) => {
      const q = new THREE.InstancedBufferGeometry();
      for (const a in g.attributes) q.setAttribute(a, g.attributes[a]);
      q.setIndex(g.index);
      q.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      q.how = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      q.at.setUsage(THREE.DynamicDrawUsage);
      q.how.setUsage(THREE.DynamicDrawUsage);
      q.setAttribute('aAt', q.at);
      q.setAttribute('aHow', q.how);
      q.instanceCount = 0;
      q.most = n;
      return q;
    };
    const make = (gs, n, v, f, to, o) =>
      gs.map((g, i) => {
        const q = inst(g, n),
          m = new THREE.Mesh(
            q,
            stage.mat(
              v,
              f,
              {
                uFrom: this.from,
                uTintA: { value: new THREE.Color(kinds[i].tint[0]) },
                uTintB: { value: new THREE.Color(kinds[i].tint[1]) },
                ...(kinds[i].bark && { uBark: { value: new THREE.Vector3(...kinds[i].bark) } }),
              },
              {
                side: THREE.DoubleSide,
                defines: kinds[i].bark ? { FOREST: 1, BARK: 1 } : { FOREST: 1 },
                ...o,
              },
            ),
          );
        m.frustumCulled = false;
        m.renderOrder = 1;
        to.add(m);
        return q;
      });
    this.A = make(this.close, 160, G.treeV, G.treeF, stage.scene);
    this.B = make(this.plain, 900, G.treeV, G.treeF, stage.scene);
    this.S = make(this.plain, 420, G.treeShadeV, G.treeShadeF, stage.shade);
    this.fars = [0, 1].map(i => this.#distant(stage.scene, {}, i));
    this.shadows = this.#distant(stage.shade, { SHADE: 1 }, 1);
    this.toSun = { value: stage.sky.light };
    this.shadows.mesh.material.uniforms.uToSun = this.toSun;
    if (beyond) this.beyond = new FarWood(this, spacing);
    stage.shadeFor = i => this.#shade(i);
    stage.before.push(full => this.update(full));
    this.box = new THREE.Box3();
  }
  #photograph() {
    const { stage, kinds } = this,
      r = stage.renderer,
      n = 256,
      u = {
        tM: stage.U.tM,
        tL: stage.U.tL,
        uWhat: { value: 0 },
        uTintA: { value: null },
        uTintB: { value: null },
        uBark: { value: new THREE.Vector3(1, 1, 1) },
        tN: stage.U.tN,
        uYear: { value: new THREE.Vector4() },
      },
      mat = new THREE.ShaderMaterial({
        vertexShader: G.photoV,
        fragmentShader: G.photoF,
        uniforms: u,
        side: THREE.DoubleSide,
      }),
      cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200),
      scene = new THREE.Scene(),
      mesh = new THREE.Mesh(this.close[0], mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    this.shape = kinds.map((k, i) => {
      const b = this.close[i].boundingBox,
        w = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z);
      return new THREE.Vector4(w, b.max.y + 1, -0.6, 0);
    });
    this.photos = [0, 1].map(
      () =>
        new THREE.WebGLRenderTarget(n * 8, n * kinds.length, {
          generateMipmaps: true,
          minFilter: THREE.LinearMipmapLinearFilter,
          magFilter: THREE.LinearFilter,
          anisotropy: 4,
        }),
    );
    // One kind from its eight sides, as it looks at this time of year. Whichever is taken last makes the small copies of the picture.
    this.shoot = (i, last) => {
      const was = r.getClearAlpha(),
        col = r.getClearColor(new THREE.Color()),
        k = kinds[i],
        q = this.shape[i];
      if (stage.U.uYear) u.uYear.value.copy(stage.U.uYear.value);
      mesh.geometry = this.close[i];
      u.uTintA.value = new THREE.Color(k.tint[0]);
      u.uBark.value.set(...(k.bark ?? [1, 1, 1]));
      u.uTintB.value = new THREE.Color(k.tint[1]);
      r.setClearColor(0, 0);
      this.photos.forEach((rt, what) => {
        u.uWhat.value = what;
        rt.scissorTest = true;
        cam.left = -q.x;
        cam.right = q.x;
        cam.bottom = q.z;
        cam.top = q.z + q.y;
        cam.updateProjectionMatrix();
        for (let v = 0; v < 8; v++) {
          const a = (v / 8) * 6.283185;
          cam.position.set(Math.sin(a) * 100, 0, Math.cos(a) * 100);
          cam.lookAt(0, 0, 0);
          cam.updateMatrixWorld();
          rt.viewport.set(v * n, i * n, n, n);
          rt.scissor.copy(rt.viewport);
          rt.texture.generateMipmaps = last && v === 7;
          r.setRenderTarget(rt);
          r.clear();
          mat.uniformsNeedUpdate = true;
          r.render(scene, cam);
        }
        rt.viewport.set(0, 0, n * 8, n * kinds.length);
        rt.scissorTest = false;
      });
      r.setRenderTarget(null);
      r.setClearColor(col, was);
    };
    for (const rt of this.photos) r.initRenderTarget?.(rt);
    kinds.forEach((k, i) => this.shoot(i, i === kinds.length - 1));
    this.shot = stage.U.uYear ? stage.U.uYear.value.clone() : null;
    this.album = [];
  }
  // As leaves turn, the photographs of far trees are taken again: one kind in a frame, and only when it has come to show.
  #season(all) {
    const { shot, album, kinds } = this,
      now = this.stage.U.uYear?.value;
    if (!shot) return;
    if (!album.length && Math.max(Math.abs(now.x - shot.x), Math.abs(now.y - shot.y), 0.4 * Math.abs(now.w - shot.w)) > 0.06) {
      shot.copy(now);
      kinds.forEach((k, i) => [NEEDLE, IVY, FROND].includes(k.layer) || album.push(i));
    } // prettier-ignore
    while (album.length) {
      this.shoot(album.pop(), true);
      if (!album.length) this.beyond?.shoot();
      if (!all) return;
    }
  }
  #distant(to, defines, thin) {
    const g = new THREE.InstancedBufferGeometry(),
      n = this.rows,
      rows = new Float32Array(n * 2),
      tex = new THREE.DataTexture(rows, n, 1, THREE.RGFormat, THREE.FloatType);
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = 0;
    const read = `uniform sampler2D tTrees,tRows;uniform int uPer;`,
      v = G.farTreeV
        .replace('attribute vec4 aAt,aHow;', read)
        .replace(
          'void main(){',
          `void main(){int row=gl_InstanceID/uPer,ix=gl_InstanceID-row*uPer;vec2 Rw=texelFetch(tRows,ivec2(row,0),0).rg;vec4 aAt=texelFetch(tTrees,ivec2(ix*2,int(Rw.x)),0);if(aAt.w<=0.){gl_Position=vec4(0.,0.,2.,1.);return;}vec4 aHow=texelFetch(tTrees,ivec2(ix*2+1,int(Rw.x)),0);aAt.w*=${thin ? '1.18' : '1.'};`,
        );
    const u = {
        uFrom: this.from,
        uKinds: { value: this.shape },
        uGone: { value: new THREE.Vector2(this.mid - 6, this.far) },
        tPhoto: { value: this.photos[0].texture },
        tFaces: { value: this.photos[1].texture },
        tTrees: { value: this.tex },
        tRows: { value: tex },
        uPer: { value: SLOTS },
      },
      m = new THREE.Mesh(
        g,
        this.stage.mat(v, G.farTreeF, u, {
          defines: { ...defines, KINDS: this.kinds.length },
          side: THREE.DoubleSide,
        }),
      );
    m.frustumCulled = false;
    m.renderOrder = 1;
    to.add(m);
    return { g, rows, tex, u, mesh: m };
  }
  #cell(i, j) {
    const row = this.free.pop();
    if (row === undefined) return null;
    const o = row * SLOTS * 8,
      list = [],
      n = Math.floor(CELL / this.spacing),
      s = CELL / n,
      { data, base } = this;
    data.fill(0, o, o + SLOTS * 8);
    for (let k = 0; k < n * n && list.length < SLOTS; k++) {
      const q = (k * 61) % (n * n),
        a = q % n,
        b = (q - a) / n,
        u = i * n + a,
        v = j * n + b,
        x = (u + 0.1 + 0.8 * hash(u, v, 501)) * s,
        z = (v + 0.1 + 0.8 * hash(u, v, 502)) * s,
        t = this.plant(x, z, hash(u, v, 503), hash(u, v, 504));
      if (t)
        list.push({
          x,
          z,
          y: t.y,
          s: t.size,
          yaw: hash(u, v, 505) * 6.283,
          tone: hash(u, v, 506),
          kind: t.kind,
        });
    }
    for (const t of this.also?.(i * CELL, j * CELL, CELL) ?? [])
      if (list.length < SLOTS)
        list.push({
          yaw: hash(Math.round(t.x), Math.round(t.z), 505) * 6.283,
          tone: hash(Math.round(t.x), Math.round(t.z), 506),
          ...t,
        });
    if (this.stands)
      for (let k = list.length; k--;) {
        const v = this.stands(list[k].x, list[k].z);
        if (v <= 0) list.splice(k, 1);
        else if (v < 1) list[k].s *= v;
      }
    let lo = 1e9,
      hi = -1e9;
    list.forEach((t, k) => {
      const p = o + k * 8;
      data[p] = t.x - base.x;
      data[p + 1] = t.y - base.y;
      data[p + 2] = t.z - base.z;
      data[p + 3] = t.s;
      data[p + 4] = t.yaw;
      data[p + 5] = t.tone;
      data[p + 6] = t.kind;
      lo = Math.min(lo, t.y);
      hi = Math.max(hi, t.y);
    });
    this.#send(row);
    const c = { i, j, row, list, lo, hi, box: new THREE.Box3() };
    this.cells.set(i * 100000 + j, c);
    return c;
  }
  #send(row) {
    this.tex.addUpdateRange?.(row * SLOTS * 8, SLOTS * 8);
    this.tex.needsUpdate = true;
  }
  // Cells come and go as the eye moves, a few milliseconds at a time. The nearest are planted first.
  #tend(all) {
    if (this.stage.lift > this.far) return;
    const { eye } = this.stage,
      ci = Math.floor(eye.x / CELL),
      cj = Math.floor(eye.z / CELL);
    if (this.ci !== ci || this.cj !== cj) {
      this.ci = ci;
      this.cj = cj;
      const n = Math.ceil(this.far / CELL),
        R = this.far / CELL + 0.8;
      for (const [k, c] of this.cells)
        if (Math.hypot(c.i - ci, c.j - cj) > R + 0.6) {
          this.free.push(c.row);
          this.cells.delete(k);
        }
      if (Math.hypot(eye.x - this.base.x, eye.z - this.base.z) > 6000) {
        this.base = { x: eye.x, y: 0, z: eye.z };
        for (const c of this.cells.values()) this.free.push(c.row);
        this.cells.clear();
      } // keep the numbers small
      this.queue = [];
      for (let a = -n; a <= n; a++)
        for (let b = -n; b <= n; b++) {
          const d = Math.hypot(a, b);
          if (d < R && !this.cells.has((ci + a) * 100000 + cj + b)) this.queue.push([d, ci + a, cj + b]);
        }
      this.queue.sort((p, q) => q[0] - p[0]);
    }
    let did = 0;
    const one = () => {
        const q = this.queue.pop();
        this.#cell(q[1], q[2]);
        did++;
      },
      left = () => this.queue.length;
    // those right in front of somebody can't wait
    spare.takes(() => {
      while (left() && (all || this.queue[left() - 1][0] < 2.2)) one();
    });
    if (left()) spare.work('trees', 1.6, () => (one(), !left()));
    if (did) this.stage.dirty();
  }
  #put(g, t, z, w) {
    const n = g.instanceCount;
    if (n >= g.most) return;
    const a = g.at.array,
      h = g.how.array,
      b = this.base,
      k = n * 4;
    a[k] = t.x - b.x;
    a[k + 1] = t.y - b.y;
    a[k + 2] = t.z - b.z;
    a[k + 3] = t.s;
    h[k] = t.yaw;
    h[k + 1] = t.tone;
    h[k + 2] = z;
    h[k + 3] = w;
    g.instanceCount++;
  }
  update(all) {
    const { stage, base, near, mid, box, kinds } = this,
      { eye, frustum } = stage;
    this.#tend(all);
    this.#season(all);
    this.beyond?.update(this.far, all);
    this.from.value.set(base.x - eye.x, base.y - eye.y, base.z - eye.z);
    for (const g of [...this.A, ...this.B]) g.instanceCount = 0;
    const lists = this.fars.map(() => 0),
      high = stage.lift > 0 ? 1 : 0;
    if (stage.lift > this.far) {
      for (const f of this.fars) f.mesh.visible = false;
      return;
    } // from higher up a forest is only its canopy, which the ground draws
    for (const c of this.cells.values()) {
      if (!c.list.length) continue;
      const x = c.i * CELL - eye.x,
        z = c.j * CELL - eye.z;
      box.min.set(x - 9, c.lo - eye.y - 1, z - 9);
      box.max.set(x + CELL + 9, c.hi - eye.y + 42, z + CELL + 9);
      const seen = frustum.intersectsBox(box);
      if (!seen) continue;
      const up = high * Math.max(0, eye.y - c.hi),
        d0 = Math.hypot(Math.max(x, -x - CELL, 0), Math.max(z, -z - CELL, 0), up),
        d1 = Math.hypot(
          Math.max(Math.abs(x), Math.abs(x + CELL)),
          Math.max(Math.abs(z), Math.abs(z + CELL)),
          high * Math.max(0, eye.y - c.lo),
        );
      if (d0 < mid)
        for (const t of c.list) {
          const dx = t.x - eye.x,
            dz = t.z - eye.z,
            d = Math.hypot(dx, dz, high * (eye.y - t.y));
          if (d > mid) continue;
          const r = this.shape[t.kind].x * t.s,
            h = kinds[t.kind].high * t.s;
          box.min.set(dx - r, t.y - eye.y - 1, dz - r);
          box.max.set(dx + r, t.y - eye.y + h + 2, dz + r);
          if (d > r && !frustum.intersectsBox(box)) continue;
          if (d < near && !t.alone) this.#put(this.A[t.kind], t, 0, near);
          if (d > near - 6) this.#put(this.B[t.kind], t, near - 6, mid);
        }
      if (d1 > mid - 6 && d0 < this.far) {
        const w = d0 > 620 ? 1 : 0,
          f = this.fars[w];
        f.rows[lists[w]++ * 2] = c.row;
      }
    }
    this.fars.forEach((f, i) => {
      const per = i ? Math.round(SLOTS * 0.62 * this.amount) : Math.round(SLOTS * Math.max(0.7, this.amount));
      f.u.uPer.value = per;
      f.u.uGone.value.set(mid - 6, this.far);
      f.g.instanceCount = lists[i] * per;
      f.tex.needsUpdate = true;
      f.mesh.visible = lists[i] > 0;
    });
    for (const g of [...this.A, ...this.B]) for (const a of [g.at, g.how]) handed(a, g.instanceCount);
  }
  // What throws shadows: near by, plain trees; beyond, their photographs turned to the sun.
  #shade(i) {
    const { eye, lift } = this.stage,
      most = lift ? Math.sqrt(Math.max(0, (this.far * 0.85) ** 2 - lift * lift)) : 1e9;
    for (const g of this.S) g.instanceCount = 0;
    const S = this.shadows,
      R = Math.min([78, 560, this.far][i], most);
    let n = 0;
    for (const c of this.cells.values()) {
      const d0 = Math.hypot(
        Math.max(c.i * CELL - eye.x, eye.x - (c.i + 1) * CELL, 0),
        Math.max(c.j * CELL - eye.z, eye.z - (c.j + 1) * CELL, 0),
      );
      if (d0 > R || !c.list.length) continue;
      if (i) S.rows[n++ * 2] = c.row;
      else
        for (const t of c.list)
          if (Math.hypot(t.x - eye.x, t.z - eye.z) < R) this.#put(this.S[t.kind], t, 0, 1e9);
    }
    const per = i > 1 ? Math.round(SLOTS * 0.62) : SLOTS;
    S.u.uPer.value = per;
    S.g.instanceCount = n * per;
    S.tex.needsUpdate = true;
    S.mesh.visible = i > 0;
    for (const g of this.S) for (const a of [g.at, g.how]) handed(a, g.instanceCount);
  }
  // Trunks near a place, as things the walker bumps into.
  around(x, z, r) {
    const L = [];
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
        for (const t of this.cells.get(i * 100000 + j)?.list ?? [])
          if (Math.hypot(t.x - x, t.z - z) < r) L.push((t.thing ??= this.#trunk(t)));
    return L;
  }
  #trunk(t) {
    const r = this.kinds[t.kind].trunk * t.s * 1.05,
      planes = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.2832;
      planes.push([Math.cos(a), 0, Math.sin(a), r]);
    }
    planes.push([0, 1, 0, 9], [0, -1, 0, 1]);
    return {
      tree: true,
      d: { x: t.x, y: t.y, z: t.z, yaw: 0, girth: r },
      solids: [{ planes, lo: [-r, -1, -r], hi: [r, 9, r] }],
    };
  }
  // The trees within r of a place, as they are planted: { x, y, z, s, yaw, kind }.
  about(x, z, r) {
    const L = [];
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
        for (const t of this.cells.get(i * 100000 + j)?.list ?? [])
          if (Math.hypot(t.x - x, t.z - z) < r) L.push(t);
    return L;
  }
  #place(t, v) {
    const c = Math.cos(t.yaw),
      s = Math.sin(t.yaw);
    return { x: t.x + (c * v.x + s * v.z) * t.s, y: t.y + v.y * t.s, z: t.z + (c * v.z - s * v.x) * t.s };
  }
  // The trunk of one of them at a height over its foot: where the middle of it is, and how thick it is there.
  trunk(t, high) {
    const w = this.bones[t.kind].wood,
      y = Math.max(0, high) / t.s;
    let i = 0; // the first seven pieces of wood are the trunk
    while (i < 6 && w[i][1].y < y) i++;
    const [a, b, r0, r1] = w[i],
      k = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y)));
    return { ...this.#place(t, a.clone().lerp(b, k)), r: (r0 + (r1 - r0) * k) * t.s };
  }
  // A place to sit on one of its boughs, between two heights over its foot: { x, y, z, way: facing outwards }, or null.
  bough(t, lo, hi, rand = Math.random) {
    const l = this.bones[t.kind].wood.filter((w, i) => w[4] === 1 && w[2] > 0.035 && w[1].y * t.s > lo && w[1].y * t.s < hi && i % 3 === 1); // prettier-ignore
    if (!l.length) return null;
    const [a, b, r0, r1] = l[Math.floor(rand() * l.length)],
      p = this.#place(t, a.clone().lerp(b, 0.5));
    p.y += ((r0 + r1) / 2) * t.s * 0.9;
    p.way = Math.atan2(t.x - p.x, t.z - p.z);
    return p;
  }
  // Tree tops near a place, for birds. Returns up to n of { x, y, z }.
  // The trees round a place are planted again, because the rule for them has changed there.
  renew(x, z, r) {
    for (const [k, c] of this.cells)
      if (Math.hypot((c.i + 0.5) * CELL - x, (c.j + 0.5) * CELL - z) < r + CELL) {
        this.free.push(c.row);
        this.cells.delete(k);
      }
    this.ci = null;
    this.stage.dirty();
  }
  // The one tree nearest to a place, with its square; and taking it away at once.
  at(x, z, r = 0.1) {
    const c = this.cells.get(Math.floor(x / CELL) * 100000 + Math.floor(z / CELL));
    let best = null,
      d = r;
    for (const t of c?.list ?? []) {
      const e = Math.hypot(t.x - x, t.z - z);
      if (e < d) {
        d = e;
        best = t;
      }
    }
    return best;
  }
  take(t) {
    const c = this.cells.get(Math.floor(t.x / CELL) * 100000 + Math.floor(t.z / CELL)),
      i = c?.list.indexOf(t) ?? -1;
    if (i < 0) return;
    const o = c.row * SLOTS * 8,
      { data, base } = this;
    for (let k = 0; k < SLOTS; k++)
      if (
        data[o + k * 8 + 3] &&
        Math.abs(data[o + k * 8] + base.x - t.x) < 0.02 &&
        Math.abs(data[o + k * 8 + 2] + base.z - t.z) < 0.02
      )
        data[o + k * 8 + 3] = 0;
    c.list.splice(i, 1);
    this.#send(c.row);
    this.stage.dirty();
  }
  // One tree by itself, as a mesh that can be cut into (carve) and laid over. While t.alone is set the forest leaves it out close by.
  single(t) {
    const k = this.kinds[t.kind],
      v4 = () => new THREE.Vector4(0, 0, 1e6, 0),
      m = new THREE.Mesh(
        this.close[t.kind],
        this.stage.mat(
          G.treeV,
          G.treeF,
          {
            uTintA: { value: new THREE.Color(k.tint[0]) },
            uTintB: { value: new THREE.Color(k.tint[1]) },
            uOwn: { value: new THREE.Vector2(t.tone ?? 0.5, t.s) },
            uCut: { value: Array.from({ length: MOST }, v4) },
            uOpen: { value: Array.from({ length: MOST }, () => new THREE.Vector3()) },
            uWood: { value: new THREE.Vector4(0, 0, k.trunk, 0) },
            uFoot: { value: -9 },
            ...(k.bark && { uBark: { value: new THREE.Vector3(...k.bark) } }),
          },
          { side: THREE.DoubleSide, defines: k.bark ? { BARK: 1, CUT: 1 } : { CUT: 1 } },
        ),
      );
    m.scale.setScalar(t.s);
    m.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.yaw);
    m.renderOrder = 1;
    return m;
  }
  // Makes the program for such a tree ready beforehand, or the picture would stand still at the first blow.
  readies(t) {
    const k = this.kinds[t.kind].bark ? 1 : 0;
    if ((this.ready ??= [])[k]) return false;
    this.compiles((this.ready[k] = this.single(t)));
    return true;
  }
  compiles(mesh) {
    const { renderer: r, scene, cam, target } = this.stage,
      was = r.getRenderTarget();
    r.setRenderTarget(target ?? null); // a program is made for where it draws to
    r.compileAsync(mesh, cam, scene).catch(() => {});
    r.setRenderTarget(was);
  }
  // Whether there is a trunk to cut into at y metres over its foot. What has been cut down to the ground before has only its poles.
  stem(t, y) {
    return this.bones[t.kind].wood[6][1].y * t.s > y + 0.35;
  }
  // Cuts a tree that stands by itself: cuts as in notch.js, but each dir is an angle in the world and y in metres; old: 0 fresh, 1 grey.
  carve(m, t, cuts, old = 0) {
    const { bones, close } = this,
      { wood, leaves, k } = bones[t.kind],
      u = m.material.uniforms,
      trunk = ((this.trunks ??= [])[t.kind] ??= trunkOf(close[t.kind].attributes.position)),
      turned = a => [Math.sin(a - t.yaw), Math.cos(a - t.yaw)],
      share = cuts.reduce((v, c) => v + c.share, 0),
      ends = [];
    let w = { mid: [0, 0], list: [] };
    if (cuts.length && this.stem(t, cuts[0].y)) {
      w = wedges(trunk, cuts.map(c => ({ ...c, dir: turned(c.dir), y: c.y / t.s })), t.s); // prettier-ignore
      w.list.forEach((c, i) => {
        u.uCut.value[i].set(c.x, c.z, c.e, c.y);
        u.uOpen.value[i].set(c.up, c.down, c.out);
      });
      u.uWood.value.set(...w.mid, Math.max(...w.list.map(c => c.out)), old);
    } else if (k.cut && cuts.length) {
      // pole after pole, those first that somebody at that side can reach
      const [x, z] = turned(cuts[0].dir),
        { rods } = k.cut,
        per = (wood.length - 7) / rods,
        by = Array.from({ length: rods }, (_, i) => i).sort((a, b) => { const p = wood[7 + a * per][0], q = wood[7 + b * per][0]; return q.x * x + q.z * z - p.x * x - p.z * z; }), // prettier-ignore
        off = new Set(by.slice(0, Math.min(rods, Math.ceil(share * rods)))),
        left = {
          k,
          wood: wood.slice(0, 7),
          leaves: leaves.filter((_, i) => !off.has(Math.floor(i / k.sprays))),
        };
      for (let i = 0; i < rods; i++) {
        const l = wood.slice(7 + i * per, 7 + (i + 1) * per);
        if (!off.has(i)) left.wood.push(...l);
        else {
          const [a, b, r0, r1, ...more] = l[0],
            h = Math.min(0.9, (0.16 + 0.16 * hash(i, 3, 507)) / a.distanceTo(b)),
            p = a.clone().lerp(b, h);
          left.wood.push([a, p, r0, r0 + (r1 - r0) * h, ...more]);
          ends.push({ at: [p.x, p.y, p.z], r: r0 * 1.02 });
        }
      }
      if (m.own) m.geometry.dispose();
      m.own = true;
      m.geometry = flesh(left, 1);
      u.uWood.value.set(0, 0, k.trunk, old);
    }
    const [a, b, , , , s0, s1] = wood[0],
      g = bare(trunk, w, {
        ends,
        sway: y => s0 + (s1 - s0) * Math.max(0, Math.min(1, (y - a.y) / (b.y - a.y))),
      });
    if (m.bare) {
      m.bare.geometry.dispose();
      m.bare.geometry = g;
    } else {
      m.bare = new THREE.Mesh(g, m.material);
      m.bare.renderOrder = 1;
      m.add(m.bare);
    }
  }
  // What was made for that one alone is given back.
  uncarve(m) {
    m.bare?.geometry.dispose();
    if (m.own) m.geometry.dispose();
  }
  // Where a crown ends against the sky: the upper side of every spray that has none above it, the highest first.
  #outside(kind) {
    this.edges ??= [];
    if (this.edges[kind]) return this.edges[kind];
    const { leaves, wood, k } = this.bones[kind],
      up = leaves.map(([m, size]) => ({ x: m.x, y: m.y + size * 0.34, z: m.z, r: size * 0.3 })),
      l = up
        .filter(p => !up.some(q => q !== p && q.y > p.y && Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.r))
        .sort((a, b) => b.y - a.y)
        .filter((p, i) => i < 24 && p.y > k.high * 0.72);
    return (this.edges[kind] = l.length && !k.fronds ? l : [wood[Math.min(6, wood.length - 1)][1]]);
  }
  // Places for n birds in the tops of a few trees near there, several to a tree and the higher ones first, each with room for itself: { x, y, z }.
  tops(x, z, r, n, rand = Math.random) {
    const L = [];
    for (const c of this.cells.values())
      if (Math.abs((c.i + 0.5) * CELL - x) < r + 48 && Math.abs((c.j + 0.5) * CELL - z) < r + 48)
        for (const t of c.list) if (Math.hypot(t.x - x, t.z - z) < r) L.push(t);
    const o = [];
    if (!L.length) return o;
    const high = t => t.y + this.kinds[t.kind].high * t.s,
      few = [];
    // whichever is the tallest of a handful, a tree for every five or six of them
    for (let k = 0; k < Math.ceil(n / 5.5); k++) {
      let best = null;
      for (let i = 0; i < 5; i++) {
        const t = L[Math.floor(rand() * L.length)];
        if (!best || high(t) > high(best)) best = t;
      }
      few.push(best);
    }
    for (let i = 0; i < n; i++) {
      const t = few[i % few.length],
        l = this.#outside(t.kind);
      let p = null;
      for (let k = 0; k < 8; k++) {
        p = this.#place(t, l[Math.floor(rand() ** 1.6 * l.length)]);
        if (!o.some(q => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.55)) break;
      }
      o.push(p);
    }
    return o;
  }
}
