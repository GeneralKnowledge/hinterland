// Living trees that lean over the water. Where the brook has washed the bank out from under one it tips, slowly, with half its roots still in the
// ground; then it grows towards the light again, so its trunk is bent, and new stems stand up along it. Some have come down as far as the
// other bank, and can be walked over. Fish stand in their shade.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { WOOD, EARTH } from 'base/homes.js';
import { stick } from 'base/goods.js';
import { hash, smooth, lerp } from 'base/random.js';
import { HOLES, mid, sample, bedAt } from './land.js';

// Where: at every hole the outer bank has gone, and at a few narrow places one lies right across.
// { x, z: its foot, way: the angle it leans towards, across: whether it reaches the other side, kind, s: how large }
export const LEANING = [
  ...HOLES.filter(o => o.z < 40 || o.big > 0.85).map((o, i) => ({ z: o.z + 1 + 2 * (hash(i, 1, 71) - 0.5), side: o.side, off: 2.7 + 4.6 * o.big, across: false, kind: i % 3 === 1 ? 3 : 2, s: 0.8 + 0.25 * hash(i, 2, 71) })),
  ...[
    [-84, 1],
    [-4, -1],
    [95.5, -1],
  ].map(([z, side], i) => ({ z, side, off: 3.5, across: true, kind: 1, s: 0.5 + 0.06 * i })),
].map((o, i) => {
  const x = mid(o.z) + o.side * o.off,
    turned = (hash(i, 3, 71) - 0.5) * 0.5;
  return { ...o, x, dx: -o.side * Math.cos(turned), dz: Math.sin(turned), y: sample(x, o.z), id: i };
});
export const freeOf = (x, z) => LEANING.every(o => Math.hypot(o.x - x, o.z - z) > 4.6 && Math.hypot(o.x + o.dx * 5 - x, o.z + o.dz * 5 - z) > 3.6);

