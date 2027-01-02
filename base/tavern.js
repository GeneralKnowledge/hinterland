// A tavern and those who come to it: rules only, nothing here is drawn. Two dozen people have a coin or two, a thirst, a liking for dice and a memory. Every
// evening some of them come; what they drink comes out of the casks, what they lose at dice somebody else has won, who cannot pay owes it, and who is owed
// for too long begins to mind. A fight has a reason: a debt, a grudge, a loaded die, now and then only beer. News comes in with those who have heard it and
// goes from mouth to mouth: somebody can only tell what they know, and says who they have it from.
// In N.works.inn: { folk: [{ i, coin, thirst, dice, cheat, hot, owes: { i: n }, since: { i: day }, grudge: { i: 0..1 }, hurt: until day, know: [[deed, from, day]] }],
//   night: { day, who: [i], beer: { i: mugs }, dice: [i], throws: [{ at, by, n }], fight: { a, b, why, n, at, won, done } }, you: { owes: { i: n }, owed: { i: n }, bill, barred },
//   log: [{ day, a, b, why, won, seen, e: the deed of it }], rivals: [{ a, b, day, e }] two whose grudge has grown too big, and the deed that said so }
// Where a game knows who they are, who(i) gives the id residents.js has them under.
import { because } from './ledger.js';
import { Cadgers } from './cadgers.js';

export const REGULARS = 24,
  OPEN = 0.46, // when people begin to come, and when they are sent home
  SHUT = 0.735,
  PRICE = 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  OLD = 9, // for how many days people still talk about something
  RIVAL = 0.6, // a grudge past this, and the two are rivals: everybody knows it, and something has to come of it (follows.js)
  APART = 60; // days before the same two are said to be rivals again

