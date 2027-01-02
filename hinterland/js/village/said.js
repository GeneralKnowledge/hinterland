// The record in the words of one of them, talking to the stranger. Nothing is said that they do not know, and what they would rather keep to
// themselves (lives/days.js, silent) is not said either.
import { now } from 'record/form.js';
import { YEAR } from 'lives/days.js';
import { creed } from 'base/bonds.js';
import { hash } from 'base/random.js';
import { tells } from 'base/dwelt.js';
import { FOR, words, asks, odd } from 'base/rites.js';
import { OMENS } from 'lives/omens.js';
import { WORDS, TRADE, good } from 'lives/words.js';
import { CUSTOMS } from 'lives/feasts.js';
import { wind } from '../asking.js';

const many = (n, a, b = a + 's') => `${n} ${n === 1 ? a : b}`,
  up = s => s[0].toUpperCase() + s.slice(1),
  GOODS = { grain: 'grain', flour: 'flour', bread: 'bread', meat: 'fish and meat', food: 'food', eggs: 'eggs', milk: 'milk', cheese: 'cheese', wool: 'wool', herbs: 'flowers and mushrooms' }, // prettier-ignore
  BEASTS = { cow: ['a cow', 'cows'], donkey: ['a donkey', 'donkeys'], ox: ['an ox', 'oxen'], pig: ['a pig', 'pigs'], goose: ['a goose', 'geese'], goat: ['a goat', 'goats'], sheep: ['a sheep', 'sheep'], hen: ['a hen', 'hens'], cock: ['a cock', 'cocks'], chick: ['a chick', 'chicks'], kid: ['a kid', 'kids'], lamb: ['a lamb', 'lambs'], dog: ['a dog', 'dogs'], cat: ['a cat', 'cats'] }; // prettier-ignore
const beast = (k, n = 1) => BEASTS[k] && (n > 1 ? `${n} ${BEASTS[k][1]}` : BEASTS[k][0]),
  of = e =>
    e.what === 'coin'
      ? many(e.n, 'coin')
      : (beast(e.what, e.n) ?? good(e.what) ?? `some ${GOODS[e.what] ?? 'food'}`);
export const WORK = {
  farmer: 'works the fields',
  baker: 'bakes for the town',
  weaver: 'weaves',
  miller: 'keeps the mill',
  guard: 'comes from a family of guards',
  fisher: 'fishes the lake',
  smith: 'works iron',
  woodcutter: 'cuts wood',
  merchant: 'trades',
  innkeeper: 'keeps the inn',
  healer: 'lives alone in the wood and makes medicine',
  outcast: 'was sent away, and lives out here',
};
const ONE = ['wife', 'husband', 'mother', 'father'],
  // what somebody was accused of
  DEED = { squeezed: 'taking more than the toll', theft: 'stealing', waived: 'letting people through without the toll', lookedaway: 'looking away', hushed: 'asking money for silence', tookback: 'taking what was not theirs', spared: 'sparing a friend', slighted: 'giving a post to a friend', struck: 'striking somebody', killed: 'killing', defaulted: 'not paying a debt', bribed: 'paying people to be on one side', forbidden: 'going on with what was forbidden' }; // prettier-ignore
// Strangers in the forest have no place in the record but what was written down when it happened.
const foe = ({ more: m }, first) => (m.name ? `${m.name}${m.of ? ` of ${m.of}` : ''}` : m.of ? (first ? up(m.of) : m.of) : first ? 'Somebody' : 'somebody'); // prettier-ignore
const NOTABLE = 0.2; // from here on a feeling is worth a word

