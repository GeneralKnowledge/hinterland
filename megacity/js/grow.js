// Two towns that grow, year by year, until they are one. Only sums; nothing is drawn here, and nobody has said how it should turn out.
// What there is: people who come and need a roof, each with a little money or none; ground that is worth more the nearer it is to a market; two rulers with
// a chest and something to be afraid of. Everything else follows from those: who cannot pay lives outside the gate, enough of them make a wall too small,
// a new wall leaves an old one standing among houses, and in the end somebody's shed is built against somebody else's from the other town.
// Everything that ever stood is kept with the years it stood (born, died), so that any year can be looked at afterwards: see at(year).
import { noise, smooth, lerp, rng, hash } from 'base/random.js';
import { along, beside, long } from 'base/townplan.js';
import { ages, ageAt } from 'base/ages.js';
import { rulers } from './kings.js';
import { Line, history, HALF as THICK, GATE } from 'hinterland/js/wall.js';
import { Near, ringed, strip, turned, giveWay, area, middle, clip, sides, inside, narrow, apart } from 'hinterland/js/fabric.js'; // prettier-ignore
import { Land, EAST, SOUTH } from './land.js';
import { blob, heed, apart as clear, trace, join, round as length, within } from './edge.js';
import { odd, bounds } from 'hinterland/js/infill.js';
import { TRADES, SERVES, MEETS, NAMES } from './trades.js';

const { min, max, abs, hypot, floor, ceil, round, sqrt, exp, atan2, sin, cos } = Math,
  CELL = 6,
  X0 = -EAST,
  Z0 = -SOUTH,
  W = round((2 * EAST) / CELL) + 1,
  H = round((2 * SOUTH) / CELL) + 1;
export const GRID = { W, H, X0, Z0, CELL },
  YEARS = 440, // how long it is watched
  HALF = { road: 2.3, street: 1.45, lane: 0.95, alley: 0.65 }, // no wider than those who go there need
  WIDER = { road: 3.2, street: 2.3, lane: 1.45 }, // once they can no longer pass each other
  GRAND = 4.6, // half as wide as whoever rules wants to be seen on
  COUNTRY = 3.8, // and outside the gates
  FREE = 0; // metres before the wall in force that nobody may build on: they lean on it, on either side
const LIFE = { wood: 42, daub: 85, stone: 230 },
  CATCH = { thatch: 0.55, shingle: 0.32, turf: 0.12, slab: 0.06, flat: 0.05 },
  STEPS = [];
for (let x = -2; x <= 2; x++)
  for (let z = -2; z <= 2; z++)
    if (abs(x) === 2 || abs(z) === 2 ? abs(x) === 1 || abs(z) === 1 : x || z) STEPS.push([x, z, hypot(x, z) * CELL]); // prettier-ignore

const many = n => (n === 1 ? 'one house' : `${n} houses`),
  reach = (o, nx, nz) => o.reduce((m, p) => max(m, p[0] * nx + p[1] * nz), -1e9),
  cut = v => round(v * 100) / 100,
  snap = o => o.map(p => p.map(cut)),
  at = (x, z) => {
    const i = round((x - X0) / CELL),
      j = round((z - Z0) / CELL);
    return i < 1 || j < 1 || i >= W - 1 || j >= H - 1 ? -1 : j * W + i;
  },
  spot = k => [X0 + (k % W) * CELL, Z0 + floor(k / W) * CELL];

// What is ordered from above, and what is talked into being: each happens once in a world, in this order, when there is somebody to do it.
const LAWS = [
    'has a gallows put up where everybody has to pass it',
    'has a bell rung at dusk, after which nobody may be in the street',
    'sends soldiers to collect what is owed, and has the doors taken off where nothing is',
    'forbids more than six people to stand together, except in church',
    'has every house counted, and everybody in it',
  ],
  TALKS = [
    'The queen in OF asks the wives of three masters what their husbands are afraid of. It is talked over all winter, at the well and over the washing. In spring the masters vote for a night watch, and think it was their idea',
    'Bread is carried out of the queen’s kitchen in OF to whoever is too old to come for it. The next time the ruler’s men ask a street for something, the street says yes',
    'A master in OF wants a widow out of her house by winter. For a month nobody’s wife will buy from him. The widow stays, and after that it is written down: nobody is put out between the first frost and the last',
    'The queen in OF stands godmother to a child from the huts outside the gate. After that it is awkward to forbid the others to sell inside, and nobody does',
    'Two families in OF have been killing each other for eleven years. Their grandmothers are seen at one table in the queen’s garden. There is a wedding by autumn',
    'The women who spin in OF agree on a price among themselves, and tell their husbands afterwards. The hall complains, and pays',
  ];
