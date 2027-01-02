// The gangs of the two great cities (js/crews.js): that they come from somewhere, that what they have is somebody's, and that what they do is written down and has an end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { land, OURS } from './crews.mjs';
const { told } = await import('hinterland/js/told.js'),
  { roles } = await import('base/roles.js'),
  { banded, outfit } = await import('base/clothes.js'),
  { SIDES } = await import('hinterland/js/crews.js');

const YEAR = 96,
  two = c => c.list.length > 1 && c.fit(c.list[0]).length > 1,
  lived = seed => {
    const w = land(seed),
      seen = [];
    for (let d = 0; d < 1.5 * YEAR; d++) {
      w.day();
      for (const c of Object.values(w.folk)) for (const k of c.crews.list) seen.push([c, k, k.men.map(p => c.houses.age(p)), k.coin, k.grain]); // prettier-ignore
    }
    return { ...w, seen };
  },
  worlds = [lived(1), lived(2)];
// gangs come and go: until one city has two of them at the end
for (let n = 3; n < 9 && !worlds.some(w => Object.values(w.folk).some(c => two(c.crews))); n++)
  worlds.push(lived(n));
const all = worlds.flatMap(w => w.deeds.filter(e => OURS.includes(e.kind))),
  crews = worlds.flatMap(w => Object.values(w.folk).map(c => c.crews));

test('there are some, and nobody in them is a child or dead', () => {
  assert.ok(all.some(e => e.kind === 'wore the same cloth'));
  for (const { seen } of worlds)
    for (const [, k, ages, coin, grain] of seen) {
      assert.ok(
        ages.every(a => a >= 15),
        `${k.name}: ${ages}`,
      );
      assert.ok(coin >= 0 && grain >= 0 && Number.isFinite(coin + grain), `${k.name}: ${coin}, ${grain}`);
    }
});
test('no two of one city wear the same colour, and nobody is in two', () => {
  for (const c of crews) {
    assert.equal(new Set(c.list.map(k => k.hue)).size, c.list.length);
    const men = c.list.flatMap(k => k.men);
    assert.equal(new Set(men).size, men.length);
    for (const k of c.list)
      for (const p of k.men) if (c.city.place(p) >= 0) assert.ok(c.mark(c.city.place(p)).crew);
  }
});
test('they run into each other, and the second time there is a reason', () => {
  const l = all.filter(e => e.kind === 'fought in the street');
  assert.ok(l.length > 3, `${l.length} fights`);
  assert.ok(l.some(e => e.why?.length));
  assert.ok(all.some(e => e.kind === 'would not step aside'));
});
test('everything they do can be told, and says who did it', () => {
  const kinds = new Set(all.map(e => e.kind));
  for (const e of all) {
    const t = told(e, id => id);
    assert.ok(t && !/undefined|NaN|null|\[object/.test(t), `${e.kind}: ${t}`);
    assert.ok(roles(e).actor, e.kind);
  }
  assert.ok(kinds.size > 7, [...kinds].join());
});
test('a great house pays, it is done, and those who were blamed can hear of it', () => {
  // whichever of them has two
  const c = crews.find(two);
  assert.ok(c, 'two in one city');
  const [a, b] = c.list,
    { court } = c,
    [from, to] = court.houses.filter(h => court.head(h)),
    p = court.head(from),
    sum = () => from.coin + a.coin;
  delete a.job;
  from.coin += 20;
  const was = sum(),
    J = c.hires(a, {
      from,
      by: { id: court.soul(p), name: p.name, house: from.id },
      to: to.id,
      way: 'burn',
      as: b.id,
    });
  assert.ok(J && Math.abs(sum() - was) < 1e-9);
  const heat = b.heat;
  c.settles({ id: -1, how: 'job', a: a.id, A: a.men.slice(0, 3), q: a.q, h: 21.5 });
  assert.ok(!a.job && b.heat > heat);
  assert.equal(c.s.lies.at(-1).as, b.id);
  assert.equal(c.s.fires.at(-1).by, b.name);
});
test('whoever plays can trade with them, wear their cloth and give it back, and no coin is made by it', () => {
  const c = crews.find(c => c.list.length),
    k = c.list[0],
    bag = { coin: 50, food: 9 },
    { stock } = c.city.N,
    sum = () => bag.coin + k.coin + (k.you?.owed ?? 0),
    was = sum();
  k.grain += 8;
  assert.ok(c.deals(k, bag, 4) && bag.food === 13);
  assert.ok(c.deals(k, bag, -4) !== false || k.coin < 1);
  assert.ok(Math.abs(sum() - was) < 1e-9);
  const dear = k.dear;
  assert.ok(c.treats(k, bag, 5) && k.dear >= dear);
  c.joins(k);
  assert.equal(c.yours, k);
  c.trusts(k, -2);
  assert.equal(c.yours, null);
  assert.ok(Number.isFinite(stock.food));
});
test('how a fight went when somebody saw it is how it was', () => {
  const c = crews.find(c => c.list.length > 1),
    [a, b] = c.list,
    x = { id: -2, how: 'fight', a: a.id, b: b.id, A: a.men.slice(0, 2), B: b.men.slice(0, 2), q: a.q, h: 14 },
    n = c.beef(a, b);
  c.settles(x, { won: 'b', down: [a.men[0]] });
  assert.ok(x.done && c.beef(a, b) >= n && !c.about(a.men[0] ?? ''));
  const w = worlds.find(w => Object.values(w.folk).includes(c.city)),
    e = w.trade.ledger.deeds({ kind: 'fought in the street', since: 0 }, 1)[0];
  assert.equal(e.crew, b.name);
});
test('a child who was sent after the others comes back, and then they know where those drink', () => {
  const c = crews.find(c => c.list.length > 1),
    [a, b] = c.list,
    { T, city } = c;
  T.note('a child came back', T.node[city.name], { node: city.name, by: 'x', name: 'Somebody', to: a.id, k: 'life', about: city.id(b.head), w: 0 }); // prettier-ignore
  assert.equal(a.knows?.id, b.id);
});
test('what is kept can be written down and read again', () => {
  for (const c of crews) assert.deepEqual(JSON.parse(JSON.stringify(c.s)), c.s);
  assert.equal(SIDES.length, 6);
});
test('the cloth is drawn over what somebody wears, and takes off what would hide it', () => {
  const { fit } = outfit(7, { trade: 'labourer', rank: 0.2, age: 24 });
  for (const how of [0, 1, 2, 3]) {
    const o = banded(fit, how, 0xb3261e);
    assert.equal(Math.floor(o[7] / 2 ** 21), how + 1);
    assert.ok(o[7] < 2 ** 24);
    assert.equal(banded(fit, how, 0xb3261e), o);
  }
});
test('the cloth of a gang is never taken for the coat of a sworn brother', async () => {
  const { livery } = await import('base/livery.js'),
    { TO } = await import('base/rites.js');
  for (const to of Object.keys(TO))
    for (const white of [false, true]) {
      const n = Math.floor(livery({ to, white }).fit[7] / 2 ** 21);
      assert.equal(n, white ? 6 : 5); // glsl-folk.js reads 1 to 4 as the cloths
    }
});
