// Where the dead go, and whose the church is (graves.js): everybody is buried once, among their own, and a church lives by those who come.
import '../../hinterland/tests/hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../record/form.js';
import { YEAR } from '../days.js';
import { live } from '../tools/faiths.mjs';

const seen = new Map(), // what was going on in the yards, day by day
  watch = l => L => {
    for (const place in L.graves.s.yards) l.push({ place, day: L.b.day, ...structuredClone(L.graves.s.yards[place].today) }); // prettier-ignore
  },
  MANY = Array.from({ length: 6 }, (_, i) => {
    const l = [],
      L = live(i + 1, 6, true, watch(l));
    seen.set(L, l);
    return L;
  }),
  yards = L => Object.entries(L.graves.s.yards);

test('whoever dies is buried once, in a plot of their own, where somebody misses them', () => {
  for (const L of MANY) {
    const all = yards(L).flatMap(([, y]) => y.graves.filter(g => g.p).map(g => g.p));
    assert.equal(new Set(all).size, all.length);
    for (const p of L.b.w.people) if (p.dead !== null) assert.ok(all.includes(p.id), p.name);
    for (const p of all) assert.ok(!L.b.is(p));
    for (const [place, y] of yards(L)) {
      assert.equal(new Set(y.graves.map(g => g.n)).size, y.graves.length);
      for (const g of y.graves) for (const q of g.near) if (g.day > 0 && g.day === L.b.day) assert.equal(L.b.place(q), place); // prettier-ignore
    }
  }
});

test('a stone is paid for, and the record still holds together', () => {
  for (const L of MANY) {
    assert.equal(L.coin(), L.rest.coin);
    assert.deepEqual(check(L.b.w), []);
  }
});

test('those who come to a grave are alive, of that place, and miss who lies there; most of them soon after', () => {
  let early = 0,
    late = 0;
  for (const L of MANY)
    for (const { place, day, visits } of seen.get(L)) {
      assert.equal(new Set(visits.map(v => v.q)).size, visits.length); // nobody is at two graves at once
      for (const { q, n } of visits) {
        const g = L.graves.yard(place).graves.find(x => x.n === n);
        assert.ok(g.near.includes(q));
        assert.ok(L.b.get(q).dead === null || L.b.get(q).dead >= day);
        if (g.day > 0) day - g.day < 24 ? early++ : late++;
      }
    }
  assert.ok(early > late * 0.3, `${early} soon, ${late} later`);
});

test('a church is as full as what it is for has people, and is not the same in every world', () => {
  const signs = new Set();
  for (const L of MANY) {
    const { church } = L.graves.yard(L.at.town),
      x = L.graves.of(L.at.town);
    signs.add(church.sign);
    // whoever began an old one is dead, unless others have taken it over since
    assert.ok(!L.b.is(church.by) || church.day > 0 || L.b.get(church.why).kind === 'tookover');
    if (x) assert.deepEqual(x.shrine, { place: L.at.town, at: L.graves.yard(L.at.town).at });
    for (const { place, service } of seen.get(L)) for (const p of service?.who ?? []) assert.ok(L.graves.yard(place).church, p); // prettier-ignore
  }
  assert.ok(signs.size >= 3, [...signs].join());
});

test('nobody comes any more, and it falls into disrepair; then others take it over', () => {
  const L = live(2, 1),
    { faith, graves } = L,
    town = L.at.town,
    { church } = graves.yard(town),
    old = graves.of(town);
  for (const p in old.minds) delete old.minds[p];
  for (let i = 0; i < 5 * YEAR && !church.empty; i++) {
    L.step();
    for (const p in old.minds) delete old.minds[p];
  }
  assert.ok(church.empty);
  assert.ok(L.b.w.events.some(e => e.kind === 'fellempty'));
  for (const y of faith.beliefs) y.minds = {}; // nobody else is about who would take it
  const by = L.grown().filter(p => L.b.place(p) === town),
    x = faith.keeps({ by: by[0], place: town, day: L.b.day, rite: { ...old.rite, to: 'lake', where: 'shore' }, minds: Object.fromEntries(by.map(p => [p, 0.8])) }); // prettier-ignore
  for (let i = 0; i < 9; i++) L.step();
  assert.equal(graves.yard(town).church.belief, x.id);
  assert.equal(graves.yard(town).church.sign, 'lake');
});

test('it goes on the same after it was put away', async () => {
  const { Book } = await import('../../record/book.js'),
    { Lives } = await import('../days.js'),
    a = live(4, 1),
    b = new Lives(new Book(structuredClone(a.b.w)));
  for (let i = 0; i < 60; i++) for (const L of [a, b]) L.step();
  assert.deepEqual(b.b.w, a.b.w);
});
