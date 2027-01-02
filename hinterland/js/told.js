// What is written in the book of what happened (base/ledger.js), said in words. name(id): what a place, a side or a gang is called.
import { said } from 'base/legends.js';
import { RANKS } from 'base/trade.js';
import { LOSS } from 'base/honours.js';
import { CONQUERED } from './conquered.js';
import { OVER, TALES } from './wordof.js';
import { GOODS, some } from 'base/everyday.js';
import { CALLS, WAYS } from 'base/faraway.js';
import { ARMS } from 'base/arms.js';
import { words as holds } from 'base/ownroom.js';
import { CREATURES as SMALL, name as creature } from 'base/cabinet.js';
import { says, except, rule, WENT, SERVES, BADGES } from 'base/folkways.js';
import { toldOf } from 'base/encounters.js';
import { CREATURES, THINGS } from 'base/happens.js';
import { GIFTS as KEPT } from 'base/kept.js';
import { whole } from 'base/oddly.js';
import { land } from 'base/faraway.js';
import { MINDS } from 'base/learning.js';
const who = (id, name) => (id === 'you' ? 'you' : id ? name(id) : 'nobody knows who'),
  HEIR = {
    ruler: {
      good: 'They say this one is fair.',
      bad: 'Nobody says anything about this one out loud.',
      middling: 'Nobody expects much either way.',
    },
    commander: {
      good: 'The guards stand straighter already.',
      bad: 'The guards are not impressed.',
      middling: 'The guards are waiting to see.',
    },
  },
  BEAST = { wolf: 'the wolves', stag: 'the stags', bear: 'a bear', raven: 'the ravens' },
  SEAT = { ruler: 'ruler', commander: 'commander' },
  // what the dead was to them, from what they are to the dead (is)
  KIN = is => (is === 'son' || is === 'daughter' ? 'parent' : is === 'father' || is === 'mother' ? 'child' : is === 'cousin' ? 'cousin' : 'kin'); // prettier-ignore
// Where those came from who moved in where nobody lived (base/again.js).
const whence = (e, name) =>
  e.what === 'wild'
    ? `who had lived in the wood${e.of ? ` and call themselves ${e.of}` : ''}`
    : /^far /.test(e.by)
      ? `from ${land(e.by).said}`
      : e.by === e.to
        ? 'who were born there'
        : `from ${name(e.by)}${{ hunger: ', where there was nothing to eat,', room: ', where there was no room for them,', 'no place': ', who never got further than its gates,' }[e.what] ?? ''}`; // prettier-ignore
const POT = { barley: 'porridge', game: 'whatever the hunters bring' };
const PLEA = { bread: 'bread for the poor', taxes: 'the taxes', peace: 'the war', another: 'the seat' };
// What a cause would only say again: a step of the same errand, or the same matter told from the other side (a cart robbed, and its driver killed).
const SEEN = e => (e.seen ? `The cloth on their arms was that of ${e.seen}.` : 'Nobody had seen anybody.');
const SAME = { 'set out': () => true, robbed: e => e.kind === 'trader killed', letter: e => e.kind === 'promised', 'carried in': e => e.kind === 'died of wounds', fight: e => e.kind === 'fell avenging' }; // prettier-ignore
// What is said of how things stand, not of something that happened, does not go after "That was after": what it came of is said instead.
const STANDS = new Set(['rivals', 'took the cart', 'figure', 'terms', 'called', 'child kept', 'friends', 'regent', 'everybody knows', 'behind the seat', 'looked at', 'word of', 'feeds the poor', 'saying', 'saying at court']); // prettier-ignore
const again = (e, c) =>
  STANDS.has(c.kind) ||
  SAME[c.kind]?.(e) ||
  (!!c.name && [e.name, e.of, e.who].includes(c.name)) ||
  (c.kind === e.kind && ['what', 'who', 'of', 'by', 'to'].every(k => c[k] === e[k])); // the same again, as it was the last time
// Why, in one more sentence, as somebody would add it: the first thing the deed names in `why`, while the ledger (book) still has it, past what
// would only say the same again. Nothing where there is nothing worth saying, or where it was the traveller's doing: that is not told to them.
//   because(e, name, book) => 'That was after a cart from Ebbford was robbed.' or null
export function because(e, name, book) {
  const c = cause(e, book);
  if (!c) return null;
  let s = null;
  try {
    s = told(c, name, null);
  } catch {} // a kind it cannot put into words is not said
  if (!s || /undefined|null|NaN/.test(s) || s === `${c.kind[0].toUpperCase()}${c.kind.slice(1)}.`)
    return null;
  // a name stays as it is; anything else is the middle of a sentence now
  const names = [c.name, c.who, c.of, ...['by', 'to', 'node', 'from'].map(k => c[k] && name(c[k]))].filter(n => typeof n === 'string'); // prettier-ignore
  return `That was after ${names.some(n => s.startsWith(n)) ? s : s[0].toLowerCase() + s.slice(1)}`;
}
// The deed because() would tell, or null; whoever tells several things at once can see whether it is one of them.
export function cause(e, book) {
  let c = e;
  for (let i = 0; i < 3 && c; i++) {
    const id = [].concat(c.why ?? [])[0];
    c = id == null ? null : book?.get(id);
    if (c && !again(e, c)) break;
  }
  return !c || c === e || again(e, c) || c.by === 'you' || c.to === 'you' ? null : c;
}
// What was taken from somebody, or promised (base/owns.js).
const a = s => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s;
const goods = ({ what, n = 1 }) =>
  what === 'coin' ? (n < 2 ? 'a coin' : `${n} coins`) : what === 'grain' ? `${n} measure${n === 1 ? '' : 's'} of grain` : GOODS[what] ? some(what, n) : a(what); // prettier-ignore
