// A day on the homesteads (js/homesteads/days.js, spots.js): that the work of a place hangs together, in every season.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { net } = await import('hinterland/js/roads.js'),
  { sites, inside } = await import('hinterland/js/steading.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { Days } = await import('hinterland/js/homesteads/days.js'),
  { spots, way } = await import('hinterland/js/homesteads/spots.js'),
  { grown } = await import('hinterland/js/homesteads/bounds.js'),
  { stacks } = await import('base/fieldwork.js'),
  { YEAR } = await import('base/season.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js');
const START = 260,
  SECS = 2100,
  t = new Trade(net(), new Ledger({}), 5, null, 200),
  f = new Farms(sites, () => t);
t.advance(START);
f.begin(5, START);
const days = new Days(f, SECS),
  D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  // one day in every tenth of the year: [{ o, l: everything everybody does }]
  year = Array.from({ length: 10 }, (_, i) => Math.floor(YEAR * (3 + i / 10)) + 1),
  all = year.map(d => ({ d, places: sites.map(o => ({ o, folk: [...days.place(o, d).values()] })) }));

test('every place knows where its floor, its oven and its rick are, and nobody has to walk through a house to get there', () => {
  let some = 0;
  for (const o of sites) {
    const s = spots(o),
      to = [s.well, s.wood, s.floor, s.oven, s.rick, ...s.fields, ...s.seats].filter(Boolean);
    some += !!s.floor + !!s.oven + !!s.rick;
    for (const q of s.plots)
      for (const b of to) {
        const l = way(o, q.door, b);
        assert.deepEqual(l, way(o, q.door, b));
        for (let i = 1; i < l.length; i++)
          for (let u = 0; u <= 1; u += 0.1) {
            const x = l[i - 1][0] + (l[i][0] - l[i - 1][0]) * u,
              z = l[i - 1][1] + (l[i][1] - l[i - 1][1]) * u;
            for (const p of o.plots) {
              const [a, c] = inside(o, p, x, z);
              assert.ok(Math.abs(a) > p.w / 2 - 0.2 || Math.abs(c) > p.d / 2 - 0.2, `${o.id} ${p.i}`);
            }
          }
      }
  }
  assert.ok(some > sites.length * 2.4, `${some} of ${sites.length * 3}`);
});
test('whatever they do and wherever they carry it, they go through the gates and never over a wall', () => {
  const cut = (p, q, a, b) => {
      const s = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
      return s(p, q, a) > 0 !== s(p, q, b) > 0 && s(a, b, p) > 0 !== s(a, b, q) > 0;
    },
    over = {};
  let n = 0;
  for (const { places } of all)
    for (const { o, folk } of places) {
      const g = grown(o),
        walls = [...g.crofts, ...g.fields, ...g.closes].flatMap(c => c.line.flatMap((q, i) => (i && !c.open?.[i] ? [[c.line[i - 1], q]] : []))); // prettier-ignore
      for (const { l } of folk)
        for (const e of l) {
          if (e.way) continue; // to market, and out along the road
          for (let i = 1; i < e.l.length; i++) {
            n++;
            if (walls.some(w => cut(...w, e.l[i - 1], e.l[i]))) {
              const k = `${o.id} ${e.act} ${e.carry}`;
              over[k] = (over[k] ?? 0) + 1;
            }
          }
        }
    }
  assert.ok(n > 1e4);
  assert.deepEqual(over, {});
});
test('everybody gets everywhere before they set off again, and is home at night', () => {
  for (const { places } of all)
    for (const { folk } of places)
      for (const { l } of folk) {
        l.forEach((e, i) => {
          if (!i) return;
          const w = l[i - 1];
          assert.ok(Number.isFinite(e.from) && e.from >= w.from + w.long / w.speed / SECS - 1e-9);
          assert.ok(D(e.l[0], w.l.at(-1)) < 0.01, `begins where they were: ${w.act} to ${e.act}`);
        });
        assert.ok(l.at(-1).in && l.at(-1).from < 0.9, `${l.at(-1).from}`);
      }
});
test('only one at a time is at the well, and somebody who has to wait is beside it', () => {
  let waits = 0;
  for (const { places } of all)
    for (const { folk } of places) {
      const at = folk.flatMap(({ l }) => l.filter(e => e.act === 'draw').map(e => e.from + e.long / e.speed / SECS)).sort((a, b) => a - b); // prettier-ignore
      at.forEach((v, i) => i && assert.ok(v - at[i - 1] > 0.0104, `${v - at[i - 1]}`));
      waits += folk.flatMap(q => q.l).filter(e => e.act === 'idle-talking' && e.carry === 'yoke').length;
    }
  assert.ok(waits > 5, `${waits}`);
});
test('the year shows: they reap when it is ripe, plough and sow in their time, thresh as long as there is a rick, and bread needs wood', () => {
  const seen = {};
  for (const { d, places } of all) {
    const acts = {};
    for (const { folk } of places)
      for (const { l } of folk) {
        l.forEach((e, i) => {
          for (const k of [e.act, e.carry]) if (k) acts[k] = (acts[k] ?? 0) + 1;
          if (e.act === 'bake') assert.ok(l.slice(0, i).some(q => q.carry === 'armful'), 'bakes with wood'); // prettier-ignore
        });
      }
    if (!stacks(d)) assert.ok(!acts.thresh && !acts.winnow, `nothing to thresh on day ${d}`);
    for (const k in acts) (seen[k] ??= []).push(acts[k]);
  }
  for (const k of ['reap', 'bind', 'bundle', 'sheaf', 'sow', 'plough', 'thresh', 'winnow', 'sack', 'grind', 'bake', 'tray', 'draw', 'yoke', 'scatter', 'split', 'armful', 'faggot', 'basket', 'hamper', 'hoe', 'sweep', 'pitch']) assert.ok(seen[k], `nobody has ${k}`); // prettier-ignore
  assert.ok(seen.reap.length < 6 && seen.sow.length < 6);
});
test('the same day is the same however often it is asked', () => {
  const o = sites[0],
    a = structuredClone([...days.place(o, year[4]).values()].map(q => q.l));
  days.clear();
  assert.deepEqual(
    [...days.place(o, year[4]).values()].map(q => q.l),
    a,
  );
});
