// Where those live who live by themselves: fishermen round every lake, hunters off in the woods with a path of their own to the road, a healer,
// charcoal burners, and the mills outside the villages, by wind or by water (millpond.js), with whoever keeps them.
// Only where, and how the ground is there: outskirts.js builds them and says what they do all day. The ground asks this file (map.js), and
// this file asks the ground as it was before anybody lived there, through `ask`, so neither has to wait for the other.
import { far } from 'base/lanes.js';
import { hash, noise, smooth, lerp } from 'base/random.js';
import { WIND } from 'base/dunes.js';
import {
  shire,
  mereOf,
  mere,
  fen,
  shireAt as mine,
  brook,
  SHIRE as SIZE,
  LAKE,
  ASHCOTE,
  BIRCHHOLT,
  HOME,
} from './land.js';
import { YARD, CHURCH } from 'base/graves.js';
import { millpond, basin, held } from './millpond.js';

export const ask = { ground: null, water: null, road: null, ways: null, wood: null, apart: null }; // map.js fills this in
const D = (a, b, x, z) => Math.hypot(a - x, b - z),
  dry = (x, z, by = 0.45) => ask.ground(x, z) > ask.water(x, z) + by;

// A place on the shore of a lake { x, z, y, r }, looking for one from angle a on: how far from the middle the water ends, and room for a hut behind it.
function shore(l, a, k, taken) {
  for (let t = 0; t < 40; t++) {
    const b = a + 0.11 * t * (t % 2 ? 1 : -1),
      c = Math.cos(b),
      s = Math.sin(b);
    let R = l.r * 0.45;
    while (R < l.r * 2 && ask.ground(l.x + c * R, l.z + s * R) < l.y) R += 0.5;
    if (R > l.r * 1.9) continue;
    const back = 6.5,
      x = l.x + c * (R + back),
      z = l.z + s * (R + back),
      y = ask.ground(x, z);
    if (y < l.y + 0.45 || y > l.y + 2.6 || ask.road(x, z) < 13 || taken.some(o => D(o.x, o.z, x, z) < 70))
      continue;
    let ok = true;
    for (let q = 0; q < 8 && ok; q++) {
      const X = x + 6 * Math.cos(q * 0.785),
        Z = z + 6 * Math.sin(q * 0.785),
        e = (X - x) * c + (Z - z) * s;
      if (e > -1 && (!dry(X, Z, 0.3) || Math.abs(ask.ground(X, Z) - y) > 1.5)) ok = false;
    }
    if (!ok) continue;
    for (let q = 4; q < 15 && ok; q += 2)
      if (ask.ground(l.x + c * (R - q), l.z + s * (R - q)) > l.y - 0.2) ok = false;
    if (!ok) continue; // water all the way out along the landing stage
    return {
      id: `fish ${l.id} ${k}`,
      kind: 'fish',
      x,
      z,
      y,
      yaw: Math.atan2(c, s),
      shore: back,
      level: l.y,
      lake: l,
      k: Math.floor(1e4 * hash(Math.round(x), Math.round(z), 1401)),
      clear: 11,
      trod: 5,
      flat: 0,
      trail: null,
    };
  }
  return null;
}
const first = { ...LAKE, id: 'lake' };
let round = null;
// Two friends who came to the south shore with an axe and a kettle: lads.js has their story.
const LADS = { x: 90, z: 2340 };
export const byLake = () => {
  if (!round) {
    first.y = LAKE.y;
    round = [];
    const y = ask.ground(LADS.x, LADS.z);
    round.push({
      id: 'lads',
      kind: 'lads',
      ...LADS,
      y,
      yaw: 0,
      shore: 6.6,
      level: LAKE.y,
      lake: first,
      k: 7,
      clear: 21,
      trod: 4.5,
      flat: 0,
      trail: null,
    });
    for (const [k, a] of [-0.62, 2.35, 3.5, 1.05].entries()) {
      const o = shore(first, a, k, round);
      if (o) round.push(o);
    }
  }
  return round;
};

