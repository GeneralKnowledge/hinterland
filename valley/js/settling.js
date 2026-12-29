// Where people came to stay in the valley. Two things were there before anybody: the old bridge, and a shallow place in the river. Whoever came up
// from the lower valley walked along the banks between those. This finds the spots along them that are best to live on, says which of the
// villages is which by what its spot is like, and leads the roads. No spot, road or house is written down anywhere.
import { middle, river, half, own, out, sites, brook, beck, floorWide, FALLS, SIDE } from './land.js';
import { hash, noise } from 'base/random.js';
import { settle, households } from 'base/worth.js';
import { township, acre } from 'base/township.js';

const { abs, min, max, hypot, sign } = Math;
export const FORD = -225;
export const E = (z, d = 0) => [river(z) + half(z) + d, z],
  W = (z, d = 0) => [river(z) - half(z) - d, z];
const bridge = sites.find(s => s.id === 'bridge').z;
export const at = {
  mouth: E(980, 70), // from here on it is the lower valley
  bridge: E(bridge, 22),
  far: W(bridge, 22),
  ford: E(FORD, 20),
  fordfar: W(FORD, 20),
};
const wet = (x, z) => min(max(0, abs(x - river(z)) - half(z)), beck(x, z)),
  height = own, // nobody lives there yet
  clear = (x, z, r) => sites.every(s => hypot(s.x - x, s.z - z) > (s.pad || s.clear * 0.5) + r);

// ---------------------------------------------------------------- who came to live where
const spots = [];
for (const side of [E, W])
  for (let z = -980; z <= 530; z += 22)
    for (let d = 58; d < 150; d += 15) {
      const [x, q] = side(z + 14 * (hash(z, d, 851) - 0.5), d);
      if (abs(x - middle(q)) > floorWide(q) - 25 || !clear(x, q, 62) || wet(x, q) < 48) continue;
      spots.push([x, q, 0.5 * hash(z, d, side === E ? 852 : 853)]);
    }
const banks = [E, W].flatMap(side => Array.from({ length: 80 }, (_, i) => side(-1000 + 20 * i, 34))),
  found = settle(
    5,
    spots,
    {
      height,
      wet: (x, z) => (wet(x, z) < 6 ? 1 : 0),
      water: wet,
      ways: [banks],
      forks: [at.bridge, at.far, at.ford, at.fordfar].map(([x, z]) => ({ x, z, n: 4 })),
      near: [
        ...FALLS.filter(([z]) => z > -1000).map(([z]) => ({ x: river(z + 30), z: z + 30, gives: 'fish' })), // they stand in the pool below a fall
        { x: SIDE.x + 30, z: SIDE.z, gives: 'fish' },
      ],
    },
    { r: 45, apart: 250 },
  );
// Which is which: the names were given by people who looked round them.
const wood = p => {
    let n = 0;
    for (let i = 0; i < 25; i++) {
      own(p.x + 48 * ((i % 5) - 2), p.z + 48 * (((i / 5) | 0) - 2));
      n += out.hue;
    }
    return n;
  },
  take = f => {
    const p = found.reduce((a, b) => (f(b) < f(a) ? b : a));
    found.splice(found.indexOf(p), 1);
    return p;
  };
export const villages = {
  bridgeend: take(p => abs(p.z - bridge)),
  stair: take(p => p.z), // the highest up the river
  oxlow: take(p => -p.why.level - p.z / 900), // flat and low
  underbough: take(p => -wood(p)),
  cinder: take(() => 0),
};
for (const [id, p] of Object.entries(villages)) {
  p.id = id;
  p.at = [p.x, p.z];
  p.side = sign(p.x - river(p.z));
  p.plots = households(p.why, 4, 12, hash(Math.round(p.x), Math.round(p.z), 854));
}

