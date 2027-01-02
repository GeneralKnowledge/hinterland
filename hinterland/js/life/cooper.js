// A cooper: staves, hoops, and everybody who keeps something wet. Butchers salt in barrels, bakers carry water, and a barrel holds or it does not.
// What a shop is, is in maker.js; who needs what, in js/shops.js.
import { Maker, logs, plain } from './maker.js';

export class Cooper extends Maker {
  static id = 'cooper';
  static title = 'A cooper';
  static about =
    'Twenty pieces of wood that want to fall apart, and two rings of iron that do not let them. What you make is filled by others, and they only think of you when the floor is wet.';
  static trade = {
    ...plain('cooper', { piece: 'barrel', of: 'wood', load: 'load', few: 10, less: 'There is little of it in the city, and half of that is being sat on.' }),
    craft: 'cooper',
    a: 'a cooper',
    mine: 'You make barrels',
    place: 'yard',
    under: 'workbench',
    tool: 'drawknife',
    verb: 'Shave and bind',
    begins: 'You pay for the key, and light a fire of shavings in the yard',
    hours: [0.03, 0.64],
    rounds: 4,
    time: 0.05,
    move: 'shaves',
    some: 0.3,
    wakes: 'Morning. In the night one of them has gone off, as they do when it turns dry.',
    none: 'There is not a stave left, only hoops. Hoops alone roll very well.',
    thins: 'Use staves with a knot in them',
    thinned: 'You rub wax into it. From outside one would have to know.',
    honest: 'Use clean staves, and nothing else',
    found: 'Somebody has set a bucket of yours on the table in the hall, full, and then everybody has waited, and it did not take long.',
    brought: 'Oak, split and not sawn, and iron for the hoops on top. It is heavier than it will ever be again.',
    ordered: 'two barrels for the winter',
    sold: ['They knock on it, and listen, and nod. Nobody knows what they listen for.', 'A bucket. They look through it at you before they pay, as if it were a window.', 'They ask whether it has been wet yet. It has been wet since yesterday.'],
    lines: ['You have been inside more barrels than most people have been inside churches.', 'A hoop has rolled down the whole street, and three children have brought it back, and want to do it again.', 'The fire in the middle of the staves is out, and they have kept the shape.'],
    how: o => `A barrel takes you a day, and a row of buckets too. Timber comes on the carts, or you bring your own; the hoops are iron. ${o.N.stock.iron < 6 ? 'There is hardly any iron in the city just now.' : ''} Butchers, bakers, potters and cobblers all have something standing in the wet, and every one of those rots in the end.`.replace('  ', ' '),
    made: (n, v, k) => (v < 0.6 ? 'It stands. You would not put anything into it that you want to see again.' : v > 1 ? 'You pour in a cup of water and turn it round and round, and the water stays what it was.' : k > 3 ? 'Your knees are as round as the barrel by now.' : 'The staves stand in their ring and lean on one another, like people in a doorway.'),
    asks: name => `${name} carries a bucket, and a second bucket under the first. “If you could put a new bottom into it. I’ll have the coin when the month is over.”`,
    wants: (name, n) => `“Two barrels,” says ${name}. “In ${n} days. One for cabbage, and one that the others need not know about.”`,
    lacks: {
      butcher: ['a barrel to salt in', 'The brine was on the floor this morning, and the pork was on its own.'],
      baker: ['a water butt', 'I carry it in from the well, and it goes home again by itself.'],
      cobbler: ['a tub to soak in', 'The leather is dry, and I am wet.'],
      potter: ['a tub for the slip', 'It has run out under the door. The step is very smooth now.'],
    },
    own: o => logs(o, 0.1, n => `Split ${n} of your own wood into staves`, 'It should lie for two years. You give it until tomorrow.'),
  }; // prettier-ignore
}
