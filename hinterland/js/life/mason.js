// A mason: stone, and what is meant to stay. Ovens crack every year, and some of the dead are to have a name over them. What a shop is, is in maker.js; who needs what, in js/shops.js.
import { Maker, plain } from './maker.js';
import { n1 } from './worker.js';

export class Mason extends Maker {
  static id = 'mason';
  static title = 'A mason';
  static about =
    'Stone, and a hammer that makes it a little less every day. What you put right stays right for longer than you do, and some of it has names on it.';
  static trade = {
    ...plain('mason', { piece: 'piece', of: 'stone', load: 'cartload', few: 4, less: 'There is hardly any cut. When the ground is frozen nobody breaks it.' }),
    craft: 'mason',
    a: 'a mason',
    mine: 'You work stone',
    place: 'yard',
    under: 'lean-to',
    tool: 'chisel',
    verb: 'Cut the stone',
    begins: 'You pay for the key, and roll somebody’s unfinished saint behind the shed',
    hours: [0.03, 0.62],
    rounds: 4,
    time: 0.05,
    move: 'carves',
    some: 0.2,
    from: { of: 'iron', as: 'stone', coin: 1, low: 0, one: 'a load of stone from the heap by the mine', said: 'They are glad that somebody takes it away. You will not be, by the evening.' },
    wakes: 'Morning. There is dust on the blanket, and it has your shape.',
    none: 'There is no stone in the yard that is not already something.',
    thins: 'Fill the cracks with lime and dust',
    thinned: 'It is as smooth as a cheek. It is a good thing that it does not rain in here.',
    honest: 'Put the cracked ones aside',
    found: 'A step of yours has broken in two, and somebody was standing on it. They have carried both to the hall, the step and the one who stood on it.',
    brought: 'Two oxen bring it, and go home much faster.',
    ordered: 'a doorstep and a lintel',
    sold: ['They want a doorstep, and stand on it for a while in the yard, like people who already live there.', 'They ask how long it lasts. You say, longer than the house. They had not wanted to hear that.', 'A trough. They lay a hand on it, flat, as one does with a horse.'],
    lines: ['There is a chip in your eyebrow. It has been there since spring.', 'If one hits it right it sounds like a bell, and if not, like a mistake.', 'Somebody has left a child here to look on. The child has not blinked yet.'],
    how: o => `A piece takes you more than a day, and it waits for as long as it has to. Stone is broken before the gates, except when it freezes${o.where('iron') ? `; by the mines they give it away for the carrying. In ${o.where('iron')}, there is such a heap` : ''}. Bakers, potters and smiths have ovens, and ovens crack. And there are the dead.`,
    made: (n, v, k) => (v < 0.6 ? 'It is a stone with a flat side. It had that before.' : v > 1 ? 'The corner is there. It was in there the whole time, and now it is there.' : k > 3 ? 'Your hands go on hitting for a while after you have stopped.' : 'A finger’s breadth of it is dust now, and it is beginning to look like something.'),
    asks: name => `${name} has rain in the kitchen. “There is a stone missing by the door. I have put my brother’s hat there. I’ll have the coin in autumn.”`,
    wants: (name, n) => `“A doorstep,” says ${name}, “and something to go over the door. In ${n} days. We have had a door between two holes since the wedding.”`,
    events: { died: o => `“Only the name,” says ${o.name}. “${o.who}. I can’t read it, but I want it to be there. When you have time. It is not as if there were a hurry now.”` },
    lacks: {
      baker: ['the oven put right', 'There is a crack from the door to the back, and half of the street is being warmed by it.'],
      potter: ['the kiln put right', 'It has burst with forty jugs in it. I have sat in front of it since yesterday.'],
      smith: ['the hearth put right', 'The fire has looked out at the back, and the back is where I sleep.'],
    },
    came: { died: o => `${o.name} has fetched the stone for ${o.who}. They had brought a barrow, and then carried it.` },
    own: o => {
      const n = o.bag.stone ?? 0;
      return n > 0 && [`Unload your ${n1(n, 'load')} of stone`, () => ((o.b.mat += n), (o.bag.stone = 0), 'You put it down, and straighten up, in that order, and with some time in between.')];
    },
  }; // prettier-ignore
}
