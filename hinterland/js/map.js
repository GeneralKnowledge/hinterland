// The ground of the whole map: the four games' own grounds, run into each other at the borders, with the lake and the roads between them.
import './lands.js';
import { where } from 'base/where.js';
import { isle } from './isle/kept.js';
import { noise, smooth, lerp } from 'base/random.js';
import { Lanes, far } from 'base/lanes.js';
import { Treads } from 'base/treads.js';
import { wind, around } from 'base/winding.js';
import * as erg from 'desert/js/world.js';
import * as ashlar from 'ashlar/js/land.js';
import * as verdure from 'valley/js/land.js';
import * as weald from 'weald/js/land.js';
import {
  gateX as sandX,
  gateZ as sandZ,
  mine as realmAt,
  realm,
  realmsNear,
  raw as dunes,
  SIZE as REALM,
} from 'ashlar/js/realm.js';
import { gateX as woodX, gateZ as woodZ, mine as shireAt, shire, shiresNear, raw as hills, rough, SIZE as SHIRE } from 'weald/js/shire.js'; // prettier-ignore
import { out as dune } from 'base/dunes.js';
import { spots } from 'valley/js/folk.js';
import { Gathered, crowds } from 'base/gathered.js';
import { found as city } from './cities.js';
import { shares, reach, bend, LAKE, RING, CITIES, ERG, ASHLAR, VERDURE, WEALD, HOME } from './lands.js';
import { lived, pond, L as lone, ask } from './lone.js';
import { stood, G as stead, sites } from './steading.js';
import { lodged } from './crossings.js';
import { dammed, held } from './beavers/pond.js';
import { sunk, pool, G as spring } from './oasis.js';
import { cut, cutting } from './caves/where.js';
import { carve, touched, reaches, sea, edges, HAVEN } from './coast.js';

// out.hue: above 0 how thick the wood is; below 0 there is sand, all of it from -1 on, and beyond that how red it is.
// out.rock: as each land has it.
export const out = { h: 0, rock: 0, hue: 0 },
  clock = { T: 0 }, // T: the moment the old desert's dunes are drawn for, as dunesOn() has it
  // The dunes stay where they are. Their crests go a hand's breadth or two one way and back again within three days, so that the sand is never quite as it was, and
  // the ground hardly ever has to be worked out anew. day: of the game → the T dunes.js wants, for which a day would carry the smaller ones twenty metres on.
  dunesOn = day => 0.02 * Math.sin((day * 2 * Math.PI) / 3);
LAKE.y = verdure.level(LAKE.z - 200);
function valley(x, z) {
  let h = verdure.own(x, z);
  const o = verdure.out,
    d = Math.hypot(x - LAKE.x, z - LAKE.z);
  if (d > LAKE.r + 260) return h;
  const e = d + 26 * noise(x / 95, z / 95, 711) + 6 * noise(x / 21, z / 21, 712),
    r = LAKE.r,
    k = 1 - smooth(r + 14, r + 190, e);
  if (k > 0 && o.rock > -0.3) h = lerp(h, LAKE.y + 0.7 + 0.022 * Math.max(0, e - r), k);
  if (e < r + 9) {
    h = lerp(h, LAKE.y - 0.4 - 7 * smooth(r - 2, r * 0.35, e), smooth(r + 8, r - 3, e));
    const wet = smooth(r + 9, r - 1, e);
    o.rock = Math.min(o.rock, 0) * (1 - wet) - wet;
  }
  o.hue *= smooth(r + 10, r + 70, e);
  return (o.h = h);
}
// On the island (js/isle/) the forest thins out towards the heights, and rock comes through.
const I = isle.ground;
function dress(o, x, z) {
  const { trees, bare } = I.dress(x, z);
  o.hue *= trees;
  if (o.rock > -0.05) o.rock = Math.max(o.rock, bare > 0.12 ? bare : 0);
}
const S = { h: 0, rock: 0, wood: 0, sand: 0, red: 0, vale: 0 };
// The land without the roads that join one part to another.
function land(x, z, T) {
  const w = [...shares(x, z)];
  let h = 0,
    rock = 0,
    wood = 0,
    red = 0;
  const s = w[ERG] + w[ASHLAR];
  if (w[ERG] > 0) {
    h += w[ERG] * erg.own(x, z, T);
    rock += w[ERG] * erg.out.rock;
    red += w[ERG] * erg.out.hue;
  }
  if (w[ASHLAR] > 0) {
    h += w[ASHLAR] * ashlar.own(x, z);
    rock += w[ASHLAR] * ashlar.out.rock;
    red += w[ASHLAR] * ashlar.out.hue;
  }
  if (w[VERDURE] > 0) {
    h += w[VERDURE] * valley(x, z);
    rock += w[VERDURE] * verdure.out.rock;
    wood += w[VERDURE] * verdure.out.hue;
  }
  if (w[WEALD] > 0) {
    h += w[WEALD] * weald.own(x, z);
    if (I) dress(weald.out, x, z);
    rock += w[WEALD] * weald.out.rock;
    wood += w[WEALD] * weald.out.hue;
  }
  S.h = h;
  S.vale = w[VERDURE];
  S.rock = rock;
  S.wood = s < 1 ? wood / (1 - s) : 0;
  S.red = s > 0 ? red / s : 0;
  S.sand = s;
  if (touched(x, z)) coastal(x, z);
  return S;
}
// Where the sea has been at work (coast.js).
function coastal(x, z) {
  const c = carve(x, z, S.h);
  if (!c) return;
  const k = smooth(420, 260, c.c);
  S.h = c.h;
  S.rock = lerp(S.rock, c.rock, k);
  S.wood *= c.wood;
  S.red *= 1 - c.sand;
  S.sand = Math.max(S.sand, c.sand);
}

