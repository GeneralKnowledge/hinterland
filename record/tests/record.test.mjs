// Does a world still hold together, and does it say why, after what happens to people?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fresh, check, upgrade, now, VERSION, FORM, LISTED } from '../form.js';
import { Book } from '../book.js';
import { pack, unpack, difference, restore, lay, sign } from '../keep.js';
import { fold } from '../fold.js';
import { fromYears } from '../from-years.js';
import { rng } from '../../base/random.js';

const whole = (b, more) => assert.deepEqual(check(b.w ?? b), [], more);
const copy = o => structuredClone(o);

// A village and a street, a miller's family of three generations, a guard's household, a garrison of a hundred.
function small() {
  const b = new Book(fresh({ made: { seed: 5 }, day: -9600 })),
    folk = b.add('folks', { name: 'Hill people' }).id,
    ford = b.add('places', { name: 'Ford', at: [0, 0], since: -9600, folk }).id,
    street = b.add('places', { name: 'Gate Street', at: [600, 0], since: -9600, folk }).id,
    mill = b.household({ line: 'Moss', folk }, ford),
    guards = b.household({ line: 'Reed', folk }, street),
    who = (name, sex, more) => ({ name, sex, folk, ...more }),
    old = b.person(who('Ada', 1, { born: -14000 }), mill),
    oldest = b.person(who('Bern', 0, { born: -14100 }), mill);
  b.marry(old, oldest);
  b.on(-5000);
  const son = b.birth(who('Col', 0, { mother: old, father: oldest }), mill),
    sister = b.birth(who('Dora', 1, { mother: old, father: oldest }), mill),
    wife = b.person(who('Elin', 1, { born: -5100 }), guards),
    guard = b.person(who('Finn', 0, { born: -5200 }), guards);
  b.on(-1000);
  b.marry(son, wife);
  b.settle(wife, mill, null, 'wed');
  const child = b.birth(who('Gil', 0, { mother: wife, father: son }), mill),
    house = b.add('things', { kind: 'mill', name: 'Ford mill', place: ford, built: -9000, by: oldest }).id;
  b.pass(house, 'own', oldest);
  b.join(house, 'live', mill);
  b.join(house, 'work', son);
  b.get(mill).holds.grain = 20;
  b.get(guards).holds.coin = 50;
  const garrison = b.count({ name: 'guards of the gate', place: street, folk, n: 100 });
  b.on(0);
  return { b, ford, street, mill, guards, old, oldest, son, sister, wife, guard, child, house, garrison };
}

test('a small world holds together', () => whole(small().b));

test('a death closes what was open and hands on the rest', () => {
  const { b, mill, oldest, old, son, house, guards, ford } = small(),
    seat = b.add('posts', { what: 'elder', of: ford, since: 0 }).id;
  b.pass(seat, 'held', oldest);
  b.get(oldest).holds.coin = 7;
  const debt = b.owe(oldest, guards, 'coin', 10, { kind: 'money' });
  b.on(3);
  const e = b.die(oldest, { heir: son, what: 'fever' });
  whole(b);
  assert.equal(b.get(oldest).dead, 3);
  assert.equal(now(b.get(old).wed), null);
  assert.deepEqual(b.get(old).wed[0], { who: oldest, from: -9600, until: 3, how: null, why: 'e1', end: e });
  assert.equal(now(b.get(house).own), son);
  assert.equal(b.get(house).own.at(-1).why, e);
  assert.equal(now(b.get(seat).held), null, 'the post stands empty');
  assert.equal(now(b.get(debt).owes), son, 'the debt is not dead');
  assert.equal(b.get(son).holds.coin, 7);
  assert.ok(!b.members(mill).includes(oldest));
  assert.throws(() => b.die(oldest), /cannot die/);
});

test('the last of a household ends it, and nobody still holds anything', () => {
  const { b, guards, guard, wife, mill } = small(),
    knife = b.add('things', { kind: 'knife', built: -10 }).id;
  b.pass(knife, 'own', guards);
  assert.deepEqual(b.members(guards), [guard]);
  b.die(guard, { heir: wife });
  whole(b);
  assert.equal(b.get(guards).end, 0);
  assert.equal(now(b.get(knife).own), wife);
  assert.equal(b.get(wife).holds.coin, 50);
  assert.equal(b.home(wife), mill);
});

