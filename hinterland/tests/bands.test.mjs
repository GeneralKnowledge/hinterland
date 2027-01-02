// People who go to live in the wild (base/bands.js), with nobody watching; how they gather (js/gathering.js) and how a pack hunts (base/pack.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wrong, copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { gathers, site, BEASTS } = await import('base/bands.js'),
  { hunt } = await import('base/pack.js'),
  { rite, voices } = await import('hinterland/js/gathering.js'),
  HISTORY = +readFileSync(new URL('../js/peoples.js', import.meta.url), 'utf8').match(/HISTORY = (\d+)/)[1],
  { told } = await import('hinterland/js/told.js'),
  { net } = await import('hinterland/js/roads.js');

const set = net(),
  begun = (seed, days = 0) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  worlds = Array.from({ length: 10 }, (_, i) => begun(i + 1, 60));

test('the moon of the calendar is the moon in the sky', () => assert.equal(set.sky, (HISTORY * 2) % 8));
test('there are places enough to camp, and none of them on top of another', () => {
  assert.ok(set.glades.length > 15);
  const at = site({ near: [-3000, 4000], from: 300, to: 1500, seed: 3, glades: set.glades });
  assert.ok(Math.hypot(at[0] + 3000, at[1] - 4000) <= 1500);
  assert.equal(site({ near: at, to: 100, glades: set.glades, taken: [{ x: at[0], z: at[1] }] }), null);
});
test('the same seed makes the same people, and a saved world goes on with them', () => {
  const a = begun(3, 90),
    b = begun(3);
  for (let d = 0; d <= 90; d += 0.7) b.advance(d);
  b.advance(90);
  assert.deepEqual(a.s.bands, b.s.bands);
  const c = new Trade(set, new Ledger(copy(a.ledger.s)), 0, copy(a.s));
  a.advance(130);
  c.advance(130);
  assert.deepEqual(a.s.bands, c.s.bands);
});
test('they are not all alike, and not every world has the same ones', () => {
  const all = worlds.flatMap(t => t.bands.list);
  assert.ok(new Set(all.map(b => b.ways.sign)).size >= 3, 'what they hold to');
  assert.ok(new Set(all.map(b => b.ways.rite)).size >= 3, 'how they gather');
  assert.ok(new Set(all.map(b => b.name)).size > all.length / 2, 'what they are called');
  assert.ok(all.some(b => b.ways.fours > 0.3) && all.some(b => !b.ways.fours));
  assert.ok(new Set(worlds.map(t => t.bands.list.filter(b => b.ways.sign === 'wolf').length)).size > 1);
  for (const t of worlds) assert.equal(wrong(t.s.bands), null);
});
test('whoever leaves for the wood is one fewer at home, and whoever is struck down is gone', () => {
  const t = begun(2, 30),
    [b] = t.bands.list,
    n = b.men.length,
    [m] = b.men;
  assert.equal(t.bands.hit(b, m, 0.1), false);
  assert.equal(b.own, -1);
  assert.equal(t.bands.hit(b, m, 2), true);
  assert.equal(b.men.length, n - 1);
  assert.ok(b.men.every(m => m.from in t.s.nodes));
});
test('everything that happens to them can be told', () => {
  for (const t of worlds)
    for (const e of t.ledger.s.deeds)
      if (/wild|beasts|gather$|gave up|called|stole|caught|scattered|drove|split/.test(e.kind)) {
        const s = told(e, id => t.node[id]?.name ?? t.s.names?.[id] ?? 'somebody');
        assert.ok(!/undefined|null/.test(s) && s.length > e.kind.length + 3, s);
      }
});
test('they gather when their moon says so', () => {
  const nights = night => Array.from({ length: 8 }, (_, d) => gathers({ night }, d)).filter(Boolean).length;
  assert.equal(nights('every'), 8);
  assert.ok(nights('full') >= 2 && nights('full') < 6 && nights('new') >= 1 && nights('new') < 5);
  assert.equal(nights(null), 0);
});
test('a gathering never puts anybody in the fire, or somewhere else from one moment to the next', () => {
  for (const how of ['ring', 'stamp', 'still', 'kneel', 'walk', 'gift', 'spar', 'leap'])
    for (const n of [3, 8, 14]) {
      const ways = { rite: how, call: 1, sign: BEASTS[0] };
      for (let i = 0; i < n; i++) {
        let was = null;
        for (let s = 0; s < 80; s += 0.1) {
          const o = rite(ways, i, n, s);
          assert.ok(Math.hypot(o.x, o.z) > 1.8, `${how}: in the fire`);
          if (was) assert.ok(Math.hypot(o.x - was.x, o.z - was.z) < 0.6, `${how}, ${i} of ${n} at ${s}`);
          was = o;
        }
      }
    }
  assert.ok(voices({ call: 1, rite: 'ring' }, 9).length > 3 && !voices({ call: 1, rite: 'still' }, 9).length);
});
test('a pack gets round whoever runs, and takes turns', () => {
  let k = 1;
  const chance = () => (k = (k * 16807) % 2147483647) / 2147483647,
    pack = Array.from({ length: 5 }, (_, i) => ({ x: 20 + i, z: 0, yaw: 0 })),
    prey = { x: 0, z: 0, vx: -5.4, vz: 0 };
  let bites = 0,
    ahead = 0,
    most = 0;
  for (let t = 0; t < 26; t += 1 / 30) {
    if (t > 18) prey.vx = 0;
    prey.x += prey.vx / 30;
    bites += hunt(pack, prey, 1 / 30, { chance }).length;
    if (t > 15 && t < 18 && pack.some(m => m.x < prey.x - 1.5)) ahead++;
    most = Math.max(most, pack.filter(m => m.rush).length);
  }
  assert.ok(ahead > 60, 'one of them is in front');
  assert.ok(bites >= 3 && bites < 25, `${bites} bites`);
  assert.ok(most <= 2);
  const l = pack.map(m => Math.atan2(m.x - prey.x, m.z - prey.z)).sort((a, b) => a - b),
    gap = Math.max(...l.map((a, i) => (i ? a - l[i - 1] : a - l.at(-1) + 6.283)));
  assert.ok(gap < 3.1, 'there is no way out');
});

