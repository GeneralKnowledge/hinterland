// A shop that lives off what it sells: what it has of its material, what is on the shelf, what is in the till, and what people think of it. Every craft does the same, whatever it
// makes: buys from the stores of its city at the price there, turns so much of it into goods in a day as its hands can, sells to whoever wants some that day and comes to this door
// and not to another, and lives on what is left. Nothing is made out of nothing and no coin appears: it goes from the purse of the city into the till and back (purses.js).
//   b = book()   { mat, shelf, till, fame: 0 to 1, sold: yesterday, owes: for material, there: the last day somebody opened, yours }
//   TRADES[craft] { of: what of the city's stores, per: material for one piece, a day: pieces one good pair of hands makes, price, cost: of the material, wants: how many a day for a
//                   thousand people, with: [another store, how much of it for one of the material], gives: [a store, how much for each piece] what is left over and somebody else
//                   needs (b.side, until whoever keeps the books fetches it), spoils: what part of the shelf is no good the next day, keeps: how many it would like on the shelf, over: the city's store that takes the rest }
//   works(b, craft, { hands, more, stock, purse })   buys and makes, more: what has been ordered besides; purse: { take(n), put(n) }. Gives how much material was used
//   gets(l, n, coin, u)   somebody who needs n of them comes for them, and pays
//   share(l, craft, folk, { poor })   a day's custom, over all of those shops: gives { sold, want } and writes what each has sold
const { min, max } = Math,
  tidy = v => Math.round(v * 1000) / 1000;

export const TRADES = {
  baker: {
    of: 'food',
    per: 0.1,
    a_day: 9,
    price: 0.28,
    cost: 1.2,
    wants: 70,
    spoils: 0.7,
    keeps: 9,
    over: null,
  },
  weaver: {
    of: 'wool',
    per: 0.5,
    a_day: 0.34,
    price: 7,
    cost: 2.4,
    wants: 0.9,
    spoils: 0,
    keeps: 2,
    over: 'wares',
  },
  // a piece is a tool, a pot, or a handful of hinges; a plough is three of them
  smith: {
    of: 'iron',
    with: ['wood', 0.5], // charcoal for the iron, out of the same stores and in the price of it
    per: 0.25,
    a_day: 1,
    price: 2.8,
    cost: 1.8,
    wants: 1.3,
    spoils: 0,
    keeps: 4,
    over: 'wares',
  },
  // a piece is a stool, a shelf, or a door put back on its hinges; a chest is three of them and a cart five
  carpenter: {
    of: 'wood',
    per: 0.15,
    a_day: 1,
    price: 3,
    cost: 1.5,
    wants: 1.6,
    spoils: 0,
    keeps: 4,
    over: 'wares',
  },
  // a piece is a dinner for four, and every beast has a skin
  butcher: { of: 'food', gives: ['hides', 0.06], per: 0.1, a_day: 5, price: 0.5, cost: 1.2, wants: 20, spoils: 0.4, keeps: 6, over: null },
  // hot, in a bowl, for whoever has no hearth
  cook: { of: 'food', with: ['wood', 0.1], per: 0.08, a_day: 8, price: 0.5, cost: 1.4, wants: 22, spoils: 0.9, keeps: 8, over: null },
  cobbler: { of: 'hides', per: 0.25, a_day: 0.9, price: 3.2, cost: 1.6, wants: 1.3, spoils: 0, keeps: 3, over: null },
  // a barrel, or three buckets; the hoops are iron
  cooper: { of: 'wood', with: ['iron', 0.1], per: 0.2, a_day: 0.9, price: 3, cost: 1.6, wants: 1.1, spoils: 0, keeps: 3, over: 'wares' },
  potter: { of: 'clay', with: ['wood', 0.4], per: 0.05, a_day: 4, price: 1.1, cost: 1.4, wants: 6, spoils: 0, keeps: 12, over: null },
  // a sheaf of arrows; a bow is five of them
  fletcher: { of: 'wood', per: 0.05, a_day: 1.5, price: 1.6, cost: 1.5, wants: 1, spoils: 0, keeps: 5, over: null },
  // a doorstep, a hearth put right; a stone with a name on it is two
  mason: { of: 'stone', per: 0.4, a_day: 0.8, price: 3.4, cost: 0.9, wants: 1.1, spoils: 0, keeps: 3, over: null },
  // a hank of yarn: two of them are a length of cloth
  spinner: { of: 'wool', per: 0.25, a_day: 1.2, price: 1.5, cost: 2.4, wants: 0.4, spoils: 0, keeps: 4, over: null },
  // needles, ribbon, a handbreadth of blue: what the workshops of everywhere have made, cut up small
  mercer: { of: 'wares', per: 0.06, a_day: 4, price: 0.9, cost: 5, wants: 6, spoils: 0, keeps: 7, over: null },
}; // prettier-ignore
const FULL = 80, // of goods to send away: then merchants buy no more
  TICK = 6, // what somebody who sells them wool or grain lets them owe
  FLOAT = 12; // coin a shop keeps to buy with

