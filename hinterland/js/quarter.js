// The houses of a city, all that people built for themselves (fabric.js), as part of that city: to be seen and bumped into, their doors, their days, and
// what is kept of them; and what fills the gaps between them (gaps.js). It is drawn square by square, so that one new house does not mean building the
// whole city again.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { rough } from 'base/handmade.js';
import { OVER_DOOR } from './desks.js';
import { sign, TRADES } from 'base/oldways.js';
import { hash } from 'base/random.js';
import { Soil, soilMesh } from 'base/soil.js';
import { ageAt } from 'base/ages.js';
import { Skyline, veil, wall, runs } from 'base/skyline.js';
import { Fabric, AGE, inside } from './fabric.js';
import { spare } from 'base/spare.js';
import { Clutter } from './clutter.js';
import { raise, ground, aloft, stair, tall, storey } from './raise.js';
import { fill } from './gaps.js';
import { Parts } from './parts.js';

const { max, min, floor, hypot, cos, sin } = Math,
  C = 24,
  SIGNS = { street: 0.3, lane: 0.16, alley: 0.05 }, // how many of the houses beside each kind of way hang something out
  SHY = 1.1, // metres by which a house is taken to be smaller than it is, when it hides another: it leans, and one goes on a STEP before that is asked again
  STEP = 0.6,
  FAR = { hid: true },
  CLOSE = 32, // metres from the eye within which the smallest parts of a house or a stall are drawn
  SQUARE = 72, // metres of one of the squares it is drawn in
  SAID = {
    fire: 'There was a fire below the wall. You could smell it up here. It began at a hearth, they say. It always begins at a hearth.',
    rule: 'No more straw on the roofs. That is what they have decided. They do not say who pays for boards.',
    built: 'Somebody is building again, down by the spring. In the gap. You would not think there was a gap.',
    'built back': 'They have put a house in the yard now. Behind the house. With people in it.',
    close:
      'Four doors where there was one yard. You go in sideways, and up some steps, and there they all are, looking at each other.',
    'worn out': 'They are taking an old house down. My grandmother was born in it. She said it leaned then.',
    'a floor more':
      'If they cannot go out they go up. One day we will hand each other bread across the street.',
    cleared:
      'The ruler wanted a better view. So there are carts, and a few families with their beds in the street, and there will be a great house.',
    'stones carried off': 'That ruin gets smaller every night, and the walls round here get better.',
  };