export class Growth {
  constructor(seed = 1) {
    this.seed = seed;
    this.r = rng(hash(seed, 1, 4120));
    this.land = new Land(seed);
    this.year = 0;
    this.next = 1;
    this.houses = []; // every house there ever was, in each of its forms
    this.plots = [];
    this.ways = [];
    this.places = [];
    this.rings = []; // walls
    this.tale = [];
    this.count = []; // [homes of the first, of the second, outside a wall] for every year
    this.live = new Map(); // plot id: { p, h: the house on it now, more: sheds }
    this.free = new Near(); // ways, water, walls, great buildings: nobody builds there
    this.lots = new Near(); // plots of today
    this.union = null;
    this.met = null;
    const h = i => hash(seed, i, 4121),
      pick = (l, v) => l[floor(v * l.length)];
    this.towns = [0, 1].map(i => {
      const id = `twin${i}`,
        parts = [pick(NAMES.town[i], h(i)), pick(NAMES.end[i], h(i + 2))],
        name = parts.join('');
      return {
        i,
        id,
        name,
        parts,
        first: this.land.first[i],
        rock: this.land.heights[i],
        homes: 0,
        list: [], // plots with somebody living there
        coin: 0,
        fear: 0.25,
        trade: 0.4 + 0.2 * h(i + 4),
        folk: ages(seed, id, YEARS),
        reigns: rulers(seed, id, i, YEARS),
        order: h(i + 6), // how much whoever rules likes a straight street
        crowd: 0, // who came and found nothing
        roads: [],
        ring: null,
        siege: 40 + 60 * h(i + 8),
      };
    });
    this.#ground();
    this.#begin();
  }
  // ------------------------------------------------------------------ squares
  #ground() {
    const n = W * H,
      { land } = this;
    this.high = new Float32Array(n);
    this.wet = new Float32Array(n);
    this.grain = new Float32Array(n);
    this.edge = new Uint8Array(n);
    this.bush = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const [x, z] = spot(k),
        f = land.field(x, z);
      this.high[k] = land.height(x, z);
      this.wet[k] = land.wet(x, z);
      this.grain[k] = f.turn;
      this.edge[k] = f.edge < 4.5;
      this.bush[k] = 0.5 * (1 + noise(x / 31, z / 31, 4122 + (this.seed % 79))) ** 1.5;
    }
    this.steps = new Near(); // from every door to its way
    this.outs = new Map();
    this.on = new Int32Array(n); // which way goes there, counted from 1
    this.built = new Uint8Array(n);
    this.barred = new Uint8Array(n); // 1: a wall in force, 2: one that is only in the way
    this.G = new Float64Array(n);
    this.back = new Int32Array(n);
    this.seen = new Int32Array(n);
    this.turn = 0;
    const l = land.river.pts.filter(p => abs(p[0]) < EAST + 40);
    for (let i = 1; i < l.length; i++) this.free.add(Object.assign(ringed(strip(l[i - 1], l[i], land.river.wide / 2 + 3)), { water: true })); // prettier-ignore
  }
  steep(x, z) {
    const e = 5,
      { land } = this;
    return hypot(land.height(x + e, z) - land.height(x - e, z), land.height(x, z + e) - land.height(x, z - e)) / (2 * e); // prettier-ignore
  }
  // The easiest way from a place to the nearest of some others. to: a set of squares, or how much one is wanted (k) => true.
  // old: how much less it costs where others have gone. through: what a house in the way costs. band(k): anything else that matters.
  #way(from, to, { old = 0.45, through = 30, limit = 1e9, band = null, grain = true } = {}) {
    const s = at(...from);
    if (s < 0) return null;
    const { G, back, seen } = this,
      turn = ++this.turn,
      ends = to instanceof Set ? k => to.has(k) : to,
      heap = [[0, s]];
    G[s] = 0;
    back[s] = -1;
    seen[s] = turn;
    while (heap.length) {
      const [g, i] = heap[0],
        last = heap.pop();
      if (heap.length) {
        let a = 0;
        for (;;) {
          let c = 2 * a + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= last[0]) break;
          heap[a] = heap[c];
          a = c;
        }
        heap[a] = last;
      }
      if (g > G[i]) continue;
      if (g > limit) return null;
      if (i !== s && ends(i)) {
        const l = [];
        for (let k = i; k >= 0; k = back[k]) l.push(k);
        return l.reverse();
      }
      const ix = i % W,
        iz = floor(i / W);
      for (const [dx, dz, l] of STEPS) {
        const x = ix + dx,
          z = iz + dz;
        if (x < 1 || z < 1 || x >= W - 1 || z >= H - 1) continue;
        const j = z * W + x,
          up = abs(this.high[j] - this.high[i]) / l,
          w = this.wet[j];
        let c = 1 + 55 * up * up + 5 * up + this.bush[j];
        if (w < 0) c += this.fords.some(f => hypot(f[0] - spot(j)[0], f[1] - spot(j)[1]) < 16) ? 2 : 34;
        else if (w < 7) c += 1.6;
        if (grain && !this.on[j]) {
          // between two pieces of land there is a way already; along the furrows one treads on little, across them on everything
          if (this.edge[j]) c *= 0.55;
          else c *= 0.8 + 0.75 * abs(sin(2 * (atan2(dz, dx) - this.grain[j])));
        }
        if (this.on[j]) c *= old;
        else if (this.built[j]) c += through;
        if (this.barred[j]) c += this.barred[j] === 1 ? 260 : 11;
        if (band) c = band(j, c);
        const v = g + l * c;
        if (seen[j] === turn && G[j] <= v) continue;
        G[j] = v;
        seen[j] = turn;
        back[j] = i;
        let a = heap.push([v, j]) - 1;
        const e = heap[a];
        while (a) {
          const p = (a - 1) >> 1;
          if (heap[p][0] <= v) break;
          heap[a] = heap[p];
          a = p;
        }
        heap[a] = e;
      }
    }
    return null;
  }
  // Squares become ways. Where it goes along another it is that one.
  #lay(cells, kind, { why = null, straight = false } = {}) {
    if (!cells || cells.length < 2) return [];
    const parts = [],
      made = [];
    let part = [cells[0]];
    for (const k of cells.slice(1)) {
      part.push(k);
      if (!this.on[k]) continue;
      if (part.length > 2 || !this.on[part[0]]) parts.push(part);
      part = [k];
    }
    if (part.length > 1) parts.push(part);
    for (const l of parts) {
      const thin = l.filter((_, i) => i % 3 === 0 || i === l.length - 1).map(spot),
        stray = straight ? 0.4 : kind === 'road' ? 3 : 2.2;
      let pts = worn(thin.map((p, i) => (i && i < thin.length - 1 ? [p[0] + stray * noise(p[0] / 19, p[1] / 19, 4123), p[1] + stray * noise(p[0] / 19, p[1] / 19, 4124)] : p))); // prettier-ignore
      for (const e of [0, pts.length - 1]) {
        const w = this.ways[this.on[e ? l.at(-1) : l[0]] - 1];
        if (w) pts[e] = along(w.pts, beside(w.pts, ...pts[e])[1]).slice(0, 2);
      }
      pts = pts.filter((p, i) => !i || hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.4);
      if (pts.length < 2) continue;
      made.push(this.#open(pts, kind, l, why));
    }
    return made;
  }
  #open(pts, kind, cells = [], why = null, half = HALF[kind], by = 0.25) {
    pts = snap(pts);
    const X = pts.map(p => p[0]),
      Z = pts.map(p => p[1]),
      w = { id: this.ways.length + 1, kind, since: this.year, born: this.year, died: null, pts, long: long(pts), half, box: [min(...X), max(...X), min(...Z), max(...Z)], why }; // prettier-ignore
    this.ways.push(w);
    for (const k of cells) if (k >= 0) this.on[k] ||= w.id;
    let gone = 0;
    for (let i = 1; i < pts.length; i++) {
      const s = Object.assign(ringed(strip(pts[i - 1], pts[i], w.half, 0.2)), { way: w, i });
      gone += this.#clear(s, 'way', by);
      this.free.add(s);
    }
    w.gone = gone;
    return w;
  }
  // Whatever people built on that ground is pulled down. Returns how many homes that were.
  #clear(o, why, by = 0.05) {
    let n = 0;
    for (const p of [...this.lots.at(...o.mid, o.R)])
      if (!apart(p.out, o, by)) {
        n += !!this.live.get(p.id)?.h;
        this.#leave(p, why);
      }
    return n;
  }
  // The nearest way: { w, i, x, z (on its middle), dx, dz, d }
  nearest(x, z, r = 40) {
    let b = null;
    for (const s of this.free.at(x, z, r)) {
      if (!s.way || s.way.died !== null) continue;
      const p = s.way.pts[s.i - 1],
        q = s.way.pts[s.i],
        u = q[0] - p[0],
        v = q[1] - p[1],
        ll = u * u + v * v || 1e-9,
        t = min(1, max(0, ((x - p[0]) * u + (z - p[1]) * v) / ll)),
        X = p[0] + u * t,
        Z = p[1] + v * t,
        d = hypot(X - x, Z - z);
      if (d < (b?.d ?? r)) b = { w: s.way, x: X, z: Z, dx: u / sqrt(ll), dz: v / sqrt(ll), d };
    }
    return b;
  }
  tell(kind, at, text, o = {}) {
    const e = { year: this.year, kind, at: at && at.map(round), text, ...o };
    this.tale.push(e);
    return e;
  }
  // ------------------------------------------------------------------ the first years
  #begin() {
    const { towns, land } = this,
      [A, B] = towns;
    this.fords = towns.map(t => [t.first[0], land.bank(t.first[0])]);
    const go = (from, to, kind = 'road') =>
        this.#lay(this.#way(from, new Set([at(...to)]), { old: 0.4 }), kind),
      rim = (x, z) => [x * (EAST - 12), z * (SOUTH - 12)],
      h = i => hash(this.seed, i, 4125);
    // The road from one ford to the other was there before either town, and is why they are where they are.
    go(A.first, B.first);
    const out = [
      [A, rim(-1, -0.35 + 0.3 * h(1))],
      [A, rim(-0.45 + 0.2 * h(2), -1)],
      [A, rim(-0.55 - 0.3 * h(3), 1)],
      [B, rim(1, 0.1 + 0.4 * h(4))],
      [B, rim(0.35 + 0.35 * h(5), 1)],
      [B, rim(0.5 + 0.3 * h(6), -1)],
    ];
    this.rims = out.map(([t, p]) => ({ t: t.i, p }));
    for (const [t, p] of out) go(t.first, p);
    for (const w of this.ways) {
      const t = towns.map(t => beside(w.pts, ...t.first)[0]);
      for (const i of [0, 1]) if (t[i] < 260) towns[i].roads.push(w);
    }
    this.centres();
    for (const t of towns) {
      this.tell('founded', t.first, t.i ? `${t.name}: some houses on the south bank, where the road comes down to the river` : `${t.name}: some houses by a ford, under a rock one could run to`, { town: t.i }); // prettier-ignore
      for (let i = 0; i < 7 + 3 * t.i; i++) this.#home(t, 0.25 + 0.3 * this.r());
    }
  }
  // What makes ground dear, and how far that is felt.
  centres() {
    const l = [];
    for (const t of this.towns) {
      const many = this.union !== null ? this.towns[0].homes + this.towns[1].homes : t.homes,
        r = 55 + 2.6 * sqrt(many);
      const mine = this.places.filter(p => p.died === null && p.town === t.i);
      if (!mine.some(p => p.kind === 'market')) l.push({ x: t.first[0], z: t.first[1], w: 0.75, r });
      for (const p of mine) {
        if (p.kind === 'market') l.push({ x: p.x, z: p.z, w: 0.95, r: r * (p.first ? 1 : 0.62) });
        else if (p.kind === 'seat') l.push({ x: p.x, z: p.z, w: 0.72, r: r * 0.6 });
        else if (p.kind === 'forecourt') l.push({ x: p.x, z: p.z, w: 0.8 + 0.05 * p.level, r: r * 0.45 });
        else if (p.kind === 'cathedral' || p.kind === 'exchange')
          l.push({ x: p.x, z: p.z, w: 0.85, r: r * 0.6 });
        else if (p.kind === 'church' || p.kind === 'guildhall') l.push({ x: p.x, z: p.z, w: 0.5, r: 45 });
        else if (p.rank > 1) l.push({ x: p.x, z: p.z, w: 0.45, r: 50 });
      }
    }
    this.mids = l;
  }
  // What the ground is worth, 0 to 1.
  worth(x, z) {
    let v = 0,
      s = 0;
    for (const c of this.mids) {
      const e = c.w * exp(-((hypot(c.x - x, c.z - z) / c.r) ** 1.25));
      s += e;
      if (e > v) v = e;
    }
    return min(1, max(0, 0.05 + v + 0.18 * (s - v) + 0.09 * noise(x / 38, z / 38, 4126)));
  }
  // Which wall in force stands round a place, if any, and how far off its line that is: [ring, metres outside].
  walled(x, z) {
    let near = null,
      d = 1e9;
    for (const g of this.rings) {
      if (g.left !== null || g.done > this.year) continue;
      const e = g.L.off(x, z);
      if (e < d) ((d = e), (near = g));
    }
    return [near, d];
  }
  // ------------------------------------------------------------------ somebody needs a roof
  // A threshold beside a way, somewhere people of that town would look.
  #look(t) {
    const r = this.r;
    let x, z;
    const gap = t.bare?.length > 12 && r() < 0.5 ? this.#gap(t) : null;
    if (gap) [x, z] = gap;
    else if (r() < 0.14 || !t.list.length) {
      const w = t.roads[floor(r() * t.roads.length)],
        p = along(w.pts, r() * w.long);
      if (min(...(t.list.length ? this.mids : [{ x: t.first[0], z: t.first[1], r: 40 }]).map(c => hypot(c.x - p[0], c.z - p[1]) - c.r * 2)) > 40) return null; // prettier-ignore
      [x, z] = [p[0] + 6 * (r() - 0.5), p[1] + 6 * (r() - 0.5)];
    } else {
      const p = t.list[floor(r() * t.list.length)],
        a = r() * 6.283,
        d = 6 + 42 * r();
      [x, z] = [p.mid[0] + cos(a) * d, p.mid[1] + sin(a) * d];
    }
    const n = this.nearest(x, z);
    if (!n) return null;
    const k = (x - n.x) * -n.dz + (z - n.z) * n.dx < 0 ? -1 : 1,
      nx = -n.dz * k,
      nz = n.dx * k,
      e = n.w.half + 0.12 + 0.5 * r() * r();
    return {
      x: n.x + nx * e,
      z: n.z + nz * e,
      fx: -nx,
      fz: -nz,
      w: n.w,
      way: n.w.kind === 'road' ? 'street' : n.w.kind,
    };
  }
  // Ground behind a wall on which nobody has built: worth more to anybody than a field, and so it fills until one can hardly get through.
  #bare(t) {
    const g = this.rings
      .filter(g => g.left === null && g.done <= this.year && (g.town === t.i || g.town === 2))
      .at(-1);
    if (!g) return void (t.bare = null);
    if (!g.in) {
      g.in = [];
      for (let k = 0; k < W * H; k++)
        if (this.wet[k] > 5 && within(g.line, ...spot(k)) && g.L.off(...spot(k)) < -2.5 && this.steep(...spot(k)) < 0.45) g.in.push(k); // prettier-ignore
    }
    const o = this.towns[1 - t.i].first;
    t.bare = g.in.filter(k => {
      if (this.built[k] || this.on[k]) return false; // prettier-ignore
      const [x, z] = spot(k);
      return g.town !== 2 || hypot(x - t.first[0], z - t.first[1]) < hypot(x - o[0], z - o[1]);
    });
  }
  #gap(t) {
    const k = t.bare[floor(this.r() * t.bare.length)];
    return this.built[k] || this.on[k] ? null : spot(k).map(v => v + CELL * (this.r() - 0.5));
  }
  // Between the houses, against the wall, behind somebody's back: whatever nobody has yet, somebody builds on, in exactly the shape that is left of it.
  // Whoever has a way before it gets a door there. Whoever has not makes it part of the house it leans on. Wood at first, and better later.
  #gaps(t) {
    const g = t.bare && this.rings.filter(g => g.left === null && g.done <= this.year && (g.town === t.i || g.town === 2)).at(-1); // prettier-ignore
    if (!g?.in) return;
    const { r } = this,
      o = this.towns[1 - t.i].first,
      age = this.year - g.done,
      { free, lots, steps } = this,
      near = function* (x, z, R) {
        yield* free.at(x, z, R);
        yield* steps.at(x, z, R);
        for (const p of lots.at(x, z, R)) yield p.out;
      },
      what = (x, z) => {
        for (const s of this.free.at(x, z, 1)) if (s.way && s.way.died === null && inside(s, x, z, -0.1)) return { way: s.way }; // prettier-ignore
        for (const p of this.lots.at(x, z, 1)) if (inside(p.out, x, z, -0.1) && !p.of && this.live.get(p.id)?.h?.state === 'stands') return { p }; // prettier-ignore
        return null;
      };
    // and there is an end to those who want to live here
    const all = this.towns[0].homes + this.towns[1].homes,
      want = min(1, max(0, (11200 - all) / 3400)),
      tries = floor(((g.in.length / 40) * smooth(-4, 25, age) + 4) * want),
      turn = age > 14 ? this.year % 8 : -1;
    let ways = 6;
    for (let n = 0; n < tries + (turn < 0 ? 0 : (g.in.length / 8) * want); n++) {
      // chance leaves some of it out, so once in eight years somebody looks at every place where a whole house would go
      const all = n >= tries,
        [x, z] = spot(g.in[all ? (((n - tries) * 8 + turn) * 7919) % g.in.length : floor(r() * g.in.length)]).map(v => v + CELL * (r() - 0.5)); // prettier-ignore
      if (g.town === 2 && hypot(x - t.first[0], z - t.first[1]) > hypot(x - o[0], z - o[1])) continue;
      if (this.land.wet(x, z) < 4 || this.steep(x, z) > 0.5) continue;
      const by = this.nearest(x, z, 40);
      if (by && by.d < by.w.half + 0.1) continue; // that is a street
      const yaw = by ? atan2(by.dx, by.dz) : 6.28 * r();
      // now and then a small court is left, because everybody round it would shout
      if (this.#court0(x, z)) continue;
      let l = odd([x, z], yaw, near, { wide: all ? 9 + 3 * r() : 7 + 7 * r(), thin: all ? 4 : 1.3 });
      if (!l || (all && (area(l) < 24 || narrow(l) < 4))) continue;
      const on = bounds(l, what),
        door = on.filter(s => s.on?.way && s.long > 2).sort((a, b) => b.long - a.long)[0];
      if (door && narrow(l) > 1.9 && (all || r() < 0.6 || !on.some(s => s.on?.p && s.long > 3))) {
        const c = door.x * door.nx + door.z * door.nz,
          deep = 6 + 4 * r();
        l = clip(l, -door.nx, -door.nz, deep - c);
        const m = middle(l),
          p = this.#plot(t, l, { fx: door.nx, fz: door.nz, way: door.on.way.kind === 'road' ? 'street' : door.on.way.kind }, min(0.6, 0.06 + 0.25 * r() + 0.3 * this.worth(...m))); // prettier-ignore
        p.odd = true;
        p.hut = false;
        if (this.#build(p, 'gap')) this.#own(p);
        continue;
      }
      // room for a house, and no way to it: somebody walks there first
      if (all && !door && ways > 0) {
        const got = this.#way([x, z], k => this.on[k] > 0, { old: 0, limit: 160 });
        if (got && got.length > 1 && got.length < 14) {
          this.#lay(got, 'alley');
          ways--;
          continue;
        }
      }
      const at = on.filter(s => s.on?.p && s.long > 1.6).sort((a, b) => b.long - a.long)[0];
      if (!at) continue;
      // as deep as beams reach from the wall of that house
      l = clip(l, at.nx * -1, at.nz * -1, 3.4 + 2.6 * r() - (at.x * at.nx + at.z * at.nz));
      if (l.length < 3 || area(l) < 5 || narrow(l) < 1.3) continue;
      this.#wing(t, l, at);
    }
  }
  #court0(x, z) {
    const S = 23,
      [i, j] = [floor(x / S), floor(z / S)],
      h = k => hash(i * 977 + j, k, 4503 + this.seed);
    return (
      h(1) < 0.3 && hypot((i + 0.3 + 0.4 * h(2)) * S - x, (j + 0.3 + 0.4 * h(3)) * S - z) < 3 + 1.6 * h(4)
    );
  }
  #wing(t, out, { nx, nz, on: { p: host } }) {
    const q = this.#plot(t, out, { fx: nx, fz: nz, way: 'alley' }, host.means),
      { h } = this.live.get(host.id);
    q.of = host.id;
    this.plots.push(q);
    this.lots.add(q);
    this.live.set(q.id, { p: q, more: [] });
    this.#mark(q, 1);
    this.#stand({ ...h, plot: q.id, kind: 'shed', hut: false, out: q.out, mid: q.mid, fx: nx, fz: nz, way: 'alley', since: this.year, state: 'stands', mat: 'wood', foot: false, reused: false, roof: this.r() < 0.3 ? 'thatch' : 'shingle', floors: 1, jetty: 0, door: 0.5, look: this.r(), means: h.means * 0.5, flues: false, size: area(q.out), top: 0, up: 0, faced: 0, why: 'gap' }); // prettier-ignore
  }
  // A shed that has leaned there for some years: the wall is knocked through, and it is a room of that house, with the same walls and the same roof.
  #room(p, s) {
    const { r, year } = this;
    if (!s) return this.#leave(p, 'sold');
    const h = this.live.get(p.of)?.h;
    if (h?.state !== 'stands') {
      // the house is gone. Whoever is on another side takes it, or it falls down
      const l = bounds(p.out, (x, z) => { for (const q of this.lots.at(x, z, 1)) if (q !== p && !q.of && inside(q.out, x, z, -0.1) && this.live.get(q.id)?.h?.state === 'stands') return q; return null; }).filter(e => e.on); // prettier-ignore
      if (l.length) p.of = l.sort((a, b) => b.long - a.long)[0].on.id;
      else if (r() < 0.08) this.#leave(p, 'sold');
      return;
    }
    if (h.up) return;
    if (s.kind === 'shed') {
      if (year - s.since > 8 && r() < 0.12 + 0.2 * h.means)
        this.#change(s, { kind: 'wing', since: year, mat: h.mat, foot: h.foot, reused: h.reused, roof: h.roof === 'flat' ? 'shingle' : h.roof, floors: max(1, h.floors - (r() < 0.55)), look: h.look, means: h.means, top: 0 }); // prettier-ignore
    } else if (s.floors < h.floors && r() < 0.03) this.#change(s, { floors: s.floors + 1 });
    else if (s.mat !== h.mat && year - s.since > 20 && r() < 0.05) this.#change(s, { mat: h.mat, roof: h.roof, look: h.look, means: h.means, foot: h.foot }); // prettier-ignore
  }
  // So many go there that carts can no longer pass: the ruler has the fronts on both sides taken back, and those who lived there build again behind.
  #wider(t) {
    const { r } = this;
    for (let i = 0; i < 6; i++) {
      const p = t.list[floor(r() * t.list.length)],
        w = this.nearest(...p.mid, 30)?.w;
      if (!w || !(w.kind in WIDER) || w.half >= WIDER[w.kind] || w.long < 25 || w.why === 'bridge') continue;
      const many = this.homes(...along(w.pts, w.long / 2), 60);
      if (many < { road: 45, street: 110, lane: 190 }[w.kind]) continue;
      w.died = this.year;
      for (let i = 1; i < w.pts.length; i++) for (const s of [...this.free.at(...w.pts[i], 12)]) if (s.way === w) this.free.del(s); // prettier-ignore
      const n = { ...w, id: this.ways.length + 1, born: this.year, died: null, half: min(WIDER[w.kind], w.half + 0.45) }; // prettier-ignore
      this.ways.push(n);
      for (let k = 0; k < this.on.length; k++) if (this.on[k] === w.id) this.on[k] = n.id;
      for (const t of this.towns) t.roads = t.roads.map(q => (q === w ? n : q));
      n.gone = 0;
      for (let i = 1; i < n.pts.length; i++) {
        const s = Object.assign(ringed(strip(n.pts[i - 1], n.pts[i], n.half, 0.2)), { way: n, i });
        n.gone += this.#clear(s, 'way', 0.3);
        this.free.add(s);
      }
      return;
    }
  }
  // means: 0 has nothing, 1 is rich. Returns the plot they live on now, or null.
  #home(t, means, why = null) {
    const r = this.r,
      l = [],
      loved = min(1, t.fear * 1.4);
    for (let i = 0; i < 46 && l.length < 7; i++) {
      const s = this.#look(t);
      if (!s || abs(s.x) > EAST - 30 || abs(s.z) > SOUTH - 30) continue;
      const v = this.worth(s.x, s.z),
        [g, off] = this.walled(s.x, s.z),
        inner = g && off < 0,
        rent = v + (inner ? 0.14 : 0);
      if (rent > means + 0.2 + 0.1 * r()) continue;
      if (g && off > 0 && off < FREE && t.fear > 0.12) continue;
      s.v = v;
      s.score = 1.2 * v + (inner ? 0.25 * loved : 0) + (s.w.kind === 'road' ? 0.14 : 0) - 2 * this.steep(s.x, s.z) + 0.25 * r() - (inner ? 0 : 0.1 * means) + 0.03 * min(7, this.homes(s.x, s.z, 13)); // prettier-ignore
      l.push(s);
    }
    l.sort((a, b) => b.score - a.score);
    for (const s of l) {
      const p = this.#settle(t, s, means, why);
      if (p) return p;
    }
    return null;
  }
  #settle(t, s, means, why) {
    const r = this.r,
      [g, off] = this.walled(s.x, s.z),
      outside = !(g && off < 0),
      hut = means < 0.17 && outside && this.year > 25,
      wide = hut ? 2.9 + 1.6 * r() : (outside ? 4.2 : 3.5) + (outside ? 4 : 2.8) * r() + 3.4 * means,
      deep = hut ? 3.2 + 1.5 * r() : outside ? 7 + 8 * r() : 5.8 + 5.5 * r() + 2 * means,
      o = this.#piece(s, wide, deep);
    if (!o || area(o) < (hut ? 7.5 : 15) || narrow(o) < (hut ? 2.3 : 3.1)) return null;
    const p = this.#plot(t, o, s, min(1, max(0, means)));
    p.hut = hut;
    if (!this.#build(p, why)) return null;
    this.#own(p);
    return p;
  }
  // The ground there is for somebody who would like so much at that threshold: cut back by everybody who was there first.
  #piece({ x, z, fx, fz }, wide, deep, keep = 0.75, own = null) {
    const r = this.r,
      put = (u, v) => [x - fz * u - fx * v, z + fx * u - fz * v],
      off = (r() - 0.5) * 0.3,
      k = (r() - 0.5) * 0.12, // nobody had a square
      door = put(0, keep);
    let o = [put(-wide * (0.5 + off), 0), put(wide * (0.5 - off), 0), put(wide * (0.5 - off) + deep * k, deep), put(-wide * (0.5 + off) + deep * k, deep)]; // prettier-ignore
    if (area(o) < 0) o.reverse();
    ringed(o);
    for (const b of this.free.at(...o.mid, o.R)) if (!(o = giveWay(o, b, 0, door))) return null;
    const m = middle(o),
      R = max(...o.map(p => hypot(p[0] - m[0], p[1] - m[1])));
    for (const b of this.steps.at(...m, R))
      if (b.plot !== own && !(o = giveWay(o, b, 0.02, door))) return null;
    for (const p of this.lots.at(...m, R)) if (!(o = giveWay(o, p.out, 0.02, door))) return null;
    return o.length > 2 && inside(o, ...door, 0.3) ? o : null;
  }
  #plot(t, out, { fx, fz, way }, means) {
    out = snap(out);
    const mid = middle(out);
    return { id: this.next++, town: t.i, out, mid, R: max(...out.map(p => hypot(p[0] - mid[0], p[1] - mid[1]))), fx, fz, to: atan2(fz, fx) * 1000, way, means, side: this.r() < 0.5 ? 1 : -1, gap: 0, free: null, born: this.year, died: null }; // prettier-ignore
  }
  #own(p) {
    this.plots.push(p);
    this.lots.add(p);
    const l = this.live.get(p.id) ?? { more: [] };
    l.p = p;
    this.live.set(p.id, l);
    const t = this.towns[p.town];
    p.at = t.list.push(p) - 1;
    this.#mark(p, 1);
  }
  #mark(p, d) {
    const k = at(...p.mid);
    if (k >= 0) this.built[k] = max(0, this.built[k] + d);
  }
  front(o, fx, fz) {
    let b = null;
    sides(o).forEach(([x, z], i) => {
      const k = x * fx + z * fz;
      if (k > 0.9 && (!b || k > b.k)) {
        const p = o[i],
          q = o[(i + 1) % o.length];
        b = { i, k, long: hypot(q[0] - p[0], q[1] - p[1]) };
      }
    });
    return b;
  }
  // The house on a plot: towards the way, with a yard behind it where there is ground for one.
  #build(p, why) {
    const r = this.r,
      { fx, fz, out, means } = p,
      face = reach(out, fx, fz),
      full = reach(out, -fx, -fz) + face,
      deep = full < 9 || p.noble ? full : min(full, 5.4 + 3.6 * r() + 2 * means),
      tx = -fz * p.side,
      tz = fx * p.side;
    let o = out;
    if (full - deep > 0.6 && !p.odd) o = clip(o, -fx, -fz, deep - face);
    const w = reach(o, tx, tz) + reach(o, -tx, -tz),
      room = 7 + 3.5 * means;
    if (w > room * 1.5 && !p.hut && !p.odd && !p.noble)
      o = clip(o, -tx, -tz, reach(o, -tx, -tz) - (w - room * (1.05 + 0.3 * r())));
    if (o.length < 3 || area(o) < (p.hut || p.odd ? 6 : 13) || narrow(o) < (p.hut ? 2.2 : p.odd ? 1.9 : 2.9))
      return null;
    o = snap(o);
    const F = this.front(o, fx, fz);
    if (!F || F.long < 1.9) return null;
    const v = this.worth(...p.mid),
      late = smooth(90, 270, this.year),
      a = area(o),
      m = middle(o),
      old = this.rings.some(g => g.left !== null && abs(g.L.off(...m)) < 45), // stones for the taking
      q = r() + 0.95 * (means - 0.45) + 0.45 * late + (old ? 0.2 : 0),
      mat = p.noble ? 'stone' : p.hut || why === 'gap' ? 'wood' : q > 1.2 ? 'stone' : q > 0.42 ? 'daub' : 'wood',
      roof = p.noble ? 'slab' : p.hut ? (r() < 0.55 ? 'turf' : 'thatch') : r() < (this.towns[p.town].rule ? 0.12 : 0.78) - 0.35 * means ? 'thatch' : mat === 'stone' && r() < 0.5 ? 'slab' : means < 0.25 && r() < 0.4 ? 'turf' : 'shingle'; // prettier-ignore
    let floors =
      p.hut || why === 'gap' ? 1 : 1 + (r() < 0.08 + late * (0.1 + 1.1 * v)) + (r() < 0.6 * late * v);
    if (a < 24) floors = min(floors, 2);
    if (p.noble) floors = 3 + (r() < 0.35);
    return this.#stand({
      plot: p.id,
      town: p.town,
      kind: 'house',
      hut: !!p.hut,
      out: o,
      fx,
      fz,
      mid: m,
      way: p.way,
      since: this.year,
      state: 'stands',
      mat,
      foot: mat !== 'wood' || old,
      reused: old && mat !== 'wood',
      roof,
      floors,
      jetty: mat === 'daub' && r() < 0.5 ? cut((p.way === 'street' ? 0.45 : 0.25) + 0.3 * r()) : 0,
      door: F.long < 3.4 ? 0.5 : cut(0.28 + 0.44 * r()),
      look: r(),
      means,
      flues: mat === 'stone' || late * means > 0.25,
      size: cut(a),
      turn: 0,
      over: 0,
      top: 0,
      up: 0,
      faced: p.noble ? this.year : 0,
      why,
    });
  }
  // Where the door goes: to whatever place on the front has the shortest way out that nobody's house is in. That way stays free from then on.
  #doorway(h) {
    const o = h.out,
      own = q => q.id === h.plot,
      F = this.front(o, h.fx, h.fz),
      l = sides(o).map(([x, z], i) => ({ x, z, i, long: hypot(o[(i + 1) % o.length][0] - o[i][0], o[(i + 1) % o.length][1] - o[i][1]) })); // prettier-ignore
    let best = null;
    this.#shut(h.plot);
    for (const s of l.sort((a, b) => (b.i === F?.i) - (a.i === F?.i) || b.long - a.long)) {
      if (s.long < 1.5 || (h.up && s.i !== F?.i)) continue;
      for (const t of h.up ? [h.door] : [h.door, 0.5, 0.36, 0.64, 0.25, 0.75]) {
        if (min(t, 1 - t) * s.long < 0.6) continue;
        const e = o[(s.i + 1) % o.length],
          x = o[s.i][0] + (e[0] - o[s.i][0]) * t,
          z = o[s.i][1] + (e[1] - o[s.i][1]) * t,
          p = [x + s.x * 0.75, z + s.z * 0.75],
          w = this.nearest(...p, 9);
        if (!w || (best && best.d <= w.d + 0.4)) continue;
        const way = [ringed(strip([x + s.x * 0.1, z + s.z * 0.1], [x + s.x, z + s.z], 0.5, 0)), ringed(strip(p, [w.x, w.z], 0.45, 0))]; // prettier-ignore
        if (way.some(a => [...this.lots.at(...a.mid, a.R)].some(q => !own(q) && !apart(q.out, a, 0.06)) || !apart(clip(o, -s.x, -s.z, -(x * s.x + z * s.z) - 0.02), way[1], 0.12))) continue; // prettier-ignore
        best = { d: w.d, t, s, way };
      }
      if (best) break; // the front if it can be done there
    }
    if (!best) return false;
    if (best.s.i !== F?.i) ((h.fx = best.s.x), (h.fz = best.s.z));
    h.door = cut(best.t);
    for (const a of best.way) this.steps.add(Object.assign(a, { plot: h.plot }));
    this.outs.set(h.plot, best.way);
    return true;
  }
  #shut(plot) {
    for (const a of this.outs.get(plot) ?? []) this.steps.del(a);
    this.outs.delete(plot);
  }
  // A house, or a house in another form, stands from this year on.
  #stand(h) {
    h = { ...h, id: this.next++, born: this.year, died: null };
    if (h.kind === 'house' && h.state === 'stands' && !this.#doorway(h)) this.lost = (this.lost ?? 0) + 1;
    this.houses.push(h);
    let l = this.live.get(h.plot);
    if (!l) this.live.set(h.plot, (l = { more: [] }));
    if (h.kind === 'house') {
      if (l.h) l.h.died = this.year;
      l.h = h;
    } else l.more.push(h);
    return h;
  }
  #change(h, o) {
    const l = this.live.get(h.plot);
    if (h.born === this.year) return Object.assign(h, o);
    if (h.kind === 'house') return this.#stand({ ...h, ...o });
    h.died = this.year;
    l.more.splice(l.more.indexOf(h), 1);
    return this.#stand({ ...h, ...o });
  }
  // Nobody has that ground any more.
  #leave(p, why) {
    const l = this.live.get(p.id);
    if (!l) return;
    for (const h of [l.h, ...l.more]) if (h) ((h.died = this.year), (h.end = why));
    p.died = this.year;
    this.live.delete(p.id);
    this.#shut(p.id);
    this.lots.del(p);
    this.#mark(p, -1);
    this.#unlist(p);
    if (why && why !== 'sold' && p.of === undefined)
      this.towns[p.town].adrift = (this.towns[p.town].adrift ?? 0) + 1;
  }
  #unlist(p) {
    const l = this.towns[p.town].list;
    if (p.at === undefined || l[p.at] !== p) return;
    const e = l.pop();
    if (e !== p) ((l[p.at] = e), (e.at = p.at));
    p.at = undefined;
  }
  // ------------------------------------------------------------------ new ways
  // Somebody goes across the fields to where nobody has built yet, always the same way, until it is a lane.
  #lane(t) {
    const r = this.r;
    if (!t.list.length) return false;
    for (let i = 0; i < 26; i++) {
      const p = t.list[floor(r() * t.list.length)],
        a = r() * 6.283,
        d = 24 + 46 * r(),
        gap = t.bare?.length > 12 && r() < 0.65 ? this.#gap(t) : null,
        [x, z] = gap ?? [p.mid[0] + cos(a) * d, p.mid[1] + sin(a) * d],
        k = at(x, z);
      if (k < 0 || this.wet[k] < 9 || this.built[k] || this.barred[k] || this.steep(x, z) > 0.4) continue;
      const v = this.worth(x, z),
        near = this.nearest(x, z, 60),
        [g, off] = this.walled(x, z),
        inner = g && off < 0,
        need = inner ? 10.5 + 5 * (1 - min(1, v * 1.5)) : 15 + 13 * (1 - min(1, v * 1.5));
      if (!near || near.d < need || near.d > need + 34) continue;
      if (g && off > 0 && off < FREE + 4) continue;
      const got = this.#way([x, z], k => this.on[k] > 0, { old: 0, limit: 340 });
      if (!got) continue;
      const poor = !(g && off < 0) && v < 0.3,
        kind = poor ? (r() < 0.5 ? 'alley' : 'lane') : inner ? (r() < 0.62 ? 'alley' : 'lane') : r() < 0.4 ? 'street' : 'lane', // prettier-ignore
        end = spot(got.at(-1));
      this.#lay(got, kind);
      if (r() < 0.72) {
        // most go on until they come out somewhere else. The others stop at somebody's fence
        const on = this.#way([x, z], k => this.on[k] > 0 && hypot(spot(k)[0] - end[0], spot(k)[1] - end[1]) > near.d * 1.5, { old: 4, limit: 420 }); // prettier-ignore
        if (on && on.length < 26) this.#lay(on, kind === 'street' && r() < 0.5 ? 'lane' : kind);
      }
      return true;
    }
    return false;
  }
  // In between the houses, round a corner, and out on the other side or to a wall.
  #alley(t) {
    const r = this.r;
    for (let i = 0; i < 18; i++) {
      const s = this.#look(t);
      if (!s) continue;
      const v = this.worth(s.x, s.z);
      const [g, off] = this.walled(s.x, s.z),
        inner = g && off < 0;
      if (v < (inner ? 0.07 : 0.22) + 0.2 * r() || this.homes(s.x, s.z, 24) < (inner ? 6 : 9)) continue;
      let a = atan2(-s.fz, -s.fx) + 0.7 * (r() - 0.5),
        x = s.x,
        z = s.z;
      const pts = [[x + s.fx * 0.5, z + s.fz * 0.5]],
        legs = 2 + floor(2.6 * r());
      let out = false,
        gone = null;
      for (let j = 0; j < legs && !out; j++) {
        const L = j ? 6 + 9 * r() : 9 + 6 * r();
        let l = 0;
        for (; l < L; l += 0.7) {
          const X = x + cos(a) * (l + 0.9),
            Z = z + sin(a) * (l + 0.9),
            hit = this.#hit(X, Z);
          if (!hit) continue;
          // one poor house may have to go for it
          if (!gone && hit.out && !hit.way && (this.live.get(hit.id)?.h?.means ?? 1) < 0.4 && !j) {
            gone = hit;
            continue;
          }
          if (hit === gone) continue;
          out = true;
          if (hit.way) l += 1;
          break;
        }
        x += cos(a) * l;
        z += sin(a) * l;
        pts.push([x, z]);
        a += (r() < 0.5 ? -1 : 1) * (0.6 + 0.9 * r());
      }
      if (long(pts) < 11 || pts.some(p => at(...p) < 0)) continue;
      const cells = [];
      for (let d = 0, L = long(pts); d <= L; d += 3) cells.push(at(...along(pts, d)));
      const w = this.#open(pts, 'alley', cells);
      w.court = !out && r() < 0.6;
      return true;
    }
    return false;
  }
  #hit(x, z) {
    const by = o => sides(o).every(([a, b, c]) => a * x + b * z < c + 0.75);
    for (const o of this.free.at(x, z, 1)) if (by(o)) return o;
    for (const p of this.lots.at(x, z, 1)) if (by(this.live.get(p.id)?.h?.out ?? p.out)) return p;
    return null;
  }
  // ------------------------------------------------------------------ great things: a piece of ground for one purpose
  // Room for something wide and deep beside a way near a place. like(x, z): how well it suits. What stands there has to be paid for or is in the way.
  #claim(
    kind,
    [wide, deep],
    [cx, cz],
    r0,
    like = () => 0,
    { most = 6, set = 0.75, over = false, o = {} } = {},
  ) {
    const r = this.r;
    let b = null;
    const looked = new Set();
    for (const s of this.free.at(cx, cz, r0)) {
      if (!s.way || s.way.died !== null || s.way.kind === 'alley' || looked.has(s)) continue;
      looked.add(s);
      const p = s.way.pts[s.i - 1],
        q = s.way.pts[s.i],
        l = hypot(q[0] - p[0], q[1] - p[1]) || 1,
        dx = (q[0] - p[0]) / l,
        dz = (q[1] - p[1]) / l,
        x = (p[0] + q[0]) / 2,
        z = (p[1] + q[1]) / 2;
      if (hypot(x - cx, z - cz) > r0 || (looked.size > 160 && r() < 0.5)) continue;
      for (const k of [-1, 1]) {
        const e = s.way.half + set + deep / 2,
          X = x - dz * k * e,
          Z = z + dx * k * e,
          v = like(X, Z) - hypot(X - cx, Z - cz) / 90 - this.steep(X, Z) * 6;
        if (v < (b?.v ?? -1e9) || at(X, Z) < 0) continue;
        const yaw = atan2(dz * k, -dx * k),
          out = ringed(turned({ x: X, z: Z, yaw, wide, deep }, 0.4));
        let cost = 0,
          ok = true;
        for (const f of this.free.at(...out.mid, out.R)) if (!apart(f, out, 0.05)) (over && f.way && f.way !== s.way && f.way.kind !== 'road' && f.way.why !== 'bridge' ? (cost += 0.3) : (ok = false)); // prettier-ignore
        if (!ok) continue;
        const gone = [];
        for (const f of this.lots.at(...out.mid, out.R)) if (!apart(f.out, out, 0.05)) (gone.push(f), (cost += 0.12 + 0.5 * f.means)); // prettier-ignore
        if (gone.length > most || v - cost < (b?.v ?? -1e9)) continue;
        b = { v: v - cost, x: X, z: Z, yaw, out, gone };
      }
    }
    if (!b) return null;
    if (over) {
      const [X, Z] = [0, 1].map(i => b.out.map(p => p[i])),
        l = [...b.out, b.out[0]];
      for (const w of [...this.ways]) this.#undo(w, p => within(b.out, ...p) || beside(l, ...p)[0] < w.half + 0.3, [min(...X), max(...X), min(...Z), max(...Z)]); // prettier-ignore
    }
    return this.#found(kind, { x: b.x, z: b.z, yaw: b.yaw, wide, deep, ...o }, b.out, b.gone);
  }
  #found(kind, o, out, gone = []) {
    for (const p of gone) this.#leave(p, kind);
    const p = { id: this.next++, kind, born: this.year, died: null, gone: gone.length, ...o };
    p.ground = out;
    out.place = p;
    this.free.add(out);
    this.places.push(p);
    for (let k of this.#under(out)) this.built[k] = min(250, this.built[k] + 3);
    return p;
  }
  #under(o) {
    const l = [];
    for (let x = o.mid[0] - o.R; x <= o.mid[0] + o.R; x += CELL)
      for (let z = o.mid[1] - o.R; z <= o.mid[1] + o.R; z += CELL) if (inside(o, x, z)) l.push(at(x, z));
    return l.filter(k => k >= 0);
  }
  #end(p, why) {
    p.died = this.year;
    p.end = why;
    this.free.del(p.ground);
    for (const k of this.#under(p.ground)) this.built[k] = max(0, this.built[k] - 3);
  }
  // The same ground for something else from now on. What stands there keeps its walls.
  #turn(p, o) {
    p.died = this.year;
    const n = { ...p, id: this.next++, born: this.year, died: null, was: [...(p.was ?? []), p.kind], ...o };
    p.ground.place = n;
    this.places.push(n);
    return n;
  }
  place(kind, t) {
    return this.places.find(p => p.died === null && p.kind === kind && (t === undefined || p.town === t));
  }
  homes(x, z, r) {
    let n = 0;
    for (const p of this.lots.at(x, z, r)) n += p.at !== undefined;
    return n;
  }
  // An open piece of ground where ways meet, and everybody may put a stall.
  #market(t, [x, z], text, o = {}) {
    let best = null;
    for (const s of this.free.at(x, z, 75)) {
      if (!s.way || s.way.kind === 'alley' || s.way.died !== null) continue;
      const w = s.way,
        [mx, mz] = middle(s.map(p => p)),
        p = w.pts[s.i - 1],
        q = w.pts[s.i],
        l = hypot(q[0] - p[0], q[1] - p[1]) || 1,
        dx = (q[0] - p[0]) / l,
        dz = (q[1] - p[1]) / l;
      for (const k of [-1, 1]) {
        const L = 30 + 22 * this.r(),
          D = 15 + 11 * this.r(),
          put = (u, v) => [mx + dx * u - dz * k * v, mz + dz * u + dx * k * v],
          e = w.half - 0.2,
          c = [put(-L / 2, e), put(L / 2, e), put(L * (0.28 + 0.2 * this.r()), e + D * (0.75 + 0.4 * this.r())), put(-L * (0.28 + 0.2 * this.r()), e + D * (0.75 + 0.4 * this.r()))], // prettier-ignore
          out = ringed(area(c) < 0 ? c.reverse() : c);
        if (area(out) < 260 || out.some(p => at(...p) < 0)) continue;
        let ok = true;
        for (const f of this.free.at(...out.mid, out.R)) if ((!f.way || f.way.kind === 'road') && f.way !== w && !apart(f, out, 0.3)) ok = false; // prettier-ignore
        if (!ok || this.steep(...out.mid) > 0.16) continue;
        const gone = [...this.lots.at(...out.mid, out.R)].filter(p => !apart(p.out, out, 0.05)),
          v = -hypot(out.mid[0] - x, out.mid[1] - z) / 40 - gone.length * 0.12 + 0.4 * (w.kind === 'road') - this.steep(...out.mid) * 6; // prettier-ignore
        if (!best || v > best.v) best = { v, out, gone, yaw: atan2(-dz, dx), L, D };
      }
    }
    if (!best) return null;
    const p = this.#found('market', { x: best.out.mid[0], z: best.out.mid[1], yaw: best.yaw, wide: best.L, deep: best.D, town: t.i, out: best.out.map(p => p), ...o }, best.out, best.gone); // prettier-ignore
    this.tell('market', [p.x, p.z], text(p), { town: t.i, place: p.id });
    return p;
  }
  // ------------------------------------------------------------------ walls
  // Whether whoever rules has a wall built, and where it goes.
  // half: both towns have one ruler, but there is still too much open ground between them for one wall, so each side gets its own.
  #wall(t, half = false) {
    const one = this.union !== null && !half,
      purse = half ? this.towns[this.ruler] : t,
      each = () => this.towns.forEach(t => this.#wall(t, true)),
      old = this.rings.filter(g => g.left === null && (one || g.town === t.i));
    if (old.some(g => g.done > this.year - 42)) return;
    const mine = one ? this.towns.flatMap(t => t.list) : t.list,
      out = mine.filter(p => !old.some(g => within(g.line, ...p.mid)));
    if (
      !old.length
        ? mine.length < 85
        : out.length <
            (!one ? (half ? 0.4 : 0.62) : old.length > 1 ? 0.1 : 0.4) * (mine.length - out.length) ||
          out.length < 130
    )
      return;
    const want =
      (one ? max(...this.towns.map(t => t.fear)) : t.fear) +
      0.35 * smooth(0.6, 1.6, out.length / max(60, mine.length - out.length));
    if (want < 0.42) return;
    // which squares. One city with a wall round each half of it is a reason by itself
    const m = new Uint8Array(W * H);
    for (const p of mine) {
      const k = at(...p.mid);
      if (k >= 0) m[k] = 1;
    }
    for (const p of this.places)
      if (p.died === null && (one || p.town === t.i)) {
        for (const k of this.#under(p.ground)) m[k] ||= 1;
        // no wall goes over a great building, nor so near that one could jump
        if (['cathedral', 'seat', 'forecourt'].includes(p.kind))
          for (let x = -48; x <= 48; x += CELL)
            for (let z = -48; z <= 48; z += CELL) {
              const k = at(p.x + x, p.z + z);
              if (k >= 0 && hypot(x, z) < 48 && this.wet[k] > 5) m[k] ||= 1;
            }
      }
    for (let k = 0; k < m.length; k++) if (old.length && old.some(g => within(g.line, ...spot(k)))) m[k] = 2;
    const from = (one ? this.towns : [t]).flatMap(t => {
        const l = [];
        for (let x = -30; x <= 30; x += 6)
          for (let z = -30; z <= 30; z += 6) l.push(at(t.first[0] + x, t.first[1] + z));
        return l;
      }),
      may = k => k >= 0 && this.wet[k] > 5;
    let b = blob(GRID, m, from);
    b = heed(GRID, b, this.high, may, { keep: k => m[k] === 2 });
    if (old.length)
      b = heed(GRID, clear(GRID, b, m), this.high, may, { keep: k => m[k] === 2, horn: one ? 42 : 30 });
    // nobody walls in what is somebody else's
    if (!one) {
      const o = this.towns[1 - t.i],
        theirs = this.rings.filter(g => g.town === o.i && g.left === null);
      for (let k = 0; k < b.length; k++) {
        if (!b[k] || m[k] === 2) continue;
        const [x, z] = spot(k);
        if (hypot(x - o.first[0], z - o.first[1]) < hypot(x - t.first[0], z - t.first[1]) + 40 || theirs.some(g => g.L.off(x, z) < 26)) b[k] = false; // prettier-ignore
      }
    }
    if (one && !this.towns.every(t => b[at(...t.first)])) return each(); // not yet one place
    const loop = trace(GRID, b);
    if (loop.length < 60) return;
    if (one && !this.towns.every(t => within(loop, ...t.first))) return each();
    const { line, fresh } = join(loop, old.map(g => g.line)); // prettier-ignore
    if (fresh < 90) return;
    const cost = fresh * 0.13 + 15;
    if (purse.coin < cost) return;
    purse.coin -= cost;
    this.#raise(t, line, fresh, old, out.length, one);
  }
  #raise(t, line, fresh, old, many, one) {
    const plan = this.#plan(line),
      gates = [];
    for (const w of this.ways
      .filter(w => w.kind === 'road' && w.died === null)
      .sort((a, b) => (b.why === 'grand') - (a.why === 'grand')))
      for (let i = 1; i < w.pts.length; i++) {
        if (within(line, ...w.pts[i - 1]) === within(line, ...w.pts[i])) continue;
        const p = w.pts[i],
          same = old.flatMap(g => g.gates).find(g => hypot(g.x - p[0], g.z - p[1]) < 34 && old.some(o => abs(o.L.off(g.x, g.z)) < 30 && !within(shrunk(line, 12), g.x, g.z))); // prettier-ignore
        if (gates.some(g => hypot(g.x - p[0], g.z - p[1]) < 45)) continue;
        gates.push(same ?? { x: p[0], z: p[1], out: atan2(p[1] - plan.about[1], p[0] - plan.about[0]) });
      }
    // and where a smaller street goes out that many use, a smaller gate, if the next one is far
    for (const w of this.ways.filter(w => w.died === null && (w.kind === 'street' || w.kind === 'lane')))
      for (let i = 1; i < w.pts.length; i++) {
        if (within(line, ...w.pts[i - 1]) === within(line, ...w.pts[i])) continue;
        const p = w.pts[i];
        if (gates.some(g => hypot(g.x - p[0], g.z - p[1]) < 125) || this.homes(...p, 60) < 14) continue;
        gates.push({ x: p[0], z: p[1], out: atan2(p[1] - plan.about[1], p[0] - plan.about[0]), small: true });
        w.kind = 'street';
      }
    const years = max(4, round(fresh / (one ? 180 : 95))),
      ring = { id: this.rings.length, town: one ? 2 : t.i, line, gates, born: this.year, year: this.year, done: this.year + years, left: null, fresh, over: old.map(g => g.id) }, // prettier-ignore
      site = { id: t.id, plan, y: (x, z) => this.land.height(x, z) };
    let L;
    try {
      L = new Line(site, { line, gates, year: this.year });
    } catch (e) {
      this.tell('fault', line[0], `A wall could not be drawn: ${e.message}`);
      return;
    }
    ring.L = L;
    // what stands in its way
    const strips = [];
    for (const p of L.parts) strips.push(Object.assign(ringed(strip(L.at(p.side, p.u0), L.at(p.side, p.u1), THICK + 0.6)), { wall: ring, part: p.i })); // prettier-ignore
    for (const g of L.gates) strips.push(Object.assign(ringed(turned({ x: g.x, z: g.z, yaw: atan2(g.nx, g.nz), wide: 2 * GATE, deep: 13 })), { wall: ring, gate: g.i })); // prettier-ignore
    let gone = 0;
    for (const s of strips) {
      if (s.area < 0) s.reverse();
      const shared = old.some(o => abs(o.L.off(...s.mid)) < 3);
      if (!shared) gone += this.#clear(s, 'wall');
      for (const p of this.places)
        if (
          p.died === null &&
          p.kind !== 'cathedral' &&
          (!p.out || p.kind === 'forecourt') &&
          !apart(p.ground, s, 0.3)
        )
          this.#end(p, 'wall');
      this.free.add(s);
    }
    // the steps on its inside: that ground stays free, and a path leads to it
    for (const k of L.keeps()) {
      const s = Object.assign(ringed(turned(k)), { keep: ring });
      if (s.area < 0) s.reverse();
      this.#clear(s, 'wall');
      this.free.add(s);
      const c = this.#way([k.x, k.z], k => this.on[k] > 0, { old: 0, limit: 160 });
      if (c && c.length < 14) this.#lay(c, 'alley', { why: 'watch' });
    }
    ring.strips = strips;
    ring.gone = gone;
    this.rings.push(ring);
    this.#bar(ring, 1);
    // the wide road goes out even where there was no room for a gatehouse
    for (const w of this.ways) if (w.why === 'grand' && w.died === null) this.#broken(w.pts, w.half, ring);
    const n = old.length;
    this.tell('wall', L.gates[0] ? [L.gates[0].x, L.gates[0].z] : line[0], one
      ? `${this.rings.some(g => g !== ring && g.town === 2) ? 'A second' : 'One'} wall round both towns is begun: ${round(fresh)} metres of it are new. ${many} houses stood outside every wall there was`
      : n ? `${t.name} begins another wall, further out: ${many} houses stand outside the old one${gone ? `, and ${gone} that are in its way are pulled down` : ''}`
        : `${t.name} begins its first wall, round ${this.towns[t.i].homes} houses`, { town: t.i, ring: ring.id }); // prettier-ignore
  }
  #plan(line, ways = this.ways.filter(w => w.died === null)) {
    return { id: 'twin', line, ways, river: this.land.river, dry: false, about: middle(line), inside: (x, z) => within(line, x, z) }; // prettier-ignore
  }
  #bar(ring, v) {
    const { L } = ring;
    for (const p of L.parts)
      for (let u = p.u0; u < p.u1; u += 3) {
        const k = at(...L.at(p.side, u));
        if (k >= 0) this.barred[k] = p.fate === 'gone' ? 0 : v;
      }
    // through the gatehouses it is free
    for (const g of L.gates) for (let a = -9; a <= 9; a += 3) for (let b = -6; b <= 6; b += 3) {
      const k = at(g.x + g.nx * a + g.nz * b, g.z + g.nz * a - g.nx * b);
      if (k >= 0) this.barred[k] = 0;
    } // prettier-ignore
  }
  // The new wall stands: those inside it are only in the way from now on.
  #finished(ring) {
    const t = this.towns[ring.town === 2 ? 0 : ring.town],
      old = this.rings.filter(g => ring.over.includes(g.id));
    for (const g of old) {
      g.left = this.year;
      g.L.left = this.year;
      g.L.next = ring.L;
      this.#bar(g, 2);
      for (const w of this.ways) if (w.why === 'grand' && w.died === null) this.#broken(w.pts, w.half, g);
    }
    this.#bar(ring, 1);
    this.tell('walled', [ring.L.gates[0]?.x ?? 0, ring.L.gates[0]?.z ?? 0], `The ${ring.town === 2 ? 'great' : old.length ? 'new' : 'first'} wall ${ring.town === 2 ? 'round both towns ' : `of ${t.name} `}stands, with ${ring.L.gates.length} gates${old.length ? '. The one inside it guards nothing any more' : ''}`, { town: t.i, ring: ring.id }); // prettier-ignore
    if (!old.length) return;
    if (t.order > 0.45 || ring.town === 2) this.#planned(t, ring);
  }
  // Empty ground inside a new wall, and somebody who likes straight lines: streets side by side, before there are houses.
  #planned(t, ring) {
    const { r } = this,
      free = [];
    for (let k = 0; k < W * H; k++) {
      if (this.on[k] || this.built[k] || this.wet[k] < 12 || this.barred[k]) continue;
      const [x, z] = spot(k);
      if (!within(ring.line, x, z) || ring.L.off(x, z) > -16) continue;
      const n = this.nearest(x, z, 26);
      if (!n && this.homes(x, z, 14) < 1 && this.steep(x, z) < 0.25) free.push(k);
    }
    if (free.length < 55) return;
    // the largest piece of it, by where most of it lies
    const seen = new Set(free);
    let best = [];
    while (seen.size) {
      const l = [seen.values().next().value];
      seen.delete(l[0]);
      for (const k of l) for (const e of [1, -1, W, -W]) if (seen.delete(k + e)) l.push(k + e);
      if (l.length > best.length) best = l;
    }
    if (best.length < 45) return;
    const on = new Set(best),
      c = [0, 1].map(i => best.reduce((s, k) => s + spot(k)[i], 0) / best.length),
      n = this.nearest(...c, 200),
      a = n ? atan2(n.dz, n.dx) : 0,
      gap = 25 + 7 * r();
    let made = 0;
    for (const turn of [0, Math.PI / 2])
      for (let v = -220; v <= 220; v += turn ? gap * 1.9 : gap) {
        const [ux, uz] = [cos(a + turn), sin(a + turn)];
        let run = [];
        const done = () => {
          if (run.length > 7) {
            const back = this.#way(spot(run[0]), k => this.on[k] > 0, { old: 0, limit: 160 }),
              on = this.#way(spot(run.at(-1)), k => this.on[k] > 0, { old: 0, limit: 160 });
            this.#lay([...(back ?? []).reverse(), ...run.slice(back ? 1 : 0), ...(on ?? []).slice(1)], turn ? 'lane' : 'street', { why: 'planned', straight: true }); // prettier-ignore
            made++;
          }
          run = [];
        };
        for (let u = -240; u <= 240; u += 4) {
          const k = at(c[0] + ux * u - uz * v, c[1] + uz * u + ux * v);
          if (on.has(k)) run.at(-1) !== k && run.push(k);
          else done();
        }
        done();
      }
    if (made > 1) this.tell('planned', c, `Inside the new wall ${ring.town === 2 ? 'the ruler' : `the ruler of ${t.name}`} has streets laid out side by side, before there is anybody to live in them`, { town: t.i }); // prettier-ignore
  }
  // What is left of a wall that nobody needs: people carry it off and break through.
  #forsaken(g) {
    const h = history(g.L, this.seed, { years: this.year });
    for (const p of h.parts) {
      if (p.fate === 'stands' || p.fate === undefined || g.L.parts[p.i].fate === p.fate) continue;
      g.L.parts[p.i].fate = p.fate;
      if (p.fate !== 'gone') continue;
      const s = g.strips.find(s => s.part === p.i);
      if (s) this.free.del(s);
      for (let u = p.u0; u < p.u1; u += 3) {
        const k = at(...g.L.at(p.side, u));
        if (k >= 0 && this.barred[k] === 2) this.barred[k] = 0;
      }
    }
  }
  // ------------------------------------------------------------------ those who rule
  // Two towns that each have a hall where prices are settled, and have been left in peace for a while, find out that they pay each other's tolls.
  #pact() {
    const { year } = this;
    if (this.pact !== undefined || this.union !== null) return;
    const halls = [0, 1].map(i => this.place('guildhall', i));
    if (!halls[0] || !halls[1] || year - max(halls[0].born, halls[1].born) < 4) return;
    if (this.tale.some(e => ['siege', 'fire', 'sickness'].includes(e.kind) && year - e.year < 6)) return;
    this.pact = year;
    const [a, b] = this.towns[0].homes >= this.towns[1].homes ? this.towns : [this.towns[1], this.towns[0]],
      m = this.place('market', a.i) ?? halls[a.i];
    this.tell('pact', [m.x, m.z], `The masters of ${b.name} come to ${a.name}, and both towns put their seals to it: whoever has paid toll at one gate pays none at the other`, { town: 2 }); // prettier-ignore
  }
  // What force can do and what it cannot. A hard ruler makes laws, and the town becomes straighter and quieter, not better liked. Somebody beside the throne
  // who is loved gets by asking what nobody could order: households talk for a winter, and in spring the masters vote for it and think it was their idea.
  #powers(t) {
    const { year } = this,
      k = t.now;
    if (!k || t.homes < 110 || (this.union !== null && t.i !== this.ruler)) return;
    const h = i => hash(floor(k.k * 9973), i, 4411),
      of = this.union !== null ? this.name : t.name,
      n = year - k.from;
    this.said ??= { law: 0, talk: 0 };
    if (n === 2 && k.just < 0.3 && this.said.law < LAWS.length) {
      t.order = min(1, t.order + 0.25);
      t.trade = max(0.2, t.trade - 0.03);
      this.tell('law', this.#seatOf(t), `${k.title} ${k.name} of ${of} ${LAWS[this.said.law++]}. It is quieter. ${round(t.homes * 0.03)} families go to live somewhere else`, { town: t.i }); // prettier-ignore
    }
    // the one who is loved: the same as #court will bury one day
    if (n === 2 && h(1) < 0.45) t.loved = { since: year };
    if (n < 2) t.loved = null;
    if (!t.loved || year !== t.loved.since + 4) return;
    const w = TALKS[this.said.talk];
    if (!w) return;
    this.said.talk++;
    t.trade = min(0.95, t.trade + 0.04);
    const m = this.place('market', t.i);
    this.tell('talk', m ? [m.x, m.z] : t.first, w.replace('OF', of), { town: t.i });
  }
  // Not only rulers die. An heir who was to come after them, or a queen beside them who had bread carried to the gates: then a whole town mourns, and if whoever
  // rules lets the bread stop, it does not stay at mourning.
  #court(t) {
    const { year } = this,
      k = t.now;
    if (!k || t.homes < 90 || (this.union !== null && t.i !== this.ruler)) return;
    const h = i => hash(floor(k.k * 9973), i, 4411),
      of = this.union !== null ? this.name : t.name,
      fed = h(1) < 0.45;
    if (h(2) > 0.4 || year !== k.from + 3 + floor(h(3) * max(1, k.to - k.from - 4))) return;
    const l = fed || h(4) < 0.5 ? NAMES.she : NAMES.he,
      name = l[floor(h(5) * l.length)],
      she = l === NAMES.she,
      poor = t.list.reduce((n, q) => n + (q.means < 0.22), 0),
      bakers = this.places.filter(p => p.died === null && p.trade === 'baker' && p.rank > 0 && p.town === t.i).length, // prettier-ignore
      riot = fed && k.just < 0.6 && poor > 60 && bakers > 0;
    t.loved = null;
    this.tell('mourning', this.#seatOf(t), fed
      ? `Queen ${name} of ${of}, who had bread carried to the ${poor} poorest houses every winter, is dead. ${riot ? `The bread stops. That night the shutters of ${bakers > 1 ? `all ${bakers} bakers` : 'the baker'} are torn off and burnt in the street` : 'The bread goes on coming, and the town stays quiet'}` // prettier-ignore
      : `${she ? 'Princess' : 'Prince'} ${name} of ${of}, who was to rule one day, dies at ${9 + floor(h(6) * 14)}. Every shop is shut for three days`, { town: t.i, who: name, she, fed, riot }); // prettier-ignore
  }
  // After a great dying somebody begins to preach to those who have least. How many listen follows from how many are poor; whether it ends well, from who rules.
  #preacher(t) {
    const { year } = this,
      h = k => hash(year * 2 + t.i, k, 4391),
      p = t.preacher;
    if (this.union !== null && t.i !== this.ruler && !p) return;
    if (!p) {
      if (t.homes < 180 || (t.quiet ?? 0) > year || !this.tale.some(e => ['sickness', 'siege'].includes(e.kind) && year - e.year < 4 && year > e.year && (e.kind === 'sickness' || e.town === t.i))) return; // prettier-ignore
      const she = h(1) < 0.5,
        l = she ? NAMES.she : NAMES.he;
      t.preacher = { name: l[floor(h(2) * l.length)], she, since: year, age: 25 + 25 * h(3), heard: 0 };
      return void this.tell('preacher', t.first, `${t.preacher.name}, who buried the dead when nobody else would, begins to preach at the gates of ${this.union !== null ? this.name : t.name}`, { town: t.i }); // prettier-ignore
    }
    const poor = t.list.reduce((n, q) => n + (q.means < 0.27), 0);
    p.heard += (poor - p.heard) * 0.12;
    const share = p.heard / max(1, t.homes),
      of = this.union !== null ? this.name : t.name;
    // whoever is hated is afraid, and has people who take a wish for an order
    if (year - p.since > 3 && h(4) < (t.loved ? 0.12 : 1.4) * share * max(0, 0.75 - (t.now?.just ?? 0.5))) {
      const hall = this.place('guildhall', t.i),
        m = this.places.find(q => q.died === null && q.kind === 'market' && q.town === t.i && q.first) ?? this.place('market', t.i); // prettier-ignore
      if (!m || !hall) return; // those who would wish it sit in a hall of their own, or are not yet strong enough to dare
      const many = round(p.heard * 3);
      this.tell('martyr', [m.x, m.z], `${p.name} is found dead at the foot of the wall. Everybody knows who wished it. ${many} people come to the market in undyed cloth, and build a pyre there`, { town: t.i, who: p.name, she: p.she, many, market: m.id, hall: hall?.id ?? null }); // prettier-ignore
      if (hall) {
        const n = this.#turn(hall, { burnt: year });
        this.tell('revenge', [n.x, n.z], `They go on from the pyre to the hall of the masters, with the same torches. By morning it is four walls. It takes years to build it again`, { town: t.i, place: n.id }); // prettier-ignore
      }
      t.preacher = null;
      t.quiet = year + 60;
    } else if (year - p.since > 55 - p.age * 0.6) {
      this.tell('preacher', t.first, `${p.name}, who preached at the gates of ${of}, dies in bed. ${round(p.heard * 3)} people walk behind`, { town: t.i }); // prettier-ignore
      t.preacher = null;
      t.quiet = year + 40;
    }
  }
  #rule(t) {
    const { year } = this,
      r = this.r;
    const now = t.reigns.findLast(e => e.from <= year) ?? t.reigns[0];
    if (t.now !== now) {
      const was = t.now;
      if (was && (this.union === null || t.i === this.ruler)) {
        const of = this.union !== null ? this.name : t.name,
          n = year - was.from;
        this.tell('king', this.#seatOf(t), was.end === 'died'
          ? `${was.title} ${was.name} of ${of} is dead, after ${n} years. ${now.house === was.house ? `${now.title} ${now.name} follows` : 'There is no child to follow'}`
          : `${was.title} ${was.name} of ${of} is driven out after ${n} years, by the house of ${now.kin}`, { town: t.i, k: t.reigns.indexOf(was) }); // prettier-ignore
      }
      if (t.now && now.house !== t.now.house) {
        t.order = r();
        if (this.union === null || !t.i) this.tell('house', this.#seatOf(t), `Another family takes ${this.union !== null ? 'both towns' : t.name}, and builds in its own way`, { town: t.i }); // prettier-ignore
      }
      t.now = now;
      // two towns that have grown together may get one ruler when one of them dies
      if (this.met !== null && this.union === null && year - this.met > 12 && r() < 0.5)
        this.#unite(t.i, 'heir');
    }
    for (
      let i = 0;
      i < 4 &&
      !this.place('seat', t.i) &&
      t.homes > 60 &&
      t.coin > 25 &&
      (this.union === null || t.i === this.ruler);
      i++
    ) {
      const c = t.rock,
        yaw = atan2(t.first[0] - c.x, t.first[1] - c.z),
        o = { x: c.x, z: c.z, yaw, wide: 30 + 5 * t.i, deep: 25 },
        out = ringed(turned(o, 2)),
        gone = [...this.lots.at(...out.mid, out.R)].filter(p => !apart(p.out, out, 0.05));
      if ([...this.free.at(...out.mid, out.R)].every(f => apart(f, out, 0.1))) {
        this.#found('seat', { ...o, town: t.i }, out, gone);
        t.coin -= 25;
        this.#lay(
          this.#way([c.x + sin(yaw) * 24, c.z + cos(yaw) * 24], k => this.on[k] > 0, { old: 0 }),
          'street',
        );
        this.tell('seat', [c.x, c.z], t.i ? `Whoever rules ${t.name} builds a hall on the long hill, and looks down on it` : `A stronghold on the rock of ${t.name}`, { town: t.i }); // prettier-ignore
      } else {
        const h = this.land.heights[t.i],
          w = min(90, 14 + (t.tried = (t.tried ?? 0) + 3));
        t.rock = { ...h, x: h.x + w * (r() - 0.5) * 2, z: h.z + w * (r() - 0.5) * 2 };
      }
    }
  }
  #seatOf(t) {
    const s = this.place('seat', t.i);
    return s ? [s.x, s.z] : t.first;
  }
  #unite(i, how) {
    const [a, b] = [this.towns[i], this.towns[1 - i]],
      big = a.homes >= b.homes ? a : b,
      small = big === a ? b : a;
    this.union = this.year;
    this.how = how;
    this.name = big.parts[0] + small.parts[1];
    big.coin += small.coin;
    small.coin = 0;
    this.ruler = big.i;
    const mid = [0, 1].map(k => (a.first[k] + b.first[k]) / 2);
    const last = this.tale.findLast(e => e.kind === 'king' && e.town === small.i && e.year === this.year);
    if (last && how === 'heir') last.text = last.text.replace(/\. [^.]*$/, '. There is no child to follow');
    this.tell('union', mid, {
      heir: `${small.name} has no heir but the one who rules ${big.name}. From now on the two are one, and are called ${this.name}`,
      war: `${big.name} takes ${small.name} by force. The gate between them is taken off its hinges, and the two are called ${this.name}`,
      charter: `The merchants of both towns are tired of paying two tolls in one street. Their rulers put their seals to it: one town, called ${this.name}`,
    }[how], { town: 2 }); // prettier-ignore
    // two seats are one too many
    const s = this.place('seat', small.i);
    if (s) {
      const n = this.#turn(s, { kind: 'castle', use: how === 'war' ? 'a garrison' : 'the council house', town: small.i }); // prettier-ignore
      this.tell('reuse', [n.x, n.z], `The old seat of ${small.name} is ${n.use} now`, {
        town: small.i,
        place: n.id,
      });
    }
    for (const w of this.places.filter(p => p.died === null && p.rank === 3 && p.town === small.i)) {
      const n = this.#turn(w, { rank: 2, once: 'royal' });
      this.tell('trade', [n.x, n.z], `${n.who} of ${small.name} worked for a ruler, and works for whoever pays now. There can be only one royal ${n.trade}`, { town: small.i, place: n.id }); // prettier-ignore
    }
  }
  // Straight through whatever is in the way: from one market to the other.
  #through() {
    const [a, b] = this.towns.map(t => this.place('market', t.i) ?? { x: t.first[0], z: t.first[1] }),
      cells = this.#way([a.x, a.z], new Set([at(b.x, b.z)]), { old: 0.9, through: 1.1, grain: false });
    // as the eye goes, not as the feet do
    const l = (cells ?? []).filter((_, i) => i % 16 === 0 || i === cells.length - 1).map(spot);
    if (l.length < 3) return;
    let homes = 0,
      n = 0;
    for (let i = 1; i < l.length; i++) {
      const m = max(1, round(hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) / 24)),
        pts = Array.from({ length: m + 1 }, (_, k) => [0, 1].map(c => lerp(l[i - 1][c], l[i][c], k / m))),
        busy = pts.filter(p => (this.nearest(...p, 5)?.w.kind ?? '') === 'road').length;
      if (busy > pts.length * 0.7) continue; // there is one
      if (pts.some(p => this.land.wet(...p) < 5)) continue;
      const hits = pts.slice(1).some((p, k) => {
        const s = ringed(strip(pts[k], p, 3));
        return [...this.free.at(...s.mid, s.R)].some(f => f.place && !f.place.out && !apart(f, s, 0.2));
      });
      if (hits) continue;
      const w = this.#open(pts, 'road', pts.flatMap((p, k) => (k ? [0.25, 0.5, 0.75, 1].map(t => at(lerp(pts[k - 1][0], p[0], t), lerp(pts[k - 1][1], p[1], t))) : [at(...p)])), 'cut'); // prettier-ignore
      for (const p of [pts[0], pts.at(-1)])
        this.#lay(
          this.#way(p, k => this.on[k] > 0 && this.on[k] !== w.id, { old: 0, limit: 260 }),
          'street',
        );
      homes += w.gone;
      n++;
    }
    if (!n) return;
    this.cut = this.year;
    this.tell('cut', [(a.x + b.x) / 2, (a.z + b.z) / 2], `A street is cut from one market to the other. ${homes} houses stood in its way, and lanes that led somewhere end at its edge`, { town: 2 }); // prettier-ignore
  }
  // Many on both banks, and the next bridge far: another one.
  #bridge(t) {
    const p = t.list[floor(this.r() * t.list.length)],
      { land, r } = this,
      x = p.mid[0],
      far = q => min(...this.fords.map(f => hypot(f[0] - q, (f[1] - land.bank(q)) * 0.5)));
    if (this.wet[at(...p.mid)] > 34 || far(x) < 150 || t.coin < 30) return;
    const side = s => this.homes(x, land.bank(x) + s * 62, 60);
    if (min(side(-1), side(1)) < 22) return;
    const z = land.bank(x),
      a = 0.25 * (r() - 0.5),
      put = d => [x + d * sin(a), z + d * cos(a)],
      ends = [-1, 1].map(s => put(s * 15)),
      go = ends.map((e, i) =>
        this.#way(e, k => this.on[k] > 0 && (spot(k)[1] - land.bank(spot(k)[0])) * (i ? 1 : -1) > 6, {
          old: 0,
          limit: 300,
        }),
      );
    if (go.some(g => !g)) return;
    const over = [...this.free.at(x, z, 16)].some(f => f.place || f.wall);
    if (over) return;
    t.coin -= 30;
    this.fords.push([x, z]);
    const pts = Array.from({ length: 11 }, (_, i) => put(-15 + 3 * i));
    this.#open(
      pts,
      'street',
      pts.map(p => at(...p)),
      'bridge',
    );
    for (const g of go) this.#lay(g, 'street');
    this.tell('bridge', [x, z], `Another bridge in ${this.union !== null ? this.name : t.name}: many live on both banks, and the way round was long`, { town: t.i }); // prettier-ignore
  }
  // ------------------------------------------------------------------ work, and places to meet
  #trades() {
    const r = this.r,
      all = this.places.filter(p => p.died === null),
      name = () => {
        const s = NAMES[r() < 0.5 ? 'he' : 'she'];
        return `${s[floor(r() * s.length)]} ${NAMES.kin[floor(r() * NAMES.kin.length)]}`;
      };
    for (const t of this.towns) {
      if (t.list.length < 12) continue;
      for (const [trade, T] of Object.entries(TRADES)) {
        const mine = all.filter(p => p.trade === trade && p.died === null);
        for (let i = 0; i < 2 + t.list.length / 500; i++) {
          const p = t.list[floor(r() * t.list.length)],
            [x, z] = p.mid,
            far = k =>
              mine.reduce(
                (d, q) => (q.rank >= k && q.died === null ? min(d, hypot(q.x - x, q.z - z)) : d),
                1e9,
              );
          // somebody begins beside their own door
          if (
            far(0) > SERVES[0].apart &&
            this.homes(x, z, SERVES[0].r) > SERVES[0].homes * (trade === 'ale' || trade === 'baker' ? 0.7 : 1)
          ) {
            const q = this.#claim('work', T.size[0], [x, z], 45, () => 0, { most: 0, set: 0.75, o: { trade, rank: 0, town: t.i, who: name(), first: this.year } }); // prettier-ignore
            if (q) mine.push(q);
          }
          // whoever has more to do than their yard has room for takes a shop on a street
          for (const k of [1, 2]) {
            const S = SERVES[k];
            if (this.year < 60 * k || far(k) < S.apart || this.homes(x, z, S.r) < S.homes) continue;
            const from = mine.filter(q => q.rank < k && q.died === null).sort((a, b) => b.rank - a.rank || hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)).find(q => hypot(q.x - x, q.z - z) < S.r); // prettier-ignore
            if (!from) continue;
            const dirty = trade === 'smith' || trade === 'joiner',
              q = this.#claim('work', T.size[k], [from.x, from.z], k > 1 ? 210 : 110, (x, z) => (dirty ? -0.8 : 0.8) * this.worth(x, z) * k, { most: k > 1 ? 9 : 4, o: { trade, rank: k, town: from.town, who: from.who, first: from.first, before: from.id } }); // prettier-ignore
            if (!q) continue;
            this.#end(from, 'moved');
            mine.push(q);
            if (k > 1 || mine.filter(q => q.rank === k).length === 1) this.tell('trade', [q.x, q.z], k > 1
              ? `${q.who} has a yard now, with others working in it: ${T.called[k].toLowerCase()} of ${this.union !== null ? this.name : this.towns[q.town].name}. It began ${this.year - q.first} years ago beside a door`
              : `${T.called[k]} on a street of ${this.towns[q.town].name}: ${q.who}, whose family did the same at home`, { town: q.town, place: q.id }); // prettier-ignore
          }
        }
        // and one of them works for whoever rules
        const S = this.place('seat', this.union !== null ? this.ruler : t.i);
        if (
          S &&
          S.town === t.i &&
          t.homes > SERVES[3].homes &&
          !mine.some(q => q.rank === 3 && q.died === null && (this.union !== null || q.town === t.i)) &&
          t.coin > 90 &&
          r() < 0.12
        ) {
          const from = mine.filter(q => q.died === null && q.town === t.i && q.rank > 0 && q.rank < 3).sort((a, b) => b.rank - a.rank)[0]; // prettier-ignore
          const q = from && this.#claim('work', T.size[3], [S.x, S.z], 240, (x, z) => 0.5 * this.worth(x, z), { most: 26, o: { trade, rank: 3, town: t.i, who: from.who, first: from.first, before: from.id } }); // prettier-ignore
          if (q) {
            this.#end(from, 'moved');
            t.coin -= 45;
            this.tell('trade', [q.x, q.z], `${from.who} is called to the ruler: ${T.called[3].toLowerCase()} is built near the seat${q.gone ? `, where ${q.gone} houses stood` : ''}. It began ${this.year - from.first} years ago beside a door`, { town: t.i, place: q.id }); // prettier-ignore
          }
        }
      }
    }
  }
  #meets() {
    const r = this.r;
    for (const t of this.towns) {
      if (t.list.length < 12) continue;
      if (t.homes > 180) this.#bridge(t);
      const one = this.union !== null,
        called = one ? this.name : t.name;
      // the first market is a road that got wider; every later one is where many live who have far to go
      const markets = this.places.filter(p => p.died === null && p.kind === 'market');
      if (!markets.some(p => p.town === t.i) && t.homes > 42)
        this.#market(t, t.first, () => `A market in ${t.name}, where the road was widest`, { first: true }); // prettier-ignore
      else if (t.homes > 260 && r() < 0.5) {
        let b = null;
        for (let i = 0; i < 22; i++) {
          const p = t.list[floor(r() * t.list.length)],
            d = min(...markets.map(m => hypot(m.x - p.mid[0], m.z - p.mid[1])));
          if (d < 235) continue;
          const v = this.homes(...p.mid, 170) * min(1.5, d / 260) + (p.way === 'street' ? 25 : 0);
          if (v > 150 && (!b || v > b.v)) b = { v, at: p.mid };
        }
        if (b) {
          const [g, off] = this.walled(...b.at),
            free = !(g && off < 0) && this.rings.length,
            seam = this.met !== null && min(...this.towns.map(q => abs(hypot(q.first[0] - b.at[0], q.first[1] - b.at[1]) - 440))) < 130; // prettier-ignore
          this.#market(t, b.at, () => seam && !one
            ? 'Between the two towns, where neither can ask a toll, there is a market now. Nobody gave leave for it'
            : free ? `A market outside the gates of ${called}, where there is no toll to pay` : `Another market in ${called}: from there it was too far to the old one`, { seam, free: !!free }); // prettier-ignore
        }
      }
      for (const [kind, M] of Object.entries(MEETS))
        for (let i = 0; i < 1 + t.list.length / 700; i++) {
          const p = t.list[floor(r() * t.list.length)],
            [x, z] = p.mid;
          if (this.places.some(q => q.died === null && q.kind === kind && hypot(q.x - x, q.z - z) < M.apart)) continue; // prettier-ignore
          const n = this.homes(x, z, M.r);
          if (n < M.homes || (kind === 'stage' && this.year < 150) || (kind !== 'well' && t.coin < 8))
            continue;
          const old = this.places.filter(q => q.kind === kind).length,
            big = kind === 'church' ? 0.75 + 0.55 * this.worth(x, z) + 0.2 * r() : 1,
            q = this.#claim(kind, M.size.map(v => v * big), [x, z], 85, kind === 'guildhall' ? (x, z) => 2 * this.worth(x, z) : () => 0, { most: kind === 'well' ? 0 : 7, set: kind === 'church' ? 2.5 : 0.8, o: { town: t.i } }); // prettier-ignore
          if (!q || kind === 'well') continue;
          t.coin -= 8;
          const said = {
            church: `A church for those who live ${this.walled(x, z)[1] < 0 ? 'in this part of town' : 'outside the wall'}: ${n} homes had none near`,
            bath: `A bath house in ${called}: ${n} homes near by, and few of them with a well of their own`,
            guildhall: `The masters of ${called} build a hall of their own, to settle prices in`,
            stage: `Players used to come once a year. Now they have a yard of their own in ${called}`,
          }[kind];
          this.tell(kind, [q.x, q.z], said, { town: t.i, place: q.id, first: !old });
        }
      // what only one town with much money has
      if (one && t.i === this.ruler) {
        const age = this.year - this.union;
        if (age > 8 && !this.cut && t.coin > 60) (this.#through(), (t.coin -= 60));
        const mid = this.places.filter(p => p.died === null && p.kind === 'market').sort((a, b) => abs(a.x) - abs(b.x))[0]; // prettier-ignore
        if (age > 14 && !this.place('exchange') && mid && t.coin > 60) {
          const q = this.#claim('exchange', [26, 20], [mid.x, mid.z], 130, (x, z) => -abs(x) / 160, { most: 14, o: { town: t.i } }); // prettier-ignore
          if (q) {
            t.coin -= 60;
            this.tell('exchange', [q.x, q.z], 'Where the two towns met, those who trade with both build one house to do it in', { town: 2, place: q.id }); // prettier-ignore
          }
        }
        if (age > 26 && !this.place('cathedral') && t.coin > 160) {
          const q = this.#claim('cathedral', [21, 48], [mid?.x ?? 0, mid?.z ?? 0], 330, (x, z) => 1.4 * this.worth(x, z) + 40 * this.rings.some(g => g.left === null && within(g.line, x, z) && g.L.off(x, z) < -30), { most: 90, set: 9, over: true, o: { town: t.i } }); // prettier-ignore
          if (q) {
            t.coin -= 160;
            this.tell('cathedral', [q.x, q.z], `One town wants one great church. ${q.gone ? `${q.gone} houses go for it` : 'Those who begin it will not see it finished'}`, { town: 2, place: q.id }); // prettier-ignore
          }
        }
      }
    }
  }
  // ------------------------------------------------------------------ whoever rules shows it
  // As the city gets rich, the ground round the castle is worth more as something to be looked at than as anybody's house. First a paved court before it,
  // then a straight street to the market, another to the great church, wings and towers round the court, and those who want to be near it build along the
  // way. Whatever is there is bought and pulled down. A fire does that for nothing, and then it goes quickly.
  #grand(t) {
    const s = this.place('seat', t.i),
      { year, union } = this;
    if (!s || (union !== null && t.i !== this.ruler)) return;
    const n = union !== null ? this.towns[0].homes + this.towns[1].homes : t.homes,
      o = (t.pomp ??= { last: s.born + 22, to: [], ways: [] }),
      c = this.place('forecourt', t.i),
      ash =
        t.ash && year - t.ash.year < 5 && hypot(t.ash.at[0] - s.x, t.ash.at[1] - s.z) < 200 ? t.ash : null,
      less = ash ? 0.4 : 1,
      who = `${t.now.title} ${t.now.name}`,
      after = ash ? `Where the fire was, nobody is asked. ` : '';
    this.#fronts(t, n, c, ash);
    if (year - o.last < (ash ? 2 : 10)) return;
    const pay = (homes, coin) => n >= homes && t.coin >= coin * less + 25 && ((t.coin -= coin * less), (o.last = year), true); // prettier-ignore
    if (!c) {
      if (n < 230 || t.coin < 60) return;
      const q = this.#forecourt(t, s);
      if (q && pay(0, 35)) this.tell('grand', [q.x, q.z], `${after}${who} has the ground before the castle paved${q.gone ? `. ${many(q.gone)} stood on it` : ''}. Nobody may leave a cart there`, { town: t.i, place: q.id }); // prettier-ignore
      o.last = year;
      return;
    }
    // the road out goes on year after year, as far as the country goes
    if (o.lay?.length && t.coin > 6) this.#further(t, o);
    const main = this.places.filter(p => p.died === null && p.kind === 'market' && (p.town === t.i || union !== null)).sort((a, b) => hypot(a.x - c.x, a.z - c.z) - hypot(b.x - c.x, b.z - c.z)), // prettier-ignore
      church = this.place('cathedral') ?? this.place('church', t.i),
      door = p => p && [p.x + sin(p.yaw) * (p.deep / 2 + 7), p.z + cos(p.yaw) * (p.deep / 2 + 7)],
      court = [c.x + sin(c.yaw) * (c.deep / 2 + 1), c.z + cos(c.yaw) * (c.deep / 2 + 1)],
      market = p => p && [p.x, p.z],
      out = k => () => this.#rim(t, court, o, k);
    for (const [to, homes, coin, name] of [
      [market(main[0]), 380, 45, 'the market'],
      [church?.kind === 'cathedral' ? null : door(church), 900, 70, 'the church'],
      [out(0), 1100, 80, 'first road'],
      [door(this.place('cathedral')), 1500, 90, 'the cathedral'],
      [market(main[1]), 3600, 120, 'the other market'],
      [out(1), 4000, 120, 'second road'],
    ]) {
      if (!to || n < homes || (o.no?.[name] ?? -99) > year - 25 || o.to.includes(name) || t.coin < coin * less + 25) continue; // prettier-ignore
      const far = typeof to === 'function',
        goal = far ? to() : to,
        got = goal && this.#avenue(t, goal, court, far);
      if (!got) {
        (o.no ??= {})[name] = year;
        continue;
      }
      o.to.push(name);
      if (!got.way && !got.lay) continue; // it lies on one already
      pay(0, coin);
      if (got.way) o.ways.push(got.way);
      const gone = got.way?.gone ?? 0,
        [x, z] = got.way ? along(got.way.pts, got.way.long / 2) : got.lay[0],
        off = gone ? `, and ${many(gone)} make way for it` : '';
      if (far) {
        o.lay = got.lay;
        o.road = o.road ? `the ${t.now.title === 'Queen' ? 'New Queen' : 'New King'}’s Road` : `the ${t.now.title === 'Queen' ? 'Queen' : 'King'}’s Road`; // prettier-ignore
        this.tell('grand', [x, z], `${after}${who} is tired of guests who arrive with mud up to the axles. From the court to the gate, and then out into the country, a wide road of cut stone is laid${off}. It is called ${o.road}`, { town: t.i }); // prettier-ignore
      } else this.tell('grand', [x, z], `${after}${who} wants to see ${name} from the castle. A wide street is laid there, of cut stone${off}`, { town: t.i }); // prettier-ignore
      return;
    }
    const next = c.level + 1;
    if (next < 4 && pay(...[0, 0, [750, 110], [2400, 260]][next])) {
      const q = this.#turn(c, { level: next });
      this.tell('grand', [q.x, q.z], next === 2
        ? `${who} has long wings built on both sides of the court, in cut stone, three floors high. Whoever wants something waits in one of them`
        : `Towers with gilded heads go up round the court of the castle. ${who} says it is for the glory of the city, and the city pays`, { town: t.i, place: q.id }); // prettier-ignore
    }
  }
  // The largest court that fits before the castle.
  #forecourt(t, s) {
    for (const deep of [36, 30, 24, 18])
      for (const wide of [s.wide + 14, s.wide + 4, s.wide - 6]) {
        const d = s.deep / 2 + deep / 2 - 0.5,
          o = { x: s.x + sin(s.yaw) * d, z: s.z + cos(s.yaw) * d, yaw: s.yaw, wide, deep },
          out = ringed(turned(o, 0)),
          tight = ringed(turned(o, -1.5));
        if ([...this.free.at(...out.mid, out.R)].some(f => !f.way && f !== s.ground && !apart(f, tight, 0.3))) continue; // prettier-ignore
        const gone = [...this.lots.at(...out.mid, out.R)].filter(p => !apart(p.out, out, 0.05));
        return this.#found('forecourt', { ...o, town: t.i, level: 1, out: out.map(p => [...p]) }, out, gone);
      }
    return null;
  }
  // Which end of the country the road goes to: whichever is easiest to reach, and the second time not on the same side.
  #rim(t, court, o, k) {
    const l = this.rims.filter(q => !q.used && (this.union !== null ? !k || q.t !== o.side : q.t === t.i)),
      c =
        l.length &&
        this.#way(court, new Set(l.map(q => at(...q.p))), { old: 0.35, through: 2, grain: false }),
      q = c && l.find(q => at(...q.p) === c.at(-1));
    if (!q) return null;
    o.side = q.t;
    q.used = true;
    return q.p;
  }
  // Wide, in one piece, and as straight as the ground lets it be: from there to the court, or to the first such street on the way. Houses and small
  // workshops are for sale; great buildings are gone round. It goes through the middle of a gate, over the river at a bridge, and through an old wall
  // that guards nothing any more a hole is broken. far: the last part, outside the walls, follows the old road and is laid by and by.
  // Returns { way, lay }, or null if there is no room.
  #avenue(t, goal, court, far = false) {
    const { land } = this,
      great = p => !(p.rank < 2 || ['well', 'bath', 'stage'].includes(p.kind)),
      hard = (this.hard ??= new Uint8Array(W * H)).fill(0),
      rings = this.rings,
      mark = (o, R, test) => {
        for (let x = o[0] - R; x <= o[0] + R; x += CELL)
          for (let z = o[1] - R; z <= o[1] + R; z += CELL) {
            const k = at(x, z);
            if (k >= 0 && test(...spot(k))) hard[k] = 1;
          }
      };
    for (const p of this.places)
      if (p.died === null && p.kind !== 'market' && great(p)) {
        const l = [...p.ground, p.ground[0]];
        mark(
          p.ground.mid,
          p.ground.R + 9,
          (x, z) => within(p.ground, x, z) || beside(l, x, z)[0] < GRAND + 2,
        );
      }
    // no way through a wall in force but at its gates. (A step on the squares could jump over it, so it counts for more than its breadth.)
    for (const r of rings)
      if (r.left === null)
        for (const p of r.L.parts) {
          if (p.fate === 'gone') continue;
          for (let u = p.u0; u < p.u1; u += 4) {
            const o = r.L.at(p.side, u);
            mark(o, 7, (x, z) => hypot(x - o[0], z - o[1]) < 7);
          }
        }
    // beside the middle of a gate stand its towers
    for (const g of rings.flatMap(r => r.L.gates))
      mark([g.x, g.z], 24, (x, z) => {
        const u = abs((x - g.x) * g.nz - (z - g.z) * g.nx),
          v = abs((x - g.x) * g.nx + (z - g.z) * g.nz);
        return v < 11 && u > 4 && u < 21;
      });
    const sites = new Set([at(...court)]),
      mine = w => w.why === 'grand' && w.died === null && (this.union !== null || w.town === t.i);
    for (const w of this.ways) if (mine(w)) for (let s = 0; s <= w.long; s += 4) sites.add(at(...along(w.pts, s))); // prettier-ignore
    if (!far && sites.has(at(...goal))) return {};
    const cells = this.#way(goal, sites, { old: far ? 0.5 : 0.85, through: 0.7, grain: false, band: (k, c) => (hard[k] ? c + 3000 : c) }); // prettier-ignore
    if (!cells || cells.length < 3) return cells ? {} : null;
    let l = cells.map(k => ({ p: spot(k), k }));
    l[0].p = goal;
    const end = l.at(-1),
      onto = this.ways.filter(mine).map(w => beside(w.pts, ...end.p).slice(0, 2).concat(w)).sort((a, b) => a[0] - b[0])[0]; // prettier-ignore
    end.p = end.k === at(...court) || !onto ? court : along(onto[2].pts, onto[1]).slice(0, 2);
    // over the river where there is a bridge, or a ford that gets one now
    const side = q => q.p[1] > land.bank(q.p[0]);
    for (let i = 1; i < l.length; i++) {
      if (side(l[i - 1]) === side(l[i])) continue;
      const f = this.fords.reduce((a, b) => (hypot(b[0] - l[i].p[0], b[1] - l[i].p[1]) < hypot(a[0] - l[i].p[0], a[1] - l[i].p[1]) ? b : a)), // prettier-ignore
        e = land.river.wide / 2 + 9,
        b = this.ways.map(w => (w.died === null && w.kind !== 'alley' ? [beside(w.pts, ...f), w] : [[99]])).reduce((a, b) => (b[0][0] < a[0][0] ? b : a)), // prettier-ignore
        t = atan2(land.bank(f[0] + 8) - land.bank(f[0] - 8), 16),
        two = b[0][0] < 9 && b[0][1] > e && b[0][1] < b[1].long - e
          ? [-e, e].map(u => along(b[1].pts, b[0][1] + u).slice(0, 2))
          : b[1]?.why === 'bridge' ? [b[1].pts[0], b[1].pts.at(-1)]
          : [[f[0] + sin(t) * e, f[1] - cos(t) * e], [f[0] - sin(t) * e, f[1] + cos(t) * e]]; // prettier-ignore
      if (two[0][1] > two[1][1] !== side(l[i - 1])) two.reverse();
      const from = l.findIndex(q => hypot(q.p[0] - f[0], q.p[1] - f[1]) < e + 5),
        to = l.findLastIndex(q => hypot(q.p[0] - f[0], q.p[1] - f[1]) < e + 5);
      if (from < 0) return null;
      l.splice(max(1, from), to - max(1, from) + 1, ...two.map(p => ({ p, fix: true, over: true })));
      break;
    }
    // through the middle of gates
    for (const r of rings)
      for (const g of r.L.gates) {
        const near = q => hypot(q.p[0] - g.x, q.p[1] - g.z);
        if (l.some(q => q.gate && near(q) < 18)) continue;
        const i = l.findIndex(q => near(q) < 14),
          j = l.findLastIndex(q => near(q) < 14);
        if (i < 0 || !l.some(q => near(q) < 7.5)) continue;
        const two = [-1, 0, 1].map(e => ({
          p: [g.x + g.nx * 13 * e, g.z + g.nz * 13 * e],
          fix: true,
          gate: true,
        }));
        const before = l[max(0, i - 1)].p;
        if (hypot(two[0].p[0] - before[0], two[0].p[1] - before[1]) > hypot(two[2].p[0] - before[0], two[2].p[1] - before[1])) two.reverse(); // prettier-ignore
        l.splice(max(1, i), min(j, l.length - 2) - max(1, i) + 1, ...two);
      }
    // outside the walls: the road that is there
    let lay = null;
    if (far) {
      const now = rings.filter(r => r.left === null && r.done <= this.year),
        i = l.findIndex(q =>
          now.length ? now.some(r => within(r.line, ...q.p)) : this.homes(...q.p, 40) > 8,
        ),
        cut = l[max(1, i - 1)].gate ? l.findIndex(q => q.gate) : max(1, i - 1);
      const road = l.slice(0, cut + 1).reverse().filter((q, i) => !(i % 2) || q.fix || q.p === goal).map(q => {
        const w = q.k !== undefined && this.ways[this.on[q.k] - 1];
        return w?.kind === 'road' && beside(w.pts, ...q.p)[0] < 8 ? along(w.pts, beside(w.pts, ...q.p)[1]).slice(0, 2) : q.p; // prettier-ignore
      }); // prettier-ignore
      lay = worn(road.filter((p, i) => !i || hypot(p[0] - road[i - 1][0], p[1] - road[i - 1][1]) > 5));
      l = l.slice(cut);
    }
    // from one corner as far as one sees, and then on from there
    const hits = (a, b) => {
        const s = ringed(strip(a, b, GRAND));
        return [...this.free.at(...s.mid, s.R)].filter(f => f.place && !(f.place.out && f.place.kind === 'market') && !apart(f, s, 0.2)).map(f => f.place); // prettier-ignore
      },
      see = (a, b) => {
        const n = ceil(hypot(b[0] - a[0], b[1] - a[1]) / 3);
        for (let i = 1; i < n; i++) {
          const x = lerp(a[0], b[0], i / n),
            z = lerp(a[1], b[1], i / n),
            k = at(x, z);
          if (k < 0 || hard[k] || this.barred[k] === 1 || land.wet(x, z) < GRAND + 1.5) return false;
        }
        return !hits(a, b).some(great);
      },
      pts = [l[0].p];
    for (let i = 0; i < l.length - 1;) {
      let k = min(l.length - 1, i + 22);
      for (let j = i + 1; j < k; j++) if (l[j].fix) k = j;
      while (k > i + 1 && !see(l[i].p, l[k].p)) k--;
      pts.push(l[(i = k)].p);
    }
    // round the corners, and never far from one point to the next
    const soft = [pts[0]];
    pts.forEach((p, i) => {
      if (!i || i === pts.length - 1) return;
      const [a, b] = [pts[i - 1], pts[i + 1]].map(q => {
        const d = hypot(q[0] - p[0], q[1] - p[1]) || 1,
          c = min(9, d * 0.4) / d;
        return [lerp(p[0], q[0], c), lerp(p[1], q[1], c)];
      });
      for (const t of [0, 0.25, 0.5, 0.75, 1]) soft.push([0, 1].map(c => lerp(lerp(a[c], p[c], t), lerp(p[c], b[c], t), t))); // prettier-ignore
    });
    soft.push(pts.at(-1));
    const all = this.#stones(soft);
    for (let i = 1; i < all.length; i++) if (hits(all[i - 1], all[i]).some(p => p.kind !== 'forecourt' && great(p))) return null; // prettier-ignore
    return { way: this.#grandly(t, all), lay };
  }
  #stones(l, step = 7) {
    const out = [l[0]];
    for (let i = 1; i < l.length; i++) {
      const n = max(1, round(hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) / step));
      for (let k = 1; k <= n; k++) out.push([0, 1].map(c => lerp(l[i - 1][c], l[i][c], k / n)));
    }
    return out.filter((p, i) => !i || hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.3);
  }
  // It is laid. What is in its way goes, houses and old walls, and so do the ways that were there before.
  #grandly(t, pts, half = GRAND) {
    for (let i = 1; i < pts.length; i++) {
      const s = ringed(strip(pts[i - 1], pts[i], half));
      for (const f of [...this.free.at(...s.mid, s.R)]) {
        if (f.place && !f.place.out && !apart(f, s, 0.2)) this.#end(f.place, 'grand');
      }
    }
    for (const g of this.rings) if (g.left !== null) this.#broken(pts, half, g);
    const cells = pts.slice(1).flatMap((p, i) => [0, 0.5, 1].map(t => at(lerp(pts[i][0], p[0], t), lerp(pts[i][1], p[1], t)))); // prettier-ignore
    const n = this.#open(pts, 'road', cells, 'grand', half, 0);
    n.town = t.i;
    for (const w of [...this.ways]) if (w !== n) this.#undo(w, p => beside(n.pts, ...p)[0] < half - 0.4, n.box, n, 0.3); // prettier-ignore
    return n;
  }
  // What of a way lies under something new is no way any more; the ends that lead somewhere else stay. instead: the way that took its place, if one did.
  #undo(w, under, [x0, x1, z0, z1], instead = null, least = 0) {
    if (w.died !== null || w.why === 'grand' || w.box[0] > x1 + 5 || w.box[1] < x0 - 5 || w.box[2] > z1 + 5 || w.box[3] < z0 - 5) return; // prettier-ignore
    const l = this.#stones(w.pts, 3),
      flags = l.map(under),
      share = flags.filter(Boolean).length / l.length;
    if (!share || share < least || (instead && share < 0.85 && w.long * share < 25)) return;
    w.died = this.year;
    for (const s of [...this.free.at((w.box[0] + w.box[1]) / 2, (w.box[2] + w.box[3]) / 2, w.long / 2 + 8)]) if (s.way === w) this.free.del(s); // prettier-ignore
    let heir = instead;
    if (share < 0.85)
      for (let i = 0, j; i < l.length; i = j + 1) {
        for (j = i; j < l.length && !flags[j];) j++;
        const q = instead ? l.slice(max(0, i - 1), j + 1) : l.slice(i, j);
        if (j > i && long(q) > (instead ? 9 : 4)) heir = this.#open(q, w.kind, [], w.why, w.half);
      }
    for (let k = 0; k < this.on.length; k++) {
      if (this.on[k] !== w.id) continue;
      const p = spot(k);
      this.on[k] = !instead ? (under(p) ? 0 : (heir?.id ?? 0)) : beside(instead.pts, ...p)[0] < instead.half + 5 ? instead.id : heir.id; // prettier-ignore
    }
    for (const t of this.towns) t.roads = t.roads.map(q => (q === w ? (heir ?? this.ways[0]) : q));
  }
  // Where a wide street goes through a wall that guards nothing any more, and not at a gate, the wall is broken.
  #broken(pts, half, g) {
    for (let i = 1; i < pts.length; i++) {
      const s = ringed(strip(pts[i - 1], pts[i], half));
      for (const f of [...this.free.at(...s.mid, s.R)]) if (f.wall === g && f.part !== undefined && !apart(f, s, -0.6)) this.#hole(g, f.part, f); // prettier-ignore
    }
  }
  // A piece of an old wall is taken away for good.
  #hole(g, i, strip) {
    (g.breach ??= {})[i] = this.year;
    (g.L.breach ??= []).push(i);
    const p = g.L.parts[i];
    p.fate = 'gone';
    this.free.del(strip);
    for (let u = p.u0; u < p.u1; u += 3) {
      const k = at(...g.L.at(p.side, u));
      if (k >= 0) this.barred[k] = 0;
    }
  }
  // Outside the gate it goes on, some seventy metres a year.
  #further(t, o) {
    const l = [o.lay[0]];
    while (o.lay.length > 1 && long(l) < 70) (o.lay.shift(), l.push(o.lay[0]));
    if (o.lay.length < 2) o.lay = null;
    if (l.length < 2) return;
    t.coin -= 5;
    this.#grandly(t, this.#stones(l), COUNTRY);
    if (!o.lay) this.tell('grand', l.at(-1), `${o.road[0].toUpperCase()}${o.road.slice(1)} is paved as far as one can see from the highest tower, with a row of trees on either side`, { town: t.i }); // prettier-ignore
  }
  // Those who can pay for being seen there: some neighbours are bought out, and one great house of stone stands in their place.
  #fronts(t, n, c, ash) {
    const o = t.pomp,
      r = this.r;
    if (!c || n < 300) return;
    let done = 0;
    for (let i = 0; i < (ash ? 24 : 6 + n / 250) && done < (ash ? 4 : 1 + n / 1300); i++) {
      let x, z, fx, fz;
      if (o.ways.length && r() < 0.8) {
        const w = o.ways[floor(r() * o.ways.length)],
          s = r() * w.long,
          k = r() < 0.5 ? 1 : -1;
        if (w.died !== null) continue;
        const [X, Z, dx, dz] = along(w.pts, s);
        [fx, fz] = [dz * k, -dx * k];
        [x, z] = [X - fx * (w.half + 0.25), Z - fz * (w.half + 0.25)];
      } else {
        // at the sides of the court
        const k = r() < 0.5 ? 1 : -1,
          v = (r() - 0.5) * (c.deep - 10),
          u = c.wide / 2 + 0.4;
        [fx, fz] = [-k * cos(c.yaw), k * sin(c.yaw)];
        [x, z] = [c.x + sin(c.yaw) * v - fx * u, c.z + cos(c.yaw) * v - fz * u];
      }
      const wide = 10.5 + 5 * r(),
        deep = 9.5 + 3.5 * r(),
        out = ringed(
          turned({ x: x - fx * (deep / 2), z: z - fz * (deep / 2), yaw: atan2(fx, fz), wide, deep }, 0),
        );
      if (out.area < 0) out.reverse();
      const near = [...this.lots.at(...out.mid, out.R)].filter(p => !apart(p.out, out, 0.3));
      if (near.some(p => p.noble)) continue;
      // what stands there well enough already gets another front and another floor
      const good = near.find(p => area(p.out) > 45 && p.fx * fx + p.fz * fz > 0.8);
      if (good && r() < 0.6 && this.live.get(good.id)?.h?.state === 'stands') {
        Object.assign(good, { noble: true, odd: false, hut: false });
        this.#better(good, this.live.get(good.id).h, 0.88 + 0.12 * r());
        done++;
        continue;
      }
      if (near.length > 9) continue;
      for (const p of near) this.lots.del(p);
      const l = this.#piece({ x, z, fx, fz }, wide, deep);
      if (!l || area(l) < 66 || narrow(l) < 6.5) {
        for (const p of near) this.lots.add(p);
        continue;
      }
      const gone = near.filter(p => !apart(p.out, l, 0.02));
      for (const p of near) (this.lots.add(p), gone.includes(p) && this.#leave(p, 'noble'));
      const p = this.#plot(t, l, { fx, fz, way: 'street' }, 0.88 + 0.12 * r());
      p.noble = true;
      if (!this.#build(p, 'noble')) continue;
      this.#own(p);
      done++;
      o.houses = (o.houses ?? 0) + 1;
      if (o.houses === 1 || o.houses % 25 === 0) this.tell('noble', p.mid, `${gone.length > 1 ? `Somebody with money buys ${gone.length} houses, pulls them down and builds one` : 'Somebody with money builds a great house'}, to be near the castle${o.houses > 1 ? `. There are ${o.houses} such houses now` : ''}`, { town: t.i }); // prettier-ignore
    }
  }
  // ------------------------------------------------------------------ what goes wrong
  burn(p, limit = 70) {
    const r = this.r,
      wind = r() < 0.2 ? 1.6 : 0.75,
      hit = new Set([p]),
      todo = [p];
    while (todo.length && hit.size < limit) {
      const f = todo.shift();
      for (const n of this.lots.at(...f.mid, 9)) {
        const h = this.live.get(n.id)?.h;
        if (!h || hit.has(n) || h.state !== 'stands' || apart(n.out, f.out, wind > 1 ? -4 : -1.6)) continue;
        if (r() < wind * CATCH[h.roof] * (h.mat === 'stone' ? 0.5 : 1)) (hit.add(n), todo.push(n));
      }
    }
    for (const n of hit) {
      const l = this.live.get(n.id);
      if (l?.h) this.#change(l.h, { state: 'burnt' });
      for (const s of [...(l?.more ?? [])]) ((s.died = this.year), l.more.splice(l.more.indexOf(s), 1));
      n.free = this.year;
      this.#unlist(n);
    }
    return hit;
  }
  #trouble(t) {
    const r = this.r,
      { year } = this,
      place = this.union !== null ? this.name : t.name;
    // fire: the more straw, the sooner
    if (t.list.length > 25 && r() < 0.02 + t.list.length * (t.rule ? 0.00003 : 0.00009)) {
      const hit = this.burn(t.list[floor(r() * t.list.length)]),
        m = [...hit][0].mid;
      if (hit.size > 14) {
        this.tell('fire', m, `Fire in ${place}: ${hit.size} houses are gone${t.rule ? '' : hit.size > 24 ? ', and there is to be no more straw on the roofs' : ''}`, { town: t.i }); // prettier-ignore
        t.ash = { at: m, year };
        if (hit.size > 24) t.rule = true;
      }
    }
    // an army. It burns what stands outside, or those inside do that themselves first
    if (year > t.siege && (this.union === null || !t.i)) {
      t.siege = year + 45 + 75 * r();
      if (t.homes > 40) {
        t.fear = min(1, t.fear + 0.55);
        const g = this.rings.find(g => g.left === null && g.done <= year && (g.town === t.i || g.town === 2)),
          near = t.list.filter(p => {
            if (!g) return r() < 0.16;
            const d = g.L.off(...p.mid);
            return d > 0 && d < 75 && r() < 0.6;
          });
        for (const p of near.slice(0, 260)) {
          const l = this.live.get(p.id);
          if (!l?.h || l.h.state !== 'stands') continue;
          this.#change(l.h, { state: 'burnt' });
          p.free = year;
          this.#unlist(p);
        }
        t.adrift = (t.adrift ?? 0) + near.length * 0.6;
        this.tell('siege', g?.L.gates[0] ? [g.L.gates[0].x, g.L.gates[0].z] : t.first, g
          ? `An army before ${place}. Everything within a bowshot of the wall is burnt, by those inside, so that nobody can hide in it: ${near.length} houses`
          : `Raiders in ${place}, which has no wall: ${near.length} houses burnt`, { town: t.i }); // prettier-ignore
        // whoever is next door may be the one
        if (this.met !== null && this.union === null && r() < 0.35) this.#unite(t.i, 'war');
      }
    }
    t.fear = max(0.08, t.fear * 0.985);
    if (this.sick === undefined) this.sick = 150 + 60 * r();
    if (year > this.sick && !t.i) {
      this.sick = year + 90 + 110 * r();
      const part = 0.12 + 0.2 * r();
      let n = 0;
      for (const q of this.towns)
        for (const p of [...q.list]) {
          const h = this.live.get(p.id)?.h;
          if (!h || r() > part * (1.35 - p.means)) continue;
          this.#change(h, { state: 'empty' });
          p.free = year;
          this.#unlist(p);
          n++;
        }
      this.tell('sickness', t.first, `A sickness in both towns. ${n} houses stand empty afterwards`, {
        town: 2,
      });
    }
  }
  // ------------------------------------------------------------------ one year
  #houses() {
    const r = this.r,
      { year } = this;
    for (const { p, h, more } of [...this.live.values()]) {
      if (p.of !== undefined && p.died === null) {
        if ((p.id + year) % 3 === 0) this.#room(p, more[0]);
        continue;
      }
      if (!h || p.died !== null) continue;
      const age = year - h.born,
        v = (p.v = p.v === undefined || r() < 0.12 ? this.worth(...p.mid) : p.v);
      if (h.state === 'empty') {
        if (r() < 0.1)
          (this.#change(h, { state: 'stands' }),
            (p.free = null),
            (p.at = this.towns[p.town].list.push(p) - 1));
        else if (age > 9 && r() < 0.12) this.#change(h, { state: 'ruin' });
        continue;
      }
      if (h.state !== 'stands') {
        if (age > 1 && r() < (v > 0.3 ? 0.35 : 0.14)) {
          // built again, on the old lines or on whatever lines suit
          const m = min(1, max(0.1, p.means + 0.35 * (r() - 0.35)));
          if (r() < 0.6) {
            p.means = m;
            p.hut = false;
            if (this.#build(p, 'again')) {
              p.free = null;
              p.at = this.towns[p.town].list.push(p) - 1;
              continue;
            }
          }
          this.#leave(p, 'sold');
        }
        continue;
      }
      // the ground has become worth more than what stands on it
      const [g, off] = v > 0.24 && r() < 0.16 ? this.walled(...p.mid) : [null, 1];
      if (h.hut && ((g && off < 0) || (year - h.since > 9 && r() < 0.02 + 0.1 * v))) {
        this.#better(p, h, 0.2 + 0.3 * v + 0.2 * r());
        continue;
      }
      // what was knocked together out of boards to fill a gap becomes a house like the others
      if (p.odd && h.mat === 'wood' && h.why === 'gap' && year - h.since > 9 && r() < 0.06) {
        this.#better(p, h, max(p.means, 0.22 + v * (0.5 + 0.5 * r())));
        continue;
      }
      if (
        h.why !== 'gap' &&
        !h.up &&
        h.floors < 3 &&
        (h.way === 'lane' || h.way === 'street') &&
        h.mat !== 'wood' &&
        h.size > 24 &&
        h.size < 75 &&
        v > 0.12 &&
        year > 110 &&
        r() < 0.014
      ) {
        // somebody else's home on top of it, and a stair up the front
        const F = this.front(h.out, p.fx, p.fz);
        if (F?.long > 5.4) {
          const up = 1 + (r() < 0.5),
            door = cut(up === 1 ? 1 - 0.85 / F.long : 0.85 / F.long);
          // only where one can get to the foot of that stair
          if (!this.#doorway({ ...h, up, door })) {
            this.#doorway(h);
            continue;
          }
          this.#change(h, { up, floors: 1, top: 0, jetty: 0, mat: 'stone', roof: 'flat', faced: 0, door }); // prettier-ignore
          continue;
        }
      }
      if (v - p.means > 0.3 && r() < 0.018) {
        this.#better(p, h, v * (0.7 + 0.4 * r()));
        continue;
      }
      if (year - h.since > LIFE[h.mat] * (h.hut ? 0.4 : 0.7 + 0.7 * h.look) && r() < 0.12) {
        if (h.hut && v < 0.1 && r() < 0.3) this.#leave(p, 'sold');
        else this.#better(p, h, p.means + 0.25 * (r() - 0.35));
        continue;
      }
      if (h.floors < 4 && !h.hut && !h.up && h.size > 20 && v > 0.2 && h.floors < (v > 0.42 ? 4 : 3) && r() < 0.007 * (0.3 + 2 * v) * smooth(80, 200, year) * (1 + min(3, this.towns[p.town].crowd / 25))) { // prettier-ignore
        const late = year - h.since > 12;
        this.#change(h, { floors: h.floors + 1, top: late ? h.top + 1 : h.top, roof: late && h.roof === 'slab' ? 'shingle' : h.roof }); // prettier-ignore
      } else if (!h.faced && !h.up && p.means > 0.45 && h.way !== 'alley' && year - h.since > 25 && r() < 0.012 * p.means) this.#change(h, { faced: year }); // prettier-ignore
      if (!more.length && !h.hut && r() < 0.02) this.#shed(p, h);
    }
  }
  #better(p, h, means) {
    const was = { means: p.means, hut: p.hut };
    p.means = min(1, max(0.02, means));
    p.hut = p.hut && p.means < 0.17;
    const tight = !was.hut && this.r() < 0.6 && (([g, off]) => g && off < 0)(this.walled(...p.mid));
    if ((was.hut && !p.hut) || tight) {
      // a hut's ground is small: the house takes what it can get beside and behind
      this.lots.del(p);
      const face = reach(h.out, p.fx, p.fz),
        x = p.mid[0] + p.fx * (face - (p.mid[0] * p.fx + p.mid[1] * p.fz)),
        z = p.mid[1] + p.fz * (face - (p.mid[0] * p.fx + p.mid[1] * p.fz)),
        o = this.#piece(
          { x, z, fx: p.fx, fz: p.fz },
          (tight ? 6 : 5) + 3 * this.r(),
          (tight ? 9 : 6.5) + 5 * this.r(),
          0.75,
          p.id,
        );
      const back = p.out;
      if (o && area(o) > area(back) * (tight ? 1.12 : 1)) {
        // another plot from now on: what lay there before is still known
        const { at: i, ...rest } = p,
          l = this.live.get(p.id);
        p.died = this.year;
        const n = { ...rest, odd: false, id: this.next++, out: snap(o), born: this.year, died: null };
        ringed(n.out);
        n.mid = n.out.mid;
        n.R = n.out.R;
        this.live.delete(p.id);
        this.#shut(p.id);
        for (const e of [l.h, ...l.more]) if (e) e.died = this.year;
        const list = this.towns[p.town].list;
        if (list[i] === p) ((list[i] = n), (n.at = i));
        this.plots.push(n);
        this.lots.add(n);
        this.live.set(n.id, { p: n, more: [] });
        if (!this.#build(n, 'better')) this.#leave(n, 'sold');
        return;
      }
      this.lots.add(p);
      if (area(back) < 13 && !p.odd && was.hut) p.hut = true;
    }
    const l = this.live.get(p.id);
    for (const s of l.more) s.died = this.year;
    l.more.length = 0;
    if (!this.#build(p, 'better')) Object.assign(p, was);
  }
  #shed(p, h) {
    const back = reach(h.out, -p.fx, -p.fz),
      full = reach(p.out, -p.fx, -p.fz),
      left = full - back - 1.2;
    if (left < 2.4) return;
    const r = this.r,
      deep = min(left, 2.4 + r()),
      tx = -p.fz * p.side,
      tz = p.fx * p.side;
    let o = clip(p.out, p.fx, p.fz, deep - full);
    if (o.length < 3) return;
    const w = reach(o, tx, tz) + reach(o, -tx, -tz);
    if (w > 4.5) o = clip(o, tx, tz, reach(o, tx, tz) - (w - 2.8 - 1.2 * r()));
    if (o.length < 3 || area(o) < 5.5 || narrow(o) < 2) return;
    o = snap(o);
    const F = this.front(o, p.fx, p.fz);
    if (!F) return;
    this.#stand({ ...h, kind: 'shed', hut: false, out: o, mid: middle(o), since: this.year, mat: 'wood', foot: false, reused: false, roof: r() < 0.5 ? 'thatch' : 'shingle', floors: 1, jetty: 0, door: 0.5, look: r(), means: p.means * 0.5, flues: false, size: area(o), top: 0, faced: 0 }); // prettier-ignore
  }
  step() {
    const r = this.r;
    this.year++;
    const { year, towns } = this;
    if (year % 2 === 1) this.centres();
    for (const t of towns) t.homes = t.list.length;
    const [a, b] = towns,
      total = a.homes + b.homes,
      one = this.union !== null;
    for (const t of towns) {
      const o = towns[1 - t.i],
        works = this.places.reduce((n, p) => n + (p.died === null && p.town === t.i ? [0.2, 1, 5, 9][p.rank ?? 0] : 0), 0); // prettier-ignore
      // who comes: children of those who are here, and more from the country the more there is to do
      if (year % 2 || !t.bare) this.#bare(t);
      const room = min(1, (t.bare?.length ?? 0) / 1100) * min(1, max(0, 2.4 - total / 5200)), // no country has people without end
        // behind a new wall there is ground for whoever comes, and they do
        go = t.homes * 0.0085 * (1 - total / 5800) + (0.45 + 1.3 * t.trade * smooth(0, 60, year)) * (1 + works / 60) + 0.00035 * o.homes + room * (1 + 0.002 * t.homes); // prettier-ignore
      t.adrift ??= 0;
      let n = go + min(t.adrift, 25);
      t.adrift -= min(t.adrift, 25);
      n = floor(n) + (r() < n % 1);
      const rich = smooth(0, 1400, one ? total : t.homes);
      t.crowd *= 0.8;
      for (let i = 0; i < n; i++) {
        const means = r() ** 2.1 * (0.6 + 0.6 * rich) + 0.05 * r();
        if (this.#home(t, means)) continue;
        t.crowd++;
        if (this.#lane(t)) this.#home(t, means);
      }
      // where the ground is dear and taken, somebody squeezes a way in between
      if (t.homes > 60 && r() < 0.25 + t.homes / 900) this.#alley(t);
      if (r() < 0.2 + t.homes / 1500) this.#lane(t);
      this.#gaps(t);
      if (year % 3 === t.i && t.homes > 150) this.#wider(t);
      for (let i = 5 * room; i > r(); i--) (this.#lane(t), this.#alley(t));
      t.coin += (one && t.i !== this.ruler ? 0 : 1) * (0.012 * (one ? total : t.homes) + 0.05 * works) * (0.7 + 0.6 * t.trade); // prettier-ignore
      t.coin = min(t.coin, 1500);
      this.#rule(t);
      this.#preacher(t);
      this.#powers(t);
      this.#court(t);
      this.#grand(t);
      this.#trouble(t);
      if (!one || t.i === this.ruler) this.#wall(t);
    }
    this.#pact();
    this.#houses();
    if (year % 2 === 0) this.#trades();
    else this.#meets();
    for (const g of this.rings) {
      if (g.done === year) this.#finished(g);
      if (g.left !== null && (year - g.left) % 12 === 6) this.#forsaken(g);
    }
    this.#meet();
    const out = towns.reduce((n, t) => n + t.list.filter(p => !this.rings.some(g => g.done <= year && within(g.line, ...p.mid))).length, 0); // prettier-ignore
    this.count.push([towns[0].list.length, towns[1].list.length, this.rings.some(g => g.done <= year) ? out : 0]); // prettier-ignore
  }
  // Whether one can go from door to door from one town to the other.
  #meet() {
    if (this.met !== null) {
      const age = this.year - this.met;
      if (this.union === null && age > 25 && this.r() < 0.012 + 0.0006 * age) this.#unite(floor(2 * this.r()), 'charter'); // prettier-ignore
      return;
    }
    if (this.year % 5) return;
    const m = new Uint8Array(W * H);
    for (const t of this.towns) for (const p of t.list) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const k = at(p.mid[0] + a * CELL, p.mid[1] + b * CELL);
      if (k >= 0) m[k] = 1;
    } // prettier-ignore
    const l = [],
      seen = new Uint8Array(W * H),
      home = (t, r) => t.list.filter(p => hypot(p.mid[0] - t.first[0], p.mid[1] - t.first[1]) < r).map(p => at(...p.mid)); // prettier-ignore
    for (const k of home(this.towns[0], 70)) if (k >= 0 && !seen[k]) ((seen[k] = 1), l.push(k));
    for (const k of l) for (const e of [k + 1, k - 1, k + W, k - W]) if ((m[e] || (this.on[e] && this.wet[e] < 6)) && !seen[e]) (seen[e] = 1), l.push(e); // prettier-ignore
    if (!home(this.towns[1], 70).some(k => seen[k])) return;
    this.met = this.year;
    const mid = this.towns.flatMap(t => t.list).filter(p => abs(p.mid[0]) < 60 && seen[at(...p.mid)])[0]?.mid ?? [0, this.land.bank(0)]; // prettier-ignore
    this.tell('met', mid, `One can go from ${this.towns[0].name} to ${this.towns[1].name} without ever leaving a street. Where one ends and the other begins, nobody can say: there are two rulers, two tolls and one row of houses`, { town: 2 }); // prettier-ignore
  }
  *run(to = YEARS) {
    while (this.year < to) {
      this.step();
      yield this.year;
    }
  }
}
function worn(pts, times = 2) {
  for (; times > 0 && pts.length > 2; times--) {
    const o = [pts[0]];
    for (let i = 1; i < pts.length; i++)
      for (const t of [0.25, 0.75])
        if (!(i === 1 && t < 0.5) && !(i === pts.length - 1 && t > 0.5))
          o.push([lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)]);
    o.push(pts.at(-1));
    pts = o;
  }
  return pts;
}
// A line drawn in by so much, roughly.
function shrunk(l, by) {
  const c = middle(l);
  return l.map(p => {
    const d = hypot(p[0] - c[0], p[1] - c[1]) || 1;
    return [p[0] - ((p[0] - c[0]) / d) * by, p[1] - ((p[1] - c[1]) / d) * by];
  });
}
export { ageAt };