export class Tavern {
  constructor(works) {
    this.works = works;
    const { trade, w } = works,
      r = () => trade.r('tavern');
    this.r = r;
    this.s = w.inn ??= {
      folk: Array.from({ length: REGULARS }, (_, i) => ({
        i,
        coin: works.trade.purses.coins(works.purse, 4 + Math.floor(14 * r())),
        thirst: 0.35 + 0.6 * r(),
        dice: r(),
        cheat: r() < 0.14 ? 0.4 + 0.5 * r() : 0,
        hot: r(),
        owes: {},
        since: {},
        grudge: {},
        hurt: 0,
        know: [],
      })),
      night: null,
      you: { owes: {}, owed: {}, bill: 0, barred: 0 },
      log: [],
      rivals: [],
    };
    this.s.rivals ??= []; // a game that is already running has none
    // in a city there are those who come without a coin, and get their beer all the same
    this.cadgers = trade.node?.[works.node]?.kind === 'city' && !works.at ? new Cadgers(this) : null;
  }
  get store() {
    return this.works.store.tavern;
  }
  get day() {
    return this.works.trade.day;
  }
  // Where it stands: a city, or beside a road (inns.js), where the works have `at`.
  get at() {
    return this.works.at ?? this.works.trade.node[this.works.node];
  }
  get open() {
    const h = this.day % 1;
    return h > OPEN - 0.3 && h < SHUT;
  }
  // Is there anything to be had? A cask is opened when the last one is empty.
  draw(n = 1) {
    const S = this.store;
    let got = 0;
    while (got < n) {
      if (S.beer < 1) {
        if (S.casks < 1) break;
        S.casks--;
        S.beer += 40;
      }
      S.beer--;
      got++;
    }
    return got;
  }
  dawn() {
    const { s } = this,
      day = Math.floor(this.day),
      S = this.store,
      at = this.works.purse,
      { purses } = this.works.trade;
    // a day's wages, and what a household needs out of them
    for (const p of s.folk) {
      if (!this.cadgers?.idles(p, day))
        purses.gives(at, p, Math.min(2 + Math.floor(3 * this.r()), Math.floor(purses.of(at)))); // whole coins, also when there is hardly anything left
      if (p.coin > 9) purses.gives(at, p, -Math.min(p.coin - 9, 1 + Math.floor(p.coin / 5))); // rent, shoes, a cousin's wedding
      p.know = p.know.filter(k => day - k[2] < OLD).slice(-5);
      for (const j in p.grudge) if ((p.grudge[j] *= 0.94) < 0.08) delete p.grudge[j];
    }
    S.food = Math.max(0, S.food - 0.35);
    S.wood = Math.max(0, S.wood - 0.2);
    if (!this.works.keeps && S.coin > 120) purses.gives(at, S, -0.4 * (S.coin - 120)); // the brewer, the baker and the city have their share
    s.log = s.log.filter(e => day - e.day < 30).slice(-20);
    this.#hear(day);
    this.cadgers?.dawn(day);
  }
  // Something has happened somewhere: sooner or later one of them hears of it, on the market or from whoever came with a cart.
  #hear(day) {
    const { trade } = this.works,
      deeds = trade.ledger?.deeds({ since: day - OLD }, 24) ?? [],
      { x, z } = this.at;
    for (const e of deeds) {
      if (e.kind === 'tavern fight' && e.node !== this.works.node) continue;
      if (e.w < 1 && e.node !== this.works.node) continue;
      const far = Math.hypot(e.x - x, e.z - z) / 6000,
        p = this.r() < 0.3 / (1 + 2 * far) ? this.s.folk[Math.floor(this.r() * REGULARS)] : null;
      if (p && !p.know.some(k => k[0] === e.id)) p.know.push([e.id, -1, day]);
    }
  }
  step() {
    const { s } = this,
      day = Math.floor(this.day),
      h = this.day % 1;
    if (h >= OPEN && h < SHUT && s.night?.day !== day) this.#evening(day);
    const f = s.night?.fight;
    if (f && !f.done && this.day >= s.night.day + f.at + 0.03) this.settle(); // nobody was there to see how it went
  }
  // Who comes tonight, and how it goes. What can be seen of it is spread over the evening by the times (`at`: part of the day).
  #evening(day) {
    const { s, r } = this,
      S = this.store,
      who = s.folk.filter(
        p =>
          p.hurt <= day &&
          !(p.out > day) && // they have been told to stay away
          (p.coin >= PRICE || this.cadgers?.lets(p)) &&
          r() < p.thirst * (this.works.comes ?? 1),
      ),
      N = (s.night = { day, who: who.map(p => p.i), beer: {}, dice: [], throws: [], fight: null });
    for (const p of who) {
      const n = this.draw(Math.min(p.coin, 1 + Math.floor(4 * p.thirst * r() + r())));
      p.coin -= n * PRICE;
      S.coin += n * PRICE;
      N.beer[p.i] = n;
    }
    // Whoever owes pays first, if they have it to spare. Some would sooner play with it.
    for (const p of who)
      for (const j in p.owes) {
        const q = s.folk[j];
        if (!who.includes(q)) continue;
        if (p.coin >= p.owes[j] + 1 && r() < 0.75 - 0.4 * p.dice) {
          p.coin -= p.owes[j];
          q.coin += p.owes[j];
          delete p.owes[j];
          delete p.since[j];
        }
      }
    this.#dice(N, who, day);
    // tongues loosen: everybody passes one thing on to somebody who has not heard it
    for (const p of who) {
      const k = p.know[Math.floor(r() * p.know.length)],
        q = who[Math.floor(r() * who.length)];
      if (k && q !== p && !q.know.some(o => o[0] === k[0])) q.know.push([k[0], p.i, day]);
    }
    this.#quarrel(N, who, day, this.cadgers?.evening(N, who, day));
  }
  // Three dice each, the highest takes the pot. Coin only ever goes from one to another.
  #dice(N, who, day) {
    const { r } = this,
      S = this.store,
      at = who
        .filter(p => p.dice > 0.35 && p.coin >= 1 && !(day - p.known < 25)) // nobody throws with a cheat, for a while
        .sort((a, b) => b.dice - a.dice)
        .slice(0, 4);
    if (at.length < 2) return;
    N.dice = at.map(p => p.i);
    const rounds = 5 + Math.floor(6 * r());
    for (let k = 0; k < rounds; k++) {
      const stake = 1 + (r() < 0.25 ? 1 : 0);
      let best = null,
        top = -1;
      const pot = [];
      for (const p of at) {
        if (p.coin < stake && Object.keys(p.owes).length > 1) continue;
        pot.push(p);
        const v = throwDice(r, p.cheat);
        if (v > top || (v === top && r() < 0.5)) {
          top = v;
          best = p;
        }
      }
      if (pot.length < 2) break;
      for (const p of pot)
        if (p !== best) {
          if (p.coin >= stake) {
            p.coin -= stake;
            best.coin += stake;
          } else {
            p.owes[best.i] = (p.owes[best.i] ?? 0) + stake;
            p.since[best.i] ??= day;
            if (best.owes[p.i]) this.#even(p, best);
          }
        }
      // where the house has a share in it, that comes out of the pot
      const { cut = 0 } = this.works;
      if (cut) {
        const n = Math.min(best.coin, this.r() < cut * stake * (pot.length - 1) ? 1 : 0);
        best.coin -= n;
        S.coin += n;
        N.cut = (N.cut ?? 0) + n;
      }
      N.throws.push({ at: 0.53 + (0.17 * k) / rounds, by: best.i, n: top, pot: stake * (pot.length - 1) });
    }
  }
  // Two who owe each other owe only what is left over.
  #even(a, b) {
    const n = Math.min(a.owes[b.i], b.owes[a.i]);
    for (const [p, q] of [
      [a, b],
      [b, a],
    ])
      if (!(p.owes[q.i] -= n)) {
        delete p.owes[q.i];
        delete p.since[q.i];
      }
  }
  // Does anybody hit anybody tonight, and what about?
  #quarrel(N, who, day, cross = []) {
    const { r } = this;
    let best = null;
    const ask = (a, b, why, w, n) => {
      if (a !== b && (!best || w > best.w)) best = { a: a.i, b: b.i, why, w, n };
    };
    for (const p of who) {
      const drunk = Math.min(1, (N.beer[p.i] ?? 0) / 4),
        up = 0.25 + 0.5 * p.hot + 0.5 * drunk;
      for (const q of who) {
        if (q === p) continue;
        if (q.owes[p.i] && day - q.since[p.i] > 6) {
          p.grudge[q.i] = clamp((p.grudge[q.i] ?? 0) + 0.12, 0, 1);
          ask(p, q, 'debt', up * (0.4 + 0.07 * q.owes[p.i]), q.owes[p.i]);
        }
        if (p.grudge[q.i] > 0.35) ask(p, q, 'grudge', up * p.grudge[q.i]);
      }
      if (N.dice.includes(p.i))
        for (const j of N.dice) {
          const q = this.s.folk[j];
          if (q.cheat && q !== p && r() < 0.12) ask(p, q, 'cheat', up * 0.9);
        }
      if (drunk > 0.7 && p.hot > 0.7) ask(p, who[Math.floor(r() * who.length)], 'beer', 0.3 * up);
    }
    for (const { a, b, why, w, n } of cross) ask(a, b, why, w, n);
    // for some evenings after the cook has taken something off the fire for good, somebody says it was eaten by somebody else (follows.js)
    const S = this.s.sour;
    if (S && day - S.day > 4) delete this.s.sour;
    else if (S && who.length > 1) {
      const [p, q] = [...who].sort((a, b) => b.hot - a.hot);
      ask(p, q, 'plate', 0.1 + 0.3 * p.hot);
    }
    if (best && r() < 0.62 * best.w)
      N.fight = { a: best.a, b: best.b, why: best.why, ...(best.n ? { n: best.n } : {}), ...(best.why === 'plate' && { e: S.e }), at: Math.round((0.58 + 0.1 * r()) * 1000) / 1000, done: false }; // prettier-ignore
    if (N.fight?.why === 'plate') delete this.s.sour; // once is enough
  }
  // There is no more of something they came here for. e: the deed of it.
  sours(e) {
    this.s.sour = { e: e.id, day: Math.floor(this.day) };
  }
  // It is over. won: who was left standing, when somebody saw it; else the hotter one, mostly. `by` you: the player had a hand in it.
  settle(won, seen = false) {
    const { s, r, works } = this,
      f = s.night?.fight;
    if (!f || f.done) return null;
    if (f.snow) return (works.snowed?.settle(won), null); // among people who are not all from here (snowed.js)
    const a = s.folk[f.a],
      b = s.folk[f.b],
      w = won ?? (r() < 0.5 + 0.35 * (a.hot - b.hot) ? f.a : f.b),
      W = w === f.a ? a : b,
      L = W === a ? b : a;
    f.done = true;
    f.won = w;
    L.hurt = s.night.day + 2 + Math.floor(3 * r());
    // a beating settles a debt, one way or the other; and is itself something to remember
    if (f.why === 'debt') {
      const n = Math.min(b.coin, b.owes[a.i] ?? 0);
      if (W === a) {
        b.coin -= n;
        a.coin += n;
        delete b.owes[a.i];
        delete b.since[a.i];
      }
    }
    W.grudge[L.i] = 0.1;
    L.grudge[W.i] = clamp((L.grudge[W.i] ?? 0) + 0.3 * r() + 0.1, 0, 1);
    if (f.why === 'cheat') b.known = s.night.day;
    // a grudge is what is left of the last time these two fought
    const last = f.why === 'grudge' ? this.#fights(f.a, f.b).at(-1) : f.why === 'plate' ? f.e : null,
      n = this.at,
      e = works.trade.note('tavern fight', n, { node: works.node, who: this.name(W.i), of: this.name(L.i), roles: this.souls(W.i, L.i), what: f.why, ...(f.n ? { n: f.n } : {}), why: because(last), w: 0 }); // prettier-ignore
    if (e) for (const i of s.night.who) s.folk[i].know.push([e.id, -2, s.night.day]); // they were there
    s.log.push({ day: s.night.day, a: f.a, b: f.b, why: f.why, won: w, seen, e: e?.id });
    if (L.grudge[W.i] > RIVAL) this.#rivals(L, W, s.night.day);
    return { won: W, lost: L };
  }
  // The deeds of the fights between these two that are still talked about, the oldest first.
  #fights(a, b) {
    return this.s.log
      .filter(o => o.e && ((o.a === a && o.b === b) || (o.a === b && o.b === a)))
      .map(o => o.e);
  }
  // a: the one with the grudge. Said once; not again for the same two for a while.
  #rivals(a, b, day) {
    const { s, works } = this,
      two = r => (r.a === a.i && r.b === b.i) || (r.a === b.i && r.b === a.i);
    s.rivals = s.rivals.filter(r => day - r.day < APART);
    if (s.rivals.some(two)) return;
    // in the list before it is written, for what follows of it is decided while it is being written; its number once it is
    const r = { a: a.i, b: b.i, day };
    s.rivals = [...s.rivals, r].slice(-6);
    r.e = works.trade.note('rivals', this.at, { node: works.node, who: this.name(a.i), of: this.name(b.i), roles: this.souls(a.i, b.i), n: this.#fights(a.i, b.i).length, why: because(...this.#fights(a.i, b.i).slice(-3)), w: 1 })?.id ?? null; // prettier-ignore
  }
  // the two of that deed: the one with that number, or the one that is being written now
  #pair(e) {
    return this.s.rivals.find(r => r.e === e.id || r.e === undefined) ?? null;
  }
  // What follows.js needs to know of two who were said to be rivals in that deed: { a, b } as they are (a: the one with the grudge), what one owes
  // the other, how they fought, and who they are (who(i)) where the game knows. Null when that is over.
  rivals(e) {
    const r = this.#pair(e);
    if (!r) return null;
    const a = this.s.folk[r.a],
      b = this.s.folk[r.b],
      log = this.s.log.filter(o => (o.a === r.a && o.b === r.b) || (o.a === r.b && o.b === r.a));
    return { a, b, owes: (a.owes[b.i] ?? 0) + (b.owes[a.i] ?? 0), cheat: log.some(o => o.why === 'cheat'), ids: [this.who?.(r.a), this.who?.(r.b)] }; // prettier-ignore
  }
  // They have shaken hands over it: whoever owes pays what they can, and the rest is let go. Writes it down; that ends them being rivals.
  makesUp(e) {
    const { s, works } = this,
      r = this.#pair(e);
    if (!r) return null;
    const a = s.folk[r.a],
      b = s.folk[r.b];
    for (const [p, q] of [
      [a, b],
      [b, a],
    ]) {
      const n = Math.min(p.coin, p.owes[q.i] ?? 0);
      p.coin -= n;
      q.coin += n;
      delete p.owes[q.i];
      delete p.since[q.i];
      delete p.grudge[q.i];
    }
    s.rivals = s.rivals.filter(o => o !== r);
    return works.trade.note('made up', this.at, { node: works.node, who: this.name(a.i), of: this.name(b.i), roles: this.souls(a.i, b.i), why: because(e.id), w: 1 }); // prettier-ignore
  }
  // Names belong to the city, which says what each of them is called.
  name(i) {
    return this.names?.(i) ?? `a guest`;
  }
  // Two of them in a deed (roles.js). They come and go here and are in no other book, so they are the place and a number.
  souls(a, b) {
    return { actor: `guest:${this.works.node}:${a}`, hit: `guest:${this.works.node}:${b}` };
  }

  // ---------------------------------------------------------------- whoever is playing
  // Throw against one of them for so much. Returns what both threw, and who won: 1 you, -1 they, 0 nobody. purse: { coin }.
  play(i, stake, purse) {
    const p = this.s.folk[i],
      { you } = this.s,
      mine = [0, 0, 0].map(() => 1 + Math.floor(6 * this.r())),
      theirs = [0, 0, 0].map(() => face(this.r, p.cheat)),
      a = mine.reduce((v, n) => v + n),
      b = theirs.reduce((v, n) => v + n);
    if (a !== b) {
      const n = stake;
      if (a > b) {
        const paid = Math.min(p.coin, n);
        p.coin -= paid;
        purse.coin += paid;
        if (paid < n) you.owed[i] = (you.owed[i] ?? 0) + n - paid;
      } else {
        const paid = Math.min(purse.coin, n);
        purse.coin -= paid;
        p.coin += paid;
        if (paid < n) {
          you.owes[i] = (you.owes[i] ?? 0) + n - paid;
          you.since ??= this.day;
        }
      }
    }
    return {
      mine,
      theirs,
      won: Math.sign(a - b),
      cheat: p.cheat > 0 && theirs.filter(n => n === 6).length > 1,
    };
  }
  // What the player owes somebody, or is owed, is paid as far as there is coin.
  pay(i, purse) {
    const { you, folk } = this.s,
      n = Math.min(purse.coin, you.owes[i] ?? 0);
    purse.coin -= n;
    folk[i].coin += n;
    if (!(you.owes[i] -= n)) delete you.owes[i];
    if (!Object.keys(you.owes).length) delete you.since;
    return n;
  }
  collect(i, purse) {
    const { you, folk } = this.s,
      p = folk[i],
      n = Math.min(p.coin, you.owed[i] ?? 0);
    p.coin -= n;
    purse.coin += n;
    if (!(you.owed[i] -= n)) delete you.owed[i];
    return n;
  }
  // One mug over the counter. Returns null, 'dry' or 'broke'.
  serve(purse) {
    if (purse.coin < PRICE) return 'broke';
    if (!this.draw()) return 'dry';
    purse.coin -= PRICE;
    this.store.coin += PRICE;
    return null;
  }
  // The newest thing somebody knows that the player has not heard from them: { e: the deed, from: who told them, or -1 heard about town, -2 seen by themselves }
  tells(i, n = 0) {
    const { trade } = this.works,
      l = (this.s.folk[i]?.know ?? [])
        .map(([id, from]) => ({ e: trade.ledger.s.deeds.find(d => d.id === id), from }))
        .filter(k => k.e);
    return l.length ? l[(l.length - 1 - (n % l.length) + l.length) % l.length] : null;
  }
}
const face = (r, cheat) => (r() < cheat * 0.45 ? 6 : 1 + Math.floor(6 * r()));
function throwDice(r, cheat) {
  return face(r, cheat) + face(r, cheat) + face(r, cheat);
}
