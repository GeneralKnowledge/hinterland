// The books of the people in the game (hinterland/js/village.js), whose past is short and who have no nicknames until somebody listens.
import '../../hinterland/tests/hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Library } from '../books.js';
await import('hinterland/js/lands.js');
const { shire } = await import('weald/js/shire.js'),
  { found } = await import('hinterland/js/village/found.js'),
  { Book } = await import('record/book.js'),
  { Lives, YEAR } = await import('lives/days.js');

test('Birchholt and Ashcote have their books too', () => {
  const { set } = shire(-1, 1),
    o = found({ seed: 5, town: set.places['-1,1:2'], village: set.places['-1,1:3'] }),
    L = new Lives(new Book(o.world), o.at);
  L.rest.sway = true;
  for (const k of ['animals', 'tempt', 'faith', 'poor', 'omens', 'company', 'feasts']) L[k].begin();
  for (let d = 0; d < 2 * YEAR; d++) L.step();
  const lib = new Library(L.b.w),
    text = JSON.stringify([lib.shelf.map(b => lib.open(b.id)), lib.picks(), [...lib.S.met].map(p => lib.person(p))]);
  if (process.env.SHOW) console.log(lib.shelf.map(b => `${b.title}, ${b.sub}\n${lib.open(b.id).chapters.map(c => `  ${c.title}: ${c.blocks.map(x => (x.say ?? []).map(y => y.text ?? y).join('')).join(' / ').slice(0, 300)}`).join('\n')}`).join('\n')); // prettier-ignore
  assert.ok(lib.shelf.length > 3);
  assert.doesNotMatch(text, /undefined|NaN/);
});
