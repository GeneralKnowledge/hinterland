// The settlement outside the gates of a city: where wagons stand for the night, where one washes, buys and sleeps before going in, and where those
// live who cannot or will not live inside. Only sums; outsideview.js draws it.
// Nobody lays it out. One after another comes along, looks at what is there and takes the place that suits best: carters want flat ground beside the
// road, stalls want whoever goes by, washing wants water, and the poor want neighbours, a way out and something to lean on. Each leaves a trodden way from
// the door to the nearest other one, and the next go along that. The list is in the order they came, so a smaller settlement is the same one, earlier.
// Everything is in metres from the middle of the city, x to the east and z to the south; what stands there faces -z of its own frame, turned by yaw.
import { hash } from 'base/random.js';

const { min, max, hypot, floor, round, atan2, cos, sin, abs, exp, PI } = Math,
  FINE = 0.5, // metres to a square
  WAY = 1,
  ROAD = 2,
  THING = 3;
export const DITCH = 22, // so far out the ditch and its bank go: nobody builds there, unless there is none (`near` of the place)
  // How far from the line one still counts oneself as living by the city, when so many have come already. It has no end: where hundreds live there is work
  // for hundreds more.
  reach = (i, about = 62) => about + 5.6 * Math.sqrt(i + 1);
// How wide and deep each is, how much of a slope it can stand on, and how much room it wants round it.
const SIZE = {
  wagons: h => [17 + 7 * h(1), 12 + 4 * h(2), 0.09, 1.2],
  wash: () => [6.6, 4.6, 0.12, 0.8],
  pits: h => [7.6 + 1.6 * h(1), 5.6, 0.12, 0.9], // where hides become leather
  stall: h => [2.5 + 0.7 * h(1), 2.2, 0.14, 0.5],
  ale: h => [5.2 + h(1), 4.2, 0.12, 0.8],
  shelter: h => [9 + 3 * h(1), 4.4, 0.1, 1],
  hut: h => [2.5 + 1.7 * h(1), 2.2 + 1.1 * h(2), 0.2, 0.35],
  fire: () => [3, 3, 0.12, 0.3],
  pen: h => [2.8 + h(1), 2.4 + 0.8 * h(2), 0.22, 0.2],
  line: () => [4.6, 1.3, 0.2, 0.2],
  heap: h => [2 + h(1), 2, 0.25, 0.3],
  patch: h => [2.6 + 1.4 * h(1), 2.2 + h(2), 0.16, 0.2], // a few cabbages
  well: () => [2.4, 2.4, 0.14, 0.9],
  rest: () => [3.4, 2.6, 0.16, 0.8], // where the road is long still: a bench under a cloth, and a heap of stones that everybody adds to
};
// How many of each there would be by now, going by how many huts there are and how much goes along the roads. The one that is missed most comes next.
const WANTED = {
  wagons: (n, busy) => 0.9 * busy + n.stall / 11,
  stall: (n, busy) => 1.5 * busy + 0.3 * n.hut,
  wash: (n, busy) => 0.8 * busy + n.hut / 26,
  pits: n => (n.hut < 9 ? 0 : n.pits ? n.hut / 60 : 4), // one there must be, and nobody wants two
  hut: (n, busy, i) => 0.6 + 0.62 * i,
  fire: n => n.hut / 5.5,
  ale: n => (n.hut + 2 * n.stall) / 17,
  shelter: n => n.hut / 15,
  heap: n => n.hut / 8,
  line: n => n.hut / 6,
  pen: n => n.hut / 7,
  patch: n => n.hut / 8,
  well: n => (n.hut - 25) / 45,
  rest: (n, busy) => 0.5 * busy + n.stall / 6,
};
const ALONG = { stall: 1, ale: 1, wagons: 1, rest: 1 }; // these live off whoever goes by

const HOMELY = { pen: 1, line: 1, patch: 1, fire: 1 }; // these belong to somebody's door

