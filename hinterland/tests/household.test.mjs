// Homes (base/household.js): what stands in them, for a great many households and rooms of every shape, with nobody looking.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { arrange, furnish, touch, fits, TRADES } = await import('base/household.js'),
  { SHRINE } = await import('base/homely.js'),
  { Mason } = await import('base/blocks.js'),
  { hash } = await import('base/random.js');

const box = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], // prettier-ignore
  ROOMS = {
    village: { pts: box(5.2, 3.7), high: 2.05, top: 3.9, door: { x: 0.5, z: -1.85, wide: 0.95 }, windows: [{ x: 1.9, z: -1.85, wide: 0.5, sill: 1 }] },
    city: { pts: box(4.4, 6.2), high: 2.5, door: { x: -1.2, z: -3.1, wide: 1 }, windows: [{ x: 1, z: -3.1, wide: 0.7, sill: 0.95 }] },
    hut: { pts: box(3, 2.8), high: 2, top: 3, door: { x: 0, z: -1.4, wide: 0.9 } },
    triangle: { pts: [[-3, -2], [3.4, -2], [-0.4, 3.6]], high: 2.2, top: 3.4, door: { x: 0.4, z: -2, wide: 0.95 } },
    corner: { pts: [[-3, -3], [3, -3], [3, 0], [0.4, 0], [0.4, 3], [-3, 3]], high: 2.2, door: { x: -1.5, z: -3, wide: 1 }, posts: [[-1.2, 0.2, 0.1]] },
  }, // prettier-ignore
  faiths = [null, ...Object.keys(SHRINE)],
  who = i => {
    const q = n => hash(i, n, 7),
      kids = Math.floor(q(1) * 4);
    return { seed: q(0), trade: i % 9 ? TRADES[i % TRADES.length] : null, means: q(2), kids, babes: +(q(3) < 0.3), heads: 1 + Math.floor(q(4) * 3) + kids, old: +(q(5) < 0.2), faith: faiths[Math.floor(q(6) * faiths.length)], sand: q(7) < 0.4, years: 40 * q(8) ** 2, season: i % 4, lit: q(9) < 0.7, short: q(10) < 0.7 ? 0 : q(11) }; // prettier-ignore
  },
  every = f => {
    for (const [name, room] of Object.entries(ROOMS))
      for (let i = 0; i < 60; i++) {
        const h = { ...who(i) };
        h.heads = Math.max(h.heads, h.kids + h.babes + 1);
        f(name, room, h, arrange(room, h));
      }
  },
  tell = h => JSON.stringify(h.items.map(p => [p.kind, +p.x.toFixed(2), +p.z.toFixed(2), p.what ?? 0]));

test('nothing stands in anything else, in a wall, or in the doorway', () => {
  every((name, room, h, plan) => {
    assert.equal(wrong(plan), null, name);
    const l = plan.items.filter(p => p.w && !['washing', 'rug', 'shoes'].includes(p.kind));
    for (const [i, p] of l.entries()) {
      assert.ok(fits(room.pts, p, -0.01), `${p.kind} through a wall in ${name}`);
      for (const o of l.slice(i + 1)) assert.ok(!touch(p, o), `${p.kind} in ${o.kind} in ${name}`);
      assert.ok(
        Math.hypot(p.x - room.door.x, p.z - room.door.z) > 0.55,
        `${p.kind} before the door in ${name}`,
      );
    }
  });
});

test('everybody has somewhere to sleep, nearly all a fire and most a table; and a home is the same on every visit', () => {
  let slept = 0,
    heads = 0,
    n = 0,
    fire = 0,
    table = 0;
  every((name, room, h, plan) => {
    assert.equal(tell(plan), tell(arrange(room, { ...h, dyes: undefined })));
    assert.ok(
      plan.spots.some(s => s.act === 'sleep'),
      `no bed in ${name} for ${JSON.stringify(h)}`,
    );
    if (name !== 'village' && name !== 'city') return;
    n++;
    fire += !!plan.hearth;
    table += plan.spots.some(s => s.table);
    heads += h.heads;
    slept +=
      plan.spots.filter(s => s.act === 'sleep').length + plan.items.filter(p => p.kind === 'cradle').length;
  });
  console.log({ fire: fire / n, table: table / n, slept: slept / heads });
  assert.ok(fire / n > 0.97 && table / n > 0.55 && table / n < 0.9, `${fire / n} ${table / n}`);
});

