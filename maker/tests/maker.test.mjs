// The item generator: node --test maker/tests/*.test.mjs
import '../../hinterland/tests/hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Measured } from '../judge.js';
import { ask, meets, STUFF, tell } from '../needs.js';
import { invent, title } from '../invent.js';
import { someNeed, someone } from '../wants.js';
import { Yard } from '../yard.js';

const g = i => (0.137 + i * 0.6180339) % 1,
  made = Array.from({ length: 40 }, (_, i) => invent(someNeed(g(i)), someone(g(i)), { tries: 8 })),
  bad = (need, pieces) => meets(ask(need), new Measured(pieces, [])).list.filter(l => !l.ok).map(l => l.k), // prettier-ignore
  leg = (x, z, h) => ({ form: 'pole', of: 'oak', a: [x, 0, z], b: [x, h, z], r: 0.035, job: 'leg' }),
  top = (y, w = 0.6) => ({
    form: 'board',
    of: 'oak',
    a: [-0.4, y, 0],
    b: [0.4, y, 0],
    w,
    t: 0.04,
    n: [0, 1, 0],
    job: 'floor',
  });

test('most needs are met, and what is made measures up a second time', () => {
  const ok = made.filter(t => t.works);
  assert.ok(ok.length >= 32, `${ok.length} of 40`);
  for (const t of ok) {
    const j = meets(ask(t.need), new Measured(t.pieces, t.fixed));
    assert.deepEqual(j.list.filter(l => !l.ok).map(l => l.say), [], `${title(t)}, to ${tell(t.need)}`); // prettier-ignore
  }
});
test('things differ, and the same chance makes the same thing', () => {
  const names = new Set(made.filter(t => t.works).map(t => title(t)));
  assert.ok(names.size > 25, `${names.size} kinds`);
  const q = { do: 'keep', what: 'hens', much: 4, foe: 'foxes' },
    one = invent(q, someone(0.4), { tries: 4 }),
    two = invent(q, someone(0.4), { tries: 4 });
  assert.deepEqual(one.pieces, two.pieces);
});
test('the judge says no to a thing that does not work', () => {
  const sit = { do: 'use', what: 'sit' },
    four = [[-0.34, -0.2], [0.34, -0.2], [0.34, 0.2], [-0.34, 0.2]]; // prettier-ignore
  assert.ok(bad(sit, [top(0.44)]).length, 'a board in the air');
  assert.ok(bad(sit, [top(0.44), leg(0.3, 0, 0.43)]).length, 'on one leg');
  assert.ok(bad(sit, [top(1.2), ...four.map(([x, z]) => leg(x, z, 1.19))]).includes('flat'), 'far too high');
  assert.ok(bad({ do: 'keep', what: 'water', much: 10 }, [top(0.44), ...four.map(([x, z]) => leg(x, z, 0.43))]).includes('hold'), 'a table holds no water'); // prettier-ignore
});
test('a yard lives through its years, and every thing knows its past', () => {
  for (const seed of [0.35, 0.822]) {
    const y = new Yard(seed).run(),
      who = new Set(y.households.map(h => h.id)),
      ids = new Set(y.things.map(t => t.id));
    assert.ok(y.known.made > 5 && y.known.pieces > 5);
    for (const t of y.things) {
      assert.ok(t.past.length, t.id);
      t.past.forEach((p, i) => {
        assert.ok(['made', 'used', 'broke', 'mended', 'took', 'moved', 'left'].includes(p.did), p.did);
        assert.ok(who.has(p.by) && (!i || p.year >= t.past[i - 1].year));
      });
      if (t.of) assert.ok(ids.has(t.of));
    }
    // what is in use today really holds together
    for (const t of y.at(0))
      if (t.job && !t.t.pen)
        assert.equal(new Measured(t.pieces, t.fixed ?? []).loose().length, 0, `${t.t.name} of ${seed}`);
  }
  assert.ok(STUFF.apples);
});
