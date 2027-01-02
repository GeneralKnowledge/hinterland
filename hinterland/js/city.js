// The great cities, Meridian at the edge of the sand and Hartholm in the forest, each on a plan of its own (cities.js) and each with about a thousand
// people in it. None of them is
// simulated from day to day as villagers are (base/world.js): where each one is follows from who they are and what hour it is, so a thousand
// cost less than one village, and only what has been done to them is remembered. Those near by are full people (base/people.js) who talk,
// flee and fight; the rest are drawn by a Throng (base/crowd.js).
// Everything in it is given as x and z in metres from its middle, and whoever looks for something asks the plan for it by its kind: nothing here knows
// where the market is. A third number h with a place is how high it is above the ground there.
import { Part } from './part.js';
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { Homes, IRON } from 'base/homes.js';
import { TOUCH } from 'base/stage.js';
import { People } from 'base/people.js';
import { Throng, GEAR, WEAR } from 'base/crowd.js';
import { Suited, NEAR } from 'base/suited.js';
import { bearing } from 'base/world.js';
import { hash, lerp } from 'base/random.js';
import { blood, stature } from 'base/stature.js';
import { CITIES } from './lands.js';
import { Minds } from './minds.js';
import { cities, within } from './cities.js';
import { SWORD, SPEAR } from 'base/arms.js';
import { arm } from './wares.js';
import { USES } from 'base/uses.js';
import { habit } from 'base/moves.js';
import { StreetLife } from './street/street.js';
import { Quarter } from './quarter.js';
import { Minster } from './minster.js';
import { Funerals, FARS, GUESTS } from './funerals.js';
import { Places } from './places.js';
import { Clubs } from './clubs.js';
import { PitHouse } from './pit.js';
import { KEEPER } from 'base/pigeons.js';
import { atWork } from 'base/trades.js';
import { Keeper } from './pigeons.js';
import { Feeders } from './feeders.js';
import { DESKS, WEARS } from './desks.js';
import { PublicHouses } from './offices.js';
import { Hall, COURT } from './court.js';
import { Yoke } from './yoke.js';
import { Garrison } from './garrison.js';
import { Panic, onlooker } from './panic.js';
import { PEOPLE, Thousand, jobOf, lodgings } from './thousand.js';
import { Rampart } from './rampart.js';
import { AGE } from './fabric.js';
import { taken, pack, unpack } from './districts.js';
import { crooked, rough } from 'base/handmade.js';
import { raising, court, THRONE } from './greats.js';
import { fill } from './gaps.js';
import { brook } from './brook.js';
import { inOne, inTown, banded } from 'base/clothes.js';
import { Bondfolk } from './bondfolk.js';
import { halfOf } from 'base/townfill.js';
import { along as onto, long as length } from 'base/townplan.js';
import { streets } from './streets.js';
import { spare } from 'base/spare.js';
import { CityDay } from './cityday.js';
import { reason } from './crowdreasons.js';
import { says } from 'base/ordinary.js';
import { Bearers } from './bearers.js';
import { Barracks } from './barracks.js';
import { Clerks } from './clerks.js';
import { CrewLife } from './crewlife.js';
import { Urchins } from './urchins.js';

const BALL = new THREE.Sphere(),
  TAU = Math.PI * 2,
  FOLK = 'city',
  { hypot, atan2, sin, cos, floor, round, min, max, abs, PI } = Math;
// What sets one apart from the other. gable: pitched roofs. first: what is said about the place itself.
const KINDS = {
  meridian: {
    name: 'Meridian',
    def: { name: 'the Throne of Meridian', throne: true, wants: { rule: 1 }, arms: 0.9, dye: 13, sign: 4 },
    daub: 0xc9a77c,
    old: 0xc2a87c,
    dyes: [0, 2, 3, 4, 6, 7, 9, 11, 12, 13],
    sand: true, // what the wind leaves along the walls
    look: 500,
    rival: 'Hartholm',
  },
  hartholm: {
    name: 'Hartholm',
    def: {
      name: 'the Commons of Hartholm',
      commons: true,
      wants: { free: 1, rule: 0.2 },
      arms: 0.75,
      dye: 2,
      sign: 6,
    },
    daub: 0xcfc3a4,
    old: 0x8f8e84,
    dyes: [0, 1, 2, 7, 9, 10, 11, 12, 14, 5],
    gable: true,
    look: 900,
    rival: 'Meridian',
    minster: true, // its church is a cathedral (minster.js)
  },
};
// The street whose people are somebody, each with a trade, coin and a door (street/rules.js): from which gate, and how many metres of it.
const LIVED = { gate: 0, from: 8, to: 205 };

const NOWHERE = { L: [], long: 0 };

// ------------------------------------------------------------------ building it
// What is not a house: the great buildings, the houses of work, the market and what stands about. thing(x, z, yaw, y, make, o) puts one there. Yields
// between them so that a frame is never held up.
function* build(city) {
  const { things: list, site, kind, at: CITY } = city,
    S = Array.from({ length: 4 }, () => ({ near: new Mason(0.5), fine: new Mason(0.3) })),
    great = new Mason(0.7),
    stalls = { near: new Mason(0.5), fine: new Mason(0.3) }; // on their own: they are cleared away for a great day
  const thing = (x, z, yaw, y, make, o = {}) => {
    const b = new Mason(hash(list.length, 1, 944)),
      small = new Mason(0.6),
      part = o.stall ? stalls : S[(x > 0) + 2 * (z > 0)];
    if (o.fine)
      for (const how of ['block', 'hex']) {
        const real = b[how];
        b[how] = (...p) => {
          const m = p.at(-1);
          if (m?.solid === false && !m.big) small[how](...p);
          else real.apply(b, p);
          return b;
        };
      }
    const got = o.askew
        ? crooked(small, o.askew, () => crooked(b, o.askew, make))
        : o.rough
          ? rough(small, o.rough, () => rough(b, o.rough, make, 0.028), 0.028)
          : make(b, small),
      d = { x: CITY.x + x, z: CITY.z + z, y: CITY.y + y, yaw },
      c = cos(yaw),
      s = sin(yaw);
    for (const [m, g] of [
      [b, o.great ? great : part.near],
      [small, part.fine],
    ]) {
      for (let i = 0; i < m.p.length; i += 3) {
        const u = m.p[i],
          w = m.p[i + 2],
          n = m.n[i],
          e = m.n[i + 2];
        g.p.push(x + u * c + w * s, y + m.p[i + 1], z - u * s + w * c);
        g.n.push(n * c + e * s, m.n[i + 1], -n * s + e * c);
      }
      for (const v of m.f) g.f.push(v);
      for (const v of m.m) g.m.push(v);
    }
    let R = 0;
    for (const h of b.solids)
      for (const a of [h.lo[0], h.hi[0]]) for (const c of [h.lo[2], h.hi[2]]) R = max(R, hypot(a, c));
    if (b.solids.length) list.push({ d, solids: b.solids, rooms: [], R, reach: R, stall: o.stall });
    return got;
  };
  city.ruled = city.g.st.seed; // who lived in the great buildings depends on the world
  for (const p of site.places) {
    if (!(p.kind in RAISED) || (p.kind === 'church' && kind.minster)) continue;
    thing(p.x, p.z, p.yaw, p.y, raising(p.kind, p, { seed: city.ruled, city: city.name, dry: !!kind.sand, flag: kind.def.dye, sign: kind.def.sign }), { great: RAISED[p.kind] }); // prettier-ignore
    yield;
  }
  city.places.raise(thing, list);
  city.clubs.raise(thing, list);
  city.pit.raise(thing, list);
  yield;
  // the market: nobody has told anybody where to stand, but nobody stands where the carts come through
  city.stalls.forEach((s, i) => {
    if (s.gap) return;
    const make = (b, f) => fill(b, f, { kind: 'stall', wide: 3, deep: 3.4 }, { k: 7000 + i + kind.look, dyes: kind.dyes }); // prettier-ignore
    thing(s.x, s.z, s.yaw, site.y(s.x, s.z), make, { stall: true });
  });
  yield;
  const stand = streets({ thing, site, kind });
  yield;
  if (site.brook) brook(city, thing);
  return { sectors: S, great, stand, stalls };
}
const RAISED = { seat: true, church: true, armoury: false, granary: false, brewhouse: false };
// Where things are sold: [{ x, z, yaw (it looks that way), gap }]. The market first, then whoever has set up in a gap between two houses.
function selling({ plan, fill: { gaps }, from }, look) {
  const M = plan.place('market'),
    l = [],
    ways = plan.ways.filter(w => w.kind !== 'lane'),
    clear = (x, z) => ways.every(w => away(w.pts, x, z) > (w.kind === 'road' ? 3.4 : 2.6));
  const R = hypot(M.wide, M.deep) / 2;
  for (let i = 0; i < 700 && l.length < 46; i++) {
    const a = hash(i, 1, look + 7) * TAU,
      r = R * Math.sqrt(hash(i, 2, look + 7)),
      x = M.x + cos(a) * r,
      z = M.z + sin(a) * r;
    if (!within(M.out, x, z) || away([...M.out, M.out[0]], x, z) < 1.6 || !clear(x, z)) continue;
    // an open place in the middle of it, where people stand about
    if (hypot(x - M.x, z - M.z) < 4.6 || l.some(s => hypot(s.x - x, s.z - z) < 4.3)) continue;
    l.push({ x, z, yaw: atan2(M.x - x, M.z - z) + 0.9 * (hash(i, 3, look + 7) - 0.5) });
  }
  for (const g of gaps)
    if (g.kind === 'stall' || g.kind === 'booth') l.push({ x: g.x, z: g.z, yaw: g.yaw, gap: g });
  // Where the wagons stopped before a gate, people went on selling when the gate had long been moved further out: a small market before the old one.
  for (const [n, o] of small(plan).entries())
    for (let i = 0, had = l.length; i < 300 && l.length < had + (o.wide * o.deep) / 22; i++) {
      const k = q => hash(i, q + 10 * n, look + 19),
        u = (k(4) - 0.5) * (o.wide - 2.6),
        v = (k(5) - 0.5) * (o.deep - 2.6),
        [x, z] = from(o, u, v);
      if (hypot(u, v) < 2.6 || !plan.ways.every(w => away(w.pts, x, z) > (w.kind === 'road' ? 4.6 : 2.4))) continue; // prettier-ignore
      if (l.some(s => hypot(s.x - x, s.z - z) < 4.1)) continue;
      l.push({ x, z, yaw: atan2(o.x - x, o.z - z) + 0.9 * (k(6) - 0.5), of: o });
    }
  return l;
}
const small = plan => (plan.districts ?? []).flatMap(d => d.open);
const away = (pts, x, z) => {
  let d = 1e9;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      u = pts[i][0] - a[0],
      v = pts[i][1] - a[1],
      t = min(1, max(0, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1)));
    d = min(d, hypot(x - a[0] - u * t, z - a[1] - v * t));
  }
  return d;
};

// ------------------------------------------------------------------ who lives there
const A = [
    'Ser',
    'Mar',
    'Il',
    'Dav',
    'Oth',
    'Cal',
    'Ven',
    'Tam',
    'Ros',
    'Hel',
    'Bas',
    'Nur',
    'Per',
    'Lio',
    'Ang',
    'Zev',
  ],
  B = ['ana', 'ek', 'is', 'ou', 'eth', 'ian', 'or', 'a', 'ina', 'us', 'el', 'ara', 'im', 'ede'];
