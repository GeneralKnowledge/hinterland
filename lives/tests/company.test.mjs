// Those who have nothing, who goes with whom, what is foretold, coin in somebody's hand, and what rules a place (poor.js, company.js, omens.js).
import '../../hinterland/tests/hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../record/form.js';
import { Book } from '../../record/book.js';
import { Lives } from '../days.js';
import { live } from '../tools/faiths.mjs';
import { preach, take } from '../tools/prophet.mjs';
import { OMENS } from '../omens.js';

const copy = o => JSON.parse(JSON.stringify(o)),
  sum = (l, f) => l.reduce((a, r) => a + f(r), 0),
  RITE = { for: 'illness', act: 'sing', to: 'tree', when: 'dusk', gift: 'bread' },
  adds = L => {
    const s = L.rest.sums;
    assert.equal(L.coin(), L.rest.coin);
    assert.equal(L.food(), s.begun + s.grown + s.given - s.eaten);
    assert.deepEqual(check(L.b.w), []);
  },
  MANY = [1, 2, 3, 4].map(s => live(s, 4));

test('people with nothing come to the doors, some are fed, and none of them has a house', () => {
  const ev = MANY.flatMap(L => L.b.w.events);
  assert.ok(ev.filter(e => e.kind === 'camebegging').length >= 8);
  assert.ok(ev.some(e => e.kind === 'fed') && ev.some(e => e.kind === 'goeswith'));
  for (const L of MANY) {
    adds(L);
    for (const h of L.poor.homes()) assert.ok(!L.b.w.things.some(t => t.kind === 'house' && t.live.some(x => x.until === null && x.who === h))); // prettier-ignore
    for (const p of L.poor.people()) assert.ok(!L.job(p));
    assert.ok(L.poor.people().length <= L.people().length / 4);
  }
});

// The first village with somebody grown who begs, and goes with nobody.
const beggar = () => {
  for (let s = 1; ; s++) {
    const L = live(s, 0);
    for (let i = 0; i < 300; i++) {
      L.step();
      const p = L.poor.people().find(q => L.age(q) > 15 && !L.company.of(q) && !L.b.get(q).ill);
      if (p) return { L, p };
    }
  }
};
test('whoever is fed again and again comes along, and does not stay with somebody who stops', () => {
  const { L, p } = beggar();
  L.you;
  assert.equal(L.company.asks(p).comes, false, 'not a stranger');
  let n = 0;
  while (!L.company.asks(p).comes && n < 9) {
    L.give(p, 'bread', 4, L.you);
    n++;
  }
  assert.ok(n > 1 && n < 6, `${n} times`);
  assert.deepEqual(L.company.with(L.you), [p]);
  for (let i = 0; i < 96 && L.company.of(p) === L.you; i++) L.step();
  assert.notEqual(L.company.of(p), L.you);
  adds(L);
});

test('somebody with a house and a family does not leave them for a loaf of bread', () => {
  const L = live(2, 1),
    p = L.grown().find(q => !L.poor.is(q) && L.b.get(q).wed.some(w => w.until === null));
  for (let i = 0; i < 6; i++) L.give(p, 'bread', 4, L.you);
  assert.deepEqual(L.company.asks(p), { comes: false, why: 'home' });
});

test('to be good to a child is to be thought well of at home', () => {
  const L = live(3, 0),
    p = L.people().find(q => L.age(q) > 4 && L.age(q) < 12 && L.kin.parents(q).some(o => L.b.is(o))),
    old = L.kin.parents(p).filter(o => L.b.is(o) && L.home(o) === L.home(p));
  L.give(p, 'bread', 4, L.you);
  for (const o of old) assert.ok(L.feel(o, L.you) > 0.05);
});

test('what is foretold is judged by what happens, and what happens all the time impresses nobody', () => {
  const L = live(1, 2),
    { town } = L.at;
  for (const what in OMENS) {
    const v = L.omens.odds(what, 9, town);
    assert.ok(v >= 0 && v <= 1, what);
    assert.ok(OMENS[what].harvest || OMENS[what].not || L.omens.odds(what, 24, town) >= v, what);
  }
  assert.ok(L.omens.odds('rain', 9, town) > L.omens.odds('death', 9, town));
  L.you;
  assert.ok(L.omens.says(L.you, 'death', 9, town) > 0);
  assert.equal(L.omens.says(L.you, 'rain', 9, town), null, 'one at a time');
  const o = L.omens.open(L.you),
    p = L.grown().find(q => L.b.place(q) === town && !L.b.knows(q, o.e)),
    heard = L.grown().filter(q => L.b.knows(q, o.e) && q !== p),
    was = sum(heard, q => L.trust(q, L.you));
  L.b.on(L.b.day + 1);
  L.die(p, 'age', []);
  L.omens.step();
  assert.equal(L.omens.open(L.you), null);
  assert.ok(sum(heard, q => L.trust(q, L.you)) > was);
  assert.ok(L.omens.seer(L.you, town) > 0.3 && L.omens.dark(L.you, town) > 0.3);
  assert.equal(L.b.w.events.at(-1).kind, 'cametrue');
});

