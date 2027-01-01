// Goes with dealings.js, and lives in the game through more.js: open places in what happens, that anything fitting can fill.
// There is no story in here with gaps in it. There are four questions that come up again and again, and for each a table that says what things ARE, not what
// they do in a story: what is there to be taken, what wrong can be done to somebody, what does somebody in a crowd do, where can somebody go from here.
// Who is there, what they own, what they want and what they feel decides which one it is, and what it is decides how it goes on:
//   bread is eaten and nothing is left to find; a gold cup is worth selling and is known wherever it turns up; a child shows a carved horse to everybody.
// And each of them ends in something the other parts can begin with, so one small thing may go a long way, or nowhere.
import { now } from '../record/form.js';
import { hash } from '../base/random.js';
import { CRIMES } from '../base/law.js';
import { GOODS as KEPT, LOOSE } from '../base/everyday.js';
import { DAILY, DEEDS, REPORT, WRONG } from './days.js';
import { SORRY } from './dealings.js';

const { max, min, floor, round } = Math,
  cap = (v, a = 0, b = 1) => min(b, max(a, v)),
  num = x => +x.slice(1),
  id = (x, y) => num(x) - num(y),
  GROWN = 18;

// ---- the tables
// worth: in coin. known: how surely it is known again by who has seen it before. for: whom it draws. whose: which houses have one.
export const GOODS = {
  'carved horse': { worth: 3, known: 0.9, for: 'child', whose: 'child' },
  'rag doll': { worth: 2, known: 0.9, for: 'child', whose: 'child' },
  whistle: { worth: 1, known: 0.4, for: 'child', whose: 'child' },
  dice: { worth: 2, known: 0.3, for: 'play', whose: 'any' },
  'fishing rod': { worth: 5, known: 0.5, for: 'work', whose: 'any' },
  'gold cup': { worth: 60, known: 1, for: 'fine', whose: 'rich' },
  'silver candlestick': { worth: 40, known: 0.9, for: 'fine', whose: 'rich' },
  // what dealings.js gives out
  ring: { worth: 20, known: 0.8, for: 'fine' },
  cup: { worth: 4, known: 0.6, for: 'fine' },
  knife: { worth: 6, known: 0.6, for: 'work' },
  pipe: { worth: 3, known: 0.6, for: 'play' },
  shawl: { worth: 8, known: 0.9, for: 'fine' },
  spoon: { worth: 3, known: 0.4, for: 'fine' },
  button: { worth: 1, known: 0.3, for: 'child' },
  comb: { worth: 4, known: 0.6, for: 'fine' },
  ladder: { worth: 5, known: 0.5, for: 'work' },
  saw: { worth: 8, known: 0.5, for: 'work' },
  axe: { worth: 10, known: 0.5, for: 'work' },
  scythe: { worth: 10, known: 0.5, for: 'work' },
  spade: { worth: 6, known: 0.5, for: 'work' },
  // what somebody brought from a far land (afar.js); there is no other like it here
  heirloom: { worth: 25, known: 1, for: 'fine' },
};
// What is eaten or burnt: how many one can carry off, and what one is worth (the `house` of each good in base/everyday.js).
export { LOOSE };
// How it is taken, how grave it is, and how old whoever takes it on themselves has to be.
export const WRONGS = {
  cheated: { deed: -0.45, law: 0.7, from: 14 },
  affair: { deed: -0.7, law: 0.6, from: GROWN },
  // where there is a record house and a hall (hinterland/js/street/offices.js)
  forged: { deed: -0.65, law: 1.2, from: GROWN },
  boughtvote: { deed: -0.4, law: 0.7, from: GROWN },
};
// What flies: how much it hurts, what it takes from the house, and what one is called afterwards.
export const THROWN = {
  stone: { hurt: 0.9 },
  turnip: { hurt: 0.5, name: 'Turnip' },
  shoe: { hurt: 0.35, name: 'Shoe' },
  egg: { hurt: 0.05, from: 'eggs', name: 'Eggy' },
  onion: { hurt: 0.3, from: 'onions', name: 'Onion' },
  'crust of bread': { hurt: 0.1, from: 'bread', name: 'Crust' },
  mud: { hurt: 0.02, name: 'Muddy' },
};
DAILY.push('played', 'laughedat', 'stoodby'); // soon old news, like what neighbours do for each other all day
const WHERE = ['eye', 'ear', 'nose', 'hat', 'chest', 'back'];
for (const [k, w] of Object.entries(WRONGS)) {
  DEEDS[k] = w.deed;
  CRIMES[k] = w.law;
  SORRY[k] = w.from;
  WRONG.push(k);
  REPORT.push(k);
}
Object.assign(DEEDS, { threw: -0.2, laughedat: -0.2, stoodby: 0.35, spokeup: 0.4, confessed: 0.1, sentaway: -0.35, putback: 0.15, soldon: 0, gavestolen: 0, brokeseal: 0.1, tookin: 0.35 }); // prettier-ignore

