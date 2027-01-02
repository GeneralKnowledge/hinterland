// What somebody sets down in their own cabin, what goes into a chest, and who takes something out of it (base/ownroom.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { PIECES, ROOM, full, held, looksIn, puts, sorry, space, stands, tempted, words, yields } =
    await import('base/ownroom.js'),
  { Mason } = await import('base/blocks.js'),
  { furnish, touch, fits } = await import('base/household.js');
const cabin = { pts: [[-2.5, -2], [2.5, -2], [2.5, 2], [-2.5, 2]], door: { x: 0, z: -2, wide: 1.24 } }, // prettier-ignore
  bent = { pts: [[-4, -3], [4, -3], [4, 1], [0.5, 1], [0.5, 4], [-4, 4]], door: { x: 2, z: -3, wide: 1.2 }, hearth: { x: -4, z: 0, yaw: -Math.PI / 2 } }; // prettier-ignore

test('wherever somebody holds a piece it stands in the room, off the others and out of the doorway, or not at all', () => {
  for (const room of [cabin, bent]) {
    let set = 0;
    for (let n = 0; n < 40; n++) {
      const has = [];
      for (const kind of Object.keys(PIECES))
        for (let k = 0; k < 12; k++) {
          const a = n * 1.7 + k * 2.4,
            me = [1.6 * Math.cos(a * 3), 1.2 * Math.sin(a * 1.9)];
          if (
            has.some(p => touch({ ...PIECES[p.kind], ...p }, { x: me[0], z: me[1], yaw: 0, w: 0.4, d: 0.4 }))
          )
            continue;
          const p = held(room, has, kind, me, [Math.sin(a), Math.cos(a)], k % 4);
          if (!p.ok) continue;
          assert.ok(fits(room.pts, p, -0.01), `${kind} is in the room`);
          assert.ok(has.every(o => !touch(p, { ...PIECES[o.kind], ...o }, -0.02)));
          assert.ok(!touch(p, { x: room.door.x, z: room.door.z + 0.4, yaw: 0, w: 1, d: 0.6 }), `${kind} lets one in`); // prettier-ignore
          has.push({ kind, x: p.x, z: p.z, yaw: p.yaw });
          set++;
          break;
        }
    }
    assert.ok(set > 120, `most of them find a place: ${set}`);
  }
});
test('a bed held before a wall goes back against it, and in a corner it takes the corner', () => {
  const p = held(cabin, [], 'bed', [0, -0.8], [0, 1]),
    q = held(cabin, [], 'bed', [-1.5, 0.2], [0, 1]),
    off = ({ x, z, yaw, w, d }, wall) => wall - Math.abs(wall === 2.5 ? x : z) - (Math.abs(Math.sin(yaw)) > 0.5 === (wall === 2.5) ? d : w) / 2; // prettier-ignore
  assert.ok(p.ok && Math.abs(off(p, 2) - 0.03) < 1e-9 && Math.abs(Math.sin(p.yaw)) < 1e-9);
  assert.ok(q.ok && Math.abs(off(q, 2) - 0.03) < 1e-9 && Math.abs(off(q, 2.5) - 0.03) < 1e-9);
  const t = held(cabin, [], 'bed', [0, 0.2], [0, 1], 1);
  assert.ok(t.ok && Math.abs(Math.cos(t.yaw)) < 1e-9, 'and turned it lies along the wall');
  assert.ok(!stands(cabin, [{ kind: 'bed', ...p }], { ...PIECES.chest, x: p.x, z: p.z, yaw: 0 }));
});
test('a chest holds so much and no more, and gives back what was put in', () => {
  const c = {};
  assert.equal(puts(c, 'food', 100), ROOM);
  assert.equal(space(c, 'coin'), 0);
  assert.equal(puts(c, 'food', -10), -10);
  assert.equal(puts(c, 'coin', 300), 300);
  assert.equal(puts(c, 'eggs', 50), 8);
  assert.ok(full(c.holds) <= ROOM + 1e-6);
  assert.equal(puts(c, 'eggs', -50), -8);
  assert.ok(!('eggs' in c.holds));
  assert.equal(words(c.holds), '30 of grain and 300 coins');
  assert.equal(words({}), 'nothing');
});
test('whoever goes hungry takes food, whoever is poor and careless takes coin, and most take nothing', () => {
  const holds = { food: 20, coin: 50, eggs: 6, 'arm 1': 1 },
    hungry = tempted(holds, { care: 0.7, hungry: 1, poor: 0.5 }),
    poor = tempted(holds, { care: 0.1, hungry: 0, poor: 1 });
  assert.ok(hungry.food > 0 && !hungry.coin, 'and not the silver');
  assert.ok(poor.coin === 50 && !poor.food);
  for (const took of [hungry, poor]) assert.ok(full(took) <= 9, 'two arms carry no more');
  assert.equal(tempted(holds, { care: 0.5, hungry: 0.2, poor: 0.3 }), null);
  assert.equal(tempted({}, { care: 0, hungry: 1, poor: 1 }), null);
  let n = 0;
  for (let i = 0; i < 1000; i++) n += !!tempted(holds, { care: (i % 10) / 10, hungry: 0, poor: Math.floor(i / 10) % 10 / 10 }); // prettier-ignore
  assert.ok(n > 50 && n < 450, `${n} of 1000`);
});
test('nobody looks in on the day one left; an open door and a place near people bring them', () => {
  assert.equal(looksIn(50, true, 1), 0);
  assert.ok(looksIn(100, true, 10) > 2 * looksIn(100, false, 10));
  assert.ok(looksIn(3000, false, 10) < 0.05 * looksIn(100, false, 10));
  assert.ok(yields({ care: 0.9, hungry: 0 }) > yields({ care: 0.1, hungry: 1 }) + 0.5);
  assert.equal(sorry({ care: 0.9, hungry: 0.9 }), 0, 'not while there is nothing at home');
});
test('every piece can be drawn, and a chest stands open or shut', () => {
  for (const [kind, P] of Object.entries(PIECES))
    for (const more of [{}, { ajar: true, fill: 0.7, laid: true }]) {
      const b = new Mason(0.4);
      furnish(b, { items: [{ kind: P.draw, k: 0.3, x: 0, z: 0, yaw: 0, top: 2.6, ...more }], who: { lit: true, dyes: [3, 0, 5] }, room: cabin }); // prettier-ignore
      assert.ok(b.geometry().attributes.position.count > 50, kind);
      if (kind !== 'chair') assert.ok(b.solids.length, `${kind} is in the way`);
    }
});

