// Small happenings nobody has thought of. There is no list of them here. There is what is in the world (MATTERS), what can be the matter with a thing (TURNS), and
// what one can do about it (ANSWERS), and none of the three knows the others: a turn says only what a thing has to be like, an answer only what has to be true,
// and what comes of it follows from where the thing is left and what it is like (goes). So a bell turns up in the bread oven, is hidden in the flour, is found
// there by somebody else, who shows it for a coin, until it is gone, and they think they know who has it. The thing goes on from one to the next, and what each
// of them makes of it is how they are.
//
// Any noun will do. A good that is added in everyday.js, a beast or a find in folkways.js, a deed in the book is in here from that day on.
// This is one of the kinds of happens.js (`odd`), which says when and to whom, and has the days pass.
//   a happening of this kind: { turn, m: { k, one, is: 'live small food ...', whose, from, past: how many have had it }, so, where, q, other, key, left: how it has been left }
//   whole(e, who)   it in words, from the deed or the happening: the same words for a chronicle, for whoever tells it ('I'), and for 'you'
import { GOODS, SMALL } from './everyday.js';
import { THINGS as NOUNS } from './folkways.js';

const { max, min, floor, round, hypot } = Math,
  is = (m, ...l) => l.some(w => (' ' + m.is + ' ').includes(` ${w} `)),
  up = s => s.replace(/^“?\p{L}/u, a => a.toUpperCase()),
  bare = s => s.replace(/^(an?|one|the) /, ''),
  the = m => (is(m, 'who') ? m.one : 'the ' + bare(m.one));

// ---------------------------------------------------------------- what there is
// What a thing is like, where its list does not say so. Everything else is guessed from the list it comes from.
const LIKE = [
  [/boat|door|loom|millstone|figurehead|chair|log\b|cartwheel|saddle|statue|barrel|horse|boar|crane|tree/, 'big'],
  [/bell|\bhorn|goose|jackdaw|crow|owl|dog|goat|pig/, 'loud'],
  [/helmet|crown|ring|shoe|boot|glove|bell|\bhorn|pan|pot|jug/, 'worn'],
  [/knife|adder|nail|trap|spider/, 'sharp'],
  [/gold|silver|crown|mirror|glass|book|amber/, 'fine'],
  [/fish|cheese|onion|egg|meat|goat|pig|toad|eel/, 'smells'],
]; // prettier-ignore
const HEARD = /humming|echo|wind|voice|dream|silence/; // it cannot be seen over a roof
const like = (one, list) => [list, ...LIKE.filter(([r]) => r.test(one)).map(l => l[1])].join(' '),
  noun = one => /^(an?|one|the) /.test(one) && !/ all | far |road$/.test(one);
// Where the things come from: each looks at the world as it is today, and gives { k, one, is, ... } or nothing. from: the deed that is behind it.
export const MATTERS = {
  good(H, p, n) {
    const g = H.one(Object.keys(GOODS)),
      G = GOODS[g],
      lots = SMALL.includes(g) && H.trade.needs.full(n.id, g) > 1.4;
    return { k: g, one: G.one, many: G.many, coin: G.coin, is: like(G.one, `small ${G.food ? 'food' : ''}${lots ? ' lots' : ''}`) }; // prettier-ignore
  },
  beast(H, p, n, C) {
    const own = Object.entries(C).filter(([, c]) => !c.rare && (!c.wood || H.trade.land.woods(n) > 0.3));
    if (H.r() < 0.5 || p.id === 'you') {
      const [k, c] = H.one(own);
      return { k, one: c.one, coin: c.coin, is: like(k, `live${c.meat ? ' meat' : ''} drawn`) };
    }
    const one = H.one(NOUNS.beast.filter(noun));
    return { k: one, one, coin: 1, is: like(one, 'live') };
  },
  find(H, p, n, C, T) {
    const you = p.id === 'you';
    // something that was somebody's, if anybody has lost anything near here; or that has lain there since before anybody can say
    const e = (you || H.r() < 0.6) && H.lost(n),
      t = H.one(Object.keys(T));
    if (e)
      return { k: t, one: T[t].one, coin: T[t].coin, is: like(T[t].one, 'small'), whose: e.name, from: e.id };
    if (you) return { k: t, one: T[t].one, coin: T[t].coin, is: like(T[t].one, 'small') };
    const one = H.one(NOUNS.found.filter(noun));
    return { k: one, one, coin: is({ is: like(one, '') }, 'fine') ? 5 : 1, is: like(one, 'small strange') };
  },
  sign(H) {
    const one = H.one(NOUNS.sign.filter(noun));
    return {
      k: one,
      one,
      is: HEARD.test(one) ? 'sign heard' : 'sign',
    };
  },
  // what somebody has been through before, and still thinks of
  mind(H, p) {
    if (p.id === 'you') return null;
    const { thing, id } = H.one(H.trade.lives.own(p.id)) ?? {},
      g = Object.entries(GOODS).find(([, G]) => G.many === thing || G.one === thing)?.[1],
      what = g ? `small ${g.food ? 'food' : ''}` : NOUNS.sign.includes(thing) ? 'sign' : NOUNS.beast.includes(thing) ? 'live' : NOUNS.found.includes(thing) ? 'small strange' : null; // prettier-ignore
    if (!what || !(g || noun(thing))) return null;
    const one = g?.one ?? thing;
    return { k: one, one, many: g?.many, coin: g?.coin ?? 1, is: like(one, `${what} minded${HEARD.test(one) ? ' heard' : ''}`), of: id }; // prettier-ignore
  },
  place(H, p, n) {
    const o = H.one(H.trade.set.nodes.filter(o => o.kind !== 'farm' && hypot(o.x - n.x, o.z - n.z) > 700));
    return o && { k: o.id, one: o.name, is: 'place who' };
  },
  // what somebody has done that nobody has been named for
  deed(H, p, n) {
    const e = H.one(H.trade.ledger?.deeds({ kind: Object.keys(DID), since: H.day - 60, x: n.x, z: n.z, r: 1500 }, 12).filter(e => typeof e.name === 'string' && e.by !== p.id) ?? []); // prettier-ignore
    return e ? { k: e.kind, one: DID[e.kind].replace('#', e.name), is: 'deed', from: e.id } : null;
  },
};
const DID = {
  robbed: 'robbed #', killed: 'killed #', 'trader killed': 'killed #', murdered: 'killed #', waylaid: 'lay in wait for #', stripped: 'left # on the road without a shirt',
  'arms stolen': 'took the spears', beaten: 'gave # a black eye', 'helped themselves': 'took what was missing', 'stole food': 'took the bread',
}; // prettier-ignore