export class Slots {
  constructor(L, D) {
    this.L = L;
    this.b = L.b;
    this.D = D;
    D.slots = this;
    if (this.r) this.#listens();
  }
  // off: 'things', 'wrongs', 'crowd', 'roads', 'brothers', to see what each is good for. often: how often something of it begins; 1 is as the trial was
  begin({ off = [], often = 1 } = {}) {
    const { L, b } = this;
    L.rest.slots = { off, often, loose: [], seen: b.w.events.length, priest: {}, away: {}, abbey: null, met: {}, home: {}, threw: {}, lesson: -999, crowd: -999 }; // prettier-ignore
    const homes = L.rest.homes.filter(h => b.is(h)),
      rich = [...homes].sort((x, y) => L.has(y, 'coin') - L.has(x, 'coin') || id(x, y)).slice(0, max(2, floor(homes.length / 5))); // prettier-ignore
    for (const h of homes) this.furnish(h, rich.includes(h));
    this.#listens();
  }
  // What a household has that others could want. Called again for those who come later, where people come and go (hinterland/js/street/stories.js).
  furnish(h, rich = false) {
    const { L, b } = this;
    Object.entries(GOODS).forEach(([kind, g], i) => {
      const child = b.members(h).find(q => L.age(q) > 2 && L.age(q) < 13),
        has = { any: 0.25, child: child ? 0.45 : 0, rich: rich ? 0.4 : 0 }[g.whose] ?? 0;
      if (hash(num(h), i, 4201) >= has) return;
      const t = b.add('things', { kind, place: b.place(h) });
      b.pass(t.id, 'own', g.for === 'child' ? child : h);
    });
  }
  #listens() {
    const { L } = this,
      silent = L.silent.bind(L),
      fits = L.fits.bind(L);
    // What a priest was told in confidence they keep, and they don't marry.
    L.silent = (p, k, q) => this.r.priest[p]?.told.includes(k.of) || silent(p, k, q);
    L.fits = (p, q) => !this.r.priest[p] && !this.r.priest[q] && fits(p, q);
  }
  get r() {
    return this.L.rest?.slots;
  }
  on(part) {
    return !this.r.off.includes(part);
  }
  c(of) {
    return this.L.chance('slots ' + of);
  }
  #tell(kind, o, ...hears) {
    const e = this.b.tell(kind, { place: this.b.place(o.by ?? o.to), w: 1, ...o });
    for (const p of new Set(hears.flat())) if (p && this.b.is(p) && this.L.age(p) > 5) this.L.hear(p, e);
    return e;
  }
  #near(p, from = 14) {
    const { L, b } = this,
      at = b.place(p);
    return L.people().filter(
      q => q !== p && q !== L.rest.you && L.age(q) >= from && b.place(q) === at && !b.get(q).ill,
    );
  }
  #one(l, of) {
    return l[floor(this.c(of) * l.length)];
  }
  // The likeliest of several ways, a little by chance: [[how much, what]]
  #best(l, of, wide = 0.15) {
    return l.map(([v, w]) => [v + wide * this.c(of), w]).sort((x, y) => y[0] - x[0])[0];
  }
  #house(who) {
    return who?.[0] === 'h' ? who : who?.[0] === 'p' ? this.L.home(who) : null;
  }
  holder(t) {
    const o = now(this.b.get(t).own);
    return o?.[0] === 'h' ? this.L.head(o) : o;
  }

  step() {
    const { L, b, r } = this;
    if (!r) return;
    const fresh = b.w.events.slice(r.seen);
    r.seen = b.w.events.length;
    for (const e of fresh) this.#follows(e);
    for (const place of [L.at.town, L.at.village]) {
      const homes = L.rest.homes.filter(h => b.is(h) && b.place(h) === place && b.members(h).length);
      if (homes.length < 3) continue;
      if (this.on('things') && this.c('day') < 0.055 * (r.often ?? 1)) this.#lies(homes);
      if (this.on('wrongs') && this.c('day') < 0.035 * (r.often ?? 1)) this.#plays(homes);
    }
    if (this.on('wrongs')) this.#hearts();
    for (const x of [...r.loose]) this.#wanders(x);
    this.#brothers();
    for (const p in r.priest) if (b.is(p) && L.home(p)) this.#hears(p);
  }
  // What the others did, that something of this hangs on
  #follows(e) {
    const { L, b, r } = this;
    if (e.kind === 'keptit' && e.more?.thing && GOODS[b.get(e.more.thing).kind])
      r.loose.push({ e: e.id, t: e.more.thing, by: e.by, of: e.to, day: b.day });
    if (e.kind === 'punished' && e.day > 0) {
      const a = e.why.map(w => b.get(w)).find(x => x.kind === 'accused'),
        deed = a && b.get(L.root(a.why[0]));
      if (!deed || !b.is(e.to) || !L.home(e.to)) return;
      const x = r.loose.find(x => x.e === deed.id);
      if (x) this.#restored(x, e.id);
      if (this.on('crowd')) this.#crowd(e, deed);
      if (this.on('roads') && b.is(e.to)) this.#road(e.to, e.id, deed.by !== e.to);
    }
    if (e.kind === 'affair') r.home[e.id] ??= { day: b.day };
  }

  // ---- something lies there, and somebody comes by
  // Everything in the house draws them, each thing for its own reason; whether they take it is the same question as with bread.
  #lies(homes) {
    const { L, b } = this,
      h = this.#one(homes, 'lies'),
      p = this.#one(homes.filter(x => x !== h).flatMap(x => b.members(x)).filter(q => L.age(q) >= 8 && L.age(q) < 75 && !b.get(q).ill && !this.r.priest[q]).sort(id), 'lies'); // prettier-ignore
    if (!p) return;
    const t = L.temper(p),
      mine = L.home(p),
      owner = L.head(h),
      f = L.feel(p, owner),
      child = L.age(p) < 14,
      need = L.tempt.need(p),
      has = k => b.w.things.some(o => o.end === null && GOODS[o.kind]?.for === k && [p, mine].includes(now(o.own))), // prettier-ignore
      work = this.D.r.jobs.some(j => j.of === mine),
      l = [];
    for (const o of b.w.things) {
      const g = GOODS[o.kind],
        who = o.end === null && now(o.own);
      if (!g || !who || this.#house(who) !== h) continue;
      if (b.w.debts.some(d => d.kind === 'thing' && d.end === null && d.what === o.id)) continue; // it is lent
      l.push([
        { child: child ? (has('child') ? 0.3 : 0.75) : 0, play: 0.35 * t.bold + 0.25 * t.open, work: child ? 0.1 : has('work') ? 0.15 : 0.35 + 0.25 * work, fine: child ? 0.2 : 0.25 }[g.for] + // prettier-ignore
          (child ? 0.1 : 0.5) * t.greedy * min(1, 0.3 + g.worth / 30) +
          (child ? 0 : 0.25 * need) +
          0.35 * max(0, -L.feel(p, who[0] === 'p' ? who : owner)), // because it is theirs
        { thing: o.id, what: o.kind, n: 1, worth: g.worth },
      ]);
    }
    for (const [k, [most, worth]] of Object.entries(LOOSE)) {
      const there = floor(L.has(h, k));
      if (there < 3) continue;
      const food = KEPT[k].food;
      l.push([
        (food ? 0.7 * need : 0.2 * need) +
          0.3 * t.greedy +
          (this.D.likes(p) === k ? 0.3 : 0) +
          (child ? 0.15 : 0),
        { what: k, n: max(1, min(there - 1, most, round(1 + (most - 1) * cap(0.5 * need + 0.4 * t.greedy + 0.3 * this.c('n'))))), worth }, // prettier-ignore
      ]);
    }
    if (!l.length) return;
    const [pull, x] = this.#best(l, 'lies', 0.25),
      hold = 0.25 + 0.4 * t.dutiful + 0.35 * max(0, f) - 0.2 * max(0, -f) + L.tempt.risk(p, h) + (x.worth > 30 ? 0.12 : 0); // prettier-ignore
    if (pull < hold) return;
    const more = { unwatched: true, worth: round(10 * x.worth * x.n) / 10 };
    if (!x.thing) return void L.takes(p, h, { what: x.what, n: x.n, w: 2, seen: L.tempt.eyes(h), more });
    const of = now(b.get(x.thing).own),
      e = this.#tell('theft', { by: p, to: h, what: x.what, n: 1, w: 2, more: { ...more, thing: x.thing } }, p); // prettier-ignore
    b.pass(x.thing, 'own', p, e);
    L.sees(e, [p, ...b.members(h)], L.tempt.eyes(h));
    if (L.tempt.on) L.tempt.leaves(e);
    // It is missed, and they think of somebody.
    const guess = this.#near(owner).filter(q => L.home(q) !== h).sort((x, y) => L.feel(owner, x) - L.feel(owner, y) || id(x, y))[0]; // prettier-ignore
    for (const q of b.members(h)) if (L.age(q) > 8) L.hear(q, e, { how: 'worked out', sure: 0.35, as: { by: guess && L.feel(owner, guess) < -0.05 ? guess : null } }); // prettier-ignore
    this.r.loose.push({ e, t: x.thing, by: p, of, day: b.day });
  }

  // ---- where it goes from there
  #shut(x) {
    this.r.loose = this.r.loose.filter(o => o !== x);
  }
  #restored(x, why) {
    const { L, b } = this,
      had = this.holder(x.t),
      to = b.is(x.of) ? x.of : null;
    this.#shut(x);
    if (!to || b.get(x.t).end !== null) return;
    b.pass(x.t, 'own', to, why);
    // whoever paid for it honestly has nothing now
    if (had && b.is(had) && had !== x.by && L.home(had)) {
      const e = this.#tell(
        'outofpocket',
        { by: x.by, to: had, what: b.get(x.t).kind, why: [why], more: { thing: x.t } },
        had,
      );
      L.shift(had, x.by, -0.35, e, -0.2);
    }
  }
  // Put back by whoever took it. Asked by dealings.js, once they are sorry. open: they bring it themselves and say so
  back(e, p, open = false) {
    const x = this.r?.loose.find(x => x.e === e.id); // nothing lies about where this was never begun
    if (!x || this.holder(x.t) !== p || !this.b.is(x.of)) return false;
    const to = x.of[0] === 'h' ? this.L.head(x.of) : x.of;
    this.#shut(x);
    const k = this.#tell(
      'putback',
      {
        by: p,
        to,
        what: this.b.get(x.t).kind,
        why: [e.id],
        more: { thing: x.t, ...(!open && { quiet: true }) },
      },
      p,
      open ? to : [],
    );
    this.b.pass(x.t, 'own', x.of, k);
    // it stands there again in the morning, and nobody can say how
    if (!open && to) this.L.hear(to, k, { how: 'worked out', sure: 0.3, as: { by: null } });
    return true;
  }
  #wanders(x) {
    const { L, b } = this,
      o = b.get(x.t),
      g = GOODS[o.kind],
      p = this.holder(x.t);
    if (o.end !== null || !p || !b.is(p) || !L.home(p) || b.day - x.day > 200) return this.#shut(x);
    const deed = b.get(x.e),
      home = this.#house(x.of);
    if (!home || !b.is(home) || L.home(p) === home) return this.#shut(x);
    // Known again: by those it was taken from, or by a neighbour who had seen it there. A child hides nothing.
    if (this.c('known') < 0.035 * g.known * (L.age(p) < 14 ? 2 : 1)) {
      const q = this.#one(this.#near(p).filter(q => q !== x.by && L.home(q) !== L.home(p) && (L.home(q) === home || L.feel(q, L.head(home)) > 0.2)).sort(id), 'known'); // prettier-ignore
      if (q && !this.r.met[x.e + q + p]) {
        this.r.met[x.e + q + p] = b.day;
        this.#tell('knewagain', { by: q, to: p, what: o.kind, why: [x.got ?? x.e], w: 2, more: { right: p === x.by, thing: x.t } }, q); // prettier-ignore
        L.hear(q, x.e, { sure: 0.85, as: p === x.by ? null : { by: p } });
        if (p !== x.by) {
          // so that is where it came from
          const from = x.from ?? x.by;
          L.hear(p, x.e, { how: 'worked out', sure: 0.8, as: from === x.by ? null : { by: from } });
        }
        return;
      }
    }
    if (b.day - x.day < 4 || b.day - (x.moved ?? -99) < 12 || this.c('moves') > 0.06) return;
    // What do they do with it?
    const t = L.temper(p),
      dear = this.#near(p, 6).filter(q => L.home(q) !== home && L.feel(p, q) > 0.35).sort((a, c) => L.feel(p, c) - L.feel(p, a) || id(a, c))[0], // prettier-ignore
      buyer = this.#one(this.#near(p, GROWN).filter(q => L.home(q) !== home && L.home(q) !== L.home(p) && L.has(L.home(q), 'coin') > g.worth + 10).sort(id), 'moves'), // prettier-ignore
      child = L.age(p) < 14,
      [v, way] = this.#best(
        [
          [0.45, 'keeps'],
          [buyer && !child && g.worth >= 3 ? 0.25 + 0.5 * t.greedy + 0.3 * L.tempt.need(p) - 0.3 * (g.for === 'work') : -1, 'sells'], // prettier-ignore
          [
            dear && g.for !== 'work' ? 0.1 + 0.4 * t.kind + 0.3 * L.feel(p, dear) - 0.3 * t.greedy : -1,
            'gives',
          ],
        ],
        'moves',
        0.3,
      );
    if (way === 'keeps' || v < 0.4) return;
    const to = way === 'sells' ? buyer : dear,
      paid = way === 'sells' ? max(1, round(g.worth * (0.4 + 0.4 * this.c('moves')))) : 0,
      e = this.#tell(way === 'sells' ? 'soldon' : 'gavestolen', { by: p, to, what: o.kind, n: paid || null, why: [x.got ?? x.e], more: { knew: p === x.by, thing: x.t } }, p, to); // prettier-ignore
    if (paid) b.take(L.home(to), L.home(p), 'coin', paid);
    else L.shift(to, p, 0.15, e);
    b.pass(x.t, 'own', to, e);
    Object.assign(x, { from: p, got: e, moved: b.day });
  }

  // ---- an evening with dice
  #plays(homes) {
    const { L, b } = this,
      dice = b.w.things.filter(t => t.end === null && t.kind === 'dice' && homes.includes(this.#house(now(t.own)))), // prettier-ignore
      t = this.#one(dice, 'plays'),
      host = t && this.holder(t.id);
    if (!host || L.age(host) < 14) return;
    const l = this.#near(host).filter(q => L.home(q) !== L.home(host) && L.feel(host, q) > -0.2 && 0.5 * L.temper(q).bold + 0.4 * L.temper(q).open + 0.3 * this.c('plays') > 0.6).sort(id).slice(0, 4), // prettier-ignore
      all = [host, ...l];
    if (l.length < 2) return;
    const cheat = all.find(q => 0.6 * L.temper(q).greedy + 0.3 * L.temper(q).bold - 0.6 * L.temper(q).dutiful + 0.4 * this.c('plays') > 0.68), // prettier-ignore
      win = cheat ?? this.#one(all, 'plays'),
      lose = this.#best(all.filter(q => q !== win && L.home(q) !== L.home(win)).map(q => [0.4 * L.temper(q).bold - 0.3 * L.temper(q).dutiful, q]), 'plays', 0.6)?.[1]; // prettier-ignore
    if (!lose) return;
    // They play for what they have on them. Who has no coin left puts something else on the table, and it need not be theirs.
    const coin = L.has(L.home(lose), 'coin'),
      n = min(floor(coin / 2), 3 + round(14 * L.temper(lose).bold * this.c('plays') + 6 * this.c('plays'))),
      thing = this.D.things(lose).find(o => GOODS[o.kind] && o.id !== t.id),
      stake = thing && (n < 4 || this.c('plays') < 0.25) ? thing : null;
    if (!stake && n < 1) return;
    const e = this.#tell('played', { by: host, to: win, who: l, what: stake ? stake.kind : 'coin', n: stake ? 1 : n, w: 1, more: { lost: lose, thing: stake?.id ?? null } }, all); // prettier-ignore
    if (stake) {
      b.pass(stake.id, 'own', win, e);
      const x = this.r.loose.find(x => x.t === stake.id);
      if (x) Object.assign(x, { from: lose, got: e, moved: b.day });
    } else b.take(L.home(lose), L.home(win), 'coin', n);
    if (win !== cheat) return;
    const k = this.#tell('cheated', { by: win, to: lose, what: stake ? stake.kind : 'coin', n: stake ? 1 : n, why: [e], w: 2, more: { quiet: true, worth: stake ? GOODS[stake.kind].worth : n } }, win); // prettier-ignore
    for (const q of all) if (q !== win && this.c('plays') < (q === lose ? 0.25 : 0.15) + 0.2 * (L.feel(q, win) < 0)) L.hear(q, k, { sure: 0.7 }); // prettier-ignore
  }

  // ---- two who shouldn't
  #hearts() {
    const { L, b, r } = this,
      grown = L.movers().filter(q => L.age(q) >= GROWN && L.age(q) < 65 && !L.apart(q) && !b.get(q).ill && !r.priest[q]); // prettier-ignore
    for (const p of grown) {
      if (this.c('hearts') > 0.003 * (r.often ?? 1)) continue;
      const wed = now(b.get(p).wed),
        t = L.temper(p),
        q = this.#one(grown.filter(q => q !== p && b.place(q) === b.place(p) && L.home(q) !== L.home(p) && L.age(q) - L.age(p) < 15 && L.age(p) - L.age(q) < 15 && (wed || now(b.get(q).wed)) && now(b.get(q).wed) !== p && !L.kin.of(p, q)), 'hearts'); // prettier-ignore
      if (!q) continue;
      const cold = x => { const w = now(b.get(x).wed); return w && b.is(w) ? 0.9 - L.feel(x, w) : 0.35; }, // prettier-ignore
        wants = (x, y) => 0.9 * L.feel(x, y) + 0.5 * cold(x) + 0.35 * L.temper(x).bold - 0.55 * L.temper(x).dutiful + 0.25 * this.c('hearts'); // prettier-ignore
      if (wants(p, q) < 0.33 || wants(q, p) < 0.2) continue;
      const mates = [[p, q, now(b.get(q).wed)], [q, p, wed]].filter(([, , w]) => w && b.is(w)); // prettier-ignore
      let before = b.w.events.findLast(e => e.kind === 'affair' && [e.by, e.who[0]].includes(p) && [e.by, e.who[0]].includes(q))?.id; // prettier-ignore
      const first = !before;
      for (const [x, y, w] of mates) {
        const e = this.#tell('affair', { by: x, to: w, who: [y], why: before ? [before] : [], w: 2, more: { quiet: true, with: [y], again: !first, grave: 0.45 } }, x, y); // prettier-ignore
        before = e;
        L.sees(e, [x, y, w], 0.12);
        // at home they notice that something is different
        if (this.c('hearts') < 0.1) L.hear(w, e, { how: 'worked out', sure: 0.55 });
      }
      for (const [x, y] of [[p, q], [q, p]]) L.shift(x, y, 0.1, before); // prettier-ignore
      if (t.dutiful > 0.6) L.shift(p, q, -0.05, before); // it weighs on them
    }
    // Whoever has come to know of it still has the other at their table.
    for (const e of Object.keys(r.home)) {
      const ev = b.get(e),
        w = ev.to,
        q = ev.who[0],
        k = b.is(w) && b.knows(w, e);
      if (!b.is(w) || !b.is(q) || L.home(w) !== L.home(q) || b.day - r.home[e].day > 90) {
        delete r.home[e];
        continue;
      }
      if (!k || k.sure < 0.5 || !L.believed(k).by || b.day - k.day < 2) continue;
      delete r.home[e];
      const t = L.temper(w),
        kids = L.kin.children(w).filter(c => b.is(c) && L.home(c) === L.home(w) && L.age(c) < 12).length,
        [, way] = this.#best([[0.35 + 0.4 * t.kind + 0.4 * L.feel(w, q) + 0.1 * kids, 'stays'], [0.45 + 0.4 * t.bold + 0.2 * this.D.proud(w), 'out']], 'home', 0.25); // prettier-ignore
      L.shift(w, q, -0.45, e, -0.4);
      if (way === 'stays') this.#tell('livedwith', { by: w, to: q, why: [e], w: 2 }, w, q);
      else this.#out(w, q, e);
    }
  }
  // Out of the house: to whoever of their own takes them in. Who has nobody stays, on the other side of the room.
  #out(w, q, why) {
    const { L, b } = this,
      from = L.home(q),
      // whose house it is stays in it
      go = L.head(from) === q && L.job(q) ? w : q,
      to = this.#kin(go, from);
    if (!to) return void this.#tell('livedwith', { by: w, to: q, why: [why], w: 2 }, w, q);
    const e = this.#tell('leftthem', { by: w, to: q, who: [go], why: [why], w: 3 }, w, q, b.members(from), b.members(to)); // prettier-ignore
    b.part(w, e);
    this.#moves(go, to, e, 'left');
    for (const x of this.#near(w)) if (this.c('home') < 0.5) L.hear(x, e, { sure: 0.95 });
  }
  #kin(p, not) {
    const { L, b } = this;
    return L.rest.homes.filter(h => h !== not && b.is(h) && b.members(h).length && b.members(h).length < 8 && b.place(h) !== this.r.abbey && !L.apart(L.head(h)))
      .map(h => [L.feel(L.head(h), p) + (L.kin.of(p, L.head(h))?.near ?? 0), h]).filter(([v]) => v > 0.55).sort((x, y) => y[0] - x[0] || id(x[1], y[1]))[0]?.[1] ?? null; // prettier-ignore
  }
  // Into another house, with the small children if they have nobody else there.
  #moves(p, h, why, how) {
    const { L, b } = this,
      was = L.home(p),
      left = b.members(was).filter(q => q !== p),
      alone = left.length && !left.some(q => L.age(q) >= 16);
    for (const q of alone ? [p, ...left] : [p]) b.settle(q, h, why, how);
    if (!b.members(was).length) {
      L.unhouse(was, why);
      L.emptied(was, h, why);
    }
  }

  // ---- everybody has come to look
  // Each of them has heard something, likes somebody, and has something in their hands or not. Nobody is told what to do.
  #crowd(v, deed) {
    const { L, b } = this,
      to = v.to,
      judge = v.by,
      all = this.#near(judge, 8).filter(q => q !== to && !L.apart(q)),
      // who has only just been to one doesn't leave their work for the next
      news = min(1, (b.day - this.r.crowd) / 20),
      // and after somebody was judged for throwing, the others think twice, for a season
      fear = 0.35 * max(0, 1 - (b.day - this.r.lesson) / 60),
      there = all
        .filter(q => q === deed.by || this.c('crowd') < news * (0.25 + 0.4 * L.temper(q).open))
        .slice(0, 18);
    let said = 0;
    this.r.crowd = b.day;
    if (deed.kind === 'struck' && deed.why.some(w => b.get(w).kind === 'threw')) this.r.lesson = b.day;
    for (const p of there) {
      if (!b.is(p) || !b.is(to) || said > 4) break;
      const t = L.temper(p),
        k = b.knows(p, deed.id),
        by = k && L.believed(k).by,
        truth = k && k.sure > 0.6 && !k.as && deed.by !== to, // they know that it was not this one
        f = L.feel(p, to),
        fj = L.feel(p, judge),
        sealed = this.r.priest[p]?.told.includes(deed.id),
        cross = -0.8 * f + (by === to ? 0.3 * L.hurt(p, deed) : 0),
        spent = (b.day - (this.r.threw[p] ?? -999) < 70 ? 0.5 : 0) + fear * (1.2 - t.bold),
        wrong = (truth || (by && by !== to) ? 0.4 : 0) + 0.45 * max(0, f) - 0.6 * fj,
        [, way] = this.#best(
          [
            [0.5, null],
            [k && p === deed.by && p !== to ? 0.6 * t.dutiful + 0.3 * t.kind + 0.5 * max(0, f) + 0.1 : -1, 'confesses'], // prettier-ignore
            [truth && p !== deed.by ? 0.35 * t.dutiful + 0.35 * t.bold + 0.5 * f - 0.6 * L.feel(p, deed.by) - 0.25 * !!sealed + 0.1 : -1, 'speaks'], // prettier-ignore
            [cross + 0.45 * t.bold - 0.35 * t.dutiful - 0.2 * t.kind + 0.1 - spent, 'throws'],
            [wrong + 0.5 * t.bold - 0.5 * t.dutiful - 0.15 - spent, 'throws at the judge'],
            [0.3 * t.open + 0.35 * cross - 0.2 * t.kind + 0.25, 'laughs'],
            [f > 0.3 ? 0.5 * f + 0.4 * t.kind - (by === to ? 0.25 : 0) + 0.05 : -1, 'stands by'],
            [f > 0.3 && by === to ? 0.35 * t.dutiful + 0.2 * f + 0.2 : -1, 'turns away'],
          ],
          'crowd',
          0.3,
        );
      if (!way) continue;
      said++;
      if (way === 'confesses') this.#aloud(p, deed, v, 'confessed', there);
      else if (way === 'speaks') this.#aloud(p, deed, v, sealed ? 'brokeseal' : 'spokeup', there);
      else if (way === 'throws') this.#throws(p, to, v, cross, there);
      else if (way === 'throws at the judge') this.#throws(p, judge, v, wrong, there);
      else {
        const e = this.#tell({ laughs: 'laughedat', 'stands by': 'stoodby', 'turns away': 'turnedaway' }[way], { by: p, to, why: [v.id] }, p, to); // prettier-ignore
        L.shift(to, p, { laughs: -0.05, 'stands by': 0.15, 'turns away': -0.25 }[way], e);
      }
      if (way === 'confesses' || way === 'speaks') break; // after that nobody looks at the one in the middle
    }
  }
  // The truth, in front of everybody. Who is believed depends on who says it.
  #aloud(p, deed, v, kind, there) {
    const { L, b } = this,
      { by } = deed,
      e = this.#tell(kind, { by: p, to: by === p ? v.to : by, who: [v.to], why: [v.id, deed.id], w: 3 }, there, v.by, v.to); // prettier-ignore
    let sure = 0;
    for (const q of [...there, v.by, v.to]) {
      if (q === by || !b.is(q)) continue;
      const s = kind === 'confessed' ? 0.97 : 0.55 + 0.4 * L.trust(q, p);
      sure += s;
      L.hear(q, deed.id, { how: 'told', from: p, sure: s, as: null });
      const k = b.knows(q, deed.id);
      if (k?.as && k.sure <= s) k.as = null;
    }
    if (by === p) for (const q of [v.to, ...there]) if (b.is(q)) L.shift(q, p, 0.06 + 0.1 * L.temper(q).kind, e, 0.1); // prettier-ignore
    if (!b.is(by) || !L.home(by)) return;
    // Whoever has a post and let somebody else stand there for it: can they stay?
    const post = L.posts().find(o => now(o.held) === by);
    if (!post) return;
    const l = there.filter(q => L.age(q) >= 14 && q !== by && L.home(q) !== L.home(by)),
      no = l.filter(q => L.feel(q, by) + 0.2 * L.temper(q).kind < 0.12 + (by === v.by ? 0.2 : 0));
    if (l.length < 3 || no.length <= l.length / 2 || sure < 2) return;
    const x = this.#tell('ousted', { by: no[0], to: by, who: no.slice(1), what: post.id, n: no.length, why: [e], w: 3, more: { of: l.length, won: true } }, there, by); // prettier-ignore
    b.pass(post.id, 'held', null, x);
    for (const q of this.#near(p)) L.hear(q, x, { sure: 0.95 });
  }
  #throws(p, at, v, anger, there) {
    const { L, b } = this,
      h = L.home(p),
      t = L.temper(p),
      // what is at hand; how hard it is they choose by how angry they are
      l = Object.entries(THROWN).filter(([, o]) => !o.from || L.has(h, o.from) > 10),
      want = cap(0.8 * anger + 0.3 * t.bold - 0.4 * t.kind),
      [, what] = this.#best(
        l.map(([k, o]) => [-1.2 * Math.abs(o.hurt - want), k]),
        'throws',
        0.5,
      ),
      o = THROWN[what],
      luck = this.c('throws'),
      by = there.filter(q => q !== p && q !== at && b.is(q)),
      hit = luck < 0.55 ? at : luck < 0.7 ? this.#one([v.by, v.to, ...by].filter(q => q !== at && q !== p && b.is(q)), 'throws') : null, // prettier-ignore
      where = hit && WHERE[floor(this.c('throws') * WHERE.length)];
    this.r.threw[p] = b.day;
    if (o.from === 'onions')
      b.get(h).holds.onions -= 1; // no food that anybody counts
    else if (o.from) L.lose(h, o.from, 1);
    const e = this.#tell('threw', { by: p, to: at, who: hit && hit !== at ? [hit] : [], what, why: [v.id], w: 2, more: { hit: hit ?? null, where: where || null } }, p, at, v.by); // prettier-ignore
    for (const q of there) if (this.c('throws') < 0.7) L.hear(q, e, { sure: 0.95 });
    if (!hit) return;
    const hurts = o.hurt * (where === 'eye' ? 1.6 : where === 'hat' ? 0 : 1);
    if (hurts > 0.45) {
      const s = this.#tell('struck', { by: p, to: hit, what: where, why: [e], w: 2, more: { with: what, grave: round(60 * min(1.4, hurts)) / 100 } }, p, hit, b.members(L.home(hit) ?? h), v.by); // prettier-ignore
      for (const q of there) if (this.c('throws') < 0.6) L.hear(q, s, { sure: 0.95 });
      if (this.D.r) this.D.r.lame[hit] = b.day + 6 + floor(10 * hurts);
      if (hurts > 1 && where === 'eye' && this.c('throws') < 0.3) {
        const x = this.#tell('losteye', { by: hit, to: p, why: [s], w: 3 }, hit, p, there);
        b.get(hit).more = { ...(b.get(hit).more ?? {}), scar: x, called: 'One-Eye' };
        L.shift(hit, p, -0.5, x);
        L.shift(p, hit, 0.1, x);
      }
    } else if (o.name && !b.get(hit).more?.called && this.c('throws') < 0.35) {
      const x = this.#tell('calledso', { by: this.#one(there, 'throws'), to: hit, what: o.name, why: [e] }, hit, there); // prettier-ignore
      b.get(hit).more = { ...(b.get(hit).more ?? {}), called: o.name, since: x };
    }
  }

  // ---- and what becomes of them
  // The head of the house decides, or they do themselves. Each road needs somebody at the other end of it.
  #road(p, why, innocent) {
    const { L, b, r } = this,
      h = L.home(p),
      age = L.age(p),
      t = L.temper(p);
    if (r.away[p] || r.priest[p] || age < 12 || age > 40 || L.job(p) || L.apart(p) || L.law.out(p)) return;
    const head = L.head(h),
      says = head === p ? p : head,
      s = L.temper(says),
      free = !now(b.get(p).wed) && !L.kin.children(p).some(q => b.is(q) && L.age(q) < 14),
      shame =
        0.12 * b.w.events.filter(e => e.kind === 'punished' && e.to === p).length + (innocent ? 0 : 0.08),
      crafts = L.rest.homes.filter(x => x !== h && b.is(x) && b.members(x).length && b.members(x).length < 7 && b.place(x) === b.place(h) && ['smith', 'baker', 'miller', 'innkeeper', 'fisher', 'woodcutter', 'weaver', 'carpenter'].includes(b.get(x).trade)) // prettier-ignore
        .map(x => [L.feel(L.head(x), p) + 0.6 * L.temper(L.head(x)).kind, x]).sort((x, y) => y[0] - x[0] || id(x[1], y[1]))[0], // prettier-ignore
      kin = this.#kin(p, h),
      [, way] = this.#best(
        [
          [0.62 + 0.2 * (head === p), 'stays'],
          [free && age < 32 && this.on('brothers') ? 0.35 * s.dutiful + 0.2 * t.open + 0.25 * t.dutiful + shame - 0.15 * max(0, L.feel(says, p) - 0.7) + 0.05 : -1, 'brothers'], // prettier-ignore
          [free && age < 24 && crafts?.[0] > 0.3 ? 0.3 + 0.2 * s.kind + 0.3 * min(0.6, crafts[0]) + 0.5 * shame : -1, 'learns'], // prettier-ignore
          [free && kin && b.place(kin) !== b.place(h) ? 0.4 + shame + 0.1 * s.kind : -1, 'kin'],
        ],
        'road',
        0.3,
      );
    if (way === 'stays') return;
    const to = way === 'brothers' ? this.#abbey(h) : way === 'learns' ? crafts[1] : kin,
      e = this.#tell('sentaway', { by: says, to: p, what: { brothers: 'to the brothers', learns: b.get(to).trade, kin: 'to their own' }[way], why: [why], w: 2, more: { innocent } }, b.members(h), b.members(to)); // prettier-ignore
    for (const q of this.#near(p)) if (this.c('road') < 0.6) L.hear(q, e, { sure: 0.95 });
    // Whoever is sent for something they never did does not forget who sent them.
    if (says !== p) L.shift(p, says, innocent ? -0.3 : 0.1 * t.dutiful, e, innocent ? -0.3 : 0);
    this.#moves(p, to, e, way);
    if (way === 'brothers') r.away[p] = { from: h, e, back: b.day + 60 + floor(80 * this.c('road')) };
    if (way === 'learns') this.D.r.done[p + ' ' + ({ baker: 'baking', woodcutter: 'chopping', smith: 'mending', innkeeper: 'baking', fisher: 'carrying' }[b.get(to).trade] ?? 'carpentry')] = 6; // prettier-ignore
  }
  #abbey(h) {
    const { L, b, r } = this;
    if (r.abbey && b.is(r.house)) return r.house;
    const [x, z] = b.get(L.at.town).at;
    r.abbey ??= b.add('places', { name: 'the brothers on the hill', kind: 'abbey', at: [x + 900, z - 700], since: b.day }).id; // prettier-ignore
    if (!L.rest.wild) L.rest.wild = [];
    if (!L.rest.wild.includes(r.abbey)) L.rest.wild.push(r.abbey);
    const { line, folk } = b.get(h);
    r.house = b.household({ line, folk, from: h, trade: 'brothers' }, r.abbey);
    L.rest.homes.push(r.house);
    return r.house;
  }
  // They live on what is given to them, and one day some of them come home as something else.
  #brothers() {
    const { L, b, r } = this;
    if (!r.house || !b.is(r.house)) return;
    const n = b.members(r.house).length;
    if (n && L.has(r.house, 'bread') < 3 * n) L.brings(r.house, 'bread', 4 * n);
    for (const p of Object.keys(r.away)) {
      const x = r.away[p];
      if (!b.is(p) || L.home(p) !== r.house) {
        delete r.away[p];
        continue;
      }
      if (b.day < x.back) continue;
      delete r.away[p];
      const t = L.temper(p),
        home = b.is(x.from) && b.members(x.from).length ? x.from : this.#kin(p, r.house);
      if (!home) continue; // nobody is left: they stay
      const priest = L.age(p) >= 14 && 0.5 * t.dutiful + 0.3 * t.kind + 0.4 * this.c('road') > 0.5,
        e = this.#tell('camehome', { by: p, to: L.head(home), what: priest ? 'priest' : null, why: [x.e], w: 2, place: b.place(home) }, p, b.members(home)); // prettier-ignore
      b.settle(p, home, e, 'home');
      for (const q of this.#near(p)) L.hear(q, e, { sure: 0.95 });
      if (priest) {
        r.priest[p] = { since: b.day, told: [] };
        t.dutiful = min(1, t.dutiful + 0.15);
        for (const q of this.#near(p)) L.shift(q, p, 0.08, e, 0.2);
      }
    }
  }
  // Somebody tells them what they have told nobody. What is heard there is kept, and it does not leave either of them in peace.
  #hears(p) {
    const { L, b, D } = this,
      r = this.r.priest[p];
    if (b.get(p).ill || this.c('hears') > 0.12) return;
    for (const q of this.#near(p)) {
      const e = L.known(q).map(k => b.get(k.of)).find(e => e.by === q && WRONG.includes(e.kind) && b.day - e.day < 90 && !r.told.includes(e.id) && !L.rest.tried?.[e.id + ' ' + q]); // prettier-ignore
      if (!e || 0.4 * L.feel(q, p) + 0.4 * L.temper(q).open + 0.3 * L.trust(q, p) + 0.3 * this.c('hears') < 0.6) continue; // prettier-ignore
      const x = this.#tell('confided', { by: q, to: p, why: [e.id], more: { quiet: true } }, q, p);
      r.told.push(e.id);
      L.hear(p, e.id, { how: 'told', from: q, sure: 1 });
      // "You know what you have to do." They think about it once more.
      delete D.r.asked['sorry' + e.id];
      if (e.to) L.shift(q, e.to[0] === 'h' ? (L.head(e.to) ?? p) : e.to, 0.12, x);
      return;
    }
  }
}
