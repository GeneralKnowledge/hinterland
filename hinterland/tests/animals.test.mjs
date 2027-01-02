// The animals people keep: whose they are, that none comes from nowhere, and that what the traveller takes, sells or loses is missed or found.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
const tag = () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {}, replaceChildren(...l) { this.all = l; } }); // prettier-ignore
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
await import('hinterland/js/lands.js');
const { World } = await import('base/world.js'),
  { herding, herd, lose, gain, lack, spend, keeper } = await import('base/herds.js'),
  { shire } = await import('weald/js/shire.js'),
  { check } = await import('record/form.js'),
  { Village } = await import('hinterland/js/village.js');
const ALL = ['hen', 'cock', 'chick', 'cow', 'goat', 'sheep', 'dog', 'cat'],
  { set } = shire(-1, 1);
const land = (days = 130, state, seed = calm) => {
  const w = new World(set, seed, state, 0);
  if (!state) w.advance(days);
  return w;
};
// a world in which nobody goes hungry in the first 130 days: whether they have animals or not, it is the same
let calm = 0;
for (let same = false; !same && calm < 40;) {
  calm++;
  same = [null, () => ALL]
    .map(f => ((herding.of = f), JSON.stringify(land().s)))
    .every((t, i, l) => t === l[0]);
}
herding.of = null;
const busy = w => Object.keys(w.s.places).filter(id => herd(w, id).length > 4);
const village = (seed = 5, day = 260) => {
  const g = { day, date: () => g.day, st: { seed, bag: { food: 3, wood: 0, coin: 400 } }, shell: { aside: l => l.start(), play() {} }, woods: { people: { list: [] } } }; // prettier-ignore
  g.village = new Village(g, { world: () => null });
  g.village.who();
  const { L } = g.village;
  L.rest.house = {};
  for (const s of [L.at.town, L.at.village]) L.rest.house[s] = Object.fromEntries(g.village.b.members(s).map((h, i) => [h, i])); // prettier-ignore
  return g.village;
};

test('a land whose game does not ask for them has none', () => {
  herding.of = null;
  const w = land();
  for (const id in w.s.places) assert.equal(herd(w, id).length, 0);
});

test('one that is taken is missed, one that is brought stays, and a full herd changes nothing', () => {
  const plain = (() => {
    herding.of = null;
    return JSON.stringify(land().s);
  })();
  herding.of = () => ALL;
  const w = land();
  assert.equal(w.s.places[busy(w)[0]].lost, undefined);
  assert.equal(JSON.stringify(w.s), plain, 'nobody was hungry enough to eat them, so it is the same world');
  const id = busy(w)[0],
    all = herd(w, id);
  assert.equal(new Set(all.map(o => o.id)).size, all.length);
  for (const o of all) assert.ok(keeper(w, id, o.house), 'everyone belongs to somebody');
  assert.ok(lose(w, id, all[0].id));
  assert.ok(!lose(w, id, all[0].id), 'only once');
  assert.equal(herd(w, id).length, all.length - 1);
  gain(w, id, all[0]);
  assert.deepEqual(herd(w, id).map(o => o.id), all.map(o => o.id)); // prettier-ignore
  gain(w, id, { id: 'elsewhere/1.goat.0', kind: 'goat' });
  const again = land(0, copy(w.s));
  assert.deepEqual(herd(again, id), herd(w, id), 'the same after it was put away');
});

test('a place that loses its animals has less, until there are others', () => {
  herding.of = () => ALL;
  const w = land(),
    id = busy(w)[0],
    was = new Set(herd(w, id).map(o => o.id));
  while (spend(w, id, { best: true }).length);
  assert.ok(lack(w, id) > 0.99);
  w.advance(130 + 200);
  assert.ok(lack(w, id) < 0.01, 'after two years they are all there again');
  const back = herd(w, id).filter(o => o.stall);
  assert.ok(back.length && back.every(o => !was.has(o.id)), 'but they are not the same ones');
  assert.equal(wrong(w.s), null);
});

test('in the village every animal keeps its name, and what the traveller does is in the books', () => {
  const v = village(),
    { L, stock } = v,
    s = L.at.village,
    l = stock.list(s),
    coin = () => L.coin() - L.rest.coin,
    even = coin();
  assert.ok(l.length > 20);
  assert.equal(new Set(l.map(o => o.id)).size, l.length);
  const hen = l.filter(o => o.kind === 'hen')[1],
    n = L.has(hen.h, 'hen');
  assert.ok(stock.leaves(hen, 'bought', { coin: 3 }));
  assert.equal(L.has(hen.h, 'hen'), n - 1);
  assert.deepEqual(stock.list(s).map(o => o.id), l.map(o => o.id).filter(x => x !== hen.id)); // prettier-ignore
  const goat = l.find(o => o.kind === 'goat' && !o.young),
    who = stock.owner(goat),
    felt = L.feel(who, L.you);
  assert.ok(stock.leaves(goat, 'taken', { seen: true }));
  assert.ok(L.feel(who, L.you) < felt, 'they do not take it well');
  stock.comes(who, { kind: 'goat', young: 0 }, 0, 'back');
  const cow = [...stock.list(s), ...stock.list(L.at.town)].find(o => o.kind === 'cow');
  assert.ok(stock.leaves(cow, 'taken', { seen: false }));
  const [p, price] = stock.buyer(s, 'cow') ?? stock.buyer(L.at.town, 'cow') ?? [who, 0],
    id = stock.comes(p, { kind: 'cow', name: 'Bess', coat: 2 }, price, 'sold');
  assert.equal(v.b.get(id).name, 'Bess');
  assert.ok(Math.abs(coin() - even) < 1e-6, 'coin neither appears nor disappears');
  assert.deepEqual(check(v.b.w), []);
  for (let i = 0; i < 40; i++) L.step();
  assert.deepEqual(check(v.b.w), []);
  assert.ok(Math.abs(coin() - even) < 1e-6);
});

test('all that happens to animals can be told in a sentence', () => {
  const v = village(),
    { L, b } = v,
    seen = new Set();
  for (let i = 0; i < 96 * 4; i++) L.step();
  for (const e of b.w.events)
    if (['calved', 'lostcow', 'soldcow', 'lentcow', 'tookcow', 'fox'].includes(e.kind)) {
      const s = v.said.what(null, e);
      assert.ok(s && !/undefined|null/.test(s), `${e.kind}: ${s}`);
      seen.add(e.kind);
    }
  assert.ok(seen.size > 2, [...seen].join());
});

