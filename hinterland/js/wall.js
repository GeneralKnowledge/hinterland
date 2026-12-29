// The wall of a city: where it runs, how strong it is where, and how it came to look as it does. Only sums; rampart.js draws it.
// It follows the edge that the plan of the city found (base/townplan.js), in straight stretches from corner to corner, up and down with the ground. Wherever a
// road goes out it is moved outwards until there is room for a gatehouse square to that road; a lesser way gets a small door, water goes under it.
// Where the ground falls away outside it is low and thin, where anybody can walk up to it it is high and thick, with a tower every thirty metres.
// A city may have several, one round the other: the inner ones are left standing when a new one is built, and slowly go into other people's houses.
// Places are given in metres from the middle of the city, x and z; along a side of the wall one counts from its first corner (u), and outwards from its middle (v).
import { hash, lerp, smooth } from 'base/random.js';
import { along, beside, long as length } from 'base/townplan.js';
import { ages, ageAt, bare } from 'base/ages.js';
import { HALF as WAYS, squareOf } from 'base/townfill.js';

const { min, max, cos, sin, hypot, round, floor, ceil, abs, atan2, tan } = Math;
export const HALF = 2.3, // from the middle of the wall to its inner face
  GATE = 17, // half as much as a gatehouse takes of the wall
  BEGUN = 95, // the year of the city in which it was given a wall, as in fabric.js
  STEEP = 0.33; // the wall goes up a hill no steeper than that; it is built higher at the foot of one instead
export const RISE = 0.3, // the steps up its inside
  GO = 0.45;
const inside = (l, x, z) => {
  let k = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++)
    if (
      l[i][1] > z !== l[j][1] > z &&
      x < ((l[j][0] - l[i][0]) * (z - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]
    )
      k = !k;
  return k;
};
// Where two stretches cross: how far along the first, 0 to 1, or null.
const cross = (a, b, c, d) => {
  const x = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
  if (!x) return null;
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / x,
    u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / x;
  return t >= 0 && t < 1 && u >= 0 && u < 1 ? t : null;
};
// Every place where a way goes through a closed line: { s: metres along the way, side, u }.
function through(line, pts) {
  const out = [];
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const L = hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    line.forEach((p, k) => {
      const q = line[(k + 1) % line.length],
        t = cross(pts[i - 1], pts[i], p, q);
      if (t === null) return;
      const x = lerp(pts[i - 1][0], pts[i][0], t),
        z = lerp(pts[i - 1][1], pts[i][1], t);
      out.push({ s: s + t * L, side: k, u: hypot(x - p[0], z - p[1]), x, z });
    });
    s += L;
  }
  return out;
}
const bendAt = (a, b, c) => {
  const x = b[0] - a[0],
    z = b[1] - a[1],
    u = c[0] - b[0],
    v = c[1] - b[1];
  return atan2(x * v - z * u, x * u + z * v); // more than 0 where the corner sticks out
};
// Gives the edge a straight stretch for the gatehouse at `gate`, square to the road through it. Corners only ever move outwards, because there are houses
// close behind; so the gate stands a little before the old edge, with a yard behind it. Returns the new edge, or null. fixed: corners that must stay.
function fit(line, gate, roads, fixed) {
  let road = null,
    near = 1e9;
  for (const w of roads)
    for (const t of through(line, w.pts)) {
      const d = hypot(t.x - gate.x, t.z - gate.z);
      if (d < near) [near, road] = [d, { w, ...t }];
    }
  if (near > 30) return null;
  const { pts } = road.w,
    L = length(pts),
    out = inside(line, ...along(pts, min(L, road.s + 6))) ? -1 : 1,
    n = line.length,
    probe = [];
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 6; k++)
      probe.push([
        lerp(line[i][0], line[(i + 1) % n][0], k / 6),
        lerp(line[i][1], line[(i + 1) % n][1], k / 6),
      ]);
  const area = l =>
      l.reduce((t, p, i) => t + p[0] * l[(i + 1) % l.length][1] - p[1] * l[(i + 1) % l.length][0], 0) / 2,
    was = area(line);
  let best = null,
    cost = 1e9;
  for (let by = 0; by <= 26; by += 1.5) {
    if (by > cost) break;
    const s = road.s + out * by;
    if (s < 0 || s > L) break;
    const c = along(pts, s),
      a = along(pts, max(0, min(L, s - out * 12))),
      b = along(pts, max(0, min(L, s + out * 12))),
      way = atan2(b[1] - a[1], b[0] - a[0]);
    for (const turn of [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36]) {
      const nx = cos(way + turn),
        nz = sin(way + turn),
        A = [c[0] + nz * GATE, c[1] - nx * GATE],
        B = [c[0] - nz * GATE, c[1] + nx * GATE];
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 5 && i + j < n - 3; j++) {
          // i corners before the gate and j after it are given up
          const gone = [];
          for (let k = 0; k < i; k++) gone.push((road.side - k + n) % n);
          for (let k = 0; k < j; k++) gone.push((road.side + 1 + k) % n);
          if (gone.some(k => fixed.has(line[k]))) continue;
          const l = [A, B];
          for (let k = 0; k < n - i - j; k++) l.push(line[(road.side + 1 + j + k) % n]);
          const P = l.at(-1),
            Q = l[2],
            m = [bendAt(l.at(-2), P, A), bendAt(P, A, B), bendAt(A, B, Q), bendAt(B, Q, l[3])];
          if (m.some(v => abs(v) > 1.35)) continue;
          const e = [hypot(P[0] - A[0], P[1] - A[1]), hypot(Q[0] - B[0], Q[1] - B[1])];
          if (min(...e) < 9) continue;
          const more = area(l) - was,
            v =
              by + 60 * abs(turn) + 0.012 * more + 1.5 * m.reduce((t, x) => t + max(0, abs(x) - 0.8) * 8, 0);
          if (v >= cost || more < 0) continue;
          if (probe.some(p => !inside(l, ...p) && beside([...l, l[0]], ...p)[0] > 0.25)) continue; // prettier-ignore
          // and nothing crosses itself
          if (l.some((p, k) => k > 2 && k < l.length - 1 && [[P, A], [A, B], [B, Q]].some(([a, b]) => p !== a && p !== b && l[k + 1] !== a && cross(p, l[k + 1], a, b) !== null))) continue; // prettier-ignore
          cost = v;
          best = { line: l, at: { x: c[0], z: c[1], nx, nz, way: road.w, s, on: out }, ends: [A, B] };
        }
    }
  }
  return best;
}

