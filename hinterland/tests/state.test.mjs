// What is known about the traveller (js/game/state.js), and what becomes of games that were kept.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { fresh, begin, restore, sound, VERSION } = await import('hinterland/js/game/state.js'),
  { Keep } = await import('base/keep.js');

const read = s =>
  new Keep({
    id: 'g',
    version: VERSION,
    since: VERSION,
    sound,
    store: { getItem: () => JSON.stringify(s), setItem() {}, removeItem() {} },
  }).read();
const played = { x: 5, z: 6, T: 3.2, era: 260, seed: 77, played: 900 };

test('a game begun again is a new one, but looks at things the same way', () => {
  const st = fresh(),
    { ashlar } = st.taken;
  Object.assign(st, { ...played, sword: 0, back: 11, first: true, fame: { hand: 1 } });
  ashlar.a = 1;
  begin(st, { seed: 9, era: 260 });
  assert.deepEqual({ ...st }, { ...fresh(), back: 11, first: true, seed: 9, era: 260 });
  assert.equal(st.taken.ashlar, ashlar, 'the lands hold on to this list');
});
test('what was kept comes back, and nothing else with it', () => {
  const st = fresh();
  st.fame.hand = 1;
  restore(st, copy({ ...fresh(), ...played, taken: { ashlar: { q: 1 }, weald: {} }, odd: 1, out: true }));
  assert.equal(st.x, 5);
  assert.deepEqual(st.fame, {});
  assert.deepEqual(st.taken, { ashlar: { q: 1 }, weald: {} });
  assert.equal(st.out, false);
  assert.equal('odd' in st, false);
});
test('a game from this land is gone on with, and one from an older land is not', () => {
  assert.equal(read({ ...played, version: VERSION }).x, 5);
  assert.equal(read({ ...played, version: VERSION - 1 }), null);
  assert.equal(read(played), null);
});
test('what is owned and worn is a list of its own in every game', () => {
  const a = fresh();
  a.arms.push(5);
  a.closet.cloak.push('green');
  assert.deepEqual([fresh().arms, fresh().closet.cloak], [[2], ['red']]);
});
test('a game with a hole in it is not gone on with', () => {
  assert.equal(read({ ...played, version: VERSION, x: null }), null);
  assert.equal(read({ ...played, version: VERSION, T: 'soon' }), null);
});
test('armour that is taken off is in the pack, and can be put on again; what is lost is gone from both', async () => {
  const { don, doff, owns, strip } = await import('hinterland/js/wares.js'),
    st = fresh(),
    [HELMET, PLATES] = [16, 32];
  assert.equal(st.spare, 0);
  Object.assign(st, { wear: HELMET | PLATES, coat: { name: 'a coat', soft: 0.7 } });
  doff(st, PLATES);
  assert.deepEqual([st.wear, st.spare, owns(st, PLATES), st.coat.name], [HELMET, PLATES, true, 'a coat']);
  don(st, PLATES);
  assert.deepEqual([st.wear, st.spare], [HELMET | PLATES, 0]);
  don(st, PLATES); // twice is once
  assert.equal(st.wear, HELMET | PLATES);
  doff(st, HELMET);
  strip(st, HELMET | PLATES);
  assert.deepEqual([st.wear, st.spare, owns(st, HELMET | PLATES), st.coat], [0, 0, false, null]);
});
