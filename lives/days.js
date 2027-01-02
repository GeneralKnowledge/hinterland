// The sixty, day by day. Nothing here is a story: people have needs, know some things and not others, are fond of some and not of others, and each
// day does what matters most to them. How the parts hang together is in README.md. Uses nothing that differs between browsers: + - * / and square roots.
import { now } from '../record/form.js';
import { Book } from '../record/book.js';
import { Kin } from './kin.js';
import { choose } from './choose.js';
import { before } from './before.js';
import { Sway } from './sway.js';
import { Tempt } from './tempt.js';
import { Law } from './law.js';
import { Healer } from './healer.js';
import { Learning } from './learning.js';
import { Graves } from './graves.js';
import { Animals, PRICE } from './animals.js';
import { Faith } from './faith.js';
import { Poor } from './poor.js';
import { Larder } from './larder.js';
import { blood, hungry } from '../base/stature.js';
import { hues } from '../base/hues.js';
import { Company } from './company.js';
import { Feasts } from './feasts.js';
import { Signs } from './signs.js';
import { Omens } from './omens.js';
import { Ordinary } from './ordinary.js';
import { Marked } from './marked.js';
import { Dealings } from './dealings.js';

export const YEAR = 96;
export const SEASONS = ['autumn', 'winter', 'spring', 'summer']; // the year begins with the harvest
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1);
// What a pair of working hands brings home in a day, paid by the rest of the town.
const WAGE = {
  smith: 5,
  merchant: 5,
  innkeeper: 5,
  healer: 5,
  builder: 4,
  weaver: 4,
  woodcutter: 4,
  quarrier: 4,
  salter: 4,
  miner: 4,
  miller: 2,
  baker: 0,
  farmer: 0,
  beggar: 0, // poor.js
};
const PAY = { 'guard of the gate': 5, 'captain of the gate': 7, leader: 6 };
const FOOD = ['milk', 'eggs', 'bread', 'meat', 'cheese', 'flour', 'grain']; // what does not keep is eaten first
const TOLL = 0.12;
// How people take it when they hear of somebody doing this to somebody. Below 0 is wrong.
export const DEEDS = {
  waived: -0.15, squeezed: -0.55, theft: -0.6, refused: -0.12, defaulted: -0.35, spared: -0.4, slighted: -0.3, hushed: -0.3, tookback: -0.35,
  helped: 0.3, lentcow: 0.25, tookcow: -0.4, foundkey: 0.25, keptkey: -0.3, lent: 0.15, returned: 0.15, repaid: 0.08, forgave: 0.2, punished: 0, appointed: 0,
  healed: 0.4, lostone: -0.35, // healer.js
  beat: -0.35, shown: 0.15, ranhome: 0.3, sentback: -0.4, // learning.js
  // dealings.js
  did: 0.25, dealt: 0.12, kept: 0.15, keptlate: 0.05, forgot: -0.3, broke: -0.25, spoiled: -0.2, left: 0.35, owned: 0.1, pretended: -0.35, found: 0.2, sat: 0.3, together: 0.12, declined: -0.05,
  fed: 0.3, tookon: 0.3, bribed: -0.35, ousted: 0, // poor.js, company.js
  present: 0.1, stinted: -0.05, // feasts.js
  gavehands: -0.35, letoffdues: 0.3, boughtfree: 0.5, // lords.js
  broughtout: 0.2, pardoned: 0.1, refusedhome: -0.1, // law.js
  struck: -0.6, killed: -1, gave: 0.35, brought: 0.4, // what only the stranger does
}; // prettier-ignore
const SETTLED = ['punished', 'dismissed', 'cleared', 'wed', 'appointed', 'waived', 'accused', 'healed'];
const FEASTED = [
  'feast',
  'hunted',
  'emptyhanded',
  'offered',
  'present',
  'newway',
  'swore',
  'keptword',
  'stinted',
  'provided',
];
export const DAILY = ['dealt', 'round', 'cameby', 'did', 'together', 'kept', 'keptlate', 'declined', 'managed', 'sentword', 'sat', 'spoiled', 'letstand', 'found', 'dropped', 'taught', 'notme', 'shown']; // prettier-ignore
// What somebody holds against somebody, and what of it goes before whoever judges.
export const REPORT = ['theft', 'squeezed', 'waived', 'hushed'];
export const PETTY = ['slighted']; // nobody would pay to have it kept quiet
export const WRONG = ['waived', 'squeezed', 'theft', 'spared', 'slighted', 'hushed', 'tookback'];

// What goes on from all of it, in files that need this one first (lives/more.js): each is given every new Lives, and hangs what it brings on it.
export const MORE = [];
export class Lives {
  // book: a world that is open. Without `rest.lives` in it, sixty are chosen and given what they need to begin.
  // at: which ones, where somebody knows already: { town, village, homes, street, mill, seat }, as choose() would say it.
  constructor(book, at = null) {
    this.b = book;
    this.kin = new Kin(book);
    this.#ties = new Map(book.w.ties.map(r => [r.a + ' ' + r.b, r]));
    this.#mind = new Map();
    this.animals = new Animals(this);
    this.trips = []; // who went where today, for the picture
    this.sway = new Sway(this);
    this.tempt = new Tempt(this);
    this.faith = new Faith(this);
    this.healer = new Healer(this);
    this.learning = new Learning(this);
    this.poor = new Poor(this);
    this.larder = new Larder(this);
    this.company = new Company(this);
    this.feasts = new Feasts(this);
    this.signs = new Signs(this);
    this.omens = new Omens(this);
    this.marked = new Marked(this);
    this.dealings = new Dealings(this);
    this.law = new Law(this);
    this.graves = new Graves(this);
    this.ordinary = new Ordinary(this);
    for (const f of MORE) f(this);
    if (!book.w.rest.lives) {
      at ??= choose(book);
      if (!at) return;
      book.w.rest.lives = {
        at,
        homes: [...at.homes, ...at.street],
        bakers: [],
        price: {},
        sold: {},
        hungry: {},
        gate: { due: 0, got: 0, from: 0 },
        asked: {},
        settled: {},
        asks: {},
        cases: [],
        sums: { grown: 0, eaten: 0, given: 0, begun: 0 },
        dear: 1,
      };
      if (at.sway) book.w.rest.lives.sway = true; // wealth brings influence: sway.js
      before(this);
      this.rest.sums.begun = this.food();
      this.rest.coin = this.coin();
    }
    for (const k of book.w.knows) this.#mine(k.who).push(k);
  }
  #grows = new Map();
  #hues = new Map();
  #ties;
  #mind;
  static has(book) {
    return !!book.w.rest.lives || !!choose(book);
  }
  get rest() {
    return this.b.w.rest.lives;
  }
  get at() {
    return this.rest.at;
  }
  chance(of) {
    return this.b.chance(`lives ${this.rest.luck ?? 0} ${of}`); // rest.luck: the same people at the same beginning, but another life
  }

  // ---- who is who
  age(p) {
    return (this.b.day - this.b.get(p).born) / YEAR;
  }
  home(p) {
    return p ? this.b.home(p) : null;
  }
  // Everybody it is about: whoever lives in one of the households.
  people() {
    return this.rest.homes.flatMap(h => this.b.members(h));
  }
  grown() {
    return this.people().filter(p => this.age(p) >= 14);
  }
  // Do they live out in the wild, away from both places? rest.wild: which places count as that (healer.js).
  apart(p) {
    return !!this.rest.wild?.includes(this.b.place(p));
  }
  // Who decides for a household: the eldest who is not too old for it.
  head(h) {
    const l = this.b.members(h),
      worth = p => (this.age(p) > 68 ? 30 : this.age(p) >= 14 ? this.age(p) : this.age(p) - 20);
    return l.sort((x, y) => worth(y) - worth(x) || id(x, y))[0];
  }
  hands(h) {
    let n = 0;
    for (const p of this.b.members(h))
      if (!this.b.get(p).ill && !this.job(p) && !this.marked.low(p))
        n += this.age(p) < 12 ? 0 : this.age(p) < 16 || this.age(p) > 64 ? 0.5 : 1;
    return n;
  }
  // Whoever is somebody of these places while they are being played (rest.you) has a home here, and does nothing by themselves.
  get played() {
    const { you } = this.rest;
    return you && this.home(you) ? you : null;
  }
  // Those who act of their own accord.
  movers() {
    return this.grown().filter(p => p !== this.rest.you);
  }
  posts() {
    return this.b.w.posts.filter(o => (o.of === this.at.town || o.of === this.at.village) && o.end === null);
  }
  job(p) {
    return this.posts().find(o => now(o.held) === p) ?? null;
  }
  holder(what) {
    return this.posts().filter(o => o.of === this.at.town && o.what === what).map(o => now(o.held)).filter(Boolean); // prettier-ignore
  }
  miller() {
    const h = this.rest.homes.find(
      x => this.b.get(x).trade === 'miller' && this.at.street.includes(x) && this.b.members(x).length,
    );
    return h ? this.head(h) : null;
  }
  // How tall their blood makes them (base/stature.js): it follows from their forebears, all of whom are in the book.
  grows(p) {
    let g = this.#grows.get(p);
    if (g === undefined) this.#grows.set(p, (g = blood(+p.slice(1), this.kin.parents(p).map(q => this.grows(q)), 3))); // prettier-ignore
    return g;
  }
  // And the colour of their skin, hair and eyes (base/hues.js).
  hues(p) {
    let g = this.#hues.get(p);
    if (g === undefined) this.#hues.set(p, (g = this.afar?.hues(p) ?? hues(+p.slice(1), this.kin.parents(p).map(q => this.hues(q)), { folk: 'lake', salt: 3 }))); // prettier-ignore
    return g;
  }
  // How somebody is: as they were born, and what has been done to them since (marked.js).
  temper(p) {
    const { temper } = this.b.get(p);
    if (temper.kind === undefined)
      Object.assign(temper, { bold: 0.5, kind: 0.5, greedy: 0.5, dutiful: 0.5, open: 0.5 });
    return this.marked?.mood(p, temper) ?? temper;
  }

  // ---- what they feel: what blood and a shared roof give, and what has happened since
  tie(p, q) {
    return this.#ties.get(p + ' ' + q);
  }
  feel(p, q) {
    if (!p || !q) return 0;
    if (p === q) return 1;
    const roof = this.home(p) && this.home(p) === this.home(q) ? 0.25 : 0;
    return cap((this.kin.of(p, q)?.near ?? 0) + roof + (this.tie(p, q)?.v ?? 0), -1, 1);
  }
  trust(p, q) {
    return cap((this.tie(p, q)?.trust ?? 0.45) + (this.kin.of(p, q)?.near ?? 0) * 0.3, 0, 1);
  }
  shift(p, q, v, why = null, trust = 0) {
    if (p === q || (!v && !trust)) return;
    let r = this.tie(p, q);
    if (!r) {
      r = this.b.add('ties', { a: p, b: q, kind: 'acquaintance', v: 0, trust: 0.45 });
      this.#ties.set(p + ' ' + q, r);
    }
    r.v = Math.round(cap(r.v + v, -1, 1) * 1000) / 1000 + 0; // + 0: a saved world knows no -0
    r.trust = Math.round(cap((r.trust ?? 0.45) + trust, 0, 1) * 1000) / 1000;
    r.kind = r.v > 0.35 ? 'friend' : r.v < -0.35 ? 'enemy' : 'acquaintance';
    if (why && !r.why.includes(why)) r.why = [...r.why, why].slice(-5);
  }

