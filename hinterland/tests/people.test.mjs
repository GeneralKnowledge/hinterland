// People as they are seen about their village: always somewhere, whatever they are at.
import { wrong } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {}, replaceChildren() {} }); // prettier-ignore
globalThis.document ??= { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
const { People } = await import('base/people.js'),
  { WORK } = await import('base/fieldwork.js'),
  { YEAR } = await import('base/season.js');

test('farmers are somewhere all year, and each kind of work in the fields is to be seen', () => {
  const folk = Array.from({ length: 6 }, (_, id) => ({ id, home: 0, job: 'farmer', parents: [], age: 30 })),
    world = {
      s: { places: [{ houses: 3 }], people: folk, parties: [], log: [] },
      day: 0,
      at: () => folk,
      age: p => p.age,
      kin: () => 'human',
      def: () => ({}),
      where: (p, t) => ({ doing: t % 1 < 0.75 ? 'farmer' : 'asleep' }),
    },
    field = (x, z) => ({ x, z, w: 14, d: 12, c: 1, s: 0, strips: 4.6, used: true }),
    h = { id: 0, x: 0, z: 0, y: 0, world, store: { x: 6, z: 3 }, fields: [field(40, 0), field(-40, 9)] };
  h.plots = [0, 1, 2].map(i => ({ x: 12 * i - 12, z: 18, yaw: 0, w: 6, d: 5 }));
  const u = value => ({ value }),
    stage = {
      eye: { x: 0, y: 2, z: 0 },
      before: [],
      mat: () => null,
      scene: { add() {} },
      shade: { add() {} },
    },
    homes = { list: [h], U: { uFolk: u([1]), uFire: u(null), uBounce: u(null) } },
    people = new People(stage, homes, { up: () => 0 });
  const seen = new Set();
  for (let day = 1; day < 3 * YEAR; day += 0.37) {
    world.day = day;
    people.update(0.02, day, { x: 500, z: 500 });
    for (const o of people.list) {
      assert.equal(wrong([o.x, o.z, o.yaw]), null);
      if (o.task) seen.add(o.task);
    }
  }
  for (const k of Object.keys(WORK)) assert.ok(seen.has(k), `nobody was ever seen to ${k}`);
});
