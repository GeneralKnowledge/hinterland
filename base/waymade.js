// Meetings on the road that nobody has written. Those in encounters.js, wayside.js and specials.js are situations set down one by one; here there are only parts, and
// what has happened in the land puts them together:
//   FACTS     what a deed in the book comes to: who it happened to, where, who did it, and what it was like (robbed, dead, hungry, theft ...)
//   ROLES     who could come because of it: the one it happened to, one of theirs, somebody who saw it, one of those who did it, somebody they blame for it
//   WANTS     what somebody like that could want of whoever they meet
//   SECRETS   what they do not say: that it was their fault, that they know who it was, that there is no such person. One can see it on them, and ask
//   ANSWERS   what one can do about it, by what is wanted and by what one knows by then
// None of them knows the others. And what is done is a deed itself (`on the road`), so that it is where the next one comes from: somebody who was given bread is met
// again, and so is somebody one walked past, or a place that is still waiting for what one said that one would bring.
//
// A new kind of deed needs one line in FACTS to have people come because of it. Without one, nobody does.
//   a meeting of this kind: { from, f: { c: the clause, s: whom it is about, at, by, gang, tags }, role, want, hides, q, other, home, to, kin, kinId, sum, item, stance, v: which words }
import { wet } from './climate.js';
import { YEAR } from './world.js';
import { GOODS } from './everyday.js';
import { roles, somebody } from './roles.js';
import { AFTER, ROAD, TOLD, felt, food, hands, mate, stranger, writes, you } from './encounters.js';

const { floor, max, min } = Math,
  DAYS = 25, // how long a deed brings people out on to the road
  BACK = 60, // and what one has done oneself
  LAND = 2600, // metres
  LATE = 8, // days, and then whoever is waiting for it knows that it will not come
  up = s => s.replace(/^(“?)(\p{L})/u, (_, a, b) => a + b.toUpperCase());

// ---------------------------------------------------------------- what has happened
// { kind: [what it is like, where it was (a field of the deed), the clause, where nobody would say who: the same without the name] }
// In a clause: {S} {was} {them} {their} whoever it is about; {at} the place; {what} {n} {of} as the deed has them; {where} where something was taken.
// by: somebody did it. alive: they can come themselves. dead, gone: they cannot. place: it is about a place, and anybody of it can come.
const FACTS = {
  waylaid: ['robbed by alive', 'to', '{S} {was} robbed on the road from {at}'],
  stripped: ['robbed by alive', null, '{S} {was} left on the road with nothing but a shirt'],
  'stripped a stranger': ['robbed alive', 'to', '{S} came back to {at} out of the wood without anything'],
  'held up': ['robbed alive', 'to', '{S} {was} stopped in the wood with a cart, and it came out lighter'],
  'took a toll': ['robbed alive', 'to', '{S} had to pay to be let past in the wood'],
  'carried in': ['hurt alive', 'to', '{S} {was} carried in to {at} from the road, and could not walk'],
  'trader killed': ['dead by', 'to', '{S} {was} killed driving a cart for {at}'],
  'never came back': ['dead by', 'to', '{S} {was} sent out by {at}, and never came back'],
  'killed a stranger': ['dead', 'to', '{S} went into the wood by {at}, and did not come home'],
  'fell avenging': ['dead by', 'to', '{S} went after those who had killed {of}, and did not come home'],
  'died of wounds': ['dead', 'to', '{S} died in {at} of what was done to {them} on the road'],
  'died waiting': ['dead ill', 'to', '{S} died in {at}, waiting for somebody to come back with medicine'],
  killed: ['dead by', 'to', '{S} {was} killed in {at}'],
  murdered: ['dead by', 'to', '{S} {was} killed in {at}'],
  'came home empty': ['poor alive', 'by', '{S} {was} sent out by {at}, and came home with nothing'],
  'road given up': ['poor alive', 'by', '{S} {was} the one who drove for {at}, and would not take the road any more'],
  'gone wild': ['gone', 'by', '{S} walked out of {at} and into the forest'],
  'lives with': ['gone', 'to', '{S} went to live with the people in the wood'],
  'came in from the wild': ['shame alive', 'to', '{S} came home to {at} out of the forest, with leaves on everything'],
  'chased out': ['shame road alive', 'to', '{S} {was} chased out of {at}'],
  'false cure': ['shame road alive', 'to', '{S} sold a cure in {at}, and they looked what was in it'],
  'cheat caught': ['shame road alive', 'to', '{S} {was} taken by the collar at the gates of {at}'],
  'hoard found': ['shame alive', 'to', '{S} had a shed full of grain in {at}, and it was opened'],
  'bread stolen': ['theft alive', 'by', '{S} took a sack of grain from {where}', 'there is a sack of grain gone from {where}'],
  'helped themselves': ['theft alive', 'to', '{S} took {n} {what} from {where}', 'there are {n} {what} gone from {where}'],
  'blamed for it': ['blamed alive', 'to', '{S} {was} said to have taken {n} {what} from {where}'],
  'not heard': ['unheard alive', 'to', '{S} walked all the way to the seat for {at}, and nobody listened'],
  'would not say how': ['shame alive', 'node', '{S} knew how one makes the best {what} there are, and would not say'],
  maimed: ['hurt soldier alive', null, '{S} came back from the fighting without {what}'],
  'taken for the army': ['gone soldier', 'to', '{S} {was} taken from {at} for the army'],
  sworn: ['vow by alive', 'by', '{S} swore to find whoever killed {of}'],
  // of a place
  hungry: ['place hungry', 'to', 'there was nothing left to eat in {at}'],
  'stole food': ['place hungry robbed', 'to', 'somebody came to {at} in the night and took the food'],
  foraged: ['place hungry robbed', 'to', 'soldiers came to {at}, and took all there was'],
  burnt: ['place homeless', 'to', 'there was a fire in {at}, and it was no accident'],
  sickness: ['place sick', 'to', 'there was a fever in {at}'],
  'many died': ['place sick', 'to', 'there were {n} graves to dig in {at}'],
  robbed: ['place robbed by', 'node', 'a cart from {at} was robbed'],
  'did not come home': ['place dead', 'to', 'there were {n} taken from {at} for the army, and they did not come home'],
}; // prettier-ignore
const WHERE = { 'bread stolen': 'to', 'helped themselves': 'node', 'blamed for it': 'node' };
// What one has done on the road, as the one it was done to says it. good: they are glad to see one.
const AGAIN = {
  bread: [1, 'You gave me bread when I had none'],
  feed: [1, 'You gave me something to eat, out here'],
  coin: [1, 'You gave me coin, and never asked when you would have it back'],
  sit: [1, 'You sat down with me, and let me get to the end of it'],
  hide: [1, 'You told them that I had gone the other way'],
  carry: [1, 'You said that you would see to it for me, and then you really did'],
  go: [1, 'I asked you to come, and you came'],
  truth: [1, 'You told me who it was, and nobody else would'],
  own: [1, 'You told me to go and say it, and I went and said it'],
  pass: [0, 'I asked you for something, and you walked on'],
  point: [0, 'You told them which way I had gone'],
  take: [0, 'You took it out of my hand'],
  laugh: [0, 'You laughed at me'],
  kept: [0, 'You were to go to {to} for me, and nobody ever came there'],
  'came out': [0, 'You said that you did not know who it was, and you did know'],
}; // prettier-ignore

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']; // prettier-ignore
const has = (f, ...l) => l.some(w => ` ${f.tags} `.includes(` ${w} `));
// A deed as it is used here, or null where there is nobody left in it to come, or nowhere.
function fact(H, e) {
  const K = FACTS[e.kind];
  if (!K) return null;
  const { trade } = H,
    place = id => trade.node[id]?.name,
    at = K[1] && e[K[1]],
    where = e[WHERE[e.kind]],
    whole = s => s && s.replace(/\{(at|what|n|of|where)\}/g, (_, k) => (k === 'at' ? place(at) : k === 'where' ? place(where) : k === 'what' ? (e.kind === 'maimed' ? `${/^[aeiou]/.test(e.what) ? 'an' : 'a'} ${e.what}` : GOODS[e.what]?.many ?? e.what) : k === 'n' ? NUMBER[e.n] ?? e.n : e[k]) ?? '?'), // prettier-ignore
    s = has({ tags: K[0] }, 'place') ? null : e.name,
    c = whole(K[2]);
  if ((K[1] && !place(at)) || /\?|undefined/.test(c) || (s !== null && typeof s !== 'string')) return null;
  const o = roles(e),
    p = [o.hit, o.actor, o.gets].find(x => x?.name === s && typeof x.id === 'string' && somebody(x.id))?.id,
    G = typeof e.by === 'string' && has({ tags: K[0] }, 'by') ? trade.gang(e.kind === 'sworn' ? e.to : e.by) : null;
  return { id: e.id, kind: e.kind, day: e.day, tags: K[0], c, s, ...(s && p && { p }), at, where, mine: e.by === 'you' && has({ tags: K[0] }, 'by'), ...(K[3] && { o: whole(K[3]) }), ...(G && { gang: G.id, boss: G.boss }) }; // prettier-ignore
} // prettier-ignore
// What somebody else is in it for: they have met before.
function again(H, e, p) {
  const A = AGAIN[e.did],
    q = A && e.role !== 'back' && e.by === p.id && e.mind && H.person(e.mind);
  if (!q || q.gone || q.name !== e.of) return null;
  return { id: e.id, kind: 'again', day: e.day, tags: A[0] ? 'again thanks' : `again grudge${e.did === 'pass' ? ' small' : ''}`, c: A[1].replace('{to}', H.trade.node[e.to]?.name ?? 'the next place'), s: q.name, at: q.node, q: q.id, n: e.n ?? 0 }; // prettier-ignore
}