// In the mountains north-east of the valley, above the trees' edge and a walk away from where wild goats graze (ibex.js): a stone hut on a level spot, and the
// way up to it, found by going only where a person can. Nobody lives in it yet.
const WAY_UP = [[752, 998], [704, 986], [656, 986], [644, 998], [668, 950], [668, 902], [620, 866], [596, 854], [596, 806], [596, 770], [548, 818], [500, 866], [476, 890]]; // prettier-ignore
let high = null;
const byGoats = () => {
  if (!high && ask.ground) {
    const [x, z] = WAY_UP[0],
      y = ask.ground(x, z);
    high = [{ id: 'crag 0', kind: 'crag', x, z, y, yaw: 1.1, k: 41, clear: 12, trod: 5, flat: 6.5, firm: true, trail: WAY_UP }]; // prettier-ignore
  }
  return high ?? [];
};

// The hut of whoever heals people, in the woods outside Birchholt: near enough to be fetched, far enough to be let alone. The way there has to be dry.
const NEAR = BIRCHHOLT;
function apart(o, l) {
  const t = o.places.find(p => p.id === NEAR);
  let best = null,
    worth = 0;
  for (let i = 0; t && i < 260; i++) {
    const a = 6.283 * hash(i, 3, 1421),
      d = 170 + 210 * hash(i, 4, 1421),
      x = t.x + Math.cos(a) * d,
      z = t.z + Math.sin(a) * d,
      wood = ask.wood(x, z);
    if (wood < 0.6 || ask.road(x, z) < 38 || brook(x, z).d < 22 || ask.apart(x, z) < 60) continue;
    if (o.places.some(p => D(p.x, p.z, x, z) < 165) || o.ruins.some(q => D(q.x, q.z, x, z) < q.r + 35))
      continue;
    if (l.some(e => D(e.x, e.z, x, z) < 110)) continue;
    const { m: at, e } = mere(x, z);
    if (at && e < at.r + 30) continue;
    const y = ask.ground(x, z);
    let rough = 0;
    for (let q = 0; q < 8; q++)
      rough = Math.max(
        rough,
        Math.abs(ask.ground(x + 9 * Math.cos(q * 0.785), z + 9 * Math.sin(q * 0.785)) - y),
      );
    if (rough > 2.4) continue;
    let ok = true,
      was = y;
    for (let u = 5; u < d - 30 && ok; u += 5) {
      const X = x - Math.cos(a) * u,
        Z = z - Math.sin(a) * u,
        v = ask.ground(X, Z);
      if (!dry(X, Z, 0.15) || Math.abs(v - was) > 3.4) ok = false;
      was = v;
    }
    const v = wood + 0.3 * hash(i, 5, 1421) - 0.15 * rough;
    if (ok && v > worth) [best, worth] = [{ x, z, y }, v];
  }
  if (!best) return null;
  const c = {
    id: 'heal ' + NEAR,
    kind: 'heal',
    ...best,
    yaw: Math.atan2(best.x - t.x, best.z - t.z) + 0.35,
    k: Math.floor(1e4 * hash(Math.round(best.x), Math.round(best.z), 1422)),
    clear: 12,
    trod: 5,
    flat: 8,
    trail: null,
  };
  trail(c);
  return c;
}
let home;
// Where it stands, or null where the ground is not known.
export function hut() {
  if (home === undefined && ask.ground) home = within(...HOME.shire).find(o => o.kind === 'heal') ?? null;
  return home ?? null;
}
// The churchyard of one of the two places whose people have names (village.js): beside the clearing, off the fields and the roads, its gate towards the nearest
// road. x, z: the middle of the yard; `clear` and `flat` are for the whole of it.
const YARDS = [BIRCHHOLT, ASHCOTE],
  HALF = [YARD.wide / 2, YARD.deep / 2];