// ---- those that belong to nobody
const { Wild } = await import('base/wild.js'),
  { KINDS } = await import('base/bodies.js');
const wood = (o = {}) => {
  const trees = {
    about: (x, z, r) => [{ x: 6, y: 0, z: 0, s: 1, kind: 0 }].filter(t => Math.hypot(t.x - x, t.z - z) < r),
    trunk: (t, y) => ({ x: t.x, y, z: t.z, r: 0.3 }),
    bough: t => ({ x: t.x + 1, y: 5, z: t.z, way: 0 }),
  };
  return new Wild(
    null,
    null,
    { h: () => 0, dark: () => 0, trunks: () => [], trees, ...o.land },
    { bodies: { draw() {} } },
  );
};
const pass = (w, who, secs, speed = 0) => {
  for (let i = 0; i < secs * 20; i++) w.update(0.05, typeof who === 'function' ? who() : who, speed);
};
test('a bear warns before it comes, and lets go of whoever leaves', () => {
  const w = wood(),
    bites = [],
    told = [];
  w.hunt = { fire: () => 99, off: () => false, bite: (b, n) => bites.push(n) };
  w.onBear = what => told.push(what);
  const b = w.put('bear', 0, 0, 0),
    who = { x: 40, z: 0 };
  b.wait = 60; // up and about
  pass(w, who, 5);
  assert.equal(told.length, 0, 'it minds nobody at 40 m');
  who.x = 24;
  pass(w, who, 1, 1);
  assert.equal(told[0], 'seen');
  assert.equal(bites.length, 0);
  const { random } = Math;
  Math.random = () => 0.9; // this one means it; how often they do is in wild.test.mjs
  pass(w, () => ({ x: b.x + 4, z: b.z }), 5, 1);
  assert.equal(bites.length, 0, 'keeping ahead of it is enough');
  pass(w, { x: b.x + 4, z: b.z }, 3);
  Math.random = random;
  assert.ok(told.indexOf('warns') > 0 && told.indexOf('comes') > told.indexOf('warns'), told.join());
  assert.ok(bites.length > 0);
  const n = bites.length;
  pass(w, () => ({ x: b.x + 60, z: b.z }), 30);
  assert.equal(bites.length, n);
  assert.equal(b.mood, 'roam');
});
test('no bear hurts anybody by a fire', () => {
  const w = wood(),
    bites = [];
  w.hunt = { fire: () => 3, off: () => false, bite: (b, n) => bites.push(n) };
  const b = w.put('bear', 0, 0, 0);
  pass(w, () => ({ x: b.x + 2, z: b.z }), 20, 1);
  assert.equal(bites.length, 0);
});
test('a pose looks the same each time for the same moment', () => {
  const w = wood(),
    b = w.put('bear', 0, 0, 0),
    shot = (act, at) => {
      w.pose(b, { act, at, x: 1, z: 2, yaw: 3 });
      return JSON.stringify([b.x, b.z, b.yaw, b.up, b.jaw, b.low, b.tip, b.reach, b.wag, b.look]);
    };
  for (const act of ['stand', 'rear', 'roar', 'swipe', 'flinch']) {
    const a = shot(act, 0.4);
    pass(w, { x: 3, z: 3 }, 2, 1);
    shot('roar', 0.9);
    assert.equal(shot(act, 0.4), a, act);
  }
  w.pose(b, { act: 'rear', at: 0.5 });
  assert.ok(b.up > 0.99);
  w.pose(b, { act: 'roar', at: 0.5 });
  assert.ok(b.jaw > 0.7);
});
test('a squirrel that is come upon ends up in a tree', () => {
  const w = wood(),
    q = w.put('squirrel', 3, 0, 0, 0);
  pass(w, { x: 0, z: 0 }, 6, 1);
  assert.ok(q.tree && q.up > 2, `${q.mood} ${q.up}`);
});
test('an owl that is sent somewhere sits there', () => {
  const w = wood(),
    o = w.put('owl', 0, 6, 0, 1);
  w.send(o, { x: 14, y: 5, z: 3, way: 2 });
  pass(w, { x: 0, z: 0 }, 9);
  assert.deepEqual([o.mood, o.x, o.y, o.z], ['sit', 14, 5, 3]);
  assert.ok(o.fold > 0.9);
});
test('every kind that is drawn has what drawing it needs', () => {
  for (const [k, K] of Object.entries(KINDS)) {
    assert.ok(K.tall > 0 && (K.made || K.trunk.length) && K.neck.length === 3 && K.legs.length === 3, k);
    if (K.beads) assert.equal(K.beads.length, K.heads.length, k);
  }
});

const { looks, COATS } = await import('base/farmyard.js'),
  { bred, COLOURS } = await import('base/strain.js');
test('an animal always looks the same, and the striking ones are the fewer', () => {
  for (const kind of Object.keys(COATS).filter(bred)) {
    const n = {};
    if (COLOURS[kind])
      assert.equal(COLOURS[kind].length, COATS[kind].length, `${kind}: every colour has a name`);
    for (let i = 0; i < 400; i++) {
      const a = looks(kind, `${kind}${i}`, undefined, COATS[kind].length);
      assert.deepEqual(looks(kind, `${kind}${i}`, a.coat, COATS[kind].length).coat, a.coat);
      assert.deepEqual(a, looks(kind, `${kind}${i}`, undefined, COATS[kind].length));
      n[`${a.coat}/${a.pattern}/${a.pied > 0}/${a.shade}`] = 1;
    }
    assert.ok(Object.keys(n).length >= 4, kind);
  }
  const spotted = Array.from({ length: 1000 }, (_, i) => looks('horse', `h${i}`, undefined, COATS.horse.length)).filter(a => a.pattern === 10 || a.pied); // prettier-ignore
  assert.ok(spotted.length > 30 && spotted.length < 200, `${spotted.length}`);
});

