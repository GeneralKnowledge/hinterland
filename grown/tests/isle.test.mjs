// Hinterland's island: sea all round, and each kind of country on it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { whole } = await import('grown/js/ground.js'),
  { HINTERLAND } = await import('grown/js/presets.js');
test('water all round, forest to the west, dry country to the east', () => {
  const g = whole(2, HINTERLAND, 25),
    { n } = g;
  for (let i = 0; i < n; i++)
    for (const k of [i, i + n * (n - 1), i * n, i * n + n - 1]) assert.ok(g.ocean[k]);
  let west = 0,
    east = 0;
  for (let i = 0; i < n * n; i++)
    if (!g.ocean[i]) i % n < n / 2 ? (west += g.trees[i]) : (east += g.trees[i]);
  assert.ok(west > 2 * east, `${west} against ${east}`);
});
