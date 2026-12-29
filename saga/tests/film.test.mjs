// What must hold for the film to hang together: node --test saga/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import '../../hinterland/tests/hooks.mjs';
const { film } = await import('../js/film.js'),
  { Ages } = await import('../js/ages.js'),
  shots = film(new Ages(null), null);

test('the shots follow each other without a gap, and the parts come in order', () => {
  let at = 0;
  for (const s of shots) {
    assert.ok(Math.abs(s.from - at) < 1e-6, s.name);
    at += s.seconds;
  }
  assert.ok(Math.abs(shots.long - at) < 1e-6);
  assert.deepEqual([...new Set(shots.map(s => s.part))], ['island', 'towns', 'war', 'after']);
  assert.equal(new Set(shots.map(s => s.name)).size, shots.length);
});
test('whatever is said fits in its shot, one thing at a time, long enough to be read', () => {
  for (const s of shots) {
    let last = 0;
    for (const [a, b, text] of s.say ?? []) {
      assert.ok(a >= last && b <= s.seconds + 1e-6, `${s.name}: ${text}`);
      assert.ok(b - a >= text.length / 22, `${s.name}: ${b - a} s for "${text}"`);
      last = b;
    }
  }
});
