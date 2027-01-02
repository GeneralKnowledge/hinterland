// A fighting pit and those who live off it: rules only, nothing here is drawn (pithouse.js is the house, boxing.js the fight itself). Two bouts an evening. Who boxes was
// found by the house: somebody who wanted to, somebody hungry who was given two coins, somebody who owed the house more than they had. Who bets are people of the
// town with their own coin; what they lose is gone from home, what they have not got they owe, and the house does not forget. Now and then a fight has been sold.
// Who wins follows from who they are and from luck, by the same scales as in boxing.js, and nobody can know it before; when it is really seen, the fight itself
// is what counts (settle with `won`). Anybody can be hurt on the way there. Then the house is one short, and whoever turns up may have the place.
// In N.pit, plain data, chance from the stream 'pit':
//   house  { coin }; men: [{ id, won, lost, hurt: until day, why: 'glory' | 'coin' | 'debt' | 'pushed' | 'grudge', since, owes, nick }]; regs: [{ id, eye, dice, owes, since }]
//   grudge { a, b, day, e } two who are to settle something in the ring (matches), and the deed of it; a bout of theirs has why: e
//   night  { day, bouts: [{ k, at, a, b, seed, price: [on a, on b], bets: [[id, side, n]], throws: { who, round }, hides: [of a, of b: 'club' | 'knuckles' | null], knife: { who: at whom, round, after, by }, won, how, round, stood: who came for whom }], in: how many came }
//          run: [five ids] on the bout of somebody who takes on five, one round with each (gauntlet.js); a: that one, b: whom it ended with; ran: the last day of one
//          kind: 'order' (order.js) | 'two' (two against two) | 'odd' (one against two) | 'clubs' (with sticks wound in rag) | 'women'; with: [who stands beside a, beside b]
//          sport: two cocks or two dogs, a bout like the others with k 's' (beastring.js), whose they are in s.beasts
//   order, vows  the one death that is arranged, and what is owed for it (order.js)
//   wants  what whoever plays has asked for: { kind, on: day, who }; back: who sleeps there, likes whom, takes bets (pitlife.js)
//   passes [{ id, coin, day }] who has one too many; sold: [day, name] when a sold fight came out; log: [...]
//   great  the day of the next great night, once in a while: the ropes come down, the best two there are box for the title, and everybody comes who can stand.
//          night.great is true on it, and its last bout has `title`. champ: { id, since, kept }: who holds it
//   you    { known: 0..1, in: day, owes, since, bets: [{ day, k, side, n, price }], due, stands: { day, k, side } }
import { hash } from './random.js';
import { because } from './ledger.js';
import { BeastRing } from './beastring.js';
import { Calls } from './pitcalls.js';
import { Order } from './order.js';
import { Back, fedTo } from './pitlife.js';

export const OPEN = 0.49, // the doors, the first bout, how far apart they are, and when the last guest goes
  FIRST = 0.535,
  SLOT = 0.19,
  SHUT = 0.955,
  BOUTS = 2,
  PASS = 3, // what a pass costs, from somebody who has one too many
  ROUNDS = 14,
  PRIZE = 45, // for whoever beats five in one evening
  GREAT = 11; // days from one great night to the next, at the least
const { min, max, floor, round, exp, abs, ceil } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  MEN = 7, // so many the house wants to have who can stand
  REGS = 14,
  CUT = 0.08, // of what is bet stays with the house
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  NICKS = ['the Post', 'Two Loaves', 'the Dyer', 'Old Bread', 'the Quiet One', 'Left-Hand', 'the Mule', 'Sunday', 'the Door', 'No Supper', 'the Bell', 'Halfpenny', 'the Cousin', 'Wet Boots', 'the Nail', 'Mother’s Joy']; // prettier-ignore

// What somebody is made of, as boxing.js wants it: born with it, and what so many fights have taught them.
export function dials(id, fought = 0) {
  const n = num(id),
    h = i => hash(n, i, 2331),
    big = h(1);
  return {
    skill: clamp(0.06 + 0.24 * h(2) + 0.62 * (1 - exp(-fought / 7)) * (0.55 + 0.45 * h(3)), 0, 0.95),
    strong: clamp(0.2 + 0.45 * big + 0.25 * h(4)),
    tough: clamp(0.2 + 0.3 * big + 0.42 * h(5)),
    quick: clamp(0.75 - 0.35 * big + 0.4 * (h(6) - 0.5)),
    heart: clamp(0.15 + 0.8 * h(7)),
    bold: h(8),
    lefty: h(9) < 0.13,
    tall: 0.96 + 0.09 * big + 0.03 * (h(10) - 0.5),
    // how they go about it (STYLES in blows.js): most box, some have never learnt it, and some have learnt something else
    style: h(11) < 0.4 ? 'boxer' : h(11) < 0.65 ? 'brawler' : h(11) < 0.83 ? 'elbows' : 'kicker',
    who: n,
  };
}
// How likely the first is to win, 0 to 1. From 1,199 bouts of boxing.js between people of every kind; it is right about 98 times in 100 where it is sure of itself.
const SCALES = { skill: 7, strong: 6, tough: 10, quick: 2.2, heart: 2.5 },
  WAYS = { kicker: 0.5, elbows: 0.7, brawler: 0.3 };
export const chance = (a, b) => 1 / (1 + exp(-Object.keys(SCALES).reduce((s, k) => s + SCALES[k] * (a[k] - b[k]), (WAYS[a.style] ?? 0) - (WAYS[b.style] ?? 0)))); // prettier-ignore

// What those things do to it, on the same scale, and how often somebody sees it (from bouts of boxing.js too).
const HELPS = { club: 0.6, knuckles: 0.8 },
  KNIFED = 1.6,
  // One against two, by how much better they are than either, though the two have each had their beating already that evening (WORN): even the best there is stands at the end
  // of it only once in three times
  ODD = [-1.87, 0.27],
  WORN = 0.45,
  FOUND = { club: 0.12, knuckles: 0.18 },
  OUT = 8; // days until whoever was found out may come back

// And one after the other: with everything that has happened before still in their arms (from 150 runs of gauntlet.js).
const TIRES = [0.9, -0.4, 1.1],
  later = (x, k) => 1 / (1 + exp(-(TIRES[0] * clamp(x, -5, 5) + TIRES[1] - TIRES[2] * k)));

