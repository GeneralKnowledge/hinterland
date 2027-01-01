// Every small everyday good, once: eggs, onions, a jar of honey. Each entry says what it is called, what it is worth, how fast it goes, who makes it and
// how it spoils, and, only where it applies, how it grows in a bed, how it is taken or given in a house, whether one eats it out of the hand and what
// a heap of it looks like. Whatever else names goods reads them from here: the larders and stalls (needs.js), the beds (garden.js), what lies about in
// a house and what people like (lives/). Nothing here draws a page or trades: lives/ may read it.
//   add('figs', { many: 'figs', coin: 2, use: 0.03 })   and from then on somewhere somebody has too many, and somewhere else none
//
// one, many: the words. coin: what one is worth where there is enough. use: how many somebody uses in a day; a good without it is in no larder.
// farm, town: how many a day a place makes that makes them at all, and share: how many places do. spoils: how much of it a day. asks: how many
// somebody wants at once. hand: 'eat' (a guard eats it where he stands) or 'drink'. house: [how many one carries off, worth] in a house of lives/;
// some: only some houses have it; taste: what a house runs out of and is offered; food: false for what is burnt and not eaten.
// goes: carts take it from where it is cheap to where it is dear (carried.js). from: only a place that has that near it makes any (a node's `gives`).
// tree: days until one that somebody has planted bears (happens.js). bed: as garden.js wants it (days, gives, coin for one at a market, feeds, sow, keeps, row, step, dry, again), and looks: whose plants it borrows.
// heap: which thing of goods.js a heap of it is drawn as.
const LIST = {
  eggs: { one: 'an egg', many: 'eggs', coin: 1, use: 0.06, farm: 5, town: 2, share: 0.6, spoils: 0.05, asks: [4, 6, 12], hand: 'eat', house: [12, 0.5], taste: true }, // prettier-ignore
  fish: { one: 'a fish', many: 'fish', coin: 2, use: 0.05, farm: 0, town: 1.6, share: 0.8, from: 'water', goes: true, spoils: 0.15, asks: [3, 6, 15], hand: 'eat' }, // prettier-ignore
  tea: { one: 'a packet of tea', many: 'packets of tea', coin: 3, use: 0.02, farm: 2, town: 0, share: 0.2, spoils: 0.005, asks: [1, 2, 3], hand: 'drink', heap: 'sack', bed: { days: 14, gives: 5, coin: 2, feeds: 0, sow: [0, 0.7], keeps: 60, row: 0.78, step: 0.74, again: 0.45 } }, // prettier-ignore
  carrots: { one: 'a carrot', many: 'carrots', coin: 1, use: 0.08, farm: 8, town: 1, share: 0.55, spoils: 0.03, asks: [5, 8, 10], hand: 'eat', bed: { days: 18, gives: 20, coin: 0.5, feeds: 0.25, sow: [0, 0.62], keeps: 14, row: 0.36, step: 0.26, dry: true } }, // prettier-ignore
  milk: { one: 'a jug of milk', many: 'jugs of milk', coin: 1, use: 0.05, farm: 6, town: 1, share: 0.5, spoils: 0.4, asks: [1, 2, 3], taste: true, heap: 'jug' }, // prettier-ignore
  cheese: { one: 'a cheese', many: 'cheeses', coin: 4, use: 0.02, farm: 1.6, town: 0.5, share: 0.4, spoils: 0.01, asks: [1, 2, 3], hand: 'eat', house: [4, 1.5], taste: true }, // prettier-ignore
  onions: { one: 'an onion', many: 'onions', coin: 1, use: 0.06, farm: 6, town: 1, share: 0.5, spoils: 0.02, asks: [4, 6, 9], house: [9, 0.3], some: true, bed: { days: 22, gives: 18, coin: 0.5, feeds: 0.2, sow: [0, 0.55], keeps: 14, row: 0.36, step: 0.24, dry: true } }, // prettier-ignore
  cabbages: { one: 'a cabbage', many: 'cabbages', coin: 1, use: 0.04, farm: 4, town: 1, share: 0.5, spoils: 0.04, asks: [1, 2, 4], bed: { days: 22, gives: 11, coin: 1, feeds: 0.5, sow: [0.05, 0.66], keeps: 20, row: 0.62, step: 0.6 } }, // prettier-ignore
  honey: { one: 'a jar of honey', many: 'jars of honey', coin: 6, use: 0.01, farm: 0.6, town: 0.6, share: 0.25, spoils: 0, asks: [1, 1, 2], house: [3, 3], some: true, heap: 'jug' }, // prettier-ignore
  wax: { one: 'a cake of wax', many: 'cakes of wax', coin: 7, use: 0.008, farm: 0.4, town: 0.3, share: 0.25, spoils: 0, asks: [1, 1, 2], food: false }, // prettier-ignore
  mushrooms: { one: 'a mushroom', many: 'mushrooms', coin: 1, use: 0.04, farm: 1, town: 5, share: 0.35, spoils: 0.2, asks: [6, 8, 10], heap: 'mushrooms' }, // prettier-ignore
  pears: { one: 'a pear', many: 'pears', coin: 1, use: 0.03, farm: 4, town: 0.5, share: 0.2, spoils: 0.06, asks: [3, 5, 8], hand: 'eat', tree: 60 }, // prettier-ignore
  // in no larder of the roads: what a house of lives/ has, and what grows in a bed and is said by the homesteads
  bread: { one: 'a loaf', many: 'loaves', coin: 1, house: [8, 1], taste: true },
  meat: { one: 'a piece of meat', many: 'pieces of meat', coin: 2, house: [5, 1.5], taste: true },
  cherries: { one: 'a cherry', many: 'cherries', coin: 0.4, house: [9, 0.4], some: true },
  ale: { one: 'a jug of ale', many: 'jugs of ale', coin: 1, house: [4, 1], some: true, heap: 'barrel' },
  salt: { one: 'a bag of salt', many: 'bags of salt', coin: 2, use: 0.008, farm: 0, town: 1.2, share: 1, from: 'salt', goes: true, spoils: 0, asks: [1, 2, 3], house: [3, 2], some: true, heap: 'sack' }, // prettier-ignore
  'salted fish': { one: 'a salted fish', many: 'salted fish', coin: 2, use: 0.03, farm: 0, town: 0, share: 0, from: 'sea', goes: true, spoils: 0.006, asks: [2, 4, 8], hand: 'eat', heap: 'barrel' }, // prettier-ignore
  firewood: {
    one: 'a log',
    many: 'logs',
    coin: 0.3,
    house: [10, 0.3],
    some: true,
    food: false,
    heap: 'billets',
  },
  candles: { one: 'a candle', many: 'candles', coin: 1, house: [5, 1], some: true, food: false },
  'smoked fish': { one: 'a smoked fish', many: 'smoked fish', coin: 1.5, house: [5, 1.5], some: true },
  nuts: { one: 'a nut', many: 'nuts', coin: 0.3, house: [9, 0.3], some: true },
  herbs: { one: 'a bunch of herbs', many: 'bunches of herbs', coin: 1, house: [4, 1], some: true },
  turnips: { one: 'a turnip', many: 'turnips', coin: 0.5, bed: { days: 15, gives: 14, coin: 0.5, feeds: 0.35, sow: [0, 0.68], keeps: 16, row: 0.46, step: 0.36 } }, // prettier-ignore
  beans: { one: 'a handful of beans', many: 'handfuls of beans', coin: 0.5, bed: { days: 18, gives: 16, coin: 0.5, feeds: 0.35, sow: [0.05, 0.5], keeps: 8, row: 0.72, step: 0.5, dry: true } }, // prettier-ignore
  pumpkins: { one: 'a pumpkin', many: 'pumpkins', coin: 2, bed: { days: 26, gives: 6, coin: 2, feeds: 1, sow: [0.08, 0.45], keeps: 18, row: 0.8, step: 1.05, dry: true } }, // prettier-ignore
  flax: { one: 'a bundle of flax', many: 'bundles of flax', coin: 1.5, food: false, bed: { days: 24, gives: 7, coin: 1.5, feeds: 0, sow: [0, 0.45], keeps: 8, row: 0.19, step: 0.17 } }, // prettier-ignore
};
const PLANTS = ['carrots', 'onions', 'cabbages', 'turnips', 'beans', 'pumpkins', 'flax', 'tea'], // whose plants garden.js can draw
  vowel = s => /^[aeiou]/i.test(s);