// What one calls the place where that is done.
// What somebody is known for in a tavern (base/cadgers.js).
export const ACT = {
  cups: 'three cups and a pea',
  hat: 'drinking a beer that is under a hat without touching the hat',
  egg: 'an egg that stands on its end',
  three: 'three cups that will not all stand the right way up for anybody else',
  ear: 'a coin that is found behind people’s ears',
  knot: 'a knot that is there and then is not',
  straw: 'lifting a jug with a straw',
  song: 'a song with a great many verses',
  joke: 'the one about the miller',
  goose: 'the goose, which one has to have heard',
};
const SHOP = c => ({ stall: 'stall', innkeeper: 'inn', smith: 'smithy', ostler: 'stable', weaver: 'weaving shop', mason: 'yard of stones', butcher: "butcher's shop", cook: 'cookshop', mercer: "mercer's shop", baker: 'bakehouse', miller: 'mill', builder: "builder's yard", woodcutter: "woodcutter's yard", fisher: 'boat and nets', reckoner: 'desk' })[c] ?? `${c}'s shop`; // prettier-ignore
// The place somebody had, or has found (base/homeagain.js).
const work = ({ what }) => ({ oar: ' at the oar', quay: ' on the quay', leader: ' at the head of it', guard: ' at the gate', merchant: ' behind the cart', 'the fields': ' in the fields' })[what] ?? (what ? ` with the ${what}` : ''); // prettier-ignore
const SORT = { food: 'grain', wood: 'timber', iron: 'iron', wares: 'cloth and pots' };
export function told(e, name, when) {
  const by = who(e.by, name),
    to = who(e.to, name),
    at = when ? when + ': ' : '',
    // of somebody alone nothing is said as of many (base/hermits.js)
    ONE = { were: 'was', have: 'has', are: 'is', say: 'says' },
    one = s => (e.one && e.by && s.startsWith(by + ' ') ? by + s.slice(by.length).replace(/^ (were|have|are|say)\b/, (_, v) => ' ' + ONE[v]) : s), // prettier-ignore
    up = s => ((s = one(s)), at + s[0].toUpperCase() + s.slice(1));
  const taken = CONQUERED[e.kind];
  if (taken) return up(taken(e, { by, to, side: e.side && name(e.side) }).replace(/[.?!] [a-z]/g, s => s.toUpperCase())); // prettier-ignore
  switch (e.kind) {
    // ---- sworn brothers (base/sworn.js)
    case 'took a vow':
      return up(`${e.name} of ${name(e.by)}${e.n > 1 ? ` and ${e.n === 2 ? 'one other' : `${e.n - 1} others`}` : ''} gave away what they had and swore to keep the road. They call themselves ${e.what}.`); // prettier-ignore
    case 'joined the order':
      return up(`${e.name} of ${name(e.by)} went to ${e.what}, and has not been home since.`);
    case 'was given the cloak':
      return up(`${e.name} was given the white cloak of ${e.what}.`);
    case 'leads the order now':
      return up(`${e.head} is at the head of ${e.name}.`);
    case 'opened a house':
      return up(`${e.name} have a house at ${name(e.node)} now.`);
    case 'carried the coin':
      return up(
        `${e.name} took a chest from ${name(e.node)} to ${name(e.to)}, with ${e.k} of them round it.`,
      );
    case 'sold without a cart':
      return up(`${name(e.node)} was short of ${SORT[e.goods?.[0]] ?? 'goods'}, and ${name(e.from)} had it. ${e.name} handed it out from their own store, and nothing went by road.`); // prettier-ignore
    case 'left coin with them':
      return up(`${e.of === 'you' ? 'you' : name(e.of)} left ${e.n} ${e.what === 'coin' ? 'coin' : `of ${e.what}`} with ${e.name} at ${name(e.node)}, and took a letter for it.`); // prettier-ignore
    case 'paid on a letter':
      return up(
        e.lost
          ? `the cart never came home to ${name(e.of)}. The coin did: it had stayed with ${e.name}, and they paid all ${e.n} of it.`
          : `${e.name} at ${name(e.node)} read a letter from ${name(e.from)} and paid ${e.n}${e.what && e.what !== 'coin' ? ` of ${e.what}` : ' coin'} for it.`,
      );
    case 'lent to the crown':
      return up(`${e.name} lent ${e.n} coin to ${e.who ?? to}.`);
    case 'the crown paid them back':
      return up(`${e.who ?? to} paid ${e.name} what was owed to them.`);
    case 'the order was seized':
      return up(`at first light there were soldiers at the door of ${e.what} in ${name(e.node)}. ${e.name ?? by} had owed them money, and has their chest now.`); // prettier-ignore
    case 'the order is no more':
      return up(`there is nobody left of ${e.name}.`);
    case 'a letter is worth nothing':
      return up(`you have a letter from ${e.name} for ${e.n}, and there is nobody any more to read it.`);
    case 'began to build':
      return up(`${e.name} are building a place of their own, with a wall round it, half an hour from ${name(e.node)}. It is under nobody’s crown.`); // prettier-ignore
    case 'went to them for bread':
      return up(`${e.name} of ${name(e.node)} ${e.how === 'burnt' ? 'had no roof any more' : e.how === 'hungry' ? 'had nothing left to eat' : 'had nothing'}, and went to ${e.what}. There is bread there, and nobody who goes may leave.`); // prettier-ignore
    case 'ran from the order':
      return up(
        `${e.name} ran away from ${e.what} in the night${e.helped === 'you' ? '. You had shown them the way' : ''}.`,
      );
    case 'was fetched back':
      return up(e.w > 1 ? `${e.what} came to ${name(e.node)} and led ${e.name} away by a rope, because ${e.name} belonged to them.` : `${e.name} did not get far. ${e.what} had them back by the evening${e.hard ? ', and everybody had to come and look on' : ''}.`); // prettier-ignore
    case 'a year and a day':
      return up(`${e.name} has been at ${name(e.node)} for a year and a day, and belongs to nobody now. ${e.of} cannot ask for them any more.`); // prettier-ignore
    case 'was bought free':
      return up(`${who(e.by, name)} paid ${e.n} coin to ${e.of}, and ${e.name} ${e.how === 'along' ? 'walked out of the gate with them' : 'went home'}.`); // prettier-ignore
    case 'is looking for somebody':
      return up(`${e.name} are looking for ${{ strong: 'somebody young with a strong back', land: 'somebody who has worked the land', craft: 'somebody who can make things' }[e.what]}. They pay ${e.n} coin to whoever brings them one.`); // prettier-ignore
    case 'went along with them':
      return up(`${e.name} of ${name(e.node)} got up one day and walked off with ${who(e.by, name)}.`);
    case 'found them a place':
      return up(`${who(e.by, name)} found ${e.name} somewhere to sleep in ${name(e.node)}, and work.`);
    case 'left them standing there':
      return up(`${who(e.by, name)} brought ${e.name} to ${name(e.node)}, and went on without them.`);
    case 'sold them at a door':
      return up(`${who(e.by, name)} took coin for ${e.name} at the red lantern in ${name(e.node)}. ${e.name} walked out again the same evening. Everybody in that street knows who it was.`); // prettier-ignore
    case 'died on the way with them':
      return up(`${e.name} walked with ${who(e.by, name)}, and did not get where they were going.`);
    case 'was sold to them':
      return up(e.how === 'knew' ? `${who(e.by, name)} brought ${e.name} to ${e.what} for ${e.n} coin. ${e.name} had wanted it so.` : `${who(e.by, name)} sold ${e.name} to ${e.what} for ${e.n} coin. Nobody had told ${e.name}.`); // prettier-ignore
    case 'died bound':
      return up(`${e.name}, who belonged to ${e.what}, died${e.how === 'hunger' ? ' of hunger' : e.how === 'the rising' ? ' in the rising' : e.by === 'you' ? ' by your hand' : ''}.`); // prettier-ignore
    case 'rose against the order':
      return up(`the ${e.n} who worked for ${e.name} rose against them. ${e.dead} of them are dead and ${e.fell || 'none'} of the brothers, and ${e.won ? 'the place is empty now. They all went home.' : 'in the morning they were in the fields again.'}`); // prettier-ignore
    case 'took to the road they had kept':
      return up(`${e.name} and ${e.n - 1} others who had been ${e.of ? `with ${e.of}` : 'sworn to keep the road'} live off it now.`); // prettier-ignore
    case 'robbed':
      return up(
        e.by === 'you'
          ? `you robbed a cart belonging to ${to}.`
          : `a cart ${e.node ? `from ${name(e.node)} ` : ''}was robbed${e.dead > 0 ? `, and ${e.dead} died` : ''}.`,
      );
    case 'tavern fight':
      return up(`${e.who} and ${e.of} fought in the tavern in ${name(e.node)}, ${{ debt: `over ${e.n} coin`, cheat: 'over the dice', grudge: 'as they do', plate: 'over who had the last of what was in the pot', beer: 'over nothing', sponger: 'over who had paid for whose beer', trick: 'over a bet that could not be won' }[e.what]}.`); // prettier-ignore
    case 'rivals':
      return up(`${e.who} and ${e.of} cannot be in the tavern in ${name(e.node)} at the same time any more${e.n > 1 ? `. They have fought ${e.n} times` : ''}.`); // prettier-ignore
    case 'made up':
      return up(`${e.who} and ${e.of} shook hands in the tavern in ${name(e.node)}, and whoever owed paid what they had.`); // prettier-ignore
    // the fighting pit (base/pit.js)
    case 'pit fight':
      return up(`${e.who} beat ${e.of} in the pit in ${name(e.node)}, ${{ 'given up': 'who would not go on', stopped: 'and it was stopped', cheated: 'who had something in one hand', 'did not come': 'who never came' }[e.what] ?? `in round ${e.n}`}${e.bout === 'two' ? ', two against two' : e.bout === 'odd' ? ', one of them with two against them' : e.bout === 'clubs' ? ', with sticks' : e.stood ? '. It was not to have been those two' : ''}.`); // prettier-ignore
    case 'pit champion':
      if (e.from) return up(`${e.who} beat ${e.of} on the great night in ${name(e.node)}. One of the two had come over from ${name(e.from)} for it.`); // prettier-ignore
      return up(e.what === 'kept' ? `${e.who} beat ${e.of} on the great night in ${name(e.node)}, and is still the best there is.` : `${e.who} beat ${e.of} on the great night in ${name(e.node)}, and nobody there is better now.`); // prettier-ignore
    case 'pit recruit':
      return up({ glory: `${e.who} boxes in the pit in ${name(e.node)} now, and says it is not for the coin.`, coin: `${e.who} boxes in the pit in ${name(e.node)} now, for ${e.n || 'a little'} coin.`, debt: `${e.who} owes the pit in ${name(e.node)}, and pays with their fists.`, pushed: `${e.who} was put into the ring in ${name(e.node)}. Nobody asked them.`, grudge: `${e.who} is to box in the pit in ${name(e.node)}, to settle something with somebody.` }[e.what]); // prettier-ignore
    case 'pit fighter hurt':
      return up(e.by === 'you' ? `you saw to it that ${e.who} will not box for a while.` : `somebody waited for ${e.who} in a lane in ${name(e.node)}, before the evening.`); // prettier-ignore
    // the house that keeps fighters (base/school.js)
    case 'school opened':
      return up(`${e.who} has bought ${e.n} fighters and keeps them behind one gate near ${name(e.node)}. ${e.of} was one of them, and has the whip now.`); // prettier-ignore
    case 'school whip':
      return up(`${e.who} commands the yard of ${e.by} near ${name(e.node)} now. It is not freedom, only the better bed.`); // prettier-ignore
    case 'school bought':
      return up({ debt: `${e.by} paid what ${e.who} owed the pit in ${name(e.node)}, ${e.n} coin, and ${e.who} belongs to the yard now.`, sold: `${e.who} of ${name(e.node)} was sold to the yard of ${e.by} for ${e.n} coin.`, bread: `${e.who} of ${name(e.node)} belongs to the yard of ${e.by} now, for bread every day and a roof.`, glory: `${e.who} of ${name(e.node)} walked up to the gate of ${e.by} and asked for a sword.` }[e.what]); // prettier-ignore
    case 'school passed':
      return up(`${e.who} has the yard near ${name(e.node)} now, and everybody in it, after ${e.of}.`);
    case 'school freed':
      return up({ won: `${e.who} had fought off every coin of it, and walked out of the yard near ${name(e.node)} by the front gate.`, bought: `${e.by === 'you' ? 'you' : e.by} paid for ${e.who}, who walked out of the yard near ${name(e.node)}.` }[e.what] ?? `${e.who} was let go from the yard near ${name(e.node)}.`); // prettier-ignore
    case 'school fight':
      return up({ two: `${e.who} and another beat ${e.of} and theirs in the yard near ${name(e.node)}, two against two.`, mass: `half of the yard near ${name(e.node)} fought the other half, and ${e.who} was among those left standing.`, row: `${e.who} and ${e.of} settled it in the yard near ${name(e.node)}, and it was ${e.who} who stood.` }[e.what] ?? `${e.who} beat ${e.of} in the yard near ${name(e.node)}.`); // prettier-ignore
    case 'school show':
      return up(`${e.who} opened the gate of the yard near ${name(e.node)}, and about ${e.n} came to see it. ${e.what === 'dead' ? 'Not everybody who fought got up again' : 'Everybody who fought got up again'}.`); // prettier-ignore
    case 'school death':
      return up(e.of ? `${e.who} was killed by ${e.of} in the yard near ${name(e.node)}, before everybody.` : `${e.who} was killed at the gate of the yard near ${name(e.node)}.`); // prettier-ignore
    case 'school lesson':
      return up(e.of
        ? `${e.who} went too far with ${e.of} at practice in the yard near ${name(e.node)}. ${{ whip: `${e.by} used the whip`, parts: `${e.by} stepped between them`, again: `${e.by} made them practise together until dark`, row: `they will settle it when the gate is open`, lets: `${e.by} looked the other way` }[e.what]}.` // prettier-ignore
        : `${e.who} was slow at practice in the yard near ${name(e.node)}, and ${e.by} used the whip.`); // prettier-ignore
    case 'school guests':
      return up(`${e.who} showed the fighters near ${name(e.node)} to ${e.of} from the balcony${e.n ? `, who left ${e.n} coin` : ''}.`); // prettier-ignore
    case 'school rising':
      return up(e.out ? `${e.n} fighters rose against ${e.of} near ${name(e.node)}, with ${e.who} before them. ${{ opened: 'Whoever had the whip opened the gate', unbarred: 'Somebody had left a door unbarred' }[e.what] ?? 'They broke the gate'}, and ${e.out > 1 ? `${e.out} were` : 'one was'} through it.` : `${e.n} fighters rose against ${e.of} near ${name(e.node)}, with ${e.who} before them. The gate held.`); // prettier-ignore
    case 'school shut':
      return up(`the yard of ${e.who} near ${name(e.node)} keeps no fighters any more${{ coin: '. There was nothing left to feed them with', few: '. Hardly anybody was left', rising: ', after that night', nobody: '. There is nobody left of that family' }[e.what] ?? ''}.`); // prettier-ignore
    case 'pit debt':
      return up(`${e.who} owed the pit in ${name(e.node)} ${e.n} coin, and has a broken nose instead.`);
    case 'pit beasts':
      return up(`${e.who} had ${e.what === 'dogs' ? 'a dog' : 'a cock'} in the pit in ${name(e.node)}, ${e.name}, and it ${{ dead: 'killed', yielded: 'had the better of', ran: 'made a fool of' }[e.how]} ${e.other}. ${e.of} ${e.how === 'dead' ? 'carried what was left of it home under one arm' : e.n > 2 ? `was ${e.n} coin poorer` : 'said it had been ill'}.`); // prettier-ignore
    case 'pit order':
      return up(e.what === 'done' ? `${e.who} was killed in the pit in ${name(e.node)} by the one friend there was, because ${e.of} wanted to see it.` : `${e.of} wanted to see two friends kill each other in the pit in ${name(e.node)}. They would not, and the guard did it. One of them was ${e.who}.`); // prettier-ignore
    case 'pit sold':
      return up(`it is said in ${name(e.node)} that ${e.who} lay down for money.`);
    case 'pit night':
      return up(`${e.by ? e.by : 'somebody'} stood over the straw of ${e.who} at night, in the pit in ${name(e.node)}.`); // prettier-ignore
    case 'pit five':
      return up(e.n > 4 ? `${e.who} took on five in the pit in ${name(e.node)}, one after the other, and was the one who stood there at the end.` : `${e.who} took on five in the pit in ${name(e.node)}, and ${e.n ? `got as far as number ${e.n + 1}` : 'did not get past the first'}.`); // prettier-ignore
    case 'pit cheat':
      return up(`${e.who} had ${e.what === 'club' ? 'a club in the belt' : 'brass in the rag round one hand'} in the pit in ${name(e.node)}, and somebody saw it.`); // prettier-ignore
    case 'pit knife':
      return up(`somebody threw a knife at ${e.who} in the pit in ${name(e.node)}. ${e.what === 'won' ? 'It did not help' : 'It helped'}.`); // prettier-ignore
    case 'pit death':
      return up(
        `${e.who} went into the ring in ${name(e.node)}${e.of ? ` against ${e.of}` : ''} and did not get up.`,
      );
    case 'inn opened':
      return up(`${e.who} opened a house by the road, where nobody else lives, and calls it ${e.what}.`);
    case 'inn shut':
      return up(`${e.what} has closed its shutters. Hardly anybody came by there any more.`);
    case 'killed at an inn':
      return up(`${by} killed ${e.who} at ${e.what}.`);
    case 'inn passed on':
      return up(`${e.of} is dead, and ${e.who} has ${e.what} now.`);
    case 'salvaged':
      return up(
        e.by === 'you'
          ? 'you broke up a cart that was left by the road.'
          : e.what === 'boards'
            ? `${by} fetched the wheels and the good boards of a broken cart, and left the rest to the grass.`
            : `${by} fetched home what was left of a broken cart.`,
      );
    case 'taken up':
      return up(
        {
          kept: `${by} took in what was lying there. It is kept for ${to}, for a while.`,
          stolen: `${by} took what ${to} had left lying, and did not ask.`,
          back: `${to} fetched back what had been left lying.`,
        }[e.what] ?? `${by} found something worth having, and nobody came back for it.`,
      );
    // horses, and who was on them (base/horses.js)
    case 'thrown':
      return up(e.what === 'dead' ? `${e.name} of ${name(e.node)} came off a horse called ${e.by}, and did not get up.` : `${e.name} of ${name(e.node)} came off a horse called ${e.by}, and walked the rest of the way.`); // prettier-ignore
    case 'empty saddle':
      return up(e.to === 'you' ? `${e.name} came home without you.` : `${e.of ?? 'somebody'}’s horse came home to ${name(e.node)} with nobody on it.`); // prettier-ignore
    case 'rider found':
      return up(`${e.name} of ${name(e.node)} was found, ${e.what === 'killed' ? 'and somebody had done it' : e.what === 'cleared' ? 'and whoever was held for it had never been there' : 'beside a stone, where the horse had gone on alone'}.`); // prettier-ignore
    case 'horse caught':
      return up(e.by === 'you' ? `you caught a horse${e.what === 'saddled' ? `${e.of ? ` that had been ${e.of}’s` : ''}, saddled, with nobody on it` : ' out of a wild herd'}.` : `${by} caught a horse.`); // prettier-ignore
    case 'horse stolen':
      return up(`${by} took a horse${e.of ? ` that had been ${e.of}’s` : ' that was somebody else’s'}.`);
    case 'horse found':
      return up(`somebody in ${name(e.node)} has a horse that nobody was on${e.of ? `. It had been ${e.of}’s` : ''}.`); // prettier-ignore
    case 'horse sold':
      return up(
        `a horse was sold in ${to}, for ${e.n} coin, and not much was said about where it came from.`,
      );
    case 'horse brought back':
      return up(`${by} brought ${e.of ? `${e.of}’s horse` : 'a lost horse'} back to ${to}.`);
    case 'accused over a horse':
      return up(`they asked ${e.by ?? 'somebody'} in ${name(e.node)} how one comes by ${e.of}’s horse. ${e.what === 'held' ? 'They did not like the answer.' : 'There was somebody who could say.'}`); // prettier-ignore
    case 'broke loose':
      return up(`a horse that had been tied and left tore itself loose.`);
    case 'joined the herd':
      return up(`a horse ${e.what === 'saddled' ? 'with a saddle on it ' : ''}has gone to the wild ones.`);
    case 'horse died':
      return up(`${e.name ?? 'a horse'} died${{ tied: ', still tied to its tree', thirst: ' of thirst', hunger: ' of hunger', age: ', old' }[e.what] ?? ''}.`); // prettier-ignore
    case 'horse killed':
      return up(`${by} killed a horse.`);
    case 'saddle fell':
      return up('a saddle came off a horse that runs with the wild ones.');
    case 'over the fence':
      return up(`${e.name} went over the rails, because nobody had come.`);
    case 'horse penned':
      return up(`you shut ${e.name} in.`);
    case 'horse broken in':
      return up(`you stayed on ${e.name}’s back until it had had enough.`);
    case 'looked in the bags':
      return up(`you looked in the bags of ${e.of ? `${e.of}’s` : 'somebody’s'} horse.`);
    case 'given back':
      return up(`${by} gave ${to} back what had been found on the road.`);
    case 'nobody asked for it':
      return up(`nobody came for what had been found, and ${to} has kept it.`);
    case 'fight':
      return up(
        `${e.folk ? `the neighbours of ${e.folk}` : by} fought ${e.folk2 ? `the neighbours of ${e.folk2}` : to}${e.dead ? ` and ${e.dead} died` : ''}.`,
      );
    case 'gathered':
      return up(`${e.name ?? 'a gang'} took to the wild.`);
    case 'price set':
      return up(`${by} has put ${e.n} coin on ${e.name}.`);
    case 'brought in':
      return up(`${e.name} was brought to ${to} on a rope${{ hanged: ', and hanged', bought: ', and was out again before the rope was dry' }[e.what] ?? ''}.`); // prettier-ignore
    case 'warned':
      return up(`somebody warned ${e.name}, and when they came there were only ashes.`);
    case 'broken':
      return up(
        `${e.name ?? 'a gang'} was broken up${e.by ? ` by ${e.folk ? `the neighbours of ${e.folk}` : by}` : ' by hunger'}.`,
      );
    case 'asked':
      return up(`${e.name} asked you to find out what became of a cart, for ${to}.`);
    case 'given a gift':
      return up(`${e.by} gave you ${e.name}.`);
    case 'stopped waiting':
      return up(`${e.by} stopped waiting by the road outside ${to}.`);
    case 'built':
      return up(`${by} built ${`a ${e.what === 'shaped' ? 'cabin' : e.what}`}.`);
    case 'took from a chest':
      return up(
        `${e.name} of ${name(e.node)} came home with ${holds(e.took, i => ARMS[i].name)}, out of ${e.to === 'you' ? 'your' : 'somebody’s'} chest, in a cabin where nobody was.`,
      );
    case 'robbed a shed':
      return up(`${goods(e)} that ${e.of} of ${name(e.node)} had put by ${e.n === 1 ? 'is' : 'are'} gone.`);
    case 'asked the wrong one':
      return up(`${e.of} of ${name(e.node)} asked ${e.name} for ${goods(e)} that ${e.name} had never had.`);
    case 'gave their word':
      return up(
        `${e.name} has not got ${goods(e)} any more, and gave ${e.of} of ${name(e.node)} their word.`,
      );
    case 'kept their word':
      return up(`${e.name} brought ${e.of} of ${name(e.node)} ${goods(e)}, as they had said they would.`);
    case 'broke their word':
      return up(
        `${e.name} had promised ${e.of} of ${name(e.node)} ${goods(e)}. The day came, and nobody did.`,
      );
    case 'fetched it themselves':
      return up(
        `${e.of} of ${name(e.node)} had been refused, and fetched ${goods(e)} from ${e.name} themselves.`,
      );
    case 'has it to pay now':
      return up(
        `${e.for} is dead, and ${e.name} of ${name(e.node)} has to find ${goods(e)} that ${e.of} was promised.`,
      );
    case 'never to be paid':
      return up(e.how === 'one house' ? `${e.name} is dead, and ${e.of} of ${name(e.node)}, who was owed ${goods(e)}, has what there is.` : e.how === 'lender' ? `${e.of} of ${name(e.node)} is dead, and nobody is left to ask ${e.name} for ${goods(e)}.` : e.how === 'away' ? `${e.of} of ${name(e.node)} does not wait for ${e.name} and ${goods(e)} any longer.` : `${e.name} is dead, and ${e.of} of ${name(e.node)} will never see ${goods(e)}.`); // prettier-ignore
    case 'horse given back':
      return up(
        `${e.name ?? 'a horse'} is with ${e.of} of ${name(e.node)} again. Those who had it are no more.`,
      );
    case 'took a stranger in':
      return up(`${e.name} of ${name(e.node)} had ${e.to === 'you' ? 'you' : 'a stranger'} in by the fire${e.fed ? ', and shared what was in the pot' : ', and there was nothing in the pot'}.`); // prettier-ignore
    case 'paid back a meal':
      return up(`you went back to ${e.name} of ${name(e.node)}, who had once had you in, with something for the table.`); // prettier-ignore
    case 'brought it back':
      if (!e.house)
        return up(
          `${e.by === 'you' ? 'you' : e.name} brought ${e.of} of ${name(e.node)} ${e.kept ? piece(e) : goods(e)} back.`,
        );
      return up(
        `${e.name} of ${name(e.node)} went out to a cabin and put ${holds(e.took, i => ARMS[i].name)} back into the chest there.`,
      );
    case 'asked for it back':
      if (!e.house)
        return up(`${e.of} of ${name(e.node)} stood at the door of ${e.name}, and asked for ${goods(e)}.`);
      return up(
        `${by} asked ${e.name} of ${name(e.node)} for what was gone from a chest, and will have it back.`,
      );
    case 'would not give it back':
      if (!e.house) return up(`${e.to === 'you' ? 'you kept' : `${e.name} would not give back`} ${goods(e)} that belonged to ${e.of} of ${name(e.node)}.`); // prettier-ignore
      return up(
        `${by} asked ${e.name} of ${name(e.node)} for what was gone from a chest, and did not get it.`,
      );
    case 'let them keep it':
      if (!e.house)
        return up(`${e.of} of ${name(e.node)} knew that ${e.name} had ${goods(e)}, and let it be.`);
      return up(
        `${by} knew that ${e.name} of ${name(e.node)} had been at the chest, and let them keep ${holds(e.took, i => ARMS[i].name)}.`,
      );
    case 'began a collection':
      return up(`${e.name} of ${name(e.node)} put ${SMALL[e.what].one} on a shelf, and then another beside it.`); // prettier-ignore
    case 'found a rare one':
      return up(`${e.name} of ${name(e.node)} found ${creature({ k: e.what, odd: true })}, and showed it to everybody, twice.`); // prettier-ignore
    case 'swapped':
      return up(`${e.name} of ${name(e.node)} gave ${e.of} ${SMALL[e.what].one} for ${SMALL[e.for].one}. Both went home thinking they had the better of it.`); // prettier-ignore
    case 'would not swap':
      return up(`${e.of} wanted ${SMALL[e.what].one} that ${e.name} of ${name(e.node)} had twice, and did not get it.`); // prettier-ignore
    case 'kept the collection':
      return up(`${e.of} of ${name(e.node)} is gone. ${e.name} dusts what stood on the shelf, and has begun to look for what is missing.`); // prettier-ignore
    case 'had the collection after them':
      return up(`${e.of} of ${name(e.node)} is gone, and what stood on the shelf went to ${e.name}.`);
    case 'put the collection out':
      return up(`${e.of} of ${name(e.node)} is gone. ${e.name ?? 'Somebody'} put what stood on the shelf out with the ashes.`); // prettier-ignore
    case 'swapped with you':
      return up(`you gave ${e.name} of ${name(e.node)} ${SMALL[e.what].one}, and went away with ${SMALL[e.for].one}.`); // prettier-ignore
    case 'bought one for the shelf':
      return up(`${e.name} of ${name(e.node)} bought ${creature({ k: e.what, odd: e.odd })} from ${e.to === 'you' ? 'you' : 'a stranger'}.`); // prettier-ignore
    case 'was given one for the shelf':
      return up(`you gave ${e.name} of ${name(e.node)} ${creature({ k: e.what, odd: e.odd })}, for nothing.`);
    case 'moved in':
      return up(`${e.name} moved into an empty cabin.`);
    case 'given':
      return up(`${by} let ${e.name} keep a cabin.`);
    case 'left':
      return up(`${e.name} moved on.`);
    case 'new homestead':
      return up(`${e.name} began a homestead beside ${name(e.to)}.`);
    case 'became a hamlet':
      return up(`${name(e.to)} has grown to five houses, and people call it ${e.name}.`);
    case 'stole crops':
      return up(`${by} took ${e.what} from the garden of ${e.name}.`);
    case 'settled land':
      return up(`${e.name} began to farm new land.`);
    case 'claimed':
      return up(`${by} took a ${e.what === 'shaped' ? 'cabin' : e.what} that was yours.`);
    case 'burnt':
      if (e.node) return up(`the men of ${by} burnt ${to}.`); // by an army, and not a cabin
      return up(
        `${e.by ?? 'somebody'} set fire to ${e.to === 'you' ? 'your cabin' : 'a cabin'}. The walls still stand.`,
      );
    case 'mended':
      return up(`${by} mended an old cabin.`);
    case 'cleared':
      if (e.of) return up(`${e.by}, the judge of ${name(e.to)}, let ${e.name} go: nobody could say for certain that it was them, over ${OVER[e.over] ?? `stolen ${e.of}`}.`); // prettier-ignore
      if (e.name) return up(`${e.name} was let go in ${to}. It had been somebody else.`); // of a theft of spears
      return up(`${by} met ${e.n} people in the deep forest who will not wait there again.`);
    case 'beaten':
      return up(
        `${by} beat ${e.name} in ${to}${e.stood ? `, until ${e.stood} and others stepped in` : ', and nobody did anything'}.`,
      );
    case 'judged':
      return up(`you stood before the seat of ${by}, and were ${{ warned: 'warned', fined: 'made to pay', shamed: 'stood in the square for everybody to see', banished: 'sent away', cleared: 'let go, since nobody could say for certain that it was you' }[e.what]}.`); // prettier-ignore
    case 'let back':
      return up(`${by} let you in again.`);
    case 'murdered':
      return up(`${by} killed ${e.name} in ${to}.`);
    case 'struck':
      return up(
        `${by} struck ${e.name} in ${to}, ${e.seen ? 'in front of everybody' : 'where nobody saw it'}.`,
      );
    case 'struck again':
      return up(`${by} did not leave it at one blow, in ${to}. ${e.name} was beaten${e.seen ? ', and nobody stepped in' : ''}.`); // prettier-ignore
    case 'asked round':
      return up(`${e.by}, ${e.what} of ${to}, went to see the others, one at a time, about ${e.name}.`);
    case 'rose and lost':
      return up(`${e.by}, ${e.what} of ${to}, said “Enough” to ${e.name}. Nobody else said it.`);
    case 'killed':
      return up(`${by} killed ${e.name}, who worked at ${to}.`);
    case 'helped':
      return up(`${by} fought beside ${to}.`);
    case 'worked':
      return `${when}, you cut barley with ${e.name} for a bowl of soup.`;
    case 'fed':
      return up(`${by} brought food to ${to} when there was none.`);
    case 'bad harvest':
      return up('the rains failed, and there was little to bring in.');
    case 'letter':
      return up(`a bird came to ${to} with a letter from ${by}.`);
    case 'promised':
      return up(`${to} was promised bread, and none came.`);
    case 'letters read':
      return up(
        e.what === 'forgiven'
          ? `${by} had changed a letter out of pity, and was forgiven for it.`
          : e.what === 'wronged'
            ? `${by}, who kept the birds in ${to}, was sent away over letters that a hawk had.`
            : `${by}, who kept the birds in ${to}, had been ${{ gang: 'selling the letters to thieves', rival: 'letting the other side read the letters', guard: 'changing the letters, for the commander', grain: 'keeping letters back, for the granary' }[e.of] ?? 'keeping what was not theirs to keep'}, and was ${e.what}.`,
      );
    case 'hungry':
      return up(`${name(e.to)} was going hungry.`);
    case 'drove all the same':
      return up(
        `everybody in ${name(e.by)} said the road was bad, and ${e.name} drove all the same.${e.trips > 9 ? ` They had done it ${e.trips} times.` : ''}`,
      );
    case 'road given up':
      return up(`${e.name} of ${name(e.by)} would not take the road any more.`);
    case 'sickness':
      return up(
        `a fever went through ${name(e.to)}${e.from ? `, and they say it came from ${e.from}` : ''}.`,
      );
    case 'sickness over':
      return up(`the fever in ${name(e.to)} burnt itself out.`);
    case 'many died':
      return up(`${e.n} people died in ${name(e.to)}${{ illness: ' of the fever', war: ' in the fighting', cold: ' of the cold', hunger: ' of hunger' }[e.how] ?? ''}, and there were graves to dig every day.`); // prettier-ignore
    case 'stores gone':
      return up(`the stores of ${name(e.to)} were suddenly all but empty.`);
    case 'kept away':
      return up(`${e.name} would not take a cart to ${name(e.to)} while they had the fever there.`);
    case 'no game':
      return up(`the hunters of ${name(e.to)} came home with nothing. There are no deer left in that wood.`);
    case 'wood gone':
      return up(`there is hardly a tree left standing within reach of ${name(e.to)}.`);
    case 'cold':
      return up(`there was not enough firewood in ${name(e.to)}, and people burnt their fences.`);
    case 'left empty':
      return up(
        e.n > 1
          ? `the last people left ${name(e.to)}, ${e.n} of them${{ hunger: ', because there was nothing more to eat', fire: ', because there was hardly a house left to sleep in', cold: ', because of the cold', mourning: ', because there were too many graves', illness: ', because of the fever' }[e.what] ?? ''}.${e.at ? ` Most of them went to ${name(e.at)}.` : ''} Nobody lives there now.`
          : `the last people left ${name(e.to)}.`,
      );
    case 'came among them':
      return up(`${e.n} people ${whence(e, name)} moved into empty houses in ${name(e.to)}, and live side by side there. ${e.name} speaks for them.`); // prettier-ignore
    case 'house given up':
      return up(`a house in ${name(e.to)} stands empty.`);
    case 'house mended':
      return up(`somebody in ${name(e.to)} put a roof on a house that had stood empty.`);
    case 'hut built':
      return up(`a family with no house put up a hut at the edge of ${name(e.to)}.`);
    case 'grew':
      return up(
        `the first of the huts at the edge of ${name(e.to)} became a house, and nobody says any more that it is outside.`,
      );
    case 'gathered outside':
      return up(`${e.n} people who have no place in ${name(e.to)} live in huts before its gates.`);
    case 'torn down':
      return up(
        `${e.name} had the huts before the gates of ${name(e.to)} torn down, and ${e.n} people had to go.`,
      );
    case 'joined the city':
      return up(`${e.name} let ${e.n} of the people before the gates of ${name(e.to)} count as its own.`);
    case 'cheat caught':
      return up(`the guards took ${e.name} by the collar before the gates of ${name(e.to)}, for selling what it was not${e.n > 2 ? ', and that was once too often' : ''}.`); // prettier-ignore
    case 'figure':
      if (e.looks)
        return up(`in ${name(e.to)} they have a name for what comes at night: ${e.called}. ${said(e.looks)}`);
      return up(
        `in ${name(e.to)} they have a name for whoever ${{ softly: 'robs carts and harms nobody', bynight: 'comes in the night and is gone with half of it', bloody: 'robs carts and leaves the dead lying', kills: 'kills on the road and takes nothing', gives: 'leaves bread and coin and is never seen', hurts: 'leaves people lying in a lane with nothing broken that will not mend' }[e.way]}${e.also ? `, and ${{ gives: 'gives it away again', softly: 'takes it from the carts', bynight: 'takes it from the carts by night' }[e.also] ?? 'more besides'}` : ''}: ${e.called}. ${e.n} times now, they say.`,
      );
    case 'word of':
      return up(TALES[e.did](e, name(e.to)));
    case 'before the judge':
      return up(`${e.by}, the judge of ${name(e.to)}, ${{ banished: `sent ${e.name} out of the city`, warned: `warned ${e.name}`, bound: `looked at ${e.name}, who came up to the edge of the table, and had them put where somebody would look after them`, fined: `made ${e.name} pay` }[e.what] ?? `had ${e.name} stand in the square until noon`}, over ${OVER[e.over] ?? `stolen ${e.of}`}.`); // prettier-ignore
    case 'moved inside':
      return up(`${e.name} has saved enough for a room inside ${name(e.to)}, and has given the hut away.`);
    case 'house built':
      return up(`a house went up in ${name(e.to)}.`);
    case 'settled':
      if (!e.name) return up(`people settled in ${name(e.to)} again.`);
      return up(`${e.name} and ${e.n - 1} others ${whence(e, name)} live in ${name(e.to)} now, where nobody had lived since the last ones went.`); // prettier-ignore
    case 'trader killed':
      return up(`${e.name}, who drove for ${name(e.to)}, was killed on the road${e.by ? ` by ${by}` : ''}.`);
    case 'sworn':
      return up(`${e.name} of ${name(e.by)} went after ${to}, for ${e.of}, their ${KIN(e.is)}.`);
    case 'fell avenging':
      return up(`${e.name} of ${to} went after ${by} for ${e.of}, and was killed.`);
    case 'took the cart':
      return up(
        `${e.name} drives for ${name(e.by)} now${e.of ? `, in place of ${e.of}, their ${KIN(e.is)}` : ''}.`,
      );
    case 'sent':
      return up(`${name(e.by)} sent ${RANKS[e.rank]?.name ?? 'somebody'} after ${to}.`);
    case 'accused':
      return up(`${name(e.by)} found its dead, and the men of ${to} standing over them.`);
    case 'slain':
      if (e.what === 'house') return up(`${e.name}, of the house of ${e.of} in ${to}, was killed by ${by}.`);
      return up(`${e.name}, ${SEAT[e.what] ?? e.what} of ${to}, was killed by ${by}.`);
    case 'fed the poor':
      return up(
        `${e.name}${e.what ? `, the ${e.what} in ${to},` : ` of ${to}`} gave bread to those who had none.`,
      );
    case 'feeds the poor':
      return up(`${e.name}, of the house of ${e.of}, began to give out bread on the market of ${to}.`);
    case 'has a word':
      return up(`${e.name} said something at supper in ${to}, about ${PLEA[e.what]}.`);
    case 'talked round':
      return up(`${e.by === 'you' ? 'you were' : `${e.by} was`} talked round, and ${{ bread: `${to} gives bread to its poor`, taxes: `${to} pays less`, peace: 'there was peace' }[e.what]}. It began with ${e.name}${e.through?.length ? `, who had told ${e.through.slice(0, 2).join(', who had told ')}` : ''}.`); // prettier-ignore
    case 'would not hear of it':
      return up(`${e.by === 'you' ? 'you' : (e.by ?? 'the one who rules')} would not hear another word about ${PLEA[e.what]} in ${to}, from ${e.name || 'anybody'}.`); // prettier-ignore
    case 'said too much':
      return up(`${e.by} of ${to} repeated what ${e.name} had said about ${e.what}, to somebody who should not have heard it.`); // prettier-ignore
    case 'sent from court':
      return up(`${e.by} sent ${e.name} away from ${to}, for something that was said at a table.`);
    case 'it was settled':
      return up(`it was settled in ${to}, over several suppers, that ${e.name} had been there long enough. ${e.by} had the first of them.`); // prettier-ignore
    case 'no more bread':
      return up(`${e.empty ? `${to} had no more bread to give away` : `${e.by === 'you' ? 'you' : (e.by ?? 'somebody')} stopped the bread for the poor of ${to}`}${e.name && e.name !== 'you' ? `, which had been the doing of ${e.name}` : ''}.`); // prettier-ignore
    case 'riot':
      return up(`the streets of ${to} were full of people who ${{ bread: 'wanted their bread', bonds: 'belong to somebody else’s house, and had put down what they were carrying' }[e.over] ?? 'had had enough'}${e.name && e.name !== 'you' ? `, and shouted the name of ${e.name}` : ''}.`); // prettier-ignore
    // who belongs to whom (base/bound.js)
    case 'gave their hands':
      return up(`${e.name} of ${to}${e.n > 1 ? `, and the ${e.n - 1} who live with them,` : ''} ${{ debt: 'owed more than they had', hunger: 'had nothing left to eat', roof: 'had nowhere to sleep' }[e.what] ?? 'had no choice'}, and belong${e.n > 1 ? '' : 's'} to the house of ${e.by} now. They get bread there, and a roof.`); // prettier-ignore
    case 'most are bound':
      return up(`somebody in ${to} counted, and more than half of the city works for bread and a roof in the great houses. They are called ${e.what}. Nobody had decided it.`); // prettier-ignore
    case 'born to it':
      return up(`${e.by === 'you' ? 'you' : (e.by ?? 'somebody')} had it cried in ${to} that the ${e.what.replace(/^the /, '')} belong to their houses for good, and their children after them.`); // prettier-ignore
    case 'taken for it':
      return up(`the house of ${e.by} took ${e.n} people of ${to} for its own. They were not asked.`);
    case 'land taken':
      return up(
        `the house of ${e.by} owns the land of ${to} now. ${/^wood:/.test(e.to) ? 'Everybody' : 'The family'} may stay, and pays for it.`,
      );
    case 'ran from their lord':
      return up(`${e.name}${e.n > 1 ? ` and ${e.n - 1} others` : ''} went out of ${to} ${e.helped === 'you' ? 'behind you' : 'by night'}. They belonged to the house of ${e.of}.`); // prettier-ignore
    case 'fetched back':
      return up(`${e.name} had run from the house of ${e.of} in ${to}, and was fetched back before noon.`);
    case 'bought out':
      return up(`${e.by === 'you' ? 'you' : e.by === e.soul ? 'they themselves' : 'somebody'} paid the house of ${e.of} in ${to}, and ${e.name} ${e.n > 1 ? 'and everybody they live with are their' : 'is their'} own master${e.n > 1 ? 's' : ''} again.`); // prettier-ignore
    case 'unbound':
      return up(`${e.by === 'you' ? 'you' : (e.by ?? 'somebody')} had it cried in ${to} that nobody belongs to anybody. ${e.n} people stood about, and did not know where to go.${e.stay ? ` ${e.stay} of them went back in by the same door. They said that it was theirs.` : ''}`); // prettier-ignore
    case 'bonds broken':
      return up(`the guard of ${to} stood aside, and ${e.n} people who had belonged to the great houses went in and ate at their tables. Nobody belongs to anybody there now.`); // prettier-ignore
    case 'gave them bread':
      return up(
        `${e.by === 'you' ? 'you' : e.by} had the granary of ${to} opened for the crowd, and it went home.`,
      );
    case 'would not strike':
      return up(
        `${e.by}, who commands the guard of ${to}, would not strike ${e.over === 'bonds' ? 'them. Some of them were family' : 'people who wanted bread'}.`,
      );
    case 'put down':
      return up(`${e.by === 'you' ? 'you' : (e.by ?? 'somebody')} sent the guard into the crowd in ${to}. ${e.n === 1 ? 'One of them did not get up' : `${e.n} did not get up`}.`); // prettier-ignore
    case 'spoke against':
      return up(`${e.by}, who preaches in ${to}, said aloud what ${e.name} ought to be ashamed of. It was about ${{ bread: 'bread', blood: 'those who had been struck down', coin: 'coin' }[e.what]}.`); // prettier-ignore
    case 'condemned':
      return up(`${e.by}, the judge of ${to}, had ${e.name} put to death, who preached there.`);
    case 'carried to the grave':
      return up(`${e.n} people of ${to} went with ${e.name} to the grave.`);
    case 'burnt in the market':
      return up(`${e.n} people stood in the market of ${to} while the fire took ${e.name}.`);
    case 'threw stones':
      return up(`stones flew in ${to} on the day of ${e.name}. Nobody would say afterwards who had begun.`);
    case 'burnt down':
      return up(`those who had come for ${e.name} set fire to ${e.what === 'judge' ? 'the judge’s house' : 'the seat'} in ${to}.${e.held ? ' The guard drove them off.' : ''}`); // prettier-ignore
    case 'died':
      return up(`${e.name}, ${SEAT[e.what] ?? e.what} of ${to}, died at ${e.age}.`);
    case 'overthrown':
      return up(`${e.by} put ${e.name} out and took ${to}.`);
    case 'crowned':
      if (e.what === 'ruler' && e.child !== undefined)
        return up(`${e.name}, who is ${e.child}, became ruler of ${name(e.by)}.`);
      if (e.what === 'ruler' && e.maker) return up(`${e.name} became ruler of ${name(e.by)}. ${{ coin: `${e.maker} was paid for that, they say.`, kin: `${e.maker} saw to it, for the family.`, secret: `${e.maker} saw to it, and nobody knows why.` }[e.for] ?? HEIR.ruler[e.sort]}`); // prettier-ignore
      if (e.because === 'ranks') return up(`${e.name} commands the guard of ${name(e.by)} now, and was once an ordinary man in it.`); // prettier-ignore
      return up(`${e.name} became ${SEAT[e.what]} of ${name(e.by)}. ${HEIR[e.what][e.sort]}`);
    case 'maimed':
      return up(`${e.name} lost ${LOSS[e.what] ?? `a ${e.what}`} ${e.how === 'a blade' ? `in the fighting near ${e.place}` : e.how === 'the barber' ? `under the saw in ${e.place}` : `to ${e.how} near ${e.place}`}, and lived.`); // prettier-ignore
    case 'led to victory':
      return up(`${e.rank ? 'Commander ' : ''}${e.name}${e.what ? `, who had lost ${LOSS[e.what]},` : ''} led the men of ${by} to victory over ${to} near ${e.place}.${e.n > 2 ? ` That makes ${e.n}.` : ''}`); // prettier-ignore
    // one against one, for all of them (base/champions.js)
    case 'settled by two': {
      const end = e.dead ? `${e.name} killed ${e.of}` : `${e.name} beat ${e.of}, and let ${e.of} live`;
      return up(`${by} and ${to} met near ${e.place}, and settled it with one fight. ${end}. ${{ war: 'That was the end of the war.', gate: 'The gates did not have to be stormed.' }[e.what] ?? `${up(to)} went home.`} ${e.n - (e.dead ?? 0)} people who stood there are alive.`); // prettier-ignore
    }
    case 'would not settle it':
      return up(
        `${to} sent ${e.name} out to settle it one against one. ${up(by)} did not want to hear of it.`,
      );
    case 'would not abide by it':
      return up(`${by} had given their word that one fight would settle it. ${e.name} won it, and they attacked all the same.`); // prettier-ignore
    case 'honoured':
      return up(`${e.from} hung a medal on ${e.name} for what happened near ${e.place}.`);
    case 'fell in battle':
      return up(`${e.name} of ${by} fell near ${e.place}, with the medal on.`);
    case 'accident':
      return up(`${e.says}, near ${e.place}.`);
    case 'came through':
      return up(`everybody had given ${e.name} up, near ${e.place}. ${e.by ?? 'The barber'} had not, and ${e.name} is up again.`); // prettier-ignore
    case 'regent':
      return up(`${e.name} is ${e.n}, so ${e.by} rules ${to} until that is old enough.`);
    case 'gave it back':
      return up(`${e.name} of ${to} came of age, and ${e.by} got up and gave ${e.name} the seat.`);
    case 'kept the seals':
      return up(`${e.name} of ${to} came of age. ${e.by} was very glad, and stayed.`);
    case 'would be ruler':
      return up(`${e.name} of ${to} came of age and told ${e.by} to go. ${e.won ? `${e.by} went, with one horse` : `It was ${e.name} who went`}.`); // prettier-ignore
    case 'everybody knows':
      return up(`in ${to} they no longer hide it: ${e.by} decides, and ${e.name} sits there.`);
    case 'behind the seat':
      return up(`it is ${e.by} who rules ${to} now, and not ${e.name}, if anybody had noticed.`);
    case 'lost their hold':
      return up(`nobody in ${to} waits for ${e.name}'s nod any more.`);
    case 'stood up':
      return up(`${e.by} of ${to} tried to be rid of ${e.name}${e.won ? ', and was' : ', and learnt who the guards listen to'}.`); // prettier-ignore
    case 'would not go':
      return up(`${e.name}, ${e.what} of ${to}, was told to go, and did not.`);
    case 'found taking':
      return up(`${e.by} found out what ${e.name}, ${e.what} of ${to}, had been taking.`);
    case 'embezzled':
      return up(`${e.name}, ${e.what} of ${to}, had been taking what was not theirs${{ you: ', and you said so', 'the children': ', and every child in the street could say how much' }[e.of] ?? ''}.`); // prettier-ignore
    case 'dismissed':
      return up(
        `${e.name} is no longer ${e.what} of ${to}${e.gone ? ', and is not to be seen there again' : ''}.`,
      );
    case 'appointed':
      return up(`${e.name} became ${e.what} of ${to}${{ kin: `. ${e.by ?? 'Somebody'} is a relative`, promise: ', as had been promised', paid: ', and it was not cheap' }[e.because] ?? ''}.`); // prettier-ignore
    case 'looked at':
      return up(`in ${to} they all look at what ${e.by} has on now, and not at ${e.name}.`);
    case 'had a crown made':
      return up(`${e.by} of ${to} had a crown made. It is said to be heavy.`);
    case 'sold the crown':
      return up(`${e.by} sold the crown of ${to}. The hat is warmer.`);
    case 'dressed in bread':
      return up(`there was no bread in ${to}, and ${e.by} came out in gold thread.`);
    case 'decreed':
      return up(`${by} ordered that ${{ shaven: 'nobody', 'guard bearded': 'every guard', 'guard only': 'only the ruler’s own guard', colour: 'nobody else' }[e.what]} in ${to} ${{ shaven: 'may wear a beard', 'guard bearded': 'is to have a beard', 'guard only': 'may wear a beard', colour: `may wear ${e.hue}` }[e.what]}.${e.of ? ` ${e.of} had ${e.what === 'shaven' ? 'had' : 'never had'} one.` : ''}`); // prettier-ignore
    case 'kept the beard':
      return up(e.what === 'guard bearded' ? `${e.by} of ${to} was told to grow a beard, and shaves every morning.` : e.what === 'colour' ? `${e.by} of ${to} goes on wearing the ruler's colour.` : `${e.by} of ${to} was told to shave, and has not.`); // prettier-ignore
    case 'order lifted':
      return up(`${{ shaven: 'people may have beards again', 'guard bearded': 'the guards may shave again', 'guard only': 'anybody may have a beard again', colour: 'people may wear what colour they like again' }[e.what]} in ${to}. ${e.name ?? 'Whoever ruled before'} had wanted it otherwise.`); // prettier-ignore
    case 'bribed':
      return up(`${by} gave ${e.name} of ${to} ${e.n} in coin.`);
    case 'held back':
      return up(`${e.name} shut the granary of ${to}, and it was not empty.`);
    case 'opened the granary':
      return up(`${e.name} opened the granary of ${to}. People cheered. Some of them had counted the days.`);
    case 'sold it back':
      return up(`${e.name} sold ${to} its own grain.`);
    case 'fought over the seat':
      return up(`${e.name} would not have ${e.by} as ruler of ${to}, and ${e.n} died of it.`);
    case 'not paid':
      return up(`the guard of ${to} had not been paid.`);
    case 'word broken':
      return up(`${e.by} of ${to} had promised the house of ${e.name} something, and forgot.`);
    case 'married':
      return up(`${e.by} and ${e.name} of ${to} married.`);
    case 'house ended':
      return up(`the last of the house of ${e.name} is gone from ${to}. ${e.by} has bought the doors.`);
    // somebody from a far land at a court, and what becomes of their ways (base/manners.js)
    case 'came to court':
      return up(
        `${e.name} came to ${to} alone, from ${e.from}, and had been ${CALLS[e.what]?.was ?? 'somebody'}. The house of ${e.by} took them in.`,
      );
    case 'does as they do':
      return up(
        `${e.by} has begun to do as ${e.name} does. At the court of ${to} they ${WAYS[e.what]?.seen ?? 'do as is done far away'} now.`,
      );
    case 'done here now':
      return up(
        `in ${to} they ${WAYS[e.what]?.seen ?? 'do as is done far away'} now, rich and poor. It began with ${e.name}.`,
      );
    case 'live apart':
      return up(
        `the great houses of ${to} live as in another country. They ${WAYS[e.what]?.seen ?? 'do as is done far away'}, as ${e.name} does, and nobody below does.`,
      );
    case 'all are to':
      return up(
        `${e.by} had it cried in ${to}: from now on everybody is to do as they do at court, where they ${WAYS[e.what]?.seen ?? 'do as is done far away'}.`,
      );
    case 'need not any more':
      return up(
        `in ${to} nobody has to do any more as people do who ${WAYS[e.what]?.seen ?? 'come from far away'}. ${e.name} does not care for it.`,
      );
    case 'hoard found':
      return up(
        `${by} opened a shed in ${to}, and ${e.name ?? 'somebody who is gone'} had been keeping grain in it.`,
      );
    case 'thief found':
      return up(`${by} opened a shed in ${to}, and it was full of what ${e.name} had stolen.`);
    case 'arms missing':
      return up(`they counted the armoury of ${to}, and ${e.n} spears were not there.`);
    case 'arms back':
      return up(`the spears that were missing in ${to} are back${e.by === 'you' ? ', because of you' : ''}.`);
    case 'arms found':
      return up(`guards of ${to} found their own spears in a robbers' camp.`);
    case 'hanged':
      return up(`${e.name} was hanged in ${to} for selling the city's spears${e.wrong ? '. Not everybody believes it' : ''}.`); // prettier-ignore
    case 'arms stolen':
      return up(`arms were stolen from ${to}.`);
    case 'armoury burnt':
      return up(`the armoury of ${to} burnt.`);
    case 'war':
      return up(`${by} went to war with ${to}.`);
    case 'peace':
      return up(
        `${by} and ${to} stopped fighting${e.won ? `, with ${name(e.won)} on top` : ', both worn out'}.`,
      );
    case 'marched':
      if (e.what === 'levy') return up(`${e.n} marched for ${name(e.node)}, for ${by}, most of them farmers${e.bare ? `, and ${e.bare} of them with nothing in their hands` : ''}.`); // prettier-ignore
      return up(`${e.n} marched out of ${by}, for ${name(e.node)}.`);
    case 'marched on':
      return up(`the ${e.n} from ${by} broke camp and went on, for ${name(e.node)}.`);
    case 'laid siege':
      return up(`${e.n} from ${by} have put up their tents before the gate of ${name(e.node)}. Nobody gets in or out.`); // prettier-ignore
    case 'joined the siege':
      return up(`${e.n} more from ${by} have come to those before ${name(e.node)}.`);
    case 'built for the siege':
      return up(`those before ${name(e.node)} have built ${{ ladder: 'ladders, out of the trees by the road', ram: 'a ram with a roof over it', puller: 'a thing with a long arm that throws stones the size of a loaf', trebuchet: 'a trebuchet. It throws stones that take two people to lift' }[e.what]}.`); // prettier-ignore
    case 'opened to them':
      return up(`after ${e.days} days there was nothing left to eat in ${name(e.node)}, and they opened the gate to ${to}.`); // prettier-ignore
    case 'siege given up':
      return up(`after ${e.days} day${e.days === 1 ? '' : 's'} ${by} took down their tents before ${name(e.node)} and went home.`); // prettier-ignore
    case 'came out at them':
      return up(`the gate of ${name(e.node)} went up, and ${e.n} came out at those who lay before it.`);
    case 'made ready':
      return up(`the garrison of ${by} was told to pack.`);
    case 'called the towns':
      return up(`${by} sent sergeants round ${e.n > 1 ? `${e.n} of its towns` : 'to a town'}, to fetch people for an army.`); // prettier-ignore
    case 'taken for the army':
      return up(`${e.n > 1 ? `${e.n} people were` : 'somebody was'} taken from ${to} for the army of ${by}${e.name ? `, ${e.name} among them` : ''}.`); // prettier-ignore
    case 'did not come home':
      return up(`${e.n} of those ${by} had taken from ${to} did not come home${e.k ? `. ${e.k} did` : ''}.`);
    case 'sent word':
      return up(`${e.name ?? 'somebody'} set out from ${by} to find its army and tell it ${{ march: `to go on${e.node ? ` to ${name(e.node)}` : ''}`, home: 'to come home', peace: 'that it was over' }[e.what] ?? 'something'}.`); // prettier-ignore
    case 'heard of the peace':
      return up(`the army of ${by} was told of the peace${e.days > 0 ? `, ${e.days === 1 ? 'a day' : `${e.days} days`} after it was made` : ''}.`); // prettier-ignore
    case 'fought after the peace':
      return up(`${by} stormed ${name(e.node)}${e.days > 0 ? ` ${e.days === 1 ? 'a day' : `${e.days} days`} after there was peace` : ' when there was peace already'}. Nobody had told them.`); // prettier-ignore
    case 'left behind':
      return up(`the army of ${by} went on without ${e.n > 1 ? `${e.n} of its own` : 'one of its own'} who had gone for water.`); // prettier-ignore
    case 'went home unasked':
      return up(`the army of ${by} waited for orders until it had nothing to eat, and went home.`);
    case 'fell upon':
      return up(`${by} fell upon ${e.what === 'muster' ? `the people ${to} had called together in a field` : `${e.n} from ${to}`}. There was no war.`); // prettier-ignore
    case 'charged':
      return up(`${by}, ${e.n} of them, ran at ${e.k > 1 ? `${e.k} from ${to}` : `somebody from ${to}`}. They did not count.`); // prettier-ignore
    case 'went raiding':
      return up(`${by} were seen running over the open land by day, ${e.n} of them.`);
    case 'raided':
      return up(`${by} came to ${to} by day and emptied the barn${e.dead ? `. ${e.dead > 1 ? `${e.dead} people` : 'Somebody'} died` : ''}.`); // prettier-ignore
    case 'goods returned':
      return up(`${by} brought ${to} the ${e.what} it had lost${e.half ? ', or half of it' : ''}.`);
    case 'opened its gate':
      return up(`${by} was hungry, and opened its gate to ${to}.`);
    case 'informed on':
      return up(`you said ${e.name}'s name to somebody who wrote it down.`);
    case 'taken away':
      return up(`${e.name}, who baked in ${to}, was taken away for sending bread to ${name(e.node)}.`);
    case 'foraged':
      return up(`the men of ${by} took all there was at ${to}.`);
    case 'set out':
      return up(
        `${e.name} left ${name(e.by)} ${{ fetch: 'to get back what was stolen', bread: `to ask for bread in ${name(e.to)}`, plea: `to complain in ${name(e.to)}`, cure: 'to fetch medicine', proof: 'to clear somebody they know' }[e.what]}.`,
      );
    case 'fetched':
      return up(`${e.name} of ${name(e.by)} crept into the camp of ${name(e.from)} and took the ${{ food: 'grain', wood: 'timber', wares: 'cloth and pots' }[e.what] ?? e.what} back.`); // prettier-ignore
    case 'bread given':
      return up(`${by} gave ${e.name} bread for ${to}${e.war ? ', in the middle of the war' : ''}.`);
    case 'bread stolen':
      return up(`${e.name} of ${name(e.by)} took a sack of grain from ${to}.`);
    case 'bread refused':
      return up(`${by} sent ${e.name} of ${to} home without bread. The last one from there had gone off with a sack.`); // prettier-ignore
    case 'heard':
      return up(`${e.who ?? by} listened to ${e.name} of ${to}, and ${e.what === 'bread' ? 'had a cart of grain sent after them' : 'promised guards for the road'}.`); // prettier-ignore
    case 'not heard':
      return up(`${e.name} of ${to} walked all the way to ${name(e.by)}, and nobody there listened.`);
    case 'came home':
      return up(`${e.name} came home to ${name(e.by)} with the ${{ food: 'grain', wood: 'timber', wares: 'cloth and pots' }[e.what] ?? e.what}.`); // prettier-ignore
    case 'came home empty':
      return up(`${e.name} came home to ${name(e.by)} with nothing.`);
    case 'got well':
      return up(`${e.who} in ${to} got well. ${e.by === 'you' ? 'You' : e.name} brought the medicine.`);
    case 'died waiting':
      return up(`${e.name} died in ${to}. ${e.of} had gone for medicine.`);
    case 'carried in':
      return up(`${e.name}${e.n > 1 ? ` and ${e.n - 1} more` : ''} could not walk any more, and ${e.n > 1 ? 'were' : 'was'} brought in to ${to} from the road.`); // prettier-ignore
    case 'died of wounds':
      return up(`${e.name}, who was hurt on the road, has died of it in ${to}.`);
    case 'waylaid':
      return up(`${e.name} of ${to} was robbed on the road by ${by}, and left sitting there.`);
    case 'joined them':
      return up(`${e.name} left ${name(e.by)} to get something back from ${to}, and stayed with them.`);
    case 'never came back':
      return up(
        e.by
          ? `${e.name} of ${to} was killed by ${by}, on an errand for the town.`
          : `${e.name} left ${to} on an errand, and never came back.`,
      );
    case 'promise broken':
      return up(`you told ${e.name} of ${to} that you would see to it, and did not.`);
    case 'goods sold':
      return up(`${e.what} with the marks of ${to} on it was sold in ${name(e.node)}.`);
    case 'blamed':
      return up(
        `a badge of the guards of ${by} was found beside a robbed cart, and ${to} would like to know why.`,
      );
    case 'cheated':
      return up(`${by} kept money that belonged to ${to}.`);
    case 'plot shown':
      return up(`${by} was caught trying to set ${to} against its own city.`);
    // ---- those who live in the wild (base/bands.js)
    case 'gone wild': {
      const over = { hungry: ', because there was nothing to eat', robbed: ', after they were robbed', empty: ', where hardly anybody was left' }[e.what], // prettier-ignore
        who = WENT[e.what]?.replace(/^whoever (has|was|is|owes|learned|believes|lost)\b/, (_, w) => `, ${e.n > 1 ? 'people who' : 'somebody who'} ${{ has: 'had', was: e.n > 1 ? 'were' : 'was', is: e.n > 1 ? 'were' : 'was', owes: 'owed', believes: 'believed' }[w] ?? w}`).replace(/^whoever’s home has/, `, ${e.n > 1 ? 'people' : 'somebody'} whose home had`); // prettier-ignore
      return up(
        e.n > 1
          ? `${e.name} and ${e.n - 1} others walked out of ${by} into the forest${over ?? who ?? ''}.`
          : `${e.name} left ${by} to live in the wild${over ?? who ?? ''}.`,
      );
    }
    // ---- whoever is alone out there, and what comes of it (base/hermits.js)
    case 'lives with':
      return up(`${e.name}${e.to ? ` of ${to}` : ''} has gone to live with ${e.other} in the wood${e.n ? `, and has brought ${e.n > 1 ? `${e.n} children` : 'a child'}` : ''}.`); // prettier-ignore
    case 'a child was born':
      return up(`a child was born to ${by}, and is called ${e.name}.`);
    case 'grew up':
      return up(`${e.name} grew up with ${by}, and ${e.how === 'home' ? `has gone to live in ${to}, where people sleep in beds` : 'does as they do'}.`); // prettier-ignore
    case 'the first is dead':
      return up(`${e.name} is dead${{ cold: ', in the cold', hunger: ', of hunger', age: '' }[e.what] ?? ''}${e.how === 'first' ? '. All that they do out there began with that one' : ''}.`); // prettier-ignore
    case 'died alone':
      return up(`${e.name}, who lived out there alone, was found dead${{ cold: ' after the frost', hunger: ', and nothing in the pot', age: ' by the fire' }[e.what] ?? ''}${e.n ? `. ${e.n > 1 ? 'The children were' : 'The child was'} taken in at ${to}` : ''}.`); // prettier-ignore
    case 'hold to it':
      return up(`${by} do everything as ${e.other} did it, and will not hear of anything else.`);
    case 'no longer sure':
      return up(`now that ${e.other} is dead, ${by} are no longer sure what it was all for.`);
    case 'not let in':
      return up(`${e.name} wanted to live with ${by}, was turned away, and has made a fire in the wood alone.`); // prettier-ignore
    // ---- how such people come to settle what everybody has to settle (base/folkways.js)
    case 'befell': {
      const T = `${e.what[0].toUpperCase()}${e.what.slice(1)}`;
      return up(
        {
          found: `${by} found ${e.what} in the wood.`,
          voice: `${by} heard ${e.what} one night, and it was meant for nobody else.`,
          company: `${by} ${e.one ? 'keeps' : 'keep'} ${e.what} close by now, and ${e.one ? 'talks' : 'talk'} to it.`,
          silence: `there was nobody to hear ${by} for so long that the silence had a sound.`,
          visitor: `somebody came a long way into the wood to ask ${by} something.`,
          quest: `${by} heard that there ${/^(bees|moths|ants)$/.test(e.what) ? 'are' : 'is'} ${e.what} out there somewhere, and ${e.one ? 'has' : 'have'} set out to look.`,
          riches: `${by} found ${e.what} in the ground.`,
          saved: `${by} would have been lost one night, but for ${e.what}.`,
          harmed: `${T}: that was a bad day for ${by}${e.name ? `, and ${e.name} did not live through it` : ''}.`,
          chance: `${by} saw ${e.what}, and the same day they were lucky; and it happened again.`,
          glut: `for a while ${by} had nothing but ${e.what}, and more of it than they could eat.`,
          short: `${by} had to do without ${e.what}.`,
          quarrel: `${by} fell out over ${e.what}.`,
          wrong: `among ${by} there was ${e.what}${e.name ? `. It was ${e.name}` : ''}.`,
          died: `${e.name ?? 'somebody'} died, who lived with ${by}.`,
          born: `a child was born among ${by}.`,
          heard: `${by} heard what is told of ${e.what}.`,
          scarce: `for weeks ${by} caught nothing. They speak of ${e.what}.`,
          prophet: `somebody came to ${by} who knew about ${e.what}.`,
          exposed: `it did not come as ${by} had been told, about ${e.what}.`,
          toppled: `${by} had had enough of whoever led them.`,
          hired: `${by} were sent for, to do what nobody else would.`,
          wedding: `there was a wedding among ${by}.`,
          foundling: `somebody laid a child by the fire of ${by}, and went away.`,
          claimed: `somebody came to ${by} and said that ${e.what} was theirs.`,
          sworn: `${by} gave each other their word, about ${e.what}.`,
          mocked: `${by} were laughed at in front of a whole market.`,
          left: `${by} could not get over it: ${e.what}.`,
        }[e.how] ?? `${by} had to do with ${e.what}.`,
      );
    }
    case 'made a custom':
      return up(
        `${e.one ? `${by} ${e.was ? 'has thought better of it' : 'has settled it'}` : `among ${by} it is so from now on`}: ${says(e.what, { is: e.how, of: e.of, did: e.did })}.`,
      );
    case 'made an exception':
      return up(`among ${by} there is now an exception ${except(e.what, { now: 1, but: { of: e.of, is: e.how }, of: e.of, did: e.did })}.`); // prettier-ignore
    case 'found it':
      return up(`${by} went looking for ${e.what}, for ${e.n} days, and found it.`);
    case 'never found it':
      return up(
        `${by} went after ${e.what} for ${e.n} days, from one end of the forest to the other. ${/^(bees|moths|ants)$/.test(e.what) ? 'They were' : 'It was'} never there.`,
      );
    case 'turned up':
      return up(
        `${e.n} people came out of the forest in armour nobody has made for ${Math.max(30, Math.round((e.years ?? 60) / 10) * 10)} years, and fell in beside the army of ${to}. They say they swore to it. Nobody there knows who they are.`,
      );
    case 'joined the war':
      return up(`${e.n} of ${by} have gone to fight for ${to}.`);
    case 'came back from the war':
      return up(
        `${e.n} of ${by} came back from the war${e.dead ? `, and ${e.dead} did not` : ', all of them'}.`,
      );
    case 'thanked':
      return up(`${to} has thanked ${by}, with bread and silver.`);
    case 'sent away':
      return up(`${by} had fought for ${to}, and at the gate they were asked who they were, and told to go.`);
    case 'no longer swore':
      return up(`${by} have taken back what they swore to ${to}.`);
    case 'took from the dead':
      return up(`the night after the fight ${by} were on the field, and took what the dead did not need.`);
    case 'carried in the wounded':
      return up(`${by} carried ${e.name} in from the field, and never asked for which side.`);
    case 'forbade':
      return up(
        `${e.one ? 'where' : 'among'} ${by}${e.one ? ' lives' : ''}, ${rule({ keep: e.how, of: e.what })}.`,
      );
    case 'learned from them':
      return up(
        `${by} ${e.one ? 'has' : 'have'} taken something over from ${to}: ${says(e.what, { is: e.how, of: e.of, did: e.did })}.`,
      );
    case 'came past':
      return up(`${e.name} came past the fire of ${to}.`);
    case 'sent back':
      return up(`${e.name} wanted to live with ${by}, and was sent back to ${to}.`);
    case 'had to go':
      return up(`${e.other} came to live with ${by}, so ${e.name} had to go.`);
    case 'fed a stranger':
      return up(`${e.name} came to the fire of ${by}, and was given something to eat.`);
    case 'honoured a stranger':
      return up(
        `for one night ${by} treated ${e.name} like a king. In the morning nobody there had ever seen them.`,
      );
    case 'took a toll':
      return up(`${e.name} had to pay ${by} to get past them.`);
    case 'stripped a stranger':
      return up(`${e.name} came back from the wood without anything. That was ${by}.`);
    case 'left things out':
      return up(
        `${by} laid something out on a stone for ${e.name}, and took what was left there. Nobody was seen.`,
      );
    case 'killed a stranger':
      return up(`${e.name} met ${by}, and did not come home.`);
    case 'took somebody':
      return up(`${e.name} went into the wood and was kept there, by ${by}.`);
    case 'held up':
      return up(`${by} stopped a cart of ${e.name} and took what they could carry.`);
    case 'killed the beaten':
      return up(`${e.name} lay on the ground already when ${by} killed them.`);
    case 'kept the beaten':
      return up(`${by} took ${e.name} along, who had lost to them.`);
    case 'fell on them':
      return up(`${by} fell on ${to} at night, and took ${e.name}.`);
    case 'ran from them':
      return up(`${e.name} has got away from ${by}.`);
    case 'set free':
      return up(`${by} cut ${e.name} loose, whom ${to} had kept.`);
    case 'one of them now':
      if (MINDS[e.what]) return up(`${e.name}, ${MINDS[e.what].who} whom ${by} once took by force, could have gone long ago. They have painted their face, and teach the others, and laugh at the same things.`); // prettier-ignore
      return up(`${e.name}, whom ${by} once took by force, could have gone long ago, and has not.`);
    case 'rose against them':
      return up(
        `those whom ${by} kept have risen, ${e.n} of them. ${e.name} went first. It is the other way round there now.`,
      );
    case 'sent off':
      return up(`${e.name} had to leave ${by} for a season, over what they had done.`);
    case 'maimed one of their own':
      return up(`${by} took a finger from ${e.name}, over what they had done.`);
    case 'put to death':
      return up(e.hand ? `you killed ${e.name}, one of ${by}, with their knife, and all of them stood round.` : `${by} killed ${e.name}, one of their own, over what they had done.`); // prettier-ignore
    case 'struck by each':
      return up(
        `${e.name} was struck once by each of ${by}, over what they had done.${e.hand ? ' You were one of them.' : ''}`,
      );
    case 'got away':
      return up(e.by === 'you' ? `you cut ${e.name} loose, and ${to} came to it too late.` : `${e.name} got away from ${by}.`); // prettier-ignore
    case 'let live':
      return up(e.by === 'you' ? `you spoke for ${e.name}, and ${to} let it be.` : `${by} let ${e.name} go.`);
    case 'made unfree':
      return up(`${e.name} belongs to somebody among ${by} now, over what they had done.`);
    case 'went begging':
      return up(`${by} came to ${to} and asked for food.`);
    case 'bartered':
      return up(`${by} brought ${e.what} to ${to} and took food for it.`);
    case 'called':
      return up(e.one ? `there is somebody in the forest now whom everybody calls ${e.name}.` : `there are people in the forest now whom everybody calls ${e.name}.`); // prettier-ignore
    case 'beasts shared':
      return up(`${by} were starving, and found what ${BEAST[e.what]} had killed.`);
    case 'beasts spared':
      return up(`${BEAST[e.what]} came to the fire of ${by} at night, and touched nobody.`);
    case 'beasts took':
      return up(`${BEAST[e.what]} killed ${e.name}, who lived with ${by}.`);
    case 'a prophet came':
      return up(
        `${e.name} came out of the trees to ${by} and told them what ${e.what} means. They believe it.`,
      );
    case 'toppled':
      return up(`${by} would not be told any more by ${e.name}, who had led them.`);
    case 'fell out':
      return up(`${e.n} of ${to} ${e.n > 1 ? 'have' : 'has'} left the others ${{ believed: 'because they still believe what the others have given up', toppled: 'with the one who had led them', grown: 'as soon as they were grown', quarrel: 'after a quarrel' }[e.how] ?? 'in anger'}. They do everything the other way round now.`); // prettier-ignore
    case 'came together':
      return up(`${e.n} who were left of ${by} went to live with ${to}.`);
    case 'hired':
return up(`${by} has asked ${to} to ${{ guard: 'stand guard there by night', bury: 'bury those whom nobody else would touch', heal: 'sit with the sick, whom nobody else would go near', build: 'mend the roofs before the winter', judge: 'settle a quarrel that nobody there could settle', foretell: 'say what is coming', spy: 'find out what the neighbours are saying', play: 'put on a play on the green' }[e.what]}.`); // prettier-ignore
    case 'a stool of their own':
      return up(
        `${by} ${e.one ? SERVES[e.what][0].replace(/^bury/, 'burie').replace(/^\w+/, '$&s') : SERVES[e.what][0]} ${to}, and ${e.one ? 'is' : 'are'} known for it.`,
      );
    case 'no longer wanted':
      return up(`${by} has no more use for ${to}.`);
    case 'married out':
      return up(`${e.name} of ${by} married somebody from ${to}.`);
    case 'took it back':
      return up(`people from ${by} came for ${e.what}, which ${to} had found, and took it home.`);
    case 'took to wearing':
      return up(
        `${by} ${e.one ? 'has' : 'have'} begun to wear what ${to} wear: ${BADGES[e.what]?.(e.of) ?? 'something of theirs'}.`,
      );
    case 'gather':
      if (e.of) return up(`${by} began to gather ${{ full: 'under the full moon', new: 'when there is no moon', every: 'every night' }[e.what]}, for ${e.of}.`); // prettier-ignore
      return up(`${by} began to gather ${{ full: 'under the full moon', new: 'when there is no moon', every: 'every night' }[e.what]}.`); // prettier-ignore
    case 'gave up':
      return up(`${by} stopped believing in ${BEAST[e.what] ?? 'what they did at night'}.`);
    case 'broke': {
      const dread = BEAST[e.what] ? ` had lain awake for nights, listening for ${BEAST[e.what]}, and` : '',
        does = { ran: 'ran out into the dark', 'lay still': 'would not get up any more', struck: 'beat on whatever was within reach', shouted: 'shouted until it was light', hid: 'crept under a blanket and stayed there', wept: 'could not stop weeping', watched: 'stood staring at the trees and did not hear anybody', held: 'held on to somebody and would not let go' }[e.how]; // prettier-ignore
      return up(`${e.name} of ${to}${dread} ${does ?? 'could bear no more'}.`);
    }
    case 'ate the dead':
      return up(
        `${e.name} died of hunger in the snow, among ${by}, and was not buried. ${e.n} of them saw the thaw, and none of them says on what.`,
      );
    case 'left food':
      return up(
        `${by} came out of the wood to ${to} with baskets, ${e.n} loads of nuts, roots and dried meat, set them down by the well and went again.`,
      );
    case 'made a gift':
      return up(
        `${by} have left ${to} something to keep: ${{ garlands: 'garlands on the well and over every door', 'a painted post': 'a post by the road, painted all the way up', 'a bench': 'a bench under the tree, carved with leaves', 'a bed of flowers': 'a bed of flowers where the dung heap was' }[e.what] ?? e.what}.`,
      );
    case 'took the place':
      return up(
        `${by} walked into ${to} by day, ${e.n} of them, and stayed. They have put stakes round it, taller than the roofs.`,
      );
    case 'blood feast':
      return up(
        `There are fires inside the stakes at ${to}, and drums, and the gate stands open. ${up(by)} are feasting, and nobody asks on what.`,
      );
    case 'went to free':
      return up(`${e.n} men have marched for ${to}, to fetch out whoever is still alive inside the stakes.`);
    case 'gave themselves up':
      return up(
        `${e.n} men went in at the open gate of ${to} and it was shut behind them. ${up(by)} stood on the roofs with torches. The men laid down their arms.`,
      );
    case 'came home maimed':
      return up(`${e.n} men came back to ${to}, on carts and on foot. Not one of them has a right arm.`);
    case 'left the place':
      return up(`${by} are gone from ${to}, after ${e.n} days. The stakes are still standing.`);
    case 'stole food':
      return up(`${by} took food from ${to} in the night.`);
    case 'caught stealing':
      return up(`${e.name}, who lived in the forest, was caught stealing in ${by}.`);
    case 'came in from the wild':
      return up(
        `${e.name} came home to ${to} out of the forest${e.what === 'afraid' ? ', because the nights out there were too much' : ''}.`,
      );
    case 'held':
      return up(
        `in ${by} they caught ${e.name}, one of ${to}, in the barn, and did not know what to do next.`,
      );
    case 'let go':
      return up(`${by} let ${e.name} go back to ${to}. The fence is mended.`);
    case 'died out there':
      return up(`${e.name}, who lived with ${by}, lay in the forest and was not found in time.`);
    case 'brought back':
      return up(`${by} brought ${e.name} back to ${to}.`);
    case 'child returned':
      return up(`somebody from ${by} brought ${e.name}, a child who had strayed, back to ${to}.`);
    case 'child fetched':
      return up(`${by} came to ${to} at night to fetch a child, ${e.name}, and broke nothing.`);
    case 'child kept':
      return up(`${e.name}, a child of ${to}, is growing up in ${by}, in a bed.`);
    case 'friends':
      return up(`${e.name} of ${by} brought a child back to ${to}, and has gone out there ever since.`);
    case 'hides stolen':
      return up(`somebody from ${by} sold skins that belonged to ${to}.`);
    case 'driven off':
      return up(`${to} packed up and went, because of ${by}.`);
    case 'stood':
      return up(`people from ${to} went out with torches against ${by}, and came home again.`);
    case 'terms':
      return up(`${by} puts out grain for ${to} now, and nobody takes any.`);
    case 'scattered':
      return up(`there is nobody left of ${e.name}.`);
    case 'killed a bear':
      return up(`${by} killed a bear with their hands, and ${e.name ?? 'one of them'} wears it.${e.what ? ` ${e.what} will not look the same again.` : ''}`); // prettier-ignore
    // what somebody of theirs does alone at night (base/prowls.js), as the places know it
    case 'clawed':
      return up(`${e.name} of ${to} was found in the morning with the throat torn out.${e.looks?.includes('fours') ? ' There were the marks of hands on the ground, and no feet.' : ''}`); // prettier-ignore
    case 'mauled':
      return up(`something came for ${e.name} of ${to} in the night. There are three stripes across the ${e.what}, and they will stay there.`); // prettier-ignore
    case 'glimpsed':
      return up(`${e.name} of ${to} looked out in the night and saw something go over the wall.${e.looks?.length ? ` ${said(e.looks)}` : ''}`); // prettier-ignore
    case 'hit it':
      return up(`they sat up for it in ${to}, and ${e.name} hit it. It went down, and then it was gone.`);
    // a few things that stay the same thing (base/kept.js)
    case 'left to them':
      return up(`${piece(e)} that was ${e.of}’s is with ${me(e, name)} now.`);
    case 'still has it':
      return up(`${me(e, name)} still has ${piece(e)}. ${e.how === 'left' ? `${e.of} left it behind` : `It was from ${e.of}`}${e.gone ? `, and ${e.of} has been gone for a good while` : ''}.`); // prettier-ignore
    case 'would not sell it':
      return up(`${e.other} offered ${me(e, name)} coin for ${piece(e)}. It had been ${e.of}’s, and it is where it was.`); // prettier-ignore
    case 'sold it on':
      return up(`${me(e, name)} sold ${piece(e)} to ${e.other}${e.dear ? `. It had been ${e.dear}’s, and there was nothing in the house` : ''}.`); // prettier-ignore
    case 'knew it again':
      return up(`${e.name}${e.from === e.node ? '' : ` of ${name(e.from)}`} saw ${piece(e)} at ${e.of}’s in ${name(e.node)}, and knew it: ${e.own ? 'it had been their own' : `it had been ${e.whose}’s`}. ${WHENCE[e.how]?.(e) ?? `${e.name} did not say anything.`}`); // prettier-ignore
    // somebody is blamed for what another did, and what comes of that (base/evidence.js)
    case 'laid at their door':
      return up(`in ${to} they have counted, and put all of it down to ${e.name}: ${e.n === 1 ? 'one night' : `${e.n} nights`}${e.dead ? `, and ${e.dead === 1 ? 'one' : e.dead} dead` : ''}.`); // prettier-ignore
    case 'doubted it':
      return up(`${me(e, name)} ${you(e, 'say', 'says')} that it was not ${e.of}. ${DOUBTS[e.how]?.(e, e.by === 'you' ? 'You' : e.name) ?? DOUBTS.near(e, e.name)}`); // prettier-ignore
    case 'asked about it':
      return up(`${me(e, name)} went from door to door in ${to} and asked after ${e.of}. ${e.other ? `${e.other} knew something.` : 'Nobody had seen anything. They had a great deal to do that day.'}`); // prettier-ignore
    case 'kept it to themselves':
      return up(`${me(e, name)} ${you(e, 'know', 'knows')} that it was not ${e.of}, and ${{ dear: 'who it was, and has known them for a long time', fear: 'who it was, and bars the door now', rest: 'has decided that nobody has asked' }[e.how] ?? 'has not said so'}.`); // prettier-ignore
    case 'said it to their face':
      return up(`${me(e, name)} said to ${e.other === e.name ? `the other ${e.other}` : e.other} that it had been ${e.other} and not ${e.of}. ${{ owned: `${e.other} sat down.`, denied: `${e.other} asked who else had been told.`, wrong: `It had not been ${e.other} either.` }[e.did]}`); // prettier-ignore
    case 'owned up to it':
      return up(`${me(e, name)} said in ${to} that it had not been ${e.of}. ${e.by === 'you' ? 'You' : e.name} would know.`); // prettier-ignore
    case 'would not hear it':
      return up(`${me(e, name)} stood up in ${to} and said that it was not ${e.of}. They had settled that already.`); // prettier-ignore
    case 'their name was cleared':
      return up(`in ${to} they say now that it was not ${e.name}${OVER_IT[e.about]?.(e) ?? ''}. ${e.of ? `It was ${e.of}.` : 'Who it was, nobody can say.'}`); // prettier-ignore
    case 'it was a man':
      return up(`what came to ${to} at night lies dead, and it is a man. It is ${e.name}${e.from ? `, who left ${name(e.from)} for the forest` : ''}, with ${e.what} on a strip of leather round the hand.`); // prettier-ignore
    case 'made a claw':
      return up(`${e.name} of ${by} sat for three nights over ${e.what} and a strip of leather${e.how ? `, and thought of ${e.how}` : ''}. Now there is a claw.`); // prettier-ignore
    case 'took up the claw':
      return up(`${e.name} of ${by} has put on the claw that was ${e.other}’s.`);
    case 'drove off':
      return up(`${to} moved away in the night. They could hear ${by}.`);
    case 'split':
      return up(`${e.n} of ${by} went off to make a fire of their own.`);
    case 'wild one killed':
      return up(`${by} killed ${e.name}, who lived in the forest.`);
    case 'fed the wild':
      return up(`${by} brought food to ${to}.`);
    case 'taken in':
      return up(`${by} made room for ${to} at their fire.`);
    case 'left the wild':
      return up(`${by} went away from ${to}.`);
    case 'taken':
      return up(
        `${by} took ${name(e.node)} from ${to}${e.burnt ? `, and ${e.burnt > 1 ? `${e.burnt} houses` : 'a house'} burnt` : ''}.`,
      );
    case 'sacked':
      return up(`${by} got into ${to} and emptied its armoury.`);
    case 'went over':
      return up(
        `${name(e.by)} had enough of ${name(e.from)}${e.name ? ` and of ${e.name}` : ''}, and went over to ${to}.`,
      );
    case 'chased out':
      return up(`${to} drove off ${e.name}, ${{ quack: 'who had sold them a cure for everything', prophet: 'who had told them what the sky would do' }[e.what] ?? 'who had been there before'}.`); // prettier-ignore
    case 'false cure':
      return up(`${e.what === 'sick' ? `people in ${to} were ill of` : `they found out in ${to} what is in`} the cure that ${e.name} sells from a painted wagon.`); // prettier-ignore
    case 'foretold':
      return up(`${e.name} stood on a box in ${to} and foretold ${e.what === 'rain' ? 'rain, and it rained' : 'dry days, and they were dry'}.`); // prettier-ignore
    case 'stripped':
      return up(`${e.name}, who goes from village to village, was stopped on the road by ${by} and left with nothing but a shirt.`); // prettier-ignore
    // small things that come to one person (base/happens.js): said of any animal, thing or good by its name alone
    case 'befriended':
      return up(
        `${CREATURES[e.what].one} has taken to ${me(e, name)}, and ${you(e, 'have', 'has')} let it stay.`,
      );
    case 'on the road': {
      const s = toldOf(e, me(e, name), name, k => THINGS[k]?.one ?? 'something');
      return s && up(`${s}.`);
    }
    case 'odd':
      return up(`${whole(e, me(e, name))}.`);
    case 'raised the alarm':
      return up(`${e.of} came by night for ${GOODS[e.good].many}, and the ${e.what} of ${me(e, name)} woke the whole of ${name(e.node)}.`); // prettier-ignore
    case 'ate it':
      return up(`the ${e.what} that had taken to ${me(e, name)} was eaten there.`);
    case 'got a cat':
      return up(`${me(e, name)} got a cat, because of the ${e.what}.`);
    case 'rid of the mice':
      return up(`there are no ${e.what} any more at the house of ${me(e, name, false)}. There is a cat.`);
    case 'let them have it':
      return up(`${e.of} begged for a ${e.what} until ${me(e, name)} gave in${e.mice ? `, and the ${e.mice} are gone` : ''}.`); // prettier-ignore
    case 'came home with it':
      return up(`${me(e, name)} said no four times, and ${e.of} came home with a ${e.what} all the same${e.mice ? `. The ${e.mice} are gone` : ''}.`); // prettier-ignore
    case 'nicknamed':
      return up(`they call ${e.by === 'you' ? 'you' : `${e.name} of ${name(e.node)}`} ${e.called} now.`);
    case 'lost to the wolf':
      return up(`something had two of the sheep of ${e.of}, and in ${name(e.node)} they are looking at the wolf ${me(e, name, false)} brought up by hand.`); // prettier-ignore
    case 'ill luck':
      return up(`${e.of} of ${name(e.node)} fell off a roof, and says that it was the ${e.what} of ${me(e, name, false)}, looking.`); // prettier-ignore
    case 'went with the wolf':
      return up(`${me(e, name)} would not give the wolf up, and went to live in the wood with it.`);
    case 'let it go':
      return up(`${me(e, name)} took the ${e.what} out to the wood, and came back alone.`);
    case 'known by it':
      return up(`${me(e, name)} had ${THINGS[e.what].one} that was ${e.of}’s, and now they wonder in ${name(e.node)}.`); // prettier-ignore
    case 'got it back':
      return up(`${me(e, name)} found ${THINGS[e.what].one}, and asked until it was ${e.of}’s again.`);
    case 'came to light':
      return up(`${me(e, name)} found ${THINGS[e.what].one} and asked whose it was. It was ${e.of}’s, and now they know in ${name(e.node)} what became of ${e.of}.`); // prettier-ignore
    case 'given to their own':
      return up(
        `${me(e, name)} found ${THINGS[e.what].one} that had been ${e.of}’s, and took it to the family.`,
      );
    case 'taken for kin':
      return up(`${e.of} of ${name(e.to)} is certain that ${me(e, name)} ${you(e, 'are', 'is')} ${e.lost}, who went away.`); // prettier-ignore
    case 'left it to them':
      return up(`${e.of} is gone, and left ${e.n} coin to ${me(e, name)}, who ${you(e, 'were', 'was')} never ${e.lost} at all.`); // prettier-ignore
    case 'found out':
      return up(
        `${e.of} of ${name(e.to)} has found out that ${me(e, name)} ${you(e, 'are', 'is')} not ${e.lost}.`,
      );
    case 'grew like them':
      return up(`${e.of}, who does everything as ${me(e, name)} ${you(e, 'do', 'does')}, ${{ takes: 'has begun to take things', gives: 'has begun to give things away', kills: 'plays at killing people', hurts: 'hits people' }[e.what] ?? 'works all day now'}.`); // prettier-ignore
    case 'saying':
      return up(`in ${name(e.node)} they say now: “${e.say}”${e.name ? ` ${e.by === 'you' ? 'You' : e.name} said it first.` : ''}`); // prettier-ignore
    case 'saying at court':
      return up(`somebody said “${e.say}” in ${name(e.to)}, and at court they want to know who was meant.`);
    case 'planted':
      return up(`${me(e, name)} has planted ${GOODS[e.good].many}, after thinking about nothing else.`);
    case 'first crop':
      return up(
        `there are ${GOODS[e.good].many} in ${name(e.node)} now, that ${me(e, name, false)} planted.`,
      );
    case 'set out for it':
      return up(`${me(e, name)} dreamt of ${name(e.to)} and went to look for it.`);
    case 'came to it':
      return up(
        `${me(e, name)} came to ${name(e.to)}, which ${you(e, 'you had', 'they had')} only dreamt of.`,
      );
    case 'told a dream':
      return up(`${me(e, name)} dreams of ${name(e.to)} every night, and tells everybody.`);
    case 'lost their luck':
      return up(`${me(e, name)} has lost a stone that brought luck, and will not go out.`);
    case 'the best of it':
      return up(
        `${me(e, name)} made ${GOODS[e.good].many} such as nobody had ever eaten, and ${e.way} them.`,
      );
    case 'would not say how':
      return up(`${me(e, name)} made the best ${GOODS[e.good].many} there have ever been, and will not say how, and ${e.of} cannot sleep.`); // prettier-ignore
    case 'said whose':
      return up(`${me(e, name)} was asked to say whose ${GOODS[e.good].many} were the biggest in ${name(e.node)}, and said ${e.of}’s. ${e.other} has gone home.`); // prettier-ignore
    case 'gifts on the step':
      return up(`${me(e, name)} and ${e.of} of ${name(e.to)} leave each other small things on the step, and have never spoken.`); // prettier-ignore
    case 'no more on the step':
      return up(`there is nothing on the step of ${me(e, name)} any more. It was ${e.of} who left it there.`);
    case 'said it was them':
      return up(`there was a smell in ${name(e.node)}, and ${me(e, name)} said that it was ${e.of}.`);
    // the sea, and what comes inland from it (base/ports.js, carried.js, kitchens.js)
    case 'boat lost':
      return up(
        e.dead > 1
          ? `a boat from ${name(e.node)} did not come home. ${e.names.join(' and ')} were in it.`
          : e.dead
            ? `a boat from ${name(e.node)} went down. One of the two came ashore, and ${e.names[0]} did not.`
            : `a boat from ${name(e.node)} went down, and ${e.name} came ashore without it.`,
      );
    case 'boats kept in':
      return up(`it blew so hard that the boats of ${name(e.node)} stayed on the sand.`);
    case 'went out in it':
      return up(`${e.name} of ${name(e.node)} took the boat out into the storm${{ thin: ', because there was nothing in the house', dear: ', because fish is dear inland', owes: ', because there is a boat to pay for' }[e.what] ?? ''}.`); // prettier-ignore
    case 'nets empty':
      return up(`the nets of ${name(e.node)} come up empty, and nobody knows why.`);
    case 'salt ran out':
      return up(`there was no salt left in ${name(e.node)}${e.days > 2 ? ` after ${e.days} days without sun on the pans` : ''}, and the catch went back into the sea.`); // prettier-ignore
    case 'changed nets':
      return up(`${e.name} of ${name(e.node)} fishes with ${e.what} now: ${e.what === 'lines' ? 'fewer, and they keep better' : 'there is salt enough for a full net'}.`); // prettier-ignore
    case 'sat out the storm':
      return up(`the storm held up the cart from ${name(e.from)} ${e.to ? `to ${name(e.to)}` : 'on the road'}${e.what ? `, with ${GOODS[e.what].many} on it` : ''}.`); // prettier-ignore
    case 'came spoilt':
      return up(`the fish from ${name(e.from)} could be smelled before the cart was through the gate of ${name(e.node)}.`); // prettier-ignore
    case 'gone dear':
      return up(`there is hardly any ${e.what} to be had in ${name(e.node)}, and it costs ${e.coin} coin.`); // prettier-ignore
    case 'changed the pot':
      return up(`${e.name} ${e.house ? `at ${e.house}` : `of the tavern in ${name(e.node)}`} cooks ${POT[e.what] ?? e.what} now, and no ${e.of}.`); // prettier-ignore
    case 'word came':
      return up(
        e.who
          ? `the carter from ${name(e.from)} told ${e.of} of ${name(e.node)} that ${e.name} is drowned.`
          : `the carter from ${name(e.from)} told ${name(e.node)} about the boat ${e.dead ? 'that did not come home' : 'that was lost'}.`,
      );
    case 'stood by them':
      return up(`${e.of} of ${name(e.from)} sent ${e.n} coin to ${e.name} in ${name(e.node)}, to the house the drowned had left.`); // prettier-ignore
    case 'lent for a boat':
      return up(`${e.name} of ${name(e.node)} lent ${e.of} in ${name(e.to)} ${e.n} coin for a boat.`);
    case 'new boat':
      return up(`there is a new boat on the sand in ${name(e.node)}${e.name ? `, for ${e.name}` : ''}${e.of ? `, and ${e.of} has the coin for it to get back` : ''}.`); // prettier-ignore
    case 'home after all':
      return up(`${e.name} is back in ${name(e.node)}, after ${e.n > 150 ? `${Math.round(e.n / 96)} years` : e.n > 80 ? 'a year' : `${e.n} days`}${{ wild: ' in the wild', robber: ' with robbers', levy: ' under arms', homesick: ' away' }[e.what] ?? ''}.`); // prettier-ignore
    case 'set out for home':
      return up(`${e.name} left ${name(e.node)}, to go home to ${name(e.to)}.`);
    case 'was taken in':
      return up(`${e.of} took ${e.name} in again${{ debt: ', debt or no debt', harm: ', whatever those people had done there' }[e.what] ?? ''}.`); // prettier-ignore
    case 'had to say where':
      return up(`${e.of} wanted to hear from ${e.name} where they had been${{ debt: ', and who was to pay what they owed', harm: ', and what they had to do with those who came to rob' }[e.what] ?? ''}.`); // prettier-ignore
    case 'would not say where':
      return up(`${e.name} gave ${e.of} no answer.`);
    case 'was not wanted back':
      return up(`${e.of}, ${{ wed: `who was married to ${e.name}`, parent: 'a parent', child: 'a child', sibling: 'a brother or a sister' }[e.is] ?? 'of the same house'}, would not have ${e.name} back${{ debt: ', for what was left to pay', harm: ', for what was done here' }[e.what] ?? ''}.`); // prettier-ignore
    case 'went again':
      return up(`nobody in ${name(e.node)} wanted ${e.name}, and ${e.name} went away again.`);
    case 'others live there':
      return up(`${e.name} found the family of ${e.of} in what had been the house.`);
    case 'had their place again':
      return up(`${e.name} has the old place again in ${name(e.node)}${work(e)}.`);
    case 'found their place taken':
      return up(`${e.name} came back to ${name(e.node)}, and ${e.of} had the place${work(e)}.`);
    case 'found something to do':
      return up(
        `${e.name} has found something to do in ${name(e.node)}${work(e)}${e.of ? `, with ${e.of}` : ''}.`,
      );
    case 'was remembered':
      return up(
        `${e.of} had not forgotten what ${e.name} once did for them${e.n ? ', and brought bread' : ''}.`,
      );
    case 'was not forgiven':
      return up(
        `${e.of} told ${e.name} at the well that not everybody was glad to see them${e.what ? ', after what had been done there' : ''}.`,
      );
    case 'took the beast':
      return up(`${by} drove off ${e.name}, the ${e.what} of ${e.of} in ${name(e.node)}.`);
    case 'knew the robbers':
      return up(
        e.how === 'seen'
          ? `${e.of} of ${name(e.node)} had been awake, and knows that it was ${to} who came for ${e.name}.`
          : e.how === 'tracks'
            ? `${e.of} of ${name(e.node)} followed the tracks of ${e.name}, until there was smoke. It was ${to}.`
            : `${e.who} told ${e.of} of ${name(e.node)} who had sold ${e.name}. It was ${to}.`,
      );
    case 'let the robbers be':
      return up(`${e.of} of ${name(e.node)} knows who has the ${e.what}, and says that one should be glad it was only that.`); // prettier-ignore
    case 'told the guards':
      return up(`${e.of} of ${name(e.node)} went to the guards of ${name(e.side)} about ${e.name}, the ${e.what}, and named ${to}.`); // prettier-ignore
    case 'went for the beast':
      return up(`${e.names[0]} and ${e.n - 1} others set out from the farms round ${name(e.node)}, to fetch ${e.name}, the ${e.what} of ${e.of}, from ${to}.`); // prettier-ignore
    case 'came too late':
      return up(`The neighbours of ${e.of} found ${e.how === 'eaten' ? `the bones of ${e.name}` : e.how === 'sold' ? `the camp, and no ${e.what} in it` : 'cold ashes'}, and went home.`); // prettier-ignore
    case 'fetched the beast':
      return up(e.how === 'nobody' ? `Nobody was at the fire of ${to} but ${e.name}. The neighbours of ${e.of} untied her and went home.` : `The neighbours of ${e.of} took ${e.name}, the ${e.what}, back from ${to}.`); // prettier-ignore
    case 'was beaten off':
      return up(`${by} beat off the neighbours of ${e.of}, who had come for ${e.name}.`);
    case 'ate the beast':
      return up(`${by} killed and ate ${e.name}, the ${e.what}${e.of ? ` of ${e.of}` : ''}.`);
    case 'sold the beast on':
      return up(
        `${by} sold ${e.of} of ${name(e.node)} ${a(e.what)} for ${e.n} coins, and did not say whose ${e.name} had been.`,
      );
    case 'saw the beast again':
      return up(
        `${e.of} has heard where ${e.name} is: the ${e.what} stands with ${e.who} in ${name(e.node)}.`,
      );
    case 'the beast came home':
      return up(`${e.name}, the ${e.what} of ${e.of}, is back in ${name(e.node)}.`);
    case 'bought another':
      return up(`${e.of} of ${name(e.node)} gave ${e.n} coins for another ${e.what}.`);
    case 'asked their people':
      return up(`${e.of} of ${name(e.node)} knew ${e.who} among them, and went to ${e.name}, who is of the same house, about the ${e.what}.`); // prettier-ignore
    case 'made it good':
      return up(`${e.name} gave ${e.of} of ${name(e.node)} ${e.n === 1 ? 'a coin' : `${e.n} coins`} for the ${e.what} that ${e.who} had a hand in.`); // prettier-ignore
    case 'would not answer for them':
      return up(`${e.name} would not pay ${e.of} of ${name(e.node)} for what ${e.who} had done.`);
    // shops that outlive whoever works in them (shops.js, and street/rules.js by the same words)
    case 'took over the shop':
      return up(`${e.name} has the ${SHOP(e.what)} of ${e.of} in ${name(e.node)} now${{ child: ', as a child of the house', apprentice: ', and learned it there', partner: ', after years of working there side by side', spouse: ', and had been married to it all along', kin: ', being of the same family', buyer: ', and paid for it' }[e.as] ?? ''}${e.early ? '. It is too early for it, and there was nobody else' : ''}${e.how === 'retired' ? `. ${e.of} sits by the door` : ''}.`); // prettier-ignore
    case 'closed the shop':
      return up(`the ${SHOP(e.what)} of ${e.name} in ${name(e.node)} is shut${{ 'no custom': '. There was not enough to do for it', 'nothing to work with': '. There was nothing to be had to work with', nobody: '. There was nobody to go on with it', 'nobody could': '. Nobody who was left knew how it is done' }[e.for] ?? ''}.`); // prettier-ignore
    case 'opened a shop':
      return up(`${e.name} has opened ${a(SHOP(e.what))} in ${name(e.node)}${e.called ? `, at ${e.called}’s, as they still say` : ''}${e.was ? `, where there was ${a(SHOP(e.was))}` : ''}${e.years ? `. It had been shut for ${e.years === 1 ? 'a year' : `${e.years} years`}` : ''}.`); // prettier-ignore
    // children who have no door to go in by (astray.js), and what goes over the counter without a coin (base/cadgers.js)
    case 'out on the street': {
      const one = e.n === 1,
        l = one ? e.name : `${e.name} and ${e.n === 2 ? 'another' : `${e.n - 1} others`}`,
        at = name(e.node),
        again = e.again ? ' Again.' : '';
      return up(({
        full: `${l} ${one ? 'sleeps' : 'sleep'} behind the ovens in ${at} now. There was no bed left in the house for those who have nobody.`,
        ran: `${l} went out of a window of the house for those who have nobody in ${at}, and did not come back in by the door.`,
        bread: `there was not enough on the table, and ${l} in ${at} ${one ? 'was' : 'were'} told that they were big by now.`,
        road: `${l} came into ${at} along the road, by themselves, and ${one ? 'sleeps' : 'sleep'} under a stall on the market.`,
      }[e.for] ?? `${l} in ${at} ${one ? 'has' : 'have'} no door to go in by any more.`) + again); // prettier-ignore
    }
    case 'left at the door':
      return up(`somebody knocked at the house for those who have nobody in ${name(e.node)}, and was gone before it was opened. ${e.name} lay on the step.`); // prettier-ignore
    case 'given a bed': {
      const l = e.n > 1 ? `${e.name} and ${e.n === 2 ? 'another' : `${e.n - 1} others`}` : e.name,
        at = name(e.node);
      return up({
        judge: `${l} in ${at} ${e.n > 1 ? 'have' : 'has'} a bed in the house for those who have nobody, because the judge said so.`,
        bed: `a bed was free in the house for those who have nobody in ${at}, and it is ${l}’s now.`,
        let: `${e.of} in ${at} knew whose hand it had been, and looked at the hand. ${l} ${e.n > 1 ? 'eat' : 'eats'} at ${e.of}’s table now.`,
        kin: `${e.of} in ${at} has a roof now, and ${l} under it.`,
        home: `there is bread at ${e.of}’s in ${at} again, and ${l} ${e.n > 1 ? 'are' : 'is'} back at the table.`,
        you: `${l} in ${at} ${e.n > 1 ? 'have' : 'has'} a bed in the house for those who have nobody. Somebody on foot brought them to the door.`,
      }[e.for] ?? `${e.of} in ${at} had walked past ${l} every day for a year, and one day did not.`); // prettier-ignore
    }
    // and those who pay them to look and listen (smallears.js)
    case 'has children in pay':
      return up(`there are children in ${name(e.node)} who have coin and do not say whose.`);
    case 'pays the street children':
      return up(e.for === 'grown' ? `${e.name} slept behind the ovens in ${name(e.node)} as a child, and has coin now. The children who sleep there bring ${e.name} what they hear.` : `${e.name}, who keeps the ruler’s door in ${name(e.node)}, pays the children in the street to say who else goes where.`); // prettier-ignore
    case 'pays them no longer':
      return up(`nobody comes any more to pay the children of ${name(e.node)} for what they have heard. It was ${e.name} who did${e.years > 0 ? `, for ${e.years === 1 ? 'a year' : `${e.years} years`}` : ''}.`); // prettier-ignore
    case 'sung in the streets':
      return up(`the children of ${name(e.node)} had a new song, and ${e.name}, the ${e.what}, was in it, with what had been taken, to the coin: ${e.n}.`); // prettier-ignore
    case 'emptied by night':
      return up(`the house of ${e.name}, the ${e.what} in ${name(e.node)}, was ${e.n} in coin lighter one morning. No door had been opened. There is a window over the larder, and nobody had ever thought that it was big enough for anybody.`); // prettier-ignore
    case 'paid to keep it quiet':
      return up(`${e.name} in ${name(e.node)} gave somebody ${e.n} in coin, and was not asked for what.`);
    case 'child was caught at it':
      return up(`${e.name} was found in ${name(e.node)} where no child ought to have been${e.of ? `, and ${e.of} was the reason` : ''}. ${e.says ? `Before anybody had asked twice ${e.name} had said who it was for: ${e.says}` : `${e.name} did not say who it was for`}.`); // prettier-ignore
    case 'a child came back':
      return up(
        `${e.name} had something to tell in ${name(e.node)}, and told it to whoever had paid for it.`,
      );
    case 'put to a trade':
      return up(`${e.name} is with ${e.of} the ${e.what === 'stall' ? 'stallkeeper' : e.what} in ${name(e.node)} now, to learn it. ${{ judge: 'The judge said so', you: 'Somebody on foot had put in a word' }[e.for] ?? `${e.of} had seen them stand at the same corner every day`}.`); // prettier-ignore
    case 'found a room':
      return up(`${e.name} in ${name(e.node)} has work, and has taken a room for ${e.n > 1 ? `all ${e.n} of them` : 'themselves'}.${e.years > 0 ? ` It has been ${e.years === 1 ? 'a year' : `${e.years} years`}.` : ''}`); // prettier-ignore
    case 'threw in together':
      return up(`${e.name} and ${e.of} and those who go about with them share one oven wall in ${name(e.node)}. There are ${e.n} of them.`); // prettier-ignore
    case 'knew nothing else':
      return up(`${e.name} in ${name(e.node)} is grown up now, and has never learned anything that one does by day.`); // prettier-ignore
    // those who go about with the same cloth on (crews.js)
    case 'wore the same cloth':
      return up(`${e.n} of them stand at one corner on the ${e.what} of ${name(e.node)}, and all ${e.n} have the same cloth ${{ sleeve: 'round the arm', wrist: 'round the wrist', brow: 'round the head', neck: 'round the neck' }[e.cloth]}. They are ${e.crew} now, and ${e.name} speaks for them.`); // prettier-ignore
    case 'speaks for them now':
      return up(`${e.name} speaks for ${e.crew} in ${name(e.node)} now.`);
    case 'took off the cloth':
      return up(`there are no ${e.crew.replace(/^the /, '')} on the ${e.what} of ${name(e.node)} any more${e.years ? `, after ${e.years === 1 ? 'a year' : `${e.years} years`}` : ''}. ${e.name} uses the cloth for the windows.`); // prettier-ignore
    case 'broke the shutters':
      return up(`${e.name} of ${e.crew} asked ${e.of} in ${name(e.node)} for a little something, so that nothing would happen to the shop. ${e.of} asked what could happen to it, and was shown.`); // prettier-ignore
    case 'came to an understanding':
      return up(`${e.name} of ${e.crew} in ${name(e.node)} went out of the gate on foot and came to an understanding with ${e.of}.`); // prettier-ignore
    case 'told them which cart':
      return up(`somebody of ${e.crew} in ${name(e.node)} told ${e.of} which cart, and when.`);
    case 'sacks by night':
      return up(`${e.n} sacks that ${e.of} had taken off a cart went into ${name(e.node)} by night, and under a stair of ${e.crew}.`); // prettier-ignore
    case 'sold it dear':
      return up(
        `there was no bread to be had in ${name(e.node)}, and then there was some, at ${e.crew}’s price.`,
      );
    case 'bread in the quarter':
      return up(`${e.crew} gave out bread on the ${e.what} of ${name(e.node)}. ${e.name} carried it up the stairs to those who could not come down. Nobody asked where it was from.`); // prettier-ignore
    case 'paid for the music':
      return up(`there was music on the ${e.what} of ${name(e.node)} until late, and meat. ${up(e.crew)} had paid for it.`); // prettier-ignore
    case 'took from their street':
      return up(`${e.crew} have begun to ask for coin in the shops on the ${e.what} of ${name(e.node)}, where ${e.other} stand. ${e.of} of ${e.other} has heard of it.`); // prettier-ignore
    case 'would not step aside':
      return up(`${e.name} of ${e.crew} and ${e.of} of ${e.other} met in a street in ${name(e.node)}. It was over ${e.what}. It will be over something else the next time.`); // prettier-ignore
    case 'fought in the street':
      return up(`${e.crew} and ${e.other} fought in the street on the ${e.what} of ${name(e.node)}, ${e.n} of them. ${e.even ? 'Nobody can say who won' : `${up(e.crew)} say that they won, and nobody of ${e.other} was there to say otherwise`}.${e.dead ? ` ${e.of} did not get up.` : ''}`); // prettier-ignore
    case 'went over to them':
      return up(`those who were left of ${e.other} in ${name(e.node)} wear the cloth of ${e.crew} now.`);
    case 'shook hands on it':
      return up(`${e.name} of ${e.crew} and ${e.of} of ${e.other} in ${name(e.node)} shook hands on it. Two mothers had insisted.`); // prettier-ignore
    case 'took the coin':
      return up(`${e.of} gave ${e.name} of ${e.crew} in ${name(e.node)} ${e.n} coins, and a name${e.as ? `, and wanted ${e.as} to be thanked for it` : ''}.`); // prettier-ignore
    case 'put on the cloth':
      return up(`somebody on foot has the cloth of ${e.crew} in ${name(e.node)} on now. ${e.of} tied it, twice, because the first time it was crooked.`); // prettier-ignore
    case 'gave back the cloth':
      return up(e.thrown ? `${e.of} asked somebody on foot for the cloth of ${e.crew} in ${name(e.node)} back. It was not asked nicely.` : `somebody on foot gave the cloth of ${e.crew} in ${name(e.node)} back to ${e.of}, folded.`); // prettier-ignore
    case 'waited in the dark':
      return up(`${e.n} people waited in the dark for ${e.of} of the house of ${e.house} in ${name(e.node)}. ${SEEN(e)}`); // prettier-ignore
    case 'set it on fire':
      return up(`a house that belongs to ${e.house}’s people in ${name(e.node)} burnt by night, and had not been lit from inside. ${SEEN(e)}`); // prettier-ignore
    case 'stirred the street':
      return up(`somebody had told the people on the market of ${name(e.node)} what is in the cellar of the house of ${e.house}. ${SEEN(e)}`); // prettier-ignore
    case 'it had been the others':
      return up(`${e.name} of ${e.crew} in ${name(e.node)} said after the fourth mug what ${e.crew} had done with ${e.other}’s cloth on${e.house ? `, and that the house of ${e.house} had paid for it` : ''}.`); // prettier-ignore
    case 'nobody had seen them':
      return up(`the guard went from door to door on the ${e.what} of ${name(e.node)} and asked after ${e.crew}. Nobody had ever heard of them. ${e.of} was offered soup.`); // prettier-ignore
    case 'fetched from their beds':
      return up(`the guard fetched ${e.name}${e.n > 1 ? ` and ${e.n - 1 === 1 ? 'another' : `${e.n - 1} others`}` : ''} of ${e.crew} from their beds in ${name(e.node)}, and put them out at the gate.`); // prettier-ignore
    case 'the slate was full':
      return up(`${e.of} in ${name(e.node)} wiped ${e.n === 1 ? 'one mug' : `${e.n} mugs`} of ${e.name}’s off the slate, and wrote it in a book instead.`); // prettier-ignore
    case 'their beer is free':
      return up(`${e.name} has a stool in the tavern in ${name(e.node)}, and does not pay for the beer. It is because of ${ACT[e.what] ?? 'what they can do'}.`); // prettier-ignore
    case 'took over the boat':
      return up(`${e.name} in ${name(e.node)} looks after ${e.of ? `the boat of ${e.of}, who is away` : 'a boat that nobody had any more'}${e.what ? ', or what the sea has left of it' : ''}.`); // prettier-ignore
    case 'left with the debt':
      return up(`${e.of} is gone from ${name(e.node)}, and the ${e.n} coin${e.n === 1 ? '' : 's'} that the boat cost ${e.n === 1 ? 'is' : 'are'} for ${e.name} to pay.`); // prettier-ignore
    case 'paid back':
      return up(`${e.name ?? 'somebody'} in ${name(e.to)} has paid ${e.of} back for the boat, all of it.`);
    case 'never paid back':
      return up(`${e.of} of ${name(e.node)} will not see the ${e.n} coin again that went into a boat in ${name(e.to)}.`); // prettier-ignore
    case 'took an oar':
      return up(`${e.name} has taken the empty place in a boat in ${name(e.node)}${e.from ? `, and is from ${name(e.from)}` : ''}.`); // prettier-ignore
    case 'took a place':
      return up(`${e.name} works on the quay in ${name(e.node)} now${e.from ? `, and is from ${name(e.from)}` : ''}.`); // prettier-ignore
    case 'went to the sea':
      return up(`${e.name} left the gates of ${name(e.node)} for ${name(e.to)}, where a pair of hands was missing.`); // prettier-ignore
    case 'left the sea':
      return up(`${e.name} ${e.n > 1 ? 'and the whole house have' : 'has'} left ${name(e.node)}: the sea does not feed them any more.`); // prettier-ignore
    case 'came to live':
      return up(`${e.name} ${e.n > 1 ? `and ${e.n - 1} more have` : 'has'} come from ${name(e.from)} to live in ${name(e.node)}.`); // prettier-ignore
    // small things that happen to what is in a larder (base/befalls.js), and asks about them (base/needs.js): said of any good by its entry alone
    default:
      if (e.kind === 'owned to it' && !GOODS[e.what]) return up(`${e.name} owned that it was ${e.name} who had ${goods(e)}, and not ${e.of}.`); // prettier-ignore
      return GOODS[e.what] ? larder(e, name, up) : up(`${e.kind}.`);
  }
}
// The one it came to: 'Hild of Oxlow', or 'Hild' where the place is said anyway.
const me = (e, name, at = true) => (e.by === 'you' ? 'you' : at ? `${e.name} of ${name(e.node)}` : e.name),
  you = (e, a, b) => (e.by === 'you' ? a : b);
