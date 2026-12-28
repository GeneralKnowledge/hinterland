// Paths that wear where feet go, and grow over (base/treads.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Treads, HALF, SHOWS } = await import('base/treads.js');

const walk = (t, day, wander = 0, who = 'you') => {
  for (let u = 0; u <= 60; u += 0.7) t.step(who, u, wander * Math.sin(u / 9), day);
  t.lift(who);
};
const along = (t, day) =>
  Array.from({ length: 50 }, (_, i) => t.at(5 + i, 0, day)).reduce((a, b) => a + b) / 50;

test('once is not a path; a dozen times is, although no two walks are the same', () => {
  const t = new Treads();
  walk(t, 1);
  assert.equal(along(t, 1), 0);
  for (let i = 0; i < 14; i++) walk(t, 1 + i * 0.1, 0.9 * Math.sin(i));
  assert.ok(along(t, 2.5) > 0.4, `${along(t, 2.5)}`);
  assert.equal(t.at(30, 6, 2.5), 0);
});
test('it grows over when nobody comes, and is forgotten in the end', () => {
  const t = new Treads();
  for (let i = 0; i < 14; i++) walk(t, 1);
  const was = along(t, 1);
  assert.ok(along(t, 1 + HALF) < was);
  assert.equal(along(t, 1 + HALF * 4), 0);
  t.changed(1 + HALF * 9);
  assert.equal(t.lines.size + t.points.size + t.tiles.size, 0);
});
test('a way taken every day stays, and grows over from what it was once nobody lives there', () => {
  const t = new Treads();
  t.lay('water', [[0, 0], [30, 0], [60, 4]], 0.8); // prettier-ignore
  assert.ok(along(t, 900) > 0.4);
  t.lay('water', null, 0.8, 900);
  assert.ok(along(t, 901) > 0.4);
  assert.equal(along(t, 900 + HALF * 5), 0);
});
test('what has changed to look at is told once', () => {
  const t = new Treads();
  assert.equal(t.changed(1), null);
  for (let i = 0; i < 5; i++) walk(t, 1);
  assert.ok(t.changed(1).length > 10);
  assert.equal(t.changed(1), null);
});
test('a kept game has the same paths', () => {
  const t = new Treads(),
    u = new Treads();
  for (let i = 0; i < 9; i++) walk(t, 3);
  u.load(JSON.parse(JSON.stringify(t.save(4))));
  assert.ok(Math.abs(along(u, 4) - along(t, 4)) < 0.02);
  u.load();
  assert.equal(u.at(20, 0, 4), 0);
});
test('being carried somewhere leaves no path, and there is a limit to how many there are', () => {
  const t = new Treads();
  t.step('you', 0, 0, 1);
  t.step('you', 500, 0, 1);
  assert.equal(t.lines.size, 0);
  for (let i = 0; i < 90; i++) for (let u = 0; u < 60; u += 1) t.step('c', u, i * 9, 1);
  assert.ok(t.lines.size <= 1000);
  void SHOWS;
});
