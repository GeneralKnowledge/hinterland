// How do people walk, as they are drawn? For a city's street, the grown quarter, a village and the wood: how much of the way is dead
// straight, and how often somebody walks through somebody else. node hinterland/tools/weave.mjs [city] [quarter] [village] [wood] [street] [living] [beasts] [tables]
// street: the packed one of the arena. TRACKS=file keeps where everybody went, to draw it.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const all = ['city', 'quarter', 'village', 'wood', 'street'],
  only = process.argv.slice(2),
  s = await serve(process.env.ROOT ?? path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 320, height: 200 } });
p.on('pageerror', e => {
  console.log('FAULT', e.stack);
  process.exitCode = 1;
});
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.addInitScript(
  `window.STIFF = ${!!process.env.STIFF}; window.EACH = ${!!process.env.EACH}; window.ONLY = ${process.env.ONLY ?? -1}; window.CITY = ${process.env.CITY ?? 0}; window.MARCH = ${!!process.env.MARCH}`,
); // the packed street without base/weave.js
await p.goto(s.url + 'hinterland/index.html', { waitUntil: 'commit' });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 400000,
});
await p.evaluate(async () => {
  window.inSolid = (await import('base/blocks.js')).within;
  const g = game;
  g.shell.play();
  g.weather.next = 1e9;
  const lists = () => [g.sands, g.vale, g.woods, ...g.cities, g.roads, g.edge, g.farms, g.arena].filter(o => o?.people && (o.stage?.on ?? true)); // prettier-ignore
  // `secs` seconds from where one stands; follow() may move the eye
  window.watch = (secs, follow) => {
    const track = new Map();
    let ms = 0,
      shut = 0,
      near = 0,
      steps = 0;
    const was = new Map();
    for (let i = 0; i < secs * 30; i++) {
      follow?.();
      const t = performance.now();
      g.update(1 / 30);
      ms += performance.now() - t;
      if (i < 30) continue;
      const now = [];
      for (const q of lists())
        for (const o of q.people.list) {
          if (o.dead || o.down || o.fray || o.d > 60) continue;
          const k = q.name + o.id,
            w = was.get(k),
            v = w ? Math.hypot(o.x - w[0], o.z - w[1]) * 30 : 0;
          was.set(k, [o.x, o.z]);
          if (v > 6) track.delete(k);
          now.push([o.x, o.z, v > 0.35 && v < 6]);
          if (i % 3 === 0) (track.get(k) ?? track.set(k, []).get(k)).push([o.x, o.z]);
        }
      if (i % 3) continue;
      for (let a = 0; a < now.length; a++) {
        if (!now[a][2]) continue;
        steps++;
        let c = false,
          e = false;
        for (let b = 0; b < now.length; b++)
          if (a !== b) {
            const d = Math.hypot(now[a][0] - now[b][0], now[a][1] - now[b][1]);
            if (d < 0.42) c = true;
            if (d < 1.6) e = true;
          }
        shut += c;
        near += e;
      }
    }
    // how far anybody went within three centimetres of a ruler, laid as well as it can be from where they are
    let long = 0,
      ruled = 0,
      most = 0;
    for (const l of track.values()) {
      for (let i = 0; i < l.length - 1;) {
        let j = i + 1;
        const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        for (; j + 1 < l.length; j++) {
          const [a, b] = [l[i], l[j + 1]],
            d = D(a, b);
          if (d < 0.01) continue;
          let ok = true;
          for (let k = i + 1; k <= j && ok; k++)
            ok = Math.abs((l[k][0] - a[0]) * (b[1] - a[1]) - (l[k][1] - a[1]) * (b[0] - a[0])) / d < 0.03;
          if (!ok) break;
        }
        const d = D(l[i], l[j]);
        long += d;
        if (d > 6) ruled += d;
        most = Math.max(most, d);
        i = j;
      }
    }
    return { people: track.size, walked: Math.round(long), straight: +((100 * ruled) / (long || 1)).toFixed(1), longest: +most.toFixed(1), through: +((100 * shut) / (steps || 1)).toFixed(2), beside: +((100 * near) / (steps || 1)).toFixed(1), ms: +(ms / secs / 30).toFixed(2), tracks: [...track.values()] }; // prettier-ignore
  };
  // The rest of the world goes on in the spare time of each picture (base/spare.js), which there is none of here: without this the streets stand still.
  window.keep = () => {
    g.living.settle();
    g.living.advance(g.date());
    for (const c of g.cities) c.street?.tend(true);
  };
  window.noon = (h = 0.3) => {
    g.st.T = Math.floor(g.st.T) + h;
    keep();
  };
  // what there is of donkeys and carts as they are drawn: half as long and half as wide
  window.bodies = () => [
    ...g.haulage.carts.map(c => ({ x: c.x, z: c.z, yaw: c.yaw, long: 0.75, wide: 0.55, cart: true })),
    ...g.yard.teams
      .flatMap(f => f())
      .filter(b => /^haul /.test(b.id))
      .map(b => ({ x: b.x, z: b.z, yaw: b.yaw, long: 0.85, wide: 0.25 })),
  ];
});
const scenes = {
  city: () => {
    const c = game.cities[0],
      f = c.front('gate');
    noon();
    Object.assign(game.st, { x: f.x, z: f.z });
    for (let i = 0; i < 3; i++) game.update(1 / 30);
    while (!c.built) c.tend(0, true);
    const q = c.street?.people?.[0] ?? c.folk.find(m => m.job !== 'guard');
    return watch(25, () => void q);
  },
  quarter: () => {
    const c = game.cities[1],
      f = c.front('gate');
    noon();
    Object.assign(game.st, { x: f.x, z: f.z });
    for (let i = 0; i < 3; i++) game.update(1 / 30);
    while (!c.built || !c.quarter.ready) c.tend(0, true);
    const { x, z } = c.at,
      a = Math.atan2(f.z - z, f.x - x);
    Object.assign(game.st, { x: x + 186 * Math.cos(a), z: z + 186 * Math.sin(a) });
    return watch(25);
  },
  village: () => {
    // on a page of its own: elsewhere the wood may not be awake
    const h = game.woods.villages[0];
    noon(0.2);
    game.visit({ x: h.x + 8, z: h.z + 8, yaw: 0, pitch: 0 });
    return watch(40);
  },
  wood: () => {
    const l = game.roads.trade.s.parties.filter(p => p.legs && !p.fight)[0];
    noon(0.3);
    return watch(40, () => {
      const w = game.roads.trade.where(l, game.date());
      Object.assign(game.st, { x: w.x + 5, z: w.z + 5 });
    });
  },
  // The street people live on, at four times of an ordinary day: who goes through whom, and what those were at. Somebody who sits or stands at a tub is wider than somebody who walks.
  living: () => {
    const g = game,
      c = g.cities.filter(c => c.street)[window.CITY],
      L = c.street,
      mid = L.along.at(L.along.long * 0.5, 0),
      there = () => Object.assign(game.st, { x: c.at.x + mid[0], z: c.at.z + mid[1] }),
      n = { walks: 0, through: 0, stands: 0, same: 0 },
      by = {},
      each = [];
    there();
    noon(0.24);
    game.update(1 / 30);
    while (!c.built) c.tend(0, true);
    const wide = o => (o.seat || o.sit ? 0.45 : /^(rub|treads)$/.test(o.act) ? 0.55 : 0.25),
      say = o => `${o.go ? 'walks' : o.seat ? 'sits' : 'stands'} ${o.act ?? ''}`;
    for (const h of window.ONLY > 0 ? [window.ONLY] : [0.24, 0.34, 0.47, 0.6]) {
      noon(h);
      there();
      for (let i = 0; i < 30 * 23; i++) {
        if (i % 30 === 0)
          keep(); // prettier-ignore
        else for (const c of g.cities) c.street?.tend(true);
        game.update(1 / 30);
        // whatever was in the middle of somebody when the clock was put on has had time to go on
        if (i < 240 || i % 6) continue;
        const l = c.people.list.filter(o => !o.dead && !o.hid && o.d < 45),
          i0 = i;
        for (const [i, a] of l.entries()) {
          n[a.go ? 'walks' : 'stands']++;
          for (const b of l.slice(i + 1)) {
            if (Math.abs(a.y - b.y) > 1 || Math.hypot(a.x - b.x, a.z - b.z) > wide(a) + wide(b) - 0.05)
              continue;
            if (/hugs|shakes/.test(a.act) || /hugs|shakes/.test(b.act)) continue;
            n[a.go || b.go ? 'through' : 'same']++;
            const k = [say(a), say(b)].sort().join(' + ');
            by[k] = (by[k] ?? 0) + 1;
            if (window.EACH && k.includes('walks')) each.push([h, i0, k, +Math.hypot(a.x - b.x, a.z - b.z).toFixed(2), ...[a, b].map(o => { const w = c.people.weave.who.get(o.id), r = v => +v.toFixed(2); return w ? { id: o.id % 1e5, d: r(o.d), v: r(Math.hypot(w.vx, w.vz)), going: w.going, minds: w.minds, firm: w.firm, off: [r(w.ox), r(w.oz)], r: [r(w.rx), r(w.rz)], still: w.still && r(w.still - c.people.clock), drawn: r(Math.hypot(w.x + w.ox - o.x, w.z + w.oz - o.z)), of: w.of, more: o.more?.task ?? null } : 'no'; })]); // prettier-ignore
          }
        }
      }
    }
    return {
      n,
      each,
      by: Object.entries(by)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 25),
    };
  },
  // Beside the loads that go through the two streets: who is inside a donkey or its cart, as long and as wide as they are drawn.
  beasts: () => {
    const g = game,
      n = { samples: 0, walks: 0, stands: 0, sits: 0, leads: 0, moments: 0 },
      by = {},
      o = {},
      each = [],
      seen = new Set(),
      cities = g.cities.filter(c => c.street);
    let left = 12;
    for (const c of cities) {
      const L = c.street;
      for (let h = 0.15; h < 0.68 && left > (c === cities[0] ? 6 : 0); h += 0.015) {
        noon(h);
        Object.assign(g.st, { x: c.at.x + L.along.at(L.along.long * 0.5, 0)[0], z: c.at.z + L.along.at(L.along.long * 0.5, 0)[1] }); // prettier-ignore
        g.update(1 / 30);
        while (!c.built) c.tend(0, true);
        keep();
        const q = g.haulage.who.flatMap(f => f()).find(q => q.id.startsWith(c.name) && q.due && !seen.has(q.id + q.full) && (q.at(o), o.go && !o.hid)); // prettier-ignore
        if (!q) continue;
        left--;
        seen.add(q.id + q.full);
        n.moments++;
        // the donkey is given to whoever leads it while nobody is near
        g.st.x += 900;
        g.haulage.update(0);
        for (let i = 0; i < 30 * 14; i++) {
          if (i % 30 === 0)
            keep(); // prettier-ignore
          else for (const c of g.cities) c.street?.tend(true);
          q.at(o);
          Object.assign(g.st, { x: o.x + 7, z: o.z + 7 });
          g.update(1 / 30);
          if (i < 120 || i % 5) continue;
          const l = c.people.list.filter(a => !a.dead && !a.hid && a.d < 30);
          for (const b of bodies()) {
            if (Math.hypot(b.x - g.st.x, b.z - g.st.z) > 25) continue;
            n.samples++;
            const s = Math.sin(b.yaw),
              k = Math.cos(b.yaw);
            for (const a of l) {
              const dx = a.x - b.x,
                dz = a.z - b.z;
              if (Math.abs(dx * s + dz * k) > b.long + 0.1 || Math.abs(dx * k - dz * s) > b.wide + 0.1)
                continue;
              n[a.go ? 'walks' : a.seat || a.sit ? 'sits' : 'stands']++;
              const w = `${b.cart ? 'cart' : 'donkey'} + ${a.go ? 'walks' : a.seat ? 'sits' : 'stands'} ${a.act ?? ''} ${a.exact ? 'exact' : ''}`;
              by[w] = (by[w] ?? 0) + 1;
              if (window.EACH)
                each.push([
                  h,
                  i,
                  q.id,
                  q.what,
                  a.id,
                  a.p.name,
                  a.p.job,
                  a.more?.task,
                  +(dx * s + dz * k).toFixed(2),
                  +(dx * k - dz * s).toFixed(2),
                  +a.ox?.toFixed(2),
                  +a.d.toFixed(1),
                  Math.cos(a.yaw - b.yaw) > 0 ? 'same way' : 'against',
                  +Math.hypot(a.x - o.x, a.z - o.z).toFixed(2),
                ]);
            }
          }
        }
      }
    }
    return {
      n,
      each,
      by: Object.entries(by)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 25),
    };
  },
  // Who stands or walks midway through a stall, a table, a cask or a wall, in the street and on the market of the first city.
  tables: () => {
    const g = game,
      c = g.cities.filter(c => c.street)[window.CITY],
      L = c.street,
      n = { walks: 0, through: 0, stands: 0, within: 0 },
      by = {},
      each = [],
      mid = L.along.at(L.along.long * 0.5, 0),
      spots = [[c.at.x + mid[0], c.at.z + mid[1]]];
    Object.assign(g.st, { x: spots[0][0], z: spots[0][1] });
    noon(0.3);
    g.update(1 / 30);
    while (!c.built) c.tend(0, true);
    const m = c.stalls.find(s => !s.gap) ?? c.stalls[0];
    if (m) spots.push([m.x, m.z]);
    for (const [k, [x, z]] of spots.entries())
      for (const h of window.ONLY > 0 ? [window.ONLY] : [0.3, 0.5]) {
        Object.assign(g.st, { x, z });
        noon(h);
        for (let i = 0; i < 30 * 12; i++) {
          if (i % 30 === 0) keep();
          else for (const c of g.cities) c.street?.tend(true);
          g.update(1 / 30);
          if (i < 200 || i % 10) continue;
          for (const o of c.people.list) {
            if (o.dead || o.hid || o.d > 45 || o.seat || o.sit) continue;
            n[o.go ? 'walks' : 'stands']++;
            const e = g.walls(o.x, o.z, 1).find(
              e =>
                !e.tree &&
                e.solids &&
                [0.45, 0.7, 1].some(h =>
                  [
                    [0, 0],
                    [0.13, 0],
                    [-0.13, 0],
                    [0, 0.13],
                    [0, -0.13],
                  ].some(([a, b]) => inSolid(e.solids, e.d, o.x + a, o.y + h, o.z + b)),
                ),
            );
            if (!e) continue;
            n[o.go ? 'through' : 'within']++;
            const w = `${k ? 'market' : 'street'}: ${o.go ? 'walks' : 'stands'} ${o.act ?? ''} in ${e.stall ? 'stall' : (e.kind ?? e.id ?? Object.keys(e).join())}${e.reach === 2 ? ' of the street' : ''}`;
            by[w] = (by[w] ?? 0) + 1;
            if (window.EACH)
              each.push([
                h,
                i,
                w,
                o.id,
                o.p.name,
                o.exact,
                o.more?.task ?? null,
                +o.x.toFixed(2),
                +o.z.toFixed(2),
                e.solids
                  .filter(q => inSolid([q], e.d, o.x, o.y + 0.5, o.z))
                  .map(q => [q.lo, q.hi].map(l => l.map(v => +v.toFixed(2)))),
                e.R,
                e.d.kind,
                e.d.x - c.at.x,
                e.d.z - c.at.z,
              ]);
          }
        }
      }
    return {
      n,
      each,
      by: Object.entries(by)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 30),
    };
  },
  street: () => {
    noon();
    game.arena.start(window.MARCH ? 'march' : 'street');
    if (window.STIFF) game.arena.people.weave = null;
    return watch(30);
  },
};
const kept = {};
console.log(
  '                people  metres  straight %  longest m  through others %  beside others %  ms a step',
);
for (const n of only.length ? only : all) {
  const r = await p.evaluate(`(${scenes[n]})()`);
  if (!r) {
    console.log(n, 'nobody');
    continue;
  }
  if (r.by) {
    console.log(n, JSON.stringify(r.n));
    for (const e of r.each) console.log('      ', JSON.stringify(e));
    for (const [k, v] of r.by) console.log('   ', v, k);
    continue;
  }
  kept[n] = r.tracks;
  console.log(n.padEnd(14), ...['people', 'walked', 'straight', 'longest', 'through', 'beside', 'ms'].map(k => String(r[k]).padStart(9))); // prettier-ignore
}
if (process.env.TRACKS) fs.writeFileSync(process.env.TRACKS, JSON.stringify(kept));
process.exit();
