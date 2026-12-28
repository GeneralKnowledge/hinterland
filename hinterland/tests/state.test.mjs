// What is known about the traveller (js/game/state.js), and games kept by older versions.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
const { fresh, begin, restore, sound, VERSION, STEPS } = await import('hinterland/js/game/state.js'),
  { Keep } = await import('base/keep.js');

const read = s =>
  new Keep({
    id: 'g',
    version: VERSION,
    steps: STEPS,
    sound,
    store: { getItem: () => JSON.stringify(s), setItem() {}, removeItem() {} },
  }).read();
const played = { x: 5, z: 6, T: 3.2, era: 260, seed: 77, played: 900 };

test('there is a step from every version to the next', () => assert.equal(STEPS.length, VERSION));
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
test('games from before saves had a number', () => {
  const s = read({ ...played, sword: 1, task: { node: 'n1', step: 2 } });
  assert.equal(s.sword, 2);
  assert.deepEqual(s.task, [{ node: 'n1', step: 2, kind: 'waiting' }]);
  assert.equal(read({ ...played, axe: 1, sword: 1, task: [] }).sword, 1);
});
test('whoever played before there were lives to choose from is nobody in particular', () =>
  assert.equal(read({ ...played, axe: 1, version: 2 }).life, null));
test('whoever played before there were gardens has the same in their bag, and room for carrots', () =>
  assert.deepEqual(read({ ...played, axe: 1, version: 3, bag: { food: 2, wood: 3, coin: 4 } }).bag, {
    food: 2,
    wood: 3,
    coin: 4,
    goods: {},
  }));
test('whoever had a sword when there was only one still has it', () => {
  const st = restore(fresh(), read({ ...played, axe: 1, sword: 1, version: 1 }));
  assert.deepEqual([st.arms, st.sword, st.dress.cloak], [[2, 1], 1, 'red']);
});
test('what is owned and worn is a list of its own in every game', () => {
  const a = fresh();
  a.arms.push(5);
  a.closet.cloak.push('green');
  assert.deepEqual([fresh().arms, fresh().closet.cloak], [[2], ['red']]);
});
test('a game with a hole in it is not gone on with', () => {
  assert.equal(read({ ...played, x: null }), null);
  assert.equal(read({ ...played, T: 'soon' }), null);
});