// ---------------------------------------------------------------- who comes
// { k(f): how likely, who(H, p, n, f): { q, other, home } or null, and what else it brings along }
const of = q => q && { q: q.id, other: q.name, home: q.node },
  // by who they are, where the deed says so; two of a place may have the same name
  known = (H, f) =>
    (f.p !== undefined ? [H.person(f.p)] : f.at ? H.people(f.at) : []).find(
      q => q && q.name === f.s && !q.gone,
    ),
  not = (p, o) => o && o.q !== p.id && o;
const ROLES = {
  // the one it happened to
  self: {
    k: f => has(f, 'alive') && 1.2,
    who: (H, p, n, f) => not(p, of(known(H, f)) ?? { other: f.s, home: f.at ?? n.id }),
  },
  // one of theirs
  own: {
    k: f => !!f.s && !!f.at && has(f, 'dead', 'gone', 'hurt', 'robbed') && (has(f, 'dead', 'gone') ? 1.6 : 0.6), // prettier-ignore
    who(H, p, n, f) {
      const s = known(H, f);
      return not(p, of(s ? mate(H, s) : H.one(H.people(f.at).filter(q => !q.gone && q.name !== f.s && q.id !== p.id)))); // prettier-ignore
    },
  },
  // somebody of the place it is about
  place: {
    k: f => has(f, 'place') && 1.3,
    who: (H, p, n, f) => not(p, of(H.one(H.people(f.at).filter(q => !q.gone && q.id !== p.id)))),
  },
  // somebody was there, and has told nobody
  saw: {
    k: f => !!f.s && has(f, 'by', 'theft') && !f.mine && 0.8,
    who: (H, p, n, f) => not(p, of(stranger(H, n, q => q.name !== f.s && q.id !== p.id))),
  },
  // one of those who did it, and it does not leave them alone
  did: {
    k: f => !!f.gang && !!f.s && !has(f, 'vow') && 0.9,
    who(H, p, n, f) {
      const G = H.trade.gang(f.gang),
        m = G && G.men.length > 1 && H.one(G.men.filter(m => m.n !== G.boss && m.n !== f.s));
      return m && { other: m.n, home: n.id, band: f.gang };
    },
  },
  // somebody has something of theirs
  has: {
    k: f => !!f.s && !!f.at && has(f, 'dead', 'robbed') && !has(f, 'ill') && !f.mine && 0.8,
    who: (H, p, n, f) => not(p, of(stranger(H, n, q => q.node !== f.at && q.name !== f.s && q.id !== p.id))),
    with: H => ({ item: H.one(['ring', 'buckle', 'knife', 'glove', 'key', 'boot']) }),
  },
  // they say it was this one, and the book knows better
  like: {
    k: f => !!f.o && 1.4,
    who: (H, p, n, f) => not(p, of(H.one(H.people(f.at).filter(q => !q.gone && q.name !== f.s && q.id !== p.id)))), // prettier-ignore
  },
  // somebody owed them something, and now there is nobody to give it to
  owes: {
    k: f => !!f.s && !!f.at && has(f, 'dead') && 0.7,
    who: (H, p, n, f) => not(p, of(stranger(H, n, q => q.coin >= 2 && q.node !== f.at && q.id !== p.id))),
    with: (H, o) => ({ sum: max(1, min(8, floor(H.person(o.q).coin * 0.6))) }),
  },
  back: { k: f => has(f, 'again') && (has(f, 'small') ? 0.5 : 3), who: (H, p, n, f) => of(H.person(f.q)) },
};

// ---------------------------------------------------------------- what they want
const WANTS = {
  bread: (r, f) => (r === 'self' && has(f, 'robbed', 'poor', 'hurt', 'road') ? 1 : r === 'place' && has(f, 'hungry', 'homeless', 'sick') ? 1.5 : r === 'own' && has(f, 'robbed', 'hurt') ? 0.8 : 0), // prettier-ignore
  coin: (r, f) => (r === 'own' && has(f, 'dead') ? 0.8 : r === 'self' && has(f, 'vow', 'poor', 'unheard') ? 0.7 : r === 'place' && has(f, 'robbed', 'homeless', 'sick') ? 0.8 : 0), // prettier-ignore
  word: (r, f) => (r === 'self' && has(f, 'hurt', 'robbed', 'shame', 'blamed') ? 0.7 : r === 'saw' ? 0.6 : r === 'like' ? 1.2 : r === 'place' ? 0.6 : r === 'own' && has(f, 'gone', 'dead') ? 0.5 : 0), // prettier-ignore
  bring: r => ({ did: 1, has: 1, owes: 1.5 })[r] ?? 0,
  know: (r, f) => ((r === 'own' && has(f, 'by', 'dead', 'gone') && !has(f, 'ill')) || (r === 'place' && has(f, 'by')) ? 1.2 : r === 'self' && has(f, 'vow') ? 2 : 0), // prettier-ignore
  hide: (r, f) => (r === 'did' || r === 'like' || (r === 'self' && has(f, 'theft', 'road')) ? 0.9 : 0),
  ear: (r, f) => (r === 'back' ? (has(f, 'thanks') ? 0.4 : 0) : ['self', 'own', 'place', 'saw'].includes(r) ? 0.6 : 0), // prettier-ignore
  what: (r, f) => (r === 'saw' || r === 'did' || (r === 'self' && has(f, 'theft')) ? 1 : 0),
  sell: r => (r === 'has' ? 1 : 0),
  give: (r, f) => (r === 'back' && has(f, 'thanks') ? 1 : 0),
  why: (r, f) => (r === 'back' && has(f, 'grudge') ? 1 : 0),
};

// ---------------------------------------------------------------- what they do not say
// { fits(H, o, f): o is the meeting so far, and(H, o, f): what it changes about it }. Somebody who has nothing to hide is as likely as all of these together.
const SECRETS = {
  // one of a band, who tells what really happened to somebody else as if it were theirs
  lies: {
    fits: (H, o, f) => ['self', 'own'].includes(o.role) && ['bread', 'coin'].includes(o.want) && has(f, 'robbed', 'dead') && (H.trade.s.gangs ?? []).some(g => g.men.length > 1), // prettier-ignore
    and(H, o, f) {
      const g = H.trade.gang(f.gang) ?? H.one(H.trade.s.gangs.filter(g => g.men.length > 1)),
        m = H.one(g.men.filter(m => m.n !== g.boss && m.n !== f.s));
      return m ? { other: o.role === 'self' ? f.s : m.n, gang: g.id, q: undefined } : {};
    },
  },
  fault: { fits: (H, o, f) => o.role === 'own' && has(f, 'dead', 'hurt', 'robbed', 'gone') },
  knows: {
    fits: (H, o, f) =>
      !!f.gang && !has(f, 'vow') && ['own', 'saw', 'self', 'place'].includes(o.role) && o.want !== 'know',
    and: (H, o, f) => ({ gang: f.gang }),
  },
  late: { fits: (H, o, f) => ['saw', 'has'].includes(o.role) && has(f, 'dead') },
  took: { fits: (H, o) => o.role === 'has' },
  shields: { fits: (H, o) => o.role === 'like' },
  hungry: { fits: (H, o) => !!o.q && o.want !== 'bread' && o.role !== 'back' && H.hungry(H.person(o.q)) }, // prettier-ignore
  kept: { fits: (H, o) => ['did', 'owes'].includes(o.role) && o.want === 'bring' },
};

// ---------------------------------------------------------------- what one can do about it
// As the ways of happens.js. end: it is written down under that name, and is over.
const end = (H, h, p, did, o = {}) => {
    const { f } = h;
    writes(H, h, p, did, { role: h.role, want: h.want, c: h.role === 'like' ? f.o : f.c, ...(f.s && { s: f.s }), ...(h.to && { to: h.to }), ...(h.gang && { gang: h.gang, boss: H.trade.gang(h.gang)?.boss }), ...(h.sum && { n: h.sum }), ...(h.item && { thing: h.item }), ...(h.hides === 'lies' && { lies: true }), w: did === 'pass' ? 0 : 1, ...o }); // prettier-ignore
    H.ends(h, did);
  },
  knows = (h, ...l) => !!h.asked && l.includes(h.hides),
  purse = (H, h) => (h.hides === 'lies' ? h.gang : h.q ? H.person(h.q) : h.home),
  does = (did, can, much, act) => ({
    can,
    much,
    does: (H, h, p) => end(H, h, p, did, act?.(H, h, p)),
  }),
  caring =
    (k, by = 1) =>
    (H, h, p) =>
      k + by * p.care,
  bold =
    (k, by = 1) =>
    (H, h, p) =>
      k + by * H.temper(p).bold;