export class Pit {
  constructor(works) {
    this.works = works;
    const { trade, node, N } = works;
    this.trade = trade;
    this.node = node;
    this.s = N.pit ??= {
      house: { coin: trade.purses.take(node, 90) },
      men: [],
      regs: [],
      passes: [],
      night: null,
      sold: null,
      great: null,
      champ: null,
      log: [],
      wants: null,
      you: { known: 0, in: -1, owes: 0, since: null, bets: [], due: 0, stands: null },
    };
    this.fits = () => true; // a game says who can be asked to box: grown, and with nothing better to do
    this.women = () => false; // and which women, who box among themselves
    this.back = new Back(this);
    this.calls = new Calls(this); // who comes up to whoever plays
    this.order = new Order(this);
    this.beasts = new BeastRing(this); // cocks and dogs
    this.watched = null; // the bout somebody really sees: nothing is settled over their heads
  }
  r() {
    return this.trade.r('pit');
  }
  get day() {
    return this.trade.day;
  }
  get at() {
    return this.trade.node[this.node];
  }
  person(id) {
    return id === 'you' ? null : this.trade.residents.person(id);
  }
  name(id) {
    if (id === 'you') return 'you';
    const m = this.man(id),
      n = this.person(id)?.name ?? 'somebody';
    return m?.nick ? `${n}, ${m.nick},` : n;
  }
  man(id) {
    return this.s.men.find(m => m.id === id);
  }
  dials(id) {
    const m = this.man(id);
    return fedTo(dials(id, (m?.won ?? 0) + (m?.lost ?? 0) + (m?.had ?? 0)), m?.fed);
  }
  note(kind, o) {
    if (this.quiet) return null;
    return this.trade.note(kind, this.at, { node: this.node, w: 0, ...o });
  }
  tell(who, e) {
    if (this.quiet) return;
    who = who.filter(id => id !== 'you' && this.person(id));
    if (who.length) this.trade.lives.happened({ place: this.at.name, thing: 'the pit', ...e, who });
  }
  fit(m, day = floor(this.day)) {
    return m.hurt <= day && !!this.person(m.id) && !this.person(m.id).gone;
  }

  // So many evenings that were before anybody asked: for whoever plays and wakes up there, so that the others have won and lost, and know each other. Nobody talks of them.
  past(n) {
    const { s } = this;
    this.quiet = true;
    this.step();
    for (let i = 0; i < n; i++) {
      this.dawn();
      for (const b of s.night?.bouts ?? []) if (b.won === undefined) this.settle(b);
      for (const m of s.men) m.hurt = max(0, m.hurt - 1);
    }
    s.log = [];
    s.you.bets = [];
    this.dawn();
    this.quiet = false;
  }

