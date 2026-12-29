// A day as a list of what somebody does (base/daily.js), and where they are at any hour of it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Day, stage, WALK } = await import('base/daily.js');
const SECS = 2100;

test('they set off when it is time, walk at their pace, and stay until the next thing', () => {
  const d = new Day([0, 0], SECS);
  d.wait(0.1).go([30, 40], 0.05, { act: 'split' }).go([30, 0], 0, { in: true });
  const walk = 50 / WALK / SECS; // as a share of the day
  assert.equal(stage(d.l, 0.05, SECS).k, 0);
  assert.ok(stage(d.l, 0.05, SECS).there);
  const half = stage(d.l, 0.1 + walk / 2, SECS);
  assert.ok(Math.abs(half.u - 0.5) < 1e-9 && Math.abs(half.m - 25) < 1e-9 && !half.there);
  const at = stage(d.l, 0.1 + walk + 0.02, SECS);
  assert.ok(at.there && at.s.act === 'split' && Math.abs(at.since - 0.02 * SECS) < 1e-6);
  assert.equal(stage(d.l, 0.1 + walk + 0.0501, SECS).k, 2, 'and then the next');
  assert.ok(stage(d.l, 0.99, SECS).s.in);
});
test('nobody is ever in two places: from one moment to the next they go no further than they can walk', () => {
  const d = new Day([0, 0], SECS);
  for (let i = 1; i < 12; i++) d.go([20 * Math.sin(i * 2), 25 * Math.cos(i * 3)], 0.004 * (i % 3));
  const at = u => {
    const { s, w, u: f } = stage(d.l, u, SECS);
    return [w.p[0] + (s.p[0] - w.p[0]) * f, w.p[1] + (s.p[1] - w.p[1]) * f];
  };
  for (let u = 0, was = at(0); u < 0.5; u += 1 / SECS) {
    const q = at(u);
    assert.ok(Math.hypot(q[0] - was[0], q[1] - was[1]) < WALK + 1e-6);
    was = q;
  }
});
test('there is time for something only if they can be back before then', () => {
  const d = new Day([0, 0], SECS).wait(0.5),
    way = [[0, 0], [0, 100]]; // prettier-ignore
  assert.ok(d.fits(way, 0.6));
  assert.ok(!d.fits(way, 0.55));
});