const WAYS = {
  ask: { stays: true, can: h => !h.asked && h.role !== 'back', much: () => 0.8, does: (H, h) => void (h.asked = true) }, // prettier-ignore
  bread: does(
    'bread',
    (h, p) => p.bread >= 2 && (h.want === 'bread' || knows(h, 'hungry')),
    (H, h, p) => (knows(h, 'lies') ? 0.05 : 0.3 + p.care),
    (H, h, p) => {
      // prettier-ignore
      p.bread -= 2;
      const q = h.q && H.person(h.q),
        G = h.hides === 'lies' && H.trade.gang(h.gang);
      if (G) (G.hoard ??= {}).food = (G.hoard.food ?? 0) + 2;
      else if (q) q.bread = (q.bread ?? 0) + 2;
      else food(H, h.home, 2);
    },
  ),
  coin: does('coin', (h, p) => h.want === 'coin' && p.coin >= h.sum, (H, h, p) => (knows(h, 'lies') ? 0.05 : 0.15 + 0.7 * p.care - 0.3 * +H.poor(p)), (H, h, p) => ({ n: hands(H, p, h.sum, purse(H, h)) })), // prettier-ignore
  buy: {
    can: (h, p) => h.want === 'sell' && p.coin >= h.sum,
    much: bold(0.2, 0.3),
    does(H, h, p) {
      end(H, h, p, 'buy', { n: hands(H, p, h.sum, H.person(h.q) ?? h.home) });
      // and now one has it, with all that comes of having it
      const o = H.begin(p, 'found', { key: `found ${h.from}`, what: h.item, of: h.f.s, from: h.from, bought: true }, h.node); // prettier-ignore
      if (o) Object.assign(o, { did: 'keep', since: H.day });
    },
  },
  carry: {
    can: h => h.want === 'word' || h.want === 'bring',
    much: caring(0.3),
    does(H, h, p) {
      if (h.role === 'owes') h.has = hands(H, H.person(h.q), h.sum, p); // one has it on one now, and could keep it
      h.left = 'carries';
    },
  },
  truth: does('truth', h => h.want === 'know' && !!h.f.gang, bold(0.3, 0.5), (H, h) => ({ gang: h.f.gang, boss: h.f.boss })), // prettier-ignore
  mine: does(
    'mine',
    h => h.want === 'know' && h.f.mine,
    () => 0,
  ),
  lie: does(
    'lie',
    h => h.want === 'know' && (!!h.f.gang || h.f.mine),
    (H, h, p) => 0.5 - 0.3 * p.care,
  ),
  hide: does('hide', h => h.want === 'hide', caring(0.2, 0.7)),
  point: does(
    'point',
    h => h.want === 'hide',
    (H, h, p) => 0.5 - 0.4 * p.care,
  ),
  // whoever did something goes and says so, and whatever can be put right is
  own: does(
    'own',
    h => h.want === 'what' || (h.want === 'bring' && h.role !== 'has'),
    caring(0.2, 0.7),
    (H, h, p) => {
      // prettier-ignore
      const { trade } = H;
      if (h.role === 'did') {
        const G = trade.gang(h.band),
          i = G?.men.findIndex(m => m.n === h.other) ?? -1;
        if (i < 0) return {};
        G.men.splice(i, 1);
        trade.residents.leaves({ from: h.home, to: h.node, why: 'the band', coin: 0, folk: [{ name: h.other, age: 20 + floor(20 * H.r()) }] }); // prettier-ignore
        return { gang: h.band, boss: G.boss };
      }
      if (h.role === 'owes') return { n: hands(H, H.person(h.q), h.sum, H.person(h.kinId) ?? h.to) };
      if (h.role === 'saw' && h.f.gang) return { gang: h.f.gang, boss: h.f.boss };
    },
  ),
  quiet: does(
    'quiet',
    h => h.want === 'what',
    (H, h, p) => 0.5 - 0.4 * p.care,
  ),
  sit: does('sit', h => ['ear', 'know', 'what', 'why'].includes(h.want), caring(0.1, 0.5)),
  face: does('face', h => knows(h, 'lies', 'kept', 'late', 'took'), bold(0.2, 0.8)),
  report: does('report', h => knows(h, 'knows', 'shields'), caring(0.1, 0.5)),
  take: does(
    'take',
    h => h.want === 'sell' || h.want === 'bring',
    (H, h, p) => 0.25 * H.temper(p).bold - 0.25 * p.care,
    (H, h, p) => {
      // prettier-ignore
      if (h.role === 'owes') return { n: hands(H, H.person(h.q), h.sum, p) };
      return { n: H.trade.purses.gives(h.node, p, 2) };
    },
  ),
  accept: does('accept', h => h.want === 'give', () => 0.6, (H, h, p) => ({ n: hands(H, H.person(h.q), h.sum, p) })), // prettier-ignore
  decline: does('decline', h => h.want === 'give', caring(0.1, 0.5)),
  sorry: does('sorry', h => h.want === 'why', caring(0.2, 0.6)),
  pass: does(
    'pass',
    () => true,
    (H, h, p) => 0.35 - 0.3 * p.care,
  ),
};

// ---------------------------------------------------------------- put together
const sumOf = (H, o) => o.sum ?? (o.want === 'sell' ? 2 + floor(5 * H.r()) : 2 + floor(4 * H.r()));
// Everything that could come to p now because of f: [how likely, role, want].
const could = f =>
  Object.entries(ROLES).flatMap(([role, R]) => {
    const k = +R.k(f) || 0;
    return k ? Object.entries(WANTS).map(([want, W]) => [k * (+W(role, f) || 0), role, want]).filter(o => o[0]) : []; // prettier-ignore
  });
function put(H, p, n, f, role, want) {
  const R = ROLES[role],
    who = R.who(H, p, n, f);
  if (!who?.other || who.other === p.name) return null;
  let o = { role, want, ...who, ...R.with?.(H, who) };
  const S = H.trade.s.nodes;
  if (['word', 'bring'].includes(want)) {
    // to whom: where it happened, where it belongs, or the next place where somebody knows them
    const to = [want === 'word' && role === 'place' ? H.trade.set.sides[S[f.at].side]?.seat : want === 'word' && ['self', 'own'].includes(role) ? o.home : f.at, f.where, role === 'place' ? null : f.at, H.one(H.near(n))].find(id => id && id !== n.id && id in S && H.people(id).some(q => q.id !== o.q && q.name !== f.s)); // prettier-ignore
    if (!to) return null;
    const k = H.one(H.people(to).filter(q => !q.gone && q.id !== o.q && q.name !== f.s && q.id !== p.id));
    if (!k) return null;
    Object.assign(o, { to, kin: k.name, kinId: k.id });
  }
  if (want === 'give') {
    const c = floor(H.person(o.q).coin);
    if (c < 1) o.want = 'ear';
    else o.sum = min(c, 2 + floor(5 * H.r()));
  }
  if (want === 'bring' && role === 'did') o.item = H.one(['ring', 'buckle', 'glove', 'key']);
  if (['coin', 'sell'].includes(want)) o.sum = sumOf(H, o);
  const l = Object.keys(SECRETS).filter(k => SECRETS[k].fits(H, o, f));
  if (l.length && H.r() < 0.6) {
    o.hides = H.one(l);
    o = { ...o, ...SECRETS[o.hides].and?.(H, o, f) };
  }
  o.stance = want === 'hide' ? 'runs' : role === 'back' ? 'walks' : H.r() < (has(f, 'hurt', 'robbed', 'homeless') || role === 'has' ? 0.7 : 0.35) ? 'waits' : 'walks'; // prettier-ignore
  return o;
}
// Of the traveller it is kept how often each of these, and each of the sentences, has been used (mine.made): what has been least is next.
const used = (H, p) => (p.id === 'you' ? (H.mine.made ??= {}) : {});
export const MADE = {
  road: true,
  many: true, // never the same twice, for nothing in the book happens twice
  call: {},
  callOf: h => (h.stance === 'waits' ? { waits: true, n: 1, sole: true } : { n: 1, runs: h.stance === 'runs' }), // prettier-ignore
  fits(H, p, n) {
    const book = H.trade.ledger;
    if (!book) return null;
    const U = used(H, p),
      few = k => 1 / (1 + 2 * (U[k] ?? 0)) ** 2,
      near = { x: n.x, z: n.z, r: LAND },
      l = book.deeds({ kind: Object.keys(FACTS), since: H.day - DAYS, ...near }, 40).map(e => fact(H, e));
    for (const e of book.deeds({ kind: 'on the road', by: p.id, since: H.day - BACK }, 20)) if (H.day - e.day > 1) l.push(again(H, e, p)); // prettier-ignore
    const all = l
      .filter(f => f && f.s !== p.name && !H.has(p, `made ${f.id}`))
      .flatMap(f =>
        could(f).map(([k, role, want]) => [
          k * few(`${role} ${want}`) * few(f.kind) * (f.mine ? 3 : 1) * (1 - (0.5 * (H.day - f.day)) / BACK),
          f,
          role,
          want,
        ]),
      );
    for (let i = 0; i < 6 && all.length; i++) {
      const a = H.by(all, o => o[0]),
        [, f, role, want] = a,
        o = put(H, p, n, f, role, want);
      all.splice(all.indexOf(a), 1);
      if (!o) continue;
      const h = { k: 5, key: `made ${f.id}`, from: f.id, f: { ...f, ago: max(0, H.day - f.day) }, ...o };
      const M = manners(H, h),
        rare = min(...M.map(i => U[`manner ${i}`] ?? 0));
      h.m = H.one(M.filter(i => (U[`manner ${i}`] ?? 0) === rare));
      h.v = {};
      for (const [slot, list] of slots(h)) {
        const l = list.map((_, i) => i).filter(i => fills(list[i], h)),
          least = min(...l.map(i => U[`${slot} ${i}`] ?? 0));
        h.v[slot] = H.one(l.filter(i => (U[`${slot} ${i}`] ?? 0) === least)) ?? 0;
      }
      if (p.id === 'you') for (const k of [`${role} ${want}`, f.kind, `manner ${h.m}`, ...Object.entries(h.v).filter(([a]) => !/^(says|truth) /.test(a)).map(([a, b]) => `${a} ${b}`)]) U[k] = (U[k] ?? 0) + 1; // prettier-ignore
      return h;
    }
    return null;
  },
  ways: WAYS,
  // what one has said that one would take somewhere
  goes(H, h, p) {
    if (h.left !== 'carries') return H.ends(h, h.did);
    if (!you(h) && H.r() < 0.35) return MADE.there(H, h, p);
    if (H.day - h.since > LATE) end(H, h, p, 'kept', h.has ? { n: h.has } : {});
  },
  there(H, h, p) {
    const q = H.person(h.kinId);
    end(H, h, p, 'carry', {
      ...(h.has && { n: hands(H, p, h.has, q && !q.gone ? q : h.to) }),
      them: h.kinId,
    });
  },
};

