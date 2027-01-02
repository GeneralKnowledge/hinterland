// The people of a valley, of a square of forest and of a square of desert (base/world.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { World, YEAR } = await import('base/world.js'),
  { shire } = await import('weald/js/shire.js'),
  { realm } = await import('ashlar/js/realm.js'),
  { setting } = await import('valley/js/folk.js');

const FROM = 130,
  LANDS = { valley: setting, forest: shire(-1, 1).set, desert: realm(0, 1).set };
const begun = (set, seed, days) => {
  const w = new World(set, seed, null, FROM);
  w.advance(FROM + days);
  return w;
};

for (const [land, set] of Object.entries(LANDS)) {
  test(`${land}: the same seed lives the same life, in one go or an hour at a time`, () => {
    const a = begun(set, 5, 120),
      b = new World(set, 5, null, FROM);
    for (let h = 1; h <= 120 * 24; h++) b.advance(FROM + h / 24);
    assert.equal(a.save(), b.save());
    assert.notEqual(a.save(), begun(set, 6, 120).save());
  });
  test(`${land}: a world that was saved goes on as if it had not been`, () => {
    const a = begun(set, 7, 60);
    for (let d = FROM + 61.3; d < FROM + 160; d += 17.4) {
      const b = new World(set, 0, JSON.parse(a.save()));
      a.advance(d);
      b.advance(d);
      assert.equal(a.save(), b.save());
    }
  });
  test(`${land}: its towns are counted elsewhere too, and reading it back gives nobody other work and loses no coin`, () => {
    const a = begun(set, 7, 60),
      books = Object.fromEntries(
        Object.entries(a.s.places)
          .filter(([, q]) => q.folk)
          .map(([id, q]) => [id, { folk: a.at(id).length, side: 'x', coin: 40, hunger: 0, houses: q.houses, burnt: 0, huts: 0, stock: { ...q.stock } }]), // prettier-ignore
      ),
      shares = (w, books) => {
        for (const id in books) w.share(id, () => Object.assign(books[id], { foe: () => false }));
        return w;
      },
      text = (w, books) => w.save() + JSON.stringify(books);
    shares(a, books);
    for (let d = FROM + 61.3; d < FROM + 120; d += 17.4) {
      const copy = JSON.parse(JSON.stringify(books)),
        b = shares(new World(set, 0, JSON.parse(a.save())), copy);
      assert.equal(text(b, copy), text(a, books), 'reading it back changes nothing');
      a.advance(d);
      b.advance(d);
      assert.equal(text(b, copy), text(a, books));
    }
  });
  test(`${land}: no coin is made or lost: what goes beyond the map is counted, and what the dead had is found`, () => {
    for (const seed of [7, 8]) {
      const w = begun(set, seed, 60),
        { s } = w;
      for (const [id, q] of Object.entries(s.places))
        if (q.folk) {
          const book = { folk: w.at(id).length, side: 'x', coin: 400, hunger: 0, houses: q.houses, burnt: 0, huts: 0, stock: { ...q.stock }, foe: () => false }; // prettier-ignore
          w.share(id, () => book);
        }
      const sum = l => l.reduce((n, o) => n + o.coin, 0),
        all = () => sum(Object.values(s.places)) + sum(s.parties) + (s.away ?? 0),
        was = all();
      for (let d = 1; d <= 1.5 * YEAR; d++) {
        w.advance(FROM + 60 + d);
        assert.ok(Math.abs(all() - was) < 1e-6, `${all() - was} coin on day ${d}`);
      }
    }
  });
  test(`${land}: three years, and everything still adds up`, () => {
    const w = begun(set, 3, 3 * YEAR),
      { s } = w;
    assert.equal(wrong(s), null);
    assert.ok(w.living().length > 5, 'somebody is left');
    for (const [id, p] of Object.entries(s.people)) assert.equal(p.id, +id);
    for (const id in s.gone) assert.ok(!s.people[id], 'nobody is both here and gone');
    for (const p of w.living())
      if (typeof p.away === 'number')
        assert.ok(s.parties.find(c => c.id === p.away)?.who.includes(p.id), `${p.name} is with somebody`);
    for (const c of s.parties) for (const i of c.who) assert.ok(s.people[i], 'whoever travels exists');
    for (const e of s.log) for (const i of e.who ?? []) assert.ok(w.who(i)?.name, `${e.kind} names somebody`);
    assert.ok(w.save().length < 220e3, `${w.save().length} bytes`);
  });
}

test('a place is careful for a while after somebody of theirs fell, if anybody came home to tell; and parents of small children are asked last', () => {
  const set = LANDS.forest,
    // somebody was there, and is home again
    knows = (w, id, n) => {
      const e = 9e6 + Object.keys(set.places).indexOf(id);
      (w.s.fell ??= {})[e] = { n, at: set.places[id].at, day: w.day, of: id };
      for (const p of w.here(id).slice(0, 3)) w.perils.learns(p, e, 0);
      return w.s.fell[e];
    },
    bands = { calm: 0, wary: 0 };
  for (let seed = 1; seed <= 20; seed++) { // it halves them (287 and 589 in sixty worlds), but eight worlds have only some forty
    for (const how of ['calm', 'wary']) {
      const w = begun(set, seed, 20),
        { s } = w,
        homes = Object.keys(s.places).filter(id => s.places[id].folk),
        seen = new Set(s.parties.map(c => c.id));
      for (let h = 1; h <= 60 * 24; h++) {
        if (how === 'wary') for (const id of homes) knows(w, id, 2);
        w.advance(FROM + 20 + h / 24);
        for (const c of s.parties) {
          if (c.kind !== 'band' || !c.from || seen.has(c.id)) continue;
          seen.add(c.id);
          bands[how]++;
          const l = c.who.map(i => s.people[i]).filter(Boolean),
            small = l.filter(p => w.small(p)).length;
          assert.ok(!small || l.length - small < 2, 'a parent went, and there were others');
        }
      }
    }
  }
  assert.ok(bands.wary < 0.75 * bands.calm, `${bands.wary} bands of careful places, ${bands.calm} of others`);
  assert.ok(bands.wary > 0, 'they still go out');
  const w = begun(set, 1, 20),
    id = Object.keys(w.s.places).find(i => w.s.places[i].folk);
  w.s.fell = {};
  for (const p of w.living()) delete p.fears;
  const f = knows(w, id, 1);
  assert.equal(w.wary(id), 0.5);
  f.day -= 30;
  assert.equal(w.wary(id), 0);
});
test('one more draw for the weather changes nothing about chance elsewhere', async () => {
  const { draw } = await import('base/random.js'),
    a = { seed: 4 },
    b = { seed: 4 };
  for (let i = 0; i < 5; i++) draw(b, 'weather');
  assert.equal(draw(a, 'births'), draw(b, 'births'));
  assert.notEqual(draw(a, 'births'), draw(a, 'roads'));
  const l = Array.from({ length: 4000 }, () => draw(a, 'fair'));
  assert.ok(Math.abs(l.reduce((x, y) => x + y) / 4000 - 0.5) < 0.02);
});
