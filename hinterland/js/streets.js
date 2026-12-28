// What stands in the streets of a city between its houses: signs over the doors, fountains, latrines, dyers' frames, carts and notice boards.
// The things are in base/oldways.js. city.js calls this once, at the end of building; everything in it is given as r and a, as there.
import { TRADES, sign, fountain, latrine, dyers, board, handcart } from 'base/oldways.js';
import { hash } from 'base/random.js';

const TAU = Math.PI * 2,
  out = a => Math.PI / 2 - a,
  GATE = 0.2; // each side of the first gate the tavern, the smithy and the stable have the street to themselves
// What stands along the inside of the wall whatever is built round it: { what, r, a, w: half as wide as the room it needs }.
export const BY_WALL = [
  ...[0, 1, 2, 3].map(i => ({ what: 'latrine', i, r: 227.2, a: (i * TAU) / 4 + 0.36, w: 4 })),
  ...[0, 1, 2].map(i => ({ what: 'dyers', i, r: 225.8, a: 1.1 + i * 1.72, w: 6 })),
  // where whoever comes in has to walk past
  ...[0, 1, 2, 3].map(i => ({ what: 'board', i, r: 224, a: i ? (i * TAU) / 4 + 0.115 : TAU - 0.2, w: 1.6 })),
];
// thing(r, a, yaw, y, make, o): puts one there. rise(r, a): how high the ground is.
// Gives back what stands where, for whoever wants to put something beside it: [{ r, a, what }]; what: sign, fountain, latrine, dyers, cart, board.
export function streets({ thing: draw, rise, doors, kind }) {
  const stand = [],
    thing = (what, r, a, ...o) => (stand.push({ r, a, what }), draw(r, a, ...o));
  const fine = { fine: true },
    near0 = a => Math.abs(a - TAU * Math.round(a / TAU)) < GATE,
    grown = a => {
      const l = ((a / TAU + 1) % 1) * 16;
      return kind.quarter && l > kind.quarter.from && l < kind.quarter.to;
    };
  // A trade keeps to its own street, mostly.
  for (const d of doors) {
    const h = q => hash(d.i + kind.look, q, 1641),
      inward = d.street < d.r;
    if (h(1) > 0.36 || near0(d.a)) continue;
    const r = d.r + (inward ? 0.9 : -0.9),
      a = d.a + ((h(2) < 0.5 ? -1 : 1) * 2.1) / r,
      own = Math.floor(((d.a / TAU + 1) % 1) * 16) * 3 + Math.round(d.street),
      what = TRADES[(h(3) < 0.7 ? own : Math.floor(h(4) * 99)) % TRADES.length];
    thing('sign', r, a, out(a) + (inward ? 0 : Math.PI), rise(r, a), b => sign(b, what, 2.7, d.i), fine);
  }
  // Water on the second terrace's street, between the ways up.
  for (let i = 0; i < 4; i++) {
    const a = ((2 * i + 0.75) * TAU) / 8,
      r = 146.2;
    thing('fountain', r, a, out(a), rise(r, a), b => fountain(b, i), fine);
  }
  // Along the inside of the wall.
  const dyes = kind.dyes.filter(d => ![9, 12, 5].includes(d)),
    make = {
      latrine: i => b => latrine(b, i, 4 + (i % 2)),
      dyers: i => b => dyers(b, i + kind.look, dyes),
      board: i => b => board(b, i),
    };
  for (const { what, i, r, a } of BY_WALL) thing(what, r, a, out(a), rise(r, a), make[what](i), fine);
  for (let i = 0; i < 22; i++) {
    const a = ((i + 0.2 + 0.6 * hash(i, kind.look, 1642)) * TAU) / 22;
    if (
      grown(a) || // houses lean on the wall there
      BY_WALL.some(o => o.w > 2 && Math.abs(Math.atan2(Math.sin(a - o.a), Math.cos(a - o.a))) * 226 < o.w + 2)
    )
      continue;
    if (Math.abs(a - Math.round(a / (TAU / 4)) * (TAU / 4)) * 226 < 24) continue;
    thing('cart', 226.4, a, out(a) + 1.2 + hash(i, 1, 1643), rise(226, a), b => handcart(b, i), fine);
  }
  return stand;
}
