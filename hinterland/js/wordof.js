// What becomes known beyond the place where it happened, of somebody who has a name. The streets of the cities (street/rules.js) and the two villages (lives/) write
// down everything for themselves, down to who emptied which pit; only what people would still tell on the road goes from there into the one book of the whole
// land (base/ledger.js), as { kind: 'word of', did, name, other, of, to: the place, id: who it is, under which name residents.js knows them }.
// told.js puts it into words by TALES, and whoever meets a carter or sits in an inn may hear it.
const CRAFT = { weaver: 'a weaver’s shop', cobbler: 'a cobbler’s shop', potter: 'a pottery', chandler: 'a candle maker’s shop', cooper: 'a cooper’s yard' }; // prettier-ignore
export const TALES = {
  door: (e, at) => `${e.name} has opened ${CRAFT[e.of] ?? 'a shop'} in ${at}, after years of sweeping up behind ${e.other}.`, // prettier-ignore
  heir: (e, at) => `${e.name} came to ${CRAFT[e.of] ?? 'a workshop'} in ${at} as a child, to sweep. The master is dead, and now it is theirs.`, // prettier-ignore
  kin: (e, at) => `${e.other} died in ${at} without anybody, or so they thought. Then ${e.name} came, and had the key within the hour.`, // prettier-ignore
  ran: (e, at) => `${e.name} was learning with ${e.other} in ${at}, and has run away. Nobody knows where to.`,
  along: (e, at) => `${e.name} has left ${at}, with a trade learned and no house to be had. Whoever needs one who knows it should look on the road.`, // prettier-ignore
  owned: (e, at) => `${e.other} stood before the judge of ${at} for something ${e.name} had done, and ${e.name} went there and said so.`, // prettier-ignore
  banished: (e, at) => `${e.name} was sent away from ${at}${e.of ? `, for ${e.of}` : ''}, and nobody there may give them a fire.`, // prettier-ignore
  pardoned: (e, at) => `${e.name}, who was sent away from ${at}, has been let back in.`,
  leads: (e, at) => `they listen to ${e.name} now, in ${at}.`,
};
const STREET = {
    'opened their own door': (e, n) => ({ did: 'door', who: e.by, other: n(e.to), of: e.what }),
    'took over the workshop': e => ({ did: 'heir', who: e.by, of: e.what }),
    inherited: e => ({ did: 'kin', who: e.by, other: e.name }),
    'ran away': (e, n) => ({ did: 'ran', who: e.by, name: e.name, other: n(e.to), of: e.what }),
    'took the trade along': e => ({ did: 'along', who: e.by, name: e.name, of: e.what }),
    'owned up': (e, n) => ({ did: 'owned', who: e.by, other: n(e.to), of: e.what }),
  },
  VILLAGE = {
    banished: e => ({ did: 'banished', who: e.to, of: { theft: 'stealing', struck: 'striking people', killed: 'a death', defaulted: 'what was owed' }[e.more?.for] }), // prettier-ignore
    pardoned: e => ({ did: 'pardoned', who: e.to }),
    leader: e => ({ did: 'leads', who: e.by }),
  };
// e: an event as either of them has it; name(id): what somebody there is called; id(who): their name in residents.js; node: of the trade net.
function word(table, trade, node, e, name, id) {
  const o = table[e.kind]?.(e, name);
  if (!o || !trade?.node?.[node]) return null;
  const { who, ...more } = o,
    called = more.name ?? name(who);
  return called ? trade.note('word of', trade.node[node], { w: 1, ...more, name: called, to: node, id: id(who) }) : null; // prettier-ignore
}
export const ofStreet = (...a) => word(STREET, ...a);
export const ofVillage = (...a) => word(VILLAGE, ...a);
