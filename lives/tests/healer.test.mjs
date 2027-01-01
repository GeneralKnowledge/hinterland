// Somebody who goes to live in the wood and heals (healer.js): how it comes about, what the medicine is made from, and what is known of it.
import '../../hinterland/tests/hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Book } = await import('record/book.js'),
  { check } = await import('record/form.js'),
  { terse, wordy } = await import('record/keep.js'),
  { Lives } = await import('lives/days.js'),
  { grows } = await import('lives/healer.js'),
  { found } = await import('hinterland/js/village/found.js');

function world(seed) {
  const o = found({ seed, town: { name: 'Town', at: [0, 0] }, village: { name: 'Village', at: [0, 900] } }),
    L = new Lives(new Book(o.world), o.at);
  L.healer.begin([200, 0]);
  return L;
}
const live = (L, n, f) => {
  for (let i = 0; i < n; i++) {
    L.step();
    f?.();
  }
  return L;
};
const until = (L, f, most = 900) => {
  for (let i = 0; i < most && !f(); i++) L.step();
  assert.ok(f(), 'it came to that');
};

test('somebody becomes it in nearly every world, not always the same kind of person, and stays one of their family', () => {
  const who = [];
  for (let seed = 1; seed <= 14; seed++) {
    const L = live(world(seed), 120),
      { b, healer } = L;
    assert.deepEqual(check(b.w), []);
    if (!healer.id) continue;
    const e = b.w.events.findLast(x => x.kind === 'withdrew');
    assert.equal(e.by, healer.id);
    assert.ok(L.people().includes(healer.id) && L.apart(healer.id));
    who.push(e.more.reason);
  }
  assert.ok(who.length >= 12, `${who.length} of 14`);
  assert.ok(new Set(who).size > 1);
});

test('whoever is treated is up sooner, and food and coin still add up', () => {
  const days = { with: [], without: [] };
  for (let seed = 1; seed <= 8; seed++) {
    const L = world(seed),
      { b } = L;
    live(L, 300);
    for (const e of b.w.events.filter(x => x.kind === 'healed')) days.with.push(e.day - b.get(e.why[0]).day);
    const { sums } = L.rest;
    assert.ok(Math.abs(L.food() - (sums.begun + sums.grown - sums.eaten + sums.given)) < 1e-6);
    assert.equal(L.coin(), L.rest.coin);
    for (const n of Object.values(L.rest.healer.stock)) assert.ok(n >= 0 && n <= 12);
  }
  const mean = days.with.reduce((a, n) => a + n, 0) / days.with.length;
  assert.ok(days.with.length > 20 && mean < 8, `${days.with.length} healed after ${mean} days`); // left alone it is ten
});

test('whoever gets well after they have left their house owes nobody anything, and the day goes on', () => {
  const L = world(4),
    { healer, b } = L;
  until(L, () => healer.id && L.people().some(p => L.mayGo(p) && b.get(p).ill === null && p !== healer.id));
  const p = L.people().find(q => L.mayGo(q) && b.get(q).ill === null && q !== healer.id),
    ill = b.tell('ill', { by: p, place: b.place(p), w: 1 });
  healer.s.under[p] = { ill, by: healer.id };
  L.goesOff(p, 'wild');
  assert.equal(L.home(p), null);
  healer.well(p, ill);
  assert.ok(b.w.events.some(e => e.kind === 'healed' && e.to === p));
  assert.equal(L.coin(), L.rest.coin);
});

test('without flowers and mushrooms there is no medicine, and what the traveller picks is gone', () => {
  const L = world(4),
    { healer, b } = L;
  until(L, () => healer.id);
  until(L, () =>
    healer.s.patches.some((o, i) => o.ready <= b.day && grows(o.what, b.day) && !healer.s.round.includes(i)),
  );
  const i = healer.s.patches.findIndex(
    (o, k) => o.ready <= b.day && grows(o.what, b.day) && !healer.s.round.includes(k),
  );
  assert.ok(healer.picks(i));
  assert.ok(!healer.picks(i));
  live(L, 60, () => {
    Object.assign(healer.s, { made: 0, stock: { flowers: 0, mushrooms: 0 } });
  });
  const since = b.day - 58;
  assert.ok(!b.w.events.some(e => e.kind === 'healed' && e.day > since + 20));
  if (healer.id) {
    healer.given({ flowers: 4, mushrooms: 2 });
    L.step();
    assert.ok(healer.s.made > 0 || healer.s.call);
    assert.ok(L.feel(healer.id, L.you) > 0);
  }
});

test('the traveller’s medicine is remembered as theirs, for good or ill', () => {
  const L = live(world(6), 40),
    { b, healer } = L,
    p = L.people().find(
      q => L.age(q) > 20 && L.age(q) < 40 && q !== healer.id && b.members(L.home(q)).length > 1,
    );
  b.get(p).ill = b.tell('ill', { to: p, place: b.place(p) });
  assert.ok(healer.treats(p));
  assert.ok(!healer.treats(p));
  until(L, () => !b.is(p) || !b.get(p).ill, 60);
  const e = b.w.events.findLast(x => ['healed', 'lostone'].includes(x.kind) && x.to === p);
  assert.equal(e.by, L.you);
  if (b.is(p)) assert.ok(L.feel(p, L.you) > 0.2);
});

test('nobody knows of a killing in the wood until somebody comes there; later another may go', () => {
  const L = live(world(3), 1),
    { b, healer } = L;
  until(L, () => healer.id);
  const old = healer.id;
  healer.slain();
  const { killed } = healer.s;
  assert.equal(healer.id, null);
  assert.equal(L.grown().filter(p => b.knows(p, killed)).length, 0);
  live(L, 45);
  const k = b.w.knows.find(x => x.of === killed && x.who !== old);
  assert.ok(k && L.believed(k).by === null, 'they know that, and not who');
  until(L, () => healer.id && healer.id !== old);
  assert.deepEqual(check(b.w), []);
});

test('it goes on the same after being put away', () => {
  const a = live(world(2), 70),
    c = new Lives(new Book(wordy(JSON.parse(JSON.stringify(terse(a.b.w))))));
  for (const L of [a, c]) live(L, 60);
  assert.equal(JSON.stringify(terse(c.b.w)), JSON.stringify(terse(a.b.w)));
});
