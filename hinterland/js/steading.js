// Where the homesteads lie: along the lanes round a well off the road, as many as the land there feeds, each house with its garden behind it and a pen, and beyond them the strips of the
// fields they share. A few belong to one landlord: a hall, larger fields, and cottages for whoever works there. Only where, and how the
// ground is there. Who lives in them is homesteads/life.js, and how they look homesteads.js.
// roads.js says where (settle), once; the ground (map.js) asks stood() from then on. Nobody else has to know the order.
import { hash, noise, smooth, lerp } from 'base/random.js';
import { balk, depth, within } from 'base/strips.js';

export const sites = [];
export const dens = []; // where a gang could hide, [x, z] of each, for whoever looks for a place later (roads.js knows them)
const TILE = 128,
  tiles = new Map(),
  NONE = [],
  D = (a, b, x, z) => Math.hypot(a - x, b - z);
let ti = NaN,
  tj = NaN,
  now = NONE;
// What stood() found besides the height: how far trees are cleared, how bare it is trodden, how deep in dug earth, how green a dry land has become.
export const G = { clear: 0, worn: 0, dug: 0, green: 0 };

export const turn = (o, x, z) => {
  const c = Math.cos(o.yaw),
    s = Math.sin(o.yaw);
  return [o.x + x * c + z * s, o.z - x * s + z * c];
};
const back = (o, x, z) => {
  const c = Math.cos(o.yaw),
    s = Math.sin(o.yaw);
  return [(x - o.x) * c - (z - o.z) * s, (x - o.x) * s + (z - o.z) * c];
};
const seg = (s, x, z) => {
  const vx = s[2] - s[0],
    vz = s[3] - s[1],
    t = Math.max(0, Math.min(1, ((x - s[0]) * vx + (z - s[1]) * vz) / (vx * vx + vz * vz || 1)));
  return D(s[0] + vx * t, s[1] + vz * t, x, z);
};
// A garden behind a house, in the house's own frame: its door looks to -z, and the beds lie in rows from z = 4 on.
export const BEDS = [
  [-4.1, 5.6],
  [-1.9, 5.6],
  [0.3, 5.6],
  [-4.1, 9.7],
  [-1.9, 9.7],
  [0.3, 9.7],
].map(([x, z]) => ({ x, z, w: 1.5, d: 3.5 }));
export const PEN = { x: 4.9, z: 7.4, w: 4.6, d: 5.6 };
const ROOM = 10.4, // how much of a circle one homestead needs, round a point behind the house
  MID = 5;