const { room, between } = await import('base/room.js');
test('two animals may stand close, but never with a head through the other', () => {
  const horse = (x, z, yaw, more) => ({ kind: 'horse', x, z, y: 0, yaw, v: 0, size: 1, ...more }),
    r = 0.2 * 1.46,
    gap = (a, b) => between(...[a, b].map(o => ({ o, dx: -Math.sin(o.yaw), dz: -Math.cos(o.yaw), rear: 0.42 * 1.46, front: 0.7 * 1.46 })))[2], // prettier-ignore
    ease = l => {
      for (let i = 0; i < 90; i++) room(l, () => 1.46, () => false); // prettier-ignore
    };
  // one stands across, the other has its head in it
  const a = horse(0, 0, Math.PI / 2),
    b = horse(0, 0.8, 0);
  assert.ok(gap(a, b) < 2 * r);
  ease([a, b]);
  assert.ok(gap(a, b) > 2 * r - 0.01, `${gap(a, b)}`);
  // side by side, close: nobody moves
  const c = horse(0, 0, 0),
    d = horse(0.65, 0, 0);
  ease([c, d]);
  assert.deepEqual([c.x, d.x], [0, 0.65]);
  // one that is held stays, and the other gives way
  const e = horse(0, 0, 0, { held: true }),
    f = horse(0.2, 0, 0);
  ease([e, f]);
  assert.equal(e.x, 0);
  assert.ok(f.x > 2 * r - 0.01);
});

// ---- deer and wolves
const { Beasts } = await import('base/beasts.js');
let tries = 0;
const deer = (o = {}, find = () => true, from = 0) => {
  let q = (tries += 77);
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647; // the same every time
  for (let k = from; k < from + 400; k++) {
    const B = new Beasts(null, null, { h: () => 0, trunks: () => [], dark: () => 0, home: (i, j) => (i === k && !j ? { x: k * 420 + 210, z: 210 } : null), ...o }, { draw() {} }); // prettier-ignore
    B.update(0.05, { x: k * 420 + 210, z: 480 }, 0);
    const [h] = B.herds.values();
    if (h && find(h)) return { B, h, at: { x: k * 420 + 210, z: 210 } };
  }
};
const roles = h => h.list.map(b => b.role);
test('hinds keep together with their calves, and stags apart, but for one in autumn', () => {
  const calves = h => h.list.some(b => b.mum),
    { h, B, at } = deer({}, calves);
  assert.ok(roles(h).includes('lead') && !roles(h).includes('stag'), roles(h).join());
  for (let i = 0; i < 6000; i++) B.update(0.1, { x: at.x, z: at.z + 270 }, 0);
  for (const b of h.list) {
    const o = b.mum ?? h.list[0],
      d = Math.hypot(b.x - o.x, b.z - o.z);
    assert.ok(d < 26, `${b.role} is ${d.toFixed(0)} m from its own`);
  }
  assert.equal(roles(deer({ season: () => 2 }, calves).h).filter(r => r === 'stag').length, 1);
  const alone = deer({}, h => h.list[0].role === 'stag').h;
  assert.ok(roles(alone).every(r => r === 'stag') && alone.list.length < 4);
});
test('one of them barks, all look up, and all of them run', () => {
  const { h, B, at } = deer({}, h => h.list.some(b => b.mum)),
    cries = [];
  B.onCry = what => cries.push(what);
  const who = { x: at.x, z: at.z + 90 };
  const was = h.list.map(b => [b.x, b.z]);
  for (let i = 0; i < 1400 && h.mood !== 'flee'; i++) {
    who.z -= 0.075;
    B.update(0.05, who, 1.5);
  }
  assert.equal(h.mood, 'flee');
  assert.deepEqual(cries, ['deer']);
  for (let i = 0; i < 100; i++) B.update(0.05, who, 0);
  h.list.forEach((b, i) => assert.ok(Math.hypot(b.x - was[i][0], b.z - was[i][1]) > 20, b.role + ' stayed'));
});
test('a new calf lies still in the fern when the others run', () => {
  const { h, B } = deer({ season: () => 0 }, h => h.list.some(b => b.hid)),
    c = h.list.find(b => b.hid),
    who = { x: c.x + 5, z: c.z };
  let ran = false;
  for (let i = 0; i < 300; i++) {
    B.update(0.05, who, 5);
    ran ||= h.mood === 'flee';
  }
  assert.ok(c.hid && c.v < 0.1 && ran);
  who.x = c.x + 1;
  for (let i = 0; i < 60; i++) B.update(0.05, who, 5);
  assert.ok(!c.hid && c.v > 3, `${c.hid} ${c.v} ${h.mood}`);
});
test('wolves hunt deer at night, mostly for nothing', () => {
  let hunts = 0,
    kills = 0,
    nan = 0;
  for (let n = 0; n < 60; n++) {
    // another herd and another season each time
    const { B, at } = deer({ dark: () => 1, season: () => n % 4, home: (i, j) => (i === n * 7 && !j ? { x: i * 420 + 210, z: 210 } : null) }, () => true, n * 7), // prettier-ignore
      who = { x: at.x + 120, z: at.z };
    B.packIn = -1;
    let was = null;
    for (let i = 0; i < 2400; i++) {
      B.update(0.05, who, 0);
      const p = B.pack?.prey;
      if (p && p !== was) hunts++;
      was = p;
      for (const b of B.shown) if (!isFinite(b.x + b.z + b.yaw + b.low)) nan++;
    }
    kills += B.dead.length;
  }
  assert.equal(nan, 0);
  assert.ok(hunts > 30 && kills > 0 && kills < hunts * 0.45, `${hunts} hunts, ${kills} deer`);
});

