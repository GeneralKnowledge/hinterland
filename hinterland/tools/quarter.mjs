// A city that grew by itself: does everybody in it get home without walking through a wall, are its streets clear and its doors and great buildings
// to be reached on foot, do houses come and go while the days pass, and is it the same after saving? node hinterland/tools/quarter.mjs [world] [0 or 1: the city]
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 320, height: 200 } }),
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  };
p.on('pageerror', e => say(false, e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
  window.BASE_DETAIL = 64;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
const got = await p.evaluate(
  async ([seed, which]) => {
    const { inside } = await import('./js/fabric.js'),
      { push } = await import('base/blocks.js'),
      g = game,
      c = g.cities[which],
      run = n => {
        for (let i = 0; i < n; i++) g.update(1 / 30);
      },
      houses = () => q.fabric.s.houses,
      out = {};
    let q = null;
    g.afresh(seed, 10);
    q = c.quarter; // another world may have built the city anew
    g.shell.play();
    const f = c.front('gate');
    Object.assign(g.st, { x: f.x, z: f.z });
    c.now ??= g.st.era + g.st.T;
    run(3);
    while (!c.built || !q.ready) c.tend(0, true);
    run(2);
    // everybody's way through a whole day, a step at a time
    const walls = () => {
      const o = {},
        l = houses().filter(h => h.state === 'stands');
      let steps = 0,
        bad = 0;
      const who = new Map();
      for (let t = 0; t < 1; t += 0.0021)
        for (const m of c.folk) {
          c.asked = 0;
          c.where(m, Math.floor(c.now) + t, o);
          if (o.hid) continue;
          const x = o.x - c.at.x,
            z = o.z - c.at.z;
          steps++;
          const h = l.find(h => Math.hypot(h.mid[0] - x, h.mid[1] - z) < 14 && inside(h.out, x, z, 0.12));
          if (h) {
            bad++;
            const k = `${m.job} ${o.go ? 'walking' : o.act} ${h.kind} ${h.way}`;
            who.set(k, (who.get(k) ?? 0) + 1);
          }
        }
      return { steps, bad, who: [...who].sort((a, b) => b[1] - a[1]).slice(0, 8) };
    };
    out.first = walls();
    // as wide as the traveller, everywhere on foot: along the middle of every way, from the market to every door, and through every gate
    out.shut = [];
    const told = new Set(),
      free = (pts, who) => {
        for (let i = 1; i < pts.length; i++) {
          const [a, b] = [pts[i - 1], pts[i]],
            n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.4) || 1;
          for (let k = 0; k <= n; k++) {
            const u = a[0] + ((b[0] - a[0]) * k) / n,
              v = a[1] + ((b[1] - a[1]) * k) / n,
              x = c.at.x + u,
              z = c.at.z + v;
            for (const t of c.around(x, z, 1)) {
              const [C, S] = [Math.cos(t.d.yaw), Math.sin(t.d.yaw)],
                dx = x - t.d.x,
                dz = z - t.d.z,
                e = { x: dx * C - dz * S, y: c.up(x, z) - t.d.y, z: dx * S + dz * C },
                was = { ...e };
              push(t.solids, e, 0.3);
              if (Math.hypot(e.x - was.x, e.z - was.z) < 0.25) continue;
              const what = t.solids.filter(o => {
                  const p = { ...was };
                  push([o], p, 0.3);
                  return Math.hypot(p.x - was.x, p.z - was.z) > 0.2;
                }).map(o => o.lo.map((v, i) => `${(v - (i === 1 ? was.y : 0)).toFixed(1)}..${(o.hi[i] - (i === 1 ? was.y : 0)).toFixed(1)}`).join(' ')); // prettier-ignore
              const spot = `${Math.round(u / 2) * 2},${Math.round(v / 2) * 2}`;
              if (!told.has(spot)) out.shut.push(`${who} at ${u.toFixed(1)},${v.toFixed(1)}, size ${t.R.toFixed(1)}: ${what.join(' and ')}`); // prettier-ignore
              told.add(spot);
              return;
            }
          }
        }
      },
      { plan, fill } = c.site,
      M = plan.place('market');
    for (const w of [...plan.ways, ...fill.alleys]) free(w.pts.filter(p => !c.site.outside(...p)), w.kind); // prettier-ignore
    for (const d of c.doors) if (!d.h) free(c.path({ x: M.x, z: M.z }, d).L.flatMap((l, i) => [...(i ? [] : [[l[0], l[1]]]), [l[2], l[3]]]), 'door'); // prettier-ignore
    for (const g of c.site.gates)
      free(
        Array.from({ length: 26 }, (_, i) => g.at(30 - 2 * i)),
        'gate',
      );
    // saved and taken up again
    const kept = JSON.stringify(c.save()),
      n = houses().length;
    c.load(JSON.parse(kept));
    out.same = JSON.stringify(c.save()) === kept && houses().length === n;
    if (!out.same) out.differs = Object.keys(c.save()).filter(k => JSON.stringify(c.save()[k]) !== JSON.stringify(JSON.parse(kept)[k])); // prettier-ignore
    out.size = kept.length;
    out.grown = JSON.stringify(q.save()).length;
    // a hundred days
    const news = [];
    c.onDoors = (a, b) => news.push([a.length, b.length]);
    for (let i = 0; i < 100; i++) {
      g.st.T += 1;
      q.update(g.st.era + g.st.T, { x: 0, z: 0 });
      while (q.tend());
    }
    out.news = news.length;
    out.come = news.reduce((s, [a]) => s + a, 0);
    out.gone = news.reduce((s, [, b]) => s + b, 0);
    const doors = new Set(c.doors);
    out.homeless = c.folk.filter(m => !doors.has(m.home)).length;
    out.later = walls();
    const t0 = performance.now();
    for (const e of q.cells.values()) e.dirty = true;
    let most = 0,
      more = true;
    while (more) {
      const t = performance.now();
      more = q.tend();
      most = Math.max(most, performance.now() - t);
    }
    out.ms = [Math.round(performance.now() - t0), Math.round(most)];
    return out;
  },
  [+(process.argv[2] ?? 5), +(process.argv[3] ?? 1)],
);
console.log(JSON.stringify(got));
for (const [k, when] of [
  ['first', 'on the first day'],
  ['later', 'a hundred days on'],
])
  say(got[k].bad / got[k].steps < 0.002, `${got[k].bad} of ${got[k].steps} steps inside a wall ${when}`);
say(got.shut.length < 18, `${got.shut.length} places where a way on foot is blocked`);
say(
  got.same,
  `the same after saving, ${Math.round(got.size / 1000)} KB, of which houses ${Math.round(got.grown / 1000)}`,
);
say(
  got.come && got.gone && !got.homeless,
  `${got.come} homes came and ${got.gone} went in a hundred days; nobody is without one`,
);
await b.close();
s.close();
