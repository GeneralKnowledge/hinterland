// The brook of a city as one sees it: its water, the pools it comes from and goes to, stones along the banks, and a bridge wherever a way comes to it
// (cities.js says where all of that is).
import { Water } from 'base/water.js';
import { span } from 'base/spans.js';
import { STONE, OLD, WOOD } from 'base/homes.js';
import { hash } from 'base/random.js';

const { hypot, atan2, max } = Math;

export function brook(city, thing) {
  const { site, stage, at: C } = city,
    { pts, y, half, ends } = site.brook,
    water = (city.water = new Water(stage)),
    n = pts.length,
    rows = pts.map(([x, z], i) => {
      const a = pts[max(0, i - 1)],
        b = pts[Math.min(n - 1, i + 1)];
      return {
        x: C.x + x,
        z: C.z + z,
        y: () => C.y + y[i],
        half,
        dx: b[0] - a[0],
        dz: b[1] - a[1],
        speed: 0.8,
      };
    });
  water.ribbon(rows, 7, 0.6);
  for (const e of ends) water.disc(C.x + e.x, C.y + e.y - 0.01, C.z + e.z, e.r + 0.6);
  // whoever has a house beside it has laid stones there, where the bank was giving way
  pts.forEach(([x, z], i) => {
    if (!i || i === n - 1 || site.outside(x, z) > 0) return;
    const [a, b] = [pts[i - 1], pts[i + 1]],
      l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
      dx = (b[0] - a[0]) / l,
      dz = (b[1] - a[1]) / l;
    for (const s of [-1, 1]) {
      const q = k => hash(i * 2 + (s > 0), k, 2251);
      if (q(1) < 0.4) continue;
      const u = x + s * dz * (half + 0.25),
        v = z - s * dx * (half + 0.25);
      thing(u, v, atan2(dx, dz), y[i], b => b.block(0, -1, 0, 0.5 + 0.2 * q(2), 1.35 + 0.45 * q(3), 4.2, { mat: q(4) < 0.6 ? STONE : q(4) < 0.85 ? OLD : WOOD, seed: q(5), tx: 0.8, course: 0.4 })); // prettier-ignore
    }
  });
  site.bridges.forEach(({ a, b, top, half: w, kind }, i) => {
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2,
      yaw = atan2(b[0] - a[0], b[1] - a[1]),
      long = hypot(b[0] - a[0], b[1] - a[1]),
      g = site.y(x, z),
      sort = kind === 'road' ? 'slabs' : kind === 'street' ? (hash(i, 1, 2252) < 0.5 ? 'slabs' : 'planks') : hash(i, 1, 2252) < 0.4 ? 'trunks' : 'planks', // prettier-ignore
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    thing(x, z, yaw, g, m => span(m, { long, wide: 2 * w, top: top - g, sort, x, z }, (u, v) => site.y(x + u * c + v * s, z - u * s + v * c) - g)); // prettier-ignore
  });
}