// ------------------------------------------------------------------ the roads between
// Out of the valley and round the lake: one way into the forest, one to the towns in the sand, and one to where the old desert has covered it.
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// The land as whoever first walked there found it, and how hard going it is (base/winding.js). Not own() of the forest: that asks where marshes
// are, and those are only looked for when the roads are known.
const W = { hard: 0 },
  gone = new Set(); // where one of the roads of this file goes already, the next one keeps to it
function found(x, z) {
  const w = [...shares(x, z)];
  let h = 0,
    c = 0;
  if (w[ERG] > 0) {
    h += w[ERG] * erg.own(x, z, 0);
    c += w[ERG] * 2.5 * Math.max(0, erg.out.rock - 0.4);
  }
  if (w[ASHLAR] > 0) {
    h += w[ASHLAR] * dunes(x, z);
    c += w[ASHLAR] * 2.5 * Math.max(0, dune.rock - 0.4);
  }
  if (w[VERDURE] > 0) {
    h += w[VERDURE] * valley(x, z);
    c += w[VERDURE] * (0.9 * verdure.out.hue + 3 * Math.max(0, verdure.out.rock - 0.4));
    if (w[VERDURE] > 0.5 && Math.abs(x - verdure.river(z)) < verdure.half(z) + 9 && z < LAKE.z) c += 25;
  }
  if (w[WEALD] > 0) {
    h += w[WEALD] * hills(x, z);
    c += w[WEALD] * rough(x, z, true);
  }
  if (I && (touched(x, z) ? reaches(x, z) : I.lake(x, z) > h - 1)) c += 25;
  W.hard = c;
  return h;
}
// The two cities lie on the ground as it is there (cities.js). Their roads leave towards whoever lives round them: the first to the other city, and
// then one to every place that is not already on the way to a nearer one.
const SITES = new Map(
    CITIES.map(C => {
      const { places } = C === CITIES[0] ? realm(...HOME.realm) : shire(...HOME.shire),
        to =
          C === CITIES[0]
            ? sandZ(...HOME.realm)
            : { x: woodZ(...HOME.shire).x + 330, z: woodZ(...HOME.shire).z - 60 },
        turn = o => Math.atan2(o.z - C.z, o.x - C.x),
        roads = [turn(to)];
      for (const p of places
        .filter(p => !p.old && D(p, C) > 500 && D(p, C) < 4000)
        .sort((a, b) => D(a, C) - D(b, C)))
        if (roads.length < 4 && roads.every(a => Math.cos(a - turn(p)) < 0.55)) roads.push(turn(p));
      return [C, city(C, (x, z) => land(x, z, 0).h, roads)];
    }),
  ),
  gateway = (c, i, by = 0) => {
    const { x, z, out } = SITES.get(c).plan.ends[i];
    return [c.x + x + Math.cos(out) * by, c.z + z + Math.sin(out) * by];
  }; // where the ith of its roads begins
