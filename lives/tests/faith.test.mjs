// What people come to believe (faith.js): nobody writes it, the sky does not listen, most of it comes to nothing, and no two places have the same.
import '../../hinterland/tests/hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../record/form.js';
import { apart, words, asks } from '../../base/rites.js';
import { Book } from '../../record/book.js';
import { Lives, YEAR } from '../days.js';
import { live } from '../tools/faiths.mjs';

// Worlds 5 to 16: a preacher finds people in about one world of eight, and there has to be one of those among them.
const MANY = Array.from({ length: 12 }, (_, i) => live(i + 5, 6)),
  events = (L, ...kinds) => L.b.w.events.filter(e => kinds.includes(e.kind) && e.day > 0),
  adds = L => {
    const s = L.rest.sums;
    assert.equal(L.coin(), L.rest.coin);
    assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
    assert.deepEqual(check(L.b.w), []);
  };

test('nothing is made or lost by it, and nobody is in two places or in none', () => {
  for (const L of MANY) {
    adds(L);
    for (const p of L.people()) assert.ok(L.b.place(p), p);
    for (const g of L.b.w.groups.filter(x => x.kind === 'following' && x.end === null)) for (const p of L.faith.members(g)) assert.ok(L.b.is(p)); // prettier-ignore
  }
});

test('the sky does not listen: it rains on the same days whatever anybody does', () => {
  const rains = (L, days, meddle) => {
    const l = [];
    for (let i = 0; i < days; i++) {
      L.step();
      l.push(L.rest.faith.sky.rain);
      if (meddle && i % 30 === 0)
        for (const x of L.faith.beliefs) for (const p of L.grown()) x.minds[p] = 0.9;
    }
    return l.join('');
  };
  assert.equal(rains(live(3, 0), 2 * YEAR, true), rains(live(3, 0), 2 * YEAR, false));
});

test('most of what is claimed never finds a following, and some places have none at all', () => {
  const claims = MANY.flatMap(L => events(L, 'claimed')).length,
    groups = MANY.map(L => events(L, 'founded').length),
    all = groups.reduce((a, n) => a + n, 0);
  assert.ok(all > 3 && all < claims / 4, `${all} of ${claims}`);
  assert.ok(Math.max(...groups) <= 6 && groups.some(n => !n), groups.join());
  // and in no place does nearly everybody go to the wood
  for (const L of MANY) {
    const wild = L.grown().filter(p => L.b.get(L.b.place(p)).kind === 'camp').length;
    assert.ok(wild <= 0.35 * L.grown().length, `${wild} of ${L.grown().length}`);
  }
});

test('each following has its own ways and its own name', () => {
  const l = MANY.flatMap(L => L.b.w.groups.filter(g => g.kind === 'following').map(g => ({ g, L, x: L.faith.belief(g.more.belief) }))).filter(o => o.x); // prettier-ignore
  assert.ok(new Set(l.map(o => o.g.name)).size > l.length * 0.7);
  let d = 0,
    n = 0;
  for (const [i, o] of l.entries()) for (const q of l.slice(i + 1)) ((d += apart(o.x.rite, q.x.rite)), n++);
  assert.ok(d / n > 0.6, `${d / n}`);
  for (const { x } of l) assert.ok(!/undefined|null/.test(words(x.rite, 'Aldith') + asks(x.rite).join()));
});

test('everything somebody believes goes back to something that happened', () => {
  for (const L of MANY)
    for (const x of L.faith.beliefs) {
      const sign = L.b.get(x.why);
      assert.ok(sign && sign.day <= x.day);
      for (const p in x.minds) assert.ok(x.minds[p] > 0 && x.minds[p] <= 1);
    }
});

test('whoever is not believed in one place may be right in another', () => {
  const stayed = MANY.flatMap(L => events(L, 'stayed').map(e => ({ L, e })));
  assert.ok(stayed.length, 'nobody ever found people');
  for (const { e } of stayed) assert.ok(e.n >= 3);
  assert.ok(
    MANY.reduce((a, L) => a + events(L, 'movedon').length, 0) > 2 * stayed.length,
    'most of them go on',
  );
  // One village in eight sees it within eight years: these are looked through until one has.
  const after = L => events(L, 'stayed').some(e => events(L, 'movedon').some(o => o.by === e.by && o.day < e.day)); // prettier-ignore
  assert.ok(MANY.some(after) || [10, 17, 20, 23, 31, ...Array(20).keys()].some(s => after(live(s + 40 * (s < 10), 8)))); // prettier-ignore
});

test('nobody who is shunned leaves a husband, a wife or small children for it', () => {
  for (const L of MANY)
    for (const e of events(L, 'withdrew', 'tookroad').filter(o =>
      o.why.some(i => L.b.get(i).kind === 'shunned'),
    )) {
      const r = L.b.get(e.by);
      assert.ok(!r.wed.some(w => w.since <= e.day && (w.until === null || w.until > e.day)), e.id);
      for (const q of L.kin.children(e.by).map(i => L.b.get(i)))
        assert.ok((q.dead !== null && q.dead <= e.day) || e.day - q.born >= 14 * YEAR, e.id);
    }
});

test('it goes on the same after it was put away', () => {
  const a = live(8, 3),
    b = new Lives(new Book(JSON.parse(JSON.stringify(a.b.w))), JSON.parse(JSON.stringify(a.rest)));
  for (let i = 0; i < YEAR; i++) (a.step(), b.step());
  assert.deepEqual(JSON.parse(JSON.stringify(b.b.w)), JSON.parse(JSON.stringify(a.b.w)));
});

test('where it was never begun nobody has any of it', () => {
  const L = live(4, 2, false);
  assert.equal(events(L, 'drought', 'sign', 'claimed', 'founded', 'heardof').length, 0);
  assert.deepEqual(L.faith.rites(), []);
  adds(L);
});