function churchyard(o, id, l) {
  const t = o.places.find(p => p.id === id);
  let best = null,
    worth = -1e9;
  for (let i = 0; t && i < 420; i++) {
    const a = 6.283 * hash(i, 3, 1431),
      d = 66 + 40 * hash(i, 4, 1431),
      x = t.x + Math.cos(a) * d,
      z = t.z + Math.sin(a) * d,
      way = ask.road(x, z);
    if (way < 25 || brook(x, z).d < 32 || ask.apart(x, z) < 40) continue;
    if (o.places.some(p => p !== t && D(p.x, p.z, x, z) < 120)) continue;
    if (o.ruins.some(q => D(q.x, q.z, x, z) < q.r + 26) || l.some(e => D(e.x, e.z, x, z) < 60)) continue;
    const { m: at, e } = mere(x, z);
    if (at && e < at.r + 28) continue;
    if (
      t.fields.some(f => {
        const u = x - t.x - f.x,
          v = z - t.z - f.z;
        return Math.abs(u * f.c - v * f.s) < f.w + 19 && Math.abs(u * f.s + v * f.c) < f.d + 19;
      })
    )
      continue;
    const y = ask.ground(x, z);
    let rough = 0;
    for (let q = 0; q < 12; q++)
      rough = Math.max(
        rough,
        Math.abs(ask.ground(x + 19 * Math.cos(q * 0.5236), z + 19 * Math.sin(q * 0.5236)) - y),
      );
    const v = -rough - 0.04 * d - 0.02 * way;
    if (rough < 4.5 && v > worth) [best, worth] = [{ x, z, y }, v];
  }
  if (!best) return null;
  const c = {
    id: 'yard ' + id,
    kind: 'yard',
    of: id,
    ...best,
    yaw: Math.atan2(best.x - t.x, best.z - t.z),
    k: Math.floor(1e4 * hash(Math.round(best.x), Math.round(best.z), 1432)),
    clear: 25,
    trod: 0,
    flat: 20,
    trail: null,
    church: id === YARDS[0], // whether the ground is worn for one: built() may say so later
  };
  trail(c, 0);
  if (c.trail) {
    // the path begins at the gate
    const v = -HALF[1] - 1,
      gate = [c.x + v * Math.sin(c.yaw), c.z + v * Math.cos(c.yaw)];
    c.trail = [gate, ...c.trail.filter(p => D(...p, c.x, c.z) > HALF[1] + 14)];
  }
  return c;
}
let grounds;
// Where they are, by place; one that has no room for it is left out.
export function churchyards() {
  if (!grounds && ask.ground) grounds = within(...HOME.shire).filter(o => o.kind === 'yard');
  return grounds ?? [];
}
// A church has been put up there.
export function built(o) {
  o.church = true;
  tiles.clear();
  tx = NaN;
}
// Is it in or right beside a churchyard? Nothing grows wild or is left lying there.
export const hallowed = (x, z, by = 1) =>
  churchyards().some(o => {
    const [u, v] = turned(o, x, z);
    return Math.abs(u) < HALF[0] + by && Math.abs(v) < HALF[1] + by;
  });
