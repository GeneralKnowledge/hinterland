// Whoever writes the books: looks things up in a world (record/) and puts one event into words. A sentence is a list of plain strings and of { id, text },
// which a page can make into something to press. Nothing is said that the record does not say.
import { WORDS } from '../lives/words.js';
import { Book } from '../record/book.js';
import { Kin } from '../lives/kin.js';
import { words } from '../base/rites.js';
import { OMENS } from '../lives/omens.js';
import { CUSTOMS } from '../lives/feasts.js';

export const YEAR = 96;
const SEASON = ['autumn', 'winter', 'spring', 'summer'],
  SMALL =
    'no one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
      ' ',
    );
const TENS = ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
export const num = n =>
    SMALL[n] ?? (n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + SMALL[n % 10] : '') : String(n)),
  many = (n, a, b = a + 's') => `${n === 1 ? (/^[aeiou]/.test(a) ? 'an' : 'a') : num(n)} ${n === 1 ? a : b}`,
  times = n => ({ 1: 'once', 2: 'twice' })[n] ?? `${num(n)} times`,
  up = s => s[0].toUpperCase() + s.slice(1),
  join = l =>
    l
      .flatMap((x, i) => [i ? (i === l.length - 1 ? ' and ' : ', ') : '', ...[x].flat()])
      .filter(x => x !== '');
