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
