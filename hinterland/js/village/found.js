// Who lives in the two places when a game begins: a few families that go back three generations, spread over both, with their houses, trades and
// posts. It is written as a record/ world. What they feel, owe and remember is laid over it by lives/before.js, and everything after that they do
// themselves. The same seed gives the same people.
import { fresh } from 'record/form.js';
import { Book } from 'record/book.js';

const YEAR = 96,
  // the first and the last part of a name, as the forest's own names are made
  FIRST = ['Aethel', 'Wulf', 'Os', 'Ead', 'Leof', 'God', 'Aelf', 'Wine', 'Hild', 'Cuth', 'Beorn', 'Ida', 'Tova', 'Gunn', 'Bur', 'Ceol', 'Mild', 'Sige'], // prettier-ignore
  LAST = [['ric', 'stan', 'mund', 'red', 'helm', 'gar', 'ulf', 'wig'], ['wen', 'gifu', 'a', 'burh', 'ild', 'run']], // prettier-ignore
  LINES = ['Reeve', 'Alder', 'Thorn', 'Fenn', 'Marsh', 'Holloway', 'Pike', 'Garrow', 'Tolley', 'Wade', 'Hobb', 'Crane', 'Selwood', 'Nettle'], // prettier-ignore
  // what the houses of the market place live by, the most needed first; the leader trades and two more bake
  TRADES = ['guard', 'miller', 'fisher', 'innkeeper', 'smith', 'woodcutter'];
export const PLOTS = 9; // houses a clearing has room for: weald/js/steads.js