// The same answer for the same thing, always.
export function lot(...of) {
  let h = 2166136261;
  for (const c of of.join(' ')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
export const one = (l, ...of) => l[Math.floor(lot(...of) * l.length)];

const GOODS = { grain: 'grain', flour: 'flour', bread: 'bread', meat: 'meat', food: 'food', eggs: 'eggs', milk: 'milk', cheese: 'cheese', wool: 'wool' },
  BEAST = { hen: 'a hen', cock: 'a cock', chick: 'a chick', goat: 'a goat', sheep: 'a sheep', kid: 'a kid', lamb: 'a lamb', pig: 'a pig', goose: 'a goose' },
  DEED = { squeezed: 'taking more than the toll', theft: 'stealing', waived: 'letting people through without the toll', lookedaway: 'looking away', hushed: 'taking money for silence', tookback: 'taking what was not theirs', spared: 'sparing a friend', slighted: 'giving a post to a friend', defaulted: 'not paying a debt', bribed: 'paying people for their yes', forbidden: 'going on with what was forbidden' },
  FOR = { rain: 'rain', harvest: 'a good harvest', illness: 'the sick to get well', hunger: 'food in the house', child: 'a child', beasts: 'the animals to be left alone', grief: 'word from the dead' },
  WHERE = { ford: 'where the river can be waded', mouth: 'where the river meets the sea', coast: 'on the shore', lake: 'beside the lake', river: 'on the river', hill: 'up in the hills', wood: 'at the edge of the forest', iron: 'where iron had been found', salt: 'by the salt flats', field: 'on good open ground', inn: 'beside the road' },
  BUILT = { mill: 'the first mill', smithy: 'the first smithy', inn: 'an inn', market: 'the market', bridge: 'a bridge', fence: 'a wooden wall', wall: 'a stone wall', hold: 'a stronghold', castle: 'a stone castle', graves: 'the first burial ground' },
  HOW = { age: 'died of old age', illness: 'fell ill and died', hunger: 'died of hunger', sickness: 'died in the sickness', birth: 'died in childbirth', raid: 'was killed in a raid', war: 'was killed in the fighting', flood: 'drowned in the flood', fire: 'died in the fire', alone: 'died alone', violence: 'died by somebody’s hand' }; // prettier-ignore

export class Scribe {
  constructor(world) {
    this.w = world;
    this.b = new Book(world);
    this.kin = new Kin(this.b);
    this.at = world.rest.lives.at;
    this.legends = world.rest.legends ?? { names: [], blamed: {} };
    this.kids = new Map();
    for (const p of world.people) for (const x of new Set([p.father, p.mother])) if (x) this.kids.set(x, [...(this.kids.get(x) ?? []), p.id]); // prettier-ignore
    this.kin.children = p => [...(this.kids.get(p) ?? [])];
    // Everybody who lived in the two places since the days are counted: these are the ones of whom much is known.
    const here = [this.at.town, this.at.village],
      homes = new Set(world.rest.lives.homes);
    this.met = new Set(world.people.filter(p => p.homes.some(h => homes.has(h.who) && (h.until === null || h.until > 0))).map(p => p.id)); // prettier-ignore
    this.here = here;
    this.of = new Map(); // whom an event is about -> events, in the order in which they happened
    const about = (x, e) => {
      if (!x) return;
      const l = this.of.get(x) ?? this.of.set(x, []).get(x);
      if (l.at(-1) !== e) l.push(e);
    };
    for (const e of [...world.events].sort((x, y) => x.day - y.day)) for (const x of new Set([e.by, e.to, ...e.who])) about(x, e); // prettier-ignore
    this.beliefs = new Map((world.rest.lives.faith?.beliefs ?? []).map(x => [x.id, x]));
    const same = new Map();
    for (const p of this.met) same.set(this.get(p).name, [...(same.get(this.get(p).name) ?? []), p]);
    this.same = same;
  }
  get(id) {
    return this.b.get(id);
  }
  events(id) {
    return this.of.get(id) ?? [];
  }

  // ---- time. The years are counted from when the first people came to this land.
  year(day) {
    return Math.floor((day - (day > 0 ? 1 : 0)) / YEAR) + 151;
  }
  season(day) {
    return SEASON[Math.floor(((((day - 1) % YEAR) + YEAR) % YEAR) / 24)];
  }
  age(p, day = this.b.day) {
    return Math.floor((day - this.get(p).born) / YEAR);
  }
  get last() {
    return this.year(this.b.day);
  }

  // ---- people
  line(p) {
    return this.get(p).line;
  }
  // The name as it is said in a book of `line`: with the family's only where it is another one, or where two are called the same.
  name(p, line = null) {
    const r = this.get(p),
      two = (this.same.get(r.name) ?? []).filter(q => q !== p);
    if (r.line && r.line !== line && this.met.has(p) && two.some(q => this.line(q) !== r.line))
      return `${r.name} ${r.line}`;
    const twin = two.filter(q => this.line(q) === r.line);
    if (twin.length) {
      const l = [...twin, p].sort((x, y) => this.get(x).born - this.get(y).born || +x.slice(1) - +y.slice(1));
      if (l.length === 2) return `${r.name} the ${l[0] === p ? 'elder' : 'younger'}`;
      return `${r.name} the ${['first', 'second', 'third', 'fourth', 'fifth'][l.indexOf(p)] ?? 'other'}`;
    }
    return r.name;
  }
  // What people call them; the one that most said comes first.
  nicks(who, day = Infinity) {
    return this.legends.names.filter(n => n.who === who && n.stuck !== null && n.stuck <= day).sort((x, y) => (y.end === null) - (x.end === null) || y.most - x.most); // prettier-ignore
  }
  head(h, day = this.b.day) {
    const l = this.w.people.filter(p => p.homes.some(x => x.who === h && x.from <= day && (x.until === null || x.until >= day))); // prettier-ignore
    return (
      l.sort((x, y) => (this.age(y.id, day) > 68) - (this.age(x.id, day) > 68) || x.born - y.born)[0]?.id ??
      null
    );
  }
  // A household, or somebody, as the person it is about.
  person(id, day) {
    return !id ? null : id[0] === 'h' ? (this.heads ??= new Map()).get(id + day) ?? this.heads.set(id + day, this.head(id, day)).get(id + day) : id[0] === 'p' ? id : null; // prettier-ignore
  }
  home(p, day) {
    return this.get(p).homes.find(x => x.from <= day && (x.until === null || x.until >= day))?.who ?? null;
  }
  // What q is to p in one word: 'son', 'husband', or null.
  word(p, q) {
    if (!p || !q || p[0] !== 'p' || q[0] !== 'p') return null;
    const m = this.get(p).wed.find(x => x.who === q);
    return m ? (this.get(q).sex === 1 ? 'wife' : 'husband') : (this.kin.of(p, q)?.word ?? null);
  }
  tie(p, q) {
    return this.w.ties.find(r => r.a === p && r.b === q)?.v ?? 0;
  }

  // ---- what is known. Of a wrong: who it was said to be.
  said(e) {
    const o = this.legends.blamed[e.id];
    if (!o) return { who: null, n: 0, known: false };
    const l = Object.entries(o).map(([who, l]) => [who, l.length]).filter(x => x[1]).sort((x, y) => y[1] - x[1]); // prettier-ignore
    const [who, n] = l.find(x => x[0] !== 'nobody') ?? [null, 0];
    return { who, n, knew: o[e.by]?.length ?? 0, known: who === e.by, wrong: !!who && who !== e.by };
  }
  // What a verdict or a word goes back to.
  root(e, deep = 6) {
    for (const id of deep ? e.why : []) {
      const x = this.get(id);
      if (DEED[x.kind]) return x;
      const r = this.root(x, deep - 1);
      if (r) return r;
    }
    return null;
  }
  deed(e) {
    const r = this.root(e);
    return r ? DEED[r.kind] : null;
  }
  // The following that holds this belief, and whoever last came to rule a place, for a sentence.
  #way(belief) {
    const g = this.w.groups.find(g => g.kind === 'following' && g.more.belief === belief);
    return g ? `${g.name} did` : 'the others did';
  }
  #led(e) {
    const r = e.why.map(x => this.get(x)).find(x => x.kind === 'ruled');
    return r ? this.get(r.what).name : 'one following';
  }
  what(e) {
    return e.what === 'coin' ? many(e.n, 'coin') : (BEAST[e.what] ?? (GOODS[e.what] ? `some ${GOODS[e.what]}` : 'something')); // prettier-ignore
  }
  rite(id) {
    const x = this.beliefs.get(id);
    return x ? words(x.rite, x.rite.who && this.get(x.rite.who).name) : null;
  }

  // ---- one event, in the past, without a full stop. s: who does it; o: whom it is done to; h: 'her', 'his'. Null: not worth a word.
  tell(e, again = false) {
    const s = id => ({ who: this.person(id, e.day) ?? id, as: 's' }),
      o = id => ({ who: this.person(id, e.day) ?? id, as: 'o' }),
      h = id => ({ who: this.person(id, e.day) ?? id, as: 'h' }),
      P = id => ({ place: id }),
      S = s(e.by),
      O = o(e.to),
      m = e.more ?? {},
      by = e.day > 0,
      cow = () => this.get(e.what).name ?? 'the cow',
      others = n => (n > 0 ? ` and ${many(n, 'other')}`.replace('an other', 'one other') : ''),
      dead = e.who.length ? [e.who.length === 1 ? ', and ' : ', and ', ...join(e.who.slice(0, 4).map(x => [o(x)])), e.who.length > 4 ? ` and ${num(e.who.length - 4)} more` : '', e.who.length === 1 ? ' was killed' : ' were killed'] : [], // prettier-ignore
      T = {
        // the long years
        beyond: () => [`far away, ${m.text}`],
        found: () => [S, `${others(e.n - 1)} settled `, P(e.place), ` ${WHERE[e.what] ?? ''}`, ...(m.from ? [', coming from ', P(m.from)] : [])],
        rift: () => [S, ' would not accept ', O, ' as leader of ', P(e.place)],
        lone: () => [S, ' built a house alone in the forest, some way from ', P(m.from), { grief: ', not long after a death in the house', game: ', because the living was there already', quiet: ', to be alone' }[m.push] ?? '', '. It was called ', P(e.place)],
        farm: () => [S, ' left ', P(m.from), ' to live beside the fields, at ', P(e.place)],
        fishery: () => [S, ' put up a hut where the fish were, ', P(e.place)],
        wayside: () => [S, ' opened a house beside the road, which became ', P(e.place)],
        camp: () => [S, ` led ${num(e.n - 1)} others out of `, P(m.from), ' into the woods, to live by robbing. Their camp was called ', P(e.place)],
        seized: () => [S, ` and ${num(e.n)} raiders took `, P(e.place), ' for themselves, and stayed to rule it', ...dead],
        claim: () => [S, ' wanted to rule ', P(e.place), ' as well'],
        build: () => (e.what === 'graves' ? [S, ' laid out the first burial ground of ', P(e.place)] : [S, ` built ${BUILT[e.what] ?? `a ${e.what}`} `, e.what === 'bridge' ? 'near ' : 'in ', P(e.place)]),
        mixed: () => [S, ' and ', O, ' married in ', P(e.place), ', the first couple between their two peoples'],
        fallen: () => ['the flood took the bridge that ', S, ' had built'],
        leader: () => (by ? [S, ' became leader of ', P(e.place), ...(e.to ? [' in place of ', O] : [])] : [S, { heir: e.to ? ' followed ' : ' became leader of ', chosen: ' was chosen to lead ', elder: ' was the oldest, and led ', noheir: ' took the empty seat of ' }[e.what] ?? ' led ', ...(e.what === 'heir' && e.to ? [O, ' as leader of '] : []), P(e.place)]),
        raid: () => ['men from ', P(e.by), { beaten: ' attacked ', burnt: ' robbed and burnt ' }[e.what] ?? ' robbed the stores of ', P(e.place), e.what === 'beaten' ? ' and were driven off' : '', ...dead],
        war: () => ['men from ', P(e.by), e.what === 'taken' ? ' took ' : ' marched on ', P(e.place), e.what === 'taken' ? '' : ', and could not take it', ...dead],
        flood: () => ['the river flooded ', P(e.place), ...(e.who.length ? [', and ', ...join(e.who.slice(0, 4).map(x => [o(x)])), ' drowned'] : [])],
        fire: () => ['fire went through ', P(e.place), ...(e.who.length ? [', and ', ...join(e.who.slice(0, 4).map(x => [o(x)])), ' died in it'] : [])],
        hunger: () => [e.n > 30 ? 'there was famine in ' : 'there was hunger in ', P(e.place)],
        sickness: () => ['a sickness went through ', P(e.place)],
        empty: () => ['the last people left ', P(e.place)],
        grow: () => [P(e.place), ` had grown to ${e.n} people`],
        shrink: () => [P(e.place), ` had shrunk to ${e.n} people`],
        sky: () => [e.what === 'drought' ? 'there was a drought in the whole land' : 'the summer was cold and wet in the whole land'],
        // the counted days
        waived: () => [S, ' let ', O, ' through the gate without the toll'],
        squeezed: () => [S, ' made ', O, ` pay ${many(e.n, 'coin')} above the toll, and kept ${e.n === 1 ? 'it' : 'them'}`],
        theft: () => [S, ` stole ${this.what(e)} from `, O, m.key ? ', with the key that had been lost' : ''],
        saidtheft: () => [`${this.what(e)} ${e.what === 'coin' && e.n > 1 ? 'were' : 'was'} gone from `, O, ', and people said it was ', S],
        saidtookback: () => [`${this.what(e)} was gone from `, O, ', and people said it was ', S],
        gone: () => [`${this.what(e)} ${e.what === 'coin' && e.n > 1 ? 'were' : 'was'} gone from `, O, ', and nobody knew whose doing it was'],
        tookback: () => [S, ` took ${this.what(e)} from `, O, ', to be even'],
        refused: () => [S, ' would not give ', O, ' any food'],
        helped: () => [S, ` gave ${O.who ? '' : ''}`, O, ` ${this.what(e)} when it was needed`],
        lent: () => [S, ' lent ', O, ` ${this.what(e)}`, m.back > e.n ? `, and wanted ${num(m.back)} back` : ''],
        lentcow: () => [S, ' let ', O, ` keep the cow ${cow()}, for half the milk`],
        tookcow: () => [S, ` came and fetched the cow ${cow()} back from `, O],
        returned: () => [S, ` brought ${this.what(e)} to `, O, ', for an old favour'],
        defaulted: () => [S, ' could not pay ', O, ' back'],
        paid: () => [S, ' paid ', O, ' back'],
        forgave: () => [S, ' let it go, and forgave ', O],
        quarrel: () => [S, ' and ', O, ' had words', m.feast ? ` at ${/^the /.test(m.feast) ? m.feast : m.feast}, with everybody sitting there` : m.over ? ` about ${m.over}` : ''],
        madeup: () => [S, ' held out a hand to ', O, ', and it was taken'],
        turnedaway: () => [s(e.to), ' held out a hand to ', o(e.by), ', and it was not taken'],
        madegood: () => [S, ` gave ${this.what(e)} to `, O, ' to make up for it'],
        hushed: () => (e.n ? [S, ` took ${many(e.n, 'coin')} from `, O, ' to keep quiet'] : [S, ' wanted money from ', O, ' to keep quiet, and got none']),
        accused: () => [S, ' stood up and accused ', O, ...(this.deed(e) ? [` of ${this.deed(e)}`] : [])],
        punished: () => [S, ' found ', O, ' guilty', this.deed(e) ? ` of ${this.deed(e)}` : '', e.n ? `, and took ${many(e.n, 'coin')} for it` : '', m.sentence === 'shamed' ? ', in front of everybody' : ''],
        spared: () => [S, ' let ', O, ' go, with everything that spoke against ', { who: this.person(e.to), as: 'x' }],
        cleared: () => [S, ' did not believe it of ', O],
        dismissed: () => [S, ' took the post at the gate from ', O],
        appointed: () => [S, ' made ', O, ` ${this.get(e.what).what}`],
        slighted: () => [S, ' passed ', O, ' over for a post at the gate'],
        lookedaway: () => [S, ' found out about ', O, ' and said nothing'],
        keptkey: () => [S, ' found the key that ', O, ' had lost, and told nobody'],
        lostkey: () => [S, ' lost the key to the money chest'],
        foundkey: () => [S, ' found the key that ', O, ' had lost, and brought it back'],
        envies: () => [S, ' could not stand how much ', O, ' had'],
        stood: () => [S, ' called everybody together and asked for the place of ', O, `. ${up(num(e.n))} of ${num(m.of)} were for it${m.won ? '' : ', and that was not enough'}`],
        banished: () => [S, ' sent ', O, ' away, and nobody was to give ', { who: this.person(e.to), as: 'x' }, ' a roof'],
        broughtout: () => [S, ` carried ${this.what(e).replace('some ', '')} out into the wood to `, O],
        refusedhome: () => [s(e.to), ' asked to come home, and ', o(e.by), ' said no'],
        pardoned: () => (m.how === 'wronged' ? ['it came out that it had never been ', O, ', and ', S, ' let ', { who: this.person(e.to), as: 'x' }, ' come home'] : [S, ' let ', O, ' come home']),
        withdrew: () => [S, ' went to live alone in the wood', { grief: ', after a death', quiet: ', for the quiet', banished: '' }[m.reason] ?? ''],
        healed: () => [S, ' brought ', O, ' through an illness'],
        lostone: () => [S, ' gave ', O, ' medicine, and it did not help'],
        died: () => (by ? [s(e.to), ' ', HOW[e.what] ?? 'died'] : [S, ' ', HOW[e.what] ?? 'died']),
        born: () => [S, ' had a child, ', o(e.to)],
        wed: () => [S, ' married ', O],
        moved: () => [S, ' moved to ', P(e.place)],
        takenin: () => [S, ' took ', ...join(e.who.map(x => [o(x)])), ` in, because there was nobody left to look after ${e.who.length > 1 ? 'them' : 'the child'}`],
        tookon: () => [S, ' found a roof and work for ', O],
        fed: () => [S, ' gave ', O, ' something to eat at the door'],
        camebegging: () => [S, ' came along the road with nothing', e.who.length > 1 ? `, and with ${many(e.who.length - 1, 'child', 'children')}` : ''],
        goeswith: () => [S, ' began to go about with ', O],
        wentaway: () => [S, ' had enough of ', O],
        gathered: () => [`people began to talk of the ${num(e.n)} who went about with `, o(e.by)],
        sign: () => [S, ' tried something of ', h(e.by), ' own'],
        founded: () => [`the ${num(e.n)} who did as `, o(e.by), ` did were given a name: ${this.get(e.what).name}`],
        forbade: () => [S, ` forbade what ${this.get(e.what).name} did`],
        lifted: () => [S, ` allowed it to ${this.get(e.what).name} again`],
        wentwild: () => [S, `${others(e.who.length - 1)} went to live in the wood`],
        cameback: () => [S, ` came home from ${this.get(e.what).name}`],
        raised: () => [S, `${others(e.n - 1)} built a church in `, P(e.place)],
        tookover: () => [S, ' and the others took over the empty church'],
        fellempty: () => ['hardly anybody went to the church in ', P(e.place), ' any more'],
        custom: () => [`nearly everybody in `, P(e.place), ` did as ${this.#way(m.belief)}, ${num(e.n)} of ${num(m.of)}`],
        ruled: () => [P(e.place), ` came to be ruled by what ${this.get(e.what).name} believed`],
        unruled: () => [P(e.place), ` was no longer ruled by what ${this.#led(e)} believed`],
        ended: () => (m.how === 'custom' ? [`nobody spoke of ${this.get(e.what).name} any more, because everybody did it now`] : [`it was over with ${this.get(e.what).name}`]),
        blamed: () => [S, ' said that the bad luck came from ', O],
        shunned: () => ['people began to keep away from ', O],
        bribed: () => (m.took ? [S, ` paid ${''}`, O, ` ${many(e.n, 'coin')} for a yes`] : [S, ' offered ', O, ` ${many(e.n, 'coin')} for a yes, and was laughed at`]),
        ousted: () => (m.won ? [S, ' pushed ', O, ' out, and led in ', h(e.to), ' place'] : [S, ' tried to push ', O, ` out, and only ${num(e.n)} of ${num(m.of)} were for it`]),
        cametrue: () => [S, ` had said that ${OMENS[m.omen].says.replace(/\bwill\b/, 'would')}, and so it was`],
        notcome: () => [S, ` had said that ${OMENS[m.omen].says}, and nothing came of it`],
        swore: () => [S, ' swore in front of everybody to pay ', O, ' before the next feast'],
        brokeword: () => [S, ' had sworn to pay a debt by then, and had not'],
        keptword: () => [S, ' had sworn to pay a debt by then, and did'],
        hunted: () => [S, `${others(e.who.length)} brought home ${e.what === 'boar' ? 'a boar' : 'a stag'} for the feast`],
        emptyhanded: () => [S, ' hunted for days for the feast, and came home with nothing'],
        stinted: () => [S, ' brought next to nothing to the feast, with full shelves at home'],
        provided: () => [S, ' brought home something for the feast'],
        feast: () => [`${m.name} was kept in `, P(e.place), `, and ${{ good: 'nobody went home hungry', fair: 'there was just enough', poor: 'there was hardly anything on the tables' }[e.what]}`],
        newway: () => [`in `, P(e.place), ` they settled that from then on they would ${m.now ? '' : 'no longer '}${CUSTOMS[e.what].does} on ${m.name}`],
        darksun: () => ['the sun went dark at noon'],
        redmoon: () => ['the moon turned red'],
        harvest: () => [`the harvest was ${e.what}`],
        drought: () => ['it stopped raining'],
        rain: () => [`the rain came back, after ${e.n} days`],
        trade: () => [s(e.who[0]), ' began to bake for the street'],
        tookroad: () => [S, ' took to the road'],
        arrived: () => [S, ' came, and had something to tell everybody'],
        stayed: () => [S, ` stayed, because ${many(e.n, 'person', 'people')} listened`],
        movedon: () => [S, ' went on to another place', m.listened ? '' : ', because nobody listened'],
      }; // prettier-ignore
    if (e.kind === 'split') return by ? [S, ' said it was being done wrongly, and began a way of ', h(e.by), ' own'] : [S, ` led ${num(e.n)} people out of `, P(m.from), ' after a quarrel, and founded ', P(e.place), ` ${WHERE[e.what] ?? ''}`]; // prettier-ignore
    // Said a second time in the same story, it is said shorter.
    const AGAIN = {
      punished: () => [S, ' judged ', O, ' again', this.deed(e) ? `, for ${this.deed(e)}` : '', e.n ? `, and this time it cost ${many(e.n, 'coin')}` : '', m.sentence === 'shamed' ? ' and was said in front of everybody' : ''],
      accused: () => [S, ' accused ', O, ' again'],
      squeezed: () => [S, ' did it again, and ', O, ` paid ${many(e.n, 'coin')} too much`],
      quarrel: () => [S, ' and ', O, ` had words again${m.feast ? `, at ${m.feast}` : ''}`],
      lent: () => [S, ' lent ', O, ` ${this.what(e).replace(/^some /, 'some more ').replace(/^(?!some)(\S+) /, e.n === 1 ? 'another ' : 'another $1 ')}`, m.back > e.n ? `, and wanted ${num(m.back)} back` : ''],
      slighted: () => [S, ' passed ', O, ' over once more'],
      refused: () => [S, ' said no to ', O, ' again'],
      forgave: () => [S, ' forgave ', O, ' again'],
      madeup: () => [S, ' and ', O, ' made peace again'],
      turnedaway: () => [s(e.to), ' tried again to make peace, and ', o(e.by), ' would not'],
      defaulted: () => [S, ' could not pay ', O, ' this time either'],
      banished: () => [S, ' sent ', O, ' away a second time'],
      stood: () => [S, ' tried again for the place of ', O, `. ${up(num(e.n))} of ${num(m.of)} were for it${m.won ? '' : ', and that was not enough'}`],
      waived: () => [S, ' let ', O, ' through for nothing again'],
      refusedhome: () => [s(e.to), ' asked again, and ', o(e.by), ' said no again'],
      theft: () => [S, ` took from `, O, ` again, ${this.what(e)} this time`],
    }; // prettier-ignore
    return (
      (again && AGAIN[e.kind]?.()) ||
      (T[e.kind]?.() ??
        WORDS[e.kind]?.(e)
          .map((x, i) =>
            x.who ? o(x.who) : x === 'S' ? (i ? o(e.by) : S) : x === 'O' ? (i ? O : s(e.to)) : x,
          )
          .filter(x => x !== '') ??
        null)
    );
  }
}

