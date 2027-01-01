import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ASKS, CALLS, CORNERS, WAYS, kept, land, mixed, named, thinned } from '../../base/faraway.js';
import { WORDS } from '../words.js';
import { check } from '../../record/form.js';
import { run } from '../tools/afar.mjs';

const mean = l => l.reduce((n, v) => n + v, 0) / l.length;

test('a far land is always the same one, answers every question once, and no two are quite alike', () => {
  const all = Array.from({ length: 300 }, (_, i) => land(`far ${i * 7 + 1}`));
  assert.deepEqual(land('far 12'), land('far 12'));
  for (const l of all) {
    assert.deepEqual(l.ways.map(w => WAYS[w].ask).sort(), Object.keys(ASKS).sort());
    assert.ok(l.said && l.call.every(c => CALLS[c]));
  }
  assert.equal(new Set(all.map(l => l.said)).size, Object.keys(CORNERS).length, 'from every corner');
  assert.ok(new Set(all.map(l => l.ways.join())).size > 200);
});
test('names of there can be said here, and a mixed one has something of both', () => {
  for (let i = 1; i < 200; i++) {
    const a = named(`far ${i}`, i % 2, (i * 0.37) % 1);
    assert.match(a, /^[A-Z][a-z]{1,11}$/);
    assert.match(mixed(a, i % 2 ? 'Hildburh' : 'Wulfric'), /^[A-Z][a-z]{2,12}$/);
  }
  assert.deepEqual(kept(thinned({ staff: 1, shoesoff: 0.2 }, 0.5)).length, 1);
});
// Six villages over ten years, each with a fair chance of a family that goes back to somebody who came long ago.
const worlds = [1, 2, 3, 4, 5, 6].map(s => run(s, 10, null, { past: true }));

