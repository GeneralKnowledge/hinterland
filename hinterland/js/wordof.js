// What becomes known beyond the place where it happened, of somebody who has a name. The streets of the cities (street/rules.js) and the two villages (lives/) write
// down everything for themselves, down to who emptied which pit; only what people would still tell on the road goes from there into the one book of the whole
// land (base/ledger.js), as { kind: 'word of', did, name, other, of, to: the place, soul: who it is, under which name residents.js knows them,
// src: the number of the event in the book it comes from }.
// told.js puts it into words by TALES, and whoever meets a carter or sits in an inn may hear it.
import { WAYS } from 'base/faraway.js';
const CRAFT = { weaver: 'a weaver’s shop', cobbler: 'a cobbler’s shop', potter: 'a pottery', chandler: 'a candle maker’s shop', cooper: 'a cooper’s yard' }; // prettier-ignore
// What somebody stood before a judge for, where it was not that something had gone.
export const OVER = { defaulted: 'a debt', ring: 'a death in the pit', cheated: 'false dice', affair: 'a love affair', shutup: 'somebody who had been shut in', struck: 'a blow', forged: 'a false paper', bribed: 'a bribe', boughtvote: 'votes that were paid for' }; // prettier-ignore
export const TALES = {
  door: (e, at) => `${e.name} has opened ${CRAFT[e.of] ?? 'a shop'} in ${at}, after years of sweeping up behind ${e.other}.`, // prettier-ignore
  heir: (e, at) => `${e.name} came to ${CRAFT[e.of] ?? 'a workshop'} in ${at} as a child, to sweep. The master is dead, and now it is theirs.`, // prettier-ignore
  kin: (e, at) => `${e.other} died in ${at} without anybody, or so they thought. Then ${e.name} came, and had the key within the hour.`, // prettier-ignore
  ran: (e, at) => `${e.name} was learning with ${e.other} in ${at}, and has run away. Nobody knows where to.`,
  along: (e, at) => `${e.name} has left ${at}, with a trade learned and no house to be had. Whoever needs one who knows it should look on the road.`, // prettier-ignore
  owned: (e, at) => `${e.other} stood before the judge of ${at} for something ${e.name} had done, and ${e.name} went there and said so.`, // prettier-ignore
  banished: (e, at) => `${e.name} was sent away from ${at}${e.of ? `, for ${e.of}` : ''}, and nobody there may give them a fire.`, // prettier-ignore
  pardoned: (e, at) => `${e.name}, who was sent away from ${at}, has been let back in.`,
  // from the record house and the hall (street/offices.js)
  copy: (e, at) => `${{ page: `a page was missing in the record house of ${at}, and it was ${e.name}’s`, note: `in the book of ${at} ${e.other} owed ${e.name} more than was ever lent`, deed: `the record house of ${at} said that ${e.other}’s house was ${e.name}’s` }[e.of]}. Then somebody found the copy.`, // prettier-ignore
  stoodup: (e, at) => `they had the wrong one before the judge of ${at}, and ${e.name} stood up and said that it was ${e.other}.`, // prettier-ignore
  mercy: (e, at) =>
    `in ${at} nobody may be put out over the rent for a while. ${e.name} asked for it in the hall.`,
  store: (e, at) => `${e.name} stood up in the hall of ${at}, and the city’s store was opened for whoever had nothing.`, // prettier-ignore
  // the house with the red lantern (street/bawdy.js)
  lantern: (e, at) => `there is a red lantern over a door in ${at} now. ${e.name} keeps the house, and it has the best dresses in the city.`, // prettier-ignore
  dark: (e, at) => `they held up their hands in the hall of ${at}, and the red lantern had to come down.`,
  // what goes on between the people of a street (street/stories.js)
  spoke: (e, at) => `${e.of} stood in the square of ${at} for something ${e.other} had done, until ${e.name} said so in front of everybody.`, // prettier-ignore
  confessed: (e, at) => `${e.of} stood in the square of ${at}, and ${e.name} came forward before everybody and said: it was me.`, // prettier-ignore
  searched: (e, at) =>
    `in ${at} ${e.name} sent armed men from house to house, and it began with ${e.other}’s.`,
  shut: (e, at) => `${e.name} was missing in ${at}, and they found them shut in, in the house of ${e.other}.`,
  escaped: (e, at) => `${e.name} of ${at} was carried off, and got away again alone. ${e.name} says so.`,
  eye: (e, at) => `${e.name} lost an eye in the square of ${at}, by something ${e.other} threw.`,
  knew: (e, at) => `${e.name} saw a ${e.of} in ${at}, in the hands of ${e.other}, and knew whose it was.`,
  leads: (e, at) => `they listen to ${e.name} now, in ${at}.`,
  // where a great house owns the land (lives/lords.js)
  hands: (e, at) => `${e.name} of ${at} could not pay the lord, and now the whole house is the lord’s. They wear the sleeves.`, // prettier-ignore
  freed: (e, at) => `${e.other ? `${e.other} paid for ${e.name}` : `${e.name} has worked it off`} in ${at}, and the whole house belongs to itself again.`, // prettier-ignore
  // of those who come from far lands (lives/afar.js)
  camefar: (e, at) => `somebody has come to ${at} alone, from ${e.of}, they say. ${e.name} is the name, or what they make of it there.`, // prettier-ignore
  school: (e, at) => `there is somebody in ${at}, ${e.name}, who teaches ${e.of}. Nobody here had ever seen it, and now half the young ones go.`, // prettier-ignore
  nowelcome: (e, at) => `${e.name}, who had come from so far, has left ${at} again. They did not make it easy there.`, // prettier-ignore
};
const STREET = {
    'opened their own door': (e, n) => ({ did: 'door', who: e.by, other: n(e.to), of: e.what }),
    'took over the workshop': e => ({ did: 'heir', who: e.by, of: e.what }),
    inherited: e => ({ did: 'kin', who: e.by, other: e.name }),
    'ran away': (e, n) => ({ did: 'ran', who: e.by, name: e.name, other: n(e.to), of: e.what }),
    'took the trade along': e => ({ did: 'along', who: e.by, name: e.name, of: e.what }),
    'found the copy': (e, n) => (e.what === 'page' || n(e.to) ? { did: 'copy', who: e.by, other: n(e.to), of: e.what } : null), // prettier-ignore
    'spoke up': (e, n) => (e.what === 'not them' && e.name ? { did: 'stoodup', who: e.by, name: n(e.by), other: e.name } : null), // prettier-ignore
    decided: e => ({ rent: { did: 'mercy', who: e.by }, bread: { did: 'store', who: e.by } })[e.what],
    'lit the red lantern': e => ({ did: 'lantern', who: e.by }),
    'put out the red lantern': e => (e.what === 'the hall' && e.by !== null ? { did: 'dark', who: e.by } : null), // prettier-ignore
    'owned up': (e, n) => ({ did: 'owned', who: e.by, other: n(e.to), of: e.what }),
  },
  VILLAGE = {
    banished: e => ({ did: 'banished', who: e.to, of: { theft: 'stealing', struck: 'striking people', killed: 'a death', defaulted: 'what was owed' }[e.more?.for] }), // prettier-ignore
    pardoned: e => ({ did: 'pardoned', who: e.to }),
    leader: e => ({ did: 'leads', who: e.by }),
    gavehands: e => ({ did: 'hands', who: e.to }),
    boughtfree: (e, n) => ({ did: 'freed', who: e.to, other: n(e.by) ?? 'somebody' }),
    workedoff: e => ({ did: 'freed', who: e.by }),
    camefar: e => ({ did: 'camefar', who: e.by, of: e.more.said }),
    openedschool: e => ({ did: 'school', who: e.by, of: WAYS[e.what].art }),
    wentoff: e => (e.what === 'nowelcome' ? { did: 'nowelcome', who: e.by } : null),
  };
