// What was done to somebody in a city, who knows it, and what the judge makes of it (base/cases.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Cases } = await import('base/cases.js'),
  { Memory } = await import('base/memory.js');

// Five people who are only what is said here, and a judge.
function city({ just = 0.5, greed = 0.3, luck = 0.05, folk = {} } = {}) {
  const people = Object.fromEntries(['owner', 'thief', 'saw', 'poor', 'rich'].map(id => [id, { id, name: id, coin: 10, bread: 3, care: 0.2, ...folk[id] }])), // prettier-ignore
    s = {},
    trade = {
      s,
      r: () => luck,
      day: 1,
      lives: new Memory({}, () => 1),
      residents: { person: id => people[id] },
      court: () => ({ holder: post => (post === 'judge' ? { name: 'Odo', just, bold: 0.5, greed } : null) }),
    },
    C = new Cases(trade, 'here', 'us'),
    log = [];
  C.on = (kind, o) => log.push({ kind, ...o });
  return { C, people, trade, log, lives: trade.lives, kinds: () => log.map(e => e.kind) };
}
const steals = (C, more) => C.done({ day: 1, by: 'thief', to: 'owner', what: 'coin', worth: 5, place: 'here', ...more }); // prettier-ignore

test('what nobody saw nobody knows, and after a while nobody asks', () => {
  const { C, kinds, lives } = city();
  steals(C);
  for (let d = 2; d < 60; d++) C.night(d);
  assert.deepEqual(kinds(), ['missed']);
  assert.equal(C.s.open.length, 0);
  assert.ok(lives.own('owner').some(m => m.loss > 0));
  assert.ok(
    lives.own('thief').some(m => m.wrong > 0),
    'but one knows',
  );
});
test('whoever saw it says so, unless they are fond of the one who did it, or afraid of them', () => {
  const a = city();
  steals(a.C, { saw: ['saw'] });
  a.C.night(2);
  assert.deepEqual(a.kinds().slice(0, 2), ['missed', 'named']);
  assert.equal(a.C.s.open[0].thinks, 'thief');
  const b = city();
  b.lives.struck({ day: 0.5, by: 'thief', to: 'saw', hurt: 0.8 });
  steals(b.C, { saw: ['saw'] });
  for (let d = 2; d < 12; d++) b.C.night(d);
  assert.ok(!b.kinds().includes('named'));
});
test('the judge has a name, the penalty grows, and somebody who is sent for again is remembered', () => {
  const { C, log } = city({ luck: 0.01 }),
    ends = [];
  for (let k = 0; k < 6; k++) {
    const day = 1 + 10 * k;
    steals(C, { day, saw: ['owner'] });
    for (let d = day + 1; d < day + 8; d++) C.night(d);
    C.sits(day + 8, { pays: (id, coin) => coin });
    const e = log.findLast(e => e.kind === 'judged');
    assert.equal(e.judge.name, 'Odo');
    ends.push(e.end);
  }
  assert.equal(ends[0], 'warned');
  assert.equal(ends.at(-1), 'banished');
  assert.ok(C.record('thief').length > 3);
});
test('the wrong one can be blamed, does not forget it, and somebody with a conscience owns up', () => {
  const { C, log, lives } = city({ just: 0, folk: { thief: { care: 1 }, poor: { coin: 0 } } });
  C.s.record.poor = [{ day: 0, w: 1.1 }, { day: 0.5, w: 1.1 }]; // prettier-ignore
  steals(C);
  for (let d = 2; d < 12; d++) C.night(d, () => ['poor', 'rich']);
  C.sits(12);
  const e = log.find(e => e.kind === 'judged');
  assert.equal(e.who, 'poor');
  assert.equal(C.s.last.at(-1).end, 'wronged');
  assert.ok(lives.feels('poor', 'owner', 13) < 0);
  assert.ok(log.some(e => e.kind === 'owned up'));
  assert.equal(C.record('poor').length, 2, 'it is taken off what is held against them');
  C.sits(20, { pays: (id, coin) => coin });
  assert.equal(log.findLast(e => e.kind === 'judged').who, 'thief');
});
test('a just judge wants to be sure, and a greedy one hears whoever has houses', () => {
  const ends = (o, lean) => {
    const { C } = city(o);
    steals(C);
    Object.assign(C.s.open[0], { missed: 1, thinks: 'rich', sure: 0.62, brought: 2 });
    C.sits(5, { lean, pays: (id, coin) => coin });
    return C.s.last.at(-1).end;
  };
  assert.equal(ends({ just: 1 }), 'cleared');
  assert.notEqual(ends({ just: 0.2 }), 'cleared');
  assert.equal(
    ends({ just: 0.2, greed: 1 }, () => 0.8),
    'cleared',
  );
});
test('whoever is kind and sees that it was hunger leaves it at that', () => {
  const { C, kinds, lives } = city({ folk: { owner: { care: 0.9 }, thief: { bread: 0, coin: 0 } } });
  steals(C, { what: 'bread', worth: 1, saw: ['owner'] });
  C.night(2);
  assert.ok(kinds().includes('forgave'));
  assert.ok(lives.feels('thief', 'owner', 3) > 0);
});