// place: what is there already.
//   off(x, z)     metres beyond the line where the city ends, below 0 inside it
//   gates         [{ x, z, use }] use: how much goes through it, 0..1
//   roads         points every few metres along every road outside: [{ x, z, half, use }], half: half as wide as it is
//   ground(x, z)  how high it lies;  wet(x, z): metres to the nearest water;  free(x, z): nobody else has anything there
//   leans         so far out the foot of the wall ends, if the poor may have it for the back of their house; nobody may while the ruler pushes them off
// many: how many things have come by now. back: how far from the line whoever rules lets anybody build. dare: how little people care about that, 0..1;
// they come as close as they can get away with, some of them closer than others.
export function settle(...a) {
  const it = settling(...a);
  for (;;) {
    const { done, value } = it.next();
    if (done) return value;
  }
}
// The same a little at a time: it yields after everyone who has found a place.
// kinds: who comes at all and how many of each, when it is not a city they come to; sizes: how much room those need; about: how far out the first of
// them still count as beside it; bench: how far out the road is long already; had: what stands there already and is somebody else's to draw, as `things`.
export function* settling(
  key,
  place,
  { many = 60, back = 0, dare = 0.35, kinds = WANTED, sizes = SIZE, about = 62, bench = 150, had = [] } = {},
) {
  const { off, ground, wet = () => 99, free = () => true, near: least0 = DITCH, leans = null } = place,
    gates = place.gates.map((g, i) => ({ ...g, i })),
    things = [],
    ways = [], // [{ kind, since, pts, half, doors }]: a lane, or a street once more than fourteen doors lead to it
    n = Object.fromEntries(Object.keys(SIZE).map(k => [k, 0]));
  if (!gates.length || !place.roads.length || many < 1) return { things, ways };
  const roads = [];
  for (const p of place.roads) {
    const d = off(p.x, p.z);
    if (d < 5) continue; // all the others, or a larger settlement would not be the same one, later
    const g = gates.reduce((a, b) => (hypot(b.x - p.x, b.z - p.z) < hypot(a.x - p.x, a.z - p.z) ? b : a));
    roads.push({ ...p, off: d, g, far: hypot(g.x - p.x, g.z - p.z) });
  }
  if (!roads.length) return { things, ways };
  // ---- the ground, in squares
  const wide = 40 + 0.6 * reach(many, about),
    lowest = k => roads.reduce((a, p) => min(a, p[k]), 1e9) - wide,
    most = k => roads.reduce((a, p) => max(a, p[k]), -1e9) + wide,
    X0 = floor(lowest('x')),
    Z0 = floor(lowest('z')),
    W = floor((most('x') - X0) / FINE),
    H = floor((most('z') - Z0) / FINE),
    on = new Uint8Array(W * H),
    at = (x, z) => {
      const i = floor((x - X0) / FINE),
        j = floor((z - Z0) / FINE);
      return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i;
    },
    dab = (x, z, r, v) => {
      for (let u = -r; u <= r; u += 0.45)
        for (let w = -r; w <= r; w += 0.45)
          if (u * u + w * w <= r * r) {
            const k = at(x + u, z + w);
            if (k >= 0 && on[k] < v) on[k] = v;
          }
    };
  for (const p of place.roads) dab(p.x, p.z, p.half + 0.9, ROAD);
  // What is near a place, without looking at all there is.
  const near = (map, x, z, r, f) => {
      for (let i = floor((x - r) / 12); i <= floor((x + r) / 12); i++)
        for (let j = floor((z - r) / 12); j <= floor((z + r) / 12); j++)
          for (const o of map.get(i * 4096 + j) ?? []) f(o);
    },
    add = (map, o) => {
      const k = floor(o.x / 12) * 4096 + floor(o.z / 12);
      (map.get(k) ?? map.set(k, []).get(k)).push(o);
    },
    there = new Map(),
    trod = new Map();
  // The points one can walk to from a door: of the roads, and of the ways that others have trodden.
  for (const p of roads) add(trod, { x: p.x, z: p.z, edge: p.half + 0.6, way: null });
  const nearest = (x, z) => {
    let b = null,
      d = 1e9;
    for (const r of [14, 40]) {
      near(trod, x, z, r, s => {
        const e = hypot(s.x - x, s.z - z) - s.edge;
        if (e < d) ((d = e), (b = s));
      });
      if (b) break;
    }
    return [b, d];
  };
  for (const o of had) {
    n[o.kind]++;
    add(there, o);
    dab(o.x, o.z, hypot(o.wide, o.deep) / 2 - 0.3, THING);
  }
  const frame = (x, z, yaw) => {
    const c = cos(yaw),
      s = sin(yaw);
    return (u, v) => [x + u * c + v * s, z - u * s + v * c];
  };
  // How far out somebody dares to be, of whom h says how bold.
  const nearer = h => max(least0, back * (1 - dare * h * h));
  function fits(kind, x, z, yaw, [w, d, steep, room], least, far) {
    const to = frame(x, z, yaw);
    // most places are taken: that is quickly seen
    for (const [u, v] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const k = at(...to((u * w) / 2, (v * d) / 2));
      if (k < 0 || on[k]) return 0;
    } // prettier-ignore
    for (let u = -w / 2 - room; u <= w / 2 + room; u += 0.45)
      for (let v = -d / 2 - room; v <= d / 2 + room; v += 0.45) {
        const k = at(...to(u, v)),
          inside = abs(u) <= w / 2 && abs(v) <= d / 2;
        if (k < 0 || on[k] === THING || (inside && on[k])) return 0;
      }
    let lo = 1e9,
      hi = -1e9;
    for (const [u, v] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const p = to((u * w) / 2, (v * d) / 2),
        o = off(...p);
      if (o < least || o > far + (kind === 'rest' ? 120 : 0) || !free(...p)) return 0;
      if (wet(...p) < (kind === 'wash' || kind === 'pits' ? 1.5 : 4)) return 0;
      const y = ground(...p);
      lo = min(lo, y);
      hi = max(hi, y);
    } // prettier-ignore
    const slope = (hi - lo) / hypot(w, d);
    if (slope > steep) return 0;
    return 1 - slope / steep;
  }
  // The way from a door to the nearest other way, if nothing stands in it.
  function path(x, z) {
    const [s, d] = nearest(x, z);
    if (!s) return null;
    const l = hypot(s.x - x, s.z - z);
    for (let t = 0; t < l; t += 0.4) {
      const k = at(x + ((s.x - x) * t) / l, z + ((s.z - z) * t) / l);
      if (k < 0 || on[k] === THING) return null;
    }
    return { to: s, long: max(0, d), whole: l };
  }
  for (let i = 0, miss = 0; things.length < many && miss < 150; i++) {
    if (i % 3 === 2) yield;
    const h = q => hash(key + i * 13, q, 2301),
      came = things.length;
    // ---- who comes next
    const busy = gates.reduce((s, g) => s + g.use, 0);
    let kind = null,
      most = -1e9;
    for (const k in kinds) {
      const w =
        (kinds[k](n, busy, came) - n[k]) / (k === 'hut' ? 1 : 0.6) + 0.35 * h(k.length + k.charCodeAt(0));
      if (w > most) ((most = w), (kind = k));
    }
    // a place that nobody finds is not looked for again and again
    if (miss > 6 && kinds.hut) kind = 'hut';
    const size = (sizes[kind] ?? SIZE[kind])(q => h(q + 40)),
      [w, d] = size,
      least = nearer(h(3)),
      along = !!ALONG[kind],
      edge = reach(came, about) + back;
    // ---- where: as many as somebody would look at in a morning
    let best = null;
    for (let t = 0; t < (kind === 'wagons' ? 220 : 90); t++) {
      const q = m => hash(key + i * 13, t * 7 + m, 2302);
      let x,
        z,
        yaw,
        road,
        close = least;
      if (leans !== null && kind === 'hut' && back < 20 && t % 3 === 0) {
        // one wall of the house is there already, and it is a good one
        // and the next one has the neighbour's wall as well
        const row = q(1) < 0.6 && things.filter(o => o.leans),
          o = row?.length ? row[floor(q(2) * row.length)] : gates[floor(q(2) * gates.length)],
          a = q(3) * 6.283,
          r = row?.length ? 3 + 6 * q(5) : 12 + 34 * q(5);
        x = o.x + cos(a) * r;
        z = o.z + sin(a) * r;
        let nx, nz;
        for (let k = 0; k < 3; k++) {
          nx = off(x + 0.7, z) - off(x - 0.7, z);
          nz = off(x, z + 0.7) - off(x, z - 0.7);
          const l = hypot(nx, nz) || 1,
            go = leans + d / 2 + 0.06 - off(x, z);
          x += (nx / l) * go;
          z += (nz / l) * go;
        }
        if (hypot(nx, nz) < 1.1 || abs(leans + d / 2 + 0.06 - off(x, z)) > 0.1) continue; // in a corner of the wall
        yaw = atan2(-nx, -nz);
        close = leans;
      } else if (along || !(things.length + had.length) || q(1) < 0.3) {
        const n = floor(q(2) * roads.length);
        road = roads[n];
        if (kind === 'rest' ? road.off < bench - 65 + back : road.off > edge) continue;
        const o = roads[min(roads.length - 1, n + 1)],
          p = hypot(o.x - road.x, o.z - road.z) < 9 && o !== road ? o : null,
          b = p ? atan2(p.z - road.z, p.x - road.x) : q(3) * 6.283,
          side = q(4) < 0.5 ? 1 : -1,
          far = road.half + 1 + d / 2 + (along ? 0.4 + 1.6 * q(5) ** 2 : 2 + 12 * q(5));
        x = road.x - sin(b) * side * far;
        z = road.z + cos(b) * side * far;
        yaw = atan2(x - road.x, z - road.z);
      } else {
        // mostly beside those who came lately, since round the first ones all is taken
        const m = had.length + things.length - 1,
          k = round((q(8) < 0.6 ? 1 - 0.35 * q(2) : q(2)) * m),
          o = k < had.length ? had[k] : things[k - had.length],
          a = q(3) * 6.283,
          r = (hypot(o.wide, o.deep) + hypot(w, d)) / 2 - 0.6 + 5 * q(5) ** 1.5;
        x = o.x + cos(a) * r;
        z = o.z + sin(a) * r;
        const [s] = nearest(x, z);
        if (!s) continue;
        yaw = atan2(x - s.x, z - s.z);
      }
      if (close === least) yaw += (q(6) - 0.5) * (along ? 0.24 : 0.7); // by eye
      const flat = fits(kind, x, z, yaw, size, close, edge);
      if (!flat) continue;
      const to = frame(x, z, yaw),
        door = to(0, -d / 2 - 0.5),
        way = path(...door);
      // along the foot of the wall one goes further
      if (!way || way.long > (close === least ? 16 : 34)) continue;
      const g = roads.reduce((a, b) =>
          (b.x - x) ** 2 + (b.z - z) ** 2 < (a.x - x) ** 2 + (a.z - z) ** 2 ? b : a,
        ),
        beside = (k, r) => {
          let c = 0;
          near(there, x, z, r, o => (c += o.kind === k && hypot(o.x - x, o.z - z) < r));
          return c;
        };
      // what goes by: most at the gate, and it thins out along the road
      const pull =
        (0.35 + 0.65 * g.g.use) *
        (0.4 + 0.6 * g.use) *
        exp(-max(0, g.off - least) / ((along ? 55 : 42) * (1 + came / 260)));
      if ((kind === 'rest' && beside('rest', 110)) || (kind === 'wagons' && beside('wagons', 60))) continue;
      if (had.length && HOMELY[kind] && !beside('hut', 11)) continue;
      let v = 0.35 * flat + 0.5 * q(7);
      if (kind === 'rest') v += 1.2 * (1 - min(1, abs(g.off - bench - back) / 60)) - 2 * beside('rest', 130);
      else v += 2.4 * pull;
      if (kind === 'stall') v += 0.3 * min(3, beside('stall', 8)) + 0.4 * min(1, beside('wagons', 26));
      if (kind === 'wagons') v -= 1.5 * beside('wagons', 70);
      if (kind === 'wash') v += wet(x, z) < 40 ? 2.6 * exp(-wet(x, z) / 14) : 0.9 * min(1, beside('wagons', 22)) - beside('wash', 60); // prettier-ignore
      if (kind === 'pits') v += 2.2 * exp(-wet(x, z) / 18) - 0.35 * beside('hut', 12) - 0.6 * min(2, beside('stall', 16)) - 0.8 * beside('wash', 22) - 1.4 * pull; // prettier-ignore
      if (kind === 'hut') v -= 0.7 * min(1, beside('pits', 11));
      if (close !== least) v += 0.4;
      if (kind === 'hut') v += 0.22 * min(5, beside('hut', 8)) + 0.3 * min(1, beside('fire', 9)) - 0.045 * way.long - 0.5 * min(1, beside('heap', 6)); // prettier-ignore
      if (kind === 'fire') v += 0.4 * min(5, beside('hut', 9)) - 2 * beside('fire', 13);
      if (kind === 'ale') v += 0.4 * min(3, beside('stall', 18)) + 0.6 * min(1, beside('wagons', 26)) - 2 * beside('ale', 50); // prettier-ignore
      if (kind === 'shelter') v += 0.1 * min(6, beside('hut', 18)) - 2 * beside('shelter', 60);
      if (kind === 'well')
        v += 0.12 * min(8, beside('hut', 16)) - 2 * beside('well', 45) - 1.5 * beside('heap', 14);
      if (kind === 'heap') v += 0.05 * way.long - 0.35 * beside('hut', 5) + 0.25 * min(3, beside('hut', 14)) - beside('heap', 20); // prettier-ignore
      if (['line', 'pen', 'patch'].includes(kind))
        v += 0.5 * min(2, beside('hut', 6)) - 0.6 * beside(kind, 9);
      if (!best || v > best.v)
        best = { v, x, z, yaw, way, door, leans: close !== least, off: off(x, z), gate: g.g.i, use: g.use };
    }
    if (!best) {
      miss++;
      n[kind] += kind === 'hut' ? 0 : 1; // done without
      continue;
    }
    miss = 0;
    n[kind]++;
    const { x, z, yaw, way, door, gate, use } = best,
      to = frame(x, z, yaw),
      o = { kind, x, z, yaw, wide: w, deep: d, gate, use, seed: h(9), since: came, off: best.off, door };
    // what a hut stands beside, it uses: the side of another, or the wagons' fence
    if (kind === 'wagons') o.carts = parked(o, h);
    if (kind === 'stall') o.sells = GOODS[floor(h(11) * GOODS.length)];
    if (best.leans) o.leans = true;
    things.push(o);
    add(there, o);
    // everybody who lives further in comes by here
    for (let l = way.long > 1.2 ? null : way.to.way; l; l = l.into) l.doors++;
    for (let u = -w / 2; u <= w / 2; u += 0.4) for (let v = -d / 2; v <= d / 2; v += 0.4) dabOne(...to(u, v));
    if (way.long > 1.2) {
      const pts = trail(door, [way.to.x, way.to.z], h);
      const l = { kind: 'lane', since: came, pts, half: 0.6, doors: 0, into: way.to.way };
      ways.push(l);
      for (const p of pts) {
        dab(...p, l.half, WAY);
        add(trod, { x: p[0], z: p[1], edge: 0.4, way: l });
      }
      for (let k = l; k; k = k.into) if (++k.doors > 14) k.kind = 'street';
    }
  }
  function dabOne(x, z) {
    const k = at(x, z);
    if (k >= 0) on[k] = THING;
  }
  for (const l of ways) delete l.into;
  return { things, ways };
}
export const GOODS = ['bread', 'greens', 'clothes', 'tools', 'pots', 'relics', 'bread', 'clothes'];
// Not a straight line, though it could be: a point every metre and a half.
function trail(a, b, h) {
  const l = hypot(b[0] - a[0], b[1] - a[1]),
    n = max(1, round(l / 1.5)),
    bow = (h(21) - 0.5) * min(0.9, l * 0.1);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      s = bow * sin(t * PI);
    return [
      a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / l) * s,
      a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / l) * s,
    ];
  });
}
// The carts on a wagon ground, in its own frame: along the back and the two sides as each drove in, the shafts to the middle; the front stays open to
// the road, and in the middle there is a fire. How many are there on a given night is for whoever draws it: `night` says from how busy an evening on.
function parked({ wide: w, deep: d }, h) {
  const l = [],
    row = (n, f) => {
      for (let i = 0; i < n; i++) l.push(f((i + 0.5) / n - 0.5, q => h(30 + l.length * 5 + q)));
    };
  row(floor((w - 5) / 2.7), (t, q) => ({ x: t * (w - 5) + 0.5 * (q(1) - 0.5), z: d / 2 - 1.6 - 0.7 * q(2), yaw: 0.4 * (q(3) - 0.5) }));
  for (const e of [-1, 1]) row(floor((d - 5) / 3), (t, q) => ({ x: e * (w / 2 - 1.5 - 0.5 * q(2)), z: t * (d - 5) - 0.6, yaw: e * (PI / 2 + 0.4 * (q(3) - 0.5)) }));
  return l.map((c, i) => ({ ...c, night: h(200 + i), load: floor(7 * h(230 + i)), seed: h(260 + i) }));
} // prettier-ignore

