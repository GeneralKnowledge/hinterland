// What passes between people, in words, for everything that tells of it: somebody who talks (hinterland/js/village/said.js), the page (tell.js), the books (legends/scribe.js).
// Each gives the parts of a sentence without its full stop. 'S' is who did it, 'O' to whom, { who: id } anybody else; whoever tells it puts the names in.
// Everything is in the past, so that it is right for 'I', for 'we' and for a name.
import { WAYS } from '../base/faraway.js';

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
  shutshop: e => ['S', ` has shut it: nobody there ${e.more?.for === 'nobody would' ? 'wanted to go on' : 'knows how'} ${TRADE[e.what] ?? 'it is done'}`], // prettier-ignore
  tookshop: e =>
    e.more?.as && e.more.as !== 'apprentice'
      ? [
          'S',
          ` has it now, and ${{ child: 'goes on where a parent did', spouse: 'goes on alone', kin: 'keeps it in the family', buyer: 'paid for it' }[e.more.as]}, and knows how ${TRADE[e.what] ?? 'it is done'}`,
        ]
      : [
          // prettier-ignore
          'S',
          ` went on alone where the master had died, and still knows how ${TRADE[e.what] ?? 'it is done'}`,
        ],
  wentoff: e => ['S', { levy: ' was taken for the army, and looked back once at the last house', wild: ' went away to live in the wild', shame: ' packed in the night and went, for shame', afraid: ' moved away, out of fear', 'a trade': ' went to find a place where there was work for somebody with a trade', 'a master': ' ran away from the master, and was not seen again', nowelcome: ' packed up and went on, because nobody here would have it otherwise', 'the road': ' went on down the road, to see what is behind the next hill', 'their lord': ' went by night, and belongs to nobody now' }[e.what] ?? ' went away for good'], // prettier-ignore
  tookagain: e => ['S', ' took ', 'O', ` back in, to go on learning how ${TRADE[e.what] ?? 'it is done'}`],
  openedup: e => ['S', ` has begun for themselves, and knows how ${TRADE[e.what] ?? 'it is done'}`],
  homeword: e => ['S', { held: ' was glad to have ', 'was told the truth by': ' heard where they had been from ', 'got no answer from': ' could not get a straight answer from ', 'would not have back': ' would not have back ', 'was turned away by': ' did not find a door with ', 'found in their house': ' found others in the old house: ', 'has the place of': ' has lost their place to ' }[e.what] ?? ' has not forgotten ', 'O'], // prettier-ignore
  backagain: e => (e.to ? ['S', ' came back after all that time, and was let in by ', 'O'] : ['S', ' came back after all that time, and there was no door to knock at']), // prettier-ignore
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
  dropped: e => ['S', ` lost ${thing(e.what)} near the house of `, 'O'],
  found: e => ['S', ` found ${thing(e.what)}, and brought it back to `, 'O'],
  keptit: e => ['S', ` found ${thing(e.what)} that belonged to `, 'O', ', and said nothing'],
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

// ---- what goes on from it (slots.js, ripples.js, missing.js). Told the same way; who else was in it is left out, since only two can be named.
const a = w => `${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w}`,
  thing = w => good(w) ?? (w === 'coin' ? 'some coins' : w === 'dice' ? 'a pair of dice' : w ? a(w) : 'something'),
  the = w => (!w ? 'something' : /^the /.test(w) ? w : `the ${w}`),
  LET = { water: 'water', smoke: 'smoke', beasts: 'beasts', 'a fall': 'a fall', want: 'going without', delay: 'a long way round', noise: 'noise', 'less land': 'less ground to dig', 'a wrong reckoning': 'a wrong reckoning', 'short measure': 'short measure' }, // prettier-ignore
  THOUGHT = { 'it was old': 'it was only old', 'on purpose': 'somebody had done it on purpose', 'a child': 'a child had done it', 'they never see to it': 'nobody there ever sees to anything', 'a sign': 'it was a sign' }, // prettier-ignore
  BY = { age: 'it was old', 'a storm': 'a storm did it', frost: 'the frost did it', rain: 'the rain did it', 'a goat': 'a goat did it', 'a crow': 'a crow did it', haste: 'it had been mended in haste' }; // prettier-ignore
