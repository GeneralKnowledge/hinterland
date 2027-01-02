// The year of the wild animals: who is heard when, and which wolves dare to come at people. Numbers only.
import { YEAR } from 'base/world.js';

// Wolves hunt deer, and keep out of the way of people: in most of Europe nobody has been killed by one for a lifetime. The few that come near are
// hungry, or smell meat. https://lifewolfalps.eu/en/misconceptions/no-wolves-dont-attack-people
// How many packs in a hundred dare, by season, from spring; and with meat in the bag.
export const DARE = [
  [4, 12],
  [3, 10],
  [5, 14],
  [12, 28],
];
// How quickly this pack comes closer, as base/beasts.js asks it. A pack is what it is for as long as it is there.
// guard: 0 to 1, how much of a dog somebody has with them (hound.js): of four packs that would have dared, three think better of a mastiff.
export function nerve(season, meat, pack, guard = 0) {
  if (!pack) return -0.05;
  pack.temper ??= Math.random();
  return pack.temper < (DARE[season][+!!meat] / 100) * (1 - 0.75 * guard) ? 0.015 : -0.05;
}

// How much is heard of each through the year, 0..1, at the middle of eight parts of it, from early spring.
//   insects: they sing from late spring until the first cold nights, most at the height of summer, and never in winter
//   croak: common frogs call for a few weeks as soon as the ice is gone, green ones on warm nights until summer is half over
//   frogs: how many sit about; in winter they lie in the mud
//   owl: tawny owls share out the wood in autumn and call until they nest
//   song: birds sing from the end of winter until midsummer; in winter there is hardly more than a robin
const VOICES = {
  insects: [0, 0.35, 0.8, 1, 0.7, 0.25, 0, 0],
  croak: [1, 0.8, 0.6, 0.25, 0.08, 0, 0, 0],
  frogs: [1, 1, 0.9, 0.9, 0.7, 0.35, 0, 0],
  owl: [0.7, 0.45, 0.25, 0.4, 0.9, 1, 1, 0.9],
  song: [0.9, 1, 0.8, 0.4, 0.35, 0.3, 0.2, 0.45],
};
export function voices(date) {
  const at = (((date % YEAR) + YEAR) % YEAR) / (YEAR / 8) - 0.5,
    i = Math.floor(at),
    f = at - i,
    mix = l => l[(i + 8) % 8] * (1 - f) + l[(i + 1) % 8] * f;
  return Object.fromEntries(Object.entries(VOICES).map(([k, l]) => [k, mix(l)]));
}
