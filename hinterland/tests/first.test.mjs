// The first half hour (js/life/first.js, business.js, callers.js, js/game/after.js): who one becomes, who comes to them, and what every answer leads to.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({
  style: {},
  append() {},
  setAttribute() {},
  addEventListener() {},
  replaceChildren() {},
});
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
await import('hinterland/js/lands.js');
const { Village } = await import('hinterland/js/village.js'),
  { Said } = await import('hinterland/js/village/said.js'),
  { Lives } = await import('lives/days.js'),
  { Book } = await import('record/book.js'),
  { check } = await import('record/form.js'),
  { First, choose, dry, begins, ERA } = await import('hinterland/js/life/first.js'),
  { business, callers, carried, kinds } = await import('hinterland/js/life/business.js'),
  { round } = await import('hinterland/js/life/callers.js'),
  { told } = await import('hinterland/js/game/after.js'),
  { free } = await import('hinterland/js/life/villager.js');

const lived = seed => {
  const st = { seed, era: ERA, bag: {} },
    v = new Village({ date: () => ERA + 0.09, st, shell: {}, woods: { people: { list: [] } } }, { world: () => null, awake: () => false }); // prettier-ignore
  while (!v.lives(50));
  return v;
};
const V = [11, 12, 13, 14, 15].map(n => lived(n * 7919));
// The same world once more, with p in the traveller's shoes.
const again = (v, p) => {
  const L = new Lives(new Book(structuredClone(v.b.w)));
  L.rest.you = p;
  L.feasts.late = true;
  return { L, x: { said: new Said(L), t: 0.1, bag: { coin: 30, food: 3 }, kit: {}, s: {}, has: () => false, arm() {}, fish: 'in the water 90 steps north of here' } }; // prettier-ignore
};
const whole = s => assert.ok(!/undefined|null|NaN|\bp\d+\b|\bh\d+\b|\.\.|  /.test(s) && /^[A-Z0-9…]/.test(s) && /[.?!…)a-z’]$/.test(s), s); // prettier-ignore
const coin = (L, x) =>
  Math.round(L.rest.homes.reduce((a, h) => a + (L.b.is(h) ? L.has(h, 'coin') : 0), 0) + x.bag.coin);

test('whoever comes has a reason that is in the record, and every answer goes back into it', () => {
  const seen = {},
    without = () => kinds.filter(k => !seen[k]);
  // three worlds hold most reasons; where more than a few are wanting, others are looked through for them
  for (let n = 11; n < 20 && (n < 14 || without().length > 3); n++) {
    const v = V[n - 11] ?? lived(n * 7919);
    for (const p of free(v.L)) {
      const first = again(v, p),
        l = callers(first.L, p, first.x).slice(0, 8);
      for (const o of l) {
        if ((seen[o.kind] = (seen[o.kind] ?? 0) + 1) > 7) continue;
        for (const s of [o.hail, o.says, o.off]) whole(s);
        assert.ok(o.ways.length >= 2, o.kind);
        o.ways.forEach(([text], i) => {
          const { L, x } = again(v, p),
            same = business(L, p, x).find(q => q.key === o.key),
            was = coin(L, x);
          same.heard?.();
          whole(text);
          whole(same.ways[i][1]());
          assert.equal(coin(L, x), was, `${o.kind}: ${text}`);
          assert.ok(x.bag.coin >= 0 && x.bag.food >= 0);
          check(L.b.w);
          L.step(); // and they live on with it
          if (x.s.word) {
            const ways = carried(L, p, x, x.s.word.r);
            assert.equal(ways.length, 3);
            const [words, say] = ways[i % 3];
            whole(words);
            whole(say());
            assert.equal(x.s.word, null);
            check(L.b.w);
          }
        });
      }
    }
  }
  assert.ok(without().length < 4, `nobody came for: ${without()}`);
});

test('looking for a life finds somebody of the morning of a feast, to whom several people come', async () => {
  const st = {},
    v = new Village({ date: () => ERA + 0.09, st, shell: {}, woods: { people: { list: [] } } }, { world: () => null, awake: () => false }); // prettier-ignore
  let n = 500;
  const o = await new First({ village: v, st, seed: () => (n += 7919), slice: 50, rest: 0 }).done();
  assert.ok(o.calls >= 3 && dry(o.seed) && o.kinds[0] === 'table', JSON.stringify([o.calls, o.kinds]));
  // taken up from what was kept it is the same world, and the same person is the best in it
  const w = new Village({ date: () => ERA + 0.09, st: { seed: o.seed, era: ERA, bag: {} }, shell: {}, woods: { people: { list: [] } } }, { world: () => null, awake: () => false }); // prettier-ignore
  w.load(o.kept);
  while (!w.lives(50));
  assert.equal(choose(w.L, w.said).p, o.p);
  assert.equal(w.L.feasts.today(w.b.place(o.p)), null, 'they have not sat down yet');
  assert.ok(begins(w.L, o.p, w.said).v > 0);
});

test('whoever walks to somebody goes round the houses and arrives', () => {
  const things = [
    { x: 0, z: 0, yaw: 0.4, w: 8, d: 6 },
    { x: 11, z: 2, yaw: 1.2, w: 7, d: 7 },
    { x: 2, z: 10, yaw: 0, w: 9, d: 5 },
  ];
  const inside = (p, k) =>
    things.some(o => {
      const c = Math.cos(o.yaw),
        s = Math.sin(o.yaw),
        [x, z] = [p.x - o.x, p.z - o.z];
      return Math.abs(x * c - z * s) < o.w / 2 - k && Math.abs(x * s + z * c) < o.d / 2 - k;
    });
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const at = k => ({ x: Math.cos(i * k) * (6 + (i % 13)), z: Math.sin(i * k) * (6 + ((i * 7) % 13)) }),
      [a, z] = [at(2.4), at(1.7)];
    if (inside(a, 0) || inside(z, 0)) continue;
    n++;
    let steps = 0;
    for (; Math.hypot(a.x - z.x, a.z - z.z) > 0.3 && steps < 900; steps++) {
      const to = round(a, z, things),
        d = Math.hypot(to.x - a.x, to.z - a.z) || 1,
        go = Math.min(d, 0.15);
      a.x += ((to.x - a.x) / d) * go;
      a.z += ((to.z - a.z) / d) * go;
      assert.ok(!inside(a, 0.3), 'through a wall');
    }
    assert.ok(steps < 900, `never arrives (${i})`);
  }
  assert.ok(n > 100);
});

test('what somebody thought of it can be read by whoever asked', () => {
  const s = told({ title: 'The day after', asks: [{ id: 'a', ask: 'Was it?' }, { id: 'b', ask: 'Not asked?' }], answers: { a: 'Yes', best: ' the boar ', with: 'pad' }, log: [[65, 'Oswig came']], st: { played: 1500, seed: 4 } }); // prettier-ignore
  assert.match(s, /Played 25:00, world 4, pad/);
  assert.match(s, /Was it\? Yes\n.*the boar\n/);
  assert.match(s, /1:05 Oswig came$/);
  assert.ok(!/Not asked|undefined/.test(s));
});