Object.assign(WORDS, {
  // things that lie about, and where they turn up
  outofpocket: e => ['O', ` had paid for ${thing(e.what)} that was somebody else’s, and had to give it back`],
  // and things that somebody keeps for whose they were (keepsakes.js)
  keptafter: e => [
    'S',
    ` keeps ${thing(e.what)} that was once in the hands of `,
    { who: e.more.of },
    ', and will not part with it',
  ],
  wouldnotsell: e => [
    'O',
    ` would have paid well for ${thing(e.what)}. `,
    'S',
    ' said that it had been left by ',
    { who: e.more.of },
    ', and that it was not for sale',
  ],
  soldkept: e => [
    'S',
    ` sold ${thing(e.what)} to `,
    'O',
    ', because there was no bread, and had meant never to',
  ],
  knewwhose: e => ['S', ` saw ${thing(e.what)} in the hands of `, 'O', e.more?.mine ? ', and it was once their own' : ', and had last seen it with ', ...(e.more?.mine ? [] : [{ who: e.more.of }])], // prettier-ignore
  saidwhence: e => ['S', ` was asked about ${thing(e.what)} by `, 'O', { sold: ', and said that it was bought', swapped: ', and said that it was swapped for something', given: ', and said that it was a present', left: ', and said that it had been left to them', found: ', and said that it was found', won: ', and said that it was won at dice', stolen: ', and looked at the floor' }[e.more?.how] ?? ', and did not know how it had come into the house'], // prettier-ignore
  handedon: e => [
    'S',
    ` gave ${thing(e.what)} back to `,
    'O',
    ', who had it long ago, and wanted nothing for it',
  ],
  knewagain: e => ['S', ` knew ${thing(e.what)} again, in the hands of `, 'O'],
  soldon: e => ['S', ` sold ${thing(e.what)} to `, 'O', e.more?.knew ? ', and knew where it came from' : ''],
  gavestolen: e => [
    'S',
    ` gave ${thing(e.what)} to `,
    'O',
    e.more?.knew ? ', and did not say where it came from' : '',
  ],
  putback: e => ['S', ` brought ${thing(e.what)} back to `, 'O', e.more?.quiet ? ', and nobody saw who' : ''],
  keptitin: () => ['S', ' knew of it and kept it in'],
  // games, and two who shouldn't
  played: e => [
    'O',
    ` won ${e.what === 'coin' ? `${e.n} ${e.n === 1 ? 'coin' : 'coins'}` : thing(e.what)} at dice in the house of `,
    'S',
  ],
  cheated: e => [
    'S',
    ' cheated ',
    'O',
    ` at dice, for ${e.what === 'coin' ? `${e.n} ${e.n === 1 ? 'coin' : 'coins'}` : thing(e.what)}`,
  ],
  // on paper, and in the hall
  forged: e => [
    'S',
    e.what === 'note' ? ' paid for more to stand in the book than was ever lent to ' : ' paid for a false deed to the house of ', // prettier-ignore
    'O',
  ],
  boughtvote: () => ['S', ' went round with coin the evening before the hall, against ', 'O'],
  affair: e => [
    'S',
    e.more?.again ? ' went on seeing' : ' was seeing',
    // `to` is who lives with the other one, and is wronged by it
    ...(e.who?.[0]
      ? [' ', { who: e.who[0] }, ', behind the back of ']
      : [' somebody else, behind the back of ']),
    'O',
  ],
  livedwith: () => ['S', ' stayed with ', 'O', ' after all'],
  leftthem: () => ['S', ' left ', 'O', ', and took the bed along'],
  // the crowd
  threw: e => [
    'S',
    ` threw ${e.what === 'mud' ? 'mud' : a(e.what)} at `,
    'O',
    // whom it was meant for and whom it hit are two things
    ...(!e.more?.hit ? [', and missed'] : e.more.hit !== e.to ? [', and hit ', { who: e.more.hit }, e.more.where ? ` on the ${e.more.where}` : ''] : [e.more.where ? `, and hit the ${e.more.where}` : '']), // prettier-ignore
  ],
  losteye: () => ['S', ' lost the sight of an eye, by something thrown by ', 'O'],
  calledso: e => ['O', ` has been called ${e.what} ever since`],
  laughedat: () => ['S', ' laughed at ', 'O', ' in front of everybody'],
  stoodby: () => ['S', ' went and stood beside ', 'O', ' while the others threw things'],
  confessed: e => [
    'S',
    ' stood up in front of everybody and said: it was me',
    e.to ? ', not ' : '',
    e.to ? 'O' : '',
  ],
  spokeup: () => ['S', ' stood up in front of everybody and said who it really was: ', 'O'],
  brokeseal: () => ['S', ' said aloud what had been told in confidence: that it was ', 'O'],
  confided: () => ['S', ' told ', 'O', ' something in confidence'],
  sentaway: e => ['S', ' sent ', 'O', e.what === 'to the brothers' ? ' away to the brothers' : e.what === 'to their own' ? ' away to relatives' : ` away to learn ${TRADE[e.what] ?? 'a trade'}`, e.more?.innocent ? ', for something another had done' : ''], // prettier-ignore
  camehome: e => ['S', ' came home to ', 'O', e.what === 'priest' ? ' as a priest' : ''],
  // something gives way
  gaveway: e => [
    `${the(e.what)} gave way`,
    e.to ? ' at ' : '',
    e.to ? 'O' : '',
    `; ${BY[e.more?.cause] ?? 'nobody did it'}`,
  ],
  damaged: e => [
    'S',
    ` broke ${the(e.what)}`,
    e.to ? ' of ' : '',
    e.to ? 'O' : '',
    e.more?.cause === 'haste' ? ', which had been mended in haste' : ', and did not mean to',
  ],
  wentmissing: e => ['O', ` missed ${thing(e.what)}, and nobody knew where it had gone`],
  reached: e => ['O', e.more?.spoilt ? ` lost some ${e.more.spoilt} to` : e.more?.hurt ? ' had somebody hurt by' : e.more?.late ? ' was kept late by' : e.more?.short ? ' paid for' : ' had to put up with', ` ${LET[e.more?.lets] ?? 'what came'} from ${the(e.what)}`], // prettier-ignore
  cametoolate: e => ['S', ` came too late for ${e.more?.for ?? 'a meeting'} with `, 'O'],
  thoughtit: e => ['S', ` was sure ${THOUGHT[e.what] ?? 'of the reason'}`, e.to ? ': ' : '', e.to ? 'O' : ''],
  spokeofit: e => ['S', ' went to ', 'O', ` about ${the(e.what)}`],
  keptquiet: e => ['S', ` said nothing about ${the(e.what)}`],
  turnedaside: e => ['S', ` turned the ${LET[e.what] ?? 'trouble'} aside, on to `, 'O'],
  mendedit: e => [
    'S',
    ` mended ${the(e.what)}`,
    e.to ? ' for ' : '',
    e.to ? 'O' : '',
    e.more?.good === false ? ', in haste' : '',
  ],
  madeuse: e => ['S', ` made use of it: ${e.more?.with ?? 'something'}`],
  madedo: e => ['S', ` made do with ${e.more?.with ?? 'something else'} instead of ${the(e.what)}`],
  setrule: e => ['S', ` said how it is to be with ${the(e.what)} from now on`],
  leftsomething: e => ['S', ` left something at ${the(e.what)}, so that it would not happen again`],
  turnedup: e => [
    'S',
    ` found ${thing(e.what)} of `,
    'O',
    e.more?.kept ? ', and kept it' : ', where nobody had looked',
  ],
  wasnobody: e => ['S', ` learned that nobody had taken the ${e.what}, and had thought it of `, 'O'],
  becameusual: e => [`${e.more?.with ?? 'a stopgap'} at ${the(e.what)} became the way it is done`],
  nobodyknows: e => [
    `nobody knows any more why there ${/^ducks/.test(e.more?.with) ? 'are' : 'is'} ${e.more?.with ?? 'that'} at ${the(e.what)}; people say: ${e.more?.says ?? 'it has always been so'}`,
  ],
  // somebody young is not at home
  shutup: () => ['S', ' shut ', 'O', ' in'],
  ranoff: () => ['S', ' ran off from home'],
  sneaked: e => ['S', ` went off to ${e.what ?? 'the woods'} without a word`],
  gone: () => ['O', ' was not at home, and nobody knew where'],
  gaveaway: () => ['S', ' told ', 'O', ' where to look'],
  suspected: () => ['S', ' was sure that it had to do with ', 'O'],
  lookedfor: () => ['S', ' went looking for ', 'O', ' with the neighbours'],
  sentmen: e => ['S', ` sent armed men through ${e.n} houses`],
  searched: () => ['S', ' had ', 'O', ' turned upside down by armed men'],
  foundher: e => ['S', ' found ', 'O', e.more?.guilty ? ', shut in' : ', hiding with friends'],
  grumbled: () => ['S', ' spoke out loud against ', 'O', ', and said it had gone too far'],
  scar: () => ['S', ' came back with a scar, and tells it differently every time'],
  escaped: () => ['S', ' told everybody of an escape'],
  wasback: e => ['S', e.more?.found ? ' was brought home to ' : ' came home to ', 'O'], // not 'cameback', which is somebody home from the wood (faith.js)
  saidsorry: () => ['S', ' said to ', 'O', ' that it had been wrong to think so of them'],
  neversaid: () => ['S', ' found out that it had never been ', 'O', ', and did not say sorry'],
  ownedup: () => ['S', ' told ', 'O', ' where they had really been'],
  saidnothing: () => ['S', ' never told ', 'O', ' where they had been'],
});
// ---- what families keep, who courts whom, and what is planned (houses.js, suitors.js, plots.js)
const AIM = { seat: 'to have the place of ', blame: 'to put the blame on ' };
Object.assign(WORDS, {
  handeddown: e => [
    'S',
    ' told ',
    'O',
    e.more?.no
      ? ' of an old wrong, and was not believed'
      : ' of something that is not forgotten in the family',
  ],
  buried: e => ['S', ' and ', 'O', ` let the old quarrel between the ${e.more?.side ?? 'two'} and the ${e.more?.against ?? 'others'} rest`], // prettier-ignore
  expected: () => ['S', ' asked ', 'O', ' for a share of what was left to the family'],
  sharedout: e => ['S', ` gave ${e.n ? `${e.n} coins` : 'a share'} of what was left to the family to `, 'O'],
  keptall: () => ['S', ' kept everything that was left to the family, and gave nothing of it to ', 'O'],
  clearedname: () => [
    'S',
    ' stood up and said that ',
    'O',
    ' had been found guilty of what somebody else did',
  ],
  rivals: () => ['S', ' and ', 'O', ' are after the same person, and both know it'],
  refusedhand: () => ['S', ' told ', 'O', ' to stop coming by'],
  forbadematch: e => ['S', ' forbade ', 'O', { 'the family': ' to marry into that family', 'the purse': ' to marry into a house with nothing in it' }[e.more?.for] ?? ' to marry somebody'], // prettier-ignore
  nolonger: () => ['S', ' had waited long enough for ', 'O', ', and does not wait any more'],
  relented: () => ['S', ' gave way, and let ', 'O', ' marry after all'],
  eloped: () => ['S', ' and ', 'O', ' went off in the night and married, and asked nobody'],
  passedover: () => ['S', ' married somebody else, and ', 'O', ' had hoped for it'],
  plotted: e => ['S', ` began to ask round, ${AIM[e.what] ?? 'against '}`, 'O'],
  joinedin: e => ['S', ' said yes to ', 'O', e.what === 'coin' ? ', for coin' : e.what === 'the debt' ? ', to be rid of a debt' : e.what === 'a word' ? ', for the promise of a post' : ''], // prettier-ignore
  warnedof: () => ['S', ' told ', 'O', ' what was being planned behind closed doors'],
  cametonothing: () => ['S', ' had meant to do something about ', 'O', ', and it came to nothing'],
  gotshare: () => ['S', ' gave ', 'O', ' what had been promised'],
  brokefaith: () => ['S', ' did not give ', 'O', ' what had been promised for standing by'],
  framed: () => ['S', ' and some others agreed to say that it was ', 'O', ', and it was not'],
  heldover: e => ['S', (e.more?.times ?? 1) > 1 ? ' came to ' : ' let ', 'O', (e.more?.times ?? 1) > 1 ? ' once more, and wanted something for keeping quiet' : ' see what could be told, and wanted something for keeping quiet'], // prettier-ignore
  gavein: () => ['S', ' gave ', 'O', ' what was wanted, so that nothing would be said'],
  stoodup: () => ['S', ' told ', 'O', ' to say it aloud, then, and gave nothing'],
  cameclean: () => ['S', ' went to ', 'O', ' and told what nobody had known'],
  deathbed: () => ['S', ' was dying, and told ', 'O', ' something that had been kept for years'],
});
// Those from far lands, and what is taken up from them (afar.js).
Object.assign(WORDS, {
  camefar: e => ['S', ` came here alone, from ${e.more?.said ?? 'very far away'}`],
  askedabout: e => ['S', ' asked ', 'O', ` about it: people from there ${WAYS[e.what]?.seen ?? 'do things differently'}`],
  mocked: () => ['S', ' made fun of ', 'O', ', and of how things are done where somebody like that comes from'],
  tookup: e => ['S', ` began to do as `, 'O', ` does: they ${WAYS[e.what]?.seen ?? 'do things differently'}`],
  oneofus: () => ['people stopped calling ', 'S', ' the stranger'],
  openedschool: e => ['S', ` began to teach ${WAYS[e.what]?.art ?? 'something'} at sunrise, and ${e.who.length} came`],
  tookschool: e => ['S', ` went on teaching ${WAYS[e.what]?.art ?? 'it'}, as `, 'O', ' had'],
  schoolended: e => [`nobody came any more to learn ${WAYS[e.what]?.art ?? 'it'}`],
  oursnow: e => [`so many here ${WAYS[e.what]?.seen ?? 'do it'} by now that nobody calls it strange`],
}); // prettier-ignore
// Mice, cats, and whoever begs for an animal (pests.js).
const PET = { cat: 'a cat', dog: 'a dog' };
Object.assign(WORDS, {
  mice: e => ['O', ` had ${e.what} in what was put by`],
  rid: e => ['O', ` had no more ${e.what}, since the cat came`],
  gotcat: () => ['S', ' had a kitten from ', 'O'],
  tookcat: () => ['S', ' took in a cat that belonged to nobody'],
  catgone: () => ['O', ' lost the cat, which went out one evening and did not come back'],
  settraps: e => ['S', ` set traps for the ${e.what}`],
  begged: e => ['S', ' begged ', 'O', ` for ${PET[e.what]}${e.more?.for ? `, because of the ${e.more.for}` : ''}`],
  letthem: e => ['S', ' let ', 'O', ` have ${PET[e.what]}`],
  saidno: e => ['S', ' would not let ', 'O', ` have ${PET[e.what]}`],
  broughthome: e => ['S', ` came home with ${PET[e.what]} all the same, and `, 'O', ' had said no'],
}); // prettier-ignore
// Whose the land is, and who belongs to them (lords.js).
Object.assign(WORDS, {
  landlost: e => [`the land here belongs to the house of ${e.more.house}${e.more.other ? ' now, and no longer to the other one' : ', in the city. Everybody may stay, and pays for it'}`],
  madesteward: e => ['O', ` was asked to fetch what is owed to the house of ${e.more.house}${e.more.old ? ', after the last one' : ''}, and did not say no`],
  letoffdues: () => ['S', ' let ', 'O', ' off what was due to the lord, and wrote something else down'],
  gavehands: e => ['O', ` could not pay, and that whole household belongs to the house of ${e.more.house} now`],
  workedoff: e => ['S', ` owed the house of ${e.more.house} nothing any more, and had it said twice`],
  boughtfree: e => ['S', e.n ? ' paid for ' : ' saw to it that nobody holds ', 'O', `, who had belonged to the house of ${e.more.house}`],
  landfree: e => [`the land here belongs to nobody in the city any more${e.n ? `, nor do ${e.n > 1 ? `the ${e.n} houses` : 'the one house'} that did` : ''}`],
}); // prettier-ignore