// node: a farm of the trade net. land: { ground, water } as they were before anybody lived here, and old(x, z), how far it is to the nearest ruin, and paths(x, z, r), older tracks; ways: every road, as [x0, z0, x1, z1].
function layout(node, land, ways) {
  const { x, z } = node,
    near = ways.filter(s => seg(s, x, z) < 130),
    road = (X, Z) => near.reduce((d, s) => Math.min(d, seg(s, X, Z)), 99),
    k = Math.floor(1e4 * hash(Math.round(x), Math.round(z), 1601)),
    o = {
      id: node.id,
      land,
      node,
      x,
      z,
      yaw: node.yaw,
      k,
      dry: node.land === 'sand',
      near,
      plots: [],
      fields: [], // lanes, trod: where people walk most, as lines and as single pieces; well: [x, z] from the middle
    };
  // A slope that lies as the land lay, only smoother, and never steep.
  let n = 0,
    h = 0,
    gx = 0,
    gz = 0,
    q = 0;
  for (let i = 0; i < 90; i++) {
    const r = 6.2 * Math.sqrt(i),
      a = i * 2.4,
      u = Math.cos(a) * r,
      v = Math.sin(a) * r,
      y = land.ground(x + u, z + v);
    n++;
    h += y;
    gx += u * y;
    gz += v * y;
    q += u * u;
  }
  o.y = h / n;
  o.gx = Math.max(-0.07, Math.min(0.07, gx / q));
  o.gz = Math.max(-0.07, Math.min(0.07, gz / q));
  const flat = (X, Z, r, by) => {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.785,
        X1 = X + (i < 8 ? r * Math.cos(a) : 0),
        Z1 = Z + (i < 8 ? r * Math.sin(a) : 0),
        y = land.ground(X1, Z1);
      if (y < land.water(X1, Z1) + 0.5 || land.old(X1, Z1) < 1) return false;
      if (Math.abs(y - o.y - o.gx * (X1 - x) - o.gz * (Z1 - z)) > by) return false;
    }
    return true;
  };
  // The lanes: nobody drew them. One goes to the road, the others where people had to go anyway: along the slope rather than up it, along the road, or to the
  // better ground. They bend, and end where the last house stands.
  const like = j => hash(k, j, 1602),
    steep = Math.hypot(o.gx, o.gz),
    level = Math.atan2(o.gz, -o.gx), // along the slope
    first = lerp(like(1) * 6.283, level, smooth(0.012, 0.03, steep)) + (like(2) < 0.5 ? 0 : Math.PI),
    // straight through, round a corner, a fork, or a lane with an end
    turns = [[0, 2.75 + 0.8 * like(7)], [0, 1.75 + 0.7 * like(7)], [0, 2 + 0.5 * like(7), -2 - 0.6 * like(8)], [0]][
      node.farms > 5 ? Math.floor(3 * like(6)) : steep > 0.05 ? 3 : Math.floor(4 * like(6))
    ]; // prettier-ignore
  const arms = turns.map((t, i) => {
    const l = [[x, z]];
    let a = first + t,
      [X, Z] = l[0];
    for (let j = 1; j < 8; j++) {
      a += 0.62 * (hash(k, 10 * i + j, 1627) - 0.5);
      X += 8 * Math.sin(a);
      Z += 8 * Math.cos(a);
      if (road(X, Z) < 7 || !flat(X, Z, 2, 3.6)) break;
      l.push([X, Z]);
    }
    return l;
  });
  const legs = l => l.slice(1).map((q, i) => [...l[i], ...q]),
    lane = (X, Z) => arms.reduce((v, l) => legs(l).reduce((w, s) => Math.min(w, seg(s, X, Z)), v), 99);
  // The well came before most of the houses: where the ground is low, water is nearest. Beside a lane, not in it.
  let well = null;
  for (let i = 0; i < 260; i++) {
    const r = 6 + 0.11 * i,
      a = i * 2.399 + like(9) * 6.283,
      X = x + Math.sin(a) * r,
      Z = z + Math.cos(a) * r,
      off = Math.min(lane(X, Z), r - 1);
    if (off < 2.9 || off > 7.5 || road(X, Z) < 6 || !flat(X, Z, 1.8, 3)) continue;
    const v = land.ground(X, Z) - o.y + 0.05 * r + 0.1 * Math.max(0, r - 12) + 0.7 * hash(k, i, 1628);
    if (!well || v < well.v) well = { v, X, Z };
  }
  o.well = well ? [well.X - x, well.Z - z] : [4.4, -2.6];
  const [wx, wz] = [x + o.well[0], z + o.well[1]];
  const free = (X, Z, r) =>
    D(wx, wz, X, Z) > r + 2.6 &&
    lane(X, Z) > r + 0.6 &&
    o.plots.every(p => D(p.mx, p.mz, X, Z) > ROOM + r) &&
    o.fields.every(f => D(x + f.x, z + f.z, X, Z) > r + Math.hypot(f.w, f.d) * 0.86);
  // Where a house could stand: on either side of a lane or of the road, nearer to it or further off, most with the door to it, some with the end of the house;
  // and a few by themselves behind the others, with their back to the hill.
  const spots = [];
  const along = (l, wide, c) =>
    legs(l).forEach(([a, b, u, v], j) => {
      const L = Math.hypot(u - a, v - b),
        way = Math.atan2(u - a, v - b);
      for (let t = 0; t < L; t += 2.1)
        for (const e of [-1, 1]) {
          const i = c * 10000 + j * 100 + Math.floor(t) * 2 + (e > 0),
            h = q => hash(k, i, q),
            off = wide + 4.2 * h(1610) ** 2,
            out = way + (e * Math.PI) / 2,
            X = a + ((u - a) * t) / L + Math.sin(out) * off,
            Z = b + ((v - b) * t) / L + Math.cos(out) * off,
            yaw = out + 0.34 * (h(1603) - 0.5) + (h(1629) < 0.27 ? (h(1630) < 0.5 ? -1 : 1) * (0.8 + 0.6 * h(1631)) : 0); // prettier-ignore
          spots.push({ i, X, Z, yaw });
        }
    });
  arms.forEach((l, i) => along(l, ROOM + 0.8, i));
  near.forEach((s, i) => along([[s[0], s[1]], [s[2], s[3]]], ROOM + 3, 10 + i)); // prettier-ignore
  for (let i = 0; i < 60; i++) {
    const r = 24 + 0.55 * i,
      a = i * 2.399 + like(1) * 6.283;
    spots.push({ i: 900000 + i, X: x + Math.sin(a) * r, Z: z + Math.cos(a) * r, yaw: (steep > 0.02 ? Math.atan2(o.gx, o.gz) : like(12) * 6.283) + 1.2 * (hash(k, i, 1603) - 0.5), alone: 1 }); // prettier-ignore
  }
  for (const q of spots) {
    q.r = D(x, z, q.X, q.Z);
    q.w = D(wx, wz, q.X, q.Z);
    q.way = road(q.X, q.Z);
    q.good = noise(q.X / 31, q.Z / 31, 1613);
    q.up = o.gx * (q.X - x) + o.gz * (q.Z - z);
  }
  // One after another, each where whoever comes likes it best of what is left: near the well and near their own people, or out where there is more ground,
  // or by the road; above the damp. How much each of these counts here is the place's own. What a landlord built for hands was built close together.
  while (o.plots.length < node.farms) {
    const by = q => {
      const near = Math.min(...o.plots.map(p => D(p.mx, p.mz, q.X, q.Z)), 60);
      return (0.25 + 0.5 * like(3)) * q.w + 0.12 * q.r + (0.25 + 1.2 * like(4)) * (o.plots.length ? near : 0) + 0.5 * like(5) * Math.min(q.way, 50) - 30 * q.good - 5 * q.up + (q.alone ? 14 : 0); // prettier-ignore
    };
    let best = null;
    for (const q of spots.map(q => ({ q, v: by(q) })).sort((a, b) => a.v - b.v))
      if (q.q.r > 19.6 && q.q.r < 62 && q.q.way > ROOM + 2.5 && free(q.q.X, q.q.Z, ROOM - 0.5) && (q.q.ok ??= flat(q.q.X, q.q.Z, 9, 3.4))) {
        best = q.q;
        break;
      } // prettier-ignore
    if (!best) break;
    const { i, X, Z, yaw } = best;
    o.plots.push({
      i: o.plots.length,
      mx: X,
      mz: Z,
      x: X - Math.sin(yaw) * MID,
      z: Z - Math.cos(yaw) * MID,
      yaw,
      w: 5 + 1.3 * hash(k, i, 1604),
      d: 3.9 + 0.6 * hash(k, i, 1605),
      h: 2 + 0.3 * hash(k, i, 1606),
      seed: hash(k, i, 1607),
    });
  }
  // a lane goes no further than somebody goes
  o.lanes = arms.map(l => {
    const last = l.findLastIndex(q => D(wx, wz, ...q) < 9 || o.plots.some(p => D(p.mx, p.mz, ...q) < 17));
    return l.slice(0, Math.max(2, last + 1));
  });
  o.trod = o.lanes.flatMap(legs);
  return { o, road, free, flat };
}
const CART = 10;
function strips(L, want) {
  const { o, road, free, flat } = L,
    { k } = o;
  for (let i = 0; i < 420 && o.fields.length < want; i++) {
    const r = 36 + i * 0.12,
      a = i * 2.399 + hash(k, 2, 1602) * 6.283,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      yaw = a + (hash(k, i, 1608) < 0.5 ? 0 : 1.5708),
      n = 4 + Math.floor(3 * hash(k, i, 1621)), // strips, long and few or short and many
      w = o.estate ? 12 + 4 * hash(k, i, 1621) : n * 2.3,
      f = { x, z, w, d: (o.estate ? 196 : 138) / w, c: Math.cos(yaw), s: Math.sin(yaw), yaw };
    f.bow = [(1.6 + 1.2 * hash(k, i, 1622)) * (hash(k, i, 1623) < 0.5 ? 1 : -1), 2 * hash(k, i, 1624) - 1, 0.34 * (hash(k, i, 1625) - 0.5), 0.36 * (hash(k, i, 1626) - 0.5)]; // prettier-ignore
    const big = Math.hypot(f.w, f.d) * 0.9;
    // nobody digs right up to somebody's doorstep: the others have to get past there with a cart
    const close = p => {
      const X = p.x - Math.sin(p.yaw) * (p.d / 2 + 2) - o.x - x,
        Z = p.z - Math.cos(p.yaw) * (p.d / 2 + 2) - o.z - z;
      return Math.hypot(Math.max(0, Math.abs(X * f.c - Z * f.s) - f.w), Math.max(0, Math.abs(X * f.s + Z * f.c) - f.d)) < CART; // prettier-ignore
    };
    if (o.plots.some(close)) continue;
    if (road(o.x + x, o.z + z) < big + 1 || !free(o.x + x, o.z + z, big) || !flat(o.x + x, o.z + z, f.w, 4))
      continue;
    o.fields.push({ ...f, strips: o.estate ? 0 : 4.6, seed: hash(k, i, 1609), used: true });
  }
}
// farms: the farm nodes of the net; roads: its roads. land: see layout(). estate(node): is it one landlord's?
export function settle(farms, roads, land, estate, towns) {
  const ways = roads.flatMap(r => r.way.slice(1).map((b, i) => [...r.way[i], ...b]));
  const made = farms.map(n => {
    const L = layout(n, land, ways);
    L.o.estate = L.o.plots.length > 3 && !!estate(n);
    if (L.o.estate && L.o.plots.length) {
      const [p] = L.o.plots;
      Object.assign(p, { w: 10.5, d: 5.6, h: 2.9, hall: true }); // the landlord's
    }
    strips(L, Math.max(1, Math.round((L.o.estate ? 0.42 : 0.3) * L.o.plots.length)));
    L.o.R = 30 + Math.max(...L.o.plots.map(p => D(p.mx, p.mz, n.x, n.z) + 12), ...L.o.fields.map(f => Math.hypot(f.x, f.z) + 0.8 * Math.hypot(f.w, f.d) / 2), 26); // prettier-ignore
    L.o.way = leave(
      n,
      roads,
      towns.find(t => t.id === n.to),
    );
    return L.o;
  });
  sites.push(...made.filter(o => o.plots.length));
  tiles.clear();
  ti = NaN;
  return sites;
}
// The way from the green to the road and along it to the edge of the town, for whoever walks to market.
function leave(n, roads, town) {
  const l = [[n.x + Math.sin(n.yaw) * 9, n.z + Math.cos(n.yaw) * 9]],
    long = w => w.reduce((v, q, i) => v + (i ? D(...w[i - 1], ...q) : 0), 0),
    best = { [n.id]: { d: 0, way: [] } },
    open = [n.id];
  while (open.length) {
    open.sort((a, b) => best[b].d - best[a].d);
    const at = open.pop();
    if (at === n.to) break;
    for (const r of roads) {
      if (r.a !== at && r.b !== at) continue;
      const on = r.a === at ? r.b : r.a,
        d = best[at].d + long(r.way);
      if (best[on]?.d <= d || d > 1500) continue;
      best[on] = { d, way: [...best[at].way, ...(r.a === at ? r.way : [...r.way].reverse())] };
      open.push(on);
    }
  }
  for (const q of best[n.to]?.way ?? []) if (D(...l.at(-1), ...q) > 1) l.push(q);
  // from the last of the road a little way in between the houses
  const [x, z] = l.at(-1),
    d = town ? D(x, z, town.x, town.z) : 0;
  if (l.length > 1 && d > 48 && d < 200)
    l.push([town.x + ((x - town.x) * 46) / d, town.z + ((z - town.z) * 46) / d]);
  return l;
}

