// What passes between people, in words, for everything that tells of it: somebody who talks (hinterland/js/village/said.js), the page (tell.js), the books (legends/scribe.js).
// Each gives the parts of a sentence without its full stop. 'S' is who did it, 'O' to whom; whoever tells it puts the names in.
// Everything is in the past, so that it is right for 'I', for 'we' and for a name.
// It was too much, in words: what somebody did, and did not stop doing. How it looked to the others.
export const UNDONE = {
  wept: 'could not stop weeping',
  'kept quiet': 'did not say a word any more',
  held: 'would not let go of whoever was nearest',
  watched: 'stood and stared, and did not hear anybody',
  dug: 'dug in the garden all night, and could not say what for',
  shouted: 'shouted at everybody until there was no voice left',
  stood: 'stood in the door with a stick, and let nobody in',
  hid: 'crept away somewhere, and was not found until evening',
  ran: 'ran out of the house in the night',
  struck: 'beat the table to pieces',
  counted: 'counted everything in the house, over and over',
  'lay still': 'would not get up any more',
  shared: 'gave away what there was in the house',
  sang: 'sang the same few words the whole night',
};

const WORK = { roof: 'mended the roof', fence: 'mended the fence', wood: 'cut the firewood', water: 'fetched the water', baking: 'did the baking', mending: 'did the mending', harvest: 'helped to bring in the harvest', digging: 'dug the garden', watch: 'stood the night watch' }, // prettier-ignore
  DONE = { roof: 'a mended roof', fence: 'a mended fence', wood: 'firewood cut', water: 'water fetched', baking: 'a day’s baking', mending: 'the mending done', harvest: 'help with the harvest', digging: 'a garden dug', watch: 'a night’s watch' }, // prettier-ignore
  NEED = { roof: 'the roof', fence: 'the fence', wood: 'the firewood', water: 'the water', baking: 'the baking', mending: 'the mending', harvest: 'the harvest', digging: 'the garden', watch: 'the night watch' }, // prettier-ignore
  PIECES = ['ladder', 'saw', 'axe', 'scythe', 'spade', 'ring', 'cup', 'knife', 'pipe', 'shawl', 'spoon', 'button', 'comb'], // prettier-ignore
  SOME = ['honey', 'cherries', 'ale', 'salt', 'firewood', 'onions', 'candles', 'smoked fish', 'nuts', 'milk', 'eggs', 'bread', 'meat', 'cheese', 'grain', 'flour', 'herbs']; // prettier-ignore
// A thing by its name, or null for what is counted some other way (coins, cows).
export const good = what => PIECES.includes(what) ? `${/^[aeiou]/.test(what) ? 'an' : 'a'} ${what}` : SOME.includes(what) ? `some ${what}` : null; // prettier-ignore
const got = w => DONE[w] ?? good(w) ?? 'something',
  side = g => (!g || g.kind === 'word' ? 'a promise' : g.kind === 'loan' ? `the loan of ${good(g.what) ?? 'a tool'}` : g.kind === 'silence' ? 'keeping quiet about something' : got(g.what)), // prettier-ignore
  back = e =>
    e.what === 'promise'
      ? ['S', ' kept a promise to ', 'O']
      : ['S', ` brought ${good(e.what)} back to `, 'O'],
  cake = e => (e.more?.cake ? `, with ${good(e.more.cake)}` : '');
