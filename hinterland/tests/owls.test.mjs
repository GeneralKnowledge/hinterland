// Owls in hollow trees and squirrels in theirs (base/owls.js, base/squirrels.js, js/treetops.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
await import('hinterland/js/lands.js');
const { Wild } = await import('base/wild.js'),
  { owlBrood, kits, rooks, herons, heronets } = await import('hinterland/js/treetops.js');
const TREES = [];
for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i || j) TREES.push({ x: i * 5, y: 0, z: j * 5, s: 1, kind: 0 }); // prettier-ignore
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wood = land =>
  new Wild(
    null,
    null,
    {
      h: () => 0,
      dark: () => 0,
      trunks: () => [],
      trees: {
        about: (x, z, r) => TREES.filter(t => Math.hypot(t.x - x, t.z - z) < r),
        trunk: (t, y) => ({ x: t.x, y, z: t.z, r: 0.2 }),
        bough: (t, lo, hi) => {
          const a = Math.random() * 6.28;
          return {
            x: t.x + Math.sin(a) * 1.6,
            y: lo + Math.random() * (hi - lo),
            z: t.z + Math.cos(a) * 1.6,
            way: a,
          };
        },
      },
      ...land,
    },
    { say: (w, b) => land.said?.push(w, b), bodies: { draw(l) { this.l = l; for (const b of l) for (const k of ['x', 'y', 'z', 'yaw', 'tip', 'low', 'look']) assert.ok(Number.isFinite(b[k] ?? 0), `${b.kind} ${b.mood} ${k}`); } } }, // prettier-ignore
  );
const pass = (w, who, secs, speed = 0, each) => {
  for (let i = 0; i < secs * 20; i++) {
    w.update(0.05, typeof who === 'function' ? who(i / 20) : who, speed);
    each?.(w);
  }
};
const hole = o => ({ id: 'h', x: 0, y: 2.7, z: -0.45, yaw: 0, eggs: 0, chicks: 0, size: 0, out: false, flies: false, ...o }); // prettier-ignore

