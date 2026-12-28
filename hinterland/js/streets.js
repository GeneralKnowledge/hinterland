// What stands in the streets of a city between its houses: signs over the doors, fountains, latrines, dyers' frames, carts and notice boards.
// The things are in base/oldways.js. city.js calls this once, at the end of building; everything in it is given as r and a, as there.
import { TRADES, sign, fountain, latrine, dyers, board, handcart } from 'base/oldways.js';
import { hash } from 'base/random.js';

const TAU = Math.PI * 2,
  out = a => Math.PI / 2 - a,
  GATE = 0.2; // each side of the first gate the tavern, the smithy and the stable have the street to themselves
// thing(r, a, yaw, y, make, o): puts one there. rise(r, a): how high the ground is.
// Gives back what stands where, for whoever wants to put something beside it: [{ r, a, what }]; what: sign, fountain, latrine, dyers, cart, board.
export function streets({ thing: draw, rise, doors, kind }) {
  const stand = [],
    thing = (what, r, a, ...o) => (stand.push({ r, a, what }), draw(r, a, ...o));
  const fine = { fine: true },
    near0 = a => Math.abs(a - TAU * Math.round(a / TAU)) < GATE,
    // in a quarter that grew, houses and sheds lean on the wall themselves
    full = a =>
      kind.quarter &&
      ((a / TAU + 1) % 1) * 16 > kind.quarter.from &&
      ((a / TAU + 1) % 1) * 16 < kind.quarter.to;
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
  // Along the inside of the wall, where there is room and nobody has to live next to it.
  const by = [],
    wall = (what, r, a, make, w) => {
      if ((near0(a) && w) || full(a)) return;
      by.push([a, w]);
      thing(what, r, a, out(a), rise(r, a), make, fine);
    };
  for (let i = 0; i < 4; i++)
    wall('latrine', 227.2, (i * TAU) / 4 + 0.36, b => latrine(b, i, 4 + (i % 2)), 4);
  const dyes = kind.dyes.filter(d => ![9, 12, 5].includes(d));
  for (let i = 0; i < 3; i++) wall('dyers', 225.8, 1.1 + i * 1.72, b => dyers(b, i + kind.look, dyes), 6);
  for (let i = 0; i < 22; i++) {
    const a = ((i + 0.2 + 0.6 * hash(i, kind.look, 1642)) * TAU) / 22;
    if (full(a) || by.some(([q, w]) => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) * 226 < w + 2))
      continue;
    if (Math.abs(a - Math.round(a / (TAU / 4)) * (TAU / 4)) * 226 < 24) continue;
    thing('cart', 226.4, a, out(a) + 1.2 + hash(i, 1, 1643), rise(226, a), b => handcart(b, i), fine);
  }
  // Where whoever comes in has to walk past.
  for (let i = 0; i < 4; i++) {
    let a = (i * TAU) / 4 + (i ? 0.115 : -0.2);
    if (full(a)) a = (i * TAU) / 4 - 0.115;
    const r = 224;
    thing('board', r, a, out(a), rise(r, a), b => board(b, i), fine);
  }
  return stand;
}
