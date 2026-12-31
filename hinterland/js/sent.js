// Whoever comes to the traveller's fire because of what is told of them (base/tales.js). No rule here knows the traveller: a place within two days' walk
// tells of something done by somebody on foot, and one of those who live there goes to look at who lights a fire out here. What they know is what is told
// where they live: the number as it has grown, the name the place has given to whoever it was. Only the one sent from the seat of a side has it by bird,
// and so as it was. Who comes depends on how it was done (manner), and from how far on how many places tell of it:
//   thankful  somebody left bread or brought something back         hooded  somebody robs and harms nobody
//   seeker    somebody kills, or robs and leaves the dead           envoy   a city has a name for them, or it is told in four places
//   sent(trade, x, z, day, seen) => [{ p, id, sort, from, place, tale, as, far, near }] as evening.js wants them; seen: the deeds somebody has come for already
//   SENT[sort]: { called, comes, tells(o, say, book: the ledger), whither(o), left: [what it does to (bag, kit, book, o), what is found in the morning] }
import { manner } from 'base/tales.js';
import { YEAR } from 'base/world.js';
import { hash } from 'base/random.js';
import { told, because } from './told.js';

const { hypot, floor } = Math,
  REACH = 6000,
  SORT = {
    gives: 'thankful',
    softly: 'hooded',
    bynight: 'hooded',
    bloody: 'seeker',
    kills: 'seeker',
    hurts: 'seeker',
    thing: 'seeker',
  },
  low = s => s[0].toLowerCase() + s.slice(1);

export function sent(trade, x, z, day, seen = []) {
  const { tales } = trade,
    l = [];
  if (!tales?.on) return l;
  // in how many places anything of the kind is told
  const far = trade.set.nodes.filter(n => tales.heard(n.id, { by: 'you' }).some(manner)).length;
  for (const n of trade.set.nodes) {
    const d = hypot(n.x - x, n.z - z);
    if (d > REACH) continue;
    const tale = tales
      .heard(n.id, { by: 'you', since: day - YEAR })
      .find(t => manner(t) && !seen.includes(t.id));
    if (!tale) continue;
    const way = manner(tale),
      seat = trade.sides.some(s => trade.set.sides[s].seat === n.id),
      sort = seat && SORT[way] !== 'seeker' && (tale.as || far >= 4) ? 'envoy' : SORT[way],
      [A, B] = trade.set.names,
      // one of those who live there, if anybody there has a name; or somebody who has one from now on
      q = trade.residents.any(n.id, hash(tale.id, floor(day), 4471)) ?? { name: A[floor(hash(tale.id, 4474) * A.length)] + B[floor(hash(tale.id, 4475) * B.length)] }; // prettier-ignore
    const id = 'sent:' + tale.id,
      p = { id: 970000 + tale.id, name: q.name, sex: q.sex ?? (hash(tale.id, 4472) > 0.5 ? 1 : 0), folk: 'alone', job: sort === 'seeker' ? 'soldier' : sort === 'envoy' ? 'pedlar' : 'exile', home: null, health: 1, bold: 0.5, born: -(22 + floor(30 * hash(tale.id, 4473))), grudge: {}, parents: [], dye: sort === 'hooded' ? 0 : 5, seat: 'sent/' + tale.id }; // prettier-ignore
    l.push({ p, id, sort, from: n, place: n.name, tale, as: tale.as, far, near: 0.1 + d / REACH / 4 });
  }
  return l;
}
// The deed as it is told where they come from, said to the one who did it.
// book: the ledger, for what it came of, if anybody there knows that
const heard = (o, say, book) => {
  const as = o.as ?? 'somebody on foot',
    s = told({ ...o.tale, by: as }, id => (id === 'you' || id === as ? as : say(id))),
    why = s && because(o.tale, say, book);
  return s ? low(s) + (why ? ` ${why}` : '') : 'something was done, and nobody saw by whom.';
};
export const SENT = {
  thankful: {
    called: 'somebody with a bundle',
    comes: [
      'They said somebody on foot, and a fire. You are on foot, and that is a fire.',
      'I have walked since morning to look at a face. May I look at it sitting down?',
    ],
    tells: (o, say, book) => [
      `In ${o.place} they tell it like this: ${heard(o, say, book)}`,
      o.as
        ? `They call whoever it was ${o.as}. I do not ask whether that is you. I only walked here.`
        : 'Nobody there knows a name. So I thought I would look at a face instead.',
      'My own matter is small, and I shall not say it. One does not ask twice of the same well.',
    ],
    whither: o => `Back to ${o.place}. I shall say that there was a fire, and that I was let sit at it.`,
    left: [b => (b.food += 3), 'There is a loaf by the ashes, and the cloth it was carried in, folded.'],
  },
  hooded: {
    called: 'somebody with a hood up',
    comes: [
      'Do not get up. I know which side of a fire to sit on.',
      'A small fire, and well away from the road. Yes. That is how I should have done it.',
    ],
    tells: (o, say, book) => [
      `This is how it goes in ${o.place}: ${heard(o, say, book)} And everybody kept their teeth. That is noticed, by people who notice.`,
      o.as
        ? `${o.as}, they say there. A name like that is worth more than what was on the cart.`
        : 'There is no name for it yet. Another time or two, and there will be one. Names are not chosen by those who get them.',
      'There are people who would sooner know such a person than look for them. I only say that there are.',
    ],
    whither: () => 'Where I came from. You will not have seen which way that was.',
    left: [
      (b, k, book, o) => (book.note = { place: o.place, day: floor(o.day ?? 0) }),
      o =>
        `There is a folded paper under a stone. “${o.place}. Any evening, where they pour. Sit with your back to the door.”`,
    ],
  },
  seeker: {
    called: 'somebody who stands very still',
    comes: [
      'I am looking for somebody. Not you, I should think. May I sit until I am sure?',
      'One person, on foot, they said. There are a great many of those. I have counted.',
    ],
    tells: (o, say, book) => [
      `In ${o.place} they say this: ${heard(o, say, book)}`,
      o.as
        ? `They have a name for whoever it is: ${o.as}. It makes people feel that they know something.`
        : 'Nobody has a name, or a face. A height, from one who was lying down at the time.',
      'I am paid to look. I am not paid to find, and that is the better half of the work.',
    ],
    whither: o => `On. ${o.place} wants to hear that I have been everywhere.`,
    left: [
      null,
      'The ashes have been turned over with a stick, as if somebody had looked for something in them.',
    ],
  },
  envoy: {
    called: 'somebody in good boots',
    comes: [
      'I am to find whoever lights a fire out here. That would be you. I shall sit; it is nearly in my orders.',
      'So there is a fire. They said there might not be. I had a second speech for that.',
    ],
    tells: (o, say, book) => [
      `${o.place} has it by bird, so I have it as it was: ${heard(o, say, book)}`,
      o.far > 1
        ? `It is told in ${o.far} places now, and in none of them quite the same. In ${o.place} that is thought worth a walk.`
        : `It is only told in ${o.place} so far. That is thought the right time to have a look.`,
      'I am to look at you and say what I saw. I shall say: one person, a fire, enough to eat.',
      `If you come to ${o.place}, there is a door for it. Say that you were asked.`,
    ],
    whither: o =>
      `To ${o.place}, by the road. I was told not to be seen coming from here, and I do not know how that is done.`,
    left: [
      (b, k, book, o) => ((b.coin += 5), (book.asked = { place: o.place, day: floor(o.day ?? 0) })),
      'There are five coins on the stone, in a row, and a seal pressed into the ash beside them.',
    ],
  },
};
