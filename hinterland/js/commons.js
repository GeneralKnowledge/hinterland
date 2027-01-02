// What a place has in common: the oven, the dovecote, the stocks, a pen for strays, hay and a scarecrow in the village; signposts where roads
// part, which can be read; the notice board in the cities; and the bells that end the day. outskirts.js draws it with the yards.
// The things themselves are in base/oldways.js. Others may ask where any of it stands: near(kind, x, z, r).
import { wallOf } from 'base/homes.js';
import { Mason } from 'base/blocks.js';
import { put } from 'base/goods.js';
import { oven, dovecote, haystack, scarecrow, stocks, signpost } from 'base/oldways.js';
import { rough } from 'base/handmade.js';
import { grow, build } from 'base/fold.js';
import { villageWell } from 'base/wells.js';
import { sheaves, stacks } from 'base/fieldwork.js';
import { hash } from 'base/random.js';
import { ASHLAR, shares } from './lands.js';
import { sample, water } from './map.js';
import { told } from './told.js';

const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  cap = s => s[0].toUpperCase() + s.slice(1),
  WAYS = ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'],
  toward = (x, z) => WAYS[((Math.round(Math.atan2(-x, -z) / (Math.PI / 4)) % 8) + 8) % 8],
  paces = m =>
    m < 950
      ? `${Math.round(m / 50) * 50} paces`
      : `${(m / 1000).toFixed(1).replace('.0', '')} thousand paces`;
export const DUSK = 0.735; // when the bells ring, as a share of the day: taverns empty, gates are watched

