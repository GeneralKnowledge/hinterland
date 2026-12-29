// The man in full plate against many (base/plated.js): that what he does arrives, that nobody has decided the end, and that nothing of it is left behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { Battle } = await import('base/battle.js');
const { alone, MOVES } = await import('base/plated.js');
const { ACTS } = await import('base/acts.js');
const who = (side, i) => ({ id: side * 1000 + i, p: { id: side * 1000 + i }, world: {} });
const fight = (n, seed, each) => {
  const battle = new Battle({ seed }),
    him = alone(battle, { x: 0, z: 0, n, who });
  while (battle.over === null && battle.t < 200) {
    battle.update(1 / 30);
    each?.(battle, him);
  }
  return { battle, him };
};

test('he goes through fifty, and is struck all the while', () => {
  let won = 0;
  for (const seed of [77, 154, 231]) {
    const { battle, him } = fight(50, seed);
    if (battle.over !== 1) won++;
    assert.ok(battle.tally()[1].hurt + battle.tally()[1].dead > 18);
    assert.ok(him.iron.glanced > 40, 'iron rings');
  }
  assert.ok(won >= 2, `${won} of 3`);
});
test('there are too many of them in the end', () => {
  const { battle, him } = fight(220, 77);
  assert.equal(battle.over, 1);
  assert.equal(him.mode, 'dead');
  assert.ok(battle.men.every(m => !m.hangs && !m.held && (!m.led || m.led.takes)));
});
test('his pose is whole at every moment, and goes on from the last', () => {
  let was = null;
  fight(30, 385, (b, m) => {
    const p = m.iron.pose;
    assert.ok(p.every(Number.isFinite));
    for (const q of [m, ...b.men.filter(q => q.held)]) assert.ok(Number.isFinite(q.x + q.z));
    if (was) assert.ok(Math.hypot(m.x - was[0], m.z - was[1]) < 0.25, `jumped in ${m.iron.last}`);
    was = [m.x, m.z];
  });
});
test('whoever he has by the throat is lifted, comes down on their back, and it is over for them', () => {
  const battle = new Battle({ seed: 5 }),
    him = alone(battle, { x: 0, z: 0, n: 1, who }),
    q = battle.men[1],
    { iron } = him;
  Object.assign(q, { x: 0.2, z: 1.1, yaw: 0 });
  iron.begins('slam', [-0.2, 1.1], q);
  let high = -1,
    far = 0;
  while (q.mode === 'fight' && battle.t < 5) {
    battle.update(1 / 60);
    if (!q.held) continue;
    high = Math.max(high, q.held.pose[1]);
    if (iron.t > iron.now.holds[0] + 0.1) far = Math.max(far, iron.now.man.at(iron.t).hands[0].miss);
  }
  assert.ok(high > 0.3, `${high} m up`);
  assert.ok(far < 0.12, `his hand is ${far} m from the throat`);
  assert.notEqual(q.mode, 'fight');
  assert.equal(q.lies, 'back');
});
test('he goes where somebody stands, whichever way he looked before', () => {
  // each movement brings something of his to within reach of them
  for (const name of ['kick', 'stamp', 'butt'])
    for (const a of [-2, -0.8, 0, 0.8, 2]) {
      const battle = new Battle({ seed: 9 }),
        him = alone(battle, { x: 0, z: 0, n: 1, who }),
        { iron } = him,
        d = 1.15;
      iron.facing = 0;
      iron.begins(name, [Math.sin(a) * d, Math.cos(a) * d]);
      const [x, , z] = iron.out(iron.now.foot.at);
      assert.ok(Math.hypot(x - Math.sin(a) * d, z + Math.cos(a) * d) < 0.3, `${name} ${a}`);
    }
});
test('no movement of his is the same twice, and none stays in the book afterwards', () => {
  const r = [() => 0.2, () => 0.8].map(k => (a, b) => a + (b - a) * k());
  for (const n in MOVES) {
    if (n === 'dies' || n === 'slam') continue;
    const [p, q] = r.map(r => MOVES[n]({ r, S: 1.18, from: 0, side: 'R', at: [0, 1.3] }).end);
    assert.notEqual(p, q, n);
  }
  fight(20, 31);
  const left = Object.keys(ACTS).filter(k => /^(plated|throttled)#/.test(k)).length;
  assert.ok(left < 40, `${left} left`);
});
