// The quarter that grows (js/fabric.js), without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
const { Fabric, apart, area, narrow, sides, GROUND } = await import('hinterland/js/fabric.js');

const sound = f => {
  const l = f.s.houses;
  for (const h of l) {
    assert.ok(area(h.out) > 4, 'a house has room in it');
    assert.ok(narrow(h.out) > 1.5, 'no house is a sliver');
    for (const n of l)
      if (n.id < h.id) assert.ok(apart(h.out, n.out, 0.06), 'no two houses stand in one another');
    for (const [x, z] of h.out) {
      const r = Math.hypot(x, z);
      for (const R of GROUND.outer.rings)
        assert.ok(Math.abs(r - R) > (R === 186 ? 3.05 : 1.9), `a street is blocked at ${r.toFixed(1)}`);
    }
    for (const w of f.alleys)
      for (const s of w.strips) assert.ok(apart(h.out, s, 0.06) || h.since < f.s.year, 'a path is blocked');
    assert.equal(f.near(h).length, sides(h.out).length);
  }
  for (const d of f.doors()) assert.equal(wrong(d), null);
};
test('a quarter grows: houses keep off each other and off the streets', () => {
  for (const seed of [1, 2, 3, 5, 8, 13]) {
    const f = new Fabric(seed).grow();
    assert.ok(f.dwellings() > 200 && f.dwellings() < 380, `${f.dwellings()} homes`);
    sound(f);
  }
});
test('the same world has the same quarter, another world another one', () => {
  const a = JSON.stringify(new Fabric(4).grow().save());
  assert.equal(a, JSON.stringify(new Fabric(4).grow().save()));
  assert.notEqual(a, JSON.stringify(new Fabric(6).grow().save()));
});
test('it goes on: days one by one or all at once, saved or not, come to the same', () => {
  const a = new Fabric(9).grow(),
    b = new Fabric(9).grow();
  a.advance(1000);
  b.advance(1000);
  const whole = JSON.stringify(a.save()).length;
  a.advance(1300);
  for (let d = 1001; d <= 1150; d++) b.advance(d);
  const c = Fabric.load(copy(b.save()));
  c.advance(1300);
  assert.deepEqual(copy(c.save()), copy(a.save()));
  assert.ok(whole < 100000, `${whole} characters`);
  assert.ok(a.log.some(e => e.day > 1000 && e.kind.startsWith('built')));
  sound(a);
});
test('a fire takes neighbours, and the ground is built on again', () => {
  const f = new Fabric(3).grow();
  f.advance(500);
  const h = f.s.houses.find(h => h.kind === 'house' && h.roof === 'thatch' && h.state === 'stands'),
    before = f.doors().length;
  f.burn(h, 'a test');
  assert.equal(h.state, 'burnt');
  assert.ok(f.doors().length < before);
  assert.ok(f.open().empty.length);
  const spot = h.mid;
  f.advance(500 + 96 * 12);
  assert.ok(
    f.s.houses.some(n => n.since > f.s.began && Math.hypot(n.mid[0] - spot[0], n.mid[1] - spot[1]) < 9),
    'somebody has built there',
  );
});
test('the lives of people change their houses, and it is written down why', () => {
  const f = new Fabric(5).grow();
  f.advance(500);
  const house = f.s.houses.filter(h => h.kind === 'house' && h.state === 'stands'),
    full = house.find(h => h.floors < 3 && h.size > 30),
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

test('ground that is given away later is cleared in an old save, and nothing else changes', () => {
  const f = new Fabric(5, 12, 16);
  f.grow();
  const K = [152.1, 181.5, 4.734, 5.083],
    mids = o => o.s.plots.map(p => p.mid),
    on = ([x, z]) => {
      const r = Math.hypot(x, z),
        a = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
      return r > K[0] && r < K[1] && a > K[2] && a < K[3];
    },
    g = Fabric.load(copy(f.save()), 12, 16, [K]),
    was = f.s.plots.length;
  assert.ok(mids(f).some(on) && !mids(g).some(on));
  assert.ok(g.s.plots.length > was * 0.6);
  assert.ok(g.s.houses.every(h => g.s.plots.some(p => p.id === h.plot)));
  g.advance(200);
  assert.ok(!mids(g).some(on));
});