// Puts sentences one after the other, says 'she' where it is clear who is meant, and gives somebody's family and nickname when they first come up.
export class Page {
  constructor(S, { line = null, self = null } = {}) {
    Object.assign(this, { S, line, self }); // self: the page is about this one, who is he or she throughout
    this.met = new Set();
    this.last = null; // whom the last sentence was about
  }
  // l: sentences, each a list of strings and tokens. day: for the names that were in use by then.
  p(l, day = Infinity) {
    const out = [];
    let cur = this.self, // who 'he' or 'she' would be
      other = false;
    for (const sentence of l.filter(Boolean)) {
      const line = [],
        said = new Set(); // in this sentence
      let subject = null;
      for (const t of [sentence].flat()) {
        if (typeof t === 'string') {
          line.push(t);
          continue;
        }
        if (t.place) {
          line.push(this.S.get(t.place).name);
          continue;
        }
        if (t.id) {
          line.push(t);
          continue;
        }
        const { who, as } = t;
        if (!who || who[0] !== 'p') {
          line.push(who ? (this.S.get(who).name ?? 'a house') : as === 'h' ? 'their' : 'somebody');
          continue;
        }
        const she = this.S.get(who).sex === 1,
          clear = cur === who && !other;
        if (as === 'h') line.push(she ? 'her' : 'his');
        else if (as === 'x') line.push(she ? 'her' : 'him');
        else if (as === 's' && clear && !said.has(who)) line.push({ id: who, text: she ? 'she' : 'he' });
        else if (as === 'o' && who === subject) line.push(she ? 'herself' : 'himself');
        else if (as === 'o' && who === this.self) line.push(she ? 'her' : 'him');
        else line.push(...this.#name(who, as, day));
        if (as === 's' && !subject) {
          subject = who;
          if (cur !== who) ((cur = who), (other = false));
        } else if (who !== cur && this.S.get(who).sex === this.S.get(cur ?? who).sex) other = true;
        said.add(who);
      }
      const i = line.findIndex(x => typeof x !== 'string' || x);
      if (i < 0) continue;
      line[i] = typeof line[i] === 'string' ? up(line[i]) : { ...line[i], text: up(line[i].text) };
      const end = line.at(-1);
      if (typeof end !== 'string' || !/[.?!”:]$/.test(end.trimEnd())) line.push('.');
      out.push(...(out.length ? [' '] : []), ...line);
    }
    return glue(out);
  }
  #name(p, as, day) {
    const { S } = this,
      first = !this.met.has(p),
      r = S.get(p);
    this.met.add(p);
    let text = S.name(p, this.line);
    if (!first) return [{ id: p, text }];
    if (r.line && r.line !== this.line && S.met.has(p) && !text.endsWith(r.line))
      text = `${r.name} ${r.line}`;
    const n = S.nicks(p, day)[0];
    return n && as === 's' ? [{ id: p, text }, `, whom they call ${n.text},`] : [{ id: p, text }];
  }
}
export function glue(l) {
  const out = [];
  for (const x of l) {
    if (typeof x === 'string' && typeof out.at(-1) === 'string') out[out.length - 1] += x;
    else if (x !== '') out.push(x);
  }
  return out.map(x => (typeof x === 'string' ? x.replace(/,\./g, '.').replace(/,,/g, ',').replace(/ +([.,])/g, '$1').replace(/ {2,}/g, ' ') : x)); // prettier-ignore
}