function tile(i, j) {
  const key = i + ',' + j;
  let l = tiles.get(key);
  if (l) return l;
  if (tiles.size > 6000) tiles.clear();
  l = sites.filter(
    o =>
      Math.abs(o.x - (i + 0.5) * TILE) < o.R + TILE / 2 && Math.abs(o.z - (j + 0.5) * TILE) < o.R + TILE / 2,
  );
  if (!l.length) l = NONE;
  tiles.set(key, l);
  return l;
}
// The hamlets that reach into a square.
export const near = (x, z, size) =>
  sites.filter(o => o.x > x - o.R && o.x < x + size + o.R && o.z > z - o.R && o.z < z + size + o.R);
// Kept clear of stones, dead wood and whatever else lies about: the green, the homesteads and the fields.
export const tidy = (x, z) =>
  tile(Math.floor(x / TILE), Math.floor(z / TILE)).some(
    o =>
      D(o.x, o.z, x, z) < 11 ||
      D(o.x + o.well[0], o.z + o.well[1], x, z) < 5 ||
      o.trod.some(s => seg(s, x, z) < 4) ||
      o.plots.some(p => D(p.mx, p.mz, x, z) < 13) ||
      o.fields.some(f => D(o.x + f.x, o.z + f.z, x, z) < Math.hypot(f.w, f.d)),
  );