const SAY = {
  guard: [
    'Keep to the right on the ramps.',
    'Nine hundred and some behind these walls, and every one of them has lost something.',
    'If you mean trouble, mean it somewhere else.',
    'We shut the gate on people we know. We do not shut it on people we do not.',
  ],
  trader: [
    "Everything here came down the King's Road on somebody's back.",
    'You can look. Looking has been free since spring.',
    'Iron from the ruins? I do not ask, and it does not say.',
  ],
  maker: [
    'Third ring today that will not sit straight.',
    'They want it by dark. They always want it by dark.',
    'My mother cut the stones on the second ramp. Look for a small bird.',
  ],
  faithful: [
    'I come up here to put things down.',
    'You can hear the whole city from here, if you stop talking.',
  ],
  carrier: [
    'Mind your back!',
    'Up the ramp loaded, down the ramp empty. Twelve times.',
    'Outer street to the granary. You get to know the cobbles.',
  ],
  child: [
    'I can get to the top without going through a gate. I will not say how.',
    'Is it true there are trees that go on for ever?',
    'You have sand in your hair.',
  ],
  townsman: [
    'You will want the market. It is up one ramp and round.',
    'My window looks at the wall. I have learned to like the wall.',
    'There are more of us every year. Nobody is ever seen arriving.',
    'Quiet, the outer street. That is why I live there.',
    'If you are friendly with the Takers, do not say so here.',
  ],
};
const MORE = {
  meridian: {
    faithful: [
      'At noon the sun stands inside the ring. Some days.',
      'It was here when they dug the first well. We only built the rest around it.',
      'Nobody knows who made the ring. Everybody will tell you.',
    ],
    townsman: ['They say Hartholm would have our gates off, if it could agree who goes first.'],
    trader: ['The forest sends honey, the desert sends salt, and I stand in the middle.'],
  },
  hartholm: {
    faithful: [
      'We put the ring up because Meridian has one. Do not tell anybody I said so.',
      'The bell is for the ones still in the trees after dark.',
    ],
    townsman: [
      'Nobody rules here. It takes a great many meetings.',
      'Meridian counts its people. We just have dinner.',
    ],
    trader: ['Timber, honey, iron. The sand has none of it and pays for all of it.'],
    guard: ['Nobody gave me this spear. We drew lots.'],
  },
};
const CLIPS = [
  'idle-a',
  'idle-subtle',
  'idle-foldarms',
  'idle-talking',
  'idle-listening',
  'walk',
  'walk-relaxed',
  'walk-female',
  'walk-formal',
  'walk-carry',
  'walk-injured',
  'jog',
  'sprint',
  'sitting-idle',
  'sitting-talking',
  'hammering',
  'fixing-kneeling',
  'sit-ground-idle',
  'pray',
  'clapping',
  'drumming',
  'guitar-playing',
  'dance-simple',
  'singing',
  'farm-watering',
  'shovel-dig',
  ...FARS, // what those do who mourn (funerals.js)
];
export const SLOT = 0.06;
const FAR_OFF = 50; // metres: nobody sees there whether a step is a tenth of a second old
const FAR = 1.15; // how much faster than they like people go on a long way
// Each one: { p, tall, home (a door), job, spot(k) } where a spot is { x, z, h, act, yaw, gear, in, via }.
// dice(i): what each is made with, who(i): { name, age, sex, hues, stock } as it is known (thousand.js).
export function* settle(homes, kind, dice, who = () => ({})) {
  const l = [];
  for (let i = 0; i < PEOPLE; i++) {
    l.push(one(i, homes[i], kind, dice?.(i), who(i)));
    if (i % 250 === 249) yield;
  }
  return l;
}
export const called = q => A[Math.floor(q(5) * A.length)] + B[Math.floor(q(6) * B.length)];
function one(i, home, { dyes, look, def }, q, { name, age, sex, hues, stock = 0 }) {
  const born = n => hash(i + look, n, 946), // whoever comes after somebody has their bed, too
    job = jobOf(i),
    child = job === 'child';
  q ??= born;
  return {
    i,
    job,
    home,
    q,
    gear: GEAR.none,
    pace: (child ? 1.7 : 1.2) + 0.35 * q(4),
    role: ROLES[i],
    p: {
      id: i + 1,
      name: name ?? called(q),
      folk: FOLK,
      job: job === 'guard' ? 'guard' : 'townsman',
      trade: child ? 'child' : job,
      ...(WEARS[i] && { office: WEARS[i] }),
      home: 'city',
      health: 1,
      bold: job === 'guard' ? 1 : 0.2 * q(7),
      born: -(age ?? (child ? 9 : 30 + 30 * q(8))),
      ...(sex !== undefined && { sex }),
      dye: job === 'guard' ? def.dye : job === 'faithful' ? 5 : dyes[Math.floor(q(2) * dyes.length)],
      grudge: {},
      parents: [],
      grows: blood(
        i + look + (q === born ? 0 : Math.floor(1e5 * q(12))),
        [1e5, 2e5].map(n => blood(n + stock)),
      ), // one household, one family
      hues,
      thin: job === 'guard' ? 0 : Math.max(0, 0.7 * q(11) - 0.35),
    },
    k: NaN,
    way: null,
    tone: q(9),
    hood: job === 'faithful' ? 1 : WEARS[i] ? 0 : +(q(10) < 0.25),
  };
}
// Who has work of their own by the clock (cityday.js). Children who fetched water in the morning do something else afterwards.
const working = city => {
  const water = new Bearers(city);
  city.feeders = new Feeders(city);
  city.crewlife = new CrewLife(city);
  return [
    new Clerks(city),
    new Barracks(city),
    city.crewlife,
    new Barracks(city),
    water,
    city.feeders,
    new Urchins(city, (m, D) => water.has(m, D)?.[0].till),
  ];
};
const at = (x, z, act, o = {}) => ({ x, z, act, yaw: undefined, gear: GEAR.none, ...o });
// Somebody at a place of the plan: u, v in its own frame, looking away from it unless told otherwise.
const by = (site, p, u, v, act, o = {}) => at(...site.from(p, u, v), act, { yaw: p.yaw + PI, ...o });
const STANDS = ['idle-a', 'idle-subtle', 'idle-foldarms', 'idle-listening'];
// Where somebody is during one stretch of the day.
function spot(m, k, city, from) {
  const goes = city.funerals?.spot(m, from ?? k * SLOT) ?? city.funerals?.listens(m, k);
  if (goes) return at(goes.x, goes.z, goes.act, goes);
  // whoever belongs to the house that keeps fighters is not met in the streets; and when its gate is open, some have gone there to look
  if (m.home && city.g?.schools?.holds(city, m.i, ((k * SLOT) % 1 + 1) % 1)) return at(m.home.x, m.home.z, 'in', { in: true, via: m.home.via, h: m.home.h, home: m.home }); // prettier-ignore
  const own = city.yoke.spot(m, k, (((k * SLOT) % 1) + 1) % 1, from ?? k * SLOT, at) ?? city.hours.spot(m, k);
  if (own) return own;
  if (m.role) return office(m, k, city);
  if (m.round) return aloft(m, k, city);
  const { site, places } = city,
    part = (((k * SLOT) % 1) + 1) % 1,
    work =
      places.spot(m, k, part, from) ??
      city.clubs.spot(m, k, part) ??
      city.pit.spot(m, k, part) ??
      city.pigeons.spot(m, k, part) ??
      city.offices.spot(m, k, part, at) ??
      city.minster?.spot(m, from ?? k * SLOT, SLOT) ??
      city.hall.row(m, part, at);
  if (work) return work;
  const { q, home, job, i } = m,
    h = n => hash(i, k, 950 + n),
    night = part > 0.68 && part < 0.965;
  if (job === 'guard') {
    if (i < 32) {
      // at the gates: the first eight at the first, and so on; where there are fewer gates than that, further in
      const G = site.gates,
        n = i >> 3,
        g = G[n % G.length],
        deep = floor(n / G.length) * 11,
        j = i & 7,
        s = j & 1 ? 1 : -1,
        row = j >> 1,
        out = row < 2 && !deep,
        v = out ? 8.5 : [-6, -9, -8, -14][row] - deep,
        u = s * (out ? [3.2, 6.2][row] : g.half - 0.3 - 0.4 * (row === 2));
      const [x, z] = out ? g.at(v, u) : (m.inner ??= city.beside(...g.at(v, u)));
      return at(x, z, 'idle-a', {
        yaw: g.yaw + PI + 0.25 * s * (out ? 1 : -1),
        gear: GEAR.spear,
        post: n % G.length,
        // they stay at their post, and if they ever leave it, go through the gate and not through its tower
        via: (m.gateway ??= out ? [g.at(-6, s * 2.2), g.at(7, s * 2.2)] : [[x, z]]),
      });
    }
    if (i < 64) {
      const p = city.posts[(i - 32) % city.posts.length];
      return at(p.x, p.z, 'idle-a', { yaw: p.yaw + PI, gear: GEAR.spear, via: p.via });
    }
    const p = site.net.stroll(...city.wide[(i * 7 + k * (i & 1 ? 1 : -1) + 900000) % city.wide.length], 0, h);
    return at(p.x, p.z, 'idle-a', { gear: GEAR.spear, march: true }); // round and round
  }
  if ((night && h(0) < 0.93) || h(1) < 0.1)
    return at(home.x, home.z, 'in', { in: true, via: home.via, h: home.h, home, what: 'home' });
  const given = city.bonds.spot(m, k, part, at);
  if (given) return given;
  const stand = STANDS[floor(h(3) * 4)],
    // somewhere about the streets, so many turns from a door
    about = (d, n, o = 10, pick = h) => {
      const f = d.via?.[0] ?? [d.x, d.z],
        p = site.net.stroll(f[0], f[1], n, e => pick(o + e)),
        s = (pick(o + n) - 0.5) * 1.6 * max(0, p.half - 0.4);
      return { ...p, x: p.x + p.dz * s, z: p.z - p.dx * s };
    };
  if (job === 'trader') {
    const l = city.stalls.length ? city.stalls : city.open.stalls,
      s = l[(i * 5) % l.length],
      v = s.gap?.kind === 'booth' ? s.gap.deep / 2 + 0.75 : s.gap ? max(-s.gap.deep / 2 + 1.3, s.gap.deep / 2 - 0.9) - 0.85 : -0.05, // prettier-ignore
      u = s.gap?.kind === 'booth' ? s.gap.wide / 2 - 0.3 : (q(12) - 0.5) * 1.2;
    return by(site, s, u, v, h(4) < 0.4 ? 'idle-talking' : stand, { what: 'trade' });
  }
  if (job === 'maker') {
    if (h(4) < 0.25) return { ...city.crowd(h), what: 'market' };
    const shop = m.shop ?? home,
      trade = city.thousand.shops.craft(i) ?? 'weaver', // (shops.js)
      [x, z] = (shop.bench ??= city.beside(...(shop.by ?? shop.via?.[0] ?? site.from(shop, 1.6, 0.2)), shop));
    return at(x, z, atWork(trade, h(8)), { gear: GEAR.none, yaw: h(6) * TAU, via: shop.by ? shop.via : undefined, what: 'trade' }); // prettier-ignore
  }
  if (job === 'faithful') {
    const p = city.holy[i % city.holy.length];
    if (h(4) < 0.7)
      return at(p.x, p.z, ['pray', 'pray', 'sit-ground-idle', 'singing'][floor(h(5) * 4)], {
        yaw: p.yaw,
        what: 'holy',
      });
    const o = about({ x: p.x, z: p.z }, 5);
    return at(o.x, o.z, stand, { yaw: h(7) * TAU, what: 'about' });
  }
  if (job === 'carrier') {
    // three stretches to bring it from a gate, for it is a long way, and three to go back
    const on = (((k + i) % 6) + 6) % 6 < 3,
      brings = on ? ['sack', 'sack', 'armful', 'hamper'][i % 4] : undefined;
    if (!on && h(9) < 0.2) return { ...city.crowd(h), act: 'interact', gear: GEAR.basket, what: 'market' };
    const p = on ? site.place('granary') : null,
      g = site.gates[i % site.gates.length],
      [x, z] = p ? site.from(p, (h(5) - 0.5) * 5, p.deep / 2 + 0.6) : g.at(-16 - 14 * h(5), (h(6) - 0.5) * 4);
    return at(x, z, p ? 'interact' : 'idle-subtle', {
      gear: on ? GEAR.none : GEAR.basket,
      brings,
      what: on ? 'load' : 'empty',
    });
  }
  if (job === 'child') {
    const o = about(home, 3 + floor(6 * h(5)));
    return at(o.x, o.z, h(7) < 0.3 ? 'sit-ground-idle' : h(7) < 0.5 ? 'dance-simple' : 'idle-subtle', {
      yaw: h(8) * TAU,
      what: 'about',
    });
  }
  // At noon many eat what they have beside their door, and when it gets cool they sit there and talk. The market is fullest in the morning.
  const noon = part > 0.29 && part < 0.36,
    late = part > 0.52 && part < 0.68;
  if (!(m.nth > 1) && ((noon && h(12) < 0.36) || (late && h(12) < 0.42))) {
    const [x, z] = home.by ?? home.via?.[0] ?? site.from(home, 1.4, 0.9),
      s = m.nth & 1 ? 0.55 : -0.55; // there is room for two
    return at(x + s * cos(home.yaw) + 0.8 * sin(home.yaw), z - s * sin(home.yaw) + 0.8 * cos(home.yaw), noon ? 'munch' : h(13) < 0.5 ? 'sit-ground-idle' : 'idle-talking', { yaw: home.yaw + PI + 0.5 * s, what: noon ? 'noon' : 'late' }); // prettier-ignore
  }
  if (part > 0.03 && part < 0.2 && h(12) < 0.25) return { ...city.crowd(h), what: 'market' };
  // two by two, talking; round the players on the market; or just about
  const w = hash(i >> 1, k, 954); // the two of a pair do the same sort of thing, or one of them would talk to nobody
  if (w < 0.34) {
    const c = i >> 1,
      s = i & 1 ? 1 : -1,
      o = about((i & 1 && m.pair) || home, 8 + floor(24 * hash(c, k, 961)), 962, n => hash(c, k, n));
    return at(o.x + s * 0.5 * o.dx, o.z + s * 0.5 * o.dz, (i + floor(k)) & 1 ? 'idle-talking' : 'idle-listening', { yaw: atan2(s * o.dx, s * o.dz), what: 'talks' }); // prettier-ignore
  }
  if (w < 0.5) {
    const c = city.squares[floor(q(14) * city.squares.length)],
      j = i % 40,
      play = j < 3,
      ring = 2.3 + 1.5 * h(5) + (j > 20 ? 1.2 : 0),
      b = play ? j * 2.1 : h(6) * TAU,
      r = play ? 0.9 : ring,
      x = c.x + cos(b) * r,
      z = c.z + sin(b) * r;
    if (city.quarter.over(x, z)) return { ...city.crowd(h), what: 'market' };
    return at(x, z, play ? ['drumming', 'guitar-playing', 'singing'][j] : h(7) < 0.3 ? 'dance-simple' : h(7) < 0.65 ? 'clapping' : 'idle-listening', { yaw: play ? atan2(-cos(b), -sin(b)) : atan2(cos(b), sin(b)), what: play ? 'plays' : 'music' }); // prettier-ignore
  }
  if (w < 0.64) return { ...city.crowd(h), what: 'market' };
  const o = about(home, 6 + floor(34 * h(8)));
  return at(o.x, o.z, h(3) < 0.15 ? 'sit-ground-idle' : stand, { yaw: h(5) * TAU, what: 'about' });
}
// Guards on the wall: half of them walk from tower to tower, the others stand where they can see something, looking out.
function aloft(m, k, { site }) {
  const { round: w, i } = m,
    stands = i % 8 < 4,
    n = w.length - 1,
    u = stands
      ? // most of those who stand do it near a gate, where somebody may come
        hash(i, 7, 966) < 0.7
        ? abs(+(hash(i, 8, 966) < 0.5) - 0.02 - 0.05 * hash(i, floor(k / 4), 966))
        : hash(i, floor(k / 4), 966)
      : (k + (i >> 2)) & 1
        ? 0.03 + 0.1 * m.q(23)
        : 0.97 - 0.1 * m.q(23),
    j = round(u * n),
    a = w[max(0, j - 1)],
    b = w[min(n, j + 1)],
    l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
    [x, z] = w[j],
    out = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l],
    s = site.plan.inside(x + out[0] * 6, z + out[1] * 6) ? -1 : 1;
  return at(x, z, stands ? 'idle-a' : 'idle-listening', {
    yaw: atan2(-out[0] * s, -out[1] * s),
    gear: GEAR.bow,
    j,
  });
}
// Along the wall from one place on it to another.
const between = (w, A, B) => {
  const l = w.slice(min(A.j, B.j), max(A.j, B.j) + 1);
  return A.j > B.j ? l.reverse() : l;
};
// The legs of a way through some points: [x, z, x, z, how far along it begins, how long it is, h, h].
// Only so many metres of a way, and where that ends.
function cut(way, d) {
  const { L } = way;
  let i = 0;
  while (i < L.length - 1 && d > L[i + 1][4]) i++;
  const [x0, z0, x1, z1, s, , h0, h1] = L[i],
    u = min(1, (d - s) / L[i][5]),
    to = [lerp(x0, x1, u), lerp(z0, z1, u), lerp(h0, h1, u)];
  L.length = i + 1;
  L[i] = [x0, z0, to[0], to[1], s, d - s || 0.01, h0, to[2]];
  way.long = d;
  return to;
}
export function along(W) {
  const L = [];
  let d = 0;
  for (let i = 1; i < W.length; i++) {
    const p = W[i - 1],
      q = W[i],
      e = hypot(q[0] - p[0], q[1] - p[1], (q[2] ?? 0) - (p[2] ?? 0));
    if (e < 0.01) continue;
    L.push([p[0], p[1], q[0], q[1], d, e, p[2] ?? 0, q[2] ?? 0]);
    d += e;
  }
  return { L, long: d };
}
// Who rules, who leads the guards, and those who stand by them: the last few of the thousand. By day the ruler sits before the seat and walks about in the
// court there; the commander keeps to the armoury.
const PILE = 9; // so many can get at one
const ROLES = { 999: 'ruler', 998: 'commander', 983: 'preacher' };
for (const i in COURT) ROLES[i] = COURT[i].role; // the ministers (court.js)
for (let i = 0; i < 4; i++) {
  ROLES[990 + i] = 'by the ruler';
  ROLES[994 + i] = 'by the armoury';
}
function office(m, k, city) {
  if (m.i in COURT) return Hall.spot(m, k, SLOT, at, city);
  if (m.role === 'preacher') return city.funerals.preaches(m, k, at);
  const { site } = city,
    part = (((k * SLOT) % 1) + 1) % 1,
    night = part > 0.66 && part < 0.97,
    j = m.i & 1 ? 1 : -1,
    back = m.i % 4 > 1,
    guard = { gear: GEAR.spear },
    S = site.place('seat'),
    A = site.place('armoury'),
    T = court(S).throne,
    walks = part > 0.3 && part < 0.5 ? (floor(k) % 3) - 1 : 0, // to one side of the court or the other
    u = walks * S.wide * 0.3,
    before = { via: [site.from(S, 0, S.deep / 2 + 0.8)], place: 'seat' },
    bare = { gear: -1 }; // others carry the spears
  if (m.role === 'ruler')
    return night
      ? by(site, S, 0, T - 1.4, 'in', { in: true, ...before })
      : by(site, S, u, walks ? T + 2 : T, walks ? 'idle-foldarms' : 'sitting-idle', { seat: !walks && THRONE, ...before, ...bare }); // prettier-ignore
  if (m.role === 'by the ruler')
    return by(site, S, u + j * (back ? 3.4 : 2.3), T + (back ? -1.4 : 0.9) + (walks ? 1.6 : 0), 'idle-a', { ...before, ...guard }); // prettier-ignore
  if (m.role === 'commander')
    return night
      ? by(site, A, 0, A.deep / 2 - 2, 'in', { in: true })
      : k % 3 === 0
        ? by(site, S, S.wide * 0.32, S.deep / 2 - 1, 'idle-foldarms', { ...before, gear: GEAR.sword })
        : by(site, A, 1.6, A.deep / 2 - 0.9, 'idle-foldarms', { gear: GEAR.sword });
  return by(site, A, j * (back ? A.wide * 0.42 : 2.5), A.deep / 2 - (back ? 0.4 : 1.3), night && back ? 'in' : 'idle-a', { in: night && back, ...guard }); // prettier-ignore
}