// ---------------------------------------------------------------- what the others make of it
const GLAD = ['bread', 'coin', 'sit', 'hide', 'carry', 'truth', 'own', 'decline', 'sorry'],
  SORE = ['point', 'take', 'kept', 'came out', 'mine', 'pass'];
function after(T, e, n, N) {
  const g = e.gang && T.gang(e.gang);
  if (e.lies) {
    // there is no such person, and it is found out when somebody asks after them
    if (e.did === 'face' && g) T.want(N.side, e.gang, 0.4, e.x, e.z, e.id);
    if (['bread', 'coin'].includes(e.did) && g) g.bold = min(1, (g.bold ?? 0.3) + 0.02);
    return;
  }
  const about = e.s ? `what became of ${e.s}` : 'the road';
  if (GLAD.includes(e.did)) felt(T, [e.mind], { to: e.by, thing: about, did: 'was helped', living: 1, good: 0.5, relief: 0.4, place: n.name }); // prettier-ignore
  if (SORE.includes(e.did)) felt(T, [e.mind], { to: e.by, thing: about, did: e.did === 'pass' ? 'was passed by' : 'was let down', living: 1, wrong: e.did === 'pass' ? 0.2 : 0.5, place: n.name }); // prettier-ignore
  if (e.did === 'carry') felt(T, [e.them], { to: e.by, thing: about, did: 'was told', living: 1, good: 0.4, place: T.node[e.to]?.name }); // prettier-ignore
  // it is known who it was, and those who keep the law have a name
  if (['truth', 'report', 'own'].includes(e.did) && g) T.want(N.side, e.gang, e.did === 'report' ? 1 : 0.6, e.x, e.z, e.id); // prettier-ignore
  if (e.did === 'report' && !g && e.s) felt(T, T.some(n.id, 2), { thing: e.s, did: 'heard', wrong: 0.3, living: 1, place: n.name }); // prettier-ignore
  if (e.by === 'you' && (e.did === 'mine' || e.did === 'take')) T.want(N.side, 'you', e.did === 'mine' ? 0.8 : 0.5, e.x, e.z, e.id); // prettier-ignore
  if (e.by === 'you' && e.did === 'kept' && e.role === 'owes') T.want(N.side, 'you', 0.4, e.x, e.z, e.id); // and the coin is not there either
  if (e.did === 'lie' && T.r('happens') < 0.4) T.note('on the road', n, { node: n.id, what: 'made', did: 'came out', role: e.role, want: e.want, c: e.c, ...(e.s && { s: e.s }), by: e.by, name: e.name, mind: e.mind, of: e.of, why: [e.id], w: 1 }); // prettier-ignore
}

// ---------------------------------------------------------------- in words
// A clause as who says it: 'I', 'you', 'they', or nobody in particular, and then with the name.
export const voice = (c, s, as) => {
  const W = { I: ['I', 'was', 'me', 'my'], they: ['they', 'were', 'them', 'their'] }[as] ?? [s, 'was', 'them', 'their']; // prettier-ignore
  return c.replace(/\{(S|was|them|their)\}/g, (_, k) => W[['S', 'was', 'them', 'their'].indexOf(k)]);
};
const AGO = [[1, 'today'], [2, 'yesterday'], [5, 'a few days ago'], [15, 'a week or two ago']]; // prettier-ignore
const MANY = { ring: 'a ring', buckle: 'a silver buckle', knife: 'a knife with a name on it', glove: 'one embroidered glove', key: 'a large key', boot: 'one very fine boot' }; // prettier-ignore
// What stands in the brackets. Where one of them is not known here, the sentence is not said.
const fill = (k, h) => {
  const { f } = h;
  switch (k) {
    case 'mine':
      return f.s && voice(f.c, f.s, 'I');
    case 'theirs':
      return voice(f.c, f.s);
    case 'they':
      return f.s && voice(f.c, f.s, 'they');
    case 'open':
      return f.o;
    case 'S':
      return f.s;
    case 'who':
      return f.boss && `${f.boss}’s people`;
    case 'ago':
      return AGO.find(([d]) => f.ago < d)?.[1] ?? 'some time ago';
    case 'one':
      return MANY[h.item];
    case 'bare':
      return h.item;
    case 'Boss':
      return f.boss;
    default:
      return h[k]; // other, kin, sum, and home, to and seat by name (w)
  }
};
const fills = (s, h) => [].concat(s).every(s => [...s.matchAll(/\{(\w+)\}/g)].every(([, k]) => fill(k, h)));
const say = (s, w) => [].concat(s).map(s => s.replace(/(^“?|[.?!:] “?)?\{(\w+)\}/g, (_, a, k) => (a === undefined ? fill(k, w) : a + up(`${fill(k, w)}`)))); // prettier-ignore

