// What stays where it hit (base/stuck.js), where an arrow goes into an animal (base/shot.js), and shields that get too heavy (base/battle.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Stuck, MOST, KINDS } = await import('base/stuck.js'),
  { Shots, inside, wide, astray, ORGANS } = await import('base/shot.js'),
  { MENAGERIE } = await import('base/menagerie.js'),
  { Battle } = await import('base/battle.js'),
  { GEAR, WEAR } = await import('base/crowd.js');

const crowd = () => ({ crowd: { fix: (id, part, side, at, way) => ({ at: [at.x, at.y, at.z], way }), stuck: (id, o) => ({ x: o.at[0], y: o.at[1], z: o.at[2], way: o.way }), known: new Map() }, pieces: { list: [] }, fray: new Map(), lying: [] }), // prettier-ignore
  hit = (part = 'chest') => ({ part, side: 1, x: 0, y: 1.2, z: 0 }),
  way = [0, 0, -1];
test('nobody ever looks like a hedgehog, and the lists never grow without end', () => {
  const s = new Stuck({ eye: { x: 0, y: 0, z: 0 } }),
    people = crowd();
  let n = 0;
  for (let i = 0; i < 100; i++) n += !!s.body(people, 1, hit(), { way });
  assert.equal(n, MOST.body);
  n = 0;
  for (let i = 0; i < 100; i++) n += !!s.body(people, 2, hit(), { way, wear: WEAR.plates });
  assert.equal(n, MOST.plates);
  for (let i = 0; i < 100; i++) s.body(people, 3, hit('shield'), { way, kind: i % 2 ? 'dart' : 'shaft' });
  assert.ok(s.load(people, 3) >= 1 && s.count(people, 3) === 0);
  for (let id = 10; id < 400; id++) s.body(people, id, hit(), { way });
  for (let i = 0; i < 1000; i++) s.ground({ x: i, y: 0, z: 0 }, [0, -1, 0]);
  assert.ok(s.list.length <= MOST.people && s.still.length === MOST.ground);
  const b = {};
  for (let i = 0; i < 50; i++) s.beast({}, b, { kind: 'shaft', bone: 'chest', at: [0, 1, 0], way });
  assert.equal(b.shafts.length, MOST.beast);
});
test('a shield takes along what is stuck in it, and it can be pulled out again', () => {
  const s = new Stuck({ eye: { x: 0, y: 0, z: 0 } }),
    people = crowd(),
    piece = { K: { mid: [0, 0, 0] }, x: 5, y: 0, z: 5, q: [0, 0, 0, 1] };
  people.pieces.list.push(piece);
  s.body(people, 1, hit('shield'), { way, kind: 'dart' });
  s.body(people, 1, hit(), { way });
  assert.equal(s.sheds(people, 1, piece), 1);
  assert.equal(s.load(people, 1), 0);
  assert.equal(s.count(people, 1), 1);
  const near = s.near('dart', 5, 5, 3);
  assert.equal(near.o.piece, piece);
  s.take(near.o);
  assert.equal(s.near('dart', 5, 5, 3), null);
});
test('the living get them out after the fight, the dead keep them', () => {
  const s = new Stuck({ eye: { x: 0, y: 0, z: 0 } }),
    people = { ...crowd(), land: { up: () => 0 } },
    battle = { over: 0 };
  people.crowd.known.set(1, { x: 0, z: 0 });
  s.body(people, 1, hit(), { way, man: { mode: 'fight', battle } });
  s.body(people, 2, hit(), { way, man: { mode: 'dead', battle } });
  for (let i = 0; i < 40; i++) s.update(1);
  assert.equal(s.count(people, 1), 0);
  assert.equal(s.count(people, 2), 1);
  assert.equal(s.still.length, 1); // and dropped
});
// A deer that stands there at ease, looking along -z.
const [rig] = MENAGERIE.deer,
  deer = () => {
    const b = { kind: 'deer', head: 0, x: 0, z: 0 },
      bodies = { at: { x: 0, y: 0, z: 0 }, rowOf: new Map([[b, 0]]), bent: { deer: { forms: [{ rig }] } }, bone: (o, n, m) => (rig.J[{ loin: 'pelvis' }[n] ?? n] || /\d$|head|neck|chest|pelvis|loin/.test(n) ? m.identity() : null) }; // prettier-ignore
    return { of: { bodies, struck: (at, yaw, far, hurt, m) => (hurt > 1 ? (m.id.fall = 1) : 0) }, id: b };
  };
