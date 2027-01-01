// Whoever comes for broken carts and what else lies about: somebody from the nearest houses walks out, takes it apart and carries the wood home.
// When and why is the rule of base/salvage.js; the carts themselves are wrecks.js. Here they are only seen at it, spoken to, or forestalled.
// Nobody stands and waits for the traveller: everything follows from the hour, so it goes on the same wherever one is.
import { cities } from './cities.js';
import { Mason } from 'base/blocks.js';
import { Mesh } from 'base/vendor/three.module.min.js';
import { passing } from 'base/things.js';
import { sortOf, turnOf } from 'base/salvage.js';
import { put, stick } from 'base/goods.js';
import { WOOD } from 'base/homes.js';
import { keptAs } from 'base/leftovers.js';
import { GEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';
import { realmsNear } from 'ashlar/js/realm.js';
import { shiresNear } from 'weald/js/shire.js';
import { lived } from 'valley/js/land.js';
import { shares, ERG, ASHLAR, CITIES } from './lands.js';
import { loneNear } from './lone.js';
import { sites } from './steading.js';
import { waysNear } from './outskirts.js';
import { DAY } from './peoples.js';

const WORK = 130, // seconds they are at it
  PACE = 1.25,
  WALK = 220, // metres from where they come into sight
  NEAR = 170,
  SPAN = (WORK + WALK / PACE) / DAY,
  dry = s => s[ERG] + s[ASHLAR] > 0.5,
  any = (l, a, b) => l[Math.floor(hash(a, b, 1771) * l.length)],
  SAY = [
    'It was only going to rot.',
    'Two winters of rain and it is good for nothing. Now it is good for one winter of fire.',
    'The wheel was mine before it was his, if you ask me. Do not ask me.',
    'That is a good board. Somebody planed that.',
    'If they wanted it, they would have come back for it.',
    'The nails are worth more than the wood. Mind your feet.',
    'My wall has a hole just this long.',
    'You can have the boot. There is only the one.',
  ];
// The nearest house of anybody, whoever's land it is in: { d: metres to it, x, z }.
export function dwelling(x, z) {
  const best = { d: 9e3, x, z },
    see = (X, Z, r) => {
      const d = Math.hypot(X - x, Z - z) - r;
      if (d < best.d) Object.assign(best, { d, x: X, z: Z });
    };
  for (const o of [...realmsNear(x, z, 1200), ...shiresNear(x, z, 1200)]) for (const p of o.places) see(p.x, p.z, 40);
  for (const h of lived.homes) see(h.x, h.z, 35);
  for (const o of sites) see(o.x, o.z, 25);
  for (const o of loneNear(x, z, 700)) see(o.x, o.z, 5);
  for (const c of CITIES) see(c.x, c.z, cities[c.id].most);
  best.d = Math.max(0, best.d);
  return best;
}; // prettier-ignore
// How much goes by there, 0..1, as outskirts.js reckons it.
export function traffic(x, z) {
  let use = 0;
  if (shares(x, z)[ERG] < 0.9) for (const s of waysNear(x, z, 15)) use = Math.max(use, (s[5] - 0.45) / 0.55);
  return Math.min(1, use);
}

export class Salvage {
  constructor(g) {
    this.g = g;
    this.known = new Map();
    this.paths = new Map();
    const keep = new Map(); // where a thing lies does not change, and asking is dear
    passing.day = () => g.date();
    passing.sort = sortOf;
    passing.of = (kind, x, z, a, b, day) => {
      const sort = sortOf(kind);
      if (!sort) return null;
      const key = a + ',' + b;
      let w = keep.get(key);
      if (!w) {
        if (keep.size > 9000) keep.clear();
        const s = shares(x, z);
        w = { people: 0, busy: 0, dry: dry(s) };
        w.people = dwelling(x, z).d;
        w.busy = traffic(x, z);
        keep.set(key, w);
      }
      const t = turnOf(sort, w, a, b, day);
      if (t.stays) t.as = keptAs(sort, hash(a, b, 1775));
      if (w.dry && t.stays && t.stage) t.stage = 'sanded';
      else if (w.dry && t.stage === 'grown') t.stage = 'picked'; // no grass there
      return t;
    };
    // what they carry home on their shoulder
    this.loads = Array.from({ length: 4 }, (_, k) => {
      const b = new Mason(0.2 + 0.2 * k),
        at = { x: 0, y: -999, z: 0 };
      for (let i = 0; i < 4; i++)
        stick(put(b, 0.05 * (i % 2), 0.05 * (i >> 1), 0.1 * hash(i, k, 1772)), [0, 0, -0.9], [0.02, 0.05, 0.75], 0.034, { mat: WOOD, seed: hash(k, i, 1773), solid: false }); // prettier-ignore
      const o = new Mesh(b.geometry(), g.roads.homes.mat);
      o.visible = false;
      g.roads.stage.put(o, at);
      return { o, at };
    });
  }
  // What wrecks.js is told about the country and about stories that are still going on.
  get ways() {
    return {
      people: (x, z) => dwelling(x, z).d,
      busy: traffic,
      needed: o => this.needed(o),
      dry: (x, z) => dry(shares(x, z)),
      seen: o => Math.hypot(o.x - this.g.st.x, o.z - this.g.st.z) < 400,
    };
  }
  needed(o) {
    return !!this.g.errands?.list.some(k => {
      if (!k.wreck || !k.t || k.t.over) return false;
      const w = k.wreck();
      return Math.hypot(w.x - o.x, w.z - o.z) < 14;
    });
  }
  // How many carts a village has lately fetched home: that is how much of them one finds there again.
  fetched(home) {
    const n = this.g.roads.trade?.set.nodes.find(n => n.home === home);
    return (n && this.g.ledger.s.reused[n.id]?.length) || 0;
  }

  // ---- those who are at it now
  figures(add, day) {
    const { g } = this,
      { st, roads } = g,
      { world, trade, wrecks } = roads;
    let n = 0;
    const seen = new Set(),
      l = [
      ...wrecks.visits(day, SPAN).map(({ o, at }) => ({ x: o.x, z: o.z, at, wood: true })),
      ...[g.edge, g.woods, g.sands].filter(p => g.here(p)).flatMap(p => p.things.near(st.x, st.z, NEAR).filter(o => o.ends && Math.abs(day - o.ends) < SPAN)
        .map(o => ({ x: o.x, z: o.z, at: o.ends, wood: sortOf(o.kind.split(' ')[0]) !== 'trash' }))),
      ...(g.lying?.visits(day, SPAN) ?? []),
      ...this.leaving(day),
    ]; // prettier-ignore
    for (const v of l) {
      if (Math.hypot(v.x - st.x, v.z - st.z) > NEAR + WALK) continue;
      const k = Math.floor(hash(Math.round(v.x * 4), Math.round(v.z * 4), 1774) * 9e4),
        id = 4e5 + k,
        way = !seen.has(id) && this.#way(v, id);
      if (!way) continue;
      seen.add(id);
      this.known.set(id, v);
      const p = (world.s.people[id] ??= {
        id,
        name: (v.who && trade.residents.person(v.who)?.name) || any(roads.set.names[0], k, 1) + any(roads.set.names[1], k, 2),
        folk: trade.s.nodes[trade.nearNode(v).id].side,
        job: 'farmer',
        home: null,
        health: 1,
        bold: 0.3,
        born: -20 - 40 * hash(k, 3, 1771),
        grudge: {},
        parents: [],
        keeps: 'salvage',
      });
      if (p.dead) continue;
      const work = v.finds ? 6 : WORK, // to pick something up takes no time
        t = (day - v.at) * DAY,
        [ux, uz] = way,
        off = t < -work ? (-work - t) * PACE : t > 0 ? t * PACE : 0;
      if (off > way[2]) continue;
      const x = v.x + ux * (off + 1.2),
        z = v.z + uz * (off + 1.2),
        yaw = t > 0 ? Math.atan2(-ux, -uz) : Math.atan2(ux, uz);
      add(world, p, { x, z, yaw, gear: v.guard ? GEAR.spear : t < 0 && !v.finds ? GEAR.tool : GEAR.none, act: t >= -work && t < 0 ? (v.finds ? 'pick-up' : 'chop-wood') : undefined, doing: 'salvage' }); // prettier-ignore
      const load = t > 0 && v.wood && !roads.people.fray.has(roads.people.id(world, p)) && this.loads[n];
      if (load) {
        n++;
        const c = Math.cos(yaw),
          s = Math.sin(yaw);
        Object.assign(load.at, { x: x + 0.2 * c, y: roads.up(x, z) + 1.46, z: z - 0.2 * s });
        load.o.rotation.y = yaw;
        load.o.visible = true;
      }
    }
    for (; n < this.loads.length; n++) this.loads[n].o.visible = false;
    if (this.known.size > 60) this.known.clear();
  }
  // Whoever has what they came for is still on their way home, though the thing itself no longer lies there.
  leaving(day) {
    for (const [id, v] of this.known) if (day - v.at > SPAN || v.at - day > SPAN) this.known.delete(id);
    return [...this.known.values()].filter(v => day >= v.at);
  }
  // The way they come and go: towards their house, or a little to one side of that where there is water or a cliff. [x, z, how far]
  #way(v, id) {
    const had = this.paths.get(id);
    if (had !== undefined) return had;
    const { g } = this,
      home = dwelling(v.x, v.z),
      a0 = Math.atan2(home.x - v.x, home.z - v.z),
      far = Math.max(45, Math.min(WALK, home.d));
    let way = null;
    for (const a of [0, 0.35, -0.35, 0.8, -0.8, 1.4, -1.4]) {
      const x = Math.sin(a0 + a),
        z = Math.cos(a0 + a);
      let h = g.sample(v.x, v.z),
        fine = true;
      for (let d = 6; fine && d < far; d += 6) {
        const e = g.sample(v.x + x * d, v.z + z * d);
        fine = g.water(v.x + x * d, v.z + z * d) < e - 0.05 && Math.abs(e - h) < 4.5;
        h = e;
      }
      if (!fine) continue;
      way = [x, z, far];
      break;
    }
    if (this.paths.size > 200) this.paths.clear();
    this.paths.set(id, way);
    return way;
  }
  says(o, n) {
    return o.p.keeps === 'salvage' ? any(SAY, o.p.id + n * 7, 4) : null;
  }

  // ---- the traveller may be quicker
  hands(st) {
    const { g } = this,
      l = [];
    if (g.busy()) return l;
    for (const o of g.roads.works.near) {
      const d = Math.hypot(o.x - st.x, o.z - st.z);
      if (o.kind !== 'wreck' || d > 3.2 || o.stage > 1 || !g.ledger.s.made[o.id] || this.needed(o)) continue;
      const n = o.stage ? 2 : 4;
      l.push({
        d: 1.4,
        label: 'Break it up for the wood',
        act: () => {
          st.bag.wood += n;
          g.ledger.raze(o.id);
          g.ledger.note('salvaged', Math.floor(g.date()), o.x, o.z, { by: 'you', what: 'cart', w: 0 });
          g.roads.works.wait = 0;
          g.one.play('hammering', { arms: true });
          g.sound.thud(0.8);
          g.hint(`${n} of wood, and nobody will wonder any more whose cart it was.`, 5);
        },
      });
    }
    return l;
  }
}
