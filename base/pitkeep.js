// What somebody who lives behind a fighting pit has to do with the house and with the others there besides boxing: rules only. The house lends, and sells what one needs; the
// others are short of a coin, or have one; somebody lies there and somebody else brings water; and in the evening there are mugs to be carried and corners to be stood in.
// No coin is made by any of it: it is the house's, or one of theirs, or that of those who come in the evening.
//   credit, borrows(n)     what the house would still lend, by what it thinks of them (pitday.js, favour), and it is written down with a fifth more
//   THINGS, buys(what)     { price }: blanket (one sleeps), rags (the hands keep longer), salve (what is open closes sooner), meat (today something is in them). has(what)
//   asks                   { id, n }: somebody who likes them and has nothing left. lends(id, n), owed(id): { n, late }; wants(id): it is asked for: 'paid', 'not yet' or 'denies'
//   lets(id)               it is forgotten. from(id, n): one of them lends whoever plays something, if they think enough of them; gives(id): it is given back
//   nurses(id)             somebody who cannot stand is looked after: once a day
//   mug()                  one more carried to somebody: { coin: from the house, for a trayful, tip }, or null once they all have one
//   calls(day)             who would like to have them in their corner tonight. promises(id), stands(id): they are there. over(id, won): and so it ended
//   dawn(day)              who pays, who does not, who had nobody behind them
// In back.s.keep, plain data.
import { hash } from './random.js';

const { min, max, floor, ceil } = Math,
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7);
export const THINGS = { blanket: { price: 3 }, rags: { price: 1, lasts: 5 }, salve: { price: 2, lasts: 3 }, meat: { price: 2 } }, // prettier-ignore
  TRAY = 4, // mugs
  MUGS = 20; // so many are wanted in one evening from one person
const LONG = 5; // days, and then it is no longer a loan but a story