const OPEN = {
  self: [
    '“{mine},” says {other}. “One gets up again afterwards, and then one is standing there.”',
    '“You will have heard it already,” says {other}. “{mine}. I thought that I would say it myself, before you begin to look at me like that.”',
    '“It is not a long story,” says {other}. “{mine}. It took longer while it was going on.”',
    '{other} says who they are, and where they are from, and then, all in one breath: “{mine}.”',
    '“Ask me how I am,” says {other}. You ask. “{mine},” they say. “Thank you for asking.”',
    '“{mine}. That was {ago},” says {other}. “Since then everybody has been very nice to me, and I cannot bear it.”',
  ],
  own: [
    '“It is about {S},” says {other}, of {home}. “{theirs}. Everybody has said how sorry they are. I am now going round those who have not.”',
    '“Do you know the name {S}?” You may, or you may not. “{theirs},” says {other}. “I still put out two cups.”',
    '“{theirs},” says {other}. “That was {ago}. I had the door open all evening, and then I shut it, and I do not know which was worse.”',
    '“I am one of {S}’s,” says {other}. They say it as one gives a trade. “You will not have heard. {theirs}.”',
    '“{S} had a way of standing in the doorway,” says {other}, “so that nobody could get past. {theirs}. Now one can get past.”',
  ],
  // and where whoever it is about is still there
  'own alive': [
    '“It is about {S},” says {other}, of {home}. “{theirs}. Everybody has said that it could have been worse. I am now going round those who have not.”',
    '“I am one of {S}’s,” says {other}. They say it as one gives a trade. “You will not have heard. {theirs}.”',
    '“{theirs},” says {other}. “That was {ago}. Now there is somebody at home who sits by the window, and says that it is nothing, and it is {S}.”',
    '“Do you know the name {S}?” You may, or you may not. “{theirs},” says {other}. “I do all the talking now.”',
  ],
  place: [
    '“I am from {home},” says {other}. “{theirs}, if you have not heard it. You would have heard it if it had been a city.”',
    '“{theirs},” says {other}. “People say it as if it were the weather. And then they ask whether we had a good journey.”',
    '“I was not going to say it to anybody,” says {other}. “{theirs}. You are the third.”',
    '“{home},” says {other}, and points to where it is. “That was {ago}. {theirs}. One cannot see it from here. That is the nice thing about here.”',
  ],
  saw: [
    '“I have to say it to somebody who does not live here,” says {other}. “{theirs}. I was there. I was behind the hedge.”',
    '“{theirs},” says {other}. “Everybody says that nobody saw it.” They wait until you have thought about that.',
    '“You have a face that forgets things,” says {other}. “That is good. {theirs}. I had gone out for wood.”',
    '“I count the hens every night now,” says {other}, “so as not to think of it. {theirs}, and I stood there and looked.”',
  ],
  did: [
    '“You will not shout,” says whoever it is. It is not quite a question. “{theirs}. I was one of them. I stood at the back.”',
    '“{theirs},” says {other}. “That was us. I only held the bag. One always thinks that somebody else is doing it, when one holds the bag.”',
    '“Do I look like a robber?” says {other}. You say that it is hard to tell. “{theirs},” they say. “And I was there, with a cloth over my face, and it kept slipping.”',
    '“{S} looked at me,” says {other}. “Out of five of us. {theirs}, and it was me who was looked at.”',
  ],
  has: [
    '“{theirs},” says {other}, and holds something out to you. It is {one}. “And this was lying there.”',
    '{other} has {one} in one hand, and shuts the hand, and opens it again. “It was {S}’s,” they say. “{theirs}.”',
    '“Do you know this?” says {other}. It is {one}. “I know it. Everybody knows it who ever sat at a table with {S}. {theirs}.”',
  ],
  like: [
    '“{open},” says {other}, “and they say that it was me.” They turn out both pockets. In one of them there is a hole.',
    '“I was in bed,” says {other}. “That is the stupid thing. I was in bed, and {open}, and who can say of anybody that they were in bed?”',
    '“They have been looking at my chimney,” says {other}, “to see what I am cooking. {open}. I am cooking water.”',
  ],
  owes: [
    '“{theirs},” says {other}. “And I owed them {sum} in coin. I was going to bring it at the next market.”',
    '“One pays what one owes,” says {other}. “Only that {theirs}. So whom does one pay?”',
    '“{S} never said anything about it,” says {other}. “Not once. They only asked how the roof was. I owed them {sum} in coin for the roof. And now {theirs}.”',
  ],
  back: [
    '“There you are,” says {other}. “{theirs}. You will not remember it.”',
    '“I have been looking at everybody’s boots,” says {other}. “{theirs}. I remembered the boots.”',
    '“It is you,” says {other}, of {home}, and stands still, and lets the whole road go round them. “{theirs}.”',
    '“I said to myself: if I meet that one again, I shall say it,” says {other}. “{theirs}. So. Now it has been said.”',
  ],
};
const WANT = {
  bread: [
    '“You have not got anything to eat on you? I do not mean all of it.”',
    '“I am not asking. I am only looking at your bag.”',
    '“Two loaves would do. One to eat, and one so that there is one.”',
    '“At the last door they gave me a good wish. I have been carrying it since this morning, and it weighs nothing at all.”',
  ],
  coin: [
    '“It would take {sum} in coin. I have added it up in several ways.”',
    '“{sum} in coin. I would say that you will have it back, but then we should both have to stand here while I said it.”',
    '“I need {sum} in coin. I have a list of what for. At the top it says: do not show anybody the list.”',
  ],
  'coin dead': [
    '“It takes {sum} in coin to have somebody put into the ground. I had not known that one pays by the foot.”',
    '“I should like there to be a stone. Not a large one. {sum} in coin, if one leaves out the second name.”',
  ],
  word: [
    '“Somebody has to say it in {to}, and it ought not to be me. I begin to laugh. I always have.”',
    '“Would you say it in {to}? To {kin}. And say it as it was. They make everything longer there.”',
    '“If you come through {to}: {kin} ought to hear it from somebody who can stand still.”',
  ],
  'word self': [
    '“If you come through {to}, tell {kin} that you have seen me, and that I was standing up. Not more. They will ask for more.”',
    '“In {to} they will have heard something else by now. Would you tell {kin} how it was? You need not leave out that I fell over.”',
  ],
  'word like': [
    '“Somebody has to say in {to} that it was not me. They do not believe it from me. They say that I would say that.”',
    '“Would you go to {kin}, in {to}, and say that you know me? You need not know me for long.”',
  ],
  bring: [
    '“It has to go to {kin}, in {to}. I have been as far as the gate with it twice.”',
    '“You could take it to {kin}, in {to}. You could say that you had found it. People find things.”',
    '“Give it to {kin}, in {to}. Do not say from whom. Or say it when you are outside again.”',
  ],
  know: [
    '“You get about. Who was it?”',
    '“What do they say about it, out here? At home they stop talking when I come in.”',
    '“Somebody must know it. Somebody is sitting there now and having soup, and knows it.”',
  ],
  'know gone': [
    '“You have not seen anybody? They walk a little to the left. One notices it after a while.”',
    '“If one goes away like that, does one still hear it when somebody calls? I have been calling for some time.”',
  ],
  hide: [
    '“They are not far behind me. You have not seen me. It would be best if you had seen me over there.”',
    '“When somebody comes and asks: I am taller, and I went the other way.”',
    '“Could you stand a little wider?”',
  ],
  ear: [
    '“I do not want anything. I have only noticed that I am always telling it to the goat.”',
    '“You need not say anything to that. They all say something to that.”',
    '“It only has to be said once to somebody who does not know how it goes on. You do not know how it goes on. It does not.”',
  ],
  'ear back': [
    '“I have nothing to give you for it,” they say. “I looked. But I wanted you to know that it went on, after that. One never hears how it goes on.”',
    '“I have told them about you at home,” they say. “You are a little taller there.”',
  ],
  what: [
    '“What would you do? Do not say what one ought to do. I know what one ought to do.”',
    '“I can say it, or I can go on not saying it. I have tried the second one now.”',
    '“If somebody told you such a thing,” they say, “what would you tell them? I am asking for somebody.”',
  ],
  sell: [
    '“{sum} in coin, and it is yours, and I do not have to look at it any more.”',
    '“It is a good {bare}. {sum} in coin. One would not have to say where it has been.”',
  ],
  give: [
    '“Here. {sum} in coin. Do not say that it was nothing. I was there.”',
    '“We have put something together at home. {sum} in coin. Somebody had put in a button, but I took that out.”',
    '“I have carried {sum} in coin about with me since then, in case. It has made a hole in the pocket, so it would be as well if you took it.”',
  ],
  why: [
    '“I have thought of a good many things that you may have been in a hurry for. None of them is good enough.”',
    '“You need not explain it. But I should like to watch you try.”',
    '“I am not angry. I was angry as far as the bridge, and then it was only a long way.”',
  ],
};
// How they stand there. What is so decides which of these there is to be seen.
const MANNERS = [
  [() => 1, 'They keep a good way off, and talk a little too loudly because of it.'],
  [() => 1, 'They have done up their coat wrongly, by one button, all the way down.'],
  [() => 1, 'They look at the road while they talk, first one way and then the other.'],
  [() => 1, 'They have said it before, one can hear that. It goes quite smoothly until the middle.'],
  [() => 1, 'There is mud on them up to the knee, and it is not from round here.'],
  [() => 1, 'They have picked something by the way, a dandelion, and turn it round and round by the stalk.'],
  [() => 1, 'They have put down what they were carrying, in order to say it, and pick it up again, and put it down.'],
  [() => 1, 'One of their boots is laced with string, and they stand so that it is the other one that one sees.'],
  [() => 1, 'You notice that they have set their feet beside each other quite exactly, as one does on a threshold.'],
  [(H, h, q) => q && H.temper(q).bold > 0.65, 'They stand in the middle of the road, so that one has to do something about them.'],
  [(H, h, q) => q && H.temper(q).open > 0.65, 'They have taken hold of your sleeve, and do not know it.'],
  [(H, h, q) => q && H.temper(q).broods > 0.65, 'Between the sentences they wait, as if somebody had to write it down.'],
  [(H, h, q) => q && H.hungry(q), 'The coat has been taken in twice, and there would be room for a third time.'],
  [(H, h, q) => q && (q.coin ?? 0) > 20, 'It is a good coat, and they have turned the collar in, so that one does not see how good.'],
  [(H, h) => wet(H.day).length > 0, 'It has rained on them today, and they have not noticed yet.'],
  [H => (H.day % YEAR) / YEAR > 0.78, 'Their breath goes up in front of them, and they look after it.'],
  [H => !!H.trade.s.war, 'Every time a bird goes up, they look to see what for.'],
  [(H, h) => h.f.ago < 2, 'It is so new to them that they listen to themselves saying it.'],
  [(H, h) => h.f.ago > 14, 'It is some time ago. They say it as one says a date.'],
]; // prettier-ignore
const SEEN = {
  lies: ['The coat is in rags, and the boots under it were greased this morning.', 'There is a knife at the back of the belt that is worth more than all the rest of them.'],
  fault: ['They say the name as one treads on a stair that creaks.', 'They tell it in the right order, and leave out how it began.'],
  knows: ['When it comes to who it was, they begin to talk about the harvest.', 'They say ‘somebody’, and look quickly at the hill.'],
  late: ['Their hands have been washed so often that they are red.', 'They say that it was quick. They say it three times.'],
  took: ['They hold it out to you, but they do not let go of it.'],
  shields: ['They say ‘somebody’ very often, and always as if it were a name.', 'They know a good deal about it, for somebody who was in bed.'],
  hungry: ['While they talk they look at your bag, and not at you.'],
  kept: ['One of their pockets hangs lower than the other, and they keep a hand on it.', 'They give you the number before you have asked for it.'],
}; // prettier-ignore
const TRUTH = {
  lies: ['You have been through {home}. You ask who it is that lives by the well there. They give you a name, very quickly, and it is a name from somewhere else.', 'You ask where it was, exactly. “By the bridge,” they say. You ask which bridge. “The one by the road,” they say, and take a step back.'],
  fault: ['“It was I who said that the road was safe,” says {other}. “{S} asked me, at the door. I said: it is a nice day for it.”', '“It was my turn to go,” says {other}. “I said that I had a knee. I have not got a knee. I mean, I have got two, and they are both quite well.”'],
  'fault gone': ['“We had had words,” says {other}. “It was about a ladle. One does not think that it will be the last thing. One thinks that there will be something after the ladle.”', '“I said: then go,” says {other}. “One says that. Everybody says that, and then somebody puts the soup on. {S} went.”'],
  'fault ill': ['“I said that it was only a cold,” says {other}. “I said: you will be up again by market day. I had the day wrong, too.”', '“There was still something in the bottle,” says {other}. “I was keeping it, in case somebody got ill.”'],
  knows: ['“It was {who},” they say, so low that you have to come closer. “I saw {Boss}. {Boss} saw me. I have a great many windows at home.”', '“I said that I did not know,” says {other}. “I said it twice, so that they would believe it. It was {who}.”'],
  late: ['“It was not over when I got there,” says {other}. “{S} said something. I said that I would fetch somebody. And then I was at home.”', '“{S} was still looking at me,” says {other}. “I have told everybody that it was quick. It was not so very quick.”'],
  took: ['“It was not lying there,” says {other} after a while. “They had it on them. It came off quite easily. I was surprised how easily.”'],
  shields: ['“I know who it was,” says {other}. “It was {S}. I was at the window. There has been no smoke over there for a week. So now you know it too, and it is no better, is it?”'],
  hungry: ['“It is all so, what I have told you,” says {other}. “But I have not eaten since the day before yesterday, and that is so as well.”'],
  kept: ['“It was more than that,” says {other} to the road. “It was twice as much. I had got used to it.”'],
  // and where there is nothing behind it, how it was
  'how dead': ['“They brought the coat,” says {other}. “They had washed it. I should have liked it better if they had not washed it.”', '“It was a day like any other,” says {other}. “I have been through it from one end to the other. There is nothing on it that one could have seen.”', '“Somebody has to take the boots,” says {other}. “They are good boots. They are standing there, and nobody takes them, and everybody has looked what size they are.”'],
  'how robbed': ['“They were quite polite,” says {other}. “One of them said: mind the puddle. One thinks about that afterwards more than about the rest.”', '“What did they want with the spoon?” says {other}. “I understand the coin. But there was a spoon.”', '“It was all over before I had thought of anything to say,” says {other}. “I have thought of it now. It is very good. I go up there sometimes, and say it.”'],
  'how gone': ['“The bed was made,” says {other}. “That bed had never been made before. That is how one saw it.”', '“There was a light in the trees last night,” says {other}. “It may have been anybody’s. I waved.”'],
  'how hungry': ['“We have cooked the belt,” says {other}. “One says that, and people laugh. It was quite a good belt.”', '“The children play shop,” says {other}. “They play that there is nothing left. They do it very well.”'],
  'how sick': ['“It begins with somebody saying that it is warm in here,” says {other}. “Since then nobody says that it is warm. We say that it is not cold.”', '“There is a house that has its shutters closed,” says {other}. “One goes past a little faster, and then one is ashamed, and then one has gone past.”'],
  'how homeless': ['“The door is still there,” says {other}. “We go in and out by it. One does not like to walk in through a wall.”', '“It was warm for three days afterwards,” says {other}. “One does not say so. But we all sat there.”'],
  'how shame': ['“They all stood at their doors,” says {other}. “I had not known that there were so many doors. I said good morning to each of them.”', '“The worst is that they were right,” says {other}. “Not in everything. But one cannot very well go back and say what in.”'],
  'how theft': ['“It was lying there,” says {other}. “One goes past the first time, and one goes past the second time, and the third time one is somebody who takes things.”', '“I have seen them count,” says {other}. “They got to the end, and then they counted again, and then they looked at each other. I still see that.”'],
  'how hurt': ['“They carried me as one carries a cupboard,” says {other}. “‘Mind the corner.’ I said that there are no corners on a road. They said: that is the fever.”', '“I can feel when it is going to rain now,” says {other}. “I would give it back.”'],
  'how vow': ['“I said it in front of everybody,” says {other}. “There was bread, and somebody had just sat down. One cannot take it back, once somebody has stood up again.”', '“I do not even know how one does it,” says {other}. “I have a knife. I have cut a good many onions with it, and thought about it.”'],
  'how poor': ['“They had all come out to the gate,” says {other}. “They looked into the cart. One of them looked underneath it, to be sure.”', '“I have been practising how one comes home,” says {other}. “One holds the head like this. But they look at the hands.”'],
  'how unheard': ['“There is a chair there on which one waits,” says {other}. “It has been sat on so much that one slides off. I think that is what it is for.”', '“They wrote it down,” says {other}. “I saw it when I went out. They had written: somebody was here.”'],
  'how blamed': ['“The thing is that I would have liked some,” says {other}. “I did not take it. But when they asked, I thought of that, and I went red.”'],
  // the same, from somebody it did not happen to
  'told hurt': ['“They carried {S} as one carries a cupboard,” says {other}. “Somebody said: mind the corner. There are no corners on a road.”', '“{S} says that it is nothing,” says {other}. “{S} says so every time, before I have asked.”'],
  'told robbed': ['“{S} told me that they were quite polite,” says {other}. “{S} has told me that four times.”', '“What did they want with the spoon?” says {other}. “{S} understands about the coin. But there was a spoon.”'],
  'told shame': ['“They all stood at their doors,” says {other}. “I stood at mine. I did not know where to look, and so I looked.”', '“{S} says good morning to each of them now,” says {other}. “Every day, every door. Nobody knows what to do about it.”'],
  'told theft': ['“They have counted it twice,” says {other}. “{S} stood next to them while they counted. I saw that.”', '“{S} did not even want it, I think,” says {other}. “One goes past a thing three times, and then one has it.”'],
  'told vow': ['“{S} said it in front of everybody,” says {other}. “There was bread, and somebody had just sat down. One cannot take it back then.”', '“{S} does not even know how one does it,” says {other}. “There is a knife. It has cut a good many onions.”'],
  'told poor': ['“We had all come out to the gate,” says {other}. “We looked into the cart. I am the one who looked underneath it.”', '“{S} has been practising how one comes home,” says {other}. “I have seen it, behind the barn. One holds the head like this.”'],
  'told unheard': ['“There is a chair there on which one waits,” says {other}. “{S} told me about the chair. About the rest {S} has not told me.”', '“They wrote it down,” says {other}. “It says there: somebody was here. That was {S}.”'],
  'told blamed': ['“The thing is that {S} would have liked some,” says {other}. “That is all it was. And {S} went red, and they saw it.”'],
  none: ['“What more is there?” says {other}. They go through it once more, to see. “No,” they say. “That was all of it. It is not very much, is it?”', '“Nobody has asked me that,” says {other}. “They ask whether it hurt, and then they say what happened to their cousin.”', 'You ask how it was, and they tell you, and it is the same as before, only with the weather in it.'],
}; // prettier-ignore

