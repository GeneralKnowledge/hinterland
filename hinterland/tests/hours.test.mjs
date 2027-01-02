// What some of a city's people do at an hour of their own (js/cityday.js): water, and what children do. A whole day of each city, twice a second, without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
// city.js knows pages too, which nobody opens here
globalThis.document ??= { getElementById: () => ({}) };
globalThis.matchMedia ??= () => ({ matches: false }); // nor asks whether there is a mouse
await import('hinterland/js/map.js');
const { cities } = await import('hinterland/js/cities.js'),
  { Fabric } = await import('hinterland/js/fabric.js'),
  { City, settle, SLOT } = await import('hinterland/js/city.js'),
  { beds } = await import('hinterland/js/thousand.js'),
  { streets } = await import('hinterland/js/streets.js'),
  { CityDay } = await import('hinterland/js/cityday.js'),
  { Urchins } = await import('hinterland/js/urchins.js'),
  { along } = await import('base/townplan.js'),
  { Barracks, turn, TURNS } = await import('hinterland/js/barracks.js'),
  { tells, says } = await import('base/ordinary.js'),
  { Bearers } = await import('hinterland/js/bearers.js'),
  { USES } = await import('base/uses.js');
const { hypot, floor } = Math,
  SECS = 2100;

// A city as far as they ask about it.
function town(id, sorts) {
  const site = cities[id],
    fabric = new Fabric(3, site).grow(),
    G = site.gates[0],
    [wx, wz] = G.at(40, 9),
    c = {
      site,
      name: id,
      at: { x: 0, y: 0, z: 0 },
      secs: SECS,
      now: 0,
      doors: fabric.doors().filter(d => !d.up),
      quarter: { fabric, over: () => false },
      kind: { look: id === 'meridian' ? 500 : 900, dyes: [0], def: { dye: 1 } },
      gates: site.gates.map(() => ({ want: 0 })),
      up: () => 0,
      g: { st: { seed: 3, kit: {}, hp: 1 }, edge: { outside: { towns: new Map([[id, { things: [{ kind: 'well', x: wx, z: wz, yaw: 0 }] }]]) } } }, // prettier-ignore
      path: City.prototype.path,
      beside: City.prototype.beside,
    };
  c.stand = streets({ thing() {}, site, kind: c.kind });
  c.stalls = site.fill.gaps.filter(g => g.kind === 'stall' || g.kind === 'booth').map(g => ({ x: g.x, z: g.z, yaw: g.yaw, gap: g })); // prettier-ignore
  c.holy = [];
  c.wide = site.plan.ways.filter(w => w.kind !== 'lane').flatMap(w => [8, 38, 68, 98].map(s => along(w.pts, s).slice(0, 2))); // prettier-ignore
  const it = settle(beds(c.doors, c.kind.look), c.kind);
  let r;
  while (!(r = it.next()).done);
  c.folk = r.value;
  c.hours = new CityDay(c, {
    slot: SLOT,
    off: m => m.q(21) * SLOT,
    sorts: sorts.map(S => new S(c, (m, D) => c.hours.sorts[0].has(m, D)?.[0].till)),
  });
  return c;
}
// Everybody through day D: each(m, u, o, was) twice a second for whoever has something on.
function live(c, D, each, till = 0.78) {
  const was = new Map();
  for (let u = -0.09; u < till; u += 0.5 / SECS) {
    c.now = D + u;
    for (const m of c.folk) {
      c.hours.left = 9;
      const o = {};
      if (c.hours.at(m, D + u, o)) {
        each(m, u, o, was.get(m.i));
        was.set(m.i, o);
      } else was.delete(m.i);
    }
  }
}
// Nobody appears anywhere but at their own door, or runs faster than one can.
const steps = (m, u, o, was, most = 2.6) => {
  if (!was) return assert.ok(o.hid || hypot(o.x - m.home.x, o.z - m.home.z) < 2, `${m.i} steps out of nowhere at ${u}`); // prettier-ignore
  const v = hypot(o.x - was.x, o.z - was.z) * 2;
  assert.ok(
    v < most,
    `${m.i} ${m.job} makes ${v.toFixed(1)} m a second at ${u.toFixed(4)}: ${was.act}, ${o.act}`,
  );
  if (o.act && !o.go) assert.ok(o.act in USES || MOVES.test(o.act), o.act);
};
const MOVES =
  /^(sleeping|idle|sit|kneel|clapping|cheer|jump|dance|interact|pick-up|fixing|munch|throwsdice|whet|darns)/;
for (const id of ['meridian', 'hartholm'])
  test(`${id}: water is carried in every morning and evening`, () => {
    const c = town(id, [Bearers]),
      water = c.hours.sorts[0],
      full = new Map(),
      brought = [0, 0];
    live(c, 40, (m, u, o, was) => {
      steps(m, u, o, was);
      if (o.act === 'pour' && was?.act !== 'pour') {
        brought[u > 0.4 ? 1 : 0]++;
        full.set(m.i, (full.get(m.i) ?? 0) + 1);
      }
    });
    for (const m of c.folk) if (c.hours.windows(m, 40).length) assert.ok(c.hours.spot(m, c.hours.windows(m, 40)[0].k0 - 1).in); // prettier-ignore
    const kinds = {};
    for (const o of water.who.values())
      kinds[o.as + ' ' + o.s.kind] = (kinds[o.as + ' ' + o.s.kind] ?? 0) + 1;
    if (process.env.SAY) console.log(id, brought, full.size, kinds);
    assert.ok(full.size > 25, `${full.size} carry water`);
    assert.ok(brought[0] > 50 && brought[1] > 20, `${brought} loads`);
    assert.ok(kinds['bearer out'] > 3, 'some of it comes from outside');
  });