test('a pack that kills a bear has somebody in its skin', () => {
  const t = begun(3, 20),
    b = t.bands.list[0],
    food = b.food,
    e = t.bands.bear(b);
  assert.equal(b.men.filter(m => m.pelt === 'bear').length, 1);
  assert.equal(b.food, food + 14);
  assert.equal(e?.kind, 'killed a bear');
});
test('a band whose paint is wearing off is not called after a colour it has given up', async () => {
  const { called } = await import('base/bands.js');
  for (let r = 0; r < 1; r += 0.1)
    assert.doesNotMatch(
      called({ sign: 'wolf', night: 'full', ink: null, paint: 0.6 }, [], 'X', () => r),
      /undefined/,
    );
});

// ---- those who live by the water
test('where there is still water within a day, the hungry go to live beside it, and are known by it', async () => {
  const { Trade } = await import('base/trade.js'),
    { Ledger } = await import('base/ledger.js'),
    { net } = await import('hinterland/js/roads.js'),
    { called } = await import('base/bands.js'),
    { style, clad } = await import('base/camps.js');
  const set = net();
  assert.ok(set.wet.length > 1, 'no place by the water');
  for (const [x, z, cx, cz] of set.wet) {
    assert.ok(Math.hypot(x - cx, z - cz) < 200, 'the water is where they live');
    assert.ok(
      Math.min(...set.nodes.map(n => Math.hypot(n.x - x, n.z - z))) >= 430,
      'nobody lives in sight of a town',
    );
  }
  let lands = 0,
    wet = 0,
    wood = 0,
    named = 0;
  // counted over twelve lands; and if nobody there has such a name, further on until somebody has
  for (let seed = 1; seed <= 12 || (!named && seed <= 40); seed++) {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(96);
    const l = t.bands.list.filter(b => b.wet);
    if (seed <= 12) {
      lands += +(l.length > 0);
      wet += l.length;
      wood += t.bands.list.length - l.length;
    }
    for (const b of l) {
      assert.ok(
        set.wet.some(w => w[0] === b.x && w[1] === b.z && w[2] === b.wet[0]),
        'they are at the water',
      );
      assert.equal(b.ways.sign, null, 'and do not take to a beast of the wood');
      named += +/Reed|Stilt|Long Legs|Mere/.test(b.name);
    }
  }
  assert.ok(lands >= 3 && lands <= 10, `${lands} lands of 12 have people by the water`);
  assert.ok(wood > wet, 'most still go to the wood');
  assert.ok(named > 0, 'none of them is called after how they live');
  assert.match(
    called({}, 5, 'Anywhere', () => 0.1, true),
    /Reed|Stilt|Long Legs|Mere/,
  );
  assert.equal(
    called({}, 5, 'Anywhere', () => 0.1),
    'the runaways from Anywhere',
  );
  // and how they live there follows from the water
  assert.equal(style({ to: null, why: 'hunger' }, { water: 0 }), 'reeds');
  assert.equal(clad('reeds', 7).gait, 'stilts');
  // a land without such places is as it was
  const dry = new Trade({ ...set, wet: undefined }, new Ledger(), 2);
  dry.advance(96);
  assert.ok(!dry.bands.list.some(b => b.wet));
});

