// What becomes of somebody who will not stop (law.js): warned, fined, shamed, sent away, and let back; and what a place may know of it.
import '../../hinterland/tests/hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Book } = await import('record/book.js'),
  { check } = await import('record/form.js'),
  { terse, wordy } = await import('record/keep.js'),
  { Lives } = await import('lives/days.js'),
  { SENTENCES, amends, past, sentence, tries, weight } = await import('../../base/law.js'),
  { found } = await import('hinterland/js/village/found.js');

function world(seed, days = 0) {
  const o = found({ seed, town: { name: 'Town', at: [0, 0] }, village: { name: 'Village', at: [0, 900] } }),
    L = new Lives(new Book(o.world), o.at);
  L.healer.begin([200, 0]);
  L.law.begin(['Farhaven']);
  for (let i = 0; i < days; i++) L.step();
  return L;
}
const sums = L => {
  assert.deepEqual(check(L.b.w), []);
  assert.equal(L.coin(), L.rest.coin);
  const { begun, grown, given, eaten } = L.rest.sums;
  assert.equal(L.food(), begun + grown + given - eaten);
};
// Whoever is playing steals from a house in the town, in front of somebody, until day by day it comes before the judge.
function steal(L, seen = 1) {
  const h = L.rest.homes.filter(x => L.b.members(x).length && L.b.place(x) === L.at.town && L.has(x, 'coin') > 12)[0]; // prettier-ignore
  return L.takes(L.you, h, { what: 'coin', n: 8, seen });
}
function untilBanished(L, plea) {
  const kinds = [];
  for (let i = 0; i < 400 && !L.law.out(L.you); i++) {
    if (i % 6 === 0 && !L.law.charge) steal(L);
    if (L.law.charge && plea) {
      const v = L.answers(plea);
      if (v) kinds.push(v.more.sentence ?? v.kind);
    }
    L.step();
  }
  assert.ok(L.law.out(L.you), 'it was enough one day');
  return kinds;
}

test('once is a warning, again and again is the gate, and it fades', () => {
  const w = weight('theft', 10),
    kinds = [];
  let before = 0;
  for (let i = 0; i < 6; i++) {
    kinds.push(sentence({ w, before }).kind);
    before += w;
  }
  assert.equal(kinds[0], 'warned');
  assert.equal(kinds.at(-1), 'banished');
  const at = kinds.map(k => SENTENCES.indexOf(k));
  assert.deepEqual(
    at,
    at.toSorted((a, b) => a - b),
    'never milder for more',
  );
  assert.ok(kinds.indexOf('banished') >= 2, 'nobody is sent away for one loaf');
  const record = [{ day: 0, w: 2 }];
  assert.ok(past(record, 10) > past(record, 200) && past(record, 999) === 0);
  assert.equal(sentence({ w: weight('killed') }).kind, 'banished');
});

test('who judges makes a difference, and so does what is done to make up for it', () => {
  const o = { cases: [{ kind: 'robbed' }, { kind: 'struck' }], day: 0 },
    hard = tries({ ...o, judge: { just: 0.1, bold: 1, greed: 1 } }),
    mild = tries({ ...o, judge: { just: 1, bold: 0, greed: 0 } });
  assert.ok(hard.sum > mild.sum && hard.fine > mild.fine);
  assert.ok(tries({ ...o, lean: 1 }).sum < tries({ ...o, lean: -1 }).sum);
  assert.ok(amends({ days: 20, paid: true, kindness: 2 }) > amends({ days: 20 }));
});

test('years in many villages: most get off lightly, a few are sent away, and nothing gets lost', () => {
  const n = { warned: 0, fined: 0, shamed: 0, banished: 0 };
  for (const seed of [2, 6, 11, 14, 17]) {
    const L = world(seed, 500);
    sums(L);
    for (const e of L.b.w.events) if (e.kind === 'punished' && e.day > 0) n[e.more.sentence]++;
    for (const p of L.law.outcasts()) assert.ok(L.apart(p) && L.law.out(p));
    for (const c of L.law.s.camps) assert.ok(L.b.members(c).flatMap(h => L.b.members(h)).length <= 8);
  }
  assert.ok(n.warned > n.shamed + n.banished, JSON.stringify(n));
});

test('a place does not know what nobody saw', () => {
  const L = world(5, 30);
  for (let i = 0; i < 5; i++) {
    // so little is taken that nobody has a reason to look for whoever it was
    steal(L, 0);
    L.step();
  }
  assert.equal(L.law.charge, null);
  assert.equal(L.law.counts, 0);
  assert.equal(L.law.out(L.you), null);
});

test('whoever is playing is called, answers, and is sent away in the end; all know it', () => {
  const L = world(5, 30),
    kinds = untilBanished(L, 'owned'),
    o = L.law.out(L.you);
  assert.ok(kinds.length > 0 && kinds.every(k => SENTENCES.includes(k) || k === 'spared'), kinds.join());
  assert.equal(kinds.at(-1), 'banished');
  for (const p of L.grown()) if (!L.apart(p)) assert.ok(L.b.knows(p, o.why), p);
  sums(L);
});

test('whoever does not come is judged all the same', () => {
  const L = world(5, 30);
  untilBanished(L, null);
  assert.ok(L.b.w.events.some(e => e.kind === 'punished' && e.to === L.you && !e.more.plea));
});

test('coming back too early makes it longer, once a day; making up for it opens the way home', () => {
  const L = world(5, 30);
  untilBanished(L, 'denied');
  const o = L.law.out(L.you),
    { need } = o;
  assert.ok(L.law.comesBack(L.judge()));
  assert.equal(L.law.comesBack(L.judge()), null);
  assert.equal(o.need, need + 3);
  assert.equal(L.b.get(L.law.asks(L.you)).kind, 'refusedhome');
  // years of staying away, all debts paid, and bread for everybody
  for (let i = 0; i < 160 && L.law.out(L.you); i++) {
    L.step();
    for (const p of L.grown()) {
      if (L.owed(p).length) L.repay(p, 200);
      if (i % 12 === 0 && !L.apart(p)) L.give(p, 'bread', 2, L.you);
    }
    if (i % 10 === 9) L.law.asks(L.you);
  }
  assert.equal(L.law.out(L.you), null);
  assert.ok(L.b.w.events.some(e => e.kind === 'pardoned' && e.to === L.you));
  sums(L);
});

test('those at the fire in the wood each have a reason, and go on after a game is saved', () => {
  const L = world(3, 200),
    a = L.law.outcasts();
  assert.ok(a.length);
  for (const p of a) assert.ok(['sentoff', 'banished'].includes(L.b.get(L.law.out(p).why).kind));
  const M = new Lives(new Book(wordy(JSON.parse(JSON.stringify(terse(L.b.w))))));
  M.law.begin(['Farhaven']);
  assert.deepEqual(M.law.outcasts(), a);
  for (let i = 0; i < 60; i++) {
    L.step();
    M.step();
  }
  assert.deepEqual(M.law.s, L.law.s);
});

test('where nobody asked for it there is no law but the old one', () => {
  const o = found({
      seed: 4,
      town: { name: 'Town', at: [0, 0] },
      village: { name: 'Village', at: [0, 900] },
    }),
    L = new Lives(new Book(o.world), o.at);
  for (let i = 0; i < 200; i++) L.step();
  assert.equal(L.rest.law, undefined);
  assert.ok(!L.b.w.events.some(e => e.kind === 'banished'));
});
