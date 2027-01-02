// A baker: up before everybody, and what is not sold by the evening is not bread any more. What a shop is, is in maker.js.
import { Maker } from './maker.js';
import { floor, n1, round } from './worker.js';

const SACK = 1; // of grain

export class Baker extends Maker {
  static id = 'baker';
  static title = 'A baker';
  static about =
    'An oven that wants to be fed before anybody is up, a shelf that has to be empty by the evening, and a street that knows what a loaf should cost.';
  static trade = {
    craft: 'baker',
    a: 'a baker',
    mine: 'You bake',
    place: 'bakehouse',
    under: 'trough',
    tool: 'peel',
    verb: 'Knead and bake',
    begins: `Pay for the key, and light the oven`,
    hours: [0.86, 0.3], // from long before it is light
    rounds: 3,
    time: 0.045,
    move: 'pour',
    some: 1, // loaves, for somebody who can't pay
    order: 14,
    days: 4,
    lot: SACK,
    wakes: 'It is still dark. That is when it begins.',
    none: 'There is no flour in the trough. An oven without bread is only a warm place to be worried in.',
    thins: 'Stretch the flour with what the miller sweeps up',
    thinned: 'It is white. Nobody has ever asked what else is white.',
    honest: 'Bake with flour again, and nothing else',
    found: 'Somebody has broken a loaf of yours in two at the counter, and rubbed it between two fingers, and it did not sound like bread.',
    brought: 'Somebody from the granary brings it on his back and lets it fall, and for a while you cannot see each other.',
    ordered: 'a whole board of loaves',
    sold: ['They take the dark ones first. They always take the dark ones first.', 'A loaf, and half a loaf, and somebody who wants to know whether it is from today.', 'For a while there are six people in the shop, and it holds four.'],
    lines: ['The oven ticks while it cools.', 'There is flour on everything, and on the cat.', 'Somebody has slept against your wall again, on the side where the oven is.'],
    how: o => `It has to be out of the oven when they get up, so you begin while it is dark. What is left in the evening nobody wants. ${o.N.hunger > 0.15 ? 'Grain is dear this year, and it is you they look at when it is.' : 'Grain comes from the granary, and is paid for.'}`,
    made: (n, v, k) => (v < 0.6 ? `${n1(round(n), 'loaf', 'loaves')}. They are flat, and one could keep a door open with them.` : `${n1(round(n), 'loaf', 'loaves')}${v > 1 ? ', and the whole street turns over in its sleep' : k > 2 ? '. That was the last of them' : ''}.`),
    stuff: (mat, days) => (mat < 0.1 ? 'No flour.' : `Flour for ${n1(floor(days), 'day')}.`),
    shelf: n => (n < 0.5 ? 'The shelf is empty.' : `${n1(floor(n), 'loaf', 'loaves')} on the shelf.`),
    price: (v, has) => `A sack of grain, ground, is ${round(10 * v) / 10} coin at the granary. ${has < 60 ? 'They have little, and say so before you ask.' : 'They have enough.'}`,
    lots: k => n1(k, 'sack'),
    yesterday: n => `Yesterday ${n1(round(n), 'loaf', 'loaves')}.`,
    asks: name => `${name} stands at the end of the counter and waits until the others have gone. “Yesterday’s would do.”`,
    wants: (name, n) => `“Fourteen loaves,” says ${name}. “In ${n} days. There is going to be a lot of family.”`,
    // what one has brought in oneself, from a farm or a town where it is cheap
    own: o => {
      const n = floor(o.bag.food);
      return n >= 1 && [`Grind ${n1(n, 'measure')} of your own food into the trough`, () => ((o.bag.food -= n), (o.b.mat += 0.8 * n), 'It is less than it was, and it is flour.')];
    },
  }; // prettier-ignore
}
