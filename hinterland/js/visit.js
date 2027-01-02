// Places to go to, the views that are timed and looked at, and what the test that plays by itself goes through. Most of the places are
// each land's own; what is added here is what lies between them.
import { HOME, builtNear } from 'desert/js/world.js';
import { stops as ergStops } from 'desert/js/visit.js';
import { stops as realmStops } from 'ashlar/js/visit.js';
import { stops as shireStops } from 'weald/js/visit.js';
import { realm, SIZE as REALM } from 'ashlar/js/realm.js';
import { shire, brook, copsesNear, fen, fensNear, SIZE as SHIRE } from 'weald/js/shire.js';
import { sites, river, middle, SIDE } from 'valley/js/land.js';
import { setting, homes as villages } from 'valley/js/folk.js';
import { mouth, head } from 'valley/js/hollow.js';
import { LAKE, RING, AT, shares, ERG, ASHLAR, WEALD } from './lands.js';
import { HAVEN } from './coast.js';
import { FORK, sample, out } from './map.js';
import { caves, mouthsNear } from './caves/where.js';
import { loneNear, churchyards } from './lone.js';
import { sites as hamlets, turn } from './steading.js';
import { oasesNear } from './oasis.js';

const facing = (x, z, tx, tz, pitch = 0.02) => ({ x, z, yaw: Math.atan2(x - tx, z - tz), pitch });
export const START = () => facing(FORK[0] + 6, FORK[1] + 34, LAKE.x - 20, LAKE.z - 260, 0.05);
const site =
  (id, a, b, turn = 0, pitch = 0.08) =>
  () => {
    const s = sites.find(q => q.id === id),
      c = Math.cos(s.yaw),
      q = Math.sin(s.yaw);
    return { x: s.x + a * c + b * q, z: s.z - a * q + b * c, yaw: s.yaw + Math.PI + turn, pitch };
  };
// Where one land gives way to another, going from a to b: just before the middle of the border.
const border = (a, b, one, other) => () => {
  let best = 0,
    d = 9;
  for (let k = 0; k <= 400; k++) {
    const x = a[0] + ((b[0] - a[0]) * k) / 400,
      z = a[1] + ((b[1] - a[1]) * k) / 400,
      w = shares(x, z),
      e = Math.abs(w[one] - w[other]) + Math.abs(1 - w[one] - w[other]);
    if (e < d) {
      d = e;
      best = k / 400;
    }
  }
  const q = Math.max(0, best - 0.004);
  return facing(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, ...b);
};
// In front of somebody's door, or beside it: the first who lives alone of that kind that suits. a: from which side, d: how far off.
const lone =
  (kind, fits, a, d, pitch = 0) =>
  () => {
    const l = loneNear(-1500, 3200, 6500).filter(o => o.kind === kind && fits(o)),
      o = l[0] ?? loneNear(0, 2200, 9000).find(o => o.kind === kind),
      b = o.yaw + a;
    return facing(o.x - Math.sin(b) * d, o.z - Math.cos(b) * d, o.x, o.z, pitch);
  };
// Standing at a place that looks down on another (tools/lookouts.mjs finds them).
const over = (x, z, to) => ({ x, z, yaw: Math.atan2(x - to.x, z - to.z), pitch: -0.12 });
// Among the homesteads: on the green, or behind a house with its garden before one. The nearest to where one is that suits.
const hamlet = (st, fits, garden) => () => {
  const o = hamlets
      .filter(fits)
      .sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0],
    p = o.plots[1],
    [x, z] = garden ? turn(p, -5.6, 14.5) : turn(o, 5, 17);
  return garden ? facing(x, z, p.x, p.z, -0.12) : facing(x, z, o.x - 2, o.z, -0.04);
};
// Before the mouth of a cave, d metres off.
const cave = (c, i, d) => () => {
    const m = c.plan.doors[i],
      x = c.o.x + m.x,
      z = c.o.z + m.z;
    return facing(x - Math.sin(m.yaw) * d, z - Math.cos(m.yaw) * d, x, z, 0.05);
  },
  caveOf = (kind, st) =>
    mouthsNear(st.x, st.z, 1e5)
      .filter(m => m.c.kind === kind && m.y < 90)
      .sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0].c;