test('a debt is paid in goods that really go over, and only once', () => {
  const { b, mill, guards, ford } = small(),
    lent = b.tell('lent', { by: mill, to: guards, what: 'grain', n: 5, place: ford });
  b.take(mill, guards, 'grain', 5);
  const d = b.owe(guards, mill, 'grain', 5, { why: lent });
  b.on(10);
  const e = b.pay(d, 2);
  assert.equal(b.get(d).end, null);
  b.pay(d, 3);
  whole(b);
  assert.equal(b.get(mill).holds.grain, 20);
  assert.equal(b.get(guards).holds.grain, undefined);
  assert.equal(b.get(d).how, 'paid');
  assert.deepEqual(b.get(e).why, [lent]);
  assert.throws(() => b.pay(d, 1));
  const again = new Book(copy(b.w)); // opening a world and reading what happened moves nothing
  assert.equal(again.get(mill).holds.grain, 20);
});

test('moving house keeps the person, the family and the old address', () => {
  const { b, mill, street, son, child, ford } = small();
  b.on(5);
  const e = b.tell('moved', { by: son, place: street, w: 1 });
  b.move(mill, street, e, 'work');
  whole(b);
  assert.equal(b.place(child), street);
  assert.equal(b.get(mill).places[0].who, ford);
  assert.equal(b.get(mill).places[0].until, 5);
  assert.equal(b.get(child).father, son);
});

test('selling a mill: the owner changes, who lives and works there does not', () => {
  const { b, house, guards, mill, son, oldest } = small();
  b.on(2);
  const e = b.tell('sold', { by: oldest, to: guards, what: house, n: 40, w: 3 });
  b.take(guards, oldest, 'coin', 40);
  b.pass(house, 'own', guards, e, 'bought');
  whole(b);
  const t = b.get(house);
  assert.deepEqual([now(t.own), now(t.live), now(t.work)], [guards, mill, son]);
  assert.equal(t.own.length, 2);
});

test('nobody knows of something because it happened', () => {
  const { b, son, sister, guard, mill, street } = small(),
    theft = b.tell('theft', { by: guard, to: mill, what: 'grain', n: 2, place: street, w: 3 });
  b.take(mill, guard, 'grain', 2);
  assert.equal(b.knows(son, theft), null);
  b.learn(sister, theft, { sure: 0.6, as: { by: son } }); // she saw somebody, and thinks it was her brother
  b.on(1);
  b.learn(son, theft, { how: 'told', from: sister, sure: 0.4 });
  whole(b);
  assert.equal(b.knows(sister, theft).as.by, son);
  assert.equal(b.get(theft).by, guard, 'what happened stays what happened');
  assert.throws(() => b.learn(mill, theft, { how: 'told', from: guard }), /cannot tell/);
  b.learn(son, theft, { sure: 0.2 });
  assert.equal(b.w.knows.length, 2);
  assert.equal(b.knows(son, theft).sure, 0.4, 'a weaker word does not replace a better one');
});

test('ten guards out of a hundred leave ninety, and it can be said where each came from', () => {
  const { b, garrison, guards } = small(),
    n = b.people(),
    ten = Array.from({ length: 10 }, (_, i) =>
      b.call(garrison, { name: 'Guard ' + i, sex: 0, born: -2000, home: i ? null : guards }),
    );
  assert.equal(b.get(garrison).n, 90);
  assert.equal(b.people(), n);
  b.on(4);
  b.dismiss(ten[1], garrison);
  b.die(ten[2]);
  b.tally(garrison, 'died', 3);
  assert.equal(b.get(garrison).n, 88);
  assert.equal(b.people(), n - 4);
  b.on(6);
  assert.equal(b.call(garrison, { who: ten[1] }), ten[1], 'the same person again');
  assert.deepEqual(b.get(ten[1]).counted.map(x => [x.who, x.from, x.until]), [[garrison, null, 0], [garrison, 4, 6]]); // prettier-ignore
  whole(b);
  assert.throws(() => b.call(garrison, { who: ten[3] }), /not counted/);
  b.get(garrison).n++;
  assert.match(check(b.w)[0], /does not add up/);
});

test('a town under a ruler, and what a place leaves behind when it ends', () => {
  const { b, ford, street, mill, guards, son, house } = small(),
    seat = b.add('posts', { what: 'lord', of: street, since: 0 }).id;
  b.pass(seat, 'held', son);
  const e = b.tell('swore', { by: ford, to: street, w: 3 });
  b.pass(ford, 'under', street, e, 'swore');
  b.pass(house, 'own', street);
  const debt = b.owe(street, mill, 'grain', 3);
  whole(b);
  const round = copy(b.w);
  round.places[1].under.push({ ...round.places[0].under[0], who: ford });
  assert.match(check(round).join(), /answers to itself/);
  b.on(9);
  assert.throws(() => b.end(street), /still lives/);
  const left = b.tell('empty', { place: street, w: 3 });
  b.move(guards, ford, left);
  b.end(street, left);
  whole(b);
  assert.equal(now(b.get(ford).under), null);
  assert.equal(now(b.get(house).own), null);
  assert.equal(now(b.get(debt).owes), null);
  assert.equal(b.get(seat).end, 9);
  assert.throws(() => b.end(street, left), /already/);
});

