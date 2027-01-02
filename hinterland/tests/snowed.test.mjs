// The nights when an inn is snowed in (base/snowed.js) and what sticks out of its houses (base/annex.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { REACH } = await import('base/snowed.js'),
  { REGULARS } = await import('base/tavern.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { yarn } = await import('hinterland/js/yarns.js'),
  { lay, covers, out } = await import('base/innplan.js');

const set = net(),
  STEP = 1 / 96;
// Every storm of two years in three worlds: see(inn, trade) at every step of one, over(inn, trade) when it is past.
function storms(see, over = () => {}) {
  let n = 0;
  for (const seed of [1, 2, 3]) {
    const t = new Trade(set, new Ledger(), seed),
      on = new Set();
    for (let d = 60; d < 192; d += STEP) {
      t.advance(d);
      for (const { inn, w } of t.inns.all.values())
        if (w.storm) {
          if (!on.has(inn)) n++;
          on.add(inn);
          see(inn, t);
        } else if (on.delete(inn)) over(inn, t);
    }
    assert.equal(wrong(t.s), null);
  }
  return n;
}

test('only those who really were near come in, each once, and they are let go when it clears', () => {
  const most = new Map(),
    came = new Map();
  let biggest = 0;
  const n = storms(
    (inn, t) => {
      const { all } = inn.w.storm,
        { here } = inn.snowed;
      assert.equal(new Set(all.map(g => g.id)).size, all.length);
      for (const g of all) {
        if (g.i < REGULARS) continue;
        const p = t.party(g.party);
        assert.ok(p, `${g.name} came with nobody`);
        assert.ok(t.alive(p).some(m => m.i === g.man) || g.far <= REACH);
        assert.ok(g.far <= REACH);
      }
      biggest = Math.max(biggest, here.length);
      came.set(inn, Math.max(came.get(inn) ?? 0, here.length));
      most.set(inn, all.map(g => g.party).filter(Boolean));
    },
    (inn, t) => {
      assert.ok(inn.w.snowed.n > 0 || !came.get(inn)); // a short one may find nobody there
      came.delete(inn);
      for (const id of most.get(inn)) assert.ok(!t.party(id)?.inn || t.party(id).wait <= 1);
    },
  );
  assert.ok(n > 3, `${n} storms`);
  assert.ok(biggest >= 20, `${biggest} at the most`);
});
test('what is told aloud happened to whoever tells it, and nobody tells the same thing twice', () => {
  let told = 0;
  const texts = new Set();
  storms((inn, t) => {
    const q = inn.snowed.telling;
    if (!q?.m) return;
    const { moments } = t.lives.life(q.id);
    assert.ok(moments.some(m => m.id === q.m.id));
    const text = yarn(q.m, (id, m) => inn.snowed.called(id, m), t.day);
    assert.ok(typeof text === 'string' && !/undefined|null|NaN/.test(text), text);
    if (!texts.has(text)) told++;
    texts.add(text);
    const { told: before } = inn.snowed.guest(q.i);
    assert.equal(new Set(before).size, before.length);
  });
  assert.ok(told > 15, `${told} stories`);
});
test('the floor and the stairs are for when chairs are taken, or for those who fell where they stood', () => {
  const seen = {};
  storms(inn => {
    for (const g of inn.w.storm.all) if (g.bed) (seen[g.bed] ??= new Set()).add(inn.w.storm.day + g.id);
  });
  for (const k of ['bed', 'chair', 'floor']) assert.ok(seen[k]?.size, `nobody in the ${k}`);
});
test('a storm that is saved in the middle goes on as if it had not been', () => {
  let done = 0;
  const t = new Trade(set, new Ledger(), 2);
  for (let d = 60; d < 192 && done < 2; d += STEP) {
    t.advance(d);
    if (![...t.inns.all.values()].some(e => e.w.storm && e.inn.snowed.here.length > 12)) continue;
    const a = new Trade(set, new Ledger(copy(t.ledger.s)), 0, copy(t.s));
    d += 2;
    a.advance(d);
    t.advance(d);
    assert.deepEqual(copy(a.s), copy(t.s)); // in which order things are written down makes no difference
    done++;
  }
  assert.ok(done, 'no storm to save');
});
test('no taproom is a plain box, and what sticks out of a house stands in no other', () => {
  const shapes = new Set();
  for (let i = 0; i < 60; i++) {
    const roads = [[0, -34, -90, -50], [0, -34, 80, -75], [0, -34, i % 2 ? 60 : -70, -5]], // prettier-ignore
      P = lay({ k: (i + 0.5) / 60, gate: [0, -34], roads, sand: i % 5 === 0 }),
      l = Object.values(P.houses);
    assert.ok(P.houses.tavern.annex?.length, `${i}`);
    shapes.add(P.houses.tavern.annex.map(a => [a.kind, a.side, Math.round(a.lo), Math.round(a.hi - a.lo), Math.round(a.deep)]).join(';')); // prettier-ignore
    const inside = (h, x, z) => {
      const q = [x - h.x, z - h.z],
        c = Math.cos(h.yaw),
        s = Math.sin(h.yaw),
        u = (q[0] * c - q[1] * s) * h.flip,
        v = q[0] * s + q[1] * c;
      return covers(h).some(r => u > r[0] + 0.05 && u < r[1] - 0.05 && v > r[2] + 0.05 && v < r[3] - 0.05);
    };
    for (const h of l)
      for (const [a, b, c, d] of covers(h))
        for (let u = 0; u <= 1; u += 0.25)
          for (let v = 0; v <= 1; v += 0.25) {
            const p = out(h, a + (b - a) * u, c + (d - c) * v);
            for (const o of l) assert.ok(o === h || !inside(o, ...p), `${i}: the ${h.kind} in the ${o.kind}`);
          }
  }
  assert.ok(shapes.size > 15, `${shapes.size} shapes`);
});
