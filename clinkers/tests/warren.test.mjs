// The two mountains by themselves, without a picture: node --test clinkers/tests/*.test.mjs (a few seconds)
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { Peaks } = await import('clinkers/js/peaks.js'),
  { Teller } = await import('clinkers/js/tell.js'),
  born = () => new Peaks({}, JSON.parse(fs.readFileSync(new URL('../world.json', import.meta.url)))),
  text = w => JSON.stringify(w.save());

test('the same world lives the same life', () => {
  const l = [new Peaks({ seed: 7 }), new Peaks({ seed: 7 }), new Peaks({ seed: 8 })];
  for (const w of l) w.advance(4);
  assert.equal(text(l[0]), text(l[1]));
  assert.notEqual(text(l[0]), text(l[2]));
});

test('a saved world goes on as if it had not been put away', () => {
  const a = born();
  a.advance(a.now + 1);
  const b = new Peaks({}, JSON.parse(text(a)));
  a.advance(a.now + 2);
  b.advance(b.now + 2);
  assert.equal(text(a), text(b));
});

const w = born(),
  t = new Teller(w),
  before = w.list.map(o => ({ all: new Set(o.s.people.map(p => p.id)), log: o.s.log.length })),
  seen = [new Set(), new Set()];
for (let i = 0; i < 24; i++) {
  w.advance(w.now + 0.5);
  w.list.forEach((o, n) => o.s.people.forEach(p => seen[n].add(p.id)));
}

test('both mountains get through twelve days', () => {
  for (const o of w.list) assert.ok(o.own.length >= 3, `${o.s.called}: ${o.own.length} left`);
});

test('nobody vanishes: whoever is not there any more is known to be gone, and how', () => {
  const l = w.list.flatMap(o => o.s.people.map(p => p.id)),
    gone = w.list.flatMap(o => o.s.gone);
  for (const p of gone) assert.ok(p.gone?.how, `${p.name} went without a reason`);
  const known = new Set([...l, ...gone.map(p => p.id)]);
  for (const [n, b] of before.entries()) for (const id of [...b.all, ...seen[n]]) assert.ok(known.has(id), `${id} of ${w.list[n].s.called} is nowhere`); // prettier-ignore
});

test('everybody stands somewhere that is dug', () => {
  for (const o of w.list)
    for (const p of o.s.people) {
      const q = o.where(p, o.s.now);
      assert.ok(q.p.every(Number.isFinite), p.name);
    }
});

test('a war has a cause that can be told', () => {
  const wars = w.list.flatMap(o =>
    o.s.log.filter(e => ['war', 'civil war'].includes(e.kind)).map(e => [o, e]),
  );
  assert.ok(wars.length, 'the world the game begins with has a war in it');
  for (const [, e] of wars) assert.ok(t.chain(e, 5).length > 1, t.line(e));
});

test('everything that happens can be said in words', () => {
  for (const o of w.list)
    for (const e of o.s.log) assert.doesNotMatch(t.line(e) ?? '', /undefined|NaN|null|\[object/, e.kind);
});
test('the great day comes, nobody goes out, and they fight one another instead', () => {
  const w = new Peaks({}, JSON.parse(fs.readFileSync(new URL('../world.json', import.meta.url)))),
    o = w.list.find(o => o.s.faith && o.s.faith.stage !== 'over'),
    born = new Set(o.s.people.map(p => p.id));
  w.advance(w.now + 16);
  const l = o.s.log.map(e => e.kind),
    at = ['vision', 'cathedral', 'march', 'sky', 'blamed', 'civil war', 'made up'].map(k => l.lastIndexOf(k));
  assert.ok(
    at.every((v, i) => v >= 0 && (!i || v > at[i - 1])),
    at.join(),
  );
  const f = o.s.faith,
    dead = o.s.gone.filter(p => born.has(p.id) && p.gone.how === 'slain').length;
  assert.ok(f.sides.every(s => s.who.length >= 3));
  assert.ok(dead < born.size * 0.4, dead + ' dead');
  assert.ok(o.own.length > 12);
  assert.equal(new Teller(w).chain(o.s.log[at[5]], 7).length > 4, true);
});