for (const id of ['meridian', 'hartholm'])
  test(`${id}: children have work, hear the crier, and play in the evening`, () => {
    const c = town(id, [Bearers, Urchins]),
      // some of them have no door to go in by (js/astray.js)
      OUT = { 522: 'beg', 541: 'shine', 563: 'horses', 580: 'rags', 601: 'tumble', 619: 'beg' },
      slept = new Set(),
      kids = c.hours.sorts[1],
      does = {},
      heard = new Set(),
      told = new Set();
    let play = 0,
      n = 0;
    c.thousand = { astray: { at: i => OUT[i] ?? null, all: Object.keys(OUT) }, who: String };
    live(c, 40, (m, u, o, was) => {
      if (!(m.i in OUT) || (was && u > -0.05)) steps(m, u, o, was, 4.6); // (they are still there from the day before)
      if (u > 0.66 && m.i in OUT && o.act === 'sleeping') slept.add(m.i);
      const w = c.hours.now(m, 40 + u),
        as = w.o.as;
      if (o.hid) return;
      (does[as] ??= new Set()).add(m.i);
      if (as === 'echo' && ((u > 0.135 && u < 0.15) || (u > 0.415 && u < 0.43))) {
        const { b } = w.o;
        if (hypot(o.x - b.x, o.z - b.z) < 6) heard.add(m.i);
      }
      if (as === 'echo' && o.act === 'cry') told.add(m.i);
      if (u > 0.54 && u < 0.56 && m.job === 'child')
        !(m.i in OUT) && (n++, m.does.to?.live && !o.hid && play++);
    });
    const many = Object.fromEntries(Object.entries(does).map(([k, s]) => [k, s.size]));
    if (process.env.SAY) console.log(id, many, heard.size, told.size, (play / n).toFixed(2), kids.games.map(g => g.name + g.o.n).join(' '), c.stand.filter(s => s.what === 'spit').length); // prettier-ignore
    for (const [k, least] of Object.entries({ hawk: 12, errand: 12, echo: 8, sweep: 5, out: 6, spit: 1, crier: 2, hears: 8 })) assert.ok(many[k] >= least, `${k}: ${many[k]}`); // prettier-ignore
    assert.ok(heard.size > 5 && told.size > 7, 'who was there says it again');
    assert.ok(slept.size > 3, `${slept.size} of them lie down by a wall when everybody else goes home`);
    assert.ok(play / n > 0.4, 'and then they play');
  });
for (const id of ['meridian', 'hartholm'])
  test(`${id}: the guards are relieved, eat, throw dice with whoever stands beside them, and sleep; no gate is left alone`, () => {
    const c = town(id, [Barracks]),
      did = {},
      slept = new Map(),
      dice = new Map(),
      away = Array.from({ length: 4 }, () => 0);
    c.now = 40;
    let at = null,
      now = null;
    live(c, 40, (m, u, o, was) => {
      steps(m, u, o, was);
      if (u !== at) ((at = u), (now = new Set()));
      if (m.i < 32) {
        now.add(m.i);
        const n = [...now].filter(i => i >> 3 === m.i >> 3).length;
        away[m.i >> 3] = Math.max(away[m.i >> 3], n);
      }
      const s = m.does.to;
      if (!s?.task || o.go) return;
      (did[s.task] ??= new Set()).add(m.i);
      for (const t of [tells(s), says(s)]) assert.ok(t && !/undefined|null|[{}]/.test(t), `${s.task}: ${t}`);
      if (s.task === 'sleeps') slept.set(m.i, (slept.get(m.i) ?? 0) + 0.5);
      if (s.task === 'dice') (dice.get(m.i) ?? dice.set(m.i, new Set()).get(m.i)).add(Math.round(u * SECS * 2));
    }, 0.9); // prettier-ignore
    const many = Object.fromEntries(Object.entries(did).map(([k, s]) => [k, s.size])),
      long = [...slept.values()].sort((a, b) => a - b);
    if (process.env.SAY) console.log(id, many, away, long[long.length >> 1]);
    assert.ok(many.messes > 20 && many.messes + many.lunch > 90, `${many.messes} eat`);
    assert.ok(many.sleeps > 90 && long[long.length >> 1] > 60, `${many.sleeps} sleep, ${long[long.length >> 1]} seconds`); // prettier-ignore
    for (const n of away) assert.ok(n <= 4, `${n} of the eight at a gate are away at once`);
    let together = 0;
    for (const [i, l] of dice) together += [...dice].some(([j, k]) => j !== i && [...l].some(t => k.has(t)));
    assert.ok(together > 0.9 * dice.size, `${together} of ${dice.size} do not throw dice alone`);
  });
test('a guard has another quarter of the day every day, and the two in front of a gate never the same', () => {
  for (let i = 0; i < 104; i += 2)
    for (let D = 0; D < 9; D++) {
      assert.notEqual(turn(i, D), turn(i + 1, D));
      assert.notEqual(turn(i, D), turn(i, D + 1));
      assert.ok(turn(i, D) < TURNS);
    }
});
test('nobody is relieved while the city is in uproar, and whoever is played has hours of their own', () => {
  const c = { name: 'meridian', books: { uproar: 0.7 }, g: {} },
    b = new Barracks(c),
    m = { i: 40, job: 'guard' };
  assert.equal(b.has(m, 3), null);
  c.books.uproar = 0;
  assert.ok(b.has(m, 3));
  c.g.life = { now: { away: (city, i) => city === 'meridian' && i === 40 } };
  assert.equal(b.has(m, 3), null);
  assert.ok(b.has({ ...m, i: 41 }, 3));
});
