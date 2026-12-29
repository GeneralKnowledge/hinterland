// Whoever is hit in the middle of something breaks it off and gives way to the blow (Reuben, 29 December 2026: "animations shouldn't just continue ticking by
// when new information's there"): a blow, a spin, a parry, a kick, a stumble, a second blow straight after the first; from in front, from behind, from the side.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Moves, Mover, PARTS, PART } = await import('base/moves.js'),
  { flow } = await import('base/flows.js'),
  { swing, about } = await import('base/swing.js'),
  { rng } = await import('base/random.js'),
  { some } = await import('base/acting.js');
void some;
const M = new Moves(),
  out = new Float32Array(PARTS * 8),
  DT = 1 / 60,
  SWORD = { long: 0.93 };
Math.random = rng(41);
const me = { x: 0, y: 0, z: 0, yaw: 0, tall: 1, id: 5, skill: 0.9 },
  foe = { x: 0, y: 0, z: -1.3, yaw: Math.PI, tall: 1 };
const blows = name => {
  const s = name === 'cut' ? swing({ at: [0.05, 1.3, -1.3], way: 0.4, lands: 0.6, long: 0.93 }) : flow(name, me, SWORD, foe).swing; // prettier-ignore
  return { swing: s, lands: s.lands };
};
// What they are in the middle of: how long before the blow comes, and what the rules say of them until then.
const DOING = {
  'a cut, wound up': [0.3, () => ({ blow: blows('cut') })],
  'a cut, coming round': [0.52, () => ({ blow: blows('cut') })],
  'a cut that has landed': [0.7, () => ({ blow: blows('cut') })],
  'a spin': [0.4, () => ({ blow: blows('whirls') })],
  'a low sweep': [0.35, () => ({ blow: blows('sweeps') })],
  'a parry': [0.4, () => ({ ward: { shield: false, side: 0.4, high: 0.8 } })],
  'a shield held up': [0.4, () => ({ ward: { shield: true, side: 0, high: 0.6 }, wear: 8 })],
  'a kick': [0.3, t => ({ plays: { name: 'boots', t } })],
  'a stumble': [0.3, t => ({ plays: { name: 'stumbles', t } })],
  'a roll': [0.25, () => ({ once: ROLL })],
};
const ROLL = { name: 'roll', from: 0.05, to: 0.8, rate: 1.7 };
const FROM = { front: [0, 1], behind: [0, -1], left: [1, 0], right: [-1, 0] };
const run = (doing, from, { hits = true, dies = false, again = false } = {}) => {
  const [until, does] = DOING[doing],
    m = new Mover(5),
    list = [],
    fixed = does(0);
  let jolt = null,
    down = false;
  for (let t = 0; t < until + 0.7; t += DT) {
    const over = hits && t >= until;
    const p = { id: 5, gear: 0, tall: 1, wear: 0, yaw: 0, fray: 'fight', d: 3 };
    if (!over) Object.assign(p, fixed.plays ? does(t) : fixed);
    else {
      const [dx, dz] = FROM[from];
      jolt ??= { part: 'chest', side: 1, dx, dz, force: 1.1 };
      if (again && t > until + 0.15 && jolt.n === undefined) jolt = { part: 'head', side: 1, dx: -dx, dz: -dz, force: 1.1, n: 2 }; // prettier-ignore
      // in the middle of a turn they stay the way they had got to: brawl.js
      if (fixed.blow?.swing.round) p.yaw = about(fixed.blow.swing, until);
      Object.assign(p, { jolt, stung: t < until + 0.45 });
      down ||= dies;
      if (down) Object.assign(p, { down: true, fall: from === 'behind' ? 'behind' : 'front' });
    }
    // where that is in the world
    const at = Float64Array.from(m.show(M, p, 0, DT, t, out, 0)),
      c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    for (let i = 0; i < at.length; i += 3) [at[i], at[i + 2]] = [c * at[i] + s * at[i + 2], c * at[i + 2] - s * at[i]]; // prettier-ignore
    list.push(at);
  }
  return { list, at: Math.ceil(until / DT - 1e-6) };
};
const far = (a, b, parts) => Math.max(...parts.map(i => Math.hypot(a[i * 3] - b[i * 3], a[i * 3 + 1] - b[i * 3 + 1], a[i * 3 + 2] - b[i * 3 + 2]))); // prettier-ignore
const fixed = doing => doing === 'a spin'; // that one looks another way by then
const HANDS = [PART.handL, PART.handR],
  ALL = [PART.handL, PART.handR, PART.head, PART.chest, PART.footL, PART.footR];

for (const doing of Object.keys(DOING))
  test(`${doing}: a hit from any side breaks it off, without a jump`, () => {
    for (const from of Object.keys(FROM))
      for (const how of [{}, { dies: true }, { again: true }]) {
        const { list, at } = run(doing, from, how),
          name = `${doing}, ${from}, ${JSON.stringify(how)}`;
        // the frame it comes in goes on from the one before
        let most = 0;
        for (let i = at - 1; i < list.length - 1; i++) most = Math.max(most, far(list[i], list[i - 1], ALL));
        assert.ok(
          most < (doing === 'a roll' ? 0.36 : how.dies ? 0.27 : 0.22),
          `${name}: ${most.toFixed(2)} m in one frame`,
        );
        // a quarter of a second on, nothing is left of what they were doing: it is the same as for somebody who was doing something else
        const other = run(doing === 'a kick' ? 'a parry' : 'a kick', from, how),
          k = Math.round(0.45 / DT);
        if (!how.dies && !fixed(doing)) {
          const d = far(list[at + k], other.list[other.at + k], HANDS);
          assert.ok(d < 0.2, `${name}: ${d.toFixed(2)} m from what somebody else does`);
        }
      }
  });
test('it is seen at once, and the other way when it comes from the other side', () => {
  for (const doing of Object.keys(DOING)) {
    const k = Math.round(0.1 / DT),
      head = from => {
        const { list, at } = run(doing, from);
        return [list[at + k][PART.head * 3] - list[at - 1][PART.head * 3], list[at + k][PART.head * 3 + 2] - list[at - 1][PART.head * 3 + 2]]; // prettier-ignore
      },
      [, front] = head('front'),
      [, behind] = head('behind'),
      // whoever is upside down goes on over
      roll = doing === 'a roll',
      [left] = head('left'),
      [right] = head('right');
    assert.ok(front - behind > 0.05, `${doing}: from in front ${front.toFixed(2)}, from behind ${behind.toFixed(2)}`); // prettier-ignore
    assert.ok(roll || left - right > 0.05, `${doing}: from the left ${left.toFixed(2)}, from the right ${right.toFixed(2)}`); // prettier-ignore
  }
});