const turned = (o, x, z) => {
  const c = Math.cos(o.yaw),
    s = Math.sin(o.yaw);
  return [(x - o.x) * c - (z - o.z) * s, (x - o.x) * s + (z - o.z) * c];
};
const known = new Map();
function within(i, j) {
  const key = i + ',' + j;
  let l = known.get(key);
  if (l) return l;
  if (known.size > 500) known.clear();
  l = [];
  if (!mine(i, j)) {
    known.set(key, l);
    return l;
  }
  const o = shire(i, j),
    m = mereOf(i, j),
    n = `${i},${j}`;
  if (m) {
    const many = hash(i, j, 1402) < 0.12 ? 0 : m.r > 84 ? 2 : 1;
    for (let k = 0; k < many; k++) {
      const e = shore(m, 6.283 * hash(i, j, 1403 + k), n + ' ' + k, l);
      if (e) l.push(e);
    }
  }
  const want = 1 + (hash(i, j, 1405) < 0.65);
  for (let t = 0, k = 0; t < 60 && k < want; t++) {
    // a hunter wants thick wood, level ground, water not far off, and nobody
    const x = (i + 0.08 + 0.84 * hash(i * 61 + t, j, 1406)) * SIZE,
      z = (j + 0.08 + 0.84 * hash(i, j * 61 + t, 1407)) * SIZE,
      r = ask.road(x, z);
    if (
      r < 34 ||
      o.places.some(p => D(p.x, p.z, x, z) < 210) ||
      o.ruins.some(q => D(q.x, q.z, x, z) < q.r + 45) ||
      l.some(e => D(e.x, e.z, x, z) < 420) ||
      brook(x, z).d < 30 ||
      ask.apart(x, z) < 60
    )
      continue;
    {
      const { m: at, e } = mere(x, z);
      if (at && e < at.r + 45) continue;
      const { f, e: fe } = fen(x, z);
      if (f && fe < f.r + 40) continue;
    }
    if (ask.wood(x, z) < 0.8) continue;
    const y = ask.ground(x, z);
    let rough = 0;
    for (let q = 0; q < 8; q++)
      rough = Math.max(
        rough,
        Math.abs(ask.ground(x + 9 * Math.cos(q * 0.785), z + 9 * Math.sin(q * 0.785)) - y),
      );
    if (rough > 2.2) continue;
    const c = {
      id: `hunt ${n} ${k}`,
      kind: 'hunt',
      x,
      z,
      y,
      yaw: 6.283 * hash(i, j, 1408 + k),
      k: Math.floor(1e4 * hash(Math.round(x), Math.round(z), 1409)),
      clear: 13,
      trod: 6,
      flat: 8.5,
      trail: null,
    };
    trail(c);
    l.push(c);
    k++;
  }
  if (key === String(HOME.shire)) {
    const c = apart(o, l);
    if (c) l.push(c);
    for (const id of YARDS) {
      const y = churchyard(o, id, l);
      if (y) l.push(y);
    }
  }
  // Those who were here before keep their places: what comes below only fills in between them.
  const c = coal(i, j, o, l);
  if (c) l.push(c);
  l.push(...o.places.map((p, k) => mill(p, k, o, l)).filter(Boolean));
  for (const p of o.places) {
    // most villages with a brook that will do it have a mill on it, also some that have one on the hill
    const wind = l.some(e => e.kind === 'mill' && e.of === p.id);
    if (!p.folk || hash(Math.round(p.x), Math.round(p.z), 1440) > (wind ? 0.6 : 1)) continue;
    const c = millpond(p, o, l, ask);
    if (!c) continue;
    const { yaw } = c;
    trail(c);
    c.yaw = yaw; // it stands as the water does, whichever way the road is
    l.push(c);
  }
  known.set(key, l);
  return l;
}
// How uneven the ground is within r of a place.
function rough(x, z, y, r) {
  let v = 0;
  for (let q = 0; q < 8; q++)
    v = Math.max(v, Math.abs(ask.ground(x + r * Math.cos(q * 0.785), z + r * Math.sin(q * 0.785)) - y));
  return v;
}
const wet = (x, z, by) => {
  const { m, e } = mere(x, z);
  return brook(x, z).d < by || (m && e < m.r + by);
};
// A charcoal burner wants thick wood, and a road near enough to carry sacks to.
function coal(i, j, o, l) {
  if (hash(i, j, 1431) > 0.8) return null;
  for (let t = 0; t < 70; t++) {
    const x = (i + 0.06 + 0.88 * hash(i * 61 + t, j, 1432)) * SIZE,
      z = (j + 0.06 + 0.88 * hash(i, j * 61 + t, 1433)) * SIZE,
      r = ask.road(x, z);
    if (r < 30 || wet(x, z, 30) || ask.apart(x, z) < 60 || ask.wood(x, z) < 0.75) continue;
    if (o.places.some(p => D(p.x, p.z, x, z) < 190) || o.ruins.some(q => D(q.x, q.z, x, z) < q.r + 45))
      continue;
    if (l.some(e => D(e.x, e.z, x, z) < 230)) continue;
    const y = ask.ground(x, z);
    if (rough(x, z, y, 9) > 2) continue;
    const c = {
      id: `coal ${i},${j}`,
      kind: 'coal',
      x,
      z,
      y,
      yaw: 6.283 * hash(i, j, 1434),
      k: Math.floor(1e4 * hash(Math.round(x), Math.round(z), 1435)),
      clear: 13,
      trod: 8,
      flat: 9,
      trail: null,
    };
    trail(c);
    if (c.trail) return c;
  }
  return null;
}
// A windmill stands on the highest open ground near a village, facing the wind. Birchholt has a miller, so it has a mill.
function mill(p, k, o, l) {
  if (!p.folk || (p.id !== NEAR && hash(Math.round(p.x), Math.round(p.z), 1436) > 0.6)) return null;
  let best = null,
    worth = -1e9;
  for (let t = 0; t < 90; t++) {
    const a = t * 2.4 + 6 * hash(Math.round(p.x), t, 1437),
      d = 74 + 0.6 * t,
      x = p.x + Math.cos(a) * d,
      z = p.z + Math.sin(a) * d;
    if (ask.road(x, z) < 15 || wet(x, z, 20) || ask.apart(x, z) < 40) continue;
    if (p.fields.some(f => D(p.x + f.x, p.z + f.z, x, z) < Math.max(f.w, f.d) + 13)) continue;
    if (
      o.places.some(q => q !== p && D(q.x, q.z, x, z) < 90) ||
      o.ruins.some(q => D(q.x, q.z, x, z) < q.r + 25)
    )
      continue;
    if (l.some(e => D(e.x, e.z, x, z) < 70)) continue;
    const y = ask.ground(x, z),
      e = rough(x, z, y, 6),
      v = y - 2.5 * e - 6 * ask.wood(x, z);
    if (e < 1.6 && dry(x, z, 1) && v > worth) [best, worth] = [{ x, z, y }, v];
  }
  if (!best) return null;
  const c = {
    id: 'mill ' + p.id,
    kind: 'mill',
    of: p.id,
    ...best,
    yaw: 0,
    k: Math.floor(1e4 * hash(Math.round(best.x), Math.round(best.z), 1438)),
    clear: 20,
    trod: 4.5,
    flat: 5,
    trail: null,
  };
  trail(c);
  c.yaw = Math.atan2(WIND[0], WIND[1]);
  return c;
}
// The way feet have made from the door to the nearest road, if that is not too far and there is no water between.
function trail(c, about = 0.3) {
  let best = null,
    d = 330;
  for (const s of ask.ways(c.x, c.z, 330)) {
    const vx = s[2] - s[0],
      vz = s[3] - s[1],
      t = Math.max(0, Math.min(1, ((c.x - s[0]) * vx + (c.z - s[1]) * vz) / (vx * vx + vz * vz || 1))),
      x = s[0] + vx * t,
      z = s[1] + vz * t,
      q = D(c.x, c.z, x, z);
    if (q < d) {
      d = q;
      best = [x, z];
    }
  }
  if (!best) return;
  const ux = (best[0] - c.x) / d,
    uz = (best[1] - c.z) / d,
    n = Math.ceil(d / 12),
    // wide bends with small ones in them, as wide as the ground allows
    bend = most => {
      const l = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          big = most * noise((t * d) / 130, c.k, 1411),
          side = Math.sin(t * Math.PI) * (big + Math.min(9, 0.06 * d) * noise((t * d) / 36, c.k, 1413)),
          x = c.x + ux * d * t - uz * side,
          z = c.z + uz * d * t + ux * side;
        if (!dry(x, z, 0.2)) return null;
        l.push([x, z]);
      }
      return l;
    },
    l = bend(Math.min(55, 0.24 * d)) ?? bend(Math.min(14, 0.1 * d));
  if (!l) return;
  c.trail = l;
  c.yaw = Math.atan2(-ux, -uz) + about * (hash(c.k, 1, 1412) - 0.5); // its door is on that side
}
export function loneNear(x, z, r) {
  const l = [];
  if (D(x, z, LAKE.x, LAKE.z) < r + LAKE.r + 60)
    for (const o of byLake()) if (D(o.x, o.z, x, z) < r) l.push(o);
  for (const o of byGoats()) if (D(o.x, o.z, x, z) < r) l.push(o);
  for (let i = Math.floor((x - r) / SIZE); i <= Math.floor((x + r) / SIZE); i++)
    for (let j = Math.floor((z - r) / SIZE); j <= Math.floor((z + r) / SIZE); j++)
      for (const o of within(i, j)) if (D(o.x, o.z, x, z) < r) l.push(o);
  return l;
}

