// Behind which door each of a city's thousand lives (js/thousand.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { beds, PEOPLE } = await import('hinterland/js/thousand.js');
const doors = Array.from({ length: 300 }, (_, k) => ({ i: 1000 + k * 3 }));
test('everybody has a bed, no house is crammed, and it follows from the doors alone', () => {
  const l = beds(doors, 5),
    many = new Map();
  for (const d of l) many.set(d, (many.get(d) ?? 0) + 1);
  assert.equal(l.length, PEOPLE);
  assert.ok(Math.max(...many.values()) <= 8 && many.size > 0.95 * doors.length);
  assert.deepEqual(beds(doors.map(d => ({ ...d })), 5).map(d => d.i), l.map(d => d.i)); // prettier-ignore
  assert.deepEqual(beds([], 5), []);
});
test('when a house goes, nearly everybody else stays where they are', () => {
  const l = beds(doors, 5),
    q = beds(doors.filter((_, k) => k !== 80), 5); // prettier-ignore
  assert.ok(!q.some(d => d.i === doors[80].i));
  assert.ok(q.filter((d, i) => d.i !== l[i].i).length < 60);
});