export function stops(g) {
  const { st, deer, meeting, sands, woods, cities, roads, errands, cult, fields } = g;
  const cart = () => {
      roads.advance();
      const l = roads.trade.s.parties
        .filter(p => p.kind === 'cart' && p.legs && !p.camp && !p.fight)
        .map(p => [p, roads.trade.where(p, roads.trade.day)])
        .sort((a, b) => Math.hypot(a[1].x - st.x, a[1].z - st.z) - Math.hypot(b[1].x - st.x, b[1].z - st.z));
      if (!l.length) return START();
      const { x, z, yaw } = l[0][1];
      return {
        x: x - Math.sin(yaw) * 12 + 3,
        z: z - Math.cos(yaw) * 12,
        yaw: Math.atan2(3 - Math.sin(yaw) * 12, -Math.cos(yaw) * 12),
        pitch: 0,
      };
    },
    lair = () => {
      const g = [...roads.trade.s.gangs].sort(
        (a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z),
      )[0];
      return g ? facing(g.x + 30, g.z + 24, g.x, g.z) : START();
    };
  // On the next night when they gather; the days until then go by.
  const wild = d => {
    roads.advance();
    const o = g.wild.best('wolf');
    if (!o) return START();
    st.T = o.day - st.era;
    st.night = null;
    roads.advance();
    const { b } = o,
      a = g.wild.yaw(b) + Math.PI * 0.86;
    return facing(b.x + Math.sin(a) * d, b.z + Math.cos(a) * d, b.x, b.z, -0.02);
  };
  // A churchyard from in front of its gate; a field where many lie, the first in that order.
  const yard = (id, u, v, U) => () => {
      const o = churchyards().find(c => c.of === id),
        c = Math.cos(o.yaw),
        s = Math.sin(o.yaw),
        at = (a, b) => [o.x + a * c + b * s, o.z - a * s + b * c];
      return facing(...at(u, v), ...at(U, 0), 0);
    },
    battle = (order, fits) => () => {
      const o = fields.s.list.filter(f => f.n > 6 && fits(f)).sort(order)[0];
      return o ? facing(o.x + 3, o.z + 12, o.x, o.z, -0.12) : START();
    };
  const home = builtNear(...HOME, 10, 10)[0],
    R = realm(AT.ashlar[0] / REALM, AT.ashlar[1] / REALM),
    S = shire(AT.weald[0] / SHIRE, AT.weald[1] / SHIRE),
    inTemple = () => ({ x: HOME[0] + 27, z: HOME[1], y: home.y + 14, yaw: Math.PI / 2, pitch: 0.02 }),
    by = { x: mouth.x + 1, z: mouth.z - 10, yaw: Math.PI * 1.02, pitch: 0.06 };
  // The edge of the land where it is highest over the water, north of the harbour, looking along it.
  const cliff = () => {
    let best = null;
    for (let z = 2350; z < 2720; z += 12)
      for (let x = -5230; x < -4960; x += 6) {
        const y = sample(x, z);
        if ((!best || y > best.y + 1) && y - sample(x - 14, z) > 14) best = { x: x + 3, z, y };
      }
    return best ? { x: best.x, z: best.z, yaw: 2.2, pitch: -0.22 } : START();
  };
  const all = [
    [
      'lakes',
      'where the lands meet',
      [
        ['The lake, where the roads part', START],
        ['The lads, on the south shore', () => facing(87.8, 2347, 85, 2334, -0.02)],
        [
          'Saltwick, on the quay',
          () => ({ x: HAVEN.quay.x + 5, z: HAVEN.quay.to - 6, yaw: 0.35, pitch: -0.06 }),
        ],
        ['Saltwick, from the end of the mole', () => facing(HAVEN.moles[0].way.at(-1)[0] + 0.5, HAVEN.moles[0].way.at(-1)[1] + 9, HAVEN.x, HAVEN.z, 0)], // prettier-ignore
        ['The beach, and the open sea', () => ({ x: -5010, z: 3120, yaw: 1.5, pitch: -0.05 })],
        ['The cliffs, over the sea', cliff],
        ["A fisherman's hut", lone('fish', o => o.lake.id === 'lake', 2.4, 15)],
        [
          'A marsh',
          () => {
            const d = f => Math.hypot(f.x - LAKE.x, f.z - LAKE.z),
              f = fensNear(LAKE.x, LAKE.z, 9000).sort((a, b) => d(a) - d(b))[0];
            if (!f) return START();
            // on the shore, where the pool is nearest
            const [p] = f.pools,
              a = Math.atan2(p.x - f.x, p.z - f.z);
            let r = 0;
            while (r < f.r * 2 && fen(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r).e < f.r) r += 0.5;
            return facing(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, p.x, p.z, -0.06);
          },
        ],
        [
          'A worked wood',
          () => {
            const d = c => Math.hypot(c.x - LAKE.x, c.z - LAKE.z),
              c = copsesNear(LAKE.x, LAKE.z, 4000).sort((a, b) => d(a) - d(b))[0];
            if (!c) return START();
            // from the middle, over the part that was cut last
            let a = -c.turn + 1.05;
            if (Math.abs(Math.sin((a - c.gate) / 2)) < 0.3) a += 0.6;
            return facing(c.x + Math.cos(a) * 6, c.z + Math.sin(a) * 6, c.x + Math.cos(a) * 40, c.z + Math.sin(a) * 40, -0.08); // prettier-ignore
          },
        ],
        [
          'An oasis',
          () => {
            const d = o => Math.hypot(o.x - LAKE.x, o.z - LAKE.z),
              o = oasesNear(LAKE.x, LAKE.z, 9000).sort((a, b) => d(a) - d(b))[0];
            if (!o) return START();
            // across the water, with the sun behind
            const a = 0.7,
              r = o.r + 19;
            return facing(o.x + Math.sin(a) * r, o.z + Math.cos(a) * r, o.x, o.z, -0.03);
          },
        ],
        [
          'A fall in a brook',
          () => {
            for (let k = 0; k < 9000; k++) {
              const r = 900 + k * 0.3,
                b = {
                  ...brook(
                    LAKE.x - 900 + Math.cos(k * 2.4) * r * 0.6,
                    LAKE.z + 1400 + Math.sin(k * 2.4) * r * 0.6,
                  ),
                };
              if (b.w < 2 || b.fall < 0.6 || brook(b.x, b.z).d > 0.5) continue;
              // from below: where the water stands a step lower, a few metres off
              for (let a = 0; a < 6.28; a += 0.3) {
                const x = b.x + Math.cos(a) * 8,
                  z = b.z + Math.sin(a) * 8,
                  o = brook(x, z);
                if (o.d < 0.7 && o.level < b.level - 0.45 && o.level > b.level - 1)
                  return facing(x, z, b.x, b.z, -0.16);
              }
            }
            return START();
          },
        ],
        ['The storm circle', () => facing(RING.x - 74, RING.z - 22, RING.x, RING.z, 0.16)],
        [
          'The storm circle, in the middle',
          () => facing(RING.x - 1.5, RING.z, RING.x + 20, RING.z + 3, 0.14),
        ],
        ['Forest into sand', border([-1200, 5200], [1500, 5200], WEALD, ASHLAR)],
        ['Towns into the old desert', border([6400, 4600], [6400, 1800], ASHLAR, ERG)],
        [
          'The mountains, from the forest',
          () => {
            for (let k = 0; k < 4000; k++) {
              const a = k * 2.4,
                r = 17 * Math.sqrt(k),
                x = -3300 + Math.cos(a) * r,
                z = 600 + Math.sin(a) * r,
                open = q => {
                  sample(x + 0.98 * q, z - 0.12 * q);
                  return out.hue < 0.35;
                };
              if ([0, 25, 50, 75, 100, 130, 160].every(open)) return facing(x, z, 0, 200, 0.12);
            }
            return facing(-3300, 600, 0, 200, 0.12);
          },
        ],
        ['The mountains, from the sand', () => facing(5200, 1200, 0, -400, 0.08)],
      ],
    ],
    [
      'cities',
      'the cities, and the roads between',
      [
        ...cities.flatMap(c =>
          [
            [`${c.title}, before the gate`, 'gate'],
            [`${c.title}, the market`, 'market'],
            [`${c.title}, before the ruler`, 'seat'],
            [`${c.title}, the armoury`, 'armoury'],
            ...(c.street ? [[`${c.title}, the street inside the gate`, 'street']] : []),
            ...(c.minster
              ? [
                  [`${c.title}, the cathedral`, 'minster'],
                  [`${c.title}, inside the cathedral`, 'in minster'],
                  [`${c.title}, the statues`, 'statues'],
                ]
              : []),
            [`${c.title}, the tavern`, 'tavern'],
            [`${c.title}, inside the tavern`, 'in tavern'],
            [`${c.title}, the smithy`, 'smithy'],
            [`${c.title}, inside the smithy`, 'in smithy'],
            [`${c.title}, the stable`, 'stable'],
            [`${c.title}, inside the stable`, 'in stable'],
          ]
            .map(([n, k]) => [n, () => c.front(k)])
            .concat(c.clubs.stops(), c.pit.stops(), g.schools.stops(c)),
        ),
        ['A farm that could use a hand', () => errands.go('hire') ?? START()],
        ['Where somebody needs help', () => errands.go() ?? START()],
        ...[
          ['The lost caravan: its owner', 'merchant'],
          ['The lost caravan: the captain', 'captain'],
          ['The lost caravan: somebody with a cough', 'bandit'],
          ['The lost caravan: somebody with a boot', 'agent'],
          ['The lost caravan: the broken cart', 'wreck'],
        ].map(([n, k]) => [n, () => errands.go('caravan', k)]),
        ...[
          ['Bread for the enemy: somebody who bakes at night', 'baker'],
          ['Bread for the enemy: the captain', 'captain'],
          ['Bread for the enemy: somebody with a key', 'elder'],
        ].map(([n, k]) => [n, () => errands.go('bread', k)]),
        ...[
          ['Somebody who needs fish for pies', 'fish'],
          ['Somebody who is short of something', 'want'],
          ['A hungry guard', 'guard'],
          ['A town that pays well for grain', 'dear'],
          ["Somebody who can't bear a neighbour", 'spite'],
          ['Somebody who has lost a key', 'key'],
          ['Somebody whose animal has got out', 'stray'],
        ].map(([n, k]) => [n, () => errands.go('needs', k)]),
        ...[
          ['People of the wild: one of them has not come back', 'lost', 'hurt'],
          ['People of the wild: one of them is on a rope', 'lost', 'held'],
          ['People of the wild: one of them has gone home', 'lost', 'home'],
          ['People of the wild: a child is missing', 'child', 'kept'],
          ['People of the wild: a child in the wood', 'child', 'wood'],
          ['People of the wild: a hungry night', 'raid'],
          ['People of the wild: their skins are gone', 'hides'],
          ['People of the wild: a village wants them gone', 'drive'],
          ['People of the wild: somebody with a bundle', 'join'],
        ].map(([n, k, f]) => [n, () => g.needs.troubled.go(k, f)]),
        ...[
          ['Small things: an animal that follows you', 'fond'],
          ['Small things: something in the grass', 'found'],
          ['Small things: a cousin', 'cousin'],
          ['Small things: a child who walks as you do', 'copied'],
          ['Small things: something you said', 'saying'],
          ['Small things: something you would like to eat', 'craving'],
          ['Small things: a dream', 'dream'],
          ['Small things: two pumpkins', 'judge'],
          ['Small things: a smell', 'smell'],
          ['Small things: one that nobody has thought of', 'odd'],
        ].map(([n, k]) => [n, () => errands.go('happens', k)]),
        ...[
          ['On the road: whoever has a reason today', 'made'],
          ['On the road: somebody begs you to come', 'plea'],
          ['On the road: three who give you three days', 'warned'],
          ['On the road: old people with rolling pins', 'oldfolk'],
          ['On the road: two over one sack', 'spill'],
          ['On the road: the one who was let go', 'spared'],
          ['On the road: two with a rope and a plan', 'plan'],
          ['On the road: a letter', 'letter'],
          ['On the road: somebody looking for somebody', 'seeker'],
          ['On the road: somebody with a tray of bottles', 'quack'],
          ['On the road: two in very good boots', 'deserters'],
          ['On the road: one spade', 'gravedigger'],
          ['On the road: a wedding without the one it is for', 'wedding'],
          ['On the road: somebody of eight with a spoon', 'runaway'],
          ['On the road: two with a book each', 'collectors'],
          ['On the road: two with a drawing', 'bounty'],
          ['On the road: somebody who gives up', 'yields'],
          ['On the road: a row of stones', 'sickline'],
          ['On the road: a door', 'door'],
          ['On the road: three, and it takes four', 'bearer'],
          ['On the road: a bread knife', 'avenger'],
          ['On the road: a knee', 'weather'],
          ['On the road: two with a drum', 'heralds'],
          ['On the road: three in a ring', 'debts'],
          ['On the road: soldiers who have lost their way', 'foragers'],
          ['On the road: a scarecrow', 'scarecrow'],
          ['On the road: three who hum', 'singers'],
          ['On the road: a pair of socks', 'socks'],
          ['On the road: two with borrowed swords', 'duel'],
          ['On the road: a great many holes', 'diggers'],
          ['On the road: a medal', 'veteran'],
          ['On the road: a play', 'players'],
          ['On the road: a scratch', 'bitten'],
          ['On the road: somebody with a bag', 'late'],
          ['On the road: a bear with boots on', 'bearhead'],
          ['Only once: a ruler in somebody else’s coat', 'rags'],
          ['Only once: a soldier nobody has told', 'sentry'],
          ['Only once: three questions and a rope', 'riddler'],
          ['Only once: somebody with your name', 'double'],
          ['Only once: a dog that stays', 'faithful'],
          ['Only once: three with a rope', 'rope'],
        ].map(([n, k]) => [n, () => errands.go('road', k)]),
        ...[
          ['The empty armoury: the captain', 'captain'],
          ['The empty armoury: whoever has the key', 'keeper'],
          ['The empty armoury: somebody hiding', 'boy'],
          ['The empty armoury: whoever has the spears', 'holder'],
        ].map(([n, k]) => [n, () => errands.go('armoury', k)]),
        ...[
          ['Somebody on an errand of their own', undefined],
          ['Somebody going after stolen goods', 'fetch'],
          ['Somebody fetching medicine', 'cure'],
          ['Somebody looking for bread', 'bread'],
          ['Somebody beaten beside the road', 'hurt'],
          ['Somebody who has come home', 'home'],
        ].map(([n, k]) => [n, () => errands.go('doers', k)]),
        ['Homesteads by the road', hamlet(st, o => !o.estate)],
        ['A garden behind a house', hamlet(st, o => !o.estate && !o.dry, true)],
        ["A landlord's estate", hamlet(st, o => o.estate)],
        ['Homesteads in the sand', hamlet(st, o => o.dry && !o.estate)],
        ['A cart on the road', cart],
        ['Where a gang lives', lair],
      ],
    ],
    [
      'vale',
      'the valley',
      [
        [
          'The gate',
          () => ({ x: sites[0].x - 3, z: sites[0].z - 8, y: sites[0].y + 0.4, yaw: 0.25, pitch: 0.03 }),
        ],
        ['The bridge', () => ({ x: river(352) + 44, z: 364, yaw: 0.95, pitch: 0.02 })],
        ['The high fall', () => ({ x: SIDE.x + 78, z: SIDE.z - 22, yaw: 1.85, pitch: 0.22 })],
        ['Under the aqueduct', () => ({ x: middle(20) - 60, z: 150, yaw: -0.1, pitch: 0.14 })],
        ['The seat above the valley', site('seat', 0, -5, Math.PI, 0)],
        ['The temple in the tree', site('temple', 8, -62, 0.08, 0.14)],
        ['The face by the river', site('head', 5, -28, 0.1)],
        ['The ring in the wood', site('round', 4, -30)],
        ['A cave where a stream once came out', cave(caves[0], 0, 11)],
        ['The same cave, its high mouth', cave(caves[0], 1, 9)],
        ['A dry cave', () => cave(caveOf('dry', st), 0, 9)()],
        ["A bear's kind of hole", () => cave(caveOf('den', st), 0, 8)()],
        ['Under a shelf of rock', () => cave(caveOf('shelter', st), 0, 10)()],
        ...villages.map(h => [
          setting.places[h.id].name.replace('the S', 'The S'),
          () => ({ x: h.x - h.side * 26, z: h.z + 30, yaw: h.side > 0 ? -0.72 : 0.72, pitch: 0 }),
        ]),
        ['The great fall', () => ({ x: river(-1085) - 34, z: -1085, yaw: 0, pitch: 0.18 })],
        ['Secret: behind the water', () => by],
        ['Secret: what is inside', () => ({ inside: 0, z: 9, from: by })],
        ['Secret: where it comes out', () => ({ x: head.x + 5, z: head.z + 3, yaw: -1.35, pitch: -0.12 })],
        ['Among the last trees', () => ({ x: 937, z: -1636, yaw: 2.2, pitch: 0.02 })],
        ['A mountain meadow', () => ({ x: -1361, z: -1346, yaw: 0.9, pitch: 0 })],
        ['High above the valley', () => ({ x: -1729, z: -911, yaw: 4.8, pitch: -0.02 })],
      ],
    ],
    [
      'wood',
      'the forest',
      [
        ...shireStops(S),
        ['People of the wild, round their fire', () => wild(8)],
        ['People of the wild, from the trees', () => wild(24)],
        ...cult.stops([S.X + SHIRE / 2, S.Z + SHIRE / 2]),
        ['Under the pines', () => ({ x: -3417, z: 5233, yaw: 0.4, pitch: 0 })],
        ['Holm oaks, where the forest gives out', () => ({ x: -117, z: 7483, yaw: 5.5, pitch: 0 })],
        ['Tamarisks under a rock', () => ({ x: 2733, z: 3400, yaw: 0.4, pitch: 0 })],
        ['A lake in the forest', lone('fish', o => o.lake.id !== 'lake', 2.4, 15)],
        ["A hunter's cabin", lone('hunt', o => o.trail, 0.5, 11, -0.04)],
        ['Above Hartholm, on the ridge', () => over(-752, 1332, cities[1].at)],
        ['A windmill', lone('mill', () => true, 0.5, 17, 0.12)],
        ['A watermill', lone('wheel', () => true, 2.5, 20, 0.05)],
        ['Charcoal burners', lone('coal', () => true, 0.4, 13, -0.04)],
        ["The healer's hut", lone('heal', () => true, 0.35, 12, -0.04)],
        ['The church and graveyard of Birchholt', yard('-1,1:2', 9, -22, 0)],
        ['The graveyard of Ashcote', yard('-1,1:3', 9, -22, 0)],
        [
          'Where people have just fought',
          battle(
            (a, b) => b.day - a.day,
            o => o.by !== null,
          ),
        ],
        [
          'A mound nobody remembers',
          battle(
            (a, b) => b.day - a.day,
            o => o.by === null,
          ),
        ],
        ['Where there are deer', () => deer({ x: S.X + SHIRE / 2, z: S.Z + SHIRE / 2, yaw: 0, pitch: 0 })],
        [
          'Where two bands are about to meet',
          () => meeting(woods, { x: S.X + SHIRE / 2, z: S.Z + SHIRE / 2, yaw: 0, pitch: 0 }),
        ],
      ],
    ],
    [
      'towns',
      'the desert with towns',
      [
        ...realmStops(R),
        [
          'Where two bands are about to meet',
          () => meeting(sands, { x: R.X + REALM / 2, z: R.Z + REALM / 2, yaw: 0, pitch: 0 }),
        ],
      ],
    ],
    [
      'old',
      'the old desert',
      ergStops.map(([n, f]) => [n, () => ({ night: st.night, ...(f(st) ?? inTemple()) })]),
    ],
  ];
  return all.map(([id, label, list]) => ({ id, label, list }));
}
const listed = (places, land) => places.find(p => p.id === land).list,
  find = (places, land, name) => listed(places, land).find(s => s[0].includes(name))[1];
