// A fletcher: straight wood, feathers, and a city with a wall. The wall takes arrows every few days, and more of them in a war, and whoever rules there pays for them.
// What a shop is, is in maker.js; who needs what, in js/shops.js (arrows).
import { TRADES } from 'base/counter.js';
import { Maker, logs, plain } from './maker.js';
import { ceil } from './worker.js';

const EVERY = 8; // days between two orders from the wall

export class Fletcher extends Maker {
  static id = 'fletcher';
  static title = 'A fletcher';
  static about =
    'Straight wood, grey feathers, and a wall that wants more of them than it says aloud. You make one thing, and try not to think about where it goes.';
  static trade = {
    ...plain('fletcher', { piece: 'sheaf', pieces: 'sheaves', of: 'wood', load: 'load', few: 10, lot: 0.5 }),
    craft: 'fletcher',
    a: 'a fletcher',
    mine: 'You make arrows',
    place: 'workshop',
    under: 'drying rack',
    tool: 'feathers',
    verb: 'Shave and feather',
    begins: 'You pay for the key, and sweep out feathers that are older than you',
    hours: [0.03, 0.62], // one has to see whether it is straight
    rounds: 4,
    time: 0.05,
    move: 'fletches',
    some: 0.3,
    order: 3,
    wakes: 'Morning. There is a feather in your mouth.',
    none: 'There is no wood left that is straight. There is a chair. You have looked at the chair.',
    thins: 'Glue them, and leave out the thread',
    thinned: 'They fly. They fly once.',
    honest: 'Bind every feather with thread',
    found: 'Somebody has shot six of yours at a door, before the hall, from ten steps. Two have hit the door.',
    brought: 'Ash, split small, and a sack of somebody’s geese.',
    ordered: 'three sheaves for a hunt',
    sold: ['They look along it with one eye shut, and the other eye looks at you.', 'They want them with red feathers, so that they find them again. They shoot into bushes, then.', 'They ask how far they go. You say: as far as the bow. They had hoped for something else.'],
    lines: ['You have sneezed, and it will take the whole morning to sort them again.', 'The geese across the yard go quiet when you come out.', 'A crooked one goes into the fire. It burns as straight as the others.'],
    how: o => `A sheaf is two dozen, and takes you the better part of a day. Wood comes on the carts, or on your own shoulder. ${o.trade.s.war ? 'There is a war, and the wall asks every week.' : 'The wall takes some every week, for practice, they say, and so that there are some.'} The others are for hunters.`,
    made: (n, v, k) => (v < 0.6 ? 'They are arrows. Some of them are also a little round the corner.' : v > 1 ? 'You lay one across a finger, and it stays there, and does not know where to fall.' : k > 3 ? 'The light is going, and every feather has become grey.' : 'A dozen more. They hang there with their feathers down, like something from the kitchen.'),
    asks: name => `${name} has three, and wants a fourth. “For the pot,” they say. “I’ll bring you the half of whatever it hits.”`,
    wants: (name, n) => `“Three sheaves,” says ${name}. “In ${n} days. There is a stag. I have been saying that for four years.”`,
    came: { wall: o => `Somebody from the wall has fetched ${o.n === 1 ? 'a sheaf' : `${o.n} sheaves`}. They signed for it with a cross, and the cross was crooked.` },
    own: o => {
      const wood = logs(o, 0.05, n => `Split ${n} of your own wood into shafts`, 'Half of it is straight. That is more than one can say of most things.'),
        f = o.bag.plumes ?? {},
        n = Math.floor(Object.values(f).reduce((a, b) => a + b, 0));
      return [
        ...(wood ? [wood] : []),
        ...(n > 0 ? [[`Use the ${n === 1 ? 'feather' : `${n} feathers`} you have found`, () => ((o.bag.plumes = {}), (o.b.fame = Math.min(1, o.b.fame + 0.01 * n)), 'Nobody else has such ones. They fly no better, and everybody wants them.')]] : []),
      ];
    },
  }; // prettier-ignore
  // The wall comes first, every week or so.
  asked() {
    const { s, b, people } = this;
    if ((s.armed ?? -99) > this.day - EVERY) return super.asked();
    const n = people.shops.arrows + 1,
      war = n > 3;
    return { id: null, chest: true, name: 'Somebody from the wall', n, coin: ceil(n * TRADES.fletcher.price * Math.min(1, b.dear)), due: this.day + 6, what: 'arrows for the wall', text: war ? `“${n} sheaves,” says the one from the wall. “We had more yesterday. We know where they are. We can’t go there.”` : `“${n} sheaves,” says the one from the wall. “They go into a barrel, and we look at them. That is how it should be.”` }; // prettier-ignore
  }
  promised(o) {
    super.promised(o);
    if (o.chest) this.s.armed = this.day;
  }
  given(o) {
    super.given(o);
    if (o.chest) this.people.shops.armed(o.n);
  }
}