const KEEP = around([{ ...LAKE, r: LAKE.r + 34 }, { ...RING, r: RING.wide + 8 }, ...CITIES.map(c => ({ ...c, r: SITES.get(c).most + 26 }))], 25); // prettier-ignore
// A road by way of some points, each [x, z] or [x, z, true]: there it really goes, because another one begins there; near the others it goes as people
// found it easiest. free: how much it winds; a king's road was laid out, and does so least. head, tail: what is joined to it as it is.
function line(use, { free = 1, head = [], tail = [], trodden = gone }, ...p) {
  const xs = p.map(q => q[0]),
    zs = p.map(q => q[1]),
    x = (Math.min(...xs) + Math.max(...xs)) / 2,
    z = (Math.min(...zs) + Math.max(...zs)) / 2,
    r = Math.max(...xs) - x + Math.max(...zs) - z + 200,
    set = [...realmsNear(x, z, r), ...shiresNear(x, z, r)],
    ends = [p[0], p.at(-1)],
    old = around(
      set.flatMap(o => o.ruins).filter(q => !ends.some(e => Math.hypot(e[0] - q.x, e[1] - q.z) < 60)).map(q => ({ x: q.x, z: q.z, r: q.hidden ? 62 : (q.r ?? 12) + 7 }))), // prettier-ignore
    homes = around(
      set.flatMap(o => o.places).filter(q => !ends.some(e => Math.hypot(e[0] - q.x, e[1] - q.z) < 130)).map(q => ({ x: q.x, z: q.z, r: 78 })), 4), // prettier-ignore
    hard = (x, z) => W.hard + KEEP(x, z) + old(x, z) + homes(x, z),
    way = [[...p[0].slice(0, 2)]];
  let leg = [p[0]];
  for (const q of p.slice(1)) {
    leg.push(q);
    if (!q[2] && q !== p.at(-1)) continue;
    way.push(...wind(leg.map(o => o.slice(0, 2)), { height: found, hard, free, wide: free < 0.5 ? 70 : 170, step: 18, trodden }).slice(1)); // prettier-ignore
    leg = [q];
  }
  const all = [...head, ...way, ...tail];
  return { a: { x: all[0][0], z: all[0][1] }, b: { x: all.at(-1)[0], z: all.at(-1)[1] }, way: all, use };
}
// Over open country, as whoever knows the wood goes: [[x, z], ...] from a to b, round old trees, thick wood, ruins, places and deep water.
export const over = (a, b) => line(1, { trodden: null }, a, b).way;
// From a gate on inwards along its own country's road, as far as that country still shares the ground with another.
function inward(o, land, g) {
  const l = o.lines.find(l => Math.hypot(l.b.x - g.x, l.b.z - g.z) < 1);
  if (!l) return [];
  const w = [...l.way].reverse(),
    n = w.findIndex(q => shares(q[0], q[1])[land] > 0.995);
  return w.slice(1, n < 0 ? 2 : n + 2);
}
const g = o => [o.x, o.z],
  E = (z, d) => [verdure.river(z) + verdure.half(z) + d, z],
  fork = [LAKE.x + 262, LAKE.z - 40],
  toSand = g(sandZ(...HOME.realm)),
  toWood = g(woodZ(...HOME.shire));
