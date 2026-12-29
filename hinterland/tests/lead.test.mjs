// Loops that go on without a pause, as cheaply as they can be had: base/lead.js.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Lead, Tap } = await import('base/lead.js');

const param = (value = 0) => ({ value, asked: [], automationRate: 'a-rate', setTargetAtTime(...a) { this.asked.push(a); } }); // prettier-ignore
const node = () => ({ gain: param(), on: 0, connect() { this.on++; }, disconnect() { this.on--; } }); // prettier-ignore

test('what is moved every frame is only asked for when it has changed, and once every 128 dots will do', () => {
  const p = param(400),
    l = new Lead(p);
  assert.equal(p.automationRate, 'k-rate');
  for (let i = 0; i < 60; i++) l.setTargetAtTime(500, i / 60, 0.4);
  assert.equal(p.asked.length, 1);
  l.setTargetAtTime(501, 2, 0.4); // nobody hears that
  l.setTargetAtTime(520, 2.1, 0.4);
  assert.deepEqual(p.asked.map(a => a[0]), [500, 520]); // prettier-ignore
});
test('a loop is connected as long as it can be heard, and falls silent before it is let go', () => {
  const n = node(),
    t = new Tap(n, {});
  t.setTargetAtTime(0, 0, 0.5);
  assert.equal(n.on, 0);
  t.setTargetAtTime(0.3, 1, 0.5);
  assert.equal(n.on, 1);
  t.setTargetAtTime(0, 2, 0.5);
  t.setTargetAtTime(0, 5, 0.5);
  assert.equal(n.on, 1); // still dying away
  t.setTargetAtTime(0, 7, 0.5);
  assert.equal(n.on, 0);
  t.setTargetAtTime(0.2, 8, 0.5);
  assert.equal(n.on, 1);
  assert.equal(n.gain.asked.at(-1)[0], 0.2);
});
test('whoever begins to fall silent just after being asked for something is still let go', () => {
  const n = node(),
    t = new Tap(n, {});
  t.setTargetAtTime(0.3, 1, 0.1);
  for (let i = 1; i < 200; i++) t.setTargetAtTime(0, 1 + i / 60, 0.1);
  assert.equal(n.on, 0);
});