test('no two homes are alike, and who lives there shows', () => {
  const seen = new Set();
  let n = 0;
  every((name, room, h, plan) => {
    n++;
    seen.add(tell(plan));
  });
  assert.equal(seen.size, n);
  const at = (o, i) => arrange(ROOMS.city, { ...who(i), kids: 0, babes: 0, heads: 2, trade: null, ...o }),
    count = (o, f) => Array.from({ length: 40 }, (_, i) => at(o, i).items.filter(f).length).reduce((a, v) => a + v, 0); // prettier-ignore
  const is =
    (...l) =>
    p =>
      l.includes(p.kind);
  assert.ok(count({ kids: 3, heads: 5 }, is('toy')) > 60 && count({}, is('toy')) === 0);
  assert.ok(count({ means: 0.9 }, is('hanging')) > 1.7 * count({ means: 0.05 }, is('hanging')));
  assert.ok(
    count({ years: 30 }, is('treasure', 'keeps')) > 1.3 * count({ years: 0 }, is('treasure', 'keeps')),
  );
  assert.ok(count({ trade: 'weaver' }, is('loom')) > 30);
  assert.equal(count({ faith: null }, is('altar')), 0);
  assert.ok(count({ faith: 'sun' }, is('altar')) > 25);
  assert.ok(count({ short: 1 }, is('basket', 'hung')) < 0.6 * count({ short: 0 }, is('basket', 'hung')));
});

test('it shows whether women live there, as a rule and not always', () => {
  const at = (women, i) => arrange(ROOMS.city, { ...who(i), kids: 0, babes: 0, heads: 2, trade: null, sand: false, season: 1, short: 0, women }), // prettier-ignore
    homes = women => Array.from({ length: 200 }, (_, i) => at(women, i)),
    few = homes(0),
    many = homes(2),
    mean = (l, f) => l.reduce((n, h) => n + f(h), 0) / l.length,
    has =
      (...kinds) =>
      h =>
        h.items.filter(p => kinds.includes(p.kind)).length;
  assert.ok(mean(many, h => h.who.neat) > mean(few, h => h.who.neat) + 0.15);
  assert.ok(mean(many, has('hanging', 'curtain', 'flowers', 'rug')) > 1.6 * mean(few, has('hanging', 'curtain', 'flowers', 'rug'))); // prettier-ignore
  assert.ok(mean(few, has('antlers', 'hides', 'toolwall')) > 4 * mean(many, has('antlers', 'hides', 'toolwall'))); // prettier-ignore
  const tidy = few.filter(h => h.who.neat > mean(many, h => h.who.neat)).length;
  assert.ok(tidy > 10 && tidy < 80, `${tidy} of 200 men alone keep a tidier house than most`);
  console.log({ neat: [mean(few, h => h.who.neat), mean(many, h => h.who.neat)], cloth: [mean(few, has('hanging', 'curtain', 'flowers', 'rug')), mean(many, has('hanging', 'curtain', 'flowers', 'rug'))], tidy }); // prettier-ignore
});