// What is on the button, what one would tell somebody to do, what is heard after it; by what was wanted, by who it is, or by what they were hiding, where that is said otherwise.
const SAYS = {
  bread: {
    do: 'Give them two of your bread',
    tell: 'Give them something to eat.',
    says: ['They put one of them inside their coat, and hold the other in both hands, and do not begin while you are looking.', '“That is the heel,” says {other}. “You have given me the one with the heel.” It seems to be the good one.', 'They break it in two, and then each half in two, and put away three of the four. One can see them count.', '{other} breaks it, and holds out half of it to you, and is quite offended until you take it. Then you stand there and eat, the two of you, like people who have sat down.', 'They eat it standing up, turned a little away. “I am not hungry,” they say, when it is gone. “Not any more. That is what I meant.”'],
    lies: ['They thank you very nicely. A little later there is somebody laughing behind the hill, and somebody else who tells them to be quiet.'],
  },
  coin: {
    do: 'Give them {sum} in coin',
    tell: 'Give it to them, if you have it.',
    says: ['{other} counts it, and then counts it again, as if it might have been put there by mistake.', '“I had got ready for a no,” says {other}. “I had a whole sentence for it.” They say the sentence anyway. It is a good one.', '{other} lays it on the stone in a row, and looks along it, and takes it up again from the far end. “I only wanted to see it together,” they say.', 'They close their hand on it, and open it a little at the side, and look in.', '“So that is what it looks like,” says {other}, “when somebody simply does it.” They put it into a shoe.'],
    lies: ['They thank you, and bless you, and your house, which you have not got, and go. They go faster than they came.'],
  },
  buy: {
    do: 'Buy it, for {sum} in coin',
    tell: 'Buy it. It is a good price.',
    says: ['It is lighter than it looked. {other} wipes the hand on their coat that it was in, and then the other one.', '“If anybody knows it again,” says {other}, already going, “you had it from somebody shorter.”'],
  },
  carry: {
    do: '“I shall go to {to}.”',
    tell: 'Do it. It is on the way to somewhere.',
    says: ['“Really?” says {other}. They had been going to go on asking for some time, and now they do not know where to put it.', '“{kin},” they say once more. “In {to}. By the time it gets dark there is a light.” They look after you for as long as there is a road to look along.', '“You need not hurry,” says {other}. “That is to say, you need not run.” They walk with you as far as the next stone, to get you started.', '{other} makes you say it back to them. You say it back. “Yes,” they say. “In your mouth it sounds as if it had really happened.”'],
    owes: ['{sum} in coin, tied up in a cloth, and the knots are very tight. “I shall not ask whether it got there,” says {other}. “I shall only walk past there sometimes.”'],
  },
  truth: {
    do: '“It was {who}.”',
    tell: 'Tell them who it was: {who}.',
    says: ['“{Boss},” says {other}, to hear what it sounds like. It is a name like any other. One could have it and be a baker.', '{other} nods, for quite a long time. “Thank you,” they say. “I had hoped that it was the ice.”'],
  },
  mine: {
    do: '“It was me.”',
    tell: 'Say that it was you.',
    says: ['{other} looks at you as one looks at a dog that has said something. Nobody says anything. Then they go back the way they came, and do not turn round, and you can see that it is hard.'],
  },
  lie: {
    do: '“Nobody knows that.”',
    tell: 'Say that nobody knows it.',
    says: ['“No,” says {other}. “That is what they all say.” They have a look at you, as one looks at a door that one will come back to.', '“Nobody,” says {other}. “I shall have to get used to Nobody. Nobody has done a good deal round here.”'],
  },
  hide: {
    do: 'Point the other way',
    tell: 'Say that they went the other way.',
    says: ['There are two of them, out of breath, and you point at the hill, and they thank you. {other} comes out of the ditch with half of it in their hair. “You did the arm very well,” they say.', 'Nobody comes for a while, and then somebody does. “Taller,” you say. “That way.” When you look round there is only some grass getting up again.'],
  },
  point: {
    do: 'Say where they are',
    tell: 'Say where they went. It is none of your business.',
    says: ['You say it. It is only one word, and it is not even a long one. {other} looks up at you from the ditch and seems to be trying to learn your face.'],
  },
  own: {
    do: '“Go and say it.”',
    tell: 'They ought to go and say it.',
    says: ['“I knew that you would say that,” says {other}. “I could have asked somebody else.” They do up their coat, and get it right this time, and go.', '“Out loud?” asks {other}. Out loud, you say. They try it once, to the field. A crow goes up.'],
    did: ['{other} takes the cloth off their face, which they had had round their neck the whole time, and looks for somewhere to put it. “They will not miss me until supper,” they say. “I did the soup.”'],
    owes: ['“With my own hand,” says {other}. They look at the hand. Then they go, holding it a little away from them, with the {sum} in coin in it.'],
  },
  quiet: {
    do: '“Say nothing.”',
    tell: 'Say nothing. It will pass.',
    says: ['“Yes,” says {other}. “That is what I thought.” They look as if they had thought it for some time, and had hoped to be told something else.', '{other} nods. They go off on tiptoe, for a few steps, and then notice it.'],
  },
  sit: {
    do: 'Sit down, and let them tell it',
    tell: 'Sit down with them. They will tell it by themselves.',
    says: ['You sit down. It takes until the shadow of the post has got to your feet. At the end {other} says: “And then it was Thursday.” It seems to be the end.', 'They tell it from the beginning, and the beginning is a good deal earlier than you had thought. There is a cow in it. When they come to where you came in, they stop, and get up, and look for their hat.', 'You say nothing, and it turns out to be the right thing. After a while {other} talks about something else, and after another while they laugh at it, and are quite shocked.', 'Twice you think that it is over, and it is only that they are looking for a word. They find both of them.', '{other} tells it to the grass between you, and pulls some of it out while they do. At the end there is a small bare place, and that was all of it.', 'You ask one thing, and it is the wrong one, and {other} answers it very kindly, and goes on with the right one.'],
  },
  face: {
    do: '“That is not how it was.”',
    tell: 'Tell them that it was not so.',
    lies: ['“No,” says {other}, in quite another voice. “But it was well told, was it not?” They take a bow, a small one, and are gone among the trees, and somebody there claps.'],
    kept: ['{other} looks at the pocket, as if it had said it. Then they put the rest to it, coin by coin, and there are some among them that are quite warm.'],
    late: ['“I know,” says {other}. “I know. I have been waiting for somebody to say it.” They do not look better. But they have stopped rubbing their hands.'],
    took: ['They open the hand, and hold it well away from them, and look at you instead of at it. “I shall put it back,” they say. “One can put things back. Can one?”'],
  },
  report: {
    do: 'Have it written down who it was',
    tell: 'It has to be written down.',
    says: ['You see to it that somebody writes it down. {other} spells the name for them, and looks over their shoulder at each letter.'],
    shields: ['You say the name where names are written down. {other} has come after you as far as the door, and stands there, and hears it. “They have three at home,” they say. “You did not ask that.”'],
  },
  take: {
    do: 'Take it from them',
    tell: 'Take it from them. They will not run after you.',
    says: ['It is quite easy. That is what you notice. {other} does not even shut their hand. “Oh,” they say. “You are one of those.”'],
  },
  accept: {
    do: 'Take it',
    tell: 'Take it. They have carried it long enough.',
    says: ['You take it, and {other} stands up straighter, all at once, as if it had been heavy. “So,” they say. “Now I can meet you again like anybody else.”', '“Good,” says {other}. “That is that.” They walk beside you for a little way, because it is the same way, and neither of you knows what comes after that is that.'],
  },
  decline: {
    do: '“Keep it.”',
    tell: 'Say that they should keep it.',
    says: ['{other} puts it away, and takes it out again, and puts it away. “I shall tell them that you took it,” they say. “They would only be hurt.”', '“Then I shall have to go on being grateful,” says {other}. “I had been hoping to have done with it today.”'],
  },
  sorry: {
    do: '“I am sorry.”',
    tell: 'Say that they are sorry.',
    says: ['“Yes,” says {other}. They wait to see whether something else is coming. “I had got ready for all sorts of things,” they say. “But not for that one.”', '{other} thinks about it. “It does not make any difference,” they say. And, some way off already, over their shoulder: “A little.”'],
  },
  pass: {
    do: '“I cannot stop.”',
    tell: 'Walk on. One cannot stop for everybody.',
    says: ['You walk on. For a while you can still feel where they are, like a stove.', '“No,” says {other}. “Of course.” They do not say it to you, particularly.', 'They step aside to let you past, and say good day, and it is you who forgets to say it.', '“I had only got to the beginning,” you hear behind you.', 'You say that you are expected. {other} looks along the road, where there is nobody, and nods.', 'You go on, rather upright. One goes rather upright when somebody is looking.', '“Another time,” says {other}, and you both know which one.', 'You are round the bend when you think of what you could have said. It is always round the bend.', '{other} is already looking past you, to see whether somebody else is coming.'],
  },
  ask: { do: '“And how was it, really?”', tell: 'Ask them how it really was.' },
}; // prettier-ignore
const THERE = {
  word: ['{kin} lets you get to the end of it. “So that is how it was,” they say. “We had it a good deal worse than that.” Then they ask you to say it again, and somebody fetches the others.', 'You say it. {kin} goes on with what they were doing, until it is finished, and then they have nothing in their hands. “Was it cold?” they say. You do not know whether it was cold.', '{kin} has heard it already, from three people, and it was different each time. “Yours is the shortest,” they say. “I shall keep yours.”'],
  like: ['“If you say so,” says {kin}. They look at the others. There is some shrugging. Somebody goes and takes a board off a door.', '{kin} hears you out, and asks how long you have known them. It has been one conversation. You say so. “That is more than any of us has had with them,” says {kin}, and somebody fetches a chair.'],
  bring: ['{kin} knows it at once, and does not take it at once. “That is it,” they say. “There is the scratch.”', 'You hold it out, and {kin} wipes their hands first. They thank you, and do not ask, and you notice all the things that they are not asking.', '“Put it there,” says {kin}. You put it there. Nobody touches it. When you look back from the corner, they have all sat down round it.'],
  owes: ['{kin} undoes the knots, which takes some time. “{sum} in coin,” they say. “I had told everybody that we would never see that again.” They seem almost a little put out.'],
}; // prettier-ignore
const CALLS = {
  runs: ['Somebody is running towards you, and looking behind them.', 'Somebody is coming across the field, bent low, as if the sky were hanging down.', 'Somebody comes through the hedge, where there is no gap, and then there is one.'],
  waits: ['Somebody is standing by the road ahead who was not going anywhere.', 'There is somebody ahead, beside the road, who gets ready to say something while you are still a long way off.', 'Somebody is standing ahead, and has been standing there long enough to tread the grass flat.', 'There is somebody on the stone by the road, and they get up as one gets up when one is called in.', 'Somebody is ahead of you on the road, going so slowly that one cannot help catching up.'],
  walks: ['Somebody is coming along the road, and slows down when they see you.', 'Somebody is coming towards you, and their lips are moving.', 'Somebody has turned round on the road ahead, and is coming back.', 'Somebody is coming the other way, on your side of the road, and does not go over to theirs.', 'Somebody is coming who has lifted one hand already, and does not seem to know how to take it down again.'],
  has: ['Somebody is standing ahead and looking at something in their hand.'],
  back: ['Somebody is coming along the road who seems to know you.', 'Somebody has seen you from a long way off, and has begun to walk faster.', 'There is somebody ahead whom you have seen before, and who has seen you first.'],
}; // prettier-ignore
const HAIL = {
  runs: ['Have you seen anybody? Good. Neither have they.', 'Do not look round! Look as if you were looking at the view!', 'Is that your shadow? Good. Stand so that it is bigger.'],
  waits: ['You are going my way. I mean: you are going.', 'I said that I would ask the first one with a kind face. You are the fourth.', 'It will not take long. It will take a little.', 'If you are in a hurry, I can say it quickly. It is no better quickly.', 'Good day. That was the easy part.', 'I let two go by. They had such clean shoes.', 'There you are. I do not mean you. But there you are.'],
  walks: ['May I walk beside you for as long as it takes to say something?', 'You are not from there, are you? Good.', 'Excuse me. I have been practising this since the bridge.', 'I shall only ask once. Perhaps twice.', 'Is that the way you are going? Then you have time.', 'You have the look of somebody who has been asked before.', 'One moment. It has just gone out of my head. No, here it is.'],
  has: ['You have good eyes. Come and look at this.'],
  back: ['I know you! Wait, I know you!', 'It was you. Stand in the light. Yes.', 'You have still got the same hat! Or I have remembered the wrong hat.'],
}; // prettier-ignore
const BYE = {
  glad: ['I shall tell them at home, and they will not believe it.', 'Go carefully. No, really.', 'That was better than I had thought it out.', 'I had set the whole day aside for this. Now there is some left.', 'If you come through again, knock. If nobody opens, knock louder.', 'I shall say that you were taller.'],
  sore: ['I shall know you again.', 'It is a small country. You will see.', 'One learns something on every road.', 'I had meant to like you.', 'Then I know that as well, now.', 'Mind the bridge. I am only saying it because one says it.'],
  none: ['Well. Now it is later than it was.', 'I ought to have begun differently.', 'There will be somebody else along.', 'That is the road for you. It goes on.', 'I shall ask the next one differently. Sitting, perhaps.', 'Good day, then. It was one until now.'],
}; // prettier-ignore

