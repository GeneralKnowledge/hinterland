// What people make of it when something happens among them (base/stir.js): most go on and are held up, some look, some do something about it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { Stir } = await import('base/stir.js'),
  { Weave } = await import('base/weave.js');
const { hypot, abs, min } = Math,
  WALL = 3.4;
// A street 6.8 m wide with `n` people going up and down it. see({ t, list, stir, st, plan }) every step.
function street(n, secs, see, { bold = 0.4, rough = 0, bond, seed = 0 } = {}) {
  const world = {
      kin: () => 'human',
      age: p => p.age ?? 30,
      bond,
    },
    folk = Array.from({ length: n }, (_, i) => ({ id: i + 1, bold: typeof bold === 'function' ? bold(i + 1) : bold, job: 'farmer', parents: [] })), // prettier-ignore
    shut = (x, z) => abs(z) > WALL,
    said = [],
    people = {
      rough,
      fray: new Map(),
      lying: [],
      stage: { eye: { x: 0, z: 0 } },
      land: { up: () => 0 },
      weave: new Weave({ shut }),
      brawls: { feel() {}, drop: f => ((f.mode = 'down'), (f.fell = 'front')) },
      id: (_, p) => p.id,
      onSay: l => said.push(l),
      pushes: [],
      onPushed: (o, dx, dz, hard, holds) => people.pushes.push({ o, dx, dz, hard, holds }),
    },
    stir = new Stir(people, { shut }),
    st = { x: 0, z: 40, sword: 0 };
  stir.n = seed * 1000;
  let was = new Map();
  for (let t = 1 / 30; t < secs; t += 1 / 30) {
    const list = folk
      .filter(p => !p.dead)
      .map(p => {
        const i = p.id,
          v = 0.9 + 0.5 * ((i * 0.37) % 1),
          u = (i * 13.3 + v * t) % 140, // up the street, and down it again on the other side
          x = u < 70 ? u - 35 : 105 - u,
          z = 0.5 + 2.3 * ((i * 0.618) % 1),
          k = min(1, min(u % 70, 70 - (u % 70)) / 3);
        return { id: i, p, world, x, y: 0, z: (u < 70 ? -z : z) * k, yaw: u < 70 ? -Math.PI / 2 : Math.PI / 2, go: v, d: abs(x), tall: 1 }; // prettier-ignore
      });
    const plan = new Map(list.map(o => [o.id, [o.x, o.z]]));
    stir.update(list, t, 1 / 30, st);
    // those who fight: only as much of it as is needed here
    for (const [id, f] of people.fray) {
      f.t += 1 / 30;
      const o = list.find(o => o.id === id);
      if (f.t > f.end) people.fray.delete(id);
      else if (o) Object.assign(o, { x: f.x, z: f.z, fray: f.mode });
    }
    const { weave } = people;
    weave.begin(t);
    for (const o of list) weave.put(o.id, o.x, o.z, { going: !(o.exact || o.fray), r: o.sprawls ? 0.5 : 0.27 });
    weave.step();
    const drawn = new Map(list.map(o => [o.id, weave.of(o.id)]));
    see({ t, list, stir, st, plan, people, said, drawn, was });
    was = drawn;
  }
  return { stir, people, said, folk };
}
const near = (list, s) => list.filter(o => hypot(o.x - s.x, o.z - s.z) < 9);

test('nobody has anything to do with it as long as nothing happens', () => {
  street(60, 20, ({ stir }) => assert.equal(stir.who.size, 0));
});
test('one is thrown down: most go on, some stop or step back, a few are held up behind, and afterwards all are where they should be', () => {
  let pushed = false,
    held = 0,
    end = [];
  const kinds = {},
    seen = new Set();
  street(110, 130, ({ t, list, stir, plan, drawn, was }) => {
    if (t > 5 && !pushed) {
      const o = list.filter(o => abs(o.x) < 5).sort((a, b) => abs(a.z) - abs(b.z))[0];
      pushed = stir.push('nobody', o, 1, 0, 1);
      assert.ok(pushed);
    }
    for (const [id, w] of stir.who) for (const [s, k] of w.seen) if (!seen.has(`${id} ${s}`)) (seen.add(`${id} ${s}`), (kinds[k] = (kinds[k] ?? 0) + 1)); // prettier-ignore
    held = Math.max(held, [...stir.who.values()].filter(w => w.late > 1).length);
    for (const [id, [x, z]] of drawn) {
      assert.ok(abs(z) < WALL + 0.5, `${id} in the wall at ${t}: ${z}`);
      const b = was.get(id);
      if (b && abs(x - b[0]) < 30) assert.ok(hypot(x - b[0], z - b[1]) < 0.4, `${id} jumps at ${t}`);
    }
    if (t > 129.9) end = list.map(o => hypot(o.x - plan.get(o.id)[0], o.z - plan.get(o.id)[1]));
  });
  console.log(kinds, held);
  const all = Object.values(kinds).reduce((a, b) => a + b, 0);
  assert.ok(kinds.passes > all * 0.5);
  assert.ok((kinds.stares ?? 0) + (kinds.back ?? 0) + (kinds.helps ?? 0) > 2);
  assert.ok(held > 4 && held < 90, `${held} held up`);
  assert.ok(end.filter(d => d > 0.1).length < 4, `${end.filter(d => d > 0.1).length} still late`);
});
test('two beat each other: a ring stands round them, somebody steps in, and it is over some time', () => {
  let ring = 0,
    began = null,
    over = 0,
    tight = 0,
    n = 0;
  const kinds = {};
  street(110, 150, ({ t, list, stir }) => {
    if (t > 5 && !began) {
      const l = list.filter(o => abs(o.x) < 6).sort((a, b) => abs(a.z) - abs(b.z));
      began = stir.beat(l[0].id, l[1].id);
    }
    if (!began) return;
    const l = [...stir.who.values()].filter(w => w.role?.kind === 'ring');
    ring = Math.max(ring, l.length);
    for (const w of stir.who.values()) for (const k of w.seen.values()) kinds[k] = 1;
    for (const w of l) if (!w.way) (n++, hypot(w.at.x - began.x, w.at.z - began.z) < 1.6 && tight++);
    if (began.over) over ||= t;
  });
  console.log(kinds, { ring, over, tight, n });
  assert.ok(ring > 7, `${ring} in the ring`);
  assert.ok(tight < n * 0.05);
  assert.ok(over && over < 90);
});
