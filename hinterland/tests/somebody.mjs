// A world with a place in it, and somebody who plays standing before it, as far as the small happenings (js/happens.js) and the meetings on the road
// (js/encounters.js) want to know of them: no picture, and a page that is only what would stand on it (g.page).
import './hooks.mjs';
globalThis.document ??= { getElementById: () => true }; // a page is never opened here
await import('hinterland/js/map.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Happenings } = await import('hinterland/js/happens.js'),
  { Encounters } = await import('hinterland/js/encounters.js'),
  { residents } = await import('hinterland/js/residents.js'),
  assert = (await import('node:assert/strict')).default;

export const set = net(),
  world = (seed, days = 20) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  bad = s => /undefined|null|NaN|\[object|“”|[{}]/.test(s);

export const game = (seed = 1, day = 40) => {
  const trade = world(seed, day),
    n = set.nodes.find(n => n.kind === 'town' && trade.happens.people(n.id).length > 3 && trade.happens.near(n).length > 1),
    g = {
      st: { x: n.x + 60, z: n.z, y: 0, seen: {}, hp: 1, bag: { coin: 20, food: 9, wood: 0 }, book: trade.ledger.s },
      day,
      date: () => g.day,
      said: [],
      hint: s => (assert.ok(!bad(s), s), g.said.push(s)),
      facing: () => 0,
      sample: () => 0,
      water: () => -9,
      busy: () => false,
      grove: { around: (x, z, r) => (r > 20 ? [{ d: { x: x + 5, z } }] : []), tops: () => [] },
      one: { play() {}, yaw: 0 },
      flight: {},
      deer: [],
      hits: [],
      crowd: { list: [], marks: () => g.deer.filter(m => !m.id?.fall), struck: (...a) => g.hits.push(a) },
      ledger: { made: () => [{ kind: 'cabin', by: 'you', done: 1, x: n.x + 60, z: n.z, yaw: 0 }], note: (...a) => trade.ledger.note(...a) },
      yard: { farm: { guests: [], shown: [], say() {} }, eaten: () => true },
      rovers: { guests: [], hunt: { brave: () => 0.015 } },
      crows: { birds: { flocks: [], flock: o => ({ ...o, birds: [{ x: 0, z: 0 }], home: o.home }), go() {} } },
      countryfolk: { mind: () => null, residents: { at: () => null, of: () => null } },
      cities: [],
      village: {},
      roads: { trade, world: { s: { people: {} } } },
    }; // prettier-ignore
  const seat = { x: n.x + 70, z: n.z, yaw: 0 },
    needs = {
      needs: trade.needs,
      sit: () => ({ ...seat }),
      beside: (at, r, a) => ({ x: at.x + r, z: at.z + a, yaw: at.yaw }),
      front: at => at,
      have: k => g.bag2?.[k] ?? 0,
      take() {},
    };
  g.errands = {
    kinds: { needs },
    talk: f => (g.page = f),
  };
  residents(g, trade);
  trade.needs.s.asks = [];
  g.h = new Happenings(g, { hint: g.hint, all: g.errands, talk: g.errands.talk });
  g.e = new Encounters(g, { hint: g.hint, all: g.errands, talk: g.errands.talk });
  g.n = n;
  return g;
};