// ---- small life
const { Small } = await import('base/small.js');
const nook = (places = {}, o = {}) => {
  Math.random = (
    q => () =>
      (q = (q * 16807) % 2147483647) / 2147483647
  )(4711);
  const said = [],
    s = new Small(null, null, { h: x => (x > 0 ? -2 : 0), level: x => (x > 0 ? -0.1 : -1e9), dark: () => 0.5, warm: () => 1, places: (kind, x, z, r) => (places[kind] ?? []).filter(p => Math.hypot(p.x - x, p.z - z) < r), ...o }, { bodies: { draw() {} }, say: what => said.push(what) }); // prettier-ignore
  s.said = said;
  return s;
};
const live = (s, who, secs, speed = 0) => {
  for (let i = 0; i < secs * 20; i++) {
    s.update(0.05, who, speed);
    for (const b of s.shown) assert.ok(isFinite(b.x + b.y + b.z + b.yaw + (b.tip ?? 0) + b.tail), b.kind);
  }
};
const of = (s, kind) => s.shown.filter(b => b.kind === kind);
test('rabbits feed near their holes, one drums, and there are none', () => {
  const burrow = [0, 1, 2].map(i => ({
      id: 'h' + i,
      warren: 'w',
      x: -40 - 4 * i,
      y: 0,
      z: 3 * i,
      yaw: 0,
      r: 0.2,
    })),
    s = nook({ burrow }),
    who = { x: -90, z: 0 };
  live(s, who, 60);
  assert.ok(of(s, 'rabbit').length > 3);
  for (const b of of(s, 'rabbit'))
    assert.ok(Math.min(...burrow.map(h => Math.hypot(h.x - b.x, h.z - b.z))) < 22);
  who.x = -56;
  live(s, who, 8, 2);
  assert.equal(of(s, 'rabbit').length, 0);
  assert.ok(s.said.includes('thump'));
  who.x = -100;
  live(s, who, 130);
  assert.ok(of(s, 'rabbit').length > 1, 'they come out again');
});
test('a frog jumps in, away from whoever comes, and is back later', () => {
  const s = nook({ bank: Array.from({ length: 12 }, (_, i) => ({ id: 'b' + i, x: 0, y: 0, z: i * 1.7, yaw: -1.57, r: 0.5 })) }), // prettier-ignore
    who = { x: -9, z: 9 };
  live(s, who, 2);
  const [f] = of(s, 'frog');
  assert.ok(f);
  Object.assign(who, { x: f.x - 1.4, z: f.z });
  live(s, who, 1, 1);
  assert.ok(f.away > 0 && f.x > 0.3 && s.said.includes('plop'));
  who.x = -9;
  live(s, who, 80);
  assert.ok(!(f.away > 0));
});
test('a crocodile takes only whoever stands at the edge', () => {
  let s, c;
  // a marsh that has a single one
  for (let z = 0; z < 600 && !c; z += 7) {
    s = nook({ marsh: [{ id: 'm', x: 12, y: -0.1, z, r: 12, warm: 1 }], bank: [{ id: 'b', x: -0.5, y: 0, z, yaw: -1.57, r: 1 }] }); // prettier-ignore
    s.update(0.05, { x: -60, z }, 0);
    const l = [...s.crocs.values()].find(Boolean);
    c = l?.length === 1 ? l[0] : null;
  }
  const bites = [],
    who = { x: -60, z: c.z };
  s.hunt = { off: () => false, bite: (b, n) => bites.push(n) };
  assert.equal(c.mood, 'bask');
  who.x = -10;
  live(s, who, 30, 1);
  assert.equal(c.mood, 'float');
  assert.equal(bites.length, 0);
  who.x = -0.5;
  live(s, who, 40, 0);
  assert.ok(bites.length > 0 && bites.length < 9, `${bites.length} bites, ${c.x} ${c.z}`);
  const cold = nook({ marsh: [{ id: 'm', x: 12, y: -0.1, z: 0, r: 12, warm: 0.1 }] });
  live(cold, who, 1);
  assert.equal(of(cold, 'crocodile').length, 0);
});
test('crocodiles slide in without standing on their noses, and lie together with little but their heads out', () => {
  let s, group, z;
  for (z = 0; z < 600 && !(group?.length > 2); z += 7) {
    s = nook({ marsh: [{ id: 'm', x: 12, y: -0.1, z, r: 12, warm: 1 }], bank: [{ id: 'b', x: -0.5, y: 0, z, yaw: -1.57, r: 1 }] }); // prettier-ignore
    s.update(0.05, { x: -60, z }, 0);
    group = [...s.crocs.values()].find(Boolean);
  }
  z -= 7;
  // somebody comes, and the one on the bank goes down into water that is deep at once
  let steepest = 0;
  for (let i = 0; i < 600; i++) {
    s.update(0.05, { x: -12, z }, 0);
    for (const c of group) steepest = Math.max(steepest, Math.abs(c.pitch));
  }
  assert.ok(steepest < 0.55, `tipped ${steepest}`);
  for (const c of group) {
    assert.equal(c.mood, 'float');
    assert.ok(Math.abs(c.y - (-0.1 - 0.43 * c.size)) < 0.05, `floats at ${c.y}`);
    for (const o of group) if (o !== c) assert.ok(Math.hypot(o.x - c.x, o.z - c.z) > 0.8, 'two in one place');
  }
});
test('what is caught in a warren is missed, and a snared one tugs until it is done', () => {
  const burrow = [0, 1].map(i => ({ id: 'h' + i, warren: 'w', x: -40 - 4 * i, y: 0, z: 0, yaw: 0, r: 0.2 })),
    lost = {},
    s = nook({ burrow }, { fewer: id => lost[id] ?? 0, lost: id => (lost[id] = (lost[id] ?? 0) + 1) }),
    [w] = s.warrens(-40, 0, 50);
  assert.equal(s.warrens(-40, 0, 50).length, 1);
  live(s, { x: -100, z: 0 }, 30);
  assert.ok(s.caught('w'));
  assert.equal(s.warrens(-40, 0, 50)[0].n, w.n - 1);
  while (s.caught('w'));
  live(s, { x: -100, z: 0 }, 1);
  assert.equal(of(s, 'rabbit').length, 0);
  const b = s.snared(-50, 5);
  live(s, { x: -60, z: 0 }, 20);
  assert.ok(!b.fall && Math.hypot(b.x + 50, b.z - 5) < 0.8);
  b.done = true;
  live(s, { x: -60, z: 0 }, 2);
  assert.equal(b.fall, 1);
  s.take(b);
  live(s, { x: -60, z: 0 }, 1);
  assert.equal(of(s, 'rabbit').length, 0);
});

