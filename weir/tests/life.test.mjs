// The valley as a whole: the mill's water, the beavers who build by themselves, what floods do, and what people cannot build.
import test from 'node:test';
import assert from 'node:assert';
import './hooks.mjs';
const { valley, passing, WEATHER } = await import('../js/valley.js'),
  { Dams, LIMIT } = await import('../js/dams.js'),
  { Beavers } = await import('../js/beavers.js'),
  { Wheel, site, KINDS } = await import('../js/wheels.js'),
  { sample, out, mid, WEIR, FOOT, riverZ } = await import('../js/land.js'),
  { pools, holds, Life } = await import('../js/pools.js'),
  { LEANING } = await import('../js/leaning.js'),
  { hash } = await import('../../base/random.js');

export function world(seed = 1) {
  const v = valley(),
    f = v.flow,
    dams = new Dams(f),
    trees = [];
  for (let i = -8; i < 8; i++)
    for (let j = -18; j < 6; j++) {
      const x = (i + hash(i, j, 1)) * 7.4,
        z = (j + hash(i, j, 2)) * 7.4;
      sample(x, z);
      if (hash(i, j, 3) < out.hue && out.rock > -0.05) trees.push({ x, z, s: 1, r: 0.1 + 0.2 * hash(i, j, 4) });
    }
  let n = seed;
  const rand = () => hash(n++, seed, 9),
    beavers = new Beavers({
      flow: f,
      dams,
      rand,
      ground: sample,
      trees: (x, z, r) => trees.filter(t => !t.gone && Math.hypot(t.x - x, t.z - z) < r),
      fell: t => Math.max(3, Math.round(t.r * 40)),
    });
  const go = (secs, person) => {
    for (let t = 0; t < secs; t += 0.4) {
      f.run(0.4);
      dams.wear(0.4);
      beavers.update(0.4, person);
    }
  };
  return { ...v, f, dams, trees, beavers, go };
}
test('beavers find a place, build, and the brook becomes a pond', () => {
  const w = world();
  w.f.run(600);
  const before = w.f.volume(),
    b = w.beavers;
  b.year = -1e9; // only the first dam here; what the years add has a test of its own
  w.go(2400);
  const d = b.dam;
  assert.ok(d, 'they chose a place');
  console.log('at', d.at.z, 'built', b.built.toFixed(2), 'pond', (w.f.volume() - before).toFixed(0), 'lodge', b.lodge?.done, 'felled', w.trees.filter(t => t.gone).length, 'of', w.trees.length, b.news);
  assert.ok(b.built > 0.85, `the dam stands: ${b.built}`);
  assert.ok(w.f.volume() - before > 60, 'there is a pond');
  assert.ok(passing(w.f, d.at.z + 8) > 0.6, 'the brook goes on below it');
  // somebody tears a hole in it, and it is mended without being told
  w.dams.breach(d.at.x, d.at.z, 2);
  const hurt = b.built;
  w.go(1500);
  console.log('hurt', hurt.toFixed(2), 'mended', b.built.toFixed(2));
  assert.ok(hurt < 0.9 && b.built > 0.9, 'mended');
});
test('people build a weir across the brook, but not across the river, nor as high as they like', () => {
  const w = world();
  w.f.run(600);
  const p = w.dams.plan(mid(-60), -60);
  assert.ok(p.row, p.no);
  const d = w.dams.lay('log', p.row, p.crest);
  for (const c of p.row) w.dams.raise(c, w.dams.short(c));
  w.f.run(20);
  assert.ok(passing(w.f, -52) < 0.5, 'less water below');
  w.f.run(500);
  let last;
  for (let i = 0; i < 6 && !last?.no; i++) {
    last = w.dams.plan(mid(-61), -61);
    if (last.row) {
      const e = w.dams.lay('log', last.row, last.crest);
      for (const c of last.row) w.dams.raise(c, Math.max(0, w.dams.short(c)));
      w.f.run(400);
    }
  }
  assert.ok(last.no, 'there is an end to it');
  assert.match(w.dams.plan(20, riverZ(20)).no, /too strong/);
  assert.ok(d.crest - w.f.ground[w.f.cell(mid(-60), -60)] < LIMIT.high + 0.3);
});
test('a flood breaks a dam of logs', () => {
  const w = world();
  w.f.run(400);
  const p = w.dams.plan(mid(-60), -60);
  w.dams.lay('log', p.row, p.crest);
  for (const c of p.row) w.dams.raise(c, w.dams.short(c));
  w.f.run(200);
  w.f.sources[0].rate = WEATHER.storm[0];
  for (let i = 0; i < 600; i++) {
    w.f.run(0.5);
    w.dams.wear(0.5);
  }
  console.log('lost in the storm', w.dams.lost.toFixed(2));
  assert.ok(w.dams.lost > 0.3);
});
test('wheels turn as the water lets them, and never beyond what wood could do', () => {
  const run = (o, water) => {
    const k = new Wheel({ ...o, feed: () => water });
    for (let i = 0; i < 3000; i++) k.step(0.1);
    return k;
  };
  const over = { kind: 'over', r: 1.35, wide: 1.1, work: ['stone', 'hammer'] };
  const good = run(over, { q: 0.2, v: 0.8, head: 2.8 }),
    poor = run(over, { q: 0.04, v: 0.3, head: 2.8 }),
    none = run(over, { q: 0, v: 0, head: 2.8 }),
    river = run({ kind: 'river', r: 2.4, wide: 1.8, work: ['stone', 'saw'] }, { q: 1.6, v: 2, head: 0.3 }),
    flood = run({ kind: 'river', r: 2.4, wide: 1.8, work: [] }, { q: 40, v: 4, head: 0.3 });
  for (const [n, k] of Object.entries({ good, poor, none, river, flood })) console.log(n, k.rpm.toFixed(1), 'rpm', Math.round(k.watts), 'W', k.on.join());
  assert.ok(good.rpm > 6 && good.rpm < 20 && good.on.includes('stone'));
  assert.ok(poor.watts < good.watts / 3 && !poor.on.includes('stone'));
  assert.ok(none.rpm < 0.5);
  assert.ok(river.rpm > 2 && river.rpm < 9);
  assert.ok(flood.watts <= KINDS.river.top + 1);
  assert.ok(site({ deep: 6, v: 3, across: 200 }).watts <= KINDS.river.top, 'a giant river gives no giant wheel');
  assert.ok(site({ deep: 0.1, v: 1, across: 3 }).no);
});
test('a family that does well builds a great dam over the years, and it ends somewhere', () => {
  const w = world(),
    b = w.beavers;
  w.f.run(300);
  b.years(3);
  const some = { n: b.list.length, high: b.dam.crest, water: w.f.volume() };
  b.years(12);
  w.f.run(60);
  const high = b.dam.crest - w.f.ground[w.f.cell(b.dam.at.x, b.dam.at.z)];
  console.log(some.n, 'then', b.list.length, 'beavers', b.lodges.length, 'lodges', high.toFixed(2), 'm high', b.dam.long, 'm long', w.f.volume().toFixed(0), 'm3');
  assert.ok(b.list.length > some.n && b.list.length < 30);
  assert.ok(high > 2 && high < 3, 'taller than a person, and no taller than beavers build');
  assert.ok(w.f.volume() > 1.15 * some.water, `${some.water} then ${w.f.volume()}`);
  assert.ok(b.built > 0.95);
  assert.ok(w.f.h.every(Number.isFinite));
  // and when it goes, the valley below knows
  let most = 0;
  const below = passing(w.f, 20);
  w.dams.breach(b.dam.at.x, b.dam.at.z, 5);
  for (let i = 0; i < 200; i++) {
    w.f.run(0.5);
    w.dams.wear(0.5);
    most = Math.max(most, passing(w.f, 20));
  }
  console.log('wave', most.toFixed(1), 'm3/s where', below.toFixed(1), 'ran');
  assert.ok(most > 5 * Math.max(0.5, below), 'a great wave');
});
test('quiet water is found by itself, and who lives there comes and goes with it', () => {
  const w = world();
  w.f.run(600);
  const wild = pools(w.f),
    n = 3;
  assert.ok(wild.length >= n, 'pools nobody built');
  assert.ok(wild.every(p => p.area < 700), "none as large as a great dam makes");
  let i = 0;
  const L = new Life({ flow: w.f, ground: sample, rand: () => hash(i++, 5, 9) }),
    count = k => L.birds.filter(b => b.kind === k && !b.child && b.mood !== 'gone').length;
  L.survey(true);
  const swans = count('swan');
  assert.ok(swans <= 2, 'at most one pair, where the old bend is wide enough');
  assert.ok(count('duck') > 3 && L.fish.length > 20);
  w.beavers.years(10);
  for (let t = 0; t < 1200; t++) L.update(0.1, null);
  assert.ok(count('swan') > swans + 1, 'swans on the great pond');
  assert.ok(L.birds.every(b => Number.isFinite(b.x + b.y + b.z)));
  for (const o of L.fish) assert.ok(w.f.h[w.f.cell(o.x, o.z)] > 0.1, 'fish stay in the water');
  w.dams.breach(w.beavers.dam.at.x, w.beavers.dam.at.z, 5);
  for (let t = 0; t < 900; t++) (w.f.run(0.4), w.dams.wear(0.4), L.update(0.1, null));
  assert.ok(count('swan') <= swans, 'and gone with it');
});
test('a wheel is told by the water why it stands', () => {
  const run = (o, water) => {
    const k = new Wheel({ ...o, work: ['knocker', 'hammer', 'stone'], feed: () => water });
    for (let i = 0; i < 2000; i++) k.step(0.1);
    return k;
  };
  const s = site({ dam: true, fall: 1.1, across: 0.5 });
  assert.ok(s.works.includes('hammer'), `a dam as high as a person's hip drives a hammer: ${s.watts}`);
  assert.ok(run(s, { q: 0.5, v: 1, head: 1.1 }).on.includes('hammer'));
  assert.match(run(s, { q: 0, v: 0, head: 1.1 }).why, /no water/);
  assert.match(run(s, { q: 0.5, v: 1, head: 0 }).why, /hardly drops/);
  assert.match(run(s, { q: 0.5, v: 1, head: 1.1, drowned: 0.9 }).why, /too high/);
  assert.match(run({ kind: 'small', r: 0.6, wide: 0.8 }, { q: 0.1, v: 0.2, head: 0 }).why, /too still/);
  assert.match(site({ dam: true, fall: 0.1, across: 0.5 }).no, /drops only/);
});
test('trees lean out over the water, not over the grass', () => {
  assert.ok(LEANING.filter(o => o.across).length >= 2);
  const w = world();
  w.f.run(400);
  for (const o of LEANING) {
    assert.ok(!(w.f.h[w.f.cell(o.x, o.z)] > 0.3), `its foot is on the bank: ${o.z}`);
    assert.ok([2, 3, 4, 5].some(q => w.f.h[w.f.cell(o.x + o.dx * q, o.z + o.dz * q)] > 0.1), `water under it: ${o.z}`);
  }
});
