// What a group of people comes to be. Nobody here is a people with a name: there are only things that happen to them, and questions that every group has
// to settle sooner or later. Who decides? Who may stay? Whose is it? What is done with a stranger, with the dead, with one of their own who did wrong, with
// somebody they have beaten? A question is asked on the day it comes up, and answered by those who are there, out of what they have been through until
// then: what they admire, what weighs on them (lived.js), what there is where they live. What was answered once is done again, and holds harder each time
// it goes well; it is asked anew only where it has failed them, or where they are not the people any more who answered it.
//
// Part of base/bands.js. Kept with each band, plain data, b.folk:
//   { admire: { force, mercy, endure, cunning, craft, order, show, wonder }: -1..1,
//     says: { question: { is: which answer, of: the thing it goes by, did: the verb (DID in lived.js), when, sure, since, n: how often asked, why: [ids] } },
//     live: { road, beg, barter, till, ruins }: how well each has fed them, has: { gold: n }: what they have dug or found, finds: [things kept],
//     kept: [{ i, n, from, since, does, bond }]: people who are there against their will; bond: 0..1 how far that has worn off, worn: what marks those,
//     rose: { day, worn, n, why }: they were kept themselves once and turned it round, badge: { what, of, why }: the one thing all of them wear, against: a band they fell out with,
//     prophet: { i, n, of, since }: whom they believe, known: { as, at, n, sure }: what a village has them do (SERVES), tie: { at, n }: who has married there,
//     mind: what weighs on all of them, as parts() in camps.js wants it, lost: how many of theirs are dead, wear: how they themselves go about, forbids: { keep, of, why }, days: the last day each thing was done }
// A new thing that can happen is a line in HAPS; a new answer is a line in ASKS. Neither may say which people it is for.
import { hash } from './random.js';
import { shared, custom, DID } from './lived.js';
import { word } from './memory.js';
import { because } from './ledger.js';
import { number } from './campday.js';

const { min, max, abs, floor, round, hypot, log } = Math,
  clamp = (v, a = -1, b = 1) => max(a, min(b, v)),
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  cap = s => s.replace(/(^| )([a-z])/g, (m, a, l) => a + l.toUpperCase()),
  named = t =>
    word(t) !== t ? 'somebody' : /^(wolf|stag|bear|raven|pit|forest|village|road)$/.test(t) ? 'the ' + t : t,
  // Something one can point at. What was done or said among themselves is remembered too, but nobody swears by it.
  noun = t =>
    typeof t === 'string' &&
    !/^(somebody|a stranger|a birth|the dead|the punishment|a lie|a theft|a blow|the work|where to|who sleeps|food kept|the last|something|bread|an old debt|a fire let|what |the others|work for|the laughing|a wedding|company)/.test(
      t,
    ),
  // a mark, as much of it as is needed to build with (parts() in camps.js)
  plain = m => {
    const o = { about: named(m.about), feel: m.feel, from: m.from.slice(0, 3) };
    for (const k of ['pull', 'fear', 'grief']) o[k] = round((m[k] ?? 0) * 100) / 100;
    for (const k of ['did', 'came', 'way', 'living']) if (m[k]) o[k] = m[k];
    return o;
  },
  FEW = 8; // people kept against their will, at the most

// ---------------------------------------------------------------- the things there are
// Any noun will do: nothing below asks which it is. What is found, what lives there, what is seen in the sky or heard, what is eaten when there is a lot of it.
export const THINGS = {
  found: ['a bell', 'a mirror', 'one small shoe', 'a saddle', 'a boat far from any water', 'a stone with a face', 'an iron helmet', 'a cartwheel', 'a book nobody can read', 'a tin crown', 'a door', 'a loom', 'a horn', 'a glass eye', 'a key', 'a figurehead', 'a long chain', 'a box of buttons', 'a set of scales', 'a chair', 'a judge’s wig', 'a pair of stilts', 'a puppet', 'a sword too heavy to lift', 'a millstone'],
  beast: ['an owl', 'a hare', 'an adder', 'a white goose', 'a stray dog', 'a one-horned goat', 'moths', 'bees', 'a toad', 'an old pike', 'a horse', 'a spider', 'a heron', 'a boar', 'a blind fox', 'a crane', 'ants', 'a jackdaw'],
  sign: ['lightning', 'the echo', 'a light over the marsh', 'a falling star', 'smoke with no fire', 'the fog', 'a humming under the ground', 'the wind in a hollow tree', 'the first frost', 'a red moon', 'a dream they all had', 'a voice in the water', 'their own shadows', 'silence', 'an empty road'],
  food: ['honey', 'acorns', 'eels', 'eggs', 'hazelnuts', 'snails', 'mushrooms', 'goat’s milk', 'turnips', 'bitter roots', 'crab apples', 'frogs', 'nettles', 'chestnuts', 'salt fish'],
  harm: ['a falling tree', 'fire', 'bad water', 'thin ice', 'a swarm', 'the fever', 'the wrong mushrooms', 'an iron trap', 'the cold', 'a rockfall', 'the river', 'a rusty nail'],
  short: ['salt', 'fire', 'iron', 'cloth', 'clean water', 'light', 'sleep', 'shoes', 'company', 'oil'],
}; // prettier-ignore
// What lies in the ground, here and not there: the same for a world as long as it stands. In most places there is nothing.
export const RICHES = ['gold', 'salt', 'amber', 'red ochre', 'copper', 'blue clay', 'silver'];
export function vein(seed, x, z) {
  const i = floor(x / 1100),
    j = floor(z / 1100);
  if (hash(i, j, 2101 + (seed % 9973)) > 0.4) return null;
  return RICHES[floor(hash(i, j, 2102 + (seed % 9973)) * RICHES.length)];
}

// ---------------------------------------------------------------- what they admire
export const ADMIRE = ['force', 'mercy', 'endure', 'cunning', 'craft', 'order', 'show', 'wonder'];
// What somebody did when it mattered, and that it ended well, is what they think of highly from then on; that it ended badly, the other way round.
const TURNS = { at: { force: 1 }, on: { mercy: 0.5, wonder: 0.1, craft: 0.15 }, still: { endure: 0.8, order: 0.2 }, away: { cunning: 1 }, work: { craft: 0.7, order: 0.4 } }; // prettier-ignore

// ---------------------------------------------------------------- what can happen
// { often, when(c): whether it can be, does(c): what it was }. c: see #scene. does gives { thing, did: verb or [verbs], every number a moment has in lived.js, ends: -1..1 how it turned out,
// asks: [questions it raises], admire: { more than follows from what they did }, find, dies, food }
const HAPS = {
  // lying in the wood, dug up, washed ashore, left by somebody
  found: { often: 1.2, does: c => ({ thing: c.one(THINGS.found), did: ['carried it', 'watched', 'counted', 'shared'], wonder: 0.35 + 0.4 * c.r(), good: 0.3, ends: 0.4, find: true, asks: ['have'], admire: { show: 0.05, wonder: 0.05 } }) },
  riches: { often: 0.9, when: c => c.vein && !c.F.has[c.vein], does: c => ({ thing: c.vein, did: ['dug', 'counted', 'shared', 'carried it'], good: 0.6, wonder: 0.4, ends: 0.6, rich: c.vein, asks: ['have'], admire: { show: 0.12 * c.sway() } }) },
  // it could have been the end of them, and something was there: a sound that woke them, a beast that would not let them pass
  saved: { often: 1, does: c => ({ thing: c.one(c.r() < 0.5 ? THINGS.beast : THINGS.sign), living: 0, did: ['followed', 'lay still', 'kept quiet', 'climbed', 'called back', 'waded', 'ran', 'stood', 'struck', 'shouted'], danger: 0.55 + 0.4 * c.r(), relief: 0.9, wonder: 0.4 * c.r() + 0.3, ends: 0.8, came: 1, when: 'dark', asks: ['forbid', 'lead'], admire: { wonder: 0.06 } }) },
  // and the other way
  harmed: { often: 1.3, does: c => ({ thing: c.one(THINGS.harm), did: ['ran', 'held', 'dug', 'struck', 'watched', 'hid', 'carried it'], danger: 0.5 + 0.4 * c.r(), loss: 0.3 + 0.4 * c.r(), hurt: 0.4 * c.r(), ends: -0.5, dies: c.r() < 0.4, asks: ['forbid', 'dead'] }) },
  // the same two things on the same day, once, twice, three times
  chance: { often: 0.9, does: c => ({ thing: c.one(c.r() < 0.6 ? THINGS.beast : THINGS.sign), did: ['sang', 'fed it', 'watched', 'followed', 'counted'], wonder: 0.5 + 0.4 * c.r(), good: 0.4, ends: 0.5, food: 3, asks: ['forbid', 'lead'], admire: { wonder: 0.12, craft: -0.03 } }) },
  glut: { often: 1, when: c => c.season < 3, does: c => ({ thing: c.one(THINGS.food), did: ['ate', 'shared', 'counted'], good: 0.5, ends: 0.6, food: 9, spell: 'ate', asks: ['have', 'table'] }) },
  short: { often: 1, does: c => ({ thing: c.one(THINGS.short), did: ['shared', 'counted', 'held', 'struck', 'hid'], loss: 0.25, danger: 0.3, ends: c.r() < 0.4 ? 0.3 : -0.3, spell: 'without', asks: ['have', 'table', 'lead'], admire: { endure: 0.05 } }) },
  // the snares stay empty, and nobody knows why: for weeks
  scarce: { often: 0.35, when: c => !(c.b.scarce > c.day) && !c.b.holds, does: c => ({ thing: c.one(['an empty snare', 'a silent wood', 'a dry stream', 'a blighted oak']), did: ['shared', 'counted', 'struck', 'held', 'shouted', 'hid'], danger: 0.4, loss: 0.3, ends: -0.45, scarce: 14 + floor(26 * c.r()), spell: 'without', asks: ['table', 'have', 'lead'], admire: { endure: 0.06, mercy: -0.05 } }) },
  // somebody comes out of the trees who has seen it all, and says so
  prophet: { often: 0.4, when: c => !c.F.prophet && c.n > 3 && c.n < 13, does: c => ({ thing: c.one(c.r() < 0.5 ? THINGS.sign : [...THINGS.beast, ...THINGS.found]), did: ['followed', 'sang', 'kept quiet', 'shouted', 'carried it'], wonder: 0.75, good: 0.3, ends: 0.5, prophet: true, asks: ['lead', 'forbid', 'have'], admire: { wonder: 0.25, craft: -0.06 } }) },
  // and one day it turns out otherwise. Some peoples end over that, and some believe all the more
  exposed: { often: 1.2, when: c => c.F.prophet && c.day - c.F.prophet.since > 20, does: c => { const more = c.r() < 0.4; return { thing: c.F.prophet.of, did: more ? ['sang', 'kept quiet', 'held'] : ['shouted', 'struck', 'watched'], loss: more ? 0.2 : 0.7, wonder: more ? 0.8 : 0, ends: more ? 0.7 : -0.8, exposed: more ? 'more' : 'less', asks: ['lead', 'wrong'], admire: more ? { wonder: 0.2, order: 0.12 } : { wonder: -0.45, cunning: 0.12, craft: 0.1, mercy: -0.08 } }; } },
  // whoever decides has decided wrongly once too often
  toppled: { often: 0.5, when: c => c.n > 5 && ['strongest', 'did', 'most', 'eldest', 'maker'].includes(c.F.says.lead?.is), does: c => ({ thing: 'the last who led them', did: ['shouted', 'struck', 'stood', 'watched', 'counted'], danger: 0.5, wrong: 0.3, ends: c.r() < 0.6 ? 0.5 : -0.5, toppled: true, asks: ['lead', 'have'], admire: c.r() < 0.5 ? { force: 0.12, order: -0.12 } : { order: 0.14, mercy: 0.08, show: -0.08 } }) },
  // a village has work that nobody there will do, and has heard that they are good at such things
  hired: { often: 0.55, when: c => !c.b.ways.ate && !c.b.ways.cruel && !c.b.wet && (c.n > 3 || c.b.first) && !c.F.known, does: c => ({ thing: 'work for others', did: ['shared', 'counted', 'stood', 'carried it', 'dug'], good: 0.5, relief: 0.3, ends: 0.6, food: 6, hired: true, asks: ['work', 'strangers'] }) },
  // one of them marries out, and the two places have something to do with each other from then on
  wedding: { often: 0.35, when: c => c.n > 4 && (c.b.ways.guests ?? 0) > 0, does: c => ({ thing: 'a wedding', did: ['sang', 'shared', 'ate', 'watched'], good: 0.8, ends: 0.7, food: 5, wedding: true, asks: ['belong', 'table'], admire: { mercy: 0.1, show: 0.1 } }) },
  // somebody has laid it at their fire, and gone
  foundling: { often: 0.3, when: c => c.n > 4 && (c.b.young?.length ?? 0) < 5, does: () => ({ thing: 'a child nobody knows', did: ['held', 'shared', 'watched', 'sang'], good: 0.5, wonder: 0.4, ends: 0.6, born: true, asks: ['belong', 'teach'], admire: { mercy: 0.12, wonder: 0.06 } }) },
  // what they have found belonged to somebody
  claimed: { often: 0.5, when: c => c.F.finds.length > 0, does: c => ({ thing: c.F.finds[0], did: ['stood', 'hid', 'struck', 'held', 'shouted'], danger: 0.5, wrong: 0.4, ends: c.r() < 0.5 ? 0.5 : -0.6, claimed: true, asks: ['strangers', 'beaten', 'have'], admire: { force: 0.08 } }) },
  // they have come through something, and say so to each other, aloud
  sworn: { often: 0.4, when: c => c.F.mind && c.n > 3, does: c => ({ thing: c.F.mind.first.about, did: [c.F.mind.first.did ?? 'stood', 'stood', 'held'], relief: 0.6, danger: 0.4, good: 0.4, ends: 0.7, asks: ['wrong', 'teach', 'war'], admire: { order: 0.2, endure: 0.08 } }) },
  // laughed at, in front of a whole market
  mocked: { often: 0.45, when: c => !c.b.old, does: () => ({ thing: 'the laughing', did: ['kept quiet', 'shouted', 'struck', 'ran', 'stood'], hurt: 0.5, loss: 0.2, ends: -0.4, asks: ['strangers', 'belong'], admire: { show: -0.15, force: 0.08, mercy: -0.08 } }) },
  // and what comes over somebody who has nobody to talk to (hermits.js). In the third winter one hears an answer
  voice: { often: 1.1, when: c => c.n < 3, does: c => ({ thing: c.one(c.r() < 0.5 ? THINGS.sign : THINGS.beast), did: ['called back', 'sang', 'kept quiet', 'followed', 'watched', 'counted'], wonder: 0.75, relief: 0.3, danger: 0.3, ends: 0.6, came: 1, when: 'dark', asks: ['days', 'forbid', 'strangers'], admire: { wonder: 0.15, craft: -0.03 } }) },
  company: { often: 1, when: c => c.n < 3, does: c => { const l = c.r() < 0.5; return { thing: c.one(l ? THINGS.beast : THINGS.found), living: l ? 1 : 0, did: ['fed it', 'shared', 'carried it', 'sang', 'held'], good: 0.65, relief: 0.5, ends: 0.7, find: !l, asks: ['days', 'table', 'have'], admire: { mercy: 0.08, wonder: 0.05 } }; } },
  silence: { often: 0.8, when: c => c.n === 1, does: c => ({ thing: 'silence', did: ['kept quiet', 'shouted', 'counted', 'dug', 'wept'], loss: 0.5, danger: 0.2, ends: c.r() < 0.5 ? 0.5 : -0.4, asks: ['days', 'strangers'], admire: { endure: 0.12, show: -0.05 } }) },
  visitor: { often: 0.6, when: c => c.n < 4 && c.b.ways.guests > -0.4 && !c.b.ways.ate, does: () => ({ thing: 'somebody who came to ask', did: ['shared', 'watched', 'kept quiet', 'hid', 'shouted'], good: 0.4, ends: 0.4, food: 3, guests: 0.15, asks: ['strangers', 'days'], admire: { mercy: 0.05, show: 0.04 } }) },
  // among themselves
  quarrel: { often: 0.9, when: c => c.n > 3, does: c => ({ thing: c.one(['the last of the food', 'where to camp', 'who sleeps by the fire', c.F.finds[0] ?? 'an old debt', 'something that was said', 'the work']), did: ['shouted', 'struck', 'kept quiet', 'shared', 'stood', 'counted'], hurt: 0.2, loss: 0.2, ends: c.r() < 0.5 ? 0.3 : -0.4, parts: true, asks: ['quarrel', 'lead', 'work', 'have'], admire: { order: c.r() < 0.5 ? 0.1 : -0.06 } }) },
  wrong: { often: 0.8, when: c => c.n > 4, does: c => ({ thing: c.one(['a theft', 'a lie', 'a blow in the back', 'a fire let go out', 'somebody asleep on watch', 'food kept back']), did: ['shouted', 'watched', 'struck', 'held', 'wept'], loss: 0.4, hurt: 0.2, ends: -0.4, by: true, asks: ['wrong'], admire: { mercy: -0.04, order: 0.06 } }) },
  // the cold one, or age; nothing anybody could do
  died: { often: 0.6, when: c => c.n > 4, does: c => ({ thing: 'the dead', did: ['held', 'wept', 'dug', 'sang', 'kept quiet', 'carried it'], loss: 0.6, ends: -0.2, dies: true, asks: ['dead'] }) },
  born: { often: 0.45, when: c => c.n > 4 && (c.b.young?.length ?? 0) < 5, does: () => ({ thing: 'a birth', did: ['held', 'sang', 'shared', 'watched'], good: 0.6, relief: 0.6, danger: 0.4, ends: 0.8, born: true, asks: ['teach'], admire: { mercy: 0.05 } }) },
  // what is told of somebody far away, and what they would like to be
  // somebody has said that it is out there, and now none of them can sit still
  quest: { often: 0.35, when: c => !c.b.seeks && c.F.admire.wonder > 0.15 && c.season < 3 && !c.b.holds, does: c => ({ thing: c.tale?.called ?? c.one([...THINGS.found, ...THINGS.beast]), did: ['followed', 'called back', 'climbed'], wonder: 0.6, good: 0.3, ends: 0.3, seeks: true, asks: ['lead'], admire: { wonder: 0.06 } }) },
  heard: { often: 0.7, when: c => c.tale, does: c => ({ thing: c.tale.called, did: ['watched', 'shouted', 'sang'], wonder: 0.45, good: 0.3, ends: 0.4, tale: c.tale.id, asks: ['strangers'], admire: { bloody: { force: 0.15, mercy: -0.08 }, kills: { force: 0.15, mercy: -0.1 }, hurts: { force: 0.1 }, gives: { mercy: 0.15 }, softly: { cunning: 0.12 }, bynight: { cunning: 0.12 }, both: { cunning: 0.08, mercy: 0.08 }, thing: { wonder: 0.1, force: 0.06 } }[c.tale.way] ?? {} }) },
}; // prettier-ignore