// Everything below is filled from LIST, and grows in place when a good is added, so whoever has read one of them sees the new one too.
export const GOODS = {}, // every entry, whole, with what it does not say
  SMALL = [], // what is in every larder of the roads (needs.js)
  SNACKS = [], // what a guard would eat where he stands
  WISHES = [], // what a guard wishes for: that, and something to drink
  LOOSE = {}, // what can be carried off in a house: [most, worth] (lives/slots.js)
  TASTES = [], // what a house runs out of (lives/dealings.js)
  SOME = [], // what one house has and the next has not (lives/dealings.js)
  CROPS = {}; // what grows in a bed, as garden.js wants it

// A good nobody has heard of before, from its entry alone. What the entry does not say is guessed from what it does: a larder good is made on
// farms more than in towns, by a third of the places, in what people use of it; it keeps about as well as an onion; one asks for a few if it is cheap.
export function add(k, o) {
  if (GOODS[k]) return GOODS[k];
  const many = o.many ?? k,
    one = o.one ?? (vowel(many) ? 'an ' : 'a ') + many.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1'),
    larder = o.use > 0 || o.farm > 0 || o.town > 0,
    use = o.use ?? (larder ? 0.03 : 0),
    coin = o.coin ?? 1,
    g = { one, many, coin, use, food: true, heap: 'basket', spoils: 0.03, ...o };
  if (larder) {
    g.farm ??= Math.round(use * 90 * 10) / 10;
    g.town ??= Math.round(use * 25 * 10) / 10;
    g.share ??= 0.35;
    g.asks ??= coin <= 1.5 ? [3, 6, 10] : coin <= 4 ? [1, 2, 4] : [1, 1, 2];
    SMALL.push(k);
  }
  GOODS[k] = g;
  if (g.hand === 'eat') SNACKS.push(k);
  if (g.hand) WISHES.push(k);
  if (g.house) LOOSE[k] = g.house;
  if (g.taste) TASTES.push(k);
  if (g.some) SOME.push(k);
  const look = g.bed && (g.bed.looks ?? (PLANTS.includes(k) ? k : null));
  if (look) CROPS[k] = { one: one.replace(/^an? /, ''), many, ...g.bed, looks: look }; // a bed that would need a new picture is no bed
  return g;
}
for (const [k, o] of Object.entries(LIST)) add(k, o);
// the beds in the order of their pictures, for a homestead picks what to sow by its place in the list
for (const k of PLANTS) {
  const c = CROPS[k];
  delete CROPS[k];
  CROPS[k] = c;
}
// How n of it are said: 'an egg', '12 eggs'.
export const some = (g, n) => (n === 1 ? GOODS[g].one : `${n} ${GOODS[g].many}`);
