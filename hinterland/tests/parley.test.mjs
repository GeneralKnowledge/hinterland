// What a conversation is made of on the page (base/parley.js): what they say, what can be done at once, and the rest by its name.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { parted, feels } = await import('base/parley.js');

test('a part with a head is only named, one that is open is there from the beginning', () => {
  const act = { act: ['Sit down', () => {}] },
    { says, does, more } = parted([
      { text: 'Good day.', small: '30 years old.', mark: 0.3 },
      act,
      { head: 'Between you', open: true },
      { text: 'You quarrelled.' },
      { head: 'Family' },
      { text: 'Two sons.' },
      { head: 'Nothing in it' },
      { head: 'Trade', asked: 1 },
      { text: 'Eggs.' },
      act,
    ]);
  assert.deepEqual(
    says.map(l => l.text),
    ['Good day.'],
  );
  assert.deepEqual(does, [act, { head: 'Between you', open: true }, { text: 'You quarrelled.' }]);
  assert.deepEqual(more.map(p => [p.head, p.asked, p.lines.length]), [['Family', undefined, 1], ['Trade', 1, 2]]); // prettier-ignore
});
test('a page of words only is all said at once', () => {
  const { says, does, more } = parted([{ text: 'a' }, { text: 'b' }]);
  assert.equal(says.length, 2);
  assert.equal(does.length + more.length, 0);
});
test('how somebody feels is said in words, from hate to gladness', () => {
  const l = [-1, -0.3, 0, 0.4, 1].map(feels);
  assert.equal(new Set(l).size, 5);
  assert.match(l[0], /Cannot stand/);
  assert.match(l[4], /Glad/);
});