const openKey = h => (h.role === 'own' && has(h.f, 'alive') ? 'own alive' : h.role),
  wantKey = h =>
    h.want === 'coin' && has(h.f, 'dead') && h.role === 'own' ? 'coin dead' : h.want === 'word' && h.role === 'self' ? 'word self' : h.want === 'word' && h.role === 'like' ? 'word like' : h.want === 'know' && has(h.f, 'gone') ? 'know gone' : h.want === 'ear' && h.role === 'back' ? 'ear back' : h.want, // prettier-ignore
  // what comes out when one asks: what they were hiding, or else how such a thing is
  truth = h => (h.hides === 'fault' && has(h.f, 'gone', 'ill') ? `fault ${has(h.f, 'ill') ? 'ill' : 'gone'}` : (h.hides ?? (['did', 'like', 'back', 'has', 'owes'].includes(h.role) ? 'none' : (h.f.tags.split(' ').map(t => (['own', 'saw'].includes(h.role) && `told ${t}` in TRUTH ? `told ${t}` : `how ${t}`)).find(t => t in TRUTH) ?? 'none')))), // prettier-ignore
  comes = h => (['back', 'has'].includes(h.role) ? h.role : h.stance),
  answer = (h, k) => SAYS[k][h.hides] ?? SAYS[k][h.role] ?? SAYS[k].says;