// ---------------------------------------------------------------- what can be the matter
// { fits(m): what it has to be like, 0 to 1, q: somebody else is in it, how(H, m, h): what is drawn for it, clause: in words, now: the same while it still is so, where that is said otherwise, tail: what whoever it came to says after that,
//   you: how the traveller comes by it ('beside', 'thing', 'seat'), feels: what of it stays with somebody (memory.js), old: it is only so for a while }
// In a clause: {I} {me} {my} {was} whoever it is; {one} {it} {many} the thing; {other} the other one; {so}, {where} what was drawn.
const WHERE = ['in the well', 'in the bread oven', 'under the floor', 'in {my} own shoe', 'on the roof', 'in the beehive', 'at the bottom of the soup', 'in {my} bed', 'in the hollow of a tree', 'under a hen', 'behind the stove', 'tied to the door', 'in the furrow, behind the plough']; // prettier-ignore
export const TURNS = {
  stays: {
    fits: m => is(m, 'live') && 1.2,
    how: H => ({ where: H.one(['in the bread oven', 'on the table', 'across the door, so that nobody gets out', 'in the cradle', 'on {my} feet', 'in the good chair', 'on the roof, over the bed']) }), // prettier-ignore
    clause: '{one} had taken to {me}, and slept {where}',
    now: '{one} has taken to {me}. It sleeps {where}',
    tail: ['When I go to the well, it goes to the well.', 'I have told it to go. It looked behind itself, to see whom I meant.', 'At home they say, it or us. They have not said when.'], // prettier-ignore
    you: 'beside',
    meets: ["There is {one} standing behind you, and has been for some time. When you take a step, it takes a step.", "{one} is coming along behind you. You have stopped twice, to let it go past. It has stopped twice."], // prettier-ignore
    feels: { good: 0.2 },
  },
  turnsup: {
    fits: m => is(m, 'small') && !is(m, 'big') && (is(m, 'food') ? 0.4 : 1.4),
    how: H => ({ where: H.one(WHERE) }),
    clause: '{I} found {one} {where}',
    tail: ['It was not there yesterday. I would have noticed.', 'I have asked at home. Everybody looked at somebody else.', 'I put it back, and the next morning I found it again.'], // prettier-ignore
    you: 'thing',
    meets: ["There is {one} here, in the grass, where nobody would lose one. It is not dirty. It has not been here long.", "{one}. It lies there as if somebody had put it down for a moment, to have both hands free, and there is nobody.", "You would have stepped on it. It is {one}, and it lies exactly in the middle of the way that you were going to go."], // prettier-ignore
    feels: { wonder: 0.3 },
  },
  missing: {
    fits: m => is(m, 'small') && !is(m, 'sign') && (m.coin ?? 0) >= 1 && 0.8,
    q: true,
    clause: '{my} {bare} was gone, and {other} would not look {me} in the eye',
    now: '{my} {bare} is gone, and {other} will not look {me} in the eye',
    tail: ['I am not saying anything. I am only saying it was there, and that then there was a visit.', 'It is not what it was worth. It is that I had told everybody about it.'], // prettier-ignore
    feels: { loss: 0.3, wrong: 0.2 },
  },
  strange: {
    fits: m => is(m, 'food') || (is(m, 'live') && 0.7),
    how: (H, m) => ({ so: H.one([...(is(m, 'live') ? ['that would only walk backwards', 'that stood up whenever somebody sang', 'that was afraid of the dark', 'that counted, or looked as if it did'] : ['the size of a child', 'that was blue all the way through', 'that would not go bad', 'that hummed when it was cold', 'with a smaller one inside it, and a smaller one inside that']), 'with a face on it', 'that looked exactly like {other}'].filter(s => !is(m, 'live') || !s.includes('face on')))}), // prettier-ignore
    q: true,
    clause: '{I} had {one} {so}',
    now: '{I} have {one} {so}',
    tail: ['I have not slept. One ought to do something with such a thing, and I do not know what it is.', 'My mother says that there was one before the bad winter. My mother says that about everything.'], // prettier-ignore
    feels: { wonder: 0.5 },
  },
  taken: {
    fits: m => is(m, 'deed') && 1.3,
    clause: 'they said it was {me} who {one}',
    now: 'they say it was {me} who {one}',
    tail: ['I was at home. There is nobody who can say so, because I was at home.', 'The worst of it is that they are politer to me now.'],
    you: 'seat',
    meets: ["“So it was you who {one}.” {other} is standing so that there is a gate between you. “I am not saying anything. They are saying it. All of them are.”"], // prettier-ignore
    feels: { wrong: 0.4, danger: 0.3 },
  },
  swapped: {
    fits: m => is(m, 'small') && !is(m, 'food', 'big', 'strange') && 0.8,
    q: true,
    clause: '{I} went home with {other}’s {bare} instead of {my} own',
    tail: ['They are the same, only that this one is better.', 'It has been three days. After three days it is no longer a mistake.'],
    you: 'seat',
    meets: ["“You have gone off with my {bare}, and I have yours.” {other} holds out {one}, which you have never seen before, and looks at your pack."], // prettier-ignore
    feels: { good: 0.1 },
  },
  wager: {
    fits: m => (is(m, 'food', 'live', 'small', 'place') && !is(m, 'sign')) && 0.8,
    q: true,
    how(H, m, h, n, p) {
      const coin = 3 + floor(6 * H.r()),
        [days, some] = [3 + floor(3 * H.r()), 2 + floor(3 * H.r())];
      // whoever plays has to do it themselves, so it is something that can be seen to have been done (need)
      if (p?.id === 'you') {
        if (is(m, 'place')) return { so: `walk to ${m.one} and be back here in ${2 * days} days`, need: { to: m.k }, days: 2 * days, n: coin };
        return m.many && { so: `bring ${some} ${m.many} here within ${days} days`, need: { good: m.k, n: some }, days, n: coin };
      }
      const l = [
        ...(is(m, 'food') ? [`eat ${H.one(['nine', 'eleven', 'twenty'])} ${m.many} and not say a word`, `keep ${m.one} in the house for a week and not eat it`] : []),
        ...(is(m, 'live') ? [`teach ${m.one} to come when it is called`, `carry ${m.one} through the village and look as if it were nothing`] : []),
        ...(is(m, 'place') ? [`walk to ${m.one} and back without speaking`, `get anybody in ${m.one} to laugh`] : []),
        ...(is(m, 'worn') && !is(m, 'food', 'live') ? [`wear ${m.one} for a week and never say why`] : []),
        ...(is(m, 'small') && !is(m, 'food') ? [`give ${m.one} to a stranger and have it back within the week`] : []),
      ];
      return { so: H.one(l), n: coin };
    },
    clause: '{other} had bet {me} {n} coin that {I} could not {so}',
    now: '{other} has bet {me} {n} coin that {I} cannot {so}',
    tail: ['I said that anybody could. Then it was very quiet, and everybody looked at me.', 'It is not about the coin. It was about the coin yesterday.'], // prettier-ignore
    you: 'seat',
    meets: ["“{n} coin,” says {other}, before you have said anything, “that you cannot {so}. No, no. You do not look like it, either.”", "“That one,” says {other} to nobody, and means you. “Never. {n} coin. That one cannot {so}.”"], // prettier-ignore
    feels: { danger: 0.1, good: 0.2 },
  },
  owed: {
    fits: m => is(m, 'small', 'live') && (m.coin ?? 0) >= 1 && !is(m, 'strange') && 0.7,
    q: true,
    clause: '{other} said that {I} had borrowed {one} from them, years ago, and never brought it back',
    now: '{other} says that {I} borrowed {one} from them, years ago, and never brought it back',
    tail: ['I do not remember it. That is what somebody would say who had borrowed it.', 'They remember what the weather was like.'],
    you: 'seat',
    meets: ["“Now I know who it was,” says {other}. “It was raining. You wanted {one} until the end of the week, and I said, keep it dry.”", "{other} has been waiting for you. “I am not cross,” says {other}. “It is only that it was {one}, and it was mine, and it has been six years.”"], // prettier-ignore
    feels: { wrong: 0.2 },
  },
  left: {
    fits: m => is(m, 'small', 'live') && 0.9,
    // somebody who has died near here and is remembered
    how(H, m, h, n) {
      const e = H.one(H.trade.ledger?.deeds({ kind: ['died', 'died of wounds', 'killed', 'murdered', 'buried', 'died waiting'], since: H.day - 90, x: n.x, z: n.z, r: 2500 }, 12).filter(e => typeof e.name === 'string') ?? []); // prettier-ignore
      return e ? { dead: e.name, from: e.id } : null;
    },
    clause: '{dead}, whom {I} hardly knew, had left {me} {one}',
    now: '{dead}, whom {I} hardly knew, has left {me} {one}',
    tail: ['We spoke once. It was about the weather, and I was right.', 'The family stood there and watched how I took it. How does one take it?'],
    feels: { wonder: 0.2, loss: 0.1, good: 0.2 },
  },
  feared: {
    fits: m => (is(m, 'live', 'sign', 'food') || (is(m, 'strange') && 0.5)) && 0.6,
    clause: '{I} woke up one morning and {was} afraid of {any}, and had never been before',
    tail: ['I know what it is. That does not help. It knows what I am, too.', 'I have told nobody. There was one behind me when I did not tell them.'], // prettier-ignore
    feels: { danger: 0.45 },
    old: true,
  },
  more: {
    fits: m => !!m.many && is(m, 'food') && (is(m, 'lots') ? 2 : 0.4),
    clause: 'every morning there were more {many} on {my} table, and nobody had put them there',
    now: 'every morning there are more {many} on {my} table, and nobody has put them there',
    tail: ['On the first day I was glad.', 'We have made everything out of them that can be made, and one thing that cannot.'],
    feels: { wonder: 0.4 },
    old: true,
  },
  spoke: {
    fits: m => (is(m, 'live', 'sign') || is(m, 'strange')) && 0.8,
    how: (H, m, h) => ({ so: H.one(['‘not that one’', '‘go home’', '{my} name, twice', '‘under the stairs’', '‘on the third day’', '‘ask {other}’', 'something about the bridge', '‘still here, then’']) }), // prettier-ignore
    q: true,
    clause: '{I} had heard {one} say {so}',
    now: '{I} have heard {one} say {so}',
    tail: ['I had not been drinking. I have been since.', 'It was quite a friendly voice. That is what I do not like about it.'],
    feels: { wonder: 0.7 },
  },
  seen: {
    fits: m => is(m, 'sign') && !is(m, 'heard') && 1.2,
    q: true,
    clause: '{I} had seen {one} over {other}’s house, three nights one after another',
    now: '{I} have seen {one} over {other}’s house, three nights one after another',
    tail: ['I would not have looked a fourth time for anything.', 'Nobody else has seen it. Nobody else has been out there in their shirt.'],
    feels: { wonder: 0.6, danger: 0.2 },
  },
  vow: {
    fits: m => (is(m, 'food') && !!m.many ? 0.7 : is(m, 'place') && 0.6),
    how: (H, m) => ({ so: is(m, 'food') ? `eat ${m.many} again` : `set foot in ${m.one} again` }),
    clause: '{I} had sworn before everybody never to {so}',
    now: '{I} have sworn before everybody never to {so}',
    tail: ['I was angry. I do not know any more about what. But I said it on a chair.', 'Since then I think of nothing else.'],
    feels: { loss: 0.15 },
    old: true,
  },
  stuck: {
    fits: m => is(m, 'worn') && !is(m, 'food', 'live') && 1.5,
    clause: '{I} had put on {one} for a joke, and it would not come off',
    now: '{I} have put on {one} for a joke, and it will not come off',
    tail: ['We have tried butter. We have tried two people pulling.', 'It was a good joke, for as long as it takes to put something on.'],
    feels: { hurt: 0.1, danger: 0.2 },
    old: true,
  },
  named: {
    fits: m => is(m, 'live') && 0.8,
    q: true,
    clause: '{other} had called {one} after {me}',
    now: '{other} has called {one} after {me}',
    tail: ['One hears it shouted across the yard. One hears what is shouted after it.', 'They say it is an honour. It has been in the cabbages twice.'],
    you: 'seat',
    meets: ["“I have called {one} after you,” says {other}. “It is a good one. It does not listen, and it has bitten the priest.”"], // prettier-ignore
    feels: { good: 0.1, wrong: 0.1 },
  },
  both: {
    fits: m => is(m, 'small') && !is(m, 'food', 'big') && 0.8,
    q: true,
    clause: '{I} and {other} had found {one} on the same morning, and neither would let go of it',
    now: '{other} and {I} have found {one} on the same morning, and neither will let go of it',
    tail: ['I saw it first. They touched it first. We have stood here since it got light.', 'It is not worth anything. We have agreed on that.'],
    you: 'seat',
    meets: ["Your hand is on {one}, and so is {other}’s. Both of you saw it at the same moment. Neither of you is pulling. It is only that neither of you is letting go."], // prettier-ignore
    feels: { wrong: 0.2 },
  },
}; // prettier-ignore