// What a plan (base/townplan.js) says of the ground outside its line, for settle(). use(gate): how much goes through each.
export function fromPlan(plan, beside, use = () => 0.7) {
  const line = [...plan.line, plan.line[0]],
    off = (x, z) => beside(line, x, z)[0] * (plan.inside(x, z) ? -1 : 1),
    gates = plan.gates.map((g, i) => ({ x: g.x, z: g.z, use: use(g, i) }));
  const roads = [];
  for (const w of plan.ways)
    if (w.kind === 'road')
      for (let i = 1; i < w.pts.length; i++) {
        const [a, b] = [w.pts[i - 1], w.pts[i]],
          l = hypot(b[0] - a[0], b[1] - a[1]),
          m = max(1, round(l / 3));
        for (let k = 0; k < m; k++) roads.push({ x: a[0] + ((b[0] - a[0]) * k) / m, z: a[1] + ((b[1] - a[1]) * k) / m, half: 3, use: 0.8 });
      } // prettier-ignore
  return {
    off,
    gates,
    roads,
    ground: (x, z) => plan.ground(x, z),
    wet: plan.river ? (x, z) => beside(plan.river.pts, x, z)[0] - plan.river.wide / 2 : undefined,
  };
}

// What a hut has become. years: how long the settlement has been there and nobody has pulled it down; many: how many have come by now. Whoever stays
// builds on what stands, on the same few square metres, and upwards because there is no room beside. 0 to 1: a hut, better and better; 2: a small house;
// 3 and 4: one with a floor or two on top of it. It depends on how long they have been there, on their luck, and on whether anybody goes by.
export function grown(o, many, years) {
  const age = years * (1 - o.since / max(1, many)),
    luck = hash(floor(o.seed * 1e6), 1, 2303),
    k = age * (0.35 + 0.9 * luck) * (0.7 + 0.5 * o.use);
  return k < 9 ? min(1, k / 9) : k < 18 ? 2 : k < 34 || luck < 0.45 ? 3 : 4;
}
