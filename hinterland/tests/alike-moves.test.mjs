// No two people do anything in just the same way (Reuben, 29 December 2026: "We should make sure we do this for all animations where possible").
// Goes through every movement there is, so a new one that is the same for everybody is found here.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Moves, Mover, PARTS } = await import('base/moves.js'),
  { CLIPS } = await import('base/moves-data.js'),
  { ACTS, SCENES } = await import('base/acts.js'),
  { MEDLEYS } = await import('base/medleys.js'),
  { Actor } = await import('base/acting.js'),
  { USES, Worker } = await import('base/uses.js'),
  M = new Moves(),
  out = new Float32Array(PARTS * 8);
const SCENE = new Set(Object.values(SCENES).map(s => s.first));
const far = (a, b) => {
  let most = 0;
  for (let i = 0; i < a.length; i += 3) most = Math.max(most, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); // prettier-ignore
  return most;
};
// Where everything of six people is, moment by moment, who begin the same at the same time.
const six = (of, long = 3) =>
  [3, 4, 5, 6, 7, 8].map(id => {
    const m = new Mover(id),
      list = [];
    for (let t = 0; t < long; t += 1 / 30) {
      const p = { id, gear: -1, tall: 1, ...of(id, t) };
      list.push([...m.show(M, p, p.v ?? 0, 1 / 30, t, out, 0)]);
    }
    return list;
  });
// How far the hand or foot that differs most is apart, on average over time, between any two of them at the least. but: so many pairs may be closer than that.
const apart = (all, but = 0) =>
  all
    .flatMap((a, i) => all.slice(i + 1).map(b => a.reduce((s, at, k) => s + far(at, b[k]), 0) / a.length))
    .sort((a, b) => a - b)[but];
const smooth = (all, name, most) => {
  for (const a of all)
    for (let i = 12; i < a.length; i++)
      assert.ok(far(a[i], a[i - 1]) * 30 < most, `${name}: jumps at ${((i / 30) | 0)} s, ${(far(a[i], a[i - 1]) * 30).toFixed(1)} m/s`); // prettier-ignore
};

test('every recorded movement is done differently by everybody', () => {
  const same = [];
  for (const name of Object.keys(CLIPS)) {
    // in step with each other, so that only how they do it can differ
    const all = /^death/.test(name)
      ? six((id, t) => ({ down: true, dead: true, fall: 'front' }), 2.5)
      : six((id, t) => ({ act: name, at: t }), 2.5);
    if (apart(all) < 0.012) same.push(`${name} ${apart(all).toFixed(3)}`);
  }
  assert.deepEqual(same, []);
});
test('every kind of work with something in the hands is done differently by everybody', () => {
  const same = [];
  for (const [name, U] of Object.entries(USES)) {
    if (!U.things.length || U.things.every(q => q.hang || q.stands || q.fixed)) continue;
    if (U.things.some(q => q.fixed && q.when)) continue; // what they let go of stays just where it was let go of
    const hands = [3, 4, 5, 6].map(id => {
      const w = new Worker(id),
        list = [];
      for (let t = 0; t < 2 * (U.long ?? 1); t += 0.1) {
        w.begin(name, 0.1, { time: t, mouth: [0, 1.5, -0.12] });
        list.push(w.list.flatMap(q => [...q.T.at]));
      }
      return list;
    });
    let least = 9;
    hands.forEach((a, i) => hands.slice(i + 1).forEach(b => {
      let s = 0;
      const n = a.filter(x => x.length).length; // a bird that is let go is in the hands for half of the time only
      a.forEach((x, k) => x.length && x.length === b[k].length && (s += far(x, b[k]) / n));
      least = Math.min(least, s);
    })); // prettier-ignore
    if (least < 0.004) same.push(`${name} ${least.toFixed(4)}`);
  }
  assert.deepEqual(same, []);
});
test('nobody is pushed over, stumbles or lies there like the next one, and nothing jumps', () => {
  const same = [];
  for (const name of Object.keys(ACTS)) {
    const A = ACTS[name];
    if (A.clock || A.covered || SCENE.has(name)) continue; // done together, a hand has to arrive on somebody, or there is a cover over it
    const go = actors => six((id, t) => {
      if (A.loop && !A.ends) return { act: name };
      const a = (actors[id] ??= new Actor(name, { x: 0, z: 0, yaw: 0 }));
      a.update(1 / 30);
      return a.look;
    }, 2); // prettier-ignore
    let all = go({});
    // how fast one goes over follows from how many went before (base/acting.js), so two of six may come out the same by chance, but not in six after six
    for (let i = 0; i < 3 && apart(all, 1) < 0.012; i++) all = go({});
    // in the air it is the fight that says how far and how fast (base/leap.js)
    if (!A.aloft && apart(all, 1) < 0.012) same.push(`${name} ${apart(all, 1).toFixed(3)}`);
    smooth(all, name, ACTS[name].exact ? 21 : 14); // a recorded foot really goes that fast
  }
  assert.deepEqual(same, []);
});
test('people who sit, talk at table or change from one thing to another do not jump', () => {
  for (const act of ['sitting-idle', 'sitting-talking', 'sit-ground-idle', 'pray', 'sleeping', 'greeting', 'insult', 'dance-simple'])
    smooth(six(() => ({ act }), 12), act, 9); // prettier-ignore
  assert.ok(Object.keys(MEDLEYS).length > 3);
});