// ---- bees
const { Bees, ripe, jars } = await import('base/bees.js');
const swarm = (o = {}) => {
  Math.random = (
    q => () =>
      (q = (q * 16807) % 2147483647) / 2147483647
  )(4711);
  let stings = 0,
    warned = 0;
  const nest = { id: 'n', kind: 'skep', x: 0, y: 0, z: 0, yaw: 0 },
    b = new Bees(null, null, { h: () => 0, warm: () => 1, nests: () => [nest], mouth: () => ({ x: 0, y: 0.5, z: -0.3 }), flower: () => true, ...o }, { bodies: { draw() {} }, sting: () => stings++, warn: () => warned++ }), // prettier-ignore
    go = (who, secs) => {
      stings = 0;
      for (let i = 0; i < secs * 20; i++) {
        b.update(0.05, who);
        for (const q of b.bees) assert.ok(isFinite(q.x + q.y + q.z + q.yaw));
      }
      return stings;
    };
  return { b, nest, go, warned: () => warned };
};
test('bees mind their own business until somebody opens the nest', () => {
  const { b, nest, go, warned } = swarm();
  assert.equal(go({ x: 3, z: 0 }, 40), 0);
  assert.ok(b.bees.length > 8);
  assert.equal(warned(), 0);
  go({ x: 0.8, z: 0 }, 9);
  assert.equal(warned(), 1, 'the guards mind whoever stays');
  go({ x: 9, z: 0 }, 30);
  b.rob(nest);
  assert.ok(go({ x: 1, z: 0 }, 12) > 5);
  go({ x: 4, z: 0 }, 30);
  assert.equal(go({ x: 4, z: 0 }, 20), 0, 'they calm down');
  b.rob(nest);
  assert.equal(go({ x: 60, z: 0 }, 10), 0, 'nobody is followed that far');
});
test('smoke, water and cold', () => {
  const plain = swarm(),
    smoke = swarm({ smoke: () => true }),
    wet = swarm({ safe: () => true }),
    cold = swarm({ warm: () => 0 });
  const n = [plain, smoke, wet, cold].map(s => (s.b.rob(s.nest), s.go({ x: 1, z: 0 }, 10)));
  assert.ok(n[1] < n[0] / 3 && n[2] === 0 && n[3] < n[0] / 2, n.join());
});
test('a nest is fullest in autumn, and needs half a year', () => {
  assert.ok(ripe(60) > ripe(30) && ripe(60) > ripe(10) && ripe(60) > ripe(80));
  assert.equal(jars('comb', 60), 4);
  assert.equal(jars('comb', 60, 60), 0);
  assert.ok(jars('skep', 60, 36) > 0 && jars('skep', 60, 36) < 3);
});

test('rats come out at dusk by their holes, and run down them from whoever comes near', () => {
  const places = { rats: Array.from({ length: 6 }, (_, i) => ({ id: `r${i}`, x: i * 4, z: 0, r: 2 })) };
  const s = new Small(null, null, { h: () => 0, dark: () => 0.8, places: (kind, x, z, r) => (places[kind] ?? []).filter(p => Math.hypot(p.x - x, p.z - z) < r) }, { bodies: { draw() {} } }); // prettier-ignore
  const rats = () => s.shown.filter(b => b.kind === 'rat'),
    run = (secs, who) => {
      for (let i = 0; i < secs * 10; i++) s.update(0.1, who, 0);
    };
  run(10, { x: 10, z: 30 });
  assert.ok(rats().length > 4, `${rats().length} out`);
  for (const b of rats()) assert.ok(Math.hypot(b.x - b.p.x, b.z - b.p.z) < 3);
  const at = rats()[0].p;
  run(8, { x: at.x, z: at.z });
  assert.equal(rats().filter(b => b.p === at).length, 0);
});

test('a hare lies flat by day until one is close, and is then gone', () => {
  const s = new Small(null, null, { h: () => 0, dark: () => 0, places: kind => (kind === 'forms' ? [{ id: 'f', x: 0, z: 0 }] : []) }, { bodies: { draw() {} } }); // prettier-ignore
  const run = (secs, who) => {
    for (let i = 0; i < secs * 10; i++) s.update(0.1, who, 0);
    return s.shown.find(b => b.kind === 'hare');
  };
  const h = run(5, { x: 0, z: 30 });
  assert.ok(h.low > 0.9 && Math.hypot(h.x, h.z) < 0.01);
  run(8, { x: 0, z: 4 });
  assert.ok(Math.hypot(h.x, h.z) > 30, `${Math.hypot(h.x, h.z)}`);
  assert.ok(h.z < 0, 'away from whoever came');
});

test('badgers come out of their sett at night and go to ground from whoever comes; an otter dives', () => {
  const places = { sett: [{ id: 's', x: 0, z: 0 }], bank: Array.from({ length: 200 }, (_, i) => ({ id: `b${i}`, x: 100 + (i % 20), y: 0, z: 100 + Math.floor(i / 20) * 2 })) }; // prettier-ignore
  const s = new Small(null, null, { h: () => 0, dark: () => 0.9, places: (kind, x, z, r) => (places[kind] ?? []).filter(p => Math.hypot(p.x - x, p.z - z) < r + 100) }, { bodies: { draw() {} }, ring() {} }); // prettier-ignore
  const seen = kind => s.shown.filter(b => b.kind === kind),
    run = (secs, who) => {
      for (let i = 0; i < secs * 10; i++) s.update(0.1, who, 0);
    };
  run(30, { x: 40, z: 0 });
  assert.ok(seen('badger').length >= 2);
  run(30, { x: 0, z: 0 });
  assert.ok(seen('badger').every(b => Math.hypot(b.x, b.z) > 3));
  run(20, { x: 80, z: 100 });
  const [o] = seen('otter');
  assert.ok(o, 'an otter somewhere along all that bank');
  run(1, { x: o.x + 2, z: o.z });
  assert.ok(!seen('otter').includes(o));
});

test('roe bound off, game birds burst up, and a snake slips away from whoever comes', () => {
  const places = { sett: Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, x: i * 9, z: 0 })), forms: Array.from({ length: 8 }, (_, i) => ({ id: `f${i}`, x: i * 9, z: 40 })), bask: Array.from({ length: 300 }, (_, i) => ({ id: `k${i}`, x: 200 + (i % 20), y: 0, z: 200 + Math.floor(i / 20), r: 1 })) }; // prettier-ignore
  const s = new Small(null, null, { h: () => 0, dark: () => 0.1, warm: () => 1, places: (kind, x, z, r) => (places[kind] ?? []).filter(p => Math.hypot(p.x - x, p.z - z) < r) }, { bodies: { draw() {} }, ring() {} }); // prettier-ignore
  const run = (secs, who) => {
    for (let i = 0; i < secs * 10; i++) s.update(0.1, who, 0);
  };
  run(2, { x: 30, z: -60 });
  const roe = s.shown.find(b => b.kind === 'roe'),
    from = { x: roe.x, z: roe.z };
  run(5, { x: roe.x + 3, z: roe.z });
  assert.ok(Math.hypot(roe.x - from.x, roe.z - from.z) > 30);
  run(2, { x: 30, z: 80 });
  const bird = s.shown.find(b => b.kind === 'pheasant' || b.kind === 'partridge');
  run(1.5, { x: bird.x + 1, z: bird.z });
  assert.ok(bird.y > 1.5, `${bird.y}`);
  run(2, { x: 210, z: 230 });
  const snake = s.shown.find(b => b.kind === 'adder' || b.kind === 'grassnake');
  assert.ok(snake, 'a snake on some stone');
  run(8, { x: snake.x, z: snake.z + 1.5 });
  assert.ok(!s.shown.includes(snake));
});

