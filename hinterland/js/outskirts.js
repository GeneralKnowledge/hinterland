// What makes the country between the places look lived in: what lies beside the roads, more of it the busier the road is; what the woods and
// the sand leave about by themselves; what each household keeps in its yard; and those who live alone, by a lake or deep in the woods.
// It belongs to no one land, so it is a part of its own.
import { Part } from './part.js';
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { Homes } from 'base/homes.js';
import { WOOD, STRAW, EARTH } from 'base/stuff.js';
import { Things } from 'base/things.js';
import { KINDS } from 'base/goods.js';
import { crooked, rough } from 'base/handmade.js';
import { WORN } from 'base/leftovers.js';
import { fisherman, hunter, healer, boat, INNER } from 'base/cabins.js';
import { crag, cairn } from 'base/crag.js';
import { burner, mill, sails, HUB, watermill, waterwheel, WHEEL } from 'base/oldways.js';
import { TOUCH } from 'base/stage.js';
import { turn } from 'base/fieldwork.js';
import { hash, smooth, lerp } from 'base/random.js';
import { setting } from 'valley/js/folk.js';
import { road as sandRoad, waysNear as sandWays } from 'ashlar/js/land.js';
import { realmsNear } from 'ashlar/js/realm.js';
import { road as woodRoad, waysNear as woodWays } from 'weald/js/land.js';
import { shiresNear } from 'weald/js/shire.js';
import { lived } from 'valley/js/land.js';
import { shares, ERG, ASHLAR, VERDURE, WEALD, RING } from './lands.js';
import { sample, out, water, linkRoad, linkWays, gathered } from './map.js';
import { Water } from 'base/water.js';
import { loneNear, hallowed } from './lone.js';
import { edge, place, GATE, FACE } from './millpond.js';
import { Loners } from './loners.js';
import { Habitats } from './habitats.js';
import { yearOf } from './grows.js';
import { OverWater } from './overwater.js';
import { Watering } from './watering.js';
import { Lads } from './lads.js';
import { Commons } from './commons.js';
import { Customs } from './customs.js';
import { Yards } from './yards.js';
import { dweller, ageOf } from './dweller.js';
import { Middens } from './middens.js';
import { Privies } from './privies.js';
import { trodden } from './offland.js';
import { sexOf } from 'base/clothes.js';
import { lodge, LODGE } from './lodge.js';
import { doorway, DOOR } from 'base/shaped.js';
import { Outside } from './outsideview.js';

