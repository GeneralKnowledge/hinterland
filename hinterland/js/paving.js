// Which ground of the cities is paved, how well, and which only trodden bare, as one picture that the ground looks into (shade.js): one square of the map for each
// city, one above the other. Red: how far inside the edge of a paved way it is, half being the edge itself; green: the same for whatever people walk on; blue: how
// many feet go there, and so how deep the mud is; alpha: how large and clean the stones are. Who pays for stones follows from what the ground is worth and how rich
// the city is (opulence.js): the ruler's surroundings and the way there always, the back lanes, where nobody of worth ever sets foot, never.
import * as THREE from 'base/vendor/three.module.min.js';
import { HALF, halfOf } from 'base/townfill.js';
import { Desire } from 'base/desire.js';
import { within } from './cities.js';
import { spare } from 'base/spare.js';
import { avenues, dear, noble, riches } from './opulence.js';
import { linesOf } from './wall.js';
import { AGE } from './fabric.js';

export const SIDE = 704; // metres
const N = 512,
  K = SIDE / N,
  WIDE = 8, // metres from nothing to all
  { min, max, round, floor, hypot, abs } = Math,
  smooth = (a, b, v) => {
    const k = min(1, max(0, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  },
  STONE = { road: 0.25, street: 0.15, lane: -0.2, alley: 0.1 },
  // what the ground has to be worth before somebody pays for stones, in a poor city and in a rich one. The road through it is everybody's
  WORTH = { road: [-1, -1], street: [0.62, 0.3], lane: [0.86, 0.55], alley: [1.05, 0.8] };

// feet: where people walk (base/desire.js), once somebody has worked it out.
function* pave(d, s, { seed, rich, feet }) {
  const put = (x, z, ch, metres) => {
      const u = round((x / SIDE + 0.5) * N - 0.5),
        v = round((z / SIDE + 0.5) * N - 0.5);
      if (u < 0 || v < 0 || u >= N || v >= N) return;
      const k = (v * N + u) * 4 + ch;
      d[k] = max(d[k], min(255, max(0, round((0.5 + metres / WIDE) * 255))));
    },
    // every dot within R of a line, and how far from it
    over = (pts, R, f) => {
      for (let j = 1; j < pts.length; j++) {
        const [ax, az] = pts[j - 1],
          [bx, bz] = pts[j],
          dx = bx - ax,
          dz = bz - az,
          ll = dx * dx + dz * dz || 1e-9;
        for (let x = (floor((min(ax, bx) - R) / K) + 0.5) * K; x <= max(ax, bx) + R; x += K)
          for (let z = (floor((min(az, bz) - R) / K) + 0.5) * K; z <= max(az, bz) + R; z += K) {
            const t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / ll)),
              e = hypot(x - ax - dx * t, z - az - dz * t);
            if (e < R) f(x, z, e);
          }
      }
    },
    // by(x, z): how much is missing there of what it takes, in metres of its edge
    line = (pts, half, ch, by) =>
      over(pts, half + WIDE / 2, (x, z, e) => put(x, z, ch, by ? min(half - e, by(x, z)) : half - e)),
    // a piece of ground with corners: inside, and how far from its edge
    piece = (out, ch, more = 0) => {
      line([...out, out[0]], more, ch);
      const xs = out.map(p => p[0]),
        zs = out.map(p => p[1]),
        edges = out.map((a, j) => {
          const b = out[(j + 1) % out.length],
            u = b[0] - a[0],
            v = b[1] - a[1];
          return [a, b, u, v, u * u + v * v || 1e-9];
        });
      for (let x = (floor(min(...xs) / K) + 0.5) * K; x < max(...xs); x += K)
        for (let z = (floor(min(...zs) / K) + 0.5) * K; z < max(...zs); z += K)
          if (within(out, x, z)) {
            let e = WIDE;
            for (const [a, b, u, v, ll] of edges) {
              if (x < min(a[0], b[0]) - e || x > max(a[0], b[0]) + e || z < min(a[1], b[1]) - e || z > max(a[1], b[1]) + e) continue; // prettier-ignore
              const t = min(1, max(0, ((x - a[0]) * u + (z - a[1]) * v) / ll));
              e = min(e, hypot(x - a[0] - u * t, z - a[1] - v * t));
            }
            put(x, z, ch, e + more);
          }
    };
  const { plan, fill } = s,
      corners = (p, by) =>
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => s.from(p, a * (p.wide / 2 + by), b * (p.deep / 2 + by))); // prettier-ignore
  const pays = way => {
    const need = WORTH[way][0] + (WORTH[way][1] - WORTH[way][0]) * rich;
    return (x, z) => 14 * (max(dear(s, seed, x, z, way), noble(s, x, z, rich)) - need);
  };
  let n = 0;
  for (const w of plan.ways) {
    if (++n % 8 === 0) yield;
    line(w.pts, halfOf(w) + STONE[w.kind], 0, w.kind === 'road' ? null : pays(w.kind));
    line(w.pts, halfOf(w) + 0.8, 1);
  }
  for (const w of fill.alleys) {
    line(w.pts, HALF.alley + STONE.alley, 0, pays('alley'));
    line(w.pts, HALF.alley + 0.5, 1);
  }
  yield;
  // round the seat there is no earth to be seen at all, as far as the ruler's money goes
  const seat = s.place('seat');
  if (seat) {
    const R = hypot(seat.wide, seat.deep) / 2 + 66;
    for (let x = seat.x - R; x < seat.x + R; x += K)
      for (let z = seat.z - R; z < seat.z + R; z += K)
        if (plan.inside(x, z)) put(x, z, 0, 9 * (noble(s, x, z, rich) - 0.42));
  }
  for (const p of plan.places) {
    if (p.out) piece(p.out, 0, 0.3);
    else if (['seat', 'church', 'armoury'].includes(p.kind)) piece(corners(p, 1.5), 0);
    else piece(corners(p, 1.5), 1);
  }
  // and whatever is left between the houses, up to the wall, has had so many feet on it that nothing grows there
  piece(plan.line, 1, -2);
  yield;
  for (const h of fill.houses) piece(corners(h, 0.5), 1);
  // the streets by which people of rank arrive, and the best of a city's open places
  const grand = (x, z, v) => {
      const u = floor((x / SIDE + 0.5) * N),
        w = floor((z / SIDE + 0.5) * N);
      if (u < 0 || w < 0 || u >= N || w >= N) return;
      const k = (w * N + u) * 4 + 3;
      d[k] = max(d[k], round(255 * v));
    },
    shows = 0.6 + 0.4 * rich;
  for (const l of avenues(s))
    over(l, 5.5, (x, z, e) => grand(x, z, (1 - smooth(2.5, 5.5, e)) * (0.3 + 0.6 * rich)));
  for (const { out } of plan.places)
    if (out) over([...out, out[0]], 14, (x, z) => within(out, x, z) && grand(x, z, 0.25 + 0.5 * rich)); // to its middle
  yield;
  if (s.brook) {
    const wet = (x, z) => {
      const u = floor((x / SIDE + 0.5) * N),
        v = floor((z / SIDE + 0.5) * N);
      if (u >= 0 && v >= 0 && u < N && v < N && s.water(x, z, 0) !== null)
        d[(v * N + u) * 4] = d[(v * N + u) * 4 + 1] = 0;
    };
    over(s.brook.pts, s.brook.half + 0.4, wet);
    for (const e of s.brook.ends) over([[e.x, e.z], [e.x + 0.1, e.z]], e.r + 0.4, wet); // prettier-ignore
  }
  // How well it is laid, and how many feet have been on what is not
  for (let v = 0; v < N; v++) {
    if (v % 64 === 0) yield;
    for (let u = 0; u < N; u++) {
      const k = (v * N + u) * 4;
      if (!d[k] && !d[k + 1]) continue;
      const x = (u + 0.5) * K - SIDE / 2,
        z = (v + 0.5) * K - SIDE / 2;
      if (d[k] > 90) d[k + 3] = max(d[k + 3], round(255 * noble(s, x, z, rich) * shows));
      if (d[k + 1]) d[k + 2] = feet ? round(255 * feet.worn(x, z)) : 70;
    }
  }
}
// The picture, and who paints it again when something changes: another world, another plan, a richer city, or because it is known by now where people walk.
export class Paving {
  // of(i): { fabric: the houses of that city as soon as they are known, ease: how well off it is }
  constructor(sites, { of }) {
    this.sites = sites;
    this.of = of;
    const d = new Uint8Array(N * N * 4 * sites.length),
      t = (this.picture = new THREE.DataTexture(
        d,
        N,
        N * sites.length,
        THREE.RGBAFormat,
        THREE.UnsignedByteType,
      ));
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    this.state = sites.map(() => ({}));
    // Painted at the first update(). A game that begins has a seed of its own by then, and to paint before that was a second and a half for nothing.
  }
  // Into a picture of its own, and shown when it is finished.
  *#paint(i, seed, rich = riches(this.sites[i], seed, AGE)) {
    const s = this.sites[i],
      n = N * N * 4,
      d = new Uint8Array(n),
      { feet } = this.state[i];
    Object.assign(this.state[i], { seed, plan: s.plan, rich });
    yield* pave(d, s, { seed, rich, feet });
    this.picture.image.data.set(d, i * n);
    this.picture.needsUpdate = true;
  }
  // A little at a time, ms of it.
  update(seed, ms = 3) {
    const t = performance.now();
    this.sites.forEach((s, i) => {
      const e = this.state[i],
        { fabric: f = null, ease = 1 } = this.of(i) ?? {};
      if (e.seed !== seed || e.plan !== s.plan) {
        Object.assign(e, { feet: null, next: null, walk: null, of: null });
        s.feet = null;
        for (const _ of this.#paint(i, seed));
      }
      if (f && e.of !== f) Object.assign(e, { of: f, next: new Desire(), walk: null });
      if (!e.walk) {
        const now = riches(s, seed, AGE, ease);
        if (e.next) e.walk = e.next.of(town(s, f));
        else if (abs(now - e.rich) > 0.08) e.walk = this.#paint(i, seed, now);
      }
      const step = () => {
        if (!e.walk.next().done) return false;
        if (e.next)
          Object.assign(e, { feet: (s.feet = e.next), next: null, walk: this.#paint(i, seed, e.rich) });
        else e.walk = null;
        return !e.walk;
      };
      const left = ms - (performance.now() - t);
      if (e.walk && left > 0) spare.work('paving', left, step);
    });
  }
}
// A city as those see it who only want to get somewhere (base/desire.js).
function town(s, f) {
  const { plan, fill } = s,
    xs = plan.line.map(p => p[0]),
    zs = plan.line.map(p => p[1]),
    round = p => ({ x: p.x, z: p.z, R: max(p.wide ?? 4, p.deep ?? 4) / 2 + 1 }),
    box = p => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => s.from(p, (a * p.wide) / 2, (b * p.deep) / 2)), // prettier-ignore
    of = (...l) => plan.places.filter(p => l.includes(p.kind)).map(round),
    houses = f.s.houses.filter(h => h.state === 'stands' || h.state === 'empty');
  return {
    box: [min(...xs) - 20, min(...zs) - 20, max(...xs) + 20, max(...zs) + 20],
    wet: (x, z) => (s.brook ? (s.water(x, z, 0) !== null ? 0 : s.water(x, z, 2) !== null ? 1.5 : 99) : 99),
    walls: linesOf(s).slice(-1).map(() => ({ line: plan.line, gates: s.gates })), // prettier-ignore
    solid: [...plan.places.filter(p => !p.out).map(box), ...houses.map(h => h.out)],
    free: plan.places.filter(p => p.out).map(p => p.out),
    ways: [...plan.ways, ...fill.alleys].map(w => ({ pts: w.pts, half: halfOf(w) })),
    doors: f.doors().flatMap(d => [d.x, d.z, 1.4]),
    goals: [
      { to: of('market'), share: 1, carts: true },
      { to: of('church'), share: 0.4 },
      { to: s.brook ? 'water' : [...of('well'), ...fill.gaps.filter(g => g.kind === 'well').map(round)], share: 0.8 }, // prettier-ignore
      { to: of('armoury', 'granary', 'brewhouse', 'smithy', 'stable', 'tavern', 'seat'), share: 0.7 },
      { to: s.gates.map(g => ({ x: g.x, z: g.z, R: 1 })), share: 0.5 },
    ],
  };
}