test('weasels dash off, a crayfish flicks away, and a hedgehog stops where it is', () => {
  const many = k =>
      Array.from({ length: 80 }, (_, i) => ({
        id: `${k}${i}`,
        x: (i % 10) * 3,
        z: Math.floor(i / 10) * 3,
        y: 0,
      })),
    places = { forms: many('f'), bank: many('b') };
  const s = new Small(null, null, { h: () => 0, dark: () => 0.9, places: (kind, x, z, r) => (places[kind] ?? []).filter(p => Math.hypot(p.x - x, p.z - z) < r) }, { bodies: { draw() {} }, say() {}, ring() {} }); // prettier-ignore
  const run = (secs, who) => {
      for (let i = 0; i < secs * 10; i++) s.update(0.1, who, 0);
    },
    first = (...k) => s.shown.find(b => k.includes(b.kind));
  run(3, { x: 14, z: 30 });
  const hog = first('hedgehog'),
    w = first('weasel', 'stoat', 'polecat'),
    c = first('crayfish') ?? (run(2, { x: 14, z: 14 }), first('crayfish'));
  assert.ok(hog && w && c);
  run(1, { x: hog.x + 1, z: hog.z });
  const at = [hog.x, hog.z];
  run(2, { x: hog.x + 1, z: hog.z });
  assert.deepEqual([hog.x, hog.z], at);
  run(8, { x: w.x + 2, z: w.z });
  assert.ok(!s.shown.includes(w));
});

test('a woodpecker drums on its trunk, and goes round the back of it from whoever comes', () => {
  const places = {
    trunk: Array.from({ length: 200 }, (_, i) => ({ id: `t${i}`, x: i % 14, z: Math.floor(i / 14), r: 0.3 })),
  };
  const said = [];
  const s = new Small(null, null, { h: () => 0, dark: () => 0, places: (kind, x, z, r) => (places[kind] ?? []).filter(p => Math.hypot(p.x - x, p.z - z) < r) }, { bodies: { draw() {} }, say: w => said.push(w) }); // prettier-ignore
  const run = (secs, who) => {
    for (let i = 0; i < secs * 10; i++) s.update(0.1, who, 0);
  };
  run(15, { x: 7, z: 24 });
  const b = s.shown.find(b => b.kind === 'woodpecker');
  assert.ok(b && said.includes('drum') && b.y > 1);
  run(4, { x: b.p.x, z: b.p.z + 3 });
  assert.ok(b.z < b.p.z, 'on the far side');
});

test('on the sand there are jackals and, at night, scorpions; wasps go round their tree', () => {
  const places = {
    dunes: Array.from({ length: 100 }, (_, i) => ({
      id: `d${i}`,
      x: i % 10,
      z: Math.floor(i / 10),
      dry: true,
    })),
    trunk: Array.from({ length: 200 }, (_, i) => ({
      id: `t${i}`,
      x: 40 + (i % 14),
      z: Math.floor(i / 14),
      r: 0.3,
    })),
  };
  const s = new Small(null, null, { h: () => 0, dark: () => 0.9, warm: () => 1, places: (kind, x, z, r) => (places[kind] ?? []).filter(p => Math.hypot(p.x - x, p.z - z) < r) }, { bodies: { draw() {} }, say() {} }); // prettier-ignore
  s.update(0.1, { x: 5, z: 5 }, 0);
  const kinds = new Set(s.shown.map(b => b.kind));
  assert.ok(kinds.has('scorpion') && kinds.has('jackal'), [...kinds].join());
  s.land.dark = () => 0;
  for (let i = 0; i < 9; i++) s.update(0.1, { x: 46, z: 7 }, 0);
  assert.ok(s.shown.some(b => b.kind === 'wasp'));
});

test('a dog goes out with its person, a dog waits by a grave, a cat hunts and rides a cart', async () => {
  const { pets, nature } = await import('base/pets.js');
  const F = {
    go(b, dt, x, z, v) {
      const d = Math.hypot(x - b.x, z - b.z),
        s = Math.min(d, v * dt);
      b.v = d > 0.01 ? v : 0;
      if (d > 0.01) [b.x, b.z] = [b.x + ((x - b.x) / d) * s, b.z + ((z - b.z) / d) * s];
    },
    look() {},
    say() {},
    door: (y, house) => [house * 8, 0],
    h: () => 0,
  };
  const beast = (kind, id) => ({
    kind,
    o: { id, house: 0 },
    H: { walk: 1, run: 6 },
    x: 0,
    z: 0,
    yaw: 0,
    v: 0,
    lie: 0,
  });
  const find = (kind, want) =>
    Array.from({ length: 400 }, (_, i) => `${kind}${i}`).find(id => want(nature(id)));
  // ahead of whoever is walking, and never left behind
  const dog = beast(
      'dog',
      find('dog', n => !n.heel && !n.chaser),
    ),
    man = { id: 1, house: 0, x: 0, z: 0 };
  let ahead = 0,
    worst = 0;
  for (let i = 0; i < 600; i++) {
    man.x += 0.12;
    assert.ok(pets(F, 0.1, dog, { walkers: [man] }, 0.3));
    ahead = Math.max(ahead, dog.x - man.x);
    worst = Math.max(worst, man.x - dog.x);
  }
  assert.ok(ahead > 4 && worst < 12, `${ahead} ${worst}`);
  const mourner = beast(
    'dog',
    find('dog', n => n.mourns),
  );
  for (let i = 0; i < 400; i++) pets(F, 0.1, mourner, { graves: [{ x: 20, z: 0 }] }, 0.3);
  assert.ok(Math.hypot(mourner.x - 20, mourner.z) < 2 && mourner.lie > 0.9);
  const cat = beast(
      'cat',
      find('cat', n => n.rider),
    ),
    cart = { id: 'c', x: 5, y: 0, z: 0, yaw: 0 };
  let rode = false;
  for (let i = 0; i < 3000 && !rode; i++) {
    pets(F, 0.1, cat, { walkers: [], carts: [cart], x: 0, z: 0 }, 0.3);
    rode = cat.riding;
  }
  assert.ok(rode);
});