export class Commons {
  constructor(g, edge) {
    Object.assign(this, { g, edge, there: new Map(), up: new Set(), last: null, tolls: 0, wait: 0 });
  }
  // What somebody has built for everybody within r of a place: [{ kind, id, x, y, z, yaw, r }]. 'hives' is only room for some.
  near(kind, x, z, r) {
    const l = [];
    for (const v of this.there.values())
      for (const o of v) if (o.kind === kind && Math.hypot(o.x - x, o.z - z) < r) l.push(o);
    return l;
  }
  // The things of one village into b, which is drawn in the village's own frame. n: how many houses have somebody in them; y: the ground;
  // K: this village's own luck; road(x, z): how far the nearest road is; day: for what the season leaves there. Gives back the room they take: [{ x, z, r }].
  village(b, h, n, y, K, road, day) {
    const luck = (q, p) => hash(K, q, 1631) < p,
      took = [],
      all = [],
      sand = shares(h.x, h.z)[ASHLAR] > 0.5,
      strict = h.sort === 'hold' || h.sort === 'zealot',
      wall = sand && wallOf(h);
    const free = (x, z, r) =>
      !h.plots.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r) &&
      !h.fields.some(f => Math.hypot(f.x - x, f.z - z) < Math.max(f.w, f.d) + r) &&
      !(h.spots ?? []).some(p => Math.hypot(p.x - x, p.z - z) < p.r + r) &&
      !took.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r + 0.6) &&
      road(x, z) > r + 2.4 &&
      Math.hypot(h.pole.x - x, h.pole.z - z) > r + 1.5 &&
      !(h.well && Math.hypot(h.well.x - x, h.well.z - z) < r + 2.5);
    // from: how far from the middle to begin looking. Its front is turned to the middle.
    const place = (kind, r, from, make) => {
      for (let i = 0; i < 70; i++) {
        const a = i * 2.4 + 6 * hash(K, kind.length * 7 + all.length, 1632),
          d = from + i * 0.32,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d,
          v = y(x, z);
        if (wall && Math.abs(d - wall(Math.atan2(z, x))) < r + 1.4) continue; // a wall may stand there, now or later
        if (d > 41 || !free(x, z, r) || water(h.x + x, h.z + z) > sample(h.x + x, h.z + z) - 0.3) continue;
        if (
          [0, 1, 2, 3].some(
            q => Math.abs(y(x + r * Math.cos(q * 1.571), z + r * Math.sin(q * 1.571)) - v) > 0.16 * r + 0.2,
          )
        )
          continue;
        const yaw = Math.atan2(x, z) + 0.5 * (hash(K, i, 1633) - 0.5);
        took.push({ x, z, r });
        all.push({ kind, id: `${kind} ${h.id} ${all.length}`, x: h.x + x, z: h.z + z, y: h.y + v, yaw, r });
        return (
          make && rough(put(b, x, v, z, yaw), hash(K, all.length, 1638), q => make(q, K + all.length), 0.035)
        );
      }
    };
    if (n >= 3) place('oven', 2.6, 11, oven);
    if (n >= 3 && luck(1, strict ? 0.9 : 0.45)) place('stocks', 1.6, 8, stocks);
    if (luck(2, strict ? 0.7 : 0.35)) place('dovecote', 2.7, 24, dovecote);
    if (luck(3, 0.6)) this.#pen(b, h, y, K, { free, took, all, road, sand });
    if (!sand) {
      const hay = 1 + Math.round(2 * hash(K, 4, 1631)),
        left = Math.ceil((hay * stacks(day)) / 3); // as many as there are at this time of year
      for (let i = 0; i < hay; i++) place('hay', 2.7, 22, (q, k) => i < left && haystack(q, k));
      if (luck(5, 0.5)) place('hives', 1.4, 20);
    }
    for (const [i, f] of h.fields.entries()) {
      if (n && f.used) sheaves(b, h, f, day, y);
      if (hash(K, i, 1634) > 0.55) continue;
      const x = f.x + (hash(K, i, 1635) - 0.5) * f.w * 0.7,
        z = f.z + (hash(K, i, 1636) - 0.5) * f.d * 0.7,
        yaw = Math.atan2(x, z) + hash(K, i, 1637);
      rough(put(b, x, y(x, z), z, yaw), hash(K, i, 1639), q => scarecrow(q, K + i), 0.03);
      all.push({
        kind: 'scarecrow',
        id: `scarecrow ${h.id} ${i}`,
        x: h.x + x,
        z: h.z + z,
        y: h.y + y(x, z),
        yaw,
        r: 0.5,
      });
    }
    if (h.well && h.sort !== 'old') {
      const { x, z } = h.well;
      if (!sand) villageWell(b, h, y); // in the desert the town draws its own
      all.push({
        kind: 'well',
        id: `well ${h.id}`,
        x: h.x + x,
        z: h.z + z,
        y: h.y + y(x, z),
        yaw: 0,
        r: 2.1,
      });
    }
    this.there.set(h.id, all);
    return took;
  }

  // The pen for strays: where there is room for one, preferably with its back to a house or a field, as large and as crooked as the place lets it be.
  #pen(b, h, y, K, { free, took, all, road, sand }) {
    const inField = (x, z, by) =>
        h.fields.some(f => {
          const { c = 1, s = 0 } = f,
            u = x - f.x,
            v = z - f.z;
          return Math.abs(u * c - v * s) < f.w + by && Math.abs(u * s + v * c) < f.d + by;
        }),
      // a wall may come closer to things than other things may
      open = (x, z) =>
        !h.plots.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 0.4) &&
        !inField(x, z, 0.5) &&
        !(h.spots ?? []).some(p => Math.hypot(p.x - x, p.z - z) < p.r + 0.4) &&
        !took.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 0.6) &&
        road(x, z) > 2.6 &&
        water(h.x + x, h.z + z) < sample(h.x + x, h.z + z) - 0.3;
    let best = null;
    for (let i = 0; i < 90; i++) {
      const a = i * 2.4 + 6 * hash(K, 3, 1632),
        d = 15 + i * 0.3,
        x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      if (!free(x, z, 2.3)) continue;
      // near something: whoever builds a wall is glad of one they need not build
      const near = Math.min(...h.plots.map(p => Math.hypot(p.x - x, p.z - z) - p.r), ...h.fields.map(f => Math.hypot(f.x - x, f.z - z) - Math.max(f.w, f.d))), // prettier-ignore
        v = Math.abs(near - 3.4) + 0.05 * d + 2 * hash(K, i, 1640);
      if (!best || v < best.v) best = { v, x, z };
    }
    if (!best) return;
    const { x, z } = best,
      v = y(x, z),
      f = grow(K, {
        free: (u, w) => open(x + u, z + w),
        y: (u, w) => y(x + u, z + w) - v,
        to: [-x, -z],
        stony: sand ? 1 : hash(K, 6, 1631),
      });
    if (!f) return;
    build(put(b, x, v, z), f, (u, w) => y(x + u, z + w) - v, { bald: sand });
    took.push({ x, z, r: f.r });
    const X = x + f.room.x,
      Z = z + f.room.z;
    all.push({ kind: 'pound', id: `pound ${h.id} ${all.length}`, x: h.x + X, z: h.z + Z, y: h.y + y(X, Z), yaw: 0, r: f.r, room: f.room.r - 0.4 }); // prettier-ignore
  }

  // ------------------------------------------------------------------ where roads part
  // Worked out once from the net of roads: { x, z, y, arms: [{ dir, says }] }.
  #posts() {
    const { nodes, roads } = this.g.roads.set,
      known = new Map(nodes.map(n => [n.id, n])),
      at = new Map(),
      long = r => (r.long ??= r.way.reduce((v, q, i) => v + (i ? D(q, r.way[i - 1]) : 0), 0));
    for (const r of roads)
      for (const [id, to, way] of [
        [r.a, r.b, r.way],
        [r.b, r.a, [...r.way].reverse()],
      ]) {
        if (!at.has(id)) at.set(id, []);
        at.get(id).push({ to, way, long: long(r) });
      }
    // the nearest place one comes to along an arm, and the nearest city, without going back through the crossing
    const ahead = (from, arm) => {
      const far = new Map([[arm.to, arm.long]]),
        todo = new Set([arm.to]),
        got = [];
      while (todo.size) {
        const id = [...todo].reduce((a, b) => (far.get(b) < far.get(a) ? b : a));
        todo.delete(id);
        const n = known.get(id);
        if (n && n.kind !== 'farm' && (!got.length || n.kind === 'city')) got.push([n.name, far.get(id)]);
        if (n?.kind === 'city') break;
        for (const e of at.get(id) ?? []) {
          const d = far.get(id) + e.long;
          if (e.to !== from && d < (far.get(e.to) ?? 1e9)) {
            far.set(e.to, d);
            todo.add(e.to);
          }
        }
      }
      return got;
    };
    const l = [];
    for (const [id, arms] of at) {
      if (known.has(id) || id.endsWith('+') || arms.length < 3) continue;
      const [cx, cz] = arms[0].way[0],
        some = arms
          .map(e => {
            const q = e.way.find(p => D(p, [cx, cz]) > 14) ?? e.way.at(-1),
              dir = [q[0] - cx, q[1] - cz];
            return { dir, a: Math.atan2(dir[1], dir[0]), names: ahead(id, e) };
          })
          .filter(e => e.names.length)
          .sort((a, b) => a.a - b.a);
      if (some.length < 2) continue;
      // in the widest gap between two roads
      let best = 0,
        turn = 0;
      some.forEach((e, i) => {
        const w = (((some[(i + 1) % some.length].a - e.a) % 6.283) + 6.283) % 6.283 || 6.283;
        if (w > best) [best, turn] = [w, e.a + w / 2];
      });
      for (let d = 4.6; d < 12; d += 0.8) {
        const x = cx + Math.cos(turn) * d,
          z = cz + Math.sin(turn) * d;
        if (this.edge.road(x, z) < 3.4 || water(x, z) > sample(x, z) - 0.2) continue;
        l.push({
          kind: 'signpost',
          id: 'post ' + id,
          x,
          z,
          y: sample(x, z),
          yaw: 0,
          r: 0.6,
          arms: some.map(e => e.dir),
          says: some
            .map(e => `${cap(toward(...e.dir))}: ${e.names.map(([n, m]) => `${n}, ${paces(m)}`).join('; ')}.`)
            .join(' '),
        });
        break;
      }
    }
    return l;
  }
  tend(far) {
    const { eye, homes } = this.edge,
      posts = (this.posts ??= this.#posts());
    this.there.set('posts', posts);
    for (const [i, o] of posts.entries()) {
      const d = Math.hypot(o.x - eye.x, o.z - eye.z),
        on = this.up.has(o.id);
      if (!on && d < far) {
        const b = new Mason(0.4);
        rough(b, hash(i, 1, 1639), q => signpost(q, i, o.arms), 0.03);
        homes.thing(o.id, o, b, { reach: 2 });
        this.up.add(o.id);
      } else if (on && d > far + 40) {
        homes.drop(o.id);
        this.up.delete(o.id);
      }
    }
  }

  // ------------------------------------------------------------------ reading
  hands(st) {
    const l = this.near('signpost', st.x, st.z, 2.6).map(o => ({
      d: Math.hypot(o.x - st.x, o.z - st.z),
      label: 'Read the signpost',
      act: () => this.g.hint(o.says, 9),
    }));
    for (const c of this.g.cities)
      for (const o of c.boards ?? []) {
        const d = Math.hypot(o.x - st.x, o.z - st.z);
        if (d < 2.6)
          l.push({ d, label: 'Read the notice board', act: () => (this.g.bounties?.any(c) ? this.g.bounties.board(c, this.notices()) : this.g.hint(this.notices(), 11)) }); // prettier-ignore
      }
    return l;
  }
  // What has really happened lately, as far as somebody would nail it to a board. What the traveller did is not for them to know.
  notices() {
    const l = this.news();
    return l.length
      ? l.join(' ')
      : 'A lost dog, a room to let, and a notice about notices. Nothing has happened lately.';
  }
  // The same one by one, for whoever cries it (urchins.js).
  news() {
    const { g } = this,
      day = g.date(),
      name = id => (id === 'you' ? 'somebody on foot' : g.roads.name1(id)),
      seen = new Set(),
      l = [];
    for (const e of g.roads.trade.tales.around(
      g.st.x,
      g.st.z,
      { kind: ['robbed', 'gathered', 'broken', 'fight', 'murdered', 'settled land'], since: day - 40 },
      12,
    )) {
      const t = told(e, name);
      if (!t || seen.has(t)) continue;
      seen.add(t);
      const ago = Math.floor(day - e.day);
      l.push(`${t} (${ago < 1 ? 'today' : ago < 2 ? 'yesterday' : `${ago} days ago`})`);
      if (l.length === 3) break;
    }
    return l;
  }

  // ------------------------------------------------------------------ the end of the day
  // Eight slow strokes from every city and every house of brothers that is near enough to be heard.
  update(dt, day) {
    const part = day - Math.floor(day),
      was = this.last;
    this.last = part;
    if (was !== null && was < DUSK && part >= DUSK && part - was < 0.02) this.tolls = 8;
    if (!this.tolls || (this.wait -= dt) > 0) return;
    this.wait = 2.6;
    this.tolls--;
    const { eye, g } = { eye: this.edge.eye, g: this.g };
    if (g.inside?.()) return;
    const bells = [
      ...g.cities.map(c => ({ x: c.at.x, z: c.at.z, big: 1 })),
      ...this.edge.villages().filter(h => h.sort === 'brothers' && h.world.s.places[h.id].folk),
    ];
    for (const o of bells) {
      const dx = o.x - eye.x,
        dz = o.z - eye.z,
        d = Math.hypot(dx, dz),
        reach = o.big ? 230 : 70;
      if (d > reach * 5) continue;
      const side = d < 1 ? 0 : (dx * Math.cos(eye.yaw) - dz * Math.sin(eye.yaw)) / d;
      g.sound.bell(0.8 / (1 + (d / reach) ** 1.8), 0.7 * side, o.big ? 196 : 330);
    }
  }
}