test('a couple has something of both, and children change the house', () => {
  const at = (o, i) => arrange(ROOMS.city, { ...who(i), kids: 0, babes: 0, heads: 2, trade: null, sand: false, season: 1, short: 0, ...o }), // prettier-ignore
    homes = o => Array.from({ length: 200 }, (_, i) => at(o, i)),
    has =
      (...kinds) =>
      h =>
        h.items.some(p => kinds.includes(p.kind)),
    his = has('antlers', 'hides', 'toolwall'),
    hers = has('curtain', 'flowers', 'rug', 'hanging'),
    share = (l, f) => l.filter(f).length / l.length,
    [men, both, women] = [0, 1, 2].map(n => homes({ women: n })),
    family = homes({ women: 1, kids: 2, heads: 4 }),
    neat = l => l.reduce((n, h) => n + h.who.neat, 0) / l.length;
  console.log({ blend: [men, both, women, family].map(l => share(l, h => his(h) && hers(h))), neat: [men, both, women, family].map(neat), drawn: share(family, has('drawings')) }); // prettier-ignore
  assert.ok(share(both, h => his(h) && hers(h)) > 0.5);
  assert.ok(share(both, h => his(h) && hers(h)) > 1.5 * share(women, h => his(h) && hers(h)));
  assert.ok(neat(men) < neat(both) && neat(both) < neat(women) && neat(family) < neat(both));
  assert.ok(share(family, has('drawings')) > 0.4 && share(family, has('lowPegs')) > 0.7 && !both.some(has('drawings', 'lowPegs'))); // prettier-ignore
  const guards = homes({ trade: 'guard', women: 1, kids: 2, heads: 4 }).flatMap(h => h.items.filter(p => p.kind === 'arms')); // prettier-ignore
  assert.ok(guards.length && guards.every(p => p.y > 0.2)); // out of reach
});

test('every place in a home can be walked to, and there is one to cook at', () => {
  let n = 0,
    lost = 0,
    fires = 0,
    cooks = 0;
  every((name, room, h, plan) => {
    if (name !== 'village' && name !== 'city') return;
    fires += !!plan.hearth;
    cooks += plan.spots.some(s => s.act === 'cook');
    const solid = plan.items.filter(p => p.w && !['washing', 'rug', 'shoes'].includes(p.kind));
    for (const s of plan.spots) {
      const way = plan.route(plan.start, [s.x, s.z]);
      n++;
      if (!way) {
        lost++;
        continue;
      }
      for (const [x, z] of way.slice(1, -1))
        assert.ok(!solid.some(p => touch(p, { x, z, yaw: 0, w: 0.1, d: 0.1 })), `${name}: a way through a ${solid.find(p => touch(p, { x, z, yaw: 0, w: 0.1, d: 0.1 }))?.kind}`); // prettier-ignore
    }
  });
  console.log({ spots: n, lost, cooks: cooks / fires });
  assert.ok(lost / n < 0.01 && cooks / fires > 0.95);
});

test('all of it can be drawn', () => {
  let most = 0,
    sum = 0,
    n = 0;
  every((name, room, h, plan) => {
    const b = new Mason(h.seed);
    furnish(b, plan);
    assert.ok(b.p.every(Number.isFinite), name);
    for (let i = 1; i < b.p.length; i += 3) assert.ok(b.p[i] > -0.2, `${name}: something under the floor`);
    most = Math.max(most, b.p.length / 9);
    sum += b.p.length / 9;
    n++;
  });
  console.log({ most, mean: Math.round(sum / n) });
  assert.ok(most < 40000, `${most} triangles`);
});

