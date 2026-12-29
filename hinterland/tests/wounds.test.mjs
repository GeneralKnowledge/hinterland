// What blows and feet leave behind (base/wounds.js, pieces.js, tread.js, frail.js), without anybody to see it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Wounds, severs } = await import('base/wounds.js'),
  { Pieces } = await import('base/pieces.js'),
  { tread } = await import('base/tread.js'),
  { WEAR } = await import('base/crowd.js');

const cut = o => ({
    part: 'arm',
    side: 1,
    square: 1,
    edge: true,
    axis: [0, 1, 0],
    dx: 1,
    dy: 0,
    dz: 0,
    ...o,
  }),
  times = (n, f) => Array.from({ length: n }, f).filter(Boolean).length;

test('only an edge takes anything off, straight across, with a lot behind it, and not through iron', () => {
  assert.ok(times(50, () => severs(cut(), 1.3)) > 45);
  assert.equal(
    times(200, () => severs(cut({ edge: false }), 1.4)),
    0,
  ); // a spear, a mace
  assert.equal(
    times(200, () => severs(cut(), 0.6)),
    0,
  );
  assert.equal(
    times(200, () => severs(cut({ dx: 0, dy: 1 }), 1.4)),
    0,
  ); // along the bone
  assert.equal(
    times(200, () => severs(cut(), 1.4, WEAR.plates)),
    0,
  );
  assert.equal(severs(cut({ part: 'neck' }), 1.4).what, 'head');
  assert.equal(severs(cut({ part: 'chest' }), 1.4), null);
});
test('small wounds pass, bad ones leave something for life', () => {
  const w = new Wounds(),
    p = {};
  w.add(p, 'legL', 0.15);
  w.add(p, 'armR', 0.9);
  assert.ok(Math.abs(w.now(p).frail.legL - 0.15) < 1e-6);
  w.day = 40;
  assert.ok(!w.now(p).frail.legL);
  assert.ok(w.now(p).frail.armR > 0.15 && w.now(p).frail.armR < 0.4);
  w.lose(p, { what: 'arm', side: -1, low: true });
  w.lose(p, { what: 'arm', side: -1, low: false });
  assert.equal(w.now(p).lost.length, 1);
  assert.equal(w.now(p).lost[0].low, false);
});
test('what is struck off goes the way of the blade, bounces and comes to lie on the ground', () => {
  for (const [dx, dy, kind] of [
    [1, 0, 'arm'],
    [-1, 0, 'head'],
    [0, 1, 'arm'],
  ]) {
    const P = new Pieces(),
      o = P.sever({ yaw: 0 }, { what: kind, side: 1 }, { x: 0, y: 1.3, z: 0, dx, dy, dz: 0, fast: 20 });
    let top = 0;
    for (let t = 0; t < 8; t += 1 / 60) {
      P.update(
        1 / 60,
        () => 0,
        x => Math.abs(x) > 3,
        [],
      );
      top = Math.max(top, o.y);
      assert.ok(o.y > 0 && Math.abs(o.x) < 3.01 && o.q.every(Number.isFinite));
    }
    if (dx) assert.ok(Math.sign(o.x) === dx || Math.abs(o.x) < 0.5 || kind === 'head');
    if (dy) assert.ok(top > 2.5, 'an upward cut sends it up: ' + top);
    assert.ok(o.y < 0.15, kind + ' lies at ' + o.y);
  }
});
test('most who are trodden on get up again; under many feet, face down in the mud, they do not', () => {
  const under = (n, secs, wet, prone) => {
    const q = { x: 0, z: 0, yaw: 0, side: 0 },
      feet = Array.from({ length: n }, (_, i) => ({ x: 0, z: 0.3 + (i * 1.2) / n, vx: 2.5, vz: 0, side: 1 }));
    let harm = 0;
    for (let t = 0; t < secs; t += 0.05)
      if (tread(q, feet, 0.05, { wet, prone, what: n => (harm += n) }) === 'smothered') return 'dead';
    return harm;
  };
  for (let i = 0; i < 20; i++) assert.ok(under(1, 2, 0, false) < 0.6);
  assert.equal(under(5, 30, 1, true), 'dead');
});
