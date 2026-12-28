// The animals in the pens of the homesteads (js/pens.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Pens } = await import('hinterland/js/pens.js'),
  { herd, lose, gain } = await import('base/herds.js');

const farms = n => Array.from({ length: n }, (_, i) => ({ id: `farm${i}/0`, name: 'the Wicks', x: i * 9, z: 0, yaw: 0, w: 4.6, d: 5.6 })), // prettier-ignore
  game = (book, l) => ({ st: { x: 0, z: 0, book }, date: () => 300, farms: { pens: () => l } }),
  kinds = p => herd(p.h.world, p.h.id).map(o => o.kind).join(); // prettier-ignore

test('every pen has animals, no two farms need have the same, and nothing is written down for it', () => {
  const book = {},
    l = new Pens(game(book, farms(40))).places();
  assert.equal(l.length, 40);
  assert.ok(l.every(p => herd(p.h.world, p.h.id).length));
  assert.ok(new Set(l.map(kinds)).size > 6);
  assert.deepEqual(book, { yard: {} });
  assert.deepEqual(new Pens(game({}, farms(40))).places().map(kinds), l.map(kinds));
});

test('what was taken stays taken, and what was brought stays, also in a saved game', () => {
  const book = {},
    a = new Pens(game(book, farms(3))),
    [p] = a.places(),
    { world, id } = p.h,
    [first] = herd(world, id);
  lose(world, id, first.id);
  gain(world, id, { id: 'else/0.cow.0', kind: 'cow' });
  world.s.places[id].coin = 7;
  world.wrong(world.s.places[id].folk, -0.4);
  a.keep(id);
  const [q] = new Pens(game(JSON.parse(JSON.stringify(book)), farms(3))).places();
  assert.equal(kinds(q), kinds(p));
  assert.ok(!herd(q.h.world, id).some(o => o.id === first.id));
  assert.equal(q.h.world.s.places[id].coin, 7);
  assert.equal(q.h.world.you(id), -0.4);
});

test('whoever moves in after a family has gone has animals of their own', () => {
  const l = farms(1),
    pens = new Pens(game({}, l)),
    [p] = pens.places();
  lose(p.h.world, p.h.id, herd(p.h.world, p.h.id)[0].id);
  pens.keep(p.h.id);
  l[0] = { ...l[0], name: 'the Furrows' };
  const [q] = pens.places();
  assert.equal(q.h.world.s.places[q.h.id].lost, undefined);
  assert.ok(herd(q.h.world, q.h.id).length);
});

// ---- the walled pastures of the hamlets
const { Farmyard, COATS } = await import('base/farmyard.js'),
  { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { grown, within1, away } = await import('hinterland/js/homesteads/bounds.js'),
  { yards } = await import('hinterland/js/homesteads/yard.js');
net();
const closes = sites.flatMap(o => (yards(o), grown(o).closes.map(c => ({ ...c, name: o.id }))));

test('a pasture has animals of the whole hamlet, most often sheep', () => {
  const g = {
      ...game({}, []),
      farms: { pens: () => [], closes: () => closes.map(c => ({ ...c, x: 0, z: 0 })) },
    },
    all = new Pens(g).places(),
    l = all.filter(p => !p.key.includes('sand:')).map(kinds);
  assert.equal(all.length, closes.length);
  for (const p of all) assert.match(kinds(p), p.key.includes('sand:') ? /^(goat|donkey)/ : /./);
  assert.ok(l.filter(k => k.startsWith('sheep')).length > l.length * 0.4, l.join(' | '));
});

test('they stay inside the wall and off what stands there, by day, in the rain and at night, and go under the shed', () => {
  let q = 11;
  const { random } = Math;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  try {
    let hours = 0,
      dry = 0,
      wide = 0;
    for (const c of closes.slice(0, 24)) {
      let dark = 0,
        rain = 0;
      const F = new Farmyard({ mat: () => ({}), put() {}, eye: { x: 0, y: 0, z: 0 } }, { uFolk: { value: [] } }, { h: () => 0, trunks: () => [], dark: () => dark, rain: () => rain, part: () => (dark ? 0.8 : 0.3) }, { coats: { sheep: COATS.sheep, cow: COATS.cow } }), // prettier-ignore
        list = ['sheep', 'sheep', 'sheep', 'sheep', 'cow'].map((kind, i) => ({ id: `${c.id} ${i}`, kind, house: 0 })), // prettier-ignore
        y = { key: c.id, x: c.x, z: c.z, plots: [], drawn: 0, pen: c, list },
        who = { x: c.x + 30, z: c.z },
        go = (t, see) => {
          for (let i = 0; i < t * 10; i++) {
            F.update(0.1, who, 0, [y]);
            if (i > 20) for (const o of list) see(F.find(o.id));
          }
        },
        stays = b => {
          assert.ok(
            within1(c.line, b.x, b.z) && away(c.line, b.x, b.z) > 0.5,
            `${c.id}: ${b.kind} at the wall`,
          );
          for (const k of c.blocks)
            if (!(k.shed && b.under)) assert.ok(Math.hypot(b.x - k.x, b.z - k.z) > k.r - 0.6, `${c.id}: ${b.kind} in the way`); // prettier-ignore
        };
      let far = 0;
      go(60, b => (stays(b), (far = Math.max(far, Math.hypot(b.x - c.x, b.z - c.z)))));
      wide += far;
      const shed = c.blocks.find(k => k.shed);
      if (!shed) continue;
      hours++;
      for (const wet of [0, 1]) {
        [dark, rain] = [1 - wet, wet];
        go(40, stays);
        dry += list.every(o => Math.hypot(F.find(o.id).x - shed.x, F.find(o.id).z - shed.z) < 5.5) / 2;
      }
    }
    assert.ok(wide / Math.min(24, closes.length) > 4.5, `they use all of it: ${wide / 24}`);
    assert.ok(hours > 8 && dry > 0.85 * hours, `${dry} of ${hours} by the shed`);
  } finally {
    Math.random = random;
  }
});
