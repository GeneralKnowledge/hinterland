// Thieves who find each other on a street (js/street/guild.js): nobody puts them there, no coin comes from nowhere, and what they want done is really so.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Street } = await import('../js/street/rules.js'),
  { Site } = await import('../js/cities.js'),
  { Cases } = await import('base/cases.js'),
  { Memory } = await import('base/memory.js'),
  { along: onto, long } = await import('base/townplan.js');
const bends = [[40, 10], [75, 22], [104, 14], [140, 40], [150, 82]], // prettier-ignore
  along = Site.prototype.street({ half: 5.4, at: d => onto(bends, -d).slice(0, 2) }, 0, long(bends)),
  N = 54,
  homes = Array.from({ length: N }, (_, i) => {
    const s = 6 + (i * (along.long - 12)) / N,
      side = (i % 2 ? 1 : -1) * 4.6,
      [x, z, dx, dz] = along.at(s, side, true);
    return { i, x, z, yaw: Math.atan2(-dz * side, dx * side), s, side };
  }),
  [gx, gz, ux, uz] = along.at(along.long + 20, 0, true);
// A street with a judge, and a book of what was done there.
function city(seed, just = 0.5) {
  const s = {},
    ids = id => +String(id).slice(1),
    trade = {
      s,
      day: 0,
      node: {},
      court: () => ({ holder: () => ({ name: 'Odo', just, bold: 0.5, greed: 0.4 }) }),
      r: () => S.r('court'),
      residents: {
        person(id) {
          if (id === 'you') return { id, name: 'you', coin: 9, bread: 3 };
          const p = S.s.people[ids(id)],
            h = p && S.of(p);
          return p ? { id, name: p.name, coin: h.coin / 4, bread: h.bread / h.folk.length, care: p.kind } : undefined; // prettier-ignore
        },
      },
    };
  trade.lives = new Memory({}, () => trade.day);
  const cases = new Cases(trade, 'here', 'us');
  trade.accused = [];
  trade.onAccused = (side, c) => trade.accused.push(c.id);
  const S = new Street({ homes, along, gate: [gx, gz, ux, uz], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar', 'Il'], ['ana', 'ek', 'is']], from: ['Birchholt'], lives: () => trade.lives, cases: () => cases, mind: id => 'p' + id, local: ids }, { seed, day: 0, past: 0 }); // prettier-ignore
  let day = 0;
  const go = n => {
    for (let i = 0; i < n; i++) {
      trade.day = ++day;
      S.advance(day);
    }
  };
  return { S, G: S.guild, cases, trade, go };
}
// A street that has a guild, made as it makes itself, only sooner: two who took something, and have nothing.
function guild(seed = 2) {
  const c = city(seed);
  c.go(4);
  const poor = c.S.houses.filter(h => c.S.head(h).kind < 0.8 && h.trade !== 'guard').sort((a, b) => a.coin - b.coin); // prettier-ignore
  for (const h of poor.slice(0, 5)) {
    h.coin = 1;
    const p = c.S.head(h);
    c.cases.done({ day: c.S.date, by: 'p' + p.id, to: 'p' + c.S.head(poor.at(-1)).id, what: 'coin', worth: 1, saw: [], place: 'here' }); // prettier-ignore
    p.bold = 0.9;
  }
  for (let i = 0; i < 160 && !c.G.on; i++) c.go(1);
  assert.ok(c.G.on, 'they have found each other');
  return c;
}
const sum = S => S.houses.reduce((n, h) => n + h.coin, 0) + (S.guild.s?.box ?? 0);

test('most streets have none, some do, and nobody who is a child or has enough is asked', () => {
  let some = 0;
  for (const seed of [2, 5]) {
    const { S, G, go } = city(seed);
    for (let d = 0; d < 180; d++) {
      go(1);
      for (const m of G.s?.folk ?? []) if (m.day === S.s.d) assert.ok(S.age(S.s.people[m.id]) >= 16);
      if (G.on) some++;
    }
  }
  assert.ok(some < 360);
});
test('what they take, share and pay is the coin that was there', () => {
  const { S, G, cases } = guild(),
    before = sum(S);
  // only their own nights, or the whole street earns and spends as well
  for (let i = 0; i < 60; i++) {
    S.s.d++;
    G.day();
  }
  assert.ok(Math.abs(sum(S) - before) < 0.5, `${before} and ${sum(S)}`);
  assert.ok(cases.s.next > 8, 'and they were out');
});
test('they come to nothing when nobody is left, and the box is shared out', () => {
  const { S, G } = guild(),
    before = sum(S);
  G.s.folk = G.s.folk.slice(0, 1);
  G.day();
  assert.equal(G.s, null);
  assert.ok(Math.abs(sum(S) - before) < 0.5);
});
test('whoever took something and was not caught is noticed; nobody else is', () => {
  const { S, G, cases, go } = guild();
  assert.ok(!G.notices());
  cases.done({ day: S.date, by: 'you', to: 'p' + S.head(G.marks()[0]).id, what: 'coin', worth: 2, saw: [], place: 'here' }); // prettier-ignore
  go(1);
  if (!G.on) return;
  assert.ok(G.notices());
  G.meets(G.s.folk[0].id);
  assert.ok(!G.notices());
  G.answers(false);
  assert.ok(!G.notices(), 'and is left alone for a while');
});
test('somebody who is to be judged is let go once whoever lost something has enough for it', () => {
  const { S, G, cases, trade } = guild();
  G.s.box = 8;
  const by = G.s.folk[0].id,
    to = S.head(G.marks()[0]).id,
    c = cases.done({ day: S.date, by: 'p' + by, to: 'p' + to, what: 'coin', worth: 6, saw: ['p' + to], place: 'here' }); // prettier-ignore
  cases.brings(c.id, S.date);
  assert.deepEqual(trade.accused, [], 'that is not about you');
  const w = G.work();
  assert.equal(w.kind, 'free');
  assert.equal(w.who, by);
  assert.ok(w.n > 6);
  assert.equal(G.takes(w), 2, 'as much as there is in the box');
  assert.equal(G.stands(), 'open');
  const had = S.of(S.s.people[to]).coin;
  G.quiets(c.id, w.n);
  assert.equal(S.of(S.s.people[to]).coin, had + 4 * w.n);
  assert.equal(cases.find(c.id), null);
  assert.equal(G.stands(), 'done');
  G.thanks();
  assert.equal(G.you.trust, 1);
});
test('a burnt book sets free whoever was in it', () => {
  const { S, G } = guild(),
    lender = S.houses.find(h => S.rank(h) === 'seat' && !h.folk.some(i => G.has(i))) ?? G.marks()[0],
    l = S.houses.filter(h => h !== lender).slice(0, 3);
  for (const h of l) S.s.debts.push({ owes: h.id, owed: lender.id, n: 10, day: S.s.d, why: null });
  assert.ok(G.owe(lender).length >= 3);
  G.burns(lender.id);
  assert.equal(G.owe(lender).length, 0);
});
test('told to a guard: one who is paid has heard nothing, another lifts the board', () => {
  const a = guild();
  a.G.s.paid = a.S.head(a.S.houses.find(h => h.trade === 'guard')).id;
  const n = a.G.s.folk.length;
  assert.equal(a.G.told().heard, false);
  assert.equal(a.G.s.folk.length, n);
  const b = guild();
  for (let i = 0; i < 40 && !b.G.s.took.length; i++) b.go(1);
  if (!b.G.on || !b.G.s.took.length) return;
  b.G.s.paid = null;
  const head = b.G.s.head,
    before = sum(b.S);
  assert.equal(b.G.told().heard, true);
  assert.ok(!b.G.has(head));
  assert.ok(b.cases.s.open.some(c => c.brought !== undefined && c.thinks === 'p' + head));
  assert.ok(Math.abs(sum(b.S) - before) < 0.5);
});
test('it is all in what is kept of the street', async () => {
  const { pack, unpack } = await import('../js/street/pack.js'),
    { S } = guild();
  assert.deepEqual(
    unpack(JSON.parse(JSON.stringify(pack(S.s)))).guild,
    JSON.parse(JSON.stringify(S.s.guild)),
  );
});
