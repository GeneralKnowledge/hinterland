// Mice and rats, the cats that end them, and whoever begs for an animal (pests.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORDS } from '../words.js';
import { check } from '../../record/form.js';
import { run } from '../tools/afar.mjs';

const KINDS = ['mice', 'rid', 'gotcat', 'tookcat', 'catgone', 'settraps', 'begged', 'letthem', 'saidno', 'broughthome']; // prettier-ignore
// three villages over two years, with all that was told on the day on which it was
const seen = {},
  worlds = [1, 2, 3].map(
    s =>
    run(s, 2, L => {
      const l = L.b.w.events;
      for (let i = l.length; i-- && l[i].day === L.b.day;)
        if (KINDS.includes(l[i].kind)) {
          const e = l[i];
          (seen[e.kind] ??= []).push({ L, e, why: e.why.map(x => L.b.get(x)) });
          assert.ok(!/undefined|null/.test(WORDS[e.kind](e).join('')), e.kind);
        }
    }, { all: true }), // prettier-ignore
  );
const L = worlds[0],
  { b } = L,
  P = L.pests,
  home = (f = () => true) => L.rest.homes.find(h => b.is(h) && b.members(h).length > 1 && L.age(L.head(h)) > 20 && f(h)), // prettier-ignore
  infest = h => {
    while (L.has(h, 'cat')) L.animals.leaves(h, 'cat');
    L.gain(h, 'grain', 300);
    const e = b.tell('mice', { to: h, what: 'mice', place: b.place(h) });
    delete P.r.begs[h];
    return (P.r.at[h] = { kind: 'mice', n: 20, e, eaten: 0 });
  };

test('it all happens by itself, and the books still add up', () => {
  for (const k of ['mice', 'rid', 'begged', 'letthem', 'saidno']) assert.ok(seen[k]?.length, `no ${k}`);
  for (const L of worlds) {
    assert.deepEqual(check(L.b.w), []);
    const { sums } = L.rest;
    assert.ok(Math.abs(L.food() - (sums.begun + sums.grown - sums.eaten + sums.given)) < 1e-6);
  }
  assert.ok(seen.rid.every(({ why }) => why[0].kind === 'mice'));
  // now and then it is the cat of somebody who has moved in
  assert.ok(seen.rid.filter(({ why }) => why[1]).length > seen.rid.length / 2, 'and a cat had come');
});
test('without a cat there are more every day, traps only keep them down, and any cat is the end of them', () => {
  const step = (h, n) => {
    for (let i = 0; i < n && P.r.at[h]; i++) {
      b.on(b.day + 1);
      P.step();
    }
  };
  const decides = P.c;
  P.c = of => (['decides', 'begs', 'cats', 'come'].includes(of) ? 0.999 : 0.5); // nobody does anything about it
  const h = home(),
    o = infest(h),
    had = P.store(h);
  step(h, 10);
  assert.ok(o.n > 25 && P.store(h) < had - 5 && o.eaten === had - P.store(h), `${o.n}, ${o.eaten}`);
  P.traps(h);
  step(h, 60);
  assert.ok(P.r.at[h] && o.n >= 2 && o.n < 5, `${o.n} in spite of the traps`);
  for (const how of ['brought', 'gets']) {
    const o = infest(h),
      you = b.w.people.find(p => b.is(p.id) && L.home(p.id) && L.home(p.id) !== h).id;
    let was = 0;
    if (how === 'brought') {
      // somebody from elsewhere gives them one, as the traveller does (hinterland/js/village/stock.js)
      was = L.feel(L.head(h), you);
      const e = b.tell('gave', { by: you, to: L.head(h), what: 'cat', n: 1, place: b.place(h) });
      L.animals.comes(h, { kind: 'cat' }, 0, e);
    } else P.gets(h);
    step(h, 12);
    assert.ok(!P.r.at[h], `${how}: ${o.n} left`);
    const e = b.w.events.findLast(e => e.kind === 'rid');
    assert.ok(e.to === h && e.why.length === 2);
    if (how === 'brought') assert.ok(L.feel(L.head(h), you) > was, 'and that is remembered');
    step(h, 30);
    assert.ok(!P.r.at[h], 'and they stay away');
  }
  P.c = decides;
});
test('a yes brings the animal, a no is asked again, and whoever is played is waited for', () => {
  const h = home(h => b.members(h).some(p => L.age(p) < 14 && L.age(p) > 4)) ?? home(),
    to = L.head(h),
    p = b.members(h).find(p => p !== to);
  const begs = (what = 'cat') => (P.r.begs[h] = { p, to, what, n: 1, e: b.tell('begged', { by: p, to, what, place: b.place(h) }) }); // prettier-ignore
  infest(h);
  begs();
  P.yes(h);
  assert.ok(L.has(h, 'cat') === 1 && !P.beg(h));
  assert.equal(
    b.get(b.w.events.findLast(e => ['gotcat', 'tookcat'].includes(e.kind)).why[0]).kind,
    'letthem',
  );
  while (L.has(h, 'dog')) L.animals.leaves(h, 'dog');
  begs('dog');
  const all = L.coin();
  P.yes(h);
  assert.equal(L.has(h, 'dog'), 1);
  assert.equal(L.coin(), all, 'the coin for it is not lost');
  L.animals.leaves(h, 'dog');
  const g = begs('dog');
  P.no(h);
  assert.ok(P.beg(h) === g && g.next > b.day);
  // it is somebody's who plays: it is not decided without them, and no answer is a no
  L.rest.you = to;
  g.next = b.day;
  P.step();
  assert.ok(P.beg(h)?.due > b.day && !L.has(h, 'dog'));
  b.on(g.due);
  P.step();
  assert.ok(P.beg(h)?.due !== undefined);
  b.on(b.day + 1);
  P.step();
  assert.equal(P.beg(h)?.due, undefined);
  delete L.rest.you;
});