test('where it goes in decides: heart and lungs, belly, haunch, leg, or past', () => {
  const { J, H } = rig,
    S = new Shots(),
    L = J.thigh0[2] - J.arm0[2],
    at = (s, y) => S.hit(deer(), { x: -0.0, y, z: J.arm0[2] + s * L }, [1, 0, 0])?.organ ?? null,
    mid = J.fore0[1] + 0.55 * (J.chest[1] - J.fore0[1]);
  assert.ok(['lungs', 'heart'].includes(at(0.28, mid)), at(0.28, mid));
  assert.equal(at(0.78, mid), 'gut');
  assert.equal(at(1.05, mid + 0.02 * H), 'flesh');
  assert.equal(at(0.3, 3), null);
  assert.ok(['leg', null].includes(at(0, J.cannon0[1] - 0.05)));
  assert.equal(inside(rig, [0, 5, 0]), null);
});
test('of the arrows that were not well aimed many wound, and those deer live', () => {
  const S = new Shots(),
    n = {},
    many = 400;
  for (let i = 0; i < many; i++) {
    const m = deer(),
      p = S.aim(m),
      [a, b, c] = astray(wide({ d: 30, v: 0 }) * 2),
      h = S.hit(m, { x: p.x + a, y: p.y + b, z: p.z + c }, [1, 0, 0]);
    n[h?.organ ?? 'past'] = (n[h?.organ ?? 'past'] ?? 0) + 1;
  }
  const lives = Object.entries(n).reduce((s, [k, v]) => s + (ORGANS[k] && !ORGANS[k].dies && !ORGANS[k].now ? v : 0), 0); // prettier-ignore
  assert.ok(lives > 0.04 * many && lives < 0.6 * many, JSON.stringify(n));
  assert.ok(n.past > 0.1 * many, JSON.stringify(n));
});
test('hit in the lungs it runs on for a while and falls, hit in the haunch it heals', () => {
  const S = new Shots(),
    a = deer(),
    b = deer();
  S.takes(a, { organ: 'lungs', dies: 12, bleeds: 1, slow: 0.1 });
  S.takes(b, { organ: 'flesh', dies: 0, bleeds: 0.35, slow: 0.25, heals: 60 });
  for (let t = 0; t < 10; t++) S.update(1);
  assert.ok(!a.id.fall && b.id.bleeds < 0.35);
  for (let t = 0; t < 60; t++) S.update(1);
  assert.ok(a.id.fall && !b.id.fall);
  assert.equal(b.id.hurt, 0);
});
test('spears are thrown before two lines meet, and those who have one in their shield let it go', () => {
  const b = new Battle({ seed: 5 }),
    men = [0, 1].map(side => Array.from({ length: 14 }, (_, i) => b.add({ id: side * 100 + i, p: {}, world: {}, side, gear: GEAR.sword, wear: side ? WEAR.shield : 0, heart: 0.9, skill: 0.6, darts: side ? 0 : 2, x: (i - 7) * 1.1, z: side ? -14 : 14, yaw: side ? Math.PI : 0 }))); // prettier-ignore
  assert.ok(men[0].every(m => m.gear === GEAR.spear && m.own === GEAR.sword));
  let heavy = 0;
  const laden = b.laden.bind(b);
  b.laden = (q, kind) => (kind === 'dart' && heavy++, laden(q, kind));
  for (let i = 0; i < 30 * 14; i++) b.update(1 / 30);
  assert.ok(b.volleys.cast[0] >= 10, 'thrown ' + b.volleys.cast);
  assert.ok(b.volleys.hits[0] + heavy >= 3, `met ${b.volleys.hits[0]} and ${heavy} shields`);
  assert.ok(!heavy || men[1].some(m => !(m.wear & WEAR.shield)));
  assert.ok(KINDS.dart.long > 1);
});

// Somebody who stands there at rest, looking along -z.
const { Solid, entry } = await import('base/solid.js'),
  { PART, PARTS } = await import('base/moves.js');
test('an arrow goes in anywhere on somebody, never at a few places', () => {
  const pose = new Float32Array(PARTS * 8);
  for (let i = 0; i < PARTS; i++) pose[i * 8 + 3] = 1;
  const S = Solid.from(pose, 0, { x: 0, y: 0, z: 0, yaw: 0 }, { board: true }),
    seen = new Set(),
    bones = new Set(),
    parts = {};
  for (let i = 0; i < 2000; i++) {
    const a = (i % 7) * 0.9,
      h = S.anywhere([Math.sin(a), 0, Math.cos(a)]);
    if (!h) continue;
    seen.add([h.x, h.y, h.z].map(v => v.toFixed(2)).join());
    bones.add(h.bone);
    parts[h.part] = (parts[h.part] ?? 0) + 1;
  }
  assert.ok(seen.size > 1200, `${seen.size} places`);
  assert.equal(bones.size, 15, 'every part of the body, hands and feet as well');
  assert.ok(parts.chest + parts.belly > parts.head * 3, 'mostly the large parts');
  // the red mark is on the skin, on the side it came from
  const at = S.line([0.05, 1.3, -2], [0.05, 1.3, 2]),
    e = entry({ ...at, dx: 0, dy: 0, dz: 1 });
  assert.ok(Math.abs(Math.hypot(e.x, e.z) - 0.17) < 1e-6 && e.z < 0);
  const on = S.anywhere([0, 0, 1], 'shield'),
    off = Math.hypot(...['x', 'y', 'z'].map((k, i) => on[k] - S.shield.at[i]));
  assert.ok(on.part === 'shield' && off < S.shield.r);
});
test('what is in an arm that comes off falls down with it', () => {
  const s = new Stuck({ eye: { x: 0, y: 0, z: 0 } }),
    people = { ...crowd(), land: { up: () => 0 } };
  people.crowd.fix = (id, part, side, at, way) => ({ part, at: [at.x, at.y, at.z], way });
  people.crowd.known.set(1, { x: 0, z: 0 });
  s.body(people, 1, { ...hit('arm'), bone: PART.foreR }, { way });
  s.body(people, 1, { ...hit('chest'), bone: PART.chest }, { way });
  s.loses(people, 1, { what: 'arm', side: 1, low: true });
  assert.equal(s.count(people, 1), 1);
  assert.equal(s.still.length, 1);
});
