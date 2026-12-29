// Those who rule, by name, and what can truly be said of each when they are carried to their grave: only what happened in their years (grow.js, tale).
import { lineage, reigns } from 'base/ages.js';
import { NAMES } from './trades.js';

const { floor } = Math,
  ROMAN = ['', '', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII'];
// Everybody who ruled a town: [{ town, name, title, she, house, from, to, end, just }]
export function rulers(seed, id, town, until) {
  const seen = {};
  return reigns(lineage(seed, id), until).map(({ call: [a, b], ...r }) => {
    const she = a < 0.38,
      l = she ? NAMES.she : NAMES.he,
      first = l[floor(b * l.length)],
      n = (seen[first] = (seen[first] ?? 0) + 1);
    return { ...r, town, she, name: `${first}${ROMAN[n] ?? ` ${n}`}`, title: she ? 'Queen' : 'King', kin: NAMES.kin[(r.house * 5 + town * 7) % NAMES.kin.length] }; // prettier-ignore
  });
}
// What it is worth remembering, the greatest first. s: the reign, one: whether this ruler has both towns.
const WORTH = { union: 9, walled: 8, cathedral: 7, pact: 6, wall: 5, seat: 5, exchange: 5, cut: 4, planned: 3, bridge: 3, market: 2, guildhall: 2, church: 2, stage: 2, bath: 1 }, // prettier-ignore
  BAD = { sickness: 4, siege: 4, fire: 3 };
export function deeds(past, k) {
  const l = past.tale.filter(e => e.year >= k.from && e.year <= k.to && (e.town === k.town || e.town === 2 || e.town === undefined) && !(e.town === 2 && past.union !== null && e.year >= past.union && k.town !== past.ruler)); // prettier-ignore
  const pick = W => l.filter(e => W[e.kind]).sort((a, b) => W[b.kind] - W[a.kind] || a.year - b.year);
  const good = pick(WORTH),
    bad = pick(BAD);
  return { good, bad, worth: good.reduce((n, e) => n + WORTH[e.kind], 0) + 0.4 * (k.to - k.from) };
}
const SAID = {
  union: () => 'There were two towns, and two tolls, and now there is one.',
  walled: () => 'The wall was finished in those years. Sleep behind it tonight, and think who paid for it.',
  wall: () =>
    'The first stone of the wall was laid in those years. Whoever is behind it when it is needed will remember.',
  cathedral: () => 'The great church was begun, by somebody who knew they would never see the roof of it.',
  pact: () =>
    'The seals were put to an agreement with our neighbours, and carts came where soldiers used to.',
  seat: () => 'The house on the hill was built, so that there would be a light to see from the fields.',
  exchange: () => 'A house was built for strangers to trade in, and they came.',
  cut: () => 'A street was cut from market to market. We complained of the dust. We use it every day.',
  planned: () => 'Streets were measured out before there was anybody to live in them.',
  market: () => 'There was a market where there had been mud.',
  guildhall: () => 'The masters were given a hall of their own, and have not stopped talking since.',
  church: () =>
    'Those outside the wall were given a church, when others said they should be given an hour to leave.',
  bridge: () => 'There is a bridge where we used to wet our feet.',
  stage: () => 'We were allowed to laugh at players in a yard of their own.',
  bath: () => 'We were told to wash.',
  sickness: () =>
    'We buried many in those years. Nobody at court was allowed to leave before the last sick house was opened again.',
  siege: () => 'An army stood out there. Many of you remember the smell of it.',
  fire: () => 'We stood in the ashes together, and then somebody asked who had a hammer.',
};
// A speech of a few lines, by whoever has to go on working for the next one.
export function speech(past, k, homes) {
  const { good, bad } = deeds(past, k),
    n = k.to - k.from,
    kinds = [...new Set(good.map(e => e.kind))].slice(0, 3).filter(s => SAID[s]),
    grief = bad.find(e => SAID[e.kind]),
    l = [`${k.name} ruled this town for ${n} ${n === 1 ? 'year' : 'years'}.`];
  for (const s of kinds) l.push(SAID[s]());
  if (grief) l.push(SAID[grief.kind]());
  if (!kinds.length) l.push(k.just > 0.5 ? 'Nothing was built that bears that name. But whoever came with a complaint was heard to the end.' : 'Little was built, and much was collected. We will say no more of it today.'); // prettier-ignore
  l.push(`There are ${homes} houses here tonight with a light in them. That is what a reign comes to.`);
  return l;
}