export class Line {
  // site: { id, plan, y(x, z) } as in cities.js. ring: one of rings(site): { line, gates, year, left }
  // before: the Line it took the place of. Where a town has only grown on one side the two are the same wall all the way round the rest.
  constructor(site, ring = rings(site).at(-1), before = null) {
    const { plan } = site;
    this.id = site.id ?? plan.id;
    this.dry = !!plan.dry;
    this.begun = ring.year ?? BEGUN;
    this.left = ring.left ?? null; // the year in which a newer one took its place
    this.day = ring.day ?? null; // and the day, if this one was built in the game
    this.before = ring.after ? before : null;
    if (this.before) before.next = this;
    const about = plan.about ?? [0, 0],
      roads = plan.ways.filter(w => w.kind === 'road'),
      lies = (x, z) => site.y(x, z);
    this.about = about;
    let line = ring.line.map(p => [...p]);
    const fixed = new Set();
    this.gates = [];
    for (const g of ring.gates) {
      const f = fit(line, g, roads, fixed);
      if (!f) continue;
      line = f.line;
      for (const p of f.ends) fixed.add(p);
      const { nx, nz } = f.at;
      // s: how many metres along its road it stands; on: 1 if the road is counted outwards, -1 if inwards; of: the gate of the plan it was built for
      this.gates.push({ i: this.gates.length, of: g, ...f.at, from: f.ends[0], out: atan2(nz, nx) });
    }
    const n = line.length;
    this.line = line;
    this.sides = line.map((p, i) => {
      const q = line[(i + 1) % n],
        long = hypot(q[0] - p[0], q[1] - p[1]),
        ux = (q[0] - p[0]) / long,
        uz = (q[1] - p[1]) / long,
        turn = bendAt(line[(i + n - 1) % n], p, q), // at p; more than 0 where the corner sticks out
        gate = this.gates.find(g => g.from === p) ?? null;
      // n: straight outwards
      return { i, p, q, long, ux, uz, nx: uz, nz: -ux, turn, gate, holes: [] };
    });
    for (const g of this.gates) g.side = this.sides.find(s => s.gate === g).i;
    this.most = max(...line.map(p => hypot(...p)));
    // ---- what else goes through: lesser ways by a small door, and water
    const hole = (kind, t, half, more) => {
      const s = this.sides[t.side],
        busy = s.holes.some(h => abs(h.u - t.u) < h.half + half + 2);
      if (s.gate || busy || this.gates.some(g => hypot(g.x - t.x, g.z - t.z) < 26)) return;
      half = min(half, s.long / 2 - 2);
      s.holes.push({ kind, u: max(half + 1.6, min(s.long - half - 1.6, t.u)), half, ...more });
    };
    if (plan.river) {
      const { pts, wide } = plan.river;
      for (const t of through(line, pts)) {
        const s = this.sides[t.side],
          a = along(pts, max(0, t.s - 4)),
          b = along(pts, t.s + 4),
          d = hypot(b[0] - a[0], b[1] - a[1]) || 1,
          c = max(0.4, abs((b[0] - a[0]) * s.nx + (b[1] - a[1]) * s.nz) / d);
        hole('water', t, wide / 2 / c + 0.6, { bed: lies(t.x, t.z), dry: !!plan.river.dry });
      }
    }
    for (const w of plan.ways)
      for (const t of through(line, w.pts))
        hole('way', t, this.left === null ? 1.3 : (w.half ?? WAYS[w.kind] ?? 1.3) + 0.8, {});
    // a side it shares with the older one is cut up as it was there
    const key = [...this.id].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 65521, 7) + this.begun;
    for (const s of this.sides) {
      const o = this.before?.sides.find(o => hypot(o.p[0] - s.p[0], o.p[1] - s.p[1]) + hypot(o.q[0] - s.q[0], o.q[1] - s.q[1]) < 0.5); // prettier-ignore
      s.as = o?.as ?? { key, i: s.i };
    }
    this.key = key;
    this.#cut(lies);
    this.stairs = this.left === null ? this.#stairs(site.fill) : [];
  }
  // Where steps go up on the inside: about every third piece, where the plan of the city has put the least. Whoever builds in the city keeps them free (keeps()).
  #stairs(fill) {
    const out = [],
      full = p => {
        const taken = (u, v) => {
          const [x, z] = this.at(p.side, p.u0 + u, v);
          return (fill?.what[squareOf(x, z)] ?? 0) > 0;
        };
        const L = p.u1 - p.u0,
          long = ceil((10.6 + max(0, p.up - 0.8)) / RISE) * GO + 1.8;
        let best = null;
        const from = p.gate0 === null ? max(1.5, 4.5 * p.t0) + 1 : 11,
          till = L - (p.gate1 === null ? max(1.5, 4.5 * p.t1) + 1 : 11);
        for (let u = from; u + long < till; u += 1) {
          if (p.holes.some(h => u < h.u + h.half + 1 && u + long > h.u - h.half - 1)) continue;
          let n = 0;
          for (let k = 0; k <= long; k += 0.5) for (const v of [-2.8, -3.6]) n += taken(u + k, v);
          if (!best || n < best.n) best = { part: p.i, u, long, n };
        }
        return best;
      };
    for (let i = 0; i < this.parts.length; i += 3) {
      const l = [0, 1, 2].map(k => this.parts[i + k] && full(this.parts[i + k])).filter(Boolean);
      l.sort((a, b) => a.n - b.n || a.part - b.part);
      if (l[0]?.n < 13 && l[0].part - (out.at(-1)?.part ?? -9) > 1) out.push(l[0]);
    }
    return out;
  }
  // The ground those steps stand on: { x, z, yaw, wide (along the wall), deep }.
  keeps() {
    return this.stairs.map(({ part, u, long }) => {
      const p = this.parts[part],
        s = this.sides[p.side],
        [x, z] = this.at(p.side, p.u0 + u - 1.4 + long / 2, -HALF - 0.8);
      return { x, z, yaw: atan2(s.nx, s.nz), wide: long + 2.8, deep: 1.8 };
    });
  }
  // Whether it stands between two places close together, and there is no way through.
  bars(a, b) {
    for (const s of this.sides) {
      const v = [a, b].map(o => (o.x - s.p[0]) * s.nx + (o.z - s.p[1]) * s.nz);
      if (v[0] * v[1] > 0 && min(abs(v[0]), abs(v[1])) > HALF - 0.4) continue;
      const u = ((a.x + b.x) / 2 - s.p[0]) * s.ux + ((a.z + b.z) / 2 - s.p[1]) * s.uz;
      if (u < -0.5 || u > s.long + 0.5 || min(abs(v[0]), abs(v[1])) > 4) continue;
      const [x, z] = this.at(s.i, u);
      if (!this.alone(x, z) || s.holes.some(h => abs(h.u - u) < h.half - 0.3)) continue;
      if (!s.gate || abs(u - s.long / 2) > 3) return true;
    }
    return false;
  }
  // Whether that place on it stands apart, inside a newer wall. Elsewhere the newer one is this one, and is drawn as the newer.
  alone(x, z) {
    return !this.next || this.next.off(x, z) < -2 * HALF;
  }
  // Pieces between the towers, measured out by hand and eye, and how high the ground lies under each of their ends.
  #cut(lies) {
    const N = this.sides.length;
    this.parts = [];
    const nodes = [],
      mid = (s, u, v = 0) => [s.p[0] + s.ux * u + s.nx * v, s.p[1] + s.uz * u + s.nz * v];
    for (const s of this.sides) {
      if (s.gate) {
        nodes.push({ x: s.p[0], z: s.p[1], gate: true });
        continue;
      }
      const [x, z] = mid(s, s.long / 2),
        here = lies(x, z),
        falls = here - lies(...mid(s, s.long / 2, 34)),
        steep = smooth(2.5, 6.5, falls),
        n = max(1, round(s.long / lerp(31, 48, steep))),
        cuts = [];
      for (let j = 0; j <= n; j++) {
        let u =
          j === 0
            ? 0
            : j === n
              ? s.long
              : (s.long * (j + 0.24 * (hash(s.as.key + s.as.i * 40 + j, 1, 2203) - 0.5))) / n;
        // nobody puts a tower over a door, or into the water
        if (j && j < n)
          for (const h of s.holes) if (abs(u - h.u) < h.half + 4) u = h.u + (u < h.u ? -1 : 1) * (h.half + 4);
        if (j && j < n && (u - cuts.at(-1) < 10 || s.long - u < 10)) continue;
        cuts.push(u);
      }
      for (let j = 1; j < cuts.length; j++) {
        const u0 = cuts[j - 1],
          u1 = cuts[j],
          [x, z] = mid(s, (u0 + u1) / 2);
        nodes.push({ x: mid(s, u0)[0], z: mid(s, u0)[1], corner: j === 1, side: s.i });
        this.parts.push({
          i: this.parts.length, side: s.i, u0, u1, x, z, a: atan2(z - this.about[1], x - this.about[0]), easy: 1 - steep, node: nodes.length - 1,
          holes: s.holes.filter(h => h.u > u0 && h.u < u1).map(h => ({ ...h, u: h.u - u0 })),
          first: j === 1, last: j === cuts.length - 1, // it reaches to the corner
        }); // prettier-ignore
      }
    }
    const M = nodes.length;
    nodes.forEach(
      o =>
        (o.y = max(
          ...[-HALF, 0, HALF].map(v => lies(o.x + v * 0.7, o.z)),
          ...[-HALF, HALF].map(v => lies(o.x, o.z + v * 0.7)),
        )),
    );
    for (const g of this.gates) {
      // a gatehouse stands level, as high as the road goes through it
      g.y = lies(g.x, g.z);
      const k = nodes.findIndex(o => o.gate && o.x === g.from[0] && o.z === g.from[1]);
      nodes[k].y = g.y;
      nodes[(k + 1) % M].y = g.y;
      g.down = 0;
      for (const u of [-16, -8, 0, 8, 16]) for (const v of [-6, 7]) g.down = min(g.down, lies(g.x - g.nz * u + g.nx * v, g.z + g.nx * u + g.nz * v) - g.y); // prettier-ignore
    }
    for (let t = 0; t < 3; t++)
      for (let k = 0; k < M; k++)
        for (const d of [1, M - 1]) {
          const a = nodes[k],
            b = nodes[(k + d) % M];
          if (!a.gate || d !== 1) if (!this.gates.some(g => (a.x === g.from[0] && a.z === g.from[1]))) a.y = max(a.y, b.y - STEEP * hypot(a.x - b.x, a.z - b.z)); // prettier-ignore
        }
    this.nodes = nodes;
    for (const p of this.parts) {
      const s = this.sides[p.side],
        L = p.u1 - p.u0;
      p.g0 = nodes[p.node].y;
      p.g1 = nodes[(p.node + 1) % M].y;
      // how far the ground lies under the straight line from end to end at worst, and how far over it
      p.down = 0;
      p.up = 0;
      for (let k = 0; k <= 12; k++)
        for (const v of [-HALF - 1, 0, HALF + 1]) {
          const u = (L * k) / 12,
            y = lies(...mid(s, p.u0 + u, v)) - lerp(p.g0, p.g1, k / 12);
          p.down = min(p.down, y);
          p.up = max(p.up, y);
        }
      for (const h of p.holes) {
        const at = lerp(p.g0, p.g1, h.u / L);
        h.y = (h.bed ?? lies(...mid(s, p.u0 + h.u))) - at; // its threshold, or the bed, from the line of the ground
        if (h.kind === 'water') for (const v of [-4, 4]) h.y = min(h.y, lies(...mid(s, p.u0 + h.u, v)) - at);
      }
      const l = this.sides,
        q = l[(p.side + 1) % N];
      // which gatehouse it runs into at either end, and how aslant that end is so that two stretches close where they meet: more than 0 where it is longer
      // on the outside
      p.gate0 = p.first ? (l[(p.side + N - 1) % N].gate?.i ?? null) : null;
      p.gate1 = p.last ? (q.gate?.i ?? null) : null;
      const lean = (o, gate) => (gate === null ? tan(o.turn / 2) : max(-1.6, min(1.6, tan(o.turn))));
      p.t0 = p.first ? lean(s, p.gate0) : 0;
      p.t1 = p.last ? lean(q, p.gate1) : 0;
      p.gate = p.gate0 ?? p.gate1;
    }
  }
  // How far that place is outside the middle of the wall; less than 0 inside.
  off(x, z) {
    const d = beside((this.round ??= [...this.line, this.line[0]]), x, z)[0];
    return inside(this.line, x, z) ? -d : d;
  }
  // So far from the middle one is inside it in every direction.
  get least() {
    return (this.inner ??= max(0, -this.off(0, 0)));
  }
  // From a place along a side to the city's own metres.
  at(side, u, v = 0) {
    const s = this.sides[side];
    return [s.p[0] + s.ux * u + s.nx * v, s.p[1] + s.uz * u + s.nz * v];
  }
}
// The walls of a city, the oldest first. A plan whose edge has moved keeps the older ones in `old`: [{ line, gates, year }].
export function rings({ plan }) {
  const l = [...(plan.old ?? []), { line: plan.line, gates: plan.gates, year: plan.walled ?? BEGUN }];
  l.at(-1).day = plan.day;
  return l.map((r, i) => ({ ...r, left: l[i + 1]?.year ?? null, after: !!l[i - 1]?.in }));
}
// The older walls of a plan that is not built yet, as lines, with the ground its last gatehouse stands on.
export function standing(site, plan) {
  const s = { id: site.id, plan, y: (x, z) => site.y(x, z) },
    all = [];
  for (const r of rings(s).slice(0, -1)) all.push(new Line(s, r, all.at(-1) ?? null));
  return all.flatMap(l => [
    ...l.sides.map(o => [o.p, o.q]),
    ...l.gates.flatMap(g => [-3, 0, 3].flatMap(v => [-1, 1].map(e => [4.4, GATE].map(u => [g.x + g.nx * v - g.nz * u * e, g.z + g.nz * v + g.nx * u * e])))), // prettier-ignore
  ]);
}
const made = new WeakMap();
export function linesOf(site) {
  if (made.get(site)?.plan !== site.plan) {
    const all = [];
    for (const r of rings(site)) all.push(new Line(site, r, all.at(-1) ?? null));
    all.plan = site.plan;
    made.set(site, all);
  }
  return made.get(site);
}

