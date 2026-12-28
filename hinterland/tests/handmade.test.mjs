// What makes things look handmade must not make them wrong: the same each time, bumped into where they are seen, and nowhere a hole in the numbers.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Mason, within } = await import('base/blocks.js'),
  { patch, ODD } = await import('base/patches.js'),
  { church, place, CHURCH } = await import('base/graves.js'),
  { put } = await import('base/goods.js'),
  { crooked, rough, fence, FENCES, rick, TRINKETS, trinket } = await import('base/handmade.js'),
  { house, cart, WOOD } = await import('base/homes.js');

const plot = seed => ({ x: 20, z: -9, yaw: 1.1, w: 5.6, d: 4.4, h: 2.2, seed }),
  drawn = make => {
    const b = new Mason(0.3);
    make(b);
    return b;
  },
  sound = b => {
    assert.ok(b.p.length > 0);
    for (const l of [b.p, b.n, b.f, b.m]) assert.ok(l.every(Number.isFinite));
    assert.equal(b.p.length % 9, 0);
    assert.equal(b.p.length / 3, b.m.length / 4);
    for (const s of b.solids) assert.ok([...s.lo, ...s.hi, ...s.planes.flat()].every(Number.isFinite));
  };

test('a house is the same each time one comes back, and no two are alike', () => {
  const one = drawn(b => house(b, plot(0.31), {})),
    again = drawn(b => house(b, plot(0.31), {})),
    other = drawn(b => house(b, plot(0.32), {}));
  sound(one);
  assert.deepEqual(one.p, again.p);
  assert.notDeepEqual(one.p, other.p);
});
test('houses of every age and purse, standing, left and burnt, are sound', () => {
  for (let i = 0; i < 40; i++)
    for (const o of [
      { years: 0, means: 1, dye: 3 },
      { years: 1, means: 0 },
      { gone: 0.5 },
      { gone: 0.95 },
      { burnt: true },
    ])
      sound(drawn(b => house(b, plot(i / 40), o)));
});
test('a house keeps to its plot: its walls lean by a hand, not by a step', () => {
  for (let i = 0; i < 40; i++) {
    const b = drawn(b => house(b, { ...plot(i / 40), x: 0, z: 0, yaw: 0 }, { years: 1, means: 0 }));
    for (const s of b.solids)
      assert.ok(
        s.lo[0] > -3.15 && s.hi[0] < 3.15 && s.lo[2] > -2.55 && s.hi[2] < 2.55,
        JSON.stringify([s.lo, s.hi]),
      );
  }
});
test('one bumps into a fence where it stands and walks through where it is open', () => {
  for (const kind of FENCES) {
    const b = drawn(b => fence(b, [[0, 0], [11, 0]], x => x * 0.1, { kind, seed: 0.4, years: 1, means: 0, gap: (i, k) => k === 2 })); // prettier-ignore
    sound(b);
    assert.equal(b.solids.length, 4);
    for (const s of b.solids) assert.ok(s.hi[1] - s.lo[1] > 0.9 && (s.hi[0] < 5 || s.lo[0] > 6), kind);
  }
});
test('thin things and the rest are everything, once', () => {
  const b = drawn(b => house(b, plot(0.6), { years: 1, means: 0 })),
    n = s => b.geometry(s).attributes.position.count;
  assert.ok(n(true) > 0 && n(false) > 0);
  assert.equal(n(true) + n(false), n());
});
test('bends work through a frame inside a frame, and are over afterwards', () => {
  const b = new Mason(0.3),
    o = put(put(b, 5, 0, 5, 0.7), 1, 0, 2, 0.4),
    got = crooked(o, { seed: 0.2 }, q => {
      q.block(0, 0, 0, 1, 2, 1, { mat: WOOD });
      return 'door';
    });
  assert.equal(got, 'door');
  assert.ok(!b.bent && !b.slips);
  const at = b.solids[0],
    [X, Z] = [5 + Math.cos(0.7) + 2 * Math.sin(0.7), 5 - Math.sin(0.7) + 2 * Math.cos(0.7)];
  assert.ok(Math.abs((at.lo[0] + at.hi[0]) / 2 - X) < 0.15 && Math.abs((at.lo[2] + at.hi[2]) / 2 - Z) < 0.15);
});
test('carts, ricks and keepsakes are sound', () => {
  sound(drawn(b => cart(b, 0, 0, 0, 0.4, { load: 4, seed: 0.7 })));
  sound(drawn(b => cart(b, 0, 0, 0, 0.4, { broken: true })));
  sound(drawn(b => rick(b, 0, 0, 0, 1.5, 2, 0.1)));
  sound(drawn(b => rough(b, 0.2, q => q.block(0, 0, 0, 1, 1, 1, { mat: WOOD }))));
  for (const name in TRINKETS)
    for (const s of [0.1, 0.5, 0.9]) sound(drawn(b => trinket(b, name, 0, 0, 0, 0, s)));
});
test('whatever shuts a gap fills it, stays inside it, and is the same each time', () => {
  for (const what of Object.keys(ODD))
    for (let i = 0; i < 12; i++) {
      const make = b => patch(b, 0, 0, 0, 2.1, 1.05, i / 12, { what }),
        b = drawn(make);
      sound(b);
      assert.deepEqual(b.p, drawn(make).p);
      assert.equal(b.solids.length, 0, 'the fence itself is what one bumps into');
      const x = b.p.filter((_, j) => j % 3 === 0),
        y = b.p.filter((_, j) => j % 3 === 1);
      assert.ok(
        Math.min(...x) > -1.5 && Math.max(...x) < 1.5 && Math.min(...x) < -0.8 && Math.max(...x) > 0.8,
        what,
      );
      assert.ok(Math.max(...y) > 0.75 && Math.max(...y) < 1.6, `${what} ${Math.max(...y)}`);
    }
});
test('an old poor fence is mended with odd things, a new one is not, and one still walks through where it is open', () => {
  const at = (years, odd) => drawn(b => fence(b, [[0, 0], [66, 0]], () => 0, { kind: 'rails', seed: 0.3, years, means: 0, odd, gap: (i, k) => k === 2 })); // prettier-ignore
  assert.notDeepEqual(at(1).p, at(1, 0).p);
  assert.deepEqual(at(0).p, at(0, 0).p);
  assert.deepEqual(at(1).solids.length, at(1, 0).solids.length);
});

