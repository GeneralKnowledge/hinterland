// Who lives in the valley and how it is laid out for them: the setting that base/world.js runs on. The names are starting points.
// Nobody here built the old stones, and nobody knows who did.
import { middle, river, sample, lived } from './land.js';
import { hash } from 'base/random.js';
import { layOut } from 'base/homes.js';
import { at, villages, roads, lanes, field, FORD } from './settling.js';
export { FORD };
export const spots = at;
// How many a place has a living for goes by how many households its spot feeds (settling.js).
const living = id => {
  const { at, plots } = villages[id];
  return { at, room: Math.max(10, Math.round(plots * 2.2)) };
};
export const setting = {
  mouth: 'mouth',
  most: 50,
  words: {
    roads: { bridge: 'the bridge', ford: 'the ford' },
    ruins: {
      head: 'the great face by the river',
      aqueduct: 'the foot of the high arches',
      temple: 'the temple in the tree',
      round: 'the ring in the wood',
      gate: 'the old gate',
    },
    stones: [
      'The old stones? They were here before anyone. Nobody asks.',
      'My mother said the rings were wells. My father said doors. Neither of them looked very hard.',
      'I do not go up to the great face after dark. There is no reason. I just do not.',
      'Somebody built all that, and then there was nobody. That is all anyone can tell you.',
    ],
  },
  names: [
    [
      'As',
      'Bre',
      'Cael',
      'Do',
      'Ed',
      'Fen',
      'Ga',
      'Hal',
      'Is',
      'Jor',
      'Ka',
      'Lin',
      'Mer',
      'Nim',
      'Or',
      'Pell',
      'Ro',
      'Sa',
      'Tam',
      'Ur',
      'Ves',
      'Wil',
      'Yar',
      'Zel',
    ],
    ['a', 'an', 'en', 'eth', 'in', 'is', 'mund', 'na', 'or', 'ra', 'ric', 'rin', 'sa', 'ta', 'wen', 'wick'],
  ],
  folks: {
    freeholds: {
      name: 'the Freeholds',
      dye: 0,
      first: [
        'Morning. You are not from here.',
        'If you are selling, see whoever is by the store.',
        'Mind the rows.',
      ],
      chooses: 'esteem',
      wants: { free: 1, rule: 0.1 },
      regard: { compact: -0.05, covenant: 0.1 },
    }, // to be left alone, and to sell to anyone
    compact: {
      name: 'the Iron Compact',
      dye: 1,
      first: [
        'State your business. No? Then walk on the left.',
        'Keep to the road.',
        'You have no cart. Good. No toll on feet.',
      ],
      arms: 0.8,
      chooses: 'strength',
      wants: { rule: 1 },
      regard: { freeholds: 0.05, covenant: -0.1 },
    }, // roads that are kept and tolls that are paid
    covenant: {
      name: 'the Verdant Covenant',
      dye: 2,
      first: [
        'Go softly. Things are nesting.',
        'You came through the wood? Then you did it no harm, I hope.',
        'Sit, if you are tired. Leave it as you find it.',
      ],
      hoods: true,
      chooses: 'age',
      wants: { wood: 1, rule: 0.15, free: 0.2 },
      regard: { compact: -0.15, freeholds: 0.1 },
    }, // woods left standing, old stones left alone
  },
  places: {
    mouth: { name: 'the lower valley', at: at.mouth },
    oxlow: {
      name: 'Oxlow',
      ...living('oxlow'),
      folk: 'freeholds',
      people: 16,
      soil: 1,
      woods: 0.6,
      herbs: 0.4,
      fields: 11,
    },
    cinder: {
      name: 'Cinder',
      ...living('cinder'),
      folk: 'compact',
      people: 14,
      soil: 0.32,
      woods: 0.9,
      herbs: 0.3,
      fields: 5,
      forge: 1,
    },
    underbough: {
      name: 'Underbough',
      ...living('underbough'),
      folk: 'covenant',
      people: 12,
      soil: 0.42,
      woods: 1,
      herbs: 1,
      fields: 5,
      forge: 0.2,
    },
    bridgeend: {
      name: 'Bridge End',
      ...living('bridgeend'),
      soil: 0.8,
      woods: 0.7,
      herbs: 0.5,
      fields: 6,
      crossing: true,
      forge: 0.4,
    },
    stair: {
      name: 'the Stair',
      ...living('stair'),
      soil: 0.6,
      woods: 0.9,
      herbs: 0.8,
      fields: 4,
      forge: 0.4,
    },
  },
  roads,
  ruins: {
    head: { at: [river(-610) + 74, -610], iron: 45 },
    aqueduct: { at: [middle(20) - 160, 20], iron: 70 },
    temple: { at: [middle(-270) - 215, -270], iron: 130 },
    round: { at: [middle(-800) - 150, -800], iron: 60 },
    gate: { at: [middle(560) + 150, 560], iron: 60 },
  },
};
// The ground they live on. side: which way is away from the river. Fields lie on that side, behind the houses.
const segs = new Map();
for (const r of [...setting.roads, ...lanes])
  if (!r.crossing)
    for (let i = 1; i < r.way.length; i++) {
      const [a, b] = [r.way[i - 1], r.way[i]];
      for (
        let k = Math.floor((Math.min(a[1], b[1]) - 8) / 16);
        k <= Math.floor((Math.max(a[1], b[1]) + 8) / 16);
        k++
      ) {
        if (!segs.has(k)) segs.set(k, []);
        segs
          .get(k)
          .push([a[0], a[1], b[0] - a[0], b[1] - a[1], 1 / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1)]);
      }
    }
lived.road = (x, z) => {
  const l = segs.get(Math.floor(z / 16));
  let best = 99;
  if (l)
    for (const [ax, az, vx, vz, o] of l) {
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) * o)),
        d = Math.hypot(x - ax - vx * t, z - az - vz * t);
      if (d < best) best = d;
    }
  return best;
};
export const homes = Object.values(villages).map(p => {
  const { id, x, z, side } = p,
    fields = [];
  for (let i = 0; i < Math.ceil(setting.places[id].fields / 3); i++) {
    const yaw = 3.1416 * hash(i, id.length, 801),
      f = field(p, { yaw, c: Math.cos(yaw), s: Math.sin(yaw), w: 14 + 3 * hash(i, id.length, 803), d: 12.5 }, i, fields); // prettier-ignore
    if (f) fields.push({ ...f, strips: 4.4, used: false }); // each family has its own
  }
  return { id, x, z, y: sample(x, z), side, pad: p.R, soft: 34, wild: 1, homes: p.homes, fields };
});
for (const h of homes) layOut(h, lived.road, h.homes.length, h.homes);
lived.homes.push(...homes);
lived.ford = FORD;
