// What stands along the paved roads outside the gates, for whoever arrives: a row of trees on either side, a stone with the distance on it every hundred and
// fifty metres, and before each gate the stone figures of those who ruled. Nobody builds round it: where a house goes up, or another way comes in, it is gone.
import { along, beside } from 'base/townplan.js';
import { within } from './edge.js';
import { HALF } from 'hinterland/js/wall.js';

const { hypot, min, max, atan2, round } = Math,
  APART = 13;
// [{ kind: 'tree' | 'milestone' | 'ruler', x, z, yaw (its face to the road), born, died }]
export function verge(past) {
  const out = [],
    roads = past.ways.filter(w => w.why === 'grand' && w.half < 4.2),
    // from when to when there is room for something r wide
    room = (x, z, r, own, from) => {
      let died = 1e9;
      const no = (born, gone) => {
        if (gone === null || gone > from) died = min(died, born);
      };
      for (const p of past.lots.at(x, z, r + 14))
        if (beside([...p.out, p.out[0]], x, z)[0] < r) no(p.born, p.died);
      for (const p of past.places) if (hypot(p.x - x, p.z - z) < p.R + r && (beside([...p.ground, p.ground[0]], x, z)[0] < r || within(p.ground, x, z))) no(p.born, p.died); // prettier-ignore
      for (const g of past.rings)
        if (beside([...g.L.line, g.L.line[0]], x, z)[0] < HALF + 3 + r) no(g.born, null);
      for (const w of past.ways) {
        if (w === own || x < w.box[0] - 6 || x > w.box[1] + 6 || z < w.box[2] - 6 || z > w.box[3] + 6)
          continue;
        if (beside(w.pts, x, z)[0] < w.half + min(r, 1.2)) no(w.born, w.died);
      }
      return past.land.wet(x, z) < 4 ? -1 : died;
    },
    put = (kind, w, [X, Z, dx, dz], k, off, r, born) => {
      const x = X - dz * k * (w.half + off),
        z = Z + dx * k * (w.half + off),
        died = room(x, z, r, w, born);
      if (died > born + 3 && !out.some(o => o.kind !== 'tree' && hypot(o.x - x, o.z - z) < 4)) out.push({ kind, x, z, yaw: atan2(dz * k, -dx * k), born, died: died < 1e8 ? died : null }); // prettier-ignore
    };
  for (const g of past.rings)
    for (const q of g.L.gates)
      for (const w of roads) {
        const [d] = beside(w.pts, q.x + q.nx * 40, q.z + q.nz * 40);
        if (d > 25) continue;
        for (let s = 3; s < w.long; s += 1) {
          const p = along(w.pts, s),
            v = hypot(p[0] - q.x, p[1] - q.z);
          if ((p[0] - q.x) * q.nx + (p[1] - q.z) * q.nz < 0) continue;
          if ([26, 44, 62].some(e => v >= e && v < e + 1)) for (const k of [-1, 1]) put('ruler', w, p, k, 1.9, 1.5, max(w.born + 4, g.done + 6)); // prettier-ignore
        }
      }
  for (const w of roads) {
    const n = max(1, round(w.long / APART));
    if (w.id % 2 === 0) put('milestone', w, along(w.pts, w.long * 0.5), 1, 1.1, 0.5, w.born + 1);
    for (let i = 0; i < n; i++) for (const k of [-1, 1]) put('tree', w, along(w.pts, ((i + 0.5) / n) * w.long), k, 2.6, 2.2, w.born + 2); // prettier-ignore
  }
  return out;
}