test('a church leans more the longer nobody mends it, and one can always walk in and sit down', () => {
  const solids = (cared, k) => {
    const b = new Mason(0.4);
    church(b, { cared, k });
    assert.ok(b.p.every(Number.isFinite));
    return b.solids;
  };
  const d = { x: 0, y: 0, z: 0, yaw: 0 };
  for (let k = 0; k < 12; k++)
    for (const cared of [0, 0.3, 0.7, 1]) {
      const l = solids(cared, k);
      // from before the door up the aisle, as wide as somebody is, and up to two metres high
      for (let z = CHURCH.z - 1; z < CHURCH.z + CHURCH.L - 2.4; z += 0.2)
        for (const x of [-0.3, 0, 0.3])
          for (const y of [0.4, 1.2, 1.9])
            assert.ok(!within(l, d, x, y, z), `in the way at ${x}, ${y}, ${z}`);
      for (let n = 0; n < 12; n++) {
        const p = place(n);
        assert.ok(!within(l, d, p.x, 1.2, p.z), `place ${n} is in a wall`);
      }
    }
  const off = cared => {
    // how far the top of the tower stands from over its foot, on average
    let v = 0;
    for (let k = 0; k < 12; k++) {
      const t = solids(cared, k).reduce((a, s) => (s.hi[1] > a.hi[1] ? s : a));
      v += Math.abs(t.lo[0] + t.hi[0]) / 24;
    }
    return v;
  };
  assert.ok(off(0) > 1.5 * off(1) && off(0) < 0.5, `${off(1)} kept, ${off(0)} left alone`);
});
