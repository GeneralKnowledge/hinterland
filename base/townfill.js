// What fills the plan of a place (townplan.js): alleys that tuck in between the streets, houses along all of it, and something small in every gap
// that is left, whatever the gap and its neighbours ask for. Only sums, nothing is drawn here.
import { hash } from 'base/random.js';
import { along, beside } from './townplan.js';

const { min, max, cos, sin, hypot, floor, atan2 } = Math,
  FINE = 0.5, // metres to a square
  SIDE = 1440, // squares each way: as far as a town can grow (district.js)
  WAY = 1,
  WATER = 2,
  WALL = 3, // the old edge, once the town has grown past it
  PLACE = 10, // from here on the great buildings, from HOUSE on the houses, from GAP on what fills the gaps
  HOUSE = 100,
  GAP = 30000,
  SNUG = 59000,
  STAIR = 60000,
  YARD = ['garden', 'yard', 'hens', 'pigs', 'orchard'];
export const squareOf = (x, z) => at(x, z); // where TownFill.what has that place
export const HALF = { road: 3, street: 2, lane: 1.3, alley: 0.75 };
// How wide a way is to either side: as its kind usually is, or as it came to be (`half`).
export const halfOf = w => w.half ?? HALF[w.kind];
const at = (x, z) => (floor(z / FINE) + SIDE / 2) * SIDE + floor(x / FINE) + SIDE / 2;