// ---------------------------------------------------------------- what one can do about it
// { can(m, h): whether, much(H, m, h, p): how much somebody like that leans to it, do: on a button, and as advice, did: how it goes on in the clause,
//   says: what one sees of it, does(H, h, p): what it is worth, and to whom, left: how the thing is left, for goes() }
const has = h =>
    !['missing', 'taken', 'feared', 'seen', 'vow', 'named', 'wager', 'owed', 'spoke', 'more'].includes(
      h.turn,
    ), // there is something one could put into somebody's hand
  open = h => has(h) && h.turn !== 'stuck' && !is(h.m, 'sign', 'place', 'deed');
export const ANSWERS = {
  keep: {
    can: (m, h) => open(h),
    much: (H, m, h, p) => 0.5 + (is(m, 'live') ? 0.5 * p.care : 0.2 * (m.coin ?? 0) * (1 - p.care)) + 0.3 * +is(m, 'fine'),
    do: 'Keep it',
    did: 'kept it',
    says: ['It is remarkable how quickly a thing is where it has always been.', 'It has a place of its own now. Nobody has decided that. It only is so.'],
    left: 'has',
  },
  eat: {
    can: (m, h) => open(h) && is(m, 'food', 'meat'),
    much: (H, m, h, p) => (H.hungry(p) ? 1.3 : 0.25) - 0.4 * +is(m, 'live') * p.care,
    do: 'Eat it',
    did: 'ate it',
    says: ['It tastes of what it is, and a little of the question.', 'That is that, then. Somebody always asks afterwards whether one has seen it.'],
    does(H, h, p) {
      p.bread += is(h.m, 'live') ? 3 : 1;
      H.ends(h, 'eaten');
    },
  },
  sell: {
    can: (m, h) => open(h) && (m.coin ?? 0) >= 1,
    much: (H, m, h, p) => 0.1 + 0.15 * m.coin * (H.poor(p) ? 2 : 0.6),
    do: 'Sell it',
    did: 'sold it',
    says: ['Whoever buys it does not ask, and looks round once on the way home.', 'It fetches a little more than it should. That is worth a thought, afterwards.'],
    does(H, h, p) {
      H.pays(h, p, round(h.m.coin * (h.turn === 'strange' ? 2 : 1)));
      goesOn(H, h, H.one(H.others(p)), { where: 'on a stall, for much less than it was worth' });
      H.ends(h, 'sold');
    },
  },
  give: {
    can: (m, h) => open(h) && !!h.q && !['swapped', 'both'].includes(h.turn),
    much: (H, m, h, p) => 0.1 + 0.5 * p.care,
    do: 'Give it to {other}',
    did: 'gave it to {other}',
    says: ['{other} says that it was not necessary, in the voice of somebody who has seen that it was not.', '{other} takes it with both hands, and now it is {other} who has it.'],
    does(H, h, p) {
      const q = H.person(h.q);
      H.trade.lives.happened({ who: [p.id], to: h.q, thing: h.m.one, did: 'gave', living: 1, good: 0.35 });
      goesOn(H, h, q, { where: 'on the step, with a note that said ‘for you’' });
      H.ends(h, 'given away');
    },
  },
  back: {
    can: (m, h) => ['swapped', 'both', 'owed'].includes(h.turn),
    much: (H, m, h, p) => 0.2 + 0.6 * p.care,
    do: h => (h.turn === 'owed' ? 'Give {other} what it was worth' : 'Let {other} have it'),
    did: h => (h.turn === 'owed' ? 'gave {other} what it was worth' : 'let {other} have it'),
    says: ['{other} had got ready for something longer, and has all of it left over.', '{other} thanks you, and goes, and turns round once, not sure who has won.'],
    does(H, h, p) {
      const q = H.person(h.q),
        n = h.turn === 'owed' ? min(floor(p.coin), max(1, round(h.m.coin))) : 0;
      if (q && n) ((p.coin -= n), (q.coin += n));
      H.trade.lives.happened({ who: [p.id], to: h.q, thing: h.m.one, did: 'gave it up', living: 1, good: 0.4 });
      H.ends(h, 'given back');
    },
  },
  hide: {
    can: (m, h) => open(h) && is(m, 'small') && !is(m, 'food'),
    much: (H, m, h, p) => 0.2 + 0.5 * H.temper(p).broods + 0.3 * +!!m.whose,
    how: H => ({ hid: H.one(['in the flour', 'up the chimney', 'under the hen that bites', 'in the roof', 'inside the other loaf', 'under the third stone from the door']) }), // prettier-ignore
    do: 'Hide it',
    did: 'hid it {hid}',
    says: ['Nobody has seen it. One walks quite differently past that place now.', 'It is hidden so well that one thinks of it all day.'],
    left: 'hidden',
  },
  well: {
    can: (m, h) => open(h) && is(m, 'small') && !is(m, 'food'),
    much: (H, m, h, p) => 0.15 + 0.25 * H.temper(p).bold + 0.3 * +is(m, 'strange', 'sharp'),
    do: 'Throw it down the well',
    did: 'threw it down the well',
    says: ['It takes longer than one would think, and then it makes a sound.', 'So. That is gone. Everybody here drinks from there, one remembers.'],
    left: 'well',
  },
  show: {
    can: (m, h) => (open(h) || h.turn === 'stuck' || h.turn === 'more') && (['strange', 'stuck', 'more'].includes(h.turn) || is(m, 'strange', 'fine')),
    much: (H, m, h, p) => 0.3 + 0.7 * H.temper(p).open + 0.3 * +H.poor(p),
    do: h => `Show ${h.turn === 'more' ? 'them' : 'it'} to people for a coin`,
    did: h => `showed ${h.turn === 'more' ? 'them' : 'it'} to people for a coin`,
    says: ['There are people standing in a line. There has never been a line here before. Some of them have come for the line.', 'They look, and nod, and go round to the end, and look again.'],
    left: 'shown',
  },
  ask: {
    can: (m, h) => (h.turn === 'turnsup' || h.turn === 'missing') && !is(m, 'food'),
    much: (H, m, h, p) => 0.2 + 0.6 * p.care,
    do: 'Ask everybody about it',
    did: 'asked at every door',
    says: ['Everybody has an idea, and it is always the neighbour.', 'By the evening they know about it as far as the bridge, and a little more than there is to know.'],
    left: 'asked',
  },
  accuse: {
    can: (m, h) => !!h.q && ['missing', 'taken', 'both'].includes(h.turn),
    much: (H, m, h, p) => 0.4 - 0.4 * p.care + 0.3 * H.temper(p).bold,
    do: h => (h.turn === 'both' ? 'Say that {other} is a thief' : 'Say that it was {other}'),
    did: h => (h.turn === 'both' ? 'said that {other} was a thief' : 'said that it was {other}'),
    says: ['{other} goes red, which proves it, or anything else.', 'It has been said now, and it stands about in the room like a third person.'],
    does: (H, h, p) => H.trade.lives.happened({ who: [p.id], to: h.q, thing: h.m.one, did: 'blamed', living: 1, wrong: 0.4 }),
    left: 'accused',
  },
  own: {
    can: (m, h) => h.turn === 'taken',
    much: (H, m, h, p) => 0.1 + 0.4 * H.temper(p).bold,
    do: 'Say that it is true',
    did: 'said that it was true',
    says: ['They take a step back, all of them, and look rather pleased.', 'It has never been so easy to get a place by the fire. Nobody sits on either side.'],
    does(H, h, p) {
      if (p.id === 'you') H.trade.want(H.trade.s.nodes[h.node].side, 'you', 0.8, H.trade.node[h.node].x, H.trade.node[h.node].z, h.m.from);
      H.calls(h, p, 'wicked');
      H.ends(h, 'feared');
    },
  },
  deny: {
    can: (m, h) => ['taken', 'owed'].includes(h.turn),
    much: () => 0.5,
    do: 'Say that it is not true',
    did: 'said that it was not true',
    says: ['“No, no,” they say, very kindly, and look at each other.', 'That is exactly what they thought you would say.'],
    left: 'denied',
  },
  tries: {
    can: (m, h) => ['wager', 'feared', 'vow'].includes(h.turn),
    much: (H, m, h, p) => 0.2 + 0.7 * H.temper(p).bold,
    do: h => ({ wager: 'Take the bet', vow: 'Keep to it' })[h.turn] ?? 'Go and face it',
    did: h => ({ wager: 'took the bet', vow: 'meant to keep to it' })[h.turn] ?? 'went to face it',
    says: ['It is said quickly. Then it is Tuesday, and one has to begin.', 'They will all be watching, but they say they will not.'],
    left: 'tries',
  },
  laugh: {
    can: (m, h) => ['wager', 'stuck', 'feared', 'named', 'vow', 'taken'].includes(h.turn) && !DID[m.k]?.startsWith('killed'),
    much: (H, m, h, p) => 0.2 + 0.4 * H.temper(p).open,
    do: 'Laugh about it',
    did: 'laughed about it',
    says: ['It takes a moment until the others are sure, and then they laugh as well.', 'It is the first time that anybody has laughed there since the roof.'],
    does(H, h, p) {
      H.trade.lives.happened({ who: H.others(p, 3).map(q => q.id), thing: p.name, did: 'laughed', living: 1, good: 0.3 });
      H.ends(h, 'laughed off');
    },
  },
  sneaks: {
    can: (m, h) => h.turn === 'vow',
    much: (H, m, h, p) => 0.5 - 0.3 * p.care + 0.3 * +H.hungry(p),
    do: 'Do it all the same, at night',
    did: 'did it all the same, at night',
    says: ['Nobody has seen it. One only has to go on looking like somebody who has not.', 'It is not breaking it if nobody is awake. That was never said, at least not on the chair.'],
    left: 'bears',
  },
  heeds: {
    can: (m, h) => ['spoke', 'seen', 'strange', 'more', 'stays'].includes(h.turn),
    much: (H, m, h, p) => 0.3 + 0.6 * H.temper(p).broods,
    do: 'Take it for a sign',
    did: 'took it for a sign',
    says: ['Of what? That will turn out. Most things do, if one has decided beforehand.', 'From now on there is an empty chair by the door, in case.'],
    left: 'heeds',
  },
  hush: {
    can: (m, h) => ['spoke', 'seen', 'more', 'feared', 'stuck', 'missing', 'named'].includes(h.turn),
    much: () => 0.35,
    do: 'Say nothing about it',
    did: 'said nothing about it',
    says: ['Nothing is said. One notices how often one is about to.', 'It is quite simple. One only must not be asked.'],
    left: 'bears',
  },
}; // prettier-ignore

