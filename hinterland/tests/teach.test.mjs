import test from 'node:test';
import assert from 'node:assert/strict';
import { Teach } from '../js/game/teach.js';

const at = (said, has) => {
  const kept = {},
    t = new Teach({ hint: s => said.push(s), has, put: (k, v) => (kept[k] = v) }),
    now = { holds: 'touch', walked: 0, fast: false, offered: null, hunted: false, bow: false, dark: 0, resting: false, still: true }; // prettier-ignore
  return { kept, now, t, run: s => { for (let i = 0; i < s * 10; i++) t.update(0.1, () => now); } }; // prettier-ignore
};

test('what one does already is not explained, and the rest is told once and one at a time', () => {
  const said = [],
    { kept, now, run } = at(said);
  run(1);
  assert.equal(said.length, 0);
  run(3);
  assert.match(said[0], /stick on the left/);
  now.walked = 40;
  now.fast = true;
  run(20);
  assert.equal(said.length, 1, 'somebody who runs is not told how');
  now.offered = 'Talk to Ida';
  run(1);
  assert.match(said[1], /“Talk to Ida”/);
  run(20);
  assert.equal(said.length, 2);
  assert.ok(kept.taught.includes('take'));
});
test('a fight does not wait for its turn, in the words of what is held; on the next day nothing is told twice', () => {
  const said = [],
    a = at(said);
  Object.assign(a.now, { holds: 'pad', still: false, hunted: true });
  a.run(1);
  assert.match(said[0], /left shoulder/);
  const again = [],
    b = at(again, a.kept);
  Object.assign(b.now, { hunted: true });
  b.run(2);
  assert.deepEqual(again, []);
});
test('somebody who goes on with a game is not taught to walk', () => {
  const said = [],
    a = at(said);
  a.t.goesOn();
  a.now.offered = 'Take';
  a.run(60);
  assert.deepEqual(said, []);
});
