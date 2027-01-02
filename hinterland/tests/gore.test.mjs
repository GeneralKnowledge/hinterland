// What a blow opens, what blood does, and how it goes on with a wound (base/gore.js, wounds.js, frail.js), without anybody to see it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Gore, opens, ON, WIDE, write } = await import('base/gore.js'),
  { through, adds, hangs, beyond } = await import('base/partway.js'),
  { PART, PARTS } = await import('base/moves.js'),
  { severs, Wounds } = await import('base/wounds.js'),
  { strong } = await import('base/frail.js'),
  { WEAR } = await import('base/crowd.js');
const edge = o => ({ part: 'chest', edge: true, square: 1, side: 1, ...o }),
  down = [0.1, -0.95, 0.1],
  share = (n, f) => Array.from({ length: n }, f).filter(Boolean).length / n;

test('a blow straight down opens a bare shoulder, not one under plates, and not a spear or a slap', () => {
  const at = [0.12, 1.42, -0.05];
  assert.equal(opens(edge(), at, down, 1.1, 0), 'shoulder');
  assert.equal(opens(edge(), at, down, 1.1, WEAR.plates), null);
  assert.equal(opens(edge({ edge: false }), at, down, 1.1, 0), null);
  assert.equal(opens(edge(), at, [0.95, -0.1, 0.1], 1.1, 0), null, 'across is a gash');
  assert.equal(opens(edge(), at, down, 0.3, 0), null, 'nothing behind it');
  assert.equal(opens(edge({ part: 'head' }), [0, 1.75, 0], down, 1.1, 0), 'skull');
  assert.equal(opens(edge({ part: 'head' }), [0, 1.75, 0], down, 1.1, WEAR.helmet), null);
  assert.equal(opens(edge({ part: 'belly' }), [0, 1.05, -0.11], [1, -0.1, 0], 1, 0), 'belly');
});
test('whoever stands beside it gets some, whoever stands far off gets none, and it builds up and goes away', () => {
  const G = new Gore(),
    a = { id: 1, p: {}, x: 0, y: 0, z: 0, yaw: 0, tall: 1 },
    b = { id: 2, p: {}, x: 0.9, y: 0, z: 0, yaw: 1.5, tall: 1 },
    c = { id: 3, p: {}, x: 6, y: 0, z: 0, yaw: 0, tall: 1 },
    all = p => G.get(p)?.on.reduce((n, v) => n + v, 0) ?? 0;
  G.flies([a, b, c], [0.2, 1.3, 0], [1, 0, 0], 0.5, { by: a, of: null });
  const once = all(b.p);
  assert.ok(once > 0 && all(a.p) > 0 && all(c.p) === 0);
  for (let i = 0; i < 8; i++) G.flies([a, b, c], [0.2, 1.3, 0], [1, 0, 0], 0.5, { by: a, of: null });
  assert.ok(all(b.p) > 2 * once);
  assert.ok(G.get(b.p).on.every(v => v >= 0 && v <= 1));
  const full = all(b.p);
  G.update(0.03, [b], { days: 1, up: () => 0 });
  assert.ok(all(b.p) < 0.7 * full);
  G.washes(b.p);
  assert.equal(all(b.p), 0);
});
test('never more cuts than can be drawn, and whatever is written for the card is a number', () => {
  const G = new Gore(),
    p = {},
    row = new Float32Array(WIDE * 4);
  for (let i = 0; i < 30; i++)
    G.struck(p, edge({ part: i % 2 ? 'belly' : 'arm' }), { at: [i % 2 ? 0.02 * i - 0.2 : 0.224, 1.05, -0.1], way: [Math.sin(i), Math.cos(i), 0], n: 0.02 * i, deep: i === 9 ? 'belly' : null }); // prettier-ignore
  assert.ok(G.get(p).cuts.length <= 5);
  G.shows(p, [{ key: 'armR', deep: 0.5, worst: 0.5, how: 'cut', care: 0.6, fest: 0.3 }, { key: 'belly', deep: 0.6, worst: 0.6, how: 'cut', care: 0.6, fest: 0 }]); // prettier-ignore
  assert.equal(G.get(p).cuts.filter(c => c.kind === 'bound').length, 2);
  assert.equal(G.get(p).guts, 0);
  assert.ok(write(row, 0, G.get(p)) && row.every(Number.isFinite));
  assert.ok(G.get(p).on[ON.belly] > 0, 'the blood on the shirt is still there');
});
// One wound of one of many, for forty days; skill: of whoever sees to it on the first day.
let who = 0;
const lives = (key, deep, skill) => {
  const w = new Wounds(),
    id = ++who, // luck goes by who it is and by the day
    s = {};
  let dead = false;
  w.keeps(s, p => p.id);
  w.add({ id }, key, deep, 'cut');
  for (let t = 0.5; t < 40; t += 0.5) {
    w.day = t;
    if (t === 1 && skill) w.tends(id, skill);
    w.passes(() => (dead = true));
  }
  return !dead;
};
test('the worse the wound the fewer live, and more of them with a barber than without', () => {
  const n = 300,
    scratch = share(n, () => lives('armL', 0.3)),
    arm = share(n, () => lives('armL', 0.95)),
    belly = share(n, () => lives('belly', 0.95)),
    sewn = share(n, () => lives('belly', 0.95, 0.7)),
    well = share(n, () => lives('armL', 0.8, 0.7));
  assert.equal(scratch, 1);
  assert.ok(arm > 0.35 && arm < 0.75, `arm ${arm}`);
  assert.ok(belly < 0.35 && belly > 0.02, `belly ${belly}`);
  assert.ok(sewn > belly + 0.2 && sewn < 0.9, `sewn ${sewn}`);
  assert.ok(well > 0.95);
});
test('an arm that has gone bad comes off under a barber, and not at home', () => {
  let off = 0;
  for (let i = 0; i < 200; i++) {
    const w = new Wounds(),
      s = {};
    w.keeps(s, p => p.id);
    w.add({ id: i }, 'armR', 0.95, 'cut');
    for (w.day = 0.25; w.day < 12 && s.of[i].list[0].fest < 0.6; w.day += 0.25) w.passes();
    if (!s.of[i] || s.of[i].dead || s.of[i].list[0].fest < 0.6) continue;
    assert.ok(w.tends(i, 0.3).every(d => d.did !== 'off'));
    assert.ok(w.tends(i, 0.7).some(d => d.did === 'off'));
    assert.deepEqual(s.of[i].lost.map(l => [l.what, l.side]), [['arm', 1]]); // prettier-ignore
    off++;
  }
  assert.ok(off > 20);
});
test('the book is plain data, and somebody drawn again from it has the wounds they had', () => {
  const a = new Wounds(),
    s = {};
  a.keeps(s, p => p.id ?? null);
  a.add({ id: 'x' }, 'legL', 0.8, 'cut');
  a.add({}, 'legL', 0.8, 'cut'); // nobody in particular
  assert.deepEqual(Object.keys(s.of), ['x']);
  const b = new Wounds();
  b.keeps(JSON.parse(JSON.stringify(s)), p => p.id ?? null);
  b.day = 1;
  assert.ok(b.leg({ id: 'x' }) > 0.4);
  assert.equal(b.get({}), undefined);
  // well again, and forgotten
  b.day = 0;
  const p = { id: 'y' };
  b.add(p, 'armL', 0.2, 'blunt');
  b.day = 60;
  b.passes();
  assert.ok(!b.book.s.of.y);
  // and hurt again after that they are in it again
  b.add(p, 'armL', 0.3, 'cut');
  assert.ok(b.book.s.of.y);
});
test('a hurt arm, a hole in the chest or a fever takes the strength out of a blow', () => {
  assert.equal(strong({ frail: {} }, 1), 1);
  const arm = strong({ frail: { armR: 0.8 } }, 1);
  assert.ok(arm < 0.7 && strong({ frail: { armL: 0.8 } }, 1) > arm);
  assert.ok(strong({ frail: { fever: 0.9 } }, 1) < 0.7);
  assert.ok(strong({ frail: { armR: 1, back: 1, fever: 1 } }, 1) >= 0.2);
});