export class City extends Part {
  constructor(g, { day, id }) {
    super();
    this.at = CITIES.find(c => c.id === id);
    this.kind = KINDS[id];
    this.def = { kin: 'human', first: [], ...this.kind.def };
    this.g = g;
    this.secs = day;
    this.name = id;
    this.title = this.kind.name;
    this.site = cities[id];
    this.thousand = new Thousand({
      name: id,
      look: this.kind.look,
      sand: this.kind.sand,
      called,
      trade: () => this.trade,
    });
    this.thousand.onNew = i => this.#another(i);
    this.thousand.onDead = i => this.folk?.[i] && (this.folk[i].p.dead = true);
    this.thousand.office = i => i in ROLES;
    this.#raise();
  }
  // Everything in it, by the plan as it is now. It is all done again when the plan is another one, because it has taken in a settlement or it is another
  // world (cities.js, take()): only then, and while nobody is there.
  #raise() {
    const { at: CITY, kind, def: DEF, g, secs: day, stage: before } = this,
      stage = (this.stage = g.stage.part());
    if (before) {
      const gone = new Set();
      stage.show(before.on);
      before.show(false);
      for (const q of [before.scene, before.solid, before.shade]) {
        q.traverse(o => (o.geometry?.dispose(), gone.add(o)));
        q.removeFromParent();
      }
      for (const e of stage.placed) if (gone.has(e.object)) stage.placed.delete(e);
      this.fine = this.stand = this.boards = this.open = this.drawn = null;
    }
    this.eye = stage.eye;
    this.things = [];
    this.places = new Places(this);
    this.clubs = new Clubs(this);
    this.bonds = new Bondfolk(this);
    this.pit = new PitHouse(this);
    this.pigeons = new Keeper(this);
    this.hall = new Hall(this);
    this.yoke = new Yoke(this); // those from the wood, if they have it
    this.offices = new PublicHouses(this); // the courthouse, the hall where hands are counted, records and letters
    this.hours = new CityDay(this, { slot: SLOT, off: m => m.q(21) * SLOT, sorts: working(this) });
    this.grid = new Map();
    this.built = this.founded = false;
    this.work = null; // whatever was being built of the old one
    this.founding = null;
    this.ruled = null;
    this.folk = [];
    this.alert = 0;
    this.gates = this.site.gates.map(g => ({ ...g, way: g.at, at: null, shut: 0, want: 0, told: 0 }));
    this.#lay();
    const city = this,
      world = (this.world = {
        tag: 901 + CITIES.indexOf(CITY),
        s: {
          people: {},
          folks: { [FOLK]: { leader: null, regard: {} } },
          parties: [],
          log: [],
          marks: [],
          places: { city: { folk: FOLK, houses: 0 } },
          roads: {},
          you: {},
          hour: 0,
        },
        set: { folks: {}, sun: +!!this.kind.sand },
        at: () => [],
        abroad: () => true,
        kin: () => 'human',
        age: p => -p.born,
        def: () => DEF,
        leader: () => null,
        fighters: () => [],
        own: f => world.s.you[f] ?? 0,
        you: f => Math.min(this.g.law?.bars(this) ?? 1, Math.max(this.hunts() ? -1 : 0, Math.min(1, world.own(f) + (bearing.of?.sway(DEF) ?? 0)))), // prettier-ignore
        wrong: (f, by) => {
          if (!this.hunts()) return; // what a ruler does is put down somewhere else (base/court.js, wronged)
          world.s.you[FOLK] = Math.max(-1, Math.min(1, world.own(FOLK) + by));
          bearing.of?.done(DEF, by);
        },
        talk: (o, n) => this.#say(o, n),
        beaten: o => this.hunts() && this.#beaten(o),
        calm: () => this.places.brawling(this.g.st) || this.crewlife.brawling(this.g.st), // a blow with the fist in a tavern is nobody else's business
        // Their own ruler has struck one of them, who: a guard keeps their weapon up and gives way, and now and then one who is fighting for their life does more
        // than that. The other guards do not know what to do, and everybody else would rather be somewhere else.
        get answers() {
          if (city.hunts())
            return (o, who) => {
              if (o === who || o.p.job === 'guard') return; // as they always do
              const does = city.onlooks(o, who, { blade: true });
              return does === 'stare' ? null : { how: does === 'step in' ? 'fight' : 'flee', does };
            };
          return (o, who) =>
            o === who
              ? o.p.job === 'guard'
                ? { how: 'fight', end: 9, spares: !city.#hitsBack(o.p) }
                : { how: 'flee' }
              : o.p.job !== 'guard' && hypot(o.x - who.x, o.z - who.z) < 9
                ? { how: 'flee', end: 4 }
                : null;
        },
        strike: (p, hurt) => {
          if (this.places.brawling(this.g.st)) return (this.places.punched(p), false);
          if (this.crewlife.punched(p)) return false; // nor is one among those who stand at a corner
          if (!this.hunts()) return this.#wronged(p, hurt);
          const fresh = p.health,
            armed = p.job === 'guard';
          p.health -= hurt;
          if (fresh > 0) world.wrong(FOLK, armed ? -0.3 : -0.35);
          if (!armed && world.you(FOLK) > -0.95) bearing.of?.wicked(p.health < 0.05 ? 0.25 : 0.06);
          this.alert = 40;
          if (armed) this.garrison.worry(p.health > 0.05 ? 0.03 : 0.3);
          this.minds.struck(p, hurt, p.health <= 0.05, this.name);
          if (p.health > 0.05) {
            if (p.street) this.street.struck(p, false);
            return false;
          }
          world.wrong(FOLK, -0.4);
          p.dead = true;
          if (this.folk[p.id - 1]) this.#buried(this.folk[p.id - 1], 'you');
          if (this.folk[p.id - 1])
            this.#killed(this.folk[p.id - 1]); // others are guests
          else if (p.street) {
            this.#killed({ p, job: p.job });
            this.street.struck(p, true);
          }
          return true;
        },
      });
    this.homes = new Homes(stage, {
      homes: [{ id: 'city', x: CITY.x, y: CITY.y, z: CITY.z, world, fire: false, lamps: [] }],
      road: () => 99,
      sample: () => CITY.y,
      daub: kind.daub,
      smoke: 0,
    });
    this.homes.U.uOld.value.set(kind.old);
    this.people = new People(
      stage,
      this.homes,
      { up: (x, z) => this.up(x, z), clear: () => true, route: (a, b) => this.route(a, b) },
      { day, max: 80 },
    );
    this.people.more = (add, now) => this.#near(add, now);
    this.people.doorAt = (x, z) => this.#sill(x - CITY.x, z - CITY.z);
    // just before each picture, when it is known where the eye is
    stage.before.push(() => {
      const { eye } = this;
      if (this.built && hypot(eye.x - this.at.x, eye.z - this.at.z) < 900)
        this.quarter?.veils(eye, this.rampart.solid);
    });
    this.throng = new Throng(stage, g.stage.moves, CLIPS, {
      max: PEOPLE + GUESTS,
      clad: TOUCH ? 120 : 420,
      uFolk: this.homes.U.uFolk,
      uFire: this.homes.U.uFire,
      uBounce: this.homes.U.uBounce,
    });
    this.quarter = new Quarter(this, this.site);
    this.rampart = new Rampart(this, { site: this.site });
    this.garrison = new Garrison(this);
    this.funerals = new Funerals(this);
    // whoever is only a picture runs too
    this.panic = new Panic({
      way: (a, b) => this.path(a, b, 0.4),
      doors: () => this.doors,
      up: (x, z) => this.up(x + CITY.x, z + CITY.z),
      secs: day,
    });
    this.people.onAlarm = (w, x, z) => w === world && this.panic.scares(x - CITY.x, z - CITY.z);
    this.people.onRoused = (o, f) => o.world === this.world && this.garrison.joins(o, f);
    // an arm or a leg taken off stays off, and stays with them
    this.people.onMaimed = (o, off, by) => {
      if (o.world !== this.world || off.what === 'head') return;
      this.trade?.lives.maimed(this.mind(o.p), { what: off.what, side: off.side, how: 'a blade', by: by?.p ? this.mind(by.p) : 'you', place: this.name }); // prettier-ignore
    };
    this.people.lostBy = o => {
      if (o.world !== this.world || !this.trade) return null;
      // whoever commands the guard may have come up from the ranks, with less of them than there was (base/honours.js)
      const C = o.p === this.folk[998]?.p && this.office('commander');
      return this.trade.lives.lost(C ? this.trade.court(this.side).mind(C) : this.mind(o.p));
    };
    this.minster = kind.minster
      ? new Minster(this, { place: this.site.place('church'), names: [A, B] })
      : null;
    // Somebody has hung a lamp out every so often, more of them where more people come by.
    this.lamps = [];
    const { site } = this;
    for (const w of site.plan.ways) {
      const step = { road: 19, street: 26, lane: 44 }[w.kind],
        L = length(w.pts);
      for (
        let d = step * (0.3 + 0.4 * hash(round(L * 9), 1, 969)), i = 0;
        d < L;
        d += step * (0.8 + 0.4 * hash(i++, round(L * 9), 969))
      ) {
        const [x, z, dx, dz] = onto(w.pts, d),
          u = (i & 1 ? 1 : -1) * (halfOf(w) - 0.4);
        if (site.outside(x, z) < 1) this.lamps.push([x + dz * u, site.y(x, z) + 3.1, z - dx * u, 0.9, 0.9]);
      }
    }
    const S = site.place('seat');
    this.lamps.push([S.x, S.y + (kind.sand ? 66 : 34), S.z, 9, 2]);
    // the street of those who are somebody: they hang out their own signs
    this.along = site.street(site.founded[LIVED.gate], LIVED.from, LIVED.to);
    this.street = new StreetLife(this, { ...LIVED, along: this.along, names: [A, B] });
    this.lamps.push(...this.street.look.lamps);
  }
  // Where people have business, found in the plan once.
  #lay() {
    const { site, kind } = this,
      { plan, fill } = site,
      S = site.place('seat'),
      M = site.place('market'),
      C = site.place('church');
    this.stalls = selling(site, kind.look);
    this.dole = Hall.dole(
      site,
      this.stalls,
      (x, z) => within(M.out, x, z) && away([...M.out, M.out[0]], x, z),
    );
    // the open middle of the market, and wherever else there is room for a ring of people
    this.squares = [{ x: M.x, z: M.z }];
    for (const p of [site.founded[0].at(-26), site.founded.at(-1).at(-30)])
      this.squares.push({ x: p[0], z: p[1] });
    // where a guard stands who is not at a gate: in pairs before whatever is worth something
    this.posts = [];
    for (const [p, l] of [
      [S, [[-0.4, 0.8], [0.4, 0.8], [-0.44, -4], [0.44, -4], [-0.12, 1.4], [0.12, 1.4]]],
      [site.place('granary'), [[-0.45, 0.5], [0.45, 0.5]]],
      [C, [[-0.4, 0.8], [0.4, 0.8]]],
      [site.place('armoury'), [[-0.5, 0.9], [0.5, 0.9]]],
    ]) for (const [u, v] of l) { const [x, z] = site.from(p, u * p.wide, p.deep / 2 + v); this.posts.push({ x, z, yaw: p.yaw }); } // prettier-ignore
    for (const b of site.bridges.filter(b => b.kind === 'road')) this.posts.push({ x: b.a[0], z: b.a[1], yaw: 0 }, { x: b.b[0], z: b.b[1], yaw: PI }); // prettier-ignore
    for (let i = 0; i < 5; i++) {
      const g = (i * TAU) / 5,
        r = 0.42 * min(M.wide, M.deep);
      this.posts.push({ x: M.x + cos(g) * r, z: M.z + sin(g) * r, yaw: atan2(cos(g), sin(g)) });
    }
    // the wider ways, a place every thirty metres: for those who go round, and for whoever wants to be among people
    this.wide = plan.ways.filter(w => w.kind !== 'lane').flatMap(w => {
      const L = length(w.pts);
      return Array.from({ length: Math.ceil(L / 30) }, (_, i) => onto(w.pts, min(L, 8 + i * 30)).slice(0, 2)).filter(p => site.outside(...p) < 1);
    }); // prettier-ignore
    // before the door of the church, on its steps, and at the shrines people have put up themselves
    this.holy = [];
    for (let i = 0; i < 44; i++) {
      const u = ((i % 11) / 10 - 0.5) * (C.wide - 2) + 0.7 * (hash(i, 1, 968) - 0.5),
        v = C.deep / 2 + (kind.minster ? -7.5 + 2 * floor(i / 11) : -0.4 + 0.95 * floor(i / 11)) + 0.5 * hash(i, 2, 968); // prettier-ignore
      if (abs(u) < 1.6) continue; // the way in
      const [x, z] = site.from(C, u, v);
      this.holy.push({ x, z, yaw: C.yaw });
    }
    for (const g of fill.gaps)
      if (g.kind === 'shrine')
        for (const u of [-0.5, 0.45]) {
          const [x, z] = site.from(g, u, g.deep / 2 + 0.3);
          this.holy.push({ x, z, yaw: g.yaw });
        }
  }
  // Nobody has business where somebody has built a house since the plan was made.
  #clear() {
    const free = o => !this.quarter.over(o.x, o.z);
    this.open ??= { stalls: this.stalls, holy: this.holy, posts: this.posts };
    this.posts = this.open.posts.map(p => {
      const [x, z] = this.beside(p.x, p.z);
      return x === p.x && z === p.z ? p : { ...p, x, z };
    });
    this.stalls = this.open.stalls.filter(s => (s.gap || !this.bare) && free(s.gap ? { x: s.x + Math.sin(s.yaw), z: s.z + cos(s.yaw) } : s) && (!s.gap || this.quarter.fabric.still(s.gap))); // prettier-ignore
    this.holy = this.open.holy.filter(free);
  }
  // The stalls on the market are packed up, or stand there again.
  packs(up) {
    if (!this.built || up === !!this.bare) return;
    this.bare = up;
    for (const o of this.market) o.visible = !up;
    this.#clear();
  }
  // Where somebody stands who wants to stand there: a step or two aside if there is a house by now. or: where there is room for certain.
  beside(x, z, or = null) {
    const free = (a, b) => ![[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([u, v]) => this.quarter.over(a + u, b + v)); // prettier-ignore
    for (let r = 0; r < 5; r += 0.5)
      for (let i = 0; i < (r ? 12 : 1); i++) {
        const a = x + r * cos((i * TAU) / 12),
          b = z + r * sin((i * TAU) / 12);
        if (free(a, b)) return [a, b];
      }
    return or ? [or.x, or.z] : [x, z];
  }
  // Somewhere among the people on the market. h: what chance says.
  crowd(h) {
    const more = this.stalls.filter(s => s.of);
    if (h(35) < min(0.3, more.length * 0.022)) {
      // before one of the stalls at an old gate
      const s = more[floor(h(36) * more.length)],
        [u, v] = this.site.from(s, (h(33) - 0.5) * 2, 1.9 + 0.8 * h(37));
      return at(u, v, STANDS[floor(h(34) * 4)], { yaw: s.yaw + 0.6 * (h(32) - 0.5) });
    }
    const M = this.site.place('market'),
      a = h(31) * TAU;
    let r = hypot(M.wide, M.deep) * 0.5 * Math.sqrt(h(32));
    while (r > 1 && !within(M.out, M.x + cos(a) * r, M.z + sin(a) * r)) r *= 0.8;
    const x = M.x + cos(a) * r,
      z = M.z + sin(a) * r,
      s = this.stalls.find(s => !s.gap && hypot(s.x - x, s.z - z) < 1.9);
    if (!s) return at(x, z, STANDS[floor(h(33) * 4)], { yaw: h(34) * TAU });
    // before a stall one looks at what is on it
    const [u, v] = this.site.from(s, (h(33) - 0.5) * 1.8, 2.2);
    return at(u, v, 'idle-listening', { yaw: s.yaw });
  }
  // The way from one spot to another by the streets, for somebody who keeps to one side of them, -1 to 1. Whoever does not live on a street goes by the
  // corners there are on the way to it (`via`, from the street inwards).
  path(a, b, side = 0) {
    // inside a house one goes by its door: out of the one, and into the other
    if ((a.place && a.place === b.place) || (a.via && a.via === b.via) || (a.home && a.home === b.home)) {
      const m = a.via && (a.place || a.via === b.via) ? [a.via.at(-1)] : [];
      return along([[a.x, a.z, a.h], ...(hypot(a.x - b.x, a.z - b.z) > 0.3 ? m : []), [b.x, b.z, b.h]]);
    }
    const out = a.via?.toReversed() ?? [],
      into = b.via ?? [],
      s = out.at(-1) ?? [a.x, a.z],
      t = into[0] ?? [b.x, b.z],
      way = hypot(s[0] - t[0], s[1] - t[1]) < 6 ? [] : this.site.net.way(s, t, side);
    return along([[a.x, a.z, a.h], ...out, ...way, ...into, [b.x, b.z, b.h]]);
  }
  // The same for somebody in the world, through a gate if one of the two is outside the wall: [[x, z], ..], without the end where nothing is in the way out there.
  // gate: the one they go through, which somebody may have to open.
  route(a, b) {
    const { x: X, z: Z } = this.at,
      [p, q] = [a, b].map(o => ({ x: o.x - X, z: o.z - Z })),
      ins = o => this.rampart.within(o.x, o.z, -1),
      way = (s, t) => this.path(s, t).L.map(l => [l[2] + X, l[3] + Z]);
    if (ins(p) === ins(q)) return ins(p) ? way(p, q) : [];
    const l = ins(p) ? this.site.leave([p.x, p.z], [q.x, q.z]) : this.site.leave([q.x, q.z], [p.x, p.z]),
      w = l.map(([x, z]) => [x + X, z + Z]);
    return Object.assign(ins(p) ? w : [...w.reverse(), [b.x, b.z]], { gate: l.gate });
  }
  get ready() {
    return this.built && (!this.street || !!this.street.today);
  }
  // The days on which those of the thousand died who nobody has come after yet.
  get dead() {
    return this.thousand.s.dead;
  }
  #who(i) {
    const { name, sex, hues, from } = this.thousand.person(i);
    return { name, sex, hues, stock: from, age: this.thousand.age(i) };
  }
  // Somebody else has come to be the i-th of them.
  #another(i) {
    const m = this.folk[i];
    if (!m) return;
    const { home } = m,
      { p, q, pace, tone, hood } = one(i, home, this.kind, this.thousand.dice(i), this.#who(i));
    Object.assign(m, { p, q, pace, tone, hood, home, k: NaN, way: null, own: false });
    this.world.s.people[p.id] = p;
    this.people.fits.delete(this.people.id(this.world, p));
  }
  // How high the streets and courts are, from the city's middle. Not the wall, which goes over them.
  #floor(x, z) {
    return this.at.y + this.site.floor(x, z) + this.quarter.lift(x, z) + (this.minster?.lift(x, z) ?? 0);
  }
  // The door on the street nearest to a place, for whoever goes in or out by it (base/doorway.js); from the middle of the city.
  #sill(x, z) {
    let best = null,
      far = 1.5;
    for (const d of this.doors ?? []) {
      const e = d.aloft || d.up ? 9 : hypot(d.x - x, d.z - z);
      if (e < far) ((far = e), (best = d));
    }
    if (!best) return null;
    const { x: X, z: Z } = this.at,
      { i, yaw } = best;
    return { id: `door ${i}`, x: X + best.x - sin(yaw) * 0.8, z: Z + best.z - cos(yaw) * 0.8, y: this.up(X + best.x, Z + best.z), yaw: yaw + PI, wide: 1.06, high: 1.74 }; // prettier-ignore
  }
  up(x, z) {
    const { x: X, y: Y, z: Z } = this.at,
      y = this.rampart.walk(x - X, z - Z);
    if (y !== null) return Y + y;
    return this.rampart.within(x - X, z - Z, 3) ? this.#floor(x - X, z - Z) : this.stage.clip.h(x, z);
  }
  // The upper window over a door, by the door's number: { x, y, z, yaw } in the world, or null.
  window(i) {
    return this.quarter.high.get(i) ?? null;
  }
  // What has to be there for people to live in it, without anything being drawn: its ways, its houses with their past, and the doors. The rest is build().
  *#found() {
    const { site } = this;
    // the plan's houses and its ways are worked out when somebody first comes near
    void site.fill;
    yield;
    void site.net;
    yield;
    if (!this.quarter.start) this.quarter.begin(this.g.st.seed, this.g.st.era + this.g.st.T);
    while (!this.quarter.grows()) yield;
    this.doors = this.quarter.list;
    this.#clear();
    this.founded = true;
  }
  // The past of its street, as long as it takes or no longer than ms. True when that has caught up; from then on it goes by the clock (living.js).
  lives(ms = Infinity) {
    const end = performance.now() + ms;
    while (!this.founded) {
      this.founding ??= this.#found();
      this.founding.next();
      if (performance.now() > end) return false;
    }
    if (!this.street) return true;
    this.street.tend(false, Math.max(1, end - performance.now()));
    return !this.street.before();
  }
  *build() {
    const { at: CITY } = this;
    while (!this.founded) {
      this.founding ??= this.#found(); // a game that is taken up meanwhile begins it anew (load)
      this.founding.next();
      yield;
    }
    const b = yield* build(this);
    this.stand = b.stand; // what stands in the streets: [{ x, z, what }]
    this.boards = b.stand.filter(o => o.what === 'board').map(({ x, z }) => ({ x: CITY.x + x, z: CITY.z + z })); // prettier-ignore
    while (this.quarter.tend()) yield;
    while (this.rampart.tend()) yield;
    this.minster?.begin(this.g.st.seed);
    this.doors = this.quarter.list;
    this.#clear();
    const put = (m, casts = true) => {
      const o = new THREE.Mesh(given(m.geometry()), this.homes.mat);
      o.renderOrder = 1;
      this.stage.put(o, CITY, casts);
      return o;
    };
    for (const s of b.sectors) {
      if (!s.near.p.length) continue;
      put(s.near);
      if (!s.fine.p.length) continue;
      const o = put(s.fine, false),
        g = o.geometry.boundingSphere;
      (this.fine ??= []).push([o, CITY.x + g.center.x, CITY.z + g.center.z, g.radius]);
      yield;
    }
    put(b.great);
    this.market = [b.stalls.near, b.stalls.fine].filter(m => m.p.length).map((m, i) => put(m, !i));
    this.#grilles();
    for (const t of this.things) {
      const C = 24,
        r = t.R + 2;
      for (let i = Math.floor((t.d.x - r) / C); i <= Math.floor((t.d.x + r) / C); i++)
        for (let j = Math.floor((t.d.z - r) / C); j <= Math.floor((t.d.z + r) / C); j++) {
          const k = i * 4096 + j;
          let l = this.grid.get(k);
          if (!l) this.grid.set(k, (l = []));
          l.push(t);
        }
    }
    this.folk = yield* settle(
      this.beds,
      this.kind,
      i => (this.thousand.first(i) ? undefined : this.thousand.dice(i)),
      i => this.#who(i),
    );
    for (const i in this.dead) if (this.folk[i]) this.folk[i].p.dead = true;
    this.#walls();
    for (const m of this.folk) this.world.s.people[m.p.id] = m.p;
    this.#lodges();
    this.built = true;
  }
  #grilles() {
    // iron, let down between the towers when somebody is not wanted
    const CITY = this.at;
    for (const g of this.gates) {
      const b = new Mason(0.3);
      for (let i = 0; i < 12; i++)
        b.block(-4.4 + i * 0.8, 0, 0, 0.16, 10.4, 0.16, { mat: IRON, solid: false });
      for (let i = 0; i < 9; i++) b.block(0, 0.7 + i * 1.15, 0, 9.4, 0.16, 0.2, { mat: IRON, solid: false });
      b.solidOnly(
        [
          [-5, -1, -0.4],
          [5, -1, -0.4],
          [5, -1, 0.4],
          [-5, -1, 0.4],
          [-5, 10, -0.4],
          [5, 10, -0.4],
          [5, 10, 0.4],
          [-5, 10, 0.4],
        ],
        IRON,
      );
      const o = new THREE.Mesh(b.geometry(), this.homes.mat),
        [x, z] = g.way(0);
      o.rotation.y = g.yaw;
      g.low = CITY.y + this.site.floor(x, z);
      g.at = { x: CITY.x + x, y: g.low + 10, z: CITY.z + z };
      this.stage.put(o, g.at, false);
      g.thing = {
        d: { x: g.at.x, z: g.at.z, y: g.low, yaw: g.yaw },
        solids: b.solids,
        rooms: [],
        R: 6,
        reach: 6,
      };
    }
  }
  // Which guards have the wall, with their bows: every other of those who otherwise go round the streets.
  #walls() {
    const { ways } = this.rampart;
    this.drawn = ways;
    for (const m of this.folk)
      if (m.job === 'guard' && m.i >= 64 && !m.role && m.i % 2 === 0) {
        m.round = ways[Math.floor(m.i / 2) % ways.length];
        m.k = NaN;
      }
  }
  // Houses have come or gone, and some have to move.
  moved(added, gone) {
    this.#resettle();
    this.street?.moved();
    this.onDoors?.(added, gone);
  }
  // Everybody lives where they belong as the city stands now.
  #resettle() {
    this.doors = this.quarter.list;
    this.#clear();
    this.#rehouse();
  }
  // And so do those who have married, been born or moved in with somebody.
  #rehouse() {
    const { beds } = this;
    for (const m of this.folk) {
      if (m.home?.i !== beds[m.i].i) m.k = NaN;
      m.home = beds[m.i];
    }
    this.#lodges();
  }
  // Where they work, who their other half is, and whose place somebody of the street has.
  #lodges() {
    if (!this.folk.length) return; // nobody has come near yet: who lives where is asked of `beds`
    const { nth, shops } = this.lodging,
      at = new Map(this.doors.map(d => [d.i, d]));
    const of = new Map([...shops].map(([d, i]) => [i, at.get(d)]));
    for (const m of this.folk) {
      m.shop = of.get(m.i) ?? null;
      m.nth = nth[m.i];
      if (m.i & 1) m.pair = this.folk[m.i - 1].home;
      m.moved = this.#given(m.i);
    }
    this.bonds.looks();
  }
  #given(i) {
    return !!this.street && !Places.has(i) && i !== KEEPER && !(i in DESKS) && this.street.mine({ i, home: this.beds[i], job: jobOf(i), role: ROLES[i] }); // prettier-ignore
  }
  // Behind which door each of the thousand lives, and what each house is for (lodgings.js).
  get lodging() {
    if (this.made?.of !== this.doors) this.made = { of: this.doors, l: lodgings(this.doors, this.kind.look, d => !!this.street?.has(d.i), d => !d.via && this.quarter.even(d.i)) }; // prettier-ignore
    const { thousand } = this;
    if (this.slept?.of !== this.made.l || this.slept.turn !== thousand.changes)
      this.slept = { of: this.made.l, l: thousand.lodges(this.made.l), turn: thousand.changes }; // who they are changes, the houses stay as they are
    return this.slept.l;
  }
  get beds() {
    return this.lodging.beds;
  }
  around(x, z, r) {
    const C = 24,
      l = this.grid.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) ?? [],
      o = l.filter(t => hypot(t.d.x - x, t.d.z - z) < r + t.R && !(t.stall && this.bare));
    for (const g of this.gates)
      if (g.shut > 0.5 && g.thing && hypot(g.at.x - x, g.at.z - z) < r + 6) o.push(g.thing);
    if (this.quarter) o.push(...this.quarter.around(x, z, r));
    if (this.street) o.push(...this.street.around(x, z, r));
    o.push(...this.rampart.around(x, z, r));
    this.places.around(x, z, r, o);
    this.clubs.around(x, z, r, o);
    this.minster?.around(x, z, r, o);
    this.funerals.around(x, z, r, o);
    return o;
  }
  // Where somebody is now. Their way through a stretch of the day is worked out once, when it begins.
  where(m, day, o) {
    if (this.funerals.at(m, day, o)) return o;
    if (this.hours.at(m, day, o)) return ((m.k = NaN), o);
    o.plays = o.touch = o.cloth = o.torch = o.unarmed = o.ranks = o.time = undefined;
    const CITY = this.at,
      off = m.q(21) * SLOT,
      k = floor((day + off) / SLOT);
    if (m.k !== k) {
      const from = k * SLOT - off;
      m.A = m.k === k - 1 ? m.B : spot(m, k - 1, this, from - SLOT); // what somebody does can hang on what has happened: they start from where they were
      m.k = k;
      m.B = spot(m, k, this, from);
      m.way = null;
    }
    // where all of them set out at once, those come first who are asked for first
    if (!m.way && (this.asked = (this.asked ?? 0) + 1) < 60) {
      m.way = m.round ? along(between(m.round, m.A, m.B)) : this.path(m.A, m.B, (m.q(20) - 0.5) * 1.7);
      // Nobody runs through the city because it is far: they get as far as they get, and stand there for a moment. Home, and to their work, they do hurry.
      const far = FAR * m.pace * SLOT * this.secs;
      if (
        m.way.long > far &&
        !(m.B.in || m.B.place || m.B.post !== undefined || m.B.seat || m.B.march || m.role || m.round)
      ) {
        const [x, z, h] = cut(m.way, far);
        m.B = { ...m.B, x, z, h, via: undefined, yaw: undefined, act: m.B.brings ? 'idle-subtle' : m.B.act === 'idle-listening' ? 'idle-listening' : 'idle-subtle' }; // prettier-ignore
      }
    }
    const { B } = m,
      way = m.way ?? NOWHERE,
      gone = (day + off - k * SLOT) * this.secs,
      v = max(m.pace, way.long / (SLOT * this.secs * 0.9)),
      d = gone * v;
    let { x, z, yaw, h = 0 } = B,
      go = 0;
    if (d < way.long) {
      const L = way.L;
      let i = 0;
      while (i < L.length - 1 && d > L[i + 1][4]) i++;
      const [x0, z0, x1, z1, s, e, h0, h1] = L[i],
        u = min(1, (d - s) / e);
      x = lerp(x0, x1, u);
      z = lerp(z0, z1, u);
      h = lerp(h0, h1, u);
      go = v;
      yaw = atan2(x0 - x1, z0 - z1);
      // nobody turns on the spot at every corner
      const n = L[i + 1],
        near = s + e - d;
      if (n && near < 0.7) {
        const t = atan2(n[0] - n[2], n[1] - n[3]) - yaw;
        yaw += 0.5 * (1 - near / 0.7) * (t - TAU * round(t / TAU));
      }
    }
    o.x = CITY.x + x;
    o.z = CITY.z + z;
    o.y = m.round ? this.up(o.x, o.z) : this.#floor(x, z) + h;
    o.yaw = yaw ?? m.q(22) * TAU;
    o.go = go;
    o.act = go ? (B.brings ?? null) : B.act;
    if (m.i === KEEPER && !go && !o.hid) o.act = this.pigeons.does(o) ?? o.act;
    o.gear = m.bow ? GEAR.bow : go || B.act !== 'in' ? B.gear : GEAR.none;
    if (o.gear === GEAR.none && !B.brings && !B.seat && (m.job === 'maker' || m.job === 'carrier') && (go || /^idle-[als]/.test(B.act ?? '')))
      o.gear = GEAR[inTown(m.p.id, m.job, this.now) ?? 'none']; // prettier-ignore
    o.hid = !go && B.in;
    o.seat = !go && B.seat;
    o.high = go ? undefined : B.high;
    return o;
  }
  // Whether somebody so far off can be in the picture. The view is that of the last frame, hence the room round it for someone turning.
  #seen(x, y, z, d) {
    BALL.center.set(x, y, z);
    BALL.radius = 2 + d * 0.2;
    return this.stage.frustum.intersectsSphere(BALL);
  }
  // The nearest are full people; the others are only seen.
  #near(add, day) {
    const { eye, throng, people } = this,
      o = (this.o ??= {}),
      CITY = this.at,
      near = (this.close ??= []);
    near.length = 0;
    this.asked = 0;
    this.hours.begin();
    throng.begin();
    // cleared: everybody is indoors, for its wall is being stormed (sieges.js)
    if (!this.built || this.asleep || this.cleared) {
      throng.end();
      return;
    }
    this.funerals.torches = [];
    const { fray } = people,
      W = this.world,
      far = hypot(eye.x - CITY.x, eye.z - CITY.z),
      share = this.g.quality?.people ?? 1, // Settings: how many people are drawn
      see = far > 700 ? 0 : 460 * (0.4 + 0.6 * share);
    let seen = 0;
    // whoever is playing may be the one who rules here
    const reign = this.office('ruler')?.you ? this.g.life.now : null,
      { st } = this.g;
    reign?.guests?.((p, q) => add(W, p, { doing: 'city', y: this.up(q.x, q.z), ...q }));
    // what flies through the air, and where it will be in a moment: whoever is there has a body to be hit
    const shots = [];
    for (const a of this.g.fight?.arrows?.list ?? [])
      if (a.left > 0 && !a.on && !a.stuck)
        for (let t = 0; t < 0.3; t += 0.05) shots.push([a.x + a.vx * t, a.z + a.vz * t]);
    this.panic.begin(day);
    const show = (m, o) => {
      const id = W.tag * 1e5 + m.p.id,
        late = people.errands.has(id) || !!people.makeway?.has(id); // because soldiers came by
      let busy = fray.has(id) || late;
      // in metres from the city's middle, as everything of its plan is
      if (!this.panic.quiet && !m.role && m.job !== 'guard' && !this.funerals.keeps(m)) {
        const [X, Z] = [CITY.x, CITY.z];
        ((o.x -= X), (o.z -= Z));
        const there = this.panic.takes(m, o, day, busy);
        ((o.x += X), (o.z += Z));
        if (!there) return;
      }
      const dx = o.x - eye.x,
        dz = o.z - eye.z,
        d = hypot(dx, dz);
      if (d > 40 && shots.length) busy ||= shots.some(([x, z]) => hypot(x - o.x, z - o.z) < 3.5);
      if (d > see) return d;
      if (this.g.shut?.(o.x, o.z)) return; // sent away: a street is being searched (raided.js)
      seen++;
      // whoever has a body keeps it a little longer, or they would go to and fro at the edge
      const has = throng.of(m).bodied >= throng.tick - 1;
      if (d < (has ? 48 : 46) || busy || throng.lingers(m))
        near.push([
          busy ? -1 : has ? d * 0.95 : d,
          m,
          {
            x: o.x,
            z: o.z,
            y: o.y,
            yaw: o.yaw,
            act: o.act,
            gear: o.gear,
            go: o.go,
            seat: o.seat,
            high: o.high,
            time: o.time,
            exact: o.exact,
            plays: o.plays ?? undefined,
            touch: o.touch,
            cloth: o.cloth,
            torch: o.torch,
            unarmed: o.unarmed,
            ranks: o.ranks,
            doing: 'city',
            sells: m.job === 'trader' || m.p.trade === 'hawker',
          },
          !busy && d > 48,
        ]);
      else if (d < 70 || this.#seen(dx, o.y + 1 - eye.y, dz, d)) this.#afar(m, o);
      return d;
    };
    // Whoever is far off or behind their own door is asked only every now and then where they are: for a tenth of a second they simply go on as they went. Most of
    // the thousand are, and to ask all of them every time was a third of what a frame in the city cost. Returns whether that was enough.
    const calm = !reign && this.panic.quiet && !shots.length,
      later = m => {
        const { kept: k } = m;
        if (!k) return false;
        const t = (day - k.day) * this.secs; // seconds since then
        if (!(t >= 0 && t < k.for) || fray.has(W.tag * 1e5 + m.p.id)) return false;
        if (k.hid) return true;
        const x = k.X - sin(k.yaw) * k.go * t,
          z = k.Z - cos(k.yaw) * k.go * t,
          dx = x - eye.x,
          dz = z - eye.z,
          d = hypot(dx, dz);
        if (d < FAR_OFF) return false;
        if (d > see) return true;
        seen++;
        k.x = x;
        k.z = z;
        if (this.#seen(dx, k.y + 1 - eye.y, dz, d)) this.#afar(m, k);
        return true;
      };
    const quiet = this.trade?.quiet(this.name) ?? 0,
      own = this.g.life?.now;
    for (const m of this.folk) {
      if (
        m.moved ||
        m.gone ||
        m.called ||
        (own?.away?.(this.name, m.i) ?? false) ||
        (reign && m.role === 'ruler')
      )
        continue;
      if (m.p.dead) {
        if (
          m.role === 'ruler' || m.role === 'commander'
            ? this.office(m.role) && this.office(m.role).since > (this.dead[m.i] ?? 0)
            : m.role && day - (this.dead[m.i] ?? 0) > 25
        ) {
          m.p.dead = false;
          m.p.health = 1;
          delete this.dead[m.i];
        } else continue;
      } else if (m.p.health < 1) m.p.health = Math.min(1, m.p.health + 0.00004);
      if (calm && later(m)) continue;
      m.kept = null;
      this.where(m, day, o);
      const busy = fray.has(W.tag * 1e5 + m.p.id);
      if (
        (o.hid ||
          (quiet &&
            !m.role &&
            m.job !== 'guard' &&
            !this.funerals.mourns(m) &&
            hash(m.i, floor(day), 2611) < quiet)) &&
        !busy &&
        !this.panic.of.has(m)
      ) {
        if (calm) m.kept = { hid: true, day, for: 0.12 * (1 + 0.5 * m.q(23)) };
        continue;
      } // or behind their own door, because of what has happened to the city
      if (reign && !busy && !o.go && hypot(o.x - st.x, o.z - st.z) < 8) {
        o.act = m.job === 'guard' ? 'salute' : 'kneel';
        o.gear = GEAR.none;
        o.yaw = atan2(o.x - st.x, o.z - st.z);
      }
      this.funerals.aside(m, o);
      if (o.torch && !o.hid) {
        // where the end of it is, in the hand of whoever carries it (base/drill.js)
        const [c, s, T] = [Math.cos(o.yaw), Math.sin(o.yaw), this.tall(m)];
        this.funerals.torches.push([o.x + T * (0.36 * c - 0.52 * s), o.y + 1.86 * T, o.z - T * (0.36 * s + 0.52 * c)]); // prettier-ignore
      }
      if (show(m, o) > FAR_OFF && calm && !busy && !o.torch) m.kept = { ...o, X: o.x, Z: o.z, hid: false, day, for: 0.12 * (1 + 0.5 * m.q(23)) }; // prettier-ignore
    }
    this.street?.each(show);
    this.funerals.each(day, show); // those who have come in for a great funeral
    near.sort((a, b) => a[0] - b[0]);
    const most = 78 * share,
      suits = (people.crowd.suits ??= new Suited(this.stage, this.g.fight.mesh.material));
    let band = null;
    near.forEach(([, m, q, off], i) => {
      off ||= i >= most;
      if (!off || (i < most + 8 && throng.lingers(m))) {
        const w = throng.bodied(m, off),
          wild = this.yoke.looks(m);
        q.from = throng.of(m);
        add(W, m.p, {
          ...q,
          act: q.act ?? undefined,
          armed: m.job === 'guard' && m.role !== 'ruler' && q.act !== 'lantern' && !q.unarmed,
          plain: m.role === 'ruler' || q.unarmed,
          ranks: q.ranks,
          hood: m.hood,
          // on the day of a great funeral some of them come in the same cloth (funerals.js)
          ...(q.cloth !== undefined && { fit: inOne(m.i, people.fit(W, m.p, { x: q.x, z: q.z, hood: m.hood }), q.cloth) }), // prettier-ignore
          // and those of a gang always go about in theirs (crews.js)
          ...((band = q.cloth === undefined && this.thousand?.crews.mark(m.i)) && { fit: banded(people.fit(W, m.p, { x: q.x, z: q.z, hood: m.hood }), band.how, band.hue) }), // prettier-ignore
          // whoever commands has the one whole suit of iron there is in the city, and nobody has ever seen them sit down in it
          ...(m.role === 'commander' && { plate: true, ...(hypot(q.x - st.x, q.z - st.z) < NEAR && { fit: suits.fit }) }), // prettier-ignore
          tone: m.tone,
          wear: m.role === 'ruler' ? undefined : q.wear,
          ...(wild ? { ...wild, gear: m.job === 'guard' && m.role !== 'ruler' && q.gear === undefined ? wild.gear : q.gear, armed: false, plain: true } : null), // prettier-ignore
        });
        if (off || w > 0) this.#afar(m, q, w);
      } else this.#afar(m, q);
    });
    this.seen = seen;
    throng.end();
  }
  // The city as the trade of the whole map knows it: its ruler and commander, how many men it has, and what is in its armoury.
  get trade() {
    return this.g.roads?.trade;
  }
  get side() {
    return this.name === 'meridian' ? 'throne' : 'free';
  }
  get books() {
    return this.trade?.s.sides[this.side];
  }
  office(what) {
    return this.books?.[what];
  }
  // Whether this city's guards go after whoever is playing. Never while they rule here: then it is for the court to have had enough of them. Everything that calls guards or lets them shoot asks this.
  hunts() {
    return !this.trade?.yours(this.side);
  }
  // One who fears for their life, is bold enough, and has come to think badly of whoever does this.
  #hitsBack(p) {
    const { lives } = this.trade,
      id = this.mind(p);
    return p.health < 0.5 && lives.temper(id).bold > 0.55 && lives.feels(id, 'you') < -0.12;
  }
  // Under which name somebody here is in the book of what happened to people (base/memory.js).
  mind(p) {
    return p.street || p.id > PEOPLE ? `${this.name}:${p.id}` : this.thousand.mind(p.id - 1);
  }
  // One of the thousand is dead. Those with an office are missed by the court, and their place is filled there.
  #buried(m, by, how = 'violence') {
    m.p.dead = true;
    if (m.role) this.dead[m.i] = this.now;
    else this.thousand.dies(m.i, how, by);
  }
  dies(i, how) {
    const m = this.folk[i];
    if (m) this.#buried(m, undefined, how);
    else if (!ROLES[i]) this.thousand.dies(i, how);
  }
  // How many have stepped in for somebody by now.
  #stands(who) {
    let n = 0;
    for (const f of this.people.fray.values()) n += f.for === who.id && f.does === 'step in';
    return n;
  }
  // What o makes of it that the traveller beats who, both as in people.list: 'run', 'hide', 'stare' or 'step in' (panic.js).
  onlooks(
    o,
    who,
    {
      blade = false,
      others = this.#stands(who),
      hits = this.beating?.id === who.id ? this.beating.n : 1,
    } = {},
  ) {
    const { trade, world } = this,
      id = this.mind(o.p),
      other = this.mind(who.p),
      temper = trade?.lives.temper(id) ?? { bold: 0.5 },
      R = trade?.residents,
      a = R?.person(id),
      b = R?.person(other),
      you = this.minds.ofYou(o.p),
      age = world.age(who.p),
      door = o.home ?? o.door;
    return onlooker({
      bold: max(o.p.bold ?? 0, temper.bold),
      kind: o.p.kind ?? a?.care ?? 0.5,
      age: world.age(o.p),
      well: o.p.health,
      tie: a && b ? (a.house !== null && a.house === b.house ? 1 : 0.5 * R.tie(a, b)) : 0,
      weak:
        who.p.job === 'guard'
          ? 0
          : Math.max(
              age < 16 || age > 58 ? 1 : 0,
              1 - who.p.health,
              this.people.fray.get(who.id)?.mode === 'fight' ? 0 : 0.7,
            ),
      hits,
      dead: who.p.health <= 0.05,
      blade,
      others,
      anger: you ? max(0, -you.pull) : 0,
      fear: you?.fear ?? 0,
      d: hypot(o.x - who.x, o.z - who.z),
      ...(door && { door: hypot(door.x + this.at.x - o.x, door.z + this.at.z - o.z) }),
    });
  }
  // The traveller has hit somebody with bare hands. Once is between the two of them; whoever goes on with it has the street to deal with, long before a guard is there.
  #beaten(who) {
    const now = this.now * 1800,
      { people } = this;
    let B = this.beating;
    if (B?.id !== who.id || now - B.t > 25) B = this.beating = { id: who.id, n: 0 };
    B.t = now;
    B.n++;
    if (B.n < 2) return;
    const others = this.#stands(who); // those who come now have not seen each other yet
    let n = others;
    for (const o of [...people.list].sort(
      (a, b) => hypot(a.x - who.x, a.z - who.z) - hypot(b.x - who.x, b.z - who.z),
    )) {
      if (
        o === who ||
        o.dead ||
        o.world !== this.world ||
        people.fray.has(o.id) ||
        hypot(o.x - who.x, o.z - who.z) > 22
      )
        continue;
      const does = o.p.job === 'guard' ? (B.n > 2 ? 'step in' : 'stare') : this.onlooks(o, who, { others });
      if (does === 'stare' || (does === 'step in' && n >= PILE)) continue; // there is no room for more of them round one
      people.rouse(o, does === 'step in' ? 'fight' : 'flee', { end: does === 'step in' ? 25 : 7 });
      const f = people.fray.get(o.id);
      if (f) f.does = does;
      if (f && does === 'step in') ((f.for = who.id), n++);
    }
    if (B.n !== 3) return;
    this.pit.beaten(who.p, 4);
    this.minds.struck(who.p, 0.3, false, this.name);
    const helped = people.list.find(o => people.fray.get(o.id)?.for === who.id);
    this.g.ledger.note('beaten', this.now, who.x, who.z, { by: 'you', to: this.name, name: who.p.name, ...(helped && { stood: helped.p.name }), w: 1 }); // prettier-ignore
  }
  // Every midnight, whether anybody is near or not (living.js).
  goes(day) {
    this.quarter.goes(day);
    const { changes } = this.thousand;
    this.thousand.goesOn(day, i => i in ROLES);
    if (this.folk?.length && changes !== this.thousand.changes) this.#rehouse();
    else if (this.folk?.length) this.bonds.looks();
  }
  // Whoever was struck by the traveller remembers it, and so does whoever stood there: each for themselves, whatever the city as a whole makes of it.
  get minds() {
    if (this.mine?.people !== this.people) this.mine = new Minds(this.people, this.world, p => this.mind(p), () => this.trade?.lives); // prettier-ignore
    return this.mine;
  }
  // Whoever rules here has struck one of their own. The court makes of it what it does (base/court.js), and the king's life says what one sees of that.
  #wronged(p, hurt) {
    const { trade, side } = this,
      m = this.folk[p.id - 1],
      court = trade.court(side),
      post = m?.role === 'commander' ? 'guard' : m && m.i in COURT ? (m.role === 'regent' ? 'regent' : court.post(this.hall.has(m.role))) : null, // prettier-ignore
      seen = this.people.list.filter(o => !o.dead && o.p !== p && o.d < 45).length;
    p.health -= hurt;
    const dead = p.health <= 0.05,
      w = court.wronged({
        name: p.name,
        job: p.job,
        post,
        mind: this.mind(p),
        hurt: Math.min(1, hurt),
        dead,
        seen,
      });
    this.minds.struck(p, hurt, dead, this.name, null); // the two of them have it from the court
    if (dead) {
      p.dead = true;
      if (m) this.#buried(m, 'you');
      if (post) trade.fell(side, m.role === 'commander' || m.role === 'regent' ? m.role : post, 'you');
      else if (m && m.i in COURT) trade.fell(side, m.role, 'you');
    }
    if (p.street) this.street.struck(p, dead);
    this.g.life?.now?.wronged?.(p, { ...w, dead, seen, dares: seen ? court.dares(true) : null });
    return dead;
  }
  #killed(m) {
    const { trade, side, at: C } = this;
    if (!trade) return;
    const seen = this.people.list.some(o => !o.dead && o.p !== m.p && o.d < 45),
      e =
        m.role === 'ruler' || m.role === 'commander' || m.role === 'preacher'
          ? trade.fell(side, m.role, 'you')
          : m.i in COURT
            ? trade.fell(side, trade.court(side).post(this.hall.has(m.role)) ?? m.role, 'you')
            : this.g.ledger.note('murdered', Math.floor(this.now), C.x, C.z, {
                by: 'you',
                to: side,
                name: m.p.name,
                w: 1,
              });
    if (seen)
      trade.want(
        side,
        'you',
        { ruler: 9, commander: 5, regent: 7, preacher: 5 }[m.role] ??
          (m.i in COURT ? 4 : undefined) ??
          (m.job === 'guard' ? 1.2 : 1.5),
        this.g.st.x,
        this.g.st.z,
        e?.id,
      );
    if (m.role === 'ruler' || m.role === 'commander') this.onFell?.(m.role, m.p.name, this);
  }
  // The armoury, for whoever gets as far as its racks: [{ d, label, act }]
  hands(st) {
    const l = [],
      B = this.books;
    if (this.built && this.street) l.push(...this.street.hands(st));
    if (!this.built || !B) return l;
    const { site } = this,
      X = st.x - this.at.x,
      Z = st.z - this.at.z,
      P = site.place('armoury'),
      [u, v] = site.to(P, X, Z),
      d = min(...[-1, 1].map(e => hypot(u - e * P.wide * 0.36, v - P.deep / 2 + 1.6))); // the racks
    // the stalls round the market, while there is light
    if (((this.now % 1) + 1) % 1 < 0.62) {
      let n = -1,
        far = 3.2;
      this.stalls.forEach((s, i) => {
        const e = hypot(s.x - X, s.z - Z);
        if (e < far) ((far = e), (n = i));
      });
      if (n >= 0) {
        const kind = ['weaver', 'smith', 'bowyer', 'weaver'][n % 4];
        l.push({
          d: far * 0.5,
          label: { weaver: 'See the clothes', smith: 'See what the smith has', bowyer: 'See the bows' }[kind],
          act: () => (kind === 'smith' ? this.g.trade(kind, '', this.places.counter()) : this.g.trade(kind)),
        });
      }
    }
    this.places.hands(st, l);
    this.clubs.hands(st, l);
    this.pit.hands(st, l);
    this.hall.hands(st, l);
    this.hours.hands(st, l);
    this.hall.tellable(st, l);
    this.minster?.hands(st, l);
    if (d > 4 || B.arms < 4 || this.g.life?.now?.serves?.(this.name)) return l; // whoever serves there asks for what they need (life/guard.js)
    const caught = w => {
      const g = this.people.list.filter(o => o.p.job === 'guard' && !o.dead && o.d < 32);
      if (!g.length) return this.onNews?.('Nobody saw you. In the morning they will count.');
      this.world.wrong(FOLK, -w);
      this.alert = 60;
      this.trade.want(this.side, 'you', 5 * w, st.x, st.z);
      for (const o of g) this.people.rouse(o, 'fight');
    };
    if (st.sword === 2 && B.arms > 8)
      l.push({
        d: d * 0.3 + 0.1,
        label: 'Set fire to the armoury',
        act: () => {
          this.trade.plunder(this.side, B.arms * 0.85, 'you', true);
          this.burning = this.now;
          bearing.of?.wicked(0.08);
          caught(0.8);
        },
      });
    else
      l.push({
        d: d * 0.3,
        label: 'Take arms from the racks',
        act: () => {
          this.trade.plunder(this.side, 16, 'you');
          arm(st, SWORD);
          arm(st, SPEAR);
          st.sword = SWORD;
          st.shield = 1;
          st.wear |= WEAR.helmet | WEAR.plates;
          st.bag.coin += 6;
          caught(0.5);
        },
      });
    return l;
  }
  tall(m) {
    return stature(m.p, this.world.age(m.p));
  }
  // Somebody seen from afar. w: how much of them, while they change from a body to a picture or back (Throng).
  #afar(m, o, w = 1) {
    // behind houses there is nobody to be seen; with a spear they are half as high again
    if (this.quarter?.hides(o.x, o.y, o.z, this.tall(m) * 1.6)) return;
    const { throng, people, world } = this,
      id = people.id(world, m.p),
      guard = m.job === 'guard' && m.role !== 'ruler' && !o.unarmed,
      fit = people.fit(world, m.p, { x: o.x, z: o.z, hood: m.hood, armed: guard }),
      does = (this.does ??= { sit: 0, work: 0 });
    // the same choice their body makes
    Object.assign(does, { id, p: m.p, gear: guard && o.gear === undefined ? GEAR.spear : o.gear, act: o.act, tall: this.tall(m) }); // prettier-ignore
    const wild = this.yoke.looks(m),
      mourns = this.funerals.far(m, o),
      q = throng.step(
        m,
        mourns ?? habit(does, o.go ?? 0, this.stage.U.uTime.value, USES),
        people.crowd.known.get(id)?.mover,
      );
    const band = this.thousand?.crews.mark(m.i);
    // a little beside their place, as their body is (base/weave.js)
    const [dx, dz, turn] = people.weave?.far(m, id, o.x, o.z, o.yaw, o.go > 0.35) ?? [0, 0, 0];
    throng.add(
      o.x + dx,
      o.y,
      o.z + dz,
      o.yaw + turn,
      this.tall(m),
      q.clip,
      mourns?.[2] ?? q.t, // whoever does it together with others
      m.p.dye,
      people.tone(world, m.p, m),
      wild?.hood ?? m.hood,
      wild ? (guard ? GEAR.spear : -1) + (wild.worn ?? 0) : guard ? GEAR.spear + WEAR.helmet : -1,
      wild
        ? wild.fit
        : o.cloth !== undefined
          ? inOne(m.i, fit, o.cloth)
          : band
            ? banded(fit, band.how, band.hue)
            : fit,
      w,
    );
  }
  #say(o, n) {
    const m = o.p.street ? null : (o.p.guest ?? this.folk[o.p.id - 1]),
      here = !o.p.guest;
    return this.minds.talk(
      o.p,
      n,
      () => (here && this.g.life?.says(o.p, n, m, this)) || (m && this.funerals.says(m, n)),
      () => (!here ? this.funerals.away(m, n) : m ? this.#own(m, n) : (this.street.says(o.p, n) ?? 'Hm.')),
    );
  }
  #own(m, n) {
    const T = (n ? null : this.#why(m, true)) ?? this.hours.says(m, n) ?? this.places.says(m, n) ?? this.clubs.says(m, n) ?? this.pit.says(m, n) ?? this.pigeons.says(m, n) ?? this.offices.says(m, n) ?? this.thousand?.shops.says(m, n) ?? this.bonds.says(m, n) ?? (n ? null : this.#why(m)) ?? this.#hears(m, n); // prettier-ignore
    if (T) return T;
    const v = this.world.you(FOLK),
      any = l => l[Math.floor(hash(m.i, n, 947) * l.length)];
    if (v < -0.4)
      return any(['Guards! Guards!', 'Please. I have not done anything.', 'It is them. It is them!']);
    if (v < -0.15)
      return m.job === 'guard'
        ? 'You have been let in. Do not make me sorry.'
        : any(['I would rather not be seen with you.', 'I have heard about you.']);
    if (v > 0.45 && n === 0)
      return any(['You! They talk about you at the well.', 'Go where you like. Everyone knows you here.']);
    return any(SAY[m.job].concat(MORE[this.name][m.job] ?? []));
  }
  // What somebody is about just now, for whoever stops them: every other time, since there are other things to say.
  // own: only if they have an hour of their own, which goes before what else they would say.
  #why(m, own = false) {
    if (this.world.you(FOLK) < -0.15 || m.k !== m.k || hash(m.i, m.k, 952) < 0.4) return null;
    return !own || this.hours.now(m, this.now) || this.pigeons.keeps(m) ? says(reason(this, m)) : null;
  }
  // What the people of a city talk about, when there is something to talk about.
  #hears(m, n) {
    const { books: B, trade } = this;
    if (!B || this.world.you(FOLK) < -0.15) return null;
    const wild = this.yoke.says(m, n);
    if (wild) return wild;
    const other = this.kind.rival,
      war = trade.atWar('throne', 'free'),
      R = B.ruler,
      one = l => l[Math.floor(hash(m.i, n, 948) * l.length)];
    if (m.i in COURT) return this.hall.says(m.role, n);
    const q = this.trade.court(this.side).regent;
    if (m.role === 'ruler' && q)
      return n ? `${q.name} says I may keep the dog.` : `I am not to say anything. You can ask ${q.name}.`;
    if (m.role === 'ruler')
      return n
        ? one([
            'You may go down the way you came up.',
            B.uproar > 0.3
              ? 'I have not been doing this long. Nor will I, if they have their way.'
              : 'Nine hundred people, and each of them wants the road to be safe.',
          ])
        : R.just > 0.62
          ? 'You came all the way up. Say what you need, if I can give it.'
          : R.just < 0.33
            ? 'Who let this up here?'
            : 'Speak, then. Briefly.';
    const V = m.role === 'commander' && this.office('commander')?.ranks && B.chief; // from the ranks (base/honours.js)
    if (V && n === 1)
      return V.lost.length
        ? `${{ arm: 'The hand', leg: 'The leg', eye: 'The eye', ear: 'The ear', finger: 'The fingers' }[V.lost[0].what]}? Near ${V.lost[0].at}. We held. Ask me about something else.`
        : `I stood in the second row for years. I know what they say about commanders there. I said it.`;
    if (m.role === 'commander')
      return n
        ? `I have ${Math.round(B.men)} who can stand in a line, and arms for ${Math.round(B.arms / 1)}.`
        : war
          ? `If you are for ${other}, say it now and save us both the walk.`
          : B.arms < 25
            ? 'Do not look in there. There is nothing in there. That is the trouble.'
            : 'The racks are counted every morning.';
    if (m.role === 'preacher') return this.funerals.sermon(n);
    if (m.role) return null;
    if (!R && hash(m.i, 5, 949) < 0.7)
      return one([
        'Have you heard? Dead. Up there, in front of everybody.',
        'Who gives the orders now? Nobody will say.',
        'My brother is on the gate. He says none of them know what to do.',
      ]);
    if (B.uproar > 0.4 && n % 2 === 0)
      return `${R?.name ?? 'Nobody'}. That is who we have now. ${R?.just > 0.62 ? 'It could be worse.' : R?.just < 0.33 ? 'It could not be worse.' : 'We will see.'}`;
    const T = n % 3 === 1 && m.home && hash(m.i, 8, 949) < 0.6 && this.quarter?.part(m.home.i);
    if (T)
      return T.day === undefined
        ? one([
            `This is where the people from ${T.name} live. After the great sickness every third house here stood open, and they moved in. My family too.`,
            `I have never seen ${T.name}. But look at the houses in this street. That is what it looks like.`,
            `We marry across the street, and we quarrel across the street. Two lanes on they are not from ${T.name}, and they do it differently.`,
          ])
        : one([`There is nobody left in ${T.name}. We are here now, a few doors side by side.`, `Everybody in these few houses is from ${T.name}. At night we leave the doors open, as we did there.`]); // prettier-ignore
    const told = this.hall.gossip(m, n);
    if (told) return told;
    if (war && hash(m.i, n, 951) < 0.4)
      return one([
        `My son has gone to fight ${other}.`,
        `They say ${other} started it.`,
        'Bread is up again. It is always up, in a war.',
      ]);
    const seen = n % 3 === 2 && hash(m.i, 7, 949) < 0.5 && this.quarter?.news(this.now, m.i);
    if (seen) return seen;
    if (n % 3 === 1 && hash(m.i, 6, 949) < 0.6) return this.g.roads.news(m.i % 7);
    return null;
  }
  spots() {
    return [...this.clubs.spots(), ...this.pit.spots(), ...this.funerals.keening.spots()];
  }
  tend(dt, all) {
    if (this.built && !this.asleep) {
      if (all)
        spare.takes(() => { while (this.quarter?.tend()); }); // prettier-ignore
      else this.quarter?.tend();
      while (this.rampart.tend() && all);
    }
    if (!this.work && !this.built) this.work = this.build();
    if (this.work) {
      if (all) spare.takes(() => { while (!this.work.next().done); }); // prettier-ignore
      if (all || spare.work('city', 3, () => this.work.next().done)) this.work = null;
    }
    if (this.built) this.street?.tend(all);
  }
  // Those before a gate have been taken in (base/trade.js). While nobody sees it their settlement becomes a part of the city; and it is still being built
  // when somebody comes to look.
  #widen() {
    const { site } = this,
      [e] = this.g.ledger.deeds({ kind: 'joined the city', to: this.name }, 1);
    if (!e || e.day <= (site.districts.at(-1)?.day ?? -1e9) || e.day <= (this.looked ?? -1e9)) return;
    this.looked = e.day;
    const o = this.g.edge.outside.settled(this.at, { n: 2 * (e.n ?? 60), day: e.day });
    if (!o) return;
    const gate = site.room(o);
    if (gate === null) return; // no ground left, or too few of them: they live among the others
    const s = this.save();
    s.districts.push(pack({ gate, year: AGE, day: e.day, ...o }));
    this.load(s);
    this.g.edge.outside.set(this.name, {});
  }
  update(dt, { day, playing }) {
    this.now = day;
    const { st } = this.g,
      { eye, at: CITY } = this,
      far = hypot(st.x - CITY.x, st.z - CITY.z);
    this.asleep = far > 900;
    if (this.asleep && !this.g.stage.wilderness && (this.wait = (this.wait ?? 0) - dt) < 0) {
      this.wait = 7;
      this.#widen();
    }
    if (!this.built) return;
    this.quarter?.shows();
    this.rampart.update(dt);
    if (this.drawn !== this.rampart.ways) this.#walls();
    this.world.s.hour = day * 24;
    const you = this.world.you(FOLK);
    this.alert = Math.max(0, this.alert - dt);
    if (!this.asleep) this.minds.shy(dt, p => p.job === 'guard');
    if ((this.lit = (this.lit ?? 0) - dt) < 0) {
      this.lit = 0.4;
      const h = this.homes.list[0];
      h.lamps =
        this.homes.stage.sky.sun.y > 0.1
          ? this.places.flames()
          : this.lamps
              .map(l => [hypot(l[0] + CITY.x - eye.x, l[2] + CITY.z - eye.z) - (l[3] > 5 ? 1e4 : 0), l])
              .sort((a, b) => a[0] - b[0])
              .slice(0, 14)
              .map(l => l[1])
              .concat(this.places.flames());
    }
    if (this.fine && (this.sort = (this.sort ?? 0) - dt) < 0) {
      this.sort = 0.3;
      for (const [l, far] of [
        [this.fine, 130],
        [this.quarter?.fine ?? [], 85], // where houses stand close one doesn't see far
        [this.rampart.fine, 130],
      ])
        for (const [o, x, z, r] of l) o.visible = hypot(x - eye.x, z - eye.z, eye.y - CITY.y) < r + far;
    }
    for (const what of ['ruler', 'commander']) {
      const p = this.office(what),
        m = this.folk[what === 'ruler' ? 999 : 998];
      if (p && !m.p.dead && m.p.name !== p.name) {
        m.p.name = p.name;
        m.p.health = 1;
        m.p.dye = what === 'ruler' ? 3 : this.kind.def.dye;
        m.p.born = -p.age;
      }
    }
    this.hall.update(this.folk);
    this.yoke.update();
    this.funerals.dress(this.folk[983]);
    this.#gate(dt, st, you, playing);
    if (far < this.site.most + 60) this.places.update(dt, day, st, playing);
    if (far < this.site.most + 60) this.crewlife.update(dt, day, st, playing);
    if (far < this.site.most + 60) this.clubs.update(dt);
    if (far < this.site.most + 460) this.pit.update(dt);
    this.minster?.update(dt, day);
    if (far < this.site.most + 460) this.funerals.update(dt, day);
    this.garrison.update(dt, st, you, playing);
    this.people.update(dt, day, st, playing);
    this.street?.draw(dt);
    this.homes.update(dt, day, [], [], { x: 0, y: 0 });
    if (
      playing &&
      you < -0.45 &&
      this.hunts() &&
      this.rampart.within(st.x - CITY.x, st.z - CITY.z) &&
      !st.out
    )
      for (const o of this.people.list)
        if (o.p.job === 'guard' && !o.dead && o.d < (this.alert ? 46 : 30) && Math.abs(o.y - st.y) < 4)
          this.people.rouse(o, 'fight'); // inside the walls and not wanted
  }
  // Who may come in. Guards on the gate look at whoever walks up: friends pass, strangers pass, those with a bad name find the grille down, and enemies are attacked.
  #gate(dt, st, you, playing) {
    const CITY = this.at,
      outside = !this.rampart.within(st.x - CITY.x, st.z - CITY.z, 3);
    for (const g of this.gates) {
      const x = st.x - g.at.x,
        z = st.z - g.at.z,
        d = hypot(x, z);
      // for whoever carries out the dead it goes up
      const { trips } = this.people.errands,
        dead = !!trips.size && [...trips.values()].some(t => t.team && t.leg !== 'go' && hypot(t.x - g.at.x, t.z - g.at.z) < 16); // prettier-ignore
      // an army lies before this one (besieged.js)
      const barred = this.barred && hypot(g.at.x - this.barred.x, g.at.z - this.barred.z) < 14;
      g.want =
        barred || (you < -0.15 && d < 60 && (outside || you < -0.45) && !dead && !this.garrison.opens(g))
          ? 1
          : 0;
      g.shut += Math.max(-dt * 0.5, Math.min(dt * 1.4, g.want - g.shut));
      g.at.y = g.low + 10.2 * (1 - g.shut);
      g.told = Math.max(0, g.told - dt);
      if (!playing || g.told > 0 || !outside || d > 26) continue;
      g.told = 60;
      this.onGate?.(you < -0.45 ? 'enemy' : you < -0.15 ? 'barred' : you > 0.45 ? 'friend' : 'stranger', g);
      if (you < -0.45) this.alert = 30;
    }
  }
  clear() {
    this.funerals.clear();
    this.people.fray.clear();
    this.people.lying.length = 0;
  }
  save() {
    return {
      ...this.world.s.you,
      quarter: this.quarter?.save(),
      watch: this.garrison.save(),
      districts: this.site.districts.map(pack),
      ...(this.street && { street: this.street.save() }),
    };
  }
  load(y) {
    const { quarter, street, watch, districts, ...you } = y ?? {},
      { seed } = this.g.st;
    const other = this.site.take(districts ? districts.map(unpack) : y ? [] : taken(this.site, seed));
    if (other || (this.ruled !== null && this.ruled !== seed)) this.#raise();
    if (other) this.g.repave?.(this.site);
    this.garrison.load(watch);
    this.world.s.you = you;
    this.street?.load(street);
    if (this.quarter) {
      this.quarter.begin(this.g.st.seed, this.g.st.era + this.g.st.T, quarter, this.built);
      this.founded = this.built;
      this.founding = null;
      if (this.built) this.#resettle();
      if (this.built) this.minster?.begin(this.g.st.seed);
    }
    if (this.built) this.rampart.look(true);
    for (const i in this.dead) if (this.folk[i]) this.folk[i].p.dead = true;
  }
  // Outside the nearest gate: where somebody who was thrown out wakes up.
  outside(x, z) {
    const { x: X, z: Z } = this.at,
      g = this.site.gates.reduce((a, b) => (hypot(b.x + X - x, b.z + Z - z) < hypot(a.x + X - x, a.z + Z - z) ? b : a)), // prettier-ignore
      [u, v] = g.at(62, 2);
    return this.site.outside(x - X, z - Z) > 40 ? null : { x: X + u, z: Z + v, yaw: g.yaw, pitch: 0 };
  }
  // A place to stand and look at something from, by its kind.
  front(k) {
    const its = this.minster?.front(k);
    if (its) return { ...its, y: this.up(its.x, its.z) };
    const { site, at: C } = this,
      p = site.place(k),
      G = site.gates[0],
      M = site.place('market'),
      before = (p, v = 12) => [...site.from(p, 0.6, p.deep / 2 + v), p.x, p.z];
    let l;
    if (k === 'gate') l = [...G.at(46, 1), ...G.at(0)];
    else if (k === 'wall') l = [...G.at(-14, 0), ...G.at(0)];
    else if (k === 'market') {
      const [x, z] = site.net.way([G.x, G.z], [M.x, M.z]).findLast(q => hypot(q[0] - M.x, q[1] - M.z) > 0.4 * M.deep + 1) ?? [M.x + 6, M.z]; // prettier-ignore
      l = [x, z, M.x, M.z];
    } else if (k === 'street') l = [...G.at(-30, 0.4), ...G.at(-60, 0)];
    else if (k.startsWith('in ')) l = this.places.inside(k.slice(3));
    else if (this.places.of[k]) l = this.places.front(k);
    else l = p ? before(p, k === 'seat' ? 4 : 5) : [...G.at(46, 1), ...G.at(0)];
    const [x, z, u, v] = l;
    return { x: C.x + x, z: C.z + z, y: this.up(C.x + x, C.z + z), yaw: atan2(x - u, z - v), pitch: k === 'gate' ? 0.16 : 0.05 }; // prettier-ignore
  }
}
