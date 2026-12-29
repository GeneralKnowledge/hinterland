// Which family ruled a city when, and what each of them left in its walls, its castle and its streets (base/ages.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
await import('../js/map.js');
const { ages, ageAt, bare, front } = await import('base/ages.js'),
  { SHAPES, MASONRY, whole, skirt, crest, cap, lid } = await import('base/towers.js'),
  { Mason } = await import('base/blocks.js'),
  { cities } = await import('../js/cities.js'),
  { linesOf, history } = await import('../js/wall.js'),
  { Fabric } = await import('../js/fabric.js'),
  { minster } = await import('../js/monuments.js'),
  { lineage, clanOf } = await import('base/ages.js');

const worlds = Array.from({ length: 60 }, (_, i) => i * 7 + 1),
  walls = worlds.flatMap(k => Object.values(cities).map(s => history(linesOf(s).at(-1), k)));

test('one age follows another without a gap, and the same world always has the same', () => {
  for (const k of worlds)
    for (const id of ['meridian', 'hartholm']) {
      const l = ages(k, id, 320);
      assert.deepEqual(l, ages(k, id, 320));
      assert.equal(l[0].from, 0);
      assert.equal(l.at(-1).to, 320);
      l.forEach((a, i) => i && assert.equal(a.from, l[i - 1].to));
      for (const a of l) assert.ok(a.tower in SHAPES && `old${a.stone}` in MASONRY);
      assert.equal(ageAt(l, 100).from <= 100, true);
    }
  assert.notDeepEqual(ages(5, 'meridian', 320), ages(5, 'hartholm', 320), 'two cities, two histories');
});
test('those who built the cathedral are those who built the walls', () => {
  const s = lineage(12, 'hartholm'),
    m = minster(s, [0, 1], [['A'], ['b']]);
  assert.deepEqual([...new Set(m.reigns.map(r => clanOf(s, r.house)))], ages(12, 'hartholm', 320).map(a => a.clan)); // prettier-ignore
});
test('round towers are the habit of some: many cities have none, few have nothing else', () => {
  const round = walls.map(w => w.towers.filter(t => [...t.shaft, t.coat].some(s => s?.kind === 'round')).length / w.towers.length); // prettier-ignore
  assert.ok(round.filter(v => !v).length > 0.3 * walls.length, `${round.filter(v => !v).length} without`);
  assert.ok(round.filter(v => v > 0.8).length < 0.35 * walls.length, `${round.filter(v => v > 0.8).length} full of them`); // prettier-ignore
});
test('what a tower or a front is made of is what those had who ruled then', () => {
  let mixed = 0,
    fronts = 0;
  for (const w of walls) {
    for (const t of w.towers) {
      for (const s of [...t.shaft, ...(t.coat ? [t.coat] : [])]) assert.ok(w.folk.some(a => a.tower === s.kind && s.style.endsWith(a.stone) && a.from <= s.year), `${s.kind} ${s.style}`); // prettier-ignore
      t.shaft.forEach((s, i) => i && assert.ok(s.to > t.shaft[i - 1].to));
      if (t.shaft.length > 1 || t.coat) mixed++;
    }
    for (const g of w.gates) if (g.front) fronts++;
    for (const p of w.parts) if (p.skin) assert.ok(p.skin.gaps && p.skin.to <= 1);
  }
  assert.ok(mixed > walls.length, `${mixed} towers of more than one age`);
  assert.ok(fronts > walls.length / 4, `${fronts} new fronts before gates`);
});
test('a front never reaches past the wall it hides, and leaves every door open', () => {
  for (let k = 0; k < 40; k++) {
    const r = i => ((k * 7919 + i * 104729) % 9973) / 9973,
      b = new Mason(0.5),
      door = { u: 6, w: 3, y: 1.5, h: 3, door: true };
    front(b, (u, y, out) => [u, y, out], 14, 0, 8, [...bare(14, 8, r, r(1), r(2) < 0.5), door], r, { ...MASONRY.cut1, solid: false }); // prettier-ignore
    assert.ok(b.p.length);
    for (let i = 0; i < b.p.length; i += 9) {
      const [x, y] = [0, 1].map(c => (b.p[i + c] + b.p[i + 3 + c] + b.p[i + 6 + c]) / 3);
      assert.ok(x > -1e-6 && x < 14 + 1e-6 && y > -1e-6 && y < 8 + 1e-6);
      assert.ok(!(Math.abs(x - 6) < 1.4 && y > 0.2 && y < 2.9), `something in the door at ${x}, ${y}`);
    }
  }
});
test('every kind of tower can be drawn', () => {
  for (const kind in SHAPES)
    for (const tip of ['flat', 'slope', 'notch'])
      for (const free of [false, true]) {
        const b = new Mason(0.5),
          l = free ? whole(kind, 3) : SHAPES[kind](3, 6, 1.5);
        skirt(b, l, l, 0, 9, MASONRY.old0);
        lid(b, l, 9, MASONRY.old0);
        crest(b, l, 9, i => (i * 0.37) % 1, { st: MASONRY.cut2, tip, free });
        cap(b, b, l, 9, 1.4, MASONRY.cut2, free);
        assert.ok(b.p.every(Number.isFinite) && b.p.length > 900);
      }
});
test('some of those with money put a new front before an old house, and it is kept', () => {
  for (const s of Object.values(cities)) {
    const f = new Fabric(5, s).grow(),
      l = f.s.houses.filter(h => h.faced && !h.grand), // a great house has its front from the first day
      all = f.s.houses.filter(h => h.kind === 'house').length;
    assert.ok(l.length > 0.04 * all && l.length < 0.4 * all, `${l.length} of ${all}`);
    for (const h of l) assert.ok(h.faced >= h.since + 24 && h.faced <= 320);
    const g = Fabric.load(JSON.parse(JSON.stringify(f.save())), s);
    assert.deepEqual(g.s.houses.map(h => h.faced ?? null), f.s.houses.map(h => h.faced ?? null)); // prettier-ignore
  }
});