// ------------------------------------------------------------------ the cabin's days, with a place and people made up for it
const tag = () => ({
  style: {},
  append() {},
  setAttribute() {},
  addEventListener() {},
  replaceChildren() {},
});
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
const { OwnRoom } = await import('../js/ownroom.js');
function place({ people, r = 0 }) {
  const notes = [],
    house = { food: 0, wood: 0, eggs: 0 },
    N = { id: 'farm', x: 40, z: 0 }, // a farm has no r, as in base/residents.js
    F = {
      at: () => people,
      one: l => l[0],
      person: id => people.find(p => p.id === id),
      hungry: p => p.hungry,
      poor: p => p.poor,
      watched: () => 0,
    },
    words = [], // whose word was kept or broken
    trade = {
      needs: { people: F, put: (_, k, n) => (house[k] += n), count: (_, k) => house[k] },
      nearNode: () => N,
      owns: { word: (id, kept) => words.push([id, kept]), s: { yours: [] } },
      s: { nodes: { farm: {} } },
      r: () => r,
      note: (kind, o, more) => (notes.push({ id: notes.length, kind, ...more }), notes.at(-1)),
    },
    g = { roads: { trade, works: {} }, ledger: { touch() {} }, hint() {}, shell: {} },
    o = { id: 'b1', kind: 'cabin', owner: 'you', x: 0, z: 0, yaw: 0, done: 1, lives: [], has: [{ kind: 'chest', x: 1, z: 1, yaw: 0, holds: { food: 20, coin: 40 } }] }, // prettier-ignore
    chest = o.has[0],
    coin = () => (chest.holds.coin ?? 0) + people.reduce((n, p) => n + p.coin, 0);
  return { o, notes, words, chest, house, coin, room: new OwnRoom(g), trade };
}
const poor = () => ({ id: 'p1', name: 'Ada', care: 0.1, hungry: 0, poor: 1, coin: 0, bread: 0 });

test('somebody poor takes the coin, it is theirs then, and nobody else comes while that is open', () => {
  const w = place({ people: [poor()] });
  w.room.dawn(w.o, 301, 1);
  assert.equal(w.notes.length, 0, 'not on the day one left');
  w.room.dawn(w.o, 302, 5);
  assert.equal(w.notes[0].kind, 'took from a chest');
  assert.equal(w.o.lost.by, 'p1');
  assert.equal(w.coin(), 40);
  assert.ok(w.chest.ajar && w.o.open, 'and one can see it');
  for (let d = 303; d < 320; d++) w.room.dawn(w.o, d, d - 300);
  assert.equal(w.notes.filter(n => n.kind === 'took from a chest').length, 1);
});
test('however far off a farm is, few look in there on any one day', () => {
  const w = place({ people: [poor()], r: 0.2 });
  for (let d = 302; d < 340; d++) w.room.dawn(w.o, d, d - 300);
  assert.equal(w.notes.length, 0);
});
test('asked for it, they bring it back, and what the chest will not hold stays with them', () => {
  const w = place({ people: [poor()] });
  w.room.dawn(w.o, 302, 5);
  Object.assign(w.o.lost, { asked: w.o.lost.e, wants: 302 });
  w.chest.holds = { food: 39.7 }; // one's own grain has gone in since
  w.room.dawn(w.o, 304, 1);
  assert.equal(w.notes.at(-1).kind, 'brought it back');
  assert.deepEqual(w.words, [['p1', true]]);
  assert.ok(full(w.chest.holds) <= ROOM);
  assert.ok(w.chest.holds.coin > 0 && w.chest.holds.coin < 40);
  assert.equal(w.coin(), 40);
});