// ------------------------------------------------------------------ what happened to it
// How a piece was built. old0 to old3: great squared stones, most of the first wall. cut0 to cut3: small squared stone, paid for by good years. The number is the
// quarry, and so the family that ruled then (base/ages.js). field: whatever stones the fields gave. brick: what one builds with when there is neither stone nor
// time. new: cut last month.
export const STYLES = ['field', 'brick', 'new', ...[0, 1, 2, 3].flatMap(i => [`old${i}`, `cut${i}`])];
const SAYS = {
  begun: 'The first wall is built, of great stones, all the way round',
  siege: 'An army lies before the wall',
  breach: 'The wall is broken down and an army comes in',
  held: 'The wall is broken, and held by those who stand in the gap',
  rich: 'A good year: the wall is raised and given a better tower',
  poor: 'A bad year: stones fall from the wall and nobody puts them back',
  front: 'Another family rules, and puts a new front on the wall where people arrive',
};
// The good years and the bad ones of a city: [{ y, c: what happened, wealth: 0..1, broke: whether an army broke the wall }], and what is left after each.
export function fortunes(K, from, to) {
  const l = [];
  let wealth = 0.5;
  for (let y = from + 18; y < to; y += 9 + floor(8 * hash(K, y, 2205))) {
    const c = hash(K, y, 2206),
      broke = c < 0.3 && hash(K, y, 2208) < 0.62;
    wealth = min(1, max(0, wealth + 0.5 * (hash(K, y, 2207) - 0.5)));
    l.push({ y, c, broke, wealth });
    if (broke) wealth = max(0, wealth - 0.25);
    l.at(-1).left = wealth;
  }
  return l;
}
// The same for a city as it stands in a world, up to a year.
export const fortune = (site, seed, to) => {
  const { key, begun } = linesOf(site).at(-1);
  return fortunes(floor(seed % 65521) + key, begun, to);
};
// Everything about a wall follows from the city, the seed of the world and what has been done to it since the game began, so nothing of it is saved.
// years: how old the city is. since: [{ day, from }], each time it was stormed in this game; from: the direction the army came from. day: today.
export function history(line, seed, { years = 320, since = [], day = 0 } = {}) {
  // where it goes on from an older one, that is as old as ever, whatever has been done to it
  const was =
    line.before &&
    history(Object.create(line.before, { left: { value: null } }), seed, { years, since, day });
  const K = floor(seed % 65521) + line.key,
    END = line.left ?? years, // nobody looks after it from then on
    h = (i, q) => hash(K + i * 7, q, 2203),
    log = [{ year: line.begun, what: 'begun', text: SAYS.begun }],
    folk = ages(seed, line.id, max(years, 1)), // which family ruled when, and how it built
    parts = line.parts.map(p => ({ ...p })),
    // none where a corner goes in sharply: it would stand in the way along the top
    towers = line.nodes.filter(o => !o.gate && !(o.corner && line.sides[o.side].turn < -0.45) && !line.gates.some(g => hypot(g.x - o.x, g.z - o.z) < GATE + 1)).map(o => ({ x: o.x, z: o.z, y: o.y, corner: o.corner, side: o.side })); // prettier-ignore
  // ---- as it was laid out
  const N = parts.length,
    first = ageAt(folk, line.begun),
    gates = line.gates.map(g => ({ i: g.i, x: g.x, z: g.z, first, front: null }));
  for (const t of towers) t.shaft = [{ kind: first.tower, style: `old${first.stone}`, year: line.begun, to: 1, tip: 'flat' }]; // prettier-ignore
  parts.forEach((p, i) => {
    p.high = lerp(5.4, 8.6, p.easy) + max(0, p.up - 0.8); // how high one walks on it, above the line of the ground
    p.low = 0; // how much of that is not of the first wall
    p.style = hash(K + floor((i + 2 * h(0, 3)) / 3), 5, 2203) < 0.34 ? 'field' : `old${first.stone}`; // several gangs built it, each with the stone it had
    p.top = p.style;
    p.worn = 0.35 + 0.25 * h(i, 2);
    p.mends = [];
    p.breach = null;
    p.props = 0;
    p.no = K + i * 31; // what its stones and its sags are drawn from
  });
  // ---- the years since: good ones, bad ones, and armies. Those come where the ground lets them, and to a gate
  const near = (i, d) => parts[(i + d + N) % N],
    weakest = q => {
      let b = 0,
        v = -1;
      for (const p of parts) {
        const k = p.easy ** 2 * (p.gate !== null ? 1.35 : 1) * (0.35 + hash(K + p.i, q, 2204));
        if (k > v) [v, b] = [k, p.i];
      }
      return b;
    };
  // a tower as somebody of a later age leaves it. Rarely all of it is new: they build on what stands, or put their own shape round it
  const again = (t, y, a) => {
    const q = i => hash(K + i, y + 31 * towers.indexOf(t), 2223),
      own = { kind: a.tower, style: `cut${a.stone}`, tip: a.tip, year: y },
      top = t.shaft.at(-1);
    t.open = false;
    t.steep = a.roof;
    if (top.kind === own.kind && top.style === own.style) return void (top.year = y); // it is theirs already
    if (q(1) < 0.2) [t.shaft, t.coat] = [[{ ...own, to: 1 }], null];
    else if (q(1) < 0.62) {
      const at = 0.45 + 0.3 * q(2);
      t.shaft = [...t.shaft.filter((s, i) => !i || t.shaft[i - 1].to < at - 0.12), { ...own, to: 1 }];
      t.shaft.at(-2).to = min(t.shaft.at(-2).to, at);
    } else t.coat = { ...own, to: 0.6 + 0.4 * q(3), r: q(4) };
  };
  // a new front, from piece i so far to either side: it hides older stone and older repairs, as far as the money goes
  const hide = (i, n, y, a, rich) => {
    for (let d = -n; d <= n; d++) {
      const p = near(i, d + N);
      if (p.u1 - p.u0 < 6) continue;
      const q = k => hash(p.no + k, y, 2224),
        last = abs(d) === n && n > 0;
      p.skin = { style: `cut${a.stone}`, year: y, to: rich > 0.6 && !last ? 1 : 0.55 + 0.35 * q(1), r: q(2), short: last || q(3) > rich + 0.3 }; // prettier-ignore
      p.worn *= 0.7;
      const t = towers.find(t => line.nodes[p.node].x === t.x && line.nodes[p.node].z === t.z);
      if (t && q(4) < 0.35 + 0.5 * rich) again(t, y, a);
    }
  };
  const luck = fortunes(K, line.begun, END);
  let rules = first;
  for (const { y, c, wealth, broke } of luck) {
    const now = ageAt(folk, y);
    // whoever is new wants it to be seen, first of all where people arrive. Who is poor waits for better years
    if (now !== rules && wealth > 0.26 && gates.length && hash(K, y, 2225) < now.hides) {
      rules = now;
      const n = wealth > 0.7 && gates.length > 1 ? 2 : 1,
        k = floor(hash(K, y, 2226) * gates.length);
      for (let j = 0; j < n; j++) {
        const g = gates[(k + j) % gates.length],
          i = parts.findIndex(p => p.gate0 === g.i || p.gate1 === g.i);
        if (i < 0) continue;
        g.front = { kind: now.tower, style: `cut${now.stone}`, tip: now.tip, year: y, r: hash(K + j, y, 2227), to: 0.62 + 0.3 * wealth }; // prettier-ignore
        hide(i, floor(1 + 4 * wealth * now.hides), y, now, wealth);
      }
      log.push({ year: y, what: 'front', gate: gates[k].i, text: SAYS.front });
    }
    if (c < 0.3) {
      const i = weakest(y),
        p = parts[i];
      log.push({ year: y, what: 'siege', part: i, text: SAYS.siege });
      if (broke) {
        const style = wealth > 0.62 ? `cut${now.stone}` : wealth > 0.3 ? 'field' : 'brick',
          long = p.u1 - p.u0;
        p.mends.push({ year: y, style, at: lerp(0.28, 0.72, hash(K, y, 2209)) * long, w: min(long * 0.5, 6 + 7 * hash(K, y, 2210)), why: 'breach' }); // prettier-ignore
        log.push({ year: y, what: hash(K, y, 2211) < 0.4 ? 'breach' : 'held', part: i, text: SAYS[hash(K, y, 2211) < 0.4 ? 'breach' : 'held'] }); // prettier-ignore
        for (const d of [-1, 1]) if (near(i, d).easy > 0.4) near(i, d).props++;
      }
      p.hoard = y; // the wooden gallery that was put up for it
      p.high = min(p.high + 0.9, 10.6);
      p.low += 0.9;
      p.top = broke && wealth < 0.6 ? 'field' : `cut${now.stone}`;
    } else if (wealth > 0.55) {
      const i = floor(hash(K, y, 2212) * N);
      for (let d = 0; d < 3 + floor(4 * wealth); d++) {
        const p = near(i, d),
          more = 0.5 + p.easy * 0.8;
        p.high = min(p.high + more, 10.6);
        p.low = min(3.6, p.low + more);
        p.top = `cut${now.stone}`;
        p.worn *= 0.45;
        const t = towers.find(t => line.nodes[p.node].x === t.x && line.nodes[p.node].z === t.z);
        if (t && (!d || hash(K + d, y, 2213) < 0.45)) again(t, y, now);
      }
      log.push({ year: y, what: 'rich', part: i, text: SAYS.rich });
    } else if (wealth < 0.42) {
      const i = floor(hash(K, y, 2214) * N);
      for (let d = 0; d < 4; d++) {
        const p = near(i, d);
        p.worn = min(1, p.worn + 0.3);
        if (hash(K + d, y, 2215) < 0.55)
          p.mends.push({ year: y, style: hash(K + d, y, 2216) < 0.6 ? 'field' : 'brick', at: lerp(0.12, 0.88, hash(K + d, y, 2217)) * (p.u1 - p.u0), w: 2 + 3 * hash(K + d, y, 2218), h: 0.25 + 0.4 * hash(K + d, y, 2219), why: 'fell' }); // prettier-ignore
        if (hash(K + d, y, 2220) < 0.4) p.props++;
      }
      log.push({ year: y, what: 'poor', part: i, text: SAYS.poor });
    }
  }
  // ---- and in the game itself: an army that got in left a hole. Rubble first, then posts and boards, then new stone
  for (const e of line.left === null ? since : []) {
    const old = day - e.day;
    if (old < 0 || e.day < (line.day ?? -1e9)) continue;
    let b = null,
      v = -1;
    for (const p of parts) {
      if (p.holes.length || p.u1 - p.u0 < 14) continue;
      const k =
        p.easy *
        (1.2 + cos(p.a - e.from)) *
        (p.gate !== null ? 1.2 : 1) *
        (0.6 + 0.4 * hash(K + p.i, round(e.day), 2221));
      if (k > v) [v, b] = [k, p];
    }
    if (!b) break;
    const long = b.u1 - b.u0,
      gap = { at: long * lerp(0.35, 0.65, hash(K, round(e.day), 2222)), w: min(9, long * 0.36), day: e.day };
    if (old < MENDED)
      b.breach = { ...gap, stage: old < 12 ? 0 : old < 45 ? 1 : 2, high: old < 45 ? 0.3 : lerp(0.3, 0.92, (old - 45) / (MENDED - 45)) }; // prettier-ignore
    else
      b.mends.push({
        ...gap,
        year: years,
        style: old < 720 ? 'new' : `cut${folk.at(-1).stone}`,
        why: 'breach',
      });
    log.push({ year: years, day: e.day, what: 'breach', part: b.i, text: SAYS.breach });
  }
  if (was)
    for (const p of parts) {
      const o = was.parts.find(o => hypot(o.x - p.x, o.z - p.z) < 1);
      if (o) {
        for (const k of ['high', 'low', 'style', 'top', 'worn', 'props', 'hoard', 'no', 'skin']) p[k] = o[k];
        p.mends = [...o.mends, ...p.mends];
        p.breach ??= o.breach;
      } else if (years - line.begun < 3) [p.style, p.top, p.worn] = ['new', 'new', 0];
    }
  // ---- one walks from piece to piece: never more than two and a half metres up or down at once
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 2 * N; i++) {
      const p = parts[i % N],
        q = near(i % N, 1);
      if (abs(p.high - q.high) > 2.4)
        [p, q].sort((a, b) => a.high - b.high)[0].high = max(p.high, q.high) - 2.4;
    }
  if (line.left !== null) forsake(parts, K, years - line.left);
  for (const p of parts) if (!line.alone(p.x, p.z)) p.fate = 'gone';
  for (const p of parts) {
    p.high = round(p.high * 5) / 5;
    p.low = min(p.low, p.high * 0.45);
    if (p.low < 0.6) [p.low, p.top] = [0, p.style];
    p.props = min(3, p.props);
    p.ivy = line.dry ? 0 : max(0, p.worn - 0.45) * 1.7;
  }
  for (const [i, t] of towers.entries()) {
    // the pieces it stands between: `walk` is the higher of their tops, `foot` the lower
    const next = parts.findIndex(p => line.nodes[p.node].x === t.x && line.nodes[p.node].z === t.z),
      by = [next, next - 1].map(k => parts[(k + N) % N]),
      l = by.map(p => p.high);
    const o = was?.towers.find(o => hypot(o.x - t.x, o.z - t.z) < 0.5);
    if (o) [t.shaft, t.coat, t.open, t.steep] = [o.shaft, o.coat, o.open, o.steep];
    t.i = next;
    t.a = atan2(t.z - line.about[1], t.x - line.about[0]);
    t.easy = max(...by.map(p => p.easy));
    t.down = min(...by.map(p => p.down));
    t.left = by.some(p => p.fate === 'gone')
      ? 'gone'
      : by.every(p => p.fate !== 'stands') && line.left !== null
        ? 'stump'
        : 'stands';
    t.walk = max(...l);
    t.foot = min(...l);
    t.open ??= h(i, 21) < 0.2; // only as high as the wall: a place to stand
    t.steep ??= first.roof;
    t.high = t.walk + lerp(3.4, 5.4, t.easy) + (t.corner ? 1.4 : 0) + 1.2 * h(i, 22);
    t.wide = lerp(5.6, 7.6, t.easy) + (t.corner ? 1 : 0);
    t.roof = line.left === null && h(i, 23) < (line.dry ? 0.12 : 0.42);
    t.worn = by[0].worn;
    t.flag = line.left === null && t.corner && h(i, 24) < 0.6;
    t.seed = h(i, 25);
    t.no = K + i * 17;
    if (o) {
      for (const k of ['wide', 'roof', 'worn', 'flag', 'seed', 'no']) t[k] = o[k];
      t.high = max(o.high, t.walk + 3.4);
    }
    if (!line.alone(t.x, t.z)) t.left = 'gone';
  }
  for (const g of gates) g.front ??= was?.gates.find(o => hypot(o.x - g.x, o.z - g.z) < 1)?.front ?? null;
  // where the new fronts have holes, now that everything is as high as it is
  for (const p of parts)
    if (p.skin) {
      const s = p.skin,
        q = i => hash(p.no + i, floor(s.r * 9973), 2228);
      s.gaps = bare(p.u1 - p.u0, p.high * s.to, q, min(1, (years - s.year) / 220), s.short);
    }
  return { id: line.id, line, parts, towers, gates, folk, log, wealth: luck.at(-1)?.left ?? 0.5, seed: K };
}
// An old wall that a newer one stands round. Nobody mends it. First the wood goes, then the battlements, then whole pieces of it into houses, and people break
// through wherever that saves them a walk. for how many years this has gone on: `n`. A piece stands, or is a stump, or is gone.
function forsake(parts, K, n) {
  const share = 0.75 * (1 - Math.exp(-n / 110));
  parts.forEach((p, i) => {
    const run = floor((i + 2 * hash(K, 41, 2203)) / 3), // whoever takes stone goes on where stone was taken
      q = 0.55 * hash(K + run, 42, 2203) + 0.45 * hash(K + i, 43, 2203);
    p.hoard = null;
    p.props = 0;
    p.worn = min(1, p.worn + 0.3 + n / 150);
    p.fate = p.gate !== null || q > share ? 'stands' : q < share * 0.4 ? 'gone' : 'stump';
    if (p.fate === 'stump') p.high = p.high * lerp(0.2, 0.6, hash(K + i, 44, 2203));
  });
}
export const MENDED = 150; // days until a hole is a wall again