  // ---------------------------------------------------------------- the morning
  dawn() {
    const { s, trade } = this,
      day = floor(this.day),
      { house, you } = s,
      r = () => this.r();
    if (!s.begun) return;
    if (this.seen) return void (s.late = true); // they are still at it, and last night is not over before they are
    for (const l of ['men', 'regs', 'passes'])
      s[l] = s[l].filter(m => this.person(m.id) && !this.person(m.id).gone);
    s.log = s.log.filter(e => day - e.day < 30).slice(-20);
    if (s.sold && day - s.sold.day > 12) s.sold = null;
    you.bets = you.bets.filter(b => day - b.day < 2);
    s.men = s.men.filter(m => !m.guest); // back to where they came from
    // whoever has had enough goes home, if they are free to
    s.men = s.men.filter(m => m.owes > 0 || m.why === 'pushed' || !(m.lost > m.won + 2 && r() < 0.5));
    // rent, sand, somebody who looks the other way
    if (house.coin > 160) trade.purses.gives(this.node, house, -0.4 * (house.coin - 160));
    if (house.coin < 80) trade.purses.gives(this.node, house, 25); // somebody always puts something in
    // it is said some days ahead, so that people can save up for it
    if (!(s.great >= day)) s.great = day + (s.great ? GREAT : 3) + floor(5 * r());
    if (s.champ && s.champ.id !== 'you' && !this.man(s.champ.id)) s.champ = null; // the title goes home with whoever was only visiting // dead, gone, or tired of it
    this.#regular();
    this.#debts(day);
    for (let i = 0; i < 14 && this.#free(day).length < MEN; i++) this.#finds();
    // one of them may never get there
    const known = s.men.filter(m => this.fit(m, day) && m.won > 2),
      owes = s.regs.filter(q => q.owes > 1);
    if (known.length && owes.length && r() < 0.05) {
      const m = known[floor(r() * known.length)],
        by = owes[floor(r() * owes.length)];
      this.hurts(m.id, 3 + floor(4 * r()), by.id);
    }
    // whoever has a pass and cannot use it
    s.passes = s.regs
      .filter(() => r() < 0.2)
      .slice(0, 3)
      .map(q => ({ id: q.id, coin: PASS, day }));
    this.back.dawn(day);
    this.order.dawn(day);
    this.#card(day);
    this.beasts.dawn(day);
    this.beasts.sets(s.night);
  }
  // Somebody comes for the first time, and then again.
  #regular() {
    const { s } = this;
    for (let i = 0; i < 3 && s.regs.length < REGS; i++) {
      const p = this.trade.residents.any(this.node, this.r());
      if (p && p.coin >= 3 && !this.has(p.id)) s.regs.push({ id: p.id, eye: this.r(), dice: 0.2 + 0.8 * this.r(), owes: 0, since: null }); // prettier-ignore
    }
  }
  // Those who can be put on a bill as they come: not the women, who have theirs, and nobody who is only visiting.
  #free(day) {
    return this.s.men.filter(m => !m.she && !m.guest && this.fit(m, day));
  }
  has(id) {
    return !!this.man(id) || this.s.regs.some(q => q.id === id) || !!this.works.school?.has(id);
  }
  // One of them is bought by the house that keeps fighters (school.js). Gives back what they have done so far.
  leaves(id) {
    const m = this.man(id);
    if (!m || this.order?.s?.friend === id) return null;
    this.s.men = this.s.men.filter(o => o !== m);
    if (this.s.champ?.id === id) this.s.champ = null;
    return { won: m.won, lost: m.lost, had: m.had, hurt: m.hurt };
  }
  // And one of theirs, now that there is no such house any more: whoever likes it boxes here from now on, the others go home.
  returns(m) {
    if (this.dials(m.id).bold < 0.45) return null;
    const o = this.takes(m.id, 'glory');
    return o && Object.assign(o, { won: m.won, lost: m.lost, had: round(m.had), hurt: m.hurt });
  }
  // The house looks about the street for somebody who will get into the ring.
  #finds() {
    const r = this.r(),
      p = this.trade.residents.any(this.node, r);
    if (!p || p.post || this.has(p.id) || !this.fits(p.id)) return;
    const o = this.willing(p.id, 2);
    if (!o.yes) return;
    this.takes(p.id, o.why, o.coin);
  }
  // Would they, for so much? { yes, why, coin }. Whoever is hungry would for little, whoever is bold for nothing, and hardly anybody who has seen one.
  willing(id, coin) {
    const p = this.person(id),
      d = this.dials(id),
      need = clamp(1 - (p?.coin ?? 0) / 14) * 0.6 + (p?.bread < 2 ? 0.2 : 0),
      u = hash(num(id), floor(this.day / 4), 2332);
    if (d.bold > 0.86 && u < 0.35) return { yes: true, why: 'glory', coin: 0 };
    return { yes: u < need * clamp(coin / 3, 0, 1.4) + 0.25 * (d.bold - 0.5), why: 'coin', coin };
  }
  // Somebody boxes for the house from now on. by: who brought them, had: fights they have had elsewhere.
  takes(id, why, coin = 0, by, e) {
    const { s, trade } = this,
      p = this.person(id);
    if (!p || this.man(id) || this.works.school?.has(id)) return null;
    const q = s.regs.find(q => q.id === id),
      // some have done it before, in a yard behind a brewhouse
      had = floor(9 * hash(num(id), 5, 2333) ** 2),
      m = { id, won: 0, lost: 0, had, hurt: 0, why, since: floor(this.day), owes: q?.owes ?? 0 };
    s.regs = s.regs.filter(o => o !== q);
    s.men.push(m);
    const paid = min(coin, floor(s.house.coin));
    s.house.coin -= paid;
    p.coin += paid;
    this.note('pit recruit', { who: p.name, soul: id, what: why, n: paid, by, why: because(e?.id) });
    this.tell([id], why === 'pushed' || why === 'debt' ? { did: 'was made to box', wrong: 0.6, danger: 0.4 } : { did: 'went to box', danger: 0.25, good: 0.1 }); // prettier-ignore
    return m;
  }
  // Two who cannot stand each other settle it in the ring, before everybody (follows.js, of 'rivals'). Both box for the house from now on, and
  // meet in the first bout that both can stand for. e: the deed it comes of. False if either cannot or may not.
  matches(a, b, e) {
    const { s } = this,
      ok = id => {
        const p = this.person(id);
        return (
          !!p && !p.gone && !this.works.school?.has(id) && (!!this.man(id) || (!p.post && this.fits(id)))
        );
      };
    if (!s.begun || s.grudge || a === b || !ok(a) || !ok(b)) return false;
    for (const id of [a, b]) if (!this.man(id)) this.takes(id, 'grudge', 0, undefined, e);
    s.grudge = { a, b, day: floor(this.day), e: e?.id };
    return true;
  }
  // What is owed for too long is taken from the house of whoever owes it, or out of their skin.
  #debts(day) {
    const { s } = this;
    for (const q of [...s.regs]) {
      if (!q.owes || day - q.since < 5) continue;
      const p = this.person(q.id),
        n = p.coin < 8 && this.r() < 0.6 ? 0 : min(q.owes, floor(p.coin / 4)); // or they say that they have nothing
      if (n >= 1) {
        p.coin -= n;
        s.house.coin += n;
        q.owes -= n;
        if (!q.owes) q.since = null;
      } else if (q.owes > 3 && this.r() < 0.75) {
        if (!p.post && this.fits(q.id)) this.takes(q.id, 'debt', 0);
        else {
          this.tell([q.id], { did: 'was beaten', hurt: 0.5, wrong: 0.4 });
          this.note('pit debt', { who: p.name, n: q.owes });
          q.owes = 0;
          q.since = null;
        }
      }
    }
  }
  // Somebody has beaten one of them, so that they cannot box for so many days. by: an id, 'you', or nobody.
  hurts(id, days, by) {
    const m = this.man(id),
      day = floor(this.day);
    if (!m) return false;
    m.hurt = max(m.hurt, day + days);
    const p = this.person(id);
    if (by !== 'you') this.tell([id], { did: 'was beaten', hurt: 0.5, wrong: 0.5, danger: 0.4 });
    this.note('pit fighter hurt', { who: p?.name, soul: id, by: by === 'you' ? 'you' : undefined, w: 1 });
    return true;
  }

  // ---------------------------------------------------------------- tonight's bill
  #card(day, plain) {
    const { s } = this,
      r = () => this.r(),
      l = this.#free(day),
      bouts = [],
      g = s.grudge;
    if (!plain && this.order.due(day)) {
      // everybody who can walk comes to that, and it is the last of the evening
      const { friend } = this.order.s,
        rest = l.filter(m => m.id !== friend);
      this.man(friend).hurt = 0; // they are carried in, if need be
      if (rest.length > 1) bouts.push(this.#bout(0, rest[0].id, rest[1].id));
      bouts.push({ ...this.#bout(bouts.length, 'you', friend), kind: 'order' });
      if (s.great === day) s.great = day + 2;
      s.you.stands = { day, k: bouts.length - 1, side: 'a' };
      s.night = { day, bouts, came: false, in: 0, great: true };
      return;
    }
    if (!plain && s.great !== day && this.#five(day, l)) return;
    if (!plain && s.great !== day) {
      const b = this.#wanted(day, l) ?? this.#other(l);
      if (b) {
        bouts.push(b);
        for (const id of this.stand(b).flat()) if (l.some(m => m.id === id)) l.splice(l.findIndex(m => m.id === id), 1); // prettier-ignore
      }
    }
    // two who have something to settle go first, as soon as both can stand; after a week nobody waits for it any more
    if (g && s.great !== day && !bouts.length) {
      const A = l.find(m => m.id === g.a),
        B = l.find(m => m.id === g.b);
      if (A && B) {
        l.splice(l.indexOf(A), 1);
        l.splice(l.indexOf(B), 1);
        bouts.push({ ...this.#bout(0, g.a, g.b), why: g.e });
      }
      if ((A && B) || day - g.day > 6 || !this.man(g.a) || !this.man(g.b)) s.grudge = null;
    }
    for (let k = bouts.length; k < BOUTS && l.length > 1; k++) {
      // the one most people want to see, and somebody about as good; or now and then somebody who has no business in there. Everybody draws once: a sort that draws as
      // it goes draws as often as the browser likes, and the same world went two ways
      const draws = new Map(l.map(m => [m, m.won + m.had / 3 + r()]));
      l.sort((a, b) => draws.get(b) - draws.get(a));
      const a = l.splice(k ? floor(r() * l.length) : 0, 1)[0],
        da = this.dials(a.id),
        poor = r() < 0.25,
        b = l
          .map(m => [
            m,
            abs(chance(da, this.dials(m.id)) - (poor ? 0.95 : 0.5)) + 0.3 * r() + (a.last === m.id ? 0.3 : 0),
          ]) // prettier-ignore
          .sort((x, y) => x[1] - y[1])[0][0];
      l.splice(l.indexOf(b), 1);
      bouts.push(this.#bout(k, a.id, b.id));
    }
    // the best one last
    if (bouts.length > 1 && r() < 0.8) {
      const fame = b => (this.man(b.a)?.won ?? 0) + (this.man(b.b)?.won ?? 0);
      bouts.sort((x, y) => fame(x) - fame(y));
      bouts.forEach((b, k) => ((b.k = k), (b.at = FIRST + k * SLOT)));
    }
    const own = bouts.find(b => this.stand(b).flat().includes('you'));
    if (own) s.you.stands = { day, k: own.k, side: 'a' };
    s.night = { day, bouts, came: false, in: 0 };
    if (s.great === day) this.#title(day);
  }
  // Who stands on either side: [[a, ...], [b, ...]].
  stand(b) {
    return [[b.a, b.with?.[0]].filter(Boolean), [b.b, b.with?.[1]].filter(Boolean)];
  }
  // What people come to see for a change: two against two, one against two, sticks, or two women. One evening in four or so.
  #other(l) {
    const u = this.r(),
      pick = () => l.splice(floor(this.r() * l.length), 1)[0].id,
      n = l.length;
    if (u > 0.26 || n < 5) return null;
    if (u < 0.07) return this.#kind('two', pick(), pick(), [pick(), pick()]);
    if (u < 0.11) {
      // nobody is put against two who cannot do something
      const best = l.splice(l.reduce((k, m, i) => (this.#sees(m.id) > this.#sees(l[k].id) ? i : k), 0), 1)[0].id; // prettier-ignore
      return this.#kind('odd', best, pick(), [null, pick()]);
    }
    if (u < 0.18) return this.#kind('clubs', pick(), pick());
    const day = floor(this.day),
      she = () => this.s.men.filter(m => m.she && this.fit(m, day));
    for (let i = 0; i < 40 && she().length < 2; i++) {
      const p = this.trade.residents.any(this.node, this.r());
      if (!p || p.post || this.has(p.id) || !this.women(p.id) || !this.willing(p.id, 3).yes) continue;
      const m = this.takes(p.id, this.dials(p.id).bold > 0.7 ? 'glory' : 'coin', 2);
      if (m) m.she = true;
    }
    const w = she().sort((a, b) => b.won - a.won);
    return w.length < 2 ? null : this.#kind('women', w[0].id, w[1 + floor(this.r() * (w.length - 1))].id);
  }
  #kind(kind, a, b, mates) {
    const o = { ...this.#bout(0, a, b), kind, ...(mates && { with: mates }) };
    if (mates) o.price = this.#pays(o);
    return o;
  }
  #pays(o) {
    const [A, B] = this.stand(o).map(l => l.reduce((v, id) => v + this.#sees(id), 0) / l.length),
      p = clamp(1 / (1 + exp(-this.#side(A - B, o.with))), 0.08, 0.92);
    return [p, 1 - p].map(p => round(((1 - CUT) / p) * 10) / 10);
  }
  // How likely, as a logarithm of the odds, that the first side wins, if one of them is so much better than one of the others.
  #side(x, [a, b]) {
    return !a === !b ? 0.7 * x : a ? -(ODD[0] - ODD[1] * x) : ODD[0] + ODD[1] * x;
  }
  // Whoever plays has asked for something: { kind: 'one' | 'clubs' | 'two' | 'odd', who: against whom, mate }. It is for tomorrow.
  asks(kind, who = null, mate = null) {
    const { s } = this;
    if (s.wants || s.asked || s.you.out > this.day || s.great === floor(this.day) + 1) return false;
    s.wants = { kind, who, mate };
    return true;
  }
  #wanted(day, l) {
    const { s } = this,
      w = s.wants;
    s.wants = null;
    if (!w || l.length < 4) return null;
    const near = m => abs(this.#sees(m.id) - this.#sees('you')),
      foes = l.filter(m => m.id !== w.mate).sort((x, y) => near(x) - near(y)),
      b = l.find(m => m.id === w.who)?.id ?? foes[0].id,
      more = foes.find(m => m.id !== b)?.id,
      mate = l.some(m => m.id === w.mate) ? w.mate : foes.filter(m => m.id !== b && m.id !== more)[0]?.id;
    if (w.kind === 'two') return this.#kind('two', 'you', b, [mate, more]);
    if (w.kind === 'odd') return this.#kind('odd', 'you', b, [null, more]);
    return { ...this.#bout(0, 'you', b), ...(w.kind === 'clubs' && { kind: 'clubs' }) };
  }
  // Now and then somebody says that they will take five of them, one after the other: because they owe more than one bout can pay, or because they are like that.
  // Hardly anybody has ever stood at the end of it. The least good of them come first.
  #five(day, l) {
    const { s } = this,
      asked = s.asked;
    s.asked = null;
    if (s.house.coin < PRIZE + 5 || l.length < 6 - !!asked || (!asked && (s.grudge || day - (s.ran ??= day - 6) < 10 || this.r() > 0.15))) return false; // prettier-ignore
    const who = asked ? 'you' : l.filter(m => m.owes > 5 || this.dials(m.id).bold > 0.72).sort((a, b) => b.owes + b.won - a.owes - a.won)[0]?.id; // prettier-ignore
    if (!who) return false;
    const five = l.filter(m => m.id !== who).sort((a, b) => a.won - a.lost + a.had / 3 - (b.won - b.lost + b.had / 3)).slice(0, 5).map(m => m.id); // prettier-ignore
    s.ran = day;
    s.night = { day, bouts: [{ ...this.#bout(0, who, five[0]), run: five, price: this.#odds(who, five) }], came: false, in: 0 }; // prettier-ignore
    if (asked) s.you.stands = { day, k: 0, side: 'a' };
    return true;
  }
  // Whoever plays says so. It is for tomorrow: five people have to be told.
  dares() {
    const { s } = this;
    if (s.asked || s.great === floor(this.day) + 1 || s.you.out > this.day || s.house.coin < PRIZE + 5)
      return false;
    return (s.asked = true);
  }
  #odds(a, five) {
    const p = clamp(
      five.reduce((p, id, k) => p * later(this.#sees(a) - this.#sees(id), k), 1),
      0.06,
      0.92,
    );
    return [p, 1 - p].map(p => round(((1 - CUT) / p) * 10) / 10);
  }
  // The great night: whoever holds the title, or the best there is, against the best of the others; and before that two who want to be seen.
  #title(day) {
    const { s } = this,
      worth = m => m.won - 0.6 * m.lost + 0.3 * m.had,
      l = s.men.filter(m => this.fit(m, day)).sort((a, b) => worth(b) - worth(a)),
      a = l.find(m => m.id === s.champ?.id) ?? l[0],
      // whoever holds it in the other city has been asked over, once there is somebody here worth coming for
      far = s.champ && this.r() < (s.champ.id === 'you' ? 0.7 : 0.4) && this.#guest(),
      b = far || l.find(m => m !== a);
    if (s.champ?.id === 'you' && s.you.lives && b) {
      const rest = l.filter(m => m !== b);
      s.night = { day, bouts: [...(rest.length > 1 ? [this.#bout(0, rest[0].id, rest[1].id)] : [])], came: false, in: 0, great: true }; // prettier-ignore
      s.night.bouts.push({ ...this.#bout(s.night.bouts.length, 'you', b.id), title: true, ...(far && { guest: far.from }) }); // prettier-ignore
      s.you.stands = { day, k: s.night.bouts.length - 1, side: 'a' };
      return;
    }
    if (!a || !b) return void (s.great = day + 2); // not tonight: everybody lies at home
    const rest = l.filter(m => m !== a && m !== b),
      bouts = rest.length > 1 ? [this.#bout(0, rest[0].id, rest[1].id)] : [];
    bouts.push({ ...this.#bout(bouts.length, a.id, b.id), title: true, ...(far && { guest: far.from }) });
    s.night = { day, bouts, came: false, in: 0, great: true };
  }
  // The best there is in another city, for one night. They are back home the next day, with the title of this one if they were the better.
  #guest() {
    for (const [node, w] of Object.entries(this.trade.works)) {
      const c = node !== this.node && w.pit?.s.champ,
        m = c && c.id !== 'you' && w.pit.man(c.id);
      if (!m || !w.pit.fit(m) || this.man(m.id)) continue;
      const g = { ...m, guest: true, from: node, owes: 0 };
      this.s.men.push(g);
      return g;
    }
    return null;
  }
  // Whoever plays boxes this one tonight, before anybody else: the house has written it down, and nobody has asked. Two others come after them.
  bills(foe) {
    const { s } = this,
      day = floor(this.day),
      l = this.#free(day).filter(m => m.id !== foe && !m.she),
      m = this.man(foe);
    if (!m || l.length < 2) return null;
    m.hurt = min(m.hurt, day);
    l.sort((a, b) => b.won + b.had / 3 - (a.won + a.had / 3));
    const a = l[0].id,
      da = this.dials(a),
      b = l.slice(1).sort((x, y) => abs(chance(da, this.dials(x.id)) - 0.5) - abs(chance(da, this.dials(y.id)) - 0.5))[0].id; // prettier-ignore
    if (s.great === day) s.great = day + 3;
    s.grudge = null;
    s.night = { day, bouts: [this.#bout(0, 'you', foe), this.#bout(1, a, b)], came: false, in: 0 };
    s.you.stands = { day, k: 0, side: 'a' };
    this.beasts.sets(s.night, true);
    return s.night.bouts[0];
  }
  // For the menu and the tools: tonight is one, if nobody has come yet.
  makes() {
    const { s } = this,
      day = floor(this.day);
    if (!s.night?.great && s.night?.day === day && s.night.bouts.every(b => b.won === undefined && !b.begun)) ((s.great = day), this.#title(day)); // prettier-ignore
    return !!s.night?.great;
  }
  #bout(k, a, b) {
    return { k, at: FIRST + k * SLOT, a, b, seed: floor(1e9 * this.r()), price: this.#price(a, b), bets: [] };
  }
  // What is paid back for one coin on either of them. The house goes by what everybody can see: size, and who has won so far. It keeps its cut.
  #sees(id) {
    // whoever plays has a name like anybody else, once they have done something for it
    const m = id === 'you' ? this.s.you : this.man(id),
      d = id === 'you' ? this.youAre() : this.dials(id);
    return 5 * (d.strong + 0.5 * d.tough) + 0.35 * ((m?.won ?? 0) - (m?.lost ?? 0)) + 0.12 * (m?.had ?? 0);
  }
  #price(a, b) {
    const p = clamp(1 / (1 + exp(this.#sees(b) - this.#sees(a))), 0.08, 0.92);
    return [p, 1 - p].map(p => round(((1 - CUT) / p) * 10) / 10);
  }
  // How good whoever is playing is thought to be; the game may know better.
  youAre() {
    return this.back.dials;
  }
  // The places that are free tonight, because somebody lies at home: [{ b, side, id }]
  get short() {
    const { night } = this.s,
      day = floor(this.day);
    if (night?.day !== day) return [];
    return night.bouts
      .filter(b => b.won === undefined && b !== this.watched && !b.run && !b.with && b.kind !== 'order')
      .flatMap(
        b =>
        ['a', 'b'].filter(q => b[q] !== 'you' && !(this.man(b[q]) && this.fit(this.man(b[q]), day))).map(side => ({ b, side, id: b[side] })), // prettier-ignore
      );
  }
  // Somebody has the place.
  stands(b, side, id) {
    (b.stood ??= []).push([id, b[side]]);
    b[side] = id;
    b.price = this.#price(b.a, b.b);
    b.throws = null;
    if (b.hides) b.hides[side === 'a' ? 0 : 1] = null;
    if (id === 'you') this.s.you.stands = { day: this.s.night.day, k: b.k, side };
  }

  // ---------------------------------------------------------------- the evening
  // Whether somebody is looking on while two box: it is over when it is over, past midnight too.
  get seen() {
    return !!this.watched && this.watched.won === undefined;
  }
  step() {
    const { s } = this,
      day = floor(this.day),
      h = this.day - day,
      { night } = s;
    // it was there before anybody looked: with its people, and what they have won
    if (!s.begun && this.trade.residents.any(this.node, 0.5)) {
      s.begun = true;
      for (let i = 0; i < 260 && s.men.length < MEN + 3; i++) this.#finds();
      for (const m of s.men)
        for (let i = floor(9 * this.r()); i > 0; i--) this.r() < 0.25 + 0.5 * this.dials(m.id).strong ? m.won++ : m.lost++; // prettier-ignore
      for (let i = 0; i < 4; i++) this.#regular();
      return this.dawn();
    }
    this.back.work.tick(h);
    if (this.seen) return; // everything else waits for the two in the ring
    if (night && night.day < day) for (const b of night.sport ? [...night.bouts, night.sport] : night.bouts) this.settle(b); // prettier-ignore
    if (s.late) {
      s.late = false;
      return this.dawn();
    }
    if (night?.day !== day || h < OPEN) return;
    if (!night.came) this.#evening();
    for (const b of night.bouts)
      if (h > b.at + SLOT - 0.012 && b.won === undefined && !(b.a === 'you' || b.b === 'you')) this.settle(b); // prettier-ignore
    if (night.sport?.won === undefined && h > night.sport?.at + 0.1) this.settle(night.sport);
  }
  #evening() {
    // five are wanted, and some of them lie at home. If it cannot be made up, there are two bouts as on any other evening
    const R = this.s.night.bouts.find(b => b.run);
    if (R) {
      const here = id => !!this.man(id) && this.fit(this.man(id)),
        l = R.run.filter(here);
      for (const m of this.#free()) if (l.length < 5 && m.id !== R.a && !l.includes(m.id) && this.fit(m)) l.push(m.id); // prettier-ignore
      if (l.length < 5 || !(R.a === 'you' || here(R.a))) {
        if (R.a === 'you') this.s.you.stands = null;
        this.#card(this.s.night.day, true);
      } else [R.run, R.b] = [l, l[0]];
    }
    const { s, trade } = this,
      { night, house } = s,
      r = () => this.r();
    night.came = true;
    // whoever lies at home is not there, and the house takes whom it can get
    for (const o of this.short) {
      const on = night.bouts.flatMap(b => this.stand(b).flat()),
        spare = this.#free().find(m => !on.includes(m.id));
      if (spare) this.stands(o.b, o.side, spare.id);
      else {
        for (let i = 0; i < 12; i++) {
          const p = trade.residents.any(this.node, r());
          if (!p || p.post || this.has(p.id) || !this.fits(p.id)) continue;
          // the money is on the table and the people are shouting: they are not asked twice
          this.takes(p.id, this.willing(p.id, 3).yes ? 'coin' : 'pushed', 2);
          this.stands(o.b, o.side, p.id);
          break;
        }
      }
    }
    night.bouts = night.bouts.filter(b => this.stand(b).flat().every(id => id === 'you' || (this.man(id) && this.fit(this.man(id))))); // prettier-ignore
    if (s.you.stands?.day === night.day && !night.bouts.some(b => this.stand(b).flat().includes('you'))) s.you.stands = null; // prettier-ignore
    if (night.sport && !this.beasts.stands(night.sport)) night.sport = null;
    if (!night.bouts.length) return;
    // a pass that was one too many finds somebody
    for (const q of s.passes) {
      const p = trade.residents.any(this.node, r()),
        of = this.person(q.id);
      if (p && of && !of.gone && p.id !== q.id && p.coin >= q.coin) {
        p.coin -= q.coin;
        of.coin += q.coin;
      }
    }
    s.passes = [];
    // sold? Somebody owes the house, and most of the coin will be on them
    for (const b of night.bouts)
      for (const [who, id] of [b.a, b.b].entries()) {
        const m = this.man(id);
        if (!b.throws && !b.run && !b.with && b.kind !== 'order' && id !== 'you' && m?.owes > 0 && b.price[who] < 1.8 && r() < 0.35) b.throws = { who, round: 2 + floor(3 * r()) }; // prettier-ignore
      }
    // and some have something in a rag, or in the belt. Hardly anybody: mostly those who cannot afford to lose
    for (const b of night.bouts)
      for (const [who, id] of [b.a, b.b].entries()) {
        const m = this.man(id),
          u = r();
        if (!m || b.throws || b.kind === 'order' || b.hides?.[who] || (b.run && who) || b.with) continue;
        const wants = 0.012 + 0.05 * (m.owes > 0) + 0.06 * !!b.why + 0.05 * (b.price[who] > 3) + 0.03 * !!b.title - 0.03 * (m.won > 5); // prettier-ignore
        if (u < wants) (b.hides ??= [null, null])[who] = hash(b.seed % 65521, 6 + who, 2334) < 0.5 ? 'club' : 'knuckles'; // prettier-ignore
      }
    // those whose names nobody asks pay at the door, drink, and lose a little
    const who = s.regs.filter(q => night.great || r() < 0.75);
    night.in = (night.great ? 520 + floor(180 * r()) : 40 + floor(60 * r())) + who.length;
    trade.purses.gives(this.node, house, round(night.in / (night.great ? 6 : 3.5))); // many of them have never paid for anything
    for (const q of who) {
      const p = this.person(q.id);
      if (!p || p.gone) continue; // gone since this morning
      for (const b of night.sport ? [...night.bouts, night.sport] : night.bouts) {
        if (r() > q.dice) continue;
        // what they think of it: something of what is so, something of what is said, and beer
        const real = this.#real(b),
          said = b.price[1] / (b.price[0] + b.price[1]),
          v = clamp(said + q.eye * (real - said) + 0.5 * (r() - 0.5), 0.02, 0.98),
          side = v * b.price[0] >= (1 - v) * b.price[1] ? 0 : 1,
          sure = [v, 1 - v][side] * b.price[side] - 1;
        if (sure < -0.1) continue;
        let n = min(b.title ? 30 : 12, floor(p.coin * (0.15 + 0.5 * q.dice * clamp(sure + 0.4))));
        if (n < 1) {
          // on the slate, as long as it is short
          if (q.owes > 9 || r() > q.dice) continue;
          n = 2;
          q.owes += n;
          q.since ??= night.day;
          b.bets.push([q.id, side, n]);
          continue;
        }
        if (n * b.price[side] > house.coin / 4) continue;
        p.coin -= n;
        house.coin += n;
        b.bets.push([q.id, side, n]);
        // now and then somebody has more on it than they can lose, and a knife
        if (
          q.sore &&
          n > 7 &&
          !b.knife &&
          !b.throws &&
          !b.with &&
          b.kind !== 'order' &&
          b.k !== 's' &&
          r() < 0.06
        )
          b.knife = this.#aims(b, 1 - side, q.id);
        // whoever has lost the last one wants it back today, with coin they do not have
        if (q.sore && q.owes < 10 && r() < 0.7 * q.dice) {
          const more = 2 + floor(3 * r());
          q.owes += more;
          q.since ??= night.day;
          b.bets.push([q.id, side, more]);
        }
      }
    }
  }
  #aims(b, who, by) {
    const h = i => hash(b.seed % 65521, i, 2334);
    return {
      who,
      round: 1 + floor(2.2 * h(8)),
      after: 6 + floor(14 * h(9)),
      by,
      ...(b.run && { n: floor(3 * h(10)) }),
    };
  }
  // Whoever plays pays somebody up there to throw one at the other one, or puts something away for the bout. Returns whether that is done.
  pays(b, coin, purse) {
    const who = 1 - [b.a, b.b].indexOf('you');
    if (who > 1 || b.with || b.knife || b.begun || purse.coin < coin) return false;
    purse.coin -= coin;
    this.trade.purses.put(this.node, coin);
    b.knife = this.#aims(b, who, 'you');
    return true;
  }
  hides(b, what) {
    const who = [b.a, b.b].indexOf('you');
    if (who < 0 || b.with || b.begun) return false;
    (b.hides ??= [null, null])[who] = what;
    return true;
  }
  // What boxing.js is to know of it: the two sets of dials with what is hidden, and the rest.
  // men: a and b, and with b.with those beside them, or null.
  sets(b, men, how) {
    const more = b.kind === 'odd' && +!b.with[0], // on this side there are two
      is = (m, i) => ({ ...m, ...(b.kind === 'clubs' && { style: 'sticks' }), ...(i === more && { worn: max(m.worn ?? 0, WORN) }) }); // prettier-ignore
    return [
      ...men.slice(0, 2).map((m, i) => is({ ...m, hides: b.hides?.[i] ?? null }, i)),
      { ...how, ...(b.kind === 'order' && { last: true }), throws: b.kind === 'order' ? this.order.throws : b.throws, knife: b.knife, ...(b.with && { with: [men[2], men[3]].map((m, i) => m && is(m, i)) }) }, // prettier-ignore
    ];
  }
  #real(b) {
    if (b.k === 's') return this.beasts.real(b);
    if (b.run) return b.run.reduce((p, _, k) => p * this.#runs(b, k), 1);
    if (this.stand(b).flat().includes('you')) return 0.5;
    if (!b.with) return chance(this.dials(b.a), this.dials(b.b));
    const L = p => Math.log(p / (1 - p)),
      [A, B] = this.stand(b),
      v = A.flatMap(a => B.map(q => L(clamp(chance(this.dials(a), this.dials(q)), 0.01, 0.99))));
    return 1 / (1 + exp(-this.#side(v.reduce((s, x) => s + x, 0) / v.length, b.with)));
  }
  // How likely whoever has taken on five is to beat the one after k others.
  #runs(b, k) {
    if (b.a === 'you') return later(0.5, k);
    const p = clamp(chance(this.dials(b.a), this.dials(b.run[k])), 0.005, 0.995),
      by = b.knife?.n === k ? (b.knife.who ? KNIFED : -KNIFED) : 0;
    return later(Math.log(p / (1 - p)) + by + (HELPS[b.hides?.[0]] ?? 0), k);
  }
  // How it will go if nobody is there to see: { won: 0 | 1, how, round }. Chance of its own, so that the evening is the same whenever it is asked.
  foretold(b) {
    const u = i => hash(b.seed % 65521, i, 2334);
    if (b.run) {
      let n = 0;
      while (n < b.run.length && u(20 + n) < this.#runs(b, n)) n++;
      return { won: +(n < b.run.length), how: 'knocked out', round: 1, beaten: n };
    }
    const found = b.throws ? -1 : (b.hides ?? []).findIndex((k, i) => k && u(4 + i) < FOUND[k]),
      p = this.#real(b),
      by =
        (HELPS[b.hides?.[0]] ?? 0) -
        (HELPS[b.hides?.[1]] ?? 0) +
        (b.knife ? (b.knife.who ? KNIFED : -KNIFED) : 0),
      won = b.throws ? 1 - b.throws.who : u(1) < (by ? 1 / (1 + (1 / p - 1) * exp(-by)) : p) ? 0 : 1,
      even = 1 - 2 * abs(this.#real(b) - 0.5);
    if (found >= 0) return { won: 1 - found, how: 'cheated', round: 1 + floor(4 * u(3)) };
    return { won, how: u(2) < 0.15 ? 'given up' : 'knocked out', round: b.throws?.round ?? 1 + floor((2.5 + 4 * even) * u(3)) }; // prettier-ignore
  }
  // It is over. seen: { won, how, round } when somebody was there.
  settle(b, seen) {
    if (b.won !== undefined) return null;
    if (b.k === 's') return this.beasts.settles(b, seen);
    if (b.kind === 'order') return this.order.settles(b, seen);
    const real = !!seen;
    const { s, trade } = this,
      { house, you } = s,
      day = s.night?.day ?? floor(this.day),
      r = () => this.r();
    if (b.run) seen = this.#ran(b, seen, day);
    const ids = [b.a, b.b],
      // whoever plays has signed, and was not there
      away = seen ? -1 : ids.indexOf('you'),
      e = seen ?? (away < 0 ? this.foretold(b) : { won: 1 - away, how: 'did not come', round: 0 }),
      W = ids[e.won],
      L = ids[1 - e.won],
      [w, l] = [W, L].map(id => this.man(id));
    Object.assign(b, { won: e.won, how: e.how, round: e.round });
    if (e.how !== 'did not come') this.back.work.spills();
    // the purse: more for whoever is known, little for whoever was picked up in the street, and what is owed comes off first
    const purse = (id, m, n) => {
      const paid = min(n, floor(house.coin)),
        off = m ? min(m.owes, paid) : 0;
      house.coin -= paid - off;
      if (m) {
        m.owes -= off;
        const p = this.person(id);
        if (p && !p.gone) p.coin += paid - off;
        else house.coin += paid - off;
      } else you.due += paid;
      // whoever plays has paid for their bread
      const part = m ? min(this.back.share(id, paid), floor(max(0, this.person(id)?.coin ?? 0))) : 0; // prettier-ignore
      if (part) ((this.person(id).coin -= part), (you.due += part));
      return paid;
    };
    const prize = b.run
      ? e.won
        ? 3
        : PRIZE
      : (4 + min(6, floor(((W === 'you' ? you.won : w?.won) ?? 0) / 2))) * (b.title ? 3 : 1);
    b.prize = purse(W, w, prize);
    if (away < 0 && e.how !== 'cheated') purse(L, l, b.run ? 1 + 2 * b.beaten * e.won : b.title ? 5 : 1);
    else you.known = 0; // that is remembered at the door
    if (W === 'you' || L === 'you') {
      const k = W === 'you' ? 'won' : 'lost';
      if (away < 0 && !b.run) you[k] = (you[k] ?? 0) + 1;
    }
    if (e.how !== 'did not come')
      this.back.after(W, L, e.how === 'cheated' ? L : b.knife && b.knife.by === W ? W : null);
    // whoever stood beside them has won, or lost, as much
    for (const [i, id] of (b.with ?? []).entries()) {
      const m = id && this.man(id);
      if (!m) continue;
      i === e.won ? m.won++ : m.lost++;
      m.hurt = max(m.hurt, day + 1 + floor((i === e.won ? 2 : 4) * r()));
      purse(id, m, i === e.won ? ceil(prize / 2) : 1);
      for (const o of this.stand(b)[i]) if (o !== id) (this.back.turns(o, id, 0.08), this.back.turns(id, o, 0.08)); // prettier-ignore
    }
    if (w) {
      w.won++;
      w.last = L;
      w.hurt = max(w.hurt, day + 1 + (r() < 0.5));
      if (w.won === 3) w.nick ??= NICKS[floor(r() * NICKS.length)];
      if (w.why === 'pushed' && w.won > 1) w.why = 'coin';
    }
    if (l) {
      l.lost++;
      l.last = W;
      l.hurt = max(l.hurt, day + 2 + floor(5 * r()));
    }
    if (e.how === 'cheated') {
      this.#foul(b, L, 1 - e.won);
      for (const o of you.bets) {
        if (o.day !== day || o.k !== b.k || o.done) continue;
        const from = o.with ? (this.person(o.with) ?? { coin: 0 }) : house;
        o.done = true;
        o.got = min(o.n, floor(from.coin));
        from.coin -= o.got;
        you.due += o.got;
      }
    }
    this.counts(b, e.won, e.how);
    this.calls.settled(b);
    this.back.name.after(b, e, W, L);
    if (b.guest) {
      // at home it is known by the evening of the next day
      const at = this.trade.works[b.guest]?.pit,
        g = [W, L].find(id => this.man(id)?.guest),
        m = at?.man(g);
      if (m) {
        g === W ? m.won++ : m.lost++;
        m.hurt = max(m.hurt, day + (g === W ? 2 : 5));
      }
    }
    if (b.title) {
      const kept = s.champ?.id === W;
      s.champ = kept ? { ...s.champ, kept: s.champ.kept + 1 } : { id: W, since: day, kept: 0 };
      this.note('pit champion', {
        who: this.name(W),
        of: this.name(L),
        what: kept ? 'kept' : 'new',
        ...(b.guest && { from: b.guest }),
        w: 1,
      });
    }
    this.tell([W], { did: 'won', good: b.title ? 0.8 : 0.45, hurt: 0.2, living: 1 });
    this.tell([L], { did: 'was knocked down', hurt: 0.45, loss: 0.2 });
    const d = this.note('pit fight', { who: this.name(W), of: this.name(L), roles: { actor: W, hit: L }, what: e.how, n: e.round, ...(b.kind && { bout: b.kind, with: b.with?.map(id => id && this.name(id)) }), ...(b.stood && { stood: true }), why: because(b.why), w: (w?.won ?? 0) > 5 || b.why ? 1 : 0 }); // prettier-ignore
    // whoever has no business in there does not always get up
    if (l && !real && e.how === 'knocked out' && r() < 0.012 * (l.had + l.won + l.lost < 3 ? 2.5 : 1))
      this.dies(L, W, d);
    // it is said that somebody lay down who need not have
    if (b.throws && r() < 0.22) this.comesOut(b);
    // a knife is not overlooked, but it came from up there, and nobody saw whose it was. Whoever it met lies at home for longer
    if (b.knife && (b.run ? b.knife.n <= b.beaten : b.knife.round <= e.round)) {
      const m = this.man(ids[b.knife.who]);
      if (m) m.hurt = max(m.hurt, day + 8);
      this.note('pit knife', { who: this.name(ids[b.knife.who]), what: b.knife.who === e.won ? 'won' : 'lost', by: b.knife.by === 'you' ? 'you' : undefined, w: 1 }); // prettier-ignore
    }
    s.log.push({
      day,
      ...(b.run && { beaten: b.beaten }),
      a: b.a,
      b: b.b,
      won: e.won,
      how: e.how,
      round: e.round,
      seen: !!real,
    });
    return { won: W, lost: L, prize: b.prize };
  }
  // What everybody gets who had coin on it, and what stays with the house.
  counts(b, won, how) {
    const { s } = this,
      { house, you } = s,
      day = s.night?.day ?? floor(this.day);
    for (const [id, side, n] of b.bets) {
      const p = this.person(id),
        q = s.regs.find(q => q.id === id) ?? this.man(id);
      if (how === 'cheated') {
        // everybody has back what they put down; whoever put down what they did not have owes it no longer
        const back = min(n, floor(house.coin));
        if (q?.owes >= n) q.owes -= n;
        else if (p && !p.gone) ((house.coin -= back), (p.coin += back));
        if (q && !q.owes) q.since = null;
        continue;
      }
      if (q) q.sore = side !== won;
      if (side !== won) {
        continue;
      }
      const get = min(floor(n * b.price[side]), floor(house.coin)),
        off = min(q?.owes ?? 0, get);
      if (q) q.owes -= off;
      if (q && !q.owes) q.since = null;
      if (!p || p.gone) continue;
      house.coin -= get - off;
      p.coin += get - off;
    }
    for (const o of you.bets)
      if (o.day === day && o.k === b.k && !o.done) {
        o.done = true;
        if (o.side !== won) continue;
        let get;
        if (o.with) get = this.back.pays(o, o.side === won);
        else {
          get = min(floor(o.n * o.price), floor(house.coin));
          house.coin -= get;
        }
        you.due += get;
        o.got = get;
      }
  }
  // Somebody had something in their hand, and it was seen. They are thrown out, not gently, and there is a new name for them.
  #foul(b, id, who) {
    const { s } = this,
      day = s.night?.day ?? floor(this.day),
      m = this.man(id),
      what = b.hides?.[who];
    if (m) {
      m.hurt = max(m.hurt, day + OUT);
      m.nick = 'Heavy Hand';
      m.fouls = (m.fouls ?? 0) + 1;
      if (m.won > m.lost) m.won = m.lost; // nobody believes the others any more either
    } else Object.assign(s.you, { known: 0, out: day + OUT });
    this.tell([id], { did: 'was beaten', hurt: 0.5, danger: 0.4, wrong: 0.1 });
    this.note('pit cheat', { who: this.name(id), what, w: 1 });
  }
  // One against five: those who were beaten on the way go home as anybody does who has lost, and whoever it ended with is the other one of this bout.
  #ran(b, seen, day) {
    const e =
        seen ?? (b.a === 'you' ? { won: 1, how: 'did not come', round: 0, beaten: 0 } : this.foretold(b)),
      n = (b.beaten = e.beaten),
      A = this.man(b.a);
    for (const id of b.run.slice(0, min(n, 4))) {
      const m = this.man(id);
      if (!m) continue;
      m.lost++;
      m.last = b.a;
      m.hurt = max(m.hurt, day + 2 + floor(4 * this.r()));
      this.tell([id], { did: 'was knocked down', hurt: 0.35, loss: 0.1 });
    }
    if (A) A.won += min(n, 4);
    if (A && n > 4) A.nick = 'Five Men';
    b.b = b.run[min(n, 4)];
    if (e.round) this.note('pit five', { who: this.name(b.a), n, what: n > 4 ? 'all' : 'some', w: n > 2 ? 1 : 0 }); // prettier-ignore
    if (b.a === 'you' && !e.round) return undefined; // settled as for anybody who has signed and was not there
    return seen ?? e;
  }
  // by: who knocked them down, if anybody; e: the deed of the fight
  dies(id, by, e) {
    const p = this.person(id);
    if (!p) return;
    this.note('pit death', { who: p.name, mind: id, ...(by && { by, of: this.name(by) }), why: because(e?.id), w: 2 }); // prettier-ignore
    this.s.men = this.s.men.filter(m => m.id !== id);
    p.dies('a fight for money');
  }
  comesOut(b) {
    const { s } = this,
      id = [b.a, b.b][b.throws.who],
      m = this.man(id);
    s.sold = { day: s.night?.day ?? floor(this.day), id };
    this.back.name.whispers(id);
    // they want their coin back, and they want him
    for (const [who, side, n] of b.bets) {
      const p = side === b.throws.who && this.person(who);
      if (!p || p.gone || s.house.coin < n) continue;
      s.house.coin -= n;
      p.coin += n;
    }
    if (m) m.hurt = max(m.hurt, floor(this.day) + 9);
    this.tell([id], { did: 'was beaten', hurt: 0.7, danger: 0.5, wrong: 0.2 });
    this.note('pit sold', { who: this.name(id), w: 1 });
  }

  // ---------------------------------------------------------------- whoever is playing
  // What gets them past the door today: 'known', 'pass', 'boxes', 'one short', or null.
  way() {
    const { you, night } = this.s,
      day = floor(this.day);
    if (you.out > day) return null; // they were found out, and it is remembered
    if (you.stands?.day === day) return 'boxes';
    if (you.in === day) return 'pass';
    if (you.known >= 0.5) return 'known';
    return night && this.short.length ? 'one short' : null;
  }
  // The pass of somebody who has one too many. purse: { coin }.
  buys(id, purse) {
    const { s } = this,
      q = s.passes.find(q => q.id === id),
      p = this.person(id);
    if (!q || !p || purse.coin < q.coin) return false;
    purse.coin -= q.coin;
    p.coin += q.coin;
    s.passes = s.passes.filter(o => o !== q);
    s.you.in = floor(this.day);
    return true;
  }
  // Somebody who goes there says a word at the door: once they like whoever asks, or have had a drink from them. Returns whether they do.
  vouches(id, liked = 0) {
    const { s } = this,
      { you } = s;
    if (!this.has(id)) return false;
    const drinks = (you.stood ??= {})[id] ?? 0;
    if (hash(num(id), 9, 2335) + 0.4 * liked + 0.3 * drinks < 0.75) return false;
    you.known = max(you.known, 0.5);
    you.by = id;
    return true;
  }
  drinks(id, purse) {
    const { you } = this.s;
    if (purse.coin < 1) return false;
    purse.coin--;
    this.trade.purses.put(this.node, 1);
    (you.stood ??= {})[id] = (you.stood[id] ?? 0) + 1;
    return true;
  }
  // coin on one of tonight's. Returns null, or why not: 'broke', 'late', 'own', 'house'.
  bets(b, side, n, purse) {
    const { s } = this,
      mine = [b.a, b.b].indexOf('you');
    if (b.won !== undefined || b.begun) return 'late';
    if (mine >= 0 && mine !== side) return 'own';
    if (purse.coin < n) return 'broke';
    if (n * b.price[side] > s.house.coin) return 'house';
    purse.coin -= n;
    s.house.coin += n;
    const o = s.you.bets.find(o => o.day === s.night.day && o.k === b.k && o.side === side && o.price === b.price[side]); // prettier-ignore
    if (o) o.n += n;
    else s.you.bets.push({ day: s.night.day, k: b.k, side, n, price: b.price[side] });
    return null;
  }
  // What has been won and not yet fetched.
  collects(purse) {
    const { you } = this.s,
      n = you.due;
    you.due = 0;
    purse.coin += n;
    return n;
  }
  // Somebody is brought in off the street for so much, or without being asked. The house pays for them, and remembers who brought them.
  brings(id, how, coin, purse) {
    const { s } = this,
      p = this.person(id);
    if (!p || this.has(id)) return 0;
    const paid = how === 'pushed' ? 0 : min(coin, purse.coin);
    purse.coin -= paid;
    p.coin += paid;
    this.takes(id, how, 0, 'you');
    s.you.known = min(1, s.you.known + 0.35);
    s.you.in = floor(this.day);
    const day = floor(this.day),
      o = s.night?.day === day && this.short[0];
    if (o) this.stands(o.b, o.side, id);
    const get = min(3, floor(s.house.coin));
    s.house.coin -= get;
    purse.coin += get;
    return get;
  }
  // They get into the ring themselves, in a place that is free, or one the house makes free for somebody it knows; for the title once they have won three. Returns the bout.
  signs() {
    const { s } = this,
      day = floor(this.day);
    if (s.night?.day !== day || s.you.stands?.day === day || s.you.out > day) return null;
    const o = this.short[0] ?? (s.you.known >= 0.5 && s.night.bouts.filter(b => b.won === undefined && !b.begun && b !== this.watched).sort((x, y) => ((s.you.won ?? 0) > 2 ? 1 : -1) * (!!y.title - !!x.title)).map(b => ({ b, side: 'b' }))[0]); // prettier-ignore
    if (!o) return null;
    this.stands(o.b, o.side, 'you');
    return o.b;
  }
}
