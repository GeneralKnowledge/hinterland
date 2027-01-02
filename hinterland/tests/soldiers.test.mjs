// Soldiers in a street: everybody makes way for a column and goes on afterwards (base/makeway.js), it gets through a narrow place (js/column.js), and a search
// from door to door is a plan that holds together (js/search.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { Makeway, Line, thrust } = await import('base/makeway.js'),
  { Column } = await import('hinterland/js/column.js'),
  { Search } = await import('hinterland/js/search.js'),
  { USES } = await import('base/uses.js');
const { hypot, abs, max, min } = Math,
  way = Array.from({ length: 81 }, (_, i) => [i * 2 - 80, 0]),
  WALL = 5;
// A straight street 10 m wide with `n` people going up and down it, and a column through the middle.
function street(n, secs, more, see = () => {}) {
  const died = [],
    m = new Makeway({ shut: (x, z) => abs(z) > WALL, trodden: o => died.push(o.id) }),
    c = new Column({
      id: 'c',
      way,
      up: () => 0,
      men: Array.from({ length: 20 }, (_, i) => 1000 + i),
      ...more,
    });
  for (let t = 0; t < secs; t += 1 / 30) {
    const list = [],
      d = 1.12 * t;
    for (let i = 1; i <= n; i++) {
      const v = ((i * 7) % 9) - 4,
        to = i % 2 ? 1 : -1;
      list.push({
        id: i,
        x: abs(((((i * 13.7 + to * t) % 160) + 160) % 160) - 80) - 40,
        y: 0,
        z: v,
        yaw: 0,
        go: 1,
      });
    }
    const plan = new Map(list.map(o => [o.id, [o.x, o.z]]));
    if (d < c.line.long + c.long) c.each(d, (id, o) => list.push({ id, ...o }));
    const col = c.march(d);
    m.update(list, col ? [col] : [], t, { x: 0, z: 0 });
    see({ list, t, col, m, plan });
  }
  return { died, m, c };
}
test('a way finds the place beside it, wherever that is', () => {
  const l = new Line(way.map(([x]) => [x, 4 * Math.sin(x / 9)]));
  for (let x = -70; x < 70; x += 3.1) {
    const [s, v] = l.of(x, 4 * Math.sin(x / 9) + 1.5),
      [X, Z, fx, fz] = l.at(s);
    assert.ok(hypot(X - fz * v - x, Z + fx * v - (4 * Math.sin(x / 9) + 1.5)) < 0.05);
  }
  assert.equal(l.of(0, 40), null);
});
test('nobody is left standing before the soldiers, nobody ends up in a wall, and afterwards all are where they should be', () => {
  let inWay = 0,
    all = 0,
    held = 0;
  const jumps = [],
    was = new Map(),
    end = [];
  street(90, 270, { hard: 0 }, ({ list, t, col, m, plan }) => {
    for (const o of list) {
      if (o.march) continue;
      assert.ok(abs(o.z) < WALL + 0.3, `${o.id} is in a wall at ${t}`);
      const p = was.get(o.id);
      if (p && hypot(o.x - p[0], o.z - p[1]) > 0.35) jumps.push([o.id, t]);
      was.set(o.id, [o.x, o.z]);
      if (o.held) held++;
      if (!col || o.down) continue;
      const s = o.x + 80;
      if (s < col.head - 1 && s > col.tail) (all++, abs(o.z) < 1.2 && inWay++);
    }
    if (t > 269.9) for (const [id, [x, z]] of plan) if (!m.hits.some(w => w.id === id)) end.push(hypot(was.get(id)[0] - x, was.get(id)[1] - z)); // prettier-ignore
  });
  assert.ok(held > 1000);
  assert.ok(inWay < all * 0.03, `${inWay} of ${all} among the soldiers`);
  assert.ok(jumps.length < 3, JSON.stringify(jumps.slice(0, 5)));
  assert.ok(end.filter(d => d > 0.5 && d < 60).length < end.length * 0.15, 'they caught up');
});
test('whoever is pushed under their feet is walked over, and the column does not wait', () => {
  let down = 0;
  const { died } = street(
    110,
    130,
    { hard: 1, pushed: [70, 76, 82, 88], men: Array.from({ length: 60 }, (_, i) => 1000 + i) },
    ({ list }) => (down += list.some(o => /^(falls|curls|lies)/.test(o.plays?.name))),
  );
  assert.ok(down > 30, 'somebody fell');
  assert.ok(died.length >= 1, 'and somebody died of it');
  assert.equal(new Set(died).size, died.length);
});
test('nobody falls before one of them has got there, and six abreast fill the street', () => {
  const met = new Set();
  let n = 0,
    wide = 0;
  street(
    260,
    130,
    { hard: 1, riders: 0, most: 6, wide: () => WALL, men: Array.from({ length: 60 }, (_, i) => 1000 + i) },
    ({ list, m, col }) => {
      if (col) wide = max(wide, col.wide);
      for (const w of m.hits) {
        if (!w.hit || met.has(w.hit)) continue;
        met.add(w.hit);
        n++;
        const near = min(...list.filter(o => o.march).map(o => hypot(o.x - w.at.x, o.z - w.at.z)));
        assert.ok(near < 1.7, `${w.id} is thrust aside from ${near.toFixed(1)} m`);
      }
    },
  );
  assert.ok(n > 2 && wide > 2.7, `${n} ${wide}`);
});
test('whoever looks to one side is thrust that way, whoever looks at them or away goes down before them', () => {
  const h = () => 0.5;
  // they march along x; to the right of that is z
  assert.ok(thrust(Math.PI, 1, 0, -1, true, h)[1] > 0.9, 'across, though they stood on the left');
  assert.ok(thrust(0, 1, 0, 1, true, h)[1] < -0.9);
  for (const yaw of [Math.PI / 2, -Math.PI / 2]) assert.ok(thrust(yaw, 1, 0, 1, true, h)[0] > 1.5, 'along');
});
test('a cart that is still in the way is thrown out of it, and its owner sets it up again', () => {
  const hows = {};
  for (let id = 1; id <= 12; id++) {
    const m = new Makeway({ shut: (x, z) => abs(z) > 7 }),
      c = new Column({ id: 'c', way, up: () => 0, men: Array.from({ length: 31 }, (_, i) => 1000 + i), hard: 0.8, riders: 1, most: 6, wide: () => 7 }); // prettier-ignore
    let h = null,
      was = null,
      free = true,
      back = false;
    for (let t = 0; t < 190; t += 1 / 30) {
      const x = 10 - 0.05 * t,
        z = id % 2 ? 0.4 : -0.6,
        rig = { id: 'cart', x: x + 1.7, z, y: 0, yaw: Math.PI / 2 },
        o = { id, x, y: 0, z, yaw: Math.PI / 2, go: 1, rig, hauls: rig },
        list = [o],
        d = 40 + 1.12 * t;
      if (d < c.line.long + c.long) c.each(d, (id, o) => list.push({ id, ...o }));
      const col = c.march(d);
      m.update(list, col ? [col] : [], t, { x: 0, z: 0 });
      h ??= m.carts[0];
      if (was) assert.ok(hypot(rig.x - was[0], rig.z - was[1]) < 0.25, `the cart jumps at ${t}`);
      was = [rig.x, rig.z];
      assert.ok(abs(rig.z) < 6.5, 'in a wall');
      if (h && col && col.head - 81 > rig.x + 4 && col.tail - 80 < rig.x && abs(rig.z) < col.wide)
        free = false;
      back = !!o.rig;
    }
    if (!h) continue;
    hows[h.how] = (hows[h.how] ?? 0) + 1;
    assert.ok(free, 'there is room');
    assert.ok(back && !m.carts.length, 'it is between their hands again');
  }
  assert.ok((hows.tips ?? 0) + (hows.flies ?? 0) > 1, JSON.stringify(hows));
});
test('a cart lands on whoever stands there, also on a guard of another part of the land', () => {
  let hit = 0,
    thrown = 0;
  for (let id = 1; id <= 12; id++) {
    const shut = (x, z) => abs(z) > 7,
      m = new Makeway({ shut }),
      other = new Makeway({ shut }),
      c = new Column({ id: 'c', way, up: () => 0, men: Array.from({ length: 31 }, (_, i) => 1000 + i), hard: 0.8, most: 6, wide: () => 7 }); // prettier-ignore
    let guard = null,
      was = null;
    for (let t = 0; t < 60; t += 1 / 30) {
      const rig = { id: 'cart', x: 11.7, z: 0.4, y: 0, yaw: Math.PI / 2 },
        list = [{ id, x: 10, y: 0, z: 0.4, yaw: Math.PI / 2, go: 0, rig, hauls: rig }],
        d = 60 + 1.12 * t;
      c.each(d, (id, o) => list.push({ id, ...o }));
      m.update(list, [c.march(d)], t, { x: 0, z: 0 });
      const h = m.carts[0];
      if (h && !guard) (thrown++, (guard = [h.x + h.n[0] * h.far, h.z + h.n[1] * h.far]));
      if (!guard) continue;
      const o = { id: 500, x: guard[0], y: 0, z: guard[1], yaw: 0, go: 0, march: true, exact: true },
        others = [o];
      other.update(others, [c.march(d)], t, { x: 0, z: 0 });
      assert.equal(others.length, 1, 'nobody is there twice');
      if (was) assert.ok(hypot(o.x - was[0], o.z - was[1]) < 0.3, `the guard jumps at ${t}`);
      was = [o.x, o.z];
      if (o.plays && h.phase !== 'called') guard.hit = true;
      if (h?.phase === 'lies')
        assert.ok(hypot(o.x - h.x, o.z - h.z) > 0.6, `the guard stands in the cart at ${t}`);
    }
    if (guard?.hit) hit++;
  }
  assert.ok(thrown > 8 && hit === thrown, `${hit} of ${thrown}`);
});
test('they draw together where it is narrow, go fewer abreast where it is narrower still, and never through each other', () => {
  const broad = new Column({ id: 'a', way, up: () => 0, men: Array.from({ length: 20 }, (_, i) => i) }),
    narrow = new Column({ id: 'b', way, up: () => 0, men: Array.from({ length: 20 }, (_, i) => i), wide: s => (s > 70 && s < 90 ? 1.2 : 5) }), // prettier-ignore
    alley = new Column({ id: 'd', way, up: () => 0, men: Array.from({ length: 20 }, (_, i) => i), wide: () => 0.6 }); // prettier-ignore
  assert.deepEqual([broad.files, narrow.files, alley.files], [3, 3, 1]);
  const wide = (c, d) => {
    let w = 0,
      least = 9;
    const l = [];
    c.each(d, (id, o) => l.push(o));
    for (const o of l) if (abs(o.x) < 6) w = max(w, abs(o.z));
    for (let i = 0; i < l.length; i++)
      for (let j = 0; j < i; j++) least = min(least, hypot(l[i].x - l[j].x, l[i].z - l[j].z));
    return [w, least];
  };
  assert.ok(wide(broad, 92)[0] > 0.8);
  assert.ok(wide(narrow, 92)[0] < 0.75);
  assert.ok(wide(alley, 92)[0] < 0.4);
  for (const c of [broad, narrow, alley]) for (let d = 60; d < 110; d += 1.7) assert.ok(wide(c, d)[1] > 0.4);
});
test('they all show their weapons together', () => {
  const c = new Column({
      id: 'a',
      way,
      up: () => 0,
      men: Array.from({ length: 20 }, (_, i) => i),
      every: 20,
    }),
    n = d => {
      let k = 0;
      c.each(d, (id, o) => (k += o.act === 'display' && o.time < USES.display.long));
      return k;
    };
  assert.equal(n(63), 19);
  assert.equal(n(58), 0);
});

