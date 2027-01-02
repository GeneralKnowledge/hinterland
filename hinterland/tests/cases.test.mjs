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

test('whoever is playing answers for themselves, is believed or not, and may be blamed for what they did not do', () => {
  const told = [],
    make = o => {
      const a = city({ luck: 0.01, ...o });
      a.people.you = { id: 'you', name: 'you', coin: 0, bread: 0 };
      a.trade.onAccused = (side, c) => told.push(c.id);
      return a;
    },
    a = make();
  const c = a.C.done({
    day: 1,
    by: 'you',
    to: 'owner',
    what: 'coin',
    worth: 5,
    saw: ['owner'],
    place: 'here',
  });
  for (let d = 2; d < 9; d++) a.C.night(d);
  assert.deepEqual(told, [c.id]);
  a.C.sits(9);
  assert.equal(a.C.find(c.id), c, 'the judge waits until they stand there');
  assert.ok(a.C.stands(c), 'somebody saw them');
  a.C.settled(c.id, 'fined', 10, 1.03);
  assert.equal(a.C.find(c.id), null);
  assert.equal(a.C.record('you').length, 1);
  // nobody saw it, and they are the first one thinks of
  const b = make({ just: 1 });
  b.C.s.record.you = [{ day: 0, w: 1 }];
  steals(b.C);
  for (let d = 2; d < 20; d++) b.C.night(d, () => ['you', 'rich']);
  const [k] = b.C.s.open;
  assert.equal(k.thinks, 'you');
  assert.ok(!b.C.stands(k), 'a judge who wants to be sure is not');
  b.C.settled(k.id, 'cleared', 21);
  assert.equal(b.C.s.last.at(-1).end, 'cleared');
  assert.equal(b.C.record('you').length, 1);
  // or it is made good before anybody has to decide
  const e = make(),
    q = steals(e.C, { saw: ['owner'] });
  e.C.brings(q.id, 1);
  e.C.rests(q.id, 2);
  e.C.sits(3);
  assert.equal(e.C.s.last.at(-1).end, 'forgiven');
});
test('whoever is playing answers for themselves, and does not own up by chance', () => {
  const { C, kinds, trade } = city({ just: 0, folk: { poor: { coin: 0 } } }),
    was = trade.residents.person;
  trade.residents.person = id => (id === 'you' ? { id, name: id, coin: 5, bread: 3 } : was(id));
  C.s.record.poor = [
    { day: 0, w: 1.1 },
    { day: 0.5, w: 1.1 },
  ];
  steals(C, { by: 'you' });
  for (let d = 2; d < 12; d++) C.night(d, () => ['poor', 'rich']);
  C.sits(12, { pays: (id, coin) => coin });
  assert.ok(kinds().includes('judged'), 'somebody else stood there for it');
  assert.ok(!kinds().includes('owned up'));
  assert.ok(!C.s.open.some(c => c.thinks === 'you'));
});

test('whoever is playing hears of it when it comes out that it was them', () => {
  for (const how of ['heard', 'truth']) {
    const { C, trade, people } = city({ luck: 0.01 }),
      told = [];
    people.you = { id: 'you', name: 'you', coin: 0, bread: 0 };
    trade.onAccused = (side, c) => told.push(c.thinks);
    const c = steals(C, { by: 'you', saw: ['saw'] });
    Object.assign(c, { thinks: 'poor', sure: 0.9, brought: 1 });
    if (how === 'heard') C.heard(c, 2);
    else {
      C.sits(2);
      assert.equal(C.s.last.at(-1).end, 'wronged');
      assert.ok(C.truth(c.id, 3));
    }
    assert.deepEqual(told, ['you'], how);
    assert.equal(C.s.open.at(-1).thinks, 'you');
  }
});
test('what the judge says is written down for the land, small things lightly, and names what the case came of', () => {
  const { C, trade } = city({ luck: 0.01 }),
    deeds = [];
  Object.assign(trade, { node: { here: { x: 0, z: 0 } }, note: (kind, at, o) => deeds.push({ kind, ...o }) });
  for (let k = 0; k < 5; k++) {
    const day = 1 + 10 * k;
    steals(C, { day, saw: ['owner'], why: 40 + k });
    for (let d = day + 1; d < day + 8; d++) C.night(d);
    C.sits(day + 8, { pays: (id, coin) => coin });
  }
  assert.deepEqual(
    deeds.map(e => e.why),
    [[40], [41], [42], [43], [44]],
  );
  assert.ok(deeds.every(e => e.kind === 'before the judge' && e.by === 'Odo' && e.name === 'thief'));
  assert.equal(deeds[0].what, 'warned');
  assert.equal(deeds[0].w, 0, 'a warning is soon forgotten');
  assert.equal(deeds.at(-1).w, 1);
  // and a name that is cleared, when the judge cannot be sure
  const b = city({ just: 1 });
  Object.assign(b.trade, {
    node: { here: { x: 0, z: 0 } },
    note: (kind, at, o) => deeds.push({ kind, ...o }),
  });
  b.C.s.open.push({ id: 99, day: 1, kind: 'theft', by: 'thief', to: 'owner', what: 'coin', worth: 1, knows: {}, thinks: 'poor', sure: 0.3, brought: 2, why: 7 }); // prettier-ignore
  b.C.sits(3);
  assert.deepEqual(deeds.at(-1), {
    kind: 'cleared',
    name: 'poor',
    soul: 'poor',
    by: 'Odo',
    to: 'here',
    of: 'coin',
    why: [7],
    w: 0,
  });
});
