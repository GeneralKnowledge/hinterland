// The cut in a trunk that somebody has begun to fell: where the wood is gone, and the bare wood that shows there. A cut is a wedge from one side, flatter below
// than above, as an axe leaves it. The bark in it is left out by the tree's own shader (CUT in glsl-green.js); here are its numbers and the faces inside it.
// Everything is in the tree's own measure: its foot is 0, and it is as large as its kind, before it is scaled.
import * as THREE from './vendor/three.module.min.js';
export const MOST = 3; // sides a tree can be cut from
const SIDES = 8, // corners of a trunk close by, as flesh() in trees.js makes it
  UP = 0.42, // how high and how low a cut opens, for each metre it is deep
  DOWN = 0.22,
  LIP = 0.035;
// The trunk as its corners: seven pieces, each with a ring of corners below and one above. position: of the tree's own shape.
export function trunkOf(position) {
  const at = i => [position.getX(i), position.getY(i), position.getZ(i)],
    ring = o => Array.from({ length: SIDES }, (_, i) => at(o + i));
  return Array.from({ length: 7 }, (_, i) => [ring(i * 2 * (SIDES + 1)), ring((i * 2 + 1) * (SIDES + 1))]);
}
// Its outline at a height, as [x, z]: each corner, and between two of them where the side is folded, for it is drawn as two triangles.
export function outline(trunk, y) {
  const [lo, hi] = trunk.find(([, b]) => Math.min(...b.map(q => q[1])) >= y) ?? trunk.at(-1),
    on = (a, b) => {
      const k = Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1] || 1)));
      return [a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k];
    };
  return lo.flatMap((a, i) => [on(a, hi[i]), on(lo[(i + 1) % SIDES], hi[i])]);
}
// cuts: [{ dir: which side as seen from the trunk, as [x, z]; share: how much of the way through, 0 to 1; y: how high }]. s: how big the tree is.
// Returns for each { x, z, e: how far from the middle the cut ends, y, up, down: how fast it opens, out: where the bark is }, and the middle.
export function wedges(trunk, cuts, s = 1) {
  const o = cuts.length ? outline(trunk, cuts[0].y) : [[0, 0]],
    mid = [0, 1].map(i => o.reduce((v, p) => v + p[i], 0) / o.length);
  return {
    mid,
    list: cuts.slice(0, MOST).map(({ dir: [x, z], share, y }) => {
      const far = outline(trunk, y).map(p => (p[0] - mid[0]) * x + (p[1] - mid[1]) * z),
        out = Math.max(...far),
        deep = share * (out - Math.min(...far)),
        lip = LIP / s;
      return { x, z, y, out, e: out - deep, up: deep / (UP * deep + lip), down: deep / (DOWN * deep + lip) };
    }),
  };
}
// How deep inside a cut a place is; below 0: not in it. The same rule as gone() in glsl-green.js.
export const inCut = (w, mid, x, y, z) =>
  (x - mid[0]) * w.x + (z - mid[1]) * w.z - w.e - (y > w.y ? (y - w.y) * w.up : (w.y - y) * w.down);
// Where a straight line, e from the middle and square to a side, goes through the outline: how far to the left and to the right, or nothing.
function chord(o, mid, w, e) {
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 0; i < o.length; i++) {
    const [p, q] = [o[i], o[(i + 1) % o.length]].map(([x, z]) => [
      (x - mid[0]) * w.x + (z - mid[1]) * w.z - e,
      (z - mid[1]) * w.x - (x - mid[0]) * w.z,
    ]);
    if (p[0] * q[0] > 0 || p[0] === q[0]) continue;
    const v = p[1] + ((q[1] - p[1]) * p[0]) / (p[0] - q[0]);
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return hi > lo ? [lo, hi] : null;
}
// The bare wood in the cuts, in the same attributes as a tree, so that the tree's own shader can draw it: aLeaf.z is -2 for wood.
// Where on a face a point lies is in aLeaf.x and aTone.y: metres along it, and metres out from the end of the cut; the strokes of the axe are drawn by that.
// sway(y): how much the trunk moves in the wind at that height. ends: cut poles, [{ at: [x, y, z], r }]
export function bare(trunk, { mid, list }, { sway = () => 0, ends = [] } = {}) {
  const P = [],
    N = [],
    F = [],
    T = [],
    I = [],
    push = (x, y, z, n, ao, u = 0, v = 0) => {
      P.push(x, y, z);
      N.push(...n);
      F.push(u, y, -2, sway(y));
      T.push(ao, v);
      return P.length / 3 - 1;
    };
  for (const w of list)
    for (const way of [1, -1]) {
      const k = way > 0 ? w.up : w.down,
        at = h => w.e + h * k, // how far from the middle the face is, h over or under the end of the cut
        to = (h, i) => { const [x, z] = outline(trunk, w.y + way * h)[i]; return (x - mid[0]) * w.x + (z - mid[1]) * w.z - at(h); }, // prettier-ignore
        high = ((w.out - w.e) / k) * 1.6,
        l = Math.hypot(1, k),
        n = [w.x / l, (-way * k) / l, w.z / l],
        rows = [0];
      // a row wherever the face passes a corner of the trunk, so that wood and bark meet without a gap; the last is where it comes out
      for (let i = 0; i < 2 * SIDES; i++) {
        if (to(0, i) <= 0) continue;
        let a = 0,
          b = high;
        for (let j = 0; j < 24; j++) {
          const m = (a + b) / 2;
          if (to(m, i) > 0) a = m;
          else b = m;
        }
        rows.push(a);
      }
      // and where one of the seven pieces of the trunk ends
      for (const [, r] of trunk) {
        const h = way * (r.reduce((v, p) => v + p[1], 0) / SIDES - w.y);
        if (h > 0 && h < Math.max(...rows)) rows.push(h);
      }
      rows.sort((a, b) => a - b);
      let last = null;
      rows.forEach((h, i) => {
        const y = w.y + way * h,
          e = at(h),
          c = chord(outline(trunk, y), mid, w, e) ?? (i ? chord(outline(trunk, y), mid, w, e - 1e-4) : null);
        if (!c) return;
        const row = c.map(v => push(mid[0] + w.x * e - w.z * v, y, mid[1] + w.z * e + w.x * v, n, 0.25 + 0.7 * (h / rows.at(-1) || 0), v, h * l)); // prettier-ignore
        if (last) I.push(last[0], last[1], row[0], last[1], row[1], row[0]);
        last = row;
      });
    }
  for (const { at, r } of ends) {
    const c = push(...at, [0, 1, 0], 0.95);
    for (let i = 0; i < 5; i++)
      push(at[0] + r * Math.cos(i * 1.2566), at[1], at[2] + r * Math.sin(i * 1.2566), [0, 1, 0], 0.95);
    for (let i = 0; i < 5; i++) I.push(c, c + 1 + i, c + 1 + ((i + 1) % 5));
  }
  const g = new THREE.BufferGeometry(),
    f = (d, n) => new THREE.BufferAttribute(new Float32Array(d), n);
  g.setAttribute('position', f(P, 3));
  g.setAttribute('normal', f(N, 3));
  g.setAttribute('aLeaf', f(F, 4));
  g.setAttribute('aTone', f(T, 2));
  g.setIndex(I);
  return g;
}
