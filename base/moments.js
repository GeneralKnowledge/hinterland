// A STAND-IN, to be replaced by the people step of the tidy: what has happened to somebody, by an id that stays theirs, and one function through which
// everything goes that happens between people. Its form is that of base/lived.js, so whoever writes against it need not be written again.
//   life(id)                                      { id, name, temper: { broods, bold, open }, moments, spells }
//   happened({ kind, day, place, who, to, thing, did, danger, hurt, good, wrong, seen, well, names })   gives the moment. who did it, to whom (ids, `to` may be left out)
// The same moment goes into both lives: whoever tells it knows by `who` and `to` which of the two they were. names: what those are called whom nobody else knows.
// Kept in trade.s.lives[id], made when there is something to keep.
import { hash } from './random.js';

const MOST = 9, // more than that nobody keeps apart
  key = id => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 1e6, 7);
// How much there is to tell of it: what was dangerous, hurt, or was done to somebody stays longest.
export const weight = (m, day = m.day) =>
  ((m.danger ?? 0) + (m.hurt ?? 0) + 0.7 * (m.wrong ?? 0) + 0.5 * (m.good ?? 0) + 0.6 * (m.loss ?? 0)) *
  (0.4 + 0.6 * Math.exp((m.day - day) / 60));

export class Lives {
  constructor(trade) {
    this.trade = trade;
  }
  life(id, name) {
    const k = key(id),
      h = i => hash(k, i, 2111);
    return {
      id,
      name,
      temper: { broods: h(1), bold: h(2), open: h(3) },
      moments: this.trade.s.lives?.[id] ?? [],
      spells: [],
    };
  }
  happened(e) {
    const all = (this.trade.s.lives ??= {}),
      { s } = this.trade,
      m = { id: (s.moment = (s.moment ?? 0) + 1), ...e };
    for (const id of new Set([e.who, e.to])) {
      if (id === undefined || id === null) continue;
      const l = (all[id] ??= []);
      l.push(m);
      if (l.length > MOST) l.splice(l.indexOf(l.reduce((a, b) => (weight(b, m.day) < weight(a, m.day) ? b : a))), 1); // prettier-ignore
    }
    return m;
  }
  forget(id) {
    if (this.trade.s.lives) delete this.trade.s.lives[id];
  }
}
