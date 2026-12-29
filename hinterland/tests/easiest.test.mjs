// The one search for the easiest way (base/easiest.js): against trying everything, by names and by numbers.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { easiest, Heap } = await import('base/easiest.js'),
  { hash } = await import('base/random.js');

test('what is cheapest comes out first', () => {
  const h = new Heap(),
    l = Array.from({ length: 300 }, (_, i) => hash(i, 1, 1));
  for (const v of l) h.push(v, 'x' + v);
  for (const v of l.toSorted((a, b) => a - b)) {
    assert.equal(h.pop(), 'x' + v);
    assert.equal(h.cost, v);
  }
  assert.equal(h.length, 0);
});
test('it finds the cheapest way, or says that there is none', () => {
  for (let s = 0; s < 40; s++) {
    const N = 12,
      ways = [];
    for (let a = 0; a < N; a++)
      for (let b = 0; b < N; b++) if (a !== b && hash(a, b, s) < 0.16) ways.push([a, b, 1 + 9 * hash(a, b, s + 99)]);
    // everything tried, again and again until nothing gets better
    const best = Array(N).fill(Infinity);
    best[0] = 0;
    for (let k = 0; k < N; k++) for (const [a, b, c] of ways) best[b] = Math.min(best[b], best[a] + c);
    const ends = name => (n, go) => ways.forEach(([a, b, c], i) => name(a) === n && go(name(b), c, i)),
      num = easiest(0, ends(n => n), { size: N }),
      txt = easiest('n0', ends(n => 'n' + n));
    for (let n = 0; n < N; n++) {
      for (const [r, k] of [[num, n], [txt, 'n' + n]]) {
        if (best[n] === Infinity) {
          assert.equal(r.cost(k), null);
          assert.equal(r.steps(k), null);
          continue;
        }
        assert.ok(Math.abs(r.cost(k) - best[n]) < 1e-9);
        const l = r.steps(k);
        assert.ok(Math.abs(l.reduce((v, q) => v + ways[q.by][2], 0) - best[n]) < 1e-9);
        l.forEach((q, i) => i && assert.equal(q.from, l[i - 1].n));
      }
      const one = easiest(0, ends(n => n), { size: N, to: q => q === n });
      assert.equal(one.at, best[n] === Infinity ? null : n);
    }
  }
}); // prettier-ignore
