// Why things happen in the wide world (tools/causes.mjs): every deed names what it came of, where whoever wrote it knew.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { world, measure, whys } = await import('hinterland/tools/causes.mjs');

// three worlds of two years, as the tool counts them; more only where one is looked for
const seen = new Map(),
  of = seed => (seen.has(seed) || seen.set(seed, world(seed)), seen.get(seed)),
  THREE = [1, 2, 3];

test('most of what happens says why, counted over three worlds', () => {
  let all = 0,
    caused = 0;
  for (const seed of THREE) {
    const M = measure(of(seed));
    all += M.deeds;
    caused += M.caused;
  }
  // 43% when this was written (6% before); a tenth less may come and go with the worlds, more is a fault
  assert.ok(caused / all >= 0.39, `${caused} of ${all}`);
});

test('a cause is older than what came of it, and was written', () => {
  for (const seed of THREE) {
    const R = of(seed);
    for (const e of R.all) for (const id of whys(e)) assert.ok(typeof id === 'number' && id < e.id, `${e.kind} ${e.id} names ${id}`); // prettier-ignore
    assert.deepEqual(
      R.late.map(([e, id]) => `${e.kind} ${e.id} names ${id}`),
      [],
      `world ${seed}`,
    );
  }
});

test('a war names something that passed between its own two sides, and nothing else', () => {
  const sides = e => (e.kind === 'went over' ? [e.from, e.to] : [e.by, e.to]).sort().join();
  let named = 0;
  for (const seed of THREE) {
    const R = of(seed),
      wars = R.all.filter(e => e.kind === 'war');
    // one more, declared now, where none is on: the old look-up took whatever fight was newest anywhere
    if (!R.w.s.war) wars.push(R.w.declare(...R.w.sides) && R.w.ledger.deeds({ kind: 'war' }, 1)[0]);
    for (const e of wars.filter(Boolean)) {
      const two = [e.by, e.to].sort().join();
      for (const id of whys(e)) {
        const c = R.by.get(id) ?? R.w.ledger.s.deeds.find(o => o.id === id);
        assert.equal(sides(c), two, `world ${seed}: war ${e.id} names ${c.kind} ${id}`);
        named++;
      }
    }
  }
  assert.ok(named, 'no war in three worlds had anything between its two sides to name');
});

test('somewhere among a few worlds one thing leads to another five times over', () => {
  let long = 0;
  for (let seed = 1; seed <= 6 && long < 5; seed++) long = Math.max(long, measure(of(seed)).long);
  assert.ok(long >= 5, `the longest chain is ${long}`);
});