test('an event is never changed', () => {
  const { b, son } = small(),
    e = b.get(b.tell('sang', { by: son }));
  assert.throws(() => (e.by = null), TypeError);
  assert.throws(() => e.why.push('e1'), TypeError);
  const c = new Book(copy(b.w)).get(e.id);
  assert.throws(() => (c.day = 4), TypeError);
  assert.throws(() => b.on(-1), /back/);
});

test('what is wrong is found', () => {
  for (const [spoil, says] of [
    [w => (w.people[2].mother = 'p99'), /p99/],
    [w => (w.people[2].mother = 'h1'), /h1/],
    [w => delete w.people[2].name, /does not say name/],
    [w => (w.people[2].hat = 1), /nobody knows/],
    [w => (w.people[2].born = NaN), /born is/],
    [w => (w.people[0].born = -100), /older than a parent/],
    [w => (w.people[1].dead = 0), /still lives/],
    [w => w.people[0].wed.pop(), /not the other way/],
    [w => (w.households[1].end = 0), /gone/],
    [w => w.people.push(w.people[0]), /twice/],
    [w => (w.next.people = 2), /older one/],
    [w => w.events[1].why.push('e2'), /before its reason/],
    [w => w.people[2].homes.push({ ...w.people[2].homes[0] }), /two at once/],
    [w => (w.version = 99), /version/],
  ]) {
    const w = copy(small().b.w);
    spoil(w);
    assert.match(check(w).join('\n'), says);
  }
});

test('years of anything at all, and it still holds together', () => {
  for (const seed of [0.11, 0.52, 0.83]) {
    const s = small(),
      { b, garrison } = s,
      r = rng(seed),
      pick = l => l[Math.floor(r() * l.length)];
    let grain = 0;
    const sum = () => ['people', 'households', 'places', 'groups'].reduce((a, l) => a + b.w[l].reduce((c, x) => c + (x.holds.grain ?? 0), 0), 0); // prettier-ignore
    grain = sum();
    for (let i = 0; i < 1500; i++) {
      b.on(b.day + r());
      const live = b.w.people.filter(p => p.dead === null && !now(p.counted)).map(p => p.id),
        homes = b.w.households.filter(h => h.end === null).map(h => h.id),
        p = pick(live),
        q = pick(live),
        h = pick(homes),
        t = pick(b.w.things).id,
        n = b.people();
      let more = 0;
      const what = Math.floor(r() * 12);
      if (what === 0 && live.length > 12) (b.die(p, { heir: q !== p ? q : null }), (more = -1));
      else if (what === 1) (b.birth({ name: 'N' + i, mother: b.get(p).sex === 1 ? p : null }, h), (more = 1));
      else if (what === 2 && p !== q && !now(b.get(p).wed) && !now(b.get(q).wed)) b.marry(p, q);
      else if (what === 3) b.part(p);
      else if (what === 4) b.settle(p, b.household({ line: 'L' + i }, s.ford));
      else if (what === 5) b.move(h, pick([s.ford, s.street]));
      else if (what === 6) b.pass(t, 'own', pick([p, h, null]));
      else if (what === 7 && b.get(garrison).n) b.call(garrison, { name: 'G' + i, home: h });
      else if (what === 8 && live.length > 12) b.dismiss(p, garrison);
      else if (what === 9 && p !== q) b.owe(p, q, 'grain', 1);
      else if (what === 10)
        for (const d of b.w.debts) { const f = d.end === null && now(d.owes); if (f && now(d.owed) && b.get(f).holds.grain >= 1) b.pay(d.id, 1); } // prettier-ignore
      else for (const x of homes) if (b.get(x).holds.grain >= 2) b.take(x, pick([p, h]), 'grain', 1);
      assert.equal(b.people(), n + more);
      if (i % 100 === 0) whole(b, `after ${i}`);
    }
    whole(b);
    assert.ok(Math.abs(sum() - grain) < 1e-6);
  }
});

test('a world is read again as it was, and older ones are brought up', async () => {
  const { b } = small(),
    w = b.w;
  assert.deepEqual(await unpack(await pack(w)), w);
  const steps = [, v => void (v.one = 1), v => ({ ...v, two: v.one + 1 })]; // prettier-ignore
  assert.equal(upgrade(copy(w), 4, steps).two, 2);
  assert.equal(upgrade(copy(w), 4, steps).version, 4);
  const first = copy(w); // as version 1 wrote it
  first.version = 1;
  delete first.rest;
  for (const p of first.people) for (const k of ['temper', 'wants', 'ill']) delete p[k];
  whole(upgrade(first));
  assert.throws(() => upgrade({ form: FORM, version: VERSION + 1 }), /newer/);
  assert.throws(() => upgrade({ version: 1 }), /not a world/);
});