const LAKES = 'lakes',
  CITY = 'cities',
  VALE = 'vale',
  WOOD = 'wood',
  TOWNS = 'towns',
  OLD = 'old';

export function scenes({ st, body, skies, weather, visit, crowd, update, settle, places }) {
  const scene = (name, land, n, T, { sky = 'fair', storm, ahead = 0 } = {}) => ({
    name,
    set() {
      skies.set(sky);
      skies.jump();
      weather.clear();
      weather.next = 1e9;
      st.night = null;
      st.T = Math.floor(st.T) + T;
      visit(find(places, land, n)());
      this.p = { x: st.x, y: st.y, z: st.z, yaw: st.yaw, pitch: st.pitch };
      if (storm) {
        weather.start(storm, true);
        for (let i = 0; i < ahead * 10; i++) {
          update(0.1);
          Object.assign(st, this.p);
        }
        settle(true);
      }
    },
    each() {
      Object.assign(st, this.p);
      body.vx = body.vz = 0;
    },
    end() {
      weather.clear();
      crowd.clear();
    },
  });
  return [
    scene('By the lake', LAKES, 'lake', 0.12),
    scene('A marsh', LAKES, 'marsh', 0.2),
    scene('A worked wood', LAKES, 'worked', 0.2),
    scene('An oasis', LAKES, 'oasis', 0.2),
    scene('Forest into sand', LAKES, 'Forest', 0.2),
    scene('The storm circle', LAKES, 'storm circle', 0.2),
    scene('Before the gate of Meridian', CITY, 'Meridian, before the gate', 0.2),
    scene('The market of Meridian', CITY, 'Meridian, the market', 0.2),
    scene('The market of Hartholm', CITY, 'Hartholm, the market', 0.75),
    scene('In the tavern of an evening', CITY, 'Hartholm, inside the tavern', 0.6),
    scene('Among the homesteads', CITY, 'Homesteads by the road', 0.12),
    scene('Under the aqueduct', VALE, 'aqueduct', 0.16),
    scene('The great fall', VALE, 'great fall', 0.14),
    scene('A mountain meadow', VALE, 'mountain meadow', 0.3),
    scene('Rain in the valley', VALE, 'aqueduct', 0.25, { sky: 'rain' }),
    scene('Deep in the forest', WOOD, 'Deep', 0.14),
    scene('A clearing at night', WOOD, ', a clearing', 0.72),
    scene('A town by day', TOWNS, listed(places, TOWNS)[0][0], 0.15),
    scene(
      'The great ring',
      TOWNS,
      listed(places, TOWNS).some(s => s[0] === 'The great ring') ? 'The great ring' : 'On the road',
      0.2,
    ),
    scene('The broken ring', OLD, 'broken ring', 0.2),
    scene('Inside the temple', OLD, 'Inside', 0.2),
    scene('A dust storm', OLD, 'The blades', 0.3, { storm: 'wall', ahead: 90 }),
  ];
}
// A stop of the automatic test at any place at all, see base/asked.js.
export const anywhere = (g, { x, z, yaw, pitch, T = 0.2, sky = 'fair' }) => ({
  set() {
    const { st, skies, visit } = g;
    st.T = Math.floor(st.T) + T;
    st.night = null;
    skies.set(sky);
    skies.jump();
    visit({ x, z, yaw, pitch });
  },
});
export function tour(g) {
  const { st, visit, skies, view, pass, crowd, fight, one, hands, woods, update, weather, old, places } = g,
    at = (T, sky = 'fair') => {
      st.T = Math.floor(st.T) + T;
      st.night = null;
      skies.set(sky);
      skies.jump();
    };
  const to = (land, n) => {
      const p = find(places, land, n)();
      if (p) visit(p);
    },
    go = (land, n, T = 0.14, more = {}) => ({
      name: n,
      seconds: 6,
      cover: n.startsWith('Secret'),
      set() {
        at(T, more.sky);
        to(land, n);
      },
      ...more,
    }),
    all = (land, not = []) =>
      listed(places, land)
        .filter(
          ([n]) =>
            !n.startsWith('Where two') && !n.startsWith('Where there') && !not.some(q => n.includes(q)),
        )
        .map(([n]) => go(land, n));
  const beside = () => {
    const o = crowd.list
      .filter(q => !q.dead && q.world.age(q.p) > 18 && !q.party)
      .sort((a, b) => a.d - b.d)[0];
    if (o) visit({ x: o.x + 1.6, z: o.z + 0.6, yaw: Math.atan2(1.6, 0.6), pitch: -0.05 });
  };
  const brawl = (name, land, n) => ({
    name,
    go: 'stay',
    seconds: 9,
    set() {
      at(0.22);
      to(land, n);
      st.sword = land === TOWNS ? 2 : 1;
      beside();
      this.t = 0;
    },
    each(dt) {
      st.hp = 1;
      if ((this.t -= dt) < 0) {
        this.t = 0.9;
        const o = crowd.list
          .filter(q => !q.dead)
          .sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0];
        if (o) st.yaw = one.yaw = Math.atan2(st.x - o.x, st.z - o.z);
        fight.strike();
      }
    },
    end() {
      st.sword = 0;
      crowd.clear();
    },
  });
  const storm = ([name, kind, ahead, T = 0.25]) => ({
    name,
    seconds: 6.5,
    flash: kind === 'thunder' || kind === 'tornado',
    set() {
      at(T);
      to(OLD, 'The blades');
      const { x, z } = st;
      weather.start(kind, true);
      for (let i = 0; i < ahead * 10; i++) {
        update(0.1);
        st.x = x;
        st.z = z;
      }
    },
    end: () => weather.clear(),
  });
  const across = (name, a, b, seconds = 20) => ({
      name,
      go: 'jog',
      seconds,
      set() {
        at(0.2);
        visit(facing(...a, ...b));
      },
    }),
    far = (name, who, d) => ({
      name,
      go: 'stay',
      set() {
        at(0.2);
        to(OLD, 'The blades');
        old[who].start(st, d);
        for (let i = 0; i < 160; i++) update(0.1);
      },
      end: () => old[who].stop(),
    });
  // Into the room behind a doorway in the old desert, facing in.
  const deep = (name, place, gate = 0) => ({
    name,
    seconds: 7,
    set() {
      at(0.2);
      to(OLD, place);
      const e = [...old.live.values()]
          .sort((a, b) => Math.hypot(a.d.x - st.x, a.d.z - st.z) - Math.hypot(b.d.x - st.x, b.d.z - st.z))
          .find(e => e.gates?.length),
        q = e.gates[gate];
      q.y = e.d.y;
      old.goIn(e.d, q, 0);
      st.yaw = one.yaw = Math.PI;
      one.lastYaw = undefined;
    },
  });
  const above = (name, x, z, h, yaw, pitch, more = {}) => ({
    name,
    go: 'jog',
    seconds: 10,
    ...more,
    set() {
      at(0.16);
      g.soar(x, z, h, yaw, pitch);
    },
    end: () => g.land(),
  });
  const map = {
    name: 'The map, from close by to the whole world',
    go: 'stay',
    seconds: 14,
    set() {
      at(0.16);
      to(LAKES, 'lake');
      const { chart } = g;
      chart.el.hidden = false;
      chart.start();
      chart.look(st.x, st.z, 2);
      this.t = 0;
    },
    each(dt) {
      const was = Math.floor(this.t);
      this.t += dt;
      if (Math.floor(this.t) > was && was % 2) g.chart.zoom(2.6);
    },
    end() {
      g.chart.stop();
      g.chart.el.hidden = true;
    },
  };
  return [
    go(LAKES, 'The lake, where the roads part'),
    {
      name: "Through the traveller's eyes",
      set() {
        at(0.3);
        to(LAKES, 'lake');
        view(true);
      },
      end: () => view(false),
    },
    {
      name: 'Running from the forest into the sand',
      go: 'jog',
      seconds: 22,
      set() {
        at(0.16);
        to(LAKES, 'Forest into sand');
      },
    },
    {
      name: 'Running from the towns into the old desert',
      go: 'jog',
      seconds: 18,
      set() {
        at(0.2);
        to(LAKES, 'Towns into');
      },
    },
    ...all(LAKES, ['lake', ' into ', 'storm circle']),
    go(LAKES, 'The storm circle', 0.2, { flash: true, seconds: 10 }),
    {
      name: 'Running into the storm circle',
      go: 'jog',
      flash: true,
      seconds: 14,
      set() {
        at(0.25);
        to(LAKES, 'storm circle');
      },
    },
    go(LAKES, 'storm circle, in the middle', 0.8, {
      name: 'The storm circle at night, from the middle',
      go: 'stay',
      flash: true,
      seconds: 14,
    }),
    across('Running down the road out of the valley', [river(1500) + 90, 1480], [river(1800) + 90, 1800]),
    ...all(CITY),
    go(CITY, 'Meridian, the market', 0.75, { name: 'The market of Meridian at night' }),
    go(CITY, 'Hartholm, before the gate', 0.75, { name: 'Hartholm at night' }),
    ...all(VALE),
    ...all(WOOD),
    ...all(TOWNS),
    ...all(OLD, ['far away']),
    deep('Inside the vault', 'The vault'),
    deep('Inside the needle', 'The needle'),
    {
      name: 'Deer',
      go: 'stay',
      seconds: 9,
      set() {
        at(0.12);
        to(WOOD, 'deer');
      },
    },
    {
      name: 'Wolves',
      go: 'stay',
      seconds: 12,
      set() {
        at(0.8);
        to(WOOD, 'Deep');
        woods.beasts.packIn = -1;
        for (let i = 0; i < 60; i++) update(0.1);
      },
    },
    {
      name: 'Two bands meet in the forest',
      go: 'stay',
      seconds: 35,
      set() {
        at(0.14);
        to(WOOD, 'two bands');
      },
    },
    {
      name: 'Two bands meet in the sand',
      go: 'stay',
      seconds: 35,
      set() {
        at(0.14);
        to(TOWNS, 'two bands');
      },
    },
    {
      name: 'Talking to somebody',
      go: 'stay',
      seconds: 7,
      set() {
        at(0.2);
        to(TOWNS, listed(places, TOWNS)[0][0]);
        beside();
      },
    },
    brawl('A fight in a village', VALE, listed(places, VALE)[8][0]),
    brawl('A fight in a clearing', WOOD, ', a clearing'),
    {
      name: 'Felling a tree',
      go: 'stay',
      seconds: 9,
      set() {
        at(0.2);
        to(WOOD, 'Deep');
        const e = g.grove
          .around(st.x, st.z, 16)
          .sort((a, b) => Math.hypot(a.d.x - st.x, a.d.z - st.z) - Math.hypot(b.d.x - st.x, b.d.z - st.z))[0];
        if (!e) return;
        visit({ x: e.d.x, z: e.d.z + 1.7, yaw: 0, pitch: 0 });
        Object.assign(st, { x: e.d.x, z: e.d.z + 1.7, yaw: 0, sword: 2 });
        one.yaw = 0;
        this.t = 0;
      },
      each(dt) {
        if ((this.t -= dt) < 0) {
          this.t = 0.8;
          fight.strike();
        }
      },
    },
    {
      name: 'A fire at night, and wolves round it',
      go: 'stay',
      seconds: 14,
      set() {
        at(0.8);
        to(WOOD, 'Deep');
        st.bag.wood = 3;
        g.craft.plans()[0].act();
        woods.beasts.packIn = -1;
        for (let i = 0; i < 80; i++) update(0.1);
      },
    },
    {
      name: 'Wolves, and no fire',
      go: 'stay',
      seconds: 12,
      set() {
        at(0.8);
        to(WOOD, 'Deep');
        for (const o of Object.values(g.ledger.s.made)) if (o.kind === 'fire') g.ledger.raze(o.id);
        woods.beasts.packIn = -1;
        for (let i = 0; i < 420; i++) {
          update(0.1);
          if (woods.beasts.pack) woods.beasts.pack.temper = 0; // one of the few that dare
        }
      },
      each() {
        st.hp = 1;
      },
    },
    {
      name: 'Robbing a cart',
      go: 'stay',
      seconds: 10,
      set() {
        at(0.2);
        to(CITY, 'A cart');
        st.sword = 2;
        this.t = 0;
      },
      each(dt) {
        st.hp = 1;
        if ((this.t -= dt) < 0) {
          this.t = 0.8;
          const o = crowd.list
            .filter(q => !q.dead && q.net)
            .sort((a, b) => Math.hypot(a.x - st.x, a.z - st.z) - Math.hypot(b.x - st.x, b.z - st.z))[0];
          if (o) st.yaw = one.yaw = Math.atan2(st.x - o.x, st.z - o.z);
          fight.strike();
        }
      },
      end() {
        crowd.clear();
      },
    },
    go(LAKES, 'The lake, where the roads part', 0.605, { name: 'Sunset by the lake' }),
    go(LAKES, 'The lake, where the roads part', 0.8, { name: 'Night by the lake' }),
    go(LAKES, 'The lads, on the south shore', 0.64, { name: 'An evening with the lads' }),
    go(VALE, 'The bridge', 0.02, { name: 'Sunrise in mist', sky: 'misty' }),
    go(VALE, 'Under the aqueduct', 0.25, { name: 'Rain in the valley', sky: 'rain' }),
    go(LAKES, 'The lake, where the roads part', 0.3, {
      name: 'A thunderstorm by the lake',
      sky: 'storm',
      flash: true,
      seconds: 12,
    }),
    go(TOWNS, listed(places, TOWNS)[0][0], 0.3, {
      name: 'A thunderstorm over the sand',
      sky: 'storm',
      flash: true,
      seconds: 9,
    }),
    go(WOOD, 'Deep', 0.8, { name: 'The deep forest at night' }),
    go(WOOD, 'Deep', 0.8, {
      name: 'A thunderstorm in the forest at night',
      sky: 'storm',
      flash: true,
      seconds: 9,
    }),
    go(WOOD, 'Deep', 0.3, { name: 'Rain under the trees', sky: 'rain' }),
    go(WOOD, ', a clearing', 0.68, { name: 'Round the fire at night' }),
    map,
    above('Flying low over the forest', -2600, 4200, 60, 0.6, -0.3),
    above('Flying over the storm circle', RING.x, RING.z, 420, 0.5, -0.5, { flash: true }),
    above('Flying over the lake', LAKE.x, LAKE.z, 260, 0.3, -0.4),
    above('Flying over the towns', 4600, 4600, 220, 0.8, -0.4),
    above('Flying high over the mountains', 0, 600, 1600, 0.4, -0.5),
    above('As high as one can go', 1500, 2500, 7500, 0.2, -0.7),
    above('Coming down from high up', -1500, 3500, 3000, 2.4, -0.5, {
      go: 'stay',
      seconds: 12,
      each: dt => {
        st.y -= g.flight.lift * 0.45 * dt;
      },
    }),
    ...[
      ['A dust storm', 'wall', 90, 0.3],
      ['A tornado', 'tornado', 35],
      ['Lightning', 'thunder', 30],
      ['An eclipse', 'eclipse', 28],
      ['Aurora', 'aurora', 45, 0.86],
    ].map(storm),
    far('Something far off', 'strider', 2400),
    far('Something that sits up', 'riser', 3000),
    {
      name: 'The valley, six years later',
      set() {
        pass(576);
        at(0.15);
        to(VALE, listed(places, VALE)[8][0]);
      },
    },
    {
      name: 'Far from anywhere',
      seconds: 8,
      go: 'jog',
      set() {
        at(0.2);
        visit({ x: -41000, z: 27000, yaw: 0.4, pitch: 0 });
      },
    },
    {
      name: 'Resting while a day goes by',
      go: 'stay',
      seconds: 9,
      set() {
        at(0.45);
        to(LAKES, 'lake');
        hands().resting = true;
      },
      end() {
        hands().resting = false;
      },
    },
  ];
}