// ---------------------------------------------------------------- the roads
// Along the river, to one side and the other as people have gone, less so near the ends, out to where the next place lies.
function bank(side, a, b) {
  const off = ([x, z]) => abs(x - river(z)) - half(z),
    [d0, d1] = [off(a), off(b)],
    n = Math.ceil(abs(b[1] - a[1]) / 14),
    l = [a];
  for (let i = 1; i < n; i++) {
    const t = i / n,
      z = a[1] + (b[1] - a[1]) * t,
      s = min(1, 5 * t, 5 * (1 - t)),
      w = s * (11 * noise(z / 75, a[1], 2113) + 4 * noise(z / 27, a[1], 2114)),
      d = d0 + (d1 - d0) * t - 0.45 * max(0, min(d0, d1) - 24) * Math.sin(Math.PI * t),
      p = side(z, max(17, d + (w < 0 ? 0.35 * w : w))); // the bank is soft: they keep off it
    for (const o of sites) {
      const r = (o.pad || 0) + 9,
        e = hypot(p[0] - o.x, p[1] - o.z);
      if (o.pad && e < r) for (const k of [0, 1]) p[k] = [o.x, o.z][k] + ((p[k] - [o.x, o.z][k]) / e) * r; // round what stands there
    }
    l.push(p);
  }
  l.push(b);
  // straight across a brook, not along in it, and not where it runs out into the river
  const under = l.findIndex((q, k) => k && brook.some((c, e) => e && cross(l[k - 1], q, brook[e - 1], c)));
  if (under < 0) return l;
  let best = null;
  for (let k = 1; k < brook.length; k++)
    for (let t = 0; t <= 1; t += 0.1) {
      const m = [0, 1].map(e => brook[k - 1][e] + (brook[k][e] - brook[k - 1][e]) * t),
        u = [brook[k][0] - brook[k - 1][0], brook[k][1] - brook[k - 1][1]],
        e = hypot(...u),
        n = [-u[1] / e, u[0] / e],
        s = (b[0] - m[0]) * n[0] + (b[1] - m[1]) * n[1] < 0 ? -1 : 1,
        over = [-15, 0, 15].map(v => [m[0] + s * v * n[0], m[1] + s * v * n[1]]),
        v = hypot(m[0] - l[under][0], m[1] - l[under][1]);
      if (over.some(q => bankOf(q) < 18)) continue;
      if (v < (best?.v ?? 1e9)) best = { v, over };
    }
  const [p, , q] = best.over,
    way = (b[1] - a[1]) / abs(b[1] - a[1]),
    apart = (o, c) => (c[1] - o[1]) * way; // how far on c is
  return [...l.filter(o => o === a || (apart(o, p) > 6 && beck(...o) > 9)), ...best.over, ...l.filter(o => o === b || (apart(q, o) > 6 && beck(...o) > 9))]; // prettier-ignore
}
function cross(a, b, c, d) {
  const side = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}
// metres from the river's edge
function bankOf([x, z]) {
  return abs(x - river(z)) - half(z);
}
export const roads = [
  { id: 'bridge', a: 'bridge', b: 'far', near: 'bridge', crossing: 'bridge', gate: E(bridge, 14), way: [at.bridge, E(bridge, 6), [river(bridge), bridge], W(bridge, 6), at.far] }, // prettier-ignore
  { id: 'ford', a: 'ford', b: 'fordfar', near: 'ford', crossing: 'ford', weak: 0, rough: 6, gate: E(FORD, 10), way: [at.ford, [river(FORD), FORD], at.fordfar] }, // prettier-ignore
];
const all = { ...at, ...Object.fromEntries(Object.entries(villages).map(([id, p]) => [id, p.at])) };
for (const [side, s] of [
  [E, 1],
  [W, -1],
]) {
  // prettier-ignore
  const l = Object.keys(all)
    .filter(id => sign(all[id][0] - river(all[id][1])) === s)
    .sort((a, b) => all[b][1] - all[a][1]);
  for (let i = 1; i < l.length; i++)
    roads.push({
      id: `${l[i - 1]} ${l[i]}`,
      a: l[i - 1],
      b: l[i],
      way: bank(side, all[l[i - 1]], all[l[i]]),
    });
}

// ---------------------------------------------------------------- the villages on them
const lines = roads.map(r => ({ a: villages[r.a] ?? r.a, b: villages[r.b] ?? r.b, way: r.way }));
export const lanes = [];
for (const p of Object.values(villages))
  lanes.push(
    ...township(p, lines, { height, wet }, { most: min(62, wet(p.x, p.z) - 14), use: 0.4, small: { w: [4.9, 6.8], d: [4, 5.1], h: [1.9, 2.4] } }), // prettier-ignore
  );
// A field for them, as near as there is room: f { w, d, c, s }.
export function field(p, f, k, had) {
  const ways = [...lines, ...lanes].map(l => l.way),
    fit = (x, z, big) =>
      wet(x, z) > big + 6 && clear(x, z, big) && abs(height(x + big, z) - height(x - big, z)) < 0.3 * big && abs(height(x, z + big) - height(x, z - big)) < 0.3 * big; // prettier-ignore
  return acre(p, f, k, ways, had, fit);
}