// The King's Road joins the two cities, and from their other gates there are roads to whoever lives nearest on that side.
const [SAND, WOOD] = CITIES;
function cityRoads(C, { places, set }) {
  const l = [];
  set.roam.solid.push([C.x, C.z, SITES.get(C).most + 14]);
  const { ends } = SITES.get(C).plan;
  for (let i = 1; i < ends.length; i++) {
    const { out } = ends[i],
      x = Math.cos(out),
      z = Math.sin(out),
      at = gateway(C, i, 40);
    let b = null,
      e = 0;
    for (const p of places) {
      if (p.old) continue;
      const u = p.x - C.x,
        v = p.z - C.z,
        d = Math.hypot(u, v),
        c = (u * x + v * z) / d,
        k = c / (300 + d);
      if (d > 500 && c > 0.45 && k > e) {
        e = k;
        b = p;
      }
    }
    if (b)
      l.push(
        line(
          0.7,
          { head: [gateway(C, i)] },
          at,
          [lerp(at[0], b.x, 0.5) + 60 * z, lerp(at[1], b.z, 0.5) + 60 * x],
          [b.x - 50 * Math.sign(b.x - C.x), b.z],
        ),
      );
  }
  return l;
}
// On the island the two cities lie some thirty kilometres apart, and people have worn the way between them already. What the valley, the harbour and the
// towns by the cities need is joined to it where it passes nearest.
function islands() {
  const at = c => gateway(c, 0, 30),
    laid = (use, way, king) => ({
      a: { x: way[0][0], z: way[0][1] },
      b: { x: way.at(-1)[0], z: way.at(-1)[1] },
      way,
      use,
      king,
    }),
    great = laid(0.85, [gateway(SAND, 0), ...I.path(at(SAND), at(WOOD)), gateway(WOOD, 0)], true),
    all = [great],
    join = (use, from, head = []) => {
      let b = null,
        e = 1e9;
      for (const l of all)
        for (const q of l.way)
          if (Math.hypot(q[0] - from[0], q[1] - from[1]) < e)
            ((e = Math.hypot(q[0] - from[0], q[1] - from[1])), (b = q));
      if (e > 60) all.push(laid(use, [...head, ...I.path(from, b)]));
    };
  join(0.8, [HAVEN.x + 150, HAVEN.z]);
  join(0.6, fork);
  join(0.7, toSand, inward(realm(...HOME.realm), ASHLAR, sandZ(...HOME.realm)).reverse());
  join(0.7, toWood, inward(shire(...HOME.shire), WEALD, woodZ(...HOME.shire)).reverse());
  return all;
}
export const FORK = fork,
  home = {
    lines: [
      line(0.9, {}, spots.mouth, E(1200, 62), E(1500, 66), E(1800, 74), [LAKE.x + 215, LAKE.z - 190], fork),
      ...(I
        ? islands()
        : [
            line(
              0.85,
              { tail: inward(realm(...HOME.realm), ASHLAR, sandZ(...HOME.realm)) },
              fork,
              [LAKE.x + 300, LAKE.z + 170, true],
              [LAKE.x + 420, LAKE.z + 460],
              [toSand[0] - 260, toSand[1] - 330],
              toSand,
            ),
            line(
              0.75,
              { tail: inward(shire(...HOME.shire), WEALD, woodZ(...HOME.shire)) },
              [LAKE.x + 300, LAKE.z + 170],
              [LAKE.x + 90, LAKE.z + 262],
              [LAKE.x - 190, LAKE.z + 300],
              [toWood[0] + 330, toWood[1] - 60, true],
              toWood,
            ),
            line(
              0.85,
              { free: 0.2, tail: [gateway(SAND, 0)] },
              toSand,
              [lerp(toSand[0], SAND.x, 0.5), 3420],
              gateway(SAND, 0, 30),
            ),
            line(
              0.85,
              { free: 0.2, tail: [gateway(WOOD, 0)] },
              [toWood[0] + 330, toWood[1] - 60],
              [lerp(toWood[0] + 330, WOOD.x + 330, 0.5), WOOD.z - 50],
              gateway(WOOD, 0, 30),
            ),
          ]),
      ...cityRoads(SAND, realm(...HOME.realm)),
      ...cityRoads(WOOD, shire(...HOME.shire)),
      ...(I ? [] : [line(0.4, {}, fork, [980, 1960], [1750, 1690], [2700, 1330], [3700, 900], [4900, 480])]),
    ],
  };
// Whether one of these roads comes within r: a marsh keeps clear of them.
const spans = home.lines.map(l => ({
  l,
  box: [Math.min(...l.way.map(q => q[0])), Math.min(...l.way.map(q => q[1])), Math.max(...l.way.map(q => q[0])), Math.max(...l.way.map(q => q[1]))], // prettier-ignore
}));
where.crossed = (x, z, r) =>
  spans.some(
    ({ l, box: b }) =>
      x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r &&
      l.way.some(q => Math.hypot(q[0] - x, q[1] - z) < r + 45),
  ); // prettier-ignore