// One of the few things that stay the same thing, and what whoever has it answers when they are asked where it is from: what they know, which is not much.
const piece = e => (e.called ? `${e.called}, which is a sword,` : ((THINGS[e.what] ?? KEPT[e.what])?.one ?? 'something')), // prettier-ignore
  WHENCE = {
    given: e => `It had been a present, said ${e.of}.`,
    left: e => `${e.of} had it from somebody who is dead, and had never asked.`,
    sold: e => `${e.of} had paid for it, and knew no more than that.`,
    found: e => `${e.of} had found it, and had wondered.`,
    'brought back': e => `Somebody had brought it, said ${e.of}.`,
    'nobody knows': e => `${e.of} could not say where it was from.`,
  };
// What makes somebody think that it was not the one who was blamed, and what it had been about.
const DOUBTS = {
    again: e => (e.n > 1 ? `It has come again since, ${e.n} times.` : 'It has come again since.'),
    hit: (e, who) => `${who} struck it once and ${who === 'You' ? 'know' : 'knows'} where, and ${e.of} had no such mark.`,
    saw: (e, who) => `${who} saw who it was.`,
    near: (e, who) => `${who} stood near enough to see their face when they were asked.`,
    told: () => 'Somebody said so who ought to know.',
    asked: () => 'They have gone about and asked.',
  },
  OVER_IT = { rope: e => `, who was hanged over the ${e.good}`, verdict: e => `, over the ${e.good}`, blame: e => ` who had the ${e.good}`, claw: () => ' who came at night, or not every time' }; // prettier-ignore
