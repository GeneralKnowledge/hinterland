// What every kind of errand needs: how far, which way, and where by a road somebody could be found sitting.
import { hash } from 'base/random.js';
export const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  any = (l, k, n = 1) => l[Math.floor(hash(k, n, 995) * l.length)],
  WINDS = ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'];
export const wind = (from, to) =>
  WINDS[Math.round((Math.atan2(from.x - to.x, from.z - to.z) / 6.2831853) * 8 + 8) % 8];
// Beside a road, `from` to `to` metres away from `at`, as near as can be to `best`, and on the side that `towards` is on. not: places to keep away from. clear: no trees there, within that many metres (2.2 for true).
export function seat(g, trade, at, towards, { from, to, best: want, off = 6.5, not = [], clear = false }) {
  let best = null;
  for (let i = 0; i < trade.ways.length; i++)
    for (let m = 0; m < trade.ways[i].long; m += 12) {
      const p = trade.on(i, m),
        d = D(p, at);
      if (d < from || d > to) continue;
      const v = D(p, towards) + Math.abs(d - want);
      if ((best && v >= best.v) || not.some(q => D(p, q) < 40)) continue;
      for (const s of [off, -off]) {
        const e = trade.on(i, Math.min(trade.ways[i].long, m + 3)),
          dx = e.x - p.x,
          dz = e.z - p.z,
          L = Math.hypot(dx, dz) || 1,
          x = p.x - (dz / L) * s,
          z = p.z + (dx / L) * s;
        if (
          g.water(x, z) > g.sample(x, z) - 0.2 ||
          Math.abs(g.sample(x + 2, z) - g.sample(x - 2, z)) > 1.2 ||
          (clear &&
            (g.grove.around(x, z, clear > 1 ? clear : 2.2).length ||
              g.roads.works.near.some(o => D(o, { x, z }) < 4)))
        )
          continue;
        best = { v, x, z, yaw: Math.atan2(x - p.x, z - p.z) };
        break;
      }
    }
  return best && { x: best.x, z: best.z, yaw: best.yaw };
}
// Dry, level ground with nothing on it, `from` to `to` metres off, ahead of the traveller (way 0), behind (PI), or to a side.
export function open(g, from, to, way) {
  const { st } = g;
  for (let i = 0; i < 24; i++) {
    const a = g.facing() + way + (Math.random() - 0.5) * (0.8 + i * 0.12),
      r = from + (to - from) * Math.random(),
      x = st.x - Math.sin(a) * r,
      z = st.z - Math.cos(a) * r;
    if (
      g.water(x, z) > g.sample(x, z) - 0.1 ||
      Math.abs(g.sample(x, z) - g.sample(st.x, st.z)) > 5 + r * 0.06
    )
      continue;
    if (Math.abs(g.sample(x + 1, z) - g.sample(x - 1, z)) > 0.9 || g.grove.around(x, z, 1).length) continue;
    return { x, z, yaw: a };
  }
  return null;
}
