// How villagers go about their work (base/rounds.js): every round is one that can be walked, with things that people know how to hold.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { round, bring, pace } = await import('base/rounds.js'),
  { USES } = await import('base/uses.js'),
  { CLIPS } = await import('base/moves-data.js'),
  { hash } = await import('base/random.js');
const h = { store: { x: 12, z: 4 }, pile: { x: -9, z: 8 } },
  all = [];
for (const [doing, tasks] of Object.entries({
  farmer: ['reap', 'sow', 'glean', 'thresh', 'weed', 'plough', 'stack', undefined],
  woodcutter: ['split', undefined],
  digger: [0],
  gatherer: [0],
  merchant: [0],
  child: [0],
  'at the door': [0],
  'keeping watch': [0],
  guard: [0],
  leader: [0],
  'by the fire': [0],
}))
  // prettier-ignore
  for (const task of tasks)
    for (let id = 0; id < 40; id++) {
      const r = q => hash(id, q, 1),
        l = round({ id }, h, doing, [20, 30, 1, id % 2 ? [21, 30] : null, null, null, task || undefined], r, id % 3 ? 0.3 : 0.8); // prettier-ignore
      if (l) all.push({ doing, task, l });
    }
test('whatever they do or carry is something people have learnt, and what they carry can be carried', () => {
  assert.ok(all.length > 300);
  for (const { doing, l } of all)
    for (const { act, carry } of l) {
      assert.ok(!act || USES[act] || CLIPS[act], `${doing}: ${act}`);
      assert.ok(!carry || USES[carry]?.walks, `${doing}: carries ${carry}`);
      assert.ok(!USES[act]?.seat, `${doing}: ${act} needs something to sit on`);
    }
  for (const from of ['farmer', 'woodcutter', 'digger', 'gatherer', 'child'])
    for (const a of ['reap', 'glean', 'thresh', 'sow', undefined])
      for (const to of ['farmer', 'woodcutter', 'by the fire', 'at the door', 'keeping watch'])
        for (const b of ['reap', 'stack', 'split', 'sow', undefined])
          for (let i = 0; i < 8; i++) {
            const c = bring([from, a], [to, b], q => hash(i, q, 2), i / 8);
            assert.ok(!c || USES[c]?.walks, `${from} to ${to}: ${c}`);
          }
});
test('a round begins and ends where it began, without a jump, and none is begun that cannot be finished', () => {
  for (const { doing, l } of all)
    for (const left of [8, 40, 55, 200]) {
      let was = { x: 20, z: 30 },
        n = 0;
      for (let t = 0; t <= left; t += 0.1) {
        const q = pace(l, t, left) ?? { x: 20, z: 30 };
        assert.ok(Math.hypot(q.x - was.x, q.z - was.z) < 0.3, `${doing} jumps at ${t} of ${left}`);
        n += !!q.act;
        was = q;
      }
      assert.ok(Math.hypot(was.x - 20, was.z - 30) < 0.3, `${doing} is back`);
    }
});