// Where people of one land have their edge towards the other's, each gate is joined to the nearest one across the border.
const joined = new Map();
export function across(i, j) {
  const key = i + ',' + j,
    was = joined.get(key);
  if (was) return was;
  const lines = [],
    sides = [
      [i - 1, j, sandX(i, j)],
      [i + 1, j, sandX(i + 1, j)],
      [i, j - 1, sandZ(i, j)],
      [i, j + 1, sandZ(i, j + 1)],
    ];
  for (const [a, b, p] of sides) {
    if (realmAt(a, b)) continue;
    let best = null,
      d = 2300;
    const u = Math.floor(p.x / SHIRE),
      v = Math.floor(p.z / SHIRE);
    for (let m = u - 1; m <= u + 1; m++)
      for (let n = v - 1; n <= v + 1; n++)
        if (shireAt(m, n))
          for (const [c, e, q] of [
            [m - 1, n, woodX(m, n)],
            [m + 1, n, woodX(m + 1, n)],
            [m, n - 1, woodZ(m, n)],
            [m, n + 1, woodZ(m, n + 1)],
          ])
            if (!shireAt(c, e) && D(p, q) < d) {
              d = D(p, q);
              best = [q, m, n];
            }
    if (best) {
      const [q, m, n] = best;
      lines.push(
        line(
          0.7,
          {
            head: inward(realm(i, j), ASHLAR, p).reverse(),
            tail: inward(shire(m, n), WEALD, q),
            trodden: null,
          }, // the same whatever was asked before
          g(p),
          [lerp(p.x, q.x, 0.5) + 30, lerp(p.z, q.z, 0.5) - 30],
          g(q),
        ),
      );
    }
  }
  const o = { lines };
  if (joined.size > 400) joined.clear();
  joined.set(key, o);
  return o;
}
// A road across half the island is asked for in pieces, or every place would have to look at all of it.
const parts = I
    ? home.lines.flatMap(l => {
        const o = [];
        for (let i = 0; i < l.way.length - 1; i += 24) {
          const way = l.way.slice(i, i + 25),
            [u, v] = [way.map(q => q[0]), way.map(q => q[1])];
          o.push({
            lines: [{ a: { x: u[0], z: v[0] }, b: { x: u.at(-1), z: v.at(-1) }, way, use: l.use }],
            box: [Math.min(...u), Math.min(...v), Math.max(...u), Math.max(...v)],
          });
        }
        return o;
      })
    : [],
  crossed = new Set();
const CELL = 128;
for (const p of parts)
  for (const [x, z] of p.lines[0].way)
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++) crossed.add((Math.floor(x / CELL) + a) * 65536 + Math.floor(z / CELL) + b);
const links = new Lanes({
  raw: (x, z) => land(x, z, 0).h,
  near(x, z, r) {
    if (I) return parts.filter(({ box: b }) => x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r);
    const l = x > -3000 && x < 5600 && z > 700 && z < 6700 ? [home] : [];
    if (border(x, z, r + 2300))
      for (let i = Math.floor((x - r - 2300) / REALM); i <= Math.floor((x + r + 2300) / REALM); i++)
        for (let j = Math.floor((z - r - 2300) / REALM); j <= Math.floor((z + r + 2300) / REALM); j++)
          if (realmAt(i, j)) l.push(across(i, j));
    return l;
  },
});
const border = (x, z, r) => {
    const { U, V } = bend(x, z);
    r *= 1.9;
    return Math.abs(U - 12800 * Math.round(U / 12800)) < r || Math.abs(V - 12800 * Math.round(V / 12800)) < r;
  }, // bent as much as this, a border may be nearer than it counts
  linked = I
    ? (x, z) => crossed.has(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL))
    : (x, z) => border(x, z, 1300) || (x > -2700 && x < 5300 && z > 900 && z < 6500); // where any can be
export const linkWays = (x, z, r) => (linked(x, z) ? links.ways(x, z, r) : []);
export const linkRoad = (x, z) => (linked(x, z) ? links.road(x, z) : 99);
const L = { k: 0, worn: 0, off: 99 };
function road(x, z, h, sand) {
  // a height with the road worn into it
  L.worn = 0;
  L.off = 99;
  if (!linked(x, z)) return h;
  let best = 99,
    y = 0,
    use = 0;
  for (const p of links.at(x, z).ways) {
    const m = Math.max(0, Math.min(1, ((x - p.a[0]) * p.dx + (z - p.a[1]) * p.dz) * p.o)),
      d = Math.hypot(x - p.a[0] - p.dx * m, z - p.a[1] - p.dz * m);
    if (d < best) {
      best = d;
      y = p.y0 + p.dy * m;
      use = p.use;
    }
  }
  L.off = best;
  if (best > 20) return h;
  const n = noise(x / 5, z / 5, 713),
    k = smooth(2.1, 0.7, best + 0.7 * n) * (0.55 + 0.45 * use);
  L.worn = k;
  return lerp(h, y, 1 - smooth(2.4, 20, best)) - 0.09 * k;
}

