// Painted things take the program of buildings with a few lines put in place of others (base/toys.js). A line added there that they have nothing for, and none of them is drawn.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { toyV } = await import('base/toys.js');

test('the program of painted things asks for nothing they do not have', () => {
  assert.doesNotMatch(toyV, /\b(aMat|aFace|vM|vF)\b/);
});