// ---------------------------------------------------------------- what comes of it
// What a sign may have meant, once it has happened.
const COMES = {
  robbed: '# was robbed', killed: '# was killed', 'trader killed': '# was killed on the road', murdered: '# was found dead', waylaid: '# was set upon', died: '# died', 'died of wounds': '# died',
  'died waiting': '# died', 'got well': '# got well again', married: '# was married', 'came home': '# came home', 'gone wild': '# went into the wood and did not come back', 'chased out': '# was chased out',
  'held up': '# was held up on the road', 'hoard found': '# dug up a hoard', thrown: '# fell off a horse', crowned: '# was crowned', 'came home empty': '# came home with an empty cart',
}; // prettier-ignore
// How it was left, and what the thing is like, decide it: { left: (H, h, p, days) }. The word at the end is what the deed says (ENDS).
const ENDS = {
  'went off': '{it} that {I} had kept began to smell, and by the end the whole house knew of it',
  known: 'somebody knew {it} again that {I} had: it was {whose}’s, and now they wonder',
  stolen: '{it} that {I} had was gone one morning',
  left: '{it} that {I} had fed for so long went off without a word',
  'grown on': '{I} and {it} are not to be had one without the other any more',
  'old news': h => `nobody came to look at {it} any more, and {I} put ${h.turn === 'more' ? 'them' : 'it'} away`,
  found: 'what {I} had hidden {hid} was found there by {finder}',
  surfaced: '{it} that {I} had thrown down the well came up again, in {finder}’s bucket',
  owner: '{it} that {I} had asked about was {whose}’s, and has gone home to the family',
  claimed: '{I} had asked so long about {it} that {finder} said it was theirs, and it was not',
  'under the bed': '{I} had said it was {other}, and then {it} was under {my} own bed all the time',
  'at home': '{I} had asked at every door about {it}, and it was under {my} own bed all the time',
  caught: '{I} got {it} back from {finder}, who had no idea how it had got there, and said so several times',
  gone: '{I} never found out what had become of {it}',
  believed: h => `they believe {me} now: ${h.turn === 'both' ? '{other} is a thief' : 'it was {other}'}`,
  'not believed': 'they do not believe {me}, and nobody says so',
  forgotten: 'nobody remembers any more what they said of {me}',
  won: '{I} did it, before everybody, and {other} counted out {n} coin',
  lost: '{I} could not do it, and {other} has the {n} coin, and tells it well',
  over: '{I} went and stood before what {I} {was} afraid of, until it was only {one}',
  worse: '{I} {was} so afraid of {any} that now {finder} is afraid as well',
  broke: '{I} had sworn never to {so}, and was seen doing it',
  held: '{I} had sworn never to {so}, and has kept to it so long that nobody dares to mention it',
  off: '{it} that {I} had put on for a joke came off in the night, by itself',
  spread: '{finder} has now had it happen too, just as {I} told it',
  fulfilled: '{I} had taken {it} for a sign, and then {came}, and now everybody asks {me} what it will be next',
  nothing: '{I} had taken {it} for a sign, and nothing came of it, and {I} never spoke of it again',
}; // prettier-ignore
export const GOES = {
  has(H, h, p, days) {
    const { m } = h;
    if (is(m, 'live')) {
      if (p.bread > 0.5) p.bread -= h.who === 'you' ? +(H.r() < 0.05) : 0.05;
      else if (H.r() < 0.2) return over(H, h, p, 'left');
      if (days > 30 && h.who !== 'you') return over(H, h, p, 'grown on', { nick: bare(m.one) });
      if (days > 30 && !h.nick) H.calls(h, p, bare(m.one).split(' ').at(-1));
      if (h.who === 'you') return;
    } else if (is(m, 'food') && days > 7) return over(H, h, p, 'went off');
    if (m.whose && H.r() < 0.03) return over(H, h, p, 'known', { wrong: 0.4 });
    if ((m.coin ?? 0) > 1 && H.r() < 0.012 * m.coin) return gone(H, h, p);
    if (days > 50) H.ends(h, 'kept');
  },
  shown(H, h, p, days) {
    if (days <= 5) {
      H.pays(h, p, 1);
      const q = H.one(H.others(p));
      if (q) H.trade.lives.happened({ who: [q.id], thing: h.m.one, did: 'watched', wonder: 0.4 });
      return;
    }
    if (H.r() < 0.12 && h.turn !== 'stuck' && h.turn !== 'more') return gone(H, h, p);
    if (days > 12) over(H, h, p, h.turn === 'stuck' ? 'off' : 'old news');
  },
  hidden(H, h, p, days) {
    if (H.r() > 0.07) return days > 60 && H.ends(h, 'forgotten where');
    const q = H.one(H.others(p));
    if (q) over(H, h, p, 'found', { finder: q.name, next: () => goesOn(H, h, q, { where: h.hid }) });
  },
  well(H, h, p, days) {
    if (H.r() > 0.09) return days > 60 && H.ends(h, 'still down there');
    const q = H.one(H.others(p));
    if (q) over(H, h, p, 'surfaced', { finder: q.name, next: () => goesOn(H, h, q, { where: 'in the bucket, from the well' }) });
  },
  asked(H, h, p, days) {
    if (H.r() > 0.15) return days > 25 && H.ends(h, 'nobody knew');
    if (h.turn === 'missing') return h.thief ? caught(H, h, p) : over(H, h, p, 'at home');
    if (h.m.whose) return over(H, h, p, 'owner');
    const q = H.one(H.others(p));
    if (q) over(H, h, p, 'claimed', { finder: q.name, next: () => goesOn(H, h, q, { turn: 'both', q: p.id, other: p.name }) });
  },
  accused(H, h, p) {
    if (H.r() > 0.2) return;
    if (h.thief) return h.thief === h.q ? caught(H, h, p) : over(H, h, p, H.r() < 0.5 ? 'believed' : 'not believed', { shame: true }); // it was somebody else
    if (h.turn !== 'missing' || H.r() < 0.5) return over(H, h, p, 'believed', { shame: true });
    over(H, h, p, 'under the bed', { wrong: 0.5 });
  },
  denied(H, h, p) {
    if (H.r() < 0.12) over(H, h, p, H.r() < 0.5 ? 'forgotten' : 'not believed');
  },
  tries(H, h, p, days) {
    if (days < (h.days ?? 4)) return;
    const did = !h.need && H.r() < 0.35 + 0.4 * H.temper(p).bold;
    if (h.turn === 'wager') return settles(H, h, p, did);
    if (h.turn === 'vow') return over(H, h, p, did ? 'held' : 'broke');
    if (did) return over(H, h, p, 'over');
    spreads(H, h, p, 'worse');
  },
  heeds(H, h, p, days) {
    if (days < 20 && H.r() < 0.05) return spreads(H, h, p, 'spread');
    if (days < 3) return;
    // whatever happens next here is what it meant
    const { x, z } = H.trade.node[h.node],
      e = H.trade.ledger?.deeds({ kind: Object.keys(COMES), since: h.since + 1, x, z, r: 900 }, 6).find(e => typeof e.name === 'string' && e.name !== p.name); // prettier-ignore
    if (e) {
      Object.assign(h, { came: COMES[e.kind].replace('#', e.name), e: e.id });
      H.trade.lives.happened({ who: H.others(p, 3).map(q => q.id), thing: h.m.one, did: 'heard', wonder: 0.6 });
      over(H, h, p, 'fulfilled', { nick: 'knowing' });
    } else if (days > 40) over(H, h, p, 'nothing');
  },
  bears(H, h, p, days) {
    if (h.turn === 'stuck' && H.r() < 0.1) return over(H, h, p, 'off');
    if (h.turn === 'vow' && H.r() < 0.05) return over(H, h, p, 'broke');
    if (h.turn === 'feared' && H.r() < 0.03) return spreads(H, h, p, 'worse');
    if (days > 25) H.ends(h, 'passed');
  },
}; // prettier-ignore

