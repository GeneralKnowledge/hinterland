// What stays with somebody who has been hurt: the crutch, the wooden leg and the hook (base/aids.js), burns (base/wounds.js, js/mishaps.js), a wound that goes along
// with whoever moves away (base/owns.js), and what a bad blow leaves in whoever is played (js/sores.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.document ??= { getElementById: () => true };
const { helps, KINDS } = await import('base/aids.js'),
  { goes: walks, hops } = await import('base/frail.js'),
  { Wounds } = await import('base/wounds.js'),
  { Gore } = await import('base/gore.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Surgeons } = await import('hinterland/js/surgeons.js'),
  sores = await import('hinterland/js/sores.js');
const gone = (what, side, day = 0) => ({ what, side, low: true, day }),
  many = Array.from({ length: 200 }, (_, i) => i);

test('a bad leg has a crutch on the other side, a sore one a stick, and a sound one nothing', () => {
  assert.deepEqual(helps({ frail: { legL: 0.7 }, lost: [] }, 5, 1).crutch, [1]);
  assert.equal(helps({ frail: { legL: 0.25 }, lost: [] }, 5, 1).stick, 1);
  assert.equal(helps({ frail: { legL: 0.05 }, lost: [] }, 5, 1), null);
  assert.equal(helps({ frail: { legL: 0.6, legR: 0.6 }, lost: [] }, 5, 1).crutch.length, 2);
  assert.equal(helps({ frail: { legL: 0.7 }, lost: [] }, 5, 1, { free: false }), null, 'nor while their hands are wanted');
  // nobody holds a crutch in a hand that is not there
  assert.deepEqual(helps({ frail: { legL: 0.7 }, lost: [gone('arm', 1, 4)] }, 5, 1).crutch, [-1]);
}); // prettier-ignore

test('a stump has to heal first; then some have a wooden leg made, and the others keep the crutch', () => {
  const at = day => many.map(id => helps({ frail: {}, lost: [gone('leg', 1)] }, day, id));
  assert.ok(at(5).every(a => a.crutch && !a.peg));
  const later = at(60),
    pegs = later.filter(a => a.peg === 1).length;
  assert.ok(pegs > 90 && pegs < 160, `${pegs} of 200`);
  assert.ok(later.every(a => a.peg || a.crutch));
  assert.deepEqual(later, at(300), 'and it is the same one for good');
});

test('whoever has lost a hand has one of several things there, once it has healed', () => {
  const l = many.map(id => helps({ frail: {}, lost: [gone('arm', -1)] }, 60, id)?.hand);
  for (const k of KINDS) assert.ok(l.some(h => h?.kind === k && h.side === -1), k); // prettier-ignore
  assert.ok(
    l.some(h => !h),
    'and some have nothing',
  );
});

test('on a wooden leg one walks, and does not hop', () => {
  const p = { lost: [gone('leg', 1)] };
  assert.ok(hops(p));
  const q = { ...p, aids: { peg: 1 } };
  assert.ok(!hops(q) && walks(q) > walks(p) + 0.3);
});

test('a burn heals slowly, stays to be seen, and every part that was burned is known', () => {
  const w = new Wounds(),
    p = { id: 1 };
  w.burns(p, 'armR', 0.5);
  w.add(p, 'armL', 0.5, 'cut');
  w.burns(p, 'legR', 0.5);
  assert.deepEqual(w.now(p).lost.map(l => l.part), ['armR', 'legR']);
  w.tend(p, 0.9);
  w.day = 10;
  assert.ok(w.now(p).frail.armR > 1.5 * w.now(p).frail.armL);
  const g = new Gore(),
    kinds = () => g.get(p).cuts.map(c => c.kind);
  g.shows(p, w.now(p).list, w.now(p).lost, w.day);
  assert.ok(kinds().includes('burn') && kinds().includes('bound') && !kinds().includes('burnt'));
  w.day = 90;
  g.shows(p, w.now(p).list, w.now(p).lost, w.day);
  assert.deepEqual(kinds(), ['burnt', 'burnt']);
}); // prettier-ignore

test('whoever is seen for the first time with a fresh cut has it on their clothes, and after weeks no more', () => {
  const on = (age, care) => {
    const g = new Gore(),
      p = {};
    g.shows(p, [{ key: 'belly', deep: 0.6, worst: 0.6, how: 'cut', care, fest: 0, day: 30 - age }], null, 30); // prettier-ignore
    return g.get(p).on[2];
  };
  assert.ok(on(0.2, 0) > 0.3);
  assert.ok(on(0.5, 0.6) > 0.15);
  assert.ok(on(15, 0.6) < 0.02);
});

const surgery = () => {
  const t = new Trade(net(), new Ledger(), 4),
    g = { roads: { trade: t }, cities: [], date: () => t.day };
  return { t, s: new Surgeons(g) };
};
test('a wound goes along with whoever moves away, and nobody is left behind with it', () => {
  const { t, s } = surgery();
  s.hurts('farm:7', 'legL', 0.9, 'crush');
  t.lives.becomes('farm:7', 'road:3:1');
  const { of } = t.s.bodies;
  assert.ok(of['road:3:1']?.list[0].key === 'legL' && !('farm:7' in of));
});
test('of those whose house burns some wake too late, and what they have is a burn', () => {
  const { t, s } = surgery();
  s.hurts('farm:1', 'armL', 0.1, 'cut');
  const n = t.set.nodes[0];
  s.mishaps.burned(many.map(i => ({ id: 'farm:' + (100 + i), name: 'N' + i, x: n.x, z: n.z, sort: 'farm' })));
  const l = Object.entries(t.s.bodies.of).filter(([k]) => +k.slice(5) >= 100);
  assert.ok(l.length > 25 && l.length < 85, `${l.length} of 200`);
  assert.ok(l.every(([, q]) => q.list.every(w => w.how === 'burn' && /^(arm[LR]|leg[LR]|back|head)$/.test(w.key))));
}); // prettier-ignore

test('a small blow leaves nothing in whoever is played, a bad one stays until somebody has seen to it', () => {
  const run = (skill, days) => {
    const s = {};
    sores.adds(s, 'leg', 0.25, 1, 0);
    if (skill) sores.tends(s, skill);
    for (let d = 0; d < days; d += 0.1) sores.goes(s, d + 0.1, 0.1);
    return sores.bad(s, 'leg', days);
  };
  assert.equal(sores.adds({}, 'leg', 0.05, 1, 0), null);
  assert.ok(run(0, 6) > 0.3, 'left alone');
  assert.ok(run(0.7, 6) < 0.12, 'seen to');
  assert.equal(run(0, 60), 0, 'nothing of it is for ever');
  const s = {};
  sores.adds(s, 'leg', 0.4, 1, 0);
  const bare = sores.legs(s, 0),
    helped = sores.legs({ ...s, crutch: true }, 0);
  assert.ok(bare.jog < 0.4 && bare.walk < 0.75 && helped.walk > bare.walk + 0.1);
  assert.deepEqual(sores.legs({}, 0), { jog: 1, walk: 1 });
});

test('a bad leg and the crutch are still there when a game is opened again', async () => {
  const state = await import('hinterland/js/game/state.js'),
    st = state.fresh();
  state.restore(st, JSON.parse(JSON.stringify({ ...st, sores: { leg: { deep: 0.5, side: 1, day: 3, care: 0, fest: 0 }, crutch: true } }))); // prettier-ignore
  assert.ok(st.sores?.crutch && st.sores.leg.deep === 0.5);
});
test('a hook or a fork for a hand does not take the name of another thing people hold', async () => {
  const own = Object.keys((await import('base/aids.js')).THINGS);
  for (const n of [
    'farmtools',
    'housework',
    'camptools',
    'mealtools',
    'streettools',
    'onroad',
    'crafttools',
    'sheathed',
    'doorway',
  ]) {
    const { THINGS } = await import(`base/${n}.js`);
    for (const k of own) assert.ok(!THINGS[k], `${n}: ${k}`);
  }
});
