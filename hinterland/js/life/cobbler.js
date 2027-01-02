// A cobbler: skins from the butchers or off the back of whoever hunts, and feet. Who walks for a living wears out a pair in two years, and who marries wants to do it in new ones.
// What a shop is, is in maker.js; who needs what, in js/shops.js.
import { Maker, plain } from './maker.js';

const SKIN = 0.25, // of what the bench counts in, out of a hide of one's own
  SMALL = new Set(['rabbit', 'hare', 'squirrel', 'marmot', 'boarlet']); // five of them for one

export class Cobbler extends Maker {
  static id = 'cobbler';
  static title = 'A cobbler';
  static about =
    'A last, an awl and a smell that stays in the curtains. Everybody who comes in has taken off one shoe, and stands there on the other leg.';
  static trade = {
    ...plain('cobbler', { piece: 'pair', of: 'leather', load: 'bundle', few: 2, less: 'The butchers have had little to do, and so there are no hides.' }),
    craft: 'cobbler',
    a: 'a cobbler',
    mine: 'You make shoes',
    place: 'workshop',
    under: 'bench',
    tool: 'awl',
    verb: 'Cut and sew',
    begins: 'You pay for the key, and nail up a shoe over the door',
    hours: [0.03, 0.66],
    rounds: 4,
    time: 0.05,
    move: 'straps',
    some: 0.2,
    wakes: 'Morning. Somebody goes past outside, and you hear that the left one is loose.',
    none: 'There is no leather left but the bit you kneel on.',
    thins: 'Put bark between the soles',
    thinned: 'It looks the same, and it walks the same, until the first puddle.',
    honest: 'Use leather all the way through',
    found: 'Somebody has put a shoe of yours into a bowl of water, in the hall, and everybody has watched it open.',
    brought: 'The hides come from the tanner, folded, with the hair side in. The cat leaves.',
    ordered: 'two pairs of boots',
    sold: ['They walk up and down in them, and look at their feet as if they belonged to somebody they would like to know.', 'They ask whether they will stretch. You say yes. Everything does.', 'A pair for a child, two fingers too long. They will fit in spring, and in autumn they will belong to the brother.'],
    lines: ['There are eleven single shoes on the shelf that nobody has ever come back for.', 'You know people by their heels. You greet some of them too late because of it.', 'The wax is soft today. It is going to be warm.'],
    how: o => `A pair takes you a day, and what is not sold does not go bad. The leather comes from the butchers’ beasts${o.N.stock.hides < 2 ? ', and they have had little to do' : ''}; if you hunt, bring the hides here. Whoever stands on a wall or carries things for others walks through a pair in two years.`,
    made: (n, v, k) => (v < 0.6 ? 'It is a shoe, and it would rather be a bag.' : v > 1 ? 'The stitches lie there like a row of teeth in a good mouth.' : k > 3 ? 'You have sewn the last part by feeling, and some of it was your thumb.' : 'One sole is on. The other one watches.'),
    asks: name => `${name} has tied them together with string, and the string has gone through too. “Only the sole,” they say. “I can pay when we have been paid.”`,
    wants: (name, n) => `“Boots,” says ${name}. “Two pairs, in ${n} days. One of them is for somebody who does not know it yet, so I have brought their footprint.” It is a good footprint.`,
    events: { wed: (o, n) => `“I am getting married,” says ${o.name}, “or somebody of us is, and everybody will look down when they kneel.” In ${n}.` },
    lacks: {
      guard: ['new boots for the wall', 'You stand in the wet for eight hours, and then you tell me that it is only the one hole.'],
      carrier: ['shoes that hold', 'I have carried three sacks up from the gate, and left a sole behind on every stair.'],
    },
    came: { wed: o => `${o.name} has taken the shoes to be married in. They carried them home, and walked there in the old ones.` },
    own: o => {
      const l = o.bag.skins ?? [];
      return l.length > 0 && [`Cut up the ${l.length === 1 ? 'hide' : `${l.length} hides`} you have brought`, () => {
        o.b.mat += l.reduce((n, s) => n + SKIN * (SMALL.has(s.kind) ? 0.2 : 1), 0);
        o.bag.skins = [];
        return 'You know where this one comes from, and you do not tell the customers.';
      }];
    },
  }; // prettier-ignore
}