// The line its trunk follows, for a tree `high` metres tall: a list of [out, up, angle from upright] at equal steps.
const STEPS = 48;
function line(o, high) {
  const l = [[0, 0, 0]];
  let u = 0,
    y = 0;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS,
      m = t * high,
      a = o.across ? lerp(1.5, 0.3, smooth(7.2, 12, m)) + 0.06 * Math.sin(m * 1.1) : lerp(1.02, 0.12, smooth(0.08, 0.62, t));
    if (i) {
      u += (Math.sin(a) * high) / STEPS;
      y += (Math.cos(a) * high) / STEPS;
    }
    l[i] = [u, y, a];
  }
  return l;
}
const on = (l, t) => {
  const k = Math.max(0, Math.min(STEPS - 1e-3, t * STEPS)),
    i = k | 0,
    f = k - i;
  return [0, 1, 2].map(q => lerp(l[i][q], l[i + 1][q], f));
};
// A straight tree's shape laid along that line. It is made leaning towards +x and turned afterwards.
function bent(g, l, high) {
  const o = g.clone(),
    P = o.attributes.position,
    N = o.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      [u, v, a] = on(l, y / high),
      c = Math.cos(a),
      s = Math.sin(a),
      nx = N.getX(i),
      ny = N.getY(i),
      past = Math.max(0, y - high) + Math.min(0, y);
    P.setXY(i, u + x * c + past * s, v - x * s + past * c);
    N.setXY(i, nx * c + ny * s, -nx * s + ny * c);
  }
  o.computeBoundingSphere();
  return o;
}
export class Leaning {
  constructor(stage, grove, mat) {
    this.solids = [];
    this.list = LEANING.map(o => {
      const k = grove.kinds[o.kind],
        high = (k.cut ? 7.6 : k.high) * o.s, // metres of it that are bent
        l = line(o, high),
        yaw = Math.atan2(-o.dz, o.dx),
        at = { x: o.x, y: o.y - 0.12, z: o.z },
        m = grove.single({ kind: o.kind, s: o.s });
      // in the tree's own measure
      m.geometry = bent(m.geometry, l.map(([a, b, c]) => [a / o.s, b / o.s, c]), high / o.s); // prettier-ignore
      m.rotation.y = yaw;
      stage.put(m, at);
      const r = k.trunk * o.s,
        world = t => {
          const [u, v] = on(l, t / high);
          return { x: o.x + o.dx * u, y: at.y + v, z: o.z + o.dz * u };
        };
      // new stems, straight up from the trunk
      for (let i = 0, n = o.across ? 4 : 2; i < n; i++) {
        const t = (o.across ? 5.4 + 1.1 * i : 2.6 + 1.7 * i) + 0.5 * hash(o.id, i, 72),
          p = world(Math.min(high * 0.8, t)),
          w = grove.single({ kind: o.kind === 3 ? 2 : o.kind, s: o.s * (0.17 + 0.12 * hash(o.id, i, 73)) });
        w.rotation.y = i * 2.4;
        stage.put(w, { ...p, y: p.y + r * 0.4 });
      }
      this.#roots(stage, mat, o, r, at, yaw);
      return { ...o, high, r, l, world };
    });
    this.shade = this.list.flatMap(o => [3, 5.5].map(t => ({ ...o.world(t), r: 3.6 })));
  }
  // The plate of roots that came up with it, with earth still in it, and the hollow behind.
  #roots(stage, mat, o, r, at, yaw) {
    const b = new Mason(0.61),
      w = { mat: WOOD, solid: false },
      n = o.across ? 13 : 8,
      R = o.across ? 1.25 : 0.85;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + hash(o.id, i, 74),
        q = R * (0.6 + 0.6 * hash(o.id, i, 75)),
        back = -0.25 - 0.4 * hash(o.id, i, 76),
        up = o.across ? 1 : 0.55,
        mid_ = [back * 0.3, Math.sin(a) * q * 0.55 * up + 0.12, Math.cos(a) * q * 0.55];
      stick(b, [0.15, 0.1, 0], mid_, r * 0.42, w);
      stick(b, mid_, [back, Math.sin(a + 0.25) * q * up + 0.05, Math.cos(a + 0.25) * q], r * 0.2, w);
    }
    // the earth between them, in clods of every size, none square to another
    for (let i = 0; i < 34; i++) {
      const a = hash(o.id, i, 77) * 6.283,
        q = R * 0.62 * Math.sqrt(hash(o.id, i, 78)),
        g = 0.16 + 0.2 * hash(o.id, i, 79);
      b.block(-0.16 - 0.16 * hash(o.id, i, 80), Math.sin(a) * q * (o.across ? 0.9 : 0.5) - g / 2 + 0.05, Math.cos(a) * q, g, g * 0.8, g * 1.1, { mat: EARTH, yaw: a * 3, tx: 0.62, tz: 0.62, solid: false });
    }
    const m = new THREE.Mesh(b.geometry(), mat);
    m.renderOrder = 1;
    m.rotation.y = yaw;
    stage.put(m, at);
    if (!o.across) this.solids.push({ d: { ...at, yaw: 0 }, solids: post(r + 0.12) });
  }
  // How high one stands on a trunk that lies across here, or -Infinity. y: how high one is now, so that wading under it stays possible.
  top(x, z, y) {
    let best = -Infinity;
    for (const o of this.list) {
      if (!o.across) continue;
      const u = (x - o.x) * o.dx + (z - o.z) * o.dz,
        w = Math.abs((x - o.x) * -o.dz + (z - o.z) * o.dx);
      if (u < -0.9 || u > 8.6 || w > 0.62) continue;
      let v = 0;
      for (let i = 1; i <= STEPS && o.l[i][0] < u; i++) v = o.l[i][1];
      // its foot is a slope of roots and earth that one can walk up
      const h = o.y - 0.12 + v + o.r * smooth(-0.9, 0.7, u) - 0.5 * Math.max(0, w - 0.38);
      if (h < y + 0.62) best = Math.max(best, h);
    }
    return best;
  }
}
function post(r) {
  const b = new Mason(0.2);
  b.pillar(0, -0.3, 0, r, r, 1.8, { mat: WOOD, course: 0 });
  return b.solids;
}
