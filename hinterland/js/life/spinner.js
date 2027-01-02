// A spinner: wool from the villages, and weavers who would have to do it themselves in the evening. What a shop is, is in maker.js; who needs what, in js/shops.js.
import { Maker, plain } from './maker.js';
import { n1 } from './worker.js';

export class Spinner extends Maker {
  static id = 'spinner';
  static title = 'A spinner';
  static about =
    'A spindle, and a thread that is never finished. You can do it while you walk, while you listen and while you are angry, and somebody will wear it and not know which.';
  static trade = {
    ...plain('spinner', { piece: 'hank', of: 'wool', load: 'bale', few: 3, lot: 0.5 }),
    craft: 'spinner',
    a: 'a spinner',
    mine: 'You spin',
    place: 'spinning room',
    under: 'wool',
    tool: 'spindle',
    verb: 'Comb and spin',
    begins: 'You pay for the key, and put a stool where the light falls',
    hours: [0.03, 0.74], // one does not have to see it, one feels it
    rounds: 5,
    time: 0.05,
    move: 'spin',
    some: 0.3,
    order: 2,
    from: { of: 'wool', as: 'wool', coin: 1.3, low: 5, one: 'a bale of wool', said: 'There is half a hedge in it. You will meet it again, thorn by thorn.' },
    wakes: 'Morning. Your fingers have begun without you.',
    none: 'There is no wool. The spindle turns when somebody opens the door, and then stops.',
    thins: 'Spin in the short hairs from under the table',
    thinned: 'It is as thick as the other, and softer. That is because it is already coming apart.',
    honest: 'Spin only the long wool',
    found: 'A weaver has laid a thread of yours on the table in the hall, and pulled, and it did not take two hands.',
    brought: 'It comes in a sack, and when one opens the sack it is three times as much.',
    ordered: 'two hanks, both the same',
    sold: ['They pull a little of it out, and let it go, and it goes back. They like that.', 'A hank, for stockings. They ask whether it scratches. You ask who for.', 'They hold it against the sleeve it is for. It is nearly the same. Nearly is a long way off, with grey.'],
    lines: ['You have dreamed of a thread, and woken up, and had it in your hand.', 'People tell you things, because you look at the spindle and not at them.', 'The wool remembers the sheep when it rains.'],
    how: o => `A hank takes half a day. Two of them are a length of cloth, and the weavers come for them every week, if you have any; otherwise they spin for themselves, and sleep less. Wool comes once a year, in spring, and here it is dear. ${o.where('wool') ? `In ${o.where('wool')}, they have some.` : ''}`,
    made: (n, v, k) => (v < 0.6 ? 'There are places where it is a rope, and places where it is hope.' : v > 1 ? 'It runs, and runs, and you have not looked at it once.' : k > 4 ? 'You can’t tell any more whether your eyes are open.' : 'The spindle goes down to the floor, and is wound up again. That was an arm’s length. There are some thousand in it.'),
    asks: name => `${name} has a stocking on one hand, and two fingers look out of it. “A bit of grey, if there is an end left over.”`,
    wants: (name, n) => `“Two hanks,” says ${name}, “in ${n} days, and both the same. Last time it was a coat with one light arm.”`,
    events: { born: (o, n) => `“For a shawl,” says ${o.name}. “${o.who} is very small, and there is a draught everywhere.” In ${n}.` },
    lacks: { weaver: ['yarn for the loom', 'The loom eats faster than I can spin. I have been up until the cock, and the cock has looked at me.'] },
    came: { born: o => `${o.name} has fetched wool, for a shawl for ${o.who}. They have rubbed it on their own cheek first.` },
    own: o => {
      const n = o.bag.wool ?? 0;
      return n > 0 && [`Carry your ${n1(n, 'bale')} of wool in`, () => ((o.b.mat += n), (o.bag.wool = 0), 'You pull out the thorns, and a beetle, who has come a long way.')];
    },
  }; // prettier-ignore
}
