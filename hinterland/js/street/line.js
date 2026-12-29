// A street as a line that bends: how far along it something is, and how far to its left. Only sums.
import { along, beside, long } from 'base/townplan.js';

const { hypot, max, min } = Math;

// pts: [[x, z]] in metres. half: how wide it is to either side of them, wall to wall.
export function line(pts, half) {
  const L = long(pts),
    // straight on where it has ended
    on = s => {
      const [x, z, dx, dz] = along(pts, max(0, min(L, s))),
        by = s < 0 ? s : max(0, s - L);
      return [x + dx * by, z + dz * by];
    },
    way = s => {
      // round a corner little by little
      const a = on(s - 1.5),
        b = on(s + 1.5),
        d = hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    };
  return {
    pts,
    half,
    long: L,
    at(s, across = 0) {
      const [x, z] = on(s),
        [dx, dz] = way(s);
      return [x + dz * across, z - dx * across, dx, dz];
    },
    // [s, across] of any place
    of(x, z) {
      const s = beside(pts, x, z)[1],
        [u, v] = on(s),
        [dx, dz] = way(s);
      return [s, (x - u) * dz - (z - v) * dx];
    },
  };
}
