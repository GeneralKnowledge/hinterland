// What a house remembers. People move in, go hungry, die, are put out; the walls stay, and the next ones find what was left. A book is a plain object that
// whoever looks after some houses keeps with the rest of what they save, one entry for each door: { now, had, marks }. Nothing is made up in here: a house is as old in
// this book as somebody has been looking.
//   dwells(book, i, who, day, why)      who lives there today, { id, name, trade, kids } or null; ask once a day. why: what is said of those who are gone
//   marked(book, i, what, day, name)    something happened in it: 'violence', 'hunger', 'illness', 'age', 'stolen', 'put out'
//   past(book, i, day)                  what can still be told: { years: how long those who live there have, before: { name, trade, why, kids, ago } or null, kids: how many grew
//                                       up there before them, dread: 0 to 1, how little anybody who knows wants to live there, worst: the mark that weighs most }
const YEAR = 96,
  WEIGHS = { violence: 0.7, hunger: 0.55, illness: 0.3, 'put out': 0.12, stolen: 0.1, age: 0.04 },
  { max, min, round } = Math;

const at = (book, i) => (book[i] ??= { now: null, had: [], marks: [] });
export function dwells(book, i, who, day, why = null) {
  if (!who && !book[i]) return;
  const o = at(book, i),
    { now } = o;
  if (now && now.id === who?.id) {
    now.name = who.name; // whoever speaks for them now
    now.trade = who.trade ?? now.trade;
    now.kids = max(now.kids, who.kids ?? 0);
    return;
  }
  if (now) {
    const { id, ...left } = now;
    o.had.push({ ...left, until: day, ...(why && { why }) });
    while (o.had.length > 4) o.had.shift();
  }
  o.now = who
    ? { id: who.id, name: who.name, trade: who.trade ?? null, kids: who.kids ?? 0, from: day }
    : null;
}
export function marked(book, i, what, day, name = null) {
  const { marks } = at(book, i);
  marks.push({ what, day: round(day), ...(name && { name }) });
  // what weighs least is forgotten first
  if (marks.length > 6) marks.splice(marks.indexOf(marks.reduce((a, m) => (weight(m, day) < weight(a, day) ? m : a))), 1); // prettier-ignore
}
const weight = (m, day) => (WEIGHS[m.what] ?? 0.1) * 0.5 ** (max(0, day - m.day) / YEAR);
export function past(book, i, day) {
  const o = book?.[i];
  if (!o) return { years: null, before: null, kids: 0, dread: 0, worst: null };
  const last = o.had.at(-1),
    // those who live there now do not mind what became of their own dead: it is why they stay
    marks = o.marks.filter(m => !o.now || m.day < o.now.from),
    worst = marks.reduce((a, m) => (!a || weight(m, day) > weight(a, day) ? m : a), null);
  return {
    years: o.now ? (day - o.now.from) / YEAR : null,
    before: last ? { name: last.name, trade: last.trade, why: last.why ?? null, kids: last.kids, ago: day - last.until } : null, // prettier-ignore
    kids: min(4, max(0, ...o.had.map(h => h.kids))),
    dread: 1 - marks.reduce((v, m) => v * (1 - weight(m, day)), 1),
    worst,
  };
}
// A door that is no more: what is built there next begins anew.
export const razed = (book, i) => void delete book[i];
// What of that whoever furnishes the house wants to know (household.js): who, with the years they have really been there and who was there before them.
export function lived(who, p) {
  if (!p?.before) return who;
  const { kids, trade } = p.before;
  if (p.years !== null) who.years = min(who.years, p.years);
  who.before = { kids: max(kids, p.kids), trade: p.before.ago < 2 * YEAR ? trade : null };
  return who;
}
// What those who live there now would say about it, from past(); mine: whether they have children of their own.
export function tells({ years, before: b, kids, worst, dread }, mine = false) {
  const l = [];
  if (years === null || years > 3) return l;
  if (worst && dread > 0.12 && worst.name) {
    const n = worst.name;
    if (worst.what === 'violence') l.push(`${n} lived here, and was killed. People still look at our door when they go by.`);
    if (worst.what === 'hunger') l.push(`${n} starved in this house. We keep something on the shelf, always, and never eat it.`);
    if (worst.what === 'illness') l.push(`${n} was ill in here for a long time. We burnt the straw and washed the walls before we slept a night.`);
  } // prettier-ignore
  if (b && b.ago < YEAR) {
    if (b.why === 'put out') l.push(`${b.name} was put out of here, over the rent. We say good morning to each other. It is not easy, for either of us.`);
    else if (b.why === 'went away') l.push(`${b.name} lived here before us, and went away. There was still soup in the pot.`);
    else if (!worst || worst.name !== b.name) l.push(`This is still ${b.name}’s house, to hear people talk. Ask anybody the way to ours and they will tell you the way to ${b.name}’s.`);
  } // prettier-ignore
  if (kids && !mine) l.push('There are cuts beside the door, for how tall somebody’s children were. We have left them there.'); // prettier-ignore
  return l;
}
