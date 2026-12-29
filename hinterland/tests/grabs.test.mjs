// Taking hold of a weapon or a shield in a fight (base/grapple.js), and limbs that something heavy breaks (base/crushed.js).
// Reuben, 29 December 2026: "don't make it look silly", no arms ten feet long, nobody inside anybody, and whoever is stabbed lets go.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Grapples } = await import('base/grapple.js'),
  { GEAR, WEAR } = await import('base/crowd.js'),
  { mangles, breaks, adds, goes } = await import('base/crushed.js'),
  { rng } = await import('base/random.js');
// A small fight without anything around it: the soldier is number 1, and those who take hold come after.
const fight = (seed, { gear = GEAR.spear, wear = WEAR.shield, n = 1, board = false } = {}) => {
  Math.random = rng(seed);
  const fray = new Map(),
    at = new Map(),
    nothing = () => 0,
    dropped = [],
    wounds = { has: () => false, add: nothing, now: () => null, struck: nothing },
    brawl = new Proxy(
      { people: { fray, wounds, me: null, crowd: {}, list: [], land: { up: nothing } }, skill: o => o.p.skill, sore: nothing, strong: () => 1, quick: () => 1, shielded: () => false },
      { get: (t, k) => t[k] ?? ((...a) => (/drop|loses/.test(String(k)) && dropped.push(a), undefined)) },
    ), // prettier-ignore
    G = new Grapples(brawl);
  brawl.people.brawls = brawl;
  const add = (id, x, z, yaw, side, gear, wear) => {
    const o = { id, p: { id, skill: side ? 0.7 : 0.25 }, x, y: 0, z, yaw, tall: 1, gear, wear },
      f = {
        x,
        z,
        yaw,
        side,
        gear,
        mode: 'fight',
        foe: side ? 2 : 1,
        next: 1,
        hand: 0.5,
        skill: o.p.skill,
        t: 0,
      };
    fray.set(id, f);
    at.set(id, o);
    return { o, f };
  };
  const one = add(1, 0, 0, 0, 1, gear, wear),
    them = Array.from({ length: n }, (_, i) =>
      add(2 + i, (i - (n - 1) / 2) * 0.7, -1.7, Math.PI, 0, GEAR.none, 0),
    );
  const step = (dt = 1 / 30) => {
    G.update(dt, at, { x: 99, y: 0, z: 99 });
    for (const [id, f] of fray) {
      if (f.tug) {
        const [vx, vz] = G.pull(f);
        f.x += vx * dt;
        f.z += vz * dt;
      }
      Object.assign(at.get(id), { x: f.x, z: f.z, yaw: f.yaw, gear: f.gear });
    }
    G.after();
  };
  const takes = i => G.takes(them[i].o, them[i].f, one.o, one.f, board);
  return { G, one, them, step, takes, fray, at };
};
test('only within reach, only with a free hand, and no more hands than there are places for', () => {
  const a = fight(1, { n: 5 });
  a.them[0].f.z = -4;
  assert.equal(a.takes(0), null, 'from four metres away');
  for (const i of [1, 2, 3]) assert.ok(a.takes(i));
  assert.equal(a.takes(1), null, 'who has hold already');
  assert.equal(a.takes(4), null, 'a fourth on one shaft');
  assert.equal(fight(1, { gear: GEAR.none }).takes(0), null, 'nothing to take hold of');
});
test('no arm is stretched, nobody stands inside anybody, and nobody hangs there for ever', () => {
  for (const [name, how] of Object.entries({
    spear: { n: 1 },
    'a spear and three': { n: 3 },
    blade: { gear: GEAR.sword },
    shield: { board: true, n: 2 },
  }))
    for (let seed = 1; seed < 9; seed++) {
      const a = fight(seed, how);
      a.them.forEach((_, i) => a.takes(i));
      let t = 0;
      for (; t < 40 && a.G.list.length; t += 1 / 30) {
        a.step();
        if (t < 0.6) continue; // they are still stepping up to it
        for (const G of a.G.list)
          for (const h of G.hs) {
            const d = Math.hypot(h.f.x - a.one.f.x, h.f.z - a.one.f.z);
            assert.ok(
              d > 0.38 && d < 3.3,
              `${name}, ${seed}: ${d.toFixed(2)} m from each other after ${t.toFixed(1)} s`,
            );
          }
      }
      assert.ok(t < 40, `${name}, ${seed}: still at it after 40 s`);
      for (const f of a.fray.values()) assert.ok(!f.tug, `${name}, ${seed}: held by nothing`);
    }
});
test('whoever is stabbed while they hang on lets go', () => {
  let let_go = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const a = fight(seed);
    a.takes(0);
    for (let i = 0; i < 6; i++) a.step();
    if (!a.them[0].f.tug) continue;
    a.G.hurt(a.them[0].f, 1.1, 0.3);
    a.step();
    if (!a.them[0].f.tug) let_go++;
  }
  assert.ok(let_go > 15, `${let_go} of 20`);
});
test('a mace breaks an arm sooner than a leg, plates help, and an edge never does it', () => {
  Math.random = rng(4);
  const n = (part, more = {}, wear = 0) => Array.from({ length: 400 }, () => mangles({ part, side: 1, low: true, ...more }, 1.25, wear)).filter(Boolean).length; // prettier-ignore
  assert.ok(n('arm') > n('leg') && n('arm') > n('arm', {}, WEAR.plates));
  assert.equal(n('arm', { edge: true }), 0);
  assert.equal(n('head'), 0);
});
test('no two broken limbs are the same, and the same one only gets worse', () => {
  Math.random = rng(9);
  const l = Array.from({ length: 30 }, () => breaks('arm', 1, true, { much: 0.6 }));
  assert.equal(new Set(l.map(c => [c.y, c.way, c.to].map(v => v.toFixed(3)).join())).size, 30);
  const on = [];
  adds(on, l[0]);
  const was = l[0].to;
  adds(on, l[1]);
  assert.equal(on.length, 1);
  assert.ok(on[0].to > was);
  for (let i = 0; i < 300; i++) goes(on, 1 / 60);
  assert.ok(Number.isFinite(on[0].now) && Math.abs(on[0].now) < 1.4);
});
test('whatever comes off somebody, the book of their wounds knows where that is', async () => {
  const { Wounds } = await import('base/wounds.js');
  for (const what of ['arm', 'leg', 'head', 'waist']) {
    const w = new Wounds(),
      p = {};
    w.struck(p, { part: 'chest', side: 1, edge: true }, { n: 0.5, weight: 2, gone: { what, side: 1 } });
    for (const q of w.get(p).list) assert.match(q.key, /^((arm|leg)[LR]|head|back|belly)$/);
  }
});