// The level ground the storm circle stands on, swept bare: nothing grows there.
let pad = null;
const bare = { k: 0 };
function town(CITY, x, z, h) {
  // the ground of a city, which nothing grows on either
  const site = SITES.get(CITY),
    dx = x - CITY.x,
    dz = z - CITY.z,
    own = site.own(dx, dz);
  if (own <= 0) return h;
  bare.k = 1 - smooth(0, 1, site.outside(dx, dz) / 24 - 0.4 + 0.35 * noise(x / 14, z / 14, 717));
  bare.paved = site.outside(dx, dz) < 2;
  return lerp(h, CITY.y + site.y(dx, dz), own);
}
function level(x, z, h) {
  bare.k = 0;
  bare.paved = false;
  for (const c of CITIES)
    if (Math.abs(x - c.x) < c.wide && Math.abs(z - c.z) < c.wide) return town(c, x, z, h);
  const dx = x - RING.x,
    dz = z - RING.z;
  if (Math.abs(dx) > RING.wide || Math.abs(dz) > RING.wide) return h;
  const d = Math.hypot(dx, dz);
  if (d >= RING.wide) return h;
  if (pad === null) {
    pad = 0;
    for (let i = 0; i < 24; i++)
      pad += land(RING.x + Math.cos(i) * 5 * Math.sqrt(i), RING.z + Math.sin(i) * 5 * Math.sqrt(i), 0).h / 24;
  }
  bare.k = 1 - smooth(RING.flat, RING.flat + 22, d + 5 * noise(x / 9, z / 9, 717));
  return lerp(pad, h, smooth(RING.flat, RING.wide, d));
}
level(RING.x, RING.z, 0);

