// What houses remember (base/dwelt.js), and what that does on a city street, in the two villages and on the farms.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { dwells, marked, past, tells, lived, razed } = await import('base/dwelt.js'),
  { Street, YEAR } = await import('hinterland/js/street/rules.js'),
  { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { arrange } = await import('base/household.js');

const one = { id: 'a', name: 'Ana', trade: 'farmer', kids: 2 },
  two = { id: 'b', name: 'Bek', trade: 'weaver', kids: 0 };
test('whoever moves in finds what was left, and those who stay do not mind their own dead', () => {
  const book = {};
  assert.equal(past(book, 3, 0).before, null);
  dwells(book, 3, one, 0);
  marked(book, 3, 'violence', 50, 'Ana');
  assert.equal(past(book, 3, 60).dread, 0, 'it is their own');
  dwells(book, 3, null, 61, 'went away');
  const empty = past(book, 3, 61);
  assert.ok(empty.dread > 0.5 && empty.years === null);
  assert.deepEqual(tells(empty), [], 'nobody is there to say anything');
  dwells(book, 3, two, 70);
  const p = past(book, 3, 80);
  assert.equal(p.before.name, 'Ana');
  assert.equal(p.kids, 2);
  assert.ok(p.dread < empty.dread && past(book, 3, 70 + 5 * YEAR).dread < 0.05, 'it fades');
  assert.ok(tells(p).some(l => l.includes('Ana')));
  assert.equal(tells(past(book, 3, 70 + 4 * YEAR)).length, 0, 'after some years it is simply their house');
  razed(book, 3);
  assert.equal(past(book, 3, 80).before, null);
});
test('a room shows who was there before: heights at the door, one thing of the old trade', () => {
  const room = { pts: [[-2.6, -1.9], [2.6, -1.9], [2.6, 1.9], [-2.6, 1.9]], high: 2.05, top: 3.9, door: { x: 0.5, z: -1.9, wide: 0.95 } }; // prettier-ignore
  let cuts = 0,
    tools = 0;
  for (let i = 0; i < 20; i++) {
    const now = { seed: i / 20, trade: 'weaver', heads: 2, means: 0.3, years: 20 },
      kinds = who => arrange(room, who).items.map(p => p.kind),
      who = lived({ ...now }, { years: 0.5, kids: 3, before: { trade: 'fisher', kids: 3, ago: 40 } });
    assert.equal(who.years, 0.5);
    cuts += kinds(who).includes('heights') && !kinds(now).includes('heights');
    tools += JSON.stringify(arrange(room, who).items).includes('"net"');
  }
  assert.ok(cuts > 10 && tools > 10, `${cuts} ${tools}`);
});
test('on a street every door knows who lives behind it, and nobody hurries into a house where somebody was killed', () => {
  const homes = Array.from({ length: 24 }, (_, i) => ({ i, x: i % 2 ? 4.6 : -4.6, z: 6 + 6 * i, yaw: 0, s: 6 + 6 * i, side: i % 2 ? 4.6 : -4.6 })), // prettier-ignore
    S = new Street({ homes, along: { long: 150, half: 5, at: (s, a, way) => (way ? [a, s, 0, 1] : [a, s]) }, gate: [0, 170, 0, 1], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar'], ['ana', 'ek', 'is']], from: ['Birchholt'] }, { seed: 2, day: 0, past: 0 }); // prettier-ignore
  let had = 0;
  for (let d = 1; d < YEAR * 5; d++) {
    S.advance(d + 0.5);
    if (d % 40 === 0)
      for (const h of S.houses) if (h.home !== null && S.book[h.home].now) assert.ok(S.s.houses[S.book[h.home].now.id]); // prettier-ignore
  }
  for (const { i } of homes) had += S.book[i]?.had.length ?? 0;
  assert.ok(had > 2, `${had} left a house`);
  assert.deepEqual(JSON.parse(JSON.stringify(S.book)), S.book, 'it can be saved');
});
test('a farmhouse outlives its family: it stands empty, is mended by whoever comes, or falls in', () => {
  const set = net();
  let stood = 0,
    taken = 0,
    fell = 0;
  // whether anybody comes for an empty house hangs on every small thing in a land: so lands are looked at until it has happened in one
  for (const seed of [5, 77, 6, 78, 7, 79, 2, 11, 3, 12, 8, 13, 15, 14]) {
    if (stood > 0 && taken > 0) break;
    const t = new Trade(set, new Ledger({}), seed, null, 200),
      f = new Farms(sites, () => t);
    t.advance(260);
    f.begin(seed, 260);
    let was = new Set();
    for (let d = 261; d < 261 + 96 * 5; d++) {
      t.advance(d);
      f.advance(d);
      const now = new Set();
      for (const o of sites) {
        const A = f.s.at[o.id];
        for (const i in A.empty) {
          now.add(o.id + '/' + i);
          assert.ok(!A.homes.some(h => h.i === +i), 'nobody lives in an empty house');
          assert.ok(f.fell(A, i) < 1);
        }
      }
      stood += [...now].filter(k => !was.has(k)).length;
      for (const k of was)
        if (!now.has(k)) {
          const [id, i] = [k.slice(0, k.lastIndexOf('/')), +k.slice(k.lastIndexOf('/') + 1)],
            h = f.home({ id }, i);
          if (h) {
            taken++;
            assert.ok(h.stood && h.built > 0.05, 'they begin with what is there');
          } else fell++;
        }
      was = now;
    }
  }
  assert.ok(stood > 0 && taken > 0, `${stood} ${taken} ${fell}`);
});