  // ---- what they know
  #mine(p) {
    if (!this.#mind.has(p)) this.#mind.set(p, []);
    return this.#mind.get(p);
  }
  known(p) {
    return this.#mine(p);
  }
  // An event as somebody believes it.
  believed(k) {
    return k.as ? { ...this.b.get(k.of), ...k.as } : this.b.get(k.of);
  }
  // Somebody knows of something, and holds it against nobody. Never b.learn() by itself: what they have in mind would only be right once the game was read back.
  minds(p, e) {
    const old = this.b.knows(p, e),
      k = this.b.learn(p, e);
    this.marked.heard(p);
    if (!old) this.#mine(p).push(k);
    return k;
  }
  // Somebody learns of something, and it changes what they think of those who did it.
  hear(p, e, { how = 'saw', from = null, sure = 1, as = null } = {}) {
    const old = this.b.knows(p, e),
      was = old && { by: this.believed(old).by, sure: old.sure };
    if (old && old.sure >= sure) return old;
    const k = this.b.learn(p, e, { how, from, sure, as });
    this.marked.heard(p);
    if (!old) this.#mine(p).push(k);
    const d = this.believed(k),
      size = DEEDS[d.kind];
    if (was?.by && was.by !== d.by) this.shift(p, was.by, 0.6 * this.#takes(p, d, was.by) * was.sure, e); // it was not them after all
    if (size && d.by && d.by !== p && (!was || was.by !== d.by))
      this.shift(p, d.by, -this.#takes(p, d, d.by) * sure, e, size < 0 ? size * 0.25 * sure : size * 0.3);
    return k;
  }
  // How badly p takes it that `by` did this: more for their own people, less from somebody they love. Below 0: well.
  #takes(p, d, by) {
    const size = DEEDS[d.kind] ?? 0,
      hurt = this.hurt(p, d),
      to = this.victim(d),
      gains = d.kind === 'waived' && d.to && this.feel(p, d.to) > 0.3;
    if (d.kind === 'refused' && hurt < 0.3) return 0;
    if (gains) return size * 0.6;
    // Those who only hear of it say that people get well by themselves, too. One such story after another does not make a friend.
    if (d.kind === 'healed' && this.home(p) !== this.home(to)) return this.feel(p, by) > 0.2 ? 0 : -0.4 * size * hurt * this.trust(p, by); // prettier-ignore
    return -size * hurt * (1 - 0.6 * Math.max(0, this.feel(p, by)));
  }
  // How much it is p's own matter, from 0 to 1.
  hurt(p, d) {
    const to = this.victim(d);
    if (!to) return 0.15 + 0.35 * this.temper(p).dutiful;
    const l = to[0] === 'h' ? this.b.members(to) : [to];
    if (l.includes(p) || l.some(q => this.home(q) && this.home(q) === this.home(p))) return 1;
    return Math.max(0.12 + 0.2 * this.temper(p).kind, 0.8 * Math.max(0, ...l.map(q => this.feel(p, q))));
  }
  // How much of a matter it is, 0..1: a crust, a thrown turnip or a lost throw of dice is seldom worth going to the leader for. Whoever tells of a deed
  // may say so (more.grave), or what it was worth in coin (more.worth); where nothing is said it is as it always was.
  grave(d) {
    const m = d.more ?? {};
    if (m.grave != null) return m.grave;
    if (m.worth != null && (d.kind === 'theft' || d.kind === 'cheated'))
      return Math.min(1, 0.2 + m.worth / 15);
    return 0.6;
  }
  victim(d) {
    if (d.kind === 'waived') return this.rival(d.to); // whoever sells against somebody who pays no toll
    if (d.kind === 'spared') return d.more?.wronged ?? null;
    return d.to;
  }
  rival(p) {
    const h = p && this.home(p);
    return h && this.rest.bakers.includes(h)
      ? (this.rest.bakers.find(x => x !== h && this.b.members(x).length) ?? null)
      : null;
  }
  // What one thing led to is all one matter, and somebody deals with a matter once.
  root(e) {
    const ev = this.b.get(e),
      from = ev.why[0];
    return from && WRONG.includes(ev.kind) && WRONG.includes(this.b.get(from).kind) ? this.root(from) : e;
  }
  // Would p keep quiet about this towards q?
  silent(p, k, q) {
    const d = this.believed(k),
      bad = (DEEDS[d.kind] ?? 0) < -0.1,
      mine = [d.by, ['waived', 'bribed'].includes(d.kind) ? d.to : null].filter(Boolean);
    if (!bad) return d.kind === 'refused' ? this.temper(p).open < 0.5 : false;
    if (
      this.b.w.debts.some(x => x.kind === 'silence' && x.end === null && x.why === k.of && now(x.owes) === p)
    )
      return true;
    if (mine.includes(p)) return this.feel(p, q) < 0.75 || this.temper(p).open < 0.5;
    if (mine.includes(q)) return this.temper(p).bold < 0.7; // to their face
    const love = Math.max(...mine.map(x => this.feel(p, x)), 0);
    return love > 0.35 + 0.4 * this.feel(p, q) * this.temper(p).open;
  }
  tellTo(p, k, q) {
    const d = this.believed(k);
    if (d.by === q && WRONG.includes(d.kind) && this.b.get(k.of).by === q) return; // they know best themselves
    const sure = Math.round(k.sure * (0.55 + 0.4 * this.trust(q, p)) * 100) / 100;
    if (sure < 0.12) return;
    const says = this.plots?.claims(p, k.of), // what they have agreed on to say (plots.js)
      as = says && says !== q ? { ...k.as, by: says } : k.as;
    this.hear(q, k.of, { how: 'told', from: p, sure, as });
  }

  // ---- goods
  food() {
    let n = 0;
    for (const x of [...this.b.w.households, this.b.get(this.at.town), this.b.get(this.at.village)])
      for (const k of FOOD) n += x.holds[k] ?? 0;
    return n;
  }
  coin() {
    let n = 0;
    for (const l of ['people', 'households', 'places']) for (const x of this.b.w[l]) n += x.holds.coin ?? 0;
    return n;
  }
  has(x, what) {
    return this.b.get(x).holds[what] ?? 0;
  }
  meals(h) {
    return FOOD.reduce((a, k) => a + this.has(h, k), 0);
  }
  mouths(h) {
    return this.b.members(h).reduce((a, p) => a + (this.age(p) < 8 ? 0.5 : 1), 0);
  }
  lasts(h) {
    return this.meals(h) / Math.max(0.5, this.mouths(h));
  }
  // Coin for goods, both ways at once. Whole numbers, so nothing is lost in the change.
  #trade(from, to, what, n, price) {
    const coin = Math.min(this.has(to, 'coin'), Math.max(1, Math.round(n * price)));
    if (!(n > 0) || this.has(from, what) < n || (coin < 1 && price > 0)) return 0;
    this.b.take(from, to, what, n);
    if (coin) this.b.take(to, from, 'coin', coin);
    return coin;
  }
  // The same steps for what is worked out in a file of its own (animals.js).
  gain(x, what, n) {
    this.#grow(x, what, n);
  }
  lose(x, what, n) {
    this.#gone(x, what, n);
  }
  deal(from, to, what, n, price) {
    return this.#trade(from, to, what, n, price);
  }
  meet(p, q) {
    this.#meet(p, q);
  }
  // Everything a household has, in coin; the cows it owns and those it keeps; and lending one out, and having her back.
  wealth(h) {
    return this.animals.wealth(h);
  }
  herd(h) {
    return { own: this.animals.owned(h), kept: this.animals.kept(h) };
  }
  lendCow(cow, to, why = null) {
    return this.animals.lend(cow, to, why);
  }
  takeBack(cow, why = null) {
    return this.animals.fetch(cow, why);
  }
  turn(x, from, to, n) {
    return this.#turn(x, from, to, n);
  }
  #turn(x, from, to, n) {
    const { holds } = this.b.get(x);
    n = Math.min(n, holds[from] ?? 0);
    if (!n) return 0;
    holds[from] -= n;
    if (!holds[from]) delete holds[from];
    holds[to] = (holds[to] ?? 0) + n;
    return n;
  }
  #grow(x, what, n) {
    if (!(n > 0)) return;
    const { holds } = this.b.get(x);
    holds[what] = (holds[what] ?? 0) + n;
    this.rest.sums.grown += n;
  }
  #gone(x, what, n) {
    const { holds } = this.b.get(x);
    holds[what] -= n;
    if (!holds[what]) delete holds[what];
    this.rest.sums.eaten += n;
  }

  // ---- one day
  step() {
    const { b } = this;
    if (this.rest?.feasts) this.feasts.sits(); // nobody has looked at the clock since yesterday
    b.on(Math.floor(b.day) + 1);
    this.trips = [];
    this.#bodies();
    this.#work();
    this.animals.day();
    this.#market();
    this.larder.mice();
    this.#eat();
    for (const p of this.movers()) if (b.is(p) && !b.get(p).ill && !this.marked.low(p)) this.#act(p);
    this.#talk();
    this.#office();
    if (this.rest.sway) this.sway.step();
    this.tempt.step();
    this.poor.step();
    this.feasts.step();
    this.faith.step();
    this.signs.step();
    this.omens.step();
    this.company.step();
    this.healer.step();
    this.learning.step();
    this.law.step();
    this.graves.step();
    this.dealings.step();
    this.marked.step();
    this.#month();
    for (const k of [
      'missing',
      'slots',
      'ripples',
      'houses',
      'suitors',
      'plots',
      'afar',
      'keepsakes',
      'pests',
      'lords',
    ])
      this[k]?.step(); // each only where it was begun (lives/more.js)
    this.ordinary.step(); // last: by now it is known what sort of day it is
    this.rest.homes = this.rest.homes.filter(
      h => b.is(h) && [this.at.town, this.at.village, ...(this.rest.wild ?? [])].includes(b.place(h)),
    );
  }

  falls(p, why = []) {
    const { b } = this,
      r = b.get(p);
    r.ill = b.tell('ill', { to: p, place: b.place(p), w: 1, why });
    for (const q of b.members(this.home(p))) this.hear(q, r.ill);
  }
  // Births, illness, death.
  #bodies() {
    const { b } = this,
      about = {}; // how much of it there is in a house, and in a place
    for (const p of this.people())
      if (b.is(p) && b.get(p).ill)
        for (const at of [this.home(p), b.place(p)]) about[at] = (about[at] ?? 0) + 1;
    for (const p of this.people()) {
      if (!b.is(p) || p === this.rest.you) continue; // what befalls whoever is played, befalls them in the game itself
      const r = b.get(p),
        age = this.age(p),
        thin = (this.rest.hungry[this.home(p)] ?? 0) > 5 ? 4 : 1;
      if (
        !r.ill &&
        this.chance('illness') <
          ((0.2 + (age < 4 || age > 60 ? 0.25 : 0)) / YEAR) *
            thin *
            (1 + 2 * (about[this.home(p)] ?? 0) + 0.1 * (about[b.place(p)] ?? 0))
      ) {
        this.falls(p, thin > 1 ? [this.#hunger(this.home(p))].filter(Boolean) : []);
      } else if (r.ill) {
        const days = b.day - b.get(r.ill).day,
          { ill } = r,
          helped = this.healer.helps(p); // somebody has given them medicine
        if (
          this.chance('death') <
          (age < 3 ? 0.008 : age > 65 ? 0.03 : age > 45 ? 0.008 : 0.003) * thin * (helped ? 0.4 : 1)
        )
          this.die(p, 'illness', [r.ill]);
        else if (days > (helped ? 1 : 3) && this.chance('illness') < (helped ? 0.4 : 0.16)) {
          r.ill = null;
          this.healer.well(p, ill);
        }
      } else if (age > 55 && this.chance('death') < ((age - 50) * (age - 50)) / 9000 / YEAR)
        this.die(p, 'age', []);
      if (
        b.is(p) &&
        r.sex === 1 &&
        age > 17 &&
        age < 42 &&
        now(r.wed) &&
        this.home(now(r.wed)) === this.home(p)
      ) {
        const last = Math.max(-9999, ...this.kin.children(p).map(q => b.get(q).born));
        if (b.day - last > 1.3 * YEAR && this.chance('births') < 0.3 / YEAR) this.#birth(p);
      }
    }
  }
  #birth(mother) {
    const { b } = this,
      r = b.get(mother),
      sex = this.chance('births') < 0.5 ? 1 : 0,
      // Names of the family's own dead, so that they come back; otherwise somebody's in the same people.
      dead = b.w.people.filter(
        x => x.dead !== null && x.sex === sex && x.folk === r.folk && this.kin.blood(mother, x.id),
      ),
      pool = dead.length ? dead : b.w.people.filter(x => x.sex === sex && x.folk === r.folk),
      after = pool[Math.floor(this.chance('births') * pool.length)],
      father = now(r.wed),
      far = this.afar?.names(mother, father, sex, after?.name ?? 'Nameless'), // with something of a far land in it (afar.js)
      p = b.birth(
        {
          name: far ?? after?.name ?? 'Nameless',
          line: b.get(this.home(mother)).line,
          sex,
          folk: r.folk,
          mother,
          father,
        },
        this.home(mother),
        { w: 2, more: dead.length && (!far || far === after.name) ? { after: after.id } : undefined },
      ),
      e = b.w.events.at(-1).id;
    this.temper(p);
    for (const t of ['bold', 'kind', 'greedy', 'dutiful', 'open'])
      b.get(p).temper[t] =
        Math.round(
          (0.05 +
            0.9 *
              (0.5 * this.chance('births') +
                0.25 * (r.temper[t] ?? 0.5) +
                0.25 * (b.get(father).temper[t] ?? 0.5))) *
            100,
        ) / 100;
    for (const q of b.members(this.home(mother))) if (this.age(q) > 5) this.hear(q, e);
  }
  heir(p) {
    const { b, kin } = this,
      living = l => l.filter(q => q && b.is(q)),
      kids = living(kin.children(p)).sort((x, y) => b.get(x).born - b.get(y).born || id(x, y));
    return (
      living([kin.wed(p)])[0] ??
      kids.find(q => this.home(q) === this.home(p)) ??
      kids[0] ??
      living(kin.parents(p))[0] ??
      this.people().filter(q => q !== p && kin.blood(p, q)?.near >= 0.35).sort((x, y) => this.age(y) - this.age(x) || id(x, y))[0] ??
      null
    ); // prettier-ignore
  }
  die(p, what, why) {
    const { b } = this,
      h = this.home(p),
      heir = this.heir(p),
      last = b.members(h).length === 1,
      mine =
        b.w.things.some(t => now(t.own) === p || (last && now(t.own) === h && t.kind !== 'house')) ||
        (last && this.has(h, 'coin') > 20),
      sad = this.people().filter(q => q !== p && this.feel(q, p) > 0.3);
    // A purse of somebody who has died goes to a household, or it would never be spent
    const to = heir ? (this.home(heir) !== h && this.home(heir) ? this.home(heir) : last ? null : h) : null,
      e = b.die(p, { heir: to, what, why, place: b.place(p) });
    b.get(p).ill = null;
    for (const q of b.members(h)) this.hear(q, e);
    for (const q of sad)
      if (b.place(q) === b.get(e).place)
        this.hear(q, e, {
          how: 'told',
          from:
            b.members(h)[0] && b.members(h)[0] !== q && b.knows(b.members(h)[0], e) ? b.members(h)[0] : null,
          sure: 0.95,
        });
    // Those who hoped for something and got nothing.
    if (mine && heir)
      for (const q of this.kin.children(p))
        if (
          q !== heir &&
          b.is(q) &&
          this.home(q) !== this.home(heir) &&
          this.age(q) > 16 &&
          this.temper(q).greedy > 0.55
        )
          this.shift(q, heir, -0.25, e);
    this.healer.lost(p, h, e);
    this.#orphans(h, e);
    return e;
  }
  // Children with nobody left go to the nearest relative who will have them.
  #orphans(h, why) {
    const { b } = this;
    if (!h || !b.is(h) || !b.members(h).length || b.members(h).some(p => this.age(p) >= 14)) return;
    if (this.poor.is(h)) return; // they go on asking at the doors: poor.js
    const kids = b.members(h),
      near = q => Math.max(...kids.map(k => this.kin.blood(k, q)?.near ?? 0)) + 0.3 * this.temper(q).kind,
      into = this.grown().filter(q => this.age(q) > 18 && this.home(q) !== h).sort((x, y) => near(y) - near(x) || id(x, y))[0]; // prettier-ignore
    if (!into) return;
    const e = b.tell('takenin', { by: into, who: kids, place: b.place(into), why: why ? [why] : [], w: 3 });
    for (const k of kids) b.settle(k, this.home(into), e, 'taken in');
    b.close(h, this.home(into), e);
    for (const q of this.people())
      if (b.place(q) === b.get(e).place && this.feel(q, into) > 0) this.hear(q, e);
  }
  // The event that says why a household is hungry.
  #hunger(h) {
    return this.b.w.events.findLast?.(e => e.kind === 'hungry' && e.who[0] === h)?.id ?? null;
  }

  // ---- work
  #work() {
    const { b, rest } = this,
      { town } = this.at,
      when = b.day % YEAR;
    if (when === 1) this.#harvest();
    for (const h of rest.homes) {
      const { trade } = b.get(h),
        n = this.hands(h);
      if (trade === 'outcast')
        this.#grow(h, 'meat', Math.round(n * (0.4 + 1.5 * this.chance('catch')))); // nobody buys from them (law.js)
      else if (trade === 'fisher' || trade === 'hunter' || trade === 'wanderer') {
        this.#grow(h, 'meat', Math.round(n * (0.8 + 2.2 * this.chance('catch'))));
        const over = this.has(h, 'meat') - Math.ceil(this.mouths(h) * 6);
        if (over > 4) this.#trade(h, town, 'meat', over, 1.1);
      } else if (!this.company.holy(b.place(h))) {
        const wage = Math.min(
          Math.round(n * (rest.wild?.includes(b.place(h)) ? 1 : (WAGE[trade] ?? 3))),
          this.has(town, 'coin'),
        );
        if (wage > 0) b.take(town, h, 'coin', wage);
      }
      for (const p of b.members(h)) {
        const job = this.job(p),
          pay = job && !b.get(p).ill ? PAY[job.what] : 0;
        if (pay && job.of === town && this.has(town, 'coin') >= pay) b.take(town, h, 'coin', pay);
        if (this.age(p) >= 12 && !b.get(p).ill)
          this.trips.push({
            who: p,
            to: job?.of === town && job.what !== 'leader' ? 'gate' : trade === 'farmer' ? 'field' : 'work',
          });
      }
    }
  }
  #harvest() {
    const { b, rest } = this,
      { town, village } = this.at,
      luck = 0.62 + 0.7 * (this.chance('harvest') * 0.6 + this.chance('harvest') * 0.4) + this.faith.yield,
      farms = rest.homes.filter(h => b.get(h).trade === 'farmer'),
      e = b.tell('harvest', {
        place: village,
        what: luck < 0.85 ? 'poor' : luck > 1.1 ? 'good' : 'fair',
        n: Math.round(luck * 100),
        w: 2,
      });
    rest.harvest = e;
    rest.dear = Math.round((1.9 - 0.9 * luck) * 100) / 100;
    for (const h of farms)
      this.#grow(h, 'grain', Math.round(this.hands(h) * 300 * luck * (0.8 + 0.4 * this.chance('harvest'))));
    // The rest of the town has fields too, and sells what the sixty cannot grow themselves; in a bad year there is less of it.
    const need = rest.homes.reduce((a, h) => a + this.mouths(h), 0) * YEAR + 1700, // and what the bakers bake for everybody else
      own = farms.reduce((a, h) => a + this.hands(h), 0) * 300;
    this.#grow(town, 'grain', Math.round(Math.max(1200, need * 1.15 - own * 0.8) * luck));
    for (const p of this.people()) if (this.age(p) > 5) this.hear(p, e);
  }
  // What a farm can spare: all but what it will eat until the next harvest.
  spare(h) {
    const left = YEAR - (this.b.day % YEAR) + 2;
    return Math.floor(
      this.has(h, 'grain') - this.mouths(h) * left * (0.75 + 0.35 * (1 - this.temper(this.head(h)).bold)),
    );
  }
  grainPrice() {
    const late = (this.b.day % YEAR) / YEAR;
    return this.rest.dear * (0.85 + 0.45 * late);
  }

  // ---- buying, selling and the gate between them
  #market() {
    const { b, rest } = this,
      { town, village } = this.at,
      farms = rest.homes.filter(
        h => b.get(h).trade === 'farmer' && b.place(h) === village && b.members(h).length,
      );
    rest.bakers = rest.bakers.filter(h => rest.homes.includes(h) && b.place(h) === town);
    for (const h of rest.bakers) {
      const who = this.#sends(h),
        rate = Math.max(10, rest.sold[h] ?? 14);
      if (who && this.has(h, 'flour') < rate * 3 && this.has(h, 'coin') > 10)
        this.#fetch(h, who, farms, Math.ceil(rate * 5));
      const bake = Math.min(
        Math.ceil(this.hands(h) * 22),
        Math.max(0, Math.ceil(rate * 1.4) - this.has(h, 'bread')),
      );
      this.#turn(h, 'flour', 'bread', bake);
      rest.sold[h] = Math.round((rest.sold[h] ?? 14) * 0.85);
      const cost = (rest.cost?.[h] ?? this.grainPrice()) / 0.9;
      rest.price[h] = Math.round(cost * (1.3 + 0.35 * this.temper(this.head(h)).greedy) * 100) / 100;
    }
    // Farmers bring what they can spare to the town, one now and then.
    for (const h of farms) {
      const who = this.#sends(h),
        n = Math.min(30, this.spare(h));
      if (who && n > 12 && this.chance('market') < 0.12) this.#cart(h, who, n);
    }
    // The rest of the town buys bread too, and more where it is cheaper.
    const open = rest.bakers
      .filter(h => this.has(h, 'bread') > 0)
      .sort((x, y) => rest.price[x] - rest.price[y] || id(x, y));
    open.forEach((h, i) => {
      const n = Math.min(this.has(h, 'bread'), Math.round((i ? 6 : 14) * cap(2.6 - rest.price[h], 0.2, 1.3)));
      if (this.#trade(h, town, 'bread', n, rest.price[h])) {
        this.#gone(town, 'bread', n);
        this.#sold(h, n);
      }
    });
    for (const h of rest.homes) if (b.members(h).length) this.#shop(h, farms);
  }
  #sold(h, n) {
    this.rest.sold[h] = (this.rest.sold[h] ?? 0) + n * 0.15;
  }
  // Who goes for a household: whoever is well, grown and has no post.
  #sends(h) {
    return this.b.members(h).filter(p => this.age(p) >= 15 && this.age(p) < 70 && p !== this.rest.you && !this.b.get(p).ill && !this.job(p)).sort((x, y) => this.temper(y).bold - this.temper(x).bold || id(x, y))[0]; // prettier-ignore
  }
  // A baker goes for grain, to the farm that gives the best price: dearer for those they do not like.
  #fetch(h, who, farms, want) {
    const { b, rest } = this,
      { town } = this.at,
      base = this.grainPrice(),
      ask = f => base * (1 - 0.2 * this.feel(this.head(f), who)),
      from = farms
        .filter(f => this.spare(f) > 10 && this.feel(this.head(f), who) > -0.5)
        .sort((x, y) => ask(x) - ask(y) || id(x, y))[0];
    let paid = 0,
      n = 0;
    if (from) {
      n = Math.min(want, this.spare(from), Math.floor(this.has(h, 'coin') / (ask(from) * 1.2)));
      if (n > 0) {
        paid = this.#trade(from, h, 'grain', n, ask(from));
        this.shift(who, this.head(from), 0.015);
        this.shift(this.head(from), who, 0.015);
        this.trips.push({ who, to: from, cart: true });
        paid += this.#gate(h, who, Math.round(n * base));
      }
    }
    if (!n) {
      n = Math.min(want, this.has(town, 'grain'), Math.floor(this.has(h, 'coin') / (base * 1.3)));
      if (n > 0) paid = this.#trade(town, h, 'grain', n, base * 1.25);
    }
    if (!(n > 0)) return;
    (rest.cost ??= {})[h] = Math.round((((rest.cost[h] ?? base) + paid / n) / 2) * 100) / 100;
    // Ground at the mill, for one part in ten.
    this.#turn(h, 'grain', 'flour', this.has(h, 'grain'));
    const mill = this.miller(),
      share = Math.floor(n / 10);
    if (share) b.take(h, mill && this.home(mill) !== h ? this.home(mill) : town, 'flour', share);
  }
  #cart(h, who, n) {
    const { town } = this.at,
      price = this.grainPrice() * 0.9;
    this.trips.push({ who, to: 'gate', cart: true });
    this.#gate(h, who, Math.round(n * price));
    this.#trade(h, town, 'grain', n, price);
  }
  // Food for some days, from whoever is cheap enough and not an enemy.
  #shop(h, farms) {
    const { b, rest } = this,
      { town } = this.at,
      street = b.place(h) === town,
      head = this.head(h),
      need = this.mouths(h);
    if (rest.bakers.includes(h) && this.has(h, 'flour') + this.has(h, 'bread') > need * 2) return;
    let want = Math.ceil(need * (street ? 3 : 8) - this.meals(h));
    if (want < need) return;
    const buy = (from, what, price) => {
      const n = Math.min(want, this.has(from, what), Math.floor(this.has(h, 'coin') / price));
      if (n > 0 && this.#trade(from, h, what, n, price)) {
        want -= n;
        return n;
      }
    };
    const like = f => this.feel(head, this.head(f));
    if (street)
      for (const k of rest.bakers
        .filter(x => x !== h && b.members(x).length && like(x) > -0.4)
        .sort(
          (x, y) => rest.price[x] * (1 - 0.25 * like(x)) - rest.price[y] * (1 - 0.25 * like(y)) || id(x, y),
        )) {
        const n = want > 0 && buy(k, 'bread', rest.price[k]);
        if (n) {
          this.#sold(k, n);
          this.trips.push({ who: head, to: k });
          this.#meet(head, this.head(k));
        }
      }
    else
      for (const f of farms
        .filter(x => x !== h && this.spare(x) > 0 && like(x) > -0.4)
        .sort((x, y) => like(y) - like(x) || id(x, y))) {
        if (want > 0 && buy(f, 'grain', this.grainPrice() * 1.05)) this.#meet(head, this.head(f));
      }
    if (want > need) buy(town, 'grain', this.grainPrice() * 1.4);
  }
  #eat() {
    const { b, rest } = this;
    for (const h of rest.homes) {
      if (!b.members(h).length) continue;
      const need = Math.ceil(this.mouths(h) - 0.01);
      let left = need;
      for (const k of FOOD) {
        const n = Math.min(left, this.has(h, k));
        if (n > 0) this.#gone(h, k, n);
        left -= n;
      }
      const was = rest.hungry[h] ?? 0;
      if (left > need * 0.34) {
        rest.hungry[h] = was + 1;
        for (const p of b.members(h)) if (this.age(p) < 16) hungry(((rest.thin ??= {})[p] ??= {}), this.age(p), left / need, YEAR); // prettier-ignore
        if (was === 1) {
          const e = b.tell('hungry', {
            who: [h],
            place: b.place(h),
            w: 1,
            why: b.get(rest.harvest)?.n < 85 ? [rest.harvest] : [],
          });
          for (const p of b.members(h)) if (this.age(p) > 5) this.hear(p, e);
        }
      } else if (was) rest.hungry[h] = Math.max(0, was - 2);
    }
  }

  // ---- the gate. Whoever stands there can take the toll, let somebody by, or take more than the toll.
  #gate(h, who, worth) {
    const { b, rest } = this,
      { town } = this.at,
      toll = Math.max(1, Math.round(worth * TOLL)),
      there = this.holder('guard of the gate').filter(g => !b.get(g).ill),
      guard =
        there[b.day % Math.max(1, there.length)] ??
        this.holder('captain of the gate').find(g => !b.get(g).ill);
    if (!guard) return 0;
    const t = this.temper(guard),
      f = this.feel(guard, who),
      captain = this.holder('captain of the gate').find(p => p !== guard),
      own = this.home(guard) === h,
      poor = this.has(h, 'coin') < 25 ? 0.3 : 0,
      hard = this.lasts(this.home(guard)) < 3 || this.has(this.home(guard), 'coin') < 15 ? 0.3 : 0,
      risk = cap(
        (captain
          ? 0.12 + 0.35 * this.temper(captain).dutiful - 0.35 * this.feel(captain, guard) + (rest.watch ?? 0)
          : 0.02) +
          0.45 * this.#burnt(guard),
        0,
        1,
      ),
      debt = b.w.debts.some(
        d => d.kind === 'favour' && d.end === null && now(d.owes) === guard && now(d.owed) === who,
      )
        ? 0.4
        : 0,
      turn = this.chance('gate') * 0.5 - 0.25,
      // Do they ask to be let by? Only somebody they think well of, and rather if they are short or like money.
      asks =
        this.feel(who, guard) > 0.25 &&
        this.feel(who, guard) + 0.4 * this.temper(who).greedy + 0.3 * this.temper(who).bold + poor > 0.7
          ? 0.2
          : 0;
    rest.gate.due += toll;
    this.#meet(guard, who); // whoever comes through often is soon no stranger
    if (!own && f > -0.3) for (const [x, y] of [[guard, who], [who, guard]]) this.shift(x, y, 0.02 * this.temper(x).kind); // prettier-ignore
    rest.carts = (rest.carts ?? 0) + 1;
    const let_ = 0.9 * f + 0.25 * t.kind + poor + debt + asks + turn - 0.6 * t.dutiful - 0.8 * risk,
      more = 0.9 * t.greedy + hard + turn - 0.8 * f - 0.6 * t.dutiful - 0.9 * risk;
    if (let_ > 0.3 && !own) {
      const e = b.tell('waived', {
        by: guard,
        to: who,
        place: town,
        what: 'toll',
        n: toll,
        w: 2,
        why: [rest.harvest].filter(x => x && b.get(x).n < 85),
        more: { because: { tie: f, need: poor, asked: asks, owed: debt, duty: t.dutiful, risk } },
      });
      this.hear(guard, e);
      this.hear(who, e);
      if (!(this.kin.of(guard, who)?.near > 0.45) && !this.#open('favour', who, guard))
        b.owe(who, guard, null, 1, { kind: 'favour', why: e });
      this.shift(who, guard, 0.1, e, 0.05);
      this.#seen(e, [guard, who], 0.3);
      return 0;
    }
    let paid = Math.min(toll, this.has(h, 'coin'));
    if (paid) b.take(h, town, 'coin', paid);
    rest.gate.got += paid;
    if (more > 0.38 && this.has(h, 'coin') > 2) {
      const extra = Math.min(this.has(h, 'coin'), Math.max(2, Math.round(toll * (0.8 + t.greedy))));
      b.take(h, this.home(guard), 'coin', extra);
      const e = b.tell('squeezed', {
        by: guard,
        to: who,
        place: town,
        what: 'coin',
        n: extra,
        w: 2,
        more: { because: { tie: f, need: hard, greed: t.greedy, duty: t.dutiful, risk } },
      });
      this.hear(guard, e);
      this.hear(who, e);
      this.#seen(e, [guard, who], 0.3);
      paid += extra;
    }
    return paid;
  }
  // Whoever has been found guilty is watched, and knows it. It wears off within a year.
  #burnt(p) {
    return (this.rest.burnt?.[p] ?? []).reduce((a, day) => a + Math.max(0, 1 - (this.b.day - day) / YEAR), 0);
  }
  #open(kind, by, to) {
    return this.b.w.debts.find(
      d => d.kind === kind && d.end === null && now(d.owes) === by && now(d.owed) === to,
    );
  }
  // Somebody may have been near. They saw something, and not always who it was.
  #seen(e, not, often) {
    const { b } = this,
      ev = b.get(e);
    if (this.chance('seen') > often) return;
    const near = this.grown().filter(p => !not.includes(p) && b.place(p) === ev.place && !b.get(p).ill);
    if (!near.length) return;
    const p = near[Math.floor(this.chance('seen') * near.length)],
      dark = this.chance('seen') < 0.3;
    let as = null;
    if (dark) {
      // Whom they took it for: somebody of about that age, rather one they think it of.
      const like = this.grown().filter(q => q !== ev.by && q !== p && !not.includes(q) && b.get(q).sex === b.get(ev.by).sex && Math.abs(this.age(q) - this.age(ev.by)) < 15 && (ev.kind === 'theft' || this.job(q)?.of === ev.place)).sort((x, y) => this.feel(p, x) - this.feel(p, y) || id(x, y)); // prettier-ignore
      as = { by: like[0] ?? null };
    }
    this.hear(p, e, { sure: dark ? 0.45 : 0.6 + Math.round(this.chance('seen') * 35) / 100, as });
  }

  // ---- what somebody wants, most pressing first
  #wants(p) {
    const { b, rest } = this,
      h = this.home(p),
      r = b.get(p),
      l = [],
      want = (what, push, why = null, of = null) =>
        push > 0.05 && l.push({ what, of, why, push: Math.round(cap(push, 0, 1) * 100) / 100 }),
      left = this.lasts(h);
    if (this.head(h) === p) {
      const broke = this.has(h, 'coin') < this.mouths(h) * 3;
      if (left < 3 && (broke || rest.hungry[h]))
        want('food', 0.75 + 0.05 * (rest.hungry[h] ?? 0) - left * 0.15, this.#hunger(h));
      for (const d of b.w.debts) if (d.end === null && now(d.owes) === h && b.day - d.day > 40) want('pay', 0.35 + 0.3 * this.temper(p).dutiful, d.why, now(d.owed)); // prettier-ignore
      if ((rest.hungry[h] ?? 0) > 14) want('leave', 0.8, this.#hunger(h));
    }
    const empty = this.posts().find(o => !now(o.held) && o.of === b.place(p));
    // Nobody goes asking again and again where they were passed over.
    const proud = this.#mine(p).some(k => b.get(k.of).kind === 'slighted' && b.get(k.of).to === p && b.day - k.day < 1.5 * YEAR); // prettier-ignore
    if (empty && !proud && this.age(p) >= 18 && this.age(p) < 60 && !this.job(p)) want('post', 0.2 + 0.5 * this.temper(p).bold + (this.has(h, 'coin') < 40 ? 0.2 : 0), empty.held.at(-1)?.end ?? null, empty.id); // prettier-ignore
    for (const k of this.#mine(p)) {
      const d = this.believed(k);
      if (
        !WRONG.includes(d.kind) ||
        !d.by ||
        d.by === p ||
        b.day - k.day > 60 ||
        (rest.tried?.[this.root(k.of) + ' ' + d.by] && d.kind !== 'spared' && d.kind !== 'slighted') || // it has been judged, and paid for
        rest.settled[p + ' ' + this.root(k.of)] ||
        !b.is(d.by)
      )
        continue;
      const own = this.hurt(p, d);
      if (own * k.sure > 0.42 || (this.temper(p).dutiful > 0.8 && k.sure > 0.6 && d.kind !== 'slighted')) want('justice', 0.25 + own * k.sure * 0.5 - 0.4 * Math.max(0, this.feel(p, d.by)), k.of, d.by); // prettier-ignore
    }
    if (rest.tempt && this.head(h) === p) for (const k of this.tempt.keys) if (k.of === h) want('key', 0.4, k.why); // prettier-ignore
    if (rest.sway) this.sway.wants(p, want);
    if (!now(r.wed) && this.age(p) >= 18 && this.age(p) < 45)
      want('marry', 0.3 + (this.age(p) > 24 ? 0.1 : 0));
    if (r.ill === null && b.members(h).some(q => b.get(q).ill))
      want('care', 0.3 + 0.2 * this.temper(p).kind, b.get(b.members(h).find(q => b.get(q).ill)).ill);
    l.sort((x, y) => y.push - x.push);
    r.wants = l
      .slice(0, 5)
      .map(x => ({ ...x, since: r.wants.find(o => o.what === x.what && o.of === x.of)?.since ?? b.day }));
    return r.wants;
  }
  #act(p) {
    const { b } = this;
    if (this.apart(p) || this.poor.is(p)) return; // they keep out of it, or are kept out of it
    for (const want of this.#wants(p)) {
      if (this.chance('will') > 0.35 + want.push * 0.6) continue;
      const done = {
        food: this.#ask,
        pay: this.#settleUp,
        leave: this.#leave,
        post: this.#seek,
        justice: this.#justice,
        marry: this.#court,
        lead: this.#stand,
      }[want.what]?.call(this, p, want);
      if (done || !b.is(p)) return;
    }
    if (!this.#makeUp(p)) this.#goodTurn(p);
  }
  #stand(p) {
    return this.sway.stand(p);
  }
  #waited(key, days) {
    const { asked } = this.rest;
    if (this.b.day - (asked[key] ?? -999) < days) return false;
    asked[key] = this.b.day;
    return true;
  }

  // Asking somebody for food. They weigh how fond they are, how kind they are, what they have, and what they still owe.
  #ask(p, want) {
    const { b } = this,
      h = this.home(p),
      whom = this.rest.homes
        .filter(x => x !== h && b.members(x).length && this.lasts(x) + this.has(x, 'coin') / 8 > 5)
        .map(x => this.head(x))
        .filter(
          q =>
            (this.feel(p, q) > 0.05 || b.place(q) === b.place(p)) &&
            this.feel(p, q) > -0.2 &&
            b.day - (this.rest.asked[p + ' ' + q] ?? -999) > 12,
        )
        .sort((x, y) => this.feel(p, y) - this.feel(p, x) || id(x, y));
    if (!whom.length) return this.#steal(p, want) || false;
    return this.#begs(p, whom[0], want);
  }
  #begs(p, q, want) {
    const { b } = this,
      h = this.home(p),
      other = this.home(q),
      t = this.temper(q),
      f = this.feel(q, p),
      owed = this.#open('favour', q, p),
      rich = cap((this.lasts(other) - 5) / 40 + this.has(other, 'coin') / 300, 0, 0.5),
      yes =
        0.8 * f +
        0.5 * t.kind +
        rich +
        (owed ? 0.4 : 0) -
        0.55 * t.greedy -
        0.15 * b.w.debts.filter(d => d.end === null && now(d.owes) === h && now(d.owed) === other).length + // what is still not paid back
        (this.faith.on ? 0.4 * (this.trust(q, p) - 0.45) : 0) +
        0.12 * this.feasts.glad(b.place(q)); // whoever keeps their word is lent to
    this.rest.asked[p + ' ' + q] = b.day;
    this.trips.push({ who: p, to: other });
    const because = { tie: f, kind: t.kind, plenty: rich, owed: owed ? 0.4 : 0, greed: t.greedy };
    if (yes < 0.22) {
      const e = b.tell('refused', {
        by: q,
        to: p,
        what: 'food',
        place: b.place(q),
        why: [want.why].filter(Boolean),
        w: 1,
        more: { because },
      });
      this.hear(q, e);
      this.hear(p, e);
      if (this.lasts(h) < 1 && p !== this.rest.you) this.#steal(p, { ...want, why: e });
      return true;
    }
    const size = Math.ceil(this.mouths(h) * 7),
      what = ['grain', 'bread', 'flour', 'meat', 'coin'].find(
        k => this.has(other, k) >= Math.min(size, 6) * (k === 'coin' ? 2 : 1),
      ),
      n = what && Math.min(size, Math.floor(this.has(other, what) * 0.6));
    if (!n) return false;
    const loan = !owed && (f < 0.45 || t.greedy > 0.7) && !(this.kin.of(q, p)?.near > 0.5),
      e = b.tell(owed ? 'returned' : loan ? 'lent' : 'helped', {
        by: q,
        to: p,
        what,
        n,
        place: b.place(q),
        why: [want.why, owed?.why].filter(Boolean),
        w: 2,
        more: { because },
      });
    b.take(other, h, what, n);
    this.hear(q, e);
    this.hear(p, e);
    if (owed) b.forgive(owed.id, 'returned', e);
    else if (loan) b.owe(h, other, what, n, { kind: what === 'coin' ? 'money' : 'goods', why: e });
    else if (!this.kin.of(q, p) && !this.#open('favour', p, q))
      b.owe(p, q, null, 1, { kind: 'favour', why: e });
    return true;
  }
  #steal(p, want) {
    const { b } = this,
      t = this.temper(p),
      h = this.home(p),
      push = 0.45 * t.bold + 0.25 * t.greedy + 0.12 * (this.rest.hungry[h] ?? 0) - 0.8 * t.dutiful;
    if (push < 0.15 + 0.3 * this.chance('theft') + 0.1 * this.feasts.glad(this.b.place(p))) return false;
    const from = this.rest.homes.filter(x => x !== h && b.members(x).length && b.place(x) === b.place(h) && (FOOD.some(k => this.has(x, k) > 14) || this.has(x, 'hen') > 3)).sort((x, y) => this.feel(p, this.head(x)) - this.feel(p, this.head(y)) - (this.lasts(x) - this.lasts(y)) / 200 || id(x, y))[0]; // prettier-ignore
    if (!from || this.feel(p, this.head(from)) > 0.45) return false;
    this.#stole(p, from, want.why, 'theft', {
      because: {
        need: cap(1 - this.lasts(h) / 3, 0, 1),
        tie: this.feel(p, this.head(from)),
        duty: t.dutiful,
      },
    });
    return true;
  }
  #stole(p, from, why, kind, more) {
    const { b } = this,
      h = this.home(p),
      hen = this.has(from, 'hen') > 2 && this.chance('animals stolen') < 0.4,
      what = hen ? 'hen' : (FOOD.find(k => this.has(from, k) > 14) ?? 'coin'),
      n = hen ? 1 : Math.min(Math.ceil(this.mouths(h) * 6), Math.floor(this.has(from, what) * 0.5));
    this.takes(p, from, { kind, what, n, why, more });
  }
  burnt(p) {
    return this.#burnt(p);
  }
  hungerOf(h) {
    return this.#hunger(h);
  }
  sees(e, not, often) {
    this.#seen(e, not, often);
  }
  // Out of this world, with whoever is not of it.
  leaves(h, what, n) {
    if (what !== 'coin')
      return FOOD.includes(what) ? this.#gone(h, what, n) : void (this.b.get(h).holds[what] -= n);
    this.b.get(h).holds.coin -= n;
    this.rest.coin -= n;
  }
  // Every theft goes this way. p: one of them, or the traveller (you). clue: the robbed had a good idea who it was.
  takes(p, from, { kind = 'theft', what, n, why = null, w = 3, seen = 0.4, clue = false, more } = {}) {
    const { b } = this;
    n = Math.min(n, Math.floor(this.has(from, what)));
    if (!(n > 0)) return null;
    if (this.tempt.on) more = { ...more, trace: this.tempt.trace(what, more?.key) };
    const e = b.tell(kind, {
      by: p,
      to: from,
      what,
      n,
      place: b.place(from),
      why: [why].filter(Boolean),
      w,
      more,
    });
    if (p === this.rest.you) this.leaves(from, what, n);
    else {
      b.take(from, this.home(p), what, n);
      this.hear(p, e);
    }
    this.#seen(e, [p, ...b.members(from)], seen);
    this.tempt.leaves(e);
    // It is missed. By whom it was taken they can only guess: somebody poor, whom they do not like.
    const head = this.head(from),
      poor = q => (this.lasts(this.home(q)) < 4 ? 0.35 : 0) - this.feel(head, q) + 0.2 * this.chance('guess'),
      guess = this.grown()
        .filter(q => this.home(q) !== from && b.place(q) === b.place(from) && this.home(q))
        .sort((x, y) => poor(y) - poor(x) || id(x, y))[0],
      bold = guess && poor(guess) > 0.35;
    for (const q of b.members(from))
      if (this.age(q) > 8)
        this.hear(q, e, clue ? { how: 'worked out', sure: 0.6 } : { how: 'worked out', sure: 0.35, as: { by: bold ? guess : null } }); // prettier-ignore
    return e;
  }

  // Paying back, when there is enough for it.
  #settleUp(p, want) {
    const { b } = this,
      h = this.home(p),
      d = b.w.debts.find(
        x => x.end === null && x.why === want.why && now(x.owes) === h && now(x.owed) === want.of,
      );
    if (!d || !want.of || !b.is(want.of) || !b.members(want.of).length) return false;
    const left = d.n - d.paid,
      what = d.what,
      spare =
        what === 'coin' ? this.has(h, 'coin') - this.mouths(h) * 6 : this.has(h, what) - this.mouths(h) * 8;
    if (spare >= left) {
      if (d.kind !== 'goods') b.take(h, want.of, what, left);
      const e = b.pay(d.id, left, { by: h, to: want.of, w: 1 });
      this.hear(p, e);
      const to = this.head(want.of);
      if (to) {
        this.hear(to, e);
        this.shift(to, p, 0.08, e, 0.12);
        this.trips.push({ who: p, to: want.of });
      }
      return true;
    }
    if (b.day - d.day > 90 && !this.rest.settled['late ' + d.id]) {
      this.rest.settled['late ' + d.id] = b.day;
      const to = this.head(want.of),
        soft = this.feel(to, p) + 0.4 * this.temper(to).kind - 0.4 * this.temper(to).greedy > 0.45,
        e = b.tell(soft ? 'forgave' : 'defaulted', {
          by: soft ? to : p,
          to: soft ? p : to,
          what,
          n: left,
          place: b.place(p),
          why: [d.why].filter(Boolean),
          w: 2,
        });
      for (const q of [p, to]) this.hear(q, e);
      if (soft) b.forgive(d.id, 'forgiven', e);
      return true;
    }
    return false;
  }

  // Something wrong was done, as far as p knows, and by whom they think.
  #justice(p, want) {
    const { b, rest } = this,
      k = b.knows(p, want.why);
    if (!k || !this.#waited('justice ' + p, 6)) return false;
    const d = this.believed(k),
      who = d.by,
      t = this.temper(p),
      f = this.feel(p, who),
      judge = this.judge(p),
      // report: where more goes on between them (more.js), one goes to the leader for what touches one's own, and seldom for a small matter (grave)
      ways = [
        ['forgive', 0.45 * t.kind + 0.6 * f + 0.1 + 0.15 * this.feasts.glad(b.place(p))],
        ['report', judge && judge !== who && judge !== p && REPORT.includes(d.kind) ? 0.35 * t.dutiful + 0.35 * this.trust(p, judge) + 0.25 * k.sure - (rest.slots ? 0.05 + 0.35 * (1 - this.hurt(p, d)) : 0.1) + 1.2 * (this.grave(d) - 0.6) : -1], // prettier-ignore
        ['confront', 0.5 * t.bold + 0.15 * t.open + 0.15 * k.sure - 0.1],
        ['hush', who !== rest.you && !this.victim(d)?.includes?.(p) && !Object.keys(rest.tried ?? {}).some(x => x.startsWith(this.root(k.of) + ' ')) && this.has(this.home(who) ?? this.home(p), 'coin') > 30 && !PETTY.includes(d.kind) ? 0.65 * t.greedy + 0.3 * t.bold - 0.55 * t.dutiful - 0.4 * f - 0.05 : -1], // prettier-ignore
        ['back', d.kind !== 'waived' && this.home(who) && b.place(who) === b.place(p) ? 0.5 * t.bold + 0.35 * t.greedy - 0.6 * t.dutiful - 0.5 * f - 0.15 : -1], // prettier-ignore
      ].map(([w, v]) => [w, v + 0.15 * this.chance('ways')]);
    return this.#deals(p, k, who, ways.sort((x, y) => y[1] - x[1])[0][0]);
  }
  #deals(p, k, who, way) {
    const { b, rest } = this,
      d = this.believed(k),
      t = this.temper(p),
      f = this.feel(p, who),
      judge = this.judge(p),
      home = this.home(who);
    rest.settled[p + ' ' + this.root(k.of)] = b.day;
    if (home) this.trips.push({ who: p, to: way === 'report' ? this.home(judge) : home });
    if (way === 'report') this.#bring(p, k, who);
    else if (way === 'forgive') {
      // what was done to somebody else is not theirs to forgive: they let it be, and nobody hears of it
      const e = this.hurt(p, d) < 1 ? k.of : b.tell('forgave', { by: p, to: who, place: b.place(p), why: [k.of], w: 1 }); // prettier-ignore
      if (e !== k.of) this.hear(p, e);
      if (f > 0) this.shift(p, who, 0.15, e);
    } else if (way === 'hush') this.#hush(p, k, who);
    else if (way === 'back')
      this.#stole(p, home, k.of, 'tookback', { because: { anger: -f, duty: t.dutiful } });
    else {
      const right = b.get(k.of).by === who,
        e = b.tell('quarrel', {
          by: p,
          to: who,
          place: b.place(p),
          why: [k.of],
          w: 2,
          more: right ? undefined : { mistaken: true },
        });
      for (const q of [p, who]) this.hear(q, e);
      if (!right && this.feel(who, p) > 0.1 && t.kind > 0.4) {
        // Somebody one likes says it was not them, and is believed.
        k.as = { by: null };
        this.shift(p, who, 0.2, e);
      } else {
        this.shift(p, who, -0.1, e);
        this.shift(who, p, right ? -0.2 : -0.35, e, -0.1);
        if (
          right &&
          d.kind !== 'waived' &&
          this.temper(who).dutiful + this.feel(who, p) > 0.7 &&
          this.has(home ?? this.home(p), 'coin') > 10 &&
          this.home(p) !== home &&
          home
        ) {
          const n = Math.min(this.has(home, 'coin') - 5, Math.max(3, Math.round((b.get(k.of).n ?? 5) * 1.0)));
          const back = b.tell('madegood', {
            by: who,
            to: p,
            what: 'coin',
            n,
            place: b.place(p),
            why: [e],
            w: 1,
          });
          b.take(home, this.home(p), 'coin', n);
          for (const q of [p, who]) this.hear(q, back);
          this.shift(p, who, 0.2, back, 0.05);
        }
      }
      for (const q of this.grown())
        if (q !== p && q !== who && b.place(q) === b.place(p) && this.chance('seen') < 0.15)
          this.hear(q, e, { sure: 0.9 });
    }
    return true;
  }
  // Money for keeping quiet. What is known becomes worth something.
  #hush(p, k, who) {
    const { b } = this,
      home = this.home(who);
    if (!home || home === this.home(p)) return;
    const n = Math.min(25, Math.floor(this.has(home, 'coin') * 0.35)),
      pays =
        this.temper(who).bold < 0.75 &&
        !b.w.debts.some(d => d.kind === 'silence' && d.why === k.of) && // they pay once, not everybody
        b.get(k.of).by === who &&
        n > 2;
    const e = b.tell('hushed', {
      by: p,
      to: who,
      what: 'coin',
      n: pays ? n : 0,
      place: b.place(p),
      why: [k.of],
      w: 2,
    });
    for (const q of [p, who]) this.hear(q, e);
    if (!pays) return;
    b.take(home, this.home(p), 'coin', n);
    b.owe(p, who, null, 1, { kind: 'silence', why: k.of });
  }
  // Who hears a complaint: whoever leads where they live, or the town.
  judge() {
    return now(this.b.get(this.at.seat).held);
  }
  // Nobody is tried twice for the same thing. If it has been judged, or is about to be, whoever knows more of it only says so.
  #bring(p, k, who) {
    const { rest } = this,
      key = this.root(k.of) + ' ' + who;
    if ((rest.tried ??= {})[key]) this.tellTo(p, k, this.judge());
    else {
      rest.tried[key] = this.b.day;
      rest.cases.push(this.#accuse(p, this.judge(), k, who));
    }
  }
  #accuse(p, judge, k, who) {
    const { b } = this,
      e = b.tell('accused', { by: p, to: who, place: this.at.town, why: [k.of], w: 2 });
    for (const q of [p, judge]) this.hear(q, e);
    this.tellTo(p, k, judge);
    return { e, of: k.of, by: p, to: who, day: b.day };
  }

  #seek(p, want) {
    const { rest } = this,
      l = (rest.asks[want.of] ??= []);
    if (l.includes(p)) return false;
    l.push(p);
    this.trips.push({ who: p, to: this.home(this.judge() ?? p) ?? this.home(p) });
    return true;
  }
  #leave(p, want) {
    const { b } = this,
      h = this.home(p),
      to = b.place(h) === this.at.town ? this.at.village : this.at.town,
      kin = this.grown().filter(q => b.place(q) === to && this.home(q) !== h && this.kin.of(p, q)).sort((x, y) => this.feel(p, y) - this.feel(p, x) || id(x, y))[0]; // prettier-ignore
    if (this.lords?.bound(h) || !this.#waited('leave ' + h, 20)) return false; // whoever is a lord's does not choose where they live
    const e = b.tell('moved', {
      by: p,
      to: kin ?? null,
      who: b.members(h),
      place: to,
      why: [want.why].filter(Boolean),
      w: 2,
    });
    b.move(h, to, e, 'hunger');
    this.#roof(h, e);
    for (const q of this.people())
      if (b.place(q) === to || this.feel(q, p) > 0.3) this.hear(q, e, { sure: 0.95 });
    return true;
  }
  // A house to live in: an empty one of that place, or a new one, which the place owns.
  #roof(h, why) {
    const { b } = this,
      s = b.place(h);
    for (const t of b.w.things)
      if (t.kind === 'house' && t.live.some(x => x.until === null && x.who === h))
        b.leave(t.id, 'live', h, why);
    const empty =
      b.w.things.find(t => t.kind === 'house' && t.end === null && t.place === s && !now(t.live)) ??
      b.add('things', { kind: 'house', place: s, built: b.day, why });
    if (!now(empty.own)) b.pass(empty.id, 'own', s, why);
    b.join(empty.id, 'live', h, why);
  }

  // A household that goes to live where there are no houses, and one that comes to live among others.
  unhouse(h, why) {
    for (const t of this.b.w.things)
      if (t.kind === 'house' && t.live.some(x => x.until === null && x.who === h))
        this.b.leave(t.id, 'live', h, why);
  }
  house(h, why) {
    this.#roof(h, why);
  }
  // Somebody has left it: if nobody is there any more it is closed, and children are not left alone in it.
  emptied(h, heir, why) {
    if (!this.b.members(h).length) this.b.close(h, heir, why);
    else this.#orphans(h, why);
  }
  // Somebody leaves both places for good: to live in the wild, out of shame, because they are afraid. Small children never stay behind alone.
  mayGo(p) {
    const { b } = this;
    if (!b.is(p) || !this.home(p) || this.age(p) < 16 || p === this.rest.you) return false;
    const h = this.home(p);
    return this.rest.homes.includes(h) && !this.kin.children(p).some(c => b.is(c) && this.age(c) < 14 && this.home(c) === h) && (b.members(h).length === 1 || b.members(h).some(q => q !== p && this.age(q) >= 16)); // prettier-ignore
  }
  goesOff(p, what, why = []) {
    if (!this.mayGo(p)) return null;
    const { b } = this,
      h = this.home(p),
      place = b.place(p),
      alone = b.members(h).length === 1,
      coin = Math.floor(this.has(h, 'coin') / (alone ? 1 : 2 * b.members(h).length)),
      e = b.tell('wentoff', { by: p, place, what, why, n: coin, w: 3 }),
      post = this.job(p);
    if (post) b.pass(post.id, 'held', null, e);
    b.get(p).wants = [];
    for (const q of this.people()) if (q !== p && b.place(q) === place) this.hear(q, e);
    if (coin) this.leaves(h, 'coin', coin);
    if (alone) for (const [k, n] of Object.entries({ ...b.get(h).holds })) if (k === 'coin' || FOOD.includes(k)) this.leaves(h, k, n); // prettier-ignore
    b.settle(p, null, e, 'left');
    this.emptied(h, null, e);
    return e;
  }
  // Somebody who went off (goesOff) is back. To whoever they are married to, if the two can still bear each other; to a parent, a grown child, a brother or a
  // sister who has room and would have them; or else under a roof of their own, and begin again. Whoever lives there now keeps what was theirs.
  comesHome(p, place, coin = 0, why = []) {
    const { b, kin } = this;
    if (!b.is(p) || this.home(p)) return null;
    const near = [kin.wed(p), ...kin.parents(p), ...kin.children(p).filter(q => this.age(q) >= 18), ...this.people().filter(q => kin.blood(p, q)?.word.match(/^(brother|sister)$/))], // prettier-ignore
      door = near.find(q => q && q !== p && b.is(q) && this.home(q) && !this.rest.wild.includes(b.place(q)) && b.members(this.home(q)).length < 9 && this.feel(q, p) > -0.35), // prettier-ignore
      e = b.tell('backagain', { by: p, to: door ?? null, place: door ? b.place(door) : place, why, w: 3 });
    let h = door && this.home(door);
    if (!h) {
      h = b.household({ line: b.get(p).line, folk: b.get(p).folk, trade: 'farmer' }, place, e, 'came home');
      this.rest.homes.push(h);
      this.house(h, e);
      this.brings(h, 'bread', 4); // somebody always does
    }
    b.settle(p, h, e, 'came home');
    if (coin >= 1) this.brings(h, 'coin', Math.floor(coin));
    for (const q of this.people()) if (b.place(q) === b.place(h)) this.hear(q, e);
    return e;
  }
  // Into this world, with whoever comes from outside it.
  brings(h, what, n) {
    const { holds } = this.b.get(h);
    holds[what] = (holds[what] ?? 0) + n;
    if (what === 'coin') this.rest.coin += n;
    else if (FOOD.includes(what)) this.rest.sums.given += n;
  }

  // ---- courting. Liking grows with every meeting, and not between everybody.
  fits(p, q) {
    const x = this.b.get(p),
      y = this.b.get(q);
    return x.sex !== y.sex && !now(x.wed) && !now(y.wed) && this.age(p) >= 17 && this.age(q) >= 17 && this.age(q) < 48 && Math.abs(this.age(p) - this.age(q)) < 12 && !(this.kin.blood(p, q)?.near >= 0.25) && this.home(p) !== this.home(q) && !this.apart(p) && !this.apart(q); // prettier-ignore
  }
  visits(p, q) {
    return this.#calls(p, q);
  }
  weds(p, q, tell) {
    return this.#weds(p, q, tell);
  }
  #court(p) {
    if (this.suitors?.r) return this.suitors.courts(p); // where a no and a rival leave something behind (suitors.js)
    const { b } = this,
      q = this.grown().filter(x => this.fits(p, x)).sort((x, y) => this.feel(p, y) - this.feel(p, x) || id(x, y))[0]; // prettier-ignore
    if (!q || b.get(q).ill || !this.#waited('court ' + p, 4)) return false;
    this.#calls(p, q);
    if (this.feel(p, q) < 0.5 || this.feel(q, p) < 0.45) return true;
    return this.#weds(p, q);
  }
  #calls(p, q) {
    this.trips.push({ who: p, to: this.home(q) });
    this.#meet(p, q);
    // Whether they take to each other is settled between the two of them, for good.
    const spark = (((+p.slice(1) + +q.slice(1)) * 7919) % 97) / 97;
    this.shift(p, q, 0.05 * spark);
    this.shift(q, p, 0.09 * spark - 0.015);
    return spark;
  }
  #weds(p, q, tell = null) {
    const { b } = this,
      e = b.marry(p, q, { w: 3, ...tell });
    const homes = [this.home(p), this.home(q)],
      room = h =>
        this.poor.is(h)
          ? -0.5
          : b.members(h).length < 7
            ? this.lasts(h) / 60 + this.has(h, 'coin') / 200 + 0.3 + (this.learning.keeps(h, p, q) ? 0.6 : 0)
            : -1,
      into = homes.sort((x, y) => room(y) - room(x) || id(x, y))[0];
    if (room(into) < 0 || (b.members(homes[0]).length > 3 && b.members(homes[1]).length > 3)) {
      const from = this.home(p),
        h = b.household(
          {
            line: b.get(p).line,
            folk: b.get(p).folk,
            from,
            trade: this.learning.lives(p, q, b.get(from).trade),
          },
          b.place(into),
          e,
          'wed',
        );
      this.rest.homes.push(h);
      for (const x of [p, q]) {
        const was = this.home(x),
          coin = Math.floor(this.has(was, 'coin') / Math.max(2, b.members(was).length)),
          grain = Math.floor(this.has(was, 'grain') / Math.max(1, b.members(was).length));
        if (coin) b.take(was, h, 'coin', coin);
        if (grain) b.take(was, h, 'grain', grain);
        this.#goes(x, h, e);
      }
      this.#roof(h, e);
    } else this.#goes(this.home(p) === into ? q : p, into, e);
    for (const x of this.people())
      if (this.age(x) > 6 && (b.place(x) === b.place(p) || this.feel(x, p) > 0.2 || this.feel(x, q) > 0.2))
        this.hear(x, e, { sure: 1 });
    for (const [x, y] of [[p, q], [q, p]]) for (const z of this.grown()) if (z !== x && this.home(z) === this.home(x)) this.shift(z, y, 0.05, e); // prettier-ignore
    return true;
  }
  #goes(p, h, why) {
    const { b } = this,
      was = this.home(p);
    const kids = this.kin.children(p).filter(q => b.is(q) && this.home(q) === was && this.age(q) < 14);
    for (const x of [p, ...kids]) b.settle(x, h, why, 'wed');
    if (!b.members(was).length) b.close(was, h, why);
    else this.#orphans(was, why);
  }

  // Words were said, and some weeks have passed. Whoever is kind or misses the other goes over and holds out a hand; it is not always taken.
  #makeUp(p) {
    const { b, rest } = this;
    if (this.chance('making up') > (0.04 + 0.08 * this.temper(p).kind) * (1 + this.feasts.glad(b.place(p))))
      return false;
    const e = b.w.events.findLast(
      x =>
        x.kind === 'quarrel' &&
        (x.by === p || x.to === p) &&
        b.day - x.day > 16 &&
        b.day - (rest.settled['made up ' + x.id] ?? -99) > 48, // a hand that was not taken may be held out once more
    );
    const q = e && (e.by === p ? e.to : e.by);
    if (!q || !b.is(q) || !this.home(q) || this.feel(p, q) > 0.35 || this.feel(p, q) < -0.55) return false;
    if (this.feel(p, q) + 0.5 * this.temper(p).kind + 0.2 * this.temper(p).open < 0.05) return false;
    this.#reaches(p, q, e);
    return true;
  }
  #reaches(p, q, e) {
    const { b, rest } = this,
      taken = this.feel(q, p) + 0.6 * this.temper(q).kind > -0.2,
      x = b.tell(taken ? 'madeup' : 'turnedaway', { by: taken ? p : q, to: taken ? q : p, place: b.place(q), why: [e.id], w: 1 }); // prettier-ignore
    rest.settled['made up ' + e.id] = taken ? 1e9 : b.day;
    for (const y of [p, q]) this.hear(y, x);
    this.trips.push({ who: p, to: this.home(q) });
    if (taken)
      for (const [y, z] of [[p, q], [q, p]]) this.shift(y, z, Math.max(0.15, -0.6 * (this.tie(y, z)?.v ?? 0)), x, 0.08); // prettier-ignore
    else this.shift(p, q, -0.1, x);
    return taken;
  }

  // On an ordinary day, some who can give back a good turn do.
  #goodTurn(p) {
    const { b } = this;
    if (this.chance('turns') > 0.03) return;
    const mine = [p, this.head(this.home(p)) === p ? this.home(p) : null];
    const d = b.w.debts.find(
      x =>
        x.kind === 'favour' &&
        x.end === null &&
        mine.includes(now(x.owes)) &&
        b.day - x.day > 15 &&
        now(x.owed) &&
        b.is(now(x.owed)),
    );
    if (!d) return;
    const to_ = now(d.owed),
      q = to_[0] === 'h' ? this.head(to_) : to_,
      h = this.home(p),
      to = this.home(q),
      what = ['bread', 'meat', 'flour', 'grain'].find(k => this.has(h, k) > this.mouths(h) * 4 + 6);
    if (!what || !to || to === h || this.temper(p).dutiful + this.feel(p, q) < 0.5) return;
    const e = b.tell('returned', {
      by: p,
      to: q,
      what,
      n: 6,
      place: b.place(q),
      why: [d.why].filter(Boolean),
      w: 1,
    });
    b.take(h, to, what, 6);
    b.forgive(d.id, 'returned', e);
    for (const x of [p, q]) this.hear(x, e);
    this.trips.push({ who: p, to });
  }

  // ---- talk. This is the only way anything gets about.
  #talk() {
    const { b } = this,
      l = this.grown(),
      at = new Map(l.map(p => [p, [p, this.home(p), b.place(p), b.get(p).ill]]));
    for (const p of l) {
      if (p === this.rest.you) continue; // they speak for themselves
      if (b.get(p).ill && this.chance('talk') < 0.7) continue;
      // where they live and who is ill does not change while they talk, so it is looked up once
      const [, home, place] = at.get(p),
        roof = [],
        near = [];
      for (const [q, h, s, ill] of at.values())
        if (h === home) q !== p && roof.push(q);
        else if (s === place && !ill) near.push(q);
      if (roof.length) this.#meet(p, roof[Math.floor(this.chance('talk') * roof.length)]);
      if (near.length && this.chance('talk') < 0.35 + 0.4 * this.temper(p).open) {
        const some = [0, 1, 2].map(() => near[Math.floor(this.chance('talk') * near.length)]).sort((x, y) => this.feel(p, y) - this.feel(p, x) || id(x, y)); // prettier-ignore
        if (this.feel(p, some[0]) > -0.3) {
          this.#meet(p, some[0]);
          this.trips.push({ who: p, to: this.home(some[0]) });
        }
      }
    }
  }
  // An evening of it, for whoever runs other people than these by the same rules (hinterland/js/street/stories.js).
  talks() {
    this.#talk();
  }
  #meet(p, q) {
    if (!p || !q || p === q) return;
    const f = this.feel(p, q);
    if (this.tie(p, q)?.v < 0.3) this.shift(p, q, 0.004 * (this.temper(q).kind + 0.5));
    if (f > -0.4 && p !== this.rest.you) this.#gossip(p, q);
    if (this.feel(q, p) > -0.4 && q !== this.rest.you) this.#gossip(q, p);
  }
  // The one thing most worth telling them.
  #gossip(p, q) {
    const { b } = this;
    let best = null,
      most = 0.08;
    for (const k of this.#mine(p)) {
      const old = b.day - k.day,
        ev = b.get(k.of);
      if (old > 40 || ev.w < 1 || k.how === 'heard' || ev.kind === 'harvest') continue;
      const theirs = b.knows(q, k.of);
      if (theirs && theirs.sure >= k.sure * 0.7) continue;
      const d = this.believed(k),
        near = [d.by, d.to, ...d.who].some(x => x && x[0] === 'p' && this.feel(q, x) > 0.3) ? 0.3 : 0,
        v = (Math.abs(DEEDS[d.kind] ?? 0.2) + near + ev.w * 0.1) * (1 - old / 45) * k.sure;
      if (v > most && !this.silent(p, k, q)) [best, most] = [k, v];
    }
    if (best && this.chance('gossip') < 0.25 + 0.6 * this.temper(p).open) this.tellTo(p, best, q);
  }

  // ---- those with a post: counting, hearing complaints, giving posts away
  #office() {
    const { b, rest } = this;
    if (b.day - rest.gate.from >= 12) this.#count();
    // Whoever is playing is given a few days to come by themselves (law.js).
    const wait = x => (this.law.on && x.to === rest.you ? 6 : 2),
      due = rest.cases.filter(x => b.day - x.day >= wait(x));
    rest.cases = rest.cases.filter(x => b.day - x.day < wait(x));
    for (const x of due) this.#hearing(x);
    for (const o of this.posts()) {
      if (now(o.held)) continue;
      const empty = b.day - (o.held.at(-1)?.until ?? o.since);
      if (empty >= 5) this.#appoint(o);
    }
  }
  #count() {
    const { b, rest } = this,
      { town } = this.at,
      { due, got, from } = rest.gate,
      captain = this.holder('captain of the gate')[0];
    rest.gate = { due: 0, got: 0, from: b.day };
    rest.watch = Math.max(0, (rest.watch ?? 0) - 0.05);
    if (!captain || b.get(captain).ill || due < 8 || got / due > 0.82) return;
    const really = b.w.events.filter(e => e.day >= from && e.kind === 'waived').map(e => e.id),
      e = b.tell('missing', { by: captain, place: town, what: 'coin', n: due - got, why: really, w: 2 });
    this.hear(captain, e);
    if (really.some(x => b.get(x).by === captain)) return; // they know well enough
    rest.watch = Math.min(0.4, (rest.watch ?? 0) + 0.15);
    // They ask those they can trust. Whoever knows something may say it, or may not.
    const asked = this.grown().filter(p => p !== captain && b.place(p) === town).sort((x, y) => this.trust(captain, y) - this.trust(captain, x) || id(x, y)).slice(0, 7); // prettier-ignore
    for (const p of asked)
      for (const k of this.#mine(p))
        if (really.includes(k.of) && !this.silent(p, k, captain)) this.tellTo(p, k, captain);
    const k = this.#mine(captain).filter(x => really.includes(x.of) && this.believed(x).by && this.believed(x).by !== captain).sort((x, y) => y.sure - x.sure)[0]; // prettier-ignore
    if (!k || k.sure < 0.3) return;
    const who = this.believed(k).by,
      soft = this.feel(captain, who) - 0.5 * this.temper(captain).dutiful;
    if (soft > 0.15) {
      const x = b.tell('lookedaway', {
        by: captain,
        to: who,
        place: town,
        why: [e, k.of],
        w: 2,
        more: { because: { tie: this.feel(captain, who), duty: this.temper(captain).dutiful } },
      });
      this.hear(captain, x);
      this.hear(who, x);
    } else if (this.judge() && this.judge() !== captain) this.#bring(captain, k, who);
  }
  // What whoever is played does, exactly as anybody else here does it (js/life/villager.js). Each says how it went.
  // q gives food, or doesn't: 'refused', 'lent', 'helped', 'returned', or null where they have none to give
  begs(q) {
    const n = this.b.w.events.length,
      p = this.you;
    this.#begs(p, q, { why: this.#hunger(this.home(p)) });
    return this.b.w.events.slice(n).find(e => e.to === p && e.by === q)?.kind ?? null;
  }
  // way: 'report', 'forgive', 'confront' or 'hush', for something they know of (k) and take somebody to have done
  deals(k, who, way) {
    const n = this.b.w.events.length;
    this.#deals(this.you, k, who, way);
    return this.b.w.events.slice(n);
  }
  // An evening with somebody they could marry: how well it went, from 0 to 1.
  calls(q) {
    return this.#calls(this.you, q);
  }
  proposes(q) {
    const p = this.you;
    if (!this.fits(p, q)) return false;
    if (this.feel(q, p) >= 0.45) return this.#weds(p, q);
    this.shift(q, p, -0.06);
    return false;
  }
  reaches(q, e) {
    return this.#reaches(this.you, q, e);
  }
  // One of them goes to another to make peace, after `e`; or sends somebody, who says it in their name.
  patches(p, q, e) {
    return this.#reaches(p, q, this.b.get(e));
  }
  // Words between two of them, over what one did to the other, in front of whoever stands there.
  rows(p, q, why = null) {
    const { b } = this,
      e = b.tell('quarrel', { by: p, to: q, place: b.place(p), why: [why].filter(Boolean), w: 1 });
    for (const x of [p, q]) this.hear(x, e);
    this.shift(p, q, -0.1, e);
    this.shift(q, p, -0.15, e, -0.05);
    for (const x of this.grown())
      if (x !== p && x !== q && b.place(x) === b.place(p) && this.chance('seen') < 0.15) this.hear(x, e, { sure: 0.9 }); // prettier-ignore
    return e;
  }
  // What q would want for keeping quiet about k, which `who` did; and q has been given it.
  price(who) {
    return Math.max(3, Math.min(25, Math.floor(this.has(this.home(who), 'coin') * 0.35)));
  }
  silences(q, k, who, n) {
    const { b } = this,
      e = b.tell('hushed', { by: q, to: who, what: 'coin', n, place: b.place(q), why: [k.of], w: 2 });
    for (const x of [q, who]) this.hear(x, e);
    b.take(this.home(who), this.home(q), 'coin', n);
    b.owe(q, who, null, 1, { kind: 'silence', why: k.of });
    this.rest.settled[q + ' ' + this.root(k.of)] = b.day;
    return e;
  }
  // Something out of one house for another that has little: from the traveller's own shelf.
  shares(q, what, n) {
    const { b, you } = this,
      e = b.tell('helped', { by: you, to: q, what, n, place: b.place(q), why: [this.#hunger(this.home(q))].filter(Boolean), w: 2 }); // prettier-ignore
    b.take(this.home(you), this.home(q), what, n);
    for (const x of [q, you]) this.hear(x, e);
    if (!this.kin.of(you, q) && !this.#open('favour', q, you)) b.owe(q, you, null, 1, { kind: 'favour', why: e }); // prettier-ignore
    return e;
  }
  asksPost(o) {
    return this.#seek(this.you, { of: o });
  }
  // What somebody owes them: as much as can be spared there, and rather to somebody they like. Says how much coin it came to.
  duns(q, d) {
    const { b, you } = this,
      h = this.home(q),
      left = d.n - d.paid,
      can = Math.max(0, this.has(h, 'coin') - this.mouths(h) * 3),
      will = this.temper(q).dutiful + 0.6 * this.feel(q, you) - 0.3 * this.temper(q).greedy > 0.15,
      n = will ? Math.min(left, can) : 0;
    this.shift(q, you, n ? -0.02 : -0.05);
    if (!n) return 0;
    this.leaves(h, 'coin', n);
    this.hear(q, b.pay(d.id, n, { by: h, to: now(d.owed), w: 1 }));
    return n;
  }
  // They say what they did themselves, and give back what it was worth.
  ownsUp(e, n) {
    const { b, you } = this,
      d = b.get(e),
      q = d.to[0] === 'h' ? this.head(d.to) : d.to;
    this.hear(q, e);
    const back = b.tell('madegood', { by: you, to: q, what: 'coin', n, place: b.place(q), why: [e], w: 1 });
    this.brings(this.home(q), 'coin', n);
    this.hear(q, back);
    this.shift(q, you, 0.2, back, 0.1);
    this.rest.settled[q + ' ' + this.root(e)] = b.day;
    return this.feel(q, you);
  }
  // For law.js: a complaint that is nobody's want, and whoever is playing coming to answer for one. plea: 'owned', 'denied', or nothing said.
  bring(p, k, who) {
    this.#bring(p, k, who);
  }
  answers(plea = null) {
    const x = this.law.charge,
      n = this.b.w.events.length;
    if (!x || !this.judge() || this.b.get(this.judge()).ill) return null;
    this.rest.cases = this.rest.cases.filter(y => y !== x);
    this.#hearing({ ...x, plea: plea ?? 'silent' });
    return this.b.w.events.slice(n).find(e => ['punished', 'spared', 'cleared'].includes(e.kind)) ?? null;
  }
  #hearing({ e, of, by, to, day, plea = null }) {
    const { b } = this,
      judge = this.judge(),
      { town } = this.at;
    if (!judge || !b.is(to) || !b.is(by)) return;
    if (b.w.events.findLast(x => x.kind === 'punished' && x.to === to)?.day === b.day) return; // it was all heard together
    if (judge === to || b.get(judge).ill) return;
    // Everybody who thinks they know who it was, and will say so. The accused has a say too.
    const heard = this.grown().filter(p => p !== judge && p !== to).map(p => [p, b.knows(p, of)]).filter(([p, k]) => k && (this.plots?.claims(p, of) || !this.silent(p, k, judge))).slice(0, 8); // prettier-ignore
    let no = 1,
      other = 1;
    for (const [p, k] of heard) {
      const who = this.plots?.claims(p, of) ?? this.believed(k).by,
        weight = k.sure * (0.35 + 0.5 * this.trust(judge, p));
      if (who === to) no *= 1 - weight;
      else if (who) other *= 1 - weight * 0.8;
    }
    const owned = plea === 'owned',
      proof = owned ? 1 : cap((1 - no) * (0.4 + 0.6 * other), 0, 1),
      t = this.temper(judge),
      lean = this.feel(judge, to) - this.feel(judge, by) + this.repute(to),
      need = 0.42 + 0.45 * (lean + this.#owes(judge, to) - this.#owes(judge, by)) * (1.1 - t.dutiful),
      guilty = proof > need || owned,
      bent = !guilty && proof > 0.42,
      kind = guilty ? 'punished' : bent ? 'spared' : 'cleared',
      deed = b.get(of),
      victim = this.victim(deed),
      // It speaks for somebody that they say so themselves, and against them that they lied, or did not come.
      law = this.law.on && guilty ? this.law.finds(to, deed, judge, cap(lean + (owned ? 0.4 : plea === 'denied' ? -0.3 : to === this.rest.you && !plea ? -0.3 : 0), -1, 1)) : null, // prettier-ignore
      because = { proof, tie: this.feel(judge, to), duty: t.dutiful },
      more =
        kind === 'spared'
          ? { because, wronged: typeof victim === 'string' && victim[0] === 'p' ? victim : by }
          : {
              because,
              ...(law && { sentence: law.kind, ...(law.spared && { spared: law.spared }) }),
              ...(plea && { plea }),
            };
    let n = 0;
    const home = this.home(to);
    const fine = law ? law.fine : Math.max(6, Math.round((PRICE[deed.what] ?? 1) * (deed.n ?? 5) * 1.5));
    if (guilty) n = home ? Math.min(this.has(home, 'coin'), fine) : fine; // the stranger has no household, and owes it
    const v = b.tell(kind, {
      by: judge,
      to,
      who: heard.map(([p]) => p),
      what: guilty ? 'coin' : null,
      n: guilty ? n : null,
      place: town,
      why: [e],
      w: 3,
      more,
    });
    if (n && !home) {
      const h =
        victim?.[0] === 'h' && b.is(victim)
          ? victim
          : (law && victim?.[0] === 'p' && this.home(victim)) || this.home(by);
      b.owe(to, h, 'coin', n, { kind: 'money', why: v });
    } else if (n) {
      const gets = victim ? (victim[0] === 'h' ? victim : this.home(victim)) : null;
      b.take(home, gets && gets !== home && b.is(gets) && deed.kind !== 'waived' ? gets : town, 'coin', n);
    }
    for (const p of this.grown())
      if (b.place(p) === town || p === by || p === to) this.hear(p, v, { sure: 0.95 });
    if (guilty) {
      ((this.rest.burnt ??= {})[to] ??= []).push(b.day);
      // Everything they had done until today is judged with it.
      this.rest.cases = this.rest.cases.filter(x => x.to !== to);
      for (const x of b.w.events)
        if (x.by === to && (WRONG.includes(x.kind) || (law && (DEEDS[x.kind] ?? 0) < -0.1)))
          (this.rest.tried ??= {})[this.root(x.id) + ' ' + to] ??= b.day;
      this.shift(to, by, -0.35, v, -0.15);
      this.shift(to, judge, deed.by === to ? -0.2 : -0.5, v, -0.2);
      const post = this.job(to);
      if (post && post.id !== this.at.seat && WRONG.includes(deed.kind)) {
        const x = b.tell('dismissed', { by: judge, to, place: town, what: post.id, why: [v], w: 3 });
        b.pass(post.id, 'held', null, x);
        for (const p of this.grown()) if (b.place(p) === town) this.hear(p, x, { sure: 0.95 });
      }
      if (law) this.law.passes(to, law, v, deed);
    } else {
      this.shift(to, by, deed.by === to ? -0.2 : -0.4, v, -0.15);
      this.shift(by, judge, bent ? -0.35 : -0.12, v, -0.15);
      this.rest.settled[by + ' ' + this.root(of)] = day;
    }
  }
  #appoint(o) {
    const { b, rest } = this;
    if (o.what === 'leader') return this.#elect(o);
    const judge = this.judge();
    if (!judge || b.get(judge).ill) return;
    const asks = (rest.asks[o.id] ?? []).filter(p => b.is(p) && !this.job(p) && b.place(p) === o.of);
    if (!asks.length) return;
    const fit = p => 0.5 * this.temper(p).bold + 0.5 * this.temper(p).dutiful + (this.age(p) > 22 && this.age(p) < 50 ? 0.2 : 0) + (b.w.events.some(e => e.kind === 'dismissed' && e.to === p) ? -0.6 : 0), // prettier-ignore
      t = this.temper(judge),
      want = p =>
        fit(p) * (0.3 + t.dutiful) +
        this.feel(judge, p) * (1.2 - t.dutiful) +
        (this.#open('favour', judge, p) ? 0.3 : 0) +
        0.6 * this.#owes(judge, p) * (1.2 - t.dutiful) -
        0.55 * this.#burnt(p) + // everybody would remember why the post was empty
        this.repute(p),
      best = [...asks].sort((x, y) => want(y) - want(x) || id(x, y))[0],
      fair = [...asks].sort((x, y) => fit(y) - fit(x) || id(x, y))[0],
      bent = fair !== best && fit(fair) > fit(best) + 0.12,
      left = o.held.at(-1)?.end;
    const e = b.tell('appointed', {
      by: judge,
      to: best,
      who: asks,
      place: o.of,
      what: o.id,
      why: left ? [left] : [],
      w: 2,
      more: {
        because: { tie: this.feel(judge, best), fit: fit(best), duty: t.dutiful },
        ...(bent ? { before: fair } : {}),
      },
    });
    b.pass(o.id, 'held', best, e);
    delete rest.asks[o.id];
    for (const p of this.grown()) if (b.place(p) === o.of) this.hear(p, e, { sure: 0.95 });
    this.shift(best, judge, 0.2, e);
    if (bent) {
      const x = b.tell('slighted', { by: judge, to: fair, place: o.of, what: o.id, why: [e], w: 2 });
      this.hear(fair, x);
      this.hear(judge, x);
    }
  }
  // What people call somebody goes before them (legends/names.js, where it listens): below 0 if it is mockery. It counts when they are judged, or ask for something.
  repute(p) {
    if (!this.houses?.r) return 0;
    const l = (this.b.w.rest.legends?.names ?? []).filter(
      n => n.stuck !== null && n.end === null && (n.who === p || n.who === this.home(p)),
    );
    return cap(
      l.reduce((v, n) => v + (n.fond === null ? 0 : n.fond ? 0.08 : -0.1), 0),
      -0.2,
      0.2,
    );
  }
  // How much whoever decides needs somebody's good will, where wealth counts.
  #owes(judge, p) {
    return this.rest.sway ? this.sway.leans(judge, p) : 0;
  }
  // A new leader, as that people does it: a child of the last, the eldest, or whoever most are fond of.
  #elect(o) {
    const { b } = this,
      here = this.grown().filter(p => b.place(p) === o.of && this.age(p) >= 21 && !this.poor.is(p) && p !== this.rest.you),
      last = o.held.at(-1),
      rule = b.get(b.get(o.of).folk ?? 'f1').more?.rule ?? 'chosen',
      child = last && here.filter(p => this.kin.children(last.who).includes(p)).sort((x, y) => this.age(y) - this.age(x) || id(x, y))[0],
      votes = p => here.reduce((a, q) => a + (q === p ? 0 : this.feel(q, p) + this.#owes(q, p) + this.company.hold(q, p)), 0) + 0.5 * this.temper(p).bold + here.length * (this.repute(p) - 0.15 * (this.afar?.strange(p) ?? 0)),
      to = (rule === 'heir' && child) || [...here].sort((x, y) => (rule === 'elder' ? this.age(y) - this.age(x) : votes(y) - votes(x)) || id(x, y))[0]; // prettier-ignore
    if (!to) return;
    const post = this.job(to),
      e = b.tell('leader', {
        by: to,
        to: last?.who ?? null,
        place: o.of,
        what: child === to && rule === 'heir' ? 'heir' : rule === 'elder' ? 'elder' : 'chosen',
        why: last?.end ? [last.end] : [],
        w: 3,
      });
    if (post) b.pass(post.id, 'held', null, e);
    b.pass(o.id, 'held', to, e);
    for (const p of this.people()) if (this.age(p) > 8) this.hear(p, e, { sure: 1 });
  }

  // ---- rent, tax and what is bought besides food; and feelings wear off
  #month() {
    const { b, rest } = this,
      { town } = this.at;
    if (b.day % 8 === 0)
      for (const h of rest.homes) {
        if (!b.members(h).length) continue;
        const over = this.has(h, 'coin') - this.mouths(h) * 14;
        if (over > 8) b.take(h, town, 'coin', Math.floor(over * 0.22)); // cloth, pots, wood, a new axe
        const house = b.w.things.find(
            t => t.kind === 'house' && t.end === null && t.live.some(x => x.until === null && x.who === h),
          ),
          owner = house && now(house.own);
        if (owner && owner !== h && this.has(h, 'coin') > 12)
          b.take(h, owner[0] === 'p' ? (this.home(owner) ?? town) : owner, 'coin', 4);
      }
    if (b.day % 24 === 0) this.#fade();
    if (b.day % 48 === 13) this.#letgo();
    if (b.day % 24 === 0)
      for (const r of b.w.ties)
        if (r.a[0] === 'p' && !r.both)
          r.v =
            Math.round(r.v * (r.v < -0.6 ? 0.95 : r.v < 0 ? 0.85 : r.v > 0.6 ? 0.99 : 0.965) * 1000) / 1000 +
            0; // a grudge has to be fed. + 0: a saved world knows no -0
  }

  // Small things are forgotten within half a year, larger ones within two, unless they were somebody's own. What is for ever stays.
  // Small things of more than a year ago that nobody remembers and nothing goes back to are not kept: a village would grow for ever.
  #letgo() {
    const { b, rest } = this,
      n = b.letgo(e => e.w <= 1 && e.day > 0 && b.day - e.day > YEAR);
    // those who read on from where they stopped (all of them stopped later than that)
    for (const k of ['slots', 'faith', 'graves', 'omens', 'plots']) if (rest[k]?.seen >= n) rest[k].seen -= n;
  }
  #fade() {
    const { b } = this,
      open = new Set(b.w.debts.filter(d => d.end === null).map(d => d.why));
    this.forgets(k => {
      const e = b.get(k.of),
        old = b.day - k.day,
        mine = [e.by, e.to, ...e.who].includes(k.who);
      // Where people come and go (poor.js), what was settled between others is old news after a year: a wedding, a sentence, a toll let go.
      if (this.poor.on && !mine && old > YEAR && SETTLED.includes(e.kind) && !open.has(e.id)) return true;
      // What neighbours do for each other all day is soon old news, and for the two of them a season later.
      if (DAILY.includes(e.kind) && old > (mine ? YEAR / 2 : YEAR / 12) && !open.has(e.id)) return true;
      if (old > YEAR / 4 && FEASTED.includes(e.kind) && !open.has(e.id)) return true; // by then there is the next one
      if (e.w >= 3 || open.has(e.id) || k.day < 1) return !b.is(k.who) && old > 2 * YEAR;
      // Where there is more to talk about (faith.js), somebody else's cow or loan is forgotten within the year.
      if (this.faith.on && old > (e.w === 1 ? YEAR / 6 : YEAR / 2) && (DEEDS[e.kind] ?? 0) >= 0 && !mine)
        return true;
      // Where people carry what happened to them (marked.js), they have enough of their own, and let go of other people's quarrels within the year.
      if (this.marked.s && !mine && old > YEAR && e.w === 2) return true;
      return old > (e.w === 2 ? ([e.by, e.to].includes(k.who) ? 4 : 1) * 2 : 0.5) * YEAR;
    });
    // Where more people come and go (poor.js), what the dead and those who went on once felt is let go of.
    if (this.poor.on) {
      const gone = r => r.a[0] === 'p' && !r.both && r.a !== this.rest.you && !(b.is(r.a) && this.home(r.a));
      for (const r of b.w.ties) if (gone(r)) this.#ties.delete(r.a + ' ' + r.b);
      b.w.ties = b.w.ties.filter(r => !gone(r));
    }
  }
  // Those there still are, where some have been let go of.
  ties(l) {
    this.#ties = new Map(l.map(r => [r.a + ' ' + r.b, r]));
  }
  // What `gone` says yes to is no longer known by whoever knew it.
  forgets(gone) {
    this.b.forget(gone);
    this.#mind.clear();
    for (const k of this.b.w.knows) this.#mine(k.who).push(k);
  }

  // ---- from outside: a stranger who gives something, or says something
  // by: this.you, where they are to remember who it was.
  give(p, what, n, by = null) {
    const { b } = this,
      e = b.tell(by ? 'gave' : 'gift', { by, to: p, what, n, place: b.place(p), w: 2 });
    const { holds } = b.get(this.home(p));
    holds[what] = (holds[what] ?? 0) + n;
    if (what === 'coin') this.rest.coin += n;
    else this.rest.sums.given += n;
    this.hear(p, e);
    if (by && this.poor.on) {
      // Whoever is good to a child is well thought of at home; and whoever is good to those who have nothing, by some of those who see it.
      if (this.age(p) < 14)
        for (const q of b.members(this.home(p))) if (q !== p && this.age(q) >= 14) this.hear(q, e);
      if (this.poor.is(p) && what !== 'coin')
        this.poor.thanks(p, by, Math.min(n, 1.5 * this.mouths(this.home(p))), e);
      if (this.poor.is(p) || this.poor.orphan(p)) for (const q of this.grown()) if (b.place(q) === b.place(p) && this.chance('seen') < 0.25) this.hear(q, e, { sure: 0.9 }); // prettier-ignore
    }
    return e;
  }
  // Coin the stranger pays somebody for something that is in nobody's books.
  earns(p, n) {
    const { holds } = this.b.get(this.home(p));
    holds.coin = (holds.coin ?? 0) + n;
    this.rest.coin += n;
  }
  // The stranger as one of the people they know: they can be fond of them, owe them, and talk about them. Lives nowhere, and is nobody's child.
  get you() {
    return (this.rest.you ??= this.b.add('people', { name: 'the stranger' }).id);
  }
  // Something the stranger did to somebody. Whoever is in the same place may see it, and it gets about like anything else.
  did(kind, p, { n = null, what = null, w = 2, seen = 0.5 } = {}) {
    const { b, you } = this,
      e = b.tell(kind, { by: you, to: p, n, what, place: b.place(p), w });
    this.hear(p, e);
    for (const q of this.grown()) if (q !== p && b.place(q) === b.place(p) && this.chance('seen') < seen) this.hear(q, e, { sure: 0.9 }); // prettier-ignore
    return e;
  }
  // Coin the stranger borrows from a household, and brings back. What they have in hand is not in these books.
  lend(p, n) {
    const { b, you } = this,
      h = this.home(p);
    n = Math.min(n, this.has(h, 'coin'));
    if (!(n > 0)) return 0;
    const e = b.tell('lent', { by: p, to: you, what: 'coin', n, place: b.place(p), w: 1 });
    b.get(h).holds.coin -= n;
    this.rest.coin -= n;
    this.hear(p, e);
    b.owe(you, h, 'coin', n, { kind: 'money', why: e });
    return n;
  }
  owed(p) {
    const h = this.home(p),
      mine = [this.rest.you, this.home(this.rest.you)].filter(Boolean);
    return this.b.w.debts.filter(
      d => d.end === null && d.what === 'coin' && mine.includes(now(d.owes)) && now(d.owed) === h,
    );
  }
  repay(p, n) {
    const { b } = this,
      h = this.home(p);
    let paid = 0;
    for (const d of this.owed(p)) {
      const part = Math.min(n - paid, d.n - d.paid);
      if (!(part > 0)) break;
      const { holds } = b.get(h);
      holds.coin = (holds.coin ?? 0) + part;
      this.rest.coin += part;
      paid += part;
      this.hear(p, b.pay(d.id, part, { by: this.you, to: h, w: 1 }));
    }
    return paid;
  }
  // They have the stranger in, and share what there is with somebody hungry. Says whether the stranger has eaten.
  hosts(p, hungry = true) {
    const { b, you } = this,
      what = hungry && FOOD.find(k => this.has(this.home(p), k) >= 1),
      e = b.tell('hosted', { by: p, to: you, what: what || null, place: b.place(p), w: 1 });
    if (what) this.sell(p, what, 1, 0);
    this.hear(p, e);
    for (const q of b.members(this.home(p))) if (q !== p && this.age(q) >= 14) this.hear(q, e);
    return !!what;
  }
  // The stranger buys something from somebody's household, or takes it (coin 0). Says how much of it there was.
  sell(p, what, n, coin) {
    const h = this.home(p),
      { holds } = this.b.get(h);
    n = Math.min(n, holds[what] ?? 0);
    if (!(n > 0)) return 0;
    holds[what] -= n;
    if (!holds[what]) delete holds[what];
    if (FOOD.includes(what)) this.rest.sums.given -= n;
    if (coin) holds.coin = (holds.coin ?? 0) + coin;
    this.rest.coin += coin;
    return n;
  }
  // A stranger is believed as far as somebody is ready to believe strangers.
  say(p, e) {
    if (!this.b.knows(p, e)) this.hear(p, e, { how: 'heard from a stranger', sure: 0.65 });
  }
}
