// Do the sixty live by the rules: nothing out of nothing, nobody knows what they could not, and the same luck gives the same life?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, now } from '../../record/form.js';
import { difference, restore, pack, unpack } from '../../record/keep.js';
import { Book } from '../../record/book.js';
import { grow } from '../grow.js';
import { Lives, YEAR } from '../days.js';

const grown = seed => grow(seed).world;
const WORLDS = [1, 5].map(grown),
  copy = o => structuredClone(o),
  live = (w, days, luck = 0) => {
    const L = new Lives(new Book(copy(w)));
    L.rest.luck = luck;
    for (let i = 0; i < days; i++) L.step();
    return L;
  };
// How often each kind of thing has happened since the beginning.
const tally = L => {
  const n = {};
  for (const e of L.b.w.events) if (e.day > 0) n[e.kind] = (n[e.kind] ?? 0) + 1;
  return n;
};

test('about sixty people of a village and a street, some of them related, three generations', () => {
  for (const w of WORLDS) {
    const L = live(w, 0),
      l = L.people();
    assert.ok(l.length >= 50 && l.length <= 62, String(l.length));
    const here = L.at.homes.flatMap(h => L.b.members(h)),
      there = L.at.street.flatMap(h => L.b.members(h));
    assert.ok(here.some(p => there.some(q => L.kin.of(p, q))));
    assert.ok(l.some(p => l.some(q => /grand/.test(L.kin.of(p, q)?.word))));
    assert.equal(L.holder('guard of the gate').length, 2);
  }
});

test('what the generator knew stays as it was', () => {
  for (const w of WORLDS) {
    const L = live(w, 0),
      now_ = L.b.w;
    // Of whoever still has a name; the others are counted, and none of them is lost.
    assert.equal(L.b.people(), w.people.filter(p => p.dead === null).length);
    for (const p of L.people()) {
      const was = w.people.find(x => x.id === p);
      for (const k of ['name', 'born', 'dead', 'father', 'mother', 'homes', 'wed'])
        assert.deepEqual(L.b.get(p)[k], was[k]);
    }
    const old = new Map(w.events.map(e => [e.id, e]));
    for (const e of now_.events) if (old.has(e.id)) assert.deepEqual(e, old.get(e.id));
  }
});

test('two years: food, coin and people add up every day, and the record stays whole', () => {
  for (const w of WORLDS) {
    const L = live(w, 0),
      { b } = L;
    const n = b.people();
    let named = 0;
    for (let i = 1; i <= 2 * YEAR; i++) {
      const from = b.w.events.length;
      L.step();
      const s = L.rest.sums,
        did = b.w.events.slice(from),
        of = k => did.filter(e => e.kind === k).length;
      assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten, `food on day ${i}`);
      assert.equal(L.coin(), L.rest.coin, `coin on day ${i}`);
      // Those who are only counted are born and die without an event of their own.
      const { born, died } = L.land.s.lives;
      assert.equal(b.people(), n + (named += of('born') - of('died')) + born - died, `people on day ${i}`);
      for (const [k, g] of Object.entries(L.land.s.goods)) assert.equal(L.land.all(k), g.begun + g.made - g.used, `${k} on day ${i}`); // prettier-ignore
      if (i % 12 === 0) assert.deepEqual(check(b.w), [], `day ${i}`);
    }
  }
});

test('whoever knows of something saw it, did it, worked it out, or was told by somebody who knew before', () => {
  const { b } = live(WORLDS[0], 60);
  for (const k of b.w.knows) {
    if (k.how !== 'told' || !k.from) continue;
    const theirs = b.knows(k.from, k.of);
    assert.ok(theirs, `${k.id} from ${k.from}`);
  }
  assert.ok(
    b.w.knows.some(k => k.sure < 0.6 && k.how === 'told'),
    'and it gets less sure on the way',
  );
});

// Where two worlds first differ, or null. Worlds with a whole land in them are too large for assert to show side by side.
function apart(a, b, at = 'world') {
  if (Object.is(a, b)) return null;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return `${at}: ${a} and ${b}`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = apart(a[k], b[k], `${at}.${k}`);
    if (d) return d;
  }
  return null;
}

test('the same luck gives the same life, also when it was put away in between', async () => {
  const [w] = WORLDS,
    a = live(w, 60, 3).b.w;
  assert.equal(apart(live(w, 60, 3).b.w, a), null);
  const half = live(w, 25, 3).b.w,
    again = new Lives(new Book(await unpack(await pack(half))));
  for (let i = 0; i < 35; i++) again.step();
  assert.equal(apart(again.b.w, JSON.parse(JSON.stringify(a))), null);
  // as a game that keeps only what is different from its world
  const game = JSON.parse(JSON.stringify(difference(w, half)));
  assert.equal(apart(restore(w, game), JSON.parse(JSON.stringify(half))), null);
});

test('other luck gives other lives, and what happens does not all come to the same', () => {
  const l = [0, 1, 2, 3, 4, 5].map(luck => live(WORLDS[0], YEAR, luck));
  assert.ok(new Set(l.map(L => JSON.stringify(tally(L)))).size === l.length);
  const bent = l.filter(L =>
    ['waived', 'squeezed', 'spared', 'slighted', 'lookedaway'].some(k => tally(L)[k]),
  ).length;
  assert.ok(bent >= 3, `a post was bent in ${bent} of 6`);
  for (const L of l) {
    const n = L.b.w.events.filter(e => e.kind === 'quarrel' && e.day > L.b.day - 8).length;
    assert.ok(n * 2 < L.people().length / 5, `${n} quarrels in the last week`);
  }
});

test('consequences: somebody dismissed is out of their post, the post is given again, and it is not forgotten', () => {
  let seen = 0;
  for (let luck = 0; luck < 5; luck++) {
    const L = live(WORLDS[0], YEAR, luck),
      { b } = L;
    for (const e of b.w.events.filter(x => x.kind === 'dismissed')) {
      seen++;
      const post = b.get(e.what),
        spell = post.held.find(x => x.end === e.id);
      assert.equal(spell.who, e.to);
      assert.ok(b.get(e.why[0]).kind === 'punished');
      if (b.day - e.day > 12) assert.ok(post.held.length > 1 || !L.rest.asks[post.id]?.length);
    }
  }
  assert.ok(seen > 0);
});

test('a stranger gives, and it is counted', () => {
  const L = live(WORLDS[1], 10),
    p = L.people()[0];
  L.give(p, 'coin', 20);
  L.give(p, 'bread', 6);
  L.step();
  const s = L.rest.sums;
  assert.equal(L.coin(), L.rest.coin);
  assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
});

test('leaders die, posts empty, orphans are taken in, and life goes on', () => {
  const L = live(WORLDS[0], 5),
    { b } = L;
  for (let i = 0; i < 25; i++) {
    const l = L.people().filter(p => L.age(p) > 16),
      judge = L.judge();
    L.die(judge && i % 5 === 0 ? judge : l[(i * 7) % l.length], 'illness', []);
    for (let k = 0; k < 8; k++) L.step();
    assert.deepEqual(check(b.w), [], `after ${i + 1} deaths`);
    assert.equal(L.coin(), L.rest.coin);
  }
  for (const p of L.people()) assert.ok(b.is(p));
  assert.ok(now(b.get(L.at.seat).held) || L.grown().filter(p => b.place(p) === L.at.town).length === 0);
});