// ---------------------------------------------------------------- what every group has to settle
// question: { answer: [score(a: what they admire, c), what it is in words(k: { of, did })] }. The scores are only leanings: what they are drawn to. None names a people.
const verb = k => (DID[k.did] ?? DID.watched).they,
  has = (c, w) => +(c.b.men.filter(m => m.why === w).length > c.n / 3);
export const ASKS = {
  // who decides
  lead: {
    nobody: [(a, c) => 0.5 * a.mercy - 0.5 * a.order - 0.3 * a.force + 0.3 * has(c, 'robbed'), () => 'nobody decides: they sit until all of them want the same'],
    strongest: [a => 0.9 * a.force - 0.3 * a.mercy, () => 'whoever is strongest decides, until somebody is stronger'],
    eldest: [a => 0.5 * a.order + 0.4 * a.endure, () => 'the oldest decides'],
    turns: [a => 0.5 * a.order + 0.4 * a.mercy - 0.3 * a.show, () => 'each decides for one moon, and then never speaks of it again'],
    did: [(a, c) => 0.45 * a.endure + 0.4 * a.force + 0.15 * c.mark, k => `the one decides who did it best when it was about ${k.of}: they ${verb(k)}, and whoever holds out longest is asked`],
    least: [a => 0.6 * a.mercy - 0.7 * a.show + 0.2 * a.endure, () => 'whoever owns least decides'],
    most: [(a, c) => 0.7 * a.show - 0.2 * a.mercy + 0.4 * c.rich, () => 'whoever can show most decides'],
    lot: [a => 0.6 * a.wonder - 0.2 * a.craft + 0.2 * a.cunning, () => 'they draw lots each new moon'],
    thing: [(a, c) => 0.9 * a.wonder + 0.35 * c.mark - 0.2, k => `they ask ${k.of}, and do what they think it says`],
    dead: [(a, c) => 0.6 * c.grief + 0.3 * a.order, () => 'the dead decide: they do what the first of them would have said'],
    newest: [(a, c) => 0.4 * a.mercy + 0.4 * a.wonder - 0.5 * a.order + 0.3 * (c.b.ways.guests ?? 0) - 0.2, () => 'whoever came last decides, for they are the only one without an old quarrel'],
    maker: [a => 0.9 * a.craft, () => 'whoever makes the best things decides'],
    kept: [(a, c) => (c.F.kept.length ? 0.6 * a.cunning + 0.5 * a.wonder - 0.4 * a.force : -9), () => 'one of those they hold against their will decides, since nobody else can be trusted to want nothing'],
  },
  // who may stay
  belong: {
    anyone: [(a, c) => 0.6 * a.mercy + 0.4 * (c.b.ways.guests ?? 0), () => 'anybody may stay who is hungry'],
    trial: [(a, c) => 0.4 * a.endure + 0.3 * a.order + 0.4 * c.mark, k => `whoever wants to stay does what they did when it was about ${k.of}: they ${verb(k)}`],
    alike: [(a, c) => 0.4 * a.order + 0.5 * (c.same > 0.6), (k, b) => `only those may stay who have been through the same: ${WENT[b?.men[0]?.why] ?? 'whoever has nobody left'}`],
    nobody: [(a, c) => 0.5 * a.cunning - 0.5 * a.mercy - 0.4 * (c.b.ways.guests ?? 0) - 0.1, () => 'nobody may stay who was not born there or there from the start'],
    bare: [a => 0.5 * a.endure - 0.6 * a.show + 0.2 * a.order, () => 'whoever stays gives up everything they own on the first night'],
    name: [(a, c) => 0.5 * a.wonder + 0.3 * a.order + 0.3 * c.grief, k => `whoever stays gives up their name and is called after ${k.of}`],
    beats: [a => 0.8 * a.force - 0.2 * a.mercy, () => 'whoever can knock one of them down may have that one’s place'],
    unwanted: [(a, c) => 0.6 * a.mercy - 0.3 * a.show + 0.4 * (has(c, 'banished') || has(c, 'marked')), () => 'only those may stay whom nobody else would have'],
    even: [a => 0.6 * a.order + 0.4 * a.wonder - 0.2 * a.mercy, () => 'there must always be the same number of them: when one comes, one has to go'],
    makes: [a => 0.8 * a.craft, () => 'whoever wants to stay has to make something none of them can'],
    taken: [(a, c) => 0.5 * a.force + 0.3 * a.cunning - 0.4 * a.mercy + 0.3 * +(c.F.kept.length > 0), () => 'nobody comes to them: they fetch whom they want'],
  },
  // whose it is
  have: {
    all: [a => 0.6 * a.mercy + 0.2 * a.order - 0.4 * a.show, () => 'everything belongs to all of them'],
    own: [a => 0.4 * a.craft + 0.2 * a.show - 0.2 * a.order, () => 'each keeps what they found or made'],
    chief: [a => 0.5 * a.force + 0.3 * a.show - 0.3 * a.mercy, () => 'everything goes to the one who decides, who hands it out again'],
    carry: [a => 0.5 * a.endure + 0.3 * a.cunning - 0.4 * a.show, () => 'nobody owns more than they can carry'],
    gives: [a => 0.7 * a.mercy + 0.5 * a.show - 0.2, () => 'whoever has given away most stands highest'],
    lowest: [(a, c) => 0.5 * a.endure + 0.3 * a.force - 0.6 * a.show + 0.5 * c.rich, () => 'fine things are for the lowest: whoever wears one is laughed at'],
    drowned: [(a, c) => 0.7 * a.wonder - 0.3 * a.show + 0.2 * c.rich - 0.1, k => `the best of everything is given to ${k.of} and never seen again`],
    count: [a => 0.7 * a.order + 0.4 * a.craft, () => 'everything is counted each evening, and each gets the same number'],
    fought: [a => 0.8 * a.force + 0.2 * a.show - 0.3 * a.order, () => 'whoever can take it may have it'],
    dead: [(a, c) => 0.35 * c.grief + 0.3 * a.wonder - 0.05, () => 'the best things belong to the dead, and are only borrowed'],
  },
  // somebody comes past
  strangers: {
    feeds: [(a, c) => 0.7 * a.mercy + 0.2 * (c.b.ways.guests ?? 0), () => 'a stranger eats before they do'],
    hides: [a => 0.6 * a.cunning - 0.3 * a.force + 0.1, () => 'they are gone before a stranger has seen them'],
    toll: [a => 0.4 * a.order + 0.3 * a.cunning + 0.3 * a.force, () => 'a stranger pays, and is then as safe as at home'],
    robs: [(a, c) => 0.5 * a.force + 0.3 * a.cunning - 0.5 * a.mercy + 0.2 * c.lean, () => 'a stranger goes on without anything'],
    kills: [a => 0.6 * a.force - 0.9 * a.mercy - 0.45, () => 'no stranger gets past them alive'],
    keeps: [a => 0.6 * a.force - 0.5 * a.mercy + 0.3 * a.order + 0.2 * a.craft - 0.15, () => 'a stranger is kept, and works'],
    must: [(a, c) => 0.4 * a.wonder + 0.3 * a.order + 0.15 * c.mark - 0.05, k => `a stranger has to do as they do before anybody speaks to them: they ${verb(k)}, for ${k.of}`],
    silent: [a => 0.5 * a.craft + 0.4 * a.cunning + 0.2 * a.endure, () => 'they never show themselves: they lay things out on a stone, and take what is left there for them'],
    asks: [a => 0.6 * a.wonder + 0.3 * a.cunning, k => `a stranger is asked one question about ${k.of}, and it all depends on that`],
    blind: [a => 0.5 * a.cunning + 0.3 * a.mercy + 0.2 * a.order, () => 'a stranger is led past with a cloth over the eyes, and given something for the way'],
    honours: [a => 0.6 * a.wonder + 0.3 * a.mercy + 0.2 * a.show - 0.2, () => 'for one night a stranger is treated as if they ruled there, and at sunrise nobody knows them'],
  },
  // one of them is dead
  dead: {
    buries: [a => 0.4 * a.order + 0.2 * a.craft + 0.2, () => 'they bury their dead with what each held most dear'],
    burns: [a => 0.3 * a.force + 0.3 * a.show + 0.1, () => 'they burn their dead, and the fire must be seen from far off'],
    trees: [a => 0.4 * a.wonder + 0.3 * a.endure, () => 'they lay their dead in the crowns of trees'],
    water: [(a, c) => (c.b.wet ? 0.6 : -0.3) + 0.2 * a.wonder, () => 'they give their dead to the water'],
    carries: [(a, c) => 0.8 * c.grief + 0.2 * a.endure - 0.1, () => 'they carry the bones of their dead with them wherever they go'],
    seat: [(a, c) => 0.5 * a.wonder + 0.5 * c.grief + 0.2 * a.mercy, () => 'their dead keep their place by the fire, and are given something to eat'],
    never: [a => 0.4 * a.cunning + 0.3 * a.endure - 0.2 * a.mercy, () => 'the name of somebody who died is never said again'],
    brings: [(a, c) => 0.5 * a.force + 0.6 * c.wronged - 0.1, () => 'they lay their dead before the gate of the place they blame'],
    named: [a => 0.4 * a.mercy + 0.4 * a.order, () => 'whoever comes next gets the name of the last one who died'],
    does: [(a, c) => 0.35 * c.mark + 0.2 * a.wonder, k => `for each of their dead they do as they did for ${k.of}: they ${verb(k)}`],
    works: [a => 0.6 * a.craft - 0.3 * a.mercy, () => 'they make things out of the bones of their dead, and are proud of them'],
  },
  // one of them has done wrong
  wrong: {
    fed: [a => 0.8 * a.mercy - 0.2 * a.order, () => 'whoever does wrong is fed first for a week, until they can bear it no more'],
    away: [a => 0.5 * a.order + 0.2 * a.endure, () => 'whoever does wrong lives a season by themselves'],
    all: [a => 0.5 * a.force + 0.4 * a.order, () => 'whoever does wrong is struck once by each of them'],
    silence: [a => 0.6 * a.endure + 0.2 * a.cunning, () => 'nobody sees or hears whoever has done wrong, until they have put it right'],
    maims: [a => 0.6 * a.force - 0.8 * a.mercy + 0.2 * a.order - 0.35, () => 'whoever does wrong loses the finger it was done with'],
    kept: [(a, c) => 0.4 * a.order + 0.4 * a.force - 0.4 * a.mercy + 0.3 * +(c.F.kept.length > 0) - 0.1, () => 'whoever does wrong belongs to the one it was done to'],
    swaps: [a => 0.5 * a.mercy + 0.4 * a.order + 0.2 * a.wonder, () => 'whoever does wrong lives the life of the one it was done to, and the other way round'],
    leader: [a => 0.5 * a.order + 0.3 * a.mercy - 0.4 * a.force + 0.2 * a.endure, () => 'when somebody does wrong, the one who decides is punished for it'],
    must: [(a, c) => 0.2 * c.mark + 0.3 * a.wonder + 0.1 * a.endure, k => `whoever does wrong has to go alone to where it was, ${k.of}, and come back`],
    kills: [a => 0.7 * a.force - 0.9 * a.mercy - 0.55, () => 'whoever does wrong dies for it'],
    laughs: [a => 0.5 * a.show + 0.4 * a.cunning + 0.1 * a.mercy, () => 'the evening after, it is played out in front of everybody, and all of them laugh'],
  },
  // somebody they have beaten
  beaten: {
    frees: [a => 0.7 * a.mercy, () => 'they patch up whoever they have beaten, and let them go'],
    kills: [a => 0.6 * a.force - 0.8 * a.mercy - 0.3, () => 'they kill whoever they have beaten'],
    keeps: [(a, c) => 0.4 * a.force + 0.3 * a.order - 0.4 * a.mercy + 0.2 * a.craft + 0.2 * +(c.F.kept.length > 0), () => 'they keep whoever they have beaten'],
    ransom: [a => 0.5 * a.cunning + 0.3 * a.show, () => 'they sell whoever they have beaten back to their own'],
    joins: [a => 0.4 * a.mercy + 0.4 * a.force + 0.2 * a.order, () => 'whoever has fought them well is one of them from then on'],
    bare: [a => 0.5 * a.show + 0.4 * a.cunning + 0.1 * a.force, () => 'they send home whoever they have beaten, without a stitch on'],
    guards: [a => 0.6 * a.cunning + 0.4 * a.order - 0.2 * a.mercy - 0.1, () => 'whoever they have beaten stands guard over them, since those have most to lose'],
  },
  // how the days go by, for whoever has nobody there who would say that it is odd; and for those who learned it from them
  days: {
    counts: [a => 0.5 * a.order + 0.3 * a.endure, () => 'they cut a notch for every day, and count all of them again every evening'],
    talks: [(a, c) => 0.4 * a.mercy + 0.3 * a.wonder + 0.2 * c.mark, k => `they talk to ${k.of} all day long, and wait for the answers`],
    walks: [a => 0.4 * a.order + 0.3 * a.force, () => 'they walk the same ring round the camp every morning, and nothing may stop them'],
    silent: [a => 0.5 * a.endure + 0.2 * a.cunning, () => 'they do not speak, and show with their hands what they mean'],
    piles: [(a, c) => 0.4 * a.craft + 0.2 * a.wonder + 0.1 * c.mark, k => `they pile up stones for ${k.of}, one more each day`],
    sits: [a => 0.4 * a.cunning + 0.2 * a.wonder, k => `they sleep by day and sit up all night, because of ${k.of}`],
    digs: [a => 0.3 * a.craft + 0.3 * a.endure, () => 'they dig, every day a little deeper, and do not say what for'],
    sweeps: [a => 0.5 * a.order + 0.2 * a.show, () => 'they sweep the ground before the fire until not a leaf lies on it, and begin again'],
    sings: [a => 0.5 * a.show + 0.2 * a.mercy, () => 'they sing the same song from sunrise until noon'],
    waits: [(a, c) => 0.4 * c.grief + 0.2 * a.endure, k => `they keep room for one more under some branches, for ${/^(a|an|the) /.test(k.of) ? 'whoever comes with ' + k.of : 'whoever may come yet'}`],
  },
  // who does the hard work
  work: {
    all: [a => 0.4 * a.mercy + 0.3 * a.order, () => 'all of them do the hard work together'],
    chief: [a => 0.5 * a.mercy + 0.4 * a.endure - 0.4 * a.show, () => 'the one who decides does the lowest work'],
    kept: [(a, c) => (c.F.kept.length ? 0.6 + 0.3 * a.force - 0.4 * a.mercy : -9), () => 'those they keep do the hard work'],
    loser: [a => 0.6 * a.force + 0.2 * a.show, () => 'whoever loses at wrestling does the work next day'],
    best: [a => 0.7 * a.craft + 0.2 * a.show, () => 'hard work is an honour that has to be earned'],
    wrongs: [a => 0.5 * a.order + 0.2 * a.force - 0.1 * a.mercy, () => 'whoever has something to make good does the hard work'],
    night: [a => 0.5 * a.cunning + 0.3 * a.wonder, () => 'all work is done at night, and by day nobody is seen'],
    song: [a => 0.4 * a.wonder + 0.3 * a.mercy + 0.2 * a.show, () => 'nobody works unless somebody sings, and whoever sings does not work'],
  },
  // how they eat
  table: {
    bowl: [a => 0.5 * a.mercy + 0.2 * a.order, () => 'they all eat out of one bowl'],
    alone: [a => 0.5 * a.cunning + 0.3 * a.endure - 0.3 * a.mercy, () => 'nobody lets another see them eat: they sit in a ring with their backs to the fire'],
    last: [a => 0.6 * a.mercy + 0.2 * a.endure - 0.3 * a.force, () => 'the youngest eat first, and the one who decides gets what is left'],
    first: [a => 0.5 * a.force + 0.3 * a.show, () => 'whoever is strongest eats first, and nobody sits down before that'],
    thing: [(a, c) => 0.6 * a.wonder + 0.25 * c.mark, k => `the first bite is for ${k.of}, and is thrown into the fire`],
    dark: [a => 0.5 * a.wonder + 0.3 * a.cunning, () => 'they never eat while it is light'],
    given: [a => 0.6 * a.endure - 0.3 * a.show + 0.2 * a.wonder, () => 'they eat nothing they have killed themselves, only what is found or given'],
    taster: [(a, c) => (c.F.kept.length ? 0.4 + 0.5 * a.cunning + 0.2 * a.force : -9), () => 'one of those they keep has to taste everything first'],
    dead: [(a, c) => 0.5 * c.grief + 0.2 * a.wonder, () => 'they lay a place for whoever died last, and that one is served first'],
    feast: [a => 0.6 * a.show + 0.3 * a.mercy - 0.2 * a.endure, () => 'they go hungry for three days and eat everything on the fourth'],
    earns: [a => 0.4 * a.craft + 0.4 * a.order, () => 'before anybody eats they say what they have done that day, and whoever has nothing to say waits'],
  },
  // two of them want the same thing
  quarrel: {
    fists: [a => 0.7 * a.force - 0.1 * a.mercy, () => 'two who quarrel fight it out before all the others, without weapons, and then eat together'],
    lots: [a => 0.4 * a.wonder + 0.3 * a.order, () => 'two who quarrel draw a straw, and it is never spoken of again'],
    did: [(a, c) => 0.4 * a.endure + 0.2 * c.mark, k => `two who quarrel do it as it was with ${k.of}: they ${verb(k)}, and whoever stops first has lost`],
    silent: [a => 0.6 * a.endure + 0.1 * a.order, () => 'two who quarrel sit facing each other, and whoever speaks first has lost'],
    swap: [a => 0.5 * a.mercy + 0.2 * a.craft, () => 'two who quarrel have to argue the other one’s side, until everybody laughs'],
    stranger: [a => 0.3 * a.mercy + 0.4 * a.cunning + 0.1 * a.wonder, () => 'two who quarrel wait for the next stranger who comes by, and that one decides'],
    both: [a => 0.5 * a.order - 0.2 * a.mercy, () => 'when two quarrel over something, it is broken, and neither has it'],
    coals: [a => 0.4 * a.endure + 0.4 * a.wonder + 0.1 * a.force, () => 'two who quarrel hold a hand over the embers, and whoever holds out longer is right'],
    leave: [a => 0.4 * a.cunning - 0.3 * a.order, () => 'when two quarrel, one of them has to go, and they settle between them who it is'],
  },
  // there is a war, and it is not theirs, or they think it is
  war: {
    hides: [(a, c) => 0.5 * a.cunning + 0.2 * a.endure - 0.4 * a.force + 0.1 - 0.5 * c.loyal, () => 'when there is war, they put their fires out until it is over'],
    serves: [(a, c) => (c.loyal ? 0.55 + 0.4 * a.order + 0.3 * a.force : -9), (k, b) => `when there is war, they go and fight for ${b?.loyal ? 'the crown their first ones swore to' : 'those they come from'}, whether anybody knows them there or not`],
    pays: [a => 0.6 * a.force + 0.3 * a.cunning + 0.3 * a.show - 0.4 * a.mercy - 0.1, () => 'when there is war, they fight for whoever has most to give'],
    wounded: [a => 0.8 * a.mercy - 0.2 * a.force, () => 'when there is war, they carry in the wounded of both sides, and ask nobody which'],
    loots: [a => 0.5 * a.cunning + 0.2 * a.craft - 0.3 * a.order - 0.2 * a.mercy, () => 'when there is war, they come the night after, and take what the dead do not need'],
    watches: [a => 0.4 * a.wonder + 0.3 * a.endure + 0.1, () => 'when there is war, they go and look at it from a hill, and do not take sides'],
    weaker: [a => 0.4 * a.force + 0.5 * a.mercy - 0.1, () => 'when there is war, they fight for whoever is losing'],
  },
  // what a child has to know
  teach: {
    does: [(a, c) => 0.5 * c.mark, k => `the first thing a child learns is what to do about ${k.of}: they ${verb(k)}`],
    fight: [a => 0.8 * a.force, () => 'the first thing a child learns is how to fall and get up'],
    share: [a => 0.7 * a.mercy, () => 'the first thing a child learns is to give half of it away'],
    hide: [a => 0.7 * a.cunning, () => 'the first thing a child learns is not to be found'],
    make: [a => 0.7 * a.craft, () => 'the first thing a child is given is a tool'],
    still: [a => 0.7 * a.endure, () => 'the first thing a child learns is to be silent'],
    count: [a => 0.6 * a.order, () => 'the first thing a child learns is to count'],
    tell: [a => 0.6 * a.wonder + 0.1, () => 'the first thing a child learns is how all of it began'],
  },
}; // prettier-ignore
// What is done at night follows from what was done on the day it is about (hinterland/js/gathering.js plays them).
const RITES = { struck: 'spar', stood: 'spar', shouted: 'stamp', ran: 'leap', climbed: 'leap', waded: 'walk', followed: 'walk', dug: 'walk', 'lay still': 'still', hid: 'kneel', 'kept quiet': 'still', watched: 'still', held: 'kneel', wept: 'kneel', 'called back': 'ring', sang: 'ring', 'carried it': 'gift', 'fed it': 'gift', ate: 'gift', shared: 'gift', counted: 'walk' }; // prettier-ignore
// What a village may want such people for, in words: what they do there, what they are called for it.
export const SERVES = {
  guard: ['stand guard at', 'the Night Guards'], bury: ['bury the dead of', 'the Gravediggers'], heal: ['sit with the sick of', 'the Sick Nurses'], build: ['mend roofs in', 'the Roofers in the Wood'],
  judge: ['settle the quarrels of', 'the Judges in the Wood'], foretell: ['tell what is coming to', 'the Askers'], spy: ['listen at the doors of others for', 'the Ears'], play: ['put on plays for', 'the Players in the Wood'],
}; // prettier-ignore
// What somebody can hold to who is by themselves: of these questions, these answers. The others need others.
const ALONE = {
  have: ['carry', 'drowned', 'dead'], table: ['thing', 'dark', 'given', 'dead', 'feast'], dead: ['carries', 'seat', 'buries', 'trees'], days: Object.keys(ASKS.days),
  strangers: ['feeds', 'hides', 'toll', 'robs', 'kills', 'silent', 'asks', 'blind', 'honours'], belong: ['anyone', 'trial', 'alike', 'nobody', 'bare', 'name', 'unwanted', 'makes'], forbid: [],
}; // prettier-ignore
// And what the one thing is that all of them wear, of what.
export const BADGES = {
  collar: of => (of === 'a rope' ? 'a piece of rope round the neck, cut through' : `half a collar${of && RICHES.includes(of) ? ` of ${of}` : ''}, cut open, with a link of the chain on it`),
  colours: () => 'strips of the banners of both sides', pot: () => 'a pot with a fire in it on the back', bones: () => 'bones, laced together, over the breast', mask: () => 'a board before the face, with a slit to see through',
  charm: of => `${of ?? 'something'}, or what is meant to be that, on a string`,
}; // prettier-ignore
export const QUESTIONS = Object.keys(ASKS);
// Why somebody is out there, as they would say it.
export const WENT = {
  hungry: 'whoever has starved', robbed: 'whoever was robbed on the road', empty: 'whoever’s home has died out', followed: 'whoever has left a good life for this',
  sick: 'whoever has had the sickness and lived', war: 'whoever has seen their home burn', deserted: 'whoever has run from an army', debt: 'whoever owes more than they have',
  master: 'whoever learned from the same master', shunned: 'whoever was not listened to at home', grief: 'whoever has buried somebody too young', born: 'whoever was born out there',
  faith: 'whoever believes as they do', banished: 'whoever was sent away', drowned: 'whoever lost their home to the water', cheated: 'whoever has been cheated by those they trusted',
  taken: 'whoever was brought there against their will', herds: 'whoever has never slept two nights in one place', ruins: 'whoever has lived among old walls',
  wed: 'whoever has gone out there to be with somebody', refused: 'whoever has been turned away by the others',
  bound: 'whoever was bound to somebody and broke out',
}; // prettier-ignore

