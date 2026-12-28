// The quarter of Hartholm that grew by itself: does everybody in it get home without walking through a wall, does it stay clear of the streets,
// do houses come and go while the days pass, and is it the same after saving? node hinterland/tools/quarter.mjs [world]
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
  async seed => {
    const { inside } = await import('./js/fabric.js'),
      { push } = await import('base/blocks.js'),
      g = game,
      c = g.cities[1],
      q = c.quarter,
      run = n => {
        for (let i = 0; i < n; i++) g.update(1 / 30);
      },
      houses = () => q.parts.flatMap(p => p.fabric.s.houses),
      out = {};
    g.afresh(seed, 10);
    g.shell.play();
    const f = c.front('gate');
    Object.assign(g.st, { x: f.x, z: f.z });
    run(3);
    while (!c.built || !q.ready) c.tend(0, true);
    // everybody's way through a whole day, a step at a time
    const walls = () => {
      const o = {},
        l = houses().filter(h => h.state === 'stands');
      let steps = 0,
        bad = 0;
      const who = new Map();
      for (let t = 0; t < 1; t += 0.0021)
        for (const m of c.folk) {
          c.where(m, Math.floor(c.now) + t, o);
          if (o.hid) continue;
          const x = o.x - c.at.x,
            z = o.z - c.at.z,
            r = Math.hypot(x, z);
          if (r < 99 || r > 231) continue;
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
    // the rings stay open for whoever walks them
    out.blocked = 0;
    for (const r of [97, 128, 150, 186, 219])
      for (let a = 0; a < 6.283; a += 0.004)
        for (const v of r === 186 ? [-3, 0, 3] : [-1.8, 0, 1.8]) {
          const w = c.at,
            x = w.x + Math.cos(a) * (r + v),
            z = w.z + Math.sin(a) * (r + v);
          if (
            q
              .around(x, z, 0.4)
              .some(t =>
                t.solids.some(s =>
                  s.planes.every(e => e[0] * (x - t.d.x) + e[1] * 1 + e[2] * (z - t.d.z) < e[3]),
                ),
              )
          ) {
            out.blocked++;
            (out.by ??= []).push([r + v, +a.toFixed(3)]);
          }
        }
    // nothing that stands in the streets is in the way of the houses
    out.stuck = c.stand
      .filter(o => {
        const x = Math.cos(o.a) * o.r,
          z = Math.sin(o.a) * o.r;
        return houses().some(h => h.state === 'stands' && inside(h.out, x, z, -0.8));
      })
      .map(o => o.what);
    // somebody on foot, as wide as the traveller, can go down every path and up to every door
    out.shut = [];
    const free = (pts, who, fabric) => {
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]],
          n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3);
        for (let k = 0; k <= n; k++) {
          const x = c.at.x + a[0] + ((b[0] - a[0]) * k) / n,
            z = c.at.z + a[1] + ((b[1] - a[1]) * k) / n;
          if (
            who.startsWith('path') &&
            Math.hypot(x - c.at.x - fabric.well[0], z - c.at.z - fabric.well[1]) < 2
          )
            continue;
          for (const t of q.around(x, z, 1)) {
            const e = { x: x - t.d.x, y: c.up(x, z) - t.d.y, z: z - t.d.z },
              was = { ...e };
            push(t.solids, e, 0.3);
            if (Math.hypot(e.x - was.x, e.z - was.z) > 0.25)
              return out.shut.push(
                `${who} ${i} of ${pts.length - 1} ${Math.round((100 * k) / n)}% size ${t.R.toFixed(1)}`,
              );
          }
        }
      }
    };
    for (const { fabric } of q.parts) {
      const xz = ([r, a]) => [Math.cos(a) * r, Math.sin(a) * r];
      for (const w of fabric.alleys) free(w.pts, `path ${w.i}`, fabric);
      for (const h of fabric.s.houses)
        if (h.state === 'stands' && (h.kind === 'house' || h.kind === 'back')) {
          const d = fabric.door(h);
          free([...(d.via ?? [[d.street, d.a]]), [d.r, d.a]].map(xz), `${h.kind} ${h.way}`, fabric);
        }
    }
    // saved and taken up again
    const kept = JSON.stringify(c.save()),
      n = houses().length;
    c.load(JSON.parse(kept));
    out.same = JSON.stringify(c.save()) === kept && houses().length === n;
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
    for (const e of q.cells) e.dirty = true;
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
  +(process.argv[2] ?? 5),
);
console.log(JSON.stringify(got));
for (const [k, when] of [
  ['first', 'on the first day'],
  ['later', 'a hundred days on'],
])
  say(got[k].bad / got[k].steps < 0.002, `${got[k].bad} of ${got[k].steps} steps inside a wall ${when}`);
say(!got.blocked, 'the three streets are clear');
say(!got.stuck.length, `nothing from the streets stands in a house ${got.stuck}`);
say(got.shut.length < 24, `${got.shut.length} doors or paths cannot be reached on foot`);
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
