// Fish that keep together, take fright and are taken (base/shoals.js), and salmon at a fall (base/run.js), without a picture.
import { luck } from './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
luck();
const { Shoals, KINDS } = await import('base/shoals.js'),
  { Run } = await import('base/run.js');
const FAR = { x: 1e4, z: 0 },
  fish = { drawn: [], draw(l) { this.drawn = l; } }, // prettier-ignore
  pond = (schools, o = {}) =>
    new Shoals({}, { schools: () => schools, level: () => 0, h: (x, z) => (Math.hypot(x, z) < 20 ? -1.6 : 1) }, { fish, ...o }), // prettier-ignore
  live = (s, who, secs, speed = 0, others) => {
    for (let t = 0; t < secs; t += 0.05) s.update(0.05, who, speed, others);
  },
  all = s => [...s.schools.values()].flatMap(q => q.list),
  // how wide a shoal is, and how much it is all one way (0 to 1)
  wide = l => {
    const x = l.reduce((a, b) => a + b.x, 0) / l.length,
      z = l.reduce((a, b) => a + b.z, 0) / l.length;
    return Math.sqrt(l.reduce((a, b) => a + (b.x - x) ** 2 + (b.z - z) ** 2, 0) / l.length);
  },
  oneWay = l => Math.hypot(l.reduce((a, b) => a + Math.sin(b.yaw), 0), l.reduce((a, b) => a + Math.cos(b.yaw), 0)) / l.length; // prettier-ignore
const rolled = f => {
  luck();
  return f();
};
test('every kind stays in the water, keeps together and never comes out as nothing', () =>
  rolled(() => {
    for (const kind of Object.keys(KINDS)) {
      const s = pond([{ id: kind, kind, x: 4, z: 2 }]);
      live(s, { x: 9, z: 9 }, 60, 1);
      const l = all(s);
      assert.ok(l.length >= KINDS[kind].n[0] * 0.9, kind);
      for (const b of l) assert.ok(Math.hypot(b.x, b.z) < 20.6 && b.y < 0 && b.y > -1.6 && Number.isFinite(b.yaw + b.beat + b.pitch), `${kind} ${b.x} ${b.y} ${b.z}`); // prettier-ignore
      if (KINDS[kind].own < 0.4) assert.ok(wide(l) < 0.6 + KINDS[kind].gap * l[0].long * Math.sqrt(l.length) * 1.6, `${kind} is ${wide(l)} wide`); // prettier-ignore
    }
  }));
test('a fright goes through all of them faster than anybody could touch them, and passes', () => {
  // one shoal may lie badly for it, so it is the middle of nine that counts
  const runs = Array.from({ length: 9 }, (_, i) => {
      luck(4711 + i * 7919);
      const s = pond([{ id: 'a', kind: 'minnow', x: 0, z: 0, n: 40 }]);
      live(s, FAR, 25);
      const l = all(s),
        calm = wide(l);
      s.scare(l[0].x, l[0].z, 0.3);
      live(s, FAR, 0.6);
      const scared = l.filter(b => b.fear > 0 || b.v > 4 * b.long).length,
        burst = wide(l) / calm;
      live(s, FAR, 3);
      const one = oneWay(l);
      live(s, FAR, 60);
      assert.ok(l.every(b => !b.fear) && wide(l) < 2.5, `calm again: ${wide(l)}`);
      return { scared, burst, one };
    }),
    mid = k => runs.map(r => r[k]).sort((a, b) => a - b)[4];
  if (process.env.SHOW) console.log(runs);
  assert.ok(mid('scared') > 30, `nearly all of them: ${mid('scared')}`);
  assert.ok(mid('burst') > 1.15, `they burst apart: ${mid('burst')}`);
  assert.ok(mid('one') > 0.6, `one school: ${mid('one')}`);
});
test('a pike lies still until it does not, and the small ones know', () =>
  rolled(() => {
    const s = pond([
      { id: 'p', kind: 'pike', x: 2, z: 0 },
      { id: 'r', kind: 'roach', x: 0, z: 0, r: 2, n: 20 },
    ]);
    let struck = 0,
      still = 0,
      n = 0;
    for (let t = 0; t < 400; t += 0.05) {
      s.update(0.05, FAR, 0);
      const [p] = s.schools.get('p').list;
      n++;
      still += p.v < 0.25;
      struck += p.strike > 0 && s.schools.get('r').list.some(b => b.fear > 0);
    }
    assert.ok(struck > 3 && still / n > 0.6, `${struck} ${still / n}`);
  }));
test('one that is taken out of the water is gone from its shoal, also for whoever comes back', () => {
  luck();
  const s = pond([{ id: 'a', kind: 'roach', x: 0, z: 0, n: 12 }]);
  live(s, FAR, 1);
  const [b] = s.near(0, 0, 9),
    h = s.take(b);
  assert.equal(all(s).length, 11);
  Object.assign(h, { x: 1, y: 2, z: 3 });
  live(s, FAR, 0.1);
  assert.ok(fish.drawn.includes(h) && h.level === undefined);
  s.drop(h);
  s.schools.clear();
  s.look = 0;
  live(s, FAR, 0.1);
  assert.equal(all(s).length, 11);
});
test('salmon hold under a fall, leap one after another, and only some come over', () =>
  rolled(() => {
    const drop = 0.55,
      way = Array.from({ length: 30 }, (_, i) => ({ x: 0, z: 15 - i, y: i < 16 ? 0 : drop })),
      s = new Shoals({}, { schools: () => [], level: (x, z) => (z > -0.5 ? 0 : drop), h: (x, z) => (z > -0.5 ? -1.2 : -0.1) }, { fish }), // prettier-ignore
      run = new Run(s, { falls: () => [{ id: 'f', way, at: 15 }] });
    let leaps = 0,
      over = 0,
      told = 0,
      most = 0;
    const up = new Set();
    for (let t = 0; t < 240; t += 0.05) {
      const next = run.leap('f');
      if (next && next.t < 0.1) told++;
      run.update(0.05, FAR, 0);
      s.update(0.05, FAR, 0);
      for (const b of run.list) {
        assert.ok(Number.isFinite(b.x + b.y + b.z + b.yaw + b.pitch));
        if (b.air) most = Math.max(most, b.y);
        if (b.air && !up.has(b)) (up.add(b), leaps++, (over += b.ok));
        if (!b.air) up.delete(b);
      }
    }
    assert.ok(leaps > 40 && over > leaps * 0.3 && over < leaps * 0.85, `${over} of ${leaps}`);
    assert.ok(told > 10 && most > drop && most < drop + 1.2, `${told} ${most}`);
    // every one of them has its head up the river unless it is falling back
    assert.ok(run.list.filter(b => !b.air).every(b => Math.cos(b.yaw) > 0), 'up the river');
    assert.ok(fish.drawn.length >= run.list.length);
  }));