// What a deed anywhere may make of those it was done to: they leave over it, and this is what goes with them. kind: { why, thing, did, and what a moment has }.
export const LEAVES = {
  clawed: { why: 'claw', thing: 'what comes at night', did: ['hid', 'ran', 'lay still', 'kept quiet'], danger: 0.8, loss: 0.4, wonder: 0.3, admire: { cunning: 0.1, force: 0.08 } },
  'many died': { why: 'sick', thing: 'the sickness', did: ['held', 'hid', 'dug', 'ran', 'kept quiet'], danger: 0.8, loss: 0.7, relief: 0.4, admire: { endure: 0.2, mercy: 0.1 } },
  sickness: { why: 'sick', thing: 'the sickness', did: ['ran', 'hid', 'held'], danger: 0.6, loss: 0.3, relief: 0.5, admire: { cunning: 0.1 } },
  taken: { why: 'war', thing: 'soldiers', did: ['hid', 'ran', 'stood', 'watched'], danger: 0.85, loss: 0.7, admire: { force: 0.15 } },
  sacked: { why: 'war', thing: 'soldiers', did: ['hid', 'ran', 'struck'], danger: 0.95, loss: 0.9, admire: { force: 0.2, mercy: -0.1 } },
  'took the city': { why: 'war', thing: 'those who sit on the seat now', did: ['ran', 'hid', 'watched', 'kept quiet'], danger: 0.8, loss: 0.6, admire: { force: 0.2, endure: 0.1 } },
  'judged their way': { why: 'banished', thing: 'the new law', did: ['stood', 'kept quiet', 'ran'], danger: 0.6, loss: 0.5, admire: { order: -0.2, cunning: 0.15 } },
  burnt: { why: 'war', thing: 'fire', did: ['ran', 'watched', 'carried it'], danger: 0.7, loss: 0.8, admire: { endure: 0.1 } },
  broken: { why: 'deserted', thing: 'the battle', did: ['ran', 'stood', 'lay still', 'hid', 'struck'], danger: 0.95, relief: 0.5, loss: 0.4, army: true, admire: { force: 0.15, order: 0.15 } },
  'fell in battle': { why: 'deserted', thing: 'the battle', did: ['ran', 'stood', 'lay still'], danger: 0.95, relief: 0.5, loss: 0.5, army: true, admire: { force: 0.1, order: 0.1 } },
  'false cure': { why: 'cheated', thing: 'the cure', did: ['wept', 'shouted', 'counted'], loss: 0.6, hurt: 0.4, admire: { cunning: 0.15, mercy: -0.1 } },
  'cheat caught': { why: 'cheated', thing: 'false dice', did: ['shouted', 'struck', 'counted'], loss: 0.4, admire: { cunning: 0.15 } },
  'not heard': { why: 'shunned', thing: 'a closed door', did: ['stood', 'shouted', 'kept quiet'], loss: 0.5, admire: { order: -0.2, endure: 0.1 } },
  promised: { why: 'cheated', thing: 'the cart that never came', did: ['watched', 'counted', 'held'], loss: 0.5, admire: { endure: 0.15 } },
  'died waiting': { why: 'grief', thing: 'the healer who came too late', did: ['held', 'wept', 'shouted'], loss: 0.8, admire: { mercy: 0.2 } },
  'died of wounds': { why: 'grief', thing: 'a wound', did: ['held', 'wept', 'struck'], loss: 0.7, admire: { mercy: 0.1 } },
  died: { why: 'grief', thing: 'a grave', did: ['dug', 'held', 'wept'], loss: 0.7, admire: { endure: 0.1 } },
  'house built': { why: 'debt', thing: 'a debt', did: ['ran', 'counted', 'hid'], loss: 0.6, danger: 0.3, admire: { cunning: 0.15, show: -0.15 } },
  'price set': { why: 'debt', thing: 'a debt', did: ['ran', 'counted', 'hid', 'shouted'], loss: 0.6, danger: 0.3, admire: { cunning: 0.1, show: -0.2, order: -0.1 } },
  'torn down': { why: 'shunned', thing: 'their old house', did: ['watched', 'carried it', 'shouted'], loss: 0.7, admire: { endure: 0.15 } },
  foretold: { why: 'faith', thing: 'what was foretold', did: ['sang', 'followed', 'watched'], wonder: 0.8, admire: { wonder: 0.35 } },
  honoured: { why: 'master', thing: 'their master', did: ['followed', 'watched', 'counted'], good: 0.6, wonder: 0.4, admire: { craft: 0.35, order: 0.1 } },
  dismissed: { why: 'shunned', thing: 'an old office', did: ['stood', 'kept quiet'], loss: 0.5, admire: { order: 0.2, show: 0.1 } },
  'gathered outside': { why: 'shunned', thing: 'a shut gate', did: ['shouted', 'stood'], loss: 0.4, danger: 0.4, admire: { force: 0.1 } },
}; // prettier-ignore

