// Whoever asks about the land asks js/land.js. Only who makes or draws the four old lands may know them by name.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const js = new URL('../js/', import.meta.url),
  // map.js and oasis.js make the ground, the others draw what stands on it. This list may only get shorter.
  KNOWS = [
    'grows.js',
    'habitats.js',
    'land.js',
    'lands.js',
    'map.js',
    'oasis.js',
    'old-desert.js',
    'peoples.js',
    'visit.js',
  ];

test('nobody goes past js/land.js to the four old lands', () => {
  const past = fs
    .readdirSync(js, { recursive: true })
    .filter(
      f =>
        f.endsWith('.js') &&
        /from '((ashlar|weald|valley|desert)\/|[./]*\/lands\.js)/.test(
          fs.readFileSync(new URL(f, js), 'utf8'),
        ),
    );
  assert.deepEqual(
    past.filter(f => !KNOWS.includes(f)),
    [],
  );
});

test('it can be loaded by itself, and first, and answers', async () => {
  const land = await import('hinterland/js/land.js');
  for (const [name, v] of Object.entries(land)) assert.notEqual(v, undefined, name);
  assert.ok(land.shares(land.CITIES[1].x, land.CITIES[1].z)[land.WEALD] > 0.9);
  assert.ok(land.brook(-1800, 2700).d >= 0);
});
