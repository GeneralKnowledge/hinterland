// Milk and cheese on the homesteads, in numbers: what the animals of a house give in a day, the wheels that are made of it, and where they go. Kept in
// a home of life.js as h.milk, litres put by, and h.cheese, the days on which each wheel on its shelf was made, the oldest first.
import { own } from 'base/herds.js';
import { GOODS } from 'base/needs.js';
import { YEAR } from 'base/season.js';
import { kinds } from '../pens.js';

export const RIPE = 16, // days on the shelf: two months, in a year as short as this one
  WHEEL = 10, // litres in one
  ROOM = 6; // of a house's wheels
const GIVES = { cow: 6, goat: 1.5, sheep: 0.5 };
// Litres in a day. They have young in spring, give most in early summer, and are dry in winter.
export function milk(o, h, day) {
  if (h.built < 1) return 0;
  const f = (((day % YEAR) + YEAR) % YEAR) / YEAR,
    full = Math.max(0, Math.min(1, (f - 0.02) / 0.1, (0.78 - f) / 0.22));
  return full * kinds(`farm ${o.id}/${h.i} the ${h.line}s`).reduce((n, k) => n + (GIVES[k] ?? 0), 0);
}
export const ripe = (h, day) => (h.cheese ?? []).filter(d => day - d >= RIPE).length;
// One day of one house. market: somebody of it walks to town today; paid(n): how much of a price the town can pay. Returns how many wheels were sold there.
export function dairy(o, h, day, market, paid = n => n) {
  const got = milk(o, h, day);
  h.cheese ??= [];
  h.milk ??= WHEEL * own(`${o.id}/${h.i}`, 65); // not all on the same day
  // half of it is drunk, or churned
  if (h.cheese.length < ROOM) h.milk += got * 0.5;
  if (h.milk >= WHEEL) {
    h.milk -= WHEEL;
    h.cheese.push(day);
  }
  // summer is put by for winter
  if (!got && (day + h.i) % 6 === 0 && ripe(h, day)) h.cheese.shift();
  let sold = 0;
  while (market && sold < 2 && ripe(h, day) > 2) {
    h.cheese.shift();
    sold++;
  }
  h.coin += paid(sold * GOODS.cheese.coin * 0.8);
  return sold;
}
// One of the ripe ones, for whoever buys or takes it.
export function take(h, day) {
  if (!ripe(h, day)) return false;
  h.cheese.shift();
  return true;
}