// It is over for this one, and written down. next: what it is the beginning of, for somebody else.
function over(H, h, p, how, { finder, wrong, nick, shame, next } = {}) {
  if (finder) h.finder = finder;
  told(H, h, p, how);
  const { x, z } = H.trade.node[h.node];
  if (how === 'known' && p.id === 'you') H.trade.want(H.trade.s.nodes[h.node].side, 'you', 0.8, x, z, h.e); // it is on them, so it must have been them
  if (wrong && h.q && how === 'under the bed') H.trade.lives.happened({ who: [p.id], to: h.q, thing: h.m.one, did: 'accused', living: 1, wrong }); // prettier-ignore
  else if (wrong) H.trade.lives.happened({ who: H.others(p, 2).map(q => q.id), thing: p.name, did: 'suspected', living: 1, wrong }); // prettier-ignore
  if (shame && h.q)
    H.trade.lives.happened({ who: [h.q], thing: 'what they said', did: 'was blamed', wrong: 0.5 });
  if (nick && !h.nick) H.calls(h, p, nick.split(' ').at(-1));
  H.ends(h, how);
  next?.();
}
// A bet is paid by whoever has lost it, as far as they have it.
export function settles(H, h, p, won) {
  const q = H.person(h.q),
    [from, to] = won ? [q, p] : [p, q];
  h.n = max(1, min(h.n, floor(from?.coin ?? 0)));
  if (from && to && from.coin >= h.n) ((from.coin -= h.n), (to.coin += h.n));
  over(H, h, p, won ? 'won' : 'lost');
}
// Somebody else has it now, and it is their turn to wonder.
function goesOn(H, h, q, { turn, ...o }) {
  if (!q || q.gone || q.id === 'you' || (h.m.past ?? 0) > 6) return null;
  const m = { ...h.m, past: (h.m.past ?? 0) + 1 };
  turn ??= is(m, 'live') ? 'stays' : 'turnsup';
  if (!TURNS[turn].fits(m)) return null;
  const more = o.where && !is(m, 'live') ? {} : (TURNS[turn].how?.(H, m, h, H.trade.node[q.node]) ?? {});
  return H.begin(
    q,
    'odd',
    { turn, m, key: `${turn} ${m.k}`, e: h.e, ...more, ...(is(m, 'live') ? {} : o) },
    q.node,
  );
}
// It has been taken: one of them misses it, and another has something they cannot well show.
function gone(H, h, p) {
  const [thief, other] = H.some(H.others(p), 2);
  if (!thief) return;
  over(H, h, p, 'stolen', {
    next() {
      // thief: it is really there, and nowhere else
      const it = {
        turn: 'missing',
        thief: thief.id,
        m: h.m,
        key: `missing ${h.m.k}`,
        e: h.e,
        q: (other ?? thief).id,
        other: (other ?? thief).name,
      };
      if (TURNS.missing.fits(h.m)) H.begin(p, 'odd', it, h.node);
      goesOn(H, h, thief, { where: 'in {my} own coat, and had no idea how it had got there' });
    },
  });
}
// Whoever took it is found with it, if they still have it.
function caught(H, h, p) {
  const o = H.s.live.find(o => o.who === h.thief && o.kind === 'odd' && !o.over && o.m.k === h.m.k),
    q = H.person(h.thief);
  if (!o || !q || q.gone) return over(H, h, p, 'gone');
  over(H, h, p, 'caught', { finder: q.name });
  H.trade.lives.happened({ who: [p.id], to: q.id, thing: h.m.one, did: 'was robbed', living: 1, wrong: 0.5 });
  H.ends(o, 'taken back');
}
function spreads(H, h, p, how) {
  const q = H.one(H.others(p).filter(q => !H.has(q, h.key)));
  if (!q) return;
  over(H, h, p, how, { finder: q.name, next: () => H.begin(q, 'odd', { turn: h.turn, m: { ...h.m, past: (h.m.past ?? 0) + 1 }, so: h.so, where: h.where, q: h.q === q.id ? p.id : h.q, other: h.q === q.id ? p.name : h.other, key: `${h.turn} ${h.m.k}`, e: h.e }, q.node) }); // prettier-ignore
}
function told(H, h, p, end) {
  const { m, turn, did, so, came, where, hid, dead, finder, n } = h;
  return H.tells(h, 'odd', p, {
    turn,
    one: m.one,
    ...(m.many && { many: m.many }),
    ...(m.is && { is: m.is }),
    ...(end ? { end } : { did }),
    ...Object.fromEntries(Object.entries({ so, came, where, hid, dead, finder, n, of: h.other, mind: h.q, whose: m.whose }).filter(([, v]) => v !== undefined)), // prettier-ignore
    w: end ? 1 : 0,
    also: m.from,
  });
}