export class Said {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  ago(day) {
    const n = this.b.day - day,
      y = Math.round(n / YEAR);
    return n < 1 ? 'today' : n < 2 ? 'yesterday' : n < 9 ? 'a few days ago' : n < 20 ? 'a week or two ago' : n < YEAR * 0.7 ? 'earlier this year' : y <= 1 ? 'about a year ago' : `${y} years ago`; // prettier-ignore
  }
  // Somebody as `me` would name them; as anybody would, where me is null. how: 'by' or 'to' in the sentence.
  name(me, id, how = 'to') {
    const { L, b } = this;
    if (!id) return how === 'by' ? 'somebody' : 'somebody';
    if (id === me) return how === 'by' ? 'I' : 'me';
    if (id === L.rest.you) return 'you';
    if (id[0] === 'h') {
      if (me && id === L.home(me)) return how === 'by' ? 'we' : 'us';
      if (L.played && id === L.home(L.played)) return 'your house';
      return b.members(id).length ? `${this.name(me, L.head(id))}’s house` : 'a house that stands empty now';
    }
    if (id[0] === 's') return b.get(id).name;
    const kin = me && L.kin.of(me, id)?.word;
    if (ONE.includes(kin)) return `my ${kin}`; // there is only one
    return kin ? `my ${kin} ${b.get(id).name}` : b.get(id).name;
  }
  post(o) {
    const r = this.b.get(o);
    return r.what === 'leader' ? `the one who speaks for ${this.b.get(r.of).name}` : r.what;
  }
  // What happened, as a sentence without its full stop. e: an event, or an event as it is believed.
  what(me, e) {
    const { b } = this,
      S = this.name(me, e.by, 'by'),
      O = this.name(me, e.to),
      O1 = this.name(me, e.to, 'by'),
      were = x => (x === 'you' || x === 'we' ? 'were' : 'was'),
      their = x => ({ I: 'my', you: 'your', we: 'our' })[x] ?? ['his', 'her'][e.to && b.get(e.to).sex] ?? 'their', // prettier-ignore
      wish = x => (x.more?.for ? ` for ${FOR[x.more.for].wish}` : ''),
      their1 = x => ({ I: 'my', you: 'your' })[x] ?? ['his', 'her'][e.by && b.get(e.by).sex] ?? 'their',
      deed = this.#deed(e);
    // prettier-ignore
    switch (e.kind) {
      case 'harvest': return { poor: 'the harvest was poor', fair: 'the harvest was fair', good: 'the harvest was good' }[e.what];
      case 'waived': return `${S} let ${O} through the gate without paying the toll`;
      case 'squeezed': return `${S} made ${O} pay ${many(e.n, 'coin')} more than the toll, and kept it`;
      case 'theft': return `${S} stole ${of(e)} from ${O}`;
      case 'tookback': return `${S} took ${of(e)} from ${O} to get even`;
      case 'hungry': return `there was not enough to eat at ${this.name(me, e.who[0]) === 'us' ? 'our house' : this.name(me, e.who[0])}`;
      case 'refused': return `${S} would not give ${O} any food`;
      case 'helped': return `${S} gave ${O} ${of(e)} when it was needed`;
      case 'lent': return `${S} lent ${O} ${of(e)}${e.more?.back > e.n ? `, and wants ${e.more.back} back` : ''}`;
      case 'lentcow': return `${S} let ${O} have the cow ${b.get(e.what)?.name}, to keep and milk for half`;
      case 'tookcow': return `${S} fetched the cow ${b.get(e.what)?.name} back from ${O}`;
      case 'lostkey': return `${S} lost the key to ${{ I: 'my', you: 'your', we: 'our' }[S] ?? 'their'} money chest`;
      case 'foundkey': return `${S} found the key ${O} had lost, and brought it back`;
      case 'keptkey': return `${S} found the key ${O} had lost, and told nobody`;
      case 'envies': return `${S} began to resent how much ${O1} ${{ I: 'have', you: 'have', we: 'have' }[O1] ?? 'has'}`;
      case 'stood': return `${S} stood up and asked for ${this.name(me, e.to) === 'me' ? 'my' : `${O}’s`} place as leader, and ${e.n} of ${e.more.of} were for it${e.more.won ? '' : ', which was not enough'}`;
      case 'soldcow': return `${S} sold ${O} the cow ${b.get(e.what)?.name}${e.n ? ` for ${many(e.n, 'coin')}` : ''}`;
      case 'calved': return `the cow ${b.get(e.what)?.name} had a calf`;
      case 'lostcow': return `the cow ${b.get(e.what)?.name} died`;
      case 'fox': return `a fox took ${beast(e.what)} from ${O}`;
      case 'strayed': return `${beast(e.what)} was gone from ${O}, and nobody saw who took it`;
      case 'brought': return `${S} brought ${O} ${beast(e.what)} back`;
      case 'returned': return `${S} gave ${O} ${of(e)}, for an old favour`;
      case 'paid': return `${S} paid ${O} back`;
      case 'defaulted': return `${S} never paid ${O} back`;
      case 'forgave': return `${S} forgave ${O}`;
      case 'quarrel': return `${S} had words with ${O}${e.more?.feast ? ', at the feast, with everybody sitting there' : e.more?.over ? ` about ${e.more.over}` : ''}`;
      case 'feast': return `${e.more.name} was kept in ${b.get(e.place).name}, and ${{ good: 'nobody went home hungry', fair: 'there was just enough', poor: 'there was hardly anything on the tables' }[e.what]}`;
      case 'hunted': return `${S}${e.who.length ? ` and ${many(e.who.length, 'other')}` : ''} brought home ${e.what === 'boar' ? 'a boar' : 'a stag'} for the feast`;
      case 'emptyhanded': return `${S} hunted for days for the feast, and came home with nothing`;
      case 'stinted': return `${S} brought next to nothing to the feast, with full shelves at home`;
      case 'provided': return `${S} brought something for the feast`;
      case 'present': return `${S} gave ${O} a present at the feast`;
      case 'offered': return `${S} and ${many(e.who.length - 1, 'other')} gave a part of the feast to ${e.more.to ? `the ${e.more.to}` : 'what they believe in'}`;
      case 'swore': return `${S} swore in front of everybody to pay ${O} back before the next feast`;
      case 'keptword': return `${S} had sworn to pay a debt, and did`;
      case 'brokeword': return `${S} had sworn in front of everybody to pay a debt, and did not`;
      case 'newway': return `it was settled that from now on we ${e.more.now ? '' : 'no longer '}${CUSTOMS[e.what].does} on ${e.more.name}`;
      case 'madeup': return `${S} made peace with ${O}`;
      case 'turnedaway': return `${S} would not make peace with ${O}`;
      case 'madegood': return `${S} paid ${O} ${many(e.n, 'coin')} to make up for it`;
      case 'hushed': return `${S} asked ${O} for money to keep quiet`;
      case 'accused': return `${S} brought ${O} before ${this.L.court ?? 'the elder'}${deed.replace(' of ', ' for ')}`;
      case 'punished': return `${O1} ${were(O1)} found guilty${deed}${e.n ? ` and had to pay ${many(e.n, 'coin')}` : ''}`;
      case 'spared': return `${S} let ${O} go, with everything that spoke against ${O === 'me' ? 'me' : O === 'you' ? 'you' : 'them'}`;
      case 'cleared': return `${S} did not believe it of ${O}`;
      case 'dismissed': return `${O1} lost ${their(O1)} place as ${this.post(e.what)}${deed.replace(' of ', ' for ')}`;
      case 'appointed': return `${S} made ${O} ${this.post(e.what)}`;
      case 'slighted': return `${S} passed ${O} over for ${this.post(e.what)}`;
      case 'missing': return `${S} counted the tolls, and ${many(e.n, 'coin')} ${e.n === 1 ? 'was' : 'were'} missing`;
      case 'lookedaway': return `${S} found out about ${O} and said nothing`;
      case 'ill': return `${O1} fell ill`;
      case 'withdrew': return `${S} went to live alone in the wood`;
      case 'shunned': return `people here stopped talking to ${O}`;
      case 'sentfor': return `${S} sent for ${O === 'me' ? 'me' : O}, because ${this.name(me, e.who[0], 'by')} ${were(this.name(me, e.who[0], 'by'))} ill`;
      case 'healed': return `${S} brought ${O === 'I' ? 'me' : O} through an illness`;
      case 'lostone': return `${S} gave ${O} medicine, and ${O1} died all the same`;
      case 'born': return `${S} had a child, ${this.b.get(e.to).name}`;
      case 'wed': return `${S} married ${O}`;
      case 'moved': return `${S} moved to ${this.b.get(e.place).name}`;
      case 'takenin': return `${S} took in ${e.who.map(x => this.b.get(x).name).join(' and ')}, who had nobody left`;
      case 'leader': return `${S} became ${e.place ? `the one who speaks for ${this.b.get(e.place).name}` : 'leader'}`;
      case 'setupon':
        if (/raid|war/.test(e.what)) return e.more.began ? `${O} went with the others to attack ${foe(e)}` : `${foe(e, true)} came with others ${e.what === 'raid' ? 'to rob the place' : 'to take the place'}, and ${O} stood in their way`; // prettier-ignore
        return e.more.began ? `${O} and the others fell out with ${foe(e)} on the forest road` : `${foe(e, true)} set upon ${O} on the forest road`; // prettier-ignore
      case 'died': {
        // by whom, if whoever tells it knows
        const f = e.what === 'violence' && e.why.map(i => this.b.get(i)).find(x => x.kind === 'setupon' && (!me || this.b.knows(me, x.id)));
        if (f) return `${this.name(me, e.to, 'by')} was killed by ${foe(f)}, ${/raid|war/.test(f.what) ? (f.more.began ? 'in an attack on them' : `when ${f.what === 'raid' ? 'the place was robbed' : 'the place was attacked'}`) : 'on the forest road'}`; // prettier-ignore
        return `${this.name(me, e.day > 0 ? e.to : e.by, 'by')} died${{ age: ' of old age', illness: ' of an illness', violence: ' by somebody’s hand', hunger: ' of hunger and cold', birth: ' in childbirth', fall: ' of a fall', war: ' in the war', 'something in the night': ' of something that came in the night' }[e.what] ?? ''}`;
      }
      case 'trade': return `${this.name(me, e.who[0], 'by')} began to bake`;
      case 'gave': return `${S} gave ${O} ${of(e)}`;
      case 'struck': return `${S} struck ${O}`;
      case 'killed': return `${S} killed ${O}`;
      case 'drought': return 'it stopped raining';
      case 'rain': return `the rain came back, after ${many(e.n, 'day')}`;
      case 'sign': return `${S} tried something of ${their1(S)} own, and swore${wish(e)} it had helped`;
      case 'claimed': return `${S} told everybody who would listen what to do${wish(e)}`;
      case 'tried': return `${S} did as ${O1} said`;
      case 'seemed': return e.n > 1 ? `${S} and ${many(e.n - 1, 'other')} did it together${wish(e)}, and then it came` : `${S} did it alone${wish(e)}, and then it came`;
      case 'stricter': return `${S} said it had not been done well enough, and changed it`;
      case 'split': return `${S} said it was being done wrongly, and began a way of ${their1(S)} own`;
      case 'founded': return `people began to call ${S === 'I' ? 'us' : `${S} and the others`} ${b.get(e.what).name}`;
      case 'follows': return `${S} now speaks for ${b.get(e.what).name}`;
      case 'forbade': return `${S} forbade what ${b.get(e.what).name} do`;
      case 'wentwild': return `${S} went to live in the wood, with ${many(e.who.length - 1, 'other')} of ${b.get(e.what).name}`;
      case 'cameback': return `${S} came home from ${b.get(e.what).name}`;
      case 'ended': return e.more?.how === 'custom' ? `nobody spoke of ${b.get(e.what).name} any more, because everybody does it now` : `it was over with ${b.get(e.what).name}`;
      case 'raised': return `${S} and ${many(e.n - 1, 'other')} began to build a church in ${b.get(e.place).name}`;
      case 'tookover': return `${S} and the others took over the empty church`;
      case 'fellempty': return `hardly anybody goes to the church in ${b.get(e.place).name} any more`;
      case 'reopened': return `people go to the church in ${b.get(e.place).name} again`;
      case 'blamed': return `${S} said that ill luck comes from ${O}`;
      case 'tookroad': return `${S} took to the road`;
      case 'arrived': return `${S} came here, with something to tell everybody`;
      case 'movedon': return `${S} went on to another place${e.more?.listened ? '' : ', because nobody listened'}`;
      case 'stayed': return `${S} stayed, because ${many(e.n, 'person', 'people')} listened`;
      case 'dreamt': return `${S} dreamt of ${O}`;
      case 'rescued': return `${S} helped ${O} when nobody else did`;
      case 'hosted': return `${S} had ${O} in by the fire${e.what ? ', and shared what there was' : ''}`;
      case 'fed': return `${S} gave ${O} something to eat at the door`;
      case 'camebegging': return `${S} came here with nothing${e.who.length > 1 ? `, and ${many(e.who.length - 1, 'child', 'children')}` : ''}`;
      case 'tookon': return `${S} found work and a roof for ${O}`;
      case 'wenton': return `${S} went on, because there was nothing here for ${{ I: 'me' }[S] ?? 'them'}`;
      case 'goeswith': return `${S} began to go about with ${O}`;
      case 'wentaway': return `${S} had enough of going about with ${O}`;
      case 'gathered': return `people began to talk of ${b.get(e.what).name}, ${e.n} of them`;
      case 'bribed': return e.more.took ? `${S} paid ${O} ${many(e.n, 'coin')} to be on ${their1(S)} side` : `${S} offered ${O} ${many(e.n, 'coin')} to be on ${their1(S)} side, and ${O1} would not have it`;
      case 'lifted': return `${S} allowed again what ${b.get(e.what).name} do`;
      case 'ousted': return e.more.won ? `${S} pushed ${O} out${!e.what ? '' : b.get(e.what).name ? `, and leads ${b.get(e.what).name} now` : `, and is ${this.post(e.what)} now`}` : `${S} wanted to push ${O} out${e.what ? ` of ${b.get(e.what).name}` : ''}, and only ${e.n} of ${e.more.of} were for it`;
      case 'ruled': return `${b.get(e.place).name} began to be ruled by what ${b.get(e.what).name} believe`;
      case 'unruled': return `it was over with the rule of ${e.what ? b.get(e.what).name : 'the believers'} in ${b.get(e.place).name}`;
      case 'darksun': return 'the sun went dark at noon';
      case 'redmoon': return 'the moon turned red';
      case 'saidso': return `${S} said afterwards that ${S === "I" ? "I" : S === "you" ? "you" : ["he", "she"][e.by && b.get(e.by).sex] ?? "they"} had known it`;
      case 'foretold': return `${S} said that ${OMENS[e.more.omen].says}`;
      case 'cametrue': return `${S} had said that ${OMENS[e.more.omen].says}, and so it was`;
      case 'notcome': return `${S} had said that ${OMENS[e.more.omen].says}, and nothing came of it`;
      case 'banished': return `${S} sent ${O} away for good${deed.replace(' of ', ' for ')}`;
      case 'pardoned': return e.more.how === 'wronged' ? `it came out that ${O1} never did it, and ${S} let ${O} come home` : `${S} let ${O} come back`;
      case 'refusedhome': return `${O1} asked to come back, and ${S} said no`;
      case 'unbidden': return `${S} came back, although ${S === 'I' ? 'I' : S === 'you' ? 'you' : 'they'} had been sent away`;
      case 'forbidden': return `${S} went on with what had been forbidden`;
      case 'broughtout': return `${S} brought ${O} ${of(e)}, out in the wood`;
      case 'sentoff': return `somebody was sent away from ${e.more.town}`;
      case 'wandered': return `${S} went on to another wood`;
      case 'broke': return `${S} broke a promise to ${O}`;
      case 'gavehands': return `${O1} could not pay, and ${their(O1)} household belongs to the house of ${e.more.house} now`;
      case 'handeddown': return `${S} told ${O} that ${this.what(me, b.get(e.why[0])) ?? 'there was something once'}${e.more.no ? `, and ${O1} would not hear it` : ''}`;
      case 'undone': if (e.to === me) return 'it was too much for me, and I would rather not say what I did';
    }
    // what passes between people (lives/words.js): whoever a sentence begins with is named as the one who does something
    const parts = WORDS[e.kind]?.(e);
    if (parts) return parts.map((x, i) => (x.who ? this.name(me, x.who) : x === 'S' || x === 'O' ? this.name(me, x === 'S' ? e.by : e.to, i ? 'to' : 'by') : x)).join('').replace(/the (hands|house) of (me|us)\b/, (_, w, x) => `${x === 'me' ? 'my' : 'our'} ${w}`).replace(/ of (me|us)\b/, (_, x) => ` of ${x === 'me' ? 'mine' : 'ours'}`); // prettier-ignore
    return null;
  }
  // What a verdict goes back to, as the end of a sentence.
  #deed(e) {
    for (let x = e, i = 0; x && i < 5; i++) {
      if (i && DEED[x.kind]) return ` of ${DEED[x.kind]}`;
      x = x.why?.length ? this.b.get(x.why.at(-1)) : null;
    }
    return '';
  }
  // The same with when it was and how they know. k: what they know of it.
  told(me, k) {
    const e = this.L.believed(k),
      s = this.what(me, e);
    if (!s) return null;
    const mine = [e.by, e.to].includes(me) || e.to === this.L.home(me),
      how = mine
        ? ''
        : k.how === 'saw'
          ? ' I was there.'
          : k.how === 'worked out' && !mine && e.more?.trace && k.sure > 0.4
            ? ` Nobody told me. ${this.L.home(e.by) === this.L.home(me) ? 'I saw what came home' : `There was ${e.more.trace}`}, and I can add up.`
            : k.from && this.b.is(k.from)
              ? ` ${up(this.name(me, k.from, 'by'))} told me${k.sure < 0.5 ? ', and I only half believe it' : ''}.`
              : k.sure < 0.5
                ? ' At least I think so.'
                : '';
    const when = this.ago(e.day);
    return `${up(when)} ${s}.${how}`;
  }
  // What they would tell the stranger of all they know, the weightiest and newest first.
  news(me, most = 4) {
    const { L, b } = this,
      { you } = L,
      size = { framed: 4, eloped: 4, clearedname: 4, heldover: 3, keptall: 2.8, forbadematch: 2.4, brokefaith: 2.4, buried: 2.4, passedover: 2, warnedof: 2, rivals: 1.8, refusedhand: 1.6, feast: 2, hunted: 2.2, emptyhanded: 1.4, stinted: 2, provided: 0.9, present: 0.8, offered: 0.8, swore: 1.4, keptword: 1.4, brokeword: 2.4, newway: 1.2, theft: 3, killed: 6, struck: 3, squeezed: 3, spared: 2.5, seemed: 2.6, founded: 3, forbade: 3, wentwild: 4, cameback: 3, shunned: 2.6, blamed: 1.6, split: 2, custom: 0, darksun: 4, redmoon: 2.2, saidso: 1.4, raised: 4, tookover: 3.4, fellempty: 2, reopened: 2, stayed: 2, arrived: 1.4, sign: 1.1, claimed: 0.8, tried: 0.7, stricter: 0.7, rain: 0.9, drought: 0.9, tookroad: 2, slighted: 2, dismissed: 3, punished: 2.5, died: 3, stood: 4, soldcow: 2, calved: 1.8, lostcow: 2.4, fox: 1.2, strayed: 2.6, envies: 0.8, keptkey: 2, lostkey: 0.9, wed: 2.5, born: 1.6, healed: 1.7, lostone: 3, withdrew: 1.6, accused: 1.6, leader: 2.5, quarrel: 1.6, hushed: 2, tookback: 2.5, takenin: 2.5, bound: 1.5, beat: 1.8, shown: 0.4, ranhome: 2.4, sentback: 2.4, learned: 1.8, tookshop: 2.6, shutshop: 2, tookon: 1.6, camebegging: 1.3, fed: 0.6, wenton: 0.8, goeswith: 0.8, wentaway: 0.6, gathered: 2.2, bribed: 3, lifted: 2, ousted: 3.4, ruled: 4, unruled: 4, foretold: 0.8, cametrue: 2.2, notcome: 0.9, banished: 5, pardoned: 3.5, refusedhome: 2.4, unbidden: 2.4, broughtout: 1.4, reached: 0.5, spokeofit: 0.5, thoughtit: 0.4, mendedit: 0.4, damaged: 0.8, gaveway: 0.7, keptquiet: 0.3, laughedat: 0.7, threw: 1.5, cheated: 2.2, affair: 2.6, livedwith: 1.6, leftthem: 3, knewagain: 1.8, confessed: 3.6, spokeup: 3.6, brokeseal: 3.6, losteye: 3.4, shutup: 4, suspected: 2.2, sentmen: 3.4, searched: 2.2, foundher: 3.4, escaped: 3, gone: 2.4, landlost: 3.6, landfree: 5, madesteward: 2, gavehands: 3, workedoff: 2.2, boughtfree: 3.4, letoffdues: 1 }; // prettier-ignore
    return L.known(me)
      .filter(k => b.day - k.day < 70 && b.get(k.of).day > b.day - YEAR && !L.silent(me, k, you))
      .filter(
        k =>
          !['harvest', 'ill', 'paid', 'gave', 'sentoff', 'wandered'].includes(b.get(k.of).kind) &&
          L.believed(k).by !== you,
      )
      .map(k => ({ k, v: (size[b.get(k.of).kind] ?? 1) * k.sure - (b.day - b.get(k.of).day) / 25 }))
      .sort((x, y) => y.v - x.v || x.k.id.slice(1) - y.k.id.slice(1))
      .filter(({ k }, i, l) => {
        // the same again, or what only led to something they tell anyway
        const e = b.get(k.of);
        return !l.some(({ k: o }, j) => {
          const f = b.get(o.of);
          return (j < i && f.kind === e.kind && f.by === e.by && f.to === e.to) || (f.kind === 'dismissed' && f.to === e.to && ['punished', 'accused'].includes(e.kind)); // prettier-ignore
        });
      })
      .map(x => ({ k: x.k, text: this.told(me, x.k) }))
      .filter(x => x.text)
      .slice(0, most);
  }
  // Whose good will their house cannot do without, or who cannot do without theirs.
  weight(me) {
    const { L, b } = this,
      { sway } = L,
      h = L.home(me);
    if (!L.rest.sway || L.age(me) < 14) return null;
    const over = sway.houses(b.place(me)).map(x => ({ x, v: sway.needs(h, x) })).sort((x, y) => y.v - x.v)[0], // prettier-ignore
      under = sway.behind(h).filter(x => x.v >= 0.3).length;
    if (over?.v >= 0.3) {
      const n = b.w.debts.filter(d => d.end === null && !['favour', 'thing', 'promise', 'silence'].includes(d.kind) && now(d.owes) === h && now(d.owed) === over.x).reduce((a, d) => a + d.n - d.paid, 0), // prettier-ignore
        who = this.name(me, L.head(over.x));
      return `We owe ${who} ${n ? many(n, 'coin') : 'a good turn'}. You think twice before you say no to somebody like that.`; // prettier-ignore
    }
    return under > 1 ? `${under === 2 ? 'Two houses here owe' : `${under} houses here owe`} us something. People remember that when we ask.` : null; // prettier-ignore
  }
  // Whose land they live on, if it is somebody's in the city (lives/lords.js), and what that is like: as one who belongs to them, who fetches it, or who pays. n: which of the things
  // they might say about it.
  lord(me, n = this.b.day) {
    const { L, b } = this,
      A = L.lords?.of(me);
    if (!A || L.age(me) < 12 || L.poor.is(me)) return null;
    const mine = L.lords.bound(me),
      h = L.home(me),
      s = L.lords.steward(b.place(me)),
      S = s && this.name(me, s, 'by'),
      it = s && (b.get(s).sex ? 'she' : 'he'),
      f = s && s !== me ? L.feel(me, s) : 0,
      say = (...l) => { const o = l.filter(Boolean); return o[Math.floor(hash(+me.slice(1), n, 2084) * o.length)]; }; // prettier-ignore
    if (me === s)
      return say(
        `I fetch what is owed to the house of ${A.name}. Somebody has to. That is what I say at every door.`,
        'They used to ask me in. Now they have it ready on the sill.',
        L.temper(me).kind > 0.5 ? 'If I write down a little more than I was given, it is my neck. If I do not, it is theirs.' : 'I do not make them owe it. I only count.', // prettier-ignore
        `I have never seen ${A.name}. I have seen the one who comes for the sack.`,
      );
    if (s && L.home(s) === h) return say(`${up(S)} goes round for the house of ${A.name}. We pay nothing. Nobody has said anything to us about it, and that is the trouble.`); // prettier-ignore
    if (mine)
      return say(
        creed(A.word, A.faith, hash(+me.slice(1), 3, 2085), hash(+me.slice(1), n, 2086)),
        creed(A.word, A.faith, hash(+me.slice(1), 3, 2085), hash(+me.slice(1), n, 2087)),
        `This house and everybody in it belongs to the house of ${A.name}. You can see it by the arms.`,
        mine.how === 'born' ? `We are ${A.word}, and were before anybody can say. It is not something one stops being.` : `We could not pay three times. It was ${this.ago(mine.since)}. Before that it was our own door.`, // prettier-ignore
        A.care < 0.4 ? 'There is bread at noon, if you are quick. Yesterday I was not quick.' : 'There is bread when there is none left. They do not let us starve. I have thought about why.', // prettier-ignore
        A.law ? 'My children will belong to them, and theirs. It was cried in the city. Nobody came out here to cry it.' : mine.owes > 0 && `They say we still owe them ${many(Math.ceil(mine.owes), 'coin')}. They write down the bread as well.`, // prettier-ignore
        s && (f < -0.25 ? `${up(S)} takes it to the last grain. I knew ${it === 'she' ? 'her' : 'him'} when ${it} had no shoes.` : `${up(S)} comes for it every eighth day. ${up(it)} does not look at us.`), // prettier-ignore
      );
    const short = L.lords.r.miss[h];
    return say(
      `The ground belongs to the house of ${A.name}. What grows on it is ours, after they have had theirs.`,
      s &&
        `${up(S)} comes every eighth day for what is due. That is ${many(L.lords.due(h), 'coin')} from us.${A.rate > 1.5 ? ' It was less last year, and less than that before.' : ''}`,
      short ? `We could not pay ${short > 1 ? 'twice now' : 'last time'}. ${A.law ? 'After the second time' : 'After the third time'} they do not ask for coin any more.` : L.lords.houses(b.place(me)).some(x => L.lords.bound(x)) && 'You will see some here with coloured arms. They could not pay. One counts one’s coins differently when they walk past.', // prettier-ignore
    );
  }
  // What they do for rain, or for the sick, or no longer do; what they think of those who do; and whom they blame. The world itself never says who is right.
  creed(me) {
    const { L, b } = this,
      { faith } = L,
      out = [];
    if (!faith.on || L.age(me) < 12) return out;
    const how = x => words(x.rite, x.rite.who ? this.name(me, x.rite.who) : null),
      { you } = L;
    if (faith.drought > 12) out.push({ text: `It has not rained for ${faith.drought} days. The ground is like stone.`, small: '' }); // prettier-ignore
    for (const x of faith.beliefs
      .filter(o => faith.mind(o, me) > 0.05)
      .sort((y, z) => faith.mind(z, me) - faith.mind(y, me))
      .slice(0, 2)) {
      // prettier-ignore
      const c = faith.mind(x, me),
        g = faith.group(x),
        wish = FOR[x.rite.for].wish,
        shy = x.rite.rules.includes('no strangers') || g?.more.forbidden;
      if (shy && L.feel(me, you) < 0.15) {
        out.push({ text: 'There are things we do that I do not speak of to strangers.', small: '' });
        continue;
      }
      const from = b.is(x.by) ? this.name(me, x.by, 'by') : `${b.get(x.by).name}, who is dead now,`,
        rules = asks(x.rite);
      out.push({
        text: x.custom && x.by !== me ? `If you want ${wish}, you ${how(x)}. It has always been done like that.` : c > 0.6 ? `For ${wish} we ${how(x)}. I know that it helps.` : c > 0.3 ? `For ${wish} we ${how(x)}. I think there is something in it.` : `They say that for ${wish} you should ${how(x)}. I have tried it. I do not know.`, // prettier-ignore
        small: [x.custom ? '' : x.by === me ? 'I found it out myself.' : `${up(from)} began it.`, rules.length ? `And ${rules.join(', and ')}.` : '', g ? `They call us ${g.name}.` : ''].filter(Boolean).join(' '), // prettier-ignore
      });
    }
    const rule = L.company.rule(b.place(me)),
      lead = rule && faith.group(rule);
    if (lead) out.push({ text: faith.mind(rule, me) > 0.05 ? `${b.get(b.place(me)).name} belongs to ${lead.name} now, as it should. On the day it is done nobody works.` : L.temper(me).dutiful > 0.55 ? `${up(lead.name)} say what is done in ${b.get(b.place(me)).name}. I keep to it.` : `Since ${lead.name} have the say here, one pays for what one does not even believe in.`, small: '' }); // prettier-ignore
    const with_ = L.company.of(me);
    if (with_ && with_ !== you) out.push({ text: `I go with ${this.name(me, with_)}. ${L.poor.fed(me, with_) > 1 ? 'There is always something to eat.' : 'I would go anywhere.'}`, small: '' }); // prettier-ignore
    for (const g of faith.groups) {
      const x = faith.belief(g.more.belief);
      if (!x || faith.mind(x, me) > 0.05 || !L.grown().some(p => faith.mind(x, p) > 0.2 && b.is(p)) || !b.knows(me, g.why)) continue; // prettier-ignore
      const f = L.feel(me, g.more.head) - 0.6 * odd(x.rite);
      out.push({
        text: g.more.wild ? `${up(g.name)} live out in the wood now, and ${how(x)}.` : f > 0.1 ? `${up(g.name)}? Good people. They ${how(x)}, and it harms nobody.` : f > -0.25 ? `${up(g.name)} ${how(x)}. I do not hold with it.` : `${up(g.name)}! They ${how(x)}. Somebody should put a stop to it.`, // prettier-ignore
        small: '',
      });
    }
    const bad = faith.s.blames.find(x => (x.minds[me] ?? 0) > 0.2 && b.is(x.of));
    if (bad) out.push({ text: `If you ask me, it all began with ${this.name(me, bad.of)}. Keep your distance.`, small: '' }); // prettier-ignore
    return out.slice(0, 4);
  }
  want(me, w) {
    const { L, b } = this,
      x = w.of && w.of[0] !== 'o' ? this.name(me, w.of) : null,
      why = w.why && b.knows(me, w.why);
    switch (w.what) {
      case 'key':
        return 'I have lost the key to our chest, and I would rather not say what is in it. If you find it, bring it to me and to nobody else.';
      case 'food':
        return 'There is hardly anything left to eat at home. I am asking around, and I hate it.';
      case 'pay':
        return `I still owe ${x}. It keeps me awake.`;
      case 'leave':
        return 'If it goes on like this we will have to go and live somewhere else.';
      case 'post':
        return `They need somebody as ${this.post(w.of)}. I would like that to be me.`;
      case 'lead': {
        const o = b.get(w.of),
          old = now(o.held);
        return old ? `${b.get(o.of).name} would do better with me than with ${this.name(me, old)}. More people here think so than say so.` : null; // prettier-ignore
      }
      case 'justice': {
        const s = why && this.what(me, L.believed(why));
        return `I am not done with ${x}.${s ? ` ${up(s)}, and I have not forgotten it.` : ''}`;
      }
      case 'marry': {
        const q = L.grown()
          .filter(y => L.fits(me, y))
          .sort((y, z) => L.feel(me, z) - L.feel(me, y))[0];
        return q && L.feel(me, q) > 0.25
          ? `I think of ${b.get(q).name} more than I should. Do not say I said so.`
          : 'I would like not to live alone for ever.';
      }
      case 'care': {
        const ill = b.members(L.home(me)).find(q => b.get(q).ill);
        return ill ? `${up(this.name(me, ill, 'by'))} is ill at home. I should be there.` : null;
      }
    }
    return null;
  }
  // What they think of whoever lives in the wood and heals, and which way that is. A line for the page, or null.
  healer(me) {
    const { L, b } = this,
      { id, s } = L.healer;
    if (!id || me === id) return null;
    const v = L.feel(me, id),
      N = up(this.name(me, id, 'by')),
      [she, her] = b.get(id).sex ? ['she', 'her'] : ['he', 'him'],
      [x, z] = b.get(s.hut).at,
      at = b.get(b.place(me)).at,
      way = `in the wood, ${wind({ x: at[0], z: at[1] }, { x, z })} of here`,
      why = [...(L.tie(me, id)?.why ?? [])].reverse().map(e => b.knows(me, e)).find(k => k && !L.silent(me, k, L.you)); // prettier-ignore
    return {
      text: v < -0.12 ? `${N}? The witch, you mean. She lives ${way}. I would not eat anything ${she} gives you.`.replace('She lives', `${up(she)} lives`)
        : v > 0.2 ? `${N} lives ${way}, and knows what helps. If you are ill or hurt, go to ${her}.`
        : `${N} lives alone ${way}, and makes medicine. Some people go to ${her}. Some would rather not say so.`,
      small: (why && this.told(me, why)) ?? '',
      mark: v,
    }; // prettier-ignore
  }
  // Those they are fond of or cannot bear, beside their own family.
  others(me, most = 4) {
    const { L, b } = this;
    return L.grown()
      .filter(q => q !== me && q !== L.healer.id && L.home(q) !== L.home(me))
      .map(q => ({ q, v: L.feel(me, q), kin: L.kin.of(me, q)?.near ?? 0 }))
      .filter(x => x.v < -NOTABLE || (x.v > 0.4 && x.kin < 0.5)) // that somebody loves their mother needs no saying
      .sort(
        (x, y) =>
          Math.abs(y.v) + (y.v < 0 ? 0.3 : 0) - Math.abs(x.v) - (x.v < 0 ? 0.3 : 0) ||
          x.q.slice(1) - y.q.slice(1),
      ) // prettier-ignore
      .filter((x, i, l) => x.v < 0 || l.slice(0, i).filter(y => y.v > 0).length < 2)
      .slice(0, most)
      .map(({ q, v }) => {
        const why = [...(L.tie(me, q)?.why ?? [])].reverse().map(e => b.knows(me, e)).find(k => k && !L.silent(me, k, L.you)), // prettier-ignore
          n = up(this.name(me, q, 'by')),
          s = why && this.told(me, why);
        return {
          q,
          v,
          text: v < -0.5 ? `${n}? I cannot stand the sight of ${['him', 'her'][b.get(q).sex]}.` : v < 0 ? `${n} and I do not get on.` : v > 0.65 ? `${n} is dear to me.` : `${n} is a good friend.`, // prettier-ignore
          small: s ?? '',
        };
      });
  }
  family(me) {
    const { L, b } = this,
      { kin } = L,
      r = b.get(me),
      alive = l => l.filter(q => b.is(q)),
      names = l => l.map(q => b.get(q).name + (b.place(q) && b.place(q) !== b.place(me) ? ` in ${b.get(b.place(q)).name}` : '')), // prettier-ignore
      join = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]),
      out = [],
      wife = now(r.wed);
    if (wife) out.push(`I am married to ${b.get(wife).name}.`);
    else if (r.wed.length) out.push(`${b.get(r.wed.at(-1).who).name} died ${this.ago(r.wed.at(-1).until)}. We were married.`); // prettier-ignore
    const kids = alive(kin.children(me)),
      old = alive(kin.parents(me)),
      same = alive(b.w.people.filter(q => q.id !== me && (kin.blood(me, q.id)?.near ?? 0) === 0.55).map(q => q.id)); // prettier-ignore
    if (kids.length)
      out.push(`${kids.length === 1 ? 'My child is' : 'My children are'} ${join(names(kids))}.`);
    if (old.length) out.push(`My ${old.length > 1 ? 'parents' : kin.blood(me, old[0]).word} ${old.length > 1 ? 'are' : 'is'} ${join(names(old))}.`); // prettier-ignore
    if (same.length) {
      const two = ['', 'a', 'two', 'three', 'four', 'five'],
        l = ['brother', 'sister'].map(w => [w, same.filter(q => kin.blood(me, q).word === w)]).filter(x => x[1].length); // prettier-ignore
      out.push(`I have ${l.map(([w, q]) => `${two[q.length] ?? 'many'} ${w}${q.length > 1 ? 's' : ''}, ${join(names(q))}`).join(', and ')}.`); // prettier-ignore
    }
    return out.length ? out.join(' ') : 'I have nobody here who is family.';
  }
  // How they take the stranger, and why.
  hail(me) {
    const { L, b } = this,
      { you } = L,
      f = L.feel(me, you),
      t = L.temper(me),
      why = [...(L.tie(me, you)?.why ?? [])]
        .reverse()
        .map(e => b.knows(me, e))
        .find(Boolean),
      said = why && this.what(me, L.believed(why)),
      from = why?.from && b.is(why.from) ? `${up(this.name(me, why.from, 'by'))} told me: ` : '',
      since = said ? ` ${from ? from + said : up(said)}.` : '';
    if (L.owed(me).some(d => b.day - d.day > 24)) return 'You still owe us money. I have not forgotten.';
    if (f < -0.45) return `Keep away from me.${since}`;
    if (f < -0.15) return `I know who you are.${since}`;
    if (f > 0.3)
      return `There you are! ${since ? `I have not forgotten.${since}` : 'Come and warm yourself.'}`;
    if (f > 0.1) return `Good to see you again.${since}`;
    if (L.played) return L.home(me) === L.home(you) ? (L.lasts(L.home(me)) < 3 ? 'There you are. There is not much left in the house.' : 'There you are.') : `Good day, ${b.get(you).name}.`; // prettier-ignore
    return t.open > 0.62 ? 'A new face! Stay a moment, nobody tells me anything new.' : t.kind > 0.62 ? 'You have come a long way. Can I help you?' : t.kind < 0.35 ? 'What do you want?' : t.greedy > 0.65 ? 'Are you buying, or only looking?' : 'Good day to you.'; // prettier-ignore
  }
  // What they carry about with them (lives/marked.js), as far as they would say it to a stranger.
  heavy(me, most = 2) {
    const { L, b } = this;
    if (!L.marked.s || L.age(me) < 9) return [];
    const { open } = L.temper(me),
      near = L.feel(me, L.rest.you);
    const way = (...l) => l[Math.floor(l.length * hash(+me.slice(1), 1, 2082))]; // everybody has their own way of saying it
    const say = m => {
      const who = /^p\d/.test(m.about) ? this.name(me, m.about) : null,
        does = m.strength > 0.6;
      if (m.feel === 'grief' && who) return does ? way(`I still set a bowl out for ${who}. Then I put it back.`, `I went to ask ${who} something this morning. I was at the door before I remembered.`, `Do not ask me about ${who}. Not today.`) : way(`It is quieter without ${who}.`, `I think of ${who} when it gets dark early.`, `You would have liked ${who}.`); // prettier-ignore
      if (m.feel === 'grief') return m.about === 'thieves' ? way('It is not what they took. It is that they stood in our house while we slept.', 'I look at everybody’s shoes now, and think: was it you?', 'I sleep in front of the door. My back hurts from it.') : m.about === 'the animals' ? 'I count them twice every evening now.' : null; // prettier-ignore
      if (m.about === 'illness') return m.fear > 0.15 ? way('Whenever I am hot at night I think it is coming back.', 'If somebody coughs I go and stand outside.', 'I was so ill that I heard them talk about who would get my boots.') : 'I have been as good as dead, and here I stand. One looks at things differently.'; // prettier-ignore
      if (m.about === 'bread')
        return 'I put a crust away every evening. I know there is enough. I do it all the same.';
      if (m.about === 'thieves') return 'I hear every board at night, since they were in the house.';
      if (m.about === 'the sun' || m.about === 'the moon') return way(`I still look up at ${m.about}, and I am not sure what I am looking for.`, `You did not see ${m.about} that day. I did.`, `I do not like to be out when ${m.about} looks odd. It has looked odd before.`); // prettier-ignore
      if (m.feel === 'guilt') return near > 0.3 || open > 0.75 ? `I did something to ${m.to ? this.name(me, m.to) : 'somebody'} that I cannot put right by not thinking of it.` : null; // prettier-ignore
      if (m.feel === 'shame') return near > 0.3 ? 'They all stood there and looked at me. I see it when I close my eyes.' : null; // prettier-ignore
      if (m.feel === 'pride')
        return 'They asked me, out of everybody here. I think of that when the days are long.';
      if (who && m.fear > m.pull && m.fear > 0.15) return `I go the other way round when I see ${who}.`;
      if (who && b.is(m.about) && m.pull > 0.3 && does && !L.kin.of(me, m.about)) return `Nobody is to say a word against ${who} while I am standing here.`; // prettier-ignore
      return null;
    };
    return L.marked.marks(me).filter(m => m.strength > 0.3 && (open > 0.35 || near > 0.1 || m.strength > 0.7)).map(say).filter(Boolean).slice(0, most); // prettier-ignore
  }
  // Of the trade they learn in somebody else's house, or of whoever learns in theirs (lives/learning.js).
  learns(me) {
    const { L, b } = this,
      o = L.learning.of(me),
      way = (...l) => l[Math.floor(l.length * hash(+me.slice(1), 1, 2083))];
    if (!o) {
      const h = L.home(me),
        p =
          h &&
          L.learning.master(h) === me &&
          b.members(h).find(q => L.learning.of(q) && !L.learning.of(q).done);
      if (!p) return [];
      const n = b.get(p).name,
        k = L.learning.skill(p, L.learning.of(p).trade),
        f = L.feel(me, p);
      return [f < -0.1 ? `${n} has two left hands, and I feed both of them.` : k < 0.3 ? `${n} is with me to learn. At present ${n} sweeps, and even that is not finished.` : k < 0.7 ? `${n} spoils less than last year. I do not say so.` : `${n} could do it without me by now. ${f > 0.3 ? 'I am in no hurry to mention it.' : 'Then there will be one more who wants my work.'}`]; // prettier-ignore
    }
    const m = L.learning.master(o.at),
      name = m ? b.get(m).name : 'nobody',
      f = m ? L.feel(me, m) : 0,
      k = L.learning.skill(me, o.trade);
    if (o.done) return [`I know the trade now. ${f > 0.2 ? `${name} says I may stay as long as I like.` : 'One day I will have a door of my own, and nobody will shout in there.'}`]; // prettier-ignore
    if (f < -0.15) return [way(`${name} is not to see me talking.`, 'I count the days. There are a lot of them.', `If you are going past my home, do not say that I look well.`)]; // prettier-ignore
    return [k < 0.25 ? way(`I am here to learn ${TRADE[o.trade]}. So far I have learned to sweep.`, 'I do not live here. I mean, I do now.', `My bed is where the ${o.trade === 'baker' ? 'flour' : 'tools'} used to be. It is warm.`) : k < 0.7 ? way('I ruined one yesterday. I have put it at the bottom.', `${name} let me do a whole one by myself. It is the crooked one.`, 'You learn it with the hands. Nobody can tell you.') : way(`${name} no longer looks when I do it. That is praise.`, 'A little longer, and I could do it anywhere.')]; // prettier-ignore
  }
  // What their family keeps of what was done to it (lives/houses.js): with the day wrong, or with a part left out, or only what the others say.
  blood(me, most = 1) {
    const { L, b } = this;
    if (!L.houses?.r) return [];
    const line = L.houses.line(me),
      near = L.feel(me, L.you);
    return L.houses.r.tales
      .filter(t => t.end === null && t.know.includes(me) && (t.side === line || t.side === L.home(me)))
      .sort((x, y) => y.big - x.big || x.id - y.id)
      .map(t => {
        const e = b.get(t.of),
          they =
            t.against[0] === 'h'
              ? this.name(me, t.against).replace(/ house$/, ' people')
              : `the family ${t.against}`,
          who = b.w.events.findLast(x => x.kind === 'handeddown' && x.to === me && x.more.tale === t.id),
          from = who && who.by !== me ? up(this.name(me, who.by, 'by')) : null;
        if (t.no.includes(me))
          return near > 0
            ? `At home they say I should have nothing to do with ${they}. I was never told a good reason.`
            : null;
        if (t.says)
          return {
            'not us': `Ask anybody what we are supposed to have done to ${they}. We never did it.`,
            'they began': `${up(they)} will tell you we wronged them. They do not tell you what came before.`,
            hunger: `${up(they)} still talk of what we took. They do not say that we were hungry.`,
            'never was': `There was never anything between us and ${they}. That is all I will say.`,
            'a trifle': `${up(they)} have made a great thing of a small one. For years now.`,
          }[t.says];
        let what = this.what(me, e);
        if (!what) return null;
        if (from) {
          // 'my father told me that he', not 'that my father'
          const N = this.name(me, who.by),
            s = b.get(who.by).sex;
          if (!/^you$/i.test(N)) what = what.startsWith(N + '’s') ? (['his', 'her'][s] ?? 'their') + what.slice(N.length + 2) : what.startsWith(N) ? (['he', 'she'][s] ?? N) + what.slice(N.length) : what.replace(N + '’s', ['his', 'her'][s] ?? 'their').replace(N, ['him', 'her'][s] ?? N); // prettier-ignore
        }
        const court = ['punished', 'banished', 'dismissed'].includes(e.kind),
          more = court ? (t.grown > 2 ? ', and there was not a word of truth in it' : t.grown ? ', for next to nothing' : '') : t.grown > 2 ? ', and that was not even the worst of it' : t.grown ? ', and laughed about it' : ''; // prettier-ignore
        if (t.good)
          return `${from ? `${from} always told me` : 'I tell the young ones'} that ${what}. We do not forget that.`;
        return `${from ? `${from} told me` : 'I will tell it as often as I like:'}${from ? ' that ' : ' '}${what}${more}.${court ? ` ${up(they)} saw to that.` : ''} ${b.get(e.id).day < b.get(me).born ? `I was not born then. I know what ${they} are, all the same.` : `We have no business with ${they}.`}`;
      })
      .filter(Boolean)
      .slice(0, most);
  }
  // Of whoever they would like to marry, and who is in the way (lives/suitors.js).
  suit(me) {
    const { L, b } = this;
    if (!L.suitors?.r || L.feel(me, L.you) < 0) return [];
    const s = L.suitors.r.l
      .filter(s => [s.p, s.q].includes(me) && s.off === null && s.n >= 3 && b.day - s.last < 20)
      .sort((x, y) => y.n - x.n)[0];
    if (!s) return [];
    const other = this.name(me, s.p === me ? s.q : s.p),
      no = s.no && b.get(s.no),
      rival = s.p === me && s.rivals.filter(p => b.is(p))[0];
    if (no && b.is(no.by) && [no.to, ...no.who].includes(me))
      return [`I would marry ${other} tomorrow. ${up(this.name(me, no.by, 'by'))} will not hear of it.`];
    if (rival)
      return [
        `I go to see ${other} when I can. So does ${this.name(me, rival)}, and I wish the road would swallow ${['him', 'her'][b.get(rival).sex] ?? 'them'}.`,
      ];
    return L.feel(me, s.p === me ? s.q : s.p) > 0.3 && L.temper(me).open > 0.45
      ? [`${up(other)} was here again. Or I was there. It is hard to keep count.`]
      : [];
  }
  // Mice in the house, the cat that has come because of them, and who begs for one (lives/pests.js).
  mice(me) {
    const { L, b } = this,
      h = L.home(me),
      o = h && L.pests?.of(h),
      g = h && L.pests?.beg(h);
    if (o && L.has(h, 'cat'))
      return [`We have a cat now. There are fewer ${o.kind} every morning, and the cat does not say how.`];
    if (o) return [o.traps ? `I set traps for the ${o.kind}. They eat round them.` : `We have ${o.kind} in the ${L.has(h, 'grain') > 3 ? 'grain' : 'bread'}. What we need is a cat.`]; // prettier-ignore
    if (!g) return [];
    if (g.p === me) return [g.due !== undefined ? `I want a ${g.what}. You have not said no yet.` : `I want a ${g.what}. ${up(this.name(me, g.to, 'by'))} ${g.to === L.rest.you ? 'have' : 'has'} said no. I will ask again.`]; // prettier-ignore
    return g.to === me && g.n ? [`${up(this.name(me, g.p, 'by'))} wants a ${g.what}, and asks me every other day. I am running out of ways to say no.`] : []; // prettier-ignore
  }
  // What they know of the house they live in, and those who lived in it before them.
  walls(me) {
    const { L, b } = this,
      h = b.home(me),
      p = h && L.past?.(h);
    return p
      ? tells(
          p,
          b.members(h).some(q => L.age(q) < 14),
        )
      : [];
  }
  // One after the other for somebody who only stands beside them.
  lines(me) {
    const { L, b } = this,
      r = b.get(me);
    if (L.age(me) < 12) {
      if (L.poor.is(me)) return ['Have you got something to eat?', L.poor.orphan(me) ? 'There is only me.' : 'We are going to stay here, if they let us.', ...(L.company.of(me) === L.rest.you ? ['Where are we going?'] : [])]; // prettier-ignore
      const old = L.kin.parents(me).filter(p => b.is(p));
      return [L.played ? `Good day, ${b.get(L.you).name}.` : 'Are you from the lake?', `I am ${r.name}. I am ${Math.floor(L.age(me))}.`, ...(old.length ? [`${up(this.name(me, old[0], 'by'))} says I am not to talk to you.`].filter(() => !L.played) : []), ...this.mice(me)]; // prettier-ignore
    }
    const cold = L.feel(me, L.you) < -0.3,
      l = [this.hail(me)];
    if (cold) return l;
    if (L.poor.is(me))
      l.push(
        'Have you something to eat? Anything.',
        L.temper(me).bold > 0.5 ? 'I had a house once. It burnt down.' : 'We do not stay long anywhere.',
      );
    const wants = r.wants.map(w => this.want(me, w)).filter(Boolean),
      bad = this.others(me, 2).filter(x => x.v < 0);
    const low = L.marked.low(me);
    if (low) return [{ 'kept quiet': '…', shouted: 'Go away! All of you, go away!', stood: 'Not one step nearer.', counted: 'Eleven. Twelve. No. One. Two.', ran: 'Is it gone? Is it gone?' }[low.does] ?? 'Leave me. Please.', ...this.heavy(me, 1)]; // prettier-ignore
    if (r.ill) l.push('I am not well. Do not come too close.');
    const been = L.graves.on && L.graves.yard(b.place(me))?.graves.find(o => o.last?.[0] === me && b.day - o.last[1] < 3); // prettier-ignore
    if (been) l.push(`I was at the grave of ${this.name(me, been.p)}${b.day === been.last[1] ? ' today' : ''}. ${L.temper(me).open > 0.5 ? 'I tell them what has happened. Then I go home.' : 'It is quiet there.'}`); // prettier-ignore
    const lord = this.lord(me);
    if (lord) l.push(lord);
    l.push(...this.learns(me), ...this.mice(me));
    l.push(...wants.slice(0, 1), ...this.news(me, 1).map(x => x.text));
    l.push(...this.heavy(me, 1));
    l.push(...this.suit(me));
    l.push(...this.blood(me, 1));
    l.push(...this.walls(me).slice(0, 1));
    l.push(...bad.slice(0, 1).map(x => `${x.text} ${x.small}`.trim()), ...this.news(me, 3).slice(1).map(x => x.text)); // prettier-ignore
    return l;
  }
}