// In words: how it is done there, one answer.
export function says(q, k, b = null) {
  const o = ASKS[q]?.[k?.is];
  return o ? o[1](k, b) : null;
}

// And whom it does not hold for: { of: the thing, is: what is done with them instead }.
const FITS = { strangers: ['found'], wrong: ['food', 'beast'], dead: ['harm', 'food'], beaten: ['sign', 'beast'], belong: ['found', 'beast', 'food'] },
  WHOM = { strangers: 'whoever carries', wrong: 'whoever did it for the sake of', dead: 'whoever died of', beaten: 'whoever asks for it in the name of', belong: 'whoever brings' }; // prettier-ignore
export function except(q, k, b = null) {
  if (!k.but || !WHOM[q]) return null;
  return `${k.now ? 'for' : 'but not'} ${WHOM[q]} ${k.but.of}: then ${says(q, { ...k, is: k.but.is }, b)}`;
}

// What is done to one of their own, by what they think is right, and the deed it is written down as.
const DONE = { away: 'sent off', maims: 'maimed one of their own', kills: 'put to death', kept: 'made unfree', all: 'struck by each' }; // prettier-ignore

export class Folkways {
  constructor(bands) {
    this.bands = bands;
    this.trade = bands.trade;
  }
  #note(...o) {
    if (this.bands.silent) return null;
    const [, , , , e] = o;
    if (this.bands.of(e.by)?.men.length === 1) e.one = 1; // it is told of one person then, not of several
    return this.trade.ledger?.note(...o);
  }
  r() {
    return this.trade.r('folkways');
  }
  one(l) {
    return l[floor(this.r() * l.length)];
  }
  // A band as it begins: how its people are by nature, and nothing settled.
  begins(b) {
    if (b.folk) return b.folk;
    const L = this.trade.lives,
      t = b.men.map(m => L.temper(m.i)),
      mean = k => t.reduce((s, q) => s + q[k], 0) / (t.length || 1) - 0.5,
      own = () => 0.5 * (this.r() - 0.5);
    b.folk = {
      admire: {
        force: 0.8 * mean('bold') + own(), mercy: 0.8 * mean('open') + own(), endure: 0.5 * mean('broods') + own(), cunning: -0.5 * mean('bold') + own(),
        craft: own(), order: own(), show: own(), wonder: 0.4 * mean('broods') + own(),
      },
      says: {}, live: { road: 0.2, beg: 0.2, barter: 0.2, till: 0.2, ruins: 0.2 }, has: {}, finds: [], kept: [], worn: null, wear: null, forbids: null,
    }; // prettier-ignore
    for (const k in b.folk.admire) b.folk.admire[k] = round(clamp(b.folk.admire[k]) * 1000) / 1000 + 0;
    return b.folk;
  }
  // Those who split off keep what they believe, and nobody they held.
  splits(b) {
    if (b.folk) {
      const { prophet: _, known: __, tie: ___, ...F } = structuredClone(b.folk);
      b.folk = { ...F, kept: [], finds: [] };
    }
  }
  // what comes over somebody makes them think more or less of a thing. The more they have settled, the slower: nobody turns every other week.
  #moves(b, by, n = 1) {
    const F = b.folk,
      old = 1 / (1 + min(1.5, 0.03 * (F.told ?? 0))); // but never so slow that nothing could turn them any more
    F.told = (F.told ?? 0) + 1;
    // what nothing has to do with for a long time is thought of less
    for (const k of ADMIRE) if (!(k in by)) F.admire[k] = round(F.admire[k] * (1000 - 15 * old)) / 1000 + 0; // + 0: a saved world knows no -0
    for (const k in by) if (k in F.admire) F.admire[k] = round(clamp(F.admire[k] + by[k] * n * old * (1 - 0.6 * abs(F.admire[k]))) * 1000) / 1000 + 0; // prettier-ignore
  }
  // Everything one may look at to say what happens, or to answer something.
  #scene(b, day) {
    const { trade } = this,
      F = this.begins(b),
      n = b.men.length,
      T = b => this.#tale(b),
      why = {};
    for (const m of b.men) why[m.why] = (why[m.why] ?? 0) + 1;
    return {
      b, F, n, day, r: () => this.r(), one: l => this.one(l), sway: () => (this.r() < 0.6 ? 1 : -1.3),
      season: floor((((day % 96) + 96) % 96) / 24),
      vein: vein(trade.s.seed ?? 1, b.x, b.z),
      get tale() { return (this.told ??= [T(b)])[0]; },
      rich: +RICHES.some(k => F.has[k]),
      lean: +(b.food < n), same: max(...Object.values(why)) / n,
      wronged: +((b.shunned && Object.keys(b.shunned).length > 0) || (why.robbed ?? 0) + (why.shunned ?? 0) + (why.war ?? 0) > n / 2),
      loyal: +!!b.loyal, mark: 0, grief: 0,
    }; // prettier-ignore
  }
  #tale(b) {
    const T = this.trade.tales;
    if (this.r() > 0.3 || !T?.on) return null;
    const l = T.around(b.x, b.z, { kind: 'figure' }, 3);
    return l.length ? this.one(l) : null;
  }

  // ---------------------------------------------------------------- once a day
  day(b, day, before) {
    const F = this.begins(b);
    this.early = before;
    if (b.due && b.due.day < floor(day) && !this.bands.held(b)) this.done(b, {}, day);
    if (!b.men.length) return;
    const c = this.#scene(b, day);
    if (this.r() < 0.05) this.#befalls(b, c, day);
    // an empty belly makes nobody kinder
    if (c.lean && this.r() < 0.1) this.#moves(b, { force: 0.05, mercy: -0.05, cunning: 0.04 });
    this.#kept(b, c, day);
    if (before) return;
    if (b.seeks && !b.holds) this.#seeks(b, c, day);
    this.#wars(b, c, day);
    if (!b.holds && !b.due && this.r() < 0.06) this.#passes(b, c, day);
    if (!b.holds && this.r() < 0.1) this.#lives(b, c, day);
    if (F.known && this.r() < 0.05) this.#known(b, day);
    if (b.men.length > 2 && this.r() < 0.012) this.#meets(b, c, day);
    const s = F.says.strangers?.is;
    if (s && !b.ways.ate && !b.ways.cruel) {
      // what they do to strangers is what a stranger may expect
      const does =
          {
            feeds: 0.8,
            honours: 0.7,
            must: 0.3,
            asks: 0.1,
            blind: 0.1,
            silent: -0.1,
            toll: 0,
            hides: -0.25,
            robs: -0.6,
            keeps: -0.7,
            kills: -1,
          }[s] ?? 0,
        to = b.ways.gives > 2 ? max(does, 0.6) : does; // whoever has given so much away is glad of company
      b.ways.guests = clamp(b.ways.guests + clamp(to - b.ways.guests, -0.02, 0.02));
    }
  }
  // They are after something, from one glade to the next, and it may not be there at all.
  #seeks(b, c, day) {
    const q = b.seeks,
      why = because(q.e);
    if (day < q.until) {
      if (day - b.moved > 5) this.bands.move(b);
      return;
    }
    delete b.seeks;
    const found = this.r() < 0.4,
      o = this.#note(found ? 'found it' : 'never found it', floor(day), b.x, b.z, { by: b.id, what: q.of, n: floor(day - q.since), w: found ? 2 : 1, why }); // prettier-ignore
    if (found && THINGS.found.includes(q.of)) b.folk.finds = [q.of, ...b.folk.finds].slice(0, 4);
    this.trade.lives.happened({ day, id: o?.id, who: b.men.map(m => m.i), thing: q.of, did: found ? 'carried it' : 'held', wonder: found ? 0.9 : 0.2, good: found ? 0.6 : 0, loss: found ? 0 : 0.5, place: 'the wood' }); // prettier-ignore
    this.#moves(b, found ? { wonder: 0.15, show: 0.05 } : { wonder: -0.2, craft: 0.06, endure: 0.08 });
    // whoever led them there has it to answer for
    if (!found && b.folk.says.lead) b.folk.says.lead.sure *= 0.3;
    this.asked(b, found ? 'have' : 'lead', o, day, { thing: q.of, did: found ? 'carried it' : 'watched' }, c);
  }
  #befalls(b, c, day) {
    const l = Object.entries(HAPS).filter(([, h]) => !h.when || h.when(c));
    let v = this.r() * l.reduce((s, [, h]) => s + h.often, 0);
    const [how, h] = l.find(([, h]) => (v -= h.often) <= 0) ?? l[0];
    this.befell(b, how, h.does(c), day, c);
  }
  // Something has happened to them. e: as HAPS gives it. Everybody remembers it as it was for them; what they did, most of them, is what they think
  // well of afterwards, or no longer do.
  befell(b, how, e, day, c = this.#scene(b, day)) {
    const { trade } = this,
      F = this.begins(b),
      L = trade.lives,
      seed = floor(97 * this.r()),
      verbs = [].concat(e.did ?? 'watched'),
      // each does what is in them, but one of them begins, and most do as that one does
      lead = verbs[floor(verbs.length * this.r())],
      did = i => (hash(i, seed, 2103) < 0.65 ? lead : verbs[floor(verbs.length * hash(i, seed, 2104))]),
      turn = TURNS[DID[lead]?.turn] ?? TURNS.still,
      gone = e.dies && b.men.length > 3 ? b.men[floor(this.r() * b.men.length)] : null,
      other = e.by && b.men.length ? b.men[floor(this.r() * b.men.length)] : null,
      o = this.#note('befell', floor(day), b.x, b.z, { by: b.id, what: e.thing, how, did: lead, ...(other && { name: other.n, soul: other.i }), ...(gone && { name: gone.n, soul: gone.i, dead: 1 }), w: e.w ?? 0, why: because(e.tale, e.why) }); // prettier-ignore
    if (gone) {
      F.lost = (F.lost ?? 0) + 1;
      b.men = b.men.filter(m => m !== gone);
      L.forget(gone.i);
    }
    const { danger, loss, hurt, relief, wonder, good, came, when, living } = e;
    L.happened({ day, id: o?.id, who: b.men.map(m => m.i), thing: e.thing, did, danger, loss, hurt, relief, wonder, good, came, when, living, place: e.place ?? 'the camp', common: 0.25 }); // prettier-ignore
    if (e.spell) for (const m of b.men) L.spell(m.i, { thing: e.thing, way: e.spell, share: 0.7, usual: 0.1, hard: clamp(0.4 + 0.3 * c.lean, 0, 1), from: day - 12, day, until: day }); // prettier-ignore
    if (e.seeks && !b.old?.quiet) b.seeks = { of: e.thing, since: floor(day), until: floor(day) + 20 + floor(50 * this.r()), e: o?.id }; // prettier-ignore
    if (e.food) b.food += e.food;
    if (e.guests) b.ways.guests = clamp(b.ways.guests + e.guests);
    if (e.scarce) b.scarce = floor(day) + e.scarce;
    if (!this.bands.silent) this.#turns(b, e, o, day, c);
    if (!b.men.length || !this.bands.of(b.id)) return o;
    // what they hold to has not helped them
    if ((e.ends ?? 0) < -0.3) for (const q of e.asks ?? []) if (F.says[q]) F.says[q].sure = clamp(F.says[q].sure + 0.45 * e.ends, 0, 1); // prettier-ignore
    if (e.find) F.finds = [e.thing, ...F.finds.filter(t => t !== e.thing)].slice(0, 4);
    if (e.rich) F.has[e.rich] = (F.has[e.rich] ?? 0) + 6;
    if (e.born && b.young && b.young.length < 5) b.young.push({ i: 9e4 + ((number(b.id) * 8 + 50 + floor(day)) % 9000), n: this.trade.name('bands'), age: 0, since: floor(day) }); // prettier-ignore
    this.#moves(b, turn, 0.4 * (e.ends ?? 0.3));
    if (e.admire) this.#moves(b, e.admire);
    this.#rite(b, { ...e, did: lead }, o, day);
    if (abs(e.ends ?? 0) > 0.4 && this.r() < 0.2) this.#excepts(b, e, o, day);
    for (const q of e.asks ?? [])
      if (F.says[q] || this.r() < 0.7)
        this.asked(b, q, o, day, { thing: e.thing, did: lead, when }, c, other);
    return o;
  }
  // What some of the things that can happen do besides.
  #turns(b, e, o, day, c) {
    const F = b.folk,
      { trade } = this,
      near = far => trade.set.nodes.filter(n => n.kind !== 'city' && D(n, b) < far && trade.s.nodes[n.id].folk > 5).sort((x, y) => D(x, b) - D(y, b))[0]; // prettier-ignore
    if (e.prophet) {
      const m = {
        ...trade.man(1, { n: trade.name('bands') }),
        from: b.from,
        why: 'faith',
        since: floor(day),
      };
      trade.s.nodes[b.from].folk = max(0, trade.s.nodes[b.from].folk - 1);
      b.men.push(m);
      F.prophet = { i: m.i, n: m.n, of: e.thing, since: floor(day), why: o?.id };
      this.#note('a prophet came', floor(day), b.x, b.z, { by: b.id, name: m.n, soul: m.i, what: e.thing, w: 1, why: because(o?.id) }); // prettier-ignore
      F.badge ??= this.#badge(e.thing, o?.id);
    } else if (e.exposed) {
      const m = b.men.find(m => m.i === F.prophet.i),
        k = F.prophet;
      delete F.prophet;
      if (e.exposed === 'less') {
        for (const q in F.says) if (F.says[q].of === named(k.of)) F.says[q].sure *= 0.2;
        if (m && !m.out && b.men.length > 3 && !b.due) this.due(b, { act: this.r() < 0.4 + 0.4 * F.admire.force ? 'kills' : 'away', whom: { i: m.i, n: m.n, from: m.from }, own: true, why: because(o?.id, k.why) }, day); // prettier-ignore
        // and there are always some who go on believing it, and do so elsewhere
        this.#leave(b, 0.35, o, day, 'believed');
      }
    } else if (e.toppled) {
      const m = b.men[0];
      if (F.says.lead) F.says.lead.sure = 0.05;
      if (this.r() < 0.5) this.#leave(b, 0.4, o, day, 'toppled', m);
      else {
        b.men = [...b.men.slice(1), m];
        this.#note('toppled', floor(day), b.x, b.z, {
          by: b.id,
          name: m.n,
          soul: m.i,
          w: 1,
          why: because(o?.id),
        });
      }
    } else if (e.parts && c.n > 6 && e.ends < 0 && this.r() < 0.35) this.#leave(b, 0.45, o, day, 'quarrel');
    else if (e.hired) {
      const n = near(2300);
      if (!n) return;
      const a = F.admire,
        // nobody asks one person to put up a roof or to stand guard over a village
        one = c.n < 4 ? { guard: -9, build: -9, spy: -9, play: -9 } : {},
        as = Object.entries({ guard: a.force + 0.2 * a.order, bury: a.endure + 0.2 * a.wonder, heal: a.mercy, build: a.craft, judge: a.order + 0.1 * a.mercy, foretell: a.wonder - 0.1, spy: a.cunning + 0.1, play: a.show + 0.1 }).map(([k, v]) => [k, v + (one[k] ?? 0) + 0.35 * this.r()]).reduce((x, y) => (y[1] > x[1] ? y : x))[0]; // prettier-ignore
      F.known = { as, at: n.id, since: floor(day), sure: 0.4 };
      F.known.why = this.#note('hired', floor(day), b.x, b.z, { by: n.id, to: b.id, what: as, w: 2, why: because(o?.id) })?.id; // prettier-ignore
    } else if (e.wedding) {
      const n = near(2300),
        m = b.men.at(-1);
      if (!n || !m || m.out) return;
      F.tie = { at: n.id, n: m.n, since: floor(day) };
      b.ways.guests = clamp(b.ways.guests + 0.2);
      this.bands.unshun(b, n.id);
      this.#note('married out', floor(day), b.x, b.z, { by: b.id, to: n.id, name: m.n, soul: m.i, w: 2, why: because(o?.id) }); // prettier-ignore
      this.asked(b, 'belong', o, day, { thing: 'a wedding', did: 'sang' }, c);
    } else if (e.claimed && e.ends < 0) {
      const n = near(4000);
      F.finds = F.finds.filter(t => t !== e.thing);
      if (n) this.#note('took it back', floor(day), b.x, b.z, { by: n.id, to: b.id, what: e.thing, w: 1, why: because(o?.id) }); // prettier-ignore
    }
  }
  // Some of them go, and are no friends of the others: on whatever they were surest of, they think the opposite from then on.
  #leave(b, share, o, day, how, first = null) {
    const l = b.men.filter(m => !m.out && m !== first).slice(1),
      n = floor(share * b.men.length);
    if (!n && !first) return null;
    const went = this.bands.parts(b, [...(first && !first.out ? [first] : []), ...(n ? l.slice(-n) : [])]);
    if (!went) return null;
    const { o: to, e } = went,
      F = to.folk,
      q = Object.keys(F.says).sort((x, y) => F.says[y].sure - F.says[x].sure)[0],
      a = F.admire;
    for (const k of ADMIRE) if (abs(a[k]) > 0.15 && this.r() < 0.5) a[k] = round(-700 * a[k]) / 1000;
    this.#note('fell out', floor(day), b.x, b.z, { by: to.id, to: b.id, how, what: q ?? null, n: to.men.length, w: 2, why: because(o?.id, e?.id) }); // prettier-ignore
    F.against = b.id;
    if (q) {
      const c = this.#scene(to, day),
        is = F.says[q].is,
        k = F.says[q];
      const l = Object.keys(ASKS[q]).filter(k => k !== is).map(is => [is, this.#score(q, is, a, c) + 0.3 * this.r()]).reduce((x, y) => (y[1] > x[1] ? y : x)); // prettier-ignore
      F.says[q] = { ...k, is: l[0], sure: 0.6, since: floor(day), n: 1 };
      F.says[q].why = [this.#note('made a custom', floor(day), to.x, to.z, { by: to.id, what: q, how: l[0], of: k.of, did: k.did, was: is, w: 1, why: because(o?.id) })?.id].filter(Boolean); // prettier-ignore
    }
    if (how === 'believed' && to.ways.own !== undefined) to.sure = 0.8;
    return to;
  }
  // For hermits.js: m, who grew up there, goes and lives alone, and otherwise.
  leaves(b, m, day, how) {
    return this.#leave(b, 0, null, day, how, m);
  }
  // Somebody lives with one of them now, and nothing that was settled by one holds for two as it did. from: the band they come from, if it is one.
  weds(b, from, e, day) {
    const F = this.begins(b);
    if (from) this.brings({ folk: { ...from.folk, kept: [], finds: [] }, id: from.id }, b, e, day);
    const l = Object.keys(F.says);
    if (l.length && b.men.length < 4) F.says[this.one(l)].sure *= 0.4;
    this.#moves(b, { mercy: 0.1 });
    this.asked(b, this.r() < 0.5 ? 'days' : 'table', e, day, { thing: 'somebody new', did: 'shared' });
  }
  // What is settled there is given on: a question comes up again, over a child or a dead person, and is answered by those who are there now.
  hands(b, q, near, e, day) {
    const F = this.begins(b);
    this.asked(b, q, e, day, near);
    if (F.says.days && this.r() < 0.5) this.asked(b, 'days', e, day, near);
  }
  // Those of b are with o now, and what they were surest of goes with them. If more came than were there, it is the others who learn.
  brings(b, o, e, day) {
    const F = b.folk,
      G = this.begins(o);
    if (!F) return;
    G.finds = [...new Set([...G.finds, ...F.finds])].slice(0, 4);
    while (F.kept.length && G.kept.length < FEW) G.kept.push(F.kept.pop());
    if (b.young?.length) [o.young, b.young] = [[...(o.young ?? []), ...b.young].slice(0, 5), b.young.slice(max(0, 5 - (o.young?.length ?? 0)))]; // prettier-ignore
    G.lost = (G.lost ?? 0) + (F.lost ?? 0);
    if (F.badge) G.badge ??= F.badge; // never an empty one: a kept game would put it in another order
    const q = Object.keys(F.says).filter(q => F.says[q].sure > (G.says[q]?.sure ?? 0)).sort((x, y) => F.says[y].sure - F.says[x].sure)[0]; // prettier-ignore
    if (!q || F.says[q].is === G.says[q]?.is) return;
    G.says[q] = { ...F.says[q], sure: 0.45, since: floor(day), n: 1 };
    const l = this.#note('learned from them', floor(day), o.x, o.z, { by: o.id, to: b.id, what: q, how: F.says[q].is, of: F.says[q].of, did: F.says[q].did, w: 1, why: because(e?.id, F.says[q].why?.[0]) }); // prettier-ignore
    if (l) G.says[q].why = [l.id];
  }
  // What was so great or so terrible that they come together for it from then on, and do again what they did then. A people that gathers for a beast of the wood has that already.
  #rite(b, e, o, day) {
    const { ways } = b,
      much = max(0.8 * (e.wonder ?? 0), 0.9 * (e.danger ?? 0) * (e.relief ?? 0), 0.6 * (e.loss ?? 0));
    if (ways.night || !noun(e.thing) || this.r() > 0.75 * max(0, much - 0.2)) return;
    ways.night = this.one(['full', 'new', 'every', 'full']);
    ways.rite = RITES[e.did] ?? 'ring';
    ways.own = named(e.thing);
    if (o) ways.because.night = ways.because.rite = o.id;
    b.sure = max(b.sure, 0.5);
    this.#note('gather', floor(day), b.x, b.z, { by: b.id, what: ways.night, of: ways.own, how: ways.rite, w: 1, why: because(o?.id) }); // prettier-ignore
    if (!b.folk.badge) {
      const g = this.#badge(e.thing, o?.id);
      if (!['charm', 'mask'].includes(g.what) || this.r() < 0.35) b.folk.badge = g;
    }
    this.bands.onChange(b, 'ways');
  }
  // One thing that all of them wear, so that one knows them by it: it says what they come from. What kind of thing it is follows from what kind of thing that was.
  #badge(thing, why) {
    const t = named(thing),
      what = /fire|ember|lightning|smoke/.test(t) ? 'pot' : /battle|soldiers|war|helmet|sword/.test(t) ? 'colours' : /dead|grave|sickness|fever|wound/.test(t) ? 'bones' : THINGS.sign.includes(t) ? 'mask' : 'charm'; // prettier-ignore
    return { what, of: t, ...(why && { why }) };
  }
  // The village they work for has need of them again.
  #known(b, day) {
    const F = b.folk,
      k = F.known,
      { trade } = this,
      N = trade.s.nodes[k.at];
    if (!N || b.ways.ate || b.ways.cruel || b.shuns[k.at] > day) {
      delete F.known;
      return;
    }
    const good = this.r() < 0.8;
    k.sure = clamp(k.sure + (good ? 0.07 : -0.2), 0, 1);
    if (good) {
      const n = min(5, max(0, N.stock.food - 10));
      N.stock.food -= n;
      b.food += n;
      this.#moves(b, { guard: { force: 0.05, order: 0.03 }, bury: { endure: 0.05, wonder: 0.03 }, heal: { mercy: 0.06 }, build: { craft: 0.06 }, judge: { order: 0.06 }, foretell: { wonder: 0.05, show: 0.03 }, spy: { cunning: 0.06 }, play: { show: 0.06 } }[k.as]); // prettier-ignore
      k.n = (k.n ?? 0) + 1;
      if (k.n === 4 || (k.n > 4 && k.n % 12 === 0)) this.#note('known for it', floor(day), b.x, b.z, { by: b.id, to: k.at, what: k.as, w: 2, why: because(k.why) }); // prettier-ignore
    } else if (k.sure < 0.15) {
      this.#note('no longer wanted', floor(day), b.x, b.z, { by: k.at, to: b.id, what: k.as, w: 1, why: because(k.why) }); // prettier-ignore
      this.#moves(b, { mercy: -0.1, force: 0.06 });
      delete F.known;
    }
  }
  // One more has come. They bring what drove them out, and who may stay is asked again; it may be that they may not.
  comes(b, m, e, day) {
    const c = this.#scene(b, day),
      l = Object.values(LEAVES).find(l => l.why === m.why);
    b.men.push(m);
    if (l) {
      const { why: _, army: __, admire, did, ...how } = l;
      this.trade.lives.happened({ day, id: e?.id, who: [m.i], ...how, did: did[floor(did.length * this.r())], place: this.trade.node[m.from]?.name }); // prettier-ignore
      this.#moves(b, admire, 1.5 / b.men.length);
    }
    this.asked(b, 'belong', e, day, { thing: 'somebody new', did: 'watched' }, c);
    const is = b.folk.says.belong?.is;
    if (is === 'nobody' || (is === 'makes' && this.r() < 0.6) || (is === 'beats' && this.r() < 0.6) || (is === 'taken' && this.r() < 0.8)) {
      b.men = b.men.filter(o => o !== m);
      // and whoever is not wanted there either may stay out there all the same, by themselves
      const alone = this.r() < 0.3 && this.bands.alone(m, 'refused', e, day);
      if (!alone) this.bands.back(m);
      this.#note(alone ? 'not let in' : 'sent back', floor(day), b.x, b.z, { by: b.id, to: m.from, name: m.n, soul: m.i, w: 0, why: because(e?.id, b.folk.says.belong.why?.[0]) }); // prettier-ignore
    } else if (is === 'even' && b.men.length > 5) {
      const o = b.men.shift();
      if (this.r() > 0.4 || !this.bands.alone(o, 'refused', e, day)) this.bands.back(o);
      this.#note('had to go', floor(day), b.x, b.z, { by: b.id, to: o.from, name: o.n, soul: o.i, other: m.n, w: 1, why: because(e?.id, b.folk.says.belong.why?.[0]) }); // prettier-ignore
    }
    return e;
  } // prettier-ignore
  // What the neighbours call them, once there is something about them that nobody else does: after the thing it goes by, or what one sees. first: they have no name yet.
  // Whoever is alone, or with their own family, has names of another kind (hermits.js).
  name(b, first) {
    const F = b.folk,
      { says: S } = F,
      go = ['lead.thing', 'have.drowned', 'strangers.must', 'strangers.asks', 'dead.does', 'belong.trial', 'belong.name', 'lead.did', 'wrong.must'].map(k => k.split('.')).filter(([q, is]) => S[q]?.is === is && S[q].sure > 0.4).map(([q]) => S[q].of), // prettier-ignore
      seen = [F.kept.length > 1 && F.worn && F.worn !== 'nothing' && !/^a /.test(F.worn) && `the ${cap(F.worn)} Keepers`, F.wear === 'masked' && 'the Masks', F.wear === 'bloody' && 'the Red Sleeves', F.wear === 'alike' && 'the Same Ones', F.wear === 'bare' && 'the Bare Backs', S.dead?.is === 'carries' && 'the Bone Carriers', S.dead?.is === 'trees' && 'those with the dead in the trees', S.strangers?.is === 'silent' && 'the Stone Traders', S.strangers?.is === 'kills' && 'those nobody comes back from', S.strangers?.is === 'toll' && 'the Toll Takers', S.work?.is === 'night' && 'the Night Workers', S.lead?.is === 'dead' && 'the Dead King’s People', F.rose && ['the Broken Collars', 'the Unkept'][F.rose.day % 2], (F.known?.n ?? 0) > 3 && SERVES[F.known.as][1], S.table?.is === 'alone' && 'the Turned Backs', S.quarrel?.is === 'coals' && 'the Burnt Hands', S.quarrel?.is === 'fists' && F.admire.force > 0.3 && 'the Bare Knuckles', S.table?.is === 'dark' && 'the Dark Eaters'].filter(Boolean); // prettier-ignore
    if (F.forbids && F.forbids.sure > 0.4) go.push(F.forbids.of);
    if (b.ways.own) go.push(b.ways.own);
    const noun = go.length && go[floor(go.length * this.r())],
      l = [...seen];
    if (noun && noun.length < 26) {
      const w = cap(noun.replace(/^(a|an|the|one|their own|their) /, ''));
      l.push(
        `the ${w} People`,
        `the People of ${/^(a|an|the) /.test(noun) ? 'the ' + w : w}`,
        `the ${w} Folk`,
      );
    }
    if (b.first && b.men.length < 9) l.push(`${b.first.n}’s People`, `the Children of ${b.first.n}`);
    if (!l.length || (first && Object.keys(S).length < 3)) return null;
    F.name = l[floor(this.r() * l.length)];
    F.by = Object.values(S)
      .map(k => k.is)
      .concat(F.wear, F.rose ? ['rose', 'rose', 'rose'] : [])
      .join();
    return F.name;
  }
  // Is it still so? A name outlives most of what it was given for.
  suits(b) {
    const now = Object.values(b.folk.says).map(k => k.is).concat(b.folk.wear, b.folk.rose ? 'rose' : []), // prettier-ignore
      was = (b.folk.by ?? '').split(',');
    return was.filter(k => now.includes(k)).length > 0.4 * was.length;
  }
  // What weighs on them now, all of them together, or null. The subject has to be a word: a grudge against one person is no custom.
  #weighs(b, day) {
    const L = this.trade.lives,
      lives = b.men.slice(0, 9).map(m => {
        const l = L.life(m.i);
        return {
          ...l,
          moments: l.moments.filter(q => noun(q.thing)),
          spells: l.spells.filter(q => noun(q.thing)),
        };
      });
    return lives.length ? shared(lives, day) : null;
  }
  // A question comes up. If they have an answer it is given again; what they did may go well or not (b: the band, q: one of ASKS, e: the deed that raised it).
  asked(b, q, e, day, near = {}, c = this.#scene(b, day), whom = null) {
    const F = this.begins(b),
      // one alone settles only what one alone can
      may = c.b.men.length === 1 ? ALONE[q] : null;
    if (may === undefined) return F.says[q]?.is ?? null;
    let k = F.says[q];
    if (k) {
      k.n++;
      // they are not the people any more who said so, or it has let them down
      const now = this.#score(q, k.is, F.admire, c);
      k.sure = clamp(k.sure + 0.08 + 0.12 * now + 0.1 * (this.r() - 0.5), 0, 1);
    }
    if (!k || k.sure < 0.12) {
      const w = this.#weighs(b, day);
      if (q === 'forbid') return this.#forbids(b, w, e, day);
      const m = w?.first;
      if (m) F.mind = { first: plain(m), also: w.also.map(plain) };
      c.mark = m ? clamp(m.much, 0, 1) : 0;
      c.grief = m ? clamp((m.grief ?? 0) * m.much * 1.4, 0, 1) : 0;
      const l = Object.keys(ASKS[q]).filter(is => !may || may.includes(is)).map(is => [is, this.#score(q, is, F.admire, c) - 0.17 * log(-log(this.r() * 0.998 + 0.001))]), // each a little by chance
        is = l.reduce((a, x) => (x[1] > a[1] ? x : a))[0],
        was = k?.is,
        // it goes by what weighs on them most, or by what has just happened
        by = m && this.r() < 0.75 ? { of: named(m.about), did: m.did, when: m.when, from: m.from } : { of: noun(near.thing) ? near.thing : m ? named(m.about) : (F.finds[0] ?? 'the fire'), did: near.did, when: near.when }; // prettier-ignore
      if (is === was) return ((k.sure = 0.3), is);
      k = F.says[q] = { is, of: by.of ?? 'the wood', did: by.did ?? 'watched', ...(by.when && { when: by.when }), sure: 0.35, since: floor(day), n: 1 };
      const o = this.#note('made a custom', floor(day), b.x, b.z, { by: b.id, what: q, how: is, of: k.of, did: k.did, ...(was && { was }), w: 1, why: because(e?.id, ...(by.from ?? []).filter(id => typeof id === 'number').slice(0, 2)) }); // prettier-ignore
      k.why = [o?.id, e?.id].filter(i => i !== undefined);
      this.#guise(b, c);
      this.bands.onChange(b, 'ways');
    } // prettier-ignore
    // the one it does not hold for: now and then somebody is that one
    const but = k.but && this.r() < 0.2;
    this.#does(b, q, but ? { ...k, is: k.but.is } : k, e, day, c, whom);
    return but ? k.but.is : k.is;
  }
  // They hold to something, and now there is this: whoever has to do with it is let off, or gets worse. That is how a rule comes by its exceptions.
  #excepts(b, e, o, day) {
    const { says: S, admire } = b.folk,
      l = Object.keys(WHOM).filter(q => S[q]?.sure > 0.5 && !S[q].but && FITS[q].some(k => THINGS[k].includes(e.thing)));
    if (!l.length) return;
    const q = this.one(l),
      c = this.#scene(b, day),
      good = (e.ends ?? 0) > 0,
      a = { ...admire, mercy: clamp(admire.mercy + (good ? 0.9 : -0.9)), force: clamp(admire.force + (good ? -0.4 : 0.7)), wonder: clamp(admire.wonder + 0.3) },
      is = Object.keys(ASKS[q]).filter(is => is !== S[q].is).map(is => [is, this.#score(q, is, a, c) + 0.2 * this.r()]).reduce((x, y) => (y[1] > x[1] ? y : x))[0],
      n = this.#note('made an exception', floor(day), b.x, b.z, { by: b.id, what: q, how: is, of: named(e.thing), did: S[q].did, w: 1, why: because(o?.id, S[q].why?.[0]) });
    S[q].but = { of: named(e.thing), is, ...(n && { why: n.id }) };
  } // prettier-ignore
  #score(q, is, a, c) {
    return ASKS[q][is][0](a, c);
  }
  #forbids(b, w, e, day) {
    const F = b.folk,
      u = w && custom(w);
    if (!u || (F.forbids && F.forbids.sure > 0.15 && F.forbids.of === u.about)) return;
    if (F.forbids && (F.forbids.sure -= 0.3) > 0) return;
    const o = this.#note('forbade', floor(day), b.x, b.z, { by: b.id, what: named(u.about), how: u.rule.keep, did: u.act, w: 1, why: because(e?.id, ...u.from.filter(id => typeof id === 'number').slice(0, 2)) }); // prettier-ignore
    F.forbids = {
      of: named(u.about),
      keep: u.rule.keep,
      did: u.act,
      feel: u.feel,
      when: u.when,
      sure: 0.6,
      since: floor(day),
      why: [o?.id].filter(i => i !== undefined),
    };
  }
  // The answer is done, and changes something.
  #does(b, q, k, e, day, c, whom) {
    const F = b.folk,
      { trade } = this;
    if (q === 'wrong' && whom && b.men.includes(whom) && b.men.length > 3 && DONE[k.is])
      this.due(b, { act: k.is, whom: { i: whom.i, n: whom.n, from: whom.from }, own: true, why: because(e?.id, k.why?.[0]) }, day); // prettier-ignore
    if (q === 'have') {
      if (k.is === 'drowned') F.has = {};
      if (k.is === 'gives' && c.n) b.ways.guests = clamp(b.ways.guests + 0.05);
      if (k.is === 'drowned') F.finds = [];
    }
  }
  // What is to be done to somebody is not over in the moment it is settled: it is done that day, at an hour of its own, in front of all of them (b.due). Whoever happens to
  // be there sees it, may have a hand in it or stand in the way (hinterland/js/reckoning.js). If nobody was, it has been done by the next morning, just the same.
  due(b, o, day) {
    if (b.due) this.done(b);
    const t = 0.24 + 0.34 * this.r();
    b.due = { ...o, day: floor(day), at: round(t * 1000) / 1000 };
    if (this.early || b.x === undefined) this.done(b, {}, day); // long ago, when nobody could have been there
  }
  // how: { spared: they let it be, fled: whom it was meant for has got away, by: 'you' if it was whoever plays who did it or stopped it }
  done(b, { spared, fled, by } = {}, day = this.trade.day) {
    const D = b.due,
      { trade } = this;
    delete b.due;
    if (!D) return null;
    const { act, whom, own } = D,
      m = own ? b.men.find(m => m.i === whom.i) : { ...whom, ...trade.man(1, { n: whom.n }), i: whom.i };
    if (!m) return null;
    const note = (kind, w, x = {}) => this.#note(kind, floor(day), b.x, b.z, { by: b.id, to: own ? undefined : (whom.from ?? undefined), name: whom.n, soul: whom.was ?? whom.i, w, ...x }); // prettier-ignore
    if (spared || fled) {
      if (fled) {
        if (own) b.men = b.men.filter(o => o !== m);
        this.bands.back(m);
      } else if (!own) this.bands.back(m);
      const o = note(fled ? 'got away' : 'let live', 1, {
        ...(by && { by, to: b.id }),
        what: act,
        why: D.why,
      });
      this.#moves(b, spared ? { mercy: 0.12, force: -0.05 } : { force: 0.03 });
      if (spared && b.folk.says[own ? 'wrong' : 'strangers'])
        b.folk.says[own ? 'wrong' : 'strangers'].sure *= 0.5; // they are not so sure any more
      return o;
    }
    const gone = act === 'away' || act === 'kills' || act === 'kept';
    if (own && gone) b.men = b.men.filter(o => o !== m);
    if (act === 'maims') trade.lives.maimed(whom.i, { what: 'scar', how: 'the punishment', place: 'the camp', day }); // prettier-ignore
    if (act === 'all') m.hp = min(m.hp ?? 0.9, 0.4);
    if (act === 'kept') this.#keep(b, whom, day);
    // sent off: home, if there is one, or it is the wood, and nobody
    if (act === 'away' && (this.early || this.r() > 0.5 || !this.bands.alone(m, 'refused', { id: D.why?.[0] }, day))) this.bands.back(m); // prettier-ignore
    const o = note(own ? DONE[act] : D.beaten ? 'killed the beaten' : 'killed a stranger', own ? 1 : 2, {
      ...(by && { hand: by }),
      why: D.why,
    });
    if (act === 'kills') trade.lives.forget(whom.i);
    trade.lives.happened(own ? { day, id: o?.id, who: b.men.map(m => m.i), thing: 'the punishment', did: 'watched', danger: act === 'kills' ? 0.5 : 0.25, loss: 0.3, place: 'the camp', common: 0.4 } // prettier-ignore
      : { day, id: o?.id, who: b.men.slice(0, 5).map(m => m.i), thing: 'a stranger', did: 'struck', wrong: 0.6, danger: 0.3, relief: 0.5, place: 'the wood' }); // prettier-ignore
    const v = { maims: { force: 0.04, mercy: -0.06 }, kills: { force: 0.05, mercy: -0.1 }, kept: { mercy: -0.06, order: 0.03 }, all: { force: 0.03, order: 0.03 } }[act]; // prettier-ignore
    if (v) this.#moves(b, v);
    return o;
  }
  #keep(b, m, day) {
    b.folk.kept.push({
      i: m.i,
      n: m.n,
      from: m.from ?? null,
      since: floor(day),
      bond: 0,
      does: this.#task(b),
    });
    // whoever knows something is not the one they let go
    if (b.folk.kept.length > min(FEW, 2 * b.men.length))
      this.bands.back(
        b.folk.kept.splice(
          max(
            0,
            b.folk.kept.findIndex(m => !m.knows),
          ),
          1,
        )[0],
      );
  }
  // What they are kept for: what this band cannot, or will not, do for itself.
  #task(b) {
    const { admire: a, has, live } = b.folk,
      l = [
        ['dig', 0.3 + 0.5 * +(Object.keys(has).length > 0) + 0.2 * a.show],
        ['fetch wood and water', 0.45 - 0.2 * a.endure],
        ['work the ground', 0.8 * live.till],
        ['cook, and eat first', 0.4 * a.cunning],
        ['make things for them', 0.5 * a.craft],
        ['carry the one who decides', 0.6 * a.show - 0.2],
        ['tell them stories', 0.5 * a.wonder + 0.1 * a.mercy],
        ['sit at the high end and be served', 0.7 * a.wonder + 0.3 * a.show - 0.5 * a.force - 0.2],
      ].map(([k, v]) => [k, v + 0.4 * this.r()]); // prettier-ignore
    return l.reduce((x, y) => (y[1] > x[1] ? y : x))[0];
  }
  // How they go about, and what whoever they keep has to wear. What is admired is worn; what is looked down on is put on those who have no say.
  #guise(b, c) {
    const F = b.folk,
      a = F.admire,
      rich = RICHES.find(k => F.has[k]) ?? null,
      killed = F.says.strangers?.is === 'kills' || F.says.beaten?.is === 'kills' || F.says.wrong?.is === 'kills' || (b.ways.ate ?? 0) > 0; // prettier-ignore
    const top = l => l.reduce((x, y) => (y[1] > x[1] ? y : x))[0];
    F.wear = top([
      ['plain', 0.12],
      ['bloody', 0.5 * a.force - 0.4 * a.show + 0.3 * +killed - 0.1],
      ['fine', 0.7 * a.show + 0.2 * +!!rich - (F.says.have?.is === 'lowest' ? 0.8 : 0)],
      ['patched', 0.4 * a.craft + 0.2 * a.mercy],
      ['alike', 0.6 * a.order],
      ['bare', 0.5 * a.endure - 0.3 * a.show],
      ['masked', 0.5 * a.cunning + 0.3 * a.wonder - 0.1],
    ]);
    if (F.kept.length)
      F.worn = top([
        ['a rope', 0.15],
        ['iron', 0.4 * a.force + 0.2 * a.craft],
        ['a shaved head', 0.4 * a.order],
        ['paint', 0.4 * a.wonder],
        ['nothing', 0.6 * a.mercy],
        // whoever has a great deal of it and thinks little of finery, or who shows what they own on those they own
        [rich ?? 'a rope', rich ? 0.35 + 0.4 * abs(a.show) + (F.says.have?.is === 'lowest' ? 0.6 : 0) - (F.says.have?.is === 'all' ? 0.4 : 0) : -1],
      ]); // prettier-ignore
  }
  // Those who are there against their will, day after day.
  #kept(b, c, day) {
    const F = b.folk;
    if (!F.kept.length) return;
    const { trade } = this,
      a = F.admire,
      note = (kind, m, o = {}) => this.#note(kind, floor(day), b.x, b.z, { by: b.id, to: m.from, name: m.n, soul: m.i, w: 1, why: because(m.why, F.says.strangers?.why?.[0]), ...o }); // prettier-ignore
    b.food += F.kept.length * (0.25 - 0.05 * (c.season === 3)) - 0.02;
    if (c.vein)
      for (const m of F.kept) if (m.does === 'dig') F.has[c.vein] = min(99, (F.has[c.vein] ?? 0) + 0.2);
    for (const m of [...F.kept]) {
      m.bond = clamp(m.bond + 0.004 * (0.6 + a.mercy), 0, 1);
      const v = this.r();
      if (v < 0.006 * (1 - m.bond) * (1.3 - 0.6 * a.cunning)) {
        F.kept = F.kept.filter(o => o !== m);
        this.bands.back(m);
        note('ran from them', m);
      } else if (m.bond > 0.45 && v > 0.99 && b.men.length < 14) {
        // it has been so long that nobody could say any more who holds whom
        F.kept = F.kept.filter(o => o !== m);
        b.men.push({
          ...trade.man(1, { n: m.n }),
          i: m.i,
          from: m.from ?? b.from,
          why: 'taken',
          since: floor(day),
          ...(m.knows && { knows: m.knows, half: true }), // learning.js
        });
        note('one of them now', m, m.knows && { what: m.knows, w: 2 });
      }
    }
    // as many of them as of the others, and badly used: one night it is the other way round
    if (
      F.kept.length >= 3 &&
      F.kept.length > 0.4 * b.men.length &&
      a.mercy < 0.1 &&
      !b.men.some(m => m.out) &&
      this.r() < 0.004 + 0.012 * max(0, -a.mercy) + 0.004 * (F.kept.length - 3)
    ) {
      const wore = F.worn;
      const had = b.men.length,
        were = b.men.splice(0, max(1, had - 2)),
        rose = F.kept;
      for (const m of were) trade.lives.forget(m.i);
      F.kept = b.men.map(m => ({
        i: m.i,
        n: m.n,
        from: m.from,
        since: floor(day),
        bond: 0,
        does: 'fetch wood and water',
      }));
      b.men = rose.map(m => ({
        ...trade.man(1, { n: m.n }),
        i: m.i,
        from: m.from ?? b.from,
        why: 'taken',
        since: floor(day),
      }));
      const o = note('rose against them', rose[0], { n: rose.length, w: 2 });
      this.#moves(b, { force: 0.3, order: -0.2, mercy: this.r() < 0.5 ? 0.3 : -0.2 }, 2);
      trade.lives.happened({ day, id: o?.id, who: b.men.map(m => m.i), thing: 'the collar', did: 'struck', danger: 0.8, relief: 0.9, wrong: 0.4, place: 'the camp', when: 'dark' }); // prettier-ignore
      // what was settled was settled by others
      for (const q in F.says) F.says[q].sure *= 0.3;
      F.rose = { day: floor(day), worn: wore ?? 'a rope', n: rose.length, why: o?.id };
      F.badge = { what: 'collar', of: F.rose.worn, why: o?.id }; // they have cut it open, and never take it off
      delete F.prophet;
      this.#guise(b, c);
    }
  }
  // Somebody comes past: one of a party on the road near by, who has gone into the trees, or somebody of the nearest place after wood.
  #passes(b, c, day) {
    const { trade } = this,
      p = !this.bands.held(b) && trade.s.parties.find(p => p.men.length > 2 && D(p, b) < 800 && !p.fight && !trade.near(p.x, p.z)),
      n = p ? null : trade.set.nodes.filter(n => n.kind !== 'city' && D(n, b) < 1500 && trade.s.nodes[n.id].folk > 5).sort((x, y) => D(x, b) - D(y, b))[0]; // prettier-ignore
    if (!p && !n) return;
    const was = p ? p.men.at(-1) : null,
      // whoever it is, it is the same one all the way through: who is met, who is written down, and who does not come home
      real = was ? undefined : this.bands.passer(n.id);
    if (real === null) return;
    const name = was?.n ?? real?.name ?? trade.name('bands'),
      from = p?.from ?? n?.id ?? null,
      soul = was ? (was.mind ?? was.i) : real?.id,
      e = this.#note('came past', floor(day), b.x, b.z, {
        by: from,
        to: b.id,
        name,
        ...(soul !== undefined && { soul }),
        w: 0,
      });
    const is = this.asked(b, 'strangers', e, day, { thing: 'a stranger', did: 'watched' }, c),
      lost = is === 'kills' || is === 'keeps',
      did = { feeds: 'fed a stranger', toll: 'took a toll', robs: 'stripped a stranger', kills: 'killed a stranger', keeps: 'took somebody', honours: 'honoured a stranger', silent: 'left things out' }[is]; // prettier-ignore
    let m = null;
    if (lost) {
      if (p) m = p.men.pop();
      else m = this.bands.taken(n.id, 'taken', day, real);
      if (!m) return;
      // brought to the fire, and it is not done until all of them are there
      if (is === 'kills') return this.due(b, { act: 'kills', whom: { i: m.i, n: name, from, ...(soul !== undefined && soul !== m.i && { was: soul }) }, why: because(e?.id, b.folk.says.strangers.why?.[0]) }, day); // prettier-ignore
    }
    if (is === 'feeds') b.food = max(0, b.food - 1);
    if (is === 'toll' || is === 'robs') {
      const k = p ? min(p.load.food ?? 0, 2) : 0;
      if (p && k) p.load.food -= k;
      b.food += 0.5 + k;
    }
    if (is === 'silent') b.food += 1;
    if (!did) return;
    const o = this.#note(did, floor(day), b.x, b.z, { by: b.id, to: from, name, ...((soul ?? m?.i) !== undefined && { soul: soul ?? m.i, ...(m && m.i !== soul && { now: m.i }) }), w: lost ? 2 : 1, why: because(e?.id, b.folk.says.strangers.why?.[0]) }); // prettier-ignore
    if (is === 'keeps') {
      this.#keep(b, { ...m, from }, day);
      b.folk.kept.at(-1).why = o?.id;
      this.#guise(b, c);
    }
    // how it went tells on the next one
    const v = this.r(),
      good = { feeds: 0.6, honours: 0.6, toll: 0.6, silent: 0.6, robs: 0.55, keeps: 0.5, kills: 0.4 }[is];
    this.#moves(b, { feeds: { mercy: 0.08 }, honours: { mercy: 0.05, wonder: 0.05 }, robs: { force: 0.05, mercy: -0.04 }, kills: { force: 0.08, mercy: -0.1 }, keeps: { force: 0.05, mercy: -0.06 }, toll: { order: 0.05 }, silent: { craft: 0.05, cunning: 0.03 } }[is], v < good ? 1 : -1); // prettier-ignore
    b.folk.says.strangers.sure = clamp(b.folk.says.strangers.sure + (v < good ? 0.06 : -0.12), 0, 1);
  }
  // What they live on besides the wood. Whatever fed them last time is what they try first the next.
  #lives(b, c, day) {
    const { trade } = this,
      F = b.folk,
      a = F.admire,
      lean = { road: 0.5 * a.force + 0.2 * a.cunning - 0.4 * a.mercy, beg: 0.3 * a.mercy - 0.4 * a.force - 0.2 * a.show, barter: 0.6 * a.craft, till: 0.4 * a.endure + 0.3 * a.order, ruins: 0.3 * a.cunning + 0.3 * a.wonder }, // prettier-ignore
      l = Object.keys(F.live).map(k => [k, F.live[k] + 0.6 * (lean[k] ?? 0) + 0.35 * this.r()]),
      way = l.reduce((x, y) => (y[1] > x[1] ? y : x))[0],
      n = trade.set.nodes.filter(n => n.kind !== 'city' && D(n, b) < 2300 && !(b.shuns[n.id] > day)).sort((x, y) => D(x, b) - D(y, b))[0], // prettier-ignore
      N = n && trade.s.nodes[n.id],
      note = (kind, to, o) => this.#note(kind, floor(day), b.x, b.z, { by: b.id, to, w: 1, ...o });
    let got = 0;
    if (way === 'road') {
      const p = trade.s.parties.find(p => p.kind === 'cart' && D(p, b) < 1500 && p.men.length < b.men.length + 2 && !p.fight && !trade.near(p.x, p.z)); // prettier-ignore
      if (p) {
        const k = min(p.load.food ?? 0, 2 * b.men.length),
          w = min(p.load.wares ?? 0, 2);
        if (k + w > 0.5) {
          if (k) p.load.food -= k;
          if (w) p.load.wares -= w;
          got = k + 2 * w;
          const e = note('held up', p.from, {
            n: round(k + w),
            name: p.men[0].n,
            soul: p.men[0].mind ?? p.men[0].i,
          });
          // some of the men on the cart fight for it
          if (this.r() < 0.35 && p.men.length > 1) {
            const m = p.men.at(-1);
            this.asked(b, 'beaten', e, day, { thing: 'the road', did: 'struck' }, c);
            const is = F.says.beaten?.is;
            if (is === 'kills' || is === 'keeps' || is === 'joins' || is === 'guards') p.men.pop();
            if (is === 'kills') this.due(b, { act: 'kills', whom: { i: m.i, n: m.n, from: p.from }, beaten: true, why: because(e?.id, F.says.beaten.why?.[0]) }, day);
            if (is === 'keeps' || is === 'guards') (this.#keep(b, { ...m, from: p.from }, day), (F.kept.at(-1).why = note('kept the beaten', p.from, { name: m.n, soul: m.i, w: 2, why: because(e?.id, F.says.beaten.why?.[0]) })?.id), is === 'guards' && (F.kept.at(-1).does = 'stand guard over them'));
            if (is === 'joins' && b.men.length < 15) b.men.push({ ...m, from: p.from, why: 'taken', since: floor(day) });
            if (is === 'ransom') got += 4;
            this.#guise(b, c);
          } // prettier-ignore
          this.#moves(b, { force: 0.05 });
        }
      }
    } else if (way === 'beg' && N && N.stock.food > 25 + 30 * this.r() && b.ways.guests > -0.4) {
      got = min(6, b.men.length);
      N.stock.food -= got;
      note('went begging', n.id, { n: got, w: 0 });
      this.#moves(b, { mercy: 0.03 });
    } else if (way === 'barter' && N && N.stock.food > 25 && a.craft > -0.2) {
      got = min(8, 0.8 * b.men.length);
      N.stock.food -= got;
      note('bartered', n.id, { n: round(got), what: RICHES.find(k => F.has[k] > 1) ?? this.one(['baskets', 'carved spoons', 'rope', 'skins', 'charcoal']), w: 0 }); // prettier-ignore
      this.#moves(b, { craft: 0.04 });
    } else if (way === 'till' && c.season < 3 && day - b.moved > 12) {
      got = [2, 4, 8][c.season];
      this.#moves(b, { endure: 0.02, order: 0.02 });
    } else if (way === 'ruins' && this.r() < 0.35) {
      this.befell(b, 'found', HAPS.found.does(c), day, c);
      got = 2;
    }
    b.food += got;
    F.live[way] = round(clamp(F.live[way] + (got > 2 ? 0.07 : -0.05), 0.05, 1) * 100) / 100;
  }
  // ---------------------------------------------------------------- somebody else's war
  // b.away: { party, side, men: [numbers], since }: who is with an army, for as long as it is out. They go as part of it: whoever does not come back is dead.
  // For trade.js: an army turns for home, and those who only came along are no longer of it. They do not go on the city's list, and they do not wait for the morning.
  freed(p) {
    for (const b of this.bands.list) {
      if (b.away?.party !== p.id || b.away.home) continue;
      b.away.men = p.men.filter(m => m.of === b.id && m.hp > 0.05).map(m => m.i);
      b.away.home = 1;
    }
    p.men = p.men.filter(m => !m.of);
  }
  #wars(b, c, day) {
    const { trade } = this,
      { war } = trade.s,
      F = b.folk,
      note = (kind, o) => this.#note(kind, floor(day), b.x, b.z, { by: b.id, w: 1, ...o });
    if (b.away) {
      const p = trade.s.parties.find(p => p.id === b.away.party),
        mine = (p?.men ?? []).filter(m => m.of === b.id),
        alive = mine.filter(m => m.hp > 0.05).map(m => m.i);
      // an army that is nowhere any more was cut down, and only a few of it got away
      if (b.away.home) {
        // they have left it already (freed)
      } else if (p) b.away.men = b.away.men.filter(i => alive.includes(i));
      else b.away.men = b.away.men.filter(i => hash(i, floor(day), 2107) < 0.3);
      if (p?.homeward) b.away.home = 1;
      if (p && !p.homeward && !p.turned && mine.length) return void (b.away.men = mine.filter(m => m.hp > 0.05).map(m => m.i));
      // it is over, or it is going home. They go their own way, those who still can
      if (p) p.men = p.men.filter(m => m.of !== b.id);
      const { men, side, asked, e } = b.away,
        dead = b.men.filter(m => m.out === 'war' && !men.includes(m.i));
      b.men = b.men.filter(m => !dead.includes(m));
      for (const m of dead) trade.lives.forget(m.i);
      for (const m of b.men) if (m.out === 'war') delete m.out;
      F.lost = (F.lost ?? 0) + dead.length;
      delete b.away;
      const o = note('came back from the war', { to: side, n: men.length, dead: dead.length, w: 2, why: because(e) });
      if (b.men.length) trade.lives.happened({ day, id: o?.id, who: b.men.map(m => m.i), thing: 'the battle', did: i => ['stood', 'struck', 'held'][floor(3 * hash(i, 7, 2106))], danger: 0.85, relief: 0.6, loss: clamp(0.2 + dead.length / (b.men.length + 1), 0, 1), place: 'the field' });
      // what they get for it: thanks and bread, or a face that says who are you
      const r = trade.courts[side]?.will?.(),
        just = r?.just ?? 0.5;
      if (asked || this.r() < 0.25 + 0.6 * just) {
        b.food += 14;
        F.has.silver = (F.has.silver ?? 0) + 3;
        note('thanked', { to: side, n: men.length, w: 2, why: because(o?.id) });
        this.#moves(b, { force: 0.12, show: 0.1, order: 0.05 });
        // whoever has once been paid for it knows that there are others who pay
        if (b.loyal && this.r() < 0.45 && F.says.war) (F.says.war = { ...F.says.war, is: 'pays', since: floor(day), sure: 0.4 }), note('made a custom', { what: 'war', how: 'pays', of: F.says.war.of, did: F.says.war.did, was: 'serves', why: because(o?.id) });
      } else {
        note('sent away', { to: side, n: men.length, w: 2, why: because(o?.id) });
        this.#moves(b, { force: 0.05, mercy: -0.1, order: -0.1 });
        if (b.loyal && this.r() < 0.5) (delete b.loyal), note('no longer swore', { to: side, w: 2, why: because(o?.id) });
        if (F.says.war) F.says.war.sure *= 0.4;
      }
      if (!b.men.length) this.bands.ends(b, side, o);
      return;
    }
    if (!war || b.holds || b.horde || b.seeks || b.men.length < 4 || this.bands.held(b)) return;
    // word of it reaches them after some days; and they ask themselves once, not every morning
    if (b.war !== war.since && day - war.since > 3 && this.r() < 0.2) {
      b.war = war.since;
      this.asked(b, 'war', trade.ledger?.get(war.e), day, { thing: 'the battle', did: 'watched' }, c);
    }
    const is = b.war === war.since ? F.says.war?.is : null;
    if (is === 'serves' || is === 'pays' || is === 'weaker') {
      if (this.r() > 0.35) return;
      const S = trade.s.sides,
        [x, y] = war.of,
        side = is === 'serves' ? (war.of.includes(b.loyal) ? b.loyal : null) : (is === 'pays') === S[x].men > S[y].men ? x : y,
        p = side && trade.s.parties.find(p => p.kind === 'host' && p.side === side && !p.homeward && !p.fight && !trade.near(p.x, p.z));
      if (!p) return;
      const go = b.men.filter(m => !m.out).slice(1),
        tier = b.old && F.admire.order + F.admire.force > 0.2 ? 3 : 2; // a hundred years of practice, or a few brawls
      for (const m of go) {
        m.out = 'war';
        p.men.push({ ...trade.man(tier, { n: m.n }), i: m.i, of: b.id });
      }
      const e = this.#note(b.old && !b.old.seen && b.loyal === side ? 'turned up' : 'joined the war', floor(day), p.x, p.z, { by: b.id, to: side, n: go.length, ...(b.old && { years: round((day - b.since) / 96) }), w: b.old && !b.old.seen ? 3 : 2, why: because(p.why, F.says.war.why?.[0]) });
      b.away = { party: p.id, side, men: go.map(m => m.i), since: floor(day), asked: is === 'pays', e: e?.id };
      if (b.old) b.old.seen = true;
      this.bands.onChange(b, 'war');
    } else if ((is === 'loots' || is === 'wounded') && this.r() < 0.3) {
      const f = trade.ledger?.deeds({ kind: ['broken', 'fight', 'taken', 'sacked', 'fell in battle'], since: day - 2 }, 1)[0];
      if (!f) return;
      if (is === 'loots') {
        note('took from the dead', { w: 1, why: because(f.id) });
        F.finds = [this.one(['an iron helmet', 'a horn', 'a sword too heavy to lift', 'a saddle']), ...F.finds].slice(0, 4);
        this.#moves(b, { cunning: 0.05 });
      } else {
        const m = trade.man(1, { n: trade.name('bands') });
        note('carried in the wounded', { name: m.n, soul: m.mind ?? m.i, w: 2, why: because(f.id) });
        this.#moves(b, { mercy: 0.08 });
        b.food = max(0, b.food - 2);
        if (this.r() < 0.35 && b.men.length < 14) b.men.push({ ...m, from: b.from, why: 'deserted', since: floor(day) });
      }
    }
  } // prettier-ignore
  // ---------------------------------------------------------------- those who have been out there for longer than anybody remembers
  // They left over something, as others do now, but so long ago that nobody in the towns knows of them. Their years are lived through one by one, with the same
  // happenings and the same questions; only the last of them is anybody's own memory. What was settled in the first years is done still, and hardly anybody could say why.
  // l: one of LEAVES, years: how many.
  years(b, l, years) {
    const from = b.since,
      { lives } = this.trade,
      F = this.begins(b);
    b.old = { years, quiet: true };
    F.told = 0;
    this.#moves(b, l.admire, 2);
    const e = { ...l, ends: 0.5, asks: b.men.length > 1 ? ['lead', 'belong'] : ['days'], w: 0 };
    this.bands.silent = true; // nothing of it is in the book: whoever wrote it down is dead
    this.befell(b, 'left', e, from);
    for (let y = 0; y < years; y++) {
      const day = from + y * 96 + 40;
      for (let k = this.r() < 0.4 ? 2 : 1; k--; ) this.#befalls(b, this.#scene(b, day + 20 * k), day + 20 * k);
      // the old ones die, and those who were born there never saw what it was about
      if (y % 22 === 21 || (!b.first && b.men.length < 6)) {
        for (const m of b.men) lives.forget(m.i);
        // of one person there may be nobody left, or three, or a people
        const n = b.first && b.men.length < 8 ? this.bands.hermits.generation(b.men.length) : 9 + floor(5 * this.r());
        if (!n) {
          b.men = [];
          break;
        }
        b.men = Array.from({ length: n }, () => ({ ...this.trade.man(1, { n: this.trade.name('bands') }), from: b.from, why: 'born', since: floor(day) }));
      }
      for (const q in F.says) if (day - F.says[q].since > 96 * 30) F.says[q].sure = max(0.6, F.says[q].sure);
    }
    this.bands.silent = false;
    if (!b.men.length) return;
    delete b.old.quiet;
    delete b.seeks;
    F.lost = 5;
    for (const q in F.says) if (this.trade.day - F.says[q].since > 96 * 25) F.says[q].long = true;
    b.food = 4 * b.men.length;
    this.#guise(b, this.#scene(b, this.trade.day));
    b.name = this.trade.s.names[b.id] = (b.first && (b.men.length < 4 || this.r() < 0.35) && this.bands.hermits.called(b, () => this.r())) || this.name(b, true) || `those who left ${this.trade.node[b.from].name}`;
  } // prettier-ignore
  // Two such groups, near each other. One may take something over from the other, or they fall out, or two small ones become one.
  #meets(b, c, day) {
    const o = this.bands.list
      .filter(o => o !== b && D(o, b) < 1700 && !o.holds)
      .sort((x, y) => D(x, b) - D(y, b))[0];
    if (!o || this.bands.held(o)) return;
    const { trade } = this,
      F = b.folk,
      G = this.begins(o),
      like = ADMIRE.reduce((s, k) => s + F.admire[k] * G.admire[k], 0) / 2,
      note = (kind, w, x = {}) => this.#note(kind, floor(day), b.x, b.z, { by: b.id, to: o.id, w, ...x }),
      v = this.r();
    if (v < 0.35 + 0.4 * like) {
      // whatever the others are surest of
      const q = QUESTIONS.filter(q => G.says[q] && G.says[q].is !== F.says[q]?.is && G.says[q].sure > (F.says[q]?.sure ?? 0)).sort((x, y) => G.says[y].sure - G.says[x].sure)[0]; // prettier-ignore
      if (!q) return;
      const e = note('learned from them', 1, { what: q, how: G.says[q].is, of: G.says[q].of, did: G.says[q].did, why: because(G.says[q].why?.[0]) }); // prettier-ignore
      // and now and then how they look, for whoever has nothing of the kind
      if (G.badge && !F.badge && this.r() < 0.5) {
        F.badge = { ...G.badge, ...(e && { why: e.id }) };
        note('took to wearing', 1, { what: G.badge.what, of: G.badge.of, why: because(e?.id) });
      }
      F.says[q] = { ...G.says[q], sure: 0.3, since: floor(day), n: 1, why: [e?.id, ...(G.says[q].why ?? [])].filter(i => i !== undefined).slice(0, 2) }; // prettier-ignore
    } else if (
      like < -0.05 &&
      v > 0.6 &&
      F.admire.force > 0 &&
      b.men.length > o.men.length + 1 &&
      o.men.length > 2 &&
      !o.men.at(-1).out // whoever is away was not there to be caught
    ) {
      const m = o.men.pop(),
        e = note('fell on them', 2, { name: m.n, soul: m.i });
      this.asked(b, 'beaten', e, day, { thing: 'the others in the wood', did: 'struck' }, c);
      const is = F.says.beaten?.is;
      if (is === 'keeps' || is === 'guards') (this.#keep(b, m, day), (F.kept.at(-1).why = e?.id));
      else if (is === 'joins' && b.men.length < 15) b.men.push(m);
      else if (is === 'kills') trade.lives.forget(m.i);
      else o.men.push(m);
      this.#guise(b, c);
      trade.lives.happened({ day, id: e?.id, who: o.men.map(m => m.i), thing: 'the others in the wood', did: ['ran', 'hid', 'stood'][floor(3 * this.r())], danger: 0.8, loss: 0.6, place: 'the camp', came: 1, common: 0.3 }); // prettier-ignore
      this.#moves(o, { force: this.r() < 0.5 ? 0.12 : -0.08, mercy: -0.06, cunning: 0.08 });
    }
  }
  // What can be seen of it from outside, for camps.js.
  seen(b) {
    const { says: S, kept, finds, lost = 0, wear, worn, badge, rose, admire } = b.folk,
      fights = b.ways.rite === 'spar' || ['fists'].includes(S.quarrel?.is) || (['pays', 'weaker', 'serves'].includes(S.war?.is) && admire.force > 0.2), // prettier-ignore
      is = q => (S[q]?.sure > 0.3 ? S[q].is : null);
    return { dead: lost ? is('dead') : null, strangers: is('strangers'), lead: is('lead'), have: is('have'), of: S.lead?.of ?? S.dead?.of ?? null, kept: kept.length, finds, gone: lost, wear, worn, ...(badge && { badge: badge.what }), ...(rose && { rose: rose.worn }), ...(fights && { fights }), ...(b.ways.own && { rite: b.ways.rite }), ...((b.folk.known?.n ?? 0) > 3 && { known: b.folk.known.as }), ...(is('days') && { days: is('days'), daysOf: S.days.of }) }; // prettier-ignore
  }
  // One of those who are kept is let go, or taken away. by: who did it.
  frees(b, m, by, why) {
    const F = b.folk;
    if (!F.kept.includes(m)) return null;
    F.kept = F.kept.filter(o => o !== m);
    this.bands.back(m);
    return this.#note('set free', floor(this.trade.day), b.x, b.z, { by, to: b.id, node: m.from ?? undefined, name: m.n, soul: m.i, w: 2, why: because(m.why, why) }); // prettier-ignore
  }
  // In words, the plainest of what is done there, for whoever tells of them or lives there: [[question, sentence]].
  tells(b) {
    const F = b.folk;
    if (!F) return [];
    const l = QUESTIONS.filter(q => F.says[q]).sort((x, y) => F.says[y].sure - F.says[x].sure).map(q => [q, says(q, F.says[q], b)]); // prettier-ignore
    for (const q of QUESTIONS) if (F.says[q]?.but) l.push(['but', except(q, F.says[q], b)]);
    if (F.forbids) l.push(['forbid', rule(F.forbids)]);
    return l;
  }
}
// What they will not have done, in words.
export const rule = f =>
  ({
    none: `nobody there says a word about ${f.of}`,
    last: `${f.of}: whatever they have of it, some is always left`,
    equal: `when it is about ${f.of}, everybody gets the same`,
    only: `they live by ${f.of}, and take nothing else if they can help it`,
    names: `whenever there is ${f.of}, the names of those it took are said`,
    safe: `nobody may harm ${f.of}`,
  })[f.keep] ?? '';
