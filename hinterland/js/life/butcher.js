// A butcher: beasts from the villages, meat that is good for two days, and skins for the cobblers. What a shop is, is in maker.js; who needs what, in js/shops.js.
import { Maker, plain } from './maker.js';
import { floor, n1, round } from './worker.js';

export class Butcher extends Maker {
  static id = 'butcher';
  static title = 'A butcher';
  static about =
    'A hook, a block, and something that looked at you this morning. What is not sold tomorrow is sold cheap, and what is not sold the day after belongs to the dogs, who know that.';
  static trade = {
    ...plain('butcher', { piece: 'dinner', of: 'meat', load: 'beast', few: 60, lot: 0.5 }),
    price: (v, has) => `A beast is ${round(5 * v) / 10} coin here. ${has < 60 ? 'There is little to feed them with, so they are thin, and dear.' : 'There are enough of them.'}`,
    craft: 'butcher',
    a: 'a butcher',
    mine: 'You slaughter and cut',
    place: 'butcher’s shop',
    under: 'hooks',
    tool: 'cleaver',
    verb: 'Slaughter and cut',
    begins: 'You pay for the key, and scrub the block until it is another colour',
    hours: [0.98, 0.4],
    rounds: 3,
    time: 0.045,
    move: 'chops',
    some: 1,
    order: 6,
    days: 5,
    wakes: 'It is hardly light. Something in the yard is breathing.',
    none: 'There is nothing in the yard, and nothing on the hooks. The dogs have gone to somebody else.',
    thins: 'Sell yesterday’s as today’s',
    thinned: 'You turn it over, so that the other side is on top. That side is from yesterday too.',
    honest: 'Say which day it is from',
    found: 'Somebody has laid a piece of yours on the table in the hall, and everybody has gone to stand by the window.',
    brought: 'They come on their own feet, on a rope, and the last one does not want to. It never does.',
    ordered: 'a ham and what goes with it',
    sold: ['They point, and you hold up the knife, and they say: less. They always say less, and then: a little more.', 'Bones, for soup. They say it is for the dog. They have no dog.', 'Somebody wants the head. They ask you to turn it round before you wrap it up.'],
    lines: ['There are four dogs at the door. They sit in the order in which they came.', 'The sawdust is fresh. You like the first hour of it.', 'You have washed your hands, and people still wait for you to put down the bread.'],
    how: o => `What you cut today is good today, and half of it tomorrow. ${o.N.hunger > 0.15 ? 'There is hunger in the city, and a beast eats what somebody could have had.' : 'Beasts come in from the villages and are paid for by the head.'} The skins go to the tanner, and the cobblers wait for them. Who marries wants a pig.`,
    made: (n, v, k) => (v < 0.6 ? `${n1(round(n), 'dinner')}, if nobody asks which part it is.` : v > 1 ? `${n1(round(n), 'dinner')}. The knife has gone where it wanted to, and that was right.` : k > 2 ? 'That was the last of it. You sit down on the step for a while, outside.' : `${n1(round(n), 'dinner')}, and a skin over the fence.`),
    asks: name => `${name} looks at the sausages, and then at what lies under the block. “What happens to those?”`,
    wants: (name, n) => `“A ham,” says ${name}, “and what goes with it. In ${n} days. My mother-in-law is coming, and she counts.”`,
    events: { wed: (o, n) => `“A pig,” says ${o.name}. “A whole one, in ${n}. There will be forty of us, and nobody has eaten for two days, because they know.”` },
    came: { wed: o => `${o.name} has fetched the pig for the wedding. Somebody had put a flower behind its ear.` },
    own: o => {
      const n = floor(o.bag.food);
      return n >= 1 && [`Hang up the ${n1(n, 'measure')} of food and game you have brought`, () => ((o.bag.food -= n), (o.b.mat += 0.8 * n), 'Nobody asks what it was. They ask what it costs.')];
    },
  }; // prettier-ignore
}