test('the same luck after it has been put away', () => {
  const { b } = small(),
    a = [b.chance('births'), b.chance('births')],
    c = new Book(copy(b.w));
  assert.equal(c.chance('births'), b.chance('births'));
  assert.notEqual(a[0], a[1]);
  const other = small().b;
  other.chance('weather');
  assert.equal(other.chance('births'), a[0], 'the weather does not change who is born');
});

test('a game in a kept world keeps only what is different', () => {
  const { b, son, house } = small(),
    base = copy(b.w);
  b.on(8);
  b.pass(house, 'own', son);
  b.tell('sang', { by: son });
  const d = JSON.parse(JSON.stringify(difference(base, b.w)));
  assert.deepEqual(Object.keys(d.set), ['things', 'events']);
  assert.deepEqual(restore(base, d), JSON.parse(JSON.stringify(b.w)));
  const other = copy(base);
  other.made.seed = 6;
  assert.throws(() => restore(other, d), /another world/);
});

test('changes by hand lie over a world, and one that no longer fits is said, not lost', () => {
  const { b, ford } = small(),
    was = sign(b.w),
    { world, left } = lay(b.w, [
      { on: ford, set: { name: 'Oldford' }, was: { name: 'Ford' } },
      { on: ford, set: { name: 'Newford' }, was: { name: 'Ford' } },
      { on: 's3', add: { name: 'Ruin', at: [50, 50], since: -9600, end: -9000 } },
      { on: 's3', add: { name: 'Again', at: [0, 0], since: 0 } },
      { on: 's9', gone: true },
      { on: 'e1', set: { kind: 'x' }, was: { kind: 'wed' } },
    ]);
  assert.deepEqual(left.map(x => x.why), ['it is not as it was', 'there already', 'not there', 'what has happened has happened']); // prettier-ignore
  assert.equal(world.places[0].name, 'Oldford');
  assert.equal(world.places[2].name, 'Ruin');
  assert.equal(sign(b.w), was);
  whole(world);
});

test('a world grown by history/ comes over whole', async () => {
  const s = JSON.parse(gunzipSync(readFileSync(new URL('./years.json.gz', import.meta.url)))),
    w = fromYears(s);
  whole(w);
  assert.equal(w.people.length, s.people.length - 1);
  assert.equal(new Book(w).people(), s.people.filter(p => p && p.died === null).length);
  assert.equal(w.events.length, s.events.length - 1);
  assert.ok(w.events.every(e => e.day < 0));
  for (const p of s.people.filter(Boolean)) {
    const q = w.people[p.id - 1];
    assert.deepEqual([q.id, q.name, q.mother, now(q.homes)], ['p' + p.id, p.name, p.mother ? 'p' + p.mother : null, p.died === null ? 'h' + p.house : null]); // prettier-ignore
  }
  for (const list of LISTED) assert.ok(w.next[list] > w[list].length);
  const b = new Book(w); // and it can be lived in
  const p = w.people.find(x => x.dead === null && now(x.wed));
  b.on(1);
  b.die(p.id, { heir: now(p.wed) });
  whole(b);
});

test('most people of a grown world become numbers, and nobody is lost or made', () => {
  const s = JSON.parse(gunzipSync(readFileSync(new URL('./years.json.gz', import.meta.url)))),
    w = fromYears(s),
    was = copy(w),
    old = new Book(w),
    home = w.places.map(p => p.id).sort((x, y) => old.members(y).length - old.members(x).length)[0],
    keep = old
      .members(home)
      .slice(0, 4)
      .flatMap(h => old.members(h)),
    f = fold(w, keep),
    b = new Book(f);
  assert.deepEqual(w, was, 'the world given stays as it was');
  whole(f);
  assert.equal(b.people(), old.people());
  // place by place, too
  const at = (book, id) =>
    book.members(id).flatMap(h => book.members(h)).length +
    book.w.counts.filter(c => c.place === id).reduce((a, c) => a + c.n, 0);
  for (const p of w.places) assert.equal(at(b, p.id), at(old, p.id), p.id);
  // whoever was to stay somebody is as they were, and so are their forebears
  for (const id of keep) {
    assert.deepEqual(b.get(id), old.get(id));
    for (const q of [old.get(id).father, old.get(id).mother])
      if (q) assert.equal(b.get(q).name, old.get(q).name);
  }
  for (const o of w.posts) assert.equal(now(b.get(o.id).held), now(o.held));
  assert.ok(f.people.length < w.people.length);
  // and out of a number comes somebody again
  const c = f.counts.find(x => x.place),
    p = b.call(c.id, { name: 'Ada', sex: 1 });
  assert.equal(b.people(), old.people());
  assert.equal(b.get(p).counted[0].who, c.id);
  whole(b);
});
