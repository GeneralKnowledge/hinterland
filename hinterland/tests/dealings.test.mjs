// What is bought goes from hand to hand (base/dealings.js): both at the same moment, and what leaves the one is with the other.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Dealings } = await import('base/dealings.js'),
  { USES, Worker } = await import('base/uses.js'),
  { atWork, carrying, TRADES } = await import('base/trades.js'),
  eye = { x: 0, y: 2, z: -6 };
test('a seller and whoever stands before them pay and hand over, now and then', () => {
  const d = new Dealings(o => o.sells),
    seen = new Set();
  let both = 0;
  for (let t = 0; t < 60; t += 1 / 30) {
    const a = { id: 1, x: 0, y: 0, z: 0, yaw: 0, sells: true, act: 'idle-talking' },
      b = { id: 2, x: 0, y: 0, z: -1.5, yaw: 0, act: 'idle-listening' };
    d.update([a, b], 1 / 30, eye);
    seen.add(`${a.act}/${b.act}`);
    if (a.time !== undefined) {
      assert.equal(a.time, b.time);
      both++;
    }
  }
  assert(seen.has('paid/pays'));
  assert([...seen].some(s => /^gives-(\w+)\/takes-\1$/.test(s)));
  assert(both > 100 && both < 1000, `${both}`);
});
test('what is handed over is in one place when it changes hands, however far apart they stand', () => {
  for (const reach of [0.9, 1.16, 1.6, 2]) {
    const at = (name, time) => {
      const w = new Worker(0);
      w.begin(name, 0, { time, reach });
      return w.list.find(q => q.thing === 'crate')?.T.at;
    };
    const g = at('gives-crate', 0.99),
      t = at('takes-crate', 1.01);
    // the taker looks the other way
    const off = Math.hypot(g[0] + t[0], g[1] - t[1], -reach - t[2] - g[2]);
    assert(off < 0.16, `${off.toFixed(2)} m at ${reach}`);
  }
});
test('every trade has movements that are there', () => {
  for (const t of TRADES) for (let r = 0; r < 1; r += 0.05) assert(USES[atWork(t, r)], `${t}: ${atWork(t, r)}`);
  for (const g of ['casks', 'iron', 'hay', 'grain', 'yarn', 'clay', 'staves', 'wood']) assert(USES[carrying(g)]?.walks, g);
});