test('a city has cats that gather on its wall towards evening, and a stray that can be taken in', async () => {
  const { CityPets, CATS } = await import('hinterland/js/pets.js');
  const put = [];
  let part = 0.3,
    taken = null;
  const city = { at: { id: 'x', x: 0, z: 0, y: 0, wide: 100 }, doors: Array.from({ length: 30 }, (_, i) => ({ x: (i % 6) * 8, z: Math.floor(i / 6) * 8 })), up: () => 0, rampart: { ways: [[[60, 60], [70, 60], [80, 60]]], walk: () => 7 } }; // prettier-ignore
  const g = {
    st: { x: 0, z: 0, book: {} },
    date: () => 5 + part,
    cities: [city],
    edge: {
      middens: {
        at: new Map([
          ['a', null],
          ['b', { x: 3, z: 3 }],
        ]),
      },
    },
    stage: {},
    yard: { adopt: o => (taken = o) },
    smalls: {
      put: (kind, x, y, z, yaw, o) => (put.push({ kind, x, y, z, yaw, v: 0, step: 0, ...o }), put.at(-1)),
      take() {},
    },
  };
  const pets = new CityPets(g);
  for (let i = 0; i < 50; i++) pets.update(0.1);
  assert.equal(pets.cats.length, CATS);
  part = 0.6;
  g.st.x = g.st.z = -50;
  for (let i = 0; i < 600; i++) pets.update(0.1);
  assert.ok(pets.cats.every(b => Math.hypot(b.x - 70, b.z - 60) < 2 && b.y === 7), pets.cats.map(b => `${b.x.toFixed()},${b.z.toFixed()},${b.y}`).join(' ')); // prettier-ignore
  // one that was only ever curious about somebody, slept on it, and wakes with nowhere it was going
  for (const b of pets.cats) Object.assign(b, { do: 'curious', goal: null, t: 9 });
  for (const at of [0.9, 0.03]) {
    part = at;
    for (let i = 0; i < 20; i++) pets.update(0.1);
  }
  assert.ok(pets.cats.every(b => b.do && b.do !== 'sleep' && b.y > -900));
  const s = pets.strays[0];
  s.begged = 9;
  g.st.x = s.x + 1;
  g.st.z = s.z;
  pets.hands(g.st)[0].act();
  assert.equal(taken.kind, 'dog');
});

test('in the houses that have one, the cat lies by the fire and at night on a bed', async () => {
  const { CityPets } = await import('hinterland/js/pets.js');
  const { own } = await import('base/herds.js');
  const id = Array.from({ length: 300 }, (_, i) => `house${i}`).find(id => own(id, 3202) < 0.4);
  let part = 0.3;
  const out = new Set(),
    plan = { hearth: { x: 0, z: 2 }, spots: [{ act: 'sleep', x: 2, z: 0 }] };
  const g = { st: { x: 0, z: 0, book: {} }, date: () => 5 + part, cities: [], stage: {}, indoors: { inside: true, now: { h: { id, d: { x: 0, y: 1, z: 0, yaw: 0 }, room: {} }, parts: [{ plan }] } }, smalls: { put: (kind, x, y, z, yaw, o) => { const b = { kind, x, y, z, ...o }; out.add(b); return b; }, take: b => out.delete(b) } }; // prettier-ignore
  const pets = new CityPets(g);
  pets.update(0.1);
  assert.deepEqual(
    [...out].map(b => [b.kind, b.lie, b.y < 1.1]),
    [['cat', 1, true]],
  );
  part = 0.8;
  pets.update(0.1);
  assert.deepEqual(
    [...out].map(b => b.y > 1.5),
    [true],
  );
  g.indoors.inside = false;
  pets.update(0.1);
  assert.equal(out.size, 0);
});

test('animals take notice of one another: a dog goes after a cat and gives up, a goose stands, a hedgehog shuts', async () => {
  const { meet } = await import('base/meet.js');
  const beast = (kind, x, o = {}) => ({
    kind,
    x,
    y: 0,
    z: 0,
    yaw: 0,
    v: 0,
    step: 0,
    lie: 0,
    look: 0,
    seed: 0.4,
    ...o,
  });
  const run = (l, secs, heard = []) => {
    for (let t = 0; t < secs; t += 0.05) meet(l, 0.05, w => heard.push(w));
    return heard;
  };
  const dog = beast('dog', 0),
    cat = beast('cat', 3),
    heard = run([dog, cat], 2);
  assert.ok(cat.x > 6 && dog.x > 3 && cat.x - dog.x > 0.8 && heard.includes('bark'), `${dog.x} ${cat.x}`);
  run([dog, cat], 4);
  assert.equal(dog.meets, null);
  // a bold cat does not run
  const tom = beast('cat', 3, { seed: 0.9 }),
    cur = beast('dog', 0);
  run([cur, tom], 1);
  assert.ok(Math.abs(tom.x - 3) < 0.1 && tom.pose.low < 0 && cur.x < 2);
  const goose = beast('goose', 0),
    pup = beast('dog', 2);
  run([goose, pup], 1.5);
  assert.ok(pup.x > 2.5, `${pup.x}`);
  const hog = beast('hedgehog', 0),
    fox = beast('fox', 1.5);
  run([hog, fox], 1);
  assert.equal(hog.pose.low, 1);
  assert.ok(fox.x < 1);
  // two cows at ease put their noses together, and whoever is beside another turns its head
  const a = beast('cow', 0, { seed: 0.5 }),
    b = beast('cow', 2.5, { seed: 0.5 });
  run([a, b], 2);
  assert.ok(b.x - a.x < 1.6 && a.meets.do === 'greet');
  const sheep = beast('sheep', 0),
    hen = beast('hen', 1, { yaw: 0 });
  run([sheep, hen], 0.1);
  assert.ok(Math.abs(sheep.pose.look) > 0.9);
  // one that is led or ridden is left alone
  const led = beast('dog', 0, { held: true }),
    puss = beast('cat', 2);
  run([led, puss], 0.5);
  assert.equal(led.x, 0);
});