// ---- cuts that go only part of the way
const spots = {
    arm: [0.25, 1.2, -0.03],
    leg: [-0.1, 0.5, -0.06],
    neck: [0.04, 1.51, -0.02],
    skull: [0.03, 1.72, -0.05],
    shoulder: [0.1, 1.42, -0.04],
    hand: [0.23, 0.82, 0.01],
  },
  sq = v => Math.hypot(...v),
  dots = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0),
  rand = () => [0, 0, 0].map(() => Math.random() * 2 - 1);
test('a cut may be anywhere and lie any way, and what is beyond it is always the far end', () => {
  const past = { arm: [0.23, 0.78, 0], leg: [-0.09, 0.05, 0], neck: [0, 1.7, 0], shoulder: [0.19, 1.4, 0] },
    near = { arm: [0.17, 1.42, 0], leg: [-0.09, 0.95, 0], neck: [0, 1.4, 0], shoulder: [-0.1, 1.3, 0] };
  for (const [k, at] of Object.entries(spots)) {
    const all = Array.from({ length: 60 }, () => through(k, { at, way: rand(), lie: rand(), side: Math.sign(at[0]), far: 0.7 })); // prettier-ignore
    for (const c of all) {
      assert.ok([...c.h, ...c.N, ...c.I].every(Number.isFinite), k);
      assert.ok(
        Math.abs(sq(c.N) - 1) < 1e-6 && Math.abs(sq(c.I) - 1) < 1e-6 && Math.abs(dots(c.N, c.I)) < 1e-6,
        k,
      );
      if (past[k]) assert.ok(beyond(c, past[k]) && !beyond(c, near[k]), `${k} ${JSON.stringify(c)}`);
    }
    // hardly any two alike
    const alike = all.slice(1).filter(c => sq(c.N.map((v, j) => v - all[0].N[j])) < 1e-3).length;
    assert.ok(alike < 5, `${k}: ${alike}`);
  }
  // and where the blade came in is where it is cut
  const high = y =>
    through('arm', { at: [0.25, y, 0], way: [-1, 0, 0], lie: [0, 0, 1], side: 1, far: 0.5 }).h[1];
  assert.ok(high(1.3) > 1.2 && high(0.95) < 1.05);
});
test('the deeper it goes the further it falls open, a second blow goes further, and never more than can be drawn', () => {
  const d = new Float32Array(PARTS * 8);
  for (let i = 0; i < PARTS; i++) d[i * 8 + 3] = 1; // at rest
  const to = far => {
    const c = through('neck', { at: spots.neck, way: [-1, 0, 0], lie: [0, 0, 1], far });
    hangs(d, 0, [c]);
    return c.to;
  };
  assert.ok(to(0.9) > 1.2 && to(0.4) < 0.7, 'a head falls over on what is left of the neck');
  const list = [],
    a = adds(list, through('leg', { at: spots.leg, way: [1, 0, 0], side: -1, far: 0.5 })),
    was = a.far;
  assert.equal(adds(list, through('leg', { at: spots.leg, way: [0, 0, 1], side: -1, far: 0.5 })), a);
  assert.ok(a.far > was && list.length === 1);
  for (const k of ['arm', 'skull', 'neck', 'shoulder'])
    adds(list, through(k, { at: spots[k], way: [0, -1, 0] }));
  assert.equal(list.length, 3);
  // written for the card, and an arrow hole keeps the place where the arrow went in
  const G = new Gore(),
    p = {},
    row = new Float32Array(WIDE * 4);
  for (const [k, at] of Object.entries(spots)) G.struck(p, edge({ part: k, far: 0.8 }), { at, way: rand(), lie: rand(), n: 0.4, deep: k }); // prettier-ignore
  assert.ok(write(row, 0, G.get(p), d, 0) && row.every(Number.isFinite) && row[16] === 3);
  for (let i = 0; i < 20; i++) {
    const q = {},
      at = [0.15 * rand()[0], 1.2 + 0.1 * rand()[0], -0.11];
    G.struck(q, { part: 'chest', arrow: true }, { at, way: [0, 0, 1], n: 0.2 });
    assert.deepEqual(G.get(q).cuts[0].at, at);
    assert.equal(G.get(q).cuts[0].kind, 'stab');
  }
});
test('what is short of going through goes part of the way, a barber can save that limb, and nobody the neck', () => {
  const n = 4000,
    of = { off: 0, part: 0, none: 0 };
  for (let i = 0; i < n; i++) {
    const hit = { part: 'arm', edge: true, square: Math.random(), side: 1, dx: 1, dy: 0, dz: 0 },
      off = severs(hit, 0.4 + 0.6 * Math.random());
    if (off) of.off++;
    else if (opens(hit, spots.arm, [-1, 0, 0], 0.7) === 'arm') of.part++;
    else of.none++;
  }
  assert.ok(of.part > of.off && of.none > 0.8 * of.part, JSON.stringify(of));
  const w = new Wounds(),
    p = {};
  w.struck(p, { part: 'leg', edge: true, side: -1, deep: 'leg', far: 0.8 }, { n: 0.3, weight: 1 });
  assert.ok(w.leg(p) > 0.7);
  assert.ok(share(200, () => lives('legL', 0.94, 0.7)) > share(200, () => lives('legL', 0.94)) + 0.2);
  // sewn, and it is where it was
  const G = new Gore();
  G.struck(p, edge({ part: 'leg', side: -1, far: 0.8 }), {
    at: spots.leg,
    way: [1, 0, 0],
    n: 0.4,
    deep: 'leg',
  });
  assert.equal(G.get(p).open.length, 1);
  G.shows(p, [{ key: 'legL', deep: 0.9, worst: 1, how: 'cut', care: 0.6, fest: 0 }]);
  assert.equal(G.get(p).open.length, 0);
});