// ------------------------------------------------------------------ all of it
// Where feet have worn the ground: paths.js says who walked where. Wind smooths sand over sooner than anybody can wear it.
export const treads = new Treads();
export const today = { day: 0 };
// Where a wood has been cut down because people live there now: how much of it is gone, 0 to 1 (outsideview.js).
export const cleared = { at: null };
// What people have taken from the country round where they live (base/gathered.js): everybody who has a house. Those outside the gates come and go (outsideview.js).
// counted.of(id): how many live in a village or a city by now, as the book of towns has it (country.js).
export const counted = { of: () => null };
let citizens = null;
export const gathered = new Gathered((x, z, r) => {
  citizens ??= [...SITES].map(([c, s]) => ({ id: c.id, n: s.fill.houses.length, l: crowds(s.fill.houses.map(h => ({ x: c.x + h.x, z: c.z + h.z })), 50) })); // prettier-ignore
  const live = (land, p, houses) => ({
    x: p.x,
    z: p.z,
    people: counted.of(`${land}:${p.id}`) ?? 4.2 * houses,
  });
  return [
    ...shiresNear(x, z, r).flatMap(o => o.places.filter(p => p.folk).map(p => live('wood', p, p.plots))),
    ...verdure.lived.homes.map(h => live('vale', h, h.homes.filter(q => !q.out).length)),
    ...sites.map(o => ({ x: o.x, z: o.z, people: 5 })),
    ...citizens.flatMap(({ id, n, l }) => l.map(o => ({ ...o, people: (o.people * (counted.of(id) ?? 2 * n)) / n }))), // prettier-ignore
  ];
});
const feet = (x, z, rock) => {
  const k = rock > -0.05 && !far.on ? treads.at(x, z, today.day) : 0;
  if (!(k > 0)) return rock;
  const bare = k > 0.9 ? 0.25 : 0.19; // from there on not a blade is left
  return Math.max(rock, lerp(Math.min(rock, bare), bare, k));
};
export function sample(x, z, T = clock.T) {
  const s = land(x, z, T);
  let { h, rock, wood, sand } = s;
  const w0 = 1 - sand;
  h = road(x, z, h, sand);
  if (L.worn > 0) rock = lerp(rock, lerp(0.24, 0.13, sand), L.worn);
  if (L.off < 8) wood *= smooth(2, 7, L.off);
  if (sand <= 0) {
    const k = dry(x, z);
    out.hue = Math.max(0, k > 0 ? wood * thin(x, z, k) : wood);
  } // the trees thin out before the sand begins
  else {
    let q = sand;
    if (q < 1)
      q = smooth(
        0.12,
        0.88,
        q + (0.34 * noise(x / 58, z / 58, 714) + 0.16 * noise(x / 15, z / 15, 715)) * 4 * q * (1 - q),
      );
    const red = Math.max(0, Math.min(1, s.red));
    out.hue = wood * thin(x, z, 0.5) * (1 - smooth(0, 0.3, q)) - q * (1 + red * q);
  }
  const doors = cleared.at?.(x, z) ?? 0;
  if (doors > 0) {
    if (out.hue > 0) out.hue *= 1 - doors;
    // between the huts it is mostly mud
    if (sand < 0.5 && rock > -0.05) rock = Math.max(rock, 0.2 * smooth(0.4, 0.75, 0.5 + 0.5 * noise(x / 7, z / 7, 2403) + 0.8 * (doors - 0.65))); // prettier-ignore
  }
  if (out.hue > 0 && !far.on) {
    // light comes in where trees were cut, and where most go for wood every day the earth is trodden in patches
    const k = gathered.at(x, z);
    if (k > 0) {
      out.hue *= 1 - 0.75 * k;
      if (k > 0.3 && rock > -0.05)
        rock = Math.max(
          rock,
          0.2 * smooth(0.42, 0.72, 0.5 + 0.5 * noise(x / 11, z / 11, 2402) + 0.6 * (k - 0.62)),
        );
    }
  }
  h = level(x, z, h);
  if (bare.k > 0) {
    if (out.hue > 0) out.hue *= 1 - bare.k;
    rock = lerp(rock, bare.paved ? 0.32 : 0.13, bare.k);
  }
  if (w0 > 0) {
    h = lived(x, z, h);
    if (lone.worn > 0 && rock > -0.05) rock = lerp(rock, 0.24, lone.worn);
    if (lone.wet > 0) rock = Math.min(rock, -lone.wet);
    if (out.hue > 0) out.hue *= 1 - lone.clear;
    out.rock = rock;
    h = dammed(out, x, z, h);
    rock = out.rock;
    if (s.vale > 0.99) h = opened(out, x, z, h);
  }
  h = lodged(x, z, stood(x, z, h), stead);
  if (sand > 0.9) h = sunk(x, z, h);
  else spring.green = 0;
  out.rock = sand < 0.5 ? feet(x, z, rock) : rock;
  if (spring.green > 0) watered(out);
  if (stead.clear > 0) worked(out);
  return (out.h = h);
}
// Where water comes up in the sand.
function watered(o) {
  o.hue = lerp(o.hue, 0.03, spring.green);
  o.rock = spring.wet > 0 ? -spring.wet : o.rock * (1 - spring.green);
}
// Before the mouth of a cave: level ground, and nothing growing in the way.
function opened(o, x, z, h) {
  h = cut(x, z, h);
  if (cutting.bare > 0) {
    if (o.hue > 0) o.hue *= 1 - cutting.bare;
  }
  return h;
}
// Where a few families have cleared and dug the ground, and carried water to it where it was sand.
function worked(o) {
  if (o.hue > 0) o.hue *= 1 - stead.clear;
  else if (stead.green > 0) o.hue = lerp(o.hue, -0.1, stead.green);
  if (o.rock > -0.05) o.rock = lerp(lerp(o.rock, 0.24, stead.worn), 0.16, stead.dug);
}
const dry = (x, z) => {
    const d = reach(x, z);
    return d[ERG] + d[ASHLAR];
  },
  thin = (x, z, k) =>
    1 - smooth(0.03, 0.42, k) * (0.72 + 0.28 * smooth(-0.2, 0.3, noise(x / 85, z / 85, 716)));
