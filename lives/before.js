// What the generator does not know about the sixty: tempers, whom they like, what they own, who owes whom, and what they remember.
// Laid over what it does know, which is never changed: every birth, death, wedding and move stays as it was. Whatever is told here as past is an
// ordinary event on its own day, and only between people who were alive and in the same place then.
import { now } from '../record/form.js';
import { trait } from '../history/sums.js';

const YEAR = 96;
const TEMPER = ['bold', 'kind', 'greedy', 'dutiful', 'open']; // open: how readily they talk
const cap = (v, a, b) => Math.min(b, Math.max(a, v));

export function before(L) {
  const { b, kin } = L,
    { w } = b,
    { town, village, homes, street, mill } = L.at,
    c = () => b.chance('past'),
    pick = l => l[Math.floor(c() * l.length)],
    all = [...homes, ...street].flatMap(h => b.members(h)),
    grown = all.filter(p => L.age(p) >= 16),
    age = (p, day) => (day - b.get(p).born) / YEAR,
    // Was somebody here, in this village or this town, on that day?
    was = (p, day, s) => {
      const h = b.get(p).homes.find(x => x.from <= day && (x.until === null || x.until > day))?.who;
      return (
        !!h && b.get(h).places.some(x => x.who === s && x.from <= day && (x.until === null || x.until > day))
      );
    },
    owe = (kind, by, to, what, n, day, why) => {
      const d = b.add('debts', { kind, what, n, paid: 0, day, why });
      for (const [k, who] of [['owes', by], ['owed', to]]) d[k].push({ who, from: day, until: null, how: null, why, end: null }); // prettier-ignore
      return d;
    },
    knew = (p, e, more = {}) =>
      b.knows(p, e) ?? b.add('knows', { who: p, of: e, day: b.get(e).day, how: 'saw', sure: 1, ...more });

  for (const p of all) {
    const r = b.get(p);
    for (const t of TEMPER)
      r.temper[t] = Math.round(cap(trait(+p.slice(1), t) * 0.9 + 0.05, 0, 1) * 100) / 100;
  }

  // ---- goods. The harvest is on day 0, so barns are nearly empty and purses are what the years made of them.
  for (const s of [town, village]) {
    const h = b.get(s).holds;
    for (const k of ['grain', 'meat']) if (h[k]) h[k] = Math.round(h[k] * YEAR); // the generator counts in what one person eats in a year
  }
  // It also counts parts of a coin; here every coin is whole, so that it can be added up.
  for (const { holds } of w.places)
    if (holds.coin !== undefined && !(holds.coin = Math.round(holds.coin))) delete holds.coin;
  b.get(town).holds.coin = 6000;
  for (const h of [...homes, ...street])
    b.get(h).holds.coin = Math.round(12 + b.members(h).length * 5 + Math.min(320, b.get(h).more.wealth * 5));

  // ---- houses. Whoever has done well owns theirs, and some of the neighbours' as well.
  for (const [s, list] of [
    [village, homes],
    [town, street],
  ]) {
    // prettier-ignore
    const rich = [...list].sort((x, y) => b.get(y).more.wealth - b.get(x).more.wealth || +x.slice(1) - +y.slice(1));
    for (const h of list) {
      const poor = b.get(h).more.wealth < 1.5 && h !== rich[0],
        owner = poor ? (c() < 0.5 ? rich[0] : s) : h,
        since = b.get(h).places.at(-1).from,
        t = b.add('things', { kind: 'house', place: s, built: since }),
        spell = who => ({ who, from: since, until: null, how: null, why: null, end: null });
      t.own.push(spell(owner === rich[0] && b.get(owner).since > since ? s : owner));
      t.live.push(spell(h));
    }
  }

  // ---- the street bakes, and the gate has its people
  const able = h => b.members(h).filter(p => L.age(p) >= 18 && L.age(p) < 62),
    settled = h => cap(b.get(h).places.at(-1).from + 2 * YEAR, -30 * YEAR, -YEAR),
    leader = now(b.get(L.at.seat).held),
    busy = new Set([L.home(leader), L.home(L.miller())]),
    free = street
      .filter(h => !busy.has(h) && able(h).length && b.get(h).trade !== 'guard')
      .sort((x, y) => able(y).length - able(x).length || +x.slice(1) - +y.slice(1)),
    bakers = free.slice(0, 2);
  for (const h of bakers) {
    const day = settled(h),
      head = L.head(h),
      e = b.tell('trade', {
        by: age(head, day) >= 15 ? head : null,
        who: [h],
        place: town,
        what: 'baker',
        day,
        w: 1,
      }),
      t = b.add('things', { kind: 'bakery', place: town, built: day, by: h, why: e });
    for (const k of ['own', 'work'])
      t[k].push({ who: h, from: day, until: null, how: null, why: e, end: null });
    b.get(h).holds.flour = 40;
  }
  L.rest.bakers = bakers;
  // The leader gives the posts, and gives them to those they are fond of as well as to those who are fit for it.
  const post = (what, n) => {
    const took = new Set(w.posts.flatMap(o => now(o.held) ?? [])),
      since = w.posts.find(o => o.id === L.at.seat).held.at(-1).from,
      from = grown.filter(
        p =>
          street.includes(L.home(p)) &&
          L.age(p) >= 20 &&
          L.age(p) < 60 &&
          !took.has(p) &&
          !bakers.some(h => L.head(h) === p) &&
          L.miller() !== p,
      ),
      fit = p =>
        (b.get(L.home(p)).trade === 'guard' ? 1.2 : 0) +
        b.get(p).temper.bold * 0.5 +
        b.get(p).temper.dutiful * (0.15 + 0.35 * b.get(leader).temper.dutiful) +
        (kin.of(leader, p)?.near ?? 0);
    for (const p of from.sort((x, y) => fit(y) - fit(x) || +x.slice(1) - +y.slice(1)).slice(0, n)) {
      const day = Math.min(
          -8,
          Math.max(since, b.get(p).homes.at(-1).from, b.get(p).born + 20 * YEAR, -8 * YEAR) +
            Math.floor(c() * 40),
        ),
        o = b.add('posts', { what, of: town, since: day }),
        e = b.tell('appointed', { by: leader, to: p, place: town, what: o.id, day, w: 2 });
      o.held.push({ who: p, from: day, until: null, how: null, why: e, end: null });
      for (const q of grown.filter(q => street.includes(L.home(q))))
        knew(q, e, {
          how: q === p || q === leader ? 'saw' : 'told',
          from: q === p || q === leader ? null : p,
        });
    }
  };
  post('captain of the gate', 1);
  post('guard of the gate', 2);

  // ---- whom they know. Neighbours, and those they grew up with; not everybody.
  for (const p of grown)
    for (const q of grown) {
      if (p === q) continue;
      const same = b.place(p) === b.place(q),
        young =
          Math.abs(L.age(p) - L.age(q)) < 7 &&
          b
            .get(p)
            .homes.some(x => b.get(q).homes.some(y => now(b.get(x.who).places) === now(b.get(y.who).places)));
      if (!kin.of(p, q) && c() > (same ? 0.75 : 0.2)) continue;
      L.shift(
        p,
        q,
        (c() - 0.42) * 0.7 + (young ? 0.12 : 0) + (b.get(p).temper.kind - 0.5) * 0.2,
        null,
        (c() - 0.5) * 0.3,
      );
    }

  // ---- what is still between them. Real deaths of the last ten years are where most of it begins.
  const deaths = w.people.filter(x => x.dead !== null && x.dead > -10 * YEAR);
  for (const x of deaths) {
    const h = x.homes.at(-1)?.who;
    if (!h || !L.rest.homes.includes(h) || !b.members(h).length) continue;
    const head = L.head(h),
      s = b.place(h),
      day = x.dead + 4 + Math.floor(c() * 30);
    if (day >= -8 || age(head, day) < 14 || !was(head, day, s)) continue;
    const near = grown
      .filter(q => L.home(q) !== h && b.place(q) === s && was(q, day, s) && age(q, day) >= 16)
      .sort((y, z) => L.feel(z, head) - L.feel(y, head) || +y.slice(1) - +z.slice(1))[0];
    if (!near) continue;
    const kind = c() < 0.6,
      e = b.tell(kind ? 'helped' : 'refused', {
        by: near,
        to: head,
        what: 'grain',
        n: 12,
        place: s,
        day,
        w: 2,
        more: { after: x.id },
      });
    for (const q of [near, head]) knew(q, e);
    L.shift(head, near, kind ? 0.3 : -0.35, e, kind ? 0.2 : -0.1);
    if (kind && day > -4 * YEAR && !kin.of(head, near)) owe('favour', head, near, null, 1, day, e);
  }
  // Loans, words, and good turns of the last three years.
  for (let i = 0; i < Math.round(grown.length / 3); i++) {
    const p = pick(grown),
      q = pick(grown),
      day = -8 - Math.floor(c() * 3 * YEAR),
      s = b.place(p);
    if (
      L.home(p) === L.home(q) ||
      !was(p, day, s) ||
      (!was(q, day, s) && !was(q, day, b.place(q))) ||
      age(p, day) < 16 ||
      age(q, day) < 16
    )
      continue;
    const f = L.feel(q, p),
      n = 5 * (1 + Math.floor(c() * 5));
    if (f > 0.15) {
      const e = b.tell('lent', { by: q, to: p, what: 'coin', n, place: s, day, w: 1 });
      for (const x of [p, q]) knew(x, e);
      if (c() < 0.6) owe('money', L.home(p), L.home(q), 'coin', n, day, e);
      else L.shift(q, p, 0.1, e, 0.1);
    } else if (f < -0.1) {
      const what = pick([
          'a debt',
          'a boundary',
          'a wedding',
          'something said at a burial',
          'a spoilt field',
          'an old promise',
        ]),
        e = b.tell('quarrel', { by: p, to: q, place: s, day, w: 2, more: { over: what } });
      for (const x of [p, q]) knew(x, e);
      for (const x of grown)
        if (b.place(x) === s && c() < 0.4) knew(x, e, { how: 'told', from: c() < 0.5 ? p : q, sure: 0.7 });
      L.shift(p, q, -0.3, e, -0.1);
      L.shift(q, p, -0.3, e, -0.1);
    }
  }
}
