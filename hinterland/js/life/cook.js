// A cook: for whoever has no hearth, or nobody who stands at it. Hot at noon or not at all. What a shop is, is in maker.js; who needs what, in js/shops.js.
import { Maker, plain } from './maker.js';
import { floor, n1, round } from './worker.js';

export class Cook extends Maker {
  static id = 'cook';
  static title = 'A cook';
  static about =
    'One pot, one spoon, and a queue of people who live in rooms without a fire. By the evening you know who has work, who has none, and who has somebody.';
  static trade = {
    ...plain('cook', { piece: 'bowl', of: 'food', load: 'sack', few: 60, lot: 0.5, less: 'They have little, and you can taste it.' }),
    craft: 'cook',
    a: 'a cook',
    mine: 'You cook for people who have no hearth',
    place: 'cookshop',
    under: 'table',
    tool: 'pans',
    verb: 'Chop and stir',
    begins: 'You pay for the key, and light the fire under somebody else’s pot',
    hours: [0.02, 0.5],
    rounds: 3,
    time: 0.045,
    move: 'chops',
    some: 1,
    order: 6,
    days: 4,
    wakes: 'Morning. The pot is where you left it, and so is what is stuck to it.',
    none: 'There is nothing to put into the pot. You have stirred the water, out of habit.',
    thins: 'Pour in another bucket of water',
    thinned: 'One can see the spoon. Before, one could not.',
    honest: 'Let it be as thick as it should be',
    found: 'Somebody has carried a bowl of yours to the hall, and has asked them to find something in it. They have taken turns.',
    brought: 'Turnips, grain, half a sheep, and onions, which have been crying since the market.',
    ordered: 'supper for six',
    sold: ['They eat standing, with their back to the wall, and bring back the bowl licked clean.', 'Somebody asks what is in it. The others look at them.', 'They blow on it for so long that it is cold, and then say that it is cold.'],
    lines: ['Somebody has put back the spoon they took in autumn.', 'It tastes of something. You do not know of what, and you have made it.', 'The same seven stand there before you have opened. They do not talk to one another. They would miss one another.'],
    how: o => `It has to be hot at noon, and what is left in the evening goes to whoever keeps pigs. ${o.N.hunger > 0.15 ? 'Food is dear this year, and the queue is longer, and has less in its hand.' : 'Grain and roots come from the granary; the fire takes a little wood.'} When somebody has died, the others come to you for what is eaten afterwards.`,
    made: (n, v, k) => (v < 0.6 ? `${n1(round(n), 'bowl')}. It is hot, and that is what one can say about it.` : v > 1 ? `${n1(round(n), 'bowl')}, and two people have come in who were only going past.` : k > 2 ? `${n1(round(n), 'bowl')}. Your face is as red as the fire.` : `${n1(round(n), 'bowl')}. You put the lid on, and it lifts it again.`),
    asks: name => `${name} has brought their own bowl, and holds it so that you can see that it is a small one. “I’ll pay on the day we are paid.”`,
    wants: (name, n) => `“Supper for six,” says ${name}. “In ${n} days. I have told them that I am cooking it myself, so bring it after dark.”`,
    events: { died: (o, n) => `“It is for afterwards,” says ${o.name}, “when we have buried ${o.who}. They will all come back with us, and they will be hungry, and ashamed of it.” In ${n}.` },
    came: { died: o => `${o.name} has fetched supper, for those who were at the grave of ${o.who}. The bowls came back washed.` },
    own: o => {
      const n = floor(o.bag.food);
      return n >= 1 && [`Put your own food into the pot, ${n1(n, 'measure')}`, () => ((o.bag.food -= n), (o.b.mat += 0.9 * n), 'It sinks, comes up once, and is soup.')];
    },
  }; // prettier-ignore
}
