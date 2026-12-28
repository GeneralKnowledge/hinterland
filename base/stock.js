// How many of a kind of game live in each square of the land, over the years, with everybody who eats them: a number for each square and no picture.
// It answers two questions: whether they last with nobody playing, and how many are in a square that somebody walks into.
//
//   const s = new Stock(squares, { deer: 30 });    squares: [{ id, room: how many the grass there feeds, hunters: 0..n, wolves: 0..1 }]
//   s.year(chance)                                 one year goes by; comes back with { born, starved, wolves, hunters }
//   s.take(id, day), s.left(id, day, room)         one is killed by hand; what there is some time after that
//
// Red deer: most grown hinds have one calf a year, and in a full wood about half the calves do not see a second spring, so a herd with room to spare
// grows by about a third in a year. Wolves take more where there are more, and never look long where there are few. Hunters do the same, and leave a
// square alone in which the tracks have become few: the old rule of every hunter who means to stay.
import { hash } from './random.js';

export const DEER = { grows: 0.34, wolves: 0.9, sated: 5, hunter: 1.6, spares: 0.45, wanders: 0.12 };

export class Stock {
  constructor(squares, how = DEER) {
    this.how = how;
    this.list = squares.map(q => ({ ...q, n: q.room }));
    this.by = new Map(this.list.map(q => [q.id, q]));
  }
  get all() {
    return this.list.reduce((a, q) => a + q.n, 0);
  }
  year(chance = Math.random) {
    const H = this.how,
      r = { born: 0, starved: 0, wolves: 0, hunters: 0 },
      // a hard winter now and then, for all of them at once
      hard = chance() < 0.14 ? 0.16 + 0.12 * chance() : 0;
    for (const q of this.list) {
      if (!q.room) continue;
      const born = H.grows * q.n,
        starved = H.grows * q.n * (q.n / q.room) + hard * q.n,
        eaten = Math.min(
          q.n * 0.5,
          (H.wolves * (q.wolves ?? 0) * q.n * q.n) / (H.sated * H.sated + q.n * q.n),
        ),
        shot =
          q.n < H.spares * q.room
            ? 0
            : Math.min(q.n * 0.4, H.hunter * (q.hunters ?? 0) * (q.n / q.room) * (0.7 + 0.6 * chance()));
      q.n = Math.max(0, q.n + born - starved - eaten - shot);
      r.born += born;
      r.starved += starved;
      r.wolves += eaten;
      r.hunters += shot;
    }
    // where it is empty, young ones come from next door
    const was = new Map(this.list.map(q => [q.id, q.n]));
    for (const q of this.list)
      for (const id of q.next ?? []) {
        const o = this.by.get(id);
        if (o?.room) q.n += (H.wanders / 4) * q.room * (was.get(id) / o.room - was.get(q.id) / q.room);
      }
    return r;
  }
}

// What was killed in one herd by the traveller, and how it comes back. book: { key: { n: how many are missing, day } }, written into a saved game.
export function missing(book, key, day, year, { grows } = DEER) {
  const o = book?.[key];
  // a new calf or a young one from next door for about every third of a year
  return o ? Math.max(0, o.n - Math.floor(((day - o.day) / year) * (1 + grows * 6))) : 0;
}
export function lose(book, key, day, year) {
  book[key] = { n: missing(book, key, day, year) + 1, day: Math.floor(day) };
}
// The same for years nobody looked at: some squares have a good year and some a bad one.
export const luck = (i, j, year) => 0.8 + 0.4 * hash(i + 31 * year, j, 941);
