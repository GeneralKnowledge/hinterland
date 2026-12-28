// People who see to their own troubles (base/jobs.js), with nobody there to help them.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js');

const set = net(),
  world = seed => new Trade(set, new Ledger(), seed),
  // Lives `days` days, a little at a time, and calls see(job) for each errand that is over.
  live = (t, days, see = () => {}) => {
    const done = new Set();
    for (let d = 0; d <= days; d += 0.5) {
      t.advance(d);
      for (const j of t.jobs.s.list)
        if (j.stage === 'over' && !done.has(j.id)) {
          done.add(j.id);
          see(j);
        }
    }
    return done.size;
  };

test('errands end in every way they can, and none goes on for ever', () => {
  const how = {};
  let most = 0;
  for (const seed of [1, 2, 3]) {
    const t = world(seed);
    live(t, 400, j => (how[`${j.kind} ${j.how}`] = (how[`${j.kind} ${j.how}`] ?? 0) + 1));
    for (const j of t.jobs.s.list) if (j.stage !== 'over') most = Math.max(most, t.day - j.day);
    assert.equal(wrong(t.jobs.s), null);
    assert.ok(Object.keys(t.jobs.s.people).length <= 60);
  }
  for (const k of ['fetch done', 'fetch empty', 'cure done', 'cure late', 'bread done'])
    assert.ok(how[k], `never: ${k} (${JSON.stringify(how)})`);
  assert.ok(most < 20, `one has been out for ${most} days`);
});
test('whoever takes one over and forgets it has broken a promise, once', () => {
  const t = world(2);
  let j,
    broken = 0;
  t.jobs.onBroken = () => broken++;
  for (let d = 0; !j; d += 0.25) {
    assert.ok(d < 400);
    t.advance(d);
    j = t.jobs.s.list.find(j => j.stage === 'out' && j.kind === 'fetch');
  }
  t.jobs.take(j);
  t.advance(t.day + 12);
  assert.equal(j.how, 'broken');
  assert.equal(broken, 1);
});
test('where a game knows the people of a place, one of them goes, and it hears how that went', () => {
  const at = set.nodes.find(n => n.kind === 'town').id,
    heard = [],
    asked = [],
    t = world(2);
  t.jobs.ask = (node, kind) => {
    if (node !== at) return null;
    asked.push(kind);
    return { id: 'p1', name: 'Oda', bold: 0.5, honest: 1, because: null, kin: [{ id: 'p2', name: 'Wim', word: 'father' }] }; // prettier-ignore
  };
  t.jobs.tell = (id, o) => heard.push([id, o.dead]);
  let ends = 0;
  live(t, 700, j => {
    if (j.node !== at) return;
    ends++;
    assert.equal(j.name, 'Oda');
    if (j.kind === 'cure') assert.deepEqual([j.ill, j.kin, j.sick], ['Wim', 'father', 'p2']);
    const last = heard.at(-1);
    if (j.how === 'late') assert.deepEqual(last, ['p2', true]);
    if (['dead', 'kept', 'joined'].includes(j.how)) assert.deepEqual(last, ['p1', true]);
  });
  assert.ok(ends > 2 && asked.length >= ends, `${ends} errands`);
  assert.equal(wrong(copy(t.s)), null);
});