test('they live among the others: everything adds up, and nobody has more than they brought', () => {
  for (const L of worlds) {
    assert.deepEqual(check(L.b.w), []);
    assert.equal(L.coin(), L.rest.coin);
    for (const o of L.afar.r.came) {
      assert.ok(o.day <= L.b.day);
      if (o.end !== null) assert.ok(['died', 'went on', 'not welcome'].includes(o.how), o.how);
    }
    for (const e of L.b.w.events)
      if (WORDS[e.kind] && /camefar|askedabout|mocked|tookup|oneofus|school|oursnow/.test(e.kind))
        assert.ok(!/undefined|null/.test(WORDS[e.kind](e).join('')), e.kind);
  }
  assert.ok(
    worlds.some(L => L.afar.r.came.some(o => o.taken !== null && o.e)),
    'somebody was taken in',
  );
});
test('it thins out from one generation to the next, and even so the family is not quite like the others', () => {
  const by = [[], [], [], [], []],
    others = [];
  for (const L of worlds)
    for (const p of L.people()) {
      if (L.age(p) < 14) continue;
      const r = L.afar.root(p),
        n = kept(L.afar.of(p)?.has).length;
      (r ? (by[r.way.length] ??= []) : others).push(n);
    }
  assert.ok(mean(by[0]) > 9, 'whoever came does everything as at home');
  const young = by.slice(2).flat();
  assert.ok(young.length > 4);
  assert.ok(mean(by[0]) > mean(by[1]) + 1 && mean(by[1]) > mean(young), `${by.map(l => mean(l))}`);
  assert.ok(mean(young) > 2 * mean(others) + 1, `${mean(young)} against ${mean(others)}`);
});
test('a family says what it knows of it, and nobody else speaks as if they came from there', () => {
  let n = 0;
  for (const L of worlds)
    for (const p of L.people()) {
      const l = L.afar.lines(p),
        r = L.afar.root(p);
      for (const x of l) assert.ok(x.text && !/undefined|null|NaN/.test(x.text + x.small), x.text);
      if (r?.way.length > 1 && L.age(p) > 12 && l.length) n++;
      if (r) assert.equal(r.way.length, r.way.indexOf(r.o.p) + 1);
      else assert.ok(!l.some(x => /came from far away once|^I come from/.test(x.text)));
    }
  assert.ok(n > 2);
});
test('whoever is looked at askance has reason to go, and some do; others teach, and a school can outlive its master', () => {
  const L = worlds.find(L => L.afar.r.came.some(o => o.end === null)),
    o = L.afar.r.came.findLast(o => o.end === null),
    { b } = L,
    w = kept(L.afar.of(o.p).has).find(x => WAYS[x].art),
    l = L.grown().filter(p => p !== o.p && b.place(p) === b.place(o.p) && !L.afar.root(p)).slice(0, 5); // prettier-ignore
  L.afar.r.schools.forEach(s => (s.end ??= b.day));
  L.afar.r.schools.push({ place: b.place(o.p), way: w, by: o.p, first: o.p, l, since: b.day, end: null });
  assert.equal(L.afar.practice(o.p).by, o.p);
  assert.ok(l.every(p => L.afar.practice(p).way === w));
  for (const p of l) {
    L.shift(p, o.p, 0.8, null);
    L.afar.r.of[p] = { from: o.land, has: { ...L.afar.of(p)?.has, [w]: 0.7 } };
  }
  L.die(o.p, 'age');
  for (let i = 0; i < 3; i++) L.step();
  const s = L.afar.r.schools.at(-1);
  assert.ok(s.end === null && l.includes(s.by), 'one of them goes on with it');
});
test('whoever leads a place is looked at: one of them at its head, and the others come to do as they do', () => {
  const doing = (L, place, A) => mean(L.grown().filter(q => L.b.place(q) === place && L.home(q) !== L.home(A) && !L.afar.root(q)).map(q => kept(L.afar.of(q)?.has).length)), // prettier-ignore
    more = [];
  for (let seed = 21; more.length < 3 && seed < 60; seed++) {
    const L = run(seed, 1, null, { past: true }),
      { b } = L,
      A = L.grown().find(p => kept(L.afar.of(p)?.has, 0.35).length > 2 && L.afar.root(p) && L.age(p) < 45),
      o = A && L.posts().find(x => x.what === 'leader' && x.of === b.place(A));
    if (!o) continue;
    b.pass(o.id, 'held', A, null);
    for (const q of L.grown()) if (q !== A) L.shift(q, A, 0.3, null);
    const was = doing(L, o.of, A);
    for (let i = 0; i < 2 * 96; i++) L.step();
    if (b.is(A)) more.push(doing(L, o.of, A) - was);
  }
  assert.ok(more.length > 1 && mean(more) > 0.5, more.join());
});
test('what they brought can be lost, and whoever finds it and keeps it has something everybody knows again', () => {
  let n = 0;
  for (let s = 1; s < 20 && n < 2; s++) {
    const L = run(s, 0.1, null, { all: true, past: true }), // with everything in it, unlike the worlds above
      { b } = L,
      t = b.w.things.find(o => o.kind === 'heirloom' && o.end === null),
      owner = t && L.slots.holder(t.id),
      q = owner && L.grown().find(x => L.home(x) !== L.home(owner) && b.place(x) === b.place(owner));
    if (!q) continue;
    const e = b.tell('keptit', { by: q, to: owner, what: t.kind, place: b.place(q), more: { thing: t.id } });
    b.pass(t.id, 'own', q, e);
    L.step();
    assert.ok(L.slots.r.loose.some(x => x.t === t.id) || L.slots.holder(t.id) !== q);
    for (let i = 0; i < 30; i++) L.step();
    n++;
  }
  assert.equal(n, 2);
});
test('whoever went off and comes home again still does as they did', () => {
  for (let s = 1; s < 30; s++) {
    const L = run(s, 3, null, { past: false }),
      o = L.afar.r.came.find(o => o.end === null && L.home(o.p)),
      place = o && L.b.place(o.p);
    if (!o) continue;
    if (!L.goesOff(o.p, 'the road', []) || L.home(o.p)) continue;
    for (let i = 0; i < 60; i++) L.step();
    assert.notEqual(o.end, null);
    assert.ok(kept(L.afar.of(o.p)?.has).length > 9, 'wherever they are, they are the same');
    L.comesHome(o.p, place);
    L.step();
    assert.equal(o.end, null);
    for (let i = 0; i < 30; i++) L.step();
    assert.ok(!L.b.is(o.p) || kept(L.afar.of(o.p).has).length > 9);
    return;
  }
  assert.fail('nobody came');
});
