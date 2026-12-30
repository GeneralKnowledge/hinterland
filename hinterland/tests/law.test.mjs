// The traveller before the law (js/law.js): what a city has heard, being judged there, being shut out and let in again; and being talked to in Birchholt.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {}, replaceChildren() {}, querySelector: () => ({}) }); // prettier-ignore
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
await import('hinterland/js/lands.js');
const { Law } = await import('hinterland/js/law.js'),
  { Village } = await import('hinterland/js/village.js');

// A city with a gate, somebody in its seat, and nothing else.
function game() {
  const own = { city: 0 },
    g = {
      day: 300.3,
      date: () => g.day,
      st: { x: 0, z: 240, T: 0.3, seed: 5, evil: 0, fame: {}, bag: { coin: 100, food: 9 }, book: {} },
      shell: {
        aside: l => ((g.shell.sheet = l), l.start()),
        play: () => (g.shell.sheet = null),
        blink: f => f(),
      },
      ledger: { s: { deeds: [] }, note: (kind, day, x, z, o) => g.ledger.s.deeds.push({ kind, day, ...o }) },
      fight: { wake() {} },
      crowd: {},
      life: {},
      folk: () => [],
      hint: t => (g.said = t),
      visit: at => Object.assign(g.st, at),
      craft: { dark: () => 0 },
      woods: { people: { list: [] }, villages: [] },
      roads: {
        bodies: new Map(),
        world: {},
        trade: {
          cases: { town: { find: () => null, is: () => null } },
          purses: { put: (id, n) => (g.purse = (g.purse ?? 0) + n) },
          set: { sides: { free: { seat: 'town' } } },
          s: { nodes: { town: { stock: { wares: 0 } } }, sides: { free: { ruler: { name: 'Bren', just: 0.5, bold: 0.5, greed: 0.5, since: 0 } } }, wanted: { free: { you: { heat: 2 } } } }, // prettier-ignore
          caught() {},
          advance() {},
        },
      },
    };
  g.cities = [{ side: 'free', title: 'Hartholm', built: true, at: { x: 0, z: 0 }, gates: [{ at: { x: 0, z: 232 } }], site: { most: 232, outside: (x, z) => Math.max(0, Math.hypot(x, z) - 232) }, front: () => ({ x: 0, z: 47 }), outside: () => ({ x: 0, z: 294 }), world: { s: { folks: { city: {} }, you: own }, own: f => own[f], you: f => own[f] } }]; // prettier-ignore
  g.village = { ready: false };
  g.law = new Law(g);
  return g;
}
const press = (g, like) => {
    const l = g.law.lines.find(x => x.act && like.test(x.act[0]));
    assert.ok(l, `${like} in ${JSON.stringify(g.law.lines)}`);
    l.act[1]();
  },
  offered = g => g.law.hands(g.st).map(h => h.label);

test('a city that has heard nothing asks for nothing, and one that has can be gone to', () => {
  const g = game();
  assert.deepEqual(offered(g), []);
  assert.equal(g.law.takes({ world: g.cities[0].world, p: { job: 'guard' } }), null);
  g.law.heard('free', 1.5);
  assert.deepEqual(offered(g), ['Give yourself up']);
  assert.ok(g.law.takes({ world: g.cities[0].world, p: { job: 'guard' } }));
  assert.equal(g.law.takes({ world: g.cities[0].world, p: { job: 'weaver' } }), null);
  g.law.trial('free');
  press(g, /It was me/);
  assert.equal(g.law.city('free').record.length, 1);
  assert.deepEqual(g.law.city('free').known, []);
  assert.equal(g.roads.trade.s.wanted.free.you, undefined);
  assert.equal(g.law.bars(g.cities[0]), null);
});

test('the same event is held against somebody once', () => {
  const g = game();
  g.ledger.s.deeds.push({ id: 7, kind: 'robbed', dead: 0 });
  g.law.heard('free', 1, 7);
  g.law.heard('free', 1, 7);
  assert.deepEqual(g.law.city('free').known.map(x => x.kind), ['robbed']); // prettier-ignore
});