// ------------------------------------------------------------------ what it does to the ground
// Where trees have been cut for something that is not there from the beginning, like a grave for many: [{ x, z, r, bare }]. bare: how
// far the grass has been trodden away there, in patches, 0 to 1. Whatever grows is asked afresh.
let glades = [];
export function clearings(l) {
  const key = a => a.map(o => [o.x, o.z, o.r, o.bare].join(' ')).join();
  if (key(l) === key(glades)) return;
  glades = l;
  tiles.clear();
  tx = NaN;
}
const TILE = 128,
  tiles = new Map(),
  NONE = [];
let tx = NaN,
  tz = NaN,
  now = NONE,
  busy = false;
export const L = { clear: 0, worn: 0, wet: 0, firm: 0 }; // firm: stones laid underfoot, so that a slope doesn't slide away
function tile(i, j) {
  const key = i + ',' + j;
  let l = tiles.get(key);
  if (l) return l;
  if (tiles.size > 6000) tiles.clear();
  const x = (i + 0.5) * TILE,
    z = (j + 0.5) * TILE;
  busy = true;
  try {
    l = loneNear(x, z, 460).flatMap(o => {
      const near = D(o.x, o.z, x, z) < 125,
        t = [];
      if (o.trail)
        for (let k = 1; k < o.trail.length; k++) {
          const [a, b] = [o.trail[k - 1], o.trail[k]];
          if (Math.min(D(...a, x, z), D(...b, x, z)) < 112) t.push([a[0], a[1], b[0] - a[0], b[1] - a[1]]);
        }
      return near || t.length ? [{ o: near ? o : null, t, firm: o.firm }] : [];
    });
    for (const o of glades)
      if (D(o.x, o.z, x, z) < 95 + o.r) l.push({ o: { ...o, clear: o.r, trod: -9, flat: 0 }, t: [] });
  } finally {
    busy = false;
  }
  if (!l.length) l = NONE;
  tiles.set(key, l);
  return l;
}
const about = (x, z) => {
  const i = Math.floor(x / TILE),
    j = Math.floor(z / TILE);
  if (i !== tx || j !== tz) {
    now = tile(i, j);
    tx = i;
    tz = j;
  }
  return now;
};
// How high the water of a millpond stands there, or null.
export function pond(x, z) {
  if (busy) return null;
  for (const { o } of about(x, z))
    if (o?.kind === 'wheel') {
      const y = held(o, x, z);
      if (y !== null) return y;
    }
  return null;
}
// The height with somebody living there, and in L how far the trees have been cleared and how bare it is trodden.
export function lived(x, z, h) {
  L.clear = L.worn = L.wet = L.firm = 0;
  if (busy || far.on) return h;
  if (about(x, z) === NONE) return h;
  const n = noise(x / 5, z / 5, 1413);
  for (const { o, t, firm } of now) {
    if (o?.kind === 'wheel') h = basin(o, x, z, h, L);
    else if (o) {
      const d = D(o.x, o.z, x, z);
      if (d < o.clear + 16) {
        if (o.flat) h = lerp(h, o.y, 0.96 * (1 - smooth(o.flat, o.flat + 13, d)));
        L.clear = Math.max(L.clear, 1 - smooth(o.clear, o.clear + 7, d + 2 * n));
        if (o.kind === 'yard') {
          // under the church, and from its door to the gate
          const [u, v] = turned(o, x, z),
            in_ = o.church
              ? Math.max(Math.abs(u) - CHURCH.W / 2, CHURCH.z - v, v - CHURCH.z - CHURCH.L - CHURCH.tower)
              : 9,
            path = v < (o.church ? CHURCH.z : -4) && v > -HALF[1] - 2 ? Math.abs(u) - 0.7 : 9;
          L.worn = Math.max(L.worn, 1 - smooth(0.1, 0.9, Math.min(in_, path + 0.4 * n)));
        } else if (o.bare !== undefined)
          L.worn = Math.max(L.worn, o.bare * smooth(-0.25, 0.15, n) * (1 - smooth(o.r * 0.55, o.r, d)));
        else L.worn = Math.max(L.worn, 0.85 * (1 - smooth(o.trod, o.trod + 4, d + 2.4 * n)));
      }
    }
    for (const [ax, az, vx, vz] of t) {
      const u = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))),
        d = D(ax + vx * u, az + vz * u, x, z);
      if (d < 5) {
        L.clear = Math.max(L.clear, 1 - smooth(1.1, 3.2, d));
        L.worn = Math.max(L.worn, 0.55 * smooth(0.95, 0.35, d + 0.35 * n));
        if (firm) L.firm = Math.max(L.firm, smooth(2.1, 1.1, d + 0.5 * n));
      }
    }
  }
  return h;
}
