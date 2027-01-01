// What stands in the streets of a city and belongs to nobody's house: notice boards inside the gates, a fountain, a seat over a pit, carts, bales that wait.
// The things are in base/oldways.js. city.js calls this once, while it builds. Signs over doors belong to the houses (quarter.js).
import { fountain, board, handcart } from 'base/oldways.js';
import { hash } from 'base/random.js';
import { spit } from 'base/streettools.js';
import { halfOf } from 'base/townfill.js';
import { along, long } from 'base/townplan.js';

// thing(x, z, yaw, y, make, o): puts one there.
// Gives back what stands where, for whoever wants to put something beside it: [{ x, z, what }]; what: fountain, spit, cart, board.
export function streets({ thing, site, kind }) {
  const stand = [],
    fine = { fine: true },
    put = (what, x, z, yaw, make) => (
      stand.push({ x, z, yaw, what }),
      thing(x, z, yaw, site.y(x, z), make, fine)
    ),
    { plan } = site,
    M = plan.place('market'),
    church = plan.place('church');
  // where whoever comes in has to walk past
  site.gates.forEach((g, i) => {
    const s = hash(i, kind.look, 1641) < 0.5 ? -1 : 1,
      [x, z] = g.at(-17, s * (g.half - 0.2)),
      [a, b] = g.at(-17, 0);
    put('board', x, z, Math.atan2(x - a, z - b), b => board(b, i)); // its back to the houses
  });
  // near the middle of the market, where nobody's way goes through it
  const clear = ([x, z]) => Math.min(9, ...site.net.knots.map(k => Math.hypot(k.x - x, k.z - z))),
    [fx, fz] = Array.from({ length: 48 }, (_, i) => {
      const a = i * 2.4 + hash(kind.look, 2, 1641) * 6.283,
        r = 1.2 + 0.16 * i;
      return [M.x + r * Math.cos(a), M.z + r * Math.sin(a)];
    }).reduce((a, b) => (clear(b) > clear(a) + 0.4 ? b : a));
  put('fountain', fx, fz, hash(kind.look, 3, 1641) * 6.283, b => fountain(b, 0));
  // over embers beside the way to each tavern, for whoever comes out of it hungry
  for (const [i, T] of site.places.filter(p => p.kind === 'tavern').entries()) {
    const door = site.from(T, 0, T.deep / 2 + 2),
      room = ([x, z]) => Math.min(2, ...site.fill.gaps.concat(site.places.filter(p => !p.out)).map(b => Math.hypot(...site.to(b, x, z).map((v, k) => Math.max(0, Math.abs(v) - (k ? b.deep : b.wide) / 2))))), // prettier-ignore
      best = plan.ways
        .filter(w => halfOf(w) > 2)
        .flatMap(w =>
          Array.from({ length: Math.floor(long(w.pts) / 1.5) }, (_, j) => {
            const [x, z, dx, dz] = along(w.pts, j * 1.5),
              s = j % 2 ? 1 : -1,
              u = (halfOf(w) - 0.75) * s,
              at = [x + dz * u, z - dx * u],
              far = Math.hypot(at[0] - door[0], at[1] - door[1]);
            return {
              at,
              yaw: Math.atan2(-dz, dx),
              far,
              v: far < 30 ? far - 6 * room(at) + (far < 3 ? 20 : 0) : 0,
            };
          }),
        )
        .filter(o => o.far < 30 && site.outside(...o.at) < 1 && site.water(...o.at, 2) === null)
        .sort((a, b) => a.v - b.v)[0];
    if (best) put('spit', ...best.at, best.yaw, b => spit(b, i + kind.look));
  }
  // carts stand where somebody let go of them: along the wider ways, close to the houses, more of them near what they were loaded for
  const ways = plan.ways.filter(w => w.kind !== 'lane').map(w => ({ ...w, l: long(w.pts) })),
    near = ['granary', 'market', 'smithy', 'stable', 'brewhouse'].map(k => plan.place(k)).filter(Boolean);
  let n = 0;
  for (let i = 0; i < 400 && n < 16; i++) {
    const q = k => hash(i, k, 1642 + kind.look),
      w = ways[Math.floor(q(1) * ways.length)],
      [x, z, dx, dz] = along(w.pts, q(2) * w.l),
      s = q(3) < 0.5 ? -1 : 1,
      u = halfOf(w) - 0.55,
      X = x + dz * u * s,
      Z = z - dx * u * s,
      d = Math.min(...near.map(p => Math.hypot(p.x - X, p.z - Z)));
    if (site.outside(X, Z) > 0 || site.water(X, Z, 3) !== null || d > 25 + 160 * q(4) ** 3) continue;
    if (stand.some(o => Math.hypot(o.x - X, o.z - Z) < 9) || [...near, church].some(p => !p.out && Math.hypot(...site.to(p, X, Z).map((v, k) => Math.max(0, Math.abs(v) - (k ? p.deep : p.wide) / 2))) < 1.5)) continue; // prettier-ignore
    put('cart', X, Z, Math.atan2(dx, dz) + 0.5 * (q(5) - 0.5) + (q(6) < 0.5 ? Math.PI : 0), b =>
      handcart(b, i),
    );
    n++;
  }
  return stand;
}
