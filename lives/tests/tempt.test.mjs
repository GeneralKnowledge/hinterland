// Temptation (tempt.js): a theft has a reason, stays an exception, costs whoever is found out, and makes or loses nothing.
import '../../hinterland/tests/hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../record/form.js';
import { Book } from '../../record/book.js';
import { Lives, YEAR } from '../days.js';
const { found } = await import('hinterland/js/village/found.js');

const live = (seed, days, tempt = true) => {
  const o = found({ seed, town: { name: 'Town', at: [0, 0] }, village: { name: 'Village', at: [900, 0] } }),
    L = new Lives(new Book(o.world), { ...o.at, sway: true });
  if (tempt) L.tempt.begin();
  if (seed % 2) L.animals.begin();
  for (let i = 0; i < days; i++) L.step();
  return L;
};
const Y = 4,
  MANY = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => live(seed, Y * YEAR)),
  events = (L, kind) => L.b.w.events.filter(e => e.kind === kind && e.day > 0),
  adds = L => {
    const s = L.rest.sums;
    assert.equal(L.coin(), L.rest.coin);
    assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
    assert.deepEqual(check(L.b.w), []);
  };

test('nothing is made or lost by it', () => MANY.forEach(adds));

test('thefts stay exceptions, and those who take food are mostly those who lack it', () => {
  const all = MANY.map(L => events(L, 'theft'));
  assert.ok(all.filter(l => l.length).length >= 7);
  for (const l of all) assert.ok(l.length <= 6 * Y, `${l.length} in ${Y} years`);
  const food = all.flat().filter(e => e.more?.unwatched);
  assert.ok(food.filter(e => e.more.because.need > 0.3).length > food.length / 2);
});

test('a lost key mostly comes back, but not always', () => {
  const back = MANY.flatMap(L => events(L, 'foundkey')).length,
    kept = MANY.flatMap(L => events(L, 'keptkey')).length;
  assert.ok(back > kept && kept > 0, `${back} back, ${kept} kept`);
  for (const L of MANY) for (const e of events(L, 'theft').filter(x => x.more?.key)) assert.equal(L.b.get(e.why[0]).kind, 'keptkey'); // prettier-ignore
});

test('whoever is known for it is thought less of', () => {
  const L = live(3, 1),
    h = L.rest.homes.find(x => L.has(x, 'coin') > 40 && L.b.place(x) === L.at.town),
    p = L.grown().find(q => L.home(q) !== h && L.b.place(q) === L.at.town),
    owner = L.head(h),
    before = L.feel(owner, p),
    e = L.takes(p, h, { what: 'coin', n: 20, clue: true });
  assert.equal(L.b.get(e).n, 20);
  assert.ok(L.feel(owner, p) < before - 0.15);
  adds(L);
});

test('the traveller may do both, and is remembered for it', () => {
  const L = live(5, 1),
    h = L.rest.homes.find(x => L.has(x, 'coin') > 40),
    owner = L.head(h);
  L.takes(L.you, h, { what: 'coin', n: 15 });
  L.hear(owner, L.b.w.events.findLast(e => e.kind === 'theft').id, { sure: 1 });
  assert.ok(L.feel(owner, L.you) < -0.2);
  const k = {
    id: 99,
    of: h,
    day: L.b.day,
    why: L.b.tell('lostkey', { by: owner, to: h }),
    by: L.you,
    from: null,
  };
  L.rest.tempt.keys.push(k);
  L.tempt.returns(k, L.you);
  assert.ok(!L.tempt.keys.includes(k));
  for (let i = 0; i < 100; i++) L.step();
  // The stranger may be brought before the leader like anybody, and owes the fine: they have no household it could be taken from.
  for (const e of events(L, 'punished').filter(e => e.to === L.you))
    assert.ok(L.b.w.debts.some(d => d.why === e.id && d.n === e.n));
  adds(L);
});

test('no theft is hidden from everybody: something lies there, and mostly somebody could tell', () => {
  let n = 0,
    known = 0;
  for (const L of MANY)
    for (const e of events(L, 'theft').filter(x => x.day < L.b.day - 10 && x.day > L.b.day - YEAR)) {
      assert.ok(e.more.trace);
      n++;
      known += L.people().some(
        q => q !== e.by && L.b.knows(q, e.id) && L.believed(L.b.knows(q, e.id)).by === e.by,
      );
    }
  assert.ok(known > n * 0.7, `${known} of ${n}`);
});

test('the same person takes more easily when hungry, and less when somebody would see it', () => {
  const L = live(4, 1),
    h = L.rest.homes.find(x => L.b.members(x).length > 3),
    p = L.grown().find(q => L.home(q) !== h && !L.job(q)),
    own = L.home(p),
    was = L.tempt.need(p),
    risk = L.tempt.risk(p, h);
  L.rest.hungry[own] = 4;
  assert.ok(L.tempt.need(p) > was);
  L.b.get(h).holds.dog = 0;
  const quiet = L.tempt.risk(p, h);
  L.b.get(h).holds.dog = 1;
  assert.ok(L.tempt.risk(p, h) > quiet && risk > 0);
});

test('without it, no key is lost', () => assert.ok(!events(live(2, YEAR, false), 'lostkey').length));