const of = (e, name, k = 'node') => `${e.name} of ${name(e[k])}`;
function larder(e, name, up) {
  const many = GOODS[e.what].many,
    them = some(e.what, e.n ?? 2),
    at = name(e.node),
    you = e.by === 'you';
  switch (e.kind) {
    case 'helped themselves':
      return up(`${of(e, name, 'to')} took ${them} from ${at}${e.quiet ? ', and nobody saw' : ''}.`);
    case 'gave away':
      return up(
        e.carry
          ? `${of(e, name)} set aside ${them} for ${name(e.to)}, where they had none.`
          : e.quiet
            ? `${of(e, name)} left ${them} at a door in ${name(e.to)}, and told nobody at home.`
            : `${of(e, name)} gave ${them} to ${name(e.to)}, where they had none.`,
      );
    case 'went off':
      return up(`${them} went off in ${at}, where there were more than anybody could eat.`);
    case 'got at':
      return up(
        `${e.by === 'boar' ? 'the boar came out of the wood and' : 'a goat got out and'} got at the ${many} in ${at}.`,
      );
    case 'bought up':
      return up(`${of(e, name, 'to')} bought up the last ${many} in ${at}${e.of ? `, that ${e.of} had meant to have` : ''}.`); // prettier-ignore
    case 'blamed for it':
      return up(`${e.of} of ${at} says that ${e.name} of ${name(e.to)} took the ${many}.`);
    case 'owned to it':
      return up(`${e.name} owned that ${e.gift ? `the ${many} were a gift` : `it was ${e.name} who took the ${many}`}, and not ${e.of}.`); // prettier-ignore
    case 'fetched elsewhere':
      return up(`${of(e, name)} walked to ${name(e.to)} for ${them}, since nobody had brought any.`);
    case 'ask over': {
      const who = `${e.name} of ${at}`;
      return up(
        {
          helped: you ? `you helped ${who} with ${them}.` : `${who} was helped with ${them}.`,
          refused: `you would not help ${who} with ${them}.`,
          kept: `you kept the ${many} that ${who} had given you.`,
          'sold on': `you sold the ${many} that ${who} had given you, somewhere else.`,
          told:
            e.dir === 'hush'
              ? `you told on ${who}, over the ${many}.`
              : `you told ${who} who had the ${many}.`,
          other: `${e.of ?? 'a neighbour'} saw to it for ${who}: ${them}.`,
        }[e.how] ?? `${who} asked about ${many}.`,
      );
    }
    default:
      return up(`${e.kind}.`);
  }
}