test('nothing that is said changes what happens', () => {
  const run = says => {
    const L = live(5, 0),
      l = [];
    L.you;
    for (let i = 0; i < 100; i++) {
      L.step();
      l.push(L.rest.faith.sky.rain);
      if (says && !L.omens.open(L.you)) L.omens.says(L.you, 'rain', 3, L.at.town);
    }
    return l.join('');
  };
  assert.equal(run(true), run(false));
});

test('coin buys some, not all; it gets about; and those who believed for nothing believe less', () => {
  const L = live(2, 1),
    { faith, company, b } = L;
  L.you;
  faith.invents(RITE);
  const x = faith.mine,
    here = L.grown().filter(p => b.place(p) === L.at.town && !L.poor.is(p)),
    can = here.filter(p => company.price(p, L.you) !== null),
    not = here.find(p => company.price(p, L.you) === null);
  assert.ok(can.length > 2 && not);
  assert.equal(company.pays(can[0], 1, L.you, x).why, 'little');
  const [p, q] = can,
    n = company.price(p, L.you),
    had = L.has(L.home(p), 'coin');
  assert.ok(company.pays(p, n, L.you, x).took);
  // what somebody has in mind is what the book says they know, as it would be if the game were read back now
  for (const q of L.people()) assert.deepEqual(L.known(q).map(k => k.id).sort(), L.b.w.knows.filter(k => k.who === q).map(k => k.id).sort()); // prettier-ignore
  assert.equal(L.has(L.home(p), 'coin'), had + n);
  assert.ok(faith.mind(x, p) >= 0.25);
  assert.equal(company.pays(not, 50, L.you, x).why, 'honest');
  assert.ok(L.feel(not, L.you) < 0);
  adds(L);
  x.minds[q] = 0.6;
  L.hear(q, L.rest.company.deals[0].e, { sure: 0.9 });
  L.step();
  assert.ok(faith.mind(x, q) < 0.5);
  assert.ok(company.sham(q, L.you));
});

test('good works win more people than words or coin', () => {
  const [stranger, feeder, payer] = ['stranger', 'feeder', 'payer'].map(k => [1, 2, 3, 4, 5, 6, 7, 8].map(s => preach(s, 2, k))), // prettier-ignore
    end = l => sum(l, r => r.end);
  assert.ok(sum(feeder, r => r.with) >= 2, feeder.map(r => r.with).join());
  assert.ok(end(feeder) > 1.15 * end(stranger) && end(feeder) > 1.3 * end(payer), [feeder, stranger, payer].map(end).join()); // prettier-ignore
  assert.ok(sum(payer, r => r.out) > 0);
  for (const r of [...stranger, ...feeder, ...payer]) assert.deepEqual(r.faults, []);
});

test('somebody from outside can come to lead what others began, and whoever led it goes', () => {
  const l = [1, 2, 3, 4].map(s => take(s, 3, 'patient'));
  assert.ok(l.some(r => r.won) && l.some(r => r.joined));
  for (const r of l) assert.deepEqual(r.faults, []);
  // asked too soon, they put one out
  const L = live(1, 1),
    { faith, company } = L,
    by = L.grown().filter(p => L.b.place(p) === L.at.town && !L.poor.is(p));
  L.you;
  faith.invents(RITE);
  const x = faith.mine;
  for (const p of by.slice(0, 7)) x.minds[p] = 0.8;
  x.led = by[0];
  faith.s.part = x.id;
  x.minds[L.you] = 0.5;
  assert.equal(faith.mine, null);
  assert.equal(faith.part, x);
  assert.equal(company.challenges(x, L.you).won, false);
  assert.equal(faith.part, null);
  adds(L);
});

test('where most believe it, and whoever speaks for them too, it rules, and ends when they do not', () => {
  const L = live(2, 1),
    { faith, company, b } = L,
    { town } = L.at,
    here = L.grown().filter(p => b.place(p) === town);
  L.you;
  faith.invents(RITE);
  const x = faith.mine;
  x.day = b.day - 60;
  x.hits = 3;
  x.where = town;
  const keep = v => here.forEach(p => b.is(p) && (x.minds[p] = v));
  for (const p of here) L.shift(p, L.you, 0.6);
  for (let i = 0; i < 130; i++) {
    keep(0.8);
    x.seen = b.day;
    L.step();
  }
  assert.equal(company.rule(town), x);
  assert.ok(company.standing(x).rules && company.standing(x).share > 0.6);
  assert.ok(company.collects() > 0);
  adds(L);
  const M = new Lives(new Book(copy(b.w)));
  assert.equal(M.company.rule(town).id, x.id, 'it is still so after the game was put away');
  for (let i = 0; i < 24; i++) {
    keep(0.1);
    L.step();
  }
  assert.equal(company.rule(town), null);
  assert.ok(b.w.events.some(e => e.kind === 'ruled') && b.w.events.some(e => e.kind === 'unruled'));
});