// One land's own height, told what the ground really is there: where another land or a road runs into it, theirs counts too.
where.over = (game, x, z, h, T) => {
  const w = [...shares(x, z)],
    g = game === 'erg' ? ERG : game === 'ashlar' ? ASHLAR : game === 'verdure' ? VERDURE : WEALD,
    near = g === VERDURE && z > LAKE.z - 700;
  const o = g < 2 ? erg.out : g === VERDURE ? verdure.out : weald.out;
  if (I && g === WEALD) dress(o, x, z);
  if (touched(x, z) && carve(x, z, h)) return (o.h = beside(o, x, z, T));
  if (w[g] >= 1 && !near && !linked(x, z)) return home1(o, x, z, h, g);
  const { rock, hue } = o;
  let y = h;
  if (w[g] < 1 || near) y = land(x, z, T ?? clock.T).h;
  y = road(x, z, y, w[ERG] + w[ASHLAR]);
  if (!near) {
    o.rock = rock;
    o.hue = hue;
  }
  if (g > 1) {
    o.hue *= smooth(2, 7, L.off) * thin(x, z, dry(x, z));
    if (L.worn > 0) o.rock = lerp(o.rock, 0.24, L.worn);
  }
  y = level(x, z, y);
  if (bare.k > 0) {
    if (o.hue > 0) o.hue *= 1 - bare.k;
    if (!near) o.rock = lerp(o.rock, bare.paved ? 0.32 : 0.13, bare.k);
  }
  return (o.h = home1(o, x, z, y, g));
};
// By the sea every land asks for the whole ground.
function beside(o, x, z, T) {
  const h = sample(x, z, T);
  o.rock = out.rock;
  o.hue = out.hue;
  return h;
}
// Where somebody lives alone, in the woods or by a lake.
function home1(o, x, z, y, g) {
  if (g < 2) {
    y = lodged(x, z, stood(x, z, y), stead);
    if (g === ERG) return y;
    y = sunk(x, z, y);
    if (spring.green > 0) watered(o);
    return y;
  }
  y = lived(x, z, y);
  if (lone.worn > 0 && o.rock > -0.05) o.rock = lerp(o.rock, 0.24, lone.worn);
  if (lone.wet > 0) o.rock = Math.min(o.rock, -lone.wet);
  if (lone.clear > 0 && o.hue > 0) o.hue *= 1 - lone.clear;
  y = g === VERDURE ? opened(o, x, z, y) : dammed(o, x, z, y);
  y = lodged(x, z, stood(x, z, y), stead);
  o.rock = feet(x, z, o.rock);
  if (stead.clear > 0) worked(o);
  return y;
}
// The ground before they came, for whoever is looking for a place to live.
const before = (x, z) => level(x, z, road(x, z, land(x, z, 0).h, S.sand));
Object.assign(ask, {
  ground: before,
  wood: (x, z) => {
    land(x, z, 0);
    return S.sand > 0 ? 0 : S.wood;
  },
  water: (x, z) => water(x, z),
  road: (x, z) => {
    const w = [...shares(x, z)];
    return Math.min(
      linkRoad(x, z),
      w[WEALD] > 0 ? weald.road(x, z) : 99,
      w[VERDURE] > 0 ? verdure.lived.road(x, z) : 99,
    );
  },
  ways: (x, z, r) => weald.waysNear(x, z, r).concat(linkWays(x, z, r)),
  apart: (x, z) =>
    Math.min(
      Math.hypot(x - RING.x, z - RING.z) - RING.wide,
      ...CITIES.map(c => Math.hypot(x - c.x, z - c.z) - c.wide),
    ),
});
export function water(x, z) {
  if (reaches(x, z)) return sea.y;
  for (const [c, site] of SITES)
    if (Math.abs(x - c.x) < 350 && Math.abs(z - c.z) < 350) {
      const y = site.water(x - c.x, z - c.z);
      if (y !== null) return c.y + y;
    }
  const w = shares(x, z);
  if (I && w[VERDURE] <= 0.5) {
    const y = I.lake(x, z);
    if (y > -1e8 && I.raw(x, z) < y + 1) return y;
    if (w[WEALD] <= 0.99) {
      const b = I.stream(x, z);
      if (b && b.d < b.w + 1) return b.level;
    }
  }
  if (w[VERDURE] > 0.5) {
    const d = Math.hypot(x - LAKE.x, z - LAKE.z);
    if (d < LAKE.r + 45) return LAKE.y;
    return verdure.water(x, z);
  }
  if (w[WEALD] > 0.99) return pond(x, z) ?? held(x, z) ?? weald.water(x, z);
  if (w[ASHLAR] > 0.9) return pool(x, z);
  return -Infinity;
}
// How deep the water is there, less than 0 on dry land.
export const deep = (x, z) => water(x, z) - sample(x, z);
sea.near = edges((x, z) => sample(x, z));