test('the shore has crabs that dig in, turtles haul up by night, and the night has moths, webs and storks', async () => {
  const { Shore, hauled, nightly } = await import('hinterland/js/shore.js');
  const { Roosts, web } = await import('hinterland/js/roosts.js');
  assert.deepEqual(
    [hauled(0.15).does, hauled(0.5).does, hauled(0.85).does, hauled(-1)],
    ['crawl', 'lay', 'back', null],
  );
  assert.ok(nightly(0.5) < 0 && nightly(0.8) > 0 && nightly(0.02) > nightly(0.9));
  assert.equal(web('x').length % 6, 0);
  const smalls = () => {
    const l = new Set();
    return { l, put: (kind, x, y, z, yaw, o) => { const b = { kind, x, y, z, yaw, ...o }; l.add(b); return b; }, take: b => l.delete(b) }; // prettier-ignore
  };
  let date = 100.3;
  const place = { id: 'bank:1,1', x: -10, y: 0.2, z: 0, yaw: Math.PI / 2 },
    g = { st: { x: -8, z: 3 }, date: () => date, smalls: smalls() },
    shore = new Shore(g, {
      h: x => 0.1 * (x + 12),
      near: k => (k === 'bank' ? [place] : []),
      level: () => 0,
      shore: () => 0,
      last: 0,
    });
  for (let i = 0; i < 100; i++) shore.update(0.1);
  const crabs = [...g.smalls.l].filter(b => b.kind === 'crab');
  assert.ok(crabs.length >= 3 && crabs.some(b => b.size < 0.7));
  const c = crabs.find(b => b.size > 0.4); // a grown one: the young do not dig
  for (let i = 0; i < 600 && !(c.dug > 0); i++) {
    g.st = { x: c.x + 0.5, z: c.z, speed: 3 }; // somebody who keeps after it
    shore.update(0.1);
  }
  assert.ok(c.dug > 0);
  // storks on the tower in spring, gone in winter
  const s = smalls(),
    city = { at: { x: 0, y: 0, z: 0, wide: 50 }, lamps: [], rampart: { w: { line: { sides: [{ nx: 1, nz: 0 }] }, towers: [{ side: 0, x: 0, y: 0, z: 0, high: 20, wide: 6, steep: 1, roof: true }] } } }, // prettier-ignore
    roost = new Roosts({ st: { x: 20, z: 20 }, date: () => date, smalls: s, cities: [city], grove: { around: () => [] }, edge: { stage: { eye: { x: 0, z: 0 }, put: () => ({}), take: () => {} } }, sound: null }, { h: () => 0, water: () => -1 }); // prettier-ignore
  date = 0.3;
  for (let i = 0; i < 40; i++) roost.update(0.1);
  assert.ok([...s.l].filter(b => b.kind === 'stork').length >= 4);
  // and moths round a fire by night
  roost.g.roads = { fires: [{ x: 22, y: 0, z: 22 }] };
  date = 0.8;
  for (let i = 0; i < 20; i++) roost.update(0.1);
  assert.equal([...s.l].filter(b => b.kind === 'moth').length, 8);
});

test('the old feed the strays and the pigeons, less when the city is hungry, and the healer feeds the wood', async () => {
  const { Feeders, rounds, MANY } = await import('hinterland/js/feeders.js');
  assert.deepEqual([rounds(0).length, rounds(0.4).length, rounds(0.8).length], [2, 1, 0]);
  const folk = Array.from({ length: 60 }, (_, i) => ({
    i,
    job: i % 7 ? 'weaver' : 'guard',
    home: { x: i, z: 2 },
    p: { born: i % 3 ? -30 : -55 },
  }));
  const city = {
    name: 'x',
    at: { x: 100, z: 0 },
    folk,
    site: { place: () => ({}), from: (p, u, v) => [u, v] },
    trade: { s: { nodes: { x: { hunger: 0 } } } },
    hours: { at: () => false },
  };
  const f = new Feeders(city);
  assert.equal(f.who.length, MANY);
  assert.ok(f.who.every(m => m.p.born <= -50 && m.job !== 'guard'));
  assert.equal(f.has(f.who[0]).length, 2);
  assert.equal(f.has(folk[1]), null);
  assert.equal(f.has(f.who[0])[0].next(0, {}).act, 'scatter');
  // whoever is dead comes no more, and their place is still waited at
  f.who[0].p.dead = true;
  assert.equal(f.has(f.who[0]), null);
  assert.ok(f.spots(3.55).length === MANY && f.spots(3.55).every(s => s.due && !s.here));
  const { Visitors } = await import('hinterland/js/feeding.js');
  const l = new Set(),
    g = { smalls: { put: (kind, x, y, z, yaw, o) => { const b = { kind, x, y, z, yaw, ...o }; l.add(b); return b; }, take: b => l.delete(b) } }, // prettier-ignore
    v = new Visitors(g, { h: () => 0 }, () => null),
    feed = { x: 0, z: 0, windows: [[0.6, 0.64]] },
    far = { x: 40, z: 0 };
  v.update(0.1, feed, 0.3, far);
  assert.equal(l.size, 0);
  for (let i = 0; i < 400; i++) v.update(0.1, feed, 0.62, far);
  const s = [...l].filter(b => b.kind === 'squirrel');
  assert.ok(s.length === 3 && s.every(b => Math.hypot(b.x, b.z) < 2.5));
  for (let i = 0; i < 20; i++) v.update(0.1, feed, 0.62, { x: 1, z: 0 });
  assert.ok(s.every(b => Math.hypot(b.x - 1, b.z) > 3));
  v.update(0.1, feed, 0.9, far);
  assert.equal(l.size, 0);
});

test('strays bed down clear of anything solid, and a pair side by side', async () => {
  const { CityPets } = await import('hinterland/js/pets.js');
  let part = 0.3;
  const city = { at: { id: 'x', x: 0, z: 0, y: 0, wide: 100 }, doors: Array.from({ length: 30 }, (_, i) => ({ x: (i % 6) * 8, z: Math.floor(i / 6) * 8 })), up: () => 0 }; // prettier-ignore
  // a wall runs along every door, just behind the step
  const inWall = (x, y, z) => ((z % 8) + 8) % 8 > 7.2 || ((z % 8) + 8) % 8 < 0.3;
  const g = { st: { x: 0, z: 0, book: {} }, date: () => 5 + part, cities: [city], edge: {}, stage: { inWall }, smalls: { put: (kind, x, y, z, yaw, o) => ({ kind, x, y, z, yaw, v: 0, step: 0, ...o }), take() {} } }; // prettier-ignore
  const pets = new CityPets(g);
  pets.update(0.1);
  part = 0.9;
  g.st = { x: 20, z: 16, book: {} };
  for (let i = 0; i < 50; i++) pets.update(0.1);
  const dogs = pets.strays.filter(b => b.bed.made);
  assert.ok(dogs.length >= 4);
  for (const a of dogs) {
    assert.ok(
      [-0.5, 0, 0.5].every(u => !inWall(a.x - Math.sin(a.yaw) * u, 0, a.z - Math.cos(a.yaw) * u)),
      `${a.x} ${a.z}`,
    );
    for (const b of dogs) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 0.54);
  }
});