export class Keep {
  constructor(back) {
    this.back = back;
    this.s = back.s.keep ??= {
      loans: [],
      has: {},
      mugs: { day: -1, n: 0 },
      nursed: {},
      corner: null,
      lent: -99,
    };
  }
  get pit() {
    return this.back.pit;
  }
  get day() {
    return floor(this.pit.day);
  }
  #coin(id) {
    return id === 'you' ? this.back.purse : this.pit.person(id);
  }
  #from(a, b, n) {
    const A = this.#coin(a),
      B = this.#coin(b),
      k = min(n, floor(A?.coin ?? 0));
    if (!A || !B || k <= 0) return 0;
    A.coin -= k;
    B.coin += k;
    return k;
  }

  // ---------------------------------------------------------------- the house
  get credit() {
    const { you, house } = this.pit.s,
      { favour } = this.back.work;
    if (favour < -0.25 || this.day - this.s.lent < 2) return 0;
    return max(0, min(5 + 10 * max(0, favour), 45 - (you.debt ?? 0), floor(house.coin / 4))) | 0;
  }
  borrows(n) {
    const { you, house } = this.pit.s;
    if (n > this.credit || !this.back.purse) return false;
    house.coin -= n;
    this.back.purse.coin += n;
    you.debt = (you.debt ?? 0) + n + ceil(n / 5);
    this.s.lent = this.day;
    return true;
  }
  has(what) {
    const v = this.s.has[what];
    return what === 'meat' ? v === this.day : !!v;
  }
  buys(what) {
    const T = THINGS[what],
      { purse } = this.back;
    if (this.has(what) || !(purse?.coin >= T.price)) return false;
    purse.coin -= T.price;
    this.pit.s.house.coin += T.price;
    this.s.has[what] = what === 'meat' ? this.day : (T.lasts ?? 1);
    return true;
  }
  // One more time that it was of use.
  uses(what) {
    const { has } = this.s;
    if (!this.has(what)) return false;
    if (THINGS[what].lasts && --has[what] <= 0) delete has[what];
    return true;
  }

  // ---------------------------------------------------------------- those who live there
  get asks() {
    const { back, pit } = this;
    if (!(back.purse?.coin >= 4) || this.s.loans.length > 1) return null;
    const id = back.lives.find(id => id !== 'you' && !this.owed(id) && !this.#mine(id) && back.likes(id, 'you') > 0 && (pit.person(id)?.coin ?? 9) < 2 && hash(num(id), this.day, 3364) < 0.4); // prettier-ignore
    return id ? { id, n: 2 + (hash(num(id), 1, 3364) < 0.5) } : null;
  }
  #mine(id) {
    return this.s.loans.find(L => L.from === id);
  }
  owed(id) {
    const L = this.s.loans.find(L => L.to === id);
    return L ? { n: L.n, late: this.day - L.day > LONG } : null;
  }
  owing(id) {
    return this.#mine(id)?.n ?? 0;
  }
  lends(id, n) {
    if (this.back.purse.coin < n) return false;
    const k = this.#from('you', id, n);
    if (!k) return false;
    this.s.loans.push({ from: 'you', to: id, n: k, day: this.day });
    this.back.turns(id, 'you', 0.15);
    return true;
  }
  #ends(L) {
    this.s.loans = this.s.loans.filter(o => o !== L);
  }
  wants(id) {
    const L = this.s.loans.find(L => L.to === id),
      { back } = this;
    if (!L) return null;
    const has = floor(this.pit.person(id)?.coin ?? 0);
    if (has < L.n) return (back.turns(id, 'you', -0.03), 'not yet');
    if (back.likes(id, 'you') < -0.1 && hash(num(id), L.day, 3365) < 0.7) return 'denies';
    this.#from(id, 'you', L.n);
    this.#ends(L);
    back.turns(id, 'you', -0.02);
    return 'paid';
  }
  lets(id) {
    const L = this.s.loans.find(L => L.to === id);
    if (!L) return;
    this.#ends(L);
    this.back.turns(id, 'you', 0.12);
  }
  from(id, n) {
    const { back } = this;
    if (this.s.loans.some(L => L.to === 'you') || back.likes(id, 'you') < 0.25 || (this.pit.person(id)?.coin ?? 0) < n + 1) return false; // prettier-ignore
    this.s.loans.push({ from: id, to: 'you', n: this.#from(id, 'you', n), day: this.day });
    return true;
  }
  gives(id) {
    const L = this.#mine(id);
    if (!L || this.back.purse.coin < L.n) return false;
    this.#from('you', id, L.n);
    this.#ends(L);
    this.back.turns(id, 'you', this.day - L.day > LONG ? 0.04 : 0.1);
    return true;
  }
  // Water, a rag, and somebody who sits there.
  nurses(id) {
    const { back, pit } = this,
      m = pit.man(id);
    if (!m || !(m.hurt > pit.day) || this.s.nursed[id] === this.day || !back.work.draws(0.06)) return false;
    this.s.nursed[id] = this.day;
    m.hurt = max(0, m.hurt - 0.8);
    back.turns(id, 'you', 0.16);
    back.work.likes(0.05);
    return true;
  }

  // ---------------------------------------------------------------- the evening
  mug() {
    const { mugs } = this.s,
      { back, pit } = this;
    if (mugs.day !== this.day) Object.assign(mugs, { day: this.day, n: 0 });
    if (mugs.n >= MUGS || !back.purse) return null;
    mugs.n++;
    const coin = mugs.n % TRAY ? 0 : min(1, floor(pit.s.house.coin)),
      tip = hash(mugs.n, this.day, 3366) < 0.16 ? pit.trade.purses.coins(pit.node, 1) : 0;
    pit.s.house.coin -= coin;
    back.purse.coin += coin + tip;
    if (coin) back.work.likes(0.02);
    return { coin, tip };
  }
  get served() {
    return this.s.mugs.day === this.day ? this.s.mugs.n : 0;
  }
  // Which of tonight's bouts one of them is in, against somebody else than whoever plays.
  bout(id) {
    const { night } = this.pit.s;
    return night?.day === this.day ? night.bouts.find(b => !b.run && !b.with && b.kind !== 'order' && b.won === undefined && [b.a, b.b].includes(id) && ![b.a, b.b].includes('you')) : undefined; // prettier-ignore
  }
  get corner() {
    const { corner: C } = this.s;
    return C?.day === this.day ? C : null;
  }
  calls() {
    const { back } = this;
    if (this.corner) return null;
    return back.lives.filter(id => id !== 'you' && back.likes(id, 'you') > 0.15 && this.bout(id)).sort((a, b) => back.likes(b, 'you') - back.likes(a, 'you'))[0] ?? null; // prettier-ignore
  }
  promises(id) {
    this.s.corner = { id, day: this.day, came: false };
  }
  stands(id) {
    if (this.corner?.id !== id) this.promises(id);
    if (this.s.corner.came) return;
    this.s.corner.came = true;
    this.back.turns(id, 'you', 0.14);
  }
  // Whoever has won with them there remembers it with a coin.
  over(id, won) {
    if (won) this.back.turns(id, 'you', 0.06);
    return won ? this.#from(id, 'you', 1) : 0;
  }

  // ---------------------------------------------------------------- the morning after
  dawn(day) {
    const { s, back, pit } = this,
      tells = (what, by, n) => back.s.news.push({ what, by, to: 'you', n });
    for (const L of [...s.loans]) {
      const id = L.to === 'you' ? L.from : L.to,
        age = day - L.day;
      if (!pit.man(id) || !back.lives.includes('you')) {
        this.#ends(L); // they are gone, and so is the coin
        continue;
      }
      if (L.to === 'you') {
        if (age > LONG) back.turns(id, 'you', -0.08);
        if (age === LONG + 1) tells('waits', id, L.n);
      } else if (age > 1 && back.likes(id, 'you') > -0.1 && floor(pit.person(id)?.coin ?? 0) >= L.n + 1) {
        this.#from(id, 'you', L.n);
        this.#ends(L);
        back.turns(id, 'you', 0.05);
        tells('paid', id, L.n);
      } else if (age === LONG + 1) {
        back.turns(id, 'you', -0.12); // nobody likes whom they owe
        tells('owes', id, L.n);
      }
    }
    const C = s.corner;
    if (C && C.day < day && !C.came && pit.man(C.id)) {
      back.turns(C.id, 'you', -0.22);
      tells('alone', C.id);
    }
    if (C && C.day < day) s.corner = null;
    for (const id in s.nursed) if (s.nursed[id] < day) delete s.nursed[id];
    // and they do the same for each other
    for (const id of back.lives) {
      const m = pit.man(id);
      if (m?.hurt > day && back.allies(id).some(o => o !== 'you')) m.hurt = max(0, m.hurt - 0.25);
    }
  }
}
