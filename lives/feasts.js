// Four days a year on which everybody does the same: when day and night are even, and on the shortest and the longest day. The sun shows them to everybody,
// so nobody has to be told, and people get ready for days: they hunt, bake and put by what they can spare. Then they eat together. How that goes is not
// decided anywhere: it comes from what was put by, who is there, who cannot stand whom, and the weather. It is felt for some weeks, and changes how
// the day is kept from then on: each place has a name for it and ways of its own, which nobody has written down.
// What is put by is off the shelves and counts as eaten; whoever goes hungry before the day takes it back. Only after begin().
import { now } from '../record/form.js';

const YEAR = 96,
  QUARTER = 24,
  AT = 2, // the day of a season on which it is: the harvest is in by then
  READY = 6, // days of getting ready
  LASTS = 24, // days for which it is felt
  ENOUGH = 2, // meals for everybody make a full table
  GOOD = 0.74,
  POOR = 0.45;
export const FEASTS = [
  ['Harvest Home', 'the Last Sheaf', 'the Full Barn', 'the Even Night'],
  ['the Longest Night', 'Midwinter', 'the Turning', 'the Dark Supper'],
  ['the Even Day', 'First Furrow', 'the Green Day', 'the Seed Supper'],
  ['the Longest Day', 'Midsummer', 'Fire Night', 'the High Sun'],
];
// What people do on it besides eating. of: how likely in autumn, winter, spring and summer.
export const CUSTOMS = {
  fire: { does: 'light a great fire', of: [0.5, 1, 0.3, 2] },
  dance: { does: 'dance', of: [1.2, 0.5, 1, 1.4] },
  presents: { does: 'give each other presents', of: [0.3, 2, 0.4, 0.3] },
  dead: { does: 'leave a place at the table for the dead', of: [1, 1, 0.2, 0.2] },
  vows: { does: 'swear to something in front of everybody', of: [0.4, 1, 0.6, 0.3] },
  green: { does: 'hang green branches over the doors', of: [0.2, 0.8, 1.2, 1] },
  ball: { does: 'kick a ball from one end of the place to the other', of: [0.6, 0.5, 0.8, 0.4] },
  masks: { does: 'go from door to door in masks', of: [0.5, 0.9, 0.6, 0.2] },
  songs: { does: 'sing until nobody has a voice left', of: [0.9, 0.8, 0.7, 0.8] },
};
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1),
  part = v => Math.round(v * 100) / 100,
  // what a house gives first: what is good enough for a feast, and only then what there is
  BEST = ['meat', 'cheese', 'bread', 'eggs', 'milk', 'flour', 'grain'];

export class Feasts {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get s() {
    return this.L.rest.feasts;
  }
  get on() {
    return !!this.L.rest?.feasts;
  }
  chance() {
    return this.L.chance('feasts');
  }
  begin() {
    if (this.on) return;
    // ways: how each place keeps each of the four, { name, does: [customs] }. store: what each house has put by for the next. glad: how the last one is felt.
    const s = (this.L.rest.feasts = { ways: {}, store: {}, party: {}, glad: {}, vows: [], last: {} });
    for (const place of this.places) {
      s.ways[place] = FEASTS.map((names, k) => {
        const w = { name: names[Math.floor(this.chance() * names.length)], does: [] };
        while (w.does.length < 2) w.does.push(this.#custom(k, w.does));
        return w;
      });
      s.glad[place] = { v: 0, day: -999 };
    }
  }
  get places() {
    return [this.L.at.town, this.L.at.village];
  }
  #custom(k, not) {
    const l = Object.keys(CUSTOMS).filter(c => !not.includes(c));
    let r = this.chance() * l.reduce((a, c) => a + CUSTOMS[c].of[k], 0);
    return l.find(c => (r -= CUSTOMS[c].of[k]) < 0) ?? l[0];
  }

