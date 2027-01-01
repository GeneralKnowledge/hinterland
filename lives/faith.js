// What people make of things they cannot help: a drought, an illness, a bad harvest, a grave. Somebody tries something, and now and then what they
// hoped for comes just then. They say so. Most do not believe them; a few try it too. What fails loses people, or is done more strictly; whoever
// has been wrong too often goes elsewhere with it. Out of that come rites, followers, names, quarrels about how it is done, people who go off to live in
// the wood, customs nobody remembers the beginning of, and somebody whom everything is blamed on. None of them is written anywhere.
//
// Nothing here makes it rain, or anybody well. Whether it helps is never decided by a rite: `step` first looks at what has happened, and then people
// draw their conclusions. The parts of a rite are in base/rites.js. Only after begin(): the sixty of lives/ were measured without it.
import { now } from '../record/form.js';
import { drought, dry, lost, wet, DRY } from '../base/climate.js';
import { FOR, TO, alter, apart, begin, cost, named, odd, ways, wild } from '../base/rites.js';

const YEAR = 96,
  MOST = 2, // how many such things one person has room for
  MOON = 8; // days from full to full, as base/sky.js has it
// How much it says when it comes: a harvest or the end of a drought is seen by everybody, and most who are ill get well anyway, as they know.
const SAYS = { rain: 1, harvest: 0.8, illness: 0.3, hunger: 0.5, child: 1, beasts: 0.25, grief: 0.5 };
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1),
  part = v => Math.round(v * 100) / 100;

export class Faith {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get s() {
    return this.L.rest.faith;
  }
  get on() {
    return !!this.L.rest?.faith;
  }
  // moon: the day of the game that day 0 here was, so that both have the same moon. from: the day of the land's calendar that day 0 here was; the year here begins with
  // the harvest, that one in spring. over: the number of the sky they live under (base/climate.js).
  begin(moon = 0, from = YEAR / 2, over = this.b.w.made?.seed ?? 1) {
    this.L.rest.faith ??= {
      n: 0,
      moon,
      sky: { from, over, rain: 0, dry: 0, until: null, why: null, lost: 0 }, // rain: today; until: the day a drought ends; lost: days of drought this year
      tries: [], // what somebody does by themselves: { by, for, day, until, rite }
      beliefs: [],
      blames: [],
      ill: {}, // who was ill yesterday, and the event
      hungry: {},
      wish: {}, // since when somebody wants word from their dead, or a child
      face: {}, // 'p7 s1': how often p7 has been wrong in front of the people there
      road: {}, // who goes from place to place, and since when they are where they are
    };
    this.L.rest.wild ??= [];
  }
  chance(of = 'faith') {
    return this.L.chance(of);
  }
  // 0: full, 4: new
  get moon() {
    return (((Math.floor(this.b.day) + this.s.moon) % MOON) + MOON) % MOON;
  }
  get season() {
    return Math.floor((this.b.day % YEAR) / 24); // 0 autumn, 1 winter, 2 spring, 3 summer
  }
  // How ready somebody is to see a sign in something. Partly what they are like, partly theirs alone.
  prone(p) {
    const t = this.L.temper(p),
      own = ((+p.slice(1) * 7919) % 97) / 97;
    return cap(0.1 + 0.35 * t.open + 0.4 * own + 0.15 * (1 - t.dutiful), 0, 1);
  }
  get beliefs() {
    return this.s.beliefs.filter(x => x.end === null);
  }
  belief(i) {
    return this.s.beliefs.find(x => x.id === i) ?? null;
  }
  mind(x, p) {
    return x.minds[p] ?? 0;
  }
  // Those who hold to it, most convinced first.
  believers(x, from = 0.05) {
    return Object.keys(x.minds).filter(p => x.minds[p] >= from && this.b.is(p) && this.L.home(p)).sort((p, q) => x.minds[q] - x.minds[p] || id(p, q)); // prettier-ignore
  }
  // What somebody believes in for this, if anything.
  holds(p, wish) {
    return this.beliefs.filter(x => (!wish || x.rite.for === wish) && this.mind(x, p) > 0.05).sort((x, y) => this.mind(y, p) - this.mind(x, p))[0] ?? null; // prettier-ignore
  }
  // Every following that has a name today, with { belief, head, wild, camp, forbidden, ways } in `more`.
  get groups() {
    return this.on ? this.b.w.groups.filter(g => g.kind === 'following' && g.end === null) : [];
  }
  // What two or more of them did together today where they live: { id, when, who }.
  rites() {
    if (!this.on) return [];
    return this.beliefs.filter(x => x.last === this.b.day && x.with?.length > 1).map(x => ({ id: x.id, when: x.rite.when, who: x.with, at: x.shrine && x.shrine.place === x.where ? x.shrine.at : null })); // prettier-ignore
  }
  // For how many days there has been a drought; 0: there is none.
  get drought() {
    return this.on && this.s.sky.why ? this.s.sky.dry : 0;
  }
  group(x) {
    return x.group && this.b.is(x.group) ? this.b.get(x.group) : null;
  }
  of(p) {
    return this.b.w.groups.find(g => g.kind === 'following' && g.end === null && g.members.some(m => m.until === null && m.who === p)) ?? null; // prettier-ignore
  }
  members(g) {
    return g.members.filter(m => m.until === null).map(m => m.who);
  }

  // ---- a day
  step() {
    if (!this.on) return;
    const news = this.#happens();
    this.#credits(news);
    for (const x of this.beliefs) this.#judged(x, news);
    this.#blames(news);
    for (const p of this.L.movers()) if (this.b.is(p) && !this.b.get(p).ill) this.#does(p);
    for (const x of this.beliefs) this.#gathers(x);
    if (this.b.day % 8 === 0) for (const x of this.beliefs) this.#grows(x);
    if (this.b.day % 24 === 0) this.#season();
    this.#roads();
  }

