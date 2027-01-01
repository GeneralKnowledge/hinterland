// Going in and out by a door (base/doorway.js): the first opens it, the last shuts it, and nobody is suddenly somewhere else.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Doorways } = await import('base/doorway.js'),
  eye = { x: 0, y: 2, z: -6 },
  // out of the house is -z
  door = { id: 'a', x: 0, y: 0, z: 0, yaw: 0, wide: 1, high: 1.9 },
  DT = 1 / 30,
  leaf = d => d.things.find(e => e.thing === 'doorleaf'),
  // how far it stands open, as a part of its width
  open = d => (leaf(d) ? Math.abs(leaf(d).T.X[2]) : 0),
  one = (id, x, z) => ({ id, x, y: 0, z, yaw: 0 });

test('five go in: the door is opened once, stays open for all of them, and is shut behind the last', () => {
  const d = new Doorways(() => door),
    was = new Map();
  let opened = 0,
    shut = true,
    most = 0;
  for (let t = 0; t < 25; t += DT) {
    const l = [];
    for (let i = 0; i < 5; i++) {
      const z = -8 - 1.1 * i + 1.3 * t;
      if (z < -0.5) l.push({ ...one(i, 0, z), low: z > -1.5 ? 1 : undefined });
    }
    d.update(l, t ? DT : 0, eye);
    if (shut && open(d) > 0.05) (opened++, (shut = false));
    if (!open(d)) shut = true;
    most = Math.max(most, l.filter(o => o.touch).length);
    for (const o of l) {
      const w = was.get(o.id);
      if (w) assert(Math.hypot(o.x - w[0], o.z - w[1]) < 0.12, `${o.id} jumps at ${t.toFixed(1)} s`);
      was.set(o.id, [o.x, o.z]);
    }
  }
  assert.equal(opened, 1);
  assert.equal(most, 1, 'one hand on it at a time');
  assert(shut && !d.on.size, 'it is shut in the end');
  for (const [, z] of was.values()) assert(z > 0.3, 'they were seen until they were inside');
});

test('whoever comes out comes through the door and is soon where they ought to be', () => {
  const d = new Doorways(() => door);
  d.update([], DT, eye);
  let first = null,
    last = null;
  for (let t = 0; t < 12; t += DT) {
    const x = Math.min(6, 1.2 * t),
      o = one(1, x, -0.6);
    d.update([o], DT, eye);
    first ??= o.z;
    last = Math.hypot(o.x - x, o.z + 0.6);
  }
  assert(first > 0.3, 'they begin behind the wall');
  assert(last < 0.05);
  assert(!d.on.size);
});

test('nobody uses a door who falls, fights or is far off', () => {
  for (const more of [{ dead: true }, { fray: {} }, { x: 60 }]) {
    const d = new Doorways(() => door);
    d.update([{ ...one(1, 0, -0.6), ...more }], DT, eye);
    d.update([{ ...one(1, 0, -0.6), ...more }], DT, eye);
    d.update([], DT, eye);
    assert(!d.on.size);
  }
});