test('the year of a pair of owls: eggs, faces in the hole, on the boughs, on the wing, and alone again', () => {
  for (const k of [0.2, 0.5, 0.9]) {
    const seen = [];
    for (let d = 0; d < 96; d += 0.25) {
      const b = owlBrood(k, 86 + d),
        s = b.eggs ? 'eggs' : !b.chicks ? 'none' : b.flies ? 'flies' : b.out ? 'out' : 'hole';
      if (seen.at(-1) !== s) seen.push(s);
    }
    assert.deepEqual(seen, ['none', 'eggs', 'hole', 'out', 'flies', 'none'], String(k));
  }
  assert.ok([...Array(96)].some((_, d) => kits(0.3, d) !== null));
  assert.equal(kits(0.3, 80), null, 'none in winter');
});
test('crows and herons are at their nests in spring, and no young heron is there without its nest', () => {
  assert.ok(rooks(90) && rooks(5) && !rooks(40) && !rooks(70));
  for (const k of [0, 0.5, 0.99])
    for (let d = 0; d < 96; d++) if (heronets(k, d) !== null) assert.ok(herons(d), `${k} ${d}`);
  assert.ok(heronets(0.5, 10) !== null && heronets(0.5, 60) === null);
});
test('by day the pair dozes by its tree, and she draws back from whoever comes close', () => {
  const w = wood({ holes: () => [hole()] });
  pass(w, { x: 0, z: -20 }, 60);
  const [e] = w.night.pairs.values();
  assert.ok(e.hen.hole && far(e.hen, e.n) < 0.4, 'she sits in the hole');
  assert.ok(!e.cock.hole && e.cock.mood === 'sit' && e.cock.y > 3, 'he sits on a bough');
  const { x, z } = e.hen;
  pass(w, { x: 0, z: -3 }, 3, 1);
  assert.ok(far(e.hen, { x, z }) > 0.2, 'she drew back');
});
test('in the dark they bring what they catch to the owlets, in the hole and out of it', () => {
  for (const o of [{ size: 0.6 }, { size: 0.8, out: true }]) {
    const w = wood({ dark: () => 1, holes: () => [hole({ chicks: 2, ...o })] });
    let fed = 0,
      falls = 0,
      up = 0;
    const [ever, was] = [new Set(), new Map()];
    pass(w, { x: 0, z: -30 }, 900, 0, () => {
      const [e] = w.night.pairs.values();
      for (const c of e?.young ?? []) {
        ever.add(c.mood);
        if (c.gulp > 1.3) fed++;
        if (c.mood === 'fall' && was.get(c) !== 'fall') falls++;
        if (was.get(c) === 'climb' && c.mood === 'fly') up++;
        was.set(c, c.mood);
        assert.ok(far(c, e.n) < 40 && c.y > -0.1 && c.y < 14, `${c.mood} ${c.x} ${c.y} ${c.z}`);
      }
    });
    assert.ok(fed >= 3, `fed ${fed} times`);
    if (o.out) assert.ok(ever.has('fly') && up >= falls - 2, `${[...ever]} ${falls} ${up}`); // both may still be on their way up when it ends
    else assert.deepEqual([...ever], ['sit']);
  }
});
test('the hen comes over whoever stands under her young at night, and stays above their head', () => {
  const said = [],
    w = wood({ said, dark: () => 1, holes: () => [hole({ chicks: 2, size: 0.8, out: true })] }),
    who = { x: 2, y: 0, z: 2 };
  let low = 9;
  pass(w, who, 400, 0, () => {
    for (const b of w.owls) if (far(b, who) < 1.2 && b.mood === 'fly' && b.dives) low = Math.min(low, b.y);
  });
  assert.ok(said.includes('kewick') && said.includes('owlet'));
  assert.ok(low > 1.9 && low < 4, `lowest ${low}`);
});
test('a squirrel sits up when it hears somebody, runs up a tree in sight, and scolds from there', () => {
  let scolds = 0,
    seen = 0;
  for (let k = 0; k < 12; k++) {
    const w = wood({ squirrels: () => 0 }),
      q = w.put('squirrel', 1.5, 0, 2, 0);
    pass(w, { x: 1.5, z: 16 }, 3, 1);
    assert.ok(!q.tree && q.sit > 0.8, 'it sits up');
    pass(
      w,
      t => ({ x: 1.5, z: Math.max(8, 16 - 1.4 * t) }),
      14,
      1,
      () => {
        // on the side of the trunk that is turned to them, and moving
        if (q.tree && q.v > 1 && Math.cos(q.a - Math.atan2(1.5 - q.tree.x, 8 - q.tree.z)) > 0) seen++;
        if (q.scolds) scolds++;
      },
    );
    assert.ok(q.tree && q.up > 2, `${q.mood} ${q.up}`);
  }
  assert.ok(seen > 20, `in sight ${seen}`);
  assert.ok(scolds > 0, 'it scolds');
});
test('one after another round the trunks, over the gaps, and then each alone', () => {
  const w = wood({ squirrels: () => 1, courts: () => 1 });
  let [chases, leaps, apart] = [0, 0, 0];
  pass(w, { x: 0, z: 0 }, 240, 0, () => {
    for (const b of w.squirrels) {
      if (b.after) {
        chases++;
        if (far(b, b.after) > 4) apart++;
      }
      if (b.path && b.seg === 1) leaps++;
    }
  });
  assert.ok(chases > 100 && leaps > 5, `${chases} ${leaps}`);
  assert.ok(apart < chases * 0.1, `${apart} of ${chases} far behind`);
});
test('the young ones play by their drey, and are gone into it when somebody comes', () => {
  const tree = TREES[30],
    o = { id: 'd', tree, up: 7, a: 0, x: tree.x, y: 7, z: tree.z + 0.3, young: 2, size: 0.5 },
    w = wood({ squirrels: () => 0.01, dreys: () => [o] });
  let most = 0;
  pass(w, { x: tree.x, z: tree.z + 24 }, 60, 0, () => (most = Math.max(most, w.squirrels.filter(b => b.kit).length))); // prettier-ignore
  assert.equal(most, 2);
  pass(w, { x: tree.x, z: tree.z + 5 }, 12, 1);
  assert.equal(w.squirrels.filter(b => b.kit).length, 0);
});