// ------------------------------------------------------------------ walking on it
const LIFT = 0.3,
  TREAD = 0.5; // the steps from one height to the next
// Whether a gatehouse stands at that end of a piece (-1: where it begins).
export const gateAt = (w, p, end) => (end < 0 ? p.gate0 : p.gate1) !== null;
const next = (w, p, d) => w.parts[(p.i + d + w.parts.length) % w.parts.length];
// How far one is above the line of the ground on that piece, u metres from where it begins: its own height, and near an end the steps up to a neighbour
// that stands higher. v: how far outwards from its middle.
export function top(w, p, u, v = 0) {
  let y = p.high;
  for (const [d, off] of [
    [-1, u + v * p.t0],
    [1, p.u1 - p.u0 - u + v * p.t1],
  ]) {
    const q = next(w, p, d);
    if (gateAt(w, p, d) || q.high <= p.high) continue;
    y = max(y, q.high - LIFT * (floor(max(0, off) / TREAD) + 1));
  }
  return y;
}
// The height of the walk at x, z above the level of the city, or null if that is not on top of the wall.
export function walk(w, x, z) {
  if (w.line.left !== null || hypot(x, z) < w.line.least - 6) return null;
  let best = null;
  for (const p of w.parts) {
    if (abs(x - p.x) + abs(z - p.z) > (p.u1 - p.u0) * 0.75 + 9) continue;
    const s = w.line.sides[p.side],
      L = p.u1 - p.u0,
      v = (x - s.p[0]) * s.nx + (z - s.p[1]) * s.nz,
      u = (x - s.p[0]) * s.ux + (z - s.p[1]) * s.uz - p.u0;
    if (v < -HALF + 0.13 || v > 1.75) continue;
    if (u < -v * p.t0 - 0.02 || u > L + v * p.t1 + 0.02) continue;
    const y = lerp(p.g0, p.g1, min(1, max(0, u / L))) + top(w, p, u, v);
    if (best === null || y > best) best = y;
  }
  return best;
}
export { LIFT, TREAD };
// The walks from gate to gate: each a list of [x, z] along the middle of the way up there.
export function rounds(w) {
  const l = w.parts,
    IN = 0.7,
    from = max(
      0,
      l.findIndex(p => gateAt(w, p, -1)),
    ),
    out = [];
  if (w.line.left !== null) return out;
  for (let k = 0; k < l.length; k++) {
    const p = l[(from + k) % l.length],
      s = w.line.sides[p.side],
      L = p.u1 - p.u0;
    if (!k || gateAt(w, p, -1)) out.push([]);
    const u0 = IN * p.t0 + (gateAt(w, p, -1) ? 1 : 0),
      u1 = L - IN * p.t1 - (gateAt(w, p, 1) ? 1 : 0),
      n = ceil((u1 - u0) / 6);
    for (let i = out.at(-1).length ? 1 : 0; i <= n; i++) {
      const u = p.u0 + lerp(u0, u1, i / n);
      out.at(-1).push([s.p[0] + s.ux * u - s.nx * IN, s.p[1] + s.uz * u - s.nz * IN]);
    }
  }
  return out;
}
