// How do people walk, as they are drawn? For a city's street, the grown quarter, a village and the wood: how much of the way is dead
// straight, and how often somebody walks through somebody else. node hinterland/tools/weave.mjs [city] [quarter] [village] [wood] [street] [living]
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
await p.addInitScript(`window.STIFF = ${!!process.env.STIFF}; window.EACH = ${!!process.env.EACH}; window.MARCH = ${!!process.env.MARCH}`); // the packed street without base/weave.js
await p.goto(s.url + 'hinterland/index.html', { waitUntil: 'commit' });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 400000,
});
await p.evaluate(() => {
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
  window.noon = (h = 0.3) => (g.st.T = Math.floor(g.st.T) + h);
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
    const c = game.cities[0],
      L = c.street,
      mid = L.along.at(L.along.long * 0.5, 0),
      there = () => Object.assign(game.st, { x: c.at.x + mid[0], z: c.at.z + mid[1] }),
      n = { walks: 0, through: 0, stands: 0, same: 0, beasts: 0, trampled: 0 },
      by = {},
      each = [];
    there();
    noon(0.24);
    game.update(1 / 30);
    while (!c.built) c.tend(0, true);
    const wide = o => (o.seat || o.sit ? 0.45 : /^(rub|treads)$/.test(o.act) ? 0.55 : 0.25),
      say = o => `${o.go ? 'walks' : o.seat ? 'sits' : 'stands'} ${o.act ?? ''}`;
    for (const h of [0.24, 0.34, 0.47, 0.6]) {
      noon(h);
      there();
      for (let i = 0; i < 30 * 23; i++) {
        game.update(1 / 30);
        // whatever was in the middle of somebody when the clock was put on has had time to go on
        if (i < 240 || i % 6) continue;
        const l = c.people.list.filter(o => !o.dead && !o.hid && o.d < 45);
        for (const [i, a] of l.entries()) {
          n[a.go ? 'walks' : 'stands']++;
          for (const b of l.slice(i + 1)) {
            if (Math.abs(a.y - b.y) > 1 || Math.hypot(a.x - b.x, a.z - b.z) > wide(a) + wide(b) - 0.05) continue;
            if (/hugs|shakes/.test(a.act) || /hugs|shakes/.test(b.act)) continue;
            n[a.go || b.go ? 'through' : 'same']++;
            const k = [say(a), say(b)].sort().join(' + ');
            by[k] = (by[k] ?? 0) + 1;
            if (window.EACH && k.includes('walks') && Math.random() < 0.15) each.push([h, i, k, +a.d.toFixed(0), a.p.name, b.p.name, a.exact, b.exact, a.ox, +Math.hypot(a.x - b.x, a.z - b.z).toFixed(2), ...[a, b].map(o => (o.more ? 'street ' + (o.more.task ?? '') : 'city') + ' ' + (o.p.job ?? '') + ' ' + [o.x, o.z].map(v => v.toFixed(1)))]);
          }
        }
        for (const q of game.haulage.about) {
          if (Math.hypot(q.x - game.st.x, q.z - game.st.z) > 45) continue;
          n.beasts++;
          for (const a of l)
            if (Math.hypot(a.x - q.x, a.z - q.z) < q.r * 0.7 + 0.15) {
              n.trampled++;
              const k = `${q.id.slice(0, 4)} + ${say(a)}`;
              by[k] = (by[k] ?? 0) + 1;
            }
        }
      }
    }
    return { n, each, by: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 25) };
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