  // ---- the weather. It rains when it rains: nobody's deeds are looked at here.
  #sky() {
    const { b, s } = this,
      { sky } = s,
      day = sky.from + b.day,
      was = sky.dry,
      is = drought(day, sky.over);
    sky.rain = +(wet(day, sky.over).length > 0);
    sky.dry = dry(day, sky.over);
    sky.until = is?.until ? is.until - sky.from : null;
    if (b.day % YEAR === 1) sky.lost = 0;
    if (is) {
      sky.lost = lost(day, sky.over);
      this.L.rest.dear += 0.006; // what is left of last year's grain is worth more
      sky.why ??= b.tell('drought', { place: this.L.at.village, w: 2 }); // nobody has to be told of it
    }
    if (sky.rain && was > DRY && sky.why) {
      const e = b.tell('rain', { place: this.L.at.village, n: was, why: [sky.why], w: 1 });
      sky.why = null;
      return e;
    }
    return null;
  }
  // What a dry year costs the harvest; a year with enough rain gives a little more. On the whole it evens out.
  get yield() {
    return this.on ? 0.05 - Math.min(0.32, 0.011 * this.s.sky.lost) : 0;
  }

  // ---- what has happened since yesterday: { for, good, of (the person, household or place it is about), e, all }
  #happens() {
    const { L, b, s } = this,
      out = [],
      add = (wish, good, of, e) => out.push({ for: wish, good, of, e, place: of[0] === 's' ? of : b.get(of).dead !== undefined && b.get(of).dead !== null ? b.get(e).place : b.place(of) }), // prettier-ignore
      rain = this.#sky();
    if (rain) add('rain', true, L.at.village, rain);
    if (b.day % YEAR === 1 && L.rest.harvest && b.get(L.rest.harvest).what !== 'fair') add('harvest', b.get(L.rest.harvest).what === 'good', L.at.village, L.rest.harvest); // prettier-ignore
    for (const p in s.ill) {
      if (b.is(p) && b.get(p).ill) continue;
      if (b.is(p)) add('illness', true, p, s.ill[p]);
      delete s.ill[p];
    }
    for (const p of L.people()) if (b.get(p).ill) s.ill[p] = b.get(p).ill;
    for (const h in s.hungry)
      if (!L.rest.hungry[h]) {
        if (b.is(h)) add('hunger', true, h, s.hungry[h]);
        delete s.hungry[h];
      }
    for (const h of L.rest.homes)
      if ((L.rest.hungry[h] ?? 0) > 1 && L.hungerOf(h)) s.hungry[h] = L.hungerOf(h);
    // What is in the book since this was last asked.
    const from = s.seen ?? b.w.events.length;
    for (const e of b.w.events.slice(from)) {
      if (e.kind === 'died' && e.what === 'illness' && L.people().length) {
        const near = L.grown().filter(q => L.kin.of(q, e.to)?.near >= 0.5);
        for (const q of near.slice(0, 6)) add('illness', false, q, e.id);
      }
      if (e.kind === 'died') for (const q of L.grown()) if (L.kin.of(q, e.to)?.near >= 0.5 && this.chance() < 0.5) s.wish['grief ' + q] = { day: b.day, e: e.id, who: e.to }; // prettier-ignore
      if (e.kind === 'born' && e.day > 0 && b.is(e.by)) add('child', true, e.by, e.id);
      if (['fox', 'lostcow'].includes(e.kind) && b.is(e.to) && e.to[0] === 'h') add('beasts', false, e.to, e.id); // prettier-ignore
    }
    s.seen = b.w.events.length;
    // Somebody dreams of whom they miss.
    for (const k in s.wish) {
      const [what, p] = k.split(' '),
        w = s.wish[k];
      if (!b.is(p) || !L.home(p) || b.day - w.day > (what === 'child' ? 3 * YEAR : 60)) delete s.wish[k];
      else if (what === 'grief' && this.chance('dreams') < 0.03) {
        add('grief', true, p, b.tell('dreamt', { by: p, to: w.who, place: b.place(p), why: [w.e], w: 1 }));
        delete s.wish[k];
      }
    }
    return out;
  }
  // What somebody cannot help and would like to: { for, push, e, of }, the worst first.
  worries(p) {
    const { L, b, s } = this,
      l = [],
      h = L.home(p),
      { sky } = s,
      farm = b.get(h).trade === 'farmer';
    if (sky.dry > DRY && sky.why) l.push({ for: 'rain', push: cap((farm ? 0.55 : 0.3) + 0.018 * (sky.dry - DRY), 0, 1), e: sky.why, of: L.at.village }); // prettier-ignore
    if (b.day % YEAR > 74 && farm) l.push({ for: 'harvest', push: 0.35 + 0.02 * sky.lost, e: null, of: L.at.village }); // prettier-ignore
    const sick = b.members(h).concat(L.kin.children(p), L.kin.parents(p)).find(q => q !== p && s.ill[q] && b.is(q)); // prettier-ignore
    if (sick) l.push({ for: 'illness', push: 0.35 + 0.4 * Math.max(0, L.feel(p, sick)), e: s.ill[sick], of: sick }); // prettier-ignore
    if (s.hungry[h]) l.push({ for: 'hunger', push: 0.6, e: s.hungry[h], of: h });
    const g = s.wish['grief ' + p];
    if (g) l.push({ for: 'grief', push: 0.6 - (b.day - g.day) / 120, e: g.e, of: p, who: g.who });
    const r = b.get(p);
    if (now(r.wed) && r.sex === 1 && L.age(p) < 40 && L.age(p) > 18 && b.day - r.wed.at(-1).from > 1.5 * YEAR && b.day - Math.max(-9999, ...L.kin.children(p).map(q => b.get(q).born)) > 3 * YEAR) l.push({ for: 'child', push: 0.4, e: null, of: p }); // prettier-ignore
    const lost = s.beasts?.[h];
    if (lost && b.day - lost.day < 30) l.push({ for: 'beasts', push: 0.35, e: lost.e, of: h });
    return l.sort((x, y) => y.push - x.push);
  }
  #life(p) {
    const { L, b, s } = this,
      t = L.temper(p),
      g = s.wish['grief ' + p],
      gone = g?.who ?? L.kin.parents(p).find(q => !b.is(q)) ?? null;
    return { trade: b.get(L.home(p)).trade, ...t, dead: gone, moon: this.moon, winter: this.season === 1 };
  }

  // ---- alone, with a worry: they do something, and perhaps it is given the credit
  #does(p) {
    const { L, b, s } = this,
      l = this.worries(p);
    for (const w of l) {
      const x = this.holds(p, w.for);
      if (x && this.mind(x, p) > 0.2) {
        if (this.chance() < 0.12 * (0.5 + L.temper(p).bold + L.temper(p).open) * this.mind(x, p) * 1.6) this.#tells(p, x); // prettier-ignore
        continue;
      }
      if (s.tries.some(o => o.by === p && o.for === w.for)) continue;
      if (this.chance() < 0.035 * w.push * (0.3 + this.prone(p))) {
        const was = this.beliefs.filter(o => this.mind(o, p) > 0.4)[0] ?? null;
        s.tries.push({ by: p, for: w.for, of: w.of, e: w.e, day: b.day, until: b.day + FOR[w.for].days, rite: begin(() => this.chance('rites'), w.for, this.#life(p), was?.rite), from: was?.id ?? null }); // prettier-ignore
      }
    }
    // Whoever goes from place to place with something to say does little else.
    if (s.road[p] && b.place(p) !== s.way) {
      const x = this.sermon(p);
      if (x && this.chance() < 0.55) this.#tells(p, x);
      return;
    }
    // Without a worry, those who are sure of something speak of it now and then.
    if (!l.length && this.chance() < 0.03) {
      const x = this.holds(p);
      if (x && this.mind(x, p) > 0.45 && L.temper(p).open > 0.35) this.#tells(p, x);
    }
  }
  #meets(x, n, p) {
    // Whether what happened is what p, who holds to x, had hoped for.
    const { L } = this;
    if (n.for !== x.for) return false;
    if (FOR[n.for].all) return true;
    if (this.yours(p)) return n.place === x.place; // the traveller has no family: anybody there will do
    return n.of === p || n.of === x.of || n.of === L.home(p) || (n.of[0] === 'p' && L.home(n.of) === L.home(p)) || (n.of[0] === 'p' && L.kin.of(p, n.of)?.near >= 0.5); // prettier-ignore
  }
  #credits(news) {
    const { b, s, L } = this;
    for (const n of news) if (n.for === 'beasts') (s.beasts ??= {})[n.of] = { day: b.day, e: n.e };
    s.tries = s.tries.filter(o => {
      if (!b.is(o.by) || !L.home(o.by)) return false;
      const n = news.find(x => this.#meets(o, x, o.by)),
        quiet = !n && FOR[o.for].quiet && b.day >= o.until;
      if (n && !n.good) return false;
      if (!n && !quiet) return b.day < o.until;
      const prone = this.prone(o.by);
      if (this.chance() > SAYS[o.for] * (0.15 + 0.85 * prone)) return false; // it would have happened anyway
      const like = this.beliefs.find(x => x.rite.for === o.for && apart(x.rite, o.rite) < 0.2);
      if (like) {
        like.minds[o.by] = Math.max(this.mind(like, o.by), 0.4);
        return false;
      }
      const why = [n?.e ?? o.e].filter(Boolean),
        x = this.#made(o.by, o.rite, { from: o.from, why });
      x.minds[o.by] = part(0.4 + 0.3 * prone);
      x.hits = 1;
      return false;
    });
  }
  #made(p, rite, { from = null, why = [], kind = 'sign', place = null } = {}) {
    const { b, s, L } = this,
      x = { id: ++s.n, by: p, day: b.day, from, rite, minds: {}, heard: {}, hits: 0, misses: 0, last: null, hope: null, group: null, custom: null, end: null }; // prettier-ignore
    x.why = b.tell(kind, { by: p, place: place ?? b.place(p), why, w: 1, more: { belief: x.id, for: rite.for, rite: { act: rite.act, to: rite.to } } }); // prettier-ignore
    for (const k of ['act', 'to']) rite.because[k] ??= why[0] ?? x.why;
    L.hear(p, x.why);
    s.beliefs.push(x);
    return x;
  }

  // A custom older than this record can tell: by whom and when it was begun, and how sure those are who hold to it now. For graves.js.
  keeps({ by, place, day, rite, minds }) {
    const { b, s } = this,
      x = { id: ++s.n, by, day, from: null, rite, minds, heard: {}, hits: 3, misses: 1, last: null, hope: null, group: null, custom: place, end: null }; // prettier-ignore
    x.why = b.tell('custom', { by, place, n: Object.keys(minds).length, day, w: 3, more: { belief: x.id } });
    rite.because = { act: x.why, to: x.why };
    s.beliefs.push(x);
    return x;
  }

  // ---- the traveller, who may have something to say as well. Nobody helps them: the same trust, the same coincidences, the same neighbours.
  yours(p) {
    return !!p && p === this.L.rest.you;
  }
  // What the traveller preaches, if anything.
  get mine() {
    return this.on && this.L.rest.you
      ? (this.beliefs.find(x => this.yours(x.led ?? x.by) && !x.left) ?? null)
      : null;
  }
  // Whoever is not heard of for half a year is not asked any more.
  leads(x) {
    return !x.left && this.b.day - (x.seen ?? x.day) < YEAR / 2;
  }
  // They say what should be done. rite: its for, act, to, when and gift.
  invents(rite, place = this.L.at.town) {
    if (this.mine) return null;
    const { you } = this.L,
      x = this.#made(you, { ...rite, where: TO[rite.to].at, also: [], rules: [], mark: null, who: null, because: {} }, { place }); // prettier-ignore
    x.minds[you] = 1;
    x.seen = this.b.day;
    return x;
  }
  // They tell p of it. { joined, why: what spoke most against it or for it }, or null: p has been told not long ago, or holds to it already.
  preaches(p) {
    const { L, b } = this,
      x = this.mine;
    if (!x || L.age(p) < 14 || this.mind(x, p) > 0.05 || b.day - (x.heard[p] ?? -99) <= 16) return null;
    x.seen = b.day;
    if (!x.told) x.told = b.tell('claimed', { by: L.you, place: b.place(p), why: [x.why], w: 1, more: { belief: x.id, for: x.rite.for } }); // prettier-ignore
    const joined = this.hears(p, L.you, x),
      l = Object.entries(this.said).sort((v, w) => v[1] - w[1]);
    if (!joined && L.feel(p, L.you) < -0.1) L.shift(p, L.you, -0.03);
    return { joined, why: joined ? l.at(-1)[0] : l[0][1] < -0.12 ? l[0][0] : !this.said.need ? 'need' : 'trust' }; // prettier-ignore
  }
  // They stand up before everybody there and say it. Says how many there were to hear it, and who will try.
  calls(place) {
    const { L, b } = this,
      x = this.mine;
    if (!x || x.called === b.day) return null;
    x.called = b.day;
    const l = L.grown().filter(q => b.place(q) === place && !b.get(q).ill && this.mind(x, q) < 0.05 && L.feel(q, L.you) > -0.4 && b.day - (x.heard[q] ?? -99) > 16 && this.chance() < 0.4).slice(0, 8), // prettier-ignore
      joined = l.filter(q => this.preaches(q)?.joined);
    return { heard: l.length, joined };
  }
  // Is there anybody in that place who has this worry now?
  wanted(x, place) {
    return this.L.grown().some(
      p => this.b.place(p) === place && this.worries(p).some(w => w.for === x.rite.for),
    );
  }
  // Why it cannot be done there now, or null: 'moon', 'soon' (it was done a day or two ago), 'nobody' (has that worry).
  hinders(x, place) {
    const { when } = x.rite;
    if (when === 'full moon' ? this.moon !== 0 : when === 'new moon' ? this.moon !== 4 : false) return 'moon';
    if (this.b.day - (x.last ?? -99) < 3) return 'soon';
    return this.wanted(x, place) ? null : 'nobody';
  }
  // They do it, with whoever there comes along. From then on it either helps or it does not. Says who came, or null.
  performs(place) {
    const { L, b } = this,
      x = this.mine;
    if (!x || this.hinders(x, place)) return null;
    const l = this.believers(x).filter(p => b.place(p) === place && !b.get(p).ill && this.chance() < 0.25 + 1.1 * x.minds[p]); // prettier-ignore
    Object.assign(x, { last: b.day, where: place, with: l, seen: b.day });
    if (x.rite.gift && l.length) this.#gives(x, l);
    for (const p of l) L.shift(p, L.you, 0.02);
    const who = [L.you, ...l];
    if (x.hope) x.hope.who = [...new Set([...x.hope.who, ...who])].sort(id);
    else x.hope = { since: b.day, until: b.day + FOR[x.rite.for].days, for: x.rite.for, who, place };
    return l;
  }
  // From now on it is done differently. part: 'act', 'to', 'when' or 'gift'. Those who were sure of the old way are a little less so.
  changes(part_, is) {
    const { L, b } = this,
      x = this.mine;
    if (!x || x.rite[part_] === is) return;
    x.rite = { ...x.rite, [part_]: is, because: { ...x.rite.because } };
    if (part_ === 'to' && !x.shrine) x.rite.where = TO[is].at;
    x.seen = b.day;
    const e = b.tell('stricter', { by: L.you, place: this.whereof(x), why: [x.why], w: 1, more: { belief: x.id, what: part_, is } }); // prettier-ignore
    x.rite.because[part_] = e;
    for (const p of this.believers(x)) {
      L.hear(p, e);
      x.minds[p] = part(x.minds[p] * 0.9);
      if (x.minds[p] < 0.08) this.#stops(x, p);
    }
  }
  // Something the traveller has built is where it is done from now on. at: [x, z].
  hallows(place, at) {
    const x = this.mine;
    if (!x) return;
    x.shrine = { place, at };
    x.rite = { ...x.rite, where: 'shrine' };
    x.seen = this.b.day;
  }
  // They have had enough of it. Whoever still believes in it goes on without them.
  leaves() {
    const x = this.mine;
    if (x) x.left = this.b.day;
  }

  // ---- telling somebody, and what they make of it. The same trust decides as everywhere else: whoever kept their word is listened to.
  #tells(p, x) {
    const { L, b } = this,
      place = b.place(p),
      l = L.grown().filter(q => q !== p && b.place(q) === place && L.feel(p, q) > -0.4 && this.mind(x, q) < 0.05 && b.day - (x.heard[q] ?? -99) > 16); // prettier-ignore
    if (!l.length) return;
    // To those who have the same worry, or whom they like best of a few they come across. A bold one stands in the middle of the place.
    const n = L.temper(p).bold > 0.6 ? 5 : 2,
      whom = Array.from({ length: n }, () => l[Math.floor(this.chance() * l.length)]);
    if (!x.told) {
      x.told = b.tell('claimed', { by: p, place, why: [x.why], w: 1, more: { belief: x.id, for: x.rite.for } }); // prettier-ignore
      L.hear(p, x.told);
    }
    for (const q of new Set(whom)) this.hears(q, p, x);
  }
  // What speaks for it and what against it, for q, who hears it from p.
  weighs(q, p, x) {
    const { L } = this,
      t = L.temper(q),
      w = this.worries(q).find(o => o.for === x.rite.for),
      near = this.believers(x).filter(o => o !== p && o !== q && L.feel(q, o) > 0.2),
      other = this.holds(q, x.rite.for),
      parent = x.from && this.belief(x.from) && this.mind(this.belief(x.from), q) > 0.3,
      g = this.group(x);
    return {
      trust: part(0.55 * L.trust(q, p)),
      tie: part(0.35 * L.feel(q, p)),
      need: part(0.5 * (w?.push ?? 0)),
      voice: part(0.2 * (L.temper(p).bold - 0.35)), // some are listened to because they stand there as if they knew
      others: part(Math.min(0.35, 0.12 * near.length)),
      proof: part((0.45 * SAYS[x.rite.for] * (x.hits - 0.6 * x.misses)) / (x.hits + x.misses + 2)),
      prone: part(0.3 * this.prone(q)),
      owing: L.rest.sway && !this.yours(p) ? part(0.2 * L.sway.needs(L.home(q), L.home(p))) : 0,
      kin: parent ? 0.3 : 0,
      cost: -part(cost(x.rite)),
      other: other && other !== x ? -part(0.5 * this.mind(other, q)) : 0,
      wrong: this.yours(p) ? -part(Math.min(0.4, 0.08 * (this.s.face[p + ' ' + this.b.place(q)] ?? 0))) : 0, // they have seen how it went
      unknown: this.yours(p) ? -part(0.14 * (1 - cap(L.feel(q, p) / 0.25, 0, 1))) : 0, // from nowhere, and of no family
      seen: x.shrine && x.shrine.place === this.b.place(q) ? 0.08 : 0, // something stands there for it
      duty: g?.more.forbidden ? -part(0.4 * t.dutiful) : 0,
      ...(L.company.on && this.#standing(q, p, x)),
    };
  }
  // Somebody who has been right about the sky wonders why it was them, and may find something to ask of others.
  moved(p, why) {
    if (this.chance() > 0.4 + this.prone(p)) return null;
    const wish = this.worries(p)[0]?.for ?? 'harvest',
      x = this.#made(
        p,
        begin(() => this.chance('rites'), wish, this.#life(p)),
        { why: [why] },
      );
    x.minds[p] = 0.8;
    x.hits = 1;
    return x;
  }
  // The same, from what p is to q beside what they say (poor.js, omens.js, company.js).
  #standing(q, p, x) {
    const { L } = this,
      place = this.b.place(q),
      rule = L.company.rule(place),
      crowd = L.company.with(p).filter(o => o !== q).length;
    return {
      low: part(0.4 * L.poor.low(q)), // whoever has nothing to hold on to
      fed: part(Math.min(0.3, 0.05 * L.poor.fed(q, p))),
      awe: L.signs.afraid ? part(0.22 * this.prone(q)) : 0, // the sun has gone dark, and somebody seems to know what to do
      with: L.company.of(q) === p ? 0.2 : 0,
      seer: part(cap(0.12 * L.omens.seer(p, place), -0.25, 0.3)), // they knew what would happen
      crowd: part(Math.min(4, crowd) * 0.05 * (L.temper(q).kind - 0.35)), // to some it speaks for somebody that beggars go with them, to others against
      sham: L.company.sham(q, p) ? -0.3 : 0,
      rule: rule ? part((rule === x ? 0.3 : -0.3) * L.temper(q).dutiful) : 0,
    };
  }
  // saw: they have just seen it come true, after they had been told that it would.
  hears(q, p, x, saw = 0) {
    const { L, b } = this,
      because = { ...this.weighs(q, p, x), ...(saw && { saw }) },
      sum =
        Object.values(because).reduce((a, v) => a + v, 0) +
        (this.yours(p) ? 0.55 : 0.3) * (this.chance('minds') - 0.5);
    x.heard[q] = b.day;
    if (x.told) L.hear(q, x.told, { how: 'told', from: b.knows(p, x.told) ? p : null, sure: 0.9 });
    if (this.yours(p)) this.said = because; // for the page: what decided it
    if (sum < 0.8 || this.beliefs.filter(o => this.mind(o, q) > 0.2).length >= MOST) return false;
    x.minds[q] = part(0.14 + 0.2 * L.trust(q, p));
    // The first few are worth remembering by name; after that it is a crowd.
    if ((x.joined = (x.joined ?? 0) + 1) <= 4) {
      const e = b.tell('tried', { by: q, to: p, place: b.place(q), why: [x.told ?? x.why], w: 1, more: { belief: x.id, because: Object.fromEntries(Object.entries(because).filter(o => o[1])) } }); // prettier-ignore
      L.hear(q, e);
      L.hear(p, e);
    }
    return true;
  }

  // ---- doing it together
  #active(x) {
    return this.believers(x).filter(p => this.worries(p).some(w => w.for === x.rite.for));
  }
  #due(x, moved) {
    const { b } = this,
      { when } = x.rite,
      old = b.day - (x.last ?? -99);
    if (when === 'full moon' ? this.moon !== 0 : when === 'new moon' ? this.moon !== 4 : old < 3)
      return false;
    return moved || (this.group(x) && old >= 8) || (x.custom && old >= YEAR / 2);
  }
  #gathers(x) {
    const { L, b } = this,
      worried = this.#active(x);
    if (!this.#due(x, worried.length)) return;
    // Everybody where they live: whoever is in the wood does it there.
    const all = this.believers(x).filter(p => !b.get(p).ill && this.chance() < 0.25 + 1.1 * x.minds[p]),
      place = b.place(all[0] ?? '') ?? null,
      l = place ? all.filter(p => b.place(p) === place) : [];
    if (!l.length) return;
    x.last = b.day;
    x.where = place;
    x.with = l;
    if (x.rite.gift) this.#gives(x, l);
    if (l.length < 13)
      for (const p of l) for (const q of l) if (p !== q && L.feel(p, q) < 0.6) L.shift(p, q, 0.012);
    for (const p of l) L.trips.push({ who: p, to: 'rite', belief: x.id });
    if (worried.length && !x.hope)
      x.hope = { since: b.day, until: b.day + FOR[x.rite.for].days, for: x.rite.for, who: l, e: this.worries(worried[0]).find(w => w.for === x.rite.for).e }; // prettier-ignore
    else if (x.hope) x.hope.who = [...new Set([...x.hope.who, ...l])].sort(id);
  }
  // They come together for it on a day everybody keeps (feasts.js). Nothing is hoped for from that alone.
  meets(x, place, l) {
    Object.assign(x, { last: this.b.day, where: place, with: l });
    if (l.length < 13) for (const p of l) for (const q of l) if (p !== q && this.L.feel(p, q) < 0.6) this.L.shift(p, q, 0.004); // prettier-ignore
  }
  // Something is given up for it by whoever can spare it, and is really gone.
  #gives(x, l) {
    const { L, b } = this,
      what = x.rite.gift,
      homes = [...new Set(l.map(p => L.home(p)))].filter(h => L.has(h, what) >= (what === 'coin' ? 12 : 2) && (what === 'coin' || L.lasts(h) > 3)).sort((g, h) => L.has(h, what) - L.has(g, what) || id(g, h)), // prettier-ignore
      h = homes[0];
    if (!h) return;
    if (what === 'coin') L.leaves(h, 'coin', 1);
    else if (what === 'hen') b.get(h).holds.hen--;
    else L.lose(h, what, 1);
    x.given = (x.given ?? 0) + 1;
  }

  // ---- it helped, or it did not
  #judged(x, news) {
    const { b } = this,
      { hope } = x;
    if (!hope) return;
    const n = news.find(o => hope.who.some(p => b.is(p) && this.#meets(hope, o, p)) && b.day > hope.since),
      quiet = FOR[hope.for].quiet;
    if (n ? n.good : quiet && b.day >= hope.until) this.#worked(x, n);
    else if (n || b.day >= hope.until) this.#failed(x, n);
  }
  #worked(x, n) {
    const { L, b } = this,
      head = this.head(x),
      size = SAYS[x.rite.for];
    x.hits++;
    const who = x.hope.who.filter(p => b.is(p) && this.mind(x, p));
    let e = null;
    if (n && (who.length > 1 || this.s.road[head] || this.yours(head)) && (x.hits < 4 || size > 0.6)) {
      e = b.tell('seemed', { by: head, who, place: x.where, n: who.length, why: [n.e, x.why], w: 2, more: { belief: x.id, for: x.rite.for } }); // prettier-ignore
      // Whoever lives there sees that they had done it, and that it came.
      for (const q of L.grown())
        if (b.place(q) === x.where && (who.includes(q) || this.chance('seen') < 0.6)) {
          L.hear(q, e);
          if (!who.includes(q)) {
            const told = x.heard[q] !== undefined;
            L.shift(q, head, 0.03, e, told ? 0.12 : 0.05);
            if (told && !this.mind(x, q))
              this.hears(q, head, x, part((this.s.road[head] || this.yours(head) ? 0.7 : 0.45) * size)); // of a stranger they know nothing else
          }
        }
    }
    for (const p of who) {
      x.minds[p] = part(x.minds[p] + size * (0.12 + 0.3 * this.prone(p)) * (1 - x.minds[p]));
      if (p !== head) L.shift(p, head, 0.05 * size, e, 0.1 * size);
    }
    if (n) this.#face(head, x.where, -2);
    if (n && this.s.road[head]) this.s.road[head].day = b.day; // nobody leaves when they have just been right
    x.hope = null;
  }
  #failed(x, n) {
    const { L, b, s } = this,
      head = this.head(x),
      size = n ? 1.4 : 1,
      who = x.hope.who.filter(p => b.is(p) && this.mind(x, p));
    x.misses++;
    x.hope = null;
    for (const p of who) {
      const c = x.minds[p];
      // Whoever is sure of it says that it was done badly; whoever only tried says that it does not work.
      x.minds[p] = part(c - size * (0.05 + 0.16 * (1 - this.prone(p))) * (1.15 - c));
      if (s.road[p] && x.by === p) x.minds[p] = Math.max(0.35, x.minds[p]); // or they would have stayed at home
      if (p !== head) L.shift(p, head, 0, null, -0.07 * (1 - c) * size);
      if (x.minds[p] < 0.08 && p !== head) this.#stops(x, p);
    }
    if (who.length > 1 || ((s.road[head] || this.yours(head)) && Object.keys(x.heard).length > 2))
      this.#face(head, x.where, 1);
    // They try to do it better. Two who both know how do not always agree. The traveller decides alone what to change (changes), and may lose people over it.
    if (this.yours(head)) {
      const other = who.find(p => p !== head && this.mind(x, p) > 0.32 && L.temper(p).bold > 0.45 && L.feel(p, head) + L.trust(p, head) < 0.7); // prettier-ignore
      if (other && this.chance() < 0.4) this.#splits(x, other);
      return;
    }
    if (!b.is(head) || !L.home(head)) return;
    if (this.chance() > 0.35 + 0.3 * L.temper(head).bold) return;
    const sure = who.filter(p => p !== head && this.mind(x, p) > 0.32 && L.temper(p).bold > 0.45 && L.feel(p, head) + L.trust(p, head) < 1.05), // prettier-ignore
      a = alter(() => this.chance('rites'), x.rite, L.temper(head));
    if (sure.length && this.#splits(x, sure[0])) return;
    x.rite = a.rite;
    const e = b.tell('stricter', { by: head, place: x.where, why: [n?.e ?? s.sky.why ?? x.why].filter(Boolean), w: 1, more: { belief: x.id, what: a.what, is: a.is } }); // prettier-ignore
    a.rite.because[a.what] = e;
    for (const p of who) L.hear(p, e);
  }
  #face(p, place, n) {
    const { face } = this.s,
      key = p + ' ' + place;
    face[key] = Math.max(0, (face[key] ?? 0) + n);
    if (!face[key]) delete face[key];
  }
  #stops(x, p, why = null) {
    delete x.minds[p];
    const g = this.group(x);
    if (g && this.members(g).includes(p)) this.b.leave(g.id, 'members', p, why);
  }
  // Who speaks for it: whoever began it, as long as they live and still believe in it; then whoever is surest.
  head(x) {
    const { b, L } = this,
      g = this.group(x),
      first = x.led ?? g?.more.head ?? x.by;
    if (this.yours(first)) return this.leads(x) ? first : (this.believers(x)[0] ?? first);
    if (b.is(first) && L.home(first) && this.mind(x, first) > 0.1) return first;
    return this.believers(x)[0] ?? x.by;
  }
  // Where whoever speaks for it is to be found. The traveller lives nowhere: where it was last done, or where most of it is.
  whereof(x) {
    const { b, L } = this,
      h = this.head(x);
    return (!this.yours(h) && b.place(h)) || x.shrine?.place || x.where || b.place(this.believers(x)[0] ?? '') || L.at.town; // prettier-ignore
  }
  // The traveller does as they do, as one of them. Whoever leads it wants to know them a little, the more so if it is kept from strangers.
  admits(x) {
    const h = this.head(x),
      shy = x.rite.rules.includes('no strangers') || this.group(x)?.more.forbidden;
    return !this.mine && !this.yours(h) && this.b.is(h) && this.L.feel(h, this.L.you) > (shy ? 0.2 : 0.05);
  }
  enters(x) {
    if (!this.admits(x)) return false;
    x.minds[this.L.you] = 0.5;
    this.s.part = x.id;
    return true;
  }
  // What the traveller is one of, but does not lead.
  get part() {
    const x = this.on && this.s.part ? this.belief(this.s.part) : null;
    return x && x.end === null && this.L.rest.you && this.mind(x, this.L.rest.you) && !this.yours(this.head(x)) ? x : null; // prettier-ignore
  }
  // They did it together today, and the traveller was there. Those who were get to know them.
  attends(place) {
    const { L, b } = this,
      x = this.part;
    if (!x || x.last !== b.day || x.where !== place || this.s.attended === b.day) return null;
    this.s.attended = b.day;
    for (const p of x.with) L.shift(p, L.you, 0.05 * (1 - Math.max(0, L.feel(p, L.you))), null, 0.03);
    return x.with;
  }
  // It has another head now. Whoever was put out may go on with those who are theirs.
  passes(x, p, was, why) {
    const { b, L } = this,
      g = this.group(x);
    x.led = p;
    x.left = undefined;
    x.seen = b.day;
    if (g) g.more.head = p;
    if (this.yours(p)) this.s.part = null;
    if (b.is(was) && L.home(was)) {
      const y = this.#splits(x, was);
      if (!y) this.#stops(x, was, why);
    }
  }
  // p is no longer one of them.
  puts(x, p, why) {
    if (this.yours(p)) {
      delete x.minds[p];
      this.s.part = null;
    } else this.#stops(x, p, why);
  }
  // The same thing done in another way by those who trust them more.
  #splits(x, p) {
    const { L, b } = this,
      head = this.head(x),
      mine = this.believers(x, 0.1).filter(q => q !== head && (q === p || L.feel(q, p) + L.trust(q, p) > L.feel(q, head) + L.trust(q, head) + 0.05)); // prettier-ignore
    if (mine.length < 2) return false;
    const a = alter(() => this.chance('rites'), x.rite, L.temper(p)),
      y = this.#made(p, a.rite, { from: x.id, why: [x.why], kind: 'split' });
    Object.assign(y, { hits: x.hits, misses: x.misses });
    for (const q of mine) {
      y.minds[q] = Math.max(0.35, x.minds[q]);
      this.#stops(x, q, y.why);
      if (q !== p) L.hear(q, y.why);
    }
    L.hear(head, y.why);
    L.shift(head, p, -0.35, y.why, -0.2);
    L.shift(p, head, -0.25, y.why, -0.15);
    return true;
  }

  // ---- from a habit of a few to people with a name
  #grows(x) {
    const { L, b, s } = this,
      l = this.believers(x),
      g = this.group(x),
      sure = l.filter(p => x.minds[p] > 0.42 && (!this.of(p) || this.of(p) === g));
    if (!l.length) {
      if (g) this.#over(x, g, 'nobody left');
      if (!this.yours(x.led ?? x.by) || x.left) x.end = b.day; // the traveller may go on alone
      return;
    }
    if (!g && !x.custom && sure.length >= 4 && new Set(sure.map(p => L.home(p))).size > 1 && x.hits > 1 && b.day - x.day > 24 && b.day - (x.over ?? -999) > YEAR) this.#founds(x, sure); // prettier-ignore
    if (!g) return;
    const { more } = g,
      head = this.head(x);
    for (const p of sure) if (!this.members(g).includes(p) && !this.of(p)) b.join(g.id, 'members', p, x.why);
    for (const p of this.members(g)) if (!b.is(p) || this.mind(x, p) < 0.2) b.leave(g.id, 'members', p, null);
    if (head !== more.head && b.is(head)) {
      const e = b.tell('follows', { by: head, to: more.head, place: this.whereof(x), what: g.id, w: 2 });
      more.head = head;
      for (const p of this.members(g)) L.hear(p, e);
    }
    if (this.members(g).length < (more.wild ? 2 : 3)) return this.#over(x, g, 'too few');
    more.ways = ways(x.rite, this.members(g).length);
    // Others look at it: a little askance, the more so the stranger it is. Those in charge may forbid it.
    const place = this.whereof(x),
      strange = odd(x.rite);
    if (more.wild) return this.#wilds(x, g);
    for (const q of L.grown())
      if (b.place(q) === place && this.mind(x, q) < 0.05)
        L.shift(q, head, -0.09 * strange * (0.4 + L.temper(q).dutiful), g.why);
    const boss = L.posts().find(o => o.what === 'leader' && o.of === place),
      lead = boss && now(boss.held);
    if (
      lead &&
      !more.forbidden &&
      !this.mind(x, lead) &&
      b.day - g.since > 16 &&
      this.chance() <
        (L.company.rule(place) && L.company.rule(place) !== x ? 0.5 : 0) +
          strange * (0.3 + 0.6 * L.temper(lead).dutiful - 0.5 * L.feel(lead, head))
    ) {
      // prettier-ignore
      more.forbidden = b.tell('forbade', { by: lead, to: head, place, what: g.id, why: [g.why], w: 2, more: { because: { strange: part(strange), duty: L.temper(lead).dutiful, tie: part(L.feel(lead, head)) } } }); // prettier-ignore
      for (const q of L.grown()) if (b.place(q) === place) L.hear(q, more.forbidden, { sure: 0.95 });
      for (const p of l) {
        L.shift(p, lead, -0.2 * x.minds[p], more.forbidden, -0.1);
        if (x.minds[p] < 0.45 * L.temper(p).dutiful + 0.1 && p !== head) this.#stops(x, p, more.forbidden);
      }
    }
    if (!this.yours(head)) this.#away(x, g); // whoever follows the traveller would have to be led there
  }
  #founds(x, sure) {
    const { L, b } = this,
      head = this.head(x),
      place = this.whereof(x);
    x.rite.mark = TO[x.rite.to].mark;
    const taken = b.w.groups.map(o => o.name),
      name = named(() => this.chance('rites'), x.rite, { head: this.yours(head) ? 'the Stranger' : b.get(head).name, place: b.get(place).name ?? 'the wood' }, taken), // prettier-ignore
      g = b.add('groups', { kind: 'following', name, place, since: b.day, more: { belief: x.id, head, wild: false, forbidden: null, ways: ways(x.rite, sure.length) } }), // prettier-ignore
      e = b.tell('founded', { by: head, who: sure, place, what: g.id, n: sure.length, why: [x.why], w: 3 });
    g.why = e;
    x.group = g.id;
    for (const p of sure) if (!this.of(p)) b.join(g.id, 'members', p, e);
    for (const q of L.grown()) if (b.place(q) === place) L.hear(q, e, { sure: 0.95 });
  }
  #over(x, g, how) {
    const { b, L } = this,
      place = g.place,
      e = b.tell('ended', { by: b.is(g.more.head) ? g.more.head : null, place, what: g.id, why: [g.why], w: 2, more: { how } }); // prettier-ignore
    for (const q of L.grown()) if (b.place(q) === place) L.hear(q, e);
    g.more.wild = false;
    x.group = null;
    x.over = b.day;
    b.end(g.id, e);
  }

  // ---- off to the wood. What pulls and what pushes them, all of it things that happened.
  pressure(x, g) {
    const { L, b } = this,
      l = this.members(g),
      place = b.place(this.head(x)),
      rest = L.grown().filter(q => b.place(q) === place && !l.includes(q)),
      cold = rest.length ? l.reduce((a, p) => a + rest.reduce((c, q) => c + L.feel(p, q), 0) / rest.length, 0) / l.length : 0; // prettier-ignore
    return {
      rite: part(0.45 * wild(x.rite)),
      forbidden: g.more.forbidden ? 0.4 : 0,
      hunger: l.some(p => this.s.hungry[L.home(p)]) ? 0.15 : 0,
      shunned: this.s.blames.some(o => o.shunned && l.includes(o.of)) ? 0.3 : 0,
      cold: part(cap(0.12 - 0.6 * cold, 0, 0.3)),
    };
  }
  #away(x, g) {
    const { L, b, s } = this,
      because = this.pressure(x, g),
      sum = Object.values(because).reduce((a, v) => a + v, 0),
      head = this.head(x);
    if (this.season === 1 || sum + 0.2 * (L.temper(head).bold - 0.5) < 0.26 || this.chance() > 0.25) return;
    const sure = this.members(g).filter(p => x.minds[p] > 0.32 && !b.get(p).ill && L.home(p)), // whoever was sent away or is not at home (slots.js, missing.js) is not there to go
      go = sure.filter(p => {
        // Whoever has a husband or wife who does not believe in it has to be very sure
        const w = now(b.get(p).wed);
        return !w || sure.includes(w) || x.minds[p] > 0.8;
      });
    // so few stay that there would be no village to leave: then it is not they who go
    const out = L.grown().filter(p => b.get(b.place(p)).kind === 'camp').length;
    if (go.length < 3 || !go.includes(head) || go.length + out > L.grown().length * 0.3) return;
    const from = b.place(head),
      e = b.tell('wentwild', { by: head, who: go, place: from, what: g.id, why: [g.more.forbidden ?? g.why], w: 3, more: { because } }), // prettier-ignore
      at = this.site?.(b.get(from).at, g) ?? this.#site(b.get(from).at),
      camp = b.add('places', { name: `the camp of ${g.name.replace(/^the /, 'the ')}`, kind: 'camp', at, by: head, from, why: e, since: b.day }).id; // prettier-ignore
    L.rest.wild.push(camp);
    const homes = new Map();
    for (const p of go) {
      const post = L.job(p),
        was = L.home(p);
      if (post) b.pass(post.id, 'held', null, e);
      if (!homes.has(was)) homes.set(was, []);
      homes.get(was).push(p);
    }
    for (const [h, l] of homes) {
      const grown = b.members(h).filter(p => L.age(p) >= 14);
      if (grown.every(p => l.includes(p))) {
        // the whole house goes, with what it has
        b.move(h, camp, e, 'wild');
        b.get(h).trade = 'hunter';
        L.unhouse(h, e);
      } else this.#leaves(h, l, camp, e, 'hunter');
      for (const q of grown) if (!l.includes(q)) for (const p of l) if (L.feel(q, p) > 0.4) L.shift(q, head, -0.3, e); // prettier-ignore
    }
    Object.assign(g.more, { wild: true, camp });
    g.place = camp;
    for (const q of L.people()) if (L.age(q) > 6) L.hear(q, e, { sure: 1 });
    for (const y of this.beliefs) if (y !== x) for (const p of go) if (this.mind(y, p) && this.group(y)) this.#stops(y, p, e); // prettier-ignore
    s.away = (s.away ?? 0) + 1;
  }
  // Some of a household, with their share of what there is, into one of their own.
  #leaves(h, l, place, why, trade) {
    const { b, L } = this,
      n = b.members(h).length,
      to = b.household({ line: b.get(l[0]).line, folk: b.get(l[0]).folk, from: h, trade }, place, why, 'left'); // prettier-ignore
    L.rest.homes.push(to);
    for (const what of ['coin', 'grain', 'meat', 'bread', 'cheese']) {
      const k = Math.floor((L.has(h, what) * l.length) / n);
      if (k > 0) b.take(h, to, what, k);
    }
    for (const p of l) b.settle(p, to, why, 'left');
    return to;
  }
  // A place for them where the game has no opinion: some way off, in no particular direction.
  #site([x, z]) {
    const a = this.chance('places') * 8,
      r = 500 + 500 * this.chance('places'),
      u = a % 2 < 1 ? a % 1 : 1 - (a % 1), // round a square: no sines, which browsers differ in
      side = Math.floor(a / 2);
    return [[u, 1], [1, -u], [-u, -1], [-1, u]][side].map((v, i) => Math.round((i ? z : x) + v * r)); // prettier-ignore
  }
  #wilds(x, g) {
    const { b, L } = this,
      camp = g.more.camp,
      there = this.members(g).filter(p => b.place(p) === camp);
    // Who is no longer sure, or cold and hungry, goes back to their own people.
    for (const p of there) {
      if (!b.is(p) || b.place(p) !== camp || this.age(p) < 14) continue;
      const h = L.home(p),
        need = (L.rest.hungry[h] ?? 0) > 3 ? 0.25 : 0,
        winter = this.season === 1 ? 0.08 : 0,
        miss = Math.max(
          0,
          ...L.grown()
            .filter(q => b.place(q) !== camp)
            .map(q => L.feel(p, q)),
        );
      if (this.mind(x, p) > 0.22 + need + winter + 0.12 * miss) continue;
      this.#returns(x, g, p, h);
    }
    if (!this.members(g).some(p => b.place(p) === camp)) this.#over(x, g, 'went home');
  }
  age(p) {
    return this.L.age(p);
  }
  #returns(x, g, p, h) {
    const { b, L } = this,
      kin = L.grown().filter(q => L.home(q) !== h && ![...L.rest.wild].includes(b.place(q)) && b.members(L.home(q)).length < 8).sort((y, z) => L.feel(p, z) - L.feel(p, y) || id(y, z))[0]; // prettier-ignore
    if (!kin) return;
    const e = b.tell('cameback', { by: p, to: kin, place: b.place(kin), what: g.id, why: [g.why], w: 2 }),
      kids = L.kin.children(p).filter(q => b.is(q) && L.home(q) === h && L.age(q) < 14);
    this.#stops(x, p, e);
    for (const q of [p, ...kids]) b.settle(q, L.home(kin), e, 'came back');
    L.emptied(h, L.home(kin), e);
    for (const q of L.people()) if (b.place(q) === b.place(kin)) L.hear(q, e, { sure: 0.95 });
  }

  // ---- whom it is blamed on. The same as with a rite, only that what is said is about somebody.
  #blames(news) {
    const { L, b, s } = this;
    for (const n of news) {
      if (n.good || !b.is(n.of)) continue;
      const l = n.of[0] === 's' ? L.grown().filter(p => b.get(L.home(p)).trade === 'farmer') : n.of[0] === 'h' ? b.members(n.of) : [n.of]; // prettier-ignore
      for (const p of l.filter(q => L.age(q) > 15)) {
        const old = s.blames.find(o => o.minds[p] > 0.1);
        if (old) {
          old.minds[p] = part(old.minds[p] + 0.25 * (1 - old.minds[p])); // of course it was them
          continue;
        }
        if (this.chance('blame') > 0.1 * this.prone(p)) continue;
        const eyes = q => this.askance(q) - L.feel(p, q) + 0.25 * this.chance('blame'),
          of = L.grown().filter(q => L.home(q) !== L.home(p) && b.place(q) === b.place(p)).sort((x, y) => eyes(y) - eyes(x) || id(x, y))[0]; // prettier-ignore
        if (!of || eyes(of) < 0.42) continue;
        const x = { of, by: p, day: b.day, for: n.for, minds: { [p]: 0.5 }, heard: {}, shunned: null };
        x.why = b.tell('blamed', {
          by: p,
          to: of,
          place: b.place(p),
          why: [n.e],
          w: 1,
          more: { for: n.for },
        });
        L.hear(p, x.why);
        L.shift(p, of, -0.2, x.why, -0.1);
        s.blames.push(x);
      }
    }
    for (const x of s.blames) {
      if (!b.is(x.of) || !L.home(x.of)) continue;
      for (const p in x.minds) {
        if (!b.is(p) || !L.home(p) || this.chance('blame') > 0.05 * (0.5 + L.temper(p).open)) continue;
        const l = L.grown().filter(q => q !== x.of && !x.minds[q] && b.place(q) === b.place(p) && L.home(q) !== L.home(x.of) && b.day - (x.heard[q] ?? -99) > 16), // prettier-ignore
          q = l[Math.floor(this.chance('blame') * l.length)];
        if (!q) continue;
        x.heard[q] = b.day;
        const pull = 0.5 * L.trust(q, p) + 0.3 * L.feel(q, p) - 0.9 * L.feel(q, x.of) + 0.6 * this.askance(x.of) + 0.3 * this.prone(q) - 0.3 * L.temper(q).kind + 0.05 * Object.keys(x.minds).length; // prettier-ignore
        if (pull + 0.2 * (this.chance('blame') - 0.5) < 0.62) {
          if (L.feel(q, x.of) > 0.4) L.shift(q, p, -0.08, x.why); // you do not say that about her
          continue;
        }
        L.hear(q, x.why, { how: 'told', from: b.knows(p, x.why) ? p : null, sure: 0.7 });
        L.shift(q, x.of, -0.18, x.why, -0.08);
        x.minds[q] = 0.35;
      }
      this.#shuns(x);
    }
  }
  // What makes others look at somebody twice: what they do at night, that they live alone, that they came from elsewhere, that they sit with the sick.
  askance(q) {
    const { L, b, s } = this,
      x = this.holds(q),
      r = b.get(q);
    return (
      (x ? 0.35 * odd(x.rite) * this.mind(x, q) + (x.by === q ? 0.1 : 0) : 0) +
      (b.members(L.home(q)).length === 1 ? 0.12 : 0) +
      (s.road[q] ? 0.2 : 0) +
      0.3 * (L.afar?.strange(q) ?? 0) + // whoever does everything differently (afar.js)
      (b.w.events.some(e => e.kind === 'lostone' && e.by === q && b.day - e.day < YEAR) ? 0.3 : 0) +
      (L.age(q) > 58 && !now(r.wed) ? 0.08 : 0) +
      Math.min(0.3, 0.12 * L.omens.dark(q, b.place(q))) // how did they know?
    );
  }
  #shuns(x) {
    const { L, b, s } = this,
      place = b.place(x.of),
      here = L.grown().filter(q => b.place(q) === place),
      l = here.filter(q => (x.minds[q] ?? 0) > 0.2);
    if (x.shunned || l.length < 6 || l.length < here.length * 0.5) return; // most of the place
    x.shunned = b.tell('shunned', { by: x.by, to: x.of, who: l, place, n: l.length, why: [x.why], w: 3, more: { for: x.for } }); // prettier-ignore
    for (const q of here) L.hear(q, x.shunned, { sure: 0.9 });
    for (const q of l) L.shift(x.of, q, -0.25, x.shunned);
    // To the wood by themselves (lives/healer.js), or on the road, or they stay and bear it.
    // Whoever has a husband, a wife or small children does not leave them for it.
    if (this.of(x.of) || now(b.get(x.of).wed)) return;
    if (L.kin.children(x.of).some(q => b.is(q) && L.age(q) < 14)) return;
    if (L.healer.becomes(x.of, 'shunned', x.shunned)) return;
    if (L.temper(x.of).bold > 0.45) this.#sets(x.of, x.shunned);
  }

  // ---- on the road: whoever has been wrong too often in front of the same people, and believes in it all the same, looks for others
  get road() {
    const { b, L, s } = this;
    if (!s.way) {
      s.way = b.add('places', { name: 'the road', kind: 'road', at: b.get(L.at.town).at, since: b.day }).id;
      L.rest.wild.push(s.way);
    }
    return s.way;
  }
  // What somebody on the road has to say: what is wanted at the moment, if they have anything for it.
  sermon(p) {
    const l = this.beliefs
      .filter(x => this.mind(x, p) > 0.1)
      .sort((x, y) => this.mind(y, p) - this.mind(x, p));
    return (
      (this.s.sky.dry > DRY && l.find(x => x.rite.for === 'rain')) ||
      (l.find(x => x.by === p) ?? l[0] ?? null)
    );
  }
  #sets(p, why) {
    if (this.L.healer.id === p) return; // has a place in the wood already
    const { L, b, s } = this,
      h = L.home(p),
      e = b.tell('tookroad', { by: p, place: b.place(p), why: [why].filter(Boolean), w: 2 }),
      post = L.job(p);
    if (post) b.pass(post.id, 'held', null, e);
    if (b.members(h).length === 1) {
      b.move(h, this.road, e, 'road');
      b.get(h).trade = 'wanderer';
      L.unhouse(h, e);
    } else this.#leaves(h, [p], this.road, e, 'wanderer');
    s.road[p] = { day: b.day, from: b.get(e).place };
    for (const q of L.people()) if (b.place(q) === b.get(e).place) L.hear(q, e, { sure: 0.95 });
  }
  #roads() {
    const { L, b, s } = this,
      { town, village } = L.at;
    // Whose word is worth nothing here any more, and who has nobody to stay for.
    if (b.day % 4 === 0)
      for (const x of this.beliefs) {
        const p = x.by,
          g = this.group(x);
        if (s.road[p] || (g && this.members(g).length > 2) || !b.is(p) || !L.home(p) || this.mind(x, p) < 0.25) continue; // prettier-ignore
        const place = b.place(p),
          lost = s.face[p + ' ' + place] ?? 0,
          ties = Math.max(0, ...L.grown().filter(q => q !== p && b.place(q) === place).map(q => L.feel(p, q))), // prettier-ignore
          kids = L.kin.children(p).some(q => b.is(q) && L.age(q) < 14);
        if (lost >= 2 && !kids && !now(b.get(p).wed) && L.age(p) < 70 && 0.35 * L.temper(p).bold + this.mind(x, p) + 0.08 * lost - 0.45 * ties > 0.42 && this.chance('road') < 0.4) this.#sets(p, x.why); // prettier-ignore
      }
    // Somebody nobody here knows comes by. In a drought there are more of them, each with something of their own to say.
    if (Object.keys(s.road).length < 2 && this.chance('road') < (s.sky.dry > DRY + 4 ? 0.02 : 0.0012)) this.#stranger(); // prettier-ignore
    for (const p in s.road) {
      const w = s.road[p];
      if (!b.is(p) || !L.home(p)) {
        delete s.road[p];
        continue;
      }
      const h = L.home(p),
        x = this.sermon(p),
        here = b.place(p),
        l = x ? this.believers(x, 0.15).filter(q => q !== p && b.place(q) === here) : [];
      // Whoever was given a post or has married has somewhere to be.
      if (here !== s.way && (L.job(p) || now(b.get(p).wed) || L.healer.id === p)) {
        if (b.get(h).trade === 'wanderer') {
          b.get(h).trade = 'woodcutter';
          L.house(h, null);
        }
        delete s.road[p];
        continue;
      }
      if (b.get(p).ill) continue;
      if (here !== s.way) {
        // They stay while anybody listens. With enough who do, this is where they live now.
        if (l.length >= 3 && this.mind(x, p) > 0.3) {
          if (b.day - w.day > 20) {
            const e = b.tell('stayed', { by: p, place: here, n: l.length, why: [x.why], w: 2 });
            for (const q of L.grown()) if (b.place(q) === here) L.hear(q, e);
            b.get(h).trade = 'woodcutter';
            L.house(h, e);
            delete s.road[p];
          }
          continue;
        }
        const wrong = (s.face[p + ' ' + here] ?? 0) - (w.wrong ?? 0);
        if (b.day - w.day < 6 || (wrong < (l.length ? 2 : 1) && b.day - w.day < (l.length ? 48 : 16)))
          continue;
        const e = b.tell('movedon', { by: p, place: here, why: x ? [x.why] : [], w: 1, more: { wrong, listened: l.length } }); // prettier-ignore
        for (const q of L.grown()) if (b.place(q) === here && (l.includes(q) || this.chance('seen') < 0.5)) L.hear(q, e); // prettier-ignore
        b.move(h, s.way, e, 'road');
        Object.assign(w, { day: b.day, from: here });
      } else {
        const elsewhere = b.day - w.day;
        // They hear what people are afraid of, and before long they know what should be done about it.
        if (s.sky.dry > DRY + 2 && x?.rite.for !== 'rain' && this.chance('road') < 0.12) {
          const y = this.#made(p, begin(() => this.chance('rites'), 'rain', this.#life(p), x?.rite), { from: x?.id ?? null, why: [s.sky.why].filter(Boolean), place: s.way }); // prettier-ignore
          y.minds[p] = part(0.45 + 0.3 * this.prone(p));
          y.hits = 0;
          continue;
        }
        // Other places have other people. They are not followed there, only the claim is: it came true or it did not.
        if (x && elsewhere > 0 && elsewhere % 10 === 0) {
          const right = s.sky.rain && s.sky.dry === 0 && x.rite.for === 'rain' && this.chance('road') < 0.2;
          if (right) x.hits++;
          else if (this.chance('road') < 0.4) {
            x.misses++;
            x.minds[p] = Math.max(0.35, part(x.minds[p] - 0.04));
            if (this.chance('road') < 0.5)
              x.rite = alter(() => this.chance('rites'), x.rite, L.temper(p)).rite;
          }
        }
        const to = [town, village].filter(q => q !== w.from || elsewhere > 40);
        if (!to.length || elsewhere < 5) continue;
        if (elsewhere > 1.5 * YEAR && w.stranger && b.members(h).length === 1) {
          this.#gone(p, h);
          continue;
        }
        // They go where what they have to say is wanted.
        if (this.chance('road') > (x?.rite.for === 'rain' ? (s.sky.dry > DRY ? 0.16 : 0.002) : 0.012))
          continue;
        const place = to[Math.floor(this.chance('road') * to.length)],
          e = b.tell('arrived', { by: p, place, why: x ? [x.why] : [], w: 1 });
        b.move(h, place, e, 'road');
        Object.assign(w, { day: b.day, from: here, wrong: s.face[p + ' ' + place] ?? 0 });
        for (const q of L.grown()) if (b.place(q) === place && this.chance('seen') < 0.6) L.hear(q, e);
      }
    }
  }
  #stranger() {
    const { L, b, s } = this,
      sex = this.chance('road') < 0.5 ? 0 : 1,
      like = b.w.people.filter(p => p.sex === sex && p.name && p.id !== L.rest.you && !b.w.people.some(q => q.name === p.name && b.is(q.id))), // prettier-ignore
      name =
        like[Math.floor(this.chance('road') * like.length)]?.name ??
        L.poor.name(sex, () => this.chance('road')),
      e = b.tell('heardof', { place: this.road, w: 1 }),
      h = b.household({ trade: 'wanderer', folk: b.get(L.at.town).folk }, this.road, e, 'road'),
      p = b.person({ name, sex, born: Math.round(b.day - (24 + 38 * this.chance('road')) * YEAR), folk: b.get(L.at.town).folk }, h, e), // prettier-ignore
      t = L.temper(p);
    for (const k in t) t[k] = part(0.05 + 0.9 * this.chance('road'));
    t.bold = Math.max(t.bold, 0.5); // the others stay at home
    L.rest.homes.push(h);
    L.brings(h, 'coin', 4 + Math.floor(14 * this.chance('road')));
    L.brings(h, 'bread', 6);
    s.road[p] = { day: b.day - 3, from: null, stranger: true };
    const wish = s.sky.dry > DRY ? 'rain' : ['illness', 'harvest', 'grief', 'child', 'beasts'][Math.floor(this.chance('road') * 5)]; // prettier-ignore
    if (this.chance('road') < 0.75) {
      const x = this.#made(
        p,
        begin(() => this.chance('rites'), wish, { ...this.#life(p) }),
        { place: s.way },
      );
      x.minds[p] = part(0.5 + 0.3 * this.prone(p));
      x.misses = 1 + Math.floor(3 * this.chance('road'));
    }
  }
  // Never seen again: what they carry goes with them.
  #gone(p, h) {
    const { L, b, s } = this,
      e = b.tell('notseen', { by: p, place: s.way, w: 1 }),
      { holds } = b.get(h);
    for (const what in { ...holds }) L.leaves(h, what, holds[what]);
    b.settle(p, null, e, 'gone');
    b.close(h, null, e);
    for (const x of this.beliefs) delete x.minds[p];
    delete s.road[p];
  }

  // ---- four times a year: what is not fed fades, and what everybody does belongs to nobody
  #season() {
    const { L, b, s } = this;
    for (const x of this.beliefs) {
      for (const p in x.minds) {
        if (this.yours(p)) continue;
        if (!b.is(p) || !L.home(p)) delete x.minds[p];
        else {
          if (s.road[p] && x.by === p) continue; // they live for it
          x.minds[p] = part(x.minds[p] * (x.custom === b.place(p) ? 0.985 : this.of(p)?.id === x.group && x.group ? 0.97 : 0.88)); // prettier-ignore
          if (x.minds[p] < 0.08) this.#stops(x, p);
        }
      }
      // Children do as is done at home.
      for (const p of L.people())
        if (L.age(p) >= 12 && L.age(p) < 12.3) {
          const up = L.kin
            .parents(p)
            .filter(q => b.is(q))
            .map(q => this.mind(x, q));
          if (Math.max(0, ...up) > 0.35) x.minds[p] = Math.max(this.mind(x, p), 0.35);
        }
      for (const place of [L.at.town, L.at.village]) {
        const here = L.grown().filter(p => b.place(p) === place),
          l = here.filter(p => this.mind(x, p) > 0.3);
        if (x.custom) continue;
        const many = l.length >= 5 && l.length >= here.length * 0.5;
        (x.long ??= {})[place] = many ? (x.long[place] ?? 0) + 1 : 0; // seasons in which most have done it
        if (x.long[place] < 7) continue;
        x.custom = place;
        const g = this.group(x),
          e = b.tell('custom', { place, n: l.length, why: [x.why], w: 3, more: { belief: x.id, of: here.length } }); // prettier-ignore
        for (const q of here) L.hear(q, e);
        if (g && !g.more.wild) this.#over(x, g, 'custom');
      }
    }
    for (const x of s.blames)
      for (const p in x.minds) {
        x.minds[p] = part(x.minds[p] * 0.8);
        if (x.minds[p] < 0.12 || !b.is(p)) delete x.minds[p];
      }
    s.blames = s.blames.filter(x => b.is(x.of) && L.home(x.of) && Object.keys(x.minds).length);
    // What nobody holds to any more and nothing came of is let go of.
    const kept = new Set(s.beliefs.flatMap(x => [x.from, x.end === null || b.w.groups.some(g => g.more?.belief === x.id) ? x.id : null])); // prettier-ignore
    s.beliefs = s.beliefs.filter(x => kept.has(x.id) || b.day - x.end < YEAR);
    for (const x of s.beliefs) for (const q in x.heard) if (b.day - x.heard[q] > 24) delete x.heard[q];
    for (const k in s.face) if (this.chance() < 0.25 && --s.face[k] <= 0) delete s.face[k];
    // Camps where nobody is left.
    for (const c of [...L.rest.wild])
      if (c !== s.way && b.get(c).kind === 'camp' && b.is(c) && !b.members(c).length) {
        b.end(c, null);
        L.rest.wild = L.rest.wild.filter(o => o !== c);
      }
  }
}
