// The houses of the two cities as they grow over their plans (js/fabric.js), without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
await import('hinterland/js/map.js');
const { cities } = await import('hinterland/js/cities.js'),
  { Fabric, apart, area, narrow, sides } = await import('hinterland/js/fabric.js'),
  sites = [cities.meridian, cities.hartholm],
  grow = (seed, i = 0) => new Fabric(seed, sites[i]).grow();

const sound = f => {
  const l = f.s.houses;
  for (const h of l) {
    assert.ok(area(h.out) > 4, 'a house has room in it');
    assert.ok(narrow(h.out) > 1.5, 'no house is a sliver');
    for (const n of l)
      if (n.id < h.id) assert.ok(apart(h.out, n.out, 0.06), 'no two houses stand in one another');
    if (h.kind !== 'shed')
      for (const [x, z] of h.out) assert.ok(f.site.outside(x, z) < 1, 'a house stands outside the city');
    for (const w of f.lines)
      // (a hand’s breadth where two pieces of a way meet)
      for (const s of w.strips) assert.ok(apart(h.out, s, 0.25), `a ${w.kind} is blocked`);
    for (const k of f.kept) assert.ok(apart(h.out, k, 0.25), 'a great building or the water is built over');
    assert.equal(f.near(h).length, sides(h.out).length);
  }
  for (const d of f.doors()) assert.equal(wrong(d), null);
  assert.ok(l.filter(h => f.top(h)?.how === 'stair').length > 5, 'some have a stair outside');
};
test('a quarter grows: houses keep off each other and off the streets', () => {
  for (const [seed, i] of [[1, 0], [2, 1], [3, 0], [5, 1]]) {
    const f = grow(seed, i);
    assert.ok(f.dwellings() > 420 && f.dwellings() < 900, `${f.dwellings()} homes`);
    sound(f);
  } // prettier-ignore
});
test('the same world has the same quarter, another world another one', () => {
  const a = JSON.stringify(grow(4).save());
  assert.equal(a, JSON.stringify(grow(4).save()));
  assert.notEqual(a, JSON.stringify(grow(6).save()));
});
test('it goes on: days one by one or all at once, saved or not, come to the same', () => {
  const a = grow(9),
    b = grow(9);
  a.advance(1000);
  b.advance(1000);
  const whole = JSON.stringify(a.save()).length;
  a.advance(1300);
  for (let d = 1001; d <= 1150; d++) b.advance(d);
  const c = Fabric.load(copy(b.save()), sites[0]);
  c.advance(1300);
  assert.deepEqual(copy(c.save()), copy(a.save()));
  assert.ok(whole < 160000, `${whole} characters`);
  assert.ok(a.log.some(e => e.day > 1000 && e.kind.startsWith('built')));
  sound(a);
});
test('a fire takes neighbours, and the ground is built on again', () => {
  const f = grow(4, 1);
  f.advance(500);
  const h = f.s.houses.find(h => h.kind === 'house' && h.floors > 1 && h.state === 'stands'),
    before = f.doors().length;
  f.burn(h, 'a test');
  assert.equal(h.state, 'burnt');
  assert.ok(f.doors().length < before);
  assert.ok(f.open().length);
  const spots = f.s.houses.filter(h => h.state === 'burnt').map(h => h.mid);
  f.advance(500 + 96 * 30);
  assert.ok(
    f.s.houses.some(
      n => n.since > f.s.began && spots.some(p => Math.hypot(n.mid[0] - p[0], n.mid[1] - p[1]) < 9),
    ),
    'somebody has built there',
  );
});
test('the lives of people change their houses, and it is written down why', () => {
  const f = grow(5);
  f.advance(500);
  const house = f.s.houses.filter(h => h.kind === 'house' && h.state === 'stands'),
    full = house.find(h => h.floors < 3 && h.size > 30 && !h.up),
    empty = house.find(h => h !== full);
  f.advance(700, id =>
    id === full.id
      ? { name: 'Ros', heads: 8, rich: 0.4 }
      : id === empty.id
        ? { name: 'Per', left: 'debts' }
        : null,
  );
  const said = w => f.log.find(e => e.by === w);
  assert.equal(said('Per')?.kind, 'left');
  assert.equal(said('Ros')?.because, 'too many for the house');
  sound(f);
});

test('a house on top of another has a way up to it, and nobody builds across that', () => {
  for (const i of [0, 1]) {
    const f = grow(4, i);
    f.advance(300);
    const up = f.doors().filter(d => d.up);
    assert.ok(up.length > 12, `${up.length} homes on roofs`);
    for (const { up: t } of up) assert.ok(t.how === 'stair' || t.how === 'landing', t.how);
    sound(f);
  }
});