// ---------------------------------------------------------------- as one of the kinds of happens.js
export const odd = (CREATURES, THINGS) => ({
  many: true, // it can come to somebody again, only never the same one (h.key)
  fits(H, p, n) {
    const you = p.id === 'you',
      l = [];
    for (let i = 0; i < 7; i++) {
      const m = H.one(Object.values(MATTERS))(H, p, n, CREATURES, THINGS);
      if (!m) continue;
      if (you && is(m, 'live') && (!is(m, 'drawn') || m.k === 'crow')) continue; // it has to be seen
      m.coin = m.coin && round(m.coin * 10) / 10;
      for (const [turn, T] of Object.entries(TURNS)) {
        const k = +T.fits(m) || 0;
        if (
          !k ||
          (you && (!T.you || (T.you === 'thing' && !(m.k in THINGS) && !m.many))) ||
          H.has(p, `${turn} ${m.k}`)
        )
          continue;
        // what has come of something that really happened comes first
        l.push([k * (m.from || is(m, 'lots', 'minded') ? 2 : 1), turn, m]);
      }
    }
    while (l.length) {
      const o = H.by(l, o => o[0]),
        [, turn, m] = o,
        T = TURNS[turn],
        q = H.one(H.r() < 0.7 ? H.others(p) : H.near(n).flatMap(id => H.people(id))) ?? H.one(H.others(p));
      l.splice(l.indexOf(o), 1);
      if (T.q && !q) continue;
      const more = T.how ? T.how(H, m, null, n, p) : {};
      if (!more) continue;
      const { from, ...rest } = more;
      return { k: 9, turn, m: from ? { ...m, from } : m, key: `${turn} ${m.k}`, ...rest, ...(q && { q: q.id, other: q.name }), ...(m.from || from ? { from: m.from ?? from } : {}) }; // prettier-ignore
    }
    return null;
  },
  ways: Object.fromEntries(
    Object.entries(ANSWERS).map(([k, A]) => [
      k,
      {
        can: h => !!A.can(h.m, h),
        much: (H, h, p) => max(0, A.much(H, h.m, h, p)),
        does(H, h, p) {
          Object.assign(h, A.how?.(H));
          h.left = A.left;
          told(H, h, p);
          H.trade.lives.happened({ who: [p.id], thing: is(h.m, 'deed') ? 'what they said' : h.m.one, did: h.turn === 'turnsup' ? 'found' : 'watched', ...TURNS[h.turn].feels }); // prettier-ignore
          A.does?.(H, h, p);
        },
      },
    ]),
  ),
  goes: (H, h, p) => (GOES[h.left] ? GOES[h.left](H, h, p, H.day - h.since) : H.ends(h, h.did)),
});