// ------------------------------------------------------------------ every road there is, whoever's land it runs through
const valeRows = setting.roads.flatMap(r => {
  let u = 0;
  return r.crossing
    ? []
    : r.way.slice(1).map((b, i) => {
        const a = r.way[i],
          o = [a[0], a[1], b[0], b[1], 2.3, 0.9, u];
        u += Math.hypot(b[0] - a[0], b[1] - a[1]);
        return o;
      });
});
const off = (s, x, z) => {
  const vx = s[2] - s[0],
    vz = s[3] - s[1],
    t = Math.max(0, Math.min(1, ((x - s[0]) * vx + (z - s[1]) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(x - s[0] - vx * t, z - s[1] - vz * t);
};
export function waysNear(x, z, r) {
  const w = [...shares(x, z)],
    l = linkWays(x, z, r);
  if (w[ASHLAR] > 0) l.push(...sandWays(x, z, r).filter(s => !s[7]));
  if (w[WEALD] > 0) l.push(...woodWays(x, z, r));
  if (w[VERDURE] > 0) l.push(...valeRows.filter(s => off(s, x, z) < r));
  return l;
}
export const road = (x, z) => {
  const w = [...shares(x, z)];
  return Math.min(
    linkRoad(x, z),
    w[ASHLAR] > 0 ? sandRoad(x, z) : 99,
    w[WEALD] > 0 ? woodRoad(x, z) : 99,
    w[VERDURE] > 0 ? lived.road(x, z) : 99,
  );
};

// ------------------------------------------------------------------ what lies about
// How often each thing turns up beside a road, and away from one.
const often = o => Object.entries(o).flatMap(([k, n]) => Array(n).fill(k));
const bare = o => often(o).map(k => (KINDS[k + ' dry'] ? k + ' dry' : k)); // where it never rains no moss grows
const BESIDE = {
  pebbles: 9,
  rock2: 5,
  dung: 8,
  dung2: 8,
  wheel: 3,
  wheel2: 2,
  wheel3: 3,
  axle: 2,
  planks: 4,
  smashed: 3,
  crate: 2,
  barrel: 1,
  staves: 2,
  sack: 2,
  sacks: 1,
  rope: 3,
  shoe: 4,
  boots: 1,
  boot: 3,
  bucket: 2,
  basket: 1,
  jug: 3,
  shards: 4,
  rag: 4,
  hat: 2,
  post: 2,
  seat: 2,
  marker: 3,
  yoke: 1,
  spade: 1,
  bones: 2,
  spill: 7,
  stop: 6,
  heap: 5,
};
const LISTS = {
  busy: often(BESIDE),
  green: often({
    ...BESIDE,
    twigs: 5,
    twigs2: 3,
    branch: 5,
    log: 1,
    faggot: 3,
    fence: 3,
    billets: 2,
    feathers: 1,
  }),
  dry: bare({ ...BESIDE, drybush: 6, shards: 7, jug: 5, bones: 4, deadwood: 1 }),
  // boughs, trunks and mushrooms come from the trees themselves: base/understorey.js
  wood: often({
    outcrop: 7,
    stop: 1,
    rock1: 7,
    rock2: 8,
    rock3: 4,
    pebbles: 5,
    cones: 7,
    feathers: 4,
    deadwood: 3,
    faggot: 1,
    arrow: 1,
    bones: 2,
    boot: 1,
    marker: 1,
  }),
  meadow: often({
    outcrop: 5,
    rock1: 6,
    rock2: 7,
    rock3: 4,
    pebbles: 6,
    twigs2: 4,
    feathers: 3,
    bones: 1,
    mushrooms: 2,
    deadwood: 1,
    marker: 1,
    hat: 1,
  }),
  sand: bare({
    outcrop: 6,
    pebbles: 9,
    rock1: 7,
    rock2: 8,
    rock3: 5,
    drybush: 9,
    deadwood: 3,
    bones: 3,
    shards: 3,
    marker: 1,
    jug: 1,
    rag: 1,
  }),
  waste: bare({ outcrop: 3, pebbles: 7, rock1: 5, rock2: 5, rock3: 4, drybush: 4, deadwood: 2, bones: 1 }), // nobody has dropped anything in the old desert
};
export const settled = (x, z, r) =>
  [...realmsNear(x, z, r), ...shiresNear(x, z, r)].some(
    o =>
      o.places.some(p => Math.hypot(p.x - x, p.z - z) < r) ||
      o.ruins.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 3),
  ) || lived.homes.some(h => Math.hypot(h.x - x, h.z - z) < r);
const ruined = (x, z) => [...realmsNear(x, z, 9), ...shiresNear(x, z, 9)].some(o => o.ruins.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 5)); // prettier-ignore
export const taken = { test: () => false }; // where a farm or a field is, for whoever settles outside the gates: country.js says
export const nobody = { test: () => false }; // a place where somebody else has things of their own: main.js may say
// What is left of trees that were cut for good. fresh: the wood is still pale.
const cut = (r, high, fresh) => ({
  far: 1,
  make: b => {
    for (const yaw of [0, 0.785])
      b.block(0, -0.35, 0, 1.85 * r, 0.35 + high, 1.85 * r, { mat: WOOD, yaw, tx: 0.88, tz: 0.88 });
    b.block(0, high - 0.01, 0, 1.55 * r, 0.03, 1.55 * r, {
      mat: fresh ? STRAW : EARTH,
      yaw: 0.4,
      solid: false,
    });
    // it was cut from two sides, and what was between them tore
    b.block(0.1 * r, high, 0, 0.25 * r, 0.1, 1.3 * r, { mat: WOOD, solid: false, tx: 0.3, tz: 0.8 });
    for (let i = 0; i < 5; i++)
      b.block(Math.cos(i * 1.26) * r * 1.1, -0.2, Math.sin(i * 1.26) * r * 1.1, r * 1.3, 0.34, r * 0.5, { mat: WOOD, yaw: -i * 1.26, tx: 0.4, tz: 0.7, solid: false }); // prettier-ignore
    if (fresh)
      for (let i = 0; i < 12; i++)
        b.block((hash(i, 1, 2415) - 0.5) * 2.2, -0.02, (hash(i, 2, 2415) - 0.5) * 2.2, 0.17, 0.04, 0.09, { mat: STRAW, yaw: i, solid: false }); // prettier-ignore
  },
});
const STUMPS = {
    'stump new': cut(0.4, 0.95, true),
    'stump old': cut(0.38, 0.75, false),
    'stump large': cut(0.62, 0.95, false),
    'stump small': cut(0.22, 0.7, true),
  },
  CUT = often({ 'stump new': 4, 'stump old': 6, 'stump large': 3, 'stump small': 5, faggot: 1 });
function choose(i, j, x, z) {
  if (Math.hypot(x - RING.x, z - RING.z) < RING.flat + 18 || settled(x, z, 46) || nobody.test(x, z))
    return null;
  const w = [...shares(x, z)],
    sand = w[ERG] + w[ASHLAR],
    a = hash(i, j, 1501),
    c = hash(i, j, 1502);
  let near = null,
    d = 15;
  if (w[ERG] < 0.9)
    for (const s of waysNear(x, z, 15)) {
      const q = off(s, x, z);
      if (q < d) {
        d = q;
        near = s;
      }
    }
  if (near) {
    const use = Math.max(0, Math.min(1, (near[5] - 0.45) / 0.55)),
      n = Math.floor(0.6 + 2 * use + 4.4 * use * a),
      l = sand > 0.5 ? LISTS.dry : LISTS.green;
    return n ? [n, h => l[Math.floor(h(2) * l.length)]] : null;
  }
  sample(x, z);
  const used = gathered.at(x, z);
  if (used > 0.12 && w[WEALD] > 0.6 && out.hue / (1 - 0.75 * used) > 0.35)
    return [Math.floor(8 * used + 2 * a), h => CUT[Math.floor(h(2) * CUT.length)]];
  const wood = out.hue,
    l = w[ERG] > 0.6 ? LISTS.waste : sand > 0.5 ? LISTS.sand : wood > 0.45 ? LISTS.wood : LISTS.meadow,
    k = w[ERG] > 0.6 ? 0.13 : sand > 0.5 ? 0.5 : wood > 0.45 ? 0.75 : 0.6;
  return a < k ? [1 + (c < 0.5) + (c < 0.25) + (c < 0.08), h => l[Math.floor(h(2) * l.length)]] : null;
}
class Litter extends Things {
  constructor(stage, mat) {
    super(
      stage,
      mat,
      {},
      {
        kinds: { ...KINDS, ...WORN, ...STUMPS },
        choose,
        sample,
        road,
        waysNear,
        verge: 0.75,
        ok: (x, z) =>
          sample(x, z) > water(x, z) + 0.12 && loneNear(x, z, 9).length === 0 && !hallowed(x, z, 2),
      },
    );
  }
}

// ------------------------------------------------------------------ those who live alone, and everybody's yards
const SEEN = TOUCH ? 420 : 560,
  YARDS = TOUCH ? 170 : 230;
export class Outskirts extends Part {
  // homes(): every village there is now, whichever land it is in. day: how many seconds one lasts.
  constructor(g, homes, day) {
    super();
    const stage = (this.stage = g.stage.part());
    this.g = g;
    this.name = 'outskirts';
    this.eye = stage.eye;
    this.villages = homes;
    this.homes = new Homes(stage, { homes: [], sample, road });
    this.things = new Litter(stage, this.homes.mat);
    this.habitats = new Habitats(stage, this.homes.mat, {
      road,
      busy: (x, z) =>
        Math.hypot(x - RING.x, z - RING.z) < RING.flat + 18 || settled(x, z, 46) || nobody.test(x, z),
      year: () => yearOf(g.date()),
    });
    this.over = new OverWater(stage, this.habitats);
    this.watering = new Watering(g, stage, this.homes);
    this.customs = new Customs(g, this.homes, homes, { secs: day, road });
    this.middens = new Middens(this.homes, {
      villages: homes,
      road,
      date: g.date,
      built: id => this.commons.there.get(id),
    });
    this.privies = new Privies(g, this.homes, road);
    this.outside = new Outside(this.homes, {
      ways: waysNear,
      villages: homes,
      // h: the village at whose edge it is
      free: (x, z, h) =>
        (h ? !ruined(x, z) : !settled(x, z, 40)) &&
        !loneNear(x, z, 14).length &&
        !hallowed(x, z, 3) &&
        !taken.test(x, z),
      date: g.date,
      book: id => g.roads?.trade?.outside(id),
      changed: (x, z, r) => {
        g.grove.renew(x, z, r);
        stage.clip.renew(x - r - 12, z - r - 12, x + r + 12, z + r + 12); // and what lies slopes a little further
      },
    });
    this.lone = new Map();
    this.yards = new Map();
    this.belongings = new Yards();
    this.looking = 0;
    this.boats = this.#boats(9);
    this.vanes = this.#vanes(3, sails);
    this.wheels = this.#vanes(2, waterwheel);
    this.water = new Water(stage);
    this.water.trees.value.set(0.5, 0);
    this.commons = new Commons(g, this);
    this.loners = new Loners(g, this, day);
    this.people = this.loners.people;
    this.lads = new Lads(g, this, day);
    this.homes.also = () => this.#smoke();
  }
  road(x, z) {
    return road(x, z);
  }
  near(x, z, r) {
    return loneNear(x, z, r);
  } // where anybody lives alone
  #boats(n) {
    const make = (o, k) => {
        const b = new Mason(0.4);
        boat(b, { ...o, k });
        return b;
      },
      kinds = [make({ out: true }, 0), make({}, 1), make({ bare: true }, 1)];
    this.hull = kinds[1].solids;
    const geometries = kinds.map(b => b.geometry());
    return Array.from({ length: n }, () => {
      const at = { x: 0, y: -999, z: 0 },
        on = geometries.map(g => {
          const m = new THREE.Mesh(g, this.homes.mat);
          m.visible = false;
          m.renderOrder = 1;
          m.rotation.order = 'YXZ';
          this.stage.put(m, at);
          return m;
        });
      return { at, on };
    });
  }
  // What goes round on the nearest mills: sails as the wind is, and wheels while their gate is up.
  #vanes(n, draw) {
    this.turned = 0;
    return Array.from({ length: n }, (_, k) => {
      const b = new Mason(0.3 + 0.1 * k),
        at = { x: 0, y: -999, z: 0 };
      draw(b, k);
      const m = new THREE.Mesh(given(b.geometry()), this.homes.mat);
      m.visible = false;
      m.renderOrder = 1;
      m.rotation.order = 'YXZ';
      this.stage.put(m, at);
      return { at, m };
    });
  }
  #turn(dt, day, all) {
    const w = this.g.skies?.now.wind ?? 0.5,
      l = all.filter(e => e.o.kind === 'mill');
    this.turned += dt * (0.12 + 0.95 * w);
    this.vanes.forEach(({ at, m }, i) => {
      const e = l[i];
      m.visible = !!e;
      if (!e) return (at.y = -999);
      [at.x, at.z] = e.to(HUB[0], HUB[2] - 0.35);
      at.y = e.o.y + HUB[1];
      m.rotation.set(0, e.o.yaw, -this.turned + e.o.k);
    });
    const { eye } = this;
    this.wheels.forEach(({ at, m }, i) => {
      const e = all.filter(e => e.o.kind === 'wheel')[i];
      m.visible = !!e && Math.hypot(e.o.x - eye.x, e.o.z - eye.z) < 260;
      if (!m.visible) return (at.y = -999);
      const { o } = e,
        open = this.loners.grinds(e, day);
      [at.x, at.z] = e.to(o.up * WHEEL.x, WHEEL.z);
      at.y = o.tail + 1.5;
      // it takes a while to get going, and to stop
      e.speed = lerp(e.speed ?? (open ? 1 : 0), open ? 1 : 0, 1 - Math.exp(-dt * 0.5));
      e.turned = (e.turned ?? o.k) + dt * 0.95 * e.speed;
      for (const w of e.wet.wheel) w.object.visible = open;
      m.rotation.set(0, o.yaw, -o.up * e.turned);
    });
  }
  #build(o) {
    const b = new Mason(hash(o.k, 1, 1511)),
      c = Math.cos(o.yaw),
      s = Math.sin(o.yaw),
      g = (x, z) => sample(o.x + x * c + z * s, o.z - x * s + z * c) - o.y,
      e = { o, at: null };
    // whoever lives out here built it alone, and mends it alone
    let green;
    const own = {
      seed: hash(o.k, 2, 1511),
      years: 0.6 + 0.4 * hash(o.k, 3, 1511),
      means: 0.15,
      W: 5.6,
      D: 4.1,
      H: 2.3,
      top: 3.8,
    };
    if (o.kind === 'fish')
      e.end = crooked(b, own, q => fisherman(q, { g, shore: o.shore, level: o.level - o.y, k: o.k }));
    else if (o.kind === 'mill' || o.kind === 'wheel')
      // what turns has a middle that has to stay where it is, so a mill is only rough, not leaning
      rough(
        b,
        own.seed,
        q =>
          (e.stack = (o.kind === 'mill' ? mill : watermill)(q, {
            g,
            k: o.k,
            up: o.up,
            level: o.level - o.y,
            tail: o.tail - o.y,
          })),
        0.03,
      );
    else {
      e.lodge = o.kind === 'hunt' ? lodge(o.k) : null;
      const house = e.lodge && LODGE(e.lodge, o.k, g);
      green = house?.draw(b);
      e.stack = crooked(b, own, q => (({ heal: healer, coal: burner, crag })[o.kind] ?? hunter)(q, { g, k: o.k, house })); // prettier-ignore
    }
    if (o.kind === 'wheel') e.wet = this.#pond(o);
    e.to = (x, z) => [o.x + x * c + z * s, o.z - x * s + z * c];
    e.from = (x, z) => [(x - o.x) * c - (z - o.z) * s, (x - o.x) * s + (z - o.z) * c];
    e.yawTo = (p, q) => {
      const [x, z] = e.to(...q);
      return Math.atan2(p[0] - x, p[1] - z);
    };
    this.homes.thing(o.id, o, b, { reach: 24, green: green ?? e.stack?.green });
    if (o.kind === 'crag') e.piles = this.#cairns(o);
    e.privy = this.privies.lone(e, b.solids);
    this.#left(e, b.solids);
    if (e.lodge) {
      const d = doorway(e.lodge, g),
        [x, z] = e.to(d.x, d.z);
      this.g.roads.works.doors.set(o.id, { x, y: o.y + d.y, z, yaw: o.yaw + d.yaw, wide: DOOR.wide, high: DOOR.high }); // prettier-ignore
    }
    return e;
  }
  // What those who had a lone house before left beside it, and what is done with it now. solids: what stands there already.
  #left(e, solids) {
    const { o } = e,
      I = INNER[o.kind]?.(o.k),
      q = e.end ?? e.stack;
    if (!I || o.kind === 'crag' || !q) return;
    const u = n => hash(o.k, n, 2110),
      p = { x: 0, z: 0, yaw: 0, w: I.L + 0.3, d: I.D + 0.2 },
      day = this.g.date(),
      who = [0, 1].slice(0, this.loners.pair(e) ? 2 : 1).map(i => this.loners.who(e, i, day)).filter(Boolean), // prettier-ignore
      age = 12 + 55 * u(1),
      ways = trodden(e).map(([, l]) => l),
      stands = ['door', 'seat', 'chop', 'chopAt', 'hide', 'hideAt', 'net', 'rack', 'rackAt', 'saw', 'rake', 'pot', 'potAt', 'bed', 'bedAt', 'sacks', 'pole', 'wood', 'yard', 'herbs', 'herbsAt'].map(k => q[k]).filter(Array.isArray), // prettier-ignore
      near = (l, x, z) => l.reduce((v, a, i) => (i ? Math.min(v, off([...l[i - 1], ...a], x, z)) : v), 99),
      free = (x, z, r) => {
        const [X, Z] = e.to(x, z);
        return (
          !solids.some(s => x > s.lo[0] - r && x < s.hi[0] + r && z > s.lo[2] - r && z < s.hi[2] + r && s.lo[1] < 1.9 && s.hi[1] > 0.12 && !(s.hi[0] - s.lo[0] > I.L * 0.8)) &&
          !(e.lodge && Math.abs(x) < I.L / 2 + 1.2 && z > -I.D / 2 - 2.6 && z < (q.back ?? I.D / 2) + 1) &&
          !(o.kind === 'fish' && z < -I.D / 2) && // the deck before the door
          !(o.kind === 'wheel' && x * o.up > 0) && // the pond and the wheel
          stands.every(s => Math.hypot(s[0] - x, s[1] - z) > r + 0.8) &&
          ways.every(l => near(l, X, Z) > r + 0.7) &&
          (!e.privy || (near(e.privy.way, X, Z) > r + 0.8 && e.privy.l.every(a => Math.hypot(a.x - X, a.z - Z) > r + 1.8))) &&
          road(X, Z) > r + 1.5 &&
          water(X, Z) < sample(X, Z) - 0.15
        );
      }, // prettier-ignore
      b = new Mason(hash(o.k, 4, 2110));
    this.belongings.drop(o.id);
    this.belongings.house(b, p, (x, z) => sample(...e.to(x, z)) - o.y, o, {
      seed: hash(o.k, Math.floor(this.g.st.seed ?? 1), 2110),
      age,
      now: who.length ? { trade: { fish: 'fisher', hunt: 'hunter', heal: 'healer', wheel: 'miller' }[o.kind], means: 0.15 + 0.3 * u(2), heads: who.length, women: +who.some(v => sexOf(v) === 1), years: Math.min(age, 2 + 30 * u(3)) } : null, // prettier-ignore
      // out here a house goes from one lone trade to another
      local: ['hunter', 'woodcutter', 'charcoal', 'shepherd', o.kind === 'fish' ? 'fisher' : 'hunter'],
      free,
      door: I.door,
      wood: false, // theirs is part of the house
      work: false,
    });
    this.homes.thing('left ' + o.id, o, b, { reach: 14 });
  }
  // Piles of stones beside the way up, one at every bend.
  #cairns(o) {
    const l = [];
    o.trail.forEach((p, i) => {
      if (!i) return;
      // on the outside of the bend, where nobody has to go round it
      const [u, v] = [o.trail[i - 1], o.trail[i + 1] ?? o.trail[i - 1]].map(q => {
          const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
          return [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
        }),
        on = Math.hypot(u[0] + v[0], u[1] + v[1]) < 0.3, // nearly straight on: to one side
        a = on || !o.trail[i + 1] ? Math.atan2(u[1], -u[0]) : Math.atan2(-u[0] - v[0], -u[1] - v[1]),
        x = p[0] + 2.1 * Math.sin(a),
        z = p[1] + 2.1 * Math.cos(a),
        b = new Mason(hash(o.k, i, 1724)),
        id = `${o.id} pile ${i}`;
      cairn(b, o.k + i, 0.5 + 0.9 * hash(o.k, i, 1725));
      this.homes.thing(id, { x, y: sample(x, z), z, yaw: 6 * hash(o.k, i, 1726) }, b, { reach: 1.5 });
      l.push(id);
    });
    return l;
  }
  // The pond of a watermill, what goes over the boards, and what goes down the trough to the wheel as long as that gate is open.
  #pond(o) {
    const { water } = this,
      { level: y, tail } = o,
      flow = { dx: -o.ux, dz: -o.uz },
      row = (s, t, half, h, speed, white = 0) => {
        const [x, z] = place(o, s, t);
        return { x, z, y: () => h, half, ...flow, speed, white: () => white };
      },
      mid = [Math.min(15, o.long * 0.5), o.lean * 0.6],
      [mx, mz] = place(o, ...mid),
      [a, b] = GATE,
      over = (from, to, s, h, drop, reach) =>
        water.fall(
          Array.from({ length: 7 }, (_, i) => {
            const [x, z] = place(o, s, lerp(from, to, i / 6));
            return [x, h, z];
          }),
          drop,
          [-o.ux, -o.uz],
          reach,
          0.75,
          0.3 + 0.4 * hash(o.k, 3, 1511),
        ),
      wheel = b - 0.45 - 0.5; // the middle of the trough
    const pond = water.disc(
      mx,
      y,
      mz,
      q => {
        const c = Math.cos(q),
          s = Math.sin(q);
        let r = 1;
        while (r < 60 && edge(o, mx + c * r, mz + s * r) < 0.75) r += 0.5;
        return r;
      },
      undefined,
      6,
    );
    const lip = [2.6, 1, -0.4, FACE - 0.06].map(s => row(s, (a + b) / 2, (b - a) / 2, y + 0.012, 0.9 - 0.2 * s, s < 0 ? 0.25 : 0)); // prettier-ignore
    const trough = [FACE - 0.05, -1.8, -2.5].map(s => row(s, wheel, 0.46, y - 0.14, 2.2, 0.35));
    return {
      all: [pond, water.ribbon(lip, 5, 0), over(a, b - 1.15, FACE - 0.08, y + 0.01, y - tail, 0.55)],
      wheel: [
        water.ribbon(trough, 3, 0),
        over(wheel - 0.44, wheel + 0.44, -2.5, y - 0.14, y - tail - 0.1, 0.3),
      ],
    };
  }
  // Water that can be heard, for hearing.js.
  spots() {
    const l = [];
    for (const { o, wet } of this.lone.values())
      if (wet && Math.hypot(o.cx - this.eye.x, o.cz - this.eye.z) < 90)
        l.push({ kind: 'fall', x: o.cx, y: o.tail, z: o.cz, loud: 0.42, near: 9 });
    return l;
  }
  // The yard of a village: something against the walls of most of its houses, and something in the open between them.
  #yard(h) {
    const q = h.world.s.places[h.id],
      b = new Mason(0.37),
      n = q.folk ? Math.min(q.houses, h.plots.length) : 0,
      y = (x, z) => sample(h.x + x, h.z + z) - h.y,
      K = Math.round(Math.abs(h.x) + Math.abs(h.z));
    if (!n || h.sort === 'old' || h.sort === 'machine') return b;
    const shared = this.commons.village(b, h, n, y, K, (x, z) => road(h.x + x, h.z + z), this.g.date()),
      sand = shares(h.x, h.z)[ASHLAR] > 0.5,
      took = [
        ...shared,
        ...(h.spots ?? []),
        { ...h.pole, r: 1.2 },
        ...(h.well ? [{ ...h.well, r: 2.2 }] : []),
      ],
      all = h.plots.slice(0, n).map((_, i) => dweller(this.g, h, i, sand)),
      local = all.map(o => o.trade).filter(Boolean),
      got = this.g.salvage.fetched(h.id);
    this.belongings.drop(h.id);
    h.plots.slice(0, n).forEach((p, i) => {
      const now = all[i],
        free = (x, z, r) =>
          h.plots.every((q, j) => j === i || Math.hypot(q.x - x, q.z - z) > q.r - 0.6 + r) &&
          h.fields.every(f => {
            const { c = 1, s = 0 } = f, u = x - f.x, v = z - f.z; // prettier-ignore
            return Math.abs(u * c - v * s) > f.w + r || Math.abs(u * s + v * c) > f.d + r;
          }) &&
          took.every(q => Math.hypot(q.x - x, q.z - z) > q.r + r) &&
          road(h.x + x, h.z + z) > r + 1.9 &&
          Math.hypot(x, z) > r + 3.6;
      rough(b, p.seed, q =>
        took.push(
          ...this.belongings.house(q, p, y, h, {
            i,
            seed: hash(Math.floor(p.seed * 1e6), Math.floor(this.g.st.seed ?? 1), 2109),
            age: ageOf(h, i),
            now: now.heads ? now : null,
            local,
            sand,
            free,
            got: Math.floor(got / n) + (i < got % n),
            door: Math.max(-0.5, Math.min(0.5, p.seed - 0.5)) * p.w * 0.35,
          }),
        ),
      );
    });
    return b;
  }
  tend(dt, all) {
    const { eye, lone, homes, yards } = this;
    this.things.update(all);
    this.habitats.update(all);
    if (all) this.watering.tend(true);
    this.customs.tend(eye, this.g.date(), all);
    if ((this.looking -= dt) > 0 && !all) return;
    this.looking = 0.4;
    this.commons.tend(YARDS);
    let left = all ? 99 : 1;
    const near = loneNear(eye.x, eye.z, SEEN).filter(o => !['lads', 'yard'].includes(o.kind)),
      keep = new Set(near.map(o => o.id));
    for (const [id, e] of lone)
      if (!keep.has(id) && Math.hypot(e.o.x - eye.x, e.o.z - eye.z) > SEEN + 60) {
        homes.drop(id);
        this.privies.drop(id);
        homes.drop('left ' + id);
        this.belongings.drop(id);
        for (const k of e.piles ?? []) homes.drop(k);
        if (e.lodge) this.g.roads.works.doors.drop(id);
        for (const w of e.wet ? [...e.wet.all, ...e.wet.wheel] : []) {
          this.stage.take(w);
          w.object.geometry.dispose();
        }
        lone.delete(id);
      }
    for (const o of near)
      if (!lone.has(o.id) && left > 0) {
        lone.set(o.id, this.#build(o));
        left--;
      }
    const here = this.villages().filter(h => Math.hypot(h.x - eye.x, h.z - eye.z) < YARDS + 45),
      ids = new Set(here.map(h => h.id));
    for (const [id, e] of yards)
      if (!ids.has(id) && Math.hypot(e.x - eye.x, e.z - eye.z) > YARDS + 90) {
        homes.drop('yard ' + id);
        this.belongings.drop(id);
        yards.delete(id);
      }
    left = this.middens.tend(eye, left);
    if (this.g.ledger) this.privies.tend(eye);
    left = this.outside.tend(eye, left, all);
    for (const h of here) {
      const q = h.world.s.places[h.id],
        sig = `${q.folk ? Math.min(q.houses, h.plots.length) : 0},${h.world.tag ?? 0},${turn(this.g.date())},${this.g.salvage.fetched(h.id)}`;
      if (yards.get(h.id)?.sig === sig || left < 1) continue;
      left--;
      yards.set(h.id, { x: h.x, z: h.z, sig });
      homes.thing('yard ' + h.id, { x: h.x, y: h.y, z: h.z, yaw: 0 }, this.#yard(h), { reach: 62 });
    }
  }
  hands(st) {
    return this.commons
      .hands(st)
      .concat(
        this.loners.gatefolk.hands(st),
        this.customs.hands(st, this.g.date()),
        this.belongings.hands(st, this.g.hint),
        this.g.wayside?.hands(st) ?? [],
        this.g.schools?.hands(st) ?? [],
        this.g.pets?.hands(st) ?? [],
      );
  }
  around(x, z, r) {
    const l = this.things.around(x, z, r).concat(this.habitats.around(x, z, r), this.homes.around(x, z, r), this.g.wayside?.around(x, z, r) ?? [], this.g.sea?.harbour.around(x, z, r) ?? []); // prettier-ignore
    for (const b of this.boats)
      if (b.at.y > -900 && !(b.own && this.g.life.aboard) && Math.hypot(b.at.x - x, b.at.z - z) < r + 4)
        l.push({ d: { ...b.at, yaw: b.on[0].rotation.y }, solids: this.hull, rooms: [] });
    return l;
  }
  // When it is untied, reaches its first place, leaves that, reaches the second, leaves that, and is tied up again: as shares of a day.
  hours(e, date) {
    const h = (q, d = 0) => hash(e.o.k, q + 10 * d, 1521),
      a = 0.015 + 0.03 * h(1),
      b = 0.27 + 0.05 * h(2),
      c = 0.5 + 0.05 * h(3);
    void date;
    return [a, a + 0.022, b, b + 0.018, c, c + 0.024];
  }
  // Where a fisherman's boat is at this time of day: out at first light, over to another place later on, home in the afternoon.
  boatAt(e, day) {
    const own = this.g.life?.boatAt(e.o.id); // whoever is playing has rowed it somewhere, or lost it
    if (own !== undefined) return own;
    const { o, to } = e,
      l = o.lake,
      h = (q, d = 0) => hash(o.k, q + 10 * d, 1521),
      part = day - Math.floor(day),
      date = Math.floor(day),
      end = to(e.end.x + 1.55, e.end.z + 1.6),
      spot = i => {
        for (let t = 0; t < 12; t++) {
          const a = Math.atan2(o.z - l.z, o.x - l.x) + (h(i + t * 3, date % 50) - 0.5) * 2.2,
            r = l.r * (0.1 + 0.62 * h(i + 1 + t * 3, date % 50)),
            p = [l.x + Math.cos(a) * r, l.z + Math.sin(a) * r];
          if (
            [0.15, 0.4, 0.7, 1].every(u => {
              const x = lerp(end[0], p[0], u),
                z = lerp(end[1], p[1], u);
              return sample(x, z) < l.y - 0.45;
            })
          )
            return p;
        }
        return end;
      };
    const moor = { x: end[0], z: end[1], yaw: o.yaw, out: false, go: 0 },
      [t0, t1, t2, t3, t4, t5] = this.hours(e, date);
    if (part < t0 || part > t5 || !this.loners.rows(e, day)) return moor;
    if (e.date !== date) {
      e.date = date;
      e.A = spot(2);
      e.B = spot(5);
    }
    const { A, B } = e;
    const row = (p, q, a, b) => {
        const u = smooth(a, b, part);
        return {
          x: lerp(p[0], q[0], u),
          z: lerp(p[1], q[1], u),
          yaw: Math.atan2(p[0] - q[0], p[1] - q[1]),
          out: true,
          go: 1,
        };
      },
      still = (p, from, k) => ({
        x: p[0] + 1.4 * Math.sin(day * 190 + k),
        z: p[1] + 1.4 * Math.sin(day * 143 + k * 2),
        yaw: Math.atan2(from[0] - p[0], from[1] - p[1]) + 0.5 * Math.sin(day * 97 + k),
        out: true,
        go: 0,
      });
    return part < t1
      ? row(end, A, t0, t1)
      : part < t2
        ? still(A, end, o.k)
        : part < t3
          ? row(A, B, t2, t3)
          : part < t4
            ? still(B, A, o.k + 3)
            : row(B, end, t4, t5);
  }
  // From the chimneys of those who are in, and from the others a little, because a fire is kept in.
  #smoke() {
    const t = this.stage.U.uTime.value,
      l = this.near4;
    for (const p of this.homes.puffs) {
      const e = l?.[Math.floor(p.i / 7)];
      if (!e) {
        p.thick = 0;
        p.y = -999;
        continue;
      }
      const q = (e.end ?? e.stack).pipe,
        stack = e.o.kind === 'coal', // seen above the trees from a long way off, and never out
        [X, Z] = e.to(q[0], q[2]),
        u = (t * 0.045 + (p.i % 7) / 7) % 1;
      p.x = X + 9 * u * u + 0.4 * Math.sin(p.i * 2 + u * 5);
      p.z = Z + 4 * u * u;
      p.y = e.o.y + q[1] + u * (stack ? 25 : 11);
      p.w = 0.4 + u * (stack ? 8 : 3);
      p.h = 0.5 + u * (stack ? 8 : 2.4);
      p.thick = (stack ? 0.95 : e.home ? 0.5 : 0.16) * smooth(0, 0.1, u) * (1 - u);
    }
  }
  update(dt, { day, playing, calm, v }) {
    this.over.update(dt, { calm });
    this.watering.update(dt, { day, calm, v });
    const t = this.stage.U.uTime.value,
      { eye } = this,
      all = [...this.lone.values()].sort(
        (a, b) => Math.hypot(a.o.x - eye.x, a.o.z - eye.z) - Math.hypot(b.o.x - eye.x, b.o.z - eye.z),
      );
    this.near4 = [...(this.g.wayside?.chimneys(eye) ?? []), ...all.filter(e => (e.end ?? e.stack).pipe)].slice(0, 4); // prettier-ignore
    this.#turn(dt, day, all);
    this.commons.update(dt, day);
    this.customs.update(this.g.date(), eye);
    let n = 0;
    const show = (x, z, y, yaw, kind, k) => {
      const b = this.boats[n++];
      if (!b) return;
      b.own = kind === 2;
      b.at.x = x;
      b.at.z = z;
      b.at.y = y + 0.03 * Math.sin(t * 1.1 + k);
      b.on.forEach((m, i) => {
        m.visible = i === kind;
        m.rotation.set(
          0.018 * Math.sin(t * 0.9 + k),
          yaw + 0.03 * Math.sin(t * 0.31 + k),
          0.03 * Math.sin(t * 1.3 + k * 2),
        );
      });
    };
    for (const e of all)
      if (e.o.kind === 'fish') {
        const b = (e.boat = this.boatAt(e, day)),
          y = e.o.level + 0.01;
        if (b) {
          b.y = y;
          show(b.x, b.z, y, b.yaw, b.bare ? 2 : b.out ? 0 : 1, e.o.k % 7);
        }
        if (!b?.bare && hash(e.o.k, 1, 1522) < 0.6) {
          const [x, z] = e.to(e.end.x - 1.6, e.end.z + 3.4);
          show(x, z, y, e.o.yaw + Math.PI + 0.12, 1, (e.o.k % 5) + 2);
        }
      }
    for (; n < this.boats.length; n++) {
      this.boats[n].at.y = -999;
      for (const m of this.boats[n].on) m.visible = false;
    }
    this.g.healing?.update(dt);
    this.g.surgeons?.update(dt);
    this.g.churchyard?.update(dt);
    this.g.feastday?.update(dt);
    this.g.fields?.update(dt);
    this.g.fallen?.update(dt);
    this.g.clearing?.update(dt);
    this.g.lying?.update(dt > 0);
    this.g.wayside?.update(dt, this.g.st, playing);
    this.loners.update(dt, day, this.g.st, playing);
    this.lads.update(dt, day);
    this.homes.update(
      dt,
      day,
      [],
      [
        ...this.lads.lit,
        ...this.#lit(day),
        ...this.loners.gatefolk.lit(day),
        ...(this.g.churchyard?.lit(day) ?? []),
        ...(this.g.feastday?.lit(day) ?? []),
        ...(this.g.wayside?.lit(day) ?? []),
        ...(this.g.schools?.lit() ?? []),
        ...(this.g.sea?.harbour.lit(day) ?? []),
      ],
      { x: 0.5, y: 0.2 },
    );
  }
  // Light in the windows of those who are still up.
  #lit(day) {
    const part = day % 1,
      l = [];
    if (part < 0.6 || part > 0.86) return l;
    for (const e of this.near4 ?? [])
      if (e.o.kind === 'coal') {
        const [x, z] = e.to(...e.stack.fireAt);
        l.push({ x, y: e.o.y + 0.3, z });
      } else if (e.home) {
        const q = e.end ?? e.stack,
          [x, z] = e.to(q.half * 0.5, -q.deep - 0.4);
        l.push({ x, y: e.o.y + 1.1, z });
      }
    return l;
  }
  amount(v) {
    this.things.amount = this.habitats.things.amount = 0.35 + 0.65 * v;
  }
}
