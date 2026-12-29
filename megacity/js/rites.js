// The way somebody is carried through the city on their last day: out of the house on the hill, over the market where the speech is held, to the church.
// The streets of that year decide it, not a drawing: the bearers go where four can walk beside each other, through gates and over bridges, round every house.
import { alive } from './past.js';
import { within } from './edge.js';
import { build } from './yards.js';

const { hypot, min, max, floor, ceil, abs, sin, cos } = Math,
  STEP = 1.5, // metres of a square of the grid
  ROUND = 90, // how far round the places the search may go
  COST = { road: 1, street: 1.05, lane: 1.5, alley: 3.2 };

// Who is carried through the streets, in order: [{ year, kind, town, e, king }]
export function rites(past) {
  return past.tale
    .filter(
      e => e.kind === 'martyr' || e.kind === 'mourning' || (e.kind === 'king' && !/driven out/.test(e.text)),
    )
    .map(e => ({
      year: e.kind === 'martyr' ? e.year - 1 : e.year, // before the hall was burnt
      kind: e.kind,
      town: e.town,
      e,
      king: e.kind === 'king' ? past.kings[e.town][e.k] : null,
    }));
}
// Between which places: [from, over, to], each a place of the city.
export function stations(past, { year, town, e }, nth = 0) {
  const one = past.union !== null && year >= past.union,
    l = past.places.filter(p => alive(p, year) && (one || p.town === town)),
    seat = l.find(p => p.kind === 'seat' || p.kind === 'castle'),
    from = seat ?? { mid: past.towns[town].first, R: 8 },
    near = (kind, o, f = () => true, n = 0) => l.filter(p => p.kind === kind && f(p)).sort((a, b) => hypot(a.x - o.mid[0], a.z - o.mid[1]) - hypot(b.x - o.mid[0], b.z - o.mid[1]))[n], // prettier-ignore
    market = (!nth && l.find(p => p.id === e.market)) || near('market', from, undefined, max(0, nth - 1)),
    church =
      near('cathedral', market ?? from, p => year - p.born >= 58) ??
      near('church', market ?? from, p => year - p.born >= 7);
  // whoever preached is carried out of the church, and their pyre is in the market; afterwards some go on to the hall
  if (e.kind === 'martyr') return [church ?? from, market, past.places.find(p => p.id === e.hall)];
  return [from, market, church];
}
// A piece of the city as squares: what it costs to cross each, 0 where nobody can.
class Squares {
  constructor(past, year, [x0, z0, x1, z1], elbow = 0.7) {
    const W = (this.W = ceil((x1 - x0) / STEP)),
      H = (this.H = ceil((z1 - z0) / STEP)),
      a = (this.a = new Float32Array(W * H).fill(4));
    Object.assign(this, { x0, z0, past, year });
    const over = new Uint8Array(W * H);
    for (let k = 0; k < a.length; k++) if (past.land.wet(...this.spot(k)) < 1) a[k] = 0;
    // walls, except at their gates
    for (const r of past.rings) {
      if (r.born > year || (r.left !== null && r.left <= year)) continue;
      this.along([...r.line, r.line[0]], 2.6, k => {
        const [x, z] = this.spot(k);
        if (!r.gates.some(g => hypot(g.x - x, g.z - z) < 5)) a[k] = 0;
      });
    }
    // ways, which also go over the water and through the gates, but not through a wall
    for (const w of past.ways)
      if (alive(w, year))
        this.along(w.pts, w.half, k => {
          const [x, z] = this.spot(k),
            wet = past.land.wet(x, z) < 1;
          if (wet) over[k] = 1;
          if (a[k] > 0 || wet) a[k] = a[k] > 0 ? min(a[k], COST[w.kind]) : COST[w.kind];
        });
    // houses and great buildings, with an elbow's breadth round them
    const shut = (out, mid, R) => {
      this.box(mid, R + 1, k => {
        const [x, z] = this.spot(k);
        if (!over[k] && (within(out, x, z) || edge(out, x, z) < elbow)) a[k] = 0;
      });
    };
    for (const p of past.around((x0 + x1) / 2, (z0 + z1) / 2, hypot(x1 - x0, z1 - z0) / 2 + 20, year))
      for (const h of past.on(p, year)) shut(h.out, h.mid, 14);
    for (const p of past.places)
      if (alive(p, year) && p.kind !== 'market' && p.kind !== 'well') shut(p.ground, p.mid, p.R + 6);
    for (const p of past.places) if (alive(p, year) && p.kind === 'market') this.box(p.mid, p.R, k => p.out && a[k] > 0 && within(p.out, ...this.spot(k)) && (a[k] = 1)); // prettier-ignore
    // what stands on a market: the cross, and the stalls
    for (const p of past.places) {
      if (p.kind !== 'market' || !alive(p, year) || p.x < x0 - 30 || p.z < z0 - 30 || p.x > x1 + 30 || p.z > z1 + 30) continue; // prettier-ignore
      for (const q of build({ ...p, year }, past).parts) {
        const [c, s] = [cos(p.yaw), sin(p.yaw)],
          X = p.x + q.x * c + q.z * s,
          Z = p.z - q.x * s + q.z * c,
          [C, S] = [cos(p.yaw + q.yaw), sin(p.yaw + q.yaw)];
        for (const h of q.b.solids) {
          if (h.lo[1] > 1.9) continue;
          const u = (h.lo[0] + h.hi[0]) / 2,
            v = (h.lo[2] + h.hi[2]) / 2,
            [du, dv] = [(h.hi[0] - h.lo[0]) / 2 + 0.45, (h.hi[2] - h.lo[2]) / 2 + 0.45];
          this.box([X + u * C + v * S, Z - u * S + v * C], hypot(du, dv), k => {
            const [x, z] = this.spot(k),
              [dx, dz] = [x - X, z - Z];
            if (abs(dx * C - dz * S - u) < du && abs(dx * S + dz * C - v) < dv) a[k] = 0;
          });
        }
      }
    }
    // squares beside something are dearer, so that they walk in the middle of the street
    const b = a.slice();
    for (let k = W; k < a.length - W; k++)
      if (b[k] > 0 && (!b[k - 1] || !b[k + 1] || !b[k - W] || !b[k + W])) a[k] += 1.6;
  }
  // A free square may still have the corner of a house in it.
  indoors(x, z) {
    return this.past.around(x, z, 20, this.year).some(p => this.past.on(p, this.year).some(h => within(h.out, x, z))); // prettier-ignore
  }
  // Metres free to either side of somebody who goes in that direction, up to most.
  wide(x, z, fx, fz, most) {
    let v = 0.8;
    while (v < most && [-v, v].every(q => this.a[this.at(x - fz * q, z + fx * q)] > 0)) v += 0.4;
    return v - 0.2;
  }
  // Where on a place there is most room, not far from its middle: [x, z].
  roomiest(p, most) {
    let best = null;
    this.box(p.mid, p.R, k => {
      const [x, z] = this.spot(k);
      if (!this.a[k] || !within(p.out, x, z)) return;
      let d = most;
      this.box(
        [x, z],
        most,
        q => !this.a[q] && (d = min(d, hypot(this.spot(q)[0] - x, this.spot(q)[1] - z))),
      );
      const v = d - 0.06 * hypot(x - p.mid[0], z - p.mid[1]);
      if (!best || v > best.v) best = { v, k };
    });
    return best && best.k;
  }
  open(x, z) {
    return this.a[this.at(x, z)] > 0;
  }
  spot(k) {
    return [this.x0 + ((k % this.W) + 0.5) * STEP, this.z0 + (floor(k / this.W) + 0.5) * STEP];
  }
  at(x, z) {
    const i = floor((x - this.x0) / STEP),
      j = floor((z - this.z0) / STEP);
    return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i;
  }
  box([x, z], R, f) {
    const i0 = max(0, floor((x - R - this.x0) / STEP)),
      i1 = min(this.W - 1, floor((x + R - this.x0) / STEP)),
      j1 = min(this.H - 1, floor((z + R - this.z0) / STEP));
    for (let j = max(0, floor((z - R - this.z0) / STEP)); j <= j1; j++)
      for (let i = i0; i <= i1; i++) f(j * this.W + i);
  }
  along(pts, half, f) {
    for (let i = 1; i < pts.length; i++) {
      const [x, z] = pts[i - 1],
        [X, Z] = pts[i],
        L = hypot(X - x, Z - z),
        n = max(1, ceil(L / STEP));
      for (let q = 0; q <= n; q++) {
        const c = [x + ((X - x) * q) / n, z + ((Z - z) * q) / n];
        this.box(c, half, k => {
          const s = this.spot(k);
          if (hypot(s[0] - c[0], s[1] - c[1]) <= half) f(k);
        });
      }
    }
  }
  // The cheapest way from any of some squares to any of others.
  way(from, to) {
    const { W, a } = this,
      cost = new Float64Array(a.length).fill(Infinity),
      back = new Int32Array(a.length).fill(-1),
      goal = new Set(to),
      heap = [];
    const push = (v, k) => {
        let i = heap.push([v, k]) - 1;
        for (let u; i && heap[(u = (i - 1) >> 1)][0] > v; i = u) [heap[i], heap[u]] = [heap[u], heap[i]];
      },
      pop = () => {
        const r = heap[0],
          l = heap.pop();
        if (heap.length) {
          heap[0] = l;
          for (let i = 0; ;) {
            let c = 2 * i + 1;
            if (c >= heap.length) break;
            if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
            if (heap[c][0] >= heap[i][0]) break;
            [heap[i], heap[c]] = [heap[c], heap[i]];
            i = c;
          }
        }
        return r;
      };
    for (const k of from) ((cost[k] = 0), push(0, k));
    while (heap.length) {
      const [v, k] = pop();
      if (v > cost[k]) continue;
      if (goal.has(k)) {
        const l = [];
        for (let q = k; q >= 0; q = back[q]) l.push(this.spot(q));
        return l.reverse();
      }
      const i = k % W;
      for (const [di, dk, d] of [
        [1, 1, 1],
        [-1, -1, 1],
        [0, W, 1],
        [0, -W, 1],
        [1, 1 + W, 1.414],
        [1, 1 - W, 1.414],
        [-1, W - 1, 1.414],
        [-1, -W - 1, 1.414],
      ]) {
        // prettier-ignore
        const n = k + dk;
        if (i + di < 0 || i + di >= W || n < 0 || n >= a.length || !a[n]) continue;
        if (d > 1 && (!a[k + di] || !a[n - di])) continue; // not over a corner
        const c = v + (d * (a[k] + a[n])) / 2;
        if (c < cost[n]) ((cost[n] = c), (back[n] = k), push(c, n));
      }
    }
    return null;
  }
  // A way as people walk it, from one point to another; both may be a step beside free ground.
  between(a, b) {
    const f = ([x, z]) => {
        const l = [];
        for (const r of [2, 5, 9]) {
          this.box([x, z], r, k => this.a[k] > 0 && l.push(k));
          if (l.length) break;
        }
        return l.sort((p, q) => hypot(this.spot(p)[0] - x, this.spot(p)[1] - z) - hypot(this.spot(q)[0] - x, this.spot(q)[1] - z)).slice(0, 1); // prettier-ignore
      },
      l = this.way(f(a), f(b));
    return l && l.length > 1 ? eased(this, l) : null;
  }
  // The free squares round a place, from which one can be carried away.
  beside(p) {
    const l = [];
    for (const r of [p.R + 3, p.R + 12, p.R + 30]) {
      this.box(
        p.mid,
        r,
        k => this.a[k] > 0 && hypot(this.spot(k)[0] - p.mid[0], this.spot(k)[1] - p.mid[1]) < r && l.push(k),
      );
      if (l.length > 6) break;
    }
    return l;
  }
  clear([x, z], [X, Z]) {
    const n = ceil((hypot(X - x, Z - z) / STEP) * 2);
    for (let q = 0; q <= n; q++)
      if (!(this.a[this.at(x + ((X - x) * q) / n, z + ((Z - z) * q) / n)] > 0)) return false;
    return true;
  }
}
const edge = (out, x, z) => {
  let d = Infinity;
  for (let i = 0; i < out.length; i++) {
    const [ax, az] = out[i],
      [bx, bz] = out[(i + 1) % out.length],
      u = max(
        0,
        min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)),
      );
    d = min(d, hypot(ax + (bx - ax) * u - x, az + (bz - az) * u - z));
  }
  return d;
};
// Steps of a staircase of squares become a way as people walk it: every point goes to the middle of its neighbours, where that is free. One point every 3 m.
function eased(sq, pts) {
  let l = pts;
  for (let n = 0; n < 14; n++)
    l = l.map((p, i) => {
      if (!i || i === l.length - 1) return p;
      const q = [(l[i - 1][0] + p[0] + l[i + 1][0]) / 3, (l[i - 1][1] + p[1] + l[i + 1][1]) / 3];
      return sq.a[sq.at(...q)] > 0 && !sq.indoors(...q) ? q : p;
    });
  const o = [l[0]];
  l.forEach((p, i) => {
    if (i > 1 && o.at(-1) !== l[i - 1] && !sq.clear(o.at(-1), p)) o.push(l[i - 1]);
    if (hypot(p[0] - o.at(-1)[0], p[1] - o.at(-1)[1]) >= 3) o.push(p);
  });
  if (o.at(-1) !== l.at(-1)) o.push(l.at(-1));
  return o;
}
// The way of one funeral: { pts, halt (metres until the market), long, then (from the market to the hall, after a murder) }, or null when there is none.
export function carried(past, rite) {
  // An old wall may stand between the castle and that market, with its gate far round: then it goes over another one.
  let best = null;
  for (let nth = 0; nth < 4; nth++) {
    const c = way(past, rite, nth);
    if (c && (!best || c.long < best.long)) best = c;
    if (rite.kind === 'martyr' || (best && best.halt < 450 && best.long < 850)) break;
  }
  return best;
}
function way(past, rite, nth) {
  const [from, over, to] = stations(past, rite, nth),
    stops = [from, over, to].filter(Boolean);
  if (!over || stops.length < 2) return null;
  const X = stops.map(p => p.mid[0]),
    Z = stops.map(p => p.mid[1]);
  let some = null;
  // round the church it can be so packed that they only just get through
  for (const [more, elbow] of [
    [ROUND, 0.7],
    [ROUND, 0.25],
    [260, 0.25],
  ]) {
    const box = [min(...X) - more, min(...Z) - more, max(...X) + more, max(...Z) + more],
      sq = new Squares(past, rite.year, box, elbow),
      best = over.out && sq.roomiest(over, rite.kind === 'martyr' ? 6 : 4.5),
      centre = best ? [best] : sq.beside(over).slice(0, 1),
      a = sq.way(sq.beside(from), centre);
    if (!a) continue;
    const b = to && sq.way(centre, sq.beside(to)),
      one = eased(sq, a),
      two = b && eased(sq, b),
      len = l => l.reduce((s, p, i) => s + (i ? hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0),
      halt = len(one);
    if (rite.kind === 'martyr') return { pts: one, halt, long: halt, then: two, from, over, to, sq };
    const pts = two ? [...one, ...two.slice(1)] : one;
    some ??= { pts, halt, long: len(pts), then: null, from, over, to, sq };
    if (two || !to) return two ? { pts, halt, long: len(pts), then: null, from, over, to, sq } : some;
  }
  return some;
}