test('a band with nothing to eat for days in winter may live on its dead, is marked by it, and it is told', async () => {
  const { Trade } = await import('base/trade.js'),
    { Ledger } = await import('base/ledger.js'),
    { net } = await import('hinterland/js/roads.js'),
    { told } = await import('hinterland/js/told.js'),
    { called } = await import('base/bands.js');
  let done = null;
  for (let seed = 1; seed < 9 && !done; seed++) {
    const t = new Trade(net(), new Ledger(), seed),
      heard = [];
    t.ledger.on(['ate the dead'], e => heard.push({ ...e, there: structuredClone(t.bands.of(e.by).men) }));
    t.advance(73); // winter
    const b = t.bands.list.find(o => o.men.length > 4);
    if (!b) continue;
    for (let d = 74; d < 94 && !heard.length; d++) {
      // nothing in the pot, and nothing in any barn within reach
      b.food = 0;
      for (const N of Object.values(t.s.nodes)) N.stock.food = Math.min(N.stock.food, 3);
      t.advance(d);
    }
    const its = t.bands.of(heard[0]?.by); // it may have been another band than the one that was looked at
    if (its) done = { t, b: its, e: heard[0] };
  }
  assert.ok(done, 'in eight lands no band came to it, with nothing to eat for three weeks of winter');
  const { t, b, e } = done;
  assert.ok(
    e.there.length === e.n && e.there.every(m => m.ate), // others may have come since; and two may have one name
    'one is gone, and all who are left were there',
  );
  assert.equal(b.ways.ate, 1);
  assert.ok(b.ways.guests < 0, 'they want nobody near them now');
  assert.ok(b.food > 0);
  assert.equal(e.w, 2);
  const s = told(e, id => t.node[id]?.name ?? t.s.names?.[id] ?? String(id));
  assert.ok(/was not buried/.test(s) && !/undefined/.test(s), s);
  assert.ok(t.tales.as(t.tales.place(e), e.id), 'and it is told where they came from');
  assert.match(
    called({ ate: 1 }, 5, 'Anywhere', () => 0.1),
    /Eaters|Winter People|Hollow Bellies/,
  );
  // a band that has enough never comes to it
  const u = new Trade(net(), new Ledger(), 3),
    none = [];
  u.ledger.on(['ate the dead'], e => none.push(e));
  u.advance(96);
  assert.ok(none.length <= 1, 'it is the rarest thing there is');
});

