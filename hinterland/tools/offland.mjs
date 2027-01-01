// People who live off the land, and the paths they and the traveller wear: node hinterland/tools/offland.mjs [day] [work] [path] [meet] [hunt] [coal] [fish] [mill] [wheel] [heal]
// day: what each kind of them does with a day, that they get everywhere in time, and that nobody walks through water or a wall. path: the
// traveller goes to a river again and again until it shows, stays away until it does not. work: pictures of all they do. meet: somebody comes by.
// LOOK=folder keeps pictures.
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';
const only = process.argv.slice(2),
  { LOOK } = process.env,
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();
if (LOOK) fs.mkdirSync(LOOK, { recursive: true });
const KINDS = ['hunt', 'coal', 'fish', 'mill', 'wheel', 'heal'],
  say = (ok, what) => {
    console.log(`${ok ? 'fine ' : 'FAULT'} ${what}`);
    if (!ok) process.exitCode = 1;
  },
  p = await (await b.newContext({ viewport: { width: 844, height: 390 } })).newPage();
p.on('pageerror', e => say(false, e.stack));
await p.addInitScript(() => {
  window.BASE_TEST = true;
});
await p.goto(s.url + 'hinterland/index.html');
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
  timeout: 200000,
});
await p.evaluate(async () => {
  Object.assign(
    window,
    await import('./js/lone.js'),
    await import('./js/offland.js'),
    await import('./js/map.js'),
  );
  document.getElementById('title').hidden = true;
  window.run = n => {
    for (let i = 0; i < n; i++) game.update(1 / 30);
  };
  window.go = (x, z, t, yaw = 0, pitch = 0) => {
    game.set({ x, z, yaw, pitch, T: Math.floor(game.st.T) + t });
    game.shell.play();
    game.weather.next = 1e9;
    game.st.hp = 1;
    run(3);
    game.tend(0, true);
    run(2);
  };
  window.homes = kind => loneNear(-1500, 3200, 6500).filter(o => o.kind === kind);
});
const look = async name => {
  if (!LOOK) return;
  await p.evaluate(() => {
    game.update(0.001);
    game.draw(true);
  });
  await p.screenshot({ path: path.join(LOOK, name + '.png') });
};
async function day() {
  for (const kind of KINDS.filter(k => !only.some(o => KINDS.includes(o)) || only.includes(k))) {
    const r = await p.evaluate(kind => {
      const out = [];
      for (const o of homes(kind).slice(0, 4)) {
        go(o.x + 12, o.z + 12, 0.2);
        const e = game.edge.lone.get(o.id),
          { loners } = game.edge;
        if (!e) continue;
        const t0 = performance.now();
        delete e.ground;
        const g = ground(e),
          ms = performance.now() - t0,
          bad = [],
          acts = {};
        for (let i = 0; i < (loners.pair(e) ? 2 : 1); i++) {
          if (!loners.who(e, i, game.date())) continue;
          let was = null,
            late = 0;
          const date = Math.floor(game.date());
          for (let d = 0; d < 6; d++)
            for (let k = 0; k < 1000; k++) {
              const w = loners.where(e, i, date + d + k / 1000);
              if (!w) acts.away = (acts.away ?? 0) + 1;
              if (!w || w.boat) {
                was = null;
                continue;
              }
              const what = (was && Math.hypot(w.x - was.x, w.z - was.z) > 0.5 ? 'goes ' : '') + (w.act ?? '');
              acts[what] = (acts[what] ?? 0) + 1;
              if (was && Math.hypot(w.x - was.x, w.z - was.z) > 6) bad.push(`jumps ${Math.hypot(w.x - was.x, w.z - was.z).toFixed(1)} m on day ${d} at ${k / 1000}`); // prettier-ignore
              if (kind !== 'fish' && water(w.x, w.z) > sample(w.x, w.z) + (kind === 'hunt' ? 0.6 : 0.25))
                // hunters wade
                bad.push(`in the water at ${k / 1000}`);
              was = w;
            }
          void late;
        }
        const share = Object.entries(acts).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k || 'nothing'} ${Math.round(n / 60)}%`).join(', '); // prettier-ignore
        out.push({
          id: o.id,
          ms,
          water: g.water
            ? Math.round(Math.hypot(g.water.l.at(-1)[0] - o.x, g.water.l.at(-1)[1] - o.z))
            : null,
          wood: g.wood.length,
          trail: !!o.trail,
          bad,
          share,
        });
      }
      return out;
    }, kind);
    for (const o of r) {
      say(!o.bad.length, `${o.id}: water ${o.water ?? 'none'} m, wood ${o.wood}, trail ${o.trail}, found in ${o.ms.toFixed(0)} ms. ${o.bad.slice(0, 4)}`); // prettier-ignore
      console.log('      ' + o.share);
    }
  }
}
// Pictures of one of each at work: walks through the day and stops at every new thing they do, or have in their hands.
async function work() {
  for (const kind of KINDS.filter(k => !only.some(o => KINDS.includes(o)) || only.includes(k))) {
    const l = await p.evaluate(kind => {
      const o = (window.o = homes(kind).find(o => (go(o.x + 9, o.z + 9, 0.2), kind !== 'hunt' || ground(game.edge.lone.get(o.id)).water)) ?? homes(kind)[0]); // prettier-ignore
      go(o.x + 9, o.z + 9, 0.2);
      const { loners, lone } = game.edge,
        e = lone.get(o.id),
        date = Math.floor(game.date()),
        l = [];
      for (let i = 0; i < (loners.pair(e) ? 2 : 1); i++)
        for (let d = 0; d < 2; d++) {
          let was = null;
          for (let k = 20; k < 740; k += 2) {
            const w = loners.where(e, i, date + d + k / 1000);
            if (!w || w.boat) continue;
            const goes = was && Math.hypot(w.x - was.x, w.z - was.z) > 1,
              what = (goes ? 'carries ' : '') + (w.act ?? 'nothing');
            was = w;
            if (!w.act || l.some(q => q.what === what)) continue;
            l.push({ what, i, d, k: k + 1 });
          }
        }
      return l;
    }, kind);
    for (const q of l) {
      await p.evaluate(({ i, d, k }) => {
        const { loners, lone } = game.edge,
          e = lone.get(o.id),
          t = Math.floor(game.st.T) + d + k / 1000,
          w = loners.where(e, i, game.st.era + t);
        if (!w) return;
        const a = w.yaw + Math.PI + 0.9;
        game.set({ x: w.x + Math.sin(a) * 4.2, z: w.z + Math.cos(a) * 4.2, yaw: a, pitch: -0.12, T: t });
        game.view(true);
        game.shell.play();
        run(12);
        game.st.T = t;
        run(3);
      }, q);
      await look(`${kind} ${q.what}`);
    }
    console.log(kind, l.map(q => q.what).join(', '));
  }
}
async function paths() {
  const r = await p.evaluate(() => {
    const o = homes('hunt').find(o => {
      go(o.x + 12, o.z + 12, 0.2);
      return ground(game.edge.lone.get(o.id)).water;
    });
    window.o = o;
    const l = (window.w = ground(game.edge.lone.get(o.id)).water.l);
    run(200);
    // a stretch of wood where nothing is bare
    const bare = (x, z) => (sample(x, z), out.rock);
    for (let a = 0; a < 40; a++) {
      const r = 60 + a,
        x = o.x + Math.cos(a) * r,
        z = o.z + Math.sin(a) * r;
      window.from = [x, z];
      window.to = [x + 30, z + 9];
      if ([0, 0.2, 0.4, 0.6, 0.8, 1].every(u => Math.abs(bare(x + 30 * u, z + 9 * u)) < 0.02)) break;
    }
    const t0 = performance.now();
    game.stage.clip.patch(from[0], from[1], from[0] + 6, from[1] + 6);
    return { theirs: l.map(([x, z]) => +game.paths.worn(x, z).toFixed(2)), ms: performance.now() - t0 };
  });
  say(
    r.theirs.filter(v => v > 0.3).length > r.theirs.length * 0.6,
    `a hunter's way to the water is bare: ${r.theirs}`,
  );
  say(r.ms < 12, `drawing a piece of ground again takes ${r.ms.toFixed(1)} ms`);
  await p.evaluate(() => go(w[0][0], w[0][1], 0.3, Math.atan2(w[0][0] - w[1][0], w[0][1] - w[1][1]), -0.25));
  await p.evaluate(() => run(80));
  await look('theirs');
  const at = () =>
    p.evaluate(() => {
      let n = 0;
      for (let i = 1; i < 30; i++) {
        const u = i / 30;
        n += game.paths.worn(from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u);
      }
      return n / 29;
    });
  const walk = n =>
    p.evaluate(n => {
      for (let k = 0; k < n; k++)
        for (let i = 0; i <= 60; i++) {
          const u = k % 2 ? 1 - i / 60 : i / 60;
          treads.step('you', from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, today.day);
        }
    }, n);
  const turn = () => p.evaluate(() => go(...from, 0.35, Math.atan2(from[0] - to[0], from[1] - to[1]), -0.25)), // prettier-ignore
    seen = [];
  for (const n of [0, 2, 6, 14]) {
    await walk(n);
    seen.push(await at());
    await turn();
    await p.evaluate(() => run(80));
    await look('mine ' + n);
  }
  say(seen[1] === 0 && seen[2] > 0.1 && seen[3] > seen[2], `the traveller's own, after 0, 2, 8 and 22 times: ${seen.map(v => v.toFixed(2))}`); // prettier-ignore
  const kept = await p.evaluate(() => JSON.stringify(game.paths.save()).length);
  await p.evaluate(() => (game.st.T += 70));
  await turn();
  await p.evaluate(() => run(80));
  say((await at()) === 0, `grown over after 70 days; kept, it was ${kept} characters`);
  await look('grown over');
}
// Somebody comes by: how often, whether the two really stand together, on dry ground, and go home with what the other brought.
async function meet() {
  for (const kind of KINDS.filter(
    k => k !== 'heal' && (!only.some(o => KINDS.includes(o)) || only.includes(k)),
  )) {
    const r = await p.evaluate(kind => {
      const out = { houses: 0, days: 0, met: 0, bad: [], kinds: {}, eg: null };
      for (const o of homes(kind).slice(0, 5)) {
        go(o.x + 12, o.z + 12, 0.2);
        const e = game.edge.lone.get(o.id),
          { loners } = game.edge,
          i = { coal: 1, wheel: 1 }[kind] ?? 0,
          D0 = Math.floor(game.date());
        if (!e || !loners.who(e, i, D0)) continue;
        out.houses++;
        for (let d = D0; d < D0 + 40; d++) {
          out.days++;
          const m = loners.meeting(e, d);
          if (!m) continue;
          out.met++;
          out.kinds[m.s[1]] = (out.kinds[m.s[1]] ?? 0) + 1;
          for (let k = 1; k < 10; k++) {
            const at = d + m.at[0] + ((m.at[1] - m.at[0]) * k) / 10,
              h = loners.where(e, i, at),
              v = loners.stands(e, m, at - d),
              far = h && Math.hypot(h.x - v.x, h.z - v.z);
            if (!h || far < 0.6 || far > 2.6) out.bad.push(`${o.id} day ${d}: ${far?.toFixed(1)} m apart`);
          }
          let was = null;
          for (let t = m.from; t < m.till; t += 0.0005) {
            const v = loners.stands(e, m, t);
            if (water(v.x, v.z) > sample(v.x, v.z) + 0.5) out.bad.push(`${o.id}: in the water`);
            if (was && Math.hypot(v.x - was.x, v.z - was.z) > 4.5) out.bad.push(`${o.id}: jumps`);
            was = v;
          }
          out.eg ??= { id: o.id, d, m: [m.from, ...m.at, m.till] };
        }
      }
      return out;
    }, kind);
    say(!r.bad.length && r.met > 0, `${kind}: ${r.met} met on ${r.days} days at ${r.houses} houses, ${JSON.stringify(r.kinds)} ${r.bad.slice(0, 3)}`); // prettier-ignore
    if (!r.eg) continue;
    const l = await p.evaluate(({ id, d, m }) => {
      const o = loneNear(-1500, 3200, 6500).find(o => o.id === id),
        e = game.edge.lone.get(id) ?? (go(o.x + 12, o.z + 12, 0.2), game.edge.lone.get(id)),
        w = game.edge.loners.meeting(e, d).p,
        l = [],
        hint = document.getElementById('hint');
      game.st.T += d - Math.floor(game.date());
      go(w[0] + 4, w[1] + 4, m[1] - 0.002, Math.PI / 4, -0.1);
      for (let i = 0; i < 800; i++) {
        game.update(0.09);
        if (hint.textContent && l.at(-1) !== hint.textContent) l.push(hint.textContent);
        if (i === 300) window.mid = [...game.crowd.list].filter(o => o.doing === 'caller').length;
      }
      return { l, mid };
    }, r.eg);
    say(l.mid === 1 && l.l.length > 2, `seen from beside: ${l.l.join(' ')}`);
    await p.evaluate(({ id, d, m }) => {
      const e = game.edge.lone.get(id),
        w = game.edge.loners.meeting(e, d).p;
      const v = game.edge.loners.stands(e, game.edge.loners.meeting(e, d), m[1] + 0.2 * (m[2] - m[1])),
        a = Math.atan2(v.x - w[0], v.z - w[1]) + Math.PI / 2,
        c = [(v.x + w[0]) / 2, (v.z + w[1]) / 2];
      // from the side, with both to be seen past one's own shoulder
      go(c[0] + Math.sin(a + 0.35) * 4, c[1] + Math.cos(a + 0.35) * 4, m[1] + 0.2 * (m[2] - m[1]), a, -0.08); // prettier-ignore
      game.shell.play();
      run(20);
    }, r.eg);
    await look('meet ' + kind);
  }
}
for (const [k, f] of Object.entries({ day, work, path: paths, meet }))
  if (!only.some(o => ['day', 'work', 'path', 'meet'].includes(o)) || only.includes(k)) await f();
await b.close();
s.close();