  // ---- for whoever asks
  // The next one: { k: which of the four, in: days until then, 0 on the day }.
  get next() {
    const { day } = this.b,
      n = (((AT - day) % QUARTER) + QUARTER) % QUARTER;
    return { k: Math.floor(((day + n) % YEAR) / QUARTER), in: n };
  }
  // The same as one place would say it: { place, name, does, in, k }, or null while nobody thinks of it yet.
  coming(place = this.L.at.town) {
    if (!this.on) return null;
    const n = this.next;
    return n.in <= READY ? { place, ...this.s.ways[place][n.k], ...n } : null;
  }
  // What went on in a place today: { name, does, how: 'good', 'fair' or 'poor', q, who, dishes, e, ... }, or null.
  today(place) {
    const l = this.on && this.s.last[place];
    return l && l.day === this.b.day ? l : null;
  }
  // How people there feel after the last one, from -1 to 1. It fades.
  glad(place) {
    const g = this.on && this.s.glad[place];
    return g ? g.v * cap(1 - (this.b.day - g.day) / LASTS, 0, 1) : 0;
  }
  // What a house has put by, in meals.
  put(h) {
    return Object.values((this.on && this.s.store[h]) || {}).reduce((a, n) => a + n, 0);
  }

  // ---- a day
  // late: a game that goes by the hour, and not only by the day, has them sit down when the hour has come (sits()), with what is on the shelf by then.
  late = false;
  sits() {
    const k = this.on && this.s.due;
    if (k === undefined || k === false) return false;
    delete this.s.due;
    for (const place of this.places) this.#feast(place, k);
    for (const h in this.s.store) this.#back(h); // what nobody was there to eat goes back to whoever it came from
    this.s.store = {};
    this.s.party = {};
    return true;
  }
  step() {
    if (!this.on) return;
    const n = this.next;
    if (n.in > READY) return;
    for (const place of this.places) {
      if (n.in === READY) this.s.party[place] = this.#hunters(place);
      if (n.in) this.#ready(place, n);
    }
    if (n.in) return;
    this.s.due = n.k;
    if (!this.late) this.sits();
  }
  #homes(place) {
    return this.L.rest.homes.filter(
      h => this.b.is(h) && this.b.place(h) === place && this.b.members(h).length,
    );
  }
  // Those who go out for something better than bread: whoever does it anyway, and those who like to be seen to.
  #hunters(place) {
    const { L, b } = this,
      fit = p => (['hunter', 'fisher', 'woodcutter'].includes(b.get(L.home(p)).trade) ? 0.6 : 0) + L.temper(p).bold; // prettier-ignore
    return { who: L.movers().filter(p => b.place(p) === place && L.age(p) > 17 && L.age(p) < 56 && !b.get(p).ill && !L.job(p) && !L.poor.is(p) && fit(p) > 0.62).sort((p, q) => fit(q) - fit(p) || id(p, q)).slice(0, 4), got: 0 }; // prettier-ignore
  }
  #ready(place, n) {
    const { L, b, s } = this,
      party = s.party[place];
    if (party && !party.got) {
      const l = party.who.filter(p => b.is(p) && b.place(p) === place && !b.get(p).ill);
      for (const p of l) L.trips.push({ who: p, to: 'wood' });
      if (l.length && this.chance() < 0.04 + 0.035 * l.length - (n.k === 1 ? 0.04 : 0)) {
        const what = this.chance() < 0.6 ? 'stag' : 'boar',
          e = b.tell('hunted', {
            by: l[0],
            who: l.slice(1),
            place,
            what,
            n: what === 'stag' ? 24 : 18,
            w: 2,
          });
        party.got = b.get(e).n;
        this.#puts(L.home(l[0]), 'meat', party.got);
        for (const q of L.grown()) if (b.place(q) === place) L.hear(q, e);
        for (const p of l) for (const q of l) if (p !== q) L.shift(p, q, 0.05, e);
      } else if (n.in === 1 && l.length) {
        const e = b.tell('emptyhanded', { by: l[0], who: l.slice(1), place, w: 1 });
        for (const q of [...l, ...L.grown().filter(p => b.place(p) === place && this.chance() < 0.5)]) L.hear(q, e); // prettier-ignore
      }
    }
    for (const h of this.#homes(place)) {
      if (L.poor.is(h)) continue;
      if (L.rest.hungry[h] || L.lasts(h) < 1) {
        this.#back(h); // it was for the feast, and the children are hungry now
        continue;
      }
      // As much as they think is right, and no more than they can do without until the next harvest.
      const head = L.head(h),
        t = L.temper(head),
        mouths = L.mouths(h),
        aim = mouths * (1.3 + 0.9 * t.kind - 0.7 * t.greedy + (L.wealth(h) > 200 ? 0.5 : 0)),
        farm = b.get(h).trade === 'farmer',
        spare = L.meals(h) - mouths * (farm ? Math.min(30, YEAR - (b.day % YEAR)) : 2);
      let want = Math.min(Math.ceil((aim - this.put(h)) / n.in), Math.floor(spare));
      if (want <= 0) continue;
      L.turn(h, 'grain', 'bread', Math.max(0, Math.min(want, L.has(h, 'grain')) - L.has(h, 'bread')));
      for (const k of BEST) {
        const m = Math.min(want, L.has(h, k));
        if (m <= 0) continue;
        L.lose(h, k, m);
        this.#puts(h, k, m);
        want -= m;
      }
    }
  }
  #puts(h, what, n) {
    const o = (this.s.store[h] ??= {});
    o[what] = (o[what] ?? 0) + n;
  }
  #back(h) {
    const o = this.s.store[h];
    if (!o) return;
    if (this.b.is(h) && this.b.members(h).length) for (const k in o) this.L.gain(h, k, o[k]);
    delete this.s.store[h];
  }

  // ---- the day itself
  #feast(place, k) {
    const { L, b, s } = this,
      { faith } = L,
      way = s.ways[place][k],
      has = c => way.does.includes(c),
      homes = this.#homes(place),
      all = homes.flatMap(h => b.members(h)),
      shut = p => faith.on && faith.beliefs.some(x => x.rite.rules.includes('no strangers') && faith.mind(x, p) > 0.5), // prettier-ignore
      who = all.filter(p => !b.get(p).ill && !shut(p)),
      grown = who.filter(p => L.age(p) >= 14);
    if (grown.length < 4) return;
    const mouths = who.reduce((a, p) => a + (L.age(p) < 8 ? 0.5 : 1), 0),
      dishes = {},
      gave = homes.map(h => ({ h, n: this.put(h), of: L.mouths(h) }));
    for (const { h } of gave) for (const d in s.store[h] ?? {}) dishes[d] = (dishes[d] ?? 0) + s.store[h][d];
    const you = this.L.home(this.L.rest.you);
    if (homes.includes(you)) this.brought = { [you]: this.put(you) }; // for those who sit there (hinterland/js/life/table.js)
    for (const { h } of gave) delete s.store[h];
    // Ale is put by when it is brewed, by whoever brews (holds.ale, in cups).
    let ale = 0;
    for (const h of homes) {
      const n = Math.min(L.has(h, 'ale'), Math.ceil(2 * mouths) - ale);
      if (!(n > 0)) continue;
      b.get(h).holds.ale -= n;
      if (!b.get(h).holds.ale) delete b.get(h).holds.ale;
      ale += n;
    }
    const total = gave.reduce((a, o) => a + o.n, 0),
      rain = !!faith.s?.sky.rain,
      because = { table: part(0.62 * Math.min(1, total / mouths / ENOUGH)), dishes: part(0.05 * Math.min(4, Object.keys(dishes).length)), hunt: s.party[place]?.got ? 0.08 : 0, ale: part(0.1 * Math.min(1, ale / mouths)), rain: rain ? -0.08 : 0, away: part(-0.3 * (1 - who.length / all.length)) }, // prettier-ignore
      what = [];
    // Two who cannot stand each other are at one table, and somebody says it.
    const foes = grown.filter(p => p !== L.rest.you).flatMap(p => grown.filter(q => L.feel(p, q) < -0.35 && L.home(p) !== L.home(q)).map(q => [p, q])).sort((x, y) => L.feel(...x) - L.feel(...y) || id(x[0], y[0]) || id(x[1], y[1])), // prettier-ignore
      foe = foes[0];
    if (
      foe &&
      this.chance() < 0.3 + (ale > mouths ? 0.2 : 0) + 0.2 * L.temper(foe[0]).bold - (has('fire') ? 0.15 : 0)
    ) {
      // prettier-ignore
      const x = b.tell('quarrel', { by: foe[0], to: foe[1], place, why: [this.#sore(foe)].filter(Boolean), w: 2, more: { feast: way.name } }); // prettier-ignore
      L.shift(foe[0], foe[1], -0.08, x);
      L.shift(foe[1], foe[0], -0.12, x);
      for (const q of grown) L.hear(q, x);
      because.quarrel = -0.18;
      what.push(x);
    }
    const q = part(cap(Object.values(because).reduce((a, v) => a + v, 0), 0, 1)),
      how = q >= GOOD ? 'good' : q < POOR ? 'poor' : 'fair',
      v = cap((q - 0.55) / 0.4, -1, 1),
      by = this.#lead(place),
      e = b.tell('feast', { place, by, what: how, n: Math.round(100 * q), why: [...what], w: how === 'fair' ? 1 : 2, more: { k, name: way.name, does: [...way.does], because } }); // prettier-ignore
    for (const p of who) if (L.age(p) > 5) L.hear(p, e);
    // Whoever has nothing eats as well, for once.
    for (const p of who) if (L.poor.is(p) && total > mouths) delete L.rest.hungry[L.home(p)];
    this.#mean(gave, grown, e, what);
    if (v > -0.3) this.#closer(grown, v, has, e, what);
    if (has('presents') || how === 'good') this.#presents(place, who, has('presents'), e, what);
    if (faith.on) this.#offers(place, grown, total / mouths, e, what);
    this.#vows(place, grown, has('vows'), e, what);
    if (by) for (const p of grown) if (p !== by) L.shift(p, by, 0.05 * v, null, 0.04 * v);
    s.glad[place] = { v: part(v), day: b.day };
    s.last[place] = {
      day: b.day,
      place,
      k,
      name: way.name,
      does: [...way.does],
      how,
      q,
      who,
      dishes,
      ale,
      rain,
      e,
      what,
    };
    this.#changes(place, k, how, e);
  }
  // Who speaks for the place, or for those who rule it.
  #lead(place) {
    const { L, b } = this,
      rule = L.company.on && L.company.rule(place),
      p = rule
        ? L.faith.head(rule)
        : now(L.posts().find(o => o.what === 'leader' && o.of === place)?.held ?? []);
    return p && b.is(p) ? p : null;
  }
  // The last thing there was between two of them.
  #sore([p, q]) {
    return this.L.tie(p, q)?.why.at(-1) ?? null;
  }
  // A house that has plenty and brings next to nothing is noticed. One that has nothing is not blamed.
  #mean(gave, grown, why, what) {
    const { L, b } = this,
      o = gave.filter(x => x.n < 0.5 * x.of && L.lasts(x.h) > 25 && L.has(x.h, 'coin') > 40).sort((x, y) => L.wealth(y.h) - L.wealth(x.h) || id(x.h, y.h))[0], // prettier-ignore
      p = o && L.head(o.h);
    if (!p) return;
    const e = b.tell('stinted', { by: p, place: b.place(p), why: [why], w: 1 });
    what.push(e);
    for (const q of grown) {
      L.hear(q, e);
      if (L.home(q) !== o.h) L.shift(q, p, -0.06, e, -0.03);
    }
  }
  // Neighbours come closer, two who like each other dance, and somebody holds out a hand.
  #closer(grown, v, has, why, what) {
    const { L, b } = this,
      any = () => grown[Math.floor(this.chance() * grown.length)];
    for (let i = 0; i < grown.length; i++) {
      const [p, q] = [any(), any()];
      if (p === q || L.home(p) === L.home(q) || L.feel(p, q) < -0.2) continue;
      const free = [p, q].every(x => !now(b.get(x).wed) && L.age(x) > 17 && L.age(x) < 45),
        n = 0.01 + 0.015 * v + (free && has('dance') && b.get(p).sex !== b.get(q).sex ? 0.08 : 0);
      for (const [x, y] of [[p, q], [q, p]]) if (L.feel(x, y) < 0.6) L.shift(x, y, n); // prettier-ignore
    }
    if (v < 0) return;
    const sore = grown.filter(p => p !== L.rest.you).flatMap(p => grown.filter(q => L.feel(p, q) < -0.1 && L.feel(p, q) > -0.6 && L.home(p) !== L.home(q)).map(q => [p, q])), // prettier-ignore
      pair = sore[Math.floor(this.chance() * sore.length)];
    if (!pair || this.chance() > 0.25 + 0.3 * v + (has('fire') ? 0.25 : 0) + 0.3 * (L.temper(pair[0]).kind - 0.5)) return; // prettier-ignore
    const [p, q] = pair,
      e = b.tell('madeup', { by: p, to: q, place: b.place(p), why: [this.#sore(pair) ?? why, why], w: 1 });
    what.push(e);
    for (const x of pair) L.hear(x, e);
    for (const [x, y] of [[p, q], [q, p]]) L.shift(x, y, Math.max(0.15, -0.6 * (L.tie(x, y)?.v ?? 0)), e, 0.08); // prettier-ignore
  }
  // From whoever can, to a child, to somebody they like, or to somebody who has nothing. Between two houses it is something real.
  #presents(place, who, all, why, what) {
    const { L, b } = this;
    let told = 0;
    for (const p of who) {
      const h = L.home(p),
        t = L.temper(p);
      if (L.head(h) !== p || p === L.rest.you || L.poor.is(p) || L.has(h, 'coin') < 15 || this.chance() > (all ? 0.4 : 0.1) + 0.4 * (t.kind - t.greedy)) continue; // prettier-ignore
      const worth = q => L.feel(p, q) + (L.age(q) < 14 ? 0.25 : 0) + (L.poor.is(q) || L.lasts(L.home(q)) < 3 ? 0.5 * t.kind : 0) + 0.2 * (((+q.slice(1) * 7919 + b.day) % 97) / 97), // prettier-ignore
        q = who.filter(x => L.home(x) !== h).sort((x, y) => worth(y) - worth(x) || id(x, y))[0];
      if (!q || L.feel(p, q) < -0.1) continue;
      const n = Math.min(6, 1 + Math.floor(L.has(h, 'coin') / 60));
      b.take(h, L.home(q), 'coin', n);
      const e =
        told++ < 3 ? b.tell('present', { by: p, to: q, what: 'coin', n, place, why: [why], w: 1 }) : null;
      if (e) {
        what.push(e);
        for (const x of [p, q]) L.hear(x, e);
      }
      L.shift(q, p, 0.12, e, 0.04);
      for (const x of b.members(L.home(q))) if (x !== q && L.age(x) >= 14) L.shift(x, p, 0.05, e);
    }
  }
  // Those who believe in something give it its part, if there is enough. It makes them surer; whether it helps is another matter.
  #offers(place, grown, plenty, why, what) {
    const { L, b } = this,
      { faith } = L;
    let told = 0;
    for (const x of [...faith.beliefs].sort(
      (x, y) => faith.believers(y).length - faith.believers(x).length || x.id - y.id,
    )) {
      const l = faith.believers(x, 0.2).filter(p => grown.includes(p));
      if (l.length < 4) continue;
      faith.meets(x, place, l);
      if (plenty < 1.2) continue;
      const head = faith.head(x),
        e = !told++ && b.tell('offered', { by: l.includes(head) ? head : l[0], who: l.slice(0, 6), place, why: [why], w: 1, more: { belief: x.id, to: x.rite.to } }); // prettier-ignore
      if (e) what.push(e);
      for (const p of l) {
        if (e) L.hear(p, e);
        x.minds[p] = part(x.minds[p] + 0.04 * faith.prone(p) * (1 - x.minds[p]));
      }
    }
  }
  // Somebody who owes says that it will be paid by the next one, and everybody has heard it.
  #vows(place, grown, may, why, what) {
    const { L, b, s } = this,
      debt = i => b.w.debts.find(d => d.id === i);
    s.vows = s.vows.filter(o => {
      if (o.day === b.day) return true; // given this morning
      if (b.place(o.p) !== place) return b.is(o.p) && !!L.home(o.p);
      const kept = !debt(o.d) || debt(o.d).end !== null,
        e = b.tell(kept ? 'keptword' : 'brokeword', { by: o.p, place, why: [o.e], w: 1 });
      what.push(e);
      for (const q of grown) {
        L.hear(q, e);
        if (q !== o.p) L.shift(q, o.p, kept ? 0.03 : -0.05, e, kept ? 0.08 : -0.12);
      }
      return false;
    });
    if (!may) return;
    const l = grown.filter(p => p !== L.rest.you && L.head(L.home(p)) === p && L.temper(p).bold > 0.4),
      d = b.w.debts.find(o => o.end === null && o.kind !== 'favour' && o.kind !== 'silence' && l.some(p => now(o.owes) === L.home(p) || now(o.owes) === p)), // prettier-ignore
      p = d && l.find(q => now(d.owes) === L.home(q) || now(d.owes) === q);
    if (!p || this.chance() > 0.7) return;
    const e = b.tell('swore', { by: p, to: now(d.owed), place, why: [d.why, why].filter(Boolean), w: 1 });
    what.push(e);
    for (const q of grown) L.hear(q, e);
    s.vows.push({ p, d: d.id, e });
  }
  // What went well is done again. After a bad one, somebody says that it was never right like that.
  #changes(place, k, how, why) {
    const { s, b, L } = this,
      { does } = s.ways[place][k];
    if (how === 'fair' || this.chance() > 0.35) return;
    if (how === 'good' ? does.length >= 4 : does.length < 2) return;
    const c = how === 'good' ? this.#custom(k, does) : does[Math.floor(this.chance() * does.length)];
    s.ways[place][k].does = how === 'good' ? [...does, c] : does.filter(x => x !== c);
    const e = b.tell('newway', { place, by: this.#lead(place), what: c, why: [why], w: 1, more: { k, name: s.ways[place][k].name, now: how === 'good' } }); // prettier-ignore
    for (const p of L.grown()) if (b.place(p) === place) L.hear(p, e);
  }

  // ---- the traveller
  // What a house has put by of what would be thought right: 1 for all of it.
  share(h) {
    return this.put(h) / (ENOUGH * Math.max(1, this.L.mouths(h)));
  }
  // What the traveller puts on the table for their own house. Everybody sees who carries it there. what: 'meat' for whatever swam or ran.
  brings(h, what, n) {
    const { L, b } = this,
      was = this.share(h);
    this.#puts(h, what, n);
    const v = Math.min(1, this.share(h)) - Math.min(1, was),
      e = b.tell('provided', { by: L.you, to: h, what, n, place: b.place(h), w: 1 });
    for (const p of L.grown())
      if (p !== L.you && b.place(p) === b.place(h)) {
        L.hear(p, e);
        L.shift(p, L.you, (L.home(p) === h ? 0.16 : 0.05) * v, e, 0.03);
      }
    return this.share(h);
  }
  // The traveller gives their word, before everybody, that a debt is paid by the next feast. Whether it was is said then.
  swears(d) {
    const { L, b, s } = this,
      r = b.get(d),
      e = b.tell('swore', { by: L.you, to: now(r.owed), place: b.place(L.you), why: [r.why].filter(Boolean), w: 1 }); // prettier-ignore
    for (const q of L.grown()) if (b.place(q) === b.place(L.you)) L.hear(q, e);
    s.vows.push({ p: L.you, d, e, day: b.day });
    return e;
  }
  // Something to eat for the feast, put by with one of the houses.
  adds(h, n) {
    this.#puts(h, 'bread', n);
    const { L, b } = this,
      e = b.tell('gave', { by: L.you, to: L.head(h), what: 'bread', n, place: b.place(h), w: 1, more: { feast: true } }); // prettier-ignore
    for (const p of b.members(h)) if (L.age(p) >= 14) L.hear(p, e);
  }
  // They sit down with the others. Says with how many, or null: there is nothing on today, or they have been.
  joins(place) {
    const { L, s } = this,
      o = this.today(place);
    if (!o || s.joined === this.b.day) return null;
    s.joined = this.b.day;
    for (const p of o.who) if (L.age(p) >= 14 && L.feel(p, L.you) > -0.3) L.shift(p, L.you, 0.05 * (1 - Math.max(0, L.feel(p, L.you))), o.e, 0.02); // prettier-ignore
    return o.who.length;
  }
}
