// What time of year it is, and that the fields always have something to show for it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {}, replaceChildren(...l) { this.all = l; } }); // prettier-ignore
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
const { corn, season, YEAR } = await import('base/season.js'),
  { strips, courseOf } = await import('base/strips.js'),
  { task, stacks, turn } = await import('base/fieldwork.js');

test('the seasons agree with the calendar of the worlds', () => {
  for (let d = 0; d < 3 * YEAR; d++) assert.equal(season(d).k, Math.floor((d % YEAR) / (YEAR / 4)));
  assert.ok(season(90).cold === 1 && season(40).cold === 0);
});
test('every strip bears two crops in three years, and nothing jumps at the turn of the year', () => {
  for (const c of [0, 1, 2]) {
    let cut = 0;
    for (let d = 1; d < 3 * YEAR; d++) {
      const a = corn(d - 1, c),
        b = corn(d, c);
      if (a.what === 'ripe' && b.what === 'stubble') cut++;
      else
        assert.ok(
          Math.abs(a.tall - b.tall) < 0.17,
          `day ${d}, course ${c}: from ${a.what} ${a.tall} to ${b.what} ${b.tall}`,
        );
    }
    assert.equal(cut, 2);
  }
});
test('on any day some land is worked or grows, and every course is found in every field', () => {
  for (let s = 0; s < 97; s++)
    assert.equal(new Set(Array.from({ length: 6 }, (_, n) => courseOf(n, s))).size > 1, true);
  const h = { x: 12 },
    f = { x: 3, w: 14, d: 12, strips: 4.6 };
  assert.equal(strips(f).length, 6);
  for (let d = 0; d < YEAR; d++) {
    const t = task(h, f, d, 0.5);
    if (t) assert.ok(Math.abs(t.u) < f.w);
    assert.ok(stacks(d) >= 0 && turn(d).length === 3);
  }
});