const ENDS = ['open', 'hides', 'struck', 'killed', 'open', 'hides', 'found', 'open', 'open'],
  order = more =>
    new Search({
      homes: ENDS.map((end, i) => ({ id: i, x: i * 9, z: i % 2 ? 4 : -4, ox: 0, oz: i % 2 ? -1 : 1, who: [10 * i + 1, 10 * i + 2], end })), // prettier-ignore
      men: [100, 101, 102, 103, 104, 105, 106],
      from: [-20, 0],
      ...more,
    });
test('a search is worked out beforehand, and holds together: nobody jumps, or is in two places', () => {
  const s = order(),
    was = new Map();
  for (let t = 0; t < s.end; t += 1 / 20) {
    const now = new Set();
    s.each(t, (id, o) => {
      assert.ok(!now.has(id));
      now.add(id);
      assert.ok(o.x + o.z + o.yaw < 1e9);
      const w = was.get(id);
      if (w && t - w.t < 0.06 && !w.up) assert.ok(hypot(w.x - o.x, w.z - o.z) < 0.2, `${id} jumps at ${t}`);
      was.set(id, { t, x: o.x, z: o.z, up: o.rises }); // getting up takes them a little further, by itself
    });
  }
});
test('each house is told once, and it ends where they are found', () => {
  const s = order(),
    of = type => s.events.filter(e => e.type === type),
    found = of('foundher')[0];
  assert.equal(found.house, 6);
  assert.equal(new Set(of('searched').map(e => e.house)).size, of('searched').length);
  assert.ok(of('searched').every(e => e.t < found.t));
  assert.equal(of('struck').length, 2);
  assert.equal(of('killed').length, 1);
  assert.equal(s.events.at(-1).type, 'over');
});
test('what has not happened yet can still turn out otherwise, and what has stays as it was', () => {
  const s = order(),
    look = t => {
      const l = [];
      s.each(t, (id, o) => l.push([id, o.x, o.z]));
      return l.sort((a, b) => a[0] - b[0]);
    },
    before = s.events.find(e => e.house === 3).t - 15,
    was = look(before);
  s.change(3, 'open');
  assert.deepEqual(look(before), was);
  assert.equal(s.events.filter(e => e.type === 'killed').length, 0);
});