export class TownFill {
  // gaps: whether what lies between the houses is wanted too.
  // yards: whether people keep a garden, a pen or an orchard there. Where ground is dear they don't, and somebody else sees to what is behind the houses.
  // from: how the same town was filled before it took in a district (district.js): all of that stays as it is, and only the new ground is filled.
  // walls: the old edge as it really stands, as lines, where somebody knows that better than the plan does.
  constructor(plan, { gaps = true, yards = true, from = null, walls = null } = {}) {
    this.plan = plan;
    this.yards = yards;
    if (from) return void this.#more(from, plan.districts.at(-1), walls);
    this.what = new Uint16Array(SIDE * SIDE); // what stands on every square
    this.alleys = [];
    this.houses = []; // { x, z, yaw, wide, deep, way, back }
    // Houses on top of houses, and how one gets up. on: number of the house below. how: 'stair' ({ x, z } its foot, yaw the way it climbs,
    // head where it ends), 'hole' ({ x, z } where the roof below was broken through) or 'landing' (from: the top whose stair serves this one too).
    this.tops = [];
    // Hidden places: a front in a small lane with a pub for three, and under the houses behind it a room far larger. See #snugs().
    this.snugs = [];
    this.gaps = []; // { kind, x, z, yaw, wide, deep, on, by }
    let n = 0;
    this.r = () => hash(plan.key, ++n, 2201);
    this.#ground();
    if (!plan.loose) this.#alleys();
    const l = [...plan.ways].sort((a, b) => a.since - b.since);
    if (!plan.loose) this.#snugs();
    if (plan.loose) this.#village(l);
    else {
      for (const w of l) this.#row(w, 7, 13);
      for (const w of this.alleys) this.#row(w, 4.5, 8.5);
      for (const w of [...l, ...this.alleys]) this.#row(w, 3.6, 6);
      this.#tops();
      for (const w of [...l, ...this.alleys]) this.#gaps(w);
    }
    if (gaps && yards) this.#behind();
  }
  // Whoever had a hut builds a house on the same spot, as large as the neighbours leave room for. Between those and along the trodden ways others
  // follow, closer than anywhere else in town, since there was never anybody to say how wide a street is.
  #more(from, D, walls) {
    const { plan } = this,
      n = plan.districts.length;
    for (const k of ['alleys', 'houses', 'tops', 'snugs', 'gaps']) this[k] = [...from[k]];
    this.what = from.what.slice();
    let c = 0;
    this.r = () => hash(plan.key + 7717 * n, ++c, 2202);
    const { r } = this,
      first = this.houses.length;
    for (const w of D.ways) this.#line(w.pts, halfOf(w), WAY);
    const edge = plan.before.line;
    for (const l of walls ?? [[...edge, edge[0]]]) this.#line(l, 3.2, WALL);
    for (const o of D.open) this.#stand(o.x, o.z, o.yaw, o.wide, o.deep, WAY); // where the wagons stood there is a square now
    for (const h of D.huts) {
      const yaw = h.yaw + Math.PI, // a hut's front is -z, a house's +z
        q = 1.35 + 0.85 * r(),
        stone = r();
      for (let k = q; k > 0.8; k -= 0.12) {
        const wide = max(2.6, h.wide * k),
          deep = max(3, h.deep * k * 1.1),
          x = h.x - (sin(yaw) * (deep - h.deep)) / 2, // it grows away from its door
          z = h.z - (cos(yaw) * (deep - h.deep)) / 2;
        if (!plan.inside(x, z, 4) || plan.steep(x, z) > 0.65 || !this.#box(x, z, yaw, wide, deep)) continue;
        this.#box(x, z, yaw, wide, deep, HOUSE + this.houses.length);
        this.houses.push({ x, z, yaw, wide, deep, way: 'lane', back: false, mat: stone < 0.12 ? 'stone' : 'wood', was: 'hut', district: n }); // prettier-ignore
        break;
      }
    }
    // the road from the old gate to the new one is a street like any other now
    const roads = plan.ways.filter(w => w.kind === 'road'),
      l = [...roads, ...D.ways];
    this.new = (x, z) => !plan.before.inside(x, z);
    for (const w of l) this.#row(w, 4.5, 8);
    // and from every alley there goes another, until the ground is used up
    let alleys = [];
    for (let ways = l, i = 0; i < 4 && ways.length; i++) {
      const had = this.alleys.length;
      this.#alleys(ways, 0.42);
      ways = this.alleys.slice(had);
      for (const w of ways) this.#row(w, 3.8, 7);
      alleys = [...alleys, ...ways];
    }
    for (const w of [...alleys, ...l]) this.#row(w, 3, 5);
    for (const h of this.houses.slice(first)) h.district = n;
    this.#tops(first);
    for (const w of [...l, ...alleys]) this.#gaps(w);
    if (this.yards) this.#behind();
    this.new = null;
  }
  // Whether that is ground to be filled now.
  #ours(x, z, by = 0) {
    return this.plan.inside(x, z, by) && (!this.new || this.new(x, z));
  }
  #line(pts, half, v) {
    const L = pts.reduce((s, p, i) => (i ? s + hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
    for (let s = 0; s <= L; s += 0.4) {
      const [x, z] = along(pts, s);
      for (let u = -half; u <= half; u += 0.4)
        for (let w = -half; w <= half; w += 0.4)
          if (u * u + w * w <= half * half) this.what[at(x + u, z + w)] ||= v;
    }
  }
  #ground() {
    const { plan } = this;
    for (const w of plan.ways) this.#line(w.pts, halfOf(w), WAY);
    if (plan.river)
      this.#line(
        plan.river.pts.filter(p => hypot(...p) < 290),
        plan.river.wide / 2 + 1.2,
        WATER,
      );
    plan.places.forEach((p, i) => {
      if (!p.out)
        return this.#box(
          p.x,
          p.z,
          p.yaw,
          p.wide + (p.kind === 'seat' ? 6 : 1),
          p.deep + (p.kind === 'seat' ? 6 : 1),
          PLACE + i,
        );
      const l = p.out;
      for (let x = p.x - 60; x < p.x + 60; x += FINE)
        for (let z = p.z - 60; z < p.z + 60; z += FINE) {
          let k = false;
          for (let i = 0, j = l.length - 1; i < l.length; j = i++)
            if (
              l[i][1] > z !== l[j][1] > z &&
              x < ((l[j][0] - l[i][0]) * (z - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]
            )
              k = !k;
          if (k) this.what[at(x, z)] ||= PLACE + i;
        }
    });
  }
  // Every square under a box: v puts something there; without it, whether it is free.
  #box(x, z, yaw, wide, deep, v) {
    const c = cos(yaw),
      s = sin(yaw);
    for (let u = -wide / 2; ; u = min(u + 0.4, wide / 2)) {
      for (let w = -deep / 2; ; w = min(w + 0.4, deep / 2)) {
        const k = at(x + u * c + w * s, z - u * s + w * c);
        if (v) this.what[k] ||= v;
        else if (this.what[k]) return false;
        if (w >= deep / 2) break;
      }
      if (u >= wide / 2) break;
    }
    return true;
  }
  // Narrow ways in between the houses: in, round a corner, and to a small court, or out on the other side.
  // near: how close one comes after another, 1 being usual.
  #alleys(ways = this.plan.ways, near = 1) {
    const { plan, r } = this;
    for (const w of ways)
      for (const k of [-1, 1])
        for (let s = (9 + 14 * r()) * near; s < w.long - 6 * near; s += (19 + 22 * r()) * near) {
          let [x, z, dx, dz] = along(w.pts, s),
            a = atan2(dx * k, -dz * k) + 0.7 * (r() - 0.5);
          if (plan.want(x, z) < 0.25 || (this.new && !this.new(x, z))) continue;
          const h = halfOf(w),
            pts = [[x + cos(a) * h, z + sin(a) * h]],
            legs = 2 + floor(2.4 * r());
          x += cos(a) * (h + 0.8);
          z += sin(a) * (h + 0.8);
          let out = false;
          for (let i = 0; i < legs && !out; i++) {
            const L = i ? 5 + 8 * r() : 8 + 6 * r();
            let l = 0;
            for (; l < L; l += 0.5) {
              const X = x + cos(a) * (l + 0.8),
                Z = z + sin(a) * (l + 0.8),
                v = this.what[at(X, Z)];
              if (v || !this.#ours(X, Z, 6)) {
                out = true;
                if (v === WAY) l += 0.8;
                break;
              }
            }
            x += cos(a) * l;
            z += sin(a) * l;
            pts.push([x, z]);
            a += (r() < 0.5 ? -1 : 1) * (0.6 + 0.9 * r());
          }
          const long = pts.reduce(
            (q, p, i) => (i ? q + hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0),
            0,
          );
          if (long < 7) continue;
          const court = !out && r() < 0.6 ? 2.2 + 1.6 * r() : 0;
          this.alleys.push({ kind: 'alley', since: w.since + 40, pts, long, court });
          this.#line(pts, HALF.alley, WAY);
          if (court) this.#line([pts.at(-1), [pts.at(-1)[0] + 0.5, pts.at(-1)[1]]], court, WAY);
        }
  }
  // Up to three fronts of 4.4 m by 7.5 m in lanes and alleys, away from the market and the great streets, before the houses close round them.
  // room: 14 m by 10 m, its floor 3.6 m down, under houses and lanes, never under water or a great building. back: a way out in another lane.
  #snugs() {
    const { plan, r } = this,
      many = floor(r() * 3.6),
      M = plan.place('market'),
      ways = [...this.alleys, ...plan.ways.filter(w => w.kind === 'lane')];
    for (let i = 0; i < 500 && this.snugs.length < many; i++) {
      const w = ways[floor(r() * ways.length)],
        k = r() < 0.5 ? -1 : 1,
        [x, z, dx, dz] = along(w.pts, r() * w.long),
        X = x - dz * k * (halfOf(w) + 4),
        Z = z + dx * k * (halfOf(w) + 4),
        yaw = atan2(dz * k, -dx * k);
      if (hypot(X - M.x, Z - M.z) < 45 || this.snugs.some(s => hypot(s.x - X, s.z - Z) < 90)) continue;
      if (!plan.inside(X, Z, 14) || plan.steep(X, Z) > 0.12 || !this.#box(X, Z, yaw, 4.6, 7.5)) continue;
      const room = { x: X - sin(yaw) * 9.2, z: Z - cos(yaw) * 9.2, yaw, w: 14, d: 10, y: -3.6 };
      if (!plan.inside(room.x, room.z, 10) || !this.#under(room)) continue;
      const back = ways
        .filter(q => q !== w)
        .map(q => [beside(q.pts, room.x, room.z), q])
        .filter(([[d]]) => d > 5 && d < 22)
        .map(([[, s], q]) => along(q.pts, s))
        .find(p => hypot(p[0] - X, p[1] - Z) > 14);
      this.#box(X, Z, yaw, 4.4, 7.5, SNUG + this.snugs.length);
      this.snugs.push({
        kind: 'snug',
        x: X,
        z: Z,
        yaw,
        wide: 4.4,
        deep: 7.5,
        room,
        back: back ? { x: back[0], z: back[1] } : null,
      });
    }
  }
  // Whether a cellar may lie there: solid ground all over, nearly level, and nobody else's great building or water on it.
  #under({ x, z, yaw, w, d }) {
    const { plan } = this,
      c = cos(yaw),
      s = sin(yaw),
      y = plan.ground(x, z);
    for (let u = -w / 2 - 1; u <= w / 2 + 1; u += 1)
      for (let v = -d / 2 - 1; v <= d / 2 + 1; v += 1) {
        const X = x + u * c + v * s,
          Z = z - u * s + v * c,
          k = this.what[at(X, Z)];
        if (k === WATER || (k >= PLACE && k < HOUSE)) return false;
        if (Math.abs(plan.ground(X, Z) - y) > 1.3) return false;
      }
    return true;
  }
  // Houses along both sides of a way, each as wide and deep as whoever built it had money and room for.
  #row(w, least, most) {
    const { plan, r } = this;
    for (const k of [-1, 1])
      for (let s = 1.5 + 2 * r(); s < w.long;) {
        const [x, z, dx, dz] = along(w.pts, s),
          want = plan.want(x, z),
          wide = (4 + 4.4 * r()) * (most < 7 ? 0.7 : 1);
        if (!this.#ours(x, z, 4) || r() > 0.72 + want) {
          s += wide;
          continue;
        }
        let ok = false;
        const lean = 0.09 * (r() - 0.5),
          back = r() < 0.2 ? 0.8 * r() : 0.15;
        for (let deep = least + (most - least) * r(); deep >= least; deep -= 1.3) {
          const e = halfOf(w) + back + deep / 2,
            X = x - dz * k * e,
            Z = z + dx * k * e,
            yaw = atan2(dz * k, -dx * k) + lean;
          if (!this.#ours(X, Z, 4) || plan.steep(X, Z) > 0.65 || !this.#box(X, Z, yaw, wide, deep)) continue;
          this.#box(X, Z, yaw, wide, deep, HOUSE + this.houses.length);
          // stone where there was money or where it is old, wood for the rest
          const mat =
            r() < 0.1 + 0.65 * min(1, want) * (1 - w.since / 420) + 0.12 * (w.kind === 'road')
              ? 'stone'
              : 'wood';
          this.houses.push({ x: X, z: Z, yaw, wide, deep, way: w.kind, back: w.kind === 'alley', mat });
          ok = true;
          break;
        }
        s += ok ? wide + (r() < 0.16 ? 1.2 + 3 * r() : 0.12) : 0.9;
      }
  }
  // Houses in a village: every family takes the best spot that is left when it comes, beside a neighbour rather than alone, with some ground of
  // its own. They come in a fixed order: ask for as many people as the land will ever feed, and take the first so many houses of the list.
  #village(ways) {
    const { plan, r } = this,
      many = Math.ceil(plan.people / 4.6),
      l = [];
    for (const w of ways)
      for (const k of [-1, 1])
        for (let s = 2 + 3 * r(); s < w.long; s += 2.5 + 3 * r()) {
          const [x, z, dx, dz] = along(w.pts, s);
          if (!plan.inside(x, z)) continue;
          const wide = 4.6 + 4.6 * r(),
            deep = 5 + 5 * r(),
            e = halfOf(w) + 0.6 + (r() < 0.25 ? 9 : 4) * r() + deep / 2,
            X = x - dz * k * e,
            Z = z + dx * k * e,
            yaw = atan2(dz * k, -dx * k) + 0.6 * (r() - 0.5) + (r() < 0.2 ? 1.57 : 0),
            own = 1 + 3.5 * r(),
            mat = r() < 0.12 ? 'stone' : 'wood';
          if (!plan.inside(X, Z, 3) || !this.#level(X, Z, yaw, wide, deep)) continue;
          l.push({
            v: plan.want(x, z) + 0.7 * r(),
            own,
            h: { x: X, z: Z, yaw, wide, deep, way: w.kind, back: false, mat },
          });
        }
    while (this.houses.length < many && l.length) {
      let b = 0;
      l.forEach((q, i) => q.v > l[b].v && (b = i));
      const [{ h, own }] = l.splice(b, 1);
      if (!this.#box(h.x, h.z, h.yaw, h.wide + own * 2, h.deep + 1.6)) continue;
      this.#box(h.x, h.z, h.yaw, h.wide, h.deep, HOUSE + this.houses.length);
      this.houses.push(h);
      for (const q of l) if (!q.by && hypot(q.h.x - h.x, q.h.z - h.z) < 21) ((q.by = true), (q.v += 0.45));
    }
  }
  // Whether the ground under a house is level enough to put it there.
  #level(x, z, yaw, wide, deep) {
    const c = cos(yaw),
      s = sin(yaw),
      l = [-1, 1].flatMap(i =>
        [-1, 1].map(j =>
          this.plan.ground(x + (i * wide * c + j * deep * s) / 2, z + (j * deep * c - i * wide * s) / 2),
        ),
      );
    return Math.max(...l) - min(...l) < 0.11 * (wide + deep);
  }
  // A wooden house on an older one of stone. Whoever builds up there has to get up: by a stair outside, if a wall of the house has room for one
  // that leaves people a way past; over the landing of a neighbour who has a stair already; or through a hole in the roof below, by a ladder.
  #tops(first = 0) {
    const { plan, r } = this,
      late = [];
    this.houses.forEach((h, i) => {
      if (i < first) return;
      const u = r(),
        hole = r();
      if (h.mat !== 'stone' || h.wide * h.deep < 26 || u > 0.15 + 0.5 * plan.want(h.x, h.z)) return;
      const run = 3.8,
        sides = [];
      for (const [nx, nz, half, wall] of [
        [1, 0, h.wide / 2, h.deep],
        [-1, 0, h.wide / 2, h.deep],
        [0, 1, h.deep / 2, h.wide],
        [0, -1, h.deep / 2, h.wide],
      ])
        for (const way of [-1, 1]) if (wall >= run) sides.push([nx, nz, half, wall, way]);
      const c = cos(h.yaw),
        s = sin(h.yaw),
        to = (a, b) => [h.x + a * c + b * s, h.z - a * s + b * c],
        open = (a, b) => this.what[at(...to(a, b))] <= WAY,
        go = this.houses.length ? floor(r() * sides.length) : 0;
      for (let k = 0; hole > 0.22 && k < sides.length; k++) {
        const [nx, nz, half, wall, way] = sides[(k + go) % sides.length],
          p = (along, off) => (nx ? [nx * (half + off), way * along] : [way * along, nz * (half + off)]),
          foot = wall / 2 - run;
        let ok = true;
        // the stair itself, and a man's width to pass it
        for (let t = foot; ok && t <= wall / 2; t += 0.45)
          for (const off of [0.7, 1.1, 1.6]) ok &&= open(...p(t, off));
        // its foot has to be on a way, not in somebody's yard
        ok &&= [0.7, 1.2, 1.7].some(off =>
          [0.4, 0.9].some(b => this.what[at(...to(...p(foot - b, off)))] === WAY),
        );
        if (!ok) continue;
        const [x, z] = to(...p(foot + run / 2, 0.55)),
          a = to(...p(foot, 0.55)),
          b = to(...p(wall / 2, 0.55)),
          yaw = atan2(b[0] - a[0], b[1] - a[1]);
        this.tops.push({ on: i, how: 'stair', x: a[0], z: a[1], yaw, head: b, wide: 0.85, long: run });
        this.#stand(x, z, yaw, 0.85, run, STAIR);
        return;
      }
      late.push(i);
    });
    for (const i of late) {
      const h = this.houses[i],
        R = q => hypot(q.wide, q.deep) / 2,
        n = this.tops.findIndex(t => {
          if (t.how !== 'stair') return false;
          const { head } = t,
            c = cos(h.yaw),
            s = sin(h.yaw),
            dx = head[0] - h.x,
            dz = head[1] - h.z;
          return (
            hypot(dx, dz) < R(h) + 2 &&
            hypot(
              Math.max(0, Math.abs(dx * c - dz * s) - h.wide / 2),
              Math.max(0, Math.abs(dx * s + dz * c) - h.deep / 2),
            ) < 1.7
          );
        });
      this.tops.push(
        n < 0
          ? { on: i, how: 'hole', x: h.x + (r() - 0.5) * h.wide * 0.4, z: h.z + (r() - 0.5) * h.deep * 0.2 }
          : { on: i, how: 'landing', from: n },
      );
    }
  }
  // Like #box, but on top of whatever way is there.
  #stand(x, z, yaw, wide, deep, v) {
    const c = cos(yaw),
      s = sin(yaw);
    for (let u = -wide / 2; u <= wide / 2; u += 0.4)
      for (let w = -deep / 2; w <= deep / 2; w += 0.4) {
        const k = at(x + u * c + w * s, z - u * s + w * c);
        if (this.what[k] <= WAY) this.what[k] = v;
      }
  }
  // Along the front of a way: every hole between two walls, how wide and how deep it is, and what its neighbours make of it.
  #gaps(w) {
    const { plan, r } = this;
    for (const k of [-1, 1]) {
      let from = null;
      for (let s = 0; s <= w.long + 0.5; s += 0.5) {
        const [x, z, dx, dz] = along(w.pts, min(s, w.long)),
          e = halfOf(w) + 0.9,
          free = s < w.long && !this.what[at(x - dz * k * e, z + dx * k * e)] && this.#ours(x, z, 5);
        if (free && from === null) from = s;
        // a long hole is several
        if (from === null || (free && s - from < 6.5)) continue;
        const wide = s - from - 0.3,
          m = (s + from) / 2;
        from = free ? s : null;
        if (wide < 0.9) continue;
        const [mx, mz, tx, tz] = along(w.pts, m),
          out = [-tz * k, tx * k],
          yaw = atan2(-out[0], -out[1]);
        let deep = 0;
        while (
          deep < 7 &&
          !this.what[at(mx + out[0] * (halfOf(w) + 0.5 + deep), mz + out[1] * (halfOf(w) + 0.5 + deep))]
        )
          deep += 0.5;
        if (deep < 0.9) continue;
        let W = wide,
          D = min(deep, 1 + wide * (1 + r())),
          X,
          Z;
        for (; ; W *= 0.86, D *= 0.93) {
          X = mx + out[0] * (halfOf(w) + 0.3 + D / 2);
          Z = mz + out[1] * (halfOf(w) + 0.3 + D / 2);
          if (this.#box(X, Z, yaw, W, D) || W < 0.7) break;
        }
        if (W < 0.7 || D < 0.7) continue;
        const by = this.#round(X, Z, W, D),
          kind = this.#kind(X, Z, W, D, w, by);
        this.#box(X, Z, yaw, W, D, GAP + this.gaps.length);
        this.gaps.push({ kind, x: X, z: Z, yaw, wide: W, deep: D, on: w.kind, by });
      }
    }
  }
  // The ground behind the houses belongs to somebody too: fenced off as large as it goes, then what is left over, smaller and smaller.
  #behind() {
    const { plan, r } = this,
      far = plan.loose ? 19 * 19 : 900,
      L = plan.districts ? max(...plan.line.flat().map(Math.abs)) : plan.room + 12;
    // which houses stand near, by squares of 30 m
    const near = new Map(),
      cell = (x, z) => floor(x / 30) * 1000 + floor(z / 30);
    for (const h of this.houses)
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++) {
          const k = cell(h.x + i * 30, h.z + j * 30);
          near.get(k)?.push(h) ?? near.set(k, [h]);
        }
    for (const [wide, deep, step, kinds] of [
      [13, 10, 4, ['orchard', 'garden', 'garden', 'pigs']],
      [9, 7, 3, ['garden', 'garden', 'yard', 'pigs', 'orchard']],
      [6, 5, 2, ['garden', 'yard', 'yard', 'shed', 'hens']],
      [3.6, 3, 1.5, ['shed', 'hens', 'garden', 'yard', 'woodpile']],
      [2, 1.7, 1, ['woodpile', 'shed', 'hens']],
    ])
      for (let X = -L; X < L; X += step)
        for (let Z = -L; Z < L; Z += step) {
          const x = X + step * (r() - 0.5),
            z = Z + step * (r() - 0.5);
          if (this.what[at(x, z)] || !this.#ours(x, z, 5) || plan.steep(x, z) > 0.6) continue;
          let yaw = 0,
            d = 1e9;
          for (const h of near.get(cell(x, z)) ?? []) {
            const e = (h.x - x) ** 2 + (h.z - z) ** 2;
            if (e < d) ((d = e), (yaw = h.yaw));
          }
          const w = wide * (0.8 + 0.4 * r()),
            e = deep * (0.8 + 0.4 * r());
          if (d > far || (plan.loose && r() > 0.45) || !this.#box(x, z, yaw, w + 0.8, e + 0.8)) continue;
          this.#box(x, z, yaw, w, e, GAP + this.gaps.length);
          this.gaps.push({
            kind: kinds[floor(r() * kinds.length)],
            x,
            z,
            yaw,
            wide: w,
            deep: e,
            on: 'back',
            by: [],
          });
        }
  }
  // What stands round a gap: houses by their number, great buildings by their kind.
  #round(x, z, wide, deep) {
    const s = new Set(),
      R = hypot(wide, deep) / 2 + 1.2;
    for (let a = 0; a < 6.28; a += 0.4) {
      const v = this.what[at(x + cos(a) * R, z + sin(a) * R)];
      if (v >= HOUSE && v < GAP) s.add(v - HOUSE);
      else if (v >= PLACE && v < HOUSE) s.add(this.plan.places[v - PLACE].kind);
      else if (v === WATER) s.add('water');
    }
    return [...s];
  }
  #kind(x, z, wide, deep, way, by) {
    const { plan, r } = this,
      M = plan.place('market'),
      market = M && hypot(M.x - x, M.z - z) < 55,
      busy = way.kind === 'road' || way.kind === 'street',
      l = []; // [kind, how much it belongs here, how far from the next one like it]
    const may = (kind, k, far = 25) => (this.yards || !YARD.includes(kind)) && l.push([kind, k, far]);
    if (by.includes('water') || (plan.river && beside(plan.river.pts, x, z)[0] < plan.river.wide / 2 + 6))
      may(plan.dry ? 'trough' : 'landing', 5, 30);
    if (by.includes('church')) may('shrine', 6, 20);
    if (by.includes('smithy')) may('charcoal', 6);
    if (by.includes('tavern')) may('barrels', 5);
    if (plan.steep(x, z) > 0.16 && wide < 3) may('stair', 4, 14);
    if (wide < 1.7) {
      may('woodpile', 1.6, 16);
      may('stair', 1.5, 16);
      may('shrine', 0.6, 90);
      may('bench', busy ? 1.5 : 0.7, 20);
    } else if (wide < 3.6) {
      may('stall', (market ? 5 : busy ? 2 : 0.2) * (deep > 1.2), market ? 5 : 20);
      may('shed', 1.7, 12);
      may('hens', busy ? 0.4 : 1.6, 24);
      may('booth', busy ? 2.2 : 0.7, 22);
      may('pub', deep > 2 ? 1.5 : 0, 85);
      may('stair', 0.8, 25);
      may('shrine', 0.5, 100);
    } else {
      may('yard', 2.2, 12);
      may('garden', busy ? 0.8 : 2.4, 12);
      may('stall', market ? 4 : busy ? 1 : 0, market ? 6 : 25);
      may('tree', 1, 45);
      may('well', 1, 95);
      may('shed', 1.2, 14);
      may('pub', deep > 2 ? 0.8 : 0, 85);
    }
    let b = l[0][0],
      t = -1;
    for (const [kind, k, far] of l) {
      if (this.gaps.some(g => g.kind === kind && hypot(g.x - x, g.z - z) < far)) continue;
      const v = k * (0.3 + r());
      if (v > t) ((t = v), (b = kind));
    }
    return t < 0 ? (wide < 1.7 ? 'woodpile' : wide < 3.6 || !this.yards ? 'shed' : 'garden') : b;
  }
  // Small fronts with a much larger room behind them, or beneath the houses next to them, and the narrow way between the two, best first.
  // { front: the gap, room: { x, z, yaw, wide, deep, how: 'behind' or 'beneath', under: the houses above it }, hall: points }
  hidden({ wide = 9, deep = 7, kinds = ['pub', 'booth', 'shed'], far = 14 } = {}) {
    const o = [];
    for (const front of this.gaps) {
      if (!kinds.includes(front.kind)) continue;
      const bx = -sin(front.yaw),
        bz = -cos(front.yaw);
      let best = null;
      for (let d = front.deep / 2 + 2 + deep / 2; d < front.deep / 2 + far; d += 1)
        for (let side = -7; side <= 7; side += 1.75) {
          const x = front.x + bx * d + bz * side,
            z = front.z + bz * d - bx * side,
            free = this.#box(x, z, front.yaw, wide, deep);
          // a cellar may lie under houses and yards, not under water, and not under a street
          const under = free ? [] : this.#over(x, z, front.yaw, wide, deep);
          if (!under) continue;
          const v = (free ? 6 : 0) + under.length - Math.abs(side) / 5 - d / 9;
          if (!best || v > best.v)
            best = {
              v,
              front,
              room: { x, z, yaw: front.yaw, wide, deep, how: free ? 'behind' : 'beneath', under },
              hall: [
                [front.x, front.z],
                [front.x + bx * (front.deep / 2 + 1), front.z + bz * (front.deep / 2 + 1)],
                [x - bx * (deep / 2), z - bz * (deep / 2)],
              ],
            };
        }
      if (best) o.push(best);
    }
    return o.sort((a, b) => b.v - a.v);
  }
  #over(x, z, yaw, wide, deep) {
    const s = new Set(),
      c = cos(yaw),
      q = sin(yaw);
    for (let u = -wide / 2; u <= wide / 2; u += 0.5)
      for (let w = -deep / 2; w <= deep / 2; w += 0.5) {
        const v = this.what[at(x + u * c + w * q, z - u * q + w * c)];
        if (v === WATER || v === WAY || (v >= PLACE && v < HOUSE)) return null;
        if (v >= HOUSE && v < GAP) s.add(v - HOUSE);
      }
    return [...s];
  }
}