// town and village: { name, at: [x, z] }. tries: how often to begin again until the families come out as they should.
// About one try in fourteen gives two places of the right size. With too few of them a new game now and then had no village, and could not begin.
export function found({ seed, town, village, tries = 3000 }) {
  for (let i = 0; ; i++) {
    const w = families(new Book(fresh({ made: { by: 'hinterland village', seed, try: i } })), town, village);
    if (w || i === tries) return w;
  }
}
function families(b, town, village) {
  const c = () => b.chance(`families ${b.w.made.try}`),
    pick = l => l[Math.floor(c() * l.length)],
    span = (x, y) => x + (y - x) * c(),
    used = new Set(),
    name = sex => {
      for (;;) {
        const n = pick(FIRST) + pick(LAST[sex]);
        if (!used.has(n) && !/(.)\1\1|aa|(wine|hild|wulf)\2/i.test(n)) return (used.add(n), n);
      }
    },
    from = Math.floor(c() * LINES.length),
    line = i => LINES[(from + i) % LINES.length],
    spell = (who, day) => ({ who, from: Math.round(day), until: null, how: null, why: null, end: null }),
    age = p => -b.get(p).born / YEAR;
  const folks = ['elder', 'chosen'].map((rule, i) => b.add('folks', { name: `the people of ${[town, village][i].name}`, more: { rule } }).id), // prettier-ignore
    [T, V] = [town, village].map(
      (p, i) =>
        b.add('places', {
          name: p.name,
          kind: i ? 'village' : 'town',
          at: p.at,
          folk: folks[i],
          since: -90 * YEAR,
          holds: i ? { grain: 1 } : { grain: 6, meat: 1 }, // in what one eats in a year, as the generator counts
        }).id,
    );
  const person = (sex, born, of = {}) =>
    b.person({ name: name(sex), sex, born: Math.round(born), folk: folks[0], ...of }, null);
  const wed = (x, y, day) => {
    b.get(x).wed.push(spell(y, day));
    b.get(y).wed.push(spell(x, day));
  };
  // ---- three generations
  const couples = [],
    loose = [];
  let young = [];
  for (let i = 0; i < 7; i++) {
    const far = i >= 5, // the last two came from elsewhere, and nobody knows their parents
      he = person(0, -span(60, 77) * YEAR, { line: line(i) }),
      she = person(1, b.get(he).born + span(0, 7) * YEAR, { line: line(i) }),
      day = Math.max(b.get(he).born, b.get(she).born) + 20 * YEAR,
      kids = [];
    wed(he, she, day);
    for (let k = 0, n = far ? 1 : 2 + Math.floor(c() * 2.4); k < n; k++)
      kids.push(person(c() < 0.5 ? 0 : 1, Math.min(day + (1 + 4.5 * k + 3 * c()) * YEAR, -19 * YEAR), { line: line(i), father: he, mother: she })); // prettier-ignore
    young.push(...kids);
    // Some of the old are dead, and a few of those died not long ago.
    for (const p of [he, she]) {
      const r = b.get(p);
      if (!far && c() < 0.45) continue;
      const day2 = -Math.round(span(c() < 0.4 ? 1 : 6, 14) * YEAR);
      if (b.get(kids.at(-1)).born > day2 - YEAR) continue;
      r.dead = day2;
      r.more = { of: 'an illness' };
    }
    for (const [p, q] of [[he, she], [she, he]]) if (b.get(p).dead !== null) for (const x of [p, q]) for (const s of b.get(x).wed) s.until = Math.min(s.until ?? 0, b.get(p).dead); // prettier-ignore
  }
  young = young.sort((x, y) => b.get(x).born - b.get(y).born || x.slice(1) - y.slice(1));
  while (young.length) {
    const p = young.shift(),
      r = b.get(p),
      q = young.find(
        x =>
          b.get(x).sex !== r.sex &&
          b.get(x).father !== r.father &&
          Math.abs(b.get(x).born - r.born) < 9 * YEAR,
      );
    if (!q || (age(p) < 27 && c() < 0.6)) {
      loose.push(p);
      continue;
    }
    young.splice(young.indexOf(q), 1);
    const day = Math.max(b.get(p).born, b.get(q).born) + span(19, 23) * YEAR;
    if (day > -YEAR) {
      loose.push(p, q);
      continue;
    }
    wed(p, q, Math.round(day));
    const he = r.sex === 0 ? p : q,
      she = he === p ? q : p,
      kids = [];
    for (let at = day + span(1, 3) * YEAR; at < -20 && kids.length < 4; at += span(2.4, 6) * YEAR)
      if (at - b.get(she).born < 42 * YEAR && c() < 0.85) kids.push(person(c() < 0.5 ? 0 : 1, at, { line: b.get(he).line, father: he, mother: she })); // prettier-ignore
    couples.push({ he, she, day, kids });
  }
  // ---- houses: a couple with its children, whoever is still alone, and the old with the eldest child that has a house
  const homes = [],
    into = (p, h, day) => {
      const r = b.get(p);
      r.homes.push(spell(h, Math.max(day, r.born)));
      r.folk = b.get(h).folk;
    };
  const open = (l, s, day) => {
    const h = b.household(
      { line: b.get(l[0]).line, folk: folks[s === T ? 0 : 1], since: Math.round(day), more: { wealth: Math.round(c() ** 2 * 60) + 1 } }, // prettier-ignore
      null,
    );
    b.get(h).places.push(spell(s, Math.round(day)));
    for (const p of l) into(p, h, Math.round(day));
    homes.push({ h, s, l });
    return h;
  };
  // Every second or third house with a grown pair of hands is in the village.
  couples.forEach((o, i) => open([o.he, o.she, ...o.kids], i % 5 === 1 || i % 5 === 3 ? V : T, o.day));
  for (const p of loose) {
    const near = homes.find(o => o.l.some(q => b.get(q).father === b.get(p).father && b.get(q).mother === b.get(p).mother)); // prettier-ignore
    if (near && (age(p) < 24 || homes.length > 13)) {
      near.l.push(p);
      into(p, near.h, Math.round(b.get(near.h).since));
    } else
      open([p], homes.filter(o => o.s === V).length < 4 ? V : T, Math.min(-YEAR, b.get(p).born + 20 * YEAR));
  }
  for (const p of b.w.people) {
    if (p.dead !== null || p.homes.length) continue;
    const kids = b.w.people.filter(q => (q.father === p.id || q.mother === p.id) && q.homes.length),
      home = kids.length && homes.find(o => o.h === kids[0].homes[0].who);
    if (!home) return null;
    home.l.push(p.id);
    into(p.id, home.h, Math.round(Math.max(b.get(home.h).since, -span(2, 9) * YEAR)));
  }
  // ---- is it what two such places need?
  const of = s => homes.filter(o => o.s === s),
    count = s => of(s).reduce((a, o) => a + o.l.length, 0),
    able = o => o.l.filter(p => age(p) >= 20 && age(p) < 60);
  if (count(T) < 24 || count(T) > 34 || count(V) < 13 || count(V) > 22) return null;
  if (of(T).length < 7 || of(T).length > PLOTS || of(V).length < 3 || of(V).length > 6) return null;
  if (homes.some(o => !able(o).length)) return null;

  // ---- what they live by, and who holds the town
  const eldest = o => Math.max(...o.l.filter(p => age(p) < 66).map(age)),
    lead = of(T).sort((x, y) => eldest(y) - eldest(x))[0],
    leader = lead.l.filter(p => age(p) < 66).sort((x, y) => age(y) - age(x))[0],
    rest = of(T).filter(o => o !== lead).sort((x, y) => able(y).length - able(x).length || x.h.slice(1) - y.h.slice(1)); // prettier-ignore
  if (able(rest[0]).length < 2) return null;
  b.get(lead.h).trade = 'merchant';
  b.get(lead.h).more.wealth += 40;
  // The two with the most hands are left to bake, and need no other trade than one that can wait.
  [...rest.slice(2), ...rest.slice(0, 2)].forEach((o, i) => (b.get(o.h).trade = TRADES[i] ?? 'weaver'));
  b.get(rest[0].h).trade = b.get(rest[1].h).trade = 'weaver';
  for (const o of of(V)) b.get(o.h).trade = 'farmer';
  const since = Math.round(Math.max(-9 * YEAR, b.get(leader).born + 30 * YEAR)),
    seat = b.add('posts', { what: 'leader', of: T, since: -60 * YEAR }),
    old = b.add('posts', { what: 'leader', of: V, since: -60 * YEAR }),
    first = of(V).flatMap(o => o.l).filter(p => age(p) < 66).sort((x, y) => age(y) - age(x))[0]; // prettier-ignore
  seat.held.push(spell(leader, since));
  old.held.push(spell(first, Math.round(Math.max(-6 * YEAR, b.get(first).born + 28 * YEAR))));
  return {
    world: b.w,
    at: {
      town: T,
      village: V,
      far: Math.round(Math.hypot(town.at[0] - village.at[0], town.at[1] - village.at[1])),
      homes: of(V).map(o => o.h),
      street: of(T).map(o => o.h),
      mill: null,
      seat: seat.id,
    },
  };
}