export function stood(x, z, h) {
  G.clear = G.worn = G.dug = G.green = 0;
  if (!sites.length) return h;
  const i = Math.floor(x / TILE),
    j = Math.floor(z / TILE);
  if (i !== ti || j !== tj) {
    now = tile(i, j);
    ti = i;
    tj = j;
  }
  if (now === NONE) return h;
  for (const o of now) {
    const dx = x - o.x,
      dz = z - o.z,
      d = Math.hypot(dx, dz);
    if (d > o.R) continue;
    let r = 99;
    for (const s of o.near) r = Math.min(r, seg(s, x, z));
    // how far outside what they use: the ground is theirs in the shape of that, and no circle
    let e = d - 9,
      lane = 99;
    for (const s of o.trod) lane = Math.min(lane, seg(s, x, z));
    e = Math.min(e, lane - 6);
    for (const p of o.plots) e = Math.min(e, D(p.mx, p.mz, x, z) - 12);
    for (const f of o.fields) e = Math.min(e, D(o.x + f.x, o.z + f.z, x, z) - 0.4 * Math.hypot(f.w, f.d));
    const k = (1 - smooth(4, 29, e)) * smooth(2.5, 15, r),
      y = o.y + o.gx * dx + o.gz * dz;
    h = lerp(h, y + 0.16 * (h - y), k);
    const n = noise(x / 5, z / 5, 1611);
    G.clear = Math.max(G.clear, 1 - smooth(5, 20, e + 5 * n + 9 * noise(x / 19, z / 19, 1614)));
    let worn = Math.max(
        1 - smooth(4.2, 8.5, d + 3.2 * n),
        0.92 * (1 - smooth(0.7, 2.3, lane + 0.9 * n)),
        0.95 * (1 - smooth(1.4, 3.6, D(o.x + o.well[0], o.z + o.well[1], x, z) + 0.9 * n)),
      ),
      dug = 0;
    for (const p of o.plots) {
      if (o.gone?.[p.i]) continue; // nobody has built there yet
      const [u, v] = back(p, x, z);
      if (Math.abs(u) > 12 || v < -16 || v > 14) continue;
      worn = Math.max(
        worn,
        0.9 *
          (1 -
            smooth(
              1.2,
              2.6,
              Math.hypot(Math.max(0, Math.abs(u) - p.w / 2), Math.max(0, Math.abs(v + 0.6) - p.d / 2)) +
                0.8 * n,
            )),
      ); // round the house
      if (v < 0 && v > -6) worn = Math.max(worn, 0.85 * smooth(1.25, 0.45, Math.abs(u) + 0.4 * n)); // before the door
      if (!p.hall) {
        const e = Math.min(
          1.5 + 0.75 + 2.2 - Math.abs(u + 1.9),
          o.estate ? 2.1 - Math.abs(v - 5.6) : 4 - Math.abs(v - 7.65),
        );
        dug = Math.max(dug, smooth(0, 0.5, e + 0.2 * n));
        worn = Math.max(
          worn,
          0.8 * smooth(0, 0.6, Math.min(PEN.w / 2 - Math.abs(u - PEN.x), PEN.d / 2 - Math.abs(v - PEN.z))),
        );
      }
    }
    for (const f of o.fields) {
      const [a, b] = within(f, dx - f.x, dz - f.z),
        deep = depth(f, a, b);
      if (deep > 0) dug = Math.max(dug, smooth(0, 1.2, deep + 0.5 * n) * balk(f, a));
      if (o.dry && deep > -5) G.green = Math.max(G.green, smooth(-5, 0, deep));
    }
    G.worn = Math.max(G.worn, worn * (1 - dug));
    G.dug = Math.max(G.dug, dug);
    if (o.dry)
      G.green = Math.max(
        G.green,
        0.95 * dug,
        0.75 * (1 - smooth(-2, 9, e + 7 * noise(x / 13, z / 13, 1612))),
      );
  }
  return h;
}
// The point a house's own frame calls (u, v), and its height there.
export const inside = (o, p, x, z) => back(p, x, z);
