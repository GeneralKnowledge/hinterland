// What somebody has on their plate (js/life/stakes.js): read out of the village's own record, never made up, and nothing is changed by looking.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({
  style: {},
  append() {},
  setAttribute() {},
  addEventListener() {},
  replaceChildren() {},
});
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
await import('hinterland/js/lands.js');
const { Village } = await import('hinterland/js/village.js'),
  { stakes, ahead, worth, cast } = await import('hinterland/js/life/stakes.js');

function lives(seed) {
  const g = { date: () => 100, st: { seed, era: 0, bag: {} }, shell: {}, woods: { people: { list: [] } } },
    v = new Village(g, { world: () => null, awake: () => false });
  for (let k = 0; k < 9999 && !(v.tend(), v.ready); k++);
  return v.L;
}
// Four villages in which somebody has something on their plate, looked for and not named: every change to how they live makes other villages of the same numbers.
const all = [];
for (let seed = 7919; all.length < 4 && seed < 7919 + 16; seed++) {
  const L = lives(seed);
  if (cast(L, 3).length > 1) all.push(L);
}

test('looking changes nothing, and gives the same twice', () => {
  for (const L of all) {
    const was = JSON.stringify(L.b.w),
      one = JSON.stringify(cast(L, 3));
    assert.equal(JSON.stringify(cast(L, 3)), one);
    assert.equal(JSON.stringify(L.b.w), was);
  }
});
test('what is said is whole, and is about people who are there', () => {
  let n = 0;
  for (const L of all) {
    const next = ahead(L);
    for (const p of L.grown())
      for (const x of stakes(L, p, next)) {
        n++;
        assert.ok(['now', 'soon', 'long'].includes(x.when) && x.push > 0 && x.push <= 1, x.text);
        assert.match(x.text, /^[A-Z\d].*[.?]$/s);
        assert.doesNotMatch(x.text, /undefined|null|NaN|\ba [aeiou]|somebody’s house|coins was/, x.text);
        assert.ok(x.ways.length > 1, `one way only: ${x.text}`);
        for (const q of x.who) assert.ok(L.b.is(q) && L.home(q) && q !== p, `${x.kind}: ${q}`);
      }
  }
  assert.ok(n > 150, `${n}`);
});
test('a debt that is spoken of is in the book, with the same sum', () => {
  let n = 0;
  for (const L of all)
    for (const p of L.grown())
      for (const x of stakes(L, p)) {
        const sum = x.kind === 'debt' && /^You owe .* (\d+) coins?,/.exec(x.text);
        if (!sum) continue;
        n++;
        assert.ok(
          L.b.w.debts.some(d => d.end === null && d.n - (d.paid ?? 0) === +sum[1]),
          x.text,
        );
      }
  assert.ok(n);
});
test('whoever is offered has something pressing, several troubles and several people; no two from one house', () => {
  for (const L of all) {
    const l = cast(L, 3);
    assert.ok(l.length, 'these four villages all have somebody');
    assert.equal(new Set(l.map(o => L.home(o.p))).size, l.length);
    for (const { l: s, v } of l) {
      assert.equal(v, worth(s));
      assert.ok(new Set(s.map(x => x.kind)).size > 2 && s.some(x => x.when !== 'long'));
      assert.ok(new Set(s.flatMap(x => x.who)).size > 1);
    }
  }
  assert.equal(worth([]), 0);
});