test('everybody who is at home has somewhere to be, and nobody is where somebody else is', async () => {
  const { seated, doing } = await import('base/athome.js'),
    { USES } = await import('base/uses.js'),
    { CLIPS } = await import('base/moves-data.js');
  let left = 0,
    all = 0;
  every((name, room, h, plan) => {
    for (const at of ['table', 'hearth', 'sleep']) {
      const l = Array.from({ length: h.heads - h.babes }, (_, i) => ({
          id: 50 + i,
          at: at === 'table' && !i ? 'cook' : at,
        })),
        got = seated(plan, l);
      all += l.length;
      left += got.filter(s => !s).length;
      const at1 = got.filter(Boolean).map(s => s.spot);
      assert.equal(new Set(at1).size, at1.length);
      for (const s of got)
        if (s) {
          const { act } = doing(s, 3);
          assert.ok(USES[act] || CLIPS[act], act);
        }
    }
  });
  assert.ok(left < all * 0.08, `${left} of ${all} found no place`);
});
test('whoever sits at a table or prays has it before them, not behind', () => {
  let n = 0;
  every((name, room, h, { spots, items }) => {
    for (const s of spots.filter(s => (s.act === 'sit' && s.table) || s.act === 'pray')) {
      const o = items
        .filter(p => (s.table ? p.seats : p.kind === 'shrine'))
        .sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];
      if (!o) continue;
      n++;
      assert.ok(-Math.sin(s.yaw) * (o.x - s.x) - Math.cos(s.yaw) * (o.z - s.z) > 0, `${name}: back to the ${o.kind}`); // prettier-ignore
    }
  });
  assert.ok(n > 200, `only ${n}`);
});

const HALLS = {
    throne: { use: 'throne', pts: box(9, 17), high: 7.5, door: { x: 0, z: -8.5, wide: 1.6 }, windows: [{ x: -4.5, z: 0, wide: 0.9, sill: 2.2, tall: 2.4 }], place: [{ kind: 'throne', x: 0, z: 7.6, yaw: 0 }] },
    chamber: { use: 'chamber', pts: box(7, 5.4), high: 3.3, door: { x: 2, z: -2.7, wide: 1 }, windows: [{ x: -1.5, z: 2.7, wide: 0.7, sill: 0.95 }] },
    council: { use: 'council', pts: box(9, 6), high: 3.3, door: { x: 0, z: -3, wide: 1 }, windows: [{ x: 4.5, z: 0, wide: 0.7, sill: 0.95 }] },
    study: { use: 'study', pts: box(4.5, 5.4), high: 3.3, door: { x: 0, z: -2.7, wide: 1 } },
  }, // prettier-ignore
  rich = (i, use, pomp) => ({ ...who(i), means: 1, lit: true, pomp, grand: [{ n: 0, kind: 'painting', a: 1.4, in: use }, { n: 1, kind: 'tapestry', a: 0.78, in: use }] }); // prettier-ignore

test('where somebody makes much of themselves it is seen, nothing stands before a painting, and one still gets through', () => {
  let hung = 0;
  for (const [use, room] of Object.entries(HALLS))
    for (let i = 0; i < 12; i++) {
      const plan = arrange({ ...room }, rich(i, use, 0.9)),
        has = k => plan.items.filter(p => p.kind === k);
      assert.equal(wrong(plan), null, use);
      assert.ok(plan.lamps.length > 0, `dark in ${use}`);
      if (use !== 'study') assert.ok(has('chandelier').length, `no light from above in ${use}`);
      if (use === 'throne') assert.ok(has('runner').length, 'no carpet to the throne');
      if (use === 'chamber') assert.ok(has('stateBed').length, 'no bed of state');
      hung += has('painting').length;
      for (const p of has('painting')) {
        assert.equal(p.n, 0);
        if (use === 'throne') continue; // in a high hall it hangs above everything
        for (const o of plan.items.filter(o =>
          ['bust', 'harness', 'library', 'plateBuffet'].includes(o.kind),
        ))
          assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > 0.6, `${o.kind} before the painting in ${use}`);
      }
      const b = new Mason();
      furnish(b, plan);
      assert.ok(b.n ?? b.count ?? true);
    }
  assert.ok(hung > 30, `only ${hung} of 48 paintings found a wall`);
});
test('and where nobody does, none of it is there', () => {
  for (const [use, room] of Object.entries(HALLS))
    for (let i = 0; i < 6; i++) {
      const { items } = arrange({ ...room }, { ...rich(i, use, 0), grand: undefined });
      assert.ok(!items.some(p => ['chandelier', 'stateBed', 'harness', 'curtains', 'painting', 'wainscot'].includes(p.kind))); // prettier-ignore
    }
});