test('whoever will not stop is put outside, and comes in again by waiting, giving and doing good', () => {
  const g = game();
  let n = 0;
  while (!g.law.city('free').out && n++ < 9) {
    g.law.heard('free', 2.5);
    g.law.trial('free', true);
    press(g, /wrong one/);
    press(g, /Go|Walk/);
  }
  assert.ok(n > 1 && n < 7, `after ${n}`);
  assert.ok(g.st.bag.coin >= 0);
  assert.ok(g.law.bars(g.cities[0]) < -0.15, 'the gate is shut');
  g.st.z = 100;
  assert.ok(g.law.bars(g.cities[0]) < -0.45, 'and inside they are chased');
  g.st.z = 240;
  assert.deepEqual(offered(g), ['Call up to the gate']);
  const ask = () => {
    g.law.hands(g.st)[0].act();
    press(g, /Ask whether/);
  };
  g.day += 2;
  ask();
  assert.ok(g.law.city('free').out, 'not after two days');
  g.st.bag.coin = 50;
  g.law.hands(g.st)[0].act();
  for (let i = 0; i < 4; i++) press(g, /Give 10/);
  assert.equal(g.st.bag.coin, 10);
  g.law.good('free');
  g.law.good('free');
  g.day += 60;
  ask();
  assert.equal(g.law.city('free').out, null);
  assert.equal(g.law.bars(g.cities[0]), null);
});

test('somebody new in the seat may see it differently, and whoever has the seat stands before nobody', () => {
  const g = game();
  g.law.city('free').out = { day: 300, need: 90, coin: 0, asked: 300, good: 0 };
  g.day += 5;
  g.roads.trade.s.sides.free.ruler = { name: 'Orr', just: 0.5, bold: 0.5, greed: 0.5, since: 303 };
  g.law.hands(g.st)[0].act();
  press(g, /Ask whether/);
  assert.equal(g.law.city('free').out, null);
  g.law.city('free').out = { day: 300, need: 90, coin: 0, asked: 300, good: 0 };
  g.roads.trade.s.sides.free.ruler.you = true;
  assert.equal(g.law.bars(g.cities[0]), null);
  assert.deepEqual(offered(g), []);
});

test('in Birchholt one is called, answers, and is not spoken to once one has been sent away', () => {
  const g = game();
  g.day = 260;
  g.village = new Village(g, { world: () => null });
  g.village.keys();
  const { L, b } = g.village,
    house = L.rest.homes.find(h => b.members(h).length && b.place(h) === L.at.town && L.has(h, 'coin') > 12);
  assert.equal(g.law.talks(L.judge(), () => {}), null); // prettier-ignore
  let said = '';
  for (let i = 0; i < 300 && !g.law.banished; i++) {
    if (i % 5 === 0) g.village.robs(house, { what: 'coin', n: 6, seen: 1 });
    const judge = L.judge(), // whoever it is by then: a leader may be pushed out meanwhile
      t = L.law.charge && judge && g.law.talks(judge, x => (said = x));
    if (t) {
      assert.ok(t.only && t.lines.filter(x => x.act).length === 3);
      t.lines.find(x => x.act).act[1]();
      assert.ok(said.length > 20 && !/undefined|null/.test(said), said);
    }
    g.day++;
    g.village.keys();
  }
  assert.ok(g.law.banished);
  assert.ok(g.law.notes().some(x => /sent away from Birchholt/.test(x.text)));
  const cold = L.grown().find(p => !L.apart(p) && p !== L.judge() && L.feel(p, L.you) < 0.3);
  assert.ok(g.law.talks(cold).only);
  assert.ok(
    !/undefined|null/.test(JSON.stringify(g.law.talks(L.judge()).lines.map(x => x.text ?? x.act[0]))),
  );
});

test('what somebody lost is judged like the rest, and whoever paid for what another did is cleared later', () => {
  const g = game(),
    c = { id: 4, kind: 'theft', worth: 5, by: 'you', to: 'x', thinks: 'you', sure: 1 },
    ends = [];
  g.roads.trade.cases.town = {
    find: id => (id === 4 ? c : null),
    is: () => ({ coin: 0 }),
    stands: k => k.sure > 0.5,
    settled: (id, end) => ends.push(end),
  };
  g.law.accused('free', c);
  g.law.accused('free', c);
  assert.equal(g.law.city('free').known.length, 1);
  c.sure = 0.2;
  g.law.trial('free');
  press(g, /wrong one/);
  assert.deepEqual(ends, ['cleared']);
  assert.equal(g.law.city('free').record.length, 0);
  c.sure = 1;
  g.law.accused('free', c);
  g.law.trial('free');
  press(g, /wrong one/);
  assert.equal(ends.length, 2);
  assert.equal(g.law.city('free').record.length, 1);
  g.hint ??= () => {};
  g.law.righted('free', c);
  assert.equal(g.law.city('free').record.length, 0);
});