export class Quarter {
  constructor(city, site) {
    this.city = city;
    this.site = site;
    this.fabric = null;
    this.kept = null; // what was saved of it, as long as nobody has come near
    this.cells = new Map();
    this.wins = new Map(); // by the number of a house: all its upper windows that look out on something, as below
    this.high = new Map(); // by the number of a door: an upper window over it, once the house is drawn
    this.grid = new Map();
    this.list = []; // the doors
    this.owner = null; // (id of a house) => { name, rich, heads, trade, left }, from whoever keeps the families; a door's `i` is that id and 1000
    this.fine = [];
    this.sky = new Skyline();
    this.clutter = new Clutter(city);
  }
  // A world begins, or goes on from what was kept of it. The past is only worked out once somebody comes near, or at once if they are there.
  begin(seed, day, kept, now) {
    this.start = { seed, day };
    this.growing = null;
    this.drawing = null;
    this.fabric = null;
    this.kept = kept ?? null;
    this.list = [];
    if (now) for (const _ of this.#grow());
  }
  // So much out of the ruler's chest (base/court.js) to those who build, who live here and spend it here. False if there is not enough.
  #pays(n) {
    const { trade, side, name } = this.city,
      c = trade?.courts[side]?.c;
    if (!c || c.chest < n) return false;
    c.chest -= n;
    trade.purses.put(name, n);
    return true;
  }
  *#grow() {
    const { seed, day } = this.start;
    let f = null;
    if (this.kept)
      try {
        f = Fabric.load(this.kept, this.site);
      } catch (e) {
        console.warn('a city could not be read and is grown again', e);
      }
    if (!f) {
      f = new Fabric(seed, this.site);
      yield;
      for (let y = f.year + 10; y <= AGE; y += 10) {
        yield* f.growing(y);
        yield;
      }
      yield* f.growing(AGE);
    }
    f.advance(day);
    f.changed.clear();
    this.#mixed();
    f.pay = n => this.#pays(n); // from today on whatever the ruler has built costs them something; what stands was paid for by others
    this.fabric = f;
    this.kept = null;
    this.records = new Map(f.s.houses.map(h => [h.id, h]));
    this.list = this.#doors();
    // which square each thing of the plan lies in never changes
    this.gaps = new Map();
    this.site.fill.gaps.forEach((g, i) => {
      const k = this.#cell(g.x, g.z);
      if (!this.gaps.has(k)) this.gaps.set(k, []);
      this.gaps.get(k).push([g, i]);
    });
    this.#soil();
  }
  // Who lives where by where they are from (parts.js). True if that has changed.
  #mixed() {
    const { trade, name } = this.city,
      came = trade?.s.nodes[name]?.came ?? [];
    if (this.kin && this.kin.n === came.length) return false;
    const towns = trade?.set.nodes.filter(n => n.kind === 'town' && !n.lone) ?? [];
    this.kin = new Parts(this.site, this.start.seed, { nodes: towns, land: id => trade.again.land(id), came: came.map(o => ({ ...o, name: trade.node[o.from]?.name ?? '' })) }); // prettier-ignore
    this.kin.n = came.length;
    return true;
  }
  // The part somebody lives in whose door has the number i, or null.
  part(i) {
    const h = this.records?.get(i - 1000);
    return (h && this.kin?.of(h)) ?? null;
  }
  // Every square with something in it has to be drawn.
  #soil() {
    const k = new Set([...this.cells.keys(), ...this.gaps.keys(), ...this.fabric.s.plots.map(p => this.#cell(...p.mid))]); // prettier-ignore
    for (const i of k) {
      if (!this.cells.has(i)) this.cells.set(i, { meshes: [], things: [] });
      this.cells.get(i).dirty = true;
    }
  }
  #cell(x, z) {
    return (floor(x / SQUARE) + 32) * 64 + floor(z / SQUARE) + 32;
  }
  // How high the threshold of a house lies above the level of the city: as high as the way before it.
  level(h) {
    if (h.kind === 'court') return this.site.y(...(this.fabric.plot(h)?.mid ?? h.mid));
    return this.site.y(h.mid[0] + h.fx * this.#half(h), h.mid[1] + h.fz * this.#half(h));
  }
  #half(h) {
    return max(...h.out.map(p => (p[0] - h.mid[0]) * h.fx + (p[1] - h.mid[1]) * h.fz)) + 0.6;
  }
  // Whether it stands on even ground, so that one gets in and the floor is not under the hill (indoors.js).
  even(i) {
    const h = this.fabric.s.houses.find(h => h.id === i - 1000);
    return !!h && h.kind === 'house' && h.out.every(([x, z]) => this.site.y(h.mid[0] + 0.85 * (x - h.mid[0]), h.mid[1] + 0.85 * (z - h.mid[1])) - this.level(h) < 0.4); // prettier-ignore
  }
  house(i) {
    return this.records?.get(i - 1000);
  }
  // Doors as the city wants them. Whoever lives on top of a house comes out up there: h is how high that is over the ground below, and the way on goes
  // down the stair.
  #doors() {
    const f = this.fabric,
      { site } = this,
      is = new Map(f.s.houses.map(h => [h.id, h])), // as they stand, whatever is still to be seen of them
      l = [];
    for (const d of f.doors()) {
      if (!d.up) {
        const a = d.via?.[0] ?? [d.x, d.z],
          k = site.net.knots[site.net.near(...a)],
          h = is.get(d.i - 1000),
          first = k && f.about(h, [k.x, k.z]);
        if (first) d.via = [first, ...(d.via ?? [])];
      }
      if (d.flight) {
        // over somebody's shop, and up along its front
        const t = d.flight,
          h = is.get(d.i - 1000),
          foot = site.y(t.x, t.z),
          top = this.level(h) + storey(h),
          up = (x, z, y) => [x, z, max(0, y - site.floor(x, z))],
          before = [t.x - sin(t.yaw) * 0.3 + h.fx * 0.75, t.z - cos(t.yaw) * 0.3 + h.fz * 0.75],
          steps = Array.from({ length: 5 }, (_, i) => {
            const u = i / 4;
            return up(t.x + (t.head[0] - t.x) * u, t.z + (t.head[1] - t.z) * u, foot + (top - foot) * u);
          });
        l.push({ ...d, x: t.head[0], z: t.head[1], h: steps.at(-1)[2], by: undefined, via: [...(d.via ?? []), before, ...steps], aloft: true }); // prettier-ignore
        continue;
      }
      if (!d.up) {
        l.push(d);
        continue;
      }
      const h = is.get(d.i - 1e6 - 1000),
        top = aloft(h, d.up),
        // the landing may be the neighbour's, which lies as high as that house
        y = this.level(h) + top.y,
        there = this.level(d.up.of) + tall(d.up.of) + 0.06,
        over = (x, z, y) => max(0, y - site.floor(x, z)),
        [x, z] = top.at,
        m = [d.up.head[0] - sin(d.up.yaw) * 0.45, d.up.head[1] - cos(d.up.yaw) * 0.45],
        n = 5,
        steps = Array.from({ length: n }, (_, i) => {
          const u = i / (n - 1),
            p = [d.up.x + (m[0] - d.up.x) * u, d.up.z + (m[1] - d.up.z) * u],
            foot = site.y(d.up.x, d.up.z);
          return [...p, over(...p, foot + (there - foot) * u)];
        });
      l.push({ ...d, x, z, h: over(x, z, y), by: undefined, via: steps, aloft: true });
    }
    return l;
  }
  // The past, a little at a time. True when it is there.
  grows() {
    if (!this.start) return false;
    if (!this.grown) (this.growing ??= this.#grow()).next();
    return this.grown;
  }
  // A day has gone by, whether anybody is near or not (living.js).
  goes(day) {
    const f = this.fabric;
    if (f && floor(day) > (f.s.day ?? -1e9)) f.advance(day, this.owner);
    if (f && this.#mixed()) this.#soil();
    // somebody was paid to hold a torch to a house (crews.js): one of the better ones, and now and then the one beside it
    const set = this.city.thousand?.crews.s.fires;
    while (f && set?.length) this.#torched(set.shift());
    this.shows();
  }
  #torched({ day, by }) {
    const f = this.fabric,
      l = f.s.houses.filter(h => h.state === 'stands' && h.kind !== 'shed' && h.mid),
      worth = h => (h.mat === 'stone' ? 1 : 0) + (h.floors ?? 1) * 0.4 - hypot(...h.mid) / 300 + 0.8 * hash(h.id, day, 2398), // prettier-ignore
      h = l.sort((a, b) => worth(b) - worth(a))[0];
    if (h) f.burn(h, by, 3);
  }
  get grown() {
    return !!this.fabric;
  }
  get ready() {
    return this.grown && !this.drawing && ![...this.cells.values()].some(c => c.dirty);
  }
  // A little of one square, if any has to be built or built again: the nearest to whoever is there first. True while there is more to do.
  tend() {
    if (!this.start) return false;
    if (!this.grown) {
      this.grows();
      return true;
    }
    if (this.drawing) {
      // house by house, and never so many at once that a picture has to wait for it
      if (spare.work('houses', 5, () => this.drawing.next().done)) this.drawing = null;
      return true;
    }
    const { eye, at: CITY } = this.city;
    let key = null,
      least = 1e9;
    for (const [k, c] of this.cells) {
      if (!c.dirty) continue;
      const d = hypot((floor(k / 64) - 31.5) * SQUARE + CITY.x - eye.x, ((k % 64) - 31.5) * SQUARE + CITY.z - eye.z); // prettier-ignore
      if (d < least) ((least = d), (key = k));
    }
    if (key === null) return false;
    this.drawing = this.#draw(key, this.cells.get(key));
    return true;
  }
  // What stood there before is to be seen until the new is ready.
  *#draw(key, cell) {
    const { city, site, fabric: f } = this,
      { at: CITY, stage, homes, kind } = city,
      dry = !!kind.sand,
      mine = p => this.#cell(p[0], p[1]) === key,
      near = new Mason(0.5),
      fine = new Mason(0.3),
      close = new Mason(0.3),
      soil = new Soil((key % 7) / 7 + 0.1, { sand: kind.sand });
    const things = [],
      parts = []; // [where it begins in near, where in fine, the thing it is, where in close], one house or gap after the other
    // what is drawn from here on is one thing, that can be hidden as a whole. Afterwards seal() says how large it has become.
    const begins = () => parts.push([near.p.length / 3, fine.p.length / 3, null, close.p.length / 3]);
    const seal = () => {
      const part = parts.at(-1),
        lo = [1e9, 1e9],
        hi = [-1e9, -1e9, -1e9];
      for (const [m, from] of [
        [near, part[0]],
        [fine, part[1]],
      ])
        for (let i = from * 3; i < m.p.length; i += 3) {
          lo[0] = min(lo[0], m.p[i]);
          lo[1] = min(lo[1], m.p[i + 2]);
          hi[0] = max(hi[0], m.p[i]);
          hi[1] = max(hi[1], m.p[i + 2]);
          hi[2] = max(hi[2], m.p[i + 1]);
        }
      if (hi[0] < lo[0]) return null;
      return (part[2] = { x: CITY.x + (lo[0] + hi[0]) / 2, z: CITY.z + (lo[1] + hi[1]) / 2, r: hypot(hi[0] - lo[0], hi[1] - lo[1]) / 2, top: CITY.y + hi[2], wall: null, hid: false }); // prettier-ignore
    };
    cell.dirty = false;
    // b, built round a place of its own, into what is drawn in one go
    const add = (b, g, x, y, z, yaw = 0) => {
      const c = cos(yaw),
        s = sin(yaw);
      for (let i = 0; i < b.p.length; i += 3) {
        const u = b.p[i],
          w = b.p[i + 2],
          n = b.n[i],
          m = b.n[i + 2];
        g.p.push(x + u * c + w * s, y + b.p[i + 1], z - u * s + w * c);
        g.n.push(n * c + m * s, b.n[i + 1], -n * s + m * c);
      }
      for (const v of b.f) g.f.push(v);
      for (const v of b.m) g.m.push(v);
    };
    const thing = (b, x, y, z, yaw = 0) => {
      if (!b.solids.length) return;
      let R = 0;
      for (const h of b.solids)
        for (const a of [h.lo[0], h.hi[0]]) for (const c of [h.lo[2], h.hi[2]]) R = max(R, hypot(a, c));
      things.push({ d: { x: CITY.x + x, z: CITY.z + z, y: CITY.y + y, yaw }, solids: b.solids, rooms: [], R, reach: R }); // prettier-ignore
    };
    // round the middle of the square, so that what is hidden together lies together
    const mid = [(floor(key / 64) - 31.5) * SQUARE, ((key % 64) - 31.5) * SQUARE],
      round = p => Math.atan2(p[1] - mid[1], p[0] - mid[0]);
    for (const h of f.s.houses.filter(h => mine(h.mid)).sort((a, b) => round(a.mid) - round(b.mid))) {
      yield;
      begins();
      const b = new Mason(h.look),
        s = new Mason(h.look),
        c = (s.close = new Mason(h.look)),
        y = this.level(h),
        low = min(...h.out.map(p => site.y(...p))),
        // a neighbour further down the hill hides less of its walls, one further up more
        air = f.near(h).map(e => {
          const o = e.other > 0 && this.records.get(e.other);
          return o ? { ...e, high: e.high && e.high + this.level(o) - y } : e;
        }),
        t = f.top(h);
      this.high.delete(1000 + h.id);
      this.wins.set(h.id, []);
      const solid = raise(
        b,
        s,
        {
          ...h,
          dyes: kind.dyes,
          family: h.faced && ageAt(f.folk, h.faced),
          by: this.kin.of(h)?.build,
          stage: f.stage(h),
          down: max(0, y - low),
        },
        air,
        (u, v, w, size, out) => {
          const o = {
            x: CITY.x + h.mid[0] + u,
            y: CITY.y + y + v,
            z: CITY.z + h.mid[1] + w,
            yaw: out ? Math.atan2(-out[0], -out[1]) : Math.atan2(-h.fx, -h.fz),
            size: { ...size, whose: h.look, means: h.means },
          };
          if (out) this.wins.get(h.id).push(o);
          else this.high.set(1000 + h.id, o);
        },
      );
      if (h.kind === 'loft' && h.state === 'stands' && f.stage(h) === 2) {
        const t = f.flight(h);
        stair(b, s, h, t, site.y(t.x, t.z) - y, storey(h));
      }
      if (t && f.stage(h) === 2) {
        const top = aloft(h, t),
          b2 = new Mason(h.look),
          s2 = new Mason(h.look),
          c2 = (s2.close = new Mason(h.look)),
          [x, z] = top.house.mid;
        raise(b2, s2, top.house, top.house.out.map(() => ({ free: 9, other: null, high: 0 }))); // prettier-ignore
        add(b2, near, x, y + top.y, z);
        add(s2, fine, x, y + top.y, z);
        add(c2, close, x, y + top.y, z);
        thing(b2, x, y + top.y, z);
        if (t.how === 'stair') stair(b, s, h, t, site.y(t.x, t.z) - y);
      }
      add(b, near, h.mid[0], y, h.mid[1]);
      add(s, fine, h.mid[0], y, h.mid[1]);
      add(c, close, h.mid[0], y, h.mid[1]);
      thing(b, h.mid[0], y, h.mid[1]);
      if (h.state === 'stands') {
        this.#foot(soil, h.out);
        // a sign over the door: many where many go by, and none where a carter would take it with him
        const [k, r] = [1, 2].map(i => hash(h.id, i, 2310)),
          own = OVER_DOOR[city.doors?.length && city.lodging.offices.get(1000 + h.id)],
          d = h.kind === 'house' && (own || r < (SIGNS[h.way] ?? 0)) && f.door(h);
        if (d && !(city.along?.near(d.x, d.z)[0] < 9)) {
          const b = new Mason(h.look),
            yaw = Math.atan2(h.fx, h.fz),
            back = 0.8 - 1.5 * (h.jetty ?? 0), // and never inside a floor that juts out
            side = Math.sign((d.by[0] - d.x) * h.fz - (d.by[1] - d.z) * h.fx) || 1;
          sign(b, own ?? TRADES[floor(k * TRADES.length)], 2.7, h.id);
          add(b, fine, d.x - h.fx * back + h.fz * side * 0.9, y, d.z - h.fz * back - h.fx * side * 0.9, yaw + Math.PI); // prettier-ignore
        }
      }
      const part = seal();
      if (part && solid && h.state === 'stands') part.wall = wall(solid.out.map(([u, v]) => [CITY.x + h.mid[0] + u, CITY.z + h.mid[1] + v]), CITY.y + y + solid.high, SHY); // prettier-ignore
    }
    for (const [g, i] of [...(this.gaps.get(key) ?? [])].sort(
      (a, b) => round([a[0].x, a[0].z]) - round([b[0].x, b[0].z]),
    )) {
      if (!f.still(g)) continue;
      begins();
      const b = new Mason((i % 97) / 97),
        s = new Mason((i % 89) / 89),
        c = (s.close = new Mason((i % 83) / 83)),
        y = site.y(g.x, g.z);
      fill(b, s, g, {
        k: i + kind.look,
        y: (u, v) => site.y(...site.from(g, u, v)) - y,
        dry,
        dyes: kind.dyes,
      });
      add(b, near, g.x, y, g.z, g.yaw);
      add(s, fine, g.x, y, g.z, g.yaw);
      add(c, close, g.x, y, g.z, g.yaw);
      thing(b, g.x, y, g.z, g.yaw);
      seal();
    }
    yield;
    begins(); // the ground of the courts, always drawn
    const b = new Mason(0.4),
      low = new Mason(0.4);
    rough(b, ((key % 13) + 1) / 14, q => ground(q, low, f, mine, (x, z) => site.y(x, z)), 0.03);
    add(low, fine, 0, 0, 0);
    add(b, near, 0, 0, 0);
    // walls between yards are many and short: each is a thing by itself
    for (const s of b.solids) {
      const x = (s.lo[0] + s.hi[0]) / 2,
        z = (s.lo[2] + s.hi[2]) / 2;
      thing({ solids: [{ planes: s.planes.map(p => [p[0], p[1], p[2], p[3] - p[0] * x - p[2] * z]), lo: [s.lo[0] - x, s.lo[1], s.lo[2] - z], hi: [s.hi[0] - x, s.hi[1], s.hi[2] - z], mat: s.mat }] }, x, 0, z); // prettier-ignore
    }
    const made = [];
    for (const m of [near, fine, close]) {
      yield;
      if (m.p.length) made.push([given(m.geometry()), m === near ? 0 : m === fine ? 1 : 3, m.p.length / 3]);
    }
    yield;
    for (const o of cell.meshes) {
      stage.take(o);
      o.object.geometry.dispose();
    }
    cell.meshes = [];
    cell.things = things;
    cell.fine = null;
    cell.parts = parts.map(p => p[2]).filter(Boolean);
    cell.veiled = [];
    for (const [m, i, all] of made) {
      const o = veil(new THREE.Mesh(m, homes.mat), stage);
      o.renderOrder = 1;
      cell.veiled.push([o, parts.map((p, j) => [p[i], parts[j + 1]?.[i] ?? all, p[2]]), i === 3]);
      cell.meshes.push(stage.put(o, CITY, !i));
      if (i === 3) o.visible = false; // until somebody comes
      if (i !== 1) continue;
      const g = m.boundingSphere;
      cell.fine = [o, CITY.x + g.center.x, CITY.z + g.center.z, g.radius];
    }
    if (soil.p.length) cell.meshes.push(stage.put(soilMesh(soil, stage, homes), CITY, false));
    this.fine = [...this.cells.values()].filter(c => c.fine).map(c => c.fine);
    this.parts = [...this.cells.values()].flatMap(c => c.parts ?? []);
    this.anew = true;
    this.grid.clear();
    for (const c of this.cells.values())
      for (const t of c.things) {
        const r = t.R + 2;
        for (let i = floor((t.d.x - r) / C); i <= floor((t.d.x + r) / C); i++)
          for (let j = floor((t.d.z - r) / C); j <= floor((t.d.z + r) / C); j++) {
            const k = i * 4096 + j;
            if (!this.grid.has(k)) this.grid.set(k, []);
            this.grid.get(k).push(t);
          }
      }
  }
  // Houses that stand wholly behind others are not drawn. eye: where one looks from; walls: what else hides them (rampart.js).
  veils(eye, walls) {
    this.eyes = eye;
    const e = this.eye;
    if (!this.parts || (e && !this.anew && hypot(e.x - eye.x, e.y - eye.y, e.z - eye.z) < STEP)) return;
    this.anew = false;
    this.eye = { x: eye.x, y: eye.y, z: eye.z };
    this.sky.look(eye, this.parts, walls);
    for (const c of this.cells.values())
      for (const [o, l, close] of c.veiled ?? [])
        if (!close) o.runs = runs(l);
        else {
          o.runs = runs(
            l.map(([from, to, t]) => [from, to, t && t.least < CLOSE ? t : FAR]),
            6,
            1800,
          );
          o.visible = o.runs.length > 0;
        }
  }
  // Whether somebody at (x, z), `tall` metres high from y up, stands wholly behind houses for whoever looked last.
  hides(x, y, z, tall) {
    const { eye } = this,
      now = this.eyes ?? eye;
    return !!eye && hypot(now.x - eye.x, now.z - eye.z) < STEP * 2 && this.sky.hides(x, z, 0.8, y + tall);
  }
  // What the wind and the rain leave along the foot of a wall, on whatever slope that stands.
  #foot(soil, out) {
    const from = soil.p.length;
    soil.foot(out, 0, { wide: this.city.kind.sand ? 0.9 : 0.5, full: 0.8, moss: 0.35 });
    for (let i = from; i < soil.p.length; i += 3) soil.p[i + 1] = this.site.y(soil.p[i], soil.p[i + 2]) + 0.065; // prettier-ignore
  }
  // Whether somebody has a house just there.
  over(x, z) {
    return this.fabric.s.houses.some(
      h =>
        h.state !== 'burnt' &&
        h.state !== 'ruin' &&
        hypot(h.mid[0] - x, h.mid[1] - z) < 16 &&
        inside(h.out, x, z, -0.25),
    );
  }
  // How far the ground there lies above the street: x, z from the middle of the city.
  lift(x, z) {
    return this.fabric?.lift(x, z) ?? 0;
  }
  around(x, z, r) {
    const l = (this.grid.get(floor(x / C) * 4096 + floor(z / C)) ?? []).filter(t => hypot(t.d.x - x, t.d.z - z) < r + t.R); // prettier-ignore
    return l.concat(this.clutter.around(x, z, r));
  }
  // What has been built or has fallen since. Nothing changes before the eyes of whoever stands beside it: it waits until they have gone a little way off.
  shows() {
    const f = this.fabric,
      { at: CITY } = this.city,
      { st } = this.city.g;
    this.clutter.tend(this.site.feet, globalThis.BASE_TEST ? 1e9 : 3);
    if (!f?.changed.size) return;
    // who lives where is the same whether anybody looks on or not
    const now = this.#doors(),
      had = new Set(this.list.map(d => d.i)),
      is = new Set(now.map(d => d.i)),
      added = now.filter(d => !had.has(d.i)),
      gone = this.list.filter(d => !is.has(d.i));
    this.list = now;
    if (added.length || gone.length) this.city.moved(added, gone);
    // but no house comes or goes before somebody's eyes
    const l = f.s.houses.filter(h => f.changed.has(h.id)),
      // one that is gone is only to be found in what was known before
      was = [...f.changed].map(i => this.records.get(i)).filter(Boolean);
    if ([...l, ...was].some(h => hypot(CITY.x + h.mid[0] - st.x, CITY.z + h.mid[1] - st.z) < 45)) return;
    f.changed.clear();
    this.records = new Map(f.s.houses.map(h => [h.id, h]));
    // a house also changes the look of its neighbours
    for (const h of [...l, ...was])
      for (const a of [-9, 0, 9])
        for (const b of [-9, 0, 9]) {
          const k = this.#cell(h.mid[0] + a, h.mid[1] + b);
          if (this.cells.has(k)) this.cells.get(k).dirty = true;
        }
  }
  // What people say about it, if anything has happened lately.
  news(day, n) {
    const e = (this.fabric?.log ?? []).filter(e => e.day !== null && day - e.day < 30 && SAID[e.kind]);
    return e.length ? SAID[e.at(-1 - (n % e.length)).kind] : null;
  }
  save() {
    return this.fabric?.save() ?? this.kept ?? undefined;
  }
}
