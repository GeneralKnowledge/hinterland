import './hooks.mjs';
import test from 'node:test';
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
const { hues, shown, tinted, darkened, found } = await import('base/hues.js');
await import('hinterland/js/lands.js');
const { shire } = await import('weald/js/shire.js');
const { World, YEAR } = await import('base/world.js');
const { Thousand, homes, jobOf } = await import('hinterland/js/thousand.js');

const mean = l => l.reduce((n, v) => n + v, 0) / l.length,
  spread = l => Math.sqrt(mean(l.map(v => (v - mean(l)) ** 2))),
  N = 8000,
  people = o => Array.from({ length: N }, (_, i) => hues(i + 1, [], o)),
  part = (l, f) => l.map(shown).filter(f).length / l.length;

test('a people keeps to shades close together, and the desert is darker than the forest', () => {
  const [wood, sand] = [0, 1].map(sun => people({ sun, folk: 'a' })),
    skin = l => l.map(v => shown(v).skin);
  assert.ok(spread(skin(wood)) > 1 && spread(skin(wood)) < 2, `${spread(skin(wood))}`);
  assert.ok(mean(skin(sand)) - mean(skin(wood)) > 3);
  assert.ok(part(wood, q => q.red) > 0.005 && part(wood, q => q.red) < 0.12);
  assert.ok(part(sand, q => q.red) < 0.01);
  assert.ok(part(wood, q => q.hair <= 2) > 0.01 && part(wood, q => q.hair <= 2) < 0.2);
});
test('children stand between their parents, and brothers and sisters are more alike than strangers', () => {
  const l = people({ sun: 0.5 }),
    at = v => shown(v).skin,
    kids = Array.from({ length: N / 2 }, (_, i) =>
      [1, 2].map(n => hues(n * 1e5 + i, [l[2 * i], l[2 * i + 1]])),
    );
  const off = mean(kids.map(([a], i) => Math.abs(at(a) - (at(l[2 * i]) + at(l[2 * i + 1])) / 2))),
    apart = f => mean(kids.map((k, i) => Math.abs(at(k[0]) - at(f(k, i)))));
  assert.ok(off < 1.3, `${off}`);
  assert.ok(apart(k => k[1]) < 0.85 * apart((_, i) => kids[(i + 7) % kids.length][1]));
  // two pale ones have no dark child, and two red heads none that is not
  const red = l.filter(v => shown(v).red).slice(0, 2);
  for (let i = 0; i < 50; i++) assert.ok(shown(hues(i, red)).red);
});
test('red hair skips a generation and comes back', () => {
  const red = 0xfff | (0xfff << 12),
    none = 0;
  const kids = Array.from({ length: 400 }, (_, i) => hues(i, [red, none]));
  assert.ok(kids.every(v => !shown(v).red && !shown(v).blue));
  const grand = Array.from({ length: 2000 }, (_, i) =>
    hues(1000 + i, [kids[i % 400], kids[(i * 7 + 1) % 400]]),
  );
  assert.ok(Math.abs(part(grand, q => q.red) - 0.25) < 0.05, `${part(grand, q => q.red)}`);
});
test('a people stays as it is through the generations', () => {
  let l = people({});
  const was = l.map(v => shown(v).skin);
  for (let g = 0; g < 8; g++)
    l = l.map((_, i) => hues(1e5 * (g + 1) + i, [l[i], l[(i * (7 + 6 * g) + 311 * g + 3) % N]]));
  const now = l.map(v => shown(v).skin);
  assert.ok(Math.abs(mean(now) - mean(was)) < 0.25 && Math.abs(spread(now) - spread(was)) < 0.25);
});
test('what goes to the graphics card keeps every colour apart, also rounded, and the dead go dark', () => {
  for (const v of [0, 0xffffff, 0x123456, 0xabcdef, 0x800800])
    for (const tone of [0, 0.4, 0.99999]) {
      const t = Math.fround(+tinted(tone, v).toFixed(3)),
        c = Math.floor(t) - 1,
        q = shown(v);
      assert.deepEqual([c % 16, (c >> 4) % 16, (c >> 8) % 2, c >> 9], [q.skin, q.hair, +q.red, +q.blue]);
      assert.ok(Math.abs((t % 1) - tone) < 0.003);
      const d = Math.floor(darkened(t, 1)) - 1;
      assert.equal(d % 16, Math.max(q.skin, 11));
      assert.equal(d >> 4, c >> 4);
    }
  assert.equal(tinted(0.3), 0.3);
  const p = { id: 5, name: 'A' };
  assert.equal(
    found(p, () => 0),
    found(p, () => 1),
  ); // once and for all
});
test('whoever is born in a village has the blood of both, and it is kept', () => {
  const w = new World(shire(-1, 1).set, 4, null, 0);
  w.advance(4 * YEAR);
  const all = Object.values(w.s.people),
    kids = all.filter(p => p.parents.length === 2 && p.parents.every(i => w.s.people[i]));
  assert.ok(kids.length > 3);
  for (const p of kids) {
    const at = Math.floor(w.s.seed * 7919) % 1e6;
    assert.equal(p.hues, hues(p.id, p.parents.map(i => w.s.people[i].hues), { salt: at })); // prettier-ignore
  }
  assert.ok(all.every(p => Number.isInteger(p.hues)));
});
test('in a city a child takes after the two it lives with, and whoever comes by the road stays as they are', () => {
  const T = new Thousand({ name: 'x', trade: () => null, called: () => 'A' }),
    f = homes(0).list.find(h => h.kind !== 'orphans' && h.folk.some(i => jobOf(i) === 'child')),
    kid = f.folk.find(i => jobOf(i) === 'child'),
    [a, b] = f.folk.slice(0, 2).map(i => T.hues(i));
  const has = (h, s) => [h >> 12, h & 4095].reduce((n, v) => n | v, 0) & s;
  const k = T.hues(kid);
  assert.equal(has(a, k >> 12), k >> 12); // every dark place of a strand is in the parent it came from
  assert.equal(has(b, k & 4095), k & 4095);
  const p = T.houses.comes({ name: 'B', age: 30, sex: 0, hues: 77 }, 1);
  T.moves(p, 700);
  assert.equal(T.hues(700), 77);
});
