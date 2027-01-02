// The worlds that are kept to begin in (js/worlds.js): each can be opened by this version, and who and what is spoken of in its words is in it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { WORLDS, opened, fitting } = await import('hinterland/js/worlds.js'),
  { VERSION, sound } = await import('hinterland/js/game/state.js'),
  home = new URL('../worlds/', import.meta.url),
  // words that begin a sentence, or belong to no one
  PLAIN = new Set('Until Thirty After Both Yesterday Nineteen Something A An And At All As Before Behind But By Everybody For Four From Half He His Hardly In It Most Nobody No None Not Nothing Now Of On One Only Others She Since Six Some Somebody Ten That The Their Then There They This Those Three To Twice Two What When Whoever Whose With You Birchholt Ashcote Meridian Hartholm Saltwick'.split(' ')); // prettier-ignore

test('every world that is kept has its words, and every file is spoken of', () => {
  assert.deepEqual(fs.readdirSync(home).filter(f => f.endsWith('.json')).sort(), WORLDS.map(w => w.id + '.json').sort()); // prettier-ignore
});
for (const w of WORLDS)
  test(`${w.title} can be opened, and is what is said of it`, async () => {
    const s = await opened(JSON.parse(fs.readFileSync(new URL(w.id + '.json', home)))),
      r = s.worlds.roads;
    assert.ok(fitting(s, VERSION), 'it was kept by another version: look for the worlds again (README, "Worlds with a past")'); // prettier-ignore
    assert.ok(sound(s));
    assert.equal(s.life, null);
    assert.ok(r.nodes[w.at], `${w.at} is a place`);
    const all = JSON.stringify(s),
      lost = [w.about, ...w.tells].join(' ').match(/\b[A-Z][a-z]+/g).filter(n => !PLAIN.has(n) && !all.includes(n)); // prettier-ignore
    assert.deepEqual(lost, [], 'names nobody there has');
  });
