// Which ground of the cities is paved, and which only trodden bare, as one picture that the ground looks into (shade.js): one square of the map for each
// city, one above the other. Red: how far inside the edge of a paved way it is, half being the edge itself; green: the same for whatever people walk on.
import * as THREE from 'base/vendor/three.module.min.js';
import { HALF, halfOf } from 'base/townfill.js';
import { within } from './cities.js';

export const SIDE = 704; // metres
const N = 512,
  K = SIDE / N,
  WIDE = 8, // metres from nothing to all
  // lanes are paved where somebody paid for it, which is never as far as the walls
  STONE = { road: 0.25, street: 0.15, lane: -0.35 };

function pave(d, i, s) {
  const put = (i, x, z, ch, metres) => {
      const u = Math.round((x / SIDE + 0.5) * N - 0.5),
        v = Math.round((z / SIDE + 0.5) * N - 0.5);
      if (u < 0 || v < 0 || u >= N || v >= N) return;
      const k = ((i * N + v) * N + u) * 2 + ch;
      d[k] = Math.max(d[k], Math.min(255, Math.max(0, Math.round((0.5 + metres / WIDE) * 255))));
    },
    line = (i, pts, half, ch) => {
      const R = half + WIDE / 2;
      for (let j = 1; j < pts.length; j++) {
        const [ax, az] = pts[j - 1],
          [bx, bz] = pts[j],
          dx = bx - ax,
          dz = bz - az,
          ll = dx * dx + dz * dz || 1e-9;
        for (let x = (Math.floor((Math.min(ax, bx) - R) / K) + 0.5) * K; x <= Math.max(ax, bx) + R; x += K)
          for (
            let z = (Math.floor((Math.min(az, bz) - R) / K) + 0.5) * K;
            z <= Math.max(az, bz) + R;
            z += K
          ) {
            const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / ll)),
              e = half - Math.hypot(x - ax - dx * t, z - az - dz * t);
            if (e > -WIDE / 2) put(i, x, z, ch, e);
          }
      }
    },
    // a piece of ground with corners: inside, and how far from its edge
    piece = (i, out, ch, more = 0) => {
      line(i, [...out, out[0]], more, ch);
      const xs = out.map(p => p[0]),
        zs = out.map(p => p[1]);
      for (let x = (Math.floor(Math.min(...xs) / K) + 0.5) * K; x < Math.max(...xs); x += K)
        for (let z = (Math.floor(Math.min(...zs) / K) + 0.5) * K; z < Math.max(...zs); z += K)
          if (within(out, x, z)) {
            let e = 1e9;
            out.forEach((a, j) => {
              const b = out[(j + 1) % out.length],
                u = b[0] - a[0],
                v = b[1] - a[1],
                t = Math.min(1, Math.max(0, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v)));
              e = Math.min(e, Math.hypot(x - a[0] - u * t, z - a[1] - v * t));
            });
            put(i, x, z, ch, e + more);
          }
    };
  const { plan, fill } = s,
      corners = (p, by) =>
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => s.from(p, a * (p.wide / 2 + by), b * (p.deep / 2 + by))); // prettier-ignore
  for (const w of plan.ways) {
    line(i, w.pts, halfOf(w) + STONE[w.kind], 0);
    line(i, w.pts, halfOf(w) + 0.8, 1);
  }
  for (const w of fill.alleys) line(i, w.pts, HALF.alley + 0.5, 1);
  for (const p of plan.places) {
    if (p.out) piece(i, p.out, 0, 0.3);
    else if (['seat', 'church', 'armoury'].includes(p.kind)) piece(i, corners(p, 1.5), 0);
    else piece(i, corners(p, 1.5), 1);
  }
  // and whatever is left between the houses, up to the wall, has had so many feet on it that nothing grows there
  piece(i, plan.line, 1, -2);
  for (const h of fill.houses) piece(i, corners(h, 0.5), 1);
  // but not in the water
  if (s.brook)
    for (let u = 0; u < N; u++)
      for (let v = 0; v < N; v++) {
        const k = ((i * N + v) * N + u) * 2 + 1;
        if (d[k] && s.water((u + 0.5) * K - SIDE / 2, (v + 0.5) * K - SIDE / 2, 0.2) !== null) d[k] = 0;
      }
}
export function paving(sites) {
  const d = new Uint8Array(N * N * 2 * sites.length);
  sites.forEach((s, i) => pave(d, i, s));
  const t = new THREE.DataTexture(d, N, N * sites.length, THREE.RGFormat, THREE.UnsignedByteType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
// One of them has other ways than before.
export function repave(t, i, site) {
  const n = N * N * 2;
  t.image.data.fill(0, i * n, (i + 1) * n);
  pave(t.image.data, i, site);
  t.needsUpdate = true;
}