// Of all that happens between the people of a street the road hears only what happened in front of everybody, or what was worth a good deal.
const FINE = ['gold cup', 'silver candlestick', 'ring'],
  STORIES = {
    spokeup: (e, n) => ({ did: 'spoke', who: e.by, other: n(e.to), of: n(e.who[0]) }),
    brokeseal: (e, n) => ({ did: 'spoke', who: e.by, other: n(e.to), of: n(e.who[0]) }),
    confessed: (e, n) => ({ did: 'confessed', who: e.by, of: n(e.to) }),
    sentmen: (e, n) => ({ did: 'searched', who: e.by, other: n(e.to) }),
    foundher: (e, n) => (e.more?.guilty && e.who[0] ? { did: 'shut', who: e.to, other: n(e.who[0]) } : null),
    escaped: e => ({ did: 'escaped', who: e.by }),
    losteye: (e, n) => ({ did: 'eye', who: e.by, other: n(e.to) }),
    knewagain: (e, n) =>
      FINE.includes(e.what) ? { did: 'knew', who: e.by, other: n(e.to), of: e.what } : null,
  };
// e: an event as either of them has it; name(id): what somebody there is called; id(who): their name in residents.js; node: of the trade net.
// src is the number of the event in its own book. Where what it came of (its why) went out on the road too, the word names that word: the same
// book, so the same street, or either of the two villages, which keep one.
const book = node => (/^wood:/.test(node) ? 'wood' : node);
function word(table, trade, node, e, name, id) {
  const o = table[e.kind]?.(e, name);
  if (!o || !trade?.node?.[node]) return null;
  const { who, ...more } = o,
    called = more.name ?? name(who),
    of = [].concat(e.why ?? []),
    before = of.length && trade.ledger ? trade.ledger.deeds({ kind: 'word of' }, 60).filter(d => of.includes(d.src) && book(d.to) === book(node)) : []; // prettier-ignore
  return called ? trade.note('word of', trade.node[node], { w: 1, ...more, name: called, to: node, soul: id(who), src: e.id, why: before.length ? before.map(d => d.id) : undefined }) : null; // prettier-ignore
}
export const ofStreet = (...a) => word(STREET, ...a);
export const ofStories = (...a) => word(STORIES, ...a);
export const ofVillage = (...a) => word(VILLAGE, ...a);
