// What wealth brings (sway.js): it follows from debts and feelings, it changes who leads, and nothing is made out of nothing by it.
import '../../hinterland/tests/hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, now } from '../../record/form.js';
import { Book } from '../../record/book.js';
import { Lives, YEAR } from '../days.js';
const { found } = await import('hinterland/js/village/found.js');

const live = (seed, days, sway = true, cows = false) => {
  const o = found({ seed, town: { name: 'Town', at: [0, 0] }, village: { name: 'Village', at: [900, 0] } }),
    L = new Lives(new Book(o.world), { ...o.at, sway });
  if (cows) L.animals.begin();
  for (let i = 0; i < days; i++) L.step();
  return L;
};
const MANY = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14].map(seed => live(seed, 6 * YEAR, true, seed % 2 === 0));
const events = (L, kind) => L.b.w.events.filter(e => e.kind === kind && e.day > 0);

test('coin, food and the record still add up', () => {
  for (const L of MANY) {
    const s = L.rest.sums;
    assert.equal(L.coin(), L.rest.coin);
    assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
    assert.deepEqual(check(L.b.w), []);
  }
});

test('a rich house lends to those who are short, and is owed', () => {
  for (const L of MANY) {
    const l = events(L, 'lent').filter(e => e.more?.offered);
    for (const e of l) assert.ok(e.more.back >= e.n && e.by !== e.to);
  }
  assert.ok(MANY.filter(L => events(L, 'lent').some(e => e.more?.offered)).length >= 9);
});

test('somebody asks for the leader’s place in many villages, not all the time, and neither always wins nor never', () => {
  const all = MANY.map(L => events(L, 'stood'));
  assert.ok(all.filter(l => l.length).length >= 5); // measured: 21 of 28 villages within six years, but only 6 of the first 12
  for (const l of all) assert.ok(l.length <= 2 * 6);
  const won = all.flat().filter(e => e.more.won).length,
    n = all.flat().length;
  assert.ok(won > n * 0.2 && won < n * 0.8, `${won} of ${n}`);
  for (const e of all.flat()) assert.equal(e.more.won, e.n * 2 > e.more.of);
  for (const L of MANY) for (const o of L.posts().filter(x => x.what === 'leader')) assert.ok(o.held.filter(x => x.until === null).length <= 1); // prettier-ignore
});

test('whoever owes somebody rather speaks for them', () => {
  const L = live(3, 1),
    [p, old] = [L.people().find(q => L.head(L.home(q)) === q && L.b.place(q) === L.at.town && !L.job(q)), now(L.b.get(L.at.seat).held)]; // prettier-ignore
  const h = L.home(p),
    others = L.sway.houses(L.at.town).filter(x => x !== h && x !== L.home(old));
  assert.ok(L.sway.behind(h).length < others.length);
  for (const x of others) L.b.owe(x, h, 'coin', 40, { kind: 'money' });
  assert.equal(L.sway.behind(h).length, others.length);
  L.b.get(L.at.seat).held.at(-1).from -= YEAR;
  assert.ok(L.sway.stand(p), 'they dare');
  assert.equal(now(L.b.get(L.at.seat).held), p);
  assert.ok(L.feel(old, p) < L.feel(p, old), 'the one who lost the place takes it worse');
});

test('cows are lent, and fetched back from whoever did not speak for their owner', () => {
  const cows = MANY.filter(L => L.animals.on);
  for (const L of cows) assert.ok(events(L, 'lentcow').length, 'somebody lent a cow');
  assert.ok(cows.some(L => events(L, 'tookcow').length));
  for (const L of cows)
    for (const h of L.rest.homes.filter(x => L.b.is(x) && L.b.members(x).length))
      for (const t of L.herd(h).kept) {
        const o = now(t.own);
        if (o !== h && o[0] === 'h') assert.ok(L.sway.needs(h, o) >= 0.5);
      }
});

test('without it, nothing of this happens', () => {
  const L = live(3, 3 * YEAR, false);
  assert.ok(!events(L, 'stood').length && !events(L, 'envies').length && !L.rest.power);
});