export const book = () => ({ mat: 0, shelf: 0, till: 0, fame: 0.5, sold: 0, owes: 0 });
// What the material costs here: dear where there is little of it. have: what the city has, usual: what it likes to have.
export const costs = (craft, have, usual) =>
  TRADES[craft].cost * max(0.7, min(2.5, usual / max(0.5, have))) ** 0.5;
export const USUAL = { food: 150, wool: 12, iron: 20, wood: 30, wares: 30, hides: 5, clay: 6, stone: 10 };

// Buys so much, if it is there and can be paid. Gives how much it was.
export function fills(b, craft, n, { stock, purse }) {
  const T = TRADES[craft],
    v = costs(craft, stock[T.of] ?? 0, USUAL[T.of]),
    [also, part] = T.with ?? [],
    got = max(0, min(n, (stock[T.of] ?? 0) - 0.5, (b.till + max(0, TICK - b.owes)) / v, also ? ((stock[also] ?? 0) - 0.5) / part : n)); // prettier-ignore
  if (!(got > 0)) return 0;
  stock[T.of] -= got;
  if (also) stock[also] -= got * part;
  const paid = min(b.till, got * v);
  b.till -= paid;
  b.owes += got * v - paid; // it is written down, for a while
  purse.put(paid);
  b.mat += got;
  return got;
}
export function makes(b, craft, n, good = 1) {
  const T = TRADES[craft],
    got = max(0, min(n, b.mat / T.per));
  b.mat = max(0, b.mat - got * T.per);
  b.shelf += got;
  if (T.gives) b.side = (b.side ?? 0) + got * T.gives[1];
  // people notice in a week what it is like now
  if (got > 0) b.fame = min(1, max(0.05, b.fame + 0.12 * min(1, got / T.a_day) * (good - b.fame)));
  return got;
}
export function works(b, craft, { hands = 1, good = 1, more = 0, stock, purse }) {
  const T = TRADES[craft],
    can = T.a_day * hands,
    // what will not be good tomorrow is made by what went yesterday, and a little more
    aim = T.spoils > 0.3 ? min(T.keeps * 1.5, 1.25 * b.sold + 1) + more : T.keeps * 1.5,
    need = max(0, min(can, aim - b.shelf)) * T.per;
  const got = b.mat < need * 2 ? fills(b, craft, need * 3 - b.mat, { stock, purse }) : 0;
  makes(b, craft, need / T.per, good);
  return got;
}
// l: [{ b, open }]. ease: 0 to 1, how easily people there part with coin.
export function share(l, craft, folk, { purse, ease = 1, stock }) {
  const T = TRADES[craft],
    want = ((T.wants * folk) / 1000) * (0.55 + 0.45 * min(1, ease));
  let left = want,
    sold = 0;
  for (const { b } of l) b.sold = 0;
  // whoever finds an empty shelf goes to the next door
  for (let k = 0; k < 3 && left > 0.01; k++) {
    const on = l.filter(({ b, open }) => open && b.shelf > 0.01),
      w = on.reduce((n, { b }) => n + pull(b), 0);
    if (!w) break;
    const all = left;
    for (const { b } of on) {
      const n = min(b.shelf, (all * pull(b)) / w),
        coin = purse.take(n * T.price * (b.dear ?? 1)),
        got = coin / (T.price * (b.dear ?? 1));
      b.shelf -= got;
      b.till += coin;
      b.sold += got;
      left -= got;
      sold += got;
    }
  }
  for (const { b } of l) {
    if (T.over && !b.M && b.shelf > T.keeps) {
      // merchants take the rest, for less
      const n = min(b.shelf - T.keeps, max(0, FULL - (stock[T.over] ?? 0))),
        coin = purse.take(n * T.price * 0.42);
      b.till += coin;
      b.shelf -= n;
      stock[T.over] = (stock[T.over] ?? 0) + n;
    }
    const back = min(b.owes, b.till * 0.5);
    b.owes -= back;
    b.till -= back;
    purse.put(back);
    b.shelf *= 1 - T.spoils;
    // (coin is never rounded: it would be lost)
    for (const k of ['mat', 'shelf', 'fame', 'sold']) b[k] = tidy(b[k]);
  }
  return { sold, want };
}
// Somebody who knows what they need, and not just anybody of a day's custom: n pieces for so much coin (theirs), from one of those who have them. u: 0 to 1, which one.
// Gives the book of whoever sold it, or null where nobody has so many.
export function gets(l, n, coin, u) {
  const on = l.filter(({ b, open }) => open && b.shelf >= n - 0.01),
    all = on.reduce((w, { b }) => w + pull(b), 0);
  let left = u * all;
  const o = on.find(({ b }) => (left -= pull(b)) <= 0) ?? on[0];
  if (!o) return null;
  o.b.shelf = max(0, o.b.shelf - n);
  o.b.till += coin;
  return o.b;
}
const pull = b => (0.1 + b.fame) ** 2 / (b.dear ?? 1) ** 2;
// What is more than it needs to go on with is what they live on.
export function draws(b) {
  const n = max(0, b.till - FLOAT);
  b.till -= n;
  return n;
}
