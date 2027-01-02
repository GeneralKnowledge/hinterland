// Goes with dealings.js and slots.js, and lives in the game through more.js: how one small thing leads to another when nobody meant it to.
// Everything in it goes round one circle, and no part knows of any other:
//   something is no longer as it was  ->  it reaches somebody  ->  they think they know why  ->  they do something about it  ->  something is no longer as it was
// Each part is a table, and a line in it says only what a thing is. What it does with all the others follows. So a new thing, beast or weather is one line:
//   OBJECTS  what there is, whose, what it is like (for what can happen to it), and what it lets out once it is broken
//   CAUSES   what can happen, and to things of what kind
//   FLOWS    what comes out of a broken thing, whom it reaches, and what it does to them
//   REASONS  how somebody explains it to themselves. The true reason is one of them, and only for those who could know
//   ANSWERS  what one can do then. Each of them changes something again
// Whom they think it of is an event they believe wrongly (days.js), so grudges, justice, gossip and the truth coming out go on from there by themselves.
import { now } from '../record/form.js';
import { hash } from '../base/random.js';
import { DAILY, DEEDS, PETTY, WRONG } from './days.js';
import { SORRY } from './dealings.js';

const { max, min, floor, round } = Math,
  cap = (v, a = 0, b = 1) => min(b, max(a, v)),
  num = x => +x.slice(1),
  id = (x, y) => num(x) - num(y),
  YEAR = 96;

