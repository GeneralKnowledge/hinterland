// The four days a year that everybody keeps (feasts.js): one day for all, got ready for, able to go wrong, and nothing made or lost by it.
import '../../hinterland/tests/hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../record/form.js';
import { CUSTOMS } from '../feasts.js';
import { live } from '../tools/faiths.mjs';

const MANY = Array.from({ length: 8 }, (_, i) => live(i + 1, 4)),
  events = (L, kind) => L.b.w.events.filter(e => e.kind === kind && e.day > 0),
  adds = L => {
    const s = L.rest.sums;
    assert.equal(L.coin(), L.rest.coin);
    assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
    assert.deepEqual(check(L.b.w), []);
  };

test('everybody keeps the same four days a year', () => {
  for (const L of MANY) {
    const l = events(L, 'feast');
    assert.equal(new Set(l.map(e => e.day % 96)).size, 4);
    // of more than a year ago the small ones may have been let go of (days.js, #letgo)
    const late = l.filter(e => L.b.day - e.day <= 96);
    assert.ok(late.length);
    for (const e of late) assert.equal(l.filter(x => x.day === e.day).length, 2, 'both places');
    adds(L);
  }
});

test('some are good and some are not, and one can tell why', () => {
  const l = MANY.flatMap(L => events(L, 'feast')),
    how = k => l.filter(e => e.what === k).length;
  assert.ok(how('good') > l.length / 8 && how('good') < 0.75 * l.length, `${how('good')} of ${l.length}`);
  assert.ok(how('poor') > 0, 'none ever goes wrong');
  const table = k => l.filter(e => e.what === k).reduce((a, e) => a + e.more.because.table, 0) / how(k);
  assert.ok(table('good') > table('poor'));
  const [got, not] = ['hunted', 'emptyhanded'].map(k => MANY.flatMap(L => events(L, k)).length);
  assert.ok(got > 5 && not > 5, `${got} hunts, ${not} for nothing`);
  assert.ok(
    MANY.some(L => events(L, 'quarrel').some(e => e.more?.feast)),
    'nobody ever quarrels at one',
  );
});

test('each place has ways of its own, and they change', () => {
  const ways = MANY.flatMap(L => Object.values(L.rest.feasts.ways)).map(w =>
    w.map(f => f.name + f.does).join(),
  );
  assert.equal(new Set(ways).size, ways.length);
  assert.ok(MANY.some(L => events(L, 'newway').length));
  for (const L of MANY) for (const w of Object.values(L.rest.feasts.ways).flat()) assert.ok(w.does.length && w.does.every(c => CUSTOMS[c])); // prettier-ignore
});

test('it is got ready for in the days before, and whoever goes hungry takes theirs back', () => {
  const L = live(3, 1),
    { feasts: F } = L;
  while (F.next.in !== 1) L.step();
  assert.ok(F.coming(L.at.town).in === 1 && F.today(L.at.town) === null);
  const h = Object.keys(F.s.store)[0],
    n = F.put(h);
  assert.ok(n > 0);
  adds(L);
  for (const k of ['meat', 'cheese', 'bread', 'eggs', 'milk', 'flour', 'grain']) if (L.has(h, k)) L.lose(h, k, L.has(h, k)); // prettier-ignore
  L.step();
  adds(L);
});

test('it is felt for some weeks and then fades', () => {
  const L = live(5, 1),
    { feasts: F } = L,
    { town } = L.at;
  while (!F.today(town) || F.today(town).how === 'fair') L.step();
  const v = F.glad(town);
  assert.ok(Math.sign(v) === (F.today(town).how === 'good' ? 1 : -1));
  for (let i = 0; i < 12; i++) L.step();
  assert.ok(Math.abs(F.glad(town)) < Math.abs(v) && F.glad(town) !== 0);
});

test('the traveller can add to it and sit down once', () => {
  const L = live(6, 1),
    { feasts: F } = L,
    { town } = L.at;
  while (!F.coming(town)?.in) L.step();
  L.you;
  const h = L.home(L.grown().find(p => L.b.place(p) === town && !L.poor.is(p))),
    was = F.put(h);
  F.adds(h, 12);
  assert.equal(F.put(h), was + 12);
  while (!F.today(town)) L.step();
  adds(L);
  assert.ok(F.joins(town) > 3);
  assert.equal(F.joins(town), null);
  assert.equal(F.joins(L.at.village), null, 'one table a day');
});

test('ale is drunk if anybody has brewed, and missed by nobody if not', () => {
  const L = live(7, 1),
    { feasts: F } = L,
    { town } = L.at;
  while (F.next.in !== 1) L.step();
  const h = L.home(L.grown().find(p => L.b.place(p) === town && !L.poor.is(p)));
  L.b.get(h).holds.ale = 30;
  L.step();
  assert.ok(F.today(town).ale > 0);
  assert.ok((L.b.get(h).holds.ale ?? 0) < 30);
});