// What somebody learns with a master (learning.js), after 'learned' and 'is learning'.
export const TRADE = { smith: 'to work iron', weaver: 'to weave', miller: 'to keep a mill', innkeeper: 'to keep an inn', builder: 'to build', woodcutter: 'to fell trees', fisher: 'to fish', baker: 'to bake' }; // prettier-ignore
export const WORDS = {
  bound: e => ['S', ' went to live with ', 'O', ` and learn ${TRADE[e.what] ?? 'a trade'}`],
  beat: () => ['S', ' beat ', 'O', ' for something that was spoiled at work'],
  shown: () => ['S', ' showed ', 'O', ' once more how it is done, and did not shout'],
  ranhome: () => ['O', ' ran away from the master in the night, and ', 'S', ' opened the door'],
  sentback: () => ['O', ' ran away from the master in the night, and ', 'S', ' sent the child back'],
  learned: e => [
    'S',
    ` had learned ${TRADE[e.what] ?? 'a trade'}, and `,
    'O',
    ' said so in front of the others',
  ],
  tookshop: e => [
    'S',
    ` went on alone where the master had died, and still knows how ${TRADE[e.what] ?? 'it is done'}`,
  ],
  wentoff: e => ['S', { wild: ' went away to live in the wild', shame: ' packed in the night and went, for shame', afraid: ' moved away, out of fear', 'a trade': ' went to find a place where there was work for somebody with a trade', 'a master': ' ran away from the master, and was not seen again' }[e.what] ?? ' went away for good'], // prettier-ignore
  undone: e => ['O', ` ${UNDONE[e.what] ?? UNDONE.wept}`],
  sat: () => ['S', ' sat with ', 'O', ' for an evening, and did not say much'],
  managed: e => ['S', ` said that ${NEED[e.what]} could wait, and that no help was needed`],
  declined: e => ['S', ' would not help ', 'O', ` with ${NEED[e.what]}${e.more?.says ? `, because of ${e.more.says}` : ''}`], // prettier-ignore
  did: e => ['S', ` ${WORK[e.what] ?? 'did something'} for `, 'O', e.more?.says ? `, and said: ${e.more.says}` : e.more?.unasked ? ', without being asked' : ''], // prettier-ignore
  taught: e => ['S', ' showed ', 'O', ` how to get better at ${e.what}`],
  dealt: e => ['S', ` got ${side(e.more?.gets)} from `, 'O', ` for ${side(e.more?.gives)}`],
  round: e => ['S', ` got ${got(e.more.gets)} from `, 'O', `, who got ${got(e.more.theirs)} from somebody else, who got ${got(e.more.gives)}, all the way round`], // prettier-ignore
  kept: e => [...back(e), cake(e)],
  keptlate: e => [...back(e), `${cake(e)}, later than was said`],
  forgot: e => ['S', e.more?.what === 'thing' ? ' never brought back what belonged to ' : ' forgot what had been promised to ', 'O'], // prettier-ignore
  letstand: () => ['S', ' did not ask ', 'O', ' for it back. It was a reason to come by'],
  broke: e => ['S', ` broke ${good(e.what)} that belonged to `, 'O'],
  spoiled: e => ['S', ` let ${good(e.what) ?? 'something'} go to waste that belonged to `, 'O'],
  fell: e => ['S', { ladder: ' fell off a ladder', well: ' slipped at the well', ice: ' fell on the ice' }[e.more?.at] ?? ' fell in the dark'], // prettier-ignore
  dropped: e => ['S', ` lost ${good(e.what)} near the house of `, 'O'],
  found: e => ['S', ` found ${good(e.what)}, and brought it back to `, 'O'],
  keptit: e => ['S', ` found ${good(e.what)} that belonged to `, 'O', ', and said nothing'],
  owned: () => ['S', ' went to ', 'O', ' and owned up'],
  tookblame: () => ['S', ' took the blame before ', 'O', ' for what somebody else had done'],
  letblame: () => ['S', ' let ', 'O', ' think that it was somebody else'],
  left: e => ['S', ` left ${good(e.what) ?? (e.what === 'coin' ? 'some coins' : 'something')} at the door of `, 'O', ', and nobody was to know'], // prettier-ignore
  pretended: () => ['S', ' took thanks from ', 'O', ' for something that somebody else had done'],
  notme: () => ['S', ' would not be thanked by ', 'O', ' for something that somebody else had done'],
  cameout: e =>
    ({
      tookblame: ['S', ' had not done it after all, and ', 'O', ' found out'],
      letblame: ['O', ' found out that ', 'S', ' had let somebody else be blamed'],
      pretended: ['O', ' found out that ', 'S', ' had not been the one to thank'],
    })[e.more?.of] ?? [
      `it came out who had ${e.more?.good ? 'been good to' : 'done it to'} `,
      'O',
      ', and it was ',
      'S',
    ],
  gaveto: e => ['S', ' gave ', 'O', ` ${good(e.what) ?? 'something to eat'}`],
  couldnot: e => ['S', ` could not eat the ${e.what} from `, 'O', ', and did not say so'],
  without: () => ['S', ' went without supper for ', 'O', ', and said: I have eaten'],
  cameby: e => ['S', ' came by to see ', 'O', e.more?.says ? ', and said it was to borrow something' : ''],
  sentword: () => ['S', ' sent somebody to ', 'O', ', because they were not speaking'],
  together: e => ['S', ` had help with ${NEED[e.what]}: ${e.who.length} came${e.more?.foes ? ', two of whom were not speaking' : ''}`], // prettier-ignore
};