// ---------------------------------------------------------------- in words
// A happening or its deed (e), as who says it: 'I', 'you' or a name. Whoever has been named once is 'they' after that.
const VOICE = {
    I: { I: 'I', me: 'me', my: 'my', was: 'was' },
    you: { I: 'you', me: 'you', my: 'your', was: 'were' },
  },
  THEY = { I: 'they', me: 'them', my: 'their', was: 'were' };
export function put(s, e, who) {
  if (typeof s === 'function') s = s(e);
  const m = e.m ?? e,
    W = { one: m.one, bare: bare(m.one ?? ''), it: e.turn === 'more' ? `the ${m.many}` : the(m), many: m.many ?? m.one, any: m.many ?? m.one, whose: m.whose, other: e.m ? e.other : e.of }, // prettier-ignore
    inner = a => a.replace(/\{(so|where|hid)\}/g, (a, k) => e[k] ?? a);
  let named = false,
    last = null;
  return inner(inner(s)).replace(/\{(\w+)\}/g, (a, k) => {
    if (!(k in THEY)) return W[k] ?? e[k] ?? a;
    if (VOICE[who]) return VOICE[who][k];
    if (k === 'was') return last === 'they' ? 'were' : 'was';
    if (named) return (last = THEY[k]);
    named = true;
    return (last = k === 'my' ? `${who}’s` : who);
  });
}
// The whole of it as one deed tells it: what was the matter and what was done about it, or how it ended.
export function whole(e, who) {
  if (e.end) return put(ENDS[e.end], e, who);
  if (!e.did && TURNS[e.turn].now) return put(TURNS[e.turn].now, e, who);
  const { clause } = TURNS[e.turn],
    first = put(clause, e, who),
    same = clause.startsWith('{I} ') && !/ and |, /.test(clause); // the one who did it is the one the sentence is about
  return (
    first +
    (e.did
      ? `, and ${(same ? '' : put('{I} ', e, VOICE[who] ? who : who.split(' of ')[0])) + put(ANSWERS[e.did].did, e, VOICE[who] ? who : who.split(' of ')[0])}`
      : '')
  );
}
// As happenwords.js has it for the other kinds: what is met, how somebody asks about it, and the ways.
export function words(h) {
  const T = TURNS[h.turn],
    pick = l => l[h.id % l.length];
  return {
    met: T.meets && up(put(pick(T.meets), h, 'you')),
    asks: [`${up(put(T.now ?? T.clause, h, 'I'))}.`, put(pick(T.tail), h, 'I')],
    ways: Object.fromEntries(Object.entries(ANSWERS).map(([k, A]) => [k, { do: put(A.do, h, 'you'), tell: put(A.do, h, 'you'), says: up(put(pick(A.says), h, 'you')) }])), // prettier-ignore
  };
}
export const ENDINGS = Object.keys(ENDS);
// What it was in the end, for whoever plays; null if there is nothing to say.
export const ended = (h, who) => (ENDS[h.how] ? `${up(put(ENDS[h.how], h, who))}.` : null);
