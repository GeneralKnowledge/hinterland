// What a city does with its money (js/opulence.js): great houses round the seat, stones under the feet of people of rank, and mud where nobody pays.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './hooks.mjs';
await import('hinterland/js/map.js');
const { cities } = await import('hinterland/js/cities.js'),
  { Fabric, AGE, area } = await import('hinterland/js/fabric.js'),
  { avenues, noble, riches } = await import('hinterland/js/opulence.js'),
  { Paving, SIDE } = await import('hinterland/js/paving.js'),
  { hartholm: H, meridian: M } = cities,
  RICH = 12, // a world in which Hartholm has done well for a century, and another in which it has not
  POOR = 1;

test('a city is as rich as its last years left it, and only a little richer for a good harvest', () => {
  assert.ok(riches(H, RICH, AGE) > 0.8);
  assert.ok(riches(H, POOR, AGE) < 0.2);
  const v = riches(M, RICH, AGE);
  assert.ok(riches(M, RICH, AGE, 2) > v && riches(M, RICH, AGE, 2) < v + 0.2);
});
test('the ground round the seat is the ruler’s, further out in a rich city, and streets lead there', () => {
  for (const s of [H, M]) {
    const p = s.place('seat'),
      at = v => s.from(p, 0, p.deep / 2 + v);
    assert.equal(noble(s, ...at(2), 0.1), 1);
    assert.ok(noble(s, ...at(25), 1) > noble(s, ...at(25), 0.1));
    assert.equal(noble(s, ...at(90), 1), 0);
    assert.equal(avenues(s).length, 3);
    for (const l of avenues(s)) assert.ok(l.length > 5);
  }
});
test('rich rulers clear houses for great ones, poor rulers do not, and it is kept', () => {
  const f = new Fabric(RICH, H).grow(),
    l = f.s.houses.filter(h => h.grand);
  assert.ok(l.length > 4 && l.length < 14, `${l.length}`);
  for (const h of l) {
    assert.ok(h.mat === 'stone' && h.floors >= 3 && area(h.out) > 70);
    assert.ok(f.noble(...h.mid) > 0.1);
  }
  const g = Fabric.load(copy(f.save()), H);
  assert.deepEqual(g.s.houses.map(h => h.grand ?? 0), f.s.houses.map(h => h.grand ?? 0)); // prettier-ignore
  // one or two are left from better days
  assert.ok(new Fabric(POOR, H).grow().s.houses.filter(h => h.grand).length < 4);
});
test('in the game itself nothing is cleared that the chest cannot pay for', () => {
  const go = pay => {
    const f = new Fabric(RICH, H).grow(),
      had = new Set(f.s.houses.map(h => h.id));
    // room for more of them
    for (const h of f.s.houses) h.grand = 0;
    f.advance(1);
    f.pay = pay;
    f.advance(2600);
    return f.s.houses.filter(h => h.grand && !had.has(h.id)).length;
  };
  let paid = 0;
  assert.equal(go(() => false), 0); // prettier-ignore
  assert.ok(go(n => ((paid += n), true)) > 0);
  assert.ok(paid > 15);
});
test('stones before the castle and mud in the back lanes, more stones in a rich city, and feet leave their mark', () => {
  const f = { [RICH]: new Fabric(RICH, H).grow(), [POOR]: new Fabric(POOR, H).grow() },
    look = seed => {
      const p = new Paving([M, H], { seed, of: i => i && { fabric: f[seed] } });
      while (!H.feet) p.update(seed, 1e9);
      p.update(seed, 1e9);
      const { data, width: N } = p.picture.image,
        at = (x, z) => ((N + Math.floor((z / SIDE + 0.5) * N)) * N + Math.floor((x / SIDE + 0.5) * N)) * 4;
      let paved = 0,
        all = 0;
      for (const w of [...H.plan.ways, ...H.fill.alleys])
        for (const q of w.pts) if (H.plan.inside(...q, 4)) (all++, (paved += data[at(...q)] > 127));
      const s = H.place('seat'),
        [r, , , a] = data.slice(at(...H.from(s, 3, s.deep / 2 + 1)));
      return { paved: paved / all, r, a, worn: H.feet.worn(...H.gates[0].at(-12)), alleys: H.fill.alleys.filter(w => data[at(...w.pts.at(-1))] > 127).length }; // prettier-ignore
    },
    rich = look(RICH),
    poor = look(POOR);
  for (const v of [rich, poor]) {
    assert.ok(v.r > 160 && v.a > 130, 'the ruler walks on dressed stones');
    assert.ok(v.worn > 0.5, 'the way through the gate is worn');
  }
  assert.ok(rich.paved > poor.paved + 0.1, `${rich.paved} ${poor.paved}`);
  assert.ok(rich.paved < 0.85, 'nobody pays for every back lane');
});