// of: 'house' every house has one, 'some' one in three, a trade: whoever has it, 'all': it belongs to everybody.
export const OBJECTS = {
  roof: { of: 'house', is: ['high', 'straw', 'old'], lets: 'water', hand: 'thatching' },
  chimney: { of: 'house', is: ['high', 'stone', 'hollow'], lets: 'smoke', hand: 'building' },
  'garden gate': { of: 'house', is: ['loose', 'wood'], lets: 'beasts', hand: 'carpentry' },
  'garden wall': { of: 'some', is: ['stone', 'low'], lets: 'beasts', hand: 'building' },
  ladder: { of: 'some', is: ['wood', 'old'], lets: 'a fall', hand: 'carpentry', quiet: true },
  ditch: { of: 'some', is: ['earth', 'low'], lets: 'water', hand: 'digging', on: true },
  'the well rope': {
    of: 'all',
    instead: 'pails on hooks',
    is: ['loose', 'old', 'wet'],
    lets: 'want',
    hand: 'carrying',
  },
  'the footbridge': {
    of: 'all',
    instead: 'a plank',
    is: ['wood', 'wet', 'way'],
    lets: 'delay',
    hand: 'carpentry',
  },
  'the lane': {
    of: 'all',
    instead: 'a way round, through somebody’s garden',
    is: ['earth', 'way', 'low'],
    lets: 'delay',
    hand: 'digging',
  },
  'the milestone': {
    of: 'all',
    instead: 'a heap of stones',
    is: ['loose', 'stone', 'way'],
    lets: 'delay',
    hand: 'digging',
    quiet: true,
  },
  'the bell': {
    of: 'all',
    instead: 'somebody who goes round and shouts',
    is: ['high', 'loose'],
    lets: 'delay',
    hand: 'building',
  },
  bushel: { of: 'miller', is: ['wood', 'old'], lets: 'short measure', hand: 'carpentry', quiet: true },
  keg: { of: 'innkeeper', is: ['wood', 'old', 'wet'], lets: 'short measure', hand: 'carpentry', quiet: true },
  oven: { of: 'baker', is: ['stone', 'hollow'], lets: 'smoke', hand: 'building' },
  // Added afterwards, a line each, from what two lists of invented events were about. Nothing else had to change for them.
  door: { of: 'house', is: ['wood', 'old'], lets: 'delay', hand: 'carpentry', quiet: true },
  cellar: { of: 'some', is: ['low', 'stone'], lets: 'water', hand: 'building' },
  'hen-house': { of: 'some', is: ['wood', 'loose'], lets: 'beasts', hand: 'carpentry' },
  hive: { of: 'some', is: ['hollow', 'straw'], lets: 'beasts', hand: 'carrying' },
  'the ferry': { of: 'all', instead: 'a raft', is: ['wood', 'wet', 'way'], lets: 'delay', hand: 'carpentry' },
  'the signpost': {
    of: 'all',
    instead: 'a rag on a branch',
    is: ['wood', 'way', 'old'],
    lets: 'delay',
    hand: 'carpentry',
    quiet: true,
  },
  'the boundary stone': { of: 'some', is: ['loose', 'stone', 'low'], lets: 'less land', hand: 'digging' },
  'the toll roll': { of: 'all', is: ['written'], lets: 'a wrong reckoning', hand: 'writing', quiet: true },
  'a loose slate': { of: 'some', is: ['high', 'stone'], lets: 'noise', hand: 'thatching' },
};
// hits: things that are like this. often: a day. who: somebody did it, and may know. when: which part of the year.
export const CAUSES = {
  age: { hits: ['old'], often: 0.02 },
  'a storm': { hits: ['high'], often: 0.02, many: 2, when: [0.15, 0.6], wet: true },
  frost: { hits: ['wet', 'stone'], often: 0.03, when: [0.3, 0.6] },
  rain: { hits: ['earth', 'low'], often: 0.03, when: [0.1, 0.8], wet: true },
  'a goat': { hits: ['straw', 'low'], often: 0.012, beast: true },
  'a crow': { hits: ['hollow'], often: 0.012, beast: true, brings: true },
  'a child': { hits: ['loose', 'low'], often: 0.03, who: q => q < 14 },
  'a cart': { hits: ['way', 'wood'], often: 0.015, who: q => q > 15 },
  'a slip of the pen': { hits: ['written'], often: 0.02, who: q => q > 17 },
  haste: { hits: ['wood', 'stone', 'straw'], often: 0, who: q => q > 13 }, // only what was badly mended
};
// to: whom it reaches. use: what somebody with an eye for it makes of it. instead: something else can stand in for the thing meanwhile (an object says what)
export const FLOWS = {
  water: { to: 'below', does: 'spoils', use: 'ducks on the water' },
  smoke: { to: 'downwind', does: 'annoys', use: 'fish hung up in the smoke' },
  beasts: { to: 'next', does: 'spoils', use: 'the beast itself, which has got used to it' },
  'a fall': { to: 'own', does: 'hurts' },
  want: { to: 'all', does: 'annoys', instead: true },
  delay: { to: 'passing', does: 'keeps', use: 'a bed for whoever is late', instead: true },
  noise: { to: 'downwind', does: 'annoys' },
  'less land': { to: 'next', does: 'spoils' },
  'a wrong reckoning': { to: 'buyers', does: 'takes' },
  'short measure': { to: 'buyers', does: 'takes' },
};
// A thing that gives way is nobody's fault. That somebody did it (`damaged`) is what one may believe, and now and then it is so.
Object.assign(DEEDS, {
  damaged: -0.28,
  turnedaside: -0.2,

  mendedit: 0.15,
  setrule: 0,
  madeuse: 0,
});
// What it did to a neighbour, what they made of it and who mended it is old news within weeks, and for those it happened to within a season.
DAILY.push(
  'reached',
  'thoughtit',
  'spokeofit',
  'keptquiet',
  'mendedit',
  'madeuse',
  'madedo',
  'cametoolate',
  'leftsomething',
);
for (const k of ['damaged', 'turnedaside']) {
  WRONG.push(k);
  PETTY.push(k);
  SORRY[k] = 9;
}