test('the marked, enough of them and hungry, walk into a farm, put stakes round it and go again', async () => {
  const { Trade } = await import('base/trade.js'),
    { Ledger } = await import('base/ledger.js'),
    { net } = await import('hinterland/js/roads.js'),
    { told } = await import('hinterland/js/told.js'),
    { style, clad } = await import('base/camps.js');
  let done = null;
  for (let seed = 1; seed < 9 && !done; seed++) {
    const t = new Trade(net(), new Ledger(), seed),
      heard = [];
    t.ledger.on(['took the place', 'left the place'], e => heard.push(e));
    t.advance(20);
    const b = t.bands.list.find(o => o.men.length > 5 && !o.wet);
    if (!b) continue;
    // a band that is hungry but not marked steals at night, and no more
    for (let d = 21; d < 31; d++) {
      b.food = 0;
      t.advance(d);
    }
    assert.equal(heard.length, 0, 'nobody who has not done that walks into a farm');
    b.ways.ate = 1;
    for (let d = 31; d < 80 && !heard.length && t.bands.list.includes(b); d++) {
      b.food = 0;
      t.advance(d);
    }
    if (!heard.length) continue;
    const [e] = heard,
      n = t.node[e.to],
      g = t.s.bands.rings[0];
    assert.equal(n.kind, 'farm');
    assert.deepEqual([b.x, b.z], [n.x, n.z], 'they are there');
    assert.ok(b.holds.id === n.id && g.id === n.id && !g.left);
    assert.ok(t.s.nodes[n.id].stock.food <= 1 && b.food > 0, 'what was in the barn is theirs');
    assert.equal(t.bands.move(b), false, 'and they stay');
    const till = b.holds.till,
      from = [...b.back];
    assert.ok(till - e.day >= 6 && till - e.day < 16);
    for (let d = e.day + 1; d <= till + 1 && t.bands.list.includes(b); d++) t.advance(d);
    done = { t, b, heard, from, g, n };
  }
  assert.ok(done, 'in eight lands no marked band of six, hungry for seven weeks, took a farm');
  const { t, b, heard, from, g } = done;
  assert.ok(
    heard.some(e => e.kind === 'left the place'),
    'it is for a while only',
  );
  assert.ok(!b.holds && g.left, 'the stakes stay standing behind them');
  if (t.bands.list.includes(b)) assert.deepEqual([b.x, b.z], from, 'they are back where they were');
  for (const e of heard) {
    const s = told(e, id => t.node[id]?.name ?? t.bands.of(id)?.name ?? String(id));
    assert.ok(/stakes/.test(s) && !/undefined/.test(s), s);
  }
  // what they look like from then on: behind stakes, red, and nobody unarmed
  assert.equal(style({ why: 'marked' }), 'stakes');
  for (let i = 0; i < 20; i++) assert.ok(clad('stakes', 'm' + i, { grim: true }).gear > 0);
});

test('a feast inside the stakes: men are sent to free the farm, the gate shuts behind them, and they come home maimed', async () => {
  const { Trade } = await import('base/trade.js'),
    { Ledger } = await import('base/ledger.js'),
    { net } = await import('hinterland/js/roads.js'),
    { told } = await import('hinterland/js/told.js');
  let done = null;
  for (let seed = 1; seed < 12 && !done; seed++) {
    const t = new Trade(net(), new Ledger(), seed),
      heard = [];
    t.ledger.on(['took the place', 'blood feast', 'went to free', 'gave themselves up', 'came home maimed', 'left the place'], e => heard.push(e)); // prettier-ignore
    t.advance(20);
    const b = t.bands.list.find(o => o.men.length > 5 && !o.wet);
    if (!b) continue;
    b.ways.ate = 1;
    let grew = null; // by how many the soldiers of their side became more on the day they came back
    for (let d = 21; d < 120 && !heard.some(e => e.kind === 'left the place' && grew !== null); d++) {
      if (!b.holds) b.food = 0;
      const was = Object.fromEntries(Object.entries(t.s.sides).map(([id, S]) => [id, S.men])),
        others = t.s.parties.filter(p => p.homeward && !p.maimed).map(p => [p, t.alive(p).length]);
      t.advance(d);
      for (const [p, n] of others) if (!t.s.parties.includes(p) && p.side in was) was[p.side] += n; // somebody else's men came home on that day, too
      const home = heard.find(e => e.kind === 'came home maimed');
      if (home) grew ??= t.s.sides[home.side].men - was[home.side];
    }
    if (grew !== null) done = { t, b, heard, grew };
  }
  assert.ok(done, 'in eleven lands no feast in a taken farm drew anybody in');
  const { t, b, heard } = done,
    of = k => heard.find(e => e.kind === k),
    [took, feast, went, gave, home, left] = ['took the place', 'blood feast', 'went to free', 'gave themselves up', 'came home maimed', 'left the place'].map(of); // prettier-ignore
  assert.ok(took && feast && went && gave && home && left);
  assert.ok(feast.day - took.day >= 2, 'not on the first day');
  assert.ok(went.n >= 5 && gave.n <= went.n && home.n <= gave.n, `${went.n} ${gave.n} ${home.n}`);
  assert.equal(gave.by, b.id);
  assert.equal(t.node[home.to].kind, 'city', 'they come back to where they were sent from');
  assert.ok(home.w === 3 && gave.w === 3, 'it is told far');
  assert.ok(left.day >= gave.day && left.day <= gave.day + 3, 'and those who did it are gone soon after');
  assert.ok(b.ways.cruel === 1 && b.ways.guests === -1);
  assert.ok(!t.s.parties.some(p => p.maimed), 'nobody of them is still on the road');
  // they are no soldiers any more: that day the side has no more men than any other day brings it
  assert.ok(done.grew < Math.min(home.n, 2), `${done.grew} more men on the day ${home.n} came back`);
  for (const e of heard) {
    const s = told(e, id => t.node[id]?.name ?? t.bands.of(id)?.name ?? String(id));
    assert.ok(s.length > 20 && !/undefined|NaN/.test(s), s);
  }
  // nothing that is told says how it was done
  assert.ok(!/cut|saw|axe|blood on/i.test(told(gave, String) + told(home, String)));
});