// Every place where a sentence is drawn for h: [name, the sentences].
const slots = h => [
  [`open ${openKey(h)}`, OPEN[openKey(h)]],
  [`want ${wantKey(h)}`, WANT[wantKey(h)]],
  [`calls ${comes(h)}`, CALLS[comes(h)]],
  [`hail ${comes(h)}`, HAIL[comes(h)]],
  ...(h.hides ? [[`seen ${h.hides}`, SEEN[h.hides]]] : []),
  [`truth ${truth(h)}`, TRUTH[truth(h)]],
  ...Object.keys(SAYS).filter(k => k !== 'ask' && answer(h, k)).map(k => [`says ${k}${SAYS[k][h.hides] ? ` ${h.hides}` : SAYS[k][h.role] ? ` ${h.role}` : ''}`, answer(h, k)]), // prettier-ignore
];
const manners = (H, h) => {
  const q = h.q && H.person(h.q);
  return MANNERS.map(([is], i) => (is(H, h, q) ? i : -1)).filter(i => i >= 0);
};
const drawn = (w, slot) => {
  const s = slots(w).find(([k]) => k.startsWith(slot + ' ')),
    l = s[1].filter(a => fills(a, w));
  return say(s[1][w.v[s[0]] ?? 0] ?? l[0], w);
};
const KNOWS = ['ask', 'bread', 'coin', 'buy', 'carry', 'truth', 'mine', 'lie', 'hide', 'point', 'own', 'quiet', 'sit', 'face', 'report', 'take', 'accept', 'decline', 'sorry', 'pass']; // prettier-ignore
const line = (k, w) => {
  const s = slots(w).find(([n]) => n === `says ${k}` || n.startsWith(`says ${k} `));
  return say(s[1][w.v[s[0]] ?? 0], w);
};
const mood = h => (GLAD.includes(h.did) || h.did === 'accept' ? 'glad' : SORE.includes(h.did) && h.did !== 'pass' ? 'sore' : 'none'), // prettier-ignore
  thereKey = h => (['owes', 'like'].includes(h.role) ? h.role : h.want);
// What is answered is only known once the traveller has done something: so the sentence counts as used then, and not while it was one of several that might
// have been said. The last words, and what is said where one was sent, are drawn then too.
for (const [way, W] of Object.entries(WAYS)) {
  const { does } = W;
  W.does = (H, h, p) => {
    if (p.id === 'you') {
      const U = used(H, p),
        count = k => (U[k] = (U[k] ?? 0) + 1),
        next = (slot, l) => {
          const n = l.map((_, i) => U[`${slot} ${i}`] ?? 0),
            least = min(...n);
          count(`${slot} ${n.indexOf(least)}`);
          return n.indexOf(least);
        },
        s = slots(h).find(([n]) => (way === 'ask' ? n.startsWith('truth ') : n === `says ${way}` || n.startsWith(`says ${way} `))); // prettier-ignore
      if (s) count(`${s[0]} ${h.v[s[0]] ?? 0}`);
      if (way !== 'ask') h.v.bye = next(`bye ${mood(h)}`, BYE[mood(h)]);
      if (way === 'carry') h.v.there = next(`there ${thereKey(h)}`, THERE[thereKey(h)]);
    }
    return does(H, h, p);
  };
}
// In the form of roadwords.js. w: the meeting with the names of its places (called, in js/encounters.js).
export const WORDS = {
  calls: w => drawn(w, 'calls')[0],
  hail: w => drawn(w, 'hail')[0],
  bye: w => {
    const l = BYE[mood(w)];
    return l[w.v?.bye ?? w.id % l.length];
  },
  met: w => (w.asked ? [...drawn(w, 'want')] : [...drawn(w, 'open'), (w.hides ? drawn(w, 'seen') : say(MANNERS[w.m][1], w))[0], ...drawn(w, 'want')]), // prettier-ignore
  // what somebody of a village says who has met them, and has not made up their mind
  asks: w => [
    w.role === 'back' ? `${w.other} stopped me outside. We had met before.` : `${w.other} stopped me outside. ${up(w.role === 'like' ? `${w.f.o}, and they say it was ${w.other}` : voice(w.f.c, w.f.s, w.role === 'self' ? 'they' : null))}.`, // prettier-ignore
    say({ bread: 'They want bread. I said that I would think about it, and they said that they would wait here.', coin: 'They want {sum} in coin. They had it written down.', word: 'Somebody has to go to {to}, and say it. They looked at me while they said somebody.', bring: 'I am to take something to {kin}, in {to}. It is lying in my kitchen, and I walk round it.', know: 'They want to know what people say about it. And I know what people say about it.', hide: 'They are sitting in my barn. I have told them that they cannot sit in my barn.', ear: 'They do not want anything. That is what makes it difficult.', what: 'They asked me what I would do. I said, give me until tomorrow.', sell: 'They want {sum} in coin for {one}. I know whose it was.', give: 'They want to give me {sum} in coin, for something that I did once.', why: 'They asked me why, and I said that I would have to think. I have thought.' }[w.want], w)[0], // prettier-ignore
  ],
  ways: Object.fromEntries(
    KNOWS.map(k => [
      k,
      {
        do: w => say(SAYS[k].do, w)[0],
        tell: w => say(SAYS[k].tell, w)[0],
        says: w => (k === 'ask' ? drawn(w, 'truth') : line(k, w)),
        ...(k === 'ask' && { heard: w => [`“I have asked them,” they say, when they come back. “This is what they say.”`, ...drawn(w, 'truth')] }), // prettier-ignore
      },
    ]),
  ),
  there: w => say(THERE[thereKey(w)][w.v?.there ?? w.id % THERE[thereKey(w)].length], w),
  ended: {
    kept: w => `In ${w.to} they are not waiting any more for what you were to ${w.want === 'word' ? 'tell' : 'bring'} them.`, // prettier-ignore
  },
  note: w => `${w.other} asked you to ${w.role === 'like' ? `speak for them in ${w.to}, to ${w.kin}` : w.want === 'word' ? `go to ${w.to} and tell ${w.kin} how it was${w.f.s && w.f.s !== w.other ? ` with ${w.f.s}` : ''}` : `take ${w.role === 'owes' ? `${w.has} in coin` : MANY[w.item]} to ${w.kin}, in ${w.to}`}.`, // prettier-ignore
  load: w => (w.want === 'bring' ? (w.role === 'owes' ? 'a cloth with coin in it, for somebody else' : `${MANY[w.item]} that has to go to somebody`) : null), // prettier-ignore
};

// How it is told afterwards. me: 'you', 'I', or 'Alda of Oxlow'.
const DID = {
  bread: 'gave them bread', coin: 'gave them {n} in coin', buy: 'bought {one} from them', truth: 'told them that it was {who}', mine: 'told them who it was, and it was the one they were asking',
  lie: 'said that nobody knew who it was', 'came out': 'had said that nobody knew who it was, and it has come out that it was known', hide: 'said that they had gone the other way', point: 'said which way they had gone', own: 'told them to go and say so, and they did',
  quiet: 'told them to say nothing', sit: 'sat down and listened to all of it', face: 'did not believe it', report: 'had it written down who it was', take: 'took what they had in their hand',
  accept: 'was given {n} in coin for it', decline: 'would not take anything for it', sorry: 'said sorry', pass: 'walked on', carry: 'went to {to} for them', kept: 'was to go to {to} for them, and never did',
}; // prettier-ignore
const told = did => (e, me, at) => {
  const obj = me === 'I' ? 'me' : me,
    sub = me === 'I' || me === 'you' ? me : me.split(' of ')[0],
    w = { n: e.n || 'nothing', one: MANY[e.thing] ?? 'something', who: e.boss ? `${e.boss}’s people` : 'somebody', to: e.to && at(e.to) }, // prettier-ignore
    d = DID[did].replace(/\{(\w+)\}/g, (_, k) => w[k]),
    // what is said to somebody who was there themselves
    did2 = me === 'you' ? d.replace(/^was /, 'were ') : d;
  if (e.role === 'back') return `${e.of}, whom ${sub} had met on the road before, stopped ${obj} again, and ${sub} ${did2}`; // prettier-ignore
  return e.lies ? `${e.of} stopped ${obj} on the road with a story that had happened to somebody else, and ${sub} ${did2}` : `${e.of} stopped ${obj} on the road, and told ${me === 'you' || me === 'I' ? obj : 'them'} that ${voice(e.c, e.s, me === 'you' && e.s === e.of ? 'they' : null)}, and ${sub} ${did2}`; // prettier-ignore
};

ROAD.made = MADE;
AFTER.made = after;
TOLD.made = Object.fromEntries(Object.keys(DID).map(k => [k, told(k)]));
export const PARTS = { MADE, FACTS, AGAIN, ROLES, WANTS, SECRETS, WAYS, OPEN, WANT, SAYS, TRUTH, SEEN };