export class Ripples {
  constructor(L, D, S = null) {
    Object.assign(this, { L, b: L.b, D, S });
    this.objects = OBJECTS;
  }
  // extra: more lines for OBJECTS, for this world only; less: which are left out; often: how often something gives way, 1 is as the trial was
  begin({ extra = {}, less = [], often = 1 } = {}) {
    const { L, b } = this;
    L.rest.ripples = { extra, less, often, bad: [], use: [], shy: {}, lost: [], n: 0, weak: {} };
    this.homes = null;
  }
  get r() {
    return this.L.rest?.ripples;
  }
  o(kind) {
    return this.r.extra[kind] ?? OBJECTS[kind];
  }
  c(of) {
    return this.L.chance('ripples ' + of);
  }
  #one(l, of) {
    return l[floor(this.c(of) * l.length)];
  }
  #best(l, of, wide = 0.25) {
    return l.filter(Boolean).map(([v, ...w]) => [v + wide * this.c(of), ...w]).sort((x, y) => y[0] - x[0])[0]; // prettier-ignore
  }
  #who(x) {
    return x?.[0] === 'h' ? this.L.head(x) : x;
  }
  #tell(kind, o, ...hears) {
    const e = this.b.tell(kind, { place: o.place ?? this.b.place(o.by ?? o.to), w: 1, ...o });
    for (const p of new Set(hears.flat())) if (p && this.b.is(p) && this.L.age(p) > 5) this.L.hear(p, e);
    return e;
  }
  #houses(place) {
    const { L, b } = this;
    return L.rest.homes.filter(h => b.is(h) && b.place(h) === place && b.members(h).length);
  }
  // Who lives beside whom, and which way the ground falls: as the houses stand in a row, for good.
  #beside(h, way) {
    const l = this.#houses(this.b.place(h)).sort(id),
      i = l.indexOf(h),
      d = way === 'downwind' ? -1 : 1;
    return l.length > 1 ? l[(i + d + l.length) % l.length] : null;
  }
  #has(h, kind) {
    const { of } = this.o(kind),
      { trade, doorless } = this.b.get(h);
    if (doorless) return false; // whoever has no house has nothing of one
    return of === 'house' || of === trade || (of === 'some' && hash(num(h), kind.length * 7 + kind.charCodeAt(1), 4301) < 0.34); // prettier-ignore
  }
  #near(p, from = 14) {
    const { L, b } = this;
    return L.people().filter(
      q => q !== p && q !== L.rest.you && L.age(q) >= from && b.place(q) === b.place(p) && !b.get(q).ill,
    );
  }

  step() {
    const { L, b, r } = this;
    if (!r) return;
    const when = (b.day % YEAR) / YEAR;
    for (const place of [L.at.town, L.at.village]) {
      const homes = this.#houses(place);
      if (homes.length < 4) continue;
      for (const [cause, x] of Object.entries(CAUSES)) {
        if (x.when && (when < x.when[0] || when > x.when[1])) continue;
        // Where the sky is known (faith.js keeps today's, from base/climate.js) a storm or rain does it only on a day when something falls.
        const sky = x.wet && (L.sky ?? L.rest.faith?.sky);
        if (sky && !sky.rain) continue;
        if (this.c('causes') < x.often * 0.55 * (r.often ?? 1) * (sky ? 2 : 1)) for (let i = 0; i < (x.many ?? 1); i++) this.#happens(place, homes, cause, x); // prettier-ignore
      }
      // What was mended badly gives way again.
      for (const k of Object.keys(r.weak)) {
        const w = r.weak[k];
        if (w.place !== place || b.day - w.day < 12 || this.c('weak') > 0.03) continue;
        delete r.weak[k];
        if (w.of && !homes.includes(w.of)) continue;
        this.#breaks(w.kind, w.of, place, 'haste', b.is(w.by) ? w.by : null, [w.e]);
      }
    }
    for (const x of [...r.bad]) this.#goesOn(x);
    for (const x of r.use) this.#settles(x);
  }

  // ---- something is no longer as it was
  #happens(place, homes, cause, x) {
    const { L, b } = this,
      kinds = Object.keys({ ...OBJECTS, ...this.r.extra }).filter(k => !this.r.less.includes(k) && this.o(k).is.some(i => x.hits.includes(i))), // prettier-ignore
      l = kinds.flatMap(k => (this.o(k).of === 'all' ? [[k, null], [k, null]] : homes.filter(h => this.#has(h, k)).map(h => [k, h]))), // prettier-ignore
      [kind, of] = this.#one(l, 'happens') ?? [];
    if (!kind) return;
    const by = x.who ? this.#one(L.people().filter(q => q !== L.rest.you && b.place(q) === place && x.who(L.age(q)) && L.age(q) > 5 && !b.get(q).ill && L.home(q) !== of).sort(id), 'happens') : null; // prettier-ignore
    if (x.who && !by) return;
    this.#breaks(kind, of, place, cause, by, []);
  }
  #breaks(kind, of, place, cause, by, why) {
    const { L, b, r } = this;
    if (r.bad.some(x => x.kind === kind && x.of === of && x.place === place)) return null;
    const e = this.#tell(by ? 'damaged' : 'gaveway', { by, to: of, what: kind, place, why, more: { cause, quiet: !!by } }, by ?? []), // prettier-ignore
      x = { n: ++r.n, kind, of, place, cause, by, e, day: b.day, next: b.day + 1, last: e, reached: {} };
    r.bad.push(x);
    if (by) L.sees(e, [by], 0.15);
    // A crow has something shining in its beak, and where it drops it nobody looks, until one day somebody mends the thing.
    if (CAUSES[cause]?.brings) {
      const t = this.#one(b.w.things.filter(t => t.end === null && ['ring', 'spoon', 'button', 'comb', 'silver candlestick'].includes(t.kind) && now(t.own) && b.place(now(t.own)) === place && !r.lost.some(o => o.t === t.id)), 'crow'); // prettier-ignore
      if (t) {
        const was = now(t.own),
          who = was[0] === 'h' ? L.head(was) : was,
          l = this.#tell('wentmissing', { to: who, what: t.kind, place, why: [e], more: { thing: t.id } });
        b.pass(t.id, 'own', null, l);
        r.lost.push({ t: t.id, of: was, kind, at: of, place, e: l });
        this.#thinks(who, l, x, null);
      }
    }
    return x;
  }

  // ---- it reaches somebody
  #goesOn(x) {
    const { L, b, r } = this,
      o = this.o(x.kind),
      f = FLOWS[o.lets],
      gone = () => (r.bad = r.bad.filter(y => y !== x));
    if ((x.of && (!b.is(x.of) || !b.members(x.of).length)) || b.day - x.day > 3 * YEAR) return gone();
    if (b.day < x.next) return;
    x.next = b.day + 9 + floor(20 * this.c('next')); // not every week: it is the same leak, and the same neighbour
    const homes = this.#houses(x.place),
      owner = x.of ? L.head(x.of) : (L.judge() ?? null),
      reach =
        { own: () => [x.of], next: () => [this.#beside(x.of, 'next')], below: () => [o.on ? this.#beside(x.of, 'next') : this.c('below') < 0.6 ? x.of : this.#beside(x.of, 'next')], downwind: () => [this.#beside(x.of, 'downwind')], // prettier-ignore
          all: () => [this.#one(homes, 'reach')], passing: () => [this.#one(homes, 'reach')], buyers: () => [this.#one(homes.filter(h => h !== x.of), 'reach')] }[f.to]()[0]; // prettier-ignore
    if (!reach || !b.is(reach)) return gone();
    const p = L.head(reach);
    if (!p || b.get(p).ill) return;
    const e = this.#does(f.does, x, reach, p, o);
    if (!e) return;
    x.reached[reach] = (x.reached[reach] ?? 0) + 1;
    x.last = e;
    const blames = this.#thinks(p, x.e, x, reach);
    this.#answers(p, reach, owner, x, o, f, e, blames, gone);
  }
  #does(does, x, h, p, o) {
    const { L, b } = this,
      tell = (kind, more = {}, to = p) => this.#tell(kind, { to, what: x.kind, place: x.place, why: [x.e], more: { of: x.of, lets: o.lets, ...more } }, to); // prettier-ignore
    if (does === 'spoils') {
      const what = ['grain', 'flour', 'bread', 'meat'].find(k => L.has(h, k) > 9);
      if (!what) return tell('reached');
      const n = 1 + floor(4 * this.c('does'));
      L.lose(h, what, n);
      return this.#tell('reached', { to: p, what: x.kind, n, place: x.place, why: [x.e], more: { of: x.of, lets: o.lets, spoilt: what } }, p); // prettier-ignore
    }
    if (does === 'takes') {
      if (L.has(h, 'coin') < 4) return null;
      b.take(h, x.of ?? x.place, 'coin', 2);
      return tell('reached', { short: 2 });
    }
    if (does === 'hurts') {
      const q = this.#one(b.members(h).filter(q => L.age(q) > 12), 'does'); // prettier-ignore
      if (!q || this.c('does') > 0.5) return null;
      this.D.r.lame[q] = b.day + 10 + floor(10 * this.c('does'));
      return tell('reached', { hurt: q }, q);
    }
    if (does !== 'keeps') return tell('reached');
    // Late: for whatever they had to do that day, and to whoever waited. The other only sees that they did not come.
    const q = this.#one(b.members(h).filter(q => L.age(q) > 13 && !b.get(q).ill), 'does'), // prettier-ignore
      owes =
        q &&
        b.w.debts.find(d => d.kind === 'promise' && d.end === null && now(d.owes) === q && b.is(now(d.owed)));
    if (!q) return null;
    const sick = L.grown().find(y => b.get(y).ill && L.home(y) !== h && L.feel(q, y) > 0.35),
      sweet = !now(b.get(q).wed) && L.grown().find(y => L.fits(q, y) && L.feel(q, y) > 0.2),
      waits = sick ?? (owes ? this.#who(now(owes.owed)) : null) ?? (sweet || null),
      e = tell('reached', { late: true }, q);
    if (waits && b.is(waits) && waits !== q) {
      const y = this.#tell('cametoolate', { by: q, to: waits, place: x.place, why: [e], more: { for: sick ? 'a sickbed' : owes ? 'a promise' : 'a meeting' } }, q, waits); // prettier-ignore
      L.shift(waits, q, -0.12 + 0.08 * L.temper(waits).kind, y, -0.05);
    }
    return e;
  }

  // ---- they think they know why
  // Whoever is good with their hands sees how it was. The others take what lies nearest: somebody they don't like, a child that was about, or something higher.
  #thinks(p, e, x, h) {
    const { L, b, D } = this,
      k = b.knows(p, e),
      t = L.temper(p);
    // once somebody has made up their mind it takes more than the same thing again to change it
    if (k && (k.sure > 0.6 || this.c('thinks') > 0.12)) return L.believed(k).by;
    const ev = b.get(e),
      l = this.#near(p, 7).filter(q => !h || L.home(q) !== h),
      foe = l.sort((y, z) => L.feel(p, y) - L.feel(p, z) || id(y, z))[0],
      child = this.#one(l.filter(q => L.age(q) < 14), 'thinks'), // prettier-ignore
      owner = x.of && x.of !== h ? L.head(x.of) : null,
      skill = D.skill(p, this.o(x.kind)?.hand ?? 'building'),
      plain = ['a storm', 'frost', 'rain'].includes(x.cause) ? 0.35 : 0, // everybody was there when it blew
      prone = L.faith.on && L.faith.of(p) ? 0.35 : 0,
      [, how, who] = this.#best(
        [
          [0.1 + 0.6 * skill + plain - (ev.kind === 'wentmissing' ? 0.6 : 0), 'the truth', ev.by],
          [0.3, 'it was old', null],
          foe && [0.12 - 0.8 * L.feel(p, foe) - 0.25 * t.kind - 0.3 * plain, 'on purpose', foe],
          child && [0.28 - 0.4 * L.feel(p, child), 'a child', child],
          owner && [0.42 - 0.4 * L.feel(p, owner), 'they never see to it', owner],
          [0.16 + prone + 0.25 * t.open * (1 - skill), 'a sign', null],
        ],
        'thinks',
        0.35,
      );
    if (how === 'the truth') {
      L.hear(p, e, { how: 'worked out', sure: 0.7 });
      return ev.by;
    }
    const right = { 'it was old': x.cause === 'age', 'a sign': false }[how] ?? who === ev.by;
    L.hear(p, e, {
      how: 'worked out',
      sure: who ? 0.55 : 0.4,
      as: right ? null : who ? { kind: 'damaged', by: who } : { by: null },
    });
    const s = this.#tell('thoughtit', { by: p, to: who, what: how, place: x.place, why: [x.last ?? e], more: { right, really: x.cause } }, p); // prettier-ignore
    if (how === 'a sign') x.sign = s;
    x.said = s;
    // and they say so
    for (const q of l) if (q !== who && this.c('thinks') < 0.12 * (0.5 + t.open)) L.hear(q, e, { how: 'told', from: p, sure: 0.35, as: right ? null : who ? { kind: 'damaged', by: who } : { by: null } }); // prettier-ignore
    return who;
  }

  // ---- and do something about it, which changes something again
  #answers(p, h, owner, x, o, f, e, blames, gone) {
    const { L, b, r, D } = this,
      t = L.temper(p),
      mine = x.of === h,
      all = !x.of,
      skill = D.skill(p, o.hand),
      coin = L.has(h, 'coin'),
      again = (x.reached[h] ?? 1) - 1,
      down = o.lets === 'water' ? this.#beside(h, 'next') : null,
      f_ = owner ? L.feel(p, owner) : 0,
      boss = L.judge() === p,
      [, way] = this.#best(
        [
          [0.42 - 0.05 * again, 'nothing'],
          (mine || all || f_ > 0.4) && [0.05 + 0.5 * skill + 0.2 * t.dutiful + 0.12 * again + (all ? -0.25 + 0.2 * t.kind : 0.1), 'mends'], // prettier-ignore
          (mine || boss) && coin > 20 && [0.1 + 0.25 * (1 - skill) + 0.12 * again + 0.1 * t.dutiful, 'pays'],
          !mine && owner && owner !== p && !all && [0.15 + 0.35 * t.open + 0.25 * t.bold + 0.1 * again, 'says'],
          down && down !== x.of && down !== h && !r.bad.some(z => z.kind === 'ditch' && z.of === h) && [0.1 + 0.35 * t.greedy + 0.25 * (1 - t.kind) + 0.1 * again, 'turns it aside'], // prettier-ignore
          f.use && !x.used && [0.05 + 0.3 * t.open + 0.25 * t.greedy + 0.12 * again, 'makes use'],
          (f.instead || mine) && !x.instead && [0.1 + 0.2 * (1 - t.dutiful) + 0.12 * again, 'makes do'],
          boss && all && again + Object.keys(x.reached).length > 2 && [0.35 + 0.3 * t.dutiful, 'rules'],
          x.sign && b.get(x.sign).by === p && !x.holy && [0.4 + 0.2 * t.open, 'honours'],
          x.by === p && [0.3 + 0.35 * D.proud(p), 'hides'],
        ],
        'answers',
        0.3,
      ),
      say = (kind, more = {}, to = null, ...q) => this.#tell(kind, { by: p, to, what: x.kind, place: x.place, why: [e], more }, p, ...q); // prettier-ignore
    if (way === 'nothing') return;
    if (way === 'mends' || way === 'pays') return this.#mends(x, o, p, h, way === 'pays', e, gone);
    if (way === 'says') {
      const s = say('spokeofit', { blames }, owner, owner);
      L.hear(owner, x.e, { how: 'told', from: p, sure: 0.6 });
      if (L.temper(owner).dutiful + L.feel(owner, p) + 0.3 * this.c('answers') > 0.6) {
        x.last = s;
        this.#mends(x, o, owner, x.of, D.skill(owner, o.hand) < 0.4 && L.has(x.of, 'coin') > 12, s, gone);
      } else L.shift(p, owner, -0.12, s);
      return;
    }
    if (way === 'turns it aside') {
      // off their own ground, and onto the next
      const s = this.#tell('turnedaside', { by: p, to: down, what: o.lets, place: x.place, why: [e], more: { quiet: true } }, p); // prettier-ignore
      const y = { ...x, n: ++r.n, kind: 'ditch', of: h, by: p, cause: 'digging', e: s, last: s, day: b.day, next: b.day + 4 + floor(8 * this.c('answers')), reached: {}, sign: null, used: false, instead: false }; // prettier-ignore
      if (!r.bad.some(z => z.kind === 'ditch' && z.of === h)) r.bad.push(y);
      return;
    }
    if (way === 'makes use' || way === 'makes do') {
      const what = way === 'makes use' ? f.use : (o.instead ?? 'something that was never meant for it'),
        s = say(way === 'makes use' ? 'madeuse' : 'madedo', { with: what }, null, this.#near(p).filter(() => this.c('answers') < 0.3)); // prettier-ignore
      x[way === 'makes use' ? 'used' : 'instead'] = s;
      r.use.push({ e: s, root: x.e, kind: x.kind, what, by: p, h, place: x.place, day: b.day, folk: [p] });
      return;
    }
    if (way === 'rules') {
      const s = this.#tell('setrule', { by: p, what: x.kind, place: x.place, why: [e], w: 2 }, p, this.#near(p, 8)); // prettier-ignore
      r.use.push({ e: s, root: x.e, kind: x.kind, what: 'a rule', by: p, h, place: x.place, day: b.day, folk: this.#near(p).slice(0, 6) }); // prettier-ignore
      return void (x.next += 40);
    }
    if (way === 'honours') {
      x.holy = true;
      const l = this.#near(p).filter(q => L.feel(q, p) > 0.1 && this.c('answers') < 0.35),
        s = this.#tell('leftsomething', { by: p, who: l, what: x.kind, place: x.place, why: [x.sign] }, p, l);
      r.use.push({ e: s, root: x.e, kind: x.kind, what: 'something left there for luck', by: p, h, place: x.place, day: b.day, folk: [p, ...l] }); // prettier-ignore
      return;
    }
    say('keptquiet', { quiet: true });
    x.next += 10;
  }
  #mends(x, o, p, h, pays, e, gone) {
    const { L, b, r, D } = this;
    let by = p;
    if (pays) {
      by = this.#near(p).filter(q => L.home(q) !== h && !(D.r.lame[q] > b.day)).sort((y, z) => D.skill(z, o.hand) + 0.4 * L.feel(p, z) - D.skill(y, o.hand) - 0.4 * L.feel(p, y) || id(y, z))[0]; // prettier-ignore
      if (!by) return;
      const n = min(L.has(h, 'coin'), 3 + floor(5 * this.c('mends')));
      if (n > 0) b.take(h, L.home(by), 'coin', n);
    }
    const skill = D.skill(by, o.hand),
      good = skill + 0.25 * L.temper(by).dutiful + 0.35 * this.c('mends') > 0.72,
      m = this.#tell('mendedit', { by, to: by === p ? null : p, what: x.kind, place: x.place, why: [e], more: { good } }, by, p); // prettier-ignore
    D.r.done[by + ' ' + o.hand] = (D.r.done[by + ' ' + o.hand] ?? 0) + 1;
    gone();
    if (!good) r.weak[x.kind + ' ' + (x.of ?? x.place)] = { kind: x.kind, of: x.of, place: x.place, by, day: b.day, e: m }; // prettier-ignore
    // What was dropped in there comes to light, and whoever finds it may not know whose it is.
    for (const l of r.lost.filter(l => l.kind === x.kind && l.at === x.of && l.place === x.place)) {
      r.lost = r.lost.filter(y => y !== l);
      const t = b.get(l.t),
        whose = b.is(l.of) ? (l.of[0] === 'h' ? L.head(l.of) : l.of) : null,
        knows = whose && (L.home(whose) === L.home(by) || this.c('mends') < 0.6),
        honest = L.temper(by).dutiful + L.feel(by, whose ?? by) * 0.5 > 0.45,
        f = this.#tell('turnedup', { by, to: whose, what: t.kind, place: x.place, why: [m, l.e], w: 2, more: { thing: t.id, kept: !(knows && honest), knew: !!knows, after: b.day - b.get(l.e).day, quiet: knows && !honest } }, by, knows && honest ? whose : []); // prettier-ignore
      b.pass(t.id, 'own', knows && honest ? l.of : by, f);
      if (!(knows && honest) && whose) this.S?.r?.loose.push({ e: this.#kept(by, whose, t, f), t: t.id, by, of: l.of, day: b.day }); // prettier-ignore
      if (knows && honest) {
        // so it was nobody after all
        const k = b.knows(whose, l.e);
        if (k?.as?.by && b.is(k.as.by)) {
          const s = this.#tell('wasnobody', { by: whose, to: k.as.by, what: t.kind, place: x.place, why: [f] }, whose); // prettier-ignore
          L.shift(whose, k.as.by, 0.3, s);
          k.as = { by: null };
        }
      }
    }
  }
  #kept(by, whose, t, f) {
    return this.#tell(
      'keptit',
      { by, to: whose, what: t.kind, why: [f], more: { thing: t.id, quiet: true } },
      by,
    );
  }

  // ---- what was only for the moment stays, and one day nobody can say why
  #settles(x) {
    const { L, b, r } = this;
    if (x.end || (b.day - x.day) % 8) return;
    if (x.place && !this.#houses(x.place).length) return void (x.end = true);
    const among = x.by && b.is(x.by) ? x.by : (L.judge() ?? x.folk[0]);
    if (!among) return void (x.end = true); // nobody is left who does it
    for (const q of this.#near(among)) if (x.folk.length < 12 && !x.folk.includes(q) && this.c('settles') < 0.05) x.folk.push(q); // prettier-ignore
    x.folk = x.folk.filter(q => b.is(q));
    if (!x.stays && b.day - x.day > 40) {
      if (x.folk.length < 4) return void (x.end = true);
      x.stays = this.#tell('becameusual', { by: b.is(x.by) ? x.by : null, who: x.folk.slice(0, 6), what: x.kind, place: x.place, why: [x.e], w: 2, more: { with: x.what } }, x.folk); // prettier-ignore
    }
    if (!x.stays || b.day - x.day < YEAR) return;
    // Who still knows how it was? A third of those who do it have another reason ready.
    const l = x.folk.filter(q => { const k = b.knows(q, x.root); return !k || k.as || k.sure < 0.6; }); // prettier-ignore
    if (l.length < 0.7 * x.folk.length) return;
    x.end = true;
    const k = x.folk.map(q => b.knows(q, x.root)).find(k => k?.as),
      s = b.w.events.find(e => e.kind === 'thoughtit' && b.w.events.some(o => o.id === e.why[0] && (o.id === x.root || o.why.includes(x.root)))); // prettier-ignore
    this.#tell('nobodyknows', { who: l.slice(0, 5), what: x.kind, place: x.place, why: [x.stays], w: 2, more: { with: x.what, says: s?.what ?? (k ? 'on purpose' : 'it has always been so'), really: b.get(x.root).more?.cause ?? null } }); // prettier-ignore
    r.use = r.use.filter(y => y !== x);
  }
}