test('a band with more than it can eat, and no fear of strangers, carries food to one place, is known for it and leaves something there', async () => {
  const { Trade } = await import('base/trade.js'),
    { Ledger } = await import('base/ledger.js'),
    { net } = await import('hinterland/js/roads.js'),
    { told } = await import('hinterland/js/told.js'),
    { called } = await import('base/bands.js'),
    { clad } = await import('base/camps.js');
  let done = null,
    lands = 0;
  for (let seed = 1; seed < 40 && !done; seed++) {
    const t = new Trade(net(), new Ledger(), seed),
      heard = [];
    // what they are like on that day: in the years after it they may change
    t.ledger.on(['left food', 'made a gift'], e => heard.push({ ...e, ways: { ...t.bands.of(e.by)?.ways } }));
    t.advance(3 * 96);
    lands++;
    // a band that has come out of another may have learned it there, and given less often itself
    const gift = heard.find(e => e.kind === 'made a gift' && e.ways.guests >= 0.2 && heard.filter(o => o.kind === 'left food' && o.by === e.by).length >= 3); // prettier-ignore
    if (gift) done = { t, heard, gift };
  }
  assert.ok(done, 'in forty lands over three years no band gave three times');
  assert.ok(lands < 25, `it took ${lands} lands to find one`);
  const { t, heard, gift } = done,
    gave = heard.filter(e => e.kind === 'left food' && e.by === gift.by);
  assert.ok(gave.length >= 3 && gave.every(e => e.to === gift.to), 'always to the same place');
  assert.ok(t.s.nodes[gift.to].gift.by === gift.by && t.s.nodes[gift.to].gift.what === gift.what);
  assert.notEqual(t.node[gift.to].kind, 'city');
  const b = gift;
  assert.ok(b.ways.gives >= 3 && b.ways.guests >= 0.2 && !b.ways.ate, JSON.stringify(b.ways));
  for (const e of [gave[0], gift]) {
    const s = told(e, id => t.node[id]?.name ?? t.bands.of(id)?.name ?? String(id));
    assert.ok(s.length > 30 && !/undefined/.test(s), s);
  }
  assert.match(called({ gives: 3 }, 6, 'Anywhere', () => 0.3), /Flower|Garland|Barefoot|Givers/); // prettier-ignore
  assert.match(
    called({ gives: 3, sign: 'wolf', skins: 0.8, call: 0.6 }, 6, 'Anywhere', () => 0.3),
    /Wolf/,
    'wolf people who give are still wolf people',
  );
  assert.match(
    called({ gives: 5, ate: 1 }, 6, 'Anywhere', () => 0.3),
    /Eaters|Winter|Hollow/,
    'and that is never forgotten',
  );
  assert.ok(!clad('flowers', 'm1').gear, 'nothing in their hands');
});
